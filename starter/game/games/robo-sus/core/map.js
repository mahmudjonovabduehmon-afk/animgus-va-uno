// Skeld-inspired spaceship map: 14 classic rooms, wide overlapping corridors,
// vents, emergency button, task stations, sabotage fix panels, and navigation graph.

export const WORLD_W = 2400;
export const WORLD_H = 1500;

export const ROOMS = [
  { id: 'cafeteria', name: { uz: 'Kafeteriya', ru: 'Столовая', en: 'Cafeteria' }, x: 1080, y: 120, w: 440, h: 460, floor: '#3c4a5e', accent: '#5a6e87' },
  { id: 'weapons', name: { uz: 'Qurolxona', ru: 'Оружейная', en: 'Weapons' }, x: 1700, y: 180, w: 280, h: 270, floor: '#344154', accent: '#e39a42' },
  { id: 'o2', name: { uz: 'O2', ru: 'Кислород O2', en: 'O2' }, x: 1680, y: 560, w: 240, h: 230, floor: '#30494b', accent: '#48d1b5' },
  { id: 'navigation', name: { uz: 'Navigatsiya', ru: 'Навигация', en: 'Navigation' }, x: 2080, y: 520, w: 240, h: 400, floor: '#2b3952', accent: '#5097ff' },
  { id: 'shields', name: { uz: 'Qalqonlar', ru: 'Щиты', en: 'Shields' }, x: 1720, y: 1010, w: 270, h: 270, floor: '#354055', accent: '#5ce1ff' },
  { id: 'comms', name: { uz: 'Aloqa', ru: 'Связь', en: 'Communications' }, x: 1480, y: 1140, w: 230, h: 220, floor: '#3a3a52', accent: '#b78cff' },
  { id: 'storage', name: { uz: 'Ombor', ru: 'Хранилище', en: 'Storage' }, x: 1080, y: 980, w: 380, h: 380, floor: '#44413f', accent: '#d9a452' },
  { id: 'admin', name: { uz: 'Admin', ru: 'Админ', en: 'Admin' }, x: 1380, y: 760, w: 280, h: 240, floor: '#354556', accent: '#6ec7e8' },
  { id: 'electrical', name: { uz: 'Elektr', ru: 'Электро', en: 'Electrical' }, x: 760, y: 920, w: 280, h: 280, floor: '#3d3e4a', accent: '#f3d03e' },
  { id: 'lowerEngine', name: { uz: 'Pastki Dvigatel', ru: 'Нижний Двигатель', en: 'Lower Engine' }, x: 340, y: 1000, w: 280, h: 270, floor: '#3d3544', accent: '#e87951' },
  { id: 'upperEngine', name: { uz: 'Yuqori Dvigatel', ru: 'Верхний Двигатель', en: 'Upper Engine' }, x: 340, y: 200, w: 280, h: 270, floor: '#3d3544', accent: '#e87951' },
  { id: 'reactor', name: { uz: 'Reaktor', ru: 'Реактор', en: 'Reactor' }, x: 80, y: 540, w: 240, h: 380, floor: '#303b54', accent: '#53c8ff' },
  { id: 'security', name: { uz: 'Xavfsizlik', ru: 'Охрана', en: 'Security' }, x: 520, y: 600, w: 240, h: 260, floor: '#333f4d', accent: '#ff7070' },
  { id: 'medbay', name: { uz: 'Tibbiyot (MedBay)', ru: 'Медпункт', en: 'MedBay' }, x: 780, y: 360, w: 260, h: 240, floor: '#324a52', accent: '#6ef2d6' },
];

