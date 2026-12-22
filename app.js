/* One Up — daily puzzle app. */
(function () {
  'use strict';

  const E = window.OneUpEngine;
  const CFG = window.ONEUP_CONFIG || {};
  const DAY_MS = 86400000;
  const $ = (sel, root) => (root || document).querySelector(sel);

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
  const todayStr = () => iso(new Date());
  const parseDate = (s) => { const a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
  const addDays = (s, d) => { const t = parseDate(s); t.setDate(t.getDate() + d); return iso(t); };
  const dayNumber = (s) => Math.round(Date.UTC(parseDate(s).getFullYear(), parseDate(s).getMonth(), parseDate(s).getDate()) / DAY_MS);

  /* ------------------------------------------------------------------- data */
  const data = { manifest: null, months: new Map(), puzzle: null };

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

  /* ------------------------------------------------------------------- game */
  const game = {
    date: '', puzzle: null, n: 0, geo: null, cells: [],
    values: null, notes: null, givens: null,
    sel: -1, noteMode: false,
    start: 0, end: 0, solved: false, isToday: false, submitted: false
  };

  const stateKey = () => 'state.' + game.date;

  function save() {
    store.set(stateKey(), {
      v: Array.from(game.values), nt: Array.from(game.notes),
      st: game.start, en: game.end
    });
  }

  function restore() {
    const s = store.get(stateKey());
    if (!s || !Array.isArray(s.v) || s.v.length !== game.n * game.n) return false;
    game.values = Int16Array.from(s.v);
    game.notes = Int16Array.from(s.nt || new Array(game.n * game.n).fill(0));
    game.start = s.st || 0;
    game.end = s.en || 0;
    game.solved = !!game.end;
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

        const val = document.createElement('div');
        val.className = 'val';
        cell.appendChild(val);

        const notes = document.createElement('div');
        notes.className = 'notes';
        for (let v = 1; v <= n; v++) {
          const s = document.createElement('span');
          s.textContent = '';
          notes.appendChild(s);
        }
        cell.appendChild(notes);

        cell.addEventListener('pointerdown', (ev) => { ev.preventDefault(); select(i); });
        board.appendChild(cell);
        game.cells.push(cell);
      }
    }
  }

  function buildPads() {
    const n = game.n;
    ['#placeKeys', '#noteKeys'].forEach((sel) => {
      const host = $(sel);
      host.innerHTML = '';
      for (let v = 1; v <= n; v++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'key' + (sel === '#noteKeys' ? ' notekey' : '');
        b.textContent = String(v);
        b.dataset.v = v;
        b.addEventListener('click', () => {
          if (sel === '#placeKeys') place(v); else toggleNote(v);
        });
        host.appendChild(b);
      }
    });
  }

  function sizeBoard() {
    const board = $('#board');
    if (!board || !game.n) return;
    const w = board.clientWidth || board.getBoundingClientRect().width || 320;
    board.style.setProperty('--cellpx', (w / game.n) + 'px');
  }

  function select(i) {
    game.sel = i;
    render();
  }

  /* ---------------------------------------------------------------- actions */
  function touch() { if (!game.start) { game.start = Date.now(); } }

  function editable(i) {
    return !game.solved && i >= 0 && !(game.givens && game.givens[i]);
  }

  function place(v) {
    const i = game.sel;
    if (!editable(i)) return;
    touch();
    if (game.values[i] === v) game.values[i] = 0;
    else { game.values[i] = v; game.notes[i] = 0; }
    afterMove();
  }

  function toggleNote(v) {
    const i = game.sel;
    if (!editable(i) || game.values[i]) return;
    if (v > E.maxValue(game.geo, i)) return;
    touch();
    game.notes[i] ^= (1 << v);
    afterMove();
  }

  function clearCell() {
    const i = game.sel;
    if (!editable(i)) return;
    if (!game.values[i] && !game.notes[i]) return;
    touch();
    game.values[i] = 0;
    game.notes[i] = 0;
    afterMove();
  }

  function clearNotes() {
    if (!editable(game.sel)) return;
    const i = game.sel;
    if (!game.notes[i]) return;
    touch();
    game.notes[i] = 0;
    afterMove();
  }

  function afterMove() {
    save();
    render();
    if (E.isSolved(game.geo, game.values)) win();
  }

  function moveSelection(key) {
    const n = game.n;
    let i = game.sel < 0 ? 0 : game.sel;
    let r = Math.floor(i / n), c = i % n;
    if (key === 'ArrowLeft') c = Math.max(0, c - 1);
    if (key === 'ArrowRight') c = Math.min(n - 1, c + 1);
    if (key === 'ArrowUp') r = Math.max(0, r - 1);
    if (key === 'ArrowDown') r = Math.min(n - 1, r + 1);
    select(r * n + c);
  }

  /* ----------------------------------------------------------------- render */
  function render() {
    const n = game.n;
    const bad = E.conflicts(game.geo, game.values);
    const selVal = game.sel >= 0 ? game.values[game.sel] : 0;
    for (let i = 0; i < n * n; i++) {
      const cell = game.cells[i];
      const v = game.values[i];
      cell.classList.toggle('sel', i === game.sel);
      cell.classList.toggle('given', !!(game.givens && game.givens[i]));
      cell.classList.toggle('bad', bad.has(i));
      cell.classList.toggle('same', !!selVal && v === selVal && i !== game.sel);
      cell.classList.toggle('filled', !!v);
      cell.firstChild.textContent = v ? String(v) : '';
      const notesEl = cell.lastChild;
      if (v) {
        notesEl.style.display = 'none';
      } else {
        notesEl.style.display = '';
        for (let k = 1; k <= n; k++) {
          notesEl.children[k - 1].textContent = ((game.notes[i] >> k) & 1) ? String(k) : '';
        }
      }
    }
    renderPads();
    updateTimer();
    updateModeBtn();
  }

  function renderPads() {
    const n = game.n;
    const sel = game.sel;
    const allowed = sel >= 0 ? new Set(E.allowedValues(game.geo, game.values, sel)) : new Set();
    const current = sel >= 0 ? game.values[sel] : 0;
    const maxv = sel >= 0 ? E.maxValue(game.geo, sel) : 0;
    const locked = !editable(sel);

    [$('#placeKeys'), $('#noteKeys')].forEach((host, which) => {
      for (let v = 1; v <= n; v++) {
        const b = host.children[v - 1];
        let off = locked || sel < 0;
        if (!off && which === 0) off = !(allowed.has(v) || v === current);
        if (!off && which === 1) off = v > maxv || !!current;
        b.disabled = off;
        b.classList.toggle('active', which === 0 && v === current);
      }
    });
  }

  function updateModeBtn() {
    $('#modeBtn').textContent = 'Typing: ' + (game.noteMode ? 'notes' : 'place');
    $('#modeBtn').classList.toggle('noteson', game.noteMode);
  }

  const fmtTime = (ms) => {
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000);
    const s = Math.floor((t % 60000) / 1000);
    const d = Math.floor((t % 1000) / 100);
    return m + ':' + pad2(s) + '.' + d;
  };

  function updateTimer() {
    const ms = game.start ? (game.end || Date.now()) - game.start : 0;
    $('#timer').textContent = fmtTime(ms);
    $('#timerState').textContent = game.solved ? 'done' : (game.start ? '' : 'starts on first move');
  }

  /* -------------------------------------------------------------------- win */
  function win() {
    game.end = Date.now();
    game.solved = true;
    save();
    render();
    const panel = $('#winPanel');
    panel.hidden = false;
    $('#winTime').textContent = fmtTime(game.end - game.start);
    $('#submitBox').hidden = !game.isToday;
    if (!game.isToday) {
      setSubmitStatus('Practice puzzle — times are only recorded for today\'s puzzle.');
    } else if (game.submitted || store.get('submitted.' + game.date)) {
      game.submitted = true;
      $('#submitBox').hidden = true;
      setSubmitStatus('Your time is on the leaderboard.');
    } else {
      const stored = store.get('name', '');
      if (stored) $('#nameInput').value = stored;
      setSubmitStatus('');
      if (stored) submitScore();
    }
    if (panel.scrollIntoView) {
      try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }
    }
  }

  function setSubmitStatus(text) { $('#submitStatus').textContent = text || ''; }

  /* -------------------------------------------------------------- leaderboard
   * Tiny shared store: a free key/value service with ~250 characters per value.
   * One day's scores are spread over a few keys ("shards").  Everything is
   * best effort: if the network fails the game keeps working and shows the
   * scores stored on this device.
   */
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

    /* ---- helpers ------------------------------------------------------- */
    function merge(entries) {
      const best = new Map();
      for (const e of entries) {
        if (!e || !e.name || !(e.cs > 0)) continue;
        const prev = best.get(e.name);
        if (!prev || e.cs < prev.cs) best.set(e.name, { cs: e.cs, name: e.name });
      }
      return Array.from(best.values()).sort((a, b) => a.cs - b.cs).slice(0, MAXDAY);
    }

    async function retry(fn, tries) {
      let err;
      for (let i = 0; i < (tries || 3); i++) {
        try { return await fn(); } catch (e) {
          err = e;
          await new Promise((r) => setTimeout(r, 200 * (i + 1)));
        }
      }
      throw err;
    }

    /* ---- provider 1: sharded key/value keys (compact, 250 char values) -- */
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
      async read(day) {
        const raw = await Promise.all(Array.from({ length: SHARDS }, (_, k) =>
          retry(async () => {
            const r = await fetch(KV_BASE + '/GetValue/' + KV_APP + '/' + kv.keyName(day, k),
              { cache: 'no-store' });
            if (!r.ok) throw new Error('kv read ' + r.status);
            const txt = await r.text();
            try { return JSON.parse(txt) || ''; } catch (e) { return ''; }
          }, 2).catch(() => null)
        ));
        if (raw.every((x) => x === null)) throw new Error('kv unavailable');
        let entries = [];
        for (const s of raw) if (s) entries = entries.concat(kv.parse(s));
        return entries;
      },
      async write(day, entries) {
        const packed = kv.pack(entries);
        const current = await Promise.all(packed.map((_, k) =>
          retry(async () => {
            const r = await fetch(KV_BASE + '/GetValue/' + KV_APP + '/' + kv.keyName(day, k),
              { cache: 'no-store' });
            if (!r.ok) throw new Error('kv read ' + r.status);
            const txt = await r.text();
            try { return JSON.parse(txt) || ''; } catch (e) { return ''; }
          }, 2).catch(() => '')
        ));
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

    /* ---- provider 2: one shared JSON object (per day lists, last 10 days) */
    const rest = {
      async readObject() {
        return retry(async () => {
          const r = await fetch(REST_BASE + '/' + REST_ID, { cache: 'no-store' });
          if (!r.ok) throw new Error('rest read ' + r.status);
          const j = await r.json();
          const days = (j && j.data && j.data.days) || {};
          return days;
        }, 3);
      },
      async read(day) {
        const days = await rest.readObject();
        const list = days[day] || [];
        return list.filter((e) => e && e.name && e.cs > 0);
      },
      async write(day, entries) {
        const days = await rest.readObject().catch(() => ({}));
        days[day] = entries;
        const keys = Object.keys(days).sort();
        while (keys.length > KEEP_DAYS) delete days[keys.shift()];
        await retry(async () => {
          const r = await fetch(REST_BASE + '/' + REST_ID, {
            method: 'PUT',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'oneup-leaderboard', data: { days: days } })
          });
          if (!r.ok) throw new Error('rest write ' + r.status);
        }, 3);
      }
    };

    const providers = [];
    if (REST_ID) providers.push(rest);
    if (KV_APP) providers.push(kv);

    return {
      enabled,
      async list(day) {
        if (!enabled) throw new Error('disabled');
        const results = await Promise.all(
          providers.map((p) => p.read(day).catch(() => null))
        );
        if (results.every((r) => r === null)) throw new Error('leaderboard unavailable');
        let all = [];
        for (const r of results) if (r) all = all.concat(r);
        return merge(all);
      },
      async submit(day, name, cs) {
        if (!enabled) throw new Error('disabled');
        const reads = await Promise.all(
          providers.map((p) => p.read(day).catch(() => null))
        );
        let all = [{ cs, name }];
        for (const r of reads) if (r) all = all.concat(r);
        const merged = merge(all);
        const ok = await Promise.all(providers.map((p) =>
          p.write(day, merged).then(() => true).catch(() => false)
        ));
        if (!ok.some(Boolean)) throw new Error('no store accepted the score');
        return merged;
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

  let lbEntries = [];

  function renderLB(entries, note) {
    const list = $('#lbList');
    list.innerHTML = '';
    const mine = store.get('name', '');
    entries.slice(0, 20).forEach((e, idx) => {
      const li = document.createElement('li');
      const isMine = mine && e.name === mine;
      if (isMine) li.className = 'mine';
      const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = (idx + 1) + '.';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name;
      const tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = fmtTime(e.cs * 10);
      li.append(rank, nm, tm);
      list.appendChild(li);
    });
    if (!entries.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No times yet today — be the first!';
      list.appendChild(li);
    }
    $('#lbStatus').textContent = note || '';
  }

  async function refreshLB() {
    const day = game.date;
    $('#lbDay').textContent = game.isToday ? '' : '(' + day + ')';
    if (!lb.enabled) {
      renderLB(localScores(day), 'Global leaderboard is switched off in config.js — showing scores from this device.');
      return;
    }
    try {
      const entries = await lb.list(day);
      lbEntries = entries;
      renderLB(entries, entries.length ? 'Global leaderboard · ' + entries.length + ' result' + (entries.length === 1 ? '' : 's') + ' today' : 'Global leaderboard is empty today.');
    } catch (err) {
      renderLB(localScores(day), 'Global leaderboard unreachable — showing scores saved on this device.');
    }
  }

  async function submitScore() {
    const name = sanitizeName($('#nameInput').value);
    if (!name) { setSubmitStatus('Please type a name first.'); $('#nameInput').focus(); return; }
    store.set('name', name);
    const cs = Math.max(1, Math.round((game.end - game.start) / 10));
    saveLocalScore(game.date, name, cs);
    $('#submitBtn').disabled = true;
    setSubmitStatus('Sending…');
    try {
      const entries = await lb.submit(game.date, name, cs);
      game.submitted = true;
      store.set('submitted.' + game.date, cs);
      const rank = entries.findIndex((e) => e.name === name) + 1;
      renderLB(entries, 'Global leaderboard · ' + entries.length + ' result' + (entries.length === 1 ? '' : 's') + ' today');
      $('#winPanel').querySelector('#submitBox').hidden = true;
      setSubmitStatus(rank > 0 ? 'You are #' + rank + ' for ' + game.date + '. 🎉' : 'Time recorded. 🎉');
    } catch (err) {
      setSubmitStatus('Could not reach the global leaderboard — your time is saved on this device.');
      renderLB(localScores(game.date), 'Offline: showing scores saved on this device.');
      $('#submitBtn').disabled = false;
    }
  }

  /* ------------------------------------------------------------------- boot */
  function showNotice(text, kind) {
    const n = $('#notice');
    n.textContent = text;
    n.className = 'notice ' + (kind || '');
    n.hidden = !text;
  }

  function setDayNav() {
    const start = data.manifest.start;
    const last = addDays(start, data.manifest.days - 1);
    const today = todayStr();
    $('#prevDay').disabled = game.date <= start;
    $('#nextDay').disabled = game.date >= (dayNumber(today) < dayNumber(last) ? today : last);
    $('#todayBtn').disabled = game.date === today;
  }

  async function startDay(dateStr) {
    const puzzle = await loadPuzzle(dateStr);
    game.puzzle = puzzle;
    game.date = dateStr;
    game.n = puzzle.n;
    game.isToday = dateStr === todayStr();
    game.geo = E.buildSegments(puzzle.n, puzzle.rw, puzzle.bw);
    game.givens = null;
    game.sel = -1;
    game.start = 0; game.end = 0; game.solved = false; game.submitted = false;
    game.values = new Int16Array(puzzle.n * puzzle.n);
    game.notes = new Int16Array(puzzle.n * puzzle.n);

    $('#dateLabel').textContent = dateStr;
    $('#sizeLabel').textContent = puzzle.n + '×' + puzzle.n;
    $('#winPanel').hidden = true;
    $('#submitBox').hidden = true;
    setSubmitStatus('');

    const restored = restore();
    buildBoard();
    buildPads();
    sizeBoard();
    if (restored && game.solved) {
      game.submitted = !!store.get('submitted.' + dateStr);
      $('#winPanel').hidden = false;
      $('#winTime').textContent = fmtTime(game.end - game.start);
      if (!game.isToday) $('#submitBox').hidden = true;
      else if (game.submitted) {
        $('#submitBox').hidden = true;
        setSubmitStatus('Your time is on the leaderboard.');
      }
    }
    if (!game.isToday) {
      showNotice('Practice puzzle from ' + dateStr + ' — times are only recorded for today.', 'info');
    } else {
      showNotice('', 'info');
    }
    render();
    setDayNav();
    refreshLB();
  }

  async function boot() {
    try {
      await loadManifest();
    } catch (err) {
      showNotice('Could not load the puzzle list (puzzles/manifest.json). If you opened this file directly from disk, run a local web server or use the GitHub Pages site.', 'error');
      return;
    }
    const start = data.manifest.start;
    const last = addDays(start, data.manifest.days - 1);
    let day = todayStr();
    if (dayNumber(day) < dayNumber(start)) day = start;
    if (dayNumber(day) > dayNumber(last)) day = last;
    try {
      await startDay(day);
    } catch (err) {
      showNotice('Could not load the puzzle for ' + day + '.', 'error');
      return;
    }

    $('#placeKeys').addEventListener('click', () => {});
    $('#clearCellBtn').addEventListener('click', clearCell);
    $('#clearNotesBtn').addEventListener('click', clearNotes);
    $('#modeBtn').addEventListener('click', () => { game.noteMode = !game.noteMode; render(); });
    $('#restartBtn').addEventListener('click', () => {
      if (!confirm('Restart this puzzle? Your current progress and time will be lost.')) return;
      store.del(stateKey());
      store.del('submitted.' + game.date);
      game.start = 0; game.end = 0; game.solved = false; game.submitted = false;
      game.values = new Int16Array(game.n * game.n);
      game.notes = new Int16Array(game.n * game.n);
      game.sel = -1;
      $('#winPanel').hidden = true;
      setSubmitStatus('');
      render();
    });
    $('#prevDay').addEventListener('click', () => startDay(addDays(game.date, -1)).catch(() => {}));
    $('#nextDay').addEventListener('click', () => startDay(addDays(game.date, 1)).catch(() => {}));
    $('#todayBtn').addEventListener('click', () => startDay(todayStr()).catch(() => {}));
    $('#lbRefresh').addEventListener('click', refreshLB);
    $('#submitBtn').addEventListener('click', submitScore);
    $('#nameInput').addEventListener('change', () => {
      const n = sanitizeName($('#nameInput').value);
      $('#nameInput').value = n;
      if (n) store.set('name', n);
    });
    $('#nameInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitScore(); }
    });
    $('#helpBtn').addEventListener('click', () => {
      const el = $('#howto');
      el.classList.toggle('flash');
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#repoLink').href = CFG.repo || 'https://github.com/dimkadimon/OneUp';

    window.addEventListener('keydown', (e) => {
      if (e.target && /^(input|textarea)$/i.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        const v = Number(e.key);
        if (v <= game.n) {
          e.preventDefault();
          if (e.shiftKey || game.noteMode) toggleNote(v); else place(v);
        }
        return;
      }
      if (e.key === '0' || e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); clearCell(); return; }
      if (e.key.indexOf('Arrow') === 0) { e.preventDefault(); moveSelection(e.key); return; }
      if (e.key === 'n' || e.key === 'N') { game.noteMode = !game.noteMode; render(); }
    });

    setInterval(updateTimer, 120);
    window.addEventListener('resize', sizeBoard);
    window.addEventListener('orientationchange', () => setTimeout(sizeBoard, 120));
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
