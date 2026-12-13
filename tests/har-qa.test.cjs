'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {analyze,sample:checkout}=require('../js/har.js');
const {report,reports,sample,csv,rules}=require('../js/har-qa.js');
const {rows,sdk}=require('../js/reference.js');
const {checks}=require('../js/qa.js');
const code=fs.readFileSync('js/har-qa.js','utf8');
assert.doesNotMatch(code,/\bfetch\(|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|\.cookie\b|\.headers\b|\.response\.content|console\./);
for (const route of ['lab/har.html','lab/har-diff.html']) {
  const html=fs.readFileSync(route,'utf8');
  assert.match(html,/connect-src 'none'/);
  assert.ok(html.includes('id="spec"') && html.includes('/css/har-qa.css'));
  assert.ok(html.includes('/js/har-qa.js') && html.indexOf('/js/har-qa.js') < html.indexOf('/js/har.js'));
  for (const {id,kind,event,fields} of rules) {
    assert.ok(checks.some(check=>check.id===id));
    const eventName=kind==='aa' ? rows.find(row=>row.id===event).key : sdk[event];
    assert.equal(fields.eVar152,eventName);
    assert.ok(html.includes(id+' · '+event));
    for (const [key,expected] of Object.entries(fields)) {
      assert.ok(html.includes(key+'='+expected));
      if (kind==='edge' && key!=='linkType') assert.ok(sdk[key].split(' / ').includes(expected));
      if (key.startsWith('eVar')) assert.ok(rows.some(row=>row.id===key));
    }
  }
}
const [a,b]=sample().map(analyze);
const initial=report(a).checks;
assert.deepEqual(initial.map(item=>item.state),['match','missing','different','repeat']);
assert.deepEqual(initial[1].missing,['eVar155']);
assert.deepEqual(initial[2].different,['eVar161']);
assert.equal(initial[3].count,2);
assert.equal(report(b).checks.length,4);
assert.ok(report(b).checks.every(check=>check.state==='match'));
assert.deepEqual(report(a,'aa').checks.map(check=>check.rule.id),['A2','A3']);
assert.deepEqual(report(a,'edge').checks.map(check=>check.rule.id),['W2','W3']);
assert.deepEqual(report(analyze(checkout())).checks,[]);
const input=(...entries)=>analyze({log:{entries}});
const aaOnly=sample()[1].log.entries.slice(0,2);
const pair={before:{analysis:b},after:{analysis:input(...aaOnly)}};
const states=(captures,scope)=>reports(captures,scope).map(side=>side.checks.map(hit=>hit.state));
assert.deepEqual(states(pair),[Array(4).fill('match'),['match','match','missing','missing']]);
assert.match(csv(pair,'auto'),/B,Web SDK,W2,event151,0,missing,event151,/);
assert.match(csv(pair,'auto'),/B,Web SDK,W3,event160,0,missing,event160,/);
assert.deepEqual(states({before:pair.after,after:pair.before}),states(pair).reverse());
assert.deepEqual(states({after:pair.after}),[['match','match']]);
assert.deepEqual(states(pair,'aa'),[['match','match'],['match','match']]);
assert.doesNotMatch(csv(pair,'aa'),/Web SDK,W[23]/);
const aa=(query,body)=>({request:{method:body?'POST':'GET',url:'https://test.example/b/ss/lab?'+query,postData:{text:body}},response:{status:200}});
assert.deepEqual(report(input(...aaOnly,aa('events=event5%3D3'))).checks.map(c=>c.state),['match','match']);
const qualified=sample()[1].log.entries.slice(0,2);
qualified[0].request.url=qualified[0].request.url.replace('event151','event151%3D3');
assert.deepEqual(report(input(...qualified)).checks.map(c=>c.state),['review','match']);
const edge=text=>({request:{method:'POST',url:'https://test.example/ee/v1/interact',postData:{text}},response:{status:200}});
const unread={before:pair.before,after:{analysis:input(...aaOnly,edge('broken'))}};
assert.deepEqual(states(unread)[1],['match','match','review','review']);
assert.match(csv(unread,'auto'),/B,Web SDK,W2,event151,0,review,,/);
const batch=(...data)=>edge(JSON.stringify({events:data.map(analytics=>({data:{__adobe:{analytics}}}))}));
const sdkPage={...rules[2].fields,events:'event151'};
const sdkClick={...rules[3].fields,events:'event160'};
const event=(capture,scope='auto')=>report(capture,scope).checks;
const click='v151=portfolio&v152=navigation_click&v154=projects&v155=incident&v158=true&v161=qa';
assert.deepEqual(event(input(aa('ev=event152',click))).map(c=>c.state),['missing','match']);
assert.deepEqual(event(input(aa(click)))[1].missing,['event152']);
assert.equal(event(input(aa(click+'&ev=event152&v155=incident')))[1].state,'review');
assert.equal(event(input(aa('ev=event152&c.&'+click+'&.c')))[1].state,'missing');
assert.equal(event(input(aa('ev=event151,event152&'+click)))[1].state,'review');
assert.deepEqual(event(input(),'both').map(c=>c.state),Array(4).fill('missing'));
assert.deepEqual(event(input(batch(sdkPage,sdkClick))).map(c=>c.state),['match','match']);
assert.deepEqual(event(input(batch(sdkPage,sdkPage,sdkClick))).map(c=>c.state),['repeat','match']);
// Neither data in a sibling event nor an XDM field may complete a different hit.
const {eVar161,...partial}=sdkPage;
assert.deepEqual(event(input(batch(partial,{eVar161})))[0].missing,['eVar161']);
const xdm=edge(JSON.stringify({events:[{xdm:{_experience:{analytics:{customDimensions:{eVars:{eVar161}}}}},data:{__adobe:{analytics:partial}}}]}));
assert.deepEqual(event(input(xdm))[0].missing,['eVar161']);
for (const invalid of [edge('broken'),edge('{"events":[]}'),edge('x'.repeat(131073)),batch({events:[1]}),null]) {
  assert.ok(event(input(batch(sdkPage,sdkClick),invalid)).every(item=>item.state==='review'));
}
const secret='DO_NOT_EXPORT';
const privateHit=aa('v1='+secret+'&ev=event152&'+click.replace('incident','=cmd|'+secret));
privateHit.request.headers=[{name:'Authorization',value:secret}];
privateHit.request.cookies=[{name:'session',value:secret}];
privateHit.response={status:503,content:{text:secret}};
const local=input(privateHit,batch({...sdkClick,linkType:secret}));
assert.equal(report(local).servicesSeen[0].failed,1);
const forbidden=/DO_NOT_EXPORT|Authorization|session|cmd|v1=|test\.example|https?:|demo\.example|\b202[0-9]-|page_view|navigation_click|incident|development/i;
assert.doesNotMatch(JSON.stringify(local),forbidden);
const output=csv({before:{source:'local',analysis:local},after:{source:'spec',analysis:b}},'both');
assert.doesNotMatch(output,forbidden);
assert.doesNotMatch(output,/eVar1\b/);
assert.ok(output.startsWith('\uFEFF'));
assert.match(output,/local,A,AppMeasurement,A3,event152,1,different,,eVar155/);
assert.match(output,/local,A,Web SDK,W3,event160,1,different,,linkType/);
assert.match(output,/sample,B,Web SDK,W3,event160,1,match,,/);
for (const line of output.trim().split('\r\n')) {
  assert.equal(line.split(',').length,9);
  assert.doesNotMatch(line,/(?:^|,)[=+@-]/);
}
console.log('PASS HAR QA reference, per-event isolation, partial inputs, repeat candidates and allowlisted CSV');
