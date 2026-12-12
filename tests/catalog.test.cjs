'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {titles,placements} = require('../js/traffic.js');
const read = path => fs.readFileSync(path,'utf8');
const generated = spawnSync('python3',['scripts/catalog.py','--check'],{encoding:'utf8'});
assert.equal(generated.status,0,generated.stderr);
const host='https://www.tsakurai.com';
const pages = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(pages.length,new Set(pages).size);
assert.ok(pages.includes(host+'/ja/') && pages.includes(host+'/lab/incident.html'));
for (const address of pages) {
  const path = new URL(address).pathname;
  const source = read(path.slice(1)+(path.endsWith('/')?'index.html':''));
  assert.ok(source.includes('rel="canonical" href="'+address+'"'),path);
  assert.doesNotMatch(source,/noindex/);
  for(const [,data] of source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))assert.equal(JSON.parse(data).url,address);
  if(path.startsWith('/ja/')) {
    const other=path.slice(3);
    assert.ok(pages.includes(host+other));
    assert.ok(read(other==='/'?'index.html':other.slice(1)).includes('hreflang="ja" href="'+address+'"'));
    assert.match(source,/<html lang="ja"/);
    assert.match(source,/<h1[^>]*>[^<]*[ぁ-んァ-ン一-龠]/);
    assert.doesNotMatch(source,/\/js\/measurement\.js|assets\.adobedtm\.com/);
  }
  const image=source.match(/property="og:image" content="([^"]+)"/)[1];
  assert.equal(new URL(image).origin,host);
  assert.ok(fs.existsSync(new URL(image).pathname.slice(1)),path);
}
const cards = fs.readdirSync('image/share').filter(n=>n.endsWith('.png'));
for(const file of cards){
  const png=fs.readFileSync('image/share/'+file);
  assert.equal(png.readUInt32BE(16),1200,file);
  assert.equal(png.readUInt32BE(20),630,file);
  const page=file.replace(/png$/,'html');
  assert.ok(read([page,'lab/'+page,'projects/'+page].find(n=>fs.existsSync(n))).includes('/image/share/'+file));
}
for(const page of ['har-diff','web-sdk','shop','xdm','media']){
  const url='/lab/'+page+'.html';
  assert.ok(!pages.includes(host+url));
  assert.match(read(url.slice(1)),/content="noindex,nofollow"/);
}
const home=read('index.html');
assert.match(home,/class="primary" href="\/lab\/incident.html" data-entry="hero" data-to="incident"/);
for(const [,entry,id] of home.matchAll(/data-entry="([^"]+)" data-to="([^"]+)"/g)){
  assert.ok(Object.hasOwn(titles,id),id);
  assert.ok(Object.hasOwn(placements,entry),entry);
}
console.log('PASS public catalog, localized routes, privacy, '+pages.length+' canonical URLs and '+cards.length+' social cards');
