(() => {
  'use strict';

  // Each purchase has an amount and appears exactly once. Times are minutes after 09:00.
  const events = [
    [  0, 'A', 'email'],
    [  3, 'B', 'search'],
    [  4, 'A', null],
    [  8, 'B', 'social'],
    [ 12, 'B', null, 6000],
    [ 16, 'C', 'search'],
    [ 20, 'C', null, 2000],
    [ 23, 'B', 'search', 4000],
    [ 40, 'A', null, 8000],
    [ 51, 'C', 'email'],
    [ 57, 'C', null, 12000],
    [ 61, 'A', 'social'],
    [ 84, 'A', null, 4000],
    [100, 'B', null, 8000]
  ].map(([minute, person, channel, amount], i) => ({id:i+1, minute, person, channel, amount}));

  const baseline = {minimum:0, allocation:'recent', timeout:30};
  function calculate(data, {minimum, allocation, timeout, metric}) {
    const totals = {email:0, search:0, social:0, missing:0};
    const last = new Map();
    let sessions = 0;
    let total = 0;
    const rows = data.map(event => {
      const previous = last.get(event.person);
      const gap = previous ? event.minute - previous.event.minute : null;
      const starts = !previous || gap > timeout;
      if (starts) sessions++;
      const session = starts ? (previous?.session || 0) + 1 : previous.session;
      let source = starts || allocation === 'off' ? null : previous.source;
      if (event.channel && (allocation !== 'original' || !source)) source = event;
      const credit = source?.channel || 'missing';
      const included = event.amount !== undefined && event.amount >= minimum;
      const value = included ? (metric === 'orders' ? 1 : event.amount) : 0;
      totals[credit] += value;
      total += value;
      const row = {event, gap, session, source, credit, included, value};
      // Even a purchase omitted by the metric remains part of the session.
      last.set(event.person, row);
      return row;
    });
    return {rows, sessions, total, totals};
  }

  function compare(settings) {
    const before = calculate(events, {...baseline, metric:settings.metric});
    const after = calculate(events, settings);
    const moved = after.rows.filter((r, i) => r.included && r.credit !== before.rows[i].credit);
    const excluded = after.rows.filter(r => r.event.amount !== undefined && !r.included);
    return {before, after, moved, excluded};
  }

  if (typeof document === 'undefined') {
    module.exports = {calculate, compare, events};
    return;
  }
  const get = key => document.getElementById('dv-' + key);
  const t = window.LabUI.text;
  const pad = n => String(n).padStart(2, '0');
  const id = e => '#' + pad(e.id);
  const clock = e => pad(9 + Math.floor(e.minute / 60)) + ':' + pad(e.minute % 60);
  const money = amount => '¥' + amount.toLocaleString('en-US');
  const channelName = key => ({
    email:t('Email','メール'), search:t('Search','検索'),
    social:t('Social','SNS'), missing:t('No value','値なし')
  })[key];
  const order = get('order');
  const controls = ['metric','minimum','allocation','timeout'];
  const example = ['revenue','0','recent','60'];
  function element(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  }
  for (const event of events.filter(event => event.amount !== undefined)) {
    const option = element('option', id(event) + ' · ' + clock(event) + ' · ' + event.person + ' · ' + money(event.amount));
    option.value = String(event.id);
    order.append(option);
  }
  order.value = '9';

  function bar(value, max, format) {
    const cell = element('td', format(value));
    const track = element('span');
    track.className = 'dv-track';
    track.setAttribute('aria-hidden','true');
    const fill = element('span');
    fill.style.width = 100 * value / max + '%';
    track.append(fill);
    cell.append(track);
    return cell;
  }

  function chart({before, after, moved, excluded}, revenue) {
    const format = revenue ? money : String;
    get('title').textContent = revenue ? t('Revenue by channel','流入元別の売上') : t('Orders by channel','流入元別の注文数');
    const max = Math.max(1,...Object.values(before.totals), ...Object.values(after.totals));
    get('bars').replaceChildren(...Object.keys(before.totals).map(key => {
      const row = element('tr');
      const header = element('th', channelName(key));
      header.scope = 'row';
      row.append(header, bar(before.totals[key], max, format), bar(after.totals[key], max, format));
      return row;
    }));
    get('total-a').textContent = format(before.total);
    get('total-b').textContent = format(after.total);
    get('count-a').textContent = before.sessions;
    get('count-b').textContent = after.sessions;
    const list = rows => rows.map(r => id(r.event)).join(', ');
    const messages = [
      t('Sessions ' + before.sessions + ' → ' + after.sessions, 'セッション数 ' + before.sessions + ' → ' + after.sessions)
    ];
    if (moved.length) messages.push(t('Channel changed for ' + list(moved), '流入元が変わった注文 ' + list(moved)));
    if (excluded.length) messages.push(t('Excluded by amount ' + list(excluded), '金額条件で除外 ' + list(excluded)));
    if (!moved.length && !excluded.length) messages.push(t('Channel totals match','すべての流入元で集計結果が一致'));
    get('impact').textContent = messages.join(' · ');
  }

  function explain(key, row, config) {
    const {event, source, credit, session, gap} = row;
    const sessionId = event.person + session;
    const label = config.metric === 'orders' ? t('1 order','1件') : money(event.amount);
    get('credit-' + key).textContent = row.included ? channelName(credit) + ' · ' + label : t('Excluded','集計対象外');
    let reason;
    if (!row.included) {
      reason = t('The order is below ' + money(config.minimum) + '. It still counts as activity in this session.',
        '注文金額が' + money(config.minimum) + '未満です。セッションの判定にはこの操作も含めます。');
    } else if (source?.id === event.id) {
      reason = t('The purchase itself records this channel.', 'この購入イベント自体に流入元が記録されています。');
    } else if (source) {
      const first = config.allocation === 'original';
      reason = t('The ' + (first ? 'first' : 'most recent') + ' channel in this session came from ' + id(source) + ' at ' + clock(source) + '.',
        'このセッションで' + (first ? '最初' : '最後') + 'に流入元を記録した' + clock(source) + 'の' + id(source) + 'から値を引き継ぎます。');
    } else if (config.allocation === 'off') {
      reason = t('Persistence is off and the purchase has no channel of its own.',
        '永続性がオフで、購入イベント自体に流入元がありません。');
    } else if (gap > config.timeout) {
      reason = t('The gap exceeds ' + config.timeout + ' min. This purchase starts a fresh session without a channel.',
        '間隔が' + config.timeout + '分を超えたため、この購入から新しいセッションが始まり、流入元を引き継ぎません。');
    } else {
      reason = t('No channel has been recorded in this session yet.', 'このセッションではまだ流入元が記録されていません。');
    }
    get('why-' + key).textContent = sessionId + ' · ' + reason;
  }

  function trace({before, after}, settings) {
    const i = Number(order.value) - 1;
    const {event, gap} = after.rows[i];
    get('gap').textContent = t('Shopper ' + event.person + ' placed this order at ' + clock(event) + ', ' + gap + ' minutes after their previous action.',
      '顧客' + event.person + 'が前回の操作から' + gap + '分後の' + clock(event) + 'に購入しました。');
    explain('a', before.rows[i], {...baseline, metric:settings.metric});
    explain('b', after.rows[i], settings);
    get('events').replaceChildren(...events.map((e, index) => {
      const row = element('tr');
      if (i === index) row.setAttribute('aria-current','true');
      const header = element('th', id(e));
      header.scope = 'row';
      const action = e.amount ? t('Purchase','購入') : e.channel ? t('Arrival','流入') : t('View item','商品閲覧');
      const cells = [clock(e), e.person, action, e.channel ? channelName(e.channel) : '—',
        e.amount ? money(e.amount) : '—', e.person + before.rows[index].session, e.person + after.rows[index].session];
      row.append(header, ...cells.map(value => element('td', value)));
      return row;
    }));
  }

  function render() {
    const settings = {
      metric:get('metric').value, allocation:get('allocation').value,
      minimum:Number(get('minimum').value), timeout:Number(get('timeout').value)
    };
    const result = compare(settings);
    chart(result, settings.metric === 'revenue');
    trace(result, settings);
  }
  for (const name of [...controls,'order']) get(name).addEventListener('change',render);
  get('reset').addEventListener('click', () => {
    controls.forEach((name, index) => { get(name).value = example[index]; });
    order.value = '9';
    render();
  });
  document.addEventListener('lab:language',render);
  render();
})();
