// Starlight Survey: the rules. One game object holds the whole state —
// the screen (title / playing / win / over), the resources, the ship's log,
// the scan in progress, the solar flare cycle and the win/lose checks.
import { SITES, HOME, buildSector, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createShip, updateShip, distance, SHIP_RADIUS } from './ship.js';
import { sfx, unlockAudio, setMuted } from './audio.js';

export const SCAN_RANGE_PAD = 150;   // scan reach beyond a site's edge
export const SCAN_SECONDS = 2.5;
const REFUEL_RANGE = 260;            // refuel near Aurora Gate
const REFUEL_RATE = 9;               // fuel per second while docked close
const FLARE_CYCLE = 55;              // seconds between flares
const FLARE_WARN = 5;                // seconds of warning before one hits
const FLARE_LENGTH = 8;              // seconds a flare burns
const FLARE_HULL_DRAIN = 0.9;        // hull % per second, unshielded
const ASTEROID_DAMAGE = 8;
const POD_PICKUP_RANGE = 34;

const RESOURCE_NAMES = { he3: 'HELIUM-3', ti: 'TITANIUM', ex: 'EXOTIC' };

export function createGame() {
  const sector = buildSector();
  const game = {
    screen: 'title',           // title | playing | win | over
    time: 0,                   // seconds since launch
    flareTimer: 34,            // first flare arrives after 34 s
    flare: 'calm',             // calm | warning | burning
    overReason: '',
    ship: createShip(HOME.x + 150, HOME.y + 40),
    resources: { he3: 0, ti: 0, ex: 0 },
    surveyed: new Set(),
    log: [],
    scan: null,                // { site, progress } while scanning
    particles: [],
    flash: 0,                  // red damage flash, 0..1
    sector,
    muted: false,
  };
  return game;
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLog(game, text) {
  game.log.unshift({ time: formatClock(game.time), text });
  if (game.log.length > 9) game.log.length = 9;
}

export function surveyedCount(game) {
  return game.surveyed.size;
}

export function scanRangeOf(site) {
  return site.radius + SCAN_RANGE_PAD;
}

export function nearestSiteInRange(game, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const site of SITES) {
    const d = distance(x, y, site.x, site.y);
    if (d <= scanRangeOf(site) && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

function siteInScanRange(game, site) {
  return distance(game.ship.x, game.ship.y, site.x, site.y) <= scanRangeOf(site);
}

export function startScan(game, site) {
  if (!site || game.surveyed.has(site.id)) return false;
  if (!siteInScanRange(game, site)) return false;
  if (game.scan && game.scan.site.id === site.id) return true;
  game.scan = { site, progress: game.scan && game.scan.site.id === site.id ? game.scan.progress : 0 };
  sfx.scanStart();
  return true;
}

function completeScan(game) {
  const site = game.scan.site;
  game.scan = null;
  game.surveyed.add(site.id);
  const gained = [];
  for (const key of ['he3', 'ti', 'ex']) {
    const amount = site.yield[key];
    if (amount > 0) {
      game.resources[key] += amount;
      gained.push(`+${amount} ${RESOURCE_NAMES[key]}`);
    }
  }
  addLog(game, `Scanned ${site.name}: ${site.kind.toLowerCase()}, ${site.note} — ${gained.join(', ')}`);
  burst(game, site.x, site.y, site.color, 26);
  sfx.scanDone();
  if (game.surveyed.size === SITES.length) {
    game.screen = 'win';
    sfx.win();
    addLog(game, 'All six sites surveyed. Sector complete — return to Aurora Gate a hero.');
  }
}

export function burst(game, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 140;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.6 + Math.random() * 0.7,
      maxLife: 1.3,
      color,
      r: 1.5 + Math.random() * 2.5,
    });
  }
}

function damageHull(game, amount, reason) {
  const now = game.time;
  if (now < game.ship.invulnerableUntil) return;
  game.ship.hull = Math.max(0, game.ship.hull - amount);
  game.ship.invulnerableUntil = now + 1;
  game.flash = 1;
  burst(game, game.ship.x, game.ship.y, '#ff5a3c', 18);
  sfx.thud();
  addLog(game, `Hull hit (${reason}) — hull ${Math.round(game.ship.hull)}%`);
  if (game.ship.hull <= 0) {
    game.screen = 'over';
    game.overReason = 'HULL BREACH — the survey ship broke apart among the stars.';
    sfx.lose();
  }
}

function updateFlare(game, dt) {
  game.flareTimer -= dt;
  if (game.flare === 'calm' && game.flareTimer <= FLARE_WARN && game.flareTimer > 0) {
    game.flare = 'warning';
    sfx.flare();
    addLog(game, 'WARNING: solar flare inbound — shelter near Aurora Gate!');
  } else if (game.flare === 'warning' && game.flareTimer <= 0) {
    game.flare = 'burning';
    game.flareTimer = FLARE_LENGTH;
    addLog(game, 'Solar flare burning — hull taking damage outside the gate shield.');
  } else if (game.flare === 'burning') {
    const nearGate = distance(game.ship.x, game.ship.y, HOME.x, HOME.y) <= 420;
    if (!nearGate) {
      game.ship.hull = Math.max(0, game.ship.hull - FLARE_HULL_DRAIN * dt);
      if (game.ship.hull <= 0) {
        game.screen = 'over';
        game.overReason = 'SOLAR FLARE — the storm burned through the hull.';
        sfx.lose();
        return;
      }
    }
    if (game.flareTimer <= 0) {
      game.flare = 'calm';
      game.flareTimer = FLARE_CYCLE;
      addLog(game, 'Flare passed. The sector is quiet again.');
    }
  }
}

