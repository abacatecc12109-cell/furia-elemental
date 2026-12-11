// Servidor do modo online: entrega o jogo e repassa as mensagens entre os 2 jogadores de cada sala.
// Uso: node server.js   (porta 8787, ou PORT=xxxx)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = +process.env.PORT || 8787;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };

// ---------- arquivos ----------
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const ok = p === '/index.html' || /^\/js\/[\w-]+\.js$/.test(p);
  const file = path.join(ROOT, p);
  if (!ok || !file.startsWith(ROOT)) { res.writeHead(404); return res.end('nada aqui'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nada aqui'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- WebSocket mínimo (só texto) ----------
function wsSend(sock, str) {
  if (sock.destroyed) return;
  const data = Buffer.from(str);
  let head;
  if (data.length < 126) head = Buffer.from([0x81, data.length]);
  else if (data.length < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(data.length, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(data.length), 2); }
  sock.write(Buffer.concat([head, data]));
}
function wsAttach(sock, onMsg, onClose) {
  let buf = Buffer.alloc(0), closed = false;
  // why = motivo da queda (vai para o log): frame de close do navegador, erro, socket fechado ou corte por silêncio
  const close = (why) => { if (closed) return; closed = true; try { sock.end(); } catch (e) {} onClose(sock._why || why || 'socket fechado'); };
  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) return close('mensagem grande demais');
      const mOff = off; if (masked) off += 4;
      if (buf.length < off + len) return;
      const payload = Buffer.from(buf.subarray(off, off + len));
      if (masked) for (let i = 0; i < len; i++) payload[i] ^= buf[mOff + (i & 3)];
      buf = buf.subarray(off + len);
      if (op === 0x8) return close('o navegador fechou (código ' + (payload.length >= 2 ? payload.readUInt16BE(0) : '-') + ')');
      if (op === 0x9) { const h = Buffer.from([0x8a, payload.length]); sock.write(Buffer.concat([h, payload])); continue; }
      if (op === 0x1) onMsg(payload.toString());
    }
  });
  sock.on('close', () => close('socket fechado (rede/túnel)')); sock.on('error', (e) => close('erro: ' + (e && e.code || e)));
}

// ---------- salas ----------
// Cada sala: { slot: [host, convidado] (null = vazio), tok: senhas para voltar ao mesmo lugar, name: '' (sem nome = sala só por link, não aparece na lista), t: hora de criação,
//   modo: 'coop' = campanha (se alguém cair, a sala espera 30 s ele voltar: holdT) }
const rooms = new Map();
const lobby = new Set(); // quem está na tela Online olhando a lista de salas
const alive = new Map(); // socket -> última vez que mandou algo (para derrubar conexões mortas)

function roomList() {
  const list = [];
  for (const [id, r] of rooms) { const n = r.holdT ? 2 : r.slot.filter(Boolean).length; if (r.name && n) list.push({ id, name: r.name, n, t: r.t, c: r.modo === 'coop' ? 1 : 0 }); }
  list.sort((a, b) => b.t - a.t);
  return list.slice(0, 50).map(({ id, name, n, c }) => ({ id, name, n, c }));
}
let listTimer = null;
function broadcastRooms() { // junta várias mudanças seguidas num aviso só
  if (listTimer) return;
  listTimer = setTimeout(() => {
    listTimer = null;
    const msg = JSON.stringify({ t: 'rooms', list: roomList() });
    for (const s of lobby) wsSend(s, msg);
  }, 50);
}
function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }

