// Drawing only: the game's state in, pixels out. The 1280x720 playfield is
// scaled to fit the window and centred. The map is ASCII glyphs on a grid on
// the left; the run panel — seed, region, quest, clue, gear, health, log —
// lives on the right; a credits line runs along the bottom, on every screen,
// so every screenshot carries it.
import { FIELD, MAP, PANEL, FONT, PALETTE, CREDITS, DARK_RADIUS, STORM_RADIUS } from './config.js';
import { regionAt, KIND } from './pass.js';
import { SCREEN_TITLE, SCREEN_DIALOG, SCREEN_OVER } from './game.js';

export const SCREEN_PLAY = 'play';

const GEAR_LABELS = {
  rope: 'Rope — crosses a chasm',
  lantern: 'Lantern — lights the dark',
  crampons: 'Crampons — walks the ice',
  cloak: 'Warm Cloak — turns the cold',
  knife: 'Hunting Knife — fights cost less',
  charm: 'Sunward Charm — breaks the curse',
  bell: 'Sunken Bell — the quest, carried home',
};
const GEAR_ORDER = ['rope', 'lantern', 'crampons', 'cloak', 'knife', 'charm', 'bell'];

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length + word.length + 1 > maxChars && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = line === '' ? word : `${line} ${word}`;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function font(size, bold) {
    const key = `${bold ? '700 ' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function tileLook(game, x, y) {
    const { pass } = game.state;
    const kind = pass.kind[y * pass.cols + x];
    let bg = PALETTE.floor;
    let glyph = '.';
    let color = '#2e3a4d';
    if (kind === KIND.WALL) { bg = '#141a24'; glyph = '#'; color = PALETTE.wall; }
    else if (kind === KIND.TREE) {
      const region = regionAt(pass, x, y);
      glyph = 'T';
      color = pass.regions[region]?.theme === 'birch' ? PALETTE.birch : PALETTE.tree;
    }
    else if (kind === KIND.ROCK) { glyph = 'O'; color = PALETTE.rock; }
    else if (kind === KIND.WATER) { bg = '#12303f'; glyph = '~'; color = PALETTE.water; }
    else if (kind === KIND.BRIDGE) { bg = '#241d12'; glyph = '='; color = '#c8a86a'; }
    else if (kind === KIND.CHASM) { bg = PALETTE.chasm; glyph = ' '; color = PALETTE.chasm; }
    else if (kind === KIND.ICE) { bg = '#16303a'; glyph = ','; color = PALETTE.ice; }
    else if (kind === KIND.RUBBLE) { glyph = 'X'; color = PALETTE.rubble; }

    // Special points draw over the floor.
    const { state } = game;
    if (pass.campfire.x === x && pass.campfire.y === y) { glyph = 'H'; color = PALETTE.accent; }
    else if (pass.waystone.x === x && pass.waystone.y === y) { glyph = '?'; color = PALETTE.muted; }
    else if (pass.ford.x === x && pass.ford.y === y) { glyph = '='; color = PALETTE.water; }
    else if (pass.ledge.x === x && pass.ledge.y === y) { glyph = '^'; color = PALETTE.rubble; }
    else if (pass.shrine.x === x && pass.shrine.y === y) { glyph = 's'; color = PALETTE.shrine; }
    else {
      const cache = pass.caches.find((c) => c.x === x && c.y === y && !c.taken);
      if (cache) { glyph = '%'; color = PALETTE.gold; }
      else if (!state.questDone && pass.quest.target.x === x && pass.quest.target.y === y) {
        glyph = pass.quest.target.glyph;
        color = pass.quest.type === 'beast' ? PALETTE.beast : pass.quest.type === 'curse' ? PALETTE.shrine : PALETTE.gold;
      }
    }
    for (const wolf of pass.wolves) {
      if (wolf.alive && wolf.x === x && wolf.y === y) { glyph = 'w'; color = PALETTE.wolf; }
    }
    if (state.player.x === x && state.player.y === y) { glyph = '@'; color = PALETTE.player; }
    return { bg, glyph, color };
  }

  function visibleRadius(game) {
    const { state } = game;
    const region = regionAt(state.pass, state.player.x, state.player.y);
    if (region >= 0 && state.pass.regions[region].dark && !game.hasGear('lantern')) return DARK_RADIUS;
    if (state.storm && !game.hasGear('lantern')) return STORM_RADIUS;
    return Infinity;
  }

  function drawMap(game) {
    const { state } = game;
    const { pass } = state;
    const radius = visibleRadius(game);
    context.textBaseline = 'middle';
    for (let y = 0; y < pass.rows; y += 1) {
      for (let x = 0; x < pass.cols; x += 1) {
        const px = MAP.x + x * MAP.cellW;
        const py = MAP.y + y * MAP.cellH;
        const dist = Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y));
        if (dist > radius) {
          context.fillStyle = PALETTE.backdrop;
          context.fillRect(px, py, MAP.cellW, MAP.cellH);
          continue;
        }
        const look = tileLook(game, x, y);
        context.fillStyle = look.bg;
        context.fillRect(px, py, MAP.cellW, MAP.cellH);
        if (look.glyph !== ' ') {
          context.font = font(MAP.font, look.glyph === '@');
          context.fillStyle = look.color;
          context.textAlign = 'center';
          context.fillText(look.glyph, px + MAP.cellW / 2, py + MAP.cellH / 2 + 1);
        }
      }
    }
    // Region numbers, small, in each region's top-left corner.
    context.font = font(12, false);
    context.textAlign = 'left';
    for (let i = 0; i < 9; i += 1) {
      const r = pass.regions[i].rect;
      const px = MAP.x + r.x0 * MAP.cellW + 3;
      const py = MAP.y + r.y0 * MAP.cellH + 11;
      const dist = Math.max(Math.abs(r.x0 - state.player.x), Math.abs(r.y0 - state.player.y));
      if (dist > radius + 8) continue;
      context.fillStyle = 'rgba(125,138,160,0.55)';
      context.fillText(String(i + 1), px, py);
    }
  }

  function drawTopBar(game) {
    const { state } = game;
    text('WHEN THE MOUNTAIN CALLS', 24, 34, 22, PALETTE.title, 'left', true);
    text(`SEED ${state.seed}  ·  TURN ${state.turns}`, FIELD.width - 24, 32, 16, PALETTE.muted, 'right');
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(24, 46, FIELD.width - 48, 1);
  }

  function drawCredits() {
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(24, 648, FIELD.width - 48, 1);
    text(CREDITS, FIELD.width / 2, 676, 14, PALETTE.muted, 'center');
  }

  function drawPanel(game) {
    const { state } = game;
    const { pass } = state;
    const x = PANEL.x;
    const w = PANEL.width;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, PANEL.top, w, 580);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, PANEL.top + 0.5, w, 580);

    let y = PANEL.top + 26;
    const pad = 16;

    function header(label) {
      text(label, x + pad, y, 13, PALETTE.accent, 'left', true);
      y += 18;
    }
    function body(lines, size, color) {
      for (const line of lines) {
        text(line, x + pad, y, size, color, 'left');
        y += size + 4;
      }
      y += 4;
    }

    const region = regionAt(pass, state.player.x, state.player.y);
    // On a gate between regions, name the region just left.
    const shownRegion = region >= 0 ? region : state.lastRegion;
    const regionName = pass.regions[shownRegion].name;
    header('REGION');
    text(`${shownRegion + 1} / 9 — ${regionName}`, x + pad, y, 19, PALETTE.text, 'left', true);
    y += 26;

    header('QUEST');
    body(wrap(pass.quest.title, 40), 17, PALETTE.text);
    body(wrap(pass.quest.verb, 42), 14, PALETTE.muted);

    header('CLUE');
    body(wrap(pass.quest.clue, 42), 14, PALETTE.text);

    header('GEAR');
    for (const id of GEAR_ORDER) {
      if (id === 'charm' && pass.quest.type !== 'curse') continue;
      if (id === 'bell' && pass.quest.type !== 'relic') continue;
      const owned = state.gear.includes(id);
      text(owned ? `✓ ${GEAR_LABELS[id]}` : `· ${GEAR_LABELS[id].split(' — ')[0]}`, x + pad, y, 14, owned ? PALETTE.text : PALETTE.dim, 'left');
      y += 18;
    }
    text(`Rations × ${state.rations}`, x + pad, y, 14, PALETTE.text, 'left');
    y += 14;

    header('HEALTH');
    text(`HP ${state.hp} / ${state.maxHp}`, x + pad, y, 16, state.hp <= 3 ? PALETTE.danger : PALETTE.text, 'left', true);
    y += 20;
    for (let i = 0; i < state.maxHp; i += 1) {
      context.fillStyle = i < state.hp ? '#7bc96f' : '#2a3542';
      context.fillRect(x + pad + i * 18, y, 14, 12);
    }
    y += 24;

    text(`TURNS ${state.turns}   ·   REGIONS ${state.visited.size} / 9`, x + pad, y, 14, PALETTE.muted, 'left');
    y += 18;
    if (state.storm) {
      text('STORM — the pass has changed', x + pad, y, 14, PALETTE.danger, 'left', true);
      y += 18;
    }

    header('LOG');
    const tail = state.log.slice(-3);
    for (const line of tail) {
      if (y > PANEL.top + 572) break;
      body(wrap(line, 42), 13, PALETTE.muted);
    }
  }

  function drawBox(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5,8,12,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    return { x, y, width, height };
  }

  function drawDialog(game) {
    const { dialog } = game.state;
    if (!dialog) return;
    const intro = dialog.def.intro(game);
    const height = 118 + intro.length * 26 + dialog.choices.length * 34 + 46;
    const box = drawBox(780, height);
    const cx = box.x + 40;
    let y = box.y + 62;
    text(dialog.def.name, FIELD.width / 2, y, 28, PALETTE.accent, 'center', true);
    y += 48;
    for (const line of intro) {
      text(line, FIELD.width / 2, y, 17, PALETTE.text, 'center');
      y += 26;
    }
    y += 14;
    for (const c of dialog.choices) {
      const label = `[${c.key}] ${c.label}`;
      text(label, cx, y, 19, c.can ? PALETTE.text : PALETTE.dim, 'left', true);
      const lx = cx + context.measureText(label).width + 12;
      text(`— ${c.detail}${c.can ? '' : '  (you lack this)'}`, lx, y, 16, c.can ? PALETTE.muted : PALETTE.dim, 'left');
      y += 34;
    }
    y += 8;
    text('Press 1, 2 or 3 — the choice changes how this ends.', FIELD.width / 2, y, 15, PALETTE.muted, 'center');
  }

  function drawTitle(game, blinkOn) {
    const { state } = game;
    const box = drawBox(860, 470);
    let y = box.y + 84;
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, y, 42, PALETTE.title, 'center', true);
    y += 44;
    text('An ASCII roguelike in nine regions. One adventurer. One quest.', FIELD.width / 2, y, 17, PALETTE.muted, 'center');
    y += 44;
    text(`Seed ${state.seed}`, FIELD.width / 2, y, 17, PALETTE.text, 'center');
    y += 30;
    text(`Quest: ${state.pass.quest.title}`, FIELD.width / 2, y, 19, PALETTE.accent, 'center', true);
    y += 30;
    for (const line of wrap(state.pass.quest.clue, 62)) {
      text(line, FIELD.width / 2, y, 16, PALETTE.text, 'center');
      y += 24;
    }
    y += 16;
    text('Move: arrows or WASD (QEZC diagonals) · Choose: 1 2 3 · New run: R', FIELD.width / 2, y, 15, PALETTE.muted, 'center');
    y += 40;
    if (blinkOn) text('Press Enter to begin', FIELD.width / 2, y, 20, PALETTE.gold, 'center', true);
  }

  function drawOver(game) {
    const { outcome } = game.state;
    if (!outcome) return;
    const box = drawBox(860, 500);
    let y = box.y + 78;
    text(outcome.title, FIELD.width / 2, y, 36, outcome.win ? PALETTE.title : PALETTE.danger, 'center', true);
    y += 48;
    for (const line of outcome.lines) {
      text(line, FIELD.width / 2, y, 18, PALETTE.text, 'center');
      y += 28;
    }
    y += 20;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(box.x + 60, y, box.width - 120, 1);
    y += 34;
    for (const line of outcome.report) {
      text(line, FIELD.width / 2, y, 16, PALETTE.muted, 'center');
      y += 26;
    }
    y += 24;
    text('Press R for a new run', FIELD.width / 2, y, 18, PALETTE.gold, 'center', true);
  }

  function draw(game, blinkOn) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTopBar(game);
    drawMap(game);
    drawPanel(game);
    drawCredits();
    if (game.state.screen === SCREEN_TITLE) drawTitle(game, blinkOn);
    else if (game.state.screen === SCREEN_DIALOG) drawDialog(game);
    else if (game.state.screen === SCREEN_OVER) drawOver(game);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
