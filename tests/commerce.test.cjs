const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {setup} = require('./measurement.test.cjs');

const html = readFileSync('5.html', 'utf8');
const code = readFileSync('js/commerce.js', 'utf8');
const controls = ['productViewButton', 'cartAddButton', 'checkoutButton', 'purchaseButton'];
function openShop(consent, session = {}) {
  const lab = setup('/5.html', '', consent, undefined, undefined, {session});
  const elements = {};
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
    const el = lab.d.createElement('div');
    const output = {};
    el.querySelector = name => { assert.equal(name, 'output'); return output; };
    el.focus = () => {};
    el.output = output;
    elements[id] = el;
  }
  let ja = false;
  lab.w.LabUI = {text: (en, jp) => ja ? jp : en};
  const document = {
    getElementById: id => elements[id],
    querySelector: selector => {
      assert.equal(selector, 'input[name="demoSize"]:checked');
      return {value: 'XL'};
    },
    addEventListener: lab.d.addEventListener
  };
  vm.runInNewContext(code, {window: lab.w, document});
  function purchase() {
    for (const [index, id] of controls.entries()) {
      assert.equal(elements[id].hidden, false);
      assert.equal(elements.commerceSizes.hidden, index !== 1);
      elements[id].click();
      assert.equal(elements[id].hidden, true);
      assert.equal(elements['commerceEvent' + index].dataset.state, 'done');
    }
    assert.equal(elements.commerceReplay.hidden, false);
    assert.match(elements.commerceSummary.textContent, /LAB-[0-9]+/);
  }
  return {...lab, elements, purchase, switchLanguage() {ja = true; lab.callbacks['lab:language']();}};
}

assert.equal((html.match(/src="\/js\/measurement\.js\?v=809467384310"/g) || []).length, 1);
assert.match(html, /href="\/#lab"/);
assert.match(html, /id="commerce"/);
assert.match(html, /id="catalog"/);
assert.match(html, /id="siteConsentNotice"[\s\S]+?id="consentInButton"[\s\S]+?id="consentOutButton"/);
assert.equal((html.match(/aria-describedby="siteConsentNotice"/g) || []).length, 2);

for (const consent of ['denied', 'pending']) {
  const lab = openShop(consent);
  lab.purchase();
  assert.equal(lab.elements.commerceEvent3.output.textContent, 'Local only');
  assert.equal(lab.hits.length, 0);
  assert.equal(lab.w.adobeDataLayer.length, 0);
  assert.deepEqual(lab.session, {});
  lab.switchLanguage();
  assert.equal(lab.elements.commerceEvent3.output.textContent, '画面内のみ');
  assert.equal(lab.elements.commerceStage.textContent, 'デモ注文完了');
}

const shop = openShop('granted');
shop.start();
shop.flush();
shop.elements.purchaseButton.click(); // Out of order.
assert.equal(shop.hits.length, 1);
shop.purchase();
shop.elements.purchaseButton.click(); // Duplicate click.
assert.equal(shop.hits.length, 5);
assert.deepEqual(shop.hits.slice(1).map(hit => hit.events),
  ['event160,prodView', 'event160,scAdd', 'event160,scCheckout', 'event160,purchase']);
for (const hit of shop.hits.slice(1)) {
  assert.ok(html.includes('<dt>' + hit.events.split(',')[1] + '</dt><dd>' + hit.name + '</dd>'));
  assert.equal(hit.account, 'egeo1xxtsakurailab');
  assert.equal(hit.products, ';LAB-SKU-001;1;19800');
  assert.equal(hit.currencyCode, 'JPY');
  assert.equal(hit.eVar158, 'true');
  assert.equal(JSON.stringify(hit).includes('XL'), false);
}
assert.equal(shop.hits[4].purchaseID, shop.session['signalscope.fixture-order.v1']);
assert.equal(shop.elements.commerceEvent3.output.textContent, 'SDK called');
shop.elements.commerceReplay.click();
shop.purchase();
assert.equal(shop.hits.length, 5);
assert.equal(shop.elements.commerceEvent3.output.textContent, 'Local replay');

const reload = openShop('granted', shop.session);
reload.start();
reload.flush();
reload.purchase();
assert.equal(reload.hits.length, 1);
assert.equal(reload.elements.commerceEvent0.output.textContent, 'Local replay');

const queued = openShop('granted');
queued.purchase();
assert.equal(queued.elements.commerceEvent3.output.textContent, 'Queued');
queued.elements.commerceReplay.click();
queued.purchase();
queued.start();
queued.flush();
assert.equal(queued.hits.length, 5);

const offline = openShop('granted');
delete offline.w.tsMeasurement;
offline.purchase();
assert.equal(offline.elements.commerceEvent3.output.textContent, 'Adapter unavailable');

// The rest of 5.html still goes through SignalScope. Verify it against the real adapter.
const catalog = openShop('denied');
const {w, d, elements} = catalog;
w.location = catalog.location;
d.documentElement.lang = 'en';
d.getElementById = id => elements[id];
const makeElement = d.createElement;
d.createElement = tag => Object.assign(makeElement(tag), {
  append(...nodes) { this.children.push(...nodes); },
  prepend(node) { this.children.unshift(node); }
});
elements['tracking-status'].classList = {toggle() {}};
elements['tracking-log'].prepend = function(node) { this.children.unshift(node); };
const context = {window: w, document: d, URLSearchParams};
vm.runInNewContext(readFileSync('js/validation-tracking.js', 'utf8'), context);
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
elements.dataLayerButton.click();
assert.equal(w.digitalData.user.consent, 'denied');
assert.equal(catalog.hits.length, 0);
elements.consentInButton.click();
assert.equal(w.tsMeasurement.getStatus().consent, 'granted');
catalog.start();
catalog.flush();
elements.searchTerm.value = 'private@example.org';
elements.searchFilter.value = 'zero-result';
elements.searchForm.submit({preventDefault() {}});
assert.equal(catalog.hits.at(-1).name, 'ts:zero_result_search');
assert.ok(!JSON.stringify(catalog.hits).includes('private@example.org'));
elements.routeBButton.click();
assert.equal(catalog.hits.at(-1).eVar160, 'route-b');
elements.consentOutButton.click();
assert.equal(w.tsMeasurement.getStatus().consent, 'denied');
console.log('PASS commerce fixture, consent, local replay, duplicate suppression and adapter fallback');
