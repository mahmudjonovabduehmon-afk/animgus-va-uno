// Self-contained Robo Sus (Among Us–style robot social deduction) game module.
// Copy the entire `robo-sus/` folder into any project and call `roboSus.mount(container, options)`.
import { GAME_TEXT, makeGameT } from './i18n.js';
import { isMuted, playSfx, setMuted } from './audio.js';
import {
  EMERGENCY_TABLE,
  SABOTAGE_FIXES,
  TASK_STATIONS,
  VENTS,
  findPath,
  getRoomAt,
  getRoomName,
  isWalkable,
} from './core/map.js';
import {
  DONATE_BUNDLES,
  ROBO_PETS,
  ROBOT_COLORS,
  ROBOT_SKINS,
  getColorObj,
  getPetObj,
  loadEconomy,
  saveEconomy,
} from './core/store.js';
import { drawRoboDog, drawRobot, renderMinimap, renderWorld } from './renderer.js';
import { openTaskModal } from './tasks.js';

const CSS_URL = new URL('./game.css', import.meta.url).href;
const BOT_NAMES = ['Bolt-7', 'Vortex', 'Kiber', 'Nova', 'Zeta', 'Ares', 'Orion', 'Pulse', 'Echo'];

function ensureStyles() {
  if (typeof document === 'undefined') return;
  if (document.querySelector('link[data-game-css="robo-sus"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_URL;
  link.dataset.gameCss = 'robo-sus';
  document.head.append(link);
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const pickRandom = (arr, n) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
};

function spawnCircle(index, total) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return {
    x: EMERGENCY_TABLE.x + Math.cos(angle) * 126,
    y: EMERGENCY_TABLE.y + Math.sin(angle) * 116,
  };
}

function mount(container, options = {}) {
  ensureStyles();

  const {
    lang = 'uz',
    name = 'Player',
    onExit = () => {},
    onMatchStart = () => {},
    onMatchEnd = () => {},
  } = options;

  const t = makeGameT(lang);
  let eco = loadEconomy();
  let roleMode = 'random'; // 'random' | 'crew' | 'impostor'
  let phase = 'lobby';     // 'lobby' | 'roleReveal' | 'playing' | 'meeting' | 'ended'
  let state = null;
  let destroyed = false;
  let rafId = 0;
  let lastTs = 0;
  let stepSfxTimer = 0;
  let paused = false;
  let modalOpen = false;
  let showMinimap = true;
  let sabMenuOpen = false;
  let rewardCoinsThisMatch = 0;

  const keys = new Set();
  const touchDir = { x: 0, y: 0 };

  const root = el('section', { className: 'rs-scene' });
  const worldCanvas = el('canvas', { className: 'rs-canvas' });
  const worldCtx = worldCanvas.getContext('2d');
  const hudLayer = el('div', { className: 'rs-hud-layer' });
  const modalLayer = el('div', { className: 'rs-modal-layer' });
  const bannerLayer = el('div', { className: 'rs-banner-layer' });
  root.append(worldCanvas, hudLayer, modalLayer, bannerLayer);
  container.replaceChildren(root);

  const persistEco = () => saveEconomy(eco);
  const exitGame = () => {
    destroy();
    onExit();
  };

  // ==================== LOBBY / SHOP / DONATE ====================
  let previewRaf = 0;
  function renderLobby() {
    phase = 'lobby';
    modalOpen = false;
    state = null;
    modalLayer.replaceChildren();
    bannerLayer.replaceChildren();
    cancelAnimationFrame(previewRaf);

    const previewCanvas = el('canvas', { className: 'rs-preview-canvas', width: 260, height: 140 });
    const pCtx = previewCanvas.getContext('2d');
    const drawPreview = (ts) => {
      if (destroyed || phase !== 'lobby') return;
      pCtx.clearRect(0, 0, 260, 140);
      pCtx.fillStyle = 'rgba(70,227,255,0.08)';
      pCtx.beginPath(); pCtx.ellipse(130, 112, 86, 18, 0, 0, Math.PI * 2); pCtx.fill();
      drawRobot(pCtx, 108, 80, {
        colorId: eco.color,
        skin: eco.skin,
        facing: 1,
        walkPhase: ts * 0.005,
        moving: true,
        name: eco.vip ? `${name}` : name,
        scale: 1.45,
        vip: eco.vip,
      });
      if (eco.pet && eco.pet !== 'none') {
        drawRoboDog(pCtx, 168, 96, eco.pet, 1, ts * 0.005, true, 1.4);
      }
      previewRaf = requestAnimationFrame(drawPreview);
    };
    previewRaf = requestAnimationFrame(drawPreview);

    const coinBadge = el('span', { className: 'rs-pill gold', textContent: `💰 ${eco.coins}${eco.vip ? ' · ★ VIP' : ''}` });
    const modeRow = el('div', { className: 'rs-mode-row' });
    [
      ['random', t('modeRandom')],
      ['crew', t('modeCrew')],
      ['impostor', t('modeImpostor')],
    ].forEach(([id, label]) => {
      modeRow.append(el('button', {
        type: 'button',
        className: `rs-mode-btn ${roleMode === id ? 'active' : ''}`,
        textContent: label,
        onclick: () => {
          roleMode = id;
          renderLobby();
        },
      }));
    });

    const card = el(
      'div',
      { className: 'rs-lobby-card' },
      el(
        'div',
        { className: 'rs-lobby-top' },
        el('button', { type: 'button', className: 'rs-btn-back', textContent: `← ${t('menu')}`, onclick: exitGame }),
        coinBadge,
      ),
      el('h1', { className: 'rs-lobby-title', textContent: `🤖 ${t('title')}` }),
      el('div', { className: 'rs-preview-wrap' }, previewCanvas),
      el('small', { textContent: `${t('roleMode')}:`, style: 'opacity:0.8' }),
      modeRow,
      el(
        'div',
        { className: 'rs-lobby-btns' },
        el('button', { type: 'button', className: 'rs-btn-primary', textContent: `▶ ${t('play')}`, onclick: startMatch }),
        el('button', { type: 'button', className: 'rs-btn-shop', textContent: `🛍 ${t('shop')}`, onclick: () => openShop('skins') }),
        el('button', { type: 'button', className: 'rs-btn-donate', textContent: `💖 ${t('donate')}`, onclick: openDonate }),
      ),
    );
    hudLayer.replaceChildren(el('div', { className: 'rs-lobby' }, card));
  }

  function openShop(activeTab = 'skins') {
    const close = () => { modalLayer.replaceChildren(); if (phase === 'lobby') renderLobby(); };
    const box = el('div', { className: 'rs-shop-box' });
    const header = el(
      'div',
      { className: 'rs-task-header' },
      el('b', { textContent: `🛍 ${t('shop')} · 💰 ${eco.coins}` }),
      el('button', { type: 'button', className: 'rs-close-btn', textContent: '✕', onclick: close }),
    );
    const tabs = el('div', { className: 'rs-tabs' });
    [
      ['skins', t('skins')],
      ['pets', t('pets')],
      ['colors', t('colors')],
    ].forEach(([id, label]) => {
      tabs.append(el('button', {
        type: 'button',
        className: activeTab === id ? 'active' : '',
        textContent: label,
        onclick: () => openShop(id),
      }));
    });
    const grid = el('div', { className: 'rs-shop-grid' });

    if (activeTab === 'skins') {
      for (const skin of ROBOT_SKINS) {
        const owned = eco.ownedSkins.includes(skin.id) || (skin.id === 'golden' && eco.vip);
        const equipped = eco.skin === skin.id;
        const c = el('canvas', { width: 76, height: 76 });
        drawRobot(c.getContext('2d'), 38, 48, { colorId: eco.color, skin: skin.id, scale: 1.0, vip: skin.id === 'golden' });
        const btn = el('button', {
          type: 'button',
          className: equipped ? 'active' : owned ? 'owned' : '',
          textContent: equipped ? t('equipped') : owned ? t('equip') : `💰 ${skin.price}`,
          disabled: !owned && eco.coins < skin.price,
          onclick: () => {
            if (owned) {
              eco.skin = skin.id;
            } else if (eco.coins >= skin.price) {
              eco.coins -= skin.price;
              eco.ownedSkins.push(skin.id);
              eco.skin = skin.id;
              playSfx('coin');
            }
            persistEco();
            openShop('skins');
          },
        });
        grid.append(el('div', { className: `rs-shop-item ${equipped ? 'equipped' : ''}` }, c, el('small', { textContent: skin.name[lang] ?? skin.name.en }), btn));
      }
    } else if (activeTab === 'pets') {
      for (const pet of ROBO_PETS) {
        const owned = eco.ownedPets.includes(pet.id);
        const equipped = eco.pet === pet.id;
        const c = el('canvas', { width: 76, height: 64 });
        if (pet.id !== 'none') drawRoboDog(c.getContext('2d'), 38, 40, pet.id, 1, 0, false, 1.35);
        else {
          const g = c.getContext('2d');
          g.fillStyle = '#9bb0c7'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.fillText('∅', 38, 40);
        }
        const btn = el('button', {
          type: 'button',
          className: equipped ? 'active' : owned ? 'owned' : '',
          textContent: equipped ? t('equipped') : owned ? t('equip') : `💰 ${pet.price}`,
          disabled: !owned && eco.coins < pet.price,
          onclick: () => {
            if (owned) {
              eco.pet = pet.id;
            } else if (eco.coins >= pet.price) {
              eco.coins -= pet.price;
              eco.ownedPets.push(pet.id);
              eco.pet = pet.id;
              playSfx('coin');
            }
            persistEco();
            openShop('pets');
          },
        });
        grid.append(el('div', { className: `rs-shop-item ${equipped ? 'equipped' : ''}` }, c, el('small', { textContent: pet.name[lang] ?? pet.name.en }), btn));
      }
    } else {
      for (const col of ROBOT_COLORS) {
        const equipped = eco.color === col.id;
        grid.append(el(
          'div',
          { className: `rs-shop-item ${equipped ? 'equipped' : ''}` },
          el('div', { className: 'rs-swatch', style: `background:${col.hex}` }),
          el('small', { textContent: col.name[lang] ?? col.name.en }),
          el('button', {
            type: 'button',
            className: equipped ? 'active' : 'owned',
            textContent: equipped ? t('equipped') : t('equip'),
            onclick: () => {
              eco.color = col.id;
              persistEco();
              openShop('colors');
            },
          }),
        ));
      }
    }

    box.append(header, tabs, grid);
    modalLayer.replaceChildren(el('div', { className: 'rs-modal-backdrop' }, box));
  }

  function openDonate() {
    const close = () => { modalLayer.replaceChildren(); if (phase === 'lobby') renderLobby(); };
    const box = el('div', { className: 'rs-shop-box' });
    box.append(
      el(
        'div',
        { className: 'rs-task-header' },
        el('b', { textContent: `💖 ${t('donateTitle')}` }),
        el('button', { type: 'button', className: 'rs-close-btn', textContent: '✕', onclick: close }),
      ),
      el('div', { className: 'rs-donate-note', textContent: t('donateNote') }),
      ...DONATE_BUNDLES.map((bundle) => el(
        'div',
        { className: 'rs-donate-card' },
        el(
          'div',
          { style: 'text-align:left' },
          el('b', { textContent: `${bundle.label} 💰`, style: 'display:block;font-size:16px' }),
          el('small', { textContent: `${bundle.tag[lang] ?? bundle.tag.en} · ${bundle.fakePrice}`, style: 'opacity:0.8' }),
        ),
        el('button', {
          type: 'button',
          textContent: t('donateGet'),
          onclick: () => {
            eco.coins += bundle.coins;
            if (bundle.vip) {
              eco.vip = true;
              if (!eco.ownedSkins.includes('golden')) eco.ownedSkins.push('golden');
            }
            persistEco();
            playSfx('coin');
            openDonate();
          },
        }),
      )),
      el('div', { className: 'rs-pill gold', textContent: `${t('coins')}: 💰 ${eco.coins}${eco.vip ? ' · ★ VIP' : ''}` }),
    );
    modalLayer.replaceChildren(el('div', { className: 'rs-modal-backdrop' }, box));
  }

  // ==================== MATCH SETUP ====================
  function startMatch() {
    cancelAnimationFrame(previewRaf);
    onMatchStart();
    rewardCoinsThisMatch = 0;
    modalOpen = false;
    sabMenuOpen = false;

    const total = 10;
    const otherColors = pickRandom(ROBOT_COLORS.map((c) => c.id).filter((id) => id !== eco.color), total - 1);
    const otherSkins = ROBOT_SKINS.map((s) => s.id).filter((id) => id !== 'golden');
    const otherPets = ROBO_PETS.map((p) => p.id);

    const players = [];
    for (let i = 0; i < total; i++) {
      const sp = spawnCircle(i, total);
      const isMe = i === 0;
      const tasks = pickRandom(TASK_STATIONS, 5).map((st) => ({ stationId: st.id, done: false }));
      players.push({
        id: isMe ? 'p1' : `bot${i}`,
        name: isMe ? name : BOT_NAMES[i - 1],
        isBot: !isMe,
        color: isMe ? eco.color : otherColors[i - 1],
        skin: isMe ? eco.skin : otherSkins[(i * 3) % otherSkins.length],
        pet: isMe ? eco.pet : (i % 3 === 0 ? otherPets[(i % (otherPets.length - 1)) + 1] : 'none'),
        vip: isMe ? eco.vip : false,
        role: 'crew',
        alive: true,
        inVent: false,
        ventId: null,
        x: sp.x,
        y: sp.y,
        petX: sp.x - 28,
        petY: sp.y + 8,
        facing: sp.x < EMERGENCY_TABLE.x ? 1 : -1,
        walkPhase: 0,
        moving: false,
        tasks,
        killCooldown: 10,
        // AI state
        path: [],
        waitTimer: 0.5 + Math.random() * 1.5,
        taskTargetId: null,
        lastSeen: null, // { id, name, roomId }
        suspectedId: null,
      });
    }

    // Assign 2 Impostors respecting player's chosen role mode
    let impIds = [];
    if (roleMode === 'impostor') {
      impIds = ['p1', pickRandom(players.slice(1).map((p) => p.id), 1)[0]];
    } else if (roleMode === 'crew') {
      impIds = pickRandom(players.slice(1).map((p) => p.id), 2);
    } else {
      impIds = pickRandom(players.map((p) => p.id), 2);
    }
    players.forEach((p) => { if (impIds.includes(p.id)) p.role = 'impostor'; });

    state = {
      lang,
      players,
      bodies: [],
      sabotage: null, // { type: 'lights'|'reactor'|'o2', timer }
      sabotageCooldown: 12,
      meetingCooldown: 15,
      emergencyCallsLeft: 2,
      meeting: null,
      winner: null,
      winReason: '',
    };

    phase = 'roleReveal';
    const me = players[0];
    buildGameplayHud();
    bannerLayer.replaceChildren(
      el(
        'div',
        { className: `rs-role-banner ${me.role === 'impostor' ? 'imp' : 'crew'}` },
        el('h1', { textContent: me.role === 'impostor' ? t('impTitle') : t('crewTitle') }),
        el('p', { textContent: me.role === 'impostor' ? t('impDesc') : t('crewDesc') }),
      ),
    );
    playSfx(me.role === 'impostor' ? 'sabotage' : 'taskDone');

    setTimeout(() => {
      if (destroyed || phase !== 'roleReveal') return;
      phase = 'playing';
      bannerLayer.replaceChildren();
    }, 2200);
  }

  // ==================== GAMEPLAY HUD ====================
  let hudRefs = null;
  function buildGameplayHud() {
    const me = state.players[0];
    const roomPill = el('span', { className: 'rs-pill', textContent: 'Kafeteriya' });
    const coinPill = el('span', { className: 'rs-pill gold', textContent: `💰 ${eco.coins}` });
    const sabPill = el('span', { className: 'rs-pill danger', style: 'display:none' });
    const taskFill = el('div', { className: 'rs-task-bar-fill', style: 'width:0%' });
    const taskList = el('div', { className: 'rs-task-list' });
    const muteBtn = el('button', {
      type: 'button',
      className: 'rs-pill',
      textContent: isMuted() ? '🔇' : '🔊',
      onclick: () => { setMuted(!isMuted()); muteBtn.textContent = isMuted() ? '🔇' : '🔊'; },
    });
    const mapBtn = el('button', {
      type: 'button',
      className: 'rs-pill',
      textContent: `🗺 ${t('map')}`,
      onclick: () => { showMinimap = !showMinimap; minimapCanvas.classList.toggle('hidden', !showMinimap); },
    });
    const backBtn = el('button', { type: 'button', className: 'rs-pill', textContent: `← ${t('lobby')}`, onclick: renderLobby });
    const minimapCanvas = el('canvas', { className: `rs-minimap-canvas ${showMinimap ? '' : 'hidden'}`, width: 204, height: 128 });

    const top = el(
      'div',
      { className: 'rs-hud-top' },
      el(
        'div',
        { className: 'rs-hud-left' },
        el('div', { className: 'rs-hud-row' }, backBtn, muteBtn, coinPill, roomPill),
        el('div', { className: 'rs-task-bar-wrap' }, el('small', { textContent: t('taskProgress') }), el('div', { className: 'rs-task-bar' }, taskFill)),
        taskList,
        sabPill,
      ),
      el('div', { className: 'rs-hud-right' }, mapBtn, minimapCanvas),
    );

    // Touch D-Pad
    const mkDir = (label, dx, dy) => {
      const btn = el('button', { type: 'button', textContent: label });
      const on = (e) => { e.preventDefault(); touchDir.x = dx; touchDir.y = dy; };
      const off = (e) => { e.preventDefault(); if (touchDir.x === dx && touchDir.y === dy) { touchDir.x = 0; touchDir.y = 0; } };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('pointercancel', off);
      return btn;
    };
    const dpad = el(
      'div',
      { className: 'rs-dpad' },
      el('div', { className: 'empty' }), mkDir('▲', 0, -1), el('div', { className: 'empty' }),
      mkDir('◄', -1, 0), el('div', { className: 'empty' }), mkDir('►', 1, 0),
      el('div', { className: 'empty' }), mkDir('▼', 0, 1), el('div', { className: 'empty' }),
    );

    // Right Action Buttons
    const useBtn = el('button', { type: 'button', className: 'rs-action-btn use', onclick: triggerUse }, el('span', { textContent: '⚙' }), t('use'));
    const reportBtn = el('button', { type: 'button', className: 'rs-action-btn report', onclick: triggerReport }, el('span', { textContent: '📣' }), t('report'));
    const killBtn = el('button', { type: 'button', className: 'rs-action-btn kill', onclick: triggerKill }, el('span', { textContent: '⚔' }), t('kill'));
    const ventBtn = el('button', { type: 'button', className: 'rs-action-btn vent', onclick: triggerVent }, el('span', { textContent: '🕳' }), t('vent'));
    const sabBtn = el('button', { type: 'button', className: 'rs-action-btn sab', onclick: openSabotageMenu }, el('span', { textContent: '⚠' }), t('sabotage'));

    const actions = el('div', { className: 'rs-actions' });
    if (me.role === 'impostor') actions.append(killBtn, ventBtn, sabBtn, reportBtn, useBtn);
    else actions.append(reportBtn, useBtn);

    const ventBar = el('div', { className: 'rs-vent-bar', style: 'display:none' });

    hudLayer.replaceChildren(top, dpad, actions, ventBar);
    hudRefs = {
      roomPill, coinPill, sabPill, taskFill, taskList,
      minimapCtx: minimapCanvas.getContext('2d'),
      useBtn, reportBtn, killBtn, ventBtn, sabBtn, ventBar,
    };
  }

  // ==================== PLAYER ACTIONS ====================
  function findNearbyBody(p) {
    return state.bodies.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < 118) || null;
  }
  function findKillTarget(imp) {
    let best = null;
    let bestD = 98;
    for (const other of state.players) {
      if (!other.alive || other.inVent || other.role === 'impostor' || other.id === imp.id) continue;
      const d = Math.hypot(other.x - imp.x, other.y - imp.y);
      if (d < bestD) { bestD = d; best = other; }
    }
    return best;
  }
  function findNearbyVent(p) {
    return VENTS.find((v) => Math.hypot(v.x - p.x, v.y - p.y) < 82) || null;
  }
  function findNearbyTask(p) {
    for (const task of p.tasks) {
      if (task.done) continue;
      const st = TASK_STATIONS.find((s) => s.id === task.stationId);
      if (st && Math.hypot(st.x - p.x, st.y - p.y) < 78) return { task, station: st };
    }
    return null;
  }
  function isNearSabotageFix(p) {
    if (!state.sabotage) return false;
    const fix = SABOTAGE_FIXES[state.sabotage.type];
    return fix && Math.hypot(fix.x - p.x, fix.y - p.y) < 88;
  }
  function isNearEmergency(p) {
    return state.meetingCooldown <= 0 && state.emergencyCallsLeft > 0 && Math.hypot(EMERGENCY_TABLE.x - p.x, EMERGENCY_TABLE.y - p.y) < EMERGENCY_TABLE.useRadius;
  }

  function triggerUse() {
    if (phase !== 'playing' || modalOpen) return;
    const me = state.players[0];
    if (!me.alive || me.inVent) return;

    if (isNearSabotageFix(me)) {
      state.sabotage = null;
      playSfx('taskDone');
      eco.coins += 20;
      rewardCoinsThisMatch += 20;
      persistEco();
      return;
    }

    if (isNearEmergency(me)) {
      state.emergencyCallsLeft--;
      startMeeting(me.id, null);
      return;
    }

    const found = findNearbyTask(me);
    if (found) {
      modalOpen = true;
      playSfx('taskOpen');
      openTaskModal(
        modalLayer,
        found.station.type,
        found.station.label[lang] ?? found.station.label.en,
        t,
        () => {
          found.task.done = true;
          modalOpen = false;
          eco.coins += 15;
          rewardCoinsThisMatch += 15;
          persistEco();
          playSfx('taskDone');
          checkWinCondition();
        },
        () => {
          modalOpen = false;
          modalLayer.replaceChildren();
        },
      );
    }
  }

  function triggerReport() {
    if (phase !== 'playing' || modalOpen) return;
    const me = state.players[0];
    if (!me.alive || me.inVent) return;
    const body = findNearbyBody(me);
    if (body) startMeeting(me.id, body);
  }

  function triggerKill() {
    if (phase !== 'playing' || modalOpen) return;
    const me = state.players[0];
    if (!me.alive || me.role !== 'impostor' || me.killCooldown > 0 || me.inVent) return;
    const target = findKillTarget(me);
    if (!target) return;
    executeKill(me, target);
    eco.coins += 40;
    rewardCoinsThisMatch += 40;
    persistEco();
  }

  function executeKill(killer, victim) {
    victim.alive = false;
    killer.x = victim.x;
    killer.y = victim.y;
    killer.killCooldown = 12;
    state.bodies.push({
      id: victim.id,
      name: victim.name,
      color: victim.color,
      skin: victim.skin,
      x: victim.x,
      y: victim.y,
      roomId: getRoomAt(victim.x, victim.y)?.id || null,
    });
    if (killer.id === 'p1' || Math.hypot(state.players[0].x - victim.x, state.players[0].y - victim.y) < 380) {
      playSfx('kill');
    }
    checkWinCondition();
  }

  function triggerVent() {
    if (phase !== 'playing' || modalOpen) return;
    const me = state.players[0];
    if (!me.alive || me.role !== 'impostor') return;
    if (me.inVent) {
      me.inVent = false;
      me.ventId = null;
      playSfx('vent');
      hudRefs.ventBar.style.display = 'none';
      return;
    }
    const vent = findNearbyVent(me);
    if (!vent) return;
    me.inVent = true;
    me.ventId = vent.id;
    me.x = vent.x;
    me.y = vent.y;
    playSfx('vent');
    updateVentBar();
  }

  function updateVentBar() {
    const me = state.players[0];
    if (!me.inVent) { hudRefs.ventBar.style.display = 'none'; return; }
    const vent = VENTS.find((v) => v.id === me.ventId);
    const btns = (vent?.links || []).map((targetId) => {
      const target = VENTS.find((v) => v.id === targetId);
      return el('button', {
        type: 'button',
        textContent: `→ ${getRoomName(target.room, lang)}`,
        onclick: () => {
          me.ventId = target.id;
          me.x = target.x;
          me.y = target.y;
          playSfx('vent');
          updateVentBar();
        },
      });
    });
    btns.push(el('button', { type: 'button', textContent: t('ventExit'), style: 'background:#d93848', onclick: triggerVent }));
    hudRefs.ventBar.replaceChildren(...btns);
    hudRefs.ventBar.style.display = 'flex';
  }

  function openSabotageMenu() {
    if (phase !== 'playing' || modalOpen) return;
    const me = state.players[0];
    if (!me.alive || me.role !== 'impostor' || state.sabotage || state.sabotageCooldown > 0) return;
    sabMenuOpen = !sabMenuOpen;
    if (!sabMenuOpen) { modalLayer.replaceChildren(); return; }
    const close = () => { sabMenuOpen = false; modalLayer.replaceChildren(); };
    const startSab = (type) => {
      state.sabotage = { type, timer: type === 'lights' ? 999 : 35 };
      state.sabotageCooldown = 25;
      playSfx('sabotage');
      close();
    };
    modalLayer.replaceChildren(
      el(
        'div',
        { className: 'rs-modal-backdrop' },
        el(
          'div',
          { className: 'rs-task-box' },
          el('div', { className: 'rs-task-header' }, el('b', { textContent: `⚠ ${t('sabotage')}` }), el('button', { type: 'button', className: 'rs-close-btn', textContent: '✕', onclick: close })),
          el('button', { type: 'button', className: 'rs-action-big', textContent: `💡 ${t('sabLights')}`, onclick: () => startSab('lights') }),
          el('button', { type: 'button', className: 'rs-action-big', style: 'background:#e84855;color:#fff', textContent: `☢ ${t('sabReactor')}`, onclick: () => startSab('reactor') }),
          el('button', { type: 'button', className: 'rs-action-big', style: 'background:#2bb69c;color:#051e1a', textContent: `💨 ${t('sabO2')}`, onclick: () => startSab('o2') }),
        ),
      ),
    );
  }

  // ==================== MEETING & VOTING ====================
  function startMeeting(reporterId, body) {
    phase = 'meeting';
    modalOpen = true;
    sabMenuOpen = false;
    state.bodies = [];
    if (state.sabotage && state.sabotage.type !== 'lights') state.sabotage = null;
    playSfx('report');

    // Pull all robots out of vents back to Cafeteria circle
    state.players.forEach((p, i) => {
      const sp = spawnCircle(i, state.players.length);
      p.inVent = false;
      p.ventId = null;
      p.x = sp.x;
      p.y = sp.y;
      p.petX = sp.x - 24;
      p.petY = sp.y + 8;
      p.path = [];
      p.killCooldown = Math.max(p.killCooldown, 10);
    });
    hudRefs.ventBar.style.display = 'none';

    const reporter = state.players.find((p) => p.id === reporterId);
    const messages = [];
    if (body) {
      const roomName = getRoomName(body.roomId, lang);
      messages.push({ who: reporter.name, color: getColorObj(reporter.color).hex, text: `${t('bodyFound')} (${roomName})!` });
    } else {
      messages.push({ who: reporter.name, color: getColorObj(reporter.color).hex, text: `${t('calledEmergency')}!` });
    }

    // Bots share genuine sightings
    const aliveBots = state.players.filter((p) => p.alive && p.isBot);
    for (const bot of pickRandom(aliveBots, Math.min(4, aliveBots.length))) {
      if (bot.role === 'impostor') {
        const innocent = pickRandom(state.players.filter((p) => p.alive && p.role === 'crew'), 1)[0];
        if (innocent) {
          messages.push({ who: bot.name, color: getColorObj(bot.color).hex, text: lang === 'uz' ? `${innocent.name} sal g‘alati ko‘rindi…` : lang === 'ru' ? `${innocent.name} вёл себя странно…` : `${innocent.name} looked sus…` });
        }
      } else if (bot.lastSeen && state.players.find((p) => p.id === bot.lastSeen.id)?.alive) {
        const rn = getRoomName(bot.lastSeen.roomId, lang);
        messages.push({ who: bot.name, color: getColorObj(bot.color).hex, text: lang === 'uz' ? `${bot.lastSeen.name} ni ${rn} da ko‘rdim.` : lang === 'ru' ? `Я видел ${bot.lastSeen.name} в ${rn}.` : `I saw ${bot.lastSeen.name} in ${rn}.` });
      }
    }

    state.meeting = {
      timer: 25,
      votes: {}, // voterId -> targetId | 'skip'
      resolved: false,
      messages,
    };

    // AI bots cast votes staggered slightly
    for (const bot of aliveBots) {
      setTimeout(() => {
        if (destroyed || phase !== 'meeting' || !state?.meeting || state.meeting.resolved) return;
        if (bot.role === 'impostor') {
          const targets = state.players.filter((p) => p.alive && p.role === 'crew');
          state.meeting.votes[bot.id] = Math.random() < 0.7 && targets.length ? pickRandom(targets, 1)[0].id : 'skip';
        } else {
          const suspects = state.players.filter((p) => p.alive && p.id !== bot.id);
          const sawImp = bot.lastSeen && state.players.find((p) => p.id === bot.lastSeen.id)?.role === 'impostor';
          if (sawImp && Math.random() < 0.65) state.meeting.votes[bot.id] = bot.lastSeen.id;
          else if (Math.random() < 0.45) state.meeting.votes[bot.id] = 'skip';
          else state.meeting.votes[bot.id] = pickRandom(suspects, 1)[0]?.id || 'skip';
        }
        renderMeetingModal();
        checkAllVotesCast();
      }, 900 + Math.random() * 4800);
    }

    renderMeetingModal();
  }

  function renderMeetingModal() {
    if (!state?.meeting) return;
    const m = state.meeting;
    const me = state.players[0];
    const myVote = m.votes[me.id];

    const grid = el('div', { className: 'rs-vote-grid' });
    for (const p of state.players) {
      const voters = Object.entries(m.votes).filter(([, v]) => v === p.id).map(([vid]) => state.players.find((x) => x.id === vid));
      const chips = el('div', { className: 'rs-vote-chips' });
      if (m.resolved || myVote) {
        voters.forEach((v) => { if (v) chips.append(el('span', { className: 'rs-vote-chip', style: `background:${getColorObj(v.color).hex}` })); });
      }
      grid.append(el(
        'button',
        {
          type: 'button',
          className: `rs-vote-card ${!p.alive ? 'dead' : ''} ${myVote === p.id ? 'voted-me' : ''}`,
          disabled: !me.alive || !p.alive || Boolean(myVote) || m.resolved,
          onclick: () => castVote(p.id),
        },
        el('div', { className: 'rs-vote-dot', style: `background:${getColorObj(p.color).hex}` }),
        el('div', { className: 'rs-vote-info' }, el('b', { textContent: `${p.name}${p.id === 'p1' ? ` (${t('you')})` : ''}` }), el('div', { textContent: p.alive ? t('alive') : `✕ ${t('dead')}`, style: 'opacity:0.7;font-size:10px' })),
        chips,
      ));
    }

    const skipVoters = Object.entries(m.votes).filter(([, v]) => v === 'skip').length;
    const chat = el('div', { className: 'rs-chat-log' },
      ...m.messages.map((msg) => el('div', {}, el('b', { textContent: `${msg.who}: `, style: `color:${msg.color}` }), el('span', { textContent: msg.text }))),
    );

    const box = el(
      'div',
      { className: 'rs-meeting-box' },
      el('div', { className: 'rs-task-header' }, el('b', { textContent: `📣 ${t('meeting')}` }), el('span', { className: 'rs-pill gold', textContent: `⏱ ${Math.ceil(m.timer)}s` })),
      chat,
      grid,
      el('button', {
        type: 'button',
        className: 'rs-action-big',
        style: 'width:100%',
        textContent: `${t('skipVote')}${myVote || m.resolved ? ` (${skipVoters})` : ''}`,
        disabled: !me.alive || Boolean(myVote) || m.resolved,
        onclick: () => castVote('skip'),
      }),
    );
    modalLayer.replaceChildren(el('div', { className: 'rs-modal-backdrop' }, box));
  }

  function castVote(targetId) {
    if (!state?.meeting || state.meeting.resolved || state.meeting.votes.p1) return;
    state.meeting.votes.p1 = targetId;
    playSfx('vote');
    renderMeetingModal();
    checkAllVotesCast();
  }

  function checkAllVotesCast() {
    if (!state?.meeting || state.meeting.resolved) return;
    const aliveIds = state.players.filter((p) => p.alive).map((p) => p.id);
    if (aliveIds.every((id) => state.meeting.votes[id])) resolveMeeting();
  }

  function resolveMeeting() {
    const m = state.meeting;
    if (!m || m.resolved) return;
    m.resolved = true;
    const counts = new Map();
    for (const v of Object.values(m.votes)) counts.set(v, (counts.get(v) || 0) + 1);
    let topId = 'skip';
    let topCount = 0;
    let tie = false;
    for (const [id, c] of counts) {
      if (c > topCount) { topId = id; topCount = c; tie = false; }
      else if (c === topCount) tie = true;
    }

    let ejectionMsg = t('noOneEjected');
    let wasImp = false;
    if (!tie && topId !== 'skip') {
      const target = state.players.find((p) => p.id === topId);
      if (target) {
        target.alive = false;
        wasImp = target.role === 'impostor';
        ejectionMsg = `${target.name} ${t('ejected')} — ${wasImp ? t('wasImpostor') : t('wasNotImpostor')}`;
        if (wasImp && state.players[0].role === 'crew' && m.votes.p1 === target.id) {
          eco.coins += 60;
          rewardCoinsThisMatch += 60;
          persistEco();
        }
      }
    }

    modalLayer.replaceChildren();
    bannerLayer.replaceChildren(
      el('div', { className: `rs-role-banner ${wasImp ? 'crew' : 'imp'}` }, el('h2', { textContent: ejectionMsg, style: 'padding:0 20px' })),
    );

    setTimeout(() => {
      if (destroyed || !state) return;
      bannerLayer.replaceChildren();
      state.meeting = null;
      state.meetingCooldown = 15;
      modalOpen = false;
      if (!checkWinCondition()) phase = 'playing';
    }, 2400);
  }

  // ==================== WIN CHECK ====================
  function checkWinCondition() {
    if (!state || phase === 'ended') return true;
    const aliveCrew = state.players.filter((p) => p.alive && p.role === 'crew').length;
    const aliveImp = state.players.filter((p) => p.alive && p.role === 'impostor').length;
    const allTasks = state.players.filter((p) => p.role === 'crew').flatMap((p) => p.tasks);
    const doneTasks = allTasks.filter((tk) => tk.done).length;

    if (aliveImp === 0) return endMatch('crew', t('winVote'));
    if (allTasks.length > 0 && doneTasks >= allTasks.length) return endMatch('crew', t('winTasks'));
    if (aliveImp >= aliveCrew) return endMatch('impostor', t('winKills'));
    return false;
  }

  function endMatch(winner, reason) {
    phase = 'ended';
    modalOpen = true;
    state.winner = winner;
    state.winReason = reason;
    const me = state.players[0];
    const won = me.role === winner;
    const bonus = won ? 120 : 30;
    eco.coins += bonus;
    rewardCoinsThisMatch += bonus;
    eco.matches++;
    if (won) eco.wins++;
    persistEco();

    playSfx(won ? 'win' : 'lose');
    onMatchEnd({ won, score: rewardCoinsThisMatch, result: { winner, reason } });

    const imps = state.players.filter((p) => p.role === 'impostor').map((p) => p.name).join(', ');
    modalLayer.replaceChildren(
      el(
        'div',
        { className: 'rs-modal-backdrop' },
        el(
          'div',
          { className: 'rs-end-box' },
          el('h1', { textContent: winner === 'crew' ? t('crewWin') : t('impWin'), style: `color:${winner === 'crew' ? '#46e3ff' : '#ff526b'};margin:0` }),
          el('p', { textContent: reason }),
          el('p', { textContent: `${t('modeImpostor')}: ${imps}`, style: 'color:#ff9aa8;font-weight:800' }),
          el('div', { className: 'rs-pill gold', textContent: `${t('reward')}: +${rewardCoinsThisMatch} 💰` }),
          el('button', { type: 'button', className: 'rs-btn-primary', textContent: `▶ ${t('again')}`, onclick: startMatch }),
          el('button', { type: 'button', className: 'rs-btn-shop', textContent: `🛍 ${t('shop')}`, onclick: () => openShop('skins') }),
          el('button', { type: 'button', className: 'rs-btn-back', textContent: `← ${t('lobby')}`, onclick: renderLobby }),
        ),
      ),
    );
    return true;
  }

  // ==================== AI & PHYSICS TICK ====================
  function moveWithCollision(p, dx, dy) {
    if (dx === 0 && dy === 0) { p.moving = false; return; }
    let moved = false;
    if (isWalkable(p.x + dx, p.y, 16)) { p.x += dx; moved = true; }
    if (isWalkable(p.x, p.y + dy, 16)) { p.y += dy; moved = true; }
    p.moving = moved;
    if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
    if (moved) p.walkPhase += Math.hypot(dx, dy) * 0.14;
  }

  function updatePet(p, dt) {
    if (!p.pet || p.pet === 'none') return;
    const tx = p.x - p.facing * 32;
    const ty = p.y + 8;
    const dx = tx - p.petX;
    const dy = ty - p.petY;
    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      const sp = Math.min(dist, 220 * dt);
      p.petX += (dx / dist) * sp;
      p.petY += (dy / dist) * sp;
    }
  }

  function updateBot(bot, dt) {
    if (!bot.alive || bot.inVent) return;
    bot.killCooldown = Math.max(0, bot.killCooldown - dt);

    // Record nearby robot sighting for smart voting
    const myRoom = getRoomAt(bot.x, bot.y);
    for (const other of state.players) {
      if (other.id === bot.id || !other.alive || other.inVent) continue;
      if (Math.hypot(other.x - bot.x, other.y - bot.y) < 180) {
        bot.lastSeen = { id: other.id, name: other.name, roomId: myRoom?.id || null };
      }
    }

    // Crewmate reports nearby body
    if (bot.role === 'crew') {
      const body = state.bodies.find((b) => Math.hypot(b.x - bot.x, b.y - bot.y) < 130);
      if (body && Math.random() < 0.08) {
        startMeeting(bot.id, body);
        return;
      }
    }

    // Impostor AI kills an isolated crewmate
    if (bot.role === 'impostor' && bot.killCooldown <= 0) {
      const target = findKillTarget(bot);
      if (target) {
        const witnesses = state.players.filter((p) => p.alive && p.id !== bot.id && p.id !== target.id && p.role === 'crew' && Math.hypot(p.x - bot.x, p.y - bot.y) < 280).length;
        if (witnesses === 0 && Math.random() < 0.14) {
          executeKill(bot, target);
          return;
        }
      }
    }

    // If waiting at a task/spot
    if (bot.waitTimer > 0) {
      bot.waitTimer -= dt;
      bot.moving = false;
      if (bot.waitTimer <= 0 && bot.role === 'crew' && bot.taskTargetId) {
        const tk = bot.tasks.find((x) => x.stationId === bot.taskTargetId);
        if (tk) { tk.done = true; checkWinCondition(); }
        bot.taskTargetId = null;
      }
      return;
    }

    // Choose a new destination if no path
    if (!bot.path.length) {
      if (state.sabotage && bot.role === 'crew' && Math.random() < 0.7) {
        const fix = SABOTAGE_FIXES[state.sabotage.type];
        if (fix) {
          bot.path = findPath(bot.x, bot.y, fix.x, fix.y);
          bot.taskTargetId = '__sab__';
        }
      } else {
        const nextTask = bot.tasks.find((x) => !x.done);
        const st = nextTask
          ? TASK_STATIONS.find((s) => s.id === nextTask.stationId)
          : pickRandom(TASK_STATIONS, 1)[0];
        if (st) {
          bot.path = findPath(bot.x, bot.y, st.x, st.y);
          bot.taskTargetId = nextTask ? nextTask.stationId : null;
        }
      }
    }

    // Follow waypoint path
    if (bot.path.length) {
      const wp = bot.path[0];
      const dx = wp.x - bot.x;
      const dy = wp.y - bot.y;
      const d = Math.hypot(dx, dy);
      if (d < 20) {
        bot.path.shift();
        if (!bot.path.length) {
          if (bot.taskTargetId === '__sab__' && state.sabotage) {
            state.sabotage = null;
            bot.taskTargetId = null;
          } else {
            bot.waitTimer = 2.6 + Math.random() * 2.8;
          }
        }
      } else {
        const sp = 148 * dt;
        moveWithCollision(bot, (dx / d) * sp, (dy / d) * sp);
      }
    }
  }

  function updateGame(dt) {
    if (!state || phase === 'ended') return;

    if (phase === 'meeting' && state.meeting && !state.meeting.resolved) {
      state.meeting.timer -= dt;
      if (state.meeting.timer <= 0) resolveMeeting();
      else {
        const pill = modalLayer.querySelector('.rs-meeting-box .rs-pill');
        if (pill) pill.textContent = `⏱ ${Math.ceil(state.meeting.timer)}s`;
      }
      return;
    }

    if (phase !== 'playing') return;

    state.meetingCooldown = Math.max(0, state.meetingCooldown - dt);
    state.sabotageCooldown = Math.max(0, state.sabotageCooldown - dt);

    if (state.sabotage && (state.sabotage.type === 'reactor' || state.sabotage.type === 'o2')) {
      state.sabotage.timer -= dt;
      if (state.sabotage.timer <= 0) {
        endMatch('impostor', t('winSabotage'));
        return;
      }
    }

    const me = state.players[0];
    me.killCooldown = Math.max(0, me.killCooldown - dt);

    if (!modalOpen && !me.inVent && me.alive) {
      let ix = touchDir.x;
      let iy = touchDir.y;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      const len = Math.hypot(ix, iy);
      if (len > 0) {
        const speed = 225 * dt;
        moveWithCollision(me, (ix / len) * speed, (iy / len) * speed);
        stepSfxTimer -= dt;
        if (stepSfxTimer <= 0) { playSfx('step'); stepSfxTimer = 0.28; }
      } else {
        me.moving = false;
      }
    } else {
      me.moving = false;
    }

    updatePet(me, dt);

    for (let i = 1; i < state.players.length; i++) {
      updateBot(state.players[i], dt);
      updatePet(state.players[i], dt);
    }

    refreshHud();
  }

  function refreshHud() {
    if (!hudRefs || !state) return;
    const me = state.players[0];
    const room = getRoomAt(me.x, me.y);
    hudRefs.roomPill.textContent = room ? (room.name[lang] ?? room.name.en) : (lang === 'uz' ? 'Yo‘lak' : lang === 'ru' ? 'Коридор' : 'Hallway');
    hudRefs.coinPill.textContent = `💰 ${eco.coins}`;

    const allTasks = state.players.filter((p) => p.role === 'crew').flatMap((p) => p.tasks);
    const doneTasks = allTasks.filter((tk) => tk.done).length;
    const pct = allTasks.length ? Math.round((doneTasks / allTasks.length) * 100) : 0;
    hudRefs.taskFill.style.width = `${pct}%`;

    if (me.role === 'impostor') {
      hudRefs.taskList.replaceChildren(el('div', { className: 'imp', textContent: `⚠ ${t('impTitle')}` }));
    } else {
      hudRefs.taskList.replaceChildren(
        ...me.tasks.map((tk) => {
          const st = TASK_STATIONS.find((s) => s.id === tk.stationId);
          return el('div', { className: tk.done ? 'done' : '', textContent: `${tk.done ? '✓' : '○'} ${st?.label[lang] ?? st?.label.en ?? ''}` });
        }),
      );
    }

    if (state.sabotage) {
      const label = state.sabotage.type === 'lights' ? t('fixLights') : state.sabotage.type === 'reactor' ? `${t('fixReactor')} (${Math.ceil(state.sabotage.timer)}s)` : `${t('fixO2')} (${Math.ceil(state.sabotage.timer)}s)`;
      hudRefs.sabPill.style.display = 'inline-block';
      hudRefs.sabPill.textContent = `⚠ ${label}`;
    } else {
      hudRefs.sabPill.style.display = 'none';
    }

    hudRefs.useBtn.disabled = modalOpen || !me.alive || me.inVent || (!findNearbyTask(me) && !isNearSabotageFix(me) && !isNearEmergency(me));
    hudRefs.reportBtn.disabled = modalOpen || !me.alive || me.inVent || !findNearbyBody(me);
    if (me.role === 'impostor') {
      const cd = Math.ceil(me.killCooldown);
      hudRefs.killBtn.disabled = modalOpen || !me.alive || me.inVent || cd > 0 || !findKillTarget(me);
      hudRefs.killBtn.innerHTML = `<span>⚔</span>${cd > 0 ? `${cd}s` : t('kill')}`;
      hudRefs.ventBtn.disabled = modalOpen || !me.alive || (!me.inVent && !findNearbyVent(me));
      hudRefs.sabBtn.disabled = modalOpen || !me.alive || Boolean(state.sabotage) || state.sabotageCooldown > 0;
    }

    if (showMinimap) renderMinimap(hudRefs.minimapCtx, 204, 128, state, 'p1');
  }

  // ==================== LOOP & INPUT ====================
  function resizeCanvas() {
    const r = root.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    worldCanvas.width = Math.max(1, Math.floor(r.width * dpr));
    worldCanvas.height = Math.max(1, Math.floor(r.height * dpr));
    worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - (lastTs || ts)) / 1000));
    lastTs = ts;

    if (!paused && state) {
      updateGame(dt);
      const r = root.getBoundingClientRect();
      renderWorld(worldCtx, r.width, r.height, state, 'p1', { showFog: true, pulse: ts * 0.001 });
    }
    rafId = requestAnimationFrame(frame);
  }

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); triggerUse(); }
    if (e.code === 'KeyR') triggerReport();
    if (e.code === 'KeyQ') triggerKill();
    if (e.code === 'KeyV') triggerVent();
    if (e.code === 'KeyM' && hudRefs) {
      showMinimap = !showMinimap;
      const mm = hudLayer.querySelector('.rs-minimap-canvas');
      if (mm) mm.classList.toggle('hidden', !showMinimap);
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  resizeCanvas();
  renderLobby();
  rafId = requestAnimationFrame(frame);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(previewRaf);
    window.removeEventListener('resize', resizeCanvas);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  return {
    destroy,
    setPaused: (v) => { paused = Boolean(v); },
  };
}

export const roboSus = {
  id: 'robo-sus',
  icon: '🤖',
  text: GAME_TEXT,
  mount,
};

export { mount };
export default roboSus;
