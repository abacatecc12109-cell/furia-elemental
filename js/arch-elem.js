// Arquétipos de FOGO e ÁGUA. Cada um recebe p.kind: fire, blue (fogo azul), water, ice, steam
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3();
  const sphG = new T.SphereGeometry(1, 14, 10); sphG.userData.keep = true;

  const KIND = {
    fire: { el: 'fire', col: 0xff8a2a, core: 0xfff0a0, sfx: 'fire' },
    blue: { el: 'fire', col: 0x3a7aff, core: 0xeaf6ff, sfx: 'fire', blue: true },
    water: { el: 'water', col: 0x4ab0ff, core: 0xbfefff, sfx: 'splash' },
    ice: { el: 'water', col: 0xcfeeff, core: 0xffffff, sfx: 'ice', ice: true },
    steam: { el: 'water', col: 0xf2f8fa, core: 0xffffff, sfx: 'fire', steam: true },
    smoke: { el: 'smoke', col: 0xa89ccc, core: 0xd8d0f0, sfx: 'smoke', smoke: true },
    soot: { el: 'smoke', col: 0x5a5060, core: 0xff9a4a, sfx: 'smoke', smoke: true, dark: true },
    sun: { el: 'fire', col: 0xffb020, core: 0xfffbe0, sfx: 'fire', sun: true },        // respiração do sol / orgulho solar
    black: { el: 'fire', col: 0x2a0a3a, core: 0x9a3aff, sfx: 'fire', black: true },    // chamas negras (não se apagam)
  };
  const K = (p, c) => KIND[p.kind] || KIND[c.el === 'water' ? 'water' : c.el === 'smoke' ? 'smoke' : 'fire'];
  G.KIND = KIND;

  const waterMat = new T.MeshStandardMaterial({ color: 0x3a9ae0, transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.1, emissive: 0x0a3050 });
  const iceMat = new T.MeshStandardMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.88, roughness: 0.2, flatShading: true, emissive: 0x204050 });
  G.iceMat = iceMat; G.waterMat = waterMat;

  // ---------- malhas ----------
  function ballMesh(k, r) {
    const g = new T.Group();
    if (k.black) { // chama negra: casca escura (sem brilho aditivo) e um miolo violeta
      const m = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: 0x0a0410, transparent: true, opacity: 0.85, depthWrite: false })); m.scale.setScalar(r); g.add(m);
      const core = new T.Mesh(sphG, FX.airMat(0.8, k.core)); core.scale.setScalar(r * 0.45); g.add(core);
      g.userData.out = m;
    } else if (k.el === 'fire') {
      const core = new T.Mesh(sphG, FX.airMat(0.95, k.core)); core.scale.setScalar(r * 0.55); g.add(core);
      const out = new T.Mesh(sphG, FX.airMat(0.45, k.col)); out.scale.setScalar(r); g.add(out);
      g.userData.out = out;
    } else if (k.ice) {
      const geo = new T.ConeGeometry(r * 0.45, r * 3, 6); geo.rotateX(Math.PI / 2);
      g.add(new T.Mesh(geo, iceMat)); g.userData.spear = true;
    } else if (k.steam) {
      const m = new T.Mesh(sphG, FX.airMat(0.3, 0xffffff)); m.scale.setScalar(r); g.add(m);
    } else if (k.smoke) { // bola de fumaça: casca cinza e um miolo de energia
      const m = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: k.dark ? 0x2e2a32 : 0x6a6674, transparent: true, opacity: 0.55, depthWrite: false })); m.scale.setScalar(r); g.add(m);
      const core = new T.Mesh(sphG, FX.airMat(0.7, k.dark ? 0xff8a3a : 0xb8a4ff)); core.scale.setScalar(r * 0.4); g.add(core);
    } else {
      const m = new T.Mesh(sphG, waterMat); m.scale.setScalar(r); g.add(m);
      const hl = new T.Mesh(sphG, FX.airMat(0.25, 0xdff6ff)); hl.scale.setScalar(r * 1.08); g.add(hl);
    }
    return g;
  }
  function bladeMesh(k, r, vert) {
    const geo = new T.TorusGeometry(r, k.el === 'water' ? 0.1 : 0.08, 5, 20, Math.PI * 0.9);
    const m = new T.Mesh(geo, k.smoke ? new T.MeshBasicMaterial({ color: k.dark ? 0x2e2a32 : 0x5e5a68, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }) : k.el === 'water' && !k.ice && !k.steam ? waterMat : k.ice ? iceMat : FX.airMat(0.85, k.col));
    const grp = new T.Group(); grp.add(m);
    m.rotation.x = vert ? 0 : Math.PI / 2; m.rotation.z = vert ? Math.PI / 2 + Math.PI * 0.05 : 0;
    m.position.z = -r * 0.5;
    return grp;
  }
  const trailFn = (k) => (pr) => {
    if (k.black) { FX.smoke(pr.pos, 2, { spread: pr.r * 0.5, size: 0.4 + pr.r0 * 0.8, up: 1.2, life: 0.6, color: 0x0c0412, alpha: 0.8 }); if (Math.random() < 0.4) FX.glow(pr.pos, 1, { color: 0x9a3aff, size: 0.2, speed: 1 }); }
    else if (k.el === 'fire') {
      FX.flame(pr.pos, pr.r > 0.6 ? 3 : 2, { spread: pr.r * 0.6, size: 0.3 + pr.r0 * 0.8, up: 1, blue: k.blue, life: 0.8 });
      const o = pr.mesh.userData.out; if (o) o.scale.setScalar(pr.r0 * (1 + Math.sin(pr.t * 40) * 0.1));
    } else if (k.ice) { if (Math.random() < 0.6) FX.glow(pr.pos, 1, { color: 0xeafaff, size: 0.2, speed: 0.5 }); }
    else if (k.steam) FX.wind(pr.pos, 2, { size: pr.r, alpha: 0.35, color: 0xffffff });
    else if (k.smoke) FX.smoke(pr.pos, pr.r > 0.6 ? 3 : 2, { spread: pr.r * 0.4, size: 0.35 + pr.r0 * 0.9, up: 0.3, life: 0.7, dark: k.dark });
    else if (Math.random() < 0.7) FX.splash(pr.pos, 1, { speed: 1.5, size: 0.2 + pr.r0 * 0.3, noGlow: true });
  };
  function burst(k, pos, r) {
    if (k.black) { FX.smoke(pos, 8 + Math.round(r * 12), { spread: 1 + r * 1.5, size: 0.7 + r * 0.4, up: 2, color: 0x0c0412, alpha: 0.85 }); FX.glow(pos, 6, { color: 0x9a3aff, speed: 3 }); }
    else if (k.el === 'fire') { FX.flame(pos, 10 + Math.round(r * 20), { spread: 1 + r * 2, size: 0.5 + r * 0.5, blue: k.blue, smoke: 3 }); FX.flash(pos, k.blue ? 0x8ab8ff : 0xff9a3a, 0.8 + r * 2, 0.18); }
    else if (k.ice) FX.splash(pos, 12, { ice: true, speed: 4 });
    else if (k.steam) FX.wind(pos, 14, { spread: 3, color: 0xffffff, size: 0.6 });
    else if (k.smoke) { FX.smoke(pos, 10 + Math.round(r * 16), { spread: 1 + r * 2, size: 0.8 + r * 0.4, dark: k.dark, spark: 4 }); FX.ring(pos.clone().setY(Math.max(0.05, pos.y)), 0.2, 1 + r * 2, 0.35, { color: k.col, alpha: 0.4 }); }
    else { FX.splash(pos, 12 + Math.round(r * 16), { speed: 3 + r * 3, size: 0.3 + r * 0.2 }); FX.ring(pos.clone().setY(Math.max(0.05, pos.y)), 0.2, 1 + r * 2, 0.3, { color: 0x8ad8ff }); }
    G.SFX.play(k.sfx, 0.5);
  }
  // explosão com dano em área
  G.explode = (c, pos, r, dmg, k, o = {}) => {
    const opp = c.opp;
    FX.ring(pos.clone().setY(Math.max(0.1, pos.y)), 0.3, r * 1.3, 0.35, { color: k.col });
    burst(k, pos, r * 0.6); FX.shake(0.2 + r * 0.08);
    G.SFX.play(k.el === 'fire' ? 'boom' : k.smoke ? 'poof' : 'splash', 0.8);
    if (o.blind && opp && G.bodyDist(opp, pos) < r + 0.6) G.smokeBlind && G.smokeBlind(opp, o.blind);
    if (opp && !(o.skip && o.skip.has(opp)) && G.bodyDist(opp, pos) < r + 0.3)
      G.hit(opp, { src: c, dmg, kb: o.kb || 10, up: o.up || 5, heavy: o.heavy, el: k.el, dir: tv.copy(opp.pos).sub(pos).setY(0).clone(), burn: o.burn, chill: o.chill, ub: o.ub });
  };

  // ---------- projéteis: bolas de fogo, bolas d'água, estilhaços de gelo, lâminas ----------
  A.shot = (c, p) => {
    const k = K(p, c), n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const r = p.size || 0.4;
      const side = n > 1 && !p.seq && !p.spread ? (i - (n - 1) / 2) * (p.sep || 0.5) : 0;
      let start, follow;
      if (p.from === 'around') {
        const a = (i / n) * Math.PI * 2;
        follow = new T.Vector3(Math.cos(a) * (p.rad || 1.1), 1.3 + Math.sin(a) * 0.4, 0.2);
        start = follow.clone().applyAxisAngle(Y, c.yaw).add(c.pos);
      } else if (p.from === 'above') {
        follow = new T.Vector3(-side, 2.8, 0.4); start = follow.clone().applyAxisAngle(Y, c.yaw).add(c.pos);
      } else {
        const hand = p.hand === 'both' || p.hand === 'C' ? 'C' : p.hand || (i % 2 ? 'L' : 'R');
        start = hand === 'C' ? c.front(0.9, p.y || 1.25, side) : c.handPos(hand).add(c.fwdV.multiplyScalar(0.35));
        follow = new T.Vector3(-side, p.y || 1.25, 0.9);
      }
      const mesh = p.blade ? bladeMesh(k, r, p.vert) : ballMesh(k, r);
      const wait = (p.charge || 0) + (p.wait || 0) + i * (p.gap || 0);
      const pr = new G.Proj({
        mesh, owner: c, el: k.el, phase: wait > 0 ? 'hold' : 'fly', pos: start.clone(), holdT: wait, follow,
        spd: p.spd || 26, dmg: p.dmg || 30, kb: p.kb != null ? p.kb : 8, up: p.up || 1.5, heavy: p.heavy, stun: p.stun,
        ang: p.spread ? (i - (n - 1) / 2) * p.spread : 0, home: p.home || 0, pierce: p.pierce != null ? p.pierce : !!p.blade,
        r: p.blade ? r * 0.7 : r, lead: p.lead != null ? p.lead : 0.2, spinV: new T.Vector3(), life: p.life || 2.5, ub: p.ub,
        accel: p.accel || 0, grav: p.arc || 0, burn: p.burn, chill: p.chill, clash: !p.blade,
      });
      pr.r0 = pr.r; pr.ht = pr.holdT; pr.trail = trailFn(k);
      const spear = p.blade || mesh.userData.spear;
      pr.vis = (q) => {
        if (spear) { if (q.phase === 'fly') q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); else q.mesh.lookAt(q.owner.opp.pos.clone().setY(1.1)); }
        if (p.charge && q.phase === 'hold') {
          q.mesh.scale.setScalar(Math.min(1, 0.2 + q.t / p.charge));
          if (k.el === 'fire') FX.flame(q.pos, 2, { spread: r * 0.8, size: 0.4 + r * 0.4, blue: k.blue });
          else FX.swirl(q.pos.clone().setY(q.pos.y - r), r * 1.6, r * 2, 2, { w: 10, size: 0.3, color: k.col, alpha: 0.5 });
        } else if (p.grow && q.phase === 'fly') { const s = 1 + q.t * p.grow; q.mesh.scale.setScalar(s); q.r = q.r0 * s; }
      };
      if (p.black || p.leech || p.peace) pr.onHit = (q, o, res) => G.fxOnHit && G.fxOnHit(c, o, res, p);
      pr.onDie = (q) => {
        if (p.boom) G.explode(q.owner, q.pos.clone(), p.boom * (p.grow ? q.r / q.r0 : 1), p.boomDmg || p.dmg * 0.6, k, { skip: q.hitSet, burn: p.burn, kb: 10, up: 5 });
        else burst(k, q.pos, q.r);
      };
      if (pr.phase === 'fly') pr.launch();
      G.W.add(pr);
    }
    if (k.el === 'fire') FX.flame(c.front(0.9, 1.2), 8, { dir: c.fwdV.multiplyScalar(5), size: 0.4, blue: k.blue });
    else if (k.smoke) FX.smoke(c.front(0.8, 1.2), 6, { dir: c.fwdV.multiplyScalar(3), size: 0.5, dark: k.dark });
    else FX.splash(c.front(0.8, 1.2), 6, { speed: 2, dir: c.fwdV.multiplyScalar(3), ice: k.ice });
    G.SFX.play(k.sfx, 0.7);
  };

  // ---------- chicote (fogo ou água): golpe em arco de longo alcance ----------
  A.lash = (c, p) => {
    const k = K(p, c), n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.15), () => {
      if (c.state !== 'move' && !p.force) return;
      const reach = p.reach || 4.5, ang = p.ang || 0.45, y = (p.y || 1.1) + (i % 2 ? 0.25 : 0);
      const span = Math.min(6.28, ang * 2 + 0.6);
      const a0 = c.yaw - Math.PI / 2 - span / 2;
      FX.arc(c.pos, reach * 0.85, a0, a0 + span, c.pos.y + y, { th: k.el === 'water' ? 0.1 : 0.07, life: 0.3, alpha: 0.8, color: k.col, spin: i % 2 ? -3 : 3, grow: 0.12 });
      for (let j = 0; j <= 8; j++) {
        const th = a0 + (span * j) / 8, rr = reach * 0.85;
        const q = new T.Vector3(c.pos.x + Math.cos(th) * rr, c.pos.y + y, c.pos.z - Math.sin(th) * rr);
        if (k.el === 'fire') FX.flame(q, 1, { spread: 0.2, size: 0.45, up: 1, blue: k.blue });
        else if (k.smoke) FX.smoke(q, 1, { spread: 0.2, size: 0.55, up: 0.4, life: 0.6, dark: k.dark });
        else FX.splash(q, 1, { speed: 1.5, noGlow: true, ice: k.ice });
      }
      G.SFX.play('whoosh', 0.5); G.SFX.play(k.sfx, 0.4);
      const lr = G.coneHit(c, reach, ang + 0.15, { dmg: p.dmg || 25, kb: p.kb || 6, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.35, el: k.el, burn: p.burn, chill: p.chill, ub: p.ub });
      if ((p.black || p.leech || p.peace) && G.fxOnHit) G.fxOnHit(c, c.opp, lr, p);
    }, c);
  };

  // ---------- jato contínuo (lança-chamas, jato d'água, vapor) ----------
  A.stream = (c, p) => {
    const k = K(p, c), mv = c.move, dur = p.dur || 1, tick = p.tick || 0.15;
    const range = p.range || 7, ang = p.ang || 0.35;
    let acc = 0;
    const steps = Math.ceil(dur / 0.04);
    for (let i = 0; i < steps; i++) G.W.later(i * 0.04, () => {
      if (c.state !== 'move' || c.move !== mv) return;
      const fw = c.fwdV, st = c.front(0.7, p.y || 1.3);
      for (let j = 0; j < (p.thick || 3); j++) {
        const d = fw.clone().applyAxisAngle(Y, G.rand(-ang, ang) * 0.6).multiplyScalar(range * 2.2); d.y = G.rand(-0.6, 0.8);
        if (k.el === 'fire') FX.flame(st, 1, { dir: d, spread: 0.2, size: 0.55, up: 0.4, life: 0.5, drag: 0.8, blue: k.blue });
        else if (k.steam) FX.wind(st, 1, { dir: d.multiplyScalar(0.8), size: 0.6, color: 0xffffff, alpha: 0.4 });
        else if (k.smoke) FX.smoke(st, 1, { dir: d.multiplyScalar(0.7), size: 0.7, up: 0.2, life: 0.6, dark: k.dark, drag: 2.2 });
        else FX.splash(st, 1, { dir: d.multiplyScalar(0.75), speed: 0.6, size: 0.35, noGlow: true, upMul: 0.3 });
      }
      acc -= 0.04;
      if (acc <= 0) { acc = tick; const res = G.coneHit(c, range, ang, { dmg: p.dmg || 6, kb: p.kb || 2, up: p.up || 0, stun: p.stun || 0.2, minor: !p.major, el: k.el, burn: p.burn, burnDps: p.burnDps, chill: p.chill }); if (p.blind && res && res !== 'parry' && G.smokeBlind) G.smokeBlind(c.opp, p.blind); if ((p.black || p.leech || p.peace) && G.fxOnHit) G.fxOnHit(c, c.opp, res, Object.assign({}, p, { dmg: p.dmg || 6 })); }
      if (i % 6 === 0) G.SFX.play(k.sfx, 0.35);
    }, c);
  };

  // ---------- anel que se expande ----------
  A.eRing = (c, p) => {
    const k = K(p, c);
    const ctr = p.at === 'target' ? c.aimPos(0.2).setY(0) : c.pos.clone().setY(0);
    const r1 = p.r1 || 6, spd = p.spd || 14;
    const rg = new G.Ring({ owner: c, c: ctr, r0: 0.5, r1, spd, w: p.w || 1, dmg: p.dmg || 30, kb: p.kb || 10, up: p.up || 4, ground: !!p.ground, el: k.el, stun: 0.5, heavy: p.heavy, ub: p.ub });
    let acc = 0;
    rg.vis = (g, r, dt) => {
      acc += dt; if (acc < 0.035) return; acc = 0;
      const m = Math.ceil(r * 1.4);
      for (let i = 0; i < m; i++) {
        const a = Math.random() * 6.283;
        const q = tv.set(ctr.x + Math.cos(a) * r, 0.2, ctr.z + Math.sin(a) * r);
        if (k.el === 'fire') FX.flame(q, 1, { spread: 0.3, size: 0.6, blue: k.blue }); else if (k.smoke) FX.smoke(q, 1, { spread: 0.3, size: 0.8, up: 0.6, dark: k.dark }); else FX.splash(q, 1, { speed: 2.5, noGlow: true, ice: k.ice });
      }
    };
    G.W.add(rg);
    for (let l = 0; l < (p.layers || 1); l++) FX.ring(ctr.clone().setY(0.3 + l * 0.6), 0.5, r1, r1 / spd, { color: k.col, alpha: 0.55 });
    FX.flash(ctr.clone().setY(1), k.col, 2, 0.2); G.SFX.play(k.el === 'fire' ? 'boom' : k.smoke ? 'poof' : 'splash', 0.8); FX.shake(0.25);
  };

  // ---------- zona no chão (chamas, poça, redemoinho, gelo, névoa) ----------
  A.zone = (c, p) => {
    const k = K(p, c);
    const pos = p.at === 'self' || p.follow ? c.pos.clone().setY(0) : p.at === 'front' ? c.front(p.dist || 3, 0).setY(0) : c.aimPos(0.3).setY(0);
    const r = p.r || 2.4;
    const col = k.el === 'fire' ? 0x2a1408 : k.ice ? 0xe6f8ff : k.steam ? 0xffffff : k.smoke ? 0x2c2a34 : 0x2a8ad0;
    const disk = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false }));
    disk.rotation.x = -Math.PI / 2; disk.position.copy(pos).setY(0.04); disk.scale.setScalar(r); G.scene.add(disk);
    const area = new G.Area({ owner: c, pos, follow: p.follow ? c : null, r, h: p.h || 2.5, dur: p.dur || 2.5, tickT: p.tickT || 0.35, dmg: p.dmg || 8, pull: p.pull || 0, push: p.push || 0, lift: p.lift || 0, slow: p.slow, root: p.root, blind: p.blind, el: k.el, kb: p.kb || 0.5, major: p.major });
    area.meshes = [disk];
    let acc = 0;
    area.vis = (a, dt) => {
      const life = Math.max(0, Math.min(1, a.t * 4, (a.dur - a.t) * 3));
      disk.position.set(a.pos.x, 0.04, a.pos.z); disk.material.opacity = (k.steam ? 0.15 : 0.42) * life;
      acc += dt; if (acc < 0.04) return; acc = 0;
      const n = Math.ceil(r * (k.el === 'fire' ? 2 : 1.2));
      for (let i = 0; i < n; i++) {
        const an = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * r;
        const q = tv.set(a.pos.x + Math.cos(an) * rr, 0.1, a.pos.z + Math.sin(an) * rr);
        if (k.el === 'fire') FX.flame(q, 1, { spread: 0.3, size: 0.55 + Math.random() * 0.4, up: 2.8, blue: k.blue });
        else if (k.ice) FX.glow(q, 1, { color: 0xeafaff, size: 0.3, speed: 0.6 });
        else if (k.steam) FX.wind(q.setY(0.8), 1, { color: 0xffffff, size: 1.4, alpha: 0.35, spread: 1 });
        else if (k.smoke) FX.smoke(q.setY(0.4), 1, { size: 1.1, up: 0.8, dark: k.dark, alpha: 0.45 });
        else FX.splash(q, 1, { speed: 2, noGlow: true, size: 0.25 });
      }
      if (p.pull) FX.swirl(a.pos, r, 0.6, 3, { w: 6, up: 0.2, rv: -r, size: 0.3, color: k.col, alpha: 0.5 });
      if (Math.random() < 0.04) G.SFX.play(k.sfx, 0.25);
    };
    if (p.burn) area.onTick = (a, o) => G.dot(o, c, k.blue ? 'blue' : 'fire', p.burn, p.burnDps || 8);
    if (p.chill) area.onTick = (a, o) => { o.slowT = Math.max(o.slowT, p.chill); };
    if (p.burst) area.onEnd = (a) => G.explode(c, a.pos.clone().setY(0.8), r, p.burst, k, { kb: 12, up: 8, heavy: true });
    G.W.add(area);
    G.SFX.play(k.sfx, 0.7);
  };

  // ---------- chuva do céu (meteoros, granizo, estacas de gelo) ----------
  A.skyfall = (c, p) => {
    const k = K(p, c), n = p.n || 6;
    const ctr = c.aimPos(0.3).setY(0);
    for (let i = 0; i < n; i++) {
      const an = Math.random() * 6.283, rr = i === 0 ? 0 : Math.sqrt(Math.random()) * (p.r || 2.5);
      const tgt = ctr.clone().add(new T.Vector3(Math.cos(an) * rr, 0, Math.sin(an) * rr));
      const delay = (p.delay || 0.2) + i * (p.gap || 0.12), sz = p.size || 0.45;
      FX.marker(tgt, sz * 2.2, delay + 0.45, k.el === 'fire' ? 0x501a00 : 0x103050);
      G.W.later(delay, () => {
        const start = tgt.clone().add(new T.Vector3(G.rand(-2, 2), 12, G.rand(-2, 2)));
        const mesh = ballMesh(k, sz);
        const pr = new G.Proj({ mesh, owner: c, el: k.el, phase: 'fly', pos: start.clone(), vel: tgt.clone().sub(start).normalize().multiplyScalar(p.spd || 26), dmg: p.dmg || 20, kb: 6, up: 4, r: sz, life: 2, spinV: new T.Vector3(), clash: false, burn: p.burn, chill: p.chill, heavy: p.heavy, ub: true });
        pr.r0 = sz; pr.trail = trailFn(k);
        if (mesh.userData.spear) pr.vis = (q) => q.mesh.lookAt(tv.copy(q.pos).add(q.vel));
        pr.onDie = (q) => G.explode(c, q.pos.clone().setY(Math.max(0.2, q.pos.y)), p.boom || sz * 3, (p.dmg || 20) * 0.6, k, { skip: q.hitSet, kb: 6, up: 4, burn: p.burn, chill: p.chill });
        G.W.add(pr);
      });
    }
    G.SFX.play(k.sfx);
  };

  // ---------- coluna que sobe do chão (gêiser, erupção, explosão de combustão) ----------
  A.geyser = (c, p) => {
    const k = K(p, c);
    const pos = p.at === 'self' ? c.pos.clone().setY(0) : c.aimPos(0.25).setY(0);
    const r = p.r || 1.6, delay = p.delay || 0.3;
    FX.marker(pos, r, delay, k.el === 'fire' ? 0x601a00 : 0x104060);
    for (let i = 0; i < 4; i++) G.W.later((i * delay) / 4, () => { if (k.el === 'fire') FX.flame(pos, 3, { spread: r * 0.7, size: 0.4, up: 1, blue: k.blue }); else if (k.smoke) FX.smoke(pos, 2, { spread: r * 0.6, size: 0.5, dark: k.dark }); else FX.splash(pos, 3, { speed: 2, noGlow: true }); });
    G.W.later(delay, () => {
      const o = c.opp, h = p.h || 6;
      if (!p.noColumn) {
        const col = new T.Mesh(new T.CylinderGeometry(r * 0.7, r * 0.9, h, 16, 1, true), k.el === 'fire' ? FX.airMat(0.55, k.col) : new T.MeshBasicMaterial({ color: k.ice ? 0xe6f8ff : k.smoke ? (k.dark ? 0x2e2a32 : 0x6a6674) : 0x6fc8ff, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide }));
        col.position.copy(pos).setY(h / 2);
        FX.temp(col, 0.7, (e, kk) => { const s = kk < 0.2 ? kk / 0.2 : 1; col.scale.set(1 - kk * 0.5, Math.max(0.01, s), 1 - kk * 0.5); col.position.y = (h * s) / 2; col.material.opacity = 0.6 * (1 - kk); col.rotation.y += 0.2; });
      }
      if (k.el === 'fire') FX.flame(pos, 40, { spread: r, up: p.noColumn ? 4 : 9, size: 0.8, blue: k.blue, smoke: 6 });
      else if (k.smoke) FX.smoke(pos.clone().setY(0.4), 30, { spread: r, up: 6, size: 1, dark: k.dark, spark: 6 });
      else FX.splash(pos.clone().setY(0.3), 40, { speed: 7, upMul: 1.6, size: 0.4, ice: k.ice });
      FX.ring(pos.clone().setY(0.1), 0.3, r * 1.6, 0.4, { color: k.col });
      if (p.noColumn) FX.flash(pos.clone().setY(1), k.col, r * 1.6, 0.25);
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < r + 0.2 && o.pos.y < 3)
        G.hit(o, { src: c, dmg: p.dmg || 30, kb: p.kb || 1, up: p.up != null ? p.up : 13, heavy: p.up == null || p.up > 7, el: k.el, ub: p.ub, dir: tv.copy(o.pos).sub(pos).setY(0).clone(), burn: p.burn, chill: p.chill });
      if (p.blind && Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < r + 0.6) G.smokeBlind && G.smokeBlind(o, p.blind);
      G.SFX.play(k.el === 'fire' ? 'boom' : k.smoke ? 'poof' : 'splash'); FX.shake(0.3);
    });
  };

  // ---------- relâmpago ----------
  function zigzag(a, b, segs, amp) {
    const pts = [a.clone()];
    for (let i = 1; i < segs; i++) { const q = a.clone().lerp(b, i / segs); q.x += G.rand(-amp, amp); q.y += G.rand(-amp, amp); q.z += G.rand(-amp, amp); pts.push(q); }
    pts.push(b.clone()); return pts;
  }
  function boltFx(a, b) {
    for (let j = 0; j < 2; j++) {
      const curve = new T.CatmullRomCurve3(zigzag(a, b, 14, 0.3 + j * 0.15), false, 'centripetal');
      const m = new T.Mesh(new T.TubeGeometry(curve, 40, j ? 0.13 : 0.05, 4), new T.MeshBasicMaterial({ color: j ? 0x5a9aff : 0xffffff, transparent: true, opacity: j ? 0.5 : 1, depthWrite: false, blending: T.AdditiveBlending }));
      FX.temp(m, 0.25, (e, kk) => { m.material.opacity = (j ? 0.5 : 1) * (1 - kk); });
    }
    FX.flash(b, 0xbfe0ff, 1.6, 0.2); FX.flash(a, 0xbfe0ff, 0.8, 0.15); FX.glow(b, 14, { color: 0xbfe0ff, speed: 6, size: 0.25 });
  }
  A.spark = (c) => { for (const s of ['L', 'R']) FX.glow(c.handPos(s), 5, { color: 0xbfe0ff, size: 0.16, speed: 2.5 }); G.SFX.play('zap', 0.15); };
  A.bolt = (c, p) => {
    const o = c.opp, n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.3), () => {
      if (c.state !== 'move' && !p.force) return;
      const h = c.handPos('R');
      const d = tv.copy(o.pos).sub(c.pos).setY(0), dist = d.length();
      const ok = dist <= (p.range || 20) && G.fwd(c.yaw).dot(d.normalize()) > 0.55 && !o.hidden;
      const tp = ok ? o.pos.clone().setY(o.pos.y + 1.1) : c.front(p.range || 20, 1.2);
      boltFx(h, tp); G.SFX.play('zap'); FX.shake(0.3); FX.screen('rgba(200,225,255,.35)', 0.15);
      if (ok) G.hit(o, { src: c, dmg: p.dmg || 50, kb: p.kb || 8, up: p.up || 3, stun: p.stun || 0.7, heavy: p.heavy, el: 'fire', dir: c.fwdV, pos: tp });
    }, c);
  };

  // ---------- escudo esférico que reflete projéteis ----------
  A.eShield = (c, p) => {
    const k = K(p, c);
    const m = new T.Mesh(sphG, k.el === 'fire' ? FX.airMat(0.25, k.col) : new T.MeshStandardMaterial({ color: k.ice ? 0xe6f8ff : k.smoke ? 0x4a4656 : 0x4ab0ff, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }));
    m.scale.setScalar(1.3); G.scene.add(m);
    c.addBuff('reflect', p.t || 1.4, {
      tick: (f, dt) => {
        m.position.copy(f.pos).setY(f.pos.y + 1); m.rotation.y += dt * 4;
        if (Math.random() < 0.5) {
          const a = Math.random() * 6.283, q = f.pos.clone().add(new T.Vector3(Math.cos(a) * 1.25, Math.random() * 2, Math.sin(a) * 1.25));
          if (k.el === 'fire') FX.flame(q, 1, { spread: 0.2, size: 0.5, blue: k.blue }); else if (k.smoke) FX.smoke(q, 1, { spread: 0.2, size: 0.6, up: 0.5 }); else FX.splash(q, 1, { speed: 1, noGlow: true, ice: k.ice });
        }
      },
      end: () => { G.scene.remove(m); FX.elBurst(k.el, c.pos.clone().setY(1), 14, { spread: 2 }); },
    });
    if (p.push) { G.coneHit(c, 3.2, 9, { dmg: p.push, kb: 14, up: 4, el: k.el, burn: p.burn }); FX.ring(c.pos.clone().setY(1), 0.5, 3.5, 0.35, { color: k.col }); }
    G.SFX.play(k.sfx);
  };

  // ---------- congelar os pés do inimigo ----------
  A.freeze = (c, p) => {
    const pos = c.aimPos(0.2).setY(0);
    const delay = p.delay || 0.25, r = p.r || 1.6;
    FX.marker(pos, r, delay, 0x2a6080);
    G.W.later(delay, () => {
      const o = c.opp;
      FX.splash(pos.clone().setY(0.3), 20, { ice: true, speed: 4 }); FX.ring(pos.clone().setY(0.05), 0.3, r * 1.4, 0.4, { color: 0xeafaff }); G.SFX.play('ice');
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) > r + 0.2 || o.pos.y > 1.2 || o.inv > 0 || o.state === 'dead') return;
      const blocking = o.state === 'block';
      G.hit(o, { src: c, dmg: p.dmg || 25, kb: 0, up: 0, stun: 0.3, el: 'water', ub: true });
      if (o.state === 'dead') return;
      const t = blocking ? (p.t || 1.6) * 0.4 : p.t || 1.6;
      o.rootT = Math.max(o.rootT, t); o.slowT = Math.max(o.slowT, t + 0.5);
      const hh = p.h || 1.1;
      const geo = new T.CylinderGeometry(0.55, 0.7, hh, 7); geo.translate(0, hh / 2, 0);
      const m = new T.Mesh(geo, iceMat.clone()); m.position.copy(o.pos).setY(0);
      FX.temp(m, t, (e, kk) => { m.position.x = o.pos.x; m.position.z = o.pos.z; m.scale.set(1, Math.min(1, kk * 10), 1); });
      if (p.crush) G.W.later(t * 0.9, () => { if (o.state === 'dead') return; G.hit(o, { src: c, dmg: p.crush, kb: 6, up: 8, heavy: true, el: 'water', ub: true }); FX.splash(o.pos.clone().setY(0.6), 20, { ice: true, speed: 6 }); G.SFX.play('ice'); });
    });
  };

  // ---------- espinhos e muros de gelo ----------
  A.icespike = (c, p) => { A.pillar(c, Object.assign({ color: 0xcdefff, spike: true }, p)); G.SFX.play('ice'); };
  A.icewall = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const w = p.w || 3, h = p.h || 2.4, th = p.th || 0.5;
      let pos, yaw;
      if (n > 1) {
        const arc = p.arc || Math.PI * 2;
        const a = c.yaw + (arc >= 6.28 ? (i / n) * arc : (i - (n - 1) / 2) * (arc / Math.max(1, n - 1)));
        pos = c.pos.clone().add(new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.dist || 1.8)).setY(0); yaw = a;
      } else { pos = c.front(p.dist || 1.7, 0).setY(0); yaw = c.yaw; }
      const geo = new T.BoxGeometry(w, h, th, 4, 3, 1);
      const pa = geo.attributes.position;
      for (let q = 0; q < pa.count; q++) { pa.setX(q, pa.getX(q) + G.rand(-0.08, 0.08)); pa.setY(q, pa.getY(q) + G.rand(-0.08, 0.08)); }
      geo.computeVertexNormals(); geo.translate(0, h / 2, 0);
      const mesh = new T.Mesh(geo, iceMat); mesh.castShadow = true;
      const s = new G.Solid({ mesh, pos, yaw, hx: w / 2, hz: th / 2, h, owner: c, hp: p.hp || 150, life: p.life || 5, riseT: 0.18, eruptDmg: 0, ub: true });
      s.pushable = true; s.wall = true;
      s.shatter = function () { if (this.dead) return; this.dead = true; this.solid = false; FX.splash(tv.set(this.pos.x, 1, this.pos.z), 24, { ice: true, speed: 6 }); G.SFX.play('ice'); };
      G.W.add(s);
      FX.splash(pos.clone().setY(0.3), 14, { ice: true, speed: 4 });
    }
    G.SFX.play('ice'); FX.shake(0.2);
  };

  // ---------- onda que corre pelo chão (maré, trilha de fogo) ----------
  A.tide = (c, p) => {
    const k = K(p, c), n = p.n || 1;
    const base = c.aimPos(0.2).sub(c.pos).setY(0).normalize();
    for (let i = 0; i < n; i++) {
      const dir = base.clone().applyAxisAngle(Y, n > 1 ? (i - (n - 1) / 2) * (p.spread || 0.35) : 0);
      const rn = new G.Runner(Object.assign({ owner: c, pos: c.pos.clone().addScaledVector(dir, 1).setY(0), dir, el: k.el, spd: 13, len: 14, w: 1.2, dmg: 40, up: 3, kb: 12, step: 0.5 }, p, { kind: 'custom' }));
      rn.emit = function () {
        const q = this.pos.clone().setY(0);
        if (k.el === 'fire') FX.flame(q, 4, { spread: this.w * 0.6, size: 0.7, up: 3.5, blue: k.blue });
        else if (k.smoke) FX.smoke(q.setY(0.5), 4, { spread: this.w * 0.6, size: 1.1, up: 1.4, dark: k.dark });
        else {
          const m = new T.Mesh(sphG, k.ice ? iceMat.clone() : waterMat.clone());
          m.scale.set(this.w * 0.9, this.w * 0.8, this.w * 0.6); m.position.copy(q);
          const y0 = -this.w * 0.5, ww = this.w;
          FX.temp(m, 0.6, (e, kk) => { m.position.y = y0 + Math.sin(Math.min(1, kk * 2) * Math.PI) * ww * 0.7 - kk * 0.4; });
          FX.splash(q.setY(0.3), 3, { speed: 3, noGlow: true, ice: k.ice });
        }
      };
      if (p.blind) rn.onHit = (r, o) => G.smokeBlind && G.smokeBlind(o, p.blind);
      rn.burst = function () { FX.elBurst(k.el, this.pos.clone().setY(0.5), 10, { spread: 1.5 }); if (this.onEnd) this.onEnd(this); };
      G.W.add(rn);
    }
    G.SFX.play(k.sfx); FX.shake(0.2);
  };
})();
