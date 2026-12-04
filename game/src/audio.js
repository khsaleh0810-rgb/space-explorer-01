// Tiny WebAudio bleeps, synthesised on the spot — no sound files, no network.
// Everything is guarded: if audio is unavailable the game just stays quiet.
let ctx = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
}

function beep(freq, duration, type, volume, slideTo) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + duration);
    gain.gain.setValueAtTime(volume, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  click() { beep(660, 0.06, 'square', 0.04); },
  scanStart() { beep(440, 0.25, 'sine', 0.05, 880); },
  scanDone() { beep(523, 0.12, 'sine', 0.06); setTimeout(() => beep(784, 0.18, 'sine', 0.06), 110); },
  pickup() { beep(880, 0.09, 'triangle', 0.05, 1320); },
  thud() { beep(140, 0.18, 'sawtooth', 0.08, 70); },
  flare() { beep(220, 0.4, 'sawtooth', 0.05, 110); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'sine', 0.06), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'sine', 0.05), i * 150)); },
};
