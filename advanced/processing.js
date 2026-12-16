// Kinu Market · an independent, in-memory event processor for teaching.
// Read immutable orders, expand into events, replay in event-time order.
(() => {
  'use strict';

  const channels = ['Search','Display','Social','Email'];
  const codes = ['se','di','so','em'];
  const defaults = {
    intake:'observed', key:'sent', identity:'device', timeout:30, expire:'session',
    mapping:'channel', segment:'all', attribution:'last'
  };

  function source(orders) {
    const valid = orders.filter(o => o.reason === 'ok');
    let reused = 0;
    const events = [];
    orders.forEach((o, index) => {
      const id = Number(o.id.slice(1));
      const cross = id % 3 === 1;
      const channel = channels.indexOf(o.channel);
      const first = (channel + 1 + id % 3) % 4;
      const time = (o.day-1)*1440 + 480 + index % 600;
      const sentId = o.reason==='duplicate' && valid.length ? valid[reused++%valid.length].id : o.id;
      const raw = {
        order:o.id, member:o.person, device:o.device, pending:o.reason==='consent',
        suite:'shop', currency:'JPY', action:'view', code:null,
        amount:0, purchaseID:null
      };
      events.push({...raw, time:time-8-(5+id*13%70), code:codes[first].toUpperCase()+'-'+(id%9),
        device:cross?(o.device==='Mobile'?'Desktop':'Mobile'):o.device});
      events.push({...raw, time:time-8, code:codes[channel]+'-'+(id%5)});
      events.push({...raw, time, amount:o.amount, purchaseID:sentId,
        action:o.reason==='tag'?'spa':'receipt',
        currency:o.reason==='currency'?'JYP':'JPY', suite:o.reason==='route'?'test':'shop'});
    });
    return events.sort((a,b) => a.time - b.time || a.order.localeCompare(b.order));
  }

  const classify = (code, mapping) => {
    if (mapping==='code') return code;
    const name = channels[codes.indexOf(code.split('-')[0])];
    return name || 'Unassigned';
  };

  // The earliest touch gets the residual yen on an indivisible split.
  function allocate(amount, tags, policy) {
    const eligible = !tags.length ? ['Unassigned'] :
      policy==='linear' ? tags : [policy==='first'?tags[0]:tags[tags.length-1]];
    const share = Math.floor(amount / eligible.length);
    const credit = {};
    eligible.forEach((key,i) => {
      credit[key] = (credit[key]||0) + share + Number(i < (amount%eligible.length));
    });
    return credit;
  }

  function replay(events, settings={}, traceId='') {
    const p = {...defaults,...settings};
    const visitors = new Map(), seen = new Set(), totals = {}, purchases = new Map();
    const steps = [], counts = Array(11).fill(0), trace = [];
    const member = events.find(e=>e.order===traceId)?.member;
    let sessions = 0, revenue = 0, orders = 0;
    for (const event of events) {
      let step = 0;
      const selected = event.order === traceId;
      const buying = !!event.purchaseID;
      const keep = (data, ok=true, before) => {
        if (ok) counts[step]++;
        if (selected && buying) steps.push({data, ok, before});
        step++;
        return ok;
      };
      keep(event);

      // Never admit unknown-consent rows, even during a repaired replay.
      const repair = p.intake === 'fixed';
      const stop = event.pending ? 'pending' : repair ? '' :
        event.action==='spa'?'tag':event.suite!=='shop'?'route':event.currency!=='JPY'?'currency':'';
      if (event.member===member) trace.push({order:event.order,
        minute:event.time, action:event.action, device:event.device, campaign:event.code, stop
      });
      if (!keep({status:stop||'ok', suite:repair?'shop':event.suite, currency:repair?'JPY':event.currency}, !stop)) continue;

      const code = event.code?.toLowerCase() || null;
      const purchaseID = !buying ? null : p.key==='ledger'?event.order:event.purchaseID;
      keep({event:buying?'purchase':'touch',eVar1:code,purchaseID},true,
        {action:event.action,code:event.code,purchaseID:event.purchaseID,ledger:event.order});

      const visitor = p.identity==='device' ? event.member+'-'+event.device : event.member;
      keep({visitor},true,{member:event.member,device:event.device,mode:p.identity});
      let v = visitors.get(visitor);
      if (!v) {
        v = {last:null, session:0, touches:[]};
        visitors.set(visitor,v);
      }
      const gap = v.last===null ? null : event.time-v.last;
      const start = gap===null || gap>Number(p.timeout);
      if (start) {sessions++;v.session++;}
      v.last = event.time;
      keep({session:v.session,gapMinutes:gap,newSession:start},true,{visitor,time:event.time,timeout:Number(p.timeout)});
      if (event.member===member) Object.assign(trace[trace.length-1],{visitor,session:v.session});
      if (p.expire==='hit'||(start&&p.expire==='session')) v.touches=[];
      if (code) v.touches.push(code);
      keep({eVar1:v.touches[v.touches.length-1]||null,touchHistory:[...v.touches]},true,
        {eVar1:code,expiry:p.expire,newSession:start});

      const duplicate = buying && p.key!=='off' && seen.has(purchaseID);
      if (buying) seen.add(purchaseID);
      if (!keep({purchaseID,duplicate},!duplicate,{purchaseID,method:p.key})) continue;
      const labels = v.touches.map(c=>classify(c,p.mapping));
      keep({touches:labels},true,{codes:[...v.touches],groupBy:p.mapping});
      const included = p.segment==='all'||event.device===p.segment;
      if (!keep({device:event.device,included},included,{segment:p.segment,device:event.device}) || !buying) continue;

      const shares = allocate(event.amount,labels,p.attribution);
      keep({attribution:p.attribution,credit:shares},true,{amount:event.amount,touches:labels});
      for (const [name,value] of Object.entries(shares)) totals[name]=(totals[name]||0)+value;
      purchases.set(event.order, shares);
      orders++;
      revenue += event.amount;
      keep({order:event.order,reported:event.amount},true,{credit:shares});
    }
    return {revenue,orders,visitors:visitors.size,sessions,totals,purchases,steps,counts,trace};
  }

  // Benchmark isolated partitions so visitor and order IDs cannot collide
  // across rounds. Each partition rebuilds state from the same 3,000 events.
  function loadRunner(payload, notify, schedule, clock) {
    const {events, settings, rounds} = payload;
    const start = clock();
    let done=0, revenue=0, orders=0, residual=0;
    function run() {
      const report = replay(events, settings);
      revenue += report.revenue;
      orders += report.orders;
      residual += Math.abs(report.revenue - Object.values(report.totals).reduce((a,b)=>a+b,0));
      done++;
      if (done % Math.max(1,Math.floor(rounds/10))===0 || done===rounds) {
        notify({done,rounds,revenue,orders,residual,events:done*events.length,ms:clock()-start});
      }
      if (done<rounds) schedule(run);
    }
    run();
  }

  function workerCode() {
    // Only static, local function definitions are included. Everything
    // mutable, including the settings, is passed separately by postMessage.
    return [
      "'use strict';",
      'const channels='+JSON.stringify(channels)+', codes='+JSON.stringify(codes)+', defaults='+JSON.stringify(defaults)+';',
      'const classify='+classify.toString()+';',
      allocate.toString(), replay.toString(), loadRunner.toString(),
      'self.onmessage = event => loadRunner(event.data, msg=>self.postMessage(msg), queueMicrotask, ()=>performance.now());'
    ].join('\n');
  }

  function render(root,ctx) {
    const {orders,metrics,t,fmt,esc,bar,shared,state:s}=ctx;
    const events=source(orders);
    const baseline=replay(events);
    const yen = n => (n<0?'−':'')+'¥'+fmt(Math.abs(n));
    s.p ??= {...defaults};
    s.id=orders.find(o=>o.id===shared.orderId)?.id || s.id || orders.find(o=>o.reason==='duplicate').id;
    s.step ??= 6;
    const stages = [
      ['Raw events','処理前のイベント','Two touches and one checkout per order, sorted by minute.','注文ごとに2件の接点と1件の購入を時刻順に処理します。'],
      ['Collection','収集','Check consent, completion trigger, destination and currency. Pending consent is always held.','同意の有無、発火条件、送信先、通貨を確認し、同意が不明な注文は常に保留します。'],
      ['Processing rules','処理ルール','Map the action to a purchase or touch, normalize campaign codes, and set the purchase key.','購入と接点を区別し、キャンペーンコードを正規化して購入キーを設定します。'],
      ['Visitor ID','訪問者の識別','Use a simulated device identifier or join devices on a known member ID.','架空の端末IDか、端末間で共通の会員IDを使います。'],
      ['Session','セッション','Start a new session after a gap strictly longer than the timeout.','前回のイベントからの経過時間が設定値を超えると、新しいセッションを開始します。'],
      ['eVar persistence','eVarの保持','Carry campaign values and their ordered touch history until expiry.','有効期限までキャンペーンの値と接点の履歴を順番に保持します。'],
      ['Deduplication','重複排除','Keep the first purchase for each key across the whole batch. Disabling this check admits retries.','処理対象のデータ全体で、同じ購入キーの最初の1件だけを集計します。無効にすると再送分も集計されます。'],
      ['Classification','分類','Map the two-letter campaign prefix to a channel, or keep the exact campaign code.','コードの先頭2文字でチャネルに分類するか、元のコードをそのまま使います。'],
      ['Segment','セグメント','Filter by device at the event level after building the visitor history.','訪問履歴を作成した後、イベントごとに端末の種類で絞り込みます。'],
      ['Attribution','売上配分','Credit each included purchase to its eligible touches. No touch means unassigned.','売上を対象の接点に配分します。接点がない場合は未割当とします。'],
      ['Report','集計','Sum the credits across all purchases. The allocated total must equal reported revenue.','すべての購入の配分額を合計し、レポートの売上と一致するか確認します。']
    ];
    const controls = [
      ['intake',t('Collection','収集'),[['observed',t('As recorded','記録どおり')],['fixed',t('Fix tag, route, currency','タグ・送信先・通貨を修正')]]],
      ['key',t('Purchase key','購入キー'),[['sent','purchaseID'],['ledger',t('Ledger ID','受注ID')],['off',t('No deduplication','重複排除なし')]]],
      ['identity',t('Visitor','識別単位'),[['device',t('Device','端末')],['member',t('Member','会員')]]],
      ['timeout',t('Timeout','タイムアウト'),[5,15,30,60].map(n=>[n,n+t(' min','分')])],
      ['expire',t('Expiry','有効期限'),[['session',t('Session','セッション')],['visitor',t('Visitor','訪問者')],['hit',t('Hit','ヒット')]]],
      ['mapping',t('Group by','分類'),[['channel',t('Channel','チャネル')],['code',t('Campaign code','キャンペーンコード')]]],
      ['segment',t('Segment','絞り込み'),[['all',t('All devices','全端末')],['Mobile',t('Mobile','モバイル')],['Desktop',t('Desktop','デスクトップ')]]],
      ['attribution',t('Attribution','売上配分'),[['last',t('Last touch','最終接触')],['first',t('First touch','初回接触')],['linear',t('Linear','均等配分')]]]
    ];
    const reasons = {
      tag:t('SPA trigger missing','SPAの発火漏れ'),pending:t('Pending consent','同意保留'),
      route:t('Wrong destination','送信先誤り'),currency:t('Invalid currency','通貨エラー')
    };
    root.innerHTML=`
      <style>
        .proc-prefs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:.8rem}
        .proc-prefs select{width:100%;min-width:0}
        .proc-view{display:grid;grid-template-columns:minmax(245px,2fr) minmax(0,3fr);gap:1.3rem;align-items:start}
        .proc-stages{display:grid;gap:5px}
        .proc-stages button{display:flex;gap:.6rem;text-align:left;align-items:center;min-height:40px;padding:.38rem .68rem}
        .proc-stages button span:last-child{margin-left:auto;font-variant-numeric:tabular-nums}
        .proc-stages button small{font-weight:400}
        .proc-stages button span:last-child{flex-shrink:0}
        .proc-report .bar-row{min-width:0}
        .proc-json{min-width:0;display:grid;gap:9px}
        .proc-stages button[aria-pressed=true] small{color:inherit}
        .proc-json pre{max-width:100%;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
        @media(max-width:690px){.proc-view{grid-template-columns:minmax(0,1fr)}.proc-stages{grid-template-columns:repeat(2,minmax(0,1fr))}.proc-stages button{font-size:.8rem;padding:.35rem;gap:.28rem}.proc-stages button small{display:none}}
      </style>
      <div class="stack">
        <section class="panel stack">
          <div class="row">
            <h2>${t('Replay the batch','一括再処理')}</h2>
            <button data-preset="0">${t('Original','当初の設定')}</button>
            <button data-preset="1">${t('Repair collection & keys','収集・購入キーを修正')}</button>
            <button data-preset="2">${t('Cross-device credit','端末を横断して配分')}</button>
          </div>
          <div data-metrics aria-live="polite"></div>
          <div class="controls proc-prefs">${controls.map(([key,label,options])=>`<label>${label}<select data-pref="${key}">${options.map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}</select></label>`).join('')}</div>
          <div class="proc-report" data-bars></div>
          <p data-check class="note"></p>
        </section>
        <section class="panel stack">
          <h2>${t('Inspect a purchase','購入イベントを追跡')}</h2>
          <div class="row">
            <select data-purchase aria-label="${t('Order ID','受注ID')}">${orders.map(o=>`<option>${esc(o.id)}</option>`).join('')}</select>
            <button data-lost>${t('Next omitted order','次の未集計注文')}</button>
            <button data-overlap>${t('Investigate the 5-minute exception','5分設定の例外を調査')}</button>
            <button data-history>${t('Open in Time Machine →','時点別レポートで開く →')}</button>
          </div>
          <div data-hits class="table-wrap" role="region" tabindex="0" aria-label="${t('Member event log','会員の履歴')}"></div>
          <p class="note" data-overlap-note hidden></p>
          <p class="muted small">${t('Choose a stage to see its input and output for this purchase. Stage counts cover the full batch. Only purchase events reach attribution.','処理を選ぶとこの購入の入出力が表示されます。各段階の件数は全体の通過数です。売上配分に進むのは購入イベントのみです。')}</p>
          <div class="proc-view">
            <div class="proc-stages">${stages.map(([a,b],i)=>`<button data-stage="${i}"><small>${String(i+1).padStart(2,'0')}</small><span>${t(a,b)}</span><span></span></button>`).join('')}</div>
            <div class="proc-json" data-json></div>
          </div>
          <details>
            <summary>${t('Rules and limitations','前提と制約')}</summary>
            <p>${t('This independent batch model adds two synthetic campaign views before each purchase. A device ID combines a member ID with a device class. Visits can overlap when a member has more than one order.','独自の一括処理モデルです。各購入前に架空のキャンペーンページ閲覧を2件追加。端末IDには会員IDと端末種別を使い、同じ会員の複数注文で接触履歴が重なる場合があります。')}</p>
            <p>${t('The eVar retains the last campaign. First-touch and linear attribution use the same history of touchpoints until the eVar expires. Linear attribution counts repeated touches separately and distributes leftover yen one at a time, starting with the earliest touch.','eVarは直近のキャンペーンを保持します。初回接触と均等配分では、同じ有効期間内の接点を使います。均等配分では同じチャネルへの複数の接触も個別に数え、割り切れずに残った金額は古い接点から順に1円ずつ配分します。')}</p>
            <p>${t('A repaired run models future behavior, with no backfill or live data collection. This teaching pipeline simplifies Adobe Analytics processing and does not reproduce its internal implementation.','修正は今後の処理を想定した試算です。実データの収集や過去データの書き換えは行いません。Adobe Analyticsの処理を簡略化した学習モデルです。')}</p>
          </details>
        </section>
        <section class="panel stack">
          <h2>${t('Run a local load test','処理性能を実測')}</h2>
          <p class="muted small">${t('Repeat this batch in isolated partitions with the current settings. Each partition starts with empty visitor and purchase histories. Timing includes scheduling and excludes worker startup and transfer.',
            '現在の設定で同じデータを繰り返し処理します。処理を始めるたびに訪問履歴と購入履歴をリセットします。実測時間には処理の待機時間を含め、ワーカーの起動やデータ転送は除きます。')}</p>
          <div class="row">
            <select data-rounds aria-label="${t('Number of events','イベント数')}">
              ${[10,50,100].map(n=>`<option value="${n}">${fmt(n*events.length)}${t(' events','件')} · ${n} × ${fmt(events.length)}</option>`).join('')}
            </select>
            <button class="primary" data-run>${t('Run benchmark','計測開始')}</button>
            <button data-stop disabled>${t('Stop','停止')}</button>
          </div>
          <progress data-progress aria-label="${t('Progress','進捗')}" style="width:100%" value="0" max="100"></progress>
          <div data-bench role="status"></div>
        </section>
      </div>`;
    const el = q=>root.querySelector(q);
    let result;
    let worker, workerURL, timer, generation=0;
    const runButton=el('[data-run]'), stopButton=el('[data-stop]'), rounds=el('[data-rounds]');
    const progress=el('[data-progress]'), performanceBox=el('[data-bench]');
    function releaseWorker() {
      if (worker) worker.terminate();
      if (workerURL) URL.revokeObjectURL(workerURL);
      worker = workerURL = null;
    }
    function cancel() {
      generation++;
      releaseWorker();
      clearTimeout(timer);
      runButton.disabled=rounds.disabled=false;
      stopButton.disabled=true;
    }
    stopButton.onclick=()=>{
      cancel();
      performanceBox.textContent=t('Stopped.','停止しました。');
    };
    runButton.onclick=()=>{
      cancel();
      const ticket=generation;
      runButton.disabled=rounds.disabled=true;
      stopButton.disabled=false;
      progress.value=0;
      performanceBox.textContent=t('Running…','計測中…');
      const data={events,settings:{...s.p},rounds:Number(rounds.value)};
      let mode='Web Worker';
      const receive = report => {
        if (ticket!==generation) return;
        progress.value=100*report.done/report.rounds;
        if (report.done!==report.rounds) return;
        const ok=report.orders===result.orders*data.rounds && report.revenue===result.revenue*data.rounds && report.residual===0;
        performanceBox.innerHTML=metrics([
          [mode,fmt(report.ms,1)+' ms',fmt(report.events)+t(' events','件')],
          [t('Events per second','毎秒の処理件数'),report.ms>0?fmt(report.events*1000/report.ms):'—'],
          [t('Output check','出力の照合'),ok?t('Passed','一致'):t('Mismatch','不一致'),t('Purchases, revenue & allocations','件数・売上・配分額')]
        ]);
        cancel();
      };
      function fallback() {
        if (ticket!==generation) return;
        releaseWorker();
        mode=t('Main thread','メインスレッド');
        const schedule=fn=>{timer=setTimeout(()=>{if (ticket===generation) fn();},0);};
        schedule(()=>loadRunner(data,receive,schedule,()=>performance.now()));
      }
      try {
        workerURL=URL.createObjectURL(new Blob([workerCode()],{type:'text/javascript'}));
        worker=new Worker(workerURL);
        worker.onmessage=e=>receive(e.data);
        worker.onerror=e=>{e.preventDefault();fallback();};
        worker.postMessage(data);
      } catch { fallback(); }
    };
    function inspect() {
      root.querySelectorAll('[data-stage]').forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(s.step===i));
        button.lastElementChild.textContent=fmt(result.counts[i]);
      });
      const [a,b,c,d]=stages[s.step];
      const output=result.steps[s.step];
      const input=output?.before||result.steps[s.step-1]?.data;
      const code = data => `<pre>${esc(JSON.stringify(data,null,2))}</pre>`;
      const cause = output?.data.status;
      const status = !output ? t('Not reached','未到達') : output.ok ? t('Passed','通過') :
        reasons[cause]|| (output.data.duplicate?t('Duplicate','重複'):t('Outside segment','対象外'));
      el('[data-json]').innerHTML=`<h3>${t(a,b)} · ${status}</h3>
        <p class="small">${t(c,d)}</p>${output?
          (input?`<p class="kicker">${t('Before','処理前')}</p>${code(input)}`:'')+
          `<p class="kicker">${t('After','処理後')}</p>${code(output.data)}`:
          `<p class="note">${t('Stopped at','停止箇所')} ${t(...stages[result.steps.length-1])}</p>`}`;
    }
    function update() {
      cancel();
      performanceBox.textContent='';
      progress.value=0;
      el('[data-purchase]').value=s.id;
      root.querySelectorAll('[data-pref]').forEach(node=>{node.value=s.p[node.dataset.pref];});
      result=replay(events,s.p,s.id);
      if (s.step>=result.steps.length) s.step=Math.max(0,result.steps.length-1);
      const delta=result.revenue-baseline.revenue;
      el('[data-metrics]').innerHTML = metrics([
        [t('Revenue','売上'),yen(result.revenue),(delta>0?'+':'')+yen(delta)+t(' vs original','（当初比）')],
        [t('Purchases','購入件数'),fmt(result.orders), t('Of 1,000 orders','全1,000件')],
        [t('Visitors','訪問者数'),fmt(result.visitors),t('Before segment','絞り込み前')],
        [t('Sessions','セッション数'),fmt(result.sessions),t('Before segment','絞り込み前')]
      ]);
      const totals=Object.entries(result.totals).sort((a,b)=>b[1]-a[1]);
      el('[data-bars]').innerHTML=totals.map(([k,v])=>bar(k==='Unassigned'?t(k,'未割当'):k,v,totals[0][1],yen(v))).join('');
      const sum=totals.reduce((a,[,v])=>a+v,0);
      const lost=orders.filter(o=>!result.purchases.has(o.id));
      el('[data-lost]').disabled = !lost.length;
      el('[data-lost]').onclick = ()=>{
        const o=lost.find(o=>o.id>s.id)||lost[0];
        s.id=shared.orderId=o.id;
        s.step=10;
        update();
      };
      const missing = lost.reduce((n,o)=>n+o.amount,0);
      el('[data-check]').textContent=t(
        'Unreported '+yen(missing)+' · Allocation residual '+yen(result.revenue-sum)+'. Pending consent stays excluded in every replay.',
        '未集計 '+yen(missing)+' · 配分残差 '+yen(result.revenue-sum)+'。同意保留分はすべての再処理で除外します。');
      const clock = min => String(Math.floor(min/60)%24).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
      el('[data-hits]').innerHTML=`<table><thead><tr><th>ID</th><th>JST</th><th>${t('Action','操作')}</th><th>${t('Device','端末')}</th><th>${t('Campaign','コード')}</th><th>${t('Visitor / session','訪問者 / セッション')}</th></tr></thead>
        <tbody>${result.trace.map(r=>`<tr><td>${r.order===s.id?'<strong>'+esc(r.order)+'</strong>':esc(r.order)}</td><td>${clock(r.minute)}</td><td>${esc(r.action)}</td><td>${esc(r.device)}</td><td>${esc(r.campaign||'—')}</td><td>${r.stop?reasons[r.stop]:esc(r.visitor)+' / '+r.session}</td></tr>`).join('')}</tbody></table>`;
      const note=el('[data-overlap-note]');
      note.hidden=!(s.id==='K0491' && Number(s.p.timeout)===5);
      note.textContent=t(
        'K0491 closes eight minutes after its second touch. Why can Email still receive credit with a five-minute timeout? Check the time of the K0530 view. Both orders share a visitor.',
        'K0491は2回目の接触から8分後に成立します。タイムアウトを5分にしても、メールに売上が配分されるのはなぜでしょうか。訪問者が同じK0530の閲覧時刻を確認してください。');
      inspect();
    }
    root.querySelectorAll('[data-pref]').forEach(node=>{node.onchange=()=>{s.p[node.dataset.pref]=node.value;update();};});
    root.querySelectorAll('[data-preset]').forEach((node,i)=>{node.onclick=()=>{
      s.p={...defaults,...(i?{intake:'fixed',key:'ledger'}:{}),...(i===2?{identity:'member',timeout:60,attribution:'linear'}:{})};
      update();
    };});
    root.querySelectorAll('[data-stage]').forEach((node,i)=>{node.onclick=()=>{s.step=i;inspect();};});
    el('[data-purchase]').onchange = e=>{s.id=shared.orderId=e.target.value;s.step=10;update();};
    el('[data-overlap]').onclick = ()=>{
      s.p={...defaults,timeout:5};
      s.id=shared.orderId='K0491';
      s.step=5;
      update();
    };
    el('[data-history]').onclick = ()=>{shared.orderId=s.id;ctx.go('history');};
    update();
    return cancel;
  }
  Advanced.register('processing',{model:{source,replay,allocate,loadRunner,workerCode},render});
})();
