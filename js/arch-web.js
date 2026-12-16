// Arquétipos da TEIA (estilo aracnídeo): disparos de teia que prendem e deixam lento, redes, casulo,
// puxões (você até o inimigo ou o inimigo até você), balanços e mortais na teia, armadilhas no chão,
// sentido aranha (esquiva sozinho), muro e escudo de teia e as supremas (simbionte e troca de traje).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const inArena = (p, m = 1) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const WHITE = 0xf4f4ff, SYMB = 0x101016;
  // 1x1: o oponente; campanha: todos os inimigos (G.umbraFoes vem de arch-umbra, carregado depois)
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  // todos os inimigos num cone à frente
  function coneFoes(c, reach, ang, maxDy = 2.6) {
    const fw = c.fwdV, out = [];
    for (const f of foes(c)) {
      const d = tv.copy(f.pos).sub(c.pos); const dy = d.y; d.y = 0; const dist = d.length();
      if (dist > reach + 0.4 || dy > maxDy) continue;
      if (dist > 1.2 && Math.acos(G.clamp(d.normalize().dot(fw), -1, 1)) > ang + 0.15) continue;
      out.push(f);
    }
    return out;
  }
  const nearFoes = (c, at, r, maxY = 2.5) => foes(c).filter((f) => flatD(f.pos, at) < r + 0.4 && f.pos.y < maxY);

  // ---------------- poses do estilo (agachado de aranha, disparo de pulso, balanço, puxão) ----------------
  const PO = G.POSE;
  PO.xStance = { root: [0, -0.16, 0], hips: [0, 0.2, 0], spine: [0.36, 0.05], chest: [0.1, -0.15, 0], head: [-0.42, -0.12, 0], legL: [-0.75, 0, 0.5], shinL: [1.2], footL: [0.3], legR: [-0.15, 0, -0.55], shinR: [1.0], footR: [0.25], armL: [-1.1, 0, 0.5], foreL: [-0.5], handL: [-0.9], armR: [-0.35, 0, -0.7], foreR: [-1.3], handR: [-0.6] };
  PO.xShoot = { root: [0, -0.12, 0], hips: [0, 0.45, 0], spine: [0.25, 0.25], chest: [0.1, 0.4, 0], head: [-0.25, -0.6, 0], legR: [-0.8, 0, -0.35], shinR: [0.9], legL: [0.3, 0, 0.45], shinL: [0.7], armR: [-1.6, 0, 0.05], foreR: [0], handR: [-1.35], armL: [-0.4, 0, 0.7], foreL: [-1.5], handL: [-0.4] };
  PO.xShoot2 = { root: [0, -0.15, 0], spine: [0.3], chest: [0.1], head: [-0.3], legL: [-0.7, 0, 0.45], shinL: [1.0], legR: [-0.3, 0, -0.45], shinR: [0.9], armL: [-1.5, 0, -0.12], foreL: [-0.05], handL: [-1.35], armR: [-1.5, 0, 0.12], foreR: [-0.05], handR: [-1.35] };
  PO.xCrawl = { root: [0, -0.58, 0], spine: [1.0], chest: [0.25], head: [-0.85], legL: [-1.4, 0, 0.7], shinL: [2.2], footL: [0.4], legR: [-1.15, 0, -0.75], shinR: [2.1], footR: [0.4], armL: [-0.5, 0, 0.5], foreL: [-0.2], handL: [1.2], armR: [-0.65, 0, -0.45], foreR: [-0.2], handR: [1.2] };
  PO.xSwing = { spine: [-0.1], chest: [-0.15, 0.2, 0], head: [-0.3, -0.2, 0], armR: [-3.0, 0, -0.12], foreR: [-0.05], handR: [-0.3], armL: [-0.5, 0, 1.1], foreL: [-0.6], legL: [-1.25], shinL: [1.7], legR: [-0.45], shinR: [1.0], footL: [0.5], footR: [0.6] };
  PO.xPull = { root: [0, -0.1, 0], spine: [-0.3], chest: [-0.25], head: [-0.05], legL: [-0.9, 0, 0.3], shinL: [0.9], legR: [0.45, 0, -0.3], shinR: [0.45], armL: [0.35, 0, 0.45], foreL: [-2.1], handL: [0.6], armR: [0.35, 0, -0.45], foreR: [-2.1], handR: [0.6] };
  PO.xDropKick = { hips: [-0.6], spine: [-0.4], chest: [-0.2], head: [0.3], legL: [-1.6, 0, 0.12], shinL: [0.05], footL: [0.6], legR: [-1.6, 0, -0.12], shinR: [0.05], footR: [0.6], armL: [0.2, 0, 1.25], foreL: [-0.3], armR: [0.2, 0, -1.25], foreR: [-0.3] };
  PO.xSense = { root: [0, -0.12, 0], spine: [0.2], chest: [0, 0.15, 0], head: [-0.15, 0.35, 0.1], legL: [-0.6, 0, 0.45], shinL: [0.9], legR: [-0.2, 0, -0.5], shinR: [0.8], armL: [-2.2, 0, 0.55], foreL: [-2.3], handL: [0.3], armR: [-0.8, 0, -0.6], foreR: [-1.2], handR: [-0.8] };
  PO.xRoar = { root: [0, -0.25, 0], spine: [0.45], chest: [0.25], head: [-0.65], legL: [-0.6, 0, 0.65], shinL: [1.1], legR: [-0.6, 0, -0.65], shinR: [1.1], armL: [0.1, 0, 1.05], foreL: [-1.1], handL: [0.7], armR: [0.1, 0, -1.05], foreR: [-1.1], handR: [0.7] };

  // ---------------- texturas: teia redonda e fios cruzados ----------------
  function makeWebTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const g = cv.getContext('2d'), C = 128, N = 12;
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineCap = 'round'; g.lineWidth = 3;
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.cos(a) * 124, C + Math.sin(a) * 124); g.stroke(); }
    g.lineWidth = 2;
    for (let k = 1; k <= 6; k++) {
      const rr = k * 20; g.beginPath();
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, x = C + Math.cos(a) * rr, y = C + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y); else { const am = ((i - 0.5) / N) * Math.PI * 2, rm = rr * 0.88; g.quadraticCurveTo(C + Math.cos(am) * rm, C + Math.sin(am) * rm, x, y); }
      }
      g.stroke();
    }
    return new T.CanvasTexture(cv);
  }
  function makeWrapTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    for (let i = -128; i < 256; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
      g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
    }
    g.lineWidth = 1.2; for (let y = 10; y < 128; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + 6); g.stroke(); }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 2);
    return t;
  }
  const webTex = makeWebTex(), wrapTex = makeWrapTex();
  G.webTex = webTex;

  // geometrias e materiais compartilhados (nunca descartar)
  const strandG = new T.CylinderGeometry(1, 1, 1, 5, 1, true); strandG.rotateX(Math.PI / 2); strandG.userData.keep = true;
  const sphG = new T.SphereGeometry(1, 12, 8); sphG.userData.keep = true;
  const planeG = new T.PlaneGeometry(2, 2); planeG.userData.keep = true;
  const diskG = new T.CircleGeometry(1, 32); diskG.userData.keep = true;
  const cylG = new T.CylinderGeometry(1, 0.85, 1, 14, 1, true); cylG.translate(0, 0.5, 0); cylG.userData.keep = true;
  const MAT = {
    glob: new T.MeshBasicMaterial({ color: 0xf8f8ff }),
    globS: new T.MeshBasicMaterial({ color: 0x15151c }),
    shock: new T.MeshBasicMaterial({ color: 0xd8f4ff }),
    halo: new T.MeshBasicMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending }),
    net: new T.MeshBasicMaterial({ map: webTex, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }),
    netS: new T.MeshBasicMaterial({ map: webTex, color: 0x9ae8ff, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }),
  };

  // ---------------- utilidades ----------------
  const handP = (c, s) => c.rig.jointPos('hand' + (s || 'R'));
  const bodyP = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const ok = (res) => res === 'hit' || res === 'armor' || res === 'sa';
  const V = (p) => (typeof p === 'function' ? p() : p);
  // fio de teia entre dois pontos (que podem se mexer: funções)
  function strand(a, b, life, o = {}) {
    const a0 = o.alpha || 0.92;
    const mat = new T.MeshBasicMaterial({ color: o.color || WHITE, transparent: true, opacity: a0, depthWrite: false });
    const m = new T.Mesh(strandG, mat);
    const w = o.w || 0.02;
    let lastA = null, lastB = null;
    const upd = (e, k) => {
      const pa = V(a), pb = V(b);
      if (pa) lastA = pa.clone ? pa.clone() : pa; if (pb) lastB = pb.clone ? pb.clone() : pb;
      if (!lastA || !lastB) return;
      const len = lastA.distanceTo(lastB);
      m.position.copy(lastA).add(lastB).multiplyScalar(0.5);
      if (len > 1e-3) m.lookAt(lastB);
      m.scale.set(w, w, Math.max(0.01, len));
      mat.opacity = a0 * (k > 0.75 ? Math.max(0, (1 - k) / 0.25) : 1);
    };
    upd(null, 0);
    return FX.temp(m, life, upd);
  }
  G.webStrand = strand;
  const segSet = (m, A, B, w) => { const len = A.distanceTo(B); m.position.copy(A).add(B).multiplyScalar(0.5); if (len > 1e-3) m.lookAt(B); m.scale.set(w, w, Math.max(0.01, len)); };
  const thwip = (c, hand) => { const hp = handP(c, hand); FX.glow(hp, low() ? 2 : 5, { color: 0xffffff, size: 0.12, speed: 2.2, dir: c.fwdV.multiplyScalar(2) }); G.SFX.play('thwip', 0.6); };
  const splat = (p, r = 0.3) => { FX.glow(p, low() ? 4 : 10, { color: 0xffffff, size: 0.14, speed: 3 + r * 4 }); FX.ring(p.clone(), 0.1, 0.6 + r * 1.5, 0.25, { color: 0xffffff, alpha: 0.5, vertical: new T.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5) }); };
  // disco de teia no chão que aparece e some
  function groundWeb(p, r, life, col) {
    const mat = new T.MeshBasicMaterial({ map: webTex, color: col || 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    const m = new T.Mesh(diskG, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.position.set(p.x, 0.04, p.z); m.scale.setScalar(r);
    return FX.temp(m, life, (e, k) => { mat.opacity = 0.85 * Math.min(1, k * 8, (1 - k) * 4); });
  }

  // ---------------- estados: preso, lento, casulo, cego de teia ----------------
  // malha de teia enrolada no lutador (nas pernas quando preso, no corpo todo no casulo)
  function webbed(o, t, full) {
    if (!o || o.state === 'dead') return;
    const old = o.buffs.webbed;
    if (old && old.full && !full && old.t > t) return;
    const h = full ? 1.85 : 0.6, r = full ? 0.5 : 0.42;
    const mat = new T.MeshBasicMaterial({ map: wrapTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    const m = new T.Mesh(cylG, mat); m.scale.set(r, h, r); G.scene.add(m);
    o.addBuff('webbed', t, {
      full, t0: t,
      tick: (f, dt, b) => {
        const life = Math.min(1, (b.t0 - b.t) * 8, b.t * 4);
        mat.opacity = (low() ? 0.95 : 0.85) * life;
        m.position.set(f.pos.x, f.pos.y + (full ? 0.05 : 0), f.pos.z); m.rotation.y += dt * 0.6;
        if (!full && f.rootT <= 0 && b.t0 - b.t > 0.2) b.t = 0; // soltou
        if (f.state === 'dead') b.t = 0;
      },
      end: (f) => { G.scene.remove(m); mat.dispose(); if (f && f.state !== 'dead') FX.glow(f.pos.clone().setY(f.pos.y + (full ? 1 : 0.3)), low() ? 4 : 10, { color: 0xffffff, size: 0.12, speed: 3 }); },
    });
  }
  G.webRoot = (o, t) => {
    if (!o || o.state === 'dead') return;
    o.rootT = Math.max(o.rootT, t);
    webbed(o, t, false);
    FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'preso!', 'miss');
    G.SFX.play('webhit', 0.6);
  };
  G.webSlow = (o, t) => {
    if (!o || o.state === 'dead') return;
    o.slowT = Math.max(o.slowT, t);
    o.addBuff('webSlow', t, { acc: 0, tick: (f, dt, b) => {
      if ((b.acc -= dt) > 0) return; b.acc = low() ? 0.3 : 0.12;
      const jn = G.pick(['handL', 'handR', 'footL', 'footR', 'hips', 'chest']);
      FX.glow(f.rig.jointPos(jn), 1, { color: 0xffffff, size: 0.1, speed: 0.6, grav: 3, life: 0.8 });
      if (f.slowT <= 0) b.t = 0;
    } });
  };
  G.webCocoon = (o, t) => {
    if (!o || o.state === 'dead') return;
    o.rootT = Math.max(o.rootT, t);
    webbed(o, t, true);
    FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'casulo!', 'crit');
    G.SFX.play('webhit', 0.9);
  };
  G.webBlind = (o, t) => {
    if (!o || o.state === 'dead') return;
    o.blindT = Math.max(o.blindT || 0, t); o.sblindT = Math.max(o.sblindT || 0, t); // erra a mira e a IA hesita
    o.wblindUntil = G.W.time + t; // tela coberta de teia (no lugar da tela cinza da fumaça)
    const hp = o.rig.jointPos('head'); splat(hp, 0.2);
    FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'cego!', 'miss');
  };
  const shockFx = (o) => { const p = bodyP(o); FX.glow(p, low() ? 6 : 16, { color: 0x9ae8ff, size: 0.14, speed: 5 }); FX.flash(p, 0x9ae8ff, 1.3, 0.12); G.SFX.play('zap', 0.7); };

  // aplica os efeitos de teia de um golpe que acertou
  function applyWeb(c, o, res, p) {
    if (!o || o.state === 'dead') return;
    if (!ok(res)) { if (res === 'block' && p.slow) G.webSlow(o, p.slow * 0.35); return; }
    if (p.shock) shockFx(o);
    if (p.cocoon) G.webCocoon(o, p.cocoon);
    else if (p.root) G.webRoot(o, p.root);
    if (p.slow) G.webSlow(o, p.slow);
    if (p.blind) G.webBlind(o, p.blind);
    if (p.yank && c && c.state !== 'dead') pullTo(c, o, p.yank);
  }
  G.webApply = applyWeb;
  // puxa o inimigo (no estado de golpe) até perto de c
  function pullTo(c, o, stop = 1.4, up = 0) {
    if (o.state !== 'hit') return;
    const toC = tv.copy(c.pos).sub(o.pos).setY(0); const dd = toC.length(); if (dd < 0.01) return; toC.divideScalar(dd);
    const v = Math.min(40, Math.max(0, dd - stop) * 5.2);
    o.vel.x = toC.x * v; o.vel.z = toC.z * v;
    if (up) { o.vel.y = up; o.grounded = false; }
  }

  // ---------------- DISPARO DE TEIA (bolinha, rajada, rede, elétrica, granada) ----------------
  function globMesh(r, p, c) {
    const g = new T.Group();
    const m = new T.Mesh(sphG, p.shock ? MAT.shock : c.buffs.symbiote ? MAT.globS : MAT.glob); m.scale.set(r, r * 0.85, r * 1.25); g.add(m);
    if (p.shock) { const h = new T.Mesh(sphG, MAT.halo); h.scale.setScalar(r * 1.8); g.add(h); }
    return g;
  }
  function netMesh(r, p) {
    const g = new T.Group();
    const m = new T.Mesh(planeG, p.shock ? MAT.netS : MAT.net); m.scale.setScalar(r); g.add(m);
    return g;
  }
  A.webShot = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const fire = () => {
        if (c.state === 'dead' || !c.opp) return;
        const hand = p.hand === 'both' ? (i % 2 ? 'L' : 'R') : p.hand || (n > 1 ? (i % 2 ? 'L' : 'R') : 'R');
        const r = p.size || 0.2;
        let start;
        if (p.from === 'above') start = c.pos.clone().add(new T.Vector3(G.rand(-1.2, 1.2), 0, G.rand(-1.2, 1.2))).setY(c.pos.y + 2.4);
        else start = handP(c, hand).add(c.fwdV.multiplyScalar(0.25));
        const mesh = p.net ? netMesh(r, p) : globMesh(r, p, c);
        const pr = new G.Proj({
          mesh, owner: c, el: 'web', phase: 'fly', pos: start, spd: p.spd || 30, dmg: p.dmg != null ? p.dmg : 12, kb: p.kb != null ? p.kb : 1.5, up: p.up || 0, stun: p.stun, heavy: p.heavy, ub: p.ub,
          r, life: p.life || 2.2, home: p.home || 0, lead: p.lead != null ? p.lead : 0.2, ang: p.spread ? (i - (n - 1) / 2) * p.spread : 0, spinV: new T.Vector3(), clash: !p.net, grav: p.arc || 0,
        });
        pr.r0 = r;
        if (p.arc) pr.aimPoint = c.aimPos(0.3).setY(0.2);
        pr.trail = (q) => { if (Math.random() < (low() ? 0.25 : 0.6)) FX.glow(q.pos, 1, { color: p.shock ? 0x9ae8ff : 0xffffff, size: 0.1, speed: 0.3, life: 0.5 }); };
        pr.vis = (q) => {
          if (p.net && q.phase === 'fly') { const s = Math.min(p.grow || 3.2, 1 + q.t * 7); q.mesh.scale.setScalar(s); q.r = q.r0 * s; q.mesh.lookAt(tv2.copy(q.pos).add(q.vel)); q.mesh.rotateZ(q.t * 2); }
          else if (!p.net) q.mesh.lookAt(tv2.copy(q.pos).add(q.vel));
        };
        pr.onHit = (q, o, res) => applyWeb(q.owner, o, res, p);
        pr.onDie = (q) => {
          splat(q.pos, q.r);
          if (p.boom) webBurst(q.owner, q.pos.clone(), p.boom, p, q.hitSet);
          else if (q.pos.y < 0.4) groundWeb(q.pos, 0.5 + q.r, 1.6);
          G.SFX.play('webhit', 0.4);
        };
        pr.launch();
        G.W.add(pr);
        if (p.from !== 'above') { thwip(c, hand); strand(() => handP(c, hand), () => (pr.dead ? null : pr.pos), 0.16, { w: 0.012 }); }
      };
      const delay = (p.wait || 0) + (p.seq ? i * (p.gap || 0.1) : 0);
      if (delay > 0) G.W.later(delay, () => { if (c.state === 'move' || p.force) fire(); }, c); else fire();
    }
  };
  // estouro de teia (granada, chuva): prende quem estiver no raio
  function webBurst(c, pos, r, p, skip) {
    pos.y = Math.max(0.1, pos.y);
    groundWeb(pos, r * 1.1, 3.5);
    FX.ring(pos.clone().setY(0.12), 0.2, r * 1.2, 0.35, { color: 0xffffff, alpha: 0.6 });
    FX.glow(pos, low() ? 8 : 22, { color: 0xffffff, size: 0.14, speed: 6 });
    G.SFX.play('webhit', 0.8);
    for (const o of nearFoes(c, pos, r)) {
      if (skip && skip.has(o)) continue;
      const res = G.hit(o, { src: c, dmg: p.boomDmg || p.dmg || 10, kb: 1, up: 0, stun: p.stun || 0.4, el: 'web', dir: dirTo(pos, o.pos) });
      applyWeb(c, o, res, { root: p.root, slow: p.slow, cocoon: p.cocoon, shock: p.shock });
    }
  }
  A.webBurst = (c, p) => webBurst(c, p.at === 'self' ? c.pos.clone() : c.aimPos(0.2), p.r || 2.5, p);

  // ---------------- PUXÃO: você vai até o inimigo / foge / sobe (zip) ----------------
  // move o lutador por um caminho (o caminho manda na posição; a gravidade fica desligada)
  function pathMove(c, dur, fn, o = {}) {
    c.vel.set(0, 0, 0);
    const last = c.pos.clone();
    const hitS = new Set();
    const D = (c.dash = {
      vel: new T.Vector3(), t: dur, noGrav: true, hit: null, r: o.r || 1.3,
      trail: (f, dt) => {
        const u = G.clamp(1 - D.t / dur, 0, 1);
        const q = fn(u);
        if (dt > 0) D.vel.copy(q).sub(last).divideScalar(dt);
        last.copy(q); f.pos.copy(q);
        // o caminho acerta todos os inimigos por onde passa (cada um uma vez)
        if (o.hit) {
          const body = tv2.copy(f.pos).setY(f.pos.y + 1).clone();
          for (const e of foes(f)) {
            if (hitS.has(e) || G.bodyDist(e, body) > (o.r || 1.3)) continue;
            hitS.add(e);
            const dv = D.vel.lengthSq() > 0.01 ? D.vel.clone().setY(0) : f.fwdV;
            const res = G.hit(e, Object.assign({ src: f, dir: dv }, o.hit));
            if (o.onHit) o.onHit(e, res);
          }
        }
        if (o.face !== false && Math.hypot(D.vel.x, D.vel.z) > 1) f.yaw = Math.atan2(D.vel.x, D.vel.z);
        if (Math.random() < (low() ? 0.2 : 0.5)) FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: 0xffffff, size: 0.12, speed: 0.4, life: 0.4 });
        if (o.trail) o.trail(f, u);
      },
      end: (f) => { f.vel.copy(D.vel).multiplyScalar(o.carry != null ? o.carry : 0.25); if (o.end) o.end(f); },
    });
    return D;
  }
  A.zip = (c, p) => {
    const o = c.opp, hand = p.hand || 'R';
    const toO = o.pos.clone().sub(c.pos).setY(0), dO = toO.length();
    const fw = dO > 0.01 ? toO.clone().divideScalar(dO) : c.fwdV;
    const rt = new T.Vector3(-fw.z, 0, fw.x);
    const S = c.pos.clone();
    let E, anchor;
    if (p.to === 'target') {
      const d = Math.max(0.2, Math.min(p.dist || 15, dO - (p.stop != null ? p.stop : 1.1)));
      E = S.clone().addScaledVector(fw, d); E.y = Math.max(0, o.pos.y * 0.8);
      anchor = () => bodyP(o);
    } else if (p.to === 'up') {
      E = S.clone().setY(S.y + (p.h || 5)); const top = E.clone().setY(E.y + 9); anchor = () => top;
    } else {
      const dir = p.to === 'side' ? rt.clone().multiplyScalar(p.side || (Math.random() < 0.5 ? 1 : -1)) : p.to === 'front' ? fw.clone() : fw.clone().multiplyScalar(-1);
      E = S.clone().addScaledVector(dir, p.dist || 7); E.y = p.endY || 0; inArena(E, 1);
      const far = E.clone().addScaledVector(dir, 4).setY(9); anchor = () => far;
    }
    const dist = S.distanceTo(E), dur = Math.max(0.1, dist / (p.spd || 28));
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    pathMove(c, dur, (u) => tv2.copy(S).lerp(E, G.E.out(u)).clone(), {
      hit: p.dmg ? { dmg: p.dmg, kb: p.kb || 6, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: 'web', ub: p.ub } : null, r: 1.3,
      face: p.to === 'target' || p.to === 'front', carry: p.to === 'up' ? 0 : p.carry,
      end: (f) => { if (p.to === 'up') f.vel.set(0, 0, 0); A.face(f); },
    });
    thwip(c, hand); G.SFX.play('zip', 0.7);
    strand(() => handP(c, hand), anchor, dur + 0.08);
  };

  // ---------------- BALANÇO / MORTAL / BOTE: caminho em arco ----------------
  function travel(c, p, line) {
    const o = c.opp;
    const S = c.pos.clone();
    const toO = o.pos.clone().sub(S).setY(0), dO = toO.length();
    const fw = dO > 0.01 ? toO.clone().divideScalar(dO) : c.fwdV;
    const rt = new T.Vector3(-fw.z, 0, fw.x);
    const side = p.side || (Math.random() < 0.5 ? 1 : -1);
    let E, circ = null;
    const op = o.pos.clone().setY(0);
    switch (p.to) {
      case 'through': E = op.clone().addScaledVector(fw, p.beyond != null ? p.beyond : 3); break;
      case 'over': E = op.clone().addScaledVector(fw, p.beyond != null ? p.beyond : 2.2); break;
      case 'target': E = op.clone().addScaledVector(fw, -(p.stop != null ? p.stop : 0.9)); break;
      case 'back': E = S.clone().addScaledVector(fw, -(p.dist || 7)); break;
      case 'side': E = S.clone().addScaledVector(rt, side * (p.dist || 5)); break;
      case 'circle': { const rel = S.clone().sub(op).setY(0); if (rel.length() < 2) rel.setLength(3); circ = { c: op, rel, ang: side * (p.ang || 1.5) }; E = op.clone().add(rel.clone().applyAxisAngle(Y, circ.ang)); break; }
      default: E = S.clone().addScaledVector(fw, p.dist || 6);
    }
    if (p.max && !circ) { const d = tv.copy(E).sub(S).setY(0); if (d.length() > p.max) E = S.clone().add(d.setLength(p.max)); }
    E.y = p.endY != null ? p.endY : 0; inArena(E, 1);
    const h = p.h != null ? p.h : 2, dur = p.t || 0.45, ease = G.E[p.ease || 'sine'];
    const fn = (u) => {
      const k = ease(u);
      const q = circ ? circ.c.clone().add(circ.rel.clone().applyAxisAngle(Y, circ.ang * k)) : S.clone().lerp(E, k);
      q.y = G.lerp(S.y, E.y, k) + h * Math.sin(Math.PI * u);
      return inArena(q, 0.6);
    };
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    const land = p.land;
    const m = c.move;
    pathMove(c, dur, fn, {
      hit: p.dmg ? { dmg: p.dmg, kb: p.kb || 8, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: 'web', ub: p.ub } : null, r: p.r || 1.4, face: true, carry: p.carry,
      end: (f) => { A.face(f); if (land && f.state === 'move' && f.move === m) landHit(f, land); },
    });
    if (line) {
      const mid = circ ? circ.c.clone() : S.clone().lerp(E, 0.5); mid.y = (p.anchorY || 10);
      mid.addScaledVector(fw, 1);
      strand(() => handP(c, p.hand || 'R'), mid, dur * 0.92, { w: 0.022 });
      thwip(c, p.hand || 'R'); G.SFX.play('zip', 0.6);
    } else G.SFX.play('whoosh', 0.6);
  }
  function landHit(c, L) {
    const at = c.pos.clone().setY(0.1);
    FX.ring(at, 0.3, (L.r || 2.2) * 1.2, 0.35, { color: L.color || 0xffffff, alpha: 0.6 }); FX.dust(c.pos, 12, { spread: 1.6 }); FX.shake(0.35); G.SFX.play('land', 0.9);
    if (L.web) groundWeb(at, L.r || 2.2, 2.5);
    for (const o of nearFoes(c, at, L.r || 2.2, 2.2)) {
      const res = G.hit(o, { src: c, dmg: L.dmg || 30, kb: L.kb || 8, up: L.up || 3, heavy: L.heavy, stun: L.stun, el: 'web', ub: L.ub, dir: dirTo(at, o.pos) });
      applyWeb(c, o, res, L);
      if (L.venom && ok(res)) G.webVenom(o, c, L.venom, L.venomDps || 10);
      if (L.para && ok(res)) G.webPara(o, L.para);
    }
  }
  A.swing = (c, p) => travel(c, p, p.line !== false);
  A.hop = (c, p) => travel(c, p, !!p.line);
  // mergulho do alto até o inimigo (depois de grudar no ar)
  A.diveKick = (c, p) => {
    const o = c.opp, S = c.pos.clone();
    const E = o.pos.clone().setY(0); const d = tv.copy(E).sub(S).setY(0); const dl = d.length();
    if (dl > (p.max || 12)) E.copy(S).add(d.setLength(p.max || 12)).setY(0);
    const dur = p.t || 0.3, m = c.move;
    pathMove(c, dur, (u) => S.clone().lerp(E, G.E.in(u)), {
      hit: { dmg: p.dmg || 40, kb: p.kb || 12, up: p.up || 4, heavy: p.heavy, el: 'web', ub: true, stun: p.stun }, r: 1.5,
      end: (f) => { A.face(f); if (p.land && f.state === 'move' && f.move === m) landHit(f, p.land); },
    });
    G.SFX.play('whoosh', 0.8);
  };
  // estilingue: fios esticados atrás (prepara), depois você é lançado (use 'swing' to: 'through' em seguida)
  A.sling = (c, p) => {
    const t = p.t || 0.35;
    for (const s of [1, -1]) {
      const post = c.pos.clone().addScaledVector(c.rightV, s * 2.6).addScaledVector(c.fwdV, 1.2).setY(2.2);
      strand(() => handP(c, s > 0 ? 'R' : 'L'), post, t + 0.1, { w: 0.022 });
      FX.glow(post, 4, { color: 0xffffff, size: 0.15, speed: 1 });
    }
    c.vel.addScaledVector(c.fwdV, -4);
    G.SFX.play('thwip', 0.7);
  };

  // ---------------- PUXAR O INIMIGO ----------------
  A.yank = (c, p) => {
    const o = c.opp, hand = p.hand || 'R';
    const d = o.pos.clone().sub(c.pos).setY(0), dist = d.length();
    const hits = !(dist > (p.range || 14) || o.inv > 0 || o.hidden || o.state === 'dead');
    strand(() => handP(c, hand), hits ? () => bodyP(o) : c.front(Math.min(dist, p.range || 14), 1.1), p.hold || 0.4, { w: 0.024 });
    if (p.both) strand(() => handP(c, 'L'), hits ? () => bodyP(o) : c.front(Math.min(dist, p.range || 14), 1.0), p.hold || 0.4, { w: 0.024 });
    thwip(c, hand); G.SFX.play('zip', 0.8);
    if (!hits) return;
    const res = G.hit(o, { src: c, dmg: p.dmg || 8, kb: 0, up: 0, stun: p.stun || 0.7, el: 'web', ub: p.ub, dir: d.clone().normalize() });
    if (res !== 'hit') { if (ok(res)) FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'não saiu do lugar', 'miss'); return; }
    const toC = c.pos.clone().sub(o.pos).setY(0).normalize();
    if (p.toss) { // arremessa por cima de você
      o.endMove(true); o.knockdown(toC, p.toss, p.up || 10);
      G.W.later(0.55, () => { if (o.state !== 'dead') FX.glow(bodyP(o), 8, { color: 0xffffff, speed: 3 }); }, c);
    } else if (p.trip) { // puxa as pernas: cai
      o.endMove(true); o.knockdown(toC, p.trip, 4);
      G.SFX.play('heavy', 0.6);
    } else if (p.slam) { // levanta e esmaga no chão
      o.stun = Math.max(o.stun, (p.slamT || 0.45) + 0.4);
      o.vel.set(toC.x * 2, p.up || 10, toC.z * 2); o.grounded = false;
      G.W.later(p.slamT || 0.45, () => {
        if (o.state === 'dead' || c.state === 'dead') return;
        strand(() => handP(c, hand), () => bodyP(o), 0.25, { w: 0.026 });
        const r2 = G.hit(o, { src: c, dmg: p.slam, kb: 2, up: 0, heavy: true, el: 'web', ub: true, dir: toC.clone() });
        if (r2 && r2 !== 'block' && r2 !== 'parry') { o.vel.y = -18; FX.shake(0.5); }
      }, c);
    } else {
      pullTo(c, o, p.stop || 1.4, p.up || 0);
      if (p.root) G.W.later(0.35, () => { if (o.state !== 'dead') G.webRoot(o, p.root); }, c);
      if (p.slow) G.webSlow(o, p.slow);
    }
  };
  // os dois se puxam e se encontram no meio
  A.pairPull = (c, p) => {
    const o = c.opp, d = o.pos.clone().sub(c.pos).setY(0), dist = d.length();
    strand(() => handP(c, 'R'), () => bodyP(o), 0.35); strand(() => handP(c, 'L'), () => bodyP(o), 0.35);
    thwip(c, 'R'); G.SFX.play('zip', 0.8);
    if (dist > (p.range || 14) || o.inv > 0 || o.hidden || o.state === 'dead' || dist < 2) return;
    const res = G.hit(o, { src: c, dmg: p.dmg || 6, kb: 0, stun: 0.9, el: 'web', dir: d.clone().normalize() });
    const S = c.pos.clone(), fw = d.clone().divideScalar(dist);
    const meet = res === 'hit' ? dist / 2 - 0.6 : dist - 1.2;
    const E = S.clone().addScaledVector(fw, Math.max(0, meet));
    if (res === 'hit') { const toC = fw.clone().multiplyScalar(-1); const v = Math.max(0, dist / 2 - 0.6) * 5.2; o.vel.x = toC.x * v; o.vel.z = toC.z * v; }
    pathMove(c, p.t || 0.25, (u) => S.clone().lerp(E, G.E.out(u)), { face: true, end: (f) => A.face(f) });
  };

  // ---------------- CHICOTE / PIÃO DE TEIA ----------------
  A.webLash = (c, p) => {
    const reach = p.reach || 5, ang = p.ang || 0.5, hand = p.hand || 'R';
    const a0 = -ang * 1.3, a1 = ang * 1.3, dur = 0.16;
    let tt = 0;
    const tip = () => { tt = Math.min(1, tt + 1 / 12); const a = G.lerp(a0, a1, tt); return c.pos.clone().add(c.fwdV.applyAxisAngle(Y, a).multiplyScalar(reach)).setY(c.pos.y + 1.1); };
    strand(() => handP(c, hand), tip, dur + 0.1, { w: 0.03 });
    FX.arc(c.pos, reach * 0.85, c.yaw - Math.PI / 2 - ang * 1.3, c.yaw - Math.PI / 2 + ang * 1.3, c.pos.y + 1.1, { th: 0.035, life: 0.25, alpha: 0.7, color: 0xffffff, spin: 3 });
    G.SFX.play('thwip', 0.7);
    for (const o of coneFoes(c, reach, ang, 3)) {
      const res = G.hit(o, { src: c, dmg: p.dmg || 24, kb: p.kb || 6, up: p.up || 0, stun: p.stun || 0.4, el: 'web', dir: dirTo(c.pos, o.pos) });
      applyWeb(c, o, res, p);
      if (p.pull && res === 'hit') pullTo(c, o, 1.6);
    }
  };
  A.webWhirl = (c, p) => {
    const r = p.r || 4, n = low() ? 4 : 8, ctr = c.pos.clone();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      let k = 0;
      strand(() => handP(c, i % 2 ? 'L' : 'R'), () => { k += 0.08; const aa = a + k * 2.5; return ctr.clone().add(new T.Vector3(Math.sin(aa) * r, 0, Math.cos(aa) * r)).setY(c.pos.y + 1 + Math.sin(k * 3 + i) * 0.3); }, 0.45, { w: 0.018 });
    }
    FX.ring(ctr.clone().setY(c.pos.y + 1), 0.3, r * 1.1, 0.35, { color: 0xffffff, alpha: 0.5 });
    G.SFX.play('thwip', 0.8); G.SFX.play('whoosh', 0.6);
    for (const o of foes(c)) {
      if (flatD(o.pos, ctr) > r + 0.3 || Math.abs(o.pos.y - c.pos.y) > 2.5) continue;
      const res = G.hit(o, { src: c, dmg: p.dmg || 26, kb: p.kb || 12, up: p.up || 3, stun: p.stun, el: 'web', dir: dirTo(ctr, o.pos), ub: p.ub });
      applyWeb(c, o, res, p);
    }
  };

  // ---------------- ENTULHO: puxa um pedaço do chão com a teia e arremessa ----------------
  A.debris = (c, p) => {
    const side = p.side || 1, size = p.size || 0.7;
    const off = new T.Vector3(2.4 * side, 0, 0.6);
    const start = c.pos.clone().add(off.clone().applyAxisAngle(Y, c.yaw)).setY(-0.3);
    const hold = start.clone().setY(c.pos.y + 2.2);
    const mesh = FX.mkRock(size);
    const pr = new G.Proj({
      mesh, owner: c, el: 'web', phase: 'rise', pos: start.clone(), start, hold, follow: new T.Vector3(1.4 * side, 2.2, 0.4), riseT: 0.3, holdT: p.hold || 0.25,
      spd: p.spd || 24, dmg: p.dmg || 40, kb: p.kb || 12, up: p.up || 4, heavy: p.heavy, r: size * 0.9, life: 2.5, lead: 0.25,
    });
    pr.onDie = (q) => { FX.debris(q.pos, 6, { speed: 5, size: Math.max(0.6, size * 1.4) }); FX.dust(q.pos, 8, { spread: 1.5 }); G.SFX.play('crack', 0.7); };
    pr.onHit = (q, o, res) => applyWeb(q.owner, o, res, p);
    G.W.add(pr);
    FX.dust(start.clone().setY(0), 10, { spread: 1.2 }); FX.crack(start, 1.6, 3); G.SFX.play('rock', 0.6);
    strand(() => handP(c, side > 0 ? 'L' : 'R'), () => (pr.dead || pr.phase === 'fly' ? null : pr.pos), 0.6, { w: 0.022 });
    thwip(c, side > 0 ? 'L' : 'R');
  };

  // ---------------- ARMADILHA DE TEIA (chão) ----------------
  class WebTrap {
    constructor(o) {
      Object.assign(this, { r: 1.4, dur: 9, arm: 0.4, root: 1.8, dmg: 12, stun: 0.5, field: false, spring: 0, shock: 0, tickT: 0.5, slow: 0 }, o);
      this.pos = this.pos.clone().setY(0); this.hitT = 0;
      this.mat = new T.MeshBasicMaterial({ map: webTex, color: this.shock ? 0xaee8ff : 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const m = new T.Mesh(diskG, this.mat); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.position.copy(this.pos).setY(0.035); m.scale.setScalar(this.r);
      G.scene.add(m); this.disk = m;
      FX.glow(this.pos.clone().setY(0.2), low() ? 4 : 10, { color: 0xffffff, size: 0.12, speed: 2 });
    }
    update(dt) {
      this.t += dt;
      const life = Math.max(0, Math.min(1, this.t * 5, (this.dur - this.t) * 2));
      this.mat.opacity = (this.field ? 0.75 : 0.5) * life;
      if (this.shock && Math.random() < (low() ? 0.1 : 0.3)) { const a = Math.random() * 6.283, rr = Math.random() * this.r; FX.glow(tv.set(this.pos.x + Math.cos(a) * rr, 0.15, this.pos.z + Math.sin(a) * rr), 1, { color: 0x9ae8ff, size: 0.12, speed: 2 }); }
      const c = this.owner;
      if (this.t <= this.arm) return this.t < this.dur;
      const inside = foes(c).filter((o) => !o.hidden && o.pos.y < 0.7 && flatD(o.pos, this.pos) < this.r + 0.25);
      if (this.field) { // chão grudento / rede elétrica: efeito em todos que estiverem dentro
        this.hitT -= dt;
        const tick = this.dmg && this.hitT <= 0 && inside.length;
        if (tick) this.hitT = this.tickT;
        for (const o of inside) {
          o.slowT = Math.max(o.slowT, 0.35);
          if (this.rootIn) o.rootT = Math.max(o.rootT, 0.25);
          if (tick) {
            const res = G.hit(o, { src: c, dmg: this.dmg, kb: 0.2, stun: this.stun, minor: true, el: 'web', dir: dirTo(this.pos, o.pos) });
            if (this.shock && ok(res)) shockFx(o);
          }
        }
      } else if (inside.length) {
        const o = inside[0];
        { // armadilha: dispara uma vez
          const res = G.hit(o, { src: c, dmg: this.dmg, kb: 0, up: this.spring || 0, heavy: !!this.spring, stun: this.stun, el: 'web', ub: true, dir: tv.copy(o.pos).sub(this.pos).setY(0).clone() });
          FX.glow(this.pos.clone().setY(0.5), low() ? 8 : 20, { color: 0xffffff, size: 0.15, speed: 5 });
          FX.ring(this.pos.clone().setY(0.1), 0.2, this.r * 1.6, 0.3, { color: 0xffffff, alpha: 0.6 });
          G.SFX.play(this.spring ? 'boing' : 'webhit', 0.9);
          if (!this.spring) applyWeb(c, o, res, { root: this.root, shock: this.shock, slow: this.slow });
          return false;
        }
      }
      return this.t < this.dur;
    }
    cleanup() { G.scene.remove(this.disk); this.mat.dispose(); }
  }
  G.WebTrap = WebTrap;
  A.webTrap = (c, p) => {
    const mk = (pos) => G.W.add(new WebTrap(Object.assign({ owner: c, pos: inArena(pos, 0.8) }, p)));
    if (p.ring) {
      const n = p.n || 4;
      for (let i = 0; i < n; i++) { const a = c.yaw + (i / n) * Math.PI * 2 + Math.PI / n; mk(c.pos.clone().add(new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.dist || 2.8))); }
    } else mk(p.at === 'self' ? c.pos.clone() : p.at === 'front' ? c.front(p.dist || 2.5, 0) : c.aimPos(0.35));
    thwip(c, 'R'); thwip(c, 'L');
  };

  // ---------------- MURO DE TEIA (sólido: segura golpes e projéteis) ----------------
  class WebWall extends G.Solid {
    damage(d) {
      this.hp -= d; this.shk = 0.12;
      FX.glow(tv.set(this.pos.x, Math.max(0.6, this.top * 0.6), this.pos.z), low() ? 3 : 8, { color: 0xffffff, size: 0.14, speed: 3 });
      G.SFX.play('webhit', 0.5);
      if (this.hp <= 0) this.shatter();
    }
    shatter() {
      if (this.dead) return;
      this.dead = true; this.solid = false;
      FX.glow(tv.set(this.pos.x, 1.2, this.pos.z), low() ? 8 : 24, { color: 0xffffff, size: 0.16, speed: 6 });
      G.SFX.play('thwip', 0.6);
    }
  }
  A.webWall = (c, p) => {
    const n = p.n || 1, w = p.w || 2.6, h = p.h || 2.6;
    for (let i = 0; i < n; i++) {
      const g = new T.Group();
      const pl = new T.Mesh(planeG, MAT.net);
      pl.scale.set(w / 2, h / 2, 1); pl.position.y = h / 2; g.add(pl);
      for (const s of [-1, 1]) { const post = new T.Mesh(strandG, MAT.glob); post.scale.set(0.03, 0.03, h); post.rotation.x = -Math.PI / 2; post.position.set(s * w / 2, h / 2, 0); g.add(post); }
      const sideOff = (i - (n - 1) / 2) * (w + 0.3);
      const pos = c.front(p.dist || 2.2, 0).addScaledVector(c.rightV, sideOff).setY(0);
      G.W.add(new WebWall({ mesh: g, owner: c, pos, yaw: c.yaw, hx: w / 2, hz: 0.18, h, hp: p.hp || 140, life: p.life || 5, riseT: 0.2, wall: true, el: 'web' }));
    }
    thwip(c, 'R'); thwip(c, 'L');
  };

  // ---------------- ESCUDO DE TEIA: rebate projéteis ----------------
  A.webShield = (c, p) => {
    const t = p.t || 1.6;
    const mat = new T.MeshBasicMaterial({ map: webTex, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    const m = new T.Mesh(diskG, mat); m.scale.setScalar(1.1); G.scene.add(m);
    c.addBuff('reflect', t, {
      t0: t,
      tick: (f, dt, b) => {
        const life = Math.min(1, (b.t0 - b.t) * 8, b.t * 5);
        m.position.copy(f.front(0.75, 1.15)); m.lookAt(f.front(3, 1.15)); m.rotateZ((b.t0 - b.t) * 9);
        mat.opacity = 0.9 * life;
      },
      end: () => { G.scene.remove(m); mat.dispose(); },
    });
    thwip(c, 'R'); thwip(c, 'L');
  };

  // ---------------- CASULO PROTETOR: você se enrola na teia (armadura, não anda) ----------------
  A.selfCocoon = (c, p) => {
    const t = p.t || 2.5;
    c.addBuff('webArmor', t, { val: p.val || 0.6 });
    c.rootT = Math.max(c.rootT, t);
    webbed(c, t, true);
    G.SFX.play('webhit', 0.8);
  };

  // ---------------- SENTIDO ARANHA: esquiva sozinho dos golpes por alguns segundos ----------------
  A.sense = (c, p) => {
    const t = p.t || 4;
    const head = () => c.rig.jointPos('head').setY(c.rig.jointPos('head').y + 0.15);
    c.addBuff('spiderSense', t, {
      cd: 0, gap: p.gap || 0.45, counter: p.counter, once: p.once, acc: 0,
      tick: (f, dt, b) => {
        b.cd -= dt;
        if ((b.acc -= dt) > 0) return; b.acc = low() ? 0.45 : 0.22;
        const hp = head(), a = Math.random() * 6.283;
        FX.streak(hp, new T.Vector3(Math.cos(a), G.rand(0.2, 0.8), Math.sin(a)), 0.5, { speed: 3, life: 0.25, color: p.counter ? 0xffb0b0 : 0xfff0f0, alpha: 0.7, w: 1.4 });
      },
    });
    const hp = head();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; FX.streak(hp, new T.Vector3(Math.cos(a), 0.4, Math.sin(a)), 0.7, { speed: 5, life: 0.35, color: 0xffd0d0, alpha: 0.8, w: 1.6 }); }
    FX.ring(hp, 0.1, 0.9, 0.35, { color: 0xffc0c0, alpha: 0.6 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.3), p.counter ? 'contra-ataque!' : 'sentido aranha!', 'heal');
    G.SFX.play('sense', 0.9);
  };
  // gancho do G.hit: true = esquivou
  let counterMove = null;
  G.webSense = (tgt, o) => {
    const b = tgt.buffs.spiderSense;
    if (!b || o.minor || b.cd > 0) return false;
    if (['dead', 'down', 'hit', 'win'].includes(tgt.state) || tgt.rootT > 0 || tgt.remote) return false;
    if (tgt.state === 'move' && tgt.move && (tgt.move.sup || tgt.move.id === 'tcx')) return false;
    b.cd = b.gap;
    const src = o.src;
    const from = src && src.pos ? tv.copy(tgt.pos).sub(src.pos).setY(0) : G.fwd(tgt.yaw).multiplyScalar(-1);
    if (from.lengthSq() < 1e-4) from.copy(G.fwd(tgt.yaw)).multiplyScalar(-1);
    from.normalize();
    const sd = Math.random() < 0.5 ? 1 : -1;
    const side = new T.Vector3(-from.z * sd, 0, from.x * sd);
    const hp = tgt.rig.jointPos('head');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; FX.streak(hp, new T.Vector3(Math.cos(a), 0.5, Math.sin(a)), 0.6, { speed: 5, life: 0.3, color: 0xffd0d0, alpha: 0.8, w: 1.5 }); }
    FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'esquivou!', 'miss');
    G.SFX.play('sense', 0.6);
    tgt.endMove(true);
    if (b.counter === 'kick' && src && src.state !== 'dead' && src.pos && tgt.distOpp() < 7) {
      counterMove = counterMove || G.MOVES.tcx || G.compileMove({ id: 'tcx', n: 'Contra-Ataque Aranha', type: 'atk', cost: 0, cd: 0, r: [0, 7], d: '', basic: false,
        a: [[0, 'tuck', 'snap'], [0.28, 'tuck'], [0.34, 'xDropKick', 'snap'], [0.62, 'xStance', 'sine']], flip: [[0.02, 0.3, 1]],
        ev: [[0, 'hop', { to: 'over', h: 2.6, t: 0.3, beyond: 1.3, inv: 0.45 }], [0.34, 'melee', { dmg: 36, kb: 13, up: 5, reach: 1.1, rad: 1.4, ub: true }]] }, 'web');
      tgt.inv = Math.max(tgt.inv, 0.45);
      tgt.startMove(counterMove);
      b.t = 0; // contra-ataque: uma vez só
      return true;
    }
    tgt.state = 'dodge'; tgt.stun = 0.32; tgt.inv = Math.max(tgt.inv, 0.4);
    tgt.vel.set(side.x * 14 + from.x * 4, tgt.grounded ? 3.5 : Math.max(tgt.vel.y, 2), side.z * 14 + from.z * 4); tgt.grounded = false;
    const left = side.x * G.fwd(tgt.yaw).z - side.z * G.fwd(tgt.yaw).x > 0;
    tgt.anim.play((left ? G.CLIPS.dodgeSL : G.CLIPS.dodgeSR).flip, { fade: 0.03 });
    if (b.counter === 'web' && src && src.state !== 'dead') G.W.later(0.18, () => { if (tgt.state === 'dead') return; A.face(tgt); A.webShot(tgt, { dmg: 10, slow: 2, size: 0.2, spd: 34, force: true }); }, tgt);
    if (b.once) b.t = 0;
    return true;
  };

  // ---------------- TROCA DE TRAJE (simbionte / traje de ferro) ----------------
  function roleOf(f, m) {
    if (m.userData && m.userData.role) return m.userData.role;
    const c = m.color.getHex(), o = f.rig.o;
    return c === o.skin ? 'skin' : c === o.robe ? 'robe' : c === o.trim ? 'trim' : c === o.pants ? 'pants' : 'other';
  }
  const PAL = {
    symb: (r) => (r === 'lens' || r === 'emblem' ? 0xffffff : r === 'shooter' ? 0x22222a : SYMB),
    iron: (r) => (r === 'trim' || r === 'shooter' ? 0xd9a83a : r === 'lens' ? 0xfff4d0 : r === 'emblem' ? 0xd9a83a : r === 'pants' ? 0x7a0d12 : r === 'other' || r === 'rim' ? null : 0xb3141c),
  };
  function suitOn(f, kind) {
    suitOff(f);
    f._suitKind = kind;
    const saved = [], orig = new Map();
    const visit = (o) => {
      if (!o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m, i) => {
        if (!m.color) return;
        if (!orig.has(m)) orig.set(m, m.color.getHex());
        const hex = orig.get(m);
        const want = PAL[kind](m.userData && m.userData.role ? m.userData.role : roleOf(f, m));
        saved.push([o, i, hex]);
        if (want != null) m.color.setHex(want);
        if (kind === 'iron' && m.metalness != null && !m.userData.role) { m.userData._mt = m.userData._mt != null ? m.userData._mt : m.metalness; m.metalness = 0.55; m.roughness = 0.35; }
      });
    };
    f.rig.root.traverse(visit);
    f._suit = saved;
  }
  function suitOff(f, kind) {
    if (!f._suit || (kind && f._suitKind !== kind)) return;
    for (const [o, i, hex] of f._suit) {
      const m = Array.isArray(o.material) ? o.material[i] : o.material;
      if (m && m.color) m.color.setHex(hex);
      if (m && m.userData && m.userData._mt != null) { m.metalness = m.userData._mt; m.roughness = 0.9; delete m.userData._mt; }
    }
    f._suit = null; f._suitKind = null;
  }
  G.webSuitOff = suitOff;

  // tentáculos/patas presos às costas (malhas no mundo, atualizadas a cada quadro)
  function limbSet(n, segs, mat, w) {
    const ms = [];
    for (let i = 0; i < n * segs; i++) { const m = new T.Mesh(strandG, mat); m.castShadow = !low(); G.scene.add(m); ms.push(m); }
    return { ms, n, segs, w, set(i, pts) { for (let s = 0; s < segs; s++) segSet(ms[i * segs + s], pts[s], pts[s + 1], w * (1 - s * 0.25)); },
      remove() { for (const m of ms) G.scene.remove(m); mat.dispose(); } };
  }
  const back = (f, up, side, fwdOff) => f.pos.clone().addScaledVector(Y, f.pos.y * 0 + up).addScaledVector(f.fwdV, fwdOff).addScaledVector(f.rightV, side);

  // SIMBIONTE: traje preto vivo — mais força, armadura contra golpes leves e mais velocidade
  A.symbiote = (c, p) => {
    const t = p.t || 9;
    suitOn(c, 'symb');
    const ten = limbSet(4, 2, new T.MeshStandardMaterial({ color: SYMB, roughness: 0.3, metalness: 0.2 }), 0.045);
    c.addBuff('symbiote', t, {
      ph: 0,
      tick: (f, dt, b) => {
        b.ph += dt;
        for (let i = 0; i < 4; i++) {
          const s = i % 2 ? 1 : -1, hi = i < 2 ? 1.35 : 1.0;
          const A0 = back(f, hi, s * 0.12, -0.15);
          const w1 = Math.sin(b.ph * 3 + i * 1.7), w2 = Math.cos(b.ph * 2.3 + i);
          const A1 = A0.clone().addScaledVector(f.fwdV, -0.35).addScaledVector(f.rightV, s * (0.35 + w1 * 0.1)).addScaledVector(Y, 0.25 + w2 * 0.12);
          const A2 = A1.clone().addScaledVector(f.fwdV, -0.3 + w2 * 0.15).addScaledVector(f.rightV, s * (0.25 + w2 * 0.12)).addScaledVector(Y, 0.1 + w1 * 0.2);
          ten.set(i, [A0, A1, A2]);
        }
        if (f.state === 'dead') b.t = 0;
      },
      end: (f) => { ten.remove(); suitOff(f, 'symb'); if (f.state !== 'dead') { FX.glow(f.pos.clone().setY(f.pos.y + 1), low() ? 6 : 16, { color: 0x30303a, size: 0.2, speed: 3 }); } },
    });
    c.addBuff('power', t, { val: p.power || 0.3 });
    c.addBuff('speed', t, { mult: p.spd || 1.2 });
    c.addBuff('webArmor', t, { val: p.armor || 0.25 });
    // rugido: onda que empurra
    FX.ring(c.pos.clone().setY(0.2), 0.3, 6, 0.45, { color: 0x404050, alpha: 0.7, normal: true });
    FX.shake(0.5); G.SFX.play('roar', 1);
    FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'SIMBIONTE!', 'crit');
    for (const o of nearFoes(c, c.pos, p.r || 5, 4)) G.hit(o, { src: c, dmg: p.dmg || 30, kb: 14, up: 5, heavy: true, el: 'web', dir: dirTo(c.pos, o.pos) });
  };
  // FÚRIA DO SIMBIONTE: tentáculos agarram, batem no chão e terminam num golpe enorme
  A.tendrils = (c, p) => {
    const o = c.opp, n = p.n || 3;
    const d = c.distOpp();
    const roots = [[1.35, -0.15], [1.35, 0.15], [1.0, -0.15], [1.0, 0.15]];
    const hits = !(d > (p.range || 11) || o.inv > 0 || o.hidden || o.state === 'dead');
    for (const [hi, s] of roots) strand(() => back(c, hi, s, -0.1), hits ? () => bodyP(o) : c.front(Math.min(d, p.range || 11), 1.1), hits ? 0.5 + n * 0.5 : 0.35, { color: SYMB, w: 0.05, alpha: 1 });
    G.SFX.play('roar', 0.7);
    if (!hits) return;
    const res = G.hit(o, { src: c, dmg: p.grab || 12, kb: 0, stun: 0.6 + n * 0.5, el: 'web', ub: true, dir: tv.copy(o.pos).sub(c.pos).setY(0).clone() });
    if (res !== 'hit') return;
    pullTo(c, o, 2.2, 7);
    for (let i = 0; i < n; i++) G.W.later(0.45 + i * 0.5, () => {
      if (o.state === 'dead' || c.state !== 'move') return;
      const last = i === n - 1;
      const r2 = G.hit(o, { src: c, dmg: last ? (p.fin || 55) : (p.dmg || 20), kb: last ? 16 : 0, up: last ? 7 : 0, heavy: last, stun: 0.7, el: 'web', ub: true, dir: tv.copy(o.pos).sub(c.pos).setY(0).clone() });
      if (!last && r2 === 'hit') { o.vel.y = i % 2 ? 9 : -16; o.grounded = false; o.stun = Math.max(o.stun, 0.6); }
      FX.shake(last ? 0.7 : 0.4); FX.dust(o.pos, 10, { spread: 1.4 });
      FX.glow(bodyP(o), low() ? 6 : 14, { color: 0x30303a, size: 0.2, speed: 4 });
      G.SFX.play(last ? 'heavy' : 'hit', 0.8);
    }, c);
  };
  // TRAJE DE FERRO: traje vermelho e dourado com quatro patas mecânicas que atacam sozinhas
  A.ironSuit = (c, p) => {
    const t = p.t || 8;
    suitOn(c, 'iron');
    const legs = limbSet(4, 2, new T.MeshStandardMaterial({ color: 0xd9a83a, roughness: 0.3, metalness: 0.85 }), 0.035);
    c.addBuff('ironSpider', t, {
      ph: 0, next: 0.4, k: 0, st: -1, sw: 0,
      tick: (f, dt, b) => {
        b.ph += dt; b.next -= dt;
        if (b.st < 0 && b.next <= 0 && f.state !== 'dead') { // cada pata ataca o inimigo mais perto (na campanha, revezam entre eles)
          const near = foes(f).filter((e) => !e.hidden && flatD(e.pos, f.pos) < (p.range || 3.8)).sort((a, z) => flatD(a.pos, f.pos) - flatD(z.pos, f.pos));
          if (near.length) { b.tg = near[b.k % near.length]; b.st = b.k % 4; b.k++; b.sw = 0; b.next = p.every || 0.55; b.hit = false; }
        }
        const o = b.st >= 0 && alive(b.tg) ? b.tg : null;
        if (b.st >= 0 && !o) b.st = -1;
        for (let i = 0; i < 4; i++) {
          const s = i % 2 ? 1 : -1, hi = i < 2 ? 1.4 : 1.15;
          const S0 = back(f, hi, s * 0.12, -0.16);
          const sway = Math.sin(b.ph * 2 + i) * 0.08;
          let tip = S0.clone().addScaledVector(f.rightV, s * 1.05).addScaledVector(f.fwdV, i < 2 ? 0.35 : -0.45).addScaledVector(Y, (i < 2 ? 0.15 : -0.35) + sway);
          let knee = S0.clone().addScaledVector(f.rightV, s * 0.55).addScaledVector(f.fwdV, -0.25).addScaledVector(Y, 0.55);
          if (b.st === i && o) {
            b.sw += dt / 0.22;
            const k = b.sw < 0.5 ? G.E.out(b.sw * 2) : 1 - G.E.in((b.sw - 0.5) * 2);
            tip = tip.lerp(bodyP(o), k); knee.addScaledVector(Y, k * 0.4);
            if (b.sw >= 0.5 && !b.hit) {
              b.hit = true;
              if (flatD(o.pos, f.pos) < (p.range || 3.8) + 0.6) { G.hit(o, { src: f, dmg: p.dmg || 13, kb: 3, stun: 0.35, el: 'web', dir: tv.copy(o.pos).sub(f.pos).setY(0).clone() }); FX.glow(bodyP(o), 6, { color: 0xffd36b, speed: 4 }); G.SFX.play('clank', 0.6); }
            }
            if (b.sw >= 1) b.st = -1;
          }
          legs.set(i, [S0, knee, tip]);
        }
        if (f.state === 'dead') b.t = 0;
      },
      end: (f) => { legs.remove(); suitOff(f, 'iron'); if (f.state !== 'dead') FX.glow(f.pos.clone().setY(f.pos.y + 1), low() ? 6 : 16, { color: 0xffd36b, size: 0.2, speed: 3 }); },
    });
    c.addBuff('webArmor', t, { val: p.armor || 0.3 });
    FX.flash(c.pos.clone().setY(1.1), 0xffd36b, 2.5, 0.25); FX.glow(c.pos.clone().setY(1.1), low() ? 10 : 30, { color: 0xffd36b, speed: 5 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'TRAJE DE FERRO!', 'crit');
    G.SFX.play('clank', 1); G.SFX.play('chi', 0.8);
  };

  // TEMPESTADE DE TEIAS: fios de todos os lados prendem o inimigo num casulo
  A.webStorm = (c, p) => {
    const o = c.opp, n = low() ? 6 : 10, at = o.pos.clone();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const anc = at.clone().add(new T.Vector3(Math.sin(a) * 9, G.rand(3, 8), Math.cos(a) * 9));
      G.W.later(i * 0.04, () => strand(anc, () => bodyP(o), p.hold || 2, { w: 0.022 }), c);
    }
    G.SFX.play('thwip', 1); G.W.later(0.15, () => G.SFX.play('thwip', 0.8), c);
    G.W.later(0.42, () => { // prende o alvo e quem estiver perto dele (campanha)
      for (const f of nearFoes(c, at, p.r || 4.5, 4)) {
        if (f.inv > 0 || f.hidden) continue;
        const res = G.hit(f, { src: c, dmg: p.dmg || 30, kb: 0, stun: p.stun || 2, el: 'web', ub: true, dir: dirTo(c.pos, f.pos) });
        if (ok(res)) G.webCocoon(f, p.stun || 2);
      }
    }, c);
  };
  // BALANÇO FINAL: atravessa o inimigo balançando várias vezes
  A.swingCombo = (c, p) => {
    const n = p.n || 4, gap = p.gap || 0.38;
    for (let i = 0; i < n; i++) G.W.later(i * gap, () => {
      if (c.state !== 'move' || c.opp.state === 'dead') return;
      const last = i === n - 1;
      travel(c, { to: 'through', beyond: 3.2, h: last ? 2.2 : 1.1, t: gap * 0.9, side: i % 2 ? 1 : -1, max: 14, dmg: last ? (p.fin || 50) : (p.dmg || 18), kb: last ? 15 : 3, up: last ? 7 : 2, heavy: last, stun: 0.6, ub: true, r: 1.6, ease: 'io' }, true);
    }, c);
  };

  // =====================================================================================
  // VERTENTES DA TEIA (2026-12-08): Miguel O'Hara (garras, presas, velocidade), Miles Morales (choque venenoso,
  // explosão, camuflagem), Aranhapunk (guitarra e ondas de som) e aranhas reais (alçapão, boleadeira,
  // lançadora de rede, pelos urticantes). Tudo acerta TODOS os inimigos na campanha (foes = G.umbraFoes).
  // =====================================================================================
  const MIG_B = 0x2f6bff, MIG_R = 0xff2a3a, MIL_Y = 0xffe14a, MIL_B = 0x6ad8ff, PUNK = 0xff2d7a, ACID = 0xd8ff3a, VEN = 0x8cff5a, GOLD = 0xffc83a;
  const keepG = (g) => { g.userData.keep = true; return g; };

  // poses novas
  PO.xClawUp = { root: [0, -0.1, 0], hips: [0, -0.35, 0], spine: [0.25], chest: [0.1, -0.45, 0], head: [-0.2, 0.3, 0], legL: [-0.7, 0, 0.4], shinL: [1.0], legR: [0.2, 0, -0.4], shinR: [0.6], armR: [-2.6, 0, -0.6], foreR: [-0.5], handR: [0.6], armL: [-0.6, 0, 0.6], foreL: [-1.4], handL: [0.5] };
  PO.xClaw = { root: [0, -0.25, 0], hips: [0, 0.4, 0], spine: [0.5], chest: [0.2, 0.55, 0], head: [-0.45, -0.35, 0], legL: [-0.9, 0, 0.45], shinL: [1.1], legR: [0.35, 0, -0.45], shinR: [0.5], armR: [-0.9, 0, 0.7], foreR: [-0.2], handR: [0.5], armL: [-1.6, 0, -0.3], foreL: [-0.3], handL: [0.6] };
  PO.xBite = { root: [0, -0.2, 0], spine: [0.75], chest: [0.3], head: [-0.6], legL: [-1.1, 0, 0.3], shinL: [0.8], legR: [0.5, 0, -0.3], shinR: [0.4], armL: [-1.2, 0, 0.5], foreL: [-0.9], handL: [0.8], armR: [-1.2, 0, -0.5], foreR: [-0.9], handR: [0.8] };
  PO.xGuitarUp = { spine: [-0.3], chest: [-0.25, 0.3, 0], head: [-0.4, 0, 0], legL: [-0.3, 0, 0.4], shinL: [0.4], legR: [0.3, 0, -0.4], shinR: [0.4], armL: [-2.7, 0, 0.3], foreL: [-0.3], armR: [-2.8, 0, -0.3], foreR: [-0.3] };
  PO.xGuitarSmash = { root: [0, -0.35, 0], spine: [0.8], chest: [0.3], head: [-0.3], legL: [-1.2, 0, 0.45], shinL: [1.3], legR: [0.4, 0, -0.45], shinR: [0.6], armL: [-1.2, 0, 0.15], foreL: [-0.1], armR: [-1.2, 0, -0.15], foreR: [-0.1] };
  PO.xStrum = { root: [0, -0.1, 0], hips: [0, 0.3, 0], spine: [0.1], chest: [0, 0.2, 0], head: [0.2, -0.2, 0.15], legL: [-0.5, 0, 0.5], shinL: [0.7], legR: [0.2, 0, -0.5], shinR: [0.4], armL: [-1.1, 0, -0.3], foreL: [-0.8], handL: [0.2], armR: [-0.4, 0, 0.3], foreR: [-1.4], handR: [0.4] };

  // som: acorde distorcido da guitarra (sintetizado aqui mesmo, sem arquivo)
  let ac2 = null, curve = null;
  function riff(vol = 0.6, root = 82) {
    if (!G.SFX || !G.SFX.on || G.paused) return;
    try {
      ac2 = ac2 || new (window.AudioContext || window.webkitAudioContext)();
      if (ac2.state === 'suspended') ac2.resume();
      if (!curve) { curve = new Float32Array(256); for (let i = 0; i < 256; i++) curve[i] = Math.tanh((i / 128 - 1) * 7); }
      const t0 = ac2.currentTime;
      const sh = ac2.createWaveShaper(); sh.curve = curve;
      const lp = ac2.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      const g = ac2.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16 * vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      sh.connect(lp); lp.connect(g); g.connect(ac2.destination);
      for (const m of [1, 1.5, 2]) { const o = ac2.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(root * m, t0); o.frequency.exponentialRampToValueAtTime(root * m * 0.96, t0 + 0.45); o.connect(sh); o.start(t0); o.stop(t0 + 0.52); }
    } catch (e) { /* sem áudio */ }
  }

  // veneno (dano contínuo): picadas, presas do 2099, pelos urticantes
  G.webVenom = (f, src, t, dps) => {
    if (!alive(f) || !t) return;
    const old = f.buffs.wVenom;
    f.addBuff('wVenom', Math.max(t, old ? old.t : 0), {
      acc: 0, fx: 0, dps: Math.max(dps || 10, old ? old.dps || 0 : 0),
      tick: (g, dt, b) => {
        if (g.state === 'dead' || g.buffs.starGuard) return;
        b.acc += dt; b.fx += dt;
        if (b.fx > (low() ? 0.3 : 0.14)) { b.fx = 0; FX.glow(g.pos.clone().setY(g.pos.y + G.rand(0.4, 1.6)), 1, { color: VEN, size: 0.12, speed: 0.8, grav: -1, life: 0.6 }); }
        if (b.acc >= 0.5) {
          b.acc = 0;
          const d = b.dps * 0.5;
          g.hp -= d; FX.text(g.pos.clone().setY(g.pos.y + 1.8), Math.round(d) + '', 'web');
          if (src && src.chi != null) src.chi = Math.min(src.maxChi, src.chi + 0.4);
          if (g.hp <= 0 && g.remote) g.hp = 1;
          if (g.hp <= 0) { g.hp = 0; g.die(G.fwd(g.yaw).multiplyScalar(-1), {}); }
        }
      },
    });
  };
  // paralisia curta (choque venenoso do Miles, presas do Miguel). A 2ª seguida dura menos; chefes só ficam lentos.
  G.webPara = (f, t) => {
    if (!alive(f) || t <= 0) return;
    if (f.boss) { f.slowT = Math.max(f.slowT, t * 1.5); return; }
    if (f.wParaUntil && G.W.time < f.wParaUntil) t *= 0.45;
    f.wParaUntil = G.W.time + t + 1.3;
    if (f.state === 'down') return;
    if (f.endMove) f.endMove(true);
    f.state = 'hit'; f.stun = Math.max(f.stun || 0, t); f.rootT = Math.max(f.rootT, t); f.vel.x = 0; f.vel.z = 0;
    f.addBuff('wPara', t, { fx: 0, tick: (g, dt, b) => { if ((b.fx -= dt) <= 0) { b.fx = low() ? 0.25 : 0.1; FX.glow(g.pos.clone().setY(g.pos.y + G.rand(0.3, 1.7)), 1, { color: Math.random() < 0.5 ? MIL_Y : MIL_B, size: 0.12, speed: 2.5, life: 0.3 }); } } });
    FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'PARALISADO', 'miss');
  };
  const zap = (a, b, w = 0.04) => { if (G.voltBoltFx) G.voltBoltFx(a, b, { w, life: 0.16, yel: true }); else FX.streak(a, b.clone().sub(a), a.distanceTo(b), { color: MIL_Y, speed: 1, life: 0.15 }); };
  // acerta um inimigo com os extras da teia (raiz, lentidão, casulo, cegueira) e das vertentes (veneno, paralisia, puxão)
  function wStrike(c, f, p, from) {
    const res = G.hit(f, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun != null ? p.stun : 0.35, el: 'web', ub: p.ub, dir: dirTo(from || c.pos, f.pos), pos: f.pos.clone().setY(f.pos.y + 1.1) });
    if (ok(res)) {
      if (p.venom) G.webVenom(f, c, p.venom, p.venomDps || 10);
      if (p.para) G.webPara(f, p.para);
      if (p.pullIn && res === 'hit') pullTo(c, f, p.pullIn);
    }
    applyWeb(c, f, res, { root: p.root, slow: p.slow, cocoon: p.cocoon, blind: p.blind, shock: p.shock });
    return res;
  }
  const nearestFoe = (c, range = 40) => { const l = foes(c).filter((f) => flatD(f.pos, c.pos) < range); if (alive(c.opp) && l.includes(c.opp)) return c.opp; let b = null, bd = 1e9; for (const f of l) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b; };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  // fantasma de velocidade (Miguel): rastro de luz azul/vermelha
  const ghost = (f) => { FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.5, 1.6)), 1, { color: Math.random() < 0.5 ? MIG_B : MIG_R, size: 0.2, speed: 0.4, life: 0.35 }); };

  // ---------------- MIGUEL O'HARA: GARRAS (talons) ----------------
  A.wClaw = (c, p) => {
    const n = p.n || 3, mv = c.move;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.14), () => {
      if (c.state !== 'move' || c.move !== mv) return;
      const last = i === n - 1;
      if (p.step) { const t = nearestFoe(c, 12); if (t) { faceTo(c, t.pos); const d = Math.max(0, Math.min(p.step, flatD(t.pos, c.pos) - 1.1)); c.pos.addScaledVector(c.fwdV, d); inArena(c.pos); ghost(c); } }
      const reach = p.reach || 2.4, ang = p.ang || 0.8;
      const span = ang * 2 + 0.3, a0 = c.yaw - Math.PI / 2 - span / 2, y0 = c.pos.y + 1.1 + (i % 2 ? 0.25 : -0.1), tilt = (i % 2 ? 1 : -1) * 0.55;
      const k = low() ? 1 : 3; // três riscos paralelos = três garras
      for (let j = 0; j < k; j++) FX.arc(c.pos, reach * (0.72 + j * 0.1), a0, a0 + span, y0 + (j - 1) * 0.1, { th: 0.03, life: 0.2, alpha: 0.9, color: j === 1 || k === 1 ? MIG_R : MIG_B, spin: i % 2 ? -5 : 5, tilt });
      G.SFX.play('slash', 0.55); G.SFX.play('whoosh', 0.35);
      for (const f of coneFoes(c, reach, ang)) {
        wStrike(c, f, { dmg: (p.dmg || 14) * (last && p.last ? p.last : 1), kb: last ? p.kbLast || 9 : 1.5, up: last ? p.upLast || 2 : 0, stun: last ? 0.5 : 0.35, heavy: last && p.heavyLast, para: last ? p.para : 0, venom: p.venom, venomDps: p.venomDps });
        FX.glow(bodyP(f), low() ? 2 : 5, { color: MIG_R, size: 0.14, speed: 3 });
      }
    }, c);
  };

  // ---------------- MIGUEL: INVESTIDA EM ALTA VELOCIDADE (atravessa cortando; n passadas) ----------------
  A.wBlitz = (c, p) => {
    const n = p.n || 1, gap = p.gap || 0.3, mv = c.move;
    const pass = (i) => {
      if (c.state !== 'move' || c.move !== mv) return;
      const list = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 15)).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos));
      const tg = n > 1 && list.length > 1 ? list[i % list.length] : nearestFoe(c, p.range || 15);
      const S = c.pos.clone().setY(0);
      const fw = tg ? dirTo(S, tg.pos) : c.fwdV;
      const dist = tg ? flatD(S, tg.pos) : 6;
      const E = S.clone().addScaledVector(fw, Math.min(p.max || 13, dist + (p.beyond || 2.6))); inArena(E, 1);
      const last = i === n - 1, dur = Math.max(0.1, S.distanceTo(E) / (p.spd || 40));
      c.yaw = Math.atan2(fw.x, fw.z);
      c.inv = Math.max(c.inv, dur + 0.08);
      pathMove(c, dur, (u) => S.clone().lerp(E, G.E.out(u)), {
        hit: { dmg: last && p.fin ? p.fin : p.dmg || 30, kb: last ? p.kbLast || 10 : 3, up: last ? 4 : 1, heavy: last && p.heavyLast, stun: 0.5, el: 'web', ub: true }, r: 1.5, carry: 0.1,
        trail: (f) => { if (Math.random() < (low() ? 0.4 : 0.9)) ghost(f); },
        onHit: (e, res) => {
          if (!ok(res)) return;
          if (p.venom) G.webVenom(e, c, p.venom, p.venomDps || 10);
          if (last && p.para) G.webPara(e, p.para);
          const hp = bodyP(e); FX.arc(e.pos, 0.9, c.yaw - 2.2, c.yaw - 0.9, hp.y, { th: 0.04, life: 0.2, alpha: 0.9, color: MIG_R, spin: 6 }); FX.glow(hp, low() ? 3 : 8, { color: MIG_B, size: 0.16, speed: 4 });
        },
      });
      G.SFX.play('whoosh', 0.9); G.SFX.play('slash', 0.5);
      if (last && p.fin) FX.shake(0.4);
    };
    for (let i = 0; i < n; i++) G.W.later(i * gap, () => pass(i), c);
  };

  // ---------------- MIGUEL: PRESAS (bote curto, mordida que paralisa e envenena) ----------------
  A.wBite = (c, p) => {
    const tg = nearestFoe(c, p.range || 6), mv = c.move;
    const S = c.pos.clone().setY(0);
    const E = tg ? S.clone().addScaledVector(dirTo(S, tg.pos), Math.max(0, Math.min(p.dist || 4.5, flatD(S, tg.pos) - 0.95))) : S.clone().addScaledVector(c.fwdV, 1.5);
    inArena(E, 1);
    const dur = Math.max(0.08, S.distanceTo(E) / 30);
    pathMove(c, dur, (u) => S.clone().lerp(E, G.E.out(u)), {
      face: true, carry: 0,
      end: (f) => {
        if (f.state !== 'move' || f.move !== mv) return;
        A.face(f);
        const head = f.rig.jointPos('head').addScaledVector(f.fwdV, 0.35);
        FX.flash(head, MIG_R, 0.9, 0.12); G.SFX.play('umbite', 0.8);
        for (const s of [-1, 1]) FX.streak(head.clone().addScaledVector(f.rightV, s * 0.12).setY(head.y + 0.15), new T.Vector3(0, -1, 0).addScaledVector(f.fwdV, 0.6), 0.45, { color: 0xffffff, speed: 3, life: 0.18, alpha: 0.9, w: 1.5 });
        for (const e of coneFoes(f, 1.9, 0.9)) {
          const r = wStrike(f, e, { dmg: p.dmg || 26, kb: 1, stun: 0.6, para: p.para || 1, venom: p.venom || 4, venomDps: p.venomDps || 9, ub: true });
          if (ok(r)) FX.glow(bodyP(e), low() ? 4 : 10, { color: VEN, size: 0.14, speed: 3 });
          if (!p.all) break;
        }
      },
    });
    G.SFX.play('whoosh', 0.6);
  };

  // ---------------- MILES MORALES: GOLPE VENENOSO (soco com choque bioelétrico que pula para os vizinhos) ----------------
  A.wVenomStrike = (c, p) => {
    const pt = c.front(p.reach || 1.25, 1.1);
    const hand = handP(c, p.hand || 'R');
    zap(hand, pt, 0.05); FX.flash(pt, MIL_Y, 1.1, 0.12); FX.glow(pt, low() ? 4 : 10, { color: MIL_Y, size: 0.14, speed: 4 });
    G.SFX.play('zap', 0.8); G.SFX.play('hit', 0.5);
    const first = foes(c).filter((f) => G.bodyDist(f, pt) < (p.rad || 1.15)).sort((a, b) => G.bodyDist(a, pt) - G.bodyDist(b, pt))[0];
    if (!first) return;
    const r = wStrike(c, first, Object.assign({ kb: 6, up: 2, stun: 0.5 }, p));
    if (!ok(r) || !p.chain) return;
    let from = first; const done = new Set([first]);
    for (let k = 0; k < p.chain; k++) { // o choque pula para quem estiver perto (campanha)
      const nx = foes(c).filter((f) => !done.has(f) && flatD(f.pos, from.pos) < (p.jump || 5)).sort((a, b) => flatD(a.pos, from.pos) - flatD(b.pos, from.pos))[0];
      if (!nx) break;
      done.add(nx); zap(bodyP(from), bodyP(nx), 0.035);
      wStrike(c, nx, { dmg: (p.dmg || 28) * 0.55, kb: 3, stun: 0.4, para: (p.para || 0) * 0.6 }, from.pos);
      from = nx;
    }
  };

  // ---------------- ONDA / EXPLOSÃO EM VOLTA (Miles: explosão venenosa; Aranhapunk: ondas do amplificador) ----------------
  A.wPulse = (c, p) => {
    const n = p.n || 1, mv = c.move, col = p.col || MIL_Y, col2 = p.col2 || MIL_B;
    for (let i = 0; i < n; i++) G.W.later((p.wait || 0) + i * (p.gap || 0.3), () => {
      if (c.state === 'dead' || (p.inMove && (c.state !== 'move' || c.move !== mv))) return;
      const last = i === n - 1, r = (p.r || 3.6) + i * (p.grow || 0);
      const at = p.at === 'front' ? inArena(c.front(p.dist || 2, 0).setY(0)) : c.pos.clone().setY(0);
      FX.ring(at.clone().setY(0.15), 0.3, r * 1.15, 0.4, { color: col, alpha: 0.85 });
      if (!low()) FX.ring(at.clone().setY(1.0), 0.3, r * 0.9, 0.3, { color: col2, alpha: 0.6 });
      FX.flash(at.clone().setY(1.1), col, 1.5 + r * 0.3, 0.18);
      if (p.zap) { const m = low() ? 3 : 6; for (let j = 0; j < m; j++) { const a = (j / m) * 6.283 + i; zap(at.clone().setY(1.0), at.clone().add(new T.Vector3(Math.cos(a) * r, G.rand(0.2, 1.4), Math.sin(a) * r)), 0.035); } }
      else FX.glow(at.clone().setY(1), low() ? 6 : 14, { color: col2, size: 0.18, speed: 6 });
      FX.shake(last ? p.shake || 0.45 : 0.25);
      G.SFX.play(p.zap ? 'zap' : 'boom', 0.8); if (p.zap) G.SFX.play('thunder', last ? 0.6 : 0.3); else riff(0.5, 70 + i * 12);
      for (const f of nearFoes(c, at, r, 4)) {
        if (f === c) continue;
        wStrike(c, f, { dmg: (p.dmg || 24) * (last && p.last ? p.last : 1), kb: last ? p.kb || 12 : 4, up: last ? p.up || 4 : 1, heavy: last && p.heavy, stun: 0.5, para: last ? p.para : p.paraAll, venom: p.venom }, at);
      }
    }, c);
  };

  // ---------------- MILES: CAMUFLAGEM (quase invisível; o primeiro golpe sai mais forte) ----------------
  A.wCamo = (c, p) => {
    const t = p.t || 4;
    FX.glow(c.pos.clone().setY(1), low() ? 6 : 14, { color: MIL_B, size: 0.16, speed: 3 });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 2, 0.35, { color: MIL_B, alpha: 0.5 });
    G.SFX.play('zap', 0.4); G.SFX.play('poof', 0.3);
    c.inv = Math.max(c.inv, p.inv || 0.3);
    if (p.spd) c.addBuff('speed', t, { mult: p.spd });
    c.addBuff('vanish', t, { // mesmo buff da fumaça: inimigos erram a mira e G.smokeBreak dá a emboscada
      amb: p.ambush != null ? p.ambush : 0.4, acc: 0,
      tick: (f, dt, b) => {
        if ((b.acc -= dt) <= 0) { b.acc = low() ? 0.35 : 0.15; FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.7)), 1, { color: Math.random() < 0.5 ? MIL_B : MIL_Y, size: 0.08, speed: 0.5, life: 0.4 }); }
        if (G.smokeRefade) G.smokeRefade(f); else if (f.rig.setFade) f.rig.setFade(0.14);
      },
      end: (f) => { if (G.smokeRefade) G.smokeRefade(f, 'vanish'); else if (f.rig.setFade) f.rig.setFade(1); if (f.state !== 'dead') FX.glow(f.pos.clone().setY(1), low() ? 4 : 10, { color: MIL_Y, size: 0.14, speed: 3 }); },
    });
    if (G.smokeRefade) G.smokeRefade(c);
    FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'camuflagem', 'heal');
  };

  // ---------------- ARANHAPUNK: GUITARRA (só a malha; os golpes vêm de wSmash / wSonic) ----------------
  const GG = {
    neck: keepG(new T.BoxGeometry(0.07, 0.05, 0.8)), body: keepG(new T.BoxGeometry(0.5, 0.09, 0.42)), head: keepG(new T.BoxGeometry(0.13, 0.05, 0.18)),
  };
  GG.neck.translate(0, 0, 0.3); GG.body.translate(0, 0, 0.92); GG.head.translate(0, 0, -0.18);
  const GM = { neck: new T.MeshBasicMaterial({ color: 0x1a1a1e }), body: new T.MeshBasicMaterial({ color: PUNK }), head: new T.MeshBasicMaterial({ color: ACID }) };
  A.wGuitar = (c, p) => {
    const g = new T.Group(), mv = c.move;
    for (const k of ['neck', 'body', 'head']) g.add(new T.Mesh(GG[k], GM[k]));
    const life = p.life || 0.9, hitK = p.hitK || 0.5, mode = p.mode || 'smash';
    const look = new T.Vector3();
    FX.temp(g, life, (e, k) => {
      if (c.state !== 'move' || c.move !== mv) { g.visible = false; return; }
      if (mode === 'strum') { // atravessada no peito, tocando
        g.position.copy(c.pos).setY(c.pos.y + 1.05).addScaledVector(c.fwdV, 0.35).addScaledVector(c.rightV, -0.5);
        look.copy(g.position).addScaledVector(c.rightV, 1).setY(g.position.y - 0.3);
      } else { // ergue e desce na cabeça do inimigo
        const a = k < hitK - 0.12 ? G.lerp(0, -0.5, k / (hitK - 0.12)) : k < hitK ? G.lerp(-0.5, 2.2, G.E.in((k - hitK + 0.12) / 0.12)) : 2.2;
        g.position.copy(handP(c, 'R'));
        look.copy(g.position).addScaledVector(Y, Math.cos(a)).addScaledVector(c.fwdV, Math.sin(a));
      }
      g.lookAt(look);
    });
  };
  // pancada da guitarra no chão: onda de choque na frente
  A.wSmash = (c, p) => {
    const P = inArena(c.front(p.dist || 1.7, 0).setY(0)), r = p.r || 2.6;
    FX.ring(P.clone().setY(0.12), 0.3, r * 1.25, 0.4, { color: PUNK, alpha: 0.8 });
    if (!low()) FX.ring(P.clone().setY(0.14), 0.2, r * 0.8, 0.3, { color: ACID, alpha: 0.7 });
    FX.crack(P, r * 0.8, 3); FX.dust(P, low() ? 6 : 14, { spread: r * 0.6 }); FX.debris(P, low() ? 3 : 6, { speed: 6, size: 0.7 });
    FX.shake(p.shake || 0.45); G.SFX.play('heavy', 0.9); G.SFX.play('boom', 0.5); riff(0.8, 73);
    for (const f of nearFoes(c, P, r, 3)) wStrike(c, f, Object.assign({ kb: 12, up: 6, stun: 0.6, heavy: true }, p), P);
  };
  // ondas de som do amplificador num cone
  A.wSonic = (c, p) => {
    const n = p.n || 3, reach = p.reach || 8, ang = p.ang || 0.5, mv = c.move;
    riff(0.7, p.root || 98);
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.13), () => {
      if (c.state !== 'move' || c.move !== mv) return;
      const last = i === n - 1, fw = c.fwdV, steps = low() ? 2 : 4;
      for (let j = 1; j <= steps; j++) G.W.later(j * 0.035, () => {
        const d = (reach * j) / steps, pt = c.pos.clone().addScaledVector(fw, d).setY(c.pos.y + 1.1);
        FX.ring(pt, 0.2, 0.5 + d * Math.tan(ang) * 0.9, 0.22, { color: j % 2 ? PUNK : ACID, alpha: 0.55, vertical: fw });
      }, c);
      G.SFX.play('gust', 0.4);
      for (const f of coneFoes(c, reach, ang, 3)) wStrike(c, f, { dmg: (p.dmg || 10) * (last && p.last ? p.last : 1), kb: last ? p.kbLast || 12 : p.kb || 3, up: last ? p.upLast || 3 : 0, stun: last ? 0.6 : 0.3, slow: p.slow });
    }, c);
  };

  // ---------------- ARANHAS REAIS ----------------
  // tarântula: nuvem de pelos urticantes (cega e arde)
  A.wHairs = (c, p) => {
    const reach = p.reach || 5, ang = p.ang || 0.75, fw = c.fwdV;
    const from = c.pos.clone().setY(c.pos.y + 1.1).addScaledVector(fw, 0.4);
    const m = low() ? 6 : 16;
    for (let i = 0; i < m; i++) { const d = fw.clone().applyAxisAngle(Y, G.rand(-ang, ang)).setY(G.rand(-0.15, 0.25)); FX.streak(from.clone(), d, 0.35, { color: i % 3 ? 0xc89a5a : 0xffd08a, speed: reach * 2.6, life: 0.4, alpha: 0.75, w: 0.8 }); }
    FX.glow(from.clone().addScaledVector(fw, reach * 0.5), low() ? 4 : 10, { color: 0xc89a5a, size: 0.2, speed: 2, life: 0.8 });
    G.SFX.play('gust', 0.5); G.SFX.play('poof', 0.4);
    for (const f of coneFoes(c, reach, ang)) wStrike(c, f, { dmg: p.dmg || 12, kb: 1, stun: 0.4, blind: p.blind, venom: p.venom, venomDps: p.venomDps, slow: p.slow });
  };
  // aranha-de-alçapão: some no chão, corre por baixo e salta debaixo do inimigo
  A.wTrapdoor = (c, p) => {
    const tg = nearestFoe(c, p.range || 14), mv = c.move, t = p.t || 0.45;
    const S = c.pos.clone().setY(0);
    FX.dust(S, low() ? 6 : 14, { spread: 1.2 }); groundWeb(S, 1.2, 1.2); G.SFX.play('rumble', 0.5);
    c.hidden = true; c.rig.setVisible(false); c.inv = Math.max(c.inv, t + 0.15);
    let acc = 0;
    pathMove(c, t, (u) => { const E = tg && alive(tg) ? tg.pos.clone().setY(0) : S; const d = E.clone().sub(S); if (d.length() > (p.max || 14)) d.setLength(p.max || 14); return inArena(S.clone().addScaledVector(d, G.E.io(u)), 0.8); }, {
      face: false, carry: 0,
      trail: (f) => { if ((acc += 1) % (low() ? 4 : 2) === 0) FX.dust(f.pos.clone().setY(0), 1, { spread: 0.4, size: 0.5 }); },
      end: (f) => {
        f.hidden = false; f.rig.setVisible(true);
        if (f.state !== 'move' || f.move !== mv) return;
        if (tg && alive(tg)) faceTo(f, tg.pos);
        const at = f.pos.clone().setY(0), r = p.r || 2.3;
        groundWeb(at, r, 2); FX.ring(at.clone().setY(0.12), 0.3, r * 1.3, 0.35, { color: 0xffffff, alpha: 0.7 });
        FX.debris(at, low() ? 4 : 8, { speed: 7, size: 0.8 }); FX.dust(at, low() ? 8 : 16, { spread: 1.6 }); FX.crack(at, 2.4, 3);
        FX.shake(0.45); G.SFX.play('heavy', 0.8); G.SFX.play('rock', 0.6);
        f.vel.set(0, p.vy || 8, 0); f.grounded = false;
        for (const e of nearFoes(f, at, r, 2.5)) wStrike(f, e, { dmg: p.dmg || 34, kb: 2, up: p.up || 11, stun: 0.7, ub: true, heavy: true, venom: p.venom, venomDps: p.venomDps }, at);
      },
    });
  };
  // aranha-lançadora-de-rede: segura a rede aberta, dá o bote e embrulha quem estiver na frente
  A.wNetCast = (c, p) => {
    const tg = nearestFoe(c, p.range || 8), mv = c.move;
    const S = c.pos.clone().setY(0);
    const E = tg ? S.clone().addScaledVector(dirTo(S, tg.pos), Math.max(0, Math.min(p.dist || 5, flatD(S, tg.pos) - 1.1))) : S.clone().addScaledVector(c.fwdV, 2);
    inArena(E, 1);
    const dur = Math.max(0.12, S.distanceTo(E) / 22);
    const net = new T.Group(); const pl = new T.Mesh(planeG, MAT.net); pl.scale.setScalar(0.7); net.add(pl);
    FX.temp(net, dur + 0.25, (e, k) => {
      if (c.state !== 'move' || c.move !== mv) { net.visible = false; return; }
      const s = 0.55 + k * 0.6; pl.scale.setScalar(s);
      net.position.copy(c.front(0.7 + k * 0.6, 1.2 - k * 0.3)); net.lookAt(c.front(3, 1.0 - k * 0.6));
    });
    pathMove(c, dur, (u) => S.clone().lerp(E, G.E.out(u)), {
      face: true, carry: 0,
      end: (f) => {
        if (f.state !== 'move' || f.move !== mv) return;
        A.face(f);
        splat(f.front(1.4, 0.8), 0.5); G.SFX.play('webhit', 0.9);
        for (const e of coneFoes(f, p.reach || 2.4, p.ang || 0.9)) wStrike(f, e, { dmg: p.dmg || 18, kb: 0, stun: 0.6, cocoon: p.cocoon || 1.2 });
      },
    });
    thwip(c, 'R'); thwip(c, 'L');
  };

  // ---------------- FLECHA DE TEIA DOURADA (teia endurecida em flecha, atravessa todos na linha) ----------------
  A.wArrow = (c, p) => {
    const range = p.range || 22, tg = nearestFoe(c, range);
    const fw = tg ? dirTo(c.pos, tg.pos) : c.fwdV;
    if (tg) faceTo(c, tg.pos);
    const S = handP(c, 'R').addScaledVector(fw, 0.3);
    const E = S.clone().addScaledVector(fw, range); E.y = S.y; inArena(E, 0.3);
    const arrow = new T.Group();
    const shaft = new T.Mesh(strandG, new T.MeshBasicMaterial({ color: GOLD })); shaft.scale.set(0.035, 0.035, 1.6); shaft.position.z = -0.8; arrow.add(shaft);
    const tip = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: 0xfff0b0 })); tip.scale.set(0.07, 0.07, 0.22); arrow.add(tip);
    const len = S.distanceTo(E), fly = Math.max(0.08, len / (p.spd || 90));
    arrow.position.copy(S); arrow.lookAt(E);
    FX.temp(arrow, fly, (e, k) => { arrow.position.lerpVectors(S, E, k); if (!low() && Math.random() < 0.6) FX.glow(arrow.position, 1, { color: GOLD, size: 0.12, speed: 0.3, life: 0.4 }); });
    arrow.traverse((m) => { if (m.material) m.material.userData.keep = false; });
    G.W.later(fly + 0.02, () => { shaft.material.dispose(); tip.material.dispose(); }, c);
    strand(() => handP(c, 'R'), () => arrow.position, fly + 0.1, { color: GOLD, w: 0.012 });
    FX.flash(S, GOLD, 0.8, 0.12); G.SFX.play('thwip', 0.9); G.SFX.play('slash', 0.5);
    const hitAll = () => {
      for (const f of foes(c)) {
        const rel = tv.copy(f.pos).sub(c.pos); rel.y = 0; const al = rel.dot(fw);
        if (al < 0 || al > range || Math.abs(rel.x * fw.z - rel.z * fw.x) > (p.w || 1.1) || f.pos.y > 3) continue;
        const r = wStrike(c, f, { dmg: p.dmg || 38, kb: p.kb || 6, up: 1, stun: 0.5, root: p.root, heavy: p.heavy });
        if (ok(r)) FX.glow(bodyP(f), low() ? 4 : 10, { color: GOLD, size: 0.16, speed: 4 });
      }
    };
    G.W.later(Math.min(fly, 0.12), hitAll, c);
  };

  // bolinha grudenta presa ao fio (aranha-boleadeira): desenha a bola na ponta do chicote
  const lash0 = A.webLash;
  A.webLash = (c, p) => {
    lash0(c, p);
    if (!p.ball) return;
    const reach = p.reach || 5, ang = p.ang || 0.5, hand = p.hand || 'R';
    const ball = new T.Group(); const b = new T.Mesh(sphG, MAT.glob); b.scale.setScalar(0.26); ball.add(b);
    FX.temp(ball, 0.3, (e, k) => { const a = G.lerp(-ang * 1.3, ang * 1.3, Math.min(1, k * 1.6)); ball.position.copy(c.pos).add(c.fwdV.applyAxisAngle(Y, a).multiplyScalar(reach)).setY(c.pos.y + 1.1); });
    strand(() => handP(c, hand), () => ball.position, 0.3, { w: 0.02 });
  };
  // peças internas usadas pelo rework (teia-golpes.js)
  G.WebK = { foes, flatD, dirTo, coneFoes, nearFoes, handP, bodyP, ok, wStrike, zap, applyWeb, nearestFoe, faceTo, strand, pullTo, travel, pathMove, landHit, webBurst, groundWeb, thwip, shockFx, inArena, low, MAT };
})();
