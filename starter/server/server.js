// Сервер комнат для онлайна. Правила берёт только из game/js/core/game.js.
import { randomBytes, randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Match } from '../game/js/core/match.js';
import * as cardGame from '../game/js/core/game.js';
import { botAction as cardBot } from '../game/js/core/bot.js';

const MAX_ROOMS = 200;
const MAX_MESSAGES_PER_SECOND = 40;
const EMPTY_ROOM_MS = 60_000;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // без похожих 0/O, 1/I/L

/** Итог партии для платформы. Пока просто печатаем: приёма результатов на платформе ещё нет. */
function reportResult(matchId, result) {
  console.log('match finished', matchId, JSON.stringify(result));
}

export function startServer({ port = 3000, report = reportResult } = {}) {
  const rooms = new Map();
  const wss = new WebSocketServer({ port, maxPayload: 4096 });

  const send = (seat, message) => {
    if (seat.socket?.readyState === 1) seat.socket.send(JSON.stringify(message));
  };
  const lobby = (room) => {
    const players = room.seats.map((s) => ({ id: s.id, name: s.name }));
    for (const seat of room.seats) send(seat, { type: 'lobby', code: room.code, host: room.seats[0].id, players });
  };
  const show = (room) => {
    if (room.shown === room.match.version) return;
    room.shown = room.match.version;
    for (const seat of room.seats) send(seat, { type: 'view', view: room.match.view(seat.id) });
    const result = room.match.result();
    if (result && !room.ended) {
      room.ended = true;
      for (const seat of room.seats) send(seat, { type: 'end', result });
      report(room.matchId, result);
    }
  };
  const cleanName = (name) => String(name ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 16) || 'Player';

  function newRoom() {
    let code;
    do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (rooms.has(code));
    const room = { code, seats: [], match: null, shown: 0, ended: false, emptyMs: 0 };
    rooms.set(code, room);
    return room;
  }

  function sit(socket, room, message) {
    let seat = room.seats.find((s) => s.token === message.token); // вернулся после обрыва
    if (!seat) {
      if (room.match) return { error: 'ALREADY_STARTED' };
      if (room.seats.length >= cardGame.meta.maxPlayers) return { error: 'ROOM_FULL' };
      const used = new Set(room.seats.map((s) => s.id));
      let n = 1;
      while (used.has(`p${n}`)) n++;
      seat = { id: `p${n}`, name: cleanName(message.name), token: randomBytes(16).toString('hex') };
      room.seats.push(seat);
    }
    seat.socket?.close();
    seat.socket = socket;
    send(seat, { type: 'joined', code: room.code, you: seat.id, token: seat.token });
    if (room.match) send(seat, { type: 'view', view: room.match.view(seat.id) });
    else lobby(room);
    return { seat };
  }

  function start(room) {
    const players = room.seats.map(({ id, name }) => ({ id, name }));
    const botIds = [];
    for (let n = 1; players.length < cardGame.meta.minPlayers; n++) {
      players.push({ id: `b${n}`, name: `Bot ${n}` });
      botIds.push(`b${n}`);
    }
    room.matchId = randomBytes(12).toString('hex');
    room.match = new Match({ players, botIds, seed: randomBytes(4).readUInt32LE(), gameModule: cardGame, botModule: cardBot });
    show(room);
  }

  wss.on('connection', (socket) => {
    let room = null;
    let seat = null;
    let count = 0;
    let windowStart = Date.now();
    const fail = (error) => socket.send(JSON.stringify({ type: 'error', error }));

    socket.on('error', () => {});
    socket.on('message', (raw) => {
      if (Date.now() - windowStart > 1000) [count, windowStart] = [0, Date.now()];
      if (++count > MAX_MESSAGES_PER_SECOND) return socket.close();
      let message;
      try {
        message = JSON.parse(raw);
      } catch {
        return fail('BAD_JSON');
      }
      if (message === null || typeof message !== 'object') return fail('BAD_MESSAGE');

      if (!seat) {
        if (message.type === 'create') {
          if (rooms.size >= MAX_ROOMS) return fail('SERVER_FULL');
          room = newRoom();
        } else if (message.type === 'join') room = rooms.get(String(message.code)) ?? null;
        else return fail('JOIN_FIRST');
        if (!room) return fail('NO_ROOM');
        const answer = sit(socket, room, message);
        if (answer.error) return fail(answer.error);
        seat = answer.seat;
        return;
      }
      if (message.type === 'start') {
        if (room.match || room.seats[0] !== seat) return fail('CANNOT_START');
        return start(room);
      }
      if (message.type === 'action') {
        if (!room.match) return fail('NOT_STARTED');
        const answer = room.match.act(seat.id, message.action);
        if (!answer.ok) return fail(answer.error);
        return show(room);
      }
      fail('UNKNOWN_TYPE');
    });

    socket.on('close', () => {
      if (!seat || seat.socket !== socket) return;
      seat.socket = null;
      if (!room.match) {
        room.seats = room.seats.filter((s) => s !== seat);
        if (room.seats.length) lobby(room);
      }
    });
  });

  let last = Date.now();
  const timer = setInterval(() => {
    const dt = Date.now() - last;
    last = Date.now();
    for (const room of rooms.values()) {
      room.emptyMs = room.seats.some((s) => s.socket) ? 0 : room.emptyMs + dt;
      if (room.emptyMs > EMPTY_ROOM_MS) {
        rooms.delete(room.code);
        continue;
      }
      if (room.match && !room.ended) {
        room.match.step(dt);
        show(room);
      }
    }
  }, cardGame.meta.tickMs);

  return {
    wss,
    stop() {
      clearInterval(timer);
      for (const client of wss.clients) client.terminate();
      wss.close();
    },
  };
}

if (process.argv[1]?.endsWith('server.js')) {
  const port = Number(process.env.PORT ?? 3000);
  startServer({ port });
  console.log(`rooms: ws://localhost:${port}`);
}
