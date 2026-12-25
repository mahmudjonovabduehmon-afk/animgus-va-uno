// Visual assets & subtle Web Audio effects for Rangli qator (UNO).

let audioCtx = null;
let soundMuted = false;

export function isMuted() {
  return soundMuted;
}

export function setMuted(muted) {
  soundMuted = Boolean(muted);
}

function getAudioContext() {
  if (soundMuted || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playSfx(kind) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (kind === 'play' || kind === 'draw') {
    const duration = kind === 'play' ? 0.11 : 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'play' ? 1450 : 950, now);
    filter.frequency.exponentialRampToValueAtTime(kind === 'play' ? 620 : 1650, now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kind === 'play' ? 0.22 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);

    if (kind === 'play') {
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(195, now + 0.04);
      thump.frequency.exponentialRampToValueAtTime(78, now + 0.12);
      tGain.gain.setValueAtTime(0.14, now + 0.04);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      thump.connect(tGain).connect(ctx.destination);
      thump.start(now + 0.04);
      thump.stop(now + 0.14);
    }
    return;
  }

  if (kind === 'win' || kind === 'lose') {
    const notes = kind === 'win' ? [523.25, 659.25, 783.99, 1046.5] : [349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'win' ? 'triangle' : 'sine';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}

export function createRobotUpperBodyMarkup() {
  return `
    <div class="chair-back" aria-hidden="true">
      <div class="chair-rail chair-rail-top"></div>
      <div class="chair-cushion"></div>
      <div class="chair-post chair-post-left"></div>
      <div class="chair-post chair-post-right"></div>
    </div>
    <div class="robot-body" data-look="center">
      <div class="robot-head">
        <div class="robot-antenna robot-antenna-l"><span class="robot-antenna-tip"></span></div>
        <div class="robot-antenna robot-antenna-r"><span class="robot-antenna-tip"></span></div>
        <div class="robot-ear robot-ear-l"></div>
        <div class="robot-ear robot-ear-r"></div>
        <div class="robot-head-shell">
          <div class="robot-visor">
            <span class="robot-eye robot-eye-l"></span>
            <span class="robot-eye robot-eye-r"></span>
            <span class="robot-visor-glare"></span>
          </div>
          <div class="robot-mouth">
            <span></span><span></span><span></span><span></span>
          </div>
        </div>
      </div>
      <div class="robot-neck"></div>
      <div class="robot-torso">
        <div class="robot-shoulder-cap robot-shoulder-cap-right" title="Robot right arm (draw)"></div>
        <div class="robot-shoulder-cap robot-shoulder-cap-left" title="Robot left arm (play)"></div>
        <div class="robot-chest-plate">
          <div class="robot-core-ring">
            <div class="robot-core-dot"></div>
          </div>
          <div class="robot-vent">
            <span></span><span></span><span></span>
          </div>
        </div>
        <div class="robot-waist-trim"></div>
      </div>
    </div>
  `;
}

export function createHandMarkup(owner, handSide) {
  // After CSS rotation (0° for player pointing UP, ~180° for robot pointing DOWN),
  // handSide === 'left' puts the thumb on the inner side for both player and robot.
  const thumbOnRight = handSide === 'left';
  const flip = thumbOnRight ? '' : 'transform="scale(-1,1) translate(-80,0)"';

  if (owner === 'robot') {
    return `
      <svg class="hand-svg hand-svg-robot" viewBox="0 0 80 86" width="80" height="86" aria-hidden="true">
        <g ${flip}>
          <rect x="20" y="64" width="38" height="16" rx="7" fill="#3a4c63" stroke="#182230" stroke-width="3"/>
          <rect x="26" y="68" width="26" height="5" rx="2.5" fill="#46e3ff" opacity="0.85"/>
          <path d="M16 40 C16 29 24 25 39 25 C53 25 60 30 60 42 L58 64 C58 67 55 69 51 69 L26 69 C21 69 17 65 17 60 Z"
                fill="#c7d5e4" stroke="#1f2d3d" stroke-width="3"/>
          <rect x="22" y="34" width="32" height="16" rx="6" fill="#e6eef7" opacity="0.8"/>
          <circle cx="38" cy="52" r="5" fill="#2c3c4f"/>
          <circle cx="38" cy="52" r="2.4" fill="#46e3ff"/>
          <rect x="18" y="10" width="9" height="24" rx="4.5" fill="#b4c5d7" stroke="#1f2d3d" stroke-width="2.5"/>
          <rect x="28" y="5" width="9" height="28" rx="4.5" fill="#d0ddea" stroke="#1f2d3d" stroke-width="2.5"/>
          <rect x="38" y="7" width="9" height="26" rx="4.5" fill="#c7d5e4" stroke="#1f2d3d" stroke-width="2.5"/>
          <rect x="48" y="13" width="9" height="22" rx="4.5" fill="#a8bad0" stroke="#1f2d3d" stroke-width="2.5"/>
          <path d="M54 44 L68 31 C72 28 77 32 74 37 L61 54 Z" fill="#d5e1ee" stroke="#1f2d3d" stroke-width="2.5" stroke-linejoin="round"/>
        </g>
      </svg>
    `;
  }

  return `
    <svg class="hand-svg hand-svg-player" viewBox="0 0 80 86" width="80" height="86" aria-hidden="true">
      <defs>
        <linearGradient id="rq-skinGrad-${handSide}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f7cfa8"/>
          <stop offset="55%" stop-color="#e8b489"/>
          <stop offset="100%" stop-color="#cc9065"/>
        </linearGradient>
      </defs>
      <g ${flip}>
        <rect x="17" y="13" width="10" height="27" rx="5" fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.3"/>
        <rect x="27" y="7" width="10" height="31" rx="5" fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.3"/>
        <rect x="37" y="9" width="10" height="30" rx="5" fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.3"/>
        <rect x="47" y="15" width="10" height="25" rx="5" fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.3"/>
        <path d="M16 40 C16 31 23 28 38 28 C52 28 59 33 59 44 L57 68 C57 73 53 76 48 76 L27 76 C21 76 17 72 17 66 Z"
              fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.6"/>
        <path d="M23 42 Q37 37 51 42" fill="none" stroke="#c08055" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
        <path d="M52 49 C57 41 64 34 69 30 C74 27 78 33 74 39 C70 46 63 55 56 62 Z"
              fill="url(#rq-skinGrad-${handSide})" stroke="#8e5834" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="22" cy="18" rx="3" ry="2.2" fill="#fde9d8" opacity="0.7"/>
        <ellipse cx="32" cy="12" rx="3" ry="2.2" fill="#fde9d8" opacity="0.7"/>
        <ellipse cx="42" cy="14" rx="3" ry="2.2" fill="#fde9d8" opacity="0.7"/>
        <ellipse cx="69" cy="34" rx="2.6" ry="2" fill="#fde9d8" opacity="0.65" transform="rotate(-35 69 34)"/>
        <rect x="20" y="70" width="36" height="14" rx="5" fill="#2c3e68" stroke="#18243f" stroke-width="2.4"/>
      </g>
    </svg>
  `;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function computeArmPath(sx, sy, wx, wy, bendSide, maxBend = 58) {
  const dx = wx - sx;
  const dy = wy - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const bendRatio = Math.max(0.18, 1 - dist / 460);
  const bend = bendSide * maxBend * bendRatio;
  const cx = (sx + wx) / 2 + nx * bend;
  const cy = (sy + wy) / 2 + ny * bend;
  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${wx.toFixed(1)} ${wy.toFixed(1)}`,
    angleDeg: (Math.atan2(wy - cy, wx - cx) * 180) / Math.PI + 90,
  };
}
