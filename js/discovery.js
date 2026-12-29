// Local bilingual index. The query is never put in the address bar or saved.
(() => {
  'use strict';
  const groups = [
    ['Guide','ガイド'],['Project','作品'],['Lab','ラボ'],['Note','ノート'],['Site','サイト'],['Term','用語']
  ];
  // Group, path, title, Japanese title (if different), related terms in both languages.
  const catalog = [
    [0,'/start.html','Guided tours','体験コース','start here introduction 3 5 15 min 初めて はじめに 入門 時間 3分 5分 15分'],
    [0,'/advanced.html','Advanced Lab','上級演習','Kinu Market research engineering 検証ノート データと実装'],
    [2,'/advanced.html#incident','Enterprise Incident Simulator','売上の計測障害を調査する','Kinu SQL · QA 上級演習'],
    [2,'/advanced.html#experiment','A/B Testing Forensics','購入率が20%上昇。B案を採用する？','CVR Kinu SRM · BAYES 上級演習'],
    [2,'/advanced.html#history','Analytics Time Machine','先月の売上が変わった理由','Kinu SHAPLEY 上級演習'],
    [2,'/advanced.html#identity','Identity Graph Engine','端末を共有すると、何人が同じ人に見える？','Kinu UNION–FIND 上級演習'],
    [2,'/advanced.html#processing','Analytics Processing Engine','イベントログから売上を再集計する','Kinu EVENT REPLAY 上級演習'],
    [2,'/advanced.html#causal','Causal Inference Lab','広告がなくても買っていた人は？','Kinu DiD · MMM 上級演習'],
    [2,'/advanced.html#diagnosis','AI Root Cause Analyzer','次に何を調べるべきか','Kinu BAYES · ENTROPY 上級演習'],
    [2,'/advanced.html#journey','Customer Journey Reconstruction','断片的なログから購買経路を復元','Kinu GRAPH · BFS 上級演習'],
    [2,'/advanced.html#benchmark','AI Support Benchmark','AIが書いた顧客向けの回答を108問で評価','Kinu 108 CASES 上級演習'],
    [2,'/advanced.html#optimizer','Marketing Investment Optimizer','10億円をどう配分する？','Kinu MONTE CARLO 上級演習'],
    [0,'/health.html','Measurement Health Dashboard','計測の検証状況','release QA status Launch CI ヘルス ダッシュボード 計測品質 検証結果'],
    [0,'/reference.html','Solution Design Reference','計測設計リファレンス','SDR implementation event eVar prop XDM dictionary 仕様書 変数 設計書'],
    [0,'/lab/qa.html','Implementation QA Checklist','実装チェックリスト','Web SDK Analytics テスト 手順 QA export import restore resume CSV PDF 検証 再開 復元 読み込み'],
    [0,'/lab/troubleshoot.html','Troubleshooting Decision Tree','計測トラブルの切り分け','guide decision tree 診断 フロー 相談 不具合 原因 調査'],
    [0,'/glossary.html','Analytics Glossary','Analytics 用語辞典','dictionary terms definitions 用語集 用語辞書 基礎 用語解説'],
    [0,'/traffic.html','Portfolio clicks','ホームのクリック分析','navigation dashboard Workspace CSV 入口 流入 集計'],
    [4,'/changelog.html','Changelog','更新履歴','changes release history updates リリース'],
    [4,'/ja/','Japanese guide','日本語ガイド','日本語版 目的別に探す Japanese'],
    [0,'/cases.html','Engineering Case Studies','技術課題と解決事例','incident 404 not-found cookie page name alias launch release monitoring QA 障害 ページ名 計測漏れ 調査 修正 事例 公開'],
    [0,'/architecture.html','How This Site Works','このサイトの仕組み','architecture data flow consent analytics target adobe launch privacy 入門 構成 設計 データフロー 同意 本番 仕組み'],
    [1,'/lab/incident.html','Technical Support Lab','消えた17件の注文','end to end technical support incident investigation 100 83 order 17 case お客様 調査 事例 17件 テクニカルサポート 注文 顧客報告 障害 通信'],
    [2,'/lab/shop.html','Sample Shop','模擬ショップ','ec ecommerce store products cart checkout target recommendations 商品 カート 買い物 購入 注文 商品ID'],
    [2,'/lab/media.html','Media Analytics Lab','メディア計測ラボ','audio music seek waveform streaming listener media analytics 再生 シーク 波形 音楽 音声 バッファリング'],
    [2,'/lab/identity.html#journey','Customer Identity','再訪とプロファイル統合','cookie identity consent merge policy shared device 共有端末 同意 クッキー ID 統合 再訪'],
    [2,'/lab/data-view.html#analysis','CJA Analysis','同じデータで集計を比較','scope attribution people visits セグメント 範囲 配分 アトリビューション'],
    [2,'/lab/web-sdk.html#fpid-title','FPID on a return visit','再訪時のFPID','first party device id web sdk 再訪 デバイスID 端末ID'],
    [2,'/lab/web-sdk.html#offer-title','Compare two offers','オファーの表示を比べる','personalization offer プレビュー'],
    [2,'/2.html#timezone','Order time zones','タイムゾーンと注文日','UTC JST time zone day 時差 タイムゾーン 日付 東京'],
    [2,'/5.html#impl','Implementation labels','SDKの識別ラベル','sdk 実装方式'],
    [2,'/5.html#campaign','Campaign Landing','キャンペーン流入','campaign code source 流入元 計測'],
    [2,'/5.html#internal-search','Internal Search','サイト内検索の計測','internal search zero 検索結果 0件'],
    [2,'/5.html#spa','SPA / Component Events','SPAとコンポーネントのイベント','spa single page application route virtual pageview ルート 仮想ページビュー モーダル'],
    [2,'/5.html#consent','Site-wide measurement','同意とAPIエラー','consent api error サイト全体 計測設定 同意 エラー'],
    [2,'/5.html#form','Form Funnel','フォーム','form start error submit 入力エラー フォーム送信'],
    [2,'/5.html#account','Account Lifecycle','アカウント','login sign up logout ログイン ログアウト 登録'],
    [2,'/5.html#media','Media Progress','メディアの再生','video player progress 動画 再生 進捗 メディア計測'],
    [2,'/5.html#placement','Repeated button labels','同じ文言のボタンを区別する','hero product footer cta placement ボタン 位置 比較'],
    [2,'/5.html#data-layer','Data Layer Snapshot','データレイヤーの例','digitalData data layer データレイヤー'],
    [2,'/5.html#catalog-log','Catalog event log','カタログの操作ログ','appmeasurement log 操作ログ'],
    [1,'/lab/case-study.html','Interactive Case Study','','support 100 83 17 missing purchase duplicate add to cart 顧客対応 注文 購入 計測漏れ 欠損 二重 重複 カート 障害 調査'],
    [1,'/lab/case-study.html#duplicate','A cart addition counted twice','カート追加の二重計上','double add duplicate cart double counting 重複 二重送信'],
    [2,'/lab/reconcile.html','Data Reconciliation','注文 ID の突合','100 order id match ledger missing duplicate transaction report 注文 照合 突合 欠落 重複 欠損 台帳 集計 購入'],
    [2,'/lab/har-diff.html','HAR Diff Analyzer','HAR 差分解析','network request before after regression 修正前後 比較 差分 通信 変数 解析 重複 二重送信'],
    [2,'/lab/evaluator.html','AI Answer Evaluator','AI 回答の評価','evidence verification support hallucination 矛盾 生成AI 回答 評価 根拠 事実 確認 顧客対応'],
    [2,'/lab/tags.html','Adobe Tags Simulator','Adobe タグのシミュレーター','launch dtm rules order event condition action ルール 順序 発火 条件 イベント アクション タグ'],
    [2,'/lab/migration.html','Web SDK Migration Lab','Web SDK 移行ラボ','appmeasurement xdm alloy purchase events products eVar 移行 比較 計測漏れ 欠損 購入 売上 データ'],
    [2,'/lab/data-view.html','CJA Data View Simulator','CJA データビューのシミュレーター','customer journey analytics metric persistence dimension timeout データビュー 集計 指標 ディメンション セッション 永続性 売上'],
    [1,'/lab/har.html','Network Request Analyzer','','har adobe analytics web sdk target local logs 通信 解析 ログ ネットワーク'],
    [1,'/lab/assistant.html','AI Support Assistant','','customer response generative ai 生成AI 顧客 回答 調査 計画 サポート'],
    [1,'/lab/challenges.html','Debugging Challenge','','100 83 missing purchases investigation quiz timezone 重複 注文 演習 問題 時差 原因 調査'],
    [1,'/lab/analyzer.html','AI Log Analyzer','','csv counts machine learning 障害 ログ 分析 原因 診断 予測'],
    [1,'/#trace-classifier','Trace Classifier','','ai ml machine learning 分類 機械学習 推定 データ'],
    [1,'/#event-inspector','Event Inspector','','cart clicks payload クリック カート イベント 通信'],
    [1,'/#signal-studio','Signal Studio','','generative art visuals save png アート 可視化 グラフィック 画像'],
    [1,'/#target-feed-validator','Target Feed Validator','','csv recommendations products validation 商品 フィード 検証 重複'],
    [0,'/projects/trace-classifier.html','Trace Classifier guide','Trace Classifier の使い方','19 missing events reporting delivery 19件 送信 集計'],
    [0,'/projects/event-inspector.html','Event Inspector guide','Event Inspector の使い方','cartCount quantity cartValue カート 冊数'],
    [0,'/projects/target-feed-validator.html','Target Feed Validator guide','Target Feed Validator の使い方','CSV price stock error warning 価格 在庫 警告'],
    [0,'/projects/signal-studio.html','Signal Studio guide','Signal Studio の使い方','lines twist tilt png 曲線 ねじれ 角度'],
    [2,'/lab/flow.html','Data Flow Visualizer','','web sdk edge aep cja order データフロー 流れ 可視化 注文'],
    [2,'/lab/evar.html','Analytics Simulator','','evar allocation expiry persistence sales 配分 アトリビューション 売上 有効期限 永続性'],
    [2,'/lab/classification.html','Classification Simulator','','segment past changes campaigns 分類 セグメント 遡及 過去 変更'],
    [2,'/lab/attribution.html','Attribution Playground','','touch first last linear channel models 貢献度 モデル アトリビューション チャネル'],
    [2,'/lab/profile.html','AEP Profile Simulator','','merge policy real time cdp 統合 プロファイル 結合 マージ ポリシー'],
    [2,'/lab/compare.html','Analytics vs CJA','','visits sessions devices people person id 訪問者 人数 セッション 端末 比較'],
    [2,'/lab/xdm.html','XDM Mapper','','appmeasurement web sdk mapping migration 移行 マッピング 変換 変数'],
    [2,'/lab/identity.html','Identity Playground','','graph aep tablet 共有 端末 統合 グラフ ID'],
    [2,'/lab/segments.html','Segment Visualizer','','hit visit visitor container 範囲 セグメント 訪問者 ヒット コンテナ'],
    [2,'/lab/web-sdk.html','Web SDK','','live edge alloy xdm events 実装 イベント テスト送信'],
    [2,'/5.html#catalog','Adobe Analytics','','appmeasurement event virtual pageview 実装 カタログ 仮想ページビュー カスタムイベント'],
    [2,'/lab/target/','Adobe Target','','activities personalization 配信 パーソナライゼーション テスト'],
    [2,'/pdf_embed/index.html','PDF Embed','','viewer events 文書 閲覧 計測'],
    [2,'/customlink/custom_scroll.html','Scroll Tracking','','depth スクロール 到達率'],
    [2,'/3.html','Link Tracking','','download exit custom link リンク 離脱 ダウンロード'],
    [2,'/Cookie/index.html','Cookie & Consent','','storage privacy 同意 管理 クッキー 保存'],
    [2,'/5.html#commerce','E-commerce Sandbox','','product checkout purchase order EC 注文 購入 カート 商品'],
    [2,'/lab/target/ab-manual.html','A/B Test','','target manual split 手動 テスト'],
    [2,'/lab/target/auto-allocate.html','Auto-Allocate','','target 自動配分 自動割り当て'],
    [2,'/lab/target/auto-target.html','Auto-Target','','target 自動ターゲット'],
    [2,'/lab/target/xt.html','Experience Targeting','','adobe target xt audience オーディエンス ターゲティング'],
    [2,'/lab/target/mvt.html','Multivariate Test','','target mvt 多変量テスト'],
    [2,'/lab/target/ap.html','Automated Personalization','','target ap 自動パーソナライゼーション'],
    [2,'/lab/target/recommendations.html','Recommendations','','target products おすすめ レコメンド'],
    [2,'/pdf_embed/1.html','PDF Embed · Minimal viewer','PDF Embed · 簡易版',''],
    [2,'/1.html','Browser information','ブラウザ情報','analytics'],
    [2,'/2.html','Time and clicks','時刻とクリック','analytics'],
    [2,'/4.html','Page transitions','ページ遷移','analytics'],
    [0,'/cases.html#alias','One page, two URLs','同じページに2つのURL','404 cookie not-found 修正前後 追跡'],
    [0,'/cases.html#placement','Click placement','クリック位置の比較','CTA button sdk ボタン 位置 調査'],
    [0,'/cases.html#traffic','Separating test traffic','本番と検証の切り分け','measurement analytics consent テスト 計測 同意 送信先'],
    [0,'/cases.html#release','Release checks','公開時の検証','Adobe SHA-256 hash Launch CDN ライブラリ ハッシュ 公開'],
    [3,'/insights.html#offsets','100 actions, 100 reported','操作100件、集計100件の落とし穴','duplicates missing counts 重複 欠落 突合'],
    [3,'/insights.html#missing-orders','17 missing purchases','レポートにない17件の注文','orders 100 83 注文 欠損'],
    [3,'/insights.html#date-window','One order, two dates','同じ注文に異なる日付','timezone 時差 タイムゾーン'],
    [3,'/insights.html#people','Seven visits or three sessions?','7訪問と3セッションの違い','analytics cja'],
    [3,'/insights.html#segments','A support page in a purchase segment','購入セグメントとサポートページ','hit visit visitor'],
    [3,'/insights.html#tablet','Two accounts, one tablet','共有タブレットと2人のID','identity aep'],
    [3,'/insights.html#xdm-events','Missing purchase events after a Web SDK migration','Web SDK移行と購入イベント','xdm mapping'],
    [3,'/insights.html#page-id','HTTP 200, measured as a 404','開けるページが計測上は404に','cookie alias ページ名'],
    [3,'/insights.html#placement','Three buttons, one click label','3つのボタンが同じクリックに','placement CTA 位置'],
    [3,'/insights.html#edge','What does an Edge response prove?','送信成功で何がわかるか','web sdk HTTP 200'],
    [0,'/cases.html#search-ime','Search with Japanese input','日本語入力とサイト内検索','IME Escape composition キーボード 変換 確定 検索'],
    [0,'/health.html#history','Verification history','検証履歴','release history QA dashboard checks リリース 公開履歴 テスト結果 改善履歴'],
    [0,'/lab/troubleshoot.html#cross','Trace four orders across Analytics, AEP and CJA','Analytics・AEP・CJA で注文4件を追う','person id troubleshooting cross product missing data ingestion 製品横断 トラブルシューティング 取り込み 人物 ID'],
    [2,'/lab/har.html#spec','Check HAR data against the tracking plan','計測仕様の自動照合','HAR specification check HAR QA validation expected events eVar safe export network summary check 計測設計書 自動チェック 匿名化 共有用 レポート 検証 変数'],
    [5,'/glossary.html#evar','eVar','','conversion variable コンバージョン変数 配分 有効期限 永続性'],
    [5,'/glossary.html#prop','prop','','traffic variable トラフィック変数'],
    [5,'/glossary.html#success-event','Success event','成功イベント','custom event カスタムイベント event152'],
    [5,'/glossary.html#classification','Classification','分類','分類ルール'],
    [5,'/glossary.html#segment','Segment','セグメント','container コンテナ'],
    [5,'/glossary.html#attribution','Attribution','アトリビューション','配分'],
    [5,'/glossary.html#tags','Tags','','タグ Launch'],
    [5,'/glossary.html#web-sdk','Web SDK','','websdk alloy sendEvent'],
    [5,'/glossary.html#edge','Edge Network','','エッジ'],
    [5,'/glossary.html#har','HAR','','HTTP Archive'],
    [5,'/glossary.html#xdm','XDM','','experience data model エクスペリエンスデータモデル'],
    [5,'/glossary.html#ecid','ECID','','experience cloud id 訪問者ID'],
    [5,'/glossary.html#identity-graph','Identity graph','ID グラフ','IDグラフ'],
    [5,'/glossary.html#merge-policy','Merge policy','結合ポリシー','mergepolicy マージポリシー 統合'],
    [5,'/glossary.html#dataset','Dataset','データセット','data set'],
    [5,'/glossary.html#connection','Connection','接続','CJA コネクション'],
    [5,'/glossary.html#person-id','Person ID','人物 ID','CJA personid ユーザーID'],
    [5,'/glossary.html#data-view','Data view','データビュー','CJA dataview'],
    [5,'/glossary.html#session','Session','セッション','タイムアウト'],
    [4,'/','Home','ホーム','top トップ'],
    [4,'/#projects','Selected projects','主な作品',''],
    [4,'/#lab','Analytics lab','計測ラボ','一覧'],
    [4,'/#insights','Featured notes','ホームの検証ノート','記事 事例'],
    [4,'/insights.html','Insights','検証ノート','field notes 技術記事'],
    [3,'/insights/web-sdk-purchase.html','Missing purchases after migration','移行後の購入件数の減少','Web SDK data XDM purchase events event7 購入 計測漏れ'],
    [3,'/insights/analytics-cja-visits.html','Comparing visit and session counts','訪問数とセッション数の違い','Adobe Analytics CJA IDs timeout 会員ID 端末ID'],
    [3,'/insights/segment-containers.html','Purchase segment containers','購入セグメントの範囲','Adobe Analytics Hit Visit Visitor ヒット 訪問 訪問者'],
    [3,'/insights/analytics-revenue-gap.html','Reconciling Analytics and CJA revenue','レポートの売上が受注台帳と合わない理由','Adobe Analytics CJA SQL purchaseID 計測漏れ 23.7%'],
    [3,'/insights/ab-test-reversal.html','Why an A/B test result reversed','A/Bテストで購入率が逆転する理由','SRM Simpson シンプソンのパラドックス CVR 表示ログ'],
    [3,'/insights/classification-history.html','Reclassifying past orders','分類の変更と過去の注文数','Adobe Analytics lookback classification data 遡及 ルックバック'],
    [4,'/#about','Contact','連絡先','linkedin'],
    [4,'/privacy.html','Privacy & measurement','プライバシー・計測設定','consent 同意 変更 拒否 許可'],
    [4,'/sitemap_with_titles.html','Site map','サイトマップ','一覧']
  ];
  const normalize = value => value.normalize('NFKC').toLowerCase()
    .replace(/シミュレーター?/g,'simulator').replace(/アナリティクス/g,'analytics').replace(/アドビ/g,'adobe')
    .replace(/([a-z0-9])([ぁ-ヿ一-鿿々])/g,'$1 $2').replace(/([ぁ-ヿ一-鿿々])([a-z0-9])/g,'$1 $2')
    .replace(/[\s&_/·.-]+/g,' ').trim();
  const entries = catalog.map(([group,path,en,ja,keywords]) => ({
    group,path,en,ja:ja || en,title:normalize(en+' '+ja), terms:normalize([en,ja,...groups[group],keywords].join(' '))
  }));
  const byPath = new Map(entries.map(item=>[item.path,item]));
  // Keep symptom matches explicit. Never construct a URL from the query.
  // A phrase can match several topics, so prefer specific causes over generic gaps.
  const symptoms = [
    [/二重(?:計上|送信|発火|計測|カウント)|重複(?:計上|送信|計測|して)|2回(?:発火|送信|計測)|\bduplicate[ds]?\b|double[ -]?count|fires? twice|counted twice/,
      ['/lab/case-study.html#duplicate','/lab/reconcile.html','/lab/har-diff.html']],
    [/(?:cja|aep).*(?:合わな|違う|差が|少な|漏れ|欠損|反映|取れな|missing|differ|mismatch|lower)|(?:missing|mismatch|discrepanc).*?(?:cja|aep)/,
      ['/lab/troubleshoot.html#cross','/lab/compare.html','/lab/flow.html']],
    [/(?:注文|購入|受注|コンバージョン|cv).*(?:少な|足りな|抜け|漏れ|欠け|欠損|落ち|減っ|合わな|反映されな|計測されな|取れな)|(?:missing|fewer|lost|low) (?:orders?|purchases?|conversions?)|(?:orders?|purchases?|conversions?).*(?:missing|low|short|drop|match)/,
      ['/lab/incident.html','/lab/reconcile.html','/lab/troubleshoot.html','/insights.html#missing-orders']],
    [/(?:売上|金額|収益|件数|数値|数字|集計).*(?:合わな|ずれ|ズレ|違う|差が|一致しな|少な)|(?:revenue|sales|counts?).*(?:mismatch|match|differ|wrong|off|lower|discrepanc)/,
      ['/lab/reconcile.html','/lab/troubleshoot.html','/lab/attribution.html']],
    [/(?:タグ|ルール).*(?:発火しな|動かない)|(?:tag|rule).*not fir/,
      ['/lab/tags.html','/lab/har.html#spec','/lab/qa.html']],
    [/反映されな|反映しな|集計されな|計測されな|計測できな|データ.*(?:取れな|とれな|来な|入らな|出な|届かな|出てこな)|(?:data|event|report).*(?:missing|not show|not appear|delay|not collect)|no data|missing data/,
      ['/lab/troubleshoot.html','/insights.html#edge','/lab/har.html#spec','/lab/qa.html']]
  ];
  const fallback = ['/lab/troubleshoot.html','/glossary.html','/sitemap_with_titles.html'].map(path=>byPath.get(path));
  function find(value) {
    const query = normalize(value).replace(/[?!。、]+$/,'').trim();
    if (!query) return entries.slice(0,10);
    const words = query.split(' ');
    const matches = entries.filter(e=>words.every(word=>{
      if (/^[a-z]{1,3}$/.test(word)) return e.terms.split(' ').some(term=>term.startsWith(word));
      return e.terms.includes(word);
    })).sort((a,b)=>score(b)-score(a));
    const phrase = query.replace(/([ぁ-ヿ一-鿿々]) (?=[ぁ-ヿ一-鿿々])/g,'$1');
    const related = symptoms.find(([pattern])=>pattern.test(phrase));
    const term = query.replace(/^what (?:is|are) (?:an? |the )?/,'').replace(/(?:とは|って何|の意味)何?(?:ですか)?$/,'').trim();
    const definitions = term && term !== query ? entries.filter(e=>e.group===5 && e.terms.includes(term)) : [];
    const suggested = related ? related[1].map(path=>byPath.get(path)) : [];
    // Preserve direct title matches, including note titles that describe symptoms.
    if (matches.some(item=>normalize(item.en)===query || normalize(item.ja)===query))
      return [...new Set([...matches,...suggested])];
    return [...new Set([...definitions,...suggested,...matches])];
    function score(item) {
      return (normalize(item.en)===query || normalize(item.ja)===query ? 20 : 0) +
        (item.title.includes(query) ? 5 : 0) + words.filter(w=>item.title.includes(w)).length;
    }
  }
  // Only local, unmeasured pages participate. No query text or visitor state travels with a tour.
  const tours = {
    '3':['/cases.html','/architecture.html'],
    '5':['/lab/case-study.html','/lab/evaluator.html'],
    '15':['/lab/tags.html','/lab/har-diff.html','/lab/migration.html','/lab/reconcile.html','/lab/data-view.html']
  };
  // Carry only the UI language, never the source query (QA tokens, campaigns,
  // search terms). Keep relative links relative for the Analytics nav examples.
  function localeHref(href, base, language) {
    if (!['ja','en'].includes(language) || !href || /^(?:[#?]|[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return href;
    let dest;
    try { dest = new URL(href, base); } catch { return href; }
    if (dest.origin !== new URL(base).origin || dest.pathname === '/ja/') return href;
    // The articles have dedicated URLs. Keep the linked section
    // and any navigation parameters when switching between the two editions.
    if (/^\/(?:ja\/)?(?:advanced|insights(?:\/[a-z-]+)?)\.html$/.test(dest.pathname)) {
      dest.searchParams.delete('lang');
      return (language === 'ja' ? '/ja' : '') + dest.pathname.replace(/^\/ja\//, '/') + dest.search + dest.hash;
    }
    if (!/^\/(?:$|lab\/target\/$|(?:(?:ja\/lab|lab(?:\/target)?|projects|Cookie|customlink|pdf_embed|docs)\/)?[\w-]+\.html$)/.test(dest.pathname)) return href;
    if (dest.pathname.startsWith('/ja/') && language === 'ja') dest.searchParams.delete('lang');
    else dest.searchParams.set('lang', language);
    return href.split(/[?#]/, 1)[0] + dest.search + dest.hash;
  }
  if (typeof document==='undefined') { module.exports={find,entries,tours,symptoms,localeHref}; return; }
  const t = (en,ja)=>document.documentElement.lang==='ja' ? ja : en;
  const node = (tag,cls,txt) => {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(txt!==undefined) el.textContent=txt;
    return el;
  };
  const route = new URLSearchParams(location.search).get('tour');
  const tour = Object.hasOwn(tours,route) && tours[route];
  const step = tour ? tour.indexOf(location.pathname.replace(/^\/ja\//,'/')) : -1;
  function showTour() {
    if (step<0) return;
    const summary='/start.html#tour-'+route;
    for(const [where, edge] of [['beforebegin','top'],['afterend','bottom']]){
      const main=document.querySelector('main');
      const bar=node('div','tour-strip tour-'+edge);
      const course=node('a');
      const next=node('a');
      const title=node('span');
      course.href=summary;
      function destination() {
        const cart = route==='5' && step===0 && location.hash==='#duplicate';
        next.href=step+1<tour.length ? tour[step+1]+'?tour='+route+(cart?'#duplicate':'') : summary;
      }
      destination();
      if (route==='5' && step===0) window.addEventListener('hashchange',destination);
      function label(){
        course.textContent=t('← '+route+' min tour','← '+route+'分コース');
        title.textContent=(step+1)+' / '+tour.length;
        const item=entries.find(e=>e.path===tour[step+1]);
        next.textContent=item ? t('Next · '+item.en,'次へ · '+item.ja)+' →' : t('End tour','コースを終える')+' →';
      }
      label();
      document.addEventListener('lab:language',label);
      bar.append(course,title,next);
      main.insertAdjacentElement(where,bar);
    }
  }
  function setup() {
    const home=document.querySelector('.mast .tools');
    const mount=home || document.querySelector('header[data-lab-header] .lab-nav');
    if (!mount) return;
    showTour();
    const root = document.documentElement;
    const requested = (root.dataset?.reader && root.lang) || root.dataset?.locale || root.dataset?.guide || new URLSearchParams(location.search).get('lang');
    let carry = ['ja','en'].includes(requested) || root.lang === 'ja';
    let lastLanguage = root.lang;
    function localizeLink(link) {
      if (!carry || !link || link.lang || link.hreflang || link.hasAttribute('download')) return;
      const href = link.getAttribute('href');
      const localized = localeHref(href, location.href, root.lang);
      if (localized !== href) link.setAttribute('href', localized);
    }
    function localizeLinks() {
      // A manual switch must also work when storage is unavailable. Do not
      // add query strings to default English links on an untouched visit.
      if (lastLanguage !== root.lang) carry = true;
      lastLanguage = root.lang;
      if (carry) document.querySelectorAll('a[href]').forEach(localizeLink);
    }
    // Static links also work with copy/open in a new tab. Refresh dynamic
    // links at activation after a simulator changes its selected order.
    for (const type of ['click','auxclick','contextmenu']) {
      document.addEventListener(type, event => localizeLink(event.target.closest?.('a[href]')), true);
    }
    const button=node('button','site-find');
    button.type='button';
    button.setAttribute('aria-keyshortcuts','Meta+K Control+K');
    button.setAttribute('aria-haspopup','dialog');
    const glass=document.createElementNS('http://www.w3.org/2000/svg','svg');
    glass.setAttribute('viewBox','0 0 24 24');
    glass.setAttribute('aria-hidden','true');
    const lens=document.createElementNS(glass.namespaceURI,'path');
    lens.setAttribute('d','M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5');
    glass.append(lens);
    button.append(glass);
    mount.insertBefore(button,home ? mount.firstChild : mount.querySelector('#lab-language'));
    const dialog=node('dialog');
    dialog.id='site-search';
    const head=node('div','find-head');
    const input=node('input');
    input.type='search'; input.maxLength=90; input.autocomplete='off'; input.spellcheck=false;
    const close=node('button','find-close','×');
    close.type='button';
    head.append(input,close);
    const count=node('div','find-count');
    count.setAttribute('role','status');
    const results=node('div','find-results');
    const foot=node('div','find-help');
    const hint=node('p','find-empty');
    dialog.append(head,count,hint,results,foot);
    document.body.append(dialog);
    let selected=-1;
    const mark=i=>{
      const rows=results.children;
      if (!rows.length) return;
      if(rows[selected])rows[selected].classList.remove('is-current');
      selected=(i+rows.length)%rows.length;
      rows[selected].classList.add('is-current');
    };
    function draw(){
      selected=-1;
      const items=find(input.value);
      const query=normalize(input.value);
      count.textContent=query ? t(items.length+' result'+(items.length===1?'':'s'),items.length+'件の検索結果') : t('Suggested starting points','おすすめのページ');
      results.replaceChildren();
      hint.hidden=items.length>0;
      hint.textContent=t('No results found. Try one of these pages.','一致するページがありません。次のページからも探せます。');
      for(const item of items.length ? items : fallback){
        const a=node('a','find-match');
        a.href=item.path;
        localizeLink(a);
        a.append(node('span',null,t(item.en,item.ja)),node('small',null,t(...groups[item.group])));
        a.addEventListener('click',()=>{
          if (home) document.dispatchEvent(new CustomEvent('portfolio:result',{detail:item.path}));
          dialog.close();
        });
        a.addEventListener('focus',()=>mark(Array.from(results.children).indexOf(a)));
        results.append(a);
      }
      if(items.length) mark(0);
      results.scrollTop=0;
    }
    function translate(){
      localizeLinks();
      const name=t('Search this site','サイト内検索');
      button.title=name+' (⌘K / Ctrl+K)';
      button.setAttribute('aria-label',name);
      dialog.setAttribute('aria-label',name);
      input.setAttribute('aria-label',name);
      input.placeholder=t('Try “missing orders” or “ECID”','「二重計上」「ECID」などを検索');
      close.setAttribute('aria-label',t('Close search','検索を閉じる'));
      foot.textContent=t('↑ ↓  Select     ↵  Open     Esc  Close','↑ ↓  選択     ↵  開く     Esc  閉じる');
      if(dialog.open)draw();
    }
    function open(){
      if (dialog.open) { input.focus();input.select();return; }
      if(document.querySelector('dialog[open]'))return;
      draw();dialog.showModal();input.focus();
    }
    button.addEventListener('click',open);
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
    dialog.addEventListener('close',()=>{ input.value='';results.replaceChildren(); });
    input.addEventListener('input',draw);
    dialog.addEventListener('keydown',e=>{
      if(e.isComposing || e.keyCode===229)return;
      // A search input otherwise consumes the first Escape to clear the query.
      if(e.key==='Escape'){e.preventDefault();dialog.close();return;}
      if(!results.querySelector('a'))return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        mark(e.key==='ArrowDown' ? selected+1 : selected<0 ? -1 : selected-1);
        results.children[selected].focus({preventScroll:true});
        results.children[selected].scrollIntoView({block:'nearest'});
      }else if(e.target===input && e.key==='Enter' && selected>=0){
        e.preventDefault();results.children[selected].click();
      }else if(e.target.matches('a') && e.key.length===1 && !e.metaKey && !e.altKey && !e.ctrlKey){
        input.focus();input.value+=e.key;draw();
      }
    });
    document.addEventListener('keydown',e=>{
      if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'&&!e.isComposing){
        e.preventDefault();open();
      }
    });
    document.addEventListener('lab:language',translate);
    document.addEventListener('portfolio:language',translate);
    translate();
  }
  // During deferred execution readyState can already be interactive, even
  // when the lab shell that creates the navigation has not run yet.
  if (['loading','interactive'].includes(document.readyState)) document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();
