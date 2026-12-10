// Arquétipos das SOMBRAS (dobra da escuridão). O usuário manipula a própria sombra e a escuridão:
// garras e espinhos que saem do chão, feras de sombra (lobos, corvos, serpente, bocarra), soldados que se erguem da sombra,
// mergulho na própria sombra, troca de lugar com os soldados, escuridão que puxa e ANULA poderes e buracos negros
// (atração, horizonte de eventos, implosão). Funciona no 1x1 e na campanha: as áreas procuram TODOS os inimigos (foesOf).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const live = () => G.mode === 'fight' || G.mode === 'preview';
  const EL = 'umbra';
  const COL = 0x8a4cff, PALE = 0xd8c4ff, EYE = 0xc9a6ff, RED = 0xff3a5a, ACC = 0xff8a3a;
  const DARKS = [0x07040c, 0x100820, 0x1a0c2c, 0x0c0612];
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const add = (mat) => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, mat));
  // materiais compartilhados (nunca são descartados; por isso ficam sempre dentro de um Group nos efeitos temporários)
  const MD = new T.MeshBasicMaterial({ color: 0x050308 });
  const MD2 = new T.MeshBasicMaterial({ color: 0x1a0c2a });
  const MEYE = add({ color: EYE, opacity: 1 });
  const MRED = add({ color: RED, opacity: 1 });
  const MGL = add({ color: COL, opacity: 0.3 });
  const MHALO = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
  const MACC = add({ color: ACC, opacity: 0.75 });
  const MACC2 = add({ color: COL, opacity: 0.6 });
  const MRIM = add({ color: PALE, opacity: 0.95 });
  const MWALL = add({ color: COL, opacity: 0.16 });
  // geometrias compartilhadas
  const SPH = keep(new T.SphereGeometry(1, 12, 8));
  const CONE = keep(new T.ConeGeometry(1, 1, 6)); CONE.translate(0, 0.5, 0); // base no 0, ponta em +1
  const BOX = keep(new T.BoxGeometry(1, 1, 1));
  const CIRC = keep(new T.CircleGeometry(1, 32));
  const RING = keep(new T.RingGeometry(0.9, 1, 48));
  const TOR = keep(new T.TorusGeometry(1, 0.05, 6, 48));
  const CRES = keep(new T.TorusGeometry(0.9, 0.09, 5, 24, Math.PI * 1.1));
  const DISK = keep(new T.RingGeometry(1.25, 2.7, 48));
  const HEMI = keep(new T.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  const CYL = keep(new T.CylinderGeometry(1, 1, 1, 32, 1, true)); CYL.translate(0, 0.5, 0);
  const BOW = keep(new T.TorusGeometry(0.42, 0.025, 4, 16, Math.PI * 0.9));
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;

  // ---------- quem são os inimigos (1x1: o oponente; campanha: todos do outro lado) ----------
  function foesOf(c) {
    if (G.coop && G.Coop && G.Coop.foes) {
      if (c.coopPl) return G.Coop.foes.filter(alive);
      if (c.foe) return [G.P1, G.P2].filter((p) => alive(p) && p.coopPl);
    }
    return alive(c.opp) ? [c.opp] : [];
  }
  G.umbraFoes = foesOf;
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearest = (list, p) => { let b = null, bd = 1e9; for (const f of list) { const d = flatD(f.pos, p); if (d < bd) { bd = d; b = f; } } return b; };
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const hitOne = (c, f, o) => G.hit(f, Object.assign({ src: c, el: EL, dir: dirTo(c.pos, f.pos) }, o));
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  const tgtList = (c, p, range) => (p.all ? foesOf(c) : alive(c.opp) ? [c.opp] : []).filter((f) => flatD(f.pos, c.pos) < range);
  const far = (c) => FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss');

  // ---------- poses do usuário ----------
  const PO = G.POSE;
  PO.uStance = { hips: [0, 0.25, 0], spine: [0.12], chest: [0.08, 0.15, 0], head: [-0.12, -0.2, 0], legL: [-0.35, 0, 0.12], shinL: [0.45], legR: [0.25, 0, -0.12], shinR: [0.35],
    armL: [-0.2, 0, 0.35], foreL: [-0.9], handL: [0.3], armR: [-0.75, 0, -0.25], foreR: [-0.35], handR: [0.6] }; // curvado, a mão da frente baixa espalhando a sombra
  PO.uSummon = { spine: [0.05], head: [0.05, 0, 0], legL: [-0.2, 0, 0.2], shinL: [0.3], legR: [0.15, 0, -0.2], shinR: [0.3],
    armL: [-1.2, 0, 0.25], foreL: [-1.0], handL: [0.2], armR: [-1.2, 0, -0.25], foreR: [-1.0], handR: [0.2] }; // mãos juntas num sinal (invocação)
  PO.uGrasp = { hips: [0, 0.25, 0], spine: [0.1], chest: [0, 0.3, 0], head: [-0.05, -0.25, 0], legL: [-0.3, 0, 0.1], shinL: [0.3], legR: [0.25, 0, -0.1], shinR: [0.2],
    armL: [-0.5, 0, 0.4], foreL: [-1.4], armR: [-1.6, 0, -0.05], foreR: [-0.1], handR: [-0.4] }; // braço estendido, mão aberta
  PO.uPull = { hips: [0, -0.2, 0], spine: [-0.15], chest: [-0.1, -0.35, 0], head: [-0.05, 0.2, 0], legL: [-0.1, 0, 0.1], shinL: [0.2], legR: [0.4, 0, -0.1], shinR: [0.4],
    armL: [-1.2, 0, 0.3], foreL: [-0.2], armR: [-0.6, 0, -0.3], foreR: [-2.0] }; // puxão
  PO.uVoid = { hips: [0, 0.05, 0], spine: [0.05], head: [0.1, 0, 0], legL: [-0.15, 0, 0.18], shinL: [0.25], legR: [0.15, 0, -0.18], shinR: [0.25],
    armL: [-1.0, 0, 0.5], foreL: [-1.2], handL: [-0.3], armR: [-1.0, 0, -0.5], foreR: [-1.2], handR: [-0.3] }; // mãos em concha segurando o vazio
  PO.uRise = { spine: [-0.1], chest: [-0.2, 0, 0], head: [-0.3, 0, 0], legL: [-0.1, 0, 0.15], legR: [0.1, 0, -0.15],
    armL: [-2.2, 0, 0.9], foreL: [-0.2], armR: [-2.2, 0, -0.9], foreR: [-0.2] }; // braços abertos para cima (levantem-se)
  PO.uClawUp = { hips: [0, 0.3, 0], spine: [0.02], chest: [-0.05, 0.45, 0], head: [-0.1, -0.3, 0], legL: [-0.3, 0, 0.1], shinL: [0.3], legR: [0.25, 0, -0.1], shinR: [0.3],
    armL: [-0.8, 0, 0.2], foreL: [-0.8], armR: [-2.4, 0, -0.7], foreR: [-0.6], handR: [0.2] };
  PO.uClaw = { hips: [0, -0.3, 0], spine: [0.15], chest: [0.15, -0.5, 0], head: [0, 0.3, 0], legL: [-0.5, 0, 0.1], shinL: [0.5], legR: [0.35, 0, -0.1], shinR: [0.4],
    armL: [-0.3, 0, 0.5], foreL: [-1.0], armR: [-1.4, 0, 0.4], foreR: [-0.3], handR: [0.4] };

  // ---------- voz grave ----------
  let voice;
  function pickVoice() {
    if (voice !== undefined || !window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return;
    voice = vs.find((v) => /^pt/i.test(v.lang) && /daniel|male|ricardo|antonio|felipe/i.test(v.name)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
  }
  let sayT = 0;
  G.umbraSay = (txt, rate = 0.9, force) => {
    const s = window.speechSynthesis;
    if (!s || !G.SFX.on) return;
    const now = performance.now(); if (!force && now - sayT < 2500) return; sayT = now;
    try {
      s.cancel(); pickVoice();
      const u = new SpeechSynthesisUtterance(txt);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'pt-BR';
      u.rate = rate; u.pitch = 0.45; u.volume = 1;
      s.speak(u);
    } catch (e) {}
  };

  // ======================================================================
  // EFEITOS BÁSICOS: poça de sombra, fumaça escura, tentáculos, garras, olhos
  // ======================================================================
  const murk = (p, n = 8, o = {}) => FX.smoke(p, n, Object.assign({ color: G.pick(DARKS), alpha: 0.72, size: 0.6, spread: 0.7, up: 0.8 }, o));
  const spark = (p, n = 4, o = {}) => { if (!low()) FX.glow(p, n, Object.assign({ color: COL, speed: 2.5, size: 0.2 }, o)); };
  G.umbraMurk = murk;
  // poça de sombra no chão (abre rápido, ondula e some)
  function puddle(p, r = 1.2, life = 0.8, o = {}) {
    const m = new T.Mesh(CIRC, new T.MeshBasicMaterial({ color: 0x030206, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.022 + Math.random() * 0.008, p.z);
    const a = o.alpha || 0.85, f = o.follow;
    FX.temp(m, life, (e, k) => {
      const el = k * e.max, s = r * Math.min(1, el / 0.15) * (1 + Math.sin(el * 9) * 0.03);
      m.scale.set(Math.max(0.001, s), Math.max(0.001, s), 1);
      m.material.opacity = a * Math.max(0, Math.min(1, (e.max - el) / 0.25));
      if (f) m.position.set(f.pos.x, m.position.y, f.pos.z);
    });
    if (!o.noRim) FX.ring(G.v3(p.x, 0.04, p.z), r * 0.3, r * 1.05, Math.min(0.5, life), { color: COL, alpha: 0.4 });
    return m;
  }
  G.umbraPuddle = puddle;
  // tentáculo de sombra: esferas numa curva que sai do chão e vai até o alvo (que pode se mexer)
  function tendrilFx(from, getTo, life = 0.6, o = {}) {
    const n = low() ? 7 : 12, r0 = o.r || 0.13;
    const g = new T.Group(), segs = [];
    for (let i = 0; i < n; i++) { const m = new T.Mesh(SPH, MD); g.add(m); segs.push(m); }
    const tip = new T.Mesh(SPH, MGL); g.add(tip);
    const side = new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1)).normalize().multiplyScalar(o.curl != null ? o.curl : 1.1);
    const ph = Math.random() * 6, a = from.clone(), b = new T.Vector3(), cp = new T.Vector3(), last = from.clone();
    const upd = (e, k) => {
      const to0 = typeof getTo === 'function' ? getTo() : getTo; if (to0) last.copy(to0);
      const to = last, el = k * e.max, ext = Math.max(0, Math.min(1, el / (o.grow || 0.16), (e.max - el) / 0.16));
      cp.copy(a).lerp(to, 0.5).add(side); cp.y = Math.max(a.y, to.y) + (o.arch != null ? o.arch : 1.3);
      const tt = el * 9;
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * ext, iu = 1 - u;
        b.set(iu * iu * a.x + 2 * iu * u * cp.x + u * u * to.x, iu * iu * a.y + 2 * iu * u * cp.y + u * u * to.y, iu * iu * a.z + 2 * iu * u * cp.z + u * u * to.z);
        const w = 0.07 * (1 - u);
        b.x += Math.sin(tt + i * 0.8 + ph) * w; b.z += Math.cos(tt * 0.9 + i * 0.7 + ph) * w;
        segs[i].position.copy(b);
        segs[i].scale.setScalar(ext > 0.01 ? Math.max(0.001, r0 * (1.3 - 0.9 * (i / (n - 1)))) : 0.001);
      }
      tip.position.copy(segs[n - 1].position); tip.scale.setScalar(Math.max(0.001, r0 * 2.2 * ext));
    };
    upd({ max: life }, 0);
    FX.temp(g, life, upd);
    return g;
  }
  G.umbraTendril = tendrilFx;
  // garras pretas varrendo na frente do usuário
  function clawFx(c, pt, o = {}) {
    const s = o.size || 1, g = new T.Group(), inner = new T.Group(); g.add(inner);
    for (let i = 0; i < 4; i++) {
      const f = new T.Mesh(CONE, MD); f.scale.set(0.07 * s, 0.95 * s, 0.07 * s); f.position.set((i - 1.5) * 0.17 * s, 0.5 * s, 0); f.rotation.set(Math.PI, 0, (i - 1.5) * 0.1); inner.add(f);
      if (!low()) { const gl = new T.Mesh(CONE, MGL); gl.scale.set(0.13 * s, 1.05 * s, 0.13 * s); gl.position.copy(f.position); gl.rotation.copy(f.rotation); inner.add(gl); }
    }
    g.position.copy(pt); g.rotation.order = 'YXZ'; g.rotation.y = c.yaw; g.rotation.x = -0.25;
    const dir = o.dir || 1;
    inner.scale.setScalar(0.001);
    FX.temp(g, 0.26, (e, k) => {
      inner.rotation.z = dir * (1.2 - 2.4 * G.E.out(Math.min(1, k * 1.6)));
      const sc = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1;
      inner.scale.setScalar(Math.max(0.001, sc));
    });
  }
  // par de olhos acesos na escuridão
  function eyesFx(p, life = 1.5, delay = 0, red) {
    const g = new T.Group(), mat = red ? MRED : MEYE;
    for (const s of [1, -1]) { const e = new T.Mesh(SPH, mat); e.scale.set(0.07, 0.03, 0.03); e.position.set(0.09 * s, 0, 0); g.add(e); }
    g.position.copy(p); if (FX.camera) g.lookAt(FX.camera.position);
    g.visible = false;
    const tot = life + delay;
    FX.temp(g, tot, (e, k) => {
      const el = k * tot, on = el > delay; g.visible = on; if (!on) return;
      const u = el - delay, blink = Math.abs(Math.sin(u * 1.7)) < 0.08 ? 0.1 : 1, open = Math.max(0, Math.min(1, u / 0.15, (life - u) / 0.2));
      g.scale.set(1, Math.max(0.05, open * blink), 1);
    });
  }
  // anéis escuros que fecham no corpo (selo da anulação)
  function sealFx(o, t) {
    const g = new T.Group();
    for (let i = 0; i < 3; i++) { const r = new T.Mesh(TOR, i === 1 ? MRIM : MD); r.rotation.x = Math.PI / 2 + G.rand(-0.4, 0.4); r.rotation.y = G.rand(-0.4, 0.4); r.position.y = 0.6 + i * 0.5; g.add(r); }
    FX.temp(g, Math.min(1.2, t), (e, k) => {
      g.position.copy(o.pos); const s = 1.6 - 1.0 * G.E.out(Math.min(1, k * 3));
      g.children.forEach((r, i) => { r.scale.setScalar(s * (0.6 + 0.12 * i)); r.rotation.z += 0.08; });
      g.visible = k < 0.95;
    });
  }
  // coluna de trevas que desce do céu
  function pillarFx(at, s = 1) {
    const g = new T.Group(), col = new T.Mesh(CYL, MD), gl = new T.Mesh(CYL, MWALL); g.add(col); g.add(gl);
    g.position.copy(at).setY(0);
    FX.temp(g, 0.45, (e, k) => { const w = 0.55 * s * (k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75); col.scale.set(Math.max(0.01, w), 16, Math.max(0.01, w)); gl.scale.set(Math.max(0.01, w * 1.6), 16, Math.max(0.01, w * 1.6)); });
    puddle(at, 1.4 * s, 0.7); murk(at.clone().setY(0.4), 8, { spread: 0.8, up: 2.5 }); FX.flash(at.clone().setY(1), COL, 1.4 * s, 0.15);
  }

  // ======================================================================
  // EFEITOS NOS ALVOS: corrosão, cura, anulação, cegueira, prisão
  // ======================================================================
  function rot(c, o, d) {
    if (!alive(o)) return;
    const t = d.t || 3, dps = d.dps || 8;
    o.addBuff('umRot', t, { acc: 0, tick: (f, dt, b) => {
      if (f.state === 'dead' || f.buffs.starGuard) return;
      b.acc += dt;
      if (!low() && Math.random() < 0.3) murk(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.7)), 1, { size: 0.35, up: 0.6, spread: 0.3 });
      if (b.acc >= 0.5) {
        b.acc = 0; const dm = dps * 0.5;
        f.hp -= dm; FX.text(f.pos.clone().setY(f.pos.y + 1.8), Math.round(dm) + '', 'umbra');
        if (c) c.chi = Math.min(c.maxChi, c.chi + 0.5);
        if (f.hp <= 0 && f.remote) f.hp = 1;
        if (f.hp <= 0) { f.hp = 0; f.die(G.fwd(f.yaw).multiplyScalar(-1), {}); }
      }
    } });
  }
  function heal(c, n, quiet) {
    if (!c || c.state === 'dead' || n <= 0) return;
    c.hp = Math.min(c.maxHp, c.hp + n);
    if (!quiet) FX.text(c.pos.clone().setY(c.pos.y + 2.1), '+' + Math.round(n), 'heal');
    spark(c.pos.clone().setY(c.pos.y + 1), 5, { color: PALE, speed: 1.5, grav: -2 });
  }
  // ANULAÇÃO: a escuridão engole o poder do alvo — golpes em recarga e (se strip) os buffs bons somem
  const GOOD = ['armor', 'power', 'speed', 'reflect', 'shieldHp', 'focus', 'float', 'vanish', 'mistform', 'smokeform', 'spiderSense', 'webArmor', 'symbiote', 'ironSpider',
    'starGuard', 'starCatch', 'starCounter', 'lapseOmen', 'lapseSight', 'hvDodge', 'hvRepel', 'hvRegen', 'umNull', 'umDevour', 'umDomain', 'umAura', 'umDive', 'umRegen'];
  function nullify(c, o, t, strip) {
    if (!alive(o)) return;
    for (const m of G.MOVELIST[o.el] || []) o.cds[m.id] = Math.max(o.cds[m.id] || 0, t);
    if (strip) {
      for (const k of GOOD) { const b = o.buffs[k]; if (!b) continue; delete o.buffs[k]; if (b.end) { try { b.end(o, b); } catch (e) {} } }
      if (G.HV && G.HV.owner === o && G.HVclear) G.HVclear();
    }
    o.addBuff('umSealed', t, {});
    FX.text(o.pos.clone().setY(o.pos.y + 2.5), 'PODER ANULADO!', 'crit');
    sealFx(o, t);
    G.SFX.play('umvoid', 0.7);
  }
  G.umbraNullify = nullify;
  function applyOn(c, o, p) {
    if (!p || !alive(o)) return;
    if (p.blind) { o.lblindUntil = Math.max(o.lblindUntil || 0, G.W.time + p.blind); o.sblindT = Math.max(o.sblindT || 0, p.blind); FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'CEGO!', 'miss'); }
    if (p.slow) o.slowT = Math.max(o.slowT, p.slow);
    if (p.root) { o.rootT = Math.max(o.rootT || 0, p.root); o.vel.x = 0; o.vel.z = 0; o.dash = null; }
    if (p.seal) nullify(c, o, p.seal, !!p.strip);
    if (p.drain) heal(c, p.drain);
    if (p.chiDrain) { const d = Math.min(o.chi, p.chiDrain); o.chi -= d; c.chi = Math.min(c.maxChi, c.chi + d); }
    if (p.dot) rot(c, o, p.dot);
  }
  // golpe num ponto: acerta todos os inimigos que estiverem ali
  function strikeAt(c, pt, p, from) {
    let res = false;
    for (const o of foesOf(c)) {
      if (G.bodyDist(o, pt) > (p.rad || 1.15)) continue;
      const r = G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.35, el: EL, ub: p.ub, minor: p.minor, dir: tv3.copy(o.pos).sub(from || c.pos).setY(0).clone(), pos: pt.clone() });
      if (ok(r)) applyOn(c, o, p);
      if (!res || res === 'block') res = r;
    }
    return res;
  }
  // salto pela sombra: afunda numa poça e sai em outra
  function shadowJump(c, to) {
    const from = c.pos.clone();
    puddle(from, 1.1, 0.6); murk(from.clone().setY(0.6), 10, { spread: 0.5, up: 1.5 });
    to.y = Math.max(0, c.pos.y); inArena(to);
    c.pos.copy(to); c.rig.root.position.copy(to); c.rig.resetChains();
    c.dash = null; c.vel.x = 0; c.vel.z = 0;
    puddle(to, 1.1, 0.7); murk(to.clone().setY(0.4), 10, { spread: 0.5, up: 2 });
    FX.ring(G.v3(to.x, 0.06, to.z), 0.2, 1.4, 0.3, { color: COL });
    G.SFX.play('umsink', 0.7);
  }
  G.umbraJump = shadowJump;

  // ======================================================================
  // GARRAS (combo e golpes corpo a corpo)
  // ======================================================================
  A.umStrike = (c, p) => {
    const n = p.n || 1, gap = p.gap || 0.15;
    const one = (i) => {
      if (c.state === 'dead') return;
      const last = i === n - 1, side = (i % 2 ? -1 : 1) * (p.flip ? -1 : 1);
      const pt = c.front(p.reach || 1.15, p.y || 1.1);
      if (p.kick) { murk(pt, 8, { dir: c.fwdV.multiplyScalar(3), size: 0.55 }); FX.ring(pt.clone(), 0.2, 1.4, 0.25, { vertical: c.fwdV, color: COL }); }
      else clawFx(c, pt, { size: (p.size || 1) * (last && p.heavy ? 1.3 : 1), dir: side });
      murk(pt, 5, { dir: c.fwdV.multiplyScalar(2), size: 0.45 });
      FX.arc(c.pos, p.reach || 1.15, 0, 2.1, pt.y, { color: COL, th: 0.035, life: 0.22, alpha: 0.85, tilt: side * 0.5, spin: 10 });
      const q = last ? p : Object.assign({}, p, { dmg: p.dmg2 || p.dmg, kb: 1, up: 0, heavy: false, blind: 0, seal: 0, dot: null, drain: 0, slow: 0 });
      const res = strikeAt(c, pt, q, c.pos);
      G.SFX.play(ok(res) && p.heavy && last ? 'heavy' : 'umslash', ok(res) ? 0.7 : 0.4);
      if (p.crack && last) {
        const gp = pt.clone().setY(0);
        FX.crack(gp, 2.6, 3); puddle(gp, 2.2, 1.1); FX.shake(0.35);
        for (let k = 0; k < (low() ? 4 : 8); k++) { const a = (k / 8) * 6.283; G.W.add(new Spike({ owner: c, at: gp.clone().add(G.v3(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4)), h: 1.3, w: 0.18, hold: 0.25, noHit: true, quiet: k > 0, tilt: a })); }
      }
    };
    for (let i = 0; i < n; i++) { if (i === 0) one(0); else G.W.later(i * gap, () => one(i), c); }
  };

  // ======================================================================
  // ESPINHOS que saem do chão
  // ======================================================================
  class Spike {
    constructor(o) {
      Object.assign(this, { h: 2.2, w: 0.26, wait: 0, hold: 0.35, dmg: 20, kb: 3, up: 8, rad: 0.9 }, o);
      this.pos = this.at.clone().setY(0); this.done = false; this.pud = false;
      const g = new T.Group(), m = new T.Mesh(CONE, MD); m.scale.set(this.w, this.h, this.w); g.add(m);
      if (!low()) { const gl = new T.Mesh(CONE, MGL); gl.scale.set(this.w * 1.6, this.h * 1.05, this.w * 1.6); g.add(gl); }
      g.position.copy(this.pos);
      if (this.tilt != null) { g.rotation.order = 'YXZ'; g.rotation.y = this.tilt; g.rotation.x = 0.45; }
      else g.rotation.set(G.rand(-0.22, 0.22), Math.random() * 6, G.rand(-0.22, 0.22));
      g.scale.set(1, 0.001, 1); g.visible = false;
      this.mesh = g;
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      const t = this.t - this.wait, rise = 0.08;
      if (!this.pud) { this.pud = true; this.mesh.visible = true; puddle(this.pos, this.w * 3.2, rise + this.hold + 0.35, { noRim: true }); }
      const k = t < rise ? G.E.out(t / rise) : t < rise + this.hold ? 1 : 1 - (t - rise - this.hold) / 0.22;
      if (k <= 0) return false;
      this.mesh.scale.set(1, Math.max(0.001, k), 1);
      if (!this.done && t >= rise * 0.6) {
        this.done = true;
        murk(this.pos.clone().setY(0.2), 4, { spread: 0.5 });
        spark(this.pos.clone().setY(this.h * 0.6), 3, { speed: 3 });
        if (!this.quiet) G.SFX.play('umspike', 0.5);
        if (!this.noHit) for (const f of foesOf(this.owner)) {
          if (this.set && this.set.has(f)) continue;
          if (flatD(f.pos, this.pos) < this.rad + 0.35 && f.pos.y < this.h) {
            if (this.set) this.set.add(f);
            const r = hitOne(this.owner, f, { dmg: this.dmg, kb: this.kb, up: this.up, heavy: this.heavy, stun: 0.5, dir: this.dir || dirTo(this.pos, f.pos), pos: f.pos.clone().setY(f.pos.y + 0.8) });
            if (ok(r) && this.fx) applyOn(this.owner, f, this.fx);
          }
        }
      }
      return true;
    }
  }
  A.umSpike = (c, p) => {
    const pat = p.pattern || 'line';
    if (pat === 'line') {
      const o = c.opp, d = o ? dirTo(c.pos, o.pos) : c.fwdV, n = p.n || 8, step = p.step || 1.15, set = new Set();
      for (let i = 0; i < n; i++) {
        const at = c.pos.clone().addScaledVector(d, 1.3 + i * step).setY(0); inArena(at);
        G.W.add(new Spike({ owner: c, at, wait: i * 0.045, h: 1.4 + i * 0.16, w: 0.22 + i * 0.015, dmg: p.dmg || 28, kb: p.kb || 3, up: p.up || 9, heavy: true, set, dir: d.clone(), quiet: i % 2 === 1, fx: p.fx }));
      }
      puddle(c.pos, 1.4, 0.8);
    } else {
      const tg = tgtList(c, p, p.range || 16);
      if (!tg.length) { far(c); return; }
      for (const o of tg) {
        const ctr = o.pos.clone().addScaledVector(o.vel, 0.25).setY(0); inArena(ctr);
        if (pat === 'under') {
          puddle(ctr, 1.8, 1.0); FX.marker(ctr, 1.6, 0.35, 0x1a0830);
          const set = new Set();
          G.W.add(new Spike({ owner: c, at: ctr, wait: 0.35, h: 3.2, w: 0.42, dmg: p.dmg || 30, up: p.up || 11, heavy: true, set, fx: p.fx }));
          for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; G.W.add(new Spike({ owner: c, at: ctr.clone().add(G.v3(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9)), wait: 0.38 + i * 0.02, h: 1.8, w: 0.2, tilt: a, dmg: p.dmg || 30, set, quiet: true })); }
        } else { // anéis de espinhos que fecham no alvo
          const waves = p.waves || 3, R = p.R || 3.2;
          puddle(ctr, R + 0.6, 0.6 + waves * 0.3);
          for (let w = 0; w < waves; w++) {
            const set = new Set(), r = R * (1 - w / waves) + 0.25, m = low() ? 6 : 10, lastW = w === waves - 1;
            for (let i = 0; i < m; i++) {
              const a = (i / m) * 6.283 + w * 0.3;
              G.W.add(new Spike({ owner: c, at: ctr.clone().add(G.v3(Math.sin(a) * r, 0, Math.cos(a) * r)), wait: 0.25 + w * 0.28, h: 1.6 + w * 0.5, w: 0.2, tilt: a + Math.PI, rad: lastW ? 1.7 : 1.0, dmg: p.dmg || 14, kb: 2, up: lastW ? 8 : 2, heavy: lastW, set, quiet: i > 0, dir: G.v3(-Math.sin(a), 0, -Math.cos(a)) }));
            }
          }
        }
      }
    }
    G.SFX.play('umdark', 0.6);
  };

  // ======================================================================
  // PROJÉTEIS: esfera umbral, lança espiral, crescente negro, flechas
  // ======================================================================
  function orbMesh(s) {
    const g = new T.Group();
    const core = new T.Mesh(SPH, MD); core.scale.setScalar(0.27 * s); g.add(core);
    const halo = new T.Mesh(SPH, MGL); halo.scale.setScalar(0.42 * s); g.add(halo);
    const rim = new T.Mesh(TOR, MRIM); rim.scale.setScalar(0.31 * s); g.add(rim);
    g.userData.rim = rim; return g;
  }
  function crescentMesh() {
    const g = new T.Group(), inner = new T.Group(); g.add(inner);
    inner.add(new T.Mesh(CRES, MD));
    const b = new T.Mesh(CRES, MACC2); b.scale.set(1.08, 1.08, 2.2); inner.add(b);
    inner.rotation.set(Math.PI / 2, 0, -0.05 * Math.PI); // arco deitado, com a barriga para a frente
    g.scale.setScalar(1.3);
    return g;
  }
  function arrowMesh() {
    const g = new T.Group();
    const a = new T.Mesh(CONE, MD); a.scale.set(0.035, 0.9, 0.035); a.rotation.x = Math.PI / 2; a.position.z = -0.45; g.add(a);
    const b = new T.Mesh(CONE, MACC2); b.scale.set(0.07, 0.95, 0.07); b.rotation.x = Math.PI / 2; b.position.z = -0.47; g.add(b);
    return g;
  }
  // campanha: o projétil também acerta os outros inimigos no caminho (G.Proj só olha owner.opp)
  function sideHits(q) {
    if (q.phase !== 'fly' || q.dead) return;
    const c = q.owner, o0 = c.opp;
    for (const f of foesOf(c)) {
      if (f === o0 || q.hitSet.has(f) || G.bodyDist(f, q.pos) >= q.r + 0.42) continue;
      q.hitSet.add(f);
      const vd = q.vel.clone().setY(0);
      const res = G.hit(f, { src: c, dmg: q.dmg, kb: q.kb, up: q.up, dir: vd.lengthSq() > 0.01 ? vd : null, heavy: q.heavy, stun: q.stun, el: EL, pos: q.pos.clone() });
      if (q.onHit) q.onHit(q, f, res);
      if (!q.pierce || res === 'block' || res === 'parry') { if (o0) q.hitSet.add(o0); q.die(); return; }
    }
  }
  function bolt(c, start, o) {
    if (!c.opp) return null; // G.Proj.launch mira no oponente
    const s = o.size || 1, m = o.mesh || orbMesh(s);
    const pr = new G.Proj(Object.assign({ owner: c, el: EL, phase: 'fly', pos: start, spd: 20, dmg: 18, kb: 3, up: 0.5, r: 0.3 * s, life: 2.2, lead: 0.3, stun: 0.35 }, o, { mesh: m }));
    pr.spinV.set(0, 0, 0);
    pr.vis = (q, dt) => {
      if (o.arrow || o.crescent) { q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); return; }
      const rim = q.mesh.userData.rim; if (rim && FX.camera) rim.quaternion.copy(FX.camera.quaternion);
      if (o.drill) q.mesh.rotation.z += (dt || 0.016) * 30;
    };
    pr.trail = (q) => {
      if (Math.random() < (low() ? 0.25 : 0.7)) murk(q.pos, 1, { size: 0.32 * s, up: 0.2, spread: 0.15 });
      if (o.drill) spark(q.pos, 2, { speed: 4, color: PALE });
      sideHits(q);
    };
    if (o.fx) pr.onHit = (q, f, res) => { if (ok(res)) applyOn(c, f, o.fx); };
    pr.onDie = (q) => { murk(q.pos, 8 * s, { spread: 0.6 * s }); FX.flash(q.pos, COL, 0.6 * s, 0.12); G.SFX.play('umdark', 0.35); if (o.onBurst) o.onBurst(q); };
    pr.launch(); G.W.add(pr);
    return pr;
  }
  A.umBolt = (c, p) => {
    const n = p.n || 1, spread = p.spread || 0.16, s = p.size || 1;
    const start = c.pos.clone().addScaledVector(c.fwdV, 0.7).setY(c.pos.y + 1.3);
    for (let i = 0; i < n; i++) bolt(c, start.clone(), { dmg: p.dmg || 20, kb: p.kb || 3, up: p.up || 0.5, ang: (i - (n - 1) / 2) * spread, spd: p.spd || 20, size: s, pierce: !!p.pierce, heavy: p.heavy, home: p.home != null ? p.home : 0.6, drill: p.drill, fx: p.fx, life: p.life || 2.2 });
    FX.flash(start, COL, 0.8 * s, 0.12); murk(start, 6, { size: 0.5 });
    if (p.drill) for (let k = 0; k < 3; k++) FX.ring(start.clone(), 0.2, 1.2 + k * 0.4, 0.3 + k * 0.08, { vertical: c.fwdV, color: COL });
    G.SFX.play('umdark', 0.7);
  };
  A.umCrescent = (c, p) => {
    const start = c.pos.clone().addScaledVector(c.fwdV, 0.8).setY(c.pos.y + 1.1);
    bolt(c, start, { mesh: crescentMesh(), crescent: true, dmg: p.dmg || 30, kb: p.kb || 6, up: p.up || 1, spd: p.spd || 24, r: 0.9, pierce: true, life: 1.4, lead: 0.2, fx: p.fx });
    FX.arc(c.pos, 1.2, 0, 2.4, c.pos.y + 1.1, { color: COL, th: 0.05, life: 0.25, alpha: 0.9, spin: 14 });
    G.SFX.play('umslash', 0.9);
  };

  // ======================================================================
  // FERAS DE SOMBRA: lobos, corvos, serpente, bocarra
  // ======================================================================
  function houndMesh(s) {
    const g = new T.Group(), b = new T.Group(); g.add(b);
    const P = (geo, mat, sx, sy, sz, x, y, z, par) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); (par || b).add(m); return m; };
    P(SPH, MD, 0.26, 0.24, 0.55, 0, 0.62, 0);
    P(SPH, MD, 0.27, 0.3, 0.3, 0, 0.7, 0.32);
    const head = new T.Group(); head.position.set(0, 0.92, 0.6); b.add(head);
    P(SPH, MD, 0.17, 0.16, 0.2, 0, 0, 0, head);
    P(CONE, MD, 0.09, 0.3, 0.09, 0, -0.04, 0.1, head).rotation.x = Math.PI / 2;
    const jaw = P(CONE, MD2, 0.07, 0.24, 0.06, 0, -0.09, 0.08, head); jaw.rotation.x = Math.PI / 2 + 0.25;
    for (const sx of [1, -1]) { P(CONE, MD, 0.05, 0.17, 0.05, 0.09 * sx, 0.1, -0.04, head).rotation.set(-0.3, 0, -0.25 * sx); P(SPH, MEYE, 0.035, 0.02, 0.02, 0.07 * sx, 0.04, 0.15, head); }
    const legs = [];
    for (const [x, z] of [[0.13, 0.36], [-0.13, 0.36], [0.13, -0.36], [-0.13, -0.36]]) { const piv = new T.Group(); piv.position.set(x, 0.6, z); P(BOX, MD, 0.08, 0.6, 0.09, 0, -0.3, 0, piv); b.add(piv); legs.push(piv); }
    P(CONE, MD, 0.06, 0.5, 0.06, 0, 0.72, -0.5).rotation.x = -2.2;
    if (!low()) P(SPH, MGL, 0.4, 0.4, 0.85, 0, 0.7, 0.1);
    g.scale.setScalar(s);
    Object.assign(g.userData, { legs, head, jaw, b });
    return g;
  }
  class Hound {
    constructor(o) {
      Object.assign(this, { spd: 13, bites: 3, dmg: 9, fin: 20, gap: 0.32, life: 4.5, size: 1 }, o);
      this.mesh = houndMesh(this.size); this.pos = this.at.clone().setY(0); inArena(this.pos);
      this.mesh.position.set(this.pos.x, -1.2 * this.size, this.pos.z);
      this.st = 'rise'; this.k = 0; this.bt = 0; this.n = 0; this.yaw = this.owner.yaw; this.ph = 0; this.lunge = 0;
      puddle(this.pos, 0.9 * this.size, 0.8); murk(this.pos.clone().setY(0.3), 8);
    }
    pick() {
      const fs = foesOf(this.owner); if (!fs.length) return null;
      if (this.tgt && fs.includes(this.tgt)) return this.tgt;
      return nearest(fs, this.pos);
    }
    sink() { if (this.st === 'sink') return; this.st = 'sink'; this.k = 0; puddle(this.pos, 0.9 * this.size, 0.6); murk(this.pos.clone().setY(0.4), 6); }
    update(dt) {
      this.t += dt;
      const m = this.mesh, U = m.userData, c = this.owner;
      if (c.state === 'dead' || this.t > this.life || !live()) this.sink();
      if (this.st === 'rise') { this.k += dt / 0.3; m.position.y = -1.2 * this.size * (1 - Math.min(1, this.k)); if (this.k >= 1) this.st = 'run'; }
      else if (this.st === 'sink') { this.k += dt / 0.35; m.position.y = -1.3 * this.size * Math.min(1, this.k); if (this.k >= 1) return false; }
      else {
        const o = (this.tgt = this.pick());
        if (!o) this.sink();
        else {
          const d = flatD(o.pos, this.pos), dir = dirTo(this.pos, o.pos);
          this.yaw = Math.atan2(dir.x, dir.z);
          if (d > 1.1 * this.size + 0.3) { this.pos.addScaledVector(dir, Math.min(this.spd * dt, d)); this.ph += dt * 18; }
          if (d < 1.5 * this.size + 0.5) { this.bt -= dt; if (this.bt <= 0) this.bite(o, dir); }
          if (!low() && Math.random() < 0.5) murk(this.pos.clone().setY(0.4 * this.size), 1, { size: 0.5 * this.size, up: 0.3 });
        }
        m.position.y = Math.abs(Math.sin(this.ph)) * 0.12 * this.size;
      }
      inArena(this.pos);
      m.position.x = this.pos.x; m.position.z = this.pos.z; m.rotation.y = this.yaw;
      U.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7; });
      this.lunge = Math.max(0, this.lunge - dt * 4);
      U.b.position.z = this.lunge * 0.6; U.jaw.rotation.x = Math.PI / 2 + 0.25 + this.lunge * 0.8;
      return true;
    }
    bite(o, dir) {
      this.bt = this.gap; this.n++; this.lunge = 1;
      const last = this.n >= this.bites, pt = o.pos.clone().setY(o.pos.y + 1);
      const r = hitOne(this.owner, o, { dmg: last ? this.fin : this.dmg, kb: last ? (this.kb || 7) : 1, up: last ? (this.up || 2) : 0, stun: 0.4, heavy: last && this.heavy, dir: dir.clone(), pos: pt });
      FX.flash(pt, COL, 0.6, 0.08); murk(pt, 4, { size: 0.4 }); G.SFX.play('umbite', 0.6);
      if (last && ok(r) && this.fx) applyOn(this.owner, o, this.fx);
      if (last) this.sink();
    }
  }
  A.umHound = (c, p) => {
    const n = p.n || 1, fs = foesOf(c);
    if (!fs.length) return;
    for (let i = 0; i < n; i++) {
      const side = n === 1 ? 1 : i - (n - 1) / 2;
      const at = c.pos.clone().addScaledVector(c.rightV, side * 1.3 + (n === 1 ? 0.9 : 0)).addScaledVector(c.fwdV, 0.6);
      const tgt = p.all ? fs[i % fs.length] : fs.includes(c.opp) ? c.opp : fs[0];
      G.W.later(i * 0.12, () => { if (c.state !== 'dead') G.W.add(new Hound({ owner: c, at, tgt, bites: p.bites || 3, dmg: p.dmg || 9, fin: p.fin || 20, size: p.size || 1, fx: p.fx, life: p.life || 4.5 })); }, c);
    }
    G.SFX.play('umhowl', 0.8);
  };
  // FERA DO ECLIPSE (suprema): um lobo gigante atravessa os inimigos várias vezes
  class Beast {
    constructor(o) {
      Object.assign(this, { passes: 3, dmg: 30, fin: 30, spd: 30, size: 3 }, o);
      this.mesh = houndMesh(this.size); this.mesh.visible = false; this.pos = new T.Vector3(); this.i = -1; this.next();
    }
    next() {
      this.i++;
      if (this.i >= this.passes) { this.done = true; return; }
      const fs = foesOf(this.owner), o = fs.length ? fs[this.i % fs.length] : null;
      const ctr = o ? o.pos.clone().setY(0) : this.owner.pos.clone().addScaledVector(this.owner.fwdV, 5).setY(0);
      const a = Math.random() * 6.283;
      this.a = ctr.clone().add(G.v3(-Math.sin(a) * 9, 0, -Math.cos(a) * 9)); this.b = ctr.clone().add(G.v3(Math.sin(a) * 9, 0, Math.cos(a) * 9));
      inArena(this.a, 1); inArena(this.b, 1);
      this.dir = this.b.clone().sub(this.a).setY(0); this.L = Math.max(2, this.dir.length()); this.dir.normalize();
      this.x = 0; this.set = new Set(); this.wait = 0.22;
      puddle(this.a, 2.5, 0.9); puddle(this.b, 2.5, 1.4);
      G.SFX.play('umhowl', 0.9);
    }
    update(dt) {
      this.t += dt;
      const c = this.owner, m = this.mesh, U = m.userData;
      if (this.done || c.state === 'dead' || !live()) {
        if (this.done && c.state !== 'dead') {
          const at = this.b || c.pos;
          FX.flash(at.clone().setY(1.5), COL, 6, 0.3); FX.ring(at.clone().setY(0.2), 0.5, 9, 0.6, { color: COL }); murk(at.clone().setY(0.6), 24, { spread: 3, up: 3 }); FX.shake(0.9); G.SFX.play('umimplode', 1);
          for (const f of foesOf(c)) if (flatD(f.pos, at) < 8) hitOne(c, f, { dmg: this.fin, kb: 14, up: 8, heavy: true, stun: 0.8, dir: dirTo(at, f.pos) });
        }
        return false;
      }
      if (this.wait > 0) { this.wait -= dt; m.visible = false; return true; }
      m.visible = true; this.x += this.spd * dt;
      const k = Math.min(1, this.x / this.L);
      this.pos.copy(this.a).addScaledVector(this.dir, Math.min(this.x, this.L));
      const sink = k < 0.12 ? k / 0.12 : k > 0.88 ? (1 - k) / 0.12 : 1;
      m.position.set(this.pos.x, -this.size * 1.2 * (1 - sink) + Math.abs(Math.sin(this.t * 14)) * 0.3, this.pos.z);
      m.rotation.y = Math.atan2(this.dir.x, this.dir.z);
      U.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.t * 16 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.8; });
      U.jaw.rotation.x = Math.PI / 2 + 0.6;
      if (Math.random() < (low() ? 0.3 : 0.8)) murk(this.pos.clone().setY(1.5), 2, { size: 1.1, spread: 1.2, up: 1 });
      if (Math.random() < 0.5) FX.dust(this.pos, 2, { spread: 1.5, color: 0x2a2030 });
      for (const f of foesOf(c)) {
        if (this.set.has(f) || flatD(f.pos, this.pos) > 1.0 * this.size) continue;
        this.set.add(f);
        hitOne(c, f, { dmg: this.dmg, kb: 14, up: 7, heavy: true, stun: 0.7, dir: this.dir.clone() });
        FX.flash(f.pos.clone().setY(1), COL, 1.6, 0.12); FX.shake(0.5); G.SFX.play('umbite', 1);
      }
      if (k >= 1) this.next();
      return true;
    }
  }
  A.umBeast = (c, p) => {
    G.umbraSay('Fera do eclipse!', 0.85, true);
    FX.screen('rgba(20,0,40,.75)', 0.6);
    G.W.add(new Veil({ owner: c, dur: (p.passes || 3) * 0.95 + 0.8, a: 0.5 }));
    G.W.add(new Beast(Object.assign({ owner: c }, p)));
  };

  // CORVOS que mergulham no alvo
  function birdMesh() {
    const g = new T.Group(), U = g.userData;
    const P = (geo, mat, sx, sy, sz, x, y, z, par) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); (par || g).add(m); return m; };
    P(SPH, MD, 0.09, 0.08, 0.22, 0, 0, 0);
    P(SPH, MD, 0.075, 0.075, 0.075, 0, 0.04, 0.18);
    P(CONE, MD2, 0.025, 0.12, 0.025, 0, 0.03, 0.22).rotation.x = Math.PI / 2;
    for (const s of [1, -1]) P(SPH, MEYE, 0.015, 0.015, 0.015, 0.035 * s, 0.07, 0.22);
    P(BOX, MD, 0.12, 0.012, 0.12, 0, 0, -0.24);
    for (const s of [1, -1]) { const piv = new T.Group(); piv.position.set(0.06 * s, 0.02, 0); g.add(piv); P(BOX, MD, 0.42, 0.012, 0.16, 0.21 * s, 0, 0, piv); U[s > 0 ? 'wL' : 'wR'] = piv; }
    if (!low()) P(SPH, MGL, 0.2, 0.15, 0.3, 0, 0, 0);
    return g;
  }
  class Raven {
    constructor(o) {
      Object.assign(this, { dur: 0.55, dmg: 7, wait: 0 }, o);
      this.mesh = birdMesh(); this.mesh.scale.setScalar(this.size || 1.3); this.mesh.visible = false;
      this.pos = this.from.clone(); this.mesh.position.copy(this.pos);
      this.ctrl = this.from.clone().lerp(this.tgt.pos, 0.5).add(G.v3(G.rand(-3, 3), G.rand(2, 4), G.rand(-3, 3)));
      this.end = this.tgt.pos.clone().setY(this.tgt.pos.y + 1.1);
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      const m = this.mesh, U = m.userData, o = this.tgt, k = (this.t - this.wait) / this.dur;
      if (!m.visible) { m.visible = true; G.SFX.play('umcaw', 0.35); murk(this.from, 3, { size: 0.4 }); }
      if (alive(o)) this.end.set(o.pos.x, o.pos.y + 1.1, o.pos.z);
      const u = Math.min(1, k), iu = 1 - u, f = this.from, cp = this.ctrl, e = this.end;
      tv2.copy(m.position);
      m.position.set(iu * iu * f.x + 2 * iu * u * cp.x + u * u * e.x, iu * iu * f.y + 2 * iu * u * cp.y + u * u * e.y, iu * iu * f.z + 2 * iu * u * cp.z + u * u * e.z);
      tv2.subVectors(m.position, tv2); if (tv2.lengthSq() > 1e-6) m.lookAt(tv2.add(m.position));
      this.pos.copy(m.position);
      const fl = Math.sin(this.t * 38) * 0.9; U.wL.rotation.z = fl; U.wR.rotation.z = -fl;
      if (!low() && Math.random() < 0.5) murk(m.position, 1, { size: 0.25, up: 0.1, spread: 0.1 });
      if (k >= 1) {
        if (alive(o) && G.bodyDist(o, e) < 1.6) { const r = hitOne(this.owner, o, { dmg: this.dmg, kb: 1, up: 0, stun: 0.3, minor: !this.last, pos: e.clone() }); if (ok(r) && this.fx) applyOn(this.owner, o, this.fx); }
        FX.flash(e, COL, 0.5, 0.1); murk(e, 5, { size: 0.45 }); spark(e, 4);
        return false;
      }
      return true;
    }
  }
  A.umBird = (c, p) => {
    const n = low() ? Math.ceil((p.n || 7) / 2) : p.n || 7;
    const tg = foesOf(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 20));
    if (!tg.length) { far(c); return; }
    const main = tg.includes(c.opp) ? c.opp : tg[0];
    for (let i = 0; i < n; i++) {
      const o = p.all ? tg[i % tg.length] : i % 3 === 2 && tg.length > 1 ? tg[((i / 3) | 0) % tg.length] : main;
      const from = c.pos.clone().add(G.v3(G.rand(-1.5, 1.5), G.rand(1.6, 2.6), G.rand(-1.5, 1.5)));
      const last = i === n - 1;
      G.W.add(new Raven({ owner: c, from, tgt: o, wait: i * (p.gap || 0.07), dmg: p.dmg || 7, dur: G.rand(0.45, 0.65), last, fx: last && p.blind ? { blind: p.blind } : null }));
    }
    murk(c.pos.clone().setY(1.5), 14, { spread: 1.4, up: 1.5 });
    G.SFX.play('umcaw', 0.8);
  };

  // SERPENTE DO ABISMO: sobe girando debaixo do alvo, faz um arco e despenca em cima dele
  class Serpent {
    constructor(o) {
      Object.assign(this, { wait: 0.45, H: 4.2, size: 1, dmg1: 18, dmg: 32 }, o);
      this.n = low() ? 10 : 16;
      this.pos = this.at.clone().setY(0); this.side = new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1)).normalize();
      const g = new T.Group(); this.segs = [];
      for (let i = 0; i < this.n; i++) { const m = new T.Mesh(SPH, i % 3 === 1 ? MD2 : MD); g.add(m); this.segs.push(m); }
      const h = new T.Group(); g.add(h); this.head = h;
      const P = (geo, mat, sx, sy, sz, x, y, z) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); h.add(m); return m; };
      P(SPH, MD, 0.36, 0.3, 0.5, 0, 0, 0);
      this.jawU = P(CONE, MD, 0.22, 0.6, 0.12, 0, 0.06, 0.2);
      this.jawL = P(CONE, MD2, 0.18, 0.5, 0.1, 0, -0.1, 0.2);
      for (const s of [1, -1]) { P(SPH, MEYE, 0.06, 0.035, 0.04, 0.2 * s, 0.12, 0.28); P(CONE, MD, 0.05, 0.4, 0.05, 0.16 * s, 0.22, -0.2).rotation.x = -0.9; }
      if (!low()) P(SPH, MGL, 0.55, 0.45, 0.7, 0, 0, 0.05);
      g.visible = false; this.mesh = g; this.hit1 = false; this.hit2 = false;
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      const t = this.t - this.wait, c = this.owner;
      if (!this.mesh.visible) { this.mesh.visible = true; G.SFX.play('umrise', 0.8); FX.flash(this.pos.clone().setY(0.5), COL, 1.5, 0.15); murk(this.pos.clone().setY(0.3), 14, { spread: 1.2, up: 3 }); }
      const H = this.H * this.size, n = this.n, ext = G.E.out(Math.min(1, t / 0.28));
      const b = t < 0.3 ? 0 : G.E.io(Math.min(1, (t - 0.3) / 0.32));
      const sink = t > 0.8 ? Math.min(1, (t - 0.8) / 0.35) : 0;
      if (sink >= 1) return false;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), su = Math.sin(u * Math.PI);
        const ux = this.pos.x + Math.sin(u * 7 + t * 8) * 0.35 * (1 - u), uy = u * H * ext, uz = this.pos.z + Math.cos(u * 7 + t * 8) * 0.35 * (1 - u);
        const bx = this.pos.x + this.side.x * su * 2.4, by = su * H * 0.9, bz = this.pos.z + this.side.z * su * 2.4;
        this.segs[i].position.set(ux + (bx - ux) * b, uy + (by - uy) * b - sink * H, uz + (bz - uz) * b);
        this.segs[i].scale.setScalar((0.42 - 0.24 * u) * this.size);
      }
      const hp = this.segs[n - 1].position, pp = this.segs[n - 2].position;
      this.head.position.copy(hp); this.head.scale.setScalar(this.size * 1.1);
      tv.copy(hp).multiplyScalar(2).sub(pp); if (tv.distanceToSquared(hp) > 1e-6) this.head.lookAt(tv);
      const open = t < 0.58 ? 0.55 : 0.05;
      this.jawU.rotation.x = Math.PI / 2 - 0.2 - open * 0.4; this.jawL.rotation.x = Math.PI / 2 + 0.3 + open * 0.6;
      if (!this.hit1 && t >= 0.08) {
        this.hit1 = true;
        FX.ring(this.pos.clone().setY(0.15), 0.3, 2.4, 0.35, { color: COL });
        for (const f of foesOf(c)) if (flatD(f.pos, this.pos) < 1.5 * this.size && f.pos.y < 3) hitOne(c, f, { dmg: this.dmg1, kb: 0.5, up: 13, stun: 1.0, heavy: true, dir: null });
      }
      if (!this.hit2 && t >= 0.6) {
        this.hit2 = true;
        const at = this.pos;
        FX.flash(at.clone().setY(0.6), COL, 2.2, 0.18); FX.crack(at, 2.6, 3); puddle(at, 2.4, 0.9); murk(at.clone().setY(0.3), 16, { spread: 1.6, up: 2 }); FX.shake(0.55); G.SFX.play('boom', 0.8);
        for (const f of foesOf(c)) if (flatD(f.pos, at) < 2.2 * this.size && f.pos.y < 4) { const r = hitOne(c, f, { dmg: this.dmg, kb: 5, up: 3, heavy: true, stun: 0.8, dir: dirTo(at, f.pos) }); if (ok(r) && this.fx) applyOn(c, f, this.fx); }
      }
      return true;
    }
  }
  A.umSerpent = (c, p) => {
    const tg = tgtList(c, p, p.range || 15);
    if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const at = o.pos.clone().addScaledVector(o.vel, 0.3).setY(0); inArena(at);
      puddle(at, 1.8, 1.4); FX.marker(at, 1.6, 0.45, 0x1a0830);
      G.W.add(new Serpent({ owner: c, at, dmg1: p.dmg1 || 18, dmg: p.dmg || 32, size: p.size || 1, fx: p.fx }));
    }
    G.SFX.play('umdark', 0.7);
  };

  // BOCARRA DA NOITE: presas sobem em volta do alvo, fecham, ele é engolido e depois cuspido
  class Maw {
    constructor(o) {
      Object.assign(this, { wait: 0.3, R: 1.7, t1: 1.1, dmg1: 10, dmg: 46 }, o);
      this.pos = this.at.clone().setY(0);
      const g = new T.Group(); this.fangs = [];
      const n = low() ? 8 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283, piv = new T.Group(); piv.position.set(Math.sin(a) * this.R, 0, Math.cos(a) * this.R); piv.rotation.order = 'YXZ'; piv.rotation.y = a + Math.PI; g.add(piv);
        const f = new T.Mesh(CONE, MD); f.scale.set(0.2, 2.4, 0.2); piv.add(f);
        if (!low()) { const gl = new T.Mesh(CONE, MGL); gl.scale.set(0.32, 2.5, 0.32); piv.add(gl); }
        this.fangs.push(piv);
      }
      this.dome = new T.Mesh(HEMI, MD); g.add(this.dome); this.dome.scale.setScalar(0.001);
      g.position.copy(this.pos); g.visible = false; this.mesh = g; this.vic = [];
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      const t = this.t - this.wait, g = this.mesh, c = this.owner;
      if (!g.visible) { g.visible = true; G.SFX.play('umrise', 0.8); murk(this.pos.clone().setY(0.4), 14, { spread: this.R, up: 2.5 }); }
      const rise = Math.min(1, t / 0.18), close = t < 0.2 ? 0 : Math.min(1, (t - 0.2) / 0.14);
      const end = this.t1 + 0.35, out = t > end ? Math.min(1, (t - end) / 0.3) : 0;
      for (const f of this.fangs) { f.scale.set(1, Math.max(0.001, rise * (1 - out)), 1); f.rotation.x = 0.1 + 0.85 * G.E.in(close) * (1 - out); }
      const ds = close * (1 - out) * this.R * 1.05; this.dome.scale.set(Math.max(0.001, ds), Math.max(0.001, ds * 1.2), Math.max(0.001, ds));
      if (!this.bit && close >= 1) {
        this.bit = true; FX.shake(0.4); G.SFX.play('umbite', 1);
        for (const f of foesOf(c)) {
          if (flatD(f.pos, this.pos) > this.R + 0.3 || f.pos.y > 2.5) continue;
          const r = hitOne(c, f, { dmg: this.dmg1, kb: 0, up: 0, stun: this.t1 + 0.3, dir: null });
          if (!ok(r) || f.boss) continue;
          this.vic.push(f);
          f.pos.x = this.pos.x; f.pos.z = this.pos.z; f.vel.set(0, 0, 0); f.dash = null;
          f.rootT = Math.max(f.rootT || 0, this.t1 + 0.3); f.rig.setVisible(false);
          f.addBuff('umSwallow', this.t1 + 0.5, { end: (ff) => { if (!ff.hidden && ff.state !== 'dead') ff.rig.setVisible(true); } });
          rot(c, f, { t: this.t1, dps: 14 });
          FX.text(f.pos.clone().setY(2.6), 'DEVORADO!', 'crit');
        }
      }
      if (this.bit && !this.spat && t >= end) {
        this.spat = true;
        FX.flash(this.pos.clone().setY(1), COL, 3, 0.2); murk(this.pos.clone().setY(1), 22, { spread: 1.6, up: 3 }); FX.ring(this.pos.clone().setY(0.3), 0.4, 4, 0.4, { color: COL }); FX.shake(0.6); G.SFX.play('boom', 0.9);
        for (const f of this.vic) {
          const b = f.buffs.umSwallow; if (b) { delete f.buffs.umSwallow; if (b.end) b.end(f, b); }
          if (alive(f)) { const a = Math.random() * 6.283; hitOne(c, f, { dmg: this.dmg, kb: 6, up: 11, heavy: true, stun: 0.8, dir: G.v3(Math.sin(a), 0, Math.cos(a)) }); }
        }
      }
      if (out >= 1) return false;
      return true;
    }
    cleanup() { for (const f of this.vic) { const b = f.buffs && f.buffs.umSwallow; if (b) { delete f.buffs.umSwallow; if (b.end) b.end(f, b); } } }
  }
  A.umMaw = (c, p) => {
    const tg = tgtList(c, p, p.range || 13);
    if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const at = o.pos.clone().addScaledVector(o.vel, 0.2).setY(0); inArena(at);
      puddle(at, 2.2, 2.0); FX.marker(at, 1.9, 0.3, 0x1a0830);
      G.W.add(new Maw({ owner: c, at, dmg1: p.dmg1 || 10, dmg: p.dmg || 46, t1: p.t || 1.1 }));
    }
    G.SFX.play('umdark', 0.8);
  };

  // ======================================================================
  // SOLDADOS DAS SOMBRAS (erguem-se da sombra e lutam sozinhos)
  // ======================================================================
  function soldierMesh(kind) {
    const g = new T.Group(), U = g.userData;
    const P = (geo, mat, sx, sy, sz, x, y, z, par) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); (par || g).add(m); return m; };
    const eyeM = kind === 'general' ? MRED : MEYE;
    P(SPH, MD, 0.23, 0.36, 0.17, 0, 1.28, 0);
    P(SPH, MD, 0.2, 0.14, 0.15, 0, 0.94, 0);
    U.head = new T.Group(); U.head.position.set(0, 1.74, 0); g.add(U.head);
    P(SPH, MD, 0.14, 0.15, 0.14, 0, 0, 0, U.head);
    for (const s of [1, -1]) P(SPH, eyeM, 0.035, 0.015, 0.02, 0.05 * s, 0.01, 0.12, U.head);
    if (kind !== 'shade') {
      P(CONE, MD, 0.05, 0.24, 0.05, 0, 0.1, -0.02, U.head).rotation.x = -0.3;
      for (const s of [1, -1]) P(CONE, MD, 0.03, 0.18, 0.03, 0.09 * s, 0.07, 0, U.head).rotation.z = -0.5 * s;
      for (const s of [1, -1]) P(SPH, MD2, 0.12, 0.09, 0.13, 0.3 * s, 1.52, 0);
      U.cape = P(BOX, MD2, 0.48, 1.0, 0.03, 0, 1.0, -0.19); U.cape.rotation.x = 0.12;
    }
    if (kind === 'general') for (let i = 0; i < 5; i++) P(CONE, MD2, 0.025, 0.16, 0.025, (i - 2) * 0.055, 0.13, 0.04, U.head).rotation.z = (i - 2) * -0.2;
    const limb = (x, y, len, w) => { const piv = new T.Group(); piv.position.set(x, y, 0); g.add(piv); P(BOX, MD, w, len, w, 0, -len / 2, 0, piv); return piv; };
    U.armL = limb(0.3, 1.5, 0.62, 0.09); U.armR = limb(-0.3, 1.5, 0.62, 0.09);
    U.legL = limb(0.11, 0.9, 0.9, 0.11); U.legR = limb(-0.11, 0.9, 0.9, 0.11);
    if (kind === 'knight' || kind === 'general' || kind === 'guard') { P(BOX, MD, 0.05, 1.05, 0.12, 0, -1.0, 0.0, U.armR); if (!low()) P(BOX, MACC2, 0.08, 1.1, 0.16, 0, -1.0, 0.0, U.armR); }
    if (kind === 'guard') P(BOX, MD2, 0.06, 0.6, 0.45, 0.05, -0.5, 0.1, U.armL); // escudo
    if (kind === 'archer') { const bw = P(BOW, MACC2, 1, 1, 1, 0, -0.62, 0.05, U.armL); bw.rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.45); }
    if (kind === 'giant') { P(CONE, MD, 0.22, 1.2, 0.22, 0, -1.7, 0.1, U.armR); if (!low()) P(SPH, MACC2, 0.18, 0.18, 0.18, 0, -1.6, 0.1, U.armR); }
    if (!low()) P(SPH, MGL, 0.42, 0.95, 0.38, 0, 1.15, 0);
    return g;
  }
  const KIND = {
    knight: { size: 1, spd: 6.5, dmg: 13, cd: 0.85, reach: 1.7 },
    guard: { size: 1, spd: 7, dmg: 12, cd: 0.8, reach: 1.7 },
    general: { size: 1.3, spd: 6.5, dmg: 18, cd: 0.9, reach: 2.0 },
    archer: { size: 0.95, spd: 5.5, dmg: 10, cd: 1.15, reach: 9 },
    giant: { size: 2.1, spd: 4, dmg: 30, cd: 1.5, reach: 2.8 },
    shade: { size: 1, spd: 0, dmg: 0, cd: 9, reach: 0 },
  };
  class Soldier {
    constructor(o) {
      Object.assign(this, { kind: 'knight', life: 7 }, KIND[o.kind || 'knight'], o);
      this.umSummon = this.kind !== 'shade';
      this.mesh = soldierMesh(this.kind); this.mesh.scale.setScalar(this.size);
      this.pos = this.at.clone().setY(0); inArena(this.pos);
      if (this.yaw == null) this.yaw = this.owner.yaw;
      this.st = 'rise'; this.k = 0; this.acd = 0.25 + Math.random() * 0.3; this.ph = 0; this.swing = 0; this.walk = 0; this.aimK = 0;
      this.mesh.position.set(this.pos.x, -2 * this.size, this.pos.z); this.mesh.rotation.y = this.yaw;
      puddle(this.pos, 0.9 * this.size, 1.1); murk(this.pos.clone().setY(0.3), 8, { spread: 0.6 * this.size, up: 2 });
      if (!this.quiet) G.SFX.play('umrise', 0.55);
    }
    sink() { if (this.st === 'sink') return; this.st = 'sink'; this.k = 0; puddle(this.pos, 0.9 * this.size, 0.8); murk(this.pos.clone().setY(0.5), 6); }
    update(dt) {
      this.t += dt;
      const c = this.owner, m = this.mesh, U = m.userData;
      if (c.state === 'dead' || this.t > this.life || !live()) this.sink();
      this.swing = Math.max(0, this.swing - dt * 3.2);
      if (this.st === 'rise') { this.k += dt / 0.45; m.position.y = -2 * this.size * (1 - G.E.out(Math.min(1, this.k))); if (this.k >= 1) this.st = 'fight'; }
      else if (this.st === 'sink') { this.k += dt / 0.4; m.position.y = -2.1 * this.size * G.E.in(Math.min(1, this.k)); if (this.k >= 1) return false; }
      else if (!this.idle) this.think(dt);
      if (this.st === 'fight') m.position.y = 0;
      m.position.x = this.pos.x; m.position.z = this.pos.z;
      m.rotation.y += G.angDiff(m.rotation.y, this.yaw) * Math.min(1, dt * 12);
      const sw = Math.sin(this.ph) * 0.6 * this.walk;
      U.legL.rotation.x = sw; U.legR.rotation.x = -sw; U.armL.rotation.x = -sw * 0.6;
      if (this.swing > 0) { const u = 1 - this.swing; U.armR.rotation.x = u < 0.35 ? -2.6 * (u / 0.35) : -2.6 + 3.0 * ((u - 0.35) / 0.65); }
      else U.armR.rotation.x = sw * 0.6;
      if (this.kind === 'archer') U.armL.rotation.x = -1.4 * this.aimK;
      if (U.cape) U.cape.rotation.x = 0.12 + this.walk * 0.25;
      if (!low() && Math.random() < 0.2) murk(this.pos.clone().setY(0.15), 1, { size: 0.5 * this.size, up: 0.3, spread: 0.3 });
      return true;
    }
    think(dt) {
      const c = this.owner, fs = foesOf(c);
      this.acd -= dt; this.walk = Math.max(0, this.walk - dt * 4);
      let o;
      if (this.kind === 'guard') o = nearest(fs.filter((f) => flatD(f.pos, c.pos) < 6), this.pos);
      else o = this.tgt && fs.includes(this.tgt) ? this.tgt : nearest(fs, this.pos);
      this.tgt = o;
      if (!o) { // volta para perto do dono
        const home = c.pos.clone().addScaledVector(c.rightV, (this.slot || 1) * 1.6).addScaledVector(c.fwdV, -0.6);
        this.stepTo(home, dt, 1.2, true); return;
      }
      const d = flatD(o.pos, this.pos), dir = dirTo(this.pos, o.pos);
      this.yaw = Math.atan2(dir.x, dir.z);
      if (this.kind === 'archer') {
        if (d < 6) this.stepTo(this.pos.clone().addScaledVector(dir, -3), dt, 0.1);
        else if (d > 12) this.stepTo(o.pos, dt, 9);
        this.aimK = Math.min(1, this.aimK + dt * 3);
        if (this.acd <= 0 && d < 16) this.shoot(o);
        return;
      }
      if (d > this.reach * 0.85) this.stepTo(o.pos, dt, this.reach * 0.8);
      else if (this.acd <= 0) this.attack(o);
    }
    stepTo(p, dt, stop, face) {
      const d = flatD(p, this.pos); if (d <= stop) return;
      const dir = dirTo(this.pos, p); this.pos.addScaledVector(dir, Math.min(d - stop, this.spd * dt)); inArena(this.pos);
      this.ph += (dt * this.spd * 1.6) / this.size; this.walk = 1;
      if (face) this.yaw = Math.atan2(dir.x, dir.z);
    }
    attack(o) {
      this.acd = this.cd; this.swing = 1;
      const c = this.owner;
      G.W.later(0.15, () => {
        if (this.dead || this.st !== 'fight') return;
        const d0 = dirTo(this.pos, this.tgt ? this.tgt.pos : o.pos);
        if (this.kind === 'giant') {
          const at = this.pos.clone().addScaledVector(d0, 1.6 * this.size * 0.6).setY(0);
          FX.crack(at, 3, 2.5); puddle(at, 2.4, 0.8); murk(at.clone().setY(0.3), 12, { spread: 1.4 }); FX.ring(at.clone().setY(0.1), 0.4, 3.4, 0.35, { color: COL }); FX.shake(0.4); G.SFX.play('heavy', 0.7);
          for (const f of foesOf(c)) if (flatD(f.pos, at) < 2.8 && f.pos.y < 2.5) hitOne(c, f, { dmg: this.dmg, kb: 8, up: 7, heavy: true, stun: 0.6, dir: dirTo(this.pos, f.pos) });
        } else {
          const pt = this.pos.clone().addScaledVector(d0, 1.0 * this.size).setY(1.1 * this.size);
          FX.arc(this.pos, 1.1 * this.size, 0, 2, pt.y, { color: COL, th: 0.04, life: 0.2, alpha: 0.9, tilt: 0.5, spin: 12 });
          let any = false;
          for (const f of foesOf(c)) if (G.bodyDist(f, pt) < 1.25 * this.size) { const r = hitOne(c, f, { dmg: this.dmg, kb: this.kind === 'general' ? 9 : 4, up: 1, stun: 0.4, heavy: this.kind === 'general', dir: d0.clone(), pos: pt.clone() }); any = any || ok(r); }
          G.SFX.play(any ? 'umslash' : 'whoosh', 0.45);
        }
      }, c);
    }
    shoot(o) {
      this.acd = this.cd; this.aimK = 0;
      const c = this.owner, start = this.pos.clone().setY(1.4 * this.size).addScaledVector(dirTo(this.pos, o.pos), 0.5);
      bolt(c, start, { mesh: arrowMesh(), arrow: true, aimPoint: o.pos.clone().setY(o.pos.y + 1).addScaledVector(o.vel, 0.2), dmg: this.dmg, kb: 2, up: 0.3, spd: 30, r: 0.22, life: 1.2, home: 0, stun: 0.3 });
    }
  }
  const summonsOf = (c) => G.W.ents.filter((e) => e.umSummon && e.owner === c && !e.dead && e.st === 'fight');
  G.umbraSummons = summonsOf;
  function shadeFx(pos, yaw, life, o = {}) {
    const g = soldierMesh('shade'), s0 = o.size || 1;
    g.position.copy(pos); g.rotation.y = yaw; g.scale.setScalar(s0);
    FX.temp(g, life, (e, k) => {
      const el = k * e.max, h = Math.min(1, el / 0.2, (e.max - el) / 0.2);
      g.position.y = pos.y - 2 * s0 * (1 - G.E.out(Math.max(0, h)));
      if (o.upd) o.upd(g, el, k);
    });
    return g;
  }
  A.umSoldier = (c, p) => {
    const kinds = p.kinds || ['knight'];
    kinds.forEach((k, i) => {
      const side = kinds.length === 1 ? 1 : (i % 2 ? -1 : 1) * (1 + Math.floor(i / 2) * 0.8);
      const at = c.pos.clone().addScaledVector(c.rightV, side * (k === 'giant' ? 2.4 : 1.5)).addScaledVector(c.fwdV, k === 'archer' ? -0.8 : 0.8);
      G.W.later(i * 0.12, () => { if (c.state !== 'dead') G.W.add(new Soldier({ owner: c, kind: k, at, life: p.life || 7, slot: side, yaw: c.yaw, quiet: i > 0 })); }, c);
    });
    puddle(c.pos, 2.2, 1.0); murk(c.pos.clone().setY(0.3), 10, { spread: 1.5 });
    G.SFX.play('umrise', 0.8);
  };

  // ======================================================================
  // BURACOS NEGROS: atração, devorar projéteis, implosão; horizonte de eventos
  // ======================================================================
  function holeMesh() {
    const g = new T.Group(), U = g.userData;
    U.core = new T.Mesh(SPH, MD); g.add(U.core);
    U.halo = new T.Mesh(SPH, MHALO); g.add(U.halo);
    U.ring = new T.Mesh(TOR, MRIM); g.add(U.ring);
    U.disk = new T.Mesh(DISK, MACC); U.disk.rotation.x = -Math.PI / 2 + 0.35; g.add(U.disk);
    U.disk2 = new T.Mesh(DISK, MACC2); U.disk2.rotation.x = -Math.PI / 2 + 0.35; U.disk2.scale.setScalar(1.25); g.add(U.disk2);
    return g;
  }
  class Hole {
    constructor(o) {
      Object.assign(this, { R: 0.7, r: 6, dur: 2, pull: 8, dmg: 4, fin: 30, finR: 3, h: 1.4 }, o);
      this.pos = this.at.clone(); this.pos.y = this.h;
      this.mesh = holeMesh(); this.mesh.position.copy(this.pos); this.mesh.scale.setScalar(0.001);
      this.tk = new Map(); this.pacc = 0;
      FX.marker(this.at, this.r, this.dur, 0x12061e);
      G.SFX.play('umvoid', this.big ? 1 : 0.7);
    }
    update(dt) {
      this.t += dt;
      const g = this.mesh, U = g.userData, k = this.t / this.dur, c = this.owner;
      const grow = G.E.out(Math.min(1, this.t / 0.35)), shrink = k > 0.92 ? Math.max(0.05, 1 - (k - 0.92) / 0.08) : 1;
      g.scale.setScalar(Math.max(0.001, this.R * grow * shrink * (1 + Math.sin(this.t * 22) * 0.04)));
      U.halo.scale.setScalar(1.8 + Math.sin(this.t * 6) * 0.1);
      U.ring.scale.setScalar(1.12); if (FX.camera) U.ring.quaternion.copy(FX.camera.quaternion);
      U.disk.rotation.z += dt * 3.5; U.disk2.rotation.z -= dt * 5;
      // matéria espiralando para dentro
      this.pacc -= dt;
      while (this.pacc <= 0) {
        this.pacc += low() ? 0.06 : this.big ? 0.012 : 0.025;
        const a = Math.random() * 6.283, rr = this.r * G.rand(0.45, 1), p0 = G.v3(this.pos.x + Math.sin(a) * rr, G.rand(0.2, this.pos.y * 1.6), this.pos.z + Math.cos(a) * rr);
        const dir = tv2.copy(this.pos).sub(p0).normalize().multiplyScalar(rr * 1.5).add(G.v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(rr * 0.9));
        FX.glow(p0, 1, { color: G.pick([ACC, COL, PALE]), speed: 0.2, size: this.big ? 0.3 : 0.22, dir, life: 0.9, drag: 0.5 });
        if (!low() && Math.random() < 0.35) murk(p0, 1, { dir: tv2.copy(this.pos).sub(p0).multiplyScalar(0.8), size: 0.5, up: 0 });
      }
      // puxa os inimigos (nada escapa)
      const fs = foesOf(c);
      for (const f of fs) {
        const d = flatD(f.pos, this.pos); if (d > this.r || f.inv > 0) continue;
        if (d > 0.35) f.pos.addScaledVector(dirTo(f.pos, this.pos), Math.min(d - 0.3, this.pull * dt * (1.15 - (d / this.r) * 0.6)));
        f.slowT = Math.max(f.slowT, 0.25);
        if (d < this.R * 2 + 1.2) {
          const tt = (this.tk.get(f) || 0) - dt; this.tk.set(f, tt);
          if (tt <= 0) {
            this.tk.set(f, 0.3);
            hitOne(c, f, { dmg: this.dmg, kb: 0, up: 0, stun: 0.3, minor: true, dir: null, pos: f.pos.clone().setY(f.pos.y + 1) });
            if (!low()) FX.streak(f.pos.clone().setY(f.pos.y + 1), tv2.copy(this.pos).sub(f.pos).setY(0), 1.4, { speed: 6, life: 0.25, color: PALE, w: 2 });
          }
        }
      }
      // devora os projéteis inimigos (a escuridão anula poderes)
      for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === c || !fs.includes(e.owner)) continue;
        const d = e.pos.distanceTo(this.pos); if (d > this.r) continue;
        e.vel.lerp(tv2.copy(this.pos).sub(e.pos).normalize().multiplyScalar(Math.max(8, e.vel.length())), Math.min(1, dt * 4)); e.home = 0;
        if (d < this.R + 0.6) { FX.flash(e.pos, COL, 0.5, 0.1); e.die(); }
      }
      if (this.t >= this.dur) { this.implode(); return false; }
      return true;
    }
    implode() {
      const c = this.owner, p = this.pos.clone(), big = !!this.big;
      FX.ring(p.clone().setY(0.15), this.r, 0.3, 0.22, { color: COL, alpha: 0.8 });
      FX.flash(p, PALE, big ? 6 : 2.6, 0.22); FX.shake(big ? 1 : 0.55);
      G.SFX.play('umimplode', big ? 1 : 0.8);
      murk(p, big ? 30 : 16, { spread: big ? 3 : 1.6, up: 3, size: 0.9 });
      const fr = this.finR;
      G.W.later(0.12, () => { FX.ring(p.clone().setY(0.2), 0.3, fr + 3, 0.45, { color: COL }); FX.ring(p.clone().setY(0.25), 0.3, fr + 2, 0.5, { color: 0x050308, normal: true, alpha: 0.7 }); FX.crack(p.clone().setY(0), fr * 1.3, 3); }, c);
      for (const f of foesOf(c)) if (G.bodyDist(f, p) < fr + 0.6) { const r = hitOne(c, f, { dmg: this.fin, kb: big ? 16 : 12, up: big ? 9 : 7, heavy: true, stun: 0.8, dir: dirTo(p, f.pos) }); if (ok(r) && this.fx) applyOn(c, f, this.fx); }
    }
  }
  A.umVoid = (c, p) => {
    const mk = (at) => G.W.add(new Hole(Object.assign({ owner: c }, p, { at: at.clone().setY(0) })));
    if (p.mode === 'proj') {
      const start = c.pos.clone().addScaledVector(c.fwdV, 0.8).setY(c.pos.y + 1.3);
      let opened = false;
      bolt(c, start, { dmg: p.pdmg || 8, kb: 1, up: 0, spd: p.spd || 16, size: 0.8, home: 0.8, life: 1.1, onBurst: (q) => { if (opened || c.state === 'dead') return; opened = true; const at = q.pos.clone(); inArena(at, 1.5); mk(at); } });
      G.SFX.play('umdark', 0.8);
    } else {
      const o = c.opp, at = p.mode === 'self' ? c.pos.clone().addScaledVector(c.fwdV, 2.5) : o && flatD(o.pos, c.pos) < (p.range || 16) ? o.pos.clone() : c.pos.clone().addScaledVector(c.fwdV, 5);
      inArena(at, 1.5); mk(at);
    }
  };
  class Horizon {
    constructor(o) {
      Object.assign(this, { R: 3.6, dur: 3, dps: 9, fin: 28 }, o);
      this.pos = this.at.clone().setY(0); this.acc = 0; this.col = -1;
      const g = new T.Group(), U = g.userData;
      U.disk = new T.Mesh(CIRC, MHALO); U.disk.rotation.x = -Math.PI / 2; U.disk.position.y = 0.03; g.add(U.disk);
      U.ring = new T.Mesh(RING, MRIM); U.ring.rotation.x = -Math.PI / 2; U.ring.position.y = 0.05; g.add(U.ring);
      U.wall = new T.Mesh(CYL, MWALL); g.add(U.wall);
      U.core = new T.Mesh(SPH, MD); U.core.position.y = 1.2; g.add(U.core);
      g.position.copy(this.pos); g.scale.setScalar(1); this.mesh = g;
      G.SFX.play('umvoid', 0.7);
    }
    update(dt) {
      this.t += dt;
      const U = this.mesh.userData, c = this.owner;
      let R = this.R * G.E.out(Math.min(1, this.t / 0.3));
      if (this.t >= this.dur) { if (this.col < 0) { this.col = 0; G.SFX.play('umimplode', 0.8); } this.col += dt / 0.3; R = this.R * Math.max(0.02, 1 - this.col); }
      R = Math.max(0.02, R);
      U.disk.scale.set(R, R, 1); U.ring.scale.set(R, R, 1); U.wall.scale.set(R, 2.6 + Math.sin(this.t * 5) * 0.2, R); U.ring.rotation.z += dt;
      U.core.scale.setScalar(0.25 + 0.1 * Math.sin(this.t * 14));
      if (!low() && Math.random() < 0.6) { const a = Math.random() * 6.283; FX.glow(G.v3(this.pos.x + Math.sin(a) * R, G.rand(0.1, 2.4), this.pos.z + Math.cos(a) * R), 1, { color: G.pick([COL, PALE]), speed: 0.3, size: 0.2, dir: G.v3(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(R * 0.6), life: 0.8 }); }
      this.acc -= dt;
      const tick = this.acc <= 0; if (tick) this.acc = 0.5;
      for (const f of foesOf(c)) {
        const d = flatD(f.pos, this.pos); if (d > R + 0.2) continue;
        f.slowT = Math.max(f.slowT, 0.3);
        if (this.col < 0) {
          // horizonte de eventos: quem está dentro não consegue sair
          if (d > R - 0.5 && d > 0.01) { const s = (R - 0.5) / d; f.pos.x = this.pos.x + (f.pos.x - this.pos.x) * s; f.pos.z = this.pos.z + (f.pos.z - this.pos.z) * s; f.dash = null; }
          if (tick) hitOne(c, f, { dmg: this.dps * 0.5, kb: 0, up: 0, stun: 0.2, minor: true, dir: null, pos: f.pos.clone().setY(f.pos.y + 1) });
        } else f.pos.addScaledVector(dirTo(f.pos, this.pos), Math.min(d, 14 * dt));
      }
      if (this.col >= 1) {
        FX.flash(this.pos.clone().setY(1), PALE, 3, 0.2); FX.ring(this.pos.clone().setY(0.2), 0.3, this.R + 2, 0.4, { color: COL }); murk(this.pos.clone().setY(0.5), 18, { spread: 1.8, up: 2.5 }); FX.shake(0.6); G.SFX.play('boom', 0.8);
        for (const f of foesOf(c)) if (flatD(f.pos, this.pos) < this.R + 0.4) { const r = hitOne(c, f, { dmg: this.fin, kb: 10, up: 8, heavy: true, stun: 0.7, dir: dirTo(this.pos, f.pos) }); if (ok(r) && this.fx) applyOn(c, f, this.fx); }
        return false;
      }
      return true;
    }
  }
  A.umHorizon = (c, p) => {
    const tg = tgtList(c, p, p.range || 15);
    const at = tg.length ? tg[0].pos.clone() : c.pos.clone().addScaledVector(c.fwdV, 5); inArena(at, 1.5);
    G.W.add(new Horizon(Object.assign({ owner: c }, p, { at })));
    FX.flash(at.clone().setY(1), COL, 1.5, 0.2);
  };
  // GRAVIDADE PROFUNDA: um buraco negro instantâneo arrasta todos para perto e engole projéteis
  A.umGrav = (c, p) => {
    const R = p.R || 12, ctr = c.pos.clone().addScaledVector(c.fwdV, 1.8).setY(1.3);
    const g = holeMesh(); g.position.copy(ctr);
    FX.temp(g, 0.9, (e, k) => { g.scale.setScalar(0.6 * Math.sin(Math.min(1, k * 1.2) * Math.PI) + 0.01); const U = g.userData; U.disk.rotation.z += 0.2; if (FX.camera) U.ring.quaternion.copy(FX.camera.quaternion); });
    FX.ring(ctr.clone().setY(0.1), R, 0.4, 0.5, { color: COL });
    G.SFX.play('umvoid', 0.9);
    const fs = foesOf(c);
    for (const f of fs) {
      const d = flatD(f.pos, ctr); if (d > R) continue;
      const r = hitOne(c, f, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.6, dir: dirTo(f.pos, ctr) });
      if (!ok(r) || f.boss) continue;
      const dir = dirTo(f.pos, ctr), dist = Math.max(0, d - 1.4);
      if (!low()) FX.streak(f.pos.clone().setY(1), dir.clone(), Math.min(4, d), { speed: 14, life: 0.3, color: PALE, w: 2 });
      f.dash = { vel: dir.multiplyScalar(26), t: dist / 26, noGrav: false, hit: null, r: 1 }; f.stun = Math.max(f.stun || 0, dist / 26 + 0.4); f.state = 'hit';
      applyOn(c, f, { slow: p.slow || 2 });
    }
    for (const e of G.W.ents) if (e instanceof G.Proj && !e.dead && e.phase === 'fly' && fs.includes(e.owner) && e.pos.distanceTo(ctr) < R) { FX.flash(e.pos, COL, 0.4, 0.1); e.die(); }
  };

  // ======================================================================
  // ÁREAS: tentáculos, maré negra, chuva de lanças, sanguessuga, explosão, piche, véu
  // ======================================================================
  A.umLash = (c, p) => {
    const R = p.R || 5, n = p.n || 5, gap = p.gap || 0.2;
    puddle(c.pos, R * 0.8, n * gap + 0.6, { follow: c });
    for (let i = 0; i < n; i++) G.W.later(0.05 + i * gap, () => {
      if (c.state === 'dead') return;
      const last = i === n - 1;
      for (let k = 0; k < (low() ? 1 : 3); k++) {
        const a = Math.random() * 6.283, rr = G.rand(1, R * 0.8);
        tendrilFx(G.v3(c.pos.x + Math.sin(a) * 0.8, 0, c.pos.z + Math.cos(a) * 0.8), G.v3(c.pos.x + Math.sin(a) * rr, G.rand(0.8, 2.6), c.pos.z + Math.cos(a) * rr), 0.35, { r: 0.12, arch: 1.5 });
      }
      for (const f of foesOf(c)) {
        if (flatD(f.pos, c.pos) > R) continue;
        const a = Math.random() * 6.283;
        tendrilFx(G.v3(f.pos.x + Math.sin(a) * 1.3, 0, f.pos.z + Math.cos(a) * 1.3), () => f.pos.clone().setY(f.pos.y + 1.1), 0.32, { r: 0.14, arch: 1.2 });
        hitOne(c, f, last ? { dmg: p.fin || 22, kb: 11, up: 6, heavy: true, stun: 0.6 } : { dmg: p.dmg || 6, kb: 1.5, up: 0.5, stun: 0.35, minor: i % 2 === 1 });
      }
      G.SFX.play(last ? 'heavy' : 'umslash', last ? 0.6 : 0.35);
    }, c);
  };
  // MARÉ NEGRA: uma muralha de espinhos de sombra avança e arrasta todos
  class Tide {
    constructor(o) {
      Object.assign(this, { len: 13, W: 5, spd: 15, dmg: 28, kb: 11, up: 3 }, o);
      this.o0 = this.owner.pos.clone().setY(0); this.dir = this.d.clone().setY(0).normalize(); this.side = G.v3(-this.dir.z, 0, this.dir.x);
      this.x = 0.8; this.set = new Set(); this.pos = this.o0.clone();
      const g = new T.Group(); this.cones = [];
      const n = low() ? 7 : 13;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1) - 0.5, m = new T.Mesh(CONE, MD);
        m.userData.h = 1.6 + Math.random() * 1.4 * (1 - Math.abs(u)); m.userData.u = u; m.rotation.x = 0.45; g.add(m); this.cones.push(m);
      }
      if (!low()) { const gl = new T.Mesh(BOX, MWALL); gl.scale.set(this.W, 2.2, 0.8); gl.position.y = 1.1; g.add(gl); }
      g.rotation.y = Math.atan2(this.dir.x, this.dir.z);
      this.mesh = g;
    }
    update(dt) {
      this.t += dt; this.x += this.spd * dt;
      const k = this.x / this.len, fade = Math.max(0.001, Math.min(1, k / 0.1, (1 - k) / 0.15));
      this.pos.copy(this.o0).addScaledVector(this.dir, this.x);
      this.mesh.position.copy(this.pos);
      for (const m of this.cones) {
        const u = m.userData.u;
        m.position.set(u * this.W, 0, Math.sin(this.t * 9 + u * 8) * 0.3);
        const h = m.userData.h * (0.8 + 0.3 * Math.sin(this.t * 12 + u * 10)) * fade;
        m.scale.set(0.35, Math.max(0.001, h), 0.35);
      }
      if (Math.random() < (low() ? 0.4 : 1)) murk(this.pos.clone().addScaledVector(this.side, G.rand(-this.W / 2, this.W / 2)).setY(0.5), 2, { size: 0.8, up: 1.5, spread: 0.4, dir: this.dir.clone().multiplyScalar(3) });
      for (const f of foesOf(this.owner)) {
        if (this.set.has(f) || f.pos.y > 3) continue;
        const rel = tv.copy(f.pos).sub(this.pos).setY(0), along = rel.dot(this.dir), lat = rel.dot(this.side);
        if (Math.abs(along) < 1.1 && Math.abs(lat) < this.W / 2 + 0.4) {
          this.set.add(f);
          const r = hitOne(this.owner, f, { dmg: this.dmg, kb: this.kb, up: this.up, heavy: true, stun: 0.6, dir: this.dir.clone() });
          if (ok(r) && this.fx) applyOn(this.owner, f, this.fx);
        }
      }
      return this.x < this.len;
    }
  }
  A.umTide = (c, p) => {
    const o = c.opp, d = o ? dirTo(c.pos, o.pos) : c.fwdV;
    G.W.add(new Tide(Object.assign({ owner: c }, p, { d })));
    puddle(c.pos.clone().addScaledVector(d, 1), 2, 0.8);
    G.SFX.play('umdark', 1); G.SFX.play('rumble', 0.5);
  };
  // CHUVA DE LANÇAS NEGRAS
  class SpearFall {
    constructor(o) {
      Object.assign(this, o); this.pos = this.at.clone(); this.y = 10 + Math.random() * 3; this.v = 4; this.hit = false;
      const g = new T.Group(), s = new T.Mesh(CONE, MD); s.scale.set(0.09, 1.7, 0.09); s.rotation.x = Math.PI; s.position.y = 1.7; g.add(s);
      if (!low()) { const gl = new T.Mesh(CONE, MGL); gl.scale.set(0.16, 1.8, 0.16); gl.rotation.x = Math.PI; gl.position.y = 1.8; g.add(gl); }
      g.position.set(this.at.x, this.y, this.at.z); g.visible = false; this.mesh = g;
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      this.mesh.visible = true;
      if (this.y > 0) {
        this.v += 45 * dt; this.y -= this.v * dt; this.mesh.position.y = Math.max(0, this.y);
        if (!low() && Math.random() < 0.4) murk(this.mesh.position, 1, { size: 0.3, up: 0.2, spread: 0.1 });
        if (this.y <= 1.6 && !this.hit) { this.hit = true; for (const f of foesOf(this.owner)) if (flatD(f.pos, this.at) < 0.95 && f.pos.y < 2.2) hitOne(this.owner, f, { dmg: this.dmg, kb: 1, up: 0, stun: 0.3, minor: !this.big, pos: this.at.clone().setY(1.1), dir: null }); }
        return true;
      }
      if (!this.landed) { this.landed = true; murk(this.at.clone().setY(0.1), 3, { spread: 0.4 }); FX.dust(this.at, 2, { spread: 0.4, color: 0x2a2030 }); if (!this.quiet) G.SFX.play('umspike', 0.25); }
      this.mesh.position.y = -0.4; this.stuck = (this.stuck || 0) + dt;
      return this.stuck < 0.45;
    }
  }
  A.umRain = (c, p) => {
    const n = low() ? Math.ceil((p.n || 13) / 2) : p.n || 13, R = p.R || 2.4;
    const tg = tgtList(c, p, p.range || 20);
    if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const ctr = o.pos.clone().addScaledVector(o.vel, 0.3).setY(0);
      puddle(ctr, R + 0.4, 1.4); FX.marker(ctr, R, 0.5, 0x1a0830);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = i < 3 ? Math.random() * 0.5 : Math.sqrt(Math.random()) * R;
        G.W.add(new SpearFall({ owner: c, at: ctr.clone().add(G.v3(Math.sin(a) * r, 0, Math.cos(a) * r)), dmg: p.dmg || 8, wait: 0.3 + i * (p.gap || 0.05), quiet: i % 3 !== 0, big: i === n - 1 }));
      }
    }
    G.SFX.play('umdark', 0.8);
  };
  // SANGUESSUGA: fios de sombra ligam o usuário aos inimigos e sugam vida
  class Drain {
    constructor(o) { Object.assign(this, { R: 9, dur: 2, dmg: 4, heal: 0.8, acc: 0, got: 0 }, o); this.pos = this.owner.pos.clone(); this.tg = foesOf(this.owner).filter((f) => flatD(f.pos, this.pos) < this.R); }
    update(dt) {
      this.t += dt;
      const c = this.owner; this.pos.copy(c.pos);
      const stop = c.state === 'dead' || c.state === 'hit' || c.state === 'down' || this.t >= this.dur;
      if (stop) { if (this.got > 0.5 && c.state !== 'dead') FX.text(c.pos.clone().setY(c.pos.y + 2.2), '+' + Math.round(this.got), 'heal'); return false; }
      this.acc -= dt;
      if (this.acc <= 0) {
        this.acc = 0.25;
        for (const f of this.tg) {
          if (!alive(f) || flatD(f.pos, c.pos) > this.R + 3) continue;
          tendrilFx(c.pos.clone().setY(c.pos.y + 1.1), () => f.pos.clone().setY(f.pos.y + 1.1), 0.3, { r: 0.09, arch: 0.4, curl: 0.5 });
          const r = hitOne(c, f, { dmg: this.dmg, kb: 0.3, up: 0, stun: 0.3, minor: true, pos: f.pos.clone().setY(f.pos.y + 1.1) });
          if (ok(r)) { const h = this.dmg * this.heal; heal(c, h, true); this.got += h; FX.glow(f.pos.clone().setY(f.pos.y + 1.1), 2, { color: PALE, speed: 0.5, dir: dirTo(f.pos, c.pos).multiplyScalar(6), size: 0.2 }); }
        }
      }
      return true;
    }
  }
  A.umDrain = (c, p) => {
    const d = new Drain(Object.assign({ owner: c }, p));
    if (!d.tg.length) { far(c); return; }
    G.W.add(d); G.SFX.play('umgrab', 0.8);
  };
  // EXPLOSÃO UMBRAL: a escuridão se contrai no corpo e explode em espinhos
  A.umBurst = (c, p) => {
    const R = p.R || 4.2, at = c.pos.clone();
    FX.ring(at.clone().setY(0.15), R + 1, 0.3, 0.3, { color: 0x050308, normal: true, alpha: 0.8 });
    murk(at.clone().setY(1), 10, { spread: R * 0.5, up: 0.5 });
    const m = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.copy(at).setY(at.y + 1.1);
    FX.temp(m, 0.75, (e, k) => { const s = k < 0.4 ? 1.2 * (1 - k / 0.4) + 0.2 : 0.2 + R * 0.9 * G.E.out((k - 0.4) / 0.6); m.scale.setScalar(s); m.material.opacity = k < 0.4 ? 0.9 : 0.9 * (1 - (k - 0.4) / 0.6); });
    G.SFX.play('umvoid', 0.6);
    G.W.later(0.3, () => {
      if (c.state === 'dead') return;
      FX.flash(at.clone().setY(1.1), COL, R, 0.18); FX.ring(at.clone().setY(0.2), 0.4, R + 1.5, 0.4, { color: COL }); FX.shake(0.5); G.SFX.play('umimplode', 0.8);
      for (let k = 0; k < (low() ? 6 : 12); k++) { const a = (k / 12) * 6.283; G.W.add(new Spike({ owner: c, at: at.clone().add(G.v3(Math.sin(a) * R * 0.7, 0, Math.cos(a) * R * 0.7)), h: 1.8, w: 0.22, hold: 0.25, noHit: true, quiet: true, tilt: a })); }
      for (const f of foesOf(c)) if (flatD(f.pos, at) < R && Math.abs(f.pos.y - at.y) < 3) { const r = hitOne(c, f, { dmg: p.dmg || 32, kb: p.kb || 12, up: p.up || 5, heavy: true, stun: 0.6, dir: dirTo(at, f.pos) }); if (ok(r) && p.fx) applyOn(c, f, p.fx); }
    }, c);
  };
  // PUNHAL DA PRÓPRIA SOMBRA: a sombra do alvo levanta atrás dele e o apunhala pelas costas
  A.umBehind = (c, p) => {
    const tg = tgtList(c, p, p.range || 15);
    if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const back = G.fwd(o.yaw).multiplyScalar(-1), at = o.pos.clone().addScaledVector(back, 0.9).setY(0);
      puddle(o.pos, 1.3, 0.9); FX.streak(o.pos.clone().setY(0.05), back, 1.2, { speed: 2, life: 0.3, color: COL, w: 3 });
      shadeFx(at, o.yaw, 0.75, { upd: (g, el) => { g.userData.armR.rotation.x = el > 0.22 && el < 0.4 ? -1.6 : el >= 0.4 ? -0.4 : 0; } });
      G.W.later(0.3, () => {
        if (!alive(o)) return;
        const pt = o.pos.clone().setY(o.pos.y + 1.1), fw = G.fwd(o.yaw);
        FX.streak(pt.clone().addScaledVector(fw, -0.8), fw, 1.6, { speed: 10, life: 0.2, color: PALE, w: 3 });
        FX.flash(pt, COL, 1.0, 0.12); murk(pt, 6);
        const r = hitOne(c, o, { dmg: p.dmg || 30, kb: p.kb || 8, up: p.up || 2, heavy: !!p.heavy, stun: 0.6, ub: true, dir: fw, pos: pt });
        if (ok(r)) { FX.text(pt.clone().setY(pt.y + 0.8), 'PELAS COSTAS!', 'crit'); if (p.fx) applyOn(c, o, p.fx); }
        G.SFX.play(ok(r) ? 'umslash' : 'whoosh', 0.8);
      }, c);
    }
  };
  // POÇO DE PICHE: o chão vira sombra grudenta
  class Tar {
    constructor(o) { Object.assign(this, { r: 2.6, dur: 3.5, dmg: 4, root: 0.9, acc: 0 }, o); this.pos = this.at.clone().setY(0); this.seen = new Set(); puddle(this.pos, this.r, this.dur, { alpha: 0.92 }); }
    update(dt) {
      this.t += dt; this.acc -= dt;
      if (!low() && Math.random() < 0.5) { const a = Math.random() * 6.283, rr = Math.random() * this.r; murk(G.v3(this.pos.x + Math.sin(a) * rr, 0.1, this.pos.z + Math.cos(a) * rr), 1, { size: 0.4, up: 0.5, spread: 0.1 }); }
      if (Math.random() < (low() ? 0.02 : 0.06)) { const a = Math.random() * 6.283, rr = Math.random() * this.r * 0.9, fr = G.v3(this.pos.x + Math.sin(a) * rr, 0, this.pos.z + Math.cos(a) * rr); tendrilFx(fr, G.v3(fr.x + G.rand(-0.4, 0.4), G.rand(0.8, 1.6), fr.z + G.rand(-0.4, 0.4)), 0.6, { r: 0.07, arch: 0.3, curl: 0.3 }); }
      const tick = this.acc <= 0; if (tick) this.acc = 0.4;
      for (const f of foesOf(this.owner)) {
        if (flatD(f.pos, this.pos) > this.r || f.pos.y > 0.8) continue;
        f.slowT = Math.max(f.slowT, 0.4);
        if (!this.seen.has(f)) { this.seen.add(f); f.rootT = Math.max(f.rootT || 0, this.root); f.vel.x = 0; f.vel.z = 0; f.dash = null; FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'GRUDADO!', 'miss'); }
        if (tick) hitOne(this.owner, f, { dmg: this.dmg, kb: 0, up: 0, stun: 0.15, minor: true, dir: null });
      }
      return this.t < this.dur;
    }
  }
  A.umTar = (c, p) => {
    const o = c.opp, at = (o && flatD(o.pos, c.pos) < (p.range || 13) ? o.pos : c.pos.clone().addScaledVector(c.fwdV, 4)).clone().setY(0); inArena(at, 1.5);
    G.W.add(new Tar(Object.assign({ owner: c }, p, { at })));
    G.SFX.play('umsink', 0.9);
  };
  // VÉU ESCURO na tela (entidade: some sozinho e é limpo no fim da luta)
  class Veil {
    constructor(o) { Object.assign(this, { dur: 3, a: 0.85 }, o); this.el = typeof document !== 'undefined' ? document.getElementById('umveil') : null; }
    update(dt) { this.t += dt; const f = Math.max(0, Math.min(1, this.t / 0.3, (this.dur - this.t) / 0.5)); if (this.el) this.el.style.opacity = String(f * this.a); return this.t < this.dur; }
    cleanup() { if (this.el) this.el.style.opacity = '0'; }
  }
  A.umVeil = (c, p) => {
    const R = p.R || 10, t = p.t || 3;
    FX.screen('rgba(6,0,16,.85)', 0.6);
    G.W.add(new Veil({ owner: c, dur: t, a: c.isP ? 0.45 : 0.85 }));
    const m = new T.Mesh(HEMI, new T.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    m.position.copy(c.pos).setY(0);
    FX.temp(m, t, (e, k) => { const el = k * e.max, s = R * G.E.out(Math.min(1, el / 0.4)); m.scale.set(Math.max(0.01, s), Math.max(0.01, s * 0.55), Math.max(0.01, s)); m.material.opacity = 0.42 * Math.max(0, Math.min(1, el / 0.3, (e.max - el) / 0.6)); });
    for (let i = 0; i < (low() ? 4 : 10); i++) { const a = Math.random() * 6.283, r = G.rand(2, R * 0.9); eyesFx(G.v3(c.pos.x + Math.sin(a) * r, G.rand(0.6, 3), c.pos.z + Math.cos(a) * r), G.rand(1, 2.2), G.rand(0, 1)); }
    G.SFX.play('umdark', 1);
    for (const f of foesOf(c)) if (flatD(f.pos, c.pos) < R) applyOn(c, f, { blind: t, slow: p.slow || 0 });
  };

  // ======================================================================
  // CONTROLE: correntes, puxão, anulação, costura, terror
  // ======================================================================
  A.umBind = (c, p) => {
    const tg = tgtList(c, p, p.range || 13);
    if (!tg.length) { far(c); return; }
    const t = p.t || 1.8, J = ['handL', 'handR', 'footL', 'chest'];
    for (const o of tg) {
      puddle(o.pos, 1.5, t + 0.5);
      for (let i = 0; i < (low() ? 2 : 4); i++) {
        const a = (i / 4) * 6.283 + Math.random(), v = new T.Vector3(), jn = J[i];
        tendrilFx(G.v3(o.pos.x + Math.sin(a) * 1.3, 0, o.pos.z + Math.cos(a) * 1.3), () => (alive(o) ? o.rig.jointPos(jn, v) : null), t + 0.3, { r: 0.1, arch: 0.8, grow: 0.15 });
      }
      G.W.later(0.15, () => {
        if (!alive(o)) return;
        const r = hitOne(c, o, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.3, minor: true });
        if (ok(r)) { applyOn(c, o, { root: t, dot: p.dot }); FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'PRESO NAS SOMBRAS!', 'crit'); }
      }, c);
    }
    G.SFX.play('umgrab', 0.9);
  };
  A.umPull = (c, p) => {
    const tg = tgtList(c, p, p.range || 13);
    if (!tg.length) { far(c); return; }
    let maxT = 0;
    for (const o of tg) {
      const v = new T.Vector3();
      tendrilFx(c.handPos('R'), () => (alive(o) ? v.copy(o.pos).setY(o.pos.y + 1.1) : null), 0.7, { r: 0.15, arch: 0.5, curl: 0.4, grow: 0.12 });
      maxT = Math.max(maxT, Math.max(0, flatD(o.pos, c.pos) - 1.5) / 24);
      G.W.later(0.12, () => {
        if (!alive(o) || c.state === 'dead') return;
        const r = hitOne(c, o, { dmg: p.dmg || 10, kb: 0, up: 0, stun: 0.6 });
        if (!ok(r) || o.boss) return;
        const d = dirTo(o.pos, c.pos), tt = Math.max(0, flatD(o.pos, c.pos) - 1.5) / 24;
        o.dash = { vel: d.multiplyScalar(24), t: tt, noGrav: false, hit: null, r: 1 };
        o.stun = Math.max(o.stun || 0, tt + 0.5); o.state = 'hit';
        murk(o.pos.clone().setY(1), 6); FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'PUXADO!', 'crit');
        if (p.fx) applyOn(c, o, p.fx);
      }, c);
    }
    if (p.follow) G.W.later(0.18 + maxT, () => { if (c.state !== 'dead') { if (alive(c.opp)) faceTo(c, c.opp.pos); A.umStrike(c, Object.assign({ size: 1.4, reach: 1.3 }, p.follow)); } }, c);
    G.SFX.play('umgrab', 1);
  };
  A.umSeal = (c, p) => {
    const tg = tgtList(c, p, p.range || 10);
    if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const v = new T.Vector3();
      tendrilFx(c.handPos('R'), () => (alive(o) ? v.copy(o.pos).setY(o.pos.y + 1.3) : null), 0.6, { r: 0.12, arch: 0.4, curl: 0.3 });
      G.W.later(0.15, () => {
        if (!alive(o)) return;
        const r = hitOne(c, o, { dmg: p.dmg || 10, kb: 1, up: 0, stun: 0.5 });
        if (ok(r)) { nullify(c, o, p.t || 3, p.strip !== false); if (p.chi) applyOn(c, o, { chiDrain: p.chi }); }
      }, c);
    }
    G.SFX.play('umgrab', 0.8);
  };
  A.umPin = (c, p) => {
    const tg = tgtList(c, p, p.range || 14);
    if (!tg.length) { far(c); return; }
    const t = p.t || 2.2;
    for (const o of tg) {
      const a = c.pos.clone().setY(0.03), b = o.pos.clone().setY(0.03), d = flatD(a, b), yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const strip = new T.Mesh(BOX, new T.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0.9, depthWrite: false }));
      strip.rotation.y = yaw;
      const grow = Math.max(0.1, Math.min(0.35, d / 30));
      FX.temp(strip, grow + t * 0.5, (e, k) => { const el = k * e.max, L = d * Math.min(1, el / grow); strip.scale.set(0.35, 0.02, Math.max(0.01, L)); strip.position.set(a.x + (Math.sin(yaw) * L) / 2, 0.03, a.z + (Math.cos(yaw) * L) / 2); strip.material.opacity = 0.9 * Math.max(0, Math.min(1, (e.max - el) / 0.3)); });
      G.W.later(grow, () => {
        if (!alive(o)) return;
        const r = hitOne(c, o, { dmg: p.dmg || 6, kb: 0, up: 0, stun: 0.2, minor: true });
        if (!ok(r)) return;
        applyOn(c, o, { root: t, slow: t + (p.slow || 1.5) });
        puddle(o.pos, 1.2, t, { follow: o }); sealFx(o, 0.8);
        FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'SOMBRA COSTURADA!', 'crit');
        G.SFX.play('umgrab', 0.8);
      }, c);
    }
    G.SFX.play('umsink', 0.6);
  };
  A.umFear = (c, p) => {
    const R = p.R || 9;
    FX.screen('rgba(10,0,20,.7)', 0.5);
    for (let i = 0; i < (low() ? 8 : 22); i++) { const a = Math.random() * 6.283, r = G.rand(1.5, R); eyesFx(G.v3(c.pos.x + Math.sin(a) * r, G.rand(0.3, 3.2), c.pos.z + Math.cos(a) * r), G.rand(0.8, 1.6), G.rand(0, 0.4), Math.random() < 0.3); }
    puddle(c.pos, R * 0.6, 1.4);
    G.SFX.play('umeclipse', 0.6);
    for (const f of foesOf(c)) {
      if (flatD(f.pos, c.pos) > R) continue;
      const r = hitOne(c, f, { dmg: p.dmg || 8, kb: 9, up: 2, stun: 0.6, dir: dirTo(c.pos, f.pos) });
      if (ok(r)) { applyOn(c, f, { chiDrain: p.chi || 20, slow: p.slow || 2, blind: p.blind || 0 }); FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'TERROR!', 'crit'); }
    }
  };

  // ======================================================================
  // DEFESA: manto, vazio que absorve, devorar a luz, coração sombrio, reino das sombras
  // ======================================================================
  A.umAura = (c, p) => {
    c.addBuff('umAura', p.t || 4, { acc: 0, tick: (f, dt, b) => { b.acc -= dt; if (b.acc <= 0) { b.acc = low() ? 0.25 : 0.1; murk(f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.6)), 1, { size: 0.55, up: 0.9, spread: 0.4 }); } } });
    puddle(c.pos, 1.6, p.t || 4, { follow: c, alpha: 0.6 });
    murk(c.pos.clone().setY(1), 16, { spread: 1.2, up: 2 });
    G.SFX.play('umdark', 0.6);
  };
  A.umNullGuard = (c, p) => {
    c.addBuff('umNull', p.t || 5, { n: p.n || 2, cdmg: p.cdmg || 0, chi: p.chi || 10 });
    const g = new T.Group(), core = new T.Mesh(SPH, MHALO), ring = new T.Mesh(TOR, MRIM); g.add(core); g.add(ring);
    FX.temp(g, 0.7, (e, k) => { g.position.copy(c.pos).setY(c.pos.y + 1.1); const s = Math.max(0.01, 1.6 * G.E.out(Math.min(1, k * 3)) * (1 - k * 0.3)); core.scale.setScalar(s); ring.scale.setScalar(s * 1.05); if (FX.camera) ring.quaternion.copy(FX.camera.quaternion); g.visible = k < 0.95; });
    murk(c.pos.clone().setY(1), 10, { spread: 0.8 });
    G.SFX.play('umvoid', 0.5);
  };
  // gancho em G.hit: o vazio engole o golpe forte (e, com cdmg, revida saindo da sombra atrás de quem atacou)
  G.umbraHit = (tgt, o) => {
    const b = tgt.buffs && tgt.buffs.umNull, src = o.src;
    if (!b || !src || src === tgt || o.minor || tgt.state === 'dead' || tgt.inv > 0 || tgt.grabbed) return undefined;
    b.n--; if (b.n <= 0) delete tgt.buffs.umNull;
    const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.1)).clone();
    murk(hp, 12, { spread: 0.8, size: 0.6 });
    FX.ring(hp.clone(), 1.6, 0.2, 0.25, { color: COL, vertical: src.pos ? tv2.copy(hp).sub(src.pos).setY(0).normalize().clone() : G.v3(0, 0, 1) });
    FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'ANULADO!', 'miss');
    G.SFX.play('umvoid', 0.6);
    tgt.chi = Math.min(tgt.maxChi, tgt.chi + (b.chi || 10));
    if (b.cdmg && src.pos && alive(src)) {
      const cd = b.cdmg;
      G.W.later(0.05, () => {
        if (!alive(tgt) || !alive(src)) return;
        shadowJump(tgt, src.pos.clone().addScaledVector(dirTo(tgt.pos, src.pos), 1.3));
        faceTo(tgt, src.pos); tgt.inv = Math.max(tgt.inv, 0.3);
        G.W.later(0.08, () => {
          if (!alive(tgt) || !alive(src)) return;
          const pt = src.pos.clone().setY(src.pos.y + 1.1);
          clawFx(tgt, tgt.front(1.1, 1.1), { size: 1.3 });
          const r = hitOne(tgt, src, { dmg: cd, kb: 10, up: 3, heavy: true, stun: 0.6, ub: true, pos: pt });
          if (ok(r)) FX.text(pt.clone().setY(pt.y + 0.8), 'RETORNO!', 'crit');
          G.SFX.play('heavy', 0.8);
        }, tgt);
      }, tgt);
    }
    return false;
  };
  A.umDevour = (c, p) => {
    const t = p.t || 4, hl = p.heal || 14;
    c.addBuff('umDevour', t, { acc: 0, tick: (f, dt, b) => {
      b.acc -= dt;
      if (b.acc <= 0) { b.acc = low() ? 0.2 : 0.08; const a = Math.random() * 6.283; FX.glow(G.v3(f.pos.x + Math.sin(a) * 3.5, f.pos.y + G.rand(0.3, 2), f.pos.z + Math.cos(a) * 3.5), 1, { color: G.pick([COL, PALE]), speed: 0.2, size: 0.22, dir: G.v3(-Math.sin(a) * 6, 0, -Math.cos(a) * 6), life: 0.5 }); }
      const ctr = tv.copy(f.pos).setY(f.pos.y + 1.1), fs = foesOf(f);
      for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === f || !fs.includes(e.owner)) continue;
        const d = e.pos.distanceTo(ctr); if (d > 4.5) continue;
        e.vel.lerp(tv2.copy(ctr).sub(e.pos).normalize().multiplyScalar(Math.max(10, e.vel.length())), Math.min(1, dt * 6)); e.home = 0;
        if (d < 1.5) {
          FX.flash(e.pos, COL, 0.6, 0.12); murk(e.pos, 4); e.die();
          f.hp = Math.min(f.maxHp, f.hp + hl); f.chi = Math.min(f.maxChi, f.chi + 5);
          FX.text(f.pos.clone().setY(f.pos.y + 2.2), '+' + hl, 'heal'); G.SFX.play('umvoid', 0.4);
        }
      }
    } });
    puddle(c.pos, 2.4, t, { follow: c, alpha: 0.7 });
    G.SFX.play('umvoid', 0.7);
  };
  A.umHeart = (c, p) => {
    for (const k of ['burn', 'umRot', 'hvInvert', 'hvAmnesia', 'hvSealed', 'umSealed', 'hvDecel']) { const b = c.buffs[k]; if (!b) continue; delete c.buffs[k]; if (b.end) { try { b.end(c, b); } catch (e) {} } }
    c.slowT = 0; c.rootT = 0; c.blindT = 0; c.sblindT = 0; c.lblindUntil = 0;
    const t = p.t || 4, tot = p.hp || 85;
    c.addBuff('umRegen', t, { acc: 0, tick: (f, dt, b) => { if (f.state === 'dead') return; b.acc += dt; if (b.acc >= 0.5) { b.acc = 0; f.hp = Math.min(f.maxHp, f.hp + (tot * 0.5) / t); spark(f.pos.clone().setY(f.pos.y + 1), 3, { color: PALE, speed: 1.2, grav: -2 }); } } });
    FX.text(c.pos.clone().setY(c.pos.y + 2.2), '+' + tot, 'heal');
    const m = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: COL, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }));
    FX.temp(m, 1.2, (e, k) => { m.position.copy(c.pos).setY(c.pos.y + 1.25); m.scale.setScalar(0.18 + 0.12 * Math.abs(Math.sin(k * 18))); m.material.opacity = 0.8 * (1 - k); });
    murk(c.pos.clone().setY(1), 12, { spread: 1, up: 1.5 });
    G.SFX.play('chi', 0.8);
  };
  A.umDomain = (c, p) => {
    const t = p.t || 6, R = p.R || 7;
    c.addBuff('umDomain', t, { acc: 0, tick: (f, dt, b) => {
      b.acc -= dt; if (b.acc > 0) return; b.acc = 0.25;
      for (const o of foesOf(f)) if (flatD(o.pos, f.pos) < R) { o.lblindUntil = Math.max(o.lblindUntil || 0, G.W.time + 0.6); o.sblindT = Math.max(o.sblindT || 0, 0.6); o.slowT = Math.max(o.slowT, 0.4); }
      if (!low() && Math.random() < 0.5) { const a = Math.random() * 6.283, r = G.rand(2, R); eyesFx(G.v3(f.pos.x + Math.sin(a) * r, G.rand(0.5, 2.5), f.pos.z + Math.cos(a) * r), 1.2, 0); }
    } });
    const disk = new T.Mesh(CIRC, new T.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0, depthWrite: false }));
    disk.rotation.x = -Math.PI / 2;
    FX.temp(disk, t, (e, k) => { const el = k * e.max, s = Math.max(0.01, R * G.E.out(Math.min(1, el / 0.4))); disk.position.set(c.pos.x, 0.03, c.pos.z); disk.scale.set(s, s, 1); disk.material.opacity = 0.7 * Math.max(0, Math.min(1, el / 0.3, (e.max - el) / 0.5)); });
    const rim = new T.Mesh(RING, add({ color: COL, opacity: 0.6 }));
    rim.rotation.x = -Math.PI / 2;
    FX.temp(rim, t, (e, k) => { const el = k * e.max, s = Math.max(0.01, R * G.E.out(Math.min(1, el / 0.4))); rim.position.set(c.pos.x, 0.05, c.pos.z); rim.scale.set(s, s, 1); rim.rotation.z += 0.01; rim.material.opacity = 0.6 * Math.max(0, Math.min(1, (e.max - el) / 0.5)); });
    G.W.add(new Veil({ owner: c, dur: t, a: c.isP ? 0.3 : 0.6 }));
    FX.screen('rgba(20,0,40,.7)', 0.6); G.SFX.play('umeclipse', 0.7);
    G.umbraSay('Reino das sombras.', 0.85);
  };

  // ======================================================================
  // MOVIMENTO: mergulho na sombra, troca, passo, asas, clone
  // ======================================================================
  function endDive(f, amb) { const b = f.buffs.umDive; if (!b) return; if (amb) b.amb = true; b.t = 0; }
  A.umDive = (c, p) => {
    const t = p.t || 2.2;
    puddle(c.pos, 1.2, 0.6); murk(c.pos.clone().setY(0.5), 14, { spread: 0.6, up: 1.5 });
    G.SFX.play('umsink', 0.9);
    c.rig.setVisible(false); c.fadeA = 0;
    c.addBuff('speed', t, { mult: p.spd || 1.7, umDive: true });
    c.addBuff('umDive', t, { acc: 0, rise: p.rise, tick: (f, dt, b) => {
      f.inv = Math.max(f.inv, 0.12);
      if (f.rig.root.visible) f.rig.setVisible(false);
      b.acc -= dt;
      if (b.acc <= 0) { b.acc = low() ? 0.12 : 0.06; puddle(f.pos, 0.85, 0.45, { noRim: true, alpha: 0.8 }); if (!low()) murk(f.pos.clone().setY(0.1), 1, { size: 0.4, up: 0.2, spread: 0.2 }); }
    }, end: (f, b) => {
      f.fadeA = 1;
      if (!f.hidden && f.state !== 'dead') f.rig.setVisible(true);
      if (f.rig.setFade) f.rig.setFade(1);
      if (f.buffs.speed && f.buffs.speed.umDive) delete f.buffs.speed;
      if (!G.W || !G.fightLive && G.mode !== 'preview' || f.state === 'dead') return;
      if (!b || b.t > 0.001) return; // fim forçado (reinício, anulação): sai da sombra sem atacar
      puddle(f.pos, 1.3, 0.6); murk(f.pos.clone().setY(0.5), 14, { spread: 0.6, up: 2.5 }); G.SFX.play('umsink', 0.8);
      if (b && b.amb) { f.addBuff('power', 0.9, { val: 0.3 }); FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'emboscada!', 'crit'); }
      const rs = b && b.rise;
      if (rs) {
        for (const o of foesOf(f)) if (flatD(o.pos, f.pos) < 2.4) hitOne(f, o, { dmg: rs.dmg || 24, kb: rs.kb || 6, up: rs.up || 7, heavy: true, stun: 0.6 });
        for (let k = 0; k < (low() ? 3 : 6); k++) { const a = (k / 6) * 6.283; G.W.add(new Spike({ owner: f, at: f.pos.clone().add(G.v3(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9)), h: 1.5, w: 0.18, hold: 0.2, noHit: true, quiet: true, tilt: a })); }
      }
    } });
  };
  // atacar saindo do mergulho: emboscada (e a IA perde o alvo enquanto ele está na sombra)
  const sb0 = G.smokeBreak;
  G.smokeBreak = (f, m) => { if (sb0) sb0(f, m); if (f.buffs && f.buffs.umDive && !(m && m.id === 'u39')) endDive(f, true); };
  const sv0 = G.smokeVeiled;
  G.smokeVeiled = (o) => (sv0 ? sv0(o) : false) || !!(o && o.buffs && o.buffs.umDive);
  const sm0 = G.smokeMiss;
  G.smokeMiss = (c, aim, ground) => {
    if (sm0) sm0(c, aim, ground);
    const o = c && c.opp; if (!o || !o.buffs) return;
    if (o.buffs.umDecoy) { const at = o.buffs.umDecoy.at; aim.x = at.x + G.rand(-0.4, 0.4); aim.z = at.z + G.rand(-0.4, 0.4); }
    else if (o.buffs.umDive) { const a = Math.random() * 6.283; aim.x += Math.cos(a) * 2.5; aim.z += Math.sin(a) * 2.5; }
  };
  A.umSwap = (c, p) => {
    const o = c.opp, sums = summonsOf(c);
    if (sums.length) {
      const s = alive(o) ? nearest(sums, o.pos) : sums[0], a = c.pos.clone();
      shadowJump(c, s.pos.clone()); s.pos.copy(a).setY(0); puddle(a, 1, 0.6); murk(a.clone().setY(0.6), 8);
      FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'TROCA!', 'crit');
    } else if (alive(o)) shadowJump(c, o.pos.clone().addScaledVector(dirTo(c.pos, o.pos), 1.4));
    else shadowJump(c, c.pos.clone().addScaledVector(c.fwdV, 6));
    if (alive(o)) faceTo(c, o.pos);
    c.inv = Math.max(c.inv, 0.3);
    if (p.hit && alive(o)) G.W.later(0.08, () => { if (alive(o) && flatD(o.pos, c.pos) < 2.6) { faceTo(c, o.pos); A.umStrike(c, Object.assign({ reach: 1.2 }, p.hit)); } }, c);
  };
  A.umStep = (c, p) => {
    const o = c.opp, from = c.pos.clone();
    let to;
    if (p.to === 'back') to = c.pos.clone().addScaledVector(c.fwdV, -(p.d || 6));
    else if (p.to === 'side') to = c.pos.clone().addScaledVector(c.rightV, (Math.random() < 0.5 ? 1 : -1) * (p.d || 4.5));
    else to = c.pos.clone().addScaledVector(c.fwdV, p.d || 7);
    shadowJump(c, to);
    const seg = c.pos.clone().sub(from).setY(0);
    for (let i = 1; i < 5; i++) puddle(from.clone().addScaledVector(seg, i / 5), 0.6, 0.35 + i * 0.05, { noRim: true, alpha: 0.6 });
    c.inv = Math.max(c.inv, p.inv || 0.3);
    if (alive(o)) faceTo(c, o.pos);
    if (p.decoy) {
      shadeFx(from.clone().setY(0), c.yaw, 0.9);
      G.W.later(0.75, () => {
        FX.flash(from.clone().setY(1), COL, 2, 0.15); murk(from.clone().setY(1), 16, { spread: 1.2, up: 2 }); FX.ring(from.clone().setY(0.2), 0.3, 3, 0.35, { color: COL }); G.SFX.play('umimplode', 0.6);
        for (const f of foesOf(c)) if (flatD(f.pos, from) < 2.6) hitOne(c, f, { dmg: p.decoy.dmg || 16, kb: 9, up: 4, heavy: true, stun: 0.5, dir: dirTo(from, f.pos) });
      }, c);
    }
  };
  function wingsFx(c, life) {
    const g = new T.Group(), W = [];
    for (const s of [1, -1]) {
      const piv = new T.Group(); piv.position.set(0.12 * s, 1.45, -0.12); g.add(piv); W.push(piv);
      for (let i = 0; i < 4; i++) { const f = new T.Mesh(CONE, MD); f.scale.set(0.09, 1.1 - i * 0.18, 0.04); f.position.set(s * 0.05 * i, -0.05 * i, 0); f.rotation.z = -s * (1.1 + i * 0.25); piv.add(f); }
      if (!low()) { const gl = new T.Mesh(CONE, MGL); gl.scale.set(0.2, 1.2, 0.08); gl.rotation.z = -s * 1.4; piv.add(gl); }
    }
    FX.temp(g, life, (e, k) => {
      g.position.copy(c.pos); g.rotation.y = c.yaw;
      const fl = Math.sin(k * e.max * 14) * 0.5; W[0].rotation.y = 0.3 + fl; W[1].rotation.y = -0.3 - fl;
      g.scale.setScalar(Math.max(0.01, Math.min(1, k * 6, (1 - k) * 5)));
    });
  }
  A.umLeap = (c, p) => {
    c.vel.y = p.vy || 13; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.02);
    const fw = c.fwdV; c.vel.x = fw.x * (p.fwd || 4); c.vel.z = fw.z * (p.fwd || 4);
    if (p.float) c.addBuff('float', p.float);
    puddle(c.pos, 1.3, 0.7); murk(c.pos.clone().setY(0.3), 14, { spread: 1, up: 2 }); FX.ring(G.v3(c.pos.x, 0.08, c.pos.z), 0.3, 2.2, 0.4, { color: COL });
    wingsFx(c, 1.3);
    G.SFX.play('whoosh', 0.7); G.SFX.play('umcaw', 0.3);
  };
  A.umDecoy = (c, p) => {
    const t = p.t || 3, at = c.pos.clone().setY(0), yaw = c.yaw;
    c.addBuff('umDecoy', t, { at });
    shadeFx(at, yaw, t);
    A.umStep(c, { to: 'side', d: p.d || 5, inv: 0.4 });
    G.W.later(t, () => {
      FX.flash(at.clone().setY(1), COL, 2, 0.15); murk(at.clone().setY(1), 16, { spread: 1.2, up: 2 }); FX.ring(at.clone().setY(0.2), 0.3, 3, 0.35, { color: COL }); G.SFX.play('umimplode', 0.6);
      for (const f of foesOf(c)) if (flatD(f.pos, at) < 2.4) hitOne(c, f, { dmg: p.dmg || 18, kb: 9, up: 4, heavy: true, stun: 0.5, dir: dirTo(at, f.pos) });
    }, c);
  };

  // ======================================================================
  // SUPREMAS
  // ======================================================================
  A.umArmy = (c, p) => {
    G.umbraSay('Levantem-se!', 0.85, true);
    FX.screen('rgba(20,0,40,.75)', 0.8);
    G.W.add(new Veil({ owner: c, dur: 2.2, a: 0.5 }));
    puddle(c.pos, 6, 2.2); FX.ring(G.v3(c.pos.x, 0.1, c.pos.z), 0.5, 9, 0.8, { color: COL });
    const kinds = p.kinds || ['general', 'knight', 'knight', 'archer', 'archer', 'giant'];
    const SLOT = { general: [[0, 1.8]], knight: [[1.9, 1.0], [-1.9, 1.0]], archer: [[1.6, -1.6], [-1.6, -1.6]], giant: [[0, -2.8]] }, used = {};
    kinds.forEach((k, i) => {
      const sl = SLOT[k] || [[0, 1]], j = used[k] || 0; used[k] = j + 1;
      const off = sl[j % sl.length], at = c.pos.clone().addScaledVector(c.rightV, off[0]).addScaledVector(c.fwdV, off[1]);
      G.W.later(0.15 + i * 0.18, () => { if (c.state !== 'dead') { G.W.add(new Soldier({ owner: c, kind: k, at, life: p.life || 9, slot: off[0] >= 0 ? 1 : -1, yaw: c.yaw })); FX.flash(at.clone().setY(1), COL, 1.5, 0.15); } }, c);
    });
  };
  A.umSingularity = (c, p) => {
    G.umbraSay('Singularidade.', 0.8, true);
    const fs = foesOf(c).filter((f) => flatD(f.pos, c.pos) < 22), at = new T.Vector3();
    if (fs.length) { for (const f of fs) at.add(f.pos); at.multiplyScalar(1 / fs.length); } else at.copy(c.pos).addScaledVector(c.fwdV, 6);
    at.setY(0); inArena(at, 2);
    G.W.add(new Veil({ owner: c, dur: (p.dur || 3.2) + 0.6, a: 0.7 }));
    FX.screen('rgba(0,0,0,.9)', 0.6);
    G.W.add(new Hole(Object.assign({ owner: c, big: true, h: 2.6 }, p, { at })));
  };
  A.umEclipse = (c, p) => {
    G.umbraSay('Eclipse.', 0.8, true);
    const t = p.t || 3.2;
    G.W.add(new Veil({ owner: c, dur: t + 0.8, a: 0.85 }));
    FX.screen('rgba(0,0,0,.95)', 0.9);
    G.SFX.play('umeclipse', 1);
    // o sol negro no céu, com a coroa acesa
    const sun = new T.Group(), core = new T.Mesh(SPH, MD), cor = new T.Mesh(TOR, MACC), cor2 = new T.Mesh(TOR, MRIM), glow = new T.Mesh(SPH, MGL);
    sun.add(glow); sun.add(core); sun.add(cor); sun.add(cor2);
    const sp = G.v3(c.pos.x, 15, c.pos.z).addScaledVector(c.fwdV, 6);
    FX.temp(sun, t + 0.8, (e, k) => {
      const el = k * e.max, s = Math.max(0.01, 3.2 * G.E.out(Math.min(1, el / 0.6)) * Math.max(0, Math.min(1, (e.max - el) / 0.4)));
      sun.position.copy(sp); core.scale.setScalar(s); glow.scale.setScalar(s * 1.45); cor.scale.setScalar(s * 1.12); cor2.scale.setScalar(s * 1.06);
      if (FX.camera) { cor.quaternion.copy(FX.camera.quaternion); cor2.quaternion.copy(FX.camera.quaternion); }
    });
    c.addBuff('power', t + 1, { val: 0.3 });
    for (const f of foesOf(c)) applyOn(c, f, { blind: t });
    const waves = 3;
    for (let w = 0; w < waves; w++) G.W.later(0.8 + w * 0.45, () => {
      if (c.state === 'dead') return;
      const last = w === waves - 1;
      for (const f of foesOf(c)) {
        pillarFx(f.pos.clone().setY(0), last ? 1.6 : 1.0);
        hitOne(c, f, last ? { dmg: p.fin || 34, kb: 6, up: 9, heavy: true, stun: 0.8, dir: null } : { dmg: p.dmg || 16, kb: 1, up: 2, stun: 0.5, dir: null });
      }
      FX.shake(last ? 0.8 : 0.4); G.SFX.play(last ? 'umimplode' : 'umspike', 0.9);
    }, c);
  };
  A.umAbyss = (c, p) => {
    G.umbraSay('O abismo devora tudo.', 0.8, true);
    const R = p.R || 13, at = c.pos.clone().setY(0);
    G.W.add(new Veil({ owner: c, dur: 2.8, a: 0.7 }));
    puddle(at, R, 2.8, { alpha: 0.92 }); FX.ring(G.v3(at.x, 0.1, at.z), 0.5, R, 0.6, { color: COL });
    G.SFX.play('umvoid', 1);
    const J = ['handL', 'handR', 'chest', 'footL', 'footR'];
    for (const f of foesOf(c).filter((x) => flatD(x.pos, at) < R)) {
      const r = hitOne(c, f, { dmg: 10, kb: 0, up: 0, stun: 2.0, minor: true });
      if (!ok(r)) continue;
      applyOn(c, f, { root: 2.2, seal: p.seal || 3, strip: true });
      for (let i = 0; i < (low() ? 2 : 5); i++) { const a = (i / 5) * 6.283, v = new T.Vector3(), jn = J[i]; tendrilFx(G.v3(f.pos.x + Math.sin(a) * 1.2, 0, f.pos.z + Math.cos(a) * 1.2), () => (alive(f) ? f.rig.jointPos(jn, v) : null), 2.0, { r: 0.12, arch: 0.6 }); }
    }
    for (let i = 0; i < (low() ? 6 : 16); i++) { const a = Math.random() * 6.283, r = G.rand(2, R), fr = G.v3(at.x + Math.sin(a) * r, 0, at.z + Math.cos(a) * r); tendrilFx(fr, G.v3(fr.x + G.rand(-1, 1), G.rand(1.5, 3.5), fr.z + G.rand(-1, 1)), G.rand(1, 2), { r: 0.11, arch: 0.6 }); }
    G.W.later(1.9, () => {
      if (c.state === 'dead') return;
      FX.shake(1); G.SFX.play('umimplode', 1); FX.flash(at.clone().setY(1), COL, R * 0.6, 0.3);
      for (const f of foesOf(c)) {
        if (flatD(f.pos, at) > R) continue;
        for (let k = 0; k < (low() ? 3 : 5); k++) { const a = (k / 5) * 6.283; G.W.add(new Spike({ owner: c, at: f.pos.clone().add(G.v3(Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8)), h: 3.2, w: 0.3, hold: 0.4, noHit: true, quiet: true, tilt: a })); }
        hitOne(c, f, { dmg: p.dmg || 58, kb: 4, up: 12, heavy: true, stun: 0.9, dir: null });
      }
    }, c);
  };

  // ======================================================================
  // vitória e pré-aquecimento (compila os materiais antes da luta para não travar)
  // ======================================================================
  G.umbraVictory = (f) => {
    if (!f || f.el !== EL || !G.W) return;
    puddle(f.pos, 3, 2.6);
    for (let i = 0; i < 3; i++) {
      const a = f.yaw + Math.PI + (i - 1) * 0.8, at = f.pos.clone().add(G.v3(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2));
      G.W.add(new Soldier({ owner: f, kind: i === 1 ? 'general' : 'knight', at, life: 2.6, idle: true, yaw: f.yaw, quiet: i > 0 }));
    }
  };
  G.umbraPrewarm = (f) => {
    if (!f || f.el !== EL || !G.renderer || !G.scene || G.umbraWarm) return;
    G.umbraWarm = true;
    const g = new T.Group();
    g.add(houndMesh(1)); g.add(soldierMesh('general')); g.add(soldierMesh('archer')); g.add(holeMesh()); g.add(orbMesh(1)); g.add(birdMesh()); g.add(crescentMesh());
    g.add(new T.Mesh(CYL, MWALL)); g.add(new T.Mesh(HEMI, MD)); g.add(new T.Mesh(CIRC, MHALO));
    g.position.set(0, -60, 0); G.scene.add(g);
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    G.scene.remove(g);
  };
})();
