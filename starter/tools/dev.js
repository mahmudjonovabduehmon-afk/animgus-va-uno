// Локальный просмотр: http://localhost:8080 (игра) и /shell (игра внутри рамки, как на платформе).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../game', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };

const shell = (search) => `<!doctype html><meta charset="utf-8"><title>shell</title>
<style>body{font:14px system-ui;margin:12px}iframe{width:100%;max-width:960px;aspect-ratio:16/9;border:1px solid}</style>
<p>Рамка с теми же ограничениями, что на платформе. Ниже сообщения от игры.</p>
<iframe sandbox="allow-scripts allow-same-origin" allow="fullscreen; gamepad" src="/index.html${search || '?tz_lang=uz'}"></iframe>
<pre id="log"></pre><script>
const frame=document.querySelector('iframe');let ready=false;
addEventListener('message',e=>{if(e.source!==frame.contentWindow)return;
if(e.data.type==='GAME_READY')ready=true;log.prepend(JSON.stringify(e.data)+'\\n')});
document.addEventListener('visibilitychange',()=>{if(!ready)return;
for(const type of document.hidden?['SHELL_SAVE_REQUEST','SHELL_PAUSE']:['SHELL_RESUME'])
frame.contentWindow.postMessage({protocolVersion:1,type,payload:{}},'*')});
</script>`;

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/shell') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(shell(url.search.replace(/["<>]/g, '')));
  }
  try {
    const file = normalize(join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!file.startsWith(root + sep)) throw new Error('outside');
    const body = await readFile(file);
    res.setHeader('content-type', `${types[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`);
    res.setHeader('cache-control', 'no-store');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
}).listen(8080, '127.0.0.1', () => console.log('http://localhost:8080  http://localhost:8080/shell'));
