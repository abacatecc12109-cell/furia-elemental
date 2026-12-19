// Controle (manete) do Jogador 2 no modo "2 jogadores no mesmo PC".
// O teclado continua todo do Jogador 1; aqui só lemos o primeiro controle ligado.
//   analógico esquerdo = andar      analógico direito = girar a câmera
//   Y = seta pra cima   A = seta pra baixo   X = seta da esquerda   B = seta da direita
//   (toque 2× = dobrar, segurar = guiar o elemento; o D-pad também funciona como setas)
//   RB = soco   LT = esquiva (dash)   LB = pular   RT = bloquear   Start = pausa
(function () {
  const T = THREE;
  const DIRS = { 3: 'U', 0: 'D', 2: 'L', 1: 'R', 12: 'U', 13: 'D', 14: 'L', 15: 'R' }; // botões que valem como setas
  const dz = (v) => (Math.abs(v || 0) < 0.22 ? 0 : v);

  // nomes dos botões na tela: Xbox ou PlayStation (automático pelo nome da manete, ou escolhido em UI.padTipo)
  const NOMES = {
    xbox: { Y: 'Y', A: 'A', X: 'X', B: 'B', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', SEL: 'Select', S: 'Start' },
    ps: { Y: '△', A: '✕', X: '□', B: '○', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', SEL: 'Share', S: 'Options' },
  };
  const SETA = { '↑': 'Y', '↓': 'A', '←': 'X', '→': 'B' };

  const Pad = (G.Pad = {
    tipo: localStorage.getItem('fe3d_padtipo') || 'auto', // 'auto' | 'xbox' | 'ps'
    visto: 'xbox', // último tipo reconhecido
    kind() {
      if (this.tipo !== 'auto') return this.tipo;
      const g = this.get();
      if (g) this.visto = !/045e|xbox|xinput/i.test(g.id) && /054c|playstation|dualshock|dualsense|\bps[345]\b|wireless controller/i.test(g.id) ? 'ps' : 'xbox';
      return this.visto;
    },
    nome(b) { return NOMES[this.kind()][b] || b; },
    // setas de um golpe (ex.: ↓↑) viram os botões coloridos da manete
    html(setas) { return String(setas).replace(/[↑↓←→]/g, (c) => '<span class="pb mini ' + SETA[c].toLowerCase() + '">' + this.nome(SETA[c]) + '</span>'); },
    prev: [], buf: [], pending: null,
    // controles genéricos (sem o padrão do navegador) mandam o D-pad num eixo "hat" em vez de botões 12-15
    hat(g) {
      if (g.mapping === 'standard') return null;
      for (const i of [9, 6, 7]) { const v = g.axes[i]; if (v != null && v >= -1.01 && v <= 1.01 && Math.abs(v) > 0.05 && Math.abs(v) < 1.2) {
        const k = Math.round((v + 1) / (2 / 7)); // 0 cima,1 cima-dir,2 dir,3 baixo-dir,4 baixo,5 baixo-esq,6 esq,7 cima-esq
        if (k > 7) return null;
        return { 12: k === 0 || k === 1 || k === 7, 15: k >= 1 && k <= 3, 13: k >= 3 && k <= 5, 14: k >= 5 && k <= 7 };
      } }
      return null;
    },
    btn(g, i) {
      // A, B, X, Y (2026-12-07, 3ª correção): no Google Chrome o controle vem no mapa padrão (0 A, 1 B, 2 X, 3 Y) e não precisa de troca.
      // As trocas anteriores valiam só pelo navegador do Claude (ponte do Windows) e deixavam o Chrome invertido.
      if (i < 4) {
        if (g.mapping !== 'standard') i = [1, 2, 0, 3][i];                       // genérico sem mapa padrão (mesmo resultado de antes)
        else if (g === this.bpad && /045e/i.test(g.id)) i = [1, 0, 3, 2][i];     // ponte do Windows com controle Xbox (mesmo resultado de antes)
      }
      if (g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].hit)) return true; if (i >= 12 && i <= 15) { const h = this.hat(g); return !!(h && h[i]); } return false; },
    status() {
      const g = this.get();
      if (!g) return null;
      const on = []; for (let i = 0; i < g.buttons.length; i++) if (g.buttons[i].pressed) on.push(i);
      return { name: g.id.replace(/(.*?)/g, '').trim().slice(0, 60) || 'controle', std: g.mapping === 'standard', on };
    },
    // usa o controle que está sendo mexido de verdade (o PC pode ter outros "controles" parados, como os virtuais)
    pick: -1,
    // ---- ponte do Windows: neste PC, o servidor lê o controle pelo Windows e manda para cá ----
    // (alguns navegadores não recebem os botões de certos controles; a ponte resolve)
    bws: null, bpad: null, bwait: 2000,
    bridgeOpen() {
      if (this.bws || !/^https?:$/.test(location.protocol) || !/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return;
      const ws = (this.bws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?pad=1'));
      ws.onopen = () => { this.bwait = 2000; };
      ws.onmessage = (e) => {
        let d; try { d = JSON.parse(e.data); } catch (er) { return; }
        if (!d || d.t !== 'pad') return;
        if (!d.on || !Array.isArray(d.b) || !Array.isArray(d.a)) { this.bpad = null; return; }
        const p = this.bpad || (this.bpad = { index: 99, id: '', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
        p.id = 'Ponte do Windows · ' + (d.id || 'controle');
        p.timestamp = performance.now();
        // "hit" guarda o toque até o próximo quadro: com o jogo lento (poucos FPS), um toque rápido começava e terminava entre dois quadros e se perdia
        for (let i = 0; i < 17; i++) { const v = +d.b[i] || 0, bt = p.buttons[i], on = v > 0.4; if (on && !bt.pressed) bt.hit = true; bt.value = v; bt.pressed = on; }
        for (let i = 0; i < 4; i++) p.axes[i] = +d.a[i] || 0;
      };
      ws.onclose = () => {
        if (this.bws !== ws) return;
        this.bws = null; this.bpad = null;
        setTimeout(() => this.bridgeOpen(), this.bwait); this.bwait = Math.min(30000, this.bwait * 2);
      };
      ws.onerror = () => {};
    },
    get() {
      const l = navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected) : [];
      if (this.bpad) l.push(this.bpad);
      if (!l.length) return null;
      for (const g of l) {
        const busy = g.buttons.some((b) => b.pressed || b.value > 0.3) || g.axes.some((v) => Math.abs(v) > 0.5 && Math.abs(v) <= 1);
        if (busy) { this.pick = g.index; return g; }
      }
      return l.find((g) => g.index === this.pick) || l.reduce((a, b) => (b.timestamp > a.timestamp ? b : a));
    },
    // os gestos do controle têm a própria memória, para não misturar com as setas do teclado
    press(d, t, deck) {
      const Gs = G.Gesture;
      const sb = Gs.buf, sp = Gs.pending, sh = Gs.lastHint, st = Gs.hintT;
      Gs.buf = this.buf; Gs.pending = this.pending;
      const res = Gs.press(d, t, deck);
      this.pending = Gs.pending;
      Gs.buf = sb; Gs.pending = sp; Gs.lastHint = sh; Gs.hintT = st;
      return res;
    },
    // menus: devolve os botões que acabaram de ser apertados; direção segurada repete sozinha
    uiPrev: {}, uiHold: {},
    uiPress(rdt) {
      const g = this.get(), out = [];
      if (!g) { this.uiPrev = {}; return out; }
      const B = (i) => this.btn(g, i), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      const now = { L: B(14) || ax < -0.6, R: B(15) || ax > 0.6, U: B(12) || ay < -0.6, D: B(13) || ay > 0.6, A: B(0), B: B(1), X: B(2), Y: B(3), LB: B(4), RB: B(5), LT: B(6), RT: B(7), SEL: B(8), S: B(9) };
      for (const k in now) {
        if (now[k] && !this.uiPrev[k]) { out.push(k); this.uiHold[k] = 0.38; }
        else if (now[k] && 'LRUD'.includes(k) && (this.uiHold[k] -= rdt || 0) <= 0) { out.push(k); this.uiHold[k] = 0.11; }
        this.uiPrev[k] = now[k];
      }
      return out;
    },
    save(g) { for (let i = 0; i < 16; i++) this.prev[i] = this.btn(g, i); if (g === this.bpad) for (const b of g.buttons) b.hit = false; },
    // fora da luta: zera o lutador e só lembra os botões (para não "guardar" toques)
    idle(f) {
      const g = this.get();
      f.inp.mx = 0; f.inp.mz = 0; f.inp.block = false; f.steerOn = false;
      if (g) this.save(g);
      this.buf.length = 0; this.pending = null;
    },
    // merge = o controle ajuda o teclado (luta normal e online): só mexe no que o controle estiver usando
    read(f, cam, camObj, merge) {
      const g = this.get(), inp = f.inp;
      if (!g) { if (!merge) { inp.mx = inp.mz = 0; inp.block = false; f.steerOn = false; } return; }
      const B = (i) => this.btn(g, i);
      const down = (i) => B(i) && !this.prev[i];
      const fw = new T.Vector3(); cam.getWorldDirection(fw); fw.y = 0; fw.normalize();
      const r = new T.Vector3(-fw.z, 0, fw.x);
      // andar
      const lx = dz(g.axes[0]), ly = dz(g.axes[1]);
      if (!merge || lx || ly) { inp.mx = fw.x * -ly + r.x * lx; inp.mz = fw.z * -ly + r.z * lx; }
      // gestos no D-pad
      const now = (g.timestamp > 0 ? g.timestamp : performance.now()) / 1000; // hora exata do toque no controle
      for (const i in DIRS) if (down(+i)) {
        const d = DIRS[i];
        if (G.OmniReg && G.OmniReg.dialing(f)) { if (+i < 4) G.OmniReg.dialDir(f, d); continue; } // Relógio: só △ ✕ □ ○ digitam o código
        G.Gesture.armFx(f, d, fw, r);
        const gs = this.press(d, now, f.deck);
        if (gs) { inp.cast = gs.slot; inp.perfect = gs.perfect; }
      }
      // guiar: segurar os botões de seta
      const su = (B(3) || B(12) ? 1 : 0) - (B(0) || B(13) ? 1 : 0);
      const sr = (B(1) || B(15) ? 1 : 0) - (B(2) || B(14) ? 1 : 0);
      if (!merge || su || sr) {
        f.steer.set(fw.x * su + r.x * sr, 0, fw.z * su + r.z * sr);
        f.steerOn = f.steer.lengthSq() > 0.01;
        if (f.steerOn) f.steer.normalize();
      }
      // botões
      if (down(5)) inp.atk = true;   // RB = soco
      if (down(6)) inp.dodge = true; // LT = esquiva
      if (down(4)) inp.jump = true;  // LB = pular
      if (down(10) && f.el === 'papel') inp.stand = true; // L3 = liga/desliga o stand de papel
      if (down(8) && f._ox && f._ox.k) inp.oxRevert = true; // Select = Relógio volta ao normal
      if (down(11) && f.el === 'papel') inp.boom = true;  // R3 = explode os golpes controláveis
      inp.block = merge ? inp.block || B(7) : B(7); // RT = bloquear
      // câmera do jogador 2: analógico direito
      const cx = dz(g.axes[2]);
      // giro pelo tempo real (antes era por quadro: com poucos FPS a câmera girava bem mais devagar)
      const tNow = performance.now(), k = Math.min(0.25, Math.max(0, (tNow - (this.camT || tNow)) / 1000)) * 60; this.camT = tNow;
      if (camObj) { camObj.yawOff -= cx * 0.04 * k; if (!cx && !merge) camObj.yawOff *= Math.pow(0.985, k); }
      if (down(9) && G.UI && G.UI.pause) G.UI.pause(true);
      this.save(g);
    },
  });

  Pad.bridgeOpen();
  addEventListener('gamepadconnected', (e) => { console.log('Controle ligado:', e.gamepad.id, e.gamepad.mapping); if (G.UI && G.UI.msg && G.mode === 'fight') G.UI.msg('Controle conectado!', 1.5); });
})();
