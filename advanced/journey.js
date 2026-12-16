// Kinu Market · event-time replay with an explicit record of every join.
(() => {
  'use strict';
  const actions = {
    out:['Sign out','ログアウト'], enter:['Landing','流入'], sign:['Sign in','ログイン'],
    browse:['View product','商品閲覧'], cart:['Add to cart','カート追加'], save:['Save basket','カート保存'],
    resume:['Open saved basket','カート再開'], pay:['Payment','決済'], pickup:['Collect in store','店頭受取']
  };
  const sources = [['Web','Web'],['App','アプリ'],['Ledger','台帳'],['Store','店舗']];
  function signals(person, rng, config = {chance:35,reset:10}) {
    // Same account order, two draws per member and isolated blocks as identity.js.
    const i = Number(person.slice(1)) - 1;
    const random = rng(99071);
    for (let j = 0; j < 2*i; j++) random();
    const reset = random() < config.reset / 100;
    const conflict = random() < config.chance / 100 && i%100 !== 0;
    return reset ? 1 : conflict ? 2 : 0;
  }
  function history(order, browser, omitCart) {
    const p = order.person, k = order.id;
    const b = 'E' + p.slice(1), app = 'A' + p.slice(1);
    const newCookie = 'N' + k.slice(1), basket = 'B' + k.slice(1), receipt = 'R' + k.slice(1);
    const other = 'P' + String(+p.slice(1)-1).padStart(5,'0');
    const channels = ['Search','Display','Social','Email'];
    const first = channels[(channels.indexOf(order.channel) + 1 + +k.slice(1)%3) % 4];
    const events = [];
    function add(id, kind, source, at, received, member, tokens, channel='') {
      events.push({id,kind,source,at,received,member,tokens,channel});
    }
    // Payment and fulfilment survive in a separate operational ledger. No
    // browser or app identifiers are attached to unknown consent orders.
    const allowed = order.reason !== 'consent';
    if (allowed) {
      if (browser === 2) add(1,'out',0,1,2,other,[b]);
      add(2,'enter',0,5,6,'',[b],first);
      if (browser !== 1) add(3,'sign',0,11,38,p,[b]);
      add(4,'browse',1,17,52,'',[app]);
      if (!omitCart) add(5,'cart',1,20,57,'',[app]);
      add(6,'sign',1,23,24,p,[app]);
      add(7,'save',1,28,29,'',[app,basket]);
      add(8,'resume',0,34,36,'',[newCookie,basket],order.channel);
      add(7,'save',1,28,65,'',[app,basket]); // retry, same event ID
    }
    add(9,'pay',2,42,42,p,allowed ? [basket,receipt] : [receipt]);
    add(10,'pickup',3,71,90,'',[receipt]);
    return events;
  }

  // Work only with rows available at the chosen replay point. A first pass
  // identifies disputed keys. BFS keeps a shortest witness for every match.
  function reconstruct(events, who, cutoff, policy, sortBy) {
    const seen = new Set(), claims = new Map();
    const arrived = events.filter(e => e.received <= cutoff).sort((a,b) => a.received - b.received);
    const rows = [];
    for (const e of arrived) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      rows.push({...e, path:[], verdict:'unlinked'});
      if (e.member) for (const key of e.tokens) {
        if (!claims.has(key)) claims.set(key,new Set());
        claims.get(key).add(e.member);
      }
    }
    const disputed = new Set([...claims].filter(([,users]) => users.size > 1).map(([key]) => key));
    const queue = [];
    for (const r of rows) {
      if (r.member === who) {
        r.verdict = 'verified'; r.path = [who]; queue.push(r);
      } else if (r.member) r.verdict = 'other';
      else if (r.tokens.some(k => disputed.has(k))) r.verdict = 'ambiguous';
    }
    if (policy !== 'direct') {
      for (let n = 0; n < queue.length; n++) {
        const base = queue[n];
        for (const r of rows) {
          if (r.path.length || (r.member && policy !== 'all')) continue;
          const join = base.tokens.find(key =>
            r.tokens.includes(key) && (policy === 'all' || !disputed.has(key)));
          if (!join) continue;
          r.path = base.path.concat(join);
          r.verdict = disputed.has(join) || base.verdict === 'risk' || r.member ? 'risk' : 'linked';
          queue.push(r);
        }
      }
    }
    rows.sort((a,b) => a[sortBy] - b[sortBy] || a.id-b.id);
    const included = rows.filter(r => r.path.length);
    // Attribution always uses event time, independent of the table's sort.
    const first = included.filter(r => r.channel).sort((a,b) => a.at - b.at)[0]?.channel;
    return {rows, included, first, disputed, retries:arrived.length - rows.length,
      pending:events.length - arrived.length, verified:included.filter(r => r.verdict === 'verified').length,
      risky:included.filter(r => r.verdict === 'risk').length,
      gap:included.some(r=>r.kind==='save') && !included.some(r=>r.kind==='cart')};
  }

  const text = {
    verified:['Signed','会員ID一致'], risk:['Conflict','誤統合の疑い'], ambiguous:['Ambiguous','共有IDを保留'],
    linked:['Linked','間接照合'], other:['Other member','別会員'], unlinked:['No match','未照合']
  };
  const color = row => !row.path.length ? 'var(--muted)' : row.verdict === 'risk' ? 'var(--red)' :
    row.verdict === 'linked' ? 'var(--accent)' : 'var(--green)';
  const time = minute => (10 + Math.floor(minute/60)) + ':' + String(minute%60).padStart(2,'0');
  function chart(result, s, t) {
    const x = m => 90 + 7.3 * m, y = i => 58 + 42 * i;
    const path = result.included.map(r => [x(r[s.sort]), y(r.source)].join(',')).join(' ');
    return `<div class="table-wrap" aria-hidden="true">
      <svg viewBox="0 0 780 217" style="display:block;width:100%;min-width:660px;font-size:14px">
      ${[0,15,30,45,60,75,90].map(m => `<text x="${x(m)}" y="19" fill="var(--muted)" text-anchor="middle">${time(m)}</text>
        <path d="M${x(m)} 32V205" stroke="var(--line)" stroke-dasharray="3 5"/>`).join('')}
      ${sources.map((label,i) => `<text x="2" y="${y(i)+5}" fill="var(--ink)">${t(...label)}</text>
        <path d="M90 ${y(i)}H749" stroke="var(--line)"/>`).join('')}
      <polyline points="${path}" fill="none" stroke="var(--accent)" stroke-opacity=".65" stroke-width="2"/>
      ${result.rows.map(r => `<circle cx="${x(r[s.sort])}" cy="${y(r.source)}" r="10" fill="${r.path.length ? color(r) : 'white'}" stroke="${color(r)}"/>
        <text x="${x(r[s.sort])}" y="${y(r.source)+4}" text-anchor="middle" font-size="12" fill="${r.path.length ? 'white' : 'var(--muted)'}">${r.id}</text>`).join('')}
      </svg></div>`;
  }
  function render(root,ctx) {
    const {t,fmt,state:s,shared,orders,metrics,rng} = ctx;
    s.policy ??= 'guard'; s.sort ??= 'at'; s.cutoff ??= 90; s.omit ??= false;
    s.order = orders.find(o => o.id === shared.orderId)?.id || s.order || 'K0002';
    const option = (id, value, label) => `<option value="${value}" ${s[id]===value?'selected':''}>${label}</option>`;
    root.innerHTML = `<div class="stack">
      <div class="controls">
        <label>${t('Order no. (1–1,000)','注文番号（1〜1,000）')}<input type="number" min="1" max="1000" step="1" value="${+s.order.slice(1)}" id="jr-order"></label>
        <label>${t('Matching rule','照合ルール')}<select id="jr-policy">
          ${option('policy','direct',t('Member ID only','会員IDのみ'))}
          ${option('policy','guard',t('Exclude disputed links','競合リンクを除外'))}
          ${option('policy','all',t('Follow every link','全リンクを採用'))}
        </select></label>
        <label>${t('Sequence','並び順')}<select id="jr-sort">
          ${option('sort','at',t('Event time','発生時刻'))}${option('sort','received',t('Arrival time','到着時刻'))}
        </select></label>
        <label>${t('Replay until','再生時刻')} <output id="jr-time" for="jr-cutoff"></output>
          <input id="jr-cutoff" type="range" min="0" max="90" step="1" value="${s.cutoff}">
        </label>
      </div>
      <div class="row">
        <button id="jr-missing" aria-pressed="${s.omit}">${t('Omit the add-to-cart event','カート追加の記録を除く')}</button>
        <button id="jr-example">${t('Shared browser example','共有ブラウザの例')}</button>
        <button data-moment="45">10:45</button><button data-moment="90">11:30</button>
      </div>
      <div id="jr-context" class="small mono"></div>
      <div id="jr-summary" aria-live="polite"></div>
      <section class="panel stack">
        <h2>${t('Reconstructed path','復元した経路')}</h2>
        <p class="small muted">${t('Filled circles mark the records we included. Open circles mark those we excluded. The line shows the sequence of events, which may involve more than one shopper. The numbers correspond to the records below.', '塗りつぶした点は採用した記録、白抜きの点は除外した記録です。線は操作の順序を示しますが、すべて同じ人の操作とは限りません。番号は下の表と対応しています。')}</p>
        <div id="jr-chart"></div><div class="note" id="jr-note"></div>
        <div id="jr-compare"></div>
      </section>
      <section class="panel stack">
        <h2>${t('Evidence for each link','紐付けの根拠')}</h2>
        <p class="small muted">${t('P = member, E and N = browser before and after a new cookie, A = app, B = saved basket, R = receipt. A repeated event ID counts once.', 'Pは会員、EとNはCookie更新前後のブラウザ、Aはアプリ、Bは保存したカート、Rはレシートです。同じイベントIDは一度だけ数えます。')}</p>
        <div id="jr-table" class="table-wrap"></div>
        <p id="jr-count" class="small mono"></p>
        <div class="row"><button id="jr-identity">${t('Inspect this member →','会員のID統合を確認 →')}</button>
          <button id="jr-processing">${t('Trace this order →','注文の処理を確認 →')}</button></div>
        <details><summary>${t('What the simulation assumes','このモデルの前提')}</summary>
          <p>${t('The shared ledger supplies the order ID, member, date, final channel and amount. This exercise adds a fictional earlier visit, a saved cart transfer and an in-store pickup. Picking up an order does not count as another purchase. All times are in JST.','注文ID、会員、日付、最終チャネル、金額は共通の受注台帳から取得します。購入前の訪問、カートの引き継ぎ、店頭での受け取りは、この演習で追加した架空の記録です。店頭での受け取りは新たな購入として数えません。時刻は日本時間です。')}</p>
          <p>${t('Start with a known member. At each point in the replay, search the records received so far for the shortest chain of matching IDs. Excluding disputed links removes keys shared by multiple members and records tied to other accounts. An indirect link can suggest who took an action, but it cannot prove it. The earliest matched campaign by event time gets first-touch credit.', '指定した会員を起点に、再生時刻までに届いた記録から、IDでつながる最短経路を幅優先探索で求めます。「競合リンクを除外」では、複数の会員が使ったキーと別の会員の記録を除きます。間接的に照合できても、本人の行動とは断定できません。初回接触には、照合できたキャンペーンのうち発生時刻が最も早いものを採用します。')}</p>
        </details>
      </section>
    </div>`;
    const get = key => root.querySelector('#jr-' + key);
    function refresh() {
      const o = orders.find(order=>order.id === s.order);
      const signal = signals(o.person,rng,shared.graphFixture);
      const events = history(o,signal,s.omit);
      const run = rule => reconstruct(events,o.person,s.cutoff,rule,s.sort);
      const r = run(s.policy);
      const paid = r.included.some(row=>row.kind==='pay');
      const amount = '¥'+fmt(o.amount);
      get('context').textContent = `${o.id} · ${o.person} · 2026-09-${String(o.day).padStart(2,'0')} JST · ${amount}`;
      get('time').textContent = time(s.cutoff);
      get('cutoff').setAttribute('aria-valuetext', time(s.cutoff)+' JST');
      get('missing').disabled = o.reason === 'consent';
      get('missing').setAttribute('aria-pressed',String(s.omit));
      get('summary').innerHTML = metrics([
        [t('Included rows','採用した記録'),r.included.length + ' / ' + r.rows.length,t(`${r.verified} direct matches`,`会員ID一致 ${r.verified}件`)],
        [t('Conflicting matches','競合を含む照合'),r.risky],
        [t('First touch','初回接触'),r.first || '—'],
        [t('Payment observed','決済確認額'),paid ? amount : '—']]);
      get('chart').innerHTML = chart(r,s,t);
      const notes = [];
      if (o.reason === 'consent') notes.push(t('Consent is unknown. Only operational records are available. No browser or app events are joined.', '同意状態が不明のため、業務記録だけを表示します。ブラウザやアプリの記録は結合しません。'));
      if (r.risky) notes.push(t('Another member’s sign-out appears in this path. See what changes when you exclude disputed links.', '別の会員のログアウト記録が混ざっています。「競合リンクを除外」を選んだ場合と比較してください。'));
      else if (r.disputed.size) notes.push(t('Two members used this browser. Leave the anonymous visit unassigned until another ID identifies the visitor.', '2人の会員が同じブラウザを使っています。匿名の訪問は、別のIDで本人を確認できるまで照合を保留します。'));
      if (r.gap) notes.push(t('The cart was saved, but we have no record of an item being added. Check for delays before concluding that the event is missing.', 'カートの保存記録はありますが、商品を追加した記録が見当たりません。記録が欠けていると判断する前に、到着が遅れていないか確認してください。'));
      if (s.sort === 'received' && r.included.some((e,i)=>i && e.at < r.included[i-1].at))
        notes.push(t('An event arrived late. Sort by event time to see the order in which the actions took place.', '記録が遅れて届いたため、操作の順序が入れ替わっています。発生時刻順に並べ直して確認してください。'));
      if (!notes.length) notes.push(t('Compare 10:45 with 11:30. Which events arrived after payment? Omit the add-to-cart event and replay the same period.', '10:45と11:30の記録を比較し、決済後に届いたイベントを探してください。次に、カート追加の記録を除いて同じ時間帯を再生してみましょう。'));
      get('note').textContent = notes.join(' ');
      get('compare').innerHTML = `<div class="table-wrap"><table><thead><tr>
        <th>${t('Rule','ルール')}</th><th>${t('Included','採用')}</th><th>${t('Conflicts','競合')}</th><th>${t('First touch','初回接触')}</th></tr></thead>
        <tbody>${[...get('policy').options].map(option=>{
          const alt=run(option.value);
          return `<tr><th>${option.selected?'● ':''}${option.textContent}</th><td>${alt.included.length}</td><td>${alt.risky}</td><td>${alt.first || '—'}</td></tr>`;
        }).join('')}</tbody></table></div>`;
      get('table').innerHTML = `<table><thead><tr><th>#</th><th>${t('Action','操作')}</th><th>${t('Event','発生')}</th>
        <th>${t('Received','到着')}</th><th>${t('Observed IDs','記録ID')}</th><th>${t('Status','判定')}</th><th>${t('Join path','照合経路')}</th></tr></thead>
        <tbody>${r.rows.map(row=>`<tr><td>${row.id}</td><th>${t(...sources[row.source])} · ${t(...actions[row.kind])} ${row.channel}</th>
          <td>${time(row.at)}</td><td>${time(row.received)}</td><td class="mono">${[row.member,...row.tokens].filter(Boolean).join(' ')}</td>
          <td style="color:${color(row)}">${t(...text[row.verdict])}</td>
          <td class="mono">${row.path.join(' → ') || '—'}</td></tr>`).join('') ||
          `<tr><td colspan="7">${t('No records received yet.','未受信です。')}</td></tr>`}</tbody></table>`;
      get('count').textContent = t(`${r.pending} events pending · ${r.retries} duplicates removed`,`未到着 ${r.pending}件 · 重複除外 ${r.retries}件`);
    }
    function pick(order) {
      s.order = shared.orderId = order.id;
      get('order').value = +order.id.slice(1);
      refresh();
    }
    get('order').onchange = e => pick(orders[Math.max(1,Math.min(orders.length,Math.round(+e.target.value))) - 1]);
    get('missing').onclick = () => { s.omit = !s.omit; refresh(); };
    function nextShared(start) {
      if (shared.graphFixture?.chance === 0 || shared.graphFixture?.reset === 100) return;
      for (let k=0; k<orders.length; k++) {
        const o = orders[(k + start) % orders.length];
        if (o.reason !== 'consent' && signals(o.person,rng,shared.graphFixture) === 2) return o;
      }
    }
    get('example').onclick = () => {
      const conflict = nextShared(+s.order.slice(1));
      if (!conflict) return;
      s.cutoff = 90;
      get('cutoff').value = 90;
      pick(conflict);
    };
    get('example').disabled = !nextShared(0);
    for (const key of ['policy','sort']) get(key).onchange = e => { s[key] = e.target.value; refresh(); };
    function replay(at) {
      s.cutoff = +at;
      get('cutoff').value = s.cutoff;
      refresh();
    }
    root.querySelectorAll('[data-moment]').forEach(b=> b.onclick = () => replay(b.dataset.moment));
    get('cutoff').oninput = e => replay(e.target.value);
    for (const key of ['identity','processing']) get(key).onclick = () => { shared.orderId = s.order; ctx.go(key); };
    refresh();
  }
  Advanced.register('journey',{model:{signals, history, reconstruct}, render});
})();
