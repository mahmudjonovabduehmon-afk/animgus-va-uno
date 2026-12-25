// Standalone local match runner for Rangli qator (zero external dependencies).
import * as game from './game.js';
import { botAction } from './bot.js';

export function createLocalMatch({ name = 'Player', playersCount = 2, onView, onEnd }) {
  const count = Math.min(game.meta.maxPlayers, Math.max(game.meta.minPlayers, playersCount));
  const players = [{ id: 'p1', name }];
  for (let i = 2; i <= count; i++) players.push({ id: `p${i}`, name: `Robot ${i - 1}` });

  const seed = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? crypto.getRandomValues(new Uint32Array(1))[0]
    : Math.floor(Math.random() * 0xffffffff);

  const state = game.createGame({ players, seed });
  const bots = new Map(players.slice(1).map((p) => [p.id, { wait: game.meta.botDelayMs }]));
  let version = 1;
  let shown = 0;
  let paused = false;

  const act = (playerId, action) => {
    if (game.result(state)) return { ok: false, error: 'GAME_OVER' };
    const answer = game.applyAction(state, playerId, action);
    if (answer.ok) version++;
    return answer;
  };

  const show = () => {
    if (version === shown) return;
    shown = version;
    onView(game.viewFor(state, 'p1'));
    const res = game.result(state);
    if (res) {
      clearInterval(timer);
      onEnd(res, 'p1');
    }
  };

  const timer = setInterval(() => {
    if (paused || game.result(state)) return;
    if (game.tick(state, game.meta.tickMs)) version++;
    for (const [id, bot] of bots) {
      bot.wait -= game.meta.tickMs;
      if (bot.wait > 0) continue;
      bot.wait = game.meta.botDelayMs;
      const action = botAction(game.viewFor(state, id));
      if (action) act(id, action);
    }
    show();
  }, game.meta.tickMs);

  show();

  return {
    act(action) {
      const answer = act('p1', action);
      show();
      return answer;
    },
    start() {},
    stop: () => clearInterval(timer),
    setPaused: (value) => { paused = Boolean(value); },
  };
}
