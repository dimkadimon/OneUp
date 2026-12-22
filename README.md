# One Up — daily puzzle

A browser game based on **One Up**, the puzzle by **Rodolfo Kurchan**
([oneuppuzzle.com](https://www.oneuppuzzle.com/)), with three additions that make
it nicer to play on a screen:

* **two number rows** — one *places* a number in the selected cell, the other
  adds small **pencil notes (hints)**. No mode switching, no leaving the row you
  are already using;
* **clue numbers** — every puzzle starts with a few numbers already on the grid,
  so walls and givens work together;
* a **global leaderboard**, a **pause** that hides the grid, and sounds.

* Play: **https://dimkadimon.github.io/OneUp/** — no login, no install.
* One puzzle per day, always with **exactly one solution**.
* Grid size cycles **6, 7, 7, 8, 8, 8, 9** and repeats.
* Finish it, type your name, and your time appears on the **global leaderboard**.

## The rules

The grid is cut by walls into *segments* — maximal horizontal or vertical runs
of cells.

> A segment of length **N** must contain every number **1…N**, each exactly once.

So a one-cell segment is a 1, a two-cell segment holds 1 and 2 in some order, a
run of five holds 1–5, and so on. A number may appear twice in the same row or
column as long as the two copies are in **different segments** — the walls are
the only thing that matters.

Because a cell's value can never exceed either of its segment lengths, a value
that is too large for its segment can never be right — but every value **1…N**
is offered in both rows anyway, so you can always write down a guess and let the
red highlight tell you it is wrong.

## Playing

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Select a cell | tap it | arrow keys |
| Place a number | tap it in the **Place** row | `1`…`9` |
| Toggle a pencil note | tap it in the **Hints** row | `Shift`+`1`…`9` (or `N` to switch what plain digits do) |
| Clear the cell | *Clear cell* | `Backspace` / `0` |
| Pause (hides the grid, stops the clock) | ❚❚ in the header | `P` |

The timer starts with your first move and stops when the grid is finished.
Repeating a number inside a segment (or a value too big for its segment) is
highlighted in red immediately, with a short buzz if sound is on. Clue numbers
are shown in amber and cannot be changed. Switching tabs or hiding the browser
pauses the puzzle automatically, so leaving the page never costs you time.

### The three tabs

* **Play** — the board, the two number rows and the win panel.
* **Leaderboard** — today's fastest solvers (and the name saved on your device).
* **About** — the rules, the credit for the original game and the keyboard help.

## Sounds

Small Web Audio tones, generated in the browser — nothing to download. Placing a
number gives a short note whose pitch follows the value (so 1 is low and N is
high), notes are quieter, an illegal placement buzzes, and finishing plays a
little arpeggio. The speaker button in the header mutes everything; the choice is
remembered on the device.

## Leaderboard

Times live in **two** free, signup-free JSON stores at once:

* `appKey` — a public key on [keyvalue.immanuel.co](https://keyvalue.immanuel.co),
  where a day's scores are spread over a handful of compact keys;
* `restId` — one shared document on
  [api.restful-api.dev](https://restful-api.dev), holding the last ten days.

Every finished time is written to both, and the panel shows the **union** of
the two (deduplicated by name, best time kept), so a service having a bad day
never hides or loses a score. Nothing is required from players — no account, no
email, they just type a name. If both stores are unreachable the game says so
and keeps the score on the device.

Both ids are in [`config.js`](config.js). Set either to `""` to drop that store;
set both to `""` for a device-local leaderboard only. To use your own stores:

```bash
# a fresh key for the sharded store
curl https://keyvalue.immanuel.co/api/KeyVal/GetAppKey
# a fresh shared document
curl -X POST https://api.restful-api.dev/objects \
     -H 'Content-Type: application/json' -d '{"name":"oneup","data":{"days":{}}}'
```

then paste the key and the returned `id` into `config.js`. Any CORS-enabled JSON
store can be added to the `lb` provider list in `app.js` in a few lines.

Caveats, in the spirit of a hobby leaderboard: writes are read-merge-write, so
two people finishing in the same instant can occasionally lose one entry (the
second store usually catches it); and times are measured in the browser, so the
board is for fun rather than prizes.

## How the puzzles are made

Every puzzle is generated and verified offline — nothing is solved in the
browser, and the answer is not shipped to the page (a finished grid is checked
against the rules, not compared to a stored solution).

1. **Tiling.** The N×N grid is tiled with axis-aligned squares — one big square
   for the classic look, or a mosaic of 2×2, 3×3 and 4×4 blocks. Every edge
   between two tiles becomes a wall.
2. **Tiles.** Each tile is filled with a size-k layout from
   [`tools/tiles.json`](tools/tiles.json) (fully enumerated for k = 2 and k = 3,
   sampled for k = 4, plus the canonical "staircase" for larger k), randomly
   rotated or mirrored. About half the tiles are *soft* variants with fewer
   walls.
3. **Softening.** Pairs of walls are removed where the layout is still
   satisfiable. This is what makes the grids interesting: segments run right
   across the board, and walls no longer follow a tidy grid of squares.
4. **Clues.** The generator solves the layout and reveals a few numbers from the
   solution — preferring large values — until the puzzle has exactly **one**
   solution, then keeps the layout only if the numbers are worth looking at
   (no grid that is mostly 1s).
5. **Verification.** `tools/verify.py` re-reads the emitted JSON and re-solves
   every puzzle from scratch with its clues: exactly one solution, and reachable
   by pure propagation. It also asserts the size cycle 6, 7, 7, 8, 8, 8, 9 and
   that the dates are consecutive.

A typical puzzle has **2–5 clues** (the shipped set averages 3.8, never more than
9) and every one of them is solvable with singles alone.

`tools/github-workflow-verify.yml` is a ready-made GitHub Actions workflow that
runs both checks on every push — copy it to `.github/workflows/verify.yml` to
enable it (this repo was pushed with a token that is not allowed to create
workflow files).

1096 puzzles are shipped (2026-12-22 → 2029-12-21), ~150 KB total. When the
horizon runs out, regenerate:

```bash
python3 tools/generate_daily.py puzzles 1460 20261222   # outdir, days, seed
python3 tools/verify.py puzzles          # must print "all ... verified"
node tools/test_engine.js                # game-rule unit tests
```

`tools/solver.py` holds the bitmask constraint solver (segments, propagation,
node-capped DFS, solution counting) and is reused by the generator, the verifier
and the tile library.

### A note on variety

One Up is unforgiving: a value v needs a row segment *and* a column segment of
length ≥ v, so layouts that are solvable at all are rare — random walls are
almost never consistent, and the "staircase" family is the one that reliably
gives a unique solution. Variety therefore comes from square tilings (hundreds
per size), the per-tile layout library, the eight symmetries of each tile,
wall-pair softening and finally the clues themselves. Measured on 1096 emitted
puzzles: unique solution for all of them, all solvable by propagation, 0–9 clues.

## Files

```
index.html, style.css      the game page (light theme, three tabs)
app.js                     game shell: board, two number rows, timer, pause,
                           sounds, leaderboard, win flow
engine.js                  pure rules: segments, conflicts, win detection
config.js                  leaderboard configuration
puzzles/                   one JSON file per month + manifest.json (1096 puzzles)
tools/solver.py            constraint solver
tools/generate_daily.py    puzzle generator (tilings + softening + clues)
tools/verify.py            independent verifier (uniqueness with clues, size cycle)
tools/tiles.json           verified tile layouts
tools/test_engine.js       node tests for engine.js
```

Puzzle JSON looks like this — `n` is the size, `rw`/`bw` are bitmasks of the
walls to the right of and below each cell, and `g` lists the clues as
`[row, col, value]` (0-based):

```json
{"i": 0, "d": "2026-12-22", "n": 6,
 "rw": [1, 2, 4, 0, 17, 11], "bw": [33, 0, 9, 16, 35],
 "g": [[1, 1, 2], [1, 3, 1], [1, 4, 2]]}
```

## Hosting

Everything is static. Push to `main`, then in **Settings → Pages** choose
*Deploy from a branch → main → / (root)*. The site is served from
`https://<user>.github.io/OneUp/`; the `.nojekyll` file keeps GitHub from
filtering the puzzle JSON.

## Licence

MIT — see [LICENSE](LICENSE). **One Up itself was created by Rodolfo Kurchan**;
this is an independent fan implementation with an added note-taking interface,
clues and a daily schedule.
