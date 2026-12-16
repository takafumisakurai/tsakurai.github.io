// All evidence is fictional. Each case describes a completed, isolated test
// batch, including the site's own rules for consent and replay.
(() => {
  'use strict';
  const sources = [
    ['Network', '通信'], ['Data Layer', 'データレイヤー'], ['Adobe Tags', 'Adobe Tags'],
    ['Consent', '同意'], ['Analytics', 'Analytics']
  ];
  // The rows are simulated trace excerpts. Captions and diagnoses explain the
  // exact assumptions of this implementation in both languages.
  const cases = [
    {
      title: ['Missing Purchase', '消えた購入'],
      story: ['The store confirmed 100 orders. Adobe Analytics shows 83. Which step accounts for the missing 17?',
        '注文管理システムでは100件の注文が確定しました。Adobe Analytics では83件です。残りの17件はどこで抜けたのでしょうか。'],
      metrics: [[100,'Confirmed orders','確定した注文'],[83,'Reported orders','レポートの注文']],
      evidence: [
        { rows: [['events','purchase'],['standard','83 requests · 83 HTTP 200'],['express','0 requests']],
          note: ['The capture covers both checkout flows from first load until the thank-you page closed.', '通常購入と簡易購入の両方で、最初の読み込みから完了画面を閉じるまで記録しました。'] },
        { rows: [['order_complete','100'],['checkoutType','standard × 83\nexpress × 17'],['orderId','100 unique']],
          note: ['The application emits one completion event for each confirmed order.', '注文確定のたびに、アプリが完了イベントを1回記録しています。'] },
        { rows: [['Trigger','order_complete × 100'],['Condition',"checkoutType === 'standard'"],['Send action','83 run · 17 skipped']],
          note: ['This is the only purchase rule. Both flows should be measured when permission exists.', '購入ルールはこの1つです。同意があれば両方の購入方法を計測する設計です。'] },
        { rows: [['Before checkout','100 granted'],['Pending','0'],['Denied','0']],
          note: ['Permission was already in place before every order.', '100件とも注文前に計測への同意がありました。'] },
        { rows: [['Orders','83'],['standard','83'],['express','0']],
          note: ['All requests targeted the same report suite. Processing is complete and no segment is applied.', '送信先は同一のレポートスイートです。処理は完了しており、セグメントは未適用です。'] }
      ],
      hint: ['Compare checkoutType in the data layer with the rule condition.', 'データレイヤーの checkoutType とルールの条件を比べてみましょう。'],
      choices: [
        [['The store omitted 17 completion events.', 'ストア側で完了イベントを17件記録し忘れた。'],
          ['The data layer contains all 100 unique orders, including 17 express orders.', 'データレイヤーには簡易購入17件を含む、重複のない100件の注文があります。']],
        [['The purchase rule filters out express checkout.', '購入ルールの条件で簡易購入が対象から外れた。'],
          ['The rule received 100 events but required standard checkout. The 17 express orders never produced a purchase request.', 'ルールは100件を受け取りましたが、通常購入だけが条件を満たしました。簡易購入17件は購入リクエストを送る前に除外されました。']],
        [['Analytics is still processing 17 purchase hits.', '購入ヒット17件がまだ集計されていない。'],
          ['The browser tried to send only 83 purchase requests. Waiting for processing will not recover the other 17.', 'ブラウザが送信を試みた購入リクエストは83件だけです。残りの17件は待っても反映されません。']]
      ],
      correct: 1,
      steps: [
        ['Place one test order through each checkout flow and trace its order ID.', '検証環境で両方の購入方法を1回ずつ試し、注文IDを追跡します。'],
        ['Include both checkout types in the test rule while keeping the consent check.', '同意条件を保ったまま、テスト用ルールに両方の購入方法を含めます。'],
        ['Check that the browser sends one purchase request per order. After processing, compare the Orders metric with the store records.', '注文ごとに購入リクエストが1回だけ送信されることを確認し、集計後に台帳とレポートの注文件数を照合します。']
      ]
    },
    {
      title: ['Double Add', 'カート追加が2倍'],
      story: ['A shopper adds one item with each click. The cart changes 24 times but Analytics counts 48 additions. Where did the second hit come from?',
        'クリックごとに商品を1点追加しました。カートの更新は24回、Analytics の「カートへの追加」は48回です。2件目のヒットはどこから来たのでしょうか。'],
      metrics: [[24,'Cart updates','カートの更新'],[48,'Cart additions','計測された追加']],
      evidence: [
        { rows: [['Add #07 · +0 ms','legacy-cart.js → scAdd · 200'],['Add #07 · +9 ms','Tags → scAdd · 200'],['Total','24 pairs · 48 requests']],
          note: ['Each pair has the same product and click ID but different initiators. Both requests succeeded.', '各ペアの商品とクリックIDは同一で、送信元の処理が異なります。両方とも正常応答を受けています。'] },
        { rows: [['click','24 unique'],['cart_add','24'],['quantity delta','+1 per click']],
          note: ['Each click produced one cart update and one data-layer event.', '1クリックにつきカートの更新とデータレイヤーへの記録は各1回です。'] },
        { rows: [['Trigger','cart_add'],['Action','send scAdd'],['Execution count','24']],
          note: ['The tag rule runs once per addition. Scripts outside the tag library are absent from this log.', 'タグのルールは追加ごとに1回実行されます。このログにはタグ管理外の処理は含まれません。'] },
        { rows: [['At click','24 granted'],['Choice changes','0'],['Queued replays','0']],
          note: ['All shoppers had already allowed measurement. There was no replay after consent.', '全件とも事前に計測が許可されており、同意後の再送はありません。'] },
        { rows: [['Cart additions','48'],['SKU','BOOK-7'],['Report suites','1']],
          note: ['One report suite received all 48 scAdd hits. This exercise counts each addition once per hit.', '1つのレポートスイートに scAdd が48件届きました。この演習では1ヒットにつき追加を1回計上します。'] }
      ],
      hint: ['Look at the two initiators for click #07 in Network.', '通信ログでクリック #07 の送信元を2件とも確認しましょう。'],
      choices: [
        [['Shoppers clicked Add twice for every item.', '利用者が毎回2回ずつボタンを押した。'],
          ['Only 24 unique clicks and 24 changes reached the cart. The extra hits share the original click IDs.', 'クリックIDもカートの更新も24件です。追加のヒットは元と同じクリックIDを持ちます。']],
        [['The Adobe Tags rule ran twice per click.', 'Adobe Tags の同じルールが毎回2回実行された。'],
          ['The rule ran 24 times. In Network, only one request in each pair came from Tags.', 'ルールの実行は24回です。通信ログで各ペアのうち Tags から送られたのは1件だけです。']],
        [['A legacy script and Tags both sent scAdd.', '既存スクリプトと Tags がそれぞれ scAdd を送信した。'],
          ['Two scripts tracked the same cart update. In the sample, the legacy script sent the first hit and Tags sent another nine milliseconds later.', '1回のカート更新を2つの処理が計測しました。例では既存処理が送信した9ミリ秒後に Tags も送信しています。']]
      ],
      correct: 2,
      steps: [
        ['Trace both initiators for one click in the network inspector.', '通信パネルで1クリックに対応する2件の送信元を確認します。'],
        ['In a test build, keep Tags as the sole sender and disable only the duplicate call in the legacy handler.', '検証版では Tags の送信を残し、既存処理内の重複する送信だけを止めます。'],
        ['Repeat 24 clicks. Expect 24 cart changes, 24 scAdd hits and 24 reported additions.', '24回クリックし、カート更新、scAdd ヒット、集計上の追加がそれぞれ24件になるか確認します。']
      ]
    },
    {
      title: ['Lost Campaign', '消えた流入コード'],
      story: ['Forty people visit the site for the first time through a newsletter link. Only 12 visits have the tracking code spring. What sets the other 28 apart?',
        'メールのリンクから40人が初めてサイトを訪れました。トラッキングコード spring が付いた訪問は12件です。残り28件との違いを探しましょう。'],
      metrics: [[40,'Newsletter visits','メール経由の訪問'],[12,'Visits with spring','spring が付いた訪問']],
      evidence: [
        { rows: [['Landing hits','40 · HTTP 200'],['Campaign value','spring × 12'],['Campaign omitted','28']],
          note: ['The landing hit arrived for every visit. Inspect the field that differs between the two groups.', 'どの訪問でも最初のヒットは届いています。2グループで異なる項目に着目してください。'] },
        { rows: [['Email link A','/shop?cid=spring × 12'],['Email link B','/shop?utm_campaign=spring × 28'],['Redirects','0']],
          note: ['The landing page captured these query strings intact before the rule ran.', 'どちらのクエリ文字列もそのままランディングページに届き、ルール実行前に記録されました。'] },
        { rows: [['Read parameter','cid'],['Destination','s.campaign'],['Fallback','none']],
          note: ['The site’s rule reads one query parameter. No other rule sets Tracking Code.', 'このサイトのルールが読み取るクエリパラメーターは1つだけです。ほかにトラッキングコードを設定する処理はありません。'] },
        { rows: [['Before landing','40 granted'],['At landing','40 granted'],['Denied','0']],
          note: ['Every test browser allowed collection before the first hit.', 'すべての検証用ブラウザで初回ヒットの前に計測が許可されていました。'] },
        { rows: [['Visits','40'],['Tracking Code · spring','12'],['No value','28']],
          note: ['The batch starts with empty visitor histories. There is no prior campaign to carry over.', '検証開始時点で訪問者の履歴は空です。過去のキャンペーンの持ち越しはありません。'] }
      ],
      hint: ['Compare the query keys on email links A and B with the exact key used by Tags.', 'メール内のリンクA・Bのパラメーター名と、Tags が読む名前を照合しましょう。'],
      choices: [
        [['The rule reads cid only. Link B uses utm_campaign.', 'ルールは cid だけを参照し、リンクBは utm_campaign を使っている。'],
          ['The 28 visits on link B have a campaign value under a different key. Their hits arrived without s.campaign.', 'リンクBを経由した28件の訪問では、別のキーにキャンペーンの値が入っています。ヒット自体は届きましたが、s.campaign が空でした。']],
        [['A redirect removed the code from link B.', 'リダイレクトでリンクBのコードが消えた。'],
          ['There were no redirects. The landing record still includes utm_campaign=spring.', 'リダイレクトはなく、ランディング時の記録に utm_campaign=spring が残っています。']],
        [['The second group declined analytics.', 'リンクBの利用者が計測を拒否した。'],
          ['All 40 visits had permission and sent a landing hit. A single reporting field differs.', '40訪問とも同意済みでランディングヒットを送信しました。差があるのは計測項目です。']]
      ],
      correct: 0,
      steps: [
        ['Open both newsletter links with clean test profiles and inspect the query keys.', '履歴のない検証用プロファイルで両方のリンクを開き、クエリのキーを調べます。'],
        ['Agree on one campaign key or map both keys with an explicit precedence rule.', '利用するキーを統一するか、両方のキーを扱うときの優先順位を決めます。'],
        ['Verify the campaign field on the first hit, then compare Visits by Tracking Code.', '初回ヒットにコードが入ったことを確かめ、トラッキングコード別の訪問数を比較します。']
      ]
    },
    {
      title: ['Quiet Checkout', '届かない決済開始'],
      story: ['Twenty people began checkout and all eventually chose to allow measurement. Why are there just 12 checkout starts in the report?',
        '20人が決済を開始し、最終的に全員が計測を許可しました。レポートの決済開始はなぜ12件なのでしょうか。'],
      metrics: [[20,'Checkout starts','実際の決済開始'],[12,'Reported starts','計測された決済開始']],
      evidence: [
        { rows: [['Checkout hits','12 · HTTP 200'],['Failed requests','0'],['Sample B · 14:08:07','page view only']],
          note: ['The other eight visitors have page views later in their sessions, but their logs show no checkout requests.', '残りの8人のログには、その後のページビューは記録されていますが、決済開始リクエストはありません。'] },
        { rows: [['checkout_start','20'],['Sample B · 14:08:02','checkout_start'],['Sample B · 14:08:07','page_view']],
          note: ['Each person started checkout once. The application records the action locally before deciding whether to send it.', '決済開始は各人1回です。このアプリは操作をローカルに記録してから送信可否を判断します。'] },
        { rows: [['Trigger','checkout_start × 20'],['Site gate','consent === granted'],['Queue / replay','off / off']],
          note: ['This demo site checks permission at the moment of action. Its policy discards any blocked action.', 'この架空サイトは操作時点で許可を確認し、その時点で送信できない操作は破棄する設計です。'] },
        { rows: [['At checkout','12 granted · 8 pending'],['Sample B · 14:08:05','pending → granted'],['At session end','20 granted']],
          note: ['Sample B is one of the eight visitors who made their choice after starting checkout.', 'サンプルBは決済開始後に同意を選んだ8人のうちの1人です。'] },
        { rows: [['Checkouts','12'],['Visits with page views','20'],['Segment','none']],
          note: ['The report includes all processed visits for the batch. A later page view can appear without an earlier checkout.', '処理済みの全訪問を対象にしています。後のページビューがあっても、先の決済開始が記録されているとは限りません。'] }
      ],
      hint: ['Place the three timestamps for sample B in order. What was the consent status at 14:08:02?', 'サンプルBの3つの時刻を並べてみましょう。14:08:02 の時点の同意状態は何ですか。'],
      choices: [
        [['Eight checkout requests failed during delivery.', '8件の決済開始リクエストが通信エラーになった。'],
          ['The log shows only 12 attempts, all successful. Inspect what prevented the other sends.', '通信を試みたのは12件で、すべて正常応答です。他の8件で送信前に何が起きたか確認しましょう。']],
        [['Eight visitors started checkout before giving consent, so the site discarded those events.', '8件は同意前の操作で、このサイトでは後から送信しない。'],
          ['In sample B, checkout began at 14:08:02. The visitor gave consent three seconds later. Under this site’s rule, that order of events explains all eight missing checkout starts.', 'サンプルBでは14:08:02に決済を開始し、3秒後に同意しました。このサイトのルールに照らすと、同意前に操作した8人分の差と一致します。']],
        [['The rule missed eight checkout events in the data layer.', 'ルールがデータレイヤーの決済開始を8件取りこぼした。'],
          ['Tags received all 20 triggers. The later permission check determined which ones could be sent.', 'Tags は全20件を受け取っています。その後の同意判定で送信対象が決まりました。']]
      ],
      correct: 1,
      steps: [
        ['Compare the action and consent timestamps in the same test session.', '同一の検証セッションで操作時刻と同意時刻を比べます。'],
        ['Test pending, declined and granted states separately. Confirm the configured policy for each.', '未選択、拒否、許可を別々に再現し、各状態で設定どおりに動くか確認します。'],
        ['Compare the 12 eligible starts with the 12 reported ones. Preserve the consent gate and no-replay policy.', '同意判定と再送しない方針を保ち、計測対象の12件とレポートの12件を照合します。']
      ]
    },
    {
      title: ['Midnight Split', '日付の境界'],
      story: ['A store exported 12 orders for June 10. Analytics shows nine for that date. Can you account for three orders without sending anything again?',
        '6月10日分のデータを出力すると、注文は12件ありました。同日の Analytics のレポートでは9件です。再送せずに残り3件の行方を説明できますか。'],
      metrics: [[12,'June 10 · Store export','6月10日 · 注文出力'],[9,'June 10 · Analytics','6月10日 · Analytics']],
      evidence: [
        { rows: [['Purchase hits','12 · HTTP 200'],['06/10 · 00:00–14:59 UTC','9'],['06/10 · 15:00–23:59 UTC','3']],
          note: ['Requests were sent at the order times. One of the last three was sent at 16:30 UTC.', '購入時刻と送信時刻は同じです。最後の3件のうち1件は UTC 16:30 に送信されました。'] },
        { rows: [['Export zone','UTC'],['Orders','12 unique IDs'],['Last three · 06/10','16:30 · 18:15 · 22:00 UTC']],
          note: ['The test contains only these 12 orders. The store groups them by the UTC calendar date.', '検証データはこの12件だけです。ストアは UTC の暦日ごとに集計します。'] },
        { rows: [['Trigger','order_complete × 12'],['Send action','purchase × 12'],['purchaseID','12 unique values']],
          note: ['Every purchase used a distinct order identifier in the same report suite.', '12件すべて別々の注文IDで同じレポートスイートへ送信しました。'] },
        { rows: [['Before checkout','12 granted'],['Pending','0'],['Denied','0']],
          note: ['Permission was granted for every order before measurement.', '全注文とも計測前に同意を取得しています。'] },
        { rows: [['Suite time zone','Asia/Tokyo · UTC+09:00'],['06/10 · Orders','9'],['06/11 · Orders','3']],
          note: ['Both days have finished processing. This report uses the report suite’s local calendar.', 'どちらの日も処理は完了しています。このレポートはレポートスイートに設定した現地の日付を使います。'] }
      ],
      hint: ['Add nine hours to 16:30 UTC on June 10. Which date does the Tokyo report show?', '6月10日の UTC 16:30 に9時間を足すと、東京の日付はいつでしょうか。'],
      choices: [
        [['The last three purchases reused an order ID.', '最後の3件で同じ注文IDを使い回した。'],
          ['The tag log lists 12 distinct purchase IDs. Check both dates in the report.', 'タグの記録には12種類の購入IDがあります。レポートの両日を確認してください。']],
        [['Three orders are still waiting for a successful request.', '3件はまだ正常に送信されていない。'],
          ['All 12 requests got a response, and both reporting days together account for all 12 orders.', '12件とも正常応答を受け、レポートの2日分を足すと12件になります。']],
        [['Three orders placed on June 10 in UTC fall on June 11 in Tokyo.', 'UTC では6月10日の注文のうち、3件が東京時間では翌日になる。'],
          ['June 10 at 15:00 UTC is June 11 at 00:00 in Tokyo. The three later purchases appear on June 11, matching the two-day total of 12.', 'UTC の6月10日15時は東京の6月11日0時です。それ以降の3件は11日に集計され、2日分の合計は12件で一致します。']]
      ],
      correct: 2,
      steps: [
        ['Confirm the time zone of each system and inspect an order near the date boundary.', '各システムのタイムゾーンを確認し、日付境界付近の注文を調べます。'],
        ['Regroup the export in Tokyo time. For example, 16:30 UTC becomes 01:30 the next day.', '出力した注文データを東京時間で集計し直します。例えば UTC 16:30 は翌日1:30です。'],
        ['Compare the same time period and verify that the two daily counts of nine and three account for all 12 orders. Leave the suite settings and collected data intact.', '期間をそろえて9件と3件の内訳を照合します。スイート設定や収集済みのデータはそのままにします。']
      ]
    }
  ];

  const el = key => document.getElementById('case-' + key);
  const say = window.LabUI.text;
  const number = index => String(index + 1).padStart(2, '0');
  const fresh = () => ({source:0, viewed:new Set([0]), selected:null, checked:false, hint:false});
  const progress = cases.map(fresh);
  const solved = i => progress[i].checked && progress[i].selected === cases[i].correct;
  const pickers = cases.map((item,i) => el(i + 1));
  const letters = ['a','b','c'];
  function part(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function indexFromHash() {
    const match = /^#case-([1-5])$/.exec(location.hash);
    return match ? Number(match[1]) - 1 : 0;
  }
  let current = indexFromHash();

  function renderProgress() {
    const count = cases.filter((item,i) => solved(i)).length;
    el('count').textContent = say(count + ' / 5 solved', '正解 ' + count + ' / 5 件');
    el('progress').value = count;
    el('picker').setAttribute('aria-label', say('Choose a case','ケース選択'));
    pickers.forEach((button,i) => {
      const title = say(...cases[i].title);
      button.replaceChildren(part('b',number(i)), part('span',title));
      button.setAttribute('aria-label', number(i) + ' · ' + title + (solved(i) ? say(' · solved',' · 正解済み') : ''));
      button.dataset.solved = String(solved(i));
      if (i === current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    return count;
  }

  function renderBrief(item) {
    el('id').textContent = say('Case ', 'ケース ') + number(current) + ' / 05';
    el('title').textContent = say(...item.title);
    el('story').textContent = say(...item.story);
    const max = Math.max(...item.metrics.map(([n]) => n));
    el('comparison').replaceChildren(...item.metrics.map(([n,en,ja]) => {
      const row = part('div',undefined,'case-metric');
      const scale = part('span',undefined,'case-scale');
      const bar = part('i');
      bar.style.width = (100 * n / max) + '%';
      scale.setAttribute('aria-hidden','true');
      scale.append(bar);
      row.append(part('span',say(en,ja)),part('strong',String(n)),scale);
      return row;
    }));
  }

  function selectSource(i) {
    const record = progress[current];
    record.source = i;
    record.viewed.add(i);
    tabs.forEach(({button,panel},j) => {
      button.setAttribute('aria-selected',String(i === j));
      button.tabIndex = i === j ? 0 : -1;
      panel.hidden = i !== j;
    });
    const n = record.viewed.size;
    el('viewed').textContent = say(n + ' / 5 opened', n + ' / 5 件を確認');
  }
  const tabs = sources.map((source,i) => {
    const button = part('button');
    const panel = part('div');
    button.type = 'button';
    button.id = 'case-tab-' + i;
    panel.id = 'case-panel-' + i;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',panel.id);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',button.id);
    panel.tabIndex = 0;
    button.addEventListener('click',() => selectSource(i));
    button.addEventListener('keydown',event => {
      const n = sources.length;
      const moves = {Home:0, End:n-1, ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n};
      if (!Object.hasOwn(moves,event.key)) return;
      event.preventDefault();
      const next = moves[event.key];
      selectSource(next);
      tabs[next].button.focus();
    });
    el('tabs').append(button);
    el('panels').append(panel);
    return {button,panel};
  });

  function renderEvidence(item, record) {
    tabs.forEach(({button,panel},i) => {
      button.textContent = say(...sources[i]);
      const {rows,note} = item.evidence[i];
      const list = part('dl');
      rows.forEach(([key,value]) => {
        const line = part('div');
        line.append(part('dt',key),part('dd',value));
        list.append(line);
      });
      panel.replaceChildren(list,part('p',say(...note),'lab-note'));
    });
    selectSource(record.source);
    el('hint').textContent = say(...item.hint);
    el('hint').hidden = !record.hint;
    el('help').setAttribute('aria-expanded',String(record.hint));
    el('help').textContent = record.hint ? say('Hide hint','ヒントを隠す') : say('Show hint','ヒントを見る');
  }
  function render() {
    const item = cases[current];
    const record = progress[current];
    const count = renderProgress();
    renderBrief(item);
    renderEvidence(item,record);
    letters.forEach((letter,i) => {
      el('choice-' + letter).textContent = say(...item.choices[i][0]);
      el(letter).checked = record.selected === i;
      el(letter).disabled = record.checked;
    });
    el('feedback').hidden = !record.checked;
    el('check').hidden = record.checked;
    el('check').disabled = record.selected === null;
    el('retry').hidden = !record.checked;
    el('next').hidden = !solved(current) || count === cases.length;
    el('resolution').hidden = !solved(current);
    el('practice').hidden = current > 1;
    if (current <= 1) el('practice').href = '/lab/case-study.html#' + (current ? 'duplicate' : 'purchase');
    el('analyzer').hidden = current !== 0;
    el('steps').replaceChildren();
    if (record.checked) {
      const correct = solved(current);
      el('feedback').dataset.correct = String(correct);
      el('verdict').textContent = !correct ? say('Check the evidence again','もう一度資料を確認しましょう')
        : count === cases.length ? say('Correct · All five cases solved','正解 · 5件すべて解決しました')
          : say('Correct · Case solved','正解 · 解決しました');
      el('reason').textContent = say(...item.choices[record.selected][1]);
      if (correct) el('steps').replaceChildren(...item.steps.map(step => part('li',say(...step))));
    }
    el('board').hidden = false;
  }

  function selectCase(i,writeHash) {
    current = i;
    el('confirm').hidden = true;
    render();
    if (writeHash) location.hash = '#case-' + (i+1);
    el('title').focus({preventScroll:true});
    el('brief').scrollIntoView({block:'start'});
  }
  pickers.forEach((button,i) => button.addEventListener('click',() => selectCase(i,true)));
  window.addEventListener('hashchange',() => {
    const i = indexFromHash();
    if (i !== current) selectCase(i,false);
  });
  letters.forEach((letter,i) => el(letter).addEventListener('change',() => {
    if (el(letter).checked && !progress[current].checked) {
      progress[current].selected = i;
      el('check').disabled = false;
    }
  }));
  el('check').addEventListener('click',() => {
    const record = progress[current];
    if (record.selected === null || record.checked) return;
    record.checked = true;
    render();
    el('feedback').focus();
  });
  el('help').addEventListener('click',() => {
    const record = progress[current];
    record.hint = !record.hint;
    renderEvidence(cases[current],record);
  });
  el('retry').addEventListener('click',() => {
    progress[current].selected = null;
    progress[current].checked = false;
    render();
    el('a').focus();
  });
  el('next').addEventListener('click',() => {
    for (let distance = 1; distance < cases.length; distance++) {
      const next = (current + distance) % cases.length;
      if (!solved(next)) return selectCase(next,true);
    }
  });
  el('reset').addEventListener('click',() => {
    el('confirm').hidden = false;
    el('cancel').focus();
  });
  el('cancel').addEventListener('click',() => {
    el('confirm').hidden = true;
    el('reset').focus();
  });
  el('clear').addEventListener('click',() => {
    cases.forEach((item,i) => {progress[i] = fresh();});
    selectCase(0,true);
  });
  document.addEventListener('lab:language',render);
  render();
})();
