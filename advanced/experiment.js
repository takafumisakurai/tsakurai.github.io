(() => {
  'use strict';
  // Two-sided standard-normal tail. Same expression for the one-df SRM test.
  function tail(z) {
    z = Math.abs(z);
    const k = 1 / (1 + .2316419 * z);
    return Math.min(1, .7978845608 * Math.exp(-z * z / 2) * k *
      (.319381530 + k * (-.356563782 + k * (1.781477937 + k * (-1.821255978 + k * 1.330274429)))));
  }

  // Independent Beta(1,1) priors. Sum the finite beta-integral expansion by
  // recurrence to avoid factorials of large counts and floating point overflow.
  function chance(a, b, c, d) {
    let logTerm = 0;
    for (let j = 0; j < a; j++) logTerm += Math.log((b + j) / (b + d + j));
    let sum = 0;
    for (let i = 0; i < c; i++) {
      sum += Math.exp(logTerm);
      logTerm += Math.log((a + i) * (d + i) / ((i + 1) * (a + b + d + i)));
    }
    return Math.min(1, sum);
  }
  function stats(a, b) {
    const p = a.k / a.n, q = b.k / b.n, diff = q - p;
    const pooled = (a.k + b.k) / (a.n + b.n);
    const se = Math.sqrt(p * (1 - p) / a.n + q * (1 - q) / b.n);
    const sd = Math.sqrt(pooled * (1 - pooled) * (1 / a.n + 1 / b.n));
    return {diff, lift: diff / p, p: sd ? tail(diff / sd) : 1,
      lower: diff - 1.96 * se, upper: diff + 1.96 * se,
      srm: tail((a.n - b.n) / Math.sqrt(a.n + b.n)),
      posterior: chance(a.k + 1, a.n - a.k + 1, b.k + 1, b.n - b.k + 1)};
  }
  function count(rows, group, device) {
    const bucket = {group, n: 0, seen: 0, k: 0, loggedBuyers: 0};
    for (const r of rows) {
      if (r.group !== group || (device && r.device !== device)) continue;
      bucket.n++;
      if (r.displayed) bucket.seen++;
      if (r.purchased) {
        bucket.k++;
        if (r.displayed) bucket.loggedBuyers++;
      }
    }
    return bucket;
  }
  function compare(rows) {
    const full = ['A','B'].map(g => count(rows, g));
    const broken = full.map(x => ({...x, n: x.seen}));
    const segments = ['Mobile','Desktop'].map(device => full.map(x => count(rows, x.group, device)));
    const std = full.map((_, i) => segments.reduce((acc, pair) =>
      acc + (pair[0].n + pair[1].n) / rows.length * pair[i].k / pair[i].n, 0));
    return {full, broken, segments, std, result: stats(...full)};
  }
  function sampleSize(p, mde) {
    const q = p + mde, avg = (p + q) / 2;
    return Math.ceil(((1.96 * Math.sqrt(2 * avg * (1 - avg)) +
      .841621 * Math.sqrt(p * (1 - p) + q * (1 - q))) / mde) ** 2);
  }
  // Under the null, independent equal-information blocks give correlated
  // cumulative z-statistics. The counterfactual no-peeking test uses the last z.
  function peek(random, looks, runs = 6000) {
    let ever = 0, end = 0;
    for (let i = 0; i < runs; i++) {
      let walk = 0, hit = false;
      for (let j = 1; j <= looks; j++) {
        walk += Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
        if (Math.abs(walk) > 1.96 * Math.sqrt(j)) hit = true;
      }
      if (hit) ever++;
      if (Math.abs(walk) > 1.96 * Math.sqrt(looks)) end++;
    }
    return {ever: ever / runs, end: end / runs};
  }

  function render(root, ctx) {
    const {cohort, state, t, fmt, rng, metrics, bar, esc} = ctx;
    const {full, broken, segments, result} = compare(cohort);
    const pct = p => fmt(100 * p, 2) + '%';
    const pp = p => (p > 0 ? '+' : '') + fmt(100 * p, 2) + t(' pp', 'ポイント');
    const signed = p => (p > 0 ? '+' : '') + pct(p);
    const pValue = p => p < .0001 ? '&lt; 0.0001' : fmt(p, 4);
    const rate = row => row.k / row.n;
    const name = i => t(['Mobile', 'Desktop'][i], ['モバイル', 'パソコン'][i]);
    const lost = cohort.filter(r => !r.displayed);
    const label = t('Purchase rate', '購入率');
    const change = t('Relative lift', '相対改善率');
    root.innerHTML = `<div class="stack">
      <section class="panel stack">
        <div class="row"><h2>${t('01 / Audit the dashboard','01 / ダッシュボードを検証する')}</h2></div>
        <p>${t('In September, Kinu Market assigned each visitor to A or B once. The dashboard divides the number of distinct buyers in the ledger by the number of visitors with a display record. Change the denominator before deciding whether to roll out B.',
          '9月にKinu Marketを訪れた人を、1人につき1回だけAかBに割り付けました。ダッシュボードでは、受注台帳の購入者数を表示ログに残っている訪問者数で割って購入率を求めています。Bを採用するか決める前に、分母を切り替えてみてください。')}</p>
        <div class="row">${[t('Display log','表示ログ'), t('All assignments','全割付ユーザー')].map((v,i) => `<button data-base="${i}">${v}</button>`).join('')}</div>
        <div data-audit class="stack" aria-live="polite"></div>
        <details><summary>${t('Replay display logging with partial recovery','表示ログの一部が復旧した場合を再現する')}</summary>
          <p>${t('Restore a fraction of the 2,000 missing display records in a separate replay. Keep all 480 B buyers in the numerator. Does a passing SRM test prove that logging is complete?',
            '欠けていた2,000人分の表示ログを一部復旧した場合を試します。分子はBの購入者480人のままです。SRM検定で有意な偏りが検出されなくなれば、ログに漏れがないと言えるでしょうか。')}</p>
          <label>${t('Recovered records','復旧率')} <b data-restored></b>
            <input type="range" data-recover min="0" max="100" step="1" value="${state.recover ?? 95}"></label>
          <div data-replay aria-live="polite"></div>
        </details>
        <details><summary>${t('Trace missing display events by visitor ID','表示ログの欠損を訪問者IDで追う')} · ${fmt(lost.length)}</summary>
          <p>${t('Here are the first six IDs missing from the original display log. A missing record alone cannot establish whether a variation appeared on screen.',
          '元のログで欠けているIDの先頭6件です。ログの欠損だけでは、実際に画面に表示されたかどうかは分かりません。')}</p>
          <div class="table-wrap"><table><thead><tr><th>ID</th><th>${t('Day','日')}</th><th>${t('Assignment','割付')}</th><th>${t('Display','表示記録')}</th><th>${t('Purchased','購入')}</th></tr></thead><tbody>
          ${lost.slice(0,6).map(r => `<tr><td class="mono">${esc(r.id)}</td><td>${r.day}</td><td>${esc(r.group)}</td><td>—</td><td>${r.purchased ? t('Yes','あり') : t('No','なし')}</td></tr>`).join('')}</tbody></table></div>
          <p>${t('Buyers with no display record','表示記録のない購入者')} · ${fmt(lost.filter(x => x.purchased).length)}</p></details>
      </section>
      <section class="panel stack"><h2>${t('02 / Why the result reverses','02 / 集計の逆転を読み解く')}</h2>
        <p>${t('B has a lower purchase rate overall but a higher rate on both mobile and desktop. Give both groups the same mix of devices and compare again.',
          'Bの購入率は全体ではAより低いのに、モバイルでもパソコンでもAを上回っています。両群のモバイル比率をそろえて比べてみてください。')}</p>
        <div class="table-wrap"><table><thead><tr><th>${t('All assigned','全割付')}</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>
          ${[...segments,full].map((pair,i) => `<tr><th>${i === 2 ? t('Overall','全体') : name(i)}</th>${pair.map(r => `<td>${pct(rate(r))}<br><small>${fmt(r.k)} / ${fmt(r.n)}</small></td>`).join('')}<td>${pp(rate(pair[1]) - rate(pair[0]))}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="controls"><label>${t('Mobile share','モバイル比率')} <b data-share></b><input type="range" data-mix min="0" max="100" step="1" value="${state.mix ?? 85}"></label>
          <button data-common>${t('Use pooled mix','全体の比率に戻す')}</button></div>
        <div data-standard></div>
        <p class="small muted">${t('Simpson’s paradox. The mobile share is 80% in A and 90% in B. Audit allocation by device before interpreting adjusted rates as a treatment effect. A 50/50 total does not guarantee balanced groups.',
          'シンプソンのパラドックスです。モバイル比率はAで80%、Bで90%です。全体が均等でも群の構成は異なります。補正後の差を施策の効果と解釈する前に、端末別の割付方法を検証してください。')}</p>
        <div class="row"><button data-causal>${t('Explore selection bias →','選択バイアスを検証する →')}</button></div>
      </section>
      <div class="grid2">
        <section class="panel stack"><h2>${t('03 / Plan the next test','03 / 再実験を設計する')}</h2>
          <label>${t('Minimum detectable increase above 5%','基準の5%から検出したい最小の上昇幅')} <b data-effect></b>
          <input type="range" min="1" max="20" value="${state.mde ?? 5}" data-mde></label>
          <div data-plan></div>
          <p class="small muted">${t('The calculation assumes a fixed sample size, equal groups, a two-sided significance level of 5% and 80% power. It uses a normal approximation and assumes independent visitors. Check logging and assignment by device first.',
          '標本数を事前に決め、両群に均等に割り付ける場合の試算です。各訪問者の行動が独立だと仮定し、両側検定の有意水準を5%、検出力を80%として正規近似で求めます。まず表示ログと端末別の割付を確認してください。')}</p>
        </section>
        <section class="panel stack"><h2>${t('04 / Stop at the first win?','04 / 有意になったら止める？')}</h2>
          <label>${t('Number of looks','途中確認を含む検定回数')} <select data-looks>${[1,2,5,10,20,30].map(i => `<option${(state.looks ?? 10) === i ? ' selected':''}>${i}</option>`).join('')}</select></label>
          <div data-sim></div>
          <p class="small muted">${t('We simulated 6,000 tests with no true effect, adding the same amount of data between checks. Stopping the first time the two-sided p-value falls below 0.05 increases the false positive rate. Set an end point in advance or use a sequential test.',
            '真の効果がゼロの実験を6,000回シミュレートし、検定のたびに同じ量のデータを追加します。両側p値が初めて0.05を下回った時点で止めると、偽陽性率が上がります。終了時点を事前に決めるか、逐次検定を使いましょう。')}</p>
        </section>
      </div></div>`;
    const el = key => root.querySelector('[data-' + key + ']');
    function audit() {
      const fixed = !!state.fixed, pair = fixed ? full : broken;
      const srm = tail((pair[0].n - pair[1].n) / Math.sqrt(pair[0].n + pair[1].n));
      root.querySelectorAll('[data-base]').forEach(b => {
        b.setAttribute('aria-pressed', String(+b.dataset.base === +fixed));
        b.onclick = () => {state.fixed = !!+b.dataset.base; audit();};
      });
      el('audit').innerHTML = metrics([...pair.map(r => [r.group + ' · ' + label, pct(rate(r)), fmt(r.k) + ' / ' + fmt(r.n)]),
        [change, signed(rate(pair[1]) / rate(pair[0]) - 1), pp(rate(pair[1]) - rate(pair[0]))]]) +
        `<div class="grid2"><div><h3>${t('Recorded population','分母に使った人数')}</h3>
          ${pair.map((r,i) => bar(r.group, r.n, full[0].n, fmt(r.n), i ? 'var(--green)' : 'var(--accent)')).join('')}
          <p class="small">SRM · 50/50 · p ${srm < .0001 ? '' : '= '}${pValue(srm)}</p>
          </div><div class="note">${fixed ?
          t('Hold off on rolling out B. It had 20 fewer buyers, but the confidence interval for the difference includes zero. The groups are the same size, yet the device mix still needs investigation.',
            'Bの採用は保留しましょう。Bの購入者はAより20人少ないものの、購入率の差の信頼区間はゼロを含みます。両群の人数は同じでも、端末構成の違いを調べる必要があります。') :
          t('Stop. The sample ratio mismatch (SRM) flags a gap. B lacks 2,000 display records. Buyers and the denominator come from different populations, so inference is disabled.',
            '標本比率の不一致（SRM）を検出しました。Bの表示ログが2,000人分欠けており、分子と分母の対象者が一致しないため、統計的な判定は保留します。')}</div></div>` +
        (fixed ? metrics([[t('95% interval · B − A','95%信頼区間 · B − A'), fmt(result.lower*100,2) + ' … ' + fmt(result.upper*100,2), t('Percentage points','ポイント')],
          [t('Two-sided p','両側p値'), fmt(result.p, 4), t('Pooled z test','比率の差のz検定')],
          ['P(B > A)', pct(result.posterior), t('Independent Beta(1,1) priors','独立なBeta(1,1)事前分布')]]) : '');
    }
    function replay() {
      state.recover = +el('recover').value;
      const missing = Math.round(lost.length * (1 - state.recover / 100));
      const b = full[1].n - missing;
      const srm = tail((full[0].n - b) / Math.sqrt(full[0].n + b));
      el('restored').textContent = state.recover + '%';
      el('replay').innerHTML = `<p><b>B · ${pct(full[1].k / b)}</b> (${fmt(full[1].k)} / ${fmt(b)}) · SRM p ${srm < .0001 ? '' : '= '}${pValue(srm)}</p>
        <p class="note">${!missing ? t('All display records restored. The device imbalance still needs investigation.',
          '表示記録がすべて復旧しました。端末別の偏りは引き続き検証が必要です。') :
          t(fmt(missing) + ' records still missing. ', fmt(missing) + '人分の表示ログがまだ欠けています。') +
          (srm < .05 ? t('The imbalance is detectable at the 5% level.','有意水準5%で偏りを検出できました。') :
            t('The test misses this shortfall at the 5% level. Reconcile individual IDs as well.',
              '有意水準5%では偏りを検出できません。ID単位でも照合してください。'))}</p>`;
    }
    function mix() {
      const x = (state.mix = +el('mix').value) / 100;
      const rates = full.map((_, i) => x * rate(segments[0][i]) + (1 - x) * rate(segments[1][i]));
      el('share').textContent = state.mix + '%';
      el('standard').innerHTML = ['A','B'].map((g,i) => bar(g, rates[i], .17, pct(rates[i]), i ? 'var(--green)' : 'var(--accent)')).join('') +
        `<p><b>B − A · ${pp(rates[1] - rates[0])}</b></p>`;
    }
    function plan() {
      const effect = (state.mde = +el('mde').value) / 1000;
      el('effect').textContent = pp(effect);
      const n = sampleSize(.05, effect);
      el('plan').innerHTML = metrics([[t('Users per arm','1群の人数'),fmt(n),t('Total ','合計 ') + fmt(n*2)]]);
    }
    function sim() {
      state.looks = +el('looks').value;
      const {end, ever} = peek(rng(6581), state.looks);
      el('sim').innerHTML = bar(t('At end','終了時'),end,.33,pct(end)) + bar(t('Any look','途中停止あり'),ever,.33,pct(ever),'var(--amber)');
    }
    el('recover').oninput = replay;
    el('mix').oninput = mix;
    el('common').onclick = () => {el('mix').value = Math.round(100 * (segments[0][0].n + segments[0][1].n) / cohort.length); mix();};
    el('mde').oninput = plan;
    el('looks').onchange = sim;
    el('causal').onclick = () => ctx.go('causal');
    audit(); replay(); mix(); plan(); sim();
  }
  Advanced.register('experiment', {model: {compare, stats, chance, peek, sampleSize}, render});
})();
