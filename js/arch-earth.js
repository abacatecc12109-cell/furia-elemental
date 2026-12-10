// Arquétipos de TERRA
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3();

  const dustTrail = (pr, dt) => { if (Math.random() < 0.45) FX.dust(pr.pos, 1, { spread: 0.3, size: 0.35 + pr.r * 0.6, up: 0.2, alpha: 0.35 }); };
  // ponto de origem de rochas
  function origin(c, p, i, n) {
    const side = (n > 1 ? (i - (n - 1) / 2) * (p.sep || 0.9) : 0) + (p.side || 0);
    const from = p.from || 'front';
    const d = p.dist != null ? p.dist : 1.3;
    const hy = p.hy != null ? p.hy : 1.3;
    if (from === 'around') {
      const a = (i / n) * Math.PI * 2 + c.yaw;
      const r = p.rad || 1.6;
      const off = new T.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
      return { start: c.pos.clone().add(off).setY(-0.4), hold: c.pos.clone().add(off).setY(hy + Math.sin(i * 1.7) * 0.3), follow: off.clone().applyAxisAngle(Y, -c.yaw).setY(hy) };
    }
    if (from === 'above') {
      const f = new T.Vector3(-side, hy + 2.2, d * 0.4);
      const w = f.clone().applyAxisAngle(Y, c.yaw).add(c.pos);
      return { start: w.clone().setY(w.y + 3), hold: w, follow: f };
    }
    if (from === 'hand') {
      const hp = c.handPos(p.hand || (i % 2 ? 'L' : 'R'));
      return { start: hp, hold: hp.clone().add(c.fwdV.multiplyScalar(0.3)), follow: null };
    }
    const back = from === 'behind' ? -1 : 1;
    const f = new T.Vector3(-side, hy, d * back);
    const w = f.clone().applyAxisAngle(Y, c.yaw).add(c.pos);
    return { start: w.clone().setY(-0.5), hold: w, follow: f };
  }

  // rocha arremessada (n rochas, leque, arco, teleguiada, quica, divide)
  A.rock = (c, p) => {
    const n = p.n || 1;
    const size = p.size || 0.45;
    for (let i = 0; i < n; i++) {
      const o = origin(c, p, i, n);
      const mesh = p.shape === 'disc' ? discMesh(size) : p.shape === 'spear' ? spearMesh(size) : FX.mkRock(size * G.rand(0.85, 1.15), p.color);
      const pr = new G.Proj({
        mesh, owner: c, el: 'earth', phase: p.instant ? 'fly' : 'rise', pos: o.start.clone(), start: o.start, hold: o.hold, follow: p.follow === false ? null : o.follow,
        riseT: p.rise || 0.22, holdT: (p.hold != null ? p.hold : 0.12) + i * (p.gap != null ? p.gap : 0.08),
        spd: p.spd || 24, dmg: p.dmg || 50, kb: p.kb != null ? p.kb : 6, up: p.up || 1, heavy: p.heavy, stun: p.stun,
        grav: p.arc ? p.arc : 0, ang: p.spread ? (i - (n - 1) / 2) * p.spread : 0, home: p.home || 0, bounce: p.bounce || 0, pierce: p.pierce,
        r: size * 0.95, lead: p.lead != null ? p.lead : 0.3, trail: dustTrail, ub: p.ub, yOff: p.yOff || 0,
      });
      if (p.shape === 'spear') { pr.spinV.set(0, 0, 0); pr.vis = (q) => { if (q.phase === 'fly') q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); else q.mesh.lookAt(q.owner.opp.pos.clone().setY(1)); }; }
      if (p.shape === 'disc') { pr.spinV.set(0, 22, 0); }
      if (p.instant) { pr.pos.copy(o.hold); pr.launch(); }
      if (p.split) pr.onDie = (q) => {
        FX.debris(q.pos, 6, { speed: 6, size: 1.2 }); G.SFX.play('crack');
        for (let k = 0; k < p.split; k++) {
          const m = FX.mkRock(size * 0.4);
          const v = q.vel.clone().setY(0).normalize().applyAxisAngle(Y, (k - (p.split - 1) / 2) * 0.35).multiplyScalar(18).setY(2);
          G.W.add(new G.Proj({ mesh: m, owner: q.owner, pos: q.pos.clone().setY(Math.max(0.6, q.pos.y)), vel: v, phase: 'fly', dmg: p.dmg * 0.35, kb: 3, r: size * 0.4, life: 1.2, clash: false, grav: 6 }));
        }
      };
      if (p.boom) pr.onDie = (q) => { G.Proj.prototype.die.call(Object.assign(Object.create(G.Proj.prototype), { dead: false, el: 'earth', pos: q.pos, r: q.r, vel: q.vel })); if (q.hitSet.size) { FX.crack(q.pos, p.boom * 1.5, 3); FX.shake(0.5); return; } A.quake(q.owner, { at: q.pos.clone(), r1: p.boom, dmg: p.dmg * 0.5, spd: 14, up: 4, w: 0.9, noSelf: true, quiet: true }); };
      G.W.add(pr);
      if (!p.instant && p.from !== 'above' && p.from !== 'hand') { FX.dust(o.start.clone().setY(0), 5, { spread: 1 }); FX.crack(o.start, size * 3.2, 3); }
    }
    G.SFX.play('rock', 0.8);
  };

  function discMesh(s) {
    const lo = G.Q && G.Q.low;
    const g = FX.chisel(new T.CylinderGeometry(s, s * 0.92, s * 0.3, lo ? 10 : 16, 1), s * 0.07);
    const m = new T.Mesh(g, FX.rockMatV(0x7b6a52)); m.castShadow = true; return m;
  }
  function spearMesh(s) {
    const lo = G.Q && G.Q.low;
    const g = FX.chisel(new T.ConeGeometry(s * 0.45, s * 3.2, lo ? 7 : 10, lo ? 3 : 5), s * 0.06); g.rotateX(Math.PI / 2);
    const m = new T.Mesh(g, FX.rockMatV(0x6f604b)); m.castShadow = true; return m;
  }

  // posições alvo para colunas
  function spots(c, p) {
    const n = p.n || 1, pts = [];
    const at = p.pattern || 'target';
    const tgt = c.aimPos(p.lead != null ? p.lead : 0.35);
    if (at === 'target') for (let i = 0; i < n; i++) pts.push(i === 0 ? tgt : tgt.clone().add(new T.Vector3(G.rand(-1.4, 1.4), 0, G.rand(-1.4, 1.4))));
    else if (at === 'line') {
      const d = tgt.clone().sub(c.pos).setY(0).normalize();
      for (let i = 0; i < n; i++) pts.push(c.pos.clone().addScaledVector(d, (p.start || 1.8) + i * (p.step || 1.2)).setY(0));
    } else if (at === 'ring') {
      const ctr = p.center === 'self' ? c.pos.clone() : tgt;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push(ctr.clone().add(new T.Vector3(Math.cos(a) * (p.rad || 2), 0, Math.sin(a) * (p.rad || 2))).setY(0)); }
    } else if (at === 'fan') {
      const d = tgt.clone().sub(c.pos).setY(0).normalize();
      for (let i = 0; i < n; i++) { const dd = d.clone().applyAxisAngle(Y, (i - (n - 1) / 2) * (p.spread || 0.3)); pts.push(c.pos.clone().addScaledVector(dd, p.start || 4).setY(0)); }
    } else if (at === 'random') for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * (p.rad || 4); pts.push(tgt.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)).setY(0)); }
    else if (at === 'front') for (let i = 0; i < n; i++) pts.push(c.front(p.start || 1.6, 0, (i - (n - 1) / 2) * (p.step || 1)).setY(0));
    return pts;
  }

  G.spawnPillar = (c, pos, p) => {
    const w = p.w || 0.6, h = p.h || 2.6;
    let g;
    if (p.spike) { const lo = G.Q && G.Q.low; g = FX.chisel(new T.ConeGeometry(w, h, lo ? 7 : 10, lo ? 3 : 6), w * 0.1); }
    else { const lo = G.Q && G.Q.low; g = FX.chisel(new T.CylinderGeometry(w * 0.82, w, h, lo ? 8 : 12, lo ? 3 : 5), w * 0.12); }
    g.translate(0, h / 2, 0);
    const mesh = new T.Mesh(g, FX.rockMatV(p.color || 0x8a7458)); mesh.castShadow = true; mesh.receiveShadow = true;
    if (p.tilt) { mesh.rotation.x = G.rand(-p.tilt, p.tilt); mesh.rotation.z = G.rand(-p.tilt, p.tilt); }
    const s = new G.Solid({ mesh, pos, round: true, hx: w * 0.9, h, owner: c, hp: p.hp || 120, life: p.life || 3.5, riseT: p.riseT || 0.13, eruptDmg: p.dmg != null ? p.dmg : 60, eruptUp: p.up != null ? p.up : 11, eruptKb: p.kb, solid: p.solid !== false, ub: p.ub });
    if (p.spike) s.solid = false;
    G.W.add(s);
    FX.crack(pos, w * 4, 3); FX.dust(pos, 10, { spread: 1.4 + w }); FX.debris(pos.clone().setY(0.3), 4, { speed: 6, size: 0.8 });
    G.SFX.play('rock'); FX.shake(0.18 + w * 0.15);
    return s;
  };

  // colunas que brotam do chão
  A.pillar = (c, p) => {
    const pts = spots(c, p);
    const shared = p.multi ? null : { hit: false };
    pts.forEach((pos, i) => {
      const go = () => { const s = G.spawnPillar(c, pos, p); s.shared = shared; };
      const dl = (p.delay || 0) + i * (p.gap != null ? p.gap : 0.1);
      if (p.warn) FX.marker(pos, (p.w || 0.6) * 1.6, dl + 0.001);
      if (dl > 0) G.W.later(dl, go); else go();
    });
  };

  // muro
  A.wall = (c, p) => {
    const n = p.n || 1;
    let last = null;
    for (let i = 0; i < n; i++) {
      const w = p.w || 3, h = p.h || 2.3, th = p.th || 0.55;
      let pos, yaw;
      if (n > 1) {
        const arc = p.arc || Math.PI * 2;
        const a = c.yaw + (arc >= 6.28 ? (i / n) * arc : (i - (n - 1) / 2) * (arc / Math.max(1, n - 1)));
        pos = c.pos.clone().add(new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.dist || 1.8)).setY(0); yaw = a;
      } else if (p.at === 'target') { pos = c.aimPos(0.2).setY(0).add(c.fwdV.multiplyScalar(p.behind ? 1.3 : -1.3)); yaw = c.yaw; }
      else { pos = c.front(p.dist || 1.7, 0, p.side || 0).setY(0); yaw = c.yaw; }
      const lo = G.Q && G.Q.low;
      const g = FX.chisel(new T.BoxGeometry(w, h, th, lo ? 4 : 8, lo ? 3 : 6, 2), 0.09); // muro esculpido, bordas lascadas
      g.translate(0, h / 2, 0);
      const mesh = new T.Mesh(g, FX.rockMatV(p.color || 0x8c7a5c)); mesh.castShadow = true; mesh.receiveShadow = true;
      for (let k = 0; k < 3; k++) { const r = FX.mkRock(G.rand(0.2, 0.35)); r.position.set(G.rand(-w / 2, w / 2), h, 0); mesh.add(r); }
      const s = new G.Solid({ mesh, pos, yaw, hx: w / 2, hz: th / 2, h, owner: c, hp: p.hp || 160, life: p.life || 5, riseT: p.riseT || 0.2, eruptDmg: p.dmg || 0, eruptUp: p.up || 0, ub: true });
      if (!p.dmg) s.eruptDmg = 0;
      s.pushable = !p.push; s.wall = true;
      G.W.add(s); last = s;
      FX.dust(pos, 14, { spread: w * 0.8 }); FX.crack(pos, w * 1.2, 3); FX.debris(pos.clone().setY(0.3), 5, { speed: 5 });
      if (p.push) G.W.later(p.pushT || 0.35, () => { if (!s.dead) { s.vel = G.fwd(yaw).multiplyScalar(p.push); s.pushDmg = p.pushDmg || 70; s.pushKb = p.pushKb || 15; s.life = 3; G.SFX.play('rumble'); } });
    }
    G.SFX.play('rumble', 0.8); FX.shake(0.3);
    return last;
  };

  // corredor que anda pelo chão (onda de terra, fissura, trilha de espinhos)
  class Runner {
    constructor(o) { Object.assign(this, { spd: 14, len: 14, w: 1.0, dmg: 50, up: 7, kb: 4, step: 0.6, kind: 'wave' }, o); this.dist = 0; this.acc = 0; this.hitDone = false; }
    update(dt, w) {
      this.t += dt;
      const d = this.spd * dt;
      if (this.owner.steering) { G.Gesture.turn(this.dir, this.owner.steer, 3, dt); this.dir.normalize(); this.home = 0; this.owner.ctrlUse(tv.copy(this.pos).setY(0.6)); this.len = Math.max(this.len, this.dist + 1.5); this.maxLen = (this.maxLen || this.len + 10); this.len = Math.min(this.len, this.maxLen); }
      if (this.home && this.owner.opp) { tv.copy(this.owner.opp.pos).sub(this.pos).setY(0).normalize(); this.dir.lerp(tv, Math.min(1, this.home * dt)).normalize(); }
      this.pos.addScaledVector(this.dir, d); this.dist += d; this.acc += d;
      while (this.acc >= this.step) { this.acc -= this.step; this.emit(); }
      const o = this.owner.opp;
      if (!this.hitDone && o && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < this.w + 0.35 && o.pos.y < 1.2) {
        this.hitDone = true;
        G.hit(o, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, heavy: this.heavy, stun: this.stun || 0.5, el: this.el || 'earth', dir: this.dir.clone(), ub: this.ub, burn: this.burn, chill: this.chill });
        if (this.root) o.rootT = Math.max(o.rootT, this.root);
        if (this.onHit) this.onHit(this, o);
        if (!this.pierce) { this.burst(); return false; }
      }
      for (const s of w.solids) if (s.owner !== this.owner && G.solidHit(s, tv.copy(this.pos).setY(0.5), 0.4)) { s.damage(this.dmg, this); this.burst(); return false; }
      if (this.dist > this.len || Math.hypot(this.pos.x, this.pos.z) > G.ARENA_R) { this.burst(); return false; }
      return true;
    }
    emit() {
      const p = this.pos.clone().setY(0);
      if (this.kind === 'wave' || this.kind === 'mound') {
        const m = FX.mkRock(this.w * G.rand(0.45, 0.65));
        m.position.copy(p).add(new T.Vector3(G.rand(-0.3, 0.3), 0, G.rand(-0.3, 0.3)));
        FX.temp(m, 0.7, (e, k) => { m.position.y = Math.sin(Math.min(1, k * 2.2) * Math.PI) * this.w * 0.55 - 0.15 - k * 0.3; });
        FX.dust(p, 2, { spread: 0.8 });
      } else if (this.kind === 'spike') {
        const h = this.h || 1.6;
        const g = new T.ConeGeometry(this.w * 0.45, h, 5); g.translate(0, h / 2, 0);
        const m = new T.Mesh(g, FX.rockMat(0x7b6a52)); m.castShadow = true;
        m.position.copy(p); m.rotation.set(G.rand(-0.3, 0.3), 0, G.rand(-0.3, 0.3));
        FX.temp(m, 0.8, (e, k) => { m.position.y = k < 0.15 ? G.lerp(-h, 0, G.E.back(k / 0.15)) : k > 0.6 ? G.lerp(0, -h, (k - 0.6) / 0.4) : 0; });
        FX.debris(p.clone().setY(0.2), 1, { speed: 4 });
      } else if (this.kind === 'crack') {
        FX.crack(p, 1.6, 3.5); FX.dust(p, 2, { spread: 0.5, color: 0x6d5a45 });
      } else if (this.kind === 'sand') {
        FX.dust(p, 4, { spread: 1.6, color: 0xd8c08a, up: 3, size: 0.9 });
      }
      if (Math.random() < 0.4) G.SFX.play('crack', 0.25);
    }
    burst() { FX.debris(this.pos.clone().setY(0.3), 5, { speed: 6 }); FX.dust(this.pos, 8, { spread: 1.5 }); if (this.onEnd) this.onEnd(this); }
  }
  G.Runner = Runner;

  A.wave = (c, p) => {
    const n = p.n || 1;
    const base = c.aimPos(0.2).sub(c.pos).setY(0).normalize();
    for (let i = 0; i < n; i++) {
      const dir = base.clone().applyAxisAngle(Y, n > 1 ? (i - (n - 1) / 2) * (p.spread || 0.35) : 0);
      const r = new Runner(Object.assign({ owner: c, pos: c.pos.clone().addScaledVector(dir, 1.0).setY(0), dir }, p, { kind: p.kind || 'wave' }));
      G.W.add(r);
    }
    G.SFX.play('rumble', 0.8); FX.shake(0.25);
  };

  // terremoto: anel de choque no chão
  A.quake = (c, p) => {
    const ctr = p.at && p.at.isVector3 ? p.at.clone().setY(0) : p.at === 'target' ? c.aimPos(0.2).setY(0) : c.pos.clone().setY(0);
    const r1 = p.r1 || 7;
    const ring = new G.Ring({ owner: c, c: ctr, r0: 0.5, r1, spd: p.spd || 15, w: p.w || 1.1, dmg: p.dmg || 45, kb: p.kb || 6, up: p.up || 5, stun: p.stun || 0.6, ground: p.ground !== false, heavy: p.heavy, el: 'earth', ub: p.ub });
    let acc = 0;
    ring.vis = (rg, r, dt) => {
      acc += dt;
      if (acc > 0.04) {
        acc = 0;
        const n = Math.ceil(r * 1.2);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const q = ctr.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
          FX.dust(q, 1, { spread: 0.3, size: 0.6, up: 2.5 });
          if (Math.random() < 0.12) FX.debris(q.setY(0.1), 1, { speed: 4, size: 0.6 });
        }
      }
    };
    G.W.add(ring);
    FX.ring(ctr.clone().setY(0.05), 0.5, r1, r1 / (p.spd || 15), { color: 0x8a6a45, alpha: 0.55, normal: true });
    FX.crack(ctr, Math.min(6, r1 * 0.7), 4);
    if (!p.quiet) { G.SFX.play('rumble'); FX.shake(0.6); }
  };

  A.spikes = (c, p) => A.wave(c, Object.assign({ kind: 'spike', spd: 20, step: 0.85, w: 1.0, h: 1.7, up: 9 }, p));
  A.fissure = (c, p) => A.wave(c, Object.assign({ kind: 'crack', spd: 18, step: 0.6, w: 0.9, up: 0, kb: 1, root: 1.5, stun: 0.8 }, p, {
    onHit: (r, o) => { // a terra prende o alvo
      const pos = o.pos.clone();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.28, m = FX.mkRock(0.28);
        m.position.set(pos.x + Math.cos(a) * 0.5, -0.2, pos.z + Math.sin(a) * 0.5);
        m.scale.set(1, 1.8, 1);
        FX.temp(m, p.root || 1.5, (e, k) => { m.position.y = k < 0.1 ? G.lerp(-0.4, 0.15, k / 0.1) : k > 0.85 ? G.lerp(0.15, -0.4, (k - 0.85) / 0.15) : 0.15; });
      }
    },
  }));

  // armadura de pedra
  A.armor = (c, p) => {
    const parts = [];
    const add = (j, s, x, y, z) => { const r = FX.mkRock(s, 0x7a6850); r.position.set(x, y, z); r.scale.set(1, 0.6, 1); c.rig.j[j].add(r); parts.push({ r, s }); };
    add('chest', 0.2, 0, 0.13, 0.1); add('chest', 0.17, 0.12, 0.2, -0.08); add('chest', 0.17, -0.12, 0.2, -0.08);
    add('armL', 0.12, 0, -0.12, 0); add('armR', 0.12, 0, -0.12, 0); add('foreL', 0.1, 0, -0.12, 0); add('foreR', 0.1, 0, -0.12, 0);
    add('shinL', 0.11, 0, -0.2, 0.04); add('shinR', 0.11, 0, -0.2, 0.04); add('legL', 0.12, 0, -0.2, 0.05); add('legR', 0.12, 0, -0.2, 0.05);
    if (p.helm) add('head', 0.15, 0, 0.2, 0);
    let t = 0;
    c.addBuff('armor', p.t || 6, {
      val: p.val || 0.45,
      tick: () => { t += 1 / 60; const k = Math.min(1, t / 0.35); for (const q of parts) q.r.scale.set(k, 0.6 * k, k); },
      end: (f) => { for (const q of parts) { const wp = q.r.getWorldPosition(new T.Vector3()); q.r.parent.remove(q.r); FX.debris(wp, 1, { speed: 3 }); } G.SFX.play('crack', 0.6); },
    });
    FX.dust(c.pos, 14, { spread: 1.2 }); FX.debris(c.pos.clone().setY(0.3), 8, { speed: 3, upMul: 2 }); G.SFX.play('rock');
  };

  // prisão de terra nos pés do alvo
  A.trap = (c, p) => {
    const tgt = c.aimPos(0.15).setY(0);
    FX.crack(tgt, 2.4, 3);
    const doIt = () => {
      const o = c.opp;
      const hitOk = Math.hypot(o.pos.x - tgt.x, o.pos.z - tgt.z) < (p.rad || 1.6) && o.pos.y < 0.6 && o.inv <= 0 && !o.hidden;
      const center = hitOk ? o.pos.clone().setY(0) : tgt;
      const n = p.n || 7, dur = hitOk ? p.t || 1.6 : 0.7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28, m = FX.mkRock(p.size || 0.32);
        m.scale.set(1, 2.2, 1);
        m.position.set(center.x + Math.cos(a) * 0.62, -0.6, center.z + Math.sin(a) * 0.62);
        m.lookAt(center.x, 2, center.z); m.rotateX(Math.PI / 2);
        FX.temp(m, dur, (e, k) => { m.position.y = k < 0.12 ? G.lerp(-0.6, 0.25, G.E.back(k / 0.12)) : k > 0.85 ? G.lerp(0.25, -0.6, (k - 0.85) / 0.15) : 0.25; });
      }
      FX.dust(center, 14, { spread: 1.5 }); G.SFX.play('rock');
      if (hitOk) {
        o.rootT = Math.max(o.rootT, dur);
        G.hit(o, { src: c, dmg: p.dmg || 30, kb: 0, up: 0, stun: p.stun || 0.6, el: 'earth', ub: true });
        if (p.crush) G.W.later(dur * 0.8, () => { if (Math.hypot(o.pos.x - center.x, o.pos.z - center.z) < 1) G.hit(o, { src: c, dmg: p.crush, kb: 4, up: 9, heavy: true, el: 'earth', ub: true }); FX.debris(center.clone().setY(0.5), 10, { speed: 7, size: 1.2 }); G.SFX.play('crack'); });
      }
    };
    G.W.later(p.delay || 0.18, doIt);
  };

  // túnel: some no chão e surge sob o alvo
  A.tunnel = (c, p) => {
    c.hidden = true; c.rig.setVisible(false); c.inv = Math.max(c.inv, 0.2);
    FX.dust(c.pos, 16, { spread: 1.5 }); FX.crack(c.pos, 2.5); G.SFX.play('rumble');
    const tgt = c.aimPos(0.4).setY(0);
    const d = tgt.clone().sub(c.pos).setY(0);
    const dist = Math.max(0.5, d.length() - (p.short || 0.3));
    const spd = p.spd || 22;
    c.dash = {
      vel: d.normalize().multiplyScalar(spd), t: dist / spd, noGrav: true,
      trail: (f) => { FX.dust(f.pos, 2, { spread: 0.9, up: 1.5 }); if (Math.random() < 0.3) FX.crack(f.pos, 1.2, 2); },
      end: (f) => {
        f.hidden = false; f.rig.setVisible(true);
        const s = G.spawnPillar(f, f.pos.clone().setY(0), { w: 0.9, h: 1.0, dmg: 0, life: 1.2, solid: false });
        f.vel.y = p.vy || 9; f.grounded = false; f.pos.y = 0.05;
        const o = f.opp;
        if (Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < (p.rad || 1.8)) G.hit(o, { src: f, dmg: p.dmg || 80, kb: 4, up: p.up || 12, heavy: true, el: 'earth', ub: true });
        FX.debris(f.pos.clone().setY(0.5), 10, { speed: 8, size: 1.1 }); FX.shake(0.5);
      },
    };
  };

  // rajada de pedrinhas
  A.barrage = (c, p) => {
    const n = p.n || 10;
    for (let i = 0; i < n; i++) {
      G.W.later(i * (p.rate || 0.05), () => {
        if (c.state !== 'move') return;
        const hp = c.handPos(i % 2 ? 'L' : 'R').add(c.fwdV.multiplyScalar(0.3));
        const m = FX.mkRock(p.size || 0.14);
        const pr = new G.Proj({ mesh: m, owner: c, pos: hp, phase: 'fly', spd: p.spd || 32, dmg: p.dmg || 7, kb: p.kb || 1, up: 0, stun: 0.18, r: (p.size || 0.14) + 0.06, life: 1.4, ang: G.rand(-1, 1) * (p.spread || 0.06), lead: 0.15, trail: dustTrail, grav: p.arc || 0, yOff: G.rand(-0.3, 0.3) });
        pr.launch(); G.W.add(pr);
        if (i % 3 === 0) G.SFX.play('rock', 0.3);
      }, c);
    }
  };

  // nuvem de areia cegante
  A.sand = (c, p) => {
    const range = p.range || 6;
    const area = new G.Area({ owner: c, pos: c.front(range * 0.55, 0), r: range * 0.5, h: 2.5, dur: p.dur || 1.4, tickT: 0.25, dmg: p.dmg || 9, slow: true, blind: true, el: 'earth', kb: 0.3 });
    if (p.root) area.root = true;
    let acc = 0;
    area.vis = (a, dt) => {
      acc += dt;
      if (acc > 0.03) {
        acc = 0;
        const fw = G.fwd(c.yaw);
        for (let i = 0; i < 6; i++) {
          const q = c.front(1.0, G.rand(0.4, 1.6)).add(c.rightV.multiplyScalar(G.rand(-0.4, 0.4)));
          const v = fw.clone().applyAxisAngle(Y, G.rand(-0.45, 0.45)).multiplyScalar(G.rand(7, 13));
          FX.dustS.emit(q, v, G.rand(0.4, 0.8), 0.4, 1.6, 0xd9c08a, 0.5, -0.5, 1.5);
        }
      }
    };
    G.W.add(area); G.SFX.play('wind', 0.8);
  };

  // pedregulho rolante
  A.boulder = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const size = p.size || 1.1;
      const side = n > 1 ? (i - (n - 1) / 2) * (p.sep || 2.2) : 0;
      const start = c.front(1.8 + size, -size * 2, side);
      const m = FX.mkRock(size, 0x7b6a52);
      const pr = new G.Proj({
        mesh: m, owner: c, phase: 'rise', pos: start.clone(), start, hold: c.front(1.8 + size, size, side), riseT: 0.3, holdT: (p.hold || 0.15) + i * (p.gap || 0.12),
        spd: p.spd || 13, dmg: p.dmg || 100, kb: p.kb || 14, up: p.up || 6, heavy: true, r: size, life: 3.5, pierce: false, clash: true, lead: 0.1, follow: null,
      });
      pr.onLaunch = (q) => { q.vel.y = 0; q.vel.setLength(q.spd); q.grav = 0; };
      pr.trail = (q, dt) => {
        q.pos.y = G.damp(q.pos.y, size, 10, dt);
        const ax = new T.Vector3(q.vel.z, 0, -q.vel.x).normalize();
        q.mesh.rotateOnWorldAxis(ax, (q.vel.length() / size) * dt);
        q.spinV.set(0, 0, 0);
        if (Math.random() < 0.7) FX.dust(q.pos.clone().setY(0), 2, { spread: size, size: 0.7 });
        if (Math.random() < 0.1) FX.shake(0.15);
      };
      G.W.add(pr);
    }
    FX.dust(c.front(2.5, 0), 14, { spread: 2 }); G.SFX.play('rumble');
  };

  // trampolim de pedra (lança o próprio dobrador)
  A.platform = (c, p) => {
    G.spawnPillar(c, c.pos.clone().setY(0), { w: 0.75, h: p.h || 1.4, dmg: 0, life: p.life || 1.5, solid: false });
    c.vel.y = p.vy || 15; c.grounded = false; c.pos.y = 0.1;
    const fw = c.fwdV; c.vel.x = fw.x * (p.fwd || 0); c.vel.z = fw.z * (p.fwd || 0);
    if (p.slam) c.onLand = (f) => A.quake(f, Object.assign({ at: f.pos.clone() }, p.slam));
  };

  // chuva de meteoros
  A.meteor = (c, p) => {
    const n = p.n || 6;
    const ctr = c.aimPos(0.3).setY(0);
    for (let i = 0; i < n; i++) {
      const dl = (p.delay || 0.2) + i * (p.gap || 0.12);
      const a = Math.random() * 6.28, r = i === 0 ? 0 : Math.sqrt(Math.random()) * (p.area || 3);
      const tgt = ctr.clone().add(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      FX.marker(tgt, (p.size || 0.6) * 2, dl + 0.45);
      G.W.later(dl, () => {
        const size = (p.size || 0.6) * G.rand(0.8, 1.2);
        const start = tgt.clone().add(new T.Vector3(G.rand(-3, 3), p.h || 16, G.rand(-3, 3)));
        const m = FX.mkRock(size, 0x6d5d48);
        const pr = new G.Proj({ mesh: m, owner: c, phase: 'fly', pos: start, dmg: p.dmg || 35, kb: 6, up: 6, r: size, life: 3, clash: false, grav: 0, spd: 30 });
        pr.vel.copy(tgt).sub(start).normalize().multiplyScalar(32);
        pr.trail = (q) => { FX.dustS.emit(q.pos, new T.Vector3(G.rand(-0.5, 0.5), 1, G.rand(-0.5, 0.5)), 0.6, size, size * 2.2, 0x5a4a3a, 0.4, 0, 1); };
        pr.onDie = (q) => {
          FX.debris(q.pos.clone().setY(0.2), 6, { speed: 7, size: 1.1 }); FX.dust(q.pos, 10, { spread: 2 }); FX.crack(q.pos, size * 4, 4); FX.shake(0.3); G.SFX.play('rock');
          const o = c.opp;
          if (Math.hypot(o.pos.x - q.pos.x, o.pos.z - q.pos.z) < size + 1.2 && o.pos.y < 1.5 && !q.hitSet.has(o)) G.hit(o, { src: c, dmg: p.dmg || 35, kb: 5, up: 5, el: 'earth', pos: q.pos.clone() });
        };
        G.W.add(pr);
      });
    }
    G.SFX.play('rumble');
  };

  // cúpula / bunker (muros em volta do dobrador)
  A.dome = (c, p) => A.wall(c, Object.assign({ n: p.n || 6, arc: 6.28, dist: 1.6, w: 1.9, h: 2.4, hp: 120, life: 3.5 }, p));

  // ímã de terra: puxa o alvo pelo chão (o chão desliza)
  A.drag = (c, p) => {
    const o = c.opp;
    if (o.pos.y > 0.6 || o.inv > 0 || o.hidden) { FX.dust(o.pos, 6); return; }
    const d = c.pos.clone().sub(o.pos).setY(0);
    const pull = p.pull || 14;
    const dl = d.length();
    if (o.state !== 'block') { o.endMove(true); o.state = 'hit'; o.stun = 0.5; o.vel.addScaledVector(d.normalize(), p.away ? -pull : Math.max(0, dl - 1.3) * 5); }
    for (let i = 0; i < 8; i++) G.W.later(i * 0.05, () => FX.dust(o.pos, 2, { spread: 0.8 }));
    FX.crack(o.pos, 2); G.SFX.play('rumble', 0.6);
  };

  // escudo de pedra que absorve dano
  A.stoneShield = (c, p) => {
    const m = new T.Group();
    for (let i = 0; i < 8; i++) { const r = FX.mkRock(0.22); const a = (i / 8) * 6.28; r.position.set(Math.cos(a) * 0.95, 0.4 + (i % 3) * 0.5, Math.sin(a) * 0.95); m.add(r); }
    G.scene.add(m);
    c.addBuff('shieldHp', p.t || 5, {
      hp: p.hp || 120,
      tick: (f, dt, b) => { m.position.copy(f.pos); m.rotation.y += dt * 2.5; if (b.hp <= 0) b.t = 0; },
      end: () => { G.scene.remove(m); FX.debris(c.pos.clone().setY(1), 8, { speed: 5 }); G.SFX.play('crack'); },
    });
    G.SFX.play('rock');
  };
})();
