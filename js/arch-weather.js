// Arquétipos do CLIMA: o stand "Estação" controla o tempo atmosférico. Raios do céu e em cadeia, granizo, chuva de sapos,
// bolhas de nuvem que estouram (trovão, chuva, frio, calor), tempo de raio (uma nuvem negra persegue o alvo e descarrega),
// neblina que esconde o usuário, ar rarefeito, umidade, frentes frias, miragens, arco-íris, tornados e a tempestade perfeita.
// Os golpes de área acertam TODOS os inimigos na campanha (foes = G.umbraFoes). Todo dano passa por G.hit.
// Poucas partículas no modo leve (G.Q.low): o navegador sem placa de vídeo sofre com o desenho.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'weather';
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
  const COL = 0x9ad0ff, BOLT = 0xeaf4ff, YEL = 0xfff07a, ICE = 0xdff6ff, CLOUD = 0xf2f5fa, DARK = 0x3c4452, HEAT = 0xffb060;
  const RAINBOW = [0xff4a4a, 0xff9a3a, 0xffe14a, 0x5ad86a, 0x4aa8ff, 0x6a5aff, 0xb05aff];

  // ---------- geometrias e materiais compartilhados (nunca descartados) ----------
  const SEG = keep(new T.CylinderGeometry(1, 1, 1, 4, 1, true)); SEG.rotateX(Math.PI / 2); SEG.translate(0, 0, 0.5);
  const SPH = keep(new T.SphereGeometry(1, 10, 7));
  const ICO = keep(new T.IcosahedronGeometry(1, 0));
  const CONE = keep(new T.ConeGeometry(1, 1, 6)); CONE.rotateX(Math.PI / 2);
  const CYL = keep(new T.CylinderGeometry(1, 1, 1, 20, 1, true)); CYL.translate(0, 0.5, 0);
  const DISC = keep(new T.CircleGeometry(1, 28)); DISC.rotateX(-Math.PI / 2);
  const addM = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const flatM = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });
  const M = {
    bolt: addM(BOLT, 0.95), boltG: addM(0x7ab8ff, 0.35), boltR: addM(0xff8a8a, 0.95),
    ice: new T.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.25, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.9 }),
    frog: new T.MeshStandardMaterial({ color: 0x4caf3c, roughness: 0.55 }), frogB: new T.MeshStandardMaterial({ color: 0xc8e070, roughness: 0.6 }),
    eye: new T.MeshBasicMaterial({ color: 0x101010 }),
    cloud: new T.MeshStandardMaterial({ color: CLOUD, roughness: 1, transparent: true, opacity: 0.92 }),
    dark: new T.MeshStandardMaterial({ color: DARK, roughness: 1, transparent: true, opacity: 0.92 }),
    water: addM(0x6fd0ff, 0.65), heat: addM(HEAT, 0.5), bolt2: addM(YEL, 0.9),
  };
  G.wxMat = M; G.wxGeo = { SEG, SPH, ICO, CONE, CYL, DISC };

  // ---------- poses do usuário ----------
  const PO = G.POSE;
  PO.wxStance = { hips: [0, 0.12, 0], spine: [0.0], chest: [-0.03, 0.1, 0], head: [-0.06, -0.12, 0], legL: [-0.12, 0, 0.12], shinL: [0.18], legR: [0.12, 0, -0.1], shinR: [0.14],
    armL: [-0.35, 0, 0.42], foreL: [-1.2], handL: [0.1], armR: [-0.9, 0, -0.25], foreR: [-0.7], handR: [0.4] }; // uma mão erguida, sentindo o vento
  PO.wxSky = { hips: [0, 0.05, 0], spine: [-0.12], chest: [-0.18, 0, 0], head: [-0.5, 0, 0], legL: [-0.1, 0, 0.12], legR: [0.1, 0, -0.12],
    armL: [-0.6, 0, 0.5], foreL: [-0.6], armR: [-2.9, 0, -0.15], foreR: [-0.05], handR: [0.2] }; // mão direita ao céu

  // ---------- o stand (um boneco por lutador) ----------
  const SLOOK = {
    a: { skin: 0xdbe6f2, robe: 0x34507e, trim: 0xf2d84a, pants: 0x223656, hair: 0xeef4ff, style: 'stand' },
    b: { skin: 0xd6e2d6, robe: 0x2f5e4a, trim: 0xff9a3a, pants: 0x1e3a2e, hair: 0xf4f4e8, style: 'stand' },
  };
  function wStand(f) {
    if (f.stand && f.stand._wx) return f.stand;
    if (f.stand && G.starRemove) G.starRemove(f);
    const alt = G.LOOK.weather2 && f.rig.o === G.LOOK.weather2;
    const rig = new G.Rig(SLOOK[alt ? 'b' : 'a']);
    const st = { rig, anim: new G.Animator(rig, 'stand'), act: null, a: -1, vis: false, pos: f.pos.clone(), yaw: f.yaw, lowS: null, _wx: true };
    rig.setVisible(false);
    G.scene.add(rig.root); G.scene.add(rig.fxGroup);
    f.stand = st;
    return st;
  }
  G.weatherStand = wStand;
  G.weatherPrewarm = (f) => {
    if (!f || f.el !== EL || !G.renderer) return;
    const st = wStand(f);
    st.rig.root.position.set(0, -60, 0); st.rig.setVisible(true); st.rig.setFade(0.6);
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    st.rig.setVisible(false);
  };
  const act = (c, o) => { wStand(c); return G.W.add(new G.StandAct(Object.assign({ owner: c, col: COL, alpha: 0.65 }, o))); };
  const clipC = {};
  const clipOf = (key, keys, opt) => clipC[key] || (clipC[key] = G.makeClip(keys, Object.assign({ out: 0.15 }, opt)));
  const mirror = (p) => (p === 'ePunchR' ? 'ePunchL' : p === 'ePunchL' ? 'ePunchR' : p[0] === '~' ? p.slice(1) : '~' + p);

  // ======================================================================
  // EFEITOS BÁSICOS
  // ======================================================================
  // raio em zigue-zague entre dois pontos (malhas compartilhadas: nada para descartar)
  function boltFx(a, b, o = {}) {
    const g = new T.Group();
    const n = low() ? 5 : 8, w = o.w || 0.05, mat = o.mat || M.bolt;
    const d = tv.copy(b).sub(a); const len = d.length(); if (len < 0.05) return;
    const s1 = new T.Vector3(-d.z, 0, d.x).normalize(); if (s1.lengthSq() < 0.1) s1.set(1, 0, 0);
    const s2 = new T.Vector3().crossVectors(d, s1).normalize();
    let prev = a.clone();
    const seg = (p, q, ww, m) => { const mm = new T.Mesh(SEG, m); mm.position.copy(p); mm.lookAt(q); mm.scale.set(ww, ww, Math.max(0.01, p.distanceTo(q))); g.add(mm); };
    for (let i = 1; i <= n; i++) {
      const q = a.clone().lerp(b, i / n);
      if (i < n) q.addScaledVector(s1, G.rand(-1, 1) * len * 0.07).addScaledVector(s2, G.rand(-1, 1) * len * 0.05);
      seg(prev, q, w, mat);
      if (!low() && o.glow !== false) seg(prev, q, w * 4, M.boltG);
      if (!low() && o.branch !== false && i > 1 && i < n && Math.random() < 0.35) { const e = q.clone().addScaledVector(s1, G.rand(-1, 1) * len * 0.15).addScaledVector(d, -0.08 * Math.random()); seg(q, e, w * 0.6, mat); }
      prev = q;
    }
    FX.temp(g, o.life || 0.24, () => { g.visible = Math.random() < 0.75; });
    return g;
  }
  G.wxBoltFx = boltFx;

  function wet(f, t) {
    if (!alive(f)) return;
    const old = f.buffs.wxWet;
    f.addBuff('wxWet', Math.max(t, old ? old.t : 0), { fx: 0, tick: (ff, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.45 : 0.2)) { b.fx = 0; FX.splash(ff.pos.clone().setY(ff.pos.y + G.rand(0.6, 1.8)), 1, { speed: 1, noGlow: true, size: 0.18 }); } } });
  }
  G.wxWet = wet;
  // acerta um inimigo com os extras do clima: choque (pior se estiver molhado), molhar, frio, cegueira...
  function strike(c, f, p, from) {
    let q = p;
    if (p.zap && f.buffs && f.buffs.wxWet) { q = Object.assign({}, p, { dmg: (p.dmg || 20) * 1.35 }); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'CONDUZ!', 'crit'); }
    const r = G.forcaStrike(c, f, Object.assign({ stun: p.zap ? 0.6 : 0.4 }, q), from);
    if (landed(r)) {
      if (p.wet) wet(f, p.wet);
      if (p.chi) f.chi = Math.max(0, f.chi - p.chi);
      if (p.zap && !low()) FX.glow(f.pos.clone().setY(f.pos.y + 1.1), 4, { color: YEL, speed: 3, size: 0.14 });
    }
    return r;
  }
  G.wxStrike = strike;
  const tgtOf = (c) => (alive(c.opp) && foes(c).includes(c.opp) ? c.opp : foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0]);
  function centerOf(c, p) {
    if (p.at === 'self') return c.pos.clone().setY(0);
    if (p.at === 'front') return inArena(c.front(p.dist || 3, 0).setY(0));
    const o = tgtOf(c);
    if (o && o !== c.opp) return o.pos.clone().setY(0);
    return inArena(c.aimPos(0.3).setY(0));
  }

  // raio que cai do céu num ponto
  function skyBolt(c, at, p = {}) {
    const r = p.r || 1.4, big = !!p.big;
    const top = at.clone().set(at.x + G.rand(-1.5, 1.5), 15, at.z + G.rand(-1.5, 1.5));
    boltFx(top, at.clone().setY(0.05), { w: big ? 0.13 : 0.06, mat: p.red ? M.boltR : M.bolt, life: big ? 0.35 : 0.24 });
    if (big && !low()) boltFx(top.clone().add(new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1))), at.clone().setY(0.05), { w: 0.05, life: 0.3 });
    FX.flash(at.clone().setY(1), p.red ? 0xffb0b0 : BOLT, big ? 4.5 : 2.4, 0.16);
    FX.ring(at.clone().setY(0.1), 0.3, r * 1.4, 0.3, { color: p.red ? 0xff6a5a : YEL });
    FX.glow(at.clone().setY(0.4), big ? 10 : 5, { color: YEL, speed: 5, size: 0.16 });
    if (big) FX.crack(at, r * 1.5, 3);
    if (big || !low()) FX.screen(p.red ? 'rgba(255,200,200,.3)' : 'rgba(230,240,255,.32)', 0.12);
    G.SFX.play('thunder', big ? 1 : 0.6); FX.shake(big ? 0.7 : 0.3);
    let res = false;
    for (const f of foes(c)) {
      if (flatD(f.pos, at) > r + 0.35 || f.pos.y > 7) continue;
      const rr = strike(c, f, Object.assign({ dmg: 20, kb: 3, up: 2 }, p, { zap: true }), at.clone().add(new T.Vector3(0.01, 0, 0)));
      if (!res || res === 'block') res = rr;
    }
    return res;
  }
  G.wxSkyBolt = skyBolt;

  // ---------- coisas caindo do céu (granizo, sapos e, na Causalidade, objetos) ----------
  class Drop {
    constructor(o) {
      Object.assign(this, { wait: 0, g: 38, r: 0.9, hitY: 1.6, land: 0.1 }, o);
      this.y = this.y0 != null ? this.y0 : 10 + Math.random() * 3; this.v = this.v0 || 2; this.done = false;
      this.grp.position.set(this.at.x, this.y, this.at.z); this.grp.visible = false;
      if (this.spinR) this.grp.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      G.scene.add(this.grp);
    }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) return true;
      this.grp.visible = true;
      this.v += this.g * dt; this.y -= this.v * dt;
      this.grp.position.set(this.at.x, Math.max(this.land, this.y), this.at.z);
      if (this.spinR) { this.grp.rotation.x += dt * this.spinR; this.grp.rotation.z += dt * this.spinR * 0.6; }
      if (this.trail) this.trail(this);
      if (this.y <= this.hitY && !this.done) {
        this.done = true;
        const c = this.owner;
        if (c && c.state !== 'dead' || this.always) for (const f of foes(c)) {
          if (flatD(f.pos, this.at) > this.r + 0.3 || f.pos.y > this.hitY + 1.5) continue;
          const res = (this.hit || strike)(c, f, this.p, this.at.clone().add(new T.Vector3(0.01, 0, 0)));
          if (this.onHit) this.onHit(f, res);
        }
      }
      if (this.y <= this.land) { if (this.onLand) this.onLand(this); return false; }
      return true;
    }
    cleanup() { G.scene.remove(this.grp); if (this.dispose) G.disposeObj(this.grp); }
  }
  G.wxDrop = (o) => G.W.add(new Drop(o));

  function hailMesh(s) { const g = new T.Group(); const m = new T.Mesh(ICO, M.ice); m.scale.setScalar(s); g.add(m); return g; }
  function frogMesh() {
    const g = new T.Group();
    const b = new T.Mesh(SPH, M.frog); b.scale.set(0.24, 0.15, 0.28); g.add(b);
    if (!low()) { const belly = new T.Mesh(SPH, M.frogB); belly.scale.set(0.18, 0.08, 0.22); belly.position.y = -0.06; g.add(belly); }
    for (const s of [1, -1]) { const e = new T.Mesh(SPH, M.eye); e.scale.setScalar(0.06); e.position.set(0.1 * s, 0.12, 0.15); g.add(e); }
    return g;
  }
  function cloudMesh(dark, s = 1) {
    const g = new T.Group(), mat = dark ? M.dark : M.cloud;
    const n = low() ? 3 : 5;
    for (let i = 0; i < n; i++) { const m = new T.Mesh(SPH, mat); const a = (i / n) * 6.283; m.position.set(Math.cos(a) * 0.45 * s, (i % 2) * 0.15 * s, Math.sin(a) * 0.3 * s); m.scale.setScalar((0.42 + (i % 3) * 0.08) * s); g.add(m); }
    return g;
  }
  G.wxCloudMesh = cloudMesh;

  // ======================================================================
  // STAND: SOCO / CHUTE / CORTE (com raio, gelo, vento ou água)
  //  p: n, gap, dmg, dmg2, kb, up, heavy, kick, chop, pose, wind, fx('zap'|'ice'|'wind'|'water'), wet, chill, crack, rad
  // ======================================================================
  A.wxPunch = (c, p) => {
    const hitT = p.t || 0.12, n = p.n || 1, gap = p.gap || 0.12;
    const pose = p.pose || (p.kick ? 'eFrontKick' : p.chop ? 'eChopR' : p.upper ? 'eUpperR' : 'ePunchR');
    const wind = p.wind || (p.kick ? 'aCrouch' : 'tWind');
    const dur = hitT + (p.after || 0.3);
    const keys = [[0, 'tStand'], [hitT * 0.55, wind, 'out'], [hitT, pose, 'snap']];
    for (let i = 1; i < n; i++) keys.push([hitT + i * gap - gap * 0.5, 'tWind', 'out'], [hitT + i * gap, i % 2 ? mirror(pose) : pose, 'snap']);
    keys.push([dur + (n - 1) * gap, 'tStand', 'sine']);
    const clip = clipOf('wx_' + pose + wind + n + hitT + gap + (p.after || 0), keys);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([hitT + i * gap, (s) => {
      const pt = s.front(p.kick ? 1.05 : 0.95, p.y || (p.kick ? 1.0 : 1.25));
      const last = i === n - 1;
      const q = last ? p : Object.assign({}, p, { dmg: p.dmg2 || p.dmg * 0.5, kb: 1, up: 0, heavy: false, wet: 0 });
      const fw = G.fwd(s.st.yaw);
      if (p.fx === 'zap') { boltFx(pt.clone().addScaledVector(fw, -0.4), pt.clone().addScaledVector(fw, 0.9), { w: 0.035, life: 0.14, branch: false }); }
      else if (p.fx === 'ice') FX.splash(pt, low() ? 3 : 6, { ice: true, speed: 3, noGlow: true, dir: fw.clone().multiplyScalar(3) });
      else if (p.fx === 'water') FX.splash(pt, low() ? 3 : 7, { speed: 3, dir: fw.clone().multiplyScalar(3), noGlow: low() });
      else FX.wind(pt, low() ? 3 : 7, { dir: fw.clone().multiplyScalar(6), size: 0.4 });
      FX.streak(pt.clone(), fw, 1.4, { speed: 9, life: 0.16, color: i % 2 ? BOLT : COL, w: 2 });
      let res = false;
      for (const f of foes(c)) { if (G.bodyDist(f, pt) > (p.rad || 1.05)) continue; const r = strike(c, f, Object.assign({}, q, { zap: p.fx === 'zap' }), s.st.pos); if (!res || res === 'block') res = r; }
      G.SFX.play(res && res !== 'block' ? (p.heavy && last ? 'heavy' : 'hit') : 'whoosh', 0.5);
      if (p.fx === 'zap' && res) G.SFX.play('zap', 0.4);
      if (p.crack && last) { FX.crack(pt.clone().setY(0), 2.2, 3); FX.dust(pt.clone().setY(0.1), 8, { spread: 1.4 }); FX.shake(0.35); if (p.fx === 'water') FX.splash(pt.clone().setY(0.2), low() ? 6 : 14, { speed: 5 }); }
    }]);
    act(c, { at: 'front', reach: p.reach || 2.2, dur: dur + (n - 1) * gap, clip, ev, spd: 24, lift: 0.15, interrupt: !p.sa });
  };

  // ---------- RAJADA: socos rápidos como uma chuva de pedras, e um soco-trovão no fim ----------
  A.wxRush = (c, p) => {
    const dur = p.dur || 1.0, gap = p.gap || 0.06, reach = p.reach || 2.2;
    let acc = 0, k = 0;
    const finT = dur - 0.2;
    const loop = clipOf('wxrush', [[0, 'ePunchR'], [0.05, 'ePunchL', 'snap'], [0.1, 'ePunchR', 'snap']], { loop: true, noLock: true });
    const finClip = clipOf('wxrushFin', [[0, 'tWind'], [0.1, 'ePunchR', 'snap'], [0.3, 'tStand', 'sine']]);
    act(c, {
      at: 'front', reach, dur: dur + 0.2, clip: loop, cspeed: 1.7, spd: 22, lift: 0.15, interrupt: !p.sa,
      tick: (s, dt) => {
        if (s.t >= finT) return;
        acc -= dt; if (acc > 0) return;
        acc = gap; k++;
        const tgt = s.front(1.1, 1.25);
        if (!low() || k % 2) FX.splash(tgt, 2, { speed: 2.5, noGlow: true, dir: G.fwd(s.st.yaw).multiplyScalar(3) });
        if (k % 2 === 0) G.SFX.play('hit', 0.3);
        for (const o of foes(c)) {
          if (G.bodyDist(o, tgt) > (p.rad || 1.3)) continue;
          G.hit(o, { src: c, dmg: p.dmg || 3, kb: 0.4, up: o.grounded ? 0 : 0.6, stun: 0.3, minor: true, el: EL, dir: dirTo(s.st.pos, o.pos), pos: tgt });
          if (o.state === 'hit') { o.vel.x *= 0.5; o.vel.z *= 0.5; }
          if (p.wet) wet(o, 2);
        }
      },
      ev: [[finT, (s) => {
        s.play(finClip);
        const pt = s.front(1.1, 1.2);
        boltFx(pt.clone().setY(9), pt, { w: 0.07 });
        for (const o of foes(c)) if (G.bodyDist(o, pt) < 1.5) strike(c, o, { dmg: p.fin || 26, kb: p.finKb || 14, up: 5, heavy: true, zap: true }, s.st.pos);
        FX.shake(0.5); G.SFX.play('thunder', 0.7);
      }]],
    });
  };

  // ======================================================================
  // RAIOS: do céu (no alvo, em vários alvos, em sequência) e em cadeia saindo da mão
  //  p: n, gap, delay, all, r, dmg, spread, big, ub, lead
  // ======================================================================
  A.wxBolt = (c, p) => {
    const n = p.n || 1, delay = p.delay != null ? p.delay : 0.4;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.3), () => {
      if (c.state === 'dead') return;
      const list = p.all ? foes(c) : [tgtOf(c)];
      for (const f of list) {
        if (!f || flatD(f.pos, c.pos) > (p.range || 30)) continue;
        const at = (f === c.opp && !p.all ? c.aimPos(p.lead != null ? p.lead : 0.35) : f.pos.clone().addScaledVector(f.vel, p.lead != null ? p.lead : 0.3)).setY(0);
        if (p.spread) { const a = Math.random() * 6.283, r = Math.random() * p.spread; at.x += Math.cos(a) * r; at.z += Math.sin(a) * r; }
        inArena(at);
        if (delay > 0.05) { FX.marker(at, p.r || 1.4, delay, p.red ? 0x501010 : 0x1a2a50); if (!low()) FX.glow(at.clone().setY(8), 3, { color: DARK, speed: 0.5, size: 0.9, alpha: 0.4 }); }
        G.W.later(delay, () => { if (c.state !== 'dead') skyBolt(c, at, p); }, c);
      }
    }, c);
    act(c, { at: 'side', dur: 0.5 + n * (p.gap || 0.3) * 0.5, clip: clipOf('wxsky', [[0, 'tStand'], [0.12, 'aArmsOut', 'io'], [3, 'aArmsOut']]), lift: 0.4, interrupt: false });
  };
  A.wxChain = (c, p) => {
    const range = p.range || 11, hops = p.n || 4;
    let cur = c.handPos('R');
    const hit = new Set();
    let t = 0;
    for (let i = 0; i < hops; i++) {
      G.W.later(t, () => {
        if (c.state === 'dead') return;
        const cand = foes(c).filter((f) => flatD(f.pos, cur) < (i ? 7 : range)).sort((a, b) => (hit.has(a) - hit.has(b)) || flatD(a.pos, cur) - flatD(b.pos, cur));
        const f = cand[0];
        if (!f) { if (i === 0) { boltFx(cur, cur.clone().addScaledVector(c.fwdV, 5), { w: 0.04, life: 0.18 }); FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); } return; }
        const to = f.pos.clone().setY(f.pos.y + 1.1);
        boltFx(cur, to, { w: 0.045, life: 0.2 });
        strike(c, f, { dmg: (p.dmg || 16) * (hit.has(f) ? 0.55 : 1), kb: 2, up: 0, stun: 0.45, zap: true, minor: hit.has(f) }, cur);
        hit.add(f); cur = to;
        G.SFX.play('zap', 0.6);
      }, c);
      t += 0.09;
    }
    FX.glow(c.handPos('R'), 5, { color: YEL, speed: 2, size: 0.15 });
  };

  // ======================================================================
  // GRANIZO e CHUVA DE SAPOS: coisas despencando numa área em volta do(s) alvo(s)
  // ======================================================================
  A.wxHail = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    if (p.big) { // uma pedra de gelo gigante
      for (const f of tg) {
        const at = (f === c.opp ? c.aimPos(0.45) : f.pos.clone()).setY(0); inArena(at);
        FX.marker(at, p.r || 2, 0.8, 0x203048);
        const g = hailMesh(p.size || 1.1);
        G.wxDrop({ owner: c, at, grp: g, wait: 0.35, y0: 16, v0: 4, r: p.r || 2, hitY: 2, spinR: 2, p: { dmg: p.dmg || 40, kb: 8, up: 6, heavy: true, chill: 2 },
          onLand: (d) => { FX.splash(d.at.clone().setY(0.4), low() ? 10 : 24, { ice: true, speed: 6, noGlow: true }); FX.crack(d.at, 3, 3); FX.shake(0.7); G.SFX.play('ice'); G.SFX.play('boom', 0.6); FX.ring(d.at.clone().setY(0.1), 0.4, 3.4, 0.4, { color: ICE }); } });
      }
      G.SFX.play('gust', 0.5);
      return;
    }
    const n = low() ? Math.ceil((p.n || 14) * 0.5) : p.n || 14, R = p.R || 2.6;
    for (const f of tg) {
      const ctr = f.pos.clone().addScaledVector(f.vel, 0.3).setY(0);
      FX.marker(ctr, R, 0.5, 0x203048);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = i < 3 ? Math.random() * 0.6 : Math.sqrt(Math.random()) * R;
        const at = inArena(ctr.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)));
        G.wxDrop({ owner: c, at, grp: hailMesh(G.rand(0.12, 0.22)), wait: 0.25 + i * (p.gap || 0.06) * (low() ? 2 : 1), r: 0.85, p: { dmg: p.dmg || 6, kb: 0.5, minor: true, chill: p.chill || 0.8 },
          onLand: (d) => { FX.splash(d.at.clone().setY(0.15), 2, { ice: true, speed: 2, noGlow: true }); } });
      }
    }
    G.SFX.play('hail', 0.8);
  };
  // sapo pulando depois de cair (só efeito)
  function hopFrog(at) {
    const g = frogMesh(); g.position.copy(at).setY(0.15); g.rotation.y = Math.random() * 6.28;
    const dir = new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1)).normalize(), start = g.position.clone();
    FX.temp(g, low() ? 0.6 : 1.2, (e, k) => {
      const ph = (k * (low() ? 1.5 : 3)) % 1;
      g.position.copy(start).addScaledVector(dir, k * 2).setY(0.15 + Math.sin(ph * Math.PI) * 0.5);
      g.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1);
    });
  }
  A.wxFrogs = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    const n = low() ? Math.ceil((p.n || 12) * 0.5) : p.n || 12, R = p.R || 2.4;
    for (const f of tg) {
      const ctr = f.pos.clone().addScaledVector(f.vel, 0.3).setY(0);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = i < 3 ? Math.random() * 0.6 : Math.sqrt(Math.random()) * R;
        const at = inArena(ctr.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)));
        const g = frogMesh();
        G.wxDrop({ owner: c, at, grp: g, wait: 0.2 + i * (p.gap || 0.07) * (low() ? 2 : 1), r: 0.9, hitY: 1.7, land: 0.15, spinR: 6, p: { dmg: p.dmg || 6, kb: 1, minor: !p.big, slow: p.slow || 1.2, stun: 0.3 },
          onHit: (o, res) => { if (landed(res) && Math.random() < 0.25) FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'croac!', 'miss'); },
          onLand: (d) => { FX.splash(d.at.clone().setY(0.15), 2, { speed: 1.5, noGlow: true, size: 0.2 }); if (!low() || Math.random() < 0.4) hopFrog(d.at); } });
      }
      if (p.king) { // um sapo enorme no fim
        const g = frogMesh(); g.scale.setScalar(5);
        FX.marker(ctr, 2.2, 0.5 + n * 0.07, 0x204010);
        G.wxDrop({ owner: c, at: ctr.clone(), grp: g, wait: 0.5 + n * 0.07, y0: 14, r: 2.2, hitY: 2, land: 0.6, p: { dmg: p.king, kb: 9, up: 7, heavy: true, slow: 2.5 },
          onLand: (d) => { FX.splash(d.at.clone().setY(0.3), low() ? 10 : 22, { speed: 6 }); FX.crack(d.at, 3, 3); FX.shake(0.7); G.SFX.play('croak', 1); G.SFX.play('boom', 0.6); } });
      }
    }
    G.SFX.play('croak', 0.8); G.SFX.play('rain', 0.4);
  };

  // ======================================================================
  // PROJÉTEIS: lança de gelo, gotas, relâmpago horizontal e bolhas de nuvem que estouram
  // ======================================================================
  class Shot {
    constructor(o) {
      Object.assign(this, { spd: 20, r: 0.5, life: 2, pierce: false, home: 0 }, o);
      this.hitSet = new Set(); G.scene.add(this.grp); this.grp.position.copy(this.pos);
    }
    update(dt) {
      this.t += dt; this.life -= dt;
      const c = this.owner;
      if (this.home && this.tgt && alive(this.tgt)) {
        const want = this.tgt.pos.clone().setY(this.tgt.pos.y + 1.1).sub(this.pos).normalize().multiplyScalar(this.spd);
        this.vel.lerp(want, Math.min(1, this.home * dt)); this.vel.setLength(this.spd);
      }
      this.pos.addScaledVector(this.vel, dt);
      this.grp.position.copy(this.pos);
      if (this.vel.lengthSq() > 0.01) this.grp.lookAt(tv.copy(this.pos).add(this.vel));
      if (this.tick) this.tick(this, dt);
      if (this.pos.y < 0.1 || Math.hypot(this.pos.x, this.pos.z) > G.ARENA_R + 1) { this.pop(null); return false; }
      for (const f of foes(c)) {
        if (this.hitSet.has(f) || G.bodyDist(f, this.pos) > this.r) continue;
        this.hitSet.add(f);
        if (this.onHit) this.onHit(this, f);
        if (!this.pierce) { this.pop(f); return false; }
      }
      if (this.life <= 0) { this.pop(null); return false; }
      return true;
    }
    pop(f) { if (this.popped) return; this.popped = true; if (this.onPop) this.onPop(this, f); }
    cleanup() { G.scene.remove(this.grp); }
  }
  G.wxShotC = Shot;
  function shotMesh(kind) {
    const g = new T.Group();
    if (kind === 'ice') { const m = new T.Mesh(CONE, M.ice); m.scale.set(0.12, 0.12, 0.9); g.add(m); }
    else if (kind === 'water') { const m = new T.Mesh(SPH, M.water); m.scale.set(0.14, 0.14, 0.3); g.add(m); }
    else if (kind === 'bolt') { const m = new T.Mesh(SPH, M.bolt2); m.scale.set(0.12, 0.12, 0.6); g.add(m); }
    else if (kind === 'heat') { const m = new T.Mesh(SPH, M.heat); m.scale.set(0.35, 0.35, 0.35); g.add(m); }
    return g;
  }
  A.wxShot = (c, p) => {
    const n = p.n || 1, spread = p.spread || 0.12, kind = p.kind || 'ice';
    const start = c.handPos('R').addScaledVector(c.fwdV, 0.4);
    const list = foes(c);
    for (let i = 0; i < n; i++) {
      const o = p.multi && list.length ? list[i % list.length] : tgtOf(c);
      const aim = o ? (o === c.opp ? c.aimPos(0.25) : o.pos.clone()).setY((o.pos.y || 0) + 1.1) : start.clone().addScaledVector(c.fwdV, 10);
      const d = aim.sub(start); d.applyAxisAngle(new T.Vector3(0, 1, 0), (i - (n - 1) / 2) * spread); d.normalize();
      G.W.later(i * (p.gap || 0), () => {
        if (c.state === 'dead') return;
        const sh = new Shot({ owner: c, grp: shotMesh(kind), pos: start.clone(), vel: d.clone().multiplyScalar(p.spd || 24), r: p.r || 0.55, life: p.life || 1.4, pierce: !!p.pierce,
          tick: (q) => { if ((q._f = (q._f || 0) + 1) % (low() ? 4 : 2) === 0) { if (kind === 'bolt') FX.glow(q.pos, 1, { color: YEL, speed: 0.3, size: 0.18 }); else if (kind === 'ice') FX.glow(q.pos, 1, { color: ICE, speed: 0.2, size: 0.12 }); else if (kind === 'heat') FX.flame(q.pos, 1, { spread: 0.3, size: 0.4 }); else FX.splash(q.pos, 1, { speed: 0.5, noGlow: true, size: 0.15 }); } },
          onHit: (q, f) => { strike(c, f, Object.assign({ dmg: 14, kb: 3, up: 0.5 }, p, { zap: kind === 'bolt' || p.zap }), q.pos.clone().addScaledVector(q.vel, -0.05)); },
          onPop: (q) => { if (kind === 'ice') FX.splash(q.pos, 4, { ice: true, speed: 2.5, noGlow: true }); else if (kind === 'water') FX.splash(q.pos, 5, { speed: 3 }); else FX.flash(q.pos, kind === 'heat' ? HEAT : YEL, 0.8, 0.1); } });
        if (kind === 'bolt') boltFx(start.clone(), start.clone().addScaledVector(d, 3), { w: 0.03, life: 0.12, branch: false, glow: false });
        G.W.add(sh);
      }, c);
    }
    G.SFX.play(kind === 'bolt' ? 'zap' : kind === 'ice' ? 'ice' : kind === 'heat' ? 'fire' : 'splash', 0.6);
  };
  // bolhas de nuvem: sobem da mão, flutuam devagar até o alvo e estouram com o clima que guardam
  function popCloud(c, at, kind, p) {
    const r = p.r || 1.8;
    if (kind === 'thunder' || kind === 'ball') { boltFx(at.clone().setY(at.y + 2.5), at.clone().setY(0.05), { w: 0.06 }); G.SFX.play('thunder', 0.6); }
    else if (kind === 'rain') { FX.splash(at, low() ? 6 : 14, { speed: 4 }); G.SFX.play('splash', 0.7); }
    else if (kind === 'cold') { FX.splash(at, low() ? 6 : 14, { ice: true, speed: 4, noGlow: true }); G.SFX.play('ice', 0.7); }
    else if (kind === 'heat') { FX.flame(at, low() ? 6 : 14, { spread: 1.2, size: 0.6 }); G.SFX.play('fire', 0.7); }
    FX.ring(at.clone(), 0.2, r * 1.3, 0.3, { color: kind === 'heat' ? HEAT : kind === 'cold' ? ICE : kind === 'rain' ? 0x6fd0ff : YEL, vertical: new T.Vector3(0, 1, 0) });
    if (!low()) FX.smoke(at, 4, { color: CLOUD, alpha: 0.5, size: 0.7, up: 0.4 });
    for (const f of foes(c)) {
      if (f.pos.distanceTo(tv.copy(at).setY(Math.max(0, at.y - 1))) > r + 0.6) continue;
      const q = { dmg: p.dmg || 22, kb: 4, up: 2 };
      if (kind === 'thunder' || kind === 'ball') q.zap = true;
      else if (kind === 'rain') { q.wet = 4; q.slow = 1.5; }
      else if (kind === 'cold') { q.chill = 2; q.root = 0.6; }
      else if (kind === 'heat') { q.burn = 3; q.burnDps = 8; }
      strike(c, f, q, at.clone().setY(0));
    }
  }
  A.wxCloud = (c, p) => {
    const n = p.n || 1, kinds = p.kinds || [p.kind || 'thunder'];
    const list = foes(c);
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % kinds.length];
      const o = list.length ? (p.multi ? list[i % list.length] : tgtOf(c)) : null;
      const a = c.yaw + (i - (n - 1) / 2) * 0.6;
      const start = c.pos.clone().add(new T.Vector3(Math.sin(a) * 0.8, c.pos.y + 1.6 + i * 0.15, Math.cos(a) * 0.8));
      const g = cloudMesh(kind === 'thunder' || kind === 'ball', kind === 'ball' ? 0.5 : 0.6);
      if (kind === 'ball') { const core = new T.Mesh(SPH, M.bolt2); core.scale.setScalar(0.35); g.add(core); }
      if (kind === 'heat') { const core = new T.Mesh(SPH, M.heat); core.scale.setScalar(0.3); g.add(core); }
      const sh = new Shot({ owner: c, grp: g, pos: start, vel: new T.Vector3(Math.sin(a), 0.6, Math.cos(a)).multiplyScalar(p.spd || 6), spd: p.spd || 6, home: 2.5, tgt: o, r: 0.9, life: p.life || 3.2,
        tick: (q, dt) => {
          q.grp.rotation.y += dt * 2;
          if (kind === 'ball') { q.zt = (q.zt || 0) - dt; if (q.zt <= 0) { q.zt = 0.32; const f = foes(c).find((x) => x.pos.distanceTo(q.pos) < 2.6); if (f) { const to = f.pos.clone().setY(f.pos.y + 1.1); boltFx(q.pos.clone(), to, { w: 0.03, life: 0.12, branch: false, glow: false }); strike(c, f, { dmg: p.zdmg || 4, kb: 0.5, minor: true, zap: true }, q.pos); G.SFX.play('zap', 0.3); } } }
          else if (!low() && Math.random() < 0.15) FX.smoke(q.pos, 1, { color: kind === 'thunder' ? DARK : CLOUD, alpha: 0.35, size: 0.5, up: 0.1 });
        },
        onPop: (q) => popCloud(c, q.pos.clone(), kind, p) });
      G.W.add(sh);
    }
    G.SFX.play('poof', 0.6);
  };

  // ======================================================================
  // TEMPO DE RAIO: uma nuvem negra nasce sobre o alvo, persegue-o carregando e descarrega um raio enorme
  // ======================================================================
  A.wxTempo = (c, p) => {
    const tg = p.all ? foes(c) : [tgtOf(c)].filter(Boolean);
    const dur = p.dur || 1.6;
    for (const f of tg) {
      const g = cloudMesh(true, 1.3); g.position.copy(f.pos).setY(7); G.scene.add(g);
      let el = 0, fired = 0;
      const n = p.n || 1;
      G.W.add({
        owner: c, t: 0, update(dt) {
          el += dt;
          if (c.state === 'dead') return false;
          if (alive(f) && el < dur) { g.position.x += (f.pos.x - g.position.x) * Math.min(1, dt * (p.follow || 3)); g.position.z += (f.pos.z - g.position.z) * Math.min(1, dt * (p.follow || 3)); }
          const k = Math.min(1, el / dur); g.scale.setScalar(0.6 + k * 0.8); g.rotation.y += dt;
          if (el < dur && Math.random() < (low() ? 0.06 : 0.2)) boltFx(g.position.clone().add(new T.Vector3(G.rand(-1, 1), -0.2, G.rand(-1, 1))), g.position.clone().add(new T.Vector3(G.rand(-1.5, 1.5), -1.4, G.rand(-1.5, 1.5))), { w: 0.02, life: 0.08, glow: false, branch: false });
          if (el > dur - 0.45 && !this.mk) { this.mk = true; FX.marker(g.position.clone().setY(0), p.r || 2, 0.45, 0x101830); }
          if (el >= dur + fired * (p.gap || 0.35) && fired < n) {
            fired++;
            skyBolt(c, g.position.clone().setY(0), { dmg: p.dmg || 40, r: p.r || 2, big: true, heavy: fired === n, kb: 6, up: fired === n ? 7 : 2, ub: p.ub });
          }
          if (fired >= n) { g.scale.multiplyScalar(1 - dt * 5); return el < dur + n * (p.gap || 0.35) + 0.3; }
          return true;
        },
        cleanup() { G.scene.remove(g); },
      });
    }
    G.SFX.play('rumble', 0.6);
    act(c, { at: 'side', dur: 0.9, clip: clipOf('wxtempo', [[0, 'tStand'], [0.15, 'eHammerUp', 'io'], [3, 'eHammerUp']]), lift: 0.4, interrupt: false });
  };

  // ======================================================================
  // PRESSÃO DO AR: o ar em volta do alvo é sugado e implode
  // ======================================================================
  A.wxPressure = (c, p) => {
    const ctr = centerOf(c, p), r = p.r || 3.6, t = p.delay || 0.55;
    FX.ring(ctr.clone().setY(0.6), r * 1.3, 0.3, t, { color: COL, alpha: 0.6, vertical: new T.Vector3(0, 1, 0) });
    FX.ring(ctr.clone().setY(0.15), r * 1.2, 0.3, t, { color: CLOUD, alpha: 0.5 });
    let el = 0;
    G.W.add({
      owner: c, t: 0, update(dt) {
        el += dt;
        for (const f of foes(c)) { const d = flatD(f.pos, ctr); if (d < r + 0.5 && d > 0.4 && !f.boss) { const v = dirTo(f.pos, ctr); f.pos.addScaledVector(v, Math.min(d, (p.pull || 5) * dt)); } }
        if (!low() || Math.random() < 0.5) FX.wind(ctr.clone().add(new T.Vector3(G.rand(-r, r), G.rand(0.3, 2), G.rand(-r, r))), 1, { dir: new T.Vector3(0, 0, 0), spread: 0.3 });
        if (el >= t) {
          FX.flash(ctr.clone().setY(1), CLOUD, r * 1.2, 0.2); FX.ring(ctr.clone().setY(0.2), 0.3, r * 1.5, 0.35, { color: COL });
          FX.wind(ctr.clone().setY(1), low() ? 8 : 18, { spread: 4 }); FX.shake(0.5); G.SFX.play('boom', 0.7); G.SFX.play('gust', 0.7);
          for (const f of foes(c)) if (flatD(f.pos, ctr) < r + 0.4 && f.pos.y < 4) strike(c, f, Object.assign({ dmg: 30, kb: 9, up: 5, heavy: true }, p), ctr);
          return false;
        }
        return true;
      },
    });
    G.SFX.play('wind', 0.7);
  };

  // ======================================================================
  // ZONAS DE CLIMA: chuva, neblina, calor, frio, ar rarefeito, umidade, vento contrário, sol
  //  p: kind, at, follow ('self'|'target'), r, dur, dmg, heal
  // ======================================================================
  const ZCOL = { rain: 0x4a8ac8, fog: 0xe8eef4, heat: 0xff9a40, cold: 0xcfefff, thin: 0xb8d8ff, humid: 0x7ab8d8, headwind: 0xdff6ff, sun: 0xffe07a, storm: 0x2a3448 };
  A.wxZone = (c, p) => {
    const kind = p.kind || 'rain', r = p.r || 3.2, dur = p.dur || 4;
    const ftg = p.follow === 'target' ? tgtOf(c) : null;
    const ctr = p.follow === 'self' ? c.pos.clone().setY(0) : ftg && p.at !== 'front' ? ftg.pos.clone().setY(0) : centerOf(c, p);
    const grp = new T.Group();
    const disc = new T.Mesh(DISC, flatM(ZCOL[kind], kind === 'fog' ? 0.35 : 0.22)); disc.position.y = 0.04; disc.scale.setScalar(r); grp.add(disc);
    let wall = null;
    if (kind === 'fog' || kind === 'thin' || kind === 'sun' || kind === 'heat') { wall = new T.Mesh(CYL, (kind === 'fog' ? flatM : addM)(ZCOL[kind], kind === 'fog' ? 0.2 : 0.1)); wall.scale.set(r, kind === 'fog' ? 2.6 : 3.5, r); grp.add(wall); }
    let cloud = null;
    if (kind === 'rain' || kind === 'humid' || kind === 'cold') { cloud = cloudMesh(kind === 'rain', 1.6); cloud.position.y = 6; grp.add(cloud); }
    grp.position.copy(ctr); G.scene.add(grp);
    let el = 0, acc = 0, fx = 0, n = 0;
    G.W.add({
      owner: c, t: 0, update(dt) {
        el += dt;
        if (el > dur || c.state === 'dead') return false;
        if (p.follow === 'self') grp.position.lerp(tv.copy(c.pos).setY(0), Math.min(1, dt * 8));
        else if (ftg && alive(ftg)) grp.position.lerp(tv.copy(ftg.pos).setY(0), Math.min(1, dt * (p.chase || 2.5)));
        const at = grp.position;
        const fade = Math.min(1, el / 0.3, (dur - el) / 0.4);
        disc.material.opacity = (kind === 'fog' ? 0.35 : 0.22) * fade; if (wall) wall.material.opacity = (kind === 'fog' ? 0.2 : 0.1) * fade;
        if (cloud) cloud.rotation.y += dt * 0.4;
        // partículas (poucas no modo leve)
        fx += dt;
        if (fx > (low() ? 0.16 : 0.06)) {
          fx = 0;
          const q = new T.Vector3(at.x + G.rand(-r, r) * 0.8, 0, at.z + G.rand(-r, r) * 0.8);
          if (kind === 'rain' || kind === 'humid') { FX.glow(q.clone().setY(5), 1, { color: 0xbfe8ff, speed: 0.1, dir: new T.Vector3(0, -16, 0), size: 0.07, life: 0.6 }); if (Math.random() < 0.5) FX.splash(q.setY(0.1), 1, { speed: 1, noGlow: true, size: 0.15 }); }
          else if (kind === 'fog') FX.smoke(q.setY(G.rand(0.3, 1.8)), 1, { color: 0xe8eef4, alpha: 0.4, size: 1.2, up: 0.1 });
          else if (kind === 'heat') FX.glow(q.setY(G.rand(0.2, 2)), 1, { color: HEAT, speed: 0.6, grav: -2, size: 0.3, alpha: 0.35 });
          else if (kind === 'cold') FX.glow(q.setY(G.rand(1, 4)), 1, { color: 0xffffff, speed: 0.4, grav: 1.5, size: 0.12 });
          else if (kind === 'thin' || kind === 'headwind') FX.wind(q.setY(G.rand(0.4, 2)), 1, { spread: 1 });
          else if (kind === 'sun') FX.glow(q.setY(G.rand(0.3, 2.5)), 1, { color: 0xfff0a0, speed: 0.3, grav: -1, size: 0.22 });
        }
        const inside = foes(c).filter((f) => flatD(f.pos, at) < r + 0.3);
        // efeitos contínuos
        if (kind === 'fog' && flatD(c.pos, at) < r) c.cloakT = Math.max(c.cloakT || 0, G.W.time + 0.3);
        if (kind === 'headwind') for (const f of inside) { if (!f.boss) { const v = dirTo(c.pos, f.pos); f.pos.addScaledVector(v, (p.push || 3.2) * dt); inArena(f.pos); } }
        acc += dt;
        if (acc >= (p.tick || 0.5)) {
          acc = 0; n++;
          for (const f of inside) {
            if (kind === 'fog') { if (G.smokeBlind) G.smokeBlind(f, 0.8); }
            else if (kind === 'rain' || kind === 'humid') { wet(f, 2.5); f.slowT = Math.max(f.slowT, kind === 'humid' ? 0.9 : 0.6); if (kind === 'humid') f.chi = Math.max(0, f.chi - 3); }
            else if (kind === 'cold') { f.slowT = Math.max(f.slowT, 0.7); if (n % 3 === 0) { f.rootT = Math.max(f.rootT, 0.5); FX.splash(f.pos.clone().setY(0.3), 4, { ice: true, speed: 2, noGlow: true }); } }
            else if (kind === 'thin') { f.chi = Math.max(0, f.chi - (p.chi || 5)); f.slowT = Math.max(f.slowT, 0.6); if (Math.random() < 0.3) FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'sem ar', 'miss'); }
            if (p.dmg) G.hit(f, { src: c, dmg: p.dmg, kb: 0, minor: true, el: EL, dir: dirTo(at, f.pos), burn: kind === 'heat' ? 0 : undefined });
          }
          if (kind === 'sun' && flatD(c.pos, at) < r && p.heal) { c.hp = Math.min(c.maxHp, c.hp + p.heal); FX.text(c.pos.clone().setY(c.pos.y + 2.1), '+' + p.heal, 'heal'); }
          if (p.onTick) p.onTick(at, inside, n);
        }
        return true;
      },
      cleanup() { G.scene.remove(grp); disc.material.dispose(); if (wall) wall.material.dispose(); },
    });
    G.SFX.play(kind === 'rain' || kind === 'humid' ? 'rain' : kind === 'fog' ? 'smoke' : kind === 'cold' ? 'ice' : kind === 'heat' ? 'fire' : 'wind', 0.6);
  };

  // ======================================================================
  // GEADA: congela no lugar (prende) e depois a casca de gelo estoura
  // ======================================================================
  function freeze(c, f, p) {
    const hold = p.hold || 1.3;
    const first = G.hit(f, { src: c, dmg: p.dmg0 || 6, kb: 0, stun: hold + 0.2, el: EL, ub: true, minor: true, dir: dirTo(c.pos, f.pos) });
    if (!first || first === 'parry') return;
    f.rootT = Math.max(f.rootT, hold); f.vel.set(0, Math.min(0, f.vel.y), 0);
    if (f.state !== 'dead' && f.state !== 'down' && !f.boss) { f.endMove && f.endMove(); f.state = 'hit'; f.stun = Math.max(f.stun || 0, hold); }
    const shell = new T.Mesh(ICO, new T.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.2, transparent: true, opacity: 0.55, flatShading: true }));
    FX.temp(shell, hold + 0.1, (e, k) => { const s = Math.min(1, (k * (hold + 0.1)) / 0.2); shell.position.set(f.pos.x, f.pos.y + 1, f.pos.z); shell.scale.set(0.8 * s, 1.25 * s, 0.8 * s); shell.rotation.y += 0.01; });
    G.W.later(hold, () => {
      if (!alive(f)) return;
      strike(c, f, Object.assign({ dmg: 24, kb: 5, up: 4, heavy: true, ub: true }, p), f.pos.clone().add(new T.Vector3(0.01, 0, 0)));
      FX.splash(f.pos.clone().setY(1), low() ? 8 : 18, { ice: true, speed: 5, noGlow: true }); G.SFX.play('ice', 0.9); FX.shake(0.4);
    }, c);
  }
  A.wxFreeze = (c, p) => {
    const ctr = centerOf(c, p), r = p.r || 2.2;
    const caught = foes(c).filter((f) => flatD(f.pos, p.all ? f.pos : ctr) < (p.all ? 99 : r + 0.5) && flatD(f.pos, c.pos) < (p.range || 40) && f.pos.y < 4);
    FX.ring(ctr.clone().setY(0.1), 0.3, r * 1.3, 0.4, { color: ICE });
    if (!p.all) FX.splash(ctr.clone().setY(0.3), low() ? 5 : 10, { ice: true, speed: 3, noGlow: true });
    if (!caught.length) { FX.text(ctr.clone().setY(1.6), 'errou', 'miss'); return; }
    for (const f of caught) freeze(c, f, p);
    G.SFX.play('ice');
  };

  // ======================================================================
  // DEFESAS: armadura de nuvem, muralha de ar, para-raios, céu limpo, arco-íris, olho do furacão
  // ======================================================================
  A.wxSuit = (c, p) => {
    const t = p.t || 5;
    c.addBuff('shieldHp', t, { hp: p.hp || 110 });
    if (p.float) c.addBuff('float', t);
    const g = cloudMesh(false, 0.55); G.scene.add(g);
    FX.temp(new T.Group(), t, (e, k) => {
      const b = c.buffs.shieldHp, live = b && b.hp > 0 && c.state !== 'dead';
      g.visible = live; g.position.set(c.pos.x, c.pos.y + 1.0, c.pos.z); g.rotation.y += 0.05;
      g.children.forEach((m, i) => { const a = i * 1.3 + k * 30; m.position.set(Math.cos(a) * 0.7, (i % 3) * 0.45 - 0.4, Math.sin(a) * 0.7); });
      if (!live || k >= 0.999) { e.life = Math.min(e.life, 0.01); G.scene.remove(g); }
    });
    FX.smoke(c.pos.clone().setY(1), low() ? 4 : 10, { color: CLOUD, alpha: 0.5, size: 0.9 });
    if (p.heal) G.leechHeal(c, p.heal);
    G.SFX.play('poof', 0.7);
  };
  A.wxWall = (c, p) => {
    c.addBuff('reflect', p.t || 3.5);
    c.addBuff('armor', p.t || 3.5, { val: p.val || 0.3 });
    A.fNova(c, { at: 'self', r: p.r || 3.2, dmg: p.dmg || 10, kb: 14, up: 3, kind: 'wind', shake: 0.3 });
    const sh = new T.Mesh(SPH, addM(COL, 0.12));
    FX.temp(sh, p.t || 3.5, (e, k) => { sh.position.set(c.pos.x, c.pos.y + 1, c.pos.z); sh.scale.setScalar(1.5 + Math.sin(k * 50) * 0.05); if (c.state === 'dead') e.life = 0.01; });
  };
  A.wxRod = (c, p) => {
    c.addBuff('wxRod', p.t || 6, { n: p.n || 3, dmg: p.dmg || 26 });
    boltFx(c.pos.clone().setY(14), c.pos.clone().setY(2.2), { w: 0.05, life: 0.2 });
    FX.glow(c.pos.clone().setY(2), 10, { color: YEL, speed: 3 }); G.SFX.play('thunder', 0.5);
    if (p.armor) c.addBuff('armor', p.t || 6, { val: p.armor });
  };
  A.wxClear = (c, p) => {
    c.slowT = 0; c.rootT = 0; c.blindT = 0; c.sblindT = 0;
    for (const k of ['burn', 'bflame', 'hvDecel', 'wxWet', 'wxWeak', 'cxJinx', 'cxFate', 'umSealed', 'puppet']) if (c.buffs[k]) { const b = c.buffs[k]; delete c.buffs[k]; if (b.end) try { b.end(c, Object.assign(b, { t: 1 })); } catch (e) {} }
    if (p.hp) G.leechHeal(c, p.hp);
    FX.ring(c.pos.clone().setY(0.1), 0.3, 4, 0.5, { color: YEL }); FX.screen('rgba(255,250,210,.3)', 0.3);
    FX.glow(c.pos.clone().setY(2.5), low() ? 6 : 14, { color: 0xfff0a0, speed: 3, grav: -2 });
    G.SFX.play('chi');
  };
  function rainbowFx(c, at, R = 3.5, life = 1.6) {
    const n = low() ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(new T.TorusGeometry(R - i * 0.17 * (7 / n), 0.085 * (7 / n) * 0.8, 4, 28, Math.PI), addM(RAINBOW[Math.round(i * (6 / Math.max(1, n - 1)))], 0.55));
      m.position.copy(at); m.rotation.y = c.yaw + Math.PI / 2;
      FX.temp(m, life, (e, k) => { m.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6); const s = Math.min(1, 0.2 + k * 4); m.scale.set(s, s, 1); });
    }
  }
  G.wxRainbow = rainbowFx;
  A.wxRainbow = (c, p) => {
    rainbowFx(c, c.pos.clone().setY(0), 3.2, 2);
    const t = p.t || 5, tot = p.hp || 70;
    c.addBuff('wxRegen', t, { fx: 0, tick: (f, dt, b) => { if (f.state === 'dead') return; f.hp = Math.min(f.maxHp, f.hp + (tot / t) * dt); b.fx += dt; if (b.fx > (low() ? 0.4 : 0.18)) { b.fx = 0; FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { color: G.pick(RAINBOW), speed: 0.6, grav: -1.5, size: 0.2 }); } } });
    if (p.power) c.addBuff('power', t, { val: p.power });
    FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'arco-íris', 'heal'); G.SFX.play('chi'); G.SFX.play('hsun', 0.5);
  };
  A.wxEye = (c, p) => {
    const t = p.t || 4;
    c.addBuff('armor', t, { val: p.val || 0.45 });
    c.addBuff('wxEye', t, { acc: 0, fx: 0, tick: (f, dt, b) => {
      if (f.state === 'dead') return;
      b.fx += dt; if (b.fx > (low() ? 0.15 : 0.06)) { b.fx = 0; FX.swirl(f.pos, 2.6, 3, low() ? 2 : 4, { w: 10, up: 2, size: 0.4, alpha: 0.35 }); }
      b.acc += dt;
      for (const o of foes(f)) { const d = flatD(o.pos, f.pos); if (d < 3 && !o.boss) { o.pos.addScaledVector(dirTo(f.pos, o.pos), 4 * dt); inArena(o.pos); } }
      if (b.acc >= 0.5) { b.acc = 0; for (const o of foes(f)) if (flatD(o.pos, f.pos) < 3.2) G.hit(o, { src: f, dmg: p.dmg || 5, kb: 2, minor: true, el: EL, dir: dirTo(f.pos, o.pos) }); }
    } });
    G.SFX.play('wind', 0.8);
  };

  // ======================================================================
  // MOBILIDADE: correnteza de vento, salto na nuvem, viagem do raio, miragem, ponte de arco-íris
  // ======================================================================
  A.wxRide = (c, p) => {
    A.dash(c, Object.assign({ dist: 7, spd: 24, inv: 0.25 }, p));
    if (c.dash) c.dash.trail = (f) => { FX.wind(f.pos.clone().setY(f.pos.y + 1), low() ? 1 : 3, { size: 0.5, alpha: 0.35 }); if (!low() && Math.random() < 0.3) FX.smoke(f.pos.clone().setY(f.pos.y + 0.3), 1, { color: CLOUD, alpha: 0.4, size: 0.6 }); };
    if (p.fog) A.wxZone(c, { kind: 'fog', at: 'self', r: 2.6, dur: p.fog });
  };
  A.wxCloudStep = (c, p) => {
    A.leap(c, Object.assign({ vy: 12, fwd: 4, float: 0.7 }, p));
    const g = cloudMesh(false, 0.8); g.position.copy(c.pos).setY(0.3);
    FX.temp(g, 0.8, (e, k) => { g.scale.setScalar(1 - k * 0.8); g.position.y = 0.3 + k * 0.4; });
    G.SFX.play('poof', 0.6);
  };
  function teleport(c, to) {
    to.y = Math.max(0, c.pos.y); inArena(to);
    c.pos.copy(to); c.rig.root.position.copy(to); c.rig.resetChains && c.rig.resetChains();
    c.dash = null; c.vel.x = 0; c.vel.z = 0;
  }
  G.wxTeleport = teleport;
  A.wxBoltStep = (c, p) => {
    const o = tgtOf(c);
    const from = c.pos.clone().setY(c.pos.y + 1);
    let to;
    if (p.to === 'back') to = c.pos.clone().addScaledVector(c.fwdV, -(p.d || 6));
    else if (o && flatD(o.pos, c.pos) < (p.range || 14)) { const d = dirTo(c.pos, o.pos); to = o.pos.clone().addScaledVector(d, p.d || 1.4); }
    else to = c.pos.clone().addScaledVector(c.fwdV, p.d || 7);
    teleport(c, to);
    boltFx(from, c.pos.clone().setY(c.pos.y + 1), { w: 0.07, life: 0.25 });
    c.inv = Math.max(c.inv, 0.2);
    G.SFX.play('thunder', 0.5); G.SFX.play('zap', 0.6);
    if (o && p.hit) {
      c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      G.W.later(0.06, () => { if (alive(o) && flatD(o.pos, c.pos) < 3) strike(c, o, Object.assign({ dmg: 20, kb: 8, up: 2, zap: true }, p.hit), c.pos); }, c);
      act(c, { at: 'front', reach: 1.5, dur: 0.45, clip: clipOf('wxbstep', [[0, 'tWind'], [0.08, 'ePunchR', 'snap'], [0.4, 'tStand', 'sine']]), lift: 0.15 });
    }
  };
  // miragem: uma imagem tremeluzente fica no lugar e você escorrega para o lado; o adversário mira na miragem
  A.wxMirage = (c, p) => {
    const old = c.pos.clone();
    const side = c.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    const t = p.t || 3;
    c.addBuff('wxMirage', t, { pos: old.clone() });
    c.cloakT = Math.max(c.cloakT || 0, G.W.time + Math.min(1.2, t));
    A.dash(c, { dist: p.d || 5, spd: 22, inv: 0.3 });
    if (c.dash) c.dash.vel.copy(side.multiplyScalar(22)), (c.dash.trail = (f) => { if (!low()) FX.glow(f.pos.clone().setY(1), 1, { color: HEAT, speed: 0.3, size: 0.3, alpha: 0.3 }); });
    const col = new T.Mesh(CYL, addM(HEAT, 0.18)); col.scale.set(0.45, 1.9, 0.45); col.position.copy(old).setY(0);
    FX.temp(col, t, (e, k) => { col.scale.x = col.scale.z = 0.4 + Math.sin(k * 60) * 0.08; col.material.opacity = 0.18 * (1 - k * 0.5); if (!low() && Math.random() < 0.3) FX.glow(old.clone().setY(G.rand(0.2, 1.9)), 1, { color: 0xfff0d0, speed: 0.4, size: 0.25, alpha: 0.4 }); if (!c.buffs.wxMirage) e.life = 0.01; });
    G.SFX.play('whoosh', 0.6);
  };
  const m0 = G.smokeMiss;
  G.smokeMiss = (c, aim, ground) => {
    if (m0) m0(c, aim, ground);
    const o = c && c.opp;
    if (o && o.buffs && o.buffs.wxMirage && c !== o) { const mp = o.buffs.wxMirage.pos; aim.x = mp.x + G.rand(-0.3, 0.3); aim.z = mp.z + G.rand(-0.3, 0.3); }
  };
  const v0 = G.smokeVeiled;
  G.smokeVeiled = (o) => (v0 ? v0(o) : false) || !!(o && o.buffs && o.buffs.wxMirage);
  A.wxRainbowLeap = (c, p) => {
    // salto em arco (movido à mão: a física do golpe freia a velocidade horizontal no ar)
    const o = tgtOf(c), from = c.pos.clone().setY(0);
    const dist = o ? Math.max(1, Math.min(p.fwd || 9, flatD(o.pos, c.pos) - 1.1)) : p.fwd || 9;
    const dir = o ? dirTo(c.pos, o.pos) : c.fwdV, to = inArena(from.clone().addScaledVector(dir, dist));
    const dur = p.dur || 0.55, H = p.h || 3;
    rainbowFx(c, from, 2.2, 1.2);
    c.inv = Math.max(c.inv, 0.3);
    let el = 0, fx = 0;
    G.W.add({
      owner: c, t: 0, update(dt) {
        el += dt;
        if (c.state === 'dead' || c.state === 'hit' || c.state === 'down') return false;
        const k = Math.min(1, el / dur);
        c.pos.lerpVectors(from, to, k); c.pos.y = 4 * H * k * (1 - k); c.vel.set(0, 0, 0); c.grounded = false;
        fx += dt; if (fx > (low() ? 0.08 : 0.04)) { fx = 0; FX.glow(c.pos.clone().setY(c.pos.y + 0.8), 1, { color: G.pick(RAINBOW), speed: 0.3, size: 0.3, alpha: 0.6 }); }
        if (k >= 1) { c.pos.y = 0; c.grounded = true; A.fNova(c, { at: 'self', r: p.r || 2.8, dmg: p.dmg || 24, kb: 9, up: 4, kind: 'sun', shake: 0.4 }); rainbowFx(c, c.pos.clone().setY(0), 2.6, 0.8); return false; }
        return true;
      },
    });
    G.SFX.play('hsun', 0.5);
  };

  // ======================================================================
  // SUPREMAS
  // ======================================================================
  let veil = null;
  const veilEl = () => { if (veil || typeof document === 'undefined') return veil; veil = document.getElementById('wxveil'); if (!veil) { veil = document.createElement('div'); veil.id = 'wxveil'; document.body.appendChild(veil); } return veil; };
  // TEMPESTADE PERFEITA: o céu escurece, chove em todos, raios caem sem parar em cada inimigo
  A.wxStorm = (c, p) => {
    const dur = p.dur || 7, v = veilEl();
    if (v) v.style.opacity = '1';
    let el = 0, bt = 0.6, rt = 0, fx = 0;
    G.W.add({
      owner: c, t: 0, update(dt) {
        el += dt;
        if (el > dur || c.state === 'dead' || G.mode !== 'fight') return false;
        fx += dt;
        if (fx > (low() ? 0.12 : 0.05)) { fx = 0; const q = new T.Vector3(c.pos.x + G.rand(-12, 12), 6, c.pos.z + G.rand(-12, 12)); FX.glow(q, 1, { color: 0xbfe8ff, speed: 0.1, dir: new T.Vector3(0, -18, 0), size: 0.07, life: 0.5 }); }
        rt -= dt;
        if (rt <= 0) { rt = 0.5; for (const f of foes(c)) { wet(f, 1.5); f.slowT = Math.max(f.slowT, 0.6); } if (Math.random() < 0.4) G.SFX.play('rain', 0.5); }
        bt -= dt;
        if (bt <= 0) {
          bt = p.every || 0.75;
          for (const f of foes(c)) {
            const at = f.pos.clone().addScaledVector(f.vel, 0.25).setY(0); at.x += G.rand(-0.6, 0.6); at.z += G.rand(-0.6, 0.6); inArena(at);
            FX.marker(at, 1.5, 0.3, 0x101830);
            G.W.later(0.3, () => skyBolt(c, at, { dmg: p.dmg || 16, r: 1.5, kb: 3, up: 2, stun: 0.5 }), c);
          }
        }
        return true;
      },
      cleanup() { const vv = veilEl(); if (vv) vv.style.opacity = '0'; },
    });
    FX.screen('rgba(30,40,60,.6)', 0.5); G.SFX.play('thunder', 1); G.SFX.play('rumble', 0.8);
    act(c, { at: 'back', dur: 1.6, clip: clipOf('wxstorm', [[0, 'tStand'], [0.25, 'aArmsOut', 'io'], [3, 'aArmsOut']]), lift: 0.6, interrupt: false });
  };
  // PRISMA PESADO: um arco-íris enorme cobre a arena; a luz deixa todos fracos (-35% de dano), lentos e sem chi
  A.wxPrism = (c, p) => {
    const R = p.R || 14;
    rainbowFx(c, c.pos.clone().setY(0), 6, 2.5);
    FX.ring(c.pos.clone().setY(0.2), 0.5, R, 0.8, { color: 0xffffff, alpha: 0.5 });
    for (let i = 0; i < (low() ? 3 : 7); i++) FX.ring(c.pos.clone().setY(0.15 + i * 0.05), 0.5, R * (1 - i * 0.06), 0.9 + i * 0.05, { color: RAINBOW[i * (low() ? 3 : 1) % 7], alpha: 0.45 });
    FX.screen('rgba(255,240,255,.4)', 0.5);
    for (const f of foes(c)) {
      if (flatD(f.pos, c.pos) > R) continue;
      const res = G.hit(f, { src: c, dmg: p.dmg || 26, kb: 4, up: 2, ub: true, el: EL, dir: dirTo(c.pos, f.pos) });
      if (!res || res === 'parry') continue;
      f.addBuff('wxWeak', p.t || 6, { val: p.val || 0.35, fx: 0, tick: (ff, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.5 : 0.22)) { b.fx = 0; FX.glow(ff.pos.clone().setY(ff.pos.y + G.rand(0.3, 1.8)), 1, { color: G.pick(RAINBOW), speed: 0.2, size: 0.25, alpha: 0.5 }); } } });
      f.slowT = Math.max(f.slowT, p.slow || 3); f.chi = Math.max(0, f.chi - (p.drain || 35));
      FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'ENFRAQUECIDO', 'miss');
    }
    G.SFX.play('hsun'); G.SFX.play('chi');
  };
  // ZERO ABSOLUTO: nevasca que congela todos e estilhaça
  A.wxAbsZero = (c, p) => {
    FX.screen('rgba(220,245,255,.6)', 0.6);
    for (let i = 0; i < (low() ? 10 : 26); i++) FX.glow(c.pos.clone().add(new T.Vector3(G.rand(-10, 10), G.rand(1, 6), G.rand(-10, 10))), 1, { color: 0xffffff, speed: 1, size: 0.2, life: 1.5 });
    FX.ring(c.pos.clone().setY(0.1), 0.5, p.R || 16, 0.8, { color: ICE, alpha: 0.6 });
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < (p.R || 16)) freeze(c, f, { hold: p.hold || 1.8, dmg: p.dmg || 48, dmg0: 10, heavy: true });
    G.SFX.play('ice'); G.SFX.play('wind', 1);
  };

  // ======================================================================
  // GANCHO NO G.hit: para-raios (quem bate leva um raio) e fraqueza do prisma
  // ======================================================================
  const h0 = G.hit;
  G.hit = (tgt, o) => {
    if (o && o.src && o.src.buffs && o.src.buffs.wxWeak && o.src !== tgt) o = Object.assign({}, o, { dmg: (o.dmg || 0) * (1 - o.src.buffs.wxWeak.val) });
    const r = h0(tgt, o);
    if (tgt && o && o.src && o.src !== tgt && !o.minor && tgt.buffs && tgt.buffs.wxRod && r && r !== 'parry') {
      const b = tgt.buffs.wxRod, src = o.src;
      if (b.n > 0 && alive(src) && flatD(src.pos, tgt.pos) < 9) {
        b.n--; if (b.n <= 0) b.t = 0;
        G.W.later(0.12, () => { if (alive(src)) skyBolt(tgt, src.pos.clone().setY(0), { dmg: b.dmg, r: 1.1, kb: 5, up: 3 }); }, tgt);
      }
    }
    return r;
  };
})();
