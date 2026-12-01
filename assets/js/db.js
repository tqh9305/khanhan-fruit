/**
 * db.js — Lớp trừu tượng dữ liệu duy nhất được phép đọc/ghi localStorage
 * Tất cả module khác phải đi qua DB.*() thay vì gọi localStorage trực tiếp
 */

const DB = (() => {
  const PREFIX = 'khanhan_';

  const STORES = [
    'customers', 'suppliers', 'products',
    'sales', 'payments_in',
    'purchases', 'payments_out',
    'adjustments',
    'expenses', 'expense_cats', 'kiotviet_cash', 'migration_imports'
  ];

  function _key(store) {
    return PREFIX + store;
  }

  function _genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function getAll(store) {
    try {
      return JSON.parse(localStorage.getItem(_key(store))) || [];
    } catch {
      return [];
    }
  }

  function save(store, arr) {
    localStorage.setItem(_key(store), JSON.stringify(arr));
  }

  function insert(store, record) {
    return insertMany(store, [record])[0];
  }

  function insertMany(store, records) {
    const createdAt = new Date().toISOString();
    const items = records.map(record => ({ ...record, id: _genId(), createdAt }));
    save(store, [...getAll(store), ...items]);
    return items;
  }

  function update(store, id, changes) {
    const arr = getAll(store);
    const idx = arr.findIndex(r => r.id === id);
    if (idx === -1) return null;
    arr[idx] = { ...arr[idx], ...changes, updatedAt: new Date().toISOString() };
    save(store, arr);
    return arr[idx];
  }

  function remove(store, id) {
    const arr = getAll(store).filter(r => r.id !== id);
    save(store, arr);
  }

  function findById(store, id) {
    return getAll(store).find(r => r.id === id) || null;
  }

  function findWhere(store, predicate) {
    return getAll(store).filter(predicate);
  }

  // ── Tồn kho tính động ──────────────────────────────────────────────────────
  function getStock(productId) {
    const purchased = getAll('purchases')
      .flatMap(p => p.items || [])
      .filter(i => i.productId === productId)
      .reduce((s, i) => s + (i.qty || 0), 0);

    const sold = getAll('sales')
      .flatMap(s => s.items || [])
      .filter(i => i.productId === productId)
      .reduce((s, i) => s + (i.qty || 0), 0);

    const adjusted = getAll('adjustments')
      .filter(a => a.productId === productId)
      .reduce((s, a) => s + (a.delta || 0), 0);

    return purchased - sold + adjusted;
  }

  function getAllStock() {
    const products = getAll('products');
    return products.map(p => ({ ...p, stock: getStock(p.id) }));
  }

  // ── Công nợ tính động ──────────────────────────────────────────────────────
  function getCustomerDebt(customerId) {
    const totalSales = getAll('sales')
      .filter(s => s.customerId === customerId)
      .reduce((s, sale) => s + (sale.total || 0) - (sale.paid || 0), 0);

    const totalPaid = getAll('payments_in')
      .filter(p => p.customerId === customerId)
      .reduce((s, p) => s + (p.amount || 0), 0);

    return Math.max(0, (findById('customers', customerId)?.openingDebt || 0) + totalSales - totalPaid);
  }

  function getSupplierDebt(supplierId) {
    const totalPurchases = getAll('purchases')
      .filter(p => p.supplierId === supplierId)
      .reduce((s, p) => s + (p.total || 0) - (p.paid || 0), 0);

    const totalPaid = getAll('payments_out')
      .filter(p => p.supplierId === supplierId)
      .reduce((s, p) => s + (p.amount || 0), 0);

    return Math.max(0, (findById('suppliers', supplierId)?.openingDebt || 0) + totalPurchases - totalPaid);
  }

  // ── Backup / Restore ───────────────────────────────────────────────────────
  function exportAll() {
    const data = {};
    STORES.forEach(s => { data[s] = getAll(s); });
    data._exportedAt = new Date().toISOString();
    return JSON.stringify(data, null, 2);
  }

  function importAll(jsonString) {
    const data = JSON.parse(jsonString);
    STORES.forEach(s => {
      if (Array.isArray(data[s])) save(s, data[s]);
    });
  }

  function clearAll() {
    STORES.forEach(s => localStorage.removeItem(_key(s)));
  }

  // ── Seed dữ liệu mẫu lần đầu ──────────────────────────────────────────────
  function seedIfEmpty() {
    if (getAll('expense_cats').length === 0) {
      ['Vận chuyển', 'Nhân công', 'Thuê mặt bằng', 'Điện nước', 'Khác'].forEach(name => {
        insert('expense_cats', { name });
      });
    }
  }

  return {
    getAll, save, insert, insertMany, update, remove, findById, findWhere,
    getStock, getAllStock,
    getCustomerDebt, getSupplierDebt,
    exportAll, importAll, clearAll,
    seedIfEmpty
  };
})();
