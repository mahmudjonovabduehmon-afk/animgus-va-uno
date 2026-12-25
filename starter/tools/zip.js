// npm run zip: собирает game.zip из папки game/. Одинаково на Windows, macOS и Linux.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('../game/', import.meta.url));
const allowed = /\.(html?|m?js|css|json|txt|xml|svg|png|jpe?g|gif|webp|avif|ico|wasm|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf|glb|gltf)$/i;

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(root + dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = dir + entry.name;
    if (entry.isDirectory()) walk(`${path}/`);
    else if (entry.isFile() && allowed.test(entry.name)) files.push(path);
    else throw new Error(`Уберите из game/ файл ${path}: такой тип в игре не нужен`);
  }
})('');
if (!files.includes('index.html')) throw new Error('Нет game/index.html');

const parts = [];
const central = [];
let offset = 0;
for (const path of files.sort()) {
  const data = readFileSync(root + path);
  const packed = deflateRawSync(data, { level: 9 });
  const name = Buffer.from(path, 'utf8');
  const head = Buffer.alloc(26);
  head.writeUInt16LE(20, 0); // версия
  head.writeUInt16LE(0x0800, 2); // имена в UTF-8
  head.writeUInt16LE(8, 4); // deflate
  head.writeUInt16LE(0, 6);
  head.writeUInt16LE(0x5c21, 8); // дата 2026-01-01
  head.writeUInt32LE(crc32(data), 10);
  head.writeUInt32LE(packed.length, 14);
  head.writeUInt32LE(data.length, 18);
  head.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04', 'latin1'), head, name, packed);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail, name);
  offset += 30 + name.length + packed.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.write('PK\x05\x06', 'latin1');
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...parts, directory, end]);
writeFileSync(new URL('../game.zip', import.meta.url), zip);
console.log(`game.zip: ${files.length} файлов, ${(zip.length / 1024).toFixed(0)} КБ`);
