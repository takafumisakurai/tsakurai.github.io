(() => {
  'use strict';
  const checks=[
    ['C1','Consent before loading','同意前の読み込み',
      'In a fresh session with no saved choice, open each test page. Confirm no measurement SDK loads and no measurement hit leaves the browser.',
      '同意履歴のない新しいセッションで各テストページを開き、計測 SDK の読み込みと計測リクエストがともに0件か確認します。'],
    ['C2','Decline and reload','拒否と再読み込み',
      'Decline measurement. Reload, interact with the page and verify zero Analytics and Web SDK sends.',
      '計測を拒否し、再読み込みしてから操作します。Analytics と Web SDK の送信が0件か確認します。'],
    ['A1','QA routing','QA の送信先',
      'Open the home page with ?ts_qa=1&ts_debug=1 in a separate test tab. After permission, verify the Lab suite, eVar158=true and eVar161=qa. The page group remains portfolio.',
      '別のテスト用タブでホームに ?ts_qa=1&ts_debug=1 を付けて開きます。許可後、送信先が Lab、eVar158=true、eVar161=qa で、ページ区分は portfolio のままか確認します。'],
    ['A2','Initial page view','初回ページ表示',
      'For one QA home load, count exactly one event151 with eVar152=page_view and pageName=tsakurai:portfolio. Check the request outcome separately from the SDK call.',
      'QA ホームの初回表示で event151 が1件、eVar152=page_view、pageName=tsakurai:portfolio か確認します。SDK 呼び出しと通信結果を区別します。'],
    ['A3','Project link','作品リンク',
      'Click Technical Support Lab once from Projects. Look for a single event152 with eVar154=projects and eVar155=incident. A queued beacon alone leaves delivery unconfirmed.',
      '主な作品から「消えた17件の注文」を1回押し、event152 が1件、eVar154=projects、eVar155=incident か確認します。送信待ちだけなら通信結果は未確認です。'],
    ['A4','AppMeasurement report','AppMeasurement の集計',
      'In the Lab suite, match the test time and suite time zone. Compare the two previous requests to event151 and event152 by event name. Reopen the saved Workspace project and confirm.',
      'Lab 側のタイムゾーンと実施時刻を合わせ、直前2項目の件数をイベント名別に照合します。Workspace の保存済みプロジェクトを開き直し、再確認します。'],
    ['W1','Standalone Web SDK','Web SDK の単独起動',
      'Open /lab/web-sdk.html?ts_debug=1. With consent, verify the dedicated Lab datastream. Launch and AppMeasurement should stay unloaded on this page.',
      '/lab/web-sdk.html?ts_debug=1 を開き、同意後に検証専用データストリームを確認します。このページでは Launch と AppMeasurement は読み込みません。'],
    ['W2','Fixed page data','固定のページデータ',
      'Inspect data.__adobe.analytics on the initial send. Expect event151, eVar152=web_sdk_page_view, eVar158=true and eVar161=qa. Editing the local XDM preview should send nothing.',
      '初回送信の data.__adobe.analytics で event151、eVar152=web_sdk_page_view、eVar158=true、eVar161=qa を確認します。XDM のプレビュー編集では送信がないことも確かめます。'],
    ['W3','One test click','テストクリック1回',
      'Send one test click. Verify event160, eVar152=web_sdk_click and linkType=o. Record whether Edge responded. Keep report processing separate.',
      'テストを1回送信して event160、eVar152=web_sdk_click、linkType=o を確認します。Edge の応答を記録し、集計結果は別に確認します。'],
    ['W4','Web SDK report','Web SDK の集計',
      'In the Lab suite, compare web_sdk_page_view and web_sdk_click counts with the two sends in the test window. Reopen the saved report. Use Blocked if you lack access.',
      'Lab で対象時間の web_sdk_page_view と web_sdk_click を送信件数と照合し、保存したレポートを開き直します。閲覧権限がない場合は「確認不可」を選びます。'],
    ['C3','Minimize collected data','送信値の確認',
      'Inspect the test payloads. Confirm page URL and referrer omit queries and fragments. Check that form text and search terms never appear in the mapped fields.',
      'テスト通信でページ URL と参照元からクエリとフラグメントが除かれ、入力文や検索語が計測項目に含まれないことを確認します。'],
    ['C4','Withdraw consent','同意の撤回',
      'In the test session, withdraw permission. Verify new measurement hits stop on both pages, including after a reload. Close the QA tabs when finished.',
      'テスト環境で許可を撤回し、両ページで新しい計測ヒットが停止し、再読み込み後も停止が続くか確認します。終了後は QA 用タブを閉じます。']
  ].map(([id,en,ja,steps,jp])=>({id,title:[en,ja],steps:[steps,jp],scope:{C:'both',A:'analytics',W:'sdk'}[id[0]]}));
  const labels={pending:['Pending','未確認'],pass:['Pass','合格'],fail:['Fail','不合格'],blocked:['Blocked','確認不可']};
  const groups={both:['Shared','共通'],analytics:['Analytics','Analytics'],sdk:['Web SDK','Web SDK']};
  const blank=()=>checks.map(()=>({result:'pending',note:''}));
  function totals(data) {
    const counts={pending:0,pass:0,fail:0,blocked:0};
    data.forEach(entry=>counts[entry.result]++);
    return counts;
  }
  function include(item,row,scope,openOnly) {
    return (scope==='all'||item.scope==='both'||scope===item.scope) && (!openOnly||row.result!=='pass');
  }
  function csv(data,lang,stamp) {
    const line=cells=>cells.map(cell=>{
      // Treat notes as text even when opened directly by a spreadsheet.
      const text=/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(cell) ? "'"+cell : cell;
      return '"'+text.replace(/"/g,'""')+'"';
    }).join(',');
    const headers=lang ? ['出力時刻 (UTC)','ID','範囲','項目','手順','手動判定','メモ'] : ['Exported (UTC)','ID','Scope','Check','Procedure','Manual result','Notes'];
    return '\uFEFF'+[line(headers),...checks.map((item,i)=>line([
      stamp,item.id,groups[item.scope][lang],item.title[lang],item.steps[lang],labels[data[i].result][lang],data[i].note
    ]))].join('\r\n')+'\r\n';
  }
  if(typeof document==='undefined'){module.exports={checks,blank,totals,include,csv};return;}
  const $=id=>document.getElementById(id);
  const lang=()=>document.documentElement.lang==='ja'?1:0;
  const t=window.LabUI.text;
  const scopes=document.querySelectorAll('[data-qa]');
  const data=blank();
  let scope='all', openOnly=false;
  function node(tag,text) {
    const element=document.createElement(tag);
    if(text!==undefined)element.textContent=text;
    return element;
  }
  const controls=checks.map((item,i)=>{
    const article=node('article'), header=node('div'), group=node('p'), title=node('h2');
    group.className='lab-kicker';
    header.append(group,title);
    const select=node('select'), procedure=node('p'), details=node('details'), summary=node('summary'), note=node('textarea');
    for(const key of Object.keys(labels)){
      const option=node('option');
      option.value=key;select.append(option);
    }
    note.maxLength=500;note.rows=2;note.autocomplete='off';note.spellcheck=false;
    details.append(summary,note);article.append(header,select,procedure,details);
    $('qa-list').append(article);
    select.addEventListener('change',()=>{
      data[i].result=select.value;
      refresh();
      if(article.hidden){
        const next=controls.slice(i+1).find(item=>!item.article.hidden);
        (next ? next.select : $('qa-open')).focus();
      }
    });
    note.addEventListener('input',()=>{
      data[i].note=note.value;
      summary.textContent=note.value?t('Edit note','メモを編集'):t('Add note','メモを追加');
    });
    return {article,select,details,note,summary,procedure,group,title};
  });
  function refresh(){
    const counts=totals(data),done=data.length-counts.pending-counts.blocked;
    $('qa-progress').max=data.length;
    $('qa-progress').value=done;
    $('qa-total').textContent=done+' / '+data.length+t(' tested',' 件判定済み');
    $('qa-counts').replaceChildren();
    for(const [key,label] of Object.entries(labels)){
      const block=node('span',label[lang()]);
      block.dataset.result=key;
      block.append(node('b',counts[key]));
      $('qa-counts').append(block);
    }
    for(const button of scopes)button.setAttribute('aria-pressed',String(button.dataset.qa===scope));
    $('qa-open').setAttribute('aria-pressed',String(openOnly));
    let visible=0;
    controls.forEach(({article},i)=>{
      article.hidden=!include(checks[i],data[i],scope,openOnly);
      article.dataset.result=data[i].result;
      if(!article.hidden)visible++;
    });
    $('qa-empty').hidden=visible>0;
    $('qa-scope').textContent=t(visible+' shown · Both paths include shared checks. Exports include all checks.',visible+'件表示中。どちらの経路にも共通項目を含め、出力時には全項目を保存します。');
  }
  function localize() {
    const n=lang();
    controls.forEach(({select,group,title,procedure,summary,note},i)=>{
      const item=checks[i];
      group.textContent=item.id+' / '+groups[item.scope][n];
      title.textContent=item.title[n];
      procedure.textContent=item.steps[n];
      select.setAttribute('aria-label',item.title[n]+t(' result','の判定'));
      for(const option of select.options)option.textContent=labels[option.value][n];
      note.setAttribute('aria-label',item.title[n]+t(' note','のメモ'));
      note.placeholder=t('Time, observed count, next check…','確認時刻、実際の件数、次の調査項目など');
      summary.textContent=note.value?t('Edit note','メモを編集'):t('Add note','メモを追加');
    });
    refresh();
  }
  function fromHash(){
    scope=['analytics','sdk'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all';
    refresh();
  }
  for(const button of scopes)button.addEventListener('click',()=>{scope=button.dataset.qa;refresh();});
  $('qa-open').addEventListener('click',()=>{openOnly=!openOnly;refresh();});
  function ask(yes) {
    $('qa-ask').hidden=!yes;
    $('qa-clear').hidden=yes;
    $(yes?'qa-cancel':'qa-clear').focus();
  }
  $('qa-clear').addEventListener('click',()=>ask(true));
  $('qa-cancel').addEventListener('click',()=>ask(false));
  $('qa-confirm').addEventListener('click',()=>{
    data.splice(0,data.length,...blank());
    controls.forEach(({select,note,details})=>{select.value='pending';note.value='';details.open=false;});
    $('qa-report').replaceChildren();
    scope='all';openOnly=false;
    ask(false);localize();
  });
  $('qa-csv').addEventListener('click',()=>{
    const stamp=new Date().toISOString();
    const blob=new Blob([csv(data,lang(),stamp)],{type:'text/csv;charset=utf-8'});
    const link=node('a');
    link.href=URL.createObjectURL(blob);
    link.download='implementation-qa-'+stamp.slice(0,10)+'.csv';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  function report(){
    const n=lang(),out=$('qa-report');
    out.replaceChildren(node('p',t('Manual checks · ','手動検証 · ')+new Date().toISOString()+' · '+$('qa-total').textContent));
    checks.forEach((item,i)=>{
      const section=node('article'),row=data[i];
      section.append(node('h2',item.id+' / '+item.title[n]+' · '+labels[row.result][n]),node('p',item.steps[n]));
      if(row.note)section.append(node('p',t('Notes · ','メモ · ')+row.note));
      out.append(section);
    });
  }
  $('qa-print').addEventListener('click',()=>{report();window.print();});
  window.addEventListener('beforeprint',report);
  window.addEventListener('afterprint',()=>$('qa-report').replaceChildren());
  window.addEventListener('hashchange',fromHash);
  document.addEventListener('lab:language',localize);
  fromHash();
  localize();
})();
