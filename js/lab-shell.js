(() => {
  'use strict';
  const root = document.documentElement;
  const preference = (key, value) => {
    try {
      if (value === undefined) return localStorage.getItem('portfolio.' + key);
      localStorage.setItem('portfolio.' + key, value);
    } catch (_) { /* Settings remain usable when storage is restricted. */ }
  };
  const requestedLanguage = typeof location !== 'undefined' && location.search
    ? new URLSearchParams(location.search).get('lang') : null;
  // Preserve linked sections and other parameters in old ?lang= links.
  if (root.dataset.reader && (requestedLanguage === 'ja' || requestedLanguage === 'en') && requestedLanguage !== root.lang) {
    const peer = new URL(location.href);
    peer.pathname = root.dataset.reader;
    peer.searchParams.delete('lang');
    location.replace(peer.pathname + peer.search + peer.hash);
    return;
  }
  const guide = root.dataset.guide === 'ja';
  const defaultJapanese = root.lang === 'ja' || preference('language') === 'ja';
  // Paired articles and indexes have separate, complete documents in each language.
  let ja = root.dataset.reader ? root.lang === 'ja' : guide || requestedLanguage === 'ja' || (requestedLanguage !== 'en' && defaultJapanese);
  let dark = preference('theme') === 'dark';
  const text = (en, jp) => ja ? jp : en;
  window.LabUI = {text};
  const header = document.querySelector('[data-lab-header]');
  // Skip the header without modifying simulation fragments in the URL.
  const main = document.querySelector('.lab-main');
  if (main && header.before) {
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'lab-skip';
    skip.textContent = 'Skip to content';
    skip.dataset.ja = '本文へ移動';
    skip.addEventListener('click', () => {
      main.tabIndex = -1;
      main.focus({preventScroll:true});
      main.scrollIntoView({block:'start'});
    });
    header.before(skip);
  }
  const backLinks = {
    projects: '<a href="/#projects" data-ja="← 作品一覧">← Projects</a>',
    insights: '<a href="/#insights" data-ja="← ホーム">← Home</a>',
    home: '<a href="/" data-ja="← ホーム">← Home</a>'
  };
  const backLink = backLinks[header.dataset.labHeader] || '<a href="/#lab" data-ja="← ラボ一覧">← All labs</a>';
  header.innerHTML = `
    <a href="/" class="lab-brand" aria-label="Takafumi Sakurai">
      <svg viewBox="0 0 36 36" aria-hidden="true"><path d="M1 4h23l-3 6h-8l3 6-8 16H1l11-22H1zm24 0h10l-3 6h-4a2.8 2.8 0 0 0-2 4.8l3.3 3.4A8.2 8.2 0 0 1 23.5 32H11l3-6h9a2.7 2.7 0 0 0 2-4.6l-3.2-3.3A8.6 8.6 0 0 1 25 4Z"/></svg>
      <span>Takafumi Sakurai</span>
    </a>
    <nav class="lab-nav">
      ${backLink}
      <button id="lab-language" type="button"></button>
      <button id="lab-theme" type="button">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>
          <g><circle cx="12" cy="12" r="4.4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.4 1.4m13.2 13.2L20 20M4 20l1.4-1.4M18.6 5.4 20 4"/></g>
        </svg>
      </button>
    </nav>`;
  if (!document.querySelector('body > footer')) {
    const footer = document.createElement('footer');
    footer.className = 'lab-footer';
    footer.innerHTML = '<a href="/sitemap_with_titles.html" data-ja="サイトマップ">Site map</a><a href="/privacy.html" data-ja="プライバシー・計測設定">Privacy &amp; measurement</a>';
    document.body.appendChild(footer);
  }
  if (guide) {
    const back = header.querySelector('nav a');
    back.setAttribute('href','/?lang=ja#projects');
    back.dataset.ja = '← 全作品';
  }
  if (root.dataset.reader && ja) {
    header.querySelector('.lab-brand').href = '/ja/';
    header.querySelector('nav a').href = '/ja/';
  }
  const langButton = header.querySelector('#lab-language');
  const themeButton = header.querySelector('#lab-theme');
  // The catalog generates bilingual titles for shared simulations. For
  // other translated guides, use their heading when the tab is in Japanese.
  const heading = document.querySelector('h1[data-ja]');
  const pageTitle = document.title;
  const useHeading = !root.dataset.reader && heading && !document.querySelector('title[data-ja]');
  const strings = Array.from(document.querySelectorAll('[data-ja]'), el => [el, el.dataset.en ?? el.textContent]);
  function theme() {
    root.dataset.theme = dark ? 'dark' : 'light';
    themeButton.setAttribute('aria-pressed',String(dark));
    themeButton.querySelector('svg > path').style.display = dark ? 'none' : '';
    themeButton.querySelector('g').style.display = dark ? '' : 'none';
  }
  function language() {
    root.lang = ja ? 'ja' : 'en';
    for (const [el, en] of strings) el.textContent = text(en, el.dataset.ja);
    if (useHeading) document.title = text(pageTitle, heading.dataset.ja + ' | Takafumi Sakurai');
    langButton.textContent = text('日本語', 'EN');
    langButton.setAttribute('aria-label',text('日本語に切り替え','Switch to English'));
    themeButton.setAttribute('aria-label',text('Dark mode','ダークモード'));
    const panel = document.getElementById('measurement-consent');
    if (panel) {
      panel.setAttribute('aria-label',text('Analytics consent','計測への同意'));
      const labels = ['計測を許可すると、Adobe Analyticsで閲覧や操作を記録し、Adobe Targetで表示内容をテストします。選択は180日間保存されます。拒否してもサイトは利用できます。','計測を許可','拒否','詳細と設定'];
      Array.from(panel.children).forEach((el, i) => {
        if (!el.dataset.en) el.dataset.en = el.textContent;
        el.textContent = text(el.dataset.en, labels[i] || el.dataset.en);
      });
    }
    document.dispatchEvent(new CustomEvent('lab:language', {detail:{language:root.lang}}));
  }
  themeButton.addEventListener('click', () => {
    dark = !dark;
    theme();
    preference('theme', root.dataset.theme);
  });
  langButton.addEventListener('click', () => {
    if (root.dataset.reader) {
      location.assign(root.dataset.reader + location.hash);
      return;
    }
    if (guide) { location.assign('/?lang=en'); return; }
    ja = !ja;
    if (requestedLanguage || root.dataset.locale) {
      try {
        const url = new URL(location.href);
        url.searchParams.set('lang', ja ? 'ja' : 'en');
        history.replaceState(history.state,'',url.pathname + url.search + url.hash);
      } catch (_) { /* In-page controls still work on restricted previews. */ }
    }
    preference('language', ja ? 'ja' : 'en');
    language();
  });
  // Translate the existing diagnostics at the presentation layer. The pinned
  // SDK and status scripts own the live values and may refresh them at any time.
  const translations = new Map(Object.entries({
    '計測の詳細':'Measurement details', '計測方式':'SDK', '計測先 RSID':'Report suite ID',
    'ライブラリ環境':'Library environment', 'データ区分':'Traffic group', '計測の選択':'Consent',
    '直前のイベント':'Last event', '送信状況':'Delivery status', '計測仕様の版':'Measurement version',
    '未読込':'Not loaded', '独立した検証ページ':'Standalone lab', '未確認':'Unknown',
    'Production（公開）':'Production', '未選択':'Pending', '許可':'Allowed', '拒否':'Declined',
    'まだありません':'No events yet', '未送信':'Not sent', 'SDK待ち':'Waiting for SDK',
    'SDK呼び出し済み（HTTP応答は未確認）':'SDK called (HTTP response unverified)',
    'SDK呼び出しエラー':'SDK call failed', '選択により計測停止':'Measurement off',
    'Edge応答受信（レポート反映は未確認）':'Edge response received (reporting unverified)',
    'Edge応答エラー':'Edge response error', 'SDK起動エラー':'SDK startup error',
    '通信の詳細を記録する（再読み込み）':'Record network diagnostics (reload)',
    '公開ライブラリを使用するページでも、実装サンプルはLabへ集計します。Lab / QAは検証用の区分で、自動操作の判定ではありません。SDKの呼び出し成功と、レポートへの反映は別に確認します。':
      'The demos send data to the Lab report suite even on pages that load the production library. The Lab / QA label identifies test traffic, regardless of whether a person or an automated test generated it. After calling the SDK, check the report separately.',
    '同意状態を確認しています':'Checking your choice…', '計測を許可しました':'Measurement enabled.',
    '計測を停止しました':'Measurement stopped.', '計測を停止しています':'Measurement is off.',
    'Web SDKを読み込んでいます':'Loading the Web SDK…',
    '計測を許可済み・Labへの送信を開始しました':'Measurement enabled. Sending events to the Lab.',
    '同意設定を確認できません。再読み込みしてください。':'Could not confirm consent. Please reload.',
    'SDKの読み込みまたは設定に失敗しました。再読み込みして確認してください。':'SDK loading or configuration failed. Please reload.',
    '計測を許可済み':'Measurement enabled.', '同意前のため、Adobe SDKを読み込んでいません':'Waiting for consent. The Adobe SDK has not loaded.'
  }));
  function localizeDiagnostics(panel) {
    const originals = new WeakMap();
    function translate() {
      panel.lang = ja ? 'ja' : 'en';
      if (panel.id === 'lab-measurement-status') {
        panel.setAttribute('aria-label', text('Lab measurement status', 'ラボの計測状況'));
      }
      const cells = panel.id === 'status' ? [panel] : panel.querySelectorAll('p,summary,dt,dd,a');
      for (const el of cells) {
        const value = el.textContent;
        const previous = originals.get(el);
        const source = previous && previous.en === value ? previous.jp : value;
        const en = translations.get(source) || source
          .replace(/^実装サンプル · 計測先：要確認 · /,'Lab · Check destination · ')
          .replace(/^実装サンプル · 計測先：Lab · /,'Lab · ')
          .replace(/（設定値・SDK起動前）$/,' (configured, SDK inactive)');
        const next = text(en, source);
        if (next !== value) {
          originals.set(el, {jp:source, en});
          el.textContent = next;
        }
      }
    }
    translate();
    new MutationObserver(translate).observe(panel, {childList:true,subtree:true});
    document.addEventListener('lab:language',translate);
  }
  const sdkStatus = document.querySelector('#live-measurement #status');
  if (sdkStatus) localizeDiagnostics(sdkStatus);

  // The monitor reads the existing adapters. It never starts an SDK, changes
  // consent, or inspects user input, request bodies or Target offers.
  function mountMonitor() {
    if (!['', 'projects'].includes(header.dataset.labHeader)) return;
    const target = !!main.dataset.scenario && !!document.getElementById('target-primary');
    const provider = window.tsWebSDKLabStatus || window.tsMeasurement;
    const local = !target && !provider && !sdkStatus &&
      !document.querySelector('script[src*="/js/measurement.js"]');

    const panel = document.createElement('details');
    panel.id = 'lab-monitor';
    const element = (tag, parent, className) => {
      const el = document.createElement(tag);
      if (className) el.className = className;
      parent.appendChild(el);
      return el;
    };
    const summary = element('summary', panel);
    const mode = element('span', summary, 'monitor-mode');
    const current = element('span', summary, 'monitor-current');
    const more = element('span', summary, 'monitor-more');
    const steps = element('dl', panel, 'monitor-steps');
    const note = element('p', panel, 'monitor-note');
    function step() {
      const item = element('div', steps);
      return [element('dt', item), element('dd', item)];
    }
    const [choice, consent] = step(), [tool, sdk] = step(),
      [signal, transport] = step(), [report, processing] = step();
    main.prepend(panel);

    // Target has its own adapter. Its translation layer passes only a known
    // state and result, never the text of an offer or the activity QA URL.
    let activity = {};
    if (target) window.LabUI.targetStatus = (permission, result) => {
      // A previously started conversion may finish after withdrawal.
      if (!permission && activity.consent !== 'granted') return;
      activity = {consent:permission || activity.consent, result};
      render();
    };
    function render() {
      more.textContent = text('Measurement', '計測状況');
      choice.textContent = text('Consent', '同意');
      tool.textContent = 'SDK';
      signal.textContent = text('Delivery', '通信状況');
      report.textContent = text('Report', 'レポート');
      if (local) {
        panel.dataset.state = 'local';
        mode.textContent = text('In this browser', 'ブラウザ内');
        current.textContent = text('No Adobe events', 'Adobe への送信なし');
        consent.textContent = text('Not required', '不要');
        sdk.textContent = text('No tracking SDK', '計測 SDK なし');
        transport.textContent = text('No requests to Adobe', '計測リクエストなし');
        processing.textContent = text('No live report', '実集計なし');
        note.textContent = text('This demo runs in your browser and sends no measurement data, even if you allow measurement on other pages.',
          '他のページで計測を許可していても、このページから計測データは送信されません。');
        return;
      }

      const s = target ? activity : provider?.getStatus() || {};
      const granted = s.consent === 'granted';
      const wrongSuite = s.rsid && s.rsid !== s.expectedRSID;
      const result = root.dataset.measurementStatus === 'unavailable' ? 'sdk-start-error' : s.result;
      const responses = {
        'no-events': text('No events yet', 'イベントなし'),
        queued: text('Waiting for SDK', 'SDK 待ち'),
        'sdk-called': text('SDK called', 'SDK 呼び出し済み'),
        'sdk-error': text('SDK call failed', 'SDK 呼び出し失敗'),
        'sdk-start-error': text('SDK unavailable', 'SDK 起動失敗'),
        'consent-error': text('Consent check failed', '同意確認に失敗'),
        'consent-blocked': text('Measurement off', '計測停止中'),
        'edge-response-success': text('Edge responded', 'Edge 応答あり'),
        'edge-response-error': text('Edge request failed', 'Edge 通信失敗'),
        loading: text('Loading SDK', 'SDK 読み込み中'),
        requesting: text('Requesting offer', '配信リクエスト中'),
        displayed: text('Experience displayed', '体験を表示済み'),
        unmatched: text('No matching offer', '該当する配信なし'),
        'delivery-error': text('Delivery or display failed', '配信・表示通知に失敗'),
        conversion: text('Edge responded to conversion', '成果送信の Edge 応答あり'),
        'conversion-error': text('Conversion failed', '成果送信に失敗')
      };
      const unknown = text('Unverified', '未確認');
      const off = s.consent === 'pending' ? text('Awaiting consent', '同意待ち') :
        ['denied','off'].includes(s.consent) ? text('Measurement off', '計測停止中') : unknown;
      const state = granted || result === 'consent-error' ? responses[result] || unknown : off;
      panel.dataset.state = wrongSuite || result === 'consent-error' || (granted && /-error$/.test(result)) ?
        'error' : granted ? 'allowed' : 'paused';
      mode.textContent = target ? 'Adobe Target' : wrongSuite ?
        text('Check destination', '計測先を要確認') : text('Analytics · Lab', 'Analytics · 検証環境');
      current.textContent = state;
      consent.textContent = ({pending:text('Pending', '未選択'), denied:text('Declined', '拒否'),
        granted:text('Allowed', '許可'), off:text('Off', '停止中')})[s.consent] || unknown;
      sdk.textContent = target ? 'Web SDK' : s.sdk || unknown;
      transport.textContent = granted && result === 'sdk-called' ?
        text('HTTP response unverified', 'HTTP 応答は未確認') : state;
      processing.textContent = unknown;
      note.textContent = target ?
        text('Check the activity report in Target to confirm conversions.',
          '成果が集計されたかどうかは Target のアクティビティレポートで確認してください。') :
        text('In the intended Analytics report suite, check whether the event appears in the expected time range.',
          '集計結果は、対象のレポートスイートでイベントと期間を指定して確認してください。');
    }
    render();
    document.addEventListener('lab:language', render);
    if (provider) {
      panel.addEventListener('toggle', render);
      for (const event of ['ts:measurement-status','ts:consent-changed','ts:measurement-ready']) {
        document.addEventListener(event, render);
      }
      new MutationObserver(render).observe(root, {attributes:true,attributeFilter:['data-measurement-status']});
      // The Web SDK updates its status and response log asynchronously.
      if (sdkStatus) {
        const observer = new MutationObserver(render);
        observer.observe(sdkStatus, {childList:true});
        observer.observe(document.getElementById('results'), {childList:true});
      }
    }
    return panel;
  }
  const monitor = mountMonitor();
  const statusObserver = new MutationObserver(findStatus);
  function findStatus() {
    const panel = document.getElementById('lab-measurement-status');
    if (!panel) return;
    statusObserver.disconnect();
    localizeDiagnostics(panel);
    // Preserve the original diagnostics (including its reload link and live
    // values) inside the same disclosure when the pinned script arrives.
    if (monitor) monitor.appendChild(panel);
  }
  statusObserver.observe(main, {childList:true});
  findStatus();
  theme();
  if (document.readyState === 'complete') language();
  else document.addEventListener('DOMContentLoaded',language,{once:true});
})();
