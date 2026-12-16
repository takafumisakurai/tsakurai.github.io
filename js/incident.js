(() => {
  'use strict';
  const nodeTest = typeof document === 'undefined';
  const orders = nodeTest ? require('./order-sample.js') : window.OrderSample;
  const {reconcile} = nodeTest ? require('./reconcile-model.js') : window.Reconciliation;
  const {analyze} = nodeTest ? require('./har.js') : window.HarCapture;
  const keys = ['standard','express','deduplicate'];
  const initial = () => ({standard:true,express:false,deduplicate:true});
  function run(rules) {
    const records = orders.replay(rules);
    const batch = reconcile(records);
    const {rows} = analyze(orders.capture(records.requests));
    const purchases = rows.filter(row => row.kind === 'aa' && row.fields.includes('purchase'));
    const valid = batch.counts.ok === batch.orders && batch.book === batch.sales &&
      purchases.length === batch.orders && batch.rows.every(row => row.hits.length === 1);
    return {...batch, valid, purchases:purchases.length, okResponses:purchases.filter(row=>row.code===200).length};
  }
  function resume(hash) {
    const m = /^#case-([0-4])-([01]{3})$/.exec(hash);
    if (!m) return {step:0, rules:initial()};
    const rules = Object.fromEntries(keys.map((k,i)=>[k,m[2][i]==='1']));
    const step = Number(m[1]);
    return {step:step>2 && !run(rules).valid ? 2 : step, rules};
  }
  if (nodeTest) { module.exports={run,resume}; return; }

  const t=window.LabUI.text;
  const $=id=>document.getElementById('ic-'+id);
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if (text != null) el.textContent=text;
    if (cls) el.className=cls;
    return el;
  };
  const yen=v=>'¥'+v.toLocaleString('en-US');
  const before=run(initial());
  let {step,rules}=resume(location.hash);
  let diagnosis=-1, claims=new Set(), reported=false;
  const panel=$('work');
  const add=(en,ja,cls)=>panel.append(node(cls?'div':'p',t(en,ja),cls));
  function metric(label,value,sub) {
    const line=node('div',null,'ic-metric'), number=node('b',value);
    if (sub) number.append(node('small',sub));
    line.append(node('span',label),number);
    panel.append(line);
  }
  function choice(type,name,checked,label,change) {
    const wrap=node('label',null,'ic-choice'), field=node('input');
    field.type=type;
    field.name=name;
    field.checked=checked;
    field.addEventListener('change',()=>{
      $('feedback').textContent='';
      change(field.checked);
    });
    wrap.append(field,node('span',label));
    panel.append(wrap);
  }
  function message(text,warn=true) {
    $('feedback').classList.toggle('warn',warn);
    $('feedback').textContent=text;
  }
  function inspect() {
    const i=Number($('order').value)-1, order=batch.rows[i];
    $('id').textContent=order.id;
    $('order').setAttribute('aria-valuetext',order.id);
    $('map').querySelector('.selected')?.classList.remove('selected');
    $('map').children[i].classList.add('selected');
    const path=order.fast?t('Express','簡易購入'):t('Standard','通常購入');
    $('detail').textContent=[path,yen(order.amount),t('Sent ','送信 ')+order.hits.length,t('Reported ','集計 ')+order.entries.length].join(' · ');
  }
  let batch=before;
  function ledger() {
    batch=step<2 ? before : run(rules);
    $('mode').textContent=step<2 ? t('Before','修正前') : t('Test run','検証結果');
    $('count').replaceChildren(node('b',batch.counts.ok),node('span',t('/ 100 orders counted once','/ 100件を1回ずつ集計')));
    $('map').replaceChildren(...batch.rows.map((row,i)=>{
      const mark=node('i',null,row.status);
      mark.title=row.id;
      mark.addEventListener('click',()=>{$('order').value=i+1;inspect();});
      return mark;
    }));
    $('key').replaceChildren(...['ok','missing','extra'].map((k,i)=>
      node('span',[t('Matched','一致'),t('Missing','欠損'),t('Duplicate','重複')][i]+' '+batch.counts[k])));
    inspect();
  }
  function compare() {
    $('results').replaceChildren();
    const line=(name,old,now)=> {
      const div=node('div',null,'ic-metric');
      div.append(node('span',name),node('b',old+' → '+now));
      $('results').append(div);
    };
    line('HAR · purchase',before.purchases,batch.purchases);
    line(t('Reported revenue','レポート上の売上'),yen(before.sales),yen(batch.sales));
    line(t('Missing / duplicate IDs','欠損 / 重複したID'),before.counts.missing+' / 0',batch.counts.missing+' / '+batch.counts.extra);
  }
  function alternatives() {
    const corrected=step>=2 && batch.valid;
    const sample=corrected?'#express-fixed':'#express';
    const links=[
      ['/lab/har.html#express',t('Original HAR','元のHARを解析')],
      ['/lab/tags.html'+sample,'Adobe Tags Simulator'],
      ['/lab/har-diff.html#express',t('Compare HAR files','修正前後のHARを比較')],
      ['/lab/reconcile.html'+sample,t('Match order IDs','注文IDを照合')],
      ['/lab/analyzer.html'+sample,'AI Log Analyzer'],
      ['/lab/assistant.html#purchase-'+(corrected?3:step?2:1),'AI Support Assistant'],
      ['/lab/evaluator.html#purchase-'+(corrected?3:step?2:1),'AI Answer Evaluator'],
      ['/lab/case-study.html#purchase',t('Interactive case study','対話型ケーススタディ')]
    ];
    $('links').replaceChildren(...links.map(([href,label])=>{
      const link=node('a',label);
      link.href=href;
      return link;
    }));
  }
  function save() {
    // Only the step number and three switches. No notes, user files or identifiers.
    const code='#case-'+step+'-'+keys.map(k=>Number(rules[k])).join('');
    try { history.replaceState(history.state,'',code); } catch { /* In-memory use still works. */ }
  }
  function render() {
    const names=[t('Trace','通信'),t('Diagnose','原因'),t('Repair','修正'),t('Verify','検証'),t('Reply','報告')];
    const titles=[
      t('Where do the counts first differ?','どの段階で件数に差が出た？'),
      t('Why were express orders missing?','簡易購入が送信されなかったのはなぜ？'),
      t('Test the purchase rule','購入ルールを検証する'),
      t('Did the fix work?','修正後の記録を照合する'),
      t('What can you tell the customer?','お客様に報告できることは？')
    ];
    const next=[t('Inspect the rule →','ルールを調べる →'),t('Check diagnosis →','原因を確認する →'),t('Verify IDs →','注文IDを検証する →'),t('Review the draft →','回答案を評価する →'),reported?t('Start over','最初から'):t('Check answers and draft reply','選択内容を確認して回答を作成')];
    $('steps').replaceChildren(...names.map((name,i)=>{
      const el=node('li',name,i<step?'done':'');
      if(i===step) el.setAttribute('aria-current','step');
      return el;
    }));
    $('title').textContent=titles[step];
    $('kicker').textContent='0'+(step+1)+' / 05   ·   '+['HAR','Adobe Tags','Replay','Reconciliation','Support'][step];
    $('next').textContent=next[step];
    $('back').hidden=step===0;
    panel.replaceChildren();
    message('',false);
    ledger();
    alternatives();
    if (step===0) {
      add('Compare the store ledger, a sample HAR and the report for the same period. Move the slider between P-083 and P-084.',
        '同じ期間の台帳、サンプルHAR、レポートを比較します。スライダーでP-083とP-084の違いを確認してください。');
      for (const fast of [false,true]) {
        const group=batch.rows.filter(o=>o.fast===fast);
        metric(fast?t('Express','簡易購入'):t('Standard','通常購入'),
          [group.length,group.filter(o=>o.hits.length).length,group.filter(o=>o.entries.length).length].join(' → '),
          t('Orders → Sent → Reported','台帳 → 送信 → 集計'));
      }
      metric('HAR · HTTP 200',batch.okResponses+' / '+batch.purchases);
      add('All 83 requests received HTTP 200. What happened to the other 17 orders before the browser could send them?',
        '送信した83件はすべてHTTP 200でした。残りの17件が送信されなかった理由を、ルールの条件から探りましょう。','ic-evidence');
    } else if(step===1) {
      metric('order_complete',batch.orders);
      metric(t('Measurement consent','計測に同意'),batch.orders+' / '+batch.orders);
      metric(t('Rule condition','ルールの条件'),"checkoutType === 'standard'");
      [t('The store canceled 17 orders.','17件の注文が取り消された。'),
       t('The rule excluded express checkout.','簡易購入がルールの対象外だった。'),
       t('The browser sent all 100 requests. The report has yet to catch up.','全100件が送信済みで集計が遅れている。')].forEach((label,i)=>{
        choice('radio','cause',diagnosis===i,label,()=>{diagnosis=i;});
      });
    } else if(step===2) {
      add('Replay both checkout paths. The simulation reloads the confirmation pages for P-007 and P-084 once each and still checks for consent.',
        '通常購入と簡易購入を再現し、P-007とP-084の注文完了画面をそれぞれ1回再読み込みします。計測への同意は引き続き確認します。');
      const labels=[t('Include standard checkout','通常購入を含める'),t('Include express checkout','簡易購入を含める'),t('Count each order ID only once','同じ注文IDは1回だけ計測する')];
      keys.forEach((key,i)=>choice('checkbox',key,rules[key],labels[i],on=>{
        rules[key]=on;
        reported=false;claims.clear();
        save();ledger();compare();alternatives();
      }));
      const results=node('div');
      results.id='ic-results';
      results.setAttribute('aria-live','polite');
      panel.append(results);
      compare();
    } else if(step===3) {
      add('The corrected test run uses exactly the same order IDs and values as the original run.',
        '修正後の検証に使った注文IDと金額は、修正前と同じです。');
      metric(t('Purchase requests in the HAR','HAR内の購入リクエスト'),before.purchases+' → '+batch.purchases);
      metric(t('IDs with one purchase each','1回だけ集計された注文ID'),batch.counts.ok+' / '+batch.orders);
      metric(t('Ledger / report','台帳 / レポート'),yen(batch.book)+' / '+yen(batch.sales));
      metric(t('Extra sends on reload','再読み込みでの追加送信'),batch.counts.extra);
      add('This confirms the fix in the test environment. It does not change historical reports.',
        '修正の効果は検証環境で確認できました。過去のレポートは変わっていません。','ic-evidence');
    } else if (!reported) {
      add('Review this sample AI draft. Select every statement the evidence supports.',
        'AIが作成した回答案を読み、調査結果から裏付けられる文をすべて選んでください。');
      [t('The rule excluded 17 express purchases.','計測ルールが簡易購入17件を対象外にしていた。'),
       t('The fix has been deployed to production.','修正を本番環境に反映した。'),
       t('All 100 IDs matched once in the test report.','検証環境では100件の注文IDを1回ずつ集計できた。'),
       t('The 17 past events have been restored.','過去の未送信17件を復元した。')].forEach((label,i)=>{
        choice('checkbox','claim'+i,claims.has(i),label,on=>on?claims.add(i):claims.delete(i));
      });
    } else {
      add('Ready for review · Sample reply','評価完了 · お客様への回答例');
      add('All 100 orders were confirmed in the store ledger. The tracking rule excluded the 17 express orders. We updated the rule in our test environment, and each order ID appeared exactly once in the report, even after we reloaded two confirmation pages. Once the change is approved and live, we’ll check new orders against the ledger. The 17 missing events have not been restored.',
        '台帳で100件すべての注文を確認しました。このうち簡易購入の17件が計測ルールの対象から漏れていました。検証環境で条件を修正したところ、100件すべてが1回ずつ集計され、注文完了画面を再読み込みしても重複はありませんでした。承認を得て修正を本番環境に反映した後、新しい注文を台帳と照合します。過去のレポートで欠けている17件は、まだ補完していません。','ic-evidence');
      const link=node('a',t('Try drafting with on-device AI →','端末内AIで回答を作成する →'));
      link.href='/lab/assistant.html#purchase-3';
      panel.append(link);
    }
  }
  function go(n) {
    step=n;
    reported=false;
    save();render();
    $('title').focus({preventScroll:true});
    const narrow=window.matchMedia?.('(max-width: 840px)').matches;
    const anchor=narrow && step!==0 ? '.ic-task' : '.ic-progress';
    document.querySelector(anchor).scrollIntoView({block:'start'});
  }
  function reset() {
    rules=initial();diagnosis=-1;claims.clear();
    $('order').value=84;
    go(0);
  }
  $('order').addEventListener('input',inspect);
  $('back').addEventListener('click',()=>go(Math.max(0,step-1)));
  $('reset').addEventListener('click',reset);
  $('next').addEventListener('click',()=>{
    if (step===1 && diagnosis!==1) {
      message(diagnosis===-1?t('Choose one cause.','原因を1つ選んでください。'):t('The store confirmed all 100 orders, but the browser sent only 83 requests. Check the rule condition.','確定した注文は100件ですが、送信されたリクエストは83件です。ルールの条件を確認しましょう。'));
    } else if (step===2 && !batch.valid) {
      message(batch.counts.missing?t('Some orders are missing. Check both checkout paths.','未計上の注文があります。両方の購入経路を確認してください。'):t('A receipt reload generated a second purchase. Check repeated IDs.','再読み込みで購入が再送されました。同じ注文IDの扱いを確認してください。'));
    } else if (step===4 && !reported) {
      if (claims.size!==2 || !claims.has(0) || !claims.has(2)) {
        message(t('The test confirmed the fix. Production and historical data are still unchanged.','修正の効果を確認したのは検証環境だけです。本番環境への反映や過去のデータの補完はまだ行っていません。'));
      } else {
        reported=true;
        render();
        $('title').focus();
      }
    } else if (reported) reset();
    else go(step+1);
  });
  document.addEventListener('lab:language',render);
  render();
})();
