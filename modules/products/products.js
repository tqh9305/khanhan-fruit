const Products = (() => {
  let _search = '';

  function render() {
    return `
<div class="page-header">
  <h1>🍊 Hàng hóa</h1>
  <button class="btn btn--primary" id="btn-add-product">+ Thêm hàng hóa</button>
</div>
<div class="card">
  <div class="card__header">
    <div class="toolbar">
      <div class="search-input-wrap">
        <input class="search-input" id="product-search" placeholder="Tìm theo tên, xuất xứ…" />
      </div>
    </div>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr>
        <th>Tên hàng hóa</th><th>Xuất xứ</th><th>Đơn vị</th>
        <th>Giá nhập</th><th>Giá bán sỉ</th><th>Giá bán lẻ</th>
        <th>Tồn kho</th><th style="width:100px">Thao tác</th>
      </tr></thead>
      <tbody id="product-tbody"></tbody>
    </table>
  </div>
  <div id="product-empty" class="empty-state" style="display:none;padding:40px 0;">
    <span class="empty-state__icon">🍊</span><p>Chưa có hàng hóa nào</p>
  </div>
</div>
<div id="product-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _search = '';
    _renderList();
    Utils.qs('#btn-add-product').onclick = () => _openModal(null);
    Utils.qs('#product-search').oninput = e => { _search = e.target.value.toLowerCase(); _renderList(); };
  }

  function _renderList() {
    const tbody = Utils.qs('#product-tbody');
    const empty = Utils.qs('#product-empty');
    if (!tbody) return;
    let data = DB.getAllStock();
    if (_search) data = data.filter(p =>
      (p.name||'').toLowerCase().includes(_search) || (p.origin||'').toLowerCase().includes(_search)
    );
    if (!data.length) { tbody.innerHTML=''; empty.style.display=''; return; }
    empty.style.display='none';
    tbody.innerHTML = data.map(p => {
      const stockClass = p.stock <= 0 ? 'badge--red' : p.stock <= (p.minStock||5) ? 'badge--orange' : 'badge--green';
      return `<tr>
        <td><strong>${p.name}</strong></td>
        <td><span class="badge badge--gray">${p.origin||'—'}</span></td>
        <td>${p.unit||'—'}</td>
        <td class="amount">${Utils.formatVND(p.buyPrice||0)}</td>
        <td class="amount">${Utils.formatVND(p.wholeSalePrice||0)}</td>
        <td class="amount">${Utils.formatVND(p.retailPrice||0)}</td>
        <td><span class="badge ${stockClass}">${p.stock} ${p.unit||''}</span></td>
        <td class="actions-cell">
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Products._edit('${p.id}')" title="Sửa">✏️</button>
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Products._del('${p.id}')" title="Xóa">🗑️</button>
        </td></tr>`;
    }).join('');
  }

  function _openModal(id) {
    const p = id ? DB.findById('products', id) : null;
    const overlay = Utils.qs('#product-modal');
    overlay.style.display = 'flex';
    overlay.innerHTML = `<div class="modal" style="max-width:600px">
      <div class="modal__header">
        <span class="modal__title">${p?'Sửa hàng hóa':'Thêm hàng hóa'}</span>
        <button class="modal__close" id="modal-close">✕</button>
      </div>
      <div class="modal__body">
        <div class="form-row">
          <div class="form-group"><label>Tên hàng hóa *</label><input class="form-control" id="f-name" value="${p?.name||''}" placeholder="Táo Mỹ, Cam Úc…"/></div>
          <div class="form-group"><label>Xuất xứ</label><input class="form-control" id="f-origin" value="${p?.origin||''}" placeholder="Mỹ, Úc, Hàn Quốc…"/></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Đơn vị tính</label>
            <select class="form-control" id="f-unit">
              ${['kg','hộp','thùng','trái','túi','lốc'].map(u=>`<option value="${u}" ${p?.unit===u?'selected':''}>${u}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Cảnh báo tồn tối thiểu</label><input class="form-control" type="number" id="f-minStock" value="${p?.minStock||5}" min="0"/></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Giá nhập (đ)</label><input class="form-control" type="number" id="f-buyPrice" value="${p?.buyPrice||''}" placeholder="0"/></div>
          <div class="form-group"><label>Giá bán sỉ (đ)</label><input class="form-control" type="number" id="f-wholeSalePrice" value="${p?.wholeSalePrice||''}" placeholder="0"/></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Giá bán lẻ (đ)</label><input class="form-control" type="number" id="f-retailPrice" value="${p?.retailPrice||''}" placeholder="0"/></div>
        </div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="modal-cancel">Hủy</button>
          <button class="btn btn--primary" id="modal-save">💾 Lưu</button>
        </div>
      </div></div>`;
    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => { overlay.classList.remove('modal-overlay--show'); setTimeout(()=>overlay.style.display='none',200); };
    Utils.qs('#modal-close').onclick = close;
    Utils.qs('#modal-cancel').onclick = close;
    Utils.qs('#modal-save').onclick = () => _save(id, close);
    overlay.onclick = e => { if(e.target===overlay) close(); };
  }

  function _save(id, close) {
    const name = Utils.qs('#f-name').value.trim();
    if (!name) { Utils.toast('Vui lòng nhập tên hàng hóa','error'); return; }
    const data = {
      name, origin: Utils.qs('#f-origin').value.trim(),
      unit: Utils.qs('#f-unit').value,
      minStock: parseInt(Utils.qs('#f-minStock').value)||5,
      buyPrice: parseFloat(Utils.qs('#f-buyPrice').value)||0,
      wholeSalePrice: parseFloat(Utils.qs('#f-wholeSalePrice').value)||0,
      retailPrice: parseFloat(Utils.qs('#f-retailPrice').value)||0,
    };
    if (id) { DB.update('products',id,data); Utils.toast('Đã cập nhật hàng hóa'); }
    else     { DB.insert('products',data);   Utils.toast('Đã thêm hàng hóa'); }
    close(); _renderList();
  }

  async function _del(id) {
    const p = DB.findById('products', id);
    if (!p) return;
    if (await Utils.confirm(`Xóa hàng hóa "${p.name}"?`)) {
      DB.remove('products', id); Utils.toast('Đã xóa','info'); _renderList();
    }
  }

  return { render, init, _edit: _openModal, _del };
})();
