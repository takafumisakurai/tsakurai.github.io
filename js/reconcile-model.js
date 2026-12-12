(() => {
  'use strict';

  // The three faults affect disjoint orders, so each repair has an observable effect.
  function replay({express = false, route = false, legacy = false} = {}) {
    const ledger = [], requests = [], report = [];
    for (let n = 1; n <= 100; n++) {
      const id = 'P-' + String(n).padStart(3, '0');
      const fast = n === 7 || n === 66;
      const destination = !route && (n === 21 || n === 87) ? 'Test' : 'Shop';
      const oldTag = !legacy && [13, 44, 72, 98].includes(n);
      const amount = 1200 + ((n * 19) % 53) * 100;
      ledger.push({id, amount, fast});
      if (fast && !express) continue;
      for (const source of oldTag ? ['Tags', 'Legacy'] : ['Tags']) {
        const request = 'R-' + String(requests.length + 1).padStart(3, '0');
        requests.push({id, request, destination, source});
        if (destination === 'Shop') report.push({id, request, amount});
      }
    }
    return {ledger, requests, report};
  }

  // Join the independent request and report records to the authoritative list of order IDs.
  function byID(records) {
    const index = new Map();
    for (const r of records) {
      if (!index.has(r.id)) index.set(r.id, []);
      index.get(r.id).push(r);
    }
    return index;
  }

  function reconcile({ledger, requests, report}) {
    const sends = byID(requests), sales = byID(report);
    const counts = {ok:0, missing:0, extra:0};
    const rows = ledger.map(order => {
      const hits = sends.get(order.id) || [];
      const entries = sales.get(order.id) || [];
      const status = entries.length === 0 ? 'missing' : entries.length > 1 ? 'extra' : 'ok';
      counts[status]++;
      return {...order, hits, entries, status};
    });
    const total = records => records.reduce((n, row) => n + row.amount, 0);
    return {rows, counts, orders:ledger.length, sent:requests.length, reported:report.length,
      book:total(ledger), sales:total(report)};
  }

  // Only the selected fixture and three repair switches may cross pages.
  // Neither totals nor raw input from a log are serialized to a URL.
  function decode(hash) {
    if (hash === '#express' || hash === '#express-fixed') {
      return {sample:'express', express: hash === '#express-fixed', route:false, legacy:false};
    }
    const m = /^#audit-([01])([01])([01])$/.exec(hash);
    return m ? {sample:'audit', express:m[1] === '1', route:m[2] === '1', legacy:m[3] === '1'} : null;
  }

  function encode({sample, express, route, legacy}) {
    if (sample === 'express') return express ? '#express-fixed' : '#express';
    return '#audit-' + [express,route,legacy].map(on => on ? '1' : '0').join('');
  }

  function records(state) {
    if (state.sample !== 'express') return replay(state);
    const sample = typeof module === 'object' && module.exports ? require('./order-sample.js') : window.OrderSample;
    return sample.express(state.express);
  }

  const model = {replay, reconcile, decode, encode, records};
  if (typeof module === 'object' && module.exports) module.exports = model;
  else window.Reconciliation = model;
})();
