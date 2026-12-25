// Rangli qator (UNO) rules module. Pure JS: no DOM, fetch, Date.now(), or Math.random().
// Works identically in the browser (local vs Robot) and on Node.js servers (online multiplayer).
import { shuffle } from './random.js';

export const meta = { minPlayers: 2, maxPlayers: 4, tickMs: 250, botDelayMs: 1350 };

export const COLORS = ['blue', 'red', 'green', 'yellow'];
const ROTATION_CYCLE = [0, -20, 40];

function buildDeck() {
  const cards = [];
  let id = 0;
  for (const color of COLORS) {
    for (let value = 1; value <= 8; value++) {
      cards.push({ id: id++, type: 'number', color, value });
      cards.push({ id: id++, type: 'number', color, value });
    }
    for (const type of ['stop', 'reverse', 'plus2']) {
      for (let copy = 0; copy < 2; copy++) cards.push({ id: id++, type, color });
    }
  }
  for (let i = 0; i < 6; i++) cards.push({ id: id++, type: 'rainbow', color: null });
  for (let i = 0; i < 2; i++) cards.push({ id: id++, type: 'exchange', color: null });
  return cards;
}

function cardPoints(card) {
  if (!card) return 0;
  if (card.type === 'number') return card.value;
  if (['stop', 'reverse', 'plus2'].includes(card.type)) return 10;
  return 20;
}

function findCard(state, cardId) {
  for (const card of state.cards) if (card.id === cardId) return card;
  return null;
}

function handFor(state, playerId) {
  const player = state.players.find((p) => p.id === playerId);
  return player ? player.hand : null;
}

function nextIndex(state, steps = 1) {
  return (state.turnIndex + state.direction * steps + state.players.length * 100) % state.players.length;
}

function reshuffle(state) {
  if (state.discard.length <= 1) return;
  const top = state.discard.pop();
  const cards = state.discard.map((id) => findCard(state, id)).filter(Boolean);
  state.deck = shuffle(state, cards);
  state.discard = [top];
}

function ensureDrawCards(state, count) {
  while (count > 0 && state.deck.length === 0) reshuffle(state);
  const cards = [];
  while (count > 0 && state.deck.length > 0) {
    cards.push(state.deck.pop());
    count--;
  }
  return cards;
}

function advanceTurn(state, skip = 0) {
  state.turnIndex = (state.turnIndex + state.direction * (1 + skip) + state.players.length * 100) % state.players.length;
  state.turnMs = 20_000;
  state.drawn = false;
  state.drawnCardId = null;
  state.moves++;
}

export function createGame({ players, seed }) {
  const state = {
    rng: seed >>> 0,
    players: players.map((p) => ({ id: p.id, name: p.name, hand: [] })),
    cards: buildDeck(),
    deck: [],
    discard: [],
    turnIndex: 0,
    direction: 1,
    currentColor: null,
    turnMs: 20_000,
    drawn: false,
    drawnCardId: null,
    lastPlayed: null,
    lastPlayer: null,
    lastRotation: 0,
    playCount: 0,
    actionSeq: 0,
    lastAction: null,
    discardHistory: [],
    moves: 0,
    winnerIds: null,
  };
  state.deck = shuffle(state, state.cards);

  for (let i = 0; i < 6; i++) {
    for (let p = 0; p < state.players.length; p++) {
      state.players[p].hand.push(state.deck.pop().id);
    }
  }

  let first = state.deck.pop();
  while (first.type !== 'number') {
    state.deck.unshift(first);
    state.deck = shuffle(state, state.deck);
    first = state.deck.pop();
  }
  state.discard.push(first.id);
  state.discardHistory.push({ id: first.id, rotation: 0, playerId: null });
  state.currentColor = findCard(state, first.id).color;
  return state;
}

