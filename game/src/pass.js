// The mountain pass itself: nine connected regions on a 3x3 grid, the gates
// between them, the terrain that gates progress, the gear hidden in it, the
// seed's one quest and the encounters waiting on the trail. Pure data and
// generation — no drawing, no input. The same seed always builds the same pass.
import { REGIONS } from './config.js';
import { createRandom } from './random.js';

export const KIND = {
  WALL: 0,
  FLOOR: 1,
  TREE: 2,
  ROCK: 3,
  WATER: 4,
  BRIDGE: 5,
  CHASM: 6,
  ICE: 7,
  RUBBLE: 8,
};

/** Region rectangles: each region is 15 wide, 9 tall, with a 1-tile wall between. */
export function regionRect(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x0: col * 16, y0: row * 10, w: 15, h: 9 };
}

export function regionAt(pass, x, y) {
  if (x < 0 || y < 0 || x >= pass.cols || y >= pass.rows) return -1;
  const col = Math.min(2, Math.floor(x / 16));
  const row = Math.min(2, Math.floor(y / 10));
  const r = regionRect(row * 3 + col);
  if (x < r.x0 || x >= r.x0 + r.w || y < r.y0 || y >= r.y0 + r.h) return -1;
  return row * 3 + col;
}

function idx(pass, x, y) {
  return y * pass.cols + x;
}

function setKind(pass, x, y, kind) {
  pass.kind[idx(pass, x, y)] = kind;
}

function kindAt(pass, x, y) {
  if (x < 0 || y < 0 || x >= pass.cols || y >= pass.rows) return KIND.WALL;
  return pass.kind[idx(pass, x, y)];
}

