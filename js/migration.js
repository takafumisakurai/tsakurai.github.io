(() => {
  'use strict';

  // One receipt hit per order, one product line per hit. The same ledger drives both builds.
  const {orders,initial,legacy:original,expected}=window.ReceiptSample;

  function compare(order, settings) {
    const {method, unit}=order;
    const legacy=original(order), xdm=expected(order);
    const analytics=xdm._experience.analytics;
    if(settings.route==='omit') delete analytics.customDimensions;
    if(settings.price!=='line') xdm.productListItems[0].priceTotal=unit;

    // A second rule runs only on the express receipt. Analytics data takes
    // precedence for each mapped variable, including the complete events list.
    const override = {};
    if (method === 'express' && settings.events !== 'xdm') {
      override.events = settings.events === 'full' ? 'purchase,event7' : 'event7';
    }
    if (settings.route === 'fixed') override.eVar5 = 'standard';
    const candidate = {xdm};
    if (Object.keys(override).length) candidate.data = {__adobe:{analytics:override}};

    function values(events, quantity, amount, route) {
      const purchased = events.includes('purchase');
      return {
        events:events.join(','), amount, route, orders:Number(purchased),
        units:purchased ? quantity : 0, revenue:purchased ? amount : 0,
        matches:Number(route === method)
      };
    }
    const [, , quantity, amount] = legacy.products.split(';');
    const before = values(legacy.events.split(','), Number(quantity), Number(amount), legacy.eVar5);
    const xdmEvents = [];
    if (xdm.commerce.purchases.value) xdmEvents.push('purchase');
    if (analytics.event1to100.event7.value) xdmEvents.push('event7');
    const item = xdm.productListItems[0];
    const after = values(override.events?.split(',') ?? xdmEvents, item.quantity, item.priceTotal,
      override.eVar5 ?? analytics.customDimensions?.eVars.eVar5);
    const differences = ['events','amount','route'].filter(field => before[field] !== after[field]);
    return {order, legacy, candidate, before, after, differences};
  }

  const get = name => document.getElementById('mig-' + name);
  const text = (en, ja) => window.LabUI.text(en,ja);
  const money = value => '¥' + value.toLocaleString('en-US');
  const method = key => key === 'standard' ? text('Standard','通常購入') : text('Express','簡易購入');
  const node = (tag, value) => {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    return el;
  };
  const options = ['events','price','route'];
  const settings = () => Object.fromEntries(options.map(key => [key, get(key).value]));
  let applied, rows, selected = initial ? orders.indexOf(initial) : 1;

  function renderResults() {
    const metrics = get('metrics');
    metrics.replaceChildren();
    for (const [key, label] of [
      ['orders',text('Orders','注文数')], ['units',text('Units','販売点数')],
      ['revenue',text('Revenue','売上')], ['matches',text('eVar5 matches','eVar5の一致数')]
    ]) {
      const group = node('div');
      group.append(node('h3',label));
      const total = side => rows.reduce((sum,row) => sum + row[side][key],0);
      const reference = total('before');
      for (const [name, value] of [['AppMeasurement',reference],['Web SDK',total('after')]]) {
        const bar = node('div');
        bar.className = 'mig-bar';
        const track = node('i'), fill = node('b');
        fill.style.width = (100 * value / reference) + '%';
        track.append(fill);
        const amount = key === 'revenue' ? money(value) : String(value);
        bar.setAttribute('role','img');
        bar.setAttribute('aria-label', name + ' · ' + label + ' · ' + amount);
        bar.append(track, node('strong',amount));
        group.append(bar);
      }
      metrics.append(group);
    }
    renderStatus();
    renderTrace();
  }

  function renderStatus() {
    const dirty = options.some(key => get(key).value !== applied[key]);
    const count = rows.filter(row => row.differences.length).length;
    const status = get('status');
    status.dataset.match = String(!dirty && !count);
    if (dirty) {
      status.textContent = text('The chart and order details show the previous run. Replay to apply your changes.',
        'グラフと注文ごとの内訳は前回の結果です。「3件を再検証」で変更を反映します。');
    } else if (count) {
      const lost = rows.filter(row => !row.after.orders).length;
      const delta = rows.reduce((sum,row) => sum + row.before.revenue - row.after.revenue,0);
      status.textContent = text(
        'Orders with differences · ' + count + ' of 3 / Missing orders · ' + lost + ' / Revenue gap · ' + money(delta) + '.',
        '3件中' + count + '件に差があります。未計上の注文は' + lost + '件、売上差は' + money(delta) + 'です。');
    } else {
      status.textContent = text('All 3 receipts match on events, line totals and eVar5. Verify reporting separately.',
        '3件ともイベント、行合計、eVar5が一致しました。実際のレポートへの反映は別途確認します。');
    }
  }

  function renderTrace() {
    rows.forEach(({order,differences},index) => {
      const button = get('order-' + index);
      const count = differences.length;
      const result = count ? text(count === 1 ? '1 input difference' : count + ' input differences', count + '項目に差あり') : text('Match','一致');
      button.setAttribute('aria-pressed', String(index === selected));
      button.replaceChildren(node('strong',order.id), node('span',method(order.method) + ' · ' + result));
    });
    const {order, before, after, legacy, candidate, differences} = rows[selected];
    get('legacy').href = get('map').href = '/lab/xdm.html#' + order.id;
    get('web').href = '/lab/web-sdk.html#' + order.id;
    get('legacy').textContent = text('Map ' + order.id + ' in XDM Mapper →',order.id + ' を XDM Mapper で変換 →');
    get('web').textContent = text('Preview ' + order.id + ' in Web SDK →',order.id + ' を Web SDK で確認 →');
    get('receipt').textContent = order.id + ' · ' + order.sku + ' · ' + money(order.unit) + ' × ' + order.qty + ' = ' + money(before.amount);
    const fields = get('fields');
    fields.replaceChildren();
    for (const [key, label] of [
      ['events',text('Events','イベント')],['amount',text('Line total','行合計')],
      ['route','eVar5'], ['revenue',text('Revenue','売上')]
    ]) {
      const display = value => key === 'amount' || key === 'revenue' ? money(value) : (value ?? text('Unset','未設定'));
      const line = node('div'), details = node('dd');
      const same = before[key] === after[key];
      line.dataset.match = String(same);
      details.append(node('span',display(before[key])), node('span',same ? '=' : '→'), node('strong',display(after[key])));
      line.append(node('dt',label),details);
      fields.append(line);
    }
    const hints = {
      events:text('For express orders, data.__adobe.analytics.events contains only event7. This overrides the XDM event list and removes purchase. Specify both events in data or use XDM alone.',
        '簡易購入では data.__adobe.analytics.events にevent7だけを指定しているため、XDMのイベント一覧が上書きされ、purchaseが消えています。dataで両方のイベントを指定するか、XDMだけを使いましょう。'),
      amount:text('priceTotal contains a unit price. Multiply by the quantity for the line total. The amount contributes to revenue only with purchase.',
        'priceTotal が単価になっています。数量を掛けた行合計を指定します。売上に反映するには purchase も必要です。'),
      route:after.route === undefined
        ? text('No checkout method is present. Map the actual method to eVar5.','購入方法がありません。実際の購入方法を eVar5 に割り当てます。')
        : text('The value “standard” in data overrides “express” in XDM. Use the checkout method recorded on the order.',
          'dataで指定した「standard」がXDMの「express」を上書きしています。注文ごとに実際の購入方法を使いましょう。')
    };
    const notes = get('notes');
    notes.replaceChildren();
    for (const key of differences) notes.append(node('li',hints[key]));
    if (!differences.length) notes.append(node('li',text('All three inputs agree for this order.', 'この注文では3項目が一致しています。')));
    get('source').textContent = JSON.stringify(legacy,null,2);
    get('candidate').textContent = JSON.stringify(candidate,null,2);
  }

  function replay() {
    applied = settings();
    rows = orders.map(order => compare(order,applied));
    renderResults();
  }
  for (const key of options) get(key).addEventListener('change', renderStatus);
  orders.forEach((order,index) => get('order-' + index).addEventListener('click', () => {
    selected = index;
    renderTrace();
  }));
  get('run').addEventListener('click', replay);
  get('reset').addEventListener('click', () => {
    for (const key of options) get(key).selectedIndex = 0;
    selected = 1;
    replay();
  });
  document.addEventListener('lab:language',renderResults);
  replay();
})();
