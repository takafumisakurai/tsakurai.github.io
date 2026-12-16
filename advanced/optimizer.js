// Kinu Market · annual plan. Monetary flows are in ¥ millions, unit LTV in yen.
(function () {
  'use strict';

  const channels = ['Search', 'Display', 'Social', 'Email'];
  const share = [42, 26, 20, 12];
  const scale = [220, 300, 280, 70];
  const audience = [16000, 8000, 14000, 7000];
  const unitLTV = [100000, 90000, 110000, 120000];
  const defaults = () => ({
    budget:1000, band:50, objective:'fixed', margin:50, cv:30, channel:2,
    ltv:unitLTV.slice(), locked:channels.map(() => false)
  });
  const sum = a => a.reduce((x, y) => x + y, 0);
  const response = (i, spend, factor) =>
    -audience[i] * factor * Math.expm1(-spend / scale[i]);

  function scenario(settings, factors = [1, 1, 1, 1]) {
    const {budget, band, locked, ltv, margin} = settings;
    return channels.map((name, i) => {
      const base = budget * share[i] / 100;
      const change = locked[i] ? 0 : Math.floor(base * band / 100);
      const lower = Math.max(0, base - change);
      const upper = Math.min(budget, base + change);
      const customers = x => response(i, x, factors[i]);
      const gross = x => customers(x) * ltv[i] * margin / 1e8;
      const gain = x => gross(x + 1) - gross(x);
      return {name, base, lower, upper, customers, gross, gain, factor:factors[i]};
    });
  }

  // Separable concave curves give four decreasing sequences of marginal gains.
  // Taking the best next unit merges them in exact order, respecting each prefix.
  function solve(rows, budget, objective) {
    const spend = rows.map(r => r.lower);
    if (rows.some(r => r.lower > r.upper) || sum(spend) > budget ||
        (objective !== 'cap' && sum(rows.map(r => r.upper)) < budget))
      throw new RangeError('Infeasible spending limits');
    for (let left = budget - sum(spend); left > 0; left--) {
      let best = -1, value = objective === 'cap' ? 1 : -Infinity;
      rows.forEach((r, i) => {
        const x = spend[i];
        if (x >= r.upper) return;
        const score = objective === 'customers' ? r.customers(x + 1) - r.customers(x) : r.gain(x);
        if (score > value) { best = i; value = score; }
      });
      if (best < 0) break;
      spend[best]++;
    }
    return spend;
  }

  function evaluate(rows, spend) {
    const cost = sum(spend);
    const gross = rows.map((r, i) => r.gross(spend[i]));
    const counts = rows.map((r, i) => r.customers(spend[i]));
    const customers = sum(counts);
    const cac = customers ? cost * 1e6 / customers : null;
    return {spend, cost, gross, counts, customers, cac, profit:sum(gross) - cost};
  }

  // Common random numbers ensure that identical plans have exactly zero delta.
  // For a lognormal variable with expected value 1, sigma² = log(1 + CV²).
  function simulate(before, after, cv, random, trials = 2000) {
    const variance = Math.log1p((cv / 100) ** 2);
    const sigma = Math.sqrt(variance);
    const delta = after.gross.map((x, i) => x - before.gross[i]);
    const draws = [];
    for (let j = 0; j < trials; j++) {
      let change = before.cost - after.cost;
      for (const diff of delta) {
        const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
        change += diff * Math.exp(sigma * z - variance / 2);
      }
      draws.push(change);
    }
    draws.sort((a, b) => a - b);
    const q = p => draws[Math.floor((trials - 1) * p)];
    return {draws, p10:q(.1), p50:q(.5), p90:q(.9), wins:draws.filter(v => v > 0).length};
  }

  const model = {defaults, scenario, solve, evaluate, simulate};
  function render(root, ctx) {
    const {t, fmt, rng, metrics, state, shared} = ctx;
    if (!state.ltv) Object.assign(state, defaults());
    const names = t(channels, ['検索広告', 'ディスプレイ', 'SNS広告', 'メール']);
    const options = (values, selected) => values.map(([v, name]) =>
      '<option value="' + v + '"' + (v === selected ? ' selected' : '') + '>' + name + '</option>').join('');
    const signed = (x, d = 0) => (x > 0 ? '+' : '') + fmt(x, d);
    const yen = x => x === null ? '—' : '¥' + fmt(x);
    const million = (x, sign = false) => {
      const n = sign ? signed(x, 1) : fmt(x, 1);
      return t((x < 0 ? '−' : sign && x > 0 ? '+' : '') + '¥' + fmt(Math.abs(x), 1) + 'M', n + '百万円');
    };
    const units = t('¥ million', '百万円');
    const budgetLabel = v => t('¥' + fmt(v) + 'M', v / 100 + '億円');
    const caption = t('Reference', '基準案');
    const plan = t('Proposed', '提案');
    const chart = t('Response curve', '広告費と獲得人数');
    const hasFit = () => Array.isArray(shared.mediaMultipliers) && shared.mediaMultipliers.length === 4 &&
      shared.mediaMultipliers.every(x => Number.isFinite(x) && x > 0 && x <= 3);

    root.innerHTML = `
      <style>
      .opt-plan .opt-bars{display:grid;gap:1.05rem}
      .opt-plan .opt-line{display:flex;gap:.6rem;justify-content:space-between;align-items:baseline;flex-wrap:wrap}
      .opt-plan .opt-track{height:8px;background:var(--soft);margin-top:5px;border-radius:3px}
      .opt-plan .opt-track i{display:block;height:100%;border-radius:3px;background:var(--accent)}
      .opt-plan .opt-track.ref i{background:#8294aa}
      .opt-plan .opt-key{display:inline-block;width:.8rem;height:.5rem;border-radius:2px;margin-right:.3rem}
      .opt-plan svg{width:100%;height:auto;display:block;overflow:visible}
      .opt-plan svg text{font:12px ui-monospace,monospace;fill:var(--muted)}
      .opt-plan .opt-field{display:flex;align-items:center;justify-content:space-between;gap:.6rem;flex-wrap:wrap}
      .opt-plan .opt-field select{max-width:100%}
      .opt-plan .opt-row{display:flex;flex-wrap:wrap;gap:1rem;justify-content:space-between;font-variant-numeric:tabular-nums}
      .opt-plan .opt-row span{display:grid;gap:.25rem}
      .opt-plan .opt-row b{color:var(--ink)}
      .opt-plan .opt-lock{min-width:1rem}
      .opt-plan output{font-variant-numeric:tabular-nums}
      .opt-plan .controls label{grid-template-columns:minmax(0,1fr)}
      .opt-plan .controls label:nth-child(2){flex-basis:252px}
      .opt-plan [data-risk]{font-variant-numeric:tabular-nums}
      .opt-plan [data-risk] h3{margin-bottom:.65rem}
      .opt-plan table{white-space:nowrap}
      @media(max-width:520px){
        .opt-plan .controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
        .opt-plan .controls label:nth-child(2),.opt-plan .controls label:nth-child(4){grid-column:1/-1}
        .opt-plan .controls label:nth-child(3){grid-column:2;grid-row:1}
        .opt-plan .metrics strong{font-size:clamp(16px,4.7vw,21px)}
      }
      </style>
      <div class="stack opt-plan">
        <div class="controls">
          <label>${t('Annual budget','年間予算')}
            <select data-opt="budget">${options([600, 800, 1000, 1200, 1400].map(b => [b, budgetLabel(b)]), state.budget)}</select>
          </label>
          <label>${t('Objective','最適化の目的')}
            <select data-opt="objective">${options([
              ['fixed', t('Profit · spend all','利益最大化・全額配分')],
              ['cap', t('Profit · allow savings','利益最大化・未消化可')],
              ['customers', t('Customers · spend all','獲得人数最大化・全額配分')]
            ], state.objective)}</select>
          </label>
          <label>${t('Change per channel','各チャネルの変更幅')}
            <select data-opt="band">${options([0, 15, 30, 50, 100, 1000].map(v =>
              [v, v === 1000 ? t('No limit','制限なし') : '±' + v + '%']), state.band)}</select>
          </label>
          <label><span>${t('Gross margin','粗利率')} <output data-margin>${state.margin}%</output></span>
            <input type="range" data-opt="margin" min="15" max="75" step="5" value="${state.margin}">
          </label>
        </div>
        <div data-source></div>
        <div data-stats aria-live="polite"></div>
        <div class="grid2">
          <section class="panel stack">
            <div class="opt-field"><h2>${t('Where the budget goes','予算の配分')}</h2><span class="muted small">${units}</span></div>
            <div class="row small muted">
              <span><i class="opt-key" style="background:#8294aa"></i>${caption}</span>
              <span><i class="opt-key" style="background:var(--accent)"></i>${plan}</span>
            </div>
            <div data-bars class="opt-bars"></div>
            <div class="small muted" data-savings></div>
          </section>
          <section class="panel stack">
            <div class="opt-field"><h2>${chart}</h2>
              <select aria-label="${t('Inspect channel','確認するチャネル')}" data-opt="channel">${options(names.map((n, i) => [i, n]), state.channel)}</select>
            </div>
            <div data-curve></div>
          </section>
        </div>
        <div class="note" data-advice></div>
        <section class="panel stack">
          <h2>${t('How often does the proposal win?','提案の利益が基準案を上回る確率は？')}</h2>
          <div class="grid2">
            <div data-hist></div>
            <div class="stack">
              <label class="stack"><span>${t('Channel response uncertainty (CV)','獲得人数の変動係数（CV）')} <output data-cv>${state.cv}%</output></span>
                <input data-opt="cv" type="range" min="0" max="80" step="5" value="${state.cv}">
              </label>
              <div data-risk></div>
              <p class="small muted">${t('2,000 paired simulations apply the same market shocks to both plans. The slider changes the spread of outcomes while keeping expected results fixed.',
                '2,000回の試行で、両案に同じ市場変動を与えます。スライダーで予測のばらつきを変えても、期待値は変わりません。')}</p>
            </div>
          </div>
        </section>
        <section class="panel stack">
          <h2>${t('Channel economics','チャネル別の採算')}</h2>
          <p class="small muted">${t('Set lifetime revenue per new customer (LTV) or lock a channel’s share at the reference level. CAC is the proposed spend divided by the number of additional customers it brings in. Spending and limits are in millions of yen.',
            '顧客1人あたりの生涯売上（LTV）を変更したり、配分を基準案に固定したりできます。顧客獲得単価（CAC）は、提案した広告費を、その広告で増える顧客数で割った値です。広告費と配分の上下限は百万円単位で表示します。')}</p>
          <div class="table-wrap"><table><thead><tr>
            <th>${t('Channel','チャネル')}</th><th>${t('Lock','固定')}</th>
            <th>LTV</th><th>${t('Bounds','上下限')}</th><th>${plan}</th><th>${t('Customers','獲得人数')}</th>
            <th>CAC</th><th>${t('Gross LTV / CAC','粗利LTV / CAC')}</th><th>${t('Response ×','効果倍率')}</th>
          </tr></thead><tbody>${names.map((name,i) => `<tr><th scope="row">${name}</th>
            <td><input class="opt-lock" type="checkbox" data-lock="${i}" aria-label="${t('Lock ' + name,name + 'を固定')}" ${state.locked[i] ? 'checked' : ''}></td>
            <td><select data-ltv="${i}" aria-label="${name} LTV">${options([40000,60000,80000,90000,100000,110000,120000,140000,160000].map(v => [v, yen(v)]), state.ltv[i])}</select></td>
            ${['bounds','spend','count','cac','ratio','factor'].map(k => `<td data-${k}="${i}"></td>`).join('')}</tr>`).join('')}
          </tbody></table></div>
          <div data-fit></div>
        </section>
        <details>
          <summary>${t('Formulas, constraints and limitations','計算式・制約とモデルの限界')}</summary>
          <div class="stack">
            <p>${t('This scenario estimates lifetime profit from customers acquired in a single year, independently of September’s orders. In table order, the reference shares are 42%, 26%, 20% and 12%. Each channel’s spending limit is a percentage change from its reference amount. We round the allowed change down to the nearest ¥1 million.',
              '1年間に獲得した顧客が生涯でもたらす利益を試算します。9月の受注とは別のシナリオです。基準案の構成比は表の上から42%、26%、20%、12%です。変更幅は各チャネルの基準額に対する割合で指定し、金額に換算したときに100万円未満の端数を切り捨てます。')}</p>
            <p><code>Q(s) = A × k × (1 − exp(−s / T))</code><br>
              ${t('s is spend in ¥ millions. Q is expected incremental customers. The channel ceilings A are 16,000, 8,000, 14,000 and 7,000 customers. The scales T are 220, 300, 280 and 70. The response multiplier k starts at 1 and can be imported from the marketing mix model.',
              'sは広告費（百万円）、Qは広告によって増えると見込まれる顧客数です。表の上から順に、獲得人数の上限Aは16,000人、8,000人、14,000人、7,000人、効果の逓減を表す尺度Tは220、300、280、70です。効果倍率kの初期値は1で、マーケティングミックスモデルの推定値も使えます。')}</p>
            <p>${t('Profit = Σ(Q × revenue LTV × gross margin) − ad cost. Start each channel at its minimum spend and allocate ¥1 million at a time to the channel with the highest marginal return. Because returns diminish independently, this gives the exact optimum in ¥1 million increments. When savings are allowed, stop once no additional allocation yields more than it costs. For the acquisition objective, compare the extra customers each increment brings in.',
               '各チャネルの新規顧客の純増数に生涯売上と粗利率を掛け、合計から広告費を引くと利益になります。各チャネルの下限額から始め、追加の100万円で最も効果が見込めるチャネルに順次配分します。各チャネルの限界効果は独立に逓減するため、100万円単位での厳密な最適解が得られます。未消化を認める場合は、追加の粗利が費用を上回らなくなった時点で配分を止めます。獲得人数を最大化する場合は、追加で獲得できる人数を比べます。')}</p>
            <p>${t('Shocks are independent lognormal multipliers with mean 1 and the selected coefficient of variation. The random seed is fixed. The interval shows simulated percentiles. The model excludes interactions, repeat exposure across channels, discounting and fixed costs. Estimates outside tested spend ranges need validation.',
              'チャネルごとに独立した対数正規乱数を掛けて市場の変動を再現します。乱数の平均は1で、変動係数は指定した値を使います。乱数シードは固定し、試行結果の分位点で区間を示します。チャネル間の相互作用、顧客の重複、現在価値への割引、固定費は考慮していません。検証済みの広告費の範囲を超える場合は、追加の検証が必要です。')}</p>
          </div>
        </details>
      </div>`;

    const $ = selector => root.querySelector(selector);
    const content = (name, html) => { $('[data-' + name + ']').innerHTML = html; };
    const svg = (height, desc, marks) =>
      `<svg viewBox="0 0 420 ${height}" role="img" aria-label="${ctx.esc(desc)}">${marks}</svg>`;
    const axis = (x, y, value, anchor = 'middle') =>
      `<text x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;
    const triple = data => '<div class="opt-row small muted">' + data.map(([label,value]) =>
      `<span>${label}<b>${value}</b></span>`).join('') + '</div>';

    function showCurve(row, proposed) {
      const limit = Math.ceil(Math.max(2 * scale[state.channel], proposed * 1.12, row.base * 1.12) / 100) * 100;
      const top = Math.ceil(row.customers(limit) / 2000) * 2000;
      const x = spend => 54 + 344 * spend / limit;
      const y = count => 162 - 146 * count / top;
      let marks = '';
      for (const ratio of [0, .5, 1]) {
        const line = y(ratio * top);
        marks += `<path d="M54 ${line}H398" stroke="var(--line)"/>${axis(46,line+4,fmt(top * ratio),'end')}`;
        marks += axis(x(limit * ratio), 183, fmt(limit * ratio));
      }
      const points = Array.from({length:81}, (_, i) => {
        const s = limit * i / 80;
        return x(s).toFixed(2) + ' ' + y(row.customers(s)).toFixed(2);
      }).join(' L');
      marks += `<path d="M${points} V162 H54 Z" fill="var(--accent)" opacity=".06"/>
        <path d="M${points}" stroke="var(--accent)" stroke-width="2.4" fill="none"/>`;
      for (const [s, color, radius] of [[row.base,'#8294aa',7],[proposed,'var(--accent)',5]]) {
        const cx = x(s), cy = y(row.customers(s));
        marks += `<path d="M${cx} ${cy}V162" stroke="${color}" stroke-dasharray="4 3"/>
          <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" stroke="white" stroke-width="1.5"/>`;
      }
      const desc = names[state.channel] + ' · ' + caption + ' ' + fmt(row.customers(row.base)) +
        ' → ' + plan + ' ' + fmt(row.customers(proposed));
      content('curve', `<div class="opt-line small muted"><span>${t('New customers','新規顧客数（人）')}</span>
        <span>${t('Spend','広告費')} (${units}) →</span></div>
        ${svg(195, desc, marks)}
        ${triple([[caption,fmt(row.customers(row.base))],[plan,fmt(row.customers(proposed))],
          [t('Gross profit on next ¥1M','次の100万円の追加粗利'),yen(row.gain(proposed) * 1e6)]])}`);
    }

    function showRisk(before, after) {
      const {draws, p10, p50, p90, wins} = simulate(before, after, state.cv, rng(261214));
      const lower = draws[0], upper = draws[draws.length - 1];
      const improvement = fmt(wins * 100 / draws.length, 1) + '%';
      content('risk', `<h3>${improvement} · ${fmt(wins)} / ${fmt(draws.length)}</h3>
        ${triple([['P10',million(p10)],['P50',million(p50)],['P90',million(p90)]])}`);
      const equal = Math.abs(upper - lower) < 1e-8;
      const start = Math.min(0, Math.floor(lower));
      const end = Math.max(0, Math.ceil(upper));
      if (equal) {
        const noChange = Math.abs(lower) < 1e-8;
        content('hist', '<div class="note">' + (noChange ?
          t('Every trial is a tie. A tie does not count as a win.','全試行で利益は同額です。同額は改善に含めません。') :
          t('Every trial gives the same change in profit.','すべての試行で利益の差が同じです。') + ' ' + million(lower, true)) + '</div>');
        return;
      }
      const steps = 30;
      const bins = Array(steps).fill(0);
      const position = v => (v - start) / (end - start);
      for (const v of draws) bins[Math.min(steps - 1, Math.floor(position(v) * steps))]++;
      const max = Math.max(...bins);
      const zero = 38 + 360 * position(0);
      let marks = `<path d="M38 152H398 M38 24H398" stroke="var(--line)"/>${axis(33,28,fmt(max),'end')}`;
      bins.forEach((n, i) => {
        if (!n) return;
        const h = 128 * n / max;
        const x = 38 + 12 * i;
        const color = x + 12 <= zero ? 'var(--red)' : x >= zero ? 'var(--accent)' : 'var(--muted)';
        marks += `<rect x="${x+1}" y="${152-h}" width="10" height="${h}" rx="1.2" fill="${color}"/>`;
      });
      marks += `<path d="M${zero} 16V154" stroke="var(--ink)" stroke-dasharray="3 3"/>`;
      marks += axis(38, 173, fmt(start), 'start') + axis(398, 173, fmt(end), 'end');
      if (zero > 93 && zero < 343) marks += axis(zero, 173, '0');
      const title = t('Change in profit','利益の増減') + ' (' + units + ')';
      content('hist', `<div class="opt-line small muted"><span>${t('Trials','試行回数')}</span><span>${title} →</span></div>
        ${svg(182, title + ' · P10 ' + fmt(p10,1) + ' · P90 ' + fmt(p90,1), marks)}`);
    }

    function update() {
      const rows = scenario(state, hasFit() ? shared.mediaMultipliers : undefined);
      const before = evaluate(rows, rows.map(r => r.base));
      const after = evaluate(rows, solve(rows, state.budget, state.objective));
      const diff = after.profit - before.profit;
      const change = after.spend.map((v,i) => v - before.spend[i]);
      const saved = state.budget - after.cost;
      $('[data-margin]').value = state.margin + '%';
      $('[data-cv]').value = state.cv + '%';
      content('stats', metrics([
        [t('Profit after ads','広告費控除後の利益'),million(after.profit),caption + ' ' + million(before.profit)],
        [t('Change in profit','利益の増減'),million(diff, true), t('Lifetime contribution','獲得顧客の生涯ベース')],
        [t('New customers','新規顧客数'),fmt(after.customers),caption + ' ' + fmt(before.customers)],
        [t('Blended CAC','平均顧客獲得単価'),yen(after.cac),caption + ' ' + yen(before.cac)]
      ]));
      const max = Math.max(...before.spend, ...after.spend);
      const track = (v, ref) => `<div class="opt-track${ref ? ' ref' : ''}" aria-hidden="true"><i style="width:${100*v/max}%"></i></div>`;
      content('bars', names.map((name,i) => `<div>
        <div class="opt-line"><b>${name}</b><span class="small mono">${fmt(before.spend[i])} → <b>${fmt(after.spend[i])}</b> (${signed(change[i])})</span></div>
        ${track(before.spend[i],true)}${track(after.spend[i],false)}</div>`).join(''));
      content('savings', `${t('Allocated','配分額')} ${fmt(after.cost)} / ${fmt(state.budget)} · ${t('Unspent','未配分額')} ${fmt(saved)} (${units})`);
      showCurve(rows[state.channel], after.spend[state.channel]);
      showRisk(before, after);

      const up = change.indexOf(Math.max(...change));
      const down = change.indexOf(Math.min(...change));
      let advice = '';
      if (change[up] > 0) {
        advice = t(`The largest increase is in ${names[up]} (+${fmt(change[up])}M yen). The largest cut is in ${names[down]} (${fmt(change[down])}M yen).`,
          `最も増額するのは${names[up]}（+${fmt(change[up])}百万円）、最も減額するのは${names[down]}（${fmt(change[down])}百万円）です。`);
      } else if (!saved) {
        advice = t('The proposed allocation matches the reference plan under these limits.',
          'この条件では提案と基準案の配分が一致します。');
      }
      if (saved) advice += t(` Leave ¥${fmt(saved)}M unspent. Another ¥1 million would cost at least as much as it would generate in gross profit on any eligible channel.`,
        `${fmt(saved)}百万円は未配分です。増額できるどのチャネルに100万円を追加しても、粗利の増加分は100万円を超えません。`);
      if (after.profit < 0) advice += t(' The plan still runs at a loss. Review minimum spend and unit economics.',
        'この配分でも赤字になります。最低出稿額と顧客ごとの採算を見直してください。');
      else if (diff < 0) advice += t(' Maximizing acquisitions here lowers profit. Compare with the profit objective.',
        '獲得人数を優先すると利益が下がります。利益最大化の案と比較してください。');
      else if (change[up] > 0) advice += t(' Test the shift on a small audience before scaling.',
        '増額する前に、小規模なテストで効果を確認してください。');
      if (state.objective === 'fixed') {
        const flexible = evaluate(rows, solve(rows, state.budget, 'cap'));
        const extra = flexible.profit - after.profit;
        if (extra >= .05) {
          advice += '<br><strong>' + t(
            `If spending is optional, keeping ¥${fmt(after.cost-flexible.cost)}M in reserve raises expected profit by another ${million(extra)}.`,
            `予算を使い切る必要がなければ、${fmt(after.cost-flexible.cost)}百万円を留保すると期待利益がさらに${million(extra)}増えます。`) + '</strong>';
        }
      }
      content('advice', advice);
      rows.forEach((r, i) => {
        const cost = after.spend[i], n = after.counts[i];
        const values = {
          bounds:fmt(r.lower) + '–' + fmt(r.upper), spend:fmt(cost), count:fmt(n),
          cac:yen(n ? cost * 1e6 / n : null), ratio:cost ? fmt(after.gross[i] / cost,2) + '×' : '—',
          factor:fmt(r.factor,2) + '×'
        };
        Object.entries(values).forEach(([key,v]) => { $('[data-' + key + '="' + i + '"]').textContent = v; });
      });
    }

    function source() {
      const active = hasFit();
      $('[data-source]').hidden = !active;
      content('source', active ? `<div class="row note"><span>${t('Using fitted response multipliers from the marketing mix model.',
        'マーケティングミックスモデルから推計した効果倍率を使用中です。')}</span>
        <button type="button" data-unlink>${t('Restore default multipliers','初期倍率に戻す')}</button></div>` : '');
      content('fit', `<button type="button" data-mmm>${t('Estimate channel effects in the Causal Inference Lab →','因果分析でチャネル効果を推計する →')}</button>`);
      $('[data-mmm]').onclick = () => ctx.go('causal');
      if (active) $('[data-unlink]').onclick = () => {
        delete shared.mediaMultipliers;
        source();
        update();
        $('[data-mmm]').focus({preventScroll:true});
      };
    }

    root.querySelectorAll('[data-opt]').forEach(input => {
      input.addEventListener(input.type === 'range' ? 'input' : 'change', () => {
        const field = input.dataset.opt;
        state[field] = field === 'objective' ? input.value : Number(input.value);
        update();
      });
    });
    root.querySelectorAll('[data-lock]').forEach(input => {
      input.onchange = () => { state.locked[Number(input.dataset.lock)] = input.checked; update(); };
    });
    root.querySelectorAll('[data-ltv]').forEach(input => {
      input.onchange = () => { state.ltv[Number(input.dataset.ltv)] = Number(input.value); update(); };
    });
    source();
    update();
  }

  Advanced.register('optimizer', {model,render});
})();
