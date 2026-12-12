const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the same browser global without a DOM, network, cookies or storage.
const window = {};
vm.runInNewContext(fs.readFileSync('js/feed-validator.js', 'utf8'), { window });
const { validate, sample, brokenSample } = window.FeedValidator;
const quote = value => '"' + value.replace(/"/g, '""') + '"';
const arrayCell = values => quote(JSON.stringify(values));
const [header, first] = sample.split('\n');

function check(source, rows, columns, errors, warnings) {
  const result = validate(source);
  assert.deepEqual([result.rows, result.columns, result.errors, result.warnings],
    [rows, columns, errors, warnings], JSON.stringify(result));
  assert.equal(result.truncated, errors + warnings > 100);
  assert.equal(result.issues.length, Math.min(100, errors + warnings));
  for (const issue of result.issues) {
    assert.ok(issue.severity === 'error' || issue.severity === 'warning');
    assert.ok(Number.isInteger(issue.line) && issue.line > 0);
    assert.ok(issue.field && issue.en && issue.ja && issue.en !== issue.ja);
  }
  return result.issues;
}

check(sample, 3, 19, 0, 0);
const broken = check(brokenSample, 3, 19, 3, 1);
assert.deepEqual(Array.from(broken, issue => [issue.line, issue.field, issue.severity]), [
  [2, 'entity.value', 'error'], [3, 'entity.id', 'warning'],
  [3, 'entity.inventory', 'error'], [4, 'entity.id', 'error']
]);
assert.match(broken[1].en, /line 2/);
check(sample, 3, 19, 0, 0); // State does not leak between runs.

for (const eol of ['\n', '\r', '\r\n']) {
  // Adobe preamble lines are not regular CSV. Embedded commas, quotes,
  // # fragments and a line that looks like a template marker are cell data.
  const multi = first.replace('"Notebook, A5"', quote('A "quoted" name,' + eol + '## RECS #1'))
    .replace('/notebook', '/notebook#details');
  const source = ['\uFEFF## RECSinstructions, "keep the next lines', '', '## RECS',
    header, multi, '', first.replace('NB-01', 'bad/id'), ''].join(eol);
  const issues = check(source, 2, 19, 1, 0);
  assert.equal(issues[0].line, 8);
  assert.equal(issues[0].field, 'entity.id');
}

check('', 0, 0, 1, 0);
check('\uFEFF\n  \n## RECS instructions\n', 0, 0, 1, 0);
check(header, 0, 19, 1, 0);
check(header + '\nabc' + ','.repeat(18) + '\n', 1, 19, 0, 0);
check('entity.id\nI-1', 1, 1, 0, 1); // Short header advisory only.
check('"## RECSinstructions",,,\n"## RECSentity.id","entity.name"\nI-1,Pen', 1, 2, 0, 1);
check('## RECS "entity.id",entity.name\n## RECSbad,Pen', 1, 2, 1, 1);
check('entity.name\nDesk', 1, 1, 1, 1);
check('entity.name,"entity.id"\nDesk,001\nChair,1', 2, 2, 0, 1);
check('entity.id,entity.id,\nABC,ABC,', 1, 3, 2, 1);
check('entity.id,entity.environment\nABC,prod', 1, 2, 0, 2);
check(header + '\n,' + ','.repeat(17), 1, 19, 1, 0);
check(header + '\nx,y\n' + first + ',\n' + first, 3, 19, 2, 0);

for (const invalid of ['"unclosed\nnext', '"bad"suffix', 'un"quoted']) {
  const issues = check(header + '\n' + invalid, 1, 19, 1, 0);
  assert.equal(issues[0].line, 2);
  assert.equal(issues[0].field, '#1');
}
check('entity.id\n""', 1, 1, 1, 1);
check('entity.id\n' + 'x'.repeat(50) + '\n' + 'x'.repeat(51) + '\n' +
  'z'.repeat(1000) + '\n' + 'y'.repeat(1001), 4, 1, 1, 3);
check('entity.id\nA B\nX/Y\nQ&R\nD?E\nF%G\n"A,B"\nA_2-B', 7, 1, 6, 1);
check('entity.id,entity.value,entity.inventory\n1,0,0\n2,-1.75,-3\n3,,\n4,NaN,2.5\n5,"2,50",1e3', 5, 3, 4, 1);
check('entity.id,entity.margin,entity.tax_rate\n1,rate,10%', 1, 3, 0, 3);
check('entity.id,entity.categoryId\nx,' + 'あ'.repeat(250) + '\ny,' + 'あ'.repeat(251), 2, 2, 0, 2);

const custom = 'entity.id,entity.tags\n';
check(custom + 'x,[]\ny,"[1,2]"\nz,' + arrayCell(['a,b', 'b"c', 'あ']), 3, 2, 0, 1);
check(custom + 'x,' + arrayCell([1, '2']) + '\ny,[abc]\nz,[[1]]', 3, 2, 1, 3);
check(custom + 'x,' + arrayCell(Array(500).fill(1)) + '\ny,' + arrayCell(Array(501).fill(1)), 2, 2, 1, 1);
check(custom + 'x,' + arrayCell(['🍎'.repeat(100)]) + '\ny,' + arrayCell(['🍎'.repeat(101)]), 2, 2, 1, 1);
check(custom + 'x,' + 'é'.repeat(15000) + '\ny,' + '日'.repeat(10001), 2, 2, 0, 2);
check(custom + 'x,' + arrayCell(Array(151).fill('a'.repeat(100))), 1, 2, 0, 2);
check('entity.id,' + Array.from({ length: 101 }, (_, i) => 'entity.attr' + i).join(',') +
  '\nx' + ','.repeat(101), 1, 102, 1, 0);

// User-supplied data, including untrusted headers, stays out of diagnostics.
const confidential = validate('entity.id,entity.private-name,private-name\nprivate/name,[private-text],private-text');
assert.doesNotMatch(JSON.stringify(confidential), /private/);

check(header + '\n' + 'x,y\n'.repeat(100), 100, 19, 100, 0);
check(header + '\n' + 'x,y\n'.repeat(2500), 2500, 19, 2500, 0);
check(header + '\n' + ','.repeat(2 ** 21 - 512), 1, 19, 1, 0);
check(custom + 'x,' + '['.repeat(100001) + ']'.repeat(100001), 1, 2, 0, 2);
console.log('PASS FeedValidator CSV, templates, field checks, bilingual diagnostics and bounds');
