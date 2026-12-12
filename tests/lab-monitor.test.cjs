'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const shell = fs.readFileSync('js/lab-shell.js', 'utf8');
const target = fs.readFileSync('js/target-language.js', 'utf8');

// Both local and live exercises must opt into the common shell. Guides and
// privacy controls intentionally use different headers.
for (const folder of ['lab','lab/target','pdf_embed','customlink','Cookie','.']) {
  for (const file of fs.readdirSync(folder)) {
    if (!(folder === '.' ? /^[1-5]\.html$/ : /\.html$/).test(file)) continue;
    const path = folder + '/' + file;
    const page = fs.readFileSync(path,'utf8');
    assert.match(page, /<header data-lab-header(?:="projects")?>/, path);
    assert.match(page, /src="\/js\/lab-shell\.js"/, path);
    assert.match(page, /href="\/css\/lab-shell\.css"/, path);
    assert.doesNotMatch(page, /id="lab-monitor"/, path);
  }
}

// A small DOM with explicit observer ticks makes async and stale updates
// deterministic. No Adobe library, browser storage or network is involved.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.textContent = '';
    this.dataset = {};
    this.style = {};
    this.handlers = {};
    this.observers = new Set();
  }
  appendChild(node) { this.children.push(node); }
  prepend(node) { this.children.unshift(node); }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  dispatchEvent({type}) { (this.handlers[type] || []).forEach(fn=>fn()); }
  update() { this.observers.forEach(fn=>fn()); }
  setAttribute(name, value) { this[name] = value; }
  querySelector() { return new Element(); }
  querySelectorAll() { return []; }
}
class Observer {
  elements = [];
  constructor(fn) { this.fn = fn; }
  observe(el) { this.elements.push(el); el.observers.add(this.fn); }
  disconnect() { for (const el of this.elements) el.observers.delete(this.fn); }
}

function demo(kind, area = '') {
  const header = new Element('header'), main = new Element('main'), lang = new Element('button');
  header.dataset.labHeader = area;
  header.querySelector = q=>q === '#lab-language' ? lang : new Element();
  const doc = new Element(), root = new Element(), status = new Element('p'), results = new Element('pre');
  const nodes = {status,results};
  const view = {};
  const state = {sdk:kind === 'web' ? 'Web SDK' : 'AppMeasurement', consent:'pending',
    result:'no-events', rsid:'', expectedRSID:'lab'};
  if (kind === 'target') {
    main.dataset.scenario = 'ab-manual';
    nodes['target-primary'] = new Element();
    nodes['qa-state'] = new Element();
    status.textContent = '同意前のため、Adobe SDKを読み込んでいません';
  }
  if (kind === 'app' || kind === 'web') {
    view[kind === 'app' ? 'tsMeasurement' : 'tsWebSDKLabStatus'] = {getStatus:()=>state};
  }
  Object.assign(doc, {
    body:new Element('body'), documentElement:root, readyState:'complete',
    querySelector:q=>({
      '[data-lab-header]':header, '.lab-main':main,
      '#live-measurement #status':kind === 'web' ? status : null,
      'script[src*="/js/measurement.js"]':kind === 'blocked' ? {} : null
    })[q],
    getElementById:key=>nodes[key], createElement:tag=>new Element(tag)
  });
  const ctx = {document:doc, window:view, MutationObserver:Observer,
    CustomEvent:class { constructor(type) { this.type = type; } }};
  vm.runInNewContext(shell,ctx);
  if (kind === 'target') vm.runInNewContext(target,ctx);
  const panel = main.children[0];
  return {
    main,panel,doc,root,lang,nodes,state,
    toggleLanguage:()=>lang.dispatchEvent({type:'click'}),
    read:()=>panel.children[0].children.map(el=>el.textContent),
    values:()=>panel.children[1].children.map(item=>item.children[1].textContent),
    setTarget:value=>{status.textContent=value;status.update();}
  };
}

for (const area of ['home','insights']) assert.equal(demo('app',area).panel,undefined);
for (const area of ['', 'projects']) {
  const local = demo('local',area);
  assert.equal(local.panel.id,'lab-monitor');
  assert.equal(local.panel.dataset.state,'local');
  assert.equal(local.read()[1],'No Adobe events');
  assert.equal(local.values()[3],'No live report');
  local.toggleLanguage();
  assert.equal(local.read()[1],'Adobe への送信なし');
}
assert.equal(demo('blocked').read()[1],'Unverified');

const app = demo('app');
assert.equal(app.read()[1],'Awaiting consent');
app.nodes['lab-measurement-status'] = new Element('aside');
app.main.update();
assert.equal(app.panel.children.at(-1),app.nodes['lab-measurement-status']);
app.state.consent = 'granted';
app.state.result = 'sdk-called';
app.doc.dispatchEvent({type:'ts:measurement-status'});
assert.equal(app.read()[1],'SDK called');
assert.deepEqual(app.values(),['Allowed','AppMeasurement','HTTP response unverified','Unverified']);
app.state.rsid = 'unexpected';
app.panel.dispatchEvent({type:'toggle'});
assert.equal(app.read()[0],'Check destination');
assert.equal(app.panel.dataset.state,'error');
app.root.dataset.measurementStatus = 'unavailable';
app.root.update();
assert.equal(app.read()[1],'SDK unavailable');

const web = demo('web');
web.state.consent = 'granted';
web.state.result = 'edge-response-success';
web.nodes.results.update();
assert.deepEqual(web.values(),['Allowed','Web SDK','Edge responded','Unverified']);
web.state.result = 'edge-response-error';
web.nodes.results.update();
assert.equal(web.panel.dataset.state,'error');
web.state.consent = 'denied';
web.nodes.status.update();
web.state.result = 'edge-response-success';
web.nodes.results.update();
assert.equal(web.read()[1],'Measurement off');

const activity = demo('target');
assert.equal(activity.read()[0],'Adobe Target');
assert.equal(activity.read()[1],'Awaiting consent');
activity.setTarget('Adobe Web SDKを読み込んでいます');
assert.equal(activity.read()[1],'Loading SDK');
activity.setTarget('Targetへ配信をリクエストしています');
assert.equal(activity.read()[1],'Requesting offer');
activity.setTarget('Targetの体験を表示しました');
assert.equal(activity.read()[1],'Experience displayed');
activity.setTarget('成果イベントへのEdge応答を確認しました');
assert.deepEqual(activity.values(),['Allowed','Web SDK','Edge responded to conversion','Unverified']);
activity.toggleLanguage();
assert.equal(activity.read()[1],'成果送信の Edge 応答あり');
activity.setTarget('計測を停止しました');
activity.setTarget('成果イベントへのEdge応答を確認しました');
assert.equal(activity.read()[1],'計測停止中');
activity.setTarget('Unrecognized message with user text');
assert.equal(activity.read()[1],'未確認');
console.log('PASS unified lab monitor for local, AppMeasurement, Web SDK, Target, withdrawal, language and failures');
