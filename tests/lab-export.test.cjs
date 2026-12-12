'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {controls,issue,replayKey,snapshot,csv} = require('../js/lab-export.js');
const read = path => fs.readFileSync(path,'utf8');
const en = s => s, ja = (s,j) => j;
const element = textContent => ({textContent});
for (const [id, ids] of Object.entries(controls)) {
  const html = read('lab/'+id+'.html');
  for (const marker of ['/js/lab-export.js','/css/lab-export.css','id="lab-csv"','id="lab-print"','data-report="'+id+'"']) {
    assert.equal(html.split(marker).length,2,id+' '+marker);
  }
  for (const key of ids) assert.match(html,new RegExp('<(?:select|input type="checkbox") id="'+key+'"'));
  assert.doesNotMatch(html, /type="file"|<textarea|measurement\.js/);
}
assert.doesNotMatch(read('js/lab-export.js'),/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|location|innerHTML|FormData)\b/);
for (const id of ['har','har-diff','assistant','web-sdk','xdm']) {
  assert.doesNotMatch(read('lab/'+id+'.html'), /lab-export\.js/);
}

// A report must never pair an edited draft with the results of a previous replay.
const nodes = {'at-results':{hidden:true},'at-error':element('Invalid amount')};
const doc = {getElementById:k => nodes[k], querySelector:selector => {
  assert.equal(selector,'.lab-intro h1');return element('Data Reconciliation');
}};
for (const key of controls.migration) nodes[key] = {value:'old'};
const run = replayKey(doc);
assert.equal(issue('migration',doc,en,run),'');
nodes['mig-price'].value = 'new';
assert.match(issue('migration',doc,ja,run),/再検証/);
assert.equal(issue('migration',doc,en,replayKey(doc)),'');
assert.equal(issue('attribution',doc,en),'Invalid amount');
nodes['at-results'].hidden = false;
assert.equal(issue('attribution',doc,en),'');

// Match the current simulated state and exclude both hidden and unrelated inputs.
for (const key of controls.reconcile) {
  nodes[key] = {
    type:key === 'rc-sample' ? 'select-one' : 'checkbox',
    selectedOptions:[element('Express checkout')],
    closest:selector => selector === 'label' ? {querySelector:() => element(key)} :
      ['rc-route','rc-legacy'].includes(key) ? {} : null
  };
}
for (const [key,text] of Object.entries({title:'Batch totals',ledger:'100',book:'¥381,700',sends:'83',reported:'83',sales:'¥315,300',ok:'83',missing:'17',extra:'0',delta:'¥66,400',summary:'Sample "orders"'})) {
  nodes['rc-'+key] = element(text);
}
nodes.unrelated = {value:'free text'};
let report = snapshot('reconcile',doc,en);
const output = csv(report,en);
assert.match(output,/^\uFEFF"Lab","UTC","Section","Item","Metric","Value"\r\n/);
assert.match(output,/"Matched","Value","83"/);
assert.match(output,/"rc-express","Value","No"/);
assert.match(output,/"¥381,700"/);
assert.match(output,/Sample ""orders""/);
assert.doesNotMatch(output,/rc-route|rc-legacy|free text/);
nodes['rc-express'].checked = true;
nodes['rc-ok'].textContent = '100';
report = snapshot('reconcile',doc,ja);
assert.match(csv(report,ja),/"一致","値","100"/);
assert.match(csv(report,ja),/"rc-express","値","はい"/);
report.summary = '=1+2';
assert.match(csv(report,en),/"'=1\+2"/);
console.log('PASS 10 simulation reports, replay validation, local CSV formatting and bilingual result snapshots');

// Check both export actions with the actual event handlers, using in-memory
// document nodes so the tests never open a print dialog or touch the disk.
{
  const vm = require('node:vm');
  const el = tag => ({
    tag,children:[],dataset:{},events:{},textContent:'',
    addEventListener(name,fn){ this.events[name] = fn; },
    setAttribute(name,value){ this[name] = value; },
    append(...items){ this.children.push(...items); },
    add(tag){ const child = el(tag); this.append(child); return child; },
    createCaption(){return this.add('caption');},
    createTHead(){return this.add('thead');},
    createTBody(){return this.add('tbody');},
    insertRow(){return this.add('tr');},
    replaceChildren(...items){this.children = items;},
    remove(){this.removed=true;}
  });
  const main = el('main'), details = el('details');
  const panel = nodes['lab-report'] = Object.assign(el('section'),{
    hidden:true,dataset:{report:'reconcile'},closest:()=>main,querySelector:()=>details,contains:()=>false
  });
  for (const name of ['lr-notice','lr-preview','lab-csv','lab-print']) nodes[name] = el(name);
  const page = Object.assign(el('document'),doc,{body:el('body'),createElement(tag){
    const node = el(tag);
    if(tag === 'a')node.click=()=>{page.download=node.download;};
    return node;
  }});
  let body, revoked, printed = false;
  const win = Object.assign(el('window'),{LabUI:{text:en}, print(){
    const printout = page.body.children.at(-1);
    assert.equal(printout.id,'lr-print');
    assert.equal(printout.children.length,5);
    printed = true;
    this.events.afterprint();
    assert.ok(printout.removed);
  }});
  vm.runInNewContext(read('js/lab-export.js'),{window:win,document:page,
    Blob:class {constructor(parts){body=parts[0];}},
    URL:{createObjectURL:()=> 'blob:report', revokeObjectURL:url=>{revoked=url;}},
    setTimeout:fn=>fn()
  });
  assert.equal(panel.hidden,false);
  details.open = true;
  details.events.toggle();
  assert.equal(nodes['lr-preview'].children[0].children[1].textContent,'Data Reconciliation');
  nodes['lab-csv'].events.click();
  assert.match(body,/"Matched","Value","100"/);
  assert.match(page.download,/^reconcile-\d{4}-\d\d-\d\d\.csv$/);
  assert.equal(revoked,'blob:report');
  nodes['lab-print'].events.click();
  assert.ok(printed);
}
console.log('PASS report preview, CSV download, print-only rendering and cleanup');
