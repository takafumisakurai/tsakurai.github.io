'use strict';

// Offline guard for the portfolio redesign. Only change these pins after
// reviewing an intentional Adobe Tags release against the actual CDN bytes.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { setup } = require('./measurement.test.cjs');
const manifest = JSON.parse(readFileSync('adobe/release-manifest.json', 'utf8'));
const bootstrapHash = '809467384310b7e0565996da8a1a9434e17c595a0a27aa9cd882c0e0fdedfc88';
const libraries = {
  production: {
    url: 'https://assets.adobedtm.com/launch-EN74cf41899d0d4c7b99abec483ec49ebc.min.js',
    sha256: 'a73008d043af754a7b3414da2bd209b2b6ed73311800ad28bb7ac9a08796c5d9'
  },
  development: {
    url: 'https://assets.adobedtm.com/ff8e968de530/5e835208803b/launch-ENda93a2d5c4c846e49f53c387a329297a-development.min.js',
    sha256: '5bd1052ca5a3aeb716734b4c8c45868785b8a90a85a917b6f4c33c42e9676279'
  },
  staging: {
    url: 'https://assets.adobedtm.com/ff8e968de530/5e835208803b/launch-ENf5cd3a80d2b44148839cafa7cbe4bf51-staging.min.js',
    sha256: '4f665ad9f812bf7d20396c99869955dd449d1f2f2d687adb21a03588034a56e7'
  }
};

assert.equal(manifest.launchLibraries.length, 3);
assert.deepEqual(Object.fromEntries(manifest.launchLibraries.map(
  ({ environment, url, sha256 }) => [environment, { url, sha256 }]
)), libraries, 'Reviewed Launch URLs and SHA-256 pins changed');
assert.equal(createHash('sha256').update(readFileSync('js/measurement.js')).digest('hex'), bootstrapHash);
const routes = [
  '/', '/index.html', '/1.html', '/2.html', '/3.html', '/4.html', '/5.html',
  '/customlink/custom_scroll.html', '/Cookie/index.html', '/login/index.html', '/login/home.html',
  '/pdf_embed/index.html', '/pdf_embed/1.html', '/misc/1.html', '/misc/2.html', '/misc/3.html',
  '/docs/index.html', '/sitemap_with_titles.html', '/privacy.html', '/404.html'
];
const bootstrap = `<script src="/js/measurement.js?v=${bootstrapHash.slice(0, 12)}"></script>`;
for (const route of routes) {
  assert.ok(manifest.appMeasurementPages.includes(route), route);
  const html = readFileSync(route.slice(1) || 'index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  assert.ok(head?.includes(bootstrap), `${route} lost its reviewed bootstrap in <head>`);
  assert.equal((html.match(/<script\b[^>]*\bsrc\s*=\s*[^>]*\/js\/measurement\.js\b/gi) || []).length, 1, route);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=\s*[^>]*assets\.adobedtm\.com/i, route);
}
console.log(`PASS reviewed bootstrap and Adobe Launch pins across ${routes.length} routes`);

// Check actual script selection by the loader, independently of the mock
// tracker environment. A public URL parameter must never override production.
const scenarios = [
  ['www.tsakurai.com', '', 'production'],
  ['www.tsakurai.com', '?ts_stage=staging', 'production'],
  ['www.tsakurai.com', '?ts_qa=1', 'production'],
  ['localhost', '', 'development'],
  ['localhost', '?ts_stage=staging', 'staging'],
  ['127.0.0.1', '?ts_stage=production', 'production']
];
for (const [host, query, expected] of scenarios) {
  const a = setup('/', query, 'pending', host, expected);
  a.ready();
  const panel = a.d.getElementById('measurement-consent');
  const [, decline] = panel.children.filter(node => node.tag === 'button');
  assert.equal(panel.hidden, false);
  assert.equal(a.scripts.length, 0);
  decline.click();
  a.rerun();
  assert.equal(a.w.tsMeasurement.allowed(), false);
  assert.equal(a.scripts.length, 0);
  assert.equal(a.hits.length, 0);

  // Return with the saved choice, then opt in through the public consent API.
  const b = setup('/', query, 'denied', host, expected, { storage: a.storage });
  b.ready();
  assert.equal(b.scripts.length, 0);
  b.w.tsMeasurement.setConsent('granted');
  b.rerun();
  b.w.tsMeasurement.setConsent('granted');
  const expectedSrc = libraries[expected].url + '?ts_release=' + manifest.measurementVersion;
  assert.deepEqual(b.scripts.map(tag => tag.src), [expectedSrc], host + query);
  assert.equal(b.scripts[0].async, true);
  assert.equal(b.w.targetGlobalSettings.bodyHidingEnabled, false);

  // An initial banner opt-in must produce the same single request.
  const c = setup('/', query, 'pending', host, expected);
  c.ready();
  c.d.getElementById('measurement-consent').querySelector('button').click();
  assert.deepEqual(c.scripts.map(tag => tag.src), [expectedSrc], host + query);
}
console.log('PASS consent, repeat initialization and environment selection (offline, no CDN requests)');
