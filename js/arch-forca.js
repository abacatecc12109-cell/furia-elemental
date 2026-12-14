// Arquétipos do REBALANCEAMENTO (golpes novos de Água, Fogo, Terra, Ar e Fumaça).
// Água: golpes que curam quem ataca. Fogo: respiração do sol (danças de cortes em chamas), chamas negras que não se apagam
// e o orgulho solar (fica mais forte com o tempo). Terra: técnicas colossais, areia viva (escudo, abraço, maré de dunas) e poeira
// que desintegra. Ar: esquivas, instinto do avatar, cortes de vácuo, tornados e desastres do céu. Fumaça: prisão, soldados,
// punho-foguete e serpentes de fumaça. Todas as áreas acertam TODOS os inimigos na campanha (foes) e o dano passa por G.hit.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const SPH = keep(new T.SphereGeometry(1, 12, 8));
  const BOX = keep(new T.BoxGeometry(1, 1, 1));
  const CYL = keep(new T.CylinderGeometry(1, 1, 1, 18, 1, true)); CYL.translate(0, 0.5, 0);
  const CONE = keep(new T.ConeGeometry(1, 1, 7)); CONE.translate(0, 0.5, 0);
  const add = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const flat = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });

  // ---------- partículas por "tipo" (poucas no modo leve) ----------
  const COLS = { fire: 0xff8a2a, sun: 0xffc040, black: 0x9a3aff, water: 0x6fd0ff, heal: 0x9affd0, ice: 0xdff6ff, sand: 0xd8b878, dust: 0xf4f0ff, rock: 0xc9a24a, wind: 0xdff6ff, smoke: 0xb4a8e0, thread: 0xf4f4ff, red: 0xff2040, crimson: 0xe0203e };
  function puff(kind, p, n = 6, o = {}) {
    const q = low() ? Math.max(1, Math.ceil(n * 0.5)) : n;
    if (kind === 'fire') FX.flame(p, q, Object.assign({ spread: 0.8, size: 0.5 }, o));
    else if (kind === 'sun') { FX.flame(p, q, Object.assign({ spread: 0.8, size: 0.55 }, o)); if (!low()) FX.glow(p, Math.ceil(q / 2), { color: 0xfff0a0, speed: 3, size: 0.25 }); }
    else if (kind === 'black') { FX.smoke(p, q, Object.assign({ spread: 0.7, size: 0.55, up: 1.6, color: 0x0c0412, alpha: 0.85 }, o)); if (!low()) FX.glow(p, Math.ceil(q / 3), { color: 0x9a3aff, speed: 2, size: 0.2 }); }
    else if (kind === 'water') FX.splash(p, q, Object.assign({ speed: 3, noGlow: low() }, o));
    else if (kind === 'heal') { FX.splash(p, Math.ceil(q / 2), { speed: 2, noGlow: true }); FX.glow(p, Math.ceil(q / 2), { color: 0x9affd0, speed: 2, grav: -2 }); }
    else if (kind === 'ice') FX.splash(p, q, { ice: true, speed: 3, noGlow: true });
    else if (kind === 'sand') FX.dust(p, q, Object.assign({ spread: 1.2, color: 0xd8b878, size: 0.6 }, o));
    else if (kind === 'dust') { FX.glow(p, q, { color: 0xf4f0ff, speed: 2.5, size: 0.28 }); FX.dust(p, Math.ceil(q / 2), { spread: 0.8, color: 0xe8e4f0, size: 0.5 }); }
    else if (kind === 'rock') { FX.dust(p, q, Object.assign({ spread: 1.4 }, o)); FX.debris(p, Math.ceil(q / 3), { speed: 5, size: 0.7 }); }
    else if (kind === 'wind') FX.wind(p, q, Object.assign({ spread: 2, size: 0.45 }, o));
    else if (kind === 'smoke') FX.smoke(p, q, Object.assign({ spread: 0.9, size: 0.8 }, o));
    else if (kind === 'thread' || kind === 'red' || kind === 'crimson') FX.glow(p, q, { color: COLS[kind], size: kind === 'thread' ? 0.12 : 0.2, speed: 2.5 });
  }
  G.forcaPuff = puff;

  // ---------- efeitos ao acertar: cura (água) e chama negra (fogo) ----------
  G.leechHeal = (c, amt) => {
    if (!c || c.state === 'dead' || amt < 1) return;
    const a = Math.round(amt);
    c.hp = Math.min(c.maxHp, c.hp + a);
    FX.text(c.pos.clone().setY(c.pos.y + 2.1), '+' + a, 'heal');
    FX.glow(c.pos.clone().setY(1.1), low() ? 3 : 7, { color: 0x9affd0, speed: 2, grav: -3 });
  };
  // chama negra: queima muito tempo e NÃO se apaga ao bloquear; ignora armaduras
  G.blackBurn = (tgt, src, t, dps) => {
    if (!alive(tgt)) return;
    const old = tgt.buffs.bflame;
    tgt.addBuff('bflame', Math.max(t, old ? old.t : 0), {
      acc: 0, fx: 0,
      tick: (f, dt, b) => {
        if (f.state === 'dead' || f.buffs.starGuard) return;
        b.acc += dt; b.fx += dt;
        if (b.fx > (low() ? 0.22 : 0.1)) { b.fx = 0; FX.smoke(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.6)), 1, { spread: 0.3, size: 0.45, up: 1.8, color: 0x0c0412, alpha: 0.85 }); }
        if (b.acc >= 0.5) {
          b.acc = 0;
          const d = dps * 0.5;
          f.hp -= d; FX.text(f.pos.clone().setY(f.pos.y + 1.8), Math.round(d) + '', 'umbra');
          if (src) src.chi = Math.min(src.maxChi, src.chi + 0.6);
          if (f.hp <= 0 && f.remote) f.hp = 1;
          if (f.hp <= 0) { f.hp = 0; f.die(G.fwd(f.yaw).multiplyScalar(-1), {}); }
        }
      },
    });
  };
  G.fxOnHit = (c, o, res, p) => {
    if (!o || !res || res === 'parry') return;
    if (p.black && (res !== 'block' || p.blackThru !== false)) G.blackBurn(o, c, p.black, p.blackDps || 12);
    if (p.leech && res !== 'block') G.leechHeal(c, (p.dmg || 20) * p.leech);
    if (p.peace && res !== 'block' && G.peaceApply) G.peaceApply(c, o, p.peace, p.peaceT || 4, p.peaceSlow || 0.35);
  };
  // acerta um inimigo com todos os extras (cura, chama negra, raiz, lentidão, raio de luz...)
  function strike(c, f, p, from) {
    const res = G.hit(f, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 6, up: p.up || 0, heavy: p.heavy, stun: p.stun != null ? p.stun : 0.4, el: c.el, ub: p.ub, dir: dirTo(from || c.pos, f.pos), pos: f.pos.clone().setY(f.pos.y + 1.1), burn: p.burn, burnDps: p.burnDps, chill: p.chill, minor: p.minor });
    if (ok(res) || res === 'armor' || res === 'sa') {
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.pullTo) { const d = dirTo(f.pos, p.pullTo); f.vel.x += d.x * p.pullV; f.vel.z += d.z * p.pullV; }
      if (p.blind && G.smokeBlind) G.smokeBlind(f, p.blind);
    }
    G.fxOnHit(c, f, res, p);
    return res;
  }
  G.forcaStrike = strike;

  function centerOf(c, p) {
    if (p.at === 'self') return c.pos.clone().setY(0);
    if (p.at === 'front') return inArena(c.front(p.dist || 3, 0).setY(0));
    return inArena(c.aimPos(0.3).setY(0));
  }

  // ======================================================================
  // NOVA: explosão/pulso em área (pode repetir). Base de vários golpes novos.
  //  p: at, r, dmg, kb, up, heavy, n, gap, delay, kind, burn, black, leech, heal, root, slow, ring, pillar (coluna visual)
  // ======================================================================
  A.fNova = (c, p) => {
    const kind = p.kind || 'fire', n = p.n || 1, r = p.r || 3.5;
    const ctr = centerOf(c, p);
    const delay = p.delay || 0;
    if (delay > 0.05) FX.marker(ctr, r, delay + 0.2, kind === 'black' ? 0x200030 : kind === 'water' || kind === 'heal' ? 0x103050 : 0x502a00);
    for (let i = 0; i < n; i++) G.W.later(delay + i * (p.gap || 0.25), () => {
      if (c.state === 'dead') return;
      const at = p.at === 'self' ? c.pos.clone().setY(0) : ctr;
      const LF = FX.LF, livef = LF && (kind === 'fire' || kind === 'sun');
      if (livef) { LF.expand(at, r * 1.1, 0.35, kind, { h: 1.2 }); LF.burst(at.clone().setY(0.9), Math.min(2.6, r * 0.6), kind, { dur: 0.35 }); }
      else FX.ring(at.clone().setY(0.15), 0.3, r * 1.1, 0.35, { color: COLS[kind] || 0xffffff, alpha: kind === 'black' ? 0.9 : 0.6, normal: kind === 'black' });
      const m = low() ? 5 : 9;
      for (let j = 0; j < m; j++) { const a = (j / m) * 6.283 + i; puff(kind, tv.set(at.x + Math.cos(a) * r * 0.7, 0.4, at.z + Math.sin(a) * r * 0.7).clone(), 2, { up: 2.4 }); }
      puff(kind, at.clone().setY(0.8), 6);
      if (p.pillar && livef) LF.column(at, r * 0.6, 9, 0.6, kind);
      else if (p.pillar) { // coluna de luz/fogo/água que sobe do chão
        const col = new T.Mesh(CYL, add(COLS[kind] || 0xffffff, 0.5)); col.position.copy(at); col.scale.set(r * 0.6, 0.1, r * 0.6);
        FX.temp(col, 0.5, (e, k) => { col.scale.set(r * 0.6 * (1 - k * 0.5), 9 * G.E.out(Math.min(1, k * 3)), r * 0.6 * (1 - k * 0.5)); col.material.opacity = 0.5 * (1 - k); });
      }
      if (p.shake !== 0) FX.shake(p.shake || 0.3);
      G.SFX.play(kind === 'water' || kind === 'heal' || kind === 'ice' ? 'splash' : kind === 'wind' ? 'gust' : kind === 'smoke' ? 'poof' : kind === 'sand' || kind === 'rock' ? 'rumble' : 'boom', 0.6);
      let any = false;
      for (const f of foes(c)) {
        if (flatD(f.pos, at) > r + 0.4 || f.pos.y > (p.h || 4)) continue;
        const res = strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 20) * (i === n - 1 && p.last ? p.last : 1) }), at);
        if (ok(res)) any = true;
      }
      if (any && p.heal && i === n - 1) G.leechHeal(c, p.heal);
    }, c);
  };

  // ======================================================================
  // DANÇA DE CORTES: vários cortes em arco seguidos, avançando a cada um (respiração do sol, cortes de vento, chicotes d'água).
  //  p: n, gap, reach, ang, dmg, last, step, kind, burn, black, leech, spin(=corte 360°)
  // ======================================================================
  A.fSlashes = (c, p) => {
    const n = p.n || 3, kind = p.kind || 'sun', mv = c.move;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.16), () => {
      if (c.state !== 'move' || c.move !== mv) return;
      if (p.step) { const o = foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0]; if (o) c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z); const d = o ? Math.max(0, Math.min(p.step, flatD(o.pos, c.pos) - 1.2)) : p.step; c.pos.addScaledVector(c.fwdV, d); inArena(c.pos); }
      const reach = p.reach || 3.2, ang = p.spin ? Math.PI : p.ang || 0.9;
      const span = Math.min(6.28, ang * 2 + 0.4), a0 = c.yaw - Math.PI / 2 - span / 2, y = c.pos.y + 1.1 + (i % 2 ? 0.3 : -0.1);
      if (FX.LF && (kind === 'sun' || kind === 'fire')) FX.LF.arc(c.pos, reach * 0.85, a0, a0 + span, y, { th: 0.13, life: 0.3, pal: kind, spin: i % 2 ? -4 : 4, grow: 0.15, tilt: (i % 3 - 1) * 0.5, tongue: 2.6 });
      else FX.arc(c.pos, reach * 0.85, a0, a0 + span, y, { th: 0.09, life: 0.28, alpha: kind === 'black' ? 0.95 : 0.85, color: COLS[kind] || 0xffffff, spin: i % 2 ? -4 : 4, grow: 0.15, tilt: (i % 3 - 1) * 0.5 });
      if (kind === 'sun' && !low()) FX.arc(c.pos, reach * 0.7, a0, a0 + span, y, { th: 0.05, life: 0.22, alpha: 0.7, color: 0xfff6c0, spin: i % 2 ? -4 : 4, tilt: (i % 3 - 1) * 0.5 });
      const m = low() ? 3 : 6;
      for (let j = 0; j <= m; j++) { const th = a0 + (span * j) / m, rr = reach * 0.85; puff(kind, new T.Vector3(c.pos.x + Math.cos(th) * rr, y, c.pos.z - Math.sin(th) * rr), 1, { up: 1 }); }
      G.SFX.play('whoosh', 0.5); G.SFX.play(kind === 'water' || kind === 'heal' ? 'splash' : kind === 'wind' ? 'gust' : 'fire', 0.35);
      const fw = c.fwdV, last = i === n - 1;
      for (const f of foes(c)) {
        const d = tv.copy(f.pos).sub(c.pos); const dy = d.y; d.y = 0; const dist = d.length();
        if (dist > reach + 0.4 || dy > 2.6) continue;
        if (dist > 1.2 && Math.acos(G.clamp(d.normalize().dot(fw), -1, 1)) > ang + 0.2) continue;
        strike(c, f, Object.assign({}, p, { dmg: (p.dmg || 14) * (last && p.last ? p.last : 1), kb: last ? p.kbLast || 9 : p.kb || 2, up: last ? p.upLast || 0 : 0, heavy: last && p.heavyLast, stun: last ? 0.5 : 0.35 }));
      }
    }, c);
  };

  // ======================================================================
  // INCENDIAR À DISTÂNCIA: o alvo pega fogo (negro) sem projétil — basta olhar. Todos os inimigos perto do ponto queimam.
  // ======================================================================
  A.fGaze = (c, p) => {
    const ctr = centerOf(c, p), r = p.r || 2;
    const eye = c.rig.jointPos('head').addScaledVector(c.fwdV, 0.3);
    FX.flash(eye, 0xb04aff, 0.7, 0.25);
    G.W.later(p.delay || 0.25, () => {
      if (c.state === 'dead') return;
      for (const f of foes(c)) {
        if (flatD(f.pos, ctr) > r + 0.6) continue;
        const res = strike(c, f, Object.assign({ ub: true, kb: 1, stun: 0.5 }, p), ctr);
        puff(p.kind || 'black', f.pos.clone().setY(f.pos.y + 1), 10);
        if (res === 'block' && p.black) G.blackBurn(f, c, p.black * 0.6, p.blackDps || 12);
      }
      puff(p.kind || 'black', ctr.clone().setY(0.6), 8);
      G.SFX.play('fire', 0.8); FX.shake(0.2);
    }, c);
  };

  // ======================================================================
  // ORGULHO SOLAR: aura que cresce. Mais dano a cada segundo (até o máximo), queima quem chega perto.
  // ======================================================================
  A.fPride = (c, p) => {
    const t = p.t || 7, max = p.max || 0.6;
    c.addBuff('power', t, { val: 0.15 });
    c.addBuff('pride', t, {
      acc: 0, fx: 0, k: 0,
      tick: (f, dt, b) => {
        if (f.state === 'dead') return;
        b.k = Math.min(1, b.k + dt / (t * 0.7));
        if (f.buffs.power) f.buffs.power.val = 0.15 + max * b.k, f.buffs.power.t = Math.max(f.buffs.power.t, b.t);
        b.fx += dt;
        if (b.fx > (low() ? 0.2 : 0.09)) { b.fx = 0; FX.flame(f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.8)), 1, { spread: 0.5 + b.k * 0.5, size: 0.4 + b.k * 0.4, up: 2 }); }
        b.acc += dt;
        if (b.acc >= 0.5) {
          b.acc = 0;
          for (const o of foes(f)) if (flatD(o.pos, f.pos) < 2.2 + b.k * 1.3) G.hit(o, { src: f, dmg: 4 + b.k * 6, kb: 1, minor: true, el: 'fire', dir: dirTo(f.pos, o.pos) });
        }
      },
      end: (f) => { if (f.buffs.power) delete f.buffs.power; },
    });
    if (p.heal) G.leechHeal(c, p.heal);
    if (FX.LF) FX.LF.aura(c, t, 'sun', { op: 0.42, tongue: 1.6 });
    FX.flash(c.pos.clone().setY(1.2), 0xffc040, 3, 0.3); FX.ring(c.pos.clone().setY(0.15), 0.3, 4, 0.5, { color: 0xffc040 });
    puff('sun', c.pos.clone().setY(1), 14, { up: 3 });
    G.SFX.play('chi'); G.SFX.play('fire', 0.8);
  };

  // ======================================================================
  // PUNHO / PÉ COLOSSAL: uma mão (ou bloco) gigante de pedra/areia cai sobre a área e esmaga todos.
  // ======================================================================
  const stoneMat = () => new T.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.95, flatShading: true });
  const sandMat = () => new T.MeshStandardMaterial({ color: 0xcfae72, roughness: 1, flatShading: true });
  A.fColossus = (c, p) => {
    const ctr = centerOf(c, p), r = p.r || 3.4, delay = p.delay || 0.55, kind = p.kind || 'rock';
    FX.marker(ctr, r, delay + 0.25, kind === 'sand' ? 0x604010 : 0x402a10);
    const g = new T.Group();
    const s = r * (p.scale || 1);
    const mat = kind === 'sand' ? sandMat() : stoneMat();
    if (p.shape === 'fist') { // punho: bloco + dedos
      const palm = new T.Mesh(BOX, mat); palm.scale.set(s * 1.3, s * 0.9, s * 1.1); g.add(palm);
      for (let i = 0; i < 4; i++) { const fi = new T.Mesh(BOX, mat); fi.scale.set(s * 0.3, s * 0.35, s * 0.55); fi.position.set((i - 1.5) * s * 0.33, -s * 0.55, s * 0.35); g.add(fi); }
      const wr = new T.Mesh(CYL, mat); wr.scale.set(s * 0.5, s * 3, s * 0.5); wr.position.y = s * 0.4; g.add(wr);
    } else if (p.shape === 'spire') { // montanha pontuda
      const m = new T.Mesh(CONE, mat); m.scale.set(s, s * 2.4, s); m.position.y = -s * 1.2; g.add(m);
    } else { const m = new T.Mesh(BOX, mat); m.scale.set(s * 1.6, s * 1.2, s * 1.6); m.rotation.y = Math.random(); g.add(m); }
    g.position.copy(ctr).setY(p.shape === 'spire' ? -s * 1.4 : 14);
    if (p.shape === 'spire') g.position.y = -0.2 - s * 1.2;
    G.scene.add(g);
    const t0 = G.W.time, fall = p.shape === 'spire' ? 0.18 : 0.25;
    let hitDone = false;
    const ent = {
      owner: c, t: 0, update(dt) {
        const el = G.W.time - t0;
        if (el < delay) { if (p.shape !== 'spire') g.position.y = 14 - 2 * (el / delay); else if (Math.random() < 0.3) puff(kind, ctr.clone().setY(0.2), 2); return true; }
        const k = Math.min(1, (el - delay) / fall);
        if (p.shape === 'spire') g.position.y = -s * 1.4 + s * 1.5 * G.E.out(k);
        else g.position.y = 12 * (1 - k * k) + s * 0.55;
        if (k >= 1 && !hitDone) {
          hitDone = true;
          FX.shake(p.shakeA || 0.9); FX.crack(ctr, r * 1.3, 4); puff(kind, ctr.clone().setY(0.3), 22, { spread: r });
          FX.ring(ctr.clone().setY(0.12), 0.5, r * 1.8, 0.45, { color: COLS[kind], alpha: 0.6 });
          G.SFX.play('boom'); G.SFX.play('rumble', 0.8);
          for (const f of foes(c)) if (flatD(f.pos, ctr) < r + 0.6 && f.pos.y < 5) strike(c, f, Object.assign({ heavy: true, up: 9, kb: 10, ub: true }, p), ctr);
        }
        if (el > delay + fall + (p.stay || 0.9)) return false;
        if (el > delay + fall + (p.stay || 0.9) - 0.3) g.position.y -= dt * s * 4;
        return true;
      },
      cleanup() { G.scene.remove(g); mat.dispose(); },
    };
    G.W.add(ent);
  };

  // ======================================================================
  // CORREDOR: uma frente (maré de areia, onda d'água, rajada) que varre em linha reta e leva todos.
  // ======================================================================
  A.fSweep = (c, p) => {
    const kind = p.kind || 'sand', w = p.w || 3, len = p.len || 14, spd = p.spd || 14;
    const start = c.pos.clone().setY(0).addScaledVector(c.fwdV, 1), dir = c.fwdV;
    const hitSet = new Set();
    let d = 0, acc = 0;
    const side = new T.Vector3(-dir.z, 0, dir.x);
    const wall = new T.Mesh(BOX, kind === 'water' || kind === 'heal' ? (G.waterMat || flat(0x3a9ae0, 0.7)) : flat(kind === 'sand' ? 0xc9a466 : kind === 'smoke' ? 0x6a6674 : kind === 'thread' ? 0xffffff : 0xe8fbff, kind === 'wind' ? 0.18 : 0.7));
    wall.userData.shared = kind === 'water' || kind === 'heal';
    const grp = new T.Group(); grp.add(wall); wall.scale.set(w * 2, p.h || 2.2, 0.8); wall.position.y = (p.h || 2.2) / 2;
    grp.rotation.y = c.yaw; G.scene.add(grp);
    G.W.add({
      owner: c, t: 0, update(dt) {
        d += spd * dt;
        if (d > len) return false;
        const at = start.clone().addScaledVector(dir, d);
        grp.position.copy(at);
        const k = d / len; wall.scale.y = (p.h || 2.2) * Math.sin(Math.min(1, k * 1.2) * Math.PI) + 0.2; wall.position.y = wall.scale.y / 2;
        acc += dt; if (acc > (low() ? 0.08 : 0.04)) { acc = 0; puff(kind, at.clone().addScaledVector(side, G.rand(-w, w)).setY(0.4), 2, { up: 3 }); }
        for (const f of foes(c)) {
          if (hitSet.has(f)) continue;
          const rel = tv.copy(f.pos).sub(at); const along = rel.dot(dir), across = Math.abs(rel.dot(side));
          if (Math.abs(along) < 1.2 && across < w + 0.4 && f.pos.y < (p.h || 2.2) + 1) {
            hitSet.add(f);
            strike(c, f, Object.assign({ kb: 12, up: 5, heavy: true }, p), at.clone().addScaledVector(dir, -2));
          }
        }
        return true;
      },
      cleanup() { G.scene.remove(grp); if (!wall.userData.shared) wall.material.dispose(); },
    });
    G.SFX.play(kind === 'water' || kind === 'heal' ? 'splash' : kind === 'wind' ? 'gust' : 'rumble', 0.8); FX.shake(0.35);
  };

  // ======================================================================
  // CASULO / PRISÃO: envolve o(s) alvo(s) (areia ou fumaça), prende e depois esmaga.
  // ======================================================================
  A.fCocoon = (c, p) => {
    const ctr = centerOf(c, p), r = p.r || 2.2, kind = p.kind || 'sand', hold = p.hold || 1.2;
    const caught = foes(c).filter((f) => flatD(f.pos, ctr) < r + 0.6 && f.pos.y < 4);
    puff(kind, ctr.clone().setY(0.3), 10, { spread: r });
    FX.ring(ctr.clone().setY(0.1), r * 1.4, 0.3, 0.4, { color: COLS[kind], alpha: 0.6 });
    if (!caught.length) { FX.text(ctr.clone().setY(1.6), 'errou', 'miss'); return; }
    for (const f of caught) {
      const first = G.hit(f, { src: c, dmg: p.dmg0 || 8, kb: 0, stun: hold + 0.2, el: c.el, ub: true, minor: true, dir: dirTo(c.pos, f.pos) });
      if (!first || first === 'parry') continue;
      f.rootT = Math.max(f.rootT, hold); f.vel.set(0, Math.min(0, f.vel.y), 0);
      if (f.state !== 'dead' && f.state !== 'down' && !f.boss) { f.endMove && f.endMove(); f.state = 'hit'; f.stun = Math.max(f.stun || 0, hold); }
      const shell = new T.Mesh(SPH, kind === 'sand' ? sandMat() : kind === 'water' ? flat(0x4ab0ff, 0.55) : flat(kind === 'smoke' ? 0x55525e : 0x9a8a70, 0.82));
      shell.scale.set(0.1, 0.1, 0.1);
      FX.temp(shell, hold + 0.25, (e, k) => {
        const el = k * e.max, s = Math.min(1, el / 0.25);
        shell.position.set(f.pos.x, f.pos.y + 1, f.pos.z); shell.scale.set(0.75 * s, 1.15 * s, 0.75 * s);
        if (el > hold) shell.scale.multiplyScalar(1 + (el - hold) * 2);
        if (Math.random() < (low() ? 0.08 : 0.2)) puff(kind, shell.position.clone(), 1, { up: 0.5 });
      });
      G.W.later(hold, () => {
        if (!alive(f)) return;
        strike(c, f, Object.assign({ kb: 6, up: 6, heavy: true, ub: true }, p), f.pos.clone().add(new T.Vector3(0.01, 0, 0)));
        puff(kind, f.pos.clone().setY(1), 14, { spread: 1.5 }); FX.shake(0.5); G.SFX.play(kind === 'smoke' ? 'poof' : 'rumble', 0.9);
        if (p.leech) G.leechHeal(c, (p.dmg || 30) * p.leech);
      }, c);
    }
    G.SFX.play(kind === 'smoke' ? 'smoke' : 'rumble', 0.8);
  };

  // ======================================================================
  // ESCUDO VIVO: absorve dano (shieldHp) por um tempo; devolve um pouco a quem bate de perto.
  // ======================================================================
  A.fShield = (c, p) => {
    const kind = p.kind || 'sand', t = p.t || 5;
    c.addBuff('shieldHp', t, { hp: p.hp || 120 });
    const sh = new T.Mesh(SPH, flat(COLS[kind] || 0xd8b878, 0.22));
    FX.temp(sh, t, (e, k) => {
      const b = c.buffs.shieldHp; const live = b && b.hp > 0 && c.state !== 'dead';
      sh.position.set(c.pos.x, c.pos.y + 1, c.pos.z); sh.scale.setScalar(live ? 1.35 + Math.sin(k * 40) * 0.03 : 0.001);
      sh.material.opacity = live ? 0.22 : 0;
      if (live && Math.random() < (low() ? 0.06 : 0.16)) puff(kind, sh.position.clone().add(new T.Vector3(G.rand(-1, 1), G.rand(-0.8, 0.8), G.rand(-1, 1))), 1, { up: 0.3 });
      if (!live) e.life = Math.min(e.life, 0.01);
    });
    puff(kind, c.pos.clone().setY(1), 14);
    if (p.heal) G.leechHeal(c, p.heal);
    G.SFX.play(kind === 'water' || kind === 'heal' ? 'splash' : 'rumble', 0.7);
  };

  // ======================================================================
  // CUBO DE POEIRA: um prisma translúcido cresce sobre a área e desintegra quem estiver dentro (dano enorme, demora a sair).
  // ======================================================================
  A.fDust = (c, p) => {
    const ctr = centerOf(c, p).setY(1.2), r = p.r || 2.2, grow = p.grow || 0.55;
    const box = new T.Mesh(BOX, add(0xf4f0ff, 0.0)); box.position.copy(ctr);
    const edge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    const g = new T.Group(); g.add(box); g.add(edge); g.position.copy(ctr); box.position.set(0, 0, 0);
    G.scene.add(g);
    let done = false;
    G.W.add({
      owner: c, t: 0, update(dt) {
        this.t += 0; const el = (this.age = (this.age || 0) + dt);
        const k = Math.min(1, el / grow);
        const s = r * 2 * G.E.out(k); g.scale.setScalar(Math.max(0.01, s)); g.rotation.y += dt * 1.5; g.rotation.x = Math.sin(el * 3) * 0.2;
        box.material.opacity = 0.25 * k;
        if (!low() && Math.random() < 0.5) FX.glow(ctr.clone().add(new T.Vector3(G.rand(-r, r), G.rand(-1, 1), G.rand(-r, r))), 1, { color: 0xffffff, speed: 1, size: 0.2 });
        if (k >= 1 && !done) {
          done = true;
          FX.flash(ctr, 0xffffff, r * 2.5, 0.3); FX.screen('rgba(255,255,255,.35)', 0.25); G.SFX.play('boom'); FX.shake(0.6);
          for (const f of foes(c)) if (flatD(f.pos, ctr) < r + 0.5 && Math.abs(f.pos.y + 1 - ctr.y) < r + 1.2) { const res = strike(c, f, Object.assign({ heavy: true, ub: true, kb: 4, up: 4 }, p), ctr); if (ok(res)) puff('dust', f.pos.clone().setY(1), 16); }
        }
        if (el > grow + 0.35) { g.scale.multiplyScalar(1 - dt * 6); box.material.opacity *= 0.8; edge.material.opacity *= 0.8; }
        return el < grow + 0.65;
      },
      cleanup() { G.scene.remove(g); box.material.dispose(); edge.geometry.dispose(); edge.material.dispose(); },
    });
    FX.marker(ctr.clone().setY(0), r, grow + 0.1, 0x6a6a80);
    G.SFX.play('chi', 0.6);
  };

  // ======================================================================
  // SENTIDO DO VENTO (instinto/esquiva): por um tempo, cada golpe tem chance de ser esquivado sozinho (com contra-rajada).
  // ======================================================================
  A.fSense = (c, p) => {
    c.addBuff('airSense', p.t || 5, { ch: p.ch || 0.55, n: p.n || 4, counter: p.counter || 0 });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 3, 0.4, { color: COLS[p.kind] || 0xcff6ff }); puff(p.kind || 'wind', c.pos.clone().setY(1), 10);
    G.SFX.play('gust', 0.7);
  };
  G.airSense = (tgt, o) => {
    const b = tgt.buffs.airSense; if (!b || b.n <= 0 || o.minor || o._ts) return false;
    if (Math.random() > b.ch) return false;
    b.n--;
    if (b.n <= 0) delete tgt.buffs.airSense;
    const src = o.src, side = tgt.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    tgt.pos.addScaledVector(side, 1.6); inArena(tgt.pos);
    tgt.inv = Math.max(tgt.inv, 0.25);
    FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'esquiva', 'miss'); FX.wind(tgt.pos.clone().setY(1), low() ? 4 : 9, { spread: 2 });
    G.SFX.play('whoosh', 0.6);
    if (b.counter && src && src.pos && flatD(src.pos, tgt.pos) < 4.5) G.W.later(0.08, () => { if (alive(src)) G.hit(src, { src: tgt, dmg: b.counter, kb: 9, up: 3, el: 'air', dir: dirTo(tgt.pos, src.pos) }); }, tgt);
    return true;
  };

  // ======================================================================
  // INSTINTO DO AVATAR: olhos e tatuagens brilham — poder, velocidade e esquiva automática; solta uma explosão de vento ao ativar.
  // ======================================================================
  A.fAvatar = (c, p) => {
    const t = p.t || 6;
    c.addBuff('power', t, { val: p.val || 0.35 });
    c.addBuff('speed', t, { mult: 1.35 });
    c.addBuff('airSense', t, { ch: 0.5, n: 6, counter: 18 });
    c.addBuff('avatar', t, {
      fx: 0,
      tick: (f, dt, b) => { b.fx += dt; if (b.fx > (low() ? 0.25 : 0.1)) { b.fx = 0; FX.glow(f.rig.jointPos('head'), 1, { color: 0xbff6ff, speed: 0.6, size: 0.35 }); FX.swirl(f.pos, 1, 2, low() ? 1 : 3, { w: 8, up: 1.5, size: 0.3, alpha: 0.35 }); } },
    });
    FX.flash(c.pos.clone().setY(1.5), 0xbff6ff, 4, 0.35); FX.screen('rgba(190,246,255,.35)', 0.3);
    A.fNova(c, { at: 'self', r: p.r || 5, dmg: p.dmg || 30, kb: 16, up: 6, heavy: true, kind: 'wind', shake: 0.6 });
    G.SFX.play('gust'); G.SFX.play('chi');
  };

  // ======================================================================
  // TORNADOS ERRANTES: colunas de vento que andam atrás dos inimigos, levantando e cortando.
  // ======================================================================
  A.fTwisters = (c, p) => {
    const n = p.n || 3, dur = p.dur || 3.2, r = p.r || 1.4;
    for (let i = 0; i < n; i++) {
      const a = c.yaw + (i - (n - 1) / 2) * 0.7;
      const pos = c.pos.clone().setY(0).add(new T.Vector3(Math.sin(a) * 2.5, 0, Math.cos(a) * 2.5));
      const cone = new T.Mesh(CONE, add(0xdff6ff, 0.22)); cone.rotation.x = Math.PI; // ponta para baixo
      const grp = new T.Group(); grp.add(cone); cone.position.y = 4.2; cone.scale.set(r * 1.2, 4.2, r * 1.2); G.scene.add(grp);
      let age = 0, acc = 0, fx = 0;
      const hitT = new Map(), hitN = new Map();
      G.W.add({
        owner: c, t: 0, update(dt) {
          age += dt; if (age > dur || c.state === 'dead') return false;
          const list = foes(c);
          let best = null, bd = 1e9; for (const f of list) { const d = flatD(f.pos, pos); if (d < bd) { bd = d; best = f; } }
          if (best) { const dv = dirTo(pos, best.pos); pos.addScaledVector(dv, (p.spd || 4.5) * dt); }
          pos.x += Math.sin(age * 3 + i) * dt * 2; inArena(pos);
          grp.position.copy(pos); cone.rotation.y += dt * 12;
          fx += dt; if (fx > (low() ? 0.12 : 0.05)) { fx = 0; FX.swirl(pos, r, 3.5, low() ? 2 : 4, { w: 12, up: 3, size: 0.4, alpha: 0.4, dust: low() ? 0 : 1 }); }
          for (const f of list) {
            if (flatD(f.pos, pos) > r + 0.5) continue;
            f.vel.x += (pos.x - f.pos.x) * dt * 6; f.vel.z += (pos.z - f.pos.z) * dt * 6;
            const last = hitT.get(f) || -9;
            if (age - last > (p.tick || 0.45) && (hitN.get(f) || 0) < (p.maxHits || 4)) { hitT.set(f, age); hitN.set(f, (hitN.get(f) || 0) + 1); strike(c, f, Object.assign({ minor: false, kb: 1.5, up: p.up || 5, stun: 0.35 }, p), pos); }
          }
          return true;
        },
        cleanup() { G.scene.remove(grp); cone.material.dispose(); },
      });
    }
    G.SFX.play('gust'); FX.shake(0.3);
  };

  // ======================================================================
  // SOLDADOS DE FUMAÇA: bonecos de fumaça correm até cada inimigo e socam (vários golpes).
  // ======================================================================
  A.fSquad = (c, p) => {
    const n = p.n || 3;
    const list = foes(c);
    for (let i = 0; i < n; i++) {
      const tgt0 = list.length ? list[i % list.length] : null;
      const a = c.yaw + (i - (n - 1) / 2) * 0.9;
      const pos = c.pos.clone().setY(0).add(new T.Vector3(Math.sin(a) * 1.6, 0, Math.cos(a) * 1.6));
      const body = new T.Group();
      const mat = flat(0x8d8a96, 0.75);
      const torso = new T.Mesh(SPH, mat); torso.scale.set(0.4, 0.6, 0.3); torso.position.y = 1.1; body.add(torso);
      const head = new T.Mesh(SPH, mat); head.scale.setScalar(0.26); head.position.y = 1.9; body.add(head);
      const fist = new T.Mesh(SPH, mat); fist.scale.setScalar(0.2); fist.position.set(0.3, 1.2, 0.3); body.add(fist);
      G.scene.add(body);
      let age = 0, cd = 0.2, hits = 0, fx = 0, tgt = tgt0;
      G.W.add({
        owner: c, t: 0, update(dt) {
          age += dt;
          if (age > (p.dur || 3.5) || hits >= (p.hits || 3) || c.state === 'dead') { puff('smoke', pos.clone().setY(1), 6); return false; }
          if (!alive(tgt)) { const l = foes(c); tgt = l.length ? l[0] : null; if (!tgt) return age < 0.5; }
          const d = flatD(tgt.pos, pos), dv = dirTo(pos, tgt.pos);
          if (d > 1.1) pos.addScaledVector(dv, (p.spd || 9) * dt);
          body.position.copy(pos); body.rotation.y = Math.atan2(dv.x, dv.z);
          fist.position.z = 0.3 + Math.max(0, Math.sin(age * 14)) * 0.4;
          fx += dt; if (fx > (low() ? 0.14 : 0.06)) { fx = 0; FX.smoke(pos.clone().setY(G.rand(0.3, 1.8)), 1, { size: 0.5, up: 0.5, alpha: 0.4 }); }
          cd -= dt;
          if (d < 1.4 && cd <= 0) { cd = p.gap || 0.35; hits++; strike(c, tgt, Object.assign({ kb: hits >= (p.hits || 3) ? 9 : 2, up: hits >= (p.hits || 3) ? 4 : 0, stun: 0.4 }, p), pos); puff('smoke', tgt.pos.clone().setY(1.1), 4); }
          return true;
        },
        cleanup() { G.scene.remove(body); mat.dispose(); },
      });
    }
    puff('smoke', c.pos.clone().setY(1), 12); G.SFX.play('poof');
  };

  // ======================================================================
  // SERPENTE / TENTÁCULO: um braço (de fumaça, areia ou água) agarra o inimigo mais perto na frente e o puxa até você.
  // ======================================================================
  A.fGrab = (c, p) => {
    const range = p.range || 10, kind = p.kind || 'smoke';
    const list = foes(c).filter((f) => flatD(f.pos, c.pos) < range).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos));
    const n = Math.min(list.length, p.multi || 1);
    if (!n) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    for (let i = 0; i < n; i++) {
      const f = list[i];
      const hand = c.handPos('R');
      const seg = low() ? 6 : 10;
      for (let j = 0; j <= seg; j++) {
        G.W.later(j * 0.012, () => { const q = hand.clone().lerp(f.pos.clone().setY(f.pos.y + 1), j / seg); q.y += Math.sin((j / seg) * Math.PI) * 0.8; puff(kind, q, 1, { up: 0.2 }); }, c);
      }
      G.W.later(0.14, () => {
        if (!alive(f)) return;
        const res = strike(c, f, Object.assign({ kb: 0, stun: 0.7, ub: p.ub }, p), c.pos);
        if (ok(res) && !f.boss) {
          const d = dirTo(f.pos, c.pos), dist = Math.max(0, flatD(f.pos, c.pos) - 1.4);
          f.vel.x = d.x * dist * 3.2; f.vel.z = d.z * dist * 3.2; f.vel.y = 3; f.grounded = false;
          if (p.slam) G.W.later(0.35, () => { if (alive(f)) strike(c, f, Object.assign({}, p, { dmg: p.slam, kb: 12, up: 6, heavy: true }), c.pos); }, c);
        }
      }, c);
    }
    G.SFX.play(kind === 'smoke' ? 'smoke' : kind === 'water' ? 'splash' : 'rumble', 0.7);
  };
  // ======================================================================
  // PAZ (fumaça rasta): quem está em paz bate mais fraco e as recargas dele andam mais devagar;
  // quem espalha a paz recarrega mais rápido. Só os golpes escolhidos (p.peace) deixam paz ao acertar.
  // ======================================================================
  G.peaceApply = (src, f, val, t, slow) => {
    if (!alive(f)) return;
    const b = f.buffs.peace;
    if (b && b.val >= val && b.t >= t) return;
    f.addBuff('peace', Math.max(t, b ? b.t : 0), {
      val: Math.max(val, b ? b.val : 0), slow: Math.max(slow || 0.35, b ? b.slow : 0), fx: 0,
      tick: (g, dt, bb) => {
        for (const k in g.cds) if (g.cds[k] > 0) g.cds[k] += dt * bb.slow; // recargas mais lentas
        bb.fx -= dt; if (bb.fx <= 0) { bb.fx = low() ? 0.5 : 0.25; FX.glow(g.pos.clone().setY(g.pos.y + 2.1), 1, { color: G.pick([0x2ecc40, 0xffd700, 0xe8202a]), size: 0.22, speed: 0.6, grav: -1 }); if (!low()) FX.smoke(g.pos.clone().setY(g.pos.y + 1.2), 1, { size: 0.45, up: 0.4, alpha: 0.3 }); }
      },
    });
  };
  const hPeace = G.hit;
  G.hit = (tgt, o) => {
    if (o && o.src && o.src.buffs && o.src.buffs.peace && o.dmg && o.src !== tgt) o = Object.assign({}, o, { dmg: o.dmg * (1 - o.src.buffs.peace.val) });
    const r = hPeace(tgt, o);
    return r;
  };
  A.fPeace = (c, p) => {
    const r = p.r || 7, list = foes(c).filter((f) => flatD(f.pos, c.pos) < r);
    for (const f of list) { G.peaceApply(c, f, p.val || 0.3, p.t || 6, p.slow || 0.45); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'PAZ', 'heal'); }
    if (p.cdCut) for (const k in c.cds) if (c.cds[k] > 0) c.cds[k] = Math.max(0, c.cds[k] - p.cdCut);
    c.addBuff('peaceHost', p.t || 6, { tick: (g, dt) => { for (const k in g.cds) if (g.cds[k] > 0) g.cds[k] -= dt * (p.haste || 0.35); } }); // recarga mais rápida
    if (p.heal) G.leechHeal(c, p.heal);
    for (const [i, col] of [0x2ecc40, 0xffd700, 0xe8202a].entries()) FX.ring(c.pos.clone().setY(0.15 + i * 0.25), 0.4, r, 0.6 + i * 0.1, { color: col, alpha: 0.55 });
    puff('smoke', c.pos.clone().setY(1), 12, { spread: 2 });
    G.SFX.play('chi'); G.SFX.play('smoke', 0.6);
    if (!list.length && !p.quiet) FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'paz no ar', 'heal');
  };
})();
