// GENERATED from packages/contracts/src/sdk.ts by scripts/build-sdk.mjs — do not edit.
// Classic script: defines window.TezcodeSdk. Copy it into your game next to index.html.
(function (global) {
  'use strict';
  /**
   * Game SDK: lifecycle (ready / start / pause / resume / game over) and local progress save/load.
   *
   * Runs inside the game iframe, speaks protocol v1 only (GAME_READY, GAME_EVENT; and, from the shell,
   * SHELL_PAUSE / SHELL_RESUME / SHELL_SAVE_REQUEST) and keeps progress in the game origin's own storage
   * (MVP 1.0). It never throws and degrades gracefully: without a parent
   * window the messages are dropped, without storage the save/load calls report why.
   *
   * Self-contained on purpose (no imports): `scripts/build-sdk.mjs` turns this file into the classic
   * script `examples/sdk/tezcode-sdk.js` that games copy into their ZIP. Edit this file, then run
   * `pnpm sdk:build`.
   */
  /** Version of this SDK, reported in GAME_READY. */
  const SDK_VERSION = '1.2.0';
  /** Protocol version spoken by the SDK (kept equal to GAME_PROTOCOL_VERSION by a test). */
  const SDK_PROTOCOL_VERSION = 1;
  /** Messages above this size are refused by the shell, so the SDK does not send them (= 16 KiB). */
  const SDK_MAX_MESSAGE_BYTES = 16 * 1024;
  /** Upper bound for one local save. A starting default, revisit with real games. */
  const SDK_MAX_SAVE_BYTES = 256 * 1024;
  /**
   * Launch parameter the shell adds to the game URL with the language chosen on the platform
   * (ADR-0019; equal to LAUNCH_LANG_PARAM and PLATFORM_LANGS in the contracts, kept by a test).
   */
  const SDK_LANG_PARAM = 'tz_lang';
  const SDK_LANGS = ['uz', 'ru', 'en'];
  const SHELL_TYPES = ['SHELL_PAUSE', 'SHELL_RESUME', 'SHELL_SAVE_REQUEST'];
  const EVENT_NAME = /^[a-z][a-z0-9_.-]*$/;
  const DEFAULT_STORAGE_KEY = 'tezcode.progress';
  const encoder = new TextEncoder();
  const isPlainObject = (v) =>
    typeof v === 'object' &&
    v !== null &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
  function byteLength(text) {
    return encoder.encode(text).length;
  }
  /** JSON.stringify that returns null instead of throwing (cycles, BigInt) or losing data silently. */
  function toJson(value) {
    try {
      const text = JSON.stringify(value);
      // Round trip catches values JSON would silently alter (NaN -> null, undefined, Date -> string).
      if (typeof text !== 'string') return null;
      return stable(JSON.parse(text)) === stable(value) ? text : null;
    } catch {
      return null;
    }
  }
  /** Canonical form for the round-trip comparison; undefined/NaN/Infinity/Date stay distinguishable. */
  function stable(value) {
    if (value === undefined) return 'undefined';
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : `bad:${value}`;
    if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'bad';
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (!isPlainObject(value)) return 'bad:object';
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(',')}}`;
  }
  function defaultStorage() {
    try {
      const storage = globalThis.localStorage;
      if (!storage) return null;
      const probe = '__tezcode_probe__';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch {
      // Blocked by privacy settings, sandbox, or quota.
      return null;
    }
  }
  function defaultPost() {
    const w = globalThis;
    const self = globalThis;
    if (!w.parent || w.parent === self) return null;
    // The game does not know the shell's origin; messages carry no secrets.
    return (message) => w.parent.postMessage(message, '*');
  }
  function defaultShell() {
    const w = globalThis;
    if (!w.parent || w.parent === globalThis) return null;
    return typeof w.addEventListener === 'function' ? w : null;
  }
  /** The platform language from the game URL; null when absent or not one of SDK_LANGS. */
  function readPlatformLanguage(search) {
    try {
      const query = search === undefined ? globalThis.location?.search : search;
      const value = new URLSearchParams(query ?? '').get(SDK_LANG_PARAM);
      return SDK_LANGS.find((lang) => lang === value) ?? null;
    } catch {
      return null;
    }
  }
  function createGameSdk(options = {}) {
    const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    const storage = options.storage === undefined ? defaultStorage() : options.storage;
    const post = options.post === undefined ? defaultPost() : options.post;
    const shell = options.shell === undefined ? defaultShell() : options.shell;
    const platformLanguage = readPlatformLanguage(options.search);
    let state = 'loading';
    let pausedByShell = false;
    let disconnectShell = null;
    const capabilities = { lifecycle: true, localProgress: storage !== null };
    function send(type, payload) {
      if (!post) return false;
      const message = { protocolVersion: SDK_PROTOCOL_VERSION, type, payload };
      const json = toJson(message);
      if (json === null || byteLength(json) > SDK_MAX_MESSAGE_BYTES) return false;
      try {
        post(message);
        return true;
      } catch {
        return false;
      }
    }
    /** Sends a game event. Returns false if the name/data are invalid or too large, or nobody listens. */
    function track(eventName, data = {}) {
      if (eventName.length > 64 || !EVENT_NAME.test(eventName)) return false;
      if (!isPlainObject(data)) return false;
      return send('GAME_EVENT', { eventName, data });
    }
    function move(from, to, eventName, data = {}) {
      if (!from.includes(state)) return false;
      const previous = state;
      state = to;
      track(eventName, data);
      options.onStateChange?.(to, previous);
      return true;
    }
    function shellMessageType(data) {
      if (!isPlainObject(data) || data.protocolVersion !== SDK_PROTOCOL_VERSION) return null;
      if (typeof data.type !== 'string' || !SHELL_TYPES.includes(data.type)) return null;
      return isPlainObject(data.payload) && Object.keys(data.payload).length === 0
        ? data.type
        : null;
    }
    function onShellMessage(event) {
      // The game cannot pin the shell's origin, so the sender must be exactly the parent window.
      if (!shell || event.source !== shell.parent) return;
      switch (shellMessageType(event.data)) {
        case 'SHELL_PAUSE':
          if (pause()) pausedByShell = true;
          break;
        case 'SHELL_RESUME':
          // Only undo a pause the shell caused; a pause the player or the game chose stays.
          if (pausedByShell) {
            pausedByShell = false;
            resume();
          }
          break;
        case 'SHELL_SAVE_REQUEST': {
          let result;
          try {
            result = options.onSaveRequest?.();
          } catch {
            result = { ok: false, reason: 'WRITE_FAILED' };
          }
          if (result)
            track('progress.save', result.ok ? { ok: true } : { ok: false, reason: result.reason });
          break;
        }
      }
    }
    /** Starts listening to the shell (done by `ready()`); returns a function that stops it. */
    function connectShell() {
      if (!shell) return () => {};
      if (disconnectShell) return disconnectShell;
      shell.addEventListener('message', onShellMessage);
      disconnectShell = () => {
        shell.removeEventListener('message', onShellMessage);
        disconnectShell = null;
      };
      return disconnectShell;
    }
    /** Announces the game to the shell. Call once, when the game can accept input. */
    function ready() {
      if (state !== 'loading') return false;
      const previous = state;
      state = 'ready';
      send('GAME_READY', {
        sdkVersion: SDK_VERSION,
        capabilities: capabilities.localProgress ? ['lifecycle', 'local-progress'] : ['lifecycle'],
      });
      options.onStateChange?.(state, previous);
      connectShell();
      return true;
    }
    /** Starts a round (from ready, or again after game over). */
    const start = (data = {}) => move(['ready', 'over'], 'running', 'game.start', data);
    const pause = () => move(['running'], 'paused', 'game.pause');
    const resume = () => {
      pausedByShell = false;
      return move(['paused'], 'running', 'game.resume');
    };
    /** Ends the round; `data` (e.g. `{ score }`) goes into the `game.over` event. */
    const gameOver = (data = {}) => move(['running', 'paused'], 'over', 'game.over', data);
    /**
     * Pauses when the page is hidden and resumes when it is visible again — but only a pause the SDK
     * made itself. Returns a function that removes the listener.
     */
    function autoPause(doc) {
      let pausedByPage = false;
      const listener = () => {
        if (doc.hidden) {
          if (pause()) pausedByPage = true;
        } else if (pausedByPage) {
          pausedByPage = false;
          resume();
        }
      };
      doc.addEventListener('visibilitychange', listener);
      return () => doc.removeEventListener('visibilitychange', listener);
    }
    /** Stores `data` (a plain JSON object) in the game origin's storage. Never throws. */
    function saveProgress(data, schemaVersion = 1) {
      if (!storage) return { ok: false, reason: 'NO_STORAGE' };
      if (!isPlainObject(data) || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
        return { ok: false, reason: 'NOT_SERIALIZABLE' };
      }
      const json = toJson({ schemaVersion, data });
      if (json === null) return { ok: false, reason: 'NOT_SERIALIZABLE' };
      if (byteLength(json) > SDK_MAX_SAVE_BYTES) return { ok: false, reason: 'TOO_LARGE' };
      try {
        storage.setItem(storageKey, json);
        return { ok: true };
      } catch {
        return { ok: false, reason: 'WRITE_FAILED' };
      }
    }
    /** Reads and validates the save. Never throws; a bad save is reported, not returned. */
    function loadProgress(loadOptions = {}) {
      if (!storage) return { ok: false, reason: 'NO_STORAGE' };
      const expected = loadOptions.schemaVersion ?? 1;
      let raw;
      try {
        raw = storage.getItem(storageKey);
      } catch {
        return { ok: false, reason: 'NO_STORAGE' };
      }
      if (raw === null) return { ok: false, reason: 'EMPTY' };
      if (byteLength(raw) > SDK_MAX_SAVE_BYTES) return { ok: false, reason: 'CORRUPT' };
      let saved;
      try {
        saved = JSON.parse(raw);
      } catch {
        return { ok: false, reason: 'CORRUPT' };
      }
      if (
        !isPlainObject(saved) ||
        !Number.isInteger(saved.schemaVersion) ||
        saved.schemaVersion < 1 ||
        !isPlainObject(saved.data)
      ) {
        return { ok: false, reason: 'CORRUPT' };
      }
      const version = saved.schemaVersion;
      if (version > expected) return { ok: false, reason: 'NEWER_VERSION' };
      if (version === expected) return { ok: true, schemaVersion: version, data: saved.data };
      if (!loadOptions.migrate) return { ok: false, reason: 'OUTDATED' };
      try {
        const migrated = loadOptions.migrate(saved.data, version);
        if (!isPlainObject(migrated)) return { ok: false, reason: 'CORRUPT' };
        return { ok: true, schemaVersion: expected, data: migrated };
      } catch {
        return { ok: false, reason: 'CORRUPT' };
      }
    }
    /** Removes the save. Returns false if there is no storage or removal failed. */
    function clearProgress() {
      if (!storage) return false;
      try {
        storage.removeItem(storageKey);
        return true;
      } catch {
        return false;
      }
    }
    return {
      version: SDK_VERSION,
      capabilities,
      /**
       * Language chosen on the platform, known before the first screen. null when the game is opened
       * on its own or by an older shell: keep your own choice (saved, then browser) then.
       */
      platformLanguage,
      state: () => state,
      ready,
      start,
      pause,
      resume,
      gameOver,
      autoPause,
      connectShell,
      track,
      saveProgress,
      loadProgress,
      clearProgress,
    };
  }

  global.TezcodeSdk = {
    SDK_VERSION,
    SDK_PROTOCOL_VERSION,
    SDK_MAX_MESSAGE_BYTES,
    SDK_MAX_SAVE_BYTES,
    SDK_LANG_PARAM,
    SDK_LANGS,
    createGameSdk,
  };
})(globalThis);
