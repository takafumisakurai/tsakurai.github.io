"""Short, reproducible examples for the English and Japanese lab pages."""

OUTCOMES = {
    'incident': (
        'Start with P-084, the first of 17 express orders the tracking rule missed. Include both checkout paths and count each order ID only once. The report now shows all 100 orders, even after you reload the confirmation pages for P-007 and P-084.',
        'P-084は、計測ルールの対象から漏れた簡易購入17件のうち、最初の注文です。通常購入と簡易購入の両方を対象にして、同じ注文IDは1回だけ数えます。これで、P-007とP-084の注文完了画面を再読み込みしても、集計結果は100件のままです。',
    ),
    'reconcile': (
        'Choose “100 orders, 100 reported” and compare order IDs. Four orders are missing and four others appear twice. The counts match, but the report shows ¥2,600 more in revenue than the ledger.',
        '「注文100件、集計も100件」で注文IDを照合すると、計上漏れが4件、二重計上が4件見つかります。注文数は一致していても、レポートの売上は台帳より2,600円多くなります。',
    ),
    'evar': (
        'Keep allocation set to Most Recent (Last) and compare the Visit and Purchase expiration settings. Cart is the last value set during the first visit. With Visit, it expires when that visit ends. With Purchase, it carries over and gets credit for the ¥6,000 order on the next visit.',
        '配分を「最新の値（最後）」に固定し、有効期限を「訪問」と「購入」で比べます。最初の訪問で最後に設定した値は「Cart」です。「訪問」では訪問が終わるとこの値が失効します。「購入」では次の訪問まで値が残り、6,000円の売上が「Cart」に割り当てられます。',
    ),
    'classification': (
        'Assign Email to codes that start with em- and appeared in November. Choose “Replace existing values” and check September. The Email segment grows from 5 to 13 orders because eight September orders used the same code, em-hello.',
        '11月に使われた「em-」で始まるコードに「メール」を割り当て、「既存の値も上書き」を選びます。すると、9月のメール経由の注文も5件から13件に増えます。9月の8件にも、11月と同じ「em-hello」というコードが使われていたためです。',
    ),
    'profile': (
        'For member M01, delay CRM ingestion until 10:00. The CRM update time is still 09:05, but the timestamp policy now selects Gold instead of Silver. With CRM first in the dataset priority list, the dataset precedence policy selects Gold either way.',
        '会員M01のCRMデータの取り込みを10時に遅らせます。CRMでの更新時刻は9時5分のままでも、「取り込み時刻順」では会員ランクがシルバーからゴールドに変わります。「データセット優先順」でCRMを最優先にすると、取り込み時刻にかかわらずゴールドになります。',
    ),
    'data-view': (
        'Use the most recent channel in each session and extend the timeout from 30 to 60 minutes. Purchase #09, which followed a 36-minute gap, now belongs to the earlier Email session. Revenue attributed to Email rises from ¥12,000 to ¥20,000. Total revenue stays at ¥44,000.',
        '流入元を「セッション内で最新の値」に設定し、タイムアウトを30分から60分に延ばします。前の操作から36分後の購入イベント#09が、メール経由で始まったセッションに含まれるようになります。メール経由の売上は12,000円から20,000円に増えますが、総売上は44,000円のままです。',
    ),
    'flow': (
        'Select “Purchase” and choose “AEP routing off”. Edge returns HTTP 200, but the event never reaches the AEP dataset. Before looking for the purchase in CJA, check where the datastream routes the event.',
        '「購入」と「AEPへの転送が無効」を選びます。EdgeはHTTP 200を返しますが、イベントはAEPのデータセットに届きません。CJAで購入を探す前に、データストリームの転送先を確認しましょう。',
    ),
    'tags': (
        'In “17 missing”, change the condition for Rule A to “Both paths”. When Prepare runs before Send, each of the 100 orders generates one request. Reverse the rule order and Send runs before any purchase data is ready. No requests go out.',
        '「消えた17件」でルールAの条件を「両方の購入」に変更します。「データ作成」の後に「送信」を実行すると、100件の注文を1件につき1回ずつ送信できます。実行順を逆にすると、送信時点で購入データがないため、1件も送信されません。',
    ),
    'attribution': (
        'Choose “Repeat email visits” and look at the Linear model with a 30-day lookback window. It splits the ¥12,000 order evenly across five touchpoints at ¥2,400 each. Three of those touchpoints came from Email, so Email gets credit for ¥7,200.',
        '「メールから再訪する例」を選び、ルックバック期間を30日間にして「Linear（線形）」の結果を見ます。12,000円の注文を5つの接点に均等に配分すると、1接点あたり2,400円です。メール経由の接点は3つあるので、合計7,200円が割り当てられます。',
    ),
    'migration': (
        'When data specifies only event7, it replaces the XDM event list and removes purchase from both express orders. Select “Use XDM alone” for express events and replay the orders. All three purchases now appear. Set priceTotal to the line total and replay again to bring revenue back to ¥8,180.',
        '簡易購入のイベントとしてdataでevent7だけを指定すると、XDMのイベント一覧が上書きされ、2件ともpurchaseが消えます。「XDMだけを使用」を選んで再検証すると、注文数は3件に戻ります。さらにpriceTotalを「行合計（単価 × 数量）」に変更して再検証すると、売上も8,180円に戻ります。',
    ),
    'segments': (
        'Select “Purchase” and “Both days”. The Hit container includes 2 hits, Visit includes 6 and Visitor includes 11. Only Visitor includes the support page that shopper B viewed the day after making a purchase.',
        '「購入」と「2日間」を選びます。抽出されるヒット数は、Hit（ヒット）で2件、Visit（訪問）で6件、Visitor（訪問者）で11件です。訪問者Bが購入の翌日に開いたサポートページまで含むのは、Visitorだけです。',
    ),
    'compare': (
        'Include all 12 web and app events. With a 30-minute timeout, Adobe Analytics counts seven visits by device ID and CJA counts six sessions by member ID. Keep Member ID selected and extend the CJA timeout to 60 minutes. The six sessions merge into three.',
        'Webとアプリの全12イベントを対象にし、無操作時間を30分にそろえます。端末IDで集計するAdobe Analyticsでは7訪問、会員IDで集計するCJAでは6セッションです。CJAの人物IDを「会員ID」のままにして無操作時間を60分に延ばすと、6セッションが3セッションにまとまります。',
    ),
}
