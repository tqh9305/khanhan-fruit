const Purchases = (() => {
  let _search = '';
  let _pItems = [];   // [{productId, qty, price, _newMode, _newData}]

  /* ─────────────── RENDER SHELL ─────────────── */
  function render() {
    return `
<div class="page-header">
  <h1>🚚 Nhập hàng</h1>
  <button class="btn btn--primary" id="btn-add-purchase">+ Tạo phiếu nhập</button>
</div>
<div class="card">
  <div class="card__header">
    <div class="search-input-wrap">
      <input class="search-input" id="pur-search" placeholder="Tìm theo nhà cung cấp…"/>
    </div>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr>
        <th>Ngày</th><th>Nhà cung cấp</th><th>Hàng hóa</th>
        <th>Tổng tiền</th><th>Đã trả</th><th>Còn nợ</th><th>Thao tác</th>
      </tr></thead>
      <tbody id="pur-tbody"></tbody>
    </table>
  </div>
  <div id="pur-empty" class="empty-state" style="display:none;padding:40px 0;">
    <span class="empty-state__icon">🚚</span><p>Chưa có phiếu nhập nào</p>
  </div>
</div>
<div id="pur-modal"  class="modal-overlay" style="display:none;"></div>
<div id="pury-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _search = '';
    _renderList();
    Utils.qs('#btn-add-purchase').onclick = () => _openModal();
    Utils.qs('#pur-search').oninput = e => { _search = e.target.value.toLowerCase(); _renderList(); };
  }

  /* ─────────────── DANH SÁCH PHIẾU NHẬP ─────────────── */
  function _renderList() {
    const tbody = Utils.qs('#pur-tbody'), empty = Utils.qs('#pur-empty');
    if (!tbody) return;
    const supplierMap = Object.fromEntries(DB.getAll('suppliers').map(s => [s.id, s.name]));
    let data = DB.getAll('purchases').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (_search) data = data.filter(p => (supplierMap[p.supplierId] || '').toLowerCase().includes(_search));
    if (!data.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    tbody.innerHTML = data.map(p => {
      const paid2 = DB.getAll('payments_out').filter(x => x.purchaseId === p.id).reduce((s, x) => s + (x.amount || 0), 0);
      const rem   = Math.max(0, (p.total || 0) - (p.paid || 0) - paid2);
      return `<tr>
        <td>${Utils.formatDate(p.date)}</td>
        <td><strong>${supplierMap[p.supplierId] || '—'}</strong></td>
        <td style="color:var(--text-muted)">${(p.items || []).length} mặt hàng</td>
        <td class="amount">${Utils.formatVND(p.total)}</td>
        <td>${Utils.formatVND((p.paid || 0) + paid2)}</td>
        <td class="${rem > 0 ? 'debt-positive' : 'debt-zero'}">${Utils.formatVND(rem)}</td>
        <td class="actions-cell">
          ${rem > 0 ? `<button class="btn btn--accent btn--sm" onclick="Purchases._pay('${p.id}')">Trả tiền</button>` : ''}
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Purchases._del('${p.id}')">🗑️</button>
        </td>
      </tr>`;
    }).join('');
  }

  /* ─────────────── MODAL TẠO PHIẾU NHẬP ─────────────── */
  function _openModal() {
    const suppliers = DB.getAll('suppliers');
    let   products  = DB.getAllStock();   // sẽ refresh sau khi thêm sp mới
    const overlay   = Utils.qs('#pur-modal');
    overlay.style.display = 'flex';
    _pItems = [{ productId: '', qty: 1, price: 0, _newMode: false }];

    /* ── Render từng dòng hàng hóa ── */
    const renderItems = () => {
      products = DB.getAllStock(); // cập nhật danh sách sản phẩm
      const container = Utils.qs('#p-items');
      if (!container) return;

      container.innerHTML = _pItems.map((it, i) => `
        <div id="pi-row-${i}" style="margin-bottom:${it._newMode ? '12px' : '8px'};">

          <!-- Dòng chính: dropdown / qty / giá / xóa -->
          <div style="display:grid;grid-template-columns:1fr 80px 130px auto;gap:8px;align-items:center;margin-bottom:${it._newMode ? '6px' : '0'};">
            <div style="display:flex;gap:4px;min-width:0;">
              <select class="form-control" id="pi-p-${i}" style="flex:1;min-width:0;${it._newMode ? 'display:none' : ''}">
                <option value="">-- Chọn hàng --</option>
                ${products.map(p => `<option value="${p.id}" ${it.productId === p.id ? 'selected' : ''}>${p.name} (${p.unit || ''})</option>`).join('')}
              </select>
              ${it._newMode ? `<div style="flex:1;padding:6px 10px;background:var(--bg);border:1px dashed var(--primary-light);border-radius:6px;font-size:13px;color:var(--primary);font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ✨ ${it._newName || 'Sản phẩm mới…'}
              </div>` : ''}
              <button class="btn btn--ghost btn--sm" id="pi-toggle-new-${i}" style="white-space:nowrap;flex-shrink:0;" title="${it._newMode ? 'Chọn sản phẩm có sẵn' : 'Thêm sản phẩm mới'}">
                ${it._newMode ? '← Có sẵn' : '+ Mới'}
              </button>
            </div>
            <input class="form-control" type="number" id="pi-q-${i}" value="${it.qty}" min="0.1" step="0.1" placeholder="SL"/>
            <input class="form-control" type="number" id="pi-price-${i}" value="${it.price}" min="0" placeholder="Giá nhập"/>
            ${_pItems.length > 1
              ? `<button class="btn btn--danger btn--sm btn--icon" id="pi-del-${i}" style="flex-shrink:0;">✕</button>`
              : '<div></div>'}
          </div>

          <!-- Form sản phẩm mới (chỉ hiện khi _newMode) -->
          ${it._newMode ? `
          <div style="background:var(--bg);border:1px dashed var(--primary-light);border-radius:8px;padding:12px 14px;">
            <div style="font-size:12px;font-weight:600;color:var(--primary);margin-bottom:10px;">✨ Thông tin sản phẩm mới</div>
            <div class="form-row">
              <div class="form-group">
                <label>Tên hàng *</label>
                <input class="form-control" id="pi-new-name-${i}" value="${it._newName || ''}" placeholder="VD: Táo Envy Mỹ"/>
              </div>
              <div class="form-group">
                <label>Xuất xứ</label>
                <input class="form-control" id="pi-new-origin-${i}" value="${it._newOrigin || ''}" placeholder="Mỹ, Úc, Hàn…"/>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Đơn vị</label>
                <select class="form-control" id="pi-new-unit-${i}">
                  ${['kg','hộp','thùng','trái','túi','lốc'].map(u => `<option value="${u}" ${(it._newUnit||'kg')===u?'selected':''}>${u}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Giá bán sỉ (đ)</label>
                <input class="form-control" type="number" id="pi-new-ws-${i}" value="${it._newWS || ''}" placeholder="0" min="0"/>
              </div>
              <div class="form-group">
                <label>Giá bán lẻ (đ)</label>
                <input class="form-control" type="number" id="pi-new-rt-${i}" value="${it._newRT || ''}" placeholder="0" min="0"/>
              </div>
            </div>
          </div>` : ''}
        </div>`).join('');

      _purCalc();

      /* ── Gán events sau khi render ── */
      _pItems.forEach((it, i) => {
        // Toggle new mode
        Utils.qs(`#pi-toggle-new-${i}`)?.addEventListener('click', () => {
          // Lưu lại giá trị hiện tại trước khi toggle
          _syncItemValues(i);
          _pItems[i]._newMode = !_pItems[i]._newMode;
          if (!_pItems[i]._newMode) {
            _pItems[i].productId = '';
            _pItems[i]._newName = '';
          }
          renderItems();
          if (_pItems[i]._newMode) Utils.qs(`#pi-new-name-${i}`)?.focus();
        });

        if (!it._newMode) {
          // Dropdown sản phẩm có sẵn
          Utils.qs(`#pi-p-${i}`)?.addEventListener('change', e => {
            const p = products.find(x => x.id === e.target.value);
            _pItems[i].productId = e.target.value;
            _pItems[i].price = p?.buyPrice || 0;
            const priceEl = Utils.qs(`#pi-price-${i}`);
            if (priceEl) priceEl.value = _pItems[i].price;
            _purCalc();
          });
        } else {
          // Sync tên hiển thị realtime
          Utils.qs(`#pi-new-name-${i}`)?.addEventListener('input', e => {
            _pItems[i]._newName = e.target.value;
            const preview = Utils.qs(`#pi-row-${i} div[style*="Sản phẩm mới"]`);
            // update preview label
            const previewDiv = document.querySelector(`#pi-row-${i} > div:first-child > div:first-child > div`);
            if (previewDiv) previewDiv.textContent = '✨ ' + (e.target.value || 'Sản phẩm mới…');
          });
          // Giá nhập tự điền price field
          Utils.qs(`#pi-price-${i}`)?.addEventListener('input', e => {
            _pItems[i].price = parseFloat(e.target.value) || 0;
            _purCalc();
          });
        }

        Utils.qs(`#pi-q-${i}`)?.addEventListener('input', e => { _pItems[i].qty = parseFloat(e.target.value) || 0; _purCalc(); });
        if (!it._newMode) {
          Utils.qs(`#pi-price-${i}`)?.addEventListener('input', e => { _pItems[i].price = parseFloat(e.target.value) || 0; _purCalc(); });
        }

        const delBtn = Utils.qs(`#pi-del-${i}`);
        if (delBtn) delBtn.addEventListener('click', () => { _pItems.splice(i, 1); renderItems(); });
      });
    };

    /* ── Lưu giá trị DOM về _pItems trước khi re-render ── */
    const _syncItemValues = (skipIndex = -1) => {
      _pItems.forEach((it, i) => {
        if (i === skipIndex) return;
        it.qty   = parseFloat(Utils.qs(`#pi-q-${i}`)?.value) || it.qty || 1;
        it.price = parseFloat(Utils.qs(`#pi-price-${i}`)?.value) || it.price || 0;
        if (!it._newMode) it.productId = Utils.qs(`#pi-p-${i}`)?.value || it.productId;
        if (it._newMode) {
          it._newName   = Utils.qs(`#pi-new-name-${i}`)?.value   || it._newName   || '';
          it._newOrigin = Utils.qs(`#pi-new-origin-${i}`)?.value || it._newOrigin || '';
          it._newUnit   = Utils.qs(`#pi-new-unit-${i}`)?.value   || it._newUnit   || 'kg';
          it._newWS     = parseFloat(Utils.qs(`#pi-new-ws-${i}`)?.value) || it._newWS || 0;
          it._newRT     = parseFloat(Utils.qs(`#pi-new-rt-${i}`)?.value) || it._newRT || 0;
        }
      });
    };

    overlay.innerHTML = `<div class="modal" style="max-width:700px">
      <div class="modal__header">
        <span class="modal__title">Tạo phiếu nhập hàng</span>
        <button class="modal__close" id="pm-close">✕</button>
      </div>
      <div class="modal__body">
        <div class="form-row" style="align-items:flex-end;">
          <div class="form-group" style="flex:2">
            <label>Nhà cung cấp *</label>
            <div style="display:flex;gap:6px;">
              <select class="form-control" id="p-supplier" style="flex:1">
                <option value="">-- Chọn NCC --</option>
                ${suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
              </select>
              <button class="btn btn--ghost btn--sm" id="p-add-ncc" title="Thêm NCC mới" style="white-space:nowrap;">+ NCC mới</button>
            </div>
          </div>
          <div class="form-group" style="flex:1">
            <label>Ngày nhập</label>
            <input type="date" class="form-control" id="p-date" value="${Utils.toInputDate(null)}"/>
          </div>
        </div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-weight:700;">Danh sách hàng hóa nhập</div>
          <div style="font-size:12px;color:var(--text-muted);">Chọn có sẵn hoặc bấm <strong>+ Mới</strong> để thêm sản phẩm ngay</div>
        </div>
        <div id="p-items"></div>
        <button class="btn btn--ghost btn--sm" id="p-add-item" style="margin-top:4px;">+ Thêm mặt hàng</button>
        <div class="divider"></div>
        <div class="form-row">
          <div class="form-group">
            <label>Tổng tiền</label>
            <input class="form-control" id="p-total" readonly style="background:var(--surface-2);font-weight:700;font-size:16px;color:var(--primary);"/>
          </div>
          <div class="form-group">
            <label>Đã trả ngay (đ)</label>
            <input class="form-control" type="number" id="p-paid" value="0" min="0"/>
          </div>
        </div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="p-note" placeholder="Ghi chú…"/></div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="pm-cancel">Hủy</button>
          <button class="btn btn--primary" id="pm-save">💾 Lưu phiếu nhập</button>
        </div>
      </div>
    </div>`;

    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => { overlay.classList.remove('modal-overlay--show'); setTimeout(() => overlay.style.display = 'none', 200); };
    Utils.qs('#pm-close').onclick  = close;
    Utils.qs('#pm-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };

    renderItems();

    Utils.qs('#p-add-item').onclick = () => {
      _syncItemValues();
      _pItems.push({ productId: '', qty: 1, price: 0, _newMode: false });
      renderItems();
    };
    Utils.qs('#p-paid').oninput = _purCalc;

    // Thêm NCC mới (inline prompt)
    Utils.qs('#p-add-ncc').onclick = () => {
      const name = prompt('Tên nhà cung cấp:');
      if (!name?.trim()) return;
      const phone = prompt('Số điện thoại (bỏ trống nếu không có):');
      const s = DB.insert('suppliers', { name: name.trim(), phone: phone || '' });
      const sel = Utils.qs('#p-supplier');
      if (sel) { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; o.selected = true; sel.appendChild(o); }
      Utils.toast('Đã thêm nhà cung cấp');
    };

    Utils.qs('#pm-save').onclick = () => { _syncItemValues(); _savePurchase(close); };
  }

  /* ─────────────── TÍNH TỔNG ─────────────── */
  function _purCalc() {
    const total = _pItems.reduce((s, it, i) => {
      const q = parseFloat(Utils.qs(`#pi-q-${i}`)?.value) || it.qty || 0;
      const p = parseFloat(Utils.qs(`#pi-price-${i}`)?.value) || it.price || 0;
      return s + q * p;
    }, 0);
    const el = Utils.qs('#p-total');
    if (el) el.value = Utils.formatVND(total);
  }

  /* ─────────────── LƯU PHIẾU NHẬP ─────────────── */
  function _savePurchase(close) {
    const supplierId = Utils.qs('#p-supplier')?.value;
    if (!supplierId) { Utils.toast('Chọn nhà cung cấp', 'error'); return; }

    // Xử lý từng item — tạo sản phẩm mới nếu cần
    const items = [];
    for (let i = 0; i < _pItems.length; i++) {
      const it = _pItems[i];
      const qty   = parseFloat(Utils.qs(`#pi-q-${i}`)?.value) || it.qty || 1;
      const price = parseFloat(Utils.qs(`#pi-price-${i}`)?.value) || it.price || 0;

      if (it._newMode) {
        // Tạo sản phẩm mới
        const name   = (Utils.qs(`#pi-new-name-${i}`)?.value || it._newName || '').trim();
        if (!name) { Utils.toast(`Dòng ${i + 1}: Nhập tên sản phẩm mới`, 'error'); return; }
        const origin = (Utils.qs(`#pi-new-origin-${i}`)?.value || it._newOrigin || '').trim();
        const unit   = Utils.qs(`#pi-new-unit-${i}`)?.value || it._newUnit || 'kg';
        const ws     = parseFloat(Utils.qs(`#pi-new-ws-${i}`)?.value) || it._newWS || 0;
        const rt     = parseFloat(Utils.qs(`#pi-new-rt-${i}`)?.value) || it._newRT || 0;
        const newP   = DB.insert('products', { name, origin, unit, buyPrice: price, wholeSalePrice: ws, retailPrice: rt, minStock: 5 });
        items.push({ productId: newP.id, qty, price });
      } else {
        const productId = Utils.qs(`#pi-p-${i}`)?.value || it.productId;
        if (!productId) continue;
        items.push({ productId, qty, price });
      }
    }

    if (!items.length) { Utils.toast('Thêm ít nhất 1 mặt hàng', 'error'); return; }

    const total   = items.reduce((s, it) => s + it.qty * it.price, 0);
    const paid    = parseFloat(Utils.qs('#p-paid')?.value) || 0;
    const dateVal = Utils.qs('#p-date')?.value;

    DB.insert('purchases', {
      supplierId,
      date:  dateVal ? new Date(dateVal).toISOString() : new Date().toISOString(),
      items, total, paid,
      note:  Utils.qs('#p-note')?.value || ''
    });

    const newCount = _pItems.filter(it => it._newMode).length;
    Utils.toast(newCount > 0
      ? `Đã tạo ${newCount} sản phẩm mới & lưu phiếu nhập — tồn kho cập nhật`
      : 'Đã tạo phiếu nhập — tồn kho cập nhật'
    );
    close();
    _renderList();
  }

  /* ─────────────── MODAL TRẢ TIỀN NCC ─────────────── */
  function _openPayModal(purchaseId) {
    const pur = DB.findById('purchases', purchaseId);
    if (!pur) return;
    const paid2 = DB.getAll('payments_out').filter(p => p.purchaseId === purchaseId).reduce((s, p) => s + (p.amount || 0), 0);
    const rem   = Math.max(0, (pur.total || 0) - (pur.paid || 0) - paid2);
    const supplierMap = Object.fromEntries(DB.getAll('suppliers').map(s => [s.id, s.name]));
    const overlay = Utils.qs('#pury-modal');
    overlay.style.display = 'flex';
    overlay.innerHTML = `<div class="modal" style="max-width:440px">
      <div class="modal__header"><span class="modal__title">Trả tiền nhà cung cấp</span><button class="modal__close" id="py-close">✕</button></div>
      <div class="modal__body">
        <div style="background:var(--surface-2);border-radius:8px;padding:14px;margin-bottom:16px;">
          <div>NCC: <strong>${supplierMap[pur.supplierId] || '—'}</strong></div>
          <div>Còn nợ: <strong class="debt-positive">${Utils.formatVND(rem)}</strong></div>
        </div>
        <div class="form-group"><label>Số tiền trả *</label><input class="form-control" type="number" id="py-amount" value="${rem}" min="0"/></div>
        <div class="form-group"><label>Ngày trả</label><input type="date" class="form-control" id="py-date" value="${Utils.toInputDate(null)}"/></div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="py-note"/></div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="py-cancel">Hủy</button>
          <button class="btn btn--accent" id="py-save">✅ Xác nhận trả tiền</button>
        </div>
      </div>
    </div>`;
    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => { overlay.classList.remove('modal-overlay--show'); setTimeout(() => overlay.style.display = 'none', 200); };
    Utils.qs('#py-close').onclick  = close;
    Utils.qs('#py-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };
    Utils.qs('#py-save').onclick = () => {
      const amount = parseFloat(Utils.qs('#py-amount').value) || 0;
      if (!amount) { Utils.toast('Nhập số tiền', 'error'); return; }
      const dateVal = Utils.qs('#py-date').value;
      DB.insert('payments_out', { purchaseId, supplierId: pur.supplierId, amount, date: dateVal ? new Date(dateVal).toISOString() : new Date().toISOString(), note: Utils.qs('#py-note').value });
      Utils.toast('Đã ghi nhận trả tiền'); close(); _renderList();
    };
  }

  /* ─────────────── XÓA ─────────────── */
  async function _del(id) {
    if (await Utils.confirm('Xóa phiếu nhập này?')) {
      DB.remove('purchases', id);
      Utils.toast('Đã xóa', 'info');
      _renderList();
    }
  }

  return { render, init, _pay: _openPayModal, _del };
})();
