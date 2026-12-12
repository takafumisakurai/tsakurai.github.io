(() => {
  'use strict';

  // Each row is one observed [member, browser] pair in sign-in order.
  // In this two-member example, a shared active browser is the only way
  // for the two accounts to end up in the same connected component.
  const separate = [[0, 0], [1, 2], [0, 1]];
  const shared = [...separate, [1, 1]];
  const scenarios = {separate, shared, return: [...shared, [0, 1]]};

  function graph(events, latest) {
    const seen = [new Set(), new Set(), new Set()];
    const active = [new Set(), new Set(), new Set()];
    for (const [member, browser] of events) {
      seen[browser].add(member);
      if (latest) active[browser].clear();
      active[browser].add(member);
    }
    const sharedBrowsers = [0, 1, 2].filter(i => seen[i].size === 2);
    const connected = active.some(members => members.size === 2);
    const memberCount = new Set(active.flatMap(members => [...members])).size;
    const links = active.reduce((sum, members) => sum + members.size, 0);
    return {seen, active, sharedBrowsers, connected, links, groups: connected ? 1 : memberCount};
  }

  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = {scenarios, graph};
    return;
  }

  const get = id => document.getElementById(id);
  const text = window.LabUI.text;
  const people = ['Aki', 'Ren'];
  const device = i => [text('Phone', 'スマホ'), text('Tablet', 'タブレット'), text('Laptop', 'ノートPC')][i];
  const member = get('member'), browser = get('browser');
  const examples = [...document.querySelectorAll('[data-example]')];
  const rules = [...document.querySelectorAll('input[name="rule"]')];
  const history = get('history');
  const events = [];
  const names = members => [...members].map(i => people[i]).join(' + ');

  function render() {
    const latest = rules.find(input => input.checked).value === 'latest';
    const state = graph(events, latest);
    const pairs = [];
    for (const button of examples) {
      const example = scenarios[button.dataset.example];
      const matches = events.length === example.length &&
        example.every(([m, b], i) => events[i][0] === m && events[i][1] === b);
      button.setAttribute('aria-pressed', String(matches));
    }
    state.active.forEach((members, b) => {
      const owner = get('owners-' + b);
      owner.textContent = names(members) || text('Unlinked', '未接続');
      owner.dataset.shared = String(members.size > 1);
      const excluded = [...state.seen[b]].filter(m => !members.has(m));
      pairs.push(device(b) + ' E0' + (b + 1) + ' · ' + owner.textContent +
        (excluded.length ? text(' (excluded · ', '（除外 ') + names(excluded) + text(')', '）') : ''));
      people.forEach((_, m) => {
        const edge = get('edge-' + m + '-' + b);
        edge.dataset.state = members.has(m) ? 'active' : state.seen[b].has(m) ? 'excluded' : 'absent';
      });
    });
    get('graph-description').textContent = pairs.join(' / ');
    get('links').textContent = state.links;
    get('groups').textContent = state.groups;
    get('finding').dataset.conflict = String(state.connected);

    const common = state.sharedBrowsers.map(i => 'E0' + (i + 1)).join(', ');
    let result, explanation;
    if (state.connected) {
      result = text('Two members, one group', '2人の会員が同じグループに');
      explanation = text(
        'Aki and Ren both link to ' + common + '. This joins their accounts. Try “Latest per ECID” to separate them.',
        'AkiとRenが ' + common + ' を通じて誤って結び付いています。「ECIDごとに直近のみ」に切り替えてみましょう。'
      );
    } else if (state.sharedBrowsers.length) {
      result = text('Older links excluded', '古いリンクを除外');
      const owners = state.sharedBrowsers.map(b => 'E0' + (b + 1) + ' → ' + names(state.active[b])).join(' / ');
      explanation = text(
        owners + '. Only the latest sign-in on each browser counts here. Earlier sign-ins remain in the history.',
        owners + '。各ブラウザーで最後にログインした会員だけに接続しています。以前のログインも履歴に残ります。'
      );
    } else if (state.links > state.groups) {
      result = text('One account spans browsers', '複数のブラウザーで同じ会員ID');
      explanation = text(
        'The same member ID connects multiple browsers. No browser is shared yet. Try a different account on the tablet.',
        '同じ会員IDで複数のブラウザーがつながりました。まだ共有はありません。タブレットに別の会員でログインしてみましょう。'
      );
    } else {
      result = events.length ? text('No shared browsers', '共有ブラウザーなし') : text('No sign-ins yet', 'ログイン履歴なし');
      explanation = text(
        'Sign in on two browsers as Aki, then sign in on one of them as Ren. Compare the two rules.',
        'Akiで2つのブラウザーにログインし、片方でRenにもログインしてもらいましょう。2つのルールを比較できます。'
      );
    }
    get('result').textContent = result;
    get('explanation').textContent = explanation;
    const last = events[events.length - 1];
    const lastLabel = last ? ' · ' + people[last[0]] + ' · ' + device(last[1]) : '';
    get('announcement').textContent = text(
      events.length + ' sign-ins' + lastLabel + '. Active links ' + state.links + '. Member groups ' + state.groups,
      'ログイン ' + events.length + ' 件' + lastLabel + '。有効なリンク ' + state.links + ' 件、会員グループ ' + state.groups + ' 件'
    );
    history.replaceChildren();
    // Show the latest entries, but evaluate all sign-ins even after a long session.
    const start = Math.max(0, events.length - 8);
    for (let i = events.length - 1; i >= start; i--) {
      const [m, b] = events[i];
      const row = document.createElement('li');
      const number = document.createElement('code');
      const label = document.createElement('span');
      const ecid = document.createElement('code');
      number.textContent = String(i + 1).padStart(2, '0');
      label.textContent = people[m] + ' · ' + device(b);
      ecid.textContent = 'E0' + (b + 1);
      row.append(number, label, ecid);
      history.append(row);
    }
    get('history-title').textContent = text('Sign-in history', 'ログイン履歴') +
      (start ? text(' · latest 8 of ' + events.length, ' · 最新8件 / 全' + events.length + '件') : '');
    get('undo').disabled = events.length === 0;
  }

  function choose(name) {
    events.length = 0;
    events.push(...scenarios[name]);
    member.value = name === 'shared' ? '0' : '1';
    browser.value = '1';
    render();
  }
  examples.forEach(button => button.addEventListener('click', () => choose(button.dataset.example)));
  rules.forEach(input => input.addEventListener('change', render));
  get('add-login').addEventListener('click', () => {
    events.push([Number(member.value), Number(browser.value)]);
    render();
  });
  get('undo').addEventListener('click', () => { events.pop(); render(); });
  get('reset').addEventListener('click', () => {
    rules.find(input => input.value === 'all').checked = true;
    choose('shared');
  });
  document.addEventListener('lab:language', render);
  choose('shared');
})();