export function applyAction(state, playerId, action) {
  if (state.winnerIds) return { ok: false, error: 'GAME_OVER' };
  if (!action || typeof action !== 'object') return { ok: false, error: 'BAD_ACTION' };
  const current = state.players[state.turnIndex];
  if (!current || current.id !== playerId) return { ok: false, error: 'NOT_YOUR_TURN' };

  if (action.type === 'draw') {
    if (state.drawn) return { ok: false, error: 'ALREADY_DRAWN' };
    const drawn = ensureDrawCards(state, 1);
    if (!drawn.length) {
      advanceTurn(state, 0);
      return { ok: true };
    }
    current.hand.push(drawn[0].id);
    state.drawn = true;
    state.drawnCardId = drawn[0].id;
    state.actionSeq++;
    state.lastAction = { seq: state.actionSeq, type: 'draw', playerId, cardId: drawn[0].id, rotation: null };
    state.moves++;
    return { ok: true };
  }

  if (action.type === 'pass') {
    if (!state.drawn) return { ok: false, error: 'MUST_DRAW_FIRST' };
    state.actionSeq++;
    state.lastAction = { seq: state.actionSeq, type: 'pass', playerId, cardId: null, rotation: null };
    advanceTurn(state, 0);
    return { ok: true };
  }

  if (action.type !== 'play') return { ok: false, error: 'UNKNOWN_ACTION' };
  if (!Number.isInteger(action.cardId)) return { ok: false, error: 'BAD_CARD' };
  const card = findCard(state, action.cardId);
  if (!card) return { ok: false, error: 'BAD_CARD' };
  if (!current.hand.includes(card.id)) return { ok: false, error: 'CARD_NOT_IN_HAND' };
  if (state.drawn && card.id !== state.drawnCardId) return { ok: false, error: 'CAN_PLAY_DRAWN_CARD_ONLY' };

  const top = findCard(state, state.discard[state.discard.length - 1]);
  const sameColor = card.color === state.currentColor;
  const sameNumber = card.type === 'number' && top?.type === 'number' && card.value === top.value;
  const sameSign = ['stop', 'reverse', 'plus2'].includes(card.type) && top && card.type === top.type;
  const wild = card.type === 'rainbow' || card.type === 'exchange';
  if (!sameColor && !sameNumber && !sameSign && !wild) return { ok: false, error: 'CARD_NOT_MATCHING' };

  if (card.type === 'rainbow' || card.type === 'exchange') {
    if (!COLORS.includes(action.color)) return { ok: false, error: 'BAD_COLOR' };
  }

  if (card.type === 'exchange') {
    const validTargetType = (typeof action.target === 'string' && action.target.length > 0) || Number.isInteger(action.target);
    if (!validTargetType || action.target === playerId) return { ok: false, error: 'BAD_TARGET' };
    const target = state.players.find((p) => p.id === action.target);
    if (!target) return { ok: false, error: 'BAD_TARGET' };
  }

  current.hand.splice(current.hand.indexOf(card.id), 1);
  state.discard.push(card.id);
  const rotation = ROTATION_CYCLE[state.playCount % ROTATION_CYCLE.length];
  state.playCount++;
  state.lastPlayed = card.id;
  state.lastPlayer = playerId;
  state.lastRotation = rotation;
  state.discardHistory.push({ id: card.id, rotation, playerId });
  if (state.discardHistory.length > 8) state.discardHistory.shift();
  state.actionSeq++;
  state.lastAction = { seq: state.actionSeq, type: 'play', playerId, cardId: card.id, rotation };

  state.currentColor = card.color && COLORS.includes(card.color) ? card.color : action.color;
  state.moves++;

  if (current.hand.length === 0) {
    state.winnerIds = [playerId];
    return { ok: true };
  }

  if (card.type === 'exchange') {
    const target = state.players.find((p) => p.id === action.target);
    const myHand = current.hand;
    current.hand = target.hand;
    target.hand = myHand;
  }

  if (card.type === 'rainbow') {
    advanceTurn(state, 0);
  } else if (card.type === 'stop') {
    advanceTurn(state, 1);
  } else if (card.type === 'reverse') {
    state.direction *= -1;
    if (state.players.length === 2) advanceTurn(state, 1);
    else advanceTurn(state, 0);
  } else if (card.type === 'plus2') {
    const next = nextIndex(state, 1);
    state.players[next].hand.push(...ensureDrawCards(state, 2).map((drawnCard) => drawnCard.id));
    advanceTurn(state, 1);
  } else {
    advanceTurn(state, 0);
  }

  if (state.moves >= 300) finishMoveLimit(state);
  return { ok: true };
}

function finishMoveLimit(state) {
  const min = Math.min(...state.players.map((p) => p.hand.length));
  state.winnerIds = state.players.filter((p) => p.hand.length === min).map((p) => p.id);
}

export function tick(state, dtMs) {
  if (state.winnerIds) return false;
  state.turnMs = Math.max(0, state.turnMs - dtMs);
  if (state.turnMs > 0) return false;

  if (!state.drawn) {
    applyAction(state, state.players[state.turnIndex].id, { type: 'draw' });
  }
  applyAction(state, state.players[state.turnIndex].id, { type: 'pass' });
  return true;
}

export function viewFor(state, playerId) {
  const topId = state.discard[state.discard.length - 1];
  const top = findCard(state, topId);
  const turn = state.players[state.turnIndex];
  return {
    you: playerId,
    players: state.players.map((p) => ({ id: p.id, name: p.name, count: p.hand.length })),
    hand: handFor(state, playerId)?.map((id) => findCard(state, id)).filter(Boolean) ?? [],
    top,
    currentColor: state.currentColor,
    turn: turn.id,
    direction: state.direction,
    deckCount: state.deck.length,
    turnMs: state.turnMs,
    canDraw: turn.id === playerId && !state.drawn,
    drawn: state.drawn,
    drawnCardId: turn.id === playerId ? state.drawnCardId : null,
    winnerIds: state.winnerIds,
    lastPlayed: state.lastPlayed,
    lastPlayer: state.lastPlayer,
    lastRotation: state.lastRotation,
    playCount: state.playCount,
    discardHistory: state.discardHistory.map((entry) => ({
      card: findCard(state, entry.id),
      rotation: entry.rotation,
      playerId: entry.playerId,
    })).filter((entry) => entry.card),
    lastAction: state.lastAction ? {
      seq: state.lastAction.seq,
      type: state.lastAction.type,
      playerId: state.lastAction.playerId,
      card: state.lastAction.type === 'play' || state.lastAction.playerId === playerId
        ? findCard(state, state.lastAction.cardId)
        : null,
      rotation: state.lastAction.rotation,
    } : null,
  };
}

export function result(state) {
  if (!state.winnerIds && state.moves >= 300) finishMoveLimit(state);
  if (!state.winnerIds) return null;
  const scores = {};
  for (const player of state.players) {
    if (state.winnerIds.includes(player.id)) {
      const score = state.players.reduce((sum, p) => p.id === player.id ? sum : sum + p.hand.reduce((total, id) => total + cardPoints(findCard(state, id)), 0), 0);
      scores[player.id] = score;
    } else scores[player.id] = 0;
  }
  return { winners: [...state.winnerIds], scores };
}
