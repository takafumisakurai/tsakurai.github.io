(() => {
  'use strict';

  // Read only named simulation controls and their rendered results. File inputs,
  // free text, URL parameters, SDK logs and the surrounding site are out of scope.
  const controls = {
    evar: ['ev-a-allocation','ev-a-expiry','ev-b-allocation','ev-b-expiry','ev-return','ev-coupon'],
    attribution: ['at-window','at-half'],
    classification: ['cl-prefix','cl-channel','cl-lookback','cl-policy','cl-segment'],
    profile: ['pf-delay'],
    'data-view': ['dv-metric','dv-minimum','dv-allocation','dv-timeout','dv-order','dv-match','dv-scope','dv-model'],
    segments: ['seg-action','seg-period'],
    compare: ['channel','person','timeout','inspect'],
    tags: ['tag-order','tag-event-A','tag-condition-A','tag-action-A','tag-event-B','tag-condition-B','tag-action-B'],
    reconcile: ['rc-sample','rc-express','rc-route','rc-legacy'],
    migration: ['mig-events','mig-price','mig-route']
  };
  const clean = node => node.textContent.trim().replace(/\s+/g, ' ');
  const selected = node => clean(node.selectedOptions[0]);
  const cells = row => Array.from(row.cells, clean);
  const replayKey = doc => controls.migration.map(id => doc.getElementById(id).value).join('|');

  function issue(id, doc, t, applied) {
    if (id === 'migration' && applied !== replayKey(doc)) {
      return t('Replay the three orders before exporting the edited settings.',
        '設定を変更しました。「3件を再検証」で結果を更新してから出力してください。');
    }
    if (id === 'attribution' && doc.getElementById('at-results').hidden) {
      return clean(doc.getElementById('at-error'));
    }
    return '';
  }

  function snapshot(id, doc, t) {
    const get = key => doc.getElementById(key);
    const value = key => clean(get(key));
    const all = selector => Array.from(doc.querySelectorAll(selector));
    const block = (name, columns, rows) => ({name,columns,rows});
    const field = t('Field','項目'), result = t('Value','値');
    const before = t('Before','変更前'), after = t('After','変更後');
    const settings = [];
    const sections = [block(t('Settings','設定'), [field,result], settings)];
    const info = (title, rows) => sections.push(block(title, [field,result], rows));
    const table = (title, source) => {
      const [head,...rows] = Array.from(source.rows,cells);
      sections.push(block(title,head,rows));
    };
    for (const key of controls[id]) {
      const node = get(key);
      if (node.closest('[hidden]')) continue;
      const label = clean(node.closest('label').querySelector('span'));
      const prefix = /^ev-([ab])-/.exec(key)?.[1].toUpperCase() || /^tag-\w+-([AB])$/.exec(key)?.[1];
      const state = node.type === 'checkbox' ? (node.checked ? t('Yes','はい') : t('No','いいえ')) : selected(node);
      settings.push([prefix ? prefix + ' · ' + label : label, state]);
    }
    let summary;
    switch (id) {
      case 'evar': {
        const orders = t('Orders','注文数'), revenue = t('Revenue','売上');
        const rows = all('#ev-totals tr, #ev-sums tr').map(row =>
          [clean(row.cells[0]),...Array.from(row.querySelectorAll('.ev-numbers > *'), clean)]);
        sections.push(block(t('Credit by promotion','プロモーション別の配分'),
          ['eVar12','A · '+orders,'A · '+revenue,'B · '+orders,'B · '+revenue],rows));
        summary = value('ev-result');
        break;
      }
      case 'attribution': {
        // Use the formatted, validated amount in the rendered result.
        settings.unshift([t('Eligible touches and order value','対象の接点と注文金額'),value('at-meta')]);
        for (const node of all('#at-path select')) settings.push([node.getAttribute('aria-label'),selected(node)]);
        table(t('Revenue by channel','チャネル別の売上'),get('at-table'));
        summary = value('at-active') + ' · ' + value('at-description');
        break;
      }
      case 'classification': {
        const active = doc.querySelector('#cl-all[aria-pressed="true"], .cl-month[aria-pressed="true"] .cl-name');
        settings.push([t('Report period','レポート期間'),clean(active)]);
        info(value('cl-report-heading'), [[before,value('cl-before')],[after,value('cl-after')],[t('Change','増減'),value('cl-delta')]]);
        const rows = all('#cl-rows tr').map(cells).map(row => [row[0],...row.slice(4)]);
        sections.push(block(value('cl-affected'), [t('Code','コード'),before+' → '+after,t('Rule result','判定'),value('cl-shift')],rows));
        summary = value('cl-why');
        break;
      }
      case 'profile': {
        settings.unshift([t('Sample profile','対象の架空会員'),value('pf-id')],
          [t('Priority','データセットの優先順'),all('#pf-sources .pf-source').map(clean).join(' → ')]);
        settings.push([t('Selected merge policy','選択中の結合ポリシー'),clean(doc.querySelector('#pf-table input:checked + span'))]);
        const rows = all('#pf-fields tr').map(row => [clean(row.cells[0]),
          ...Array.from(row.querySelectorAll('td'), cell => Array.from(cell.children,clean).join(' · '))]);
        rows.push(cells(doc.querySelector('#pf-table tfoot tr')));
        sections.push(block(value('pf-title'),cells(doc.querySelector('#pf-table thead tr')),rows));
        summary = value('pf-result') + ' · ' + value('pf-reason');
        break;
      }
      case 'data-view': {
        settings.unshift([before, t('All orders · last channel · 30 min','全注文・直近の流入元・30分')]);
        for (const key of ['bars','sizes','split']) {
          const source = get('dv-'+key).closest('table');
          table(source.caption ? clean(source.caption) : value('dv-title'),source);
        }
        info(value('dv-trace'),[[before,value('dv-credit-a')],[after,value('dv-credit-b')]]);
        summary = value('dv-impact') + ' · ' + value('dv-orders');
        break;
      }
      case 'segments': {
        settings.push([t('Selected container','選択したコンテナ'),clean(doc.querySelector('.seg-options input:checked + span strong'))]);
        const counts = ['Hit','Visit','Visitor'].map(key => [key,...value('seg-'+key.toLowerCase()).split(' / ')]);
        sections.push(block(t('Hits by container','コンテナ別のヒット数'),
          [t('Scope','範囲'),t('Included','抽出ヒット数'),t('All hits','全ヒット数')],counts));
        summary = value('seg-summary') + ' · ' + value('seg-explanation');
        break;
      }
      case 'compare': {
        settings.unshift(['Adobe Analytics', t('Device ID · 30 min','端末ID・30分')]);
        const rows = ['aa','cja'].map(side => [side === 'aa' ? 'Adobe Analytics' : 'CJA',
          ...['people','visits','hits'].map(key => value(side+'-'+key))]);
        sections.push(block(t('Counts','集計結果'),
          [t('View','製品'),t('Visitors / People','訪問者 / 人物'),t('Visits / Sessions','訪問 / セッション'),t('Hits / Events','ヒット / イベント')],rows));
        info(value('explain-title'),[['Adobe Analytics',value('aa-explain')],['CJA',value('cja-explain')]]);
        summary = value('breakdown');
        break;
      }
      case 'tags': {
        settings.unshift([value('tag-scenarios'),clean(doc.querySelector('.tag-cases [aria-pressed="true"]'))]);
        settings.push([value('tag-trace-title'),selected(get('tag-example'))]);
        info(value('tag-result-title'),[
          [t('Sent once','送信1回'),value('tag-score')+' / 100'],
          [t('Requests','送信状況'),value('tag-stats')],
          [t('Checks','確認項目'),value('tag-controls')],
          [value('tag-trace-title'),value('tag-outcome')]
        ]);
        const steps = all('#tag-trace li').map(row => Array.from(row.children,clean));
        sections.push(block(value('tag-trace-title'), [t('Rule','ルール'),t('Outcome','結果'),t('Sends','送信回数')],steps));
        summary = value('tag-hint');
        break;
      }
      case 'reconcile': {
        info(value('rc-title'), [
          [t('Orders','注文数'),value('rc-ledger')],[t('Order value','注文金額'),value('rc-book')],
          [t('Requests','送信数'),value('rc-sends')],[t('Reported','集計数'),value('rc-reported')],
          [t('Reported revenue','売上'),value('rc-sales')],[t('Matched','一致'),value('rc-ok')],
          [t('Missing','欠損'),value('rc-missing')],[t('Duplicate','重複'),value('rc-extra')]
        ]);
        summary = value('rc-delta') + ' · ' + value('rc-summary');
        break;
      }
      case 'migration': {
        const columns = [field,'AppMeasurement','Web SDK'];
        const rows = all('#mig-metrics > div').map(row => Array.from(row.querySelectorAll('h3, strong'),clean));
        sections.push(block(value('mig-heading'),columns,rows));
        const trace = all('#mig-fields > div').map(row => Array.from(row.querySelectorAll('dt, dd > span:first-child, strong'),clean));
        sections.push(block(value('mig-receipt'),columns,trace));
        summary = value('mig-status');
        break;
      }
    }
    return {title:clean(doc.querySelector('.lab-intro h1')),summary,sections,utc:new Date().toISOString()};
  }

  // A rectangular UTF-8 CSV keeps the same columns for every simulator.
  function cell(value) {
    let text = String(value);
    if (/^\s*[=+@-]/.test(text) && !/^[+-]?\d+(\.\d+)?$/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g,'""') + '"';
  }
  function csv(report, t) {
    const rows = [[t('Lab','ラボ'),'UTC',t('Section','区分'),t('Item','項目'),t('Metric','指標'),t('Value','値')]];
    rows.push([report.title,report.utc,t('Simulation','シミュレーション'),t('Summary','概要'),'',report.summary]);
    for (const {name,columns,rows: entries} of report.sections) {
      for (const [item,...values] of entries) values.forEach((v,i) => {
        rows.push([report.title,report.utc,name,item,columns[i+1],v]);
      });
    }
    return '\uFEFF'+rows.map(row => row.map(cell).join(',')).join('\r\n')+'\r\n';
  }

  if (typeof document === 'undefined') {
    module.exports = {controls,issue,replayKey,snapshot,csv};
    return;
  }
  const container = document.getElementById('lab-report');
  const id = container?.dataset.report;
  if (!Object.hasOwn(controls,id)) return;
  const t = window.LabUI.text;
  const details = container.querySelector('details');
  const preview = document.getElementById('lr-preview');
  const notice = document.getElementById('lr-notice');
  const save = document.getElementById('lab-csv');
  const print = document.getElementById('lab-print');
  const share = document.getElementById('lab-share');
  const element = (tag, content) => {
    const el = document.createElement(tag);
    if (content !== undefined) el.textContent = content;
    return el;
  };
  function sheet(report) {
    const page = element('article');
    page.className = 'lr-sheet';
    page.append(element('p','tsakurai.com  /  '+t('Simulation','シミュレーション')+'  /  '+report.utc.slice(0,16).replace('T',' ')+' UTC'),
      element('h3',report.title),element('p',report.summary));
    for (const {name,columns,rows} of report.sections) {
      const wrap = element('div');
      wrap.className = 'lr-scroll';
      wrap.tabIndex = 0;
      wrap.setAttribute('role','region');
      wrap.setAttribute('aria-label',name);
      const table = element('table');
      table.createCaption().textContent = name;
      const head = table.createTHead().insertRow();
      for (const heading of columns) head.append(element('th',heading));
      const body = table.createTBody();
      for (const [item,...values] of rows) {
        const row = body.insertRow();
        const title = element('th',item);
        title.scope = 'row';
        row.append(title,...values.map(value => element('td',value)));
      }
      wrap.append(table);
      page.append(wrap);
    }
    return page;
  }
  let applied;
  if (id === 'migration') {
    const rememberRun = () => { applied = replayKey(document); };
    rememberRun();
    for (const name of ['mig-run','mig-reset']) document.getElementById(name).addEventListener('click',rememberRun);
  }
  let shared;
  function refresh() {
    const problem = issue(id,document,t,applied);
    save.disabled = print.disabled = details.hidden = Boolean(problem);
    if (share) share.disabled = Boolean(problem);
    shared?.clear();
    notice.textContent = problem;
    if (details.open && !problem) preview.replaceChildren(sheet(snapshot(id,document,t)));
    else preview.replaceChildren();
    return !problem;
  }
  details.addEventListener('toggle',refresh);
  const main = container.closest('main');
  for (const event of ['change','input','click']) main.addEventListener(event, e => {
    if (!container.contains(e.target)) {
      if (e.target.closest('button,select,input')) shared?.edited();
      refresh();
    }
  });
  document.addEventListener('lab:language',refresh);
  save.addEventListener('click', () => {
    if (!refresh()) return;
    const report = snapshot(id,document,t);
    const url = URL.createObjectURL(new Blob([csv(report,t)],{type:'text/csv;charset=utf-8'}));
    const link = element('a');
    link.href = url;
    link.download = id+'-'+report.utc.slice(0,10)+'.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),30000);
    notice.textContent = t('CSV prepared','CSVを作成しました')+' · '+link.download;
  });
  print.addEventListener('click', () => {
    if (!refresh()) return;
    const report = sheet(snapshot(id,document,t));
    report.id = 'lr-print';
    document.getElementById('lr-print')?.remove();
    document.body.append(report);
    window.addEventListener('afterprint', () => report.remove(), {once:true});
    window.print();
  });
  if (share) shared = window.LabShare?.mount(id,controls[id],document);
  // Rebuild an open preview only after the selected simulator has replayed.
  window.addEventListener('hashchange',refresh);
  refresh();
  container.hidden = false;
})();
