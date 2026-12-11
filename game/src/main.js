// Boot and the one loop: the game is turn-based, so a frame only repaints
// when the state changed (or the title prompt blinks). Screens: title, play,
// an encounter dialog, and the run's end.
//
// ?seed=N fixes the pass. ?shot=start|encounter|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createGame, SCREEN_TITLE, SCREEN_OVER } from './game.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let game = createGame(seed);
const renderer = createRenderer(canvas);
let blinkOn = true;
let dirty = true;

function announce(message) {
  status.textContent = message;
}

function draw() {
  renderer.draw(game, blinkOn);
  dirty = false;
}

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput({
    move(dx, dy) {
      if (game.state.screen === 'play') {
        game.move(dx, dy);
        dirty = true;
      }
    },
    choose(key) {
      if (game.state.screen === 'dialog') {
        game.choose(key);
        dirty = true;
      }
    },
    confirm() {
      if (game.state.screen === SCREEN_TITLE) {
        game.start();
        announce(`Playing. Quest: ${game.state.pass.quest.title}`);
        dirty = true;
      }
    },
    restart() {
      const next = Math.floor(Math.random() * 4294967296);
      game = createGame(next);
      announce('A new pass. Press Enter to begin.');
      dirty = true;
    },
    wait() {
      if (game.state.screen === 'play') {
        game.wait();
        dirty = true;
      }
    },
  });

  announce('When the Mountain Calls. Press Enter to begin.');
  setInterval(() => {
    blinkOn = !blinkOn;
    if (game.state.screen === SCREEN_TITLE) dirty = true;
  }, 500);
  function frame() {
    requestAnimationFrame(frame);
    if (dirty) draw();
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
