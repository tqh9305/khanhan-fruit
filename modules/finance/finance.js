const Finance = (() => {
  const monthFormatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit'
  });

  function render() {
    return `
      <div class="page-header">
        <h1>Báo cáo tài chính</h1>
        <label for="finance-month">Tháng báo cáo
          <input class="form-control" type="month" id="finance-month">
        </label>
      </div>
      <div id="finance-report" aria-live="polite"></div>`;
  }

  function report(month) {
    const sum = (store, field) => DB.getAll(store)
      .filter(row => {
        const date = new Date(row.date || '');
        return !Number.isNaN(date.getTime()) && monthFormatter.format(date) === month;
      })
      .reduce((total, row) => total + (Number(row[field]) || 0), 0);

    const sales = sum('sales', 'total');
    const purchases = sum('purchases', 'total');
    const expenses = sum('expenses', 'amount');
    const paidByCustomers = sum('sales', 'paid');
    const collected = sum('payments_in', 'amount');
    const paidAtPurchase = sum('purchases', 'paid');
    const paidToSuppliers = sum('payments_out', 'amount');
    const incoming = paidByCustomers + collected;
    const outgoing = paidAtPurchase + paidToSuppliers + expenses;

    return {
      sales, purchases, expenses, paidByCustomers, collected, paidAtPurchase,
      paidToSuppliers, incoming, outgoing, net: incoming - outgoing,
      receivables: DB.getAll('customers').reduce((total, customer) =>
        total + DB.getCustomerDebt(customer.id), 0),
      payables: DB.getAll('suppliers').reduce((total, supplier) =>
        total + DB.getSupplierDebt(supplier.id), 0)
    };
  }

  function table(title, rows, note = '') {
    return `<section class="card" style="margin-bottom:16px">
      <div class="card__header"><h2 class="card__title">${title}</h2></div>
      <div class="table-wrapper"><table class="data-table" aria-label="${title}">
        <thead><tr><th scope="col">Chỉ tiêu</th><th scope="col" style="text-align:right">Số tiền</th></tr></thead>
        <tbody>${rows.map(([label, value]) =>
          `<tr><th scope="row">${label}</th><td class="amount" style="text-align:right">${Utils.formatVND(value)}</td></tr>`
        ).join('')}</tbody>
      </table></div>
      ${note ? `<p style="padding:12px 16px;color:var(--text-muted)">${note}</p>` : ''}
    </section>`;
  }

  function init() {
    const picker = Utils.qs('#finance-month');
    const output = Utils.qs('#finance-report');
    picker.value = monthFormatter.format(new Date());

    function update() {
      if (!picker.value) {
        output.textContent = 'Chọn tháng để xem báo cáo.';
        return;
      }
      const r = report(picker.value);
      const snapshots = DB.getAll('kiotviet_cash');
      output.innerHTML =
        table('Kinh doanh trong tháng', [
          ['Doanh thu theo phiếu bán', r.sales],
          ['Giá trị hàng nhập', r.purchases],
          ['Chi phí đã ghi nhận', r.expenses]
        ], 'Cần giá vốn xuất kho để tính lợi nhuận.') +
        table('Thu chi trong tháng', [
          ['Thu ngay khi bán', r.paidByCustomers],
          ['Thu công nợ khách hàng', r.collected],
          ['Tổng thu', r.incoming],
          ['Trả ngay khi nhập', r.paidAtPurchase],
          ['Trả công nợ nhà cung cấp', r.paidToSuppliers],
          ['Chi phí đã ghi nhận', r.expenses],
          ['Tổng chi', r.outgoing],
          ['Chênh lệch thu chi', r.net]
        ], 'Tổng chi tính các khoản chi phí đã ghi nhận là khoản đã chi.') +
        table('Công nợ hiện tại', [
          ['Phải thu khách hàng', r.receivables],
          ['Phải trả nhà cung cấp', r.payables]
        ], 'Số dư hiện tại gồm công nợ đầu kỳ và phát sinh đã ghi nhận đến nay.') +
        snapshots.map(snapshot => table('Sổ quỹ KiotViet', [
          ['Quỹ đầu kỳ', snapshot.opening],
          ['Tổng thu', snapshot.received],
          ['Tổng chi', snapshot.spent],
          ['Tồn quỹ theo bản xuất', snapshot.closing]
        ], `Bản xuất ngày ${Utils.formatDate(snapshot.date)} dùng để đối chiếu sổ quỹ KiotViet.`)).join('');
    }

    picker.addEventListener('change', update);
    update();
  }

  return { render, init };
})();
