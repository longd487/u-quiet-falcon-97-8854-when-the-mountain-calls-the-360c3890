// The screenshot scenes behind ?shot=start|encounter|return|end. Each one
// plays the real rules forward from a fresh game with a fixed seed, steered
// by breadth-first paths through the pass itself, so every frame is what a
// short game really looks like and the same seed always gives the same frame.
//
//   start     — the title over the pass, the panel naming seed, region, quest,
//               clue and gear.
//   encounter — beside a ridge wolf, its choice open.
//   return    — the quest done, the pass changed, part-way home.
//   end       — the run's end: death in the cold wind, outcome reported.
import { SCREEN_PLAY } from './game.js';
import { findPath, findPathToAdjacent } from './pass.js';

function canEnterAvoiding(game, avoidKinds) {
  const base = game.canEnter.bind(game);
  return (x, y) => {
    if (!base(x, y)) return false;
    const { pass } = game.state;
    if (avoidKinds.cold) {
      const region = pass.regions.find((r) => x >= r.rect.x0 && x < r.rect.x0 + r.rect.w && y >= r.rect.y0 && y < r.rect.y0 + r.rect.h);
      if (region?.cold) return false;
    }
    if (avoidKinds.caches && pass.caches.some((c) => !c.taken && c.x === x && c.y === y)) return false;
    return true;
  };
}

/** Walk a path step by step, resolving any dialog that opens with the
 * cheapest choice — unless leaveOpen, which leaves the dialog the final
 * step opens standing. */
function walkSteps(game, path, leaveOpen) {
  if (!path) return false;
  for (let i = 0; i < path.length; i += 1) {
    const step = path[i];
    const dx = Math.sign(step.x - game.state.player.x);
    const dy = Math.sign(step.y - game.state.player.y);
    game.move(dx, dy);
    const last = i === path.length - 1;
    while (game.state.screen === 'dialog' && game.state.dialog && !(leaveOpen && last)) {
      const pick = cheapestChoice(game.state.dialog.choices);
      if (!pick) break;
      game.choose(pick.key);
    }
    if (game.state.screen === 'over') return false;
  }
  return true;
}

function cheapestChoice(choices) {
  const usable = choices.filter((c) => c.can);
  if (usable.length === 0) return null;
  usable.sort((a, b) => a.costHp - b.costHp);
  return usable[0];
}

/** Walk to a point (or beside it) using the pass's own paths. Dialogs that
 * open on the way are resolved with the cheapest choice — unless leaveOpen,
 * which leaves the dialog the final step opens standing. */
function goTo(game, target, adjacent, avoid, leaveOpen) {
  const from = { x: game.state.player.x, y: game.state.player.y };
  const canEnter = avoid ? canEnterAvoiding(game, avoid) : game.canEnter.bind(game);
  const { pass } = game.state;
  const path = adjacent
    ? findAdjacent(pass, from, target, canEnter)
    : findPathTo(pass, from, target, canEnter);
  return walkSteps(game, path, leaveOpen);
}

// Local BFS wrappers (the game's findPath uses its live canEnter; the shots
// need the avoid-variants, so they call the pass module directly).
function findPathTo(pass, from, to, canEnter) {
  return findPath(pass, from, to, canEnter);
}
function findAdjacent(pass, from, target, canEnter) {
  return findPathToAdjacent(pass, from, target, canEnter);
}

/** The nearest tile to (x, y) the adventurer may step on. */
function nearestEnterable(game, x, y) {
  const { pass } = game.state;
  for (let d = 0; d <= 6; d += 1) {
    for (let dy = -d; dy <= d; dy += 1) {
      for (let dx = -d; dx <= d; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (game.canEnter(nx, ny)) return { x: nx, y: ny };
      }
    }
  }
  return { x, y };
}

