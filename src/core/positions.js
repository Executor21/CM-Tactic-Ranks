'use strict';
// CM 01/02 position codes (u16): one line bit + one side bit.
// Lines: 0x01 GK, 0x02 SW, 0x04 D, 0x08 DM, 0x10 M, 0x20 AM, 0x40 F.
// Sides: 0x80 left, 0x100 centre-left, 0x200 centre, 0x400 centre-right, 0x800 right.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.POS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const LINES = { 0x01: 'GK', 0x02: 'SW', 0x04: 'D', 0x08: 'DM', 0x10: 'M', 0x20: 'AM', 0x40: 'F' };
  const ROW = { GK: 0, SW: 1, D: 2, DM: 3, M: 4, AM: 5, F: 6 };
  const SIDES = { 0x80: 0, 0x100: 1, 0x200: 2, 0x400: 3, 0x800: 4 };

  function decode(code) {
    const line = LINES[code & 0x7f];
    if (!line) return null;
    if (line === 'GK') return { line, row: 0, col: 2 };
    const col = SIDES[code & 0xff80];
    if (col === undefined) return null;
    return { line, row: ROW[line], col };
  }

  // The short name the game writes in the player's circle on the tactics screen.
  function label(code) {
    const p = decode(code);
    if (!p) return '?';
    const wide = p.col === 0 ? 'L' : p.col === 4 ? 'R' : 'C';
    switch (p.line) {
      case 'D': return 'D' + wide;
      case 'M': return 'M' + wide;
      case 'F': return 'F' + wide;
      default: return p.line; // GK, SW, DM, AM
    }
  }

  // SW-D-DM-M-AM-F counts, as the benchmark writes the formation.
  function formation(codes) {
    const c = [0, 0, 0, 0, 0, 0];
    for (const code of codes) { const p = decode(code); if (p && p.row > 0) c[p.row - 1]++; }
    return c.join('-');
  }

  return { decode, label, formation };
});
