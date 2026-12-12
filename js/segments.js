(() => {
  'use strict';

  // Explicit visit boundaries keep this example focused on inclusion scope.
  const journeys = [
    ['A', 1, ['home', 'search', 'product']],
    ['A', 2, ['product', 'cart', 'buy']],
    ['B', 1, ['product', 'cart', 'buy']],
    ['B', 2, ['home', 'help']],
    ['C', 1, ['home', 'product', 'cart']],
    ['C', 2, ['home', 'search', 'product', 'cart']]
  ];
  const actions = {
    home: ['Home', 'トップ'], search: ['Search', '検索'], product: ['Product', '商品'],
    cart: ['Add to cart', 'カート追加'], buy: ['Purchase', '購入'], help: ['Support', 'サポート']
  };
  const scopes = ['hit', 'visit', 'visitor'];

  function segment(action, period, scope) {
    const visits = journeys.filter(([, day]) => period === 'both' || String(day) === period);
    const people = new Set(visits.filter(([, , hits]) => hits.includes(action)).map(([person]) => person));
    const totals = {hit:0, visit:0, visitor:0, all:0};
    const rows = visits.map(([person, day, hits]) => {
      const inVisit = hits.includes(action);
      const inVisitor = people.has(person);
      totals.all += hits.length;
      if (inVisitor) totals.visitor += hits.length;
      if (inVisit) totals.visit += hits.length;
      const events = hits.map(name => {
        if (name === action) {
          totals.hit++;
          return {name, state:'match'};
        }
        const included = (scope === 'visit' && inVisit) || (scope === 'visitor' && inVisitor);
        return {name, state:included ? 'context' : 'outside'};
      });
      return {person, day, events};
    });
    return {rows, totals};
  }

  if (typeof document === 'undefined') {
    module.exports = {segment};
    return;
  }
  const text = window.LabUI.text;
  const get = id => document.getElementById('seg-' + id);
  const action = get('action');
  const period = get('period');
  const radios = document.querySelectorAll('input[name="container"]');
  const names = {
    match:['Matched', '条件に一致'], context:['Also included', '範囲内の他のヒット'], outside:['Excluded', '対象外']
  };

  function node(tag, className, content) {
    const el = document.createElement(tag);
    el.className = className;
    if (content) el.textContent = content;
    return el;
  }

  function draw(rows) {
    const timeline = get('journeys');
    timeline.replaceChildren();
    const visitors = new Set(rows.map(row => row.person));
    for (const person of visitors) {
      const visits = rows.filter(row => row.person === person);
      const section = node('section', 'seg-row' + (visits.length === 1 ? ' single' : ''));
      section.append(node('h4', '', text('Visitor ', '訪問者 ') + person));
      for (const {day, events} of visits) {
        const visit = node('div', '');
        const title = text('Day ' + day + ' · Visit ' + day, day + '日目 · 訪問 ' + day);
        const list = node('ol', 'seg-hits');
        list.setAttribute('aria-label', title);
        for (const {name, state} of events) {
          const item = node('li', 'seg-event ' + state, text(...actions[name]));
          item.append(node('span', 'seg-accessible', ' · ' + text(...names[state])));
          list.append(item);
        }
        visit.append(node('p', 'seg-day', title), list);
        section.append(visit);
      }
      timeline.append(section);
    }
  }

  function explanation(scope) {
    if (action.value === 'buy' && period.value === 'both') {
      return {
        hit: text('Only the two purchases remain. Even the cart additions in those same visits fall outside this segment.',
          '2件の購入ヒットだけが残ります。同じ訪問でカートに追加した操作も対象外です。'),
        visit: text('Both purchase visits include a product view and a cart addition. B’s support visit the next day stays outside the segment.',
          '購入があった2回の訪問には、それぞれ商品閲覧とカート追加も含まれます。Bが翌日にサポートを見た訪問は対象外です。'),
        visitor: text('B bought on day 1, so the support page on day 2 counts too. A’s search before the purchase also counts. Try day 2 alone to see B drop out.',
          'Bは1日目に購入したため、翌日のサポート閲覧も含まれます。Aの購入前日の検索も対象です。期間を2日目だけにすると、Bは対象外になります。')
      }[scope];
    }
    if (action.value === 'help' && period.value === '1') {
      return text('Nobody viewed support on day 1. Expand the period to both days so B’s visit on day 2 can qualify.',
        '1日目にサポートを閲覧した人はいません。期間を2日間に広げると、Bの2日目の閲覧が条件に一致します。');
    }
    if (scope === 'hit') return text('Only the selected action counts. Switch to Visit to see the other actions from the same visits.',
      '選んだ操作だけを集計します。Visitに切り替えると、同じ訪問での他の操作も表示されます。');
    if (period.value !== 'both') return text('Each shopper makes one visit per day in this example. Visit and Visitor include the same hits for a one-day report.',
      'この例では1人が1日に1回だけ訪問します。期間を1日だけにすると、VisitとVisitorで抽出されるヒットは同じです。');
    return scope === 'visit'
      ? text('Every hit from a visit with the selected action counts, including hits that came before it.',
        '選んだ操作がある訪問では、その操作より前のヒットも含めて訪問全体を集計します。')
      : text('A match on either day includes the shopper’s visits on both days, even if the action occurred just once.',
        'どちらかの日に1回でも条件に一致した訪問者は、両日のすべての訪問が集計対象になります。');
  }

  function render() {
    const scope = document.querySelector('input[name="container"]:checked').value;
    const {rows, totals} = segment(action.value, period.value, scope);
    for (const key of scopes) {
      const count = get(key);
      count.textContent = totals[key] + ' / ' + totals.all;
      count.nextElementSibling.firstElementChild.style.width = 100 * totals[key] / totals.all + '%';
    }
    draw(rows);
    const included = totals[scope], other = included - totals.hit, excluded = totals.all - included;
    get('summary').textContent = text(
      included + ' included · ' + totals.hit + ' matched · ' + other + ' additional · ' + excluded + ' excluded',
      '抽出 ' + included + '件（条件一致 ' + totals.hit + '件 ＋ 他 ' + other + '件） · 対象外 ' + excluded + '件');
    get('explanation').textContent = explanation(scope);
    get('docs').href = 'https://experienceleague.adobe.com/' + text('en', 'ja') + '/docs/analytics/components/segmentation/seg-containers';
  }
  [action, period, ...radios].forEach(el => el.addEventListener('change', render));
  get('reset').addEventListener('click', () => {
    action.value = 'buy';
    period.value = 'both';
    document.querySelector('input[value="visit"]').checked = true;
    render();
  });
  document.addEventListener('lab:language', render);
  render();
})();
