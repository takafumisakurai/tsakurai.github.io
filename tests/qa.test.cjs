'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {checks,blank,totals,include,csv,parseCSV,readCSV}=require('../js/qa.js');
const data=blank();
assert.equal(checks.length,12);
assert.equal(new Set(checks.map(item=>item.id)).size,12);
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
for(const lang of [0,1]){
  const saved=csv(data,lang,stamp);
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
  assert.deepEqual(await readCSV(file(csv(data,1,now),'QA.CSV')),{stamp:now,data});
  assert.equal((await readCSV(file(en,'qa.txt'))).error,'type');
  assert.equal((await readCSV(file(''))).error,'empty');
  assert.equal((await readCSV(file('あ'.repeat(22000)))).error,'size');
  assert.equal((await readCSV(file(Buffer.from([0xff])))).error,'read');
  console.log('PASS implementation QA filtering, progress, reset and safe bilingual CSV restore');
}
testFile().catch(error=>{console.error(error);process.exitCode=1;});
