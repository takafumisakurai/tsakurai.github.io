(() => {
  'use strict';
  const root = document.documentElement;
  const preference = (key, value) => {
    try {
      if (value === undefined) return localStorage.getItem('portfolio.' + key);
      localStorage.setItem('portfolio.' + key, value);
    } catch (_) { /* Settings remain usable when storage is restricted. */ }
  };
  let ja = preference('language') === 'ja';
  let dark = preference('theme') === 'dark';
  const text = (en, jp) => ja ? jp : en;
  window.LabUI = {text};
  const header = document.querySelector('[data-lab-header]');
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
  const langButton = header.querySelector('#lab-language');
  const themeButton = header.querySelector('#lab-theme');
  const strings = Array.from(document.querySelectorAll('[data-ja]'), el => [el, el.textContent]);
  function theme() {
    root.dataset.theme = dark ? 'dark' : 'light';
    themeButton.setAttribute('aria-pressed',String(dark));
    themeButton.querySelector('svg > path').style.display = dark ? 'none' : '';
    themeButton.querySelector('g').style.display = dark ? '' : 'none';
  }
  function language() {
    root.lang = ja ? 'ja' : 'en';
    for (const [el, en] of strings) el.textContent = text(en, el.dataset.ja);
    langButton.textContent = text('日本語', 'EN');
    langButton.setAttribute('aria-label',text('日本語に切り替え','Switch to English'));
    themeButton.setAttribute('aria-label',text('Dark mode','ダークモード'));
    const panel = document.getElementById('measurement-consent');
    if (panel) {
      panel.setAttribute('aria-label',text('Analytics consent','計測の同意'));
      const labels = ['許可するとAdobe Analyticsで閲覧や操作を計測し、Adobe Targetで表示をテストします。選択は180日間保存され、拒否してもサイトは利用できます。','計測を許可','拒否','詳細と設定'];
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
    ja = !ja;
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
      'Lab examples use the Lab report suite, including pages with production libraries. Lab / QA identifies test traffic. It does not detect automated visits. Check report processing separately after an SDK call.',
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
  const main = document.querySelector('.lab-main');
  const statusObserver = new MutationObserver(findStatus);
  function findStatus() {
    const panel = document.getElementById('lab-measurement-status');
    if (!panel) return;
    statusObserver.disconnect();
    localizeDiagnostics(panel);
  }
  statusObserver.observe(main, {childList:true});
  findStatus();
  theme();
  if (document.readyState === 'complete') language();
  else document.addEventListener('DOMContentLoaded',language,{once:true});
})();
