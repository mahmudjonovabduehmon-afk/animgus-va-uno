// Одна партия: правила + боты + время. Поддерживает все варианты игр проекта.
import * as cardGame from './game.js';
import { botAction as cardBot } from './bot.js';

export class Match {
  constructor({ players, seed, botIds = [], botDelayMs, gameModule = cardGame, botModule = cardBot }) {
    this.game = gameModule;
    this.botModule = botModule;
    const delay = botDelayMs ?? gameModule.meta?.botDelayMs ?? 900;
    this.state = gameModule.createGame({ players, seed });
    this.bots = new Map(botIds.map((id) => [id, { wait: delay, memory: {} }]));
    this.botDelayMs = delay;
    this.version = 1;
  }
  act(playerId, action) {
    if (this.result()) return { ok: false, error: 'GAME_OVER' };
    const answer = this.game.applyAction(this.state, playerId, action);
    if (answer.ok) this.version++;
    return answer;
  }
  step(dtMs) {
    if (this.result()) return;
    if (this.game.tick(this.state, dtMs)) this.version++;
    for (const [id, bot] of this.bots) {
      bot.wait -= dtMs;
      if (bot.wait > 0) continue;
      bot.wait = this.botDelayMs;
      const action = this.botModule(this.game.viewFor(this.state, id), bot.memory);
      if (action) this.act(id, action);
    }
  }
  view(playerId) { return this.game.viewFor(this.state, playerId); }
  result() { return this.game.result(this.state); }
}
