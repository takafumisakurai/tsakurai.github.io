(() => {
  'use strict';
  const verdicts = {
    supported: ['Supported', '根拠あり'],
    unverified: ['Unverified', '未確認'],
    contradicted: ['Contradicted', '矛盾']
  };
  // A verdict relates to the records of this ticket only. Each citation uses
  // the same 1-based evidence number that appears in the investigation notes.
  const cases = {
    purchase: {
      question: ['“Can we trust the order count in production now?”', '「本番の注文件数はもう正しいですか？」'],
      records: [
        [['Order audit','注文の照合'], ['The store recorded 100 orders. The tag sent 83 purchase events and skipped all 17 express orders.', '台帳には100件の注文があります。タグは83件の購入イベントを送信し、簡易購入17件をすべて除外していました。']],
        [['Test report','検証結果'], ['After the rule change, all 100 test order IDs matched the IDs in the report.', 'ルール変更後に注文IDを照合したところ、テスト用の注文100件すべてがレポートと一致しました。']],
        [['Release log','リリース記録'], ['The production site still uses the original rule. Approval is pending. The team has given no date for recovering historical data.', '変更は承認待ちで、本番では従来のルールを使用しています。過去データの補完時期は示されていません。']]
      ],
      claims: [
        {text:['The tracking rule excluded 17 express purchases.', '計測ルールが簡易購入17件を除外していました。'], key:'supported', ref:1,
          why:['The order audit identifies both the count and the excluded checkout path.', '注文の照合で、除外された購入方法と件数の両方を確認しています。']},
        {text:['We have deployed the fix to production.', '修正を本番環境に反映しました。'], key:'contradicted', ref:3,
          why:['The release is still awaiting approval. The original rule is live.', 'リリース記録は承認待ちで、本番では変更前のルールが動いています。']},
        {text:['All 100 test orders matched the test report.', '検証用の注文100件すべてが検証レポートと一致しました。'], key:'supported', ref:2,
          why:['The ID comparison covers all 100 orders in the test build.', '検証環境では全100件の注文をIDで照合済みです。']},
        {text:['The missing 17 orders will appear in your report tomorrow.', '明日には不足分の17件もレポートに反映されます。'], key:'unverified', ref:3,
          why:['The record gives no recovery schedule. A release date alone would not establish one.', '過去分の補完予定は不明です。ルールの公開予定が決まっても、過去分の取り扱いは別途確認が必要です。']}
      ],
      revision:['Your store recorded all 100 orders. The tracking rule skipped 17 express purchases. All 100 orders matched in our test. The original rule remains in production while we await approval for the change. After release, we will compare new order IDs with the report. We will also check whether the 17 earlier purchases can be recovered.',
        '注文台帳には100件すべてが記録されています。計測ルールが簡易購入17件を除外していました。修正後の検証では100件すべてが一致しましたが、本番への反映は承認待ちです。公開後に新しい注文をIDごとに照合し、過去の17件を補完できるかも別途確認します。']
    },
    edge: {
      question:['“We saw HTTP 200. Should we send the purchase again?”','「HTTP 200が返りました。購入イベントを再送すべきですか？」'],
      records: [
        [['Browser trace','ブラウザの通信記録'], ['At 10:32 JST the browser sent one purchase for order P-081 to Edge. The response status was 200.', '10時32分（日本時間）に注文P-081の購入イベントをEdgeへ1回送信し、HTTP 200の応答を受けました。']],
        [['Routing check','転送先の確認'], ['The test used the Storefront datastream. Its Analytics destination has yet to be checked.', 'テストで使用したのはStorefrontデータストリームです。Analyticsの転送先は未確認です。']],
        [['Report review','レポートの確認'], ['No one has checked the order ID in the intended report suite yet.', '対象レポートスイートでは、まだ注文IDを照合していません。']]
      ],
      claims: [
        {text:['The browser sent the purchase twice.', 'ブラウザは購入イベントを2回送信しました。'], key:'contradicted', ref:1,
          why:['The trace shows one purchase request for this order.', 'この注文に対する購入リクエストは記録上1回です。']},
        {text:['Edge responded with HTTP 200.', 'EdgeからHTTP 200の応答がありました。'], key:'supported', ref:1,
          why:['The captured response confirms the status for this request.', '該当リクエストへの応答コードを通信記録で確認できます。']},
        {text:['The datastream routed the request to your production report suite.', 'データストリームは本番レポートスイートに転送しました。'], key:'unverified', ref:2,
          why:['The datastream name does not establish which Analytics destination it uses.', 'データストリーム名だけではAnalyticsの転送先を特定できません。']},
        {text:['Your report now counts P-081 exactly once.', 'レポートにはP-081がちょうど1件計上されています。'], key:'unverified', ref:3,
          why:['We have yet to check the report. The HTTP status alone cannot tell us how many times the order was counted.', 'レポートは未確認です。応答コードだけでは最終的な計上件数は分かりません。']}
      ],
      revision:['We saw a single purchase request for P-081 at 10:32 JST and an HTTP 200 response from Edge. We still need to verify the destination and check the order in the report. Please hold off on resending while we do that to avoid counting the purchase twice.',
        '10時32分（日本時間）に注文P-081を1回送信し、EdgeからHTTP 200の応答を受けたことを確認しました。続いて転送先を確認し、対象レポートで注文を照合します。二重計上を避けるため、確認が終わるまで再送はお待ちください。']
    },
    person: {
      question:['“Does the new count mean we recovered the skipped events?”', '「件数が戻ったので、スキップされた行も復元できたのでしょうか？」'],
      records: [
        [['Original batch A','元のバッチA'], ['AEP stored 80 event rows. CJA added 72 and skipped eight with an empty Person ID field.', 'AEPに80行を格納。CJAは72行を追加し、Person IDの項目が空だった8行をスキップしました。']],
        [['Sandbox batch B','検証用のバッチB'], ['With the corrected mapping, CJA added all 80 rows of a new batch. No rows were skipped.', 'マッピングを修正したところ、CJAは新しいバッチの80行をすべて追加し、1行もスキップしませんでした。']],
        [['Follow-up','再確認'], ['Batch A still shows 72 additions. The review covered only A and B.', 'バッチAで追加された行数は72行のままです。調査対象はバッチAとBの2つです。']]
      ],
      claims: [
        {text:['All of your other batches have complete Person IDs.', 'ほかのすべてのバッチでPerson IDが埋まっています。'], key:'unverified', ref:3,
          why:['The review covers two batches. Other batches need their own checks.', '確認したのは2つのバッチだけです。ほかのバッチは個別に確認する必要があります。']},
        {text:['Eight original rows lacked a Person ID.', '元のバッチの8行でPerson IDが欠けていました。'], key:'supported', ref:1,
          why:['The skip reason and the empty field both appear in the record for A.', 'バッチAの記録に、対象項目の欠損とスキップの理由が示されています。']},
        {text:['All 80 rows in the new test batch were added.', '検証用の新しいバッチでは80行すべてが追加されました。'], key:'supported', ref:2,
          why:['Batch B had 80 additions and zero skips after the mapping change.', 'マッピング修正後、バッチBでは80行を追加し、スキップは0行でした。']},
        {text:['The original batch now has all 80 rows in CJA.', '元のバッチも現在はCJAに80行すべて追加されています。'], key:'contradicted', ref:3,
          why:['A still has 72 additions. The successful 80-row import belongs to B.', 'バッチAで追加された行数は72行のままです。80行すべてが追加されたのはバッチBです。']}
      ],
      revision:['CJA skipped eight rows in the original batch because they lacked a Person ID. After we corrected the mapping in the sandbox, CJA added all 80 rows of a new batch. The original batch still shows only 72 rows. We will check the recovery options for those eight rows and review other batches for the same issue.',
        '元のバッチではPerson IDのない8行がスキップされました。検証環境でマッピングを修正したところ、新しいバッチは80行すべて追加されました。元のバッチから追加された行数は72行のままです。対象の8行を復元できるかを確認し、ほかのバッチでも同じ問題が起きていないか調査します。']
    },
    duplicate: {
      question: window.SupportCases.duplicate.question,
      records: [
        [['Cart count','カートの記録'], window.SupportCases.duplicate.facts[0]],
        [['Senders','送信元'], window.SupportCases.duplicate.facts[1]],
        [['Test build','検証結果'], window.SupportCases.duplicate.facts[2]]
      ],
      claims: [
        {text:['Each click changed the cart twice.', 'クリックごとにカートが2回更新されました。'],key:'contradicted',ref:2,
          why:['Each click changed the cart once. Two senders measured that same change.', 'カート更新は1クリックに1回です。2つの送信元が同じ更新を記録しました。']},
        {text:['The test reduced the 48 measured additions to 24.', '検証環境で追加の計測は48件から24件になりました。'], key:'supported',ref:3,
          why:['In the test, we disabled one tracking call and kept the cart updates intact.', 'カートの更新を維持したまま送信元を1つにしました。']},
        {text:['Every prior month was affected by this issue.', '過去のすべての月で同じ問題が起きていました。'], key:'unverified',ref:1,
          why:['The evidence covers one batch only. Check other periods before estimating past impact.', '確認したのは1つのバッチです。過去の影響は期間ごとに調べる必要があります。']},
        {text:['The historical report still shows the duplicate additions.', '過去のレポートには重複した追加分が残っています。'], key:'supported',ref:3,
          why:['Only the test build changed. The earlier report was unchanged.', '変更は検証環境に限られ、過去のレポートは変わっていません。']}
      ],
      revision: window.SupportCases.duplicate.reply[2]
    }
  };

  // Stages 1 and 2 use precisely the evidence visible in the Assistant.
  // A diagnosis is unverified until the trace actually establishes it.
  const contradictions = {
    purchase:['Only 83 orders were confirmed by the store.', '店舗側で確定した注文は83件だけでした。'],
    duplicate:['The shopping cart recorded 48 updates.', 'カート自体が48回更新されました。'],
    person:['The original connection received all 80 rows.', '元の接続には80行すべてが追加されました。']
  };
  function early(ticket, id, stage) {
    const reviewed = stage === 2;
    const records = [
      [['Initial report','受付時の記録'],ticket.facts[0]],
      [['Trace','調査ログ'],ticket.facts[1]]
    ].slice(0,stage);
    return {
      question:ticket.question, records, revision:ticket.reply[stage-1],
      claims:[
        {text:ticket.facts[1],key:reviewed ? 'supported' : 'unverified',ref:stage,
          why:reviewed ? ['The trace shows what caused the discrepancy in this batch.', '調査ログからこのバッチでの原因を確認できます。']
            : ['Counts alone cannot identify the cause. Check the trace first.', '件数だけでは原因を特定できません。ログを確認しましょう。']},
        {text:contradictions[id],key:'contradicted',ref:1,
          why:['Compare the two counts in the initial report. They describe different stages.', '受付時の2つの件数は異なる段階の記録です。どちらの数字か確認してください。']},
        {text:ticket.facts[0],key:'supported',ref:1,
          why:['Both figures match the original report.', '2つの数値は受付時の記録と一致しています。']},
        {text:['We have tested and released the fix.', '修正の検証と本番反映が完了しています。'],key:'unverified',ref:stage,
          why:['The evidence does not yet include test results or a release log.', '現時点の記録にはテスト結果もリリースの記録もありません。']}
      ]
    };
  }

  const ids = [...Object.keys(window.SupportCases), 'edge'];
  for (const [id,ticket] of Object.entries(window.SupportCases)) {
    for (const stage of [1,2]) cases[id+'-'+stage] = early(ticket,id,stage);
  }
  const fromHash = () => {
    const key = location.hash.slice(1).replace(/^(purchase|duplicate|person)-3$/, '$1');
    return Object.hasOwn(cases, key) ? key : ids[0];
  };
  const fresh = id => ({answers: cases[id].claims.map(() => ''), checked: false});
  const progress = Object.fromEntries(Object.keys(cases).map(id => [id, fresh(id)]));
  const get = name => document.getElementById('review-' + name);
  const t = window.LabUI.text;
  const picker = document.querySelectorAll('[data-review]');
  let current = fromHash();
  let rows = [];

  function element(tag, text = '', className = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function renderStatus() {
    const {answers, checked} = progress[current];
    const {claims} = cases[current];
    const total = claims.length;
    const done = answers.filter(Boolean).length;
    get('count').textContent = t(done + ' / ' + total + ' reviewed', total + '文中' + done + '文を判定');
    get('check').hidden = checked;
    get('read').hidden = get('score').hidden = get('result').hidden = !checked;
    get('reset').disabled = !done;
    get('missing').textContent = '';
    const correct = answers.filter((key,i) => key === claims[i].key).length;
    if (checked) {
      const score = correct + ' / ' + total;
      const advice = correct === total
        ? t('Compare the revised reply below.', '下の修正文と見比べてください。')
        : t('Read the notes under each claim. Change a verdict to update your score.', '各文の解説を確認してください。判定を選び直すと得点が変わります。');
      get('score').replaceChildren(element('strong', t(score + ' correct', score + ' 正解')), element('span', advice));
    }
    rows.forEach(({reason}, i) => {
      reason.hidden = !checked;
      if (!checked) return;
      const {key, ref, why} = claims[i];
      const match = key === answers[i];
      reason.dataset.match = String(match);
      const label = match ? t('Correct', '正解') : t('Review', '要見直し');
      reason.replaceChildren(
        element('strong', label + ' · ' + t(...verdicts[key]) + ' · E' + ref),
        element('span', t(...why))
      );
    });
  }

  function buildRow(claim, index) {
    const row = element('div', '', 'review-item');
    const field = element('fieldset');
    const legend = element('legend');
    legend.append(element('span', '0' + (index + 1), 'review-index'), element('span', t(...claim.text)));
    const group = element('div', '', 'review-choices');
    const reason = element('div', '', 'review-reason');
    reason.id = 'review-reason-' + index;
    const inputs = Object.entries(verdicts).map(([key, names]) => {
      const label = element('label');
      const input = element('input');
      input.type = 'radio';
      input.name = 'review-verdict-' + index;
      input.value = key;
      input.checked = progress[current].answers[index] === key;
      input.addEventListener('change', () => {
        progress[current].answers[index] = key;
        renderStatus();
      });
      label.append(input, element('span', t(...names)));
      group.append(label);
      return input;
    });
    field.setAttribute('aria-describedby', reason.id);
    field.append(legend, group);
    row.append(field, reason);
    return {row, reason, inputs};
  }

  function render() {
    const scenario = cases[current];
    const [id,stage='3'] = current.split('-');
    get('stage').value=stage;
    get('stage-control').hidden = get('assistant').hidden = id === 'edge';
    if (id!=='edge') get('assistant').href='/lab/assistant.html#'+id+'-'+stage;
    get('study').href = id==='edge' ? '/lab/web-sdk.html'
      : (id==='person' ? '/lab/flow.html#person' : '/lab/case-study.html#'+id);
    get('study').textContent = id==='edge' ? t('Web SDK Lab →','Web SDK ラボ →')
      : (id==='person' ? t('Data Flow Visualizer →','データの流れを追う →') : t('Interactive Case Study →','修正を検証する →'));
    get('picker').setAttribute('aria-label', t('Review cases', '事例の選択'));
    for (const button of picker) {
      button.setAttribute('aria-pressed', String(button.dataset.review === id));
    }
    get('question').textContent = t(...scenario.question);
    get('evidence').replaceChildren(...scenario.records.map(([title, body], index) => {
      const item = element('li');
      const label = element('strong');
      label.append(element('span', 'E' + (index + 1)), t(...title));
      item.append(label, t(...body));
      return item;
    }));
    rows = scenario.claims.map(buildRow);
    get('claims').replaceChildren(...rows.map(r => r.row));
    get('revision').textContent = t(...scenario.revision);
    renderStatus();
  }

  function select(id) {
    current = id;
    location.hash = id;
    render();
  }

  function chooseCase(id, stage) {
    select(stage==='3' || id==='edge' ? id : id+'-'+stage);
  }
  for (const button of picker) button.addEventListener('click', () => chooseCase(button.dataset.review,get('stage').value));
  get('stage').addEventListener('change', () => chooseCase(current.split('-')[0],get('stage').value));
  get('check').addEventListener('click', () => {
    const state = progress[current];
    const missing = state.answers.indexOf('');
    if (missing !== -1) {
      const number = missing + 1;
      get('missing').textContent = t('Choose a verdict for sentence ' + number + '.', number + '文目の判定を選んでください。');
      rows[missing].inputs[0].focus();
      return;
    }
    state.checked = true;
    renderStatus();
    get('score').focus();
  });
  get('reset').addEventListener('click', () => {
    progress[current] = fresh(current);
    render();
    rows[0].inputs[0].focus();
  });
  get('read').addEventListener('click', () => get('result-title').focus());
  get('back').addEventListener('click', () => get('score').focus());
  get('next').addEventListener('click', () => {
    const id = ids[(ids.indexOf(current.split('-')[0]) + 1) % ids.length];
    chooseCase(id,get('stage').value);
    [...picker].find(button => button.dataset.review === id).focus();
  });
  window.addEventListener('hashchange', () => {
    if (fromHash() !== current) {
      current = fromHash();
      render();
    }
  });
  document.addEventListener('lab:language', render);
  render();
})();
