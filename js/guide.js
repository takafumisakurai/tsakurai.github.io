(() => {
  'use strict';
  const routes={
    home:[['Homepage view','ホームの閲覧'],'Launch · AppMeasurement','Portfolio',['This is the regular production homepage. Its page view goes to the portfolio report suite.','通常の本番ホームです。閲覧はポートフォリオ用のレポートスイートに送られます。']],
    qa:[['Homepage · QA','ホームのQA'],'Launch · AppMeasurement','Lab',['The same homepage in QA mode uses the lab suite, keeping test visits separate.','同じホームでもQAモードでは検証用レポートスイートに分かれます。']],
    checkout:[['Test order','テスト注文'],'Launch · AppMeasurement','Lab',['A simulated purchase can generate a real measurement request to the lab suite.','架空の商品の購入で、検証用レポートスイートに実際の計測リクエストが送信されます。']],
    sdk:[['Test event','テストイベント'],'Web SDK · Edge','Lab',['The test event goes through a dedicated datastream. A successful response still needs to be checked against the report.','テストイベントは専用データストリームを経由します。正常応答を受けた後、集計は別途レポートで照合します。']],
    target:[['A/B offer','A/Bの配信'],'Web SDK · Edge','Adobe Target',['This lab requests a Target experience. Check the rendered offer and display notification separately.','Targetの体験をリクエストします。オファーの表示と表示通知の送信はそれぞれ確認します。']]
  };
  function trace(key,choice,ja) {
    const t = (en,jp)=>ja?jp:en;
    if (key==='local') return [t('Two HAR files','HARファイル2件'),t('Local tool','端末内で処理'),t('Compare fields','項目を比較'),t('This browser','このブラウザ'),t('The analyzer does not load a measurement SDK. File contents stay here regardless of the selected preference.','このラボでは計測SDKを読み込みません。選択した同意状態にかかわらず、ファイルの内容はブラウザ内にとどまります。')];
    const [action,handler,destination,description]=routes[key];
    if(choice!=='granted')return [t(...action),choice==='pending'?t('Pending','未選択'):t('Declined','拒否'),t('SDK not loaded','SDK未読込'),t('No send','送信なし'),t('The page is still available. On a fresh visit the measurement SDK stays unloaded and this action is not sent.','ページは表示されます。この状態でページを開いた場合、計測SDKは読み込まれず、この操作は送信されません。')];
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
      const msg=oldName!==newName ? ['Known directory. The page name now matches the full path.','登録済みのディレクトリです。ファイル名まで含むURLと同じページ名になります。'] : oldName.endsWith(':not-found') ? ['Unknown paths keep the generic label.','未知のURLは固定のページ名を維持します。'] : ['This URL already included the filename.','もともとファイル名を含むため、変更はありません。'];
      $('path-note').textContent=msg[ja?1:0];
    }
  }
  for(const key of ['source-route','choice-route','example-path','example-zone'])$(key)?.addEventListener('change',render);
  document.addEventListener('lab:language',render);
  render();
})();
