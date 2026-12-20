// Modo online (2 PCs): cada PC manda no próprio lutador e repassa ações + estado pro outro.
// O lutador do amigo (G.P2.remote) é movido pelas entradas recebidas e corrigido pela posição/vida que ele envia.
(function () {
  const Net = (G.Net = {
    on: false, host: false, peer: false, ws: null, sala: '',
    myReady: null, peerReady: null, rx: null, evq: [], sendT: 0,

    link() { return location.origin + '/?sala=' + this.sala; },
    newId() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; },

    wsUrl(q) { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?' + q; },
    // opt.nome = cria sala que aparece na lista; opt.entrar = só entra se a sala ainda existir
    start(sala, opt) {
      this.close(); this.lobbyClose();
      opt = opt || {};
      this.sala = sala; this.on = true; this.peer = false; this.myReady = this.peerReady = null; this.listed = !!opt.nome; this.coop = !!opt.coop; this.tok = ''; this.reconn = 0;
      let q = 'sala=' + encodeURIComponent(sala);
      if (opt.nome) q += '&nome=' + encodeURIComponent(opt.nome);
      if (opt.entrar) q += '&entrar=1';
      if (opt.coop) q += '&modo=coop'; // sala de campanha em dupla
      this.open(q);
    },
    open(q) {
      const ws = (this.ws = new WebSocket(this.wsUrl(q)));
      ws.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (er) { return; } this.recv(d); };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        // campanha: a conexão caiu no meio → tenta voltar para a mesma sala, no mesmo lugar, por até 30 s
        if (this.on && this.coop && this.tok && (this.peer || this.reconn)) return this.retry();
        const was = this.on; this.close();
        if (was) G.UI.netLost(this.reconn ? 'A conexão caiu e não deu para voltar.' : 'A conexão caiu.');
      };
      ws.onerror = () => {};
    },
    retry() {
      this.ws = null;
      if (!this.reconn) { this.reconn = Date.now(); console.warn('[online] conexão caiu, reconectando…'); if (G.UI.netWait) G.UI.netWait(true, 'Reconectando…'); }
      if (Date.now() - this.reconn > 30000) { this.close(); G.UI.netLost('A conexão caiu e não deu para voltar.'); return; }
      clearTimeout(this.retryT);
      this.retryT = setTimeout(() => {
        if (!this.on || this.ws) return;
        this.open('sala=' + encodeURIComponent(this.sala) + '&papel=' + (this.host ? 'host' : 'guest') + '&tok=' + encodeURIComponent(this.tok));
      }, this.reconn && Date.now() - this.reconn < 500 ? 300 : 1500);
    },
    close() {
      const ws = this.ws; this.ws = null; this.on = false; this.peer = false; this.myReady = this.peerReady = null; this.coop = false; this.tok = ''; this.reconn = 0; clearTimeout(this.retryT);
      if (ws) try { if (ws.readyState === 1) ws.send('{"t":"leave"}'); ws.close(); } catch (e) {} // "leave": saí de propósito (o servidor fecha a sala na hora)
    },
    // ---- lista de salas (tela Online) ----
    lobbyWs: null, lobbyWant: false, lobbyRetry: 0,
    lobbyOpen() {
      this.lobbyWant = true;
      if (this.lobbyWs) return;
      const ws = (this.lobbyWs = new WebSocket(this.wsUrl('lobby=1')));
      ws.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (er) { return; } if (d.t === 'rooms') G.UI.netRooms(d.list || []); };
      ws.onclose = () => {
        if (this.lobbyWs !== ws) return;
        this.lobbyWs = null;
        if (!this.lobbyWant) return;
        G.UI.netRooms(null); // "procurando salas…"
        clearTimeout(this.lobbyRetry); this.lobbyRetry = setTimeout(() => { if (this.lobbyWant) this.lobbyOpen(); }, 2000);
      };
      ws.onerror = () => {};
    },
    lobbyClose() {
      this.lobbyWant = false; clearTimeout(this.lobbyRetry);
      const ws = this.lobbyWs; this.lobbyWs = null;
      if (ws) try { ws.close(); } catch (e) {}
    },
    send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },

    recv(d) {
      const UI = G.UI;
      switch (d.t) {
        case 'role':
          this.tok = d.tok || '';
          if (d.resumed) { // voltei para a sala depois de cair
            this.reconn = 0; console.warn('[online] reconectado');
            if (!d.peer) { if (UI.netWait) UI.netWait(true, 'Esperando seu amigo voltar…'); break; } // os dois tinham caído: espera o 'back'
            if (UI.netWait) UI.netWait(false);
            if (this.host && G.Coop && G.Coop.netResume) G.Coop.netResume();
            break;
          }
          this.host = d.role === 'host'; this.coop = d.modo === 'coop'; UI.coopMode = this.coop; UI.netStatus(this.host ? (this.listed ? 'Sala criada! Ela já aparece na lista de todo mundo. Espere alguém entrar… (ou mande o link abaixo)' : 'Sala criada! Mande o link pro seu amigo e espere ele entrar…') : 'Conectando ao seu amigo…'); break;
        case 'full': this.close(); UI.netLobby('Essa sala já tem 2 jogadores. Escolha outra ou crie uma nova.'); break;
        case 'gone': if (this.reconn) { this.close(); UI.netLost('A conexão caiu e a sala já tinha fechado.'); break; } this.close(); UI.netLobby('Essa sala não existe mais. Escolha outra ou crie uma nova.'); break;
        case 'peer': this.peer = true; UI.netPeer(); break;
        case 'wait': if (UI.netWait) UI.netWait(true, 'Seu amigo caiu. Esperando ele voltar…'); break; // campanha: a sala espera 30 s
        case 'back': if (UI.netWait) UI.netWait(false); if (this.host && G.Coop && G.Coop.netResume) G.Coop.netResume(); break;
        case 'bye': this.close(); UI.netLost('Seu amigo saiu da partida.'); break;
        case 'ready': this.peerReady = { el: d.el, deck: d.deck }; UI.netStatus2(); this.tryStart(); break;
        case 'in': if (d.r === UI.round) this.rx = d; break;
        case 'ev': if (d.r === UI.round) this.evq.push(d); break;
        case 'ko': if (d.r === UI.round) this.remoteKO(d); break;
        case 'tu': if (d.r === UI.round) UI.applyTimeUp(d.hostLost ? G.P2 : G.P1); break;
        default: if (typeof d.t === 'string' && d.t.startsWith('c_') && G.Coop && G.Coop.netRecv) G.Coop.netRecv(d); // campanha online (coop.js)
      }
    },

    sendReady(el, deck) {
      this.myReady = { el, deck: deck.slice() };
      this.send({ t: 'ready', el, deck });
      this.tryStart();
    },
    tryStart() {
      if (!this.myReady || !this.peerReady) return;
      const me = this.myReady, him = this.peerReady;
      this.myReady = this.peerReady = null;
      G.UI.startOnline(me, him);
    },
    roundReset() { this.rx = null; this.evq.length = 0; this.sendT = 0; },

    // ações reais do MEU lutador (chamado pelo combat.js só quando a ação aconteceu)
    act(f, k, d) {
      if (!this.on || G.mode !== 'fight') return;
      if (!f.isP) { if (G.coop && this.host && f.foe && f.nid && f.active) this.send(Object.assign({ t: 'c_fa', i: f.nid, k }, d || {})); return; } // campanha: o host repassa as ações dos inimigos
      this.send(Object.assign({ t: 'ev', r: G.UI.round, k }, d || {}));
      this.sendT = 0; // estado vai junto logo em seguida
    },
    myKO(f, dir) {
      if (!this.on || !f.isP) return;
      this.send({ t: 'ko', r: G.UI.round, dx: dir.x, dz: dir.z });
    },
    remoteKO(d) {
      const e = G.P2;
      if (!e || e.state === 'dead') return;
      e.hp = 0; e.die(G.v3(d.dx || 0, 0, d.dz || 1), {});
    },

    tick(p, e, dt) {
      // envia meu estado ~20x por segundo
      this.sendT -= dt;
      if (this.sendT <= 0) {
        this.sendT = 0.05;
        const i = p.inp, r2 = (v) => Math.round(v * 100) / 100;
        this.send({ t: 'in', r: G.UI.round, mx: r2(i.mx), mz: r2(i.mz), b: i.block ? 1 : 0, so: p.steerOn ? 1 : 0, hc: p.castHold ? 1 : 0, sx: r2(p.steer.x), sz: r2(p.steer.z),
          px: r2(p.pos.x), py: r2(p.pos.y), pz: r2(p.pos.z), vx: r2(p.vel.x), vy: r2(p.vel.y), vz: r2(p.vel.z), y: r2(p.yaw), hp: Math.round(p.hp), chi: Math.round(p.chi), st: p.state, o: G.coop && p.opp && p.opp.nid || 0, f: p._ox ? p._ox.k || '' : undefined });
      }
      // aplica o amigo
      const x = this.rx;
      if (x) {
        const inp = e.inp;
        inp.mx = x.mx; inp.mz = x.mz; inp.block = !!x.b && e.state !== 'move';
        e.steer.set(x.sx, 0, x.sz); e.steerOn = !!x.so; e.castHold = !!x.hc;
        if (G.coop && G.Coop.netRemote) G.Coop.netRemote(e, x); // campanha: alvo e "de pé" do amigo
        if (e.state !== 'dead') {
          // correção suave da posição (pula direto se ficou longe demais)
          const ex = x.px - e.pos.x, ey = x.py - e.pos.y, ez = x.pz - e.pos.z, err = Math.hypot(ex, ez);
          if (err > 2.5) { e.pos.set(x.px, x.py, x.pz); e.vel.set(x.vx, x.vy, x.vz); }
          else if (err > 0.05 || Math.abs(ey) > 0.3) { const k = Math.min(1, dt * 8); e.pos.x += ex * k; e.pos.z += ez * k; if (Math.abs(ey) > 0.3) e.pos.y += ey * k; }
          e.hp = Math.min(e.maxHp, Math.max(1, x.hp));
          e.chi = x.chi;
          if (x.st === 'block' && e.state === 'free') { e.state = 'block'; e.blockT = 0.3; }
        }
      }
      if (G.fightLive) while (this.evq.length) { const ev = this.evq.shift(); e.netAct(ev.k, ev); }
      if (G.fightLive && x && x.f != null && G.OmniReg) G.OmniReg.netForm(e, x.f);
    },
  });
})();
