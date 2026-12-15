import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lostData } from '../src/checks.mjs';

const make = (n, change = () => ({})) => Array.from({ length: n }, (_, i) => ({
  id: i + 1, evo: {}, sprites: { animated: 'a.gif', animatedSize: [40, 50] }, ...change(i),
}));
const old = make(100);

test('the same data, or more of it, passes', () => {
  assert.deepEqual(lostData(old, old), []);
  assert.deepEqual(lostData(old, make(110)), []);
  assert.deepEqual(lostData([], old), []);
});

test('a refresh that lost data is refused', () => {
  assert.match(lostData(old, make(99))[0], /99 species/);
  assert.match(lostData(old, make(100, (i) => (i < 5 ? {} : { evo: null })))[0], /5 evolutions, down from 100/);
  assert.match(lostData(old, make(100, () => ({ sprites: {} })))[0], /0 animated sprites/);
  assert.match(lostData(old, make(100, () => ({ sprites: { animated: 'a.gif' } })))[0], /only 0 of 100/);
});
