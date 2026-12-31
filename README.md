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
* **undo next to Restart**, a **global leaderboard** that shows the top ten and
  where you rank, a **pause** that hides the grid, sounds, a **share** button
  when you finish, and a layout that keeps the whole grid plus both number rows
  on screen;
* **a main menu** with today's puzzle in one click and a **practice pool** —
  six extra puzzles in each of 6×6, 7×7, 8×8 and 9×9, played any time, in any
  order, never on the leaderboard.

* Play: **https://dimkadimon.github.io/OneUp/** — no login, no install.
* One puzzle a day, released at **10:00 Brisbane time** (midnight UTC), always
  with **exactly one solution**, numbered **#1, #2, #3…** from the first day on.
* The size cycles **6, 7, 7, 8, 8, 8, 9** with rising difficulty — easy 6,
  easy 7, medium 7, easy 8, medium 8, hard 8, hardest 9 — and repeats.
* Finish it, type your name, and the win panel says **how you compare**:
  faster than X% of today's players and your global rank. The leaderboard tab
  lists the **top 10** and then your own time and position.
* **Share my time** copies `I solved puzzle 9×9 #123 in 1:23.4 time <link>` —
  the time, grid size and puzzle number, never the grid itself.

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
more thing to reason about. Not every puzzle carries them; some grids have none
at all. No shipped puzzle has a cell that is simply walled in on all four sides:
such a cell would always be a free 1, so the generator either merges it into a
longer segment or turns it into a black cell.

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
are shown in blue and cannot be changed. **Notes only go on empty cells** —
clue cells and cells that already hold a placed number take no notes, the hint
row greys out while one of those is selected, and **placing a number takes the
notes in that cell with it**. *Undo* walks back through every move, both placed
numbers and notes, exactly as they were.

Today's puzzle is **one attempt only**: the *Restart* button is there for
practice puzzles, never for the daily one. An administrator can provide a
player-specific replay link in the form `?reset=day&player=Name&day=YYYY-MM-DD`.
It clears that player's saved board and local score for the selected day, while
leaving other players' local scores intact; it does not delete remote scores.

Switching tabs, minimising the window or hiding the browser pauses the puzzle
automatically, so leaving the page never costs you time; resuming, restarting or
reloading the page always brings back a working clock.

Finishing opens the win panel: the time, a line with **how your time compares
with everyone else's** (faster than X% of today's players, your global rank),
the name box for the leaderboard and a **Share my time** button — the solved
board simply stays on screen behind it, and *Clear cell* greys out with nothing
left to clear. Sharing uses the system share sheet where there is one and the
clipboard everywhere else (copying
`I solved puzzle 9×9 #123 in 1:23.4 time <link>`), and it never shares the grid
itself.

The grid is sized to the viewport: on a phone the board, the place row and the
hint row always fit without scrolling, with the calendar (the puzzle number,
the date and its arrows) kept in the header.

### The main menu

The page opens on the menu: *Today's puzzle* in one tap — card, header and
browser title all show the puzzle's **#number** — then the practice pool.
The ☰ button in the header (or *← Back to the board*) brings it back at any
time. The menu shows what you have already done — today's card switches from
*Play* to *Continue* while a solve is in progress and *See grid* once it is
finished, and every practice row shows your best time for that puzzle.

### Practice

Six puzzles of every size 6×6, 7×7, 8×8 and 9×9, built by **the same generator
as the dailies**: an empty grid, walled at random, then hints until exactly one
solution is left, every hint doing real work. No diagonal wall lines, no pocket
of the board walled off from the rest, and every one falls to singles alone.
The big boards are walled lightly and hinted more, so the high numbers have
several lines to hide in.

Practice runs are **untimed for the leaderboard** — nothing is submitted
anywhere; the clock runs as usual and your best time for that puzzle is kept on
the device and shown in the menu. The header arrows step through the puzzles of
the size you are playing, and finishing offers *Next practice puzzle*.
*All grids* opens one page with all 24 practice boards at a glance.

### The three tabs

* **Play** — the menu, then the board, the two number rows and the win panel.
* **Leaderboard** — today's fastest solvers: the **top ten**, then a line with
  your own time and where you rank. The panel also shows cumulative podium
  finishes and four compact **top-three tables**, one for each grid size, with
  clickable puzzle numbers instead of dates; each number opens that daily puzzle.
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
never hides or loses a score. The tab lists the **top ten names**, followed by
a line with your time and your rank out of everyone who has played today.
Nothing is required from players — no account, no email, they just type a name.
If both stores are unreachable the game says so and keeps the score on the
device.

Both ids are in [`config.js`](config.js). Set either to `""` to drop that store;
set both to `""` for a device-local leaderboard only.

Caveats, in the spirit of a hobby leaderboard: writes are read-merge-write, so
two people finishing in the same instant can occasionally lose one entry (the
second store usually catches it); and times are measured in the browser, so the
board is for fun rather than prizes.

## How the puzzles are made

Every puzzle is generated and verified offline — nothing is solved in the
browser, and the answer is not shipped to the page (a finished grid is checked
against the rules, not compared to a stored solution).

The practice pool and the dailies come from **one generator**. It starts from
an empty grid and adds wall pairs gentlest-first against a static
**difficulty score**: every empty cell contributes the smaller of its two
segment lengths — the number of values that cell could still take — and the
cells are summed, so the higher the score the harder the puzzle (clue cells and
black cells are not counted). Then hints are added until exactly one solution
remains, any hint the puzzle can do without is dropped again, and a final
hardening pass takes back every wall the hints have made redundant — a wall only
shortens segments, so removing one can only raise the score, as long as the
puzzle stays unique and still falls to singles alone. Sparse boards are hinted
more and walled less, which is exactly what makes the 8×8 and 9×9 puzzles hard:
long segments leave the highest number several lines it could live in.

Independent verifiers re-solve every shipped puzzle from scratch: exactly one
solution, reachable by pure singles, the number *N* always used, every clue
doing work, no diagonal wall staircase of four or more, no pocket of the board
walled off. **1096 dailies** ship (2026-12-22 → 2029-12-21) plus the
24-puzzle practice pool; the calendar and every daily puzzle ship in this
repository, while the generator and the checks live outside it.

## Files

```
index.html, style.css      the game page (light theme, three tabs)
about-example.svg          the annotated 4×4 board shown in the About tab
app.js                     game shell: board, two number rows, timer, pause,
                           sounds, leaderboard, win flow
engine.js                  pure rules: segments, conflicts, win detection
config.js                  leaderboard configuration
puzzles/manifest.json      the calendar: start date, size cycle, month list
puzzles/YYYY-MM.json       that month's dailies — all 1096 ship here
puzzles/practice.json      the 24-puzzle practice pool
practice_overview.html     one page with all 24 practice grids (menu: All grids)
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

Everything is static. The site is served from GitHub Pages at
`https://dimkadimon.github.io/OneUp/`; the `.nojekyll` file keeps GitHub from
filtering the puzzle JSON.

## Licence

MIT — see [LICENSE](LICENSE). **One Up itself was created by Rodolfo Kurchan**;
this is an independent fan implementation.
