import assert from 'node:assert/strict';
import test from 'node:test';
import { badge, GRID_LOGO } from '../src/badge.mjs';

test('the badge reads how many are caught, in the shape shields.io expects', () => {
  const b = badge(82);
  assert.equal(b.schemaVersion, 1);
  assert.equal(b.label, 'PokeRepo');
  assert.equal(b.message, '82 caught');
  assert.equal(b.logoSvg, GRID_LOGO);
});

test('the grid fills six slots and leaves three open', () => {
  assert.equal((GRID_LOGO.match(/fill="#e3350d"/g) || []).length, 6);
  assert.equal((GRID_LOGO.match(/fill="none"/g) || []).length, 3);
});
