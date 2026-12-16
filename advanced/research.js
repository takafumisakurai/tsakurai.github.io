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
    "You have three hours to explain a 23.7% revenue gap. Query the ledger, test fixes and brief the customer and CFO.",
    "経営会議まであと3時間。売上に23.7%の差が出た原因をSQLで調べ、修正の効果を確かめてから顧客と経営層に報告します。",
    "SQL · QA",
    "data",
    "Match each order to both data feeds. Calculate eligible sales for each report, then total the shortfalls separately. Check which orders are missing from both reports.",
    "受注台帳と2つのレポートを注文ごとに照合します。それぞれの集計対象額と実際の計上額の差を求め、両方から漏れた注文も特定します。",
    "Even after all six fixes, Analytics excludes ¥360,000 in orders pending consent. An HTTP 200 response alone cannot tell you whether an order appears in a report.",
    "6か所を修正しても、同意を確認できない注文の売上36万円はAnalyticsの集計対象外です。HTTP 200が返っても、注文がレポートに反映されたかどうかは分かりません。",
    [
      9,
      1
    ]
  ],
  [
    "experiment",
    "A/B Testing Forensics",
    "購入率が20%上昇。B案を採用する？",
    "B appears to win by 20%. Find out whose display records are missing and recalculate purchase rates for everyone assigned to the test.",
    "B案の表示ログが2,000人分欠けています。テストに割り付けた全員を分母にして、購入率を比べ直します。",
    "SRM · BAYES",
    "science",
    "Count each visitor once, whether or not they bought anything. Check the 50/50 split, run a two-proportion z-test and calculate a 95% confidence interval. Use beta distributions to estimate the probability that B outperforms A.",
    "訪問者ごとに購入の有無を記録し、両群に均等に割り付けられたかを確認します。購入率の差についてz検定と95%信頼区間の計算を行い、ベータ分布を使ってBがAを上回る事後確率を求めます。",
    "Of the 10,000 visitors in each group, 500 made a purchase in A and 480 in B. The difference (B − A) is −0.2 percentage points, and the interval includes zero. Even a balanced split can hide missing records.",
    "各群1万人のうち、購入者はAが500人、Bが480人です。購入率の差（B−A）は−0.2ポイントで、信頼区間はゼロを含みます。人数比が想定どおりでも、ログに欠損がある可能性は残ります。",
    [
      8
    ]
  ],
  [
    "history",
    "Analytics Time Machine",
    "先月の売上が変わった理由",
    "Replay eight revisions to last month’s report and see how much each contributed to the change in revenue.",
    "先月のレポートに加わった8つの変更を再現し、それぞれが売上の増減にどれだけ寄与したかを計算します。",
    "SHAPLEY",
    "data",
    "Recalculate revenue for all 256 combinations of changes. For each change, average the amount it adds or removes across all possible sequences.",
    "8つの変更の組み合わせ全256通りについて、売上を再集計します。変更を適用する順序をすべて考慮し、各変更を加えたときの増減額を平均します。",
    "Revenue across all channels rises from ¥11,016,000 to ¥11,480,000. The contributions add up to the difference. They describe how the model allocates that change and cannot establish causation.",
    "全チャネルの売上合計は1,101万6,000円から1,148万円に増えます。寄与額の合計は差額と一致しますが、各変更の寄与額はモデルの仮定に左右され、因果関係までは示せません。",
    [
      0,
      1
    ]
  ],
  [
    "identity",
    "Identity Graph Engine",
    "端末を共有すると、何人が同じ人に見える？",
    "Resolve five IDs per person, audit false links and inspect a graph of up to one million customers.",
    "最大100万人のIDを照合し、別人を同一人物と判定したケースや、同じ人を別人と判定したケースを数えます。",
    "UNION–FIND",
    "data",
    "Merge edges with path compression and union by size. Compare pairs of IDs within each connected component against known ownership.",
    "経路圧縮とサイズに基づく併合で連結成分を作ります。各成分内のIDの組み合わせを元のデータと照合し、両方のIDが同じ人のものかを確かめます。",
    "The default model places 20,000 fictional members in 15,893 groups. Links stay within blocks of 100 people, so the model cannot reproduce larger connected groups.",
    "初期設定では2万人が15,893グループになります。100人ごとに独立した構造なので、実環境の巨大な連結成分は再現しません。",
    [
      2,
      3
    ]
  ],
  [
    "processing",
    "Analytics Processing Engine",
    "イベントログから売上を再集計する",
    "Follow 3,000 events through 11 processing stages. Pick one order and pinpoint where its reported value changes.",
    "3,000件のイベントを11段階で処理します。注文を1件選び、どの段階で計上額が変わるかを確かめます。",
    "EVENT REPLAY",
    "data",
    "Sort events by time, partition visitors and sessions, persist campaign codes and deduplicate purchase keys. Apply the reporting view to the resulting rows.",
    "イベントを時系列に並べ、訪問者とセッションごとに分けます。キャンペーンコードを引き継ぎ、購入キーの重複を除いてから、レポートの集計条件を適用します。",
    "The initial run matches the amount in Analytics for each of the 1,000 orders. After the fixes, eligible sales total ¥11,640,000. The processing stages and rules are specific to this teaching model.",
    "初期設定では、注文1,000件の計上額がそれぞれAnalyticsの値と一致します。修正後の売上合計は1,164万円です。処理の順序とルールは、この演習用に設計したものです。",
    [
      0,
      9
    ]
  ],
  [
    "causal",
    "Causal Inference Lab",
    "広告がなくても買っていた人は？",
    "Compare random and targeted ad delivery, build a synthetic control and estimate the impact of ad spending.",
    "広告を無作為に配信した場合と、対象者を絞った場合を比較します。地域別のデータから合成対照群を作り、広告の効果を推定します。",
    "DiD · MMM",
    "science",
    "Choose weights for the comparison regions based on how closely they match the target region before the campaign. Compare the result with a difference-in-differences estimate. A separate regression uses 104 weeks of data to estimate the response by channel.",
    "施策前の推移が対象地域に近づくように、比較地域の重みを決めます。推定結果を差の差法と比較します。別の分析では104週分のデータを使い、チャネルごとの広告効果を回帰分析で推定します。",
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
    "調査結果を一つずつ加えて原因ごとの確率を更新し、次に何を調べれば候補を絞り込めるかを判断します。",
    "BAYES · ENTROPY",
    "ai",
    "Enumerate 256 joint states for eight faults. Multiply prior weights by evidence likelihoods, normalize and rank tests by expected entropy reduction.",
    "8種類の障害の組み合わせ全256通りについて、事前確率に尤度を掛けて正規化します。次に、エントロピーの減少量の期待値が大きい順に検査項目を並べます。",
    "Several faults can occur together, so their probabilities can add up to more than 100%. The model uses simulated observations and assumed probabilities. Its estimates do not measure production risk.",
    "複数の障害が同時に起こり得るため、原因別の確率の合計は100%を超えることがあります。仮定した確率と合成データでの結果です。",
    [
      6
    ]
  ],
  [
    "journey",
    "Customer Journey Reconstruction",
    "断片的なログから購買経路を復元",
    "Replay events that arrived late. Check which identity links you can verify and see how uncertain links change the first recorded touchpoint.",
    "遅れて届くログと共有端末の記録をたどり、本人だと確認できる接点を切り分けます。",
    "GRAPH · BFS",
    "data",
    "Remove duplicate event IDs received by the cutoff time. Use breadth-first search to find the shortest path between a person and a touchpoint.",
    "指定時刻までに届いたイベントからIDの重複を除き、幅優先探索で本人と接点を結ぶ最短経路を探します。",
    "For order K0002, the event count rises from 3 with direct links to 8 under the guarded policy and 10 under the permissive policy. Including the two questionable events changes the first touchpoint.",
    "注文K0002に直接ひも付くイベントは3件です。IDの統合条件を段階的に緩めると、8件、10件と増えます。最後の2件を含めると、最初の接点が変わります。",
    [
      10,
      2
    ]
  ],
  [
    "benchmark",
    "AI Support Benchmark",
    "AIが書いた顧客向けの回答を108問で評価",
    "Check evidence, tone and escalation across 108 cases. Score a single draft or a batch.",
    "回答の根拠や語調、エスカレーションの判断を確認します。下書きは1件ずつでも、まとめてでも採点できます。",
    "108 CASES",
    "ai",
    "The 108 cases combine 12 issues, three stages of investigation and three escalation requirements. Compare answers to the same prompts on seven weighted criteria and review where each lost points.",
    "12種類の問題に、調査の進み具合を3段階、対応条件を3種類組み合わせて108問を作成しました。同じ設問への回答を、重みを付けた7項目で採点し、失点の理由を確認します。",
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
    "Assume each channel has an independent, concave response curve. Allocate ¥1 million at a time to the eligible channel with the highest marginal return. Apply the same lognormal shocks to both plans.",
    "各チャネルの反応を独立した凹関数と仮定し、追加利益が最大の配分先に100万円ずつ投資します。同じ乱数で現行案と提案を比較します。",
    "The default plan splits ¥1 billion into ¥372 million, ¥175 million, ¥300 million and ¥153 million. The allocation depends on the assumed response curves. The model does not account for interactions between channels.",
    "初期設定では10億円を3億7,200万円、1億7,500万円、3億円、1億5,300万円に配分します。配分は想定する反応曲線によって変わります。チャネル間の相互作用は考慮していません。",
    [
      4
    ]
  ]
].map(([id,title,ja,enText,jaText,method,group,enHow,jaHow,enCheck,jaCheck,refs],i)=>({id,title,ja,enText,jaText,method,group,enHow,jaHow,enCheck,jaCheck,refs,no:String(i+1).padStart(2,'0')}));
