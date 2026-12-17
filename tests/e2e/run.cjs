'use strict';

// From the repository root (Node 20+, Google Chrome):
//   npm ci --prefix tests/e2e --ignore-scripts --no-audit --no-fund
//   node tests/e2e/run.cjs
// Use --fixtures to check only the local assets, without launching Chrome.
// The runner supplies Chrome. Fulfil requests directly from this checkout so
// neither the website nor Adobe services receive test visits or form data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const accessibility = require('./accessibility.cjs');
const path = require('node:path');
const root = fs.realpathSync(path.resolve(__dirname, '../..'));
let origin = 'http://127.0.0.1:4173';
const extraReports = ['evar','classification','compare','profile','attribution','tags','migration','data-view','segments']
  .map(id => '/lab/' + id + '.html');
const deferredPages = ['/1.html','/2.html','/3.html','/4.html','/Cookie/index.html'];
const routes = [
  ...deferredPages, '/advanced.html', '/5.html', '/lab/web-sdk.html', '/sitemap_with_titles.html', '/ja/lab/evar.html',
  ...extraReports, '/cases.html', '/glossary.html', '/lab/har.html', '/lab/har-diff.html',
  '/', '/ja/', '/lab/incident.html', '/ja/lab/incident.html', '/lab/assistant.html',
  '/lab/evaluator.html', '/lab/reconcile.html', '/health.html', '/reference.html',
  '/lab/qa.html', '/traffic.html', '/lab/troubleshoot.html', '/changelog.html'
];

function fixture(url) {
  assert.equal(url.origin, origin);
  const name = decodeURIComponent(url.pathname);
  const file = fs.realpathSync(path.join(root, name, name.endsWith('/') ? 'index.html' : ''));
  assert.ok(file.startsWith(root + path.sep) && !path.relative(root,file).split(path.sep).some(p=>p.startsWith('.')));
  assert.match(file, /\.(?:html|js|json|css|woff2?|png|jpe?g|svg|ico|webp)$/i);
  return file;
}

