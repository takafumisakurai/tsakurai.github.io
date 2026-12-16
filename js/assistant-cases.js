(() => {
  'use strict';
  // Each phase reveals one additional fact. Keep later findings out of earlier prompts.
  const tickets = {
    purchase: {
      id:'01', link:'/lab/case-study.html#purchase',
      source:['Tags · Rules','Tags · ルール','experience-platform/tags/ui/rules'],
      question:['We have 100 confirmed orders, but only 83 in Analytics. Are any orders missing?',
        '100件の注文が確定したのに、Analyticsには83件しか表示されません。残りの注文はどうなったのでしょうか。'],
      facts:[
        ['The store recorded 100 orders. The report shows 83 for the same period.', '同じ期間で比べると、注文台帳には100件、レポートには83件の注文が記録されています。'],
        ['Customers consented to tracking for all 100 orders. The rule covered only standard checkout. The browser sent 83 purchase requests for standard orders and none for the 17 express orders.',
          '100件すべてで計測への同意がありました。ルールは通常購入だけを対象としていたため、通常購入では83件の購入リクエストが送信され、簡易購入の17件では1件も送信されませんでした。'],
        ['The test report showed 100 orders across both checkout methods. Reloading the confirmation page produced no duplicate, and the browser sent nothing without consent. The team has yet to deploy the change or recover the missing events.',
          '検証環境で両方の購入方法を対象にすると、計100件が集計されました。完了画面を再読み込みしても重複はなく、計測を拒否すると送信はありませんでした。本番への反映と過去分の補完はまだ行っていません。']
      ],
      plan:[
        ['Match order IDs to requests for the same window. Break down the difference by checkout method, then compare consent records and tag conditions. Counts alone cannot identify where the 17 orders dropped out.',
          '注文IDと送信記録を同じ期間で突き合わせる。17件の差の内訳を購入方法別に調べ、計測への同意とタグの発火条件を確認する。件数だけではどこで差が生じたか分からない。'],
        ['The rule excludes express checkout before a purchase request is created. Include both paths in a test rule, keep the consent check, then check for one request per order. Repeat the test after reloading the page and again with consent denied.',
          '簡易購入は送信前にルールで除外されている。検証用ルールで通常・簡易の両方を許可し、同意判定は維持する。注文IDごとに1回だけ送信されることを確認する。再読み込み時と計測を拒否した場合の動作も調べる。'],
        ['All 100 test orders matched. Document the consent and reload tests and request approval to release the fix. After release, match new orders by ID. Review the 17 earlier omissions separately.',
          '検証では100件が一致した。同意拒否と再読み込みの結果を記録し、公開承認を経て次の注文をIDごとに照合する。過去の未送信17件の扱いは別に検討する。']
      ],
      reply:[
        ['All 100 orders are in the store records. The report is short by 17. We will match individual order IDs against the tracking records to see where the difference arose.',
          '注文台帳には100件すべてが記録されています。レポートとの差は17件です。どの段階で差が生じたか、注文IDごとに計測記録を照合します。'],
        ['All 100 orders were confirmed. The tracking rule covered only standard checkout, so the browser sent no purchase events for the 17 express orders. We will test both paths and check for duplicate events.',
          '100件すべての注文が確定しています。計測条件が通常購入に限られていたため、簡易購入17件のイベントが送信されませんでした。両方の購入方法を対象に検証し、重複も確認します。'],
        ['After we enabled tracking for express checkout in our test environment, all 100 orders matched the report. Reloading the receipt did not double-count orders. Production is unchanged, and this test did not recover the 17 past events. We will reconcile new orders after approval and release.',
          '検証環境で簡易購入も計測対象に加えたところ、100件すべてがレポートと一致しました。完了画面の再読み込みによる重複もありません。本番環境の設定は変わっておらず、過去の17件もまだ補完されていません。承認を得て本番に反映した後、新しい注文を照合します。']
      ]
    },
    duplicate: {
      id:'02', link:'/lab/case-study.html#duplicate',
      source:['Analytics · Cart additions','Analytics · カート追加','analytics/components/metrics/cart-additions'],
      question:['The cart changed 24 times. Analytics shows 48 additions. Which number can we use?',
        'カート更新は24回ですが、Analyticsではカートへの追加が48回と表示されています。どちらを使えばよいですか。'],
      facts:[
        ['There were 24 cart updates and 48 reported additions in the batch.', '対象期間にカートは24回更新され、レポートにはカートへの追加が48回と記録されました。'],
        ['For each of the 24 click IDs, the cart changed once. Both legacy-cart.js and Adobe Tags sent an scAdd event.',
          '24件のクリックIDを照合すると、どのクリックでもカートの更新は1回でした。一方、既存スクリプトとAdobe TagsがそれぞれscAddを1回ずつ送信していました。'],
        ['We disabled only the legacy tracking call in a test build. The 24 cart updates produced 24 scAdd hits, and the browser sent nothing without consent. Production and historical reports are unchanged.',
          '検証環境で古い計測処理だけを停止すると、更新24回に対しscAddは24件でした。計測を拒否すると送信はありませんでした。本番環境と過去の集計結果は変わっていません。']
      ],
      plan:[
        ['For one update, compare the click ID, change in quantity and sources of the scAdd requests. Check for two handlers, retries and report filters before attributing the extra 24 to one cause.',
          '更新1回についてクリックID、数量の増分、scAddの送信元を照合する。24件の差を説明できるか、二重登録、再送、レポート条件を順に調べる。'],
        ['Two paths send scAdd for the same click. In a test build, keep the cart change and Adobe Tags. Disable the older tracking call only. Repeat the 24 clicks and verify one hit per ID.',
          '同じクリックに対して2つの処理がscAddを送信している。検証環境でカート更新とAdobe Tagsを残し、既存処理の計測呼び出しだけを停止する。24回の操作で各クリックIDにつき1回だけ送信されるか確認する。'],
        ['In the test, each of the 24 updates produced one tracking event. Request review, then recheck click IDs in a new batch after release. Flag the period of double counting for analysts.',
          '検証で更新24回と送信24件が一致した。変更の承認を依頼し、本番への反映後に新しいクリックIDを照合する。過去の二重計上期間は分析担当者に伝える。']
      ],
      reply:[
        ['We see 24 cart updates and 48 reported additions. We will trace one update from the click to the report before recommending which figure to use.',
          'カート更新24回に対し、追加の集計が48回であることを確認しました。利用する数値をご案内する前に、1回の操作がどのように計測されたかを確認します。'],
        ['For this batch, please use the 24 confirmed cart updates. Two tracking processes recorded each click, producing 48 additions. We will test what happens when only Adobe Tags sends events.',
          'この期間は実際の更新回数である24回をご利用ください。同じクリックを2つの処理が記録したため、48回と集計されました。送信元を1つにして検証します。'],
        ['In our test, 24 updates produced 24 tracking events. The cart still works as expected. The change is pending production release, and the previous report still includes duplicate events.',
          '検証環境では、カートが正常に更新され、24回の更新に対して計測イベントが24件だけ送信されました。本番への反映はこれからです。過去のレポートには重複分が残っています。']
      ]
    },
    person: {
      id:'03', link:'/lab/flow.html#person',
      source:['CJA · Connections','CJA · 接続の管理','analytics-platform/using/cja-connections/manage-connections'],
      question:['AEP has 80 events. Why are only 72 in our CJA connection?',
        'AEPには80件ありますが、CJAの接続に追加されたのは72件です。なぜでしょうか。'],
      facts:[
        ['The test dataset contains 80 event rows. CJA added 72 of those rows to the connection.', '同じテスト用バッチで比べると、データセットには80行あり、CJAの接続には72行が追加されています。'],
        ['CJA reports that it skipped eight rows because the field selected as the Person ID was empty on those rows.', '接続の詳細を見ると、Person IDがないため8行がスキップされています。該当する8行では、Person IDに指定した項目が空でした。'],
        ['After we corrected the source mapping in a sandbox, CJA added all 80 rows from a new batch without skipping any. The earlier batch is unchanged.',
          '検証環境で元データのマッピングを修正したところ、新しいバッチの80行はすべて追加され、スキップはありませんでした。元のバッチは変更していません。']
      ],
      plan:[
        ['Match the dataset and time range. Inspect processing status and skipped counts in the connection. Check the configured Person ID path on the eight unmatched rows.',
          'データセットと期間を揃え、接続の処理状況とスキップ件数を確認する。差分8行についてPerson IDに選んだ項目のパスと値の有無を確認する。'],
        ['The eight skipped rows lack the selected Person ID. Verify the mapping upstream and retest with a new synthetic batch in a sandbox. Compare added and skipped counts.',
          'スキップされた8行はPerson IDの指定項目が空。元データのマッピングを確認し、検証環境で新しいテストデータを使って、追加された行数とスキップされた行数を確認する。'],
        ['The new batch has 80 additions and zero skips. Document the field mapping and review how to handle the original eight rows separately. Confirm the reporting window before comparing metrics.',
          '新規分は80行追加、スキップ0行。設定した項目を記録し、元の8行の扱いは別途検討する。指標を比較する前に集計期間を揃える。']
      ],
      reply:[
        ['The dataset and connection differ by eight rows. We will check the batch status and skipped records before drawing a conclusion about the cause.',
          'データセットと接続で8行の差を確認しました。処理状況とスキップされた行を確認したうえで、原因をご案内します。'],
        ['The connection skipped eight rows because the selected Person ID was empty. We will test the field mapping with a new sample and check how many records the connection adds.',
          '指定されたPerson IDが空だったため、接続で8行がスキップされました。新しい検証データで項目の割り当てを確認し、何行追加されるかを照合します。'],
        ['After we adjusted the field mapping in a test environment, CJA added all 80 new rows. The original eight rows remain unchanged. We will review how to handle them before a production change.',
          '検証環境で項目の割り当てを修正すると、新規80行はすべて追加されました。元の8行はまだ追加されていません。本番環境を変更する前に、この8行への対応方法を確認します。']
      ]
    }
  };
  window.SupportCases = tickets;
})();
