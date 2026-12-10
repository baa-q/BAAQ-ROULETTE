const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseNames, randomIndex } = require('../core.js');

test('blank lines are ignored; duplicate names remain separate entries', () => {
  assert.deepEqual(parseNames('  가람 \r\n\n나래\n가람  '), ['가람', '나래', '가람']);
});
test('random selection rejects biased overflow values before mapping to an index', () => {
  const values = [4294967295, 4294967294, 8];
  let calls = 0;
  assert.equal(randomIndex(3, buffer => { buffer[0] = values[calls++]; }), 2);
  assert.equal(calls, 2);
});
test('each index has the same number of accepted source values in complete cycles', () => {
  for (const count of [2, 3, 6, 99, 100]) {
    const buckets = Array(count).fill(0);
    for (let value = 0; value < count * 20; value++) buckets[randomIndex(count, buffer => { buffer[0] = value; })]++;
    assert.ok(buckets.every(hits => hits === 20));
  }
});
test('invalid counts fail instead of looping or selecting an undefined participant', () => {
  for (const count of [0, -1, 101, NaN, 2.5]) assert.throws(() => randomIndex(count), RangeError);
});
