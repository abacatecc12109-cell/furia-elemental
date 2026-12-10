// Arquétipos de FUMAÇA: sumir, corpo de fumaça, névoa que fere, ataque transformado, teleporte,
// clones de fumaça, cortinas (atrapalham visão e mira), bombas, sufocar e a suprema das mil sombras.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const sphG = new T.SphereGeometry(1, 12, 8); sphG.userData.keep = true;
  const domeG = new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); domeG.userData.keep = true;
  const diskG = new T.CircleGeometry(1, 28); diskG.userData.keep = true;
  const inArena = (p, m = 1) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };

  // ---------- regras gerais da fumaça ----------
  // cego pela fumaça: tela cinza (jogador) e mira errada (todos)
  G.smokeBlind = (o, t) => { if (!o || o.state === 'dead') return; o.blindT = Math.max(o.blindT || 0, t); o.sblindT = Math.max(o.sblindT || 0, t); };
  // alvo escondido: invisível, virou névoa ou está dentro da própria cortina
  const veiled = (o) => !!(o && (o.buffs.vanish || o.buffs.mistform || o.cloakT > G.W.time));
  G.smokeVeiled = veiled;
  // erro de mira de quem está cego ou mira em alguém escondido
  G.smokeMiss = (c, aim, ground) => {
    if (!c || !c.opp) return;
    let err = 0;
    if (c.sblindT > 0) err += 2.2;
    if (veiled(c.opp)) err += 2.6;
    if (!err) return;
    const a = Math.random() * 6.283, r = err * (0.5 + Math.random() * 0.5);
    aim.x += Math.cos(a) * r; aim.z += Math.sin(a) * r;
    if (!ground) aim.y += G.rand(-0.5, 0.5);
  };
  // transparência do lutador conforme o estado de fumaça
  function refade(f, skip) {
    const b = f.buffs, has = (n) => b[n] && n !== skip;
    const a = has('mistform') ? 0 : has('vanish') ? 0.14 : has('smokeform') ? 0.42 : 1;
    if (a === f.fadeA && (f._fadeT = (f._fadeT || 0) - 1) > 0) return;
    f._fadeT = 30; // de tempos em tempos reaplica (o modo leve troca os materiais)
    f.fadeA = a;
    if (a <= 0.02) { if (f.rig.root.visible) f.rig.setVisible(false); }
    else { if (!f.hidden && !f.rig.root.visible) f.rig.setVisible(true); f.rig.setFade(a); }
  }
  G.smokeRefade = refade;
  // atacar estando invisível ou em névoa: a fumaça se desfaz (e o primeiro golpe do invisível sai mais forte)
  G.smokeBreak = (f, m) => {
    if (m && m.keepVeil) return;
    if (f.buffs.vanish) {
      const amb = f.buffs.vanish.amb || 0;
      f.buffs.vanish.t = 0;
      if (amb) { f.addBuff('power', 0.9, { val: amb }); FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'emboscada!', 'crit'); }
    }
    if (f.buffs.mistform) f.buffs.mistform.t = 0;
  };
  const poof = (p, n = 22, o = {}) => { FX.smoke(p, n, Object.assign({ spread: 1.4, size: 1.0, spark: 6 }, o)); G.SFX.play('poof', 0.7); };

  // ---------- SUMIR: fica invisível (e opcionalmente intangível) ----------
  A.vanish = (c, p) => {
    const t = p.t || 3;
    poof(c.pos.clone().setY(1), 26); FX.smoke(c.pos.clone().setY(0.3), 12, { spread: 2, size: 1.2 });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 2.4, 0.4, { color: 0xb4a8e0, alpha: 0.4 });
    if (p.intang) c.inv = Math.max(c.inv, p.intang);
    if (p.spd) c.addBuff('speed', t, { mult: p.spd });
    c.addBuff('vanish', t, {
      amb: p.ambush != null ? p.ambush : 0.3, acc: 0,
      tick: (f, dt, b) => {
        b.acc -= dt;
        if (b.acc <= 0) { b.acc = low() ? 0.22 : 0.1; FX.smoke(f.pos.clone().setY(G.rand(0.1, 1.5)), 1, { spread: 0.3, size: 0.45, alpha: 0.22, up: 0.5 }); }
        refade(f);
      },
      end: (f) => { refade(f, 'vanish'); if (f.state !== 'dead') poof(f.pos.clone().setY(1), 14, { size: 0.8 }); },
    });
    refade(c);
  };

  // ---------- CORPO DE FUMAÇA: metade do dano atravessa a fumaça, mais rápido ----------
  A.smokeform = (c, p) => {
    const t = p.t || 5;
    poof(c.pos.clone().setY(1), 20, { size: 0.9 });
    if (p.spd) c.addBuff('speed', t, { mult: p.spd });
    c.addBuff('smokeform', t, {
      val: p.val || 0.5, acc: 0,
      tick: (f, dt, b) => {
        b.acc -= dt;
        if (b.acc <= 0) {
          b.acc = low() ? 0.12 : 0.05;
          const jn = G.pick(['chest', 'handL', 'handR', 'footL', 'footR', 'head', 'hips']);
          FX.smoke(f.rig.jointPos(jn), 1, { spread: 0.2, size: 0.5, up: 0.8, alpha: 0.45 });
        }
        refade(f);
      },
      end: (f) => { refade(f, 'smokeform'); },
    });
    refade(c);
  };

  // ---------- NÉVOA: o lutador vira uma névoa que fere quem está dentro ----------
  A.mistform = (c, p) => {
    const t = p.t || 2.5, r = p.r || 2.3;
    poof(c.pos.clone().setY(1), 30, { size: 1.2, dark: true });
    c.addBuff('speed', t, { mult: p.spd || 1.35 });
    const disk = new T.Mesh(diskG, new T.MeshBasicMaterial({ color: 0x241f2c, transparent: true, opacity: 0, depthWrite: false }));
    disk.rotation.x = -Math.PI / 2; G.scene.add(disk);
    c.addBuff('mistform', t, {
      acc: 0, hitT: 0.15, t0: t,
      tick: (f, dt, b) => {
        f.inv = Math.max(f.inv, 0.06); // intangível
        const life = Math.min(1, (b.t0 - b.t) * 4, b.t * 3);
        disk.position.set(f.pos.x, 0.04, f.pos.z); disk.scale.setScalar(r); disk.material.opacity = 0.35 * life;
        b.acc -= dt;
        if (b.acc <= 0) {
          b.acc = low() ? 0.09 : 0.04;
          const n = low() ? 2 : 4;
          for (let i = 0; i < n; i++) {
            const an = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * r;
            FX.smoke(tv.set(f.pos.x + Math.cos(an) * rr, G.rand(0.2, 1.6), f.pos.z + Math.sin(an) * rr), 1, { size: 1.1, up: 0.4, dark: i % 2 === 0, alpha: 0.5 });
          }
          if (!low()) FX.swirl(f.pos, r * 0.8, 1.6, 2, { w: 5, up: 0.3, size: 0.25, color: 0xb8a4ff, alpha: 0.4 });
        }
        b.hitT -= dt;
        const o = f.opp;
        if (b.hitT <= 0 && o && o.state !== 'dead' && f.state !== 'dead') {
          b.hitT = p.tickT || 0.35;
          const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z);
          if (d < r + 0.3 && o.pos.y < 2.5 && o.inv <= 0 && !o.hidden) {
            G.hit(o, { src: f, dmg: p.dmg || 6, kb: 0.4, stun: 0.15, minor: true, el: 'smoke', dir: tv.copy(o.pos).sub(f.pos).setY(0).clone() });
            G.smokeBlind(o, 0.6);
            if (p.slow) o.slowT = Math.max(o.slowT, 0.5);
            if (p.pull && d > 0.6) { o.vel.x += (f.pos.x - o.pos.x) / d * p.pull; o.vel.z += (f.pos.z - o.pos.z) / d * p.pull; }
          }
        }
        refade(f);
      },
      end: (f) => { G.scene.remove(disk); disk.material.dispose(); refade(f, 'mistform'); if (f.state !== 'dead') poof(f.pos.clone().setY(1), 20); },
    });
    refade(c);
  };

  // ---------- ATAQUE TRANSFORMADO: vira uma nuvem, atravessa o inimigo batendo várias vezes ----------
  A.phantom = (c, p) => {
    const o = c.opp;
    const to = o.pos.clone().sub(c.pos).setY(0);
    const dist = Math.min((p.dist || 9), to.length() + (p.through != null ? p.through : 2.2));
    const dir = to.lengthSq() > 0.01 ? to.normalize() : c.fwdV;
    const spd = p.spd || 22, dur = dist / spd;
    poof(c.pos.clone().setY(1), 16);
    c.hidden = true; c.rig.setVisible(false); // o corpo vira a nuvem (endMove devolve o corpo)
    c.inv = Math.max(c.inv, dur + 0.15);
    let hitDone = false;
    c.dash = {
      vel: dir.clone().multiplyScalar(spd).setY(p.low ? 0 : 0), t: dur, noGrav: true, hit: null, r: 1.3,
      trail: (f) => {
        const q = f.pos.clone().setY(f.pos.y + (p.low ? 0.5 : 1));
        FX.smoke(q, low() ? 2 : 5, { spread: 0.6, size: 1.1, dark: true, up: 0.3, dir: f.dash.vel.clone().multiplyScalar(-0.08) });
        if (!low()) FX.glow(q, 1, { color: 0xb8a4ff, size: 0.3, speed: 1 });
        if (!hitDone && G.bodyDist(o, q) < 1.5) {
          hitDone = true;
          const n = p.n || 3;
          for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.09), () => {
            const last = i === n - 1;
            G.hit(o, { src: c, dmg: p.dmg || 12, kb: last ? (p.kb || 10) : 0.5, up: last ? (p.up || 3) : 0.5, heavy: last && p.heavy, stun: 0.4, el: 'smoke', ub: true, dir: dir.clone() });
            FX.smoke(o.pos.clone().setY(o.pos.y + 1), 6, { spread: 0.8, size: 0.7, spark: 3 });
          });
          if (p.blind) G.smokeBlind(o, p.blind);
        }
      },
      end: (f) => { f.hidden = false; f.rig.setVisible(f.fadeA > 0.02); refade(f); f.rig.resetChains(); A.face(f); poof(f.pos.clone().setY(1), 16); },
    };
    G.SFX.play('smoke', 0.8);
  };

  // ---------- TELEPORTE em fumaça ----------
  function blinkTo(c, to) {
    poof(c.pos.clone().setY(1), 18);
    inArena(to);
    c.pos.copy(to); c.vel.set(0, c.vel.y, 0);
    c.rig.root.position.copy(c.pos); c.rig.resetChains();
    A.face(c);
    poof(c.pos.clone().setY(1), 18);
    FX.ring(c.pos.clone().setY(0.1), 0.3, 1.8, 0.35, { color: 0xb4a8e0, alpha: 0.4 });
    if (c.aim) { c.aim = null; if (c.isP) G.Gesture.aimMarker(null); }
  }
  A.blink = (c, p) => {
    const o = c.opp, d = p.dist || 1.6;
    const away = c.pos.clone().sub(o.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(c.fwdV).multiplyScalar(-1); away.normalize();
    let to;
    if (p.to === 'behind') to = o.pos.clone().addScaledVector(away, -d);
    else if (p.to === 'front') to = o.pos.clone().addScaledVector(away, d);
    else if (p.to === 'back') to = c.pos.clone().addScaledVector(c.fwdV, -d);
    else if (p.to === 'side') to = c.pos.clone().addScaledVector(c.rightV, d * (Math.random() < 0.5 ? 1 : -1));
    else if (p.to === 'around') { const a = Math.random() * 6.283; to = o.pos.clone().add(new T.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d)); }
    else to = c.pos.clone().addScaledVector(c.fwdV, d);
    to.y = Math.max(0, c.pos.y);
    blinkTo(c, to);
    c.inv = Math.max(c.inv, p.inv || 0.2);
  };
  // troca de lugar com o inimigo
  A.swap = (c, p) => {
    const o = c.opp;
    if (o.inv > 0 || o.hidden || o.state === 'dead') { poof(c.pos.clone().setY(1), 10); return; }
    const a = c.pos.clone(), b = o.pos.clone();
    poof(a.clone().setY(1), 20); poof(b.clone().setY(1), 20);
    c.pos.copy(b); o.pos.copy(a); c.vel.set(0, 0, 0); o.vel.set(0, 0, 0);
    c.rig.resetChains(); o.rig.resetChains();
    A.face(c); o.yaw = Math.atan2(c.pos.x - o.pos.x, c.pos.z - o.pos.z);
    if (p.blind) G.smokeBlind(o, p.blind);
    if (p.stun && o.state !== 'block') { o.endMove(true); o.state = 'hit'; o.stun = p.stun; o.anim.play(G.CLIPS.hitLight); }
  };

  // ---------- CORTINA DE FUMAÇA (nuvem que fica no chão) ----------
  // quem está dentro: o inimigo fica cego (tela cinza, erra a mira) e o dono fica escondido;
  // projéteis do inimigo que atravessam a nuvem se desviam.
  class SmokeCloud {
    constructor(o) {
      Object.assign(this, { r: 3, h: 2.6, dur: 5, dmg: 0, tickT: 0.5, blind: 0.5, slow: false, root: false, deflect: true, dark: false }, o);
      this.pos = this.pos.clone().setY(0); this.acc = 0; this.hitT = 0.2;
      const m = new T.Mesh(domeG, new T.MeshBasicMaterial({ color: this.dark ? 0x2c2832 : 0x6e6a78, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
      m.scale.set(this.r, this.h * 0.85, this.r); m.position.copy(this.pos);
      const disk = new T.Mesh(diskG, new T.MeshBasicMaterial({ color: 0x1e1a22, transparent: true, opacity: 0, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2; disk.scale.setScalar(this.r * 1.05); disk.position.copy(this.pos).setY(0.035);
      G.scene.add(m); G.scene.add(disk); this.meshes = [m, disk];
      this.dome = m; this.disk = disk;
      // nuvem inicial
      FX.smoke(this.pos.clone().setY(0.8), low() ? 10 : 30, { spread: this.r * 0.8, size: 1.6, dark: this.dark, spark: 6 });
      G.SFX.play('smoke', 0.8);
    }
    update(dt) {
      this.t += dt;
      if (this.follow) this.pos.copy(this.follow.pos).setY(0);
      const life = Math.max(0, Math.min(1, this.t * 3, (this.dur - this.t) * 1.5));
      this.dome.position.copy(this.pos); this.disk.position.set(this.pos.x, 0.035, this.pos.z);
      this.dome.material.opacity = (low() ? 0.5 : 0.32) * life; this.disk.material.opacity = 0.4 * life;
      this.dome.rotation.y += dt * 0.2;
      // partículas: nuvens grandes e lentas
      this.acc -= dt;
      if (this.acc <= 0 && life > 0.2) {
        this.acc = low() ? 0.14 : 0.06;
        const n = low() ? Math.ceil(this.r * 0.5) : Math.ceil(this.r * 1.3);
        for (let i = 0; i < n; i++) {
          const an = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * this.r * 0.95;
          FX.smoke(tv.set(this.pos.x + Math.cos(an) * rr, G.rand(0.2, this.h * 0.9), this.pos.z + Math.sin(an) * rr), 1, { size: G.rand(1.3, 2.1), up: 0.25, dark: this.dark || i % 3 === 0, alpha: 0.5, life: 1.3, drag: 1 });
        }
      }
      const c = this.owner, o = c.opp;
      const inside = (f) => f && Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z) < this.r && f.pos.y < this.h + 0.5;
      if (inside(c)) c.cloakT = Math.max(c.cloakT || 0, G.W.time + 0.25);
      if (o && o.state !== 'dead' && inside(o) && life > 0.3) {
        if (this.blind) G.smokeBlind(o, this.blind);
        if (this.slow) o.slowT = Math.max(o.slowT, 0.35);
        if (this.root && o.state !== 'block') o.rootT = Math.max(o.rootT, 0.2);
        if (this.dmg) {
          this.hitT -= dt;
          if (this.hitT <= 0) { this.hitT = this.tickT; G.hit(o, { src: c, dmg: this.dmg, kb: 0.3, stun: 0.12, minor: true, el: 'smoke', dir: tv.copy(o.pos).sub(this.pos).setY(0).clone() }); if (this.burn) G.dot(o, c, 'fire', 1, this.burn); }
        }
      }
      // desvia projéteis do inimigo que entram na fumaça
      if (this.deflect && o) for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.phase !== 'fly' || e.owner !== o || e._smoked || e.dead) continue;
        if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < this.r && e.pos.y < this.h + 0.5) {
          e._smoked = true; e.home = 0;
          e.vel.applyAxisAngle(Y, G.rand(0.35, 0.8) * (Math.random() < 0.5 ? 1 : -1)); e.vel.y += G.rand(-2, 3);
          FX.smoke(e.pos, 4, { size: 0.6, spread: 0.4 });
        }
      }
      if (this.t >= this.dur) { if (this.onEnd) this.onEnd(this); return false; }
      return true;
    }
    cleanup() { for (const m of this.meshes) { G.scene.remove(m); m.material.dispose(); } }
  }
  G.SmokeCloud = SmokeCloud;
  A.curtain = (c, p) => {
    const mk = (pos) => G.W.add(new SmokeCloud(Object.assign({ owner: c, pos: inArena(pos, 0.5) }, p, { follow: p.follow ? c : null })));
    if (p.shape === 'wall') { // muro: várias nuvens em linha, de lado, na frente
      const n = p.n || 3, gapW = (p.r || 1.8) * 1.5, ctr = c.front(p.dist || 3, 0).setY(0);
      for (let i = 0; i < n; i++) mk(ctr.clone().addScaledVector(c.rightV, (i - (n - 1) / 2) * gapW));
    } else if (p.shape === 'ring') { // anel de nuvens à volta
      const n = p.n || 5;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; mk(c.pos.clone().add(new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.dist || 3))); }
    } else {
      const pos = p.at === 'self' || p.follow ? c.pos.clone() : p.at === 'front' ? c.front(p.dist || 3, 0) : c.aimPos(0.3);
      mk(pos);
    }
  };

  // ---------- BOMBA DE FUMAÇA: esfera lançada em arco que vira cortina ----------
  A.bomb = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.12), () => {
      const g = new T.Group();
      const m = new T.Mesh(sphG, new T.MeshStandardMaterial({ color: 0x2a262e, roughness: 0.6 })); m.scale.setScalar(0.16); g.add(m);
      const fuse = new T.Mesh(sphG, FX.airMat(0.9, p.flash ? 0xfff2c0 : 0xb8a4ff)); fuse.scale.setScalar(0.06); fuse.position.y = 0.16; g.add(fuse);
      const start = c.handPos('R').add(c.fwdV.multiplyScalar(0.3));
      const tgt = p.at === 'self' ? c.pos.clone() : c.aimPos(0.3);
      if (n > 1) tgt.add(new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1)).multiplyScalar(p.scatter || 2));
      tgt.y = 0.15;
      const pr = new G.Proj({ mesh: g, owner: c, el: 'smoke', phase: 'fly', pos: start, spd: p.spd || 16, dmg: p.dmg || 10, kb: 3, up: 2, r: 0.25, life: 3, clash: false, grav: p.arc || 18, lead: 0.15, spinV: new T.Vector3(8, 4, 2) });
      pr.aimPoint = tgt;
      pr.trail = (q) => { if (Math.random() < 0.6) FX.smoke(q.pos, 1, { size: 0.3, spread: 0.1, up: 0.3, life: 0.5 }); };
      pr.onDie = (q) => {
        const at = q.pos.clone().setY(0);
        if (p.flash) { FX.flash(at.clone().setY(1), 0xfff8e0, 3.5, 0.25); if (c.opp && c.opp.pos.distanceTo(at) < (p.r || 3) + 1.5) { G.smokeBlind(c.opp, p.flash); if (c.opp === G.P1) FX.screen('rgba(255,255,240,.9)', 0.8); } }
        G.explode(c, at.clone().setY(0.6), p.boom || 1.6, p.dmg || 10, G.KIND.smoke, { skip: q.hitSet, kb: 6, up: 3, blind: p.blind || 0.8 });
        G.W.add(new SmokeCloud({ owner: c, pos: inArena(at, 0.5), r: p.r || 3, dur: p.dur || 4, dmg: p.cloudDmg || 0, blind: p.blind || 0.5, slow: p.slow, dark: p.dark }));
      };
      pr.launch();
      G.W.add(pr);
    }, c);
    G.SFX.play('whoosh', 0.5);
  };

  // ---------- SUFOCAR: fumaça enrola a cabeça do inimigo ----------
  A.choke = (c, p) => {
    const o = c.opp, range = p.range || 12;
    const d = o.pos.clone().sub(c.pos).setY(0);
    FX.smoke(c.front(0.8, 1.3), 6, { dir: d.clone().normalize().multiplyScalar(4), size: 0.5 });
    if (d.length() > range || o.inv > 0 || o.hidden || o.state === 'dead') return;
    if (o.state === 'block') { G.smokeBlind(o, 0.6); FX.smoke(o.pos.clone().setY(1.7), 8, { size: 0.6 }); return; }
    const n = p.n || 4, gap = p.gap || 0.45;
    G.smokeBlind(o, n * gap + 0.6);
    for (let i = 0; i < n; i++) G.W.later(i * gap, () => {
      if (o.state === 'dead' || o.inv > 0) return;
      const hp = o.rig.jointPos('head');
      FX.swirl(hp.clone().setY(hp.y - 0.5), 0.45, 0.9, low() ? 3 : 8, { w: 9, up: 0.3, size: 0.45, color: 0x6a6674, alpha: 0.6 });
      FX.smoke(hp, low() ? 2 : 5, { spread: 0.3, size: 0.5, up: 0.2, dark: true });
      o.slowT = Math.max(o.slowT, gap + 0.2);
      G.hit(o, { src: c, dmg: p.dmg || 8, kb: 0, up: 0, stun: gap * 0.9, el: 'smoke', ub: true, minor: i < n - 1 });
    });
    G.SFX.play('smoke');
  };

  // ---------- CLONES DE FUMAÇA ----------
  // cada lutador guarda até 4 bonecos cinzentos para reusar (criar boneco é caro no PC sem placa de vídeo)
  const ghostCol = (c) => new T.Color(c).lerp(new T.Color(0x5e5a6a), 0.55).getHex();
  function getRig(owner) {
    const pool = owner.clonePool || (owner.clonePool = []);
    let r = pool.find((x) => !x.busy);
    if (!r) {
      if (pool.length >= 4) return null;
      const o = owner.rig.o;
      const look = { skin: ghostCol(o.skin), robe: ghostCol(o.robe), trim: 0xb8a4ff, pants: ghostCol(o.pants), hair: ghostCol(o.hair), style: o.style };
      const rig = new G.Rig(look);
      r = { rig, anim: new G.Animator(rig, owner.el) };
      pool.push(r);
    }
    r.busy = true;
    G.scene.add(r.rig.root); G.scene.add(r.rig.fxGroup);
    r.rig.setVisible(true); r.rig.resetChains(); r.anim.stop(0);
    return r;
  }
  // prepara os clones antes da luta (o primeiro desenho de um boneco novo trava o PC sem placa de vídeo)
  G.smokePrewarm = (f) => {
    if (!f || f.el !== 'smoke' || !G.renderer) return;
    const n = low() ? 3 : 4, got = [];
    for (let i = 0; i < n; i++) { const r = getRig(f); if (!r) break; got.push(r); r.rig.root.position.set(i, -60, 0); }
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    for (const r of got) { r.busy = false; G.scene.remove(r.rig.root); G.scene.remove(r.rig.fxGroup); }
  };
  let strikeClip = null, throwClip = null;
  class SmokeClone {
    constructor(o) {
      Object.assign(this, { kind: 'rush', life: 4, spd: 10, dmg: 24, kb: 8, delay: 0 }, o);
      this.pos = this.pos.clone(); this.vel = new T.Vector3(); this.state = 'wait'; this.st = 0;
      this.slot = getRig(this.owner);
      if (!strikeClip) {
        strikeClip = G.makeClip([[0, 'sStance'], [0.08, 'sWindup', 'out'], [0.16, 'sLunge', 'snap'], [0.4, 'sStance', 'sine']], { out: 0.2 });
        throwClip = G.makeClip([[0, 'sStance'], [0.1, 'sWindup', 'out'], [0.2, 'sThrow', 'snap'], [0.45, 'sStance', 'sine']], { out: 0.2 });
      }
      if (this.slot) { this.slot.rig.setVisible(false); this.slot.rig.root.position.copy(this.pos); }
    }
    get opp() { return this.owner.opp; }
    poof(big) { if (this.gone) return; this.gone = true; poof(this.pos.clone().setY(1), big ? 26 : 18, { size: big ? 1.2 : 0.9 }); }
    update(dt) {
      this.t += dt;
      if (!this.slot) return false;
      const rig = this.slot.rig, an = this.slot.anim, o = this.opp, c = this.owner;
      if (this.gone || c.state === 'dead') { this.poof(); return false; }
      if (this.state === 'wait') {
        if (this.t < this.delay) return true;
        this.state = 'live'; this.st = 0; rig.setVisible(true); rig.setFade(0.55);
        poof(this.pos.clone().setY(1), 16, { size: 0.8 });
        this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      }
      this.st += dt;
      const d = tv.copy(o.pos).sub(this.pos).setY(0), dist = d.length();
      let speed = 0;
      this.yaw += G.angDiff(this.yaw, Math.atan2(d.x, d.z)) * Math.min(1, dt * 10);
      if (this.state === 'live') {
        if (this.kind === 'rush' || this.kind === 'bomb') {
          if (dist > (this.kind === 'bomb' ? 1.6 : 1.4)) { d.normalize(); this.pos.addScaledVector(d, this.spd * dt); speed = this.spd; }
          else if (this.kind === 'bomb') { this.explode(); return false; }
          else { this.state = 'strike'; this.st = 0; an.play(strikeClip, { fade: 0.05 }); }
        } else if (this.kind === 'mirror') { // copia: lança uma bola de fumaça e some
          if (this.st > 0.15) { this.state = 'throw'; this.st = 0; an.play(throwClip, { fade: 0.05 }); }
        } else if (this.kind === 'decoy') { // isca: anda de lado e espera o inimigo chegar perto
          const side = new T.Vector3(-d.z, 0, d.x).normalize();
          this.pos.addScaledVector(side, Math.sin(this.st * 1.7) * 2.2 * dt); speed = Math.abs(Math.cos(this.st * 1.7)) * 2.2;
          if (dist < 1.3) { G.smokeBlind(o, 1.2); this.explode(true); return false; }
        }
      } else if (this.state === 'strike' && this.st >= 0.16 && !this.struck) {
        this.struck = true;
        const pt = this.pos.clone().add(G.fwd(this.yaw).multiplyScalar(1)).setY(1.1);
        FX.smoke(pt, 6, { dir: G.fwd(this.yaw).multiplyScalar(3), size: 0.5, spark: 3 });
        FX.arc(this.pos, 1.1, 0, 1.8, 1.1, { th: 0.05, life: 0.25, alpha: 0.4, color: 0xb4a8e0 });
        if (G.bodyDist(o, pt) < 1.2) G.hit(o, { src: c, dmg: this.dmg, kb: this.kb, up: this.up || 2, stun: 0.45, el: 'smoke', dir: G.fwd(this.yaw), pos: pt, heavy: this.heavy });
        G.SFX.play('whoosh', 0.4);
      } else if (this.state === 'strike' && this.st > 0.4) { this.poof(); return false; }
      else if (this.state === 'throw' && this.st >= 0.2 && !this.struck) {
        this.struck = true;
        const k = G.KIND.smoke, start = this.pos.clone().add(G.fwd(this.yaw).multiplyScalar(0.8)).setY(1.25);
        const g = new T.Group(); const m = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: 0x6a6674, transparent: true, opacity: 0.55, depthWrite: false })); m.scale.setScalar(0.35); g.add(m);
        const pr = new G.Proj({ mesh: g, owner: c, el: 'smoke', phase: 'fly', pos: start, spd: 24, dmg: this.dmg, kb: 8, up: 2, r: 0.35, life: 2, spinV: new T.Vector3(), clash: true });
        pr.r0 = pr.r; pr.trail = (q) => FX.smoke(q.pos, 2, { spread: 0.15, size: 0.6, up: 0.2, life: 0.6 });
        pr.onDie = (q) => { FX.smoke(q.pos, 10, { spread: 1, size: 0.8, spark: 3 }); G.SFX.play('poof', 0.4); };
        pr.launch(); G.W.add(pr); G.SFX.play(k.sfx, 0.5);
      } else if (this.state === 'throw' && this.st > 0.45) { this.poof(); return false; }
      // projéteis do inimigo acertam o clone e ele se desfaz
      for (const e of G.W.ents) if (e instanceof G.Proj && e.owner === o && e.phase === 'fly' && !e.dead && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 0.7 + e.r && e.pos.y < 2.2) { e.die(); this.poof(); return false; }
      if (this.st > this.life) { if (this.kind === 'bomb') this.explode(); else this.poof(); return false; }
      inArena(this.pos);
      rig.root.position.copy(this.pos); rig.root.rotation.y = this.yaw;
      an.update(dt, { speed, fx: 1, sx: 0, grounded: true, vy: 0, block: false, ax: 0, az: 0 });
      rig.secondary(dt, tv.set(0, 2, 0));
      if ((this._ft = (this._ft || 0) - dt) <= 0) { this._ft = 0.5; rig.setFade(0.55); }
      if ((this._pt = (this._pt || 0) - dt) <= 0) { this._pt = low() ? 0.15 : 0.06; FX.smoke(this.pos.clone().setY(G.rand(0.1, 1.6)), 1, { size: 0.5, spread: 0.2, alpha: 0.35, up: 0.6 }); }
      return true;
    }
    explode(small) {
      this.gone = true;
      G.explode(this.owner, this.pos.clone().setY(0.9), small ? 1.4 : 2.2, small ? this.dmg * 0.6 : this.dmg, G.KIND.smoke, { kb: 10, up: 5, blind: 1.2 });
      FX.smoke(this.pos.clone().setY(1), low() ? 10 : 28, { spread: 2, size: 1.2, dark: true, spark: 8 });
    }
    cleanup() {
      if (!this.slot) return;
      const r = this.slot; r.busy = false; r.rig.setVisible(false); r.anim.stop(0);
      G.scene.remove(r.rig.root); G.scene.remove(r.rig.fxGroup);
    }
  }
  G.SmokeClone = SmokeClone;
  A.clone = (c, p) => {
    const o = c.opp, n = Math.min(p.n || 1, low() ? 3 : 4);
    for (let i = 0; i < n; i++) {
      let pos;
      if (p.around) { const a = (i / n) * 6.283 + G.rand(-0.3, 0.3); pos = o.pos.clone().add(new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.rad || 4.5)); }
      else if (p.kind === 'mirror') pos = c.pos.clone().addScaledVector(c.rightV, (i % 2 ? -1 : 1) * (1.8 + Math.floor(i / 2))).addScaledVector(c.fwdV, -0.4);
      else pos = c.pos.clone().addScaledVector(c.rightV, n > 1 ? (i - (n - 1) / 2) * 1.6 : (p.side || 1.2)).addScaledVector(c.fwdV, 0.4);
      pos.y = 0; inArena(pos);
      G.W.add(new SmokeClone(Object.assign({ owner: c, pos, yaw: c.yaw }, p, { delay: (p.delay || 0) + i * (p.gap || 0) })));
    }
    G.SFX.play('poof', 0.6);
  };

  // ---------- SUPREMA: mil sombras (vira fumaça e bate de todos os lados) ----------
  A.shadowFlurry = (c, p) => {
    const n = p.n || 7, gap = p.gap || 0.16, o = c.opp;
    c.inv = Math.max(c.inv, n * gap + 0.4);
    c.hidden = true; c.rig.setVisible(false);
    for (let i = 0; i < n; i++) G.W.later(i * gap, () => {
      if (c.state !== 'move') return;
      const a = (i / n) * Math.PI * 2 + G.rand(-0.4, 0.4);
      FX.smoke(c.pos.clone().setY(1), low() ? 4 : 10, { spread: 1, size: 0.9, dark: true });
      c.pos.copy(o.pos).add(new T.Vector3(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5)); c.pos.y = Math.max(0, o.pos.y);
      inArena(c.pos); A.face(c);
      const last = i === n - 1;
      if (last) { c.hidden = false; c.rig.setVisible(true); c.rig.resetChains(); }
      FX.smoke(c.pos.clone().setY(1), low() ? 4 : 10, { spread: 0.8, size: 0.9, spark: 4 });
      FX.streak(c.pos.clone().setY(1), G.fwd(c.yaw), 4, { speed: 10, life: 0.3, color: 0xb8a4ff });
      FX.arc(c.pos, 1.3, 0, 2.5, 1.1, { life: 0.3, color: 0xb4a8e0 });
      G.hit(o, { src: c, dmg: last ? (p.fin || 50) : (p.dmg || 14), kb: last ? 16 : 0.5, up: last ? 9 : 2.5, heavy: last, stun: 0.5, el: 'smoke', ub: true, dir: G.fwd(c.yaw) });
      G.SFX.play(last ? 'poof' : 'whoosh', 0.6);
      if (last) { G.explode(c, o.pos.clone().setY(1), 2.6, 20, G.KIND.smoke, { kb: 12, up: 6, blind: 2 }); FX.shake(0.6); }
    }, c);
  };
})();
