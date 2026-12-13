'use strict';

// Called by run.cjs in its isolated, reduced-motion Chrome context. All pages
// and assets are fulfilled from the checkout. No reporting service is used.
const assert = require('node:assert/strict');

function luminance(rgb) {
  const [r,g,b] = rgb.map(channel => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126*r + 0.7152*g + 0.0722*b;
}

function ratio(foreground, background) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a,b)+0.05) / (Math.min(a,b)+0.05);
}

// Only opaque sRGB text over a flat background can be assessed here. Fail
// explicitly if a sampled style changes to a gradient or translucent layer.
async function contrast(page, selectors) {
  const samples = await page.evaluate(selectors => {
    function rgb(color) {
      const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
      if (!match) throw new Error('Unsupported contrast sample: ' + color);
      return match.slice(1).map(Number);
    }
    return selectors.flatMap(selector => {
      const elements = Array.from(document.querySelectorAll(selector));
      if (!elements.length) throw new Error('Missing contrast sample: ' + selector);
      return elements.map(el => {
        if (!el.getClientRects().length || !el.textContent.trim()) {
          throw new Error('No rendered text: ' + selector);
        }
        const style = getComputedStyle(el);
        const size = parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 56/3 && Number(style.fontWeight) >= 700);
        let background;
        for (let layer = el; layer; layer = layer.parentElement) {
          const s = getComputedStyle(layer);
          if (s.opacity !== '1' || s.visibility !== 'visible' || s.backgroundImage !== 'none') {
            throw new Error('Check layered sample manually: ' + selector);
          }
          if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') {
            background = rgb(s.backgroundColor);
            break;
          }
        }
        if (!background) throw new Error('No solid background: ' + selector);
        return {selector,foreground:rgb(style.color),background,minimum:large ? 3 : 4.5};
      });
    });
  }, selectors);
  for (const {selector,foreground,background,minimum} of samples) {
    const value = ratio(foreground,background);
    assert.ok(value >= minimum, page.url()+' '+selector+' contrast '+value+' < '+minimum);
  }
}

async function inspectTree(page, cdp, lang) {
  assert.equal(await page.locator('html').getAttribute('lang'),lang,page.url());
  const {nodes} = await cdp.send('Accessibility.getFullAXTree');
  const tree = nodes.filter(node => !node.ignored);
  const controls = new Set(['button','link','combobox','searchbox','textbox','radio','checkbox','spinbutton']);
  const unnamed = tree.filter(n => controls.has(n.role.value) && !n.name?.value?.trim());
  assert.deepEqual(unnamed.map(n => n.role.value), [], page.url()+' unnamed controls');
  for (const role of ['main','banner']) {
    assert.equal(tree.filter(n=>n.role.value===role).length,1,page.url()+' '+role);
  }
  assert.equal(await page.getByRole('heading',{level:1,name:/\S/}).count(),1,page.url()+' title');
  assert.equal(await page.getByRole('button',{name:lang==='ja'?'サイト内検索':'Search this site',exact:true}).count(),1);
}

async function focused(page, selector) {
  assert.equal(await page.evaluate(s=>document.activeElement.matches(s),selector),true,
    page.url()+' expected focus on '+selector);
}

// Do not focus directly. An offscreen or non-keyboard-reachable control must fail.
async function tabTo(page, selector) {
  for (let i=0;i<28;i++) {
    await page.keyboard.press('Tab');
    const result = await page.evaluate(s => {
      const el = document.activeElement;
      if (!el.matches(s)) return null;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el.closest('.gl-search') || el);
      return rect.bottom > 0 && rect.top < innerHeight && rect.left < innerWidth &&
        rect.right > 0 && style.outlineStyle !== 'none' &&
        style.outlineColor !== 'rgba(0, 0, 0, 0)' && parseFloat(style.outlineWidth) >= 2;
    }, selector);
    if (result !== null) {
      assert.ok(result, page.url()+' check position and focus ring on '+selector);
      return;
    }
  }
  assert.fail(page.url()+' Tab did not reach '+selector);
}

