(() => {
  'use strict';
  const {catalog:labs,modules,context,references}=Advanced;
  const $=q=>document.querySelector(q), page=$('#page'), root=$('#workspace'), notes=$('#notes');
  const preview=document.documentElement.dataset.preview==='true';
  const originalTitle=document.title;
  const initialLanguage=document.documentElement.lang;
  const icons=[
    '<g fill="currentColor" stroke="none">'+Array.from({length:36},(_,i)=>`<rect x="${7+i%6*9}" y="${7+Math.floor(i/6)*9}" width="6.4" height="6.4" rx="1" opacity="${[3,10,13,22,23,30].includes(i)?.16:1}"/>`).join('')+'</g>',
    '<path d="M3 53Q14 53 20 27T37 29T58 53" fill="currentColor" fill-opacity=".11"/><path d="M6 53Q19 53 28 23T46 26T61 53" stroke="#098374"/>',
    Array.from({length:4},(_,i)=>`<path transform="translate(0 ${i*8})" d="M5 25L30 6 59 15 34 34Z" fill="#f2f3fa"/>`).reverse().join(''),
    '<path d="M12 14L33 30 54 10M33 30L49 49 14 54Z"/>'+[[12,14],[33,30],[54,10],[49,49],[14,54]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===1?7:5}" fill="${i===1?'currentColor':'white'}"/>`).join(''),
    '<path d="M5 11H18L31 31H59M5 51H18L31 31M5 31H59"/><g fill="#f2f3fa"><rect x="10" y="5" width="6" height="52"/><rect x="28" y="16" width="6" height="30"/><rect x="46" y="22" width="6" height="18"/></g>',
    '<path d="M4 46L13 39 21 41 29 32 38 34 46 18 59 9"/><path d="M29 32L38 37 46 31 59 36" stroke="#098374" stroke-dasharray="3 4"/><path d="M29 8V55" stroke-width="1"/>',
    '<path d="M3 43H12L18 37 26 47 33 8 40 51 45 39 51 43H61"/><circle fill="currentColor" cx="33" cy="8" r="4"/>',
    '<path d="M11 50C-13 23 69 42 49 11" stroke-dasharray="3 4"/><circle cx="11" cy="50" r="5"/><circle cx="49" cy="11" r="5" fill="currentColor"/><circle cx="31" cy="31" r="5" fill="white"/>',
    '<path d="M8 14L12 18 19 9M8 32L12 36 19 27M8 50L12 54 19 45M27 15H55M27 33H48M27 51H58"/>',
    '<path d="M5 55Q10 11 57 10M5 55Q24 21 57 25M5 55Q29 39 57 40"/><circle cx="31" cy="15" r="4" fill="currentColor"/>'
  ];
  const orderLabs=['incident','history','processing','journey','identity'];
  const number=v=>String(v).padStart(2,'0');
  let cleanup,lang,current,ctx,t,fmt,esc;
  const route=slug=>'#'+lang+'/'+slug;
  const name=l=>t(l.title,l.ja);
  const cases=()=>labs.map(l=>`<option value="${l.id}" ${current===l.id?'selected':''}>${l.no} · ${name(l)}</option>`).join('');
  function figure(){
    // Position (i % 40, floor(i / 40)) always represents the same receipt.
    const plates=[['amount',t('Ledger','受注台帳'),'#5542ce'],['aa','Analytics','#7969e5'],['cja','CJA','#158676']];
    const layers=plates.map(([key,title,color],j)=>{
      const y=79+121*j;
      const total=ctx.orders.reduce((a,r)=>a+r[key],0);
      const paths=[[],[],[]];
      ctx.orders.forEach((r,i)=>paths[!r[key]?0:r.amount>11000?2:1].push('M'+(i%40)+' '+Math.floor(i/40)+'h.84v.84h-.84z'));
      return `<g transform="translate(0 ${y})"><g transform="matrix(5.85 -1.63 5.94 2.59 9 0)">
        <rect x="-.5" y="-.5" width="41" height="26" fill="white"/>
        ${paths.map((d,i)=>`<path d="${d.join('')}" fill="${i?color:'#e5e4ec'}" opacity="${i===1?.65:1}"/>`).join('')}
      </g><path d="M395 0h25" stroke="#88899f"/><circle cx="395" r="2.7" fill="${color}"/>
      <text x="431" y="-6" font-size="15" fill="#54576e">${title}</text><text x="431" y="18" font-weight="600" font-size="18" fill="#191a2b">¥${fmt(total)}</text></g>`;
    });
    return `<figure><svg viewBox="0 0 555 398" role="img" aria-label="${t('Ledger ¥12,000,000. Analytics ¥9,156,000. CJA ¥11,016,000.','台帳1,200万円、Analytics 915万6,000円、CJA 1,101万6,000円。')}">${layers.reverse().join('')}</svg><figcaption>${t('One cell per order. Gray marks a missing amount.','1マスが1件の注文を表します。グレーは売上に計上されなかった注文です。')}</figcaption></figure>`;
  }
  function home(){
    page.innerHTML=`<section class="hero">
      <div><div class="kicker">Advanced Lab &nbsp; / &nbsp; Kinu Market</div>
      <h1>${t('One store.<br><em>Three totals.</em>','同じ注文から、<br><em>3つの売上額。</em>')}</h1>
      <p>${t('Kinu Market recorded ¥12 million in sales. Adobe Analytics reports 23.7% less and CJA reports 8.2% less. Trace the same 1,000 orders to find out why.','架空のECサイト「Kinu Market」の受注台帳に記録された売上は1,200万円です。ところが、Adobe Analyticsの売上は台帳より23.7%、CJAの売上は8.2%少なくなっています。1,000件の注文をたどり、差額の原因を調べましょう。')}</p>
      <div class="row"><a class="cta primary" href="${route('incident')}">${t('Start the investigation','障害調査を始める')} &nbsp; →</a><a href="${route('engineering')}">${t('Explore the data','データを見る')}</a></div></div>
      ${figure()}</section>
      <section><div class="between directory-title"><h2>${t('Investigations','上級演習')}<small id="count">10</small></h2>
      <div class="row filters" role="group" aria-label="${t('Topic','分野')}">${[['all','All','すべて'],['data','Data','データ処理'],['science','Experiments','実験と推定'],['ai','AI','AI']].map(([v,en,ja])=>`<button data-topic="${v}" aria-pressed="${v==='all'}">${t(en,ja)}</button>`).join('')}</div></div>
      <div class="case-grid">${labs.map((l,i)=>`<a class="case-link" data-group="${l.group}" href="${route(l.id)}">
        <span class="mark"><svg aria-hidden="true" viewBox="0 0 64 64" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" fill="none" color="#513ecd">${icons[i]}</svg></span>
        <div><div class="kicker">${l.no} &nbsp; / &nbsp; ${l.method}</div><h3>${name(l)}</h3><p>${t(l.enText,l.jaText)}</p></div><span class="arrow" aria-hidden="true">↗</span></a>`).join('')}</div></section>
      <p class="note small">${t('All data are simulated. Inputs and calculations stay in this tab. Reloading clears the exercises. The models are independent of Adobe.','架空のデータを使った独自の学習用モデルです。入力と計算はこのタブ内で行い、ページを再読み込みすると演習は初期状態に戻ります。Adobeの公式製品ではありません。')}</p>`;
    page.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{
      const v=b.dataset.topic;
      let n=0;
      for(const el of page.querySelectorAll('[data-group]')) {el.hidden=v!=='all'&&el.dataset.group!==v;if(!el.hidden)n++}
      for(const el of page.querySelectorAll('[data-topic]'))el.setAttribute('aria-pressed',String(b===el));
      $('#count').textContent=number(n);
    });
  }
  const title=(heading,copy,extra='')=>`<div class="page-title"><div class="between"><a class="kicker" href="${route('home')}">← Advanced Lab</a>${extra}</div><h1>${heading}</h1><p class="intro-copy">${copy}</p></div>`;
  const sourceButton=id=>`<button data-code="${id}">${t('Source','ソースコード')} · ${id}.js</button>`;
  function method(l){
    return `<dl><dt>${t('METHOD','計算方法')}</dt><dd>${t(l.enHow,l.jaHow)}</dd>
      <dt>${t('CHECK & LIMITS','検証例と限界')}</dt><dd>${t(l.enCheck,l.jaCheck)}</dd>
      <dt>${t('FURTHER READING','参考資料')}</dt><dd>${l.refs.map(i=>`<a target="_blank" rel="noopener noreferrer" href="${references[i][1]}">${esc(references[i][0])} ↗</a>`).join('<br>')}</dd></dl>
      <div class="row">${sourceButton(l.id)}<button data-test-model="${l.id}">${t('Run model check','モデルを検算')}</button><output aria-live="polite" class="small mono"></output></div>`;
  }
  function research(){
    page.innerHTML=title(t('Research notes','計算方法と検証ノート'),t('Run each model with its default settings and compare the result with the expected value. Review the assumptions, limitations and source code.','各演習の計算方法と、初期設定で得られるはずの値をまとめました。計算結果と照らし合わせながら、モデルの前提や限界、ソースコードを確認できます。'));
    root.innerHTML=`<div class="method-row">${labs.map(l=>`<details class="panel"><summary>${l.no} &nbsp; ${name(l)}</summary><p class="intro-copy">${t(l.enText,l.jaText)}</p><br>${method(l)}<p style="margin-top:20px"><a href="${route(l.id)}">${t('Open exercise','演習を開く')} →</a></p></details>`).join('')}</div>`;
  }
  function check(id){
    const {orders,cohort,rng}=ctx;
    const m=modules[id].model||modules[id];
    switch(id){
      case 'incident':return [m.query(m.templates[6],m.evidence(orders)).result[0][0],264000];
      case 'experiment':return [Math.round(m.compare(cohort).result.lift*100),-4];
      case 'history':{const a=m.build(orders).cube[3];return [Math.round(m.shapley(a,255).reduce((s,v)=>s+v,0)),148100]}
      case 'identity':return [m.resolve(20000,.35,.10,'all',rng(99071)).components,15893];
      case 'processing':return [m.replay(m.source(orders)).revenue,9156000];
      case 'causal':return [Math.round(m.market(rng(107),12,0).synthetic),12];
      case 'diagnosis':return [m.detect(m.series(orders,'aa')).index,10];
      case 'journey':return [m.reconstruct(m.history(orders[1],2,false),orders[1].person,90,'guard','at').included.length,8];
      case 'benchmark':return [m.cases(t,orders).filter(c=>m.score(c,c.answers[0]).total===100).length,108];
      case 'optimizer':{const s=m.defaults(),r=m.scenario(s);return [Math.round(m.evaluate(r,m.solve(r,s.budget,s.objective)).profit*100),69068]}
    }
  }
  const quantities=[
    ['Missing from both reports · ¥','両方の未計上額（円）'],['Relative lift · %','相対変化率（%）'],['Change in email revenue · ¥','メール経由の変化（円）'],['Groups · 20,000 members','会員2万人の統合後のグループ数'],['Revenue · ¥','計上売上（円）'],['Rounded effect','推定効果（四捨五入）'],['Change point · index','変化点（添字）'],['K0002 · events','K0002の接点数'],['Full marks · reference','満点の模範回答数'],['Net contribution · ¥10k','利益（万円）']
  ];
  function testModel(id,out){
    const start=performance.now();
    let result;
    for(let i=0;i<3;i++)result=check(id);
    const elapsed=(performance.now()-start)/3;
    const [v,target]=result;
    const label=t(...quantities[labs.findIndex(l=>l.id===id)]);
    out.textContent=label+' · '+fmt(v)+(v===target?' = ':' ≠ ')+fmt(target)+'  /  '+elapsed.toFixed(2)+' ms';
    out.className='small mono '+(v===target?'good':'bad');
  }
  function saveCsv(rows,filename){
    const cols=Object.keys(rows[0]);
    const csv=[cols.join(','),...rows.map(r=>cols.map(k=>'"'+String(r[k]).replaceAll('"','""')+'"').join(','))].join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.download='kinu-'+filename+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  function engineering(){
    page.innerHTML=title(t('Data & engineering','データと実装'),t('Explore the fictional store’s data, reproduce the results and measure how long each calculation takes. This page uses no analytics SDK or remote database.','架空の店舗のデータを使ってブラウザ内で計算結果を再現し、処理時間を測定できます。外部データベースや計測SDKは使用しません。'));
    root.innerHTML=`<section class="panel stack"><div class="kicker">Kinu Market &nbsp; / &nbsp; 2026.09 &nbsp; / &nbsp; JST</div>
      <h2>${t('One cohort, two feeds','共通の母集団と2つの集計経路')}</h2>
      ${ctx.metrics([[t('Assigned','割付人数'),'20,000'],[t('Buyers','購入者'),'980'],[t('Receipts','注文件数'),'1,000'],[t('Revenue','受注売上'),'¥12,000,000']])}
      <p>${t('The random seed 260901 generates the same orders each time. Join orders.person to cohort.id to match orders to buyers. Twenty buyers placed a second order. Each category averages ¥12,000 per order, so the same percentage of orders and revenue goes unreported.','乱数シード260901で毎回同じデータを作ります。注文のpersonと実験参加者のidで結合してください。購入者のうち20人は2回購入しています。原因ごとに平均単価を12,000円にそろえたため、欠落率は金額と件数で一致します。')}</p>
      <div class="grid2"><div class="note"><b>Adobe Analytics</b><p>${t('Browser → tag → purchase key → report. Consent is mandatory.','ブラウザ → タグ → 購入キー → レポート。同意未確認の注文は対象外です。')}</p></div><div class="note"><b>Customer Journey Analytics</b><p>${t('Approved accounting feed → dataset → data view. Late arrivals and filters affect which orders appear in the report.','承認済みの会計データ → データセット → データビュー。データの到着が遅れたり、フィルターで除外されたりすると、集計額が変わります。')}</p></div></div>
      <p>${t('The exercises share member IDs and order amounts. Each adds its own simulated touchpoints, reporting changes, regional campaigns or support cases. Results carry over only when you choose to share them between exercises.','会員IDと注文金額は各演習で共通です。購入までの接点、月次レポートの変更履歴、地域別の施策、問い合わせの内容は演習ごとに用意しています。結果を別の演習に引き継ぐには、連携ボタンなどを使います。')}</p>
      <div class="row"><button data-csv="orders">${t('Ledger','注文台帳')} ↓ CSV</button><button data-csv="cohort">${t('Cohort','参加者')} ↓ CSV</button>${sourceButton('core')}</div>
      <p class="small muted">${t('The ledger includes the answer key in reason and cjaReason.','注文台帳のreasonとcjaReasonには調査の答えが含まれます。')}</p>
      </section><section class="panel stack"><h2>${t('Reproducibility checks','再現性の検証')}</h2>
      <p>${t('Compare a fresh calculation with a fixed expectation for each model. Timing is the mean of three runs on this device, excluding rendering. These checks do not affect your exercise settings.','初期設定で再計算し、あらかじめ求めた値と比較します。処理時間はこの端末で3回測定した平均値で、画面の描画時間は含みません。演習中の設定には影響しません。')}</p>
      <div><button class="primary" id="run-all">${t('Run all ten checks','10件すべてを検算')}</button></div>
      <div class="table-wrap"><table><thead><tr><th>${t('Lab','演習')}</th><th>${t('Observed / expected · mean time','計算値と期待値・平均時間')}</th><th>${t('Implementation','実装')}</th></tr></thead>
      <tbody>${labs.map(l=>`<tr><td><a href="${route(l.id)}">${name(l)}</a></td><td><output data-sample="${l.id}">—</output></td><td>${sourceButton(l.id)}</td></tr>`).join('')}</tbody></table></div><p role="status" id="validation"></p></section>`;
    $('#run-all').onclick=()=>{
      const btn=$('#run-all');btn.disabled=true;
      let i=0;
      const run=()=>{
        if(!btn.isConnected)return;
        const l=labs[i++];testModel(l.id,$('[data-sample="'+l.id+'"]'));
        $('#validation').textContent=t('Passed','一致')+' '+root.querySelectorAll('output.good').length+' / 10';
        if(i<labs.length)setTimeout(run,10);else btn.disabled=false;
      };
      run();
    };
    root.querySelectorAll('[data-csv]').forEach(b=>b.onclick=()=>saveCsv(ctx[b.dataset.csv],b.dataset.csv));
  }
  function exercise(l){
    const i=labs.indexOf(l), prev=labs[i-1], next=labs[i+1];
    const extra=`<select id="switch-case" aria-label="${t('Choose an exercise','演習を選ぶ')}">${cases()}</select>`;
    page.innerHTML=title(name(l),t(l.enText,l.jaText),extra)+`<div class="tools-line">
      <span class="kicker">${l.no} / 10 · ${l.method}</span>
      <a href="#methods" id="methods-link">${t('Method & code','計算方法とコード')} ↓</a>
      ${orderLabs.includes(l.id)?`<details id="jump"><summary>${t('Follow an order','注文を追跡')}</summary>
      <div id="trace"><label>ID <input aria-label="${t('Order ID','注文ID')}" maxlength="5" value="K0002"></label>
      <select aria-label="${t('Destination','追跡先')}">${orderLabs.map(id=>labs.find(m=>m.id===id)).map(m=>`<option value="${m.id}" ${l.id===m.id?'selected':''}>${name(m)}</option>`).join('')}</select><button>${t('Open','開く')}</button><output></output></div></details>`:''}
      <button id="reset">${t('Reset exercise','この演習をリセット')} ↺</button></div>`;
    $('#switch-case').onchange=e=>ctx.go(e.target.value);
    $('#reset').onclick=()=>{
      Advanced.reset(current);
      if(orderLabs.includes(current)) delete ctx.shared.orderId;
      if(current==='optimizer')delete ctx.shared.mediaMultipliers;
      if(current==='identity')delete ctx.shared.graphFixture;
      render();
    };
    if($('#jump')){
      $('#jump').ontoggle=()=>{if($('#jump')?.open)$('#trace input').value=ctx.shared.orderId||ctx.state.id||ctx.state.order||'K0002'};
      $('#trace button').onclick=()=>{
        const str=$('#trace input').value.trim().toUpperCase().replace(/^K/,'');
        if(!/^\d{1,4}$/.test(str)||+str>1000||+str===0){
          $('#trace output').textContent=t('Enter K0001–K1000','K0001〜K1000を指定してください');return;
        }
        ctx.shared.orderId='K'+str.padStart(4,'0');
        const id=$('#trace select').value;
        if(id===current)render();else ctx.go(id);
      };
    }
    cleanup=modules[l.id].render(root,ctx);
    notes.innerHTML=`<div class="method-row"><details class="panel" id="methods"><summary>${t('Method, checks and source','計算方法・検算・ソースコード')}</summary>${method(l)}
      <p class="small muted" style="margin-top:15px">${t('The check uses the reference inputs. Time is the average of three runs without rendering.','検算には初期条件を使います。処理時間は描画を除く3回の平均値です。')}</p></details></div>
      <nav class="turn between"><a href="${route(prev?.id||'home')}">← ${prev?name(prev):'Advanced Lab'}</a>
      <a href="${route(next?.id||'engineering')}">${next?name(next):'Engineering'} →</a></nav>`;
    $('#methods-link').onclick=e=>{e.preventDefault();$('#methods').open=true;$('#methods summary').focus();$('#methods').scrollIntoView()};
  }
  function render(){
    if(typeof cleanup==='function')cleanup();
    cleanup=null;
    let parts=location.hash.slice(1).split('/');
    const loc=parts.length>1?parts.shift():new URLSearchParams(location.search).get('lang');
    lang=loc==='ja'||(!loc&&(preview||initialLanguage==='ja'))?'ja':'en';
    const chosen=labs.find(l=>l.id===parts[0]);
    current=chosen?.id||(['engineering','research'].includes(parts[0])?parts[0]:'home');
    ctx=context(current,lang);({t,fmt,esc}=ctx);
    document.documentElement.lang=lang;
    const notice=$('.site-disclaimer');
    if(notice) notice.textContent=notice.dataset[lang];
    const guides=$('#case-guides');
    if(guides){
      guides.querySelectorAll('a').forEach(a=>{
        a.textContent=a.dataset[lang];
        a.href=(lang==='ja'?'/ja':'')+'/insights/'+a.dataset.article+'.html';
      });
      guides.setAttribute('aria-label',t('Case studies','事例解説'));
    }
    const head=$('.mast nav');
    head.innerHTML=[['home','Advanced Lab'],['research',t('Research','検証ノート')],['engineering',t('Engineering','データと実装')]].map(([slug,label])=>`<a href="${route(slug)}" ${current===slug||(chosen&&slug==='home')?'aria-current="page"':''}>${label}</a>`).join('');
    $('.brand').href=t('/','/ja/');
    const toggle=$('#language');
    toggle.href='#'+t('ja','en')+'/'+current;
    toggle.setAttribute('hreflang',t('ja','en'));
    toggle.setAttribute('aria-label',t('日本語に切り替え','Switch to English'));
    toggle.innerHTML=t('<b>EN</b> / <span>JA</span>','<span>EN</span> / <b>JA</b>');
    const skip=$('.skip');
    skip.textContent=t('Skip to content','本文へ');
    skip.onclick=e=>{e.preventDefault();$('#content').focus()};
    document.title=chosen?name(chosen)+' | Advanced Lab':current==='home'?originalTitle:(current==='research'?'Research':'Engineering')+' | Advanced Lab';
    page.replaceChildren();root.replaceChildren();notes.replaceChildren();
    if(chosen) exercise(chosen);
    else if(current==='home') home();
    else if(current==='research')research();
    else engineering();
    document.querySelectorAll('[data-test-model]').forEach(b=>b.onclick=()=>testModel(b.dataset.testModel,b.nextElementSibling));
    document.querySelectorAll('[data-code]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.code;
      const inline=document.querySelector('script[data-file="'+id+'.js"]');
      if(!inline){window.open('/advanced/'+id+'.js','_blank','noopener,noreferrer');return}
      $('#code h2').textContent=id+'.js';
      $('#code pre').textContent=inline.textContent;
      $('#code button').textContent=t('Close','閉じる');
      $('#code button').onclick=()=>$('#code').close();
      $('#code').showModal();
    });
    document.dispatchEvent(new CustomEvent('lab:language'));
  }
  window.addEventListener('hashchange',()=>{
    render();window.scrollTo(0,0);
    const h=$('main h1');h.tabIndex=-1;h.focus({preventScroll:true});
  });
  render();
})();
