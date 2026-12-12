// Rebuild the same synthetic ledger for every view. No visitor data or real requests.
(() => {
  'use strict';
  const key = n => String(n).padStart(3, '0');
  function replay({standard = true, express = false, deduplicate = true} = {}) {
    const ledger = [], requests = [], report = [], seen = new Set();
    function complete(order) {
      if (!(order.fast ? express : standard) || (deduplicate && seen.has(order.id))) return;
      seen.add(order.id);
      const request = 'R-' + key(requests.length + 1);
      requests.push({id:order.id, request, destination:'Shop', source:'Tags'});
      report.push({id:order.id, request, amount:order.amount});
    }
    for (let n = 1; n <= 100; n++) {
      const order = {id:'P-' + key(n), fast:n > 83, amount:1200 + ((n * 19) % 53) * 100};
      ledger.push(order);
      complete(order);
    }
    // Two receipt reloads are part of both runs. A repeated ID must never count twice.
    complete(ledger[6]);
    complete(ledger[83]);
    return {ledger,requests,report};
  }
  // Synthetic HAR input for both the request inspector and the guided investigation.
  function capture(requests) {
    const entries = requests.map(({id}, index) => ({
      startedDateTime:new Date(1700000000000 + index * 350).toISOString(),
      time:80 + index * 7 % 51,
      request:{
        url:'https://demo.example/b/ss/shop/1/JS-2/s'+index,
        method:'POST', postData:{text:'events=purchase&purchaseID='+id}
      },
      response:{status:200}
    }));
    return {log:{entries}};
  }
  const api = Object.freeze({capture, replay, express: fixed => replay({express:fixed === true})});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.OrderSample = api;
})();
