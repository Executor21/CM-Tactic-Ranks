'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/core/positions.js');
const data = require('../data/tactics.json');

test('labels as the game shows them', () => {
  assert.deepStrictEqual([0x0001, 0x0804, 0x0084, 0x0104, 0x0110, 0x0810, 0x0090, 0x0140, 0x00c0, 0x0840, 0x0208, 0x0088, 0x0220, 0x0820, 0x0202, 0x0082].map(P.label),
    ['GK', 'DR', 'DL', 'DC', 'MC', 'MR', 'ML', 'FC', 'FL', 'FR', 'DM', 'DM', 'AM', 'AM', 'SW', 'SW']);
  assert.strictEqual(P.decode(0x0040), null);
  assert.strictEqual(P.decode(0x0003), null);
});

test('every tactic has 11 valid positions from the game routine', () => {
  assert.ok(data.tactics.length > 5000);
  for (const t of data.tactics) {
    assert.strictEqual(t.m1.length, 11, t.n);
    assert.strictEqual(t.m2.length, 11, t.n);
    for (const c of t.m1) assert.ok(P.decode(c), t.n + ' ' + c.toString(16));
    for (const c of t.m2) assert.ok(P.decode(c), t.n + ' m2 ' + c.toString(16));
    assert.ok(Buffer.from(t.b, 'base64').length >= 1400, t.n + ' file');
  }
});

test('formation from positions = the benchmark\'s formation', () => {
  const diff = data.tactics.filter(t => P.formation(t.m1) !== t.f).map(t => t.n);
  // "11 GK" plays three goalkeepers; the benchmark counts two of them as forwards
  assert.deepStrictEqual(diff, ['11 GK']);
});

test('442_default from the benchmark matches the game screen', () => {
  const t = data.tactics.find(x => x.n === '442_default');
  assert.deepStrictEqual(t.m1.map(P.label), ['GK', 'DR', 'DL', 'DC', 'DC', 'MC', 'MR', 'MC', 'FC', 'FC', 'ML']);
  assert.deepStrictEqual(t.m2, t.m1);
});

test('Castor 24 WW: file codes are stale, game codes match its screenshot', () => {
  const t = data.tactics.find(x => x.n === 'Castor 24 WW');
  assert.deepStrictEqual(t.m1.map(P.label).sort(), ['AM', 'AM', 'AM', 'AM', 'DC', 'DC', 'DM', 'FC', 'GK', 'MC', 'MC']);
});
