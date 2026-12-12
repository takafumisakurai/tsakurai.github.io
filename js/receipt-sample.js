// The three labs pass only a fixed sample ID. Never construct links from editor input.
(() => {
  'use strict';
  const orders = [
    {id:'M101', method:'standard', sku:'NB01', qty:2, unit:1200},
    {id:'M102', method:'express',  sku:'IN03', qty:1, unit:980},
    {id:'M103', method:'express',  sku:'PN07', qty:2, unit:2400}
  ];

  function legacy({id, sku, qty, unit, method}) {
    return {
      purchaseID:id, currencyCode:'JPY',
      events:'purchase,event7', products:['',sku,qty,unit * qty].join(';'), eVar5:method
    };
  }
  function expected({id, sku, qty, unit, method}) {
    return {
      commerce:{purchases:{value:1},order:{purchaseID:id,currencyCode:'JPY'}},
      productListItems:[{SKU:sku,quantity:qty,priceTotal:unit * qty}],
      _experience:{analytics:{
        event1to100:{event7:{value:1}},
        customDimensions:{eVars:{eVar5:method}}
      }}
    };
  }
  const initial = orders.find(order=>'#'+order.id===location.hash);
  window.ReceiptSample={orders,initial,legacy,expected};
})();
