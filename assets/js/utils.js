/**
 * utils.js — Helper functions dùng chung toàn app
 */

const Utils = (() => {

  // ── Tiền tệ ────────────────────────────────────────────────────────────────
  function formatVND(number) {
    if (number === null || number === undefined || isNaN(number)) return '0đ';
    return Math.round(number).toLocaleString('vi-VN') + 'đ';
  }

  function parseVND(str) {
    return parseInt(String(str).replace(/[^\d]/g, ''), 10) || 0;
  }

  // ── Ngày tháng ─────────────────────────────────────────────────────────────
  function formatDate(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d)) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function formatDateTime(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d)) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${formatDate(isoString)} ${hh}:${min}`;
  }

  function toInputDate(isoString) {
    if (!isoString) return new Date().toISOString().slice(0, 10);
    return new Date(isoString).toISOString().slice(0, 10);
  }

  function todayISO() {
    return new Date().toISOString();
  }

  function startOfMonth(date = new Date()) {
    return new Date(date.getFullYear(), date.getMonth(), 1).toISOString();
  }

  function endOfMonth(date = new Date()) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59).toISOString();
  }

  // ── DOM helpers ────────────────────────────────────────────────────────────
  function qs(selector, parent = document) {
    return parent.querySelector(selector);
  }

  function qsa(selector, parent = document) {
    return [...parent.querySelectorAll(selector)];
  }

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    children.forEach(c => {
      if (c == null) return;
      e.append(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  function emptyEl(element) {
    while (element.firstChild) element.removeChild(element.firstChild);
  }

  // ── Toast thông báo ────────────────────────────────────────────────────────
  function toast(message, type = 'success') {
    const existing = document.getElementById('toast-container');
    const container = existing || (() => {
      const c = document.createElement('div');
      c.id = 'toast-container';
      document.body.appendChild(c);
      return c;
    })();

    const t = document.createElement('div');
    t.className = `toast toast--${type}`;
    t.textContent = message;
    container.appendChild(t);

    requestAnimationFrame(() => t.classList.add('toast--show'));
    setTimeout(() => {
      t.classList.remove('toast--show');
      setTimeout(() => t.remove(), 300);
    }, 2800);
  }

  // ── Modal confirm ──────────────────────────────────────────────────────────
  function confirm(message) {
    return new Promise(resolve => {
      const overlay = el('div', { class: 'modal-overlay' },
        el('div', { class: 'modal-confirm' },
          el('p', { class: 'modal-confirm__msg' }, message),
          el('div', { class: 'modal-confirm__actions' },
            el('button', { class: 'btn btn--ghost', onclick: () => { overlay.remove(); resolve(false); } }, 'Hủy'),
            el('button', { class: 'btn btn--danger', onclick: () => { overlay.remove(); resolve(true); } }, 'Xác nhận')
          )
        )
      );
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('modal-overlay--show'));
    });
  }

  // ── Table helper ───────────────────────────────────────────────────────────
  function renderTable({ container, columns, data, emptyText = 'Không có dữ liệu', rowActions }) {
    emptyEl(container);

    if (!data.length) {
      container.innerHTML = `<div class="empty-state"><span class="empty-state__icon">📭</span><p>${emptyText}</p></div>`;
      return;
    }

    const table = el('table', { class: 'data-table' });
    const thead = el('thead', {},
      el('tr', {}, ...columns.map(c => el('th', { style: c.width ? `width:${c.width}` : '' }, c.label)))
    );
    if (rowActions) thead.querySelector('tr').appendChild(el('th', { style: 'width:100px' }, 'Thao tác'));

    const tbody = el('tbody', {});
    data.forEach(row => {
      const tr = el('tr', {});
      columns.forEach(c => {
        const val = c.render ? c.render(row) : (row[c.key] ?? '');
        const td = el('td', {});
        if (val instanceof HTMLElement) td.appendChild(val);
        else td.textContent = val;
        tr.appendChild(td);
      });
      if (rowActions) {
        const td = el('td', { class: 'actions-cell' });
        rowActions(row).forEach(btn => td.appendChild(btn));
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });

    table.appendChild(thead);
    table.appendChild(tbody);
    container.appendChild(table);
  }

  // ── Số & text ──────────────────────────────────────────────────────────────
  function truncate(str, len = 30) {
    return str && str.length > len ? str.slice(0, len) + '…' : (str || '');
  }

  function slugify(str) {
    return str.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  // ── Download file ──────────────────────────────────────────────────────────
  function downloadText(content, filename) {
    const a = el('a', { href: `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`, download: filename });
    a.click();
  }

  return {
    formatVND, parseVND,
    formatDate, formatDateTime, toInputDate, todayISO, startOfMonth, endOfMonth,
    qs, qsa, el, emptyEl,
    toast, confirm,
    renderTable,
    truncate, slugify,
    downloadText
  };
})();
