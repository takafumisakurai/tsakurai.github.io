// Local preflight checks for Adobe Target Recommendations CSV feeds.
// See https://experienceleague.adobe.com/en/docs/target/using/recommendations/entities/feeds/feeds
// and https://experienceleague.adobe.com/en/docs/target/using/troubleshoot/target-limits
(function (w) {
  'use strict';

  const sample = [
    '## RECSentity.id,entity.name,entity.categoryId,entity.message,entity.thumbnailUrl,entity.value,entity.pageUrl,entity.inventory,entity.margin,entity.last_updated_by,entity.tags,entity.availability,entity.tax_country,entity.tax_region,entity.tax_rate,entity.product_type,entity.item_group_id,entity.color,entity.size',
    'NB-01,"Notebook, A5","Paper,Stationery",Plain,/img/nb.jpg,12.50,/notebook,24,0.20,csv,"[""new"",""paper""]",in stock,US,CA,8.25,Notebook,NB,Blue,A5',
    'PN-02,Fountain pen,Stationery,Fine tip,/img/pen.jpg,35.00,/pen,8,0.25,csv,"[""ink""]",in stock,US,CA,8.25,Pen,PN,Black,F',
    'IN-03,Ink,Stationery,Refill,/img/ink.jpg,9.80,/ink,15,0.15,csv,"[""ink"",""refill""]",in stock,US,CA,8.25,Ink,IN,Navy,30ml'
  ].join('\n');
  const brokenSample = sample.replace('12.50', '"12,50"').replace('PN-02', 'NB-01')
    .replace('/pen,8,', '/pen,1.5,').replace('IN-03', '');

  // This fixed catalog mirrors the four entity IDs in the Target adapter.
  // User-supplied CSV never supplies products, URL fragments or event data.
  const products = Object.freeze(['Notebook','Mug','Bag','Pen'].map(label => Object.freeze({
    id: 'ts-lab-' + label.toLowerCase(), name: 'Lab ' + label, price: 100, stock: 100
  })));
  const shopSample = [
    sample.split('\n')[0],
    ...products.map(({id, name, price, stock}) => [
      id, name, 'tsakurai-target-lab', 'Validation item', '', price,
      'https://www.tsakurai.com/lab/target/recommendations.html', stock, '', 'csv',
      '', 'in stock', '', '', '', '', '', '', ''
    ].join(','))
  ].join('\n');

  const MAX_ISSUES = 100;
  const MAX_COLUMNS = 256; // Local memory guard for very wide or malformed input.
  const standard = new Set([
    'entity.id', 'entity.name', 'entity.categoryId', 'entity.brand', 'entity.pageUrl',
    'entity.thumbnailUrl', 'entity.message', 'entity.inventory', 'entity.value', 'entity.margin',
    'entity.event.detailsOnly', 'entity.last_updated_by', 'entity.environment'
  ]);

  // Consume one record at a time. A quoted newline advances the physical line
  // counter without starting a new record. Keep empty cells, including the last.
  function readCSV(text, visit, error) {
    let pos = text.startsWith('\uFEFF') ? 1 : 0;
    let line = 1;
    let preamble = true;
    const marker = /[ \t]*("?)##[ \t]*RECS[ \t]*/iy;
    const attribute = /"?entity\./iy;
    const newline = () => text[pos] === '\r' || text[pos] === '\n';
    function advanceLine() {
      if (text[pos++] === '\r' && text[pos] === '\n') pos++;
      line++;
    }

    while (pos < text.length) {
      // Adobe's template prefixes both its instructions and the real header.
      marker.lastIndex = pos;
      const prefix = preamble && marker.exec(text);
      if (prefix) {
        attribute.lastIndex = marker.lastIndex;
        if (!attribute.test(text)) {
          while (pos < text.length && !newline()) pos++;
          if (newline()) advanceLine();
          continue;
        }
        // A spreadsheet may also quote the entire first header cell.
        if (!prefix[1]) pos = marker.lastIndex;
      }

      const firstLine = line;
      const start = pos;
      const cells = [];
      let count = 0;
      let malformed = false;
      function syntax(en, ja) {
        if (!malformed) error(firstLine, '#' + (count + 1), en, ja);
        malformed = true;
      }

      while (true) {
        let cell;
        if (text[pos] === '"') {
          const begin = ++pos;
          while (pos < text.length) {
            if (text[pos] === '"') {
              if (text[pos + 1] !== '"') break;
              pos += 2;
            } else if (newline()) advanceLine();
            else pos++;
          }
          cell = text.slice(begin, pos).replace(/""/g, '"');
          if (pos === text.length) {
            syntax('Close the quoted field with a double quote.', '項目の末尾に二重引用符を追加して、引用を閉じてください。');
          } else {
            pos++;
            if (pos < text.length && !newline() && text[pos] !== ',') {
              syntax('Use a comma or line break after the closing quote.', '閉じる二重引用符の直後にはカンマか改行を入れてください。');
              while (pos < text.length && !newline() && text[pos] !== ',') pos++;
            }
          }
        } else {
          const begin = pos;
          while (pos < text.length && !newline() && text[pos] !== ',') pos++;
          cell = text.slice(begin, pos);
          if (cell.includes('"')) {
            syntax('Quote the entire field and double any quotes inside it.', '項目全体を二重引用符で囲み、内部の二重引用符は2つ重ねてください。');
          }
        }
        if (++count <= MAX_COLUMNS) cells.push(cell);
        if (text[pos] !== ',') break;
        pos++;
      }
      if (count > MAX_COLUMNS) {
        error(firstLine, 'CSV', 'This checker reads up to 256 columns. Check the delimiters or split the feed.',
          'このツールでは256列まで確認できます。区切り文字を確認するか、フィードを分割してください。');
        malformed = true;
      }
      if (pos > start && !(count === 1 && text[start] !== '"' && !cells[0].trim())) {
        if (prefix && prefix[1]) cells[0] = cells[0].replace(/^##[ \t]*RECS[ \t]*/i, '');
        preamble = false;
        visit(firstLine, cells, count, malformed);
      }
      if (newline()) advanceLine();
    }
  }

  function exceeds(text, limit) {
    if (text.length <= limit) return false;
    let count = 0;
    for (const character of text) if (++count > limit) return true;
    return false;
  }

  function checkCustom(line, field, value, error, warn) {
    if (value.startsWith('[')) {
      // Avoid allocating a tree for an unusually large, possibly nested input.
      // Even 15,000 JSON-escaped surrogate pairs use only 180,000 characters.
      if (value.length > 200000) {
        warn(line, field, 'This checker skips JSON over 200,000 characters. Check the array length and remove excess spaces.',
          'このツールでは20万文字を超える JSON の解析を省略します。要素数と余分な空白を確認してください。');
        return;
      }
      let items;
      try {
        items = JSON.parse(value);
      } catch {
        warn(line, field, 'For multiple values, use a valid JSON array such as ["red","blue"].',
          '複数値を指定する場合は ["red","blue"] のような正しい JSON 配列を使ってください。');
        return;
      }
      if (items.length > 500) {
        error(line, field, 'Limit the array to 500 values.', '配列の要素を500件以内にしてください。');
        return;
      }
      if (items.some(item => typeof item === 'object')) {
        warn(line, field, 'Use a flat list of values. Nested arrays are treated as a single value.',
          '配列の要素には文字列や数値を使ってください。入れ子の配列は単一値として扱われます。');
        return;
      }
      if (items.some(item => typeof item !== typeof items[0])) {
        error(line, field, 'Use the same data type for all array values.', '配列内の値をすべて同じデータ型に統一してください。');
      }
      if (items.some(item => exceeds(String(item), 100))) {
        error(line, field, 'Limit each array value to 100 characters.', '配列の各要素を100文字以内にしてください。');
      }
      value = items.join('');
    }
    const limit = /[\u0800-\uFFFF]/.test(value) ? 10000 : 15000;
    if (exceeds(value, limit)) {
      warn(line, field, 'Check the custom attribute length. The limit depends on the language (10,000 or 15,000 characters).',
        'カスタム属性の長さを確認してください。上限は言語によって10,000文字または15,000文字です。');
    }
  }

  function validate(text) {
    const result = { rows: 0, columns: 0, errors: 0, warnings: 0, issues: [], truncated: false };
    // Diagnostics use fixed field names or column numbers, never input values.
    function report(severity, line, field, en, ja) {
      result[severity === 'error' ? 'errors' : 'warnings']++;
      if (result.issues.length < MAX_ISSUES) result.issues.push({ severity, line, field, en, ja });
      else result.truncated = true;
    }
    const error = report.bind(null, 'error');
    const warn = report.bind(null, 'warning');
    const ids = new Map();
    const columns = new Map();
    let headerLine = 0;

    function readHeader(line, cells) {
      let custom = 0;
      cells.forEach((raw, index) => {
        const name = raw.trim();
        const field = '#' + (index + 1);
        if (!name) {
          error(line, field, 'Add a column name or remove the extra comma.', '列名を入力するか、余分なカンマを削除してください。');
        } else if (columns.has(name)) {
          const first = columns.get(name) + 1;
          error(line, field, 'This column has the same name as column ' + first + '. Rename it.', first + '列目と同じ列名です。別の名前にしてください。');
        } else {
          columns.set(name, index);
          if (!name.startsWith('entity.') || name === 'entity.') {
            warn(line, field, 'Check the column name. Use the entity. prefix followed by an attribute name.',
              '列名を確認してください。entity. の後に属性名を指定します。');
          } else if (name === 'entity.environment') {
            warn(line, name, 'Target ignores this reserved attribute. Choose another name.',
              'この予約属性は Target で無視されます。別の名前にしてください。');
          } else if (!standard.has(name)) custom++;
        }
        if (name && name !== raw) {
          warn(line, field, 'Remove spaces around the column name.', '列名の前後にある空白を削除してください。');
        }
      });
      if (!columns.has('entity.id')) {
        error(line, 'entity.id', 'Include an entity.id column in the comma-separated header.',
          'カンマ区切りのヘッダーに entity.id 列を追加してください。');
      }
      if (custom > 100) {
        error(line, 'CSV', 'Split the feed into groups of up to 100 custom attributes.',
          'カスタム属性が各ファイルで100列以内になるように分割してください。');
      }
      if (cells.length < 19) {
        warn(line, 'CSV', 'Compare this shorter header with the 19-column feed template before import.',
          '列数が少ないため、取り込み前に19列のフィードテンプレートと照合してください。');
      }
    }

    function checkId(line, id) {
      const field = 'entity.id';
      if (!id.trim()) {
        error(line, field, 'Enter a product ID.', '商品IDを入力してください。');
      } else if (/[^A-Za-z0-9_.~-]/.test(id)) {
        error(line, field, 'Remove spaces and URL-sensitive characters. Try an ID like SKU-01.',
          '空白や URL エンコードが必要な文字を除き、SKU-01 のような ID を使ってください。');
      } else if (id.length > 1000) {
        error(line, field, 'Shorten the ID to 1,000 characters, or 50 for purchase tracking.',
          'ID を1,000文字以内にしてください。購入を計測する場合は50文字以内です。');
      } else {
        if (id.length > 50) {
          warn(line, field, 'Use at most 50 characters if tracking purchases.', '購入を計測する場合は ID を50文字以内にしてください。');
        }
        if (ids.has(id)) {
          warn(line, field, 'This ID also appears on line ' + ids.get(id) + '. Check for unintended updates.',
            ids.get(id) + '行目と同じ ID です。意図した更新か確認してください。');
        } else ids.set(id, line);
      }
    }

    readCSV(text, (line, cells, count, malformed) => {
      if (!headerLine) {
        headerLine = line;
        result.columns = count;
        if (!malformed) readHeader(line, cells);
        return;
      }
      result.rows++;
      if (malformed) return;
      if (count !== result.columns) {
        error(line, 'CSV', 'Found ' + count + ' columns, expected ' + result.columns + '. Check commas and quotes.',
          'ヘッダーは' + result.columns + '列、データは' + count + '列です。カンマと引用符を確認してください。');
        return;
      }
      for (const [name, index] of columns) {
        const value = cells[index].trim();
        if (name === 'entity.id') checkId(line, cells[index]);
        else if (!value) continue;
        else if (name === 'entity.inventory') {
          if (!/^[+-]?\d+$/.test(value)) error(line, name, 'Use a whole number for stock.', '在庫数は整数で入力してください。');
        } else if (name === 'entity.value' || name === 'entity.margin' || name === 'entity.tax_rate') {
          if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) {
            const notify = name === 'entity.value' ? error : warn;
            notify(line, name, 'For numeric values, use a decimal point as in 15.99.',
              '15.99 のように、小数点にはピリオドを使ってください。');
          }
        } else if (name === 'entity.categoryId') {
          if (exceeds(value, 250)) warn(line, name, 'Keep the category list within 250 characters to avoid truncation.',
            '途中で切れないよう、カテゴリー一覧は250文字以内を目安にしてください。');
        } else if (!standard.has(name) && name.startsWith('entity.')) {
          checkCustom(line, '#' + (index + 1), value, error, warn);
        }
      }
    }, error);
    if (!headerLine) {
      error(1, 'CSV', 'Add a header row that includes entity.id.', 'entity.id を含むヘッダー行を追加してください。');
    } else if (!result.rows) {
      error(headerLine, 'CSV', 'Add a product row below the header.', 'ヘッダーの下に商品データを追加してください。');
    }
    return result;
  }

  w.FeedValidator = Object.freeze({ validate, sample, brokenSample, products, shopSample });
})(window);
