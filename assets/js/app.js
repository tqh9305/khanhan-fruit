/**
 * app.js — Router + khởi tạo app
 */

const App = (() => {

  const ROUTES = {
    '#/dashboard':  { label: 'Dashboard',         module: 'dashboard' },
    '#/customers':  { label: 'Khách hàng',         module: 'customers' },
    '#/products':   { label: 'Hàng hóa',           module: 'products' },
    '#/sales':      { label: 'Bán hàng',           module: 'sales' },
    '#/inventory':  { label: 'Tồn kho',            module: 'inventory' },
    '#/purchases':  { label: 'Nhập hàng',          module: 'purchases' },
    '#/payables':   { label: 'Công nợ NCC',        module: 'payables' },
    '#/finance':    { label: 'Báo cáo tài chính', module: 'finance' },
    '#/expenses':   { label: 'Chi phí',            module: 'expenses' },
  };

  const NAV_ITEMS = [
    { hash: '#/dashboard', icon: '📊', label: 'Dashboard' },
    { hash: '#/customers', icon: '👥', label: 'Khách hàng' },
    { hash: '#/products',  icon: '🍊', label: 'Hàng hóa' },
    { hash: '#/sales',     icon: '🧾', label: 'Bán hàng' },
    { hash: '#/inventory', icon: '📦', label: 'Tồn kho' },
    { hash: '#/purchases', icon: '🚚', label: 'Nhập hàng' },
    { hash: '#/payables',  icon: '💳', label: 'Công nợ NCC' },
    { hash: '#/expenses',  icon: '💰', label: 'Chi phí' },
    { hash: '#/finance',   icon: '📈', label: 'Báo cáo tài chính' },
  ];

  function buildNav() {
    const nav = Utils.qs('#sidebar-nav');
    NAV_ITEMS.forEach(item => {
      const li = Utils.el('li', {},
        Utils.el('a', {
          href: item.hash,
          class: 'nav-link',
          'data-hash': item.hash
        },
          Utils.el('span', { class: 'nav-link__icon' }, item.icon),
          Utils.el('span', { class: 'nav-link__label' }, item.label)
        )
      );
      nav.appendChild(li);
    });
  }

  function setActiveNav(hash) {
    Utils.qsa('.nav-link').forEach(a => {
      a.classList.toggle('nav-link--active', a.dataset.hash === hash);
    });
  }

  function updatePageTitle(hash) {
    const route = ROUTES[hash];
    const titleEl = Utils.qs('#page-title');
    if (titleEl) titleEl.textContent = route ? route.label : 'KhanhAn Fruit';
  }

  function loadModule(hash) {
    const route = ROUTES[hash];
    const contentEl = Utils.qs('#main-content');

    if (!route) {
      contentEl.innerHTML = `<div class="empty-state"><span class="empty-state__icon">🔍</span><p>Trang không tìm thấy</p></div>`;
      return;
    }

    // Mỗi module JS tự export render() trả về HTML string — không cần fetch()
    const moduleMap = {
      dashboard:  typeof Dashboard  !== 'undefined' ? Dashboard  : null,
      customers:  typeof Customers  !== 'undefined' ? Customers  : null,
      products:   typeof Products   !== 'undefined' ? Products   : null,
      sales:      typeof Sales      !== 'undefined' ? Sales      : null,
      inventory:  typeof Inventory  !== 'undefined' ? Inventory  : null,
      purchases:  typeof Purchases  !== 'undefined' ? Purchases  : null,
      payables:   typeof Payables   !== 'undefined' ? Payables   : null,
      finance:    typeof Finance    !== 'undefined' ? Finance    : null,
      expenses:   typeof Expenses   !== 'undefined' ? Expenses   : null,
    };

    const mod = moduleMap[route.module];

    if (mod && typeof mod.render === 'function') {
      contentEl.innerHTML = mod.render();
      mod.init?.();
    } else {
      contentEl.innerHTML = `
        <div class="coming-soon">
          <div class="coming-soon__icon">🚧</div>
          <h2 class="coming-soon__title">${route.label}</h2>
          <p class="coming-soon__sub">Module đang được phát triển</p>
        </div>`;
    }
  }

  function initModule(name) {
    const moduleMap = {
      dashboard:  () => typeof Dashboard  !== 'undefined' && Dashboard.init(),
      customers:  () => typeof Customers  !== 'undefined' && Customers.init(),
      products:   () => typeof Products   !== 'undefined' && Products.init(),
      sales:      () => typeof Sales      !== 'undefined' && Sales.init(),
      inventory:  () => typeof Inventory  !== 'undefined' && Inventory.init(),
      purchases:  () => typeof Purchases  !== 'undefined' && Purchases.init(),
      payables:   () => typeof Payables   !== 'undefined' && Payables.init(),
      expenses:   () => typeof Expenses   !== 'undefined' && Expenses.init(),
    };
    moduleMap[name]?.();
  }

  function navigate(hash) {
    const target = ROUTES[hash] ? hash : '#/dashboard';
    if (location.hash !== target) {
      location.hash = target;
      return;
    }
    setActiveNav(target);
    updatePageTitle(target);
    loadModule(target);
  }

  function init() {
    DB.seedIfEmpty();
    buildNav();

    window.addEventListener('hashchange', () => navigate(location.hash));
    navigate(location.hash || '#/dashboard');

    // Sidebar toggle trên màn hình nhỏ
    const toggleBtn = Utils.qs('#sidebar-toggle');
    const sidebar = Utils.qs('#sidebar');
    toggleBtn?.addEventListener('click', () => sidebar.classList.toggle('sidebar--open'));
  }

  return { init, navigate };
})();

document.addEventListener('DOMContentLoaded', async () => {
  await KiotVietOpening.load();
  App.init();
});
