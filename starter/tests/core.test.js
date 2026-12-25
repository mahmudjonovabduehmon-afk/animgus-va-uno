import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../game/js/core/match.js';
import { applyAction, createGame, meta, viewFor } from '../game/js/core/game.js';

const makePlayers = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));

function totalCards(state) {
  const hands = state.players.reduce((sum, p) => sum + p.hand.length, 0);
  const deck = state.deck.length;
  const discard = state.discard.length;
  const unique = new Set([
    ...state.players.flatMap((p) => p.hand),
    ...state.deck.map((c) => c.id),
    ...state.discard,
  ]);
  return { total: hands + deck + discard, unique: unique.size };
}

test('колода содержит ровно 96 разных карт', () => {
  for (const count of [2, 3, 4]) {
    const state = createGame({ players: makePlayers(count), seed: 7 });
    assert.equal(state.cards.length, 96);
    assert.equal(new Set(state.cards.map((c) => c.id)).size, 96);
    assert.equal(totalCards(state).total, 96);
  }
});

test('после ходов карты сохраняют количество и уникальность', () => {
  const match = new Match({ players: makePlayers(3), seed: 12, botIds: [] });
  for (let i = 0; i < 50 && !match.result(); i++) {
    const state = match.state;
    const view = match.view(state.players[state.turnIndex].id);
    let answer = { ok: false };
    if (view.canDraw) answer = match.act(view.you, { type: 'draw' });
    if (answer.ok) {
      const drawnView = match.view(view.you);
      const card = drawnView.hand.find((c) => c.color === drawnView.currentColor || c.type === 'rainbow' || c.type === 'exchange');
      if (card) match.act(view.you, { type: 'play', cardId: card.id, color: card.color ?? drawnView.currentColor, target: null });
      else match.act(view.you, { type: 'pass' });
    }
    const check = totalCards(match.state);
    assert.equal(check.total, 96);
    assert.equal(check.unique, 96);
  }
});

test('нельзя сходить чужой или неподходящей картой', () => {
  const state = createGame({ players: makePlayers(2), seed: 1 });
  const before = structuredClone(state);
  assert.equal(applyAction(state, 'p2', { type: 'draw' }).ok, false);
  assert.equal(applyAction(state, 'p1', { type: 'play', cardId: 999, color: null, target: null }).ok, false);
  assert.deepEqual(state, before);
});

test('нельзя взять карту дважды', () => {
  const state = createGame({ players: makePlayers(2), seed: 3 });
  assert.equal(applyAction(state, 'p1', { type: 'draw' }).ok, true);
  assert.equal(applyAction(state, 'p1', { type: 'draw' }).ok, false);
});

test('view не содержит чужих карт и deck', () => {
  const state = createGame({ players: makePlayers(4), seed: 9 });
  const view = viewFor(state, 'p1');
  assert.ok(Array.isArray(view.hand));
  assert.ok(!('deck' in view));
  assert.equal(view.players.every((p) => typeof p.count === 'number'), true);
  assert.equal(view.players.some((p) => 'hand' in p), false);
});

test('200 партий ботов доходят до конца', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const count = meta.minPlayers + (seed % (meta.maxPlayers - meta.minPlayers + 1));
    const players = makePlayers(count);
    const match = new Match({ players, seed, botIds: players.map((p) => p.id), botDelayMs: meta.tickMs });
    let steps = 0;
    while (!match.result()) {
      match.step(meta.tickMs);
      assert.ok(++steps < 20_000, `партия с зерном ${seed} не кончается`);
    }
  }
});

test('после draw можно положить только взятую карту', () => {
  const state = createGame({ players: makePlayers(2), seed: 3 });
  assert.equal(applyAction(state, 'p1', { type: 'draw' }).ok, true);
  const drawnId = state.drawnCardId;
  const oldCard = state.players[0].hand.find((id) => id !== drawnId);
  if (oldCard !== undefined) {
    const card = state.cards.find((c) => c.id === oldCard);
    assert.equal(applyAction(state, 'p1', { type: 'play', cardId: oldCard, color: card?.color ?? null, target: null }).ok, false);
  }
});

test('карты на столе ложатся по циклу 0° -> -20° -> +40° -> 0°', () => {
  const state = createGame({ players: makePlayers(2), seed: 5 });
  assert.equal(typeof state.discard[0], 'number');
  const expected = [0, -20, 40, 0];
  let played = 0;

  while (played < expected.length) {
    const pid = state.players[state.turnIndex].id;
    const view = viewFor(state, pid);
    const matching = view.hand.find(
      (c) => c.type === 'rainbow' || c.color === view.currentColor || (c.type === 'number' && view.top?.type === 'number' && c.value === view.top.value) || (['stop', 'reverse', 'plus2'].includes(c.type) && c.type === view.top?.type),
    );
    if (matching) {
      const res = applyAction(state, pid, { type: 'play', cardId: matching.id, color: matching.color ?? 'blue', target: null });
      assert.equal(res.ok, true);
      assert.equal(state.lastRotation, expected[played]);
      assert.equal(state.lastAction.rotation, expected[played]);
      played++;
    } else if (view.canDraw) {
      assert.equal(applyAction(state, pid, { type: 'draw' }).ok, true);
      // Opponent must not see the drawn card
      const otherId = pid === 'p1' ? 'p2' : 'p1';
      assert.equal(viewFor(state, otherId).lastAction.card, null);
    } else {
      assert.equal(applyAction(state, pid, { type: 'pass' }).ok, true);
    }
  }
});
