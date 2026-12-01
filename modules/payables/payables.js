const Payables = (() => {
  function render() {
    return `
<div class="page-header">
  <h1>💳 Công nợ nhà cung cấp</h1>
  <button class="btn btn--primary" id="btn-add-supplier">+ Thêm NCC</button>
</div>
<div class="stat-grid" style="grid-template-columns:repeat(2,1fr);margin-bottom:20px;" id="pay-stats"></div>
<div class="card">
  <div class="card__header"><span class="card__title">Danh sách nhà cung cấp</span></div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr><th>Nhà cung cấp</th><th>Số điện thoại</th><th>Địa chỉ</th><th>Tổng đã nhập</th><th>Công nợ</th><th style="width:100px">Thao tác</th></tr></thead>
      <tbody id="pay-tbody"></tbody>
    </table>
  </div>
  <div id="pay-empty" class="empty-state" style="display:none;padding:40px 0;"><span class="empty-state__icon">💳</span><p>Chưa có nhà cung cấp nào</p></div>
</div>
<div id="pay-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _renderStats();
    _renderList();
    Utils.qs('#btn-add-supplier').onclick=()=>_openModal(null);
  }

  function _renderStats() {
    const suppliers=DB.getAll('suppliers');
    const total=suppliers.reduce((s,x)=>s+DB.getSupplierDebt(x.id),0);
    const count=suppliers.filter(x=>DB.getSupplierDebt(x.id)>0).length;
    const el=Utils.qs('#pay-stats');
    if(!el) return;
    el.innerHTML=`
      <div class="stat-card stat-card--danger"><div class="stat-card__icon">💳</div><div class="stat-card__label">Tổng đang nợ NCC</div><div class="stat-card__value">${Utils.formatVND(total)}</div></div>
      <div class="stat-card"><div class="stat-card__icon">🏪</div><div class="stat-card__label">NCC còn nợ</div><div class="stat-card__value">${count} NCC</div></div>`;
  }

  function _renderList() {
    const tbody=Utils.qs('#pay-tbody');
    const empty=Utils.qs('#pay-empty');
    if(!tbody) return;
    const data=DB.getAll('suppliers');
    if(!data.length){tbody.innerHTML='';empty.style.display='';return;}
    empty.style.display='none';
    tbody.innerHTML=data.map(s=>{
      const debt=DB.getSupplierDebt(s.id);
      const total=DB.getAll('purchases').filter(p=>p.supplierId===s.id).reduce((sum,p)=>sum+(p.total||0),0);
      return `<tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.phone||'—'}</td>
        <td style="color:var(--text-muted)">${Utils.truncate(s.address||'—',30)}</td>
        <td class="amount">${Utils.formatVND(total)}</td>
        <td class="${debt>0?'debt-positive':'debt-zero'}">${Utils.formatVND(debt)}</td>
        <td class="actions-cell">
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Payables._edit('${s.id}')" title="Sửa">✏️</button>
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Payables._del('${s.id}')" title="Xóa">🗑️</button>
        </td></tr>`;
    }).join('');
  }

  function _openModal(id) {
    const s=id?DB.findById('suppliers',id):null;
    const overlay=Utils.qs('#pay-modal');
    overlay.style.display='flex';
    overlay.innerHTML=`<div class="modal" style="max-width:480px">
      <div class="modal__header"><span class="modal__title">${s?'Sửa nhà cung cấp':'Thêm nhà cung cấp'}</span><button class="modal__close" id="modal-close">✕</button></div>
      <div class="modal__body">
        <div class="form-row">
          <div class="form-group"><label>Tên NCC *</label><input class="form-control" id="f-name" value="${s?.name||''}" placeholder="Công ty ABC…"/></div>
          <div class="form-group"><label>Số điện thoại</label><input class="form-control" id="f-phone" value="${s?.phone||''}" placeholder="0901234567"/></div>
        </div>
        <div class="form-group"><label>Địa chỉ</label><input class="form-control" id="f-address" value="${s?.address||''}" placeholder="Địa chỉ NCC…"/></div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="f-note" value="${s?.note||''}"/></div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="modal-cancel">Hủy</button>
          <button class="btn btn--primary" id="modal-save">💾 Lưu</button>
        </div>
      </div></div>`;
    requestAnimationFrame(()=>overlay.classList.add('modal-overlay--show'));
    const close=()=>{overlay.classList.remove('modal-overlay--show');setTimeout(()=>overlay.style.display='none',200);};
    Utils.qs('#modal-close').onclick=close; Utils.qs('#modal-cancel').onclick=close;
    overlay.onclick=e=>{if(e.target===overlay)close();};
    Utils.qs('#modal-save').onclick=()=>{
      const name=Utils.qs('#f-name').value.trim();
      if(!name){Utils.toast('Nhập tên NCC','error');return;}
      const data={name,phone:Utils.qs('#f-phone').value.trim(),address:Utils.qs('#f-address').value.trim(),note:Utils.qs('#f-note').value.trim()};
      if(id){DB.update('suppliers',id,data);Utils.toast('Đã cập nhật NCC');}
      else  {DB.insert('suppliers',data);  Utils.toast('Đã thêm NCC');}
      close(); _renderStats(); _renderList();
    };
  }

  async function _del(id) {
    const s=DB.findById('suppliers',id);
    if(!s) return;
    if(await Utils.confirm(`Xóa nhà cung cấp "${s.name}"?`)){
      DB.remove('suppliers',id); Utils.toast('Đã xóa','info'); _renderStats(); _renderList();
    }
  }

  return { render, init, _edit: _openModal, _del };
})();
