(function () {
  'use strict';

  const element = id => document.getElementById(id);
  const text = (en, ja) => window.LabUI ? window.LabUI.text(en, ja) : en;
  const steps = [
    ['productViewButton', 'commerce_product_view'],
    ['cartAddButton', 'commerce_cart_add'],
    ['checkoutButton', 'commerce_checkout_start'],
    ['purchaseButton', 'commerce_purchase_complete']
  ];
  const labels = {
    'sdk-called': ['SDK called', 'SDK 呼び出し済み'],
    'consent-blocked': ['Local only', '画面内のみ'],
    'duplicate-blocked': ['Duplicate blocked', '重複を防止'],
    'invalid-purchase': ['Invalid order ID', '注文 ID エラー'],
    'sdk-error': ['SDK error', 'SDK エラー'],
    queued: ['Queued', '送信待ち'],
    replay: ['Local replay', '再生のみ'],
    unavailable: ['Adapter unavailable', '計測不可']
  };

  // Reuse the catalog's per-tab order key. Never persist consent-blocked actions.
  const orderKey = 'signalscope.fixture-order.v1';
  let orderID = '';
  try {
    const saved = window.sessionStorage.getItem(orderKey);
    if (/^LAB-[a-zA-Z0-9-]{1,50}$/.test(saved)) orderID = saved;
  } catch (_) { /* In-memory duplicate protection still applies. */ }
  let replay = !!orderID;
  const results = [];

  function measure(name) {
    if (replay) return 'replay';
    // The shared adapter owns consent, native event mapping, products and currency.
    const fixture = {vars: name === 'commerce_purchase_complete' ? {purchaseID: orderID} : {}};
    try {
      return window.tsMeasurement.track(name, {scenario: name}, {fixture});
    } catch (_) {
      return 'unavailable';
    }
  }

  function render() {
    const stage = results.length;
    steps.forEach(([id], index) => {
      element(id).hidden = stage !== index;
      const result = results[index];
      const row = element('commerceEvent' + index);
      row.dataset.state = result ? 'done' : stage === index ? 'next' : 'waiting';
      row.querySelector('output').textContent = result
        ? text(...(labels[result] || labels.unavailable))
        : stage === index ? text('Next', '次の操作') : '—';
    });
    const size = document.querySelector('input[name="demoSize"]:checked').value;
    element('commerceReplay').hidden = stage !== steps.length;
    element('commerceLocal').hidden = !replay;
    element('commerceSizes').hidden = stage !== 1;
    element('commerceStage').textContent = [
      text('Collection', '商品一覧'),
      text('Product details', '商品詳細'),
      text('Your cart', 'カート'),
      text('Review order', '注文内容の確認'),
      text('Demo complete', 'デモ注文完了')
    ][stage];
    element('commerceSummary').textContent = [
      text('Midnight navy · Unisex', 'ミッドナイトネイビー · ユニセックス'),
      text('Your size selection stays on this page.', '選んだサイズは送信されません。'),
      text('1 item · Size ', '1 点 · サイズ ') + size,
      text('1 × ' + size + ' · Free shipping · No charge', '1 点 · ' + size + ' · 送料無料・請求なし'),
      text('Demo order ', 'デモ注文 ') + orderID
    ][stage];
  }

  steps.forEach(([id, name], index) => {
    element(id).addEventListener('click', () => {
      if (results.length !== index) return;
      // Advance before calling the adapter so a synchronous listener cannot repeat this action.
      results.push('unavailable');
      const purchase = index === steps.length - 1;
      if (purchase && !orderID) orderID = 'LAB-' + Date.now();
      results[index] = measure(name);
      if (purchase && ['queued', 'sdk-called'].includes(results[index])) {
        try { window.sessionStorage.setItem(orderKey, orderID); } catch (_) { /* Tab storage blocked. */ }
      }
      render();
      element(purchase ? 'commerceReplay' : steps[index + 1][0]).focus({preventScroll: true});
    });
  });

  element('commerceReplay').addEventListener('click', () => {
    replay = true;
    results.length = 0;
    render();
    element(steps[0][0]).focus({preventScroll: true});
  });
  document.addEventListener('lab:language', render);
  render();
})();
