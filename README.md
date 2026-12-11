[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/longd487/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/longd487/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls

An original ASCII roguelike for make.fun's `u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890` bounty. A desktop browser game, plain static files under `game/`, no network request, no libraries.

## The game

One adventurer (`@`) crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets exactly one quest — recover the Sunken Bell, break the curse of the Old Shrine, or drive out the Beast of the Pass — and a true clue, written from where the target really is, points the way. Gear found in the pass gates danger: a rope crosses the chasms into the Summit, a lantern lights the Echo Caves and blinds the beast, crampons walk the ice, a warm cloak turns the cold wind. Ordinary encounters — a ridge wolf, a loose ledge, a frozen stream, a small shrine — each offer three choices with different costs, and the choice changes how they end. Finish the quest and the pass changes on the way back: a rockfall seals a gate, a new gap opens, a storm closes in. Death ends the run, and the run reports its outcome.

## Play

Open `game/index.html` (or `node serve.ts`, then http://localhost:8080). Move with arrows or WASD (QEZC for diagonals), choose with 1, 2 or 3, wait with `.`, new run with R. `?seed=N` fixes the pass; `?shot=start|encounter|return|end&seed=N` stages a screenshot scene.

## Layout

- `game/index.html` — the shell, one canvas.
- `game/src/config.js` — tuning numbers, palette, region and quest names.
- `game/src/random.js` — the seeded RNG.
- `game/src/pass.js` — the pass: regions, gates, terrain, gear, quest, paths.
- `game/src/encounters.js` — the encounters and their choices.
- `game/src/game.js` — rules and state: turns, gear, quest, the changed pass, death.
- `game/src/render.js` — drawing: map, run panel, dialogs, title and end screens.
- `game/src/input.js` — keyboard input.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/main.js` — boot and the repaint loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's library.
- `screenshots/` — four real renders of the game's own code, first by name the cover.

## Credits

Art: original ASCII — When the Mountain Calls (2026). No external assets. Plain JS, no libraries. Built for the make.fun bounty `u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`.

Bounty: [When the Mountain Calls — ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

<sub>Entered on make.fun — When the Mountain Calls — ASCII Roguelike.</sub>
