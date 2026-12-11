// The game's rules and state, with no drawing and no input in it: the seeded
// pass, the adventurer, turns, gear, the one quest, the encounters, the pass
// changing on the way back, and death ending the run with its outcome.
import { PLAYER_HP, START_RATIONS } from './config.js';
import { createRandom } from './random.js';
import { generatePass, regionAt, KIND, findPath, findPathToAdjacent } from './pass.js';
import { getEncounter } from './encounters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_DIALOG = 'dialog';
export const SCREEN_OVER = 'over';

function at(pass, list, x, y) {
  return list.find((p) => p.x === x && p.y === y) ?? null;
}

export function createGame(seed) {
  const rng = createRandom(seed);
  const pass = generatePass(seed);
  const state = {
    seed,
    pass,
    player: { x: pass.start.x, y: pass.start.y },
    hp: PLAYER_HP,
    maxHp: PLAYER_HP,
    rations: START_RATIONS,
    gear: [],
    turns: 0,
    screen: SCREEN_TITLE,
    dialog: null,
    log: [],
    visited: new Set([0]),
    lastRegion: 0,
    questDone: false,
    changed: false,
    storm: false,
    outcome: null,
    cause: null,
    gatesCrossed: [],
    stats: { encounters: 0 },
  };

  const game = { state, rng };

  function log(line) {
    state.log.push(line);
    if (state.log.length > 40) state.log.shift();
  }

  function hasGear(id) {
    return state.gear.includes(id);
  }

  function regionOf(x, y) {
    return regionAt(pass, x, y);
  }

  /** Whether the adventurer may step onto a tile, given the gear carried. */
  function canEnter(x, y) {
    if (x < 0 || y < 0 || x >= pass.cols || y >= pass.rows) return false;
    const kind = pass.kind[y * pass.cols + x];
    if (kind === KIND.WALL || kind === KIND.TREE || kind === KIND.ROCK || kind === KIND.WATER || kind === KIND.RUBBLE) return false;
    if (kind === KIND.CHASM && !hasGear('rope')) return false;
    if (kind === KIND.ICE && !hasGear('crampons')) return false;
    if (at(pass, pass.wolves, x, y)?.alive) return false;
    const q = pass.quest.target;
    if (pass.quest.type === 'beast' && !state.questDone && q.x === x && q.y === y) return false;
    return true;
  }

  function hurt(n, cause) {
    if (n <= 0) return;
    state.hp -= n;
    state.cause = cause;
    if (state.hp <= 0) {
      state.hp = 0;
      die(cause);
    }
  }

  function die(cause) {
    state.outcome = {
      win: false,
      title: 'THE MOUNTAIN KEEPS YOU',
      lines: [
        `You died to ${cause}.`,
        `The pass forgets your name by spring.`,
      ],
      report: reportLines(false),
    };
    state.screen = SCREEN_OVER;
  }

  function win() {
    state.outcome = {
      win: true,
      title: 'THE PASS IS YOURS',
      lines: [
        questDoneLine(),
        'You come down the mountain with the morning sun at your back.',
      ],
      report: reportLines(true),
    };
    state.screen = SCREEN_OVER;
  }

  function questDoneLine() {
    if (pass.quest.type === 'relic') return 'The Sunken Bell rings once at the hearth, and the pass is quiet.';
    if (pass.quest.type === 'curse') return 'The curse lifts like smoke. The shrine stands empty and clean.';
    return 'The beast is gone from the pass, and the trail is safe again.';
  }

  function reportLines(won) {
    return [
      `Seed ${state.seed} · Quest: ${pass.quest.title}`,
      `Turns ${state.turns} · Regions visited ${state.visited.size} of 9`,
      `Gear found: ${state.gear.length === 0 ? 'none' : state.gear.map((g) => gearLabel(g)).join(', ')}`,
      `Encounters faced: ${state.stats.encounters}`,
      won ? 'Outcome: quest complete — home safe.' : `Outcome: died to ${state.cause}.`,
    ];
  }

  function gearLabel(id) {
    const names = { rope: 'Rope', lantern: 'Lantern', crampons: 'Crampons', cloak: 'Warm Cloak', knife: 'Hunting Knife', charm: 'Sunward Charm', bell: 'Sunken Bell' };
    return names[id] ?? id;
  }

  /** The pass changes on the way back: one gate seals, a new gap opens, a
   * storm closes in, and loose rock scatters across the trail. */
  function changePass() {
    if (state.changed) return;
    state.changed = true;
    state.storm = true;
    const lines = ['THE PASS HAS CHANGED.'];
    // Seal the gate the adventurer last crossed.
    const last = state.gatesCrossed[state.gatesCrossed.length - 1];
    if (last) {
      pass.kind[last.y1 * pass.cols + last.x1] = KIND.RUBBLE;
      pass.kind[last.y2 * pass.cols + last.x2] = KIND.RUBBLE;
      last.blocked = true;
      lines.push(`Rockfall seals the gate between Region ${last.between[0] + 1} and Region ${last.between[1] + 1}.`);
    }
    // Carve a new gap in some other shared wall.
    const open = pass.gates.filter((g) => g !== last && !g.blocked);
    const pick = open[rng.int(open.length)];
    if (pick) {
      const [a, b] = pick.between;
      const vertical = pick.x1 === pick.x2;
      const row = Math.floor(a / 3);
      const col = a % 3;
      if (vertical) {
        const gy = row * 10 + 6;
        if (pass.kind[gy * pass.cols + pick.x1] === KIND.WALL) {
          pass.kind[gy * pass.cols + pick.x1] = KIND.FLOOR;
          pass.kind[(gy + 1) * pass.cols + pick.x1] = KIND.FLOOR;
          lines.push(`A new gap opens in the wall between Region ${a + 1} and Region ${b + 1}.`);
        }
      } else {
        const gx = col * 16 + 11;
        if (pass.kind[pick.y1 * pass.cols + gx] === KIND.WALL) {
          pass.kind[pick.y1 * pass.cols + gx] = KIND.FLOOR;
          pass.kind[pick.y1 * pass.cols + gx + 1] = KIND.FLOOR;
          lines.push(`A new gap opens in the wall between Region ${a + 1} and Region ${b + 1}.`);
        }
      }
    }
    // Scatter loose rock.
    for (let n = 0; n < 3; n += 1) {
      const x = 1 + rng.int(pass.cols - 2);
      const y = 1 + rng.int(pass.rows - 2);
      if (pass.kind[y * pass.cols + x] === KIND.FLOOR && !(x === state.player.x && y === state.player.y)) {
        pass.kind[y * pass.cols + x] = KIND.ROCK;
      }
    }
    lines.push('A storm closes in over the peaks.');
    for (const line of lines) log(line);
    state.banner = lines[0];
  }

  function openDialog(kind, atPoint) {
    const def = getEncounter(kind);
    if (!def) return;
    state.stats.encounters += 1;
    state.dialog = { kind, at: atPoint, def, choices: def.choices(game) };
    state.screen = SCREEN_DIALOG;
    for (const line of def.intro(game)) log(line);
  }

  function checkTriggers() {
    const { x, y } = state.player;
    // Gear caches.
    const cache = at(pass, pass.caches, x, y);
    if (cache && !cache.taken) {
      cache.taken = true;
      state.gear.push(cache.gear);
      log(`Found: ${gearLabel(cache.gear)}.`);
    }
    // The quest itself.
    const q = pass.quest.target;
    if (!state.questDone && q.x === x && q.y === y) {
      if (pass.quest.type === 'relic') {
        state.gear.push('bell');
        state.questDone = true;
        log('You lift the Sunken Bell. It is cold, and heavier than it looks.');
        changePass();
      } else if (pass.quest.type === 'curse') {
        if (hasGear('charm')) {
          state.gear = state.gear.filter((g) => g !== 'charm');
          state.questDone = true;
          log('The Sunward Charm flares. The black altar cracks, and the curse lifts.');
          changePass();
        } else {
          log('The altar is cold. It wants the Sunward Charm.');
        }
      }
    }
    // Coming home with the quest done.
    if (state.questDone && x === pass.campfire.x && y === pass.campfire.y) {
      win();
      return;
    }
    // One-time ground triggers.
    if (!pass.fordUsed && pass.ford.x === x && pass.ford.y === y) {
      pass.fordUsed = true;
      openDialog('stream', { x, y });
      return;
    }
    if (!pass.ledgeUsed && pass.ledge.x === x && pass.ledge.y === y) {
      pass.ledgeUsed = true;
      openDialog('rockfall', { x, y });
      return;
    }
    if (!pass.shrineUsed && pass.shrine.x === x && pass.shrine.y === y) {
      pass.shrineUsed = true;
      openDialog('shrine', { x, y });
      return;
    }
    // The waystone repeats the clue.
    if (Math.abs(x - pass.waystone.x) + Math.abs(y - pass.waystone.y) === 1 && !pass.waystoneRead) {
      pass.waystoneRead = true;
      log(`Waystone: ${pass.quest.clue}`);
    }
    // Wolves and the beast open their dialog when you step beside them.
    for (const wolf of pass.wolves) {
      if (wolf.alive && Math.max(Math.abs(x - wolf.x), Math.abs(y - wolf.y)) === 1) {
        wolf.alive = false; // the encounter resolves it, one way or another
        openDialog('wolf', { x: wolf.x, y: wolf.y });
        return;
      }
    }
    if (pass.quest.type === 'beast' && !state.questDone) {
      const b = pass.quest.target;
      if (Math.max(Math.abs(x - b.x), Math.abs(y - b.y)) === 1) {
        openDialog('beast', { x: b.x, y: b.y });
      }
    }
  }

  function endTurn() {
    // The cold wind of the Wind Gap bites every turn without a cloak.
    const region = regionOf(state.player.x, state.player.y);
    if (region >= 0 && pass.regions[region].cold && !hasGear('cloak')) {
      hurt(1, 'the cold wind');
      if (state.screen === SCREEN_OVER) return;
      log('The wind cuts through you. (−1 HP)');
    }
  }

  function move(dx, dy) {
    if (state.screen !== SCREEN_PLAY) return;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (!canEnter(nx, ny)) {
      const kind = nx >= 0 && ny >= 0 && nx < pass.cols && ny < pass.rows ? pass.kind[ny * pass.cols + nx] : KIND.WALL;
      if (kind === KIND.CHASM) log('The chasm gapes. You need a rope to cross.');
      else if (kind === KIND.ICE) log('The ice is too slick without crampons.');
      return;
    }
    const fromRegion = state.lastRegion;
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    const toRegion = regionOf(nx, ny);
    if (toRegion >= 0) {
      state.visited.add(toRegion);
      if (toRegion !== fromRegion) {
        // Gates sit in the walls, so the crossing is only visible once the
        // adventurer stands in the new region: record it against the last
        // region stood in.
        const gate = pass.gates.find((g) => g.between.includes(fromRegion) && g.between.includes(toRegion));
        if (gate) state.gatesCrossed.push(gate);
        state.lastRegion = toRegion;
      }
    }
    checkTriggers();
    if (state.screen === SCREEN_PLAY) endTurn();
  }

  function wait() {
    if (state.screen !== SCREEN_PLAY) return;
    state.turns += 1;
    endTurn();
  }

  function choose(key) {
    if (state.screen !== SCREEN_DIALOG || !state.dialog) return;
    const chosen = state.dialog.choices.find((c) => c.key === key);
    if (!chosen) return;
    if (!chosen.can) {
      log(`You cannot do that — ${chosen.detail}.`);
      return;
    }
    const result = chosen.resolve(game, rng);
    for (const line of result.lines) log(line);
    if (result.resolved) {
      state.dialog = null;
      state.screen = SCREEN_PLAY;
      // A quest finished inside a dialog still changes the pass.
      if (state.questDone && !state.changed) changePass();
      if (state.screen === SCREEN_PLAY) endTurn();
    } else {
      // The encounter stands: the choices are offered again.
      state.dialog.choices = state.dialog.def.choices(game);
    }
  }

  function start() {
    state.screen = SCREEN_PLAY;
    log(`Quest: ${pass.quest.title}`);
    log(`Clue: ${pass.quest.clue}`);
    log('Find your gear. Mind the pass. Come home.');
  }

  Object.assign(game, {
    state,
    hasGear,
    canEnter,
    hurt,
    move,
    wait,
    choose,
    start,
    changePass,
    findPath: (from, to) => findPath(pass, from, to, (x, y) => canEnter(x, y)),
    findPathToAdjacent: (from, target) => findPathToAdjacent(pass, from, target, (x, y) => canEnter(x, y)),
  });
  return game;
}
