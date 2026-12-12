(() => {
  'use strict';

  // The path records observations only. A terminal node is a testable lead.
  const ask = (title, note, choices) => ({title, note, choices});
  const lead = (title, note, test, check, link) => ({title, note, test, check, link});
  const tree = {
    start: ask(
      ['What looks wrong?', 'どんな問題が起きていますか？'],
      ['Use one test case and the same reporting period throughout.', '同じテスト事例と集計期間で比較してください。'],
      [
        ['missing', 'Purchases are missing', '購入件数が少ない'],
        ['repeat', 'One cart addition counts twice', 'カート追加が二重に計測される'],
        ['compare', 'Analytics and CJA counts differ', 'Analytics と CJA の集計が合わない'],
        ['credit', 'Revenue shifted between channels', 'チャネル別の売上配分が変わった'],
        ['offer', 'A Target offer is missing', 'Target のオファーが表示されない']
      ]),
    missing: ask(
      ['Was measurement allowed for the missing orders?', '計測されなかった注文で、計測の許可を確認できましたか？'],
      ['Check the consent state at checkout for the affected sample, including the time of any change.', '対象の注文で、決済時点の同意状態と変更時刻を確認してください。'],
      [
        ['consented','Yes, before the purchase','購入前に許可を確認済み'],
        ['paused','No, it was declined or pending','拒否または未選択'],
        ['unclear','The consent history is unclear','同意の履歴が不明']
      ]),
    paused: lead(
      ['Separate orders by consent', '同意状態別に注文を分ける'],
      ['A store can accept an order while its analytics tags stay off. Those orders can explain a gap.', '注文が成立していても、計測が停止していれば件数に差が出ます。'],
      ['Compare purchases eligible for measurement with the report. Keep declined and pending cases separate. Never replay their events.', '計測の対象となる注文とレポートを比較します。拒否・未選択の注文は別に集計し、再送しません。'],
      ['If eligible orders still differ, follow one permitted test order from checkout to the report.', '対象の注文だけでも差が残る場合は、許可済みのテスト注文を1件選び、決済から集計まで追います。'],
      ['/architecture.html','Explore consent','同意と送信先を見る']),
    unclear: lead(
      ['Establish a consent baseline', '同意の条件をそろえる'],
      ['The missing records alone cannot tell you which customers allowed measurement.', '記録がないという事実だけでは、購入者の同意状態はわかりません。'],
      ['Use separate test sessions for pending, declined and permitted states. Compare the timing of consent and checkout against the intended policy.', '未選択・拒否・許可のテストを別々のセッションで行い、同意と決済の順序を仕様と照合します。'],
      ['Record when the first allowed request appears. Keep past orders with unknown consent unclassified.', '最初に送信が許可された時点を記録します。過去の同意状態が不明な注文は未判定のまま扱います。'],
      ['/architecture.html','Trace the consent check','同意判定を追う']),
    consented: ask(
      ['Where does the first gap appear?', '最初に差が出るのはどこですか？'],
      ['Match a synthetic order ID in the store ledger, the network capture and the report. Compare the purchase event itself.', 'テスト用の注文 ID を台帳・通信記録・レポートで突き合わせ、購入イベントの有無を比べます。'],
      [
        ['skipped','One checkout route sends no purchase request','特定の決済方法だけ購入リクエストがない'],
        ['payload','The request lacks the purchase event or ID','リクエストに購入イベントか注文 ID がない'],
        ['report','The complete request succeeded, but the order is absent','必要な項目を送信し正常応答もあるが、集計に出ない'],
        ['capture','I have no matching capture yet','該当する通信記録がない']
      ]),
    skipped: lead(
      ['Compare the checkout rules', '決済方法ごとのルールを比較する'],
      ['One route works. The other may skip the confirmation event or fail a condition before the tag sends.', '片方だけ送信される場合、もう片方では購入完了イベントが発生していないか、タグの条件を満たしていない可能性があります。'],
      ['Place one synthetic order per route. Compare the confirmation event, rule conditions and send action in order. Change only the first point that differs in a test build.', '決済方法ごとにテスト注文を1件作成。完了イベント、ルール条件、送信処理の順で比べ、最初に差が出た箇所だけを検証環境で修正します。'],
      ['Verify one purchase per order ID in both captures and reports. Reload each receipt to check for repeats. Past orders still need a separate review.', '通信と集計の両方で注文 ID ごとに購入が1回あることを確認し、明細の再読み込みで重複しないか試します。過去の注文は別に調べます。'],
      ['/lab/tags.html','Test the rule','ルールを検証する']),
    payload: lead(
      ['Trace the field mapping', '項目のマッピングを追う'],
      ['A request can carry a page view while leaving out the purchase details.', '通信があっても、ページビューだけで購入情報を含まない場合があります。'],
      ['Compare the same test order in the data layer, the tag action and the outgoing payload. Find where the purchase marker or order ID disappears.', '同じテスト注文でデータレイヤー、タグの処理、送信内容を比較し、購入の印か注文 ID が消える箇所を探します。'],
      ['Retest with a new ID. Check its value, purchase count and amount in the request and matching report.', '新しい ID で再検証し、送信内容と対象のレポートで ID、購入件数、金額を照合します。'],
      ['/lab/migration.html','Compare purchase fields','購入項目を比較する']),
    report: ask(
      ['Have you matched the destination and time window?', '送信先と集計期間は一致していますか？'],
      ['Check the suite or datastream mapping, time zone and active filters. An HTTP response covers only the request.', 'レポートスイートやデータストリームの対応、タイムゾーン、フィルターを確認します。HTTP 応答だけでは集計結果はわかりません。'],
      [
        ['scope','A setting differs or is unverified','異なる設定や未確認の項目がある'],
        ['processing','They match, and the processing window has passed','一致しており、想定される処理時間も経過した']
      ]),
    scope: lead(
      ['Align the reporting scope', '集計条件を合わせる'],
      ['A test event may belong to a different environment or calendar day.', 'テストイベントが別の環境や別の日に集計されている可能性があります。'],
      ['Trace the request to its intended suite, convert its time to the report time zone and remove filters from a copy of the panel.', '意図したレポートスイートまで送信経路を追い、送信時刻を集計側の時刻に換算し、パネルを複製してフィルターを外します。'],
      ['Look for the one test order. Reapply each filter separately to identify which setting changes the result.', '対象のテスト注文を探し、フィルターを1つずつ戻して結果が変わる条件を特定します。'],
      ['/insights.html#date-window','Check date boundaries','日付の境界を見る']),
    processing: lead(
      ['Isolate one unreported order', '未集計の1件を切り出す'],
      ['The gap remains after a complete request. Repeated IDs or downstream processing still need checking.', '送信後も差が残っています。ID の再利用や集計までの処理を確認する必要があります。'],
      ['Compare a reported test ID with an absent one. Check ID reuse and transformations. Preserve the request time, response and report filters with identifiers redacted.', '集計済みと未集計のテスト注文を1件ずつ選び、ID の再利用と変換処理を調べます。識別情報を伏せ、送信時刻、応答、集計条件を記録します。'],
      ['If a fresh, unique test ID is also absent after processing, share the sanitized comparison with the reporting team before resending anything.', '新規の一意なテスト ID も処理後に見つからない場合は、再送前に匿名化した比較結果を集計担当者に共有します。'],
      ['/lab/reconcile.html','Reconcile IDs','注文 ID を照合する']),
    capture: lead(
      ['Capture one reproducible action', '再現できる操作を1回記録する'],
      ['A report total does not show when an event disappeared or repeated.', '合計件数だけでは、どの時点で欠落や重複が生じたかわかりません。'],
      ['In a permitted test session, record one action with the network log preserved across navigation. Inspect locally and remove sensitive fields before sharing.', '計測が許可されたテスト環境で、画面遷移後も通信ログを保持して1回操作します。端末内で確認し、共有前に機密情報を取り除きます。'],
      ['Count matching events inside requests, including any batches. Record times and the destination for a report comparison.', '一括送信も含めてリクエスト内の該当イベントを数え、照合用に時刻と送信先を控えます。'],
      ['/lab/har.html','Inspect a sample HAR','サンプル HAR を調べる']),
    repeat: ask(
      ['How many cart events left the browser?', 'ブラウザからカート追加イベントは何件送信されましたか？'],
      ['Use a single click and one item. Count matching events across all requests for the same destination.', '商品1点、クリック1回で、同じ送信先に送られたすべてのリクエストの該当イベントを数えます。'],
      [
        ['double','Two matching events','2件送信された'],
        ['metric','One event, but two in the report','送信は1件、集計は2件'],
        ['capture','I only have report totals','集計結果しかない']
      ]),
    double: lead(
      ['Trace both send actions', '2回の送信処理を追う'],
      ['Two listeners or overlapping rules can respond to the same interaction.', '同じ操作に複数のリスナーやルールが反応した可能性があります。'],
      ['Compare timestamps, initiating scripts and rules for the two events. Isolate one sender at a time in a test build.', '2件のイベントの時刻、呼び出し元スクリプト、ルールを比較し、検証環境で送信処理を1つずつ試します。'],
      ['A single click should send one event. Two deliberate clicks should still send two, including after navigation.', '画面遷移後も、1回のクリックで1件、意図した2回のクリックで2件が送信されることを確認します。'],
      ['/lab/case-study.html#duplicate','Test duplicate cart additions','カートの重複を調べる']),
    metric: lead(
      ['Check the unit being counted', '数えている単位を確認する'],
      ['One cart operation can involve multiple units. A second source may also record the operation.', '1回のカート追加で複数個の商品を扱うことも、別のデータソースが同じ操作を記録することもあります。'],
      ['Compare event occurrences with quantity and any calculated metric. Group by source and test one action with two units.', 'イベント発生回数、数量、計算指標の定義を比較します。送信元ごとに分け、1回の操作で2点追加して試します。'],
      ['If two independent rows remain for one action, trace each source before changing the browser rule.', '1回の操作に独立した2件の記録が残る場合は、ブラウザ側を変更する前に各データの出所を追います。'],
      ['/reference.html','Review metric definitions','指標の設計を見る']),
    compare: ask(
      ['What differs on the same event sample?', '同じイベントを比較すると、何が違いますか？'],
      ['First align the date range, time zone and filters. Compare event IDs before interpreting the totals.', '期間、タイムゾーン、フィルターを合わせ、合計の意味を調べる前にイベント ID を比較します。'],
      [
        ['identity','People or unique visitors','ユーザー数またはユニーク訪問者数'],
        ['sessions','Sessions or visits','セッション数または訪問回数'],
        ['rows','The underlying event rows differ or are unknown','元のイベント自体が異なる、または未確認']
      ]),
    identity: lead(
      ['Compare identity definitions', '人物を識別する条件を比較する'],
      ['One signed-in customer can generate events on several devices. The chosen ID changes how those rows group together.', '同じ会員が複数端末を使うと、採用する ID によって同じ人物として扱われる範囲が変わります。'],
      ['Follow one test account across two devices. Compare the device IDs, sign-in times and person ID selected for the connection.', '1つのテストアカウントを2台で使い、端末 ID、ログイン時刻、接続で選択した人物 ID を照合します。'],
      ['Recount distinct IDs under each rule and account for any rows missing an ID. Repeat with a shared device.', '各ルールで異なる ID の数を数え直し、ID がない行の扱いも確認します。共用端末でも繰り返します。'],
      ['/lab/compare.html','Compare identity counts','人数を比較する']),
    sessions: lead(
      ['Locate the session boundary', 'セッションの境界を探す'],
      ['An inactivity gap or a reset event may split the same journey at a different point.', '無操作時間やセッションを区切るイベントにより、同じ行動履歴でも区切りが変わります。'],
      ['Sort one person’s events by time. Mark each gap and each reset event, then apply both session rules to the same rows.', '1人分のイベントを時刻順に並べ、間隔と区切りのイベントに印を付け、同じデータに両方の条件を適用します。'],
      ['Find the first event assigned to different sessions. Verify that the event count stays stable as session totals change.', '最初に所属セッションが変わるイベントを探し、セッション数が変わってもイベント数が同じかを確認します。'],
      ['/lab/data-view.html','Test session settings','セッション設定を試す']),
    rows: lead(
      ['Reconcile events before counting people', '人数を数える前にイベントを突き合わせる'],
      ['A missing input can change both people and session totals.', '元のイベントが欠けると、人数とセッション数の両方に影響します。'],
      ['Compare a small set of synthetic event IDs at collection, dataset ingestion and the CJA connection. Confirm that each source is included.', '少数のテストイベント ID を計測時、データセット取り込み時、CJA 接続で照合し、各ソースが含まれるか確認します。'],
      ['Identify the first missing or repeated ID. If the same events reach both reports, compare identity and session rules next.', '最初に欠損または重複する ID を特定します。両方に同じイベントが届いていれば、人物とセッションの定義を比較します。'],
      ['/lab/flow.html','Follow a test event','イベントを追う']),
    credit: ask(
      ['What stayed the same?', '変わらなかったのはどの項目ですか？'],
      ['Compare matched orders using the same currency, filters and reporting window.', '通貨、フィルター、集計期間を合わせ、同じ注文を比較します。'],
      [
        ['model','Order totals and channel labels match','注文の合計とチャネル名は同じ'],
        ['labels','Totals match, but some channel labels changed','合計は同じだが、一部のチャネル名が変化'],
        ['amount','Order IDs or amounts differ or are unverified','注文 ID や金額が違う、または未確認']
      ]),
    model: lead(
      ['Replay a single conversion', '1件の購入で配分を再現する'],
      ['Several channels may qualify for one sale. A change in model or lookback window can move the credit.', '1件の売上に複数のチャネルが関係していると、モデルや対象期間の変更で配分が動きます。'],
      ['List the touchpoints before a single purchase. Keep the window fixed and vary only the model. Then hold the model fixed and vary the window.', '購入前の接点を列挙し、対象期間を固定してモデルだけを変えます。次にモデルを固定して期間だけを変えます。'],
      ['Check whether the same channel gains and losses appear for that order. Include unattributed amounts in the comparison.', 'その注文で同じチャネルの増減が再現するかを確認します。配分先がない金額も比較に含めます。'],
      ['/lab/attribution.html','Compare attribution models','配分モデルを比較する']),
    labels: lead(
      ['Compare the classification rules', '分類ルールを比較する'],
      ['A campaign code can appear under a different label after a mapping change.', 'マッピング変更後に同じキャンペーンコードが別の分類名で表示される場合があります。'],
      ['Pick one stable code. Compare its old and new mapping and the filters that use those labels.', '同一のコードを1つ選び、新旧の対応表と分類名を使うフィルターを比較します。'],
      ['Count the orders by raw code, then by each label. Identify which order IDs moved into or out of the segment.', '元のコード別、分類名別に件数を集計し、セグメントに出入りした注文 ID を特定します。'],
      ['/lab/classification.html','Test classification changes','分類変更を試す']),
    amount: lead(
      ['Rebuild the order total', '注文単位で合計を再計算する'],
      ['Missing and repeated orders can cancel out in the count while shifting revenue.', '欠損と重複が相殺されると、件数が同じでも売上は変わります。'],
      ['Match IDs and amounts before splitting by channel. Count missing and duplicate rows separately and compare currencies and refunds.', 'チャネルで分ける前に ID と金額を突き合わせ、欠損と重複を別々に数え、通貨と返金も比べます。'],
      ['Compare channel credit only after reconciling the same orders and net revenue.', '同じ注文と純売上が一致してからチャネル配分を比較します。'],
      ['/lab/reconcile.html','Match orders','注文を突き合わせる']),
    offer: ask(
      ['What did the permitted test session receive?', '許可済みのテストで何が返りましたか？'],
      ['Use a known test audience and compare the requested scope with the returned offers.', '条件がわかっているテスト対象者を使い、リクエストしたスコープと返ったオファーを比べます。'],
      [
        ['capture','No request, or no capture available','リクエストがない、または記録がない'],
        ['eligibility','A response with no matching offer','応答はあるが該当オファーがない'],
        ['display','The expected offer arrived but was invisible','期待したオファーが返ったが画面に出ない']
      ]),
    eligibility: lead(
      ['Check the requested audience and scope', '対象者とスコープを確認する'],
      ['A response can contain no matching offer for a particular audience or location.', '対象者や表示場所の条件によって、応答に該当オファーが含まれないことがあります。'],
      ['Compare the test environment, activity dates, requested scope and audience rules with a known eligible test profile.', 'テスト環境、アクティビティ期間、要求スコープ、対象者条件を、適合が確認できているテストプロファイルと照合します。'],
      ['Check for the expected offer in the response before investigating page rendering.', 'ページ描画を調べる前に、期待するオファーが応答に含まれることを確かめます。'],
      ['/lab/target/xt.html','Review audience targeting','対象者の設定を見る']),
    display: lead(
      ['Follow the offer into the page', 'オファーが画面に反映されるまでを追う'],
      ['Content may arrive before its container exists, or a later page update may replace it.', '表示先ができる前にコンテンツが届いたり、後続の更新で上書きされたりする可能性があります。'],
      ['Compare the returned offer, target element and render time in a test view. Observe the same element after any route change.', 'テスト画面で返されたオファー、表示先の要素、描画時刻を比較します。画面遷移後も同じ要素の状態を調べます。'],
      ['Verify visible content and any expected display notification separately. Confirm reporting in its own step.', '実際の表示と必要な表示通知を別々に検証し、レポートへの反映も別途確認します。'],
      ['/lab/web-sdk.html#offer-title','Compare offer displays','オファー表示を比較する'])
  };

  const example = ['missing','consented','skipped'];
  function session() {
    const answers = [];
    function current() {
      const key = answers.length ? answers[answers.length-1].choice[0] : 'start';
      return tree[key];
    }
    function choose(next) {
      const node = current();
      const choice = node.choices?.find(row=>row[0] === next);
      if (choice) answers.push({node, choice});
      return Boolean(choice);
    }
    function rewind(index) {
      if (Number.isInteger(index) && index >= 0 && index < answers.length) answers.length=index;
    }
    return {current, choose, rewind, answers};
  }
  if (typeof document === 'undefined') {
    module.exports = {tree,session,example};
    return;
  }
  const run = session();
  const get = name=>document.getElementById('tr-'+name);
  const text = (...labels)=>window.LabUI.text(...labels);
  const set = (id, label)=>{get(id).textContent = label;};
  function button(handler) {
    const el=document.createElement('button');
    el.type='button';
    el.addEventListener('click',()=>{handler();render(true);});
    return el;
  }
  function render(move = false) {
    const node=run.current(), count=run.answers.length;
    const result=!!node.link;
    set('step',result ? text('Next check','次の確認項目') : text('Question ','質問 ')+String(count+1).padStart(2,'0'));
    set('title',text(...node.title));
    set('note',text(...node.note));
    get('controls').hidden=!count;
    get('reset').hidden=count<2;
    get('actions').hidden=!result;
    get('print').hidden=!result;
    get('options').replaceChildren();
    if (result) {
      set('test',text(...node.test));
      set('check',text(...node.check));
      const [url,en,ja]=node.link;
      get('lab').href=url;
      set('lab',text(en,ja)+' →');
    } else {
      node.choices.forEach(([next,en,ja],i)=>{
        const el=button(()=>run.choose(next));
        el.dataset.next=next;
        const letter=document.createElement('span');
        letter.setAttribute('aria-hidden','true');
        letter.textContent=String.fromCharCode(65+i);
        el.append(letter,text(en,ja));
        get('options').append(el);
      });
    }
    get('example').hidden=!!count;
    get('history').hidden=!count;
    set('caption',count ? text('Evidence','確認した内容') : text('Sample case','架空の事例'));
    set('side-title',count ? text('Your answers','回答の記録') : text('17 missing orders','消えた17件の注文'));
    get('path').replaceChildren();
    run.answers.forEach(({node,choice},i)=>{
      const item=document.createElement('li');
      const el=button(()=>run.rewind(i));
      const q=document.createElement('span'), a=document.createElement('strong');
      q.textContent=text(...node.title);
      a.textContent=text(choice[1],choice[2]);
      el.append(q,a);
      item.append(el);
      get('path').append(item);
    });
    if (move) {
      get('title').focus({preventScroll:true});
      get('grid').scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  get('sample').addEventListener('click',()=>{
    run.rewind(0);
    example.forEach(run.choose);
    render(true);
  });
  get('back').addEventListener('click',()=>{run.rewind(run.answers.length-1);render(true);});
  get('reset').addEventListener('click',()=>{run.rewind(0);render(true);});
  get('print').addEventListener('click',()=>window.print());
  document.addEventListener('lab:language',()=>render());
  get('grid').hidden=false;
  render();
})();
