// Kinu Market · Replay a closed period from versioned facts and definitions.
(() => {
  'use strict';

  // values[m] contains a report with exactly the revisions selected by bitset m.
  // For any i and S excluding i there are |S|! (n-|S|-1)! permutations
  // where precisely S precedes i. No random permutations are sampled.
  function shapley(values, mask) {
    const factorial = [1];
    const count = m => {
      let n = 0;
      for (; m; m &= m - 1) ++n;
      return n;
    };
    const n = count(mask);
    for (let i = 1; i <= n; i++) factorial[i] = factorial[i - 1] * i;
    const results = Array(Math.log2(values.length)).fill(0);
    for (let s = mask; s; s = mask & (s - 1)) {
      const k = count(s);
      const weight = factorial[k - 1] * factorial[n - k];
      for (let i = 0; i < results.length; i++) {
        const bit = 1 << i;
        if (s & bit) results[i] += (values[s] - values[s ^ bit]) * weight;
      }
    }
    return results.map(v => v / factorial[n]);
  }

  // Keep displayed integer yen additive even for recurring fractional shares.
  function apportion(shares, delta) {
    const yen = shares.map(Math.floor);
    const left = delta - yen.reduce((a, b) => a + b, 0);
    const order = shares.map((v, i) => ({i, fraction:v - yen[i]}));
    order.sort((a, b) => b.fraction - a.fraction || a.i - b.i);
    for (let i = 0; i < left; i++) yen[order[i].i]++;
    return yen;
  }

  const channels = ['Search', 'Display', 'Social', 'Email'];
  const dates = [1, 2, 4, 7, 11, 15, 20, 24, 31];
  const revisions = [
    ['Processing rule', '処理ルール', 'Normalize late campaign codes on arrival.', '遅れて届いたキャンペーンコードを受信時に正規化します。'],
    ['Late records', '遅延データ', 'Import the delayed September batch.', '取り込みが遅れた9月分のデータを追加します。'],
    ['Classification', '分類', 'Correct the legacy campaign lookup.', '旧キャンペーンコードの対応表を修正します。'],
    ['Segment', 'セグメント', 'Include the previously excluded orders.', '除外していた注文も集計に含めます。'],
    ['Identity', 'ID統合', 'Link prior touches across devices.', '別の端末での過去の接点をひも付けます。'],
    ['Data view', 'データビュー', 'Extend the session gap from 30 to 60 min.', 'セッションのタイムアウトを30分から60分に延ばします。'],
    ['Attribution', '売上配分', 'Credit the first touch in each session.', 'セッション内の最初の接点に売上を配分します。'],
    ['Corrections', 'データ修正', 'Remove orders marked as refunded.', '返金済みの注文を除外します。']
  ];

  // Extra metadata is generated from immutable order IDs so sorting or filtering
  // the input never changes the simulated touch history.
  function facts(orders) {
    return orders.map(order => {
      const i = Number(order.id.slice(1));
      const last = channels.indexOf(order.channel);
      return {
        order, last, first:(last + 1 + i % 3) % 4, gap:5 + (i * 13 % 70),
        cross:i % 3 === 1, late:order.cjaReason === 'late',
        excluded:order.cjaReason === 'filter', legacy:i % 7 === 0, refund:i % 23 === 0
      };
    });
  }

  // Numerical outcomes separate exclusion reasons (-1..-3) and unmapped (4).
  function credit(row, mask) {
    if (row.late && !(mask & 2)) return -1;
    if (row.excluded && !(mask & 8)) return -2;
    if (row.refund && (mask & 128)) return -3;
    if ((mask & 64) && (!row.cross || (mask & 16)) && row.gap <= (mask & 32 ? 60 : 30)) return row.first;
    if (row.late && !(mask & 1)) return 4;
    return row.legacy && !(mask & 4) ? (row.last + 1) % 4 : row.last;
  }

  function build(orders) {
    const rows = facts(orders);
    const cube = Array.from({length:6}, () => Array(256).fill(0));
    for (let mask = 0; mask < 256; mask++) {
      for (const row of rows) {
        const channel = credit(row, mask);
        if (channel < 0) continue;
        cube[channel][mask] += row.order.amount;
        cube[5][mask] += row.order.amount;
      }
    }
    return {rows, cube};
  }

  function render(root, ctx) {
    const {state:s, shared, orders, t, fmt, esc, metrics} = ctx;
    const {rows, cube} = build(orders);
    const options = [...channels, t('Unmapped','未分類'), t('All channels','全チャネル')];
    const statuses = [t('Refunded','返金'),t('Filtered','除外'),t('Pending','未着'),...options];
    const jpy = n => (n < 0 ? '−' : '') + '¥' + fmt(Math.abs(n));
    const signed = n => (n > 0 ? '+' : '') + jpy(n);
    const date = i => t('Oct ' + dates[i], '10月' + dates[i] + '日');
    const maskAt = i => s.enabled & ((1 << i) - 1);
    s.step ??= 8;
    s.channel ??= 3;
    s.enabled ??= 255;
    s.order = shared.orderId || s.order;
    root.innerHTML = `
    <style>
      .hist-steps{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:2px;text-align:center;font-size:.78rem}
      .hist-steps b{font-variant-numeric:tabular-nums}
      .hist-plot{display:block;width:100%;height:105px}
      .hist-line{display:flex;align-items:center;gap:.55rem}
      .hist-line input{width:1.1rem;height:1.1rem;flex-shrink:0}
      .hist-revisions td:nth-last-child(-n+2){text-align:right;font-variant-numeric:tabular-nums}
      .hist-revisions td:first-child{white-space:nowrap}
      .hist-mark{position:relative;height:7px;background:var(--soft);min-width:6em;margin:.25em 0}
      .hist-mark:after{content:"";position:absolute;height:11px;left:50%;top:-2px;border-left:1px solid var(--muted)}
      .hist-mark b{position:absolute;height:100%}
      .hist-day{width:100%;padding-inline:4.8%;margin:0;display:block}
      @media(max-width:620px){.hist-detail{display:none}.hist-revisions td,.hist-revisions th{padding:.65em .28em;font-size:.78rem}.hist-mark{min-width:3em}}
    </style>
    <div class="stack">
      <section class="panel stack">
        <div class="row">
          <h2>${t('September revenue','9月の売上')}</h2>
          <select data-channel aria-label="${t('Channel','集計チャネル')}">${options.map((v,i) => `<option value="${i}" ${s.channel===i?'selected':''}>${v}</option>`).join('')}</select>
        </div>
        <div data-kpis aria-live="polite"></div>
        <div>
          <div data-plot></div>
          <input class="hist-day" type="range" min="0" max="8" step="1" value="${s.step}" aria-label="${t('As of October','10月の再集計日')}" data-step>
          <div class="hist-steps">${dates.map(d => '<b>10/'+d+'</b>').join('')}</div>
        </div>
        <p class="muted small" data-annotation></p>
      </section>
      <section class="panel stack">
        <h2>${t('Which changes mattered?','どの変更が影響したか')}</h2>
        <p>${t('Turn off a revision to undo it. Compare its effect on its own with its average contribution across all possible sequences of changes.','チェックを外すと、その変更を取り消せます。各変更を単独で適用した場合の増減額と、すべての適用順序で平均した寄与額を比べてください。')}</p>
        <div class="table-wrap">
          <table class="hist-revisions">
            <thead><tr><th>${t('Revision','変更')}</th><th class="hist-detail">${t('Scope','対象')}</th><th>${t('Alone','単独')}</th><th>${t('Shapley','寄与額')}</th></tr></thead>
            <tbody>${revisions.map(([a,b,c,d],i) => `<tr>
            <td><label class="hist-line"><input type="checkbox" data-revision="${i}" ${s.enabled&(1<<i)?'checked':''}><span><small>10/${dates[i+1]}</small> ${t(a,b)}</span></label></td>
            <td class="hist-detail">${t(c,d)}</td><td data-solo="${i}"></td><td data-share="${i}"></td></tr>`).join('')}</tbody>
          </table>
        </div>
        <p class="note" data-proof></p>
        <details><summary>${t('Why is the first change worth zero in isolation?','最初の変更だけでは売上が変わらない理由')}</summary>
          <p>${t('Only the delayed batch arrives after the new rule. Without the rule its campaign codes are unmapped. The rule never rewrites a processed row. The lookup and the reporting view can reinterpret historical events.','新ルールの対象は、ルール変更後に遅れて届いたデータだけです。ルールがないと、そのデータのコードは未分類になります。処理済みのデータは書き換わりません。一方、分類やレポート設定の変更は過去のイベントにも適用されます。')}</p>
          <p>${t('A prior touch needs both a matching identity and a short enough gap. It can receive credit only with first touch enabled. Switch to All channels to separate revenue changes from reallocations.','以前の接点に売上を配分するには、IDが一致し、同じセッション内に収まり、初回接触への配分が有効になっている必要があります。「全チャネル」に切り替えると、売上総額の変化とチャネル間の配分の変化を区別できます。')}</p>
          <p>${t('For n active changes and subset S excluding i, weight the marginal gain of i by |S|! (n−|S|−1)! / n!. This allocates interactions, not causal effects. Integer yen use largest-remainder rounding.','有効な変更数を n、変更 i を除く部分集合を S とし、i の増分を |S|! (n−|S|−1)! / n! で加重平均します。相互作用の配分であり因果効果ではありません。円単位への丸めは最大剰余法です。')}</p>
          <p>${t('This independent scenario adds fictional prior touches, legacy codes and refunds to the Kinu orders. It combines reporting concepts from different tools.','この独自モデルでは、架空の初回接触、旧コード、返金をKinuの注文に加え、複数の分析製品の考え方を組み合わせています。')}</p>
        </details>
      </section>
      <section class="panel stack">
        <h2>${t('Trace one order','注文を1件追跡')}</h2>
        <div class="row">
          <select data-order aria-label="${t('Order','注文番号')}"></select>
          <button data-next>${t('Next affected order','影響を受けた次の注文')}</button>
          <button data-engine>${t('Open in the processing engine →','処理エンジンで開く →')}</button>
        </div>
        <div data-trace></div>
      </section>
    </div>`;

    const el = q => root.querySelector(q);
    const affects = row => {
      const included = code => s.channel === 5 ? code >= 0 : code === s.channel;
      return included(credit(row,0)) !== included(credit(row,maskAt(s.step)));
    };
    const pickNext = () => {
      const changed = rows.filter(affects);
      if (!changed.length) return;
      const i = changed.findIndex(r => r.order.id === s.order);
      s.order = changed[(i+1)%changed.length].order.id;
    };
    if (!s.order) pickNext();
    const select = el('[data-order]');
    select.innerHTML = rows.map(({order:o}) => `<option>${esc(o.id)}</option>`).join('');
    function trace() {
      const row = rows.find(r => r.order.id === s.order) || rows[0];
      const o = row.order;
      select.value = s.order = o.id;
      const status = step => statuses[3+credit(row,maskAt(step))];
      const flags = [
        row.late && t('Delayed','後着'),row.legacy && t('Legacy code','旧コード'),
        row.excluded && t('Filtered at close','当初除外'),row.refund && t('Refund flag','返金対象')
      ].filter(Boolean);
      el('[data-trace]').innerHTML = metrics([
        ['09/'+String(o.day).padStart(2,'0')+' · '+o.id,jpy(o.amount)],
        [date(0),status(0)], [date(s.step),status(s.step)]
      ]) + `<p class="small">${channels[row.first]} → ${channels[row.last]} · ${row.gap}${t(' min','分')} · ${row.cross?t('Two devices','端末2台'):t('One device','同一端末')} ${flags.map(f=>' · '+f).join('')}</p>`;
    }
    function update() {
      const m = maskAt(s.step), totals = cube[s.channel], delta = totals[m]-totals[0];
      const shares = apportion(shapley(totals,m),delta);
      const max = Math.max(1,...shares.map(Math.abs));
      const n = [...m.toString(2)].filter(v => v==='1').length;
      const affected = rows.filter(affects).length;
      el('[data-kpis]').innerHTML = metrics([
        [date(0),jpy(totals[0])],[date(s.step),jpy(totals[m])],
        [t('Net change','純増減'), signed(delta),t(affected+' orders changed',affected+'件が変動')]
      ]);
      const v = dates.map((_,i) => totals[maskAt(i)]);
      const lo = Math.min(...v), hi = Math.max(...v);
      const xy = v.map((value,i)=>[50+100*i,hi===lo?50:88-76*(value-lo)/(hi-lo)]);
      const coords = points => points.map(pair => pair.join(',')).join(' ');
      el('[data-plot]').innerHTML = `<svg class="hist-plot" viewBox="0 0 900 100" preserveAspectRatio="none" role="img" aria-label="${v.map((amount,i) => date(i)+' '+jpy(amount)).join(', ')}">
        ${xy.map(([x])=>`<path d="M${x} 4v90" stroke="var(--line)"/>`).join('')}
        <polygon points="50,94 ${coords(xy)} 850,94" fill="var(--accent)" opacity=".06"/>
        <polyline points="${coords(xy)}" fill="none" stroke="var(--muted)" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>
        <polyline points="${coords(xy.slice(0,s.step+1))}" fill="none" stroke="var(--accent)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
        ${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${s.step===i?7:3.5}" fill="var(--${s.step>=i?'accent':'muted'})"><title>${date(i)} · ${jpy(v[i])}</title></circle>`).join('')}
      </svg>`;
      el('[data-step]').setAttribute('aria-valuetext',date(s.step));
      const revision = revisions[s.step-1];
      el('[data-annotation]').textContent = t('Range ','表示範囲 ') + jpy(lo)+' – '+jpy(hi)+' · '+date(s.step)+' · '+ (revision ? ((s.enabled & (1 << (s.step-1))) ? t(revision[2],revision[3]) : t('Revision disabled','変更を適用せず')) : t('September close','9月締め'));
      revisions.forEach((_,i) => {
        const bit = 1 << i;
        const v = shares[i], pct = Math.abs(v) / max * 50;
        el(`[data-revision="${i}"]`).disabled = i>=s.step;
        el(`[data-solo="${i}"]`).textContent = m&bit ? signed(totals[bit]-totals[0]) : '—';
        el(`[data-share="${i}"]`).innerHTML = m&bit ? `${signed(v)}<div class="hist-mark"><b style="background:var(--${v<0?'red':'accent'});left:${v<0?50-pct:50}%;width:${pct}%"></b></div>` : '—';
      });
      el('[data-proof]').textContent = t(
        (2**n)+' scenarios · Sum of contributions '+signed(shares.reduce((a,b)=>a+b,0))+' = net change.',
        (2**n)+'通りの再集計 · 寄与額の合計 '+signed(shares.reduce((a,b)=>a+b,0))+' ＝ 純増減額。');
      el('[data-next]').disabled = !affected;
      trace();
    }
    el('[data-step]').oninput = e => {s.step=+e.target.value;update();};
    el('[data-channel]').onchange = e => {s.channel=+e.target.value;update();};
    root.querySelectorAll('[data-revision]').forEach(input => {
      input.onchange = () => {s.enabled ^= 1 << Number(input.dataset.revision);update();};
    });
    select.onchange = () => {s.order=select.value;shared.orderId=s.order;trace();};
    el('[data-next]').onclick = () => {pickNext();shared.orderId=s.order;trace();};
    el('[data-engine]').onclick = () => {shared.orderId=s.order;ctx.go('processing');};
    update();
  }

  Advanced.register('history',{model:{build,credit,shapley,apportion},render});
})();
