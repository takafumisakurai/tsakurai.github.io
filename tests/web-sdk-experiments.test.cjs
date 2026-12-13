const {webSDK} = require('./adapter-sources.cjs');
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('lab/web-sdk.html', 'utf8');
const experiments = fs.readFileSync('js/web-sdk-experiments.js', 'utf8');
const adapter = fs.readFileSync('js/web-sdk-lab.js', 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function setup(hash="") {
  const events = () => ({ addEventListener(type, fn) { this[type] = fn; } });
  const fields = {};
  for (const [tag, id] of html.matchAll(/<[^>]*\sid="([^"]+)"[^>]*>/g)) {
    assert.ok(!fields[id], 'duplicate id ' + id);
    fields[id] = { ...events(), value: tag.match(/value="([^"]+)"/)?.[1] || '' };
  }
  const modes = Array.from(html.matchAll(/<input [^>]*name="sdk-mode"[^>]*value="([^"]+)"[^>]*>/g),
    ([tag, value]) => ({ ...events(), value, checked: tag.includes('checked') }));
  function select(name) {
    for (const input of modes) input.checked = input.value === name;
    modes.find(input => input.checked).change();
  }

  let japanese = false;
  const calls = [], scripts = [], writes = [];
  const window = {
    ...events(), LabUI: { text: (en, ja) => japanese ? ja : en }
  };
  const document = {
    ...events(),
    getElementById: id => fields[id],
    querySelectorAll: () => modes,
    querySelector: () => modes.find(input => input.checked),
    createElement: () => ({}),
    head: { appendChild(s) {
      scripts.push(s.src);
      window.alloy = (cmd, payload) => {
        calls.push({ cmd, payload });
        return Promise.resolve();
      };
      s.onload();
    } }
  };
  const context = vm.createContext({
    window, document, URLSearchParams, URL,
    localStorage: {
      getItem() { return writes.at(-1); },
      setItem(key, value) { writes.push(value); }
    },
    location: { hash, origin: 'https://www.tsakurai.com', search: '?secret=do-not-copy' }
  });
  vm.runInContext(adapter, context);
  vm.runInContext(fs.readFileSync('js/receipt-sample.js','utf8'),context);
  vm.runInContext(experiments, context);
  const field = name => fields['sdk-' + name];
  const change = (name, value) => {
    field(name).value = String(value);
    field(name).input();
  };
  return {
    fields, field, change, select, calls, scripts, writes,
    preview: () => JSON.parse(field('draft').textContent).xdm,
    translate() { japanese = true; document['lab:language'](); }
  };
}

test('the dedicated adapter and diagnostics stay isolated and precede the preview', () => {
  const scripts = Array.from(html.matchAll(/<script [^>]*src="([^"]+)"/g), m => m[1]);
  assert.deepEqual(scripts, [
    webSDK, '/js/lab-status.js?v=20260913-1',
    '/js/lab-shell.js', '/js/receipt-sample.js', '/js/web-sdk-experiments.js', '/js/discovery.js'
  ]);
  assert.doesNotMatch(experiments, /\b(?:alloy|fetch|XMLHttpRequest|sendBeacon|cookie|localStorage|sessionStorage|innerHTML|location)\b/);
  assert.match(html, /href="\/lab\/target\/"/);
});

test('page and custom XDM previews use local text and reject invalid numbers', () => {
  const { select, change, preview, field } = setup();
  const literal = '<img src=x onerror=alert(1)> " & 日本語';
  change('page-name', literal);
  assert.equal(preview().eventType, 'web.webpagedetails.pageViews');
  assert.deepEqual(preview().web.webPageDetails, {
    name: literal, URL: 'https://example.org/projects/', pageViews: { value: 1 }
  });
  change('page-name', '  ');
  assert.equal(preview(), undefined);
  select('custom');
  assert.equal(field('page').hidden, true);
  assert.equal(field('custom').hidden, false);
  change('event-name', '  report.open  ');
  change('event-value', 32);
  assert.equal(preview().eventType, 'report.open');
  assert.equal(preview()._experience.analytics.event1to100.event1.value, 32);
  for (const value of ['', 0, 1.1, 1000, 'NaN']) {
    change('event-value', value);
    assert.equal(preview(), undefined);
  }
});

