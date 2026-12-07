// Tiny original sounds, synthesized with WebAudio: no audio files, no
// network. Everything is guarded: no AudioContext exists until the first
// user gesture, and every call is a no-op without one.
let ctx = null;
let thrustNodes = null;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Sound is garnish; a game without it still plays.
  }
}

function blip(freq, dur, type, gain) {
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    // Ignore.
  }
}

export function playScanTick() {
  blip(880, 0.08, 'sine', 0.05);
}

export function playDiscovered() {
  blip(523.25, 0.16, 'sine', 0.09);
  setTimeout(() => blip(783.99, 0.24, 'sine', 0.09), 110);
}

export function playDock() {
  blip(196, 0.2, 'triangle', 0.1);
  setTimeout(() => blip(262, 0.3, 'triangle', 0.1), 140);
}

export function playThud() {
  blip(90, 0.18, 'sawtooth', 0.12);
}

export function playClick() {
  blip(660, 0.05, 'square', 0.04);
}

export function setThrust(on) {
  if (!ctx) return;
  try {
    if (on && !thrustNodes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = 55;
      f.type = 'lowpass';
      f.frequency.value = 240;
      g.gain.value = 0.035;
      o.connect(f).connect(g).connect(ctx.destination);
      o.start();
      thrustNodes = { o, g };
    } else if (!on && thrustNodes) {
      const { o, g } = thrustNodes;
      g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      o.stop(ctx.currentTime + 0.15);
      thrustNodes = null;
    }
  } catch {
    thrustNodes = null;
  }
}
