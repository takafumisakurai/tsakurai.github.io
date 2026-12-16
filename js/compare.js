(() => {
  'use strict';

  // Minutes after 09:00. Both keys were supplied on every row of the example.
  const journey = [
    [0, 'D1', 'M1', 'web', 'Open store', '来店'],
    [2, 'D3', 'M2', 'web', 'Search', '検索'],
    [4, 'D1', 'M1', 'web', 'View item', '商品閲覧'],
    [9, 'D3', 'M2', 'web', 'View item', '商品閲覧'],
    [12, 'D2', 'M1', 'app', 'View item', '商品閲覧'],
    [16, 'D2', 'M1', 'app', 'Add to cart', 'カート追加'],
    [50, 'D3', 'M2', 'web', 'Add to cart', 'カート追加'],
    [53, 'D1', 'M1', 'web', 'Checkout', '注文手続き'],
    [55, 'D3', 'M2', 'web', 'Purchase', '購入'],
    [56, 'D1', 'M1', 'web', 'Purchase', '購入'],
    [106, 'D2', 'M1', 'app', 'View receipt', '購入履歴'],
    [130, 'D3', 'M2', 'web', 'Return to store', '再来店']
  ].map(([minute, device, member, channel, en, ja], i) =>
    ({ id: i + 1, minute, device, member, channel, en, ja }));

  function group(events, key, timeout) {
    const last = new Map();
    let count = 0;
    const rows = events.map(event => {
      const id = event[key];
      const previous = last.get(id);
      const gap = previous ? event.minute - previous.event.minute : null;
      const start = gap === null || gap > timeout;
      const row = {event, id, gap, start, group: start ? ++count : previous.group};
      last.set(id, row);
      return row;
    });
    return {rows, ids: [...last.keys()].sort(), count, timeout};
  }

  function compare(channel, key, timeout) {
    const events = journey.filter(event => channel === 'all' || channel === event.channel);
    return {
      events, aa: group(events, 'device', 30),
      sameTimeout: group(events, key, 30), cja: group(events, key, timeout)
    };
  }

  if (typeof document === 'undefined') {
    module.exports = {compare, group};
    return;
  }

  const byId = id => document.getElementById(id);
  const text = window.LabUI.text;
  const pad = n => String(n).padStart(2, '0');
  const clock = n => pad(9 + Math.floor(n / 60)) + ':' + pad(n % 60);
  const label = event => pad(event.id) + ' · ' + text(event.en, event.ja);
  const channel = byId('channel'), person = byId('person'), timeout = byId('timeout');
  const action = byId('inspect');
  let result, selected = 8;

  function element(tag, value, className) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (className) el.className = className;
    return el;
  }

  function draw(prefix, view) {
    byId(prefix + '-people').textContent = view.ids.length;
    byId(prefix + '-visits').textContent = view.count;
    byId(prefix + '-hits').textContent = view.rows.length;

    // A shared ordinal axis keeps the same input event in the same column.
    const chart = byId(prefix + '-chart');
    chart.style.setProperty('--events', view.rows.length);
    const axis = element('div', undefined, 'lane axis');
    axis.append(element('span', '#'));
    for (const {event} of view.rows) {
      axis.append(element('span',pad(event.id),event.id === selected ? 'marked' : ''));
    }
    chart.replaceChildren(axis);
    for (const id of view.ids) {
      const lane = element('div', undefined, 'lane');
      lane.append(element('span', id));
      let lastIndex = 0;
      view.rows.forEach((row, i) => {
        if (row.id !== id) return;
        const dot = element('span', undefined, 'dot' + (row.event.id === selected ? ' marked' : ''));
        dot.style.gridColumn = i + 2;
        if (!row.start) {
          const line = element('span', undefined, 'connector');
          line.style.gridColumn = (lastIndex + 2) + ' / ' + (i + 3);
          line.style.width = 100 * (i - lastIndex) / (i - lastIndex + 1) + '%';
          lane.append(line);
        }
        lane.append(dot);
        lastIndex = i;
      });
      chart.append(lane);
    }

    const row = view.rows.find(row => row.event.id === selected);
    const kind = prefix === 'aa' ? text('Visit', '訪問') : text('Session', 'セッション');
    const unit = kind.toLowerCase();
    const reason = row.gap === null
      ? text('First action for ' + row.id + '.', row.id + 'の最初の操作です。')
      : text(row.id + ' was idle for ' + row.gap + ' min. ' +
          'With a ' + view.timeout + '-minute timeout, this action ' + (row.start ? 'starts a new ' : 'belongs to the same ') + unit + '.',
        row.id + 'の前回の操作から' + row.gap + '分。' + view.timeout + '分' +
          (row.start ? 'を超えたので新しい' : '以内なので同じ') + unit + 'として集計します。');
    byId(prefix + '-explain').textContent = kind + ' ' + pad(row.group) + ' · ' + reason;
  }

  function select(id) {
    selected = id;
    action.value = String(id);
    draw('aa', result.aa);
    draw('cja', result.cja);
    for (const button of byId('rows').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === action.value));
    }
  }

  function update() {
    const key = person.value, minutes = Number(timeout.value);
    result = compare(channel.value, key, minutes);
    const {events, aa, sameTimeout, cja} = result;
    const member = key === 'member';
    const identity = member ? text('Member ID', '会員ID') : text('Device ID', '端末ID');
    byId('configuration').textContent = identity + ' · ' +
      text(minutes + ' min inactivity', '無操作時間' + minutes + '分');

    // Isolate the effect of the ID first, then the timeout, on the same input.
    const start = text('With a 30-minute timeout, Adobe Analytics groups actions by device ID into ' + aa.count + ' visits. ',
      '端末IDと無操作時間30分で集計すると' + aa.count + '訪問。');
    const byKey = member ? text('At the same timeout, CJA groups actions by member ID into ' + sameTimeout.count + ' sessions. ',
      '会員IDに切り替え、30分のまま集計すると' + sameTimeout.count + 'セッション。') : '';
    const byTime = minutes !== 30 ? text('With a ' + minutes + '-minute timeout, CJA counts ' + cja.count + (cja.count === 1 ? ' session.' : ' sessions.'),
      '無操作時間を' + minutes + '分に変えると' + cja.count + 'セッションです。') : '';
    const equal = !member && minutes === 30 ? text('Both views use the same ID and timeout, so every group matches.',
      'IDと無操作時間が共通なので、すべての区切りが一致します。') : '';
    byId('breakdown').textContent = start + byKey + byTime + equal;

    const rows = byId('rows');
    action.replaceChildren();
    rows.replaceChildren();
    events.forEach((event, i) => {
      const time = clock(event.minute);
      const option = element('option', time + ' · ' + label(event));
      option.value = String(event.id);
      action.append(option);
      const tr = element('tr');
      const cell = element('th');
      cell.scope = 'row';
      const button = element('button', label(event));
      button.type = 'button';
      button.value = String(event.id);
      cell.append(button);
      tr.append(cell);
      const deviceType = event.channel === 'app' ? text('App', 'アプリ') : 'Web';
      for (const value of [time, deviceType, event.device, event.member, pad(aa.rows[i].group), pad(cja.rows[i].group)]) {
        tr.append(element('td', value));
      }
      tr.addEventListener('click', () => select(event.id));
      rows.append(tr);
    });
    select(events.some(event => event.id === selected) ? selected : events[0].id);
  }

  for (const control of [channel, person, timeout]) control.addEventListener('change', update);
  action.addEventListener('change', () => select(Number(action.value)));
  byId('align').addEventListener('click', () => {
    person.value = 'device';
    timeout.value = '30';
    update();
  });
  byId('reset').addEventListener('click', () => {
    channel.value = 'all';
    person.value = 'member';
    timeout.value = '60';
    selected = 8;
    update();
  });
  document.addEventListener('lab:language', update);
  update();
})();
