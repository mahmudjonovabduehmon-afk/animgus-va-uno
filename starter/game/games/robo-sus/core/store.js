// Economy, Robot Skins, Robot Dog Pets ("robot it"), Colors & Demo Donate Bundles.
const STORAGE_KEY = 'robosus.economy.v1';

export const ROBOT_COLORS = [
  { id: 'red', hex: '#d93838', shade: '#8d1f1f', name: { uz: 'Qizil', ru: 'Красный', en: 'Red' } },
  { id: 'blue', hex: '#2e6fe6', shade: '#183f91', name: { uz: 'Ko‘k', ru: 'Синий', en: 'Blue' } },
  { id: 'green', hex: '#239d5b', shade: '#136037', name: { uz: 'Yashil', ru: 'Зелёный', en: 'Green' } },
  { id: 'pink', hex: '#ef5da8', shade: '#a72f6d', name: { uz: 'Pushti', ru: 'Розовый', en: 'Pink' } },
  { id: 'orange', hex: '#f28c28', shade: '#a4540c', name: { uz: 'To‘q sariq', ru: 'Оранжевый', en: 'Orange' } },
  { id: 'yellow', hex: '#f3d03e', shade: '#a88712', name: { uz: 'Sariq', ru: 'Жёлтый', en: 'Yellow' } },
  { id: 'cyan', hex: '#38dce8', shade: '#168c96', name: { uz: 'Moviy', ru: 'Голубой', en: 'Cyan' } },
  { id: 'purple', hex: '#7b4be3', shade: '#482495', name: { uz: 'Binafsha', ru: 'Фиолетовый', en: 'Purple' } },
  { id: 'lime', hex: '#63e048', shade: '#318f1c', name: { uz: 'Och yashil', ru: 'Лайм', en: 'Lime' } },
  { id: 'white', hex: '#dde5ef', shade: '#8b9eb2', name: { uz: 'Oq', ru: 'Белый', en: 'White' } },
  { id: 'black', hex: '#3c4552', shade: '#1b2028', name: { uz: 'Qora', ru: 'Чёрный', en: 'Black' } },
  { id: 'brown', hex: '#8b5733', shade: '#513018', name: { uz: 'Jigarrang', ru: 'Коричневый', en: 'Brown' } },
];

export const ROBOT_SKINS = [
  { id: 'classic', price: 0, name: { uz: 'Klassik Robot', ru: 'Классик Робот', en: 'Classic Bot' } },
  { id: 'ninja', price: 250, name: { uz: 'Ninja Robot', ru: 'Ниндзя Робот', en: 'Ninja Bot' } },
  { id: 'knight', price: 400, name: { uz: 'Ritsar Robot', ru: 'Рыцарь Робот', en: 'Knight Bot' } },
  { id: 'cyber', price: 550, name: { uz: 'Kiber Neon', ru: 'Кибер Неон', en: 'Cyber Neon' } },
  { id: 'pirate', price: 650, name: { uz: 'Pirat Robot', ru: 'Пират Робот', en: 'Pirate Bot' } },
  { id: 'captain', price: 900, name: { uz: 'Kosmik Kapitan', ru: 'Космо-Капитан', en: 'Space Captain' } },
  { id: 'golden', price: 1500, name: { uz: 'Oltin VIP Robot', ru: 'Золотой VIP', en: 'Golden VIP Bot' } },
];

export const ROBO_PETS = [
  { id: 'none', price: 0, body: '#0000', accent: '#0000', name: { uz: 'Pitsiz', ru: 'Без питомца', en: 'No Pet' } },
  { id: 'puppy', price: 300, body: '#d8e6f4', accent: '#3be3ff', name: { uz: 'Robo-Kuchukcha', ru: 'Робо-Щенок', en: 'Robo-Puppy' } },
  { id: 'husky', price: 600, body: '#9bb4d1', accent: '#56a8ff', name: { uz: 'Mexa-Xaski', ru: 'Меха-Хаски', en: 'Mecha-Husky' } },
  { id: 'guard', price: 1000, body: '#f0be4a', accent: '#ff526b', name: { uz: 'Oltin Soqchi It', ru: 'Золотой Пёс', en: 'Gold Guard Dog' } },
  { id: 'plasma', price: 1300, body: '#7c4fe0', accent: '#ff9642', name: { uz: 'Plazma Tulki-It', ru: 'Плазма Пёс', en: 'Plasma Robo-Dog' } },
];

export const DONATE_BUNDLES = [
  { id: 'pack_small', coins: 500, vip: false, label: '+500', tag: { uz: 'Start Paket (Demo)', ru: 'Старт Пакет (Демо)', en: 'Starter Pack (Demo)' }, fakePrice: '10 000 so‘m' },
  { id: 'pack_mid', coins: 1500, vip: false, label: '+1 500', tag: { uz: 'Pro Paket (Demo)', ru: 'Про Пакет (Демо)', en: 'Pro Pack (Demo)' }, fakePrice: '25 000 so‘m' },
  { id: 'pack_vip', coins: 5000, vip: true, label: '+5 000 + VIP', tag: { uz: 'VIP Homiylik (Demo)', ru: 'VIP Спонсор (Демо)', en: 'VIP Supporter (Demo)' }, fakePrice: '60 000 so‘m' },
];

const DEFAULT_DATA = {
  coins: 400,
  vip: false,
  color: 'cyan',
  skin: 'classic',
  pet: 'puppy',
  ownedSkins: ['classic'],
  ownedPets: ['none', 'puppy'],
  wins: 0,
  matches: 0,
};

export function loadEconomy() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DATA,
      ...parsed,
      ownedSkins: Array.isArray(parsed.ownedSkins) ? [...new Set(['classic', ...parsed.ownedSkins])] : ['classic'],
      ownedPets: Array.isArray(parsed.ownedPets) ? [...new Set(['none', ...parsed.ownedPets])] : ['none', 'puppy'],
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

export function saveEconomy(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch { /* ignore storage errors */ }
}

export function getColorObj(id) {
  return ROBOT_COLORS.find((c) => c.id === id) || ROBOT_COLORS[0];
}

export function getPetObj(id) {
  return ROBO_PETS.find((p) => p.id === id) || ROBO_PETS[0];
}

export function getSkinObj(id) {
  return ROBOT_SKINS.find((s) => s.id === id) || ROBOT_SKINS[0];
}
