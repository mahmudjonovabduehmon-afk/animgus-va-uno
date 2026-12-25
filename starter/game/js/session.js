// Два способа играть с одинаковым интерфейсом: { act(action), start(), stop() }.
import { Match } from './core/match.js';
import * as cardGame from './core/game.js';

/** Игра с ботами прямо в браузере, сервер не нужен. */
export function localSession({ name, playersCount, onView, onEnd, gameModule = cardGame, botModule }) {
  const players = [{ id: 'p1', name }];
  for (let i = 2; i <= playersCount; i++) players.push({ id: `p${i}`, name: `Bot ${i - 1}` });
  const match = new Match({
    players,
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
    botIds: players.slice(1).map((p) => p.id),
    gameModule,
    botModule,
  });
  let shown = 0;
  let paused = false;
  let timer = null;
  const show = () => {
    if (match.version === shown) return;
    shown = match.version;
    onView(match.view('p1'));
    const result = match.result();
    if (result) {
      clearInterval(timer);
      onEnd(result, 'p1');
    }
  };
  timer = setInterval(() => {
    if (paused) return;
    match.step(gameModule.meta.tickMs);
    show();
  }, gameModule.meta.tickMs);
  show();
  return {
    act(action) {
      const answer = match.act('p1', action);
      show();
      return answer;
    },
    start() {},
    stop: () => clearInterval(timer),
    setPaused: (value) => (paused = value),
  };
}

/** Онлайн: сервер считает правила, браузер только рисует view и шлёт действия. */
export function onlineSession({ url, code, name, game = 'card', onLobby, onView, onEnd, onClose, onError }) {
  const socket = new WebSocket(url);
  let me = null;
  const send = (message) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const seatKey = (room) => `seat:${room}`;
  const read = (room) => {
    try { return sessionStorage.getItem(seatKey(room)); } catch { return null; }
  };
  socket.onopen = () => send(code ? { type: 'join', code, name, game, token: read(code) } : { type: 'create', name, game });
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type === 'joined') {
      me = message.you;
      try { sessionStorage.setItem(seatKey(message.code), message.token); } catch { /* без возврата в игру */ }
    }
    if (message.type === 'lobby') onLobby(message, me);
    if (message.type === 'view') onView(message.view);
    if (message.type === 'end') onEnd(message.result, me);
    if (message.type === 'error') onError?.(message.error);
  };
  socket.onclose = () => onClose();
  return {
    act: (action) => send({ type: 'action', action }),
    start: () => send({ type: 'start' }),
    stop() {
      socket.onclose = null;
      socket.close();
    },
    setPaused() {}, // онлайн-партию скрытая вкладка не останавливает
  };
}
