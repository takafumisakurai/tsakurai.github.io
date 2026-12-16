(() => {
  'use strict';
  // Only catalog IDs and aggregate counts make it out of the CSV parser.
  const placements = {
    hero:['Main button','ページ上部のボタン'], projects:['Project cards','作品一覧'], lab:['Lab list','ラボ一覧'],
    search:['Site search','サイト内検索'], header:['Header','ヘッダー'], insights:['Insights','検証ノート'],
    content:['Page content','本文']
  };
  const titles = {
    advanced:'Advanced Lab', incident:'Technical Support Lab', har:'Network Request Analyzer', assistant:'AI Support Assistant',
    challenges:'Debugging Challenge', analyzer:'AI Log Analyzer', 'analyzer-from-trace':'AI Log Analyzer / Trace',
    classifier:'Trace Classifier', inspector:'Event Inspector', studio:'Signal Studio', 'feed-validator':'Target Feed Validator',
    'case-study':'Interactive Case Study', reconcile:'Data Reconciliation', 'har-diff':'HAR Diff Analyzer',
    evaluator:'AI Answer Evaluator', tags:'Adobe Tags Simulator', migration:'Web SDK Migration Lab',
    'data-view':'CJA Data View Simulator', flow:'Data Flow Visualizer', evar:'Analytics Simulator',
    classification:'Classification Simulator', attribution:'Attribution Playground', profile:'AEP Profile Simulator',
    compare:'Analytics vs CJA', xdm:'XDM Mapper', identity:'Identity Playground', segments:'Segment Visualizer',
    'web-sdk':'Web SDK', analytics:'Adobe Analytics', target:'Adobe Target', pdf:'PDF Embed', scroll:'Scroll Tracking',
    links:'Link Tracking', consent:'Cookie & Consent', commerce:'E-commerce Sandbox', media:'Media Analytics Lab',
    shop:'Sample Shop', start:'Guided tours', cases:'Engineering Case Studies', architecture:'How This Site Works',
    health:'Measurement Health', traffic:'Portfolio clicks', reference:'Solution Design Reference', glossary:'Analytics Glossary',
    qa:'Implementation QA Checklist', troubleshoot:'Troubleshooting', changelog:'Changelog', ja:'日本語ガイド',
    projects:'Projects', lab:'Analytics Lab', insights:'Insights', about:'Contact', top:'Home', home:'Home',
    browser:'Browser information', time:'Time and clicks', transitions:'Page transitions',
    content:'Skip to content', sitemap:'Site map', privacy:'Privacy & measurement'
  };
  const sampleCSV = [
    'eVar154,eVar155,event152',
    'hero,incident,72','projects,incident,36','search,incident,12',
    'projects,har,42','search,har,30','projects,assistant,24','search,assistant,16',
    'header,start,33','lab,reconcile,21','search,reconcile,7','lab,identity,17',
    'insights,cases,11','projects,classifier,6'
  ].join('\r\n');
  const limit = 1024 * 1024;
  const errors = {
    header:['Use three columns named eVar154, eVar155 and event152.', '見出しを eVar154、eVar155、event152 の3列にしてください。'],
    row:['Use three comma-separated fields per row.', '各行にカンマ区切りで3項目を指定してください。'],
    placement:['Unknown link location. Check the eVar154 list.', 'リンクの位置を識別できません。eVar154の固定IDを確認してください。'],
    destination:['Unknown destination. Check the eVar155 list.', 'リンク先を識別できません。eVar155の固定IDを確認してください。'],
    count:['Use a nonnegative integer for event152.', 'event152には0以上の整数を指定してください。'],
    overflow:['The total is too large to calculate accurately.', '合計が大きすぎるため、正確に集計できません。'],
    duplicate:['Use one row for each combination of link location and destination.', 'リンクの位置とリンク先が同じ行は1行にまとめてください。'],
    empty:['Include at least one data row.', 'データを1行以上指定してください。'],
    large:['Choose a file no larger than 1 MiB.', '1 MiB以下のファイルを指定してください。'],
    read:['Could not read the file. Choose a UTF-8 CSV.', 'ファイルを読み込めません。UTF-8のCSVを指定してください。']
  };
  // A single-line field may contain a thousands separator when quoted.
  // Values cannot contain arbitrary text, embedded quotes or line breaks.
  function fields(line) {
    const result = [];
    if (line.length > 256) return null;
    const cell = /(?:[ \t]*"([^"]*)"[ \t]*|([^",]*))(,|$)/y;
    while (result.length < 3) {
      const part = cell.exec(line);
      if (!part) return null;
      result.push((part[1] ?? part[2]).trim());
      if (!part[3]) return result.length === 3 ? result : null;
    }
    return null;
  }
  function parse(text) {
    if (text.length > limit) return {error:'large'};
    const lines = text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
    const rows = [], seen = new Set();
    let columns, sum = 0;
    const aliases = {placement:'evar154', destination:'evar155', clicks:'event152'};
    for (let i = 0; i < lines.length; i++) {
      const line = i + 1;
      if (!lines[i].trim()) continue;
      const cells = fields(lines[i]);
      if (!columns) {
        const names = (cells || []).map(v=>v.toLowerCase()).map(v=>Object.hasOwn(aliases,v) ? aliases[v] : v);
        columns = ['evar154','evar155','event152'].map(v=>names.indexOf(v));
        if (columns.includes(-1)) return {error:'header', line};
        continue;
      }
      if (!cells) return {error:'row', line};
      const [placement, destination, raw] = columns.map(j=>cells[j]);
      if (!Object.hasOwn(placements, placement)) return {error:'placement', line};
      if (!Object.hasOwn(titles, destination)) return {error:'destination', line};
      if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) return {error:'count', line};
      const clicks = Number(raw.replace(/,/g,''));
      sum += clicks;
      if (!Number.isSafeInteger(sum)) return {error:'overflow', line};
      const key = placement + '/' + destination;
      if (seen.has(key)) return {error:'duplicate', line};
      seen.add(key);
      rows.push({placement,destination,clicks});
    }
    return rows.length ? {rows} : {error:'empty'};
  }
  function rank(rows,key) {
    const totals = new Map();
    for (const row of rows) totals.set(row[key],(totals.get(row[key]) || 0) + row.clicks);
    return Array.from(totals,([id,count])=>({id,count})).sort((a,b)=>b.count-a.count || a.id.localeCompare(b.id));
  }
  function report(rows,source='',selected='') {
    const scope = source ? rows.filter(row=>row.placement===source) : rows;
    const ranked = rank(scope,'destination');
    const current = ranked.find(r=>r.id===selected) || ranked[0];
    const breakdown = rank(rows.filter(row=>row.destination===current?.id),'placement');
    const sum = list=>list.reduce((n,item)=>n+item.count,0);
    return {ranked,current,breakdown,total:sum(ranked),all:sum(breakdown)};
  }
  if (typeof document === 'undefined') {
    module.exports = {parse, report, sampleCSV, placements, titles};
    return;
  }
  const $ = id=>document.getElementById('tr-'+id);
  const t = window.LabUI.text;
  const jaTitles = {
    incident:'消えた17件の注文', evaluator:'AI 回答の評価', reconcile:'注文 ID の突合', 'har-diff':'HAR 差分解析',
    cases:'技術課題と解決事例', architecture:'このサイトの仕組み', start:'体験コース', projects:'主な作品', lab:'計測ラボ',
    media:'メディア計測ラボ', shop:'模擬ショップ', health:'計測の検証状況', traffic:'ホームのクリック分析', reference:'計測設計リファレンス', glossary:'分析用語辞典',
    qa:'実装チェックリスト', troubleshoot:'トラブルシューティング', changelog:'更新履歴', insights:'検証ノート',
    top:'ホーム', home:'ホーム', about:'連絡先', content:'本文へ', sitemap:'サイトマップ', privacy:'プライバシー・計測設定'
  };
  const title = id=>t(titles[id],jaTitles[id] || titles[id]);
  const number = n=>n.toLocaleString('en-US');
  const pct = (n,total)=>total ? (n/total).toLocaleString('en-US',{style:'percent',maximumFractionDigits:1}) : '—';
  const colors = ['var(--accent)','#318782','#cd8031','#6c81c5','#bf658b','#78a34f','#956f4b'];
  function element(tag,content,cls) {
    const el=document.createElement(tag);
    if(content!==undefined) el.textContent=content;
    if(cls) el.className=cls;
    return el;
  }
  let rows=parse(sampleCSV).rows, imported=false, issue=null, request=0;
  let source='', selected='';
  function feedback() {
    $('origin').textContent=imported
      ? t('Local CSV · '+rows.length+(rows.length===1?' row':' rows'),'読み込んだCSV · '+rows.length+'行')
      : t('Synthetic sample · No live data','サンプルデータ（架空のクリック数）');
    $('reset').hidden=!imported;
    $('error').textContent=issue ?
      t('Import failed. ', '読み込み失敗 · ')+
      (issue.line ? t('Row '+issue.line+' · ',issue.line+'行目 · ') : '')+
      t(...errors[issue.error])+t(' The chart is unchanged.','グラフは読み込み前の状態です。') : '';
  }
  function showDetail({current,breakdown,all}) {
    selected=current.id;
    $('name').textContent=title(current.id);
    $('count').textContent=number(all);
    $('count').classList.toggle('long',number(all).length>6);
    $('breakdown').replaceChildren();
    let start=0;
    const arcs=[];
    breakdown.forEach(({id,count},i)=>{
      const part=element('li');
      const dot=element('i');
      dot.style.background=colors[i];
      const stop=all ? start+count/all*100 : 0;
      arcs.push(colors[i]+' '+start+'% '+stop+'%');
      start=stop;
      if(id===source)part.className='selected';
      part.append(dot,element('span',t(...placements[id])),element('strong',number(count)),element('small',pct(count,all)));
      $('breakdown').append(part);
    });
    $('ring').style.background=all ? 'conic-gradient('+arcs.join(',')+')' : 'var(--wash)';
    const key='eVar155 = '+current.id;
    $('caption').textContent=key+' · '+(all ?
      t('Each percentage is the share of all clicks to this destination that came from that link location.','このリンク先への全クリックのうち、各位置からのクリックが占める割合です。') :
      t('No clicks for this destination.','このリンク先へのクリックはありません。'));
  }
  function render() {
    feedback();
    const choices=rank(rows,'placement');
    $('source').replaceChildren(new Option(t('All locations','すべての位置'),''));
    for(const {id} of choices) $('source').append(new Option(t(...placements[id]),id));
    $('source').value=source;
    const data=report(rows,source,selected);
    const n=number(data.total), size=data.ranked.length;
    $('summary').textContent=t(n+(data.total===1?' click · ':' clicks · ')+size+(size===1?' destination':' destinations'),'リンク先 '+size+'件 · 合計 '+n+'クリック');
    showDetail(data);
    $('list').replaceChildren();
    data.ranked.forEach(({id,count},i)=>{
      const button=element('button');
      button.type='button';
      button.dataset.id=id;
      button.setAttribute('aria-pressed',String(id===selected));
      button.setAttribute('aria-controls','tr-detail');
      const track=element('span',undefined,'tr-track'),fill=element('i');
      fill.style.width=(data.total ? 100*count/data.total : 0)+'%';
      track.append(fill);
      button.append(element('span',String(i+1).padStart(2,'0'),'tr-rank'),element('span',title(id),'tr-title'),
        element('strong',number(count)),track);
      button.addEventListener('click',()=>{
        if (id===selected) return;
        for (const row of $('list').children) row.setAttribute('aria-pressed',String(row===button));
        showDetail(report(rows,source,id));
      });
      $('list').append(button);
    });
  }
  function replaceData(newRows,fromFile) {
    rows=newRows;
    imported=fromFile;
    source=selected='';
    issue=null;
    render();
  }
  $('placements').textContent=Object.keys(placements).join(', ');
  $('destinations').textContent=Object.keys(titles).sort().join(', ');
  $('source').addEventListener('change',()=>{
    source=$('source').value;
    selected='';
    render();
  });
  $('reset').addEventListener('click',()=>{
    request++;
    replaceData(parse(sampleCSV).rows,false);
    $('open').focus();
  });
  $('open').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',async ()=>{
    const file=$('file').files[0];
    $('file').value='';
    if(!file) return;
    const token=++request;
    let result;
    try {
      result=file.size>limit ? {error:'large'} : parse(await file.text());
    } catch (_) { result={error:'read'}; }
    if(token!==request)return;
    if(result.error) {
      issue=result;
      feedback();
    } else replaceData(result.rows,true);
  });
  $('download').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob(['\uFEFF',sampleCSV],{type:'text/csv;charset=utf-8'}));
    const link=element('a');
    link.href=url;
    link.download='sample-portfolio-clicks.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  });
  window.addEventListener('pagehide',()=>{
    request++;
    if (imported || issue) replaceData(parse(sampleCSV).rows,false);
  });
  document.addEventListener('lab:language',render);
  render();
})();
