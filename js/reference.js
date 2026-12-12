(() => {
  'use strict';
  // Keep the adapter keys testable against the site's actual mapping tables.
  const dimensions = [
    ['page_group','Page group','ページ区分','portfolio / lab'],
    ['event_name','Event name','イベント名','navigation_click'],
    ['section','Visible section','表示セクション','projects'],
    ['placement','Click placement','クリック位置','hero / projects / lab'],
    ['destination','Destination','遷移先','incident'],
    ['depth','Scroll depth','スクロール率','25 / 50 / 75 / 100'],
    ['measurement_version','Measurement version','計測仕様の版','2026-09-13.1'],
    ['synthetic','Test traffic','テストトラフィック','true / false'],
    ['document_id','PDF document','PDF 文書 ID','bodea-brochure'],
    ['route','Virtual route','仮想ページの経路','route-a / route-b'],
    ['environment','Environment','計測環境','production / staging / development / qa'],
    ['pdf_event','PDF interaction','PDF 操作','DOCUMENT_OPEN / PAGE_VIEW']
  ];
  const events = [
    ['page_view','Page view','ページ表示','Initial page hit','初回のページヒット'],
    ['navigation_click','Navigation click','ナビゲーション','Compare placement and destination for one click.','1回のクリックについて位置と遷移先を照合します。'],
    ['email_click','Email link','メールリンク','A mailto click cannot confirm delivery.','mailto のクリックだけでは送信を確認できません。'],
    ['linkedin_click','LinkedIn click','LinkedIn への遷移','A click records intent to visit.','リンクを押した時点で記録します。'],
    ['section_view','Section view','セクション表示','At least one second above the visibility threshold, once per section.','表示基準を1秒以上満たしたセクションごとに1回です。'],
    ['scroll_depth','Scroll milestone','スクロール到達','Each threshold fires once per page.','1ページで各しきい値につき1回です。'],
    ['outbound_click','Outbound click','外部リンク','The destination uses a host name.','遷移先にはホスト名を使います。'],
    ['pdf_download_click','PDF link click','PDF リンク','A click does not establish download completion.','クリックだけではダウンロード完了を判断できません。'],
    ['pdf_interaction','PDF interaction','PDF 操作','Compare the document ID and allowed action.','文書 ID と対象の操作を照合します。'],
    ['fallback','Other site actions','その他の操作','The adapter uses this counter for other event names. Group by eVar152.','個別の割り当てがない操作を eVar152 で分類します。'],
    ['engaged_visit','Engaged visit','エンゲージ訪問','30 visible seconds and two sections. Check visit deduplication in the suite.','表示中の30秒と2セクションの閲覧。訪問単位の重複除外は管理画面で確認します。'],
    ['measurement_error','Measurement error','計測エラー','Reserved for diagnostics. A mapping alone does not imply usage.','診断用に予約した値です。発火実績は未確認です。']
  ];
  const sdk = {
    eVar151:'lab', eVar152:'web_sdk_page_view / web_sdk_click', eVar154:'web-sdk-lab-button',
    eVar157:'2026-09-13.1', eVar158:'true', eVar161:'qa', event151:'web_sdk_page_view', event160:'web_sdk_click'
  };
  const rows = dimensions.map(([key,en,ja,value],i) => ({
    type:'eVar', id:'eVar'+(151+i), key:'ts.'+key, title:[en,ja], value,
    detail:['Design setting · Text, last allocation, hit expiration. Confirm in the suite.','設計値はテキスト型、最新の配分、ヒットで失効。実設定は管理画面で確認してください。']
  }));
  events.forEach(([key,en,ja,note,jp],i)=>rows.push({
    type:'event', id:'event'+(151+i), key, title:[en,ja], detail:[note,jp],
    value:'events = event'+(151+i)
  }));
  const samples = [
    ['prop','prop2','s.prop2','Catalog layout','カタログ表示','_experience.analytics.customDimensions.props.prop2','grid'],
    ['XDM','page-name','s.pageName','Page name','ページ名','web.webPageDetails.name','Studio / Catalog'],
    ['XDM','views','pageViews','Page views','ページ表示回数','web.webPageDetails.pageViews.value','1'],
    ['XDM','campaign','s.campaign','Tracking code','トラッキングコード','marketing.trackingCode','winter26'],
    ['XDM','order','s.purchaseID','Order ID','注文 ID','commerce.order.purchaseID','M103'],
    ['XDM','purchase','purchase','Purchase count','購入数','commerce.purchases.value','1'],
    ['XDM','line-total','s.products','Line total','明細の行合計','productListItems[0].priceTotal','4800 JPY (2 × 2400)'],
    ['XDM','checkout','s.eVar5','Checkout method','決済方法','_experience.analytics.customDimensions.eVars.eVar5','express']
  ];
  for(const [type,id,key,en,ja,path,value] of samples) rows.push({
    type,id,key,title:[en,ja],value,path:'xdm.'+path,
    detail:type==='prop'
      ? ['The mapper uses prop2 as an example. No numbered prop assignment was found in the site adapter.','変換例で使う prop2 です。このサイトの計測アダプターには prop の割り当てがありません。']
      : ['Local mapping example. The Web SDK lab sends a separate fixed Analytics data object.','ブラウザ内の変換例です。Web SDK ラボの実送信では別の固定データを使います。']
  });
  function find(type,query) {
    const words=query.normalize('NFKC').trim().toLowerCase().split(/\s+/);
    return rows.filter(row=>{
      if(type!=='all' && row.type!==type)return false;
      const haystack=[row.id,row.key,row.type,row.path,row.value,...row.title,sdk[row.id],sdk[row.id]?'web sdk':''].join(' ').toLowerCase();
      return words.every(word=>haystack.includes(word));
    });
  }
  if(typeof document==='undefined'){module.exports={rows,find,sdk};return;}
  const t=window.LabUI.text, $=id=>document.getElementById(id);
  const list=$('ref-list'), search=$('ref-query'), filters=document.querySelectorAll('.ref-filter button');
  function node(tag,text) {
    const item=document.createElement(tag);
    item.textContent=text;
    return item;
  }
  let type='all';
  function display(selected) {
    const results=find(type,search.value);
    for (const button of filters) button.setAttribute('aria-pressed',String(button.dataset.type===type));
    document.querySelector('.ref-filter').setAttribute('aria-label',t('Field type','項目の種類'));
    search.placeholder=t('eVar154, purchase, scroll…','eVar154、購入、スクロール…');
    search.setAttribute('aria-label',t('Find a field','項目を検索'));
    $('ref-count').textContent=t(results.length+' of '+rows.length+' fields',rows.length+'件中 '+results.length+'件');
    const opened=selected ? [selected] : [...list.querySelectorAll('details[open]')].map(el=>el.id);
    list.replaceChildren();
    if (!results.length) list.append(node('p',t('No matches. Clear the filters or try another term.','該当なし。絞り込みを解除するか、検索語を変更してください。')));
    for (const row of results) {
      const item=document.createElement('details'), summary=document.createElement('summary'), more=document.createElement('div');
      item.id=row.id;
      item.open=opened.includes(row.id);
      more.className='ref-more';
      const scope=row.path ? t('Preview','変換例') : sdk[row.id] ? 'Analytics + Web SDK' : 'AppMeasurement';
      summary.append(node('code',row.type==='XDM'?'XDM / '+row.id:row.id),node('strong',t(...row.title)),node('code',row.key),node('small',scope));
      more.append(node('p',t(...row.detail)));
      const pair=row.path ? row.path+' = '+row.value : row.type==='event' ? row.key+' → '+row.value : row.key+' → '+row.id+' · '+row.value;
      more.append(node('code',pair));
      if(sdk[row.id]) more.append(node('code','data.__adobe.analytics.'+(row.type==='event'?'events = '+row.id+' · ':row.id+' = ')+sdk[row.id]));
      const link=node('a',t('Link to this field','この項目へのリンク'));
      link.href='#'+row.id;
      more.append(link);
      item.append(summary,more);
      list.append(item);
    }
  }
  function selectField() {
    const id=location.hash.slice(1);
    if(!rows.some(row=>row.id===id))return;
    type='all';search.value='';display(id);
    $(id).scrollIntoView({block:'center'});
  }
  for(const btn of filters)btn.addEventListener('click',()=>{type=btn.dataset.type;display();});
  search.addEventListener('input',()=>display());
  $('ref-reset').addEventListener('click',()=>{type='all';search.value='';display();search.focus();});
  window.addEventListener('hashchange',selectField);
  document.addEventListener('lab:language',()=>display());
  display();
  selectField();
})();
