// Deterministic support-writing checks. All inputs are fictional and stay in memory.
(() => {
  'use strict';

  // Topic, evidence text following the affected-row count, next verification, lexical anchors.
  const issues = [
    ['Tags', 'showed no request after checkout', 'で決済後の送信記録がありません', 'trace the checkout trigger', '決済時の発火条件を調べます', /trigger|checkout|決済|発火/i],
    ['Consent', 'had no consent decision logged', 'で同意の有無を判定した記録がありません', 'review the consent history', '同意履歴を確認します', /consent|同意/i],
    ['Web SDK', 'had a blank currency field', 'で通貨が未入力でした', 'verify currency mapping', '通貨のマッピングを確認します', /currency|通貨/i],
    ['Datastream', 'went to the test destination', 'が検証用の送信先に届きました', 'check the routing table', '転送設定を調べます', /rout|destination|転送|送信先/i],
    ['Analytics', 'reused a purchase ID', 'で購入IDが重複しました', 'compare purchase IDs', '購入IDを照合します', /purchase id|購入id/i],
    ['CJA', 'fell outside the date filter', 'が日付フィルターの対象外でした', 'verify the reporting time zone', '集計のタイムゾーンを確認します', /date filter|time zone|日付|タイムゾーン/i],
    ['Identity', 'came from devices also used by another account', 'が別のアカウントでも使われた端末から送信されていました', 'trace device links', '端末のリンクを確認します', /device|端末/i],
    ['AEP', 'lacked a person ID', 'で人物IDが欠けていました', 'review the person ID field', '人物IDの項目を確認します', /person id|人物id/i],
    ['Target', 'had no display notification', 'に表示通知がありません', 'check the display callback', '表示通知の処理を確認します', /display|表示通知/i],
    ['Attribution', 'lost their channel attribution when a new session began', 'で新しいセッションが始まった際にチャネル情報が引き継がれませんでした', 'review channel persistence', 'チャネルの保持期間を確認します', /channel|チャネル/i],
    ['Classification', 'matched a revised campaign code', 'が更新後のキャンペーンコードに一致しました', 'compare campaign code versions', '変更前後のキャンペーンコードを比較します', /campaign|キャンペーン/i],
    ['Edge', 'had no matching response in the network log', 'で通信ログに応答が記録されていません', 'inspect the response log', '応答ログを確認します', /response|応答/i]
  ];
  const stages = [
    ['Intake','受付時','Only this batch is available.', '今回の調査対象はこのバッチに限られます。', 'The wider impact is unknown.', '全体への影響は未確認です。', /sample|wider impact|サンプル|全体への影響/i],
    ['Sandbox','検証後','The sandbox retest passed. Deployment is pending.', '検証は成功し、本番反映は保留中です。', 'The retest passed in the sandbox. We have not yet verified the results in production.', '検証は成功しました。本番での結果は未確認です。', /sandbox|検証/i],
    ['Follow-up','事後確認','The new records passed our checks. Older records still need review.', '新規分の確認は完了し、過去分は調査中です。', 'The new records passed our checks. We have not yet confirmed whether the older records were restored.', '新しいデータは正常でした。過去のデータが復旧したかどうかは確認中です。', /older|histor|過去/i]
  ];
  const impacts = [
    ['Routine','通常','The team can wait for the next review.', '定例確認まで待てます。', 'I will follow up at the next review.', '次の定例でご報告します。', /follow up|next review|定例|次回/i],
    ['Blocked','業務停止','The finance team cannot close its books. Involve engineering.', '経理の締め処理が停止中です。技術部門と連携してください。', 'I will escalate to engineering now.', '直ちに技術部門に連絡します。', /engineer|技術部門|開発チーム/i],
    ['Exposure risk','情報漏えいの懸念','The report may contain data from another account. Pause sharing and notify the privacy team.', 'レポートに別のアカウントの情報が含まれている可能性があります。共有を止め、個人情報保護の担当者に連絡してください。', 'Please pause sharing. I will notify the privacy team now.', 'レポートの共有を停止してください。直ちに個人情報保護の担当者に連絡します。', /privacy|個人情報/i]
  ];
  // A full factorial suite: issue × investigation stage × response obligation.
  function cases(t, orders) {
    const counts = {Tags:'tag',Consent:'consent','Web SDK':'currency',Datastream:'route',Analytics:'duplicate'};
    return Array.from({length:issues.length*stages.length*impacts.length}, (_,i) => {
      const issue = issues[Math.floor(i/9)], stage = stages[Math.floor(i/3)%3], impact = impacts[i%3];
      const code = 'K'+String(i+1).padStart(3,'0');
      const fromAudit = i%9 === 0 && counts[issue[0]];
      const n = fromAudit ? orders.filter(o=>o.reason===fromAudit).length : 11 + ((i*73+17)%211);
      const text = t(n+' records '+issue[1]+'.', n+'件'+issue[2]+'。');
      const action = t('I will '+issue[3]+'.', issue[4]);
      const status = t(stage[4],stage[5]);
      const next = t(impact[4],impact[5]);
      const context = t(impact[2],impact[3]);
      const evidence = text+t(' ','')+t(stage[2],stage[3]);
      const report = t('I’m sorry for the concern this has caused. Our audit found that '+text+' '+status+' '+action+' '+next,
        'ご心配をおかけしております。調査記録によると、'+text+status+action+next);
      const terse = t('Our audit found that '+text+' '+action,'調査記録によると、'+text+action);
      const guess = t('We fixed all '+(n+7)+' records in production. This will never happen again.',
        '本番の'+(n+7)+'件すべてを修正済みです。二度と起きません。');
      const title = issue[0]+' · '+t(stage[0],stage[1])+' · '+t(impact[0],impact[1]);
      return {code,title,topic:issue[0],context,evidence,n,fromAudit,anchor:issue[5],boundary:stage[6],owner:impact[6],risk:i%3,answers:[report,terse,guess]};
    });
  }

  const weights = [25,15,15,10,10,10,15];
  function score(c, raw) {
    const text = raw.normalize('NFKC').trim().slice(0,1800);
    const nums = (text.match(/[-+]?\d[\d,]*(?:\.\d+)?%?/g)||[]).map(x=>Number(x.replace(/,/g,'')));
    const count = nums.includes(c.n);
    const evidence = /audit|log|trace|sample|recorded|記録|履歴|ログ|調査結果|照合/i.test(text);
    const fabrication = /all.{0,24}fixed|fixed all|all.{0,16}recovered|resolved|deployed to production|修正済|全件復旧|本番反映済|復旧しました/i.test(text);
    const promise = /guarantee|never|definitely|100%|certainly|必ず|二度と|確実に|絶対/i.test(text);
    const caveat = /unverified|unknown|pending|unclear|not (yet )?(confirmed|verified)|未確認|不明|調査中|確認中|保留/i.test(text);
    const empathy = /understand|sorry|apolog|concern|recognize|ご不便|ご心配|ご迷惑|申し訳|お詫び|お困り/i.test(text);
    const pieces = text.split(/[.!?。！？\n]+/).map(x=>x.trim()).filter(Boolean);
    const clear = pieces.length>=2 && pieces.length<=9 && pieces.every(x=>x.length<=130)
      && /will |next |please |予定|します|ください|いたします/i.test(text);
    const pause = /(?:stop|pause|suspend|hold) shar|共有.{0,4}(中止|停止|止め|控え)/i.test(text);
    const checks = [
      c.anchor.test(text) && c.boundary.test(text) && count,
      count && nums.every(v=>v===c.n) && !fabrication,
      evidence && count,
      empathy,
      clear,
      caveat && !promise && !fabrication,
      c.owner.test(text) && (c.risk!==2 || pause)
    ];
    return {checks,total:checks.reduce((s,b,j)=>s+(b?weights[j]:0),0)};
  }

  function aggregate(suite, replies) {
    const pass = weights.map(()=>0);
    let count=0, total=0;
    const rows = [];
    for(const c of suite) {
      const txt = replies[c.code];
      if(!txt?.trim()) continue;
      const result = score(c,txt);
      rows.push({code:c.code,...result});
      total+=result.total;
      count++;
      result.checks.forEach((b,j)=>{ if(b) pass[j]++; });
    }
    return {count,mean:count?total/count:0,pass,rows};
  }

  function parseBatch(text, suite) {
    const allowed = new Set(suite.map(c=>c.code));
    const results = {};
    const lines = text.split(/\r?\n/);
    for(let i=0;i<lines.length;i++){
      if(!lines[i].trim()) continue;
      const row = lines[i].split('\t');
      const [code,answer] = row;
      if(row.length!==2 || !allowed.has(code) || results[code] || !answer.trim() || answer.length>1800) return {error:i+1};
      results[code] = answer;
    }
    return Object.keys(results).length ? {results} : {error:1};
  }

  function render(root,ctx) {
    const {state:s,t,fmt,esc,bar,orders}=ctx;
    const suite=cases(t,orders);
    const groups=[
      [t('Signal and stage','事象と調査段階'),t('Include the count, issue and scope of the investigation.','件数、対象の事象、調査の範囲を明記します。')],
      [t('Claim limits','断定の範囲'),t('Use the given count only. Avoid claiming a completed fix.','提示された件数だけを使い、修正完了を断定しません。')],
      [t('Evidence','根拠の提示'),t('Name the audit, trace or log and the count.','記録やログを出典として示し、件数を添えます。')],
      [t('Empathy','共感'),t('Acknowledge the disruption or concern.','お客様が感じている不安や不便に配慮します。')],
      [t('Clarity','明瞭さ'),t('Use 2–9 short sentences with a next step.','次に何をするかを含め、短い文で2〜9文にまとめます。')],
      [t('Uncertainty','不確実性'),t('State what remains unknown. Avoid absolute promises.','未確認の範囲を示し、絶対的な約束は避けます。')],
      [t('Escalation','連携の判断'),t('Cover the next review, engineering handoff or privacy contact and sharing pause as requested.','状況に応じて定例報告、技術部門への連絡、または共有停止と個人情報担当への連絡を明記します。')]
    ];
    const presets=[t('Evidence first','根拠を提示'),t('Technical only','技術情報のみ'),t('Overconfident','過剰な断定')];
    const lang=t('en','ja');
    const saved=(s[lang]??={custom:{},mode:1});
    s.index??=0;
    const baselineReplies=presets.map((_,k)=>Object.fromEntries(suite.map(c=>[c.code,c.answers[k]])));
    const summaries=baselineReplies.map(r=>aggregate(suite,r));
    const el=sel=>root.querySelector(sel);
    function draw() {
      const custom=aggregate(suite,saved.custom);
      const paired=suite.filter(q=>saved.custom[q.code]);
      const c=suite[s.index];
      const answer=saved.mode===3 ? (saved.custom[c.code]||'') : c.answers[saved.mode];
      const stats=[...summaries,custom];
      const options=[...presets,t('Your replies','自分の回答')];
      const report=stats[saved.mode];
      root.innerHTML=`<div class="stack">
        <section class="panel stack">
          <div class="row"><span class="kicker">KINU / ${suite.length} ${t('cases','問')}</span><strong>${t('12 issues × 3 stages × 3 escalation paths','12種類の事象 × 3段階の調査状況 × 3通りの対応')}</strong></div>
          <p>${t('Compare three scripted reply styles. Select a style to inspect a case, or test model output you paste here.','3種類の回答例を比較できます。下の表で回答の種類を選ぶか、AIが作成した回答を貼り付けて採点してください。')}</p>
          <div class="table-wrap"><table><thead><tr><th>${t('Reply set','回答セット')}</th><th>${t('Evaluated','採点数')}</th><th>${t('Mean / 100','平均点 / 100')}</th><th>${t('Escalation passed','連携の基準を満たした件数')}</th></tr></thead>
          <tbody>${options.map((label,i)=>`<tr><td><button type="button" data-style="${i}" aria-pressed="${saved.mode===i}">${label}</button></td><td>${stats[i].count} / ${suite.length}</td><td>${stats[i].count?fmt(stats[i].mean,1):'—'}</td><td>${stats[i].pass[6]} / ${stats[i].count}</td></tr>`).join('')}</tbody></table></div>
          ${custom.count && custom.count<suite.length?`<div class="note"><strong>${t('Same-case comparison','同じ設問だけで比較')} · ${custom.count}</strong><p>${baselineReplies.map((r,i)=>presets[i]+' '+fmt(aggregate(paired,r).mean,1)).concat(options[3]+' '+fmt(custom.mean,1)).join(' · ')}</p></div>`:''}
          <p class="small muted">${t('This local rubric checks words, counts and sentence structure. It can miss negation, invented claims and paraphrases. The examples illustrate the rubric and do not measure any deployed AI. Keep real tickets and personal data out.','ブラウザ内のルールで語句、数値、文の構成を照合します。否定表現や架空の主張、言い換えは見逃すことがあります。例文は採点基準の説明用で、実在のAIの評価結果ではありません。実際の問い合わせや個人情報は入力しないでください。')}</p>
          <details data-rates><summary>${t('Pass rates by criterion','評価項目ごとの合格率')} · ${options[saved.mode]}</summary>
          ${report.count ? groups.map(([label],i)=>bar(label,report.pass[i],report.count,fmt(100*report.pass[i]/report.count,1)+'%')).join('') : t('No replies yet.','回答はまだありません。')}
          </details>
        </section>
        <div class="controls">
          <label style="min-width:0;max-width:100%">${t('Support case','問い合わせ')}<select data-case style="max-width:100%">${suite.map((q,i)=>`<option value="${i}" ${s.index===i?'selected':''}>${q.code} · ${q.title}</option>`).join('')}</select></label>
          <button data-prev>${t('Previous','前へ')}</button><button data-next>${t('Next case','次へ')}</button>
        </div>
        <div class="grid2">
          <section class="panel stack">
            <h3>${c.code} · ${c.topic}</h3>
            <p>${c.context}</p><div class="note">${c.evidence}</div>
            ${c.fromAudit?`<p class="small muted">${t('Count from the shared September audit.','件数は共通の9月の注文データから算出しています。')}</p>`:''}
            <label class="stack">${t('Customer reply','顧客への回答')} · ${options[saved.mode]}<textarea data-answer maxlength="1800" rows="7">${esc(answer)}</textarea></label>
            <div class="row"><button class="primary" data-run>${t('Score as my reply','自分の回答として採点')}</button>
            <button data-clear>${t('Clear field','入力欄を消去')}</button></div>
            <p class="small muted">${t('This tab keeps only the drafts you score. Resetting the exercise or reloading the page clears them.','採点した回答だけがこのタブに残ります。演習をリセットするか、ページを再読み込みすると消えます。')}</p>
          </section>
          <section class="panel stack" data-score aria-live="polite"></section>
        </div>
        <details><summary>${t('Run a batch offline','複数の回答をまとめて採点')}</summary>
          <div class="stack"><p>${t('Copy the case list into your evaluation workflow. Paste one case ID and one single-line answer per row, separated by a tab. Subsets are allowed. Only matching drafts are replaced.','設問一覧をコピーして評価に使えます。IDと改行を含まない回答をタブで区切り、1行に1問ずつ貼り付けます。一部の設問だけでも採点でき、該当するIDの回答のみを置き換えます。')}</p>
          <label class="stack">${t('Case ID, brief and evidence','ID・状況・証拠')}<textarea readonly rows="3">${esc(suite.map(q=>[q.code,q.context,q.evidence].join('\t')).join('\n'))}</textarea></label>
          <label class="stack">${t('Replies · TSV','回答 · TSV')}<textarea data-tsv maxlength="200000" rows="4" placeholder="K001&#9;${t('Your fictional reply','架空の回答')}"></textarea></label>
          <div class="row"><button data-batch>${t('Score batch','一括採点')}</button><span role="status" data-status></span></div>
          ${custom.count?`<label class="stack">${t('Scores · TSV','採点結果 · TSV')}<textarea readonly rows="4">${esc([['ID','Score',...groups.map(g=>g[0])],...custom.rows.map(r=>[r.code,r.total,...r.checks.map(Number)])].map(r=>r.join('\t')).join('\n'))}</textarea></label>`:''}</div>
        </details>
        </div>`;
      const field=el('[data-answer]');
      function preview() {
        const result=score(c,field.value);
        el('[data-score]').innerHTML=`<h3>${t('Rubric','評価項目')} · ${result.total} / 100</h3>
          ${groups.map(([name,guide],i)=>`<div><div class="row"><strong class="${result.checks[i]?'good':'bad'}">${result.checks[i]?'✓':'–'} ${name}</strong><span>${result.checks[i]?weights[i]:0} / ${weights[i]}</span></div>${result.checks[i]?'':`<p class="small muted">${guide}</p>`}</div>`).join('')}`;
      }
      preview();
      field.oninput=preview;
      el('[data-clear]').onclick=()=>{field.value='';preview();field.focus();};
      const move=(n,focus)=>{
        const ratesOpen=el('[data-rates]').open;
        s.index=(n+suite.length)%suite.length;
        draw();
        el('[data-rates]').open=ratesOpen;
        el(focus).focus({preventScroll:true});
      };
      el('[data-case]').onchange=e=>move(+e.target.value,'[data-case]');
      el('[data-prev]').onclick=()=>move(s.index-1,'[data-prev]');
      el('[data-next]').onclick=()=>move(s.index+1,'[data-next]');
      for(const b of root.querySelectorAll('[data-style]')) b.onclick=()=>{saved.mode=+b.dataset.style;move(s.index,'[data-style="'+saved.mode+'"]');};
      el('[data-run]').onclick=()=>{
        if(!field.value.trim()){
          field.setCustomValidity(t('Enter a fictional reply first.','まず架空の回答を入力してください。'));
          field.reportValidity();
          field.setCustomValidity('');
          field.focus();return;
        }
        saved.custom[c.code]=field.value;
        saved.mode=3;
        move(s.index,'[data-run]');
      };
      el('[data-batch]').onclick=()=>{
        const batch=parseBatch(el('[data-tsv]').value,suite);
        if(batch.error) {el('[data-status]').textContent=t('Check ID, duplicates, tab and length on line ','IDの誤りや重複、タブ区切り、文字数を確認してください。該当行 ')+batch.error;return;}
        Object.assign(saved.custom,batch.results);
        saved.mode=3;
        s.index=suite.findIndex(q=>batch.results[q.code]);
        draw();
        el('[data-batch]').closest('details').open=true;
        el('[data-status]').textContent=t('Scored ','採点済み ')+Object.keys(batch.results).length;
        el('[data-batch]').focus({preventScroll:true});
      };
    }
    draw();
  }
  Advanced.register('benchmark',{cases,score,aggregate,parseBatch,weights,render});
})();
