"""Bilingual walkthrough of the fixed Kinu Market experiment in Advanced Lab."""

_SRM = "https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/"
_MODEL = "https://www.tsakurai.com/advanced/experiment.js"

EXPERIMENT = {
    "lab": "attribution",
    "advanced": "experiment",
    "note": "",
    "hash": "",
    "en": {
        "title": "Why did B go from 20% ahead of A to 4% behind in an A/B test?",
        "summary": "In this simulated A/B test, the display log omitted 2,000 visitors assigned to B. Including them in the denominator brings B’s purchase rate down from 6.0% to 4.8%. A stays at 5.0%.",
        "caption": "Kinu Market · How the counting method affects purchase rates for 20,000 simulated visitors",
        "columns": ["Counting method", "A", "B"],
        "rows": [
            ["Display log", "5.00%", "6.00%"],
            ["All assignments", "5.00%", "4.80%"],
            ["Mobile only", "3.00%", "3.50%"],
            ["Desktop only", "13.00%", "16.50%"],
            ["85% mobile in both groups", "4.50%", "5.45%"],
        ],
        "sections": [
            ("Find the 90 buyers missing from the display log",
             "Kinu Market assigned 10,000 visitors to each group. The dashboard counts all 480 buyers in B but divides that number by just the 8,000 visitors with a display record. "
             "Open “Trace missing display events by visitor ID” in the lab. Of the 2,000 missing IDs, 90 belong to buyers. "
             "A missing record alone cannot tell us whether a visitor saw B."),
            ("Keep the buyer count fixed and change the denominator",
             "Switch from “Display log” to “All assignments”. For B, the calculation changes from 480 ÷ 8,000 to 480 ÷ 10,000. For A, it stays at 500 ÷ 10,000. "
             "B goes from 20% ahead of A to 4% behind. Before adjusting for the device mix, the difference in purchase rates (B − A) is −0.20 percentage points. "
             "The approximate 95% confidence interval runs from −0.80 to +0.40 percentage points. It includes zero, so the data don’t establish a winner."),
            ("Check for a sample ratio mismatch (SRM)",
             "The display log shows 10,000 visitors in A and 8,000 in B, far from the planned 50/50 split. "
             "Restore 95% of the missing records in the replay. The SRM test gives p = 0.4784, so it no longer flags an imbalance at the 5% level. "
             "Yet 100 records are still missing. Match assignments, displays and purchases by visitor ID to find them."),
            ("Why B leads on each device type but trails overall",
             "Mobile visitors buy less often than desktop visitors. They make up 90% of B but only 80% of A. That difference reverses the overall comparison, an example of Simpson’s paradox. "
             "In section 02, choose “Use pooled mix”. With mobile visitors making up 85% of each group, B leads by 0.95 percentage points. "
             "The lab fixes the device counts in advance. Reweighting alone cannot establish a causal effect. Before rolling out B, check how visitors on each device type were assigned and how displays were logged."),
        ],
        "sources": [
            ("Microsoft Research · Diagnosing sample ratio mismatch in A/B testing", _SRM),
            ("Advanced Lab · Source code for purchase rates, SRM and device weighting", _MODEL),
        ],
        "action": "Reproduce the A/B test reversal",
    },
    "ja": {
        "title": "A/BテストでB案の購入率がA案比で＋20%から−4%に変わったのはなぜ？",
        "summary": "この模擬実験では、Bの表示ログが2,000人分欠けていたため、Bの購入率がAより20%高く見えました。割り付けた全員を分母にすると、Bの購入率は6.0%から4.8%に下がり、Aは5.0%のままです。",
        "caption": "架空の店舗Kinu Marketの訪問者2万人を対象に、集計条件を変えて購入率を比較",
        "columns": ["集計条件", "A", "B"],
        "rows": [
            ["表示ログ", "5.00%", "6.00%"],
            ["全割付ユーザー", "5.00%", "4.80%"],
            ["モバイルのみ", "3.00%", "3.50%"],
            ["パソコンのみ", "13.00%", "16.50%"],
            ["両群ともモバイル85%", "4.50%", "5.45%"],
        ],
        "sections": [
            ("表示記録のない購入者90人を確認する",
             "Kinu Marketでは、訪問者をAとBに1万人ずつ割り付けました。ダッシュボードでは、Bの購入者数480人を、表示記録のある8,000人で割って購入率を計算しています。"
             "演習で「表示ログの欠損を訪問者IDで追う」を開くと、記録が欠けた2,000人のうち90人が購入者だと分かります。"
             "記録がないというだけでは、実際にBが画面に表示されたかどうかは判断できません。"),
            ("購入者数を変えずに分母を切り替える",
             "「表示ログ」から「全割付ユーザー」に切り替えます。Bの購入者数は480人のまま、分母が8,000人から10,000人に変わります。Aは500人÷10,000人のままです。"
             "Aを基準にしたBの相対改善率は＋20%から−4%に変わります。端末構成を補正する前の購入率の差（B−A）は−0.20ポイントです。"
             "95%信頼区間は約−0.80〜＋0.40ポイントで、ゼロを含むため、どちらの案が優れているかは断定できません。"),
            ("標本比率の不一致（SRM）を調べる",
             "表示ログに記録された人数はAが1万人、Bが8,000人で、予定した1対1の割付比率から外れています。"
             "「表示ログの一部が復旧した場合を再現する」で復旧率を95%にすると、100人分の記録が欠けたままでも、SRM検定のp値は0.4784となり、5%水準では偏りを検出できません。"
             "欠けている記録を特定するには、割付、表示、購入の記録を訪問者IDで照合します。"),
            ("端末別ではBが上回るのに、全体では下回る理由",
             "モバイルでの購入率はパソコンより低く、モバイル利用者の割合はAで80%、Bで90%です。この端末構成の違いで全体の結果が逆転します。シンプソンのパラドックスと呼ばれる現象です。"
             "「02 / 集計の逆転を読み解く」で「全体の比率に戻す」を押し、両群のモバイル比率を85%にそろえると、Bの購入率がAを0.95ポイント上回ります。"
             "この演習では端末別の人数をあらかじめ固定しています。補正後の差だけでは施策の効果を断定できません。実際のテストでBを全面的に採用する前に、端末別の割付方法と表示ログの記録条件を確認してください。"),
        ],
        "sources": [
            ("Microsoft Research · A/Bテストにおける標本比率の不一致の診断（英語）", _SRM),
            ("Advanced Lab · 購入率、SRM検定、端末構成の補正に使う計算コード", _MODEL),
        ],
        "action": "A/Bテストの逆転を再現する",
    },
}
