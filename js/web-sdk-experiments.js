(function () {
  'use strict';

  // The previews only render text. Live measurement is isolated in web-sdk-lab.js.
  const el = id => document.getElementById('sdk-' + id);
  const text = (en, ja) => window.LabUI.text(en, ja);
  const modes = document.querySelectorAll('input[name="sdk-mode"]');
  const {orders,initial,expected}=window.ReceiptSample;
  if (initial) {
    el('order').value=initial.id;
    modes.forEach(input=>{input.checked=input.value==='receipt';});
  }
  el('order').addEventListener('change',renderEvent);
  let scrollEvent;

  function preview(xdm, message) {
    el('draft').textContent = xdm ? JSON.stringify({ xdm }, null, 2) : '{}';
    if (el('feedback').textContent !== message) el('feedback').textContent = message;
  }

  function renderEvent() {
    const mode = document.querySelector('input[name="sdk-mode"]:checked').value;
    modes.forEach(input => { el(input.value).hidden = !input.checked; });

    if (mode === 'page') {
      const name = el('page-name').value.trim();
      if (!name) return preview(null, text('Enter a page name.', 'ページ名を入力してください。'));
      return preview({
        eventType: 'web.webpagedetails.pageViews',
        web: { webPageDetails: { name, URL: 'https://example.org/projects/', pageViews: { value: 1 } } }
      }, text('Sample event for a single page view.', 'ページビュー1件分のサンプルです。'));
    }

    if (mode === 'custom') {
      const eventType = el('event-name').value.trim();
      const value = Number(el('event-value').value);
      if (!eventType) return preview(null, text('Enter an event name.', 'イベント名を入力してください。'));
      if (!Number.isInteger(value) || value < 1 || value > 999) {
        return preview(null, text('Enter a whole number from 1 to 999.', '1〜999の整数を入力してください。'));
      }
      return preview({
        eventType,
        _experience: { analytics: { event1to100: { event1: { value } } } }
      }, text('Sample data for one custom event.', 'カスタムイベント1件分のサンプルです。'));
    }

    if (mode==='receipt') {
      const order=orders.find(order=>order.id===el('order').value) || orders[1];
      el('mapper').href='/lab/xdm.html#'+order.id;
      el('migration').href='/lab/migration.html#'+order.id;
      el('line').textContent=order.id+' · '+order.sku+' × '+order.qty+' · ¥'+(order.qty*order.unit).toLocaleString('en-US');
      return preview(expected(order),text('Corrected receipt · '+order.id+' · Preview only',order.id+' の修正例 · プレビューのみ'));
    }
    const depth = Number(el('depth').value);
    el('position').textContent = depth + '%';
    if (depth >= 50 && !scrollEvent) {
      scrollEvent = {
        eventType: 'article.scroll50',
        _experience: { analytics: { event1to100: { event2: { value: 1 } } } }
      };
    }
    if (!scrollEvent) {
      return preview(null, text('0 events · Waiting for 50%.', '0 件 · 50% に達するまで待機中です。'));
    }
    preview(scrollEvent, text('1 event · The 50% threshold was reached.', '1 件 · 50% に達しました。'));
  }

  modes.forEach(input => input.addEventListener('change', renderEvent));
  ['page-name', 'event-name', 'event-value', 'depth'].forEach(id => el(id).addEventListener('input', renderEvent));
  el('reset').addEventListener('click', () => {
    scrollEvent = undefined;
    el('depth').value = '0';
    renderEvent();
  });

  // Deliberately repeat the same example sequence on every page load.
  let number = 1;
  let visits = 1;
  function renderID() {
    el('expire').disabled = !visits;
    el('id').textContent = visits ? 'DEMO-' + String(number).padStart(3, '0') : text('Expired', '期限切れ');
    el('visit').textContent = !visits
      ? text('The next visit gets a new ID.', '次の訪問で新しい ID を発行します。')
      : visits === 1
        ? text('First visit · ID issued', '初回訪問 · ID を発行')
        : text('Visit ' + visits + ' · Same ID', visits + ' 回目の訪問 · 同じ ID を使用');
  }
  el('return').addEventListener('click', () => {
    if (!visits) number++;
    visits++;
    renderID();
  });
  el('expire').addEventListener('click', () => {
    visits = 0;
    renderID();
  });

  let showB = false;
  function renderOffer() {
    el('variant').textContent = showB ? 'B' : 'A';
    el('offer').textContent = showB
      ? text('Try a live measurement demo', '実際の計測を試す')
      : text('Explore the measurement labs', '計測の仕組みを学ぶ');
    el('swap').textContent = showB ? text('Show A', 'A 案を見る') : text('Show B', 'B 案を見る');
  }
  el('swap').addEventListener('click', () => {
    showB = !showB;
    renderOffer();
  });

  function render() {
    renderEvent();
    renderID();
    renderOffer();
  }
  document.addEventListener('lab:language', render);
  render();
})();
