// All drawing: the sector, the ship, the HUD, the log, the screens.
// Screen space is always the 1280x720 canvas; the world is drawn through
// a camera that follows the ship.
import { SITES, HOME, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { SHIP_RADIUS } from './ship.js';
import { formatClock, surveyedCount, scanRangeOf } from './game.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const FONT = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';

export function createCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, ship) {
  const targetX = ship.x - VIEW_W / 2;
  const targetY = ship.y - VIEW_H / 2;
  camera.x += (targetX - camera.x) * 0.12;
  camera.y += (targetY - camera.y) * 0.12;
  camera.x = Math.max(-80, Math.min(WORLD_WIDTH - VIEW_W + 80, camera.x));
  camera.y = Math.max(-80, Math.min(WORLD_HEIGHT - VIEW_H + 80, camera.y));
}

function drawStars(ctx, game, camera, time) {
  for (const star of game.sector.stars) {
    const par = [1, 0.85, 0.7][star.layer];
    const x = star.x - camera.x * par;
    const y = star.y - camera.y * par;
    if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.5 + star.tw);
    ctx.globalAlpha = twinkle * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, game, camera) {
  for (const neb of game.sector.nebulae) {
    const x = neb.x - camera.x;
    const y = neb.y - camera.y;
    if (x < -neb.r || x > VIEW_W + neb.r || y < -neb.r || y > VIEW_H + neb.r) continue;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    grad.addColorStop(0, `rgba(${neb.color}, 0.20)`);
    grad.addColorStop(1, `rgba(${neb.color}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlanet(ctx, site, time) {
  const { x, y, radius: r } = site;
  if (site.terrain === 'station') {
    drawStation(ctx, site, time);
    return;
  }
  if (site.terrain === 'belt') {
    // The belt is drawn as a faint dust ring; its rocks are drawn separately.
    ctx.strokeStyle = 'rgba(203, 185, 160, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 9]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, site.light);
  grad.addColorStop(0.55, site.color);
  grad.addColorStop(1, site.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Terrain, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = site.dark;
  if (site.terrain === 'bands') {
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(x - r, y + i * r * 0.26 - r * 0.07, r * 2, r * 0.14);
    }
  } else if (site.terrain === 'craters') {
    for (let i = 0; i < 9; i++) {
      const a = i * 1.7;
      const cx = x + Math.cos(a) * r * 0.5;
      const cy = y + Math.sin(a * 1.3) * r * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.08 + (i % 3) * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.terrain === 'caps') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.78, r * 0.75, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.82, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.terrain === 'ocean') {
    ctx.fillStyle = site.light;
    for (let i = 0; i < 5; i++) {
      const cy = y - r * 0.6 + i * r * 0.3;
      ctx.beginPath();
      ctx.ellipse(x, cy, r * 0.9, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Thin atmosphere rim.
  ctx.strokeStyle = site.light;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (site.ring) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.95, r * 0.52, -0.28, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStation(ctx, site, time) {
  const { x, y, radius: r } = site;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.25) * 0.12);
  ctx.fillStyle = site.dark;
  ctx.strokeStyle = site.light;
  ctx.lineWidth = 2;
  // Spine and habitation ring.
  ctx.fillRect(-r * 0.9, -6, r * 1.8, 12);
  ctx.strokeRect(-r * 0.9, -6, r * 1.8, 12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Solar wings.
  ctx.fillStyle = '#2b4a6b';
  ctx.fillRect(-r * 1.25, -r * 0.5, r * 0.5, r);
  ctx.fillRect(r * 0.75, -r * 0.5, r * 0.5, r);
  ctx.strokeRect(-r * 1.25, -r * 0.5, r * 0.5, r);
  ctx.strokeRect(r * 0.75, -r * 0.5, r * 0.5, r);
  // Blinking beacon.
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ff5a3c' : '#7a2410';
  ctx.beginPath();
  ctx.arc(0, -r * 0.55, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#e8eef4';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(site.name, x, y + r + 20);
}

function drawHomeStation(ctx, time) {
  const { x, y, radius: r } = HOME;
  ctx.save();
  ctx.translate(x, y);
  // Docking ring, slowly turning.
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1d5f86';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-time * 0.15);
  ctx.fillStyle = '#d6f2ff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d5f86';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('A', 0, 5);
  ctx.restore();

  ctx.fillStyle = '#d6f2ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(HOME.name, x, y + r + 22);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('HOME — refuel here', x, y + r + 40);
}

function drawAsteroids(ctx, game, camera) {
  ctx.fillStyle = '#8d7d6b';
  ctx.strokeStyle = '#5a4f42';
  ctx.lineWidth = 1.5;
  for (const rock of game.sector.asteroids) {
    // Culling in screen space; drawing in world space (the caller already
    // translated the context by -camera).
    const sx = rock.x - camera.x;
    const sy = rock.y - camera.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i++) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const rr = rock.r * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPods(ctx, game, camera, time) {
  for (const pod of game.sector.pods) {
    if (pod.taken) continue;
    const sx = pod.x - camera.x;
    const sy = pod.y - camera.y;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    const x = pod.x;
    const y = pod.y;
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + pod.pulse);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawWaypoint(ctx, ship, camera) {
  if (!ship.waypoint) return;
  const x = ship.waypoint.x;
  const y = ship.waypoint.y;
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x + 16, y);
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x, y + 16);
  ctx.stroke();
}

function drawShip(ctx, game, camera, time) {
  const ship = game.ship;
  const x = ship.x;
  const y = ship.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const len = 20 + ship.flame * 14;
    const grad = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    grad.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey-ship silhouette.
  ctx.fillStyle = '#e8eef4';
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#1d5f86';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Damage flash ring.
  if (game.time < game.ship.invulnerableUntil) {
    ctx.strokeStyle = `rgba(255, 90, 60, ${0.7 * (game.ship.invulnerableUntil - game.time)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, SHIP_RADIUS + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScan(ctx, game, camera, time) {
  const scan = game.scan;
  if (!scan) return;
  const site = scan.site;
  const x = site.x;
  const y = site.y;
  const r = site.radius + 26;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Sweeping beam from the ship to the site.
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.25 + pulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(game.ship.x, game.ship.y);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#d6f2ff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${site.name} — ${Math.floor(scan.progress * 100)}%`, x, y - r - 14);
}

function drawParticles(ctx, game, camera) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSiteLabels(ctx, game, camera) {
  ctx.textAlign = 'center';
  for (const site of SITES) {
    if (site.terrain === 'station') continue; // the station draws its own label
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) continue;
    const done = game.surveyed.has(site.id);
    const scanning = game.scan && game.scan.site.id === site.id;
    const labelY = site.terrain === 'belt' ? y : y + site.radius + 20;
    const subY = site.terrain === 'belt' ? y + 18 : y + site.radius + 38;
    ctx.fillStyle = done ? '#8fe6a0' : '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(site.name, x, labelY);
    ctx.fillStyle = done ? '#8fe6a0' : '#b8c4d0';
    ctx.font = `12px ${FONT}`;
    const status = done ? '✓ SURVEYED' : scanning ? 'SCANNING…' : site.kind;
    ctx.fillText(status, x, subY);
    // Scan-range hint ring for the site nearest the ship.
    if (!done && !scanning && site.terrain !== 'belt') {
      const d = Math.hypot(game.ship.x - site.x, game.ship.y - site.y);
      if (d <= scanRangeOf(site)) {
        ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, scanRangeOf(site), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#d6f2ff';
        ctx.font = `bold 12px ${FONT}`;
        ctx.fillText('PRESS E TO SCAN', x, y - site.radius - 16);
      }
    }
  }
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(5, 10, 20, 0.65)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 4);
}

function drawHud(ctx, game) {
  const res = game.resources;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(VIEW_W, 52.5);
  ctx.stroke();

  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`HELIUM-3 ${res.he3}  •  TITANIUM ${res.ti}  •  EXOTIC ${res.ex}`, 16, 22);
  ctx.fillStyle = '#b8c4d0';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`SURVEYED ${surveyedCount(game)}/6   •   ${formatClock(game.time)}`, 16, 42);

  drawBar(ctx, 640, 10, 180, 15, game.ship.fuel / 100, '#ffb347', `FUEL ${Math.round(game.ship.fuel)}%`);
  drawBar(ctx, 640, 30, 180, 15, game.ship.hull / 100, game.ship.hull > 30 ? '#8fe6a0' : '#ff5a3c', `HULL ${Math.round(game.ship.hull)}%`);

  ctx.fillStyle = '#7fd4ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('STARLIGHT SURVEY', VIEW_W - 16, 22);
  ctx.fillStyle = '#b8c4d0';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('M mute sound', VIEW_W - 16, 42);
}

function drawLog(ctx, game) {
  const x = VIEW_W - 276;
  const y = 64;
  const w = 260;
  const h = 380;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText("SHIP'S LOG", x + 12, y + 22);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 30);
  ctx.lineTo(x + w - 12, y + 30);
  ctx.stroke();

  ctx.font = `12px ${FONT}`;
  let lineY = y + 50;
  const entries = game.log.slice(0, 5);
  if (entries.length === 0) {
    ctx.fillStyle = '#8a97a5';
    ctx.fillText('No findings yet.', x + 12, lineY);
    ctx.fillText('Fly to a site and scan it.', x + 12, lineY + 18);
  }
  for (const entry of entries) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(entry.time, x + 12, lineY);
    ctx.fillStyle = '#dfe7ee';
    const words = entry.text.split(' ');
    let line = '';
    let ly = lineY + 16;
    for (const word of words) {
      if (ctx.measureText(line + word).width > w - 24) {
        ctx.fillText(line.trim(), x + 12, ly);
        ly += 15;
        line = '';
      }
      line += word + ' ';
    }
    if (line.trim()) ctx.fillText(line.trim(), x + 12, ly);
    lineY = ly + 16;
    if (lineY > y + h - 12) break;
  }
}

