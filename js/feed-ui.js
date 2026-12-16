(() => {
  'use strict';
  const api = window.FeedValidator;
  const get = id => document.getElementById('feed-' + id);
  const quantity = (value, name) => value + ' ' + name + (value === 1 ? '' : 's');
  const limit = 2 * 1024 * 1024;
  const csv = get('csv'), file = get('file'), list = get('issues');
  const text = (en, ja) => document.documentElement.lang === 'ja' ? ja : en;
  const prompts = {
    empty: ['Choose a sample or add a CSV file', 'サンプルを選ぶか、CSVを入力してください'],
    edited: ['Ready to validate', '「検証する」を押して内容を確認してください'],
    reading: ['Reading locally…', 'ファイルを読み込み中…'],
    size: ['The CSV exceeds 2 MiB.', 'CSVのサイズが2 MiBを超えています。'],
    encoding: ['Choose a readable UTF-8 file.', '読み取り可能なUTF-8のCSVを選択してください。']
  };
  let generation = 0, state = 'empty', result;
  function render() {
    list.replaceChildren();
    get('next').hidden = !result || csv.value !== api.shopSample;
    const status = get('status'), counts = get('counts');
    counts.hidden = !result;
    counts.textContent = '';
    if (!result) {
      status.textContent = text(...prompts[state]);
      return;
    }
    const {rows, columns, errors, warnings, issues, truncated} = result;
    status.textContent = errors || warnings
      ? text(quantity(errors, 'error') + ' · ' + quantity(warnings, 'warning'), 'エラー ' + errors + '件 · 警告 ' + warnings + '件')
      : text('No issues found', '問題は見つかりませんでした');
    counts.textContent = text(quantity(rows, 'data row') + ' · ' + quantity(columns, 'column'), 'データ ' + rows + '行 · ' + columns + '列')
      + (truncated ? text(' · Showing the first 100 issues', ' · 先頭100件を表示') : '');
    for (const issue of issues) {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.className = issue.severity;
      const severity = issue.severity === 'error' ? text('Error','エラー') : text('Warning','警告');
      const line = issue.line ? text('Line ' + issue.line, issue.line + '行目') : '';
      title.textContent = [severity, line, issue.field].filter(Boolean).join(' · ');
      item.append(title, document.createTextNode(text(issue.en,issue.ja)));
      list.appendChild(item);
    }
  }
  function clearResult(message) {
    state = message;
    result = null;
    render();
  }
  function exceedsLimit(value) {
    return value.length > limit || new TextEncoder().encode(value).length > limit;
  }
  function check() {
    generation++;
    if (exceedsLimit(csv.value)) return clearResult('size');
    if (!csv.value.trim()) return clearResult('empty');
    result = api.validate(csv.value);
    render();
  }
  function fill(value) {
    csv.value = value;
    csv.scrollLeft = csv.scrollTop = 0;
    check();
  }
  const product = get('product');
  for (const item of api.products) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name + ' · ' + item.id;
    product.appendChild(option);
  }
  function chooseProduct() {
    const chosen = api.products.find(item => item.id === product.value) || api.products[0];
    get('preview').href = '/lab/shop.html#' + chosen.id;
    get('delivery').href = '/lab/target/recommendations.html#' + chosen.id;
  }
  chooseProduct();
  product.addEventListener('change',chooseProduct);
  get('shop').addEventListener('click',() => fill(api.shopSample));
  get('good').addEventListener('click',() => fill(api.sample));
  get('broken').addEventListener('click',() => fill(api.brokenSample));
  get('run').addEventListener('click',check);
  get('choose').addEventListener('click',() => file.click());
  get('clear').addEventListener('click',() => {fill(''); csv.focus();});
  csv.addEventListener('input', () => {
    generation++;
    clearResult(exceedsLimit(csv.value) ? 'size' : csv.value ? 'edited' : 'empty');
  });
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    const request = ++generation;
    csv.value = '';
    if (selected.size > limit) return clearResult('size');
    clearResult('reading');
    try {
      const bytes = await selected.arrayBuffer();
      if (generation !== request) return;
      fill(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
    } catch (_) {
      if (generation === request) clearResult('encoding');
    }
  });
  // Drop any pasted data and cancel pending reads when leaving the project.
  const reset = () => fill(api.sample);
  get('validator').addEventListener('close',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('portfolio:language',render);
  // Start with the four fixed products. The original format example remains
  // available independently, including on reset after the dialog closes.
  fill(api.shopSample);
})();
