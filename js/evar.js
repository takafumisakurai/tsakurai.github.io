(() => {
  'use strict';
  const allocations = {
    last:['Most Recent (Last)', '最新の値（最後）'],
    first:['Original (First)', '元の値（最初）'],
    linear:['Linear', '線形']
  };
  const expiries = {
    hit:['Hit', 'ヒット'], visit:['Visit', '訪問'], purchase:['Purchase', '購入'],
    day:['Day (24 hours)', '1日（24時間）'], never:['Never', '無期限']
  };
  function available(allocation, expiry) {
    return allocation !== 'linear' || expiry === 'hit' || expiry === 'visit';
  }

  // Minutes since the first visit began at 09:00. Values occur once per visitor.
  function journey(nextDay, coupon) {
    const back = 85 + (nextDay ? 1440 : 0);
    return [
      [1, 0, 'Hero', 0, 'Banner', 'バナー'],
      [1, 2, 'Search', 0, 'Search', '検索'],
      [1, 9, '', 0, 'Product', '商品閲覧'],
      [1, 15, '', 12000, 'Order 1', '注文1'],
      [1, 17, 'Cart', 0, 'Cart offer', 'カート特典'],
      [2, back, '', 6000, 'Order 2', '注文2'],
      [2, back+3, '', 0, 'Checkout', '決済'],
      [2, back+6, coupon ? 'Coupon' : '', 3000, 'Order 3', '注文3']
    ].map(([visit, minute, sent, yen, en, ja], index) =>
      ({visit, minute, sent, yen, action:[en,ja], hit:index+1}));
  }

  function simulate(hits, allocation, expiry) {
    if (!Object.hasOwn(allocations,allocation) || !Object.hasOwn(expiries,expiry) || !available(allocation,expiry)) {
      throw new RangeError('Unsupported eVar configuration');
    }
    let active = [];
    const totals = {};
    const rows = hits.map(hit => {
      let state = 'empty';
      if (active.length) {
        const start = active[0];
        if (expiry === 'visit' && start.visit !== hit.visit) state = 'boundary';
        else if (expiry === 'day' && hit.minute - start.minute >= 1440) state = 'timeout';
        else state = 'carry';
        if (state !== 'carry') active = [];
      }
      if (hit.sent) {
        if (!active.length || allocation === 'last') {
          state = active.length ? 'replace' : 'set';
          active = [hit];
        } else if (allocation === 'linear') {
          state = 'share';
          active = [...active,hit];
        } else state = 'keep';
      }
      const values = active.map(origin => origin.sent);
      const sources = active.map(origin => origin.hit);
      if (hit.yen) {
        const credited = values.length ? values : ['None'];
        for (const value of credited) {
          const record = totals[value] ||= {orders:0,yen:0};
          record.orders += 1 / credited.length;
          record.yen += hit.yen / credited.length;
        }
      }
      // A purchase that ends persistence still receives credit on this hit.
      const ends = !!active.length && (expiry === 'hit' || (expiry === 'purchase' && !!hit.yen));
      if (ends) active = [];
      return {values,sources,state,ends};
    });
    return {rows,totals};
  }

  if (typeof document === 'undefined') {
    module.exports = {journey, simulate};
    return;
  }
  const text = window.LabUI.text;
  const get = key => document.getElementById('ev-' + key);
  const create = (tag, content, style) => {
    const element = document.createElement(tag);
    if (content) element.textContent = content;
    if (style) element.className = style;
    return element;
  };
  const money = yen => '¥' + yen.toLocaleString('en-US');
  const configs = ['a','b'].map(id => ({
    allocation:get(id+'-allocation'), expiry:get(id+'-expiry'), note:get(id+'-note')
  }));

  function options(select, labels, value) {
    select.replaceChildren();
    for (const [key, label] of Object.entries(labels)) {
      const option = create('option', text(...label));
      option.value = key;
      select.append(option);
    }
    select.value = value;
  }
  function localize(reset) {
    configs.forEach(({allocation,expiry}, i) => {
      options(allocation, allocations, reset ? 'last' : allocation.value);
      options(expiry, expiries, reset ? (i ? 'purchase' : 'visit') : expiry.value);
    });
    for (const key of ['docs','settings']) {
      const link = get(key);
      link.href = link.href.replace(/\/(en|ja)\/docs\//, '/' + text('en','ja') + '/docs/');
    }
  }
  function reportRow(value, amounts, total, footer) {
    const row = create('tr');
    const name = create('th',value);
    name.scope = 'row';
    row.append(name);
    for (const amount of amounts) {
      const {orders,yen} = amount || {orders:0,yen:0};
      const cell = create('td');
      const labels = create('div', '', 'ev-numbers');
      labels.append(create('span',String(orders)), create('strong',money(yen)));
      cell.append(labels);
      if (!footer) {
        const track = create('div', '', 'ev-track');
        const bar = create('span');
        bar.style.width = 100 * yen / total + '%';
        track.append(bar);
        cell.append(track);
      }
      row.append(cell);
    }
    return row;
  }
  function drawReport(hits, pair) {
    const orders = hits.filter(hit => hit.yen);
    const sum = {orders:orders.length, yen:orders.reduce((n,hit) => n + hit.yen,0)};
    const values = hits.filter(hit => hit.sent).map(hit => hit.sent).concat('None');
    get('totals').replaceChildren(...values.map(value => reportRow(value,pair.map(p => p.totals[value]),sum.yen)));
    get('sums').replaceChildren(reportRow(text('Total','合計'),[sum,sum],sum.yen,true));
    const changed = hits.filter((hit,i) => hit.yen &&
      pair[0].rows[i].values.join() !== pair[1].rows[i].values.join());
    const affected = changed.map(hit => text(...hit.action)).join(text(', ','、'));
    get('result').textContent = changed.length
      ? text('Credit changes for ' + affected + '. Total revenue stays at ' + money(sum.yen) + '.',
        affected + 'の配分が変わります。売上の合計は' + money(sum.yen) + 'のままです。')
      : text('Both setups give all three orders the same credit. Compare the individual hits below.',
        '3件とも注文の配分は同じです。下の履歴で、途中のヒットも比較できます。');
  }

  const reasons = {
    empty:['No earlier value is active.', '有効な値が残っていません。'],
    boundary:['The previous visit ended.', '前の訪問が終了しました。'],
    timeout:['24 hours have passed since assignment.', '値の設定から24時間が経過しました。'],
    set:['This hit sets the value.', 'このヒットで値を設定しました。'],
    replace:['The latest value replaces the previous one.', '新しい値で以前の値を上書きしました。'],
    keep:['The first value stays active despite the new value.', '別の値を送信しても最初の値が残ります。'],
    share:['Both values are now eligible.', '両方の値が配分対象になりました。'],
    carry:['The earlier value carries forward.', '前のヒットから値を引き継ぎました。']
  };
  function explain(hit,row) {
    const {values,sources,state,ends} = row;
    const origin = sources.length ? sources.map(n => 'H' + n).join(' + ') + ' · ' : '';
    let outcome = origin + text(...reasons[state]);
    if (hit.yen) {
      const credit = values.length ? values : ['None'];
      outcome += ' ' + credit.map(key => key + ' ' + money(hit.yen/credit.length)).join(' / ');
    }
    if (ends) outcome += text(' · Expires after this hit',' · このヒット後に失効');
    return outcome;
  }
  function drawTimeline(hits,pair,reset) {
    const timeline = get('timeline');
    const expanded = reset ? [6] : Array.from(timeline.querySelectorAll('details[open]'), d => Number(d.dataset.hit));
    timeline.replaceChildren();
    for (const [i,hit] of hits.entries()) {
      if (!i || hits[i-1].visit !== hit.visit) {
        const day = hit.minute >= 1440 ? 2 : 1;
        timeline.append(create('h3',text('Visit ' + hit.visit + ' · Day ' + day, '訪問' + hit.visit + ' · ' + day + '日目'),'ev-visit'));
      }
      const detail = create('details', '', hit.yen ? 'ev-order' : '');
      detail.dataset.hit = String(hit.hit);
      detail.open = expanded.includes(hit.hit);
      const title = create('summary','','ev-grid');
      const label = create('span','','ev-hit');
      const clock = [Math.floor((hit.minute + 540) / 60) % 24, hit.minute % 60].map(x => String(x).padStart(2,'0')).join(':');
      label.append(create('small','H' + hit.hit + ' · ' + clock),create('strong',text(...hit.action)));
      if (hit.yen) label.append(create('span',money(hit.yen)));
      title.append(label,create('span', hit.sent || '—', 'ev-sent'));
      const story = create('div','','ev-story');
      const hints = [text('Sent','送信値') + ' ' + (hit.sent || text('empty','なし'))];
      pair.forEach(({rows},k) => {
        const row = rows[i];
        const key = k ? 'B' : 'A';
        const active = row.values.join(' + ') || (hit.yen ? 'None' : '—');
        title.append(create('span',active,row.values.length ? 'ev-active' : 'ev-off'));
        const item = create('p');
        item.append(create('b',key),create('span',explain(hit,row)));
        story.append(item);
        hints.push(key + ' ' + active);
      });
      const labelParts = ['H' + hit.hit,clock,text(...hit.action)];
      if (hit.yen) labelParts.push(money(hit.yen));
      title.setAttribute('aria-label',labelParts.concat(hints).join(' · '));
      detail.append(title,story);
      timeline.append(detail);
    }
  }

  function render(reset = false) {
    const hits = journey(get('return').value === 'next', get('coupon').checked);
    const pair = configs.map(({allocation,expiry,note}) => {
      const method = allocation.value;
      if (!available(method,expiry.value)) expiry.value = 'visit';
      for (const opt of expiry.options) opt.disabled = !available(method,opt.value);
      note.textContent = method === 'linear'
        ? text('Linear uses Hit or Visit in this example.', 'この例の線形配分ではヒットか訪問を選べます。')
        : method === 'first'
          ? text('Keep the first value until it expires.', '失効するまで最初の値を保持します。')
          : text('Each new value takes over.', '新しい値を送信するたびに上書きします。');
      return simulate(hits, method, expiry.value);
    });
    drawReport(hits,pair);
    drawTimeline(hits,pair,reset);
  }
  function reset() {
    get('return').value = 'same';
    get('coupon').checked = false;
    localize(true);
    render(true);
  }
  for (const control of [get('return'), get('coupon'), ...configs.flatMap(c => [c.allocation,c.expiry])]) {
    control.addEventListener('change', () => render());
  }
  get('reset').addEventListener('click', reset);
  document.addEventListener('lab:language', () => { localize(false); render(); });
  reset();
})();