function checkFixtures() {
  for (const route of routes) {
    const url = new URL(route, origin);
    const html = fs.readFileSync(fixture(url), 'utf8');
    assert.match(html, /<h1\b/, route);
    for (const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
      if (!/^<script\b|rel=["'](?:stylesheet|icon)["']/i.test(tag[0])) continue;
      const src = tag[0].match(/(?:href|src)=["']([^"']+)["']/i);
      if (src && !src[1].startsWith('data:')) fixture(new URL(src[1],url));
    }
  }
  console.log('Fixtures available:', routes.length, 'pages plus their local styles and scripts.');
}

async function checkNotice(page) {
  const notice = page.locator('body > footer .site-disclaimer');
  assert.equal(await notice.count(), 1, page.url());
  assert.ok(await notice.isVisible(), page.url());
  const lang = await page.locator('html').getAttribute('lang');
  assert.match(await notice.innerText(), lang === 'ja' ? /特定の企業・団体の公式サイトではありません/ :
    /not an official website of any company or organization/, page.url());
}

async function layout(page) {
  await page.locator('h1').first().waitFor();
  await checkNotice(page);
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  assert.ok(overflow <= 1, page.url() + ' overflows by ' + overflow + 'px');
}

async function visit(page, route) {
  const response = await page.goto(origin + route);
  assert.equal(response.status(), 200, route);
  await layout(page);
}

async function follow(page, selector, destination) {
  await page.locator(selector).click();
  await page.waitForURL(url => url.pathname === destination);
  await layout(page);
}

async function caseStudy(page) {
  await visit(page, '/');
  const rootElement = page.locator('html');
  assert.equal(await rootElement.getAttribute('data-measurement-consent'), 'pending');
  await page.getByRole('button',{name:'Decline', exact:true}).click();
  assert.equal(await rootElement.getAttribute('data-measurement-consent'), 'denied');
  await page.reload();
  assert.equal(await rootElement.getAttribute('data-measurement-consent'), 'denied');
  await page.getByRole('button',{name:'Search this site'}).click();
  const search = page.getByRole('searchbox');
  for (const [term, target] of [['FPID','/lab/web-sdk.html#fpid-title'],['フォーム','/5.html#form']]) {
    await search.fill(term);
    await page.locator('#site-search a[href="' + target + '"]').waitFor();
  }
  await search.press('Escape');
  await page.locator('#site-search').waitFor({state:'hidden'});
  await follow(page,'.hero .primary','/lab/incident.html');
  const next = () => page.locator('#ic-next').click();
  const count = () => page.locator('#ic-count b').innerText();
  assert.equal(await count(), '83');
  await next();
  await page.getByRole('radio', {name:/excluded express checkout/}).check();
  await next();
  await next();
  assert.match(await page.locator('#ic-feedback').innerText(), /missing/);
  await page.locator('input[name="express"]').check();
  assert.equal(await count(), '100');
  await next();
  const evidence = await page.locator('#ic-work').innerText();
  assert.match(evidence, /100 \/ 100/);
  assert.match(evidence, /¥381,700 \/ ¥381,700/);
  await next();
  await page.locator('input[name="claim0"]').check();
  await page.locator('input[name="claim2"]').check();
  await next();
  assert.match(await page.locator('#ic-work .ic-evidence').innerText(), /All 100 orders were confirmed/);
  await follow(page,'#ic-work a','/lab/assistant.html');
  assert.equal(await page.locator('#phase').inputValue(), '2');
  await page.locator('#phase').selectOption('1');
  await follow(page,'#evaluate','/lab/evaluator.html');
  assert.equal(await page.locator('#review-stage').inputValue(), '2');
  assert.equal(await page.locator('[data-review="purchase"]').getAttribute('aria-pressed'), 'true');
}

async function featuredHome(page) {
  await visit(page, '/');
  const projects = page.locator('[data-category]:visible');
  const labs = page.locator('[data-lab]:visible');
  async function checkSelection(filter, scope, projectCount, labCount) {
    assert.equal(await page.locator('[data-filter][aria-pressed=true]').getAttribute('data-filter'), filter);
    assert.equal(await page.locator('[data-scope][aria-pressed=true]').getAttribute('data-scope'), scope);
    assert.equal(await projects.count(), projectCount);
    assert.equal(await labs.count(), labCount);
    await layout(page);
  }
  await checkSelection('featured', 'featured', 3, 6);
  await page.locator('[data-filter=all]').click();
  await page.locator('[data-scope=all]').click();
  await checkSelection('all', 'all', 9, 23);
  await page.locator('[data-filter=visual]').click();
  await page.locator('[data-scope=models]').click();
  await checkSelection('visual', 'models', 1, 9);
  assert.ok(await projects.locator('#signal-studio').isVisible());
  assert.equal(await page.locator('[data-lab][data-group=models]:visible').count(), 9);
  await page.locator('[data-filter=featured]').click();
  await page.locator('[data-scope=featured]').click();
  await page.locator('#language').click();
  await checkNotice(page);
  assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
  await checkSelection('featured', 'featured', 3, 6);
  const dimensions = await page.evaluate(() => {
    const top = id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
    return {width:innerWidth, height:document.documentElement.scrollHeight,
      projects:top('projects'), insights:top('insights'), lab:top('lab')};
  });
  console.log('Japanese homepage layout', JSON.stringify(dimensions));
  assert.ok(dimensions.projects < dimensions.insights && dimensions.insights < dimensions.lab);
  for (const href of ['/ja/insights/web-sdk-purchase.html', '/ja/insights/classification-history.html',
    ...[3,5,15].map(minutes=>'/start.html?lang=ja#tour-'+minutes)]) {
    assert.ok(await page.locator('main a[href="' + href + '"]:visible').count(), href);
  }

  await follow(page, 'a[href="/start.html?lang=ja#tour-5"]', '/start.html');
  await page.locator('#tour-5:visible').waitFor();
  assert.equal(await page.locator('[data-min="5"]').getAttribute('aria-pressed'),'true');

  // A shared project URL must reveal the card so focus has somewhere to return.
  await page.goto(origin + '/?lang=ja#signal-studio');
  await page.locator('#studio[open]').waitFor();
  assert.ok(await projects.locator('#signal-studio').isVisible());
  await page.locator('#studio .close').click();
  await page.waitForURL(url => url.hash === '#projects');
  await page.locator('#language').click();
  await checkNotice(page);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
}

async function downloadCSV(page, selector) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  assert.match(download.suggestedFilename(), /\.csv$/i);
  assert.equal(await download.failure(), null);
  return fs.readFileSync(await download.path(), 'utf8');
}

async function exportReport(page) {
  for (const route of [...extraReports,'/lab/reconcile.html#express']) {
    await visit(page, route);
    await page.locator('#lab-report summary').click();
    await page.locator('#lr-preview table').nth(1).waitFor();
    await layout(page);
  }
  for (const total of [83,100]) {
    if (total === 100) await page.locator('#rc-express').check();
    assert.equal(await page.locator('#rc-ok').innerText(), String(total));
    const file = await downloadCSV(page,'#lab-csv');
    assert.ok(file.split(/\r?\n/).some(line => line.includes('"Matched"') && line.includes('"'+total+'"')),
      'Export must reflect the current matched order count ' + total);
  }
}

async function dashboard(page) {
  await visit(page,'/health.html');
  const workspace = page.locator('#health-ledger details[data-check="workspace"]');
  const routing = page.locator('#health-ledger details[data-check="routing"]');
  await routing.locator('summary').waitFor();
  await workspace.locator('summary').click();
  await workspace.locator('.check-result[data-state="observed"]').waitFor();
  await page.locator('#health-open').click();
  await routing.waitFor({state:'hidden'});
  await workspace.waitFor({state:'hidden'});
  await page.locator('#health-empty').waitFor();
  await page.locator('#health-all').click();
  await workspace.waitFor();
  await page.locator('#health-empty').waitFor({state:'hidden'});
  await visit(page,'/reference.html');
  await page.locator('#ref-query').fill('eVar154');
  await page.locator('#eVar154 summary').click();
  assert.match(await page.locator('#eVar154 .ref-more').innerText(), /ts\.placement/);
  await visit(page,'/lab/qa.html');
  await page.locator('#qa-list select').first().selectOption('pass');
  assert.equal(await page.locator('#qa-progress').evaluate(el=>el.value), 1);
  await page.locator('#qa-list summary').first().click();
  await page.locator('#qa-list textarea').first().fill('Synthetic test evidence');
  const saved = await downloadCSV(page,'#qa-csv');
  assert.match(saved, /Synthetic test evidence/);
  await page.locator('#qa-clear').click();
  await page.locator('#qa-confirm').click();
  assert.equal(await page.locator('#qa-progress').evaluate(el=>el.value), 0);
  await page.locator('#qa-file').setInputFiles({
    name:'review.csv', mimeType:'text/csv', buffer:Buffer.from(saved)
  });
  await page.locator('#qa-comparison').waitFor();
  assert.equal(await page.locator('#qa-list textarea').first().inputValue(),'Synthetic test evidence');
  await page.locator('#qa-jump-W4').click();
  assert.match(await page.locator('#qa-list select:focus').getAttribute('aria-label'),/Web SDK/);
  await page.locator('#qa-list select:focus').selectOption('pass');
  assert.equal(await page.locator('#qa-progress').evaluate(el=>el.value),2);
  await visit(page,'/traffic.html');
  await page.locator('#tr-source').selectOption('search');
  assert.equal(await page.locator('#tr-count').innerText(),'72');
  await page.locator('#tr-file').setInputFiles({
    name:'sample.csv', mimeType:'text/csv',
    buffer:Buffer.from('eVar154,eVar155,event152\nhero,incident,9\nprojects,incident,1\n')
  });
  await page.locator('#tr-reset').waitFor();
  assert.equal(await page.locator('#tr-count').innerText(), '10');
  await page.locator('#tr-reset').click();
  await visit(page,'/lab/troubleshoot.html');
  for (const id of ['missing','consented','skipped']) {
    await page.locator('#tr-options [data-next="'+id+'"]').click();
  }
  await page.locator('#tr-actions a[href^="/lab/tags.html"]').waitFor();
  await page.locator('#tr-reset').click();
  await page.locator('#tr-options [data-next="missing"]').waitFor();
  await visit(page, '/changelog.html');
  for (const slug of ['trace-classifier','event-inspector','signal-studio','target-feed-validator']) {
    await visit(page, '/projects/'+slug+'.html');
    await follow(page,'.project-intro a.lab-button','/');
    const id = await page.locator('#'+slug).getAttribute('aria-controls');
    await page.locator('#'+id+'[open] .project-share[href="/projects/'+slug+'.html"]').waitFor();
  }
}

async function reading(page) {
  await visit(page, '/ja/');
  const contact = page.locator('#about a');
  assert.equal(await contact.count(),1);
  assert.equal(await contact.getAttribute('href'),'https://www.linkedin.com/in/stakafumi');
  await follow(page, 'main a[href="/ja/insights.html"]', '/ja/insights.html');
  await follow(page, 'main a[href="/ja/insights/web-sdk-purchase.html"]', '/ja/insights/web-sdk-purchase.html');
  await follow(page, '#lab-language', '/insights/web-sdk-purchase.html');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await follow(page, '#lab-language', '/ja/insights/web-sdk-purchase.html');
  await follow(page, 'article a[href*="#sim1."]', '/ja/lab/migration.html');
  assert.match(await page.locator('.lr-replay').innerText(), /適用しました/);
  await page.goto(origin + '/insights.html?lang=ja#people');
  await page.waitForURL(origin + '/ja/insights.html#people');
  await page.locator('#people[open]').waitFor();
  await layout(page);
}

async function japanese(page) {
  await reading(page);
  const localized = () => page.locator('html[lang="ja"]').waitFor();
  await visit(page,'/ja/');
  await localized();
  await follow(page,'.hero .primary','/ja/lab/incident.html');
  await localized();
  assert.match(await page.locator('h1').innerText(), /17件/);
  await page.locator('#ic-next').click();
  await page.getByRole('radio', {name:/簡易購入/}).waitFor();
  await layout(page);
  for (const route of ['/?lang=ja','/lab/incident.html?lang=ja']) {
    await visit(page, route);
    await localized();
  }
}

async function navigation(page) {
  // A fresh URL can request Japanese without saving a language preference.
  await visit(page,'/ja/lab/incident.html');
  await follow(page,'footer a[href^="/sitemap_with_titles.html"]','/sitemap_with_titles.html');
  assert.equal(await page.locator('html').getAttribute('lang'),'ja');
  assert.match(await page.title(),/サイトマップ/);
  for (const route of deferredPages) {
    await visit(page,route+'?lang=ja');
    const button=page.getByRole('button',{name:'サイト内検索',exact:true});
    assert.equal(await button.count(),1,route);
    await button.click();
    const search=page.getByRole('searchbox',{name:'サイト内検索'});
    await search.fill('FPID');
    await page.locator('#site-search a[href="/lab/web-sdk.html?lang=ja#fpid-title"]').waitFor();
    await search.press('Escape');
    await page.keyboard.press('Control+k');
    await search.waitFor();
    await search.press('Escape');
    assert.equal(await page.locator('#site-search').count(),1);
    if (route==='/4.html') {
      await follow(page,'.test-nav a[href^="5.html"]','/5.html');
      const url=new URL(page.url());
      assert.equal(url.searchParams.get('lang'),'ja');
      assert.equal(url.searchParams.get('aa_from'),'4.html');
      assert.equal(url.hash,'#catalog');
    }
  }
  await visit(page,'/lab/migration.html?lang=ja&cid=private#M103');
  await follow(page,'#mig-web','/lab/web-sdk.html');
  assert.equal(new URL(page.url()).search,'?lang=ja');
  assert.equal(new URL(page.url()).hash,'#M103');
  assert.equal(await page.locator('#sdk-order').inputValue(),'M103');
  assert.equal(await page.locator('html').getAttribute('lang'),'ja');
  await follow(page,'#sdk-mapper','/lab/xdm.html');
  assert.equal(await page.locator('html').getAttribute('lang'),'ja');
  assert.equal(new URL(page.url()).hash,'#M103');
}

async function qaProject(page) {
  // Test A3 in its own tab to keep the QA routing flag out of other journeys.
  // The context already declined measurement. No Adobe SDK is needed.
  const qa=await page.context().newPage();
  qa.setDefaultTimeout(7000);
  try {
    await visit(qa,'/?ts_qa=1&lang=ja');
    const work=qa.getByRole('region',{name:'主な作品'});
    const card=work.getByRole('link',{name:'Technical Support Lab',exact:true});
    assert.equal(await card.getAttribute('data-project'),'incident');
    const target=origin+'/lab/incident.html?lang=ja';
    assert.equal(await card.evaluate(el=>el.href),target);
    // A browser-created background tab need not have window.opener.
    // Observe the new page at context level, then verify both tabs.
    const [lab]=await Promise.all([
      qa.context().waitForEvent('page',{timeout:7000}),
      card.locator('.project-title').click({modifiers:['ControlOrMeta']})
    ]);
    try {
      // Chrome can first report the opener or an empty document in the new
      // tab. Wait for the actual document and its localized heading.
      await lab.waitForURL(url=>url.origin+url.pathname+url.search===target,
        {waitUntil:'domcontentloaded',timeout:7000});
      await lab.getByRole('heading',{level:1,name:'消えた17件の注文'}).waitFor({timeout:7000});
      assert.equal(await lab.locator('html').getAttribute('lang'),'ja');
      assert.equal(new URL(qa.url()).pathname,'/');
      assert.equal(await qa.locator('html').getAttribute('data-measurement-consent'),'denied');
    } catch (error) {
      console.error('QA source and resulting tab',qa.url(),lab.url());
      throw error;
    } finally { await lab.close(); }
  } finally { await qa.close(); }
}

async function notices(page) {
  await visit(page, '/login/index.html');
  await visit(page, '/404.html');
  await visit(page, '/advanced.html#ja/home');
  assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
  await page.locator('#language').click();
  await page.locator('html[lang="en"]').waitFor();
  await checkNotice(page);
}

async function replayLinks(page) {
  const hash='#sim1.evar.first.never.last.visit.next.1';
  await visit(page,'/lab/evar.html?lang=ja&cid=private'+hash);
  assert.match(await page.title(),/eVarの配分と有効期限/);
  // Force manual copy so the test never touches the system clipboard.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await page.locator('#lab-share').click();
  const link=page.locator('#lr-link');
  await link.waitFor();
  const restored=new URL(await link.inputValue());
  assert.equal(restored.href,origin+'/ja/lab/evar.html'+hash);
  await visit(page,restored.pathname+restored.hash);
  assert.equal(await page.locator('#ev-a-allocation').inputValue(),'first');
  assert.equal(await page.locator('#ev-a-expiry').inputValue(),'never');
  assert.match(await page.title(),/eVarの配分と有効期限/);
  await page.locator('#lab-language').click();
  await checkNotice(page);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.match(await page.title(),/Analytics Simulator/);
  assert.equal(new URL(page.url()).hash,hash);
  await follow(page,'footer a[href^="/sitemap_with_titles.html"]','/sitemap_with_titles.html');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(new URL(page.url()).search,'?lang=en');
}

async function investigations(page) {
  await visit(page,'/cases.html?lang=ja#search-ime');
  await page.locator('#try-search').click();
  const input=page.locator('#site-search input');
  assert.equal(await input.inputValue(),'二重計上');
  await page.locator('#site-search a[href="/lab/case-study.html?lang=ja#duplicate"]').waitFor();
  await input.dispatchEvent('keydown',{key:'Escape',isComposing:true,bubbles:true});
  await input.waitFor();
  await input.fill('zzzxyznoresult');
  await input.press('Escape');
  await input.waitFor({state:'hidden'});
  await visit(page,'/glossary.html?lang=ja');
  await follow(page,'a[href="/reference.html?lang=ja#event152"]','/reference.html');
  await page.locator('#event152[open]').waitFor();
  await follow(page,'a[href="/lab/har.html?lang=ja#spec"]','/lab/har.html');
  const summary=await page.locator('#har-spec-status').innerText();
  assert.match(summary,/1 \/ 4/);
  assert.match(summary,/4 \/ 4/);
  for (const state of ['missing','different','repeat']) {
    await page.locator('#har-spec [data-state="'+state+'"]').first().waitFor();
  }
  const report=await downloadCSV(page,'#har-export');
  assert.match(report,/eVar155/);
  assert.doesNotMatch(report,/https?:|cookie|visitorID|postData/i);
  await visit(page,'/lab/troubleshoot.html?lang=ja#cross');
  for (const path of [['dataset','empty','connection','mapping'],['dataset','complete','panel','segment']]) {
    if (path[1]==='complete') await page.locator('#tr-other').click();
    for(const choice of path) await page.locator('#tr-choices [data-choice="'+choice+'"]').click();
    await page.locator('#tr-result').waitFor();
    await layout(page);
  }
  await visit(page,'/health.html?lang=ja#history');
  await page.locator('#health-releases button').filter({hasText:'PR #23'}).click();
  assert.match(await page.locator('#health-matrix').innerText(),/導入前/);
  await page.locator('#health-releases button').filter({hasText:'PR #24'}).click();
  assert.equal(await page.locator('#health-matrix .changed').count(),2);
  await page.locator('#health-releases button').filter({hasText:'PR #25'}).click();
  assert.equal(await page.locator('#health-matrix .changed').count(),0);
  await visit(page,'/lab/evar.html?lang=ja#sim1.evar.first.never.last.visit.next.1');
  assert.equal(await page.locator('#ev-a-allocation').inputValue(),'first');
  assert.equal(await page.locator('#ev-a-expiry').inputValue(),'never');
  assert.match(await page.locator('.lr-replay').innerText(),/適用しました/);
  await layout(page);
}

// Chrome can start a Ctrl+click navigation before the new target is attached
// to Playwright. Serve only this local landing page and its static assets for
// that first request. Keep the normal route guard on the full browser context.
function incidentServer() {
  const landing='/lab/incident.html?lang=ja';
  const html=fs.readFileSync(fixture(new URL(landing,origin)),'utf8');
  const files=new Map([[landing,['text/html',html]]]);
  const types={js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
  for(const [,url,extension] of html.matchAll(/(?:src|href)="(\/(?:js|css|image)\/[\w.-]+\.(js|css|svg)(?:\?[^"]*)?)"/g)) {
    files.set(url,[types[extension],fs.readFileSync(fixture(new URL(url,origin)))]);
  }
  return require('node:http').createServer((req,res)=>{
    const entry=files.get(req.url);
    if (req.method!=='GET' || !entry) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':entry[0]+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(entry[1]);
  });
}