function updateAsteroids(game, dt) {
  for (const rock of game.sector.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    // Rocks drift and wrap around the belt instead of leaving the sector.
    if (rock.x < 0) rock.x += WORLD_WIDTH;
    if (rock.x > WORLD_WIDTH) rock.x -= WORLD_WIDTH;
    if (rock.y < 0) rock.y += WORLD_HEIGHT;
    if (rock.y > WORLD_HEIGHT) rock.y -= WORLD_HEIGHT;

    const d = distance(game.ship.x, game.ship.y, rock.x, rock.y);
    if (d < rock.r + SHIP_RADIUS - 2) {
      // Bounce off and take a hit.
      const nx = (game.ship.x - rock.x) / (d || 1);
      const ny = (game.ship.y - rock.y) / (d || 1);
      game.ship.vx = nx * 160 + rock.vx;
      game.ship.vy = ny * 160 + rock.vy;
      game.ship.x = rock.x + nx * (rock.r + SHIP_RADIUS);
      game.ship.y = rock.y + ny * (rock.r + SHIP_RADIUS);
      damageHull(game, ASTEROID_DAMAGE, 'asteroid collision');
    }
  }
}

function updatePods(game) {
  for (const pod of game.sector.pods) {
    if (pod.taken) continue;
    pod.pulse += 0.05;
    if (distance(game.ship.x, game.ship.y, pod.x, pod.y) < POD_PICKUP_RANGE) {
      pod.taken = true;
      game.resources[pod.kind] += pod.amount;
      addLog(game, `Salvage pod recovered: +${pod.amount} ${RESOURCE_NAMES[pod.kind]}`);
      burst(game, pod.x, pod.y, '#ffd76a', 14);
      sfx.pickup();
    }
  }
}

export function launchGame(game) {
  if (game.screen !== 'title') return;
  game.screen = 'playing';
  game.time = 0;
  addLog(game, 'Launched from Aurora Gate. Survey all six sites.');
  addLog(game, 'WASD thrust • click waypoint • E scan.');
  unlockAudio();
  sfx.click();
}

export function restartGame(game) {
  const fresh = createGame();
  fresh.screen = 'playing';
  fresh.time = 0;
  Object.assign(game, fresh);
  addLog(game, 'Launched from Aurora Gate. Survey all six sites.');
}

export function handleAction(game, action) {
  if (action === 'mute') {
    game.muted = !game.muted;
    setMuted(game.muted);
    return;
  }
  if (game.screen === 'title' && action === 'confirm') {
    launchGame(game);
    return;
  }
  if ((game.screen === 'win' || game.screen === 'over') && action === 'restart') {
    restartGame(game);
    return;
  }
  if (game.screen === 'playing' && action === 'scan') {
    const site = nearestSiteInRange(game, game.ship.x, game.ship.y);
    if (site && !game.surveyed.has(site.id)) startScan(game, site);
  }
}

export function handleClick(game, screenX, screenY, camera) {
  if (game.screen === 'title') {
    launchGame(game);
    return;
  }
  if (game.screen === 'win' || game.screen === 'over') return;
  const worldX = screenX + camera.x;
  const worldY = screenY + camera.y;
  // A click on a site within scan reach starts a scan; anywhere else
  // sets an autopilot waypoint.
  for (const site of SITES) {
    if (distance(worldX, worldY, site.x, site.y) <= site.radius + 30
      && siteInScanRange(game, site) && !game.surveyed.has(site.id)) {
      startScan(game, site);
      return;
    }
  }
  game.ship.waypoint = { x: worldX, y: worldY };
  sfx.click();
}

export function updateGame(game, input, dt) {
  if (game.screen !== 'playing') {
    // The title screen still drifts the starfield; particles fade.
    game.time += dt;
    updateParticles(game, dt);
    return;
  }
  game.time += dt;

  updateShip(game.ship, input, dt, game.time);

  // Refuel slowly when holding close to Aurora Gate.
  if (distance(game.ship.x, game.ship.y, HOME.x, HOME.y) <= REFUEL_RANGE) {
    game.ship.fuel = Math.min(100, game.ship.fuel + REFUEL_RATE * dt);
  }
  if (game.ship.fuel <= 0 && game.ship.vx * game.ship.vx + game.ship.vy * game.ship.vy < 400) {
    game.screen = 'over';
    game.overReason = 'OUT OF FUEL — the ship drifts, dark, far from Aurora Gate.';
    sfx.lose();
    return;
  }

  // A scan only advances while the ship holds its position in range.
  if (game.scan) {
    if (siteInScanRange(game, game.scan.site)) {
      game.scan.progress += dt / SCAN_SECONDS;
      if (game.scan.progress >= 1) completeScan(game);
    }
  }

  updateFlare(game, dt);
  updateAsteroids(game, dt);
  updatePods(game);
  updateParticles(game, dt);
  game.flash = Math.max(0, game.flash - dt * 2);
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}
