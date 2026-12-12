'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {rows,find,sdk}=require('../js/reference.js');
const measurement=fs.readFileSync('js/measurement.js','utf8');
const standalone=fs.readFileSync('js/web-sdk-lab.js','utf8');
assert.equal(new Set(rows.map(r=>r.id)).size, rows.length);
assert.equal(find('eVar','').length,12);
assert.equal(find('event','').length,12);
for(const row of rows){
  if(row.type==='eVar') assert.ok(measurement.includes(row.id.slice(4)+":'"+row.key.slice(3)+"'"),row.id);
  if(row.type==='event'){
    if(row.id==='event160')assert.ok(measurement.includes('eventMap[name] || 160'));
    else assert.ok(measurement.includes(row.key+':'+row.id.slice(5)),row.id);
  }
  if(sdk[row.id]){
    assert.ok(standalone.includes(row.id));
    for(const v of sdk[row.id].split(' / '))assert.ok(standalone.includes("'"+v+"'"),v);
  }
}
assert.equal(find('all','eVar154').length,1);
assert.equal(find('all','ＥＶＡＲ１５４')[0].key,'ts.placement');
assert.equal(find('eVar','クリック')[0].id,'eVar154');
assert.equal(find('prop','grid')[0].path,'xdm._experience.analytics.customDimensions.props.prop2');
assert.equal(find('XDM','purchaseID')[0].id,'order');
assert.equal(find('event','navigation_click')[0].id,'event152');
assert.equal(find('prop','event152').length,0);
assert.equal(find('all','').length,rows.length);
assert.equal(find('eVar','web sdk').length,6);
for(const file of ['reference.html','js/reference.js'])assert.doesNotMatch(fs.readFileSync(file,'utf8'),/tsMeasurement|\bfetch\(|XMLHttpRequest|sendBeacon|\.innerHTML|localStorage|sessionStorage|src="\/js\/measurement/);
console.log('PASS Solution Design Reference matches adapter keys, standalone values and bilingual search');
