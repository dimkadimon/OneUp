/* One Up - pure game logic (no DOM).  Used by app.js and by the node tests. */
(function (root) {
  'use strict';

  /**
   * Rebuild the wall segments of a puzzle.
   * @param {number} n grid size
   * @param {number[]} rw rw[r] bit c set  => wall right of cell (r,c)
   * @param {number[]} bw bw[r] bit c set  => wall below cell (r,c), rows 0..n-2
   * @param {Uint8Array|boolean[]} [blocked] blocked[i] set => black cell:
   *        it holds no number and acts as a wall on all four sides
   */
  function buildSegments(n, rw, bw, blocked) {
    const rowSeg = [], colSeg = [], rowLen = [], colLen = [];
    for (let i = 0; i < n * n; i++) { rowSeg.push(-1); colSeg.push(-1); rowLen.push(0); colLen.push(0); }
    const rowSegments = [], colSegments = [];
    const isBlocked = (i) => !!(blocked && blocked[i]);

    for (let r = 0; r < n; r++) {
      let cur = [];
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (isBlocked(i)) {
          if (cur.length) {
            const id = rowSegments.length;
            rowSegments.push(cur);
            for (const j of cur) { rowSeg[j] = id; rowLen[j] = cur.length; }
            cur = [];
          }
          continue;
        }
        cur.push(i);
        const wall = c === n - 1 || ((rw[r] >> c) & 1) === 1 || isBlocked(i + 1);
        if (wall) {
          const id = rowSegments.length;
          rowSegments.push(cur);
          for (const j of cur) { rowSeg[j] = id; rowLen[j] = cur.length; }
          cur = [];
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let cur = [];
      for (let r = 0; r < n; r++) {
        const i = r * n + c;
        if (isBlocked(i)) {
          if (cur.length) {
            const id = colSegments.length;
            colSegments.push(cur);
            for (const j of cur) { colSeg[j] = id; colLen[j] = cur.length; }
            cur = [];
          }
          continue;
        }
        cur.push(i);
        const wall = r === n - 1 || ((bw[r] >> c) & 1) === 1 || isBlocked(i + n);
        if (wall) {
          const id = colSegments.length;
          colSegments.push(cur);
          for (const j of cur) { colSeg[j] = id; colLen[j] = cur.length; }
          cur = [];
        }
      }
    }
    return { n, rowSeg, colSeg, rowLen, colLen, rowSegments, colSegments, blocked: blocked || null };
  }

  /** True when cell i is a black cell (never holds a number). */
  function isBlocked(geo, i) {
    return !!(geo && geo.blocked && geo.blocked[i]);
  }

  /** Largest value a cell may hold: it must fit both of its segments. */
  function maxValue(geo, i) {
    if (isBlocked(geo, i)) return 0;
    return Math.min(geo.rowLen[i], geo.colLen[i]);
  }

  /**
   * Which cells are currently in conflict.
   * A value is a conflict when it repeats inside one of its two segments or
   * when it is bigger than the segment can hold.
   * @returns {Set<number>} indices of offending cells
   */
  function conflicts(geo, values) {
    const bad = new Set();
    const check = (segs) => {
      for (const seg of segs) {
        const seen = new Map();
        for (const i of seg) {
          const v = values[i];
          if (!v) continue;
          if (v > seg.length) { bad.add(i); continue; }
          if (seen.has(v)) { bad.add(i); bad.add(seen.get(v)); } else { seen.set(v, i); }
        }
      }
    };
    check(geo.rowSegments);
    check(geo.colSegments);
    return bad;
  }

  /** True when every cell is filled and nothing conflicts. */
  function isSolved(geo, values) {
    for (let i = 0; i < geo.n * geo.n; i++) {
      if (isBlocked(geo, i)) continue;
      if (!values[i]) return false;
    }
    return conflicts(geo, values).size === 0;
  }

  /** Values that may legally be placed in cell i right now (for UI hints). */
  function allowedValues(geo, values, i) {
    const out = [];
    const used = new Set();
    for (const j of geo.rowSegments[geo.rowSeg[i]]) if (j !== i && values[j]) used.add(values[j]);
    for (const j of geo.colSegments[geo.colSeg[i]]) if (j !== i && values[j]) used.add(values[j]);
    const hi = maxValue(geo, i);
    for (let v = 1; v <= hi; v++) if (!used.has(v)) out.push(v);
    return out;
  }

  const api = { buildSegments, maxValue, isBlocked, conflicts, isSolved, allowedValues };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OneUpEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