export const CORRIDORS = [
  { x: 205, y: 295, w: 130, h: 280 },   // Reactor -> Upper turn
  { x: 295, y: 290, w: 85, h: 125 },    // -> Upper Engine
  { x: 205, y: 885, w: 130, h: 280 },   // Reactor -> Lower turn
  { x: 295, y: 1055, w: 85, h: 125 },   // -> Lower Engine
  { x: 285, y: 665, w: 270, h: 130 },   // Reactor <-> Security
  { x: 425, y: 435, w: 120, h: 600 },   // Upper Engine <-> Lower Engine (past Security)
  { x: 585, y: 235, w: 530, h: 130 },   // Upper Engine <-> Cafeteria
  { x: 835, y: 315, w: 130, h: 90 },    // Top hall <-> MedBay
  { x: 585, y: 1145, w: 530, h: 120 },  // Lower Engine <-> Storage
  { x: 835, y: 1135, w: 130, h: 95 },   // Bottom hall <-> Electrical
  { x: 1215, y: 545, w: 150, h: 470 },  // Cafeteria <-> Storage
  { x: 1320, y: 805, w: 100, h: 130 },  // Center hall <-> Admin
  { x: 1485, y: 235, w: 250, h: 130 },  // Cafeteria <-> Weapons
  { x: 1795, y: 415, w: 130, h: 630 },  // Weapons <-> O2 <-> Shields
  { x: 1875, y: 645, w: 245, h: 130 },  // O2 <-> Navigation
  { x: 1425, y: 1075, w: 330, h: 130 }, // Storage <-> Shields
  { x: 1535, y: 1125, w: 130, h: 90 },  // Bottom hall <-> Comms
];

// Animated automatic bulkhead doors at room entrances
export const DOORS = [
  { id: 'd_cafe_left', x: 1080, y: 300, orientation: 'v', span: 126 },
  { id: 'd_cafe_right', x: 1520, y: 300, orientation: 'v', span: 126 },
  { id: 'd_cafe_bottom', x: 1290, y: 580, orientation: 'h', span: 144 },
  { id: 'd_medbay', x: 900, y: 360, orientation: 'h', span: 124 },
  { id: 'd_upper_r', x: 620, y: 300, orientation: 'v', span: 124 },
  { id: 'd_upper_b', x: 485, y: 470, orientation: 'h', span: 116 },
  { id: 'd_reactor_r', x: 320, y: 730, orientation: 'v', span: 124 },
  { id: 'd_security_l', x: 520, y: 730, orientation: 'v', span: 124 },
  { id: 'd_lower_t', x: 485, y: 1000, orientation: 'h', span: 116 },
  { id: 'd_lower_r', x: 620, y: 1205, orientation: 'v', span: 116 },
  { id: 'd_elec', x: 900, y: 1200, orientation: 'h', span: 124 },
  { id: 'd_storage_t', x: 1290, y: 980, orientation: 'h', span: 144 },
  { id: 'd_storage_l', x: 1080, y: 1205, orientation: 'v', span: 116 },
  { id: 'd_storage_r', x: 1460, y: 1140, orientation: 'v', span: 124 },
  { id: 'd_admin', x: 1380, y: 870, orientation: 'v', span: 124 },
  { id: 'd_weapons_l', x: 1700, y: 300, orientation: 'v', span: 124 },
  { id: 'd_weapons_b', x: 1860, y: 450, orientation: 'h', span: 124 },
  { id: 'd_nav', x: 2080, y: 710, orientation: 'v', span: 124 },
  { id: 'd_shields_l', x: 1720, y: 1140, orientation: 'v', span: 124 },
  { id: 'd_shields_t', x: 1860, y: 1010, orientation: 'h', span: 124 },
  { id: 'd_comms', x: 1600, y: 1140, orientation: 'h', span: 124 },
];

export const WALK_RECTS = [
  ...ROOMS.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
  ...CORRIDORS,
];

export const EMERGENCY_TABLE = { x: 1300, y: 330, r: 58, useRadius: 112 };

// Connected Vents (Impostor only!)
export const VENTS = [
  { id: 'v_reac_u', room: 'reactor', x: 150, y: 600, links: ['v_up_eng'] },
  { id: 'v_up_eng', room: 'upperEngine', x: 400, y: 260, links: ['v_reac_u'] },
  { id: 'v_reac_l', room: 'reactor', x: 150, y: 860, links: ['v_low_eng'] },
  { id: 'v_low_eng', room: 'lowerEngine', x: 400, y: 1210, links: ['v_reac_l'] },
  { id: 'v_med', room: 'medbay', x: 840, y: 540, links: ['v_elec', 'v_sec'] },
  { id: 'v_elec', room: 'electrical', x: 820, y: 980, links: ['v_med', 'v_sec'] },
  { id: 'v_sec', room: 'security', x: 580, y: 660, links: ['v_med', 'v_elec'] },
  { id: 'v_cafe', room: 'cafeteria', x: 1460, y: 490, links: ['v_admin'] },
  { id: 'v_admin', room: 'admin', x: 1450, y: 940, links: ['v_cafe'] },
  { id: 'v_weap', room: 'weapons', x: 1920, y: 240, links: ['v_nav'] },
  { id: 'v_nav', room: 'navigation', x: 2240, y: 600, links: ['v_weap', 'v_shld'] },
  { id: 'v_shld', room: 'shields', x: 1920, y: 1220, links: ['v_nav'] },
];

