// Self-contained Rangli qator (UNO) game module.
// Copy the entire `rangli-qator/` folder into any project and call `rangliQator.mount(container, options)`.
import * as core from './core/game.js';
import { botAction } from './core/bot.js';
import { createLocalMatch } from './core/match.js';
import { GAME_TEXT, makeGameT } from './i18n.js';
import {
  computeArmPath,
  createHandMarkup,
  createRobotUpperBodyMarkup,
  easeInOutCubic,
  isMuted,
  playSfx,
  setMuted,
} from './visuals.js';

const CSS_URL = new URL('./game.css', import.meta.url).href;
const COLOR_HEX = {
  blue: '#3f8cff',
  red: '#ff526b',
  green: '#2ed184',
  yellow: '#f5c73d',
};

function ensureStyles() {
  if (typeof document === 'undefined') return;
  if (document.querySelector('link[data-game-css="rangli-qator"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_URL;
  link.dataset.gameCss = 'rangli-qator';
  document.head.append(link);
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const button = (text, onclick, disabled = false, className = '') =>
  el('button', { type: 'button', textContent: text, onclick, disabled, className });

function createSvgElement(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
  return node;
}

function cardLabel(card) {
  if (!card) return '?';
  if (card.type === 'number') return String(card.value);
  if (card.type === 'stop') return '⏸';
  if (card.type === 'reverse') return '↶';
  if (card.type === 'plus2') return '+2';
  if (card.type === 'rainbow') return '✦';
  return '⇄';
}

function symbol(card) {
  if (!card || card.type === 'number') return '';
  if (card.type === 'stop') return 'STOP';
  if (card.type === 'reverse') return 'REV';
  if (card.type === 'plus2') return '+2';
  if (card.type === 'rainbow') return 'RAIN';
  return 'SWAP';
}

function createCardElement(card, extraClass = '') {
  return el(
    'div',
    { className: `card ${card?.color || 'wild'} ${extraClass}`.trim() },
    el('span', { className: 'corner', textContent: cardLabel(card) }),
    el('strong', { textContent: cardLabel(card) }),
    el('small', { textContent: symbol(card) }),
  );
}

function canPlay(card, view) {
  if (view.drawn && card.id !== view.drawnCardId) return false;
  if (card.type === 'rainbow' || card.type === 'exchange') return true;
  if (card.color === view.currentColor) return true;
  if (card.type === 'number' && view.top?.type === 'number') return card.value === view.top.value;
  return ['stop', 'reverse', 'plus2'].includes(card.type) && card.type === view.top?.type;
}

function mount(container, options = {}) {
  ensureStyles();

  const {
    lang = 'uz',
    name = 'Player',
    playersCount = 2,
    createSession = null,
    onExit = () => {},
    onMatchStart = () => {},
    onMatchEnd = () => {},
  } = options;

  const t = makeGameT(lang);
  let session = null;
  let currentView = null;
  let pendingCard = null;
  let pendingTarget = null;
  let lastAnimatedSeq = 0;
  let animGen = 0;
  let animationLockCount = 0;
  let hiddenDiscardTopCardId = null;
  let destroyed = false;
  let started = false;

  // Build persistent tabletop scene
  const root = el('section', { className: 'rq-scene' });
  const roomWall = el('div', { className: 'room-wall' });
  const lampFixture = el('div', { className: 'lamp-fixture' });
  const lampCone = el('div', { className: 'lamp-cone' });

  const robotZone = el('div', { className: 'robot-zone' });
  robotZone.innerHTML = createRobotUpperBodyMarkup();
  const robotBody = robotZone.querySelector('.robot-body');
  const robotShoulderRight = robotZone.querySelector('.robot-shoulder-cap-right'); // screen-left
  const robotShoulderLeft = robotZone.querySelector('.robot-shoulder-cap-left');   // screen-right
  const robotBadge = el('div', { className: 'robot-badge', textContent: `${t('robot')} · 0 ${t('cards')}` });
  robotZone.append(robotBadge);

  const extraOpponents = el('div', { className: 'extra-opponents' });
  const robotHandFan = el('div', { className: 'robot-hand-fan' });

  const tableOuter = el('div', { className: 'table-outer' });
  const tableRim = el('div', { className: 'table-rim' });
  const tableFelt = el('div', { className: 'table-felt' });
  const tableCenter = el('div', { className: 'table-center-layer' });

  const distanceGuide = el('div', { className: 'distance-guide' }, el('span', { textContent: '← 20 cm →' }));

  const drawZone = el('div', { className: 'draw-zone' });
  const drawPileBtn = el('button', {
    type: 'button',
    className: 'draw-pile-btn',
    'aria-label': t('draw'),
    onclick: () => {
      if (currentView?.canDraw && session) session.act({ type: 'draw' });
    },
  });
  const drawLabel = el('div', { className: 'zone-label', textContent: t('deck') });
  drawZone.append(drawPileBtn, drawLabel);

  const discardZone = el('div', { className: 'discard-zone' });
  const discardStack = el('div', { className: 'discard-stack' });
  const angleStrip = el(
    'div',
    { className: 'angle-strip' },
    el('span', { className: 'angle-chip', textContent: '0°' }),
    el('span', { className: 'angle-chip', textContent: '-20°' }),
    el('span', { className: 'angle-chip', textContent: '+40°' }),
  );
  discardZone.append(discardStack, angleStrip);

  tableCenter.append(distanceGuide, drawZone, discardZone);
  tableFelt.append(tableCenter);
  tableRim.append(tableFelt);
  tableOuter.append(tableRim);

  const playerHandArea = el('div', { className: 'player-hand-area' });
  const hand = el('div', { className: 'hand', 'aria-label': 'cards' });
  playerHandArea.append(hand);

  const robotArmsSvg = createSvgElement('svg', { className: 'arms-svg-layer arms-svg-robot' });
  const playerArmsSvg = createSvgElement('svg', { className: 'arms-svg-layer arms-svg-player' });

  const makeArmPaths = (svg, outerColor, innerColor, outerW, innerW) => {
    const outline = createSvgElement('path', {
      fill: 'none', stroke: outerColor, 'stroke-width': outerW, 'stroke-linecap': 'round',
    });
    const core = createSvgElement('path', {
      fill: 'none', stroke: innerColor, 'stroke-width': innerW, 'stroke-linecap': 'round',
    });
    svg.append(outline, core);
    return { outline, core };
  };

  const robotRightArmPaths = makeArmPaths(robotArmsSvg, '#1b2838', '#9eb4cb', 24, 16);
  const robotLeftArmPaths = makeArmPaths(robotArmsSvg, '#1b2838', '#9eb4cb', 24, 16);
  const playerLeftArmPaths = makeArmPaths(playerArmsSvg, '#18243f', '#2e4473', 38, 30);
  const playerRightArmPaths = makeArmPaths(playerArmsSvg, '#18243f', '#2e4473', 38, 30);

  const makeHandActor = (owner, side) => {
    const node = el('div', { className: `hand-actor ${owner}-hand ${owner}-hand-${side}` });
    node.innerHTML = createHandMarkup(owner, side);
    return node;
  };
  const robotHandRight = makeHandActor('robot', 'right');
  const robotHandLeft = makeHandActor('robot', 'left');
  const playerHandLeft = makeHandActor('player', 'left');
  const playerHandRight = makeHandActor('player', 'right');

  const fxLayer = el('div', { className: 'fx-layer' });

  const muteBtn = button(isMuted() ? '🔇' : '🔊', () => {
    setMuted(!isMuted());
    muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  }, false, 'hud-btn');
  const exitGame = () => {
    destroy();
    onExit();
  };
  const hudTopLeft = el('div', { className: 'hud-top-left' },
    button(`← ${t('menu')}`, exitGame, false, 'hud-btn'),
    muteBtn,
  );
  const turnBanner = el('div', { className: 'turn-banner' });
  const timer = el('div', { className: 'timer' }, el('span', { textContent: '20s' }));

  const drawBtn = button(t('draw'), () => session?.act({ type: 'draw' }), true, 'primary');
  const passBtn = button(t('pass'), () => session?.act({ type: 'pass' }), true, '');
  const controls = el('div', { className: 'game-controls' }, drawBtn, passBtn);

  const handHints = el(
    'div',
    { className: 'hand-hints' },
    el('span', { className: 'hand-hint-pill', textContent: `✋ ${t('playHint')}` }),
    el('span', { className: 'hand-hint-pill', textContent: `🤚 ${t('drawHint')}` }),
  );
  const overlayLayer = el('div', { className: 'overlay-layer' });

  root.append(
    roomWall,
    lampCone,
    lampFixture,
    robotZone,
    extraOpponents,
    tableOuter,
    robotHandFan,
    robotArmsSvg,
    robotHandRight,
    robotHandLeft,
    playerHandArea,
    fxLayer,
    playerArmsSvg,
    playerHandLeft,
    playerHandRight,
    hudTopLeft,
    turnBanner,
    timer,
    controls,
    handHints,
    overlayLayer,
  );
  container.replaceChildren(root);

  const centerOf = (node, rootRect) => {
    const r = node.getBoundingClientRect();
    return { x: r.left - rootRect.left + r.width / 2, y: r.top - rootRect.top + r.height / 2 };
  };

  function getArmGeometry() {
    const rootRect = root.getBoundingClientRect();
    const fanRect = robotHandFan.getBoundingClientRect();
    const handRect = hand.getBoundingClientRect();
    const playerW = Math.min(260, Math.max(120, handRect.width || 180));
    const handCenterX = handRect.width ? (handRect.left - rootRect.left + handRect.width / 2) : rootRect.width / 2;
    const handBottomY = handRect.height ? (handRect.bottom - rootRect.top - 42) : rootRect.height - 64;
    const fanCx = fanRect.left - rootRect.left + fanRect.width / 2;
    const fanCy = fanRect.top - rootRect.top + fanRect.height * 0.62;

    return {
      drawPile: centerOf(drawPileBtn, rootRect),
      discardPile: centerOf(discardZone, rootRect),
      robotRight: {
        shoulder: centerOf(robotShoulderRight, rootRect),
        idle: { x: fanCx - Math.min(62, fanRect.width * 0.34), y: fanCy },
      },
      robotLeft: {
        shoulder: centerOf(robotShoulderLeft, rootRect),
        idle: { x: fanCx + Math.min(62, fanRect.width * 0.34), y: fanCy },
      },
      playerLeft: {
        shoulder: { x: Math.max(40, handCenterX - playerW * 0.62 - 64), y: rootRect.height + 56 },
        idle: { x: handCenterX - Math.min(138, playerW * 0.56), y: handBottomY },
      },
      playerRight: {
        shoulder: { x: Math.min(rootRect.width - 40, handCenterX + playerW * 0.62 + 64), y: rootRect.height + 56 },
        idle: { x: handCenterX + Math.min(138, playerW * 0.56), y: handBottomY },
      },
    };
  }

  function setArmPose(paths, handNode, shoulder, wrist, bendSide, maxBend = 58) {
    const { d, angleDeg } = computeArmPath(shoulder.x, shoulder.y, wrist.x, wrist.y, bendSide, maxBend);
    paths.outline.setAttribute('d', d);
    paths.core.setAttribute('d', d);
    const hw = handNode.offsetWidth || 72;
    const hh = handNode.offsetHeight || 76;
    handNode.style.left = `${wrist.x - hw * 0.5}px`;
    handNode.style.top = `${wrist.y - hh * 0.82}px`;
    handNode.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
  }

  function positionAllArmsIdle(geom = getArmGeometry()) {
    setArmPose(robotRightArmPaths, robotHandRight, geom.robotRight.shoulder, geom.robotRight.idle, 1, 40);
    setArmPose(robotLeftArmPaths, robotHandLeft, geom.robotLeft.shoulder, geom.robotLeft.idle, -1, 40);
    setArmPose(playerLeftArmPaths, playerHandLeft, geom.playerLeft.shoulder, geom.playerLeft.idle, -1, 46);
    setArmPose(playerRightArmPaths, playerHandRight, geom.playerRight.shoulder, geom.playerRight.idle, 1, 46);
  }

  function revealHiddenDiscardCards() {
    for (const node of discardStack.querySelectorAll('.discard-card')) {
      node.style.visibility = 'visible';
    }
  }

  function animateArm(owner, actionType, card, targetRotation = 0) {
    if (destroyed) return;
    const geom = getArmGeometry();
    const isPlayer = owner === 'player';
    const isPlay = actionType === 'play';

    let armKey;
    let paths;
    let handNode;
    let bendSide;
    if (isPlayer && isPlay) {
      armKey = 'playerLeft'; paths = playerLeftArmPaths; handNode = playerHandLeft; bendSide = -1;
    } else if (isPlayer && !isPlay) {
      armKey = 'playerRight'; paths = playerRightArmPaths; handNode = playerHandRight; bendSide = 1;
    } else if (!isPlayer && isPlay) {
      armKey = 'robotLeft'; paths = robotLeftArmPaths; handNode = robotHandLeft; bendSide = -1;
    } else {
      armKey = 'robotRight'; paths = robotRightArmPaths; handNode = robotHandRight; bendSide = 1;
    }

    const start = geom[armKey].idle;
    const shoulder = geom[armKey].shoulder;
    const dest = isPlay ? geom.discardPile : geom.drawPile;

    let flyCard = null;
    if (isPlay && card) {
      flyCard = createCardElement(card, 'flying-card');
      hiddenDiscardTopCardId = card.id;
    } else if (!isPlay) {
      flyCard = el('div', { className: 'card-back-fly flying-card' });
    }
    if (flyCard) fxLayer.append(flyCard);
    if (!isPlayer) robotBody.dataset.look = isPlay ? 'center' : 'draw';

    const myGen = animGen;
    const duration = isPlay ? 540 : 620;
    const startTime = performance.now();
    animationLockCount++;
    playSfx(isPlay ? 'play' : 'draw');

    const lerp = (a, b, u) => a + (b - a) * u;

    const tick = (now) => {
      if (destroyed || myGen !== animGen) return;
      const raw = Math.min(1, (now - startTime) / duration);
      let wristX;
      let wristY;
      let arcLift = 0;

      if (raw < 0.52) {
        const u = easeInOutCubic(raw / 0.52);
        wristX = lerp(start.x, dest.x, u);
        wristY = lerp(start.y, dest.y, u);
        arcLift = Math.sin(u * Math.PI) * 28;
      } else {
        const u = easeInOutCubic((raw - 0.52) / 0.48);
        wristX = lerp(dest.x, start.x, u);
        wristY = lerp(dest.y, start.y, u);
        arcLift = Math.sin(u * Math.PI) * 18;
      }

      setArmPose(paths, handNode, shoulder, { x: wristX, y: wristY - arcLift * 0.45 }, bendSide, isPlayer ? 48 : 42);

      if (flyCard) {
        const cw = flyCard.offsetWidth || 84;
        const ch = flyCard.offsetHeight || 120;
        if (isPlay) {
          if (raw < 0.52) {
            const u = easeInOutCubic(raw / 0.52);
            const cx = lerp(start.x, dest.x, u);
            const cy = lerp(start.y, dest.y, u) - Math.sin(u * Math.PI) * 34;
            const rot = lerp(isPlayer ? -14 : 18, targetRotation, u);
            const scale = lerp(0.92, 1.08, Math.sin(u * Math.PI));
            flyCard.style.left = `${cx - cw / 2}px`;
            flyCard.style.top = `${cy - ch / 2}px`;
            flyCard.style.transform = `rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
            flyCard.style.opacity = '1';
          } else {
            flyCard.remove();
            flyCard = null;
            if (hiddenDiscardTopCardId !== null) {
              hiddenDiscardTopCardId = null;
              revealHiddenDiscardCards();
            }
          }
        } else if (raw < 0.46) {
          flyCard.style.opacity = '0';
        } else {
          const u = easeInOutCubic((raw - 0.46) / 0.54);
          const cx = lerp(dest.x, start.x, u);
          const cy = lerp(dest.y, start.y, u) - Math.sin(u * Math.PI) * 24;
          const rot = lerp(0, isPlayer ? 12 : -10, u);
          const scale = lerp(1.02, isPlayer ? 0.96 : 0.62, u);
          flyCard.style.left = `${cx - cw / 2}px`;
          flyCard.style.top = `${cy - ch / 2}px`;
          flyCard.style.transform = `rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
          flyCard.style.opacity = String(raw > 0.92 ? (1 - raw) / 0.08 : 1);
        }
      }

      if (raw < 1) {
        requestAnimationFrame(tick);
      } else {
        if (flyCard) flyCard.remove();
        if (hiddenDiscardTopCardId !== null) {
          hiddenDiscardTopCardId = null;
          revealHiddenDiscardCards();
        }
        animationLockCount = Math.max(0, animationLockCount - 1);
        if (!isPlayer) robotBody.dataset.look = 'hand';
        if (animationLockCount === 0) positionAllArmsIdle();
      }
    };

    requestAnimationFrame(tick);
  }

  function playCard(card, view) {
    if (!canPlay(card, view) || !session) return;
    if (card.type === 'rainbow' || card.type === 'exchange') {
      pendingCard = card;
      pendingTarget = null;
      renderView(view);
      return;
    }
    session.act({ type: 'play', cardId: card.id, color: card.color ?? null, target: null });
    pendingCard = null;
    pendingTarget = null;
  }

  function renderChooser(card, opponents) {
    const cancelBtn = button(t('cancel'), () => {
      pendingCard = null;
      pendingTarget = null;
      overlayLayer.replaceChildren();
    }, false, 'cancel-btn');

    if (card.type === 'exchange' && !pendingTarget && opponents.length > 1) {
      const chooser = el('div', { className: 'chooser' }, el('p', { textContent: t('chooseTarget') }));
      for (const p of opponents) {
        chooser.append(button(p.name, () => {
          pendingTarget = p.id;
          renderChooser(card, opponents);
        }));
      }
      chooser.append(cancelBtn);
      overlayLayer.replaceChildren(chooser);
      return;
    }

    const targetId = card.type === 'exchange' ? (pendingTarget ?? opponents[0]?.id ?? null) : null;
    const chooser = el('div', { className: 'chooser colors' }, el('p', { textContent: t('chooseColor') }));
    for (const color of ['blue', 'red', 'green', 'yellow']) {
      chooser.append(button(t(color), () => {
        session?.act({ type: 'play', cardId: card.id, color, target: targetId });
        pendingCard = null;
        pendingTarget = null;
        overlayLayer.replaceChildren();
      }, false, color));
    }
    chooser.append(cancelBtn);
    overlayLayer.replaceChildren(chooser);
  }

  function renderView(view) {
    if (destroyed) return;
    currentView = view;

    const opponents = view.players.filter((p) => p.id !== view.you);
    const primaryOpponent = opponents[0];
    const extraOpps = opponents.slice(1);
    const isMyTurn = view.turn === view.you;

    const action = view.lastAction;
    const shouldAnimate = action && action.seq > lastAnimatedSeq && (action.type === 'play' || action.type === 'draw');
    if (action && action.seq > lastAnimatedSeq) lastAnimatedSeq = action.seq;

    const hex = COLOR_HEX[view.currentColor] || '#46e3ff';
    root.style.setProperty('--rq-active-color', hex);
    root.style.setProperty('--rq-active-color-glow', `${hex}55`);

    if (primaryOpponent) {
      robotZone.classList.toggle('active', view.turn === primaryOpponent.id && !view.winnerIds);
      robotBadge.textContent = `${t('robot')} · ${primaryOpponent.count} ${t('cards')}`;
      const visibleCount = Math.min(primaryOpponent.count, 12);
      const backs = [];
      for (let i = 0; i < visibleCount; i++) {
        backs.push(el('span', { className: 'robot-card-back', style: `--fan-offset:${i - (visibleCount - 1) / 2}` }));
      }
      robotHandFan.replaceChildren(...backs);
    }

    extraOpponents.replaceChildren(
      ...extraOpps.map((p) => el('div', {
        className: `extra-opponent-pill ${view.turn === p.id ? 'active' : ''}`,
        textContent: `${p.name} · ${p.count}`,
      })),
    );

    const hasPlayable = isMyTurn && view.hand.some((card) => canPlay(card, view));
    const handNodes = view.hand.map((card, index) => {
      const possible = isMyTurn && canPlay(card, view);
      return el(
        'button',
        {
          type: 'button',
          className: `card ${card.color || 'wild'} ${possible ? 'playable' : ''}`,
          onclick: () => playCard(card, view),
          disabled: !possible || Boolean(view.winnerIds),
          'aria-label': `${card.type} ${card.value ?? ''}`,
          style: `--fan-index:${index};--fan-count:${view.hand.length}`,
        },
        el('span', { className: 'corner', textContent: cardLabel(card) }),
        el('strong', { textContent: cardLabel(card) }),
        el('small', { textContent: symbol(card) }),
      );
    });
    hand.replaceChildren(...handNodes);

    const layers = Math.max(1, Math.min(5, Math.ceil(view.deckCount / 14)));
    const deckNodes = [];
    for (let i = 0; i < layers; i++) {
      const isTop = i === layers - 1;
      const layer = el('div', { className: `deck-layer ${isTop ? 'deck-layer-top' : ''}`, style: `--layer-i:${i}` });
      if (isTop) layer.append(el('strong', { textContent: String(view.deckCount) }));
      deckNodes.push(layer);
    }
    const suggestDraw = isMyTurn && view.canDraw && !hasPlayable && !view.winnerIds;
    drawPileBtn.disabled = !view.canDraw || Boolean(view.winnerIds);
    drawPileBtn.classList.toggle('suggest', suggestDraw);
    drawPileBtn.replaceChildren(...deckNodes);
    drawLabel.textContent = `${t('deck')} · ${view.deckCount}`;

    const history = view.discardHistory?.length
      ? view.discardHistory
      : (view.top ? [{ card: view.top, rotation: view.lastRotation || 0 }] : []);
    const pendingHideId = shouldAnimate && action.type === 'play' ? action.card?.id : hiddenDiscardTopCardId;

    discardStack.replaceChildren(
      ...history.map((entry, idx) => {
        const isTop = idx === history.length - 1;
        const cardEl = createCardElement(entry.card, `discard-card ${isTop ? 'is-top' : ''}`);
        cardEl.style.setProperty('--card-rot', String(entry.rotation ?? 0));
        cardEl.style.setProperty('--stack-i', String(idx));
        if (isTop && pendingHideId !== null && entry.card?.id === pendingHideId) {
          cardEl.style.visibility = 'hidden';
        }
        return cardEl;
      }),
    );

    const currentCycleIndex = view.playCount > 0 ? (view.playCount - 1) % 3 : 0;
    [...angleStrip.children].forEach((chip, idx) => {
      chip.classList.toggle('active', idx === currentCycleIndex);
    });

    turnBanner.textContent = t(isMyTurn ? 'yourTurn' : 'wait');
    turnBanner.classList.toggle('mine', isMyTurn && !view.winnerIds);
    const secs = Math.ceil(view.turnMs / 1000);
    timer.firstElementChild.textContent = `${secs}s`;
    timer.classList.toggle('urgent', secs <= 5 && !view.winnerIds);

    drawBtn.disabled = !view.canDraw || Boolean(view.winnerIds);
    drawBtn.classList.toggle('suggest', suggestDraw);
    passBtn.disabled = !view.drawn || !isMyTurn || Boolean(view.winnerIds);

    if (!view.winnerIds && pendingCard && isMyTurn) {
      renderChooser(pendingCard, opponents);
    } else if (!view.winnerIds) {
      overlayLayer.replaceChildren();
    }

    requestAnimationFrame(() => {
      if (destroyed) return;
      if (shouldAnimate) {
        const owner = action.playerId === view.you ? 'player' : 'robot';
        animateArm(owner, action.type, action.card, action.rotation ?? 0);
      } else if (animationLockCount === 0) {
        positionAllArmsIdle();
      }
    });
  }

  function handleEnd(result, me) {
    if (destroyed) return;
    const won = result.winners.includes(me);
    const score = result.scores[me] ?? 0;
    playSfx(won ? 'win' : 'lose');
    onMatchEnd({ won, score, result, me });
    overlayLayer.replaceChildren(
      el(
        'div',
        { className: 'result-card' },
        el('h2', { textContent: t(won ? 'win' : 'lose') }),
        el('p', { textContent: `★ ${score}` }),
        button(t('again'), exitGame, false, 'primary'),
      ),
    );
  }

  const onResize = () => {
    if (!destroyed && animationLockCount === 0) positionAllArmsIdle();
  };
  window.addEventListener('resize', onResize);

  const sessionFactory = createSession || createLocalMatch;
  session = sessionFactory({
    name,
    playersCount: Math.min(core.meta.maxPlayers, Math.max(core.meta.minPlayers, playersCount)),
    onView(view) {
      if (!started) {
        started = true;
        onMatchStart();
      }
      renderView(view);
    },
    onEnd: handleEnd,
  });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    animGen++;
    window.removeEventListener('resize', onResize);
    session?.stop?.();
    session = null;
    fxLayer.replaceChildren();
  }

  return {
    destroy,
    setPaused: (paused) => session?.setPaused?.(paused),
    getSession: () => session,
  };
}

export const rangliQator = {
  id: 'rangli-qator',
  icon: '◆',
  meta: core.meta,
  text: GAME_TEXT,
  core,
  botAction,
  mount,
};

export { core, botAction, mount };
export default rangliQator;
