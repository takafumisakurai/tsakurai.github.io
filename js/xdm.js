(() => {
  'use strict';

  const samples = {
    page: {
      's.pageName': 'Studio / Catalog',
      's.pageURL': 'https://store.example/catalog',
      's.channel': 'Studio',
      's.campaign': 'winter26',
      's.eVar1': 'notebooks',
      's.prop2': 'grid',
      's.events': 'event7,event160=2'
    },
    link: {
      's.linkType': 'd',
      's.linkName': 'Download catalog',
      's.linkURL': 'https://store.example/catalog.pdf',
      's.eVar3': 'header',
      's.events': 'event12:CATALOG01'
    },
    purchase: {
      's.pageName': 'Studio / Thank you',
      's.events': 'purchase,event101=2',
      's.purchaseID': 'LAB1201',
      's.currencyCode': 'JPY',
      's.products': 'Paper;NB01;2;2400,Ink;IN03;1;980'
    }
  };

  // Only fixed paths and bounded, validated indices can become output keys.
  const {orders,initial,legacy}=window.ReceiptSample;
  for (const order of orders) samples[order.id]=legacy(order);

  const fields = {
    pageName: 'web.webPageDetails.name', pageURL: 'web.webPageDetails.URL',
    channel: 'web.webPageDetails.siteSection', server: 'web.webPageDetails.server',
    referrer: 'web.webReferrer.URL', campaign: 'marketing.trackingCode',
    linkType: 'web.webInteraction.type', linkName: 'web.webInteraction.name',
    linkURL: 'web.webInteraction.URL', purchaseID: 'commerce.order.purchaseID',
    currencyCode: 'commerce.order.currencyCode'
  };
  const commerce = {
    prodView: 'productViews', scOpen: 'productListOpens', scAdd: 'productListAdds',
    scRemove: 'productListRemovals', scView: 'productListViews', scCheckout: 'checkouts',
    purchase: 'purchases'
  };
  const linkTypes = { o: 'other', d: 'download', e: 'exit' };
  const dataPrefix = 'data.__adobe.analytics.';

  function convert(source, route, text) {
    const reject = (en, ja) => { throw new Error(text(en, ja)); };
    if (source.length > 16384) reject('Use up to 16,384 characters.', '16,384文字以内で入力してください。');
    let obj;
    try { obj = JSON.parse(source); }
    catch { reject('Check the JSON syntax, including quotes and commas.', 'JSONの二重引用符やカンマを確認してください。'); }
    if (!obj || Array.isArray(obj) || typeof obj !== 'object') {
      reject('Enter a JSON object for one hit.', '1ヒット分のJSONオブジェクトを入力してください。');
    }

    const input = Object.create(null);
    const notes = [];
    for (const [key, value] of Object.entries(obj)) {
      const name = key.replace(/^s\./, '');
      if (typeof value !== 'string' || !value.trim()) {
        reject('Every value must be a nonempty string.', '値はすべて空でない文字列にしてください。');
      }
      if (name in input) reject('Use each variable only once, with or without the s. prefix.', 's. の有無だけが異なる変数の重複を解消してください。');
      if (['pageURL','linkURL','referrer'].includes(name)) {
        let url;
        try { url = new URL(value); } catch { /* Validated below. */ }
        if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
          reject('Use absolute HTTP or HTTPS URLs without credentials.', '認証情報を含まないHTTPまたはHTTPSの絶対URLを指定してください。');
        }
        if (url.search || url.hash) notes.push(text('Removed the query and fragment from ', 'クエリーとフラグメントを除外しました · ') + name);
        input[name] = url.origin + url.pathname;
      } else input[name] = value;
    }
    const names = Object.keys(input);
    // Flat string values imply exactly two quoted tokens per unique property.
    const stringCount = source.match(/"(?:[^"\\]|\\.)*"/g)?.length || 0;
    if (stringCount !== names.length * 2) reject('Remove duplicate JSON keys.', 'JSONの重複キーを解消してください。');
    if (names.length > 64) reject('Use up to 64 variables.', '変数は64個以内にしてください。');

    const link = !!(input.linkType || input.linkName || input.linkURL);
    if (link && (!Object.hasOwn(linkTypes, input.linkType) || !(input.linkName || input.linkURL))) {
      reject('Add linkType (o, d, e) and linkName or linkURL.', 'linkType（o、d、e）と、linkName または linkURL を指定してください。');
    }
    if (!link && !(input.pageName || input.pageURL || (input.purchaseID && input.products))) {
      reject('Add pageName or pageURL for a page view.', 'ページ表示には pageName または pageURL を追加してください。');
    }

    const payload = {}, rows = [];
    const dataOnly = route === 'data';
    function write(label, path, value) {
      const parts = path.split('.');
      const leaf = parts.pop();
      let target = payload;
      for (const part of parts) target = (target[part] ||= {});
      target[leaf] = value;
      rows.push([label, path]);
    }

    const tokens = input.events ? input.events.split(',').map(v => v.trim()) : [];
    if (tokens.length > 32) reject('Use up to 32 events.', 'イベントは32個以内にしてください。');
    const seen = new Set();
    for (const token of tokens) {
      let name, path, count = 1, id;
      if (Object.hasOwn(commerce, token)) {
        name = token;
        path = 'xdm.commerce.' + commerce[token];
      } else {
        const match = /^event([1-9]\d{0,3})(?:=(\d+(?:\.\d+)?)|:([a-zA-Z0-9]{1,20}))?$/.exec(token);
        if (!match || +match[1] > 1000 || (match[2] && +match[2] > Number.MAX_SAFE_INTEGER)) {
          reject('Check events. Try event1–1000, event7=2, event8:ABC1 or a supported commerce event.', 'events の書式を確認してください。event1〜1000、event7=2、event8:ABC1、または対応するコマースイベントを指定できます。');
        }
        name = 'event' + match[1];
        const end = Math.ceil(+match[1] / 100) * 100;
        path = 'xdm._experience.analytics.event' + (end - 99) + 'to' + end + '.' + name;
        count = match[2] ? +match[2] : 1;
        id = match[3];
      }
      if (seen.has(name)) reject('List each event only once.', '同じイベントは1回だけ指定してください。');
      seen.add(name);
      if (!dataOnly) {
        write('events · ' + token, path + '.value', count);
        if (id) write('events · ' + name, path + '.id', id);
      }
    }
    // Analytics data.events replaces the entire event set derived from XDM.
    if (tokens.length && dataOnly) write('s.events', dataPrefix + 'events', tokens.join(','));
    if (input.purchaseID && (!seen.has('purchase') || !/^[a-zA-Z0-9]{1,20}$/.test(input.purchaseID))) {
      reject('Include the purchase event when you specify purchaseID. Use 1–20 letters or digits for the ID.', 'purchaseID は purchase と一緒に、半角英数字1〜20文字で指定してください。');
    }
    if (input.currencyCode && !/^[A-Z]{3}$/.test(input.currencyCode)) {
      reject('Use a three-letter currency code such as JPY.', '通貨は JPY などの英大文字3文字で指定してください。');
    }
    if (seen.has('purchase') && !input.products) {
      notes.push(text('Add products to include units and line totals.', '数量と行合計を含めるには products を追加してください。'));
    }
    if (input.products) {
      const parts = input.products.split(',');
      if (parts.length > 20) reject('Use up to 20 products.', '商品は20件以内にしてください。');
      const items = parts.map(part => {
        const columns = part.split(';');
        const [category, SKU, units, amount] = columns;
        if (columns.length !== 4 || !SKU.trim() || !/^[1-9]\d*$/.test(units) ||
          !Number.isSafeInteger(+units) || !/^\d+(?:\.\d+)?$/.test(amount) || +amount > Number.MAX_SAFE_INTEGER) {
          reject('Each product needs category;SKU;quantity;line total. You may leave category blank.', '商品は「カテゴリー;SKU;数量;行合計」で指定してください。カテゴリーは空欄にできます。');
        }
        const item = { SKU, quantity: +units, priceTotal: +amount };
        if (category) item.productCategories = [{ categoryID: category }];
        return item;
      });
      if (dataOnly) write('s.products', dataPrefix + 'products', input.products);
      else write('s.products', 'xdm.productListItems', items);
      notes.push(text('Enter the total for each product line. The mapper assumes the amount already includes the quantity.', '各商品には、単価に数量を掛けた合計金額を入力してください。数量を掛ける処理は行いません。'));
    }

    for (const name of names) {
      if (name === 'events' || name === 'products') continue;
      if (link && (name === 'pageName' || name === 'pageURL')) {
        notes.push(text('Omitted on this link hit · ', 'リンクヒットのため除外しました · ') + name);
        continue;
      }
      const value = input[name];
      let path = Object.hasOwn(fields, name) ? fields[name] : '';
      const dimension = /^(eVar|prop)([1-9]\d{0,2})$/.exec(name);
      const list = /^list[1-3]$/.test(name);
      if (dimension && +dimension[2] <= (dimension[1] === 'eVar' ? 250 : 75)) {
        path = '_experience.analytics.customDimensions.' + dimension[1] + 's.' + name;
      }
      if (!path && !list) {
        const key = /^[a-zA-Z][a-zA-Z0-9]{0,35}$/.test(name) ? name : '…';
        reject('Unsupported field in this demo · ' + key, 'このデモで未対応の項目です · ' + key);
      }
      const max = dimension?.[1] === 'eVar' ? 255 : dimension || name === 'pageName' ? 100 : 0;
      if (max && new TextEncoder().encode(value).length > max) {
        notes.push(name + text(' may be truncated in Analytics at ', ' はAnalyticsで切り詰められる可能性があります · ') + max + ' bytes');
      }
      if (list && !dataOnly) notes.push(name + text(' stays in Analytics data to preserve its delimiter.', ' の区切りを保つため Analytics data に残します。'));
      if (dataOnly || list) write('s.' + name, dataPrefix + name, value);
      else write('s.' + name, 'xdm.' + path, name === 'linkType' ? linkTypes[value] : value);
    }
    return {payload, rows, notes, link, receipt:!link && !input.pageName && !input.pageURL};
  }

  const el = id => document.getElementById('map-' + id);
  const text = (en, ja) => window.LabUI.text(en, ja);
  const source = el('source'), route = el('route'), output = el('output'), copy = el('copy');
  const summary = el('summary'), notices = el('notices'), fieldsList = el('fields');
  const buttons = Array.from(document.querySelectorAll('[data-preset]'));
  let preset = 'page', revision = 0;

  function render() {
    revision++;
    const order=orders.find(order=>order.id===preset);
    el('receipt').hidden=!order;
    el('footer').href='/lab/migration.html'+(order ? '#'+order.id : '');
    if (order) {
      el('migration').href=el('footer').href;
      el('web').href='/lab/web-sdk.html#'+order.id;
      el('migration').textContent=text('Compare '+order.id+' in Migration Lab →',order.id+' を移行ラボで比較 →');
      el('web').textContent=text('Preview '+order.id+' in Web SDK →',order.id+' を Web SDK で確認 →');
    }
    el('copy-status').textContent = '';
    fieldsList.replaceChildren();
    notices.replaceChildren();
    notices.hidden = true;
    output.value = '';
    copy.disabled = true;
    el('explanation').textContent = route.value === 'data'
      ? text('This version keeps the hit in data.__adobe.analytics for migration. It creates no XDM fields.', '移行用にヒットを data.__adobe.analytics にまとめます。XDMの項目は生成しません。')
      : text('The XDM paths assume your schema includes the corresponding field groups. The mapper writes each value to a single destination because Analytics data can override XDM values, including the full set of events.', 'スキーマに対応するXDMフィールドグループがあることを前提としています。Analytics data がイベント全体を含むXDMの値を上書きすることがあるため、各値の出力先を1つに絞っています。');
    let result;
    try { result = convert(source.value, route.value, text); }
    catch (error) {
      summary.dataset.error = 'true';
      summary.textContent = error.message;
      source.setAttribute('aria-invalid', 'true');
      return;
    }
    source.setAttribute('aria-invalid', 'false');
    summary.dataset.error = 'false';
    const {payload, rows, notes, link} = result;
    const kind = result.receipt ? text('Receipt', '購入明細') : link ? text('Link hit', 'リンクヒット') : text('Page view', 'ページ表示');
    summary.textContent = kind + ' · ' + rows.length + text(rows.length === 1 ? ' mapped field' : ' mapped fields', '項目を変換');
    output.value = JSON.stringify(payload, null, 2);
    output.scrollTop = 0;
    copy.disabled = false;
    for (const [from, to] of rows) {
      const row = document.createElement('div');
      const label = document.createElement('dt'), value = document.createElement('dd');
      label.textContent = from;
      value.textContent = to;
      row.append(label, value);
      fieldsList.append(row);
    }
    for (const message of notes) {
      const item = document.createElement('li');
      item.textContent = message;
      notices.append(item);
    }
    notices.hidden = !notes.length;
  }

  function load(key) {
    preset = key;
    source.value = JSON.stringify(samples[key], null, 2);
    source.scrollTop = 0;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.preset === key));
    render();
  }
  for (const button of buttons) button.addEventListener('click', () => load(button.dataset.preset));
  source.addEventListener('input', render);
  route.addEventListener('change', render);
  el('restore').addEventListener('click', () => load(preset));
  copy.addEventListener('click', async () => {
    if (!output.value) return;
    const previous = revision;
    try {
      await navigator.clipboard.writeText(output.value);
      if (previous === revision) el('copy-status').textContent = text('Copied.', 'コピーしました。');
    } catch {
      if (previous !== revision) return;
      output.focus();
      output.select();
      el('copy-status').textContent = text('Selection ready. Use your device’s copy command.', '選択しました。端末のコピー操作を使ってください。');
    }
  });
  document.addEventListener('lab:language', render);
  window.addEventListener('pagehide', () => load(preset));
  load(initial?.id || 'page');
})();
