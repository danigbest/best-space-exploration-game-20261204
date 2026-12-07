// ASTRA DRIFT — sound, synthesized live with WebAudio. No audio files, no
// network: every blip is an oscillator shaped by an envelope. Starts only after
// the first user gesture (browsers block audio before that) and never throws.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }

/** Create (or resume) the audio context after a user gesture. Safe to call often. */
export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function blip(freqFrom, freqTo, duration, type, gain) {
  if (!ctx || muted) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export function playMine() { blip(190, 120, 0.09, 'square', 0.045); }
export function playScanTick() { blip(660, 880, 0.07, 'sine', 0.05); }
export function playDiscovered() {
  blip(523, 523, 0.12, 'sine', 0.07);
  setTimeout(() => blip(784, 784, 0.18, 'sine', 0.07), 110);
}
export function playDock() {
  blip(330, 330, 0.1, 'triangle', 0.07);
  setTimeout(() => blip(440, 440, 0.14, 'triangle', 0.07), 100);
}
export function playAlarm() { blip(220, 160, 0.25, 'sawtooth', 0.06); }
export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, f, 0.22, 'sine', 0.08), i * 130));
}
