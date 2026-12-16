// TEIA (rework) — GOLPES t61–t112: Acrobacias, Trajes, Bioeletricidade, Fios, Destino, Marionetes, Espectro e Tecelões.
// Mecânicas inspiradas em várias obras; nomes e visuais próprios. Usa G.TeiaV (teia-modelos.js), poses tw* (teia-anim.js)
// e as peças internas da teia em G.WebK (arch-web.js).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, K = G.WebK;
  const { foes, flatD, dirTo, coneFoes, nearFoes, handP, bodyP, ok, wStrike, zap, nearestFoe, faceTo, strand, pullTo, travel, pathMove, landHit, groundWeb, thwip, inArena, low } = K;
  const EL = 'web', S = 'twStance';
  const RED = 0xff2a3a, BLUE = 0x6ad8ff, CHAK = 0x7fe6ff, VIO = 0xb070ff, GOLD = 0xffc83a, YEL = 0xffe14a, HOT = 0xff8a2a, WHITE = 0xf4f4ff, BLK = 0x101016;
  const Y = new T.Vector3(0, 1, 0), tv = new T.Vector3(), tv2 = new T.Vector3();
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const live = G.Umbra.live;
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const chest = (f) => new T.Vector3(f.pos.x, f.pos.y + 1.1, f.pos.z);
  const say = (f, s, cls = 'web') => FX.text(new T.Vector3(f.pos.x, f.pos.y + 2.4, f.pos.z), s, cls);
  const tgtOf = (c, r = 40) => nearestFoe(c, r);
  const inMove = (c, mv) => c.state === 'move' && c.move === mv;
  const inOut = (age, life, a = 0.25, b = 0.3) => clamp01(Math.min(age / a, (life - age) / b));
  // prende o alvo sem deixar agir (chefes só ficam lentos)
  const hold = (f, t) => { if (!alive(f)) return; if (f.boss) { f.slowT = Math.max(f.slowT, t); return; } if (f.state === 'move') f.endMove(true); if (f.state !== 'down') { f.state = 'hit'; f.stun = Math.max(f.stun || 0, t); } f.vel.x = f.vel.z = 0; f.dash = null; f.rootT = Math.max(f.rootT || 0, t); };
  function ent(mesh, life, upd, owner, cleanup) {
    const e = { mesh, owner, life, age: 0, cleanup, update(dt) { if (!live()) return false; this.age += dt; const r = upd(Math.min(1, this.age / this.life), dt, this); return r !== false && this.age < this.life; } };
    return G.W.add(e);
  }
  const strike = (c, f, p, from) => wStrike(c, f, Object.assign({ el: EL }, p), from);

  // ---------------- modelos (G.TeiaV) com reserva simples, caso algum falte ----------------
  const stubM = new T.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.6 });
  function stub() {
    const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(0.5, 1.4, 0.35), stubM); b.position.y = 0.9; g.add(b);
    g.userData.parts = {}; g.userData.anchor = b; return g;
  }
  const mk = (name, ...a) => { const V = G.TeiaV; let g = null; try { if (V && V[name]) g = V[name](...a); } catch (e) { console.error(e); } return g || stub(); };
  const part = (g, n) => (g && g.userData && g.userData.parts && g.userData.parts[n]) || null;
  const anchorP = (g) => { const a = (g.userData && g.userData.anchor) || g; return a.getWorldPosition(new T.Vector3()); };
  const rotX = (o, v) => { if (o) o.rotation.x = v; };

  // fio fino persistente (fios de marionetista): cilindro esticado entre dois pontos
  const threadG = new T.CylinderGeometry(1, 1, 1, 4, 1, true); threadG.rotateX(Math.PI / 2); threadG.userData.keep = true;
  function thread(col = CHAK, w = 0.008, op = 0.75) {
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending });
    const m = new T.Mesh(threadG, mat); m.frustumCulled = false;
    return { mesh: m, mat, set(a, b) { const l = a.distanceTo(b); m.position.copy(a).add(b).multiplyScalar(0.5); if (l > 1e-3) m.lookAt(b); m.scale.set(w, w, Math.max(0.01, l)); } };
  }
  const fingerP = (c, s, i) => { const h = handP(c, s); const rt = c.rightV; return h.addScaledVector(rt, (i - 2) * 0.025 * (s === 'L' ? -1 : 1)).setY(h.y + 0.02); };

  // ---------------- poses de reserva: se o arquivo de animação não definiu alguma, usa uma parecida ----------------
  const PO = G.POSE;
  const ALIAS = { twStance: 'xStance', twZip: 'xSwing', twFlipKick: 'xDropKick', twCorkscrew: 'aFlyKick', twHandspring: 'tuck', twSplitKick: 'aSpinKickR', twPerch: 'xCrawl', twSlide: 'aCrouch', twVault: 'tuck', twHeroLand: 'xCrawl',
    twSpinThrow: 'xPull', twPuppetCast: 'xShoot2', twPuppetPull: 'xPull', twConduct: 'aArmsUp', twStandPoint: 'xShoot', twNeedle: 'xShoot', twStitch: 'xPull', twBookOpen: 'xShoot', twCatCall: 'xCrawl',
    twBioCharge: 'aGatherR', twBioPunch: 'ePunchR', twBioSlam: 'eSlam', twArmorRise: 'eFlex', twBindWrap: 'eCrossGuard', twBindThrow: 'aArmsOut', twCosmicHand: 'xShoot', twGriffon: 'aArmsOut', twThreadBow: 'xPull',
    twSpinAir: 'tuck', twUnravel: 'xSense' };
  for (const k in ALIAS) if (!PO[k]) PO[k] = PO[ALIAS[k]] || PO.xStance;

  // =====================================================================================
  // ACROBACIAS
  // =====================================================================================
  // órbita: balança em volta do alvo pendurado num fio alto, acertando a cada meia volta
  A.tkOrbit = (c, p) => {
    const o = tgtOf(c, p.range || 14); if (!o) return;
    const mv = c.move, cen = o.pos.clone().setY(0), rel = c.pos.clone().sub(cen).setY(0);
    const r = G.clamp(rel.length(), 2.2, 4.5); if (rel.length() < 0.1) rel.copy(c.fwdV).multiplyScalar(-1); rel.setLength(r);
    const side = p.side || (Math.random() < 0.5 ? 1 : -1), laps = p.laps || 1.25, dur = p.t || 0.9, hits = p.hits || 3;
    const top = cen.clone().setY(11);
    pathMove(c, dur, (u) => { const k = G.E.io(u); const q = cen.clone().add(rel.clone().applyAxisAngle(Y, side * laps * 6.283 * k)); q.y = 0.4 + 1.6 * Math.sin(Math.PI * u); return inArena(q, 0.6); },
      { end: (f) => A.face(f) });
    c.inv = Math.max(c.inv, p.inv || 0.25);
    strand(() => handP(c, 'R'), top, dur, { w: 0.022 }); thwip(c, 'R'); G.SFX.play('zip', 0.7);
    for (let i = 0; i < hits; i++) G.W.later(dur * (i + 1) / (hits + 0.4), () => {
      if (!inMove(c, mv) || !alive(o)) return;
      if (flatD(c.pos, o.pos) > r + 1.4) return;
      const last = i === hits - 1;
      strike(c, o, { dmg: last ? p.fin || 22 : p.dmg || 12, kb: last ? 12 : 3, up: last ? 4 : 1, heavy: last, stun: 0.4 }, c.pos);
      FX.flash(chest(o), WHITE, 1, 0.08);
    }, c);
  };

  // tesoura: salta, prende o pescoço do alvo com as pernas, gira e joga de cabeça no chão atrás de si
  A.tkScissor = (c, p) => {
    const o = tgtOf(c, 12); if (!o) return;
    const mv = c.move;
    travel(c, { to: 'target', stop: 0.35, h: 2.4, t: p.t || 0.36, ease: 'out' }, false);
    G.W.later((p.t || 0.36) + 0.06, () => {
      if (!inMove(c, mv) || !alive(o) || flatD(c.pos, o.pos) > 2.2) return;
      const back = c.pos.clone().addScaledVector(c.fwdV, 3);
      const res = strike(c, o, { dmg: p.dmg || 38, kb: 9, up: 9, heavy: true, ub: true, stun: 0.6 }, back);
      if (ok(res)) { o.vel.multiplyScalar(-1); o.vel.y = 9; FX.shake(0.3); G.SFX.play('heavy', 0.8); }
      c.vel.y = 7; c.vel.addScaledVector(c.fwdV, -3);
    }, c);
  };

  // desliza por baixo do alvo e solta um chute para cima pelas costas
  A.tkSlideUnder = (c, p) => {
    const o = tgtOf(c, 12); if (!o) return;
    const S = c.pos.clone().setY(0), d = dirTo(S, o.pos), E = inArena(o.pos.clone().setY(0).addScaledVector(d, p.beyond || 2.4), 1);
    const dur = p.t || 0.36, mv = c.move;
    c.inv = Math.max(c.inv, dur + 0.05);
    pathMove(c, dur, (u) => S.clone().lerp(E, G.E.out(u)), { end: (f) => A.face(f) });
    FX.dust(c.pos, 10, { spread: 1, dir: d.clone().multiplyScalar(4) }); G.SFX.play('whoosh', 0.7);
    G.W.later(dur + 0.08, () => {
      if (!inMove(c, mv) || !alive(o) || flatD(c.pos, o.pos) > 2.6) return;
      strike(c, o, { dmg: p.dmg || 32, kb: 3, up: p.up || 11, stun: 0.6 }, c.pos);
      FX.ring(chest(o), 0.2, 1.6, 0.25, { color: WHITE, alpha: 0.6 });
    }, c);
  };

  // pula por cima, gruda duas teias nas costas do alvo e puxa ele de volta para o próprio joelho
  A.tkVaultOver = (c, p) => {
    const o = tgtOf(c, 12); if (!o) return;
    const mv = c.move, dur = p.t || 0.5;
    travel(c, { to: 'over', beyond: 2.2, h: 3.0, t: dur, inv: dur, max: 12 }, false);
    G.W.later(dur * 0.55, () => { if (!inMove(c, mv) || !alive(o)) return; for (const s of ['R', 'L']) strand(() => handP(c, s), () => chest(o), 0.55, { w: 0.02 }); thwip(c, 'L'); }, c);
    G.W.later(dur + 0.05, () => {
      if (!inMove(c, mv) || !alive(o)) return;
      const res = strike(c, o, { dmg: 8, kb: 0, stun: 0.7 }, o.pos.clone().addScaledVector(dirTo(o.pos, c.pos), -1));
      if (ok(res)) pullTo(c, o, 0.9, 3);
      G.W.later(0.18, () => { if (inMove(c, mv) && alive(o) && flatD(o.pos, c.pos) < 2.4) strike(c, o, { dmg: p.dmg || 30, kb: 11, up: 6, heavy: true }, c.pos); }, c);
    }, c);
  };

  // parafuso: corpo esticado girando, atravessa o alvo várias vezes
  A.tkCorkscrew = (c, p) => {
    const o = tgtOf(c, 14); if (!o) return;
    const S = c.pos.clone(), d = dirTo(S, o.pos), E = inArena(o.pos.clone().setY(0).addScaledVector(d, 2.2), 1);
    const dur = p.t || 0.42, hits = new Map(), mv = c.move;
    E.y = 0.2;
    pathMove(c, dur, (u) => { const q = S.clone().lerp(E, G.E.io(u)); q.y += 1.2 * Math.sin(Math.PI * u); return q; }, { end: (f) => A.face(f) });
    const fx = ent(null, dur, (k, dt) => {
      if (!inMove(c, mv)) return false;
      FX.glow(chest(c), 1, { color: WHITE, size: 0.14, speed: 0.6, life: 0.3 });
      for (const f of foes(c)) {
        if (G.bodyDist(f, chest(c)) > 1.5) continue;
        const n = hits.get(f) || 0, tt = f._tkCs || 0; if (n >= (p.n || 4) || G.W.time < tt) continue;
        f._tkCs = G.W.time + 0.08; hits.set(f, n + 1);
        const last = n + 1 === (p.n || 4);
        strike(c, f, { dmg: last ? p.fin || 18 : p.dmg || 8, kb: last ? 13 : 1, up: last ? 4 : 0.5, heavy: last, stun: 0.35 }, c.pos);
      }
    }, c);
    G.SFX.play('whoosh', 0.9);
    return fx;
  };

  // ricochete: puxões rápidos de um ponto a outro da arena, atravessando o alvo a cada passada
  A.tkRicochet = (c, p) => {
    const o = tgtOf(c, 16); if (!o) return;
    const n = p.n || 3, seg = p.seg || 0.2, mv = c.move;
    c.inv = Math.max(c.inv, n * seg + 0.2);
    for (let i = 0; i < n; i++) G.W.later(i * (seg + 0.05), () => {
      if (!inMove(c, mv) || !alive(o)) return;
      const S = c.pos.clone(), d = dirTo(S, o.pos).applyAxisAngle(Y, (i % 2 ? 1 : -1) * 0.5);
      const E = inArena(o.pos.clone().setY(0).addScaledVector(d, 3.2), 1.2); E.y = 0.6 + (i % 2) * 1.2;
      const hit = new Set();
      pathMove(c, seg, (u) => S.clone().lerp(E, u), { end: (f) => A.face(f) });
      const ancr = E.clone().addScaledVector(d, 4).setY(9);
      strand(() => handP(c, i % 2 ? 'L' : 'R'), ancr, seg + 0.05, { w: 0.02 }); G.SFX.play('zip', 0.6);
      ent(null, seg, () => { for (const f of foes(c)) if (!hit.has(f) && G.bodyDist(f, chest(c)) < 1.5) { hit.add(f); const last = i === n - 1; strike(c, f, { dmg: last ? p.fin || 24 : p.dmg || 12, kb: last ? 13 : 3, up: last ? 5 : 1, heavy: last, stun: 0.45 }, c.pos); FX.flash(chest(f), WHITE, 1.1, 0.08); } }, c);
    }, c);
  };

  // martelo: prende o alvo na teia e gira ele em volta de si, batendo em quem estiver perto, e solta longe
  A.tkHammer = (c, p) => {
    const o = tgtOf(c, p.range || 13); if (!o) return;
    const col = p.col || WHITE, dur = p.t || 1.0, laps = p.laps || 2, R = p.r || 3.4, mv = c.move;
    const res = strike(c, o, { dmg: p.grab || 8, kb: 0, stun: dur + 0.4 }, c.pos);
    if (!ok(res)) return;
    strand(() => handP(c, 'R'), () => chest(o), dur + 0.1, { w: 0.03, color: col });
    if (o.boss) { strike(c, o, { dmg: p.fin || 40, kb: 4 }, c.pos); return; }
    hold(o, dur + 0.3);
    const a0 = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z), side = p.side || 1, bumped = new Set();
    ent(null, dur, (k) => {
      if (!inMove(c, mv) || !alive(o)) return false;
      const a = a0 + side * laps * 6.283 * G.E.in(k), rr = G.lerp(flatD(o.pos, c.pos), R, Math.min(1, k * 4));
      o.pos.set(c.pos.x + Math.sin(a) * rr, 0.6 + 1.4 * Math.sin(Math.PI * Math.min(1, k * 1.2)), c.pos.z + Math.cos(a) * rr); o.vel.set(0, 0, 0);
      c.yaw = a;
      if (Math.random() < 0.5) FX.dust(o.pos, 1, { spread: 0.4 });
      for (const f of foes(c)) if (f !== o && !bumped.has(f) && flatD(f.pos, o.pos) < 1.4) { bumped.add(f); strike(c, f, { dmg: (p.fin || 40) * 0.6, kb: 12, up: 4, heavy: true }, o.pos); }
    }, c, () => {
      if (!alive(o)) return;
      o.pos.y = Math.max(o.pos.y, 0.5);
      strike(c, o, { dmg: p.fin || 40, kb: p.kb || 17, up: p.up || 6, heavy: true, ub: true }, c.pos);
      FX.shake(0.4); G.SFX.play('whoosh', 0.9);
    });
    G.SFX.play('zip', 0.8);
  };

  // pouso de super-herói: sobe alto e cai de punho no chão, onda de choque com rachaduras
  A.tkHeroLand = (c, p) => {
    const o = tgtOf(c, 16), mv = c.move;
    const S = c.pos.clone(), E = o ? inArena(o.pos.clone().setY(0).addScaledVector(dirTo(o.pos, S), 1.4), 1) : c.front(5, 0);
    E.y = 0;
    const up = p.up || 0.45, down = p.down || 0.25;
    pathMove(c, up + down, (u) => {
      if (u < up / (up + down)) { const k = G.E.out(u / (up / (up + down))); const q = S.clone().lerp(E, k * 0.5); q.y = S.y + (p.h || 7) * k; return q; }
      const k = G.E.in((u - up / (up + down)) / (down / (up + down))); const top = S.clone().lerp(E, 0.5).setY(S.y + (p.h || 7)); return top.lerp(E, k);
    }, { end: (f) => {
      A.face(f); if (!inMove(f, mv)) return;
      landHit(f, { r: p.r || 3.6, dmg: p.dmg || 44, kb: 12, up: 7, heavy: true, ub: true });
      FX.ring(f.pos.clone().setY(0.08), 0.5, (p.r || 3.6) * 1.6, 0.5, { color: 0xd8d0c0, alpha: 0.5 });
      groundWeb(f.pos.clone().setY(0.05), p.r || 3.6, 2.2);
      FX.shake(0.7); G.SFX.play('boom', 0.9);
    } });
    strand(() => handP(c, 'R'), S.clone().lerp(E, 0.5).setY(14), up, { w: 0.022 }); thwip(c, 'R');
  };

  // =====================================================================================
  // TRAJES: patas de ferro, simbionte, ecos de outras versões
  // =====================================================================================
  // patas mecânicas presas nas costas por t segundos (mesh fora do mundo: some no fim)
  function legsOn(c, t) {
    if (c._tkLegs) { c._tkLegs.until = Math.max(c._tkLegs.until, G.W.time + t); return c._tkLegs; }
    const g = mk('ironLegs'); g.position.set(0, 0.12, -0.16); c.rig.j.chest.add(g);
    const L = (c._tkLegs = { g, until: G.W.time + t, aim: null, aimK: 0, dome: 0 });
    const legs = part(g, 'legs') || [];
    ent(null, 999, (k, dt, e) => {
      if (c.state === 'dead' || G.W.time > L.until) return false;
      const tt = G.W.time;
      legs.forEach((lg, i) => {
        const s = i % 2 ? -1 : 1, ph = tt * 3 + i;
        const stab = L.aim && L.aimK > 0 ? Math.sin(L.aimK * Math.PI) : 0;
        if (lg.hip) { lg.hip.rotation.y = s * (0.6 + i * 0.15) * (1 - L.dome) + Math.sin(ph) * 0.06; lg.hip.rotation.x = -0.3 - stab * 1.1 + L.dome * 1.2; }
        if (lg.knee) lg.knee.rotation.x = 0.9 - stab * 0.9 + L.dome * 0.6 + Math.sin(ph * 1.3) * 0.05;
      });
      if (L.aimK > 0) L.aimK = Math.max(0, L.aimK - dt * 4);
    }, c, () => { c.rig.j.chest.remove(g); G.disposeObj(g); c._tkLegs = null; });
    G.SFX.play('clank', 0.7);
    return L;
  }
  A.tkIronLegs = (c, p) => {
    const L = legsOn(c, p.t || 3), mv = c.move, o = tgtOf(c, 6);
    for (let i = 0; i < (p.n || 4); i++) G.W.later(i * (p.gap || 0.14), () => {
      if (!inMove(c, mv)) return;
      L.aim = o; L.aimK = 1; G.SFX.play('clank', 0.5);
      for (const f of coneFoes(c, p.reach || 3.8, 0.9)) {
        const last = i === (p.n || 4) - 1;
        strike(c, f, { dmg: last ? p.fin || 24 : p.dmg || 10, kb: last ? 6 : 1, up: last ? p.up || 10 : 0.5, heavy: last, stun: 0.45 }, c.pos);
        FX.flash(chest(f), GOLD, 1, 0.08);
      }
    }, c);
  };
  // cúpula: as patas se fecham em volta, seguram dano e espetam quem chega perto
  A.tkLegDome = (c, p) => {
    const t = p.t || 4, L = legsOn(c, t + 0.2);
    L.dome = 1; G.W.later(t, () => { if (c._tkLegs) c._tkLegs.dome = 0; }, c);
    c.addBuff('shieldHp', t, { hp: p.hp || 170 });
    let cd = 0;
    ent(null, t, (k, dt) => {
      if (c.state === 'dead') return false;
      if ((cd -= dt) > 0) return;
      const f = foes(c).find((q) => flatD(q.pos, c.pos) < (p.r || 2.4));
      if (f) { cd = 0.55; strike(c, f, { dmg: p.dmg || 14, kb: 9, up: 2, stun: 0.4 }, c.pos); G.SFX.play('clank', 0.5); FX.flash(chest(f), GOLD, 0.8, 0.08); }
    }, c);
    say(c, 'cúpula de aço', 'heal');
  };
  // espinhos do simbionte: lanças negras saem do corpo em todas as direções
  const spikeG = new T.ConeGeometry(0.09, 1, 6); spikeG.translate(0, 0.5, 0); spikeG.userData.keep = true;
  const spikeM = new T.MeshStandardMaterial({ color: BLK, roughness: 0.25, metalness: 0.3 }); spikeM.userData.keep = true;
  A.tkSpikes = (c, p) => {
    const g = new T.Group(), n = low() ? 12 : 26, r = p.r || 3.6, sp = [];
    for (let i = 0; i < n; i++) { const m = new T.Mesh(spikeG, spikeM); const a = (i / n) * 6.283, el = G.rand(-0.35, 0.7); m.quaternion.setFromUnitVectors(Y, new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el))); m.scale.set(1, 0.01, 1); g.add(m); sp.push(m); }
    g.position.copy(chest(c));
    ent(g, 0.75, (k) => { g.position.copy(chest(c)); const s = k < 0.25 ? G.E.out(k / 0.25) : 1 - G.E.in((k - 0.25) / 0.75); for (const m of sp) { m.scale.y = Math.max(0.01, s * r * (0.7 + (m.id % 5) * 0.08)); m.scale.x = m.scale.z = 1 + s; } }, c);
    for (const f of nearFoes(c, c.pos, r)) strike(c, f, { dmg: p.dmg || 36, kb: 13, up: 4, heavy: true, stun: 0.5, venom: p.venom }, c.pos);
    FX.shake(0.4); G.SFX.play('umspike', 0.9); G.SFX.play('roar', 0.4);
  };
  // ecos do multiverso: três versões translúcidas suas, cada uma com um traje, atacam em sequência
  A.tkEchoes = (c, p) => {
    const o = tgtOf(c, 18); if (!o) return;
    const kinds = p.kinds || ['punk', 'noir', 'bio'];
    kinds.forEach((kd, i) => G.W.later(i * (p.gap || 0.32), () => {
      if (!alive(o) || c.state === 'dead') return;
      const g = mk('variantEcho', kd), erig = g.userData.rig, a = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z) + (i - 1) * 1.6 + Math.PI;
      const S = o.pos.clone().setY(0).add(new T.Vector3(Math.sin(a) * 5, 0, Math.cos(a) * 5)); inArena(S, 1);
      const E = o.pos.clone().setY(0), life = 0.75; let done = false;
      g.position.copy(S); g.rotation.y = Math.atan2(E.x - S.x, E.z - S.z);
      ent(g, life, (k) => {
        const u = G.E.out(Math.min(1, k / 0.45)); g.position.copy(S).lerp(E, u * 0.82); g.position.y = Math.sin(Math.PI * Math.min(1, k / 0.45)) * 1.2;
        g.traverse((m) => { if (m.material && m.material.transparent) m.material.opacity = 0.75 * inOut(k * life, life, 0.1, 0.25); });
        if (erig && erig.setPose) erig.setPose(k < 0.35 ? PO.twZip : k < 0.7 ? PO.twBioPunch : PO.twLandSoft || PO.twStance);
        if (!done && k > 0.45) {
          done = true; if (!alive(o)) return;
          const col = { punk: 0xff2d7a, noir: 0xd8d8d8, bio: YEL, ferro: GOLD, simbionte: 0x8a8aa0 }[kd] || WHITE;
          FX.flash(chest(o), col, 1.4, 0.12); FX.ring(chest(o), 0.2, 2.2, 0.3, { color: col, alpha: 0.7 });
          const q = { dmg: p.dmg || 20, kb: i === kinds.length - 1 ? 13 : 4, up: 3, stun: 0.5 };
          if (kd === 'bio') { q.para = 0.5; zap(chest(o).setY(9), chest(o), 0.05); }
          if (kd === 'noir') { q.blind = 2; q.slow = 2; FX.smoke(chest(o), 8, { spread: 0.8 }); }
          if (kd === 'punk') { q.kb = 15; G.SFX.play('boom', 0.6); }
          if (kd === 'simbionte') q.venom = 3;
          strike(c, o, q, g.position);
        }
      }, c);
      G.SFX.play('rift', 0.4);
    }, c));
  };

  // =====================================================================================
  // BIOELETRICIDADE
  // =====================================================================================
  // gancho trovejante: soco para cima carregado e um raio cai no alvo lá no alto
  A.tkThunderUp = (c, p) => {
    const mv = c.move, pt = c.front(1.2, 1.1);
    FX.flash(pt, YEL, 1.2, 0.12); zap(handP(c, 'R'), pt, 0.05);
    const f = foes(c).filter((q) => G.bodyDist(q, pt) < 1.4).sort((a, b) => G.bodyDist(a, pt) - G.bodyDist(b, pt))[0];
    if (!f) return;
    const res = strike(c, f, { dmg: p.dmg || 26, kb: 2, up: p.up || 13, stun: 0.8, para: 0.3 }, c.pos);
    if (!ok(res)) return;
    G.W.later(p.delay || 0.38, () => {
      if (!alive(f)) return;
      const top = chest(f).setY(f.pos.y + 14);
      zap(top, chest(f), 0.09); zap(top.clone().add(new T.Vector3(0.4, 0, 0.3)), chest(f), 0.05);
      FX.flash(chest(f), YEL, 2.2, 0.18); FX.shake(0.45); G.SFX.play('thunder', 0.8);
      strike(c, f, { dmg: p.bolt || 30, kb: 6, up: -10, heavy: true, ub: true, para: 0.5 }, top);
    }, c);
  };

  // =====================================================================================
  // FIOS (fios endurecidos, cortantes, incandescentes; clone; marionete parasita)
  // =====================================================================================
  A.tkHotRope = (c, p) => {
    const reach = p.reach || 7, ang = p.ang || 0.8, hand = p.hand || 'R';
    const g = new T.Group(), segN = 14, rope = [];
    const mat = new T.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < segN; i++) { const m = new T.Mesh(threadG, mat); m.frustumCulled = false; g.add(m); rope.push(m); }
    const life = 0.42;
    ent(g, life, (k) => {
      const h = handP(c, hand), sw = G.lerp(-ang * 1.4, ang * 1.4, G.E.io(Math.min(1, k * 1.5)));
      const dir = c.fwdV.applyAxisAngle(Y, sw);
      let prev = h;
      for (let i = 0; i < segN; i++) {
        const u = (i + 1) / segN, q = h.clone().addScaledVector(dir.clone().applyAxisAngle(Y, -0.25 * u * Math.sign(sw)), reach * u); q.y = h.y + Math.sin(u * Math.PI) * 0.6 - u * 0.9;
        const m = rope[i]; const l = prev.distanceTo(q); m.position.copy(prev).add(q).multiplyScalar(0.5); m.lookAt(q); m.scale.set(0.05, 0.05, l); prev = q;
        if (!low() && Math.random() < 0.15) FX.flame(q, 1, { size: 0.3, spread: 0.1 });
      }
      mat.opacity = 1 - Math.max(0, (k - 0.7) / 0.3);
    }, c);
    for (const f of coneFoes(c, reach, ang)) strike(c, f, { dmg: p.dmg || 34, kb: 9, up: 2, stun: 0.45, burn: 2.5, burnDps: 9 }, c.pos);
    G.SFX.play('fire', 0.6); G.SFX.play('slash', 0.7);
  };
  // fio divino: dezenas de fios trançados viram uma lança que atravessa a linha
  A.tkBraid = (c, p) => {
    const len = p.len || 13, at = handP(c, 'R'), d = c.fwdV, end = at.clone().addScaledVector(d, len);
    const n = low() ? 6 : 12;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; const off = new T.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(0.5).applyAxisAngle(Y, c.yaw); strand(fingerP(c, i % 2 ? 'L' : 'R', i % 5).add(off), end, 0.4, { w: 0.012, color: WHITE }); }
    strand(at, end, 0.45, { w: 0.09, color: WHITE });
    FX.streak(at, d.clone(), len, { color: WHITE, speed: 1, life: 0.25 });
    for (const f of foes(c)) {
      const rel = tv.copy(f.pos).sub(c.pos).setY(0), al = rel.dot(d); if (al < 0 || al > len + 0.6) continue;
      if (rel.addScaledVector(d, -al).length() > 1.2) continue;
      strike(c, f, { dmg: p.dmg || 52, kb: 14, up: 3, heavy: true, ub: true, stun: 0.6 }, c.pos);
      FX.flash(chest(f), WHITE, 1.5, 0.1);
    }
    FX.shake(0.35); G.SFX.play('slash', 0.9); G.SFX.play('zip', 0.6);
  };
  // fio parasita total: o alvo é obrigado a socar a si mesmo
  A.tkSelfStrike = (c, p) => {
    const o = tgtOf(c, p.range || 12); if (!o) return;
    const t = p.t || 1.4;
    for (let i = 0; i < 5; i++) strand(() => fingerP(c, 'R', i), () => o.rig.jointPos(['handR', 'handL', 'footR', 'footL', 'head'][i]), t, { w: 0.006, color: WHITE, alpha: 0.7 });
    if (o.inv > 0 || o.hidden) return;
    hold(o, t);
    const B = (G.BASIC && G.BASIC[o.el]) || [];
    for (let i = 0; i < (p.n || 2); i++) G.W.later(0.25 + i * 0.5, () => {
      if (!alive(o)) return;
      const bm = B[i % Math.max(1, B.length)]; if (bm && bm.clip && !o.boss) o.anim.play(bm.clip, { fade: 0.05 });
      G.hit(o, { src: c, dmg: p.dmg || 22, kb: 3, up: 1, stun: t - 0.2, el: EL, ub: true, dir: o.fwdV.multiplyScalar(-1) });
      say(o, 'contra si mesmo', 'miss');
    }, c);
    G.SFX.play('sense', 0.6);
  };
  // cura costurando: fios fecham as feridas
  A.tkSuture = (c, p) => {
    A.heal(c, { hp: p.hp || 60 });
    if (p.armor) c.addBuff('armor', p.armorT || 4, { val: p.armor });
    if (p.cleanse) { c.rootT = 0; c.slowT = 0; for (const k of ['webRoot', 'webSlow', 'wVenom', 'burn', 'chill']) if (c.buffs[k]) c.buffs[k].t = 0; }
    if (p.hot) c.addBuff('tkRegen', p.hotT || 5, { acc: 0, tick: (f, dt, b) => { b.acc += dt; if (b.acc >= 0.5) { b.acc = 0; const h = p.hot * 0.5; f.hp = Math.min(f.maxHp, f.hp + h); FX.glow(chest(f), 2, { color: p.col || WHITE, size: 0.1, speed: 1 }); } } });
    const n = low() ? 4 : 9;
    for (let i = 0; i < n; i++) { const a = chest(c).add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(-0.5, 0.6), G.rand(-0.2, 0.2))); const b = a.clone().add(new T.Vector3(G.rand(-0.2, 0.2), 0.06, G.rand(-0.2, 0.2))); strand(a, b, 0.9, { w: 0.006, color: p.col || WHITE }); }
  };

  // =====================================================================================
  // MINIONS: marionetes, clone de fios e soldados (todos guiados por fios a partir das mãos do dono)
  // =====================================================================================
  const KIND = {
    gralha: { hp: 1, spd: 7.5, reach: 2.0, cd: 0.9, dmg: 9, venom: 3, size: 1, fly: 0.6, life: 10 },
    clone: { spd: 7, reach: 1.6, cd: 0.8, dmg: 8, size: 1, life: 8 },
    soldado: { spd: 6.5, reach: 1.5, cd: 0.9, dmg: 9, size: 0.95, life: 10 },
    pai: { spd: 9, reach: 1.8, cd: 0.7, dmg: 14, size: 1, fly: 0.3, life: 6 },
    mae: { spd: 9, reach: 1.8, cd: 0.7, dmg: 14, size: 1, fly: 0.3, life: 6 },
    rei: { spd: 5, reach: 0, cd: 9, dmg: 0, size: 1.05, fly: 0.2, life: 8, idle: true },
  };
  class Minion {
    constructor(o) {
      Object.assign(this, { kind: 'soldado' }, KIND[o.kind] || KIND.soldado, o);
      this.mesh = o.mesh || (this.kind === 'clone' ? mk('stand') : mk('puppet', this.kind, { tint: o.tint }));
      if (this.size !== 1) this.mesh.scale.multiplyScalar(this.size);
      this.pos = inArena(this.at.clone().setY(0), 1); this.yaw = this.yaw != null ? this.yaw : this.owner.yaw;
      this.t = 0; this.acd = 0.2 + Math.random() * 0.4; this.swing = 0; this.walk = 0; this.ph = Math.random() * 6; this.st = 'rise'; this.k = 0;
      this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
      if (!this.noThread) { this.th = thread(this.kind === 'clone' ? BLUE : CHAK, this.kind === 'clone' ? 0.012 : 0.007, 0.6); this.mesh.parent; }
      this.tkMinion = true; this.slotHand = this.slotHand || (Math.random() < 0.5 ? 'L' : 'R'); this.finger = this.finger != null ? this.finger : (Math.random() * 5) | 0;
      if (this.th) G.W.scene.add(this.th.mesh);
      FX.glow(this.pos.clone().setY(1), low() ? 3 : 8, { color: CHAK, size: 0.12, speed: 2 });
    }
    cleanup() { if (this.th) { G.W.scene.remove(this.th.mesh); this.th.mat.dispose(); } }
    collapse() { if (this.st === 'fall') return; this.st = 'fall'; this.k = 0; G.SFX.play('clatter', 0.4); }
    update(dt) {
      this.t += dt;
      const c = this.owner, m = this.mesh, P = m.userData.parts || {};
      if (c.state === 'dead' || this.t > this.life || !live()) this.collapse();
      this.swing = Math.max(0, this.swing - dt * 3.4);
      if (this.st === 'rise') { this.k += dt / 0.35; if (this.k >= 1) this.st = 'fight'; }
      else if (this.st === 'fall') { this.k += dt / 0.5; m.rotation.x = -1.4 * G.E.in(Math.min(1, this.k)); m.position.y = Math.max(0, m.position.y - dt * 4); if (this.k >= 1) return false; }
      else if (!this.idle) this.think(dt);
      const hov = (this.fly || 0) * (1 + Math.sin(this.t * 3 + this.ph) * 0.25);
      if (this.st !== 'fall') { m.position.set(this.pos.x, hov + Math.abs(Math.sin(this.ph)) * 0.06 * this.walk, this.pos.z); m.rotation.y += G.angDiff(m.rotation.y, this.yaw) * Math.min(1, dt * 12); m.rotation.x = this.walk * 0.12 + (this.swing > 0 ? Math.sin((1 - this.swing) * Math.PI) * 0.3 : 0); m.rotation.z = Math.sin(this.t * 7 + this.ph) * 0.04; }
      const sw = Math.sin(this.ph) * 0.6 * this.walk;
      rotX(P.legL, sw); rotX(P.legR, -sw); rotX(P.armL, -sw * 0.5);
      const u = 1 - this.swing, atk = this.swing > 0 ? (u < 0.35 ? -2.4 * (u / 0.35) : -2.4 + 2.9 * ((u - 0.35) / 0.65)) : sw * 0.5;
      rotX(P.armR, atk); if (P.arms) P.arms.forEach((a, i) => { if (a) a.rotation.x = atk * (i % 2 ? 0.8 : 1) + Math.sin(this.t * 5 + i) * 0.15; });
      if (P.jaw) P.jaw.rotation.x = 0.15 + Math.max(0, Math.sin(this.t * 9)) * 0.25 * (this.swing > 0 ? 1 : 0.2);
      if (P.head) P.head.rotation.y = Math.sin(this.t * 1.7 + this.ph) * 0.3;
      if (m.userData.update) m.userData.update(dt, this.t);
      if (this.th) this.th.set(fingerP(c, this.slotHand, this.finger), anchorP(m));
      return true;
    }
    think(dt) {
      const c = this.owner, fs = foes(c);
      this.acd -= dt; this.walk = Math.max(0, this.walk - dt * 4);
      const o = this.tgt && fs.includes(this.tgt) && alive(this.tgt) ? this.tgt : fs.slice().sort((a, b) => flatD(a.pos, this.pos) - flatD(b.pos, this.pos))[0];
      this.tgt = o;
      if (!o) { this.stepTo(c.pos.clone().addScaledVector(c.rightV, (this.slot || 1) * 1.5), dt, 1.2, true); return; }
      const d = flatD(o.pos, this.pos), dir = dirTo(this.pos, o.pos);
      this.yaw = Math.atan2(dir.x, dir.z);
      // espalha em volta do alvo (não empilha)
      const ring = this.ringA != null ? o.pos.clone().setY(0).add(new T.Vector3(Math.sin(this.ringA), 0, Math.cos(this.ringA)).multiplyScalar(this.reach * 0.8)) : o.pos;
      if (d > this.reach * 0.95) this.stepTo(ring, dt, this.ringA != null ? 0.2 : this.reach * 0.8);
      else if (this.acd <= 0) this.attack(o);
    }
    stepTo(p, dt, stop, face) {
      const d = flatD(p, this.pos); if (d <= stop) return;
      const dir = dirTo(this.pos, p); this.pos.addScaledVector(dir, Math.min(d - stop, this.spd * dt)); inArena(this.pos);
      this.ph += dt * this.spd * 1.6; this.walk = 1;
      if (face) this.yaw = Math.atan2(dir.x, dir.z);
    }
    attack(o) {
      this.acd = this.cd * G.rand(0.85, 1.2); this.swing = 1;
      G.W.later(0.14, () => {
        if (this.dead || this.st !== 'fight' || !alive(o) || flatD(o.pos, this.pos) > this.reach + 0.6) return;
        // vários minions no mesmo alvo: no máximo um acerto a cada 'gate' segundos (exércitos não derretem a vida)
        if (this.gate) { if ((o._tkGate || 0) > G.W.time) return; o._tkGate = G.W.time + this.gate; }
        const r = strike(this.owner, o, { dmg: this.dmg, kb: this.kb || 3, up: 1, stun: 0.35, venom: this.venom, venomDps: 8 }, this.pos);
        if (ok(r)) { FX.flash(chest(o), this.kind === 'clone' ? BLUE : 0xffffff, 0.7, 0.07); G.SFX.play(this.kind === 'clone' ? 'hit' : 'slash', 0.35); }
      }, this.owner);
    }
  }
  G.TeiaMinion = Minion;
  const minionsOf = (c, kind) => G.W.ents.filter((e) => e.tkMinion && e.owner === c && !e.dead && e.st !== 'fall' && (!kind || e.kind === kind));
  A.tkPuppet = (c, p) => {
    const kind = p.kind || 'gralha';
    for (const old of minionsOf(c, kind)) old.collapse();
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const at = c.pos.clone().addScaledVector(c.rightV, (i - (n - 1) / 2) * 1.6 + (n === 1 ? 1.3 : 0)).addScaledVector(c.fwdV, 0.9);
      G.W.add(new Minion({ kind, owner: c, at, life: p.life, dmg: p.dmg, slot: i + 1, slotHand: i % 2 ? 'L' : 'R', finger: i % 5 }));
    }
    for (const s of ['L', 'R']) for (let i = 0; i < 5; i++) FX.glow(fingerP(c, s, i), 1, { color: CHAK, size: 0.06, speed: 0.6 });
    G.SFX.play('clatter', 0.6); G.SFX.play('thwip', 0.4);
  };
  // exército de marionetes (10 ou 100): sobem em fileiras à sua frente e avançam em ondas
  // exército grande: uma malha instanciada só; cada soldado é um ponto que anda, cerca e golpeia
  function bigArmy(c, p, n) {
    const g = mk('soldierArmy', n, { tints: [0xb84a3a, 0x3a5ab8, 0x3aa86a, 0xc8a43a, 0x8a4ab8, 0xd8d8d0] }), set = g.userData.set, cols = p.cols || 10, life = p.life || 9;
    const o0 = tgtOf(c, 40), U = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols), col = i % cols;
      U.push({ p: inArena(c.pos.clone().addScaledVector(c.rightV, (col - (cols - 1) / 2) * 1.2).addScaledVector(c.fwdV, 1.6 + row * 1.1).setY(0), 1), yaw: c.yaw, rise: -row * (p.rowGap || 0.08), ringA: (i / n) * 6.283, rr: 1.1 + (i % 3) * 0.9, acd: 0.6 + Math.random(), sw: 0, ph: Math.random() * 6 });
    }
    const ths = []; for (let i = 0; i < 10; i++) { const th = thread(CHAK, 0.006, 0.5); G.W.scene.add(th.mesh); ths.push(th); }
    ent(g, life + 0.6, (k, dt, e) => {
      const t = e.age, fs = foes(c), dying = t > life || c.state === 'dead';
      for (let i = 0; i < n; i++) {
        const u = U[i]; u.rise += dt;
        let y = u.rise < 0 ? -3 : u.rise < 0.4 ? -1.9 * (1 - G.E.out(u.rise / 0.4)) : 0;
        if (dying) y = -1.9 * G.E.in(clamp01((t - life) / 0.5));
        const o = fs.includes(o0) && alive(o0) ? o0 : fs[0];
        if (o && u.rise > 0.4 && !dying) {
          const want = o.pos.clone().setY(0).add(new T.Vector3(Math.sin(u.ringA), 0, Math.cos(u.ringA)).multiplyScalar(u.rr)), d = flatD(want, u.p);
          if (d > 0.15) { const dir = dirTo(u.p, want); u.p.addScaledVector(dir, Math.min(d, (p.spd || 7) * dt)); }
          u.yaw = Math.atan2(o.pos.x - u.p.x, o.pos.z - u.p.z);
          if ((u.acd -= dt) <= 0 && flatD(o.pos, u.p) < u.rr + 0.6) {
            u.acd = 1.1 + Math.random() * 0.6; u.sw = 1;
            if ((o._tkGate || 0) <= G.W.time) { o._tkGate = G.W.time + (p.gate || 0.16); strike(c, o, { dmg: p.dmg || 5, kb: 1, stun: 0.3 }, u.p); }
          }
        }
        u.sw = Math.max(0, u.sw - dt * 4);
        set(i, u.p.x, y + Math.abs(Math.sin(t * 7 + u.ph)) * 0.05, u.p.z, u.yaw + Math.sin(u.sw * Math.PI) * 0.4, 1);
      }
      ths.forEach((th, i) => { const u = U[i * Math.floor(n / 10)]; th.set(fingerP(c, i < 5 ? 'L' : 'R', i % 5), u.p.clone().setY(1.7)); th.mat.opacity = dying ? 0 : 0.5; });
    }, c, () => { for (const th of ths) { G.W.scene.remove(th.mesh); th.mat.dispose(); } });
  }
  A.tkArmy = (c, p) => {
    for (const old of minionsOf(c, 'soldado')) old.collapse();
    if ((p.n || 10) > 12 && G.TeiaV && G.TeiaV.soldierArmy) {
      bigArmy(c, p, low() ? Math.min(p.n, p.lowN || 40) : p.n);
      FX.ring(c.pos.clone().setY(0.1), 0.5, 9, 0.7, { color: CHAK, alpha: 0.6 }); FX.shake(0.4); G.SFX.play('clatter', 1); G.SFX.play('super', 0.6);
      say(c, 'DESFILE DAS CEM', 'web'); return;
    }
    const n = low() ? Math.min(p.n || 10, p.lowN || 24) : p.n || 10, cols = p.cols || 5, tints = [0xb84a3a, 0x3a5ab8, 0x3aa86a, 0xc8a43a, 0x8a4ab8, 0xd8d8d0];
    const o = tgtOf(c, 40);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols), col = i % cols;
      const at = c.pos.clone().addScaledVector(c.rightV, (col - (cols - 1) / 2) * 1.3).addScaledVector(c.fwdV, 1.4 + row * 1.2);
      G.W.later(row * (p.rowGap || 0.06), () => {
        if (c.state === 'dead') return;
        const mm = new Minion({ kind: 'soldado', owner: c, at, life: (p.life || 10) - row * 0.02, dmg: p.dmg || 9, tint: tints[i % tints.length], slotHand: col < cols / 2 ? 'L' : 'R', finger: i % 5, noThread: n > 30 && i % 4 !== 0, ringA: (i / n) * 6.283, tgt: o, yaw: c.yaw, gate: p.gate || 0.25 });
        mm.acd = 0.6 + row * 0.05; G.W.add(mm);
      }, c);
    }
    FX.ring(c.pos.clone().setY(0.1), 0.5, 7, 0.6, { color: CHAK, alpha: 0.6 }); FX.shake(0.3); G.SFX.play('clatter', 0.9); G.SFX.play('super', 0.5);
    say(c, n >= 50 ? 'DESFILE DAS CEM' : 'DEZ MARIONETES', 'web');
  };
  // caixão: a marionete-caixa surge atrás do alvo, abre e o engole; se a gralha estiver em campo, as lâminas atravessam
  A.tkCoffin = (c, p) => {
    const o = tgtOf(c, p.range || 14); if (!o) return;
    const g = mk('puppet', 'besouro'), back = o.pos.clone().setY(0).addScaledVector(dirTo(c.pos, o.pos), 0.9), life = (p.t || 2.2) + 0.9;
    g.position.copy(back); g.rotation.y = Math.atan2(o.pos.x - back.x, o.pos.z - back.z);
    const lidL = part(g, 'lidL'), lidR = part(g, 'lidR'), th = thread(CHAK, 0.008, 0.6); G.W.scene.add(th.mesh);
    let got = false, done = false;
    ent(g, life, (k, dt, e) => {
      const t = e.age, open = t < 0.35 ? t / 0.35 : t < 0.55 ? 1 : got ? Math.max(0, 1 - (t - 0.55) / 0.15) : Math.max(0, 1 - (t - 0.55) / 0.3);
      if (g.userData.setOpen) g.userData.setOpen(open); else { if (lidL) lidL.rotation.y = -1.4 * open; if (lidR) lidR.rotation.y = 1.4 * open; }
      th.set(fingerP(c, 'L', 2), anchorP(g));
      if (!got && t > 0.5 && alive(o) && flatD(o.pos, back) < 2.4 && o.inv <= 0 && !o.hidden) {
        got = true; hold(o, p.t || 2.2); G.SFX.play('clank', 0.8); say(o, 'preso no caixão', 'miss');
      }
      if (got && alive(o) && t < life - 0.5) { o.pos.lerp(tv.copy(back).setY(0), Math.min(1, dt * 12)); o.vel.set(0, 0, 0); if (o.rig.group) o.rig.group.visible = t < 0.6; }
      if (got && !done && t > life - 0.6) {
        done = true; if (o.rig.group) o.rig.group.visible = true;
        const gr = minionsOf(c, 'gralha')[0];
        if (gr) { gr.pos.copy(back).addScaledVector(dirTo(back, c.pos), 1.2); gr.swing = 1; for (let i = 0; i < 4; i++) FX.streak(anchorP(gr.mesh), anchorP(g).sub(anchorP(gr.mesh)), 1.5, { color: 0xd8d8e0, life: 0.2 }); }
        strike(c, o, { dmg: gr ? p.combo || 62 : p.dmg || 38, kb: 10, up: 6, heavy: true, ub: true, venom: gr ? 4 : 0, venomDps: 10 }, back);
        FX.flash(chest(o), 0xffffff, 1.5, 0.12); FX.shake(0.5); G.SFX.play('slash', 0.9);
      }
    }, c, () => { G.W.scene.remove(th.mesh); th.mat.dispose(); if (o.rig.group) o.rig.group.visible = true; });
    G.SFX.play('clatter', 0.7);
  };
  // lagarto-escudo: marionete que abre o casco na sua frente e segura tudo
  A.tkShieldPuppet = (c, p) => {
    const g = mk('puppet', 'lagarto'), pos = c.front(p.dist || 1.6, 0).setY(0), shell = part(g, 'shell');
    const w = p.w || 2.6, h = p.h || 2.2;
    const s = new G.Solid({ mesh: g, owner: c, pos, yaw: c.yaw, hx: w / 2, hz: 0.5, h, hp: p.hp || 260, life: p.t || 5, riseT: 0.2, wall: true, el: EL });
    const up0 = s.update.bind(s), th = thread(CHAK, 0.008, 0.6); G.W.scene.add(th.mesh);
    s.update = (dt, w2) => { const r = up0(dt, w2); const op = clamp01(s.t / 0.4) * (s.t > s.life ? 0 : 1); if (g.userData.setOpen) g.userData.setOpen(op); else if (shell) shell.rotation.x = -1.2 * op; th.set(fingerP(c, 'R', 1), anchorP(g)); return r; };
    s.cleanup = () => { G.W.scene.remove(th.mesh); th.mat.dispose(); };
    G.W.add(s); G.SFX.play('clank', 0.8);
  };
  // casca do escorpião: você entra na marionete corcunda; armadura alta e a cauda pica sozinha
  A.tkScorpShell = (c, p) => {
    const t = p.t || 6, g = mk('puppet', 'escorpiao'), tail = part(g, 'tail') || [], sting = part(g, 'sting');
    let acd = 0.3, stab = 0, tgt = null;
    c.addBuff('armor', t, { val: p.armor || 0.5 }); c.addBuff('speed', t, { mult: 0.85 });
    if (c.rig.setFade) c.rig.setFade(0.25);
    ent(g, t, (k, dt) => {
      if (c.state === 'dead') return false;
      g.position.set(c.pos.x, c.pos.y, c.pos.z); g.rotation.y = c.yaw;
      acd -= dt; stab = Math.max(0, stab - dt * 3);
      if (acd <= 0) { tgt = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.r || 5)).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0]; if (tgt) { acd = p.gap || 0.85; stab = 1; G.W.later(0.12, () => { if (alive(tgt) && flatD(tgt.pos, c.pos) < (p.r || 5) + 0.5) { strike(c, tgt, { dmg: p.dmg || 14, kb: 4, up: 1, stun: 0.35, venom: 3, venomDps: 10 }, c.pos); if (sting) FX.flash(sting.getWorldPosition(new T.Vector3()), 0x8cff5a, 0.8, 0.08); } }, c); } }
      const s2 = Math.sin(stab * Math.PI);
      tail.forEach((sg, i) => { if (sg) sg.rotation.x = -0.35 - s2 * 0.35 + Math.sin(G.W.time * 2 + i) * 0.05; });
      if (tgt && stab > 0) g.rotation.y = c.yaw + G.angDiff(c.yaw, Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z)) * s2;
    }, c, () => { if (c.rig.setFade) c.rig.setFade(1); });
    G.SFX.play('clank', 0.8); say(c, 'casca do escorpião', 'heal');
  };
  // rei de areia férrea: a marionete do governante ergue areia de ferro em espinhos e depois em chuva
  A.tkKingSand = (c, p) => {
    const o = tgtOf(c, 18), king = new Minion({ kind: 'rei', owner: c, at: c.pos.clone().addScaledVector(c.rightV, 1.4).addScaledVector(c.fwdV, 0.4), life: p.t || 3.2, slotHand: 'L', finger: 2 });
    G.W.add(king);
    const sand = mk('ironSand', low() ? 160 : 420), setS = sand.userData.setShape || (() => {});
    const at = o ? o.pos.clone().setY(0) : c.front(6, 0).setY(0);
    sand.position.copy(at); const life = p.t || 3.2; let hitA = new Set(), hitB = new Set();
    ent(sand, life, (k, dt, e) => {
      const t = e.age;
      if (t < 1.1) { const u = t / 1.1; setS(u, 'spikes'); if (u > 0.35) for (const f of nearFoes(c, at, 2.6)) if (!hitA.has(f)) { hitA.add(f); strike(c, f, { dmg: p.dmg || 30, kb: 4, up: 8, stun: 0.6, ub: true }, at); } }
      else if (t < 1.6) { setS(1 - (t - 1.1) / 0.5, 'spikes'); sand.position.y = 3.5 * G.E.out((t - 1.1) / 0.5); }
      else { setS(0, 'cloud'); sand.position.y = 3.5 * (1 - G.E.in(clamp01((t - 1.6) / (life - 1.6)))); if (((t * 10) | 0) % 3 === 0) for (const f of nearFoes(c, at, 3.4)) { const n = hitB.size; if ((f._tkSand || 0) < G.W.time) { f._tkSand = G.W.time + 0.3; strike(c, f, { dmg: p.rain || 7, kb: 0.5, stun: 0.25, slow: 0.6 }, at.clone().setY(5)); hitB.add(f); } } }
    }, c, () => { if (sand.userData.dispose) sand.userData.dispose(); });
    G.SFX.play('rumble', 0.7); G.SFX.play('clatter', 0.5);
  };
  // pai e mãe: o casal de marionetes voa dos dois lados, prende e crava as lâminas
  A.tkParents = (c, p) => {
    const o = tgtOf(c, p.range || 14); if (!o) return;
    const t = p.t || 1.4, toO = dirTo(c.pos, o.pos), side = new T.Vector3(-toO.z, 0, toO.x);
    const mm = ['pai', 'mae'].map((kd, i) => { const s = i ? -1 : 1; const m = new Minion({ kind: kd, owner: c, at: c.pos.clone().addScaledVector(side, s * 1.2), life: t + 1.2, idle: true, slotHand: i ? 'L' : 'R', finger: 2 }); G.W.add(m); return m; });
    const mv = c.move; let grabbed = false;
    ent(null, t + 0.9, (k, dt, e) => {
      if (!alive(o)) return false;
      const a = e.age;
      mm.forEach((m, i) => {
        const s = i ? -1 : 1, aim = o.pos.clone().setY(0).addScaledVector(side, s * 0.75);
        if (a < 0.4) m.pos.lerp(aim, Math.min(1, dt * 9)); else m.pos.copy(aim);
        m.yaw = Math.atan2(o.pos.x - m.pos.x, o.pos.z - m.pos.z); m.walk = a < 0.4 ? 1 : 0;
      });
      if (!grabbed && a > 0.4) { grabbed = true; if (o.inv <= 0 && !o.hidden) { hold(o, t); strike(c, o, { dmg: p.grab || 12, kb: 0, stun: t }, c.pos); G.SFX.play('clank', 0.8); } }
      if (grabbed && a > t - 0.1 && !e.fin) { e.fin = true; mm.forEach((m) => (m.swing = 1)); strike(c, o, { dmg: p.dmg || 46, kb: 12, up: 5, heavy: true, ub: true, venom: 3 }, c.pos); FX.flash(chest(o), 0xffffff, 1.6, 0.12); FX.shake(0.5); G.SFX.play('slash', 1); }
    }, c);
  };
  // corpo-marionete: núcleo no peito, cabos que chicoteiam e chamas nas palmas
  A.tkSelfPuppet = (c, p) => {
    const t = p.t || 8, kit = mk('selfPuppetParts');
    // peças do corpo: objeto { attach, detach } ou, na falta, um grupo preso ao peito
    let att = kit;
    if (kit.isObject3D) { const g = kit; c.rig.j.chest.add(g); att = { detach() { c.rig.j.chest.remove(g); G.disposeObj(g); } }; }
    else if (kit.attach) kit.attach(c.rig);
    c.addBuff('speed', t, { mult: p.spd || 1.2 });
    let acd = 0.4;
    // jato de chamas das palmas ao ativar
    for (const f of coneFoes(c, 7, 0.35)) strike(c, f, { dmg: p.fire || 26, kb: 8, up: 2, burn: 2.5, burnDps: 10 }, c.pos);
    for (const s of ['L', 'R']) FX.flame(handP(c, s), low() ? 10 : 26, { dir: c.fwdV.multiplyScalar(14), spread: 0.25, size: 0.6 });
    G.SFX.play('fire', 0.9);
    ent(null, t, (k, dt) => {
      if (c.state === 'dead') return false;
      if ((acd -= dt) > 0) return;
      const f = foes(c).filter((q) => flatD(q.pos, c.pos) < (p.r || 6.5)).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0];
      if (!f) return;
      acd = p.gap || 0.7;
      strand(() => chest(c), () => chest(f), 0.25, { w: 0.03, color: 0x40404a });
      strike(c, f, { dmg: p.dmg || 11, kb: 3, up: 1, stun: 0.3 }, c.pos); G.SFX.play('slash', 0.4);
    }, c, () => att.detach && att.detach());
    say(c, 'corpo-marionete', 'heal');
  };

  // =====================================================================================
  // ESPECTRO DE FIOS (um lutador espectral feito de linha)
  // =====================================================================================
  function standOn(c, life) {
    if (c._tkStand && !c._tkStand.dead) { c._tkStand.life = Math.max(c._tkStand.life, c._tkStand.age + life); return c._tkStand; }
    const g = mk('stand'), srig = g.userData.rig;
    if (srig && srig.setPose) srig.setPose(PO.twStance);
    const S = (c._tkStand = ent(g, life, (k, dt, e) => {
      if (c.state === 'dead') return false;
      e.rush = Math.max(0, (e.rush || 0) - dt);
      const home = c.pos.clone().addScaledVector(c.rightV, 0.6).addScaledVector(c.fwdV, -0.45).setY(c.pos.y + 0.35);
      const want = e.go || home;
      g.position.lerp(want, Math.min(1, dt * (e.go ? 14 : 8)));
      g.rotation.y += G.angDiff(g.rotation.y, e.face != null ? e.face : c.yaw) * Math.min(1, dt * 12);
      const P = g.userData.parts || {}, f = inOut(e.age, e.life, 0.2, 0.3);
      g.scale.setScalar(Math.max(0.01, f));
      if (e.rush > 0) { const r = G.W.time * 30; rotX(P.armR, -1.5 + Math.sin(r) * 0.5); rotX(P.armL, -1.5 + Math.sin(r + 1.6) * 0.5); rotX(P.foreR, -0.3 - Math.max(0, Math.cos(r)) * 0.5); rotX(P.foreL, -0.3 - Math.max(0, Math.cos(r + 1.6)) * 0.5); }
      else { rotX(P.armR, -0.25 + Math.sin(e.age * 2) * 0.06); rotX(P.armL, -0.25 + Math.cos(e.age * 2) * 0.06); rotX(P.foreR, -0.6); rotX(P.foreL, -0.6); }
      if (e.punch > 0) { e.punch -= dt; const u = 1 - e.punch / 0.25; rotX(P.armR, -1.6 * Math.sin(Math.PI * Math.min(1, u * 1.4))); rotX(P.foreR, -0.1); }
      if (g.userData.update) g.userData.update(dt, e.age);
      if (g.userData.setTether) g.userData.setTether(handP(c, 'R'));
    }, c, () => { c._tkStand = null; }));
    G.SFX.play('sense', 0.5);
    return S;
  }
  // rajada do espectro: vai até o alvo (até ~10 m) preso ao seu fio e solta uma enxurrada de socos
  A.tkStandRush = (c, p) => {
    const o = tgtOf(c, p.range || 11), dur = p.t || 1.3, st = standOn(c, dur + 0.9), mv = c.move;
    if (!o) { st.rush = dur; return; }
    const n = p.n || 14;
    st.go = null;
    ent(null, dur + 0.6, (k, dt, e) => {
      if (!alive(o) || (p.inMove !== false && !inMove(c, mv) && e.age < dur)) { st.go = null; st.face = null; return false; }
      const d = dirTo(o.pos, c.pos); st.go = o.pos.clone().addScaledVector(d, 1.0).setY(o.pos.y + 0.3); st.face = Math.atan2(-d.x, -d.z); st.rush = 0.1;
      if ((e.i || 0) >= n || e.age > dur + 0.5) { st.go = null; st.face = null; return false; }
      if (!e.arrived) { if (anchorP(st.mesh).distanceTo(chest(o)) < 2.4 || e.age > 0.35) e.arrived = true; else return; }
      e.acc = (e.acc || 0) + dt;
      while (e.acc > dur / n && (e.i || 0) < n) {
        e.acc -= dur / n; e.i = (e.i || 0) + 1;
        const last = e.i === n;
        if (anchorP(st.mesh).distanceTo(chest(o)) < 2.6) {
          strike(c, o, { dmg: last ? p.fin || 26 : p.dmg || 4, kb: last ? 15 : 0.6, up: last ? 4 : 0, heavy: last, stun: last ? 0.6 : 0.3, ub: !!p.ub }, st.mesh.position);
          FX.glow(chest(o).add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(-0.3, 0.3), G.rand(-0.3, 0.3))), 1, { color: BLUE, size: 0.18, speed: 2, life: 0.2 });
          if (e.i % 3 === 0) G.SFX.play('hit', 0.35);
        }
        if (e.i % 4 === 1) FX.text(st.mesh.position.clone().setY(st.mesh.position.y + 2.4), p.cry || 'DESATA!', 'web');
      }
    }, c);
  };
  // soco de linha longa: o espectro se desenrola até o alvo e acerta um único soco pesado
  A.tkStandReach = (c, p) => {
    const o = tgtOf(c, p.range || 15), st = standOn(c, 1.4); if (!o) return;
    st.punch = 0.25; const at = o.pos.clone().addScaledVector(dirTo(o.pos, c.pos), 1).setY(o.pos.y + 0.3);
    st.go = at; st.face = Math.atan2(o.pos.x - at.x, o.pos.z - at.z);
    G.W.later(0.18, () => { if (!alive(o)) return; strike(c, o, { dmg: p.dmg || 38, kb: 13, up: 4, heavy: true, ub: true, stun: 0.6 }, at); FX.flash(chest(o), BLUE, 1.6, 0.1); FX.shake(0.4); G.SFX.play('heavy', 0.8); }, c);
    G.W.later(0.55, () => { if (c._tkStand) { c._tkStand.go = null; c._tkStand.face = null; } }, c);
    G.SFX.play('zip', 0.7);
  };
  // corpo desfiado: o corpo vira linha; golpes atravessam
  A.tkUnravel = (c, p) => {
    const t = p.t || 2.8;
    c.addBuff('tkUnravel', t, { fx: 0, tick: (f, dt, b) => { if ((b.fx -= dt) <= 0) { b.fx = low() ? 0.12 : 0.05; const a = chest(f).add(new T.Vector3(G.rand(-0.4, 0.4), G.rand(-0.9, 0.7), G.rand(-0.4, 0.4))); strand(a, a.clone().add(new T.Vector3(G.rand(-0.6, 0.6), G.rand(-0.3, 0.3), G.rand(-0.6, 0.6))), 0.35, { w: 0.006, color: BLUE }); } if (f.rig.setFade) f.rig.setFade(0.35); }, end: (f) => { if (f.rig.setFade) f.rig.setFade(1); } });
    c.addBuff('speed', t, { mult: p.spd || 1.35 });
    say(c, 'desfiado', 'heal'); G.SFX.play('sense', 0.6);
  };
  // fio-sentinela: um anel de linha no chão; quem entra leva o soco do espectro e fica amarrado
  A.tkSentinel = (c, p) => {
    const t = p.t || 8, R = p.r || 5.5, ring = new T.Mesh(new T.TorusGeometry(R, 0.015, 4, 64), new T.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.6 }));
    ring.rotation.x = Math.PI / 2; let cd = 0;
    ent(ring, t, (k, dt, e) => {
      if (c.state === 'dead') return false;
      ring.position.set(c.pos.x, 0.06, c.pos.z); ring.material.opacity = 0.55 * inOut(e.age, e.life) * (cd > 0 ? 0.4 : 1);
      if ((cd -= dt) > 0) return;
      const f = foes(c).find((q) => flatD(q.pos, c.pos) < R);
      if (!f) return;
      cd = p.gap || 1.4;
      const st = standOn(c, 1); st.punch = 0.25; st.go = f.pos.clone().addScaledVector(dirTo(f.pos, c.pos), 0.9).setY(f.pos.y + 0.3); st.face = Math.atan2(f.pos.x - st.go.x, f.pos.z - st.go.z);
      G.W.later(0.15, () => { if (alive(f)) { strike(c, f, { dmg: p.dmg || 24, kb: 8, up: 2, stun: 0.5, root: p.root || 1.1 }, c.pos); FX.flash(chest(f), BLUE, 1.2, 0.1); } if (c._tkStand) { c._tkStand.go = null; c._tkStand.face = null; } }, c);
    }, c);
  };

  // =====================================================================================
  // DESTINO (gato do fio rubro e feitiços do grimório)
  // =====================================================================================
  function bookOn(c, life) {
    const g = mk('grimoire'), cl = part(g, 'coverL'), cr = part(g, 'coverR'), pages = part(g, 'pages') || [];
    ent(g, life, (k, dt, e) => {
      const h = handP(c, 'L'); g.position.lerp(h.add(c.fwdV.multiplyScalar(0.35)).setY(h.y + 0.15), Math.min(1, dt * 14)); g.rotation.y = c.yaw;
      const op = inOut(e.age, e.life, 0.2, 0.3); g.scale.setScalar(Math.max(0.01, op));
      if (g.userData.setOpen) g.userData.setOpen(op); else { if (cl) cl.rotation.z = 1.4 * op; if (cr) cr.rotation.z = -1.4 * op; }
      pages.forEach((pg, i) => { if (pg) pg.rotation.y = 0.03 + (Math.PI - 0.06) * clamp01(Math.sin(e.age * 5 + i * 0.9) * 0.5 + 0.5) * op; });
      if (!low() && Math.random() < 0.3) FX.glow(g.position.clone(), 1, { color: RED, size: 0.08, speed: 0.8, grav: -1, life: 0.6 });
    }, c);
    return g;
  }
  A.tkBook = (c, p) => { bookOn(c, p.t || 1.2); G.SFX.play('fatebell', 0.5); };
  // gato do fio rubro: muda o destino do próximo golpe que te acertaria, e o seu próximo golpe acerta em cheio
  A.tkFateCat = (c, p) => {
    const t = p.t || 9, g = mk('fateCat'), tail = part(g, 'tail') || [];
    c.addBuff('tkFate', t, { left: p.saves || 1, boost: p.boost || 0.6 });
    ent(g, t, (k, dt, e) => {
      if (c.state === 'dead' || !c.buffs.tkFate) return false;
      const want = c.pos.clone().addScaledVector(c.rightV, -0.9).addScaledVector(c.fwdV, -0.3);
      g.position.lerp(want.setY(c.pos.y), Math.min(1, dt * 6)); g.rotation.y += G.angDiff(g.rotation.y, c.yaw) * Math.min(1, dt * 6);
      tail.forEach((s, i) => { if (s) s.rotation.x = Math.sin(e.age * 3 + i * 0.7) * 0.25; });
      g.scale.setScalar(Math.max(0.01, inOut(e.age, e.life, 0.3, 0.4)));
      if (!low() && Math.random() < 0.25) FX.glow(g.position.clone().setY(g.position.y + 0.4), 1, { color: RED, size: 0.06, speed: 0.4, life: 0.6 });
    }, c);
    say(c, 'o fio rubro vigia', 'heal'); G.SFX.play('fatebell', 0.8);
  };
  // fios do destino trocados: por t segundos, parte dos golpes do alvo erra sozinha
  A.tkMisfate = (c, p) => {
    const o = tgtOf(c, p.range || 14); if (!o) return;
    const res = strike(c, o, { dmg: p.dmg || 12, kb: 1, stun: 0.3 }, c.pos);
    if (!ok(res)) return;
    o.addBuff('tkMisfate', p.t || 5, { ch: p.ch || 0.45 });
    for (const j of ['handR', 'handL', 'footR', 'footL']) strand(() => o.rig.jointPos(j), () => handP(c, 'R'), 0.6, { w: 0.008, color: RED });
    say(o, 'destino desviado', 'miss'); G.SFX.play('fatebell', 0.7);
  };
  // berço remendador: fios vermelhos embalam você, curam aos poucos e seguram dano
  A.tkCradle = (c, p) => {
    const t = p.t || 4;
    A.tkSuture(c, { hp: p.hp || 30, hot: p.hot || 18, hotT: t, col: RED });
    c.addBuff('shieldHp', t, { hp: p.shield || 90 });
    const g = new T.Mesh(new T.SphereGeometry(1.15, 14, 10), new T.MeshBasicMaterial({ color: RED, wireframe: true, transparent: true, opacity: 0.35, depthWrite: false }));
    ent(g, t, (k, dt, e) => { g.position.copy(chest(c)); g.rotation.y += dt * 1.2; g.rotation.x += dt * 0.4; g.material.opacity = 0.35 * inOut(e.age, e.life); }, c);
  };
  // palco das marionetes: um domínio onde os inimigos dançam nos seus fios
  A.tkStage = (c, p) => {
    const t = p.t || 8, R = p.r || 9, at = c.pos.clone().setY(0);
    const floor = new T.Mesh(new T.CircleGeometry(R, 48), new T.MeshBasicMaterial({ color: 0x5a0a14, transparent: true, opacity: 0.35, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.copy(at).setY(0.04);
    let tick = 0;
    ent(floor, t, (k, dt, e) => {
      floor.material.opacity = 0.35 * inOut(e.age, e.life, 0.4, 0.5);
      if (!low() && Math.random() < 0.4) { const a = Math.random() * 6.283, r = Math.random() * R; FX.glow(at.clone().add(new T.Vector3(Math.sin(a) * r, 0.1, Math.cos(a) * r)), 1, { color: RED, size: 0.08, speed: 0.3, grav: -1.5, life: 1 }); }
      if (c.state !== 'dead' && flatD(c.pos, at) < R) c.addBuff('power', 0.3, { val: p.power || 0.25 });
      if ((tick -= dt) > 0) return;
      tick = p.gap || 1.5;
      for (const f of foes(c)) {
        if (flatD(f.pos, at) > R) continue;
        const top = f.pos.clone().setY(9);
        strand(top, () => chest(f), 0.5, { w: 0.008, color: RED });
        const res = strike(c, f, { dmg: p.dmg || 14, kb: 0, up: 5, stun: 0.6, slow: 1.2 }, top);
        if (ok(res) && !f.boss) { f.vel.x = (at.x - f.pos.x) * 1.2; f.vel.z = (at.z - f.pos.z) * 1.2; }
      }
    }, c);
    say(c, 'PALCO DAS MARIONETES', 'web'); G.SFX.play('super', 0.6); G.SFX.play('fatebell', 0.7);
  };

  // =====================================================================================
  // TECELÕES: fibras de contenção, marionete cósmica, asas do grifo, agulha e linhas invisíveis
  // =====================================================================================
  A.tkFibers = (c, p) => {
    const list = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 11)).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos)).slice(0, p.max || 3);
    for (const f of list) {
      for (const s of ['L', 'R']) strand(() => handP(c, s), () => chest(f), p.t || 1.2, { w: 0.03, color: 0xd8d2c0 });
      const res = strike(c, f, { dmg: p.dmg || 16, kb: 0, stun: p.t || 1.2, root: p.root || 2 }, c.pos);
      if (ok(res)) { pullTo(c, f, 1.5); const w = new T.Mesh(new T.TorusGeometry(0.42, 0.04, 6, 18), new T.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 0.9 })); ent(w, p.root || 2, (k) => { if (!alive(f)) return false; w.position.copy(chest(f)); w.rotation.x = Math.PI / 2; w.scale.setScalar(1 + Math.sin(k * 20) * 0.02); }, c); }
    }
    G.SFX.play('thwip', 0.8);
  };
  // marionete cósmica: fios violeta tomam os membros do alvo, levantam e torcem
  A.tkCosmic = (c, p) => {
    const list = p.all ? foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 14)) : [tgtOf(c, p.range || 14)].filter(Boolean);
    if (!list.length) return;
    const t = p.t || 2.2, n = p.ticks || 4, mv = c.move;
    const wings = p.wings ? mk('griffonWings') : null;
    if (wings) { c.rig.j.chest.add(wings); wings.position.set(0, 0.1, -0.2); ent(null, t + 0.4, (k) => { const s = Math.sin(Math.min(1, k * 3) * Math.PI / 2); const so = s * (1 - Math.max(0, (k - 0.8) / 0.2)); wings.scale.setScalar(Math.max(0.01, so)); if (wings.userData.setOpen) wings.userData.setOpen(so); const wl = part(wings, 'wingL'), wr = part(wings, 'wingR'); if (wl) wl.rotation.y = 0.3 + Math.sin(k * 8) * 0.1; if (wr) wr.rotation.y = -0.3 - Math.sin(k * 8) * 0.1; }, c, () => { c.rig.j.chest.remove(wings); G.disposeObj(wings); }); }
    for (const f of list) {
      if (f.inv > 0 || f.hidden) continue;
      for (const j of ['handR', 'handL', 'footR', 'footL', 'head']) strand(() => fingerP(c, 'R', ['handR', 'handL', 'footR', 'footL', 'head'].indexOf(j)), () => f.rig.jointPos(j), t, { w: 0.008, color: VIO, alpha: 0.9 });
      hold(f, t + 0.2);
      const base = f.pos.clone();
      ent(null, t, (k, dt) => {
        if (!alive(f)) return false;
        if (!f.boss) { f.pos.x = base.x; f.pos.z = base.z; f.pos.y = 1.6 * Math.sin(Math.min(1, k * 2) * Math.PI / 2) + Math.sin(k * 30) * 0.05; f.vel.set(0, 0, 0); f.yaw += dt * 3 * Math.sin(k * 9); }
        if (!low() && Math.random() < 0.4) FX.glow(chest(f), 1, { color: Math.random() < 0.5 ? VIO : 0xffffff, size: 0.08, speed: 1.4, life: 0.4 });
      }, c);
      for (let i = 0; i < n; i++) G.W.later(t * (i + 1) / (n + 1), () => { if (alive(f)) { strike(c, f, { dmg: p.dmg || 9, kb: 0, stun: 0.5, ub: true }, c.pos); FX.flash(chest(f), VIO, 0.8, 0.08); G.SFX.play('crack', 0.4); } }, c);
      G.W.later(t, () => { if (!alive(f)) return; strike(c, f, { dmg: p.fin || 30, kb: 6, up: -8, heavy: true, ub: true, stun: 0.7 }, c.pos); FX.ring(f.pos.clone().setY(0.1), 0.3, 2.4, 0.35, { color: VIO, alpha: 0.8 }); FX.shake(0.4); G.SFX.play('heavy', 0.8); }, c);
    }
    say(c, p.all ? 'JUÍZO DOS FIOS' : 'marionete cósmica', 'web'); G.SFX.play('omen', 0.6);
  };
  // asas do grifo: as asas espectrais varrem a frente e soltam fios que deixam lento
  A.tkGriffon = (c, p) => {
    const g = mk('griffonWings'); c.rig.j.chest.add(g); g.position.set(0, 0.1, -0.2);
    const wl = part(g, 'wingL'), wr = part(g, 'wingR'), life = 0.9;
    ent(null, life, (k) => { const s = k < 0.2 ? G.E.out(k / 0.2) : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1; g.scale.setScalar(Math.max(0.01, s)); if (g.userData.setOpen) g.userData.setOpen(s); const sw = k < 0.35 ? -0.6 * (k / 0.35) : -0.6 + 1.8 * G.E.out(clamp01((k - 0.35) / 0.25)); if (wl) wl.rotation.y = -sw; if (wr) wr.rotation.y = sw; }, c, () => { c.rig.j.chest.remove(g); G.disposeObj(g); });
    G.W.later(0.32, () => {
      for (const f of coneFoes(c, p.reach || 8, p.ang || 1.2)) strike(c, f, { dmg: p.dmg || 34, kb: 14, up: 4, heavy: true, slow: 2.5, stun: 0.5 }, c.pos);
      for (let i = 0; i < (low() ? 6 : 14); i++) { const a = (i / 14 - 0.5) * 2.4; FX.streak(chest(c), c.fwdV.applyAxisAngle(Y, a), p.reach || 8, { color: VIO, life: 0.25 }); }
      FX.shake(0.35); G.SFX.play('gust', 0.9);
    }, c);
  };
  // agulha: costura o alvo no chão e deixa uma linha que o puxa de volta se ele fugir
  A.tkNeedle = (c, p) => {
    const o = tgtOf(c, p.range || 18); if (!o) return;
    const g = mk('needle'), S = handP(c, 'R'), spd = p.spd || 40;
    g.position.copy(S); let hit = false, lifeLine = p.t || 5;
    ent(g, 1.2, (k, dt, e) => {
      if (hit) return false;
      const tgt = chest(o), d = tgt.clone().sub(g.position), l = d.length();
      g.lookAt(tgt); g.position.addScaledVector(d.normalize(), Math.min(l, spd * dt));
      if (l < 0.6) {
        hit = true;
        const res = strike(c, o, { dmg: p.dmg || 20, kb: 1, stun: 0.4, root: p.root || 1.8 }, S);
        if (ok(res)) {
          const th = thread(0x9ae8ff, 0.01, 0.8); G.W.scene.add(th.mesh);
          o.addBuff('tkSewn', lifeLine, { src: c, acc: 0 });
          ent(null, lifeLine, (k2, dt2) => {
            if (!alive(o) || c.state === 'dead') return false;
            th.set(handP(c, 'R'), chest(o));
            if (flatD(o.pos, c.pos) > (p.leash || 7)) { const d2 = dirTo(o.pos, c.pos); o.pos.addScaledVector(d2, (flatD(o.pos, c.pos) - (p.leash || 7)) * Math.min(1, dt2 * 8)); }
          }, c, () => { G.W.scene.remove(th.mesh); th.mat.dispose(); });
          for (let i = 0; i < 3; i++) { const a = chest(o).add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(-0.4, 0.4), 0)); strand(a, a.clone().add(new T.Vector3(0.15, 0.05, 0.1)), 1.2, { w: 0.006, color: 0x9ae8ff }); }
        }
      }
    }, c);
    G.SFX.play('hknife', 0.7);
  };
  // linhas invisíveis: fios quase invisíveis cruzam a arena; quem passa é cortado e tropeça
  A.tkTripwires = (c, p) => {
    const n = p.n || 5, t = p.t || 10, o = tgtOf(c, 40), cen = o ? o.pos.clone().setY(0) : c.front(6, 0).setY(0), lines = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI + G.rand(-0.2, 0.2), d = new T.Vector3(Math.sin(a), 0, Math.cos(a)), off = (i - (n - 1) / 2) * 1.3;
      const mid = cen.clone().add(new T.Vector3(-d.z, 0, d.x).multiplyScalar(off));
      const A0 = inArena(mid.clone().addScaledVector(d, -9), 1).setY(G.rand(0.3, 1.2)), B0 = inArena(mid.clone().addScaledVector(d, 9), 1).setY(G.rand(0.3, 1.2));
      const th = thread(0xcfe8ff, 0.006, 0.18); th.set(A0, B0); lines.push({ th, A0, B0, cd: new Map() });
      G.W.scene.add(th.mesh);
    }
    ent(null, t, (k, dt, e) => {
      for (const L of lines) {
        L.th.mat.opacity = 0.14 + Math.max(0, Math.sin(G.W.time * 3 + L.A0.x)) * 0.1;
        const ab = tv.copy(L.B0).sub(L.A0).setY(0), len = ab.length(); ab.divideScalar(len);
        for (const f of foes(c)) {
          if ((L.cd.get(f) || 0) > G.W.time) continue;
          const rel = tv2.copy(f.pos).sub(L.A0).setY(0), al = rel.dot(ab); if (al < 0 || al > len) continue;
          if (Math.abs(rel.x * ab.z - rel.z * ab.x) > 0.35 || f.pos.y > 1.6) continue;
          L.cd.set(f, G.W.time + 1.2);
          strike(c, f, { dmg: p.dmg || 18, kb: 2, stun: 0.5, root: p.root || 0.9 }, f.pos.clone().addScaledVector(f.vel, -0.1));
          L.th.mat.opacity = 0.9; FX.flash(chest(f), 0xcfe8ff, 0.9, 0.08); G.SFX.play('slash', 0.5);
        }
      }
    }, c, () => { for (const L of lines) { G.W.scene.remove(L.th.mesh); L.th.mat.dispose(); } });
    G.SFX.play('thwip', 0.5);
  };

  // =====================================================================================
  // GANCHOS: destino (gato), desfiado, destino desviado
  // =====================================================================================
  const hit0 = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && tgt.buffs && o && o.src && o.src !== tgt && tgt.state !== 'dead') {
      if (tgt.buffs.tkUnravel) { if (Math.random() < 0.85) { FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'atravessa', 'miss'); return false; } }
      if (tgt.buffs.tkFate && tgt.buffs.tkFate.left > 0 && (o.dmg || 0) >= 8) {
        const b = tgt.buffs.tkFate; b.left--; if (b.left <= 0) b.t = 0;
        FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.3), 'O DESTINO MUDOU', 'heal'); FX.flash(chest(tgt), RED, 1.4, 0.12); G.SFX.play('fatebell', 0.9);
        tgt.inv = Math.max(tgt.inv, 0.35); tgt._tkFateBoost = b.boost;
        return false;
      }
      if (o.src.buffs && o.src.buffs.tkMisfate && Math.random() < o.src.buffs.tkMisfate.ch) { FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'desviou', 'miss'); return false; }
      if (o.src._tkFateBoost && o.src.el === EL) { const bo = o.src._tkFateBoost; o.src._tkFateBoost = 0; o = Object.assign({}, o, { dmg: (o.dmg || 0) * (1 + bo), ub: true }); FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.5), 'FIO RUBRO', 'web'); }
    }
    return hit0(tgt, o);
  };

  // =====================================================================================
  // LISTA DE GOLPES (t61–t112)
  // =====================================================================================
  const L = G.MOVELIST.web;
  const add = (...ms) => L.push(...ms);
  add(
    // ---------- ACROBACIAS ----------
    { id: 't61', sub: 'acro', noLock: true, n: 'Órbita Pendular', type: 'atk', cost: 13, cd: 4, r: [2, 12], d: 'Gruda um fio bem alto e gira em volta do inimigo, acertando a cada passada; a última joga longe.',
      a: [[0, S], [0.08, 'twZip', 'out'], [0.3, 'twSplitKick', 'snap'], [0.6, '~twSplitKick', 'snap'], [0.9, 'twFlipKick', 'snap'], [1.15, S, 'sine']],
      ev: [[0.08, 'tkOrbit', { t: 0.95, laps: 1.25, hits: 3, dmg: 12, fin: 24 }]] },
    { id: 't62', sub: 'acro', noLock: true, n: 'Tesoura Invertida', type: 'atk', cost: 12, cd: 4, r: [2, 10], d: 'Salta no pescoço do inimigo com as pernas, gira o corpo e o joga de cabeça no chão.',
      a: [[0, S], [0.08, 'aCrouch', 'out'], [0.16, 'twVault', 'snap'], [0.42, 'twSpinAir', 'out'], [0.6, 'twHandspring', 'snap'], [0.9, S, 'sine']], flip: [[0.42, 0.66, -1]],
      ev: [[0.14, 'tkScissor', { t: 0.34, dmg: 38 }]] },
    { id: 't63', sub: 'acro', noLock: true, n: 'Escorregão Aranha', type: 'atk', cost: 10, cd: 3, r: [1.5, 10], d: 'Desliza por baixo do inimigo, intocável, e sobe com um chute pelas costas que o lança para o alto.',
      a: [[0, S], [0.06, 'aCrouch', 'out'], [0.12, 'twSlide', 'snap'], [0.46, 'twSlide'], [0.52, 'twFlipKick', 'snap'], [0.85, S, 'sine']], flip: [[0.5, 0.75, 1]],
      ev: [[0.1, 'tkSlideUnder', { t: 0.36, dmg: 32, up: 11 }]] },
    { id: 't64', sub: 'acro', noLock: true, n: 'Salto e Laço nas Costas', type: 'atk', cost: 12, cd: 4, r: [2, 10], d: 'Passa por cima do inimigo com um mortal, gruda duas teias nas costas dele e o puxa direto para a sua joelhada.',
      a: [[0, S], [0.08, 'aCrouch', 'out'], [0.14, 'twVault', 'snap'], [0.38, 'twSpinAir', 'io'], [0.6, 'twPuppetPull', 'snap'], [0.8, 'twFlipKick', 'snap'], [1.05, S, 'sine']], flip: [[0.2, 0.55, 1]],
      ev: [[0.12, 'tkVaultOver', { t: 0.48, dmg: 30 }]] },
    { id: 't65', sub: 'acro', noLock: true, n: 'Parafuso Aéreo', type: 'atk', cost: 12, cd: 3.5, r: [2, 12], d: 'Atravessa o inimigo girando como uma broca, com o corpo todo esticado: vários acertos e o último derruba.',
      a: [[0, S], [0.08, 'aCrouch', 'out'], [0.14, 'twCorkscrew', 'snap'], [0.56, 'twCorkscrew'], [0.66, 'twHeroLand', 'out'], [0.95, S, 'sine']], spin: [[0.14, 0.56, 3]],
      ev: [[0.14, 'tkCorkscrew', { t: 0.42, n: 4, dmg: 8, fin: 20 }]] },
    { id: 't66', sub: 'acro', noLock: true, n: 'Ricochete de Teia', type: 'atk', cost: 15, cd: 5, r: [2, 14], d: 'Três puxões seguidos de um lado ao outro da arena, atravessando o inimigo em cada um.',
      a: [[0, S], [0.06, 'twZip', 'snap'], [0.3, '~twZip', 'snap'], [0.55, 'twZip', 'snap'], [0.8, 'twFlipKick', 'snap'], [1.05, S, 'sine']], flip: [[0.7, 0.95, 1]],
      ev: [[0.06, 'tkRicochet', { n: 3, seg: 0.2, dmg: 12, fin: 24 }]] },
    { id: 't67', sub: 'acro', n: 'Martelo Giratório', type: 'atk', cost: 15, cd: 5, r: [2, 12], d: 'Prende o inimigo na teia, gira ele em volta de você batendo em quem estiver perto e solta longe.',
      a: [[0, S], [0.08, 'xShoot', 'snap'], [0.22, 'twSpinThrow', 'out'], [1.15, 'twSpinThrow'], [1.25, 'eThrow', 'snap'], [1.6, S, 'sine']], spin: [[0.22, 1.2, 2]],
      ev: [[0.1, 'tkHammer', { t: 1.0, laps: 2, fin: 40 }]] },
    { id: 't68', sub: 'acro', n: 'Pouso de Três Apoios', type: 'atk', cost: 16, cd: 6, r: [2, 14], d: 'Sobe alto puxado pela teia e cai de punho no chão perto do inimigo: onda de choque que arremessa todos em volta.',
      a: [[0, S], [0.08, 'aCrouch', 'out'], [0.16, 'twZip', 'snap'], [0.45, 'twSpinAir', 'io'], [0.66, 'twHeroLand', 'snap'], [1.05, 'twHeroLand'], [1.3, S, 'sine']], flip: [[0.3, 0.62, 1]],
      ev: [[0.14, 'tkHeroLand', { up: 0.45, down: 0.22, h: 7, r: 3.8, dmg: 44 }]] },

    // ---------- TRAJES ----------
    { id: 't69', sub: 'traje', n: 'Pinça das Patas de Ferro', type: 'atk', cost: 13, cd: 4, r: [0, 4], d: 'Quatro patas mecânicas saem das costas e espetam o inimigo à frente; a última o ergue no ar.',
      a: [[0, S], [0.1, 'twArmorRise', 'out'], [0.75, 'twArmorRise'], [1.0, S, 'sine']],
      ev: [[0.15, 'tkIronLegs', { t: 2.5, n: 4, gap: 0.14, dmg: 10, fin: 24, up: 10, reach: 3.8 }]] },
    { id: 't70', sub: 'traje', n: 'Cúpula de Patas', type: 'def', cost: 12, cd: 10, r: [0, 40], d: 'As patas mecânicas se fecham em volta de você: seguram 170 de dano por 4s e espetam quem chega perto.',
      a: [[0, S], [0.12, 'twBindWrap', 'out'], [0.5, 'twBindWrap'], [0.7, S, 'sine']],
      ev: [[0.15, 'tkLegDome', { t: 4, hp: 170, dmg: 14 }]] },
    { id: 't71', sub: 'traje', n: 'Garras do Simbionte', type: 'atk', cost: 11, cd: 3, r: [0, 3], d: 'Garras negras crescem das mãos e rasgam três vezes; a última envenena.',
      a: [[0, S], [0.08, 'xClawUp', 'out'], [0.16, 'xClaw', 'snap'], [0.3, '~xClawUp', 'out'], [0.38, '~xClaw', 'snap'], [0.52, 'xClawUp', 'out'], [0.6, 'xClaw', 'snap'], [0.9, S, 'sine']],
      ev: [[0.16, 'wClaw', { n: 3, gap: 0.22, reach: 2.4, ang: 0.8, dmg: 13, last: 1.6, kbLast: 12, upLast: 3, venom: 4 }]] },
    { id: 't72', sub: 'traje', n: 'Bote do Simbionte', type: 'atk', cost: 12, cd: 4, r: [1, 7], d: 'O simbionte se estica numa boca enorme que avança e morde o inimigo.',
      a: [[0, S], [0.12, 'xRoar', 'out'], [0.3, 'xBite', 'snap'], [0.7, S, 'sine']],
      ev: [[0.3, 'wBite', { range: 7, dist: 7 }]] },
    { id: 't73', sub: 'traje', n: 'Espinhos do Simbionte', type: 'atk', cost: 14, cd: 5, r: [0, 3.5], d: 'Lanças negras explodem do corpo em todas as direções e envenenam quem estiver perto.',
      a: [[0, S], [0.1, 'twBindWrap', 'out'], [0.32, 'xRoar', 'snap'], [0.75, 'xRoar'], [0.95, S, 'sine']],
      ev: [[0.32, 'tkSpikes', { r: 3.6, dmg: 36, venom: 3 }]] },
    { id: 't74', sub: 'traje', n: 'Acorde Anárquico', type: 'atk', cost: 12, cd: 4, r: [1, 9], d: 'A versão punk toca a guitarra: ondas de som em leque que empurram e deixam lento.',
      a: [[0, S], [0.12, 'xGuitarUp', 'out'], [0.3, 'xStrum', 'snap'], [0.55, 'xStrum'], [0.75, S, 'sine']],
      ev: [[0.3, 'wSonic', { n: 2, gap: 0.2, reach: 8, ang: 0.6, dmg: 16, last: 1.5, kbLast: 14, slow: 1.5 }]] },
    { id: 't75', sub: 'traje', n: 'Ecos de Outros Mundos', type: 'atk', cost: 18, cd: 7, r: [2, 16], d: 'Três versões suas de outros mundos (punk, sombria e elétrica) surgem em volta do inimigo e atacam uma atrás da outra.',
      a: [[0, S], [0.15, 'twConduct', 'out'], [0.5, 'twConduct'], [0.7, 'twStandPoint', 'snap'], [1.1, S, 'sine']],
      ev: [[0.4, 'tkEchoes', { kinds: ['punk', 'noir', 'bio'], gap: 0.3, dmg: 20 }]] },

    // ---------- BIOELETRICIDADE ----------
    { id: 't76', sub: 'bio', n: 'Soco Bioelétrico', type: 'atk', cost: 11, cd: 3.5, r: [0, 2.5], d: 'Um soco carregado de eletricidade que paralisa o inimigo e pula para quem estiver perto.',
      a: [[0, S], [0.1, 'twBioCharge', 'out'], [0.28, 'twBioPunch', 'snap'], [0.6, S, 'sine']],
      ev: [[0.28, 'wVenomStrike', { dmg: 30, kb: 8, up: 2, para: 0.6, chain: 2, reach: 1.3, rad: 1.3 }]] },
    { id: 't77', sub: 'bio', n: 'Explosão Bioelétrica', type: 'atk', cost: 15, cd: 6, r: [0, 4], d: 'Concentra a eletricidade no corpo e solta tudo de uma vez: um anel de raios em volta que paralisa.',
      a: [[0, S], [0.12, 'twBioCharge', 'out'], [0.5, 'twBioCharge'], [0.58, 'aArmsOut', 'snap'], [0.95, S, 'sine']],
      ev: [[0.58, 'wPulse', { zap: true, r: 4.2, dmg: 30, kb: 12, up: 4, para: 0.8 }]] },
    { id: 't78', sub: 'bio', n: 'Camuflagem Bioelétrica', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'Fica quase invisível por 4s: os inimigos erram a mira, você corre mais e o primeiro golpe sai mais forte.',
      a: [[0, S], [0.1, 'twPerch', 'out'], [0.45, 'twPerch'], [0.6, S, 'sine']],
      ev: [[0.2, 'wCamo', { t: 4, spd: 1.3, ambush: 0.5 }]] },
    { id: 't79', sub: 'bio', n: 'Gancho Trovejante', type: 'atk', cost: 13, cd: 4.5, r: [0, 2.5], d: 'Um gancho elétrico joga o inimigo para o alto; lá em cima um raio desce nele.',
      a: [[0, S], [0.1, 'twBioCharge', 'out'], [0.24, 'eUpperR', 'snap'], [0.6, 'aArmsUp', 'out'], [0.9, S, 'sine']],
      ev: [[0.24, 'tkThunderUp', { dmg: 26, up: 13, bolt: 30, delay: 0.4 }]] },
    { id: 't80', sub: 'bio', n: 'Mergulho Bioelétrico', type: 'atk', cost: 15, cd: 5, r: [2, 12], d: 'Gruda no alto e mergulha com os dois punhos: o impacto solta raios que paralisam em volta.',
      a: [[0, S], [0.08, 'twZip', 'snap'], [0.45, 'twBioCharge', 'io'], [0.72, 'twBioSlam', 'snap'], [1.05, 'twHeroLand'], [1.25, S, 'sine']], hang: 0.72,
      ev: [[0.08, 'zip', { to: 'up', h: 5, spd: 22 }], [0.72, 'diveKick', { dmg: 30, kb: 10, up: 4, heavy: true, t: 0.26, land: { r: 3.2, dmg: 26, kb: 9, up: 4, para: 0.6, color: YEL } }]] },

    // ---------- FIOS ----------
    { id: 't81', sub: 'fios', n: 'Chicote Incandescente', type: 'atk', cost: 13, cd: 4, r: [1, 7], d: 'Um fio grosso aquecido ao rubro varre a frente como chicote e deixa o inimigo queimando.',
      a: [[0, S], [0.12, 'aSliceR', 'out'], [0.26, 'aSliceRFin', 'snap'], [0.65, S, 'sine']],
      ev: [[0.24, 'tkHotRope', { reach: 7, ang: 0.8, dmg: 34 }]] },
    { id: 't82', sub: 'fios', n: 'Remendo de Fios Internos', type: 'def', cost: 0, cd: 15, r: [6, 40], heal: true, d: 'Costura as próprias feridas com fios: recupera 60 de vida e fica 20% mais resistente por 4s.',
      a: [[0, S], [0.15, 'twStitch', 'io'], [0.6, '~twStitch', 'io'], [1.0, S, 'sine']],
      ev: [[0.4, 'tkSuture', { hp: 60, armor: 0.2, armorT: 4 }]] },
    { id: 't83', sub: 'fios', n: 'Duplo de Linha', type: 'atk', cost: 15, cd: 10, r: [0, 40], d: 'Fios se trançam num duplo seu que luta sozinho por 8s.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.5, 'twPuppetCast'], [0.7, S, 'sine']],
      ev: [[0.35, 'tkPuppet', { kind: 'clone', life: 8, dmg: 8 }]] },
    { id: 't84', sub: 'fios', n: 'Lança dos Dezesseis Fios', type: 'atk', cost: 15, cd: 5, r: [2, 13], d: 'Dezesseis fios endurecidos se trançam numa lança que atravessa tudo em linha reta.',
      a: [[0, S], [0.15, 'twThreadBow', 'out'], [0.45, 'twThreadBow'], [0.52, 'twBioPunch', 'snap'], [0.9, S, 'sine']],
      ev: [[0.52, 'tkBraid', { len: 13, dmg: 52 }]] },
    { id: 't85', sub: 'fios', n: 'Fio Parasita Total', type: 'ctl', cost: 15, cd: 8, r: [2, 12], d: 'Fios tomam o corpo do inimigo e o obrigam a golpear a si mesmo duas vezes.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.4, 'twPuppetPull', 'snap'], [0.9, 'twPuppetPull'], [1.2, S, 'sine']],
      ev: [[0.35, 'tkSelfStrike', { t: 1.4, n: 2, dmg: 18 }]] },

    // ---------- DESTINO ----------
    { id: 't86', sub: 'destino', n: 'Gato do Fio Rubro', type: 'def', cost: 14, cd: 14, r: [0, 40], guard: true, d: 'Um gato negro preso ao fio vermelho do destino te acompanha por 9s: o primeiro golpe que te acertaria é desfeito e o seu próximo golpe sai 60% mais forte.',
      a: [[0, S], [0.15, 'twCatCall', 'out'], [0.6, 'twCatCall'], [0.85, S, 'sine']],
      ev: [[0.3, 'tkFateCat', { t: 9, saves: 1, boost: 0.6 }]] },
    { id: 't87', sub: 'destino', n: 'Destino Desviado', type: 'ctl', cost: 12, cd: 8, r: [2, 14], d: 'Fios vermelhos amarram os membros do inimigo: por 5s quase metade dos golpes dele erra sozinha.',
      a: [[0, S], [0.12, 'twBookOpen', 'out'], [0.4, 'twBookOpen'], [0.5, 'twStandPoint', 'snap'], [0.8, S, 'sine']],
      ev: [[0.05, 'tkBook', { t: 0.9 }], [0.5, 'tkMisfate', { t: 5, ch: 0.45, dmg: 12 }]] },
    { id: 't88', sub: 'destino', n: 'Berço Remendador', type: 'def', cost: 14, cd: 14, r: [0, 40], heal: true, d: 'Um berço de fios vermelhos te envolve: cura 30 na hora e mais 18 por segundo, e segura 90 de dano por 4s.',
      a: [[0, S], [0.12, 'twBookOpen', 'out'], [0.6, 'twBookOpen'], [0.9, S, 'sine']],
      ev: [[0.05, 'tkBook', { t: 1.0 }], [0.4, 'tkCradle', { t: 4, hp: 30, hot: 18, shield: 90 }]] },
    { id: 't89', sub: 'destino', n: 'Palco das Marionetes', type: 'sup', sup: true, cost: 60, cd: 22, r: [0, 9], d: 'SUPREMA: um palco de 9 m surge por 8s; quem estiver nele é erguido e puxado pelos fios a cada 1,5s, e você bate 25% mais forte lá dentro.',
      a: [[0, S], [0.2, 'twBookOpen', 'io'], [0.7, 'twConduct', 'expo'], [1.3, 'twConduct'], [1.5, S, 'sine']], sa: true,
      ev: [[0.05, 'tkBook', { t: 1.3 }], [0.7, 'tkStage', { t: 8, r: 9, dmg: 14, power: 0.25 }], [0.7, 'shake', { a: 0.4 }]] },

    // ---------- MARIONETES ----------
    { id: 't90', sub: 'marionete', n: 'Gralha das Lâminas', type: 'atk', cost: 14, cd: 10, r: [0, 40], d: 'Invoca a marionete de quatro braços: luta por 10s com lâminas envenenadas, presa aos seus dedos.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.5, 'twPuppetCast'], [0.7, S, 'sine']],
      ev: [[0.3, 'tkPuppet', { kind: 'gralha', life: 10, dmg: 9 }]] },
    { id: 't91', sub: 'marionete', n: 'Caixão do Besouro', type: 'ctl', cost: 15, cd: 9, r: [2, 14], d: 'A marionete-caixão surge atrás do inimigo e o engole por 2s; se a Gralha estiver em campo, as lâminas atravessam a caixa.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.45, 'twPuppetPull', 'snap'], [1.0, 'twPuppetPull'], [1.25, S, 'sine']],
      ev: [[0.3, 'tkCoffin', { t: 2.2, dmg: 36, combo: 52 }]] },
    { id: 't92', sub: 'marionete', n: 'Lagarto-Escudo', type: 'def', cost: 13, cd: 9, r: [2, 40], d: 'A marionete-lagarto para na sua frente e abre o casco: um escudo que segura 260 de dano por 5s.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.45, 'twPuppetCast'], [0.65, S, 'sine']],
      ev: [[0.25, 'tkShieldPuppet', { t: 5, hp: 260 }]] },
    { id: 't93', sub: 'marionete', n: 'Casca do Escorpião', type: 'def', cost: 15, cd: 14, r: [0, 40], d: 'Você entra numa marionete corcunda por 6s: 50% menos dano e a cauda pica sozinha quem chega perto, envenenando.',
      a: [[0, S], [0.15, 'twPerch', 'out'], [0.6, 'twPerch'], [0.8, S, 'sine']],
      ev: [[0.3, 'tkScorpShell', { t: 6, armor: 0.5, dmg: 14, r: 5 }]] },
    { id: 't94', sub: 'marionete', n: 'Areia Férrea do Rei', type: 'atk', cost: 17, cd: 7, r: [2, 16], d: 'A marionete do antigo rei ergue areia de ferro em espinhos sob o inimigo e depois a derruba como chuva.',
      a: [[0, S], [0.15, 'twConduct', 'out'], [0.55, 'twPuppetPull', 'snap'], [1.3, 'twPuppetPull'], [1.5, S, 'sine']],
      ev: [[0.35, 'tkKingSand', { t: 3.2, dmg: 30, rain: 7 }]] },
    { id: 't95', sub: 'marionete', n: 'Abraço do Casal', type: 'atk', cost: 16, cd: 7, r: [2, 14], d: 'O casal de marionetes voa dos dois lados do inimigo, prende e crava as lâminas.',
      a: [[0, S], [0.12, 'twPuppetCast', 'out'], [0.5, 'twConduct', 'snap'], [1.4, 'twPuppetPull', 'snap'], [1.7, S, 'sine']],
      ev: [[0.3, 'tkParents', { t: 1.4, dmg: 46 }]] },
    { id: 't96', sub: 'marionete', n: 'Corpo-Marionete', type: 'atk', cost: 18, cd: 14, r: [0, 7], d: 'Seu corpo vira marionete por 8s: solta chamas das palmas e cabos do peito chicoteiam quem chegar a 6 m.',
      a: [[0, S], [0.15, 'twUnravel', 'io'], [0.6, 'twBioPunch', 'snap'], [1.0, S, 'sine']],
      ev: [[0.6, 'tkSelfPuppet', { t: 8, dmg: 11, fire: 26 }]] },
    { id: 't97', sub: 'marionete', n: 'Dez Marionetes da Anciã', type: 'sup', sup: true, cost: 60, cd: 22, r: [0, 40], d: 'SUPREMA: um fio em cada dedo, dez marionetes sobem do chão e cercam o inimigo por 10s.',
      a: [[0, S], [0.2, 'twPuppetCast', 'io'], [0.7, 'twConduct', 'expo'], [1.3, 'twConduct'], [1.5, S, 'sine']], sa: true,
      ev: [[0.7, 'tkArmy', { n: 10, cols: 5, life: 10, dmg: 7, gate: 0.28 }]] },
    { id: 't98', sub: 'marionete', n: 'Desfile das Cem Marionetes', type: 'sup', sup: true, cost: 75, cd: 26, r: [0, 40], d: 'SUPREMA: cem marionetes em fileiras sobem à sua frente e avançam em ondas por 9s.',
      a: [[0, S], [0.25, 'twPuppetCast', 'io'], [0.8, 'twConduct', 'expo'], [1.6, 'twConduct'], [1.8, S, 'sine']], sa: true,
      ev: [[0.8, 'tkArmy', { n: 100, cols: 10, rowGap: 0.08, life: 9, dmg: 5, gate: 0.16, lowN: 30 }], [0.8, 'shake', { a: 0.6 }]] },

    // ---------- ESPECTRO DE FIOS ----------
    { id: 't99', sub: 'espectro', n: 'Rajada do Espectro', type: 'atk', cost: 14, cd: 4.5, r: [0, 10], d: 'O espectro de fios corre até o inimigo preso ao seu fio e solta uma enxurrada de socos.',
      a: [[0, S], [0.1, 'twStandPoint', 'out'], [1.4, 'twStandPoint'], [1.6, S, 'sine']],
      ev: [[0.15, 'tkStandRush', { t: 1.3, n: 14, dmg: 4, fin: 26 }]] },
    { id: 't100', sub: 'espectro', n: 'Corpo Desfiado', type: 'def', cost: 12, cd: 10, r: [0, 40], guard: true, d: 'Seu corpo se desfaz em linha por 2,8s: quase todos os golpes atravessam e você corre mais.',
      a: [[0, S], [0.1, 'twUnravel', 'out'], [0.5, 'twUnravel'], [0.7, S, 'sine']],
      ev: [[0.12, 'tkUnravel', { t: 2.8, spd: 1.35 }]] },
    { id: 't101', sub: 'espectro', n: 'Laço sem Fim', type: 'def', cost: 12, cd: 7, r: [0, 30], d: 'O espectro gira um laço de linha na sua frente que devolve os projéteis por 2,4s e soca quem chegar perto.',
      a: [[0, S], [0.1, 'twStandPoint', 'out'], [0.3, 'twThreadBow', 'snap'], [2.2, 'twThreadBow'], [2.4, S, 'sine']],
      ev: [[0.2, 'webShield', { t: 2.4 }], [0.2, 'tkSentinel', { t: 2.4, r: 2.6, gap: 0.6, dmg: 18, root: 0.4 }]] },
    { id: 't102', sub: 'espectro', n: 'Fio-Sentinela', type: 'ctl', cost: 12, cd: 10, r: [0, 40], d: 'Um anel de linha de 5,5 m te cerca por 8s: quem entra leva um soco do espectro e fica amarrado.',
      a: [[0, S], [0.12, 'twPerch', 'out'], [0.4, 'twPerch'], [0.6, S, 'sine']],
      ev: [[0.25, 'tkSentinel', { t: 8, r: 5.5, gap: 1.4, dmg: 24, root: 1.1 }]] },
    { id: 't103', sub: 'espectro', n: 'Soco de Linha Longa', type: 'atk', cost: 11, cd: 3.5, r: [2, 15], d: 'O espectro se desenrola até o inimigo, a até 15 m, e acerta um soco pesado que não dá para bloquear.',
      a: [[0, S], [0.1, 'twStandPoint', 'snap'], [0.6, 'twStandPoint'], [0.8, S, 'sine']],
      ev: [[0.12, 'tkStandReach', { dmg: 38, range: 15 }]] },

    // ---------- TECELÕES ----------
    { id: 't104', sub: 'tecelao', n: 'Fibras de Contenção', type: 'ctl', cost: 13, cd: 6, r: [2, 11], d: 'Fibras saem das mangas, amarram até três inimigos por 2s e os puxam até você.',
      a: [[0, S], [0.12, 'twBindWrap', 'out'], [0.3, 'twBindThrow', 'snap'], [0.85, S, 'sine']],
      ev: [[0.3, 'tkFibers', { range: 11, max: 3, dmg: 16, root: 2 }]] },
    { id: 't105', sub: 'tecelao', n: 'Arremesso de Fibras', type: 'atk', cost: 15, cd: 5, r: [2, 11], d: 'As fibras enrolam o inimigo, giram ele duas vezes acima da sua cabeça e o arremessam longe.',
      a: [[0, S], [0.1, 'twBindThrow', 'snap'], [0.22, 'twSpinThrow', 'out'], [1.0, 'twSpinThrow'], [1.1, 'eThrow', 'snap'], [1.45, S, 'sine']], spin: [[0.22, 1.05, 2]],
      ev: [[0.12, 'tkHammer', { t: 0.9, laps: 2, r: 2.8, fin: 42, kb: 20, col: 0xd8d2c0 }]] },
    { id: 't106', sub: 'tecelao', n: 'Marionete Cósmica', type: 'ctl', cost: 16, cd: 8, r: [2, 14], d: 'Fios violeta de cosmo tomam os membros do inimigo, o levantam, torcem e o batem no chão.',
      a: [[0, S], [0.12, 'twCosmicHand', 'out'], [0.4, 'twCosmicHand'], [2.4, 'twPuppetPull', 'snap'], [2.8, S, 'sine']],
      ev: [[0.35, 'tkCosmic', { t: 2.2, ticks: 4, dmg: 9, fin: 30 }]] },
    { id: 't107', sub: 'tecelao', n: 'Asas do Grifo', type: 'atk', cost: 14, cd: 5, r: [0, 8], d: 'Grandes asas espectrais abrem nas suas costas e varrem a frente, soltando fios que deixam lento.',
      a: [[0, S], [0.12, 'twGriffon', 'out'], [0.32, 'twBindThrow', 'snap'], [0.8, S, 'sine']],
      ev: [[0.05, 'tkGriffon', { reach: 8, ang: 1.2, dmg: 34 }]] },
    { id: 't108', sub: 'tecelao', n: 'Agulha Costureira', type: 'ctl', cost: 11, cd: 6, r: [2, 18], d: 'Arremessa uma agulha com linha: costura o inimigo no chão e, por 5s, a linha o puxa de volta se ele passar de 7 m.',
      a: [[0, S], [0.1, 'twNeedle', 'out'], [0.22, 'xShoot', 'snap'], [0.55, S, 'sine']],
      ev: [[0.22, 'tkNeedle', { dmg: 20, root: 1.8, t: 5, leash: 7 }]] },
    { id: 't109', sub: 'tecelao', n: 'Pontos Invisíveis', type: 'def', cost: 0, cd: 14, r: [6, 40], heal: true, d: 'Costura rápida com linha invisível: tira lentidão, prisão e veneno, e cura 12 por segundo por 5s.',
      a: [[0, S], [0.12, 'twStitch', 'io'], [0.45, '~twStitch', 'io'], [0.8, S, 'sine']],
      ev: [[0.3, 'tkSuture', { hp: 20, hot: 12, hotT: 5, cleanse: true, col: 0x9ae8ff }]] },
    { id: 't110', sub: 'tecelao', n: 'Linhas Invisíveis', type: 'ctl', cost: 13, cd: 9, r: [2, 18], d: 'Estende cinco linhas quase invisíveis pela arena por 10s: quem passa por uma é cortado e tropeça.',
      a: [[0, S], [0.12, 'twThreadBow', 'out'], [0.35, 'twBindThrow', 'snap'], [0.75, S, 'sine']],
      ev: [[0.35, 'tkTripwires', { n: 5, t: 10, dmg: 18, root: 0.9 }]] },
    { id: 't111', sub: 'tecelao', n: 'Juízo dos Fios Cósmicos', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 14], d: 'SUPREMA: asas de grifo se abrem e fios de cosmo erguem TODOS os inimigos a 14 m, torcendo e esmagando.',
      a: [[0, S], [0.2, 'twGriffon', 'io'], [0.6, 'twCosmicHand', 'expo'], [2.6, 'twPuppetPull', 'snap'], [3.0, S, 'sine']], sa: true,
      ev: [[0.6, 'tkCosmic', { all: true, wings: true, t: 2.4, ticks: 6, dmg: 10, fin: 46, range: 14 }], [0.6, 'shake', { a: 0.5 }]] },
    { id: 't112', sub: 'espectro', n: 'Tempestade do Espectro', type: 'sup', sup: true, cost: 70, cd: 22, r: [0, 11], d: 'SUPREMA: o espectro de fios cresce e despeja trinta socos no inimigo; o último não dá para bloquear.',
      a: [[0, S], [0.2, 'twStandPoint', 'io'], [0.5, 'twConduct', 'expo'], [2.8, 'twConduct'], [3.0, S, 'sine']], sa: true,
      ev: [[0.5, 'tkStandRush', { t: 2.3, n: 30, dmg: 3, fin: 60, cry: 'DESATA! DESATA!' }], [0.5, 'shake', { a: 0.4 }]] },
  );

  // categorias (abas do livro) para os golpes antigos também
  const SUB = {
    classica: ['t01', 't02', 't05', 't06', 't08', 't09', 't10', 't14', 't15', 't16', 't17', 't18', 't19', 't20', 't21', 't22', 't23', 't24', 't25', 't26', 't27', 't28', 't29', 't30', 't31', 't32', 't33', 't34', 't35', 't36', 't37', 't38', 't49'],
    acro: ['t03', 't04', 't07', 't11', 't12', 't13', 't39', 't40', 't41', 't42', 't43', 't44', 't45', 't50'],
    traje: ['t46', 't47', 't48'],
    fios: ['t51', 't52', 't53', 't54', 't55', 't56', 't59', 't60'],
    destino: ['t57', 't58'],
  };
  for (const k in SUB) for (const id of SUB[k]) { const m = L.find((q) => q.id === id); if (m && !m.sub) m.sub = k; }
  L.sort((a, b) => (+a.id.slice(1)) - (+b.id.slice(1)));
  G.WEB_SUBS = { classica: 'Teia Clássica', acro: 'Acrobacias', traje: 'Trajes', bio: 'Bioeletricidade', fios: 'Fios', destino: 'Destino', marionete: 'Marionetes', espectro: 'Espectro', tecelao: 'Tecelões' };
  G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { classica: '🕸', acro: '🤸', traje: '🦾', bio: '⚡', fios: '🧵', destino: '🐈‍⬛', marionete: '🎎', espectro: '👤', tecelao: '🪡' });
})();
