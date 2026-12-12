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

  function pageRows(rows, filter, page) {
    const filtered = rows.filter(row => filter === 'all' ||
      (filter === 'issues' ? row.status !== 'ok' : row.status === filter));
    const start = page * 10;
    return {slice:filtered.slice(start, start + 10), start, total:filtered.length};
  }

  if (typeof document === 'undefined') {
    module.exports = {replay, reconcile, pageRows};
    return;
  }

  const t = window.LabUI.text;
  const get = id => document.getElementById('rc-' + id);
  const yen = n => '¥' + n.toLocaleString('en-US');
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + yen(Math.abs(n));
  const names = {ok:['Matched','一致'], missing:['Missing','欠損'], extra:['Duplicate','重複']};
  const controls = ['express','route','legacy'];
  let page = 0, batch;
  const expanded = new Set();

  function el(tag, content, style) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (style) node.className = style;
    return node;
  }

  function showTotals() {
    const {orders, sent, reported, book, sales, counts, rows} = batch;
    const labels = {ledger:orders, sends:sent, reported, book:yen(book), sales:yen(sales),
      sources:sent > reported ? 'Shop + Test' : 'Shop', ...counts};
    for (const [key, value] of Object.entries(labels)) get(key).textContent = value;
    get('map').replaceChildren(...rows.map(({status}) =>
      el('b', {ok:'·', missing:'−', extra:'+'}[status], 'rc-' + status)));
    get('delta').textContent = t('Revenue difference ', '売上差額 ') + signed(sales - book);
    const {ok, missing, extra} = counts;
    const equal = reported === orders;
    const issues = [];
    if (missing) issues.push(t(missing + ' orders are missing', '欠損' + missing + '件'));
    if (extra) issues.push(t(extra + ' orders appear twice', '重複' + extra + '件'));
    get('summary').textContent = ok === orders
      ? t('Every order appears once. The order IDs and revenue now match.',
        '全注文が1回ずつ集計され、注文IDも売上も一致しました。')
      : t((equal ? 'The counts match, but ' : '') + issues.join(' and ') + '. ' + ok + ' orders appear exactly once.',
        (equal ? '合計件数は同じでも、' : '') + issues.join('と') + 'があります。1回だけ集計された注文は' + ok + '件です。');
  }

  function diagnose(row) {
    if (!row.hits.length) return t(
      'The purchase rule accepted standard checkout only. Enable tracking for express orders.',
      '購入ルールが通常購入だけを対象にしたため、送信がありません。簡易購入も送信対象に加えます。');
    if (!row.entries.length) return t(
      'The request went to Test. The report uses Shop. Change the destination to Shop.',
      '送信先はTestですが、レポートはShopを集計しています。送信先をShopにそろえます。');
    if (row.entries.length > 1) return t(
      'Tags and Legacy each sent this ID. Disable the legacy tag so only one sender remains.',
      'Tagsと旧タグが同じ注文IDを1回ずつ送信しました。旧タグを停止して送信元を1つに絞ります。');
    return t('One Shop request matches one reported purchase for the correct amount.',
      'Shopへの送信と集計が各1件で、金額も一致しています。');
  }

  function trace(row) {
    const {id, amount, fast, hits, entries, status} = row;
    const name = t(...names[status]);
    const detail = el('details', '', 'rc-order');
    detail.open = expanded.has(id);
    detail.addEventListener('toggle', () => {
      if (!detail.isConnected) return;
      if (detail.open) expanded.add(id);
      else expanded.delete(id);
    });
    const label = el('summary', '', 'rc-line');
    label.setAttribute('aria-label', id + t(', store 1, sent ' + hits.length + ', reported ' + entries.length + ', ',
      '、台帳1件、送信' + hits.length + '件、集計' + entries.length + '件、') + name);
    label.append(el('code', id), el('span', 1), el('span', hits.length), el('span', entries.length),
      el('span', name, 'rc-' + status));
    const body = el('div', '', 'rc-evidence');
    const path = fast ? t('Express checkout','簡易購入') : t('Standard checkout','通常購入');
    const delta = entries.reduce((sum, entry) => sum + entry.amount, 0) - amount;
    body.append(el('strong', path + ' · ' + yen(amount) + t(' · Difference ', ' · 差額 ') + signed(delta)));
    const log = el('ul', '');
    if (!hits.length) log.append(el('li', t('No purchase request','購入送信なし')));
    for (const hit of hits) {
      const match = entries.find(entry => entry.request === hit.request);
      const result = match ? yen(match.amount) : t('Outside Shop', 'Shopの対象外');
      log.append(el('li', hit.request + ' · ' + hit.source + ' → ' + hit.destination + ' → ' + result));
    }
    body.append(log, el('p', diagnose(row)));
    detail.append(label, body);
    return detail;
  }

  function showList() {
    const {slice, total, start} = pageRows(batch.rows, get('filter').value, page);
    const end = start + slice.length;
    get('count').textContent = total ? (start + 1) + '–' + end + ' / ' + total : '0';
    get('rows').replaceChildren(...slice.map(trace));
    if (!total) get('rows').append(el('p', t(
      'No orders match this filter. Choose All orders to review the full batch.',
      'この条件に該当する注文はありません。「全注文」で全件を確認できます。'), 'lab-note'));
    get('pages').hidden = total <= 10;
    get('prev').disabled = !page;
    get('next').disabled = end >= total;
  }

  function refresh() {
    batch = reconcile(replay(Object.fromEntries(controls.map(key => [key, get(key).checked]))));
    showTotals();
    showList();
  }
  for (const key of controls) get(key).addEventListener('change', () => {
    page = 0;
    refresh();
  });
  get('reset').addEventListener('click', () => {
    for (const key of controls) get(key).checked = false;
    get('filter').value = 'issues';
    page = 0;
    expanded.clear();
    refresh();
  });
  get('filter').addEventListener('change', () => { page = 0; showList(); });
  for (const [id, direction] of [['prev', -1], ['next', 1]]) {
    get(id).addEventListener('click', () => {
      page += direction;
      showList();
      get('filter').focus({preventScroll:true});
      get('inspect').scrollIntoView({block:'start'});
    });
  }
  document.addEventListener('lab:language', refresh);
  refresh();
})();
