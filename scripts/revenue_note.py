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
        "summary": "In this simulation, Adobe Analytics reports 23.7% less than the ledger. Pending consent explains ¥360,000 and four tracking defects explain ¥2,484,000.",
        "caption": "Kinu Market, September 2026 · Six causes of missing revenue in two simulated reports",
        "columns": ["Cause", "Orders", "Shortfall"],
        "rows": [
            ["AA · Missed SPA checkouts", "110", "¥1,320,000"],
            ["AA · Reused purchase IDs", "54", "¥648,000"],
            ["AA · Test destination", "26", "¥312,000"],
            ["AA · Invalid currency code", "17", "¥204,000"],
            ["CJA · Import queue", "42", "¥504,000"],
            ["CJA · Data view exclusions", "40", "¥480,000"],
        ],
        "sections": [
            ("Decide which orders each report should count",
             "The fictional store recorded 1,000 paid orders worth ¥12,000,000. Adobe Analytics (AA) shows ¥9,156,000. "
             "In Query, select Consent. The store withheld 30 orders worth ¥360,000 while consent was pending, so AA should show ¥11,640,000. "
             "Customer Journey Analytics (CJA) uses a separate accounting feed for all paid orders. It shows ¥11,016,000, leaving ¥984,000 to explain."),
            ("Trace two orders with the same purchaseID",
             "In Inspect, choose K0006 and follow Same purchase key to K0002. Both requests returned HTTP 200. "
             "The ¥14,200 order and the ¥10,900 order both sent K0002 as purchaseID. AA counted only ¥10,900. "
             "When checking a live implementation, compare the order IDs with xdm.commerce.order.purchaseID and look for duplicate_purchase = 1 in the Analytics data feed."),
            ("Check which orders are missing from both reports",
             "In Query, select Overlap. The reports both omit ¥264,000. Replace SUM(amount) AS shared with consent, COUNT(*) and append GROUP BY consent. "
             "Run the query to see 18 confirmed and four pending orders. Adding both raw gaps would count these 22 orders twice."),
            ("Separate a CJA delay from a data view exclusion",
             "In Inspect, select CJA gap and check feed and view for each order. A queued order has yet to arrive. "
             "A loaded order marked exclude has already arrived, so importing it again would leave the exclusion in place."),
            ("Replay the same 1,000 orders",
             "In Replay, enable all six fixes and leave the option to count refreshes off. Select Replay 1,000 orders. "
             "AA reaches ¥11,640,000 and CJA reaches ¥12,000,000. The remaining ¥360,000 difference follows the store’s consent policy. "
             "The two data sources and the rule that rejects JYP are specific to this model. The replay leaves historical reports unchanged."),
        ],
        "sources": [
            ("Adobe Analytics · purchaseID and duplicate purchases", _EN + _PURCHASE),
            ("Adobe CJA · Include and exclude values in a data view", _EN + _VIEW),
        ],
        "action": "Investigate the 1,000 orders",
    },
    "ja": {
        "title": "Adobe AnalyticsとCJAの売上が受注台帳より少ないのはなぜ？",
        "summary": "この模擬例ではAdobe Analyticsの売上が台帳を23.7%下回ります。注文IDを照合すると、360,000円は同意未確定で対象外、残る2,484,000円は4つの不具合による計測漏れと分かります。",
        "caption": "架空の店舗Kinu Marketの2026年9月分で、2つのレポートに計上されなかった売上の内訳",
        "columns": ["原因", "注文数", "差額"],
        "rows": [
            ["AA・SPAの購入完了を検知できず", "110件", "1,320,000円"],
            ["AA・購入IDの使い回し", "54件", "648,000円"],
            ["AA・テスト環境への誤送信", "26件", "312,000円"],
            ["AA・通貨コードの誤り", "17件", "204,000円"],
            ["CJA・取り込み待ち", "42件", "504,000円"],
            ["CJA・データビューで除外", "40件", "480,000円"],
        ],
        "sections": [
            ("レポートごとに集計対象の売上を確かめる",
             "決済済みの注文は1,000件で合計12,000,000円。Adobe Analytics（AA）の売上は9,156,000円です。"
             "「SQLで検証」の「同意」を選ぶと、同意が未確定の30件、360,000円分は送信を保留していると分かります。AAの集計対象は11,640,000円です。"
             "一方、Customer Journey Analytics（CJA）は別の経路で全決済の会計データを取り込みます。集計額は11,016,000円で、台帳との差は984,000円です。"),
            ("異なる注文が同じpurchaseIDを送った例を追う",
             "「注文調査」でK0006を選び、「同じ送信キーの注文」からK0002を開きます。通信は両方ともHTTP 200です。"
             "14,200円と10,900円の別々の注文が、どちらもpurchaseIDにK0002を送ったため、AAに計上されたのは10,900円だけです。"
             "実環境では注文IDとxdm.commerce.order.purchaseIDを照合し、Analyticsのデータフィードでduplicate_purchaseが1になっているか確認します。"),
            ("両方のレポートから漏れた注文を特定する",
             "「SQLで検証」の「重複範囲」を選ぶと、両方に載らない売上は264,000円です。SQLの「SUM(amount) AS shared」を「consent, COUNT(*)」に置き換え、末尾に「 GROUP BY consent」を加えて実行します。"
             "内訳は同意済み18件、同意未確定4件です。台帳との差額を単純に足すと、この22件を二重に数えてしまいます。"),
            ("CJAへの取り込み遅延とデータビューでの除外を見分ける",
             "「注文調査」で「CJA差額あり」を選び、注文ごとにfeedとviewを確認します。queuedは取り込み待ちです。loadedでexcludeなら取り込みは完了しており、再取り込みをしても除外条件は残ります。"),
            ("同じ1,000件で修正を試す",
             "「修正テスト」で「再読み込みも購入として加算」以外の6項目を選び、「1,000件を再集計」を押します。"
             "AAは11,640,000円、CJAは12,000,000円になり、同意未確定の360,000円分だけ差が残ります。"
             "両者のデータ取得経路や、誤記した通貨コードJYPを除外する処理は、この演習独自の設定です。再集計で実際の過去のレポートは変わりません。"),
        ],
        "sources": [
            ("Adobe Analytics · purchaseIDと購入の重複排除", _JA + _PURCHASE),
            ("Adobe CJA · データビューで値を含める条件と除外する条件", _JA + _VIEW),
        ],
        "action": "1,000件の注文を照合する",
    },
}
