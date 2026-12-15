// SOMBRAS (rework) — poses novas e GOLPES u51–u74: Cortes, Olhos, Feras, Astros, Laços, Furto, Domínios e Ruína.
// Mecânicas inspiradas em várias obras; nomes e visuais próprios. Usa G.SombraV (sombra-modelos.js) e G.Umbra (arch-umbra.js).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, V = G.SombraV, U = G.Umbra;
  const { COL, PALE, low, live, alive, ok, inArena, flatD, nearest, dirTo, foesOf, hitOne, faceTo, tgtList, far, murk, spark, puddle, tendrilFx, clawFx, sealFx, watchFx, applyOn, shadeFx, bolt, summonsOf } = U;
  const S = 'uStance', GOLD = 0xffc46a, EL = 'umbra';
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tq = new T.Quaternion(), ts = new T.Vector3();
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const keep = (g) => { g.userData.keep = true; return g; };
  const chest = (f) => new T.Vector3(f.pos.x, f.pos.y + 1.1, f.pos.z);
  const say = (f, s, cls = 'umbra') => FX.text(new T.Vector3(f.pos.x, f.pos.y + 2.4, f.pos.z), s, cls);
  const near = (c, max = 99) => nearest(foesOf(c).filter((f) => flatD(f.pos, c.pos) < max), c.pos);
  const yawOf = (d) => Math.atan2(d.x, d.z);
  // entrada e saída suaves: 0→1 em a segundos, 1→0 nos últimos b segundos
  const inOut = (age, life, a = 0.25, b = 0.3) => clamp01(Math.min(age / a, (life - age) / b));
  function ent(mesh, life, upd, owner, cleanup) {
    const e = { mesh, owner, life, age: 0, cleanup, update(dt) { if (!live()) return false; this.age += dt; const r = upd(Math.min(1, this.age / this.life), dt, this); return r !== false && this.age < this.life; } };
    return G.W.add(e);
  }
  // prende o alvo sem deixá-lo agir (chefes resistem)
  const hold = (f, t) => { if (!alive(f)) return; if (f.boss) { f.slowT = Math.max(f.slowT, t); return; } if (f.state === 'move') f.endMove(); if (f.state !== 'down') { f.state = 'hit'; f.stun = Math.max(f.stun || 0, t); } f.vel.x = f.vel.z = 0; f.dash = null; f.rootT = Math.max(f.rootT || 0, t); };
  const groundP = (p, y = 0) => new T.Vector3(p.x, y, p.z);
  const wreck = (c, p, r, dmg = 9999) => { for (const s of G.W.solids.slice()) if (s.owner !== c && !s.dead && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < r + Math.max(s.hx || 0.5, s.hz || 0.3)) s.damage(dmg, { owner: c }); };

  // ======================================================================
  // POSES: cada golpe tem preparação, golpe e continuação (peso)
  // ======================================================================
  const PO = G.POSE, def = (n, p) => (PO[n] = p);
  // guarda: predador curvado, garras baixas e abertas
  def('uStance', { root: [0, -0.07, 0], hips: [0.04, 0.35, 0], spine: [0.2, 0.05, 0], chest: [0.14, 0.12, -0.03], head: [-0.26, -0.42, 0.08], legL: [-0.55, 0, 0.18], shinL: [0.7], legR: [0.3, 0, -0.22], shinR: [0.55],
    armL: [-0.35, 0, 0.5], foreL: [-1.15], handL: [0.35, 0, 0.2], armR: [-0.95, 0, -0.28], foreR: [-0.75], handR: [0.55, 0, -0.2] });
  // garra: recua o ombro direito, rasga cruzando o corpo e passa do ponto
  def('uClawUp', { root: [0, -0.05, -0.04], hips: [0, -0.35, 0], spine: [-0.08, -0.15, 0], chest: [-0.12, -0.6, 0.12], head: [-0.05, 0.7, 0], legL: [-0.5, 0, 0.12], shinL: [0.6], legR: [0.35, 0, -0.2], shinR: [0.6],
    armL: [-1.1, 0, 0.1], foreL: [-0.7], handL: [-0.3], armR: [-2.5, 0, -0.95], foreR: [-0.9], handR: [-0.5] });
  def('uClaw', { root: [0, -0.16, 0.16], hips: [0.1, 0.45, 0], spine: [0.3, 0.2, 0], chest: [0.28, 0.6, -0.1], head: [-0.3, -0.75, 0], legL: [0.45, 0, 0.12], shinL: [0.5], legR: [-0.95, 0, -0.15], shinR: [1.0],
    armL: [0.35, 0, 0.7], foreL: [-1.2], armR: [-1.15, 0, 0.75], foreR: [-0.25], handR: [0.7] });
  def('uClawEnd', { root: [0, -0.2, 0.2], hips: [0.12, 0.6, 0], spine: [0.4, 0.28, 0], chest: [0.32, 0.75, -0.12], head: [-0.4, -0.95, 0], legL: [0.55, 0, 0.12], shinL: [0.6], legR: [-1.05, 0, -0.15], shinR: [1.15],
    armL: [0.55, 0, 0.8], foreL: [-1.0], armR: [-0.55, 0, 0.95], foreR: [-0.5], handR: [0.8] });
  // agarrar: recolhe a mão na costela, lança, fecha os dedos torcendo o punho
  def('uGraspLoad', { root: [0, -0.06, -0.05], hips: [0, -0.3, 0], spine: [0.05, -0.1, 0], chest: [0, -0.45, 0], head: [-0.05, 0.55, 0], legL: [-0.45, 0, 0.12], shinL: [0.55], legR: [0.25, 0, -0.16], shinR: [0.5],
    armL: [-1.25, 0, 0.05], foreL: [-0.35], handL: [-0.6], armR: [0.35, 0, -0.35], foreR: [-2.0], handR: [-0.4] });
  def('uGrasp', { root: [0, -0.1, 0.12], hips: [0.05, 0.4, 0], spine: [0.16, 0.1, 0], chest: [0.06, 0.5, 0], head: [-0.16, -0.6, 0], legL: [0.35, 0, 0.12], shinL: [0.4], legR: [-0.8, 0, -0.12], shinR: [0.8],
    armL: [0.15, 0, 0.6], foreL: [-1.6], armR: [-1.62, 0, 0.05], foreR: [-0.05], handR: [-0.95] });
  def('uGraspHold', { root: [0, -0.08, 0.05], hips: [0.03, 0.3, 0], spine: [0.12, 0.05, 0], chest: [0.04, 0.38, 0], head: [-0.14, -0.45, 0.05], legL: [0.3, 0, 0.12], shinL: [0.4], legR: [-0.65, 0, -0.12], shinR: [0.7],
    armL: [0.1, 0, 0.5], foreL: [-1.8], armR: [-1.5, 0.5, 0.02], foreR: [-0.4], handR: [0.5, 0.6, 0] });
  def('uPull', { root: [0, -0.14, -0.12], hips: [0, -0.4, 0], spine: [-0.18, -0.15, 0], chest: [-0.12, -0.55, 0], head: [0, 0.6, 0], legL: [-0.75, 0, 0.14], shinL: [0.6], legR: [0.2, 0, -0.18], shinR: [1.0],
    armL: [-1.3, 0, 0.25], foreL: [-0.25], handL: [-0.4], armR: [0.5, 0, -0.45], foreR: [-2.1], handR: [0.5] });
  // sinais de invocação: três selos diferentes
  def('uSeal1', { root: [0, -0.08, 0], spine: [0.1], chest: [0.08], head: [0.12, 0, 0], legL: [-0.4, 0, 0.22], shinL: [0.6], legR: [0.1, 0, -0.22], shinR: [0.5], armL: [-1.0, 0, -0.35], foreL: [-1.45, 0, 0], handL: [0.3, 0, 0.5], armR: [-1.0, 0, 0.35], foreR: [-1.45], handR: [0.3, 0, -0.5] });
  def('uSummon', { root: [0, -0.1, 0], spine: [0.14], chest: [0.1], head: [-0.06, 0, 0], legL: [-0.45, 0, 0.24], shinL: [0.65], legR: [0.12, 0, -0.24], shinR: [0.55], armL: [-1.35, 0, -0.3], foreL: [-1.15], handL: [-0.5, 0, -0.4], armR: [-1.35, 0, 0.3], foreR: [-1.15], handR: [-0.5, 0, 0.4] });
  def('uSeal3', { root: [0, -0.04, 0], spine: [0], chest: [-0.06], head: [-0.16], legL: [-0.3, 0, 0.26], shinL: [0.45], legR: [0.1, 0, -0.26], shinR: [0.4], armL: [-0.9, 0, 0.85], foreL: [-1.3], handL: [-0.5], armR: [-0.9, 0, -0.85], foreR: [-1.3], handR: [-0.5] });
  // vazio: abre os braços, comprime o ar entre as mãos, empurra
  def('uVoidLoad', { root: [0, -0.05, 0], spine: [-0.12], chest: [-0.14], head: [-0.12], legL: [-0.4, 0, 0.2], shinL: [0.5], legR: [0.2, 0, -0.2], shinR: [0.45], armL: [-0.9, 0, 1.35], foreL: [-0.6], handL: [-0.3], armR: [-0.9, 0, -1.35], foreR: [-0.6], handR: [-0.3] });
  def('uVoid', { root: [0, -0.14, 0], hips: [0, 0.08, 0], spine: [0.18], chest: [0.1], head: [0.06, 0, 0], legL: [-0.55, 0, 0.24], shinL: [0.85], legR: [0.05, 0, -0.24], shinR: [0.7], armL: [-1.05, 0, 0.28], foreL: [-1.1], handL: [0.2, 0, -0.7], armR: [-1.05, 0, -0.28], foreR: [-1.1], handR: [0.2, 0, 0.7] });
  // erguer: junta a sombra embaixo e levanta com o corpo todo
  def('uRiseLoad', { root: [0, -0.4, 0], spine: [0.6], chest: [0.3], head: [-0.2], legL: [-1.1, 0, 0.3], shinL: [1.6], legR: [-0.5, 0, -0.3], shinR: [1.4], armL: [-0.45, 0, -0.1], foreL: [-0.3], handL: [0.6], armR: [-0.45, 0, 0.1], foreR: [-0.3], handR: [0.6] });
  def('uRise', { root: [0, 0, 0], spine: [-0.16], chest: [-0.24], head: [-0.3], legL: [-0.28, 0, 0.24], shinL: [0.3], legR: [0.12, 0, -0.24], shinR: [0.25], armL: [-2.0, 0, 1.0], foreL: [-0.55], handL: [-0.7], armR: [-2.0, 0, -1.0], foreR: [-0.55], handR: [-0.7] });
  def('uRiseHold', { root: [0, 0.02, 0], spine: [-0.22], chest: [-0.3], head: [-0.42, 0.1, 0.06], legL: [-0.25, 0, 0.26], shinL: [0.25], legR: [0.14, 0, -0.26], shinR: [0.2], armL: [-2.25, 0, 0.85], foreL: [-0.35], handL: [-0.4], armR: [-2.25, 0, -0.85], foreR: [-0.35], handR: [-0.4] });
  // palma no chão com a outra mão para trás
  def('uPalm', { root: [0, -0.56, 0.05], hips: [0, 0.3, 0], spine: [0.85, 0.1, 0], chest: [0.3, 0.35, 0], head: [-0.75, -0.4, 0], legL: [-1.5, 0, 0.4], shinL: [2.05], legR: [0.1, 0, -0.45], shinR: [1.85], armL: [0.9, 0, 0.9], foreL: [-0.4], handL: [-0.5], armR: [-0.95, 0, -0.05], foreR: [-0.05], handR: [1.3] });
  // saque da lâmina: mão no cabo, corte aberto, pausa, guarda
  def('uIaiLoad', { root: [0, -0.34, 0], hips: [0, -0.55, 0], spine: [0.42, -0.2, 0], chest: [0.2, -0.35, 0], head: [-0.4, 0.95, 0], legL: [-1.15, 0, 0.3], shinL: [1.35], legR: [0.55, 0, -0.3], shinR: [1.05], armL: [0.05, 0, 0.3], foreL: [-1.0], handL: [0.2], armR: [-0.75, 0, 0.85], foreR: [-1.35], handR: [0.2, 0.3, 0] });
  def('uIaiCut', { root: [0, -0.26, 0.26], hips: [0, 0.55, 0], spine: [0.2, 0.25, 0], chest: [0.05, 0.65, 0], head: [-0.1, -1.2, 0], legL: [0.65, 0, 0.2], shinL: [0.55], legR: [-1.25, 0, -0.2], shinR: [1.25], armL: [0.6, 0, 0.6], foreL: [-1.0], armR: [-1.45, 0, -1.25], foreR: [-0.05], handR: [0.1, 0.2, 0] });
  def('uIaiEnd', { root: [0, -0.22, 0.28], hips: [0, 0.65, 0], spine: [0.24, 0.3, 0], chest: [0.1, 0.8, 0], head: [0.1, -1.0, 0], legL: [0.65, 0, 0.2], shinL: [0.5], legR: [-1.15, 0, -0.2], shinR: [1.1], armL: [0.65, 0, 0.65], foreL: [-0.8], armR: [-1.2, 0, -1.75], foreR: [-0.1], handR: [0.1, 0.1, 0] });
  // montante: lâmina acima da cabeça e corte até o chão
  def('uGreatUp', { root: [0, 0.02, -0.05], hips: [0, -0.15, 0], spine: [-0.3], chest: [-0.28, -0.1, 0], head: [-0.15, 0.2, 0], legL: [-0.6, 0, 0.2], shinL: [0.45], legR: [0.3, 0, -0.25], shinR: [0.5], armL: [-2.95, 0, -0.3], foreL: [-0.75], armR: [-2.95, 0, 0.28], foreR: [-0.75], handR: [-0.4] });
  def('uGreatCut', { root: [0, -0.42, 0.3], hips: [0.1, 0.15, 0], spine: [0.7], chest: [0.35], head: [-0.65], legL: [0.6, 0, 0.25], shinL: [1.1], legR: [-1.5, 0, -0.25], shinR: [1.7], armL: [-0.75, 0, -0.35], foreL: [-0.15], armR: [-0.75, 0, 0.3], foreR: [-0.1], handR: [0.5] });
  // julgamento, céu, domínio
  def('uPray', { root: [0, -0.5, 0], spine: [0.3], chest: [0.15], head: [0.35], legL: [-1.5, 0, 0.2], shinL: [1.65], legR: [0.25, 0, -0.15], shinR: [2.2], armL: [-1.15, 0, -0.3], foreL: [-1.5], handL: [-0.5, 0, -0.1], armR: [-1.15, 0, 0.3], foreR: [-1.5], handR: [-0.5, 0, 0.1] });
  def('uJudge', { root: [0, -0.05, 0], hips: [0, 0.2, 0], spine: [-0.05], chest: [-0.05, 0.25, 0], head: [-0.1, -0.4, 0], legL: [-0.35, 0, 0.2], shinL: [0.4], legR: [0.2, 0, -0.2], shinR: [0.35], armL: [0.1, 0, 0.45], foreL: [-0.5], armR: [-1.75, 0, 0], foreR: [-0.05], handR: [0.9] });
  def('uSky', { root: [0, 0.02, 0], spine: [-0.2], chest: [-0.22, 0.2, 0], head: [-0.6, -0.15, 0], legL: [-0.3, 0, 0.2], shinL: [0.3], legR: [0.15, 0, -0.2], shinR: [0.25], armL: [0.1, 0, 0.6], foreL: [-0.5], handL: [-0.4], armR: [-2.95, 0, -0.1], foreR: [-0.15], handR: [-0.5] });
  def('uSkyDrop', { root: [0, -0.22, 0.08], hips: [0, 0.25, 0], spine: [0.4], chest: [0.2, 0.3, 0], head: [-0.4, -0.4, 0], legL: [-0.85, 0, 0.24], shinL: [1.2], legR: [0.25, 0, -0.24], shinR: [0.9], armL: [0.5, 0, 0.8], foreL: [-0.6], armR: [-0.9, 0, 0.1], foreR: [-0.15], handR: [0.9] });
  def('uDomain', { root: [0, -0.2, 0], spine: [0.22], chest: [0.14], head: [0.16], legL: [-0.75, 0, 0.35], shinL: [1.15], legR: [-0.25, 0, -0.35], shinR: [0.95], armL: [-1.25, 0, -0.45], foreL: [-1.35], handL: [0.4, 0, -0.5], armR: [-1.25, 0, 0.45], foreR: [-1.35], handR: [0.4, 0, 0.5] });
  def('uDomainOpen', { root: [0, -0.1, 0], spine: [0.05], chest: [-0.12], head: [0.1], legL: [-0.4, 0, 0.4], shinL: [0.65], legR: [-0.15, 0, -0.4], shinR: [0.55], armL: [-0.35, 0, 1.15], foreL: [-0.35], handL: [0.3, 0, 0.5], armR: [-0.35, 0, -1.15], foreR: [-0.35], handR: [0.3, 0, -0.5] });
  // estrangular / marionete / ruína / voo
  def('uChoke', { root: [0, -0.12, 0.05], spine: [0.2], chest: [0.12], head: [-0.2], legL: [-0.65, 0, 0.2], shinL: [0.8], legR: [0.35, 0, -0.2], shinR: [0.5], armL: [-1.45, 0, 0.12], foreL: [-0.35], handL: [0.2, 0, -0.5], armR: [-1.45, 0, -0.12], foreR: [-0.35], handR: [0.2, 0, 0.5] });
  def('uChokeEnd', { root: [0, -0.16, 0], spine: [0.1], chest: [0], head: [-0.1], legL: [-0.7, 0, 0.22], shinL: [0.95], legR: [0.3, 0, -0.22], shinR: [0.6], armL: [-1.2, 0, -0.3], foreL: [-0.95], handL: [0.9, 0, -0.3], armR: [-1.2, 0, 0.3], foreR: [-0.95], handR: [0.9, 0, 0.3] });
  def('uRuin', { root: [0, -0.1, 0], hips: [0, -0.25, 0], spine: [0.12], chest: [0.02, -0.3, 0], head: [0.1, 0.1, 0], legL: [-0.45, 0, 0.2], shinL: [0.6], legR: [0.2, 0, -0.2], shinR: [0.5], armL: [-0.5, 0, 0.25], foreL: [-1.5], handL: [0.3], armR: [-0.85, 0, -0.35], foreR: [-1.75], handR: [-0.9] });
  def('uFly', { root: [0, 0.1, 0], hips: [0.75, 0, 0], spine: [0.15], chest: [0.05], head: [-0.75], legL: [0.25, 0, 0.1], shinL: [0.55], legR: [0.5, 0, -0.08], shinR: [0.35], armL: [0.75, 0, 0.5], foreL: [-0.35], armR: [-2.3, 0, 0], foreR: [-0.15], handR: [-0.4] });
  def('uEat', { root: [0, -0.05, 0], spine: [-0.3], chest: [-0.35], head: [-0.65], legL: [-0.4, 0, 0.35], shinL: [0.6], legR: [-0.1, 0, -0.35], shinR: [0.5], armL: [0.2, 0, 1.2], foreL: [-0.9], handL: [-0.6], armR: [0.2, 0, -1.2], foreR: [-0.9], handR: [-0.6] });

  // ======================================================================
  // PEÇAS COMUNS
  // ======================================================================
  // segura um objeto na mão (fica no mundo e copia a mão: assim o sumiço do corpo não estraga os materiais)
  function wield(c, mesh, life, o = {}) {
    const g = new T.Group(); g.add(mesh);
    return ent(g, life, (k, dt, e) => {
      if (c.state === 'dead' || (o.stop && o.stop())) return false;
      c.rig.j[o.hand || 'handR'].matrixWorld.decompose(tv, tq, ts);
      g.position.copy(tv); g.quaternion.copy(tq); g.visible = c.rig.root.visible;
      const s = G.E.back(clamp01(e.age / 0.14)) * clamp01((life - e.age) / 0.2); mesh.scale.setScalar(Math.max(0.001, s));
      if (o.upd) o.upd(k, dt, e, g);
      if (mesh.userData.update) mesh.userData.update(dt, e.age);
    }, c);
  }
  // fio de sombra colado no chão, ondulando, entre dois pontos que se mexem
  const MLINK = new T.MeshBasicMaterial({ color: 0x040207, transparent: true, opacity: 0.94, depthWrite: false, side: T.DoubleSide });
  const MEDGE = new T.MeshBasicMaterial({ color: COL, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending });
  function floorLink(c, getA, getB, life, o = {}) {
    const N = low() ? 10 : 22, mk = (mat, ww, y) => {
      const g = new T.BufferGeometry(), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3));
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
      const m = new T.Mesh(g, mat); m.frustumCulled = false; m.userData.ww = ww; m.userData.yy = y; return m;
    };
    const w = o.w || 0.2, parts = [mk(MEDGE, w * 1.35, 0.032), mk(MLINK, w, 0.038)], grp = new T.Group(); parts.forEach((p) => grp.add(p));
    const a = new T.Vector3(), b = new T.Vector3(), ph = Math.random() * 6;
    return ent(grp, life, (k, dt, e) => {
      const A0 = getA(), B0 = getB(); if (A0) a.copy(A0); if (B0) b.copy(B0);
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 0.01, px = -dz / L, pz = dx / L;
      const ext = Math.min(1, (e.age * (o.spd || 26)) / L), back = clamp01((life - e.age) / 0.2), t0 = 1 - back;
      for (const m of parts) {
        const P = m.geometry.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const u = t0 + (ext - t0) * (i / (N - 1)), wav = Math.sin(u * 10 + e.age * 5 + ph) * 0.22 * Math.sin(u * Math.PI) * (o.wave != null ? o.wave : 1);
          const ww = m.userData.ww * (0.75 + 0.35 * Math.sin(u * 17 - e.age * 9)) * (i === N - 1 ? (ext < 1 ? 0.1 : 1) : 1);
          const x = a.x + dx * u + px * wav, z = a.z + dz * u + pz * wav;
          P[i * 6] = x + px * ww; P[i * 6 + 1] = m.userData.yy; P[i * 6 + 2] = z + pz * ww;
          P[i * 6 + 3] = x - px * ww; P[i * 6 + 4] = m.userData.yy; P[i * 6 + 5] = z - pz * ww;
        }
        m.geometry.attributes.position.needsUpdate = true;
      }
      if (o.upd) return o.upd(e, ext, dt);
    }, c);
  }

  // ======================================================================
  // CORTES: a lâmina de trevas fende o espaço
  // ======================================================================
  function dimSlash(c, d, o) {
    const w = o.w || 3.4, spd = o.spd || 80, len = o.len || 42, m = V.mkDimSlash(w, { eq: !!o.eq }), g = new T.Group(); g.add(m);
    const p0 = c.pos.clone().addScaledVector(d, 0.8).setY(c.pos.y + (o.y || 1.15)), side = new T.Vector3(d.z, 0, -d.x), hit = new Set(), cut = new Set();
    g.position.copy(p0); g.rotation.order = 'YXZ'; g.rotation.y = yawOf(d); g.rotation.z = o.roll || 0;
    // sulco fino no chão por onde o corte passou
    const gr = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x050208, transparent: true, opacity: 0.9, depthWrite: false })); gr.rotation.order = 'YXZ'; gr.rotation.set(-Math.PI / 2, yawOf(d), 0);
    FX.temp(gr, len / spd + 1.4, (e, k) => { const el = k * e.max, L = Math.min(len, el * spd); gr.scale.set(o.eq ? 0.4 : 0.16, Math.max(0.01, L), 1); gr.position.copy(p0).addScaledVector(d, L / 2).setY(0.026); gr.material.opacity = 0.9 * clamp01((e.max - el) / 0.9); });
    let x = 0;
    const e = ent(g, len / spd + 0.02, (k, dt, en) => {
      const x0 = x; x += spd * dt; g.position.copy(p0).addScaledVector(d, x); en.pos.copy(g.position);
      if (m.userData.set) m.userData.set(Math.random());
      m.scale.setScalar(Math.min(1, 0.35 + x / 4));
      if (!low()) for (let i = 0; i < 2; i++) { const s = G.rand(-w / 2, w / 2); FX.glow(tv.copy(g.position).addScaledVector(side, s).setY(p0.y + G.rand(-0.1, 0.1)), 1, { color: G.pick([COL, PALE, 0xffffff]), speed: 1, size: 0.16 }); }
      murk(tv.copy(g.position).addScaledVector(side, G.rand(-w / 2, w / 2)), 1, { size: 0.5, up: 0.2, spread: 0.2 });
      for (const s of G.W.solids.slice()) { // o corte não respeita muros
        if (s.owner === c || cut.has(s)) continue; tv.copy(s.pos).sub(p0).setY(0); const al = tv.dot(d), lt = Math.abs(tv.dot(side));
        if (al > x0 - 1 && al < x + 1 && lt < w / 2 + (s.hx || 0.5)) { cut.add(s); s.damage(o.wall || 400, { owner: c }); }
      }
      for (const f of foesOf(c)) {
        if (hit.has(f)) continue; tv.copy(f.pos).sub(p0).setY(0); const al = tv.dot(d), lt = Math.abs(tv.dot(side));
        if (al > x0 - 0.9 && al < x + 0.9 && lt < w / 2 + 0.4 && f.pos.y < p0.y + 1.2) { hit.add(f); o.onHit(f); }
      }
    }, c);
    e.dir = d.clone(); e.spd = spd; e.pos = p0.clone(); // a IA enxerga o corte vindo
    return e;
  }
  // fenda que fica aberta no ar e se fecha
  function riftFx(at, dir, len, life, o = {}) {
    const r = V.mkRift(len), g = new T.Group(); g.add(r); g.position.copy(at); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(-dir.z, dir.x); g.rotation.z = o.roll || 0;
    r.userData.open(0);
    FX.temp(g, life, (e, k, dt) => { const el = k * e.max; r.userData.open(G.E.out(clamp01(el / 0.1)) * clamp01((e.max - el) / (o.close || 0.22))); if (r.userData.update) r.userData.update(dt || 0.016, el); });
  }
  const aimDir = (c) => { if (!alive(c.opp)) return c.fwdV; const p = c.opp.pos.clone().addScaledVector(c.opp.vel, 0.08); if (G.smokeMiss) G.smokeMiss(c, p, true); return dirTo(c.pos, p); };
  A.sbDraw = (c, p) => { wield(c, V.mkKatana(), p.t || 1); G.SFX.play('umvoid', 0.35); murk(chest(c).addScaledVector(c.fwdV, -0.4), 5, { spread: 0.8, up: 0.6, size: 0.35 }); };
  A.sbCut = (c, p) => {
    const d = aimDir(c); c.yaw = yawOf(d);
    G.SFX.play('umslash', 1); G.SFX.play('slash', 0.8); FX.shake(0.35); FX.screen('rgba(6,0,14,.95)', 0.22);
    FX.ring(c.front(0.9, 1.1), 0.2, 2.2, 0.22, { vertical: d, color: PALE });
    riftFx(c.front(1.1, 1.15), new T.Vector3(d.z, 0, -d.x), 2.4, 0.3, { roll: p.roll });
    dimSlash(c, d, { w: p.w, spd: p.spd, len: p.len, roll: p.roll || 0.18, onHit: (f) => {
      const at = chest(f), r = hitOne(c, f, { dmg: p.dmg || 58, kb: 9, up: 3, stun: 0.6, heavy: true, ub: true, phase: true, dir: d.clone(), pos: at });
      riftFx(at, new T.Vector3(d.z, 0, -d.x), 3, 0.85, { roll: 0.5 });
      if (ok(r)) { FX.hitstop(0.1); FX.flash(at, 0xffffff, 1.6, 0.1); say(f, 'FENDIDO!', 'crit'); }
    } });
  };
  // véu de equinócio na tela: metade noite, metade dia
  let eqEl = null;
  function equinoxVeil(owner, life) {
    if (typeof document === 'undefined') return;
    if (!eqEl) { eqEl = document.createElement('div'); eqEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;background:linear-gradient(100deg,rgba(6,0,16,.86) 0%,rgba(16,2,36,.7) 49.6%,rgba(255,250,235,.95) 50%,rgba(255,244,220,.42) 50.6%,rgba(255,250,240,.2) 100%)'; document.body.appendChild(eqEl); }
    ent(null, life, (k, dt, e) => { eqEl.style.opacity = String(inOut(e.age, life, 0.18, 0.35) * 0.85); }, owner, () => { eqEl.style.opacity = '0'; });
  }
  A.sbEquinox = (c, p) => {
    const d = aimDir(c); c.yaw = yawOf(d); const side = new T.Vector3(d.z, 0, -d.x), marked = [];
    G.umbraSay('Equinócio.', 0.75, true);
    equinoxVeil(c, 1.5); FX.slowmo(0.3, 0.35); FX.shake(0.9); G.SFX.play('umslash', 1); G.SFX.play('umeclipse', 1); G.SFX.play('slash', 1);
    FX.ring(c.front(1, 1.2), 0.3, 6, 0.4, { vertical: d, color: PALE }); FX.ring(c.front(1, 1.2), 0.2, 4, 0.5, { vertical: d, color: GOLD });
    dimSlash(c, d, { eq: true, w: p.w || 9, spd: p.spd || 95, len: 44, y: 1.2, wall: 9999, onHit: (f) => { const r = hitOne(c, f, { dmg: 8, kb: 0, up: 0, stun: 1.1, ub: true, phase: true, dir: d.clone(), minor: true }); if (r) { marked.push(f); hold(f, 0.8); } } });
    // silêncio... e então a ferida abre de uma vez só
    G.W.later(0.62, () => {
      riftFx(c.pos.clone().addScaledVector(d, 18).setY(1.25), d, 36, 1.1, { close: 0.4 });
      G.SFX.play('umimplode', 1); FX.shake(1.1);
      for (const f of marked) {
        if (!alive(f)) continue; const at = chest(f);
        riftFx(at, side, 4.4, 0.9, { roll: 0.35 }); riftFx(at, side, 4.4, 0.9, { roll: -0.5 });
        FX.flash(at, 0xffffff, 3.4, 0.2); FX.flash(at, GOLD, 4.5, 0.3); FX.glow(at, 26, { color: GOLD, speed: 8, size: 0.26 }); murk(at, 24, { spread: 2, up: 2 });
        hitOne(c, f, { dmg: p.dmg || 130, kb: 14, up: 9, stun: 1, heavy: true, ub: true, phase: true, dir: d.clone(), pos: at });
        say(f, 'EQUINÓCIO', 'crit');
      }
    }, c);
  };

  // ======================================================================
  // OLHOS: a sombra viva que observa, perfura e devora
  // ======================================================================
  A.sbWatch = (c, p) => {
    const o = near(c, p.range || 15); if (!o) { far(c); return; }
    const R = p.R || 3.3, w = V.mkWatcher(R), g = new T.Group(); g.add(w); g.position.copy(groundP(c.pos));
    const n = p.n || 6, life = 0.55 + n * 0.17 + 0.75; let st = 0, i = 0, acc = 0, t1 = 0;
    G.SFX.play('umsink', 0.9); G.SFX.play('umdark', 0.7);
    const stab = (f, last) => {
      const m = last ? (low() ? 4 : 7) : low() ? 1 : 2;
      for (let k = 0; k < m; k++) {
        const a = last ? (k / m) * 6.283 : Math.random() * 6.283, fr = new T.Vector3(g.position.x + Math.sin(a) * R * 0.85, 0, g.position.z + Math.cos(a) * R * 0.85);
        const th = chest(f).sub(fr).setY(0).normalize().multiplyScalar(0.9); // a ponta atravessa o alvo
        tendrilFx(fr, () => chest(f).add(th), last ? 0.5 : 0.3, { r: 0.15, arch: last ? 2.2 : 1.4, curl: 0.5, grow: 0.07, eyes: true });
      }
    };
    ent(g, 4, (k, dt, e) => {
      if (w.userData.update) w.userData.update(dt, e.age);
      if (!st) { // corre pelo chão até ficar embaixo do alvo
        const d = flatD(g.position, o.pos), dr = dirTo(g.position, o.pos); g.position.addScaledVector(dr, Math.min(d, 30 * dt));
        w.scale.setScalar(0.35 + 0.15 * Math.sin(e.age * 20)); w.userData.setOpen(0.25);
        if (d < 0.4 || e.age > 0.9) { st = 1; t1 = e.age; G.SFX.play('umrise', 0.8); FX.ring(groundP(g.position, 0.06), 0.4, R * 1.2, 0.35, { color: COL }); for (const f of foesOf(c)) if (flatD(f.pos, g.position) < R) f.slowT = Math.max(f.slowT, 1.2); }
        return true;
      }
      const t = e.age - t1; w.scale.setScalar(Math.max(0.01, G.E.back(clamp01(t / 0.22)) * clamp01((life - t) / 0.3))); w.userData.setOpen(clamp01(Math.min((t - 0.1) / 0.18, (life - t) / 0.25)));
      if (t < 0.4 && alive(o)) g.position.lerp(groundP(o.pos), Math.min(1, dt * 5));
      if (t > 0.36 && i < n && (acc -= dt) <= 0) {
        acc = 0.17; i++; const last = i === n; let any = false;
        for (const f of foesOf(c)) { if (flatD(f.pos, g.position) > R + 0.5 || f.pos.y > 3.5) continue; any = true; stab(f, last); hitOne(c, f, last ? { dmg: p.fin || 28, kb: 5, up: 8, stun: 0.7, heavy: true, dir: dirTo(g.position, f.pos) } : { dmg: p.dmg || 8, kb: 0.4, up: 0, stun: 0.36, minor: i % 2 === 0, dir: null }); }
        if (!any) tendrilFx(groundP(g.position), groundP(g.position, 2.6), 0.4, { r: 0.15, eyes: true });
        G.SFX.play(last ? 'umspike' : 'umslash', last ? 0.9 : 0.45); if (last) FX.shake(0.5);
      }
      return t < life;
    }, c);
  };
  // braços-foice que varrem em volta
  A.sbReap = (c, p) => {
    const R = p.R || 7.5, nA = low() ? 3 : 5, g = new T.Group(), arms = [], b0 = new T.Vector3(), b1 = new T.Vector3(), b2 = new T.Vector3(), turns = p.turns || 2, life = 0.95;
    for (let i = 0; i < nA; i++) { const a = V.mkArm({ n: low() ? 10 : 20, r: 0.2, eyes: true, blade: true }); g.add(a); arms.push(a); }
    const hitN = new Map(); watchFx(c.pos, 2.2, life + 0.3, { follow: c }); G.SFX.play('umdark', 0.8); let wh = 0;
    ent(g, life, (k, dt, e) => {
      const ext = G.E.out(clamp01(e.age / 0.2)) * clamp01((life - e.age) / 0.2), sp = G.E.io(k) * turns * 6.283;
      arms.forEach((arm, i) => {
        const a = c.yaw + (i / nA) * 6.283 + sp, h = i % 2 ? 0.7 : 1.45, bend = a - 0.75; // a ponta vem atrasada: chicote
        b0.set(c.pos.x, 0.05, c.pos.z); b1.set(c.pos.x + Math.sin(a) * R * 0.5, 2.5, c.pos.z + Math.cos(a) * R * 0.5); b2.set(c.pos.x + Math.sin(bend) * R, h, c.pos.z + Math.cos(bend) * R);
        arm.userData.setCurve(b0, b1, b2, Math.max(0.001, ext)); if (arm.userData.update) arm.userData.update(dt, e.age);
      });
      if ((wh -= dt) <= 0) { wh = 0.16; G.SFX.play('umslash', 0.5); }
      for (const f of foesOf(c)) {
        const h = hitN.get(f) || { n: 0, t: 0 }; h.t -= dt; hitN.set(f, h);
        if (e.age < 0.12 || h.n >= 3 || h.t > 0 || flatD(f.pos, c.pos) > R + 0.3 || f.pos.y > 2.4) continue;
        h.n++; h.t = 0.24; const last = h.n === 3;
        clawFx(c, chest(f), { size: 0.9, dir: h.n % 2 ? 1 : -1 }); hitOne(c, f, { dmg: last ? p.fin || 22 : p.dmg || 14, kb: last ? 12 : 1, up: last ? 5 : 0.5, stun: 0.45, heavy: last });
      }
    }, c);
  };
  // parede viva: bloqueia tudo que vem do outro lado e perfura quem chega perto
  A.sbWall = (c, p) => {
    const o = c.opp, d = alive(o) ? dirTo(c.pos, o.pos) : c.fwdV, at = c.pos.clone().addScaledVector(d, 1.9).setY(0); inArena(at);
    const w = V.mkWatcherWall(5, 3), g = new T.Group(); g.add(w); let acd = 0.5;
    puddle(at, 2.8, 0.9); murk(at.clone().setY(0.5), 16, { spread: 2, up: 2.4 }); G.SFX.play('umrise', 1);
    const s = new G.Solid({ owner: c, mesh: g, pos: at, yaw: yawOf(d), hx: 2.4, hz: 0.35, h: 3, hp: p.hp || 260, life: p.t || 7, riseT: 0.22, wall: true, el: EL, vis: (q, dt) => {
      w.userData.setOpen(clamp01(Math.min((q.t - 0.2) / 0.3, (q.life - q.t) / 0.3))); if (w.userData.update) w.userData.update(dt, q.t);
      if ((acd -= dt) <= 0 && q.solid) {
        const f = nearest(foesOf(c).filter((x) => flatD(x.pos, q.pos) < 5), q.pos); if (!f) { acd = 0.15; return; }
        acd = 0.75; const fr = q.pos.clone().setY(G.rand(0.8, 2.2)).addScaledVector(new T.Vector3(d.z, 0, -d.x), G.rand(-1.6, 1.6));
        tendrilFx(fr, () => chest(f), 0.34, { r: 0.14, arch: 0.4, curl: 0.5, grow: 0.07, eyes: true });
        G.W.later(0.07, () => { if (alive(f)) hitOne(c, f, { dmg: p.dmg || 12, kb: 7, up: 1, stun: 0.35, dir: dirTo(q.pos, f.pos) }); G.SFX.play('umslash', 0.5); }, c);
      }
    } });
    s.shatter = function () { if (this.dead) return; this.dead = true; this.solid = false; murk(this.pos.clone().setY(1.4), 26, { spread: 2.4, up: 2 }); FX.ring(this.pos.clone().setY(0.1), 0.4, 3.5, 0.4, { color: COL }); G.SFX.play('umimplode', 0.6); };
    G.W.add(s);
  };
  // sorriso que persegue pelo chão, morde e devolve a vida roubada
  A.sbSmile = (c, p) => {
    const R = 1.7, w = V.mkWatcher(R), g = new T.Group(); g.add(w); g.position.copy(groundP(c.pos)); let bit = 0, bt = 0, maw = null, vic = null;
    G.SFX.play('umsink', 0.8);
    ent(g, p.t || 4, (k, dt, e) => {
      if (w.userData.update) w.userData.update(dt, e.age);
      if (!maw) {
        const o = nearest(foesOf(c), g.position); if (!o) return false; const dr = dirTo(g.position, o.pos), d = flatD(g.position, o.pos);
        g.position.addScaledVector(dr, Math.min(d, (p.spd || 9.5) * dt)); g.rotation.y = yawOf(dr); w.scale.set(0.85, 1, 0.85).multiplyScalar(inOut(e.age, e.life, 0.2, 0.3) || 0.01); w.userData.setOpen(0.6 + 0.4 * Math.sin(e.age * 7));
        if (Math.random() < 0.4) murk(groundP(g.position, 0.1), 1, { size: 0.5, up: 0.4 });
        if (d < 0.9 && o.pos.y < 1) { vic = o; maw = V.mkMaw(1.35); g.add(maw); maw.userData.close(0); e.life = e.age + 1.35; G.SFX.play('umrise', 0.8); hold(o, 0.9); }
        return true;
      }
      bt += dt; const u = (bt % 0.3) / 0.3, up = G.E.back(clamp01(bt / 0.14)) * clamp01((1.3 - bt) / 0.2);
      maw.scale.set(1, Math.max(0.001, up), 1); maw.userData.close(bt < 0.95 ? Math.sin(u * Math.PI) : 1); w.userData.setOpen(1);
      const n = Math.floor((bt + 0.15) / 0.3);
      if (n > bit && bit < 3) {
        bit = n; const last = bit >= 3; FX.shake(0.25); G.SFX.play('umbite', 0.9);
        for (const f of foesOf(c)) if (flatD(f.pos, g.position) < 1.9 && f.pos.y < 2.4) { const dm = last ? p.fin || 24 : p.dmg || 12, r = hitOne(c, f, { dmg: dm, kb: last ? 7 : 0, up: last ? 6 : 0, stun: 0.45, heavy: last, dir: last ? dirTo(c.pos, f.pos) : null }); if (ok(r)) applyOn(c, f, { drain: dm * 0.6, chiDrain: 5 }); }
      }
    }, c);
  };

  // ======================================================================
  // DOMÍNIOS: monumento da penitência e jardim inacabado
  // ======================================================================
  // guarda o dano que cada um causou nos últimos 15s: é o "pecado" que o monumento cobra
  const sinsOf = (c, f) => { let s = 0; for (const h of c._sbHurt || []) if (h.src === f && G.W.time - h.t < 15) s += h.d; return s; };
  A.sbMonument = (c, p) => {
    const tg = tgtList(c, { all: true }, p.range || 17); if (!tg.length) { far(c); return; }
    const o = tg.includes(c.opp) ? c.opp : tg[0], d = dirTo(c.pos, o.pos), H = 5.4, t = p.t || 2.9;
    const at = o.pos.clone().addScaledVector(d, 2.3).setY(0), ra = Math.hypot(at.x, at.z); if (ra > G.ARENA_R + 1.5) at.multiplyScalar((G.ARENA_R + 1.5) / ra);
    const m = V.mkMonument(H), g = new T.Group(), root = new T.Group(); root.add(m); g.add(root); root.position.copy(at); root.rotation.y = yawOf(d) + Math.PI;
    G.umbraSay('Carregue os seus pecados.', 0.8, true);
    G.W.add(new U.Veil({ owner: c, dur: t + 1.2, a: 0.62 })); FX.screen('rgba(6,0,16,.95)', 0.7);
    puddle(at, 5.2, t + 1.2, { alpha: 0.95 }); G.SFX.play('umrise', 1); G.SFX.play('rumble', 0.9); FX.shake(0.7);
    const J = ['handL', 'handR', 'footL', 'footR', 'neck', 'chest'], anc = m.userData.anchors || [], chains = [], wa = new T.Vector3(), wb = new T.Vector3();
    for (const f of tg) for (let i = 0; i < Math.min(anc.length || 4, low() ? 3 : 5); i++) { const ch = V.mkChain(low() ? 8 : 14); g.add(ch); chains.push({ ch, f, j: J[i], a: anc[i] || new T.Vector3((i - 1.5) * 0.7, 3, 0.4) }); }
    const bound = new Set(); let judged = false, caught = false;
    c.addBuff('sbSealed', t, {}); c.rootT = Math.max(c.rootT, t * 0.8); // quem invoca também fica preso no selo, mas protegido
    ent(g, t + 1.3, (k, dt, e) => {
      const a = e.age, up = G.E.out(clamp01(a / 0.45)), sink = G.E.in(clamp01((a - t - 0.5) / 0.75));
      root.position.y = -H * (1 - up) - H * 1.05 * sink; if (a < 0.45) root.position.x = at.x + G.rand(-0.05, 0.05); else root.position.x = at.x;
      m.userData.setGlow(clamp01((a - 0.4) / (t - 0.6)) * (1 - sink)); if (m.userData.eye) m.userData.eye.userData.open(clamp01((a - t + 0.45) / 0.3) * (1 - sink));
      if (m.userData.update) m.userData.update(dt, a);
      root.updateMatrixWorld(true);
      const ce = clamp01((a - 0.3) / 0.22) * clamp01((t + 0.25 - a) / 0.2);
      for (const q of chains) { q.ch.visible = ce > 0.02 && alive(q.f); if (!q.ch.visible) continue; wa.copy(q.a); root.localToWorld(wa); q.f.rig.jointPos(q.j, wb); wb.lerpVectors(wa, wb, ce); q.ch.userData.setEnds(wa, wb, 0.5 * (1 - ce) + 0.12 + 0.05 * Math.sin(a * 9)); }
      if (!caught && a >= 0.5) { caught = true; G.SFX.play('umgrab', 1); for (const f of tg) { const r = hitOne(c, f, { dmg: 12, kb: 0, up: 0, stun: 0.6, ub: true, phase: true, minor: true, dir: null }); if (r) { bound.add(f); U.nullify(c, f, t * (f.boss ? 0.3 : 1), true); say(f, 'SELADO', 'crit'); } } }
      if (caught && a < t) for (const f of bound) if (alive(f)) { hold(f, 0.2); if (!f.boss && f.grounded) { const dd = flatD(f.pos, at); if (dd > 2.4) f.pos.addScaledVector(dirTo(f.pos, at), Math.min(dd - 2.3, 3 * dt)); } if (!low() && Math.random() < dt * 12) murk(f.pos.clone().setY(G.rand(0.2, 1.6)), 1, { size: 0.4, dir: dirTo(f.pos, at).multiplyScalar(4) }); }
      if (!judged && a >= t) {
        judged = true; FX.shake(1.1); G.SFX.play('umimplode', 1); FX.flash(at.clone().setY(H * 0.7), PALE, 6, 0.3); FX.ring(at.clone().setY(0.1), 0.5, 9, 0.6, { color: COL });
        for (const f of bound) { if (!alive(f)) continue; const sin = Math.min(p.max || 90, sinsOf(c, f) * 0.45); U.pillarFx(f.pos.clone(), 1.5); hitOne(c, f, { dmg: (p.dmg || 64) + sin, kb: 10, up: 9, stun: 0.9, heavy: true, ub: true, phase: true, dir: dirTo(at, f.pos) }); if (sin > 8) say(f, 'PENITÊNCIA +' + Math.round(sin), 'crit'); }
      }
      return c.state !== 'dead' || judged;
    }, c);
  };
  // JARDIM INACABADO: o chão de quase toda a arena vira sombra líquida; o círculo nunca se fecha
  A.sbGarden = (c, p) => {
    const R = p.R || 17.5, t = p.t || 11, gd = V.mkGarden(R), g = new T.Group(); g.add(gd); gd.userData.setOpen(0);
    G.umbraSay('Expansão. Jardim inacabado.', 0.8, true);
    FX.screen('rgba(4,0,12,.95)', 0.8); FX.shake(0.8); G.SFX.play('umeclipse', 1); G.SFX.play('umvoid', 1);
    G.W.add(new U.Veil({ owner: c, dur: t, a: c.isP ? 0.28 : 0.45 }));
    FX.ring(groundP(c.pos, 0.1), 0.5, R, 0.9, { color: COL });
    c.addBuff('sbGarden', t, {}); c.addBuff('speed', t, { mult: 1.2 });
    let next = 1.1, rip = 0, i = Math.floor(G.W.time * 10) % 4;
    const strike = (f) => {
      const at = groundP(f.pos), kind = i++ % 4; inArena(at);
      if (kind === 0) { const a = Math.random() * 6.283, from = inArena(at.clone().add(new T.Vector3(Math.sin(a) * 4, 0, Math.cos(a) * 4))); G.W.add(new U.Hound({ owner: c, at: from, tgt: f, bites: 2, dmg: 7, fin: 12, life: 2.4, spd: 16 })); G.SFX.play('umhowl', 0.35); }
      else if (kind === 1) { for (let k = 0; k < (low() ? 2 : 4); k++) { const a = (k / 4) * 6.283 + 0.4, v = new T.Vector3(), jn = ['handL', 'handR', 'footL', 'chest'][k]; tendrilFx(at.clone().add(new T.Vector3(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4)), () => (alive(f) ? f.rig.jointPos(jn, v) : null), 0.9, { r: 0.12, arch: 0.8 }); } G.W.later(0.18, () => { if (alive(f) && flatD(f.pos, at) < 1.8) { const r = hitOne(c, f, { dmg: 9, kb: 0, up: 0, stun: 0.45 }); if (ok(r)) applyOn(c, f, { root: 0.8 }); } }, c); G.SFX.play('umgrab', 0.5); }
      else if (kind === 2) { FX.marker(at, 1.3, 0.35, 0x1a0830); const set = new Set(); for (let k = 0; k < 4; k++) { const a = (k / 4) * 6.283; G.W.add(new U.Spike({ owner: c, at: at.clone().add(new T.Vector3(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6)), wait: 0.35, h: 2.1, w: 0.22, tilt: a, dmg: 16, up: 8, set, quiet: k > 0 })); } }
      else { const a = Math.random() * 6.283, from = at.clone().add(new T.Vector3(Math.sin(a) * 2.4, 0, Math.cos(a) * 2.4)); shadeFx(from, yawOf(dirTo(from, at)), 0.8, { upd: (s, el) => { s.userData.armR.rotation.x = el < 0.35 ? -2.4 * (el / 0.35) : -2.4 + 2.6 * clamp01((el - 0.35) / 0.1); } }); G.W.later(0.42, () => { if (alive(f) && flatD(f.pos, from) < 3.2) { clawFx(c, chest(f), { size: 1.1 }); hitOne(c, f, { dmg: 14, kb: 4, up: 1, stun: 0.4, dir: dirTo(from, f.pos) }); G.SFX.play('umslash', 0.6); } }, c); }
    };
    ent(g, t, (k, dt, e) => {
      if (c.state === 'dead') e.life = Math.min(e.life, e.age + 0.5);
      gd.userData.setOpen(G.E.out(clamp01(e.age / 0.9)) * clamp01((e.life - e.age) / 0.8)); if (gd.userData.update) gd.userData.update(dt, e.age);
      if ((rip -= dt) <= 0) { rip = low() ? 0.4 : 0.16; for (const f of foesOf(c).concat(c)) if (f.grounded && Math.hypot(f.vel.x, f.vel.z) > 1 && gd.userData.ripple) gd.userData.ripple(f.pos.x, f.pos.z); }
      if (e.age < 0.7 || e.life - e.age < 0.6) return;
      for (const f of foesOf(c)) {
        if (Math.hypot(f.pos.x, f.pos.z) > R) continue;
        // quem fica parado no chão vai afundando; pular ou esquivar solta os pés
        const out = !f.grounded || f.state === 'dodge'; f._sbSink = out ? 0 : Math.min(1, (f._sbSink || 0) + dt * (Math.hypot(f.vel.x, f.vel.z) > 3 ? 0.3 : 0.7));
        if (f._sbSink > 0.35) { f.slowT = Math.max(f.slowT, 0.12); if (Math.random() < dt * 6) murk(groundP(f.pos, 0.1), 1, { size: 0.35, up: 0.5 }); }
      }
      if ((next -= dt) <= 0) { next = p.gap || 1.15; const fs = foesOf(c).filter((f) => Math.hypot(f.pos.x, f.pos.z) < R); for (const f of fs.slice(0, 3)) strike(f); }
    }, c, () => { for (const f of G.W.fighters) f._sbSink = 0; const b = c.buffs.speed; if (b && b.mult === 1.2) delete c.buffs.speed; delete c.buffs.sbGarden; });
  };

  // ======================================================================
  // ASTROS: supernova invertida, zodíaco, constelação, luas, fusão de buracos negros
  // ======================================================================
  A.sbNova = (c, p) => {
    const fs = foesOf(c).filter((f) => flatD(f.pos, c.pos) < 22), at = new T.Vector3();
    if (fs.length) { for (const f of fs) at.add(f.pos); at.multiplyScalar(1 / fs.length); } else at.copy(c.pos).addScaledVector(c.fwdV, 6); at.setY(0); inArena(at, 3);
    const nv = V.mkNova(1.15), g = new T.Group(); g.add(nv); g.position.copy(at).setY(3.1); nv.userData.set(0);
    const tc = p.tc || 1.5, te = 1.25; let fed = 0, boom = false, pacc = 0, R = p.R || 6.5; const eaten = new Set();
    G.umbraSay('Que a última estrela se apague.', 0.8, true);
    G.W.add(new U.Veil({ owner: c, dur: tc + 0.15, a: 0.78 })); G.SFX.play('umvoid', 1); FX.marker(at, R, tc, 0x12061e);
    ent(g, tc + te, (k, dt, e) => {
      const a = e.age; if (nv.userData.update) nv.userData.update(dt, a);
      if (a < tc) {
        const u = a / tc; nv.userData.set(u * 0.5); g.position.y = 3.1 + Math.sin(a * 5) * 0.08; if (u > 0.7) g.position.x = at.x + G.rand(-0.04, 0.04);
        pacc -= dt; while (pacc <= 0) { pacc += low() ? 0.05 : 0.014; const q = Math.random() * 6.283, rr = G.rand(3, 9), q0 = new T.Vector3(at.x + Math.sin(q) * rr, G.rand(0.2, 6), at.z + Math.cos(q) * rr); FX.glow(q0, 1, { color: G.pick([GOLD, PALE, COL, 0xffffff]), speed: 0.1, size: 0.2, dir: g.position.clone().sub(q0).multiplyScalar(1.7), life: 1, drag: 0.4 }); }
        // a estrela come tudo que chega perto: projéteis de qualquer um e as suas próprias criaturas — cada coisa aumenta a explosão
        for (const en of G.W.ents) {
          if (en.dead || eaten.has(en)) continue;
          if (en instanceof G.Proj && en.phase === 'fly' && en.pos.distanceTo(g.position) < 7) { en.vel.lerp(tv.copy(g.position).sub(en.pos).normalize().multiplyScalar(Math.max(12, en.vel.length())), Math.min(1, dt * 6)); en.home = 0; if (en.pos.distanceTo(g.position) < 1.3) { eaten.add(en); fed++; FX.flash(en.pos, GOLD, 0.8, 0.12); en.die(); } }
          else if (en.umSummon && en.owner === c && en.sink && u > 0.35 && flatD(en.pos, at) < 12) { eaten.add(en); fed++; tendrilFx(en.pos.clone().setY(1), g.position.clone(), 0.5, { r: 0.1, arch: 1 }); en.sink(); }
        }
        for (const f of foesOf(c)) { const d = flatD(f.pos, at); if (d < 10 && d > 0.6 && !(f.inv > 0)) { f.pos.addScaledVector(dirTo(f.pos, at), Math.min(d, 2.6 * u * dt)); f.slowT = Math.max(f.slowT, 0.1); } }
        return true;
      }
      const u = (a - tc) / te; nv.userData.set(0.5 + u * 0.5);
      if (!boom) {
        boom = true; fed = Math.min(6, fed); R += fed * 0.5; FX.screen('rgba(255,236,200,1)', 0.5); FX.slowmo(0.35, 0.3); FX.shake(1.2); G.SFX.play('umimplode', 1); G.SFX.play('boom', 1);
        FX.flash(g.position, 0xffffff, 7, 0.25); FX.flash(g.position, GOLD, 10, 0.4); for (let i = 0; i < 3; i++) FX.ring(at.clone().setY(0.1 + i * 0.1), 0.5, R + 3 - i, 0.5 + i * 0.2, { color: i === 1 ? GOLD : COL }); FX.crack(at, R, 4); FX.glow(g.position, 50, { color: GOLD, speed: 14, size: 0.4, life: 1.6 }); murk(at.clone().setY(1.2), 40, { spread: R * 0.6, up: 3, size: 1 });
        if (fed) say(c, 'ESTRELA FAMINTA ×' + fed, 'crit'); wreck(c, at, R * 0.7);
        for (const f of foesOf(c)) { const d = flatD(f.pos, at); if (d > R + 0.4) continue; hitOne(c, f, { dmg: ((p.dmg || 78) + fed * 12) * (1 - 0.35 * (d / (R + 0.4))), kb: 16, up: 10, stun: 1, heavy: true, ub: true, dir: dirTo(at, f.pos) }); }
        nebula(c, at, 4.2, 4.5);
      }
    }, c);
  };
  // resto da estrela: névoa que cura quem dobra e corrói os inimigos
  function nebula(c, at, R, life) {
    let ac = 0, pt = 0;
    ent(null, life, (k, dt, e) => {
      if ((pt -= dt) <= 0) { pt = low() ? 0.14 : 0.05; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R, q = new T.Vector3(at.x + Math.sin(a) * r, G.rand(0.2, 2.2), at.z + Math.cos(a) * r); murk(q, 1, { size: 1.1, up: 0.2, alpha: 0.4 }); FX.glow(q, 1, { color: G.pick([GOLD, COL, PALE]), speed: 0.4, size: 0.2, life: 1.8, grav: -0.3 }); }
      if ((ac -= dt) <= 0) { ac = 0.5; if (alive(c) && flatD(c.pos, at) < R) U.heal(c, 8); for (const f of foesOf(c)) if (flatD(f.pos, at) < R) U.rot(c, f, { t: 1.2, dps: 9 }); }
    }, c);
  }
  // RODA DO ZODÍACO: cada uso gira para o próximo signo, com um efeito diferente
  const SIGNS = [{ k: 'escorpiao', n: 'ESCORPIÃO', i: 7 }, { k: 'arqueiro', n: 'ARQUEIRO', i: 8 }, { k: 'leao', n: 'LEÃO', i: 4 }, { k: 'serpente', n: 'SERPENTE', i: 11 }];
  const starBolt = (c, from, f, o) => { const m = new T.Group(); const s = V.mkKatana(); s.scale.setScalar(0.001); const b = new T.Mesh(STARG, MGOLD), b2 = new T.Mesh(STARG, MWHITE); b.scale.set(0.07, 0.07, 0.75); b2.scale.set(0.03, 0.03, 0.85); m.add(b); m.add(b2); return bolt(c, from, Object.assign({ mesh: m, arrow: true, aimPoint: chest(f).addScaledVector(f.vel, 0.15), spd: 38, r: 0.35, life: 1.4, home: 3 }, o)); };
  const STARG = keep(new T.OctahedronGeometry(1, 0)), LINEG = keep(new T.CylinderGeometry(1, 1, 1, 5, 1, true)); LINEG.rotateX(Math.PI / 2);
  const add = (col, op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending });
  const MGOLD = add(GOLD, 0.85), MWHITE = add(0xffffff, 0.95), MVIO = add(COL, 0.8);
  A.sbZodiac = (c, p) => {
    const o = near(c, p.range || 18), n = (c._sbSign = ((c._sbSign == null ? -1 : c._sbSign) + 1) % SIGNS.length), sg = SIGNS[n];
    const wh = V.mkZodiac(5), g = new T.Group(), cs = V.mkConstellation(sg.k), cg = new T.Group(); cg.add(cs); g.add(wh); g.add(cg); cs.userData.reveal(0);
    const base = groundP(c.pos), yaw = c.yaw, back = G.fwd(yaw).multiplyScalar(-2.2); wh.position.copy(base).setY(0.05); cg.position.copy(base).add(back).setY(1.3); cg.rotation.y = yaw;
    const life = 2.5; let done = false; const p0 = cg.position.clone(); say(c, 'SIGNO: ' + sg.n, 'crit'); G.SFX.play('umeclipse', 0.6); G.SFX.play('chi', 0.5);
    ent(g, life, (k, dt, e) => {
      const a = e.age, s = G.E.out(clamp01(a / 0.35)) * clamp01((life - a) / 0.35); wh.scale.setScalar(Math.max(0.01, s));
      wh.userData.ringA.rotation[wh.userData.axis || 'y'] += dt * 2.6; wh.userData.ringB.rotation[wh.userData.axis || 'y'] -= dt * 1.7; wh.userData.light(sg.i, clamp01(a / 0.5)); if (wh.userData.update) wh.userData.update(dt, a);
      cs.userData.reveal(clamp01((a - 0.1) / 0.6) * clamp01((life - a) / 0.3)); if (cs.userData.update) cs.userData.update(dt, a);
      if (!low() && Math.random() < 0.5) { const q = Math.random() * 6.283; FX.glow(new T.Vector3(base.x + Math.sin(q) * 5, 0.1, base.z + Math.cos(q) * 5), 1, { color: GOLD, size: 0.14, speed: 0.4, grav: -2, life: 1.6 }); }
      // leão e serpente saem do lugar e atacam com o próprio corpo
      if (o && alive(o) && (n === 2 || n === 3) && a > 0.8) { const u = clamp01((a - 0.8) / 0.45), q = groundP(o.pos); cg.position.lerpVectors(p0, tv.set(q.x, n === 2 ? 0.9 : 0.4, q.z), G.E.in(u)); cg.position.y += Math.sin(u * Math.PI) * (n === 2 ? 2.4 : 0.5); if (n === 3 && u >= 1) cg.rotation.y += dt * 9; }
      if (!done && a >= (n >= 2 ? 1.24 : 0.85)) {
        done = true; if (!o || !alive(o)) return;
        const q = groundP(o.pos);
        if (n === 0) { // ferrão
          const top = cg.position.clone().setY(4.4); tendrilFx(top, () => chest(o), 0.55, { r: 0.24, arch: 1.6, curl: 0.2, grow: 0.12, eyes: false });
          G.W.later(0.12, () => { if (!alive(o)) return; const r = hitOne(c, o, { dmg: p.dmg || 40, kb: 4, up: 1, stun: 0.6, heavy: true, pos: chest(o) }); if (ok(r)) { U.rot(c, o, { t: 4, dps: 10 }); say(o, 'FERRÃO!', 'crit'); } FX.flash(chest(o), GOLD, 1.8, 0.15); G.SFX.play('umspike', 0.9); FX.shake(0.4); }, c);
        } else if (n === 1) { // flechas de estrela
          const tg = foesOf(c).filter((f) => flatD(f.pos, c.pos) < 24); for (let i = 0; i < 6; i++) G.W.later(i * 0.09, () => { const f = tg[i % tg.length]; if (alive(f) && alive(c)) { starBolt(c, cg.position.clone().add(new T.Vector3(G.rand(-1, 1), G.rand(0.4, 1.8), G.rand(-0.5, 0.5))), f, { dmg: (p.dmg || 40) * 0.3, kb: 2, stun: 0.3 }); G.SFX.play('thwip', 0.5); } }, c);
        } else if (n === 2) { // bote
          FX.crack(q, 4, 3); FX.shake(0.7); G.SFX.play('heavy', 1); FX.ring(q.clone().setY(0.1), 0.4, 5, 0.45, { color: GOLD }); FX.glow(chest(o), 24, { color: GOLD, speed: 7 }); for (const f of foesOf(c)) if (flatD(f.pos, q) < 3) hitOne(c, f, { dmg: (p.dmg || 40) * 1.35, kb: 13, up: 6, stun: 0.8, heavy: true });
        } else { // aperto
          G.SFX.play('umgrab', 0.9); for (const f of foesOf(c)) if (flatD(f.pos, q) < 2.4) { const r = hitOne(c, f, { dmg: (p.dmg || 40) * 0.65, kb: 0, up: 0, stun: 0.6 }); if (ok(r)) { applyOn(c, f, { root: 1.8, chiDrain: 22 }); sealFx(f, 1.1); say(f, 'ENROLADO!', 'crit'); } }
        }
      }
    }, c);
  };
  // CONSTELAÇÃO CORTANTE: estrelas se prendem em volta do alvo e as linhas entre elas viram lâminas
  A.sbConst = (c, p) => {
    const tg = tgtList(c, p, p.range || 18); if (!tg.length) { far(c); return; }
    for (const o of tg) {
      const N = 7, R = 2.7, at = groundP(o.pos), g = new T.Group(), st = [], ord = [0, 3, 6, 2, 5, 1, 4, 0], lines = [], gap = 0.13, t0 = 0.45; inArena(at, 2);
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, q = new T.Group(), m1 = new T.Mesh(STARG, MWHITE), m2 = new T.Mesh(STARG, MGOLD); m1.scale.set(0.05, 0.22, 0.05); m2.scale.set(0.2, 0.05, 0.05); q.add(m1); q.add(m2); q.position.set(at.x + Math.sin(a) * R, G.rand(0.5, 2.3), at.z + Math.cos(a) * R); g.add(q); st.push(q); }
      for (let i = 0; i < N; i++) { const q = new T.Group(), l = new T.Mesh(LINEG, MVIO), l2 = new T.Mesh(LINEG, MWHITE); l.scale.set(0.045, 0.045, 1); l2.scale.set(0.014, 0.014, 1); q.add(l); q.add(l2); q.visible = false; g.add(q); lines.push(q); }
      const P0 = st.map((s) => s.position.clone()), tEnd = t0 + N * gap + 0.25, life = tEnd + 0.35; let cut = 0, fin = false;
      G.SFX.play('chi', 0.6); FX.marker(at, R, t0 + N * gap, 0x1a0830);
      ent(g, life, (k, dt, e) => {
        const a = e.age, col = G.E.in(clamp01((a - tEnd + 0.15) / 0.15));
        st.forEach((s, i) => { s.scale.setScalar(G.E.back(clamp01((a - i * 0.04) / 0.15)) * (1 + 0.25 * Math.sin(a * 20 + i)) * clamp01((life - a) / 0.2) + 0.001); if (FX.camera) s.quaternion.copy(FX.camera.quaternion); s.position.lerpVectors(P0[i], tv.set(at.x, 1.1, at.z), col * 0.92); });
        for (let i = 0; i < N; i++) {
          const u = clamp01((a - t0 - i * gap) / 0.07), q = lines[i]; q.visible = u > 0 && a < tEnd + 0.1; if (!q.visible) continue; const A0 = st[ord[i]].position, B0 = st[ord[i + 1]].position; tv.lerpVectors(A0, B0, u); q.position.lerpVectors(A0, tv, 0.5); q.lookAt(tv); q.scale.set(1, 1, Math.max(0.01, A0.distanceTo(tv)));
          if (u >= 1 && i >= cut) { cut = i + 1; G.SFX.play('umslash', 0.35); for (const f of foesOf(c)) { const x0 = P0[ord[i]], x1 = P0[ord[i + 1]], dx = x1.x - x0.x, dz = x1.z - x0.z, L2 = dx * dx + dz * dz, s = clamp01(((f.pos.x - x0.x) * dx + (f.pos.z - x0.z) * dz) / L2); if (Math.hypot(f.pos.x - x0.x - dx * s, f.pos.z - x0.z - dz * s) < 1.35 && f.pos.y < 2.6) { hitOne(c, f, { dmg: p.dmg || 7, kb: 0.3, up: 0, stun: 0.3, minor: i % 2 === 1, dir: null }); FX.glow(chest(f), 4, { color: PALE, speed: 4 }); } } }
        }
        if (!fin && a >= tEnd) { fin = true; const q = at.clone().setY(1.1); FX.flash(q, 0xffffff, 2.6, 0.18); FX.ring(q.clone().setY(0.15), 0.3, 4.5, 0.4, { color: GOLD }); FX.glow(q, 26, { color: GOLD, speed: 8 }); FX.shake(0.5); G.SFX.play('umimplode', 0.8); for (const f of foesOf(c)) if (flatD(f.pos, at) < R + 0.3) hitOne(c, f, { dmg: p.fin || 30, kb: 8, up: 7, stun: 0.7, heavy: true, dir: dirTo(at, f.pos) }); }
      }, c);
    }
  };
  // ÓRBITA DE LUAS NEGRAS: três luas protegem, e no fim são lançadas
  A.sbMoons = (c, p) => {
    const g = new T.Group(), ms = [], n = 3, t = p.t || 7, cd = new Map(); G.SFX.play('umvoid', 0.7);
    for (let i = 0; i < n; i++) { const m = V.mkHole(0.3); g.add(m); ms.push({ m, hp: 2 }); }
    ent(g, t, (k, dt, e) => {
      if (!alive(c)) return false;
      ms.forEach((q, i) => {
        if (!q.hp) { q.m.visible = false; return; }
        const a = e.age * 3.4 + (i / n) * 6.283, R = 1.75 * G.E.out(clamp01(e.age / 0.4)); q.m.position.set(c.pos.x + Math.sin(a) * R, c.pos.y + 1.15 + Math.sin(a * 2 + i) * 0.28, c.pos.z + Math.cos(a) * R); q.m.scale.setScalar(Math.max(0.01, clamp01(e.age / 0.3)));
        const W = q.m.userData; if (W.disk) W.disk.rotation.z += dt * 4; if (W.disk2) W.disk2.rotation.z -= dt * 5; if (W.ring && FX.camera) W.ring.quaternion.copy(FX.camera.quaternion); if (W.update) W.update(dt, e.age);
        for (const x of G.W.ents) if (q.hp && x instanceof G.Proj && !x.dead && x.phase === 'fly' && x.owner !== c && foesOf(c).includes(x.owner) && x.pos.distanceTo(q.m.position) < 1.1) { q.hp--; x.die(); FX.flash(q.m.position, PALE, 1, 0.15); G.SFX.play('umvoid', 0.4); say(c, 'ABSORVIDO', 'miss'); }
        for (const f of foesOf(c)) if (G.bodyDist(f, q.m.position) < 0.75 && (cd.get(f) || 0) < e.age) { cd.set(f, e.age + 0.45); hitOne(c, f, { dmg: p.dmg || 10, kb: 4, up: 0.5, stun: 0.3 }); }
      });
      if (k >= 1 || ms.every((q) => !q.hp)) { const f = near(c, 25); if (f) ms.forEach((q, i) => { if (!q.hp) return; const from = q.m.position.clone(); G.W.later(i * 0.1, () => { if (alive(f) && alive(c)) { const m = V.mkHole(0.3); bolt(c, from, { mesh: m, dmg: p.fin || 16, kb: 5, up: 1, spd: 26, r: 0.45, home: 2.5, life: 1.6 }); } }, c); }); return false; }
    }, c);
  };
  // FUSÃO BINÁRIA: dois buracos negros giram um em volta do outro, se fundem e soltam ondas de gravidade
  A.sbBinary = (c, p) => {
    const o = near(c, p.range || 17), at = o ? groundP(o.pos) : groundP(c.front(6, 0)); inArena(at, 2.5);
    const g = new T.Group(), H = [V.mkHole(0.5), V.mkHole(0.38)], t = p.t || 1.9, tk = new Map(); H.forEach((h) => g.add(h)); let ph = 0; FX.marker(at, 3.6, t, 0x12061e); G.SFX.play('umvoid', 0.9);
    const waves = () => {
      const q = at.clone().setY(1.3); FX.flash(q, PALE, 3.4, 0.2); FX.shake(0.8); G.SFX.play('umimplode', 1);
      for (let i = 0; i < 3; i++) G.W.later(i * 0.24, () => {
        FX.ring(at.clone().setY(0.12), 0.4, 9, 0.6, { color: i % 2 ? PALE : COL, alpha: 0.9 }); FX.ring(at.clone().setY(1.2), 0.4, 8, 0.55, { color: 0x050308, normal: true, alpha: 0.5 }); G.SFX.play('umvoid', 0.5);
        const set = new Set(); ent(null, 0.6, (k) => { const r = 0.4 + 8.4 * G.E.cubic(k); for (const f of foesOf(c)) { const d = flatD(f.pos, at); if (set.has(f) || Math.abs(d - r) > 1.1 || f.pos.y > 1.4) continue; set.add(f); hitOne(c, f, { dmg: i ? p.wave || 12 : p.dmg || 34, kb: i ? 7 : 5, up: i ? 2 : 7, stun: 0.5, heavy: !i, dir: dirTo(at, f.pos) }); } }, c);
      }, c);
    };
    ent(g, t, (k, dt, e) => {
      ph += dt * (4 + k * k * 22); const R = 2.7 * (1 - G.E.in(k)) + 0.12, s = G.E.out(clamp01(e.age / 0.3));
      H.forEach((h, i) => {
        const a = ph + i * Math.PI; h.position.set(at.x + Math.sin(a) * R, 1.3 + Math.sin(ph * 0.5) * 0.2, at.z + Math.cos(a) * R); h.scale.setScalar(Math.max(0.01, s)); const W = h.userData; if (W.disk) W.disk.rotation.z += dt * 5; if (W.disk2) W.disk2.rotation.z -= dt * 7; if (W.ring && FX.camera) W.ring.quaternion.copy(FX.camera.quaternion); if (W.update) W.update(dt, e.age);
        if (Math.random() < (low() ? 0.3 : 0.9)) FX.glow(h.position, 1, { color: i ? GOLD : COL, speed: 0.5, size: 0.26, life: 1.2 });
      });
      for (const f of foesOf(c)) { const d = flatD(f.pos, at); if (d > 5.5 || f.inv > 0) continue; if (d > 0.3) { const dr = dirTo(f.pos, at); f.pos.addScaledVector(dr, Math.min(d, 5 * dt)); f.pos.x += dr.z * 2.2 * dt; f.pos.z -= dr.x * 2.2 * dt; } f.slowT = Math.max(f.slowT, 0.2); if (d < 3 && (tk.get(f) || 0) < e.age) { tk.set(f, e.age + 0.3); hitOne(c, f, { dmg: 5, kb: 0, up: 0, stun: 0.25, minor: true, dir: null }); } }
      if (k >= 1) waves();
    }, c);
  };

  // ======================================================================
  // FERA: o guardião que contra-ataca sozinho, e o voo carregado por ele
  // ======================================================================
  A.sbGuardian = (c, p) => {
    const t = p.t || 10, m = V.mkGuardian(), g = new T.Group(); g.add(m); m.userData.pose('idle', 1);
    if (c._sbGuard && !c._sbGuard.dead) c._sbGuard.dead = true;
    let pose = 'idle', pk = 1, acd = 0.4, pcd = 0, n = 0, lean = 0; const pos = new T.Vector3(), want = new T.Vector3();
    puddle(c.pos, 1.5, 0.7); murk(chest(c).addScaledVector(c.fwdV, -0.5), 9, { spread: 1, up: 2.4, size: 0.45 }); G.SFX.play('umrise', 0.8); G.SFX.play('umcaw', 0.6); say(c, 'CONTRA-ATAQUE AUTOMÁTICO', 'crit');
    const set = (q) => { pose = q; pk = 0; };
    const swipe = (f, dmg, heavy) => {
      set('strike'); n++; G.SFX.play('umslash', 0.7);
      G.W.later(0.07, () => { if (!alive(f) || !alive(c)) return; const d = dirTo(c.pos, f.pos); clawFx({ yaw: yawOf(d) }, chest(f), { size: 1.35, dir: n % 2 ? 1 : -1 }); const r = hitOne(c, f, { dmg, kb: heavy ? 10 : 5, up: heavy ? 5 : 1, stun: 0.5, heavy }); if (heavy && ok(r)) FX.shake(0.4); }, c);
    };
    const e0 = ent(g, t, (k, dt, e) => {
      if (!alive(c)) return false;
      const dark = c.buffs.sbGarden || c.buffs.umDomain ? 1.35 : 1, s = inOut(e.age, t, 0.3, 0.35) * dark, fw = c.fwdV, rt = c.rightV; // no escuro ele cresce
      acd -= dt; pcd -= dt; e.gcd = Math.max(0, (e.gcd || 0) - dt); pk = Math.min(1, pk + dt * (pose === 'strike' ? 5.5 : 4)); if (pk >= 1 && pose !== 'idle' && e.gcd < 2.0) set('idle');
      m.userData.pose(pose, pk); if (m.userData.update) m.userData.update(dt, e.age);
      lean = G.damp(lean, pose === 'strike' ? 0.55 : pose === 'guard' ? 0.4 : 0, 12, dt);
      want.copy(c.pos).addScaledVector(fw, -0.3 + lean).addScaledVector(rt, 0.3 * (1 - lean)).setY(c.pos.y + 1.0 + c.rig.j.hips.position.y - 0.95 + Math.sin(e.age * 2.6) * 0.05);
      if (e.age < dt * 1.5) pos.copy(want); pos.lerp(want, 1 - Math.exp(-16 * dt)); g.position.copy(pos); g.rotation.y = c.yaw; g.scale.setScalar(Math.max(0.01, s)); g.visible = c.rig.root.visible;
      if (!low() && Math.random() < 0.12) murk(tv.copy(pos).addScaledVector(fw, -0.4), 1, { size: 0.28, up: 0.3, spread: 0.3, alpha: 0.5 });
      const rng = (p.range || 3.7) * dark, f = nearest(foesOf(c).filter((x) => flatD(x.pos, c.pos) < rng && x.pos.y < 3.4), c.pos);
      if (f && acd <= 0 && f.state !== 'down' && !(f.inv > 0)) { acd = f.state === 'move' ? 0.7 : 1.05; swipe(f, (p.dmg || 13) * dark, n % 3 === 2); }
      if (pcd <= 0) for (const x of G.W.ents) if (x instanceof G.Proj && !x.dead && x.phase === 'fly' && foesOf(c).includes(x.owner) && x.pos.distanceTo(chest(c)) < 2.3) { pcd = 1.5; set('strike'); x.die(); FX.flash(x.pos, COL, 0.9, 0.12); G.SFX.play('umslash', 0.6); say(c, 'REBATIDO', 'miss'); break; }
    }, c, () => { if (c._sbGuard === e0) c._sbGuard = null; });
    // chamado pelo gancho de dano: segura o golpe de perto e devolve
    e0.guard = (src) => { e0.gcd = 2.4; set('guard'); FX.ring(c.front(0.8, 1.2), 0.2, 1.6, 0.25, { vertical: c.fwdV, color: COL }); say(c, 'APARADO', 'miss'); G.SFX.play('block', 0.8); G.W.later(0.16, () => { if (alive(src) && alive(c) && !e0.dead) { acd = 0.8; swipe(src, p.ctr || 24, true); } }, c); };
    c._sbGuard = e0;
  };
  A.sbFlight = (c, p) => {
    const d = alive(c.opp) ? dirTo(c.pos, c.opp.pos) : c.fwdV, dist = p.d || 11, spd = 25, t = dist / spd, run = new Set(), m = V.mkGuardian(), g = new T.Group(); g.add(m); m.userData.pose('strike', 0.5);
    c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.5); c.vel.set(0, 1.5, 0); c.inv = Math.max(c.inv, 0.2); c.yaw = yawOf(d);
    c.dash = { vel: d.clone().multiplyScalar(spd), t, noGrav: true, r: 1.35, hit: null, trail: (f) => { for (const o of G.umbraFoes(c)) if (!run.has(o) && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 1.5 && Math.abs(o.pos.y - f.pos.y) < 2) { run.add(o); G.hit(o, { src: c, dir: d.clone(), dmg: p.dmg || 26, kb: 11, up: 5, heavy: true, stun: 0.6, el: EL }); } murk(f.pos.clone().setY(f.pos.y + 0.9), 1, { size: 0.42, up: 0.15, spread: 0.45, alpha: 0.6 }); }, end: (f) => { f.vel.set(d.x * 5, 2, d.z * 5); } };
    puddle(c.pos, 1.4, 0.6); G.SFX.play('umcaw', 0.8); G.SFX.play('whoosh', 0.8);
    ent(g, t + 0.45, (k, dt, e) => { g.position.copy(c.pos).addScaledVector(d, -0.35).setY(c.pos.y + 1.25); g.rotation.order = 'YXZ'; g.rotation.y = c.yaw; g.rotation.x = 0.55; g.scale.setScalar(Math.max(0.01, 1.25 * inOut(e.age, e.life, 0.08, 0.3))); if (m.userData.update) m.userData.update(dt, e.age); }, c);
  };

  // ======================================================================
  // FURTO: rouba a sombra do inimigo, dá vida a ela e devora sombras
  // ======================================================================
  const MDBL = new T.MeshStandardMaterial({ color: 0x0c0816, emissive: 0x32126a, emissiveIntensity: 0.55, roughness: 0.75, side: T.DoubleSide });
  const MDEYE = new T.MeshBasicMaterial({ color: 0xe6d4ff });
  // silhueta viva com o corpo e a roupa de quem perdeu a sombra
  function mkDouble(look) {
    const rig = new G.Rig(look), g = new T.Group(), eyes = rig.eyeMats || [];
    const fix = (m) => { if (!m.material) return; m.material = Array.isArray(m.material) ? m.material.map((q) => (eyes.includes(q) ? MDEYE : MDBL)) : eyes.includes(m.material) ? MDEYE : MDBL; m.castShadow = false; };
    rig.root.traverse(fix); rig.fxGroup.traverse(fix); g.add(rig.root); g.add(rig.fxGroup);
    return { rig, g };
  }
  const stolenOf = (c) => (c._sbStolen && c._sbStolen.w === G.W && G.W.time - c._sbStolen.t < 30 ? c._sbStolen : null);
  A.sbSteal = (c, p) => {
    const o = near(c, p.range || 12); if (!o) { far(c); return; }
    tendrilFx(c.handPos('R'), () => groundP(o.pos, 0.1), 0.4, { r: 0.11, arch: 0.6, curl: 0.5, grow: 0.12 }); G.SFX.play('umgrab', 0.9);
    G.W.later(0.16, () => {
      if (!alive(o) || !alive(c)) return; const r = hitOne(c, o, { dmg: p.dmg || 20, kb: 0, up: 0, stun: 0.75, ub: true }); if (!ok(r)) return;
      const t = p.t || 10; c._sbStolen = { w: G.W, t: G.W.time, el: o.el, look: o.rig.o };
      o.addBuff('sbNoShadow', t, {}); c.addBuff('sbThief', t, {}); say(o, 'SEM SOMBRA!', 'crit'); applyOn(c, o, { chiDrain: 12 });
      // a sombra é arrancada do chão, se debate e é puxada para a mão de quem roubou
      let D; try { D = mkDouble(o.rig.o); } catch (e) { D = null; } const from = groundP(o.pos); puddle(from, 1.4, 0.8);
      if (D) { D.rig.setPose(G.POSE.airborneHit || {}); ent(D.g, 0.85, (k, dt, e) => { const u = G.E.in(clamp01((e.age - 0.3) / 0.5)); D.rig.root.position.lerpVectors(from, tv.copy(c.pos).setY(c.pos.y + 0.5), u); D.rig.root.position.y += 0.35 * clamp01(e.age / 0.2) + Math.sin(u * Math.PI) * 0.8; D.rig.root.rotation.y = o.yaw + Math.sin(e.age * 22) * 0.3; D.rig.root.scale.set(1 - u * 0.75, (1 - u * 0.75) * (1 + 0.25 * Math.sin(e.age * 18)), 1 - u * 0.75); D.rig.secondary(dt, tv2.set(0, 2, 0)); if (Math.random() < 0.6) murk(D.rig.root.position.clone().setY(D.rig.root.position.y + 1), 1, { size: 0.5 }); }, c, () => { if (alive(c)) { FX.flash(chest(c), COL, 1.4, 0.15); G.SFX.play('umdark', 0.8); murk(chest(c), 10); } }); }
    }, c);
  };
  // servo feito da sombra roubada: luta com os golpes básicos do próprio dono
  class Double {
    constructor(o) {
      Object.assign(this, { life: 9, dmg: 15, spd: 7, st: 'rise', k: 0, acd: 0.3, ci: 0 }, o); this.umSummon = true;
      const D = mkDouble(this.look); this.rig = D.rig; this.mesh = D.g; this.anim = new G.Animator(this.rig, this.el); this.pos = this.at.clone().setY(0); inArena(this.pos); this.yaw = this.owner.yaw; this.vel = new T.Vector3(); this.wind = new T.Vector3();
      this.rig.root.position.copy(this.pos).setY(-2); this.rig.resetChains(); puddle(this.pos, 1.1, 1); murk(this.pos.clone().setY(0.3), 10, { up: 2 }); G.SFX.play('umrise', 0.7);
    }
    sink() { if (this.st !== 'sink') { this.st = 'sink'; this.k = 0; puddle(this.pos, 1.1, 0.8); murk(this.pos.clone().setY(0.6), 8); } }
    update(dt) {
      this.t += dt; const c = this.owner; if (c.state === 'dead' || this.t > this.life || !live()) this.sink(); let y = 0, mv = 0;
      if (this.st === 'rise') { this.k += dt / 0.4; y = -2 * (1 - G.E.out(clamp01(this.k))); if (this.k >= 1) this.st = 'fight'; }
      else if (this.st === 'sink') { this.k += dt / 0.4; y = -2.1 * G.E.in(clamp01(this.k)); if (this.k >= 1) return false; }
      else {
        const o = nearest(foesOf(c), this.pos); this.acd -= dt;
        if (o) {
          const d = flatD(o.pos, this.pos), dr = dirTo(this.pos, o.pos); this.yaw += G.angDiff(this.yaw, yawOf(dr)) * Math.min(1, dt * 12);
          if (d > 1.45 && !this.anim.playing) { mv = this.spd; this.pos.addScaledVector(dr, Math.min(d - 1.3, mv * dt)); inArena(this.pos); this.vel.copy(dr).multiplyScalar(mv); }
          else if (this.acd <= 0 && d < 2.1) {
            const ch = G.BASIC[this.el] || G.BASIC.umbra, mo = ch[this.ci++ % ch.length], last = this.ci % ch.length === 0, te = (mo.ev[0] && mo.ev[0][0]) || 0.12; this.acd = mo.dur + (last ? 0.55 : 0.08); this.anim.play(mo.clip, { fade: 0.06 });
            G.W.later(te, () => { if (this.dead || this.st !== 'fight' || !alive(o) || flatD(o.pos, this.pos) > 2.4) return; const pt = chest(o); clawFx({ yaw: this.yaw }, pt, { size: 0.9, dir: this.ci % 2 ? 1 : -1 }); hitOne(c, o, { dmg: last ? this.dmg * 1.6 : this.dmg, kb: last ? 9 : 2, up: last ? 3 : 0, stun: 0.4, dir: dirTo(this.pos, o.pos), pos: pt }); G.SFX.play('umslash', 0.5); }, c);
          }
        }
      }
      if (!mv) this.vel.multiplyScalar(Math.exp(-10 * dt)); this.rig.root.position.copy(this.pos).setY(y); this.rig.root.rotation.y = this.yaw;
      this.anim.update(dt, { speed: mv || 0, fx: 1, sx: 0, grounded: true, vy: 0, block: false, ax: 0, az: 0 }); this.wind.set(-this.vel.x * 25, 2, -this.vel.z * 25); this.rig.secondary(dt, this.wind);
      if (Math.random() < (low() ? 0.08 : 0.3)) murk(this.pos.clone().setY(G.rand(0.1, 1.5)), 1, { size: 0.4, up: 0.5, spread: 0.3 });
      return true;
    }
  }
  A.sbDouble = (c, p) => {
    const s = stolenOf(c), o = near(c, 40), src = s || (o ? { el: o.el, look: o.rig.o } : { el: EL, look: c.rig.o });
    const at = c.pos.clone().addScaledVector(c.rightV, 1.3).addScaledVector(c.fwdV, 0.8);
    G.W.add(new Double({ owner: c, at, el: src.el, look: src.look, life: s ? p.t || 10 : (p.t || 10) * 0.5, dmg: s ? p.dmg || 16 : (p.dmg || 16) * 0.75 }));
    say(c, s ? 'SERVO ROUBADO' : 'SERVO INCOMPLETO', 'crit');
  };
  // banquete: engole as próprias criaturas e a sombra roubada e cresce
  A.sbFeast = (c, p) => {
    const t = p.t || 9; let n = 1; for (const s of summonsOf(c).slice(0, 5)) { n++; tendrilFx(s.pos.clone().setY(1), () => chest(c), 0.5, { r: 0.12, arch: 1, blade: false }); s.sink(); }
    if (stolenOf(c)) { n += 2; c._sbStolen = null; } n = Math.min(6, n); const sc = 1.1 + 0.05 * n, root = c.rig.root;
    watchFx(c.pos, 2.6, 1.6); G.SFX.play('umrise', 1); G.SFX.play('umhowl', 0.7); FX.shake(0.5); murk(c.pos.clone().setY(0.3).addScaledVector(c.fwdV, -0.6), 14, { spread: 1.8, up: 2.2, size: 0.45 }); say(c, 'SOMBRAS DEVORADAS ×' + n, 'crit');
    let age = 0; c.addBuff('sbFeast', t, { n, tick: (f, dt, b) => { age += dt; root.scale.setScalar(1 + (sc - 1) * G.E.back(clamp01(age / 0.4)) * clamp01(b.t / 0.3)); if (Math.random() < (low() ? 0.05 : 0.15)) murk(f.pos.clone().setY(f.pos.y + G.rand(0.1, 0.9)), 1, { size: 0.35, up: 0.9, spread: 0.9, alpha: 0.55 }); }, end: () => root.scale.setScalar(1) });
  };

  // ======================================================================
  // LAÇOS: sombra ligada à sombra
  // ======================================================================
  // a linha corre pelo chão; quem estiver no ar quando ela chega escapa
  function shadowReach(c, o, life, spd, onCatch, w) {
    let got = false; G.SFX.play('umsink', 0.7);
    return floorLink(c, () => c.pos, () => o.pos, life, { w: w || 0.24, spd, upd: (e, ext) => {
      if (!alive(o) || !alive(c)) return false;
      if (!got && ext >= 1) { if (o.pos.y > 0.6 || o.inv > 0) { say(o, 'ESCAPOU', 'miss'); e.life = Math.min(e.life, e.age + 0.25); got = true; return; } got = true; onCatch(e); }
      if (e.broken) { e.broken = false; e.life = Math.min(e.life, e.age + 0.2); }
    } });
  }
  A.sbMirror = (c, p) => {
    const o = near(c, p.range || 15); if (!o) { far(c); return; } const t = (p.t || 3.4) * (o.boss ? 0.4 : 1);
    shadowReach(c, o, t + 1, 24, (e) => {
      const r = hitOne(c, o, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.2, ub: true, minor: true, dir: null }); if (!r) return; say(o, 'SOMBRA CAPTURADA', 'crit'); sealFx(o, 0.7); G.SFX.play('umgrab', 0.9);
      if (o.state === 'move') o.endMove(); if (o.state === 'hit' && !o.boss) { o.state = 'free'; o.stun = 0; }
      o.addBuff('sbMirror', t, { src: c, end: () => { e.broken = true; } }); e.life = e.age + t + 0.15;
    });
  };
  A.sbChoke = (c, p) => {
    const o = near(c, p.range || 14); if (!o) { far(c); return; } const tied = !!(o.buffs.sbMirror && o.buffs.sbMirror.src === c), k = tied ? 1.4 : 1, t = 2; // quem já está capturado não tem como fugir
    shadowReach(c, o, t + 1.2, tied ? 90 : 26, (e) => {
      const r = hitOne(c, o, { dmg: 6, kb: 0, up: 0, stun: 0.4, ub: true, minor: true, dir: null }); if (!r) return; say(o, 'ESTRANGULADO', 'crit'); e.life = e.age + t + 0.3; const J = ['neck', 'neck', 'chest', 'handL']; let n = 0, ac = 0.35;
      const g = new T.Group(), arms = [], p0 = new T.Vector3(), p1 = new T.Vector3(), p2 = new T.Vector3(); for (let i = 0; i < (low() ? 2 : 4); i++) { const a = V.mkArm({ n: 12, r: 0.085, eyes: false, blade: false }); g.add(a); arms.push(a); }
      ent(g, t, (kk, dt, q) => {
        if (!alive(o) || !alive(c)) return false; hold(o, 0.2); const climb = G.E.io(clamp01(q.age / 0.55)), fw = o.fwdV, rt = o.rightV;
        arms.forEach((a, i) => { const s = i % 2 ? 1 : -1; p0.copy(o.pos).addScaledVector(rt, s * 0.55).addScaledVector(fw, i < 2 ? 0.35 : -0.35).setY(0); o.rig.jointPos(J[i], p2); p2.addScaledVector(rt, s * -0.07).addScaledVector(fw, 0.06); p1.copy(p0).lerp(p2, 0.55).addScaledVector(rt, s * 0.5 + Math.sin(q.age * 8 + i) * 0.12); a.userData.setCurve(p0, p1, p2, Math.max(0.001, climb * clamp01((t - q.age) / 0.15))); });
        if ((ac -= dt) <= 0 && n < 5) { n++; ac = 0.28; const last = n === 5; hitOne(c, o, { dmg: (last ? p.fin || 26 : p.dmg || 7) * k, kb: last ? 3 : 0, up: last ? 4 : 0, stun: 0.5, heavy: last, ub: true, minor: !last, dir: null }); if (last) { FX.shake(0.5); FX.flash(chest(o), COL, 1.6, 0.15); } G.SFX.play(last ? 'heavy' : 'umgrab', last ? 0.8 : 0.3); }
      }, c);
    }, 0.3);
  };
  A.sbNeedles = (c, p) => {
    const tg = tgtList(c, { all: true }, p.range || 14); if (!tg.length) { far(c); return; } const n = p.n || 9; watchFx(c.pos, 1.6, n * 0.06 + 0.8);
    for (const o of tg) for (let i = 0; i < n; i++) G.W.later(i * 0.055, () => {
      if (!alive(o) || !alive(c)) return; const last = i === n - 1, a = Math.random() * 6.283, fr = groundP(c.pos).add(new T.Vector3(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9)), off = new T.Vector3(G.rand(-0.3, 0.3), G.rand(-0.6, 0.5), G.rand(-0.3, 0.3));
      tendrilFx(fr, () => chest(o).add(off), last ? 0.5 : 0.75 + (n - i) * 0.05, { r: 0.05, arch: G.rand(0.6, 3), curl: G.rand(0.6, 2.4), grow: 0.11, eyes: false });
      G.W.later(0.1, () => { if (!alive(o)) return; const r = hitOne(c, o, { dmg: last ? p.fin || 18 : p.dmg || 5, kb: 0.2, up: 0, stun: 0.3, minor: i % 2 === 1, dir: null, pos: chest(o).add(off) }); if (last && ok(r)) { applyOn(c, o, { root: p.root || 1.4 }); say(o, 'COSTURADO!', 'crit'); } G.SFX.play('umspike', last ? 0.6 : 0.25); }, c);
    }, c);
  };
  // rede: ligados compartilham o dano; e cada um fica amarrado ao ponto onde foi pego
  A.sbNet = (c, p) => {
    const tg = tgtList(c, { all: true }, p.range || 16); if (!tg.length) { far(c); return; } const t = p.t || 6, rad = p.rad || 4;
    for (const o of tg) shadowReach(c, o, 1.2, 30, (e) => {
      const r = hitOne(c, o, { dmg: p.dmg || 14, kb: 0, up: 0, stun: 0.3, minor: true, dir: null }); if (!r) return; const at = groundP(o.pos); e.life = e.age + 0.25; say(o, 'ENCADEADO', 'crit'); sealFx(o, 0.8); o.addBuff('sbLink', t, { src: c });
      const nail = V.mkSpike(0.9), g = new T.Group(); g.add(nail); g.position.copy(at); let cd = 0; FX.ring(at.clone().setY(0.05), 0.3, rad, 0.5, { color: COL }); puddle(at, 0.9, t);
      ent(g, t, (k, dt, q) => {
        if (!alive(o) || !o.buffs.sbLink) return false; nail.scale.y = Math.max(0.01, G.E.back(inOut(q.age, t, 0.2, 0.2))); cd -= dt; const d = flatD(o.pos, at);
        if (d > rad && cd <= 0 && !o.boss) { cd = 0.9; const dr = dirTo(o.pos, at); if (o.state === 'move') o.endMove(); hitOne(c, o, { dmg: p.yank || 12, kb: 0, up: 0, stun: 0.45, ub: true, dir: dr }); o.state = 'hit'; o.stun = Math.max(o.stun || 0, 0.4); o.dash = null; o.vel.x = dr.x * 15; o.vel.z = dr.z * 15; say(o, 'PUXADO DE VOLTA', 'crit'); G.SFX.play('umgrab', 0.8); }
      }, c);
      floorLink(c, () => at, () => o.pos, t, { w: 0.13, spd: 99, upd: () => alive(o) && !!o.buffs.sbLink });
      const others = tg.filter((x) => x !== o); if (others.length) { const x = others[(tg.indexOf(o)) % others.length]; floorLink(c, () => o.pos, () => x.pos, t, { w: 0.09, spd: 40, upd: () => alive(o) && alive(x) && !!o.buffs.sbLink }); }
    });
  };

  // ======================================================================
  // RUÍNA: o toque que desfaz tudo
  // ======================================================================
  A.sbRuin = (c, p) => {
    const t = p.t || 6; c.addBuff('sbRuin', t, { p }); G.umbraSay('Ruína.', 0.8); G.SFX.play('umvoid', 0.8); murk(c.handPos('R'), 5, { spread: 0.4, size: 0.2 }); say(c, 'O PRÓXIMO TOQUE DESTRÓI', 'crit');
    wield(c, V.mkRuin(), t, { stop: () => !c.buffs.sbRuin, upd: (k, dt, e, g) => {
      if (Math.random() < (low() ? 0.2 : 0.7)) FX.dustS.emit(g.position.clone().add(new T.Vector3(G.rand(-0.12, 0.12), G.rand(-0.12, 0.12), G.rand(-0.12, 0.12))), new T.Vector3(G.rand(-0.3, 0.3), G.rand(0.4, 1.2), G.rand(-0.3, 0.3)), G.rand(0.3, 0.7), 0.16, 0.05, 0x050208, 0.95, -0.5, 1);
      if (c.state === 'move' && c.move && c.move.basic) wreck(c, c.front(0.9, 0), 0.9); // muros viram pó
    } });
  };
  const SHIELDS = ['armor', 'shieldHp', 'ironSkin', 'webArmor', 'smokeform', 'reflect', 'umNull', 'umAura', 'umDevour', 'sandLogia', 'symbiote', 'ironSpider', 'sbFeast', 'starGuard', 'starCounter'];
  function ruinBurst(c, f, p) {
    for (const k of SHIELDS) { const b = f.buffs[k]; if (!b) continue; delete f.buffs[k]; if (b.end) { try { b.end(f, b); } catch (e) {} } }
    const at = chest(f); FX.hitstop(0.14); FX.shake(0.9); FX.screen('rgba(0,0,0,.95)', 0.35); G.SFX.play('umimplode', 1); G.SFX.play('crack', 1); FX.flash(at, 0x9affb0, 1.6, 0.14); murk(at, 24, { spread: 1.4, up: 1.5 }); FX.ring(groundP(f.pos, 0.1), 0.3, 4, 0.45, { color: COL });
    rotDecal(c, f.pos, 2.6, 3); say(f, 'RUÍNA!', 'crit');
    const r = hitOne(c, f, { dmg: p.dmg || 66, kb: 12, up: 5, stun: 0.9, heavy: true, ub: true, _ruin: true }); if (r) U.rot(c, f, { t: 4, dps: p.dps || 11 });
  }
  function rotDecal(c, at, R, life) { const m = V.mkRot(R), g = new T.Group(); g.add(m); g.position.copy(groundP(at)); g.rotation.y = Math.random() * 6.283; m.userData.set(0); FX.temp(g, life, (e, k) => { const el = k * e.max; m.userData.set(G.E.out(clamp01(el / 0.45)) * clamp01((e.max - el) / 0.6)); }); return g; }
  A.sbRuinField = (c, p) => {
    const R = p.R || 6.5, at = groundP(c.front(0.6, 0)); rotDecal(c, at, R, 3.4); G.SFX.play('crack', 1); G.SFX.play('rumble', 1); G.SFX.play('umdark', 0.8); FX.shake(0.7); const set = new Set();
    ent(null, 0.6, (k) => {
      const r = R * G.E.out(k); if (Math.random() < 0.9) { const a = Math.random() * 6.283, q = new T.Vector3(at.x + Math.sin(a) * r, 0.15, at.z + Math.cos(a) * r); murk(q, 2, { size: 0.6, up: 2.2 }); FX.debris(q, 1, { speed: 4, size: 0.6 }); } wreck(c, at, r);
      for (const f of foesOf(c)) if (!set.has(f) && flatD(f.pos, at) < r + 0.3 && f.pos.y < 1.2) { set.add(f); const h = hitOne(c, f, { dmg: p.dmg || 46, kb: 3, up: 8, stun: 0.7, heavy: true, dir: dirTo(at, f.pos) }); if (ok(h)) U.rot(c, f, { t: 3, dps: p.dps || 8 }); }
    }, c);
  };

  // ======================================================================
  // GANCHOS: dano (guardião, pecados, sombra roubada, rede, ruína) e lutador (marionete, afundar, sem sombra)
  // ======================================================================
  {
    const h0 = G.hit;
    G.hit = (tgt, o) => {
      if (!tgt || !o || !tgt.buffs) return h0(tgt, o);
      const src = o.src && o.src.buffs ? o.src : null, tb = tgt.buffs, sb = src && src.buffs; let k = 1, kb = 1;
      if (sb && src !== tgt) { if (sb.sbThief) k *= 1.18; if (sb.sbNoShadow) k *= 0.84; if (sb.sbGarden) k *= 1.2; if (sb.sbFeast) k *= 1.08 + 0.06 * sb.sbFeast.n; }
      if (tb.sbFeast) k *= 1 - (0.08 + 0.04 * tb.sbFeast.n); if (tb.sbSealed) k *= 0.45;
      const gd = tgt._sbGuard;
      if (gd && !gd.dead && src && src !== tgt && !o.minor && !(gd.gcd > 0) && alive(src) && tgt.state !== 'dead' && !(tgt.inv > 0) && flatD(src.pos, tgt.pos) < 4.4) { k *= 0.4; kb = 0.25; gd.guard(src); }
      if (k !== 1 || kb !== 1) o = Object.assign({}, o, { dmg: (o.dmg || 0) * k }, kb !== 1 ? { kb: (o.kb || 0) * kb, up: 0, heavy: false, stun: 0.12 } : null);
      const hp = tgt.hp, r = h0(tgt, o), dealt = Math.max(0, hp - tgt.hp);
      if (dealt > 0 && src && src !== tgt) {
        if (tgt.el === EL) { const L = tgt._sbHurt || (tgt._sbHurt = []); L.push({ src, d: dealt, t: G.W.time }); if (L.length > 80) L.splice(0, 30); }
        if (tb.sbLink && !o._link && dealt > 3) { const w = tb.sbLink.src; for (const f of foesOf(w)) if (f !== tgt && f.buffs.sbLink && f.buffs.sbLink.src === w) G.hit(f, { src: w, dmg: dealt * 0.4, kb: 0, up: 0, stun: 0.1, minor: true, el: EL, dir: null, _link: true, phase: true }); }
        if (sb.sbRuin && !o._ruin && ok(r) && src.state === 'move' && src.move && src.move.basic && flatD(src.pos, tgt.pos) < 3 && r !== 'ko') { const p = sb.sbRuin.p; delete sb.sbRuin; ruinBurst(src, tgt, p); }
      }
      return r;
    };
  }
  {
    const u0 = G.Fighter.prototype.update, v0 = new T.Vector3();
    G.Fighter.prototype.update = function (dt) {
      const b = this.buffs && this.buffs.sbMirror; let cp = null;
      if (b && this.state !== 'dead') {
        const s = b.src, inp = this.inp;
        if (!alive(s) || s.state === 'hit' || s.state === 'down' || flatD(s.pos, this.pos) > 19) b.t = 0; // acertar quem captura quebra o elo
        else {
          cp = s; inp.jump = inp.dodge = inp.block = inp.atk = false; inp.cast = -1; inp.perfect = false; this.bufCast = null; if (this.state === 'block') this.state = 'free';
          // repete o passo de quem capturou, no próprio referencial
          const fw = s.fwdV, rt = s.rightV, mx = s.vel.x / 6.5, mz = s.vel.z / 6.5, a = mx * fw.x + mz * fw.z, q = mx * rt.x + mz * rt.z, f2 = this.fwdV, r2 = this.rightV;
          inp.mx = f2.x * a + r2.x * q; inp.mz = f2.z * a + r2.z * q;
        }
      }
      const r = u0.call(this, dt);
      if (cp && this.buffs.sbMirror && this.state === 'free' && cp.anim.cur && this.rig) { this.rig.setPose(cp.anim.cur); this.rig.groundLock(1); }
      if (this._sbSink > 0.02 && this.rig && this.state !== 'dead') this.rig.root.position.y -= this._sbSink * 0.42;
      if (this.buffs && this.buffs.sbNoShadow) { this.shadow.visible = false; if (!this._sbNS) { this._sbNS = []; this.rig.root.traverse((m) => { if (m.isMesh && m.castShadow) { m.castShadow = false; this._sbNS.push(m); } }); } }
      else if (this._sbNS) { for (const m of this._sbNS) m.castShadow = true; this._sbNS = null; }
      // guardião e asas fazem o corpo de quem dobra "respirar" sombra
      if (this.el === EL && !low() && this.state !== 'dead' && this.rig.root.visible && live() && Math.random() < dt * 3) { this.rig.jointPos(Math.random() < 0.5 ? 'handL' : 'handR', v0); murk(v0, 1, { size: 0.16, up: 0.5, spread: 0.06, alpha: 0.5 }); }
      return r;
    };
  }

  // ======================================================================
  // GOLPES
  // ======================================================================
  const seal = (t0, t1, end) => [[0, S], [t0 * 0.4, 'uSeal1', 'out'], [t0 * 0.75, 'uSeal3', 'io'], [t0, 'uSummon', 'snap'], [t1, 'uSummon'], [end, S, 'sine']];
  const NEW = [
    // CORTES E RUÍNA
    { id: 'u51', sub: 'corte', n: 'Corte entre Mundos', type: 'atk', cost: 20, cd: 6, r: [2, 40], d: 'Saca uma lâmina de trevas e fende o próprio espaço: o corte cruza a arena inteira num piscar de olhos, atravessa muros e não pode ser bloqueado.',
      a: [[0, S], [0.16, 'uIaiLoad', 'io'], [0.38, 'uIaiLoad'], [0.46, 'uIaiCut', 'expo'], [0.66, 'uIaiEnd', 'out'], [0.82, 'uIaiEnd'], [1.1, S, 'sine']], ev: [[0.1, 'sbDraw', { t: 0.95 }], [0.43, 'sbCut', { dmg: 58, w: 3.4, spd: 82, len: 42 }]] },
    { id: 'u52', sub: 'corte', n: 'Corte do Equinócio', type: 'sup', sup: true, cost: 72, cd: 25, r: [0, 40], sa: true, d: 'SUPREMA: luz e trevas dividem o mundo ao meio. Um corte de 9 metros de largura atravessa tudo; um instante de silêncio, e a ferida se abre de uma vez (130).',
      a: [[0, S], [0.3, 'uIaiLoad', 'io'], [0.62, 'uGreatUp', 'back'], [0.98, 'uGreatUp'], [1.08, 'uGreatCut', 'expo'], [1.75, 'uGreatCut'], [2.15, S, 'sine']], ev: [[0.25, 'sbDraw', { t: 1.75 }], [1.04, 'sbEquinox', { dmg: 130, w: 9 }]] },
    { id: 'u73', sub: 'corte', n: 'Toque da Ruína', type: 'atk', cost: 18, cd: 9, r: [0, 4], d: 'Junta a ruína na mão por 6s: o próximo soco ou garra que encostar destrói escudos e armaduras, desfaz muros, causa 66 de dano e apodrece o alvo.',
      a: [[0, S], [0.14, 'uRuin', 'out'], [0.42, 'uRuin'], [0.6, S, 'sine']], ev: [[0.16, 'sbRuin', { t: 6, dmg: 66, dps: 11 }]] },
    { id: 'u74', sub: 'corte', n: 'Campo em Ruínas', type: 'atk', cost: 17, cd: 8, r: [0, 6], d: 'Encosta a mão no chão e tudo em volta apodrece: rachaduras negras se espalham, muros viram pó e os inimigos são arremessados e corroídos.',
      a: [[0, S], [0.14, 'uRuin', 'out'], [0.26, 'uSky', 'io'], [0.38, 'uPalm', 'expo'], [0.8, 'uPalm'], [1.1, S, 'sine']], ev: [[0.37, 'sbRuinField', { R: 6.5, dmg: 46, dps: 8 }]] },
    // OLHOS
    { id: 'u53', sub: 'vigia', n: 'Aquilo que Observa', type: 'atk', cost: 18, cd: 7, r: [0, 15], d: 'Uma sombra viva cheia de olhos corre pelo chão até ficar embaixo do inimigo, abre os sorrisos e o perfura de todos os lados.',
      a: [[0, S], [0.14, 'uRiseLoad', 'out'], [0.26, 'uPalm', 'snap'], [0.6, 'uPalm'], [0.8, 'uGraspHold', 'io'], [1.1, S, 'sine']], ev: [[0.24, 'sbWatch', { n: 6, dmg: 8, fin: 28 }]] },
    { id: 'u54', sub: 'vigia', n: 'Ceifa dos Mil Olhos', type: 'atk', cost: 16, cd: 6.5, r: [0, 7.5], d: 'Braços de sombra com olhos e pontas de foice saem dos seus pés e giram, cortando tudo a até 7,5m.',
      a: [[0, S], [0.14, 'uDomain', 'io'], [0.26, 'uDomainOpen', 'snap'], [0.95, 'uDomainOpen'], [1.2, S, 'sine']], ev: [[0.2, 'sbReap', { R: 7.5, dmg: 14, fin: 22 }]] },
    { id: 'u55', sub: 'vigia', n: 'Muralha Vigilante', type: 'def', cost: 14, cd: 11, r: [0, 40], guard: true, d: 'Ergue uma parede viva coberta de olhos por 7s: ela segura os golpes do inimigo e perfura sozinha quem chegar a menos de 5m.',
      a: [[0, S], [0.12, 'uRiseLoad', 'out'], [0.26, 'uRise', 'back'], [0.5, 'uRiseHold', 'sine'], [0.75, S, 'sine']], ev: [[0.2, 'sbWall', { t: 7, hp: 260, dmg: 12 }]] },
    { id: 'u56', sub: 'vigia', n: 'Sorriso Faminto', type: 'ctl', cost: 14, cd: 8, r: [0, 18], d: 'Um sorriso de dentes brancos persegue o inimigo pelo chão por 4s. Quando alcança, sobe, mastiga três vezes e devolve a vida roubada para você.',
      a: [[0, S], [0.12, 'uGraspLoad', 'out'], [0.22, 'uPalm', 'snap'], [0.45, 'uPalm'], [0.7, S, 'sine']], ev: [[0.2, 'sbSmile', { t: 4, dmg: 12, fin: 24 }]] },
    // DOMÍNIOS
    { id: 'u57', sub: 'dominio', n: 'Monumento da Penitência', type: 'sup', sup: true, cost: 70, cd: 26, r: [0, 17], sa: true, d: 'SUPREMA: um monumento de sombra acorrenta e sela todos os inimigos. Quando o olho se abre, eles sofrem 64 de dano mais uma parte de todo o dano que causaram em você nos últimos 15s.',
      a: [[0, S], [0.25, 'uPray', 'io'], [0.75, 'uPray'], [1.0, 'uRise', 'back'], [2.6, 'uRiseHold', 'sine'], [2.85, 'uJudge', 'snap'], [3.2, 'uJudge'], [3.5, S, 'sine']], ev: [[0.4, 'sbMonument', { t: 2.6, dmg: 64, max: 90 }]] },
    { id: 'u58', sub: 'dominio', n: 'Jardim Inacabado', type: 'sup', sup: true, cost: 75, cd: 30, r: [0, 40], sa: true, d: 'SUPREMA (11s): uma expansão de domínio que nunca se fecha cobre quase a arena toda com sombra líquida. Quem fica parado afunda (pule ou esquive para soltar os pés), criaturas brotam do chão para atacar e você bate 20% mais forte.',
      a: [[0, S], [0.25, 'uDomain', 'io'], [0.9, 'uDomain'], [1.05, 'uDomainOpen', 'snap'], [1.5, 'uDomainOpen'], [1.8, S, 'sine']], ev: [[0.95, 'sbGarden', { t: 11 }]] },
    // ASTROS
    { id: 'u59', sub: 'astro', n: 'Supernova Invertida', type: 'sup', sup: true, cost: 72, cd: 26, r: [0, 22], sa: true, d: 'SUPREMA: uma estrela negra morre no céu. Enquanto encolhe, come os projéteis e as suas próprias criaturas, e cada coisa engolida aumenta a explosão. A névoa que sobra cura você e corrói os inimigos.',
      a: [[0, S], [0.25, 'uVoidLoad', 'io'], [0.5, 'uSky', 'back'], [1.75, 'uSky'], [1.9, 'uSkyDrop', 'expo'], [2.4, 'uSkyDrop'], [2.75, S, 'sine']], ev: [[0.4, 'sbNova', { dmg: 78, R: 6.5 }]] },
    { id: 'u60', sub: 'astro', n: 'Roda do Zodíaco Sombrio', type: 'atk', cost: 18, cd: 6.5, r: [0, 18], d: 'A roda gira para um novo signo a cada uso: Escorpião (ferrão venenoso), Arqueiro (flechas de estrela), Leão (bote que arremessa) e Serpente (prende e suga chi).',
      a: [[0, S], [0.18, 'uSeal1', 'out'], [0.34, 'uSky', 'back'], [0.85, 'uSky'], [1.0, 'uJudge', 'snap'], [1.3, 'uJudge'], [1.55, S, 'sine']], ev: [[0.28, 'sbZodiac', { dmg: 40 }]] },
    { id: 'u61', sub: 'astro', n: 'Constelação Cortante', type: 'atk', cost: 16, cd: 6, r: [0, 18], d: 'Sete estrelas se prendem em volta do inimigo. As linhas que ligam uma à outra são lâminas, e no fim a constelação inteira se fecha sobre ele.',
      a: [[0, S], [0.16, 'uGraspLoad', 'out'], [0.3, 'uGrasp', 'snap'], [0.95, 'uGrasp'], [1.15, 'uChokeEnd', 'snap'], [1.35, 'uChokeEnd'], [1.6, S, 'sine']], ev: [[0.26, 'sbConst', { dmg: 7, fin: 30 }]] },
    { id: 'u62', sub: 'astro', n: 'Órbita de Luas Negras', type: 'def', cost: 13, cd: 11, r: [0, 40], d: 'Três luas negras giram em volta de você por 7s: ferem quem encosta e engolem dois projéteis cada. No fim, as que sobrarem são lançadas no inimigo.',
      a: [[0, S], [0.15, 'uVoidLoad', 'io'], [0.32, 'uVoid', 'back'], [0.5, 'uVoidLoad', 'io'], [0.75, S, 'sine']], ev: [[0.28, 'sbMoons', { t: 7, dmg: 10, fin: 16 }]] },
    { id: 'u63', sub: 'astro', n: 'Fusão Binária', type: 'atk', cost: 20, cd: 8.5, r: [0, 17], d: 'Dois buracos negros giram um em volta do outro cada vez mais rápido, com o inimigo no meio. Quando se fundem, soltam três ondas de gravidade (dá para pular por cima).',
      a: [[0, S], [0.18, 'uVoidLoad', 'io'], [0.4, 'uVoid', 'io'], [0.9, 'uVoid'], [1.1, 'uChokeEnd', 'snap'], [1.5, S, 'sine']], ev: [[0.3, 'sbBinary', { t: 1.9, dmg: 34, wave: 12 }]] },
    // FERAS
    { id: 'u64', sub: 'fera', n: 'Guardião da Penumbra', type: 'def', cost: 18, cd: 15, r: [0, 40], d: 'CONTRA-ATAQUE AUTOMÁTICO (10s): uma fera de sombra sai das suas costas e luta sozinha. Ataca quem chega perto, rebate projéteis e apara golpes próximos, devolvendo na hora. No escuro dos seus domínios ela cresce.',
      a: [[0, S], [0.15, 'uRiseLoad', 'out'], [0.34, 'uEat', 'back'], [0.65, 'uEat'], [0.9, S, 'sine']], ev: [[0.28, 'sbGuardian', { t: 10, dmg: 13, ctr: 24 }]] },
    { id: 'u65', sub: 'fera', n: 'Voo da Penumbra', type: 'mob', cost: 9, cd: 5, r: [4, 14], d: 'O guardião agarra você pelas costas e voa rente ao chão até o inimigo, atropelando quem estiver no caminho.',
      a: [[0, S], [0.1, 'aCrouch', 'out'], [0.18, 'uFly', 'snap'], [0.58, 'uFly'], [0.78, 'dashLand', 'out'], [0.95, S, 'sine']], noLock: true, ev: [[0.14, 'sbFlight', { d: 11, dmg: 26 }]] },
    // FURTO
    { id: 'u66', sub: 'furto', n: 'Ladrão de Sombras', type: 'ctl', cost: 16, cd: 12, r: [0, 12], d: 'Arranca a sombra do inimigo do chão. Por 10s ele bate 16% mais fraco e você 18% mais forte, e a sombra roubada fica guardada para usar.',
      a: [[0, S], [0.14, 'uGraspLoad', 'out'], [0.26, 'uGrasp', 'snap'], [0.5, 'uGraspHold', 'io'], [0.66, 'uPull', 'snap'], [0.95, 'uPull'], [1.2, S, 'sine']], ev: [[0.24, 'sbSteal', { t: 10, dmg: 20 }]] },
    { id: 'u67', sub: 'furto', n: 'Servo da Sombra Roubada', type: 'atk', cost: 15, cd: 11, r: [0, 25], d: 'A sombra que você roubou se levanta com o corpo do antigo dono e luta por você por 10s, usando os golpes básicos dele. Sem sombra roubada, dura só metade.',
      a: [[0, S], [0.16, 'uRiseLoad', 'out'], [0.34, 'uRise', 'back'], [0.6, 'uRiseHold', 'sine'], [0.85, S, 'sine']], ev: [[0.28, 'sbDouble', { t: 10, dmg: 16 }]] },
    { id: 'u68', sub: 'furto', n: 'Banquete de Sombras', type: 'def', cost: 17, cd: 15, r: [0, 40], d: 'Engole a sombra roubada e as suas próprias criaturas para crescer por 9s: quanto mais sombras, mais dano e mais resistência.',
      a: [[0, S], [0.16, 'uChoke', 'out'], [0.4, 'uChokeEnd', 'io'], [0.58, 'uEat', 'back'], [0.95, 'uEat'], [1.2, S, 'sine']], ev: [[0.36, 'sbFeast', { t: 9 }]] },
    // LAÇOS
    { id: 'u69', sub: 'laco', n: 'Elo da Sombra', type: 'ctl', cost: 18, cd: 12, r: [2, 15], d: 'Sua sombra corre pelo chão e se une à do inimigo: por 3,4s ele não controla o corpo e repete cada passo e gesto seu. Pular na hora escapa, e acertar você quebra o elo.',
      a: [[0, S], [0.12, 'uSeal1', 'out'], [0.24, 'uSummon', 'snap'], [0.55, 'uSummon'], [0.75, S, 'sine']], ev: [[0.2, 'sbMirror', { t: 3.4 }]] },
    { id: 'u70', sub: 'laco', n: 'Garrote da Sombra', type: 'atk', cost: 17, cd: 8, r: [0, 14], d: 'A sombra alcança o inimigo, sobe pelo corpo dele em forma de mãos e aperta o pescoço. Se ele já estiver preso no Elo da Sombra, não há como fugir e o dano sobe 40%.',
      a: [[0, S], [0.14, 'uSummon', 'out'], [0.3, 'uChoke', 'snap'], [1.5, 'uChoke'], [1.7, 'uChokeEnd', 'snap'], [1.95, 'uChokeEnd'], [2.2, S, 'sine']], ev: [[0.2, 'sbChoke', { dmg: 7, fin: 26 }]] },
    { id: 'u71', sub: 'laco', n: 'Agulhas da Penumbra', type: 'atk', cost: 14, cd: 6, r: [0, 14], d: 'Nove agulhas finas de sombra saem dos seus pés, fazem curvas no ar e perfuram todos os inimigos, costurando-os no lugar.',
      a: [[0, S], [0.14, 'uSeal1', 'out'], [0.26, 'uSeal3', 'snap'], [0.75, 'uSeal3'], [1.0, S, 'sine']], ev: [[0.2, 'sbNeedles', { n: 9, dmg: 5, fin: 18, root: 1.4 }]] },
    { id: 'u72', sub: 'laco', n: 'Rede de Sombras', type: 'ctl', cost: 15, cd: 11, r: [0, 16], d: 'Prega a sombra de cada inimigo no chão por 6s: quem se afasta 4m é puxado de volta. Inimigos ligados dividem a dor: 40% do dano de um passa para os outros.',
      a: [[0, S], [0.14, 'uDomain', 'out'], [0.28, 'uPalm', 'snap'], [0.6, 'uPalm'], [0.9, S, 'sine']], ev: [[0.26, 'sbNet', { t: 6, dmg: 14, yank: 12 }]] },
  ];
  const L = G.MOVELIST.umbra;
  for (const m of NEW) if (!L.find((q) => q.id === m.id)) L.push(m);
  L.sort((a, b) => a.id.localeCompare(b.id));
  // sub-estilos dos golpes antigos
  const SUB = { corte: ['u01', 'u02', 'u18', 'u19', 'u22', 'u24'], vigia: ['u15', 'u28', 'u32'], fera: ['u04', 'u07', 'u08', 'u09', 'u10', 'u43', 'u49'], legiao: ['u11', 'u12', 'u23', 'u35', 'u40', 'u45'], astro: ['u03', 'u13', 'u14', 'u31', 'u36', 'u46', 'u47'], laco: ['u20', 'u25', 'u26', 'u29', 'u30'], furto: ['u27', 'u44'], dominio: ['u48', 'u50'] };
  for (const k in SUB) for (const id of SUB[k]) { const m = L.find((q) => q.id === id); if (m && !m.sub) m.sub = k; }
  G.UMBRA_SUBS = { corte: 'Cortes e Ruína', vigia: 'Olhos', fera: 'Feras', legiao: 'Legião', astro: 'Astros', laco: 'Laços', furto: 'Furto', dominio: 'Domínios' };
  G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { corte: '⚔', vigia: '👁', fera: '🐺', legiao: '🛡', astro: '✦', laco: '⛓', furto: '🎭', dominio: '🌑' });
})();
