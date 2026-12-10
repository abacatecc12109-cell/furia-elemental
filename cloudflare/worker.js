// Fúria Elemental na Cloudflare: o jogo (index.html + js/) vai como arquivos estáticos
// e o modo online (/ws) roda num Durable Object que faz o mesmo papel do server.js:
// guarda as salas e repassa as mensagens entre os 2 jogadores de cada sala.
// O server.js continua valendo para jogar no PC (e para a ponte do controle do Windows).

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('esperava WebSocket', { status: 426 });
      // uma instância só para tudo: assim a lista de salas enxerga todas as salas
      const stub = env.SALAS.get(env.SALAS.idFromName('global'));
      return stub.fetch(request);
    }
    return new Response('nada aqui', { status: 404 });
  },
};

function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }
function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); }
function send(ws, str) { try { ws.send(str); } catch (e) {} }

export class Salas {
  constructor(state, env) {
    this.state = state;
    // Cada sala: { slot: [host, convidado], tok, holdT, name, t, modo } — igual ao server.js
    this.rooms = new Map();
    this.lobby = new Set();
    this.listTimer = null;
  }

  roomList() {
    const list = [];
    for (const [id, r] of this.rooms) { const n = r.holdT ? 2 : r.slot.filter(Boolean).length; if (r.name && n) list.push({ id, name: r.name, n, t: r.t, c: r.modo === 'coop' ? 1 : 0 }); }
    list.sort((a, b) => b.t - a.t);
    return list.slice(0, 50).map(({ id, name, n, c }) => ({ id, name, n, c }));
  }
  broadcastRooms() {
    if (this.listTimer) return;
    this.listTimer = setTimeout(() => {
      this.listTimer = null;
      const msg = JSON.stringify({ t: 'rooms', list: this.roomList() });
      for (const s of this.lobby) send(s, msg);
    }, 50);
  }

  async fetch(request) {
    const u = new URL(request.url);
    const isLobby = u.searchParams.has('lobby');
    const id = (u.searchParams.get('sala') || '').replace(/[^\w-]/g, '').slice(0, 16);
    // ?pad=1 (ponte do controle) só existe no PC, nunca pela internet
    if (!id && !isLobby) return new Response('nada aqui', { status: 400 });

    const pair = new WebSocketPair();
    const client = pair[0], sock = pair[1];
    sock.accept();

    if (isLobby) {
      this.lobby.add(sock);
      send(sock, JSON.stringify({ t: 'rooms', list: this.roomList() }));
      const bye = () => this.lobby.delete(sock);
      sock.addEventListener('close', bye); sock.addEventListener('error', bye);
      return new Response(null, { status: 101, webSocket: client });
    }

    this.joinRoom(sock, id, u);
    return new Response(null, { status: 101, webSocket: client });
  }

  joinRoom(sock, id, u) {
    const rooms = this.rooms;
    let room = rooms.get(id);
    const tag = () => `[sala ${id}${room && room.name ? ' "' + room.name + '"' : ''}]`;
    const refuse = (t) => { send(sock, JSON.stringify({ t })); try { sock.close(1000, t); } catch (e) {} };
    const papel = u.searchParams.get('papel'), tok = u.searchParams.get('tok') || '';
    let idx, resumed = false;
    if (papel === 'host' || papel === 'guest') { // voltando depois de cair: só no mesmo lugar e com a senha certa
      idx = papel === 'host' ? 0 : 1;
      if (!room || !room.tok[idx] || room.tok[idx] !== tok) { console.log(`[sala ${id}] ${papel} tentou voltar, mas a sala/lugar não existe mais`); return refuse('gone'); }
      resumed = true;
      const old = room.slot[idx];
      if (old) { room.slot[idx] = null; old._why = 'trocado pela reconexão'; try { old.close(1000, 'trocado'); } catch (e) {} }
    } else {
      if (u.searchParams.has('entrar') && (!room || !room.slot.some(Boolean))) return refuse('gone');
      if (!room) { room = { slot: [null, null], tok: ['', ''], holdT: null, name: cleanName(u.searchParams.get('nome')), t: Date.now(), modo: u.searchParams.get('modo') === 'coop' ? 'coop' : '' }; rooms.set(id, room); }
      if (room.holdT || (room.slot[0] && room.slot[1])) return refuse('full');
      idx = room.slot[0] ? 1 : 0;
      room.tok[idx] = randHex(8);
    }
    const role = idx ? 'guest' : 'host';
    room.slot[idx] = sock;
    send(sock, JSON.stringify({ t: 'role', role, modo: room.modo, tok: room.tok[idx], resumed: resumed ? 1 : 0, peer: room.slot[1 - idx] ? 1 : 0 }));
    const other = () => room.slot[1 - idx];
    if (resumed) {
      if (other()) { clearTimeout(room.holdT); room.holdT = null; send(other(), JSON.stringify({ t: 'back' })); }
      console.log(`${tag()} ${role} voltou depois de cair`);
    } else {
      if (other()) for (const s of room.slot) send(s, JSON.stringify({ t: 'peer' }));
      console.log(`${tag()} ${role} entrou (${room.slot.filter(Boolean).length}/2)`);
    }
    this.broadcastRooms();

    const closeRoom = (why) => {
      clearTimeout(room.holdT); room.holdT = null;
      if (rooms.get(id) === room) rooms.delete(id);
      const left = room.slot.filter(Boolean); room.slot = [null, null];
      for (const s of left) { send(s, JSON.stringify({ t: 'bye' })); s._why = 'sala fechada'; try { s.close(1000, 'sala fechada'); } catch (e) {} }
      console.log(`${tag()} sala fechada: ${why}`);
      this.broadcastRooms();
    };

    sock.addEventListener('message', (e) => {
      const msg = typeof e.data === 'string' ? e.data : '';
      if (!msg) return;
      if (msg === '{"t":"leave"}') { sock._left = true; return; } // saiu de propósito: fecha a sala na hora
      const o = other(); if (o) send(o, msg);
    });
    let done = false;
    const onClose = (why) => {
      if (done) return; done = true;
      if (room.slot[idx] !== sock) return; // já foi trocado/fechado
      room.slot[idx] = null;
      console.log(`${tag()} ${role} caiu: ${sock._left ? 'saiu de propósito' : sock._why || why}`);
      const o = other();
      // campanha: espera 30 s quem caiu voltar; 1x1 ou saída de propósito: a partida acaba
      if (room.modo === 'coop' && !sock._left && rooms.get(id) === room) {
        if (o) send(o, JSON.stringify({ t: 'wait' }));
        if (!room.holdT) room.holdT = setTimeout(() => closeRoom('ninguém voltou em 30 s'), 30000);
        this.broadcastRooms();
        return;
      }
      closeRoom(sock._left ? role + ' saiu' : role + ' caiu');
    };
    sock.addEventListener('close', (e) => onClose('o navegador fechou (código ' + e.code + ')'));
    sock.addEventListener('error', () => onClose('erro na conexão'));
  }
}
