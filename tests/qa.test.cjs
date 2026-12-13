'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {checks,editions,blank,totals,include,csv,parseCSV,readCSV}=require('../js/qa.js');
const {rules}=require('../js/har-qa.js');
const data=blank();
assert.equal(checks.length,12);
assert.equal(new Set(checks.map(item=>item.id)).size,12);
// The hero links to the same destination but would send eVar154=hero.
const home=fs.readFileSync('index.html','utf8');
const sdk=fs.readFileSync('lab/web-sdk.html','utf8');
const steps=id=>checks.find(item=>item.id===id).steps;
const [,jpSection,enSection]=home.match(/<h2 id="work-title" data-ja="([^"]+)">([^<]+)</);
const [,card]=home.match(/<a [^>]*data-project="incident"[^>]*>[\s\S]*?<span class="project-title">([^<]+)/);
assert.equal(card,'Technical Support Lab');
for(const [lang,section] of [enSection,jpSection].entries()){
  assert.ok(steps('A3')[lang].includes(section));
  assert.ok(steps('A3')[lang].includes(card));
  assert.match(steps('A3')[lang],/⌘.*Ctrl.*C4/);
  assert.doesNotMatch(steps('A3')[lang],/17件|17 missing/);
  assert.ok(steps('A1')[lang].includes('/?ts_qa=1&ts_debug=1&lang='+['en','ja'][lang]));
  assert.ok(steps('W1')[lang].includes('/lab/web-sdk.html?ts_debug=1&lang='+['en','ja'][lang]));
}
for(const [id,button] of [['W3','test'],['C4','deny']]){
  const [,jp,en]=sdk.match(new RegExp('id="'+button+'"[^>]* data-ja="([^"]+)">([^<]+)<'));
  assert.ok(steps(id)[0].includes(en) && steps(id)[1].includes(jp));
}
for(const {id,event,fields} of rules){
  for(const text of steps(id)){
    assert.ok(text.includes(event) && text.includes('eVar152='+fields.eVar152));
    for(const key of ['eVar154','eVar155','pageName','linkType']){
      if(key in fields)assert.ok(text.includes(key+'='+fields[key]));
    }
  }
}
assert.deepEqual(totals(data),{pending:12,pass:0,fail:0,blocked:0});
data[0].result='pass';data[1].result='blocked';data[2].result='fail';
assert.deepEqual(totals(data),{pending:9,pass:1,fail:1,blocked:1});
assert.equal(totals(blank()).pending,12);
const count=(scope,open)=>checks.filter((item,i)=>include(item,data[i],scope,open)).length;
assert.equal(count('all',true),11);
assert.equal(count('sdk',true),7);
assert.equal(count('analytics',false),8);
assert.equal(count('all',false),12);
assert.equal(include(checks[3],data[3],'sdk',false),false);
const stamp='2026-12-13T02:00:00Z';
data[0].note='\t=TEST("Hello, world")';
const en=csv(data,0,stamp);
assert.ok(en.startsWith('\uFEFF'));
assert.equal(en.split('\r\n').length,14);
assert.ok(en.includes('"\'\t=TEST(""Hello, world"")"'));
assert.ok(en.includes('"Blocked"'));
for(const start of ['=','+','-','@','＝','＋','－','＠']){
  data[1].note=' '+start+'123';
  assert.ok(csv(data,1,stamp).includes('"\' '+start+'123"'));
  assert.deepEqual(parseCSV(csv(data,1,stamp)),{stamp,data});
}
data[2].note='要調査\n次回';
assert.ok(csv(data,1,stamp).includes('"要調査\n次回"'));
assert.ok(csv(data,1,stamp).includes('"不合格"'));
data[3].note='確認, "Edge"\n\nWorkspace 反映待ち';
data[4].note="'=literal";
data[5].note='<b>plain text</b>';
data[9].note='='.repeat(500);
// Pin each published blank template. Append revisions instead of editing
// shipped text, then verify results and notes survive an import and re-save.
const templates=[
  ['74adeb7bb9fd32be61c27f8e508eeda538402ea642593efc365cc61a5e4f0ca7',
   'da474554e70457880b46a3e0d2700706895e5f2780c32409ce200388b7b80703'],
  ['9168db40f4ad2cb89d59324f68fc772b0663f7e2d6a7518eeb5126fb15fea60f',
   '47ff2655c62a166a57dbeacef84299add30fec164483a9363e332c12489fa209']
];
assert.equal(editions.length,templates.length);
for(const lang of [0,1]){
  const saved=csv(data,lang,stamp);
  const oldA3=editions[0].find(item=>item.id==='A3').steps[lang];
  assert.equal(parseCSV(saved.replace(steps('A3')[lang],oldA3)).error,'invalid');
  for(const [version,edition] of editions.entries()){
    const template=csv(blank(),lang,stamp,edition);
    assert.equal(createHash('sha256').update(template).digest('hex'),templates[version][lang]);
    const archived=csv(data,lang,stamp,edition);
    const restored=parseCSV(archived);
    assert.deepEqual(restored,{stamp,data});
    assert.equal(csv(restored.data,lang,stamp),saved);
    assert.equal(parseCSV(archived.replace('eVar154=projects','eVar154=hero')).error,'invalid');
    const a3=edition.find(item=>item.id==='A3');
    assert.equal(parseCSV(archived.replace(a3.steps[lang],a3.steps[1-lang])).error,'invalid');
    assert.equal(parseCSV(archived.replace(a3.steps[lang],steps('A2')[lang])).error,'invalid');
  }
  assert.deepEqual(parseCSV(saved),{stamp,data});
  assert.deepEqual(parseCSV(saved.slice(1).trimEnd().replaceAll('\r\n','\n')),{stamp,data});
  const restored=parseCSV(saved);
  restored.data[9].result='pass';
  assert.equal(parseCSV(saved).data[9].result,'pending');
  assert.equal(parseCSV(csv(restored.data,1-lang,stamp)).data[9].result,'pass');
}
const pasted=blank();
pasted[0].note='OK\u001b \n\tmore';
assert.equal(parseCSV(csv(pasted,1,stamp)).data[0].note,'OK  \n\tmore');
const [head,...body]=en.trimEnd().split('\r\n');
assert.equal(parseCSV([head,...body.reverse()].join('\n')).data[0].result,'pass');
for(const invalid of [
  '','\uFEFF','unrelated CSV',en.replace('Exported','Different'),en.slice(0,-5),
  en+body[0],en+'\r\n',en.replace('"C1"','"C2"'),en.replace('"C1"','"A5"'),
  en.replace('Blocked','Unknown'),en.replace('Shared','Web SDK'),en.replace('QA routing','Different test'),
  en.replace('In a fresh session','Other instructions'),en.replace(stamp,'2026-12-13T02:01:00Z'),
  en.replaceAll(stamp,'2026-02-30T02:00:00Z'),en.replace("'\t=TEST",'\t=TEST'),
  en.replace('Hello','Hello\0'),en.replace('Hello','x'.repeat(501)),en.replace('Hello','"X"'),
  en.replace('"ID"','"ID","Unexpected"'),en.trimEnd()+',',en.replace('Pending','未確認')
]) assert.ok(parseCSV(invalid).error);
for(const file of ['lab/qa.html','js/qa.js'])assert.doesNotMatch(fs.readFileSync(file,'utf8'),/tsMeasurement|\bfetch\(|XMLHttpRequest|sendBeacon|\.innerHTML|localStorage|sessionStorage|src="\/js\/measurement/);
async function testFile(){
  const file=(content,name='qa.csv')=>({name,
    size:Buffer.byteLength(content),arrayBuffer:async()=>Buffer.from(content)
  });
  const now='2026-12-13T02:00:00.000Z';
  for(const edition of editions)for(const lang of [0,1]){
    assert.deepEqual(await readCSV(file(csv(data,lang,now,edition),'QA.CSV')),{stamp:now,data});
  }
  assert.equal((await readCSV(file(en,'qa.txt'))).error,'type');
  assert.equal((await readCSV(file(''))).error,'empty');
  assert.equal((await readCSV(file('あ'.repeat(22000)))).error,'size');
  assert.equal((await readCSV(file(Buffer.from([0xff])))).error,'read');
  console.log('PASS implementation QA filtering, progress, reset and safe bilingual CSV restore');
}
testFile().catch(error=>{console.error(error);process.exitCode=1;});
