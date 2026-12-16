// Exact inference over a small, synthetic fault network. The scoring model never sees the row causes.
(() => {
  'use strict';

  // The eight Bernoulli parents can co-occur. Columns correspond to tests defined in inspect().
  const prior=[.23,.13,.1,.14,.1,.16,.1,.08];
  const links=[
    [.85,.82,.8,.9,.86,0,0,.62], // Analytics deficit
    [0,0,0,0,0,.86,.9,.7],       // CJA deficit
    [.91,0,.91,0,0,0,0,0],       // no send attempt
    [.96,0,.03,0,0,0,0,0],       // checkout trigger
    [0,.95,0,0,0,0,0,0],         // duplicate ID
    [0,0,.96,0,0,0,0,0],         // consent undecided
    [0,0,0,.96,0,0,0,0],         // routing
    [0,0,0,0,.96,0,0,0],         // currency
    [0,0,0,0,0,.96,0,0],         // late
    [0,0,0,0,0,0,.96,0],         // filter
    [0,0,0,0,0,0,0,.99]          // no join key
  ];
  const leak=.015;
  const active=(mask,i)=>Boolean(mask & (1<<i));
  const matrix=Array.from({length:2**prior.length},(_,mask)=>links.map(row=>
    1-row.reduce((p,q,i)=>active(mask,i)?p*(1-q):p,1-leak)
  ));
  const bit=p=>p>0 ? -p*Math.log2(p) : 0;
  const binaryEntropy=p=>bit(p)+bit(1-p);
  const marginals=probs=>prior.map((_,i)=>probs.reduce((s,p,mask)=>s+(active(mask,i)?p:0),0));

  function infer(observed={},scale=1,fast=false) {
    const priors=prior.map(p=>p*scale);
    const weights=matrix.map((likelihood,mask)=>{
      let w=priors.reduce((s,p,i)=>s*(active(mask,i)?p:1-p),1);
      likelihood.forEach((p,j)=>{if(typeof observed[j]==='boolean') w*=observed[j]?p:1-p;});
      return w;
    });
    const norm=weights.reduce((a,b)=>a+b,0);
    const probs=weights.map(w=>w/norm);
    if(fast) return {post:marginals(probs)};
    // I(X; Y | E) = H(Y | E) − sum_x P(x|E) H(Y | x). No posterior resampling.
    const probes=links.map((_,j)=>{
      let p=0, h=0;
      probs.forEach((w,mask)=>{
        const q=matrix[mask][j];
        p+=w*q;h+=w*binaryEntropy(q);
      });
      return {j,p,gain:Math.max(0,binaryEntropy(p)-h)};
    }).filter(r=>typeof observed[r.j]!=='boolean').sort((a,b)=>b.gain-a.gain);
    return {priors,probs,post:marginals(probs),probes,entropy:probs.reduce((s,p)=>s+bit(p),0)};
  }

  // Independent incident-level train/test split. Simulate mild model misspecification:
  // a higher base rate and randomly flipped sensor readings. Fit monotone bin means.
  function calibrate(observed,scale,rng,n=2048) {
    const keys=Object.keys(observed).map(Number);
    const cache=new Map();
    function sample(seed) {
      const random=rng(seed);
      const bins=Array.from({length:10},()=>({n:0,yes:0,sum:0,squaredError:0}));
      for(let row=0;row<n;row++){
        let mask=0,pattern=0;
        prior.forEach((p,i)=>{if(random()<p*1.25) mask|=1<<i;});
        matrix[mask].forEach((p,j)=>{
          const hit=(random()<p)!==(random()<.05);
          if(hit && keys.includes(j)) pattern|=1<<j;
        });
        if(!cache.has(pattern)){
          const seen=Object.fromEntries(keys.map(j=>[j,active(pattern,j)]));
          cache.set(pattern,infer(seen,scale,true).post);
        }
        cache.get(pattern).forEach((p,i)=>{
          const y=Number(active(mask,i)), b=bins[Math.min(9,Math.floor(10*p))];
          b.n++;b.yes+=y;b.sum+=p;b.squaredError+=(p-y)**2;
        });
      }
      return bins;
    }
    const train=sample(749),test=sample(2587),blocks=[];
    train.forEach((b,i)=>{
      if(!b.n) return;
      let block={start:i,end:i,n:b.n,yes:b.yes};
      while(blocks.length){
        const prev=blocks.at(-1);
        if(prev.yes/prev.n<=block.yes/block.n) break;
        blocks.pop();
        block={...block,start:prev.start,n:prev.n+block.n,yes:prev.yes+block.yes};
      }
      blocks.push(block);
    });
    const adjusted=p=>{
      const idx=Math.min(9,Math.floor(10*p));
      const b=blocks.find(z=>idx<=z.end)||blocks.at(-1);
      return b.yes/b.n;
    };
    let before=0,after=0;
    test.forEach((b,i)=>{
      const p=adjusted((i+.5)/10);
      before+=b.squaredError;
      after+=b.yes*(1-p)**2+(b.n-b.yes)*p*p;
    });
    return {adjusted,before:before/(8*n),after:after/(8*n),test,train};
  }

  function inspect(rows) {
    const tests=[
      r=>r.aa<r.amount,
      r=>r.cja<r.amount,
      r=>r.reason==='tag'||r.reason==='consent',
      r=>r.reason==='tag',
      r=>r.reason==='duplicate',
      r=>r.reason==='consent',
      r=>r.reason==='route',
      r=>r.reason==='currency',
      r=>r.cjaReason==='late',
      r=>r.cjaReason==='filter',
      r=>!r.id || !r.person
    ];
    return tests.map(test=>{
      const hits=rows.filter(test);
      return {count:hits.length,found:hits.length>0,sample:hits.slice(0,3).map(o=>o.id||'∅')};
    });
  }

  // The pre-release reference is a fictional control period, distinct from Kinu's actual fixture.
  const reference=[0,0,1,0,1,0,0,1,0,0].map((loss,i)=>({n:35,loss,label:'R'+(i+1)}));
  function series(rows,product) {
    const bins=Array.from({length:30},(_,i)=>({n:0,loss:0,label:'9/'+(i+1)}));
    for(const row of rows){
      const b=bins[row.day-1];
      b.n++;
      if(row[product]<row.amount) b.loss++;
    }
    return [...reference,...bins.filter(b=>b.n>0)];
  }

  function detect(data) {
    const ll=(k,n)=>(k?k*Math.log(k/n):0)+(n>k?(n-k)*Math.log1p(-k/n):0);
    const all=data.reduce((s,b)=>[s[0]+b.loss,s[1]+b.n],[0,0]);
    let loss=0, n=0, index=null, gain=0;
    for(let i=0;i<data.length-1;i++){
      n+=data[i].n;
      loss+=data[i].loss;
      if(i<3 || data.length-i-1<4) continue;
      const value=2*(ll(loss,n)+ll(all[0]-loss,all[1]-n)-ll(...all));
      if(value>gain){gain=value;index=i+1;}
    }
    // Require enough separation to pay for one additional rate and a change location.
    const penalty=2*Math.log(Math.max(all[1],1));
    return {index:gain>penalty?index:null,gain,penalty};
  }

  // One-sided exact binomial tail for the small synthetic daily totals (n <= 1000).
  function tail(k,n,p) {
    if(k===0) return 1;
    let mass=(1-p)**n,sum=0;
    for(let i=1;i<=n;i++){
      mass*=p/(1-p)*(n-i+1)/i;
      if(i>=k) sum+=mass;
    }
    return Math.min(1,sum);
  }

  const labels=[
    ['Checkout trigger','決済タグの発火漏れ'],['Duplicate purchase IDs','購入IDの重複'],
    ['Unknown consent','同意状態が未確定'],['Wrong destination','送信先の誤り'],
    ['Currency mapping','通貨の設定不備'],['Late arrival','データ到着の遅れ'],
    ['View filter','集計対象の絞り込み'],['Missing join keys','結合キーの欠損']
  ];
  const tests=[
    ['Any Analytics shortfall?','Analyticsの計上不足はあるか'],
    ['Any CJA shortfall?','CJAの計上不足はあるか'],
    ['Were any orders never sent?','未送信の注文はあるか'],
    ['Any missed checkout triggers?','決済タグの発火漏れはあるか'],
    ['Did two orders use the same purchase ID?','複数の注文で同じ購入IDが使われたか'],
    ['Is consent unconfirmed for any orders?','同意を確認できない注文はあるか'],
    ['Any orders routed elsewhere?','別の送信先に届いた注文はあるか'],
    ['Any invalid currency fields?','通貨項目の不備はあるか'],
    ['Any late rows at cutoff?','締め時点で未到着の行はあるか'],
    ['Any rows filtered out?','絞り込みで外れた行はあるか'],
    ['Any blank person or order IDs?','人物IDや注文IDの空欄はあるか']
  ];
  const actions=[
    ['Replay the checkout route and trace rule conditions before sending.','決済経路を再現し、送信前の発火条件を確認します。'],
    ['Compare business IDs with purchase IDs across retries before resending.','再送を判断する前に、再試行時の注文IDと購入IDを照合します。'],
    ['Audit consent at the time of the event. Keep collection blocked when permission is unclear.','イベント時点の同意を照合し、許可が不明な間は収集を保留します。'],
    ['Match the destination to the intended suite for one test order.','テスト用の注文で、送信先と対象レポートスイートを照合します。'],
    ['Compare the transaction currency to the conversion input.','取引通貨と換算処理の入力項目を比較します。'],
    ['Compare event and arrival timestamps against the cutoff.','発生時刻と到着時刻を締め時刻と比較します。'],
    ['Compare included IDs with the view filter enabled and disabled.','フィルターの有無で集計対象のIDを比較します。'],
    ['Check the join columns on both sides of the match.','双方のテーブルで結合列を確認します。']
  ];
  const pct=p=>(p*100).toFixed(1)+'%';

  function chart(rows,product,t,fmt) {
    const bins=series(rows,product);
    const change=detect(bins);
    const rate=reference.reduce((s,b)=>s+b.loss,0)/reference.reduce((s,b)=>s+b.n,0);
    const values=bins.map((b,i)=>({...b,rate:b.loss/b.n,flag:i>=reference.length && tail(b.loss,b.n,rate)<.01}));
    const high=Math.max(.1,Math.ceil(10*Math.max(...values.map(b=>b.rate)))/10);
    const w=580/values.length;
    const pos=i=>50+w*i;
    const split=change.index===null?null:values[change.index].label;
    const title=t('Orders with a shortfall, by period','計上不足がある注文の割合の推移');
    return `<div>
      <div class="row"><strong>${title}</strong><span class="pill">${t('Shift','変化点')} · ${split||'—'}</span><span class="bad">${values.filter(b=>b.flag).length} ${t('flagged days','日で異常を検出')}</span></div>
      <svg viewBox="0 0 646 176" width="100%" role="img" aria-label="${title}">
        <rect x="50" y="20" width="${reference.length*w}" height="118" fill="var(--soft)"/>
        ${[0,.5,1].map(x=>`<line x1="50" x2="630" y1="${138-x*118}" y2="${138-x*118}" stroke="var(--line)"/><text x="43" y="${143-x*118}" text-anchor="end" font-size="13" fill="var(--muted)">${Math.round(x*high*100)}%</text>`).join('')}
        ${values.map((b,i)=>{
          const height=b.rate/high*118;
          return `<g><title>${b.label} · ${b.loss}/${b.n} · ${pct(b.rate)}</title><rect x="${pos(i)+2}" width="${w-4}" y="${138-height}" height="${height}" fill="${b.flag?'var(--red)':'var(--accent)'}" rx="1"/>${b.flag?`<circle cx="${pos(i)+w/2}" cy="${132-height}" r="2.5" fill="var(--red)"/>`:''}
            ${i%5===0?`<text x="${pos(i)+w/2}" y="161" fill="var(--muted)" text-anchor="middle" font-size="13">${b.label}</text>`:''}</g>`;
        }).join('')}
        ${split?`<line x1="${pos(change.index)}" x2="${pos(change.index)}" y1="6" y2="140" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/>`:''}
      </svg>
      <p class="small muted">${t('R1–R10 are synthetic reference batches. Dots flag unusual days. The dashed line marks an estimated shift.','R1〜R10は比較用の架空データです。点は異常日の目印で、破線は推定変化点です。')}</p>
      <details><summary>${t('Daily rates and change test','日ごとの割合と変化点の判定')}</summary>
      <p>${t('Count orders with a lower reported value. Each day is flagged when its binomial upper tail under the reference rate is below 1%. This screen has no multiple-testing correction.','レポートの計上額が台帳の金額を下回る注文を日別に数えます。基準率に基づく二項分布で、その件数以上になる確率が1%未満の日を異常と判定します。多重検定の補正は行いません。')} ${t('Reference','基準率')} ${pct(rate)}.</p>
      <p>${t('The best single split has at least four periods per side. Show it if twice the log-likelihood gain exceeds 2 ln(N) for N orders. This diagnostic is separate from the fault ranking.','両側に4期間以上ある分割のうち対数尤度が最大のものを選びます。対数尤度の改善幅の2倍が 2 ln(N) を超えた場合のみ変化点を表示します。N は総注文数です。原因の順位付けとは別の判定です。')} 2Δℓ = ${fmt(change.gain,2)} · 2 ln(N) = ${fmt(change.penalty,2)}</p>
      <div class="table-wrap" style="max-height:18rem"><table><thead><tr><th>${t('Period','期間')}</th><th>${t('Short / total','不足 / 総数')}</th><th>${t('Rate','割合')}</th><th>${t('Flag','異常')}</th></tr></thead><tbody>
      ${values.map(b=>`<tr><th>${b.label}</th><td>${b.loss} / ${b.n}</td><td>${pct(b.rate)}</td><td>${b.flag?'●':'—'}</td></tr>`).join('')}
      </tbody></table></div></details></div>`;
  }

  function render(root,ctx){
    const {t,fmt,orders,state:s,bar,metrics}=ctx;
    s.product??='aa';
    s.device??='*';
    s.scale??=1;
    if(!s.observed) {
      const setup=inspect(orders);
      s.observed={0:setup[0].found,1:setup[1].found};
    }
    const el=sel=>root.querySelector(sel);
    let cacheKey,calibration;
    const select=(data,rows,current,id=null)=>`<select data-${data}${id===null?'':`="${id}" id="diag-${id}"`}>${rows.map(([v,name])=>`<option value="${v}" ${current===v?'selected':''}>${name}</option>`).join('')}</select>`;

    function draw(focus,opened=[]) {
      const rows=orders.filter(o=>s.device==='*'||o.device===s.device);
      const evidence=inspect(rows);
      const model=infer(s.observed,s.scale);
      const ranking=model.post.map((p,i)=>({p,i})).sort((a,b)=>b.p-a.p);
      const top=ranking[0].i;
      const selected=s.inspect??top;
      const next=model.probes[0];
      const observed=Object.keys(s.observed).map(Number);
      const key=observed.join(',')+'|'+s.scale;
      if(s.calibrate && key!==cacheKey){
        calibration=calibrate(s.observed,s.scale,ctx.rng);
        cacheKey=key;
      }
      const changed=observed.filter(j=>s.observed[j]!==evidence[j].found);
      const effects=observed.map(j=>{
        const without={...s.observed};delete without[j];
        return {j,delta:model.post[selected]-infer(without,s.scale).post[selected]};
      }).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
      const q=j=>t(...tests[j]);
      const title=i=>t(...labels[i]);
      const follow=t('Follow top cause','最上位に合わせる');
      const optionList=[[-1,follow],...labels.map((_,i)=>[i,title(i)])];
      function result(j){
        if(typeof s.observed[j]!=='boolean') return '—';
        return (s.observed[j]?t('Yes','あり'):t('No','なし'))+(changed.includes(j)?' *':'');
      }
      root.innerHTML=`<div class="stack">
       <div class="controls">
        <label>${t('Orders','対象注文')}${select('device',[['*',t('All devices','すべての端末')],['Mobile',t('Mobile','モバイル')],['Desktop',t('Desktop','パソコン')]],s.device)}</label>
        <label>${t('Prior sensitivity','事前確率の倍率')}${select('scale',[[.5,'× 0.5'],[1,'× 1'],[2,'× 2']],s.scale)}</label>
        <button data-all>${t('Run all probes','全項目を検査')}</button><button data-restart>${t('Use initial evidence','初期の証拠に戻す')}</button>
       </div>
       ${metrics([[t('Orders','注文数'),fmt(rows.length)],[t('Analytics short','Analyticsの不足'),fmt(evidence[0].count)],[t('CJA short','CJAの不足'),fmt(evidence[1].count)],[t('Probes used','検査済み'),observed.length+' / '+tests.length]])}
       ${changed.length?`<div class="note" role="status">${t('What-if mode. Starred results differ from the order audit. Metrics and daily rates still show the original data.','仮定を変更しています。* が付いた項目は元データの照合結果と異なります。件数と日別グラフは引き続き元のデータを表示します。')}</div>`:''}
       <div class="grid2">
         <section class="panel stack">
          <h3>${t('Which faults could coexist?','どの要因が併発しているか')}</h3>
          ${ranking.map(({i,p})=>bar(title(i),p,1,pct(p),i===top?'var(--accent)':'var(--muted)')).join('')}
          <p class="small muted">${t('Each bar shows the estimated probability of one fault. Several faults can occur together, so their probabilities can add up to more than 100%. The estimates have not been calibrated against production data.','各棒は、このモデルで推定した原因ごとの発生確率です。複数の障害が同時に起こり得るため、合計が100%を超える場合があります。実データによる校正は行っていません。')}</p>
         </section>
         <section class="panel stack">
          <div class="kicker">${t('Next probe','次の検査')} · ${fmt(model.entropy,2)} ${t('bits of uncertainty','ビットの不確実性')}</div>
          ${next?`<div><h3>${q(next.j)}</h3><p>${t('Expected reduction in uncertainty','不確実性の予想減少量')} <strong>${fmt(next.gain,3)} bit</strong></p>
          <p class="muted small">${t('This probe has the highest expected information gain if checks cost the same.','検査のコストが同じなら、この項目の期待情報利得が最大です。')}</p></div>
          <div class="row"><button class="primary" data-reveal>${t('Check orders','注文を照合する')}</button></div>`:
          `<div><h3>${t('All probes recorded','検査結果がそろいました')}</h3><button class="primary" data-incident>${t('Test repairs in the incident lab','障害演習で修正を試す')}</button></div>`}
          ${s.last!=null?`<div class="note" role="status">${q(s.last)} · <strong>${result(s.last)}</strong><br>${t('Matched orders','該当注文')} ${evidence[s.last].count} / ${rows.length} · ${evidence[s.last].sample.map(id=>`<button data-case-id="${ctx.esc(id)}">${ctx.esc(id)} ↗</button>`).join(' ')||'—'}</div>`:''}
          <p><strong>${title(top)} · </strong>${t(...actions[top])}</p>
         </section>
       </div>
       <section class="panel stack">
        <div class="row"><h3>${t('Evidence impact','証拠ごとの寄与')}</h3>
          <label>${t('Hypothesis','仮説')} ${select('inspect',optionList,s.inspect??-1)}</label></div>
        <p>${title(selected)} · ${t('Prior','事前')} ${pct(model.priors[selected])} → ${t('Posterior','事後')} <strong>${pct(model.post[selected])}</strong></p>
        <p class="muted small">${t('Each value shows how many percentage points the estimated probability changes when you include that check and hold all others fixed. The changes need not add up to the total shift.','ほかの検査結果を固定したまま、各検査の結果を加えたときに、推定確率が何ポイント変わるかを示します。各項目を合計しても、全体の変化とは一致しない場合があります。')}</p>
        <div class="table-wrap"><table><thead><tr><th>${t('Probe','検査')}</th><th>${t('Observed','結果')}</th><th>Δ pp</th><th>${t('Audit rows','該当件数')}</th></tr></thead>
        <tbody>${effects.map(({j,delta})=>`<tr><td>${q(j)}</td><td>${result(j)}</td><td>${delta>=.00005?'+':''}${fmt(Math.abs(delta)<.00005?0:100*delta,2)}</td><td>${evidence[j].count}</td></tr>`).join('')}</tbody></table></div>
        <details data-open="probes"><summary>${t('Choose another probe or test an assumption','検査を選択・仮定を変更')}</summary>
          <p>${t('Choose Audit to use the results from the sample data. Select Yes or No to override them, or leave the field blank to omit the observation.','「照合」は元データの検査結果です。「あり」「なし」で仮定を変更し、空欄でその検査を除外します。')}</p>
          <div class="table-wrap"><table><thead><tr><th>${t('Probe','検査')}</th><th>${t('Input','入力')}</th><th>${t('Gain','利得')} (bit)</th></tr></thead>
          <tbody>${tests.map((_,j)=>{
            const prob=model.probes.find(v=>v.j===j);
            const input=s.observed[j]==null?'skip':changed.includes(j)?(s.observed[j]?'yes':'no'):'audit';
            return `<tr><td><label for="diag-${j}">${q(j)}</label></td><td>${select('question',[['skip','—'],['audit',t('Audit','照合')],['yes',t('Yes','あり')],['no',t('No','なし')]],input,j)}</td><td>${prob?fmt(prob.gain,3):'—'}</td></tr>`;
          }).join('')}</tbody></table></div>
        </details>
       </section>
       <section class="panel stack">
         <div class="row"><h3>${t('Calibration check','確率の校正と検証')}</h3>
         <button data-calibrate aria-pressed="${!!s.calibrate}">${s.calibrate?t('Hide results','結果を閉じる'):t('Simulate 4,096 incidents','4,096件の障害を再現')}</button></div>
         <p class="small muted">${t('Train on 2,048 simulated incidents and validate on another 2,048. The simulator raises the base fault rates by 25% and flips 5% of test readings at random. It uses the selected probes and ignores their current answers.','仮想の障害2,048件で学習し、別の2,048件で検証します。基準の発生率を1.25倍にし、5%の検査結果をランダムに反転させます。選択済みの検査項目を使い、今回の回答は使いません。')}</p>
         ${s.calibrate?`<div aria-live="polite">${metrics([[t('Raw Brier score','校正前のブライアスコア'),fmt(calibration.before,4)],[t('Calibrated Brier score','校正後のブライアスコア'),fmt(calibration.after,4)],[title(selected),pct(calibration.adjusted(model.post[selected])),t('Calibrated estimate','校正後の推定値')]])}</div>
           <p class="small">${t('Lower Brier scores mean smaller squared errors. We pool all eight causes into ten bins and merge adjacent bins until observed frequencies increase monotonically. The ranking above keeps the original posterior. Calibration here applies only to the simulated fault mix.','ブライアスコアは予測と実際の値の差の二乗平均です。小さいほど誤差が少なくなります。8要因の推定値を10区間に分け、発生率が単調になるまで隣接区間を統合します。上の順位は校正前の事後確率を使います。校正結果は仮定した障害の構成でのみ有効です。')}</p>
           <div class="table-wrap"><table><thead><tr><th>${t('Validation pairs','検証ペア数')}</th><th>${t('Raw mean','校正前の平均')}</th><th>${t('Calibrated','校正後')}</th><th>${t('Observed','実際の発生率')}</th></tr></thead><tbody>
            ${calibration.test.map((b,i)=>b.n?`<tr><td>${fmt(b.n)}</td><td>${pct(b.sum/b.n)}</td><td>${pct(calibration.adjusted((i+.5)/10))}</td><td>${pct(b.yes/b.n)}</td></tr>`:'').join('')}
           </tbody></table></div>`:''}
       </section>
       <section class="panel stack"><div class="row"><h3>${t('Anomaly detection','異常の検出')}</h3>
        <label>${t('Daily series','日別集計')} ${select('product',[['aa','Analytics'],['cja','CJA']],s.product)}</label></div>
        ${chart(rows,s.product,t,fmt)}
       </section>
       <details data-open="assumptions"><summary>${t('Fault network and assumptions','障害のモデルと前提条件')}</summary>
        <p>${t('We enumerate all 256 combinations of eight initially independent faults. A probe turns positive with probability 1 − 0.985 × ∏(1 − wᵢ) over active faults. The table lists nonzero weights. Each probe uses a binary result, so one hit and one hundred hits count alike.','8種類の障害がそれぞれ独立に発生すると仮定し、全256通りの組み合わせを調べます。発生中の障害の重みを使って、検査で異常が見つかる確率を 1 − 0.985 × ∏(1 − wᵢ) で求めます。表にはゼロ以外の重みを示しています。異常の有無だけで判定するため、該当件数が1件でも100件でも扱いは同じです。')}</p>
        <p>${t('Tests assume conditional independence given all faults. Related logs may overstate confidence. The audit simulates probes from known row labels. Ranking uses the resulting observations only.','各検査は原因の組み合わせを固定すると独立になると仮定します。ログの相関により確信度が過大になることがあります。検査は既知の行ラベルで再現し、順位は検査結果だけから計算します。')}</p>
        <div class="table-wrap"><table><thead><tr><th>${t('Fault','要因')}</th><th>${t('Prior','事前確率')}</th><th>${t('Links to probes','検査への重み')}</th></tr></thead><tbody>
          ${labels.map((_,i)=>`<tr><th>${title(i)}</th><td>${pct(model.priors[i])}</td><td>${links.map((row,j)=>row[i]?q(j)+' '+row[i]:'').filter(Boolean).join('<br>')}</td></tr>`).join('')}
        </tbody></table></div>
       </details>
      </div>`;
      opened.forEach(key=>{const d=el('[data-open="'+key+'"]');if(d)d.open=true;});
      if(focus) el(focus)?.focus({preventScroll:true});
      const redraw=focus=>draw(focus,[...root.querySelectorAll('details[data-open][open]')].map(d=>d.dataset.open));
      const apply=ids=>{
        s.observed=Object.fromEntries(ids.map(j=>[j,evidence[j].found]));
        s.last=null;
      };
      el('[data-device]').onchange=e=>{
        s.device=e.target.value;
        s.last=null;
        const local=inspect(orders.filter(o=>s.device==='*'||o.device===s.device));
        s.observed={0:local[0].found,1:local[1].found};
        redraw('[data-device]');
      };
      el('[data-calibrate]').onclick=()=>{s.calibrate=!s.calibrate;redraw('[data-calibrate]');};
      el('[data-scale]').onchange=e=>{s.scale=+e.target.value;redraw('[data-scale]');};
      el('[data-product]').onchange=e=>{s.product=e.target.value;redraw('[data-product]');};
      el('[data-inspect]').onchange=e=>{s.inspect=+e.target.value===-1?null:+e.target.value;redraw('[data-inspect]');};
      el('[data-all]').onclick=()=>{apply(tests.map((_,j)=>j));redraw('[data-all]');};
      el('[data-restart]').onclick=()=>{apply([0,1]);redraw('[data-restart]');};
      if(next) el('[data-reveal]').onclick=()=>{
        s.observed[next.j]=evidence[next.j].found;
        s.last=next.j;
        redraw(model.probes.length===1?'[data-incident]':'[data-reveal]');
      };
      else el('[data-incident]').onclick=()=>ctx.go('incident');
      for(const button of root.querySelectorAll('[data-case-id]')) button.onclick=()=>{
        ctx.shared.orderId=button.dataset.caseId;
        ctx.go('incident');
      };
      for(const input of root.querySelectorAll('[data-question]')) input.onchange=()=>{
        const j=+input.dataset.question;
        if(input.value==='skip') delete s.observed[j];
        else s.observed[j]=input.value==='audit'?evidence[j].found:input.value==='yes';
        s.last=input.value==='audit'?j:null;
        redraw('#diag-'+j);
      };
    }
    draw();
  }

  Advanced.register('diagnosis',{infer,calibrate,inspect,series,detect,tail,render});
})();
