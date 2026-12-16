(() => {
  'use strict';

  function pageRows(rows, filter, page) {
    const filtered = rows.filter(row => filter === 'all' ||
      (filter === 'issues' ? row.status !== 'ok' : row.status === filter));
    const start = page * 10;
    return {slice:filtered.slice(start, start + 10), start, total:filtered.length};
  }

  if (typeof document === 'undefined') {
    module.exports = {...require('./reconcile-model.js'), pageRows};
    return;
  }

  const {reconcile, decode, encode, records} = window.Reconciliation;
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
      '計測ルールの対象が通常購入に限られているため、この注文は送信されませんでした。簡易購入も対象に加えましょう。');
    if (!row.entries.length) return t(
      'The request went to Test, but the report uses data from Shop. Change the destination to Shop.',
      'この注文の送信先はTestですが、レポートの集計対象はShopです。送信先をShopにそろえましょう。');
    if (row.entries.length > 1) return t(
      'Tags and Legacy both sent this order ID. Disable the legacy tag to prevent duplicate requests.',
      'Tagsと旧タグが同じ注文IDを1回ずつ送信しました。二重送信を防ぐため、旧タグを停止しましょう。');
    return t('Shop received one request, and the report shows one purchase for the correct amount.',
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
    if (!hits.length) log.append(el('li', t('No purchase request','購入リクエストなし')));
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

  function selection() {
    const fixes = Object.fromEntries(controls.map(key => [key, get(key).checked]));
    return {sample:get('sample').value, ...fixes};
  }

  function refresh() {
    const state = selection();
    const simple = state.sample === 'express';
    get('route-option').hidden = get('legacy-option').hidden = simple;
    get('incident').hidden = !simple;
    const hash = encode(state);
    get('counts').href = '/lab/analyzer.html' + hash;
    get('har').href = '/lab/har-diff.html' + (simple ? '#express' : '');
    get('har').textContent = simple
      ? t('Compare the two checkout captures →','修正前後の簡易購入の通信を比較する →')
      : t('Try another case in HAR Diff →','別の事例でHAR差分を調べる →');
    batch = reconcile(records(state));
    showTotals();
    showList();
  }

  function remember() {
    try { history.replaceState(history.state,'',encode(selection())); } catch { /* Explicit links still carry the repairs. */ }
  }

  function apply(state) {
    get('sample').value = state.sample;
    for (const key of controls) get(key).checked = Boolean(state[key]);
    get('filter').value = 'issues';
    page = 0;
    expanded.clear();
    refresh();
  }

  function restore() {
    apply(decode(location.hash) || {sample:'audit'});
  }

  for (const key of controls) get(key).addEventListener('change', () => {
    page = 0;
    refresh();
    remember();
  });
  function restart() {
    apply({sample:get('sample').value});
    remember();
  }
  get('sample').addEventListener('change', restart);
  get('reset').addEventListener('click', restart);
  window.addEventListener('hashchange', restore);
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
  restore();
})();
