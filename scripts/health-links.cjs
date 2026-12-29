'use strict';
// Resolve the static HTML references in the deployable site, including each locale.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.tsakurai.com';
const files = new Set();
function walk(folder) {
  for (const entry of fs.readdirSync(folder, {withFileTypes:true})) {
    if (entry.name.startsWith('.') || ['tests','scripts','node_modules','artifacts'].includes(entry.name)) continue;
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(file);
    if (entry.isFile()) files.add('/' + path.relative(root,file).split(path.sep).join('/'));
  }
}
walk(root);
const pages = new Map();
for (const file of files) {
  if (!file.endsWith('.html')) continue;
  const markup = fs.readFileSync(path.join(root,file), 'utf8').replace(/<!--[\s\S]*?-->/g,'')
    .replace(/(<(?:script|style)\b[^>]*>)[\s\S]*?<\/(?:script|style)>/gi, '$1');
  const tags = markup.match(/<[a-z][\w:-]*\b[^>]*>/ig) || [];
  const ids = new Set(), refs = [];
  for (const tag of tags) {
    for (const [,name,,value] of tag.matchAll(/\s(id|href|src)\s*=\s*(["'])(.*?)\2/gi)) {
      if (name.toLowerCase() === 'id') ids.add(value);
      else if (value) refs.push(value.replace(/&amp;/gi,'&'));
    }
  }
  pages.set(file,{ids,refs});
}
// Field rows are built from this exact catalog at runtime.
const reference = pages.get('/reference.html');
if (reference && fs.readFileSync(path.join(root, 'reference.html'),'utf8').includes('src="/js/reference.js"')) {
  for (const row of require('../js/reference.js').rows) reference.ids.add(row.id);
}
// These fragments select scripted scenarios, rather than HTML elements.
function scenario(file,hash) {
  const lab = file.match(/^\/(?:ja\/)?lab\/([\w-]+)\.html$/)?.[1];
  if (lab && hash.startsWith('sim1.')) {
    return Boolean(require('../js/lab-share.js').decode(lab, '#'+hash));
  }
  return (lab === 'analyzer' && (hash === 'mixed' || /^trace=\d{1,3}(,\d{1,3}){3}$/.test(hash))) ||
    (lab === 'flow' && hash === 'person') ||
    (lab === 'challenges' && /^case-[1-5]$/.test(hash)) ||
    (lab === 'case-study' && /^(purchase|duplicate)$/.test(hash)) ||
    (['reconcile','analyzer','tags','har','har-diff'].includes(lab) && /^(express(-fixed)?|audit-[01]{3})$/.test(hash)) ||
    (['assistant','evaluator','analyzer'].includes(lab) && /^(purchase|duplicate|person|cart)(-[123])?$/.test(hash)) ||
    (['web-sdk','migration','xdm'].includes(lab) && /^M10[123]$/.test(hash));
}
let checked = 0, missing = 0;
for (const [file,{refs}] of pages) {
  for (const ref of refs) {
    const url = new URL(ref, origin + file);
    if (url.origin !== origin) continue;
    let target = decodeURIComponent(url.pathname);
    if (target.endsWith('/')) target += 'index.html';
    const hash = decodeURIComponent(url.hash.slice(1));
    checked++;
    if (!files.has(target) || (hash && pages.has(target) && !pages.get(target).ids.has(hash) && !scenario(target,hash))) {
      console.error('Broken reference', file, ref);
      missing++;
    }
  }
}
if (missing || !checked) throw Error(missing + ' broken references across ' + checked + ' checks');
console.log('PASS', checked, 'internal references across', pages.size, 'pages');
