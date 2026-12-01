const KiotVietOpening = (() => {
  const id = 'kiotviet-20261201';
  const stores = ['customers', 'suppliers', 'products', 'adjustments', 'kiotviet_cash'];

  function apply({ format, data }) {
    if (DB.findById('migration_imports', id)) return;
    if (format !== 'khanhan-kiotviet-v1' || !data || /[<>]/.test(JSON.stringify(data))) {
      throw new Error('Dữ liệu KiotViet không hợp lệ.');
    }

    const plans = stores.map(store => {
      const records = data[store];
      if (!Array.isArray(records) ||
          records.some(row => !row || !/^kv-[a-z0-9-]+$/.test(row.id)) ||
          new Set(records.map(row => row.id)).size !== records.length) {
        throw new Error('Mã dữ liệu nguồn thiếu hoặc trùng.');
      }
      const existing = DB.getAll(store);
      const ids = new Set(existing.map(row => row.id));
      return { store, existing, added: records.filter(row => !ids.has(row.id)) };
    });

    const written = [];
    try {
      for (const plan of plans) {
        if (!plan.added.length) continue;
        DB.save(plan.store, [...plan.existing, ...plan.added]);
        written.push(plan);
      }
      DB.save('migration_imports', [...DB.getAll('migration_imports'), {
        id, importedAt: new Date().toISOString()
      }]);
    } catch (error) {
      for (const plan of written.reverse()) DB.save(plan.store, plan.existing);
      throw error;
    }
  }

  function loadLocal() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'file:///Users/huybase/.codex/visualizations/2026/12/01/01a22f51-21ef-71d0-aa1a-36861d962fda/khanhan-private/kiotviet-opening.local.js';
      script.onload = () => {
        script.remove();
        if (DB.findById('migration_imports', id)) resolve();
        else reject(new Error('Không ghi được dữ liệu đầu kỳ.'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Không mở được dữ liệu đầu kỳ trên máy này.'));
      };
      document.head.appendChild(script);
    });
  }

  async function load() {
    if (DB.findById('migration_imports', id)) return;
    try {
      if (location.protocol === 'file:') {
        await loadLocal();
        return;
      }
      const response = await fetch('/api/kiotviet-opening', {
        credentials: 'same-origin', signal: AbortSignal.timeout(3000)
      });
      if (response.status === 404) return;
      if (!response.ok) throw new Error('Không tải được dữ liệu đầu kỳ.');
      apply(await response.json());
    } catch (error) {
      const result = document.getElementById('kiotviet-result');
      result.textContent = `Lỗi nạp dữ liệu KiotViet. ${error.message}`;
      result.hidden = false;
    }
  }

  return { load, apply };
})();
