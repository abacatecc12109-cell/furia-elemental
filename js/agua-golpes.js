// ÁGUA (rework) — GOLPES w60–w78: Gelo, Sangue, Mar, Clima, Cura, Névoa e Plantas.
// Mecânicas inspiradas em várias obras; nomes e visuais próprios. Usa G.AguaV (agua-base.js).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, V = G.AguaV, M = V.M, GEO = V.GEO;
  const S = 'wStance';
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const keep = (g) => { g.userData.keep = true; return g; };
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const chest = (f) => new T.Vector3(f.pos.x, f.pos.y + 1.1, f.pos.z);
  const strike = (c, f, p, from) => G.hit(f, Object.assign({ src: c, el: 'water', dir: dirTo(from || c.pos, f.pos) }, p));
  const nearest = (c, max = 99) => foes(c).filter((f) => flatD(f.pos, c.pos) < max).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0];
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  function ent(mesh, life, upd, owner, cleanup) {
    const e = { mesh, owner, life, cleanup, update(dt) { this.age = (this.age || 0) + dt; const k = Math.min(1, this.age / this.life); const r = upd(k, dt, this); return r !== false && this.age < this.life; } };
    return G.W.add(e);
  }
  const say = (f, s, cls = 'water') => FX.text(tv.set(f.pos.x, f.pos.y + 2.4, f.pos.z).clone(), s, cls);

  // prisão de gelo genérica (cristal em volta do alvo): congela, reduz dano recebido, estilhaça no fim
  function encase(c, f, t, o = {}) {
    if (!alive(f)) return null;
    if (V.isWet(f)) t *= 1.35;
    if (f.boss) t *= 0.4;
    const cr = V.mkCrystal(o.h || 2.6, o.r || 0.95, o.mat || M.iceGlass); cr.position.set(f.pos.x, Math.max(0, f.pos.y - 0.1), f.pos.z); cr.scale.set(1, 0.01, 1);
    if (o.armor) f.addBuff('armor', t, { val: o.armor });
    G.SFX.play('ice', 0.9); V.frost(chest(f), 14);
    say(f, o.label || 'CONGELADO');
    const sp0 = f.anim.speed;
    return ent(cr, t, (k, dt, e) => {
      cr.scale.y = Math.min(1, cr.scale.y + dt * 6);
      if (alive(f)) { V.hold(f, 0.15); f.anim.speed = 0; f.pos.x = cr.position.x; f.pos.z = cr.position.z; }
      if (!low() && Math.random() < dt * 5) V.frost(tv.set(cr.position.x + G.rand(-0.8, 0.8), G.rand(0.3, 2.6), cr.position.z + G.rand(-0.8, 0.8)), 2);
      if (k >= 1) {
        f.anim.speed = sp0 || 1;
        const p = chest(f);
        FX.splash(p, 22, { ice: true, speed: 6 }); FX.debris(p, 4, { speed: 5, size: 0.4 }); FX.ring(tv2.set(p.x, 0.1, p.z).clone(), 0.3, 2.6, 0.4, { color: 0xeafaff, alpha: 0.6 });
        G.SFX.play('crack', 1);
        if (o.dmg) strike(c, f, { dmg: o.dmg, kb: o.kb || 6, up: o.up || 4, heavy: !!o.heavy, kind: 'ice', ub: true });
      }
    }, c, () => { if (f.anim && f.anim.speed === 0) f.anim.speed = sp0 || 1; });
  }

  // ======================================================================
  // GELO
  // ======================================================================
  // Inverno Absoluto: anéis de espinhos de gelo brotam do dobrador até quase a borda da arena
  A.agWinter = (c, p) => {
    const R = p.R || 14, rings = p.rings || 5, nMax = low() ? 70 : 150;
    const pts = [];
    for (let i = 1; i <= rings; i++) { const r = (i / rings) * R, n = Math.round(r * (low() ? 1.1 : 2.1)); for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + i * 0.37 + G.rand(-0.1, 0.1); pts.push({ x: c.pos.x + Math.cos(a) * r, z: c.pos.z + Math.sin(a) * r, d: r, h: G.rand(1.4, 3.2) * (0.7 + 0.5 * (1 - i / rings)), w: G.rand(0.35, 0.6), rx: G.rand(-0.3, 0.3), rz: G.rand(-0.3, 0.3) }); } }
    pts.length = Math.min(pts.length, nMax);
    const im = new T.InstancedMesh(GEO.coneUp, M.iceSolid, pts.length); im.frustumCulled = false;
    const floor = new T.Mesh(GEO.disc, V.mkIce({ key: 'icef', op: 0.55, aMin: 0.3, dw: false })); floor.position.set(c.pos.x, 0.03, c.pos.z);
    const grp = new T.Group(); grp.add(im); grp.add(floor);
    const spd = p.spd || 16, hit = new Set(), q = new T.Quaternion(), e3 = new T.Euler(), mx = new T.Matrix4(), sc = new T.Vector3(), ps = new T.Vector3();
    G.SFX.play('ice', 1); FX.shake(0.5); V.frost(chest(c), 20);
    const life = R / spd + 2.4;
    ent(grp, life, (k, dt, e) => {
      const t = e.age, front = t * spd;
      const fade = Math.max(0, (t - (life - 0.6)) / 0.6);
      floor.scale.setScalar(Math.min(R, front) + 0.5); floor.material.opacity = 0.55 * (1 - fade);
      for (let i = 0; i < pts.length; i++) {
        const s = pts[i], u = G.clamp((front - s.d) * 1.6, 0, 1), g = G.E.snap(u) * (1 - fade);
        e3.set(s.rx, 0, s.rz); q.setFromEuler(e3); sc.set(s.w * Math.max(0.01, g), s.h * Math.max(0.01, g), s.w * Math.max(0.01, g)); ps.set(s.x, 0, s.z);
        im.setMatrixAt(i, mx.compose(ps, q, sc));
        if (u > 0 && !s.fx) { s.fx = 1; if (Math.random() < 0.3) FX.splash(tv.set(s.x, 0.3, s.z), 3, { ice: true, speed: 3, noGlow: true }); }
      }
      im.instanceMatrix.needsUpdate = true;
      for (const f of foes(c)) if (!hit.has(f) && flatD(f.pos, c.pos) < Math.min(R, front)) {
        hit.add(f);
        const r = strike(c, f, { dmg: p.dmg || 55, kb: 2, up: 3, chill: 3, kind: 'ice', ub: true });
        if (ok(r)) encase(c, f, p.freeze || 1.4, { h: 2.2, r: 0.8 });
      }
    }, c, () => { im.dispose(); floor.material.dispose(); });
  };

  // Era Glacial (SUPREMA): o gelo cobre a arena inteira; todos os inimigos viram estátuas e estilhaçam
  A.agIceAge = (c, p) => {
    const R = G.ARENA_R + 1, spd = 15;
    const floor = new T.Mesh(GEO.disc, V.mkIce({ key: 'icef2', op: 0.75, aMin: 0.45, dw: false })); floor.position.set(c.pos.x, 0.04, c.pos.z);
    const rim = new T.Mesh(GEO.ring, M.glowB.clone()); rim.position.set(c.pos.x, 0.08, c.pos.z);
    const grp = new T.Group(); grp.add(floor); grp.add(rim);
    const hit = new Set(), cv = document.querySelector('canvas'), f0 = cv ? cv.style.filter : '';
    G.SFX.play('ice', 1); G.SFX.play('super', 0.8); FX.shake(0.9); FX.screen('rgba(200,240,255,1)', 0.6); FX.slowmo(0.4, 0.5);
    const life = R / spd + (p.hold || 3.2) + 4;
    ent(grp, life, (k, dt, e) => {
      const t = e.age, front = Math.min(R * 2, t * spd);
      floor.scale.setScalar(front + 0.4); rim.scale.setScalar(front + 0.4); rim.material.opacity = front < R * 1.9 ? 0.6 : Math.max(0, rim.material.opacity - dt);
      const fade = Math.max(0, (t - (life - 1)) / 1); floor.material.opacity = 0.75 * (1 - fade);
      if (cv) cv.style.filter = t < life - 1 ? `saturate(${(1 - 0.35 * Math.min(1, t)).toFixed(2)}) hue-rotate(${(-12 * Math.min(1, t)).toFixed(1)}deg) brightness(1.06)` : f0;
      if (front < R * 1.9) { const a = Math.random() * 6.283; V.frost(tv.set(c.pos.x + Math.cos(a) * front, 0.4, c.pos.z + Math.sin(a) * front), low() ? 2 : 5); }
      if (!low() && Math.random() < dt * 25) FX.glow(tv.set(G.rand(-R, R), G.rand(0, 6), G.rand(-R, R)), 1, { color: 0xffffff, size: 0.12, speed: 0.5, grav: 0.4 });
      for (const f of foes(c)) {
        if (!hit.has(f) && flatD(f.pos, c.pos) < front) { hit.add(f); strike(c, f, { dmg: 30, kb: 0, chill: 6, kind: 'ice', minor: true }); encase(c, f, p.hold || 3.2, { h: 3, r: 1.1, armor: 0.4, mat: M.iceSolid, dmg: p.dmg || 150, heavy: true, kb: 10, up: 8, label: 'ERA GLACIAL' }); }
        else if (hit.has(f) && alive(f) && f.state !== 'hit') f.slowT = Math.max(f.slowT, 0.3); // chão congelado: escorrega e anda devagar
      }
    }, c, () => { if (cv) cv.style.filter = f0; floor.material.dispose(); rim.material.dispose(); });
  };

  // Relicário de Gelo: sela o alvo num cristal por alguns segundos (dentro dele recebe metade do dano)
  A.agCapsule = (c, p) => {
    const f = nearest(c, p.range || 13);
    const at = f ? f.pos.clone() : c.front(5, 0);
    V.frost(at.clone().setY(0.5), 14); V.ripple(at, 2.4, { color: 0xeafaff });
    if (!f) return;
    G.W.later(0.15, () => { if (alive(f) && flatD(f.pos, at) < 2.5) encase(c, f, p.t || 3.5, { h: 3.2, r: 1.15, armor: 0.5, dmg: p.dmg || 45, kb: 8, up: 5, label: 'SELADO' }); }, c);
  };

  // Bicicleta de Geada: monta uma bicicleta de gelo: +55% de velocidade, rastro que gela, e continua dobrando
  A.agBike = (c, p) => {
    const t = p.t || 7, bk = V.mkBike();
    c.addBuff('speed', t, { mult: p.mult || 1.55 });
    G.SFX.play('ice', 0.7); V.frost(chest(c), 12);
    let lay = 0, last = c.pos.clone();
    const ride = (c._iceBike = { ph: 0, k: 0 });
    ent(bk.g, t, (k, dt) => {
      if (!alive(c)) return false;
      const sc = Math.min(1, k * t * 4) * (k > 0.94 ? (1 - k) / 0.06 : 1);
      bk.g.scale.setScalar(Math.max(0.01, sc)); ride.k = sc;
      const fw = G.fwd(c.yaw);
      bk.g.position.set(c.pos.x + fw.x * 0.15, c.pos.y, c.pos.z + fw.z * 0.15); bk.g.rotation.y = c.yaw;
      const moved = flatD(c.pos, last); last.copy(c.pos);
      for (const w of bk.wheels) w.rotation.x += moved / 0.42;
      ride.ph += moved / 0.42 + dt * 0.6; bk.crank.rotation.x = ride.ph;
      if (moved > 0.02 && (lay -= dt) <= 0) {
        lay = 0.12;
        const pt = c.pos.clone().setY(0.03), m = new T.Mesh(GEO.disc, M.iceGlass); m.position.copy(pt); m.scale.setScalar(0.55);
        ent(m, 3, (kk) => { m.scale.setScalar(0.55 * (1 - kk * 0.6)); for (const f of foes(c)) if (flatD(f.pos, pt) < 0.8 && f.pos.y < 0.6) f.slowT = Math.max(f.slowT, 0.8); }, c);
        if (Math.random() < 0.4) FX.splash(tv.copy(c.pos).setY(0.2), 2, { ice: true, speed: 2, noGlow: true });
      }
    }, c, () => { if (c._iceBike === ride) c._iceBike = null; });
  };

  // Lótus do Inverno Eterno: uma flor de gelo desabrocha sob o alvo e se fecha sobre ele
  A.agLotus = (c, p) => {
    const f = nearest(c, p.range || 16), at = (f ? f.pos.clone() : c.front(6, 0)).setY(0);
    const grp = new T.Group(); grp.position.copy(at);
    const petals = [], nP = low() ? 6 : 10;
    for (let L = 0; L < 2; L++) for (let i = 0; i < nP; i++) {
      const pv = new T.Group(); pv.rotation.y = (i / nP) * 6.283 + L * (3.14 / nP);
      const pt = new T.Mesh(GEO.sph, L ? M.iceSolid : M.ice); pt.scale.set(0.42 - L * 0.08, 0.07, 1.15 - L * 0.25); pt.position.z = 1.1 - L * 0.25; pv.add(pt);
      pv.userData.L = L; grp.add(pv); petals.push(pv);
    }
    const core = new T.Mesh(GEO.sph, M.glowB); core.scale.setScalar(0.4); core.position.y = 0.3; grp.add(core);
    V.ripple(at, 2.8, { color: 0xeafaff }); G.SFX.play('ice', 0.6);
    let snapped = false;
    ent(grp, 2.2, (k, dt, e) => {
      const t = e.age;
      const open = t < 0.5 ? G.E.out(t / 0.5) : 1, close = t < 0.75 ? 0 : G.E.snap(Math.min(1, (t - 0.75) / 0.25));
      for (const pv of petals) pv.rotation.x = -(0.05 + open * 0.35) + close * -(1.25 - pv.userData.L * 0.3) * 1;
      grp.scale.setScalar(0.3 + open * 0.9);
      if (t < 0.75 && f && alive(f)) f.slowT = Math.max(f.slowT, 0.3);
      if (!snapped && t >= 0.95) {
        snapped = true; FX.shake(0.4); G.SFX.play('crack', 0.9); V.frost(tv.copy(at).setY(1), 18);
        for (const o of foes(c)) if (flatD(o.pos, at) < (p.r || 2.4)) { const r = strike(c, o, { dmg: p.dmg || 62, kb: 3, up: 5, chill: 3, kind: 'ice', ub: true }, at); if (ok(r)) encase(c, o, 1.1, { h: 2, r: 0.8 }); }
      }
      if (k > 0.8) { const z = (k - 0.8) / 0.2; grp.scale.setScalar(1.2 * (1 - z) + 0.01); }
    }, c);
  };

  // Espadas do Céu Gelado: uma auréola de espadas de gelo nasce atrás de você e elas caem em sequência no alvo
  const BLADE = (() => { const g = new T.ConeGeometry(0.11, 1.5, 4); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.45); g.scale(1, 0.35, 1); return keep(g); })();
  A.agSwords = (c, p) => {
    const n = p.n || 8, swords = [];
    for (let i = 0; i < n; i++) {
      const g = new T.Group();
      g.add(new T.Mesh(BLADE, M.iceSolid));
      const gd = V.part(GEO.cyl, M.ice, 0.03, 0.42, 0.03, 0, 0, -0.32); gd.rotation.z = Math.PI / 2; g.add(gd);
      const hl = V.part(GEO.cyl, M.ice, 0.035, 0.3, 0.035, 0, 0, -0.5); hl.rotation.x = Math.PI / 2; g.add(hl);
      swords.push({ g, st: 0, t0: 0.55 + i * (p.gap || 0.09), vel: new T.Vector3(), tgt: null });
    }
    const grp = new T.Group(); swords.forEach((s) => grp.add(s.g));
    G.SFX.play('ice', 0.7);
    ent(grp, 3.2, (k, dt, e) => {
      const t = e.age, fw = G.fwd(c.yaw), rt = new T.Vector3(fw.z, 0, -fw.x);
      swords.forEach((s, i) => {
        if (s.st === 0) {
          const a = Math.PI * (0.15 + 0.7 * (i / (n - 1))) + t * 0.6, R = 1.6 * Math.min(1, t / 0.35);
          s.g.position.copy(c.pos).addScaledVector(fw, -0.6).addScaledVector(rt, Math.cos(a) * R).setY(c.pos.y + 1.4 + Math.sin(a) * R);
          const o = nearest(c, 30); s.g.lookAt(o ? chest(o) : tv.copy(c.pos).addScaledVector(fw, 10).setY(1.2));
          s.g.scale.setScalar(Math.min(1, t / 0.35));
          if (t >= s.t0) { s.st = 1; s.tgt = o; s.vel.copy(o ? chest(o).sub(s.g.position).normalize() : fw).multiplyScalar(34); G.SFX.play('whoosh', 0.4); }
        } else if (s.st === 1) {
          if (s.tgt && alive(s.tgt)) { tv.copy(chest(s.tgt)).sub(s.g.position).normalize().multiplyScalar(34); s.vel.lerp(tv, Math.min(1, dt * 6)); }
          s.g.position.addScaledVector(s.vel, dt); s.g.lookAt(tv.copy(s.g.position).add(s.vel));
          if (!low() && Math.random() < 0.6) FX.glow(s.g.position, 1, { color: 0xdff6ff, size: 0.12, speed: 0.5 });
          for (const f of foes(c)) if (G.bodyDist(f, s.g.position) < 0.6) { s.st = 2; strike(c, f, { dmg: p.dmg || 14, kb: 2, chill: 1, kind: 'ice', minor: i % 3 !== 2 }, s.g.position); }
          if (s.g.position.y < 0.05 || s.g.position.length() > 40) s.st = 2;
          if (s.st === 2) { FX.splash(s.g.position, 8, { ice: true, speed: 3 }); s.g.visible = false; }
        }
      });
    }, c);
  };

  // ======================================================================
  // SANGUE
  // ======================================================================
  // fios vermelhos das mãos do dobrador até cabeça, mãos e pés do alvo
  function strings(c, f, t, o = {}) {
    const N = 5, pos = new Float32Array(N * 6), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.LineBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending });
    const ln = new T.LineSegments(geo, mat); ln.frustumCulled = false;
    const offs = [[0, 1.75, 0], [0.45, 1.2, 0], [-0.45, 1.2, 0], [0.18, 0.1, 0], [-0.18, 0.1, 0]];
    return ent(ln, t, (k, dt, e) => {
      if (!alive(f) || !alive(c)) return false;
      const hR = c.handPos ? c.handPos('R') : chest(c), hL = c.handPos ? c.handPos('L') : chest(c);
      const fw = G.fwd(f.yaw), rt = new T.Vector3(fw.z, 0, -fw.x);
      offs.forEach((q, i) => {
        const h = i % 2 ? hL : hR, j = i * 6, wob = Math.sin(e.age * 9 + i) * 0.05;
        pos[j] = h.x; pos[j + 1] = h.y; pos[j + 2] = h.z;
        pos[j + 3] = f.pos.x + rt.x * q[0] + wob; pos[j + 4] = f.pos.y + q[1]; pos[j + 5] = f.pos.z + rt.z * q[0];
      });
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.85 * (0.6 + 0.4 * Math.sin(e.age * 14)) * (k > 0.9 ? (1 - k) * 10 : 1);
      if (Math.random() < dt * 10) FX.glow(tv.set(f.pos.x, f.pos.y + G.rand(0.3, 1.8), f.pos.z), 1, { color: 0xff2a40, size: 0.12, speed: 0.6 });
      if (o.tick) o.tick(dt, e);
    }, c, () => { geo.dispose(); mat.dispose(); });
  }

  // Marionete Rubra: o alvo perde o controle, anda até você e no fim é jogado ao chão
  A.agPuppet = (c, p) => {
    const f = nearest(c, p.range || 13); if (!f) { FX.glow(c.front(2), 8, { color: 0xff2a40 }); return; }
    const t = p.t || 3;
    G.SFX.play('umdark', 0.7); FX.flash(chest(f), 0xff2a40, 1.6, 0.25);
    V.bloodBind(f, c, 'lock', t, { stop: 2.2, pull: 0.7 });
    strings(c, f, t);
    G.W.later(t, () => { if (alive(f)) { FX.glow(chest(f), 14, { color: 0xff2a40, speed: 4 }); strike(c, f, { dmg: p.dmg || 45, kb: 9, up: 7, heavy: true, ub: true, el: 'water' }); } }, c);
  };

  // Pulso Invertido: os comandos do alvo saem ao contrário
  A.agInvert = (c, p) => {
    const f = nearest(c, p.range || 14); if (!f) return;
    G.SFX.play('umslash', 0.5);
    FX.ring(chest(f), 0.2, 1.8, 0.4, { color: 0xff2a40, alpha: 0.7, vertical: G.fwd(f.yaw) });
    strike(c, f, { dmg: p.dmg || 14, kb: 0, minor: true, ub: true });
    V.bloodBind(f, c, 'invert', p.t || 4.5);
    strings(c, f, 0.6);
  };

  // Vergar Ossos: ergue o alvo no ar, torce e o crava no chão
  A.agLiftSlam = (c, p) => {
    const f = nearest(c, p.range || 12); if (!f) return;
    const up = p.t || 1.1, y0 = f.pos.y;
    V.bloodBind(f, c, 'lock', up + 0.3, { pull: 0 });
    strings(c, f, up + 0.2);
    G.SFX.play('umdark', 0.6);
    let slammed = false;
    ent(null, up + 0.4, (k, dt, e) => {
      if (!alive(f)) return false;
      const t = e.age;
      if (t < up) { V.hold(f, 0.15); f.grounded = false; f.vel.set(0, 0, 0); f.pos.y = y0 + 2.8 * G.E.out(Math.min(1, t / 0.5)); f.yaw += dt * 4 * (t / up); }
      else if (!slammed) {
        slammed = true; f.pos.y = 0.05; f.grounded = true;
        FX.shake(0.7); G.SFX.play('heavy', 1); FX.crack(f.pos, 3, 2.5); FX.debris(f.pos, 5, { speed: 5 }); FX.glow(chest(f), 12, { color: 0xff2a40, speed: 4 });
        strike(c, f, { dmg: p.dmg || 72, kb: 3, up: 3, heavy: true, ub: true });
      }
    }, c);
  };

  // Febre Rubra: o sangue ferve — dano contínuo, lentidão e cura quem dobra
  A.agBoil = (c, p) => {
    const f = nearest(c, p.range || 12); if (!f) return;
    const t = p.t || 4, dps = p.dps || 13;
    say(f, 'SANGUE FERVENDO', 'lapse');
    G.SFX.play('fire', 0.4);
    ent(null, t, (k, dt) => {
      if (!alive(f)) return false;
      f.slowT = Math.max(f.slowT, 0.25);
      const d = dps * dt; f.hp = Math.max(1, f.hp - d); c.hp = Math.min(c.maxHp, c.hp + d * 0.5);
      if (Math.random() < dt * 12) FX.glow(tv.set(f.pos.x + G.rand(-0.3, 0.3), f.pos.y + G.rand(0.4, 1.8), f.pos.z + G.rand(-0.3, 0.3)), 1, { color: G.pick([0xff2a40, 0xff6a3a]), size: 0.14, speed: 1, grav: -1 });
      if (Math.random() < dt * 2) FX.smoke(chest(f), 1, { color: 0xc04050, alpha: 0.25, size: 0.4 });
    }, c);
  };

  // ======================================================================
  // MAR (dragões e tubarões)
  // ======================================================================
  // Vórtice do Dragão Abissal: o dragão sai de um redemoinho, sobe em espiral em volta de você e avança mordendo
  A.agDragonVortex = (c, p) => {
    const dr = V.mkDragon({ s: p.s || 1.1 }), base = c.pos.clone(), fw = G.fwd(c.yaw);
    const start = base.clone().addScaledVector(fw, 1.5).setY(-1);
    dr.prime(start, Y.clone()); dr.step(start, Y, 0);
    V.ripple(start, 2.6); V.drops(start.clone().setY(0.2), 20, { mist: 6 }); G.SFX.play('splash', 1);
    const tgt0 = nearest(c, 30), hit = new Set();
    let tpos = tgt0 ? tgt0.pos.clone() : base.clone().addScaledVector(fw, 14), lastP = start.clone(), dir = new T.Vector3();
    ent(dr.root, p.t || 2.8, (k, dt, e) => {
      const t = e.age, P = new T.Vector3();
      if (t < 1.1) { // espiral em volta do dobrador
        const a = c.yaw + Math.PI / 2 - t * 6.5, r = 2.2 + t * 0.6;
        P.set(base.x + Math.sin(a) * r, 0.3 + t * 3.2, base.z + Math.cos(a) * r);
        if (Math.random() < 0.5) FX.swirl(base, 2.5, 4, 2, { color: 0xbfefff, size: 0.4, alpha: 0.3 });
      } else { // investida no alvo
        const o = tgt0 && alive(tgt0) ? tgt0 : null;
        if (o) tpos.lerp(o.pos, Math.min(1, dt * 3));
        const u = Math.min(1, (t - 1.1) / 0.7);
        const from = tv2.set(base.x, 3.8, base.z);
        P.copy(from).lerp(tv.set(tpos.x, 1.1, tpos.z), G.E.io(u));
        if (u >= 1) P.copy(tpos).setY(1.1).addScaledVector(dirTo(base, tpos), (t - 1.8) * 10);
        dr.open = u > 0.6 ? 1 : u * 0.5;
        if (Math.random() < 0.7) V.drops(P, 3, { speed: 2.5 });
      }
      dir.copy(P).sub(lastP); if (dir.lengthSq() < 1e-6) dir.copy(fw); dir.normalize(); lastP.copy(P);
      dr.step(P, dir, t);
      if (t > 1.1) for (const f of foes(c)) if (!hit.has(f) && G.bodyDist(f, P) < 1.5 * dr.s) {
        hit.add(f); dr.open = 0.2;
        V.drops(chest(f), 26, { speed: 6, mist: 8 }); FX.ring(tv.copy(f.pos).setY(0.1), 0.4, 3.5, 0.5, { color: 0xbfefff, alpha: 0.6 });
        strike(c, f, { dmg: p.dmg || 92, kb: 15, up: 9, heavy: true, ub: true }, base);
      }
      const fade = k > 0.85 ? (1 - k) / 0.15 : 1; dr.root.scale.setScalar(Math.max(0.01, fade));
      if (k > 0.85 && Math.random() < 0.5) V.drops(P, 4, { speed: 3 });
    }, c);
  };

  // Cauda do Dragão Abissal: o dragão emerge atrás de você e varre a frente com o corpo e a cauda
  A.agDragonTail = (c, p) => {
    const dr = V.mkDragon({ s: p.s || 1.25, n: 28 }), base = c.pos.clone(), yaw = c.yaw, R = p.R || 6.5;
    const ang = (u) => yaw + Math.PI * (1.15 - 2.3 * u); // de trás-direita, pela frente, até trás-esquerda
    const ptAt = (u, y) => new T.Vector3(base.x + Math.sin(ang(u)) * R, y, base.z + Math.cos(ang(u)) * R);
    const p0 = ptAt(0, -1.5); dr.prime(p0, Y.clone()); dr.step(p0, Y, 0);
    V.drops(p0.clone().setY(0.2), 24, { mist: 8 }); V.ripple(p0, 3); G.SFX.play('splash', 1);
    const hit = new Set(); let last = p0.clone(); const d = new T.Vector3();
    ent(dr.root, p.t || 2.6, (k, dt, e) => {
      const t = e.age, u = G.clamp((t - 0.35) / 1.4, 0, 1);
      const P = t < 0.35 ? p0.clone().setY(-1.5 + (t / 0.35) * 3.2) : ptAt(G.E.io(u), 1.7 + Math.sin(u * Math.PI) * 0.8);
      if (u >= 1) { P.copy(ptAt(1, 1.7)).setY(1.7 - (t - 1.75) * 4); }
      d.copy(P).sub(last); if (d.lengthSq() < 1e-6) d.copy(Y); d.normalize(); last.copy(P);
      dr.open = Math.sin(u * Math.PI) * 0.6; dr.step(P, d, t);
      // todo o corpo bate (a cauda faz o arco por último)
      // a varredura pega tudo dentro do arco (do corpo até a borda), quando a cabeça passa pelo ângulo do alvo
      if (u > 0 && u < 1) for (const f of foes(c)) if (!hit.has(f)) {
        const df = flatD(f.pos, base), af = Math.atan2(f.pos.x - base.x, f.pos.z - base.z);
        if (df < R + 1.6 && f.pos.y < 3 && Math.abs(G.angDiff(ang(G.E.io(u)), af)) < 0.3) { hit.add(f); V.drops(chest(f), 22, { speed: 6, mist: 6 }); strike(c, f, { dmg: p.dmg || 74, kb: 17, up: 6, heavy: true, ub: true, dir: dirTo(base, f.pos) }); }
      }
      for (const f of foes(c)) if (!hit.has(f)) for (let i = 0; i < dr.segs.length; i += 2) {
        const g = dr.segs[i]; if (g.position.y < -0.5) continue;
        if (G.bodyDist(f, g.position) < g.userData.r + 0.75) { hit.add(f); V.drops(chest(f), 22, { speed: 6, mist: 6 }); strike(c, f, { dmg: p.dmg || 74, kb: 17, up: 6, heavy: true, ub: true, dir: dirTo(base, f.pos) }); break; }
      }
      if (u > 0 && u < 1 && Math.random() < 0.6) V.ripple(dr.segs[dr.segs.length - 1].position, 1.4, { dur: 0.5, alpha: 0.35 });
      const fade = k > 0.85 ? (1 - k) / 0.15 : 1; dr.root.scale.setScalar(Math.max(0.01, fade));
    }, c);
    FX.shake(0.35);
  };

  // Cárcere Esférico: uma esfera de água prende o alvo; ele se afoga enquanto você mantém a mão estendida
  A.agPrison = (c, p) => {
    const f = nearest(c, p.range || 7); if (!f) { V.drops(c.front(2), 12); return; }
    const t = p.t || 3.2, sph = new T.Mesh(GEO.sph, M.waterThin), shell = new T.Mesh(GEO.sph, M.waterWob);
    shell.scale.setScalar(0.02);
    const g = new T.Group(); g.add(sph); g.add(shell);
    G.SFX.play('splash', 0.9); say(f, 'PRESO');
    c.rootT = Math.max(c.rootT || 0, t);
    const hp0 = c.hp, y0 = f.pos.y;
    ent(g, t, (k, dt, e) => {
      const s = 1.55 * Math.min(1, e.age / 0.3);
      const broken = !alive(c) || c.state === 'hit' || c.state === 'down' || c.hp < hp0 - 60;
      if (!alive(f) || broken) { V.drops(g.position, 30, { speed: 5, mist: 8 }); if (broken) say(c, 'a prisão se desfez'); c.rootT = 0; return false; }
      V.hold(f, 0.15); f.grounded = false; f.pos.y = y0 + 0.4 * Math.min(1, e.age / 0.4); f.vel.set(0, 0, 0);
      g.position.set(f.pos.x, f.pos.y + 1.0, f.pos.z);
      sph.scale.set(s, s * (1 + Math.sin(e.age * 6) * 0.04), s); shell.scale.setScalar(s * 0.985);
      f.hp = Math.max(1, f.hp - (p.dps || 16) * dt);
      if (Math.random() < dt * 8) FX.glow(tv.set(g.position.x + G.rand(-0.5, 0.5), g.position.y + G.rand(-0.5, 0.7), g.position.z + G.rand(-0.5, 0.5)), 1, { color: 0xffffff, size: 0.1, speed: 0.4, grav: -2 });
      if (k >= 1) { V.drops(g.position, 34, { speed: 6, mist: 10 }); FX.ring(tv.copy(f.pos).setY(0.05), 0.3, 3, 0.5, { color: 0xbfefff }); f.pos.y = y0; strike(c, f, { dmg: p.dmg || 30, kb: 8, up: 3, ub: true }); }
    }, c, () => { c.rootT = 0; });
  };

  // Cardume Faminto: tubarões de água saem de um esguicho e caçam o alvo em altíssima velocidade
  A.agSharks = (c, p) => {
    const n = p.n || 4, fw = G.fwd(c.yaw), rt = new T.Vector3(fw.z, 0, -fw.x);
    V.drops(c.front(1.2, 0.3), 24, { speed: 5, mist: 8 }); V.ripple(c.front(1.2, 0), 2.4); G.SFX.play('splash', 1);
    for (let i = 0; i < n; i++) {
      G.W.later(i * (p.gap || 0.08), () => {
        if (!alive(c)) return;
        const sk = V.mkShark(p.s || 0.85), side = (i % 2 ? 1 : -1) * (0.6 + i * 0.25);
        const pos = c.pos.clone().addScaledVector(fw, 1.2).addScaledVector(rt, side).setY(0.9);
        const vel = fw.clone().addScaledVector(rt, side * 0.5).setY(0.25).normalize().multiplyScalar(p.spd || 44);
        const tgt = nearest(c, 40); let done = false;
        sk.root.position.copy(pos);
        ent(sk.root, 1.5, (k, dt, e) => {
          if (done) return false;
          if (tgt && alive(tgt)) { tv.copy(chest(tgt)).sub(pos).normalize().multiplyScalar(p.spd || 44); vel.lerp(tv, Math.min(1, dt * (e.age < 0.12 ? 2 : 9))); }
          pos.addScaledVector(vel, dt); pos.y = Math.max(0.5, pos.y);
          sk.root.position.copy(pos); sk.root.lookAt(tv.copy(pos).add(vel));
          sk.tail.rotation.y = Math.sin(e.age * 40) * 0.5; sk.body.rotation.y = Math.sin(e.age * 40 + 1) * 0.08; sk.jaw.rotation.x = 0.25 + Math.sin(e.age * 20) * 0.15;
          if (Math.random() < 0.8) FX.splash(tv.copy(pos).addScaledVector(vel, -0.03), 2, { speed: 1.5, size: 0.18, noGlow: true });
          if (!low() && Math.random() < 0.5) FX.streak(pos.clone(), vel.clone().negate(), 1.4, { color: 0xbfefff, alpha: 0.4, speed: 4 });
          for (const f of foes(c)) if (G.bodyDist(f, pos) < 0.95) {
            done = true; V.drops(pos, 22, { speed: 6, mist: 5 });
            strike(c, f, { dmg: p.dmg || 26, kb: 7, up: 2, minor: false }, pos.clone().addScaledVector(vel, -0.1));
          }
          if (k >= 1 || pos.length() > 40) V.drops(pos, 14, { speed: 4 });
        }, c);
      }, c);
    }
  };

  // ======================================================================
  // CLIMA
  // ======================================================================
  A.agMonsoon = (c, p) => { V.Chuva.start(c, p.t || 16); FX.screen('rgba(150,200,255,1)', 0.4); G.SFX.play('thunder', 0.7); V.drops(tv.copy(c.pos).setY(2.6), 30, { speed: 6, mist: 10 }); };

  // Tromba d'Água: coluna de água em espiral sob o alvo; se não houver clima, deixa uma garoa
  A.agSpout = (c, p) => {
    const f = nearest(c, p.range || 16), at = (f ? f.pos.clone() : c.front(7, 0)).setY(0);
    FX.marker(at, 1.6, 0.4, 0x0a3a66);
    G.W.later(0.4, () => {
      const col = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 1, 14, 6, true), M.waterThin); col.position.copy(at);
      const cap = new T.Mesh(GEO.sph, M.waterWob); col.add(cap);
      G.SFX.play('splash', 1); FX.shake(0.4);
      let hitd = false;
      ent(col, 1.4, (k, dt, e) => {
        const h = 7 * (k < 0.25 ? G.E.out(k / 0.25) : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
        col.scale.set(1, Math.max(0.05, h), 1); col.position.y = h / 2; col.rotation.y += dt * 8;
        cap.scale.set(1.2 / 1, 0.5 / Math.max(0.05, h), 1.2); cap.position.y = 0.5;
        FX.swirl(at, 1.3, h, low() ? 2 : 4, { color: 0xbfefff, size: 0.35, alpha: 0.35, up: 6 });
        if (Math.random() < 0.6) V.drops(tv.copy(at).setY(h), 3, { speed: 4 });
        if (!hitd && k > 0.15) { hitd = true; for (const o of foes(c)) if (flatD(o.pos, at) < 1.8) { strike(c, o, { dmg: p.dmg || 52, kb: 2, up: 13, ub: true }, at); V.wet(o, 8); } }
      }, c);
      if (!V.Chuva.cur && !(G.Clima && G.Clima.cur)) V.Chuva.start(c, 7, { light: true });
    }, c);
  };

  // ======================================================================
  // CURA, NÉVOA e PLANTAS
  // ======================================================================
  // Bálsamo das Marés: luvas de água brilhante curam aos poucos e limpam lentidão, prisão, queimadura e sangue
  A.agHeal = (c, p) => {
    const t = p.t || 4, tot = (p.hp || 110) * (V.Chuva.is() ? 1.4 : 1);
    c.slowT = 0; c.rootT = 0; for (const b of ['burn', 'blood', 'dry']) if (c.buffs[b]) { if (c.buffs[b].end) c.buffs[b].end(c, c.buffs[b]); delete c.buffs[b]; }
    if (c.rig && c.rig.tint) c.rig.tint(0x000000, 0);
    const gl = [new T.Mesh(GEO.sph, M.waterWob), new T.Mesh(GEO.sph, M.waterWob)];
    const g = new T.Group(); gl.forEach((m) => g.add(m));
    G.SFX.play('chi', 0.7); say(c, 'CURA');
    ent(g, t, (k, dt, e) => {
      if (!alive(c)) return false;
      c.hp = Math.min(c.maxHp, c.hp + (tot / t) * dt);
      const hs = [c.handPos ? c.handPos('R') : chest(c), c.handPos ? c.handPos('L') : chest(c)];
      gl.forEach((m, i) => { m.position.copy(hs[i]); m.scale.setScalar(0.2 + Math.sin(e.age * 8 + i) * 0.02); });
      if (Math.random() < dt * 14) FX.glow(tv.set(c.pos.x + G.rand(-0.5, 0.5), c.pos.y + G.rand(0.2, 1.9), c.pos.z + G.rand(-0.5, 0.5)), 1, { color: G.pick([0x9fffe0, 0xbfefff]), size: 0.16, speed: 0.6, grav: -1.5 });
      if (Math.random() < dt * 2) V.ripple(c.pos, 1.2, { color: 0x9fffe0, alpha: 0.35 });
    }, c);
  };

  // Manto de Neblina: névoa espessa em volta de você: inimigos dentro ficam lentos e você some na neblina
  A.agMist = (c, p) => {
    const t = p.t || 6, R = p.r || 6, at = c.pos.clone();
    const g = new T.Group();
    const dome = new T.Mesh(GEO.sph, new T.MeshBasicMaterial({ color: 0xdcecf4, transparent: true, opacity: 0, depthWrite: false, side: T.BackSide })); dome.scale.set(R, R * 0.45, R); g.add(dome);
    g.position.copy(at);
    G.SFX.play('poof', 0.8);
    ent(g, t, (k, dt) => {
      const a = (k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1);
      dome.material.opacity = 0.28 * a;
      FX.smoke(tv.set(at.x + G.rand(-R, R) * 0.8, G.rand(0.2, 2.2), at.z + G.rand(-R, R) * 0.8), low() ? 1 : 3, { color: 0xe4f0f6, alpha: 0.32 * a, size: 1.6, up: 0.1 });
      const inside = alive(c) && flatD(c.pos, at) < R;
      if (c.rig && c.rig.setFade) c.rig.setFade(inside && k < 0.98 ? 0.3 : 1);
      if (inside) c.addBuff('speed', 0.3, { mult: 1.25 });
      for (const f of foes(c)) if (flatD(f.pos, at) < R) { f.slowT = Math.max(f.slowT, 0.3); if (Math.random() < dt) V.wet(f, 3); }
    }, c, () => { dome.material.dispose(); if (c.rig && c.rig.setFade) c.rig.setFade(1); });
  };

  // Raízes do Pântano: vinhas cheias de água brotam, se enrolam no alvo e o prendem
  A.agVines = (c, p) => {
    const f = nearest(c, p.range || 14), at = (f ? f.pos.clone() : c.front(6, 0)).setY(0);
    const g = new T.Group(); g.position.copy(at);
    const nV = low() ? 3 : 5, vines = [];
    for (let i = 0; i < nV; i++) {
      const a0 = (i / nV) * 6.283, pts = [];
      for (let j = 0; j <= 10; j++) { const u = j / 10, a = a0 + u * 4.2, r = 1.4 - u * 0.9; pts.push(new T.Vector3(Math.cos(a) * r, u * 2.2, Math.sin(a) * r)); }
      const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), low() ? 14 : 24, 0.09, 5, false), M.vine);
      tube.scale.set(1, 0.01, 1); g.add(tube); vines.push(tube);
      for (let j = 0; j < 3; j++) { const lf = new T.Mesh(GEO.sph, M.vine); lf.scale.set(0.16, 0.03, 0.3); const q = pts[3 + j * 2]; lf.position.copy(q); lf.rotation.y = a0 + j; tube.add(lf); }
    }
    V.ripple(at, 2.2, { color: 0x9affd0 }); FX.dust(at, 10, { color: 0x4a6a3a, spread: 1.2 }); G.SFX.play('rock', 0.5);
    let grabbed = false;
    ent(g, p.t ? p.t + 0.8 : 3.3, (k, dt, e) => {
      const grow = Math.min(1, e.age / 0.35);
      vines.forEach((v, i) => { v.scale.y = G.E.out(grow) * (k > 0.88 ? (1 - k) / 0.12 : 1) + 0.01; v.rotation.y = Math.sin(e.age * 2 + i) * 0.05; });
      if (!grabbed && e.age > 0.3) {
        grabbed = true;
        for (const o of foes(c)) if (flatD(o.pos, at) < 1.8) { strike(c, o, { dmg: p.dmg || 30, kb: 0, minor: false, stun: 0.6 }, at); o.rootT = Math.max(o.rootT, p.t || 2.5); o.slowT = Math.max(o.slowT, (p.t || 2.5) + 1); V.wet(o, 5); say(o, 'ENRAIZADO', 'heaven'); }
      }
      if (Math.random() < dt * 4) V.drops(tv.set(at.x + G.rand(-0.8, 0.8), G.rand(0.5, 2), at.z + G.rand(-0.8, 0.8)), 2, { speed: 1.2 });
    }, c);
  };

  // ======================================================================
  // GOLPES
  // ======================================================================
  const NEW = [
    // GELO
    { id: 'w60', sub: 'gelo', n: 'Inverno Absoluto', type: 'ctl', cost: 34, cd: 16, r: [0, 14], sa: true, d: 'Bate as palmas no chão: anéis de espinhos de gelo explodem ao seu redor até quase a borda da arena (raio 14), ferem e CONGELAM.',
      a: [[0, S], [0.16, 'wCircleLow', 'sine'], [0.34, 'wCircleHigh', 'io'], [0.47, 'wRiseArms', 'out'], [0.62, 'wGroundSlam', 'expo'], [0.86, 'wGroundSlam'], [1.2, S, 'sine']],
      ev: [[0.62, 'agWinter', { R: 14, dmg: 55, freeze: 1.4 }], [0.62, 'shake', { a: 0.5 }]] },
    { id: 'w61', sub: 'gelo', n: 'Era Glacial', type: 'sup', sup: true, cost: 75, cd: 28, r: [0, 40], sa: true, d: 'SUPREMA: o frio sai do seu corpo e congela a ARENA INTEIRA. Todo inimigo vira estátua de gelo por 3s e estilhaça (150).',
      a: [[0, S], [0.25, 'wCircleLow', 'sine'], [0.55, 'wSummon', 'io'], [0.8, 'wHalo', 'back'], [1.0, 'wGroundSlam', 'expo'], [1.9, 'wGroundSlam'], [2.3, S, 'sine']],
      ev: [[1.0, 'agIceAge', { hold: 3.2, dmg: 150 }]] },
    { id: 'w62', sub: 'gelo', n: 'Relicário de Gelo', type: 'ctl', cost: 22, cd: 12, r: [2, 13], d: 'Sela o inimigo num cristal de gelo por 3,5s: ele não age (e recebe metade do dano); depois o cristal estoura.',
      a: [[0, S], [0.14, 'wPullBoth', 'sine'], [0.33, 'wCircleHigh', 'io'], [0.55, 'wFreeze', 'snap'], [0.73, 'wFreeze'], [0.95, S, 'sine']],
      ev: [[0.55, 'agCapsule', { t: 3.5, dmg: 45 }]] },
    { id: 'w63', sub: 'gelo', n: 'Bicicleta de Geada', type: 'mob', cost: 14, cd: 14, r: [0, 40], d: 'Monta uma bicicleta de gelo por 7s: +55% de velocidade e um rastro que gela os pés de quem pisar. Dá para usar as outras dobras pedalando.',
      a: [[0, S], [0.1, 'wCircleLow', 'out'], [0.25, 'wRide', 'back'], [0.5, S, 'sine']],
      ev: [[0.25, 'agBike', { t: 7, mult: 1.55 }]] },
    { id: 'w64', sub: 'gelo', n: 'Lótus do Inverno Eterno', type: 'atk', cost: 18, cd: 7, r: [3, 16], d: 'Uma flor de gelo desabrocha sob o inimigo e fecha as pétalas sobre ele: dano e congela.',
      a: [[0, S], [0.12, 'wPullBoth', 'sine'], [0.28, 'wCircleLow', 'io'], [0.45, 'wRiseArms', 'back'], [0.62, 'wHalo', 'io'], [0.9, S, 'sine']],
      ev: [[0.45, 'agLotus', { dmg: 62 }]] },
    { id: 'w65', sub: 'gelo', n: 'Espadas do Céu Gelado', type: 'atk', cost: 16, cd: 6, r: [3, 22], d: 'Oito espadas de gelo surgem numa auréola atrás de você e caem uma a uma no alvo, perseguindo.',
      a: [[0, S], [0.15, 'wHalo', 'out'], [0.45, 'wHalo'], [0.6, 'wCircleHigh', 'io'], [0.75, 'wPushR', 'snap'], [0.95, 'wPushR'], [1.3, S, 'sine']],
      ev: [[0.15, 'agSwords', { n: 8, dmg: 14 }]] },
    // SANGUE
    { id: 'w66', sub: 'sangue', n: 'Marionete Rubra', type: 'ctl', cost: 30, cd: 16, r: [2, 13], d: 'Toma o sangue do inimigo: por 3s ele NÃO controla o corpo, anda até você como um boneco e no fim é jogado ao chão.',
      a: [[0, S], [0.14, 'wBloodClaw', 'in'], [0.35, 'wBloodPull', 'snap'], [0.6, 'wBloodPull'], [0.8, 'wBloodClaw', 'io'], [1.0, S, 'sine']],
      ev: [[0.35, 'agPuppet', { t: 3, dmg: 45 }]] },
    { id: 'w67', sub: 'sangue', n: 'Pulso Invertido', type: 'ctl', cost: 16, cd: 10, r: [2, 14], d: 'Torce o fluxo do sangue: por 4,5s os comandos do inimigo saem AO CONTRÁRIO.',
      a: [[0, S], [0.12, 'wBloodClaw', 'out'], [0.28, 'wBloodTwist', 'snap'], [0.48, 'wBloodTwist'], [0.7, S, 'sine']],
      ev: [[0.28, 'agInvert', { t: 4.5, dmg: 14 }]] },
    { id: 'w68', sub: 'sangue', n: 'Vergar Ossos', type: 'atk', cost: 22, cd: 9, r: [2, 12], d: 'Ergue o inimigo pelo sangue, gira o corpo dele no ar e o crava no chão.',
      a: [[0, S], [0.15, 'wBloodClaw', 'out'], [0.35, 'wBloodLift', 'back'], [0.75, '~wBloodTwist', 'io'], [1.1, 'wBloodLift', 'io'], [1.35, 'wGroundSlam', 'expo'], [1.7, S, 'sine']],
      ev: [[0.35, 'agLiftSlam', { t: 1.1, dmg: 72 }]] },
    { id: 'w69', sub: 'sangue', n: 'Febre Rubra', type: 'atk', cost: 14, cd: 8, r: [2, 12], d: 'Faz o sangue do alvo ferver por 4s: dano contínuo, lentidão e metade vira vida para você.',
      a: [[0, S], [0.13, 'wBloodClaw', 'out'], [0.35, '~wBloodTwist', 'snap'], [0.52, 'wBloodClaw', 'io'], [0.7, S, 'sine']],
      ev: [[0.35, 'agBoil', { t: 4, dps: 13 }]] },
    // MAR
    { id: 'w70', sub: 'mar', n: 'Vórtice do Dragão Abissal', type: 'atk', cost: 32, cd: 12, r: [3, 22], sa: true, d: 'Um dragão de água sai de um redemoinho, sobe em espiral à sua volta e avança mordendo o inimigo.',
      a: [[0, S], [0.15, 'wCircleLow', 'out'], [0.3, 'wSummon', 'io'], [0.55, 'wCircleHigh', 'io'], [0.8, '~wCircleHigh', 'io'], [1.0, 'wHalo', 'back'], [1.2, 'wPushBoth', 'snap'], [1.4, 'wPushBoth'], [1.7, S, 'sine']],
      ev: [[0.3, 'agDragonVortex', { dmg: 92 }]] },
    { id: 'w71', sub: 'mar', n: 'Cauda do Dragão Abissal', type: 'atk', cost: 28, cd: 10, r: [1, 7], sa: true, d: 'Um dragão de água emerge atrás de você e varre toda a sua frente com o corpo e a cauda.',
      a: [[0, S], [0.15, 'wFlow', 'out'], [0.4, 'wCircleLow', 'io'], [0.62, 'wWhipWind', 'io'], [0.85, 'wWhipFin', 'snap'], [1.12, 'wWhipFin'], [1.5, S, 'sine']],
      ev: [[0.2, 'agDragonTail', { dmg: 74, R: 6.5 }]] },
    { id: 'w72', sub: 'mar', n: 'Cárcere Esférico', type: 'ctl', cost: 24, cd: 13, r: [1, 7], d: 'Prende o inimigo numa esfera de água por 3s (ele se afoga). Você fica parado com a mão estendida: se for atingido, a prisão se desfaz.',
      a: [[0, S], [0.12, 'wPullBoth', 'out'], [0.3, 'wPushR', 'snap'], [0.9, 'wGrip', 'sine'], [1.7, 'wPushR', 'sine'], [2.5, 'wGrip', 'sine'], [3.3, 'wGrip'], [3.6, S, 'sine']], dur: 3.6, noLock: true,
      ev: [[0.3, 'agPrison', { t: 3.2, dps: 16, dmg: 30 }]] },
    { id: 'w73', sub: 'mar', n: 'Cardume Faminto', type: 'atk', cost: 20, cd: 7, r: [3, 26], d: 'Quatro tubarões de água saltam de um esguicho e caçam o alvo numa velocidade absurda.',
      a: [[0, S], [0.12, 'wCircleLow', 'out'], [0.3, 'wPushBoth', 'snap'], [0.48, 'wPushBoth'], [0.75, S, 'sine']],
      ev: [[0.3, 'agSharks', { n: 4, dmg: 26, spd: 44 }]] },
    // CLIMA
    { id: 'w74', sub: 'clima', n: 'Monção', type: 'ctl', cost: 26, cd: 30, r: [0, 40], d: 'CLIMA (16s): chuva forte em toda a arena. Água +30%, fogo -40%, todos ficam MOLHADOS e dobradores de água se recuperam. Encerra a tempestade de areia.',
      a: [[0, S], [0.2, 'wHealHands', 'io'], [0.4, 'wRiseArms', 'io'], [0.55, 'wHalo', 'back'], [0.75, 'wHalo'], [1.0, S, 'sine']],
      ev: [[0.55, 'agMonsoon', { t: 16 }]] },
    { id: 'w75', sub: 'clima', n: 'Tromba d\'Água', type: 'atk', cost: 18, cd: 7, r: [3, 16], d: 'Uma coluna de água em espiral sobe sob o inimigo e o arremessa. Sem clima no céu, deixa uma garoa.',
      a: [[0, S], [0.13, 'wCircleLow', 'out'], [0.3, 'wRiseArms', 'snap'], [0.5, 'wRiseArms'], [0.8, S, 'sine']],
      ev: [[0.3, 'agSpout', { dmg: 52 }]] },
    // CURA / NÉVOA / PLANTAS
    { id: 'w76', sub: 'cura', n: 'Bálsamo das Marés', type: 'def', cost: 18, cd: 14, r: [0, 40], d: 'Luvas de água curam 110 em 4s (+40% na chuva) e limpam lentidão, prisão, queimadura, ressecamento e dobra de sangue.',
      a: [[0, S], [0.2, 'wHealHands', 'io'], [0.45, 'wCircleHigh', 'sine'], [0.7, 'wHealHands', 'sine'], [1.0, S, 'sine']],
      ev: [[0.2, 'agHeal', { t: 4, hp: 110 }]] },
    { id: 'w77', sub: 'nevoa', n: 'Manto de Neblina', type: 'def', cost: 16, cd: 14, r: [0, 40], d: 'Uma névoa espessa cobre a área por 6s: você quase some e anda mais rápido dentro dela; inimigos ficam lentos e molhados.',
      a: [[0, S], [0.15, 'wCircleHigh', 'out'], [0.35, 'wCircleLow', 'io'], [0.58, 'aArmsOut', 'io'], [0.8, S, 'sine']],
      ev: [[0.35, 'agMist', { t: 6, r: 6 }]] },
    { id: 'w78', sub: 'planta', n: 'Raízes do Pântano', type: 'ctl', cost: 16, cd: 9, r: [2, 14], d: 'Vinhas cheias de água brotam sob o inimigo, se enrolam nele e o prendem no lugar por 2,5s.',
      a: [[0, S], [0.13, 'wSquatPalms', 'out'], [0.3, 'wSummon', 'snap'], [0.5, 'wPullBoth', 'io'], [0.8, S, 'sine']],
      ev: [[0.3, 'agVines', { t: 2.5, dmg: 30 }]] },
  ];
  const L = G.MOVELIST.water;
  for (const m of NEW) if (!L.find((q) => q.id === m.id)) L.push(m);
  // sub-estilos dos golpes antigos: gelo e cura
  for (const m of L) {
    if (m.sub) continue;
    const s = JSON.stringify(m.ev || []) + m.n;
    if (/'ice'|"ice"|Gelo|Geada|Granizo|Congel|freeze|icespike/.test(s)) m.sub = 'gelo';
    else if (/"heal"|Cura|Vida|Orvalho/.test(s)) m.sub = 'cura';
    else if (/Névoa|Neblina|fog|mist/.test(s)) m.sub = 'nevoa';
  }
  G.WATER_SUBS = { gelo: 'Gelo', sangue: 'Sangue', mar: 'Mar', clima: 'Clima', cura: 'Cura', nevoa: 'Névoa', planta: 'Plantas' };
  G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { lava: '🌋', metal: '⚙', areia: '🏜', gelo: '❄', sangue: '🩸', mar: '🐉', clima: '🌧', cura: '💧', nevoa: '🌫', planta: '🌿' });
})();
