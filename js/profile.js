(() => {
  'use strict';

  const modelAPI = typeof document === 'undefined' ? require('./identity-journey.js') : window.IdentityJourney;
  const {merge, datasets, keys, initial} = modelAPI;
  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = {merge, datasets, keys};
    return;
  }

  const get = id => document.getElementById('pf-' + id);
  const t = window.LabUI.text;
  const sourceName = id => ({crm:'CRM', store:t('Store','店舗'), app:t('App','アプリ')})[id];
  const fieldName = key => ({
    tier:t('Tier','ランク'), city:t('City','都市'), interest:t('Interest','関心'),
    joined:t('Joined','入会年')
  })[key];
  const valueName = value => t(value, {
    Gold:'ゴールド', Silver:'シルバー', Tokyo:'東京', Osaka:'大阪', Hiking:'登山', Books:'読書', Music:'音楽', Travel:'旅行'
  }[value] || value);
  const methodName = id => id === 'time' ? t('Timestamp ordered','取り込み時刻順') : t('Dataset precedence','データセット優先順');
  const node = (tag, cls, content) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content !== undefined) el.textContent = content;
    return el;
  };
  const methodIds = ['time', 'priority'];
  let journey = modelAPI.decode(location.hash);
  let visit = journey && modelAPI.evaluate(journey);
  let member = visit?.member ?? 0;
  const intro = get('intro').textContent;
  const original = [get('intro').dataset.en || intro,get('intro').dataset.ja || intro];
  let order = journey?.order || [...initial];
  if (journey) {
    get('time').checked = journey.method === 'time';
    get('priority').checked = journey.method === 'priority';
    get('delay').checked = journey.delayed;
    get('journey').hidden = false;
  }

  function showVisit(result, method) {
    // A standalone profile uses Aki. The separate-devices example is the
    // equivalent unambiguous tablet visit when the user opens Identity.
    const settings = journey || {scenario:'separate', visit:'keep', latest:false};
    const replay = {...settings, order, method, delayed:get('delay').checked};
    const link = '/lab/identity.html' + modelAPI.encode(replay);
    get('explore').href = link;
    get('intro').textContent = t(...original);
    get('id').textContent = 'CRMID M01';
    if (!journey) return;
    get('return').href = link;
    if (visit.status !== 'linked') {
      get('origin').textContent = t('No profile selected for this visit','再訪者のプロファイルは未選択');
      get('context').textContent = t(
        'The tablet did not resolve to one member. Use Aki’s separate record below to practice merging fields.',
        'タブレットの利用者を1人に絞り込めませんでした。ここでは別の例として、Akiの会員情報を使って属性の結合を試せます。');
      get('replay').textContent = t('The offer stays on hold.', '再訪時の案内は保留のままです。');
      return;
    }
    if (member === 1) {
      get('intro').textContent = t(
        'CRM says Silver. The store says Gold. Compare the two policies to see which one includes Ren in Tokyo Gold.',
        'CRMではシルバー、店舗ではゴールド。Renが「東京のゴールド会員」に入るか、2つの結合ポリシーで比べましょう。');
      get('id').textContent = 'CRMID M02';
    }
    const who = member === 1 ? 'Ren · M02' : 'Aki · M01';
    get('origin').textContent = visit.fpid + ' → ' + visit.ecid + ' → ' + who;
    get('context').textContent = t(
      'Change the ranking, policy or arrival time below. Replay the same visit to see how your choice affects the offer.',
      '下の優先順位・結合ポリシー・取り込み時刻を変え、同じ再訪で案内の対象が変わるか確認しましょう。');
    get('replay').textContent = methodName(method) + ' · ' + (result.matches
      ? t('Qualifies for Tokyo Gold','東京のゴールド会員に該当')
      : t('Outside Tokyo Gold','東京のゴールド会員の対象外'));
  }
  let selected = 'tier';

  // Keep controls mounted so row and policy changes retain keyboard focus.
  const cards = initial.map((_, i) => {
    const card = node('li');
    const head = node('div','pf-card-heading');
    const rank = node('span','pf-rank',String(i + 1));
    const title = node('strong','pf-source');
    const stamps = node('p','pf-stamps');
    const values = node('dl');
    const move = delta => {
      const target = i + delta;
      if (target < 0 || target >= order.length) return;
      [order[i],order[target]] = [order[target],order[i]];
      render();
      const moved = cards[target];
      const preferred = delta < 0 ? moved.up : moved.down;
      const fallback = delta < 0 ? moved.down : moved.up;
      (preferred.disabled ? fallback : preferred).focus();
    };
    const up = node('button','pf-move','↑');
    const down = node('button','pf-move','↓');
    up.type = down.type = 'button';
    up.disabled = i === 0;
    down.disabled = i === initial.length - 1;
    up.addEventListener('click', () => move(-1));
    down.addEventListener('click', () => move(1));
    head.append(rank, title, up, down);
    card.append(head, stamps, values);
    get('sources').append(card);
    return {card, title, stamps, values, up, down};
  });

  const rows = keys.map(key => {
    const row = node('tr');
    const heading = node('th');
    heading.scope = 'row';
    const button = node('button','pf-field');
    button.type = 'button';
    button.addEventListener('click', () => {
      selected = key;
      render();
    });
    heading.append(button);
    row.append(heading);
    const cells = {};
    for (const id of methodIds) {
      const cell = node('td');
      const value = node('strong');
      const source = node('span','pf-source');
      cell.append(value, source);
      row.append(cell);
      cells[id] = {cell, value, source};
    }
    get('fields').append(row);
    return {key, button, cells};
  });

  function updateCard(record, index, active) {
    const {id, updated, ingested, values} = record;
    const card = cards[index];
    const name = sourceName(id);
    card.card.dataset.source = id;
    card.title.textContent = name;
    card.up.setAttribute('aria-label', t('Move ' + name + ' up',name + 'の優先度を上げる'));
    card.down.setAttribute('aria-label', t('Move ' + name + ' down',name + 'の優先度を下げる'));
    card.stamps.textContent = t('Updated ' + updated + '  →  Ingested ' + ingested,
      '更新 ' + updated + '  →  取り込み ' + ingested);
    card.values.replaceChildren();
    for (const [key, value] of Object.entries(values)) {
      const item = node('div');
      item.dataset.chosen = String(key === selected && id === active.source);
      item.append(node('dt', '', fieldName(key)), node('dd', '', valueName(value)));
      card.values.append(item);
    }
  }

  function render() {
    const model = merge(order,get('delay').checked,member);
    const method = get('time').checked ? 'time' : 'priority';
    const result = model[method];
    showVisit(result,method);
    const current = result.fields[selected];
    get('table').dataset.method = method;
    model.priority.ranked.forEach((record, i) => updateCard(record, i, current));
    for (const {key, button, cells} of rows) {
      button.textContent = fieldName(key);
      button.setAttribute('aria-pressed',String(key === selected));
      for (const id of methodIds) {
        const {value, source} = model[id].fields[key];
        const cell = cells[id];
        cell.value.textContent = valueName(value);
        cell.source.textContent = sourceName(source);
        cell.cell.dataset.source = source;
        cell.cell.dataset.chosen = String(id === method && key === selected);
      }
    }
    for (const id of methodIds) {
      const cell = get('audience-' + id);
      cell.dataset.match = String(model[id].matches);
      cell.textContent = model[id].matches ? t('In','該当') : t('Out','対象外');
    }

    get('short').textContent = [t('Tokyo Gold', '東京のゴールド会員'), ...methodIds.map(id =>
      methodName(id) + '  →  ' + get('audience-' + id).textContent
    )].join('\n');

    const {source, value, candidates} = current;
    const name = sourceName(source);
    const rank = result.ranked.indexOf(candidates[0]) + 1;
    const label = fieldName(selected);
    get('result').textContent = methodName(method) + ' · ' + label + ' → ' + valueName(value) + ' (' + name + ')';
    const why = candidates.length === 1
      ? t('Only ' + name + ' supplies this field.', 'この項目に値があるのは' + name + 'だけです。')
      : method === 'time'
        ? t(name + ' arrived last among records with this field, at ' + candidates[0].ingested + '.',
          'この項目を持つレコードのうち、最後に取り込まれたのは' + name + 'のレコードです。取り込み時刻は' + candidates[0].ingested + 'です。')
        : t(name + ' is the highest-ranked dataset with this field (rank ' + rank + ').',
          'この項目を持つデータのうち、優先順位が最も高いのは' + rank + '位の' + name + 'です。');
    const alternatives = candidates.slice(1).map(r => sourceName(r.id) + ' (' + valueName(r.values[selected]) + ')');
    get('reason').textContent = why + (alternatives.length
      ? t(' Other values came from ' + alternatives.join(' and ') + '.', 'ほかの候補は' + alternatives.join('、') + 'です。') : '');
    const count = model.changes.length;
    const same = model.time.matches === model.priority.matches;
    get('summary').textContent = (count === 0
      ? t('Both methods return the same values.', 'どちらの方法でも4項目の値は一致します。')
      : t(count === 1 ? 'One value differs.' : count + ' values differ.', '2つの方法で' + count + '項目の値が異なります。')) +
      (same ? t(result.matches ? ' The member qualifies for Tokyo Gold under both policies.' : ' Neither policy includes this member in Tokyo Gold.',
        result.matches ? 'どちらのポリシーでも、この会員は東京のゴールド会員に該当します。' : 'どちらのポリシーでも、この会員は東京のゴールド会員の対象外です。') :
        t(' The member qualifies for Tokyo Gold only under the “' + methodName(model.time.matches ? 'time' : 'priority') + '” policy.',
          methodName(model.time.matches ? 'time' : 'priority') + 'の場合だけ、この会員は東京のゴールド会員に該当します。'));
  }

  for (const id of [...methodIds, 'delay']) get(id).addEventListener('change', render);
  get('reset').addEventListener('click', () => {
    order = [...initial];
    get('time').checked = true;
    get('priority').checked = false;
    get('delay').checked = false;
    selected = 'tier';
    render();
  });
  document.addEventListener('lab:profile-replay', ({detail}) => {
    const state = modelAPI.decode(detail.journey);
    if (!state || !keys.includes(detail.field)) return;
    journey = detail.visit ? state : null;
    visit = journey && modelAPI.evaluate(journey);
    member = visit?.member ?? 0;
    selected = detail.field;
    order = state.order;
    get('time').checked = state.method === 'time';
    get('priority').checked = state.method === 'priority';
    get('delay').checked = state.delayed;
    get('journey').hidden = !journey;
    render();
  });
  document.addEventListener('lab:language', render);
  render();
})();
