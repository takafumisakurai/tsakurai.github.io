// Kinu Market · synthetic incident. Read-only queries run over our own fixture.
(() => {
  'use strict';

  // Small SQL subset. Parsing consumes every token, never executing user input.
  // A query sees only the columns that we explicitly materialize for the lab.
  function query(sql, rows) {
    const check = ok => { if (!ok) throw new SyntaxError('Unsupported query'); };
    check(sql.length <= 1000 && rows.length);
    const keys = Object.keys(rows[0]);
    const tokens = sql.match(/'[A-Za-z0-9_ .:-]*'|[A-Za-z_]\w*|\d+(?:\.\d+)?|<>|!=|<=|>=|\S/g) || [];
    let cursor = 0;
    const peek = () => tokens[cursor]?.toLowerCase();
    const take = term => peek() === term && !!(++cursor);
    const need = term => check(take(term));
    const field = () => {
      const key = peek();
      check(keys.includes(key));
      cursor++;
      return key;
    };
    need('select');
    const cols = [];
    if (take('*')) keys.forEach(k => cols.push({key:k, title:k}));
    else do {
      let key, agg;
      if (['sum','count'].includes(peek())) {
        agg = peek();
        cursor++;
        need('(');
        if (agg === 'count') { need('*'); key = '*'; }
        else { key = field(); check(typeof rows[0][key] === 'number'); }
        need(')');
      } else key = field();
      let title = agg ? agg + '(' + key + ')' : key;
      if (take('as')) {
        title = peek();
        check(title && /^[a-z_]\w*$/.test(title));
        cursor++;
      }
      check(!cols.some(col => col.title === title));
      cols.push({key, agg, title});
    } while (take(','));
    need('from'); need('orders');
    let matches = rows;
    if (take('where')) do {
      const key = field();
      const op = tokens[cursor++];
      const value = tokens[cursor++];
      check(value && ['=','!=','<>','>','<','>=','<='].includes(op));
      const numeric = typeof rows[0][key] === 'number';
      check(numeric ? /^\d+(?:\.\d+)?$/.test(value) : /^'.*'$/.test(value));
      const rhs = numeric ? Number(value) : value.slice(1,-1);
      matches = matches.filter(row => {
        const lhs = row[key];
        switch (op) {
          case '=': return lhs === rhs;
          case '<>': case '!=': return lhs !== rhs;
          case '<': return lhs < rhs;
          case '>': return lhs > rhs;
          case '<=': return lhs <= rhs;
          case '>=': return lhs >= rhs;
        }
      });
    } while (take('and'));
    let group;
    if (take('group')) { need('by'); group = field(); }
    let sort = -1, direction = 1;
    if (take('order')) {
      need('by');
      sort = cols.findIndex(col => col.title === peek());
      check(sort >= 0);
      cursor++;
      if (take('desc')) direction = -1;
      else take('asc');
    }
    let limit = Infinity;
    if (take('limit')) { check(/^\d+$/.test(peek())); limit = Number(tokens[cursor++]); }
    take(';');
    check(cursor === tokens.length);
    let groups;
    if (group || cols.some(col => col.agg)) {
      check(cols.every(col => col.agg || col.key === group));
      const map = new Map();
      if (!group) map.set(null, matches);
      else for (const item of matches) {
        const id = item[group];
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(item);
      }
      groups = Array.from(map.values());
    } else groups = matches.map(item => [item]);
    const result = groups.map(batch => cols.map(({key,agg}) =>
      agg === 'count' ? batch.length : agg === 'sum' ?
        (batch.length ? batch.reduce((s,row) => s + row[key], 0) : null) : batch[0][key]));
    if (sort !== -1) result.sort((a,b) => direction *
      (a[sort] < b[sort] ? -1 : a[sort] > b[sort] ? 1 : 0));
    return {headers:cols.map(c => c.title), result:result.slice(0,limit)};
  }

  const defects = ['tag','duplicate','route','currency','late','filter'];
  const amount = (rows, key = 'amount') => rows.reduce((a,b) => a + b[key], 0);
  function evidence(orders) {
    const clean = orders.filter(o => o.reason === 'ok');
    let previous = 0;
    return orders.map(o => {
      const sent = !['tag','consent'].includes(o.reason);
      return {
        id:o.id, day:o.day, channel:o.channel, device:o.device, amount:o.amount, aa:o.aa, cja:o.cja,
        aa_gap:o.amount - o.aa, cja_gap:o.amount - o.cja,
        consent:o.reason === 'consent' ? 'pending' : 'yes',
        action:o.reason === 'tag' ? 'spa' : 'receipt',
        http:sent ? 200 : 0,
        purchase_id:!sent ? '-' : o.reason === 'duplicate' ? clean[previous++ % clean.length].id : o.id,
        suite:!sent ? '-' : o.reason === 'route' ? 'test' : 'shop',
        currency:!sent ? '-' : o.reason === 'currency' ? 'JYP' : 'JPY',
        feed:o.cjaReason === 'late' ? 'queued' : 'loaded',
        view:o.cjaReason === 'filter' ? 'exclude' : 'include'
      };
    });
  }

  // A redacted training transcript, not a request builder. The order feed and
  // the browser trace have distinct contracts and independent processing states.
  function transcript(row) {
    const purchaseID = row.purchase_id;
    return {
      receipt:{id:row.id, price:row.amount, status:'paid', currency:'JPY'},
      rule:{version:'2026.09.01', expected:'receipt', observed:row.action, consent:row.consent},
      entries:row.http ? [{
        request:{method:'POST', path:'/interact', xdm:{
          eventType:'commerce.purchases',
          commerce:{purchases:{value:1},order:{purchaseID,currencyCode:row.currency,priceTotal:row.amount}}
        }},
        response:{status:row.http},
        route:{suite:row.suite, duplicate_purchase:Number(purchaseID !== row.id)}
      }] : [],
      accounting:{dataset:'paid_orders', status:row.feed, rule:row.view}
    };
  }

  // Fixed cohort. A fresh projection for each replay, never a historical backfill.
  function replay(orders, fixes) {
    let aa = 0, cja = 0, pending = 0, overlap = 0;
    for (const o of orders) {
      if (o.reason === 'consent') pending += o.amount;
      else aa += fixes.includes(o.reason) ? o.amount : o.aa;
      cja += fixes.includes(o.cjaReason) ? o.amount : o.cja;
      if (!o.aa && !o.cja) overlap += o.amount;
    }
    const total = amount(orders);
    return {total, aa, cja, pending, overlap, aaGap:total - pending - aa, cjaGap:total - cja};
  }

  function grade(orders, state) {
    const before = replay(orders, []);
    const after = replay(orders, state.fixes);
    const correct = state.causes.filter(k => defects.includes(k)).length;
    const errors = state.causes.length - correct;
    const verified = state.tested && !state.fixes.includes('refresh');
    const parts = [
      Math.max(0, 5 * (correct - errors)),
      (state.trace === 'pair' ? 10 : 0) + (state.proof === 'status' ? 10 : 0),
      [before.aaGap, before.cjaGap, before.overlap].filter((n,i) =>
        state.gaps[i].trim() && Number(state.gaps[i]) === n).length * 5,
      verified ? (after.aaGap === 0 ? 6 : 0) + (after.cjaGap === 0 ? 6 : 0) +
        (state.check === 'unique' ? 3 : 0) : 0,
      state.customer === 'scope' ? 10 : 0, state.executive === 'ledger' ? 10 : 0
    ];
    return {parts, total:parts.reduce((a,b) => a+b, 0)};
  }

  const templates = [
    'SELECT SUM(amount) AS ledger, SUM(aa) AS aa, SUM(cja) AS cja FROM orders',
    'SELECT consent, COUNT(*) AS n, SUM(aa_gap) AS gap FROM orders WHERE http = 0 GROUP BY consent',
    'SELECT purchase_id, COUNT(*) AS n FROM orders WHERE http = 200 GROUP BY purchase_id ORDER BY n DESC LIMIT 8',
    'SELECT suite, SUM(aa_gap) AS gap FROM orders WHERE http = 200 GROUP BY suite',
    "SELECT currency, SUM(aa_gap) AS gap FROM orders WHERE suite = 'shop' GROUP BY currency",
    'SELECT feed, SUM(cja_gap) AS gap FROM orders WHERE cja_gap > 0 GROUP BY feed',
    'SELECT SUM(amount) AS shared FROM orders WHERE aa_gap > 0 AND cja_gap > 0'
  ];

  function initial() {
    return {
      step:0, filter:'aa', index:0, sql:templates[0], executed:templates[0], page:0,
      causes:[], fixes:[], tested:false, trace:'', proof:'', check:'',
      gaps:['','',''], customer:'', executive:'', graded:false
    };
  }

  function render(root, {t, fmt, esc, orders, state:s, metrics, bar, shared}) {
    if (s.step === undefined) Object.assign(s, initial());
    const original = replay(orders, []);
    const rows = evidence(orders);
    if (shared.orderId && shared.orderId !== s.currentId) {
      const id = rows.findIndex(r=>r.id === shared.orderId);
      if (id >= 0) { s.index=id; s.filter='all'; s.step=0; }
    }
    const yen = n => '¥' + fmt(n);
    const $ = q => root.querySelector(q);
    const on = (q, fn) => $(q).addEventListener('click', fn);
    const options = (items,value) => items.map(([id,label]) =>
      `<option value="${esc(String(id))}" ${String(id) === String(value) ? 'selected' : ''}>${esc(label)}</option>`).join('');
    const table = (headers, data) =>
      `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${data.map(row=>`<tr>${row.map(v=>`<td>${esc(String(v ?? 'NULL'))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const issueLabels = {
      tag:t('Tag missed the SPA checkout event','SPAで購入が完了してもタグが発火しない'),
      timeout:t('Session timeout reduced total sales','セッションの短縮で売上総額が減少'),
      duplicate:t('Reused purchase IDs','購入IDの使い回し'),
      route:t('Wrong Analytics destination','Analyticsの転送先に誤り'),
      late:t('Delayed order import','注文の取り込みが遅延'),
      stock:t('Payment failures in the store','店舗側で決済に失敗'),
      filter:t('Order rows excluded by a view','データビューの条件で注文を除外'),
      currency:t('Invalid currency rejected by the adapter','不正な通貨コードが原因で連携時に除外')
    };
    const steps = [
      t('Inspect','注文調査'), t('Query','SQLで検証'),
      t('Replay','修正テスト'), t('Brief','報告と採点')
    ];
    const select = (key,label,items) =>
      `<label class="ic-field">${label}<select data-question="${key}">${options([['',t('Select…','選択してください')],...items],s[key])}</select></label>`;
    const choices = (key,labels) => `<div class="grid2">${Object.entries(labels).map(([id,label]) =>
      `<label class="ic-check"><input type="checkbox" data-choice="${key}" value="${id}" ${s[key].includes(id)?'checked':''}><span>${label}</span></label>`).join('')}</div>`;
    root.innerHTML = `
      <style>
        .ic-case .ic-check{display:flex;align-items:baseline;gap:.65rem;font-weight:500}
        .ic-case .ic-check input{flex:none;width:1em;height:1em;accent-color:var(--accent)}
        .ic-case .ic-field{display:grid;gap:.45rem;min-width:0}
        .ic-case .ic-field select{max-width:100%;width:100%;min-width:0;white-space:normal;text-overflow:ellipsis}
        .ic-case .ic-field textarea{min-height:5.6em;width:100%;font:inherit}
        .ic-case .ic-field.mono textarea{font-family:ui-monospace,monospace}
        .ic-case .ic-grid{display:grid;grid-template-columns:repeat(50,1fr);gap:2px;margin:.7rem 0}
        .ic-case .ic-grid i{height:7px;background:var(--line)}
        .ic-case .ic-grid .aa{background:var(--accent)}
        .ic-case .ic-grid .cja{background:var(--amber)}
        .ic-case .ic-grid .both{background:var(--red)}
        .ic-case .ic-grid .picked{outline:2px solid var(--ink);outline-offset:1px}
        .ic-case .ic-tabs button{flex:1 1 auto}
        .ic-case .ic-table table{min-width:0;width:100%}
        .ic-case .ic-table th,.ic-case .ic-table td{white-space:normal;overflow-wrap:anywhere}
        .ic-case .ic-table th:first-child,.ic-case .ic-table td:first-child{width:37%}
        .ic-case .ic-grid-box{padding-top:.2rem}
        .ic-case [data-body] > .panel{min-width:0}
        .ic-case .grid2 > *{min-width:0}
      </style>
      <div class="ic-case stack">
        <p>${t('Kinu Market switched to Web SDK on September 1. At month-end, the finance team found that two reports disagreed with the order ledger. With three hours left before the executive meeting, which figures can you rely on?', 'Kinu Marketは9月1日にWeb SDKへ移行しました。月末の締め作業で、2つのレポートの売上が受注台帳と一致しないことが分かりました。経営会議まであと3時間です。どの数字を使うべきでしょうか。')}</p>
        ${metrics([
          [t('Order ledger','受注台帳'),yen(original.total),t('1,000 paid orders','決済済み1,000件')],
          ['Adobe Analytics',yen(original.aa),'−23.7%'],
          ['CJA',yen(original.cja),'−8.2%']
        ])}
        <div class="row ic-tabs">${steps.map((label,i)=>`<button data-step="${i}">0${i+1} · ${label}</button>`).join('')}</div>
        <div class="stack" data-body></div>
        <div class="row" data-nav></div>
      </div>`;
    const body = $('[data-body]');
    function step(n, focus = false) {
      s.step = n;
      root.querySelectorAll('[data-step]').forEach(el => el.setAttribute('aria-pressed',Number(el.dataset.step) === n));
      [inspect, investigate, trial, brief][n]();
      $('[data-nav]').innerHTML = (n ? `<button data-prev>← ${steps[n-1]}</button>` : '') +
        (n<3 ? `<button class="primary" data-next>${steps[n+1]} →</button>` : '');
      if (n) on('[data-prev]', () => step(n-1,true));
      if (n<3) on('[data-next]', () => step(n+1,true));
      if (focus) $('[data-step="'+n+'"]').focus();
    }
    root.querySelectorAll('[data-step]').forEach(el => el.addEventListener('click',()=>step(+el.dataset.step)));

    function jump(id) {
      const index = rows.findIndex(r=>r.id===id);
      if (index<0) return;
      s.filter='all';
      s.index=index;
      step(0,true);
    }

    function inspect() {
      const filters = [
        ['aa',t('AA gap','AA差額あり'),r=>r.aa_gap],
        ['cja',t('CJA gap','CJA差額あり'),r=>r.cja_gap],
        ['both',t('Both gaps','両方に差額あり'),r=>r.cja_gap && r.aa_gap],
        ['unsent',t('No request','未送信'),r=>!r.http],
        ['all',t('All','すべて'),()=>true]
      ].map(([key,label,test]) => [key,label,rows.filter(test)]);
      const subset = filters.find(([key]) => key === s.filter)[2];
      const row = subset[s.index] || subset[0];
      shared.orderId=s.currentId=row.id;
      const paired = row.http && rows.find(r=>r.id!==row.id && r.purchase_id===row.purchase_id);
      const status = r => !r.aa && !r.cja ? 'both' : !r.aa ? 'aa' : !r.cja ? 'cja' : '';
      body.innerHTML = `
        <div class="panel stack">
          <h2>${t('Follow one order','注文IDを追跡する')}</h2>
          <div class="controls">
            <label>${t('Show','抽出条件')}<select data-filter>${options(filters.filter(x=>x[2].length).map(([k,l,a])=>[k,l+' · '+fmt(a.length)]),s.filter)}</select></label>
            <label>${t('Order','注文')}<select data-order>${options(subset.map((r,i)=>[i,r.id]),s.index)}</select></label>
            <button data-skip>${t('Next order →','次の注文 →')}</button>
          </div>
          <div class="grid2">
            <div class="ic-grid-box">
              <div class="kicker">${t('Ledger · 1 tile per order','台帳順 · 1マス1注文')}</div>
              <div class="ic-grid" aria-hidden="true">${rows.map(r=>`<i class="${status(r)}${r === row ? ' picked':''}"></i>`).join('')}</div>
              <div class="row small">
                ${[['aa',t('AA only','AAのみ'),'accent'],['cja',t('CJA only','CJAのみ'),'amber'],['both',t('Both','両方'),'red'],['',t('Match','一致'),'muted']].map(([k,l,c]) =>
                  `<span><b style="color:var(--${c})">■</b> ${l} ${rows.filter(r=>status(r)===k).length}</span>`).join('')}
              </div>
              <p class="muted small">${t('Colors mark missing revenue. A border marks the current order.','色付きは売上に差がある注文、枠線は選択中の注文です。')}</p>
              ${paired?`<button data-partner>${t('Same purchase key','同じ送信キーの注文')} · ${paired.id} →</button>`:''}
            </div>
            <div class="ic-table" aria-live="polite">
              ${table([row.id, '2026-09-' + String(row.day).padStart(2,'0')+' · JST'],[
                [t('Receipt','決済'), yen(row.amount)+' · '+row.device],
                ['Tags', row.action+' / consent = '+row.consent],
                ['Network', row.http ? 'POST /interact · HTTP 200' : t('No request','送信なし')],
                ['Web SDK',row.http ? 'purchaseID = '+row.purchase_id+' · '+row.currency : '—'],
                ['Datastream',row.suite],
                ['Analytics',yen(row.aa)],
                ['AEP / CJA',row.feed+' / '+row.view+' · '+yen(row.cja)]
              ])}
            </div>
          </div>
          <details>
            <summary>${row.id} · ${t('Inspect the event trace and XDM','イベントの記録とXDMを確認する')}</summary>
            <p class="muted small">${t('Synthetic excerpts from the receipt, browser capture, routing log and independent accounting feed. An empty entries list means no request.','架空の注文記録、ブラウザの通信記録、転送ログ、会計データからの抜粋です。entriesが空ならリクエストは送信されていません。')}</p>
            <pre>${esc(JSON.stringify(transcript(row),null,2))}</pre>
          </details>
          <details>
            <summary>${t('Release notes and data contracts','リリース履歴とデータの仕様')}</summary>
            <p>${t('Sep 1 · The new Tags rule fires when the confirmation page loads. The analytics adapter requires a unique key for each order, the shop report suite and JPY as the currency. It skips orders without confirmed consent. Keep this check in place. An HTTP 200 response confirms only that the request succeeded.','9月1日 · 新しいタグは購入完了画面の読み込み時に発火します。集計用アダプターには注文ごとに固有のキーが必要で、送信先はshop、通貨はJPYに限られます。同意を確認できない注文は引き続き送信しません。HTTP 200で確認できるのは通信の成功までです。')}</p>
            <p>${t('Sep 30 · CJA receives approved accounting data through AEP, independently of Analytics. The data contract requires every paid order to appear by month-end. Check the import queue and the data view filter separately. This exercise simplifies how the products work.','9月30日 · CJAでは、Analyticsとは別に、AEP経由で承認済みの会計データを取り込みます。仕様では、月末までに決済済みの全注文を集計します。取り込み待ちのデータとデータビューの除外条件を別々に確認してください。この演習では製品の動作を簡略化しています。')}</p>
          </details>
        </div>`;
      $('[data-filter]').onchange = e => { s.filter=e.target.value; s.index=0; inspect(); $('[data-filter]').focus(); };
      $('[data-order]').onchange = e => { s.index=+e.target.value; inspect(); $('[data-order]').focus(); };
      if (paired) on('[data-partner]',()=>jump(paired.id));
      on('[data-skip]',()=>{s.index=(s.index+1)%subset.length; inspect(); $('[data-skip]').focus();});
    }

    function investigate() {
      const names = [
        t('Totals','合計'),t('Consent','同意'),t('Repeated keys','重複キー'),t('Routing','転送先'),
        t('Currency','通貨'),t('CJA queue','CJAの遅延'),t('Overlap','重複範囲')
      ];
      body.innerHTML = `
        <div class="panel stack">
          <h2>${t('Query the original snapshot','当初の記録をSQLで集計')}</h2>
          <div class="row">${names.map((name,i)=>`<button data-template="${i}">${name}</button>`).join('')}</div>
          <label class="ic-field mono">SQL<textarea maxlength="1000" spellcheck="false" data-sql></textarea></label>
          <div class="row">
            <button class="primary" data-run>${t('Run query','実行')}</button>
            <span class="muted small">${t('Read-only SQL subset · local to this tab','読み取り専用のSQLに一部対応 · ブラウザ内で処理')}</span>
          </div>
          <details><summary>${t('Schema and supported syntax','列名と対応構文')}</summary>
            <p class="mono">orders (${Object.keys(rows[0]).join(', ')})</p>
            <p>${t('Use SELECT with fields, *, COUNT(*) or SUM(number) and optional AS aliases. WHERE supports comparisons with a number or single-quoted text, combined with AND. Group by one field. Sort by one output column or alias. HTTP 0 means no request. Gaps are ledger minus report in yen.','SELECTで列名、*、COUNT(*)、SUM(数値列)、ASで別名を指定できます。WHEREで数値またはシングルクォート付きの文字列と比較し、ANDで結合します。GROUP BYは1列、ORDER BYは出力列名または別名を1つ指定します。HTTP 0は送信なし、差額は台帳から各レポートの金額を引いた円単位の値です。')}</p>
            <pre>SELECT id, device, action, aa_gap FROM orders
WHERE consent = 'yes' AND http = 0
ORDER BY aa_gap DESC LIMIT 10</pre>
          </details>
          <div data-result class="stack" aria-live="polite"></div>
        </div>
        <div class="panel stack">
          <h2>${t('Quantify the gaps in yen','差額を円単位で算出する')}</h2>
          <p class="muted">${t('Use the initial snapshot. Exclude pending consent only from the first answer.','当初の集計を使用します。1問目だけ同意未確定分を除いてください。')}</p>
          <div class="grid3">${[
            t('AA · eligible shortfall','AAの差額（同意済みのみ）'),
            t('CJA · total shortfall','CJAの差額（全体）'),
            t('Missing in both reports','どちらにも載らない売上')
          ].map((label,i)=>`<label class="ic-field">${label}
            <input inputmode="numeric" maxlength="12" data-gap="${i}" value="${esc(s.gaps[i])}" placeholder="¥"></label>`).join('')}</div>
        </div>`;
      $('[data-sql]').value = s.sql;
      $('[data-sql]').oninput = e => {
        s.sql = e.target.value;
        $('[data-result]').textContent=t('Run the edited query for new results.','編集したクエリを実行してください。');
      };
      const show = () => {
        const out = $('[data-result]');
        if (s.executed !== s.sql) { out.textContent=t('Run the edited query for new results.','編集したクエリを実行してください。'); return; }
        let data;
        try { data=query(s.executed,rows); }
        catch {
          out.textContent = t('Check the schema and syntax above. Only SELECT from orders is supported.','上の列名・構文を確認してください。ordersのSELECTだけに対応しています。');
          return;
        }
        const start = 10*s.page, count=data.result.length;
        out.innerHTML = `<div class="row"><b>${count ? fmt(start+1)+'–'+fmt(Math.min(start+10,count))+' / ':''}${fmt(count)} ${t('rows','行')}</b>
          ${count > 10 ? `<button data-back ${start?'':'disabled'}>${t('Previous','前へ')}</button>
          <button data-more ${start+10<count?'':'disabled'}>${t('Next','次へ')}</button>`:''}</div>` +
          table(data.headers, data.result.slice(start,start+10));
        for (const cell of out.querySelectorAll('td')) {
          const id=cell.textContent;
          if (!/^K\d{4}$/.test(id)) continue;
          const button=cell.ownerDocument.createElement('button');
          button.textContent=id+' ↗';
          button.setAttribute('aria-label',t('Inspect order ','注文を確認 ')+id);
          button.onclick=()=>jump(id);
          cell.replaceChildren(button);
        }
        if (count>10) {
          on('[data-back]',()=>{s.page--;show();});
          on('[data-more]',()=>{s.page++;show();});
        }
      };
      function run() { s.executed=s.sql; s.page=0; show(); }
      root.querySelectorAll('[data-template]').forEach(el=>el.onclick=()=>{
        $('[data-sql]').value=s.sql=templates[+el.dataset.template];
        run();
      });
      on('[data-run]',run);
      root.querySelectorAll('[data-gap]').forEach(el=>el.oninput=()=>{
        s.gaps[+el.dataset.gap]=el.value.normalize('NFKC').replace(/[,¥\s]/g,''); s.graded=false;
      });
      show();
    }

    function bind() {
      root.querySelectorAll('[data-question]').forEach(el=>el.onchange=()=>{
        s[el.dataset.question]=el.value; s.graded=false;
        if ($('[data-grade]')) $('[data-grade]').replaceChildren();
      });
      root.querySelectorAll('[data-choice]').forEach(el=>el.onchange=()=>{
        const key = el.dataset.choice;
        s[key] = el.checked ? [...s[key],el.value] : s[key].filter(v=>v!==el.value);
        if (key === 'fixes') {
          s.tested=false;
          $('[data-replay]').textContent=t('Run the test again to check your edits.','変更後のテストを実行してください。');
        }
        s.graded=false;
      });
    }

    function trial() {
      body.innerHTML = `
        <div class="panel stack">
          <h2>${t('Which defects did you find?','原因を特定する')}</h2>
          <p class="muted">${t('Select every defect supported by the evidence. Each incorrect selection costs five points. The system should withhold orders while consent is pending.','調査で裏付けが取れた不具合をすべて選んでください。誤った選択は1件につき5点減点します。同意を確認できるまで送信を保留するのは正常な動作です。')}</p>
          ${choices('causes',issueLabels)}
          ${select('trace',t('How do you verify a purchase ID collision?','購入IDの重複をどう検証しますか？'),[
            ['count',t('Compare total requests and orders','リクエスト数と注文総数を比較')],
            ['pair',t('Match one sent purchase key to two distinct receipts','同じ送信キーに紐づく異なる2件の注文を特定')],
            ['device',t('Check the device split','端末構成を確認')]
          ])}
          ${select('proof',t('Which check separates CJA delays from exclusions?','CJAの遅延と除外を区別するには？'),[
            ['status',t('Check feed and view for each missing order','未計上の注文ごとにデータの取り込み状況とデータビューの条件を確認')],
            ['http',t('Count HTTP 200 responses','HTTP 200を集計')],
            ['share',t('Compare totals by channel','チャネル別の合計を比較')]
          ])}
        </div>
        <div class="panel stack">
          <h2>${t('Test a clean rerun','新規バッチで修正を検証')}</h2>
          <p>${t('Recompute from the same receipts. The consent guard stays on and historical reports stay untouched.','同じ注文から新たに集計します。同意条件を維持し、過去のレポートは変更しません。')}</p>
          ${choices('fixes',{
            tag:t('Listen for SPA completion','SPAの購入完了を検知'),
            route:t('Route to shop','shopに転送'),
            currency:t('Correct JYP to JPY','JYPをJPYに修正'),
            late:t('Process the import queue','未処理分を取り込み'),
            duplicate:t('Use the receipt ID as the key','注文IDを送信キーに採用'),
            filter:t('Include every paid order in the view','全決済を集計対象に変更'),
            refresh:t('Also count each page refresh as a sale','再読み込みも購入として加算')
          })}
          ${select('check',t('What regression test belongs in the release?','リリース時の回帰テストは？'),[
            ['transport',t('All requests return HTTP 200','全リクエストがHTTP 200')],
            ['sum',t('Compare the two totals only','2つの合計値だけを比較')],
            ['unique',t('One record per eligible receipt after refresh, none without consent in AA','再読み込み後も対象注文ごとに1件、AAでは未同意分の送信ゼロ')]
          ])}
          <div><button class="primary" data-test>${t('Replay 1,000 orders','1,000件を再集計')}</button></div>
          <div class="stack" data-replay aria-live="polite"></div>
        </div>`;
      bind();
      function verify() {
        s.tested = true;
        const r = replay(orders, s.fixes);
        const target = r.total - r.pending;
        $('[data-replay]').innerHTML = s.fixes.includes('refresh') ?
          `<p class="bad">${t('Replay stopped. Refreshing a test receipt produced two sales for one order.','テスト注文の再読み込みで1件の注文を2回計上したため、再集計を停止しました。')}</p>` :
          bar('AA',r.aa,target,yen(r.aa)+' / '+yen(target)) +
          bar('CJA',r.cja,r.total,yen(r.cja)+' / '+yen(r.total)) +
          `<p>${t('Still unexplained against eligible totals','対象売上との差額')} · AA ${yen(r.aaGap)} / CJA ${yen(r.cjaGap)}</p>
           <p class="muted small">${t('Excluded from AA until consent is confirmed','同意未確定のためAA対象外')} · ${yen(r.pending)}</p>`;
      }
      on('[data-test]',verify);
      if (s.tested) verify();
    }

    function brief() {
      body.innerHTML = `
        <div class="panel stack">
          <h2>${t('Brief the customer and CFO','顧客と経営層への報告')}</h2>
          <p>${t('Choose what the evidence supports. Select an answer for each audience, then score all four steps.','調査した事実に基づき、相手に応じて伝える内容を選択します。全4ステップをまとめて採点します。')}</p>
          ${select('customer',t('Customer update','顧客への説明'),[
            ['recovered',t('All historical orders are restored','過去のデータはすべて復旧した')],
            ['scope',t('Separate test results from live recovery and schedule a receipt audit','検証と本番復旧を区別し、注文照合の予定を伝える')],
            ['ignore',t('A successful request rules out any collection problem','通信成功をもって計測には問題がないと伝える')]
          ])}
          ${select('executive',t('CFO decision','経営判断'),[
            ['combine',t('Add both reporting gaps to estimate lost sales','2つの差額を合算して逸失売上とする')],
            ['cja',t('Book CJA revenue because the gap is smaller','差額が小さいCJAで売上を確定する')],
            ['ledger',t('Use the paid ledger and defer channel reallocations until reconciliation','決済台帳を採用し、照合までチャネル予算の再配分を保留')]
          ])}
          <div><button data-submit class="primary">${t('Score investigation','調査を採点する')}</button></div>
          <div data-grade class="stack" aria-live="polite"></div>
        </div>`;
      bind();
      function report() {
        s.graded=true;
        const score=grade(orders,s);
        const labels=[
          t('Causes','原因特定'),t('Evidence','技術的な証拠'),t('Impact','影響範囲'),
          t('Replay','修正と再発防止'),t('Customer','顧客説明'),t('CFO','経営判断')
        ];
        const caps=[30,20,15,15,10,10];
        const parts=['tag','duplicate','route','currency','consent','late','filter'].map(key=>{
          const isCJA=key==='late'||key==='filter';
          const subset=orders.filter(o=>(isCJA ? o.cjaReason : o.reason)===key);
          return [isCJA?'CJA':'AA',issueLabels[key]||t('Pending consent · retain guard','同意未確定 · 送信停止を維持'),fmt(subset.length),yen(amount(subset))];
        });
        const eligible = original.total - original.pending;
        const after = replay(orders,s.fixes);
        const tested=s.tested&&!s.fixes.includes('refresh');
        const result = tested ?
          t(`In our test, AA reported ${yen(after.aa)} and CJA reported ${yen(after.cja)}.`,
            `テストでAAは${yen(after.aa)}、CJAは${yen(after.cja)}となりました。`) :
          t('We have yet to complete a valid test run.','有効な再集計テストはまだ完了していません。');
        $('[data-grade]').innerHTML = `
          <h3>${score.total} / 100</h3>
          ${score.parts.map((v,i)=>bar(labels[i],v,caps[i],v+' / '+caps[i])).join('')}
          ${!tested?`<p class="bad">${t('Run a valid test on step 03 to earn replay points.','「修正と再発防止」の得点を得るには、ステップ03で修正後のテストを完了してください。')}</p>`:''}
          <details>
            <summary>${t('Review the solution and suggested messages','照合結果と報告文例を確認する')}</summary>
            ${table([t('Report','集計先'),t('Reason','要因'),t('Orders','件数'),t('Gap','差額')],parts)}
            <p>${t(`AA underreports sales by ${yen(original.aaGap)} for orders with confirmed consent. The overall shortfall in CJA is ${yen(original.cjaGap)}. Across all orders, ${yen(original.overlap)} in sales is missing from both reports. Compare receipt IDs to transmitted purchase IDs and inspect the feed and view separately.`,
              `AAでは同意を確認できた注文のうち${yen(original.aaGap)}が、CJAでは全注文のうち${yen(original.cjaGap)}が未計上です。全注文を対象にすると、両方のレポートから漏れた売上は${yen(original.overlap)}です。注文IDと送信した購入IDを突き合わせ、取り込み状況とビューの条件を個別に確認します。`)}</p>
            <p>${t('Verify one count per eligible receipt after refresh, with pending consent blocked in AA.','完了画面を再読み込みしても各注文が1回だけ計上され、同意を確認できない注文はAAに送信されないことを確かめます。')}</p>
            <h3>${t('Customer','顧客への連絡')}</h3>
            <p>${t(`We confirmed all 1,000 payments. Sales eligible for AA total ${yen(eligible)} after we exclude orders pending consent. `,`1,000件すべての決済を確認しました。同意を確認できた注文の売上は合計${yen(eligible)}です。`)}${result}
            ${t('These tests leave September reports unchanged. After deployment approval we will reconcile the first new batch by order ID and report the remaining gaps.','今回の検証で、9月のレポートの数値は変わりません。リリース承認後、初回の処理結果を注文IDで照合し、残る差額をご報告します。')}</p>
            <h3>${t('CFO','経営層への報告')}</h3>
            <p>${t(`Use the ledger total of ${yen(original.total)} for September sales. We found discrepancies in reporting but no evidence of lost orders. Hold off on changing channel budgets until we reconcile the campaign data.`,
            `9月の売上には受注台帳の${yen(original.total)}を採用してください。レポートの集計に差はありますが、注文自体が失われた形跡はありません。施策別の照合が終わるまで、チャネル別の予算変更は保留してください。`)}</p>
          </details>`;
      }
      on('[data-submit]',report);
      if(s.graded)report();
    }

    step(s.step);
  }

  Advanced.register('incident',{model:{query, evidence, transcript, replay, grade, templates, initial},render});
})();