/** A floor tile inside a region, clear of the given points, picked by the seed. */
function randomFloorTile(rng, pass, region, avoid) {
  const r = regionRect(region);
  for (let tries = 0; tries < 200; tries += 1) {
    const x = r.x0 + 1 + rng.int(r.w - 2);
    const y = r.y0 + 1 + rng.int(r.h - 2);
    if (kindAt(pass, x, y) !== KIND.FLOOR) continue;
    if (avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: r.x0 + 1, y: r.y0 + 1 };
}

export function generatePass(seed) {
  const rng = createRandom(seed);
  const cols = 47;
  const rows = 29;
  const kind = new Uint8Array(cols * rows).fill(KIND.WALL);
  const pass = { seed, cols, rows, kind, regions: [], gates: [], caches: [], wolves: [], quest: null };

  // Floors: every region's interior.
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    for (let y = r.y0; y < r.y0 + r.h; y += 1) {
      for (let x = r.x0; x < r.x0 + r.w; x += 1) setKind(pass, x, y, KIND.FLOOR);
    }
    pass.regions.push({
      id: i,
      name: REGIONS[i].name,
      theme: REGIONS[i].theme,
      desc: REGIONS[i].desc,
      dark: REGIONS[i].theme === 'caves',
      cold: REGIONS[i].theme === 'wind',
      rect: r,
    });
  }

  // Gates: one 2-tile opening in each shared wall between neighbouring regions.
  const gates = [];
  function carveGate(x1, y1, x2, y2, between, kind) {
    setKind(pass, x1, y1, kind);
    setKind(pass, x2, y2, kind);
    gates.push({ x1, y1, x2, y2, between, kind });
  }
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      // Vertical wall between (col,row) and (col+1,row).
      const wallX = (col + 1) * 16 - 1;
      const gy = row * 10 + 3;
      const a = row * 3 + col;
      const b = row * 3 + col + 1;
      // Both gates into the Summit are chasms: only a rope crosses them.
      const gateKind = b === 8 ? KIND.CHASM : KIND.FLOOR;
      carveGate(wallX, gy, wallX, gy + 1, [a, b], gateKind);
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      // Horizontal wall between (col,row) and (col,row+1).
      const wallY = (row + 1) * 10 - 1;
      const gx = col * 16 + 6;
      const a = row * 3 + col;
      const b = (row + 1) * 3 + col;
      const gateKind = b === 8 ? KIND.CHASM : KIND.FLOOR;
      carveGate(gx, wallY, gx + 1, wallY, [a, b], gateKind);
    }
  }
  pass.gates = gates;

  // --- Terrain per theme -------------------------------------------------
  function scatter(region, count, kind, avoid) {
    for (let n = 0; n < count; n += 1) {
      const t = randomFloorTile(rng, pass, region, avoid);
      setKind(pass, t.x, t.y, kind);
    }
  }
  scatter(1, 9, KIND.TREE, []); // Pine Gate
  scatter(3, 7, KIND.TREE, []); // Birch Hollow
  scatter(4, 5, KIND.ROCK, []); // Echo Caves
  scatter(5, 4, KIND.ROCK, []); // Wind Gap
  scatter(6, 6, KIND.ROCK, []); // Stone Stair
  scatter(8, 5, KIND.ROCK, []); // The Summit
  scatter(0, 3, KIND.TREE, []); // Base Camp

  // Frost Shelf: an ice field in the middle, with dry ground around it.
  {
    const r = regionRect(2);
    const cx = r.x0 + 4;
    const cy = r.y0 + 4;
    for (let y = cy - 2; y <= cy + 2; y += 1) {
      for (let x = cx - 2; x <= cx + 2; x += 1) {
        if (Math.abs(x - cx) + Math.abs(y - cy) <= 3) setKind(pass, x, y, KIND.ICE);
      }
    }
    // A frozen stream runs north-south through the shelf; one ford crosses it.
    const sx = r.x0 + 7;
    for (let y = r.y0; y < r.y0 + r.h; y += 1) setKind(pass, sx, y, KIND.WATER);
    setKind(pass, sx, r.y0 + 4, KIND.FLOOR);
    pass.ford = { x: sx, y: r.y0 + 4 };
  }

  // Cloud Lake: still water with a single narrow bridge.
  {
    const r = regionRect(7);
    const cx = r.x0 + 7;
    const cy = r.y0 + 4;
    for (let y = cy - 2; y <= cy + 2; y += 1) {
      for (let x = cx - 6; x <= cx + 6; x += 1) {
        const dx = (x - cx) / 6;
        const dy = (y - cy) / 2;
        if (dx * dx + dy * dy <= 1) setKind(pass, x, y, KIND.WATER);
      }
    }
    for (let x = cx - 6; x <= cx + 6; x += 1) setKind(pass, x, cy, KIND.BRIDGE);
  }

  // --- Fixed points -------------------------------------------------------
  const camp = { x: 3, y: 4 };
  const waystone = { x: 6, y: 2 };
  pass.campfire = camp;
  pass.waystone = waystone;
  pass.start = { x: 2, y: 2 };
  pass.ledge = { x: 7, y: 24 }; // Stone Stair: the loose ledge.
  pass.shrine = { x: 7, y: 14 }; // Birch Hollow: a small shrine.
  // The trail's fixed points are always open ground, whatever the scatter did.
  for (const p of [camp, waystone, pass.start, pass.ledge, pass.shrine, pass.ford]) {
    setKind(pass, p.x, p.y, KIND.FLOOR);
  }

  // --- Gear caches ---------------------------------------------------------
  const avoid = [camp, waystone, pass.start, pass.ledge, pass.shrine, pass.ford];
  function cache(gear, region) {
    const t = randomFloorTile(rng, pass, region, avoid);
    const c = { gear, x: t.x, y: t.y, taken: false };
    pass.caches.push(c);
    avoid.push(t);
    return c;
  }
  cache('rope', 1);
  cache('lantern', 3);
  cache('knife', 2);
  cache('crampons', 6);
  cache('cloak', 7);

  // --- Wolves --------------------------------------------------------------
  pass.wolves = [
    { x: 26, y: 4, alive: true },
    { x: 26, y: 14, alive: true },
    { x: 18, y: 21, alive: true },
  ];
  for (const wolf of pass.wolves) setKind(pass, wolf.x, wolf.y, KIND.FLOOR);

  // --- The seed's one quest --------------------------------------------------
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const summit = regionRect(8);
  const quest = { type: questType, target: null, done: false };
  if (questType === 'relic') {
    quest.target = { x: summit.x0 + 12, y: summit.y0 + 4, glyph: '*', label: 'the Sunken Bell' };
  } else if (questType === 'curse') {
    quest.target = { x: summit.x0 + 7, y: summit.y0 + 1, glyph: 'A', label: 'the black altar' };
    cache('charm', 4);
  } else {
    quest.target = { x: summit.x0 + 7, y: summit.y0 + 2, glyph: 'M', label: 'the beast’s den' };
  }
  setKind(pass, quest.target.x, quest.target.y, KIND.FLOOR);
  const place = `Region 9 — ${REGIONS[8].name}`;
  quest.title = { relic: 'Recover the Sunken Bell', curse: 'Break the Curse of the Old Shrine', beast: 'Drive Out the Beast of the Pass' }[questType];
  quest.verb = {
    relic: 'Take the bell, then come home to the hearth.',
    curse: 'Carry the Sunward Charm to the black altar, then come home.',
    beast: 'Drive the beast from its den, then come home to the hearth.',
  }[questType];
  quest.clue = {
    relic: `The bell sleeps in ${place}, east wall, behind the white birch.`,
    curse: `The black altar stands in ${place}. Only the Sunward Charm, hidden in the Echo Caves, can break it.`,
    beast: `The beast dens in ${place}, north wall. A bright light sends it running.`,
  }[questType];
  pass.quest = quest;

  return pass;
}

/** Breadth-first search over walkable tiles. Returns the steps from `from`
 * (excluded) to `to` (included), or null when unreachable. `canEnter` decides
 * whether a tile may be stepped on. */
export function findPath(pass, from, to, canEnter) {
  if (from.x === to.x && from.y === to.y) return [];
  const key = (x, y) => y * pass.cols + x;
  const seen = new Set([key(from.x, from.y)]);
  const prev = new Map();
  const queue = [{ x: from.x, y: from.y }];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= pass.cols || ny >= pass.rows) continue;
      if (seen.has(key(nx, ny))) continue;
      if (dx !== 0 && dy !== 0) {
        // No cutting corners through a wall.
        if (!canEnter(cur.x + dx, cur.y) && !canEnter(cur.x, cur.y + dy)) continue;
      }
      if (!canEnter(nx, ny)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      if (nx === to.x && ny === to.y) {
        const path = [];
        let step = { x: nx, y: ny };
        while (!(step.x === from.x && step.y === from.y)) {
          path.unshift(step);
          step = prev.get(key(step.x, step.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Steps to the nearest tile adjacent to `target` (the target itself is solid). */
export function findPathToAdjacent(pass, from, target, canEnter) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let best = null;
  for (const [dx, dy] of dirs) {
    const nx = target.x + dx;
    const ny = target.y + dy;
    if (!canEnter(nx, ny)) continue;
    const path = findPath(pass, from, { x: nx, y: ny }, canEnter);
    if (path !== null && (best === null || path.length < best.length)) best = path;
  }
  return best;
}
