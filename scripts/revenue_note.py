"""Kinu Market's September ledger, reproduced in advanced/core.js and advanced/incident.js."""

_EN = "https://experienceleague.adobe.com/en/docs/"
_JA = "https://experienceleague.adobe.com/ja/docs/"
_PURCHASE = "analytics/implementation/vars/page-vars/purchaseid"
_VIEW = "analytics-platform/using/cja-dataviews/component-settings/include-exclude-values"

REVENUE = {
    "lab": "reconcile",
    "advanced": "incident",
    "note": "",
    "hash": "",
    "en": {
        "title": "Why do Adobe Analytics and CJA show less revenue than the order ledger?",
        "summary": "In this simulation, Adobe Analytics reports 23.7% less revenue than the ledger. Pending consent accounts for ¥360,000 of the gap and four tracking errors for ¥2,484,000.",
        "caption": "Kinu Market, September 2026 · Revenue missing from each report after accounting for consent",
        "columns": ["Cause", "Orders", "Shortfall"],
        "rows": [
            ["AA · Untracked SPA checkouts", "110", "¥1,320,000"],
            ["AA · Reused purchase IDs", "54", "¥648,000"],
            ["AA · Orders sent to the test environment", "26", "¥312,000"],
            ["AA · Invalid currency code", "17", "¥204,000"],
            ["CJA · Import queue", "42", "¥504,000"],
            ["CJA · Data view exclusions", "40", "¥480,000"],
        ],
        "sections": [
            ("Establish which orders each report should count",
             "Kinu Market, a fictional store, recorded 1,000 paid orders worth ¥12,000,000. Adobe Analytics (AA) reports ¥9,156,000. "
             "In “Query”, select “Consent”. The store withheld data for 30 orders worth ¥360,000 while waiting for consent, so the expected AA total is ¥11,640,000. "
             "Customer Journey Analytics (CJA) uses a separate accounting feed that covers all paid orders. It reports ¥11,016,000, leaving a gap of ¥984,000."),
            ("Trace two orders with the same purchaseID",
             "In “Inspect”, choose K0006 and follow “Same purchase key” to K0002. Both requests returned HTTP 200. "
             "The store sent K0002 as the purchaseID for both orders. AA counted the ¥10,900 from K0002 and treated K0006, worth ¥14,200, as a duplicate. "
             "In a live implementation, compare each order ID with xdm.commerce.order.purchaseID and look for duplicate_purchase = 1 in the Analytics data feed."),
            ("Identify orders missing from both reports",
             "In “Query”, select “Overlap”. The same ¥264,000 is missing from both reports. "
             "Replace “SUM(amount) AS shared” with “consent, COUNT(*)” and add “GROUP BY consent” at the end of the query. "
             "Run it to see 18 orders with confirmed consent and four still awaiting consent. Adding the two shortfalls against the ledger would count these 22 orders twice."),
            ("Distinguish an import delay from a data view exclusion",
             "In “Inspect”, select “CJA gap” and check the AEP / CJA row for each order. An order marked “queued” is waiting for import. "
             "An order marked “loaded / exclude” has already arrived. Importing it again won’t change the data view filter."),
            ("Replay the same 1,000 orders",
             "In “Replay”, enable all six fixes and leave “Also count each page refresh as a sale” unchecked. Select “Replay 1,000 orders”. "
             "AA now reports ¥11,640,000 and CJA reports ¥12,000,000. The remaining ¥360,000 gap reflects the store’s consent policy. "
             "The separate data sources and the rule that rejects the mistyped currency code JYP are specific to this exercise. The replay leaves historical reports unchanged."),
        ],
        "sources": [
            ("Adobe Analytics · purchaseID and duplicate purchases", _EN + _PURCHASE),
            ("Adobe CJA · Include and exclude values in a data view", _EN + _VIEW),
        ],
        "action": "Investigate the 1,000 orders",
    },
    "ja": {
        "title": "Adobe AnalyticsとCJAの売上が受注台帳の金額を下回るのはなぜ？",
        "summary": "この演習では、Adobe Analyticsの売上が台帳を23.7%下回ります。差額のうち360,000円は同意が未確定のため集計対象外です。残りの2,484,000円は4つの不具合による計測漏れです。",
        "caption": "Kinu Marketの2026年9月の売上集計で漏れた金額とその原因（AAの同意未確定分を除く）",
        "columns": ["原因", "注文数", "差額"],
        "rows": [
            ["AA・SPAでの購入完了の検知漏れ", "110件", "1,320,000円"],
            ["AA・購入IDの重複", "54件", "648,000円"],
            ["AA・テスト環境への誤送信", "26件", "312,000円"],
            ["AA・通貨コードの誤り", "17件", "204,000円"],
            ["CJA・取り込み待ち", "42件", "504,000円"],
            ["CJA・データビューで除外", "40件", "480,000円"],
        ],
        "sections": [
            ("レポートごとに集計対象の売上を確かめる",
             "架空の店舗Kinu Marketの受注台帳には、決済済みの注文が1,000件、計12,000,000円分あります。Adobe Analytics（AA）に計上された売上は9,156,000円です。"
             "「SQLで検証」を開いて「同意」を選ぶと、同意が未確定の30件、計360,000円分のデータは送信を保留していると分かります。これを除いた11,640,000円がAAの集計対象です。"
             "一方、Customer Journey Analytics（CJA）は会計データを別の経路で取り込むため、決済済みの全注文が対象です。集計額は11,016,000円で、台帳との差は984,000円です。"),
            ("同じpurchaseIDを使った2件の注文を追う",
             "「注文調査」でK0006を選び、「同じ送信キーの注文」からK0002を開きます。どちらのリクエストにもHTTP 200が返っています。"
             "ところが、両方の注文でpurchaseIDにK0002を指定したため、AAはK0002の10,900円だけを計上し、K0006の14,200円を重複として処理しました。"
             "実環境では注文IDと xdm.commerce.order.purchaseID を照合し、Analyticsのデータフィードで duplicate_purchase が1になっているか確認してください。"),
            ("両方のレポートから漏れた注文を特定する",
             "「SQLで検証」を開いて「重複範囲」を選ぶと、両方のレポートから漏れた売上が計264,000円と分かります。"
             "SQLの「SUM(amount) AS shared」を「consent, COUNT(*)」に置き換え、末尾に「GROUP BY consent」を加えて実行します。"
             "内訳は同意済みが18件、同意未確定が4件です。各レポートと台帳との差額を単純に足すと、この22件を二重に数えてしまいます。"),
            ("CJAへの取り込み遅延とデータビューでの除外を見分ける",
             "「注文調査」で「CJA差額あり」を選び、注文ごとに「AEP / CJA」の行を確認します。「queued」は取り込み待ちです。"
             "「loaded / exclude」は取り込みが済んでいてもデータビューで除外されているため、取り込み直しても集計されません。"),
            ("同じ1,000件で修正の効果を確かめる",
             "「修正テスト」で「再読み込みも購入として加算」以外の6項目を選び、「1,000件を再集計」を押します。"
             "AAは11,640,000円、CJAは12,000,000円になり、同意が未確定の360,000円分だけ差が残ります。"
             "AAとCJAでデータの取得経路を分けることや、通貨コードをJYPと誤記した注文を除外する処理は、この演習独自の設定です。ここで再集計しても過去のレポートは変わりません。"),
        ],
        "sources": [
            ("Adobe Analytics · purchaseIDと購入の重複排除", _JA + _PURCHASE),
            ("Adobe CJA · データビューで値を含める条件と除外する条件", _JA + _VIEW),
        ],
        "action": "1,000件の注文を照合する",
    },
}
