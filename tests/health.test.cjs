'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const {manual, steps, releases, timeline, differences, snapshot, state, readRun} = require('../js/health.js');
const manifest = JSON.parse(fs.readFileSync('adobe/release-manifest.json','utf8'));
const html = fs.readFileSync('health.html','utf8');
const workflow = fs.readFileSync('.github/workflows/measurement-checks.yml','utf8');

test('The dashboard lists real CI steps separately from dated manual checks', () => {
  assert.equal(manifest.appMeasurementPages.length,20);
  assert.equal(manifest.launchLibraries.length,3);
  assert.match(html,/connect-src https:\/\/api\.github\.com;/);
  assert.doesNotMatch(html,/measurement\.js|assets\.adobedtm\.com/);
  for (const [key, name] of Object.entries(steps)) {
    assert.ok(workflow.includes('      - name: ' + name + '\n'), name);
    assert.ok(html.includes('data-check="' + key + '"'));
    assert.ok(!Object.hasOwn(manual,key));
  }
  for (const key of Object.keys(manual)) {
    assert.ok(html.includes('data-check="' + key + '"'));
    assert.ok(!Object.hasOwn(snapshot.checks,key));
  }
  assert.equal(snapshot.checks.browser,'passed');
  assert.equal(snapshot.checks.cdn,'passed');
  assert.equal(manual.transport,'observed');
  assert.equal(manual.workspace,'observed');
  assert.equal(manual.delivery,'observed');
  assert.match(html,/rendered variation B/);
  assert.ok(html.includes('HTTP 200'));
  assert.equal(state({status:'completed', conclusion:'cancelled'}),'skipped');
  assert.equal(state({status:'in_progress', conclusion:null}),'running');
  assert.equal(state({conclusion:'success'}),'unknown');
});

