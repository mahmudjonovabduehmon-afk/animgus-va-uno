import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../packages/',import.meta.url));
const output=fileURLToPath(new URL('../',import.meta.url));
const allowed=/\.(html?|m?js|css|json|txt|xml|svg|png|jpe?g|gif|webp|avif|ico|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf)$/i;
for(const entry of readdirSync(root,{withFileTypes:true})){
 if(!entry.isDirectory())continue;
 const name=entry.name;const gameRoot=`${root}${name}/game/`;const files=[];
 (function walk(dir){for(const item of readdirSync(gameRoot+dir,{withFileTypes:true})) {if(item.name.startsWith('.'))continue;const path=dir+item.name;if(item.isDirectory())walk(`${path}/`);else if(item.isFile()&&allowed.test(item.name))files.push(path);else throw new Error(`Forbidden file: ${path}`)}})('');
 if(!files.includes('index.html'))throw new Error(`Missing index.html: ${name}`);
 const parts=[],central=[];let offset=0;
 for(const path of files.sort()){const data=readFileSync(gameRoot+path);const packed=deflateRawSync(data,{level:9});const nameBuf=Buffer.from(path,'utf8');const head=Buffer.alloc(26);head.writeUInt16LE(20,0);head.writeUInt16LE(0x0800,2);head.writeUInt16LE(8,4);head.writeUInt32LE(crc32(data),10);head.writeUInt32LE(packed.length,14);head.writeUInt32LE(data.length,18);head.writeUInt16LE(nameBuf.length,22);parts.push(Buffer.from('PK\x03\x04','latin1'),head,nameBuf,packed);const tail=Buffer.alloc(14);tail.writeUInt32LE(offset,10);central.push(Buffer.from('PK\x01\x02\x14\x00','latin1'),head,tail,nameBuf);offset+=30+nameBuf.length+packed.length}
 const directory=Buffer.concat(central);const end=Buffer.alloc(22);end.write('PK\x05\x06','latin1');end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);writeFileSync(`${output}${name}.zip`,Buffer.concat([...parts,directory,end));console.log(`${name}.zip: ${files.length} files`);
}
