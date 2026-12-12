// A local k-nearest-neighbors demo. Each action should produce exactly one
// event, and all four counters describe the same closed synthetic batch.
(function (w) {
  'use strict';
  const k = 5;
  const training = [];

  function features(actions, attempted, accepted, reported) {
    return [
      (attempted - actions) / Math.max(actions, attempted, 1),
      (attempted - accepted) / Math.max(attempted, 1),
      (accepted - reported) / Math.max(accepted, 1)
    ];
  }

  function sample(label, ...counts) {
    training.push({ label, point: features(...counts) });
  }

  // Healthy batches and four single-fault families. Each [total, gap]
  // generates paired traces so no stage is overrepresented. Extra samples
  // near 1% separate a single missing event from an exact match.
  for (const n of [0, 5, 10, 50, 100]) sample('normal', n, n, n, n);
  const batches = [
    [100, 1], [90, 1], [80, 1], [70, 1], [60, 1],
    [50, 1], [40, 1], [30, 1], [25, 1], [20, 1],
    [15, 1], [10, 1], [8, 1], [6, 1], [5, 1],
    [4, 1], [3, 1], [5, 2], [2, 1], [5, 3],
    [3, 2], [4, 3], [5, 4], [10, 9], [10, 10]
  ];
  for (const [n, gap] of batches) {
    const m = n - gap;
    sample('missing', n, m, m, m);
    sample('duplicate', m, n, n, n);
    sample('transport', n, n, m, m);
    sample('reporting', n, n, n, m);
  }

  function predict({ actions, attempted, accepted, reported }) {
    const counts = [actions, attempted, accepted, reported];
    if (counts.some(n => !Number.isInteger(n) || n < 0 || n > 100) ||
        accepted > attempted || reported > accepted) {
      throw new RangeError('Use integers from 0 to 100 with reported ≤ accepted ≤ attempted.');
    }
    const query = features(...counts);
    const neighbors = training.map(({ label, point }) => ({
      label,
      distance: point.reduce((sum, value, i) => sum + (value - query[i]) ** 2, 0)
    })).sort((a, b) => a.distance - b.distance).slice(0, k);

    // Equal vote counts go to the nearest example, then training order.
    // Votes describe neighbor agreement, not a probability of causation.
    const tally = new Map();
    for (const { label } of neighbors) tally.set(label, (tally.get(label) || 0) + 1);
    const votes = Math.max(...tally.values());
    const { label } = neighbors.find(item => tally.get(item.label) === votes);
    return { label, votes, k };
  }

  w.TraceModel = Object.freeze({ predict });
})(window);
