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
  const api = { MAX_PARTICIPANTS, parseNames, randomIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MarbleCore = api;
})(globalThis);