test('The Workspace record identifies the historical QA window and the count for each event in both languages', () => {
  const record = html.match(/<details data-check="workspace">([\s\S]*?)<\/details>/)[1];
  const [,ja,en] = record.match(/<p data-ja="([^"]+)">([^<]+)<\/p>/);
  assert.match(ja,/2026年12月13日.*PR #23.*QA実施時間帯.*各1件/);
  assert.match(en,/13 Dec 2026 JST.*PR #23 QA window.*one event each/);
  for (const description of [ja,en]) {
    assert.deepEqual(description.match(/\b(?:web_sdk_)?page_view\b|\bnavigation_click\b|\bweb_sdk_click\b/g),
      ['page_view','navigation_click','web_sdk_page_view','web_sdk_click']);
  }
  assert.match(html,/data-stat="manual">[\s\S]*?class="health-count">0<span/);
  assert.doesNotMatch(html,/outstanding live tests|集計.*未確認|still need to be matched/);
});
const run = {
  id:123, head_sha:'123abc', run_attempt:1, repository:{full_name:'takafumisakurai/tsakurai.github.io'},
  path:'.github/workflows/measurement-checks.yml', head_branch:'master',event:'push',
  status:'completed', conclusion:'failure', updated_at:'2026-12-14T06:30:42Z'
};
const job = {
  run_id:123, head_sha:run.head_sha, run_attempt:1, name:'Routing, consent and published library',
  steps:[{name:steps.cdn,status:'completed',conclusion:'failure'}, {name:steps.routing,status:'completed',conclusion:'success'},
    {name:steps.links,status:'completed',conclusion:'skipped'}, {name:'Workspace verified',status:'completed',conclusion:'success'}]
};
function mock(changes={},jobChanges={}) {
  return async url => {
    assert.ok(url.startsWith('https://api.github.com/repos/takafumisakurai/tsakurai.github.io/actions/'));
    if (url.includes('workflows/measurement-checks.yml/runs?branch=master&event=push&per_page=1')) return {workflow_runs:[{...run,...changes}]};
    assert.match(url,/\/runs\/123\/jobs\?filter=latest/);
    return {jobs:[{...job,...jobChanges}]};
  };
}
test('Live CI results cannot assert that manual QA has passed', async () => {
  const report = await readRun(mock());
  assert.equal(report.run,'failed');
  assert.equal(report.checks.routing,'passed');
  assert.equal(report.checks.cdn,'failed');
  assert.equal(report.checks.browser,'unknown');
  assert.equal(report.checks.links,'skipped');
  assert.equal(report.checks.workspace,undefined);
  assert.equal(report.checks.transport,undefined);
});
test('Reject incorrect workflow, job, revision, repo, branch, date and trigger', async () => {
  for (const patch of [{head_branch:'other'}, {id:'wrong'}, {repository:{}}, {event:'pull_request'},
                       {path:'other.yml'}, {updated_at:'2026-01-01'}, {updated_at:'invalid'}]) {
    await assert.rejects(readRun(mock(patch)),/No verified run/);
  }
  for (const patch of [{run_id:121},{head_sha:'other'},{run_attempt:2},{name:'Different job'}]) {
    await assert.rejects(readRun(mock({},patch)),/No matching job/);
  }
  await assert.rejects(readRun(async()=>{throw Error('HTTP 403');}), /HTTP 403/);
});

test('Offline preview keeps the dated result and only filters confirmed checks', () => {
  const makeElement = () => ({
    dataset:{}, listeners:{}, attributes:{}, children:[],
    addEventListener(name,handler){ this.listeners[name]=handler; },
    append(child){ this.children.push(child); },
    replaceChildren(...children){ this.children=children; },
    focus(){}, setAttribute(name,value){ this.attributes[name]=value; },
    getAttribute(name){ return this.attributes[name]; }
  });
  const nodes = Object.fromEntries([...html.matchAll(/id="(health-[\w-]+)"/g)].map(([,id])=>[id,makeElement()]));
  const rows = Object.keys({...steps,...manual}).map(check => {
    const item = makeElement(), result = makeElement();
    item.dataset.check = check;
    item.querySelector = () => result;
    return item;
  });
  nodes['health-ledger'].querySelectorAll = () => rows;
  const stats = Object.keys({routing:1,cdn:1,manual:1}).map(stat => {
    const item = makeElement(), count = makeElement();
    item.dataset.stat = stat;
    item.querySelector = () => count;
    return item;
  });
  const doc = Object.assign(makeElement(), {
    documentElement:{lang:'en'}, getElementById:id=>nodes[id],
    querySelector:makeElement, querySelectorAll:()=>stats, createElement:makeElement
  });
  const script = fs.readFileSync('js/health.js','utf8');
  require('node:vm').runInNewContext(script,{document:doc, window:{location:{origin:'null'}}});
  assert.match(nodes['health-source'].textContent,/PR #25/);
  assert.match(nodes['health-stamp'].textContent,/2026-12-13 12:53 JST/);
  assert.ok(html.includes(nodes['health-source'].textContent));
  assert.ok(html.includes(nodes['health-stamp'].textContent));
  assert.equal(stats[2].querySelector().children[0],'0');
  assert.equal(stats[2].querySelector().children[1].textContent,'pending');
  assert.equal(stats[2].dataset.state,'observed');
  assert.equal(nodes['health-live'].hidden,false);
  assert.equal(nodes['health-empty'].hidden,true);
  nodes['health-open'].listeners.click();
  const item = key => rows.find(row => row.dataset.check === key);
  assert.equal(item('routing').hidden,true);
  assert.equal(item('transport').hidden,true);
  assert.equal(item('browser').hidden,true);
  assert.equal(item('workspace').querySelector().textContent,'Observed');
  assert.ok(rows.every(row=>row.hidden));
  assert.equal(nodes['health-live'].hidden,true);
  assert.equal(nodes['health-empty'].hidden,false);
  // An incomplete CI check should still appear even with no open manual items.
  item('routing').querySelector().dataset.state='unknown';
  nodes['health-open'].listeners.click();
  assert.equal(item('routing').hidden,false);
  assert.equal(nodes['health-live'].hidden,true);
  assert.equal(nodes['health-empty'].hidden,true);
  assert.equal(nodes['health-releases'].children.length,releases.length);
  assert.equal(nodes['health-matrix'].children.length,6);
  assert.match(nodes['health-change'].textContent,/Same results as PR #24/);
  assert.match(nodes['health-detail'].textContent,/HAR checks/);
  assert.ok(nodes['health-run'].href.endsWith('/49063762578'));
  const selectRun = title => nodes['health-releases'].children.find(button => button.children[0].textContent === title).listeners.click();
  selectRun('PR #24');
  assert.match(nodes['health-change'].textContent,/Links.*Browser tests/);
  assert.ok(nodes['health-run'].href.endsWith('/48991390421'));
  doc.documentElement.lang='ja';
  doc.listeners['lab:language']();
  assert.equal(item('cdn').querySelector().textContent,'合格');
  assert.equal(item('workspace').querySelector().textContent,'確認済み');
  assert.equal(stats[2].querySelector().children[1].textContent,'件の確認待ち');
  assert.equal(nodes['health-empty'].hidden,false);
  assert.equal(item('routing').hidden,true);
  selectRun('PR #23');
  assert.equal(nodes['health-current'].textContent,'PR #23');
  assert.equal(nodes['health-prior'].textContent,'PR #22');
  assert.equal(nodes['health-matrix'].children[5].children[2].textContent,'導入前');
  nodes['health-all'].listeners.click();
  assert.ok(rows.every(row=>!row.hidden));
  assert.equal(nodes['health-live'].hidden,false);
  assert.equal(nodes['health-empty'].hidden,true);
});
test('Release history compares only observed CI steps and never duplicates the same run', async()=>{
  assert.deepEqual(releases.map(r=>r.title),[25,24,23,22,21,20].map(n=>'PR #'+n));
  assert.equal(new Set(releases.map(r=>r.id)).size,releases.length);
  assert.deepEqual(Object.values(snapshot.checks),Array(6).fill('passed'));
  assert.deepEqual(differences(releases[1],snapshot),[]);
  assert.deepEqual(differences(releases[2],releases[1]),['links','browser']);
  assert.equal(timeline(snapshot).length,releases.length);
  assert.equal(timeline({...snapshot,run:'running'})[0].run,'running');
  const live=await readRun(mock());
  const list=timeline(live);
  assert.equal(list.length,releases.length+1);
  assert.equal(list[0].checks.cdn,'failed');
  assert.equal(list[1].checks.cdn,'passed');
  assert.ok(differences(snapshot,live).includes('cdn'));
  assert.ok(list.every(item=>!('workspace' in item.checks)));
});
