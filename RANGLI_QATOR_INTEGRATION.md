# Rangli qator (UNO) — Oson ko‘chirish va ulash qo‘llanmasi

Bu o‘yin endi **to‘liq mustaqil bitta papkada** joylashgan:

```text
game/games/rangli-qator/
  index.js          # Kirish nuqtasi: rangliQator.mount(container, options)
  game.css          # Faqat .rq-scene ichida ishlaydigan izolyatsiya qilingan stillar
  i18n.js           # uz / ru / en matnlari
  visuals.js        # Robot (faqat tana + bosh + qo‘llar), qo‘l SVG, IK va ovoz effektlari
  core/
    game.js         # O‘yin qoidalari (0° / -20° / +40° burchak sikli, DOMsiz sof JS)
    bot.js          # Robot AI
    random.js       # Seeded RNG
    match.js        # Tayyor lokal match runner
  GUIDE.txt         # Papka ichidagi qisqa qo‘llanma (.txt — zip uchun xavfsiz)
```

---

## 1. Boshqa loyihaga ko‘chirish (3 qadam)

1. **`game/games/rangli-qator/`** papkasini butunligicha boshqa loyihangizga nusxalang (masalan, `game/games/rangli-qator/`).
2. O‘yin ochiladigan tugma bosilganda:

```js
import { rangliQator } from './games/rangli-qator/index.js';

const instance = rangliQator.mount(document.querySelector('#app'), {
  lang: 'uz',          // 'uz' | 'ru' | 'en'
  name: 'Player',
  playersCount: 2,     // 2..4
  onExit: () => showMenu(),
  onMatchStart: () => {},
  onMatchEnd: ({ won, score, result }) => {},
  // Ixtiyoriy: o‘z online/local session funksiyangizni bersangiz ham ishlaydi
  // createSession: ({ name, playersCount, onView, onEnd }) => session
});

// Menyuga yoki boshqa o‘yinga o‘tganda:
instance.destroy();
```

3. **(Ixtiyoriy) Online server uchun qoida va bot:**

```js
import * as cardGame from './games/rangli-qator/core/game.js';
import { botAction } from './games/rangli-qator/core/bot.js';
```

---

## 2. CSS to‘qnashuvsiz ishlaydi

- `game.css` fayli `index.js` tomonidan **avtomatik** (`import.meta.url` orqali) ulanadi.
- Barcha stillar faqat **`.rq-scene`** ichiga yozilgan, shuning uchun boshqa 3 ta o‘yin yoki asosiy menyuga umuman ta’sir qilmaydi.
- Tashqi kutubxona (npm paket) umuman kerak emas.

---

## 3. AI (ChatGPT / Gemini / Claude va h.k.) uchun tayyor prompt

Boshqa loyihaga AI yordamida qo‘shmoqchi bo‘lsangiz, `game/games/rangli-qator/` papkasini ko‘chirib, AI ga shuni yozing:

> `games/rangli-qator/` papkasida tayyor, mustaqil "Rangli qator" (UNO) o‘yini bor (`index.js` dan `rangliQator` eksport qilinadi).
> Uni loyihamdagi 4 ta o‘yin menyusiga 1 ta karta sifatida ula: tugma bosilganda `rangliQator.mount(container, { lang, onExit, onMatchStart, onMatchEnd })` chaqirilsin, menyuga qaytganda `instance.destroy()` bajarilsin.
> `games/rangli-qator/` ichidagi fayllarni o‘zgartirish shart emas — CSS avtomatik ulanadi va `.rq-scene` bilan izolyatsiya qilingan.