function drawMinimap(ctx, game) {
  const w = 190;
  const h = 136;
  const x = 16;
  const y = VIEW_H - h - 16;
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 8, y + 15);

  const dot = (wx, wy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + wx * sx, y + 14 + wy * sy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(HOME.x, HOME.y, '#7fd4ff', 4);
  for (const site of SITES) {
    dot(site.x, site.y, game.surveyed.has(site.id) ? '#8fe6a0' : site.color, 4);
  }
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.strokeRect(x + (game.cameraX || 0) * sx, y + 14 + (game.cameraY || 0) * sy, VIEW_W * sx, VIEW_H * sy);
  // The ship.
  const ship = game.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + 14 + ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlareBanner(ctx, game) {
  if (game.flare === 'calm') return;
  const burning = game.flare === 'burning';
  ctx.fillStyle = burning ? 'rgba(160, 30, 10, 0.85)' : 'rgba(160, 110, 10, 0.85)';
  ctx.fillRect(0, 52, VIEW_W, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    burning ? '☀ SOLAR FLARE BURNING — SHELTER NEAR AURORA GATE' : '⚠ SOLAR FLARE INBOUND — SHELTER NEAR AURORA GATE',
    VIEW_W / 2,
    72,
  );
}

function drawHint(ctx, game) {
  if (game.screen !== 'playing') return;
  ctx.fillStyle = 'rgba(184, 196, 208, 0.9)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — thrust    •    click — autopilot waypoint    •    E — scan    •    hold near Aurora Gate to refuel', 222, VIEW_H - 24);
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('STARLIGHT', VIEW_W / 2, 190);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('SURVEY', VIEW_W / 2, 262);
  ctx.fillStyle = '#dfe7ee';
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Pilot a survey ship across a living star sector.', VIEW_W / 2, 310);
  ctx.fillText('Scan all six sites. Bring the resources home.', VIEW_W / 2, 336);

  const lines = [
    'WASD / ARROW KEYS — thrust your ship',
    'CLICK — set an autopilot waypoint (click a nearby site to scan it)',
    'E — scan the site in range',
    'Dodge the asteroids of the Kestrel Belt. Shelter at Aurora Gate during solar flares.',
    'Refuel by holding close to Aurora Gate. Survey 6/6 to complete the sector.',
  ];
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#b8c4d0';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 400 + i * 28));

  // The launch prompt always shows in a staged screenshot; in live play it blinks.
  const blink = game.shotMode === 'start' || Math.sin(time * 3) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', VIEW_W / 2, 590);
  }
  ctx.fillStyle = '#8a97a5';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('An original game. No network, no downloads — everything you see is drawn in code.', VIEW_W / 2, 640);
}

