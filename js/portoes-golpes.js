// OITO PORTÕES: LISTA DE GOLPES (pg01–pg50 + combo básico pgb1–pgb4) e arquétipos 'pg*'. Dono: agente de pesquisa e desenvolvimento.
// Taijutsu de Might Guy e Rock Lee: chutes da Folha, punhos, Lótus (lança → persegue → crava), pesos, Juventude, Punho Bêbado,
// nunchaku e os supremos (a/ev vêm de G.PORTOES_SUP, da Animação 2; aqui só nome, números e um plano B jogável).
// Poses 'pt*' e efeitos G.PortoesFX vêm da Animação 1; enquanto não existirem, usa poses antigas parecidas (FALLBACK) e efeitos simples.
// Todas as áreas acertam TODOS os inimigos na campanha (foes) e todo dano passa por G.hit (os portões somam lá, em portoes-base.js).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, EL = 'portoes', P = () => G.Portoes;
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []).filter(alive);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const nearest = (c, max) => { let b = null, bd = max || 1e9; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b; };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  const say = (c, t, cls) => FX.text(c.pos.clone().setY(c.pos.y + 2.4), t, cls || 'portoes');
  const fx = (n, ...a) => { const F = G.PortoesFX; if (F && F[n]) { try { F[n](...a); return true; } catch (e) { console.error('PortoesFX.' + n, e); } } return false; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const GREEN = 0xb8ff8a, PALE = 0xe0ffc8;

  // ======================================================================
  // POSES DE RESERVA (a Animação 1 define as de verdade em portoes-anim.js, que carrega antes deste arquivo)
  // ======================================================================
  const FALLBACK = {
    ptStance: 'rbStance', ptGateCross: 'eCrossGuard', ptGateRoar: 'eFlex', ptBreath: 'aMeditate', ptMeditate: 'aMeditate', ptIron: 'eArmor',
    ptBlurRun: 'dashDive', ptVision: 'aPalmR', ptSenpuHigh: 'aSpinKickR', ptSenpuLow: 'eSweepLow', ptShofu: 'rbKickUp', ptGorikiWind: 'rbWind',
    ptGorikiKick: 'aSpinKickR', ptDynEntry: 'aFlyKick', ptDaiSenkoUp: 'tuck', ptDaiSenkoDown: 'aFlyKick', ptHeelUp: 'rbKickUp', ptHeelDrop: 'eSlam',
    ptPunchR: 'ePunchR', ptPunchL: 'ePunchL', ptElephantLoad: 'eCrossGuard', ptElephantPunch: 'ePunchR', ptBackfist: 'eChopR', ptElbow: 'ePunchR',
    ptShadowLeaf: 'aGlide', ptBandageCast: 'aPalmR', ptLotusGrab: 'tuck', ptLotusSpin: 'tuck', ptAirKick: 'aFlyKick', ptKneeDrop: 'eDiveFist',
    ptWeightsDrop: 'eKneel', ptWeightThrow: 'eThrow', ptPushup: 'ePalmGround', ptHandstand: 'aBackflip', ptCounterGuard: 'eCrossGuard',
    ptNiceGuy: 'victory', ptPointRival: 'aPalmR', ptCry: 'eFlex', ptKiai: 'eFlex', ptSunset: 'aArmsOut', ptDrunkSway: 'hitLight', ptDrunkRoll: 'tuck',
    ptDrunkHead: 'rbHeadF', ptNunSpin: 'aArmsUp', ptNunStrike: 'eChopR', ptNunThrow: 'eThrow',
  };
  for (const k in FALLBACK) if (!G.POSE[k]) G.POSE[k] = G.POSE[FALLBACK[k]] || G.POSE.aStance || {};
  G.PORTOES_POSE_FALLBACK = FALLBACK;

  // ======================================================================
  // ACERTO com os extras dos portões
  //  p: dmg, kb, up, stun, heavy, ub, minor, suiken, airK (×dano em alvo no ar/lançado), downK (×dano em alvo caído),
  //     interrupt (×dano em quem está no meio de uma dobra), istun, launch (velocidade de subida: LANÇA), gbreak, slow
  // ======================================================================
  function hitOne(c, f, p, from) {
    let dmg = p.dmg || 10, stun = p.stun != null ? p.stun : 0.4;
    if (p.airK && P().launched(f)) dmg *= p.airK;
    if (p.downK && f.state === 'down') dmg *= p.downK;
    if (p.interrupt && f.state === 'move' && f.move && !f.move.basic) { dmg *= p.interrupt; stun = p.istun || 0.9; FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'INTERROMPIDO!', 'crit'); }
    const launchIt = p.launch && !f.boss;
    const r = G.hit(f, { src: c, dmg, kb: p.kb != null ? p.kb : 4, up: launchIt ? Math.min(7, p.up || 7) : p.up || 0, heavy: p.heavy, stun, el: EL, ub: p.ub, minor: p.minor, suiken: p.suiken,
      dir: dirTo(from || c.pos, f.pos), pos: f.pos.clone().setY(f.pos.y + 1.1) });
    if (landed(r)) {
      if (launchIt && f.state === 'hit') { f.vel.y = p.launch; f.grounded = false; f.pos.y = Math.max(f.pos.y, 0.05); f.stun = Math.max(f.stun, p.lstun || 1.05); P().launch(f, 1.6); }
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.pullTo) { f.vel.x = 0; f.vel.z = 0; const d = dirTo(f.pos, p.pullTo), k = Math.max(0, flatD(f.pos, p.pullTo) - 1.1); f.pos.addScaledVector(d, k); }
    } else if (r === 'block' && p.gbreak && !f.boss) { f.stagger(p.gbreak === true ? 0.8 : p.gbreak); FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'GUARDA QUEBRADA', 'crit'); }
    if (ok(r) && !p.minor) fx('impact', f.pos.clone().setY(f.pos.y + 1.1), { r: 0.5 + Math.min(1.5, dmg / 30), big: dmg >= 30 });
    return r;
  }
  G.pgHit = hitOne;

  // visual simples do golpe quando a Animação 1 ainda não fez o efeito
  function swingFx(c, p) {
    const reach = p.reach || 1.4, y = c.pos.y + (p.y != null ? p.y : 1.1);
    if (p.fx === 'swirl') { if (!fx('leafSwirl', c, { r: p.reach + 0.8, low: p.low, air: !c.grounded })) { FX.arc(c.pos, reach, 0, 6.28, c.pos.y + (p.low ? 0.4 : 1.2), { th: 0.05, life: 0.25, alpha: 0.5, color: PALE }); FX.dust(c.pos, low() ? 3 : 6, { spread: 1.2, size: 0.4 }); } }
    else if (p.fx === 'kick') { if (!fx('kickTrail', c, { foot: p.foot || 'R', up: p.upKick })) FX.arc(c.pos, reach, 0, 2, y, { th: 0.04, life: 0.22, alpha: 0.45, color: PALE, tilt: p.upKick ? 1.3 : 0 }); }
    else if (p.fx !== 'none') FX.arc(c.pos, reach, 0, 1.6, y, { th: 0.03, life: 0.18, alpha: 0.35, color: 0xffffff });
    G.SFX.play('whoosh', 0.35);
  }

  // ======================================================================
  // GOLPE CORPO A CORPO em arco (ou 360° com spin): reach, ang, h, y, fx + hitOne
  // ======================================================================
  A.pgStrike = (c, p) => {
    // investida curta: o golpe corpo a corpo dá um passo até o alvo (taijutsu não deixa ninguém escapar por meio metro)
    const lg = p.lunge != null ? p.lunge : 1.1, tg = lg > 0 && nearest(c, (p.reach || 1.4) + (p.rad || 0.6) + lg + 0.4);
    if (tg) { faceTo(c, tg.pos); const k = Math.max(0, Math.min(lg, flatD(tg.pos, c.pos) - 1.0)); c.pos.addScaledVector(c.fwdV, k); inArena(c.pos); }
    swingFx(c, p);
    const reach = (p.reach || 1.4) + (p.rad || 0.6), ang = p.spin ? Math.PI : p.ang || 0.8, fw = c.fwdV;
    let any = false;
    for (const f of foes(c)) {
      const d = tv.copy(f.pos).sub(c.pos); const dy = d.y; d.y = 0; const dist = d.length();
      if (dist > reach || Math.abs(dy) > (p.h || 2.2)) continue;
      if (dist > 1.0 && Math.acos(G.clamp(d.normalize().dot(fw), -1, 1)) > ang) continue;
      if (landed(hitOne(c, f, p))) any = true;
    }
    if (any && p.flame) P().addFlame(c, p.flame);
    return any;
  };
  // vários golpes seguidos, avançando até o alvo (rajadas e giros); o último pode ser diferente (last = ×dano, kbLast, upLast, launchLast)
  A.pgMulti = (c, p) => {
    const n = p.n || 3, mv = c.move;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.1), () => {
      if (c.state !== 'move' || c.move !== mv) return;
      if (p.step) { const o = nearest(c, 8); if (o) { faceTo(c, o.pos); c.pos.addScaledVector(c.fwdV, Math.max(0, Math.min(p.step, flatD(o.pos, c.pos) - 1.1))); inArena(c.pos); } }
      const last = i === n - 1;
      A.pgStrike(c, Object.assign({}, p, { dmg: (p.dmg || 6) * (last && p.last ? p.last : 1), kb: last ? (p.kbLast != null ? p.kbLast : 6) : p.kb != null ? p.kb : 1,
        up: last ? p.upLast || 0 : p.up || 0, heavy: last ? p.heavyLast : false, launch: last ? p.launchLast : p.launch, stun: last ? p.stunLast || 0.5 : p.stun || 0.35,
        minor: !last && p.minorHits, reach: last && p.reachLast ? p.reachLast : p.reach, fx: i % 2 ? p.fx2 || p.fx : p.fx }));
    }, c);
  };

  // ======================================================================
  // INVESTIDA: to 'target' | 'through' (atravessa) | 'up' | 'back'; acerta ao encostar (n golpes por alvo)
  // ======================================================================
  A.pgDash = (c, p) => {
    const o = nearest(c, 30) || c.opp;
    if (o && p.to !== 'back' && p.to !== 'up') faceTo(c, o.pos);
    let dir = c.fwdV, dist = p.dist || 8;
    const dOpp = o ? flatD(o.pos, c.pos) : 6;
    if (p.to === 'back') dir = c.fwdV.multiplyScalar(-1);
    else if (p.to === 'target') dist = p.home === false ? Math.max(0.5, Math.min(dist, dOpp - 0.9)) : Math.max(0.5, Math.min(dist, dOpp + 2.5)); // perseguindo: vai até encostar (para no acerto)
    else if (p.to === 'through') dist = Math.min(dOpp + (p.over || 2.5), p.max || 16);
    const spd = p.spd || 26;
    c.vel.set(0, p.to === 'up' ? p.vy || 10 : c.vel.y, 0);
    if (p.vy && p.to !== 'up') { c.vel.y = p.vy; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); }
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    if (p.to === 'up') { c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05); }
    const hitSet = new Set(), mv = c.move;
    if (p.to !== 'up') c.dash = { vel: dir.clone().multiplyScalar(spd).setY(p.dive ? -c.pos.y / Math.max(0.05, dist / spd) : 0), t: dist / spd, noGrav: p.noGrav,
      trail: (f) => {
        // a investida persegue o alvo (corrige a direção) até encostar
        if (p.home !== false && p.to === 'target' && o && alive(o) && !hitSet.size && f.dash) { const dd = dirTo(f.pos, o.pos), fd = flatD(o.pos, f.pos); f.dash.vel.x = dd.x * spd; f.dash.vel.z = dd.z * spd; faceTo(f, o.pos); if (fd < 0.9 && !p.dmg) f.dash.t = 0; }
        if (!low() || Math.random() < 0.5) { if (!fx('afterimage', f, { n: 1, life: 0.3 })) FX.dust(f.pos, 1, { spread: 0.5, size: 0.5 }); }
        if (!p.dmg) return;
        for (const e of foes(f)) {
          if (hitSet.has(e) || G.bodyDist(e, f.pos.clone().setY(f.pos.y + 1)) > (p.r || 1.2)) continue;
          hitSet.add(e);
          const n = p.n || 1;
          for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.08), () => { if (alive(e) && (c.move === mv || p.force)) hitOne(c, e, Object.assign({}, p, i < n - 1 ? { kb: 1, up: 0, heavy: false, launch: 0, stun: 0.45, dmg: p.dmg, minor: !!p.minorHits } : { dmg: p.dmg * (p.last || 1) })); }, c);
          if (p.stop) { c.dash.t = Math.min(c.dash.t, 0.05); }
        }
      }, end: () => { if (p.endStrike) A.pgStrike(c, p.endStrike); } };
    if (p.fx === 'dyn') fx('dynEntry', c, {});
    if (p.fx === 'blur') fx('afterimage', c, { n: 6, life: 0.4 });
    G.SFX.play('whoosh', 0.6);
  };

  // ======================================================================
  // SALTO no alvo com pancada na queda (calcanhar, joelho, mergulho): vy, max, slam {r, dmg...}; pgDrop acelera a descida
  // ======================================================================
  A.pgLeap = (c, p) => {
    const o = nearest(c, 30) || c.opp;
    if (o) faceTo(c, o.pos);
    const vy = p.vy || 11, tAir = (2 * vy) / 27, d = o ? Math.max(0, Math.min(p.max || 9, flatD(o.pos, c.pos) - (p.stopAt || 0.6))) : 0;
    c.vel.set(c.fwdV.x * (d / tAir), vy, c.fwdV.z * (d / tAir)); c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05);
    c._pgLeap = { at: c.pos.clone(), max: p.max || 9 }; // a queda (pgDrop) completa a distância, sem passar do máximo do salto
    FX.dust(c.pos, low() ? 4 : 8, { spread: 1 });
    G.SFX.play('jump', 0.6);
    const mv = c.move;
    if (p.slam) c.onLand = (f) => {
      if (f.state === 'dead') return;
      const at = f.pos.clone().setY(0), s = p.slam;
      if (!fx('crater', at, { r: s.r || 2, big: s.big })) { FX.ring(at.clone().setY(0.1), 0.3, (s.r || 2) * 1.2, 0.35, { color: PALE, alpha: 0.6 }); FX.crack(at, s.r || 2, 3); FX.dust(at, 10, { spread: s.r || 2 }); }
      FX.shake(s.big ? 0.6 : 0.3); G.SFX.play(s.big ? 'heavy' : 'rock', 0.7);
      for (const e of foes(f)) if (flatD(e.pos, at) < (s.r || 2) + 0.4 && e.pos.y < 2.5) hitOne(f, e, s, at);
      if (s.end && f.move === mv) f.mt = Math.max(f.mt, s.end);
    };
  };
  A.pgDrop = (c, p) => {
    const o = nearest(c, 30);
    c.vel.y = -(p.v || 24);
    // cai em cima do alvo: velocidade de lado para chegar onde ele está quando tocar o chão
    if (o) { const d = dirTo(c.pos, o.pos), tt = Math.max(0.08, c.pos.y / (p.v || 24)), L = c._pgLeap, left = L ? Math.max(0, L.max - flatD(L.at, c.pos)) : 1.5, h = Math.min(80, Math.max(0, Math.min(left, flatD(o.pos, c.pos) - 0.5)) / tt); c.vel.x = d.x * h; c.vel.z = d.z * h; faceTo(c, o.pos); }
  };

  // ======================================================================
  // PROJÉTEIS: 'air' (soco de ar, atravessa), 'weight' / 'rock' (arremesso em arco), 'nun' (bumerangue: vai e volta)
  // ======================================================================
  const TOR = keep(new T.TorusGeometry(0.5, 0.12, 8, 20)), BOXG = keep(new T.BoxGeometry(0.34, 0.24, 0.34)), ROCKG = keep(new T.DodecahedronGeometry(0.32)), STICK = keep(new T.CylinderGeometry(0.035, 0.035, 0.3, 6));
  const mat = (o) => { const m = new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false }, o)); return m; };
  function makeMesh(kind) {
    const V = G.PortoesV || {};
    try {
      if (kind === 'air' && V.airBullet) return V.airBullet();
      if (kind === 'weight' && V.weight) return V.weight();
      if (kind === 'rock' && V.rock) return V.rock();
      if (kind === 'nun' && V.nunchaku) return V.nunchaku();
    } catch (e) { console.error(e); }
    if (kind === 'air') { const g = new T.Group(); const m = new T.Mesh(TOR, mat({ color: 0xf4fff0, opacity: 0.45, blending: T.AdditiveBlending })); g.add(m); return g; }
    if (kind === 'weight') return new T.Mesh(BOXG, new T.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.6, metalness: 0.4 }));
    if (kind === 'rock') return new T.Mesh(ROCKG, new T.MeshStandardMaterial({ color: 0x8a8270, roughness: 0.9 }));
    const g = new T.Group(); const a = new T.Mesh(STICK, new T.MeshStandardMaterial({ color: 0x6a3a1a })); a.position.x = -0.16; a.rotation.z = Math.PI / 2; const b = a.clone(); b.position.x = 0.16; g.add(a); g.add(b); return g;
  }
  A.pgShot = (c, p) => {
    const kind = p.kind || 'air', o = nearest(c, 40);
    const from = p.hand ? c.handPos(p.hand) : c.front(0.9, 1.2);
    const aim = o ? o.pos.clone().setY(o.pos.y + 1.0) : c.front(12, 1.0);
    const dir = aim.clone().sub(from); if (kind === 'air') dir.y *= 0.3; dir.normalize();
    if (p.ang) dir.applyAxisAngle(new T.Vector3(0, 1, 0), p.ang);
    let mesh = null; if (p.mesh && G.PortoesV && G.PortoesV[p.mesh]) { try { mesh = G.PortoesV[p.mesh](...(p.meshArgs || [])); } catch (er) { console.error(er); } }
    if (!mesh) mesh = makeMesh(kind); mesh.scale.multiplyScalar(p.scale || 1);
    const spd = p.spd || (kind === 'air' ? 38 : kind === 'nun' ? 22 : 20), len = p.len || 12, hit = new Set(), owner = c;
    const e = { mesh, owner: c, pos: from.clone(), vel: dir.clone().multiplyScalar(spd), dist: 0, back: false, t: 0, life: p.life || 3,
      update(dt) {
        this.t += 0; this.life -= dt; if (this.life <= 0 || !alive(owner)) return false;
        if (kind === 'weight' || kind === 'rock') this.vel.y -= 18 * dt;
        if (kind === 'nun' && this.back) { const h = owner.pos.clone().setY(owner.pos.y + 1.2), d = h.sub(this.pos), l = d.length(); if (l < 0.8) return false; this.vel.copy(d.multiplyScalar(spd / l)); }
        this.pos.addScaledVector(this.vel, dt); this.dist += spd * dt;
        mesh.position.copy(this.pos);
        if (G.PortoesV && G.PortoesV.tick) G.PortoesV.tick(mesh, G.W.time); if (p.onFly) p.onFly(mesh, this.dist / len, this.pos);
        if (kind === 'air') { mesh.lookAt(this.pos.clone().add(this.vel)); mesh.scale.setScalar((p.scale || 1) * (1 + this.dist * (p.grow != null ? p.grow : 0.04))); if (!low() && Math.random() < 0.4) FX.wind(this.pos.clone(), 1, { size: 0.4, alpha: 0.3 }); }
        else { mesh.rotation.x += dt * (kind === 'nun' ? 22 : 8); mesh.rotation.y += dt * 5; }
        for (const f of foes(owner)) {
          if (hit.has(f) || G.bodyDist(f, this.pos) > (p.r || 0.8) * (kind === 'air' ? 1 + this.dist * 0.02 : 1)) continue;
          hit.add(f);
          const r = hitOne(owner, f, kind === 'nun' && this.back ? Object.assign({}, p, { dmg: p.dmgBack || p.dmg * 0.7, kb: 3 }) : p, this.pos);
          if (kind === 'weight' || kind === 'rock') { if (landed(r)) fx('crater', f.pos.clone().setY(0), { r: 1 }); return false; }
          if (kind === 'nun' && !this.back) { this.back = true; hit.clear(); hit.add(f); }
        }
        if (kind === 'air' && this.dist > len) return false;
        if (kind === 'nun' && !this.back && this.dist > len) { this.back = true; hit.clear(); }
        if ((kind === 'weight' || kind === 'rock') && this.pos.y <= 0.15) {
          const at = this.pos.clone().setY(0);
          if (!fx('crater', at, { r: 1.2 })) { FX.dust(at, 8, { spread: 1 }); FX.crack(at, 1.2, 2); }
          G.SFX.play('rock', 0.6); FX.shake(0.15);
          for (const f of foes(owner)) if (!hit.has(f) && flatD(f.pos, at) < 1.6 && f.pos.y < 1.5) hitOne(owner, f, Object.assign({}, p, { dmg: p.dmg * 0.6 }), at);
          return false;
        }
        return true;
      } };
    e.cleanup = () => { for (const mm of mesh.userData.mats || []) mm.dispose(); if (p.onEnd) p.onEnd(e.pos.clone()); };
    G.W.add(e);
    if (kind === 'air' && !p.quiet) { fx('airPunch', from.clone(), dir.clone(), { len, r: p.r || 0.8 }); G.SFX.play('gust', 0.6); }
    else G.SFX.play('whoosh', 0.6);
  };

  // ======================================================================
  // ÁREA EM VOLTA (kiai, explosão da Chama, pôr do sol, onda do portão): r, dmg, kb, stun, facing (só quem está olhando), flame
  // ======================================================================
  A.pgNova = (c, p) => {
    const at = c.pos.clone().setY(0), r = p.r || 3;
    if (p.fx) { if (!fx(p.fx, c, Object.assign({ r }, p.fxo || {}))) FX.ring(at.clone().setY(0.2), 0.3, r * 1.1, 0.35, { color: p.col || GREEN, alpha: 0.6 }); }
    else FX.ring(at.clone().setY(0.2), 0.3, r * 1.1, 0.35, { color: p.col || GREEN, alpha: 0.6 });
    let any = false;
    for (const f of foes(c)) {
      if (flatD(f.pos, at) > r + 0.4 || f.pos.y > 3) continue;
      if (p.facing && G.fwd(f.yaw).dot(dirTo(f.pos, c.pos)) < 0.2) continue;
      if (landed(hitOne(c, f, p, at))) any = true;
    }
    if (any && p.flame) P().addFlame(c, p.flame);
    if (p.shake) FX.shake(p.shake);
    return any;
  };

  // ======================================================================
  // PORTÕES: abrir à força, fechar, descanso
  // ======================================================================
  A.pgGate = (c, p) => {
    const Pt = P();
    if (p.mode === 'open') {
      const before = Pt.gate(c), n = Pt.force(c);
      if (n > before) { const d = Pt.selfCost(c, 12); if (d >= 1) FX.text(c.pos.clone().setY(c.pos.y + 1.8), '-' + Math.round(d), 'miss'); }
      else say(c, before >= 7 ? 'NO LIMITE' : 'ESGOTADO', 'miss');
      if (!fx('gateBurst', c, { n, r: 2.5 })) { FX.ring(c.pos.clone().setY(0.15), 0.3, 3, 0.35, { color: GREEN, alpha: 0.7 }); FX.glow(c.pos.clone().setY(1), low() ? 8 : 16, { color: GREEN, speed: 4 }); }
      for (const f of foes(c)) if (flatD(f.pos, c.pos) < 2.9) hitOne(c, f, { dmg: 8, kb: 9, up: 2, stun: 0.4, ub: true });
    } else if (p.mode === 'close') {
      const n = Pt.closeAll(c);
      fx('breath', c, {});
      if (n > 0) { const h = 15 * n; c.hp = Math.min(c.maxHp, c.hp + h); c.chi = Math.min(c.maxChi, c.chi + 5 * n); FX.text(c.pos.clone().setY(c.pos.y + 2), '+' + h, 'heal'); }
      say(c, 'PORTÕES FECHADOS', 'heal'); G.SFX.play('chi', 0.7);
      FX.smoke(c.pos.clone().setY(1.2), low() ? 4 : 10, { size: 0.5, up: 1.6, color: 0xe8e8e8, alpha: 0.4 });
    } else if (p.mode === 'rest') {
      c.chi = Math.min(c.maxChi, c.chi + (p.chi || 40)); c.hp = Math.min(c.maxHp, c.hp + (p.hp || 35));
      FX.text(c.pos.clone().setY(c.pos.y + 2), '+' + (p.hp || 35), 'heal'); FX.text(c.pos.clone().setY(c.pos.y + 2.4), '+chi', 'heal');
      if (!fx('gateBurst', c, { n: P().gate(c), r: 1.2, soft: true })) FX.glow(c.pos.clone().setY(1), 12, { color: 0x9affd0, speed: 2, grav: -3 });
      G.SFX.play('chi', 0.7);
    }
  };

  // ======================================================================
  // ESTADOS (buffs): armadura do Shōmon, olhos do Keimon, Nice Guy, rival, promessa, Punho Bêbado, contragolpe, velocidade
  // ======================================================================
  A.pgBuff = (c, p) => {
    const k = p.kind;
    if (k === 'iron') { const d = P().selfCost(c, 25); if (d >= 1) FX.text(c.pos.clone().setY(c.pos.y + 1.8), '-' + Math.round(d), 'miss'); c.addBuff('armor', p.t || 4, { val: 0.25 }); if (!fx('ironBody', c, { t: p.t || 4 })) FX.glow(c.pos.clone().setY(1), 14, { color: 0xff6040, speed: 3 }); say(c, 'CORPO QUE NÃO CAI', 'crit'); }
    else if (k === 'vision') {
      const o = nearest(c, 14);
      if (o) { o.slowT = Math.max(o.slowT, p.slow || 2.2); FX.text(o.pos.clone().setY(o.pos.y + 2.4), 'lento', 'miss'); }
      c.addBuff('speed', p.t || 3, { mult: 1.3 });
      if (!fx('vision', c, { t: p.t || 3 })) FX.flash(c.pos.clone().setY(1.6), 0xc8ffe0, 1.2, 0.2);
    } else if (k === 'speed') { c.addBuff('speed', p.t || 4, { mult: p.mult || 1.3 }); fx('afterimage', c, { n: 4, life: 0.4 }); say(c, 'LEVE COMO O VENTO'); }
    else if (k === 'niceguy') {
      c.hp = Math.min(c.maxHp, c.hp + 30); FX.text(c.pos.clone().setY(c.pos.y + 2), '+30', 'heal');
      c.addBuff('power', 3, { val: 0.1 }); c.addBuff('pgNoDrain', 3, {});
      if (!fx('niceGuy', c)) { FX.glow(c.handPos('R'), 8, { color: 0xffffff, speed: 2, size: 0.2 }); FX.flash(c.pos.clone().setY(1.7), 0xffffff, 1.2, 0.15); }
      say(c, 'NICE GUY!', 'crit'); G.SFX.play('chi', 0.6);
      P().addFlame(c, 35);
    } else if (k === 'rival') {
      const o = nearest(c, 22);
      if (!o) return;
      c.addBuff('pgRival', p.t || 10, { tgt: o, dealt: 0, taken: 0, end: (f, b) => {
        if (!b || f.state === 'dead') return;
        if (b.dealt > b.taken) { P().addT(f, 8); f.chi = Math.min(f.maxChi, f.chi + 30); P().addFlame(f, 40); say(f, 'VENCI O DESAFIO!', 'crit'); }
        else { f.chi = Math.max(0, f.chi - 30); say(f, 'PERDI... 500 VOLTAS NA ARENA!', 'miss'); }
      } });
      fx('rival', c, o, { t: p.t || 10 });
      say(c, 'MEU ETERNO RIVAL!', 'crit');
    } else if (k === 'promise') { c.addBuff('pgPromise', p.t || 6, {}); fx('flame', c, { t: p.t || 6, small: true }); say(c, 'EU PROMETO!', 'crit'); }
    else if (k === 'drunk') { c.addBuff('pgDrunk', p.t || 6, {}); if (!fx('drunk', c, { t: p.t || 6 })) FX.glow(c.pos.clone().setY(1.7), 6, { color: 0xff9a8a, speed: 1 }); say(c, 'SUIKEN!', 'portoes'); }
    else if (k === 'counter') { c.addBuff('pgCounter', p.t || 0.55, {}); }
    else if (k === 'flame') { P().addFlame(c, p.n || 30); fx('flame', c, { t: 0.9, small: true }); }
    else if (k === 'train') { P().addT(c, p.n || 6); P().addFlame(c, p.flame || 30); say(c, '+' + (p.n || 6) + 's DE EMBALO'); }
  };

  // ======================================================================
  // PESOS: soltar os dois (cratera; sem pesos vira um impulso de velocidade) e arremessar um
  // ======================================================================
  A.pgWeights = (c, p) => {
    if ((c._pgW || 0) <= 0) { A.pgBuff(c, { kind: 'speed', t: 4, mult: 1.3 }); return; }
    c._pgW = 0;
    say(c, 'PESOS FORA!', 'crit');
    const at = c.pos.clone().setY(0);
    if (!fx('weightDrop', c, {})) for (let i = 0; i < 2; i++) { const w = makeMesh('weight'); w.position.copy(c.rig.jointPos(i ? 'footL' : 'footR')).setY(0.12); FX.temp ? FX.temp(w, 1.5, () => {}) : null; }
    if (!fx('crater', at, { r: 2.2, big: true })) { FX.crack(at, 2.2, 4); FX.dust(at, 14, { spread: 2 }); }
    FX.shake(0.5); G.SFX.play('heavy', 0.8);
    for (const f of foes(c)) if (flatD(f.pos, at) < 2.6 && f.pos.y < 1.5) hitOne(c, f, { dmg: 20, kb: 6, up: 3, stun: 0.5, ub: true }, at);
  };
  A.pgThrowWeight = (c, p) => {
    if ((c._pgW || 0) > 0) { c._pgW--; A.pgShot(c, Object.assign({ kind: 'weight', dmg: 30, kb: 8, up: 3, heavy: true, slow: 2, spd: 22, r: 0.8, hand: 'R' }, p)); say(c, c._pgW ? 'UM PESO A MENOS!' : 'PESOS FORA!'); }
    else A.pgShot(c, Object.assign({ kind: 'rock', dmg: 18, kb: 6, up: 2, stun: 0.5, spd: 22, r: 0.7, hand: 'R' }, p));
  };

  // ======================================================================
  // CHAMA DA JUVENTUDE: gasta tudo numa explosão em volta
  // ======================================================================
  A.pgFlameBurst = (c, p) => {
    const n = P().spendFlame(c);
    fx('flame', c, { t: 0.6 });
    A.pgNova(c, Object.assign({}, p, { dmg: (p.dmg || 15) + (p.per || 0.45) * n, kb: 9 + n * 0.04, up: 3, stun: 0.5, fx: 'gateBurst', fxo: { n: P().gate(c), r: p.r || 3.5 }, shake: 0.2 + n / 250 }));
    if (n >= 50) say(c, 'JUVENTUDE ' + Math.round(n) + '%!', 'crit');
  };

  // ======================================================================
  // KAGE BUYŌ: com o alvo lançado, salta e gruda nas costas dele no ar (prolonga o "lançado"); sem isso, salta com um chute que lança
  // ======================================================================
  A.pgShadow = (c, p) => {
    const o = nearest(c, p.reach || 9);
    if (o && P().launched(o) && !o.boss) {
      const d = dirTo(c.pos, o.pos);
      c.pos.set(o.pos.x - d.x * 0.75, Math.max(0.3, o.pos.y - 0.4), o.pos.z - d.z * 0.75); inArena(c.pos);
      c.vel.copy(o.vel); c.grounded = false; c.inv = Math.max(c.inv, 0.4); faceTo(c, o.pos);
      if (o.state === 'down') { o.state = 'hit'; o.landed = true; }
      o.stun = Math.max(o.stun || 0, 1.1); o.vel.y = Math.max(o.vel.y, 6); P().launch(o, 1.6);
      G.hit(o, { src: c, dmg: 5, kb: 0, up: 0, stun: 1.1, el: EL, ub: true, minor: true });
      o.vel.y = Math.max(o.vel.y, 6);
      if (!fx('afterimage', c, { n: 4, life: 0.4 })) FX.glow(c.pos.clone().setY(c.pos.y + 1), 8, { color: PALE, speed: 2 });
      say(c, 'KAGE BUYŌ!', 'crit');
      c.addBuff('float', 0.8, {});
    } else {
      c.vel.y = 9; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.05);
      if (o) { faceTo(c, o.pos); const k = Math.min(6, Math.max(0, flatD(o.pos, c.pos) - 1)); c.vel.x = c.fwdV.x * k * 2.2; c.vel.z = c.fwdV.z * k * 2.2; }
      G.W.later(0.18, () => { if (c.state === 'move') A.pgStrike(c, { dmg: 10, kb: 1, launch: 9, reach: 1.4, fx: 'kick', upKick: true }); }, c);
    }
  };

  // ======================================================================
  // OMOTE RENGE (Lótus Primária): alvo lançado → faixas, sobe junto, gira e crava de cabeça no chão. Sem alvo lançado: chute que lança.
  // ======================================================================
  let CLIP_WEAK = null;
  A.pgLotus = (c, p) => {
    const o = nearest(c, p.reach || 5);
    if (!o || !P().launched(o) || o.boss) {
      // versão fraca: só lança (e deixa o combo pronto para a próxima)
      c.endMove(true); c.state = 'free';
      if (!CLIP_WEAK) CLIP_WEAK = G.makeClip([[0, 'ptStance'], [0.06, 'ptShofu', 'snap'], [0.3, 'ptShofu'], [0.5, 'ptStance', 'sine']], { noLock: true });
      c.anim.play(CLIP_WEAK, { fade: 0.04, speed: c.tempo });
      A.pgStrike(c, { dmg: p.weak || 14, kb: 1, launch: 10, reach: 1.5, fx: 'kick', upKick: true });
      if (c.isP) FX.text(c.pos.clone().setY(c.pos.y + 2.6), 'lance o alvo antes!', 'miss');
      return;
    }
    const mv = c.move, d = dirTo(c.pos, o.pos);
    faceTo(c, o.pos);
    fx('bandage', c, o, { t: 0.6 });
    G.hit(o, { src: c, dmg: 6, kb: 0, up: 0, stun: 1.8, el: EL, ub: true, minor: true });
    if (o.state === 'down') { o.state = 'hit'; o.landed = true; }
    o.stun = Math.max(o.stun || 0, 1.8);
    o.pos.y = Math.max(o.pos.y, 0.4); o.vel.set(0, 15, 0); o.grounded = false;
    c.pos.set(o.pos.x - d.x * 0.6, o.pos.y - 0.2, o.pos.z - d.z * 0.6); inArena(c.pos);
    c.vel.set(0, 15, 0); c.grounded = false; c.inv = Math.max(c.inv, 1.1);
    say(c, 'OMOTE RENGE!', 'crit'); G.SFX.play('whoosh', 0.8);
    G.W.later(0.4, () => {
      if (c.move !== mv || !alive(o)) return;
      fx('lotusSpin', c, o, { t: 0.6 });
      o.vel.set(0, -32, 0); c.vel.set(0, -32, 0);
      c.pos.x = o.pos.x - d.x * 0.3; c.pos.z = o.pos.z - d.z * 0.3; c.pos.y = o.pos.y + 0.6;
      let n = 0;
      const poll = () => {
        if (!alive(o)) return;
        if (o.pos.y > 0.1 && n++ < 24) { G.W.later(0.03, poll, c); return; }
        const at = o.pos.clone().setY(0);
        if (!fx('crater', at, { r: 2.2, big: true })) { FX.crack(at, 2.2, 4); FX.dust(at, 16, { spread: 2 }); FX.ring(at.clone().setY(0.1), 0.3, 3, 0.4, { color: PALE }); }
        FX.shake(0.8); G.SFX.play('heavy', 1);
        hitOne(c, o, { dmg: p.dmg || 48, kb: 4, up: 6, heavy: true, ub: true, stun: 1 }, at);
        for (const f of foes(c)) if (f !== o && flatD(f.pos, at) < 2.4 && f.pos.y < 1.5) hitOne(c, f, { dmg: 12, kb: 7, up: 3, stun: 0.5 }, at);
      };
      G.W.later(0.05, poll, c);
    }, c);
  };

  // ======================================================================
  // EFEITO solto (chama um G.PortoesFX pelo nome, com guarda)
  // ======================================================================
  A.pgFx = (c, p) => { if (p.n === 'nunchaku' || p.n === 'leafSwirl' || p.n === 'afterimage' || p.n === 'flame' || p.n === 'drunk' || p.n === 'ironBody' || p.n === 'vision' || p.n === 'breath' || p.n === 'niceGuy' || p.n === 'kiai' || p.n === 'sunset' || p.n === 'kickTrail' || p.n === 'gateBurst' || p.n === 'dynEntry' || p.n === 'weightDrop' || p.n === 'exhaust') fx(p.n, c, p.o || {}); else if (p.n === 'crater' || p.n === 'impact') fx(p.n, c.front(p.d || 1, 0), p.o || {}); };

  // ======================================================================
  // GOLPES
  // ======================================================================
  const S = 'ptStance';
  const quick = (pose, t1, t2) => [[0, S], [0.05, pose, 'snap'], [t1, pose], [t2, S, 'sine']];
  const wind = (p1, p2, tw, t1, t2) => [[0, S], [tw * 0.7, p1, 'io'], [tw, p1], [tw + 0.06, p2, 'snap'], [t1, p2], [t2, S, 'sine']];
  const KICK = { noLock: true };
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.portoes = [
    { id: 'pgb1', n: 'Jab da Folha', a: [[0, S], [0.05, 'ptPunchL', 'snap'], [0.22, S, 'sine']], ev: [[0.05, 'pgStrike', { dmg: 11, kb: 1.5, reach: 1.2, stun: 0.35 }]] },
    { id: 'pgb2', n: 'Direto', a: [[0, 'ptPunchL'], [0.06, 'ptPunchR', 'snap'], [0.25, S, 'sine']], ev: [[0.06, 'pgStrike', { dmg: 12, kb: 2, reach: 1.3, stun: 0.38 }]] },
    { id: 'pgb3', n: 'Chute Baixo Giratório', a: [[0, 'ptPunchR'], [0.08, 'ptSenpuLow', 'snap'], [0.3, 'ptSenpuLow'], [0.4, S, 'sine']], ev: [[0.1, 'pgStrike', { dmg: 14, kb: 2, reach: 1.5, low: true, y: 0.4, stun: 0.45, fx: 'swirl' }]], noLock: true, spin: [[0.04, 0.3, 1]] },
    { id: 'pgb4', n: 'Chute Alto da Folha', a: [[0, 'ptSenpuLow'], [0.1, 'ptSenpuHigh', 'snap'], [0.34, 'ptSenpuHigh'], [0.5, S, 'sine']], ev: [[0.13, 'pgStrike', { dmg: 18, kb: 8, up: 2, reach: 1.6, stun: 0.5, fx: 'kick' }]], noLock: true, spin: [[0.05, 0.3, 1]] },
  ];

  // [id, sub, nome, tipo, custo, recarga, alcance, portão, descrição, animação, eventos, extra]
  const L = [
    // ---------- PORTÕES ----------
    ['pg01', 'portoes', 'Kaimon! · Abrir o Próximo Portão', 'def', 10, 5, [0, 40], 0, 'Força o próximo portão na hora (até o 7º): custa 12 de vida e a onda de chi empurra quem estiver a 2,5m. Os portões também abrem sozinhos com o tempo de luta.',
      [[0, S], [0.18, 'ptGateCross', 'io'], [0.42, 'ptGateCross'], [0.5, 'ptGateRoar', 'snap'], [0.8, 'ptGateRoar'], [1.0, S, 'sine']], [[0.5, 'pgGate', { mode: 'open' }]], { sa: true }],
    ['pg02', 'portoes', 'Respiro Profundo · Fechar os Portões', 'def', 4, 12, [0, 40], 0, 'Fecha todos os portões: recupera 15 de vida e 5 de chi por portão fechado, mas o embalo volta a zero (eles terão de abrir de novo).',
      [[0, S], [0.2, 'ptBreath', 'io'], [0.7, 'ptBreath'], [0.9, S, 'sine']], [[0.45, 'pgGate', { mode: 'close' }]]],
    ['pg03', 'portoes', 'Kyūmon · Fôlego do Descanso', 'def', 0, 14, [0, 40], 2, 'Com o Portão do Descanso aberto, força o corpo a se recuperar: +40 de chi e +35 de vida na hora.',
      [[0, S], [0.15, 'ptMeditate', 'io'], [0.55, 'ptMeditate'], [0.75, S, 'sine']], [[0.35, 'pgGate', { mode: 'rest', chi: 40, hp: 35 }]]],
    ['pg04', 'portoes', 'Shōmon · Corpo Que Não Cai', 'def', 12, 14, [0, 40], 4, 'Com o Portão da Dor aberto: 4s de super-armadura (25% menos dano e nada interrompe, só golpe pesado). Custa 25 de vida.',
      [[0, S], [0.12, 'ptIron', 'io'], [0.5, 'ptIron'], [0.65, S, 'sine']], [[0.15, 'pgBuff', { kind: 'iron', t: 4 }]]],
    ['pg05', 'portoes', 'Tomon · Rompante do Limite', 'mob', 10, 6, [2, 12], 5, 'Com o Portão do Limite aberto, atravessa o alvo como um borrão (invencível na corrida) e bate 3 vezes de passagem.',
      [[0, S], [0.06, 'ptBlurRun', 'snap'], [0.4, 'ptBlurRun'], [0.46, 'ptPunchR', 'snap'], [0.65, S, 'sine']], [[0.06, 'pgDash', { to: 'through', spd: 40, over: 2.5, dmg: 10, n: 3, gap: 0.07, kb: 6, stun: 0.5, inv: 0.45, fx: 'blur', force: true }]], KICK],
    ['pg06', 'portoes', 'Keimon · Olhos da Visão', 'ctl', 14, 12, [0, 12], 6, 'Com o Portão da Visão aberto, você vê tudo em câmera lenta: o alvo fica lento por 2,2s e você ganha 30% de velocidade por 3s.',
      [[0, S], [0.12, 'ptVision', 'io'], [0.45, 'ptVision'], [0.6, S, 'sine']], [[0.2, 'pgBuff', { kind: 'vision', slow: 2.2, t: 3 }]]],
    // ---------- CHUTES DA FOLHA ----------
    ['pg07', 'chutes', 'Konoha Senpū · Redemoinho da Folha', 'atk', 6, 2.5, [0, 3.5], 0, 'Chute giratório alto e, emendado, um baixo: pega em volta toda (360°), bom contra quem tenta flanquear.',
      [[0, S], [0.06, 'ptSenpuHigh', 'snap'], [0.22, 'ptSenpuHigh'], [0.3, 'ptSenpuLow', 'snap'], [0.46, 'ptSenpuLow'], [0.6, S, 'sine']], [[0.1, 'pgStrike', { dmg: 10, kb: 1.5, reach: 1.6, spin: true, fx: 'swirl', stun: 0.45 }], [0.34, 'pgStrike', { dmg: 12, kb: 5, up: 2, reach: 1.7, spin: true, low: true, y: 0.4, fx: 'swirl' }]], { noLock: true, spin: [[0.04, 0.5, 2]] }],
    ['pg08', 'chutes', 'Konoha Daisenpū · Grande Redemoinho', 'atk', 11, 5, [0, 4], 0, 'Quatro giros subindo com as pernas abertas: as batidas puxam o alvo para cima e o último giro o arremessa.',
      [[0, S], [0.06, 'ptSenpuLow', 'snap'], [0.18, 'ptSenpuHigh', 'snap'], [0.3, 'ptSenpuLow', 'snap'], [0.42, 'ptSenpuHigh', 'snap'], [0.6, 'ptSenpuHigh'], [0.78, S, 'sine']], [[0.08, 'pgMulti', { n: 4, gap: 0.12, dmg: 9, last: 2, kbLast: 11, upLast: 5, reach: 1.7, spin: true, fx: 'swirl', step: 0.5 }]], { noLock: true, spin: [[0.04, 0.6, 4]], lift: [[0, 0], [0.2, 0.3], [0.5, 0.6], [0.75, 0]] }],
    ['pg09', 'chutes', 'Konoha Reppū · Rasteira da Folha', 'atk', 5, 2.5, [0, 3], 0, 'Rasteira rente ao chão por baixo da guarda (não dá para bloquear): derruba o alvo de leve.',
      [[0, S], [0.06, 'ptSenpuLow', 'snap'], [0.32, 'ptSenpuLow'], [0.45, S, 'sine']], [[0.1, 'pgStrike', { dmg: 14, kb: 3, up: 3, stun: 0.8, ub: true, reach: 1.7, low: true, y: 0.3, ang: 1.2, fx: 'swirl' }]], { noLock: true, spin: [[0.04, 0.32, 1]] }],
    ['pg10', 'chutes', 'Konoha Shōfū · Ascensão da Folha', 'atk', 7, 3.5, [0, 3], 0, 'Chute vertical que LANÇA o alvo para o alto. Abre o caminho para Kage Buyō e a Lótus.',
      [[0, S], [0.08, 'ptSenpuLow', 'io'], [0.14, 'ptShofu', 'snap'], [0.4, 'ptShofu'], [0.55, S, 'sine']], [[0.15, 'pgStrike', { dmg: 15, kb: 1, launch: 11, lstun: 1.1, reach: 1.5, fx: 'kick', upKick: true }]], KICK],
    ['pg11', 'chutes', 'Konoha Gōriki Senpū · Redemoinho da Força', 'atk', 10, 4, [0, 3.5], 1, 'Com o primeiro portão aberto: um giro só, com toda a força do corpo. Arremessa o alvo longe.',
      [[0, S], [0.1, 'ptGorikiWind', 'io'], [0.2, 'ptGorikiWind'], [0.26, 'ptGorikiKick', 'snap'], [0.5, 'ptGorikiKick'], [0.65, S, 'sine']], [[0.27, 'pgStrike', { dmg: 24, kb: 14, up: 3, reach: 1.8, ang: 1.3, fx: 'swirl', stun: 0.6 }]], { noLock: true, spin: [[0.2, 0.45, 1]] }],
    ['pg12', 'chutes', 'Konoha Kongōriki Senpū · Redemoinho Diamante', 'atk', 14, 7, [0, 4], 3, 'Com o Portão da Vida aberto: redemoinho com força de diamante. Golpe pesado que quebra a guarda de quem bloqueia.',
      [[0, S], [0.15, 'ptGorikiWind', 'io'], [0.3, 'ptGorikiWind'], [0.36, 'ptGorikiKick', 'snap'], [0.65, 'ptGorikiKick'], [0.8, S, 'sine']], [[0.37, 'pgStrike', { dmg: 32, kb: 12, up: 4, heavy: true, gbreak: true, reach: 2, spin: true, fx: 'swirl' }]], { noLock: true, spin: [[0.3, 0.6, 2]] }],
    ['pg13', 'chutes', 'Dynamic Entry · Entrada Dinâmica', 'atk', 8, 5, [4, 16], 0, 'Voadora de longe direto no alvo. Pegando alguém no meio de uma dobra: +60% de dano e atordoa por 0,9s.',
      [[0, S], [0.08, 'ptDaiSenkoUp', 'io'], [0.12, 'ptDynEntry', 'snap'], [0.55, 'ptDynEntry'], [0.7, S, 'sine']], [[0.12, 'pgDash', { to: 'target', spd: 32, dist: 16, vy: 2, dmg: 18, kb: 10, up: 3, interrupt: 1.6, istun: 0.9, stop: true, fx: 'dyn' }]], KICK],
    ['pg14', 'chutes', 'Konoha Dai Senkō · Grande Lampejo da Folha', 'atk', 10, 5, [0, 10], 0, 'Salta alto e mergulha com o calcanhar em cima do alvo: área de 2m em volta da queda.',
      [[0, S], [0.08, 'ptSenpuLow', 'io'], [0.16, 'ptDaiSenkoUp', 'out'], [0.45, 'ptDaiSenkoUp'], [0.5, 'ptDaiSenkoDown', 'snap'], [0.8, 'ptHeelDrop'], [0.95, S, 'sine']], [[0.14, 'pgLeap', { vy: 12, max: 9, slam: { r: 2, dmg: 26, kb: 6, up: 5, stun: 0.6 } }], [0.48, 'pgDrop', { v: 26 }]], { noLock: true, flip: [[0.18, 0.46, 1]] }],
    ['pg15', 'chutes', 'Tsūtenkyaku · Pé do Céu Doloroso', 'atk', 16, 8, [0, 8], 6, 'Com o Portão da Visão aberto: calcanhar em queda de meteoro. Área de 3m, pesado e quebra a guarda.',
      [[0, S], [0.1, 'ptSenpuLow', 'io'], [0.2, 'ptHeelUp', 'out'], [0.55, 'ptHeelUp'], [0.6, 'ptHeelDrop', 'snap'], [0.95, 'ptHeelDrop'], [1.1, S, 'sine']], [[0.18, 'pgLeap', { vy: 13, max: 8, slam: { r: 3, dmg: 44, kb: 8, up: 6, heavy: true, gbreak: true, big: true } }], [0.55, 'pgDrop', { v: 32 }]], { noLock: true, sa: true }],
    // ---------- PUNHOS ----------
    ['pg16', 'socos', 'Soco Honesto da Folha', 'atk', 4, 1.8, [0, 3], 0, 'Soco reto rapidíssimo, sem truque nenhum. Dá para soltar andando.',
      quick('ptPunchR', 0.14, 0.26), [[0.05, 'pgStrike', { dmg: 16, kb: 4, reach: 1.5, stun: 0.45 }]]],
    ['pg17', 'socos', 'Konoha Rendan · Rajada da Folha', 'atk', 10, 4.5, [0, 3], 0, 'Oito socos em sequência avançando sobre o alvo; o último empurra.',
      [[0, S], [0.06, 'ptPunchR', 'snap'], [0.14, 'ptPunchL', 'snap'], [0.22, 'ptPunchR', 'snap'], [0.3, 'ptPunchL', 'snap'], [0.38, 'ptPunchR', 'snap'], [0.46, 'ptPunchL', 'snap'], [0.54, 'ptPunchR', 'snap'], [0.66, 'ptPunchR', 'snap'], [0.85, S, 'sine']], [[0.06, 'pgMulti', { n: 8, gap: 0.08, dmg: 5, last: 2.4, kbLast: 9, upLast: 2, reach: 1.4, step: 0.25, minorHits: true, fx: 'none' }]]],
    ['pg18', 'socos', 'Uraken · Revés Giratório', 'atk', 6, 3, [0, 3], 0, 'Gira o corpo e acerta com as costas do punho em volta toda: pega quem tenta flanquear e atordoa 0,6s.',
      [[0, S], [0.08, 'ptGorikiWind', 'io'], [0.16, 'ptBackfist', 'snap'], [0.36, 'ptBackfist'], [0.5, S, 'sine']], [[0.17, 'pgStrike', { dmg: 17, kb: 4, stun: 0.6, reach: 1.6, spin: true, fx: 'kick', foot: 'handR' }]], { noLock: true, spin: [[0.06, 0.3, 1]] }],
    ['pg19', 'socos', 'Sekizō · Elefante da Tarde', 'atk', 18, 9, [0, 16], 7, 'Com o sétimo portão aberto: cinco socos tão rápidos que viram colunas de ar comprimido em linha. O quinto é pesado.',
      [[0, S], [0.15, 'ptElephantLoad', 'io'], [0.35, 'ptElephantLoad'], [0.4, 'ptElephantPunch', 'snap'], [0.48, 'ptElephantLoad', 'snap'], [0.54, 'ptElephantPunch', 'snap'], [0.62, 'ptElephantLoad', 'snap'], [0.68, 'ptElephantPunch', 'snap'], [0.76, 'ptElephantLoad', 'snap'], [0.84, 'ptElephantPunch', 'snap'], [1.1, 'ptElephantPunch'], [1.25, S, 'sine']],
      [[0.4, 'pgShot', { kind: 'air', dmg: 13, kb: 5, stun: 0.5, len: 16, r: 1.1, spd: 46 }], [0.54, 'pgShot', { kind: 'air', dmg: 13, kb: 5, stun: 0.5, len: 16, r: 1.1, spd: 46, ang: 0.08 }], [0.68, 'pgShot', { kind: 'air', dmg: 13, kb: 5, stun: 0.5, len: 16, r: 1.1, spd: 46, ang: -0.08 }], [0.84, 'pgShot', { kind: 'air', dmg: 13, kb: 5, stun: 0.5, len: 16, r: 1.1, spd: 46 }], [0.98, 'pgShot', { kind: 'air', dmg: 22, kb: 14, up: 4, heavy: true, len: 16, r: 1.4, spd: 46, scale: 1.6 }]], { sa: true }],
    ['pg20', 'socos', 'Shōken · Soco de Vento Comprimido', 'atk', 9, 4, [0, 9], 4, 'Com o Portão da Dor aberto: o soco sai tão rápido que solta uma bolha de ar comprimido até 8m.',
      [[0, S], [0.1, 'ptGorikiWind', 'io'], [0.16, 'ptPunchR', 'snap'], [0.38, 'ptPunchR'], [0.5, S, 'sine']], [[0.17, 'pgShot', { kind: 'air', dmg: 22, kb: 9, up: 2, stun: 0.55, len: 9, r: 0.9, spd: 40 }]]],
    ['pg21', 'socos', 'Hijiuchi · Cotovelada Quebra-Guarda', 'atk', 7, 3.5, [0, 2.5], 0, 'Cotovelada curta com o peso do corpo: quem estiver bloqueando perde a guarda e fica atordoado 0,8s.',
      quick('ptElbow', 0.22, 0.36), [[0.07, 'pgStrike', { dmg: 18, kb: 5, stun: 0.5, reach: 1.1, gbreak: 0.8 }]]],
    // ---------- LÓTUS E AÉREOS ----------
    ['pg22', 'lotus', 'Kage Buyō · Sombra da Folha Dançante', 'mob', 6, 3.5, [0, 8], 0, 'Com o alvo lançado, salta e gruda nas costas dele no ar, como uma sombra, e mantém ele no alto para a Lótus. Sem alvo lançado: salto com chute que lança.',
      [[0, S], [0.06, 'ptSenpuLow', 'io'], [0.12, 'ptShadowLeaf', 'snap'], [0.5, 'ptShadowLeaf'], [0.65, S, 'sine']], [[0.1, 'pgShadow', { reach: 9 }]], { noLock: true, hang: 0.5, aiLaunch: true }],
    ['pg23', 'lotus', 'Omote Renge · Lótus Primária', 'atk', 16, 7, [0, 4], 1, 'Com o alvo lançado: enrola ele nas faixas, sobe junto, gira e crava de cabeça no chão (48, pesado). Sem alvo lançado sai só um chute que lança.',
      [[0, S], [0.06, 'ptBandageCast', 'snap'], [0.2, 'ptLotusGrab', 'io'], [0.42, 'ptLotusGrab'], [0.46, 'ptLotusSpin', 'snap'], [0.9, 'ptLotusSpin'], [1.0, 'ptHeelDrop', 'out'], [1.25, S, 'sine']], [[0.06, 'pgLotus', { reach: 5, dmg: 48, weak: 14 }]], { noLock: true, flip: [[0.44, 0.92, 2]], aiLaunch: true }],
    ['pg24', 'lotus', 'Jōkū Gōriki Senpū · Redemoinho Aéreo', 'atk', 9, 4, [0, 5], 0, 'Salta girando e dá 3 chutes no ar: +40% em alvo no ar ou lançado.',
      [[0, S], [0.06, 'ptSenpuLow', 'io'], [0.12, 'ptAirKick', 'snap'], [0.24, 'ptSenpuHigh', 'snap'], [0.36, 'ptAirKick', 'snap'], [0.55, 'ptSenpuHigh'], [0.7, S, 'sine']], [[0.08, 'pgDash', { to: 'up', vy: 9 }], [0.14, 'pgMulti', { n: 3, gap: 0.12, dmg: 10, airK: 1.4, kbLast: 8, upLast: 3, reach: 1.7, spin: true, h: 3, fx: 'swirl', step: 0.6 }]], { noLock: true, spin: [[0.1, 0.5, 2]], hang: 0.5, aiLaunch: true }],
    ['pg25', 'lotus', 'Konoha Tsumuji · Pião Antiaéreo', 'atk', 8, 3.5, [0, 3.5], 0, 'Sobe girando como um pião: +50% em quem está no ar e lança o alvo para cima.',
      [[0, S], [0.06, 'ptSenpuHigh', 'snap'], [0.4, 'ptSenpuHigh'], [0.55, S, 'sine']], [[0.05, 'pgDash', { to: 'up', vy: 7 }], [0.1, 'pgMulti', { n: 2, gap: 0.14, dmg: 9, airK: 1.5, launchLast: 10, kbLast: 1, reach: 1.6, spin: true, h: 3, fx: 'swirl' }]], { noLock: true, spin: [[0.05, 0.4, 2]] }],
    ['pg26', 'lotus', 'Laço das Faixas', 'ctl', 7, 5, [2, 8], 0, 'Solta as faixas do braço e puxa o alvo colado em você (preso 0,6s). Se ele estiver no ar, continua lançado.',
      [[0, S], [0.08, 'ptBandageCast', 'snap'], [0.3, 'ptBandageCast'], [0.38, 'ptPunchL', 'io'], [0.55, S, 'sine']], [[0.1, 'pgBand', { reach: 8, dmg: 8 }]]],
    ['pg27', 'lotus', 'Queda Giratória da Folha', 'atk', 9, 4, [0, 6], 0, 'Salta e desce com o joelho cravando o alvo no chão: ×1,4 em alvo no ar ou caído.',
      [[0, S], [0.08, 'ptDaiSenkoUp', 'out'], [0.3, 'ptDaiSenkoUp'], [0.34, 'ptKneeDrop', 'snap'], [0.6, 'ptKneeDrop'], [0.75, S, 'sine']], [[0.08, 'pgLeap', { vy: 9, max: 6, stopAt: 0.3, slam: { r: 1.6, dmg: 22, kb: 3, up: 4, stun: 0.7, airK: 1.4, downK: 1.4 } }], [0.32, 'pgDrop', { v: 28 }]], { noLock: true, flip: [[0.1, 0.32, 1]] }],
    // ---------- PESOS E TREINO ----------
    ['pg28', 'treino', 'Soltar os Pesos', 'mob', 0, 6, [0, 40], 0, 'Larga os pesos das pernas: o chão afunda (20 em quem estiver a 2,5m) e você fica bem mais rápido até o fim da rodada. Sem pesos: 4s de 30% mais velocidade.',
      [[0, S], [0.12, 'ptWeightsDrop', 'io'], [0.4, 'ptWeightsDrop'], [0.55, S, 'sine']], [[0.38, 'pgWeights', {}]]],
    ['pg29', 'treino', 'Arremesso do Peso', 'atk', 8, 5, [3, 14], 0, 'Tira um peso da perna e arremessa no alvo: pesado, derruba e deixa lento (o peso não volta). Sem pesos: arremessa uma pedra de treino.',
      [[0, S], [0.12, 'ptWeightsDrop', 'io'], [0.25, 'ptWeightThrow', 'io'], [0.35, 'ptWeightThrow'], [0.42, 'ptPunchR', 'snap'], [0.65, S, 'sine']], [[0.42, 'pgThrowWeight', {}]]],
    ['pg30', 'treino', 'Mil Flexões · Treino Relâmpago', 'def', 6, 10, [0, 40], 0, 'Flexões absurdas em menos de um segundo (fica vulnerável): +30 de Chama e +6s de embalo para o próximo portão.',
      [[0, S], [0.1, 'ptPushup', 'io'], [0.2, 'ptPushup'], [0.3, 'ptPushup'], [0.75, 'ptPushup'], [0.95, S, 'sine']], [[0.8, 'pgBuff', { kind: 'train', n: 6, flame: 30 }]]],
    ['pg31', 'treino', 'Corrida de Bananeira', 'mob', 7, 4, [0, 10], 0, 'Planta bananeira, corre de mãos até o alvo e chuta três vezes com os pés lá em cima.',
      [[0, S], [0.08, 'ptHandstand', 'snap'], [0.55, 'ptHandstand'], [0.7, S, 'sine']], [[0.08, 'pgDash', { to: 'target', spd: 20, dist: 10, dmg: 8, n: 3, gap: 0.1, kb: 5, up: 2, stop: true }]], KICK],
    ['pg32', 'treino', 'Contragolpe da Folha', 'def', 5, 5, [0, 40], 0, 'Guarda de 0,5s: o próximo golpe de perto é anulado e respondido na hora com um chute (28, não dá para bloquear).',
      [[0, S], [0.04, 'ptCounterGuard', 'snap'], [0.5, 'ptCounterGuard'], [0.6, S, 'sine']], [[0.02, 'pgBuff', { kind: 'counter', t: 0.55 }]]],
    // ---------- JUVENTUDE ----------
    ['pg33', 'juventude', 'Nice Guy · Sorriso Brilhante', 'def', 4, 10, [0, 40], 0, 'Joinha e dente brilhando: cura 30, +35 de Chama, 3s de +10% de dano e a drenagem dos portões para por 3s.',
      [[0, S], [0.12, 'ptNiceGuy', 'out'], [0.6, 'ptNiceGuy'], [0.75, S, 'sine']], [[0.25, 'pgBuff', { kind: 'niceguy' }]]],
    ['pg34', 'juventude', 'Desafio Eterno · Rival!', 'ctl', 8, 16, [0, 20], 0, 'Desafia o inimigo por 10s: se você causar mais dano do que levar, ganha +8s de embalo, +30 de chi e +40 de Chama. Se perder, perde 30 de chi.',
      [[0, S], [0.12, 'ptPointRival', 'out'], [0.5, 'ptPointRival'], [0.65, S, 'sine']], [[0.2, 'pgBuff', { kind: 'rival', t: 10 }]]],
    ['pg35', 'juventude', 'Promessa Ardente', 'def', 8, 14, [0, 40], 0, 'Por 6s: golpes leves não te atordoam (pele de aço do 5º portão, mesmo fechado) e cada golpe recebido dá +15 de Chama.',
      [[0, S], [0.12, 'ptCry', 'io'], [0.5, 'ptCry'], [0.65, S, 'sine']], [[0.15, 'pgBuff', { kind: 'promise', t: 6 }]]],
    ['pg36', 'juventude', 'Explosão da Juventude', 'atk', 8, 6, [0, 5], 0, 'Gasta toda a Chama da Juventude numa explosão de chi em volta: 15 de dano mais 0,45 por ponto de Chama (raio 3,5m).',
      [[0, S], [0.15, 'ptGateCross', 'io'], [0.3, 'ptKiai', 'snap'], [0.6, 'ptKiai'], [0.75, S, 'sine']], [[0.3, 'pgFlameBurst', { r: 3.5 }]]],
    ['pg37', 'juventude', 'Pôr do Sol da Juventude', 'ctl', 12, 14, [0, 6], 0, 'Uma miragem de pôr do sol na praia: quem estiver olhando para você a até 6m fica parado, emocionado, por 1,2s.',
      [[0, S], [0.15, 'ptSunset', 'out'], [0.7, 'ptSunset'], [0.85, S, 'sine']], [[0.3, 'pgNova', { r: 6, dmg: 4, kb: 0, stun: 1.2, ub: true, facing: true, fx: 'sunset', fxo: { t: 1.5 }, col: 0xffa040 }]]],
    ['pg38', 'juventude', 'Kiai · Grito da Juventude', 'ctl', 6, 6, [0, 3.5], 0, 'Um grito que empurra e interrompe quem está perto (atordoa 0,6s). Enche +15 de Chama se acertar.',
      [[0, S], [0.08, 'ptKiai', 'snap'], [0.4, 'ptKiai'], [0.5, S, 'sine']], [[0.1, 'pgNova', { r: 3.5, dmg: 8, kb: 10, up: 1, stun: 0.6, ub: true, fx: 'kiai', flame: 15, shake: 0.2 }]]],
    // ---------- PUNHO BÊBADO ----------
    ['pg39', 'suiken', 'Suiken · Postura do Punho Bêbado', 'def', 10, 15, [0, 40], 0, 'Por 6s cambaleia de um jeito imprevisível: 40% de chance de sair sozinho de golpes de perto, com cotovelada de volta. Golpes Suiken +40%.',
      [[0, S], [0.12, 'ptDrunkSway', 'io'], [0.5, 'ptDrunkSway'], [0.6, S, 'sine']], [[0.15, 'pgBuff', { kind: 'drunk', t: 6 }]]],
    ['pg40', 'suiken', 'Suiken · Cambalhota Embriagada', 'atk', 8, 4, [0, 5], 0, 'Rola cambaleando (invencível no começo) e bate 3 vezes de ângulos tortos. +40% com a Postura do Punho Bêbado.',
      [[0, S], [0.06, 'ptDrunkRoll', 'snap'], [0.3, 'ptDrunkRoll'], [0.36, 'ptDrunkHead', 'snap'], [0.5, 'ptElbow', 'snap'], [0.7, S, 'sine']], [[0.04, 'pgDash', { to: 'target', spd: 18, dist: 5, inv: 0.25, dmg: 9, n: 3, gap: 0.12, kb: 5, up: 2, suiken: true, stop: true }]], { noLock: true, flip: [[0.04, 0.3, 1]] }],
    ['pg41', 'suiken', 'Suiken · Cabeçada Tropeçada', 'atk', 6, 3.5, [0, 3], 0, 'Tropeça para a frente e acerta uma cabeçada que atordoa por 0,7s. +40% com a Postura do Punho Bêbado.',
      [[0, S], [0.1, 'ptDrunkSway', 'io'], [0.2, 'ptDrunkHead', 'snap'], [0.42, 'ptDrunkHead'], [0.55, S, 'sine']], [[0.2, 'pgStrike', { dmg: 20, kb: 4, stun: 0.7, reach: 1.4, suiken: true }]], { fwd: [[0, 0], [0.2, 0.8]] }],
    // ---------- NUNCHAKU ----------
    ['pg42', 'armas', 'Nunchaku · Dança do Dragão Gêmeo', 'atk', 10, 4.5, [0, 3.5], 0, 'Gira o nunchaku em volta do corpo: seis batidas em arco, a última mais forte.',
      [[0, S], [0.06, 'ptNunSpin', 'snap'], [0.2, 'ptNunStrike', 'snap'], [0.34, 'ptNunSpin', 'snap'], [0.48, 'ptNunStrike', 'snap'], [0.62, 'ptNunSpin', 'snap'], [0.78, 'ptNunStrike', 'snap'], [0.95, S, 'sine']], [[0.02, 'pgFx', { n: 'nunchaku', o: { t: 0.95, mode: 'spin' } }], [0.08, 'pgMulti', { n: 6, gap: 0.13, dmg: 6, last: 2.3, kbLast: 8, upLast: 2, reach: 2, ang: 1.6, step: 0.3, fx: 'kick', foot: 'handR' }]]],
    ['pg43', 'armas', 'Nunchaku · Bumerangue', 'atk', 8, 4, [3, 12], 0, 'Arremessa o nunchaku girando: acerta na ida e de novo na volta.',
      [[0, S], [0.1, 'ptNunSpin', 'io'], [0.2, 'ptNunThrow', 'snap'], [0.45, 'ptNunThrow'], [0.6, S, 'sine']], [[0.2, 'pgShot', { kind: 'nun', dmg: 14, dmgBack: 10, kb: 4, stun: 0.5, len: 11, r: 0.9, spd: 24, life: 2.5, hand: 'R' }]]],
    // ---------- SUPREMOS (a/ev da Animação 2 em G.PORTOES_SUP; estes são o plano B) ----------
    ['pg44', 'supremos', 'Ura Renge · Lótus Oculta', 'sup', 50, 18, [0, 4], 5, 'SUPREMA (5º portão): lança o alvo, persegue em velocidade absurda e bate de todos os lados no ar até o golpe final que crava no chão. +25% se o alvo já estiver lançado.',
      [[0, S], [0.1, 'ptShofu', 'snap'], [0.35, 'ptShadowLeaf', 'io'], [0.5, 'ptAirKick', 'snap'], [0.62, 'ptPunchR', 'snap'], [0.74, 'ptAirKick', 'snap'], [0.9, 'ptLotusSpin', 'io'], [1.3, 'ptHeelDrop', 'snap'], [1.6, S, 'sine']],
      [[0.1, 'pgStrike', { dmg: 8, kb: 1, launch: 13, lstun: 1.8, reach: 1.6, fx: 'kick', upKick: true }], [0.35, 'pgShadow', { reach: 10 }], [0.5, 'pgMulti', { n: 3, gap: 0.12, dmg: 8, airK: 1.25, kb: 1, kbLast: 1, reach: 1.8, spin: true, h: 4, fx: 'swirl', stunLast: 1 }], [0.9, 'pgLotus', { reach: 6, dmg: 30, weak: 14 }]], { sa: true, noLock: true }],
    ['pg45', 'supremos', 'Asa Kujaku · Pavão da Manhã', 'sup', 55, 20, [0, 10], 6, 'SUPREMA (6º portão): socos tão rápidos que pegam fogo pelo atrito do ar; o leque de pavão em chamas alcança até 9 m.',
      [[0, S], [0.2, 'ptElephantLoad', 'io'], [0.3, 'ptPunchR', 'snap'], [0.38, 'ptPunchL', 'snap'], [0.46, 'ptPunchR', 'snap'], [0.54, 'ptPunchL', 'snap'], [0.62, 'ptPunchR', 'snap'], [0.7, 'ptPunchL', 'snap'], [0.9, 'ptElephantPunch', 'snap'], [1.3, S, 'sine']],
      [[0.3, 'pgMulti', { n: 10, gap: 0.06, dmg: 4.5, last: 3, kbLast: 14, upLast: 4, heavyLast: true, reach: 9, ang: 0.7, minorHits: true, fx: 'none' }]], { sa: true }],
    ['pg46', 'supremos', 'Hirudora · Tigre do Meio-Dia', 'sup', 65, 24, [0, 18], 7, 'SUPREMA (7º portão): um único soco comprime o ar num tigre gigante que avança em linha e arrasa tudo no caminho.',
      [[0, S], [0.3, 'ptElephantLoad', 'io'], [0.7, 'ptElephantLoad'], [0.78, 'ptElephantPunch', 'snap'], [1.3, 'ptElephantPunch'], [1.5, S, 'sine']], [[0.8, 'pgShot', { kind: 'air', dmg: 66, kb: 16, up: 6, heavy: true, len: 18, r: 2.2, spd: 30, scale: 3.5 }]], { sa: true }],
    ['pg47', 'supremos', 'Kuukihou · Canhão de Ar', 'sup', 60, 22, [0, 20], 7, 'SUPREMA (7º portão): soco de longe que dispara uma coluna de ar comprimido em altíssima velocidade.',
      [[0, S], [0.25, 'ptGorikiWind', 'io'], [0.5, 'ptGorikiWind'], [0.56, 'ptElephantPunch', 'snap'], [1.0, 'ptElephantPunch'], [1.2, S, 'sine']], [[0.58, 'pgShot', { kind: 'air', dmg: 58, kb: 14, up: 4, heavy: true, len: 22, r: 1.6, spd: 60, scale: 2.2 }]], { sa: true }],
    ['pg48', 'supremos', 'Asa Gorira · Gorila da Manhã', 'sup', 55, 20, [0, 8], 6, 'SUPREMA (6º portão): salta e desce os dois punhos como um gorila gigante de ar, esmagando uma área grande.',
      [[0, S], [0.15, 'ptGateCross', 'io'], [0.3, 'ptDaiSenkoUp', 'out'], [0.7, 'ptDaiSenkoUp'], [0.76, 'ptHeelDrop', 'snap'], [1.15, 'ptHeelDrop'], [1.35, S, 'sine']], [[0.28, 'pgLeap', { vy: 13, max: 7, slam: { r: 4.5, dmg: 60, kb: 10, up: 6, heavy: true, big: true } }], [0.72, 'pgDrop', { v: 30 }]], { sa: true, noLock: true }],
    ['pg49', 'supremos', 'Konoha Ryuujin · Deus Dragão da Folha', 'sup', 60, 22, [0, 14], 6, 'SUPREMA (6º portão): o chi dos portões sobe em forma de dragão a partir de um chute giratório e engole o alvo e quem estiver perto.',
      [[0, S], [0.2, 'ptGorikiWind', 'io'], [0.4, 'ptSenpuHigh', 'snap'], [0.8, 'ptSenpuHigh'], [1.0, 'ptGateRoar', 'io'], [1.3, S, 'sine']], [[0.42, 'pgStrike', { dmg: 14, kb: 2, launch: 9, reach: 1.8, spin: true, fx: 'swirl' }], [0.7, 'pgDragonB', { r: 3.5, dmg: 48 }]], { sa: true, noLock: true, spin: [[0.35, 0.8, 3]] }],
    ['pg50', 'supremos', 'Yagai · Noite da Fera', 'sup', 85, 999, [0, 22], 7, 'SUPREMA FINAL (7 portões): abre o OITAVO PORTÃO, o da Morte. Vapor de sangue, o espaço se curva e você atravessa o alvo com um chute (150, ×1,55 do 8º portão). Depois: Esgotamento (7s fraco e lento, portões fechados). Uma vez por rodada.',
      [[0, S], [0.3, 'ptGateCross', 'io'], [0.8, 'ptGateRoar', 'snap'], [1.3, 'ptGateRoar'], [1.4, 'ptBlurRun', 'snap'], [1.75, 'ptDynEntry', 'snap'], [2.2, 'ptDynEntry'], [2.5, S, 'sine']], [[1.45, 'pgDash', { to: 'through', spd: 46, over: 3, max: 24, dmg: 150, kb: 18, up: 8, heavy: true, ub: true, inv: 0.6, fx: 'blur', force: true }]], { sa: true, noLock: true }],
  ];
  // plano B do dragão (pg49) sem a Animação 2: coluna de chi verde no alvo
  A.pgDragonB = (c, p) => {
    const o = nearest(c, 16); const at = o ? o.pos.clone().setY(0) : c.front(4, 0);
    FX.ring(at.clone().setY(0.2), 0.3, p.r * 1.2, 0.5, { color: GREEN, alpha: 0.7 }); FX.glow(at.clone().setY(2), low() ? 10 : 24, { color: GREEN, speed: 6, grav: -6 }); FX.shake(0.5); G.SFX.play('boom', 0.8);
    for (const f of foes(c)) if (flatD(f.pos, at) < p.r + 0.4) hitOne(c, f, { dmg: p.dmg, kb: 8, up: 7, heavy: true }, at);
  };
  // laço das faixas: puxa o alvo mais perto à frente
  A.pgBand = (c, p) => {
    const o = nearest(c, p.reach || 8);
    if (!o) return;
    faceTo(c, o.pos);
    if (!fx('bandage', c, o, { t: 0.5 })) FX.glow(o.pos.clone().setY(o.pos.y + 1.1), 6, { color: 0xffffff, speed: 2, size: 0.12 });
    const wasAir = P().launched(o);
    const r = hitOne(c, o, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.6, ub: true, pullTo: c.front(1.2, 0) });
    if (landed(r)) { o.rootT = Math.max(o.rootT, 0.6); if (wasAir) { o.pos.y = Math.max(o.pos.y, 1.2); o.vel.y = 4; o.grounded = false; o.stun = Math.max(o.stun, 1); P().launch(o, 1.4); } }
  };

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.portoes = L.map(([id, sub, n, type, cost, cd, r, gate, d, a, ev, x]) => {
    const m = Object.assign({ id, sub, n, type, cost, cd, r, d, a, ev }, gate ? { gate } : {}, type === 'sup' ? { sup: true } : {}, x || {});
    const S = type === 'sup' && G.PORTOES_SUP && G.PORTOES_SUP[id];
    if (S) { // portoes-supremos.js: a = coreografia; patch = [[índice do ev, opções]] (só visual); add = eventos de efeito; resto (sa, spin...) por cima
      const { a, patch, add, ...rest } = S;
      if (a) m.a = a;
      if (patch) { m.ev = m.ev.slice(); for (const [i, o] of patch) if (m.ev[i]) m.ev[i] = [m.ev[i][0], m.ev[i][1], Object.assign({}, m.ev[i][2], o)]; }
      if (add) m.ev = m.ev.concat(add).sort((x, y) => x[0] - y[0]);
      Object.assign(m, rest);
    }
    return m;
  });
  const MV = (id) => G.MOVELIST.portoes.find((m) => m.id === id);
  MV('pg50').opens8 = true;

  // ======================================================================
  // IA: pesos por golpe (ai.js chama m.aiW) e combos de Lótus (G.Portoes.aiHook)
  // ======================================================================
  const hpK = (f) => f.hp / f.maxHp;
  const AIW = {
    pg01: (f, d) => (P().gate(f) >= 7 || P().exhausted(f) ? 0 : hpK(f) > 0.5 && d > 4 ? 2.5 : hpK(f) > 0.4 && P().gate(f) < 5 ? 0.6 : 0),
    pg02: (f) => (hpK(f) < 0.28 && P().gate(f) >= 4 ? 2.5 : 0),
    pg03: (f) => (f.chi < 45 || hpK(f) < 0.6 ? 2 : 0.2),
    pg04: (f, d) => (d < 5 ? 1.2 : 0.2),
    pg22: (f, d, o) => (P().launched(o) ? 6 : 0.15),
    pg23: (f, d, o) => (P().launched(o) ? 9 : 0.05),
    pg24: (f, d, o) => (P().launched(o) ? 4 : 0.5),
    pg28: (f) => ((f._pgW || 0) > 0 ? (P().gate(f) >= 2 ? 3 : 0.4) : 0.3),
    pg29: (f) => ((f._pgW || 0) > 0 && P().gate(f) < 2 ? 0.3 : 1),
    pg30: (f, d) => (d > 8 ? 1.5 : 0),
    pg32: (f, d, o) => (d < 3.5 && o.state === 'move' ? 2 : 0.1),
    pg33: (f, d) => (d > 6 ? 1.5 : 0.1),
    pg36: (f) => (P().flame(f) > 50 ? 2.5 : 0.1),
    pg37: (f, d, o) => (G.fwd(o.yaw).dot(dirTo(o.pos, f.pos)) > 0.3 ? 1.2 : 0),
    pg44: (f, d, o) => (P().launched(o) ? 10 : 3),
    pg50: (f, d, o) => (o.hp < o.maxHp * 0.3 || hpK(f) < 0.25 ? 8 : 1),
  };
  for (const id in AIW) MV(id).aiW = AIW[id];
  for (const id of ['pg31', 'pg26']) MV(id).aiSkip = false;
  // depois de lançar, a IA emenda na hora (não espera o próximo "pensamento")
  P().aiHook = (f, d, o) => {
    if (!o || !P().launched(o) || !f.canAct() || f.gcd > 0) return -1;
    let best = -1, bw = 0;
    for (let i = 0; i < f.deck.length; i++) { const m = G.MOVES[f.deck[i]]; if (!m || !m.aiLaunch || !f.ready(m.id) || d > m.r[1] + 1) continue; const w = m.aiW ? m.aiW(f, d, o) : 1; if (w > bw) { bw = w; best = i; } }
    return best;
  };
  // decks da IA: sempre um lançador, um seguimento, o Kaimon e um supremo alcançável
  P().aiDeck = () => {
    const sup = G.pick(['pg44', 'pg44', 'pg45', 'pg48', 'pg49']);
    const kicks = G.pick([['pg07', 'pg13', 'pg11'], ['pg08', 'pg13', 'pg09'], ['pg07', 'pg14', 'pg12']]);
    const extra = G.pick([['pg17', 'pg28'], ['pg16', 'pg33'], ['pg21', 'pg28'], ['pg42', 'pg39'], ['pg19', 'pg03']]);
    return ['pg10', G.pick(['pg23', 'pg22']), 'pg01', ...kicks, ...extra.slice(0, 1), sup];
  };

  // abas do livro
  G.PORTOES_SUBS = { portoes: 'Portões', chutes: 'Chutes da Folha', socos: 'Punhos', lotus: 'Lótus e Aéreos', treino: 'Pesos e Treino', juventude: 'Juventude', suiken: 'Punho Bêbado', armas: 'Nunchaku', supremos: 'Supremos' };
  G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { portoes: '⛩', chutes: '🦵', socos: '👊', lotus: '🪷', treino: '🏋', juventude: '🔥', suiken: '🍶', armas: '🥢', supremos: '🐉' });
})();
