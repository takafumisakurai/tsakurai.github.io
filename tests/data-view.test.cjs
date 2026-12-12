'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {calculate, compare, events, segment} = require('../js/data-view.js');
const original = JSON.stringify(events);
const settings = {minimum:0, timeout:60, allocation:'recent', metric:'revenue'};
const demo = compare(settings);
assert.equal(demo.before.sessions,6);
assert.equal(demo.after.sessions,4);
assert.deepEqual(demo.before.totals,{email:12000,search:6000,social:10000,missing:16000});
assert.deepEqual(demo.after.totals,{email:20000,search:6000,social:10000,missing:8000});
assert.deepEqual(demo.moved.map(r => r.event.id),[9]);
assert.equal(demo.before.rows[8].source,null);
assert.equal(demo.after.rows[8].source.id,1);
assert.equal(demo.after.rows[8].gap,36);
assert.equal(demo.after.rows[13].source,null);
const email = {match:'email',scope:'session',model:'linear'};
const beforeEmail = segment(demo.before,email);
const afterEmail = segment(demo.after,email);
assert.deepEqual([beforeEmail.people,beforeEmail.sessions,beforeEmail.events,beforeEmail.total],[2,2,4,12000]);
assert.deepEqual([afterEmail.people,afterEmail.sessions,afterEmail.events,afterEmail.total],[2,2,9,26000]);
assert.deepEqual(afterEmail.orders.map(e=>e.id),[7,9,11,13]);
assert.deepEqual(afterEmail.earlier.map(e=>e.id),[7]);
assert.deepEqual(afterEmail.view,{email:20000,search:2000,social:4000,missing:0});
// #07 in shopper C's session predates the email. It belongs to the segment,
// but its only touch before purchase is Search.
assert.deepEqual(afterEmail.credits,{email:16000,search:8000,social:2000,missing:0});
assert.deepEqual(segment(demo.after,{...email,model:'first'}).credits,
  {email:12000,search:14000,social:0,missing:0});
assert.equal(segment(demo.after,{...email,scope:'event'}).total,0);
assert.equal(segment(demo.before,{...email,scope:'person'}).sessions,4);
const rawSearch = segment(demo.after,{...email,match:'search',scope:'event'});
assert.equal(rawSearch.total,4000);
assert.ok(Math.abs(rawSearch.credits.search - 4000*2/3)<1e-7);
assert.ok(Math.abs(rawSearch.credits.social - 4000/3)<1e-7);

const first = compare({...settings,allocation:'original'}).after;
assert.equal(first.rows[4].source.id,2);
assert.equal(first.rows[10].source.id,6);
assert.equal(first.rows[12].source.id,1);
assert.deepEqual(first.totals,{email:12000,search:24000,social:0,missing:8000});
const edge = calculate([
  {person:'X',minute:0,channel:'email'},
  {person:'Y',minute:11,channel:'search'},
  {person:'X',minute:30,amount:4500},
  {person:'X',minute:60,amount:5000},
  {person:'X',minute:91,amount:6000}
], {...settings,minimum:5000,timeout:30});
assert.deepEqual(edge.rows.map(r=>r.session),[1,1,1,1,2]);
assert.equal(edge.sessions,3);
assert.deepEqual(edge.totals,{email:5000,search:0,social:0,missing:6000});
for (const allocation of ['recent','original','off']) {
  for (const timeout of [10,30,60]) {
    for (const minimum of [0,5000,10000]) {
      for (const metric of ['revenue','orders']) {
        const {before,after,moved,excluded} = compare({allocation,timeout,minimum,metric});
        assert.equal(after.sessions,{10:9,30:6,60:4}[timeout]);
        assert.equal(after.total,(metric === 'orders' ? {0:7,5000:4,10000:1} : {0:44000,5000:34000,10000:12000})[minimum]);
        assert.equal(before.total,metric === 'orders' ? 7 : 44000);
        assert.equal(Object.values(after.totals).reduce((a,b)=>a+b),after.total);
        assert.equal(excluded.length + after.rows.filter(row=>row.included).length,7);
        for (const match of ['all','search','email','social']) {
          for (const model of ['first','last','linear']) {
            let priorEvents = 0;
            for (const scope of ['event','session','person']) {
              const data = segment(after,{match,model,scope});
              assert.ok(data.events >= priorEvents);
              priorEvents = data.events;
              assert.equal(Object.values(data.view).reduce((a,b)=>a+b),data.total);
              assert.ok(Math.abs(Object.values(data.credits).reduce((a,b)=>a+b) - data.total) < 1e-7);
              if (match === 'all') {
                assert.deepEqual(data.view,after.totals);
                assert.equal(data.sessions,after.sessions);
                assert.equal(data.people,3);
              }
              if ((allocation==='recent' && model==='last') || (allocation==='original' && model==='first')) {
                assert.deepEqual(data.credits,data.view);
              }
            }
          }
        }
        assert.ok(moved.every(row=>row.included && row.credit !== before.rows[row.event.id-1].credit));
        for (const row of after.rows) {
          if (!row.source) continue;
          assert.ok(row.source.id <= row.event.id);
          assert.equal(row.source.person,row.event.person);
          assert.equal(after.rows[row.source.id-1].session,row.session);
          if (allocation === 'off') assert.equal(row.source,row.event);
        }
      }
    }
  }
}
assert.equal(JSON.stringify(events),original);

