'use strict';
Advanced.references = [
  [
    "Adobe · Analytics processing order",
    "https://experienceleague.adobe.com/en/docs/analytics/technotes/processing-order"
  ],
  [
    "Adobe · CJA data views",
    "https://experienceleague.adobe.com/en/docs/analytics-platform/using/cja-dataviews/data-views"
  ],
  [
    "Adobe · Identity graph linking rules",
    "https://experienceleague.adobe.com/en/docs/experience-platform/identity/features/identity-graph-linking-rules/overview"
  ],
  [
    "Adobe · Identity Service",
    "https://experienceleague.adobe.com/en/docs/experience-platform/identity/home"
  ],
  [
    "Google Meridian · Optimization",
    "https://developers.google.com/meridian/docs/user-guide/optimization-overview"
  ],
  [
    "Brady Neal · Introduction to Causal Inference",
    "https://www.bradyneal.com/causal-inference-course"
  ],
  [
    "Russell & Norvig · Artificial Intelligence, a Modern Approach",
    "https://aima.cs.berkeley.edu/"
  ],
  [
    "NIST · AI Risk Management Framework",
    "https://www.nist.gov/itl/ai-risk-management-framework"
  ],
  [
    "Microsoft Research · Sample ratio mismatch",
    "https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/"
  ],
  [
    "Adobe · purchaseID",
    "https://experienceleague.adobe.com/en/docs/analytics/implementation/vars/page-vars/purchaseid"
  ],
  [
    "Adobe · CJA stitching",
    "https://experienceleague.adobe.com/en/docs/analytics-platform/using/stitching/overview"
  ]
];
Advanced.catalog = [
  [
    "incident",
    "Enterprise Incident Simulator",
    "売上の計測障害を調査する",
    "Investigate a 23.7% revenue gap before the board meeting. Query the ledger, test repairs and brief two audiences.",
    "経営会議まであと3時間。売上の差額をSQLで調べ、修正を試し、顧客と経営層に報告します。",
    "SQL · QA",
    "data",
    "Compare every receipt with two feeds. Calculate eligible sales first, then sum each report’s residual independently. A receipt missing from both belongs to their intersection.",
    "受注台帳と2経路のデータを注文ごとに突合します。計測対象売上を確定し、各レポートとの差を集計。両方で欠落した注文は共通部分として別に数えます。",
    "The six repairs leave ¥360,000 outside Analytics until consent is confirmed. A positive HTTP status alone cannot verify reporting.",
    "6つの修正後も、同意未確定の36万円はAnalyticsの対象外です。HTTPの成功だけでは集計を確認できません。",
    [
      9,
      1
    ]
  ],
  [
    "experiment",
    "A/B Testing Forensics",
    "CVRが20%改善。全員に配信する？",
    "Audit a winning variant. Identify the lost population and test the decision against the original allocation.",
    "B案の表示ログが2,000人分欠けています。割付時の母集団に戻し、改善の根拠を検証します。",
    "SRM · BAYES",
    "science",
    "Use one outcome per assigned visitor. Check the 50/50 split before computing a two-proportion z-test, a 95% interval and a beta posterior.",
    "割付対象者ごとに購入の有無を数えます。50対50の人数比を確認し、2標本の比率の検定、95%区間、ベータ分布による事後確率を比較します。",
    "500/10,000 versus 480/10,000 gives −0.2 percentage points. The interval spans zero. Recovering balance alone cannot establish complete measurement.",
    "500人と480人を各1万人で割ると差は−0.2ポイント。区間はゼロを含みます。人数比が想定に近くても、ログが完全とは限りません。",
    [
      8
    ]
  ],
  [
    "history",
    "Analytics Time Machine",
    "先月の売上が変わった理由",
    "Rewind eight revisions and split their combined effect across the changes that produced it.",
    "先月のレポートを巻き戻し、8つの変更が重なったときの寄与額を分解します。",
    "SHAPLEY",
    "data",
    "Compute all 256 subsets. Weight each revision’s marginal contribution by the fraction of permutations in which the other enabled changes precede it.",
    "8要因の部分集合256通りを再集計し、それぞれの変更が前後する順序の比率で限界寄与を加重平均します。",
    "All channels move from ¥11,016,000 to ¥11,480,000. The shares reconcile to the difference. They depend on the simulated revisions and carry no causal interpretation.",
    "全チャネル合計は1,101万6,000円から1,148万円。寄与額の合計は差額と一致します。配分は仮定した変更に依存し、因果効果を表しません。",
    [
      0,
      1
    ]
  ],
  [
    "identity",
    "Identity Graph Engine",
    "共有端末で何人がひとりに見える？",
    "Resolve five IDs per person, audit false links and inspect a graph of up to one million customers.",
    "最大100万人のIDを統合し、別人の誤統合と同一人物の分断を測ります。",
    "UNION–FIND",
    "data",
    "Merge edges with path compression and union by size. Compare pairs of IDs within each connected component against known ownership.",
    "経路圧縮とサイズによる併合で連結成分を作り、同じ成分にあるIDのペアを正解の所有者と照合します。",
    "With 20,000 fictional members the default model yields 15,893 groups. Isolated blocks of 100 people bound graph size. This assumption limits generalization.",
    "初期設定では2万人が15,893グループになります。100人ごとに独立した構造なので、実環境の巨大な連結成分は再現しません。",
    [
      2,
      3
    ]
  ],
  [
    "processing",
    "Analytics Processing Engine",
    "生イベントから売上を再集計する",
    "Follow 3,000 events through eleven stages. Inspect the change that alters one receipt.",
    "3,000イベントを11段階で処理。各段階の入力と出力を追い、1件の金額が変わる箇所を確かめます。",
    "EVENT REPLAY",
    "data",
    "Sort events by time, partition visitors and sessions, persist campaign codes and deduplicate purchase keys. Apply the reporting view to the resulting rows.",
    "イベントを時系列で並べ、訪問者とセッションを特定。キャンペーンコードの保持と購入キーの重複排除を経て、レポート条件を適用します。",
    "The baseline reproduces all 1,000 Analytics amounts. Repairing eligible receipts gives ¥11,640,000. The order and rules form an independent teaching model.",
    "初期設定では1,000件のAnalytics計上額を再現し、対象注文の修正で1,164万円になります。処理順とルールは学習用の独自モデルです。",
    [
      0,
      9
    ]
  ],
  [
    "causal",
    "Causal Inference Lab",
    "広告がなくても買っていた人は？",
    "Compare randomized and targeted campaigns, build a synthetic control and estimate media response.",
    "無作為配信とターゲティングを比較し、合成コントロールと広告効果の推定を試します。",
    "DiD · MMM",
    "science",
    "Use pre-period fit to select synthetic control weights. Compare against difference-in-differences. A separate 104-week regression estimates channel response.",
    "介入前のデータから比較地域の重みを選び、差の差法と比較します。別の104週分のデータからチャネル別の反応を回帰分析します。",
    "The known regional effect is 12. Introduce a concurrent shock to see why a good pre-period fit cannot guarantee identification.",
    "設定した地域施策の効果は12です。同時期の外部要因を加えると、介入前の一致だけでは効果を特定できない理由が分かります。",
    [
      5,
      4
    ]
  ],
  [
    "diagnosis",
    "AI Root Cause Analyzer",
    "次に何を調べるべきか",
    "Update fault probabilities as evidence arrives and choose the next check by information gain.",
    "証拠を一つずつ追加し、原因候補の確率と、次に調べる価値が高い項目を更新します。",
    "BAYES · ENTROPY",
    "ai",
    "Enumerate 256 joint states for eight faults. Multiply prior weights by evidence likelihoods, normalize and rank tests by expected entropy reduction.",
    "8種類の障害の組み合わせ256通りを列挙。事前確率に尤度を掛けて正規化し、期待されるエントロピーの減少量で検査を並べます。",
    "A test result may support several simultaneous faults. The model uses designed probabilities and synthetic observations. Its probabilities cannot estimate production risk.",
    "複数の障害が同時に起こり得るため、原因別の確率の合計は100%を超えることがあります。仮定した確率と合成データでの結果です。",
    [
      6
    ]
  ],
  [
    "journey",
    "Customer Journey Reconstruction",
    "断片的なログから購買経路を復元",
    "Replay late events, separate verified identities from inferred ones and challenge the first touch.",
    "遅れて届くログと共有端末の記録をたどり、本人だと確認できる接点を切り分けます。",
    "GRAPH · BFS",
    "data",
    "Deduplicate received IDs, then use breadth-first search to exhibit the shortest chain supporting a link at the chosen cutoff.",
    "指定時刻までに届いたイベントIDを重複排除し、幅優先探索で本人と接点を結ぶ最短の経路を示します。",
    "Order K0002 has 3 direct events, 8 guarded events and 10 with permissive links. Two links put the assigned first touch at risk.",
    "注文K0002では直接確認が3件、慎重な統合で8件、広い統合で10件。疑わしい2件を含めると最初の接点が変わります。",
    [
      10,
      2
    ]
  ],
  [
    "benchmark",
    "AI Support Benchmark",
    "AIの顧客回答を108問で評価",
    "Check evidence, tone and escalation across 108 cases. Score a single draft or a batch.",
    "事実の裏付け、説明の仕方、エスカレーションを検証。1件の下書きも複数回答も採点できます。",
    "108 CASES",
    "ai",
    "Cross twelve issues, three evidence stages and three escalation needs. Compare seven weighted checks on the same prompts and review individual failures.",
    "12の問題、証拠の3段階、3種類の対応条件を掛け合わせます。同じ設問で7項目の加重スコアを比較し、各失点の理由を読みます。",
    "The reference replies satisfy the rubric. Pattern rules can miss paraphrases and reward keywords, so review borderline answers manually. No external AI is called.",
    "模範回答は採点基準を満たします。表現の揺れやキーワードによる誤判定があるので、個別の結果も確認してください。外部AIには接続しません。",
    [
      7
    ]
  ],
  [
    "optimizer",
    "Marketing Investment Optimizer",
    "10億円をどう配分する？",
    "Allocate an annual budget across four channels and stress-test profit in 2,000 simulations.",
    "4チャネルの広告予算を最適化し、2,000回のシミュレーションで利益の振れ幅を調べます。",
    "MONTE CARLO",
    "science",
    "With concave, separable responses the next ¥1 million goes to the largest eligible marginal contribution. Evaluate both plans with matched lognormal shocks.",
    "各チャネルの反応を独立した凹関数と仮定し、追加利益が最大の配分先に100万円ずつ投資します。同じ乱数で現行案と提案を比較します。",
    "The fixed ¥1 billion example allocates 372, 175, 300 and 153 million yen. The simulation omits cross-channel interaction. The plan depends on the assumed response curves.",
    "10億円を使い切る初期例は3.72億、1.75億、3億、1.53億円。チャネル間の相互作用を省略しており、配分は反応曲線の仮定に依存します。",
    [
      4
    ]
  ]
].map(([id,title,ja,enText,jaText,method,group,enHow,jaHow,enCheck,jaCheck,refs],i)=>({id,title,ja,enText,jaText,method,group,enHow,jaHow,enCheck,jaCheck,refs,no:String(i+1).padStart(2,'0')}));
