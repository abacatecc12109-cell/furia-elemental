// Arquétipos do ARQUEIRO SAGRADO (key 'arqueiro'): combate à distância com arco espiritual.
// Mecânicas próprias:
//  - PARTÍCULAS (0..100): o arco junta partículas do ar sozinho (mais rápido parado). Golpes com "spend" gastam para bater mais forte.
//  - DISTÂNCIA IDEAL: flechas batem até +30% de longe (6 a 16 m) e -20% colado (menos de 3 m).
//  - PASSO SAGRADO: a esquiva desliza mais longe e mais rápido (mantém a distância).
//  - VEIAS: Veia de Ferro (defesa) e Veia de Sangue (ataque), uma de cada vez.
//  - 26 TÍTULOS (A a Z): cada letra é um poder próprio. Destaque para A (Antítese), B (Balança), D (Dose Letal),
//    V (Visionário), X (Eixo X) e Z (Zumbi). E as técnicas do REI (visão do futuro, reescrever, roubo de poder).
// Áreas e flechas acertam TODOS os inimigos na campanha (foes = G.umbraFoes). Todo dano passa por G.hit.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'arqueiro';
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const keep = (g) => { g.userData.keep = true; return g; };
  const BLUE = 0x8ad8ff, WHITE = 0xf4fbff, GOLD = 0xffe28a, DARK = 0x2a1440, GREEN = 0x9aff6a, PURPLE = 0xb07aff;
  const hp = (f, y = 2.4) => f.pos.clone().setY(f.pos.y + y);
  const say = (f, t, k = EL) => FX.text(hp(f), t, k);

  // ---------- registro do elemento ----------
  if (!G.ELS.includes(EL)) G.ELS.push(EL);
  G.ELN[EL] = 'Arqueiro';
  G.TEMPO[EL] = 1.0; G.CDMULT[EL] = 1.35; G.GAP[EL] = 0.5; G.DMG[EL] = 1.0; G.DEF[EL] = 0.95; G.SPD[EL] = 7.0;
  // uniforme branco com detalhe azul (2: preto com dourado)
  G.LOOK.arqueiro = { skin: 0xe6c2a0, robe: 0xf2f4f8, trim: 0x3a6ad8, pants: 0xe4e8f0, hair: 0x2a2a34, style: 'air' };
  G.LOOK.arqueiro2 = { skin: 0xc99a74, robe: 0x1a1a22, trim: 0xe8c45a, pants: 0x24242c, hair: 0x0e0e12, style: 'air' };

  // ---------- poses ----------
  const PO = G.POSE;
  PO.arStance = { hips: [0, -0.5, 0], spine: [0.05], chest: [0, -0.2, 0], head: [-0.05, 0.55, 0], legL: [-0.3, 0, 0.25], shinL: [0.35], legR: [0.25, 0, -0.2], shinR: [0.3],
    armL: [-0.6, 0, 0.35], foreL: [-0.4], armR: [-0.3, 0, -0.3], foreR: [-0.9] };
  // arco puxado: braço esquerdo esticado para o alvo, mão direita na bochecha
  PO.arDraw = { hips: [0, -0.75, 0], spine: [0.05, -0.1, 0], chest: [0, -0.75, 0], head: [-0.05, 1.1, 0], legL: [-0.35, 0, 0.3], shinL: [0.3], legR: [0.3, 0, -0.3], shinR: [0.25],
    armL: [-1.55, 0, 0.15], foreL: [0], handL: [0], armR: [-1.35, 0, -0.95], foreR: [-2.3], handR: [0] };
  PO.arLoose = { hips: [0, -0.75, 0], spine: [0.05, -0.1, 0], chest: [0, -0.75, 0], head: [-0.05, 1.1, 0], legL: [-0.35, 0, 0.3], shinL: [0.3], legR: [0.3, 0, -0.3], shinR: [0.25],
    armL: [-1.55, 0, 0.15], foreL: [0], armR: [-0.7, 0, -1.25], foreR: [-0.3] };
  // mira para o céu
  PO.arSky = { spine: [-0.35], chest: [-0.25, -0.3, 0], head: [-0.6, 0.4, 0], armL: [-2.7, 0, 0.15], foreL: [0], armR: [-2.4, 0, -0.45], foreR: [-1.9], legL: [-0.25, 0, 0.2], shinL: [0.2], legR: [0.2, 0, -0.2], shinR: [0.2] };
  PO.arKneel = { root: [0, -0.45, 0], hips: [0, -0.6, 0], spine: [0.2], chest: [0, -0.6, 0], head: [0, 0.9, 0], legL: [-1.4, 0, 0.2], shinL: [1.5], legR: [0.2, 0, -0.2], shinR: [2.1],
    armL: [-1.55, 0, 0.15], foreL: [0], armR: [-1.35, 0, -0.95], foreR: [-2.3] };
  PO.arCast = { spine: [0.05], chest: [0.1], head: [-0.15], armL: [-1.3, 0, 0.6], foreL: [-0.2], armR: [-1.3, 0, -0.6], foreR: [-0.2], legL: [-0.3, 0, 0.2], shinL: [0.3], legR: [0.25, 0, -0.2], shinR: [0.3] };
  PO.arRise = { spine: [-0.2], chest: [-0.2], head: [-0.3], armL: [-0.4, 0, 1.6], foreL: [-0.1], armR: [-0.4, 0, -1.6], foreR: [-0.1], legL: [-0.1, 0, 0.1], legR: [0.1, 0, -0.1] };

  // ---------- malhas compartilhadas ----------
  const SHAFT = keep(new T.CylinderGeometry(0.022, 0.022, 1, 5, 1, true)); SHAFT.rotateX(Math.PI / 2);
  const HEAD = keep(new T.ConeGeometry(0.06, 0.22, 6)); HEAD.rotateX(Math.PI / 2);
  const BALL = keep(new T.SphereGeometry(1, 12, 9));
  const BOW = keep(new T.TorusGeometry(0.6, 0.03, 6, 22, Math.PI * 1.15)); BOW.rotateZ(-Math.PI * 0.575);
  const RINGC = keep(new T.CylinderGeometry(1, 1, 1, 28, 1, true)); RINGC.translate(0, 0.5, 0);
  const RINGG = keep(new T.RingGeometry(0.9, 1, 40)); const DISC = keep(new T.CircleGeometry(1, 32));
  const BEAM = keep(new T.CylinderGeometry(1, 1, 1, 8, 1, true)); BEAM.rotateX(Math.PI / 2); BEAM.translate(0, 0, 0.5);
  const mats = {};
  const glowM = (color, opacity = 0.9) => { const k = color + ':' + opacity; if (!mats[k]) { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }); m.userData.keep = true; mats[k] = m; } return mats[k]; };

  // ======================================================================
  // PARTÍCULAS
  // ======================================================================
  const partOf = (c) => (c && c.buffs && c.buffs.arPart ? c.buffs.arPart.n : 0);
  function ensurePart(c) {
    if (c.el !== EL || c.buffs.arPart) return;
    c.buffs.arPart = { t: 9999, n: 40, tick: (f, dt, b) => {
      b.t = 9999;
      const still = Math.hypot(f.vel.x, f.vel.z) < 1 && f.state !== 'move';
      const k = f.buffs.arAscend ? 40 : f.buffs.arAbsorb ? 22 : still ? 12 : 5;
      b.n = Math.min(100, b.n + k * dt);
      if (still && Math.random() < (low() ? 0.05 : 0.15)) FX.glow(f.pos.clone().add(G.v3(G.rand(-1.5, 1.5), G.rand(0.2, 2), G.rand(-1.5, 1.5))), 1, { color: BLUE, speed: -1.5, size: 0.08, dir: G.v3(0, 0, 0) });
    } };
  }
  function addPart(c, k) { ensurePart(c); if (c.buffs.arPart) c.buffs.arPart.n = G.clamp(c.buffs.arPart.n + k, 0, 100); }
  function spendPart(c, max) { ensurePart(c); const b = c.buffs.arPart; if (!b) return 0; if (c.buffs.arAscend) return max; const u = Math.min(max, b.n); b.n -= u; return u; }
  G.arPart = partOf;
  // segurando a corda: brilho na mão e partículas juntando
  G.arOnHold = (c, dt) => { addPart(c, 6 * dt); if (Math.random() < (low() ? 0.15 : 0.4)) FX.glow(handL(c), 1, { color: BLUE, speed: -1.2, size: 0.1 }); if (!c._arHoldS) { c._arHoldS = true; G.SFX.play('rbstretch', 0.25); } };

  // dano pela distância
  const rangeK = (c, f) => { const d = flatD(c.pos, f.pos); return d < 3 ? 0.8 : 1 + G.clamp((d - 6) / 10, 0, 1) * 0.3; };

  // acerto base do arqueiro (todas as flechas passam por aqui)
  function arHit(c, f, p, from, mult = 1) {
    let dmg = (p.dmg || 12) * mult * (p.noRange ? 1 : rangeK(c, f));
    if (c.buffs.arBlood) dmg *= 1.25;
    if (c.buffs.arHero) dmg *= 1 + c.buffs.arHero.n * 0.05;
    if (c.buffs.arWeigh && c.buffs.arWeigh.n > 0) { dmg *= 1.5; c.buffs.arWeigh.n--; }
    if (f.buffs.arCharm && p.heart) { dmg *= 1.6; say(f, 'CORAÇÃO PARTIDO', 'crit'); }
    if (f.buffs.arZombie) dmg *= 1.15;
    const dir = p.dir || (from ? dirTo(from, f.pos) : dirTo(c.pos, f.pos));
    const r = G.hit(f, { src: c, dmg, kb: p.kb != null ? p.kb : 3, up: p.up || 0, stun: p.stun != null ? p.stun : 0.35, dir, el: EL, ub: !!p.ub, heavy: !!p.heavy, pos: chest(f), burn: p.burn, burnDps: p.burnDps, minor: !!p.minor });
    if (landed(r)) {
      if (c.buffs.arHero) { c.buffs.arHero.n = Math.min(8, c.buffs.arHero.n + 1); }
      if (p.freeze) { f.rootT = Math.max(f.rootT, p.freeze); f.slowT = Math.max(f.slowT, p.freeze + 1.5); FX.glow(chest(f), low() ? 4 : 10, { color: 0xd8f6ff, speed: 2 }); if (p.freeze >= 0.8) say(f, 'CONGELADO', 'crit'); }
      if (p.slowT) f.slowT = Math.max(f.slowT, p.slowT);
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.blind) f.blindT = Math.max(f.blindT || 0, p.blind);
      if (p.dose) addDose(c, f, p.dose);
      if (p.zombie) zombify(c, f, p.zombie);
      if (p.charm) charm(c, f, p.charm);
      if (p.drain) c.hp = Math.min(c.maxHp, c.hp + dmg * p.drain);
      if (p.chiSteal) { const k = Math.min(f.chi, p.chiSteal); f.chi -= k; c.chi = Math.min(c.maxChi, c.chi + k); }
      if (p.part) addPart(c, p.part);
      if (p.noDodge) f.addBuff('arNoDodge', p.noDodge);
      if (p.onLand) p.onLand(c, f, r);
    } else if (r === 'block' && p.gbreak && !f.boss) { f.stagger(0.8); say(f, 'GUARDA QUEBRADA', 'crit'); }
    return r;
  }
  G.arHit = arHit;

  // quem é o alvo (mira automática): o oponente; se não der, o mais perto
  const nearest = (from, list, max = 99) => { let b = null, bd = max; for (const f of list) { const d = flatD(f.pos, from); if (d < bd) { bd = d; b = f; } } return b; };
  const tgtOf = (c, range = 60) => { const l = foes(c); if (alive(c.opp) && l.includes(c.opp) && flatD(c.opp.pos, c.pos) < range) return c.opp; return nearest(c.pos, l, range); };
  const def = (name, fn) => { A[name] = (c, p, m) => { ensurePart(c); fn(c, p || {}, m); }; };
  const handL = (c) => { try { return c.rig.jointPos('handL'); } catch (e) { return c.front(0.8, 1.3); } };

  // arco de luz aparece na mão esquerda
  function bowFx(c, t = 0.5, color = BLUE) {
    if (low() && Math.random() < 0.5) return;
    const g = new T.Group(); const b = new T.Mesh(BOW, glowM(color, 0.85)); g.add(b);
    FX.temp(g, t, (e, k) => { g.position.copy(handL(c)); g.rotation.set(0, c.yaw, 0); const s = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1; g.scale.setScalar(Math.max(0.01, s)); });
  }

  // ======================================================================
  // FLECHA ESPIRITUAL (entidade)
  // ======================================================================
  class Arrow {
    constructor(c, o) {
      this.owner = c; this.o = o; this.tgt = o.tgt; this.hitSet = new Set();
      this.pos = o.from.clone(); this.spd = o.spd || 48; this.life = o.life || 1.8; this.r = o.r || 0.25;
      this.vel = o.dir.clone().normalize().multiplyScalar(this.spd);
      const s = o.size || 1, col = o.color || BLUE;
      const g = new T.Group();
      const shaft = new T.Mesh(SHAFT, glowM(col, 0.95)); shaft.scale.set(s, s, 1.1 * s); g.add(shaft);
      const head = new T.Mesh(HEAD, glowM(WHITE, 0.95)); head.position.z = 0.6 * s; head.scale.setScalar(s); g.add(head);
      if (s > 1.4 || o.orb) { const orb = new T.Mesh(BALL, glowM(col, 0.5)); orb.scale.setScalar(0.25 * s); g.add(orb); }
      this.mesh = g; this.fx = 0;
      g.position.copy(this.pos); g.lookAt(this.pos.clone().add(this.vel));
    }
    update(dt, w) {
      const c = this.owner, o = this.o;
      this.life -= dt;
      if (o.home && alive(this.tgt)) { tv.copy(this.tgt.pos); tv.y += 1.1; tv.sub(this.pos).normalize().multiplyScalar(this.spd); this.vel.lerp(tv, Math.min(1, o.home * dt)); }
      if (o.grav) this.vel.y -= o.grav * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.mesh.position.copy(this.pos); this.mesh.lookAt(tv.copy(this.pos).add(this.vel));
      if ((this.fx -= dt) <= 0) { this.fx = low() ? 0.08 : 0.035; FX.glow(this.pos.clone(), 1, { color: o.color || BLUE, speed: 0.3, size: 0.07 * (o.size || 1) }); }
      // reflexo de quem tem escudo que rebate (o eixo X atravessa)
      const list = this.reflected ? [this.reflected] : foes(c);
      for (const f of list) {
        if (this.hitSet.has(f)) continue;
        if (!this.reflected && !o.axis && f.buffs && f.buffs.reflect && G.bodyDist(f, this.pos) < 1.4) { this.reflected = c; this.vel.multiplyScalar(-1.1); this.hitSet.clear(); FX.ring(this.pos.clone(), 0.3, 1.4, 0.3, { vertical: this.vel }); return true; }
        if (G.bodyDist(f, this.pos) < this.r + 0.42) {
          this.hitSet.add(f);
          const r = this.reflected ? G.hit(f, { src: f === c ? (alive(c.opp) ? c.opp : c) : c, dmg: (o.dmg || 12) * 0.8, kb: 3, stun: 0.3, el: EL, dir: this.vel.clone().setY(0) }) : o.onHit ? o.onHit(f, this) : null;
          if (o.explode) boom(c, this.pos, o.explode, o);
          if (!o.pierce || ((r === 'block' || r === 'parry') && !o.axis)) return this.die();
        }
      }
      if (!o.axis) for (const s of w.solids) if (s.owner !== c && G.solidHit(s, this.pos, this.r)) { s.damage((o.dmg || 12), this); return this.die(); }
      if (this.pos.y < 0.05) { if (o.explode) boom(c, this.pos, o.explode, o); if (o.onGround) o.onGround(this); return this.die(); }
      if (this.life <= 0 || Math.hypot(this.pos.x, this.pos.z) > G.ARENA_R + 6) { if (o.explode && o.airBurst) boom(c, this.pos, o.explode, o); return this.die(); }
      return true;
    }
    die() { if (!this.dead) { this.dead = true; FX.glow(this.pos.clone(), low() ? 2 : 5, { color: this.o.color || BLUE, speed: 2.5, size: 0.1 }); } return false; }
  }
  G.ArArrow = Arrow;
  const fire = (c, o) => G.W.add(new Arrow(c, o));

  function boom(c, pos, r, o) {
    const pt = pos.clone(); pt.y = Math.max(0.1, pt.y);
    FX.flash(pt, o.color || BLUE, 1 + r * 0.6, 0.18); FX.ring(pt.clone().setY(0.1), 0.3, r * 1.3, 0.3, { color: o.color || WHITE }); FX.glow(pt, low() ? 6 : 14, { color: o.color || BLUE, speed: 4 + r });
    G.SFX.play(r > 3 ? 'boom' : 'zap', 0.5);
    for (const f of foes(c)) if (G.bodyDist(f, pt) < r) arHit(c, f, Object.assign({}, o, { dmg: (o.boomDmg || o.dmg || 12) * 0.7, kb: o.boomKb || 5, up: 3, onLand: null }), pt);
  }

  // ======================================================================
  // DISPARO GENÉRICO
  //  p: n, gap, fan (ângulo entre flechas), dmg, spd, home, pierce, size, color, from: 'hand'|'sky'|'ring'|'ground'|'behind',
  //     spend (partículas), hold (seguro = mais forte), lead (mira no futuro), sharp: tiro instantâneo
  // ======================================================================
  def('arShot', (c, p) => {
    const tgt0 = tgtOf(c, 60);
    const holdK = c.move && c.move.hold ? G.clamp((c.holdT || 0) / c.move.hold.max, 0, 1) : 0;
    let mult = 1 + (p.holdDmg != null ? p.holdDmg : 0.8) * holdK;
    if (p.spend) { const u = spendPart(c, p.spend); mult *= 1 + (u / p.spend) * (p.spendK || 0.6); if (u >= p.spend * 0.9 && p.spend >= 30) say(c, 'PARTÍCULAS ' + Math.round(u), 'arqueiro'); }
    const n = (p.n || 1) + (c.buffs.arAscend ? 1 : 0) + (c.buffs.arTwin ? (p.n || 1) : 0);
    if (!p.noBow) bowFx(c, (p.gap || 0) * n + 0.4, p.color || BLUE);
    if (holdK >= 0.3) say(c, 'CARREGADO ' + Math.round(holdK * 100) + '%', 'arqueiro');
    const sight = c.buffs.arSight3; // visão total: flechas grudam no alvo
    for (let i = 0; i < n; i++) {
      G.W.later(i * (p.gap || 0.06), () => {
        if (c.state === 'dead' || (c.state === 'hit' && !p.anyState)) return;
        const list = foes(c);
        let tgt = alive(tgt0) ? tgt0 : tgtOf(c, 60);
        if (p.spread && list.length > 1) { const s = list.filter((f) => flatD(f.pos, c.pos) < 40).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos)).slice(0, p.spread); if (s.length) tgt = s[i % s.length]; }
        const aim = tgt ? tgt.pos.clone().setY(tgt.pos.y + 1.1) : c.front(10, 1.2);
        if (tgt && (p.lead || sight)) aim.addScaledVector(tgt.vel, (p.lead || 0.25) * Math.min(1, flatD(c.pos, tgt.pos) / 15));
        let from, dir;
        const mode = p.from || 'hand';
        if (mode === 'sky') { from = aim.clone().add(G.v3(G.rand(-1, 1) * (p.scatter || 0.5), 9 + G.rand(0, 3), G.rand(-1, 1) * (p.scatter || 0.5))); const goal = aim.clone().add(G.v3(G.rand(-1, 1) * (p.scatter || 0.5), 0, G.rand(-1, 1) * (p.scatter || 0.5))); dir = goal.sub(from); }
        else if (mode === 'ring') { const a = (i / n) * Math.PI * 2 + c.yaw; from = c.pos.clone().add(G.v3(Math.sin(a) * 1.4, 1.6 + Math.sin(i * 2.1) * 0.4, Math.cos(a) * 1.4)); dir = aim.clone().sub(from); }
        else if (mode === 'behind') { const a = c.yaw + Math.PI + (i - (n - 1) / 2) * 0.35; from = c.pos.clone().add(G.v3(Math.sin(a) * 1.2, 2.2 + (i % 2) * 0.5, Math.cos(a) * 1.2)); dir = aim.clone().sub(from); }
        else if (mode === 'around' && tgt) { const a = (i / n) * Math.PI * 2; from = tgt.pos.clone().add(G.v3(Math.sin(a) * 6, 1.2, Math.cos(a) * 6)); dir = chest(tgt).sub(from); }
        else if (mode === 'ground' && tgt) { from = tgt.pos.clone().add(G.v3(G.rand(-0.4, 0.4), 0.05, G.rand(-0.4, 0.4))); dir = G.v3(0, 1, 0); }
        else { from = handL(c); dir = aim.clone().sub(from); }
        if (p.fan) dir.applyAxisAngle(G.v3(0, 1, 0), (i - (n - 1) / 2) * p.fan);
        if (p.jit) dir.applyAxisAngle(G.v3(0, 1, 0), G.rand(-p.jit, p.jit));
        fire(c, {
          tgt, from, dir, spd: p.spd || 48, home: sight ? 14 : p.home != null ? p.home : 2.5, pierce: p.pierce, axis: p.axis, size: p.size, color: p.color, r: p.r, life: p.life,
          grav: p.grav, explode: p.explode, boomDmg: p.boomDmg, boomKb: p.boomKb, airBurst: p.airBurst, dmg: p.dmg, freeze: p.freeze, orb: p.orb,
          onHit: (f, ar) => { const r = arHit(c, f, Object.assign({}, p, { dir: ar.vel.clone().setY(0) }), ar.pos, mult); if (p.after) p.after(c, f, r, ar); return r; },
          onGround: p.onGround ? (ar) => p.onGround(c, ar.pos.clone()) : null,
        });
        if (mode === 'hand' && (!low() || i % 2 === 0)) G.SFX.play('thwip', 0.35);
      }, c);
    }
    if (p.sharp && tgt0) FX.streak(handL(c), dirTo(c.pos, tgt0.pos), 2.5, { color: WHITE, life: 0.15 });
  });

  // ======================================================================
  // RAIO EM LINHA (EIXO X): instantâneo, atravessa tudo na linha. axis = passa bloqueio, muro e reflexo.
  // ======================================================================
  function beam(c, from, dir, p) {
    const L = p.len || 30, W = p.w || 0.55, d = dir.clone().normalize();
    const m = new T.Mesh(BEAM, glowM(p.color || WHITE, 0.85)), g = new T.Group(); g.add(m);
    m.position.copy(from); m.lookAt(from.clone().add(d)); m.scale.set(W * 0.5, W * 0.5, L);
    const core = new T.Mesh(BEAM, glowM(p.core || BLUE, 0.7)); core.position.copy(from); core.lookAt(from.clone().add(d)); core.scale.set(W * 0.9, W * 0.9, L); g.add(core);
    FX.temp(g, 0.35, (e, k) => { const s = 1 - k; m.scale.set(W * 0.5 * s, W * 0.5 * s, L); core.scale.set(W * 0.9 * s, W * 0.9 * s, L); });
    FX.flash(from, p.color || WHITE, 1.4, 0.15); G.SFX.play('zap', 0.7); FX.shake(0.15);
    const hits = [];
    for (const f of foes(c)) {
      const rel = chest(f).sub(from); const t = rel.dot(d); if (t < 0 || t > L) continue;
      const perp = rel.clone().addScaledVector(d, -t).length();
      if (perp < W + 0.45) hits.push([t, f]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    for (const [, f] of hits) {
      const r = arHit(c, f, Object.assign({}, p, { ub: p.ub || p.axis, dir: d.clone().setY(0) }), from);
      FX.ring(chest(f), 0.2, 1.2, 0.25, { vertical: d, color: p.color || WHITE });
      if (p.after) p.after(c, f, r);
    }
    return hits.length;
  }
  def('arBeam', (c, p) => {
    const tgt = tgtOf(c, 60);
    const from = p.sky && tgt ? tgt.pos.clone().setY(16) : handL(c);
    let dir = p.sky && tgt ? G.v3(0, -1, 0) : tgt ? chest(tgt).sub(from) : c.fwdV;
    const n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.12), () => {
      if (c.state === 'dead') return;
      let d = dir.clone();
      if (p.cross && tgt) { // dois raios que se cruzam no alvo (vindos dos lados)
        const side = G.v3(-d.z, 0, d.x).normalize().multiplyScalar(i % 2 ? 5 : -5);
        const f2 = chest(tgt).add(side).add(dirTo(tgt.pos, c.pos).multiplyScalar(5)); beam(c, f2, chest(tgt).sub(f2), p); return;
      }
      if (p.fan) d.applyAxisAngle(G.v3(0, 1, 0), (i - (n - 1) / 2) * p.fan);
      if (p.spin) d.applyAxisAngle(G.v3(0, 1, 0), (i / n) * Math.PI * 2);
      beam(c, p.sky && tgt ? tgt.pos.clone().setY(16) : handL(c), d, p);
    }, c);
    bowFx(c, 0.4, p.color || WHITE);
  });

  // ======================================================================
  // PASSO SAGRADO (deslize rápido) e saltos
  // ======================================================================
  def('arStep', (c, p) => {
    const tgt = tgtOf(c, 60), tp = tgt ? tgt.pos : c.front(6, 0);
    const to = p.to || 'side'; let dir, dist = p.dist || 6;
    if (to === 'side') dir = c.rightV.multiplyScalar(p.sgn || (Math.random() < 0.5 ? 1 : -1));
    else if (to === 'away') dir = dirTo(tp, c.pos);
    else if (to === 'toward') { dir = dirTo(c.pos, tp); dist = Math.max(0.5, Math.min(dist, flatD(c.pos, tp) - 1.4)); }
    else if (to === 'behind' && tgt) { const back = tp.clone().addScaledVector(dirTo(c.pos, tp), p.behind || 2); inArena(back); dir = dirTo(c.pos, back); dist = flatD(c.pos, back); }
    else if (to === 'range' && tgt) { // volta para a distância ideal (11 m)
      const d0 = flatD(c.pos, tp); const want = p.want || 11; dir = d0 < want ? dirTo(tp, c.pos) : dirTo(c.pos, tp); dist = Math.min(14, Math.abs(d0 - want));
      const side = G.v3(-dir.z, 0, dir.x).multiplyScalar(0.5 * (Math.random() < 0.5 ? 1 : -1)); dir.add(side).normalize();
    }
    else dir = c.fwdV;
    const goal = inArena(c.pos.clone().addScaledVector(dir, dist)); dist = flatD(c.pos, goal);
    const spd = p.spd || 38;
    c.inv = Math.max(c.inv, p.inv != null ? p.inv : Math.min(0.35, dist / spd + 0.05));
    c.vel.set(0, c.vel.y, 0);
    c.dash = { t: Math.max(0.05, dist / spd), vel: dir.multiplyScalar(spd), noGrav: !c.grounded,
      trail: (f) => { if (Math.random() < (low() ? 0.3 : 0.7)) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { color: BLUE, speed: 0.5, size: 0.12 }); },
      end: (f) => { if (tgt) f.yaw = Math.atan2(tgt.pos.x - f.pos.x, tgt.pos.z - f.pos.z); if (p.shot) A.arShot(f, p.shot); if (p.beamAfter) A.arBeam(f, p.beamAfter); } };
    FX.ring(c.pos.clone().setY(0.08), 0.2, 1.2, 0.25, { color: BLUE, alpha: 0.6 }); G.SFX.play('whoosh', 0.5);
    if (p.part) addPart(c, p.part);
  });
  def('arJump', (c, p) => { c.vel.y = p.vy || 11; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); if (p.float) c.addBuff('float', p.float); FX.ring(c.pos.clone().setY(0.1), 0.3, 1.6, 0.3, { color: BLUE }); G.SFX.play('whoosh', 0.5); });

  // ======================================================================
  // CHUVA DE FLECHAS (área em volta do alvo por um tempo)
  // ======================================================================
  def('arRain', (c, p) => {
    const tgt = tgtOf(c, 60); if (!tgt) return;
    const at = tgt.pos.clone(); const R = p.r || 3, dur = p.dur || 1.6, n = p.n || 16;
    const mark = new T.Mesh(RINGG, glowM(p.color || BLUE, 0.5)); mark.rotation.x = -Math.PI / 2; mark.scale.setScalar(R);
    const mg = new T.Group(); mg.add(mark); mg.position.copy(at).setY(0.06); FX.temp(mg, dur + 0.4, () => {});
    for (let i = 0; i < n; i++) G.W.later(0.25 + (i / n) * dur, () => {
      if (c.state === 'dead') return;
      const ctr = p.follow && alive(tgt) ? tgt.pos : at;
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * R * (i % 2 ? 0.3 : 1); // metade cai bem no meio (onde está o alvo)
      const goal = G.v3(ctr.x + Math.sin(a) * rr, 0, ctr.z + Math.cos(a) * rr); const from = goal.clone().add(G.v3(G.rand(-1, 1), 12, G.rand(-1, 1)));
      fire(c, { tgt: null, from, dir: goal.clone().sub(from), spd: p.spd || 40, color: p.color, size: p.size, explode: p.explode, boomDmg: p.dmg, dmg: p.dmg, pierce: true,
        onHit: (f, ar) => arHit(c, f, Object.assign({}, p, { kb: p.kb || 1.5, dir: dirTo(ctr, f.pos) }), ar.pos),
        onGround: (ar) => { for (const f of foes(c)) if (!ar.hitSet.has(f) && f.pos.y < 2 && flatD(f.pos, ar.pos) < (p.splash || 1.2)) { ar.hitSet.add(f); arHit(c, f, Object.assign({}, p, { kb: p.kb || 1.5, dir: dirTo(ctr, f.pos) }), ar.pos); } if (p.onGround) p.onGround(c, ar.pos.clone()); } });
    }, c);
    bowFx(c, 0.5, p.color || BLUE);
  });

  // ======================================================================
  // ZONAS no chão (frio, lava, veneno, jaula, pesadelo)
  // ======================================================================
  function zone(c, at, p) {
    const R = p.r || 3, dur = p.dur || 4; let tick = 0;
    const m = new T.Mesh(DISC, glowM(p.color || BLUE, 0.22)); m.rotation.x = -Math.PI / 2; m.scale.setScalar(R);
    const edge = new T.Mesh(RINGG, glowM(p.color || BLUE, 0.6)); edge.rotation.x = -Math.PI / 2; edge.scale.setScalar(R);
    const g = new T.Group(); g.add(m); g.add(edge); g.position.copy(at).setY(0.05);
    let wall = null; if (p.cage) { wall = new T.Mesh(RINGC, glowM(p.color || GOLD, 0.25)); wall.scale.set(R, 2.6, R); g.add(wall); }
    G.W.add({ owner: c, mesh: g, update(dt) {
      this.t += dt;
      if ((this.t > dur) || c.state === 'dead') { g.scale.multiplyScalar(0.8); return g.scale.x > 0.08; }
      if (p.follow && alive(p.follow)) g.position.lerp(tv.copy(p.follow.pos).setY(0.05), 1 - Math.exp(-3 * dt));
      edge.rotation.z += dt * 0.6;
      tick -= dt;
      for (const f of foes(c)) {
        const d = flatD(f.pos, g.position);
        if (p.cage) { // jaula: quem tenta sair volta para dentro
          if (d > R - 0.4 && d < R + 2) { const back = dirTo(f.pos, g.position); f.pos.addScaledVector(back, d - (R - 0.45)); f.vel.x = back.x * 4; f.vel.z = back.z * 4; if (Math.random() < 0.1) FX.ring(chest(f), 0.2, 0.8, 0.2, { color: GOLD }); }
          continue;
        }
        if (d > R || f.pos.y > 2.5) continue;
        if (p.slow) f.slowT = Math.max(f.slowT, 0.3);
        if (p.pull) { const k = dirTo(f.pos, g.position); f.vel.x += k.x * p.pull * dt * 10; f.vel.z += k.z * p.pull * dt * 10; }
        if (tick <= 0) { arHit(c, f, Object.assign({}, p, { dmg: p.dps || 5, kb: 0.3, stun: 0.12, minor: true, noRange: true }), g.position); }
      }
      if (tick <= 0) { tick = p.every || 0.5; if (!low()) FX.glow(g.position.clone().setY(0.3), 4, { color: p.color || BLUE, speed: 1.5, size: 0.15 }); }
      if (this.t > dur - 0.05 && p.end) { p.end(c, g.position.clone()); p.end = null; }
      return true;
    } });
  }
  def('arZone', (c, p) => { const tgt = tgtOf(c, 60); const at = p.at === 'self' || !tgt ? c.pos.clone() : tgt.pos.clone(); inArena(at, 1); zone(c, at, Object.assign({}, p, { follow: p.follow ? tgt : null })); bowFx(c, 0.4, p.color || BLUE); });

  // ======================================================================
  // ESTADOS (veias, visão, dose, balança, antítese, zumbi, herói, etc.)
  // ======================================================================
  const aura = (c, t, color) => { const g = new T.Group(); const m = new T.Mesh(RINGC, glowM(color, 0.1)); g.add(m);
    FX.temp(g, t, (e, k) => { g.position.copy(c.pos); const s = 0.8 + Math.sin(k * t * 6) * 0.05; m.scale.set(s, 2.1, s); g.visible = c.state !== 'dead'; }); };
  def('arBuff', (c, p) => {
    const k = p.kind, t = p.t || 5;
    const B = c.buffs;
    switch (k) {
      case 'iron': delete B.arBlood; c.addBuff('arIron', t); say(c, 'VEIA DE FERRO'); aura(c, t, 0x8ab4ff); break;
      case 'blood': delete B.arIron; c.addBuff('arBlood', t); say(c, 'VEIA DE SANGUE'); aura(c, t, 0xff4a5a); break;
      case 'absorb': c.addBuff('arAbsorb', t); c.hp = Math.min(c.maxHp, c.hp + (p.heal || 0)); addPart(c, p.part || 30); say(c, 'ABSORVENDO'); aura(c, t, BLUE); break;
      case 'sight': c.addBuff('arSight', t, { n: p.n || 2 }); say(c, 'OLHAR DO FUTURO', 'crit'); aura(c, t, GOLD); break;
      case 'sight3': c.addBuff('arSight3', t); say(c, 'VISÃO TOTAL', 'crit'); aura(c, t, GOLD); break;
      case 'omni': c.addBuff('arSight', t, { n: 99, omni: true }); c.addBuff('arSight3', t); say(c, 'OLHO ONISCIENTE', 'crit'); FX.screen('rgba(255,230,140,.45)', 0.5); aura(c, t, GOLD); break;
      case 'predict': c.addBuff('arPredict', t); say(c, 'PREVENDO O GOLPE'); aura(c, t, GOLD); break;
      case 'rewrite': c.addBuff('arRewrite', t); say(c, 'FUTURO SOB CONTROLE', 'crit'); aura(c, t, DARK); break;
      case 'rewind': rewind(c, p.sec || 3); break;
      case 'dose': c.addBuff('arDoseImm', t, { els: {} }); say(c, 'DOSE LETAL: APRENDENDO'); aura(c, t, GREEN); break;
      case 'antidote': c.slowT = 0; c.rootT = 0; c.blindT = 0; delete B.burn; c.hp = Math.min(c.maxHp, c.hp + (p.heal || 35)); say(c, 'ANTÍDOTO'); FX.glow(chest(c), 12, { color: GREEN, speed: 2 }); break;
      case 'balance': c.addBuff('arBalance', t); say(c, 'BALANÇA', 'crit'); aura(c, t, GOLD); break;
      case 'weigh': c.addBuff('arWeigh', t, { n: 3 }); { const tg = tgtOf(c); if (tg) tg.addBuff('arLight', t, { n: 3 }); } say(c, 'PRATO PESADO'); aura(c, t, GOLD); break;
      case 'mirror': c.addBuff('arMirror', t); say(c, 'ESPELHO INVERSO'); aura(c, t, PURPLE); break;
      case 'reverse': c.addBuff('arReverse', t); say(c, 'INVERSÃO PRONTA'); aura(c, t, PURPLE); break;
      case 'undead': c.addBuff('arUndead', t, { taken: 0 }); say(c, 'MORTO-VIVO', 'crit'); aura(c, t, GREEN); break;
      case 'hero': c.addBuff('arHero', t, { n: 0 }); say(c, 'CORAGEM DO HERÓI'); aura(c, t, GOLD); break;
      case 'armor': c.addBuff('armor', t, { val: p.val || 0.5 }); say(c, 'INABALÁVEL'); aura(c, t, 0xc8d0e0); break;
      case 'power': c.addBuff('power', t, { val: p.val || 0.3 }); say(c, 'FORÇA TOTAL'); aura(c, t, 0xff9a4a); break;
      case 'grow': c.addBuff('arGrow', t, { tick: (f, dt, b) => { const s = 1 + 0.3 * Math.min(1, (t - b.t) * 5) * Math.min(1, b.t * 5); f.rig.root.scale.setScalar(s); }, end: (f) => f.rig.root.scale.setScalar(1) }); c.addBuff('power', t, { val: 0.25 }); c.addBuff('armor', t, { val: 0.3 }); say(c, 'OGRO'); break;
      case 'twin': c.addBuff('arTwin', t); say(c, 'DUPLO'); aura(c, t, PURPLE); break;
      case 'wings': c.addBuff('float', t); c.addBuff('arWings', t); c.vel.y = Math.max(c.vel.y, 9); c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); say(c, 'ASAS DE LUZ'); wingsFx(c, t); break;
      case 'ascend': c.addBuff('arAscend', t); c.addBuff('speed', t, { mult: 1.25 }); c.addBuff('power', t, { val: 0.3 }); addPart(c, 100); say(c, 'ASCENSÃO', 'crit'); FX.screen('rgba(140,200,255,.5)', 0.6); wingsFx(c, t); aura(c, t, WHITE); break;
      case 'answer': c.addBuff('arAnswer', t); say(c, 'REFLEXO SOMBRIO'); aura(c, t, PURPLE); break;
      case 'shade': c.inv = Math.max(c.inv, p.inv || 0.8); c.hidden = true; c.rig.setVisible(false); FX.glow(chest(c), 12, { color: DARK, speed: 2 });
        G.W.later(p.inv || 0.8, () => { c.hidden = false; c.rig.setVisible(true); const tg = tgtOf(c); if (tg) { const b = tg.pos.clone().addScaledVector(dirTo(c.pos, tg.pos), 2); inArena(b); c.pos.x = b.x; c.pos.z = b.z; c.yaw = Math.atan2(tg.pos.x - c.pos.x, tg.pos.z - c.pos.z); FX.glow(chest(c), 12, { color: DARK, speed: 2 }); if (p.shot) A.arShot(c, p.shot); } }, c); break;
    }
    if (p.part) addPart(c, p.part);
    G.SFX.play('chosen', 0.35);
  });
  function wingsFx(c, t) {
    if (low()) return;
    const g = new T.Group(), Z = new T.Vector3(0, 0, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const len = 1.5 - i * 0.18, a = 0.15 + i * 0.32;
      const dir = new T.Vector3(s * Math.cos(a), Math.sin(a) * 0.9, -0.35).normalize();
      const w = new T.Mesh(SHAFT, glowM(i % 2 ? BLUE : WHITE, 0.55)); w.scale.set(2.2, 2.2, len);
      w.quaternion.setFromUnitVectors(Z, dir); w.position.set(s * 0.18, 0, -0.25).addScaledVector(dir, len / 2); g.add(w);
    }
    FX.temp(g, t, (e, k) => { g.visible = c.state !== 'dead'; g.position.copy(c.pos).setY(c.pos.y + 1.45); g.rotation.y = c.yaw; const f = 1 + Math.sin(k * t * 7) * 0.06; g.scale.set(f, f, 1); });
  }  // reescrever: volta a vida e a posição de alguns segundos atrás
  const HIST = new WeakMap();
  function track(c) { if (c.el !== EL) return; let h = HIST.get(c); if (!h) HIST.set(c, (h = [])); const now = G.W.time; if (!h.length || now - h[h.length - 1].t > 0.1) { h.push({ t: now, hp: c.hp, x: c.pos.x, z: c.pos.z }); if (h.length > 60) h.shift(); } }
  function rewind(c, sec) {
    const h = HIST.get(c) || []; const now = G.W.time; let s = null;
    for (const e of h) if (now - e.t <= sec) { s = e; break; }
    if (!s) return;
    FX.glow(chest(c), 14, { color: GOLD, speed: 3 });
    c.hp = Math.max(c.hp, Math.min(c.maxHp, s.hp)); c.pos.x = s.x; c.pos.z = s.z; c.vel.set(0, 0, 0); c.slowT = 0; c.rootT = 0;
    if (c.state === 'hit' || c.state === 'down') { c.state = 'free'; c.stun = 0; }
    c.inv = Math.max(c.inv, 0.4);
    say(c, 'FUTURO REESCRITO', 'crit'); FX.glow(chest(c), 14, { color: GOLD, speed: 3 }); FX.screen('rgba(255,220,120,.35)', 0.4); G.SFX.play('treturn', 0.6);
  }

  // ---------- marcas no alvo ----------
  function addDose(c, f, k) {
    const b = f.buffs.arDose || (f.addBuff('arDose', 8, { n: 0, src: c, fx: 0, tick: (g, dt, bb) => { if ((bb.fx -= dt) <= 0) { bb.fx = 0.5; FX.glow(chest(g), bb.n, { color: GREEN, speed: 0.8, size: 0.1 }); } } }), f.buffs.arDose);
    b.t = 8; b.n += k; say(f, 'DOSE ' + Math.min(b.n, 4) + '/4', EL);
    if (b.n >= 4) { delete f.buffs.arDose; FX.flash(chest(f), GREEN, 2, 0.25); FX.glow(chest(f), 18, { color: GREEN, speed: 4 }); G.hit(f, { src: c, dmg: 45 * (G.DMG[EL] || 1), kb: 4, up: 2, stun: 0.9, el: EL, ub: true, pos: chest(f) }); say(f, 'DOSE LETAL', 'crit'); }
  }
  function zombify(c, f, t) {
    f.addBuff('arZombie', t, { src: c, fx: 0, tick: (g, dt, bb) => { if ((bb.fx -= dt) <= 0) { bb.fx = low() ? 0.6 : 0.3; FX.glow(chest(g), 2, { color: GREEN, speed: 0.6, size: 0.12 }); } } });
    if (f.rig && f.rig.tint) f.rig.tint(0x6aff6a, 0.25);
    say(f, 'ZUMBI', 'crit');
  }
  function charm(c, f, t) { if (f.boss) return; f.addBuff('arCharm', t, { src: c }); say(f, 'ENCANTADO', 'crit'); }

  // ---------- golpes especiais ----------
  // Antítese: troca o dano recente (últimos 4 s) entre você e o alvo
  const DMGLOG = new WeakMap();
  const logDmg = (f, k) => { let l = DMGLOG.get(f); if (!l) DMGLOG.set(f, (l = [])); l.push({ t: G.W.time, k }); while (l.length && G.W.time - l[0].t > 6) l.shift(); };
  const recent = (f, s) => (DMGLOG.get(f) || []).filter((e) => G.W.time - e.t <= s).reduce((a, e) => a + e.k, 0);
  def('arAntithesis', (c, p) => {
    const tgt = tgtOf(c, 40); if (!tgt) return;
    const mine = recent(c, p.sec || 4), theirs = recent(tgt, p.sec || 4);
    FX.screen('rgba(160,90,255,.35)', 0.4); say(c, 'ANTÍTESE', 'crit');
    const heal = Math.min(mine, (p.cap || 120)); c.hp = Math.min(c.maxHp, c.hp + heal);
    const give = Math.min(mine, p.cap || 120);
    if (give > 0) G.hit(tgt, { src: c, dmg: give / (G.DMG[EL] || 1), kb: 2, stun: 0.6, el: EL, ub: true, pos: chest(tgt) });
    if (theirs > 0 && p.both) { tgt.hp = Math.min(tgt.maxHp, tgt.hp + theirs * 0.3); }
    FX.glow(chest(c), 14, { color: PURPLE, speed: 3 }); FX.glow(chest(tgt), 14, { color: PURPLE, speed: 3 });
    say(tgt, '-' + Math.round(give) + ' (ANTÍTESE)', 'crit');
    // os estados ruins também trocam
    const sw = ['slowT', 'rootT']; for (const k of sw) { const a = c[k] || 0, b = tgt[k] || 0; c[k] = Math.max(0, b); tgt[k] = Math.max(tgt[k], a); }
  });
  def('arSwap', (c, p) => { // troca de lugar com o alvo
    const tgt = tgtOf(c, 40); if (!tgt || tgt.boss) return;
    const a = c.pos.clone(), b = tgt.pos.clone(); c.pos.x = b.x; c.pos.z = b.z; tgt.pos.x = a.x; tgt.pos.z = a.z;
    c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z); FX.glow(a.setY(1), 12, { color: PURPLE, speed: 3 }); FX.glow(b.setY(1), 12, { color: PURPLE, speed: 3 });
    if (tgt.state === 'move' && !tgt.boss) tgt.endMove && (tgt.endMove(), (tgt.state = 'free'));
    say(c, 'TROCA', 'crit'); if (p.shot) A.arShot(c, p.shot);
  });
  def('arHpSwap', (c, p) => { // antítese total: troca a porcentagem de vida (limite)
    const tgt = tgtOf(c, 40); if (!tgt || tgt.boss) return;
    const a = c.hp / c.maxHp, b = tgt.hp / tgt.maxHp; if (b <= a) { say(c, 'NADA A TROCAR', 'miss'); return; }
    const d = Math.min(p.cap || 0.25, b - a);
    c.hp = Math.min(c.maxHp, c.hp + d * c.maxHp); const dmg = d * tgt.maxHp; tgt.hp = Math.max(1, tgt.hp - dmg);
    FX.screen('rgba(160,90,255,.5)', 0.6); say(tgt, 'ANTÍTESE TOTAL -' + Math.round(dmg), 'crit'); FX.glow(chest(tgt), 20, { color: PURPLE, speed: 4 });
  });
  def('arBalanceShot', (c, p) => { // peso do azar: passa os seus estados ruins para o alvo
    const tgt = tgtOf(c, 40); if (!tgt) return;
    const s = Math.max(0, c.slowT), r = Math.max(0, c.rootT), bl = Math.max(0, c.blindT || 0), burn = c.buffs.burn;
    c.slowT = 0; c.rootT = 0; c.blindT = 0; if (burn) { delete c.buffs.burn; }
    tgt.slowT = Math.max(tgt.slowT, s + 1); tgt.rootT = Math.max(tgt.rootT, r); tgt.blindT = Math.max(tgt.blindT || 0, bl);
    say(tgt, 'AZAR DEVOLVIDO', 'crit'); A.arShot(c, Object.assign({ dmg: 14 + (s + r) * 8 + (burn ? 12 : 0), spd: 60, home: 4 }, p));
  });
  def('arRetribution', (c, p) => { const taken = recent(c, 5); A.arShot(c, Object.assign({}, p, { dmg: (p.dmg || 10) + taken * (p.k || 0.45), size: 1.4 + Math.min(1.5, taken / 80) })); if (taken > 30) say(c, 'RETRIBUIÇÃO ' + Math.round(taken), 'crit'); });
  def('arEquilibrium', (c, p) => { const tgt = tgtOf(c, 60); if (!tgt) return; const a = c.hp / c.maxHp, b = tgt.hp / tgt.maxHp; if (a < b) { const h = (b - a) * c.maxHp * (p.k || 0.3); c.hp = Math.min(c.maxHp, c.hp + h); say(c, '+' + Math.round(h) + ' EQUILÍBRIO', 'arqueiro'); FX.glow(chest(c), 12, { color: GOLD, speed: 2 }); } else say(c, 'EQUILIBRADO', 'miss'); });
  def('arExact', (c, p) => { // dose exata: dano pela vida que falta ao alvo
    const tgt = tgtOf(c, 60); if (!tgt) return; const miss = tgt.maxHp - tgt.hp;
    A.arShot(c, Object.assign({}, p, { dmg: (p.dmg || 10) + miss * (p.k || 0.25), color: GREEN, spd: 70, home: 6 }));
  });
  def('arDevour', (c, p) => { // devorar poder: rouba estados bons e chi
    const tgt = tgtOf(c, 40); if (!tgt) return;
    const GOOD = ['power', 'speed', 'armor', 'reflect', 'shieldHp', 'focus', 'float'];
    let n = 0; for (const k of GOOD) if (tgt.buffs[k] && k !== 'float') { c.buffs[k] = Object.assign({}, tgt.buffs[k], { t: Math.min(8, tgt.buffs[k].t) }); delete tgt.buffs[k]; n++; }
    const ch = Math.min(tgt.chi, p.chi || 25); tgt.chi -= ch; c.chi = Math.min(c.maxChi, c.chi + ch);
    say(tgt, n ? 'PODER ROUBADO ×' + n : 'CHI ROUBADO', 'crit'); FX.glow(chest(tgt), 14, { color: DARK, speed: -3 }); FX.glow(chest(c), 10, { color: GOLD, speed: 2 });
    if (p.heal) c.hp = Math.min(c.maxHp, c.hp + p.heal + n * 15);
  });
  def('arRoar', (c, p) => { // rugido: onda que empurra e interrompe todos em volta
    const R = p.r || 6; FX.ring(c.pos.clone().setY(1), 0.4, R, 0.35, { color: WHITE }); FX.shake(0.4); G.SFX.play('boom', 0.6);
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < R) { if (f.state === 'move' && !f.boss && f.endMove) { f.endMove(true); f.state = 'free'; } arHit(c, f, Object.assign({ dmg: 10, kb: 12, up: 3, stun: 0.6, ub: true, noRange: true }, p), c.pos); }
  });
  def('arCharmAll', (c, p) => { const R = p.r || 9; FX.ring(c.pos.clone().setY(1), 0.4, R, 0.4, { color: 0xff8ac8 }); for (const f of foes(c)) if (flatD(f.pos, c.pos) < R) charm(c, f, p.t || 1.5); });
  def('arLevel', (c, p) => { addPart(c, p.n || 50); c.hp = Math.min(c.maxHp, c.hp + (p.heal || 0)); FX.glow(chest(c), low() ? 8 : 20, { color: BLUE, speed: -3 }); say(c, 'PARTÍCULAS +' + (p.n || 50), EL); });
  def('arTomb', (c, p) => { // mãos do túmulo: prendem o alvo no chão
    const tgt = tgtOf(c, 40); if (!tgt) return;
    G.W.later(p.delay || 0.35, () => { if (!alive(tgt)) return; FX.dust(tgt.pos, 10, { spread: 1, color: 0x3a5a2a }); FX.crack(tgt.pos, 1.2, 3);
      for (let i = 0; i < 5; i++) FX.glow(tgt.pos.clone().add(G.v3(G.rand(-0.6, 0.6), 0.2, G.rand(-0.6, 0.6))), 2, { color: GREEN, speed: 2, dir: G.v3(0, 3, 0) });
      if (tgt.pos.y < 1) arHit(c, tgt, Object.assign({ dmg: 14, kb: 0, stun: 0.4, ub: true, root: p.root || 1.5, noRange: true }, p), tgt.pos); }, c);
  });
  def('arSpread', (c, p) => { // contágio: a marca zumbi passa para quem está perto
    const src = foes(c).filter((f) => f.buffs.arZombie); if (!src.length) { A.arShot(c, { dmg: 14, zombie: 6, color: GREEN }); return; }
    for (const z of src) { z.buffs.arZombie.t += 4; z.stagger && !z.boss && z.stagger(0.4); for (const f of foes(c)) if (f !== z && flatD(f.pos, z.pos) < (p.r || 6)) zombify(c, f, 6); FX.ring(chest(z), 0.3, p.r || 6, 0.35, { color: GREEN }); }
    say(c, 'CONTÁGIO', 'crit');
  });
  def('arPuppet', (c, p) => { // marionete: os zumbis andam até você, sem atacar
    let n = 0; for (const f of foes(c)) if (f.buffs.arZombie && !f.boss) { charm(c, f, p.t || 1.6); n++; }
    if (!n) A.arShot(c, { dmg: 12, zombie: 6, color: GREEN, spd: 60, home: 5 }); else say(c, 'MARIONETES ×' + n, 'crit');
  });
  def('arFear', (c, p) => { const tgt = tgtOf(c, 40); if (!tgt) return; const d = dirTo(c.pos, tgt.pos); tgt.vel.x = d.x * 12; tgt.vel.z = d.z * 12; tgt.slowT = Math.max(tgt.slowT, p.slow || 3); tgt.blindT = Math.max(tgt.blindT || 0, p.blind || 2); if (!tgt.boss && tgt.endMove && tgt.state === 'move') { tgt.endMove(true); tgt.state = 'free'; } say(tgt, 'PESADELO', 'crit'); FX.glow(chest(tgt), 14, { color: DARK, speed: 2 }); });
  def('arDestiny', (c, p) => { // destino fixo: marca o lugar onde o alvo VAI estar e cai um raio lá
    const tgt = tgtOf(c, 60); if (!tgt) return; const delay = p.delay || 1.0;
    const at = tgt.pos.clone().addScaledVector(tgt.vel, delay * 0.8); inArena(at, 1); at.y = 0;
    const m = new T.Mesh(RINGG, glowM(GOLD, 0.8)); m.scale.setScalar(1.3); m.rotation.x = -Math.PI / 2; const g = new T.Group(); g.add(m); g.position.copy(at).setY(0.07);
    FX.temp(g, delay, (e, k) => { m.scale.setScalar(2.1 - k * 0.8); });
    G.W.later(delay, () => { for (const f of foes(c)) if (flatD(f.pos, at) < 1.6) arHit(c, f, Object.assign({ dmg: 40, kb: 3, up: 8, stun: 0.8, ub: true, noRange: true }, p), at); beamFx(at); }, c);
    say(c, 'DESTINO FIXO', EL);
  });
  const beamFx = (at) => { const m = new T.Mesh(BEAM, glowM(GOLD, 0.8)), g = new T.Group(); g.add(m); m.position.copy(at).setY(18); m.lookAt(at.clone()); m.scale.set(0.6, 0.6, 18); FX.temp(g, 0.35, (e, k) => m.scale.set(0.6 * (1 - k), 0.6 * (1 - k), 18)); FX.flash(at.clone().setY(1), GOLD, 2.4, 0.2); FX.ring(at.clone().setY(0.1), 0.3, 2.2, 0.3, { color: GOLD }); G.SFX.play('zap', 0.8); FX.shake(0.3); };
  def('arAxisStep', (c, p) => { // furo do eixo: atravessa o alvo pelo eixo e aparece atrás dele, com raio de volta
    const tgt = tgtOf(c, 30); if (!tgt) return;
    const d = dirTo(c.pos, tgt.pos); const goal = tgt.pos.clone().addScaledVector(d, 3); inArena(goal); const from = c.pos.clone();
    c.inv = Math.max(c.inv, 0.35); c.pos.x = goal.x; c.pos.z = goal.z; c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
    beam(c, from.setY(1.2), d, Object.assign({ len: flatD(from, goal) + 1, w: 0.4, axis: true, dmg: 16, kb: 2 }, p));
    G.W.later(0.12, () => { if (alive(tgt)) beam(c, handL(c), chest(tgt).sub(handL(c)), Object.assign({ len: 30, w: 0.45, axis: true, dmg: 18, kb: 8 }, p)); }, c);
    say(c, 'EIXO', 'crit');
  });
  def('arHorde', (c, p) => { // horda: flechas rastejam pelo chão até o alvo e mordem
    const tgt = tgtOf(c, 40); if (!tgt) return; const n = p.n || 3;
    for (let i = 0; i < n; i++) { const a = c.yaw + (i - (n - 1) / 2) * 0.6; const from = c.pos.clone().add(G.v3(Math.sin(a) * 1.2, 0.25, Math.cos(a) * 1.2));
      fire(c, { tgt, from, dir: dirTo(from, tgt.pos), spd: 12, home: 4, life: 4, color: GREEN, size: 1.3, r: 0.4,
        onHit: (f, ar) => arHit(c, f, { dmg: 9, kb: 0.5, stun: 0.5, slowT: 2, zombie: 5, drain: 0.5, noRange: true }, ar.pos) }); }
    say(c, 'HORDA', EL);
  });
  def('arSteal', (c, p) => A.arDevour(c, Object.assign({ chi: 35, heal: 20 }, p)));

  // ======================================================================
  // DEFESAS e marcas no G.hit
  // ======================================================================
  const hPrev = G.hit;
  G.hit = (tgt, o) => {
    if (!tgt || !o || tgt.state === 'dead') return hPrev(tgt, o);
    const src = o.src;
    if (tgt.el === EL && src && src !== tgt && !(tgt.inv > 0) && !tgt.hidden) {
      const B = tgt.buffs;
      // visão do futuro: o golpe já foi visto, ela desvia sozinha (os pesados só o Olho Onisciente desvia)
      if (B.arSight && (!o.heavy || B.arSight.omni) && !o.minor) {
        if (--B.arSight.n <= 0) delete B.arSight;
        const side = G.v3(-(o.dir ? o.dir.z : 0), 0, o.dir ? o.dir.x : 1).normalize().multiplyScalar(Math.random() < 0.5 ? 1.4 : -1.4);
        tgt.pos.add(side); inArena(tgt.pos); tgt.inv = Math.max(tgt.inv, 0.2);
        FX.text(hp(tgt), 'PREVISTO', 'parry'); FX.glow(chest(tgt), 8, { color: GOLD, speed: 2 }); return false;
      }
      // reescrever: o golpe é apagado e quem bateu perde o golpe
      if (B.arRewrite && !o.minor) { delete B.arRewrite; FX.text(hp(tgt), 'APAGADO DO FUTURO', 'parry'); FX.screen('rgba(40,20,70,.4)', 0.3); if (!src.boss && src.stagger) src.stagger(0.8); G.SFX.play('parry', 0.7); return 'parry'; }
      // inversão: o próximo golpe volta para quem bateu
      if (B.arReverse && !o.minor) { delete B.arReverse; FX.text(hp(tgt), 'INVERTIDO', 'parry'); G.W.later(0.01, () => { if (alive(src)) hPrev(src, Object.assign({}, o, { src: tgt, dir: dirTo(tgt.pos, src.pos), ub: true })); }, tgt); return 'parry'; }
      // reflexo sombrio: golpe de longe é copiado e devolvido mais forte
      if (B.arAnswer && src.pos && flatD(src.pos, tgt.pos) > 5) { delete B.arAnswer; FX.text(hp(tgt), 'REFLEXO SOMBRIO', 'parry'); o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.3, kb: 0, stun: 0.05, minor: true }); const back = (o.dmg || 10) / 0.3 * 1.3; G.W.later(0.08, () => { if (alive(src)) A.arShot(tgt, { dmg: Math.min(60, back), spd: 70, home: 8, color: PURPLE, size: 1.5 }); }, tgt); }
      // dose letal: depois de levar um golpe de um elemento, fica imune a ele
      if (B.arDoseImm && o.el && B.arDoseImm.els[o.el]) { FX.text(hp(tgt), 'IMUNE (' + (G.ELN[o.el] || o.el) + ')', 'parry'); return false; }
      if (B.arIron) o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.65, kb: (o.kb || 0) * 0.6 });
      if (B.arGrow) o = Object.assign({}, o, { kb: (o.kb || 0) * 0.5 });
      if (B.arWings && !o.heavy && src.pos && src.pos.y < tgt.pos.y - 1.5) o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.7 });
    }
    // quem bate leve (prato leve) ou é zumbi
    if (src && src.buffs) {
      if (src.buffs.arLight && src.buffs.arLight.n > 0) { o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.5 }); if (--src.buffs.arLight.n <= 0) delete src.buffs.arLight; }
      if (src.buffs.arCharm) return false; // encantado não consegue bater em ninguém
      if (src.buffs.arZombie) { o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.7 }); }
    }
    // morto-vivo: não cai abaixo de 1 (vida extra provisória durante o golpe, para o jogo não declarar nocaute)
    const undead = tgt.el === EL && tgt.buffs.arUndead && !tgt.remote;
    const BUF = 100000;
    if (undead) tgt.hp += BUF;
    const hp0 = tgt.hp;
    const r = hPrev(tgt, o);
    const lost = Math.max(0, hp0 - tgt.hp);
    if (undead) {
      tgt.hp -= BUF; tgt.buffs.arUndead && (tgt.buffs.arUndead.taken += lost);
      if (tgt.hp < 1) { tgt.hp = 1; FX.text(hp(tgt), 'NÃO MORRE', 'crit'); }
    }
    if (lost > 0) logDmg(tgt, lost);
    if (tgt.el === EL && tgt.buffs.arDoseImm && o.el && lost > 0) { if (!tgt.buffs.arDoseImm.els[o.el]) { tgt.buffs.arDoseImm.els[o.el] = true; FX.text(hp(tgt, 2.7), 'DOSE APRENDIDA: ' + (G.ELN[o.el] || o.el), EL); } }
    // balança: o azar se divide. Metade do que você levou vai para o alvo
    if (tgt.el === EL && tgt.buffs.arBalance && src && src !== tgt && lost > 0 && alive(src)) { const k = lost * 0.5; tgt.hp = Math.min(tgt.maxHp, tgt.hp + k); G.W.later(0.01, () => { if (alive(src)) { hPrev(src, { src: tgt, dmg: k, kb: 0, stun: 0.1, minor: true, el: EL }); FX.text(hp(src), 'BALANÇA', EL); } }, tgt); }
    // zumbi: o golpe que o zumbi acerta cura quem marcou
    if (src && src.buffs && src.buffs.arZombie && lost > 0) { const z = src.buffs.arZombie.src; if (alive(z) && z !== tgt) z.hp = Math.min(z.maxHp, z.hp + lost * 0.5); }
    // prever golpe: se o alvo começou a atacar, uma flecha interrompe
    return r;
  };
  // espelho inverso: estados ruins aplicados em você vão para quem bateu (checado no quadro)
  const FP = G.Fighter.prototype, upd0 = FP.update, dodge0 = FP.doDodge, start0 = FP.startMove;
  FP.update = function (dt) {
    if (this.el === EL) {
      ensurePart(this); track(this);
      const B = this.buffs;
      if (B.arMirror && (this.slowT > 0.2 || this.rootT > 0.1)) { const o = this.opp; if (alive(o)) { o.slowT = Math.max(o.slowT, this.slowT); o.rootT = Math.max(o.rootT, this.rootT); FX.text(hp(o), 'ESPELHADO', EL); } this.slowT = 0; this.rootT = 0; delete B.arMirror; }
    }
    // encantado: anda até quem encantou e não ataca
    const ch = this.buffs.arCharm;
    if (ch && alive(ch.src) && this.state !== 'dead') {
      if (this.state === 'move' && this.endMove) { this.endMove(true); this.state = 'free'; }
      if (this.state === 'free' || this.state === 'block') { this.state = 'free'; const d = dirTo(this.pos, ch.src.pos); if (flatD(this.pos, ch.src.pos) > 1.8) { this.vel.x = d.x * 4; this.vel.z = d.z * 4; } this.inp.mx = 0; this.inp.mz = 0; this.inp.cast = -1; this.inp.atk = false; this.inp.block = false; this.inp.dodge = false; }
    }
    return upd0.call(this, dt);
  };
  // lei do cerco: quem está cercado não consegue esquivar
  FP.doDodge = function (mx, mz, v) { if (this.buffs.arNoDodge) { if (this.isP) FX.text(hp(this), 'NÃO PODE ESQUIVAR', 'miss'); return; } dodge0.call(this, mx, mz, v); if (this.el === EL && this.state === 'dodge') { this.vel.multiplyScalar(1.25); FX.glow(chest(this), 4, { color: BLUE, speed: 1 }); } };
  // prever golpe: quando o alvo começa um golpe, sai uma flecha que interrompe
  FP.startMove = function (m) {
    this._arHoldS = false;
    const r = start0.call(this, m);
    if (m && !m.basic) for (const f of [this.opp]) if (f && f.el === EL && f.buffs.arPredict && alive(f) && f.state !== 'hit') {
      delete f.buffs.arPredict; const me = this;
      FX.text(hp(f), 'PREVI!', 'parry');
      G.W.later(0.02, () => { if (!alive(me)) return; f.yaw = Math.atan2(me.pos.x - f.pos.x, me.pos.z - f.pos.z); beam(f, handL(f), chest(me).sub(handL(f)), { dmg: 22, kb: 4, stun: 0.9, ub: true, axis: true, w: 0.4, color: GOLD }); if (me.state === 'move' && !me.boss) { me.endMove(true); me.state = 'hit'; me.stun = 0.6; } }, f);
    }
    return r;
  };

  // ======================================================================
  // SUPREMOS COMBINADOS
  // ======================================================================
  // raio do eixo mirado no FUTURO do alvo (visionário + eixo X): atravessa tudo e acerta onde ele vai estar
  const futureBeam = (c, tgt, p) => {
    if (!alive(tgt)) return 0;
    const from = handL(c), aim = chest(tgt).addScaledVector(tgt.vel, p.lead != null ? p.lead : 0.04); // raio é instantâneo: quase sem antecipar
    c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
    return beam(c, from, aim.sub(from), Object.assign({ axis: true, len: 40, w: 0.5, color: GOLD, core: WHITE }, p));
  };
  // Eixo Onisciente: por t segundos o arco dispara sozinho um raio do eixo no futuro do alvo a cada "every"
  def('arAutoBeam', (c, p) => {
    const t = p.t || 3, every = p.every || 0.4; let k = 0.05;
    if (p.sight) c.addBuff('arSight', t, { n: 99, omni: true });
    say(c, p.name || 'EIXO ONISCIENTE', 'crit');
    G.W.add({ owner: c, update(dt) {
      this.t += dt;
      if (this.t > t || c.state === 'dead') return false;
      if ((k -= dt) <= 0) { k = every; const tg = tgtOf(c, 60); if (tg) { futureBeam(c, tg, p); bowFx(c, 0.3, GOLD); } }
      return true;
    } });
  });
  // Execução: raio do eixo que bate pela vida que falta ao alvo (dose exata + eixo X), marcado no futuro
  def('arExecute', (c, p) => {
    const tgt = tgtOf(c, 60); if (!tgt) return;
    const miss = tgt.maxHp - tgt.hp, dmg = (p.dmg || 30) + miss * (p.k || 0.3);
    say(tgt, 'SENTENÇA', 'crit'); FX.screen('rgba(255,230,140,.5)', 0.4);
    futureBeam(c, tgt, Object.assign({}, p, { dmg, w: 0.8, kb: 12, up: 6, stun: 1, heavy: true }));
  });
  // Julgamento: marca vários pontos do futuro do alvo e cada um vira uma coluna do eixo vinda do céu
  def('arJudgement', (c, p) => {
    const n = p.n || 5;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.35), () => { if (c.state !== 'dead') A.arDestiny(c, { delay: p.delay || 0.7, dmg: p.dmg || 26, up: 4, stun: 0.6 }); }, c);
  });
  // Mil Eixos: o arco gira soltando raios do eixo em todas as direções, várias voltas
  def('arThousand', (c, p) => {
    const turns = p.turns || 3, per = p.per || 10;
    for (let r = 0; r < turns; r++) for (let i = 0; i < per; i++) G.W.later(r * 0.35 + i * 0.02, () => {
      if (c.state === 'dead') return;
      const tg = tgtOf(c, 60); const a0 = tg ? Math.atan2(tg.pos.x - c.pos.x, tg.pos.z - c.pos.z) : c.yaw;
      const a = a0 + (i / per) * Math.PI * 2 + (i ? r * 0.31 : 0); const d = G.v3(Math.sin(a), 0, Math.cos(a));
      beam(c, chest(c), d, { axis: true, len: p.len || 22, w: 0.55, dmg: i ? (p.dmg || 8) : (p.aimDmg || 20), kb: 2, stun: 0.3, color: i % 2 ? WHITE : GOLD });
    }, c);
    G.W.later(turns * 0.35 + 0.2, () => { if (c.state !== 'dead') { const tg = tgtOf(c, 60); if (tg) futureBeam(c, tg, { dmg: p.final || 80, w: 0.9, kb: 14, up: 5, stun: 0.8, heavy: true }); } }, c);
    say(c, 'MIL EIXOS', 'crit');
  });
  // Praga: chuva enorme de flechas zumbi com veneno que segue o alvo
  def('arPlague', (c, p) => {
    A.arRain(c, { n: p.n || 40, r: p.r || 5, dur: p.dur || 2.6, dmg: 5, zombie: 6, dose: 1, color: GREEN, follow: true, kb: 0.5, stun: 0.2 });
    G.W.later(0.6, () => { if (c.state !== 'dead') A.arHorde(c, { n: 5 }); }, c);
    say(c, 'PRAGA', 'crit');
  });

  // ======================================================================
  // CORPO A CORPO do arqueiro (combo básico): tiros rápidos à queima-roupa
  // ======================================================================
  def('arJab', (c, p) => {
    const tgt = tgtOf(c, 30);
    const from = handL(c), aim = tgt ? chest(tgt) : c.front(8, 1.2);
    fire(c, { tgt, from, dir: aim.sub(from), spd: 60, home: 5, life: 0.6, size: 0.8, onHit: (f, ar) => arHit(c, f, Object.assign({ kb: 2, stun: 0.3 }, p), ar.pos) });
    G.SFX.play('thwip', 0.3); addPart(c, 2);
  });
})();
