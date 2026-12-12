// Both pages evaluate the same fictional records. A link carries only a small
// fixed vocabulary of teaching choices, never a visitor identifier or a log.
(() => {
  'use strict';

  // Each row is one observed [member, browser] pair in sign-in order.
  // In this two-member example, a shared active browser is the only way
  // for the two accounts to end up in the same connected component.
  const separate = [[0, 0], [1, 2], [0, 1]];
  const shared = [...separate, [1, 1]];
  const scenarios = {separate, shared, return: [...shared, [0, 1]]};

  function graph(events, latest) {
    const seen = [new Set(), new Set(), new Set()];
    const active = [new Set(), new Set(), new Set()];
    for (const [member, browser] of events) {
      seen[browser].add(member);
      if (latest) active[browser].clear();
      active[browser].add(member);
    }
    const sharedBrowsers = [0, 1, 2].filter(i => seen[i].size === 2);
    const connected = active.some(members => members.size === 2);
    const memberCount = new Set(active.flatMap(members => [...members])).size;
    const links = active.reduce((sum, members) => sum + members.size, 0);
    return {seen, active, sharedBrowsers, connected, links, groups: connected ? 1 : memberCount};
  }

  // One fragment per dataset for a single CRMID. HH:MM values share a day and time zone.
  const datasets = {
    crm:   { updated:'09:05', ingested:'09:10', values:{tier:'Gold', city:'Tokyo', joined:'2021'} },
    store: { updated:'09:30', ingested:'09:32', values:{tier:'Silver', city:'Osaka', interest:'Hiking'} },
    app:   { updated:'09:40', ingested:'09:41', values:{city:'Tokyo', interest:'Books'} }
  };
  const secondMember = {
    crm:   { updated:'09:05', ingested:'09:10', values:{tier:'Silver', city:'Osaka', joined:'2024'} },
    store: { updated:'09:30', ingested:'09:32', values:{tier:'Gold', city:'Tokyo', interest:'Music'} },
    app:   { updated:'09:40', ingested:'09:41', values:{city:'Tokyo', interest:'Travel'} }
  };
  const keys = ['tier', 'city', 'interest', 'joined'];
  const initial = Object.keys(datasets);

  function merge(order, delayed, member = 0) {
    const sources = member === 1 ? secondMember : datasets;
    const records = order.map(id => ({
      ...sources[id], id, ingested:delayed && id === 'crm' ? '10:00' : sources[id].ingested
    }));
    function resolve(ranked) {
      const fields = {};
      for (const key of keys) {
        const candidates = ranked.filter(r => Object.hasOwn(r.values, key));
        const source = candidates[0];
        fields[key] = {value:source.values[key], source:source.id, candidates};
      }
      const matches = fields.tier.value === 'Gold' && fields.city.value === 'Tokyo';
      return {fields, matches, ranked};
    }
    const recent = [...records].sort((a,b) => b.ingested.localeCompare(a.ingested));
    const time = resolve(recent);
    const priority = resolve(records);
    const changes = keys.filter(key => time.fields[key].value !== priority.fields[key].value);
    return {time, priority, changes};
  }

  // A repeated login refreshes the same pair. For custom graphs, keep only
  // which accounts touched each browser and which account was last.
  const browserStates = {x:[], a:[0], r:[1], A:[1,0], R:[0,1]};
  function preset(events) {
    for (const [name, sample] of Object.entries(scenarios)) {
      if (sample.length === events.length &&
        sample.every(([m,b],i) => events[i][0] === m && events[i][1] === b)) return name;
    }
    const {seen, active} = graph(events, true);
    return active.map((members,i) => {
      if (!members.size) return 'x';
      const last = members.has(0) ? 'a' : 'r';
      return seen[i].size === 2 ? last.toUpperCase() : last;
    }).join('');
  }

  function signIns(name) {
    if (Object.hasOwn(scenarios, name)) return scenarios[name];
    return [...name].flatMap((state,b) => browserStates[state].map(m => [m,b]));
  }

  const visits = {
    keep:    {fpid:'DEMO-001', ecid:'E02'},
    restore: {fpid:'DEMO-001', ecid:'E02'},
    renew:   {fpid:'DEMO-002', ecid:'E02'},
    clear:   {fpid:'DEMO-002', ecid:'E04'},
    deny:    {fpid:null, ecid:null}
  };

  // No new login on this visit. Use the prior graph only for the original
  // tablet ID. The demo intentionally skips ambiguous personalized offers.
  function evaluate(state) {
    const {ecid, fpid} = visits[state.visit];
    if (!ecid) return {ecid, fpid, status:'blocked'};
    if (ecid !== 'E02') return {ecid, fpid, status:'new'};
    const model = graph(signIns(state.scenario), state.latest);
    const owners = model.active[1];
    if (!owners.size) return {ecid, fpid, status:'anonymous'};
    if (model.connected) return {ecid, fpid, status:'conflict'};
    const member = [...owners][0];
    const result = merge(state.order, state.delayed, member)[state.method];
    return {ecid, fpid, status:'linked', member, result};
  }

  function encode(state) {
    return ['#journey',state.scenario,state.visit,state.latest ? 'latest' : 'all',
      state.method,state.order.map(d=>d[0]).join(''),state.delayed ? 'late' : 'normal'].join('.');
  }

  function decode(hash) {
    const match = /^#journey\.(shared|separate|return|[xarAR]{3})\.(keep|restore|renew|clear|deny)\.(latest|all)\.(time|priority)\.(csa|cas|sca|sac|asc|acs)\.(normal|late)$/.exec(hash);
    if (!match) return null;
    const [,scenario,visit,rule,method,order,timing] = match;
    return {scenario, visit, latest:rule === 'latest', method, delayed:timing === 'late',
      order:[...order].map(c => initial.find(d => d[0] === c))};
  }

  const api = {merge, datasets, keys, initial, scenarios, graph, preset, signIns, evaluate, encode, decode};
  if (typeof document === 'undefined') module.exports = api;
  else window.IdentityJourney = api;
})();
