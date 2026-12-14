'use strict';
// Follow only HTML anchors during discovery. XML, JS, and alternate tags must not hide an orphan.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync(path,'utf8');
const {find,localeHref} = require('../js/discovery.js');
const {decode} = require('../js/lab-share.js');
const host = 'https://www.tsakurai.com';
const site = host+'/#website';
const linkedin = 'https://www.linkedin.com/in/stakafumi';
const indexed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const summary = [...read('llms.txt').matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(m => m[1]);
const blocked = [...read('robots.txt').matchAll(/^Disallow:\s*(\S+)/gm)].map(m => m[1]);
assert.deepEqual(summary.sort(), [...indexed].sort(), 'llms.txt must reference each public canonical once');
assert.match(read('5.html'),/name="robots" content="noindex/);
assert.equal(find('LinkedIn')[0].path,'/#about');
for (const file of ['about.html', 'ja/about.html']) {
  assert.ok(!fs.existsSync(file),file+' must stay unpublished');
  assert.ok(!indexed.includes(host+'/'+file));
}
for (const path of ['/insights.html#people', '/insights/web-sdk-purchase.html']) {
  const base = host+'/lab/incident.html?cid=test&lang=ja';
  assert.equal(localeHref(path,base,'ja'),'/ja'+path);
  assert.equal(localeHref('/ja'+path,base,'en'),path);
}
assert.equal(localeHref('/insights.html?tour=3&lang=en#people',host,'ja'),'/ja/insights.html?tour=3#people');
const investigations = new Map([
  ['/insights/ab-test-reversal.html', 'experiment'],
  ['/insights/analytics-revenue-gap.html', 'incident']
]);
const titles = new Set(), descriptions = new Set(), outgoing = new Map();
const localized = new Set(), articles = new Set();
for (const url of indexed) {
  const {origin,pathname:path,search,hash} = new URL(url);
  assert.equal(origin,host);
  assert.equal(search+hash,'');
  assert.ok(!blocked.some(prefix => path.startsWith(prefix)),path);
  const file = path.slice(1)+(path.endsWith('/') ? 'index.html' : '');
  const source = read(file);
  const ja = path.startsWith('/ja/');
  const lang = ja ? 'ja' : 'en';
  const prefix = ja ? '/ja' : '';
  assert.ok(source.includes('<html lang="'+lang+'"'),path);
  const extract = pattern => {
    const matches = [...source.matchAll(pattern)];
    assert.equal(matches.length,1,path+' '+pattern);
    assert.ok(matches[0][1].trim(),path);
    return matches[0][1];
  };
  const title = extract(/<title[^>]*>([^<]+)<\/title>/g);
  const desc = extract(/<meta name="description" content="([^"]+)"/g);
  assert.ok(!titles.has(title) && !descriptions.has(desc),path);
  titles.add(title); descriptions.add(desc);
  assert.equal(extract(/rel="canonical" href="([^"]+)"/g),url);
  assert.equal(extract(/property="og:url" content="([^"]+)"/g),url);
  const json = JSON.parse(extract(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g));
  assert.equal(json.url,url);
  const body = source.split(/<body[^>]*>/)[1].replace(/<script[^>]*>[\s\S]*?<\/script>/g,'');
  assert.equal((body.match(/<h1\b/g)||[]).length,1,path);
  const links = [...body.matchAll(/<a\s[^>]*?href="([^"]+)"/g)].map(m => new URL(m[1],url));
  outgoing.set(url,links.map(u=>u.origin+u.pathname));
  const base = path.slice(prefix.length);
  const paired = indexed.includes(host+'/ja'+base);
  const alternatives = [...source.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  if (paired || ja) {
    assert.ok(paired && indexed.includes(host+base),path);
    assert.equal(alternatives.length,3,path);
    assert.deepEqual(Object.fromEntries(alternatives.map(m=>m.slice(1))),{
      en:host+base, ja:host+'/ja'+base,'x-default':host+base
    },path);
    localized.add(base);
    if (base.startsWith('/lab/')) {
      assert.match(body,/<section class="worked-example">/);
    }
  }
  assert.equal(json['@context'],'https://schema.org');
  if (path === '/') {
    assert.equal(json['@id'],site);
    assert.equal(json['@type'],'WebSite');
  } else {
    assert.equal(json.inLanguage,lang);
    assert.equal(json.isPartOf['@id'],site);
  }
  assert.doesNotMatch(source, /about\.html|(?:rel|name)="author"/,path);
  assert.doesNotMatch(JSON.stringify(json), /"(?:Person|ProfilePage|jobTitle|worksFor|knowsAbout|alternateName|author|creator)"/,path);
  if (base === '/') {
    const contact = extract(/<section[^>]*id="about"[^>]*>([\s\S]*?)<\/section>/g);
    assert.deepEqual([...contact.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>m[1]),[linkedin]);
    assert.doesNotMatch(contact,/<p(?![^>]*class="lab-kicker")/);
    assert.match(contact,/>LinkedIn</);
  }
  if (base.startsWith('/insights/')) {
    articles.add(path);
    assert.equal(json['@type'],'Article');
    assert.equal(json.headline,extract(/<h1>([^<]+)<\/h1>/g));
    assert.ok(body.includes('datetime="'+json.datePublished+'"'));
    assert.equal(json.citation.length,2);
    const exercise = investigations.get(base);
    if (exercise === 'experiment') {
      assert.deepEqual(json.citation, [
        'https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/',
        host+'/advanced/experiment.js'
      ]);
    } else {
      for (const ref of json.citation) assert.ok(ref.startsWith('https://experienceleague.adobe.com/'+lang+'/docs/'));
    }
    for (const ref of json.citation) assert.ok(links.some(link => link.href===ref));
    assert.match(body,/<table>/);
    if (exercise) {
      const hub = prefix+'/advanced.html';
      assert.ok(links.some(link => link.href===host+hub+'#'+exercise),path);
      const source = read(hub.slice(1));
      assert.ok(source.includes('id="'+exercise+'"'));
      assert.ok(source.includes('href="'+path+'"'));
      assert.equal(localeHref('/advanced.html#'+exercise,url,lang),hub+'#'+exercise);
    } else {
      const target = links.find(link=>link.hash.startsWith('#sim1.'));
      const id = target.pathname.match(/\/lab\/([a-z-]+)\.html$/)[1];
      assert.ok(decode(id,target.hash),path);
      assert.equal(target.pathname,prefix+'/lab/'+id+'.html');
      assert.ok(read(target.pathname.slice(1)).includes('href="'+path+'"'));
      assert.ok(outgoing.get(host+prefix+'/').includes(url),path+' needs a static homepage link');
    }
    assert.ok(read(prefix.slice(1)+(ja?'/':'')+'insights.html').includes('href="'+path+'"'));
    assert.doesNotMatch(source,/measurement\.js|adobedtm\.com/);
  }
}
for (const route of localized) {
  if (route.startsWith('/lab/')) for (const home of [host, host+'/ja']) {
    assert.ok(outgoing.get(home+'/').includes(home+route),route+' needs a direct link on '+home);
  }
}
const reached = new Set([host+'/']);
for (const page of reached) {
  for (const url of outgoing.get(page)) if (outgoing.has(url)) reached.add(url);
}
assert.deepEqual(reached,new Set(indexed));
assert.equal(articles.size,12);
console.log('PASS search discovery:',reached.size,'pages,',localized.size,'locale pairs,',articles.size,'article replays, static links, contact privacy and sources');
