(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const t = (en, ja) => window.LabUI.text(en, ja);
  const input = byId('batch-log');
  const preset = byId('preset');
  const reply = byId('reply');
  const header = 'actions,attempted,accepted,reported';
  const samples = {
    purchase: '100,83,83,83',
    healthy: '32,32,32,32\n43,43,43,43',
    transport: '40,40,31,31\n31,31,31,31',
    duplicate: '50,68,68,68',
    reporting: '50,50,50,31',
    mixed: '50,60,54,54\n50,46,46,46'
  };
  const labels = {
    normal: ['Counts match', '件数一致'],
    empty: ['No activity', 'データなし'],
    missing: ['Missing sends', '送信試行の不足'],
    duplicate: ['Extra sends', '送信試行の超過'],
    transport: ['Delivery gap', '受理件数の不足'],
    reporting: ['Reporting gap', 'レポート件数の不足']
  };
  const stages = [['Actions','操作'],['Attempts','送信試行'],['Accepted','受理'],['Reported','レポート']];
  // The numbers narrow the search, but cannot distinguish between causes within one stage.
  const checks = {
    missing: {
      causes:['A trigger may exclude one route, or consent may be absent for part of the batch.', '特定の経路が発火条件から外れているか、一部の操作で同意が得られていない可能性があります。'],
      step:['Compare the data layer and tag conditions for two routes. Check consent at the time of each action.', '経路ごとにデータレイヤーと発火条件を照合し、各操作時点の同意状態を確認します。'],
      next:['compare the trigger conditions and consent state for the affected actions', '該当操作の発火条件と同意状態を照合します']
    },
    duplicate: {
      causes:['Two rules may handle one action, or a retry may repeat a request.', '同じ操作で複数のルールが発火したか、リトライで再送された可能性があります。'],
      step:['Group attempts by test ID. Compare rule names and request times within each group.', 'テストIDごとに送信試行をまとめ、ルール名とリクエスト時刻を照合します。'],
      next:['check whether the same action triggered multiple requests or retries', '同じ操作から複数の送信やリトライが発生していないか確認します']
    },
    transport: {
      causes:['A request may have been interrupted, or a response may be missing from the log.', '送信が中断されたか、応答の記録が一部欠けている可能性があります。'],
      step:['Match each attempt to a response by test ID. Check for canceled requests and missing acknowledgments.', 'テストIDと応答を突き合わせ、キャンセルされた通信や受理の記録がない試行を調べます。'],
      next:['match send attempts to responses and check for interrupted requests', '送信試行と応答を照合し、通信の中断がないか確認します']
    },
    reporting: {
      causes:['A reporting filter or processing delay may explain the difference.', 'レポートの絞り込み条件や処理の遅れが差に影響している可能性があります。'],
      step:['Verify the report destination, time zone and filters. Compare the same window again after processing.', '集計先、タイムゾーン、フィルターを確認し、処理後に同じ期間で再集計します。'],
      next:['verify the report filters, destination and processing window', '集計先、絞り込み条件、処理対象の時間帯を確認します']
    }
  };
  let result, issue, replyLang, copyVersion = 0;

  const quantity = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');

  function parse(raw) {
    if (raw.length > 4096) return {error:['The log can contain up to 4,096 characters.', '入力は4,096文字以内にしてください。']};
    const rows = [];
    const lines = raw.split(/\r\n?|\n/);
    let first = true;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const fields = line.split(',').map(s => s.trim());
      const isHeader = first && fields.join(',').toLowerCase() === header;
      first = false;
      if (isHeader) continue;
      if (rows.length >= 24) return {error:['Use up to 24 data rows.', 'データは24行以内にしてください。']};
      if (fields.length !== 4 || fields.some(s => !/^(?:\d{1,2}|100)$/.test(s))) {
        return {error:['Line ' + (i+1) + ' needs four comma-separated integers from 0 to 100.', (i+1) + '行目に0〜100の整数を4つ、カンマ区切りで入力してください。']};
      }
      const counts = fields.map(Number);
      if (counts[2] > counts[1] || counts[3] > counts[2]) {
        return {error:['Line ' + (i+1) + ' must follow reported ≤ accepted ≤ attempted.', (i+1) + '行目はレポート件数 ≤ 受理数 ≤ 送信試行数にしてください。']};
      }
      rows.push(counts);
    }
    return rows.length ? {rows} : {error:['Enter at least one data row.', 'データを1行以上入力してください。']};
  }

  function summarize(rows) {
    const totals = [0,0,0,0];
    const gaps = new Map();
    let anomalous = 0;
    const predictions = rows.map(counts => {
      const [actions,attempted,accepted,reported] = counts;
      counts.forEach((n,i) => {totals[i] += n;});
      if (!actions && !attempted) return {counts,label:'empty'};
      const vote = window.TraceModel.predict({actions,attempted,accepted,reported});
      if (counts.some(n => n !== actions)) anomalous++;
      // Compute before summing. A duplicate in one batch can hide a loss in another.
      const changes = {missing:actions-attempted, duplicate:attempted-actions,
        transport:attempted-accepted, reporting:accepted-reported};
      for (const [label,n] of Object.entries(changes)) {
        if (n <= 0) continue;
        const gap = gaps.get(label) || {label, count:0, batches:0, votes:0};
        gap.count += n;
        gap.batches++;
        if (vote.label === label) gap.votes += vote.votes;
        gaps.set(label,gap);
      }
      return {counts,...vote};
    });
    const ranking = [...gaps.values()].sort((a,b) => b.count-a.count || b.votes-a.votes);
    return {predictions,totals,anomalous,ranking};
  }

  function node(tag, value, className) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (className) el.className = className;
    return el;
  }

  function drawFlow({totals, predictions, anomalous}) {
    const delta = totals[3] - totals[0];
    const max = Math.max(...totals, 1);
    const counts = byId('stage-counts'), changes = byId('stage-deltas');
    byId('flow-title').textContent = !totals.some(Boolean) ? t(...labels.empty)
      : delta ? t(quantity(Math.abs(delta), delta < 0 ? 'fewer event' : 'extra event') + ' in the report', '操作数に対して ' + Math.abs(delta) + '件' + (delta < 0 ? '不足' : '超過'))
      : anomalous ? t('Matching totals hide gaps','合計は一致、内訳に差あり') : t(...labels.normal);
    byId('flow-summary').textContent = t('Batches with gaps · ' + anomalous + ' / ' + predictions.length,
      '差のあるバッチ数 · ' + anomalous + ' / ' + predictions.length);
    counts.replaceChildren();
    changes.replaceChildren();
    totals.forEach((n,i) => {
      const cell = node('span',t(...stages[i]));
      cell.append(node('strong',String(n)));
      counts.append(cell);
      if (i) {
        const change = n - totals[i-1];
        changes.append(node('li', (change > 0 ? '+' : '') + change, change ? 'changed' : ''));
      }
    });
    // Scale both edges about y=60. Each stage spans the center of its column.
    const points = sign => totals.map((n,i)=>[60+120*i,60 + sign*52*n/max]);
    const top = points(-1), bottom = points(1);
    const line = pts => 'M0,' + pts[0][1] + ' L' + pts.join(' ') + ' L480,' + pts[3][1];
    byId('volume').setAttribute('d', line(top) + ' L480,' + bottom[3][1] + ' L' + bottom.slice().reverse().join(' ') + ' L0,' + bottom[0][1] + ' Z');
    byId('edges').setAttribute('d', line(top) + ' ' + line(bottom));
    const list = byId('predictions');
    list.replaceChildren();
    predictions.forEach(({counts,label,votes,k},index) => {
      const row = node('li');
      const vote = k ? ' · ' + votes + '/' + k : '';
      row.append(node('code', String(index+1).padStart(2,'0') + '   ' + counts.join(' → ')), node('span',t(...labels[label]) + vote));
      list.append(row);
    });
  }

  function renderRanking({ranking,totals}) {
    const list = byId('ranking');
    list.replaceChildren();
    byId('rank-guide').hidden = !ranking.length;
    if (!ranking.length) {
      const item = node('li');
      item.append(node('p', totals.some(Boolean)
        ? t('Counts match within each batch. Pair test IDs across stages to rule out a missing event masked by a duplicate.', '各行で件数は一致しました。欠損と重複が同じ行で相殺されていないか、各段階のテストIDを照合します。')
        : t('No events to classify. Start with a test action and record all four counts.', '判定できるイベントがありません。テスト操作を行い、4段階の件数を記録してください。')));
      list.append(item);
    }
    for (const {label,count,batches} of ranking) {
      const item = node('li');
      const evidence = t('Gap of ' + count + ' · ' + batches + (batches === 1 ? ' batch' : ' batches'), '差 ' + count + '件 · ' + batches + 'バッチ');
      item.append(node('h3',t(...labels[label])), node('p',evidence,'evidence'), node('p',t(...checks[label].causes)), node('p',t(...checks[label].step),'step'));
      list.append(item);
    }
  }

  function draft({totals,ranking},lang) {
    const [a,b,c,d] = totals;
    const ja = lang === 'ja';
    if (!totals.some(Boolean)) return ja
      ? 'ご連絡ありがとうございます。対象の記録はすべて0件のため、現時点では計測状況を判断できません。対象期間とテスト操作の有無を確認させてください。'
      : 'Thank you for reaching out. All four counts are zero, so there is too little information to assess tracking. Could you confirm the time window and whether a test action occurred?';
    const top = ranking[0];
    const same = a === d && top;
    if (ja) {
      const evidence = 'お知らせいただいた集計では、操作' + a + '件に対し、送信試行は' + b + '件、受理は' + c + '件、レポートへの反映は' + d + '件でした。';
      const next = top
        ? (same ? '操作の総数とレポートの件数は一致しますが、内訳に差があります。' : '') + '件数だけで原因は特定できないため、まず' + checks[top.label].next[1]
        : '各段階の件数は一致しています。次に、各段階のイベントを1件ずつ照合します。';
      return 'お問い合わせありがとうございます。\n\n' + evidence + '\n\n' + next + '確認結果がまとまり次第、改めてご報告いたします。';
    }
    const evidence = 'The counts you shared show ' + quantity(a,'action') + ', ' + quantity(b,'send attempt')
      + ', ' + quantity(c,'accepted event') + ' and ' + quantity(d,'reported event') + '.';
    const next = top
      ? (same ? 'The overall totals match, but the individual counts differ. ' : '') + 'We cannot identify the cause from counts alone. We will first ' + checks[top.label].next[0] + '.'
      : 'The counts match at every stage. Next, we will check that we can trace each event from the original action to the report.';
    return 'Thank you for reaching out.\n\n' + evidence + '\n\n' + next + ' We will follow up with our findings.';
  }

  function showReply(lang) {
    copyVersion++;
    replyLang = lang;
    reply.lang = lang;
    reply.value = result ? draft(result,lang) : '';
    byId('copy-state').textContent = '';
    for (const code of ['en','ja']) byId('reply-' + code).setAttribute('aria-pressed',String(lang === code));
  }

  // These cases have no receipt acknowledgments. Keep that field unknown,
  // rather than inventing an input for the four-stage classifier.
  let sample = null;
  function renderCase() {
    const counts = [];
    const back = byId('case-trace');
    const assist = byId('case-assist');
    let name, finding, limit;
    assist.hidden = false;
    if (sample === 'cart' || sample === 'person') {
      const cart = sample === 'cart';
      const [before,after] = cart ? [24,48] : [80,72];
      name = cart ? t('Cart additions','カート追加') : t('CJA connection','CJAへの取り込み');
      counts.push([cart ? t('Cart updates','更新回数') : t('Source rows','元の行数'),before],
        [cart ? t('Reported adds','追加の集計') : t('Rows added','追加した行数'),after],
        [t('Difference','差分'), (after > before ? '+' : '') + (after-before)]);
      finding = cart
        ? t('The report shows an average of two additions per update. Check whether two scripts tracked the same click ID.',
          'カートの更新1回あたり、平均2件の追加が計上されています。複数の処理が同じクリックIDでイベントを送信していないか確認します。')
        : t('The connection has eight fewer rows than the dataset. Check whether the field selected as the Person ID is empty in any skipped rows.',
          'CJAの接続に追加された行数は元のデータより8行少なくなっています。スキップされた行で、Person IDに指定した項目が空になっていないか確認します。');
      limit = t('These two counts alone cannot establish the cause. Continue with the same sample to see what the records show.',
        '2つの件数だけでは原因を確定できません。同じ架空の事例で調査を続けます。');
      back.href = cart ? '/lab/case-study.html#duplicate' : '/lab/flow.html#person';
      back.textContent = cart ? t('Inspect the senders','送信元を調べる') : t('Trace the data flow','データの流れを追う');
      assist.href = '/lab/assistant.html#' + (cart ? 'duplicate' : 'person') + '-1';
    } else {
      const {ledger, requests, report} = window.Reconciliation.records(sample);
      const hash = window.Reconciliation.encode(sample);
      const sent = requests.length, orders = ledger.length, reported = report.length;
      name = sample.sample === 'express' ? t('Express checkout','簡易購入の計測') : t('Order audit','注文の照合');
      counts.push([t('Orders','注文台帳'),orders], [t('Requests','購入送信'),sent],
        [t('Accepted','受理'),'—'], [t('Reported','購入集計'),reported]);
      const gaps = [];
      if (sent > orders) gaps.push(t('Requests exceed orders by ' + (sent-orders) + '.', '注文より送信が' + (sent-orders) + '件多くなっています。'));
      if (sent < orders) gaps.push(t('There are ' + (orders-sent) + ' fewer requests than orders.', '注文より送信が' + (orders-sent) + '件少なくなっています。'));
      if (sent > reported) gaps.push(t('The report counts ' + (sent-reported) + ' fewer purchases than requests.', '送信より集計が' + (sent-reported) + '件少なくなっています。'));
      if (reported === orders) gaps.push(t('Matching totals can hide duplicates and missing purchases. Check each order ID.', '合計が一致しても欠損と重複が相殺されることがあります。注文IDごとに確認してください。'));
      finding = gaps.join(t(' ',''));
      limit = t('This sample has no record of how many events were accepted. The tool compares only the available counts and skips the four-stage model.',
        '受理の記録がないため、受理数は不明です。4段階のモデルは使わず、記録のある件数だけを比較しています。');
      byId('reconcile-link').href = back.href = '/lab/reconcile.html' + hash;
      back.textContent = t('Compare the same order IDs','同じ注文IDで突合する');
      assist.hidden = sample.sample !== 'express';
      assist.href = '/lab/assistant.html#purchase-' + (sample.express ? '3' : '1');
    }
    byId('case-label').textContent = name;
    byId('case-finding').textContent = finding;
    byId('case-limit').textContent = limit;
    const cells = byId('case-values');
    cells.replaceChildren();
    for (const [label,value] of counts) {
      const cell = node('div');
      cell.append(node('dt',label),node('dd',String(value)));
      cells.append(cell);
    }
  }

  function render() {
    byId('case-counts').hidden = !sample;
    byId('csv-mode').hidden = byId('csv-method').hidden = !!sample;
    byId('log-next').hidden = !!sample || preset.value !== 'purchase';
    byId('reconcile-link').href = '/lab/reconcile.html' + (!sample && preset.value === 'purchase' ? '#express' : '');
    if (sample) {
      byId('findings').hidden = true;
      renderCase();
      return;
    }
    const error = byId('log-error');
    error.hidden = !issue;
    error.textContent = issue ? t(...issue) : '';
    input.setAttribute('aria-invalid',String(!!issue));
    byId('findings').hidden = byId('flow-content').hidden = !result;
    if (result) {
      drawFlow(result);
      renderRanking(result);
    } else {
      byId('flow-title').textContent = issue ? t('Check the log','入力内容をご確認ください') : t('Ready to analyze','分析の準備ができました');
      byId('flow-summary').textContent = t('Select a scenario or edit the log and choose Analyze log.', 'シナリオを選ぶか、ログの編集後に「ログを分析」を押してください。');
    }
    showReply(replyLang || t('en','ja'));
  }

  function analyze() {
    const parsed = parse(input.value);
    result = parsed.rows ? summarize(parsed.rows) : null;
    issue = parsed.error;
    render();
  }
  function load(name, data = samples[name]) {
    preset.value = name;
    input.value = header + '\n' + data;
    analyze();
  }
  function edited() {
    preset.value = 'custom';
    issue = result = null;
    render();
  }
  function loadFragment() {
    sample = window.Reconciliation.decode(location.hash);
    if (['#person', '#cart'].includes(location.hash)) sample = location.hash.slice(1);
    if (sample) {
      result = issue = null;
      input.value = reply.value = '';
      render();
      return;
    }
    const trace = /^#trace=(\d{1,3},\d{1,3},\d{1,3},\d{1,3})$/.exec(location.hash);
    if (trace) load('custom',trace[1]);
    else load(location.hash === '#mixed' ? 'mixed' : 'purchase');
  }

  preset.addEventListener('change',() => {
    if (Object.hasOwn(samples, preset.value)) load(preset.value);
    else {
      location.hash = '#' + preset.value;
      loadFragment();
      byId('case-trace').focus();
    }
  });
  byId('analyze').addEventListener('click',analyze);
  byId('clear-log').addEventListener('click',() => {
    input.value = '';
    edited();
    input.focus();
  });
  input.addEventListener('input',edited);
  for (const lang of ['en','ja']) byId('reply-' + lang).addEventListener('click',()=>showReply(lang));
  byId('copy-reply').addEventListener('click',async () => {
    if (!result) return;
    const version = ++copyVersion;
    try {
      await navigator.clipboard.writeText(reply.value);
      if (copyVersion === version) byId('copy-state').textContent = t('Copied','コピーしました');
    } catch {
      if (copyVersion !== version) return;
      reply.focus();
      reply.select();
      byId('copy-state').textContent = t('Draft selected. Copy it manually.', '選択した文面を手動でコピーしてください。');
    }
  });
  document.addEventListener('lab:language',() => {replyLang = null; render();});
  window.addEventListener('hashchange',loadFragment);
  loadFragment();
})();
