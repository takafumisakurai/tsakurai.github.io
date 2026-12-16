(() => {
  'use strict';

  // Only these public checks can change their status via GitHub Actions.
  // A passing mock test cannot mark a live request, report or offer as verified.
  const steps = {
    routing: 'Routing, consent, pageview and source checks',
    sdk: 'Isolated Web SDK behavior',
    target: 'Target Lab consent and delivery behavior',
    cdn: 'Verify published Launch and record site / library pairing',
    links: 'Internal links and local assets',
    browser: 'Browser E2E (desktop and mobile)'
  };
  // Archived master push jobs. Only explicitly recorded checks are counted.
  // Timestamps are from the final job log line, not the Pages deployment time.
  const initial = ['routing','sdk','target','cdn'];
  const withBrowser = [...initial,'links','browser'];
  const releases = [
    [25,49063762578,'2026-12-13T03:53:28Z', withBrowser,
      'Added search by symptom, local HAR checks and the option to reopen a saved QA checklist. A new exercise compares order counts across Analytics, AEP and CJA.',
      '症状からの検索、ブラウザ内でのHAR検証、保存したQAチェックリストの読み込みに対応しました。Analytics、AEP、CJAの注文数を比較する演習も追加しました。','/lab/troubleshoot.html#cross'],
    [24,48991390421,'2026-12-12T15:26:45Z', withBrowser,
      'Added link checks and Chrome tests at desktop and mobile widths. Fixed a bug that required pressing Escape twice to close search.',
      'リンクの確認と、PCとスマートフォンの画面幅でのブラウザテストを追加しました。検索画面を閉じるのにEscキーを2回押す必要があった問題も修正しました。','/cases.html#search-ime'],
    [23,48988029889,'2026-12-12T14:53:29Z', initial,
      'The same sample orders now carry through the investigation, report reconciliation and customer reply.',
      '同じ模擬注文を使って、計測漏れの調査、レポートとの照合、お客様への回答までを続けて試せるようにしました。','/lab/incident.html'],
    [22,48951077322,'2026-12-12T08:13:43Z', initial,
      'Added a replay showing why the tracker labeled a working page as a 404.',
      '実在するページが計測上は404になった経緯を、修正前後の値で再現しました。','/cases.html#alias'],
    [21,48948934913,'2026-12-12T07:49:16Z', initial,
      'Unified navigation and measurement preferences across the site.',
      'サイト内のナビゲーションと計測の同意設定を統一しました。','/privacy.html'],
    [20,48944007958,'2026-12-12T06:53:58Z', initial,
      'Added an exercise to investigate why a single click triggered two cart events.',
      '商品をカートに1回追加しただけで2件と集計された原因を調べる演習を追加しました。','/lab/case-study.html']
  ].map(([pr,id,stamp,verified,en,ja,url])=>({
    id,stamp,run:'passed',title:'PR #'+pr,detail:[en,ja],url,
    checks:Object.fromEntries(Object.keys(steps).map(key=>[key,verified.includes(key)?'passed':'absent']))
  }));
  const snapshot = releases[0];
  const headings = {
    routing:['Routing & consent','送信先と同意'], sdk:['Web SDK','Web SDK'], target:['Target','Target'],
    cdn:['Launch files','Launch照合'], links:['Links','リンク'], browser:['Browser tests','ブラウザ']
  };
  function timeline(latest) {
    if (!latest || latest===snapshot) return releases;
    const existing = releases.find(row=>row.id===latest.id);
    if (existing) return releases.map(row=>row===existing ? {...row,...latest} : row);
    return [latest,...releases];
  }
  function differences(base, current) {
    return Object.keys(steps).filter(key=>base.checks[key]!==current.checks[key]);
  }
  // Dated evidence is maintained in the manual review section of health.html.
  const manual = {transport:'observed', workspace:'observed', delivery:'observed'};
  const repo = 'takafumisakurai/tsakurai.github.io';
  const endpoint = 'https://api.github.com/repos/' + repo + '/actions/';
  const names = {
    absent:['Not in CI','導入前'], observed: ['Observed','確認済み'], passed: ['Passed','合格'], failed: ['Check failed','要調査'], unknown:['No result','記録なし'],
    running: ['In progress','実行中'], manual:['Unverified','未確認'], skipped:['Not run','未実施']
  };
  function state(item) {
    if (!item) return 'unknown';
    if (item.status !== 'completed') return ['queued','in_progress','waiting','pending','requested'].includes(item.status) ? 'running' : 'unknown';
    if (item.conclusion === 'success') return 'passed';
    if (['skipped','cancelled'].includes(item.conclusion)) return 'skipped';
    return 'failed';
  }
  async function readRun(request) {
    const result = await request(endpoint + 'workflows/measurement-checks.yml/runs?branch=master&event=push&per_page=1');
    const run = result?.workflow_runs?.[0];
    if (!run || !Number.isSafeInteger(run.id) || run.id < 1 ||
        run.head_branch !== 'master' || run.event !== 'push' ||
        run.path !== '.github/workflows/measurement-checks.yml' ||
        run.repository?.full_name !== repo ||
        !Number.isFinite(Date.parse(run.updated_at)) ||
        Date.parse(run.updated_at) < Date.parse(snapshot.stamp)) throw Error('No verified run');
    const resultJobs = await request(endpoint + 'runs/' + run.id + '/jobs?filter=latest&per_page=5');
    const job = resultJobs.jobs.find(item => item.run_id === run.id && item.head_sha === run.head_sha &&
      item.name === 'Routing, consent and published library' && item.run_attempt === run.run_attempt);
    if (!job && run.status === 'completed') throw Error('No matching job');
    const checks = {};
    for (const [key, title] of Object.entries(steps)) {
      checks[key] = state(job?.steps?.find(step => step.name === title));
    }
    // Never project commit messages, contributors or raw response fields into the DOM.
    return {id:run.id, stamp:run.updated_at, run:state(run), checks};
  }
  if (typeof document === 'undefined') {
    module.exports = {steps, releases, timeline, differences, snapshot, manual, state, readRun};
    return;
  }

  const published = window.location.origin === 'https://www.tsakurai.com';
  const $ = id => document.getElementById('health-' + id);
  const update = $('update');
  const rows = [...$('ledger').querySelectorAll('details[data-check]')];
  const totals = {routing:20,cdn:3,manual:Object.values(manual).filter(status=>status !== 'observed').length};
  const text = (en, ja) => document.documentElement.lang === 'ja' ? ja : en;
  const format = new Intl.DateTimeFormat('sv-SE', {dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tokyo'});
  for (const key of Object.keys(totals)) {
    const strip = document.querySelector('[data-stat="' + key + '"] .health-strip');
    for (let i=0; i<totals[key]; i++) strip.append(document.createElement('i'));
  }
  let report = snapshot, busy = false, unavailable = false;
  function showOpen(only) {
    $('open').setAttribute('aria-pressed',String(only));
    $('all').setAttribute('aria-pressed',String(!only));
    for (const row of rows) row.hidden = only && ['passed','observed'].includes(row.querySelector('.check-result').dataset.state);
    $('live').hidden = only && !totals.manual;
    $('empty').hidden = !only || rows.some(row=>!row.hidden);
  }
  function render() {
    const archive = report === snapshot;
    const label = key => text(...names[key]);
    $('source').textContent = archive ? text('Recorded checks','検証記録')+' · '+snapshot.title :
      (unavailable ? text('Last retrieved','前回の取得結果') : text('Latest push','直近の更新')) + ' · ' + label(report.run);
    $('stamp').textContent = format.format(new Date(report.stamp)) + ' JST';
    $('context').textContent = busy ? text('Checking for a newer run…','最新の実行結果を確認しています…') :
      unavailable ? text('Unable to refresh. The results shown are from the time listed above.','最新の結果を取得できなかったため、上記の日時の記録を表示しています。') :
      archive ? text('Archived release. The published page checks for newer results.','過去の記録です。公開版では新しい実行結果を取得します。') :
      text('GitHub Actions · Results for the latest push to master may appear before the site updates.',
        'GitHub Actions · masterブランチの最新のテスト結果です。サイトへの反映前に表示される場合があります。');
    for (const el of document.querySelectorAll('[data-stat]')) {
      const key = el.dataset.stat;
      const isManual = key === 'manual';
      el.dataset.state = isManual ? (totals.manual ? 'manual' : 'observed') : report.checks[key];
      const note = document.createElement('span');
      note.textContent = isManual ? text('pending','件の確認待ち') : label(report.checks[key]);
      el.querySelector('.health-count').replaceChildren(String(totals[key]),note);
    }
    for (const row of rows) {
      const status = manual[row.dataset.check] || report.checks[row.dataset.check] || 'unknown';
      const node = row.querySelector('.check-result');
      node.dataset.state = status;
      node.textContent = label(status);
    }
    showOpen($('open').getAttribute('aria-pressed') === 'true');
    update.disabled = busy;
    renderHistory();
  }
  // A newer run can be compared with the dated releases even offline
  // after a failed refresh. Never infer a pass from the overall job status.
  const historyList = $('releases');
  let selected;
  function element(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent=value;
    return node;
  }
  function renderHistory() {
    const items=timeline(report);
    const title=item=>item.title || text('Latest push','直近の更新');
    const current=items.find(item=>item.id===selected) || items[0];
    const previous=items[items.indexOf(current)+1];
    const buttons=items.map((item,i)=>{
      const button=element('button');
      button.type='button';
      button.setAttribute('aria-pressed',String(item===current));
      button.setAttribute('aria-controls','health-comparison');
      button.append(element('strong',title(item)),element('span',format.format(new Date(item.stamp)).slice(5)+' JST'));
      const passed=Object.values(item.checks).filter(v=>v==='passed').length;
      const total=Object.values(item.checks).filter(v=>v!=='absent').length;
      const result=element('small',text(...names[item.run])+' · '+passed+' / '+total);
      result.dataset.state=item.run;
      button.append(result);
      button.addEventListener('click',()=>{
        selected=item.id;
        renderHistory();
        historyList.children[i].focus({preventScroll:true});
      });
      return button;
    });
    historyList.replaceChildren(...buttons);
    const changes=previous ? differences(previous,current) : [];
    $('change').textContent=previous ? (changes.length ?
      text('Changes since ','')+title(previous)+text(' · ',' からの変更点 · ')+changes.map(k=>text(...headings[k])).join(' / ') :
      text('Same results as ','各項目の判定は ')+title(previous)+text('.',' と同じです。')) :
      text('First release in this archive.','この履歴で最初の検証です。');
    $('current').textContent=title(current);
    $('prior').textContent=previous ? title(previous) : '—';
    $('detail').textContent=current.detail ? text(...current.detail) :
      text('Latest GitHub Actions result. Confirm deployment separately.','最新のGitHub Actionsの結果です。公開状況は別途確認してください。');
    $('more').hidden=!current.url;
    if(current.url) $('more').href=current.url;
    $('run').href='https://github.com/'+repo+'/actions/runs/'+current.id;
    $('matrix').replaceChildren(...Object.keys(steps).map(key=>{
      const row=element('tr'), name=element('th',text(...headings[key]));
      name.scope='row';
      row.append(name);
      for (const item of [previous,current]) {
        const status=item?.checks[key];
        const td=element('td',status ? text(...names[status]) : '—');
        if (status) td.dataset.state=status;
        row.append(td);
      }
      if(changes.includes(key)) row.className='changed';
      return row;
    }));
  }
  async function refresh() {
    if (busy || !published) return;
    busy = true;
    render();
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 7500);
    try {
      report = await readRun(async url => {
        const response = await fetch(url, {
          credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
          signal:controller.signal, cache:'no-cache'
        });
        if (!response.ok) throw Error('Status unavailable');
        return response.json();
      });
      unavailable = false;
    } catch (_) {
      unavailable = true;
    } finally {
      clearTimeout(deadline);
      busy = false;
      render();
    }
  }
  $('all').addEventListener('click',()=>showOpen(false));
  $('open').addEventListener('click',()=>showOpen(true));
  document.addEventListener('lab:language', render);
  render();
  if (published) {
    update.hidden = false;
    update.addEventListener('click',refresh);
    refresh();
  }
})();
