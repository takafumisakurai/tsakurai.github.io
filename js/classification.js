(() => {
  'use strict';

  // The key is recorded on each order. Every simulation uses the same starting map.
  const source = [
    ['em-hello', 'social', [8,4,5]],
    ['em-fall',  'social', [7,2,0]],
    ['em-trial', 'unset',  [0,3,4]],
    ['em-news',  'email',  [5,6,8]],
    ['so-film',  'social', [3,5,6]],
    ['so-run',   'unset',  [4,6,0]],
    ['se-local', 'search', [6,7,6]],
    ['se-brand', 'social', [2,0,3]]
  ];
  const defaults = { prefix:'em-', channel:'email', lookback:'1', policy:'replace', segment:'email' };
  const sum = items => items.reduce((a,b) => a+b, 0);

  function simulate(options = {}, period = 'all') {
    const {prefix,channel,lookback,policy,segment} = {...defaults, ...options};
    const months = [0,1,2].map(i => ({
      i, inRange:i >= 3 - Number(lookback), selected:period === 'all' || period === i,
      total:0, before:0, after:0
    }));
    const rows = source.map(([code, before, orders]) => {
      // Pick keys first. The report period is independent and never gates a mapping change.
      const seen = months.some(m => m.inRange && orders[m.i] > 0);
      const reason = !code.startsWith(prefix) ? 'other' : !seen ? 'outside'
        : before === channel ? 'same' : policy === 'blank' && before !== 'unset' ? 'protected'
        : before === 'unset' ? 'filled' : 'replaced';
      const after = ['filled','replaced'].includes(reason) ? channel : before;
      const match = label => segment === 'raw' ? code.startsWith('em-') : label === segment;
      const was = match(before), now = match(after);
      let delta = 0;
      for (const m of months) {
        const n = orders[m.i];
        m.total += n;
        if (was) m.before += n;
        if (now) m.after += n;
        if (m.selected) delta += n * (Number(now) - Number(was));
      }
      return {code, orders:[...orders], before, after, seen, reason, delta};
    });
    const selected = months.filter(m => m.selected);
    const total = key => sum(selected.map(m => m[key]));
    return {
      rows, months, affected:rows.filter(r => r.before !== r.after).length,
      orders:total('total'), before:total('before'), after:total('after'),
      delta:total('after') - total('before'),
      earlier:sum(selected.filter(m => !m.inRange).map(m => m.after - m.before))
    };
  }

  if (typeof document === 'undefined') {
    module.exports = {simulate};
    return;
  }

  const get = id => document.getElementById('cl-' + id);
  const t = window.LabUI.text;
  const monthNames = [['Sep','9月'], ['Oct','10月'], ['Nov','11月']];
  const names = {
    email:['Email','メール'], social:['Social','ソーシャル'], search:['Search','検索'], unset:['Unclassified','未分類']
  };
  const reasons = {
    other:['Different prefix','接頭辞が異なる'], outside:['Outside lookback','期間内に出現なし'],
    same:['Already assigned','同じ分類'], protected:['Value preserved','既存値を維持'],
    filled:['Blank filled','未分類を更新'], replaced:['Replaced','上書き']
  };
  const signed = n => n > 0 ? '+' + n : String(n);
  const title = period => period === 'all' ? t('Sep–Nov','9〜11月') : t(...monthNames[period]);
  const node = (tag, cls, value) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (value !== undefined) el.textContent = value;
    return el;
  };
  let period = 'all';
  function choose(i) {
    period = i;
    render();
  }

  // Build these buttons once so a keyboard user keeps focus after changing the period.
  const chart = monthNames.map((_, i) => {
    const button = node('button', 'cl-month');
    button.type = 'button';
    button.addEventListener('click', () => choose(i));
    const label = node('span', 'cl-name');
    const pair = node('span', 'cl-pair');
    const oldBar = node('span', 'cl-old');
    const newBar = node('span', 'cl-new');
    const counts = node('span', 'cl-counts');
    pair.append(oldBar, newBar);
    button.append(label, pair, counts);
    get('months').append(button);
    return {button, label, oldBar, newBar, counts};
  });

  function drawMonths(months) {
    const maximum = Math.max(...months.map(m => m.total));
    get('all').setAttribute('aria-pressed', String(period === 'all'));
    for (const {i, before, after, inRange} of months) {
      const {button,label,oldBar,newBar,counts} = chart[i];
      label.textContent = title(i);
      oldBar.style.width = before / maximum * 100 + '%';
      newBar.style.width = after / maximum * 100 + '%';
      counts.textContent = before + ' → ' + after;
      button.setAttribute('aria-pressed', String(period === i));
      button.setAttribute('aria-label', title(i) + t(' · Before ' + before + ' · After ' + after,
        ' · 変更前 ' + before + '件 · 変更後 ' + after + '件'));
      const heading = get('m' + i);
      heading.textContent = title(i);
      heading.className = inRange ? 'cl-in' : '';
      heading.setAttribute('aria-label', title(i) + (inRange ? t(' · In lookback',' · 抽出期間内') : t(' · Outside lookback',' · 抽出期間外')));
    }
  }

  function drawRows(result) {
    const {rows,months,affected,delta} = result;
    const tbody = get('rows');
    tbody.replaceChildren();
    get('affected').textContent = t(affected + ' of ' + rows.length + ' codes changed', rows.length + 'コード中' + affected + '件を変更');
    get('shift').textContent = title(period) + t(' change',' 増減');
    function counts(row, values) {
      for (const m of months) {
        row.append(node('td', m.inRange ? 'cl-in' : '', values[m.i]));
      }
    }
    for (const r of rows) {
      const row = node('tr', r.before === r.after ? '' : 'cl-changed');
      const heading = node('th', '', r.code);
      heading.scope = 'row';
      row.append(heading);
      counts(row, r.orders);
      const mapping = node('td', 'cl-label');
      const next = node('strong', '', t(...names[r.after]));
      mapping.append(t(...names[r.before]) + ' → ', next);
      row.append(mapping, node('td', 'cl-reason', t(...reasons[r.reason])),
        node('td', r.delta ? 'cl-shift' : '', signed(r.delta)));
      tbody.append(row);
    }
    const totalRow = node('tr', '');
    const heading = node('th', '', t('All codes','全コード'));
    heading.scope = 'row';
    totalRow.append(heading);
    counts(totalRow, months.map(m => m.total));
    const grandTotal = sum(months.map(m => m.total));
    const total = node('td', 'cl-label', t('All orders · ' + grandTotal, '全注文 · ' + grandTotal + '件'));
    total.colSpan = 2;
    totalRow.append(total, node('td', 'cl-shift', signed(delta)));
    get('foot').replaceChildren(totalRow);
  }

  function explain(result, settings) {
    const {rows,affected,delta,earlier} = result;
    if (settings.segment === 'raw') {
      return t('This segment tests the original em- prefix on each order. A new channel label cannot change that code.',
        'このセグメントでは、注文に記録された元のコードが em- で始まるかを判定します。チャネルを変更しても元のコードはそのままです。');
    }
    if (!affected) {
      if (rows.some(row => row.reason === 'protected')) {
        return t('Every matching key in the lookback already has a channel. Choose “Replace existing values” to try changing it.',
          '抽出期間内で該当したキーにはすべて分類が設定されています。「既存の値も上書き」で変更を試せます。');
      }
      if (rows.every(row => row.reason === 'other' || row.reason === 'outside')) {
        return t('No matching code appears during this lookback. Widen it to include older keys.',
          '抽出期間に該当するコードがありません。期間を広げて過去のキーを含めてみましょう。');
      }
      return t('All matching codes in the lookback already have the selected label.',
        '抽出期間内に該当するコードはすべて、選択したチャネルに分類済みです。');
    }
    if (!delta) {
      return t('The mapping changed, but the selected orders still pass or fail the segment as before. Check the period and the hit condition.',
        '分類表に変更がありますが、選択期間内でセグメントへの出入りはありません。レポート期間とヒット条件を確認しましょう。');
    }
    const example = rows.find(r => r.delta);
    const last = title(example.orders.map(Boolean).lastIndexOf(true));
    const count = Math.abs(example.delta);
    const change = example.delta > 0 ? '増えます' : '減ります';
    const movement = t(example.code + ' was last seen in ' + last + '. Its new label changes the ' + title(period) + ' count by ' + signed(example.delta) + '. ',
      example.code + ' は' + last + 'に登場したため、更新対象です。このコードの分類変更で、' + title(period) + 'のセグメント内の注文は' + count + '件' + change + '。');
    return movement + (earlier
      ? t('Across all changed codes, the shift in months before the lookback is ' + signed(earlier) + '. Earlier orders share the same keys.',
        '変更した全コードで、抽出期間より前の注文だけでも' + signed(earlier) + '件の増減があります。過去の注文も同じキーを参照するためです。')
      : t('Check the original codes to confirm that the same orders are still present.',
        '元のコードごとに確認すると、記録された注文数は変わっていません。'));
  }

  function render() {
    const settings = Object.fromEntries(Object.keys(defaults).map(k => [k,get(k).value]));
    const result = simulate(settings, period);
    get('before').textContent = result.before;
    get('after').textContent = result.after;
    get('delta').textContent = signed(result.delta);
    drawMonths(result.months);
    get('summary').textContent = title(period) + t(' · ' + result.orders + ' orders before filtering. Gray bars show the original counts in the segment. Purple bars show the new counts.',
      ' · 抽出前の注文は' + result.orders + '件。灰色の棒はセグメント内の変更前の件数、紫色は変更後の件数です。');
    drawRows(result);
    get('why').textContent = explain(result, settings);
    for (const name of ['rules', 'legacy']) {
      const link = get('doc-' + name);
      link.href = link.href.replace(/\/(en|ja)\/docs\//, '/' + t('en','ja') + '/docs/');
    }
  }

  for (const k of Object.keys(defaults)) get(k).addEventListener('change', render);
  get('all').addEventListener('click', () => choose('all'));
  get('reset').addEventListener('click', () => {
    for (const [k,v] of Object.entries(defaults)) get(k).value = v;
    choose('all');
  });
  document.addEventListener('lab:language', render);
  render();
})();
