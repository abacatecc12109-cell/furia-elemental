// ELETRICIDADE — parte 2: o martelo Mjölnir (modelo, arremesso que volta, golpes de martelo dos quadrinhos),
// técnicas de raio de mangás/animes (lâmina na mão, corrente pelo corpo, agulhas, fera do céu, armadura, respiração do trovão),
// eletromagnetismo (canhão de trilho, areia de ferro, polaridade, pulso eletromagnético, levitação) e a forma final de âmbar
// (o corpo vira onda eletromagnética: muito forte, mas o corpo se desfaz no fim). Usa os arquétipos de arch-volt.js.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, EL = 'volt';
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const bolt = (a, b, o) => G.voltBoltFx(a, b, o);
  const strike = (c, f, p, from) => G.voltStrike(c, f, p, from);
  const nearest = (from, list, max = 99) => { let b = null, bd = max; for (const f of list) { const d = flatD(f.pos, from); if (d < bd) { bd = d; b = f; } } return b; };
  const tgtOf = (c) => (alive(c.opp) && foes(c).includes(c.opp) ? c.opp : nearest(c.pos, foes(c)));

  // ---------- modelo do martelo (peças compartilhadas) ----------
  const keep = (g) => { g.userData.keep = true; return g; };
  const HEAD = keep(new T.BoxGeometry(0.34, 0.24, 0.24));
  const HANDLE = keep(new T.CylinderGeometry(0.035, 0.04, 0.5, 8));
  const POMMEL = keep(new T.SphereGeometry(0.05, 8, 6));
  const MAT = { steel: new T.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.9, roughness: 0.3 }), leather: new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 }), glow: new T.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }) };
  for (const k in MAT) MAT[k].userData.keep = true;
  function makeHammer() {
    const g = new T.Group();
    const head = new T.Mesh(HEAD, MAT.steel); head.position.y = 0.27; g.add(head);
    const handle = new T.Mesh(HANDLE, MAT.leather); g.add(handle);
    const pom = new T.Mesh(POMMEL, MAT.steel); pom.position.y = -0.27; g.add(pom);
    const aura = new T.Mesh(HEAD, MAT.glow); aura.scale.setScalar(1.35); aura.position.y = 0.27; g.add(aura);
    g.userData.aura = aura;
    return g;
  }
  G.voltMakeHammer = makeHammer;
  // martelo na mão: preso no osso da mão direita (some quando é arremessado)
  function hammerOf(c) {
    if (c._vHam) return c._vHam;
    const g = makeHammer(); g.position.set(0, -0.12, 0.02); g.rotation.x = Math.PI; g.visible = false;
    try { c.rig.j.handR.add(g); } catch (e) { G.scene.add(g); }
    return (c._vHam = g);
  }
  A.vHammer = (c, p) => {
    const g = hammerOf(c); g.visible = true; c._vHamOut = false;
    c.addBuff('vHammerHeld', p.t || 1.2, { fx: 0, tick: (f, dt, b) => { const h = f._vHam; if (!h) return; h.visible = !f._vHamOut; h.userData.aura.visible = Math.random() < 0.7; if ((b.fx += dt) > (low() ? 0.3 : 0.12) && h.visible) { b.fx = 0; const w = new T.Vector3(); h.getWorldPosition(w); FX.glow(w, 1, { color: 0x9ad8ff, speed: 1, size: 0.12 }); } }, end: (f) => { if (f._vHam) f._vHam.visible = false; } });
  };
  G.voltHammerPrewarm = (c) => { if (c && c.el === EL) hammerOf(c); };

  // ======================================================================
  // ARREMESSO DO MARTELO: voa até o alvo, ricocheteia entre n inimigos e volta para a mão (acertando de novo no caminho)
  // ======================================================================
  A.vHammerThrow = (c, p) => {
    A.vHammer(c, { t: 4 });
    c._vHamOut = true;
    const g = makeHammer(); g.scale.setScalar(1.6); const pos = c.handPos('R'); g.position.copy(pos); G.scene.add(g);
    let targets = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 22)).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos)).slice(0, p.bounce || 1);
    if (!targets.length) targets = [];
    let i = 0, back = false, age = 0, fx = 0;
    const spd = p.spd || 22, hitBack = new Set();
    const end0 = c.pos.clone().addScaledVector(c.fwdV, 10).setY(1.2);
    G.SFX.play('whoosh', 0.7);
    G.W.add({
      owner: c, update(dt) {
        age += dt; if (age > 5 || c.state === 'dead') return false;
        g.rotation.x += dt * 22;
        let goal;
        if (!back && !targets.length) goal = end0;
        else if (!back) { const t = targets[i]; if (!alive(t)) { i++; if (i >= targets.length) back = true; return true; } goal = chest(t); }
        else goal = c.handPos('R');
        const d = goal.clone().sub(g.position), L = d.length();
        if ((fx += dt) > (low() ? 0.08 : 0.04)) { fx = 0; bolt(g.position.clone(), g.position.clone().addScaledVector(d, -0.08), { w: 0.05, life: 0.1, yel: true }); }
        if (L < 0.7) {
          if (!back && !targets.length) back = true;
          else if (!back) { strike(c, targets[i], Object.assign({ kb: 7, up: 2 }, p), g.position); FX.flash(g.position, 0xffffff, 1.6, 0.12); G.SFX.play('heavy', 0.5); i++; if (i >= targets.length) back = true; }
          else { FX.flash(g.position, 0x9ad8ff, 1.2, 0.12); G.SFX.play('zap', 0.5); return false; }
          return true;
        }
        g.position.addScaledVector(d.normalize(), Math.min(L, spd * dt));
        if (back && p.ret) for (const f of foes(c)) if (!hitBack.has(f) && G.bodyDist(f, g.position) < 1) { hitBack.add(f); strike(c, f, Object.assign({}, p, { dmg: p.ret, kb: 5 }), g.position); }
        return true;
      },
      cleanup() { G.scene.remove(g); c._vHamOut = false; },
    });
  };

  // ======================================================================
  // FEIXE CONTÍNUO (rajada divina do martelo, rugido do dragão): raio largo em linha reta por um tempo
  // ======================================================================
  A.vBeam = (c, p) => {
    const dur = p.dur || 1, range = p.range || 16, w = p.w || 1.3, mv = c.move;
    const core = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10, 1, true), new T.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
    core.geometry.rotateX(Math.PI / 2); core.geometry.translate(0, 0, 0.5); G.scene.add(core);
    let age = 0, tick = 0;
    G.W.add({
      owner: c, update(dt) {
        age += dt; if (age > dur || c.state === 'dead' || (p.hold && (c.state !== 'move' || c.move !== mv))) return false;
        const o = tgtOf(c); if (o && p.track !== false) c.yaw += G.angDiff(c.yaw, Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z)) * Math.min(1, dt * 4);
        const from = c.pos.clone().setY(c.pos.y + 1.3).addScaledVector(c.fwdV, 0.6), to = inArena(from.clone().addScaledVector(c.fwdV, range), 0.2);
        core.position.copy(from); core.lookAt(to); const s = w * 0.35 * (0.8 + Math.random() * 0.4); core.scale.set(s, s, from.distanceTo(to));
        if (Math.random() < (low() ? 0.3 : 0.7)) bolt(from, to, { w: 0.06, life: 0.08, yel: Math.random() < 0.5 });
        if ((tick -= dt) <= 0) {
          tick = p.tick || 0.15;
          const fw = c.fwdV;
          for (const f of foes(c)) { const rel = f.pos.clone().sub(c.pos); const al = rel.x * fw.x + rel.z * fw.z; if (al > 0 && al < range && Math.abs(rel.x * fw.z - rel.z * fw.x) < w) strike(c, f, Object.assign({ kb: 2, stun: 0.3, minor: !p.major }, p), c.pos); }
          G.SFX.play('zap', 0.35); FX.shake(0.12);
        }
        return true;
      },
      cleanup() { G.scene.remove(core); core.geometry.dispose(); core.material.dispose(); },
    });
    FX.flash(c.handPos('R'), 0xffffff, 2, 0.2); G.SFX.play('thunder', 0.6);
  };

  // ======================================================================
  // CORTE / CHICOTE (lâmina de raio, areia de ferro): arco na frente que acerta todos no alcance
  // ======================================================================
  A.vSweep = (c, p) => {
    const reach = p.reach || 3.5, ang = p.ang || 1.1, n = p.n || 1;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.14), () => {
      if (c.state === 'dead') return;
      const span = ang * 2, a0 = c.yaw - Math.PI / 2 - span / 2, y = c.pos.y + 1.1 + (i % 2 ? 0.3 : -0.1);
      FX.arc(c.pos, reach * 0.85, a0, a0 + span, y, { th: 0.08, life: 0.25, alpha: 0.9, color: p.sand ? 0x30303a : 0xfff27a, spin: i % 2 ? -4 : 4, tilt: (i % 3 - 1) * 0.4 });
      if (!low()) FX.arc(c.pos, reach * 0.7, a0, a0 + span, y, { th: 0.04, life: 0.2, alpha: 0.7, color: 0x7ad8ff });
      if (p.sand) FX.dust(c.front(reach * 0.6, 1), low() ? 3 : 6, { spread: 1.2, color: 0x2a2a30, size: 0.3 });
      G.SFX.play(p.sand ? 'slash' : 'zap', 0.5);
      for (const f of foes(c)) {
        const d = f.pos.clone().sub(c.pos); d.y = 0; const dist = d.length();
        if (dist > reach + 0.4) continue;
        if (dist > 1.2 && Math.acos(G.clamp(d.normalize().dot(c.fwdV), -1, 1)) > ang + 0.2) continue;
        const last = i === n - 1;
        strike(c, f, Object.assign({}, p, { kb: last ? p.kbLast || 8 : 2, up: last ? p.upLast || 0 : 0, para: last ? p.para : 0 }), c.pos);
      }
    }, c);
  };

  // energia juntando na mão (antecipação)
  A.vGather = (c, p) => {
    const n = Math.ceil((p.t || 0.4) / 0.07);
    for (let i = 0; i < n; i++) G.W.later(i * 0.07, () => { if (c.state !== 'move') return; const h = c.handPos(p.hand || 'R'); bolt(h, h.clone().add(new T.Vector3(G.rand(-0.5, 0.5), G.rand(-0.5, 0.5), G.rand(-0.5, 0.5))), { w: 0.03, life: 0.08, yel: i % 2 === 0 }); if (i % 3 === 0) G.SFX.play('zap', 0.25); }, c);
    FX.flash(c.handPos(p.hand || 'R'), 0xe8f6ff, 0.9, p.t || 0.4);
  };

  // ======================================================================
  // FORMA FINAL DE ÂMBAR: corpo vira onda eletromagnética. Poder, velocidade, reflexo, golpes atravessam e todo ataque
  // dá raio extra; quando acaba, o corpo se desfaz um pouco (perde vida) e fica atordoado.
  // ======================================================================
  A.vFinal = (c, p) => {
    const t = p.t || 7;
    c.addBuff('power', t, { val: p.val || 0.4 });
    c.addBuff('speed', t, { mult: 1.5 });
    c.addBuff('vReflex', t, { n: 8, ch: 0.6, counter: 18 });
    c.addBuff('vForm', t, { ch: 0.5, fx: 0, tick: (f, dt, b) => { if ((b.fx += dt) > (low() ? 0.15 : 0.06)) { b.fx = 0; const h = f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.9)); bolt(h, h.clone().add(new T.Vector3(G.rand(-0.9, 0.9), G.rand(-0.6, 0.6), G.rand(-0.9, 0.9))), { w: 0.035, life: 0.1, yel: Math.random() < 0.6 }); } } });
    c.addBuff('vAmber', t, { end: (f) => { if (f.state === 'dead') return; const loss = Math.round(f.maxHp * (p.cost || 0.12)); f.hp = Math.max(1, f.hp - loss); FX.text(f.pos.clone().setY(f.pos.y + 2.4), '-' + loss + ' corpo se desfaz', 'miss'); if (f.state !== 'down') { f.endMove && f.endMove(true); f.state = 'hit'; f.stun = 1; } } });
    for (const f of foes(c)) if (G.voltParalyze && flatD(f.pos, c.pos) < 6) G.voltParalyze(f, 0.5);
    FX.flash(c.pos.clone().setY(1.2), 0xfff27a, 5, 0.35); FX.screen('rgba(255,220,90,.35)', 0.4); G.SFX.play('thunder'); G.SFX.play('chi');
    if (G.voltCharge) G.voltCharge(c, 5);
  };

  // ---------- golpes v53+ ----------
  const S = 'vStance';
  const zap = (t1, t2) => [[0, S], [0.08, 'fBolt', 'snap'], [t1, 'fBolt'], [t2, S, 'sine']];
  const sky = (t1, t2) => [[0, S], [0.12, 'vSky', 'io'], [t1, 'vSky'], [t2, S, 'sine']];
  const chg = (t1, t2) => [[0, S], [0.12, 'fCharge', 'io'], [t1, 'fCharge'], [t2, S, 'sine']];
  const dash = (t1, t2) => [[0, S], [0.05, 'dashDive', 'snap'], [t1, 'dashDive'], [t2, S, 'sine']];
  const smash = (t1, t2) => [[0, S], [0.15, 'eHammerUp', 'io'], [t1, 'eSlam', 'snap'], [t2, S, 'sine']];
  const thrust = (t1, t2) => [[0, S], [0.1, 'fCharge', 'io'], [t1 * 0.6, 'aCrouch', 'io'], [t1, 'ePunchR', 'snap'], [t2, S, 'sine']];
  const H = (t) => [0, 'vHammer', { t }];
  const L = [
    // martelo
    ['v53', 'Arremesso do Mjölnir', 'atk', 8, 2.6, [2, 22], 'Arremessa o martelo: ele acerta o alvo, ricocheteia em até 3 inimigos e volta para a mão.', zap(0.3, 0.45), [H(0.5), [0.12, 'vHammerThrow', { dmg: 22, bounce: 3, ret: 8, para: 0.2 }]]],
    ['v54', 'Golpe do Martelo', 'atk', 7, 2, [0, 3.2], 'Martelada eletrificada de perto que derruba.', smash(0.3, 0.5), [H(0.6), [0.3, 'vSweep', { reach: 2.6, ang: 0.8, dmg: 30, kbLast: 12, upLast: 6, heavyLast: true, para: 0.2 }]]],
    ['v55', 'Estrondo do Trovão', 'atk', 12, 4.5, [0, 5], 'Bate o martelo no chão: um estrondo de trovão em volta joga todos para cima.', smash(0.35, 0.6), [H(0.7), [0.35, 'vNova', { r: 5, dmg: 34, kb: 12, up: 7, shake: 0.7 }]]],
    ['v56', 'Rajada Divina', 'atk', 14, 6, [0, 16], 'Ergue o martelo e solta um feixe de raio contínuo para a frente.', [[0, S], [0.1, 'fBolt', 'io'], [1.0, 'fBolt'], [1.2, S, 'sine']], [H(1.2), [0.15, 'vBeam', { dur: 0.9, dmg: 7, range: 16, w: 1.3, hold: true }]]],
    ['v57', 'Queda do Céu', 'atk', 13, 5, [2, 10], 'Salta alto girando o martelo e cai como um raio no chão.', [[0, S], [0.1, 'aCrouch', 'io'], [0.25, 'aLeap', 'out'], [0.7, 'eSlam', 'snap'], [0.9, S, 'sine']], [H(1), [0.45, 'vBlink', { to: 'front', inv: 0.4 }], [0.2, 'leap', { vy: 10, fwd: 0, slam: { type: 'vNova', r: 3.6, dmg: 36, kb: 10, up: 6, shake: 0.8 } }]], { noLock: true }],
    ['v58', 'Martelo Giratório', 'def', 8, 8, [0, 40], 'Gira o martelo em volta: desvia projéteis e dá choque em quem chega perto por 3s.', chg(0.4, 0.6), [H(3), [0.1, 'vField', { r: 2.4, dur: 3, deflect: true, dmg: 8, tick: 0.4 }]]],
    ['v59', 'Voo do Martelo', 'mob', 5, 3, [0, 40], 'Gira o martelo e é puxado por ele para a frente, voando.', dash(0.3, 0.45), [H(0.6), [0.05, 'leap', { vy: 7, fwd: 14, float: 0.4 }]], { noLock: true }],
    ['v60', 'Chamado da Tempestade', 'sup', 60, 20, [0, 30], 'SUPREMA: ergue o martelo ao céu; raios caem em todos e o martelo devolve tudo num feixe enorme.', sky(1.6, 1.9), [H(1.9), [0.15, 'vSky', { all: true, n: 2, gap: 0.3, dmg: 20, r: 2, w: 0.3 }], [0.9, 'vBeam', { dur: 0.8, dmg: 10, range: 20, w: 1.8, major: true, hold: true }]], { sa: true }],
    // jutsus de raio
    ['v61', 'Lâmina Relâmpago', 'atk', 12, 5, [0, 12], 'Junta o raio na mão (canto de mil pássaros) e atravessa o alvo numa estocada.', thrust(0.5, 0.75), [[0.02, 'vGather', { t: 0.4 }], [0.42, 'vBlink', { to: 'front', dmg: 40, r: 2, kb: 12, up: 3, para: 0.4, inv: 0.3 }]], { noLock: true }],
    ['v62', 'Corrente do Corpo', 'ctl', 7, 4, [0, 3.5], 'O raio corre pela pele e sai para todos os lados, paralisando quem está colado.', chg(0.25, 0.4), [[0.1, 'vNova', { r: 2.6, dmg: 14, kb: 4, para: 0.8 }]]],
    ['v63', 'Agulhas de Raio', 'atk', 8, 3, [2, 16], 'Dispara uma chuva de agulhas finas de raio.', zap(0.35, 0.5), [[0.08, 'vShot', { kind: 'orb', n: 8, gap: 0.03, spread: 0.12, spd: 24, life: 1, dmg: 5, size: 0.08 }]]],
    ['v64', 'Lança Estendida', 'atk', 10, 4, [0, 10], 'A lâmina na mão se estica numa lança de raio que atravessa a linha.', thrust(0.35, 0.55), [[0.02, 'vGather', { t: 0.25 }], [0.3, 'vBolt', { line: true, range: 10, dmg: 30, w: 0.14, kb: 8 }]]],
    ['v65', 'Cães Elétricos', 'atk', 9, 3.5, [0, 18], 'Dois cães de raio correm atrás dos inimigos e pulam entre eles.', palmL(0.3, 0.45), [[0.1, 'vShot', { kind: 'spirit', n: 2, gap: 0.1, spread: 0.5, spd: 13, dmg: 14, jumps: 2, para: 0.25 }]]],
    ['v66', 'Fera do Céu', 'sup', 55, 20, [0, 26], 'SUPREMA: puxa o raio de uma nuvem de tempestade; uma fera de raio desce do céu sobre o alvo.', sky(1.3, 1.6), [[0.15, 'vStorm', { dur: 0.9, gap: 0.3, dmg: 8, r: 1.4 }], [0.9, 'vSky', { dmg: 70, r: 3.2, w: 0.6, delay: 0.35, shake: 1, kb: 12, up: 7, heavy: true }]], { sa: true }],
    ['v67', 'Armadura do Trovão', 'def', 12, 12, [0, 40], 'Veste o corpo de raio: +25% de dano, muito mais rápido e reflexo automático por 6s.', chg(0.35, 0.5), [[0.1, 'vBuff', { kind: 'aura', t: 6, val: 0.25, mult: 1.35 }], [0.15, 'vBuff', { kind: 'reflex', t: 6, n: 3, ch: 0.5, counter: 12 }]]],
    ['v68', 'Laço Duplo', 'atk', 11, 4.5, [0, 12], 'Avança como raio com o braço aberto e derruba todos na linha.', dash(0.3, 0.5), [[0.04, 'vBlink', { to: 'fwd', dist: 9, line: true, dmg: 32, kb: 14, up: 6, heavy: true }]], { noLock: true }],
    // respiração do trovão / velocidade
    ['v69', 'Primeira Forma do Trovão', 'atk', 9, 3, [0, 14], 'Um único passo veloz: atravessa o alvo cortando como um relâmpago.', dash(0.2, 0.4), [[0.12, 'vBlink', { to: 'behind', line: true, dmg: 34, kb: 6, para: 0.2 }]], { noLock: true }],
    ['v70', 'Seis Relâmpagos', 'atk', 13, 6, [0, 14], 'Seis passos de raio seguidos, cortando quem estiver perto a cada pisada.', dash(0.9, 1.1), [[0.05, 'vBlink', { n: 6, gap: 0.13, to: 'behind', line: true, dmg: 10, kb: 2 }]], { noLock: true }],
    // eletromagnetismo
    ['v71', 'Canhão de Trilho', 'atk', 13, 6, [3, 26], 'Joga uma moeda e a acelera com magnetismo: um disparo que atravessa tudo em linha reta.', zap(0.5, 0.7), [[0.1, 'vGather', { t: 0.3 }], [0.42, 'vBolt', { line: true, range: 26, dmg: 46, w: 0.22, kb: 16, heavy: true }], [0.42, 'shake', { a: 0.6 }]]],
    ['v72', 'Chicote de Areia de Ferro', 'atk', 9, 3, [0, 5], 'Ergue a areia de ferro do chão num chicote serrilhado que corta três vezes.', zap(0.5, 0.65), [[0.1, 'vSweep', { sand: true, n: 3, reach: 4.6, ang: 1.1, dmg: 11, kbLast: 8 }]]],
    ['v73', 'Polaridade', 'ctl', 11, 7, [0, 16], 'Magnetiza os inimigos com a mesma carga: são puxados uns contra os outros e explodem.', chg(0.5, 0.7), [[0.1, 'vField', { at: 'target', r: 6, dur: 0.8, pull: 3.5, dmg: 4, tick: 0.4 }], [0.6, 'vNova', { at: 'target', r: 3, dmg: 26, kb: 9, up: 4, delay: 0.2 }]]],
    ['v74', 'Pulso Eletromagnético', 'ctl', 13, 10, [0, 12], 'Um pulso queima tudo o que é eletrônico: todos os inimigos perto ficam sem poderes por 2s.', chg(0.4, 0.6), [[0.2, 'vHack', { all: true, range: 12, dmg: 12, cd: 2, chiDrain: 10 }], [0.2, 'vNova', { r: 3, dmg: 0, kb: 2 }]]],
    ['v75', 'Levitação Magnética', 'mob', 4, 3, [0, 40], 'Repele o chão com magnetismo e sobe planando.', chg(0.2, 0.35), [[0.05, 'leap', { vy: 12, fwd: 5, float: 1 }]], { noLock: true }],
    // forma final de âmbar e carga que guia o raio
    ['v76', 'Bastão Condutor', 'atk', 8, 2.5, [0, 4], 'Golpe de bastão que deixa carga no corpo do alvo (marca); os raios seguintes vão sozinhos até ele.', smash(0.25, 0.45), [[0.25, 'vSweep', { reach: 3, ang: 0.9, dmg: 18, mark: 8, kbLast: 5 }]]],
    ['v77', 'Fera de Âmbar', 'sup', 50, 26, [0, 40], 'SUPREMA: o corpo vira onda eletromagnética por 7s (muito dano, velocidade, reflexo, golpes atravessam). Quando acaba, o corpo se desfaz: perde 12% da vida.', chg(0.9, 1.1), [[0.3, 'vFinal', { t: 7, val: 0.4, cost: 0.12 }]], { sa: true }],
  ];
  function palmL(t1, t2) { return [[0, S], [0.08, 'aDoublePalm', 'snap'], [t1, 'aDoublePalm'], [t2, S, 'sine']]; }
  for (const [id, n, type, cost, cd, r, d, a, ev, x] of L) G.MOVELIST.volt.push(Object.assign({ id, n, type, cost, cd, r, d, a, ev }, type === 'sup' ? { sup: true } : {}, x || {}));
  G.MOVELIST.volt.sort((a, b) => a.id.localeCompare(b.id));
})();
