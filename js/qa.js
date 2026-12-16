(() => {
  'use strict';
  // The seven-column CSV contains the original localized copy. Preserve each
  // released wording here and append changes below so old reports still load.
  const original=[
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
  const revisions=[{
    C1:{steps:[
      'With no saved consent, open /?ts_qa=1&ts_debug=1 and /lab/web-sdk.html?ts_debug=1 in separate test tabs. Verify both pages load no measurement SDK and send no measurement hits.',
      '同意履歴のない環境で /?ts_qa=1&ts_debug=1 と /lab/web-sdk.html?ts_debug=1 を別々のタブで開きます。両方で計測 SDK の読み込みと計測リクエストが0件か確認します。']},
    C2:{steps:[
      'Decline measurement, reload both pages and interact with them. Check for zero Analytics and Web SDK sends. Close both test tabs before A1.',
      '計測を拒否し、両ページを再読み込みして操作します。Analytics と Web SDK の送信が0件か確認し、A1 の前に両方のテスト用タブを閉じます。']},
    A1:{steps:[
      'In a fresh session with no saved choice, open /?ts_qa=1&ts_debug=1&lang=en directly. Allow measurement and verify the Lab suite, eVar151=portfolio, eVar158=true and eVar161=qa.',
      '同意履歴のない環境で /?ts_qa=1&ts_debug=1&lang=ja を直接開きます。計測を許可し、送信先が Lab で、eVar151=portfolio、eVar158=true、eVar161=qa か確認します。']},
    A3:{steps:[
      'Under “Selected projects”, hold ⌘ on Mac or Ctrl on Windows and click “Technical Support Lab” once. Keep the QA home tab open for C4. Verify one event152 with eVar152=navigation_click, eVar154=projects and eVar155=incident. Check delivery separately.',
      '「主な作品」の「Technical Support Lab」を、Mac は ⌘、Windows は Ctrl を押しながら1回クリックします。C4 まで QA ホームのタブを残します。event152 が1件で、eVar152=navigation_click、eVar154=projects、eVar155=incident か確認し、通信結果も確認します。']},
    W1:{steps:[
      'Open /lab/web-sdk.html?ts_debug=1&lang=en in a separate tab. With consent, verify the Lab datastream. Launch and AppMeasurement should stay unloaded.',
      '別タブで /lab/web-sdk.html?ts_debug=1&lang=ja を開き、同意後に検証用データストリームを確認します。Launch と AppMeasurement が読み込まれていないことも確認します。']},
    W3:{steps:[
      'Select “Send test click” once. Verify event160, eVar152=web_sdk_click, eVar154=web-sdk-lab-button and linkType=o. Record the Edge response separately from reporting.',
      '「テストクリックを送信」を1回押し、event160、eVar152=web_sdk_click、eVar154=web-sdk-lab-button、linkType=o を確認します。Edge の応答と集計結果を分けて記録します。']},
    C3:{steps:[
      'Check that a direct visit has an empty or absent referrer. Page URLs and referrers should omit queries and fragments. Confirm no form text or search terms appear in mapped fields.',
      '直接訪問時に参照元が空か省略されていることを確認します。ページ URL と参照元にクエリやフラグメントがなく、計測項目に入力文や検索語がないか確認します。']},
    C4:{steps:[
      'Select “Decline or withdraw consent” on the Web SDK page. Check that new measurement hits stop on both the QA home and Web SDK tabs, including after reloading. Close the test tabs.',
      'Web SDK ページの「計測を拒否・同意を撤回」を押します。QA ホームと Web SDK の両タブで新しい計測ヒットが止まり、再読み込み後も停止が続くか確認し、テスト用タブを閉じます。']}
  }];
  const editions=[original];
  for(const changes of revisions){
    editions.push(editions.at(-1).map(item=>({...item,...changes[item.id]})));
  }
  const checks=editions.at(-1);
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
  const headers=[
    ['Exported (UTC)','ID','Scope','Check','Procedure','Manual result','Notes'],
    ['出力時刻 (UTC)','ID','範囲','項目','手順','手動判定','メモ']
  ];
  // Double an intentional apostrophe before a formula-like note so the next
  // import can distinguish it from the single spreadsheet safety prefix.
  const protect=/^'*[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u;
  const maxBytes=64*1024, maxNote=500;
  // Pasted terminal controls must not make an exported review unreadable.
  const noteText=value=>value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ');
  function csv(data,lang,stamp,edition=checks) {
    const line=cells=>cells.map(cell=>{
      const text=protect.test(cell) ? "'"+cell : cell;
      return '"'+text.replace(/"/g,'""')+'"';
    }).join(',');
    return '\uFEFF'+[line(headers[lang]),...edition.map((item,i)=>line([
      stamp,item.id,groups[item.scope][lang],item.title[lang],item.steps[lang],labels[data[i].result][lang],noteText(data[i].note)
    ]))].join('\r\n')+'\r\n';
  }
  // Accept only a complete export of this checklist. Never take instructions,
  // titles or field names from an imported file to render in the page.
  function parseCSV(input) {
    if(input.length>maxBytes)return {error:'size'};
    const text=input.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
    if(!text.trim())return {error:'empty'};
    const invalid={error:'invalid'};
    const cell=/"((?:[^"]|"")*)"(,|\n|$)/y;
    const rows=[];
    let row=[];
    while(cell.lastIndex<text.length){
      const match=cell.exec(text);
      if(!match || row.length===7 || rows.length>checks.length)return invalid;
      row.push(match[1].replace(/""/g,'"'));
      if(match[2]!==','){
        if(row.length!==7)return invalid;
        rows.push(row);row=[];
      }
    }
    if(row.length || rows.length!==checks.length+1)return invalid;
    const header=rows.shift();
    const n=headers.findIndex(names=>names.every((name,i)=>name===header[i]));
    if(n<0)return invalid;
    const stamp=rows[0][0], when=new Date(stamp);
    if(!Number.isFinite(when.getTime()) || when.toISOString()!==stamp.replace(/(:\d\d)Z$/,'$1.000Z'))return invalid;
    const data=[];
    let matching=editions;
    for(const [time,id,group,title,steps,label,raw] of rows){
      const index=checks.findIndex(item=>item.id===id);
      const item=checks[index];
      if(time!==stamp || !item || data[index] || group!==groups[item.scope][n])return invalid;
      // Require one published edition across the entire file. Accept reordered
      // rows without mixing an old instruction with a new one.
      matching=matching.filter(list=>list[index].title[n]===title && list[index].steps[n]===steps);
      if(!matching.length)return invalid;
      const result=Object.keys(labels).find(key=>labels[key][n]===label);
      if(!result || (protect.test(raw) && !raw.startsWith("'")))return invalid;
      const note=protect.test(raw) ? raw.slice(1) : raw;
      if(note.length>maxNote || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(note))return invalid;
      data[index]={result,note};
    }
    return {stamp,data};
  }
  async function readCSV(file) {
    if(!/\.csv$/i.test(file.name))return {error:'type'};
    if(file.size>maxBytes)return {error:'size'};
    try {
      const bytes=await file.arrayBuffer();
      return parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    } catch (_) { return {error:'read'}; }
  }
  if(typeof document==='undefined'){module.exports={checks,editions,blank,totals,include,csv,parseCSV,readCSV};return;}
  const $=id=>document.getElementById(id);
  const lang=()=>document.documentElement.lang==='ja'?1:0;
  const t=window.LabUI.text;
  const scopes=document.querySelectorAll('[data-qa]');
  const data=blank();
  let scope='all', openOnly=false, baseline=null, replacement=null, request=0, message='';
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
    note.maxLength=maxNote;note.rows=2;note.autocomplete='off';note.spellcheck=false;
    const change=node('p');
    change.className='qa-change';
    details.append(summary,note);article.append(header,select,change,procedure,details);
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
      const clean=noteText(note.value);
      if(note.value!==clean)note.value=clean;
      data[i].note=clean;
      summary.textContent=note.value?t('Edit note','メモを編集'):t('Add note','メモを追加');
    });
    return {article,select,details,note,summary,procedure,group,title,change};
  });
  const reports=['A4','W4'].map(id=>{
    const index=checks.findIndex(item=>item.id===id), button=$('qa-jump-'+id);
    button.addEventListener('click',()=>{
      if(controls[index].article.hidden){scope='all';refresh();}
      const {article,select,details,note}=controls[index];
      if(note.value)details.open=true;
      select.focus({preventScroll:true});
      article.scrollIntoView({block:'center'});
    });
    return {index,button};
  });
  function comparison(counts) {
    $('qa-comparison').hidden=!baseline;
    if(!baseline){
      $('qa-baseline').textContent=$('qa-delta').textContent='';
      return;
    }
    const prior=totals(baseline.data);
    const timestamp=baseline.stamp.slice(0,16).replace('T',' ')+' UTC';
    $('qa-baseline').textContent=t('Saved '+timestamp+' → Now',timestamp+' 保存分 → 現在');
    $('qa-delta').textContent=['pass','fail','pending','blocked'].map(key=>
      labels[key][lang()]+' '+prior[key]+' → '+counts[key]
    ).join('  ·  ');
    for(const {index,button} of reports)button.hidden=data[index].result==='pass';
    $('qa-resume').hidden=reports.every(({button})=>button.hidden);
  }
  function refresh(){
    const counts=totals(data),done=data.length-counts.pending-counts.blocked;
    comparison(counts);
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
    controls.forEach(({article,change},i)=>{
      article.hidden=!include(checks[i],data[i],scope,openOnly);
      article.dataset.result=data[i].result;
      const previous=baseline?.data[i].result;
      change.hidden=!previous || previous===data[i].result;
      change.textContent=change.hidden ? '' : t('Saved result · ','保存時の判定 · ')+labels[previous][lang()];
      if(!article.hidden)visible++;
    });
    $('qa-empty').hidden=visible>0;
    $('qa-scope').textContent=t(visible+' shown · Both paths include shared checks. Exports include all checks.',visible+'件表示中。どちらの経路にも共通項目を含め、出力時には全項目を保存します。');
  }
  const messages={
    loading:['Reading CSV…','CSV を読み込んでいます。'],
    empty:['The file is empty. Choose a saved QA checklist.','空のファイルです。保存したチェックリストを選んでください。'],
    size:['Choose a CSV no larger than 64 KiB.','64 KiB 以内の CSV を選んでください。'],
    type:['Choose a .csv file.','拡張子が .csv のファイルを選んでください。'],
    read:['Could not read the file. Choose a UTF-8 CSV.','読み込めませんでした。UTF-8 の CSV を選んでください。'],
    invalid:['Choose an unedited CSV exported from this page with all 12 checks. Your current entries are unchanged.','このページで保存した全12項目を含む CSV を、編集せずに読み込んでください。現在の記録は変更していません。'],
    restored:['Restored results and notes for all 12 checks. The checklist shows the latest instructions.','ID ごとに全12項目の判定とメモを復元しました。手順は最新版を表示しています。'],
    cancelled:['Kept your current entries.','現在の記録をそのまま残しました。']
  };
  function notify(key){
    message=key;
    $('qa-message').dataset.result=['empty','size','type','read','invalid'].includes(key)?'fail':'';
    $('qa-message').textContent=key ? messages[key][lang()] : '';
  }
  function localize() {
    const n=lang();
    notify(message);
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
  function stage(imported){
    replacement=imported;
    $('qa-replacing').hidden=!replacement;
  }
  function restore(imported){
    // Keep the original snapshot separate so edits don't change the comparison.
    baseline=imported;
    stage(null);
    data.splice(0,data.length,...(imported ? imported.data.map(row=>({...row})) : blank()));
    controls.forEach(({select,note,details},i)=>{
      select.value=data[i].result;note.value=data[i].note;details.open=false;
    });
    $('qa-report').replaceChildren();
    scope='all';
    const passed=totals(data).pass;
    openOnly=passed>0 && passed<data.length;
    notify(imported ? 'restored' : '');
    localize();
  }
  const fileInput=$('qa-file');
  $('qa-import').addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files[0];
    fileInput.value='';
    if(!file)return;
    const ticket=++request;
    stage(null);
    $('qa-ask').hidden=true;
    $('qa-clear').hidden=false;
    notify('loading');
    const imported=await readCSV(file);
    if(ticket!==request)return;
    if(imported.error){notify(imported.error);return;}
    if(baseline || data.some(row=>row.result!=='pending' || row.note)){
      stage(imported);
      notify('');
      $('qa-keep').focus();
    }else restore(imported);
  });
  $('qa-replace').addEventListener('click',()=>{
    if(replacement)restore(replacement);
    $('qa-import').focus();
  });
  $('qa-keep').addEventListener('click',()=>{
    stage(null);notify('cancelled');$('qa-import').focus();
  });
  function ask(yes) {
    if(yes){request++;stage(null);notify('');}
    $('qa-ask').hidden=!yes;
    $('qa-clear').hidden=yes;
    $(yes?'qa-cancel':'qa-clear').focus();
  }
  $('qa-clear').addEventListener('click',()=>ask(true));
  $('qa-cancel').addEventListener('click',()=>ask(false));
  $('qa-confirm').addEventListener('click',()=>{
    restore(null);
    ask(false);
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
    if(baseline)out.append(node('p',$('qa-baseline').textContent),node('p',$('qa-delta').textContent));
    checks.forEach((item,i)=>{
      const section=node('article'),row=data[i];
      section.append(node('h2',item.id+' / '+item.title[n]+' · '+labels[row.result][n]),node('p',item.steps[n]));
      if(!controls[i].change.hidden)section.append(node('p',controls[i].change.textContent));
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
