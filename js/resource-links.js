(() => {
  'use strict';

  // Resolve the language locally so following a reference is the only network action.
  function localizedURL(href, language) {
    const url = new URL(href);
    if (url.hostname === 'experienceleague.adobe.com') {
      url.pathname = url.pathname.replace(/^\/(?:en|ja)\/docs\//, '/' + language + '/docs/');
    } else if (url.hostname === 'developer.chrome.com') {
      if (language === 'ja') url.searchParams.set('hl', 'ja');
      else url.searchParams.delete('hl');
    } else if (url.hostname === 'www.adobe.com' && /^\/(?:jp\/)?privacy\.html$/.test(url.pathname)) {
      url.pathname = language === 'ja' ? '/jp/privacy.html' : '/privacy.html';
    } else {
      return null; // LinkedIn controls its own language.
    }
    return url.href;
  }

  function localizeResources() {
    const ja = document.documentElement.lang === 'ja';
    const language = ja ? 'ja' : 'en';
    for (const link of document.querySelectorAll('a[target="_blank"][href^="https://"]')) {
      const href = localizedURL(link.href, language);
      let description = ja ? '新しいタブで開く' : 'Opens in a new tab';
      if (href) {
        link.href = href;
        link.hreflang = language;
        description = ja ? '日本語のページを新しいタブで開く' : 'Opens an English page in a new tab';
      }
      // Keep the actual accessible name in the visible label, including when a case changes.
      link.setAttribute('aria-description', description);
      link.title = description;
    }
  }

  document.addEventListener('lab:language', localizeResources);
  document.addEventListener('portfolio:language', localizeResources);
  localizeResources();
})();
