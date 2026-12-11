// Ordinary encounters and the real choices inside them. Each encounter is a
// name, an introduction, and three choices. A choice says what it costs up
// front; some need gear the player may not have. Resolving one mutates the
// game (through the small API it is handed) and reports its lines. Nothing
// here draws anything or reads input.
import { GEAR_DEFS } from './config.js';

function hasGear(g, id) {
  return g.state.gear.includes(id);
}

function choice(key, label, detail, can, costHp, resolve) {
  return { key, label, detail, can, costHp, resolve };
}

const ENCOUNTERS = {
  wolf: {
    name: 'A Ridge Wolf',
    intro: (g) => [
      'A grey wolf stands across the trail, hackles up.',
      'It has not seen you yet — or it has, and is deciding.',
    ],
    choices: (g) => [
      choice('1', 'Fight it', hasGear(g, 'knife') ? '−1 HP (knife)' : '−3 HP (bare hands)', true, hasGear(g, 'knife') ? 1 : 3, (s, rng) => {
        const cost = hasGear(g, 'knife') ? 1 : 3;
        g.hurt(cost, 'a ridge wolf');
        return { lines: hasGear(g, 'knife')
          ? ['You meet it with the knife. It yelps and is gone.']
          : ['You drive it off bare-handed, bleeding. It is gone.'], resolved: true };
      }),
      choice('2', 'Sneak past', 'Quiet: 0 HP · Seen: −2 HP', true, 2, (s, rng) => {
        if (rng.chance(0.7)) return { lines: ['You slip past on soft feet. The wolf never turns.'], resolved: true };
        g.hurt(2, 'a ridge wolf');
        return { lines: ['It catches your scent and snaps. You limp past as it melts into the pines.'], resolved: true };
      }),
      choice('3', 'Offer a ration', '−1 ration · 0 HP', g.state.rations > 0, 0, (s, rng) => {
        g.state.rations -= 1;
        return { lines: ['You set a ration down and back away. The wolf eats, and lets you pass.'], resolved: true };
      }),
    ],
  },

  rockfall: {
    name: 'The Loose Ledge',
    intro: () => [
      'The ledge ahead is loose rock. Stones tick down it even now.',
      'Crossing it will be quick — or loud.',
    ],
    choices: (g) => [
      choice('1', 'Climb over quickly', 'Lucky: 0 HP · Unlucky: −2 HP', true, 2, (s, rng) => {
        if (rng.chance(0.5)) return { lines: ['You cross light and fast. Nothing follows.'], resolved: true };
        g.hurt(2, 'a falling stone');
        return { lines: ['A stone clips your shoulder on the way over.'], resolved: true };
      }),
      choice('2', 'Wait it out', '+3 turns · 0 HP', true, 0, (s, rng) => {
        g.state.turns += 3;
        return { lines: ['You sit below the ledge until the stones settle.'], resolved: true };
      }),
      choice('3', 'Use the rope', 'Needs Rope · 0 HP', hasGear(g, 'rope'), 0, (s, rng) => {
        return { lines: ['You rope up and pick your way across, steady as a goat.'], resolved: true };
      }),
    ],
  },

  stream: {
    name: 'The Frozen Stream',
    intro: () => [
      'Black water runs under a skin of ice, one ford of flat stones.',
      'The stones are slick; the water is colder than it looks.',
    ],
    choices: (g) => [
      choice('1', 'Wade across', hasGear(g, 'cloak') ? '0 HP (cloak)' : '−1 HP (cold)', true, hasGear(g, 'cloak') ? 0 : 1, (s, rng) => {
        if (!hasGear(g, 'cloak')) g.hurt(1, 'the frozen stream');
        return { lines: hasGear(g, 'cloak')
          ? ['The cloak turns the cold. You cross dry enough.']
          : ['The cold bites through your boots. You cross shivering.'], resolved: true };
      }),
      choice('2', 'Step stone to stone', '+2 turns · 0 HP', true, 0, (s, rng) => {
        g.state.turns += 2;
        return { lines: ['You take it one flat stone at a time, slow and dry.'], resolved: true };
      }),
      choice('3', 'Crampons', 'Needs Crampons · 0 HP', hasGear(g, 'crampons'), 0, (s, rng) => {
        return { lines: ['The crampons bite. You walk the ice like a path.'], resolved: true };
      }),
    ],
  },

  shrine: {
    name: 'A Small Shrine',
    intro: () => [
      'A weathered shrine, a bowl of old offerings at its foot.',
      'Something was left here for the mountain. Something could be taken.',
    ],
    choices: (g) => [
      choice('1', 'Leave a ration', '−1 ration · +2 max HP', g.state.rations > 0, 0, (s, rng) => {
        g.state.rations -= 1;
        g.state.maxHp += 2;
        g.state.hp = Math.min(g.state.maxHp, g.state.hp + 2);
        return { lines: ['You leave food for the mountain. Your step feels lighter. (+2 max HP)'], resolved: true };
      }),
      choice('2', 'Take the offering', '+1 ration · −2 HP', true, 2, (s, rng) => {
        g.state.rations += 1;
        g.hurt(2, 'the mountain’s displeasure');
        return { lines: ['You pocket the offering. The wind turns cold at your back.'], resolved: true };
      }),
      choice('3', 'Walk on', 'Nothing changes', true, 0, () => {
        return { lines: ['You nod to the shrine and keep walking.'], resolved: true };
      }),
    ],
  },

  beast: {
    name: 'The Beast of the Pass',
    intro: () => [
      'It fills the den mouth: matted fur, yellow eyes, breath like a forge.',
      'This is the thing the mountain sent you to drive out.',
    ],
    choices: (g) => [
      choice('1', 'Fight it', hasGear(g, 'knife') ? '−3 HP (knife)' : '−5 HP (bare hands)', true, hasGear(g, 'knife') ? 3 : 5, (s, rng) => {
        const cost = hasGear(g, 'knife') ? 3 : 5;
        g.hurt(cost, 'the beast of the pass');
        g.state.questDone = true;
        return { lines: ['Bloodied, the beast limps down the far side and does not come back.'], resolved: true };
      }),
      choice('2', 'Blind it with the lantern', 'Needs Lantern · 0 HP', hasGear(g, 'lantern'), 0, (s, rng) => {
        g.state.questDone = true;
        return { lines: ['You throw the lantern’s light full in its eyes. It howls and flees the pass.'], resolved: true };
      }),
      choice('3', 'Shout and hold your ground', 'It leaves: 0 HP · It charges: −3 HP', true, 3, (s, rng) => {
        if (rng.chance(0.5)) {
          g.state.questDone = true;
          return { lines: ['Your shout rolls off the stone. The beast backs away, then runs.'], resolved: true };
        }
        g.hurt(3, 'the beast of the pass');
        return { lines: ['It charges. You stand your ground, bleeding — and it is still there.'], resolved: false };
      }),
    ],
  },
};

/** The encounter definition for a kind, or null. */
export function getEncounter(kind) {
  return ENCOUNTERS[kind] ?? null;
}

export function gearName(id) {
  return GEAR_DEFS[id]?.name ?? id;
}
