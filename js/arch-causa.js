// Arquétipos da CAUSALIDADE: o usuário não ataca do jeito comum — ele inclina a causa e o efeito.
// Quem persegue o usuário acumula AZAR (passiva): ao encher, uma calamidade "natural" o atinge (algo cai do alto, um raio,
// o chão treme, ele tropeça). Golpes de desastre (queda de objetos, terremotos, deslizamentos, acidentes), inversão de causa
// e efeito (o golpe volta para quem bateu; a ferida chega antes do golpe), destino fixado, consequências adiadas e azar contagioso.
// Áreas acertam TODOS os inimigos na campanha (foes = G.umbraFoes). Todo dano passa por G.hit.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'causa';
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const RED = 0xc8283a, OMEN = 0xff5a3a, GOLD = 0xe8c060, INK = 0x1a0c10;
  const strike = (c, f, p, from) => G.forcaStrike(c, f, p, from);
  const tgtOf = (c) => (alive(c.opp) && foes(c).includes(c.opp) ? c.opp : foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0]);
  const say = (f, s, cls = 'crit') => FX.text(f.pos.clone().setY(f.pos.y + 2.5), s, cls);

  // ---------- poses ----------
  const PO = G.POSE;
  PO.cxStance = { hips: [0, 0.05, 0], spine: [0.04], chest: [0.02, 0.05, 0], head: [0.06, -0.08, 0], legL: [-0.06, 0, 0.08], shinL: [0.06], legR: [0.06, 0, -0.08], shinR: [0.06],
    armL: [0.15, 0, 0.18], foreL: [-0.5], handL: [0.1], armR: [0.15, 0, -0.18], foreR: [-0.5], handR: [0.1] }; // de pé, calmo, braços soltos
  PO.cxSnap = { hips: [0, 0.15, 0], spine: [0.02], chest: [0, 0.2, 0], head: [-0.05, -0.2, 0], legL: [-0.08, 0, 0.1], shinL: [0.08], legR: [0.08, 0, -0.08], shinR: [0.08],
    armL: [0.15, 0, 0.18], foreL: [-0.5], armR: [-1.2, 0, -0.35], foreR: [-1.0], handR: [0.5] }; // estala os dedos na altura do rosto

  // ---------- materiais e geometrias compartilhadas dos objetos que caem ----------
  const std = (color, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.75 }, o));
  const MT = {
    pot: std(0xb4643c), soil: std(0x3a2a1a), leaf: std(0x3a8a3a), steel: std(0x6a6e78, { metalness: 0.4, roughness: 0.5 }), sign: std(0xf2c230), dark: std(0x22222a),
    safe: std(0x3a3e46, { metalness: 0.5, roughness: 0.4 }), brick: std(0x9a4a3a), lamp: new T.MeshBasicMaterial({ color: 0xfff0b0 }), wire: new T.MeshBasicMaterial({ color: 0x151515 }),
    glass: new T.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide }), omen: new T.MeshBasicMaterial({ color: OMEN, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }),
  };
  const GE = {
    pot: keep(new T.CylinderGeometry(0.3, 0.2, 0.42, 10)), soil: keep(new T.CylinderGeometry(0.27, 0.27, 0.04, 10)), leaf: keep(new T.ConeGeometry(0.22, 0.5, 6)),
    box: keep(new T.BoxGeometry(1, 1, 1)), cyl: keep(new T.CylinderGeometry(1, 1, 1, 10)), sph: keep(new T.SphereGeometry(1, 8, 6)), shard: keep(new T.TetrahedronGeometry(1, 0)),
  };
  function objMesh(kind, s = 1) {
    const g = new T.Group();
    const m = (geo, mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const mm = new T.Mesh(geo, mat); mm.scale.set(sx * s, sy * s, sz * s); mm.position.set(x * s, y * s, z * s); mm.castShadow = !low(); g.add(mm); return mm; };
    if (kind === 'vaso') { m(GE.pot, MT.pot, 1, 1, 1); m(GE.soil, MT.soil, 1, 1, 1, 0, 0.21, 0); if (!low()) m(GE.leaf, MT.leaf, 1, 1, 1, 0, 0.45, 0); }
    else if (kind === 'viga') { m(GE.box, MT.steel, 0.35, 0.35, 3.4); }
    else if (kind === 'poste') { m(GE.cyl, MT.steel, 0.12, 4.4, 0.12); m(GE.box, MT.dark, 0.3, 0.2, 0.5, 0, 2.2, 0.2); if (!low()) m(GE.box, MT.lamp, 0.22, 0.06, 0.4, 0, 2.1, 0.2); g.rotation.z = Math.PI / 2; }
    else if (kind === 'placa') { m(GE.box, MT.sign, 1.0, 1.0, 0.05); m(GE.cyl, MT.steel, 0.05, 1.6, 0.05, 0, -1.2, 0); }
    else if (kind === 'cofre') { m(GE.box, MT.safe, 1.1, 1.1, 1.1); m(GE.cyl, MT.dark, 0.18, 0.06, 0.18, 0, 0.1, 0.56).rotation.x = Math.PI / 2; }
    else if (kind === 'tijolo') { m(GE.box, MT.brick, 0.4, 0.2, 0.2); }
    else if (kind === 'vidro') { m(GE.shard, MT.glass, 0.25, 0.5, 0.08); }
    else if (kind === 'pedra' || kind === 'meteoro') { const r = FX.mkRock(0.9 * s, kind === 'meteoro' ? 0x5a3a2a : null); g.add(r); g.userData.rock = true; }
    else if (kind === 'fio') { m(GE.cyl, MT.wire, 0.03, 4, 0.03); g.rotation.z = Math.PI / 2.5; }
    return g;
  }
  G.cxObj = objMesh;

  // ---------- AZAR (medidor de calamidade em cada inimigo) ----------
  function addDoom(f, v) {
    if (!alive(f)) return;
    f._cxM = Math.min(140, (f._cxM || 0) + v);
  }
  G.cxAddDoom = addDoom;
  function omenFx(f, big) {
    const p = f.pos.clone().setY(f.pos.y + 2.3);
    FX.glow(p, big ? 6 : 2, { color: OMEN, speed: big ? 1.5 : 0.4, size: 0.22, grav: 1.5 });
    if (big && !low()) FX.smoke(f.pos.clone().setY(f.pos.y + 1.8), 2, { color: INK, alpha: 0.6, size: 0.5, up: 0.4 });
  }

  // ======================================================================
  // CALAMIDADE: um acidente "natural" escolhido ao acaso cai em cima do alvo
  // ======================================================================
  const KINDS = ['vaso', 'placa', 'tijolo', 'raio', 'tropeço', 'tremor', 'vaso', 'viga'];
  function trip(c, f, pow = 1) {
    if (!alive(f)) return false;
    FX.dust(f.pos.clone().setY(0.1), low() ? 4 : 8, { spread: 0.8, size: 0.5 });
    const res = G.hit(f, { src: c, dmg: 9 * pow, kb: 2, up: f.boss ? 0 : 4.5, heavy: !f.boss, ub: true, el: EL, dir: G.fwd(f.yaw), stun: 0.6 });
    if (landed(res)) { f.chi = Math.max(0, f.chi - 8); say(f, 'TROPEÇOU!', 'miss'); }
    G.SFX.play('land', 0.8);
    return res;
  }
  G.cxTrip = trip;
  function dropOn(c, at, kind, p = {}) {
    const big = kind === 'cofre' || kind === 'viga' || kind === 'meteoro' || p.big;
    const grp = objMesh(kind, p.scale || 1);
    const wait = p.wait != null ? p.wait : 0.3;
    if (p.mark !== false) FX.marker(at, p.r || (big ? 1.8 : 1.1), wait + 0.25, 0x400810);
    return G.wxDrop({ owner: c, at, grp, wait, y0: p.y0 || (big ? 13 : 9), v0: 3, r: p.r || (big ? 1.8 : 1.1), hitY: big ? 2.2 : 1.9, land: kind === 'viga' || kind === 'poste' ? 0.2 : 0.25, spinR: kind === 'placa' || kind === 'tijolo' || kind === 'vidro' ? 7 : kind === 'vaso' ? 2 : 0,
      dispose: !!grp.userData.rock,
      hit: (cc, f, q, from) => strike(cc, f, q, from),
      p: Object.assign({ dmg: big ? 34 : 16, kb: big ? 6 : 2, up: big ? 6 : 1, heavy: big, ub: p.ub != null ? p.ub : true, stun: 0.55 }, p.q || {}),
      trail: kind === 'meteoro' ? (d) => { if (!low() || Math.random() < 0.5) FX.flame(d.grp.position, 2, { spread: 0.4, size: 0.6, up: 1 }); } : null,
      onHit: p.onHit,
      onLand: (d) => {
        const a = d.at;
        if (kind === 'vaso') { FX.debris(a.clone().setY(0.3), low() ? 3 : 6, { speed: 4, size: 0.35 }); FX.dust(a, 4, { spread: 0.6, color: 0x5a4030 }); G.SFX.play('clatter', 0.8); }
        else if (kind === 'vidro') { FX.glow(a.clone().setY(0.3), 4, { color: 0xcfefff, speed: 3, size: 0.12 }); G.SFX.play('ice', 0.5); }
        else if (kind === 'pedra' || kind === 'meteoro') { FX.dust(a, low() ? 6 : 12, { spread: 1.4 }); FX.debris(a.clone().setY(0.3), 4, { speed: 5 }); FX.crack(a, 2.4, 3); G.SFX.play('rumble', 0.8); if (kind === 'meteoro') { FX.flame(a.clone().setY(0.4), low() ? 8 : 16, { spread: 1.6, size: 0.7 }); G.SFX.play('boom', 0.8); } }
        else { FX.dust(a, low() ? 5 : 10, { spread: big ? 1.6 : 0.8 }); G.SFX.play(big ? 'heavy' : 'clatter', 0.9); }
        if (big) { FX.shake(0.5); FX.crack(a, 2.2, 3); }
        // o objeto fica um tempinho no chão
        if (!grp.userData.rock && p.stay !== false) {
          const g2 = objMesh(kind, p.scale || 1); g2.position.copy(a).setY(kind === 'viga' || kind === 'poste' ? 0.2 : kind === 'cofre' ? 0.55 : 0.2);
          g2.rotation.set(kind === 'placa' ? Math.PI / 2 : 0, Math.random() * 6, g2.rotation.z);
          FX.temp(g2, low() ? 0.5 : 1.2, (e, k) => { if (k > 0.7) g2.scale.setScalar(1 - (k - 0.7) / 0.3); });
        }
      } });
  }
  G.cxDrop = dropOn;
  G.cxCalamity = (c, f, pow = 1, kind) => {
    if (!alive(f) || !c) return;
    kind = kind || G.pick(KINDS);
    omenFx(f, true);
    G.SFX.play('fatebell', 0.4);
    const at = f.pos.clone().addScaledVector(f.vel, 0.25).setY(0); inArena(at);
    if (kind === 'raio') { FX.marker(at, 1.2, 0.3, 0x400810); G.W.later(0.3, () => { if (G.wxSkyBolt) G.wxSkyBolt(c, at, { dmg: 22 * pow, r: 1.2, kb: 3, up: 2, red: true, ub: true }); }, c); }
    else if (kind === 'tropeço') trip(c, f, pow);
    else if (kind === 'tremor') {
      FX.crack(at, 2.2, 3); FX.dust(at, low() ? 5 : 10, { spread: 1.2 }); FX.shake(0.35); G.SFX.play('rumble', 0.7);
      for (const o of foes(c)) if (flatD(o.pos, at) < 1.9) strike(c, o, { dmg: 16 * pow, kb: 1, up: 6, ub: true, stun: 0.5 }, at.clone().add(new T.Vector3(0.01, 0, 0)));
    } else dropOn(c, at, kind, { wait: 0.22, q: { dmg: (kind === 'viga' ? 26 : 18) * pow } });
    say(f, G.pick(['AZAR!', 'CALAMIDADE!', 'ACIDENTE!', 'QUE AZAR!']));
  };

  // ======================================================================
  // PASSIVA: quem persegue o usuário (chega perto, avança na direção dele, bate nele) enche o medidor de azar
  // ======================================================================
  function passiveTick(f, dt, b) {
    if (f.state === 'dead' || G.mode !== 'fight' || f.dummyOff) return;
    b.acc = (b.acc || 0) + dt; if (b.acc < 0.1) return;
    const st = b.acc; b.acc = 0;
    const prev = b.prev || (b.prev = new Map());
    const mul = f.buffs.cxNoReach ? 3 : 1;
    for (const o of foes(f)) {
      const d = flatD(o.pos, f.pos), pd = prev.get(o); prev.set(o, d);
      let gain = 0;
      if (pd != null && d < 9) { const ap = (pd - d) / st; if (ap > 1.2) gain += Math.min(ap, 10) * 2.0 * st; }
      if (d < 2.6) gain += 6 * st;
      if (gain > 0) o._cxM = (o._cxM || 0) + gain * mul;
      else o._cxM = Math.max(0, (o._cxM || 0) - 2.5 * st);
      if ((o._cxM || 0) > 55 && Math.random() < 0.25) omenFx(o, false);
      if ((o._cxM || 0) >= 100) { o._cxM = 0; G.cxCalamity(f, o, 1); }
      // ninguém me alcança: quem encosta leva um acidente na hora
      if (f.buffs.cxNoReach && d < (f.buffs.cxNoReach.r || 3.2)) {
        const nb = f.buffs.cxNoReach; nb.cd = nb.cd || new Map();
        if (G.W.time - (nb.cd.get(o) || -9) > (nb.gap || 1.4)) { nb.cd.set(o, G.W.time); G.cxCalamity(f, o, nb.pow || 0.9, G.pick(['vaso', 'tropeço', 'tremor', 'placa'])); }
      }
    }
  }
  const r0 = G.Fighter.prototype.reset;
  G.Fighter.prototype.reset = function (...a) {
    const r = r0.apply(this, a);
    this._cxM = 0;
    if (this.el === EL) this.addBuff('cxPassive', 1e9, { tick: passiveTick });
    return r;
  };
  G.causaPrewarm = (f) => { if (!f || f.el !== EL) return; const g = new T.Group(); for (const k of ['vaso', 'viga', 'placa', 'cofre']) g.add(objMesh(k)); g.position.set(0, -60, 0); G.scene.add(g); try { if (G.renderer) G.renderer.render(G.scene, G.camera); } catch (e) {} G.scene.remove(g); };

  // ======================================================================
  // GOLPES DE DESASTRE
  // ======================================================================
  // QUEDA: um (ou vários) objeto(s) despenca(m) sobre o(s) alvo(s). p: obj, n, R, all, dmg, kb, up, heavy, wait, r, scale, doom
  A.cxFall = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    const n = low() && p.n > 4 ? Math.ceil(p.n * 0.6) : p.n || 1;
    for (const f of tg) {
      if (flatD(f.pos, c.pos) > (p.range || 30)) continue;
      const ctr = (f === c.opp && !p.all ? c.aimPos(p.lead != null ? p.lead : 0.4) : f.pos.clone().addScaledVector(f.vel, 0.35)).setY(0);
      for (let i = 0; i < n; i++) {
        const at = ctr.clone();
        if (n > 1 && i > 0) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (p.R || 2.2); at.x += Math.cos(a) * r; at.z += Math.sin(a) * r; }
        inArena(at);
        const kind = Array.isArray(p.obj) ? G.pick(p.obj) : p.obj || 'vaso';
        dropOn(c, at, kind, { wait: (p.wait != null ? p.wait : 0.35) + i * (p.gap || 0.08), r: p.r, scale: p.scale, ub: p.ub, mark: n <= 3 || i === 0, stay: n <= 3,
          q: { dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 3, up: p.up != null ? p.up : 2, heavy: p.heavy, minor: p.minor, stun: p.stun, slow: p.slow, burn: p.burn, burnDps: p.burnDps },
          onHit: p.doom ? (o) => addDoom(o, p.doom) : null });
      }
    }
    G.SFX.play('fatebell', 0.35);
  };
  // TREMOR: o chão do alvo racha (pode pulsar várias vezes) — usa fNova de pedra com rachaduras
  A.cxQuake = (c, p) => {
    const self = p.at === 'self';
    A.fNova(c, Object.assign({ kind: 'rock', r: 3, n: 1, dmg: 20, kb: 2, up: 6, ub: true, shake: 0.6 }, p));
    const n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later((p.delay || 0) + i * (p.gap || 0.25), () => {
      const at = self ? c.pos.clone().setY(0) : (tgtOf(c) || c).pos.clone().setY(0);
      FX.crack(at, (p.r || 3) * 1.6, 4); if (!low()) FX.debris(at.clone().setY(0.3), 4, { speed: 5, size: 0.6 });
    }, c);
    G.SFX.play('rumble', 1);
  };
  // FALHA: uma rachadura corre pelo chão de você até o alvo e o engole (prende por um instante)
  A.cxRift = (c, p) => {
    const o = tgtOf(c); if (!o) return;
    const from = c.pos.clone().setY(0), to = o.pos.clone().setY(0), d = dirTo(from, to), len = Math.min(p.len || 14, flatD(from, to) + 2);
    const steps = low() ? 6 : 10;
    const hit = new Set();
    for (let i = 1; i <= steps; i++) G.W.later(i * 0.04, () => {
      const at = from.clone().addScaledVector(d, (len * i) / steps);
      FX.crack(at, 1.6, 3); FX.dust(at, 2, { spread: 0.6 });
      for (const f of foes(c)) if (!hit.has(f) && flatD(f.pos, at) < (p.w || 1.4) && f.pos.y < 2) { hit.add(f); const res = strike(c, f, Object.assign({ dmg: 24, kb: 1, up: 5, ub: true }, p), at.clone().addScaledVector(d, -1)); if (landed(res) && p.root) f.rootT = Math.max(f.rootT, p.root); }
    }, c);
    FX.shake(0.4); G.SFX.play('rumble', 0.9);
  };
  // DESLIZAMENTO: uma avalanche de pedras desce de um lado e atravessa o alvo
  A.cxSlide = (c, p) => {
    const o = tgtOf(c); if (!o) return;
    const side = c.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    const ctr = o.pos.clone().setY(0);
    const start = ctr.clone().addScaledVector(side, -(p.len || 12) / 2), dir = side.clone();
    const w = p.w || 2.4, len = p.len || 12, spd = p.spd || 13;
    FX.marker(ctr, w, 0.5, 0x402a10);
    const rocks = [];
    const nR = low() ? 3 : 6;
    for (let i = 0; i < nR; i++) { const r = FX.mkRock(G.rand(0.5, 0.9)); G.scene.add(r); rocks.push({ m: r, off: G.rand(-w, w), ph: Math.random() * 6 }); }
    const hitSet = new Set();
    let dd = -spd * 0.4;
    const across = new T.Vector3(-dir.z, 0, dir.x);
    G.W.add({
      owner: c, t: 0, update(dt) {
        dd += spd * dt;
        if (dd > len) return false;
        const at = start.clone().addScaledVector(dir, Math.max(0, dd));
        for (const r of rocks) { r.m.position.copy(at).addScaledVector(across, r.off).addScaledVector(dir, Math.sin(r.ph) * 0.6); r.m.position.y = 0.5 + Math.abs(Math.sin(dd * 2 + r.ph)) * 0.4; r.m.rotation.x += dt * 8; r.m.rotation.z += dt * 5; }
        if (dd < 0) return true;
        if (Math.random() < (low() ? 0.3 : 0.7)) FX.dust(at.clone().addScaledVector(across, G.rand(-w, w)), 2, { spread: 1, up: 2.5 });
        for (const f of foes(c)) {
          if (hitSet.has(f)) continue;
          const rel = tv.copy(f.pos).sub(at); if (Math.abs(rel.dot(dir)) < 1.3 && Math.abs(rel.dot(across)) < w + 0.4 && f.pos.y < 3) { hitSet.add(f); strike(c, f, Object.assign({ dmg: 30, kb: 12, up: 5, heavy: true, ub: true }, p), at.clone().addScaledVector(dir, -2)); }
        }
        return true;
      },
      cleanup() { for (const r of rocks) { G.scene.remove(r.m); G.disposeObj(r.m); } },
    });
    G.SFX.play('rumble', 1); FX.shake(0.4);
  };
  // PEDRA QUE ROLA: uma rocha desce rolando na direção do alvo
  A.cxBoulder = (c, p) => {
    const o = tgtOf(c);
    const start = c.pos.clone().addScaledVector(c.fwdV, 1.2).setY(0);
    const dir = o ? dirTo(start, o.pos) : c.fwdV;
    const rock = FX.mkRock(p.size || 0.9); G.scene.add(rock);
    const pos = start.clone(); let dist = 0; const hitSet = new Set(); const R = (p.size || 0.9) * 1.1;
    G.W.add({
      owner: c, t: 0, update(dt) {
        const sp = (p.spd || 14) * Math.min(1, 0.4 + this.t * 2);
        pos.addScaledVector(dir, sp * dt); dist += sp * dt;
        rock.position.copy(pos).setY(R * 0.9); rock.rotation.x += sp * dt / R;
        if (!low() || Math.random() < 0.5) FX.dust(pos.clone(), 1, { spread: 0.5 });
        for (const f of foes(c)) if (!hitSet.has(f) && flatD(f.pos, pos) < R + 0.6 && f.pos.y < 2.5) { hitSet.add(f); strike(c, f, Object.assign({ dmg: 26, kb: 11, up: 4, heavy: true }, p), pos.clone().addScaledVector(dir, -1)); }
        return dist < (p.len || 16) && Math.hypot(pos.x, pos.z) < G.ARENA_R - 0.5;
      },
      cleanup() { G.scene.remove(rock); G.disposeObj(rock); FX.dust(pos, 6, { spread: 1 }); },
    });
    G.SFX.play('rumble', 0.8);
  };
  // TROPEÇO / ACIDENTE direto no alvo (curto alcance de "causa")
  A.cxTrip = (c, p) => {
    const tg = p.all ? foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 12)) : [tgtOf(c)].filter((f) => f && flatD(f.pos, c.pos) < (p.range || 12));
    FX.glow(c.handPos('R'), 4, { color: OMEN, speed: 1.5, size: 0.18 }); G.SFX.play('omen', 0.6);
    if (!tg.length) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    for (const f of tg) G.W.later(p.delay || 0.15, () => { const r = trip(c, f, p.pow || 1); if (p.follow && landed(r)) G.W.later(0.35, () => G.cxCalamity(c, f, p.follow), c); if (p.doom) addDoom(f, p.doom); }, c);
  };
  // CALAMIDADE DIRETA: escolhe um acidente ao acaso para cada alvo (p.n vezes)
  A.cxCalam = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    for (const f of tg) for (let i = 0; i < (p.n || 1); i++) G.W.later((p.delay || 0.1) + i * (p.gap || 0.45), () => G.cxCalamity(c, f, p.pow || 1, p.kinds ? G.pick(p.kinds) : null), c);
    G.SFX.play('omen', 0.7);
  };
  // ACIDENTE EM CADEIA: uma calamidade pula de alvo em alvo (no 1x1, cai várias vezes no mesmo)
  A.cxDomino = (c, p) => {
    let list = foes(c);
    const n = p.n || 4;
    for (let i = 0; i < n; i++) G.W.later(0.2 + i * (p.gap || 0.4), () => {
      list = foes(c); if (!list.length) return;
      const f = list[i % list.length];
      G.cxCalamity(c, f, (p.pow || 0.8) * (1 + i * 0.12), G.pick(['vaso', 'tijolo', 'placa', 'tropeço', 'tremor']));
    }, c);
  };
  // FIO DESENCAPADO: um cabo cai e dá choque contínuo por um tempo
  A.cxWire = (c, p) => {
    const o = tgtOf(c); if (!o) return;
    const at = o.pos.clone().setY(0);
    FX.marker(at, 1.6, 0.35, 0x401808);
    G.W.later(0.35, () => {
      const g = objMesh('fio'); g.position.copy(at).setY(0.15); g.rotation.y = Math.random() * 6;
      let el = 0, acc = 0;
      G.scene.add(g);
      G.W.add({ owner: c, t: 0, update(dt) {
        el += dt; acc += dt;
        if (Math.random() < (low() ? 0.15 : 0.4)) FX.glow(at.clone().add(new T.Vector3(G.rand(-1, 1), 0.2, G.rand(-1, 1))), 1, { color: 0xfff07a, speed: 2, size: 0.12 });
        if (acc >= 0.3) { acc = 0; for (const f of foes(c)) if (flatD(f.pos, at) < 1.7 && f.pos.y < 1) { G.hit(f, { src: c, dmg: p.dps ? p.dps * 0.3 : 5, kb: 0.3, stun: 0.3, minor: true, el: EL, dir: dirTo(at, f.pos) }); f.slowT = Math.max(f.slowT, 0.5); } G.SFX.play('zap', 0.25); }
        return el < (p.dur || 2.5);
      }, cleanup() { G.scene.remove(g); } });
      for (const f of foes(c)) if (flatD(f.pos, at) < 1.7) strike(c, f, { dmg: p.dmg || 16, kb: 1, stun: 0.8, ub: true }, at);
      G.SFX.play('zap', 0.8);
    }, c);
  };
  // FERIDA ANTECIPADA: o efeito chega antes da causa — o dano acontece agora, o golpe "de verdade" só aparece depois
  A.cxEffectFirst = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    for (const f of tg) {
      if (flatD(f.pos, c.pos) > (p.range || 16)) continue;
      const res = G.hit(f, { src: c, dmg: p.dmg || 26, kb: p.kb || 3, up: p.up || 1, ub: true, stun: 0.5, el: EL, dir: dirTo(c.pos, f.pos) });
      if (landed(res)) { say(f, 'O EFEITO VEIO ANTES', 'miss'); FX.flash(f.pos.clone().setY(1.2), OMEN, 1.2, 0.12); if (p.doom) addDoom(f, p.doom); }
      // a "causa" aparece depois: um objeto cai no lugar onde ele ESTAVA
      const at = f.pos.clone().setY(0);
      G.W.later(p.later || 0.8, () => dropOn(c, at, p.obj || 'vaso', { wait: 0, mark: false, q: { dmg: p.dmg2 || 0, kb: 2, up: 1, minor: true } }), c);
    }
    G.SFX.play('omen', 0.7);
  };

  // ======================================================================
  // DESTINO FIXADO / CONSEQUÊNCIA ADIADA / AZAR CONTAGIOSO
  // ======================================================================
  // Destino: depois de t segundos o alvo sofre o dano marcado, não importa o que faça (não dá para esquivar nem bloquear)
  function markFate(c, f, p) {
    const t = p.t || 3;
    const old = f.buffs.cxFate;
    const sum = (old && old.src === c ? old.dmg : 0) + (p.dmg || 40);
    const ring = new T.Mesh(new T.RingGeometry(0.32, 0.4, 24), MT.omen); // material compartilhado: fica dentro de um grupo
    const g = new T.Group(); g.add(ring);
    f.addBuff('cxFate', t, { src: c, dmg: sum, miss: p.miss, g, fx: 0, tick: (ff, dt, b) => {
      g.position.set(ff.pos.x, ff.pos.y + 2.4, ff.pos.z); ring.rotation.set(-Math.PI / 2 + 0.3, 0, (b.fx += dt) * 3); ring.scale.setScalar(1 + Math.max(0, 1 - b.t) * 0.8);
      if (p.lock) ff.inv = Math.min(ff.inv, 0);
      if (b.t < 1 && (b.tk = (b.tk || 0) - dt) <= 0) { b.tk = 0.33; G.SFX.play('tick', 0.4); }
    }, end: (ff, b) => {
      G.scene.remove(g); ring.geometry.dispose();
      if (b.t > 0.05 || !alive(ff) || G.mode !== 'fight') return;
      ff.inv = 0;
      const extra = b.miss ? (ff.maxHp - ff.hp) * b.miss : 0;
      FX.flash(ff.pos.clone().setY(1.2), OMEN, 2.4, 0.2); FX.screen('rgba(120,10,20,.35)', 0.25);
      G.hit(ff, { src: b.src, dmg: b.dmg + extra, kb: 6, up: 6, heavy: true, ub: true, el: EL, _cx: true, dir: G.fwd(ff.yaw).multiplyScalar(-1) });
      say(ff, 'DESTINO CUMPRIDO');
      G.SFX.play('fatebell', 1); G.SFX.play('heavy', 0.8); FX.shake(0.6);
    } });
    G.scene.add(g);
    say(f, 'DESTINO FIXADO', 'miss');
    G.SFX.play('fatebell', 0.7);
  }
  A.cxFate = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    let any = false;
    for (const f of tg) { if (flatD(f.pos, c.pos) > (p.range || 18)) continue; any = true; markFate(c, f, p); if (p.slow) f.slowT = Math.max(f.slowT, p.slow); }
    if (!any) FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss');
    FX.glow(c.handPos('R'), 5, { color: OMEN, speed: 2, size: 0.2 });
  };
  // Consequência adiada: tudo o que VOCÊ causar ao alvo durante t segundos fica guardado e chega de uma vez, maior
  A.cxDebt = (c, p) => {
    const f = tgtOf(c); if (!f || flatD(f.pos, c.pos) > (p.range || 16)) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    const old = f.buffs.cxDebt;
    const sum0 = old && old.src === c ? old.sum : 0;
    if (old) old.t = 1; // não solta ao trocar
    f.addBuff('cxDebt', p.t || 4, { src: c, sum: sum0 + (p.dmg || 12), mul: p.mul || 1.35, fx: 0, tick: (ff, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.4 : 0.18)) { b.fx = 0; FX.glow(ff.pos.clone().setY(ff.pos.y + G.rand(0.4, 1.8)), 1, { color: GOLD, speed: 0.3, size: 0.2, alpha: 0.6 }); } },
      end: (ff, b) => {
        if (b.t > 0.05 || !alive(ff) || G.mode !== 'fight' || b.sum <= 0) return;
        FX.flash(ff.pos.clone().setY(1.2), GOLD, 2.2, 0.2);
        G.hit(ff, { src: b.src, dmg: b.sum * b.mul, kb: 8, up: 6, heavy: true, ub: true, el: EL, _cx: true, dir: dirTo(b.src.pos, ff.pos) });
        say(ff, 'A CONTA CHEGOU'); G.SFX.play('fatebell', 0.9); FX.shake(0.6);
      } });
    say(f, 'ADIADO...', 'miss');
    G.SFX.play('omen', 0.7);
  };
  // Azar contagioso: os golpes do alvo escorregam e voltam contra ele
  A.cxJinx = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    for (const f of tg) {
      if (flatD(f.pos, c.pos) > (p.range || 16)) continue;
      f.addBuff('cxJinx', p.t || 6, { src: c, ch: p.ch || 0.5, fx: 0, tick: (ff, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.5 : 0.25)) { b.fx = 0; FX.smoke(ff.pos.clone().setY(ff.pos.y + 2.1), 1, { color: INK, alpha: 0.6, size: 0.45, up: 0.2 }); } } });
      if (p.doom) addDoom(f, p.doom);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.chi) f.chi = Math.max(0, f.chi - p.chi);
      if (p.cds) for (const k in f.cds) f.cds[k] = Math.max(f.cds[k], 0) + p.cds; // tudo dá errado: as dobras dele atrasam
      if (p.cds) for (const id of f.deck || []) if (!(f.cds[id] > 0)) f.cds[id] = p.cds;
      say(f, p.label || 'AZARADO', 'miss');
      omenFx(f, true);
    }
    G.SFX.play('omen', 0.8);
  };
  // Má sorte: enche o medidor de azar de todos (e mostra o presságio)
  A.cxDoom = (c, p) => {
    for (const f of foes(c)) { if (flatD(f.pos, c.pos) > (p.range || 14)) continue; addDoom(f, p.v || 50); omenFx(f, true); if (p.slow) f.slowT = Math.max(f.slowT, p.slow); if (p.chi) f.chi = Math.max(0, f.chi - p.chi); }
    FX.ring(c.pos.clone().setY(0.1), 0.3, p.range || 14, 0.6, { color: OMEN, alpha: 0.35 });
    G.SFX.play('omen', 0.8);
  };
  // Cobrança: o azar acumulado do alvo vira dano de uma vez
  A.cxCollect = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    for (const f of tg) {
      if (flatD(f.pos, c.pos) > (p.range || 16)) continue;
      const m = f._cxM || 0; f._cxM = 0;
      const dmg = (p.dmg || 12) + m * (p.k || 0.45);
      dropOn(c, f.pos.clone().setY(0), m > 60 ? 'cofre' : 'viga', { wait: 0.25, q: { dmg, kb: 6, up: 6, heavy: true } });
      say(f, m > 60 ? 'COBRANÇA COM JUROS' : 'COBRANÇA', 'crit');
    }
  };
  // Armadilha do acaso: algo fica no chão; quem pisar leva uma calamidade
  A.cxTrap = (c, p) => {
    const at = p.at === 'self' ? c.pos.clone().setY(0) : (tgtOf(c) || c).pos.clone().setY(0);
    const g = new T.Group(); const disc = new T.Mesh(new T.RingGeometry(0.5, 0.65, 20), MT.omen); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc); g.position.copy(at); G.scene.add(g);
    let el = 0, armed = p.arm || 0.4;
    G.W.add({ owner: c, t: 0, update(dt) {
      el += dt; disc.rotation.z += dt * 2; disc.scale.setScalar(1 + Math.sin(el * 6) * 0.08);
      if (el < armed) return true;
      for (const f of foes(c)) if (flatD(f.pos, at) < (p.r || 1.4) && f.pos.y < 1) { G.cxCalamity(c, f, p.pow || 1.1, p.kind || null); if (p.root) f.rootT = Math.max(f.rootT, p.root); return false; }
      return el < (p.dur || 6);
    }, cleanup() { G.scene.remove(g); disc.geometry.dispose(); } });
  };
  // Atração do desastre: puxa todos para um ponto e um desastre cai ali
  A.cxMagnet = (c, p) => {
    const o = tgtOf(c); if (!o) return;
    const ctr = o.pos.clone().setY(0);
    FX.ring(ctr.clone().setY(0.1), (p.r || 5) * 1.2, 0.3, 0.5, { color: OMEN, alpha: 0.5 });
    for (const f of foes(c)) if (flatD(f.pos, ctr) < (p.r || 5) && !f.boss) { const d = dirTo(f.pos, ctr), dist = flatD(f.pos, ctr); f.vel.x += d.x * dist * 3; f.vel.z += d.z * dist * 3; f.rootT = Math.max(f.rootT, 0.4); }
    dropOn(c, ctr, p.obj || 'cofre', { wait: 0.55, q: { dmg: p.dmg || 34, kb: 6, up: 6, heavy: true } });
    G.SFX.play('omen', 0.8);
  };

  // ======================================================================
  // DEFESAS: causa invertida (o golpe volta para quem bateu), adiar a dor, ninguém me alcança
  // ======================================================================
  A.cxInvert = (c, p) => {
    c.addBuff('cxInvert', p.t || 4, { n: p.n || 2, mul: p.mul || 1.0, fx: 0, tick: (f, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.3 : 0.12)) { b.fx = 0; FX.glow(f.pos.clone().add(new T.Vector3(G.rand(-0.6, 0.6), G.rand(0.4, 1.9), G.rand(-0.6, 0.6))), 1, { color: OMEN, speed: 0.4, size: 0.2, alpha: 0.5 }); } } });
    FX.ring(c.pos.clone().setY(1), 0.3, 1.8, 0.4, { color: OMEN, vertical: c.fwdV });
    G.SFX.play('omen', 0.8);
  };
  A.cxPostpone = (c, p) => {
    const old = c.buffs.cxPostpone;
    const owed = old ? old.owed : 0;
    if (old) old.t = 1;
    c.addBuff('cxPostpone', p.t || 3.5, { owed, k: p.k || 0.55, fx: 0, tick: (f, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.4 : 0.2)) { b.fx = 0; FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { color: GOLD, speed: 0.3, size: 0.25, alpha: 0.5 }); } },
      end: (f, b) => {
        if (b.t > 0.05 || b.owed <= 0 || f.state === 'dead') return;
        // a dor chega depois, aos poucos (nunca mata: no máximo deixa com 1)
        const tot = b.owed;
        f.addBuff('cxPain', 3, { left: tot, acc: 0, tick: (ff, dt, bb) => { bb.acc += dt; if (bb.acc >= 0.5 && bb.left > 0) { bb.acc = 0; const d = Math.min(bb.left, tot / 6); bb.left -= d; ff.hp = Math.max(1, ff.hp - d); FX.text(ff.pos.clone().setY(ff.pos.y + 1.8), Math.round(d) + '', 'causa'); } } });
        FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'a dor chegou', 'miss');
      } });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 2.4, 0.4, { color: GOLD });
    G.SFX.play('fatebell', 0.5);
  };
  A.cxNoReach = (c, p) => {
    c.addBuff('cxNoReach', p.t || 5, { r: p.r || 3.2, gap: p.gap || 1.4, pow: p.pow || 0.9 });
    if (p.armor) c.addBuff('armor', p.t || 5, { val: p.armor });
    if (p.invert) A.cxInvert(c, { t: p.t || 5, n: p.invert });
    FX.ring(c.pos.clone().setY(0.1), 0.3, p.r || 3.2, 0.6, { color: OMEN, alpha: 0.5 });
    G.SFX.play('omen', 0.8);
  };
  // Efeito sem causa: a ferida "nunca aconteceu" — recupera parte do dano sofrido nos últimos 4s (e mais um pouco)
  A.cxUndo = (c, p) => {
    const L = c._dl || [];
    const recent = L.filter((x) => G.W.time - x[0] < 4).reduce((s, x) => s + x[1], 0);
    const hp = Math.round((p.base || 25) + recent * (p.k || 0.5));
    if (c._dl) c._dl.length = 0;
    G.leechHeal(c, hp);
    c.slowT = 0; c.rootT = 0;
    FX.ring(c.pos.clone().setY(1), 0.3, 1.6, 0.4, { color: GOLD, vertical: c.fwdV });
    G.SFX.play('treturn', 0.6);
  };

  // ======================================================================
  // MOBILIDADE
  // ======================================================================
  // Passo antecipado: a sua imagem aparece no destino ANTES de você (efeito antes da causa)
  A.cxStep = (c, p) => {
    const o = tgtOf(c);
    let to;
    if (p.to === 'behind' && o) to = o.pos.clone().addScaledVector(dirTo(c.pos, o.pos), p.d || 1.4);
    else if (p.to === 'back') to = c.pos.clone().addScaledVector(c.fwdV, -(p.d || 6));
    else if (p.to === 'side') to = c.pos.clone().addScaledVector(c.rightV, (Math.random() < 0.5 ? 1 : -1) * (p.d || 5));
    else to = c.pos.clone().addScaledVector(c.fwdV, p.d || 7);
    inArena(to);
    const from = c.pos.clone();
    FX.glow(to.clone().setY(1), low() ? 4 : 10, { color: OMEN, speed: 0.6, size: 0.35, alpha: 0.5 });
    FX.ring(to.clone().setY(0.08), 0.2, 1.2, 0.25, { color: OMEN });
    if (G.wxTeleport) G.wxTeleport(c, to);
    c.inv = Math.max(c.inv, p.inv || 0.25);
    FX.dust(from, 4, { spread: 0.6 });
    G.SFX.play('tskip', 0.6);
    if (p.trapAt) { const save = c.pos.clone(); c.pos.copy(from); A.cxTrap(c, { at: 'self', r: 1.5, dur: 5, pow: p.trapPow || 1 }); c.pos.copy(save); }
    if (o && p.hit) {
      c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      G.W.later(0.08, () => { if (alive(o) && flatD(o.pos, c.pos) < 3) { const r = strike(c, o, Object.assign({ dmg: 20, kb: 8, up: 2 }, p.hit), c.pos); if (landed(r) && p.hitDoom) addDoom(o, p.hitDoom); } }, c);
    }
  };
  // Troca: você e o alvo trocam de lugar; o alvo tropeça na confusão
  A.cxSwap = (c, p) => {
    const o = tgtOf(c); if (!o || flatD(o.pos, c.pos) > (p.range || 14)) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    const a = c.pos.clone(), b = o.pos.clone();
    if (G.wxTeleport) G.wxTeleport(c, b.clone());
    if (!o.boss) { o.pos.copy(a); o.rig.root.position.copy(a); o.vel.set(0, 0, 0); o.dash = null; }
    FX.glow(a.clone().setY(1), 6, { color: OMEN, speed: 2 }); FX.glow(b.clone().setY(1), 6, { color: OMEN, speed: 2 });
    c.inv = Math.max(c.inv, 0.3);
    G.SFX.play('tskip', 0.7);
    if (p.trip !== false) G.W.later(0.1, () => trip(c, o, p.pow || 1), c);
  };

  // ======================================================================
  // SUPREMAS
  // ======================================================================
  // CALAMIDADE: por t segundos, acidentes caem sem parar em cada inimigo
  A.cxReap = (c, p) => {
    const dur = p.dur || 6;
    let el = 0, acc = 0.3;
    FX.screen('rgba(80,0,10,.45)', 0.5);
    G.W.add({ owner: c, t: 0, update(dt) {
      el += dt; acc -= dt;
      if (c.state === 'dead' || G.mode !== 'fight') return false;
      if (acc <= 0) { acc = p.every || 0.7; for (const f of foes(c)) G.cxCalamity(c, f, p.pow || 0.9); }
      return el < dur;
    } });
    G.SFX.play('fatebell', 1); G.SFX.play('rumble', 0.6);
  };
  // CIDADE EM COLAPSO: tudo despenca de uma vez sobre todos (objetos grandes e pequenos)
  A.cxCity = (c, p) => {
    for (const f of foes(c)) {
      const ctr = f.pos.clone().setY(0);
      const n = low() ? 6 : 12;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = i === n - 1 ? 0 : Math.sqrt(Math.random()) * 3.2;
        const at = inArena(ctr.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)));
        const kind = i === n - 1 ? 'cofre' : G.pick(['vaso', 'tijolo', 'placa', 'vidro', 'tijolo', 'viga']);
        dropOn(c, at, kind, { wait: 0.3 + i * 0.1, mark: i === 0 || i === n - 1, stay: i === n - 1, q: { dmg: i === n - 1 ? (p.fin || 40) : p.dmg || 8, kb: i === n - 1 ? 8 : 1, up: i === n - 1 ? 7 : 0.5, heavy: i === n - 1, minor: i !== n - 1 } });
      }
    }
    FX.screen('rgba(60,30,20,.4)', 0.4); G.SFX.play('rumble', 1); G.SFX.play('fatebell', 0.8);
  };
  // DESTINO INEVITÁVEL: todos são marcados; em 2,5s o destino chega (dano + parte da vida que já perderam)
  A.cxDoomAll = (c, p) => {
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < (p.range || 30)) markFate(c, f, { t: p.t || 2.5, dmg: p.dmg || 40, miss: p.miss || 0.15, lock: true });
    FX.screen('rgba(120,20,30,.4)', 0.4); G.SFX.play('fatebell', 1);
  };

  // ======================================================================
  // GANCHO NO G.hit: consequência adiada, adiar a dor, causa invertida, azar contagioso e o medidor de azar
  // ======================================================================
  const h0 = G.hit;
  G.hit = (tgt, o) => {
    if (!tgt || !o || o._cx || tgt.state === 'dead' || tgt.dummyOff) return h0(tgt, o);
    const src = o.src, B = tgt.buffs || {};
    const frozen = G.TS && G.TS.frozen && (G.tsFrozen(tgt) || (src && G.tsFrozen(src)));
    if (src && src !== tgt && !frozen && !(tgt.inv > 0)) {
      // consequência adiada: o que o dono da dívida causa fica guardado
      if (B.cxDebt && B.cxDebt.src === src) {
        B.cxDebt.sum += o.dmg || 0;
        if (!o.minor) { FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'adiado', 'miss'); FX.glow(tgt.pos.clone().setY(tgt.pos.y + 1.1), 3, { color: GOLD, speed: 2, size: 0.18 }); }
        return 'hit';
      }
      // causa invertida: o golpe volta para quem bateu
      if (B.cxInvert && !o.minor && alive(src) && B.cxInvert.n > 0) {
        const b = B.cxInvert; b.n--; if (b.n <= 0) b.t = 0;
        FX.flash(tgt.pos.clone().setY(1.2), OMEN, 1.4, 0.15);
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'INVERTIDO', 'parry');
        h0(src, Object.assign({}, o, { src: tgt, _cx: true, el: EL, dmg: (o.dmg || 0) * b.mul, ub: true, dir: dirTo(tgt.pos, src.pos), pos: src.pos.clone().setY(src.pos.y + 1.1) }));
        G.SFX.play('omen', 0.6);
        return 'parry';
      }
      // adiar a dor: o dano vira dívida (paga depois, mais barato)
      if (B.cxPostpone) {
        B.cxPostpone.owed += (o.dmg || 0) * B.cxPostpone.k * (G.DEF[tgt.el] || 1);
        if (!o.minor) FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'depois...', 'miss');
        return 'armor';
      }
      // azar contagioso: o golpe de quem está azarado escorrega e volta contra ele
      if (src.buffs && src.buffs.cxJinx && !o.minor && Math.random() < src.buffs.cxJinx.ch) {
        const jb = src.buffs.cxJinx;
        o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.4 });
        FX.text(src.pos.clone().setY(src.pos.y + 2.4), 'SAIU PELA CULATRA', 'miss');
        G.W.later(0.05, () => G.cxCalamity(jb.src, src, 0.8, G.pick(['tropeço', 'vaso', 'tijolo', 'tremor'])), jb.src);
      }
    }
    const r = h0(tgt, o);
    // a passiva: quem bate no usuário da causalidade acumula azar
    if (tgt.el === EL && src && src !== tgt && src.el !== EL && !o.minor && r && r !== 'parry') addDoom(src, 16);
    return r;
  };
})();
