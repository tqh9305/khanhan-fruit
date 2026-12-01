const Expenses = (() => {
  let _month = new Date().toISOString().slice(0,7);

  function render() {
    return `
<div class="page-header">
  <h1>💰 Chi phí</h1>
  <button class="btn btn--primary" id="btn-add-expense">+ Ghi chi phí</button>
</div>
<div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px;" id="exp-stats"></div>
<div class="card">
  <div class="card__header">
    <span class="card__title">Danh sách chi phí</span>
    <div style="display:flex;gap:8px;align-items:center;">
      <label style="font-size:13px;color:var(--text-muted);">Tháng:</label>
      <input type="month" class="form-control" id="exp-month" value="${_month}" style="width:160px;"/>
    </div>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr><th>Ngày</th><th>Danh mục</th><th>Số tiền</th><th>Ghi chú</th><th style="width:80px">Thao tác</th></tr></thead>
      <tbody id="exp-tbody"></tbody>
    </table>
  </div>
  <div id="exp-empty" class="empty-state" style="display:none;padding:40px 0;">
    <span class="empty-state__icon">💰</span><p>Chưa có chi phí nào</p>
  </div>
</div>
<div id="exp-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _renderStats();
    _renderList();
    Utils.qs('#btn-add-expense').onclick = () => _openModal();
    Utils.qs('#exp-month').onchange = e => { _month=e.target.value; _renderStats(); _renderList(); };
  }

  function _renderStats() {
    const [y,m] = _month.split('-').map(Number);
    const start = new Date(y,m-1,1).toISOString();
    const end   = new Date(y,m,0,23,59,59).toISOString();
    const data  = DB.getAll('expenses').filter(e=>e.date>=start&&e.date<=end);
    const total = data.reduce((s,e)=>s+(e.amount||0),0);
    const cats  = DB.getAll('expense_cats');
    const byCat = cats.map(c=>({ name:c.name, total:data.filter(e=>e.categoryId===c.id).reduce((s,e)=>s+(e.amount||0),0) }))
                      .filter(c=>c.total>0).sort((a,b)=>b.total-a.total);
    const top = byCat[0];
    const el = Utils.qs('#exp-stats');
    if (!el) return;
    el.innerHTML = `
      <div class="stat-card stat-card--danger"><div class="stat-card__icon">💸</div><div class="stat-card__label">Tổng chi phí tháng</div><div class="stat-card__value">${Utils.formatVND(total)}</div></div>
      <div class="stat-card"><div class="stat-card__icon">📋</div><div class="stat-card__label">Số khoản chi</div><div class="stat-card__value">${data.length} khoản</div></div>
      <div class="stat-card stat-card--accent"><div class="stat-card__icon">🏷️</div><div class="stat-card__label">Chi nhiều nhất</div><div class="stat-card__value" style="font-size:14px">${top?top.name:'—'}</div></div>`;
  }

  function _renderList() {
    const tbody = Utils.qs('#exp-tbody'), empty = Utils.qs('#exp-empty');
    if (!tbody) return;
    const [y,m] = _month.split('-').map(Number);
    const start = new Date(y,m-1,1).toISOString();
    const end   = new Date(y,m,0,23,59,59).toISOString();
    const cats  = Object.fromEntries(DB.getAll('expense_cats').map(c=>[c.id,c.name]));
    const data  = DB.getAll('expenses').filter(e=>e.date>=start&&e.date<=end).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    if (!data.length) { tbody.innerHTML=''; empty.style.display=''; return; }
    empty.style.display='none';
    tbody.innerHTML = data.map(e=>`<tr>
      <td>${Utils.formatDate(e.date)}</td>
      <td><span class="badge badge--gray">${cats[e.categoryId]||'Khác'}</span></td>
      <td class="debt-positive">${Utils.formatVND(e.amount)}</td>
      <td style="color:var(--text-muted)">${e.note||'—'}</td>
      <td><button class="btn btn--ghost btn--sm btn--icon" onclick="Expenses._del('${e.id}')">🗑️</button></td>
    </tr>`).join('');
  }

  function _openModal() {
    const overlay = Utils.qs('#exp-modal');
    overlay.style.display = 'flex';
    const cats = DB.getAll('expense_cats');
    overlay.innerHTML = `<div class="modal" style="max-width:440px">
      <div class="modal__header"><span class="modal__title">Ghi chi phí</span><button class="modal__close" id="em-close">✕</button></div>
      <div class="modal__body">
        <div class="form-row">
          <div class="form-group"><label>Danh mục *</label>
            <div style="display:flex;gap:6px;">
              <select class="form-control" id="e-cat" style="flex:1">
                ${cats.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}
              </select>
              <button class="btn btn--ghost btn--sm" id="e-add-cat" title="Thêm danh mục">+</button>
            </div>
          </div>
          <div class="form-group"><label>Ngày</label><input type="date" class="form-control" id="e-date" value="${Utils.toInputDate(null)}"/></div>
        </div>
        <div class="form-group"><label>Số tiền (đ) *</label><input class="form-control" type="number" id="e-amount" placeholder="0" min="0"/></div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="e-note" placeholder="Mô tả chi phí…"/></div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="em-cancel">Hủy</button>
          <button class="btn btn--primary" id="em-save">💾 Lưu</button>
        </div>
      </div></div>`;
    requestAnimationFrame(()=>overlay.classList.add('modal-overlay--show'));
    const close = ()=>{ overlay.classList.remove('modal-overlay--show'); setTimeout(()=>overlay.style.display='none',200); };
    Utils.qs('#em-close').onclick=close; Utils.qs('#em-cancel').onclick=close;
    overlay.onclick=e=>{if(e.target===overlay)close();};

    // Nút thêm danh mục — dùng closure, KHÔNG tham chiếu const Expenses
    Utils.qs('#e-add-cat').onclick = () => {
      const name = prompt('Tên danh mục chi phí:');
      if (!name?.trim()) return;
      const c = DB.insert('expense_cats',{name:name.trim()});
      const sel = Utils.qs('#e-cat');
      if (sel) { const o=document.createElement('option'); o.value=c.id; o.textContent=c.name; o.selected=true; sel.appendChild(o); }
      Utils.toast('Đã thêm danh mục');
    };

    Utils.qs('#em-save').onclick = () => {
      const categoryId = Utils.qs('#e-cat').value;
      const amount = parseFloat(Utils.qs('#e-amount').value)||0;
      if (!amount) { Utils.toast('Nhập số tiền','error'); return; }
      const dateVal = Utils.qs('#e-date').value;
      DB.insert('expenses',{ categoryId, amount, date:dateVal?new Date(dateVal).toISOString():new Date().toISOString(), note:Utils.qs('#e-note').value.trim() });
      Utils.toast('Đã ghi chi phí'); close(); _renderStats(); _renderList();
    };
  }

  async function _del(id) {
    if (await Utils.confirm('Xóa khoản chi này?')) {
      DB.remove('expenses',id); Utils.toast('Đã xóa','info'); _renderStats(); _renderList();
    }
  }

  return { render, init, _del };
})();
