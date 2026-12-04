// Starlight Survey: bootstrap, game loop, camera and screenshot modes.
// `?shot=start|play|scan|win` stages a deterministic scene for screenshots:
// the game itself never reads the network and every shot is a real render
// of its own code.
import { createGame, updateGame, handleAction, handleClick, launchGame, startScan, addLog } from './game.js';
import { createCamera, updateCamera, render, VIEW_W, VIEW_H } from './render.js';
import { createInput } from './input.js';
import { SITES, HOME } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = createGame();
const camera = createCamera();
let lastTime = performance.now();
let shotReady = false;

const input = createInput(canvas, {
  onAction(action) {
    if (action === 'confirm' && game.screen === 'title') launchGame(game);
    else handleAction(game, action);
  },
  onClick(screenX, screenY) {
    // Mouse coordinates arrive in CSS pixels; the canvas is 1280x720.
    const rect = canvas.getBoundingClientRect();
    const x = (screenX / rect.width) * VIEW_W;
    const y = (screenY / rect.height) * VIEW_H;
    handleClick(game, x, y, camera);
  },
});

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - lastTime) / 1000));
  lastTime = now;
  const time = now / 1000;

  updateGame(game, input, dt);
  updateCamera(camera, game.ship);
  render(ctx, game, camera, time);

  if (game.screen === 'playing') {
    setStatus(`Surveyed ${game.surveyed.size} of 6 sites. Fuel ${Math.round(game.ship.fuel)} percent, hull ${Math.round(game.ship.hull)} percent.`);
  }

  if (!shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// ---- Screenshot staging -------------------------------------------------
// Each mode sets the game up exactly as a player would reach it, then lets
// the normal loop render it. Used only by ?shot=…; normal play ignores it.
function stageShot(mode) {
  const byId = (id) => SITES.find((s) => s.id === id);
  game.shotMode = mode;
  if (mode === 'start') {
    game.screen = 'title';
    // Park the ship so Aurora Gate sits just off the left edge: the title
    // text stays clean while a little of the station still shows.
    game.ship.x = HOME.x + 780;
    game.ship.y = HOME.y - 100;
  } else if (mode === 'play') {
    launchGame(game);
    const halcyon = byId('halcyon');
    game.ship.x = halcyon.x - 260;
    game.ship.y = halcyon.y - 120;
    game.ship.vx = 120;
    game.ship.vy = 40;
    game.ship.angle = Math.atan2(40, 120);
    game.ship.thrusting = true;
    game.ship.flame = 1;
    game.ship.fuel = 78;
    game.ship.hull = 92;
    game.resources = { he3: 24, ti: 18, ex: 1 };
    game.surveyed.add('ember');
    game.surveyed.add('glacier');
    game.time = 187;
    addLog(game, 'Scanned GLACIER-7: ice world, frozen seas, titanium ridges — +10 HELIUM-3, +12 TITANIUM');
    addLog(game, 'Scanned EMBER-9: ember world, molten plains, helium-3 vents — +14 HELIUM-3, +6 TITANIUM');
    addLog(game, 'Salvage pod recovered: +5 TITANIUM');
    game.ship.waypoint = { x: halcyon.x, y: halcyon.y };
  } else if (mode === 'scan') {
    launchGame(game);
    const pelagia = byId('pelagia');
    game.ship.x = pelagia.x - 190;
    game.ship.y = pelagia.y - 60;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = Math.atan2(pelagia.y - game.ship.y, pelagia.x - game.ship.x);
    game.ship.fuel = 64;
    game.ship.hull = 88;
    game.resources = { he3: 38, ti: 30, ex: 3 };
    game.surveyed.add('ember');
    game.surveyed.add('glacier');
    game.surveyed.add('halcyon');
    game.surveyed.add('relic');
    game.time = 402;
    addLog(game, 'Scanned RELIC STATION: derelict station, dead crew decks — +16 TITANIUM, +1 EXOTIC');
    addLog(game, 'Scanned HALCYON: ringed gas giant, storm bands — +8 HELIUM-3, +4 TITANIUM, +2 EXOTIC');
    addLog(game, 'Scanned GLACIER-7: ice world, frozen seas — +10 HELIUM-3, +12 TITANIUM');
    startScan(game, pelagia);
    if (game.scan) game.scan.progress = 0.55;
  } else if (mode === 'win') {
    launchGame(game);
    game.resources = { he3: 54, ti: 62, ex: 5 };
    for (const site of SITES) game.surveyed.add(site.id);
    game.time = 623;
    addLog(game, 'Scanned PELAGIA: ocean world, endless shallows — +12 HELIUM-3, +8 TITANIUM');
    addLog(game, 'Scanned KESTREL BELT: asteroid field, tumbling rock — +10 TITANIUM, +2 EXOTIC');
    addLog(game, 'Scanned RELIC STATION: derelict station — +16 TITANIUM, +1 EXOTIC');
    addLog(game, 'All six sites surveyed. Sector complete — return to Aurora Gate a hero.');
    game.screen = 'win';
    // Park the ship in a quiet stretch of the sector (upper middle, far
    // from the belt) so drifting rocks never sit behind the victory text.
    game.ship.x = 2500;
    game.ship.y = 350;
  }
  // Centre the camera on the staged ship before the first frame.
  camera.x = game.ship.x - VIEW_W / 2;
  camera.y = game.ship.y - VIEW_H / 2;
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

// Debug handle for play-testing and screenshots (state checks only).
window.__game = game;
window.__shotReady = false;

requestAnimationFrame(frame);
