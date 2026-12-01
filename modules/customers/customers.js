const Customers = (() => {
  let _search = '';

  function render() {
    return `
<div class="page-header">
  <h1>👥 Khách hàng</h1>
  <button class="btn btn--primary" id="btn-add-customer">+ Thêm khách hàng</button>
</div>
<div class="card">
  <div class="card__header">
    <div class="toolbar">
      <div class="search-input-wrap">
        <input class="search-input" id="customer-search" placeholder="Tìm theo tên, SĐT…" />
      </div>
    </div>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr>
        <th>Tên khách hàng</th><th>Số điện thoại</th><th>Phân loại</th>
        <th>Địa chỉ</th><th>Công nợ</th><th style="width:100px">Thao tác</th>
      </tr></thead>
      <tbody id="customer-tbody"></tbody>
    </table>
  </div>
  <div id="customer-empty" class="empty-state" style="display:none;padding:40px 0;">
    <span class="empty-state__icon">👥</span><p>Chưa có khách hàng nào</p>
  </div>
</div>
<div id="customer-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _search = '';
    _renderList();
    Utils.qs('#btn-add-customer').onclick = () => _openModal(null);
    Utils.qs('#customer-search').oninput = e => { _search = e.target.value.toLowerCase(); _renderList(); };
  }

  function _renderList() {
    const tbody = Utils.qs('#customer-tbody');
    const empty = Utils.qs('#customer-empty');
    if (!tbody) return;
    let data = DB.getAll('customers');
    if (_search) data = data.filter(c =>
      (c.name||'').toLowerCase().includes(_search) || (c.phone||'').includes(_search)
    );
    if (!data.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    tbody.innerHTML = data.map(c => {
      const debt = DB.getCustomerDebt(c.id);
      return `<tr>
        <td><strong>${c.name}</strong></td>
        <td>${c.phone||'—'}</td>
        <td><span class="badge ${c.type==='sỉ'?'badge--blue':'badge--orange'}">${c.type||'Chưa phân loại'}</span></td>
        <td style="color:var(--text-muted)">${Utils.truncate(c.address||'—',30)}</td>
        <td class="${debt>0?'debt-positive':'debt-zero'}">${Utils.formatVND(debt)}</td>
        <td class="actions-cell">
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Customers._edit('${c.id}')" title="Sửa">✏️</button>
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Customers._del('${c.id}')" title="Xóa">🗑️</button>
        </td></tr>`;
    }).join('');
  }

  function _openModal(id) {
    const c = id ? DB.findById('customers', id) : null;
    const overlay = Utils.qs('#customer-modal');
    overlay.style.display = 'flex';
    overlay.innerHTML = `<div class="modal">
      <div class="modal__header">
        <span class="modal__title">${c?'Sửa khách hàng':'Thêm khách hàng'}</span>
        <button class="modal__close" id="modal-close">✕</button>
      </div>
      <div class="modal__body">
        <div class="form-row">
          <div class="form-group"><label>Tên khách hàng *</label><input class="form-control" id="f-name" value="${c?.name||''}" placeholder="Nguyễn Văn A"/></div>
          <div class="form-group"><label>Số điện thoại</label><input class="form-control" id="f-phone" value="${c?.phone||''}" placeholder="0901234567"/></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Phân loại</label>
            <select class="form-control" id="f-type">
              <option value="" ${c && !c.type ? 'selected' : ''}>Chưa phân loại</option>
              <option value="lẻ" ${(c?.type ?? 'lẻ')==='lẻ'?'selected':''}>Khách lẻ</option>
              <option value="sỉ" ${c?.type==='sỉ'?'selected':''}>Khách sỉ</option>
            </select>
          </div>
          <div class="form-group"><label>Địa chỉ</label><input class="form-control" id="f-address" value="${c?.address||''}" placeholder="Số nhà, đường…"/></div>
        </div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="f-note" value="${c?.note||''}"/></div>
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
    if (!name) { Utils.toast('Vui lòng nhập tên khách hàng','error'); return; }
    const data = { name, phone: Utils.qs('#f-phone').value.trim(), type: Utils.qs('#f-type').value, address: Utils.qs('#f-address').value.trim(), note: Utils.qs('#f-note').value.trim() };
    if (id) { DB.update('customers',id,data); Utils.toast('Đã cập nhật khách hàng'); }
    else     { DB.insert('customers',data);   Utils.toast('Đã thêm khách hàng'); }
    close(); _renderList();
  }

  async function _del(id) {
    const c = DB.findById('customers', id);
    if (!c) return;
    if (await Utils.confirm(`Xóa khách hàng "${c.name}"?`)) {
      DB.remove('customers', id); Utils.toast('Đã xóa','info'); _renderList();
    }
  }

  return { render, init, _edit: _openModal, _del };
})();
