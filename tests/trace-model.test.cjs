const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = {};
vm.runInNewContext(fs.readFileSync('js/trace-model.js', 'utf8'), { window });
const classify = (actions, attempted, accepted, reported) =>
  window.TraceModel.predict({ actions, attempted, accepted, reported });

// Exhaust every healthy batch and isolated stage mismatch, including
// 0/0/0/0, complete loss, and gaps as small as one event out of 100.
function unanimous(label, ...counts) {
  assert.deepEqual({ ...classify(...counts) }, { label, votes: 5, k: 5 }, counts.join('/'));
}
for (let n = 0; n <= 100; n++) {
  unanimous('normal', n, n, n, n);
  for (let m = 0; m < n; m++) {
    unanimous('missing', n, m, m, m);
    unanimous('duplicate', m, n, n, n);
    unanimous('transport', n, n, m, m);
    unanimous('reporting', n, n, n, m);
  }
}

assert.deepEqual({ ...classify(20, 10, 5, 5) }, { label: 'missing', votes: 3, k: 5 });
assert.equal(classify(100, 97, 20, 18).label, 'transport');
assert.deepEqual(classify(10, 9, 9, 8), classify(100, 90, 90, 80));
for (const counts of [
  [-1, 2, 2, 1], [0, 101, 0, 0], [1.5, 2, 2, 1], ['4', 4, 4, 4],
  [6, 0, 1, 1], [6, 5, 4, 5], [4, 4, 4], [3, 2, NaN, 0]
]) {
  assert.throws(() => classify(...counts), { name: 'RangeError' });
}
console.log('PASS TraceModel single-stage, mixed, scale, boundary and invalid batches');
