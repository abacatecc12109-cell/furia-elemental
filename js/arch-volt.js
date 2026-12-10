// Arquétipos da ELETRICIDADE (key 'volt'): raios diretos, em cadeia e do céu, paralisia curta, carga acumulada,
// passo-relâmpago com invencibilidade, torres tesla, minas, campo magnético, reflexo automático, redirecionar raio,
// forma de raio, ponteiros que guiam a descarga, sobrecarga (atordoa o usuário) e o dragão de raios.
// Áreas acertam TODOS os inimigos na campanha (foes = G.umbraFoes). Todo dano passa por G.hit. Poucas partículas em G.Q.low.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'volt';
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
  const YEL = 0xfff27a, CYAN = 0x7ad8ff, WHITE = 0xf4fbff;
  const SEG = keep(new T.CylinderGeometry(1, 1, 1, 4, 1, true)); SEG.rotateX(Math.PI / 2); SEG.translate(0, 0, 0.5);
  const SPH = keep(new T.SphereGeometry(1, 10, 7));
  const CYL = keep(new T.CylinderGeometry(1, 1, 1, 12, 1, true)); CYL.translate(0, 0.5, 0);
  const TOWER = keep(new T.CylinderGeometry(0.12, 0.35, 2.4, 6)); TOWER.translate(0, 1.2, 0);
  const DISC = keep(new T.CylinderGeometry(0.55, 0.55, 0.06, 16));
  const addM = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const M = { core: addM(WHITE, 0.95), glow: addM(CYAN, 0.32), yel: addM(YEL, 0.9), orb: addM(0xbfe8ff, 0.75), metal: new T.MeshStandardMaterial({ color: 0x8a96a8, metalness: 0.8, roughness: 0.35 }) };
  for (const k in M) M[k].userData.keep = true;

  // ---------- poses ----------
  const PO = G.POSE;
  PO.vStance = { hips: [0, 0.25, 0], spine: [0.12], chest: [0.05, -0.15, 0], head: [-0.1, -0.15, 0], legL: [-0.45, 0, 0.18], shinL: [0.7], footL: [0.3], legR: [0.25, 0, -0.18], shinR: [0.6], footR: [0.35],
    armL: [-1.1, 0, 0.3], foreL: [-1.3], handL: [-0.2], armR: [-0.5, 0, -0.45], foreR: [-1.6], handR: [0.4] };
  PO.vSky = { hips: [0, 0.05, 0], spine: [-0.12], chest: [-0.18, 0, 0], head: [-0.5, 0, 0], legL: [-0.1, 0, 0.12], legR: [0.1, 0, -0.12], armL: [-0.6, 0, 0.5], foreL: [-0.6], armR: [-2.9, 0, -0.15], foreR: [-0.05], handR: [0.2] };

  // ---------- raio em zigue-zague (malhas compartilhadas) ----------
  function boltFx(a, b, o = {}) {
    const g = new T.Group();
    const d = tv.copy(b).sub(a); const len = d.length(); if (len < 0.05) return;
    const n = Math.max(3, Math.min(low() ? 5 : 9, Math.ceil(len / 1.2))), w = o.w || 0.05;
    const s1 = new T.Vector3(-d.z, 0, d.x).normalize(); if (s1.lengthSq() < 0.1) s1.set(1, 0, 0);
    const s2 = new T.Vector3().crossVectors(d, s1).normalize();
    let prev = a.clone();
    const seg = (p, q, ww, m) => { const mm = new T.Mesh(SEG, m); mm.position.copy(p); mm.lookAt(q); mm.scale.set(ww, ww, Math.max(0.01, p.distanceTo(q))); g.add(mm); };
    for (let i = 1; i <= n; i++) {
      const q = a.clone().lerp(b, i / n);
      if (i < n) q.addScaledVector(s1, G.rand(-1, 1) * Math.min(1.2, len * 0.08)).addScaledVector(s2, G.rand(-1, 1) * Math.min(0.9, len * 0.06));
      seg(prev, q, w, o.yel ? M.yel : M.core);
      if (!low()) seg(prev, q, w * 4, M.glow);
      prev = q;
    }
    FX.temp(g, o.life || 0.22, () => { g.visible = Math.random() < 0.8; });
  }
  G.voltBoltFx = boltFx;
  const sparks = (p, n = 6, o = {}) => { FX.glow(p, low() ? Math.ceil(n / 2) : n, Object.assign({ color: Math.random() < 0.5 ? YEL : CYAN, speed: 4, size: 0.14 }, o)); };
  const zapSfx = (v = 0.6) => G.SFX.play('zap', v);

  // ---------- carga acumulada ----------
  const chargeOf = (c) => (c.buffs.vCharge ? c.buffs.vCharge.n : 0);
  function addCharge(c, k = 1) {
    if (!c || c.el !== EL || c.state === 'dead') return;
    const b = c.buffs.vCharge || (c.buffs.vCharge = { t: 9999, n: 0, fx: 0, tick: (f, dt, bb) => { bb.t = 9999; if (bb.n > 0 && (bb.fx -= dt) <= 0) { bb.fx = (low() ? 0.5 : 0.22) / bb.n; sparks(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { speed: 1.5 }); } } });
    const before = b.n; b.n = Math.min(5, b.n + k);
    if (b.n === 5 && before < 5) FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'CARGA MÁXIMA', 'crit');
  }
  G.voltCharge = addCharge; G.voltChargeOf = chargeOf;
  function prep(c, p) { // golpe que gasta a carga: +15% de dano e +0,1s de paralisia por carga
    if (!p.spend) return p;
    const n = chargeOf(c); if (!n) return p;
    c.buffs.vCharge.n = 0;
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'DESCARGA x' + n, 'crit'); FX.flash(c.pos.clone().setY(1.2), YEL, 2 + n * 0.4, 0.2);
    return Object.assign({}, p, { dmg: (p.dmg || 20) * (1 + 0.15 * n), para: (p.para || 0) + 0.1 * n, _n: n });
  }
  const def = (name, fn) => { A[name] = (c, p, m) => fn(c, prep(c, p || {}), m); };

  // ---------- paralisia curta (com resistência: a 2ª seguida dura menos) ----------
  function paralyze(f, t) {
    if (!alive(f) || t <= 0) return;
    if (f.boss) { f.slowT = Math.max(f.slowT, t * 1.5); return; }
    if (f.vParaUntil && G.W.time < f.vParaUntil) t *= 0.4;
    f.vParaUntil = G.W.time + t + 1.2;
    if (f.state === 'down') return;
    f.endMove && f.endMove(true);
    f.state = 'hit'; f.stun = Math.max(f.stun || 0, t); f.rootT = Math.max(f.rootT, t); f.vel.x = 0; f.vel.z = 0;
    f.addBuff('vShock', t, { fx: 0, tick: (g, dt, b) => { if ((b.fx -= dt) <= 0) { b.fx = low() ? 0.2 : 0.08; const h = g.pos.clone().setY(g.pos.y + G.rand(0.2, 1.8)); boltFx(h, h.clone().add(new T.Vector3(G.rand(-0.6, 0.6), G.rand(-0.4, 0.4), G.rand(-0.6, 0.6))), { w: 0.025, life: 0.1, yel: true }); } } });
    FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'PARALISADO', 'miss');
  }
  G.voltParalyze = paralyze;

  // acerta um inimigo com os extras da eletricidade
  function strike(c, f, p, from) {
    let q = p;
    if (f.buffs.vMark) q = Object.assign({}, p, { dmg: (p.dmg || 20) * 1.2 });
    const r = G.forcaStrike(c, f, Object.assign({ stun: 0.4, kb: 3 }, q, { leech: 0 }), from);
    if (landed(r)) {
      if (p.para) paralyze(f, p.para);
      if (p.chiDrain) { const d = Math.min(f.chi, p.chiDrain); f.chi -= d; c.chi = Math.min(c.maxChi, c.chi + d); }
      if (p.mark) mark(f, p.mark);
      sparks(f.pos.clone().setY(f.pos.y + 1.1), 4);
    }
    return r;
  }
  G.voltStrike = strike;
  function mark(f, t) { if (!alive(f)) return; f.addBuff('vMark', t, { fx: 0, tick: (g, dt, b) => { if ((b.fx -= dt) <= 0) { b.fx = low() ? 0.5 : 0.25; FX.glow(g.pos.clone().setY(g.pos.y + 2.2), 1, { color: YEL, size: 0.25, speed: 0.4 }); } } }); }
  const nearest = (c, from, list, max = 99) => { let b = null, bd = max; for (const f of list) { const d = flatD(f.pos, from); if (d < bd) { bd = d; b = f; } } return b; };
  const tgtOf = (c, range = 40) => { const l = foes(c); const m = l.filter((f) => f.buffs.vMark && flatD(f.pos, c.pos) < range); if (alive(c.opp) && l.includes(c.opp) && flatD(c.opp.pos, c.pos) < range) return c.opp; return nearest(c, c.pos, m.length ? m : l, range); };
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);

  // ======================================================================
  // golpe corpo a corpo elétrico (combo básico e socos). Acerta o inimigo mais perto na frente.
  // ======================================================================
  def('vJab', (c, p) => {
    const pt = c.front(p.reach || 1.1, 1.1);
    sparks(pt, 4, { dir: c.fwdV.multiplyScalar(2) });
    FX.arc(c.pos, p.reach || 1.1, 0, 1.8, pt.y, { th: 0.04, life: 0.2, alpha: 0.7, color: YEL });
    G.SFX.play('whoosh', 0.4);
    for (const f of foes(c)) if (G.bodyDist(f, pt) < (p.rad || 0.95)) { const r = strike(c, f, Object.assign({ kb: 3, stun: 0.3 }, p), c.pos); if (ok(r) && p.arcTo) chain(c, f, { n: p.arcTo, jr: 5, dmg: (p.dmg || 16) * 0.5, minor: true }); break; }
  });

  // ======================================================================
  // RAIO DIRETO: sai da mão e acerta na hora (k alvos = raio em vários alvos; line = atravessa todos na linha)
  // ======================================================================
  def('vBolt', (c, p) => {
    const range = p.range || 16, n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.12), () => {
      if (c.state === 'dead') return;
      const hand = c.handPos(i % 2 ? 'L' : 'R');
      let list = foes(c).filter((f) => flatD(f.pos, c.pos) < range);
      if (p.line) {
        const end = c.pos.clone().addScaledVector(c.fwdV, range).setY(1.1); inArena(end, 0.3);
        boltFx(hand, end, { w: p.w || 0.08 });
        for (const f of list) { const rel = tv.copy(f.pos).sub(c.pos); const al = rel.dot(c.fwdV); if (al > 0 && al < range && Math.abs(rel.x * c.fwdV.z - rel.z * c.fwdV.x) < 1.2) strike(c, f, p, c.pos); }
      } else {
        list = list.sort((a, b) => (b.buffs.vMark ? 1 : 0) - (a.buffs.vMark ? 1 : 0) || flatD(a.pos, c.pos) - flatD(b.pos, c.pos)).slice(0, p.k || 1);
        if (!list.length) { boltFx(hand, c.front(range * 0.6, 1.1), { w: 0.05 }); return; }
        for (const f of list) { boltFx(hand, chest(f), { w: p.w || 0.06 }); strike(c, f, p, c.pos); }
      }
      FX.flash(hand, WHITE, 0.8, 0.1); zapSfx(0.6);
    }, c);
  });

  // ======================================================================
  // RAIO EM CADEIA: pula de inimigo em inimigo (all = pula entre TODOS)
  // ======================================================================
  function chain(c, first, p) {
    const hit = new Set(); let cur = first, from = p.fromPos || c.handPos('R'), dmg = p.dmg || 20;
    const n = p.all ? 99 : p.n || 3;
    for (let i = 0; i < n && cur; i++) {
      const f = cur, a = from.clone(), d = dmg;
      G.W.later(i * (p.gap || 0.07), () => { if (!alive(f)) return; boltFx(a, chest(f), { w: 0.05, yel: i % 2 === 1 }); strike(c, f, Object.assign({}, p, { dmg: d, stun: 0.35, kb: 2 }), a); zapSfx(0.35); }, c);
      hit.add(f); from = chest(f); dmg *= p.fall || 0.85;
      cur = nearest(c, f.pos, foes(c).filter((g) => !hit.has(g)), p.jr || 7);
    }
  }
  def('vChain', (c, p) => {
    const f = tgtOf(c, p.range || 14);
    if (!f) { boltFx(c.handPos('R'), c.front(5, 1.1)); FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    chain(c, f, p); FX.flash(c.handPos('R'), WHITE, 0.9, 0.12);
  });

  // ======================================================================
  // RAIO DO CÉU: cai em cima do alvo (all = um por inimigo; ring = tambores em volta do alvo)
  // ======================================================================
  function skyHit(c, at, p) {
    FX.marker(at, p.r || 1.4, (p.delay || 0.3) + 0.1, 0x403a00);
    G.W.later(p.delay || 0.3, () => {
      if (c.state === 'dead') return;
      boltFx(at.clone().setY(16), at.clone().setY(0), { w: p.w || 0.14 });
      FX.flash(at.clone().setY(1), WHITE, (p.r || 1.4) * 2, 0.15); FX.ring(at.clone().setY(0.1), 0.2, (p.r || 1.4) * 1.3, 0.3, { color: YEL });
      FX.shake(p.shake || 0.25); G.SFX.play('thunder', 0.5);
      for (const f of foes(c)) if (flatD(f.pos, at) < (p.r || 1.4) + 0.4) strike(c, f, Object.assign({ kb: 3, up: 2 }, p), at.clone().add(new T.Vector3(0.01, 0, 0)));
    }, c);
  }
  def('vSky', (c, p) => {
    const n = p.n || 1;
    const targets = p.all ? foes(c) : [tgtOf(c, p.range || 30)].filter(Boolean);
    if (!targets.length) return;
    for (let i = 0; i < n; i++) for (const f of targets) G.W.later(i * (p.gap || 0.3), () => {
      if (!alive(f)) return;
      const at = f.pos.clone().setY(0).addScaledVector(f.vel, 0.15);
      if (p.ring && i > 0) { const a = i * 2.4; at.x += Math.cos(a) * p.ring; at.z += Math.sin(a) * p.ring; }
      skyHit(c, inArena(at), Object.assign({}, p, { dmg: (p.dmg || 20) * (i === n - 1 && p.last ? p.last : 1) }));
    }, c);
  });
  // tempestade: raios caem por toda a arena atrás dos inimigos por um tempo
  def('vStorm', (c, p) => {
    const dur = p.dur || 4, gap = p.gap || 0.35;
    for (let t = 0; t < dur; t += gap) G.W.later(t, () => { if (c.state === 'dead') return; const l = foes(c); if (!l.length) return; const f = G.pick(l); skyHit(c, inArena(f.pos.clone().setY(0).add(new T.Vector3(G.rand(-1, 1), 0, G.rand(-1, 1)))), p); }, c);
    FX.screen('rgba(30,40,80,.35)', dur * 0.5); G.SFX.play('thunder');
  });

  // ======================================================================
  // DESCARGA em área (em volta de si ou no alvo). selfStun = sobrecarga (o usuário fica atordoado depois)
  // ======================================================================
  def('vNova', (c, p) => {
    const r = p.r || 3.5, n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later((p.delay || 0) + i * (p.gap || 0.3), () => {
      if (c.state === 'dead') return;
      const at = p.at === 'self' || !p.at ? c.pos.clone().setY(0) : p._at || (p._at = (tgtOf(c) || c).pos.clone().setY(0));
      FX.ring(at.clone().setY(0.2), 0.3, r * 1.1, 0.3, { color: YEL, alpha: 0.7 }); FX.ring(at.clone().setY(1), 0.3, r, 0.25, { color: CYAN, alpha: 0.5 });
      const m = low() ? 4 : 8;
      for (let j = 0; j < m; j++) { const a = (j / m) * 6.283 + i; boltFx(at.clone().setY(1), at.clone().add(new T.Vector3(Math.cos(a) * r, G.rand(0.2, 1.6), Math.sin(a) * r)), { w: 0.04, life: 0.16, yel: j % 2 === 0 }); }
      FX.flash(at.clone().setY(1), WHITE, r, 0.15); FX.shake(p.shake || 0.3); zapSfx(0.8); if (i === n - 1) G.SFX.play('thunder', 0.4);
      for (const f of foes(c)) if (flatD(f.pos, at) < r + 0.4 && f.pos.y < 4) strike(c, f, Object.assign({ kb: 8, up: 3 }, p, { dmg: (p.dmg || 20) * (i === n - 1 && p.last ? p.last : 1) }), at);
    }, c);
    if (p.selfStun) G.W.later((p.delay || 0) + (n - 1) * (p.gap || 0.3) + 0.25, () => {
      if (c.state === 'dead') return;
      c.endMove(true); c.state = 'hit'; c.stun = p.selfStun; c.vel.set(0, c.vel.y, 0);
      FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'SOBRECARGA', 'miss'); sparks(c.pos.clone().setY(1.2), 10);
    }, c);
  });

  // ======================================================================
  // PASSO-RELÂMPAGO: teleporta como raio (invencível). to: behind | front | away | side | fwd. n = vários alvos seguidos.
  // ======================================================================
  def('vBlink', (c, p) => {
    const n = p.n || 1, hitAll = new Set();
    c.inv = Math.max(c.inv, p.inv || 0.35);
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.16), () => {
      if (c.state === 'dead') return;
      const list = foes(c).filter((f) => !hitAll.has(f) || n === 1);
      const o = (p.to === 'away' || p.to === 'fwd' || p.to === 'side') ? tgtOf(c) : nearest(c, c.pos, list.length ? list : foes(c), 40);
      const from = c.pos.clone();
      let dest;
      if (p.to === 'away') { dest = c.pos.clone().addScaledVector(o ? dirTo(o.pos, c.pos) : c.fwdV.multiplyScalar(-1), p.dist || 7); }
      else if (p.to === 'fwd') dest = c.pos.clone().addScaledVector(c.fwdV, p.dist || 7);
      else if (p.to === 'side') dest = c.pos.clone().addScaledVector(c.rightV, (Math.random() < 0.5 ? 1 : -1) * (p.dist || 5));
      else if (o) { const d = dirTo(c.pos, o.pos); dest = o.pos.clone().addScaledVector(d, p.to === 'front' ? -1.2 : 1.3); }
      else dest = c.pos.clone().addScaledVector(c.fwdV, p.dist || 5);
      dest.y = c.pos.y; inArena(dest);
      boltFx(from.clone().setY(from.y + 1), dest.clone().setY(dest.y + 1), { w: 0.1, life: 0.25 });
      sparks(from.clone().setY(from.y + 1), 6); c.pos.copy(dest); c.vel.x = 0; c.vel.z = 0;
      c.inv = Math.max(c.inv, 0.25);
      if (o && p.to !== 'away' && p.to !== 'side' && p.to !== 'fwd') c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      FX.flash(dest.clone().setY(1), WHITE, 1.4, 0.12); zapSfx(0.5);
      if (p.line && p.dmg) for (const f of foes(c)) { const ab = dest.clone().sub(from).setY(0), L = ab.length(); if (L < 0.1) continue; ab.multiplyScalar(1 / L); const rel = tv.copy(f.pos).sub(from); const al = rel.dot(ab); if (al > -0.5 && al < L + 0.5 && Math.abs(rel.x * ab.z - rel.z * ab.x) < 1.3) { hitAll.add(f); strike(c, f, p, from); } }
      else if (p.dmg) for (const f of foes(c)) if (flatD(f.pos, c.pos) < (p.r || 2.2)) { hitAll.add(f); strike(c, f, p, c.pos); }
      if (p.line && p.dmg && o && alive(o) && !hitAll.has(o) && flatD(o.pos, dest) < 2.2) { hitAll.add(o); strike(c, o, p, from); } // alvo na borda da arena: o passo para antes dele
      if (o) hitAll.add(o);
    }, c);
  });

  // ======================================================================
  // PROJÉTEIS ELÉTRICOS: orb (bola de raio que pulsa), spirit (salta em cadeia), net (rede que prende), pointer (marca),
  // disc (disco de metal que vai e volta), dragon (dragão de raios que persegue e atravessa todos)
  // ======================================================================
  def('vShot', (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.12), () => { if (c.state !== 'dead') shot(c, p, i, n); }, c);
    zapSfx(0.5);
  });
  function shot(c, p, i, n) {
    const kind = p.kind || 'orb', big = kind === 'dragon';
    const mesh = new T.Group();
    const core = new T.Mesh(kind === 'disc' ? DISC : SPH, kind === 'disc' ? M.metal : M.orb); core.scale.setScalar(kind === 'disc' ? 1 : (p.size || 0.3) * (big ? 2 : 1)); mesh.add(core);
    const pos = c.handPos('R'); mesh.position.copy(pos); G.scene.add(mesh);
    const tgt0 = tgtOf(c, 40);
    const dir = tgt0 ? chest(tgt0).sub(pos).normalize() : c.fwdV.clone();
    if (n > 1) dir.applyAxisAngle(new T.Vector3(0, 1, 0), (i - (n - 1) / 2) * (p.spread || 0.25));
    const vel = dir.multiplyScalar(p.spd || 16), hitSet = new Set(), trail = [];
    let age = 0, fx = 0, tick = 0, back = false;
    G.W.add({
      owner: c, update(dt) {
        age += dt; if (age > (p.life || 2.2) || c.state === 'dead') return false;
        const l = foes(c);
        const homeT = (kind === 'spirit' || big || p.home) ? nearest(c, mesh.position, l.filter((f) => !hitSet.has(f) || big), 30) : null;
        if (homeT) { const want = chest(homeT).sub(mesh.position).normalize().multiplyScalar(vel.length()); vel.lerp(want, Math.min(1, dt * (big ? 2.5 : p.home || 5))); }
        if (kind === 'disc' && !back && age > (p.life || 2.2) * 0.45) { back = true; hitSet.clear(); }
        if (back) { const want = c.handPos('R').sub(mesh.position); if (want.length() < 0.8) return false; vel.copy(want.normalize().multiplyScalar(p.spd || 16)); }
        mesh.position.addScaledVector(vel, dt); if (mesh.position.y < 0.3) mesh.position.y = 0.3;
        if (Math.hypot(mesh.position.x, mesh.position.z) > G.ARENA_R + 2) return false;
        core.rotation.y += dt * 18;
        fx += dt;
        if (fx > (low() ? 0.1 : 0.05)) { fx = 0; trail.push(mesh.position.clone()); if (trail.length > (big ? 8 : 3)) trail.shift(); if (trail.length > 1) boltFx(trail[0], mesh.position, { w: big ? 0.16 : 0.04, life: 0.12, yel: big }); if (!low()) sparks(mesh.position, 1, { speed: 1 }); }
        if (kind === 'orb') { tick -= dt; if (tick <= 0 && p.pulse) { tick = 0.35; for (const f of l) if (flatD(f.pos, mesh.position) < 2.4) { boltFx(mesh.position, chest(f), { w: 0.03, life: 0.1 }); G.hit(f, { src: c, dmg: p.pulse, kb: 0.5, minor: true, el: EL, stun: 0.15 }); } } }
        for (const f of l) {
          if (hitSet.has(f) || G.bodyDist(f, mesh.position) > (p.r || 0.7) * (big ? 2 : 1)) continue;
          hitSet.add(f);
          const r = strike(c, f, p, mesh.position);
          if (kind === 'net' && landed(r)) { f.rootT = Math.max(f.rootT, p.root || 1.4); FX.ring(f.pos.clone().setY(1), 1.2, 0.4, 0.4, { color: CYAN }); }
          if (kind === 'spirit') { chain(c, f, { n: p.jumps || 3, jr: 7, dmg: (p.dmg || 20) * 0.7, para: p.para, fromPos: mesh.position.clone() }); FX.flash(mesh.position, WHITE, 1.5, 0.12); return false; }
          if (!(big || kind === 'disc' || p.pierce)) { FX.flash(mesh.position, WHITE, 1, 0.1); return false; }
        }
        return true;
      },
      cleanup() { G.scene.remove(mesh); },
    });
  }

  // ======================================================================
  // TORRE TESLA: surge do chão e dá choques no inimigo mais perto
  // ======================================================================
  def('vTower', (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const t0 = tgtOf(c);
      let at;
      if (p.at === 'target' && t0) at = t0.pos.clone().setY(0).add(new T.Vector3(Math.cos(i * 2.1) * 2.2, 0, Math.sin(i * 2.1) * 2.2));
      else { const a = c.yaw + (i - (n - 1) / 2) * 1.2 + (n === 1 ? 0 : 0); at = c.pos.clone().setY(0).add(new T.Vector3(Math.sin(a) * 1.8, 0, Math.cos(a) * 1.8)); }
      inArena(at);
      const g = new T.Group(); const pole = new T.Mesh(TOWER, M.metal); g.add(pole); const top = new T.Mesh(SPH, M.orb); top.scale.setScalar(0.32); top.position.y = 2.5; g.add(top);
      g.position.copy(at); g.scale.y = 0.01; G.scene.add(g);
      FX.dust(at, low() ? 3 : 6, { spread: 1 }); FX.ring(at.clone().setY(0.1), 0.2, 1.6, 0.3, { color: YEL });
      let age = 0, cd = 0.4;
      G.W.add({
        owner: c, update(dt) {
          age += dt; if (age > (p.dur || 5) || c.state === 'dead') return false;
          g.scale.y = Math.min(1, age * 5); top.scale.setScalar(0.32 + Math.sin(age * 20) * 0.04);
          cd -= dt;
          if (cd <= 0) {
            const f = nearest(c, at, foes(c), p.range || 7);
            if (f) { cd = p.gap || 0.8; const tp = at.clone().setY(2.5); boltFx(tp, chest(f), { w: 0.05 }); strike(c, f, Object.assign({ kb: 2, stun: 0.3 }, p), at); zapSfx(0.4); }
            else cd = 0.2;
          }
          return true;
        },
        cleanup() { G.scene.remove(g); },
      });
    }
    G.SFX.play('rumble', 0.5);
  });

  // ======================================================================
  // MINAS: placas no chão que paralisam quem pisa
  // ======================================================================
  def('vTrap', (c, p) => {
    const n = p.n || 3, R = p.R || 2.4, t0 = tgtOf(c);
    const ctr = p.at === 'self' || !t0 ? c.pos.clone().setY(0) : t0.pos.clone().setY(0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, at = inArena(n === 1 ? ctr.clone() : ctr.clone().add(new T.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)));
      const ring = new T.Mesh(DISC, M.yel); ring.scale.set(0.9, 0.3, 0.9); ring.position.copy(at).setY(0.04); G.scene.add(ring);
      let age = 0;
      G.W.add({
        owner: c, update(dt) {
          age += dt; if (age > (p.dur || 7) || c.state === 'dead') return false;
          ring.material = (age * 4) % 1 < 0.5 ? M.yel : M.orb;
          if (age < (p.arm || 0.4)) return true;
          for (const f of foes(c)) if (flatD(f.pos, at) < (p.r || 1.1) && f.pos.y < 1) {
            boltFx(at.clone().setY(0.1), chest(f), { w: 0.08 }); FX.flash(at.clone().setY(0.5), WHITE, 1.5, 0.12); zapSfx(0.7);
            strike(c, f, Object.assign({ kb: 1, up: 3, stun: 0.5 }, p), at); return false;
          }
          return true;
        },
        cleanup() { G.scene.remove(ring); },
      });
    }
  });

  // ======================================================================
  // CAMPO MAGNÉTICO: puxa (pull>0) ou empurra (pull<0) os inimigos, dá choque e destrói projéteis inimigos dentro
  // ======================================================================
  def('vField', (c, p) => {
    const r = p.r || 5, dur = p.dur || 4, t0 = tgtOf(c);
    const fixed = p.at === 'target' && t0 ? t0.pos.clone().setY(0) : null;
    const dome = new T.Mesh(CYL, addM(CYAN, 0.12)); dome.scale.set(r, 3, r); G.scene.add(dome);
    let age = 0, tick = 0, fx = 0;
    G.W.add({
      owner: c, update(dt) {
        age += dt; if (age > dur || c.state === 'dead') return false;
        const at = fixed || c.pos.clone().setY(0);
        dome.position.copy(at); dome.rotation.y += dt * 2; dome.material.opacity = 0.12 + Math.sin(age * 12) * 0.04;
        if ((fx += dt) > (low() ? 0.25 : 0.1)) { fx = 0; const a = Math.random() * 6.283; boltFx(at.clone().add(new T.Vector3(Math.cos(a) * r, 0.3, Math.sin(a) * r)), at.clone().add(new T.Vector3(Math.cos(a + 0.6) * r, 2.2, Math.sin(a + 0.6) * r)), { w: 0.03, life: 0.12 }); }
        for (const f of foes(c)) {
          const d = flatD(f.pos, at); if (d > r) continue;
          if (p.pull && !f.boss) { const dv = dirTo(f.pos, at); f.vel.x += dv.x * p.pull * dt * 10; f.vel.z += dv.z * p.pull * dt * 10; }
          if (p.slow) f.slowT = Math.max(f.slowT, 0.3);
        }
        if (p.deflect) for (const e of G.W.ents) if (e instanceof G.Proj && e.owner !== c && !e.dead && e.pos && flatD(e.pos, at) < r) { e.dead = true; sparks(e.pos, 6); FX.text(e.pos.clone().setY(e.pos.y + 0.6), 'desviado', 'miss'); }
        tick -= dt;
        if (tick <= 0) { tick = p.tick || 0.6; for (const f of foes(c)) if (flatD(f.pos, at) < r) strike(c, f, Object.assign({ kb: 0.5, stun: 0.2, minor: true }, p), at); }
        return true;
      },
      cleanup() { G.scene.remove(dome); dome.material.dispose(); },
    });
    G.SFX.play('chi', 0.5); zapSfx(0.4);
  });

  // ======================================================================
  // ÍMÃ: puxa os inimigos até você (ou joga longe) e dá choque
  // ======================================================================
  def('vMagnet', (c, p) => {
    const range = p.range || 10, list = foes(c).filter((f) => flatD(f.pos, c.pos) < range).slice(0, p.all ? 99 : p.k || 1);
    if (!list.length) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    for (const f of list) {
      boltFx(c.handPos('R'), chest(f), { w: 0.06, yel: true });
      const r = strike(c, f, Object.assign({ kb: 0, stun: 0.6 }, p), c.pos);
      if (landed(r) && !f.boss) {
        const d = p.push ? dirTo(c.pos, f.pos) : dirTo(f.pos, c.pos), dist = p.push ? 12 : Math.max(0, flatD(f.pos, c.pos) - 1.4);
        f.vel.x = d.x * dist * 3; f.vel.z = d.z * dist * 3; f.vel.y = 3; f.grounded = false;
      }
    }
    FX.ring(c.pos.clone().setY(1), 0.3, 3, 0.3, { color: CYAN }); zapSfx(0.6);
  });

  // ======================================================================
  // CURTO-CIRCUITO: os poderes do alvo entram em recarga e ele perde chi
  // ======================================================================
  def('vHack', (c, p) => {
    const r = p.r || 2.5, t0 = tgtOf(c, p.range || 14); if (!t0) return;
    const list = p.all ? foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 14)) : foes(c).filter((f) => flatD(f.pos, t0.pos) < r);
    for (const f of list) {
      boltFx(c.handPos('R'), chest(f), { w: 0.04 });
      const res = strike(c, f, Object.assign({ kb: 0, stun: 0.4 }, p), c.pos);
      if (landed(res)) { for (const id of f.deck || []) f.cds[id] = Math.max(f.cds[id] || 0, p.cd || 2); FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'CURTO-CIRCUITO', 'crit'); }
    }
    zapSfx(0.7);
  });

  // ======================================================================
  // DESCARGA GUIADA: todos os inimigos marcados (ponteiros) levam um raio, onde estiverem
  // ======================================================================
  def('vGuide', (c, p) => {
    const l = foes(c), marked = l.filter((f) => f.buffs.vMark);
    const list = marked.length ? marked : [tgtOf(c)].filter(Boolean);
    list.forEach((f, i) => G.W.later(i * 0.08, () => { if (!alive(f)) return; boltFx(c.handPos('R').setY(c.pos.y + 3), chest(f), { w: 0.1 }); boltFx(chest(f).setY(14), chest(f), { w: 0.08 }); strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 20) * (f.buffs.vMark ? 1.3 : 1) }), c.pos); if (p.unmark) delete f.buffs.vMark; }, c));
    G.SFX.play('thunder', 0.6);
  });

  // ======================================================================
  // BUFFS: charge (ganha carga), form (vira raio), reflex (velocidade divina), sense (sente presenças), aura,
  // surf (disco de metal), redirect (redirecionar raio), shield (escudo elétrico)
  // ======================================================================
  def('vBuff', (c, p) => {
    const t = p.t || 5, k = p.kind;
    if (k === 'charge') addCharge(c, p.n || 3);
    if (k === 'form') { c.addBuff('speed', t, { mult: p.mult || 1.35 }); c.addBuff('vForm', t, { ch: p.ch || 0.4, acc: 0, fx: 0, tick: (f, dt, b) => {
      if ((b.fx += dt) > (low() ? 0.2 : 0.08)) { b.fx = 0; const h = f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.8)); boltFx(h, h.clone().add(new T.Vector3(G.rand(-0.7, 0.7), G.rand(-0.5, 0.5), G.rand(-0.7, 0.7))), { w: 0.03, life: 0.1, yel: true }); }
      if ((b.acc += dt) > 0.5) { b.acc = 0; for (const o of foes(f)) if (flatD(o.pos, f.pos) < 1.8) G.hit(o, { src: f, dmg: p.touch || 6, kb: 1, minor: true, el: EL, dir: dirTo(f.pos, o.pos) }); }
    } }); }
    if (k === 'reflex') { c.addBuff('speed', t, { mult: p.mult || 1.3 }); c.addBuff('vReflex', t, { n: p.n || 4, ch: p.ch || 0.65, counter: p.counter || 14, fx: 0, tick: (f, dt, b) => { if ((b.fx += dt) > (low() ? 0.3 : 0.12)) { b.fx = 0; sparks(f.pos.clone().setY(f.pos.y + G.rand(0.4, 1.8)), 1, { speed: 1, color: CYAN }); } } }); }
    if (k === 'sense') { c.addBuff('vReflex', t, { n: p.n || 3, ch: p.ch || 0.45, counter: 0 }); for (const f of foes(c)) mark(f, t); FX.screen('rgba(120,200,255,.15)', 0.3); }
    if (k === 'aura') { c.addBuff('power', t, { val: p.val || 0.25 }); c.addBuff('speed', t, { mult: p.mult || 1.2 }); }
    if (k === 'surf') { c.addBuff('speed', t, { mult: p.mult || 1.6 }); const disc = new T.Mesh(DISC, M.metal); FX.temp(disc, t, (e) => { if (c.state === 'dead' || !c.buffs.speed) e.life = Math.min(e.life, 0.01); disc.position.set(c.pos.x, c.pos.y + 0.08, c.pos.z); disc.rotation.y += 0.3; }); c.inv = Math.max(c.inv, 0.3); }
    if (k === 'redirect') c.addBuff('vRedirect', t, { k: p.k || 1.2, min: p.min || 30 });
    if (k === 'shield') { c.addBuff('shieldHp', t, { hp: p.hp || 100 }); c.addBuff('vSpark', t, { touch: p.touch || 10 }); }
    if (p.heal) G.leechHeal(c, p.heal);
    if (p.chi) c.chi = Math.min(c.maxChi, c.chi + p.chi);
    if (p.cdCut) for (const id in c.cds) if (c.cds[id] > 0) c.cds[id] = Math.max(0, c.cds[id] - p.cdCut);
    FX.ring(c.pos.clone().setY(0.15), 0.3, 2.6, 0.35, { color: YEL }); sparks(c.pos.clone().setY(1), 10);
    for (let j = 0; j < (low() ? 2 : 4); j++) boltFx(c.pos.clone().setY(G.rand(0.2, 2)), c.pos.clone().add(new T.Vector3(G.rand(-1.4, 1.4), G.rand(0.5, 2.4), G.rand(-1.4, 1.4))), { w: 0.035, life: 0.15 });
    G.SFX.play('chi', 0.6); zapSfx(0.5);
  });

  // ======================================================================
  // gancho em G.hit: redirecionar raio, reflexo automático, forma de raio, escudo que dá choque, carga ao acertar
  // ======================================================================
  const hPrev = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && o && o.src && o.src !== tgt && tgt.buffs && alive(tgt) && !o._ts && !(G.TS && G.TS.frozen && G.tsFrozen && G.tsFrozen(tgt))) {
      const src = o.src;
      const rd = tgt.buffs.vRedirect;
      if (rd && !o.minor) {
        delete tgt.buffs.vRedirect;
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'REDIRECIONADO!', 'parry'); FX.flash(chest(tgt), WHITE, 2, 0.2); G.SFX.play('parry');
        if (alive(src)) G.W.later(0.12, () => { if (!alive(src)) return; boltFx(tgt.handPos('R'), chest(src), { w: 0.12 }); hPrev(src, { src: tgt, dmg: Math.max(rd.min, (o.dmg || 20) * rd.k), kb: 8, up: 2, stun: 0.6, el: EL, ub: true, dir: dirTo(tgt.pos, src.pos) }); paralyze(src, 0.5); zapSfx(0.9); }, tgt);
        return false;
      }
      const rf = tgt.buffs.vReflex;
      if (rf && rf.n > 0 && !o.minor && tgt.state !== 'down' && Math.random() < rf.ch) {
        rf.n--; if (rf.n <= 0) delete tgt.buffs.vReflex;
        const from = tgt.pos.clone();
        if (src.pos && flatD(src.pos, tgt.pos) < 8) { const d = dirTo(tgt.pos, src.pos); tgt.pos.copy(src.pos).addScaledVector(d, 1.3).setY(tgt.pos.y); } else tgt.pos.addScaledVector(tgt.rightV, Math.random() < 0.5 ? 1.8 : -1.8);
        inArena(tgt.pos); tgt.inv = Math.max(tgt.inv, 0.3);
        boltFx(from.setY(from.y + 1), chest(tgt), { w: 0.07, life: 0.2 });
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'reflexo', 'miss'); zapSfx(0.5);
        if (rf.counter && alive(src) && src.pos && flatD(src.pos, tgt.pos) < 4) { tgt.yaw = Math.atan2(src.pos.x - tgt.pos.x, src.pos.z - tgt.pos.z); G.W.later(0.06, () => { if (alive(src)) { boltFx(chest(tgt), chest(src), { w: 0.05 }); hPrev(src, { src: tgt, dmg: rf.counter, kb: 6, up: 2, el: EL, stun: 0.45, dir: dirTo(tgt.pos, src.pos) }); } }, tgt); }
        return false;
      }
      if (tgt.buffs.vForm && !o.heavy && !o.minor && Math.random() < tgt.buffs.vForm.ch) { FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'atravessou', 'miss'); sparks(chest(tgt), 5); return false; }
    }
    const r = hPrev(tgt, o);
    if (o && o.src && o.src !== tgt && landed(r)) {
      if (o.src.el === EL && !o.minor) addCharge(o.src, 1);
      if (tgt && tgt.buffs && tgt.buffs.vSpark && alive(o.src) && o.src.pos && flatD(o.src.pos, tgt.pos) < 3) { const s = o.src; G.W.later(0.05, () => { if (alive(s)) { boltFx(chest(tgt), chest(s), { w: 0.04, life: 0.12 }); hPrev(s, { src: tgt, dmg: tgt.buffs.vSpark ? tgt.buffs.vSpark.touch : 8, kb: 2, minor: true, el: EL }); } }, tgt); }
    }
    return r;
  };
})();
