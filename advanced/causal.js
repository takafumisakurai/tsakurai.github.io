(() => {
  'use strict';
  const sum = values => values.reduce((a,b) => a + b, 0);
  const mean = values => sum(values) / values.length;
  const dot = (a,b) => sum(a.map((x,i) => x * b[i]));
  const channels = ['Search', 'Display', 'Social', 'Email'];

  // Region K is made from three untreated markets. Only weeks 1–12 enter the
  // matching objective. Score the answer against the hidden response in 13–20.
  function market(random, lift = 12, shock = 0) {
    const pre = 12;
    const weeks = Array.from({length: 20}, (_,i) => {
      const common = 98 + i * 1.4 + 6 * Math.cos(i * .87);
      const donors = [common - 14 + .5*i, common + 13 - .8*i, common + 5 + 9*Math.sin(i*.8)]
        .map(v => v + (random() - .5)*5);
      const untreated = dot(donors, [.5,.3,.2]) + (random() - .5)*2;
      const observed = untreated + (i < pre ? 0 : lift + shock);
      return {observed, donors, untreated};
    });
    const before = weeks.slice(0,pre), after = weeks.slice(pre);
    let mse = Infinity, weights;
    for (let i = 0; i <= 50; i++) {
      for (let j = 0; j + i <= 50; j++) {
        const w = [i/50, j/50, (50-i-j)/50];
        const err = mean(before.map(r => (dot(r.donors,w) - r.observed)**2));
        if (err < mse) {mse = err; weights = w;}
      }
    }
    const gap = mean(before.map(r => r.observed - mean(r.donors)));
    weeks.forEach(r => {
      r.did = mean(r.donors) + gap;
      r.synthetic = dot(r.donors,weights);
    });
    return {pre, weeks, weights, rmse: Math.sqrt(mse),
      did: mean(after.map(r => r.observed - r.did)),
      synthetic: mean(after.map(r => r.observed - r.synthetic))};
  }

  // An October follow-up. The September outcome is a PRE-treatment attribute.
  // Potential outcomes are retained solely for scoring the simulated estimator.
  function audience(cohort, random, mode) {
    const rows = [0,1,2].map(() => ({n:0, treated:0, bought:0, controlBought:0, incremental:0}));
    for (const customer of cohort) {
      const interest = random(), highIntent = random() < .25;
      const group = customer.purchased ? 2 : interest < .30 ? 1 : 0;
      const probability = mode === 'random' ? .5 : [.18,.53,.79][group] +
        (mode === 'hidden' ? (highIntent ? .18 : -.06) : 0);
      const p0 = [.02,.09,.26][group] + (highIntent ? .15 : 0);
      const p1 = p0 + [.004,.065,-.008][group];
      const u = random(), treated = random() < probability;
      const r = rows[group];
      r.n++;
      if (treated) {
        r.treated++;
        r.bought += +(u < p1);
        r.incremental += +(u < p1) - +(u < p0);
      } else r.controlBought += +(u < p0);
    }
    const n = sum(rows.map(r => r.treated));
    for (const r of rows) {
      // Saturated propensity model. All controls at the same estimated score
      // match each treated record, with replacement and equal weight for ties.
      r.propensity = r.treated/r.n;
      r.effect = r.bought/r.treated - r.controlBought/(r.n - r.treated);
    }
    const naive = sum(rows.map(r => r.bought))/n - sum(rows.map(r => r.controlBought))/(cohort.length - n);
    const matched = sum(rows.map(r => r.effect * r.treated))/n;
    const truth = sum(rows.map(r => r.incremental))/n;
    return {rows, n, naive, matched, truth};
  }

  // Solve the small normal equations by partial pivoting. Inputs are scaled
  // and the design is fixed; these equations aren't intended for arbitrary data.
  function fit(X,y) {
    const columns = X[0].map((_,j) => X.map(row => row[j]));
    const matrix = columns.map(c => [...columns.map(d => dot(c,d)),dot(c,y)]);
    for (let i = 0; i < matrix.length; i++) {
      let pivot = i;
      for (let j = i+1; j < matrix.length; j++) {
        if (Math.abs(matrix[j][i]) > Math.abs(matrix[pivot][i])) pivot = j;
      }
      [matrix[pivot], matrix[i]] = [matrix[i], matrix[pivot]];
      const scale = matrix[i][i];
      if (Math.abs(scale) < 1e-10) throw new RangeError('Singular design');
      matrix[i] = matrix[i].map(x => x / scale);
      matrix.forEach((r,j) => {
        if (j !== i) matrix[j] = r.map((x,k) => x - r[i] * matrix[i][k]);
      });
    }
    return matrix.map(row => row[row.length - 1]);
  }

  // Match the optimizer's spend units and saturation curve. Each week's
  // spend is annualized before saturation, then customers are scaled to a week.
  function media(random, controlSeason, decay) {
    const budgets = [420,260,200,120], scales = [220,300,280,70];
    const limits = [16000,8000,14000,7000];
    const design = [], y = [];
    const series = Array.from({length:104}, (_,week) => {
      const seasonal = Math.cos(week*2*Math.PI/52);
      const spend = budgets.map((v,i) => v * (.55 + .90*random() + (i === 0 ? .40 : .08)*seasonal));
      return {spend, seasonal, noise:(random() - .5)*16};
    });
    function stocks(d) {
      let carry = budgets.slice();
      return series.map(({spend}) => {
        carry = carry.map((v,i) => d*v + (1-d)*spend[i]);
        return carry.map((v,i) => 1 - Math.exp(-v/scales[i]));
      });
    }
    const truth = stocks(.35), ads = stocks(decay);
    series.forEach(({seasonal,noise},i) => {
      design.push([1, ...ads[i], ...(controlSeason ? [seasonal] : [])]);
      y.push(480 + seasonal*42 + dot(limits,truth[i])/52 + noise);
    });
    const coefficients = fit(design,y);
    const weekly = design.map(x => dot(x,coefficients));
    const rmse = Math.sqrt(mean(weekly.map((v,i) => (v - y[i]) ** 2)));
    const rows = channels.map((name,i) => {
      const multiplier = coefficients[i+1] * 52 / limits[i];
      const estimate = sum(ads.map(ad => ad[i])) * coefficients[i+1];
      const actual = sum(truth.map(ad => ad[i])) * limits[i]/52;
      return {name,multiplier,estimate,actual};
    });
    return {rows,rmse, multipliers: rows.map(r => Math.min(3,Math.max(.1,r.multiplier)))};
  }

  function render(root,ctx) {
    const {cohort, state, rng, t, fmt, metrics, bar} = ctx;
    const pts = v => (v > 0 ? '+' : '') + fmt(100*v,2) + t(' pp','ポイント');
    const pct = v => fmt(100*v,1) + '%';
    const change = v => (v > 0 ? '+' : '') + fmt(v,1);
    const el = field => root.querySelector('[data-' + field + ']');
    const tier = i => t(['Browsing','In cart','Prior buyers'][i], ['閲覧のみ','カート投入','購入経験あり'][i]);
    const names = i => t(channels[i],['検索広告','ディスプレイ','SNS','メール'][i]);
    root.innerHTML = `<div class="stack">
      <section class="panel stack">
        <h2>${t('01 / What would sales have been without ads?','01 / 広告がなければ売上はどうなったか')}</h2>
        <p>${t('Region K launched a campaign in week 13. Use three regions where the campaign never ran to estimate sales in K without ads. Adjust the true effect or simulate a local change in demand.',
          'K地域では第13週から広告配信を始めました。配信しなかった3地域のデータを使い、K地域で広告を出さなかった場合の売上を推定します。広告の真の効果や、K地域だけで起こる需要の変化を調整してみてください。')}</p>
        <div class="controls">
          <label>${t('True lift · sales index','真の効果・売上指数')} <b data-lift></b><input type="range" min="-10" max="20" value="${state.lift ?? 12}" data-amount></label>
          <label>${t('Local demand from week 13','第13週以降の地域需要')}<select data-shock><option value="0">${t('No change','変化なし')}</option><option value="10">+10</option><option value="-10">−10</option></select></label>
          <label>${t('Counterfactual','反実仮想の推定法')}<select data-line><option value="synthetic">${t('Synthetic control','合成コントロール法')}</option><option value="did">${t('Difference-in-differences','差の差法')}</option></select></label>
        </div>
        <div data-estimate class="stack"></div>
        <details><summary>${t('Inspect the 20 weeks','20週分のデータを確認する')}</summary><div data-weeks class="table-wrap"></div></details>
      </section>
      <section class="panel stack">
        <h2>${t('02 / Who actually responds to an offer?','02 / オファーで行動が変わるのは誰か')}</h2>
        <p>${t('Simulate an October campaign for the 20,000 people who visited in September. Change who receives the offer while keeping each person’s purchase decisions with and without the offer fixed.',
          '9月に訪れた2万人を対象に、10月の施策をシミュレートします。各訪問者が配信を受けた場合と受けなかった場合に購入するかどうかをあらかじめ決め、配信対象の選び方だけを変えます。')}</p>
        <div class="row">${[[t('Randomized A/B','ランダム割付'),'random'],[t('Targeted','行動に基づく配信'),'selection'],[t('Hidden intent','未観測の購入意欲'),'hidden']].map(([label,mode]) =>
          `<button data-mode="${mode}">${label}</button>`).join('')}</div>
        <div data-people class="stack" aria-live="polite"></div>
        <details><summary>${t('How matching and uplift work','マッチングとアップリフトの計算方法')}</summary>
          <p>${t('Group visitors by past behavior. The share who received the offer in each group is its estimated propensity score. Match each recipient with every nonrecipient in the same group, allowing reuse. Average the differences in purchase rates across groups, weighting each by its number of recipients, to estimate the average treatment effect on the treated (ATT).',
          '過去の行動別にグループを作り、各グループでオファーを受け取った人の割合を傾向スコアとします。受け取った人ごとに、同じグループで受け取らなかった人全員を比較対象とします。各グループの購入率の差を受け取った人数で加重平均し、受け取った人に対する平均処置効果（ATT）を推定します。')}</p>
          <p>${t('Uplift is the difference in purchase rates within each group. A causal interpretation requires comparable recipients and nonrecipients in every group and no unmeasured confounding. Small control groups make the estimates less stable. In this simulation, we know both potential outcomes for every visitor.',
          'アップリフトは、同じグループでオファーを受け取った人と受け取らなかった人の購入率の差です。これを因果効果と解釈するには、各グループに比較対象がいて、未観測の交絡がないことが必要です。比較対象が少ないと推定値が不安定になります。この演習では各訪問者の両方の潜在結果が分かっています。')}</p></details>
        <div class="row"><button data-experiment>${t('Inspect September’s assignment →','9月の割付を検証する →')}</button></div>
      </section>
      <section class="panel stack">
        <h2>${t('03 / How much growth can the media mix explain?','03 / 広告による新規顧客の純増を推定する')}</h2>
        <p>${t('A separate 104-week scenario uses the optimizer’s four channels. Fit a marketing mix model and compare estimated incremental customers with the known simulation totals.',
          '予算最適化の演習と同じ4チャネルについて、別に用意した104週分のデータを分析します。マーケティングミックスモデルで広告による新規顧客の純増数を推定し、シミュレーションで設定した値と比較します。')}</p>
        <div class="controls"><label>${t('Seasonal demand','季節需要')}<select data-season><option value="yes">${t('Include in model','モデルに含める')}</option><option value="no">${t('Omit from model','モデルから除く')}</option></select></label>
          <label>${t('Adstock retention','広告効果の残存率')}<select data-decay><option value="0">0%</option><option value="0.35">35%</option><option value="0.7">70%</option></select></label></div>
        <div data-media class="stack" aria-live="polite"></div>
        <details><summary>${t('Model specification','モデルの計算式')}</summary>
          <p>${t('For annualized spend s, carryover a and retention d, use aₜ = d·aₜ₋₁ + (1−d)·sₜ. Regress weekly customers on an intercept, each channel’s saturated response 1−exp(−aₜ/scale), and optionally an annual cosine. Fit by ordinary least squares.',
          '年換算の出稿額をs、持ち越しをa、残存率をdとして、aₜ = d·aₜ₋₁ + (1−d)·sₜ を計算します。週ごとの新規顧客数を切片、各チャネルの飽和曲線 1−exp(−aₜ/scale)、任意の年周期の余弦関数で最小二乗回帰します。')}</p>
          <p>${t('The generator uses 35% retention and seasonal demand. Incrementality assumes zero channel stock from the start in the no-ad scenario. Coefficient ratios scale the optimizer’s response ceilings. Historical fit alone cannot validate a causal effect.',
          'データの生成時には広告効果の残存率を35%とし、季節による需要の変動を織り込みました。広告がない場合は、過去の広告効果の持ち越しもゼロと仮定します。係数比を使うと、予算最適化モデルの獲得人数の上限を補正できます。過去のデータによく合うだけでは、因果関係は確認できません。')}</p>
        </details>
        <div class="row"><button class="primary" data-apply>${t('Apply fitted ratios to budget plan →','係数比を予算最適化に反映する →')}</button></div>
      </section></div>`;
    el('shock').value = String(state.shock ?? 0);
    el('line').value = state.line ?? 'synthetic';
    el('season').value = state.season ?? 'yes';
    el('decay').value = String(state.decay ?? .35);

    function updateMarket() {
      const lift = state.lift = +el('amount').value;
      const shock = state.shock = +el('shock').value;
      const line = state.line = el('line').value;
      el('lift').textContent = change(lift);
      const m = market(rng(107),lift,shock);
      const {weeks,weights,pre} = m;
      const x = i => 42 + i * 553 / 19, y = v => 218 - (v-80)*2.3;
      const path = field => weeks.map((r,i) => (i?'L':'M') + x(i).toFixed(2) + ',' + y(r[field]).toFixed(2)).join('');
      const wedge = weeks.slice(pre).map((r,i) => [x(i+pre),y(r.observed)]).concat(
        weeks.slice(pre).map((r,i) => [x(i+pre),y(r[line])]).reverse()).join(' ');
      const observed = t('Observed','実測');
      const expected = t('Estimated without ads','広告なしの推定値');
      const label = t('Sales index by week','週別売上指数');
      const chart = `<svg viewBox="-8 0 632 258" width="100%" role="img" aria-label="${label}" style="display:block">
        <rect x="${x(11.5)}" y="25" width="${x(19)-x(11.5)}" height="193" fill="var(--soft)"/>
        <g fill="var(--muted)" font-size="18">
          ${[80,100,120,140,160].map(value => `<path d="M42 ${y(value)}H595" stroke="var(--line)"/><text x="32" y="${y(value)+5}" text-anchor="end">${value}</text>`).join('')}
          ${[0,3,6,9,12,15,19].map(i => `<text x="${x(i)}" y="242" text-anchor="middle">W${i+1}</text>`).join('')}
          <text x="${x(11.5)+8}" y="18">${t('Campaign starts','配信開始')}</text>
        </g><path d="M${x(11.5)} 25V218" stroke="var(--muted)" stroke-dasharray="4 4"/>
        <polygon points="${wedge}" fill="var(--accent)" opacity=".12"/>
        <path d="${path(line)}" stroke="var(--green)" stroke-width="3.5" stroke-dasharray="6 4" fill="none"/>
        <path d="${path('observed')}" stroke="var(--accent)" stroke-width="3" fill="none"/>
        ${weeks.map((r,i) => `<circle cx="${x(i)}" cy="${y(r.observed)}" r="3.3" fill="var(--accent)"><title>W${i+1} · ${fmt(r.observed,1)} / ${fmt(r[line],1)}</title></circle>`).join('')}</svg>`;
      const details = line === 'synthetic'
        ? weights.map((w,i) => bar('R' + (i+1),w,1,pct(w))).join('') + `<p class="small muted">${t('Pre-period RMSE','配信前のRMSE')} · ${fmt(m.rmse,2)}</p>`
        : `<p>${t('The mean of R1, R2 and R3 is shifted by K’s average pre-campaign gap. This assumes parallel changes in untreated sales.',
          'R1・R2・R3の平均に、配信前のK地域との平均差を足します。広告がなければ同じ傾向で変化すると仮定します。')}</p>`;
      el('estimate').innerHTML = `<div class="grid2"><div>${chart}<div class="row small"><span style="color:var(--accent)"><i style="display:inline-block;width:20px;border-top:3px solid;vertical-align:middle"></i> ${observed}</span><span style="color:var(--green)"><i style="display:inline-block;width:20px;border-top:3px dashed;vertical-align:middle"></i> ${expected}</span></div></div>
        <div><h3>${line === 'synthetic' ? t('Donor weights · weeks 1–12','対照地域の重み・第1〜12週') : t('Parallel trends','平行トレンドの仮定')}</h3>${details}
        <p class="small">${t('The mean gap over weeks 13–20 estimates the campaign lift in index points. The shaded area marks the gap.',
          '色を付けた部分は、実測値と広告を配信しなかった場合の推定値との差です。第13〜20週の差を平均し、広告による売上指数の変化を推定します。')}</p></div></div>` +
        metrics([[t('Estimated lift','推定効果'),change(m[line])],[t('True lift','真の効果'),change(lift)],[t('Estimation error','推定誤差'),change(m[line] - lift)]]) +
        `<div class="note">${shock ?
          t('The local shock affects only region K and starts with the campaign. Neither method can separate these two causes with these data.',
          '配信と同時にK地域だけで需要が変化しました。どちらの手法でも、このデータから2つの要因を分離できません。') :
          t('Try a true effect of zero and a local demand change of +10. A close fit before launch can still lead to a misleading conclusion.',
          '真の効果をゼロ、地域需要を+10にしてみてください。配信前によく適合していても、判断を誤る可能性があります。')}</div>`;
      el('weeks').innerHTML = `<table><thead><tr><th>${t('Week','週')}</th><th>${observed}</th><th>R1</th><th>R2</th><th>R3</th><th>${expected}</th></tr></thead>
        <tbody>${weeks.map((r,i) => `<tr><th>${i+1}</th>${[r.observed,...r.donors,r[line]].map(v => `<td>${fmt(v,1)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    function updatePeople(mode) {
      state.mode = mode;
      root.querySelectorAll('[data-mode]').forEach(b => {
        b.setAttribute('aria-pressed',String(b.dataset.mode === mode));
        b.onclick = () => updatePeople(b.dataset.mode);
      });
      const a = audience(cohort,rng(235),mode);
      el('people').innerHTML = metrics([[t('Raw CVR gap','未調整の購入率差'),pts(a.naive)],
        [t('Matched ATT','マッチング後のATT'),pts(a.matched)],[t('True ATT','真のATT'),pts(a.truth)]]) +
        `<div class="table-wrap"><table><thead><tr><th>${t('Prior behavior','過去の行動')}</th><th>${t('Propensity','傾向スコア')}</th>
        <th>${t('Offer','配信あり')}</th><th>${t('Holdout','配信なし')}</th><th>${t('Uplift','購入率差')}</th></tr></thead>
        <tbody>${a.rows.map((r,i) => `<tr><th>${tier(i)}</th><td>${pct(r.propensity)}</td>
          <td>${pct(r.bought/r.treated)}<br><small>${fmt(r.bought)} / ${fmt(r.treated)}</small></td>
          <td>${pct(r.controlBought/(r.n-r.treated))}<br><small>${fmt(r.controlBought)} / ${fmt(r.n-r.treated)}</small></td>
          <td>${pts(r.effect)}</td></tr>`).join('')}</tbody></table></div>
          <div class="note">${mode === 'random' ?
            t('Random assignment makes the raw gap informative on average. High purchase rates among prior buyers do not imply high uplift.',
              '無作為割付では未調整の差から平均的な効果を推定できます。購入経験者の購入率が高くても、配信の効果が大きいとは限りません。') :
            mode === 'selection' ?
            t('Prior buyers were more likely to receive the offer. Matching on prior behavior reduces selection bias, but random error remains.',
              '購入経験者に多く配信されています。過去の行動でマッチングすると選択バイアスが小さくなりますが、偶然による誤差は残ります。') :
            t('Unrecorded purchase intent now increases both targeting and conversion. Matching on visible behavior alone leaves confounding bias.',
              '記録されていない購入意欲が高い人ほど、オファーを受け取りやすく、購入もしやすい設定です。観測できる行動だけでマッチングしても交絡が残ります。')}</div>`;
    }

    function updateMedia() {
      state.season = el('season').value;
      state.decay = +el('decay').value;
      const m = media(rng(1181),state.season === 'yes',state.decay);
      el('media').innerHTML = `<div class="table-wrap"><table><thead><tr>
        <th>${t('Channel','チャネル')}</th><th>${t('Estimated gain','推定純増数')}</th><th>${t('True gain','真の純増数')}</th>
        <th>${t('Ceiling ratio','係数比')}</th></tr></thead>
        <tbody>${m.rows.map((r,i) => `<tr><th>${names(i)}</th><td>${fmt(r.estimate)}</td><td>${fmt(r.actual)}</td><td>${fmt(r.multiplier,3)}×</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">${t('In-sample RMSE · customers per week','学習期間のRMSE・人／週')} · ${fmt(m.rmse,2)}</p>
        <div class="note">${state.season === 'no' ?
          t('Search spending rises with seasonal demand. Without a seasonal control, some of this demand gets credited to search.',
            '季節需要に合わせて検索広告費が増えます。季節変動を調整しないと、需要の一部が検索広告の効果に含まれます。') :
          state.decay === .35 ?
          t('The model uses the simulated carryover and seasonal pattern. Try dropping seasonality and watch how the search ceiling changes.',
            '生成時と同じ残存率と季節変動を使用しています。季節需要を除いて、検索広告の係数比を比べてみてください。') :
          t('The assumed retention differs from the simulator. A misspecified time lag changes the channel estimates.',
            '残存率が生成時の設定と異なります。時間差の仮定が変わると、チャネルごとの推定値も変わります。')}</div>`;
      el('apply').onclick = () => {ctx.shared.mediaMultipliers = m.multipliers.slice(); ctx.go('optimizer');};
    }
    el('amount').oninput = updateMarket;
    el('shock').onchange = el('line').onchange = updateMarket;
    el('season').onchange = el('decay').onchange = updateMedia;
    el('experiment').onclick = () => ctx.go('experiment');
    updateMarket(); updatePeople(state.mode ?? 'selection'); updateMedia();
  }
  Advanced.register('causal', {model: {market, audience, fit, media}, render});
})();
