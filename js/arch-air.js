// Arquétipos de AR
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3();
  const sphG = new T.SphereGeometry(1, 16, 12);
  const torG = new T.TorusGeometry(1, 0.08, 6, 28);

  // bola de ar com anéis girando
  function airBall(r) {
    const g = new T.Group();
    const core = new T.Mesh(sphG, FX.airMat(0.22)); core.scale.setScalar(r); g.add(core);
    const r1 = new T.Mesh(torG, FX.airMat(0.5)); r1.scale.setScalar(r * 1.05); g.add(r1);
    const r2 = new T.Mesh(torG, FX.airMat(0.4)); r2.scale.setScalar(r * 0.8); r2.rotation.x = Math.PI / 2; g.add(r2);
    g.userData.rings = [r1, r2];
    return g;
  }
  const windTrail = (pr, dt) => {
    if (Math.random() < 0.8) FX.wind(pr.pos, 1, { size: pr.r * 0.9, alpha: 0.3, spread: 0.3 });
    if (Math.random() < 0.12) FX.streak(pr.pos.clone(), pr.vel.clone().multiplyScalar(-1), 1.5, { speed: 3, life: 0.25 });
    const rs = pr.mesh.userData.rings;
    if (rs) { rs[0].rotation.y += dt * 14; rs[1].rotation.z += dt * 18; }
  };

  // rajada de ar (n bolas, carregar, crescer)
  A.blast = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const r = p.size || 0.45;
      const side = n > 1 && !p.seq ? (i - (n - 1) / 2) * (p.sep || 0.5) : 0;
      const hand = p.hand === 'both' ? 'C' : p.hand || (i % 2 ? 'L' : 'R');
      const start = hand === 'C' ? c.front(0.9, 1.25, side) : c.handPos(hand).add(c.fwdV.multiplyScalar(0.35));
      const m = airBall(r);
      const charge = p.charge || 0;
      const pr = new G.Proj({
        mesh: m, owner: c, el: 'air', phase: charge || p.gap ? 'hold' : 'fly', pos: start.clone(), holdT: charge + i * (p.gap || 0),
        follow: new T.Vector3(-side, 1.25, 0.9), spd: p.spd || 26, dmg: p.dmg || 35, kb: p.kb != null ? p.kb : 10, up: p.up || 1.5, heavy: p.heavy, stun: p.stun,
        ang: p.spread ? (i - (n - 1) / 2) * p.spread : 0, home: p.home || 0, pierce: p.pierce, r, lead: p.lead != null ? p.lead : 0.2, trail: windTrail, spinV: new T.Vector3(0, 0, 0), life: p.life || 2.5, ub: p.ub, accel: p.accel || 0,
      });
      pr.ht = pr.holdT;
      if (p.grow) { const g0 = r; pr.vis = (q) => { const s = 1 + q.t * p.grow; q.mesh.scale.setScalar(s); q.r = g0 * s; }; }
      if (charge) { const base = pr.vis; pr.vis = (q, dt) => { if (base) base(q, dt); if (q.phase === 'hold') { q.mesh.scale.setScalar(Math.min(1, 0.2 + q.t / charge)); FX.swirl(q.pos.clone().setY(q.pos.y - 0.4), r * 2.5, 0.8, 1, { w: 12, size: 0.25, rv: -2 }); } }; }
      if (pr.phase === 'fly') pr.launch(); else pr.ht = pr.holdT;
      G.W.add(pr);
    }
    FX.wind(c.front(0.9, 1.2), 10, { dir: c.fwdV.multiplyScalar(8), size: 0.4 });
    G.SFX.play('gust', 0.7);
  };

  // lâmina de ar em crescente
  function bladeMesh(r, vert) {
    const g = new T.TorusGeometry(r, 0.06, 4, 20, Math.PI * 0.9);
    g.rotateZ(Math.PI * 0.05);
    const m = new T.Mesh(g, FX.airMat(0.75, 0xf4fdff));
    const grp = new T.Group(); grp.add(m);
    m.rotation.x = vert ? 0 : Math.PI / 2; m.rotation.z = vert ? Math.PI / 2 + Math.PI * 0.05 : 0;
    m.position.z = -r * 0.5;
    return grp;
  }
  A.blade = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const r = p.size || 0.9;
      const m = bladeMesh(r, p.vert);
      const start = c.front(0.9, p.y || 1.15, n > 1 && !p.spread ? (i - (n - 1) / 2) * 0.5 : 0);
      const pr = new G.Proj({ mesh: m, owner: c, el: 'air', phase: p.gap ? 'hold' : 'fly', pos: start, holdT: i * (p.gap || 0), follow: new T.Vector3(0, p.y || 1.15, 0.9), spd: p.spd || 34, dmg: p.dmg || 30, kb: p.kb || 3, up: p.up || 0, pierce: p.pierce !== false, r: r * 0.7, ang: p.spread ? (i - (n - 1) / 2) * p.spread : 0, life: 1.6, spinV: new T.Vector3(), clash: false, home: p.home || 0, stun: 0.3, lead: 0.15 });
      pr.ht = pr.holdT;
      pr.vis = (q) => { if (q.phase === 'fly') q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); else q.mesh.lookAt(q.owner.opp.pos.clone().setY(1.1)); };
      pr.trail = (q) => { if (Math.random() < 0.5) FX.wind(q.pos, 1, { size: 0.3, alpha: 0.35, spread: 0.2 }); };
      if (pr.phase === 'fly') pr.launch();
      G.W.add(pr);
    }
    G.SFX.play('whoosh', 0.9);
  };

  // tornado (área que anda)
  function tornadoMeshes(h, r) {
    const g = new T.Group();
    const rings = [];
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const m = new T.Mesh(torG, FX.airMat(0.32 - k * 0.12));
      const rr = r * (0.25 + k * 0.95);
      m.scale.set(rr, rr, rr * 2.5); m.rotation.x = Math.PI / 2; m.position.y = k * h;
      g.add(m); rings.push(m);
    }
    const core = new T.Mesh(new T.ConeGeometry(r * 1.1, h, 16, 1, true), FX.airMat(0.12)); core.rotation.x = Math.PI; core.position.y = h / 2; g.add(core);
    g.userData.rings = rings; g.userData.core = core;
    return g;
  }
  A.tornado = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const h = p.h || 4, r = p.r || 1.3;
      const dir = c.aimPos(0.2).sub(c.pos).setY(0).normalize().applyAxisAngle(Y, n > 1 ? (i - (n - 1) / 2) * (p.spread || 0.5) : 0);
      const pos = p.at === 'target' ? c.aimPos(0.3).setY(0) : c.pos.clone().addScaledVector(dir, 1.6).setY(0);
      const g = tornadoMeshes(h, r);
      G.scene.add(g);
      const area = new G.Area({ owner: c, pos, r: r * 1.15, h, dur: p.dur || 3, tickT: 0.3, dmg: p.dmg || 10, pull: p.pull != null ? p.pull : 3, lift: p.lift != null ? p.lift : 6, el: 'air', vel: p.spd === 0 ? null : dir.multiplyScalar(p.spd || 6), home: p.home || 0.6, major: false, kb: 1 });
      area.meshes = [g];
      let acc = 0;
      area.vis = (a, dt) => {
        g.position.copy(a.pos);
        const life = Math.min(1, a.t * 3, (a.dur - a.t) * 2.5);
        g.scale.set(life, Math.max(0.05, life), life);
        g.userData.rings.forEach((m, k) => { m.rotation.z += dt * (8 + k); m.position.x = Math.sin(a.t * 5 + k * 0.7) * 0.18 * k / 8; });
        g.userData.core.rotation.y += dt * 10;
        acc += dt;
        if (acc > 0.035) { acc = 0; FX.swirl(a.pos, r, h, 3, { w: 10, dust: 1, size: 0.4 }); }
        if (Math.random() < 0.05) G.SFX.play('wind', 0.3);
      };
      G.W.add(area);
    }
    G.SFX.play('wind');
  };

  // vórtice que suga
  A.vortex = (c, p) => {
    const pos = p.at === 'self' ? c.pos.clone().setY(0) : c.aimPos(0.3).setY(0);
    const r = p.r || 3.5;
    const disk = new T.Mesh(new T.RingGeometry(0.2, 1, 40, 1), FX.airMat(0.25));
    disk.rotation.x = -Math.PI / 2; disk.position.copy(pos).setY(0.1); disk.scale.setScalar(r); G.scene.add(disk);
    const area = new G.Area({ owner: c, pos, r, h: 3, dur: p.dur || 2.4, tickT: 0.35, dmg: p.dmg || 8, pull: p.pull || 9, el: 'air', kb: 0 });
    area.meshes = [disk];
    let acc = 0;
    area.vis = (a, dt) => {
      disk.rotation.z += dt * 6;
      acc += dt; if (acc > 0.03) { acc = 0; FX.swirl(pos, r, 0.8, 4, { w: 7, up: 0.3, rv: -r * 1.2, size: 0.35, alpha: 0.4 }); }
    };
    area.onEnd = (a) => { if (p.burst) { const o = c.opp; if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < r) G.hit(o, { src: c, dmg: p.burst, kb: 12, up: 8, heavy: true, el: 'air', dir: tv.copy(o.pos).sub(pos).setY(0).clone() }); FX.ring(pos.clone().setY(1), 0.5, r * 1.6, 0.4); FX.wind(pos.clone().setY(1), 30, { spread: 8 }); G.SFX.play('gust'); } };
    G.W.add(area); G.SFX.play('wind');
  };

  // escudo esférico que reflete
  A.shield = (c, p) => {
    const m = airBall(1.3);
    m.children[0].material.opacity = 0.15;
    G.scene.add(m);
    c.addBuff('reflect', p.t || 1.2, {
      tick: (f, dt) => { m.position.copy(f.pos).setY(f.pos.y + 1.0); m.rotation.y += dt * 9; m.rotation.x += dt * 4; if (Math.random() < 0.5) FX.swirl(f.pos, 1.3, 2, 1, { w: 14, size: 0.3 }); },
      end: () => { G.scene.remove(m); FX.wind(c.pos.clone().setY(1), 20, { spread: 5 }); },
    });
    if (p.push) { G.coneHit(c, 3.2, 9, { dmg: p.push, kb: 14, up: 4 }); FX.ring(c.pos.clone().setY(1), 0.5, 3.5, 0.35); }
    G.SFX.play('gust');
  };

  // rajada em cone (empurrão)
  A.gust = (c, p) => {
    const range = p.range || 7, ang = p.ang || 0.6;
    G.coneHit(c, range, ang, { dmg: p.dmg || 18, kb: p.kb || 18, up: p.up || 3, stun: 0.5, el: 'air', heavy: p.heavy });
    const fw = c.fwdV;
    for (let i = 0; i < (p.lines || 14); i++) {
      const d = fw.clone().applyAxisAngle(Y, G.rand(-ang, ang));
      FX.streak(c.front(0.8, G.rand(0.4, 2.0)), d, G.rand(1.5, 3), { speed: range * 2.2, life: 0.4 });
    }
    for (let i = 0; i < 3; i++) FX.arc(c.front(1 + i * 1.6, 0), 0.6 + i * 0.7, -ang, ang, 1.1, { life: 0.35 + i * 0.05, spin: 0, grow: 0.5, tilt: 0 });
    FX.wind(c.front(1, 1.1), 24, { dir: fw.clone().multiplyScalar(range * 2), spread: 2.5, size: 0.55 });
    // sopra rochas e projéteis inimigos
    for (const e of G.W.ents) if (e instanceof G.Proj && e.owner !== c && e.phase === 'fly' && e.pos.distanceTo(c.pos) < range) { e.owner = c; e.vel.copy(fw).multiplyScalar(e.vel.length()).setY(1); e.hitSet.clear(); }
    G.SFX.play('gust'); FX.shake(0.2);
  };

  // anel de ar que se expande (acerta no ar também)
  A.ring = (c, p) => {
    const ctr = c.pos.clone().setY(0);
    const rg = new G.Ring({ owner: c, c: ctr, r0: 0.5, r1: p.r1 || 7, spd: p.spd || 18, w: 1.0, dmg: p.dmg || 30, kb: p.kb || 12, up: p.up || 5, ground: false, el: 'air', stun: 0.5 });
    G.W.add(rg);
    for (let k = 0; k < (p.layers || 2); k++) FX.ring(ctr.clone().setY(0.6 + k * 0.7), 0.5, p.r1 || 7, (p.r1 || 7) / (p.spd || 18), { alpha: 0.5 });
    FX.swirl(ctr, 2, 1.5, 20, { w: 12, rv: 10, size: 0.4 });
    G.SFX.play('gust');
  };

  // coluna de ar que levanta o inimigo
  A.uplift = (c, p) => {
    const pos = c.aimPos(0.25).setY(0);
    FX.marker(pos, 1.3, p.delay || 0.25, 0x2a6070);
    G.W.later(p.delay || 0.25, () => {
      const o = c.opp;
      FX.swirl(pos, 1.2, 5, 40, { w: 12, up: 9, size: 0.45, dust: 8 });
      FX.ring(pos.clone().setY(0.1), 0.3, 2.2, 0.4);
      for (let i = 0; i < 6; i++) FX.streak(pos.clone().add(new T.Vector3(G.rand(-0.8, 0.8), 0.2, G.rand(-0.8, 0.8))), Y, 3, { speed: 14, life: 0.45 });
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < (p.r || 1.6)) G.hit(o, { src: c, dmg: p.dmg || 30, kb: 1, up: p.up || 14, heavy: true, el: 'air', ub: p.ub, dir: c.fwdV });
      G.SFX.play('gust');
    });
  };

  // pressão de cima: esmaga o inimigo no chão
  A.downdraft = (c, p) => {
    const pos = c.aimPos(0.3).setY(0);
    const r = p.r || 2;
    FX.marker(pos, r, p.delay || 0.35, 0x204858);
    for (let i = 0; i < 4; i++) G.W.later(i * 0.07, () => FX.ring(pos.clone().setY(8 - i * 1.5), r * 1.2, r * 0.6, 0.35));
    G.W.later(p.delay || 0.35, () => {
      const o = c.opp;
      FX.ring(pos.clone().setY(0.1), 0.5, r * 2, 0.4); FX.wind(pos.clone().setY(0.3), 30, { spread: 7, size: 0.5 }); FX.dust(pos, 14, { spread: 2.5, color: 0xc8b89c }); FX.shake(0.45);
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < r + 0.3) {
        o.vel.y = Math.min(o.vel.y, -20);
        G.hit(o, { src: c, dmg: p.dmg || 50, kb: 0.5, up: 0, stun: p.stun || 1.0, el: 'air', ub: true, heavy: p.heavy });
      }
      G.SFX.play('heavy');
    });
  };

  // orbes espirais teleguiados
  A.spiral = (c, p) => {
    const n = p.n || 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const off = new T.Vector3(Math.cos(a) * 1.0, 1.3 + Math.sin(a) * 0.5, 0.3);
      const m = airBall(p.size || 0.22);
      const pr = new G.Proj({ mesh: m, owner: c, el: 'air', phase: 'hold', pos: c.pos.clone().add(off), holdT: (p.wait || 0.3) + i * (p.gap || 0.1), follow: off, spd: p.spd || 17, home: p.home || 3, dmg: p.dmg || 14, kb: 4, up: 1, r: (p.size || 0.22) + 0.1, trail: windTrail, spinV: new T.Vector3(), life: 3, stun: 0.25 });
      pr.ht = pr.holdT;
      G.W.add(pr);
    }
    G.SFX.play('wind', 0.6);
  };

  // bola de ar sob os pés (velocidade)
  A.scooter = (c, p) => {
    const m = airBall(0.55); G.scene.add(m);
    let cd = 0;
    c.addBuff('speed', p.t || 4, {
      mult: p.mult || 1.75,
      tick: (f, dt) => {
        m.position.copy(f.pos).setY(f.pos.y + 0.35); m.rotation.x += dt * 15; m.rotation.y += dt * 4;
        if (Math.random() < 0.4) FX.wind(f.pos.clone().setY(0.3), 1, { size: 0.4 });
        cd -= dt;
        const o = f.opp;
        if (cd <= 0 && G.bodyDist(o, f.pos.clone().setY(0.6)) < 1.0 && Math.hypot(f.vel.x, f.vel.z) > 4) { cd = 0.8; G.hit(o, { src: f, dmg: p.dmg || 20, kb: 8, up: 3, el: 'air', dir: f.vel.clone() }); }
      },
      end: () => { G.scene.remove(m); FX.wind(c.pos.clone().setY(0.4), 12, { spread: 3 }); },
    });
    G.SFX.play('whoosh');
  };

  // ciclone em volta do dobrador
  A.cyclone = (c, p) => {
    const r = p.r || 2.6;
    const g = tornadoMeshes(2.4, r * 0.8); G.scene.add(g);
    const area = new G.Area({ owner: c, pos: c.pos.clone(), follow: c, r, h: 3, dur: p.dur || 2, tickT: 0.25, dmg: p.dmg || 12, push: p.push != null ? p.push : 5, el: 'air', kb: 2 });
    area.meshes = [g];
    area.vis = (a, dt) => {
      g.position.copy(c.pos);
      const life = Math.min(1, a.t * 4, (a.dur - a.t) * 3);
      g.scale.set(life, life, life);
      g.userData.rings.forEach((m, k) => (m.rotation.z += dt * (12 + k)));
      if (Math.random() < 0.6) FX.swirl(c.pos, r, 2.4, 2, { w: 12, size: 0.4 });
    };
    // reflete projéteis enquanto gira
    c.addBuff('reflect', p.dur || 2);
    G.W.add(area); G.SFX.play('wind');
  };

  // puxão de vácuo: puxa o inimigo até você
  A.vacuum = (c, p) => {
    const o = c.opp;
    const d = c.pos.clone().sub(o.pos).setY(0);
    const dist = d.length();
    for (let i = 0; i < 10; i++) FX.streak(o.pos.clone().setY(G.rand(0.3, 2)).add(new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1))), d, 2, { speed: dist * 2, life: 0.4 });
    G.SFX.play('gust');
    if (dist > (p.range || 12) || o.inv > 0 || o.hidden) return;
    if (o.state === 'block') { o.vel.addScaledVector(d.normalize(), 4); return; }
    // o alvo vai mudar de lugar: a mira volta a seguir o inimigo (senão a próxima parte do golpe cai no lugar antigo)
    if (c.aim) { c.aim = null; if (c.isP) G.Gesture.aimMarker(null); }
    o.endMove(true); o.state = 'hit'; o.stun = 0.45;
    o.vel.copy(d.normalize().multiplyScalar(Math.max(0, dist - 1.3) * 5)); o.vel.y = 2.5; o.grounded = false;
    o.anim.play(G.CLIPS.hitLight);
  };

  // empurra o próprio dobrador (recuo)
  A.recoil = (c, p) => { const f = c.fwdV.multiplyScalar(-(p.f || 10)); c.vel.x = f.x; c.vel.z = f.z; if (p.vy) { c.vel.y = p.vy; c.grounded = false; } };

  // olho do furacão (suprema)
  A.hurricane = (c, p) => {
    A.tornado(c, { at: 'target', spd: 0, r: p.r || 2.6, h: 8, dur: p.dur || 3.5, dmg: p.dmg || 14, pull: 7, lift: 9 });
    G.W.later(p.dur || 3.5, () => {
      const o = c.opp;
      if (o.pos.y > 0.5 || o.state === 'hit') G.hit(o, { src: c, dmg: p.fin || 80, kb: 14, up: -4, heavy: true, el: 'air', ub: true });
    });
  };

  // golpes múltiplos teleportando (suprema)
  A.flurry = (c, p) => {
    const n = p.n || 6;
    const o = c.opp;
    c.inv = Math.max(c.inv, n * (p.gap || 0.14) + 0.3);
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.14), () => {
      if (c.state !== 'move') return;
      const a = (i / n) * Math.PI * 2 + G.rand(-0.3, 0.3);
      FX.wind(c.pos.clone().setY(1), 10, { spread: 3 });
      c.pos.copy(o.pos).add(new T.Vector3(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4)); c.pos.y = Math.max(0, o.pos.y);
      c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      FX.streak(c.pos.clone().setY(1), G.fwd(c.yaw), 4, { speed: 10, life: 0.3 });
      FX.arc(c.pos, 1.3, 0, 2.5, 1.1, { life: 0.3 });
      G.hit(o, { src: c, dmg: p.dmg || 16, kb: i === n - 1 ? 16 : 0.5, up: i === n - 1 ? 9 : 2.5, heavy: i === n - 1, stun: 0.5, el: 'air', ub: true, dir: G.fwd(c.yaw) });
      o.vel.set(0, i === n - 1 ? o.vel.y : 2.5, 0); o.grounded = false;
    }, c);
  };
})();
