"""Short, reproducible examples for the English and Japanese lab pages."""

OUTCOMES = {
    'incident': (
        'Trace order P-084. It is the first of 17 express orders that the standard checkout rule skips. Include both checkout paths and count each order ID once to recover all 100 orders, even after two receipt reloads.',
        '注文P-084を追うと、通常購入だけを対象にしたルールから簡易購入17件が漏れたことが分かります。両方の購入を対象にして注文IDごとに1回だけ数えると、完了画面を2回再読み込みしても集計は100件です。',
    ),
    'reconcile': (
        'Choose “100 orders, 100 reported” and compare order IDs. Four missing orders and four duplicates cancel out in the count, but reported revenue exceeds the ledger by ¥2,600.',
        '「注文100件、集計も100件」で注文IDを照合すると、欠損と重複が4件ずつ見つかります。件数は一致しても、レポートの売上は台帳より2,600円多くなります。',
    ),
    'evar': (
        'Keep Most Recent allocation and compare Visit and Purchase expiration. Cart was the last value set in the first visit. It expires at the visit boundary under Visit, but earns ¥6,000 on the next visit under Purchase.',
        '配分を「最新の値」にして、有効期限を「訪問」と「購入」で比べます。「訪問」ではCartの値が訪問終了時に失効します。「購入」では次の訪問まで値が残り、Cartに6,000円の売上が付きます。',
    ),
    'classification': (
        'Reclassify the em- codes seen in November as Email, replacing existing values. September’s Email segment grows from 5 to 13 orders because eight September orders used the same em-hello code.',
        '11月に使われた「em-」で始まるコードの分類を「メール」に上書きすると、9月のメール経由の注文も5件から13件に増えます。9月の8件にも同じ「em-hello」というコードが使われていたためです。',
    ),
    'profile': (
        'For member M01, delay CRM ingestion until 10:00. The timestamp-ordered tier changes from Silver to Gold even though the CRM update time stays at 09:05. With CRM first in dataset precedence, the tier stays Gold.',
        '会員M01のCRMデータの取り込みを10時に遅らせると、更新時刻は9時5分のままでも、取り込み時刻順のランクはシルバーからゴールドに変わります。データセット優先順でCRMを最優先にすると、ランクはゴールドのままです。',
    ),
    'data-view': (
        'Use the most recent channel in each session and extend the timeout from 30 to 60 minutes. After 36 minutes of inactivity, purchase #09 now falls in the earlier Email session. Email revenue rises from ¥12,000 to ¥20,000 while total revenue stays at ¥44,000.',
        'セッション内で最新のチャネルを使い、タイムアウトを30分から60分に延ばします。36分の空白を挟んだ購入#09がメール経由のセッションに含まれ、メールの売上は12,000円から20,000円に増えます。総売上は44,000円のままです。',
    ),
    'flow': (
        'Select Purchase and switch to “AEP routing off”. Edge still returns HTTP 200, but the event never reaches the AEP dataset. Check the datastream destination before looking for the purchase in CJA.',
        '「購入」で「AEPへの転送が無効」を選ぶと、EdgeがHTTP 200を返しても、イベントはAEPのデータセットに届きません。CJAで購入を探す前に、データストリームの転送先を確認します。',
    ),
    'tags': (
        'In “17 missing”, change Rule A to “Both paths”. Running Prepare before Send records all 100 orders once. Reverse the rule order and Send finds no purchase data, so it sends nothing.',
        '「消えた17件」でルールAの条件を「両方の購入」に変更します。データ作成の後に送信すると100件を各1回計測できます。実行順を逆にすると送信時点でデータが空のため、1件も送信されません。',
    ),
    'attribution': (
        'Choose “Repeat email visits” and inspect Linear attribution over 30 days. Each of the five touches earns ¥2,400 of the ¥12,000 order. Email accounts for three touches, so it receives ¥7,200.',
        '「メールから再訪する例」で30日間の線形配分を確認します。12,000円の注文を5回の接点に均等配分すると、1回あたり2,400円です。メールは3回登場するので7,200円が割り当てられます。',
    ),
    'migration': (
        'With only event7 in data, the override drops purchase from both express orders. Select “Use XDM alone” for express events and replay to recover all three purchases. Use line totals for priceTotal to bring revenue back to ¥8,180.',
        '簡易購入のイベントをdataでevent7だけに上書きすると、2件のpurchaseが消えます。「XDMだけを使用」で再検証すると注文は3件に戻ります。さらにpriceTotalを行合計にすると、売上も8,180円に戻ります。',
    ),
    'segments': (
        'Select Purchase and Both days. Hit includes 2 hits, Visit includes 6 and Visitor includes 11. Only Visitor includes the support page that B opened the day after buying.',
        '「購入」と「2日間」を選ぶと、対象はヒット単位で2ヒット、訪問単位で6ヒット、訪問者単位で11ヒットです。訪問者Bが購入の翌日に開いたサポートページは、訪問者単位でのみ含まれます。',
    ),
    'compare': (
        'Use all 12 web and app events. At a 30-minute timeout, grouping by device yields seven visits and grouping by member yields six sessions. Keep Member ID and extend the timeout to 60 minutes to see those six sessions merge into three.',
        'Webとアプリの全12イベントを対象にします。無操作時間を30分にそろえると、端末IDでは7訪問、会員IDでは6セッションです。会員IDのまま60分に延ばすと、3セッションにまとまります。',
    ),
}
