// Runs the yard on any computer that has Node, and serves the game from the same address:
//   node server/node.mjs            then open http://localhost:8787/?server
// The tests use this. worker.mjs is the one for the internet. Nothing needs installing, so the
// bit of the WebSocket protocol it takes to send and receive text is written out below.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRoom } from './room.mjs';
import { LIMITS } from '../yard-rules.mjs';

const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };

const pathOf = req => { try { return decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return '/.'; } };      // (nonsense, so there's nothing there)
function files(root, req, res) {
  let path = pathOf(req); if (path.endsWith('/')) path += 'index.html';
  const file = resolve(root, '.' + path);
  let found = null; try { found = file.startsWith(root + sep) && !path.includes('/.') && statSync(file); } catch { /* not there */ }
  if (!found || !found.isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': found.size, 'cache-control': 'no-cache' });
  createReadStream(file).pipe(res);
}

// One player's connection, once the browser has asked for it: text in, text out.
function accept(req, sock, head, { onText, onClose }) {
  const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
  sock.setNoDelay(true);
  let waiting = head, parts = [], over = false;
  function frame(op, body) {
    const n = body.length, top = n < 126 ? Buffer.from([128|op, n]) : n < 65536 ? Buffer.from([128|op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
    if (n >= 65536) { top[0] = 128|op; top[1] = 127; top.writeBigUInt64BE(BigInt(n), 2); }
    if (!sock.destroyed) sock.write(Buffer.concat([top, body]));
  }
  function done() { if (!over) { over = true; onClose(); } }
  function close(code = 1000, why = '') {
    if (over) return;
    const body = Buffer.alloc(2 + Buffer.byteLength(why)); body.writeUInt16BE(code); body.write(why, 2);
    frame(8, body); done(); sock.end();
  }
  function read(data) {
    waiting = waiting.length ? Buffer.concat([waiting, data]) : data;
    while (!over && waiting.length >= 6) {
      const op = waiting[0] & 15, last = waiting[0] & 128; let n = waiting[1] & 127, at = 2;
      if (!(waiting[1] & 128)) return close(1002, 'not masked');
      if (n === 126) { if (waiting.length < 8) return; n = waiting.readUInt16BE(2); at = 4; }
      else if (n === 127) { if (waiting.length < 14) return; n = Number(waiting.readBigUInt64BE(2)); at = 10; }
      if (n > LIMITS.hostMessage*4) return close(1009, 'too big');
      if (waiting.length < at + 4 + n) return;
      const mask = waiting.subarray(at, at + 4), body = Buffer.from(waiting.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      waiting = waiting.subarray(at + 4 + n);
      if (op === 8) return close();
      if (op === 9) { frame(10, body); continue; }
      if (op > 2) continue;
      parts.push(body);
      if (last) { const text = Buffer.concat(parts).toString(); parts = []; onText(text); }
    }
  }
  sock.on('data', read); sock.on('close', done); sock.on('error', done); sock.on('end', () => sock.end());
  if (head.length) { waiting = Buffer.alloc(0); read(head); }
  return { send: text => frame(1, Buffer.from(text)), close, sock };
}

// line({ out, in, cut }) can wrap each connection, which is how the tests make a slow and uneven one, and pull the plug.
// Its closed(done) says when the other end hears about that.
export function serve({ port = 8787, root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, ''), line = pass, room = {} } = {}) {
  const rooms = new Map(), sockets = new Set();
  const http = createServer((req, res) => files(root, req, res));
  http.on('upgrade', (req, sock, head) => {
    const code = /^\/yard\/([A-Z0-9]{4})$/.exec(pathOf(req))?.[1];
    if (!code || !req.headers['sec-websocket-key']) return void sock.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    if (!rooms.has(code)) rooms.set(code, createRoom(room));
    const yard = rooms.get(code); let player;
    const socket = accept(req, sock, head, { onText: text => link.in(text), onClose: () => { sockets.delete(socket); if (link.closed) link.closed(player.closed); else player.closed(); } });
    const link = line({ out: socket.send, in: text => player.message(text), cut: () => sock.destroy() });
    sockets.add(socket);
    player = yard.open({ send: text => link.out(text), close: socket.close });
  });
  const tidy = setInterval(() => { for (const [code, yard] of rooms) { yard.check(); if (yard.empty && !Object.keys(yard.best).length) rooms.delete(code); } }, 5000);
  tidy.unref();
  return new Promise((ready, fail) => http.once('error', fail).listen(port, () => ready({
    port: http.address().port, rooms, sockets,
    close: () => new Promise(done => { clearInterval(tidy); for (const s of sockets) s.sock.destroy(); http.close(done); http.closeAllConnections?.(); }),
  })));
}
const pass = way => way;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { port } = await serve({ port: Number(process.env.PORT) || 8787 });
  console.log(`The yard is open: http://localhost:${port}/?server`);
}
