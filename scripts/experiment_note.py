"""Bilingual walkthrough of the fixed Kinu Market experiment in Advanced Lab."""

_SRM = "https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/"
_MODEL = "https://www.tsakurai.com/advanced/experiment.js"

EXPERIMENT = {
    "lab": "attribution",
    "advanced": "experiment",
    "note": "",
    "hash": "",
    "en": {
        "title": "Why did a 20% lift in an A/B test turn into a 4% decline?",
        "summary": "In this simulated A/B test, B lost 2,000 display records. Counting all assigned visitors drops B’s purchase rate from 6.0% to 4.8%. A stays at 5.0%.",
        "caption": "Kinu Market · Purchase rates for 20,000 fictional visitors under different counting rules",
        "columns": ["Basis", "A", "B"],
        "rows": [
            ["Display log", "5.00%", "6.00%"],
            ["All assignments", "5.00%", "4.80%"],
            ["Mobile only", "3.00%", "3.50%"],
            ["Desktop only", "13.00%", "16.50%"],
            ["85% mobile in both groups", "4.50%", "5.45%"],
        ],
        "sections": [
            ("Find the 90 buyers missing from the display log",
             "Kinu Market assigned 10,000 visitors to each group. The dashboard counts all 480 buyers in B but divides by just 8,000 visitors with a display record. "
             "Open “Trace missing display events by visitor ID” in the lab. Of the 2,000 missing IDs, 90 belong to buyers. "
             "A missing event alone cannot tell us whether someone saw B."),
            ("Keep the buyers fixed and change the denominator",
             "Switch from “Display log” to “All assignments”. B changes from 480 ÷ 8,000 to 480 ÷ 10,000. A stays at 500 ÷ 10,000. "
             "Relative to A, B goes from 20% ahead to 4% behind. The unadjusted difference is −0.20 percentage points. "
             "Its approximate 95% confidence interval spans −0.80 to +0.40 points, so the data do not establish a winner."),
            ("Check for a sample ratio mismatch (SRM)",
             "The display counts of 10,000 and 8,000 conflict with the planned 50/50 split. In the partial recovery replay, restore 95% of the missing records. "
             "The SRM test now gives p = 0.4784, even though 100 IDs are still missing. Match assignments, displays and purchases by visitor ID to find the gap."),
            ("Why B leads on both devices but trails overall",
             "Mobile visitors buy less often and make up 90% of B versus 80% of A. That mix reverses the overall comparison, an example of Simpson’s paradox. "
             "In section 02, choose “Use pooled mix”. At 85% mobile in each group, B leads by 0.95 percentage points. "
             "The lab fixes the device counts in advance. Before rolling out B in a live test, verify how each device group was assigned and how displays were logged. "
             "Reweighting alone cannot establish a causal effect."),
        ],
        "sources": [
            ("Microsoft Research · Diagnosing sample ratio mismatch in A/B testing", _SRM),
            ("Advanced Lab · Source code for purchase rates, SRM and device weighting", _MODEL),
        ],
        "action": "Reproduce the A/B test reversal",
    },
    "ja": {
        "title": "A/Bテストで購入率が20%改善したはずが、4%低下に逆転したのはなぜ？",
        "summary": "この模擬実験では、Bの表示ログが2,000人分欠けていました。割り付けた全員を分母にすると、Bの購入率は6.0%から4.8%に下がり、Aは5.0%のままです。",
        "caption": "架空の店舗Kinu Marketで訪問者2万人の購入率を集計条件別に比較",
        "columns": ["集計条件", "A", "B"],
        "rows": [
            ["表示ログ", "5.00%", "6.00%"],
            ["全割付ユーザー", "5.00%", "4.80%"],
            ["モバイルのみ", "3.00%", "3.50%"],
            ["パソコンのみ", "13.00%", "16.50%"],
            ["両群ともモバイル85%", "4.50%", "5.45%"],
        ],
        "sections": [
            ("表示ログにいない購入者90人を確認する",
             "Kinu Marketでは、AとBに訪問者を1万人ずつ割り付けました。ダッシュボードはBの購入者480人全員を、表示記録がある8,000人で割っています。"
             "ラボで「表示ログの欠損を訪問者IDで追う」を開くと、記録が欠けた2,000人のうち90人が購入者だと分かります。"
             "ログの欠損だけでは、実際にBが画面に表示されたかどうかは判断できません。"),
            ("購入者数を固定して分母を切り替える",
             "「表示ログ」から「全割付ユーザー」に切り替えます。Bは480人÷8,000人から480人÷10,000人に変わり、Aは500人÷10,000人のままです。"
             "Aを基準にしたBの相対改善率は＋20%から−4%に逆転します。端末構成を補正する前の購入率の差は−0.20ポイントで、"
             "95%信頼区間は約−0.80〜＋0.40ポイントとゼロを含むため、どちらが優れているかは断定できません。"),
            ("標本比率の不一致（SRM）を調べる",
             "表示ログの人数はAが1万人、Bが8,000人で、予定した1対1の割付比率から外れています。"
             "「表示ログの一部が復旧した場合を再現する」で復旧率を95%にすると、100人分の欠損が残っていても、SRM検定のp値は0.4784になり、5%水準では偏りを検出できません。"
             "割付、表示、購入の記録を訪問者IDで照合して、欠損を特定します。"),
            ("端末別ではどちらもBが上回るのに、全体では下回る理由",
             "購入率が低いモバイルの割合はAで80%、Bで90%です。端末構成の違いで全体の比較が逆転する、シンプソンのパラドックスの例です。"
             "「02 / 集計の逆転を読み解く」で「全体の比率に戻す」を押し、両群のモバイル比率を85%にそろえると、Bが0.95ポイント上回ります。"
             "ラボでは端末別の人数をあらかじめ固定しています。補正後の差だけでは施策の効果を断定できないため、実際のテストではBの全面展開を保留し、端末別の割付方法と表示ログの記録条件を確認します。"),
        ],
        "sources": [
            ("Microsoft Research · A/Bテストにおける標本比率の不一致の診断（英語）", _SRM),
            ("Advanced Lab · 購入率、SRM検定、端末構成の補正に使う計算コード", _MODEL),
        ],
        "action": "A/Bテストの逆転を再現する",
    },
}
