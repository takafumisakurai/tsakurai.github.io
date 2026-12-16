(() => {
  'use strict';

  const modelAPI = typeof document === 'undefined' ? require('./identity-journey.js') : window.IdentityJourney;
  const {scenarios, graph} = modelAPI;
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

  const field = key => get('journey-' + key);
  const initialState = modelAPI.decode(location.hash);
  let order = initialState?.order || modelAPI.initial;
  let delayed = initialState?.delayed || false;

  function renderJourney(latest) {
    const visit = field('visit').value;
    const method = field('method').value;
    const state = {scenario:modelAPI.preset(events), visit, method, latest, order, delayed};
    const {status, ecid, fpid, member, result} = modelAPI.evaluate(state);
    const paired = status === 'linked';
    const conflict = status === 'conflict';
    const set = (key,en,ja) => { field(key).textContent = text(en,ja); };
    field('rule').value = latest ? 'latest' : 'all';
    field('device').textContent = ecid ? fpid + ' · ' + ecid : text('No ID read','IDの読み取りなし');
    set('reason', ...{
      keep:['Both cookies remain from the previous visit.', '前回のFPIDとECIDを引き継ぎます。'],
      restore:['The original FPID restores E02 in this example.', 'この例では残ったFPIDからE02を復元します。'],
      renew:['A new FPID is issued. The ECID cookie still holds E02.', 'FPIDは再発行し、残ったECIDのE02を使います。'],
      clear:['Both IDs are new. Earlier links stay with E02.', 'どちらも新規発行します。以前のリンクはE02に残ります。'],
      deny:['The simulation stops before it reads or issues any IDs.', 'この訪問ではIDを読み取らず、発行もしません。']
    }[visit]);
    field('open').href = '/lab/profile.html' + modelAPI.encode(state);
    field('method').disabled = !paired;
    if (!paired) {
      set('owner', ...{
        blocked:['No lookup','照合なし'], new:['New browser ID','新しいブラウザID'],
        anonymous:['No account','会員とのリンクなし'], conflict:['Aki + Ren','Aki + Ren']
      }[status]);
      set('link', ...{
        blocked:['Prior links remain in the graph.', '過去のリンクはグラフに残ります。'],
        new:['E04 has no sign-in history.', 'E04にはまだログイン履歴がありません。'],
        anonymous:['E02 has no sign-ins yet.', 'E02にはまだログイン履歴がありません。'],
        conflict:['Two accounts belong to this group.', 'このグループには2人の会員がいます。']
      }[status]);
      set('profile','Not evaluated','未判定');
      set('source','Merge policies resolve fields within one account here.', 'ここでは、1人の会員の属性に結合ポリシーを適用します。');
      set('outcome','Offer withheld','案内を保留');
      set('tip', ...{
        blocked:['Try allowing measurement in step 01.', '手順01で計測を許可した場合と比べましょう。'],
        new:['Keep just the FPID in step 01 to recover E02.', '手順01でFPIDだけを残すとE02に戻ります。'],
        anonymous:['Add a tablet sign-in above.', '上のグラフでタブレットのログインを追加しましょう。'],
        conflict:['Try “Latest per ECID” in step 02 to keep one account per browser.', '手順02で「ECIDごとに直近のみ」を選んで、各ブラウザに1人だけを残しましょう。']
      }[status]);
      set('open','Inspect a separate example →','別の会員例で結合を試す →');
      return;
    }

    field('owner').textContent = people[member] + ' · M0' + (member + 1);
    if (latest) set('link','The tablet links to the last member who signed in on it.', 'タブレットの直近のログインを採用します。');
    else set('link','Only one account is linked to E02.', 'E02につながる会員は1人だけです。');
    const {tier,city} = result.fields;
    const label = value => text(value, {Gold:'ゴールド', Silver:'シルバー', Tokyo:'東京', Osaka:'大阪'}[value]);
    const source = key => ({crm:'CRM', store:text('Store','店舗'), app:text('App','アプリ')})[key];
    field('profile').textContent = label(city.value) + ' · ' + label(tier.value);
    set('source','City from ' + source(city.source) + ', tier from ' + source(tier.source) + '.',
      '都市は' + source(city.source) + '、ランクは' + source(tier.source) + 'の値です。');
    const who = people[member];
    if (result.matches) set('outcome',who + ' qualifies for Tokyo Gold',who + 'は東京のゴールド会員に該当');
    else set('outcome',who + ' falls outside Tokyo Gold',who + 'は東京のゴールド会員の対象外');
    const ranking = order.map(source).join(' → ');
    set('tip','Priority order · ' + ranking + '. CRM arrived at ' + (delayed ? '10:00' : '09:10') + '.',
      '優先順は' + ranking + '。CRMの取り込み時刻は' + (delayed ? '10:00' : '09:10') + 'です。');
    set('open','Inspect ' + who + '’s profile →',who + 'のプロファイルを見る →');
  }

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
        owners + '。各ブラウザで最後にログインした会員だけに接続しています。以前のログインも履歴に残ります。'
      );
    } else if (state.links > state.groups) {
      result = text('One account spans browsers', '複数のブラウザで同じ会員ID');
      explanation = text(
        'The same member ID connects multiple browsers. No browser is shared yet. Try a different account on the tablet.',
        '同じ会員IDで複数のブラウザがつながりました。まだ共有はありません。タブレットに別の会員でログインしてみましょう。'
      );
    } else {
      result = events.length ? text('No shared browsers', '共有ブラウザなし') : text('No sign-ins yet', 'ログイン履歴なし');
      explanation = text(
        'Sign in on two browsers as Aki, then sign in on one of them as Ren. Compare the two rules.',
        '2つのブラウザでAkiとしてログインし、片方でRenとしてログインします。2つのルールで結果を比べてみましょう。'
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
    renderJourney(latest);
  }

  function choose(name) {
    events.length = 0;
    events.push(...modelAPI.signIns(name));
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
  function rule(value) {
    for (const radio of rules) radio.checked = radio.value === value;
  }
  const reset = () => {
    order = modelAPI.initial;
    delayed = false;
    rule('all');
    field('visit').value = 'keep';
    field('method').value = 'time';
    choose('shared');
  };
  get('reset').addEventListener('click', reset);
  field('reset').addEventListener('click', reset);
  field('rule').addEventListener('change', () => {
    rule(field('rule').value);
    render();
  });
  field('visit').addEventListener('change', render);
  field('method').addEventListener('change', render);
  document.addEventListener('lab:language', render);
  if (initialState) {
    rule(initialState.latest ? 'latest' : 'all');
    field('visit').value = initialState.visit;
    field('method').value = initialState.method;
    choose(initialState.scenario);
    get('journey').scrollIntoView({behavior:'instant'});
  } else reset();
})();
