// ПЕРЕХОДНИК К ПЛАТФОРМЕ. Игра обращается к Tezcode Games только через этот файл.
// Когда платформа добавит новое, заменим один этот файл, а игру трогать не придётся.

/**
 * save()             вернуть обычный объект для сохранения
 * onPause/onResume   вкладку скрыли / вернули
 */
export function createPlatform({ storageKey, save, onPause, onResume }) {
  const sdk = globalThis.TezcodeSdk.createGameSdk({
    storageKey,
    onSaveRequest: () => sdk.saveProgress(save(), 1),
    onStateChange: (to, from) => {
      if (to === 'paused') onPause?.();
      if (from === 'paused' && to === 'running') onResume?.();
    },
  });
  sdk.autoPause(document);

  return {
    // ---------- РАБОТАЕТ СЕЙЧАС (SDK 1.2.0) ----------
    lang: sdk.platformLanguage ?? pickLang(navigator.language),
    load() {
      const saved = sdk.loadProgress({ schemaVersion: 1 });
      return saved.ok ? saved.data : null;
    },
    save: () => sdk.saveProgress(save(), 1),
    ready: () => sdk.ready(),
    matchStarted: (data = {}) => sdk.start(data),
    /** score: целое 0…999999999, попадёт в «Поделиться» */
    matchEnded: (score) => sdk.gameOver({ score }),
    track: (name, data) => sdk.track(name, data),

    // ---------- ЗАГЛУШКИ: на платформе этого ещё нет, форма может измениться ----------
    /** Игрок платформы. Пока всегда гость. */
    async player() {
      return { id: null, name: null, isGuest: true };
    },
    /** Какие предметы куплены. Пока ни одного; ?dev_items=skin_a,skin_b включает для проверки. */
    async ownedItems() {
      const list = new URLSearchParams(location.search).get('dev_items');
      return list ? list.split(',') : [];
    },
    /** Открыть магазин платформы. Пока его нет: прячьте кнопку, если shopAvailable === false. */
    shopAvailable: false,
    async openShop(itemId) {
      return { ok: false, reason: 'NOT_AVAILABLE' };
    },
  };
}

function pickLang(browserLang) {
  const short = String(browserLang ?? '').slice(0, 2);
  return ['uz', 'ru', 'en'].includes(short) ? short : 'uz';
}
