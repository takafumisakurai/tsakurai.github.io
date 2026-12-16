(() => {
  'use strict';
  const sampleOrders = (typeof module === 'object' && module.exports
    ? require('./order-sample.js') : window.OrderSample).express(false).ledger;

  const choices = {
    event: {
      complete: ['Order complete', '購入確定'],
      start: ['Checkout start', '購入開始']
    },
    condition: {
      both: ['Both paths', '両方の購入'],
      standard: ['Standard only', '通常のみ'],
      express: ['Express only', '簡易のみ']
    },
    action: {
      prepare: ['Prepare', 'データ作成'],
      send: ['Send', '送信'],
      both: ['Prepare + send', '作成＋送信']
    }
  };
  const prepare = {event:'complete', condition:'both', action:'prepare'};
  const send = {event:'complete', condition:'both', action:'send'};
  const fixed = {order:'AB', A:prepare, B:send};
  const scenarios = {
    missing: {...fixed, A:{...prepare, condition:'standard'}},
    early: {...fixed, order:'BA'},
    twice: {...fixed, A:{...prepare, action:'both'}}
  };
  const samples = {
    standard: {path:'standard', event:'complete', consent:true},
    express: {path:'express', event:'complete', consent:true},
    startStandard: {path:'standard', event:'start', consent:true},
    startExpress: {path:'express', event:'start', consent:true},
    denyStandard: {path:'standard', event:'complete', consent:false},
    denyExpress: {path:'express', event:'complete', consent:false}
  };

  // The payload exists only for one synchronous replay. A second matching
  // sender can reuse it, which makes duplicate requests observable.
  function replay(config, sample) {
    let prepared = false;
    let sends = 0;
    const steps = [];
    for (const id of config.order) {
      const rule = config[id];
      let outcome;
      if (sample.event !== rule.event) outcome = 'unmatched';
      else if (!sample.consent) outcome = 'denied';
      else if (rule.condition !== 'both' && rule.condition !== sample.path) outcome = 'excluded';
      else {
        if (rule.action !== 'send') prepared = true;
        if (rule.action === 'prepare') outcome = 'prepared';
        else if (!prepared) outcome = 'empty';
        else {
          sends++;
          outcome = rule.action === 'both' ? 'builtSent' : 'sent';
        }
      }
      steps.push({id, outcome, sends});
    }
    return {steps, sends, expected: sample.consent && sample.event === 'complete' ? 1 : 0};
  }

  function runBatch(config) {
    const results = Object.fromEntries(Object.entries(samples).map(([id, sample]) => [id, replay(config, sample)]));
    // All orders in a checkout path have identical attributes in this model.
    const orders = sampleOrders.map(row => (row.fast ? results.express : results.standard).sends);
    const count = n => orders.filter(v => v === n).length;
    const controls = Object.values(results).filter(run => run.expected === 0);
    const blocked = controls.filter(run => run.sends === 0).length;
    return {
      results, orders, once:count(1), missed:count(0), duplicate:count(2),
      total:orders.reduce((sum, n) => sum + n, 0),
      blocked, checks:controls.length, pass:count(1) === orders.length && blocked === controls.length
    };
  }

  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = {fixed, choices, scenarios, samples, replay, runBatch};
    return;
  }

  const t = window.LabUI.text;
  const get = id => document.getElementById('tag-' + id);
  const presets = [...document.querySelectorAll('[data-case]')];
  const order = get('order');
  const example = get('example');
  const inputs = [];
  for (const id of ['A', 'B']) {
    for (const [field, values] of Object.entries(choices)) {
      const input = get(field + '-' + id);
      for (const value of Object.keys(values)) {
        const option = document.createElement('option');
        option.value = value;
        input.append(option);
      }
      inputs.push({id, field, input, values});
    }
  }
  const marks = sampleOrders.map(({id}) => {
    const mark = document.createElement('i');
    mark.title=id;
    get('meter').append(mark);
    return mark;
  });

  function hint(batch) {
    if (batch.pass) return t('The rules sent each order once. None of the four control events triggered a request.', '100件の注文を1回ずつ送信できました。対照テスト4件では送信はありませんでした。');
    if (batch.blocked < batch.checks) return t('A purchase was sent at checkout start. Check the event on each sender.', '購入開始時に送信されています。送信するルールのイベントを確認しましょう。');
    if (batch.duplicate) return t('Two rules send the same purchase. Keep only one send action.', '2つのルールが同じ購入を送信しています。送信を1つにまとめましょう。');
    const path = batch.results.express.sends === 0 ? 'express' : 'standard';
    const reason = batch.results[path].steps.map(step => step.outcome);
    const pathName = path === 'express' ? t('Express', '簡易購入') : t('Standard', '通常購入');
    if (reason.includes('excluded')) return pathName + t(' orders fail a rule condition. Check which checkout paths each rule allows.', 'が条件から外れています。両ルールの対象を確認しましょう。');
    if (reason.includes('unmatched')) return t('A rule listens for checkout start. Check which event should trigger the purchase.', '購入開始時に実行されるルールがあります。どのイベントで購入を記録すべきか確認しましょう。');
    if (reason.includes('empty') && reason.includes('prepared')) return t('Send runs before Prepare. Try reversing the rule order.', 'データ作成より先に送信が実行されます。順序を逆にしてみましょう。');
    if (reason.includes('empty')) return t('No rule prepares the purchase payload. Add a Prepare action before sending.', '購入データが作成されません。送信前にデータを作成しましょう。');
    return t('The payload is ready but no rule sends it. Check the actions.', 'データは作成済みですが送信されません。アクションを確認しましょう。');
  }

  function renderTrace(result) {
    const labels = {
      unmatched:t('Event did not match', 'イベント不一致'),
      denied:t('Consent missing', '同意なし'),
      excluded:t('Path excluded', '購入方法が対象外'),
      prepared:t('Payload prepared', 'データ作成'),
      empty:t('No payload to send', 'データ未作成のため送信なし'),
      sent:t('Purchase sent', '購入を送信'),
      builtSent:t('Prepared and sent', 'データ作成と送信')
    };
    get('trace').replaceChildren();
    for (const step of result.steps) {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = t('Rule ', 'ルール ') + step.id;
      const detail = document.createElement('span');
      detail.textContent = labels[step.outcome];
      const tally = document.createElement('code');
      tally.textContent = t('Total ', '累計 ') + step.sends;
      row.dataset.active = String(['prepared', 'sent', 'builtSent'].includes(step.outcome));
      row.append(title, detail, tally);
      get('trace').append(row);
    }
    const passed = result.sends === result.expected;
    get('outcome').dataset.pass = String(passed);
    get('outcome').textContent = (passed ? t('Pass', '合格') : t('Check', '要確認')) +
      t(' · Expected ' + result.expected + ' / sent ' + result.sends, ' · 期待値 ' + result.expected + '件 / 送信 ' + result.sends + '件');
  }

  let scenario = 'missing';
  function render() {
    const config = {order:order.value, A:{}, B:{}};
    for (const {id, field, input} of inputs) config[id][field] = input.value;
    for (const button of presets) button.setAttribute('aria-pressed', String(scenario === button.dataset.case));
    get('rank-' + config.order[0]).textContent = '10';
    get('rank-' + config.order[1]).textContent = '50';

    const batch = runBatch(config);
    // Cross-link only two configurations represented by the shared fixture.
    get('match').hidden = !(batch.pass || (batch.results.standard.sends === 1 &&
      batch.results.express.sends === 0 && batch.blocked === batch.checks));
    get('match').href = '/lab/reconcile.html' + (batch.pass ? '#express-fixed' : '#express');
    get('score').textContent = batch.once;
    get('jump').textContent = t('Sent once · ' + batch.once + ' / 100 · View trace ↓', '1回だけ送信 ' + batch.once + ' / 100件 · 結果を見る ↓');
    get('stats').textContent = t(
      batch.total + ' sends · ' + batch.missed + ' missed · ' + batch.duplicate + ' duplicates',
      '送信 ' + batch.total + '件 · 欠損 ' + batch.missed + '件 · 重複 ' + batch.duplicate + '件'
    );
    get('controls').textContent = t('Control checks passed ', '対照テスト合格 ') + batch.blocked + ' / ' + batch.checks;
    marks.forEach((mark, i) => { mark.dataset.sends = String(batch.orders[i]); });
    get('hint').textContent = hint(batch);
    get('hint').dataset.pass = String(batch.pass);
    renderTrace(batch.results[example.value]);
  }

  function apply(config) {
    order.value = config.order;
    for (const {id, field, input} of inputs) input.value = config[id][field];
    render();
  }

  function reset() {
    example.value = 'express';
    apply(scenarios[scenario]);
  }

  function localize() {
    for (const {input, values} of inputs) {
      for (const option of input.options) option.textContent = t(...values[option.value]);
    }
  }

  for (const button of presets) {
    button.addEventListener('click', () => {
      scenario = button.dataset.case;
      reset();
    });
  }
  for (const input of [order, example, ...inputs.map(({input}) => input)]) input.addEventListener('change', render);
  get('fix').addEventListener('click', () => apply(fixed));
  get('reset').addEventListener('click', reset);
  document.addEventListener('lab:language', () => { localize(); render(); });
  function openSample() {
    scenario = 'missing';
    example.value = 'express';
    apply(location.hash === '#express-fixed' ? fixed : scenarios.missing);
  }
  localize();
  openSample();
  window.addEventListener('hashchange', () => {
    // The mobile 'view trace' anchor is navigation only.
    if (location.hash === '#express' || location.hash === '#express-fixed') openSample();
  });
})();
