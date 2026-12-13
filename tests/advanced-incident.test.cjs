'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/incident.js');
const {model:m} = Advanced.modules.incident;
const {orders} = Advanced.context('incident');
const rows = m.evidence(orders);
const sql = text => m.query(text,rows).result;

assert.equal(rows.length,1000);
assert.equal(new Set(rows.map(r => r.id)).size,1000);
assert.deepEqual(sql(m.templates[0]), [[12000000,9156000,11016000]]);
assert.deepEqual(sql(m.templates[1]), [['pending',30,360000],['yes',110,1320000]]);
assert.equal(sql(m.templates[2]).length,8);
assert.deepEqual(sql(m.templates[3]), [['shop',852000],['test',312000]]);
assert.deepEqual(sql(m.templates[4]), [['JPY',648000],['JYP',204000]]);
assert.deepEqual(sql(m.templates[5]), [['loaded',480000],['queued',504000]]);
assert.deepEqual(sql(m.templates[6]), [[264000]]);
assert.deepEqual(sql("SELECT id FROM orders WHERE purchase_id = 'K0002' ORDER BY id DESC;"), [['K0006'],['K0002']]);
assert.deepEqual(sql("SELECT COUNT(*) FROM orders WHERE aa_gap > 0 AND cja_gap > 0"), [[22]]);
assert.deepEqual(sql("SELECT id, action FROM orders WHERE consent = 'yes' AND http = 0 ORDER BY id LIMIT 1")[0][1], 'spa');
assert.deepEqual(sql("SELECT COUNT(*), SUM(aa) FROM orders WHERE amount > 50000"),[[0,null]]);
assert.deepEqual(sql('select * from orders limit 1'),[Object.values(rows[0])]);
assert.deepEqual(sql('select * from orders limit 0'),[]);
assert.equal(sql("SELECT purchase_id, COUNT(*) AS n FROM orders WHERE http = 200 GROUP BY purchase_id").filter(r=>r[1]>1).length,54);
for (const bad of [
  'DELETE FROM orders', 'SELECT * FROM orders; SELECT * FROM orders',
  'SELECT id, COUNT(*) FROM orders', 'SELECT SUM(consent) FROM orders',
  "SELECT * FROM orders WHERE id = 'K0003' OR 1=1", 'SELECT * FROM customers',
  'SELECT constructor FROM orders','SELECT * FROM orders ORDER BY day x',
  'SELECT id FROM orders LIMIT 0.5', 'SELECT * FROM orders WHERE consent = 0',
  'SELECT id AS <script> FROM orders', 'SELECT id FROM orders'+' '.repeat(1000)
]) assert.throws(()=>sql(bad), SyntaxError, bad);

const before=m.replay(orders,[]);
assert.deepEqual(before,{total:12000000,aa:9156000,cja:11016000,pending:360000,overlap:264000,aaGap:2484000,cjaGap:984000});
assert.deepEqual(m.replay(orders,['consent']),before);
const fixes=['tag','route','duplicate','currency','late','filter'];
for (let n=0;n<64;n++) {
  const chosen=fixes.filter((_,idx)=>n & (1<<idx));
  const x=m.replay(orders,chosen);
  assert.equal(x.aa,before.aa+((n&1)?1320000:0)+((n&2)?312000:0)+((n&4)?648000:0)+((n&8)?204000:0));
  assert.equal(x.cja,before.cja+((n&16)?504000:0)+((n&32)?480000:0));
  assert.equal(x.aaGap+x.aa,11640000);
  assert.equal(x.cjaGap+x.cja,12000000);
}
const solution={
  causes:fixes,fixes,tested:true,trace:'pair',proof:'status',check:'unique',
  customer:'scope',executive:'ledger',gaps:['2484000','984000','264000']
};
assert.equal(m.grade(orders,m.initial()).total,0);
assert.deepEqual(m.grade(orders,solution),{parts:[30,20,15,15,10,10],total:100});
assert.equal(m.grade(orders,{...solution,causes:[...fixes,'stock']}).total,95);
assert.equal(m.grade(orders,{...solution,tested:false}).total,85);
assert.equal(m.grade(orders,{...solution,fixes:[...fixes,'refresh']}).total,85);
assert.deepEqual(m.evidence(orders),rows,'No fixture mutation');
console.log('PASS Advanced incident · 7 SQL templates, invalid queries, 64 replays and 100-point rubric');
