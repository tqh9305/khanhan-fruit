const Dashboard = (() => {

  function render() {
    return `
<div class="page-header">
  <h1>📊 Tổng quan hôm nay</h1>
  <span id="dash-period" style="color:var(--text-muted);font-size:13px;"></span>
</div>

<div class="stat-grid" id="stat-grid"></div>

<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">
  <div class="card">
    <div class="card__header">
      <span class="card__title">⚠️ Khách còn nợ</span>
      <a href="#/sales" class="btn btn--ghost btn--sm">Xem tất cả</a>
    </div>
    <div id="dash-top-debtors" style="min-height:80px;"></div>
  </div>
  <div class="card">
    <div class="card__header">
      <span class="card__title">📦 Hàng sắp hết tồn kho</span>
      <a href="#/inventory" class="btn btn--ghost btn--sm">Xem kho</a>
    </div>
    <div id="dash-low-stock" style="min-height:80px;"></div>
  </div>
</div>

<div class="card">
  <div class="card__header">
    <span class="card__title">🧾 Phiếu bán gần nhất</span>
    <a href="#/sales" class="btn btn--accent btn--sm">+ Tạo phiếu bán</a>
  </div>
  <div id="dash-recent-sales"></div>
</div>`;
  }

  function init() {
    _renderStats();
    _renderTopDebtors();
    _renderLowStock();
    _renderRecentSales();
  }

  function _renderStats() {
    const now = new Date();
    const som = Utils.startOfMonth();
    const eom = Utils.endOfMonth();
    const sales     = DB.getAll('sales');
    const customers = DB.getAll('customers');
    const suppliers = DB.getAll('suppliers');
    const expenses  = DB.getAll('expenses');

    const revenueMonth = sales
      .filter(s => s.date >= som && s.date <= eom)
      .reduce((sum, s) => sum + (s.total || 0), 0);

    const totalDebt = customers.reduce((sum, c) => sum + DB.getCustomerDebt(c.id), 0);
    const totalPayable = suppliers.reduce((sum, s) => sum + DB.getSupplierDebt(s.id), 0);

    const expenseMonth = expenses
      .filter(e => e.date >= som && e.date <= eom)
      .reduce((sum, e) => sum + (e.amount || 0), 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const ordersToday = sales.filter(s => (s.date || '').slice(0, 10) === todayStr).length;

    const stats = [
      { icon: '💵', label: 'Doanh thu tháng này', value: Utils.formatVND(revenueMonth), mod: '' },
      { icon: '🧾', label: 'Đơn hàng hôm nay',   value: ordersToday + ' đơn',          mod: '--accent' },
      { icon: '⚠️', label: 'Khách còn nợ',        value: Utils.formatVND(totalDebt),    mod: '--danger' },
      { icon: '🚚', label: 'Đang nợ NCC',         value: Utils.formatVND(totalPayable), mod: '' },
      { icon: '💸', label: 'Chi phí tháng này',   value: Utils.formatVND(expenseMonth), mod: '' },
    ];

    const grid = document.getElementById('stat-grid');
    if (!grid) return;
    grid.innerHTML = stats.map(s => `
      <div class="stat-card stat-card${s.mod}">
        <div class="stat-card__icon">${s.icon}</div>
        <div class="stat-card__label">${s.label}</div>
        <div class="stat-card__value">${s.value}</div>
      </div>`).join('');

    const period = document.getElementById('dash-period');
    if (period) {
      const m = String(now.getMonth() + 1).padStart(2, '0');
      period.textContent = `Tháng ${m}/${now.getFullYear()}`;
    }
  }

  function _renderTopDebtors() {
    const el = document.getElementById('dash-top-debtors');
    if (!el) return;
    const withDebt = DB.getAll('customers')
      .map(c => ({ ...c, debt: DB.getCustomerDebt(c.id) }))
      .filter(c => c.debt > 0)
      .sort((a, b) => b.debt - a.debt)
      .slice(0, 5);

    if (!withDebt.length) {
      el.innerHTML = `<div class="empty-state" style="padding:20px 0;"><span class="empty-state__icon">✅</span><p>Không có công nợ khách hàng</p></div>`;
      return;
    }
    el.innerHTML = withDebt.map(c => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 20px;border-bottom:1px solid var(--border);">
        <div><div style="font-weight:600;">${c.name}</div><div style="font-size:12px;color:var(--text-muted);">${c.phone || ''}</div></div>
        <div class="debt-positive">${Utils.formatVND(c.debt)}</div>
      </div>`).join('');
  }

  function _renderLowStock() {
    const el = document.getElementById('dash-low-stock');
    if (!el) return;
    const low = DB.getAllStock()
      .filter(p => p.stock <= (p.minStock || 5))
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 5);

    if (!low.length) {
      el.innerHTML = `<div class="empty-state" style="padding:20px 0;"><span class="empty-state__icon">✅</span><p>Tồn kho đang ổn định</p></div>`;
      return;
    }
    el.innerHTML = low.map(p => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 20px;border-bottom:1px solid var(--border);">
        <div><div style="font-weight:600;">${p.name}</div><div style="font-size:12px;color:var(--text-muted);">${p.origin || ''}</div></div>
        <span class="badge ${p.stock <= 0 ? 'badge--red' : 'badge--orange'}">${p.stock} ${p.unit || ''}</span>
      </div>`).join('');
  }

  function _renderRecentSales() {
    const el = document.getElementById('dash-recent-sales');
    if (!el) return;
    const sales = DB.getAll('sales')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 8);
    const customerMap = Object.fromEntries(DB.getAll('customers').map(c => [c.id, c.name]));

    if (!sales.length) {
      el.innerHTML = `<div class="empty-state" style="padding:32px 0;"><span class="empty-state__icon">🧾</span><p>Chưa có phiếu bán nào. <a href="#/sales" style="color:var(--primary);">Tạo phiếu đầu tiên →</a></p></div>`;
      return;
    }
    const rows = sales.map(s => {
      const paid = DB.getAll('payments_in').filter(p => p.saleId === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
      const remaining = Math.max(0, (s.total || 0) - (s.paid || 0) - paid);
      return `<tr>
        <td>${Utils.formatDate(s.date)}</td>
        <td style="font-weight:600;">${customerMap[s.customerId] || '—'}</td>
        <td>${(s.items || []).length} mặt hàng</td>
        <td class="amount">${Utils.formatVND(s.total)}</td>
        <td>${Utils.formatVND(s.paid || 0)}</td>
        <td class="${remaining > 0 ? 'debt-positive' : 'debt-zero'}">${Utils.formatVND(remaining)}</td>
      </tr>`;
    }).join('');

    el.innerHTML = `<div class="table-wrapper"><table class="data-table">
      <thead><tr><th>Ngày</th><th>Khách hàng</th><th>Hàng hóa</th><th>Tổng tiền</th><th>Đã thu</th><th>Còn nợ</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }

  return { render, init };
})();
