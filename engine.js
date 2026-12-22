/* One Up - pure game logic (no DOM).  Used by app.js and by the node tests. */
(function (root) {
  'use strict';

  /**
   * Rebuild the wall segments of a puzzle.
   * @param {number} n grid size
   * @param {number[]} rw rw[r] bit c set  => wall right of cell (r,c)
   * @param {number[]} bw bw[r] bit c set  => wall below cell (r,c), rows 0..n-2
   */
  function buildSegments(n, rw, bw) {
    const rowSeg = [], colSeg = [], rowLen = [], colLen = [];
    for (let i = 0; i < n * n; i++) { rowSeg.push(-1); colSeg.push(-1); rowLen.push(0); colLen.push(0); }
    const rowSegments = [], colSegments = [];

    for (let r = 0; r < n; r++) {
      let cur = [];
      for (let c = 0; c < n; c++) {
        cur.push(r * n + c);
        const wall = c === n - 1 || ((rw[r] >> c) & 1) === 1;
        if (wall) {
          const id = rowSegments.length;
          rowSegments.push(cur);
          for (const i of cur) { rowSeg[i] = id; rowLen[i] = cur.length; }
          cur = [];
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let cur = [];
      for (let r = 0; r < n; r++) {
        cur.push(r * n + c);
        const wall = r === n - 1 || ((bw[r] >> c) & 1) === 1;
        if (wall) {
          const id = colSegments.length;
          colSegments.push(cur);
          for (const i of cur) { colSeg[i] = id; colLen[i] = cur.length; }
          cur = [];
        }
      }
    }
    return { n, rowSeg, colSeg, rowLen, colLen, rowSegments, colSegments };
  }

  /** Largest value a cell may hold: it must fit both of its segments. */
  function maxValue(geo, i) {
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
    for (let i = 0; i < geo.n * geo.n; i++) if (!values[i]) return false;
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

  const api = { buildSegments, maxValue, conflicts, isSolved, allowedValues };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OneUpEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
