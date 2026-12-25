// Zero-dependency Web Audio SFX for Robo Sus.
let ctx = null;
let muted = false;

export const isMuted = () => muted;
export const setMuted = (v) => { muted = Boolean(v); };

function ensure() {
  if (muted || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!ctx) ctx = new Ctx();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, endFreq, dur, type = 'sine', vol = 0.12, delay = 0) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playSfx(kind) {
  switch (kind) {
    case 'step': tone(115, 75, 0.045, 'triangle', 0.035); break;
    case 'taskOpen': tone(460, 620, 0.09, 'sine', 0.09); break;
    case 'taskDone':
      tone(523, 523, 0.1, 'triangle', 0.11, 0);
      tone(659, 659, 0.1, 'triangle', 0.11, 0.08);
      tone(784, 784, 0.22, 'triangle', 0.13, 0.16);
      break;
    case 'kill':
      tone(220, 52, 0.22, 'sawtooth', 0.18, 0);
      tone(680, 140, 0.15, 'square', 0.08, 0.02);
      break;
    case 'report':
      tone(340, 290, 0.35, 'sawtooth', 0.13, 0);
      tone(510, 460, 0.35, 'sawtooth', 0.13, 0.12);
      break;
    case 'vent': tone(260, 120, 0.18, 'triangle', 0.12); break;
    case 'door': tone(180, 310, 0.11, 'triangle', 0.06); break;
    case 'laser': tone(880, 220, 0.09, 'sawtooth', 0.08); break;
    case 'sabotage':
      tone(190, 140, 0.18, 'square', 0.09, 0);
      tone(190, 140, 0.18, 'square', 0.09, 0.24);
      break;
    case 'vote': tone(520, 660, 0.07, 'sine', 0.08); break;
    case 'coin':
      tone(988, 988, 0.08, 'sine', 0.11, 0);
      tone(1319, 1319, 0.22, 'sine', 0.12, 0.07);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.12, i * 0.1));
      break;
    case 'lose':
      [349, 311, 261, 196].forEach((f, i) => tone(f, f, 0.26, 'sawtooth', 0.07, i * 0.12));
      break;
    default: break;
  }
}
