'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const read = name => readFileSync(name, 'utf8');
const source = read('js/resource-links.js');
assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|\.cookie|tsMeasurement/);

const labs = ['assistant','attribution','classification','compare','evar','flow','har','identity','profile','segments','xdm','migration','data-view','tags'];
let total = 0;
for (const page of ['index.html','privacy.html','insights.html',...labs.map(id => 'lab/' + id + '.html')]) {
  const html = read(page);
  assert.equal((html.match(/src="\/js\/resource-links\.js"/g) || []).length,1,page);
  const links = [];
  for (const [,attrs,href,body] of html.matchAll(/<a\b([^>]*?\bhref="(https:\/\/[^"]+)"[^>]*)>([\s\S]*?)<\/a>/g)) {
    assert.match(attrs,/target="_blank"/,page);
    assert.match(attrs,/rel="noopener noreferrer"/,page);
    assert.match(body,/↗|#diagonal/,page);
    if (attrs.includes('data-ja=')) assert.match(attrs,/data-ja="[^"]+↗"/,page);
    links.push({href, original:href, setAttribute(key,value){ this[key]=value; }});
  }
  assert.ok(links.length, page);
  total += links.length;
  const events = {};
  const document = {
    documentElement: {lang:'en'},
    querySelectorAll(selector) {
      assert.equal(selector,'a[target="_blank"][href^="https://"]');
      return links;
    },
    addEventListener(type, fn) { events[type] = fn; }
  };
  vm.runInNewContext(source, {document,URL});
  const refresh = events[page === 'index.html' ? 'portfolio:language' : 'lab:language'];
  for (const lang of ['ja','ja','en']) {
    document.documentElement.lang = lang;
    refresh();
    for (const link of links) {
      const expected = lang === 'en' ? link.original : link.original
        .replace('experienceleague.adobe.com/en/docs/', 'experienceleague.adobe.com/ja/docs/')
        .replace('www.adobe.com/privacy.html', 'www.adobe.com/jp/privacy.html')
        .replace('developer.chrome.com/docs/ai/prompt-api','developer.chrome.com/docs/ai/prompt-api?hl=ja');
      assert.equal(link.href,expected,page);
      assert.equal(link.hreflang,link.original.includes('www.linkedin.com/') ? undefined : lang,page);
      assert.match(link['aria-description'],lang === 'ja' ? /新しいタブ/ : /new tab/,page);
    }
  }
}
assert.equal(total,41);
console.log('PASS All 41 external links · secure new tabs, Japanese and English destinations, accessible descriptions');
