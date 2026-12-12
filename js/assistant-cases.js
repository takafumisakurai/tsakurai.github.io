(() => {
  'use strict';
  // Each phase reveals one additional fact. Keep later findings out of earlier prompts.
  const tickets = {
    purchase: {
      id:'01', link:'/lab/case-study.html#purchase',
      source:['Tags · Rules','Tags · ルール','experience-platform/tags/ui/rules'],
      question:['We have 100 confirmed orders, but only 83 in Analytics. Are any orders missing?',
        '注文確定は100件ですが、Analyticsでは83件です。注文が消えたのでしょうか。'],
      facts:[
        ['The store recorded 100 orders. The report shows 83 for the same period.', '同じ期間の注文台帳は100件、レポートは83件です。'],
        ['All 100 had consent. The rule allowed only standard checkout. There were 83 standard purchase requests and none for the 17 express orders.',
          '100件とも同意がありました。ルールの対象は通常購入のみで、購入送信は通常83件、簡易購入17件の送信は0件でした。'],
        ['In a test build, both flows produced 100 reported orders in total. A refresh sent no duplicate. The no-consent control sent nothing. No production release or backfill.',
          '検証環境で両経路を対象にすると計100件が集計されました。再読み込みで重複せず、同意なしの対照テストは送信0件です。本番反映と過去分の補完は未実施です。']
      ],
      plan:[
        ['Match order IDs to requests for the same window. Split the gap by checkout path, then compare consent and tag conditions. Counts alone cannot identify where the 17 orders dropped out.',
          '注文IDと送信記録を同じ期間で突き合わせる。購入方法ごとに17件の差を分け、計測同意とタグの発火条件を確認する。集計差だけでは発生箇所を特定できない。'],
        ['The rule excludes express checkout before a purchase request is created. Include both paths in a test rule, keep the consent check, then reconcile one request per order. Test a refresh and a declined visit.',
          '簡易購入は送信前にルールで除外されている。検証用ルールで通常・簡易の両方を許可し、同意判定は維持する。注文IDごとに1送信となるか、再読み込みと同意拒否時も確認する。'],
        ['The 100 orders reconciled in the test build. Record the consent and refresh controls, seek release approval, then compare new orders by ID. Handle the 17 historical gaps separately.',
          '検証では100件が一致した。同意拒否と再読み込みの結果を記録し、公開承認を経て次の注文をIDごとに照合する。過去の未送信17件の扱いは別に検討する。']
      ],
      reply:[
        ['All 100 orders are in the store records. The report is short by 17. We will match individual order IDs against the tracking records to see where the difference arose.',
          '注文台帳には100件すべてが記録されています。レポートとの差は17件です。どの段階で差が生じたか、注文IDごとに計測記録を照合します。'],
        ['All 100 orders were confirmed. The tracking rule covered standard checkout only, so the 17 express purchases sent no purchase event. We will test both paths and check for duplicate events.',
          '100件すべての注文が確定しています。計測条件が通常購入に限られていたため、簡易購入17件のイベントが送信されませんでした。両方の購入方法を対象に検証し、重複も確認します。'],
        ['We included express checkout in a test build and matched all 100 orders. Reloading the receipt did not double-count orders. Production is unchanged, and this test did not recover the 17 past events. We will reconcile new orders after approval and release.',
          '簡易購入も対象にした検証環境で、100件すべてが一致しました。完了画面の再読み込みによる重複もありません。本番は変更前のままで、過去17件の補完も未実施です。承認・公開後に新しい注文を照合します。']
      ]
    },
    duplicate: {
      id:'02', link:'/lab/case-study.html#duplicate',
      source:['Analytics · Cart additions','Analytics · カート追加','analytics/components/metrics/cart-additions'],
      question:['The cart changed 24 times. Analytics shows 48 additions. Which number can we use?',
        'カート更新は24回ですが、Analyticsの追加は48回です。どちらを使えばよいですか。'],
      facts:[
        ['There were 24 cart updates and 48 reported additions in the batch.', '対象期間のカート更新は24回、集計された追加は48回です。'],
        ['Each of 24 click IDs had one cart change and two scAdd sends, one from legacy-cart.js and one from Adobe Tags.',
          '24個のクリックIDごとにカート変更が1回、scAdd送信は既存スクリプトとAdobe Tagsから各1回ありました。'],
        ['After disabling only the older tracking call in a test build, 24 updates produced 24 scAdd hits. No sends without consent. Production and historical reports are unchanged.',
          '検証環境で古い計測処理だけを停止すると、更新24回に対しscAddは24件でした。同意なしでは未送信です。本番と過去の集計は未変更です。']
      ],
      plan:[
        ['For one update, compare the click ID, cart delta and scAdd initiators. Check for two handlers, retries and report filters before attributing the extra 24 to one cause.',
          '更新1回についてクリックID、数量の増分、scAddの送信元を照合する。24件の差を説明できるか、二重登録、再送、レポート条件を順に調べる。'],
        ['Two paths send scAdd for the same click. In a test build, keep the cart change and Adobe Tags. Disable the older tracking call only. Repeat the 24 clicks and verify one hit per ID.',
          '同じクリックを2経路で送信している。検証環境でカート更新とAdobe Tagsを残し、既存処理の計測呼び出しだけを停止する。24回の操作でIDごとに1送信か確認する。'],
        ['The test now matches 24 sends to 24 updates. Request review, then recheck click IDs in a new batch after release. Annotate historical double counting for analysts.',
          '検証で更新24回と送信24件が一致した。変更の承認を依頼し、反映後に次の対象期間のクリックIDを確認する。過去の二重計上期間は分析担当者に伝える。']
      ],
      reply:[
        ['We see 24 cart updates and 48 reported additions. We will trace one update from the click to the report before recommending which figure to use.',
          'カート更新24回に対し、追加の集計が48回であることを確認しました。利用する数値をご案内する前に、1回の操作がどのように計測されたかを確認します。'],
        ['For this batch, please use the 24 confirmed cart updates. Two tracking processes recorded each click, producing 48 additions. We will test the change with one sender.',
          'この期間は実際の更新回数である24回をご利用ください。同じクリックを2つの処理が記録したため、48回と集計されました。送信元を1つにして検証します。'],
        ['In our test, 24 updates now produced 24 tracking events. The cart still works as expected. The change is pending production release, and the previous report still includes duplicate events.',
          '検証ではカート更新24回に対して計測も24件となり、更新処理も維持できました。本番への反映はこれからです。過去のレポートには重複分が残っています。']
      ]
    },
    person: {
      id:'03', link:'/lab/flow.html#person',
      source:['CJA · Connections','CJA · 接続の管理','analytics-platform/using/cja-connections/manage-connections'],
      question:['AEP has 80 events. Why are only 72 in our CJA connection?',
        'AEPには80件ありますが、CJAの接続に追加されたのは72件です。なぜでしょうか。'],
      facts:[
        ['One test batch has 80 event rows in the dataset and 72 added to the connection.', '検証用の同じバッチでデータセットは80行、接続への追加は72行です。'],
        ['The connection lists 8 skipped rows for a missing Person ID. The selected ID field is empty on those rows.', '接続の詳細でPerson ID欠損によるスキップが8件あり、該当行では指定のID項目が空です。'],
        ['With the source mapping corrected in a sandbox, a fresh 80-row batch had 80 additions and zero skips. The earlier batch is unchanged.',
          '検証環境で元データのマッピングを修正し、新規80行を試すと追加80行、スキップ0行でした。元のバッチは未変更です。']
      ],
      plan:[
        ['Match the dataset and time range. Inspect processing status and skipped counts in the connection. Check the configured Person ID path on the eight unmatched rows.',
          'データセットと期間を揃え、接続の処理状況とスキップ件数を確認する。差分8行についてPerson IDに選んだ項目のパスと値の有無を確認する。'],
        ['The eight skipped rows lack the selected Person ID. Verify the mapping upstream and retest with a new synthetic batch in a sandbox. Compare added and skipped counts.',
          'スキップされた8行はPerson IDの指定項目が空。上流の割り当てを確認し、検証環境で新しい架空バッチを使って追加数とスキップ数を照合する。'],
        ['The new batch has 80 additions and zero skips. Document the field mapping and review how to handle the original eight rows separately. Confirm the reporting window before comparing metrics.',
          '新規分は80行追加、スキップ0行。設定した項目を記録し、元の8行の扱いは別途検討する。指標を比較する前に集計期間を揃える。']
      ],
      reply:[
        ['The dataset and connection differ by eight rows. We will check the batch status and skipped records before drawing a conclusion about the cause.',
          'データセットと接続で8行の差を確認しました。処理状況とスキップされた行を確認したうえで、原因をご案内します。'],
        ['The connection skipped eight rows because the selected Person ID was empty. We will test the field mapping with a new sample and check how many records the connection adds.',
          '指定されたPerson IDが空だったため、接続で8行がスキップされました。新しい検証データで項目の割り当てを確認し、何行追加されるかを照合します。'],
        ['After adjusting the field mapping in a test environment, all 80 new rows were added. The original eight rows remain unchanged. We will review how to handle them before a production change.',
          '検証環境で項目の割り当てを修正すると、新規80行はすべて追加されました。元の8行は未変更です。本番での対応前に、過去分の扱いを確認します。']
      ]
    }
  };
  window.SupportCases = tickets;
})();
