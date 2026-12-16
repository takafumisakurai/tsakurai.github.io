(() => {
  'use strict';
  // Keep the adapter keys testable against the site's actual mapping tables.
  const dimensions = [
    ['page_group','Page group','ページ区分','portfolio / lab'],
    ['event_name','Event name','イベント名','navigation_click'],
    ['section','Visible section','表示セクション','projects'],
    ['placement','Click location','クリック位置','hero / projects / lab'],
    ['destination','Destination','遷移先','incident'],
    ['depth','Scroll depth','スクロール率','25 / 50 / 75 / 100'],
    ['measurement_version','Measurement version','計測仕様のバージョン','2026-09-13.1'],
    ['synthetic','Test traffic','テストトラフィック','true / false'],
    ['document_id','PDF document','PDF 文書 ID','bodea-brochure'],
    ['route','Virtual route','仮想ページの経路','route-a / route-b'],
    ['environment','Environment','計測環境','production / staging / development / qa'],
    ['pdf_event','PDF interaction','PDF 操作','DOCUMENT_OPEN / PAGE_VIEW']
  ];
  const events = [
    ['page_view','Page view','ページ表示','Records the initial page view.','最初のページ表示を記録します。'],
    ['navigation_click','Navigation click','ナビゲーションのクリック','Compare placement and destination for one click.','1回のクリックについて位置と遷移先を照合します。'],
    ['email_click','Email link','メールリンク','Clicking a mailto link does not confirm that an email was sent or delivered.','メールリンクのクリックだけでは、メールを送信したか、相手に届いたかはわかりません。'],
    ['linkedin_click','LinkedIn click','LinkedInリンクのクリック','This event records when someone clicks the link. It cannot confirm that the destination loaded.','リンクをクリックした時点で記録します。移動先のページが開いたかどうかはわかりません。'],
    ['section_view','Section view','セクション表示','Count each section once when it meets the visibility threshold for at least one second.','表示条件を1秒以上満たしたセクションを、それぞれ1回だけ記録します。'],
    ['scroll_depth','Scroll milestone','スクロール到達','Each scroll threshold triggers one event per page.','ページごとに、各しきい値に達したときに1回だけ記録します。'],
    ['outbound_click','Outbound click','外部リンク','The event records the destination hostname.','遷移先にはホスト名を使います。'],
    ['pdf_download_click','PDF link click','PDF リンク','A click alone cannot confirm that the download finished.','クリックだけではダウンロード完了を判断できません。'],
    ['pdf_interaction','PDF interaction','PDF 操作','Check the document ID and the tracked action.','文書 ID と対象の操作を照合します。'],
    ['fallback','Other site actions','その他の操作','This counter groups events that have no dedicated counter. Break them down by event name using eVar152.','専用のカウンターがないイベントをまとめて記録します。eVar152でイベント名ごとの内訳を確認できます。'],
    ['engaged_visit','Engaged visit','エンゲージ訪問','The page must be visible for at least 30 seconds and the visitor must view at least two sections. Check how the report suite handles repeat events within a visit.','ページの表示時間が合計30秒以上で、2つ以上のセクションを閲覧した場合に記録します。訪問単位で重複を除外する設定は管理画面で確認してください。'],
    ['measurement_error','Measurement error','計測エラー','Reserved for diagnostics. The mapping alone cannot tell you whether the event has fired.','診断用に予約したイベントです。実際に発生したかどうかは未確認です。']
  ];
  const sdk = {
    eVar151:'lab', eVar152:'web_sdk_page_view / web_sdk_click', eVar154:'web-sdk-lab-button',
    eVar157:'2026-09-13.1', eVar158:'true', eVar161:'qa', event151:'web_sdk_page_view', event160:'web_sdk_click'
  };
  const rows = dimensions.map(([key,en,ja,value],i) => ({
    type:'eVar', id:'eVar'+(151+i), key:'ts.'+key, title:[en,ja], value,
    detail:['The design calls for a text eVar that credits the most recent value and expires after each hit. Check the actual settings in the report suite.','設計上はテキスト型で、配分は「最新」、有効期限は「ヒット」です。実際の設定はレポートスイートの管理画面で確認してください。']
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
    ['XDM','line-total','s.products','Line total','明細ごとの合計金額','productListItems[0].priceTotal','4800 JPY (2 × 2400)'],
    ['XDM','checkout','s.eVar5','Checkout method','購入手続きの種類','_experience.analytics.customDimensions.eVars.eVar5','express']
  ];
  for(const [type,id,key,en,ja,path,value] of samples) rows.push({
    type,id,key,title:[en,ja],value,path:'xdm.'+path,
    detail:type==='prop'
      ? ['The mapper uses prop2 as an example. The site’s measurement adapter does not assign values to numbered props.','変換例で使う prop2 です。このサイトの計測アダプターには prop の割り当てがありません。']
      : ['This mapping is a local example. The Web SDK lab sends a separate Analytics data object with predefined values.','ブラウザ内の変換例です。Web SDKラボで実際に送信するのは、別途用意した固定のデータです。']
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
    if (!results.length) list.append(node('p',t('No matches. Clear the filters or try another term.','該当する項目がありません。絞り込みを解除するか、別の語句で検索してください。')));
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
