(() => {
  'use strict';
  // Use only the built-in catalog, never the output of a visitor's CSV import.
  function createShop(products) {
    const catalog = new Map(products.map(product => [product.id,product]));
    const basket = new Map();
    let stage = 'cart', delivery = 'pickup', serial = 0, count = 0, receipt = '';
    const events = [];
    const lines = () => Array.from(basket, ([id,quantity]) => {
      const {name,price} = catalog.get(id);
      return {SKU:id,name,quantity,priceTotal:price * quantity};
    });
    const items = () => lines().reduce((sum,line) => sum + line.quantity, 0);
    const subtotal = () => lines().reduce((sum,line) => sum + line.priceTotal, 0);
    const shipping = () => delivery === 'courier' ? 350 : 0;
    function record(metric, rows, order) {
      const commerce = {[metric]:{value:1}};
      if (order) commerce.order = order;
      events.unshift({sequence:++count,commerce,productListItems:rows});
      if (events.length > 30) events.pop();
    }
    function view(id) {
      if (!catalog.has(id) || stage !== 'cart') return false;
      const {name,price} = catalog.get(id);
      record('productViews', [{SKU:id,name,quantity:1,priceTotal:price}]);
      return true;
    }
    function change(id, delta) {
      if (stage !== 'cart' || !catalog.has(id) || !Number.isInteger(delta) || !delta) return false;
      const {name,price,stock} = catalog.get(id);
      const quantity = (basket.get(id) || 0) + delta;
      if (quantity < 0 || quantity > stock) return false;
      if (quantity) basket.set(id, quantity);
      else basket.delete(id);
      record(delta > 0 ? 'productListAdds' : 'productListRemovals',
        [{SKU:id,name,quantity:Math.abs(delta),priceTotal:price * Math.abs(delta)}]);
      return true;
    }
    function checkout() {
      if (stage !== 'cart' || !basket.size) return false;
      stage = 'review';
      record('checkouts',lines());
      return true;
    }
    function ship(method) {
      if (stage !== 'review' || !['pickup','courier'].includes(method)) return false;
      delivery = method;
      return true;
    }
    function purchase() {
      if (stage !== 'review') return false;
      stage = 'receipt';
      receipt = 'DEMO-' + String(++serial).padStart(3,'0');
      record('purchases',lines(),{purchaseID:receipt,currencyCode:'JPY',priceTotal:subtotal()+shipping(),shipping:shipping()});
      return true;
    }
    function edit() {
      if (stage === 'receipt') basket.clear();
      stage = 'cart';
      delivery = 'pickup';
      receipt = '';
    }
    return {view,change,checkout,ship,purchase,edit,
      snapshot:() => ({
        stage,delivery,receipt,lines:lines(),items:items(),subtotal:subtotal(),
        shipping:shipping(),total:subtotal()+shipping(),events:events.slice()
      })};
  }
  if (typeof document === 'undefined') {
    module.exports = {createShop};
    return;
  }

  const t = window.LabUI.text;
  const products = window.FeedValidator.products;
  const store = createShop(products);
  const get = name => document.getElementById('shop-'+name);
  const yen = n => '¥'+n.toLocaleString('en-US');
  const details = {
    'ts-lab-notebook':['Soft cover · A5 · 64 ruled pages','ソフトカバー · A5 · 罫線入り64ページ'],
    'ts-lab-mug':['Glazed ceramic · 300 mL · Apricot','陶器 · 300 mL · アプリコット'],
    'ts-lab-bag':['Cotton tote · 34 × 38 cm · Pine green','コットントート · 34 × 38 cm · パイングリーン'],
    'ts-lab-pen':['Brass trim · 0.5 mm · Black ink','真鍮仕上げ · 0.5 mm · 黒インク']
  };
  const selected = () => products.find(p => '#' + p.id === location.hash);
  let product = selected() || products[0];
  const dialog = get('detail');
  function el(tag, value, cls) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function action(caption, handler, cls, name) {
    const button = el('button', caption, cls);
    button.type = 'button';
    if (name) button.setAttribute('aria-label',name);
    button.addEventListener('click',handler);
    return button;
  }
  function illustration(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 240 156');
    svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS(ns,'use');
    use.setAttribute('href','#art-'+id);
    svg.append(use);
    return svg;
  }
  function annotate() {
    const href = '/lab/target/recommendations.html#'+product.id;
    get('rec').href = get('test').href = href;
    get('rec').textContent = 'Target · '+ product.name +' →';
    get('preview').replaceChildren(illustration(product.id));
    get('id').textContent = product.id;
    get('name').textContent = product.name;
    get('description').textContent = t(...details[product.id]);
    get('add').textContent = t('Add to cart','カートに追加')+' · '+yen(product.price);
    get('add').disabled = store.snapshot().lines.some(line => line.SKU === product.id && line.quantity >= product.stock);
  }
  function detail(item) {
    if (!store.view(item.id)) return;
    product = item;
    annotate();
    renderLog();
    dialog.showModal();
  }
  function update(item, delta, focusId) {
    if (!store.change(item.id,delta)) return;
    product = item;
    const state = store.snapshot();
    render();
    get('status').textContent = t(item.name+(delta > 0 ? ' added' : ' removed')+' · '+state.items+' in cart',
      item.name+'を'+Math.abs(delta)+'点'+(delta > 0 ? '追加' : '削除')+'しました。カートの合計は'+state.items+'点です。');
    const next = document.getElementById(focusId);
    (next && !next.disabled ? next : get('stage')).focus({preventScroll:true});
  }
  function renderItems(state) {
    const buttons = products.map(item => {
      const tile = el('article');
      const view = action('',() => detail(item),'shop-open');
      view.append(illustration(item.id),el('span',item.name));
      const add = action(t('Add +','追加 ＋'),() => update(item,1,add.id),'',
        t('Add '+item.name+' to cart', item.name+'をカートに追加'));
      add.id = 'add-'+item.id;
      view.disabled = state.stage !== 'cart';
      add.disabled = view.disabled || state.lines.some(line => line.SKU === item.id && line.quantity >= item.stock);
      const price = el('div',undefined,'shop-price');
      price.append(el('span',yen(item.price)),add);
      tile.append(view,price);
      return tile;
    });
    get('items').replaceChildren(...buttons);
    get('jump').textContent = state.stage === 'receipt' ? t('Receipt','注文控え') : t('Cart','カート')+' ('+state.items+') ↓';
  }
  function adjustments(item, n) {
    const bar = el('div',undefined,'shop-edit');
    function quantity(label,amount,key,description) {
      const control = action(label,() => update(item,amount,control.id),'',description);
      control.id = key+'-'+item.id;
      control.disabled = n+amount > item.stock;
      return control;
    }
    bar.append(quantity('−',-1,'less',t('Decrease quantity of '+item.name,item.name+'の数量を減らす')),
      el('span',n),quantity('+',1,'more',t('Increase quantity of '+item.name,item.name+'の数量を増やす')),
      quantity(t('Remove','削除'),-n,'remove',t('Remove '+item.name,item.name+'を削除')));
    return bar;
  }
  function deliverySettings(state) {
    const group = el('fieldset');
    group.append(el('legend',t('Delivery','受け取り方法')));
    for (const [method,caption] of [['pickup',t('Pickup · Free','店頭受け取り · 無料')],['courier',t('Courier · ¥350','宅配 · ¥350')]]) {
      const prompt = el('label');
      const radio = el('input');
      radio.type = 'radio';
      radio.name = 'delivery';
      radio.value = method;
      radio.checked = method === state.delivery;
      radio.addEventListener('change',() => {
        if (!radio.checked || !store.ship(method)) return;
        get('sum').textContent = yen(store.snapshot().total);
      });
      prompt.append(radio,caption);
      group.append(prompt);
    }
    return group;
  }
  function move(next) {
    next();
    render();
    get('stage').focus();
  }
  function renderOrder(state) {
    const container = get('order');
    const cart = state.stage === 'cart', review = state.stage === 'review';
    get('step').textContent = cart ? '01 / 03' : review ? '02 / 03' : '03 / 03  ·  '+state.receipt;
    get('stage').textContent = cart ? t('Your cart','カート') : review ? t('Review order','注文の確認') : t('Test order complete','模擬注文が完了しました');
    container.replaceChildren();
    if (!state.items) {
      container.append(el('p', t('Choose a product to view its details, or select “Add” to put it in your cart. Check the event log after either action.','商品名を押すと詳細が開きます。「追加」を押すと、直接カートに入ります。操作の後にログを確認してみましょう。'),'lab-note'));
      return;
    }
    function row(name, amount, cls='shop-row') {
      const wrap = el('div',undefined,cls);
      wrap.append(el('span',name),el('span',yen(amount)));
      container.append(wrap);
      return wrap;
    }
    state.lines.forEach(({SKU,name,quantity,priceTotal}) => {
      const line = row(cart ? name : name+' × '+quantity,priceTotal);
      if (cart) line.append(adjustments(products.find(p=>p.id === SKU),quantity));
    });
    if (review) container.append(deliverySettings(state));
    if (state.receipt) {
      row(state.delivery === 'courier' ? t('Courier','宅配') : t('Pickup','店頭受け取り'), state.shipping);
    }
    row(t('Total','合計'),state.total,'shop-total').lastChild.id = 'shop-sum';
    if (cart) container.append(action(t('Checkout →','注文に進む →'),() => move(store.checkout),'lab-button'));
    if (review) {
      container.append(el('p', t('You won’t need a shipping address or payment details for this test order.','模擬注文のため、住所や支払い情報の入力は不要です。'),'lab-note'),
        action(t('Place test order','模擬注文を確定する'),()=>move(store.purchase),'lab-button'),
        action(t('Edit cart','カートを編集'),()=>move(store.edit),'lab-button secondary'));
    }
    if (state.receipt) {
      container.append(el('p',t('Look for this order ID in the purchase event below. You won’t be charged and nothing will ship.','下の購入イベントで注文IDを確認できます。請求や発送はありません。'),'lab-note'),
        action(t('Start a new cart','新しいカートで試す'),()=>move(store.edit),'lab-button secondary'));
    }
  }
  function renderLog() {
    const target = get('log');
    const events = store.snapshot().events;
    if (!events.length) {
      target.replaceChildren(el('p',t('No events yet.','まだイベントはありません。'),'lab-note'));
      return;
    }
    target.replaceChildren(...events.map(({sequence,commerce,productListItems}) => {
      const record = el('details');
      const summary = el('summary');
      const label = el('span',undefined,'shop-log-row');
      const metric = Object.keys(commerce)[0];
      const value = commerce.order ? commerce.order.priceTotal : productListItems.reduce((sum,line)=>sum+line.priceTotal,0);
      const items = productListItems.map(line => line.SKU+' × '+line.quantity).join(', ');
      label.append(el('span',String(sequence).padStart(2,'0')+' / '+metric),
        el('span',(commerce.order ? commerce.order.purchaseID+' · ' : '')+items+' · '+yen(value)));
      summary.append(label);
      const data = el('pre',JSON.stringify({commerce,productListItems},null,2),'lab-log');
      data.tabIndex = 0;
      record.append(summary,data);
      return record;
    }));
  }
  function render() {
    const state = store.snapshot();
    get('status').textContent = '';
    annotate();
    renderItems(state);
    renderOrder(state);
    renderLog();
  }
  get('close').addEventListener('click',() => dialog.close());
  get('add').addEventListener('click',() => {
    dialog.close();
    update(product,1,'add-'+product.id);
  });
  document.addEventListener('lab:language',render);
  render();
  if (selected()) detail(selected());
})();
