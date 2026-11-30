const assert = require('node:assert/strict');
const { execFile, execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { promisify } = require('node:util');

// Runs inside the loopback fixture. Exercise the real page listeners and layout.
async function inspectPage() {
  const sections = [...document.querySelectorAll('main section[data-section-id]')];
  const links = [...document.querySelectorAll('header a, main a, footer a')];
  const rect = element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height];
  };
  const layout = {
    sections: sections.map(el => [el.dataset.sectionId, ...rect(el)]),
    links: links.map(el => [el.getAttribute('href'), ...rect(el)]),
    pageHeight: document.documentElement.scrollHeight
  };

  const banner = document.getElementById('measurement-consent');
  if (!banner || banner.hidden || window.adobeDataLayer.length) throw Error('Expected fresh consent');
  banner.querySelector('button').click();
  if (!banner.hidden) throw Error('Consent control did not respond');
  const actions = document.querySelectorAll('#portfolio-hero-actions');
  if (actions.length !== 1 || !actions[0].closest('.hero')) throw Error('Target hero mount changed');

  // Cancel default navigation at window level, after the site's document listener.
  window.addEventListener('click', event => event.preventDefault());
  const clicks = [];
  for (const link of links) {
    link.scrollIntoView({ block: 'center', behavior: 'instant' });
    const box = link.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (!hit || !link.contains(hit)) throw Error('Obscured link: ' + link.getAttribute('href'));
    const before = window.adobeDataLayer.length;
    hit.click();
    for (const { event, data } of window.adobeDataLayer.slice(before)) {
      clicks.push([event, data['ts.placement'], data['ts.destination']]);
    }
  }

  for (const section of sections) {
    section.scrollIntoView({ block: 'center', behavior: 'instant' });
    window.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => setTimeout(resolve, 1100));
  }
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  window.dispatchEvent(new Event('scroll'));
  const values = (event, key) => window.adobeDataLayer
    .filter(entry => entry.event === event).map(entry => entry.data[key]);
  return {
    viewport: [window.innerWidth, window.innerHeight], layout, clicks,
    sections: values('section_view', 'ts.section').sort(),
    depths: values('scroll_depth', 'ts.depth')
  };
}

const resources = new Map([
  ['/', ['index.html', 'text/html']],
  ['/css/style.css', ['css/style.css', 'text/css']],
  ['/js/measurement.js', ['js/measurement.js', 'text/javascript']],
  ['/js/site.js', ['js/site.js', 'text/javascript']],
  ['/image/lucky-me-s-iconic-logo.png', ['image/lucky-me-s-iconic-logo.png', 'image/png']]
]);

async function measure(ref, size) {
  const profile = mkdtempSync(join(tmpdir(), 'portfolio-chrome-'));
  const [width, height] = size.split(',').map(Number);
  const probe = `window.addEventListener('load', async () => {
    let result;
    try { result = await (${inspectPage.toString()})(); }
    catch (error) { result = {error: error.message}; }
    parent.document.body.textContent = 'PORTFOLIO_RESULT=' + btoa(JSON.stringify(result));
  });`;
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/__viewport') {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(
        `<!doctype html><iframe style="border:0" width="${width}" height="${height}" src="/?ts_qa=1"></iframe>`
      );
      return;
    }
    if (pathname === '/__probe.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(probe);
      return;
    }
    const file = resources.get(pathname);
    if (!file) { res.writeHead(404).end(); return; }
    let body = ref ? execFileSync('git', ['show', ref + ':' + file[0]]) : readFileSync(file[0]);
    if (pathname === '/') {
      body = body.toString().replace('</body>', '<script src="/__probe.js"></script></body>');
    }
    res.writeHead(200, {
      'Content-Type': file[1],
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'"
    }).end(body);
  });
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const { stdout } = await promisify(execFile)(process.env.CHROME_BIN || 'google-chrome', [
      '--headless', '--disable-background-networking', '--hide-scrollbars', '--no-first-run',
      '--user-data-dir=' + profile, '--window-size=1600,1200', '--virtual-time-budget=20000',
      '--dump-dom', 'http://127.0.0.1:' + server.address().port + '/__viewport'
    ], { timeout: 60000 });
    const match = stdout.match(/PORTFOLIO_RESULT=([a-zA-Z0-9+/=]+)</);
    assert.ok(match, 'Chrome did not finish the portfolio scenario at ' + size);
    const result = JSON.parse(Buffer.from(match[1], 'base64'));
    assert.ifError(result.error && new Error(result.error + ' at ' + size));
    assert.deepEqual(result.viewport, [width, height]);
    return result;
  } finally {
    server.close();
    rmSync(profile, { recursive: true, force: true });
  }
}

async function main() {
  const sectionIds = ['hero', 'highlights', 'profile', 'expertise', 'impact', 'experience',
    'credentials', 'professional-skills', 'contact'];
  const clicks = [
    ...['top', 'expertise', 'impact', 'experience', 'credentials', 'contact']
      .map(destination => ['navigation_click', 'header', destination]),
    ['navigation_click', 'hero', 'experience'], ['linkedin_click', 'hero', 'linkedin'],
    ['email_click', 'contact', 'email'], ['linkedin_click', 'contact', 'linkedin']
  ];
  for (const size of ['390,844', '768,1024', '1440,900']) {
    const current = await measure(null, size);
    assert.deepEqual(current.clicks, clicks);
    assert.deepEqual(current.sections, [...sectionIds].sort());
    assert.deepEqual(current.depths, ['25', '50', '75', '100']);
    console.log('PASS ' + size + ': links, Target mount, section visibility and scroll milestones');
    if (process.argv[2]) {
      const previous = await measure(process.argv[2], size);
      assert.deepEqual(current.clicks, previous.clicks);
      assert.deepEqual(current.sections, previous.sections);
      assert.deepEqual(current.depths, previous.depths);
      // Report geometry as evidence. Future intentional layout changes can still pass.
      console.log(size + ': ' + (JSON.stringify(current.layout) === JSON.stringify(previous.layout)
        ? 'identical section/link rectangles and document height' : 'layout differs from base'));
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
