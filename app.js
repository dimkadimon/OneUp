/* One Up — daily puzzle app. */
(function () {
  'use strict';

  const E = window.OneUpEngine;
  const CFG = window.ONEUP_CONFIG || {};
  const DAY_MS = 86400000;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ------------------------------------------------------------------ store */
  const store = {
    get(key, dflt) {
      try {
        const raw = localStorage.getItem('oneup.' + key);
        return raw === null ? (dflt === undefined ? null : dflt) : JSON.parse(raw);
      } catch (e) { return dflt === undefined ? null : dflt; }
    },
    set(key, val) {
      try { localStorage.setItem('oneup.' + key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    },
    del(key) {
      try { localStorage.removeItem('oneup.' + key); } catch (e) { /* ignore */ }
    }
  };

  /* ------------------------------------------------------------------ dates */
  const pad2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  /* The daily puzzle is released at 10:00 Brisbane time. Queensland does not
     observe daylight saving, so AEST is a constant UTC+10 and 10:00 Brisbane
     is midnight UTC — "today" is therefore the UTC date. */
  const todayStr = () => {
    const d = new Date();
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-'
      + pad2(d.getUTCDate());
  };
  const parseDate = (s) => { const a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
  const addDays = (s, d) => { const t = parseDate(s); t.setDate(t.getDate() + d); return iso(t); };
  const dayNumber = (s) => {
    const d = parseDate(s);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
  };

  /* ------------------------------------------------------------------ sound */
  const audio = (function () {
    let ctx = null;
    let on = store.get('sound', true);
    const AC = window.AudioContext || window.webkitAudioContext;

    function ensure() {
      if (!AC) return null;
      if (!ctx) {
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
      return ctx;
    }

    function blip(freq, dur, opts) {
      if (!on) return;
      const c = ensure();
      if (!c) return;
      const o = opts || {};
      const t0 = c.currentTime + (o.delay || 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
      const peak = o.gain === undefined ? 0.16 : o.gain;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    const PENTA = [0, 2, 4, 7, 9];
    function pitch(value) {
      const i = Math.max(0, (value | 0) - 1);
      const semi = PENTA[i % 5] + 12 * Math.floor(i / 5);
      return 261.63 * Math.pow(2, semi / 12);
    }

    return {
      get enabled() { return on; },
      toggle() {
        on = !on;
        store.set('sound', on);
        if (on) blip(pitch(5), 0.08, { type: 'triangle', gain: 0.12 });
        return on;
      },
      unlock() { if (on) ensure(); },
      place(value) { blip(pitch(value), 0.09, { type: 'triangle', gain: 0.15 }); },
      clear() { blip(196, 0.07, { type: 'sine', gain: 0.09 }); },
      note(value, on_) {
        blip(on_ ? pitch(value) * 2 : 320, 0.045,
             { type: 'sine', gain: on_ ? 0.075 : 0.05 });
      },
      error() { blip(150, 0.14, { type: 'square', gain: 0.07, slideTo: 110 }); },
      undo() { blip(440, 0.07, { type: 'triangle', gain: 0.11, slideTo: 330 }); },
      pause() { blip(330, 0.1, { type: 'sine', gain: 0.1, slideTo: 220 }); },
      resumeSound() { blip(330, 0.1, { type: 'sine', gain: 0.1, slideTo: 440 }); },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          blip(f, 0.22, { type: 'triangle', gain: 0.14, delay: i * 0.11 }));
      }
    };
  })();

  /* ------------------------------------------------------------------- data */
  const data = { manifest: null, months: new Map() };

  /** Daily puzzle number: #1 on the first day of the calendar, #2 next, ... */
  const dailyNo = (dateStr) => (data.manifest
    ? dayNumber(dateStr) - dayNumber(data.manifest.start) + 1 : null);

  /** Fastest-per-size records restart with tomorrow's daily. */
  const FAST_SINCE = '2027-01-01';
  /** Medal history keeps its original start; resetting fast times must not reset it. */
  const POD_SINCE = '2026-12-25';

  /** Grid size for a daily date, from the manifest cycle (0 when unknown). */
  function sizeFor(day) {
    const man = data.manifest;
    if (!man || !man.cycle || !man.cycle.length) return 0;
    const i = dayNumber(day) - dayNumber(man.start);
    if (i < 0 || i >= (man.days || Infinity)) return 0;
    return man.cycle[i % man.cycle.length];
  }

  const FAST_TOP_LIMIT = 3;

  /** A fast record is [centiseconds, name, day].  Older bags store just one
      record per size; fastTop stores an array of records instead. */
  function validFastRecord(v) {
    return Array.isArray(v) && v.length >= 3 && v[0] > 0 && isFinite(v[0]) &&
      typeof v[1] === 'string' && v[1] && typeof v[2] === 'string' &&
      v[2] >= FAST_SINCE;
  }

  function fastRecords(value) {
    if (!Array.isArray(value)) return [];
    if (validFastRecord(value)) return [[value[0], value[1], value[2]]];
    const out = [];
    for (const v of value) {
      if (validFastRecord(v)) out.push([v[0], v[1], v[2]]);
    }
    return out;
  }

  /** Add one daily result, replacing a slower result for the same player/day.
      The list stays sorted and capped at three records. */
  function addFastRecord(records, record) {
    const before = JSON.stringify(records);
    const at = records.findIndex((v) => v[1] === record[1] && v[2] === record[2]);
    if (at >= 0) {
      if (record[0] < records[at][0]) records[at] = record;
    } else {
      records.push(record);
    }
    records.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) ||
      a[2].localeCompare(b[2]));
    if (records.length > FAST_TOP_LIMIT) records.length = FAST_TOP_LIMIT;
    return before !== JSON.stringify(records);
  }

  function normalizeFastTop(bag) {
    const out = {};
    for (const k of Object.keys(bag || {})) {
      const records = [];
      for (const v of fastRecords(bag[k])) addFastRecord(records, v);
      if (records.length) out[k] = records;
    }
    return out;
  }

  function mergeFastTop(a, b) {
    const out = normalizeFastTop(a);
    for (const k of Object.keys(b || {})) {
      const records = out[k] || [];
      for (const v of fastRecords(b[k])) addFastRecord(records, v);
      if (records.length) out[k] = records;
    }
    return out;
  }

  function addFastTopRecord(bag, n, record) {
    const k = String(n);
    const records = bag[k] || [];
    addFastRecord(records, record);
    if (records.length) bag[k] = records;
  }

  /** Keep the legacy single-best field in sync with the top-three bag. */
  function syncFastBest(fast, fastTop) {
    for (const k of Object.keys(fastTop || {})) {
      const best = fastTop[k] && fastTop[k][0];
      if (best && (!fast[k] || best[0] < fast[k][0])) fast[k] = best;
    }
  }

  /** Remove pre-reset fast records from a cached podium without touching medals. */
  function cleanFastPod(pod) {
    if (!pod) return pod;
    const fastTop = mergeFastTop(pod.fastTop, pod.fast);
    const fast = {};
    syncFastBest(fast, fastTop);
    return Object.assign({}, pod, { fast, fastTop });
  }

  async function loadManifest() {
    const r = await fetch('puzzles/manifest.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('manifest ' + r.status);
    data.manifest = await r.json();
  }

  async function loadPuzzle(dateStr) {
    const month = dateStr.slice(0, 7);
    if (!data.months.has(month)) {
      const r = await fetch('puzzles/' + month + '.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('no data for ' + month);
      data.months.set(month, await r.json());
    }
    const found = data.months.get(month).find((p) => p.d === dateStr);
    if (!found) throw new Error('no puzzle for ' + dateStr);
    return found;
  }

  /** Today's file is published at 10:00 Brisbane; a load right on the dot can
      beat the publish by a few seconds, so today alone is retried briefly. */
  async function loadPuzzleWithRetry(dateStr) {
    for (let i = 0; ; i++) {
      try {
        return await loadPuzzle(dateStr);
      } catch (err) {
        if (i >= 4 || dateStr !== todayStr()) throw err;
        showNotice("Waiting for today's puzzle…", 'info');
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  /* --------------------------------------------------------------- practice */
  const practice = { data: null, ids: new Map() };
  /** Today's puzzle, kept for the main menu even while a practice puzzle runs. */
  const daily = { today: null };
  let menuSize = 6;

  async function loadPractice() {
    if (practice.data) return practice.data;
    const r = await fetch('puzzles/practice.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('practice ' + r.status);
    practice.data = await r.json();
    practice.ids = new Map();
    practice.data.sizes.forEach((s) => s.puzzles.forEach((p) => practice.ids.set(p.id, p)));
    return practice.data;
  }

  function practicePuzzles(n) {
    const sizes = (practice.data && practice.data.sizes) || [];
    const size = sizes.find((s) => s.n === n) || sizes[0];
    return size ? size.puzzles : [];
  }

  function practiceIndex(id) {
    return practicePuzzles(game.n).findIndex((p) => p.id === id);
  }

  function nextPracticeId(step) {
    const sizes = (practice.data && practice.data.sizes) || [];
    const list = practicePuzzles(game.n);
    if (!list.length) return null;
    const k = practiceIndex(game.pid);
    if (k < 0) return list[0].id;
    const j = k + step;
    if (j >= 0 && j < list.length) return list[j].id;
    // stepped off this size: continue in the neighbouring size
    const si = sizes.findIndex((s) => s.n === game.n);
    if (si < 0 || !sizes.length) return null;
    const ns = sizes[(si + (step > 0 ? 1 : -1) + sizes.length) % sizes.length];
    if (!ns || !ns.puzzles || !ns.puzzles.length) return null;
    return step > 0 ? ns.puzzles[0].id : ns.puzzles[ns.puzzles.length - 1].id;
  }

  /* ------------------------------------------------------------------- game */
  const game = {
    mode: 'daily', date: '', pid: '', puzzle: null, n: 0, geo: null, cells: [],
    values: null, notes: null, givens: null, blocked: null, history: [],
    sel: -1,
    elapsed: 0, running: false, startTs: 0, solved: false,
    paused: false, isToday: false, submitted: false
  };

  const stateKey = () => (game.mode === 'practice'
    ? 'state.practice.' + game.pid
    : 'state.' + game.date);
  const elapsedNow = () => game.elapsed + (game.running ? Date.now() - game.startTs : 0);

  function save() {
    store.set(stateKey(), {
      v: Array.from(game.values), nt: Array.from(game.notes),
      el: Math.round(elapsedNow()), solved: game.solved,
      started: game.elapsed > 0 || game.running
    });
  }

  function restore() {
    const s = store.get(stateKey());
    if (!s || !Array.isArray(s.v) || s.v.length !== game.n * game.n) return false;
    game.values = Int16Array.from(s.v);
    game.notes = Int16Array.from(s.nt || new Array(game.n * game.n).fill(0));
    game.elapsed = s.el || 0;
    game.solved = !!s.solved;
    game.running = false;
    game.startTs = 0;
    return true;
  }

  /* ------------------------------------------------------------------ board */
  function buildBoard() {
    const n = game.n;
    const board = $('#board');
    board.innerHTML = '';
    board.style.setProperty('--n', n);
    game.cells = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.i = i;
        cell.setAttribute('role', 'gridcell');
        if (c < n - 1 && ((game.puzzle.rw[r] >> c) & 1)) cell.classList.add('wr');
        if (r < n - 1 && ((game.puzzle.bw[r] >> c) & 1)) cell.classList.add('wb');
        if (game.blocked[i]) {
          cell.classList.add('blk');
          cell.setAttribute('aria-label', 'black cell');
        } else {
          const val = document.createElement('div');
          val.className = 'val';
          cell.appendChild(val);

          const notes = document.createElement('div');
          notes.className = 'notes';
          for (let v = 1; v <= n; v++) notes.appendChild(document.createElement('span'));
          cell.appendChild(notes);
        }

        cell.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          if (game.paused) return;
          if (game.blocked[i]) { flashPadHint('Black cells hold no number.'); return; }
          select(i);
        });
        board.appendChild(cell);
        game.cells.push(cell);
      }
    }
    sizeBoard();
  }

  function buildPads() {
    const n = game.n;
    [['#placeKeys', false], ['#noteKeys', true]].forEach(([sel, isNote]) => {
      const host = $(sel);
      host.innerHTML = '';
      for (let v = 1; v <= n; v++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'key' + (isNote ? ' notekey' : '');
        b.textContent = String(v);
        b.dataset.v = v;
        b.addEventListener('click', () => {
          if (game.paused) return;
          audio.unlock();
          if (isNote) toggleNote(v); else place(v);
        });
        host.appendChild(b);
      }
    });
  }

  // Size against the RESTING viewport: on phones the browser bar collapses
  // while scrolling, and the live visual height made the puzzle grow and
  // shrink with every scroll.  Only re-baseline at the top of the page.
  let restVh = 0;
  function viewportHeight() {
    const vh = (window.visualViewport && window.visualViewport.height)
      || window.innerHeight || 800;
    if (!window.scrollY) restVh = vh;
    return restVh || vh;
  }

  /** Size the board so the grid and both number rows fit without scrolling. */
  function sizeBoard() {
    const board = $('#board');
    const wrap = $('#boardWrap');
    const gameEl = $('#game');
    if (!board || !wrap || !gameEl || !game.n) return;

    const wrapStyle = getComputedStyle(gameEl);
    const gap = parseFloat(wrapStyle.rowGap || wrapStyle.gap || '8') || 8;
    let below = 0;
    for (const el of gameEl.children) {
      if (el === wrap || el.hidden) continue;
      below += el.getBoundingClientRect().height + gap;
    }
    // document-absolute: the rect moves with page scroll, and a scroll
    // dependent top made the board resize as you scrolled past it
    const wrapTop = Math.max(0, wrap.getBoundingClientRect().top + (window.scrollY || 0));
    const available = viewportHeight() - wrapTop - below - 12;
    const width = wrap.clientWidth || wrap.getBoundingClientRect().width || 320;
    const size = Math.max(180, Math.floor(Math.min(width, available, 620)));
    board.style.width = size + 'px';
    board.style.height = size + 'px';
    board.style.setProperty('--cellpx', (size / game.n) + 'px');
  }

  function select(i) {
    game.sel = i;
    render();
  }

  /* ---------------------------------------------------------------- actions */
  function startTimer() {
    if (game.solved || game.paused) return;
    if (!game.running) {
      game.running = true;
      game.startTs = Date.now();
    }
  }

  function stopTimer() {
    if (game.running) {
      game.elapsed += Date.now() - game.startTs;
      game.running = false;
      game.startTs = 0;
    }
  }

  function editable(i) {
    return !game.solved && !game.paused && i >= 0
      && !(game.blocked && game.blocked[i]);
  }

  /** True when cell i holds a number the player cannot change (a clue). */
  function isClue(i) {
    return !!(game.givens && game.givens[i]);
  }

  function pushUndo() {
    game.history.push({ v: Array.from(game.values), nt: Array.from(game.notes) });
    if (game.history.length > 200) game.history.shift();
  }

  function undo() {
    if (game.paused || game.solved) return;
    const snap = game.history.pop();
    if (!snap) return;
    game.values = Int16Array.from(snap.v);
    game.notes = Int16Array.from(snap.nt);
    audio.undo();
    save();
    render();
  }

  /** Restart: practice wipes the clock too, the daily keeps counting.
      A finished daily is final — no restart after the win. */
  function restartPuzzle() {
    if (game.mode === 'daily' && game.solved) return;
    const daily = game.mode === 'daily';
    const msg = daily
      ? 'Clear the grid? Your numbers and hints go — the clock keeps running.'
      : 'Restart this puzzle? Your progress and time will be lost.';
    if (!confirm(msg)) return;
    if (daily) {
      // clear the grid but leave the clock exactly as it is
      game.values = new Int16Array(game.n * game.n);
      game.notes = new Int16Array(game.n * game.n);
      (game.puzzle.g || []).forEach(([r, c, v]) => { game.values[r * game.n + c] = v; });
      game.history = [];
      game.solved = false;
      game.sel = -1;
      save();
    } else {
      store.del(stateKey());
      game.elapsed = 0; game.running = false; game.startTs = 0;
      game.solved = false; game.submitted = false; game.paused = false;
      game.values = new Int16Array(game.n * game.n);
      game.notes = new Int16Array(game.n * game.n);
      game.history = [];
      game.sel = -1;
      (game.puzzle.g || []).forEach(([r, c, v]) => { game.values[r * game.n + c] = v; });
    }
    game.paused = false;
    $('#winPanel').hidden = true;
    $('#pauseOverlay').hidden = true;
    $('#board').classList.remove('hidden-grid');
    $('#pauseIcon').textContent = '❚❚';
    setSubmitStatus('');
    render();
  }

  function place(v) {
    const i = game.sel < 0 ? 0 : game.sel;   // nothing picked yet → assume top-left
    if (!editable(i) || isClue(i)) return;
    game.sel = i;
    startTimer();
    pushUndo();
    if (game.values[i] === v) {
      game.values[i] = 0;
      audio.clear();
    } else {
      game.values[i] = v;
      game.notes[i] = 0;       // a placed number owns the cell: its notes go
    }
    afterMove(v);
  }

  function toggleNote(v) {
    const i = game.sel < 0 ? 0 : game.sel;   // nothing picked yet → assume top-left
    // notes live on empty cells only: a clue or a placed number owns the cell
    if (!editable(i) || isClue(i) || game.values[i]) return;
    game.sel = i;
    startTimer();
    pushUndo();
    const on = !((game.notes[i] >> v) & 1);
    game.notes[i] ^= (1 << v);
    afterMove(0, on, v);
  }

  /** One button clears everything the player put in the cell. */
  function clearCell() {
    const i = game.sel < 0 ? 0 : game.sel;   // nothing picked yet → assume top-left
    if (!editable(i)) return;
    const hasValue = !isClue(i) && game.values[i];
    if (!hasValue && !game.notes[i]) return;
    game.sel = i;
    startTimer();
    pushUndo();
    if (!isClue(i)) game.values[i] = 0;
    game.notes[i] = 0;
    audio.clear();
    afterMove();
  }

  function afterMove(placedValue, noteOn, noteValue) {
    const bad = E.conflicts(game.geo, game.values).size > 0;
    if (placedValue) {
      if (bad) audio.error(); else audio.place(placedValue);
    }
    if (noteValue) audio.note(noteValue, noteOn);
    save();
    render();
    if (E.isSolved(game.geo, game.values)) win();
  }

  /* ----------------------------------------------------------------- render */
  function render() {
    const n = game.n;
    if (!game.geo) return;
    const bad = E.conflicts(game.geo, game.values);
    for (let i = 0; i < n * n; i++) {
      const cell = game.cells[i];
      if (!cell || (game.blocked && game.blocked[i])) continue;
      const v = game.values[i];
      cell.classList.toggle('sel', i === game.sel);
      cell.classList.toggle('given', isClue(i));
      cell.classList.toggle('bad', bad.has(i));
      cell.classList.toggle('hasval', !!v);
      cell.firstChild.textContent = v ? String(v) : '';
      const notesEl = cell.lastChild;
      for (let k = 1; k <= n; k++) {
        notesEl.children[k - 1].textContent = ((game.notes[i] >> k) & 1) ? String(k) : '';
      }
    }
    $('#undoBtn').disabled = !game.history.length;
    $('#clearBtn').disabled = !!game.solved;   // nothing left to clear after a win
    $('#restartBtn').hidden = game.mode === 'daily' && game.solved;   // a finished daily is final
    renderPads();
    updateTimer();
  }

  let hintTimer = 0;

  /** A short-lived message under the number rows (why a cell takes no input). */
  function flashPadHint(text) {
    const el = $('#padHint');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hintTimer = 0; renderPads(); }, 2600);
  }

  function renderPads() {
    const i = game.sel;
    const current = i >= 0 ? game.values[i] : 0;
    const locked = game.solved || game.paused;
    const clue = isClue(i);
    // a cell that already holds a number (or is black) takes no notes
    const canNote = editable(i) && !clue && !current;
    $$('#placeKeys .key').forEach((b, idx) => {
      b.classList.toggle('active', idx + 1 === current);
      b.disabled = locked || clue;
    });
    $$('#noteKeys .key').forEach((b, idx) => {
      b.disabled = locked || !canNote;
      // light up the pencil notes already written on the selected cell
      b.classList.toggle('on', i >= 0 && !!((game.notes[i] || 0) & (1 << (idx + 1))));
    });
    const hint = $('#padHint');
    if (hint && !hintTimer) {
      const msg = (clue && !locked) ? 'Blue clue — fixed, it can\u2019t be changed.' : '';
      hint.textContent = msg;
      hint.hidden = !msg;
    }
  }

  const fmtTime = (ms) => {
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000);
    const s = Math.floor((t % 60000) / 1000);
    const d = Math.floor((t % 1000) / 100);
    return m + ':' + pad2(s) + '.' + d;
  };

  function updateTimer() {
    $('#timer').textContent = fmtTime(elapsedNow());
    $('#timer').classList.toggle('paused', game.paused);
  }

  /* ------------------------------------------------------------------ pause */
  function setPaused(paused) {
    if (game.solved) return;
    if (paused === game.paused) return;
    game.paused = paused;
    const board = $('#board');
    const overlay = $('#pauseOverlay');
    if (paused) {
      stopTimer();
      board.classList.add('hidden-grid');
      overlay.hidden = false;
      $('#pauseIcon').textContent = '▶';
      audio.pause();
    } else {
      board.classList.remove('hidden-grid');
      overlay.hidden = true;
      $('#pauseIcon').textContent = '❚❚';
      // a puzzle that is already under way keeps counting straight away
      if (!game.solved && game.elapsed > 0) startTimer();
      audio.resumeSound();
    }
    save();
    render();
  }

  function togglePause() { setPaused(!game.paused); }

  /** A puzzle whose clock has stopped comes back on the pause screen:
      the message shows and the grid is hidden until ▶ is pressed. */
  function showPauseScreen() {
    if (game.paused || game.solved || !(game.elapsed > 0) || !game.geo) return;
    game.paused = true;
    $('#pauseOverlay').hidden = false;
    $('#board').classList.add('hidden-grid');
    $('#pauseIcon').textContent = '▶';
  }

  /* -------------------------------------------------------------------- win */
  function win() {
    stopTimer();
    game.solved = true;
    game.notes = new Int16Array(game.n * game.n);   // tidy the board on a win
    save();
    render();
    audio.win();
    const panel = $('#winPanel');
    panel.hidden = false;
    $('#winTime').textContent = fmtTime(game.elapsed);
    $('#nextBtn').hidden = game.mode !== 'practice';
    updateWinStats();   // hides the box unless it is today's daily win
    if (game.mode === 'practice') {
      const prev = bestFor(game.pid);
      const best = prev === null ? game.elapsed : Math.min(prev, game.elapsed);
      store.set('pb.' + game.pid, Math.round(best));
      $('#submitBox').hidden = true;
      setSubmitStatus(prev === null
        ? 'First solve of this one — ' + fmtTime(best) + '.'
        : (best < prev ? 'New best for this one: ' + fmtTime(best) + '.'
          : 'Your best for this one is still ' + fmtTime(prev) + '.'));
      renderMenu();
      return afterWinPanel();
    }
    $('#submitBox').hidden = !game.isToday;
    if (!game.isToday) {
      setSubmitStatus('Practice puzzle — times are only recorded for today\'s puzzle.');
    } else if (game.submitted || store.get('submitted.' + game.date)) {
      game.submitted = true;
      $('#submitBox').hidden = true;
      setSubmitStatus('Your time is on the leaderboard.');
    } else {
      const stored = store.get('name', '');
      if (stored) { $('#nameInput').value = stored; $('#nameInput2').value = stored; }
      setSubmitStatus('');
      if (stored) submitScore();
    }
    afterWinPanel();
  }

  function afterWinPanel() {
    const panel = $('#winPanel');
    if (panel.scrollIntoView) {
      try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }
    }
  }

  function setSubmitStatus(text) { $('#submitStatus').textContent = text || ''; }

  /** Text shared with friends: time, grid size and puzzle number, never the grid. */
  function shareText() {
    const label = game.mode === 'practice'
      ? game.n + '×' + game.n + ' #' + (practiceIndex(game.pid) + 1)
      : game.n + '×' + game.n + ' #' + dailyNo(game.date);
    return 'I solved puzzle ' + label + ' in ' + fmtTime(game.elapsed) + ' time';
  }

  async function shareTime() {
    const text = shareText();
    const url = CFG.site || 'https://dimkadimon.github.io/OneUp/';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'One Up', text: text, url: url });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // user closed the sheet
    }
    const payload = text + ' ' + url;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const ta = document.createElement('textarea');
        ta.value = payload;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      flashShare('Copied to the clipboard');
    } catch (e) {
      flashShare(payload);
    }
  }

  function flashShare(message) {
    const el = $('#shareStatus');
    if (!el) return;
    el.textContent = message;
    setTimeout(() => { if (el.textContent === message) el.textContent = ''; }, 2600);
  }

  /* -------------------------------------------------------------- leaderboard */
  const lb = (function () {
    const cfg = CFG.leaderboard || {};
    const KV_APP = (cfg.appKey || '').trim();
    const REST_ID = (cfg.restId || '').trim();
    const SHARDS = cfg.shards || 6;
    const MAXDAY = cfg.maxPerDay || 90;
    const MAXCH = 235;
    const KV_BASE = 'https://keyvalue.immanuel.co/api/KeyVal';
    const REST_BASE = 'https://api.restful-api.dev/objects';
    const KEEP_DAYS = 10;
    const enabled = (!!KV_APP || !!REST_ID) && typeof fetch === 'function';

    function merge(entries) {
      const best = new Map();
      for (const e of entries) {
        if (!e || !e.name || !(e.cs > 0)) continue;
        const prev = best.get(e.name);
        if (!prev || e.cs < prev.cs) best.set(e.name, { cs: e.cs, name: e.name });
      }
      return Array.from(best.values()).sort((a, b) => a.cs - b.cs).slice(0, MAXDAY);
    }

    // per-size fastest records: keep the better time from either bag
    function mergeFast(a, b) {
      const out = {};
      for (const src of [a, b]) {
        for (const k of Object.keys(src || {})) {
          const v = src[k];
          if (!validFastRecord(v)) continue;
          if (!out[k] || v[0] < out[k][0]) out[k] = v;
        }
      }
      return out;
    }

    // drop records set before the fastest-board start date (migration filter)
    function keepFast(bag) {
      const out = {};
      for (const k of Object.keys(bag || {})) {
        const v = bag[k];
        if (validFastRecord(v)) out[k] = v;
      }
      return out;
    }

    async function retry(fn, tries) {
      let err;
      for (let i = 0; i < (tries || 3); i++) {
        try { return await fn(); } catch (e) {
          err = e;
          const wait = 150 * Math.pow(2, i) + Math.random() * 120;
          await new Promise((r) => setTimeout(r, wait));
        }
      }
      throw err;
    }

    // The public key store answers 503 now and then — and its 503s carry no
    // CORS headers, so the browser hands us a bare network error. Read shards a
    // few at a time instead of all at once and retry more patiently.
    async function inBatches(items, size, fn) {
      const out = [];
      for (let i = 0; i < items.length; i += size) {
        const slice = items.slice(i, i + size);
        const got = await Promise.all(slice.map(fn));
        out.push(...got);
      }
      return out;
    }

    const kv = {
      parse(str) {
        if (!str || str === '-') return [];
        const out = [];
        for (const token of str.split(',')) {
          if (!token) continue;
          const at = token.indexOf('~');
          if (at < 1) continue;
          const cs = parseInt(token.slice(0, at), 36);
          const name = token.slice(at + 1);
          if (name && cs > 0 && isFinite(cs)) out.push({ cs, name });
        }
        return out;
      },
      pack(entries) {
        const shards = [];
        let cur = '';
        for (const e of entries) {
          const token = e.cs.toString(36) + '~' + e.name;
          if (token.length > MAXCH) continue;
          if (cur && (cur + ',' + token).length > MAXCH) { shards.push(cur); cur = ''; }
          if (shards.length >= SHARDS) break;
          cur = cur ? cur + ',' + token : token;
        }
        if (cur && shards.length < SHARDS) shards.push(cur);
        while (shards.length < SHARDS) shards.push('-');
        return shards;
      },
      keyName(day, k) { return 'o1' + day.replace(/-/g, '') + '_' + k; },
      async readShard(day, k) {
        return retry(async () => {
          const r = await fetch(KV_BASE + '/GetValue/' + KV_APP + '/' + kv.keyName(day, k),
            { cache: 'no-store' });
          if (!r.ok) throw new Error('kv read ' + r.status);
          const txt = await r.text();
          try { return JSON.parse(txt) || ''; } catch (e) { return ''; }
        }, 4).catch(() => null);
      },
      async read(day) {
        const raw = await inBatches(Array.from({ length: SHARDS }, (_, k) => k), 3,
          (k) => kv.readShard(day, k));
        // A shard we could not read fails the read — never treat it as empty,
        // or writing this view back would erase whatever the shard really holds.
        if (raw.some((x) => x === null)) throw new Error('kv unavailable');
        let entries = [];
        for (const s of raw) if (s) entries = entries.concat(kv.parse(s));
        return entries;
      },
      async write(day, entries) {
        const packed = kv.pack(entries);
        const current = await Promise.all(packed.map((_, k) => kv.readShard(day, k).then((v) => {
          if (v === null) throw new Error('kv read failed during write');
          return v || '';
        })));
        await Promise.all(packed.map((value, k) => {
          if (value === current[k]) return null;
          return retry(async () => {
            const r = await fetch(KV_BASE + '/UpdateValue/' + KV_APP + '/' +
              kv.keyName(day, k) + '/' + encodeURIComponent(value), {
              method: 'POST', body: '', cache: 'no-store',
              headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
            });
            if (!r.ok) throw new Error('kv write ' + r.status);
          }, 2);
        }));
      }
    };

    const rest = {
      // The whole data bag — days plus the cumulative podium record.  Every
      // write carries the bag back, so a score submit can't wipe the tally.
      async readData() {
        return retry(async () => {
          const r = await fetch(REST_BASE + '/' + REST_ID, { cache: 'no-store' });
          if (!r.ok) throw new Error('rest read ' + r.status);
          const j = await r.json();
          return (j && j.data) || {};
        }, 3);
      },
      async read(day) {
        const data = await rest.readData();
        const days = data.days || {};
        return (days[day] || []).filter((e) => e && e.name && e.cs > 0);
      },
      async writeData(data) {
        const days = data.days || {};
        const keys = Object.keys(days).sort();
        while (keys.length > KEEP_DAYS) delete days[keys.shift()];
        data.days = days;
        await retry(async () => {
          const r = await fetch(REST_BASE + '/' + REST_ID, {
            method: 'PUT',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'oneup-leaderboard', data: data })
          });
          if (!r.ok) throw new Error('rest write ' + r.status);
        }, 3);
      },
      async write(day, entries) {
        // A failed read aborts the write — writing over an unseen document
        // would wipe every other day it holds.
        const data = await rest.readData();
        data.days = data.days || {};
        data.days[day] = entries;
        await rest.writeData(data);
      }
    };

    const providers = [];
    if (REST_ID) providers.push(rest);
    if (KV_APP) providers.push(kv);

    async function readList(day) {
      if (!enabled) throw new Error('disabled');
      const results = await Promise.all(providers.map((p) => p.read(day).catch(() => null)));
      if (results.every((r) => r === null)) throw new Error('leaderboard unavailable');
      let all = [];
      for (const r of results) if (r) all = all.concat(r);
      return { entries: merge(all), complete: results.every((r) => r !== null) };
    }

    return {
      enabled,
      merge,
      async list(day) {
        return (await readList(day)).entries;
      },
      async listDetailed(day) {
        return readList(day);
      },
      async submit(day, name, cs) {
        if (!enabled) throw new Error('disabled');
        const fresh = { cs, name };
        // Read first: a store we cannot read is never written, so a failed
        // read can't turn this submit into a single-entry overwrite of
        // everyone else's times.
        const reads = await Promise.all(providers.map((p) => p.read(day).catch(() => null)));
        if (reads.every((r) => r === null)) throw new Error('leaderboard unreadable');
        let union = [fresh];
        for (const r of reads) if (r) union = union.concat(r);
        const base = merge(union);
        const ok = await Promise.all(providers.map(async (p, i) => {
          if (!reads[i]) return false;               // fail closed — skip stores we could not read
          let want = base;
          try {
            for (let attempt = 0; attempt < 3; attempt++) {
              await p.write(day, want);
              const check = await p.read(day).catch(() => null);
              if (!check) return true;               // written; cannot verify
              const have = new Set(check.map((e) => e.name));
              if (want.every((e) => have.has(e.name))) return true;
              want = merge(want.concat(check));      // a concurrent submit landed — fold it back
            }
            return true;                             // best effort under heavy contention
          } catch (e) {
            return false;
          }
        }));
        if (!ok.some(Boolean)) throw new Error('no store accepted the score');
        return base;
      },
      // Cumulative 1st/2nd/3rd finishes and the top three times per grid size.
      // Each counted day's top three is kept in podiumDays, including today.
      // Rebuilding the cumulative tally from those snapshots lets a later
      // score replace that day's medals instead of leaving the original
      // positions behind.  The render flag prevents today's live entries from
      // being added a second time; older caches without the flag still work.
      async podium(today, hintDay, hintEntries, onSnapshot) {
        if (!enabled || !REST_ID) throw new Error('no podium store');
        let data = await rest.readData();   // unreadable → caller falls back
        let changed = false;
        const days = data.days || {};
        if (!data.podStart) {
          // A missing podStart normally means a new tally.  If the store also
          // has established prior score history, however, its podium metadata
          // was lost and the retained podium-era days must be rebuilt.  Keep
          // the one-prior-day first-run case from counting retroactively.
          const priorPodiumDays = Object.keys(days).filter((d) =>
            d >= POD_SINCE && d < today && (days[d] || []).length);
          const hasPrePodiumScores = Object.keys(days).some((d) =>
            d < POD_SINCE && (days[d] || []).length);
          const recover = priorPodiumDays.length > 0 &&
            (hasPrePodiumScores || priorPodiumDays.length > 1);
          data.podStart = recover && today >= POD_SINCE ? POD_SINCE : today;
          changed = true;
        }
        const start = data.podStart;
        const oldTally = data.podium || {};
        const oldSnapshots = data.podiumDays || null;
        const through = data.podThrough || null;

        const valid = (entries) => merge(entries || []).slice(0, 3);
        const copyCounts = (counts) => {
          const out = {};
          for (const name of Object.keys(counts || {})) {
            const t = counts[name];
            if (t && t.length >= 3) out[name] = [t[0] || 0, t[1] || 0, t[2] || 0];
          }
          return out;
        };
        const snapshotNames = (snapshot) => Array.isArray(snapshot)
          ? (snapshot || []).slice(0, 3)
          : ((snapshot && snapshot.names) || []).slice(0, 3);
        const addDay = (tally, names) => {
          (names || []).slice(0, 3).forEach((name, i) => {
            if (!name) return;
            const t = tally[name] || [0, 0, 0];
            t[i] += 1;
            tally[name] = t;
          });
        };
        const subtractDay = (tally, names) => {
          (names || []).slice(0, 3).forEach((name, i) => {
            if (!name || !tally[name]) return;
            tally[name][i] = Math.max(0, tally[name][i] - 1);
          });
        };
        const buildTally = (base, snaps) => {
          const out = copyCounts(base);
          for (const d of Object.keys(snaps).sort()) addDay(out, snapshotNames(snaps[d]));
          return out;
        };

        const fast = keepFast(data.fast);
        // Keep the old single-best field for older clients, and maintain a
        // separate top-three bag for the expanded board.
        const fastTop = mergeFastTop(data.fastTop, fast);
        syncFastBest(fast, fastTop);
        const fold = (day, entries) => {
          const n = sizeFor(day);
          if (!n || day < FAST_SINCE) return;
          for (const e of entries || []) {
            if (!e || !e.name || !(e.cs > 0)) continue;
            addFastTopRecord(fastTop, n, [e.cs, e.name, day]);
          }
        };
        for (const d of Object.keys(days)) if (d >= FAST_SINCE) fold(d, days[d]);
        if (hintDay && hintDay >= FAST_SINCE && hintEntries) fold(hintDay, hintEntries);
        syncFastBest(fast, fastTop);

        // Show the last persisted cumulative view as soon as the REST read
        // succeeds. Reconciliation and persistence can still be in flight;
        // callers can use this provisional snapshot without replacing a
        // newer device cache. The final render below remains authoritative.
        if (typeof onSnapshot === 'function') {
          const storedTally = copyCounts(data.podium);
          const snapshot = {
            start,
            tally: Object.keys(storedTally).length ? storedTally
              : buildTally(copyCounts(data.podiumBase || {}), data.podiumDays || {}),
            live: [],
            fast: Object.assign({}, fast),
            fastTop: normalizeFastTop(fastTop),
            liveDay: today,
            tallyIncludesLive: true,
          };
          try { onSnapshot(snapshot); } catch (e) { /* rendering is best effort */ }
        }

        // Reconcile every retained past day so a score that reached only one
        // provider is seen too.  Include the recent calendar window, not just
        // REST keys: a day can exist only in KV and still be missing there.
        // Saved snapshots preserve older days that have fallen out of retention.
        const recentDays = new Set();
        for (let d = addDays(today, -KEEP_DAYS); d < today; d = addDays(d, 1)) {
          if (d >= start) recentDays.add(d);
        }
        const pastKeys = Array.from(new Set([
          ...Object.keys(days).filter((d) => d >= start && d < today),
          ...Object.keys(oldSnapshots || {}).filter((d) => d >= start && d < today),
          ...recentDays,
        ])).sort();
        const snapshots = {};
        const topByDay = {};
        const unresolvedDays = new Set();
        for (const d of pastKeys) {
          const old = oldSnapshots && oldSnapshots[d];
          const oldNames = snapshotNames(old);
          const oldScores = old && !Array.isArray(old) ? old.scores : null;
          if (old && !days[d] && !recentDays.has(d) && hintDay !== d) {
            // Only the small top-three snapshot is needed after score retention
            // has pruned the full day; do not keep a second full copy forever.
            snapshots[d] = { names: oldNames, scores: null };
            continue;
          }
          let top = null;
          let complete = false;
          try {
            const detailed = await this.listDetailed(d);
            // A refresh hint can contain only the provider that answered.
            // Use it as an additional entry source, never as proof that the
            // read was complete.
            const source = hintDay === d && hintEntries
              ? merge(detailed.entries.concat(hintEntries))
              : detailed.entries;
            top = valid(source);
            complete = detailed.complete;
          } catch (e) { /* retain the last known podium for this day */ }
          if (complete) {
            // Only a complete read from both providers may replace a day.
            // A REST-only or KV-only answer can omit other players entirely.
            topByDay[d] = top || [];
            snapshots[d] = {
              names: (top || []).map((e) => e.name),
              scores: days[d] || null,
            };
            fold(d, top);
          } else if (old) {
            // Keep the last known podium when a provider is unavailable.
            snapshots[d] = { names: oldNames, scores: oldScores };
          } else {
            // With no old snapshot, a partial or empty answer is not proof
            // that the day had no medals. Leave it pending instead of saving
            // an empty snapshot and permanently losing that day's medals.
            unresolvedDays.add(d);
          }
        }
        syncFastBest(fast, fastTop);

        let live = [];
        let todayComplete = false;
        let tallyIncludesLive = true;
        let livePending = false;
        const oldToday = oldSnapshots && oldSnapshots[today];
        if (today >= start) {
          try {
            const detailed = await this.listDetailed(today);
            const source = hintDay === today && hintEntries
              ? merge(detailed.entries.concat(hintEntries))
              : detailed.entries;
            live = valid(source);
            todayComplete = detailed.complete;
            if (todayComplete) fold(today, live);
          } catch (e) { /* retain the last known podium for today */ }
        }
        syncFastBest(fast, fastTop);

        // Migrate the old aggregate tally without counting its known days a
        // second time.  If every absorbed day is still available, rebuild from
        // scratch; otherwise retain the unreconstructable legacy counts.
        let base = copyCounts(data.podiumBase || {});
        if (!oldSnapshots && !data.podiumBase && Object.keys(oldTally).length) {
          const end = through && through < today ? through : today;
          let complete = !through;
          if (through) {
            complete = true;
            for (let d = start; d <= end; d = addDays(d, 1)) {
              if (!(d in days) && d !== today) { complete = false; break; }
            }
          }
          if (complete) {
            base = {};
          } else {
            base = copyCounts(oldTally);
            const included = pastKeys.filter((d) => !through || d <= through);
            if (through && through >= today && today >= start) included.push(today);
            for (const d of included) {
              const names = d === today
                ? live.map((e) => e.name)
                : topByDay[d] ? topByDay[d].map((e) => e.name) : snapshotNames(snapshots[d]);
              subtractDay(base, names);
            }
          }
        } else if (oldSnapshots && data.podiumBase === undefined) {
          // A partially migrated bag may have snapshots but no base yet.
          base = copyCounts(oldTally);
          for (const d of Object.keys(oldSnapshots)) subtractDay(base, snapshotNames(oldSnapshots[d]));
        }
        // Today is part of the cumulative tally too, not just a separate live
        // display row.  This makes the saved tally and every cache reflect the
        // latest standings, including a player's new silver or bronze.  An
        // incomplete provider read is provisional: never replace a known
        // today snapshot, or persist a partial one as an absorbed day.
        if (today >= start) {
          if (todayComplete) {
            snapshots[today] = {
              names: live.map((e) => e.name),
              scores: days[today] || null,
            };
          } else if (oldToday) {
            const oldNames = snapshotNames(oldToday);
            const oldScores = oldToday && !Array.isArray(oldToday) ? oldToday.scores : null;
            snapshots[today] = { names: oldNames, scores: oldScores };
            // Keep the cache's live/tally invariant: these are the entries
            // whose medals are already included in the saved tally.
            const oldScoreList = Array.isArray(oldScores) ? oldScores : [];
            live = oldNames.map((name) => {
              const score = oldScoreList.find((e) => e && e.name === name);
              // Unknown scores must not become fake fastest-time records.
              return { name, cs: score && score.cs > 0 ? score.cs : 0 };
            });
            tallyIncludesLive = true;
            livePending = true;
          } else {
            // The past-day tally is authoritative; do not present an
            // incomplete live read as another absorbed podium.
            live = [];
            tallyIncludesLive = true;
            livePending = true;
          }
        }
        const tally = buildTally(base, snapshots);

        // podThrough tracks absorbed past days only; today's snapshot must not
        // advance it while the day is still live.
        const pastSnapshotDays = Object.keys(snapshots).filter((d) => d < today).sort();
        const lastSnapshot = pastSnapshotDays[pastSnapshotDays.length - 1] || null;
        let nextThrough = through;
        if (!nextThrough || (lastSnapshot && lastSnapshot > nextThrough)) nextThrough = lastSnapshot;
        // A day marked absorbed while it was still today must not keep that
        // marker after rollover; its snapshot will be reconciled as a past day.
        if (through && through >= today) nextThrough = lastSnapshot;

        // Pre-cutoff records and legacy-only bags are migrated on sight.
        const fastChanged = JSON.stringify(fast) !== JSON.stringify(data.fast || {}) ||
          JSON.stringify(fastTop) !== JSON.stringify(data.fastTop || {});
        if (fastChanged) changed = true;

        if (!oldSnapshots || data.podiumBase === undefined ||
            JSON.stringify(oldTally) !== JSON.stringify(tally) ||
            JSON.stringify(data.podiumDays || {}) !== JSON.stringify(snapshots) ||
            JSON.stringify(data.podiumBase || {}) !== JSON.stringify(base) ||
            (data.podThrough || null) !== nextThrough) changed = true;
        // A live-day read and every unresolved past day must be complete
        // before reconciliation is persisted. Otherwise a flaky provider can
        // save a partial podium over a good one; the next complete refresh can
        // apply the bag. Fastest records remain independently recoverable.
        const reconciliationPending = unresolvedDays.size > 0;
        const persistAllowed = today < start ||
          (todayComplete && !reconciliationPending);
        if (changed && persistAllowed) {
          data.podium = tally;
          data.podThrough = nextThrough;
          data.podStart = start;
          data.podiumDays = snapshots;
          data.podiumBase = base;
          data.fast = fast;
          data.fastTop = fastTop;
          let writeFailed = false;
          try { await rest.writeData(data); } catch (e) { writeFailed = true; }
          // A successful read is enough to show the reconciled result.  A
          // write outage (including the public API's request limit) must not
          // make the podium disappear when there is no cached copy yet.
          // A concurrent submit may have PUT an older bag over ours — re-read
          // and put the missing pieces back.  Daily snapshots make the tally
          // replacement idempotent rather than additive.
          const back = writeFailed ? null : await rest.readData().catch(() => null);
          if (back) {
            const lostTally = back.podStart !== start ||
              JSON.stringify(back.podium || {}) !== JSON.stringify(tally) ||
              JSON.stringify(back.podiumDays || {}) !== JSON.stringify(snapshots) ||
              JSON.stringify(back.podiumBase || {}) !== JSON.stringify(base) ||
              (back.podThrough || null) !== nextThrough;
            const lostFast = JSON.stringify(back.fast || {}) !== JSON.stringify(fast) ||
              JSON.stringify(back.fastTop || {}) !== JSON.stringify(fastTop);
            if (lostTally || lostFast) {
              if (lostTally) {
                back.podium = tally;
                back.podThrough = nextThrough;
                back.podStart = start;
                back.podiumDays = snapshots;
                back.podiumBase = base;
              }
              if (lostFast) {
                const backFast = keepFast(back.fast);
                back.fastTop = mergeFastTop(back.fastTop, fastTop);
                back.fastTop = mergeFastTop(back.fastTop, backFast);
                back.fast = mergeFast(backFast, fast);
                syncFastBest(back.fast, back.fastTop);
              }
              await rest.writeData(back).catch(() => {});
            }
          }
        } else if (changed && fastChanged) {
          // Medal reconciliation is pending, but fastest records are
          // independent.  Merge them into a fresh bag without touching the
          // stored podium, so an offline local time can still be recovered.
          const back = await rest.readData().catch(() => null);
          if (back) {
            const backFast = keepFast(back.fast);
            back.fastTop = mergeFastTop(back.fastTop, fastTop);
            back.fastTop = mergeFastTop(back.fastTop, backFast);
            back.fast = mergeFast(backFast, fast);
            syncFastBest(back.fast, back.fastTop);
            await rest.writeData(back).catch(() => {});
          }
        }
        return {
          start, tally, live, fast, fastTop, liveDay: today, tallyIncludesLive,
          livePending, reconciliationPending,
        };
      }
    };
  })();

  const sanitizeName = (s) => (s || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);

  function localScores(day) { return store.get('local.' + day, []) || []; }

  function saveLocalScore(day, name, cs) {
    const list = localScores(day).filter((e) => e.name !== name);
    list.push({ name, cs });
    list.sort((a, b) => a.cs - b.cs);
    store.set('local.' + day, list.slice(0, 40));
  }

  // last entries shown, so a name change can re-render the same list
  // (the old lb-cache read was a key nothing ever wrote → always empty)
  let lbEntries = [];

  function renderLB(entries, note) {
    lbEntries = entries;
    const list = $('#lbList');
    list.innerHTML = '';
    const mine = store.get('name', '');
    entries.slice(0, 10).forEach((e, idx) => {
      const li = document.createElement('li');
      if (mine && e.name === mine) li.className = 'mine';
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = (idx + 1) + '.';
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = e.name;
      const tm = document.createElement('span');
      tm.className = 'tm';
      tm.textContent = fmtTime(e.cs * 10);
      li.append(rank, nm, tm);
      list.appendChild(li);
    });
    if (!entries.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No times yet today — be the first!';
      list.appendChild(li);
    }
    const mineBox = $('#lbMine');
    if (mineBox) {
      const day = (game.mode === 'daily' && game.date) ? game.date : todayStr();
      const myCs = yourScoreFor(day);
      if (myCs && entries.length) {
        const rank = entries.filter((e) => e.cs < myCs).length + 1;
        mineBox.textContent = 'Your time ' + fmtTime(myCs * 10) + ' — #' + rank
          + ' of ' + entries.length;
        mineBox.hidden = false;
      } else {
        mineBox.hidden = true;
      }
    }
    $('#lbStatus').textContent = note || '';
  }

  /** The best time for `day` known on this device: submitted first, else local. */
  function yourScoreFor(day) {
    const submitted = store.get('submitted.' + day);
    if (typeof submitted === 'number' && submitted > 0) return submitted;
    const name = store.get('name', '');
    if (!name) return null;
    const hit = localScores(day).find((e) => e.name === name);
    return hit ? hit.cs : null;
  }

  /** Cumulative 1st/2nd/3rd finishes and fastest times — under the board. */
  function renderPodium(pod, persist = true) {
    pod = cleanFastPod(pod);
    const box = $('#podiumBox');
    const list = $('#podiumList');
    const status = $('#podiumStatus');
    if (!box || !list || !status) return;
    if (!pod) {
      box.hidden = true;
      const fb0 = $('#fastBox');
      if (fb0) fb0.hidden = true;
      return;
    }
    if (persist) store.set('pod-cache', pod);   // last good render — read failures reuse it
    const counts = new Map();
    for (const name of Object.keys(pod.tally || {})) {
      const t = pod.tally[name];
      if (t && t[0] + t[1] + t[2] > 0) counts.set(name, t.slice());
    }
    // New podium results already include today in tally.  Older cached
    // results predate that flag and still carry today only in live.
    if (!pod.tallyIncludesLive) {
      (pod.live || []).forEach((e, i) => {
        const t = counts.get(e.name) || [0, 0, 0];
        t[i] += 1;
        counts.set(e.name, t);
      });
    }
    const rows = Array.from(counts.entries())
      .sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]
        || b[1][2] - a[1][2] || a[0].localeCompare(b[0]));
    list.innerHTML = '';
    status.textContent = 'Podium finishes since ' + prettyDate(pod.start);
    if (!rows.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No podium finishes yet — recording started ' + prettyDate(pod.start) + '.';
      list.appendChild(li);
    }
    rows.forEach(([name, t], idx) => {
      const li = document.createElement('li');
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = (idx + 1) + '.';
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = name;
      const tm = document.createElement('span');
      tm.className = 'tm';
      const parts = [];
      if (t[0]) parts.push('🥇×' + t[0]);
      if (t[1]) parts.push('🥈×' + t[1]);
      if (t[2]) parts.push('🥉×' + t[2]);
      tm.textContent = parts.join('   ');
      li.append(rank, nm, tm);
      list.appendChild(li);
    });
    box.hidden = false;

    // Four compact tables: rank · player · time · puzzle number.
    // Older pods only have fast; fastTop is merged with it for compatibility.
    const fastBox = $('#fastBox');
    const fastList = $('#fastList');
    const fastStatus = $('#fastStatus');
    if (fastBox && fastList && fastStatus) {
      const fastSizes = [6, 7, 8, 9];
      const bySize = new Map(fastSizes.map((n) => [n, []]));
      const sizeKeys = new Set([
        ...Object.keys(pod.fastTop || {}),
        ...Object.keys(pod.fast || {}),
      ]);
      for (const k of sizeKeys) {
        const n = parseInt(k, 10);
        if (!bySize.has(n)) continue;
        const records = bySize.get(n);
        for (const v of [
          ...fastRecords(pod.fastTop && pod.fastTop[k]),
          ...fastRecords(pod.fast && pod.fast[k]),
        ]) addFastRecord(records, v);
      }
      const hasFastRows = fastSizes.some((n) => bySize.get(n).length > 0);
      fastList.innerHTML = '';
      fastStatus.textContent = 'Top 3 times per grid size';
      if (!hasFastRows) {
        fastBox.hidden = true;
      } else {
        fastBox.hidden = false;
        for (const n of fastSizes) {
          const table = document.createElement('table');
          table.className = 'fast-table';
          table.dataset.size = String(n);
          const caption = document.createElement('caption');
          caption.textContent = n + '×' + n;
          table.appendChild(caption);

          const thead = document.createElement('thead');
          const headerRow = document.createElement('tr');
          for (const label of ['#', 'Player', 'Time', 'Puzzle']) {
            const th = document.createElement('th');
            th.scope = 'col';
            th.textContent = label;
            headerRow.appendChild(th);
          }
          thead.appendChild(headerRow);

          const tbody = document.createElement('tbody');
          const records = bySize.get(n);
          if (!records.length) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 4;
            td.className = 'empty';
            td.textContent = 'No times yet';
            tr.appendChild(td);
            tbody.appendChild(tr);
          } else {
            records.slice(0, FAST_TOP_LIMIT).forEach((v, idx) => {
              const tr = document.createElement('tr');
              const puzzleNo = dailyNo(v[2]);
              const values = [
                String(idx + 1),
                v[1],
                fmtTime(v[0] * 10),
                puzzleNo > 0 ? '#' + puzzleNo : '—',
              ];
              const classes = ['rank', 'player', 'time', 'puzzle'];
              values.forEach((value, column) => {
                const td = document.createElement('td');
                td.className = classes[column];
                if (column === 3 && puzzleNo > 0) {
                  const button = document.createElement('button');
                  button.type = 'button';
                  button.className = 'puzzle-link';
                  button.dataset.day = v[2];
                  button.textContent = value;
                  button.title = 'View daily puzzle #' + puzzleNo;
                  button.setAttribute('aria-label', 'View daily puzzle #' + puzzleNo);
                  button.addEventListener('click', () => { openDailyPuzzle(v[2]); });
                  td.appendChild(button);
                } else {
                  td.textContent = value;
                }
                tr.appendChild(td);
              });
              tbody.appendChild(tr);
            });
          }
          table.append(thead, tbody);
          fastList.appendChild(table);
        }
      }
    }
  }

  /** Return a pod copy with valid daily entries folded into both fast bags. */
  function foldFastEntries(pod, entries, day) {
    const out = cleanFastPod(pod);
    if (!Array.isArray(entries) || !entries.length || !(day >= FAST_SINCE)) return out;
    const n = sizeFor(day);
    if (!n) return out;
    const fast = Object.assign({}, out.fast || {});
    const fastTop = mergeFastTop(out.fastTop, fast);
    for (const e of entries) {
      if (!e || !e.name || !(e.cs > 0)) continue;
      addFastTopRecord(fastTop, n, [e.cs, e.name, day]);
    }
    syncFastBest(fast, fastTop);
    out.fast = fast;
    out.fastTop = fastTop;
    return out;
  }

  /** On a store read failure, show the last render instead of blanking.
      If this device has the latest daily entries, replace the cached live
      podium with them so an old initial ranking cannot survive a refresh.
      The same entries also fold into the fastest-per-size records. */
  function renderPodiumCached(entries, day, fallback) {
    const cached = store.get('pod-cache', null);
    const base = cached || fallback;
    if (!base) { renderPodium(null, false); return; }
    const pod = foldFastEntries(base, entries, day);
    if (!cached) { renderPodium(pod, false); return; }
    if (pod.livePending) { renderPodium(pod); return; }
    if (!Array.isArray(entries) || !entries.length || day !== todayStr() ||
        (cached.liveDay && cached.liveDay !== day)) {
      renderPodium(pod);
      return;
    }
    const current = lb.merge(entries).slice(0, 3);
    if (pod.tallyIncludesLive) {
      // This cache already contains its old live result in tally.  Remove
      // that contribution before adding the latest current-day result.
      const tally = {};
      for (const name of Object.keys(pod.tally || {})) {
        const t = pod.tally[name];
        if (t && t.length >= 3) tally[name] = [t[0] || 0, t[1] || 0, t[2] || 0];
      }
      (pod.live || []).forEach((e, i) => {
        if (!e || !e.name || i > 2 || !tally[e.name]) return;
        tally[e.name][i] = Math.max(0, tally[e.name][i] - 1);
      });
      current.forEach((e, i) => {
        const t = tally[e.name] || [0, 0, 0];
        t[i] += 1;
        tally[e.name] = t;
      });
      pod.tally = tally;
      pod.tallyIncludesLive = true;
    } else {
      // Legacy caches kept today's result only in live, not in tally.  The
      // old live array is therefore discarded, not counted a second time.
      pod.tallyIncludesLive = false;
    }
    pod.live = current;
    pod.liveDay = day;
    renderPodium(pod);
  }

  /** Never replace a good cached podium with an incomplete reconciliation. */
  function renderPodiumResult(pod, entries, day, fallback) {
    if (pod && pod.reconciliationPending) {
      renderPodiumCached(entries, day, fallback);
    } else {
      renderPodium(pod);
    }
  }

  async function refreshLB() {
    const day = (game.mode === 'daily' && game.date) ? game.date : todayStr();
    $('#lbDay').textContent = day === todayStr() ? '' : '(' + day + ')';
    if (!lb.enabled) {
      renderLB(localScores(day), 'Global leaderboard is switched off in config.js — showing scores from this device.');
      renderPodium(null);
      return;
    }
    // Keep the last good cumulative view visible while fresh data loads.
    const cachedPod = store.get('pod-cache', null);
    if (cachedPod) renderPodium(cachedPod);
    try {
      const remote = await lb.list(day);
      const local = localScores(day);
      // A past submit can be lost if a concurrent one clobbers the store.
      // This device's copy stands for its own times: push back anything the
      // stores have lost, so a name reappears on its owner's next visit.
      const missing = local.filter((e) => e && e.cs > 0 &&
        !remote.some((r) => r.name === e.name)).slice(0, 5);
      const pushed = [];
      for (const e of missing) {
        try { pushed.push(...await lb.submit(day, e.name, e.cs)); } catch (err) { /* stays local */ }
      }
      const entries = lb.merge(remote.concat(local));
      if (!store.get('submitted.' + day)) {
        const mine = entries.find((e) => e.name === store.get('name', ''));
        if (mine && remote.concat(pushed).some((e) => e.name === mine.name)) {
          store.set('submitted.' + day, mine.cs);
        }
      }
      const kept = entries.filter((e) => !remote.some((r) => r.name === e.name) &&
        !pushed.some((p) => p.name === e.name));
      renderLB(entries, entries.length
        ? 'Global leaderboard · ' + entries.length + ' result' + (entries.length === 1 ? '' : 's') + ' today'
          + (kept.length ? ' · ' + kept.length + ' on this device only' : '')
        : 'Global leaderboard is empty today.');
      let provisionalPod = null;
      try {
        const reconciled = await lb.podium(todayStr(), day, entries, (snapshot) => {
          // On a fresh device, show the persisted cumulative view while the
          // reconciliation and writes finish. Never overwrite a newer cache
          // with this provisional snapshot.
          if (!entries.length && !store.get('pod-cache', null)) {
            provisionalPod = snapshot;
            renderPodium(snapshot, false);
          }
        });
        renderPodiumResult(reconciled, entries, day, provisionalPod);
      } catch (err) { renderPodiumCached(entries, day, provisionalPod); }   // read failed — reconcile the cached live result
    } catch (err) {
      renderLB(localScores(day), 'Global leaderboard unreachable — showing scores saved on this device.');
      renderPodiumCached();
    }
  }

  async function submitScore() {
    const name = sanitizeName($('#nameInput').value || $('#nameInput2').value);
    if (!name) {
      setSubmitStatus('Please type a name first.');
      $('#nameInput').focus();
      return;
    }
    store.set('name', name);
    $('#nameInput').value = name;
    $('#nameInput2').value = name;
    const cs = Math.max(1, Math.round(game.elapsed / 10));
    saveLocalScore(game.date, name, cs);
    $('#submitBtn').disabled = true;
    setSubmitStatus('Sending…');
    try {
      const entries = await lb.submit(game.date, name, cs);
      game.submitted = true;
      store.set('submitted.' + game.date, cs);
      const rank = entries.findIndex((e) => e.name === name) + 1;
      renderLB(entries, 'Global leaderboard · ' + entries.length + ' result' + (entries.length === 1 ? '' : 's') + ' today');
      try {
        const reconciled = await lb.podium(todayStr(), game.date, entries);
        renderPodiumResult(reconciled, entries, game.date);
      } catch (err) { renderPodiumCached(entries, game.date); }
      $('#submitBox').hidden = true;
      setSubmitStatus(rank > 0 ? 'You are #' + rank + ' for ' + game.date + '. 🎉' : 'Time recorded. 🎉');
      updateWinStats();
    } catch (err) {
      setSubmitStatus('Could not reach the global leaderboard — your time is saved on this device.');
      const local = localScores(game.date);
      renderLB(local, 'Offline: showing scores saved on this device.');
      const cached = store.get('pod-cache', null);
      // A local score can still improve the device's fastest view. Do not
      // reconcile medals from an incomplete offline list.
      if (cached) renderPodium(foldFastEntries(cached, local, game.date));
      $('#submitBtn').disabled = false;
    }
  }

  /** After a daily solve: how the time compares with everyone else's. */
  async function updateWinStats() {
    const box = $('#winStats');
    if (!box) return;
    try {
      if (game.mode !== 'daily' || !game.isToday || !lb.enabled) {
        box.hidden = true;
        return;
      }
      const cs = Math.max(1, Math.round(game.elapsed / 10));
      const entries = await lb.list(game.date);
      const myName = store.get('name', '');
      const submitted = !!store.get('submitted.' + game.date);
      const others = entries.filter((e) =>
        !(submitted && myName && e.name === myName));
      if (!others.length) {
        box.hidden = true;          // nobody to compare against yet
        return;
      }
      const beaten = others.filter((e) => e.cs > cs).length;
      const ahead = others.filter((e) => e.cs < cs).length;
      const pct = Math.round((beaten / others.length) * 100);
      box.textContent = 'Faster than ' + pct + '% of players · global rank #'
        + (ahead + 1) + ' of ' + (others.length + 1) + ' today';
      box.hidden = false;
    } catch (e) {
      box.hidden = true;
    }
  }

  /* ------------------------------------------------------------------- tabs */
  function selectTab(name) {
    $$('.tab').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.tabpanel').forEach((p) => { p.hidden = p.id !== 'tab-' + name; });
    if (name === 'leaderboard') refreshLB();
    if (name === 'play') sizeBoard();
  }

  /* ------------------------------------------------------------------- boot */
  function showNotice(text, kind) {
    const n = $('#notice');
    n.textContent = text;
    n.className = 'notice ' + (kind || '');
    n.hidden = !text;
  }

  function setDayNav() {
    if (game.mode === 'practice') {
      $('#prevDay').disabled = false;   // ends step into the neighbouring size
      $('#nextDay').disabled = false;
      $('#todayBtn').hidden = true;
      return;
    }
    $('#todayBtn').hidden = false;
    const start = data.manifest.start;
    const last = addDays(start, data.manifest.days - 1);
    const today = todayStr();
    $('#prevDay').disabled = game.date <= start;
    $('#nextDay').disabled = game.date >= (dayNumber(today) < dayNumber(last) ? today : last);
    $('#todayBtn').disabled = game.date === today;
  }

  function applyClueChip() {
    const clueCount = game.givens ? game.givens.reduce((a, b) => a + b, 0) : 0;
    const chip = $('#clueLabel');
    chip.textContent = clueCount + (clueCount === 1 ? ' clue' : ' clues');
    chip.hidden = clueCount === 0;
  }

  async function startDay(dateStr) {
    const puzzle = await loadPuzzle(dateStr);
    beginGame(puzzle, { mode: 'daily', date: dateStr });
  }

  /** Open the daily puzzle belonging to a fastest-time record. */
  async function openDailyPuzzle(dateStr) {
    try {
      const puzzle = await loadPuzzle(dateStr);
      selectTab('play');
      showMenu(false);
      beginGame(puzzle, { mode: 'daily', date: dateStr });
    } catch (err) {
      selectTab('play');
      showMenu(true);
      showNotice('Could not load that daily puzzle.', 'error');
    }
  }

  /** Leave the current puzzle cleanly: bank the clock, then save. */
  function parkGame() {
    stopTimer();
    if (game.geo && (game.elapsed > 0 || game.solved || game.history.length)) save();
  }

  function beginGame(puzzle, opts) {
    parkGame();
    game.mode = opts.mode;
    game.puzzle = puzzle;
    game.date = opts.mode === 'daily' ? opts.date : '';
    game.pid = opts.mode === 'practice' ? opts.pid : '';
    game.n = puzzle.n;
    game.isToday = game.mode === 'daily' && game.date === todayStr();
    game.blocked = new Uint8Array(puzzle.n * puzzle.n);
    (puzzle.x || []).forEach(([r, c]) => { game.blocked[r * puzzle.n + c] = 1; });
    game.geo = E.buildSegments(puzzle.n, puzzle.rw, puzzle.bw, game.blocked);
    game.sel = -1;
    game.elapsed = 0;
    game.running = false;
    game.startTs = 0;
    game.solved = false;
    game.submitted = false;
    game.paused = false;
    game.values = new Int16Array(puzzle.n * puzzle.n);
    game.notes = new Int16Array(puzzle.n * puzzle.n);
    game.givens = new Uint8Array(puzzle.n * puzzle.n);
    (puzzle.g || []).forEach((entry) => {
      const [r, c, v] = entry;
      const i = r * puzzle.n + c;
      game.values[i] = v;
      game.givens[i] = 1;
    });
    game.history = [];

    if (game.mode === 'practice') {
      const idx = practiceIndex(game.pid);
      $('#dateLabel').textContent = 'Practice ' + puzzle.n + '×' + puzzle.n
        + ' #' + (idx + 1);
      $('#dateLabel').title = 'Practice puzzle ' + (idx + 1) + ' of '
        + practicePuzzles(puzzle.n).length;
      document.title = 'One Up — Practice ' + puzzle.n + '×' + puzzle.n
        + ' #' + (idx + 1);
    } else {
      const no = dailyNo(game.date);
      $('#dateLabel').innerHTML = '<b class="pno">#' + no + '</b> · '
        + prettyDate(game.date);
      $('#dateLabel').title = 'Daily puzzle #' + no
        + ' — click to go to today';
      document.title = 'One Up #' + no + ' — ' + prettyDate(game.date);
    }
    $('#sizeLabel').textContent = puzzle.n + '×' + puzzle.n;
    applyClueChip();
    $('#winPanel').hidden = true;
    $('#submitBox').hidden = true;
    setSubmitStatus('');
    $('#pauseOverlay').hidden = true;
    $('#pauseIcon').textContent = '❚❚';
    $('#board').classList.remove('hidden-grid');

    const restored = restore();
    if (restored) showPauseScreen();   // stopped clock → pause screen, grid hidden
    buildBoard();
    buildPads();
    // no pre-selection: a fresh board shows none, and the keyboard assumes
    // the top-left cell until the player picks one
    if (restored && game.solved) {
      const best = store.get('pb.' + game.pid);
      $('#winPanel').hidden = false;
      $('#winTime').textContent = fmtTime(game.elapsed);
      $('#nextBtn').hidden = game.mode !== 'practice';
      if (game.mode === 'practice') {
        $('#submitBox').hidden = true;
        setSubmitStatus(best
          ? 'Practice puzzle — your best for this one: ' + fmtTime(best) + '.'
          : 'Practice puzzle — solved in ' + fmtTime(game.elapsed) + '.');
      } else {
        game.submitted = !!store.get('submitted.' + game.date);
        if (!game.isToday) $('#submitBox').hidden = true;
        else if (game.submitted) {
          $('#submitBox').hidden = true;
          setSubmitStatus('Your time is on the leaderboard.');
        }
        updateWinStats();
      }
    }
    if (game.mode === 'daily' && !game.isToday) {
      showNotice('Practice puzzle from ' + game.date + ' — times are only recorded for today.', 'info');
    } else {
      showNotice('');
    }
    render();
    setDayNav();
    if (game.mode === 'daily') refreshLB();
  }

  /* -------------------------------------------------------------- main menu */
  function showMenu(show) {
    if (show === !$('#menuView').hidden) return;
    if (show) {
      parkGame();
      $('#menuView').hidden = false;
      $('#game').hidden = true;
      $('#notice').hidden = true;
      $('#prevDay').hidden = true;
      $('#nextDay').hidden = true;
      renderMenu();
    } else {
      $('#menuView').hidden = true;
      $('#game').hidden = false;
      $('#prevDay').hidden = false;
      $('#nextDay').hidden = false;
      showPauseScreen();
      sizeBoard();
      render();
    }
  }

  const prettyDate = (d) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const t = parseDate(d);
    return t.getDate() + ' ' + months[t.getMonth()] + ' ' + t.getFullYear();
  };

  const clueWord = (c) => c + (c === 1 ? ' clue' : ' clues');


  /** Best time saved on this device for one practice puzzle. */
  /** Best time for one practice puzzle, or null when it has not been solved. */
  const bestFor = (id) => {
    const v = store.get('pb.' + id);
    return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null;
  };

  function miniBoard(p) {
    const n = p.n;
    const wrap = document.createElement('span');
    wrap.className = 'thumb';
    wrap.style.setProperty('--n', n);
    const blk = new Set((p.x || []).map((rc) => rc[0] * n + rc[1]));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = document.createElement('i');
        if (blk.has(r * n + c)) cell.className = 'blk';
        else {
          if (c < n - 1 && ((p.rw[r] >> c) & 1)) cell.classList.add('wr');
          if (r < n - 1 && ((p.bw[r] >> c) & 1)) cell.classList.add('wb');
        }
        wrap.appendChild(cell);
      }
    }
    return wrap;
  }

  function renderMenu() {
    const t = todayStr();
    const saved = store.get('state.' + t);
    const puzzle = daily.today;

    let sub = '';
    let go = 'Play';
    let badge = '';
    if (puzzle) {
      sub = '#' + dailyNo(t) + ' · ' + puzzle.n + '×' + puzzle.n + ' · '
        + clueWord((puzzle.g || []).length) + ' · ' + prettyDate(t);
    }
    if (saved && saved.solved) {
      badge = 'solved';
      sub += ' — solved in ' + fmtTime(saved.el || 0);
      go = 'See grid';
    } else if (saved && saved.el > 0) {
      sub += ' — in progress, ' + fmtTime(saved.el);
      go = 'Continue';
    }
    $('#menuDailyBadge').textContent = badge;
    const noEl = $('#menuDailyNo');
    if (noEl) noEl.textContent = puzzle ? ' #' + dailyNo(t) : '';
    $('#menuDailySub').textContent = sub || prettyDate(t);
    $('#menuDailyGo').textContent = go;
    renderPractice();
  }

  function renderPractice() {
    const sizes = (practice.data && practice.data.sizes) || [];
    const pills = $('#menuSizes');
    pills.innerHTML = '';
    sizes.forEach((s) => {
      const b = document.createElement('button');
      b.className = 'sizepill';
      b.dataset.n = s.n;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', s.n === menuSize ? 'true' : 'false');
      b.textContent = s.n + '×' + s.n;
      b.addEventListener('click', () => {
        menuSize = s.n;
        store.set('menuSize', menuSize);
        renderPractice();
      });
      pills.appendChild(b);
    });

    const list = $('#menuList');
    list.innerHTML = '';
    const size = sizes.find((s) => s.n === menuSize) || sizes[0];
    if (!size) {
      const p = document.createElement('p');
      p.className = 'misub';
      p.textContent = 'Practice puzzles could not be loaded.';
      list.appendChild(p);
      return;
    }
    size.puzzles.forEach((pz, idx) => {
      const row = document.createElement('button');
      row.className = 'prow';
      row.dataset.pid = pz.id;
      row.appendChild(miniBoard(pz));
      const info = document.createElement('span');
      info.className = 'pinfo';
      const name = document.createElement('span');
      name.className = 'pname';
      name.textContent = pz.n + '×' + pz.n + ' #' + (idx + 1);
      info.append(name);
      const best = bestFor(pz.id);
      const run = store.get('state.practice.' + pz.id);
      const started = best === null && run && run.el > 0;
      const pb = document.createElement('span');
      pb.className = 'pbest ' + (best === null ? (started ? 'started' : 'fresh') : 'done');
      pb.textContent = best !== null ? fmtTime(best) : (started ? 'Continue' : 'Play');
      row.append(info, pb);
      row.addEventListener('click', () => { playPractice(pz.id); });
      list.appendChild(row);
    });
  }

  async function playPractice(pid) {
    try {
      await loadPractice();                    // fetch while the menu is still up
      const puzzle = practice.ids.get(pid);
      if (!puzzle) throw new Error('missing practice puzzle ' + pid);
      showMenu(false);                         // hide + start in one synchronous step
      beginGame(puzzle, { mode: 'practice', pid: pid });
    } catch (err) {
      showMenu(true);
      showNotice('Could not load that practice puzzle.', 'error');
    }
  }

  async function playDaily() {
    try {
      const puzzle = await loadPuzzle(todayStr());   // fetch while the menu is still up
      showMenu(false);                              // hide + start in one synchronous step
      beginGame(puzzle, { mode: 'daily', date: todayStr() });
    } catch (err) {
      showMenu(true);
      showNotice('Could not load today\'s puzzle.', 'error');
    }
  }
  async function boot() {
    // ?reset=1 — wipe this device's saved puzzles, times and scores;
    // ?reset=day — wipe only the daily puzzle's state (practice bests stay).
    // ?reset=day&player=Name&day=YYYY-MM-DD — reset one player's saved board
    // and local score for that day, leaving other players' local scores intact.
    const resetParams = new URLSearchParams(location.search);
    const resetQ = resetParams.get('reset');
    const resetPlayer = (resetParams.get('player') || '').trim();
    if (resetQ === '1' || resetQ === 'day') {
      try {
        const resetDay = resetParams.get('day') || todayStr();
        Object.keys(localStorage).forEach((k) => {
          if (k.indexOf('oneup.') !== 0) return;
          if (resetQ === '1') { localStorage.removeItem(k); return; }
          if (!resetPlayer) {
            const dailyKey = k.indexOf('oneup.state.20') === 0
              || k.indexOf('oneup.submitted.20') === 0
              || k.indexOf('oneup.local.20') === 0;
            if (dailyKey) localStorage.removeItem(k);
            return;
          }
          if (k === 'oneup.state.' + resetDay || k === 'oneup.submitted.' + resetDay) {
            localStorage.removeItem(k);
          } else if (k === 'oneup.local.' + resetDay) {
            const saved = store.get('local.' + resetDay, []);
            if (!Array.isArray(saved)) return;
            const kept = saved.filter((e) => !e || e.name !== resetPlayer);
            if (kept.length) store.set('local.' + resetDay, kept);
            else localStorage.removeItem(k);
          }
        });
      } catch (e) { /* ignore */ }
      history.replaceState(null, '', location.pathname + location.hash);
    }
    // Drop old per-size records from this device immediately; keep the daily
    // scores and medal cache intact.  The date filter also covers older clients.
    const cachedForReset = store.get('pod-cache', null);
    if (cachedForReset) store.set('pod-cache', cleanFastPod(cachedForReset));
    try {
      await loadManifest();
    } catch (err) {
      showNotice('Could not load the puzzle list (puzzles/manifest.json). If you opened this file from disk, use the GitHub Pages site or run a local web server.', 'error');
      return;
    }
    const start = data.manifest.start;
    const last = addDays(start, data.manifest.days - 1);
    let day = todayStr();
    if (dayNumber(day) < dayNumber(start)) day = start;
    if (dayNumber(day) > dayNumber(last)) day = last;
    try {
      daily.today = await loadPuzzle(day);
      await startDay(day);
    } catch (err) {
      showNotice('Could not load the puzzle for ' + day + '.', 'error');
      return;
    }
    menuSize = store.get('menuSize', 6) || 6;
    await loadPractice().catch(() => { /* the menu explains itself */ });

    $$('.tab').forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));
    $('#soundIcon').textContent = audio.enabled ? '🔊' : '🔇';
    $('#soundBtn').addEventListener('click', () => {
      const on = audio.toggle();
      $('#soundIcon').textContent = on ? '🔊' : '🔇';
    });
    $('#pauseBtn').addEventListener('click', togglePause);
    $('#resumeBtn').addEventListener('click', () => setPaused(false));
    $('#clearBtn').addEventListener('click', () => { clearCell(); });
    $('#undoBtn').addEventListener('click', undo);
    $('#restartBtn').addEventListener('click', restartPuzzle);
    // no menu button any more — the title opens the menu
    $('#menuBtn').addEventListener('click', () => { selectTab('play'); showMenu(true); });
    $('#dateLabel').addEventListener('click', () => { selectTab('play'); showMenu(true); });
    const step = (by) => {
      if (game.mode === 'practice') {
        const id = nextPracticeId(by);
        if (id) playPractice(id);
        return;
      }
      startDay(addDays(game.date, by)).catch(() => {});
    };
    $('#prevDay').addEventListener('click', () => step(-1));
    $('#nextDay').addEventListener('click', () => step(1));
    $('#todayBtn').addEventListener('click', () => startDay(todayStr()).catch(() => {}));

    // --- keyboard: digits place, shift+digits hint, arrows move, P pauses.
    //     Deliberately silent in the UI — the About tab explains the keys.
    document.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (!$('#menuView').hidden) return;                 // game not on screen
      if (!$('#winPanel').hidden || !$('#pauseOverlay').hidden) return;
      if (!game.geo || game.solved || game.paused) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || '');
      if (digit) {
        const v = +digit[1];
        if (v > game.n) return;
        if (e.shiftKey) toggleNote(v); else place(v);
        e.preventDefault();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        togglePause();
        e.preventDefault();
        return;
      }
      if (e.key === 'u' || e.key === 'U') {
        undo();
        e.preventDefault();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        restartPuzzle();
        e.preventDefault();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        clearCell();
        e.preventDefault();
        return;
      }
      if (e.key && e.key.indexOf('Arrow') === 0) {
        if (game.sel < 0) game.sel = 0;
        const n = game.n;
        let i = game.sel;
        if (e.key === 'ArrowLeft' && i % n > 0) i--;
        else if (e.key === 'ArrowRight' && i % n < n - 1) i++;
        else if (e.key === 'ArrowUp' && i >= n) i -= n;
        else if (e.key === 'ArrowDown' && i < n * (n - 1)) i += n;
        game.sel = i;
        render();
        e.preventDefault();
      }
    });

    // --- main menu
    $('#menuDaily').addEventListener('click', playDaily);
    $('#menuBack').addEventListener('click', () => showMenu(false));
    $('#nextBtn').addEventListener('click', () => {
      const id = nextPracticeId(1);
      if (id) playPractice(id);
    });
    $('#lbRefresh').addEventListener('click', refreshLB);
    $('#submitBtn').addEventListener('click', submitScore);
    $('#shareBtn').addEventListener('click', shareTime);

    const stored = store.get('name', '');
    if (stored) { $('#nameInput').value = stored; $('#nameInput2').value = stored; }
    ['#nameInput', '#nameInput2'].forEach((sel) => {
      const el = $(sel);
      el.addEventListener('change', () => {
        const n = sanitizeName(el.value);
        el.value = n;
        if (n) {
          store.set('name', n);
          $('#nameInput').value = n;
          $('#nameInput2').value = n;
          renderLB(lbEntries, $('#lbStatus').textContent);
        }
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); if (sel === '#nameInput') submitScore(); else el.blur(); }
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.running && !game.solved && !game.paused) setPaused(true);
    });

    showMenu(true);
    setInterval(updateTimer, 120);
    window.addEventListener('resize', sizeBoard);
    window.addEventListener('orientationchange', () => setTimeout(sizeBoard, 150));
    if (window.visualViewport) {
      // resize only — a plain scroll must never re-size the board
      window.visualViewport.addEventListener('resize', sizeBoard);
    }
    if (window.ResizeObserver) {
      new window.ResizeObserver(sizeBoard).observe($('#boardWrap'));
    }
    setTimeout(sizeBoard, 60);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