async function search(page, lang) {
  const name = lang==='ja' ? 'サイト内検索' : 'Search this site';
  await tabTo(page,'.site-find');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog',{name,exact:true});
  await dialog.getByRole('searchbox',{name,exact:true}).waitFor();
  await focused(page,'#site-search input');
  await page.keyboard.press('Tab');
  await focused(page,'#site-search .find-close');
  await page.keyboard.press('Shift+Tab');
  await focused(page,'#site-search input');
  await page.keyboard.insertText('HAR');
  assert.match(await dialog.getByRole('status').innerText(),lang==='ja'?/件/:/result/i);
  await page.keyboard.press('ArrowDown');
  await focused(page,'#site-search a.is-current');
  await contrast(page,['.find-count','.find-match.is-current span','.find-match.is-current small']);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await focused(page,'.site-find');
}

async function accessibility(page) {
  const origin = new URL(page.url()).origin;
  const cdp = await page.context().newCDPSession(page);
  async function open(route,lang) {
    const response = await page.goto(origin+route);
    assert.equal(response.status(),200,route);
    await inspectTree(page,cdp,lang);
  }
  try {
    await cdp.send('Accessibility.enable');
    await open('/?lang=en','en');
    await tabTo(page,'.skip');
    await contrast(page,['.skip','.summary','.hero .primary span','#clock','.hero em']);
    await search(page,'en');
    const initialTheme = await page.locator('#theme').getAttribute('aria-pressed');
    await tabTo(page,'#theme');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#theme').getAttribute('aria-pressed'),String(initialTheme!=='true'));
    await contrast(page,['.summary','.hero .primary span','#clock','.hero em']);
    if (await page.locator('#menu').isVisible()) {
      await tabTo(page,'#menu');
      await page.keyboard.press('Enter');
      await focused(page,'#navigation a:first-child');
      assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Escape');
      await focused(page,'#menu');
      assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'false');
    }

    await open('/ja/','ja');
    await search(page,'ja');
    const guide = ['.hero .primary','.hero em','.hero h1 + p','.hero .lab-kicker'];
    await contrast(page,guide);
    await tabTo(page,'#lab-theme');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#lab-theme').getAttribute('aria-pressed'),initialTheme);
    await contrast(page,guide);

    await open('/lab/qa.html?lang=ja','ja');
    await contrast(page,['#qa-counts b','#qa-csv','#qa-format','#qa-list .lab-kicker']);
    await tabTo(page,'.lab-skip');
    await page.keyboard.press('Enter');
    await focused(page,'main');
    await tabTo(page,'#qa-open');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#qa-open').getAttribute('aria-pressed'),'true');
    await tabTo(page,'#qa-list select');
    await page.keyboard.press('Tab');
    await focused(page,'#qa-list summary');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await focused(page,'#qa-list textarea');
    await page.locator('#qa-list details[open]').getByRole('textbox',{name:/メモ/}).waitFor();

    await open('/lab/troubleshoot.html?lang=en','en');
    await tabTo(page,'#tr-options [data-next="missing"]');
    await page.keyboard.press('Enter');
    await focused(page,'#tr-title');
    await open('/lab/har.html?lang=ja','ja');
    await contrast(page,['.lab-intro h1','.lab-intro .lab-kicker']);
    await open('/glossary.html?lang=ja','ja');
    await contrast(page,['main h1','#gl-count','#gl-topics [aria-pressed=true]']);
    await tabTo(page,'#gl-query');
    const initialCount = await page.locator('#gl-count').innerText();
    await page.keyboard.insertText('ECID');
    assert.notEqual(await page.locator('#gl-count').innerText(),initialCount);
    await page.locator('#ecid').waitFor();
    await tabTo(page,'#gl-reset');
    await page.keyboard.press('Enter');
    await focused(page,'#gl-query');
    assert.equal(await page.locator('#gl-count').innerText(),initialCount);
    console.log('PASS sampled keyboard, Chrome accessibility tree and text contrast checks.');
  } finally {
    await cdp.detach();
  }
}

module.exports = accessibility;

// Run the reference calculations independently on a host without Chrome.
if (require.main === module) {
  const white = [255,255,255], black = [0,0,0], gray = [119,119,119];
  assert.equal(ratio(white,black),21);
  assert.equal(ratio(gray,gray),1);
  assert.equal(ratio(gray,white),ratio(white,gray));
  assert.ok(ratio(gray,white)<4.5 && ratio([118,118,118],white)>4.5);
  console.log('PASS contrast reference calculations only. For browser checks run tests/e2e/run.cjs.');
}
