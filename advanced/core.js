/* Kinu Market · September 2026 · synthetic fixture shared by every investigation. */
(function () {
  'use strict';
  const modules=Object.create(null), states=Object.create(null), shared={};
  function rng(seed){
    let k=seed>>>0;
    return () => {
      k=(k+0x6d2b79f5)>>>0;
      let x=Math.imul(k^(k>>>15),1|k);
      x^=x+Math.imul(x^(x>>>7),61|x);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
  }
  function dataset(seed=260901) {
    const random=rng(seed), pick=n=>Math.floor(random()*n);
    function shuffle(xs){
      for(let i=xs.length-1;i>0;i--){const j=pick(i+1); [xs[i],xs[j]]=[xs[j],xs[i]]}
      return xs;
    }
    const cohort=[],channels=['Search','Display','Social','Email'];
    for(const [group,device,n,buyers] of [['A','Mobile',8000,240],['A','Desktop',2000,260],['B','Mobile',9000,315],['B','Desktop',1000,165]]){
      const bucket=shuffle(Array.from({length:n},(_,i)=>i<buyers));
      bucket.forEach(purchased=>cohort.push({group,device,purchased,displayed:true,channel:channels[pick(4)],day:1+pick(30)}));
    }
    shuffle(cohort.filter(u=>u.group==='B')).slice(0,2000).forEach(u=>u.displayed=false);
    shuffle(cohort).forEach((u,i)=>{u.id='P'+String(i+1).padStart(5,'0');Object.freeze(u)});
    const customers=shuffle(cohort.filter(u=>u.purchased));
    const receipts=customers.concat(customers.slice(0,20));
    // Complementary pairs balance the ledger within each reporting cause,
    // including intersections between two independently collected reports.
    const pairs=[], singles=[];
    for (const [reason,count] of Object.entries({tag:110,duplicate:54,consent:30,route:26,currency:17,ok:763})){
      if(count%2)singles.push({reason,amount:12000,cjaReason:'ok'});
      for(let i=0;i<Math.floor(count/2);i++){
        const delta=(1+pick(100))*100;
        pairs.push([12000-delta,12000+delta].map(amount=>({reason,amount})));
      }
    }
    shuffle(pairs).forEach((pair,i)=>pair.forEach(r=>r.cjaReason=i<21?'late':i<41?'filter':'ok'));
    const orders=shuffle(pairs.flat().concat(singles)).map((r,i)=>{
      const {day,id,device,channel}=receipts[i];
      return {...r,day,person:id,device,channel,aa:r.reason==='ok'?r.amount:0,cja:r.cjaReason==='ok'?r.amount:0};
    }).sort((a,b)=>a.day-b.day).map((o,i)=>Object.freeze({...o,id:'K'+String(i+1).padStart(4,'0')}));
    return {orders:Object.freeze(orders),cohort:Object.freeze(cohort)};
  }
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formats=new Map();
  function fmt(n,d=0){
    if(!formats.has(d)) formats.set(d,new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}));
    return formats.get(d).format(n);
  }
  function bar(label,value,max,display,color='var(--accent)'){
    const pct=Math.max(0,Math.min(100,max?100*value/max:0));
    return '<div class="bar-row"><span>'+esc(label)+'</span><span class="track"><i style="width:'+pct+'%;background:'+esc(color)+'"></i></span><b>'+esc(display)+'</b></div>';
  }
  function metrics(items){
    return '<div class="metrics">'+items.map(([label,value,hint])=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+(hint!=null?'<small>'+esc(hint)+'</small>':'')+'</div>').join('')+'</div>';
  }
  const data=dataset();
  function context(slug,lang='en'){
    return {...data,slug,lang,t:(en,ja)=>lang==='ja'?ja:en,esc,fmt,rng,bar,metrics,shared,
      state:states[slug]||(states[slug]={}),go:target=>{location.hash=lang+'/'+target}};
  }
  function register(slug,m){
    if(modules[slug]||typeof m.render!=='function')throw Error('Invalid module '+slug);
    modules[slug]=m;
  }
  globalThis.Advanced={modules,register,context,dataset,reset(slug){delete states[slug]}};
})();
