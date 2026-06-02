// Synthesized sound effects via Web Audio API — no asset files needed.

let ctx: AudioContext | null = null;
let muted = localStorage.getItem('sk_muted') === '1';

function getCtx(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctor();
  }
  return ctx;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  localStorage.setItem('sk_muted', m ? '1' : '0');
  applyMusicState();
}

// --- Background music (looping pirate theme) -----------------------------
// Drop an MP3 at client/public/music/pirate-theme.mp3 and it plays on loop
// during the game. Volume is kept low so the sound effects sit on top.
const MUSIC_SRC = '/music/pirate-theme.mp3';
const MUSIC_VOLUME = 0.18;

let musicEl: HTMLAudioElement | null = null;
let musicEnabled = localStorage.getItem('sk_music') !== '0'; // default on
let musicWanted = false; // does the current screen want music playing?

function ensureMusicEl(): HTMLAudioElement {
  if (!musicEl) {
    musicEl = new Audio(MUSIC_SRC);
    musicEl.loop = true;
    musicEl.volume = MUSIC_VOLUME;
    musicEl.preload = 'auto';
  }
  return musicEl;
}

// Reconcile the <audio> element with the current wanted/enabled/muted flags.
function applyMusicState(): void {
  const el = ensureMusicEl();
  if (musicWanted && musicEnabled && !muted) {
    // play() may reject if no user gesture happened yet — the gesture
    // listener in initAudio() retries, so we can safely ignore the error.
    el.play().catch(() => {});
  } else {
    el.pause();
  }
}

export function startMusic(): void {
  musicWanted = true;
  applyMusicState();
}

export function stopMusic(): void {
  musicWanted = false;
  applyMusicState();
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

export function setMusicEnabled(on: boolean): void {
  musicEnabled = on;
  localStorage.setItem('sk_music', on ? '1' : '0');
  applyMusicState();
}

// Browsers require a user gesture before audio can play.
export function initAudio(): void {
  const unlock = () => {
    getCtx().resume();
    // Retry music start in case autoplay was blocked before the first gesture.
    applyMusicState();
  };
  window.addEventListener('pointerdown', unlock);
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  when = 0,
  gain = 0.14,
): void {
  if (muted) return;
  const c = getCtx();
  if (c.state === 'suspended') c.resume();

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;

  const start = c.currentTime + when;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(g).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export const sfx = {
  playCard() {
    tone(360, 0.11, 'triangle', 0, 0.11);
    tone(540, 0.07, 'sine', 0.02, 0.07);
  },
  yourTurn() {
    tone(660, 0.12, 'sine', 0, 0.13);
    tone(880, 0.16, 'sine', 0.1, 0.13);
  },
  trickWin() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.07, 0.12));
  },
  roundEnd() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, 'sine', i * 0.12, 0.13));
  },
  reaction() {
    tone(880, 0.09, 'sine', 0, 0.1);
    tone(1175, 0.09, 'sine', 0.05, 0.08);
  },
  // Gruff three-beat "Yo - Ho - Ho" chant, aligned with the fist pumps.
  yoHoHo() {
    const beats = [0.0, 0.52, 1.04]; // start of each syllable (seconds)
    const freqs = [196, 165, 147];   // G3, E3, D3 — descending growl
    beats.forEach((t, i) => {
      tone(freqs[i], 0.36, 'sawtooth', t, 0.11);      // gruff body
      tone(freqs[i] / 2, 0.36, 'square', t + 0.01, 0.06); // sub-octave weight
      tone(freqs[i] * 2, 0.12, 'triangle', t, 0.04);  // bright attack
    });
  },
  // Bright rising flourish when the bids are revealed at the end of the chant.
  reveal() {
    [392, 523, 659, 880].forEach((f, i) => tone(f, 0.3, 'triangle', i * 0.06, 0.12));
  },
  // Glittery "coin" sting when a capture bonus is earned in a trick.
  bonus() {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.16, 'triangle', i * 0.05, 0.09));
  },
};
