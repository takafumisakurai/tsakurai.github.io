'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {controls} = require('../js/lab-export.js');
const {encode,decode,capture,replay} = require('../js/lab-share.js');
const source = fs.readFileSync('js/lab-share.js','utf8');
assert.doesNotMatch(source,/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|sessionStorage|innerHTML|FormData|tsMeasurement)\b|\.cookie\b/);
for (const id of Object.keys(controls)) {
  for (const path of ['lab/','ja/lab/']) {
    const page = fs.readFileSync(path+id+'.html','utf8');
    assert.match(page,/src="\/js\/lab-share.js"><\/script>\s*<script defer src="\/js\/lab-export.js">/);
    assert.equal(page.match(/id="lab-share"/g).length,1);
    assert.match(page,/type="text" readonly hidden id="lr-link"/);
  }
}

const samples = {
  evar:'first.never.linear.hit.next.1',
  attribution:'24.7.5500.-1.1.2.3.4.1',
  classification:'em-fall.search.2.blank.raw.3',
  profile:'interest.visit.return.keep.latest.priority.asc.late',
  'data-view':'orders.5000.original.10.11.social.event.last',
  segments:'help.2.visitor',
  compare:'app.device.45.6',
  tags:'BA.start.standard.prepare.complete.express.send.denyExpress.twice',
  migration:'full.line.actual.2'
};
for (const [id, raw] of Object.entries(samples)) {
  const tokens = raw.split('.');
  const hash = '#sim1.'+id+'.'+raw;
  assert.equal(encode(id,tokens),hash);
  assert.deepEqual(decode(id,hash),tokens);
  for (const invalid of [hash+'.more', hash+'.', hash.slice(0,-1)+'%',hash.replace('sim1','sim2'), '#what', '#x'.repeat(200)]) {
    assert.equal(decode(id,invalid),null);
    assert.equal(replay(id,controls[id],invalid,null),false,'Reject invalid state before touching controls');
  }
  assert.equal(encode(id,[...tokens.slice(0,-1),'private@example.org']),null);
}
for (const hash of [
  '#sim1.evar.linear.never.last.hit.next.1', '#sim1.evar.first.never.last.purchase.same.false',
  '#sim1.compare.app.device.45.8', '#sim1.attribution.24.7.1000001.0.1.2.3.4.1',
  '#sim1.attribution.24.7.3e4.0.1.2.3.4.1','#sim1.attribution.24.7.0.0.1.2.3.4.1',
  '#sim1.profile.interest.visit.return.keep.latest.priority.aca.late',
  '#sim1.profile.interest.demo.shared.keep.latest.priority.csa.late',
  '#sim1.__proto__.constructor','#sim1.constructor.x'
]) assert.equal(decode(hash.split('.')[1],hash),null);
assert.equal(decode('evar','#sim1.tags.'+samples.tags),null);

// A minimal control surface exercises both read and replay paths with the
// same control names as the existing report module. Reject unknown selectors.
function fixture() {
  const element = () => ({
    value:'',checked:false,pressed:false,events:{},
    addEventListener(k,fn){this.events[k]=fn;},
    dispatchEvent(e){this.events[e.type]?.(e);},
    getAttribute(){return String(this.pressed);},
    setAttribute(k,v){this[k]=v;},
    focus(){this.focused=true;},select(){this.selected=true;}
  });
  const nodes = Object.create(null);
  const get = id => nodes[id] ||= element();
  const buttons = n => {
    const items = Array.from({length:n},element);
    items.forEach(node => {node.click = () => items.forEach(other => { other.pressed = other === node; });});
    return items;
  };
  const months = buttons(4);
  nodes['cl-all'] = months.shift();
  const orders = buttons(3);
  orders.forEach((node,i)=>{nodes['mig-order-'+i]=node;});
  const cases = buttons(3);
  cases.forEach((node,i)=>{node.dataset={case:['missing','early','twice'][i]};});
  const fields = buttons(4);
  const groups = {
    '#cl-months .cl-month':months,
    '#at-path select':Array.from({length:5},element),
    '#at-bars button':buttons(5),
    '.seg-options input':['hit','visit','visitor'].map(value=>({value})),
    '.tag-cases [data-case]':cases,
    'button[id^="mig-order-"]':orders,
    '#pf-fields .pf-field':fields
  };
  get('ev-coupon').type='checkbox';
  get('mig-run').click=()=>{get('mig-run').ran=true;};
  const doc = Object.assign(element(),{
    getElementById:get,createElement:element,
    querySelectorAll(selector){assert.ok(groups[selector],selector);return groups[selector];},
    querySelector(selector){
      if (selector === '.lab-intro') return {append:node=>nodes.note=node};
      if (selector === '.seg-options input:checked') return groups['.seg-options input'].find(n=>n.checked);
      if (selector === '.tag-cases [aria-pressed="true"]') return cases.find(n=>n.pressed);
      throw new Error(selector);
    }
  });
  doc.addEventListener('lab:profile-replay',({detail})=>{
    fields[['tier','city','interest','joined'].indexOf(detail.field)].click();
    get('pf-journey').hidden=!detail.visit;
    get('pf-explore').hash=detail.journey;
  });
  return {get,doc,element};
}
for (const [id, raw] of Object.entries(samples)) {
  const {get,doc} = fixture();
  const hash = '#sim1.'+id+'.'+raw;
  assert.equal(replay(id,controls[id],hash,doc),true);
  assert.equal(capture(id,controls[id],doc),hash);
  if (id === 'migration') assert.ok(get('mig-run').ran);
}
for(const hash of ['#express','#express-fixed','#audit-101','#audit-001','#audit-111.revenue','#secret']) {
  const {get,doc} = fixture();
  get('rc-counts').hash=hash;
  assert.equal(capture('reconcile',controls.reconcile,doc),['#audit-111.revenue','#secret'].includes(hash) ? null : hash);
}