const html = fs.readFileSync('lab/data-view.html','utf8');
for (const name of ['compare','segments','attribution']) assert.ok(html.includes('/lab/'+name+'.html'));
const source = fs.readFileSync('js/data-view.js','utf8');
assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),
  ['/js/lab-shell.js','/js/data-view.js','/js/resource-links.js', '/js/discovery.js','/js/lab-share.js','/js/lab-export.js']);
assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|sendBeacon|sessionStorage|localStorage|tsMeasurement)\b/);
class Node {
  style={};
  children=[];
  append(...nodes) {this.children.push(...nodes);}
  replaceChildren(...nodes) {this.children=nodes;}
  addEventListener(type,handler) {this[type]=handler;}
  setAttribute(name,value) {this[name]=value;}
}
const nodes={};
for (const [,id] of html.matchAll(/\sid="([^"]+)"/g)) {
  assert.ok(!nodes[id],id);
  nodes[id]=new Node();
}
for (const [,id,body] of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)) {
  nodes[id].value=body.match(/value="([^"]+)" selected/)?.[1] ?? body.match(/value="([^"]+)"/)?.[1];
}
const document = Object.assign(new Node(),{getElementById:id=>nodes[id],createElement:()=>new Node()});
let ja=false;
vm.runInNewContext(source, {document,window:{LabUI:{text:(en,jp)=>ja?jp:en}}});
const node = key => nodes['dv-'+key];
function select(key,value) {node(key).value=value; node(key).change();}
assert.equal(node('order').children.length,7);
assert.equal(node('events').children.length,14);
assert.equal(node('events').children[8]['aria-current'],'true');
assert.equal(node('bars').children.length,4);
assert.match(node('credit-b').textContent,/Email · ¥8,000/);
assert.match(node('why-b').textContent,/#01/);
assert.match(node('impact').textContent,/#09/);
const afterCell = (id,row) => node(id).children[row].children[2].textContent;
assert.equal(afterCell('sizes',3),'¥26,000');
assert.equal(afterCell('split',0),'¥16,000');
select('model','last');
assert.equal(afterCell('split',0),'¥20,000');
select('scope','event');
assert.match(node('orders').textContent,/No orders/);
select('match','search');
assert.match(node('orders').textContent,/#08/);
select('scope','person');
assert.equal(afterCell('sizes',1),3);
select('timeout','30');
assert.equal(afterCell('sizes',1),4);
assert.match(node('impact').textContent,/totals match/);
select('allocation','off');
select('metric','orders');
select('order','8');
assert.match(node('credit-b').textContent,/Search · 1 order/);
select('minimum','5000');
assert.equal(node('total-b').textContent,'4');
assert.equal(node('credit-b').textContent,'Excluded');
ja=true;
document['lab:language']();
assert.equal(node('order').value,'8');
assert.equal(node('credit-b').textContent,'集計対象外');
assert.match(node('why-b').textContent,/¥5,000/);
node('reset').click();
assert.equal(node('total-b').textContent,'¥44,000');
assert.equal(node('order').value,'9');
assert.match(node('credit-b').textContent,/メール/);
assert.match(node('gap').textContent,/36分/);
assert.equal(node('match').value,'email');
assert.equal(node('scope').value,'session');
assert.equal(node('model').value,'linear');
assert.equal(node('model-title').textContent,'均等');
assert.match(node('orders').textContent,/集計対象注文.*#07.*#09.*#11.*#13.*#07.*購入後/);
console.log('PASS CJA Data View · 54 view configurations, 1944 segment/attribution combinations, channel credit, timeouts, order filters, trace, language and reset');
