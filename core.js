(function (root) {
  'use strict';
  const MAX_PARTICIPANTS = 100;
  function parseNames(text) { return text.split(/\r?\n/).map(name => name.trim()).filter(Boolean); }
  function randomIndex(count, fill = array => globalThis.crypto.getRandomValues(array)) {
    if (!Number.isInteger(count) || count < 1 || count > MAX_PARTICIPANTS) throw new RangeError('Invalid participant count');
    const buffer = new Uint32Array(1);
    const limit = Math.floor(4294967296 / count) * count;
    do { fill(buffer); } while (buffer[0] >= limit);
    return buffer[0] % count;
  }
  function randomOrder(count, pick = randomIndex) {
    if (!Number.isInteger(count) || count < 1 || count > MAX_PARTICIPANTS) throw new RangeError('Invalid participant count');
    const order = Array.from({length: count}, (_, index) => index);
    for (let i = order.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  function normalizeCount(value, total) {
    const count = Number(value);
    return Math.max(1, Math.min(total, Number.isSafeInteger(count) ? count : 1));
  }
  function selectedRanks(order, mode, count) {
    const ranks = order.map((index, i) => ({index, rank: i + 1}));
    if (mode === 'last') ranks.reverse();
    return ranks.slice(0, normalizeCount(count, order.length));
  }
  const api = { MAX_PARTICIPANTS, parseNames, randomIndex, randomOrder, normalizeCount, selectedRanks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MarbleCore = api;
})(globalThis);