function nearestWolf(game) {
  const { player, pass } = game.state;
  let best = null;
  for (const wolf of pass.wolves) {
    if (!wolf.alive) continue;
    const d = Math.abs(wolf.x - player.x) + Math.abs(wolf.y - player.y);
    if (best === null || d < best.d) best = { wolf, d };
  }
  return best?.wolf ?? null;
}

function cacheOf(game, gear) {
  return game.state.pass.caches.find((c) => c.gear === gear && !c.taken) ?? null;
}

export function stageShot(name, game) {
  const { state } = game;
  if (name !== 'encounter' && name !== 'return' && name !== 'end') {
    // The cover: the run itself, just begun — the map and the panel naming
    // the seed, the region, the quest, the clue and the gear.
    game.start();
    return { screen: 'play' };
  }
  game.start();
  if (state.screen !== SCREEN_PLAY) return { screen: state.screen };

  if (name === 'encounter') {
    // Approach the nearest wolf along a route that steps beside it only on
    // the last tile, so the choice it opens is the frame's subject.
    const wolf = nearestWolf(game);
    if (wolf) {
      const { pass } = state;
      const from = { x: state.player.x, y: state.player.y };
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      let best = null;
      for (const [dx, dy] of dirs) {
        const dest = { x: wolf.x + dx, y: wolf.y + dy };
        const avoid = (x, y) => {
          if (!game.canEnter(x, y)) return false;
          if (x === dest.x && y === dest.y) return true;
          for (const w of pass.wolves) {
            if (w.alive && Math.max(Math.abs(x - w.x), Math.abs(y - w.y)) === 1) return false;
          }
          const region = pass.regions.find((r) => x >= r.rect.x0 && x < r.rect.x0 + r.rect.w && y >= r.rect.y0 && y < r.rect.y0 + r.rect.h);
          if (region?.cold) return false;
          return true;
        };
        const path = findPathTo(pass, from, dest, avoid);
        if (path !== null && (best === null || path.length < best.length)) best = path;
      }
      walkSteps(game, best, true);
    }
    return { screen: state.screen };
  }

  if (name === 'return') {
    // Gear first: the rope opens the Summit; the charm and lantern serve
    // the curse and the beast.
    const rope = cacheOf(game, 'rope');
    if (rope) goTo(game, rope, false, { cold: true, caches: false });
    if (state.pass.quest.type === 'curse') {
      const charm = cacheOf(game, 'charm');
      if (charm) goTo(game, charm, false, { cold: true, caches: false });
    }
    if (state.pass.quest.type === 'beast') {
      const lantern = cacheOf(game, 'lantern');
      if (lantern) goTo(game, lantern, false, { cold: true, caches: false });
    }
    // To the quest's target, then back toward the hearth a little way.
    const target = state.pass.quest.target;
    if (state.pass.quest.type === 'beast') goTo(game, target, true, { cold: true, caches: false });
    else goTo(game, target, false, { cold: true, caches: false });
    if (state.screen !== SCREEN_PLAY) {
      while (state.screen === 'dialog' && state.dialog) {
        const pick = cheapestChoice(state.dialog.choices);
        if (!pick) break;
        game.choose(pick.key);
      }
    }
    // Walk home part of the way, so the changed pass is what is shown.
    if (state.screen === SCREEN_PLAY && state.questDone) {
      const home = { x: state.pass.campfire.x, y: state.pass.campfire.y };
      const path = game.findPath({ x: state.player.x, y: state.player.y }, home);
      if (path) {
        const steps = path.slice(0, 10);
        walkSteps(game, steps, false);
      }
    }
    return { screen: state.screen };
  }

  // end: walk into the Wind Gap with no cloak and wait for the cold.
  const cold = state.pass.regions.find((r) => r.cold);
  const centre = nearestEnterable(game, cold.rect.x0 + 7, cold.rect.y0 + 4);
  goTo(game, centre, false, { cold: false, caches: true });
  for (let i = 0; i < 40 && state.screen === SCREEN_PLAY; i += 1) game.wait();
  return { screen: state.screen };
}
