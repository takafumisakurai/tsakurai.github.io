(() => {
  'use strict';
  const routes={
    home:[['Homepage view','ホームの閲覧'],'Launch · AppMeasurement','Portfolio',['A visit to the homepage sends a page view to the portfolio report suite.','通常のトップページでは、ページビューをポートフォリオ用のレポートスイートに送信します。']],
    qa:[['Homepage · QA','ホームのQA'],'Launch · AppMeasurement','Lab',['In QA mode, the homepage sends page views to the lab report suite to keep test visits separate.','QAモードでは、テスト時の閲覧を区別するため、同じトップページでも検証用のレポートスイートに送信します。']],
    checkout:[['Test order','テスト注文'],'Launch · AppMeasurement','Lab',['A simulated purchase can generate a real measurement request to the lab suite.','模擬ショップで購入すると、検証用のレポートスイートに実際の計測リクエストが送信されます。']],
    sdk:[['Test event','テストイベント'],'Web SDK · Edge','Lab',['The test event goes through a dedicated datastream. Even after a successful response, check that the event appears in the report.','テストイベントは専用データストリームを経由します。正常な応答があっても、イベントが集計されたかどうかはレポートで確認します。']],
    target:[['A/B offer','A/Bの配信'],'Web SDK · Edge','Adobe Target',['This lab requests a Target experience. Check the rendered offer and display notification separately.','Targetにエクスペリエンスをリクエストします。オファーが表示されたか、表示通知が送信されたかを別々に確認します。']]
  };
  function trace(key,choice,ja) {
    const t = (en,jp)=>ja?jp:en;
    if (key==='local') return [t('Two HAR files','HARファイル2件'),t('Local tool','端末内で処理'),t('Compare fields','項目を比較'),t('This browser','このブラウザ'),t('The analyzer does not load a measurement SDK. The files stay in your browser regardless of your consent settings.','このラボでは計測SDKを読み込みません。計測を許可していても、ファイルの内容はブラウザの外に送信されません。')];
    const [action,handler,destination,description]=routes[key];
    if(choice!=='granted')return [t(...action),choice==='pending'?t('Pending','未選択'):t('Declined','拒否'),t('SDK not loaded','SDK未読込'),t('No send','送信なし'),t('You can still use the page. If you open it without allowing measurement, the page skips loading the measurement SDK and sends no data about this action.','計測を許可しなくてもページを利用できます。許可せずにページを開くと、計測SDKは読み込まれず、操作の情報も送信されません。')];
    return [t(...action),t('Allowed','許可'),handler,destination,t(...description)];
  }
  function identify(path) {
    const alias=/^\/(Cookie|pdf_embed|docs|login)\/$/.test(path);
    const before=path==='/Cookie/index.html'?'Cookie/index.html':'not-found';
    return ['tsakurai:'+before,'tsakurai:'+(alias?path.slice(1)+'index.html':before)];
  }
  if(typeof document==='undefined'){module.exports={trace,identify};return;}
  const $=id=>document.getElementById(id);
  const courses=Array.from(document.querySelectorAll('[data-min]'));
  function choose(){
    const active=courses.find(b=>'#tour-'+b.dataset.min===location.hash)||courses[0];
    for(const b of courses){
      b.setAttribute('aria-pressed',String(active===b));
      $('tour-'+b.dataset.min).hidden=active!==b;
    }
  }
  for(const b of courses)b.addEventListener('click',()=>{
    const hash='#tour-'+b.dataset.min;
    try{history.replaceState(history.state,'',hash);}catch{location.hash=hash;}
    choose();
  });
  if(courses.length){choose();window.addEventListener('hashchange',choose);}
  $('try-search')?.addEventListener('click', () => {
    document.querySelector('.site-find').click();
    const input=document.querySelector('#site-search input');
    input.value=document.documentElement.lang==='ja' ? '二重計上' : 'double counting';
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  function render(){
    const ja=document.documentElement.lang==='ja';
    if($('source-route')){
      const route=$('source-route').value;
      const choice=$('choice-route').value;
      const stages=trace(route,choice,ja);
      ['stage-action','stage-check','stage-handler','stage-result','route-explanation'].forEach((key,i)=>{$(key).textContent=stages[i];});
      document.querySelector('.pipe').classList.toggle('paused',route!=='local'&&choice!=='granted');
    }
    if($('example-zone')){
      const zone=$('example-zone').value;
      $('zone-detail').textContent='zone='+zone;
      $('zone-field').textContent='placement='+zone;
    }
    if($('example-path')){
      const [oldName,newName]=identify($('example-path').value);
      $('old-id').textContent=oldName;
      $('current-id').textContent=newName;
      const msg=oldName!==newName ? ['The tracker now gives this directory URL the same page name as the URL ending in index.html.','登録済みのディレクトリなので、末尾にindex.htmlがあるURLと同じページ名になります。'] : oldName.endsWith(':not-found') ? ['Unknown paths keep the generic label.','未登録のURLには、引き続き共通のページ名を使います。'] : ['This URL already included the filename.','もともとファイル名を含むため、変更はありません。'];
      $('path-note').textContent=msg[ja?1:0];
    }
  }
  for(const key of ['source-route','choice-route','example-path','example-zone'])$(key)?.addEventListener('change',render);
  document.addEventListener('lab:language',render);
  render();
})();
