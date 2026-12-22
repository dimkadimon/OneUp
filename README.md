# One Up — daily puzzle

A browser game based on **One Up**, the puzzle by **Rodolfo Kurchan**
([oneuppuzzle.com](https://www.oneuppuzzle.com/)), with a few additions that make
it nicer to play on a screen:

* **click / tap only** — no keyboard play and no typing mode, so the same hands
  work on a laptop and a phone;
* **two number rows**, stacked one above the other — the top row *places* a
  number in the selected cell, the bottom row adds small **pencil notes
  (hints)**. No mode switching, no leaving the row you are already using;
* **clue numbers** — every puzzle starts with a few numbers already on the grid,
  so walls and givens work together, and **black cells** — solid squares that
  hold no number and act as walls;
* **undo next to Restart**, a **global leaderboard**, a **pause** that hides the
  grid, sounds, a **share** button when you finish, and a layout that keeps the
  whole grid plus both number rows on screen;
* **a main menu** with today's puzzle in one click and a **practice pool** —
  six extra puzzles in each of 6×6, 7×7, 8×8 and 9×9, played any time, in any
  order, never on the leaderboard.

* Play: **https://dimkadimon.github.io/OneUp/** — no login, no install.
* One puzzle per day, always with **exactly one solution**.
* Grid size cycles **6, 7, 7, 8, 8, 8, 9** and repeats.
* Finish it, type your name, and your time appears on the **global leaderboard**.
  Or just hit **Share my time** — it shares the time, never the grid.

## The rules

The grid is cut by walls into *segments* — maximal horizontal or vertical runs
of cells.

> A segment of length **N** must contain every number **1 to N**, each exactly once.

So a one-cell segment is a 1, a two-cell segment holds 1 and 2 in some order, a
run of five holds 1–5, and so on. A number may appear twice in the same row or
column as long as the two copies are in **different segments** — the walls are
the only thing that matters.

Because a cell's value can never exceed either of its segment lengths, a value
that is too large for its segment can never be right — but every value **1 to N**
is offered in both rows anyway, so you can always write down a guess and let the
red highlight tell you it is wrong.

**Black cells** are solid dark squares. They hold no number at all and act
exactly like walls on all four sides, so they cut the segments around them — one
more thing to reason about. No shipped puzzle has a cell that is simply walled
in on all four sides: such a cell would always be a free 1, so the generator
either merges it into a longer segment or turns it into a black cell.

## Playing

Everything is a click or a tap — the game is played with the mouse or a finger,
and the keyboard does nothing on the board.

| Action | How |
| --- | --- |
| Select a cell | click / tap it |
| Place a number | click it in the **Place** row |
| Toggle a pencil note | click it in the **Hints** row |
| Clear the cell (number *and* notes) | *Clear cell*, bottom left |
| Undo the last move | *↶ Undo*, next to *Restart* |
| Start the puzzle again (practice only) | *Restart* — today's puzzle is one attempt |
| Pause (hides the grid, stops the clock) | ❚❚ in the header |

The timer starts with your first move and stops when the grid is finished.
Repeating a number inside a segment (or a value too big for its segment) is
highlighted in red immediately, with a short buzz if sound is on. Clue numbers
are shown in amber and cannot be changed. **Notes only go on empty cells** —
clue cells and cells that already hold a placed number take no notes, the hint
row greys out while one of those is selected, and **placing a number takes the
notes in that cell with it**. *Undo* walks back through every move, both placed
numbers and notes, exactly as they were.

Today's puzzle is **one attempt only**: the *Restart* button is there for
practice puzzles, never for the daily one.

Switching tabs, minimising the window or hiding the browser pauses the puzzle
automatically, so leaving the page never costs you time; resuming, restarting or
reloading the page always brings back a working clock.

Finishing opens the win panel: the time, the name box for the leaderboard and a
**Share my time** button — the solved board simply stays on screen behind it,
and *Clear cell* greys out with nothing left to clear. Sharing uses the system
share sheet where there is one and the clipboard everywhere else (copying
`I solved puzzle 2026-12-22 in 1:23.4 time <link>`), and it never shares the
grid itself.

The grid is sized to the viewport: on a phone the board, the place row and the
hint row always fit without scrolling, with the calendar (the date and its
arrows) kept in the header.

### The main menu

The page opens on the menu: *Today's puzzle* in one tap, then the practice pool.
The ☰ button in the header (or *← Back to the board*) brings it back at any time.
The menu shows what you have already done — today's card switches from *Play* to
*Continue* while a solve is in progress and *See grid* once it is finished, and
every practice row shows your best time for that puzzle.

### Practice

Six puzzles of every size 6×6, 7×7, 8×8 and 9×9, from a separate generator (see
*The practice pool* below): an empty grid, walled at random, then usually only
one to four hints until exactly one solution is left. No diagonal wall lines,
no pocket of the board walled off from the rest, and every one falls to singles
alone.

Practice runs are **untimed for the leaderboard** — nothing is submitted
anywhere; the clock runs as usual and your best time for that puzzle is kept on
the device and shown in the menu. The header arrows step through the puzzles of
the size you are playing, and finishing offers *Next practice puzzle*.

### The three tabs

* **Play** — the menu, then the board, the two number rows and the win panel.
* **Leaderboard** — today's fastest solvers (and the name saved on your device).
* **About** — the rules, a small picture of an annotated board, and the credit
  for the original game.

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
4. **Black cells.** A tiling that needs single-cell tiles gets those cells
   punched out as black cells instead of leaving a board full of free 1s, and
   some grids get an extra hole for variety. Tile layouts that contain a cell
   walled in on all four sides are dropped from the library outright.
5. **Clues.** The generator solves the layout and reveals a few numbers from the
   solution — preferring large values — until the puzzle has exactly **one**
   solution, then keeps the layout only if the numbers are worth looking at
   (no grid that is mostly 1s, and a preference for grids that use the whole
   1 to N range).
6. **Verification.** `tools/verify.py` re-reads the emitted JSON and re-solves
   every puzzle from scratch with its clues: exactly one solution, and reachable
   by pure propagation. It also asserts the size cycle 6, 7, 7, 8, 8, 8, 9, that
   the dates are consecutive, and that no cell is walled in on all four sides.

A typical puzzle has **0–8 clues** (the shipped set averages 5.0) and nearly all
of them are solvable with singles alone. Clues are only revealed until the
solution becomes unique, and `tools/trim_clues.py` then takes each puzzle back
down to six clues wherever uniqueness and single-step solvability allow it.

The **first 30 days** (2026-12-22 → 2027-01-20) are built with the practice
generator instead — same machinery as the pool below, seeded deterministically
per date — so the daily and the practice pool share one style. The rest of the
calendar still comes from the pipeline above. To grow the batch later:

```bash
python3 tools/regen_dailies.py 30 2    # days to replace, workers
python3 tools/verify.py puzzles        # all 1096 still verify
```

`tools/github-workflow-verify.yml` is a ready-made GitHub Actions workflow that
runs both checks on every push — copy it to `.github/workflows/verify.yml` to
enable it (this repo was pushed with a token that is not allowed to create
workflow files).

1096 puzzles are shipped (2026-12-22 → 2029-12-21), ~150 KB total. When the
horizon runs out, regenerate:

```bash
python3 tools/generate_daily.py puzzles 1460 20261222 2   # outdir, days, seed, workers
python3 tools/trim_clues.py puzzles 6    # optional: drop surplus clues
python3 tools/verify.py puzzles          # must print "all ... verified"
node tools/test_engine.js                # game-rule unit tests
```

Generation is CPU bound (about 25 minutes for 1096 puzzles on two cores); the
last argument is the number of worker processes.

`tools/solver.py` holds the bitmask constraint solver (segments, propagation,
node-capped DFS, solution counting) and is reused by the generator, the verifier
and the tile library.

### The practice pool

`puzzles/practice.json` holds 24 extra puzzles — six each of 6, 7, 8 and 9 —
built for variety instead of a date. Each one starts from an empty grid: wall
pairs go on at random (one horizontal and one vertical, splitting segments of
equal minimum length), one row and one column are kept whole so the board always
has a segment of length *N* — and therefore always uses the number *N* — and
zero to three black cells are punched out (plenty of puzzles carry none). Then
hints are added until exactly one solution remains, each one cutting the
solution count on the way in, and any hint the puzzle no longer needs is
dropped again.

Walls are chosen gentlest-first against a static **difficulty score**: every
empty cell contributes the smaller of its two segment lengths — the number of
values that cell could still take — and the cells are summed, so the higher the
score the harder the puzzle (clue cells and black cells are not counted). A
final hardening pass takes back any wall the hints have made redundant; a wall
only ever shortens segments, so removing one can only raise the score, as long
as the puzzle stays unique and still falls to singles alone.

The big boards are walled lightly and hinted more: 8×8 and 9×9 stop at a much
higher solution count, so they come out with roughly half the walls of the
6×6/7×7 puzzles and three to six clues instead of two. Every puzzle is
re-solved from scratch by `tools/verify_practice.py`, which checks uniqueness,
singles-solvability, connectivity (no pocket of the board is ever walled off),
the absence of walled-in cells, staircases shorter than four walls, that the
number *N* is used, that the pool carries black cells, and that every clue does
work (it reports the difficulty score for each puzzle):

```bash
python3 tools/generate_practice.py puzzles/practice.json 6 606 2
python3 tools/verify_practice.py
python3 tools/practice_overview.py     # rewrites practice_overview.html
python3 tools/daily_preview.py         # rewrites daily_preview.html
```

[`practice_overview.html`](practice_overview.html) renders all 24 grids on one
page — walls, black cells and clues included — so the pool can be reviewed at a
glance (it is linked from the menu as *All grids*).

[`daily_preview.html`](daily_preview.html) puts the next ten daily puzzles next
to the same days regenerated by the practice generator — same size, same
deterministic seed per date — so the two styles can be compared before anything
is shipped. It is a preview page only; it changes nothing on the site.

### A note on variety

One Up is unforgiving: a value v needs a row segment *and* a column segment of
length ≥ v, so layouts that are solvable at all are rare — random walls are
almost never consistent, and the "staircase" family is the one that reliably
gives a unique solution. Variety therefore comes from square tilings (hundreds
per size), the per-tile layout library, the eight symmetries of each tile,
wall-pair softening, black cells and finally the clues themselves. Measured on
the 1096 shipped puzzles: exactly one solution for all of them, 1093 solvable by
propagation alone, 0–10 clues (average 5.0), and 586 grids with between one and
five black cells.

## Files

```
index.html, style.css      the game page (light theme, three tabs)
about-example.svg          the annotated 4×4 board shown in the About tab
app.js                     game shell: board, two number rows, timer, pause,
                           sounds, leaderboard, win flow
engine.js                  pure rules: segments, conflicts, win detection
config.js                  leaderboard configuration
puzzles/                   one JSON file per month + manifest.json (1096 puzzles),
                           plus practice.json (the 24-puzzle practice pool)
tools/solver.py            constraint solver
tools/generate_daily.py    puzzle generator (tilings + softening + holes + clues)
tools/trim_clues.py        drops surplus clues from the shipped set
tools/verify.py            independent verifier (uniqueness, size cycle, no
                           walled-in cells)
tools/generate_practice.py builds the practice pool (puzzles/practice.json)
tools/regen_dailies.py    replaces the first N dailies with practice-style ones
tools/verify_practice.py   independent verifier for the practice pool
tools/practice_overview.py renders every practice grid into practice_overview.html
practice_overview.html     the review page for the practice pool
tools/daily_preview.py     renders the next dailies, current vs practice style
daily_preview.html         the comparison page for the next ten dailies
tools/tiles.json           verified tile layouts
tools/test_engine.js       node tests for engine.js
```

Puzzle JSON looks like this — `n` is the size, `rw`/`bw` are bitmasks of the
walls to the right of and below each cell, `g` lists the clues as
`[row, col, value]` and the optional `x` lists black cells as `[row, col]`
(0-based):

```json
{"i": 0, "d": "2026-12-22", "n": 6,
 "rw": [1, 2, 4, 0, 17, 11], "bw": [33, 0, 9, 16, 35],
 "g": [[1, 1, 2], [1, 3, 1], [1, 4, 2]],
 "x": [[4, 4]]}
```

## Hosting

Everything is static. Push to `main`, then in **Settings → Pages** choose
*Deploy from a branch → main → / (root)*. The site is served from
`https://<user>.github.io/OneUp/`; the `.nojekyll` file keeps GitHub from
filtering the puzzle JSON.

## Licence

MIT — see [LICENSE](LICENSE). **One Up itself was created by Rodolfo Kurchan**;
this is an independent fan implementation.
