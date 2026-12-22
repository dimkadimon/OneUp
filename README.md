# One Up — daily puzzle

A browser game based on **One Up** (Rodolfo Kurchan's puzzle), with one big
addition: **two sets of numbers in the interface** — one for *placing* numbers
and one for *pencil notes (hints)*. That single change makes the puzzle far
nicer to solve: you can note candidates in a cell without committing to them,
exactly like Sudoku candidates, but you never have to leave the number row you
are already using.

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

Because a cell's value can never exceed either of its segment lengths, the
number row is filtered automatically: values that cannot possibly go in the
selected cell are greyed out.

## Playing

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Select a cell | tap it | arrow keys |
| Place a number | tap it in the **Place** row | `1`…`9` |
| Toggle a pencil note | tap it in the **Hints** row | `Shift`+`1`…`9` (or `N` to switch what plain digits do) |
| Clear the cell | *Clear cell* | `Backspace` / `0` |

The timer starts with your first move. Repeating a number inside a segment (or
a value that is too big for its segment) is highlighted in red immediately.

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

1. **Tiling.** The N×N grid is tiled with axis-aligned squares; every edge
   between two tiles becomes a wall, so no segment crosses a tile border.
2. **Tiles.** Each tile is filled with a size-k One Up puzzle that is known to
   have exactly one solution — the canonical "staircase" pattern plus a library
   of 225 verified variants (`tools/tiles.json`), each randomly rotated or
   mirrored.
3. **Independence.** Tiles are independent, so the whole grid inherits the
   single solution (and stays solvable with naked/hidden singles only).
4. **Verification.** `tools/verify.py` re-reads the emitted JSON and re-solves
   every puzzle from scratch: exactly one solution, and reachable by pure
   propagation. It also asserts the size cycle 6, 7, 7, 8, 8, 8, 9 and that the
   dates are consecutive. `tools/github-workflow-verify.yml` is a ready-made GitHub Actions workflow that
does both checks on every push — copy it to `.github/workflows/verify.yml` to
enable it (this repo was pushed with a token that is not allowed to create
workflow files).

1096 puzzles are shipped (2026-12-22 → 2029-12-21), ~113 KB total. When the
horizon runs out, regenerate:

```bash
python3 tools/generate_daily.py puzzles 1460   # days of puzzles
python3 tools/verify.py puzzles                # must print "all ... verified"
node tools/test_engine.js                      # game-rule unit tests
```

`tools/solver.py` holds the bitmask constraint solver (segments, propagation,
node-capped DFS) and is reused by the generator and the verifier.

### A note on variety

One Up is unforgiving: a value v needs a row segment *and* a column segment of
length ≥ v, so layouts that are solvable at all are rare — random walls are
almost never consistent, and the "staircase" family is the one that reliably
gives a unique, human-solvable puzzle. Daily variety therefore comes from the
square tilings (hundreds per size), the per-tile layout library and the eight
symmetries of each tile, rather than from unrestricted random walls.

## Files

```
index.html, style.css      the game page
app.js                     game shell: board, two number rows, timer, leaderboard
engine.js                  pure rules: segments, conflicts, win detection
config.js                  leaderboard configuration
puzzles/                   one JSON file per month + manifest.json (1096 puzzles)
tools/solver.py            constraint solver
tools/generate_daily.py    puzzle generator
tools/verify.py            independent verifier (uniqueness + size cycle)
tools/tiles.json           verified tile layouts
tools/test_engine.js       node tests for engine.js
```

## Hosting

Everything is static. Push to `main`, then in **Settings → Pages** choose
*Deploy from a branch → main → / (root)*. The site is served from
`https://<user>.github.io/OneUp/`; the `.nojekyll` file keeps GitHub from
filtering the puzzle JSON.

## Licence

MIT — see [LICENSE](LICENSE). One Up itself was created by Rodolfo Kurchan;
this is an independent fan implementation with an added note-taking interface.
