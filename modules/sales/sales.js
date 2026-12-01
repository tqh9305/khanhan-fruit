const Sales = (() => {
  let _tab = 'sales';
  let _search = '';

  /* ─────────────────────────── RENDER SHELL ─────────────────────────── */
  function render() {
    return `
<div class="page-header">
  <h1>🧾 Bán hàng</h1>
  <button class="btn btn--primary" id="btn-add-sale">+ Tạo phiếu bán</button>
</div>
<div style="display:flex;gap:8px;margin-bottom:16px;">
  <button class="btn btn--primary" id="tab-sales">📋 Phiếu bán</button>
  <button class="btn btn--ghost"   id="tab-debt">⚠️ Công nợ khách</button>
</div>
<div id="sales-content"></div>
<div id="sale-modal" class="modal-overlay" style="display:none;"></div>
<div id="pay-modal"  class="modal-overlay" style="display:none;"></div>`;
  }

  function init() {
    _search = '';
    _setTab('sales');
    Utils.qs('#btn-add-sale').onclick = () => _openSaleModal();
    Utils.qs('#tab-sales').onclick = () => _setTab('sales');
    Utils.qs('#tab-debt').onclick  = () => _setTab('debt');
  }

  function _setTab(tab) {
    _tab = tab;
    const ts = Utils.qs('#tab-sales'), td = Utils.qs('#tab-debt');
    if (ts) ts.className = 'btn ' + (tab === 'sales' ? 'btn--primary' : 'btn--ghost');
    if (td) td.className = 'btn ' + (tab === 'debt'  ? 'btn--primary' : 'btn--ghost');
    tab === 'sales' ? _renderSales() : _renderDebt();
  }

  /* ─────────────────────────── TAB: PHIẾU BÁN ─────────────────────────── */
  function _renderSales() {
    const el = Utils.qs('#sales-content');
    if (!el) return;
    const customers = Object.fromEntries(DB.getAll('customers').map(c => [c.id, c.name]));
    let data = DB.getAll('sales').sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    el.innerHTML = `
      <div class="card">
        <div class="card__header">
          <div class="search-input-wrap">
            <input class="search-input" id="sale-search" placeholder="Tìm theo khách hàng…" value="${_search}"/>
          </div>
        </div>
        <div class="table-wrapper">
          <table class="data-table">
            <thead><tr>
              <th>Ngày</th><th>Khách hàng</th><th>Hàng hóa</th>
              <th>Tổng tiền</th><th>Đã thu</th><th>Còn nợ</th><th style="width:60px">Xóa</th>
            </tr></thead>
            <tbody id="sale-tbody"></tbody>
          </table>
        </div>
        <div id="sale-empty" class="empty-state" style="display:none;padding:40px 0;">
          <span class="empty-state__icon">🧾</span><p>Chưa có phiếu bán nào</p>
        </div>
      </div>`;

    Utils.qs('#sale-search').oninput = e => { _search = e.target.value.toLowerCase(); _renderSales(); };
    if (_search) data = data.filter(s => (customers[s.customerId] || '').toLowerCase().includes(_search));

    const tbody = Utils.qs('#sale-tbody'), empty = Utils.qs('#sale-empty');
    if (!data.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    tbody.innerHTML = data.map(s => {
      const paid2 = DB.getAll('payments_in').filter(p => p.saleId === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
      const rem   = Math.max(0, (s.total || 0) - (s.paid || 0) - paid2);
      return `<tr>
        <td>${Utils.formatDate(s.date)}</td>
        <td><strong>${customers[s.customerId] || '—'}</strong></td>
        <td style="color:var(--text-muted)">${(s.items || []).length} mặt hàng</td>
        <td class="amount">${Utils.formatVND(s.total)}</td>
        <td>${Utils.formatVND((s.paid || 0) + paid2)}</td>
        <td class="${rem > 0 ? 'debt-positive' : 'debt-zero'}">${Utils.formatVND(rem)}</td>
        <td class="actions-cell">
          <button class="btn btn--ghost btn--sm btn--icon" onclick="Sales._del('${s.id}')" title="Xóa phiếu">🗑️</button>
        </td>
      </tr>`;
    }).join('');
  }

  /* ─────────────────────────── TAB: CÔNG NỢ KHÁCH ─────────────────────────── */
  function _getDebtItems(customer) {
    const payments = DB.getAll('payments_in').filter(p => p.customerId === customer.id);
    const paidFor = predicate => payments.filter(predicate).reduce((sum, p) => sum + (p.amount || 0), 0);
    const opening = (customer.openingDebt || 0) - paidFor(p => p.source === 'opening_debt');
    const sales = DB.getAll('sales').filter(s => s.customerId === customer.id)
      .map(s => ({
        ...s, rem: (s.total || 0) - (s.paid || 0) - paidFor(p => p.saleId === s.id)
      }))
      .filter(s => s.rem > 0)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    return opening > 0 ? [{ opening: true, rem: opening }, ...sales] : sales;
  }

  function _renderDebt() {
    const el = Utils.qs('#sales-content');
    if (!el) return;

    const withDebt = DB.getAll('customers')
      .map(c => ({ ...c, debt: DB.getCustomerDebt(c.id) }))
      .filter(c => c.debt > 0)
      .sort((a, b) => b.debt - a.debt);

    const totalDebt = withDebt.reduce((s, c) => s + c.debt, 0);

    if (!withDebt.length) {
      el.innerHTML = `<div class="card"><div class="card__body">
        <div class="empty-state"><span class="empty-state__icon">✅</span><p>Không có công nợ khách hàng</p></div>
      </div></div>`;
      return;
    }

    el.innerHTML = `
      <div class="stat-card stat-card--danger" style="max-width:320px;margin-bottom:16px;">
        <div class="stat-card__icon">⚠️</div>
        <div class="stat-card__label">Tổng khách còn nợ</div>
        <div class="stat-card__value">${Utils.formatVND(totalDebt)}</div>
      </div>
      <div class="card">
        <div class="table-wrapper">
          <table class="data-table">
            <thead><tr>
              <th>Khách hàng</th><th>SĐT</th><th>Phân loại</th>
              <th>Tổng còn nợ</th><th>Số phiếu nợ</th><th style="width:120px">Thao tác</th>
            </tr></thead>
            <tbody>
              ${withDebt.map(c => {
                const sources = _getDebtItems(c);
                const opening = sources[0]?.opening === true;
                return `<tr>
                  <td><strong>${c.name}</strong></td>
                  <td>${c.phone || '—'}</td>
                  <td><span class="badge ${c.type === 'sỉ' ? 'badge--blue' : 'badge--orange'}">${c.type || 'Chưa phân loại'}</span></td>
                  <td class="debt-positive">${Utils.formatVND(c.debt)}</td>
                  <td style="color:var(--text-muted)">${sources.length - Number(opening)} phiếu${opening ? ' · Nợ đầu kỳ' : ''}</td>
                  <td class="actions-cell">
                    <button class="btn btn--accent btn--sm" onclick="Sales._payCustomer('${c.id}')">Thu tiền</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  /* ─────────────────────────── MODAL THU TIỀN THEO KHÁCH ─────────────────────────── */
  function _openPayCustomerModal(customerId) {
    const customer = DB.findById('customers', customerId);
    if (!customer) return;

    const pendingSales = _getDebtItems(customer);
    const totalRem = DB.getCustomerDebt(customerId);
    if (!pendingSales.length || totalRem <= 0) {
      Utils.toast('Khách này không còn nợ', 'info');
      return;
    }

    const overlay  = Utils.qs('#pay-modal');
    overlay.style.display = 'flex';

    overlay.innerHTML = `<div class="modal" style="max-width:520px">
      <div class="modal__header">
        <span class="modal__title">Thu tiền — ${customer.name}</span>
        <button class="modal__close" id="pm-close">✕</button>
      </div>
      <div class="modal__body">

        <!-- Thông tin khách -->
        <div style="background:var(--bg);border-radius:8px;padding:12px 16px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:700;font-size:15px;">${customer.name}</div>
            <div style="color:var(--text-muted);font-size:13px;">${customer.phone || ''} · <span class="badge ${customer.type === 'sỉ' ? 'badge--blue' : 'badge--orange'}">${customer.type || 'Chưa phân loại'}</span></div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;color:var(--text-muted);">Tổng còn nợ</div>
            <div class="debt-positive" style="font-size:20px;font-weight:700;">${Utils.formatVND(totalRem)}</div>
          </div>
        </div>

        <!-- Danh sách phiếu còn nợ -->
        <div style="font-weight:600;margin-bottom:8px;font-size:13px;color:var(--text-muted);">CÁC KHOẢN CÒN NỢ</div>
        <div style="border:1px solid var(--border);border-radius:8px;overflow:hidden;margin-bottom:16px;">
          ${pendingSales.map((s, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;${idx < pendingSales.length-1 ? 'border-bottom:1px solid var(--border);' : ''}background:${idx % 2 ? 'var(--bg)' : 'var(--surface)'}">
              <div>
                <div style="font-size:13px;font-weight:600;">${s.opening ? 'Công nợ đầu kỳ' : Utils.formatDate(s.date)}</div>
                <div style="font-size:12px;color:var(--text-muted);">${s.opening ? 'Số dư chuyển từ KiotViet' : `${(s.items || []).length} mặt hàng · Tổng ${Utils.formatVND(s.total)}`}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:12px;color:var(--text-muted);">Còn nợ</div>
                <div class="debt-positive" style="font-weight:700;">${Utils.formatVND(s.rem)}</div>
              </div>
            </div>`).join('')}
        </div>

        <!-- Form thu tiền -->
        <div class="form-row">
          <div class="form-group" style="flex:2">
            <label>Số tiền thu (đ) *</label>
            <input class="form-control" type="number" id="pm-amount" value="${totalRem}" min="0.01" max="${totalRem}" step="any" style="font-size:18px;font-weight:700;color:var(--accent);"/>
          </div>
          <div class="form-group" style="flex:1">
            <label>Ngày thu</label>
            <input type="date" class="form-control" id="pm-date" value="${Utils.toInputDate(null)}"/>
          </div>
        </div>
        <div class="form-group">
          <label>Ghi chú</label>
          <input class="form-control" id="pm-note" placeholder="VD: Chuyển khoản, tiền mặt…"/>
        </div>

        <div class="form-actions">
          <button class="btn btn--ghost" id="pm-cancel">Hủy</button>
          <button class="btn btn--accent" id="pm-save">✅ Xác nhận thu tiền</button>
        </div>
      </div>
    </div>`;

    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => { overlay.classList.remove('modal-overlay--show'); setTimeout(() => overlay.style.display = 'none', 200); };
    Utils.qs('#pm-close').onclick = close;
    Utils.qs('#pm-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };

    Utils.qs('#pm-save').onclick = () => {
      const amount = Utils.qs('#pm-amount').valueAsNumber;
      if (!Number.isFinite(amount) || amount <= 0) {
        Utils.toast('Nhập số tiền thu lớn hơn 0', 'error');
        return;
      }
      const currentCustomer = DB.findById('customers', customerId);
      if (!currentCustomer || amount > DB.getCustomerDebt(customerId)) {
        Utils.toast('Số tiền thu vượt công nợ hiện tại', 'error');
        return;
      }
      const dateVal = Utils.qs('#pm-date').value;
      const note = Utils.qs('#pm-note').value.trim();
      const date = dateVal ? new Date(dateVal).toISOString() : new Date().toISOString();

      // Cấn công nợ đầu kỳ trước, sau đó đến các phiếu theo ngày.
      let remaining = amount;
      const payments = [];
      for (const item of _getDebtItems(currentCustomer)) {
        if (remaining <= 0) break;
        const pay = Math.min(remaining, item.rem);
        const reference = item.opening ? { source: 'opening_debt' } : { saleId: item.id };
        payments.push({ ...reference, customerId, amount: pay, date, note });
        remaining -= pay;
      }
      if (remaining > 0.000001 || !payments.length) {
        Utils.toast('Công nợ đã thay đổi. Anh mở lại cửa sổ thu tiền nhé.', 'error');
        return;
      }
      try {
        DB.insertMany('payments_in', payments);
      } catch {
        Utils.toast('Chưa lưu được khoản thu. Anh thử lại nhé.', 'error');
        return;
      }
      Utils.qs('#pm-save').disabled = true;

      Utils.toast(`Đã thu ${Utils.formatVND(amount)}`);
      close();
      _renderDebt();
    };
  }

  /* ─────────────────────────── MODAL TẠO PHIẾU BÁN ─────────────────────────── */
  let _sItems = [];

  function _bindSaleSearch(id, records, { detail, selected, onChange }) {
    const input = Utils.qs(`#${id}`);
    const list = Utils.qs(`#${id}-options`);
    const status = Utils.qs(`#${id}-status`);
    const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
      .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
    const entries = records.map(record => ({
      record,
      terms: normalize([record.name, record.kiotVietCode, record.phone].join(' '))
    }));
    let matches = [];
    let active = -1;
    input.value = selected?.name || '';

    function close() {
      list.hidden = true;
      status.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    }

    function highlight(index) {
      active = index;
      [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
      const option = list.children[index];
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }

    function choose(record) {
      input.value = record.name;
      onChange(record);
      close();
    }

    function suggest() {
      const terms = normalize(input.value).split(/\s+/).filter(Boolean);
      if (!terms.length) { close(); return; }
      matches = entries.filter(entry => terms.every(term => entry.terms.includes(term)))
        .slice(0, 8).map(entry => entry.record);
      list.replaceChildren();
      active = -1;
      input.removeAttribute('aria-activedescendant');
      status.textContent = matches.length ? '' : 'Không tìm thấy kết quả';
      status.hidden = matches.length > 0;
      list.hidden = !matches.length;
      input.setAttribute('aria-expanded', String(matches.length > 0));

      matches.forEach((record, index) => {
        const option = Utils.el('li', {
          id: `${id}-option-${index}`, role: 'option', 'aria-selected': 'false'
        }, record.name, Utils.el('small', {}, detail(record)));
        option.addEventListener('pointerdown', event => event.preventDefault());
        option.addEventListener('click', () => choose(record));
        list.append(option);
      });
    }

    input.addEventListener('input', () => { onChange(null); suggest(); });
    input.addEventListener('click', () => { if (!input.disabled) suggest(); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        close();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (list.hidden) suggest();
        if (list.hidden) return;
        event.preventDefault();
        const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? matches.length - 1 : active - 1;
        highlight(Math.max(0, Math.min(next, matches.length - 1)));
      } else if (event.key === 'Enter' && !list.hidden && (active >= 0 || matches.length === 1)) {
        event.preventDefault();
        choose(matches[Math.max(0, active)]);
      }
    });
  }

  function _saleSearchField(id, label, placeholder) {
    return `<div class="sale-search">
      <input class="form-control" id="${id}" role="combobox" aria-label="${label}"
        aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-options"
        autocomplete="off" placeholder="${placeholder}">
      <ul class="sale-search__options" role="listbox" aria-label="${label}" id="${id}-options" hidden></ul>
      <div class="sale-search__options sale-search__status" role="status" id="${id}-status" hidden></div>
    </div>`;
  }

  function _openSaleModal() {
    const customers = DB.getAll('customers');
    const products  = DB.getAllStock();
    const overlay   = Utils.qs('#sale-modal');
    overlay.style.display = 'flex';
    _sItems = [{ productId: '', qty: 1, price: 0 }];
    let _newCustomerMode = false;
    let selectedCustomer = null;

    const renderItems = () => {
      const container = Utils.qs('#s-items');
      if (!container) return;
      container.innerHTML = _sItems.map((it, i) => `
        <div style="display:grid;grid-template-columns:1fr 80px 130px 32px;gap:8px;margin-bottom:8px;align-items:center;">
          ${_saleSearchField(`si-p-${i}`, `Tìm hàng hóa dòng ${i + 1}`, 'Tên hoặc mã hàng')}
          <input class="form-control" type="number" id="si-q-${i}" value="${it.qty}" min="0.1" step="0.1"/>
          <input class="form-control" type="number" id="si-price-${i}" value="${it.price}" min="0" placeholder="Đơn giá"/>
          ${_sItems.length > 1 ? `<button class="btn btn--danger btn--sm btn--icon" id="si-del-${i}">✕</button>` : '<div></div>'}
        </div>`).join('');
      _calcTotal();
      _sItems.forEach((item, i) => {
        _bindSaleSearch(`si-p-${i}`, products, {
          detail: product => [product.kiotVietCode, `Tồn: ${product.stock} ${product.unit || ''}`].filter(Boolean).join(' · '),
          selected: products.find(product => product.id === item.productId),
          onChange: product => {
            const type = _newCustomerMode ? Utils.qs('#s-new-type').value : selectedCustomer?.type;
            item.productId = product?.id || '';
            item.price = product?.[type === 'sỉ' ? 'wholeSalePrice' : 'retailPrice'] || 0;
            Utils.qs(`#si-price-${i}`).value = item.price;
            _calcTotal();
          }
        });
        if (!item.productId) Utils.qs(`#si-p-${i}`).value = item.query || '';
        Utils.qs(`#si-p-${i}`).addEventListener('input', event => { item.query = event.target.value; });
        Utils.qs(`#si-q-${i}`)?.addEventListener('input', e => { _sItems[i].qty = parseFloat(e.target.value) || 0; _calcTotal(); });
        Utils.qs(`#si-price-${i}`)?.addEventListener('input', e => { _sItems[i].price = parseFloat(e.target.value) || 0; _calcTotal(); });
        const delBtn = Utils.qs(`#si-del-${i}`);
        if (delBtn) delBtn.onclick = () => { _sItems.splice(i, 1); renderItems(); };
      });
    };

    overlay.innerHTML = `<div class="modal" style="max-width:680px">
      <div class="modal__header"><span class="modal__title">Tạo phiếu bán hàng</span><button class="modal__close" id="sm-close">✕</button></div>
      <div class="modal__body">

        <!-- Chọn khách hàng -->
        <div class="form-row" style="align-items:flex-end;">
          <div class="form-group" style="flex:2">
            <label for="s-customer">Khách hàng *</label>
            <div style="display:flex;gap:6px;">
              ${_saleSearchField('s-customer', 'Tìm khách hàng', 'Tên, mã hoặc số điện thoại')}
              <button class="btn btn--ghost btn--sm" id="s-toggle-new" title="Thêm khách mới" style="white-space:nowrap;">+ Khách mới</button>
            </div>
          </div>
          <div class="form-group" style="flex:1">
            <label>Ngày bán</label>
            <input type="date" class="form-control" id="s-date" value="${Utils.toInputDate(null)}"/>
          </div>
        </div>

        <!-- Form thêm khách mới (ẩn mặc định) -->
        <div id="s-new-customer-form" style="display:none;background:var(--bg);border:1px dashed var(--primary-light);border-radius:8px;padding:14px;margin-bottom:12px;">
          <div style="font-size:13px;font-weight:600;color:var(--primary);margin-bottom:10px;">✨ Thông tin khách hàng mới</div>
          <div class="form-row">
            <div class="form-group"><label>Tên khách hàng *</label><input class="form-control" id="s-new-name" placeholder="Nguyễn Văn A"/></div>
            <div class="form-group"><label>Số điện thoại</label><input class="form-control" id="s-new-phone" placeholder="0901234567"/></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Phân loại</label>
              <select class="form-control" id="s-new-type">
                <option value="lẻ">Khách lẻ</option>
                <option value="sỉ">Khách sỉ</option>
              </select>
            </div>
            <div class="form-group"><label>Địa chỉ</label><input class="form-control" id="s-new-address" placeholder="Địa chỉ (tùy chọn)"/></div>
          </div>
        </div>

        <div class="divider"></div>
        <div style="font-weight:700;margin-bottom:8px;">Danh sách hàng hóa</div>
        <div id="s-items"></div>
        <button class="btn btn--ghost btn--sm" id="s-add-item" style="margin-top:8px">+ Thêm mặt hàng</button>
        <div class="divider"></div>
        <div class="form-row">
          <div class="form-group"><label>Tổng tiền</label>
            <input class="form-control" id="s-total" readonly style="background:var(--surface-2);font-weight:700;font-size:16px;color:var(--primary);"/>
          </div>
          <div class="form-group"><label>Thu ngay (đ)</label>
            <input class="form-control" type="number" id="s-paid" value="0" min="0"/>
          </div>
        </div>
        <div class="form-group"><label>Ghi chú</label><input class="form-control" id="s-note" placeholder="Ghi chú…"/></div>
        <div class="form-actions">
          <button class="btn btn--ghost" id="sm-cancel">Hủy</button>
          <button class="btn btn--primary" id="sm-save">💾 Lưu phiếu bán</button>
        </div>
      </div>
    </div>`;

    requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    const close = () => { overlay.classList.remove('modal-overlay--show'); setTimeout(() => overlay.style.display = 'none', 200); };
    Utils.qs('#sm-close').onclick = close;
    Utils.qs('#sm-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };

    _bindSaleSearch('s-customer', customers, {
      detail: customer => [customer.phone, customer.kiotVietCode, customer.type].filter(Boolean).join(' · '),
      onChange: customer => { selectedCustomer = customer; }
    });

    // Toggle form khách mới
    Utils.qs('#s-toggle-new').onclick = () => {
      _newCustomerMode = !_newCustomerMode;
      const form = Utils.qs('#s-new-customer-form');
      const sel  = Utils.qs('#s-customer');
      form.style.display = _newCustomerMode ? '' : 'none';
      sel.disabled = _newCustomerMode;
      if (_newCustomerMode) { selectedCustomer = null; sel.value = ''; Utils.qs('#s-new-name')?.focus(); }
      else sel.focus();
      Utils.qs('#s-toggle-new').textContent = _newCustomerMode ? '← Chọn khách có sẵn' : '+ Khách mới';
      Utils.qs('#s-toggle-new').className   = _newCustomerMode ? 'btn btn--ghost btn--sm btn--active' : 'btn btn--ghost btn--sm';
    };

    renderItems();
    Utils.qs('#s-add-item').onclick = () => {
      _sItems.push({ productId: '', qty: 1, price: 0 });
      renderItems();
      Utils.qs(`#si-p-${_sItems.length - 1}`).focus();
    };
    Utils.qs('#s-paid').oninput = _calcTotal;
    Utils.qs('#sm-save').onclick = () => _saveSale(close, _newCustomerMode, selectedCustomer?.id);
  }

  function _calcTotal() {
    const total = _sItems.reduce((s, it, i) => {
      const q = parseFloat(Utils.qs(`#si-q-${i}`)?.value) || it.qty || 0;
      const p = parseFloat(Utils.qs(`#si-price-${i}`)?.value) || it.price || 0;
      return s + (it.productId ? q * p : 0);
    }, 0);
    const el = Utils.qs('#s-total');
    if (el) el.value = Utils.formatVND(total);
  }

  function _saveSale(close, isNew, selectedCustomerId) {
    const unresolved = _sItems.findIndex((item, i) =>
      !item.productId && Utils.qs(`#si-p-${i}`).value.trim());
    if (unresolved >= 0) {
      Utils.toast('Chọn hàng hóa từ danh sách gợi ý', 'error');
      Utils.qs(`#si-p-${unresolved}`).focus();
      return;
    }
    let customerId;

    if (isNew) {
      const name = (Utils.qs('#s-new-name')?.value || '').trim();
      if (!name) { Utils.toast('Nhập tên khách hàng mới', 'error'); return; }
      const newC = DB.insert('customers', {
        name,
        phone:   (Utils.qs('#s-new-phone')?.value || '').trim(),
        type:    Utils.qs('#s-new-type')?.value || 'lẻ',
        address: (Utils.qs('#s-new-address')?.value || '').trim(),
        note: ''
      });
      customerId = newC.id;
    } else {
      customerId = selectedCustomerId;
      if (!customerId) { Utils.toast('Chọn khách hàng', 'error'); return; }
    }

    const items = _sItems.map((it, i) => ({
      productId: it.productId,
      qty:       parseFloat(Utils.qs(`#si-q-${i}`)?.value) || it.qty || 1,
      price:     parseFloat(Utils.qs(`#si-price-${i}`)?.value) || it.price || 0,
    })).filter(it => it.productId && it.qty > 0);

    if (!items.length) { Utils.toast('Thêm ít nhất 1 mặt hàng', 'error'); return; }

    const total   = items.reduce((s, it) => s + it.qty * it.price, 0);
    const paid    = parseFloat(Utils.qs('#s-paid')?.value) || 0;
    const dateVal = Utils.qs('#s-date')?.value;

    DB.insert('sales', {
      customerId,
      date:  dateVal ? new Date(dateVal).toISOString() : new Date().toISOString(),
      items, total, paid,
      note:  Utils.qs('#s-note')?.value || ''
    });

    Utils.toast(isNew ? `Đã tạo khách "${DB.findById('customers',customerId)?.name}" và lưu phiếu bán` : 'Đã tạo phiếu bán');
    close();
    _renderSales();
  }

  /* ─────────────────────────── XÓA PHIẾU ─────────────────────────── */
  async function _del(id) {
    if (await Utils.confirm('Xóa phiếu bán này?')) {
      DB.remove('sales', id);
      Utils.toast('Đã xóa', 'info');
      _renderSales();
    }
  }

  return { render, init, _tab: _setTab, _payCustomer: _openPayCustomerModal, _del };
})();
