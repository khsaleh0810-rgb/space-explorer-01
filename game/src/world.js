// The sector: one fixed seed, so every pilot flies the same map.
// Six sites worth reaching, a home station, an asteroid belt, salvage pods
// and the starfield behind it all.
import { makeRng } from './rng.js';

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3000;
export const SECTOR_SEED = 20261204;

// Every site: what it is, where it sits, what a scan of it is worth.
export const SITES = [
  {
    id: 'ember',
    name: 'EMBER-9',
    kind: 'Ember world',
    x: 2150, y: 620, radius: 92,
    color: '#e8542f', dark: '#7a2410', light: '#ffb347',
    terrain: 'craters',
    yield: { he3: 14, ti: 6, ex: 0 },
    note: 'molten plains, helium-3 vents',
  },
  {
    id: 'glacier',
    name: 'GLACIER-7',
    kind: 'Ice world',
    x: 3350, y: 880, radius: 76,
    color: '#bfe6f5', dark: '#5d8fa8', light: '#ffffff',
    terrain: 'caps',
    yield: { he3: 10, ti: 12, ex: 0 },
    note: 'frozen seas, titanium ridges',
  },
  {
    id: 'halcyon',
    name: 'HALCYON',
    kind: 'Ringed gas giant',
    x: 3550, y: 2250, radius: 128,
    color: '#d9a441', dark: '#8a5f1c', light: '#ffe9a8',
    terrain: 'bands',
    ring: true,
    yield: { he3: 8, ti: 4, ex: 2 },
    note: 'storm bands, exotic matter traces',
  },
  {
    id: 'relic',
    name: 'RELIC STATION',
    kind: 'Derelict station',
    x: 950, y: 2580, radius: 58,
    color: '#9aa7b5', dark: '#4a5563', light: '#e8eef4',
    terrain: 'station',
    yield: { he3: 0, ti: 16, ex: 1 },
    note: 'dead crew decks, salvageable titanium',
  },
  {
    id: 'kestrel',
    name: 'KESTREL BELT',
    kind: 'Asteroid field',
    x: 1850, y: 2050, radius: 330,
    color: '#8d7d6b', dark: '#5a4f42', light: '#cbb9a0',
    terrain: 'belt',
    yield: { he3: 0, ti: 10, ex: 2 },
    note: 'tumbling rock, rich ore veins',
  },
  {
    id: 'pelagia',
    name: 'PELAGIA',
    kind: 'Ocean world',
    x: 2700, y: 2650, radius: 102,
    color: '#2fa8a0', dark: '#0f5e63', light: '#9be8dd',
    terrain: 'ocean',
    yield: { he3: 12, ti: 8, ex: 0 },
    note: 'endless shallows, helium-3 blooms',
  },
];

export const HOME = {
  id: 'home',
  name: 'AURORA GATE',
  kind: 'Home station',
  x: 620, y: 1500, radius: 70,
  color: '#7fd4ff', dark: '#1d5f86', light: '#d6f2ff',
};

export function buildSector() {
  const rng = makeRng(SECTOR_SEED);

  // Three parallax star layers, spread over the whole sector.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(0, WORLD_WIDTH),
        y: rng.range(0, WORLD_HEIGHT),
        r: rng.range(0.5, 1.1 + layer * 0.5),
        tw: rng.range(0, Math.PI * 2),
        layer,
      });
    }
  }

  // Soft nebula clouds, fixed positions so the backdrop never changes.
  const nebulae = [
    { x: 900, y: 500, r: 620, color: '88, 60, 160' },
    { x: 3100, y: 1600, r: 700, color: '30, 90, 120' },
    { x: 1800, y: 2700, r: 560, color: '150, 60, 50' },
    { x: 3800, y: 500, r: 480, color: '60, 110, 70' },
  ];

  // The Kestrel Belt: tumbling rocks the ship must dodge.
  const asteroids = [];
  const belt = SITES.find((s) => s.id === 'kestrel');
  for (let i = 0; i < 64; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(40, belt.radius);
    asteroids.push({
      x: belt.x + Math.cos(a) * d,
      y: belt.y + Math.sin(a) * d * 0.85,
      r: rng.range(10, 30),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.4, 0.4),
      vx: rng.range(-6, 6),
      vy: rng.range(-6, 6),
      verts: Array.from({ length: 8 }, () => rng.range(0.72, 1.12)),
    });
  }

  // A few stray rocks drifting between the sites.
  for (let i = 0; i < 14; i++) {
    asteroids.push({
      x: rng.range(300, WORLD_WIDTH - 300),
      y: rng.range(300, WORLD_HEIGHT - 300),
      r: rng.range(8, 18),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.3, 0.3),
      vx: rng.range(-4, 4),
      vy: rng.range(-4, 4),
      verts: Array.from({ length: 8 }, () => rng.range(0.72, 1.12)),
      stray: true,
    });
  }

  // Salvage pods: fly over one to scoop a little extra resource.
  const pods = [];
  const podSpots = [
    [1400, 900], [2900, 500], [3900, 1500], [1200, 1900],
    [2400, 1500], [3300, 2700], [800, 900], [1900, 2900],
  ];
  for (const [x, y] of podSpots) {
    pods.push({
      x, y,
      kind: rng.pick(['he3', 'ti', 'ex']),
      amount: rng.int(3, 6),
      taken: false,
      pulse: rng.range(0, Math.PI * 2),
    });
  }

  return { stars, nebulae, asteroids, pods };
}