// All interactive task stations across the ship
export const TASK_STATIONS = [
  { id: 't_wires_elec', type: 'wires', room: 'electrical', x: 960, y: 970, label: { uz: 'Elektr: Simlarni ulash', ru: 'Электро: Провода', en: 'Electrical: Fix Wiring' } },
  { id: 't_wires_admin', type: 'wires', room: 'admin', x: 1600, y: 820, label: { uz: 'Admin: Simlarni ulash', ru: 'Админ: Провода', en: 'Admin: Fix Wiring' } },
  { id: 't_card_admin', type: 'swipeCard', room: 'admin', x: 1520, y: 920, label: { uz: 'Admin: Kartani surish', ru: 'Админ: Карта доступа', en: 'Admin: Swipe Card' } },
  { id: 't_download_weap', type: 'download', room: 'weapons', x: 1760, y: 250, label: { uz: 'Qurolxona: Ma’lumot yuklash', ru: 'Оружейная: Загрузка', en: 'Weapons: Download Data' } },
  { id: 't_asteroids', type: 'asteroids', room: 'weapons', x: 1900, y: 380, label: { uz: 'Qurolxona: Meteorlarni otish', ru: 'Оружейная: Астероиды', en: 'Weapons: Clear Asteroids' } },
  { id: 't_o2_filter', type: 'o2Filter', room: 'o2', x: 1750, y: 630, label: { uz: 'O2: Filtrni tozalash', ru: 'O2: Очистить фильтр', en: 'O2: Clean Filter' } },
  { id: 't_shields', type: 'shields', room: 'shields', x: 1840, y: 1140, label: { uz: 'Qalqon: Ishga tushirish', ru: 'Щиты: Активация', en: 'Shields: Prime Shields' } },
  { id: 't_fuel_stor', type: 'fuel', room: 'storage', x: 1200, y: 1280, label: { uz: 'Ombor: Yoqilg‘i quyish', ru: 'Хранилище: Топливо', en: 'Storage: Fuel Engines' } },
  { id: 't_reactor', type: 'reactor', room: 'reactor', x: 180, y: 730, label: { uz: 'Reaktor: Ishga tushirish', ru: 'Реактор: Запуск', en: 'Reactor: Start Reactor' } },
  { id: 't_scan_med', type: 'scan', room: 'medbay', x: 960, y: 490, label: { uz: 'MedBay: Skanerdan o‘tish', ru: 'Медпункт: Сканирование', en: 'MedBay: Submit Scan' } },
  { id: 't_download_comms', type: 'download', room: 'comms', x: 1600, y: 1260, label: { uz: 'Aloqa: Signalni sozlash', ru: 'Связь: Настройка', en: 'Comms: Sync Signal' } },
  { id: 't_fuel_nav', type: 'fuel', room: 'navigation', x: 2220, y: 780, label: { uz: 'Navigatsiya: Kursni tekshirish', ru: 'Навигация: Курс', en: 'Navigation: Align Fuel' } },
  { id: 't_wires_cafe', type: 'wires', room: 'cafeteria', x: 1140, y: 200, label: { uz: 'Kafeteriya: Simlarni ulash', ru: 'Столовая: Провода', en: 'Cafeteria: Fix Wiring' } },
];

// Sabotage fix points
export const SABOTAGE_FIXES = {
  lights: { room: 'electrical', x: 860, y: 1100 },
  reactor: { room: 'reactor', x: 250, y: 730 },
  o2: { room: 'o2', x: 1830, y: 690 },
};

