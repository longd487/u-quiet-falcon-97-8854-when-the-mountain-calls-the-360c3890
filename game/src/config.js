// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. The map is a 47x29 tile grid on the left, the
// run panel lives on the right, and a credits line runs along the bottom.

export const FIELD = { width: 1280, height: 720 };

export const MAP = { cols: 47, rows: 29, x: 24, y: 56, cellW: 17, cellH: 20, font: 19 };
export const PANEL = { x: 852, width: 404, top: 56 };

export const FONT = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace';

export const PALETTE = {
  backdrop: '#0b0f14',
  panel: '#12181f',
  panelEdge: '#2a3542',
  text: '#d7dee8',
  muted: '#7d8aa0',
  dim: '#556274',
  accent: '#e8b34b',
  player: '#ffd166',
  danger: '#e5534b',
  good: '#7bc96f',
  water: '#2f6f8f',
  ice: '#9fd8e8',
  wall: '#4a5568',
  floor: '#1a2230',
  tree: '#4e9a51',
  birch: '#c8d6a0',
  rock: '#6b7280',
  chasm: '#05070a',
  rubble: '#e0a030',
  shrine: '#c084fc',
  gold: '#f2c94c',
  beast: '#ef4444',
  wolf: '#b0b8c8',
  title: '#f5d67b',
};

export const CREDITS =
  'Art: original ASCII — When the Mountain Calls (2026) · No external assets · Plain JS, no libraries';

/** The nine regions of the pass, row-major over a 3x3 grid. */
export const REGIONS = [
  { name: 'Base Camp', theme: 'camp', desc: 'A hearth, a waystone, and the way home.' },
  { name: 'Pine Gate', theme: 'pine', desc: 'Tall pines crowd the trail.' },
  { name: 'Frost Shelf', theme: 'frost', desc: 'An ice field bars the short way.' },
  { name: 'Birch Hollow', theme: 'birch', desc: 'White birches; a small shrine stands here.' },
  { name: 'Echo Caves', theme: 'caves', desc: 'Dark past the mouth. Bring a light.' },
  { name: 'Wind Gap', theme: 'wind', desc: 'The wind cuts through everything.' },
  { name: 'Stone Stair', theme: 'stair', desc: 'Loose rock underfoot; a ledge waits.' },
  { name: 'Cloud Lake', theme: 'lake', desc: 'Still water, one narrow bridge.' },
  { name: 'The Summit', theme: 'summit', desc: 'Where the mountain keeps what it is owed.' },
];

export const QUESTS = {
  relic: {
    title: 'Recover the Sunken Bell',
    verb: 'Take the bell, then come home to the hearth.',
    target: 'the Sunken Bell',
    clue: (place) => `The bell sleeps in ${place}, east wall, behind the white birch.`,
  },
  curse: {
    title: 'Break the Curse of the Old Shrine',
    verb: 'Carry the Sunward Charm to the black altar, then come home.',
    target: 'the black altar',
    clue: (place) => `The black altar stands in ${place}. Only the Sunward Charm, hidden in the Echo Caves, can break it.`,
  },
  beast: {
    title: 'Drive Out the Beast of the Pass',
    verb: 'Drive the beast from its den, then come home to the hearth.',
    target: 'the beast’s den',
    clue: (place) => `The beast dens in ${place}, north wall. A bright light sends it running.`,
  },
};

export const GEAR_DEFS = {
  rope: { name: 'Rope', glyph: '%', blurb: 'Crosses a chasm.' },
  lantern: { name: 'Lantern', glyph: '%', blurb: 'Lights the dark; blinds the beast.' },
  crampons: { name: 'Crampons', glyph: '%', blurb: 'Walks the ice.' },
  cloak: { name: 'Warm Cloak', glyph: '%', blurb: 'Turns the cold wind.' },
  knife: { name: 'Hunting Knife', glyph: '%', blurb: 'Fights cost less.' },
  charm: { name: 'Sunward Charm', glyph: '%', blurb: 'Breaks the curse.' },
};

export const PLAYER_HP = 10;
export const START_RATIONS = 2;

/** How far the eye reaches in the dark caves and in the storm, in tiles. */
export const DARK_RADIUS = 3;
export const STORM_RADIUS = 6;
