// Arquétipos da BORRACHA (key 'rubber'): corpo elástico sob tensão.
// Mecânicas próprias:
//  - ESTICAR SEGURANDO: golpes com "hold" congelam na puxada enquanto o botão (número ou seta/botão do controle) fica
//    apertado; quanto mais segura, mais longe e mais forte vai, e o golpe chega DEPOIS de quem tentou o parry cedo.
//    Acertar a guarda de quem bloqueou cedo com um golpe bem esticado abre a guarda ("GUARDA ESTICADA").
//  - PUNHOS ELÁSTICOS de verdade: o punho viaja até o alvo travado (mira automática), volta para a mão e, se o dono
//    apanhar no meio, o braço volta na hora (dá para punir o braço esticado).
//  - TENSÃO (0..100): sobe segurando golpes, dando parry, absorvendo golpes e com fintas; golpes de descarga gastam tudo.
//  - MEMBRANAS: parede elástica atrás do alvo (rebate de volta no meio do combo), cama elástica no chão e jaula.
//  - ESTILINGUE: puxa o corpo e se lança atravessando a arena; órbita para cruzar as costas e ricochete na borda.
// Áreas acertam TODOS os inimigos na campanha (foes = G.umbraFoes). Todo dano passa por G.hit. Visual simples (foco na mecânica).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'rubber';
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const PINK = 0xff7aa8, CREAM = 0xfff0d8, SNAP = 0xffd0a0;

  // ---------- registro do elemento (sem mexer nas tabelas de combat.js) ----------
  if (!G.ELS.includes(EL)) G.ELS.push(EL);
  G.ELN[EL] = 'Borracha';
  G.TEMPO[EL] = 0.98; G.CDMULT[EL] = 1.35; G.GAP[EL] = 0.5; G.DMG[EL] = 1.0; G.DEF[EL] = 0.98; G.SPD[EL] = 7.1;
  // regata laranja e bermuda petróleo (2: regata grafite, detalhe rosa e cabelo claro)
  G.LOOK.rubber = { skin: 0xe2b08a, robe: 0xf08a24, trim: 0x2a2a30, pants: 0x2b5d6e, hair: 0x1c140e, style: 'air' };
  G.LOOK.rubber2 = { skin: 0xb98360, robe: 0x2c2c36, trim: 0xff5e8a, pants: 0xd8d2c4, hair: 0xd8c8a8, style: 'air' };

  // ---------- poses ----------
  const PO = G.POSE;
  PO.rbStance = { hips: [0, 0.2, 0], spine: [0.15], chest: [0.08, -0.2, 0], head: [-0.1, -0.15, 0], legL: [-0.4, 0, 0.2], shinL: [0.75], footL: [0.3], legR: [0.3, 0, -0.2], shinR: [0.65], footR: [0.35],
    armL: [-1.2, 0, 0.25], foreL: [-1.9], handL: [0], armR: [-0.9, 0, -0.3], foreR: [-2.0], handR: [0] };
  // puxada do braço direito (tensão): tronco torcido, punho lá atrás
  PO.rbWind = { hips: [0, -0.4, 0], spine: [0.05, -0.3, 0], chest: [-0.05, -0.6, 0], head: [-0.05, 0.7, 0], legL: [-0.7, 0, 0.2], shinL: [0.5], legR: [0.4, 0, -0.2], shinR: [0.4],
    armR: [0.9, 0, -0.5], foreR: [-0.3], handR: [0], armL: [-1.5, 0, 0.2], foreL: [-0.4] };
  PO.rbTwinBack = { spine: [0.25], chest: [0.15], head: [-0.3], armL: [0.9, 0, 0.4], foreL: [-0.2], armR: [0.9, 0, -0.4], foreR: [-0.2], legL: [-0.8, 0, 0.15], shinL: [0.9], legR: [0.6, 0, -0.15], shinR: [0.4] };
  // estilingue: corpo jogado para trás, mãos presas à frente
  PO.rbSling = { root: [0, -0.25, -0.3], hips: [-0.3], spine: [-0.4], chest: [-0.3], head: [0.4], armL: [-1.6, 0, -0.1], foreL: [-0.1], armR: [-1.6, 0, 0.1], foreR: [-0.1],
    legL: [-0.9, 0, 0.15], shinL: [1.6], legR: [-0.3, 0, -0.15], shinR: [1.4] };
  PO.rbHead = { spine: [-0.5], chest: [-0.4], head: [-0.7], armL: [0.3, 0, 0.5], armR: [0.3, 0, -0.5], legL: [-0.5, 0, 0.15], shinL: [0.6], legR: [0.4, 0, -0.15], shinR: [0.4] };
  PO.rbHeadF = { spine: [0.6], chest: [0.4], head: [0.6], armL: [0.6, 0, 0.6], armR: [0.6, 0, -0.6], legL: [-0.6, 0, 0.15], shinL: [0.5], legR: [0.6, 0, -0.15], shinR: [0.2] };
  PO.rbKickUp = { spine: [-0.3], chest: [-0.1], legR: [-2.7, 0, 0], shinR: [0.05], legL: [0.1, 0, 0.1], shinL: [0.3], armL: [-0.6, 0, 0.9], foreL: [-0.4], armR: [-0.6, 0, -0.9], foreR: [-0.4] };
  PO.rbBall = { spine: [0.1], chest: [0.1], head: [-0.2], armL: [-0.3, 0, 1.3], foreL: [-0.3], armR: [-0.3, 0, -1.3], foreR: [-0.3], legL: [-0.3, 0, 0.5], shinL: [0.5], legR: [-0.3, 0, -0.5], shinR: [0.5] };

  // ---------- malhas compartilhadas (braço esticado = tubo + punho) ----------
  const TUBE = keep(new T.CylinderGeometry(1, 1, 1, 8, 1, true)); TUBE.rotateX(Math.PI / 2); TUBE.translate(0, 0, 0.5);
  const BALL = keep(new T.SphereGeometry(1, 12, 9));
  const PLANE = keep(new T.PlaneGeometry(1, 1, 1, 1));
  const RINGC = keep(new T.CylinderGeometry(1, 1, 1, 24, 1, true)); RINGC.translate(0, 0.5, 0);
  const addM = (color, opacity) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }); m.userData.keep = true; return m; };
  const M = { mem: addM(0xff9ac0, 0.28), memEdge: addM(0xffe0ec, 0.55), wire: addM(0xffd6a0, 0.9), hard: new T.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.35, metalness: 0.2 }) };
  M.hard.userData.keep = true;
  const skinM = (c) => (c.rig && c.rig.mats && c.rig.mats.skin) || M.hard;

  // ponto de onde sai o membro (mão, pé ou cabeça)
  const JOINT = { R: 'handR', L: 'handL', FR: 'footR', FL: 'footL', H: 'head' };
  const limbPos = (c, s, out) => { try { return c.rig.jointPos(JOINT[s] || 'handR', out); } catch (e) { return (out || new T.Vector3()).copy(c.pos).setY(c.pos.y + 1.2); } };
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const boing = (p, v = 0.6) => { G.SFX.play('boing', v); FX.ring(p.clone(), 0.2, 1.1, 0.25, { color: CREAM, alpha: 0.6 }); };
  const snap = (v = 0.5) => G.SFX.play('thwip', v);

  // ======================================================================
  // TENSÃO
  // ======================================================================
  const tenOf = (c) => (c && c.buffs && c.buffs.rbTen ? c.buffs.rbTen.n : 0);
  function addTen(c, k) {
    if (!c || c.el !== EL || c.state === 'dead' || !k) return;
    const b = c.buffs.rbTen || (c.buffs.rbTen = { t: 9999, n: 0, fx: 0, tick: (f, dt, bb) => {
      bb.t = 9999;
      if (bb.n > 20 && (bb.fx -= dt) <= 0) { bb.fx = (low() ? 0.6 : 0.3) * (1.3 - bb.n / 100); FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { color: PINK, speed: 1.2, size: 0.12 }); }
    } });
    const before = b.n; b.n = G.clamp(b.n + k, 0, 100);
    const hp = c.pos.clone().setY(c.pos.y + 2.4);
    if (b.n >= 100 && before < 100) { FX.text(hp, 'TENSÃO MÁXIMA', 'crit'); FX.flash(c.pos.clone().setY(1.2), PINK, 2.2, 0.2); }
    else if (b.n >= 50 && before < 50) FX.text(hp, 'TENSÃO 50%', 'rubber');
  }
  function spendTen(c) { const n = tenOf(c); if (n) { c.buffs.rbTen.n = 0; FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'DESCARGA ' + Math.round(n) + '%', 'crit'); } return n; }
  G.rbTension = tenOf; G.rbAddTension = addTen;

  // ======================================================================
  // ESTICAR SEGURANDO (combat.js chama G.castHeld enquanto o golpe está na puxada)
  // ======================================================================
  G.castHeld = (f) => {
    if (f.isP || f.pad || f.remote) return !!(f.castHold || f.steerOn);
    // IA: às vezes segura um pouco (muda o tempo do golpe para pegar quem dá parry cedo)
    const m = f.move; if (!m || !m.hold) return false;
    if (f._hw == null) { const lv = G.AI ? G.AI.diff : 1; f._hw = Math.random() < 0.35 + lv * 0.15 ? G.rand(0.12, m.hold.max) : 0; }
    return f.holdT < f._hw;
  };
  const holdK = (c) => (c.move && c.move.hold ? G.clamp((c.holdT || 0) / c.move.hold.max, 0, 1) : 0);
  // enquanto segura: tensão sobe, o corpo treme e a mão brilha
  G.rbOnHold = (c, dt) => {
    addTen(c, 26 * dt);
    c._rbHoldFx = (c._rbHoldFx || 0) - dt;
    if (c._rbHoldFx <= 0) {
      c._rbHoldFx = low() ? 0.16 : 0.08;
      const k = holdK(c), h = limbPos(c, c.move.hold.limb || 'R');
      FX.glow(h, 1, { color: k >= 0.98 ? 0xffffff : PINK, speed: 0.8 + k * 2, size: 0.1 + k * 0.1 });
      c.anim.flinch((Math.random() - 0.5) * 0.06 * (1 + k), (Math.random() - 0.5) * 0.06);
      if (Math.random() < 0.3) G.SFX.play('rbstretch', 0.25 + k * 0.3);
    }
    if (holdK(c) >= 1 && !c._rbFull) { c._rbFull = true; FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'ESTICADO AO MÁXIMO', 'rubber'); }
  };

  // ======================================================================
  // ACERTO com os extras da borracha
  // ======================================================================
  function strike(c, f, p, from) {
    let q = p;
    // sobretensão: golpe que pega o inimigo no meio de um ataque vira CONTRA-GOLPE
    if (c.buffs.rbOver && f.state === 'move' && f.move && !f.move.basic) {
      q = Object.assign({}, q, { dmg: (q.dmg || 20) * 1.3, stun: (q.stun || 0.4) + 0.25 });
      FX.text(f.pos.clone().setY(f.pos.y + 2.5), 'CONTRA!', 'crit');
    }
    const r = G.forcaStrike(c, f, Object.assign({ stun: 0.4, kb: 4 }, q, { leech: 0 }), from);
    if (landed(r)) {
      if (p.ten) addTen(c, p.ten);
      if (p.wall) wallCheck(c, f, p);
      if (p.slowT) f.slowT = Math.max(f.slowT, p.slowT);
    } else if (r === 'block') {
      // quem bloqueou cedo leva o golpe esticado na guarda: abre a defesa
      if (p._held >= 0.5 && !f.boss) { f.stagger(0.45); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'GUARDA ESTICADA', 'crit'); addTen(c, 10); }
      else if (p.gbreak && !f.boss) { f.stagger(0.8); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'GUARDA QUEBRADA', 'crit'); }
    }
    return r;
  }
  G.rbStrike = strike;
  // bate na borda da arena (ou num muro) logo depois do golpe: dano extra e quica de volta
  function wallCheck(c, f, p) {
    let n = 0;
    const tick = () => {
      if (!alive(f) || n++ > 8) return;
      const r = Math.hypot(f.pos.x, f.pos.z);
      const solid = G.W.solids.some((s) => s.pos && flatD(s.pos, f.pos) < (s.hx || 1) + 0.9);
      if (r > G.ARENA_R - 1.1 || solid) {
        const back = dirTo(f.pos, c.pos);
        const res = G.hit(f, { src: c, dmg: (p.dmg || 30) * 0.45, kb: 6, up: 5, dir: back, el: EL, ub: true, stun: 0.6, pos: chest(f) });
        if (res) { FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'PAREDE!', 'crit'); FX.dust(f.pos, 12, { spread: 1.4 }); FX.shake(0.5); G.SFX.play('heavy', 0.6); }
        return;
      }
      G.W.later(0.06, tick, c);
    };
    G.W.later(0.06, tick, c);
  }

  // quem é o alvo travado (mira automática): o alvo atual; se não der, o mais perto
  const nearest = (from, list, max = 99) => { let b = null, bd = max; for (const f of list) { const d = flatD(f.pos, from); if (d < bd) { bd = d; b = f; } } return b; };
  const tgtOf = (c, range = 40) => { const l = foes(c); if (alive(c.opp) && l.includes(c.opp) && flatD(c.opp.pos, c.pos) < range) return c.opp; return nearest(c.pos, l, range); };
  const def = (name, fn) => { A[name] = (c, p, m) => fn(c, p || {}, m); };

  // ======================================================================
  // PUNHO ELÁSTICO: viaja até o alvo travado (curva atrás dele), acerta e volta para a mão
  // ======================================================================
  class Fist {
    constructor(c, o) {
      this.owner = c; this.o = o; this.limb = o.limb || 'R'; this.tgt = o.tgt; this.phase = 'out'; this.hitSet = new Set();
      this.base = o.base ? o.base.clone() : limbPos(c, this.limb);
      this.pos = o.from ? o.from.clone() : this.base.clone();
      const a = this.aim() || c.front(4, 1.1);
      this.dir = o.dir ? o.dir.clone().normalize() : a.clone().sub(this.pos).normalize();
      if (o.ang) this.dir.applyAxisAngle(G.v3(0, 1, 0), o.ang);
      if (o.lift) { this.dir.y += o.lift; this.dir.normalize(); }
      this.scale = o.scale || 1; this.spd = o.spd || 38; this.reach = o.reach || 7; this.home = o.home != null ? o.home : 8; this.life = 0;
      const mat = o.hard ? M.hard : skinM(c);
      const g = new T.Group();
      this.tube = new T.Mesh(TUBE, mat); this.fist = new T.Mesh(BALL, mat); g.add(this.tube); g.add(this.fist);
      this.mesh = g; this.wig = o.wig || 0; this.ph = G.rand(0, 6.28);
      this.update(0, G.W);
    }
    aim() { const o = this.o; if (o.point) return o.point; const f = this.tgt; return alive(f) ? f.pos.clone().setY(f.pos.y + (o.y != null ? o.y : 1.1)) : null; }
    update(dt, w) {
      const c = this.owner, o = this.o; this.t += dt; this.life += dt;
      if (!o.base) limbPos(c, this.limb, this.base);
      if (this.phase === 'out') {
        // o dono apanhou, caiu ou morreu: o braço volta na hora
        if (c.state === 'hit' || c.state === 'down' || c.state === 'dead') { this.phase = 'back'; this.cut = true; }
        else {
          const a = this.aim();
          if (a && this.home > 0) { tv.copy(a).sub(this.pos).normalize(); this.dir.lerp(tv, Math.min(1, this.home * dt)).normalize(); }
          if (this.wig) { tv2.set(-this.dir.z, 0, this.dir.x).multiplyScalar(Math.sin(this.life * 14 + this.ph) * this.wig * dt * 10); this.pos.add(tv2); } // serpente: o punho ondula
          this.pos.addScaledVector(this.dir, this.spd * dt);
          if (o.under && this.pos.y < 0.2) this.pos.y = 0.2;
          if (!o.under && this.pos.y < 0.15) this.pos.y = 0.15;
          const list = o.multi ? foes(c) : alive(this.tgt) ? [this.tgt] : [];
          for (const f of list) {
            if (this.hitSet.has(f) || G.bodyDist(f, this.pos) > 0.42 * this.scale + 0.2) continue;
            this.hitSet.add(f);
            const r = o.onHit ? o.onHit(f, this) : null;
            if (r && (r === 'block' || r === 'parry')) { boing(this.pos, 0.4); }
            if (!o.pierce || !ok(r)) { this.phase = 'back'; break; }
          }
          const gone = this.pos.distanceTo(this.base);
          if (this.phase === 'out' && (gone >= this.reach || this.life > (o.maxT || 1.1))) { this.phase = 'back'; if (!this.hitSet.size && o.onMiss) o.onMiss(this); }
        }
      } else {
        tv.copy(this.base).sub(this.pos); const d = tv.length(), step = this.spd * (this.cut ? 2.2 : 1.45) * dt;
        if (d <= step + 0.08) { if (o.onBack) o.onBack(this); return false; }
        this.pos.addScaledVector(tv.multiplyScalar(1 / d), step);
      }
      // visual: tubo da mão até o punho (afina quando estica)
      const len = Math.max(0.01, this.base.distanceTo(this.pos));
      const r = 0.075 * this.scale / Math.sqrt(1 + len / 5);
      this.tube.position.copy(this.base); this.tube.lookAt(this.pos); this.tube.scale.set(r, r, len);
      const s = 0.15 * this.scale; this.fist.position.copy(this.pos); this.fist.scale.set(s, s, s * 1.15); this.fist.lookAt(this.base);
      if (o.twist) this.fist.rotation.z += dt * 40;
      return true;
    }
  }
  G.RubberFist = Fist;
  const launchFist = (c, o) => G.W.add(new Fist(c, o));

  // ======================================================================
  // SOCO ESTICADO (pistola, bala, rosca, metralha, gigante, serpente, polvo, multialvo...)
  //  p.reach/reachHold, p.dmg/dmgHold, p.n + gap (rajada), p.alt (alterna as mãos), p.giant, p.spread (troca de alvo),
  //  p.fan (leque de membros em volta do alvo), p.recoil, p.spend (gasta a tensão), p.under (sai do chão sob o alvo)
  // ======================================================================
  def('rbPunch', (c, p) => {
    const k = holdK(c), over = c.buffs.rbOver ? 1.35 : 1, serp = c.buffs.rbSerpent;
    let dmgK = 1 + (p.dmgHold != null ? p.dmgHold : 0.7) * k;
    let extra = {};
    if (p.spend) {
      const n = spendTen(c);
      dmgK *= 1 + n / 70;
      if (n >= 50) extra = { heavy: true, ub: true, gbreak: true };
      FX.flash(c.pos.clone().setY(1.2), PINK, 1.5 + n / 40, 0.2);
    }
    let reachX = 0;
    if (c.buffs.rbRecoil && !p.under) { delete c.buffs.rbRecoil; dmgK *= 1.25; reachX = 2; FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'ESTILINGUE!', 'rubber'); }
    // mira travada: o braço estica até o alvo travado (até o alcance máximo do golpe), mesmo sem segurar
    const lockMax = c.move && c.move.r && !c.move.basic ? c.move.r[1] + 1 : 0;
    const tg0 = tgtOf(c, 40), d0 = tg0 ? flatD(c.pos, tg0.pos) + 1 : 0;
    const base = Math.max(p.reach || 7, Math.min(d0, lockMax));
    const reach = (base + (p.reachHold != null ? p.reachHold : 4) * k + reachX) * over;
    const n = (p.n || 1) + Math.round((p.nHold || 0) * k);
    const first = tgtOf(c, reach + 3);
    const list = p.spread ? foes(c).filter((f) => flatD(f.pos, c.pos) < reach + 2).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos)).slice(0, p.spread) : null;
    if (k >= 0.3) FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'ESTICOU ' + Math.round(k * 100) + '%', 'rubber');
    for (let i = 0; i < n; i++) {
      G.W.later(i * (p.gap || 0.07), () => {
        if (c.state === 'dead' || c.state === 'hit' || c.state === 'down') return;
        const tgt = list && list.length ? list[i % list.length] : alive(first) ? first : tgtOf(c, reach + 3);
        const limb = p.limb || (p.alt ? (i % 2 ? 'L' : 'R') : 'R');
        let from = null, base = null, dir = null;
        if (p.under && tgt) { // braço que corre por baixo da terra e sai sob o alvo
          base = tgt.pos.clone().setY(0.05).addScaledVector(dirTo(tgt.pos, c.pos), 0.5);
          from = base.clone(); dir = G.v3(0, 1, 0);
        }
        const ang = p.fan ? (i - (n - 1) / 2) * p.fan : p.jit ? G.rand(-p.jit, p.jit) : 0;
        launchFist(c, {
          tgt, limb, reach, base, from, dir, ang, under: !!p.under, y: p.y, lift: p.lift,
          spd: (p.spd || 40) * (1 - 0.25 * k), scale: (p.giant || 1) * (p.scale || 1), hard: p.hard, twist: p.twist,
          home: serp ? 16 : p.home != null ? p.home : p.fan ? 5 : 9, wig: serp ? 0.9 : p.wig || 0, multi: p.multi || p.giant > 2, pierce: p.pierce, maxT: p.maxT,
          onHit: (f, fi) => {
            const q = Object.assign({}, p, extra, { dmg: (p.dmg || 20) * dmgK, kb: (p.kb != null ? p.kb : 5) * (1 + 0.5 * k), _held: k });
            if (p.under) q.ub = true;
            if (p.catch && (f.state === 'dodge' || f.inv > 0)) { f.inv = 0; q.stun = (q.stun || 0.4) + 0.5; q.ub = true; FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'PEGOU NA ESQUIVA', 'crit'); }
            const r = strike(c, f, q, fi.base);
            FX.flash(fi.pos, p.hard ? 0xb0a0ff : SNAP, 0.5 + 0.3 * (p.giant || 1), 0.1);
            if (p.giant > 1) { FX.ring(fi.pos.clone(), 0.3, 1.2 * p.giant, 0.3, { color: CREAM, alpha: 0.5, vertical: fi.dir }); FX.shake(0.15 * p.giant); }
            if (landed(r) && p.area) for (const g of foes(c)) if (g !== f && flatD(g.pos, f.pos) < p.area) strike(c, g, Object.assign({}, q, { dmg: q.dmg * 0.6 }), f.pos);
            if (landed(r) && p.pull) { const d = dirTo(f.pos, c.pos); f.vel.x = d.x * p.pull; f.vel.z = d.z * p.pull; } // puxa de volta junto com o braço
            if (p.recoil) { const d = dirTo(f.pos, c.pos); c.vel.x += d.x * p.recoil; c.vel.z += d.z * p.recoil; }
            if (p.after) p.after(c, f, r, fi);
            return r;
          },
        });
        snap(0.35 + 0.1 * (p.giant || 1));
        if (p.giant > 1) G.SFX.play('rbstretch', 0.6);
      }, c);
    }
  });

  // ======================================================================
  // CHICOTE: a perna varre um arco em volta do alvo e pega quem tenta circular ou flanquear
  // ======================================================================
  def('rbWhip', (c, p) => {
    const tgt = tgtOf(c, (p.reach || 8) + 2);
    const R = tgt ? Math.min(p.reach || 8, flatD(tgt.pos, c.pos)) : 4;
    const a0 = tgt ? Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z) : c.yaw;
    const arc = p.arc || 1.9, dur = 0.22, y = p.y != null ? p.y : 0.9;
    const g = new T.Group(); const tube = new T.Mesh(TUBE, skinM(c)), foot = new T.Mesh(BALL, skinM(c)); g.add(tube); g.add(foot);
    const hitSet = new Set();
    FX.temp(g, dur + 0.12, (e, kk) => {
      const u = Math.min(1, kk * (dur + 0.12) / dur);
      const ang = a0 - arc / 2 + arc * G.E.io(u);
      const base = limbPos(c, 'FR');
      const tip = G.v3(c.pos.x + Math.sin(ang) * R, c.pos.y + y, c.pos.z + Math.cos(ang) * R);
      const len = Math.max(0.01, base.distanceTo(tip)), r = 0.07 / Math.sqrt(1 + len / 5);
      tube.position.copy(base); tube.lookAt(tip); tube.scale.set(r, r, len);
      foot.position.copy(tip); foot.scale.setScalar(0.17);
      // acerta quem estiver na faixa da varrida (em volta do alvo)
      for (const f of foes(c)) {
        if (hitSet.has(f)) continue;
        const d = flatD(f.pos, c.pos); if (d > R + 1.3 || d < 0.6) continue;
        const fa = Math.atan2(f.pos.x - c.pos.x, f.pos.z - c.pos.z);
        if (Math.abs(G.angDiff(ang, fa)) < 0.3 && Math.abs(f.pos.y - c.pos.y) < 2.2) {
          hitSet.add(f);
          const flank = f !== tgt;
          strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 18) * (flank ? 1.25 : 1), kb: p.kb || 6, dir: dirTo(c.pos, f.pos) }), c.pos);
          if (flank) FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'FLANCO', 'rubber');
          boing(chest(f), 0.4);
        }
      }
    });
    FX.arc(c.pos, R, a0 - arc / 2, a0 + arc / 2, c.pos.y + y, { th: 0.05, life: 0.3, alpha: 0.45, color: CREAM, spin: 0 });
    snap(0.5); G.SFX.play('whoosh', 0.5);
  });

  // ======================================================================
  // ESTILINGUE / INVESTIDAS: to = target | away | side | orbit | edge | anchor | up
  // ======================================================================
  def('rbDash', (c, p) => {
    const k = holdK(c), tgt = tgtOf(c, 40);
    const tp = tgt ? tgt.pos.clone() : c.front(6, 0);
    const to = p.to || 'target';
    let spd = (p.spd || 26) * (1 + 0.6 * k);
    const anchor = c.pos.clone().setY(c.pos.y + 1.1);
    c.vel.set(0, c.vel.y, 0);
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    if (p.ten) addTen(c, p.ten);
    const hit = p.dmg ? { dmg: p.dmg * (1 + 0.6 * k), kb: (p.kb || 7) * (1 + 0.4 * k), up: p.up || 0, stun: p.stun || 0.45, heavy: p.heavy, el: EL, ub: p.ub } : null;
    // faixa do estilingue: liga o ponto de partida ao corpo enquanto ele voa
    const band = new T.Mesh(TUBE, M.wire), bandG = new T.Group(); bandG.add(band); band.scale.setScalar(0.0001);
    const trail = (f, dt, D) => {
      const h = f.pos.clone().setY(f.pos.y + 1.0), len = Math.max(0.01, anchor.distanceTo(h)), r = 0.04 * Math.max(0.2, 1 - len / 16);
      band.position.copy(anchor); band.lookAt(h); band.scale.set(r, r, len);
      if (Math.random() < (low() ? 0.2 : 0.5)) FX.streak(h, D.vel.clone().multiplyScalar(-1), 1.5, { color: CREAM, life: 0.2 });
    };
    FX.temp(bandG, 0.9, (e, kk) => { band.visible = c.dash && c.dash.rb; if (!band.visible) band.scale.set(0, 0, 0); });
    let dir, dist, D = null;
    if (to === 'orbit') { // circula o alvo e aparece nas costas dele (golpe pelas costas não é bloqueado)
      if (!tgt) return;
      const R = Math.max(1.6, Math.min(3, flatD(c.pos, tp)));
      let ang = Math.atan2(c.pos.x - tp.x, c.pos.z - tp.z); const sgn = p.sgn || (Math.random() < 0.5 ? 1 : -1), total = Math.PI * (p.turn || 1), w = 13;
      let done = 0;
      D = c.dash = { rb: true, t: total / w, vel: G.v3(), noGrav: true, trail: (f, dt) => { const s = Math.min(w * dt, total - done); done += s; ang += s * sgn; const cp = tgt.pos; f.pos.x = cp.x + Math.sin(ang) * R; f.pos.z = cp.z + Math.cos(ang) * R; f.yaw = Math.atan2(cp.x - f.pos.x, cp.z - f.pos.z); if (Math.random() < 0.5) FX.dust(f.pos, 1, { spread: 0.3 }); },
        end: (f) => { if (p.dmg && alive(tgt) && flatD(f.pos, tgt.pos) < 3.2) { const r = strike(f, tgt, Object.assign({}, p, { dmg: p.dmg, kb: p.kb || 6 }), f.pos); if (ok(r)) FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'PELAS COSTAS', 'rubber'); } } };
      snap(0.5); G.SFX.play('whoosh', 0.6);
      return;
    }
    if (to === 'edge') { // ricochete: vai até a borda (ou muro) e volta como bala no alvo
      dir = dirTo(tp, c.pos); if (!tgt) dir = c.fwdV.multiplyScalar(-1);
      const r = G.ARENA_R - 1.2;
      D = c.dash = { rb: true, t: 1.2, vel: dir.multiplyScalar(spd), noGrav: true, flip: false,
        trail: (f, dt, X) => { const DD = f.dash; trail(f, dt, DD);
          const nearWall = Math.hypot(f.pos.x, f.pos.z) > r || G.W.solids.some((s) => s.pos && flatD(s.pos, f.pos) < (s.hx || 1) + 0.7);
          if (!DD.flip && (nearWall || DD.t < 0.75)) {
            DD.flip = true; boing(f.pos.clone().setY(f.pos.y + 1), 0.8); FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'RICOCHETE', 'rubber');
            const goal = alive(tgt) ? tgt.pos : f.front(-6, 0); const d2 = dirTo(f.pos, goal), dd = flatD(f.pos, goal);
            const v = spd * 1.6; DD.vel = d2.multiplyScalar(v); DD.t = Math.min(0.75, dd / v + 0.08); f.yaw = Math.atan2(d2.x, d2.z);
            DD.hit = hit ? Object.assign({}, hit, { dmg: hit.dmg * 1.35, kb: hit.kb * 1.3 }) : null;
          } } };
      snap(0.6); return;
    }
    if (to === 'up') { c.vel.y = p.vy || 12; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); if (p.float) c.addBuff('float', p.float); boing(c.pos.clone().setY(0.2), 0.5); return; }
    if (to === 'target') { dir = tgt ? dirTo(c.pos, tp) : c.fwdV; dist = tgt ? Math.max(0.5, Math.min((p.dist || 12) + 6 * k, flatD(c.pos, tp) - 0.9)) : (p.dist || 8); }
    else if (to === 'away') { dir = tgt ? dirTo(tp, c.pos) : c.fwdV.multiplyScalar(-1); dist = (p.dist || 6) + 3 * k; }
    else if (to === 'side') { dir = c.rightV.multiplyScalar(p.sgn || (Math.random() < 0.5 ? 1 : -1)); dist = p.dist || 5; }
    else if (to === 'anchor') { // âncora: crava a mão no chão e se puxa rente, na diagonal para trás
      const back = tgt ? dirTo(tp, c.pos) : c.fwdV.multiplyScalar(-1); const side = G.v3(-back.z, 0, back.x).multiplyScalar(p.sgn || (Math.random() < 0.5 ? 1 : -1));
      dir = back.add(side).normalize(); dist = p.dist || 7;
      const pin = c.pos.clone().addScaledVector(dir, dist + 0.5).setY(0.05); FX.dust(pin, 6, { spread: 0.5 }); anchor.copy(pin);
    }
    let vel = dir.clone().multiplyScalar(spd);
    if (p.dive && tgt) { // mergulho do alto até o alvo
      const d3 = tgt.pos.clone().setY(tgt.pos.y + 0.6).sub(c.pos); const l = d3.length(); vel = d3.multiplyScalar(spd / Math.max(0.1, l)); dist = l - 0.6;
    }
    const goal = c.pos.clone().addScaledVector(dir, dist); inArena(goal);
    const t = Math.max(0.06, Math.min(dist, flatD(c.pos, goal) + (p.dive ? 3 : 0)) / spd);
    D = c.dash = { rb: true, t, vel, noGrav: !!(p.noGrav || p.dive || !c.grounded), r: 1.25, hit, trail: (f, dt) => trail(f, dt, f.dash || D),
      end: (f) => { if (p.endBoom) { for (const g of foes(f)) if (flatD(g.pos, f.pos) < p.endBoom) strike(f, g, Object.assign({}, p, { dmg: (p.dmg || 20) * 0.7, kb: 8, up: 5 }), f.pos); FX.ring(f.pos.clone().setY(0.1), 0.3, p.endBoom, 0.35, { color: CREAM }); FX.shake(0.3); } } };
    if (k >= 0.3) FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'TENSÃO ' + Math.round(k * 100) + '%', 'rubber');
    snap(0.6); G.SFX.play('whoosh', 0.6);
  });

  // ======================================================================
  // SALTO E QUEDA (machado de calcanhar, pisão gigante, impacto colossal): sobe mirando o alvo e cai com área
  // ======================================================================
  def('rbLeap', (c, p) => {
    const tgt = tgtOf(c, 30);
    const vy = p.vy || 12, tt = p.tt || (2 * vy) / 27; // tt = tempo até o ponto de queda (o rbDrop desce dali)
    const d = tgt ? Math.max(0, Math.min(p.max || 10, flatD(c.pos, tgt.pos) - 0.6)) : 2;
    const dir = tgt ? dirTo(c.pos, tgt.pos) : c.fwdV;
    c.vel.set(0, vy, 0); c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05);
    c.dash = { rb: true, t: tt, vel: G.v3(dir.x * d / tt, 0, dir.z * d / tt) }; // a horizontal vai no dash (no ar o golpe freia a velocidade normal)
    boing(c.pos.clone().setY(0.2), 0.5);
    if (p.slam) { const m = c.move; c.onLand = (f) => { if (f.state === 'move' && f.move === m) slamAt(f, f.pos.clone(), p); }; }
  });  // apressa a queda (o calcanhar desce como machado)
  def('rbDrop', (c, p) => { if (!c.grounded) { c.vel.y = -(p.v || 24); if (c.dash && c.dash.rb) c.dash = null; c.vel.x = 0; c.vel.z = 0; FX.streak(c.pos.clone().setY(c.pos.y + 1), G.v3(0, -1, 0), 2, { color: CREAM }); } });
  function slamAt(c, pt, p) {
    const R = p.r || 3;
    FX.ring(pt.clone().setY(0.1), 0.3, R + 0.5, 0.4, { color: CREAM, alpha: 0.7 }); FX.crack(pt, R * 0.9, 3); FX.dust(pt, low() ? 10 : 22, { spread: R }); FX.shake(Math.min(1, 0.3 + R * 0.1)); G.SFX.play(R > 4 ? 'boom' : 'heavy', 0.8);
    for (const f of foes(c)) {
      const d = flatD(f.pos, pt); if (d > R + 0.4 || f.pos.y > 3) continue;
      strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 30) * (d < R * 0.5 ? 1 : 0.75), kb: p.kb || 7, up: p.up != null ? p.up : 6, dir: dirTo(pt, f.pos) }), pt);
    }
  }
  def('rbSlam', (c, p) => slamAt(c, p.at === 'target' && tgtOf(c, 30) ? tgtOf(c, 30).pos.clone() : c.front(p.fwd || 1.5, 0), p));

  // ======================================================================
  // AGARRÃO ELÁSTICO: estica os braços, prende e (pendulo) gira e esmaga / (throw) arremessa / (pull) puxa para o combo
  // ======================================================================
  def('rbGrab', (c, p) => {
    const reach = p.reach || 6, tgt = tgtOf(c, reach + 1);
    launchFist(c, { tgt, limb: 'R', reach, spd: p.spd || 34, scale: 1.1, home: 10,
      onHit: (f) => {
        const after = G.W.time - (c._rbParryAt || -9) < 1.6; // logo depois de um parry: puxão mais forte
        const r = G.hit(f, { src: c, dmg: p.grab || 6, ub: true, minor: true, kb: 0, stun: 1.5, el: EL, pos: chest(f) });
        if (!ok(r) && r !== 'armor') return r;
        if (f.boss) { strike(c, f, { dmg: (p.dmg || 30) * 0.6, kb: 4 }, c.pos); return r; }
        FX.text(f.pos.clone().setY(f.pos.y + 2.4), after ? 'PUXÃO PERFEITO' : 'PEGOU!', 'rubber');
        swing(c, f, Object.assign({}, p, after ? { dmg: (p.dmg || 20) * 1.4, stunAfter: (p.stunAfter || 0.8) + 0.4 } : {}));
        return 'hit';
      } });
    snap(0.5);
  });
  function swing(c, f, p) {
    const mode = p.mode || 'pendulum', dur = mode === 'pendulum' ? p.swing || 0.75 : mode === 'pull' ? 0.22 : 0.3;
    f.endMove && f.endMove(true); f.state = 'hit'; f.stun = dur + 0.3; f.vel.set(0, 0, 0);
    const start = f.pos.clone(), a0 = Math.atan2(f.pos.x - c.pos.x, f.pos.z - c.pos.z), R0 = flatD(f.pos, c.pos);
    const band = new T.Mesh(TUBE, skinM(c)); let t = 0;
    G.W.add({ owner: c, mesh: band, update(dt) {
      t += dt; const u = Math.min(1, t / dur);
      if (!alive(f) || c.state === 'dead' || c.state === 'hit' || c.state === 'down') { f.stun = Math.min(f.stun, 0.2); return false; }
      f.stun = Math.max(f.stun, 0.3); f.vel.set(0, 0, 0);
      if (mode === 'pendulum') { // gira por cima da cabeça e bate no chão na frente
        const ang = a0 + G.E.io(u) * Math.PI * 2 * (p.turns || 1), R = G.lerp(R0, 2.2, u);
        f.pos.set(c.pos.x + Math.sin(ang) * R, Math.sin(Math.PI * u) * 3.2 + (1 - u) * start.y, c.pos.z + Math.cos(ang) * R);
        c.yaw = ang;
      } else if (mode === 'throw') { f.pos.lerpVectors(start, c.front(1.1, 1.3), G.E.io(u)); }
      else { const goal = c.front(1.3, 0); goal.y = start.y; f.pos.lerpVectors(start, goal, G.E.io(u)); }
      const h = limbPos(c, 'R'), cp = chest(f), len = Math.max(0.01, h.distanceTo(cp));
      band.position.copy(h); band.lookAt(cp); band.scale.set(0.07, 0.07, len);
      if (u >= 1) {
        if (mode === 'pendulum') { f.pos.y = 0.4; strike(c, f, { dmg: p.dmg || 34, heavy: true, kb: p.kb || 5, up: 6, ub: true, dir: c.fwdV }, c.pos); slamFx(f.pos); }
        else if (mode === 'throw') { const d = c.fwdV; strike(c, f, { dmg: p.dmg || 24, heavy: true, kb: p.kb || 11, up: 7, ub: true, dir: d }, c.pos); }
        else { f.state = 'hit'; f.stun = p.stunAfter || 0.8; FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'NA MÃO', 'rubber'); if (p.dmg) strike(c, f, { dmg: p.dmg, kb: 0.5, stun: p.stunAfter || 0.8, ub: true }, c.pos); }
        boing(cp, 0.6);
        return false;
      }
      return true;
    } });
  }
  const slamFx = (pt) => { FX.ring(pt.clone().setY(0.1), 0.3, 2.6, 0.35, { color: CREAM }); FX.crack(pt, 2, 3); FX.dust(pt, 14, { spread: 1.6 }); FX.shake(0.6); G.SFX.play('heavy', 0.8); };

  // ======================================================================
  // MEMBRANAS: parede atrás do alvo (rebate de volta), cama elástica no chão e jaula em volta do alvo
  // ======================================================================
  class Membrane {
    constructor(c, o) {
      this.owner = c; this.o = o; this.mode = o.mode || 'wall'; this.dur = o.dur || 5; this.charges = o.n || 3; this.cool = new Map(); this.wob = 0;
      this.pos = o.pos.clone(); this.pos.y = 0; this.n = (o.n3 || G.v3(0, 0, 1)).clone().setY(0).normalize(); // normal aponta para o dono
      const g = new T.Group();
      if (this.mode === 'wall') {
        this.w = o.w || 3.4; this.h = o.h || 2.6;
        const m = new T.Mesh(PLANE, M.mem); m.scale.set(this.w, this.h, 1); m.position.y = this.h / 2; g.add(m); this.sheet = m;
        for (const s of [-1, 1]) { const post = new T.Mesh(RINGC, M.memEdge); post.scale.set(0.05, this.h, 0.05); post.position.x = s * this.w / 2; g.add(post); }
        g.position.copy(this.pos); g.lookAt(this.pos.clone().add(this.n));
      } else if (this.mode === 'floor') {
        this.r = o.r || 2; const m = new T.Mesh(new T.CircleGeometry(1, 24), M.mem); m.rotation.x = -Math.PI / 2; m.scale.setScalar(this.r); m.position.y = 0.06; g.add(m); this.sheet = m;
        g.position.copy(this.pos);
      } else { // jaula
        this.r = o.r || 3.2; const m = new T.Mesh(RINGC, M.mem); m.scale.set(this.r, 2.4, this.r); g.add(m); this.sheet = m;
        const top = new T.Mesh(RINGC, M.memEdge); top.scale.set(this.r, 0.05, this.r); top.position.y = 2.4; g.add(top);
        g.position.copy(this.pos);
      }
      this.mesh = g;
      G.SFX.play('rbstretch', 0.6); FX.ring(this.pos.clone().setY(0.1), 0.3, this.mode === 'wall' ? 1.8 : this.r, 0.3, { color: CREAM, alpha: 0.5 });
    }
    bounce(f, dir, dmg, up, kb) {
      const c = this.owner;
      this.cool.set(f, G.W.time + 0.45); this.wob = 1;
      const r = G.hit(f, { src: c, dmg, kb, up, stun: 0.6, dir, el: EL, ub: true, pos: chest(f) });
      boing(chest(f), 0.8);
      if (r) { FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'REBOTE', 'rubber'); addTen(c, 6); }
      return r;
    }
    update(dt, w) {
      this.t += dt; this.dur -= dt;
      const c = this.owner;
      if (this.dur <= 0 || this.charges <= 0 || c.state === 'dead') { this.mesh.scale.multiplyScalar(0.7); return this.mesh.scale.x > 0.1; }
      this.wob = Math.max(0, this.wob - dt * 3);
      const wob = 1 + Math.sin(this.t * 40) * 0.12 * this.wob;
      if (this.sheet) { if (this.mode === 'wall') this.sheet.scale.set(this.w * wob, this.h / wob, 1); else if (this.mode === 'floor') this.sheet.scale.setScalar(this.r * wob); else this.sheet.scale.set(this.r * wob, 2.4, this.r * wob); }
      const now = G.W.time;
      for (const f of foes(c)) {
        if ((this.cool.get(f) || 0) > now) continue;
        if (this.mode === 'wall') {
          tv.copy(f.pos).sub(this.pos); tv.y = 0;
          const d = tv.dot(this.n), lat = Math.abs(tv.x * this.n.z - tv.z * this.n.x);
          if (lat > this.w / 2 + 0.3 || f.pos.y > this.h || Math.abs(d) > 0.75) continue;
          const vn = f.vel.x * this.n.x + f.vel.z * this.n.z; // < 0 = indo contra a parede (para longe do dono)
          if (f.state === 'hit' || f.state === 'down' || vn < -8) {
            // rebate de volta para o dono: no meio de um combo o alvo volta de pé (re-stand)
            if (this.bounce(f, this.n.clone(), this.o.dmg || 8, 3.5, Math.min(12, 6 + Math.abs(vn) * 0.5)) !== false) this.charges--;
          } else if (vn < -0.5 && d < 0) { f.pos.addScaledVector(this.n, -d + 0.05); f.vel.x -= this.n.x * vn; f.vel.z -= this.n.z * vn; } // andando: a parede segura
        } else if (this.mode === 'floor') {
          if (flatD(f.pos, this.pos) > this.r || f.pos.y > 0.6 || f.vel.y > -2.5) continue;
          if (this.bounce(f, dirTo(this.pos, f.pos), this.o.dmg || 6, 9, 1.5) !== false) this.charges--; // quica para cima de novo (juggle)
        } else {
          const d = flatD(f.pos, this.pos);
          if (d < this.r - 0.55 || d > this.r + 1.5) continue;
          if (this.bounce(f, dirTo(f.pos, this.pos), this.o.dmg || 7, 3, 9) !== false) { this.charges--; } // volta para o centro
        }
      }
      // o próprio dono quica na cama elástica (mobilidade)
      if (this.mode === 'floor' && c.state !== 'dead' && !c.grounded && c.vel.y < -3 && c.pos.y < 0.5 && flatD(c.pos, this.pos) < this.r && (this.cool.get(c) || 0) < now) {
        this.cool.set(c, now + 0.5); c.vel.y = 15; c.jumps = 0; this.wob = 1; boing(c.pos.clone().setY(0.3), 0.7); addTen(c, 8);
      }
      // projéteis dos inimigos batem na parede e voltam
      if (this.mode !== 'floor') for (const e of w.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === c || e._rbRef === this) continue;
        let hitIt = false;
        if (this.mode === 'wall') { tv.copy(e.pos).sub(this.pos); const d = tv.x * this.n.x + tv.z * this.n.z, lat = Math.abs(tv.x * this.n.z - tv.z * this.n.x); hitIt = Math.abs(d) < 0.6 && lat < this.w / 2 && e.pos.y < this.h; }
        else { const d = flatD(e.pos, this.pos); hitIt = Math.abs(d - this.r) < 0.5 && e.pos.y < 2.4; }
        if (hitIt) { e._rbRef = this; e.owner = c; e.vel.multiplyScalar(-1.1); if (e.hitSet) e.hitSet.clear(); this.wob = 1; boing(e.pos, 0.5); }
      }
      return true;
    }
  }
  def('rbMembrane', (c, p) => {
    const tgt = tgtOf(c, 30), mode = p.mode || 'wall';
    let pos, n3;
    if (mode === 'wall') {
      if (p.at === 'front') { pos = c.front(p.dist || 1.6, 0); n3 = c.fwdV.multiplyScalar(-1); }
      else if (tgt) { const d = dirTo(c.pos, tgt.pos); pos = tgt.pos.clone().addScaledVector(d, p.dist || 2.2); n3 = d.clone().multiplyScalar(-1); } // atrás do alvo, virada para você
      else { pos = c.front(5, 0); n3 = c.fwdV.multiplyScalar(-1); }
    } else if (mode === 'floor') { pos = p.at === 'self' || !tgt ? c.pos.clone() : tgt.pos.clone(); }
    else { pos = tgt ? tgt.pos.clone() : c.front(4, 0); }
    inArena(pos, 1);
    G.W.add(new Membrane(c, Object.assign({}, p, { pos, n3 })));
  });

  // ======================================================================
  // FIO TENSIONADO: faixa esticada no chão entre você e o alvo; quem passa por ela é estilingado para o alto e puxado
  // ======================================================================
  def('rbWire', (c, p) => {
    const tgt = tgtOf(c, 30); if (!tgt) return;
    const a = c.pos.clone().setY(0.35), b = tgt.pos.clone().setY(0.35); inArena(b, 0.5);
    const mesh = new T.Mesh(TUBE, M.wire); const len = a.distanceTo(b); mesh.position.copy(a); mesh.lookAt(b); mesh.scale.set(0.035, 0.035, len);
    const g = new T.Group(); g.add(mesh);
    for (const q of [a, b]) { const post = new T.Mesh(BALL, M.memEdge); post.position.copy(q); post.scale.setScalar(0.12); g.add(post); }
    let dur = p.dur || 7, armed = 0.35;
    const seg = (pt) => { const ab = tv.copy(b).sub(a); ab.y = 0; const l2 = ab.lengthSq(); let u = ((pt.x - a.x) * ab.x + (pt.z - a.z) * ab.z) / l2; u = G.clamp(u, 0, 1); return Math.hypot(pt.x - (a.x + ab.x * u), pt.z - (a.z + ab.z * u)); };
    G.W.add({ owner: c, mesh: g, update(dt) {
      dur -= dt; armed -= dt; if (dur <= 0 || c.state === 'dead') return false;
      mesh.scale.x = mesh.scale.y = 0.035 + Math.sin(this.t * 30) * 0.004;
      if (armed > 0) return true;
      for (const f of foes(c)) {
        if (f.pos.y > 1 || seg(f.pos) > 0.5 || Math.hypot(f.vel.x, f.vel.z) < 1.5) continue;
        const d = dirTo(f.pos, c.pos);
        const r = G.hit(f, { src: c, dmg: p.dmg || 16, kb: p.kb || 7, up: p.up || 9, dir: d, el: EL, ub: true, stun: 0.7, pos: chest(f) });
        boing(chest(f), 0.9); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'ESTILINGADO', 'rubber'); addTen(c, 15);
        if (r) return false;
      }
      return true;
    } });
    G.SFX.play('rbstretch', 0.6);
  });

  // ======================================================================
  // FINTA: mostra o golpe esticando e não solta. Quem bloqueou, deu parry ou esquivou cedo fica exposto.
  // ======================================================================
  def('rbFeint', (c, p) => {
    const tgt = tgtOf(c, p.reach || 12);
    // um punho que sai e volta sem acertar (só a ameaça)
    launchFist(c, { tgt, limb: 'R', reach: p.show || 2.4, spd: 30, home: 4, onHit: () => 'miss' });
    if (!tgt) return;
    const fooled = tgt.state === 'block' || tgt.state === 'dodge' || (tgt.state === 'move' && tgt.move && tgt.move.type === 'def');
    if (fooled) {
      if (tgt.state === 'block') tgt.blockT = 1; // perdeu a janela de parry
      if (!tgt.boss) tgt.stagger(p.stagger || 0.5);
      tgt.chi = Math.max(0, tgt.chi - (p.drain || 15));
      FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'CAIU NA FINTA', 'crit'); addTen(c, p.ten || 30);
      c.gcd = Math.min(c.gcd, 0.08); // emenda o próximo golpe na hora
    } else addTen(c, (p.ten || 30) * 0.4);
  });

  // ======================================================================
  // CORPO A CORPO elástico curto (combo básico)
  // ======================================================================
  def('rbJab', (c, p) => {
    const tgt = tgtOf(c, (p.reach || 3) + 3);
    const lr = tgt ? Math.min((p.reach || 3) + 2.5, Math.max(p.reach || 3, flatD(c.pos, tgt.pos) + 0.4)) : p.reach || 3; // o combo básico estica até o alvo travado
    launchFist(c, { tgt, limb: p.limb || 'R', reach: lr, spd: 46, home: 10, y: p.y,
      onHit: (f, fi) => { const r = strike(c, f, Object.assign({ kb: 2, stun: 0.32 }, p), fi.base); if (landed(r)) addTen(c, 2); return r; } });
    G.SFX.play('whoosh', 0.35);
  });

  // ======================================================================
  // GIRO AÉREO: pernas abertas girando em volta, várias batidas (pune antiaéreo e quem chega perto)
  // ======================================================================
  def('rbSpin', (c, p) => {
    const n = p.n || 4, gap = p.gap || 0.12, R = p.r || 3;
    for (let i = 0; i < n; i++) G.W.later(i * gap, () => {
      if (c.state !== 'move') return;
      FX.arc(c.pos, R * 0.8, 0, Math.PI * 2, c.pos.y + 0.9, { th: 0.05, life: 0.2, alpha: 0.4, color: CREAM, spin: 14 });
      G.SFX.play('whoosh', 0.35);
      for (const f of foes(c)) {
        if (flatD(f.pos, c.pos) > R || Math.abs(f.pos.y - c.pos.y) > 2) continue;
        const air = f.pos.y > 0.5 && !f.grounded;
        strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 8) * (air ? 1.5 : 1), kb: i === n - 1 ? p.kbLast || 8 : 1.5, up: i === n - 1 ? p.up || 4 : 1, stun: 0.35, dir: dirTo(c.pos, f.pos) }), c.pos);
        if (air && i === 0) FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'ANTIAÉREO', 'rubber');
      }
    }, c);
  });

  // ======================================================================
  // ESTADOS (defesas e transformações)
  // ======================================================================
  def('rbBuff', (c, p) => {
    const k = p.kind, t = p.t || 4, hp = c.pos.clone().setY(c.pos.y + 2.4);
    if (k === 'bungee') { c.addBuff('rbBungee', t); FX.text(hp, 'APARAR ELÁSTICO', 'rubber'); membraneFx(c, t, 'front'); }
    else if (k === 'absorb') { c.addBuff('rbAbsorb', t, { val: p.val || 0.4 }); FX.text(hp, 'ABSORVENDO', 'rubber'); auraFx(c, t); }
    else if (k === 'counter') { c.addBuff('rbCounter', t, { dmg: p.dmg || 26 }); FX.text(hp, 'REVIDE PRONTO', 'rubber'); auraFx(c, t); }
    else if (k === 'shield') { c.addBuff('shieldHp', t, { hp: p.hp || 90 }); c.addBuff('reflect', t); FX.text(hp, 'MEMBRANA', 'rubber'); membraneFx(c, t, 'front', () => { const b = c.buffs.shieldHp; return !!b && b.hp > 0; }); }
    else if (k === 'spring') { c.addBuff('rbSpring', t, { n: p.n || 2 }); FX.text(hp, 'GUARDA DE MOLA', 'rubber'); auraFx(c, t); }
    else if (k === 'flow') { c.addBuff('rbFlow', t); c.gcd = 0; FX.text(hp, 'CANCELAMENTO ELÁSTICO', 'rubber'); auraFx(c, t); }
    else if (k === 'balloon') {
      c.addBuff('rbBalloon', t, { tick: (f) => { const s = 1 + 0.35 * Math.min(1, (t - f.buffs.rbBalloon.t) * 8) * Math.min(1, f.buffs.rbBalloon.t * 6); f.rig.root.scale.set(s, 1 + (s - 1) * 0.4, s); }, end: (f) => f.rig.root.scale.setScalar(1) });
      c.addBuff('reflect', t);
      if (!c.grounded) { c.vel.y = Math.max(c.vel.y, 7); c.addBuff('float', t); }
      FX.text(hp, 'BALÃO', 'rubber'); boing(c.pos.clone().setY(1), 0.7);
    }
    else if (k === 'serpent') { c.addBuff('rbSerpent', t, { tick: (f, dt) => { if (Math.random() < (low() ? 0.1 : 0.3)) FX.glow(limbPos(f, Math.random() < 0.5 ? 'R' : 'L'), 1, { color: PINK, speed: 1, size: 0.14 }); } }); FX.text(hp, 'FORMA SERPENTE', 'crit'); }
    else if (k === 'over') {
      c.addBuff('rbOver', t, { tick: (f, dt) => { if (Math.random() < (low() ? 0.15 : 0.4)) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.2, 2)), 1, { color: PINK, speed: 2, size: 0.16 }); } });
      c.addBuff('rbFlow', t); c.addBuff('speed', t, { mult: 1.2 });
      addTen(c, p.ten || 40); FX.text(hp, 'SOBRETENSÃO', 'crit'); FX.flash(c.pos.clone().setY(1.2), PINK, 3, 0.3); FX.shake(0.4);
    }
    else if (k === 'answer') { c.addBuff('rbAnswer', t); FX.text(hp, 'RESPOSTA PRONTA', 'rubber'); membraneFx(c, t, 'front', () => !!c.buffs.rbAnswer); }
    else if (k === 'bounceback') { c.addBuff('rbBounceBack', t); FX.text(hp, 'QUIQUE PRONTO', 'rubber'); auraFx(c, t); }
    else if (k === 'float') { c.vel.y = Math.max(c.vel.y, p.vy || 4); c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); c.addBuff('float', t); boing(c.pos.clone().setY(c.pos.y + 0.2), 0.5); }
    if (p.ten && k !== 'over') addTen(c, p.ten);
    G.SFX.play('rbstretch', 0.5);
  });
  def('rbDig', (c) => { const p = c.front(0.8, 0); FX.dust(p, 8, { spread: 0.6 }); FX.crack(p, 0.8, 2); G.SFX.play('heavy', 0.3); });
  def('rbTension', (c, p) => { addTen(c, p.n || 25); FX.glow(c.pos.clone().setY(1.2), low() ? 6 : 14, { color: PINK, speed: 3 }); });
  // gaiola elástica no ALVO: os golpes dele contra quem está fora voltam para ele
  def('rbCage', (c, p) => {
    const tgt = tgtOf(c, 30); if (!tgt) return;
    A.rbMembrane(c, Object.assign({ mode: 'cage', dur: p.dur || 5, n: p.n || 5, r: p.r || 3.2 }, p));
    for (const f of foes(c)) if (flatD(f.pos, tgt.pos) < (p.r || 3.2)) f.addBuff('rbCaged', p.dur || 5, { src: c, at: tgt.pos.clone(), r: p.r || 3.2 });
  });

  function auraFx(c, t) {
    const g = new T.Mesh(RINGC, M.memEdge), gg = new T.Group(); gg.add(g);
    FX.temp(gg, t, (e, kk) => { g.position.copy(c.pos); const s = 0.75 + Math.sin(kk * t * 9) * 0.05; g.scale.set(s, 0.04, s); g.position.y = c.pos.y + 1.0 + Math.sin(kk * t * 5) * 0.5; g.visible = c.state !== 'dead'; });
  }
  function membraneFx(c, t, where, live) {
    const m = new T.Mesh(PLANE, M.mem), mg = new T.Group(); mg.add(m);
    FX.temp(mg, t, (e, kk) => { m.visible = c.state !== 'dead' && (!live || live()); const p = c.front(0.8, 1.1); m.position.copy(p); m.lookAt(p.clone().add(c.fwdV)); const s = 1 + Math.sin(kk * t * 20) * 0.05; m.scale.set(1.6 * s, 2 / s, 1); });
  }

  // ======================================================================
  // DEFESAS no G.hit (aparar elástico, revide, balão, absorver, jaula e guarda de mola)
  // ======================================================================
  const hPrev = G.hit;
  G.hit = (tgt, o) => {
    if (!tgt || !o || tgt.state === 'dead') return hPrev(tgt, o);
    const src = o.src, B = tgt.buffs;
    const near = src && src !== tgt && src.pos && flatD(src.pos, tgt.pos) < 4.5;
    if (B && src && src !== tgt && !(tgt.inv > 0) && !tgt.hidden) {
      // aparar elástico: golpe físico batendo na membrana volta com tudo
      if (B.rbBungee && !o.minor && near) {
        delete B.rbBungee;
        const d = dirTo(tgt.pos, src.pos);
        src.vel.x = d.x * 12; src.vel.z = d.z * 12;
        if (!src.boss) src.stagger(0.8);
        tgt._rbParryAt = G.W.time; addTen(tgt, 25);
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'BOING! APARADO', 'parry'); boing(tgt.front(0.8, 1.1), 1); FX.slowmo(0.3, 0.3);
        return 'parry';
      }
      // revide de estilingue: golpe leve/médio é aguentado e devolvido na hora
      if (B.rbCounter && !o.minor && !o.heavy && (o.dmg || 0) <= 50 && flatD(src.pos, tgt.pos) < 9) {
        const b = B.rbCounter; delete B.rbCounter;
        tgt._rbParryAt = G.W.time; addTen(tgt, 15);
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'REVIDE!', 'parry'); G.SFX.play('parry', 0.7);
        tgt.endMove && tgt.endMove(true); tgt.state = 'free';
        tgt.yaw = Math.atan2(src.pos.x - tgt.pos.x, src.pos.z - tgt.pos.z);
        launchFist(tgt, { tgt: src, limb: 'R', reach: 10, spd: 48, home: 12, onHit: (f, fi) => strike(tgt, f, { dmg: b.dmg || 26, kb: 9, up: 3, stun: 0.6 }, fi.base) });
        return 'parry';
      }
      // balão: golpe físico quica no corpo inflado
      if (B.rbBalloon && !o.heavy && near) {
        const d = dirTo(tgt.pos, src.pos); src.vel.x += d.x * 9; src.vel.z += d.z * 9;
        boing(tgt.pos.clone().setY(tgt.pos.y + 1.1), 0.7);
        o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.3, kb: 0, up: 0, stun: 0.05, minor: true });
      }
      if (B.rbAbsorb) o = Object.assign({}, o, { dmg: (o.dmg || 0) * (1 - B.rbAbsorb.val), kb: (o.kb || 0) * 0.5 });
      // jaula: quem está preso bate em quem está fora e o golpe volta para dentro
      if (src.buffs && src.buffs.rbCaged && !B.rbCaged && src.buffs.rbCaged.src === tgt) {
        const back = (o.dmg || 0) * 0.5;
        o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.5 });
        if (back >= 1) G.W.later(0.01, () => { if (alive(src)) { hPrev(src, { src: tgt, dmg: back, kb: 3, stun: 0.3, el: EL, minor: true, dir: dirTo(tgt.pos, src.pos) }); FX.text(src.pos.clone().setY(src.pos.y + 2.4), 'VOLTOU', 'rubber'); } }, tgt);
      }
    }
    const r = hPrev(tgt, o);
    if (tgt.el === EL && B) {
      if (r === 'parry') { tgt._rbParryAt = G.W.time; addTen(tgt, 20); }
      if (B.rbAbsorb && (r === 'hit' || r === 'block' || r === 'armor')) addTen(tgt, Math.max(4, (o.dmg || 0) * 0.9));
      if (r === 'block' && B.rbSpring && near && src.state !== 'dead') { // guarda de mola: devolve o empurrão e retoma a iniciativa
        const d = dirTo(tgt.pos, src.pos); src.vel.x = d.x * 13; src.vel.z = d.z * 13; if (!src.boss) src.stagger(0.4);
        tgt.gcd = 0; tgt.blockT = 0; addTen(tgt, 15); boing(tgt.front(0.8, 1.1), 0.8); FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'MOLA!', 'rubber');
        if (--B.rbSpring.n <= 0) delete B.rbSpring;
      }
    }
    return r;
  };


  // ======================================================================
  // ESQUIVA ELÁSTICA (controle de distância em volta do alvo travado)
  //  - para o lado: orbita o alvo mantendo a distância (circula sem se afastar)
  //  - para frente: encosta e para a 1,6 m (não passa do ponto)
  //  - para trás: estica o corpo e o PRÓXIMO soco esticado em 0,9 s sai como estilingue (+25% de dano e +2 m)
  // ======================================================================
  const FP = G.Fighter.prototype, dodge0 = FP.doDodge, upd0 = FP.update;
  FP.doDodge = function (mx, mz, v) {
    dodge0.call(this, mx, mz, v);
    if (this.el !== EL || this.state !== 'dodge') return;
    const tgt = tgtOf(this, 14); this._rbDg = null; if (!tgt) return;
    const to = dirTo(this.pos, tgt.pos), d = Math.hypot(this.vel.x, this.vel.z) || 1;
    const dx = this.vel.x / d, dz = this.vel.z / d, dot = dx * to.x + dz * to.z, sp = d;
    if (dot > 0.6) this._rbDg = { k: 'in', tgt };
    else if (dot < -0.6) { this._rbDg = null; this.addBuff('rbRecoil', 0.9 + 0.36); addTen(this, 6); snap(0.4); }
    else { const side = dx * to.z - dz * to.x > 0 ? 1 : -1; this._rbDg = { k: 'orbit', tgt, sgn: side, R: Math.max(2, flatD(this.pos, tgt.pos)), sp }; boing(this.pos.clone().setY(1), 0.3); }
  };
  FP.update = function (dt) {
    const g = this._rbDg;
    if (g) {
      if (this.state !== 'dodge' || !alive(g.tgt)) this._rbDg = null;
      else if (g.k === 'in') { if (flatD(this.pos, g.tgt.pos) < 1.6) { this.vel.x = 0; this.vel.z = 0; this._rbDg = null; } }
      else {
        const rx = this.pos.x - g.tgt.pos.x, rz = this.pos.z - g.tgt.pos.z, r = Math.hypot(rx, rz) || 1;
        const tx = (-rz / r) * g.sgn, tz = (rx / r) * g.sgn, corr = (g.R - r) * 6; // tangente + correção do raio
        this.vel.x = tx * g.sp + (rx / r) * corr; this.vel.z = tz * g.sp + (rz / r) * corr;
        this.yaw = Math.atan2(-rx, -rz);
      }
    }
    return upd0.call(this, dt);
  };

  // ======================================================================
  // PARA O COMBATE REAL
  // ======================================================================
  // CORPO DE BORRACHA (passivo): empurrões e arremessos levam 30% menos distância, e cada golpe recebido guarda tensão.
  // MOLA DE ESCAPE (passivo): apanhando, aperte BLOQUEAR com 50% de tensão para se soltar do combo (gasta 50).
  // RESPOSTA ELÁSTICA: golpes de longe (> 5 m) são amortecidos e respondidos com um punho esticado.
  const hPrev2 = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && o && tgt.el === EL && tgt.state !== 'dead' && o.src && o.src !== tgt) {
      const far = o.src.pos && flatD(o.src.pos, tgt.pos) > 5;
      if (tgt.buffs.rbAnswer && far && !(tgt.inv > 0)) {
        const src = o.src; delete tgt.buffs.rbAnswer;
        o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.3, kb: 0, up: 0, stun: 0.05, minor: true });
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'RESPOSTA ELÁSTICA', 'parry'); boing(tgt.front(0.8, 1.1), 0.8); addTen(tgt, 15);
        G.W.later(0.05, () => { if (tgt.state === 'hit') { tgt.state = 'free'; tgt.stun = 0; } if (alive(src) && tgt.state !== 'dead') launchFist(tgt, { tgt: src, limb: 'R', reach: flatD(src.pos, tgt.pos) + 3, spd: 55, home: 14, maxT: 1.6, onHit: (f, fi) => strike(tgt, f, { dmg: 24, kb: 8, up: 3, stun: 0.7, ub: true }, fi.base) }); }, tgt);
      }
      o = Object.assign({}, o, { kb: (o.kb || 0) * 0.7, up: (o.up || 0) * 0.85 }); // corpo de borracha: amortece o empurrão
    }
    const r = hPrev2(tgt, o);
    if (tgt && tgt.el === EL && (r === 'hit' || r === 'armor')) {
      addTen(tgt, Math.min(12, (o.dmg || 0) * 0.35));
      // quique: o golpe recebido vira impulso. Volta de pé na hora, salta para trás e arma o estilingue
      if (tgt.buffs.rbBounceBack && o.src && o.src !== tgt && tgt.state !== 'dead') {
        delete tgt.buffs.rbBounceBack; const src = o.src;
        G.W.later(0.1, () => { if (tgt.state !== 'hit' && tgt.state !== 'down') return; tgt.state = 'free'; tgt.stun = 0; tgt.landed = true; tgt.inv = 0.3; const d = dirTo(src.pos, tgt.pos); tgt.vel.set(d.x * 15, Math.max(tgt.vel.y, 4), d.z * 15); tgt.addBuff('rbRecoil', 1.2); FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'QUICOU!', 'parry'); boing(tgt.pos.clone().setY(1), 0.9); }, tgt);
      }
    }
    return r;
  };
  const upd1 = FP.update;
  FP.update = function (dt) {
    if (this.el === EL && this.inp) {
      const b = !!this.inp.block, edge = b && !this._rbBlk; this._rbBlk = b;
      const ai = !(this.isP || this.pad || this.remote);
      const stuck = (this.state === 'hit' && this.stun > 0.15) || (this.state === 'down' && !this.landed);
      const want = ai ? stuck && tenOf(this) >= 50 && Math.random() < dt * 1.2 * (G.AI ? 0.5 + G.AI.diff * 0.4 : 1) : edge && stuck;
      if (want && tenOf(this) >= 50) rbEscape(this);
    }
    return upd1.call(this, dt);
  };
  function rbEscape(c) {
    c.buffs.rbTen.n -= 50;
    c.state = 'free'; c.stun = 0; c.inv = 0.45; c.landed = true;
    if (!c.grounded) { c.vel.y = Math.max(c.vel.y, 6); } c.vel.x *= 0.2; c.vel.z *= 0.2;
    c.anim.play(G.CLIPS.dodgeB || c.anim.clip, { fade: 0.04 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'MOLA DE ESCAPE', 'parry'); boing(c.pos.clone().setY(1), 1); FX.ring(c.pos.clone().setY(0.1), 0.3, 3, 0.3, { color: CREAM });
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < 3.2) { const d = dirTo(c.pos, f.pos); G.hit(f, { src: c, dmg: 6, kb: 10, up: 3, dir: d, el: EL, ub: true, stun: 0.5, minor: true }); }
    if (G.Net) G.Net.act(c, 'dodge', { x: 0, z: 0, v: 0 });
  }
  G.rbEscape = rbEscape;

  // ZÍPER DE ÂNCORA: o punho agarra o alvo e o corpo se puxa até as costas dele, com um golpe que não dá para bloquear.
  def('rbZip', (c, p) => {
    const tgt = tgtOf(c, (p.reach || 12) + 1);
    launchFist(c, { tgt, limb: 'R', reach: p.reach || 12, spd: 52, home: 16, onHit: (f) => {
      if (c.state === 'hit' || c.state === 'dead') return 'miss';
      const back = f.pos.clone().addScaledVector(dirTo(c.pos, f.pos), 1.3); inArena(back, 0.8);
      const dd = flatD(c.pos, back), v = 34, t = Math.max(0.08, dd / v);
      const dir = dirTo(c.pos, back);
      c.dash = { rb: true, t, vel: dir.multiplyScalar(v), noGrav: true, trail: (g) => { if (Math.random() < 0.5) FX.streak(g.pos.clone().setY(g.pos.y + 1), c.dash ? c.dash.vel.clone().multiplyScalar(-1) : G.v3(), 1.5, { color: CREAM, life: 0.2 }); },
        end: (g) => { g.yaw = Math.atan2(f.pos.x - g.pos.x, f.pos.z - g.pos.z); if (alive(f)) { const r = strike(g, f, Object.assign({ ub: true }, p, { dir: dirTo(g.pos, f.pos) }), g.pos); if (landed(r)) FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'PELAS COSTAS', 'rubber'); } } };
      snap(0.6); return 'hit';
    } });
  });
  // golpes da sinfonia final: puxa, rebate na membrana, rajada e o estalo final
  def('rbSymphony', (c, p) => {
    const tgt = tgtOf(c, 16); if (!tgt) return;
    FX.text(c.pos.clone().setY(c.pos.y + 2.7), 'SINFONIA ELÁSTICA', 'crit');
    A.rbMembrane(c, { mode: 'wall', dist: 2.4, dur: 3, n: 3, dmg: 10 });
    A.rbMembrane(c, { mode: 'floor', at: 'target', r: 2.4, dur: 3, n: 3, dmg: 8 });
    G.W.later(0.15, () => A.rbPunch(c, { n: 8, gap: 0.05, alt: true, reach: 14, dmg: 7, kb: 6, stun: 0.35, ten: 2 }), c);
    G.W.later(0.75, () => A.rbPunch(c, { reach: 16, dmg: 46, kb: 15, up: 6, heavy: true, giant: 2.6, wall: true, dmgHold: 0 }), c);
  });
})();