// Navigation waypoints for smart AI bot pathfinding
export const WAYPOINTS = [
  { id: 'cafeteria', x: 1300, y: 480, next: ['cor_cafe_up', 'cor_cafe_stor', 'cor_cafe_weap'] },
  { id: 'cor_cafe_up', x: 900, y: 300, next: ['cafeteria', 'upperEngine', 'medbay'] },
  { id: 'medbay', x: 900, y: 480, next: ['cor_cafe_up'] },
  { id: 'upperEngine', x: 480, y: 340, next: ['cor_cafe_up', 'security', 'cor_reac_u'] },
  { id: 'cor_reac_u', x: 270, y: 350, next: ['upperEngine', 'reactor'] },
  { id: 'reactor', x: 220, y: 730, next: ['cor_reac_u', 'cor_reac_l', 'security'] },
  { id: 'cor_reac_l', x: 270, y: 1120, next: ['reactor', 'lowerEngine'] },
  { id: 'lowerEngine', x: 480, y: 1140, next: ['cor_reac_l', 'security', 'cor_elec_low'] },
  { id: 'security', x: 580, y: 730, next: ['upperEngine', 'lowerEngine', 'reactor'] },
  { id: 'cor_elec_low', x: 900, y: 1200, next: ['lowerEngine', 'electrical', 'storage'] },
  { id: 'electrical', x: 900, y: 1060, next: ['cor_elec_low'] },
  { id: 'cor_cafe_stor', x: 1290, y: 860, next: ['cafeteria', 'storage', 'admin'] },
  { id: 'admin', x: 1520, y: 880, next: ['cor_cafe_stor'] },
  { id: 'storage', x: 1260, y: 1150, next: ['cor_cafe_stor', 'cor_elec_low', 'cor_stor_shld'] },
  { id: 'cor_stor_shld', x: 1600, y: 1140, next: ['storage', 'comms', 'shields'] },
  { id: 'comms', x: 1600, y: 1250, next: ['cor_stor_shld'] },
  { id: 'shields', x: 1860, y: 1120, next: ['cor_stor_shld', 'o2'] },
  { id: 'cor_cafe_weap', x: 1620, y: 300, next: ['cafeteria', 'weapons'] },
  { id: 'weapons', x: 1860, y: 310, next: ['cor_cafe_weap', 'o2'] },
  { id: 'o2', x: 1860, y: 700, next: ['weapons', 'shields', 'navigation'] },
  { id: 'navigation', x: 2180, y: 710, next: ['o2'] },
];

function insideAnyRect(x, y) {
  for (const r of WALK_RECTS) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  return false;
}

// True union collision check so overlapping room↔corridor doorways are NEVER blocked!
export function isWalkable(x, y, pad = 14) {
  return (
    insideAnyRect(x, y) &&
    insideAnyRect(x - pad, y) &&
    insideAnyRect(x + pad, y) &&
    insideAnyRect(x, y - pad) &&
    insideAnyRect(x, y + pad)
  );
}

export function getRoomAt(x, y) {
  for (const r of ROOMS) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

export function getRoomName(roomId, lang = 'uz') {
  const room = ROOMS.find((r) => r.id === roomId);
  return room ? (room.name[lang] ?? room.name.en) : (lang === 'uz' ? 'Yo‘lak' : lang === 'ru' ? 'Коридор' : 'Hallway');
}

export function nearestWaypoint(x, y) {
  let best = WAYPOINTS[0];
  let bestD = Infinity;
  for (const wp of WAYPOINTS) {
    const d = Math.hypot(wp.x - x, wp.y - y);
    if (d < bestD) { bestD = d; best = wp; }
  }
  return best;
}

export function findPath(fromX, fromY, toX, toY) {
  const start = nearestWaypoint(fromX, fromY);
  const goal = nearestWaypoint(toX, toY);
  if (start.id === goal.id) return [{ x: toX, y: toY }];

  const map = new Map(WAYPOINTS.map((w) => [w.id, w]));
  const queue = [start.id];
  const prev = new Map([[start.id, null]]);
  while (queue.length) {
    const curId = queue.shift();
    if (curId === goal.id) break;
    const cur = map.get(curId);
    for (const nextId of cur.next) {
      if (!prev.has(nextId)) {
        prev.set(nextId, curId);
        queue.push(nextId);
      }
    }
  }
  if (!prev.has(goal.id)) return [{ x: toX, y: toY }];
  const path = [];
  let cur = goal.id;
  while (cur) {
    const wp = map.get(cur);
    path.unshift({ x: wp.x, y: wp.y });
    cur = prev.get(cur);
  }
  path.push({ x: toX, y: toY });
  return path;
}