function shareFixture(id) {
  const {get,doc,element} = fixture();
  const hash = id === 'reconcile' ? '#audit-101' : '#sim1.'+id+'.'+samples[id];
  if (id === 'reconcile') get('rc-counts').hash = hash;
  let lang = 'ja', copied;
  const window = Object.assign(element(),{LabUI:{text:(en,jp)=>lang === 'ja' ? jp : en},
    location:{hash,origin:'https://www.tsakurai.com',pathname:'/lab/'+id+'.html',search:'?lang=ja&ts_qa=1&hidden=secret'}});
  const navigator = {clipboard:{writeText:async url=>{copied=url;}}};
  vm.runInNewContext(source,{window,navigator,document:doc,Event,CustomEvent});
  const ui = window.LabShare.mount(id,controls[id],doc);
  assert.equal(copied,undefined);
  return {get,window,navigator,hash,ui,
    switchTo(language){lang = language; doc.events['lab:language']();},
    async copy(){await get('lab-share').events.click(); return copied;}
  };
}
async function exerciseCopy() {
  // Open a legacy settings URL, then share in both languages. Verify that the
  // actual landing page and unfurled title match the chosen language even when
  // the sender's address still has unrelated query parameters.
  for (const id of Object.keys(controls)) {
    const lab = shareFixture(id);
    for (const lang of ['ja','en']) {
      lab.switchTo(lang);
      const path = (lang === 'ja' ? '/ja/lab/' : '/lab/') + id + '.html';
      const canonical = 'https://www.tsakurai.com'+path;
      assert.equal(await lab.copy(),canonical+(lang === 'ja' ? '' : '?lang=en')+lab.hash);
      const page = fs.readFileSync(path.slice(1),'utf8');
      assert.ok(page.includes('<html lang="'+lang+'"'));
      assert.ok(page.includes('<link rel="canonical" href="'+canonical+'">'));
      assert.ok(page.includes('<meta property="og:url" content="'+canonical+'">'));
      const title = page.match(/<title[^>]*>([^<]+)<\/title>/)[1];
      if (lang === 'ja') assert.match(title,/[ぁ-んァ-ン一-龯]/);
      assert.ok(page.includes('<meta property="og:title" content="'+title+'">'));
    }
  }

  const {get,window,navigator,hash,ui,switchTo,copy} = shareFixture('evar');
  assert.equal(get('ev-a-expiry').value,'never');
  assert.equal(get('ev-coupon').checked,true);
  assert.match(get('note').textContent,/適用しました/);
  await copy();
  assert.match(get('lr-notice').textContent,/コピーしました/);
  switchTo('en');
  assert.match(get('note').textContent,/Shared settings/);
  navigator.clipboard.writeText = async () => {throw new Error('denied');};
  await copy();
  const input = get('lr-link');
  assert.ok(!input.hidden && input.focused && input.selected);
  assert.equal(input.value,'https://www.tsakurai.com/lab/evar.html?lang=en'+hash);
  ui.clear();
  assert.equal(input.value,'');
  assert.ok(input.hidden);
  switchTo('ja');
  await copy();
  assert.equal(input.value,'https://www.tsakurai.com/ja/lab/evar.html'+hash);
  switchTo('en');
  window.location.hash = '#sim1.evar.unknown';
  window.events.hashchange();
  assert.match(get('note').textContent,/invalid/);
  assert.equal(get('ev-a-expiry').value,'never');
  window.location.hash = '#sim1.evar.last.hit.first.visit.same.0';
  window.events.hashchange();
  assert.equal(get('ev-a-expiry').value,'hit');
  assert.equal(get('ev-coupon').checked,false);
  ui.edited();
  assert.ok(get('note').hidden);
  console.log('PASS 10 shared simulations, strict choices, fragment replay, bilingual copy and manual fallback');
}
exerciseCopy().catch(error=>{console.error(error);process.exitCode=1;});
