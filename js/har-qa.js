(() => {
  'use strict';
  // This is a check of four specific test payloads, not a general Adobe schema.
  // Align changes with reference.js, measurement.js, web-sdk-lab.js and qa.js.
  const qa = {eVar158:'true',eVar161:'qa'};
  const rules = [
    {id:'A2',kind:'aa',event:'event151',fields:{eVar151:'portfolio',eVar152:'page_view',pageName:'tsakurai:portfolio',...qa}},
    {id:'A3',kind:'aa',event:'event152',fields:{eVar151:'portfolio',eVar152:'navigation_click',eVar154:'projects',eVar155:'incident',...qa}},
    {id:'W2',kind:'edge',event:'event151',fields:{eVar151:'lab',eVar152:'web_sdk_page_view',...qa}},
    {id:'W3',kind:'edge',event:'event160',fields:{eVar151:'lab',eVar152:'web_sdk_click',eVar154:'web-sdk-lab-button',linkType:'o',...qa}}
  ];
  const services = {aa:'AppMeasurement',edge:'Web SDK',target:'Target'};
  const keys = new Set(rules.flatMap(rule=>Object.keys(rule.fields)));
  // Used only during parsing. Compare one AppMeasurement hit or one Edge data
  // object at a time. Never pool fields from different events in a batch.
  function probe(kind) {
    const fields = new Map(), events = [], qualified = new Set();
    let ambiguous = false;
    function accept(name,value) {
      if (kind==='aa') {
        if (/^v\d{3}$/.test(name)) name='eVar'+name.slice(1);
        if (name==='ev') name='events';
      }
      if (name==='events') {
        if (typeof value!=='string' || events.length) { ambiguous=true;return; }
        const codes = value.split(',',513);
        for (const token of codes) {
          const code=token.split(/[:=]/,1)[0].trim();
          if (!code) ambiguous=true;
          // Values and serialization suffixes affect only that event.
          // A separate event5=3, for example, cannot change the page check.
          if (code!==token.trim()) qualified.add(code);
          events.push(code);
        }
      } else if (keys.has(name)) {
        if (fields.has(name) || typeof value!=='string') ambiguous=true;
        fields.set(name,value);
      }
    }
    function finish() {
      const hits=[];
      for (const {kind:service,id,event,fields:expected} of rules) {
        if (kind!==service) continue;
        const count=events.filter(code=>code===event).length;
        const named=fields.get('eVar152')===expected.eVar152;
        if (!count && !named) continue;
        const missing=count ? [] : [event], different=[];
        for (const [key,value] of Object.entries(expected)) {
          if (!fields.has(key) || fields.get(key)==='') missing.push(key);
          else if (fields.get(key)!==value) different.push(key);
        }
        const mixed=events.length>count || (fields.has('eVar152') && !named);
        hits.push({id,count,missing,different,uncertain:ambiguous || mixed || qualified.has(event)});
      }
      return {hits,ambiguous};
    }
    return {accept,finish};
  }

  function sample() {
    return [false,true].map(fixed=>{
      const entries=[];
      function add(rule) {
        const fields={...rule.fields,events:rule.event};
        if (!fixed && rule.id==='A3') delete fields.eVar155;
        if (!fixed && rule.id==='W2') fields.eVar161='development';
        const url='https://demo.example';
        const request=rule.kind==='aa'
          ? {method:'GET',url:url+'/b/ss/lab/1/JS-2/s1?'+new URLSearchParams(
            Object.entries(fields).map(([key,value])=>[key.replace(/^eVar/,'v'),value]))}
          : {method:'POST',url:url+'/ee/v1/interact',postData:{text:JSON.stringify({
            events:[{data:{__adobe:{analytics:fields}}}]
          })}};
        entries.push({request,time:100,response:{status:200},
          startedDateTime:new Date(1700000000000+entries.length*240).toISOString()});
      }
      for (const rule of rules) add(rule);
      if (!fixed) add(rules[3]);
      return {log:{entries}};
    });
  }

  function report(analysis,scope='auto') {
    const {rows,incomplete} = analysis;
    const servicesSeen=[], checks=[];
    for (const [kind,service] of Object.entries(services)) {
      const group=rows.filter(row=>row.kind===kind);
      const partial=group.filter(row=>row.partial || row.qa?.unread).length;
      const failed=group.filter(row=>row.code>=400).length;
      const noStatus=group.filter(row=>row.code===null).length;
      const repeats=group.filter(row=>row.repeat).length;
      servicesSeen.push({service,requests:group.length,partial,failed,noStatus,repeats});
      if (kind==='target') continue;
      const candidates=group.flatMap(row=>row.qa?.hits || []);
      if (scope==='auto' ? !candidates.length : scope!=='both' && scope!==kind) continue;
      for (const rule of rules.filter(rule=>rule.kind===kind)) {
        const hits=candidates.filter(hit=>hit.id===rule.id);
        const count=hits.reduce((n,hit)=>n+hit.count,0);
        const differences=key=>Array.from(new Set(hits.flatMap(hit=>hit[key])));
        const missing=hits.length ? differences('missing') : [rule.event];
        const different=differences('different');
        const uncertain=incomplete || partial || hits.some(hit=>hit.uncertain) ||
          (hits.length>1 && (missing.length || different.length));
        const state=uncertain ? 'review' : count>1 ? 'repeat' : missing.length ? 'missing' :
          different.length ? 'different' : 'match';
        checks.push({rule,count,missing:uncertain ? [] : missing,different,state});
      }
    }
    return {servicesSeen,checks,incomplete:!!incomplete};
  }

  // A path disappearing entirely is a finding. Use the same denominator on
  // both sides, including when one side is unreadable or contains no matches.
  function reports(captures,scope='auto') {
    const sides=['before','after'].filter(side=>captures[side]?.analysis);
    if (scope==='auto' && sides.length===2) {
      const kinds=new Set();
      for (const side of sides) {
        for (const row of captures[side].analysis.rows) {
          if (row.qa?.hits.length) kinds.add(row.kind);
        }
      }
      if (kinds.size) scope=kinds.size===2?'both':[...kinds][0];
    }
    return sides.map(side=>({side,...report(captures[side].analysis,scope)}));
  }

  // Each column originates from the fixed rules, a controlled enum, or a count.
  // No request-derived strings, file metadata, response bodies or timestamps.
  function csv(captures,scope) {
    const lines=[['Source','Side','Service','Check','Item','Count','Result','Missing','Different']];
    for (const data of reports(captures,scope)) {
      const prefix=[captures[data.side].source==='local'?'local':'sample',data.side==='before'?'A':'B'];
      for (const {service,...counts} of data.servicesSeen) {
        for (const [metric,count] of Object.entries(counts)) {
          lines.push([...prefix,service,'transport',metric,count,data.incomplete?'partial':'','','']);
        }
      }
      for (const {rule,count,state,missing,different} of data.checks) {
        lines.push([...prefix,services[rule.kind],rule.id,rule.event,count,state,missing.join(' '),different.join(' ')]);
      }
    }
    return '\uFEFF'+lines.map(row=>row.join(',')).join('\r\n')+'\r\n';
  }
  if (typeof module!=='undefined' && module.exports) {
    module.exports={probe,report,reports,sample,csv,rules};
    return;
  }
  const get=id=>document.getElementById('har-'+id);
  const t=(en,ja)=>window.LabUI.text(en,ja);
  const labels={
    match:['Fields match','項目一致'],missing:['Missing','未検出'],different:['Value differs','値の相違'],
    repeat:['Possible repeat','重複候補'],review:['Inconclusive','判定保留']
  };
  const node=(tag,value)=>{
    const el=document.createElement(tag);
    if (value!==undefined) el.textContent=value;
    return el;
  };
  const box=document.getElementById('spec');
  window.addEventListener('hashchange',()=>{
    if (location.hash==='#spec') box.open=true;
  });
  // Leaving this page clears the local captures. Open reference material
  // separately, without putting any result or file information in the URL.
  function related(link,path) {
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.href=path+'?lang='+t('en','ja');
    link.setAttribute('aria-description',t('Opens in a new tab','新しいタブで開く'));
  }
  const selector=get('scope'), button=get('export');
  let current, lastA, lastB;
  function render(captures) {
    current=captures;
    related(get('reference'),'/reference.html');
    related(get('trouble'),'/lab/troubleshoot.html');
    related(get('checklist'),'/lab/qa.html');
    const list=get('spec'), totals=[];
    const picked=selector.value || 'auto';
    list.replaceChildren();
    let recognized=false;
    for (const {side,checks,servicesSeen,incomplete} of reports(captures,picked)) {
      const capture=captures[side];
      const panel=node('section'), phase=side==='before'?'A':'B';
      const source=capture.source==='local'?t('Local HAR','ローカルHAR'):t('Sample','サンプル');
      const title=side==='before'?t('Before','修正前'):t('After','修正後');
      panel.append(node('h3',phase+' · '+title+' · '+source));
      const matched=checks.filter(item=>item.state==='match').length;
      if (checks.length) {
        recognized=true;
        totals.push(phase+' · '+matched+' / '+checks.length+t(' matched',' 項目一致'));
      } else {
        panel.append(node('p',t('The analyzer found no QA events for this site. Choose a test path above to see which events are missing.',
          'このサイトの検証用イベントが見つかりませんでした。上で検証対象を選ぶと、どのイベントが不足しているか確認できます。')));
      }
      for (const {rule,count,state,missing,different} of checks) {
        const row=node('div');
        row.dataset.state=state;
        const link=node('a',rule.id+' · '+rule.event);
        related(link,'/lab/qa.html');
        link.href+=rule.kind==='aa'?'#analytics':'#sdk';
        link.setAttribute('aria-label',link.textContent+' · '+services[rule.kind]+' · '+t('Open checklist','チェックリストを開く'));
        row.append(link,node('span',count+t(' found','件')),node('strong',t(...labels[state])));
        if (missing.length) row.append(node('small',t('Not seen · ','未検出 · ')+missing.join(', ')));
        if (different.length) row.append(node('small',t('Check value · ','値を確認 · ')+different.join(', ')));
        panel.append(row);
      }
      const sum=key=>servicesSeen.reduce((n,item)=>n+item[key],0);
      panel.append(node('p',t(sum('requests')+' requests · '+sum('failed')+' HTTP errors · '+sum('noStatus')+' without status',
        '対象通信 '+sum('requests')+'件 · HTTPエラー '+sum('failed')+'件 · 応答不明 '+sum('noStatus')+'件')));
      if (incomplete || sum('partial')) panel.append(node('p',t('Some entries could not be read completely.','一部読み取れない通信があります。')));
      list.append(panel);
    }
    button.disabled=!captures.before.data && !captures.after.data;
    get('spec-status').textContent=totals.join('　') || (button.disabled?t('Add a capture','HARを選択'):t('Choose a test path','検証対象を選択'));
    if (lastA!==captures.before.analysis || lastB!==captures.after.analysis) {
      lastA=captures.before.analysis;
      lastB=captures.after.analysis;
      if (recognized || captures.before.source==='local' || captures.after.source==='local') box.open=true;
    }
  }
  selector.addEventListener('change',()=>render(current));
  button.addEventListener('click',()=>{
    if (button.disabled) return;
    const blob=new Blob([csv(current,selector.value || 'auto')],{type:'text/csv;charset=utf-8'});
    const link=node('a');
    link.href=URL.createObjectURL(blob);
    link.download='har-summary.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  window.HarQA=Object.freeze({probe,sample,render});
})();