async function main() {
  checkFixtures();
  if (process.argv.includes('--fixtures')) return;
  const {chromium} = require('playwright-core');
  const browser = await chromium.launch({channel:'chrome', headless:true, chromiumSandbox:true});
  const failures = [];
  const server=incidentServer();
  try {
    await new Promise((resolve,reject)=>{
      server.once('error',reject);
      server.listen(0,'127.0.0.1',resolve);
    });
    origin='http://127.0.0.1:'+server.address().port;
    for (const viewport of [{width:1366,height:850},{width:390,height:844}]) {
      const context = await browser.newContext({viewport, locale:'en-US', reducedMotion:'reduce', serviceWorkers:'block'});
      const problems = [];
      await context.routeWebSocket('**/*', socket => {
        problems.push('Unexpected WebSocket');
        socket.close();
      });
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        try {
          assert.equal(request.method(),'GET');
          // The two legacy demo icons are decorative fixtures. Respond
          // locally to their exact URLs while continuing to reject all egress.
          if (request.resourceType()==='image' && [
            'https://upload.wikimedia.org/wikipedia/en/d/d0/Dogecoin_Logo.png',
            'https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Bitcoin.svg/800px-Bitcoin.svg.png'
          ].includes(url.href)) {
            return await route.fulfill({path:fixture(new URL('/image/mark.svg',origin))});
          }
          await route.fulfill({path:fixture(url)});
        } catch {
          problems.push('Unexpected or missing resource: ' + url.origin + url.pathname);
          await route.abort();
        }
      });
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      page.on('pageerror',error=>problems.push(error.message));
      const advanced = page => require('./advanced.cjs')(page, origin);
      for (const test of [caseStudy, featuredHome, exportReport, dashboard, japanese, navigation, qaProject, investigations, accessibility, replayLinks, advanced, notices]) {
        console.log('Checking', viewport.width, test.name);
        try {
          await test(page);
          assert.deepEqual(problems, []);
        } catch (error) {
          console.error('Browser check failed', viewport.width, test.name, page.url(), problems);
          console.error(error);
          failures.push(viewport.width + ' ' + test.name);
          problems.length = 0;
        }
      }
      await context.close();
    }
    assert.deepEqual(failures, [],'Review failed browser journeys above');
    console.log('PASS Chrome desktop and mobile viewport flows, no external traffic.');
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
