(function () {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const pref = (key, value) => {
    try {
      if (value === undefined) return localStorage.getItem('portfolio.' + key);
      localStorage.setItem('portfolio.' + key, value);
    } catch (_) { /* The controls still work without persistent storage. */ }
  };
  const requestedLanguage = typeof location !== 'undefined' && location.search
    ? new URLSearchParams(location.search).get('lang') : null;
  const defaultJapanese = root.lang === 'ja' || pref('language') === 'ja';
  let japanese = requestedLanguage === 'ja' || (requestedLanguage !== 'en' && defaultJapanese);
  let dark = pref('theme') === 'dark';
  const say = (en, ja) => japanese ? ja : en;
  const label = (id, en, ja) => byId(id).setAttribute('aria-label', say(en, ja));
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function tick() {
    const now = new Date();
    byId('clock').dateTime = now.toISOString();
    byId('clock').textContent = dateFormat.format(now) + ' JST';
  }
  tick();
  setInterval(tick, 15000);
  byId('current-year').textContent = new Date().getFullYear();
  const menu = byId('menu');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    byId('navigation').classList.toggle('open', open);
    menu.querySelector('path').setAttribute('d', open ? 'M5 5l14 14M5 19 19 5' : 'M3 8h18M3 16h18');
  }
  menu.addEventListener('click', e => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    setMenu(open);
    if (open && e.detail === 0) byId('navigation').querySelector('a').focus();
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target) && menu.getAttribute('aria-expanded') === 'true') setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });

  // The header and studio share the same rendering code and presets.
  let current = 0;
  function drawFigure() {
    const form = Signals.forms[current];
    Signals.draw(byId('sculpture'), form, dark);
    byId('figure-name').textContent = 'Fig. 0' + (current + 1) + '  /  ' + form.name;
  }
  function changeForm(delta) {
    current = (current + delta + Signals.forms.length) % Signals.forms.length;
    drawFigure();
  }
  byId('previous').addEventListener('click', () => changeForm(-1));
  byId('next').addEventListener('click', () => changeForm(1));
  function applyTheme() {
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = dark ? '#131317' : '#fafaf9';
    byId('theme').setAttribute('aria-pressed', String(dark));
    byId('theme').querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
    drawFigure();
  }
  byId('theme').addEventListener('click', () => {
    dark = !dark;
    pref('theme', dark ? 'dark' : 'light');
    applyTheme();
  });
  applyTheme();
  Signals.covers(document);
  const sliders = all('#parameters input');
  function drawStudio() {
    const form = { ...Signals.forms[current] };
    for (const input of sliders) {
      form[input.name] = input.valueAsNumber;
      input.nextElementSibling.value = input.value + (input.name === 'tilt' ? '°' : '');
    }
    Signals.draw(byId('composition'), form, dark);
  }
  function resetStudio() {
    for (const input of sliders) input.value = Signals.forms[current][input.name];
    drawStudio();
  }
  let frame;
  byId('parameters').addEventListener('input', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(drawStudio);
  });
  byId('reset-figure').addEventListener('click', resetStudio);
  byId('download').addEventListener('click', () => {
    const canvas = byId('composition');
    drawStudio();
    const link = document.createElement('a');
    link.download = 'signal-studio.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  });

  // All links are readable without JavaScript. Only collapse the catalog once
  // the visitor can reveal the rest with the filters.
  function setUpFilters(controls, items, key, group) {
    function select(value) {
      for (const button of controls) {
        button.setAttribute('aria-pressed', String(button.dataset[key] === value));
      }
      for (const item of items) {
        item.hidden = value === 'featured' ? item.dataset.featured === undefined
          : value !== 'all' && item.dataset[group] !== value;
      }
    }
    for (const button of controls) {
      button.addEventListener('click', () => select(button.dataset[key]));
    }
    select('featured');
    return select;
  }
  const selectProjects = setUpFilters(all('[data-filter]'), all('[data-category]'), 'filter', 'category');
  setUpFilters(all('[data-scope]'), all('[data-lab]'), 'scope', 'group');
  for (const group of all('.filters')) group.hidden = false;

  // Hash and LinkedIn links are already handled by measurement.js. Only these
  // new same-site destinations require an explicit, fixed navigation label.
  function navigation(placement, destination) {
    window.tsMeasurement?.track('navigation_click', { placement, destination });
  }
  for (const link of all('[data-entry][data-to]')) {
    link.addEventListener('click', () => navigation(link.dataset.entry, link.dataset.to));
  }
  // Search sends only a reviewed destination. The string typed in the box stays local.
  document.addEventListener('portfolio:result', e => {
    if (typeof e.detail !== 'string' || !e.detail.startsWith('/')) return;
    const path = e.detail;
    const fixed = {
      '/':'home','/advanced.html':'advanced','/ja/':'ja','/sitemap_with_titles.html':'sitemap',
      '/insights/web-sdk-purchase.html':'insights',
      '/insights/analytics-cja-visits.html':'insights','/insights/segment-containers.html':'insights',
      '/insights/classification-history.html':'insights',
      '/insights/analytics-revenue-gap.html':'insights','/insights/ab-test-reversal.html':'insights',
      '/#projects':'projects','/#lab':'lab','/#insights':'insights','/#about':'about',
      '/1.html':'browser','/2.html':'time','/4.html':'transitions',
      '/#trace-classifier':'classifier','/#event-inspector':'inspector',
      '/#signal-studio':'studio','/#target-feed-validator':'feed-validator',
      '/projects/trace-classifier.html':'classifier','/projects/event-inspector.html':'inspector',
      '/projects/signal-studio.html':'studio','/projects/target-feed-validator.html':'feed-validator',
      '/5.html#commerce':'commerce','/3.html':'links','/customlink/custom_scroll.html':'scroll',
      '/Cookie/index.html':'consent','/5.html':'analytics'
    };
    const file = path.split('#')[0];
    const destination = fixed[path] || fixed[file] ||
      (file.startsWith('/pdf_embed/') ? 'pdf' : file.startsWith('/lab/target/') ? 'target' :
      file.match(/^\/(?:lab\/)?(start|health|qa|reference|glossary|traffic|troubleshoot|changelog|cases|architecture|insights|privacy|incident|case-study|har|assistant|challenges|analyzer|reconcile|har-diff|evaluator|tags|migration|data-view|flow|evar|classification|attribution|profile|compare|xdm|identity|segments|web-sdk|media|shop)\.html$/)?.[1]);
    if (typeof destination === 'string') navigation('search', destination);
  });
  for (const link of all('[data-lab]')) {
    link.addEventListener('click', () => navigation('lab', link.dataset.lab));
  }
  for (const link of all('[data-project]')) {
    link.addEventListener('click', () => navigation('projects', link.dataset.project));
  }
  const projectButtons = all('[data-open]');
  function showProject(button) {
    const dialog = byId(button.dataset.open);
    if (dialog.open) return;
    if (dialog.id === 'studio') resetStudio();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const button of projectButtons) {
    button.addEventListener('click', () => {
      showProject(button);
      navigation('projects', button.dataset.open);
    });
    byId(button.dataset.open).addEventListener('close', () => {
      if (location.hash === '#' + button.id) {
        history.replaceState(history.state, '', '#projects');
      }
    });
  }
  // Direct links from the directory are not clicks on a project card.
  function openLinkedProject() {
    const button = projectButtons.find(item => location.hash === '#' + item.id);
    for (const dialog of all('dialog')) {
      if (dialog.open && dialog.id !== button?.dataset.open) dialog.close();
    }
    if (!button || byId(button.dataset.open).open) return;
    if (button.closest('article').hidden) {
      selectProjects('all');
    }
    button.focus({preventScroll:true});
    showProject(button);
  }
  window.addEventListener('hashchange', openLinkedProject);
  for (const dialog of all('dialog')) {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
  }

  // The classifier, cart and art controls only use data inside this page.
  const example = byId('example');
  const counts = all('#counts input');
  function classify() {
    const batch = {};
    for (const input of counts) {
      if (input.name === 'accepted') input.max = batch.attempted;
      if (input.name === 'reported') input.max = batch.accepted;
      batch[input.name] = input.valueAsNumber;
      input.nextElementSibling.value = input.value;
    }
    const { actions, attempted, accepted, reported } = batch;
    // Keep only the four bounded demo counts in a local URL fragment.
    const trace = [actions, attempted, accepted, reported].join(',');
    byId('analyze-trace').setAttribute('href', '/lab/analyzer.html#trace=' + trace);
    const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
    const { label: result, votes, k } = TraceModel.predict(batch);
    const empty = actions === 0 && attempted === 0;
    const suggestions = {
      empty: [say('No activity', '操作なし'), say('Increase the number of actions to start the simulation.', '操作数を増やして試してください。')],
      normal: [say('Counts match', '件数が一致'), say('Check event names and values too. A missing event and a duplicate can cancel out.', 'イベント名や値も照合しましょう。欠落と重複が相殺される場合があります。')],
      missing: [say('Check the trigger', '発火条件を確認'), say(plural(actions - attempted, 'fewer send', 'fewer sends') + ' than actions. Check consent and whether the handler ran.', '送信数が操作数より' + (actions - attempted) + '件少なくなっています。同意状態とイベントの発火条件を確認しましょう。')],
      duplicate: [say('Check for repeat sends', '二重送信を確認'), say(plural(attempted - actions, 'extra send', 'extra sends') + '. Check for duplicate listeners or a retry.', '送信数が操作数より' + (attempted - actions) + '件多くなっています。イベントリスナーの二重登録や再送がないか確認しましょう。')],
      transport: [say('Check delivery', '送信結果を確認'), say(plural(attempted - accepted, 'request received', 'requests received') + ' no successful response. Check for failed or blocked requests.', (attempted - accepted) + '件のリクエストに正常な応答がありません。通信が失敗したり、ブロックされたりしていないか確認しましょう。')],
      reporting: [say('Check the report', 'レポートの条件を確認'), say(plural(accepted - reported, 'accepted event is', 'accepted events are') + ' missing from the report. Check the destination, time window and filters.', '正常な応答があったイベントのうち' + (accepted - reported) + '件が集計されていません。送信先、集計期間、フィルターを確認しましょう。')]
    };
    const [title, note] = suggestions[empty ? 'empty' : result];
    byId('prediction').textContent = title;
    byId('reason').textContent = note;
    byId('votes').textContent = empty ? '' : say(votes + ' of ' + k + ' nearest examples agree', '似た事例' + k + '件中' + votes + '件が一致');
  }
  function useExample() {
    const values = example.value.split(',');
    counts.forEach((input, i) => { input.max = 100; input.value = values[i]; });
    classify();
  }
  example.addEventListener('change', useExample);
  byId('counts').addEventListener('input', () => { example.value = ''; classify(); });

  let cart = 0;
  const log = byId('event-list');
  function inspect() {
    const n = Number(log.value);
    const payload = {
      action: n ? 'add_to_cart' : 'view_item',
      payload: { id: 'NOTE-01', quantity: n ? 1 : 0, cartCount: n, currency: 'JPY', cartValue: n * 1200 }
    };
    byId('event-preview').textContent = JSON.stringify(payload, null, 2);
  }
  function showCart() {
    byId('total').value = say(cart + (cart === 1 ? ' item' : ' items'), cart + '点') + ' · ¥' + (cart * 1200).toLocaleString('en-US');
    log.replaceChildren();
    for (let n = cart; n >= Math.max(0, cart - 9); n--) {
      log.add(new Option('#' + (n + 1) + (n ? ' add_to_cart' : ' view_item'), String(n)));
    }
    inspect();
  }
  log.addEventListener('change', inspect);
  byId('add-item').addEventListener('click', () => { cart++; showCart(); });
  byId('reset-cart').addEventListener('click', () => { cart = 0; showCart(); });

  const localized = all('[data-ja]').map(el => [el, el.dataset.en ?? el.textContent]);
  function localize() {
    root.lang = japanese ? 'ja' : 'en';
    for (const [el, en] of localized) el.textContent = say(en, el.dataset.ja);
    label('language', '日本語に切り替え', 'Switch to English');
    label('menu', 'Menu', 'メニュー');
    label('theme', 'Dark mode', 'ダークモード');
    label('navigation', 'Main', 'メイン');
    label('lab-filters', 'Lab filters', 'ラボの絞り込み');
    label('previous', 'Previous form', '前の図形');
    label('next', 'Next form', '次の図形');
    label('sculpture', 'A folded loop made of violet lines', '紫の線で描いた立体的な輪');
    label('composition', 'Generative drawing', '生成した図形');
    document.querySelector('.filters').setAttribute('aria-label', say('Project filters', '作品の絞り込み'));
    for (const button of projectButtons) {
      button.title = say('Try here', 'ここで試す');
    }
    for (const btn of all('.close')) btn.setAttribute('aria-label', say('Close', '閉じる'));
    // Keep the existing adapter's original elements, event handlers and consent semantics.
    const panel = byId('measurement-consent');
    if (panel) {
      label('measurement-consent', 'Analytics consent', '計測への同意');
      const translations = [
        '計測を許可すると、Adobe Analyticsで閲覧や操作を記録し、Adobe Targetで表示内容をテストします。選択は180日間保存されます。拒否してもサイトは利用できます。',
        '計測を許可', '拒否', '詳細と設定'
      ];
      Array.from(panel.children).forEach((el, i) => {
        if (!el.dataset.en) el.dataset.en = el.textContent;
        el.textContent = say(el.dataset.en, translations[i] || el.dataset.en);
      });
    }
    showCart();
    classify();
    document.dispatchEvent(new CustomEvent('portfolio:language'));
  }
  byId('language').addEventListener('click', () => {
    japanese = !japanese;
    if (requestedLanguage || root.dataset.locale) {
      try {
        const url = new URL(location.href);
        url.searchParams.set('lang', japanese ? 'ja' : 'en');
        history.replaceState(history.state,'',url.pathname + url.search + url.hash);
      } catch (_) { /* In-page controls still work on restricted previews. */ }
    }
    pref('language', japanese ? 'ja' : 'en');
    localize();
  });
  function initialize() {
    localize();
    openLinkedProject();
  }
  // The measurement adapter adds the consent UI at DOMContentLoaded.
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else initialize();
})();
