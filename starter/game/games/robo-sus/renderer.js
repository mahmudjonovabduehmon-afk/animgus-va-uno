// Canvas renderer for Robo Sus: spaceship map, stylized robots with skins,
// animated robo-dog pets ("robot it"), broken bodies, vents, fog-of-war, and minimap.
import {
  CORRIDORS,
  DOORS,
  EMERGENCY_TABLE,
  ROOMS,
  SABOTAGE_FIXES,
  TASK_STATIONS,
  VENTS,
  WORLD_H,
  WORLD_W,
} from './core/map.js';
import { getColorObj, getPetObj } from './core/store.js';

const STARS = Array.from({ length: 140 }, (_, i) => ({
  x: (i * 197.3) % 100,
  y: (i * 313.7) % 100,
  r: 0.7 + ((i * 17) % 18) / 10,
  a: 0.25 + ((i * 29) % 70) / 100,
}));

export function drawRobot(ctx, x, y, opts = {}) {
  const {
    colorId = 'cyan',
    skin = 'classic',
    facing = 1,
    walkPhase = 0,
    moving = false,
    alive = true,
    name = '',
    isPlayer = false,
    isImpostorFriend = false,
    scale = 1,
    vip = false,
  } = opts;

  const col = getColorObj(colorId);
  const bodyHex = skin === 'golden' ? '#f3c13a' : col.hex;
  const shadeHex = skin === 'golden' ? '#9e6f0c' : col.shade;
  const legSwing = moving ? Math.sin(walkPhase) * 7 : 0;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * -3.5 : Math.sin(performance.now() * 0.0035) * 1.2;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 19, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!alive) {
    // Broken/eliminated robot torso lying down with sparks
    ctx.rotate(0.28);
    ctx.fillStyle = '#1b2230';
    ctx.beginPath();
    ctx.ellipse(0, 8, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Broken oil/energy pool
    ctx.fillStyle = '#3de0ff55';
    ctx.beginPath();
    ctx.ellipse(-8, 12, 18, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Lower half chassis
    ctx.fillStyle = bodyHex;
    ctx.strokeStyle = '#121a26';
    ctx.lineWidth = 3;
    roundRect(ctx, -14, -4, 28, 20, 8);
    ctx.fill(); ctx.stroke();
    // Exposed glowing broken core
    ctx.fillStyle = '#ff526b';
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    // Scattered wires
    ctx.strokeStyle = '#ffd159';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -3); ctx.lineTo(-12, -13);
    ctx.moveTo(3, -3); ctx.lineTo(10, -14);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.translate(0, bob);

  // Player subtle highlight ring
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(92, 232, 255, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 20, 22, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(facing < 0 ? -1 : 1, 1);

  // Mechanical legs
  ctx.fillStyle = shadeHex;
  ctx.strokeStyle = '#111824';
  ctx.lineWidth = 2.8;
  roundRect(ctx, -11, 8 + legSwing * 0.6, 9, 13, 4);
  ctx.fill(); ctx.stroke();
  roundRect(ctx, 2, 8 - legSwing * 0.6, 9, 13, 4);
  ctx.fill(); ctx.stroke();

  // Back arm / thruster pack
  ctx.fillStyle = shadeHex;
  roundRect(ctx, -20, -6, 8, 17, 4);
  ctx.fill(); ctx.stroke();

  // Torso armor
  ctx.fillStyle = bodyHex;
  roundRect(ctx, -14, -9, 28, 22, 8);
  ctx.fill(); ctx.stroke();

  // Glowing chest core
  ctx.fillStyle = '#162232';
  ctx.beginPath(); ctx.arc(0, 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isImpostorFriend ? '#ff526b' : skin === 'golden' ? '#fff3a8' : '#4ce6ff';
  ctx.beginPath(); ctx.arc(0, 2, 3.4, 0, Math.PI * 2); ctx.fill();

  // Antennas
  ctx.strokeStyle = '#202e42';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, -26); ctx.lineTo(-10, -35);
  ctx.moveTo(6, -26); ctx.lineTo(10, -35);
  ctx.stroke();
  ctx.fillStyle = skin === 'cyber' ? '#ff4ee1' : isImpostorFriend ? '#ff526b' : '#46e3ff';
  ctx.beginPath(); ctx.arc(-10, -36, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10, -36, 3, 0, Math.PI * 2); ctx.fill();

  // Robot Head
  ctx.fillStyle = bodyHex;
  ctx.strokeStyle = '#111824';
  ctx.lineWidth = 3;
  roundRect(ctx, -15, -28, 30, 22, 10);
  ctx.fill(); ctx.stroke();

  // Metallic highlight
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -12, -25, 22, 6, 3);
  ctx.fill();

  // Dark Visor
  ctx.fillStyle = '#0f1824';
  ctx.strokeStyle = '#0a0f18';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -8, -22, 22, 11, 5);
  ctx.fill(); ctx.stroke();

  // Glowing Robot Eyes inside visor
  ctx.fillStyle = skin === 'ninja' ? '#ff526b' : skin === 'cyber' ? '#ff5cf4' : skin === 'golden' ? '#fff4b8' : '#4ee8ff';
  ctx.beginPath(); ctx.arc(-1, -16.5, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -16.5, 2.5, 0, Math.PI * 2); ctx.fill();

  // Front arm swinging
  ctx.fillStyle = shadeHex;
  ctx.strokeStyle = '#111824';
  ctx.lineWidth = 2.6;
  roundRect(ctx, 11, -6 - legSwing * 0.4, 8, 16, 4);
  ctx.fill(); ctx.stroke();

  // === SKINS ===
  if (skin === 'ninja') {
    ctx.fillStyle = '#d92b48';
    roundRect(ctx, -16, -28, 32, 6, 3); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, -26); ctx.lineTo(-27, -21); ctx.lineTo(-24, -15); ctx.lineTo(-14, -22);
    ctx.closePath(); ctx.fill();
  } else if (skin === 'knight') {
    ctx.fillStyle = '#c8d6e6'; ctx.strokeStyle = '#1d2938'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-13, -27); ctx.lineTo(0, -40); ctx.lineTo(13, -27); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e63950'; ctx.fillRect(-3, -44, 6, 8);
  } else if (skin === 'cyber') {
    ctx.strokeStyle = '#ff4ee1'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -34, 17, 5, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (skin === 'pirate') {
    ctx.fillStyle = '#1e1b26'; ctx.strokeStyle = '#f1c15a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-19, -26); ctx.quadraticCurveTo(0, -44, 19, -26); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1c15a'; ctx.beginPath(); ctx.arc(0, -31, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (skin === 'captain') {
    ctx.fillStyle = '#1f3668'; ctx.strokeStyle = '#f1c15a'; ctx.lineWidth = 2;
    roundRect(ctx, -16, -34, 32, 9, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1c15a'; ctx.fillRect(-16, -27, 32, 3);
    ctx.beginPath(); ctx.arc(0, -30, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (skin === 'golden') {
    ctx.strokeStyle = '#fff19c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -39, 15, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();

  // Name tag
  if (name) {
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = vip ? `★ ${name}` : name;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(10,14,22,0.9)';
    ctx.strokeText(label, 0, -42);
    ctx.fillStyle = isImpostorFriend ? '#ff6479' : vip ? '#ffd966' : '#fff8dc';
    ctx.fillText(label, 0, -42);
  }

  ctx.restore();
}

export function drawRoboDog(ctx, x, y, petId, facing = 1, walkPhase = 0, moving = false, scale = 1) {
  if (!petId || petId === 'none') return;
  const pet = getPetObj(petId);
  const leg = moving ? Math.sin(walkPhase * 1.4) * 4.5 : 0;
  const wag = Math.sin(performance.now() * 0.012) * 0.45;
  const bob = moving ? Math.abs(Math.sin(walkPhase * 1.4)) * -2 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale((facing < 0 ? -1 : 1) * scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.translate(0, bob);

  // Wagging antenna tail
  ctx.save();
  ctx.translate(-10, -2);
  ctx.rotate(-0.6 + wag);
  ctx.strokeStyle = '#1b2636'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -9); ctx.stroke();
  ctx.fillStyle = pet.accent;
  ctx.beginPath(); ctx.arc(-8, -9, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Four cute mechanical legs
  ctx.fillStyle = '#33465c'; ctx.strokeStyle = '#111824'; ctx.lineWidth = 2;
  roundRect(ctx, -9, 2 + leg * 0.5, 5, 8, 2); ctx.fill(); ctx.stroke();
  roundRect(ctx, 4, 2 - leg * 0.5, 5, 8, 2); ctx.fill(); ctx.stroke();

  // Body
  ctx.fillStyle = pet.body;
  roundRect(ctx, -11, -5, 22, 11, 5); ctx.fill(); ctx.stroke();

  // Glowing collar
  ctx.fillStyle = pet.accent;
  ctx.fillRect(6, -5, 4, 11);

  // Head
  ctx.fillStyle = pet.body;
  roundRect(ctx, 6, -15, 14, 13, 5); ctx.fill(); ctx.stroke();

  // Cyber ear
  ctx.beginPath(); ctx.moveTo(8, -14); ctx.lineTo(6, -21); ctx.lineTo(13, -15); ctx.closePath();
  ctx.fillStyle = pet.accent; ctx.fill(); ctx.stroke();

  // Snout + visor eye
  ctx.fillStyle = '#101824';
  roundRect(ctx, 13, -12, 8, 6, 3); ctx.fill();
  ctx.fillStyle = pet.accent;
  ctx.beginPath(); ctx.arc(17, -9, 2, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

export function renderWorld(ctx, w, h, state, localId, opts = {}) {
  const { showFog = true, pulse = 0 } = opts;
  const me = state.players.find((p) => p.id === localId) || state.players[0];
  const camX = me.x;
  const camY = me.y;

  // Deep space backdrop
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);
  for (const s of STARS) {
    const sx = ((s.x / 100) * w * 1.4 - camX * 0.08 + w * 2) % w;
    const sy = ((s.y / 100) * h * 1.4 - camY * 0.08 + h * 2) % h;
    ctx.fillStyle = `rgba(215, 232, 255, ${s.a})`;
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(w / 2 - camX, h / 2 - camY);

  // Outer hull wall thickness
  ctx.fillStyle = '#1a2332';
  ctx.strokeStyle = '#0c111a';
  ctx.lineWidth = 6;
  for (const c of CORRIDORS) {
    roundRect(ctx, c.x - 16, c.y - 16, c.w + 32, c.h + 32, 18);
    ctx.fill(); ctx.stroke();
  }
  for (const r of ROOMS) {
    roundRect(ctx, r.x - 20, r.y - 20, r.w + 40, r.h + 40, 26);
    ctx.fill(); ctx.stroke();
  }

  // Corridor floors
  for (const c of CORRIDORS) {
    ctx.fillStyle = '#2d394b';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
  }

  // Room floors + labels + props
  for (const r of ROOMS) {
    ctx.fillStyle = r.floor;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    // Subtle tile grid
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1.5;
    for (let gx = r.x + 48; gx < r.x + r.w; gx += 48) {
      ctx.beginPath(); ctx.moveTo(gx, r.y); ctx.lineTo(gx, r.y + r.h); ctx.stroke();
    }
    for (let gy = r.y + 48; gy < r.y + r.h; gy += 48) {
      ctx.beginPath(); ctx.moveTo(r.x, gy); ctx.lineTo(r.x + r.w, gy); ctx.stroke();
    }
    // Colored corner trim
    ctx.strokeStyle = r.accent + '55';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 10);
    ctx.stroke();

    // Room floor label
    ctx.fillStyle = 'rgba(255, 248, 220, 0.28)';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((r.name[state.lang] || r.name.en).toUpperCase(), r.x + r.w / 2, r.y + 34);
  }

  // Animated Automatic Sliding Bulkhead Doors between rooms & corridors
  for (const door of DOORS) {
    const openAmt = state.doorOpen?.[door.id] ?? 1;
    const half = door.span / 2;
    const slide = openAmt * (half - 10);
    ctx.save();
    ctx.translate(door.x, door.y);
    if (door.orientation === 'h') ctx.rotate(Math.PI / 2);

    // Door frame posts
    ctx.fillStyle = '#182230';
    ctx.fillRect(-11, -half - 6, 22, 9);
    ctx.fillRect(-11, half - 3, 22, 9);

    // Two sliding metallic door leaves
    const leafLen = Math.max(8, half - slide);
    ctx.fillStyle = '#475c73';
    ctx.strokeStyle = '#131c28';
    ctx.lineWidth = 2;
    ctx.fillRect(-8, -half, 16, leafLen);
    ctx.strokeRect(-8, -half, 16, leafLen);
    ctx.fillRect(-8, half - leafLen, 16, leafLen);
    ctx.strokeRect(-8, half - leafLen, 16, leafLen);

    // Glowing door status light strip (green = open, cyan = closing/idle)
    const led = openAmt > 0.45 ? '#3ff09c' : '#46e3ff';
    ctx.fillStyle = led;
    ctx.fillRect(-2, -half + 2, 4, Math.max(2, leafLen - 4));
    ctx.fillRect(-2, half - leafLen + 2, 4, Math.max(2, leafLen - 4));
    ctx.restore();
  }

  // Emergency Meeting Table in Cafeteria
  ctx.fillStyle = '#53677d';
  ctx.strokeStyle = '#182230';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(EMERGENCY_TABLE.x, EMERGENCY_TABLE.y, EMERGENCY_TABLE.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d93848';
  ctx.strokeStyle = '#fff5d5';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(EMERGENCY_TABLE.x, EMERGENCY_TABLE.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,80,95,0.28)';
  ctx.beginPath(); ctx.arc(EMERGENCY_TABLE.x, EMERGENCY_TABLE.y, 26 + Math.sin(pulse * 4) * 3, 0, Math.PI * 2); ctx.fill();

  // Iconic Room Props
  // Reactor glowing core
  ctx.fillStyle = '#1a2a42'; ctx.fillRect(100, 670, 52, 120);
  ctx.fillStyle = '#47d9ff'; ctx.beginPath(); ctx.arc(126, 730, 18 + Math.sin(pulse * 5) * 2, 0, Math.PI * 2); ctx.fill();
  // MedBay scanner pad
  ctx.fillStyle = '#1e3940'; ctx.strokeStyle = '#62f5d2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(960, 490, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Admin table
  ctx.fillStyle = '#233042'; ctx.strokeStyle = '#6ec7e8'; ctx.lineWidth = 2;
  roundRect(ctx, 1470, 845, 92, 54, 8); ctx.fill(); ctx.stroke();

  // Vents
  for (const v of VENTS) {
    ctx.fillStyle = '#1a2330';
    ctx.strokeStyle = me.role === 'impostor' ? '#ff6479' : '#64768c';
    ctx.lineWidth = me.role === 'impostor' ? 3 : 2;
    roundRect(ctx, v.x - 19, v.y - 13, 38, 26, 5);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#48596e'; ctx.lineWidth = 2;
    for (let i = -11; i <= 11; i += 7) {
      ctx.beginPath(); ctx.moveTo(v.x + i, v.y - 9); ctx.lineTo(v.x + i, v.y + 9); ctx.stroke();
    }
  }

  // Task Stations (highlight player's active unfinished tasks!)
  const myTaskIds = new Set(me.tasks.filter((t) => !t.done).map((t) => t.stationId));
  for (const st of TASK_STATIONS) {
    const isMine = myTaskIds.has(st.id);
    ctx.fillStyle = isMine ? '#f5c73d' : '#586c82';
    ctx.strokeStyle = isMine ? '#fff8dc' : '#1b2636';
    ctx.lineWidth = isMine ? 3 : 2;
    roundRect(ctx, st.x - 16, st.y - 16, 32, 32, 7);
    ctx.fill(); ctx.stroke();
    if (isMine) {
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.45 + Math.sin(pulse * 6) * 0.35})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(st.x, st.y, 26 + Math.sin(pulse * 6) * 4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Active Sabotage Fix beacon
  if (state.sabotage) {
    const fix = SABOTAGE_FIXES[state.sabotage.type];
    if (fix) {
      ctx.strokeStyle = '#ff4b5c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(fix.x, fix.y, 32 + Math.sin(pulse * 10) * 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff4b5c';
      ctx.beginPath(); ctx.arc(fix.x, fix.y, 12, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Sort bodies, pets, and robots by Y for proper overlap depth
  const drawables = [];
  for (const b of state.bodies) {
    drawables.push({ y: b.y, draw: () => drawRobot(ctx, b.x, b.y, { colorId: b.color, skin: b.skin, alive: false }) });
  }
  for (const p of state.players) {
    if (!p.alive || p.inVent) continue;
    if (p.pet && p.pet !== 'none') {
      drawables.push({
        y: p.petY - 1,
        draw: () => drawRoboDog(ctx, p.petX, p.petY, p.pet, p.facing, p.walkPhase, p.moving),
      });
    }
    drawables.push({
      y: p.y,
      draw: () => drawRobot(ctx, p.x, p.y, {
        colorId: p.color,
        skin: p.skin,
        facing: p.facing,
        walkPhase: p.walkPhase,
        moving: p.moving,
        alive: true,
        name: p.name,
        isPlayer: p.id === localId,
        isImpostorFriend: me.role === 'impostor' && p.role === 'impostor',
        vip: p.vip,
      }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  ctx.restore();

  // Dynamic Fog-of-War / Lights Sabotage vision circle
  if (showFog && me.alive) {
    const lightsOut = state.sabotage?.type === 'lights' && me.role !== 'impostor';
    const radius = me.role === 'impostor' ? Math.max(w, h) * 0.65 : lightsOut ? 145 : 330;
    const grad = ctx.createRadialGradient(w / 2, h / 2, radius * 0.5, w / 2, h / 2, radius);
    grad.addColorStop(0, 'rgba(5, 8, 15, 0)');
    grad.addColorStop(1, lightsOut ? 'rgba(4, 6, 12, 0.96)' : 'rgba(5, 8, 15, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Critical Sabotage red pulsing alarm tint
  if (state.sabotage && (state.sabotage.type === 'reactor' || state.sabotage.type === 'o2')) {
    const a = 0.08 + Math.max(0, Math.sin(pulse * 7)) * 0.16;
    ctx.fillStyle = `rgba(255, 45, 65, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function renderMinimap(ctx, w, h, state, localId) {
  ctx.clearRect(0, 0, w, h);
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;

  ctx.fillStyle = 'rgba(10, 18, 28, 0.88)';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#2d445d';
  for (const c of CORRIDORS) ctx.fillRect(c.x * sx, c.y * sy, c.w * sx, c.h * sy);

  for (const r of ROOMS) {
    ctx.fillStyle = '#3b5c78';
    ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    ctx.strokeStyle = '#7da9cf';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    ctx.fillStyle = 'rgba(255,248,220,0.85)';
    ctx.font = '700 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const shortName = (r.name[state.lang] || r.name.en).slice(0, 7);
    ctx.fillText(shortName, (r.x + r.w / 2) * sx, (r.y + r.h / 2 + 3) * sy);
  }

  const me = state.players.find((p) => p.id === localId);
  if (me) {
    // Player's unfinished tasks in yellow
    for (const task of me.tasks) {
      if (task.done) continue;
      const st = TASK_STATIONS.find((s) => s.id === task.stationId);
      if (!st) continue;
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath(); ctx.arc(st.x * sx, st.y * sy, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    // Sabotage marker
    if (state.sabotage) {
      const fix = SABOTAGE_FIXES[state.sabotage.type];
      if (fix) {
        ctx.fillStyle = '#ff4b5c';
        ctx.beginPath(); ctx.arc(fix.x * sx, fix.y * sy, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Player dot
    ctx.fillStyle = '#4ee8ff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(me.x * sx, me.y * sy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