test('50% generates a single event until reset, including after switching modes', () => {
  const { select, change, preview, field, translate } = setup();
  select('scroll');
  change('depth', 49);
  assert.equal(preview(), undefined);
  change('depth', 50);
  const first = preview();
  assert.equal(first.eventType, 'article.scroll50');
  assert.equal(first._experience.analytics.event1to100.event2.value, 1);
  for (const depth of [42, 95, 0]) {
    change('depth', depth);
    assert.deepEqual(preview(), first);
  }
  select('page');
  select('scroll');
  translate();
  assert.deepEqual(preview(), first);
  assert.match(field('feedback').textContent, /1 件/);
  field('reset').click();
  assert.equal(preview(), undefined);
  assert.equal(field('position').textContent, '0%');
});

test('FPID and offer simulations reset on reload and never load a library or save data', () => {
  const { field, scripts, calls, writes, translate } = setup();
  assert.equal(field('id').textContent, 'DEMO-001');
  field('return').click();
  assert.equal(field('id').textContent, 'DEMO-001');
  assert.match(field('visit').textContent, /Visit 2/);
  field('expire').click();
  assert.equal(field('expire').disabled, true);
  field('return').click();
  assert.equal(field('id').textContent, 'DEMO-002');
  field('swap').click();
  translate();
  assert.equal(field('variant').textContent, 'B');
  assert.match(field('swap').textContent, /A 案/);
  assert.equal(field('id').textContent, 'DEMO-002');
  assert.deepEqual([scripts, calls, writes], [[], [], []]);
  const reloaded = setup();
  assert.equal(reloaded.field('id').textContent, 'DEMO-001');
  assert.equal(reloaded.field('variant').textContent, 'A');
});

test('consenting sends only the existing fixed page view and explicit test click', async () => {
  const { fields, field, select, change, calls, scripts, writes } = setup();
  change('page-name', 'private-draft');
  select('custom');
  change('event-name', 'private-event');
  assert.deepEqual([scripts, calls, writes], [[], [], []]);
  fields.allow.click();
  await tick();
  const sent = () => calls.filter(call => call.cmd === 'sendEvent').map(call => call.payload);
  assert.equal(sent().length, 1);
  change('event-value', 42);
  select('scroll');
  change('depth', 51);
  field('swap').click();
  field('return').click();
  await tick();
  assert.equal(sent().length, 1);
  fields.test.click();
  await tick();
  assert.deepEqual(sent().map(payload => payload.data.__adobe.analytics.events), ['event151', 'event160']);
  assert.doesNotMatch(JSON.stringify(calls), /private-|DEMO-|do-not-copy|scroll50/);
  assert.equal(writes.length, 1);
  assert.equal(scripts.length, 1);
});

test('Web SDK receipt preview reads only fixed migration samples without sending orders', async () => {
  const {field,fields,preview,select,translate,calls,scripts,writes}=setup('#M103');
  assert.equal(preview().commerce.order.purchaseID,'M103');
  assert.equal(preview().productListItems[0].priceTotal,4800);
  assert.equal(preview()._experience.analytics.customDimensions.eVars.eVar5,'express');
  field('order').value='M101';
  field('order').change();
  assert.equal(preview().commerce.order.purchaseID,'M101');
  assert.equal(field('mapper').href,'/lab/xdm.html#M101');
  assert.equal(field('migration').href,'/lab/migration.html#M101');
  translate();
  assert.match(field('feedback').textContent,/修正例/);
  assert.deepEqual([calls,scripts,writes],[[],[],[]]);
  fields.allow.click();
  await tick();
  select('page');
  select('receipt');
  assert.equal(calls.filter(c=>c.cmd==='sendEvent').length,1);
  assert.doesNotMatch(JSON.stringify(calls),/M10[1-3]|NB01|PN07|purchaseID/);
  assert.ok(setup('#M101extra').preview().web);
});
