// Telas: menu, escolha, deck / Livro de Dobras, HUD, rounds, pausa
(function () {
  const T = THREE, FX = G.FX;
  const $ = (s) => document.querySelector(s);
  const TYPES = { atk: 'Ataque', def: 'Defesa', mob: 'Mobilidade', ctl: 'Controle', sup: 'Suprema' };
  const ELN = G.ELN;
  const REC = { earth: ['e01', 'e04', 'e06', 'e05', 'e10', 'e09', 'e26', 'e29'], air: ['a01', 'a03', 'a06', 'a08', 'a11', 'a15', 'a21', 'a46'],
    fire: ['f01', 'f07', 'f06', 'f17', 'f22', 'f21', 'f09', 'f46'], water: ['w01', 'w02', 'w06', 'w09', 'w15', 'w12', 'w20', 'w46'],
    smoke: ['s01', 's06', 's09', 's03', 's10', 's04', 's05', 's46'],
    star: ['p01', 'p02', 'p04', 'p18', 'p30', 'p27', 'p38', 'p43'],
    web: ['t01', 't03', 't04', 't18', 't19', 't31', 't41', 't50'],
    lapse: ['k01', 'k02', 'k06', 'k18', 'k09', 'k27', 'k37', 'k43'],
    heaven: ['h01', 'h03', 'h05', 'h09', 'h25', 'h27', 'h33', 'h46'],
    umbra: ['u51', 'u53', 'u60', 'u66', 'u69', 'u64', 'u65', 'u52'],
    weather: ['c01', 'c03', 'c11', 'c08', 'c26', 'c25', 'c41', 'c45'],
    causa: ['x01', 'x02', 'x09', 'x11', 'x25', 'x26', 'x33', 'x45'],
    volt: ['v01', 'v02', 'v11', 'v21', 'v24', 'v32', 'v39', 'v45'],
    omni: ['oxd1', 'oxd2', 'oxd3', 'oxd4', 'oxd5', 'oxd6', 'oxd7', 'oxd8'],
    rubber: ['r01', 'r51', 'r52', 'r58', 'r54', 'r07', 'r57', 'r46'], arqueiro: ['ar01', 'ar71', 'ar64', 'ar24', 'ar79', 'ar06', 'ar63', 'ar92'],
    papel: ['pa01', 'pa02', 'pa03', 'pa04', 'pa05', 'pa30', 'pa06', 'pa47'],
    portoes: ['pg07', 'pg10', 'pg23', 'pg13', 'pg17', 'pg01', 'pg28', 'pg44'] };
  const other = (el) => G.pick(G.ELS.filter((x) => x !== el));

  const UI = (G.UI = {
    pEl: 'earth', eEl: 'air', oppSel: 'rand', filter: 'all', bookEl: 'earth', bookMode: false, deck: [], previewId: null,
    wins: [0, 0], round: 1, timer: 120,

    init() {
      this.show('menu');
      G.P1.reset(G.v3(0, 0, -3), 0); G.P2.reset(G.v3(0, 0, 3), Math.PI);
      G.Cam.mode = 'orbit';
      $('#btnPlay').onclick = () => { G.SFX.play('ui'); this.local2 = false; this.show('select'); };
      $('#btnLocal2').onclick = () => { G.SFX.play('ui'); this.local2 = true; this.p2Picked = false; this.p2Step = false; this.show('select'); };
      document.querySelector('.dkTop').addEventListener('wheel', (e) => { e.currentTarget.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); }, { passive: false }); // a roda do mouse desliza as abas
      $('#btnBook').onclick = () => { G.SFX.play('ui'); this.openDeck(true); };
      // lista de golpes: botões de subir/descer (segurar continua andando) e barrinha clicável
      {
        const box = $('#cards'), up = $('#cardUp'), dn = $('#cardDn'), pos = $('#cardPos'), thumb = pos.firstElementChild;
        let rep = null;
        const step = (d) => box.scrollBy({ top: d * Math.max(80, box.clientHeight * 0.75), behavior: 'smooth' });
        const stop = () => { if (rep) { clearInterval(rep); rep = null; } };
        for (const [b, d] of [[up, -1], [dn, 1]]) {
          b.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); step(d); G.SFX.play('ui'); rep = setInterval(() => step(d), 380); });
          for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
        }
        pos.addEventListener('pointerdown', (e) => { const r = pos.getBoundingClientRect(); box.scrollTo({ top: ((e.clientY - r.top) / r.height) * box.scrollHeight - box.clientHeight / 2, behavior: 'smooth' }); });
        this.cardNav = () => {
          const max = box.scrollHeight - box.clientHeight, show = max > 4;
          $('#cardNav').style.visibility = show ? '' : 'hidden';
          up.disabled = box.scrollTop <= 1; dn.disabled = box.scrollTop >= max - 1;
          const h = box.clientHeight / Math.max(1, box.scrollHeight);
          thumb.style.height = h * 100 + '%'; thumb.style.top = (max > 0 ? (box.scrollTop / max) * (1 - h) : 0) * 100 + '%';
        };
        box.addEventListener('scroll', this.cardNav);
        addEventListener('resize', this.cardNav);
      }
      $('#btnHelp').onclick = () => { G.SFX.play('ui'); this.show('help'); };
      $('#helpBack').onclick = () => this.show('menu');
      document.querySelectorAll('.diff').forEach((b) => (b.onclick = () => { G.AI.diff = +b.dataset.d; document.querySelectorAll('.diff').forEach((x) => x.classList.toggle('on', x === b)); G.SFX.play('ui'); }));
      document.querySelectorAll('.opp').forEach((b) => (b.onclick = () => { this.oppSel = b.dataset.o; document.querySelectorAll('.opp').forEach((x) => x.classList.toggle('on', x === b)); G.SFX.play('ui'); }));
      document.querySelectorAll('.elcard').forEach((b) => (b.onclick = () => { if (this.p2Step) return this.pickP2(b.dataset.el); this.pEl = b.dataset.el; G.SFX.play('ui'); this.openDeck(false); }));
      $('#selBack').onclick = () => this.show('menu');
      document.querySelectorAll('.ftab').forEach((b) => (b.onclick = () => { this.filter = b.dataset.f; this.renderCards(); }));
      document.querySelectorAll('.btab').forEach((b) => (b.onclick = () => { this.bookEl = b.dataset.el; $('#cards').scrollTop = 0; document.querySelectorAll('.btab').forEach((x) => x.classList.toggle('on', x === b)); this.rebuild(this.bookEl, other(this.bookEl), true); this.renderCards(); this.preview((G.MOVELIST[this.bookEl].find((m) => !m.hide) || G.MOVELIST[this.bookEl][0]).id, true); }));
      $('#dkRandom').onclick = () => { this.deck = G.AI.deckFor(this.pEl); this.renderCards(); };
      $('#dkRec').onclick = () => { this.deck = REC[this.pEl].slice(); this.renderCards(); };
      $('#dkClear').onclick = () => { this.deck = []; this.renderCards(); };
      $('#dkBack').onclick = () => { if (this.p2Building) { this.pEl = this.p1Saved.el; this.deck = this.p1Saved.deck; this.p2Building = false; this.p2Step = true; this.show('select'); return; } this.toMenu(); };
      $('#dkFight').onclick = () => { if (this.deck.length === 8) this.startMatch(); };
      // método de controle: teclado e mouse ou manete (fica salvo); ver js/pad-menu.js
      this.ctlView = localStorage.getItem('fe3d_ctl') === 'pad' ? 'pad' : 'kb';
      $('#padTipo').onclick = () => this.padTipo();
      $('#dkCtl').onclick = $('#ctlMode').onclick = () => this.setCtl(this.ctlView === 'pad' ? 'kb' : 'pad');
      this.ctlRefresh();
      $('#pResume').onclick = () => this.pause(false);
      $('#pQuit').onclick = () => { this.pause(false); this.toMenu(); };
      $('#eAgain').onclick = () => this.startMatch();
      $('#eDeck').onclick = () => this.openDeck(false);
      $('#eMenu').onclick = () => this.toMenu();
      G.onKO = (f) => this.onKO(f);
      this.buildSlots();
      // ---- online ----
      $('#btnOnline').onclick = () => {
        G.SFX.play('ui'); this.local2 = false;
        if (location.protocol === 'file:') { this.netScreen('O online precisa do servidor: abra o jogo pelo arquivo "iniciar-online.bat".'); return; }
        this.netLobby();
      };
      $('#netCreate').onclick = () => {
        G.SFX.play('ui');
        const nome = $('#netName').value.trim() || 'Sala de ' + (['Terra', 'Ar', 'Fogo', 'Água', 'Fumaça', 'Estrela', 'Teia'][Math.floor(Math.random() * 7)]) + ' ' + Math.floor(Math.random() * 90 + 10);
        G.Net.start(G.Net.newId(), { nome }); this.netScreen('Criando a sala "' + nome + '"…', true);
      };
      $('#netName').onkeydown = (e) => { if (e.key === 'Enter') $('#netCreate').click(); };
      $('#netPrivate').onclick = () => { G.SFX.play('ui'); G.Net.start(G.Net.newId()); this.netScreen('Criando a sala…', true); };
      $('#netCopy').onclick = () => { const i = $('#netLink'); i.select(); try { navigator.clipboard.writeText(i.value).then(() => ($('#netCopy').textContent = 'Copiado!'), () => document.execCommand('copy')); } catch (e) { document.execCommand('copy'); } };
      $('#netBack').onclick = () => { if (G.Net.on) { G.Net.close(); this.netLobby(); } else this.toMenu(); };
      $('#selBack').onclick = () => { if (G.Net.on) G.Net.close(); if (this.p2Step) { this.p2Step = false; this.openDeck(false); return; } this.show('menu'); };
      const sala = new URLSearchParams(location.search).get('sala');
      if (sala && location.protocol !== 'file:') { G.Net.start(sala); this.netScreen('Conectando…', true); }
    },
    // tela Online com a lista de salas
    netLobby(msg) {
      $('#netMsg').textContent = msg || 'Crie uma sala ou entre numa da lista.';
      $('#netLinkBox').classList.add('hidden');
      $('#netLobby').classList.remove('hidden');
      $('#netBack').textContent = 'Sair do online';
      this.show('online');
      G.Net.lobbyOpen();
      if (!G.Net.lobbyWs || G.Net.lobbyWs.readyState !== 1) this.netRooms(null);
    },
    netRooms(list) {
      const box = $('#netRooms');
      box.textContent = '';
      const note = (t) => { const d = document.createElement('div'); d.style.cssText = 'opacity:.7;font-size:15px;padding:10px'; d.textContent = t; box.appendChild(d); };
      if (!list) return note('Procurando salas…');
      if (!list.length) return note('Nenhuma sala aberta agora. Crie uma!');
      for (const r of list) {
        const b = document.createElement('button');
        b.className = 'netRoom';
        const full = r.n >= 2;
        b.disabled = full;
        b.textContent = (r.c ? 'Campanha · ' : '') + r.name;
        const s = document.createElement('span'); s.textContent = full ? (r.c ? 'cheia · jogando' : 'cheia · lutando') : '1/2 · entrar'; b.appendChild(s);
        if (!full) b.onclick = () => { G.SFX.play('ui'); G.Net.start(r.id, { entrar: true }); this.netScreen('Entrando na sala "' + r.name + '"…', false); };
        box.appendChild(b);
      }
    },
    netScreen(msg, link) {
      $('#netLobby').classList.add('hidden');
      $('#netBack').textContent = 'Voltar para a lista de salas';
      $('#netMsg').textContent = msg;
      $('#netLinkBox').classList.toggle('hidden', !link);
      if (link) { $('#netLink').value = G.Net.link(); $('#netCopy').textContent = 'Copiar link'; }
      this.show('online');
    },
    netStatus(msg) { $('#netMsg').textContent = msg; },
    netPeer() {
      G.SFX.play('ui');
      this.msg(G.Net.host ? 'Seu amigo entrou!' : 'Conectado!', 2);
      this.show('select');
    },
    netStatus2() { if (G.Net.myReady) return; if (G.mode !== 'fight') this.msg('Seu amigo já está pronto!', 2); },
    netLost(why) {
      const inGame = G.mode === 'fight' || G.mode === 'preview' || !$('#end').classList.contains('hidden') || !$('#select').classList.contains('hidden') || !$('#online').classList.contains('hidden');
      if (!inGame) return;
      this.toMenu();
      this.netLobby(why + ' Escolha outra sala ou crie uma nova.');
    },
    startOnline(me, him) {
      G.SFX.unlock();
      this.pEl = me.el; this.eEl = him.el;
      this.rebuild(this.pEl, this.eEl, false);
      G.P2.remote = true;
      $('#pl1').className = 'pl ' + this.pEl; $('#pl2').className = 'pl r ' + this.eEl;
      G.P1.deck = me.deck.slice();
      G.P2.deck = him.deck.filter((id) => G.MOVES[id]).slice(0, 8);
      for (const f of [G.P1, G.P2]) if (f.el === 'omni' && G.OmniReg) f.deck = G.OmniReg.DIAL_IDS.slice();
      G.P1.name = 'Você (' + ELN[this.pEl] + ')';
      G.P2.name = 'Amigo (' + ELN[this.eEl] + ')';
      $('#n1').textContent = G.P1.name; $('#n2').textContent = G.P2.name;
      this.wins = [0, 0]; this.round = 1;
      this.buildSlots();
      G.mode = 'fight'; G.Cam.mode = 'fight';
      this.show('hud');
      this.startRound();
    },
    applyTimeUp(loser) {
      if (G.mode !== 'fight' || (!G.fightLive && loser.state === 'dead')) return; // o K.O. já foi contado
      G.fightLive = false;
      this.msg('TEMPO!', 1.2);
      if (loser.state !== 'dead') { loser.hp = 0; loser.die(G.v3(0, 0, 1), {}); }
      G.fightLive = true; this.onKO(loser);
    },
    show(id) {
      if (id !== 'online' && G.Net.lobbyClose) G.Net.lobbyClose(); // a lista só fica ligada na tela Online
      if (this.ctlRefresh && $('#dkCtl')) this.ctlRefresh();
      if (id === 'select') {
        const p2 = !!(this.local2 && this.p2Step);
        $('#select').classList.toggle('p2step', p2); $('#select').classList.toggle('p1step', !!this.local2 && !p2);
        $('#selTitle').textContent = p2 ? 'Jogador 2: escolha seu elemento' : this.local2 ? 'Jogador 1: escolha seu elemento' : 'Escolha seu elemento';
        document.querySelectorAll('#select .elcard').forEach((c) => c.classList.remove('padfocus'));
        $('#localSel').classList.toggle('hidden', !this.local2 || G.Net.on); $('#oppLbl').textContent = this.local2 ? 'Jogador 2 (controle):' : 'Oponente:'; $('#netSel').classList.toggle('hidden', !G.Net.on); document.querySelector('#select .opps').classList.toggle('hidden', G.Net.on); }
      for (const s of ['menu', 'select', 'deck', 'help', 'hud', 'pause', 'end', 'online', 'p2deck']) $('#' + s).classList.toggle('hidden', s !== id && !(id === 'pause' && s === 'hud'));
    },
    key(k) {
      if (k === 'escape') { if (G.mode === 'fight') this.pause(!G.paused); else if (G.mode === 'preview') this.toMenu(); }
    },
    pause(on) { G.paused = on && !G.Net.on; this.show(on ? 'pause' : 'hud'); }, // online não dá pra parar o tempo
    toMenu() {
      if (G.Net.on) G.Net.close();
      this.local2 = false; this.p2Picked = false; this.p2Step = false; this.p2Open = false; this.p2Building = false;
      G.mode = 'menu'; G.fightLive = false; G.paused = false;
      G.W.clear(); FX.clear();
      G.Cam.mode = 'orbit'; G.Cam.orbitC = G.P1.pos.clone().lerp(G.P2.pos, 0.5);
      G.P1.reset(G.v3(0, 0, -3), 0); G.P2.reset(G.v3(0, 0, 3), Math.PI);
      this.show('menu');
    },

    rebuild(pEl, eEl, dummy) {
      for (const f of [G.P1, G.P2]) if (f) { if (G.starRemove) G.starRemove(f); G.scene.remove(f.rig.root); G.scene.remove(f.rig.fxGroup); G.scene.remove(f.shadow); for (const k in f.buffs) { try { f.buffs[k].end && f.buffs[k].end(f, f.buffs[k]); } catch (e) {} } f.buffs = {}; }
      G.W.clear(); FX.clear(); G.W.fighters = [];
      G.P1 = new G.Fighter(G.W, pEl, { player: true });
      G.P2 = new G.Fighter(G.W, eEl, { look: pEl === eEl ? eEl + '2' : eEl });
      G.P1.opp = G.P2; G.P2.opp = G.P1;
      G.P2.dummy = !!dummy;
      if (!dummy && G.smokePrewarm) { G.smokePrewarm(G.P1); G.smokePrewarm(G.P2); }
      if (G.starPrewarm) { G.starPrewarm(G.P1); G.starPrewarm(G.P2); }
      if (G.lapsePrewarm) { G.lapsePrewarm(G.P1); G.lapsePrewarm(G.P2); }
      if (G.heavenPrewarm) { G.heavenPrewarm(G.P1); G.heavenPrewarm(G.P2); }
      if (G.umbraPrewarm) { G.umbraPrewarm(G.P1); G.umbraPrewarm(G.P2); }
      if (G.weatherPrewarm) { G.weatherPrewarm(G.P1); G.weatherPrewarm(G.P2); }
      if (G.causaPrewarm) { G.causaPrewarm(G.P1); G.causaPrewarm(G.P2); }
      if (G.omniPrewarm) { G.omniPrewarm(G.P1); G.omniPrewarm(G.P2); }
      G.P1.reset(G.v3(0, 0, -3.5), 0); G.P2.reset(G.v3(0, 0, 3.5), Math.PI);
    },

    // ---------- deck / livro ----------
    // decks salvos por personagem (3 vagas, guardam os 8 poderes na ordem)
    savedDecks(el) { let a; try { a = JSON.parse(localStorage.getItem('fe3d_saved_' + el)); } catch (e) {} return Array.isArray(a) ? a : [null, null, null]; },
    renderSaves(el) {
      const box = $('#dkSaves'); if (!box) return;
      const sv = this.savedDecks(el), cur = JSON.stringify(this.deck);
      box.innerHTML = '<span class="svl">Salvos</span>';
      for (let i = 0; i < 3; i++) {
        const d = Array.isArray(sv[i]) ? sv[i].filter((id) => G.MOVES[id]) : null, has = d && d.length;
        const b = document.createElement('button');
        b.className = 'btn small ghost sv' + (has ? '' : ' empty') + (has && JSON.stringify(d) === cur ? ' on' : '');
        b.textContent = '★' + (i + 1);
        b.title = has ? d.map((id, k) => (k + 1) + '. ' + G.MOVES[id].n).join(', ') : 'Vazio: monte 8 dobras e clique no 💾 para salvar aqui';
        b.onclick = () => { G.SFX.play('ui'); if (!has) { this.msg('Vaga vazia: clique no 💾 ao lado para salvar', 1.5); return; } this.deck = d.slice(0, 8); this.renderCards(); this.msg('Deck ' + (i + 1) + ' carregado', 1.2); };
        const k = document.createElement('button');
        k.className = 'btn small ghost sk'; k.textContent = '💾'; k.title = 'Salvar o deck atual (na ordem) no Deck ' + (i + 1);
        k.onclick = () => {
          G.SFX.play('ui');
          if (this.deck.length !== 8) { this.msg('Escolha 8 dobras antes de salvar', 1.5); return; }
          const a = this.savedDecks(el); a[i] = this.deck.slice(); localStorage.setItem('fe3d_saved_' + el, JSON.stringify(a));
          this.renderSaves(el); this.msg('Salvo no Deck ' + (i + 1), 1.2);
        };
        box.append(b, k);
      }
    },
    openDeck(book) {
      this.bookMode = book;
      const el = book ? this.bookEl : this.pEl;
      if (!book) { try { this.deck = JSON.parse(localStorage.getItem('fe3d_deck_' + el)) || REC[el].slice(); } catch (e) { this.deck = REC[el].slice(); } this.deck = this.deck.filter((id) => G.MOVES[id]).slice(0, 8); if (el === 'omni' && G.OmniReg) this.deck = G.OmniReg.DIAL_IDS.slice(); }
      this.rebuild(el, el === 'earth' ? 'air' : 'earth', true);
      $('#deck').classList.toggle('book', book);
      $('#dkTitle').textContent = book ? 'Livro de Dobras' : (this.local2 ? (this.p2Building ? 'Jogador 2: ' : 'Jogador 1: ') : '') + (el === 'omni' ? 'Relógio Alien: na luta faça o código de dois toques (setas no teclado, ' + ['Y', 'A', 'X', 'B'].map((b) => G.Pad.nome(b)).join(' ') + ' no controle) para virar o alien; os 8 golpes dele entram no lugar. R (ou ' + G.Pad.nome('SEL') + ' no controle) volta.' : `Monte seu deck de ${ELN[el]} (8 dobras)`);
      document.querySelectorAll('.btab').forEach((b) => b.classList.toggle('on', b.dataset.el === el));
      G.mode = 'preview'; G.Cam.mode = 'preview';
      this.show('deck');
      this.previewId = null; this.previewT = 0.5;
      this.renderCards();
      this.preview((G.MOVES[this.deck[0]] && !G.MOVES[this.deck[0]].hide && this.deck[0]) || (G.MOVELIST[el].find((m) => !m.hide) || G.MOVELIST[el][0]).id, true);
    },
    curEl() { return this.bookMode ? this.bookEl : this.pEl; },
    renderCards() {
      const el = this.curEl();
      const list = G.MOVELIST[el];
      { const subs = { earth: G.EARTH_SUBS, water: G.WATER_SUBS, umbra: G.UMBRA_SUBS, web: G.WEB_SUBS, omni: G.OMNI_SUBS, portoes: G.PORTOES_SUBS }, own = subs[el]; if (!(own && own[this.filter]) && Object.values(subs).some((q) => q && q[this.filter])) this.filter = 'all'; }
      document.querySelectorAll('.ftab').forEach((b) => { b.classList.toggle('on', b.dataset.f === this.filter); if (b.classList.contains('fsub')) b.style.display = (b.dataset.el || 'earth') === el ? '' : 'none'; });
      const box = $('#cards'); box.innerHTML = '';
      list.forEach((m, idx) => {
        if (m.hide) return;
        if (this.filter !== 'all' && m.type !== this.filter && m.sub !== this.filter) return;
        const c = document.createElement('div');
        const inDeck = this.deck.includes(m.id);
        c.className = `card t-${m.type} ${inDeck && !this.bookMode ? 'in' : ''} ${this.previewId === m.id ? 'sel' : ''}`;
        c.innerHTML = `<div class="cn">${idx + 1}. ${m.n}${m.sub ? ' <span class="csub">' + ((G.SUB_ICONS || {})[m.sub] || '') + '</span>' : ''}</div><div class="cm"><span class="ty">${TYPES[m.type]}</span><span>⚡${m.cost}</span><span>⏱${m.cd}s</span></div>`;
        c.onmouseenter = () => this.preview(m.id);
        c.onclick = () => {
          this.preview(m.id, true);
          if (this.bookMode || el === 'omni') return;
          const i = this.deck.indexOf(m.id);
          if (i >= 0) this.deck.splice(i, 1);
          else if (this.deck.length < 8) this.deck.push(m.id);
          else this.msg('Já tem 8 dobras: tire uma primeiro', 1.3);
          G.SFX.play('ui');
          this.renderCards();
        };
        box.appendChild(c);
      });
      // slots
      const sl = $('#dslots'); sl.innerHTML = '';
      for (let i = 0; i < 8; i++) {
        const id = this.deck[i], m = G.MOVES[id];
        const s = document.createElement('div');
        s.className = 'dslot ' + (m ? 't-' + m.type : 'empty');
        const gl = G.Gesture.slotLabel(i, m), pl = this.local2 ? this.p2Building : this.ctlView === 'pad'; // botões da manete no lugar das setas
        s.innerHTML = `<b>${pl ? G.Pad.html(gl) : gl}</b> ${m ? m.n : '—'}`;
        if (m) s.onclick = () => { this.deck.splice(i, 1); this.renderCards(); };
        sl.appendChild(s);
      }
      $('#dkFight').disabled = this.deck.length !== 8;
      $('#dkCount').textContent = `${this.deck.length}/8`;
      if (!this.bookMode) localStorage.setItem('fe3d_deck_' + el, JSON.stringify(this.deck));
      if (!this.bookMode) this.renderSaves(el);
      if (this.cardNav) requestAnimationFrame(this.cardNav);
    },
    preview(id, force) {
      const m = G.MOVES[id];
      if (!m) return;
      $('#pvName').textContent = m.n;
      $('#pvType').textContent = TYPES[m.type];
      $('#pvType').className = 'ty t-' + m.type;
      $('#pvDesc').textContent = m.d;
      $('#pvStats').textContent = `Custo de chi: ${m.cost}   •   Recarga: ${m.cd}s   •   Alcance: ${m.r[0]}–${m.r[1]}m`;
      if (this.previewId !== id || force) { this.previewId = id; this.previewT = 0.05; }
      document.querySelectorAll('.card').forEach((c) => c.classList.remove('sel'));
    },
    previewTick(dt) {
      const p = G.P1, e = G.P2;
      e.hp = e.maxHp; e.chi = 0;
      if (!this.previewId) return;
      this.previewT -= dt;
      if (this.previewT <= 0) {
        const m = G.MOVES[this.previewId];
        const far = m.r[0] > 6 ? 9 : m.r[1] < 5 ? 3.2 : 7;
        G.W.clear();
        p.reset(G.v3(0, 0, -far / 2), 0); e.reset(G.v3(0, 0, far / 2), Math.PI);
        e.dummy = true;
        p.chi = 100; p.cds = {};
        if (p.el === 'papel' && G.papelOnNow) G.papelOnNow(p); // Papel: o stand precisa estar ligado para o golpe aparecer
        if (p.el === 'portoes' && G.Portoes) G.Portoes.preview(p, m); // Portões: mostra o golpe com o portão mínimo dele aberto
        p.startMove(m);
        this.previewT = m.dur + 2.2;
      }
    },

    // ---------- luta ----------
    // 2 jogadores: depois do Jogador 1 montar o deck, o Jogador 2 escolhe o elemento (controle ou mouse)
    // o Jogador 2 monta as dobras na mesma tela do Jogador 1
    pickP2(el) {
      G.SFX.play('ui'); this.p2Step = false; this.p2El = el;
      this.p1Saved = { el: this.pEl, deck: this.deck.slice() }; this.p2Building = true;
      this.pEl = el; this.openDeck(false);
    },
    // ---- Jogador 2 escolhe os 8 poderes com o controle ----
    openP2Deck() {
      const el = this.p2El, list = G.MOVELIST[el] || [];
      let deck; try { deck = JSON.parse(localStorage.getItem('fe3d_deck_p2_' + el)); } catch (e) {}
      if (!Array.isArray(deck)) deck = G.AI.deckFor(el);
      this.p2Deck = deck.filter((id) => G.MOVES[id]).slice(0, 8);
      this.p2List = list.map((m) => m.id); this.p2Foc = 0; this.p2Open = true;
      const grid = $('#p2dGrid'); grid.innerHTML = '';
      this.p2List.forEach((id, i) => {
        const m = G.MOVES[id], b = document.createElement('button');
        b.className = 'pm'; b.innerHTML = '<span></span><i></i><small></small>';
        b.children[0].textContent = m.n; b.children[1].textContent = '⚡' + m.cost; b.children[2].textContent = TYPES[m.type] || '';
        b.onclick = () => { this.p2Foc = i; this.p2Toggle(); };
        grid.appendChild(b);
      });
      $('#p2dFight').onclick = () => this.p2Go();
      $('#p2dBack').onclick = () => { G.SFX.play('ui'); this.p2Open = false; this.p2Step = true; this.show('select'); };
      this.show('p2deck'); this.p2Draw();
    },
    p2Toggle() {
      const id = this.p2List[this.p2Foc], k = this.p2Deck.indexOf(id);
      if (k >= 0) this.p2Deck.splice(k, 1); else if (this.p2Deck.length < 8) this.p2Deck.push(id); else { this.msg('Já tem 8 poderes: tire um primeiro', 1.5); return; }
      G.SFX.play('ui'); this.p2Draw();
    },
    p2Draw(noFocus) {
      const L = (i, m) => G.Pad.html(G.Gesture.slotLabel(i, m));
      const sl = $('#p2dSlots'); sl.innerHTML = '';
      for (let i = 0; i < 8; i++) { const id = this.p2Deck[i], m = id && G.MOVES[id], d = document.createElement('div'); d.className = 'ps'; d.innerHTML = '<b></b><span></span>'; d.children[0].innerHTML = m ? L(i, m) : '—'; d.children[1].textContent = m ? m.n : 'vazio'; sl.appendChild(d); }
      [...$('#p2dGrid').children].forEach((b, i) => { b.classList.toggle('on', this.p2Deck.includes(this.p2List[i])); b.classList.remove('focus'); });
      $('#p2dFight').disabled = this.p2Deck.length !== 8;
    },
    p2Go() {
      if (this.p2Deck.length !== 8) { this.msg('Escolha 8 poderes', 1.5); return; }
      localStorage.setItem('fe3d_deck_p2_' + this.p2El, JSON.stringify(this.p2Deck));
      this.p2Open = false; this.p2Picked = true; this.startMatch();
    },
    // navegação dos menus pela manete: js/pad-menu.js
    startMatch() {
      G.SFX.unlock();
      if (this.p2Building) { // terminou o deck do Jogador 2: guarda e volta o Jogador 1
        localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck));
        this.p2Deck = this.deck.slice(); this.pEl = this.p1Saved.el; this.deck = this.p1Saved.deck; this.p2Building = false; this.p2Picked = true;
      }
      if (this.local2 && !G.Net.on && !this.p2Picked) { localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck)); this.p2Step = true; this.show('select'); return; }
      localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck));
      if (G.Net.on) {
        if (!G.Net.peer) { this.netScreen('Seu amigo ainda não entrou na sala.', true); return; }
        this.msg('Esperando seu amigo ficar pronto…', 60);
        G.Net.sendReady(this.pEl, this.deck);
        return;
      }
      this.eEl = this.local2 ? this.p2El : this.oppSel === 'same' ? this.pEl : this.oppSel === 'rand' ? other(this.pEl) : this.oppSel;
      this.rebuild(this.pEl, this.eEl, false);
      $('#pl1').className = 'pl ' + this.pEl; $('#pl2').className = 'pl r ' + this.eEl;
      G.P1.deck = this.deck.slice();
      G.P2.deck = this.local2 && this.p2Deck && this.p2Deck.length === 8 ? this.p2Deck.slice() : G.AI.deckFor(this.eEl);
      for (const f of [G.P1, G.P2]) if (f.el === 'omni' && G.OmniReg) f.deck = G.OmniReg.DIAL_IDS.slice(); // Relógio: começa no mostrador
      G.P1.name = 'Você (' + ELN[this.pEl] + ')';
      G.P2.name = G.AI.LV[G.AI.diff].name + ' do ' + ELN[this.eEl];
      if (this.local2) { // 2 jogadores no mesmo PC: o lutador 2 é do controle, não da IA
        G.P2.pad = true;
        G.P1.name = 'Jogador 1 (' + ELN[this.pEl] + ')';
        G.P2.name = 'Jogador 2 (' + ELN[this.eEl] + ')';
      }
      $('#n1').textContent = G.P1.name; $('#n2').textContent = G.P2.name;
      this.wins = [0, 0]; this.round = 1;
      this.buildSlots();
      G.mode = 'fight'; G.Cam.mode = 'fight';
      this.show('hud');
      this.startRound();
    },
    startRound() {
      G.W.clear(); FX.clear();
      // online: o convidado nasce do outro lado da arena (as posições são as mesmas nos dois PCs)
      const sw = G.Net.on && !G.Net.host ? -1 : 1;
      G.P1.reset(G.v3(0, 0, -6 * sw), sw > 0 ? 0 : Math.PI); G.P2.reset(G.v3(0, 0, 6 * sw), sw > 0 ? Math.PI : 0);
      G.P2.ai = null;
      if (G.Net.on) G.Net.roundReset();
      G.Cam.snap(G.camera, G.P1, G.P2);
      if (G.P2.pad) G.Cam2.snap(G.camera2, G.P2, G.P1);
      this.timer = 120; this.dmgBar = [1, 1]; // 120 segundos por round
      G.fightLive = false;
      this.renderPips();
      this.msg('ROUND ' + this.round, 1.2);
      setTimeout(() => { if (G.mode !== 'fight') return; this.msg('LUTEM!', 0.8); G.fightLive = true; if (!this.tipDone) { this.tipDone = true; setTimeout(() => this.msg('Toque ' + (this.ctlView === 'pad' && !this.local2 ? ['Y', 'A', 'X', 'B'].map((b) => G.Pad.nome(b)).join(' ') : 'as setas') + ' 2× para dobrar • segure para guiar', 3), 1000); } G.SFX.play('rock'); }, 1300);
    },
    onKO(f) {
      if (G.mode !== 'fight' || !G.fightLive) return;
      G.fightLive = false;
      const win = f.opp;
      const wi = win === G.P1 ? 0 : 1;
      this.wins[wi]++;
      this.msg('K.O.!', 1.6);
      setTimeout(() => {
        if (G.mode !== 'fight') return;
        win.endMove(true); win.state = 'win';
        win.anim.play(win.el === 'earth' || win.el === 'fire' || win.el === 'star' ? G.CLIPS.victoryE : G.CLIPS.victoryA);
        if (win.el === 'star' && G.standAct) G.standAct(win, { at: 'back', dur: 2.4, lift: 0.4 });
        if (win.el === 'lapse' && G.lapseAct) G.lapseAct(win, { at: 'back', dur: 2.4, lift: 0.4 });
        if (win.el === 'umbra' && G.umbraVictory) G.umbraVictory(win);
        if (win.el === 'heaven' && G.ARCH.hvPose) G.ARCH.hvPose(win, { at: 'back', dur: 2.4, pose: 'aArmsOut', gold: true });
        G.Cam.focus(win, 2.2);
      }, 1200);
      setTimeout(() => {
        if (G.mode !== 'fight') return;
        this.renderPips();
        if (this.wins[0] >= 2 || this.wins[1] >= 2) this.endMatch(this.wins[0] >= 2);
        else { this.round++; this.startRound(); }
      }, 3800);
    },
    timeUp() {
      G.fightLive = false;
      const a = G.P1.hp / G.P1.maxHp, b = G.P2.hp / G.P2.maxHp;
      const loser = a >= b ? G.P2 : G.P1;
      if (G.Net.on) { G.Net.send({ t: 'tu', r: this.round, hostLost: loser === G.P1 }); G.fightLive = true; this.applyTimeUp(loser); return; }
      this.msg('TEMPO!', 1.2);
      loser.hp = 0; loser.die(G.v3(0, 0, 1), {});
      G.fightLive = true; this.onKO(loser);
    },
    endMatch(won) {
      G.fightLive = false;
      $('#endTitle').textContent = won ? 'VITÓRIA!' : 'DERROTA';
      $('#endTitle').className = won ? 'win' : 'lose';
      $('#endSub').textContent = won ? `Você venceu ${this.wins[0]} a ${this.wins[1]} contra o ${G.P2.name}.` : `O ${G.P2.name} venceu ${this.wins[1]} a ${this.wins[0]}. Ajuste seu deck e tente de novo!`;
      this.show('end');
      G.mode = 'menu'; G.Cam.mode = 'orbit'; G.Cam.orbitC = G.P1.pos.clone();
    },
    msg(t, dur) {
      const el = $('#bigmsg');
      el.textContent = t; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      clearTimeout(this._mt); this._mt = setTimeout(() => (el.textContent = ''), dur * 1000);
    },
    callout(f, m) {
      if (G.mode !== 'fight') return;
      const el = document.createElement('div');
      el.className = 'callout ' + (f === G.P1 ? 'left' : 'right') + (m.sup ? ' sup' : '') + ' el-' + f.el;
      el.textContent = m.n;
      $('#callouts').appendChild(el);
      setTimeout(() => el.remove(), m.sup ? 2200 : 1400);
    },
    renderPips() {
      for (let s = 0; s < 2; s++) {
        const box = $('#pips' + (s + 1)); box.innerHTML = '';
        for (let i = 0; i < 2; i++) { const d = document.createElement('i'); if (this.wins[s] > i) d.className = 'on'; box.appendChild(d); }
      }
    },
    buildSlots() {
      this._c = {};
      const mk = (box) => {
        box.innerHTML = ''; const els = [];
        for (let i = 0; i < 8; i++) {
          const s = document.createElement('div');
          s.className = 'slot';
          s.innerHTML = `<b class="gk"></b><span class="sn"></span><span class="sc"></span><div class="cdv"></div>`;
          box.appendChild(s); els.push(s);
        }
        return els;
      };
      this.slotEls = mk($('#slots'));
      this.slotEls2 = mk($('#slots2'));
    },
    // portões: 8 marcadores perto da barra de chi (aberto, próximo enchendo, 8º vermelho) e a barrinha da Chama da Juventude
    pgHud(f, n, C) {
      const id = 'pgg' + n, on = f.el === 'portoes' && !!G.Portoes;
      let box = document.getElementById(id);
      if (!box) { if (!on) return; const pl = document.getElementById('pl' + n); if (!pl) return; box = document.createElement('div'); box.id = id; box.className = 'pggates'; box.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><b><u></u></b>'; pl.querySelector('.chibar').after(box); }
      const P = G.Portoes, g = on ? P.gate(f) : 0, nx = on ? P.next(f) : 0, fl = on ? P.flame(f) : 0, ex = on && P.exhausted(f);
      const key = on ? g + '|' + Math.round(nx * 20) + '|' + Math.round(fl / 5) + '|' + ex : 'off';
      if (C[id] === key) return; C[id] = key;
      box.style.display = on ? '' : 'none'; if (!on) return;
      box.classList.toggle('ex', ex);
      const is = box.querySelectorAll('i');
      is.forEach((el, k) => { el.className = k < g ? (k === 7 ? 'on death' : 'on') : k === g ? 'nx' : ''; el.style.setProperty('--k', k === g ? nx.toFixed(2) : '0'); });
      box.querySelector('u').style.width = fl.toFixed(0) + '%';
    },
    ctlRefresh() {
      const pad = this.ctlView === 'pad' && !this.local2;
      $('#dkCtl').textContent = this.ctlView === 'pad' ? 'Comandos: 🎮 Controle' : 'Comandos: ⌨ Teclado';
      this.padSkin(true);
      $('#ctlMode').innerHTML = '<span' + (this.ctlView === 'pad' ? '' : ' class="on"') + '>⌨ Teclado e mouse</span><span' + (this.ctlView === 'pad' ? ' class="on"' : '') + '>🎮 Manete</span>';
      $('#dkCtl').style.display = this.local2 ? 'none' : ''; // com 2 jogadores o Jogador 1 é sempre o teclado
      document.body.classList.toggle('padview', pad);
      if (G.mode === 'preview' && !this.bookMode && !$('#deck').classList.contains('hidden')) this.renderCards(); // troca setas por botões nos 8 espaços
    },
    // botões de poder de um lutador (gb = memória dos gestos: teclado ou controle)
    slotTick(f, els, gb, pre, C, sty) {
      const padLab = pre === 't' || (this.ctlView === 'pad' && !this.local2);
      for (let i = 0; i < 8; i++) {
        const s = els[i], id = f.deck[i], m = G.MOVES[id];
        if (!m || !s) continue;
        const cd = Math.max(0, f.cds[id] || 0);
        const key = pre + i;
        const pk = id + padLab + (padLab ? this.padKind : ''); if (C[key + 'id'] !== pk) { C[key + 'id'] = pk; const gl = G.Gesture.slotLabel(i, m); s.querySelector('.gk').innerHTML = padLab ? G.Pad.html(gl) : gl; s.querySelector('.sn').textContent = m.n; s.querySelector('.sc').textContent = '⚡' + m.cost; s._cdv = s.querySelector('.cdv'); C[key + 'lk'] = -1; }
        sty(key + 'h', s._cdv, 'height', ((cd / m.cd) * 100).toFixed(0) + '%');
        const code = G.Gesture.SLOTS[i];
        const now = performance.now() / 1000, bl = gb.buf.length && now - gb.buf[gb.buf.length - 1].t < 0.35 ? gb.buf[gb.buf.length - 1].d : '';
        const hint = (gb.pending && gb.pending.slot === i) || (!gb.pending && bl && code[0] === bl);
        const lk = G.Portoes ? G.Portoes.lockOf(f, m) : 0; // portões: golpe travado até abrir o portão mínimo
        if (C[key + 'lk'] !== lk) { C[key + 'lk'] = lk; s.querySelector('.sc').textContent = lk ? '🔒' + lk : '⚡' + m.cost; }
        const cls = 'slot t-' + m.type + (lk ? ' locked' : cd > 0 ? ' cool' : f.chi < m.cost ? ' nochi' : f.gcd > 0 ? ' wait' : ' ready') + (hint ? ' hint' : '');
        if (C[key + 'c'] !== cls) { C[key + 'c'] = cls; s.className = cls; }
      }
    },
    frame(rdt) {
      if (G.OmniReg) G.OmniReg.hud(G.P1);
      if (G.Pad) this.padMenus(rdt);
      // aviso do controle (2 jogadores): mostra se o navegador está vendo o controle e quais botões estão apertados
      if (G.Pad) { this._pst = (this._pst || 0) - rdt; if (this._pst <= 0) { this._pst = 0.15; this.padSkin();
        const ps = $('#padStatus'), hint = this.ctlView === 'pad' && G.Pad.get() ? this.padHint() : '', show = hint || (this.ctlView === 'pad' && this.padScreen()) ? true : G.mode !== 'fight' ? !$('#menu').classList.contains('hidden') || this.local2 : this.local2 && !G.Pad.get();
        ps.classList.toggle('hidden', !show);
        if (show) { const st = G.Pad.status(); ps.className = st ? 'ok' : 'no';
          ps.classList.toggle('dk', this.padScreen() === 'deck');
          ps.textContent = hint ? '🎮 ' + hint + ' · ' + G.Pad.nome('SEL') + ' teclado' : st ? '🎮 Controle ligado: ' + st.name + (st.std ? '' : ' (genérico)') + (this.ctlView !== 'pad' && !this.local2 ? ' · aperte ' + G.Pad.nome('SEL') + ' para usar a manete' : '') + (st.on.length ? '  · botões: ' + st.on.join(' ') : '') : '🎮 Controle não encontrado: ligue o controle e aperte um botão dele com esta janela na frente'; } } }
      if (G.split) document.body.classList.toggle('nopad', !G.Pad.get()); // aviso: falta o controle do Jogador 2
      if (G.mode !== 'fight') { if (this._c && (this._c.sblind !== '0' || this._c.sblind2 !== '0' || this._c.blind !== '0' || this._c.wblind !== '0' || this._c.lblind !== '0')) { this._c.sblind = this._c.sblind2 = this._c.blind = '0'; for (const id of ['#sblind', '#sblind2', '#blind', '#wblind', '#lblind']) $(id).style.opacity = '0'; this._c.wblind = '0'; this._c.lblind = '0'; } return; }
      const p = G.P1, e = G.P2;
      const C = this._c || (this._c = {});
      // só mexe no DOM quando o valor muda (evita recalcular o layout a cada quadro)
      const txt = (id, v) => { if (C[id] !== v) { C[id] = v; $(id).textContent = v; } };
      const sty = (key, el, prop, v) => { if (C[key] !== v) { C[key] = v; el.style[prop] = v; } };
      if (G.fightLive && !G.paused) { this.timer -= rdt; if (this.timer <= 0) { this.timer = 0; if (!G.Net.on || G.Net.host) this.timeUp(); } } // online: quem criou a sala decide o tempo
      txt('#timer', String(Math.ceil(this.timer)));
      [p, e].forEach((f, i) => {
        const k = f.hp / f.maxHp;
        this.dmgBar[i] = Math.max(k, this.dmgBar[i] - rdt * 0.35);
        if (this.dmgBar[i] < k) this.dmgBar[i] = k;
        const n = i + 1;
        sty('hp' + n, $('#hp' + n), 'width', (k * 100).toFixed(1) + '%');
        sty('hd' + n, $('#hd' + n), 'width', (this.dmgBar[i] * 100).toFixed(1) + '%');
        sty('chi' + n, $('#chi' + n), 'width', ((f.chi / f.maxChi) * 100).toFixed(1) + '%');
        txt('#hpn' + n, String(Math.ceil(f.hp)));
      });
      const st = [];
      if (p.buffs.armor) st.push('🪨 Armadura'); if (p.buffs.reflect) st.push('🌀 Reflexo'); if (p.buffs.speed) st.push('💨 Veloz');
      if (p.buffs.power) st.push('🔥 Poder'); if (p.buffs.burn) st.push('♨ Queimando'); if (p.buffs.peace) st.push('☮ Em paz −' + Math.round(p.buffs.peace.val * 100) + '%');
      if (p.buffs.float) st.push('🪶 Leve'); if (p.buffs.focus) st.push('✨ Foco'); if (p.buffs.shieldHp) st.push('🛡 Escudo ' + Math.ceil(p.buffs.shieldHp.hp));
      if (p.buffs.vanish) st.push('👻 Invisível'); if (p.buffs.mistform) st.push('🌫 Névoa'); if (p.buffs.smokeform) st.push('💨 Corpo de fumaça');
      if (p.buffs.spiderSense) st.push('🕷 Sentido aranha'); if (p.buffs.symbiote) st.push('🖤 Simbionte'); if (p.buffs.ironSpider) st.push('🦾 Traje de ferro'); if (p.buffs.webArmor && !p.buffs.symbiote && !p.buffs.ironSpider) st.push('🕸 Casulo');
      if (p.buffs.starGuard) st.push('⭐ Defesa total'); if (p.buffs.starCatch) st.push('⭐ Pegando projéteis'); if (p.buffs.starCounter) st.push('⭐ Contra-ataque');
      if (G.TE) st.push(G.TE.owner === p ? '⌛ Tempo apagado ' + Math.max(0, G.TE.dur - G.TE.t).toFixed(1) + 's' : '⌛ O tempo pulou!');
      if (p.buffs.lapseDim) st.push('🌀 Outra dimensão'); if (p.buffs.lapseOmen) st.push('👁 Presságio ×' + p.buffs.lapseOmen.n); if (p.buffs.lapseSight) st.push('👁 Visão do futuro');
      if (G.HV) st.push(G.HV.owner === p ? '🕐 Tempo acelerado ' + Math.max(0, G.HV.t).toFixed(1) + 's' : '🕐 Mundo lento');
      if (p.buffs.hvDodge) st.push('🕐 Esquiva acelerada ×' + p.buffs.hvDodge.n); if (p.buffs.hvInvert) st.push('🌙 Do avesso'); if (p.buffs.hvAmnesia) st.push('💿 Memória roubada'); if (p.buffs.hvSealed) st.push('💿 Poder roubado'); if (p.buffs.hvRegen) st.push('☀ Dias passando'); if (p.buffs.hvDecel) st.push('🐢 Desacelerado −' + Math.round(p.buffs.hvDecel.val * 100) + '%'); if (p.buffs.hvRepel) st.push('🌙 Repulsão'); if (p.buffs.hvIllusion) st.push('🐍 Ilusão');
      if (p.buffs.umDive) st.push('🌑 Na sombra'); if (p.buffs.umNull) st.push('🌑 Vazio ×' + p.buffs.umNull.n); if (p.buffs.umSealed) st.push('⛓ Poder anulado'); if (p.buffs.umDevour) st.push('🌑 Devorando a luz'); if (p.buffs.umDomain) st.push('🌑 Reino das sombras'); if (p.buffs.umRot) st.push('🌑 Corroído');
      if (p.el === 'heaven' && p.hvNat > 1) st.push('🕐 Aceleração natural ×' + p.hvNat.toFixed(2));
      if (G.TS && G.TS.frozen) st.push(G.tsFrozen(p) ? '⏱ Congelado' : '⏱ Tempo parado ' + Math.max(0, G.TS.t).toFixed(1) + 's');
      if (p.el === 'rubber') { // borracha: tensão acumulada e estados elásticos
        const tn = G.rbTension ? Math.round(G.rbTension(p)) : 0; st.push((tn >= 100 ? '💥 TENSÃO MÁXIMA' : '➰ Tensão ' + tn + '%') + (tn >= 50 ? ' (K apanhando = escapar)' : ''));
        if (p.holdT > 0 && p.state === 'move' && p.move && p.move.hold && !p.holdDone) st.push('↔ Esticando ' + Math.round(Math.min(1, p.holdT / p.move.hold.max) * 100) + '%');
        const B = p.buffs, nm = { rbBungee: 'Aparar elástico', rbAbsorb: 'Absorvendo', rbCounter: 'Revide pronto', rbSpring: 'Guarda de mola', rbFlow: 'Cancelamento elástico', rbBalloon: 'Balão', rbSerpent: 'Forma serpente', rbOver: 'Sobretensão', rbRecoil: 'Estilingue armado', rbAnswer: 'Resposta pronta', rbBounceBack: 'Quique pronto' };
        for (const k in nm) if (B[k]) st.push('➰ ' + nm[k] + (k === 'rbSpring' ? ' ×' + B[k].n : ''));
      }
      if (p.el === 'arqueiro') { // arqueiro: partículas e estados ativos
        const pt = G.arPart ? Math.round(G.arPart(p)) : 0; st.push('🏹 Partículas ' + pt);
        if (p.holdT > 0 && p.state === 'move' && p.move && p.move.hold && !p.holdDone) st.push('🎯 Puxando ' + Math.round(Math.min(1, p.holdT / p.move.hold.max) * 100) + '%');
        const B = p.buffs, nm = { arBlood: 'Veia de Sangue', arIron: 'Veia de Ferro', arAbsorb: 'Absorvendo', arSight: 'Olhar do futuro', arSight3: 'Visão total', arPredict: 'Previsão', arRewrite: 'Reescrever', arDoseImm: 'Dose letal', arBalance: 'Balança', arWeigh: 'Prato pesado', arMirror: 'Espelho', arReverse: 'Inversão', arUndead: 'Morto-vivo', arHero: 'Herói', arGrow: 'Ogro', arTwin: 'Duplo', arWings: 'Asas', arAscend: 'Ascensão', arAnswer: 'Reflexo' };
        for (const k in nm) if (B[k]) st.push('✦ ' + nm[k] + (k === 'arHero' ? ' +' + B[k].n * 5 + '%' : ''));
      }
      if (p.el === 'portoes' && G.Portoes) { // portões: portão atual, pesos, Chama e estados
        const P = G.Portoes, n = P.gate(p); st.push(P.exhausted(p) ? '💤 ESGOTADO' : n ? '⛩ ' + n + 'º Portão · ' + P.NOME[n] : '⛩ Portões fechados');
        st.push(P.weights(p) ? '🏋 Pesos ×' + P.weights(p) : '🪶 Sem pesos'); st.push('🔥 Chama ' + Math.round(P.flame(p)) + '%');
        const B = p.buffs, nm = { pgDrunk: '🍶 Punho Bêbado', pgCounter: '🍃 Contragolpe', pgPromise: '💧 Promessa', pgRival: '⚔ Desafio', pgNoDrain: '👍 Nice Guy' };
        for (const k in nm) if (B[k]) st.push(nm[k] + (k === 'pgRival' ? ' ' + Math.round(B[k].dealt) + '×' + Math.round(B[k].taken) : ''));
      }
      [p, e].forEach((f, i) => this.pgHud(f, i + 1, C));
      if (p.rootT > 0) st.push('⛓ Preso'); if (p.slowT > 0) st.push('🐌 Lento'); if (p.sblindT > 0) st.push('😶‍🌫️ Cego');
      txt('#status1', st.join('  '));
      this.slotTick(p, this.slotEls, G.Gesture, 's', C, sty);
      if (G.split) this.slotTick(e, this.slotEls2, G.Pad, 't', C, sty);
      // cegueira de areia
      sty('blind', $('#blind'), 'opacity', p.blindT > 0 && !(p.sblindT > 0) ? '0.55' : '0');
      // cegueira de fumaça (tela cinza); na tela dividida o Jogador 2 tem a dele na metade direita
      const wb = p.wblindUntil > G.W.time; // teia nos olhos: tela de teia no lugar da tela cinza
      sty('sblind', $('#sblind'), 'opacity', p.sblindT > 0 && !wb ? '1' : '0');
      sty('wblind', $('#wblind'), 'opacity', wb ? '1' : '0');
      sty('lblind', $('#lblind'), 'opacity', p.lblindUntil > G.W.time ? '1' : '0'); // gotas rubras nos olhos
      sty('sblind2', $('#sblind2'), 'opacity', G.split && e.sblindT > 0 ? '1' : '0');
    },
  });
})();
