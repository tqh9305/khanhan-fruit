const Inventory = (() => {
  let _search = '';

  function render() {
    return `
<div class="page-header">
  <h1>📦 Tồn kho</h1>
</div>
<div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px;" id="inv-stats"></div>
<div class="card">
  <div class="card__header">
    <span class="card__title">Danh sách tồn kho</span>
    <div class="search-input-wrap">
      <input class="search-input" id="inv-search" placeholder="Tìm hàng hóa…"/>
    </div>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr>
        <th>Tên hàng</th><th>Xuất xứ</th><th>Đơn vị</th>
        <th>Tổng nhập</th><th>Tổng bán</th><th>Đã điều chỉnh</th>
        <th>Tồn kho</th><th style="width:120px">Điều chỉnh</th>
      </tr></thead>
      <tbody id="inv-tbody"></tbody>
    </table>
  </div>
  <div id="inv-empty" class="empty-state" style="display:none;padding:40px 0;">
    <span class="empty-state__icon">📦</span><p>Chưa có hàng hóa nào</p>
  </div>
</div>

<!-- Lịch sử điều chỉnh -->
<div class="card" style="margin-top:20px;">
  <div class="card__header">
    <span class="card__title">📋 Lịch sử điều chỉnh tồn kho</span>
  </div>
  <div class="table-wrapper">
    <table class="data-table">
      <thead><tr><th>Ngày</th><th>Mặt hàng</th><th>Trước</th><th>Sau</th><th>Chênh lệch</th><th>Lý do</th></tr></thead>
      <tbody id="adj-tbody"></tbody>
    </table>
  </div>
  <div id="adj-empty" class="empty-state" style="display:none;padding:24px 0;">
    <span class="empty-state__icon">📋</span><p>Chưa có lần điều chỉnh nào</p>
  </div>
</div>

<div id="adj-modal" class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _search = '';
    _renderStats();
    _renderList();
    _renderHistory();
    Utils.qs('#inv-search').oninput = e => { _search = e.target.value.toLowerCase(); _renderList(); };
  }

  /* ──────────────── STATS ──────────────── */
  function _renderStats() {
    const all   = DB.getAllStock();
    const total = all.length;
    const low   = all.filter(p => p.stock <= (p.minStock || 5) && p.stock > 0).length;
    const out   = all.filter(p => p.stock <= 0).length;
    const el = Utils.qs('#inv-stats');
    if (!el) return;
    el.innerHTML = `
      <div class="stat-card">
        <div class="stat-card__icon">📦</div>
        <div class="stat-card__label">Tổng mặt hàng</div>
        <div class="stat-card__value">${total}</div>
      </div>
      <div class="stat-card stat-card--accent">
        <div class="stat-card__icon">⚠️</div>
        <div class="stat-card__label">Sắp hết hàng</div>
        <div class="stat-card__value">${low}</div>
      </div>
      <div class="stat-card stat-card--danger">
        <div class="stat-card__icon">🚫</div>
        <div class="stat-card__label">Hết hàng</div>
        <div class="stat-card__value">${out}</div>
      </div>`;
  }

  /* ──────────────── DANH SÁCH TỒN KHO ──────────────── */
  function _renderList() {
    const tbody = Utils.qs('#inv-tbody');
    const empty = Utils.qs('#inv-empty');
    if (!tbody) return;
    let data = DB.getAllStock();
    if (_search) data = data.filter(p =>
      (p.name || '').toLowerCase().includes(_search) ||
      (p.origin || '').toLowerCase().includes(_search)
    );
    if (!data.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';

    tbody.innerHTML = data.map(p => {
      const purchased = DB.getAll('purchases').flatMap(x => x.items || [])
                          .filter(i => i.productId === p.id).reduce((s, i) => s + (i.qty || 0), 0);
      const sold      = DB.getAll('sales').flatMap(x => x.items || [])
                          .filter(i => i.productId === p.id).reduce((s, i) => s + (i.qty || 0), 0);
      const adj       = DB.getAll('adjustments').filter(a => a.productId === p.id)
                          .reduce((s, a) => s + (a.delta || 0), 0);
      const cls = p.stock <= 0 ? 'badge--red' : p.stock <= (p.minStock || 5) ? 'badge--orange' : 'badge--green';
      return `<tr>
        <td><strong>${p.name}</strong></td>
        <td><span class="badge badge--gray">${p.origin || '—'}</span></td>
        <td>${p.unit || '—'}</td>
        <td style="color:var(--success)">${purchased} ${p.unit || ''}</td>
        <td style="color:var(--danger)">${sold} ${p.unit || ''}</td>
        <td style="color:var(--text-muted)">${adj >= 0 ? '+' : ''}${adj} ${p.unit || ''}</td>
        <td><span class="badge ${cls}" style="font-size:14px;padding:4px 10px;">${p.stock} ${p.unit || ''}</span></td>
        <td class="actions-cell">
          <button class="btn btn--ghost btn--sm" onclick="Inventory._adjust('${p.id}')" title="Điều chỉnh tồn kho">⚖️ Điều chỉnh</button>
        </td>
      </tr>`;
    }).join('');
  }

  /* ──────────────── LỊCH SỬ ĐIỀU CHỈNH ──────────────── */
  function _renderHistory() {
    const tbody = Utils.qs('#adj-tbody');
    const empty = Utils.qs('#adj-empty');
    if (!tbody) return;
    const adjs    = DB.getAll('adjustments').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const prodMap = Object.fromEntries(DB.getAll('products').map(p => [p.id, p]));
    if (!adjs.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    tbody.innerHTML = adjs.map(a => {
      const p     = prodMap[a.productId];
      const delta = (a.delta !== undefined) ? a.delta : ((a.qtyAfter || 0) - (a.qtyBefore || 0));
      return `<tr>
        <td>${Utils.formatDate(a.date)}</td>
        <td><strong>${p ? p.name : '—'}</strong></td>
        <td>${a.qtyBefore ?? '—'} ${p?.unit || ''}</td>
        <td>${a.qtyAfter  ?? '—'} ${p?.unit || ''}</td>
        <td class="${delta >= 0 ? 'debt-zero' : 'debt-positive'}" style="font-weight:600;">
          ${delta >= 0 ? '+' : ''}${delta} ${p?.unit || ''}
        </td>
        <td style="color:var(--text-muted)">${a.reason || '—'}</td>
      </tr>`;
    }).join('');
  }

  /* ──────────────── MODAL ĐIỀU CHỈNH ──────────────── */
  function _openAdjustModal(productId) {
    const p       = DB.findById('products', productId);
    if (!p) return;
    const current = DB.getStock(productId);
    const overlay = Utils.qs('#adj-modal');
    overlay.style.display = 'flex';

    overlay.innerHTML = `<div class="modal" style="max-width:460px">
      <div class="modal__header">
        <span class="modal__title">⚖️ Điều chỉnh tồn kho</span>
        <button class="modal__close" id="am-close">✕</button>
      </div>
      <div class="modal__body">

        <!-- Tên hàng -->
        <div style="background:var(--bg);border-radius:8px;padding:12px 16px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:700;font-size:15px;">${p.name}</div>
            <div style="font-size:12px;color:var(--text-muted);">${p.origin || ''} · ${p.unit || ''}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;color:var(--text-muted);">Tồn hiện tại (hệ thống)</div>
            <div style="font-size:22px;font-weight:700;color:var(--primary);">${current} ${p.unit || ''}</div>
          </div>
        </div>

        <!-- Nhập tồn thực tế -->
        <div class="form-group">
          <label>Tồn kho thực tế (sau kiểm đếm) *</label>
          <div style="display:flex;align-items:center;gap:10px;">
            <input class="form-control" type="number" id="am-actual"
              value="${current}" min="0" step="0.1"
              style="font-size:20px;font-weight:700;color:var(--accent);flex:1;"/>
            <span style="color:var(--text-muted);font-size:14px;">${p.unit || ''}</span>
          </div>
        </div>

        <!-- Hiển thị chênh lệch realtime -->
        <div id="am-delta-display" style="background:var(--bg);border-radius:8px;padding:10px 14px;margin-bottom:16px;text-align:center;font-size:15px;">
          Chênh lệch: <strong id="am-delta-val" style="font-size:18px;">0</strong>
        </div>

        <!-- Ngày & lý do -->
        <div class="form-row">
          <div class="form-group">
            <label>Ngày kiểm kho</label>
            <input type="date" class="form-control" id="am-date" value="${Utils.toInputDate(null)}"/>
          </div>
          <div class="form-group" style="flex:2">
            <label>Lý do điều chỉnh *</label>
            <input class="form-control" id="am-reason"
              placeholder="VD: Kiểm kho thực tế, hàng hỏng, mất mát…"/>
          </div>
        </div>

        <div class="form-actions">
          <button class="btn btn--ghost" id="am-cancel">Hủy</button>
          <button class="btn btn--primary" id="am-save">✅ Lưu điều chỉnh</button>
        </div>
      </div>
    </div>`;

    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => {
      overlay.classList.remove('modal-overlay--show');
      setTimeout(() => overlay.style.display = 'none', 200);
    };
    Utils.qs('#am-close').onclick  = close;
    Utils.qs('#am-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };

    // Cập nhật chênh lệch realtime
    Utils.qs('#am-actual').addEventListener('input', () => {
      const actual = parseFloat(Utils.qs('#am-actual').value) || 0;
      const delta  = actual - current;
      const el     = Utils.qs('#am-delta-val');
      const wrap   = Utils.qs('#am-delta-display');
      if (el) {
        el.textContent = (delta >= 0 ? '+' : '') + delta + ' ' + (p.unit || '');
        el.style.color = delta > 0 ? 'var(--success)' : delta < 0 ? 'var(--danger)' : 'var(--text-muted)';
        wrap.style.borderLeft = delta !== 0 ? `3px solid ${delta > 0 ? 'var(--success)' : 'var(--danger)'}` : '';
      }
    });

    Utils.qs('#am-save').onclick = () => {
      const actual = parseFloat(Utils.qs('#am-actual').value);
      if (isNaN(actual) || actual < 0) { Utils.toast('Nhập số tồn kho thực tế', 'error'); return; }
      const reason = Utils.qs('#am-reason').value.trim();
      if (!reason) { Utils.toast('Nhập lý do điều chỉnh', 'error'); return; }
      const delta   = actual - current;
      if (delta === 0) { Utils.toast('Tồn kho không thay đổi', 'info'); close(); return; }
      const dateVal = Utils.qs('#am-date').value;
      DB.insert('adjustments', {
        productId,
        qtyBefore: current,
        qtyAfter:  actual,
        delta,
        reason,
        date: dateVal ? new Date(dateVal).toISOString() : new Date().toISOString()
      });
      Utils.toast(`Đã điều chỉnh tồn kho: ${delta >= 0 ? '+' : ''}${delta} ${p.unit || ''}`);
      close();
      _renderStats();
      _renderList();
      _renderHistory();
    };
  }

  return { render, init, _adjust: _openAdjustModal };
})();