function drawEndScreen(ctx, game, won) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#8fe6a0';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('SECTOR SURVEYED 6/6', VIEW_W / 2, 220);
    ctx.fillStyle = '#dfe7ee';
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Every site in the sector is charted. The survey is complete.', VIEW_W / 2, 268);
  } else {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('MISSION LOST', VIEW_W / 2, 220);
    ctx.fillStyle = '#dfe7ee';
    ctx.font = `18px ${FONT}`;
    ctx.fillText(game.overReason, VIEW_W / 2, 268);
  }
  const res = game.resources;
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`HELIUM-3 ${res.he3}  •  TITANIUM ${res.ti}  •  EXOTIC ${res.ex}`, VIEW_W / 2, 330);
  ctx.fillStyle = '#b8c4d0';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Surveyed ${surveyedCount(game)}/6 sites   •   Mission time ${formatClock(game.time)}`, VIEW_W / 2, 366);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW_W / 2, 440);
}

export function render(ctx, game, camera, time) {
  game.cameraX = camera.x;
  game.cameraY = camera.y;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  drawStars(ctx, game, camera, time);
  drawNebulae(ctx, game, camera);
  ctx.restore();

  // World space.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  // Sector border.
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawHomeStation(ctx, time);
  for (const site of SITES) drawPlanet(ctx, site, time);
  drawAsteroids(ctx, game, camera);
  drawPods(ctx, game, camera, time);
  drawWaypoint(ctx, game.ship, camera);
  // The ship shows on the title screen and in play; on the win/lose screens
  // the overlay text sits at screen centre, where the ship would be.
  if (game.screen !== 'win' && game.screen !== 'over') drawShip(ctx, game, camera, time);
  drawScan(ctx, game, camera, time);
  drawParticles(ctx, game, camera);
  ctx.restore();

  drawSiteLabels(ctx, game, camera);

  if (game.screen === 'playing' || game.screen === 'win' || game.screen === 'over') {
    drawHud(ctx, game);
    drawLog(ctx, game);
    drawMinimap(ctx, game);
    drawFlareBanner(ctx, game);
    drawHint(ctx, game);
  }
  if (game.screen === 'title') drawTitle(ctx, game, time);
  if (game.screen === 'win') drawEndScreen(ctx, game, true);
  if (game.screen === 'over') drawEndScreen(ctx, game, false);

  // Damage vignette.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 20, ${game.flash * 0.18})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
