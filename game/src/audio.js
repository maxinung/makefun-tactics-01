// Tiny synthesized sound effects. No audio files, nothing fetched:
// each cue is a short oscillator glide shaped by an envelope.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

const CUES = {
  select: [660, 880, 0.07, 'sine'],
  step: [180, 140, 0.06, 'triangle'],
  hit: [140, 60, 0.16, 'square'],
  shoot: [900, 300, 0.12, 'sawtooth'],
  miss: [500, 700, 0.1, 'sine'],
  skill: [520, 1040, 0.22, 'sine'],
  turn: [440, 440, 0.09, 'triangle'],
  win: [523, 784, 0.4, 'sine'],
  lose: [330, 165, 0.45, 'triangle'],
};

export function playTone(name) {
  if (muted || typeof window === 'undefined') return;
  try {
    context = context || new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
    const [from, to, seconds, wave] = CUES[name] || CUES.select;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + seconds);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish; a silent browser must never break a battle.
  }
}
