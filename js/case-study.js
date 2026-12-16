// The incident records and test orders are entirely fictional. Each replay
// starts from a clean test session and never changes the original report.
(() => {
  'use strict';
  const sampleOrders = (typeof module === 'object' && module.exports
    ? require('./order-sample.js') : window.OrderSample).express(false).ledger;
  const cases = [
    {
      title: ['Missing Purchase', '消えた購入'],
      source: ['Confirmed orders','確定注文'],
      quote: ['“We confirmed 100 orders, but Analytics shows 83. Did we lose orders after adding express checkout?”',
        '「注文は100件確定していますが、Analytics では83件です。簡易購入を導入してから、注文が消えていませんか？」'],
      goals: [
        ['Account for all 83 standard and 17 express orders.', '通常購入83件と簡易購入17件のすべてを照合する。'],
        ['Check that refreshing the receipt never counts an order twice.', '購入完了画面を再読み込みしても二重計測されないことを確認する。'],
        ['Keep the consent check in place.', '計測への同意条件を維持する。']
      ],
      evidence: [
        ['Data layer','データレイヤー','order_complete × 100\nstandard × 83 · express × 17'],
        ['Tag condition','タグの条件',"checkoutType === 'standard'"],
        ['Purchase requests','購入リクエスト','standard × 83 · express × 0'],
        ['Consent granted','同意あり','100 / 100']
      ],
      options: [
        ['The store never confirmed the express orders.', '簡易購入の注文が確定しなかった。'],
        ['The purchase rule only accepts standard checkout.', '購入ルールが通常購入だけを対象としていた。'],
        ['Analytics is still processing the express requests.', 'Analytics が簡易購入のリクエストを処理中だ。']
      ],
      reasons: [
        ['All 17 express orders have a completion event. Which of them pass the tag condition?', '簡易購入の17件すべてに完了イベントがあります。タグの条件に該当するのは何件でしょうか。'],
        ['The tag rule excluded all 17 express orders before the browser could send a purchase request.', 'タグの条件で簡易購入の17件が除外され、購入リクエストの送信まで進みませんでした。'],
        ['The capture shows zero express requests. Check the rule before investigating report processing.', '簡易購入のリクエストは0件です。レポート処理を調べる前にルールを確認しましょう。']
      ],
      answer: 1,
      fix: ['Choose the checkout types to count. Send one purchase per order ID, even if the receipt reloads.', '対象にする購入方法を選択します。完了画面を再読み込みしても、購入リクエストの送信は注文IDごとに1回だけにします。'],
      controls: [
        ['Include standard checkout','通常購入を含める'],
        ['Include express checkout','簡易購入を含める'],
        ['Ignore repeated order IDs','同じ注文IDの再送を防ぐ']
      ],
      initial: [true, false, true],
      report: [
        'Thank you for flagging the 17-order gap. The store confirmed all 100 orders. The tracking rule covered only standard checkout, so the browser sent no purchase events for the 17 express orders.\n\nIn our test environment, we included both checkout types. All 83 standard orders and 17 express orders appeared in the test report. Reloading the confirmation page produced no duplicate. With consent denied, the browser sent nothing.\n\nWe are awaiting approval to deploy the revised rule. After release, we will reconcile the next batch by order ID. The 17 earlier events are still missing from the report.',
        'ご連絡ありがとうございます。注文は100件すべて確定していました。計測ルールが通常購入だけを対象としていたため、簡易購入17件の購入イベントが送信されていませんでした。\n\n検証環境で両方の購入方法を計測対象に加え、通常購入83件と簡易購入17件の計100件がレポートに反映されることを確認しました。完了画面の再読み込みによる重複や、同意のない状態での送信はありませんでした。\n\n承認後に本番へ反映し、次の集計分を注文ID単位で照合します。過去に送信されなかった17件は、今回の検証後もレポートには反映されていません。'
      ]
    },
    {
      title: ['Double Add','カート追加が2倍'],
      source: ['Cart updates','カート更新'],
      quote: ['“Our cart changed 24 times yesterday. Analytics counted 48 adds. Which number should the merchandising team use?”',
        '「昨日のカート更新は24回ですが、Analytics では追加が48回です。商品チームにはどちらを伝えればよいでしょうか？」'],
      goals: [
        ['Keep all 24 cart updates. Count one scAdd per click ID.', 'カート更新24回を維持し、クリックIDごとに scAdd を1回計測する。'],
        ['Make Adobe Tags the only sender for cart additions.', 'カート追加の計測は Adobe Tags に一本化する。'],
        ['Test a repeated click ID and a click without consent.', '同一クリックIDの再処理と、計測に同意しない場合を試す。']
      ],
      evidence: [
        ['Cart changes','カート更新','cart_add × 24 · +1 × 24'],
        ['Click 07 · +0 ms','クリック07 · +0 ms','legacy-cart.js → scAdd · 200'],
        ['Click 07 · +9 ms','クリック07 · +9 ms','Adobe Tags → scAdd · 200'],
        ['All 24 click IDs','全24件のクリックID','legacy-cart.js × 24\nAdobe Tags × 24']
      ],
      options: [
        ['Shoppers clicked twice for every item.', '利用者が毎回2回ずつクリックした。'],
        ['One Adobe Tags rule fired twice per addition.', 'Adobe Tags の1つのルールが追加ごとに2回発火した。'],
        ['The legacy script and Adobe Tags each sent an event.', '既存スクリプトと Adobe Tags がそれぞれ送信した。']
      ],
      reasons: [
        ['There are only 24 unique clicks. Compare the senders for click 07.', 'クリックIDは24件です。クリック07の送信元を比較してください。'],
        ['Only 24 requests came from Adobe Tags. Which other code sent scAdd?', 'Adobe Tags が送信したのは24件だけです。ほかに scAdd を送信したのはどの処理でしょうか。'],
        ['Two scripts tracked each click, but the cart changed only once.', '1回のクリックで2つの処理がそれぞれイベントを送信しました。カート自体の更新は1回です。']
      ],
      answer: 2,
      fix: ['Keep Adobe Tags as the sole sender. The cart update runs separately from these tracking calls.', '計測の送信元を Adobe Tags に一本化します。カートの更新は、ここで選ぶ計測処理とは独立しています。'],
      controls: [
        ['Send scAdd from legacy-cart.js','legacy-cart.js から scAdd を送信する'],
        ['Send scAdd from Adobe Tags','Adobe Tags から scAdd を送信する'],
        ['Ignore repeated click IDs per sender','送信元ごとに同じクリックIDの再送を防ぐ']
      ],
      initial: [true, true, true],
      report: [
        'We confirmed 24 cart additions. The legacy script and Adobe Tags both sent an event for each click, producing 48 reported additions. Please use the 24 confirmed cart updates for this batch.\n\nIn our test environment, we kept the cart update and switched off the duplicate tracking call in the legacy script. Adobe Tags sent 24 events for 24 updates. Reprocessing a click ID caused no duplicate, and a click without consent sent nothing.\n\nAfter release approval, we will check the next batch by click ID. The historical report still includes the duplicate events.',
        '対象期間のカート追加は24回と確認しました。既存スクリプトと Adobe Tags が同じクリックをそれぞれ計測したため、レポートでは48回になっていました。今回はカートの更新記録に基づく24回をご利用ください。\n\n検証環境ではカートの処理を維持し、既存スクリプト内の重複する送信だけを止めました。カート更新24回に対し、Adobe Tags からの送信は24件でした。同じクリックIDを再処理しても重複はなく、同意がない場合の送信もありませんでした。\n\n承認後に本番へ反映し、次の集計分をクリックID単位で照合します。過去のレポートには重複分が残っています。'
      ]
    }
  ];

  // Repeat protection belongs to each individual sender. Two senders can
  // both count the same click once and still produce a duplicate.
  function replay(cart, [first, second, once]) {
    const total = cart ? 24 : sampleOrders.length;
    const seen = new Set();
    function send(id, consent) {
      if (!consent) return [];
      const enabled = cart ? [first,second] : [sampleOrders[id-1].fast ? second : first];
      return enabled.flatMap((on, sender) => {
        const key = sender + '/' + (cart ? id : sampleOrders[id-1].id);
        if (!on || (once && seen.has(key))) return [];
        seen.add(key);
        return [sender];
      });
    }
    const rows = Array.from({length:total}, (_,i) => send(i+1,true));
    const sent = rows.flat();
    const checks = [];
    function check(title, actual, expected, hint) {
      checks.push({title,actual,expected,hint,pass:actual === expected});
    }
    if (cart) {
      check(['Cart updates','カート更新'],rows.length,24,[]);
      check(['Clicks with one scAdd','scAdd が1件のクリック'],rows.filter(row=>row.length === 1).length,24,
        ['Each click needs one sender.', '送信元を1つに絞ります。']);
      check(['Sent by Adobe Tags','Adobe Tags からの送信'],sent.filter(sender=>sender === 1).length,24,
        ['Keep Adobe Tags enabled.', 'Adobe Tags の送信を有効にします。']);
      check(['Sent by legacy code','既存処理からの送信'],sent.filter(sender=>sender === 0).length,0,
        ['Leave the cart handler in place and disable its tracking call.', 'カート更新を残し、既存の計測処理だけを無効にします。']);
    } else {
      const standard = rows.filter((_,i)=>!sampleOrders[i].fast);
      const express = rows.filter((_,i)=>sampleOrders[i].fast);
      check(['Standard orders','通常購入'],standard.flat().length,standard.length,
        ['Include standard checkout.', '通常購入を対象に加えます。']);
      check(['Express orders','簡易購入'],express.flat().length,express.length,
        ['Include express checkout.', '簡易購入を対象に加えます。']);
    }
    // Guard cases run outside the main report batch. The extra record is
    // fresh so a duplicate filter can never mask the consent test.
    check(['Additional sends on repeat','再処理時の追加送信'],send(1,true).length + (cart ? 0 : send(84,true).length),0,
      ['Enable repeat protection.', '同じIDでの再送を防ぐ設定を有効にします。']);
    check(['Sends without consent','同意なしの送信'],send(total+1,false).length,0,[]);
    return {total,reported:sent.length,checks,pass:checks.every(test => test.pass)};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {replay};
    return;
  }

  const get = key => document.getElementById('study-' + key);
  const t = (en,ja) => window.LabUI.text(en,ja);
  const choose = pair => t(...pair);
  function part(tag, value) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    return el;
  }
  const steps = ['intake','diagnosis','rule','tests','report'];
  const letters = ['a','b','c'];
  const switches = ['first','second','once'];
  const picks = ['purchase','cart'];
  const start = item => ({
    step:0, answer:null, checked:false, config:item.initial.slice(), result:null,
    drafts:item.report.slice(), lang:null
  });
  const records = cases.map(start);
  const fromHash = () => location.hash === '#duplicate' ? 1 : 0;
  let current = fromHash(), copyVersion = 0;
  const state = () => records[current];
  const reportIndex = () => state().lang ?? t(0,1);

  function ticket(item, s) {
    const original = replay(current,item.initial);
    const scale = current ? 48 : 100;
    get('id').textContent = t('Case 0','事例 0') + (current+1) + ' · ' + t('Customer message','お客様の声');
    get('title').textContent = choose(item.title);
    get('quote').textContent = choose(item.quote);
    get('source').textContent = choose(item.source);
    get('expected').textContent = original.total;
    get('actual').textContent = original.reported;
    get('original-bar').style.width = (original.total/scale * 100) + '%';
    get('issue-bar').style.width = (original.reported/scale * 100) + '%';
    get('replay').hidden = !s.result;
    if (s.result) {
      get('after').textContent = s.result.reported;
      get('replay-bar').style.width = (s.result.reported/scale * 100) + '%';
    }
    get('trace').hidden = s.step === 0;
    get('evidence').replaceChildren(...item.evidence.map(([en,ja,value]) => {
      const row = part('div');
      row.append(part('dt', t(en,ja)), part('dd',value));
      return row;
    }));
    get('investigate').href = '/lab/challenges.html#case-' + (current+1);
  }

  function ruleView() {
    const [first, second, once] = state().config;
    const names = current ? ['legacy-cart.js','Adobe Tags'] : ['standard','express'];
    const selected = names.filter((_,i)=>[first,second][i]);
    return [
      t('Event','イベント') + ' · ' + (current ? 'cart_add → scAdd' : 'order_complete → purchase'),
      (current ? t('Senders','送信元') : t('Checkout','対象')) + ' · ' + (selected.join(' + ') || t('none','なし')),
      t('Repeat ID','同一ID') + ' · ' + (once ? t('skip','スキップ') : t('send again','再送信'))
    ].join('\n');
  }

  function tests(result) {
    get('config').textContent = ruleView();
    get('verdict').hidden = !result;
    if (result) {
      get('verdict').dataset.ok = String(result.pass);
      const passed = result.checks.filter(check=>check.pass).length + ' / ' + result.checks.length;
      get('verdict').textContent = passed + ' · ' + (result.pass ?
        t('All tests passed. Only the test batch changed.', '全項目に合格しました。変更はテストデータに限られます。') :
        t('Revise the rule and rerun the tests.', '条件を見直してもう一度テストしてください。'));
    }
    const plan = result || replay(current,state().config);
    get('results').replaceChildren(...plan.checks.map(check => {
      const row = part('li');
      const title = part('div',choose(check.title));
      const outcome = part('span',t('Expected ','期待値 ') + check.expected);
      if (result) {
        outcome.dataset.pass = String(check.pass);
        outcome.textContent = (check.pass ? t('Pass','合格') : t('Fail','要修正')) + ' · ' + check.actual + ' / ' + check.expected;
      }
      row.append(title,outcome);
      if (result && !check.pass) row.append(part('small',choose(check.hint)));
      return row;
    }));
  }

  function invalidateCopy() {
    copyVersion++;
    get('copied').textContent = '';
  }
  function report() {
    const lang = reportIndex();
    const draft = get('draft');
    draft.value = state().drafts[lang];
    draft.lang = lang === 0 ? 'en' : 'ja';
    get('en').setAttribute('aria-pressed',String(lang === 0));
    get('ja').setAttribute('aria-pressed',String(lang === 1));
    get('copy').disabled = !draft.value.trim();
    get('match').hidden = !!current;
    get('assistant').href = '/lab/assistant.html#' + (current ? 'duplicate' : 'purchase');
    invalidateCopy();
  }

  function render() {
    const item = cases[current], s = state();
    picks.forEach((id,i)=>get(id).setAttribute('aria-pressed',String(i===current)));
    steps.forEach((id,i)=>{
      get(id).hidden = i !== s.step;
      const step = get('steps').children[i];
      step.dataset.state = i < s.step ? 'done' : 'pending';
      if (i === s.step) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
    });
    get('counter').textContent = '0' + (s.step+1) + ' / 05';
    get('confirm').hidden = true;
    get('reset').hidden = s.step === 0 && s.answer === null;
    get('back').hidden = s.step === 0 || (s.step === 3 && !!s.result && !s.result.pass);
    get('action').disabled = s.step === 1 && s.answer === null;
    ticket(item,s);
    invalidateCopy();
    let heading, instructions, action;
    if (s.step === 0) {
      heading = t('Define the test','検証の目的を確認する');
      instructions = t('Processing is complete for the original report. Customers consented to tracking for every event in this batch.','元のレポートは集計済みです。すべての操作について計測への同意を得ています。');
      get('goals').replaceChildren(...item.goals.map(goal=>part('li',choose(goal))));
      action = t('Review evidence →','記録を確認する →');
    } else if (s.step === 1) {
      heading = t('Where did the counts diverge?','どこで差が生じましたか？');
      instructions = t('Compare the original evidence with the customer’s numbers. Choose one explanation.','発生時の記録とお問い合わせの件数を照らし合わせ、原因を1つ選んでください。');
      letters.forEach((key,i)=>{
        get(key).checked = s.answer === i;
        get(key+'-text').textContent = choose(item.options[i]);
      });
      get('reason').hidden = !s.checked;
      if (s.checked) get('reason').textContent = choose(item.reasons[s.answer]);
      action = t('Check diagnosis →','原因を確認する →');
    } else if (s.step === 2) {
      heading = t('Edit the test rule','テスト用ルールを修正する');
      instructions = choose(item.reasons[item.answer]);
      get('root').textContent = choose(item.fix);
      switches.forEach((key,i)=>{
        get(key).checked = s.config[i];
        get(key+'-text').textContent = choose(item.controls[i]);
      });
      get('preview').textContent = ruleView();
      action = t('Apply in test →','テスト環境に適用 →');
    } else if (s.step === 3) {
      heading = t('Replay and check','再実行して照合する');
      instructions = (current ?
        t('Replay 24 clicks against a fresh cart. Each click still adds one item.','新しいカートで24回のクリックを再現します。どの設定でも1回につき商品が1点追加されます。') :
        t('Replay the 100 confirmed orders. Each purchase request counts once in the test report.','確定した注文100件を再現します。検証用の集計では購入リクエストを1件ずつ数えます。')) +
        t(' Repeat and consent tests run separately. Each result shows the actual count followed by the expected count.', ' 重複と同意は別に検証します。結果は実測値 / 期待値です。');
      tests(s.result);
      action = !s.result ? t('Run tests','テストを実行') : s.result.pass ? t('Draft an update →','報告文を作成 →') : t('← Revise rule','← ルールを修正');
    } else {
      heading = t('Write to the customer','お客様に報告する');
      instructions = t('Check the impact, test results and next step. You can edit the two languages independently. Nothing is sent.','影響範囲、検証結果、次の対応をご確認ください。日英の文面は個別に編集できます。送信は行いません。');
      report();
      action = t('Open the other case →','もう一つの事例へ →');
    }
    get('heading').textContent = heading;
    get('instructions').textContent = instructions;
    get('action').textContent = action;
    document.getElementById('study').hidden = false;
  }
  function changeStep(step) {
    const s = state();
    s.step = step;
    if (step < 3) s.result = null;
    render();
    get('heading').focus({preventScroll:true});
    // On mobile, the original evidence is above the controls.
    const stacked = window.matchMedia?.('(max-width:900px)').matches;
    get(step === 1 && stacked ? 'trace' : 'work').scrollIntoView({block:'start'});
  }
  function open(index, write) {
    current = index;
    if (write) location.hash = index ? '#duplicate' : '#purchase';
    render();
  }
  picks.forEach((id,i)=>get(id).addEventListener('click',()=>open(i,true)));
  window.addEventListener('hashchange',()=>{ if (fromHash() !== current) open(fromHash(),false); });
  letters.forEach((key,i)=>get(key).addEventListener('change',()=>{
    const s = state();
    if (s.step !== 1 || !get(key).checked) return;
    s.answer = i;
    s.checked = false;
    get('reason').hidden = true;
    get('action').disabled = false;
  }));
  switches.forEach((key,i)=>get(key).addEventListener('change',()=>{
    const s = state();
    if (s.step !== 2) return;
    s.config[i] = get(key).checked;
    get('preview').textContent = ruleView();
  }));
  get('action').addEventListener('click',()=>{
    const s = state();
    if (s.step === 1 && s.answer !== cases[current].answer) {
      if (s.answer === null) return;
      s.checked = true;
      render();
      return;
    }
    if (s.step === 3) {
      if (!s.result) {
        s.result = replay(current,s.config);
        render();
        get('verdict').scrollIntoView({block:'nearest'});
        return;
      }
      if (!s.result.pass) return changeStep(2);
    }
    if (s.step === 4) {
      open(1-current,true);
      get(picks[current]).focus();
      return;
    }
    changeStep(s.step+1);
  });
  get('back').addEventListener('click',()=>changeStep(Math.max(0,state().step-1)));
  get('reset').addEventListener('click',()=>{
    get('confirm').hidden = false;
    get('cancel').focus();
  });
  get('cancel').addEventListener('click',()=>{
    get('confirm').hidden = true;
    get('reset').focus();
  });
  get('clear').addEventListener('click',()=>{
    records[current] = start(cases[current]);
    get('draft').value = '';
    render();
    get(picks[current]).focus();
  });
  ['en','ja'].forEach((key,i)=>get(key).addEventListener('click',()=>{
    state().lang = i;
    report();
  }));
  get('draft').addEventListener('input',()=>{
    state().drafts[reportIndex()] = get('draft').value;
    get('copy').disabled = !get('draft').value.trim();
    invalidateCopy();
  });
  get('copy').addEventListener('click',async()=>{
    const version = ++copyVersion;
    const draft = get('draft');
    try {
      await navigator.clipboard.writeText(draft.value);
      if (version === copyVersion) get('copied').textContent = t('Copied','コピーしました');
    } catch (_) {
      if (version !== copyVersion) return;
      draft.focus();
      draft.select();
      get('copied').textContent = t('Draft selected. Use your device’s copy command.','文面を選択しました。手動でコピーしてください。');
    }
  });
  document.addEventListener('lab:language',render);
  render();
})();