server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x');
  const key = req.headers['sec-websocket-key'];
  const isLobby = u.searchParams.has('lobby');
  const isPad = u.searchParams.has('pad');
  const id = (u.searchParams.get('sala') || '').replace(/[^\w-]/g, '').slice(0, 16);
  if (u.pathname !== '/ws' || !key || (!id && !isLobby && !isPad) || (isPad && !isLocalReq(req))) return sock.destroy();
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);
  alive.set(sock, Date.now());
  sock.on('data', () => alive.set(sock, Date.now()));

  // --- controle lido pelo Windows (só para o jogo aberto neste PC) ---
  if (isPad) {
    padSubs.add(sock);
    wsSend(sock, padLast);
    wsAttach(sock, () => {}, () => { padSubs.delete(sock); alive.delete(sock); });
    return;
  }

  // --- quem só está olhando a lista ---
  if (isLobby) {
    lobby.add(sock);
    wsSend(sock, JSON.stringify({ t: 'rooms', list: roomList() }));
    wsAttach(sock, () => {}, () => { lobby.delete(sock); alive.delete(sock); });
    return;
  }

  // --- criar ou entrar numa sala (ou voltar para ela depois de uma queda) ---
  let room = rooms.get(id);
  const tag = () => `[sala ${id}${room && room.name ? ' "' + room.name + '"' : ''}]`;
  const refuse = (t) => { wsSend(sock, JSON.stringify({ t })); alive.delete(sock); sock.end(); };
  const papel = u.searchParams.get('papel'), tok = u.searchParams.get('tok') || '';
  let idx, resumed = false;
  if (papel === 'host' || papel === 'guest') { // voltando depois de cair: só no mesmo lugar e com a senha certa
    idx = papel === 'host' ? 0 : 1;
    if (!room || !room.tok[idx] || room.tok[idx] !== tok) { console.log(`[sala ${id}] ${papel} tentou voltar, mas a sala/lugar não existe mais`); return refuse('gone'); }
    resumed = true;
    const old = room.slot[idx]; // o servidor ainda não tinha percebido a queda: troca o socket velho pelo novo
    if (old) { room.slot[idx] = null; old._why = 'trocado pela reconexão'; alive.delete(old); try { old.destroy(); } catch (e) {} }
  } else {
    if (u.searchParams.has('entrar') && (!room || !room.slot.some(Boolean))) return refuse('gone');
    if (!room) { room = { slot: [null, null], tok: ['', ''], holdT: null, name: cleanName(u.searchParams.get('nome')), t: Date.now(), modo: u.searchParams.get('modo') === 'coop' ? 'coop' : '' }; rooms.set(id, room); }
    if (room.holdT || (room.slot[0] && room.slot[1])) return refuse('full');
    idx = room.slot[0] ? 1 : 0;
    room.tok[idx] = crypto.randomBytes(8).toString('hex');
  }
  const role = idx ? 'guest' : 'host';
  room.slot[idx] = sock;
  wsSend(sock, JSON.stringify({ t: 'role', role, modo: room.modo, tok: room.tok[idx], resumed: resumed ? 1 : 0, peer: room.slot[1 - idx] ? 1 : 0 })); // modo 'coop' = sala de campanha em dupla
  const other = () => room.slot[1 - idx];
  if (resumed) {
    if (other()) { clearTimeout(room.holdT); room.holdT = null; wsSend(other(), JSON.stringify({ t: 'back' })); } // se os dois tinham caído, continua esperando o outro
    console.log(`${tag()} ${role} voltou depois de cair`);
  } else {
    if (other()) for (const s of room.slot) wsSend(s, JSON.stringify({ t: 'peer' }));
    console.log(`${tag()} ${role} entrou (${room.slot.filter(Boolean).length}/2)`);
  }
  broadcastRooms();
  const closeRoom = (why) => {
    clearTimeout(room.holdT); room.holdT = null;
    if (rooms.get(id) === room) rooms.delete(id);
    const left = room.slot.filter(Boolean); room.slot = [null, null];
    for (const s of left) { wsSend(s, JSON.stringify({ t: 'bye' })); s._why = 'sala fechada'; try { s.end(); } catch (e) {} }
    console.log(`${tag()} sala fechada: ${why}`);
    broadcastRooms();
  };
  wsAttach(sock, (msg) => {
    if (msg === '{"t":"leave"}') { sock._left = true; return; } // saiu de propósito (menu/voltar): fecha a sala na hora
    const o = other(); if (o) wsSend(o, msg);
  }, (why) => {
    alive.delete(sock);
    if (room.slot[idx] !== sock) return; // já foi trocado/fechado
    room.slot[idx] = null;
    console.log(`${tag()} ${role} caiu: ${sock._left ? 'saiu de propósito' : why}`);
    const o = other();
    // campanha: espera 30 s quem caiu voltar (o outro vê "Reconectando…"), mesmo se os dois caírem juntos; 1x1 ou saída de propósito: a partida acaba
    if (room.modo === 'coop' && !sock._left && rooms.get(id) === room) {
      if (o) wsSend(o, JSON.stringify({ t: 'wait' }));
      if (!room.holdT) room.holdT = setTimeout(() => closeRoom('ninguém voltou em 30 s'), 30000);
      broadcastRooms();
      return;
    }
    closeRoom(sock._left ? role + ' saiu' : role + ' caiu');
  });
});

// Conexões mortas (PC desligou, internet caiu) às vezes não avisam: manda um "ping" a cada 15 s
// e derruba quem ficou 45 s sem responder nada. Assim salas abandonadas somem da lista.
setInterval(() => {
  const now = Date.now();
  for (const [s, t] of alive) {
    if (now - t > 45000) { alive.delete(s); s._why = 'ficou 45 s sem responder'; s.destroy(); continue; }
    if (!s.destroyed) s.write(Buffer.from([0x89, 0x00]));
  }
}, 15000);

// ---------- ponte do controle (Windows) ----------
// Alguns navegadores não recebem os botões de certos controles, mas o Windows recebe.
// tools/ponte-controle.exe lê o controle pelo Windows e escreve o estado; aqui repassamos para o jogo aberto neste PC.
const padSubs = new Set();
const PAD_OFF = JSON.stringify({ t: 'pad', on: 0 });
let padLast = PAD_OFF;
function padBroadcast(line) { padLast = line; for (const s of padSubs) wsSend(s, line); }
// só quem abriu o jogo neste PC (quem vem pelo link público passa pela Cloudflare e não recebe o controle daqui)
function isLocalReq(req) {
  return !req.headers['cf-connecting-ip'] && !req.headers['cf-ray'] && !req.headers['x-forwarded-for'] && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host || '');
}
let padChild = null;
function startPadBridge() {
  const exe = path.join(ROOT, 'tools', 'ponte-controle.exe');
  if (process.platform !== 'win32' || !fs.existsSync(exe)) return;
  let child;
  try { child = padChild = require('child_process').spawn(exe, [], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); }
  catch (e) { setTimeout(startPadBridge, 10000); return; }
  let buf = '', done = false;
  const again = (ms) => { if (done) return; done = true; padBroadcast(PAD_OFF); setTimeout(startPadBridge, ms); };
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('{"t":"pad"')) padBroadcast(line);
    }
    if (buf.length > 4096) buf = '';
  });
  child.on('error', () => again(10000));
  child.on('exit', () => again(3000));
}
startPadBridge();

// tools/vigia.js pede para sair quando chega versão nova do server.js: fecha a ponte do controle junto
process.on('message', (m) => {
  if (m !== 'sair') return;
  try { if (padChild) padChild.kill(); } catch (e) {}
  process.exit(0);
});

server.listen(PORT, () => console.log(`Fúria Elemental online em http://localhost:${PORT}`));
