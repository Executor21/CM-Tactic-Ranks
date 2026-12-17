'use strict';
// Draws a tactic the way the CM 01/02 tactics screen (Overview) shows it.
// Geometry measured on the game's own screenshots of the benchmark (330 x 405 pitch).
(function () {
  const W = 330, H = 405;
  const COLX = [40, 126, 166, 205, 291];          // left, centre-left, centre, centre-right, right
  const ROWY = [380, 345, 304, 252, 198, 135, 70]; // GK, SW, D, DM, M, AM, F
  const R = 11;
  const NS = 'http://www.w3.org/2000/svg';

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function xy(code) {
    const p = POS.decode(code);
    return p ? { x: COLX[p.col], y: ROWY[p.row] } : null;
  }

  function draw(box, t) {
    box.textContent = '';
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pitch', role: 'img' }, box);
    if (t) svg.setAttribute('aria-label', 'Formation of ' + t.n);
    const defs = el('defs', {}, svg);
    const m = el('marker', { id: 'arr', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M1 1 L9 5 L1 9', fill: 'none', stroke: '#e8e8e8', 'stroke-width': '1.4' }, m);

    el('rect', { x: 0, y: 0, width: W, height: H, fill: '#003a00' }, svg);
    for (let i = 0; i < 8; i++) el('rect', { x: 6 + i * 40, y: 6, width: 20, height: H - 12, fill: '#004400' }, svg);
    const line = { fill: 'none', stroke: '#2f9a2f', 'stroke-width': 1 };
    el('rect', { x: 6, y: 6, width: W - 12, height: H - 12, ...line }, svg);
    el('line', { x1: 6, y1: H / 2, x2: W - 6, y2: H / 2, ...line }, svg);
    el('circle', { cx: W / 2, cy: H / 2, r: 38, ...line }, svg);
    // top and bottom boxes, six-yard boxes and arcs
    el('rect', { x: 78, y: 6, width: 174, height: 74, ...line }, svg);
    el('rect', { x: 126, y: 6, width: 78, height: 32, ...line }, svg);
    el('path', { d: 'M136 80 A38 38 0 0 0 194 80', ...line }, svg);
    el('rect', { x: 78, y: H - 80, width: 174, height: 74, ...line }, svg);
    el('rect', { x: 126, y: H - 38, width: 78, height: 32, ...line }, svg);
    el('path', { d: `M136 ${H - 80} A38 38 0 0 1 194 ${H - 80}`, ...line }, svg);
    if (!t) return svg;

    // arrows first (under the circles): position -> where he moves to
    const g = el('g', {}, svg);
    t.m1.forEach((c, i) => {
      const a = xy(c), b = xy(t.m2[i]);
      if (!a || !b || c === t.m2[i]) return;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      if (len < 2 * R + 4) return;
      const ux = dx / len, uy = dy / len;
      el('line', { x1: a.x + ux * (R + 2), y1: a.y + uy * (R + 2), x2: b.x - ux * (R + 4), y2: b.y - uy * (R + 4),
        stroke: '#e8e8e8', 'stroke-width': 1, 'stroke-dasharray': '4 3', 'marker-end': 'url(#arr)' }, g);
    });
    // players; several in one spot are drawn slightly offset, as in the game
    const seen = {};
    t.m1.forEach((c, i) => {
      const p = xy(c); if (!p) return;
      const k = p.x + ',' + p.y; const n = seen[k] = (seen[k] || 0) + 1;
      const x = p.x - (n - 1) * 3, y = p.y - (n - 1) * 3;
      const gk = (c & 0x7f) === 1;
      const pg = el('g', { class: 'player' }, svg);
      el('title', {}, pg).textContent = 'Slot ' + (i + 1) + ': ' + POS.label(c) + (t.m2[i] !== c ? ' → ' + POS.label(t.m2[i]) : '');
      el('circle', { cx: x, cy: y, r: R, fill: gk ? '#0f7a14' : '#1638a8', stroke: '#ffffff', 'stroke-width': 1.6 }, pg);
      const tx = el('text', { x, y: y + 3.6, 'text-anchor': 'middle', class: 'plabel' }, pg);
      tx.textContent = POS.label(c);
    });
    return svg;
  }

  window.Pitch = { draw };
})();
