// Shared 4-game hub menu. Each game lives inside its own self-contained folder under `game/games/<game-id>/`.
import { createPlatform } from './platform.js';
import { makeT } from './i18n.js';
import { localSession, onlineSession } from './session.js';
import { rangliQator } from '../games/rangli-qator/index.js';
import { roboSus } from '../games/robo-sus/index.js';

// Register up to 4 games here. Replace `null` with another game module when ready!
const GAMES = [
  rangliQator,
  roboSus,
  null,
  null,
];

let progress = { played: 0, won: 0 };
let activeGame = null;
let pendingOnlineSession = null;

const platform = createPlatform({
  storageKey: 'rangli-qator.progress',
  save: () => progress,
  onPause: () => activeGame?.setPaused?.(true),
  onResume: () => activeGame?.setPaused?.(false),
});
const t = makeT(platform.lang);
document.documentElement.lang = platform.lang;
progress = { ...progress, ...(platform.load() || {}) };

const app = document.querySelector('#app');
const serverUrl = new URLSearchParams(location.search).get('server');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const button = (text, onclick, disabled = false, className = '') =>
  el('button', { type: 'button', textContent: text, onclick, disabled, className });

function stopCurrent() {
  activeGame?.destroy?.();
  activeGame = null;
  pendingOnlineSession?.stop?.();
  pendingOnlineSession = null;
}

function menu(note = '') {
  stopCurrent();

  const code = el('input', { placeholder: t('code'), maxLength: 4, autocomplete: 'off', className: 'room-code' });
  const grid = el('div', { className: 'game-grid' });

  GAMES.forEach((game, idx) => {
    if (game) {
      const langText = game.text?.[platform.lang] ?? game.text?.uz ?? {};
      grid.append(
        el(
          'button',
          {
            type: 'button',
            className: `game-choice ${game.id}-choice`,
            onclick: () => launch(game, null),
          },
          el('span', { className: 'slot-icon', textContent: game.icon || '◆' }),
          el('strong', { textContent: langText.title || game.id }),
          el('small', { textContent: langText.subtitle || '' }),
        ),
      );
    } else {
      grid.append(
        el(
          'button',
          { type: 'button', className: 'game-choice slot-empty', disabled: true },
          el('span', { className: 'slot-icon', textContent: '+' }),
          el('strong', { textContent: `${idx + 1}-${t('gameSlot')}` }),
          el('small', { textContent: t('comingSoon') }),
        ),
      );
    }
  });

  const screen = el(
    'div',
    { className: 'menu-screen' },
    el('section', { className: 'game-picker' }, el('h2', { textContent: t('chooseGame') }), grid),
  );

  if (serverUrl) {
    screen.append(
      el(
        'div',
        { className: 'room-controls' },
        button(t('create'), () => launch(rangliQator, ''), false, 'primary'),
        code,
        button(t('join'), () => code.value && launch(rangliQator, code.value.toUpperCase())),
      ),
    );
  }

  screen.append(
    el(
      'section',
      { className: 'appearance' },
      el('h3', { textContent: t('shop') }),
      el('p', { textContent: `${t('outfit')}: ${t('free')} · ${t('hat')}: ${t('free')} · ${t('pet')}: ${t('free')}` }),
    ),
    el('p', { className: 'stats', textContent: `★ ${progress.won} / ${progress.played}` }),
  );
  if (note) screen.append(el('p', { textContent: note, style: 'color:#fff8dc' }));
  app.replaceChildren(screen);
}

function launch(game, roomCode) {
  stopCurrent();
  const mountGame = (createSession) => {
    activeGame = game.mount(app, {
      lang: platform.lang,
      name: 'Player',
      playersCount: 2,
      createSession,
      onExit: () => menu(),
      onMatchStart: () => platform.matchStarted({ game: game.id }),
      onMatchEnd: ({ won, score }) => {
        progress.played++;
        if (won) progress.won++;
        platform.save();
        platform.matchEnded(score);
      },
    });
  };

  if (roomCode === null) {
    mountGame((cfg) => localSession({ ...cfg, gameModule: game.core, botModule: game.botAction }));
    return;
  }

  mountGame((cfg) => {
    pendingOnlineSession = onlineSession({
      ...cfg,
      url: serverUrl,
      code: roomCode,
      game: 'card',
      onLobby: (lobby, me) => app.replaceChildren(
        el(
          'div',
          { className: 'lobby-screen' },
          el('h1', { textContent: lobby.code }),
          el('p', { textContent: lobby.players.map((p) => p.name).join(', ') }),
          button(t('begin'), () => pendingOnlineSession?.start(), lobby.host !== me, 'primary'),
        ),
      ),
      onError: (error) => menu(error),
      onClose: () => menu(t('offline')),
    });
    return pendingOnlineSession;
  });
}

menu();
platform.ready();
