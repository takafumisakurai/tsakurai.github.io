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
            "title": "Why did Adobe Analytics lose purchases after a Web SDK migration?",
            "summary": "Check data.__adobe.analytics.events. This field replaces the full set of events derived from XDM, so a partial list can drop purchase.",
            "caption": "Three simulated orders, with each fix carried into the next replay",
            "columns": ["Settings", "Orders", "Revenue"],
            "rows": [
                ["Initial Web SDK setup", "1", "¥1,200"],
                ["Events from XDM", "3", "¥4,580"],
                ["Use line totals", "3", "¥8,180"],
                ["Use actual checkout method", "3", "¥8,180"],
            ],
            "sections": [
                ("Inspect one express checkout",
                 "Open receipt M102 and compare the two payloads. The store uses event7 for a receipt view. "
                 "The Web SDK sends xdm.commerce.purchases.value = 1, but a second rule supplies only event7 in the data object. "
                 "Both express checkouts lose purchase. The standard checkout still counts."),
                ("Restore the count, then check the price",
                 "Select Use XDM alone for events and replay the orders. The count recovers, but revenue is still ¥3,600 short. "
                 "M103 contains two units at ¥2,400 each. Set priceTotal to the line total of ¥4,800. "
                 "The same change also corrects the two units on M101."),
                ("Check the breakdown before closing the case",
                 "At ¥8,180 only one of three eVar5 values matches. Replace the fixed standard value with the actual checkout method and replay. "
                 "The lab compares one hit per order and omits persistence, processing rules and deduplication. "
                 "Verify the test IDs and checkout methods in the destination report suite."),
            ],
            "sources": [
                ("Adobe Analytics · Data object field mapping", _EN + _DATA),
                ("Adobe Analytics · Product quantities and prices", _EN + _PRODUCTS),
            ],
            "action": "Inspect order M102",
        },
        "ja": {
            "title": "Web SDK移行後にAdobe Analyticsの購入件数が減るのはなぜ？",
            "summary": "まず data.__adobe.analytics.events を確認します。この値がXDM由来のイベント一式を置き換えるため、指定した一覧から purchase が抜けると購入を集計できません。",
            "caption": "架空の注文3件で、前の修正を残したまま1項目ずつ変更した結果",
            "columns": ["設定", "注文数", "売上"],
            "rows": [
                ["移行直後", "1件", "1,200円"],
                ["イベントをXDMに統一", "3件", "4,580円"],
                ["金額を行合計に修正", "3件", "8,180円"],
                ["実際の購入方法を使用", "3件", "8,180円"],
            ],
            "sections": [
                ("簡易購入の注文を1件追う",
                 "注文M102の移行前後の送信内容を比べます。この店では購入完了画面の表示をevent7で記録します。"
                 "Web SDKでは xdm.commerce.purchases.value が1でも、別のルールがdata側にevent7だけを指定しています。"
                 "その結果、簡易購入2件から purchase が消え、通常購入1件だけが残ります。"),
                ("注文数と売上を順に照合する",
                 "イベントで「XDMだけを使用」を選び、「3件を再検証」を押します。件数は戻りますが、売上はまだ3,600円不足しています。"
                 "注文M103は単価2,400円の商品を2点購入しているため、priceTotalには行合計の4,800円を入れます。"
                 "「行合計」に切り替えると、同じく2点購入したM101の金額も直ります。"),
                ("合計が一致したら購入方法で内訳を確認する",
                 "売上が8,180円に戻った段階でも、eVar5が移行前と一致するのは1件だけです。standardへの固定を外し、「XDMの購入方法を使用」で再検証します。"
                 "ラボは1注文1ヒットで、変数の持続、処理ルール、重複排除を省いています。実環境では送信先のレポートスイートでテスト注文IDと購入方法を照合します。"),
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
            "summary": "Compare the person ID and inactivity timeout separately. In this example, the same 12 events yield seven visits by device or three sessions by member.",
            "caption": "The same nine web and three app events grouped three ways",
            "columns": ["Grouping key", "Timeout", "Visit or session count"],
            "rows": [
                ["3 devices", "30 min", "7"],
                ["2 members", "30 min", "6"],
                ["2 members", "60 min", "3"],
            ],
            "sections": [
                ("Follow one member across devices",
                 "Keep Web + app selected and start with Device ID and 30 minutes on both sides. "
                 "For action 05, switch only the Customer Journey Analytics (CJA) key to Member ID. "
                 "The 09:12 app view on D2 now follows the 09:04 web view on D1. Both belong to M1, eight minutes apart."),
                ("Find the gap that changes a session",
                 "Select action 08. M1 added an item to the cart at 09:16 and started checkout at 09:53. "
                 "The 37-minute gap starts a new session at 30 minutes. Set the timeout to 60 minutes and the two actions stay together. "
                 "Two other gaps, 41 and 50 minutes, also stop splitting sessions."),
                ("Check the connection and the data view",
                 "Compare the datasets and Person ID fields in the CJA connection, then check the timeout and session-start metrics in the data view. "
                 "Every sample row already has both IDs. The lab fixes the Analytics side at device ID and 30 minutes and models only inactivity. "
                 "It cannot establish how your implementation links devices."),
            ],
            "sources": [
                ("Adobe CJA · Combined event datasets", _EN + _DATASETS),
                ("Adobe CJA · Data view session settings", _EN + _VIEWS),
            ],
            "action": "Compare the 12 events",
        },
        "ja": {
            "title": "Adobe Analyticsの訪問数とCJAのセッション数が違うのはなぜ？",
            "summary": "人物を識別するIDと、セッションを区切る無操作時間を別々に確認します。同じ12件の模擬操作でも、端末別・30分で7訪問、会員別・60分で3セッションになります。",
            "caption": "Webの9件とアプリの3件を3通りの条件で集計した例",
            "columns": ["集計キー", "無操作時間", "訪問・セッション数"],
            "rows": [
                ["端末3台", "30分", "7"],
                ["会員2人", "30分", "6"],
                ["会員2人", "60分", "3"],
            ],
            "sections": [
                ("同じ会員が端末を替えた場面を追う",
                 "「Webとアプリ」を対象に、両側を端末ID・30分にそろえます。操作05を選んだまま、Customer Journey Analytics（CJA）側だけを会員IDに切り替えます。"
                 "9時04分に端末D1のWebで商品を見た会員M1が、8分後に端末D2のアプリで商品を見ています。会員IDでまとめると、この2件が同じセッションに入ります。"),
                ("セッションの境目になる空白を探す",
                 "操作08を選びます。会員M1が9時16分に商品をカートに入れてから、9時53分に注文手続きを始めるまで37分空いています。"
                 "無操作時間を30分から60分に延ばすと、この2件がつながります。ほかにも41分と50分の間隔がそれぞれ同じセッションに収まり、合計は6から3に減ります。"),
                ("接続とデータビューを確認する",
                 "CJAの接続で対象データセットと人物IDを照合し、データビューで無操作時間と新しいセッションを開始する指標を確認します。"
                 "ラボは全行に両方のIDを用意し、Analytics側を端末ID・30分に固定しています。無操作時間以外の区切りは扱わないため、実際の端末間の紐付けは別途確認が必要です。"),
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
            "summary": "A Visitor container includes other visits by a qualifying visitor within the report period. A support page can qualify even on the day after a purchase.",
            "caption": "Hits included by a Purchase condition across 18 sample hits and six visits",
            "columns": ["Container", "Included hits", "Purchase hits"],
            "rows": [
                ["Hit", "2", "2"],
                ["Visit", "6", "2"],
                ["Visitor", "11", "2"],
            ],
            "sections": [
                ("Trace visitor B across two days",
                 "B viewed a product, added it to the cart and bought it on day one. On day two, B opened the home and support pages. "
                 "With Purchase and Both days selected, the Visitor container includes all five hits from B and six from A."),
                ("Change one boundary at a time",
                 "Choose Visit. B’s purchase visit stays in scope and the next day’s support visit drops out. "
                 "Hit keeps just the two purchase actions. Switch back to Visitor and select Day 2 only. "
                 "B no longer qualifies, leaving three hits from A out of nine that day."),
                ("Decide which question the segment answers",
                 "Use Hit for purchase actions, Visit for activity during buying visits and Visitor for buyers’ journeys in the period. "
                 "In Workspace, keep the date range and purchase condition fixed while changing the container. "
                 "The example uses one action per hit and excludes nested conditions and variable persistence."),
            ],
            "sources": [
                ("Adobe Analytics · Segment containers", _EN + _CONTAINERS),
                ("Adobe Analytics · Build segments", _EN + _BUILDER),
            ],
            "action": "Follow visitor B",
        },
        "ja": {
            "title": "Adobe Analyticsの購入セグメントにサポートページが入るのはなぜ？",
            "summary": "Visitorコンテナは、期間内に購入した訪問者のほかの訪問も抽出します。購入の翌日に開いたサポートページも、同じ集計期間なら対象になります。",
            "caption": "架空の6訪問・18ヒットに同じ購入条件を適用した結果",
            "columns": ["コンテナ", "抽出ヒット数", "うち購入ヒット数"],
            "rows": [
                ["Hit", "2", "2"],
                ["Visit", "6", "2"],
                ["Visitor", "11", "2"],
            ],
            "sections": [
                ("訪問者Bの2日間を追う",
                 "Bは1日目に商品を見て、カートに入れ、購入しました。2日目はトップとサポートページを開いています。"
                 "「購入」「2日間」でVisitorを選ぶと、Bの5ヒットとAの6ヒットがすべて抽出されます。"),
                ("コンテナと期間を順に変える",
                 "Visitに切り替えると、Bの購入時の訪問は残り、翌日の訪問が外れます。Hitに絞るとAとBの購入操作が1件ずつ残ります。"
                 "次にVisitorへ戻し、「2日目のみ」を選びます。Bの購入が期間外になるため、その日の全9ヒットのうちAの3ヒットだけが残ります。"),
                ("目的に合わせて範囲を決める",
                 "購入操作を調べるならHit、購入した訪問の行動ならVisit、期間内の購入者の行動全体ならVisitorを選びます。"
                 "Workspaceでは期間と購入条件を固定してコンテナだけを変えます。この例は1ヒット1操作で、条件の入れ子や変数の持続を省いています。"),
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
            "title": "Why can a November classification change September’s email orders?",
            "summary": "Adobe Analytics uses the updated label wherever the same key appears. A November rule can move September orders into an Email segment while total orders stay fixed.",
            "caption": "Email orders among 100 sample orders, with a November lookback and replacement enabled",
            "columns": ["Report period", "Before", "After"],
            "rows": [
                ["September", "5", "13"],
                ["October", "6", "13"],
                ["November", "8", "17"],
                ["All three months", "19", "43"],
            ],
            "sections": [
                ("Separate the key lookback from the report dates",
                 "The lab selects codes starting with em- that appeared in November and assigns them to Email. "
                 "The code em-hello appears on five November orders and eight September orders. "
                 "Changing its label from Social to Email moves those eight older orders into the segment. September still has 35 orders overall."),
                ("Test the original codes",
                 "Keep September selected and change the hit condition to Original code starts with em-. Both counts are 20. "
                 "Switch back to Channel = Email and extend the lookback to October and November. "
                 "Now em-fall qualifies through its two October orders, adding seven more September orders to Email."),
                ("Verify the classification history",
                 "Compare the old and new labels by tracking code, then check the rule scope and lookback in the classification set. "
                 "Channel here is a custom classification. The lab models one code per order and uses simplified legacy overwrite options. "
                 "It omits processing delays and competing rules."),
            ],
            "sources": [
                ("Adobe Analytics · Classification set rules", _EN + _RULES),
                ("Adobe Analytics · Legacy rules and historical reporting", _EN + _LEGACY),
            ],
            "action": "Trace September orders",
        },
        "ja": {
            "title": "11月にAdobe Analyticsの分類を変えると9月のメール経由の注文数まで変わるのはなぜ？",
            "summary": "同じキーを使った過去の注文にも新しい分類値が適用されます。11月に分類を変更すると、9月の総注文数が変わらなくても、メール経由のセグメントに入る注文は増減します。",
            "caption": "架空の注文100件で、11月に登場したキーを上書きした場合のメール経由の注文数",
            "columns": ["レポート期間", "変更前", "変更後"],
            "rows": [
                ["9月", "5件", "13件"],
                ["10月", "6件", "13件"],
                ["11月", "8件", "17件"],
                ["3か月合計", "19件", "43件"],
            ],
            "sections": [
                ("キーの抽出期間とレポート期間を分ける",
                 "ラボでは、11月に登場した em- で始まるコードを「メール」に分類します。em-hello は11月の5件と9月の8件で使われています。"
                 "このコードの分類が「ソーシャル」から「メール」に変わると、9月の8件もセグメントに加わります。9月の総注文数は35件のままです。"),
                ("元のコードで件数を確かめる",
                 "9月を選んだまま、ヒット単位の条件を「元のコードが em- で始まる」にすると、変更前後とも20件です。"
                 "「チャネル ＝ メール」に戻し、キーの抽出期間を10〜11月に広げます。10月に2件あった em-fall も更新対象となり、9月のメール経由の注文がさらに7件増えます。"),
                ("分類表の変更履歴を照合する",
                 "実環境ではトラッキングコードごとに新旧の分類値を比べ、分類セットのルールが適用される範囲とルックバックを確認します。"
                 "ここでの「チャネル」は独自の分類列です。ラボは1注文1コードで従来の上書き設定を簡略化し、処理の遅延や複数ルールの競合を省いています。"),
            ],
            "sources": [
                ("Adobe Analytics · 分類セットのルール", _JA + _RULES),
                ("Adobe Analytics · 従来の分類ルールと過去の集計", _JA + _LEGACY),
            ],
            "action": "9月の注文をコード別に追う",
        },
    },
}
