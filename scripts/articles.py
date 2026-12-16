"""Bilingual field notes. The fragments replay the examples in js/lab-share.js."""

_EN = "https://experienceleague.adobe.com/en/docs/"
_JA = "https://experienceleague.adobe.com/ja/docs/"
_DATA = "analytics/implementation/aep-edge/data-var-mapping"
_PRODUCTS = "analytics/implementation/vars/page-vars/products"
_DATASETS = "analytics-platform/using/cja-connections/combined-dataset"
_VIEWS = "analytics-platform/using/cja-dataviews/create-dataview"
_CONTAINERS = "analytics/components/segmentation/seg-containers"
_BUILDER = "analytics/components/segmentation/segmentation-workflow/seg-build"
_RULES = "analytics/components/classifications/sets/set/rules"
_LEGACY = ("analytics/components/classifications/legacy-classifications/"
           "classifications-rulebuilder/classification-quickstart-rules")

ARTICLES = {
    "web-sdk-purchase": {
        "lab": "migration",
        "note": "xdm-events",
        "hash": "#sim1.migration.partial.unit.fixed.1",
        "en": {
            "title": "Why did Adobe Analytics count fewer purchases after a Web SDK migration?",
            "summary": "Check data.__adobe.analytics.events. This field replaces the entire XDM event list. If the new list omits purchase, Adobe Analytics misses the order.",
            "caption": "Reported orders and revenue as each fix is applied to the same three orders",
            "columns": ["Change", "Orders", "Revenue"],
            "rows": [
                ["Initial Web SDK setup", "1", "¥1,200"],
                ["Use XDM for events", "3", "¥4,580"],
                ["Use line totals for prices", "3", "¥8,180"],
                ["Record the actual checkout method", "3", "¥8,180"],
            ],
            "sections": [
                ("Trace an express checkout",
                 "Compare the AppMeasurement and Web SDK payloads for order M102. The store records a receipt page view as event7. "
                 "The Web SDK sends xdm.commerce.purchases.value = 1, but a second rule sets the event list in the data object to event7 alone. "
                 "That rule removes the purchase event from both express orders. Only the standard order counts."),
                ("Recover the missing orders and check the revenue",
                 "Select “Use XDM alone” for express events and replay all three orders. The order count now matches, but revenue is still ¥3,600 short. "
                 "M103 includes two items at ¥2,400 each, so priceTotal should be ¥4,800. "
                 "Switching from unit price to line total also accounts for the second ¥1,200 item on M101."),
                ("Check how the orders break down by checkout method",
                 "Revenue is back to ¥8,180, but only one order has the correct eVar5 value. "
                 "The current rule sends “standard” for every order. Select “XDM · actual method” and replay the orders. "
                 "The lab compares one hit per order and omits variable persistence, processing rules and deduplication. "
                 "For a live migration, verify the test order IDs and checkout methods in the destination report suite."),
            ],
            "sources": [
                ("Adobe Analytics · Data object field mapping", _EN + _DATA),
                ("Adobe Analytics · Product quantities and prices", _EN + _PRODUCTS),
            ],
            "action": "Inspect order M102",
        },
        "ja": {
            "title": "Web SDKへの移行後、Adobe Analyticsの購入件数が減ったのはなぜ？",
            "summary": "まず data.__adobe.analytics.events を確認します。このフィールドを指定すると、XDMから取得したイベントの一覧がすべて置き換わります。指定した一覧に purchase がなければ、その注文は集計されません。",
            "caption": "架空の注文3件を使い、設定を1項目ずつ修正して再集計した結果",
            "columns": ["設定", "注文数", "売上"],
            "rows": [
                ["移行直後", "1件", "1,200円"],
                ["イベントをXDMに統一", "3件", "4,580円"],
                ["単価を行合計に変更", "3件", "8,180円"],
                ["実際の購入方法を記録", "3件", "8,180円"],
            ],
            "sections": [
                ("簡易購入の注文を1件追う",
                 "注文M102について、移行前のAppMeasurementと移行後のWeb SDKが送信した内容を比べます。この店では、購入完了画面の表示をevent7で記録しています。"
                 "Web SDKの送信内容では xdm.commerce.purchases.value が1です。ところが、簡易購入時に動く別のルールがdataオブジェクトのイベント一覧をevent7だけに書き換えます。"
                 "このため簡易購入2件の purchase が消え、通常購入の1件しか集計されません。"),
                ("注文数が一致しても売上が合わない理由を調べる",
                 "「簡易購入のイベント」で「XDMだけを使用」を選び、「3件を再検証」を押します。注文数は元に戻りますが、売上はまだ3,600円足りません。"
                 "注文M103は単価2,400円の商品2点なので、priceTotalには合計4,800円を指定します。"
                 "「単価」から「行合計」に切り替えると、注文M101で漏れていた2点目の1,200円も加わります。"),
                ("売上が一致したら購入方法別の内訳を確かめる",
                 "売上が8,180円に戻っても、eVar5の値が移行前と一致するのは3件のうち1件だけです。購入方法がすべて「standard」になっているので、「XDMの購入方法を使用」に切り替えて再検証します。"
                 "この演習では1件の注文を1ヒットとして扱い、変数の持続、処理ルール、重複排除は考慮していません。実環境では、送信先のレポートスイートでテスト注文のIDと購入方法を照合してください。"),
            ],
            "sources": [
                ("Adobe Analytics · データオブジェクトのフィールドマッピング", _JA + _DATA),
                ("Adobe Analytics · 商品の数量と金額", _JA + _PRODUCTS),
            ],
            "action": "注文M102を調べる",
        },
    },
    "analytics-cja-visits": {
        "lab": "compare",
        "note": "people",
        "hash": "#sim1.compare.all.device.30.5",
        "en": {
            "title": "Why do Adobe Analytics visits and CJA sessions differ?",
            "summary": "Check the person ID and the inactivity timeout separately. The same 12 events yield seven visits by device with a 30-minute timeout, but only three sessions by member with a 60-minute timeout.",
            "caption": "Three ways to group nine web events and three app events",
            "columns": ["Grouping key", "Timeout", "Visit or session count"],
            "rows": [
                ["3 devices", "30 min", "7"],
                ["2 members", "30 min", "6"],
                ["2 members", "60 min", "3"],
            ],
            "sections": [
                ("Follow one member across devices",
                 "Select “Web + app” and start with Device ID and a 30-minute timeout in both reports. "
                 "Select action 05 and change only the Customer Journey Analytics (CJA) person ID to Member ID. "
                 "M1 viewed a product in a browser on D1 at 09:04 and in the app on D2 at 09:12, eight minutes later. "
                 "CJA now groups those views into one session, bringing the count down from seven to six."),
                ("Find the gaps that split sessions",
                 "Select action 08. M1 added an item to the cart at 09:16 and started checkout at 09:53. "
                 "The 37-minute gap puts checkout in a new session under the 30-minute rule. Extend the timeout to 60 minutes and both actions fall in the same session. "
                 "Two other gaps, 41 and 50 minutes, also fall below the new threshold. That leaves three sessions."),
                ("Check the connection and the data view",
                 "In your CJA connection, check which datasets and Person ID fields you use. In the data view, check the timeout and any metrics that start a new session. "
                 "In the lab, every event has both IDs. Adobe Analytics uses Device ID and a 30-minute timeout. Only inactivity can split a session for the same ID. "
                 "Check separately how your implementation links activity across devices."),
            ],
            "sources": [
                ("Adobe CJA · Combined event datasets", _EN + _DATASETS),
                ("Adobe CJA · Data view session settings", _EN + _VIEWS),
            ],
            "action": "Compare the 12 events",
        },
        "ja": {
            "title": "Adobe Analyticsの訪問数とCJAのセッション数が違うのはなぜ？",
            "summary": "人物IDと無操作時間を一つずつ変えて違いを確かめます。同じ12件の操作でも、端末IDで30分を区切りにすると7訪問、会員IDで60分を区切りにすると3セッションになります。",
            "caption": "Webでの操作9件とアプリでの操作3件を、3通りの条件で集計した結果",
            "columns": ["集計キー", "無操作時間", "訪問・セッション数"],
            "rows": [
                ["端末3台", "30分", "7"],
                ["会員2人", "30分", "6"],
                ["会員2人", "60分", "3"],
            ],
            "sections": [
                ("同じ会員が端末を替えた場面を追う",
                 "「Webとアプリ」を選び、どちらのレポートも端末ID、無操作時間30分で集計します。操作05を選び、Customer Journey Analytics（CJA）の人物IDだけを「会員ID」に切り替えます。"
                 "会員M1は9時04分に端末D1でWebの商品ページを開き、8分後に端末D2のアプリで商品を見ています。会員IDで集計すると、この2件が同じセッションにまとまり、セッション数は7から6に減ります。"),
                ("操作の間隔が何分空くとセッションが分かれるか",
                 "操作08を選びます。会員M1が9時16分に商品をカートに入れてから、9時53分に注文手続きを始めるまでの間隔は37分です。"
                 "無操作時間を30分に設定すると、注文手続きから新しいセッションが始まります。60分に延ばすと、この2件は同じセッションに入ります。"
                 "41分と50分の間隔が空いた箇所でもセッションがつながり、合計は6から3に減ります。"),
                ("接続とデータビューを確認する",
                 "CJAの接続で対象のデータセットと人物IDを、データビューで無操作時間と新しいセッションを開始する指標を確認します。"
                 "この演習では、すべての操作に端末IDと会員IDを記録し、Adobe Analyticsの集計条件を端末ID、無操作時間30分に固定しています。"
                 "同じIDの操作を区切る条件は無操作時間だけです。実環境では、端末をまたいだ行動をどうやって同一人物に結び付けているかも確認してください。"),
            ],
            "sources": [
                ("Adobe CJA · 組み合わせイベントデータセット", _JA + _DATASETS),
                ("Adobe CJA · データビューのセッション設定", _JA + _VIEWS),
            ],
            "action": "12件の操作を比較する",
        },
    },
    "segment-containers": {
        "lab": "segments",
        "note": "segments",
        "hash": "#sim1.segments.buy.both.visitor",
        "en": {
            "title": "Why does an Adobe Analytics purchase segment include support pages?",
            "summary": "With a purchase condition, the Visitor container includes every visit a buyer makes during the reporting period, even a support visit the next day.",
            "caption": "How each container applies the same purchase condition to 18 hits across six visits",
            "columns": ["Container", "Included hits", "Purchase hits"],
            "rows": [
                ["Hit", "2", "2"],
                ["Visit", "6", "2"],
                ["Visitor", "11", "2"],
            ],
            "sections": [
                ("Trace visitor B across two days",
                 "On day one, B viewed a product, added it to the cart and bought it. On day two, B opened the home page and visited a support page. "
                 "Select “Purchase” and “Both days”. The Visitor container includes all five hits from B and all six from A, who made a purchase on day two."),
                ("Change the container, then the date range",
                 "Switch to Visit. The segment keeps every hit from B’s first visit and drops the next day’s support visit. "
                 "Switch to Hit and only the two purchases remain. Now return to Visitor and select “Day 2 only”. "
                 "B’s purchase falls outside the date range. Of the nine hits that day, only A’s three remain."),
                ("Choose the container that fits your question",
                 "Use Hit to count purchase actions, Visit to see what happened during visits that led to a purchase, and Visitor to follow buyers across the reporting period. "
                 "In Analysis Workspace, keep the date range and purchase condition fixed while changing the container. "
                 "The lab records one action per hit and omits nested conditions and variable persistence."),
            ],
            "sources": [
                ("Adobe Analytics · Segment containers", _EN + _CONTAINERS),
                ("Adobe Analytics · Build segments", _EN + _BUILDER),
            ],
            "action": "Follow visitor B",
        },
        "ja": {
            "title": "Adobe Analyticsの購入セグメントにサポートページの閲覧も含まれるのはなぜ？",
            "summary": "Visitorコンテナで購入を条件にすると、集計期間中に購入した人のほかの訪問も対象になります。購入の翌日に開いたサポートページも、同じ期間内なら集計されます。",
            "caption": "6回の訪問で記録した18ヒットに、同じ購入条件を適用した結果",
            "columns": ["コンテナ", "抽出ヒット数", "うち購入ヒット数"],
            "rows": [
                ["Hit", "2", "2"],
                ["Visit", "6", "2"],
                ["Visitor", "11", "2"],
            ],
            "sections": [
                ("訪問者Bの2日間を追う",
                 "訪問者Bは1日目に商品を見て、カートに入れ、購入しました。2日目にはトップページとサポートページを開きました。"
                 "「購入」と「2日間」を選んでVisitorで集計すると、Bの5ヒットに加え、2日目に購入したAの6ヒットもすべて含まれます。"),
                ("コンテナと期間を順に変える",
                 "Visitに切り替えると、Bが購入した1日目の訪問は残り、翌日の訪問は対象から外れます。Hitに絞ると、AとBの購入操作が1件ずつ残ります。"
                 "次にVisitorに戻して「2日目のみ」を選びます。Bの購入が期間外になるため、この日の全9ヒットのうちAの3ヒットだけが残ります。"),
                ("目的に合わせてコンテナを選ぶ",
                 "購入操作だけを調べるならHit、購入に至った訪問中の行動を調べるならVisit、購入者の期間内の行動をすべて追うならVisitorを選びます。"
                 "Analysis Workspaceでは、期間と購入条件を固定してコンテナだけを変え、結果を比べてください。この演習では1ヒットに1つの操作を記録し、条件の入れ子や変数の持続は考慮していません。"),
            ],
            "sources": [
                ("Adobe Analytics · セグメントコンテナ", _JA + _CONTAINERS),
                ("Adobe Analytics · セグメントの作成", _JA + _BUILDER),
            ],
            "action": "訪問者Bの行動を追う",
        },
    },
    "classification-history": {
        "lab": "classification",
        "note": "",
        "hash": "#sim1.classification.em-.email.1.replace.email.1",
        "en": {
            "title": "Why did a November classification update change September’s email order count?",
            "summary": "Adobe Analytics applies the new label to past orders with the same tracking code. In this example, September’s Email segment grows from 5 to 13 orders while the monthly total stays at 35.",
            "caption": "Email orders before and after updating the labels for November codes (100 sample orders)",
            "columns": ["Report period", "Before", "After"],
            "rows": [
                ["September", "5", "13"],
                ["October", "6", "13"],
                ["November", "8", "17"],
                ["All three months", "19", "43"],
            ],
            "sections": [
                ("Distinguish the rule’s lookback period from the report dates",
                 "The rule assigns the Email label to codes that start with em- and appeared in November. "
                 "Five November orders and eight September orders used the code em-hello. "
                 "Changing its label from Social to Email brings those eight September orders into the segment. September’s total stays at 35 orders."),
                ("Check the original tracking codes",
                 "Keep September selected and set the hit condition to “Original code starts with em-”. The count is 20 both before and after the update. "
                 "Switch back to “Channel = Email” and extend the lookback period to include October. "
                 "The rule now picks up em-fall because two October orders used that code. Seven more September orders move into Email."),
                ("Verify the classification history",
                 "Compare the old and new labels for each tracking code. Then check which codes and dates the rules in your classification set cover. "
                 "In the lab, Channel is a custom classification and each order has one code. The exercise simplifies the legacy overwrite settings "
                 "and leaves out processing delays and conflicts between rules."),
            ],
            "sources": [
                ("Adobe Analytics · Classification set rules", _EN + _RULES),
                ("Adobe Analytics · Legacy rules and historical reporting", _EN + _LEGACY),
            ],
            "action": "Trace September orders",
        },
        "ja": {
            "title": "11月の分類変更で、9月のメール経由の注文が増えたのはなぜ？",
            "summary": "Adobe Analyticsでは、同じトラッキングコードを使った過去の注文にも新しい分類値が適用されます。この例では、9月の総注文数は35件のまま、メール経由に分類される注文が5件から13件に増えます。",
            "caption": "11月に使われたコードの分類を変える前と後のメール経由の注文数（全100件）",
            "columns": ["レポート期間", "変更前", "変更後"],
            "rows": [
                ["9月", "5件", "13件"],
                ["10月", "6件", "13件"],
                ["11月", "8件", "17件"],
                ["3か月合計", "19件", "43件"],
            ],
            "sections": [
                ("キーの抽出期間とレポート期間を分けて考える",
                 "この演習では、11月に使われたコードのうち、先頭が「em-」のものを「メール」に分類します。「em-hello」を使った注文は11月に5件、9月に8件あります。"
                 "このコードの分類を「ソーシャル」から「メール」に変えると、9月の8件もメール経由のセグメントに加わります。9月の総注文数は35件のままです。"),
                ("元のトラッキングコードで件数を確かめる",
                 "9月を選んだまま、ヒット単位の条件を「元のコードが em- で始まる」にすると、変更前も変更後も20件です。"
                 "条件を「チャネル ＝ メール」に戻し、キーの抽出期間を10〜11月に広げます。10月の注文2件で使われた「em-fall」も更新対象になり、9月のメール経由の注文がさらに7件増えます。"),
                ("分類の変更履歴を確認する",
                 "実環境では、トラッキングコードごとに新旧の分類値を比べ、分類セットでルールが適用される範囲とキーの抽出期間（ルックバック）を確認してください。"
                 "この演習では「チャネル」を独自の分類列とし、1件の注文に1つのコードを記録しています。従来の上書き設定を簡略化し、処理の遅延や複数のルールの競合は考慮していません。"),
            ],
            "sources": [
                ("Adobe Analytics · 分類セットのルール", _JA + _RULES),
                ("Adobe Analytics · 従来の分類ルールと過去の集計", _JA + _LEGACY),
            ],
            "action": "9月の注文をコード別に追う",
        },
    },
}
