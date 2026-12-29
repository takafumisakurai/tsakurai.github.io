'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');
const xml = read('sitemap.xml');
const dates = new Set();
let articles = 0;

for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const url = block.match(/<loc>([^<]+)<\/loc>/)[1];
  const path = new URL(url).pathname;
  const values = [...block.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)];
  assert.equal(values.length, 1, path);
  const modified = values[0][1];
  assert.match(modified, /^\d{4}-\d{2}-\d{2}$/, path);
  assert.equal(new Date(modified).toISOString().slice(0,10), modified, path);
  dates.add(modified);

  if (!/^\/(ja\/)?insights\//.test(path)) continue;
  const html = read(path.slice(1));
  const article = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(article.dateModified, modified, path);
  assert.ok(article.datePublished <= modified, path);
  assert.ok(html.includes('datetime="' + article.datePublished + '"'), path);
  articles++;
}
assert.ok(articles > 0);
assert.ok(dates.size > 1, 'Do not stamp all URLs with a single build date');
console.log('PASS sitemap revision dates and matching article dates for ' + articles + ' articles');
