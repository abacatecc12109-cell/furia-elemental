// RELÓGIO ALIEN (key 'omni') — núcleo do rework.
// Na forma humana os números 1–8 (e os gestos das setas, que caem nos mesmos slots) viram o MOSTRADOR do relógio:
// um código de dois dígitos (ex.: 1 e depois 3) em até 1,2s transforma no alienígena daquele código. Durante a forma
// os números soltam os 8 golpes daquele alien. Quando o tempo acaba o relógio apita, o herói volta e o relógio recarrega.
// R destransforma na hora. Os aliens (modelos, poses e golpes) vêm de omni-aliens-a/b/c.js via G.OmniReg.add.
(function () {
  const T = THREE, FX = G.FX;
  const GREEN = 0x3aff6a, RED = 0xff3a3a;
  const low = () => !!(G.Q && G.Q.low);
  const keep = (g) => { g.userData.keep = true; return g; };
  const WINDOW = 1.2; // segundos para digitar o segundo dígito
  G.ELN.omni = 'Relógio Alien';

  // ---------- helpers de modelo (mesmo estilo do arch-omni) ----------
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  function merge(items) {
    const pos = [], nor = [];
    for (const [g, m] of items) {
      const h = g.index ? g.toNonIndexed() : g.clone(); if (m) h.applyMatrix4(m);
      if (!h.attributes.normal) h.computeVertexNormals();
      pos.push(...h.attributes.position.array); nor.push(...h.attributes.normal.array); h.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.computeBoundingSphere(); return keep(out);
  }
  const std = (color, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, o)); m.userData.keep = true; return m; };
  const add = (color, opacity = 0.8) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.keep = true; return m; };
  G.OmniK = {
    M4, merge, std, add, keep,
    cone: (r, h, s = 6) => { const g = new T.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return g; },
    cyl: (r0, r1, h, s = 8) => new T.CylinderGeometry(r0, r1, h, s),
    sph: (r, a = 10, b = 7) => new T.SphereGeometry(r, a, b),
    box: (x, y, z) => new T.BoxGeometry(x, y, z),
    oct: (r) => new T.OctahedronGeometry(r, 0),
    tor: (r, t, a = 6, b = 16) => new T.TorusGeometry(r, t, a, b),
  };

  // ---------- registro ----------
  const REG = {}, BY_CODE = {}, ORDER = [];
  const DIAL = [];
  for (let i = 1; i <= 8; i++) DIAL.push({ id: 'oxd' + i, n: 'Mostrador ' + i, type: 'mob', cost: 0, cd: 0, r: [0, 99], d: 'Digita ' + i + ' no relógio.', hide: true, dial: i,
    a: [[0, 'oStance'], [0.06, 'oWatch', 'snap'], [0.22, 'oStance', 'sine']], ev: [] });
  const DIAL_IDS = DIAL.map((m) => m.id);
  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.omni = DIAL.slice(); // os golpes antigos saem; os aliens entram pelo registro
  G.OMNI_SUBS = {};

  function addAlien(def) {
    if (!def || !def.key || REG[def.key]) return;
    def.n = def.n || def.key.toUpperCase(); def.s = def.s || 1; def.dur = def.dur || 25; def.glow = def.glow != null ? def.glow : GREEN;
    if (def.hideBen == null) def.hideBen = true;
    REG[def.key] = def; BY_CODE[def.code] = def; ORDER.push(def);
    def.ids = [];
    for (const m of def.moves || []) {
      m.sub = def.key; m.alien = def.key;
      if (m.type === 'sup') m.sup = true;
      G.MOVELIST.omni.push(m); def.ids.push(m.id);
    }
    G.OMNI_SUBS[def.key] = def.n;
    G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { [def.key]: def.icon || '👽' });
    ORDER.sort((a, b) => a.code.localeCompare(b.code));
  }

  // ---------- estado por lutador ----------
  const st = (c) => c._ox || (c._ox = { k: null, t: 0, cool: 0, buf: '', bufT: 0, s0: 1, dial: null, hid: null, hidT: 0, aiT: 1 });
  const formOf = (c) => (c && c._ox ? c._ox.k : null);

  function partsOf(c, def) {
    const P = c._oxP || (c._oxP = {});
    if (P[def.key]) return P[def.key];
    let list = [];
    try { list = (def.build && def.build(c)) || []; } catch (e) { console.warn('alien ' + def.key, e); }
    for (const o of list) { o.visible = false; o.traverse((m) => { m.userData.omx = true; m.castShadow = false; }); }
    return (P[def.key] = list);
  }
  // corpo humano: esconde o que estiver visível no boneco (menos as peças dos aliens); o LOD pode religar, então reforça no tick
  function hideBody(c, on) {
    const s = st(c), r = c.rig;
    if (on) {
      s.hid = s.hid || new Set();
      r.root.traverse((m) => { if (m.isMesh && m.visible && !m.userData.omx && !m.userData.omPart) { m.visible = false; s.hid.add(m); } });
      if (r.fxGroup) { if (s.fxVis == null) s.fxVis = r.fxGroup.visible; r.fxGroup.visible = false; }
    } else if (s.hid) {
      for (const m of s.hid) m.visible = true;
      s.hid = null;
      if (r.setLod) r.setLod(!!r._low);
      if (r.fxGroup) { r.fxGroup.visible = s.fxVis == null ? r.root.visible : s.fxVis; s.fxVis = null; }
    }
  }
  function showParts(c, def, v) { for (const o of partsOf(c, def)) o.visible = v && !o.userData.oxHidden; } // oxHidden: peça que começa escondida (ex.: bola da Couraça)

  function flashAt(c, col, big) {
    const p = c.pos.clone();
    FX.flash(p.clone().setY(p.y + 1.1), col, big ? 3 : 1.4, 0.25);
    if (!big) return;
    FX.ring(p.clone().setY(0.08), 0.3, 2.8, 0.4, { color: col, alpha: 0.7 });
    FX.glow(p.clone().setY(p.y + 1), low() ? 8 : 18, { color: col, speed: 4, size: 0.18 });
    const g = new T.Group(); const m = new T.Mesh(COL, COLM); g.add(m); g.position.copy(p);
    FX.temp(g, 0.38, (e, k) => { m.scale.set(0.9 - k * 0.5, 2.8 + k * 1.6, 0.9 - k * 0.5); COLM.opacity = 0.5 * (1 - k); });
  }
  const COL = keep(new T.CylinderGeometry(1, 1, 1, 16, 1, true)); COL.translate(0, 0.5, 0);
  const COLM = add(GREEN, 0.5);

  // ---------- transformar / voltar ----------
  function transform(c, key, o = {}) {
    const def = REG[key]; if (!c || !c.rig || !def) return false;
    const s = st(c);
    if (s.k === key) { s.t = Math.max(s.t, o.dur || def.dur); return true; }
    if (s.k) exitForm(c, true);
    else { s.s0 = c.rig.root.scale.x || 1; s.dial = c.deck && c.deck.some((id) => DIAL_IDS.includes(id)) ? c.deck : DIAL_IDS.slice(); }
    s.k = key; s.t = o.dur || def.dur; s.buf = ''; s.dur0 = s.t;
    if (def.hideBen) hideBody(c, true);
    showParts(c, def, true);
    c.deck = def.ids.slice();
    s.spd = def.spd || 1; if (c.anim) c.anim.oxStance = def.stance && G.POSE[def.stance] ? def.stance : null;
    if (def.onEnter) try { def.onEnter(c); } catch (e) { console.warn(e); }
    if (!c.buffs.oxForm) c.buffs.oxForm = { t: 9999, tick: formTick, end: (f) => revert(f, { quiet: true, noCool: true }) };
    if (!o.quiet) {
      flashAt(c, GREEN, true); if (def.glow !== GREEN) FX.glow(c.pos.clone().setY(c.pos.y + 1.2), low() ? 6 : 14, { color: def.glow, speed: 3, size: 0.22 });
      G.SFX.play('chosen', 0.45); G.SFX.play('zap', 0.35);
      FX.text(c.pos.clone().setY(c.pos.y + 2.6 * def.s), def.n + '!', 'omni');
      if (G.Net && !o.net) G.Net.act(c, 'ox', { f: key }); // 'f' e não 'k': 'k' é o tipo do aviso
    }
    return true;
  }
  function exitForm(c, swap) {
    const s = st(c), def = REG[s.k]; if (!def) return;
    showParts(c, def, false);
    if (def.onExit) try { def.onExit(c); } catch (e) { console.warn(e); }
    if (!swap || !def.hideBen) hideBody(c, false);
  }
  function revert(c, o = {}) {
    const s = st(c); if (!s.k) return;
    const def = REG[s.k];
    exitForm(c, false);
    hideBody(c, false);
    s.k = null; s.t = 0; s.spd = 1; if (c.anim) c.anim.oxStance = null;
    c.rig.root.scale.setScalar(s.s0 || 1);
    c.deck = s.dial || DIAL_IDS.slice();
    s.cool = 0; // sem recarga: pode digitar outro código logo depois
    delete c.buffs.oxForm;
    if (!o.quiet) {
      flashAt(c, RED, true); G.SFX.play('ui', 0.6);
      FX.text(c.pos.clone().setY(c.pos.y + 2.4), o.manual ? 'destransformou' : 'tempo esgotado', 'miss');
    }
    if (o.manual && G.Net && !o.net) G.Net.act(c, 'ox', { f: '' });
  }

  function formTick(c, dt, b) {
    b.t = 9999;
    const s = st(c), def = REG[s.k]; if (!def) { delete c.buffs.oxForm; return; }
    if (c.state !== 'dead') s.t -= dt;
    if (s.net && s.t < 0.05) s.t = 0.05; // amigo online: quem decide a hora de voltar é o PC dele
    if (s.t <= 0 && c.state !== 'move') { revert(c, {}); return; }
    const want = (s.s0 || 1) * def.s, sc = c.rig.root.scale.x;
    if (Math.abs(sc - want) > 0.002) c.rig.root.scale.setScalar(G.damp(sc, want, 12, dt));
    if (def.hideBen && c.rig.fxGroup && c.rig.fxGroup.visible) c.rig.fxGroup.visible = false; // cabelo e faixas do humano não aparecem no alien
    if (def.hideBen && (s.hidT -= dt) <= 0) { s.hidT = 0.3; hideBody(c, true); }
    if (def.tick) try { def.tick(c, dt, c._oxP[def.key]); } catch (e) { if (!def._warned) { def._warned = true; console.warn('tick ' + def.key, e); } }
    // relógio piscando no peito: vai voltar
    if (s.t < 2 && s.t > 0 && Math.floor(s.t * 5) !== Math.floor((s.t + dt) * 5)) FX.flash(c.pos.clone().setY(c.pos.y + 1.3 * def.s), RED, 0.7, 0.12);
  }

  // ---------- mostrador ----------
  // código = dois toques de direção (teclado: setas; controle: △ ✕ □ ○). Cada toque é um símbolo só.
  const DIR4 = ['U', 'R', 'D', 'L'];
  const BY_SEQ = {}; let seqN = -1;
  function seqs() { if (seqN === ORDER.length) return; seqN = ORDER.length; for (const k in BY_SEQ) delete BY_SEQ[k]; ORDER.forEach((d, i) => { d.seq = DIR4[(i >> 2) & 3] + DIR4[i & 3]; BY_SEQ[d.seq] = d; }); }
  const KEYSYM = { U: '↑', D: '↓', L: '←', R: '→' }, PADBTN = { U: 'Y', D: 'A', L: 'X', R: 'B' };
  const symOf = (seq, pad) => seq.split('').map((c) => pad ? G.Pad.html(KEYSYM[c]) : KEYSYM[c]).join(' ');
  function dialDir(c, d) {
    const s = st(c);
    if (s.k || c.state === 'dead') return false;
    if (s.cool > 0) { if (c.isP) FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'relógio recarregando', 'miss'); return true; }
    seqs();
    s.buf += d; s.bufT = WINDOW;
    G.SFX.play('ui', 0.35);
    if (c.rig.j.foreL) FX.flash(c.rig.jointPos('handL'), GREEN, 0.7, 0.12);
    if (s.buf.length < 2) return true;
    const code = s.buf; s.buf = '';
    const def = BY_SEQ[code];
    if (!def) { flashAt(c, RED, false); return true; }
    transform(c, def.key);
    return true;
  }
  // o mostrador só vale para o Relógio na forma humana
  const dialing = (c) => !!c && (c.el === 'omni' || !!c._ox) && !(c._ox && c._ox.k);

  // ---------- ganchos no lutador ----------
  const F = G.Fighter.prototype;
  const cast0 = F.cast;
  F.cast = function (slot, perfect) {
    if (this.el === 'omni' || this._ox) {
      const m = G.MOVES[this.deck[slot]];
      if (m && m.dial) { this.bufCast = null; return false; } // números não digitam mais: o código é pelas setas
    }
    return cast0.call(this, slot, perfect);
  };
  const start0 = F.startMove;
  F.startMove = function (m) {
    if (m && m.alien && formOf(this) !== m.alien && REG[m.alien]) transform(this, m.alien, { quiet: true, net: true });
    return start0.call(this, m);
  };
  const upd0 = F.update;
  F.update = function (dt) {
    const s = this._ox;
    if (s) {
      if (s.bufT > 0 && (s.bufT -= dt) <= 0) s.buf = '';
      if (s.cool > 0) s.cool -= dt;
      if (!s.k && this.el === 'omni' && Math.abs(this.rig.root.scale.x - (s.s0 || 1)) > 0.001) this.rig.root.scale.setScalar(s.s0 || 1); // nunca fica gigante fora da forma
      if (this.inp && this.inp.oxRevert) { this.inp.oxRevert = false; if (s.k && this.state !== 'dead') revert(this, { manual: true }); }
    }
    return upd0.apply(this, arguments);
  };
  const reset0 = F.reset;
  F.reset = function () { const r = reset0.apply(this, arguments); if (this._ox) { this._ox.cool = 0; this._ox.buf = ''; this._ox.bufT = 0; } return r; };
  const net0 = F.netAct;
  F.netAct = function (k, d) {
    if (k === 'ox') { if (d.f) transform(this, d.f, { net: true }); else revert(this, { manual: true, net: true }); return; }
    return net0.call(this, k, d);
  };
  // armadura e outras propriedades da forma
  const hit0 = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && tgt._ox && tgt._ox.k && o && o.src !== tgt) {
      const def = REG[tgt._ox.k];
      if (def && def.armor) o = Object.assign({}, o, { dmg: (o.dmg || 0) * (1 - def.armor) });
    }
    return hit0(tgt, o);
  };

  // formas grandes (Colosso, Saurox): corpo maior também é mais fácil de acertar
  const bd0 = G.bodyDist;
  if (bd0) G.bodyDist = (f, p) => { const d = bd0(f, p); const def = f && f._ox && REG[f._ox.k]; if (!def || def.s <= 1.2 || (f.buffs && f.buffs.xbShrink)) return d; const y = G.clamp(p.y, f.pos.y + 0.25, f.pos.y + 1.7 * def.s); return Math.max(0, Math.hypot(p.x - f.pos.x, p.y - y, p.z - f.pos.z) - (def.s - 1) * 0.35); };

  // corpo da forma: raio usado para um lutador não entrar no outro (humano = 0,425 m)
  const radOf = (f) => { const def = f && f._ox && REG[f._ox.k]; return !def || (f.buffs && f.buffs.xbShrink) ? 0.425 : def.rad || 0.425 * (1 + Math.max(0, def.s - 1) * 1.6); };
  G.bodyGap = (a, b) => Math.min(2.1, radOf(a) + radOf(b)); // no máximo 2,1 m: mais longe que isso o soco não alcança
  // online: confere a forma do amigo com a que o PC dele diz (conserta um aviso perdido)
  function netForm(c, k) {
    if (!c || c.state === 'dead') return;
    const s = st(c); s.net = true;
    if ((s.k || '') === k) return;
    if (k) transform(c, k, { net: true }); else revert(c, { net: true });
  }

  // ---------- IA ----------
  function aiHook() {
    if (!G.AI || G.AI._ox) return; G.AI._ox = true;
    const u0 = G.AI.update.bind(G.AI);
    G.AI.update = function (f, dt) {
      u0(f, dt);
      if (f.el !== 'omni' && !f._ox) return;
      const s = st(f);
      if (s.k) return;
      f.inp.cast = -1; // sem forma: a IA não digita números aleatórios
      if (s.cool > 0 || !f.canAct() || f.state === 'dead') return;
      if ((s.aiT -= dt) > 0) return;
      s.aiT = G.rand(0.4, 1.3);
      if (!ORDER.length) return;
      const def = G.pick(ORDER);
      seqs(); dialDir(f, def.seq[0]); dialDir(f, def.seq[1]);
    };
    const dk0 = G.AI.deckFor.bind(G.AI);
    G.AI.deckFor = (el) => (el === 'omni' ? DIAL_IDS.slice() : dk0(el));
  }

  // ---------- HUD do mostrador (Jogador 1) ----------
  let hudEl = null, hudKey = '';
  function hud(p) {
    if (!hudEl) hudEl = document.getElementById('omDial');
    if (!hudEl) return;
    const on = G.mode === 'fight' && p && (p.el === 'omni' || p._ox);
    document.body.classList.toggle('omdialing', !!on && dialing(p));
    document.body.classList.toggle('omhud', !!on); // Relógio: só o HUD da transformação (sem a linha de comandos)
    if (!on) { if (hudKey !== '') { hudKey = ''; hudEl.classList.add('hidden'); } return; }
    const s = st(p);
    let key, html;
    if (s.k) {
      const def = REG[s.k];
      key = 'f' + s.k + Math.ceil(s.t) + (G.UI && G.UI.ctlView + G.UI.padKind);
      html = `<div class="odHead">${def.icon || ''} ${def.n} <span class="odT">${Math.max(0, Math.ceil(s.t))}s</span> <span class="odR">${G.UI && G.UI.ctlView === 'pad' ? G.Pad.nome('SEL') : 'R'} volta</span></div><div class="odBar"><div style="width:${Math.max(0, (s.t / (s.dur0 || def.dur)) * 100).toFixed(0)}%"></div></div>`;
    } else if (s.cool > 0) {
      key = 'c' + Math.ceil(s.cool);
      html = `<div class="odHead red">Relógio recarregando… ${Math.ceil(s.cool)}s</div>`;
    } else {
      key = 'd' + s.buf + (G.UI && G.UI.ctlView + G.UI.padKind);
      seqs(); const pad = G.UI && G.UI.ctlView === 'pad';
      const rows = ORDER.map((d) => `<span class="odA${s.buf && d.seq[0] !== s.buf ? ' dim' : ''}"><b>${symOf(d.seq, pad)}</b> ${d.icon || ''} ${d.n}</span>`).join('');
      html = `<div class="odHead">Código (${pad ? ['U', 'D', 'L', 'R'].map((c) => G.Pad.nome(PADBTN[c])).join(' ') : 'setas'}): <b>${s.buf ? symOf(s.buf, pad) + ' _' : '_ _'}</b></div><div class="odGrid">${rows}</div>`;
    }
    if (key !== hudKey) { hudKey = key; hudEl.innerHTML = html; hudEl.classList.remove('hidden'); }
  }

  G.OmniReg = {
    add: addAlien, get: (k) => REG[k], all: () => ORDER.slice(), byCode: (c) => BY_CODE[c], formOf,
    transform, revert, netForm, dialDir, dialing, hud, aiHook, DIAL_IDS,
    debug: (c, k) => { const s = st(c); s.cool = 0; return transform(c, k); },
  };
})();
