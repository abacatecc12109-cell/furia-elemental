// Arquétipos comuns aos dois elementos (corpo a corpo, saltos, investidas, efeitos de cena)
(function () {
  const T = THREE, FX = G.FX, A = (G.ARCH = G.ARCH || {});
  const up = new T.Vector3(0, 1, 0);

  // golpe corpo a corpo
  A.melee = (c, p) => {
    const o = c.opp;
    const pt = c.front(p.reach != null ? p.reach : 1.1, p.y != null ? p.y : 1.1, p.side || 0);
    const air = c.el === 'air';
    if (air) { FX.wind(pt, 8, { dir: c.fwdV.multiplyScalar(7), size: 0.35 }); if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 2.2, pt.y, { th: 0.03, life: 0.25, alpha: 0.5, tilt: p.tilt || 0 }); }
    else if (c.el === 'fire') { // punho em chamas vivas: labareda no golpe + meia-lua de fogo
      FX.flame(pt, G.Q && G.Q.low ? 5 : 8, { dir: c.fwdV.multiplyScalar(4), spread: 0.5, size: 0.45 });
      if (FX.LF) { FX.LF.flick(pt.clone(), 0.75 + (p.dmg || 20) * 0.01, 0.22, 'fire', { dir: c.fwdV.add(up) }); if (p.arc !== false) FX.LF.arc(c.pos, p.reach || 1.1, 0, 1.6, pt.y, { th: 0.08, life: 0.24, tilt: p.tilt || 0, tongue: 1.6 }); }
      else if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 1.6, pt.y, { th: 0.05, life: 0.22, alpha: 0.6, color: 0xff8a2a, tilt: p.tilt || 0 });
    }
    else if (c.el === 'water') { FX.splash(pt, 8, { dir: c.fwdV.multiplyScalar(3), speed: 2.5 }); if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 1.8, pt.y, { th: 0.06, life: 0.25, alpha: 0.55, color: 0x6fd0ff, tilt: p.tilt || 0 }); }
    else if (c.el === 'smoke') { FX.smoke(pt, 6, { dir: c.fwdV.multiplyScalar(3), size: 0.55, spark: 2 }); if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 1.8, pt.y, { th: 0.05, life: 0.3, alpha: 0.45, color: 0xb4a8e0, tilt: p.tilt || 0 }); }
    else if (c.el === 'star') { FX.glow(pt, 6, { color: 0xb48cff, speed: 3, dir: c.fwdV.multiplyScalar(2) }); if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 1.6, pt.y, { th: 0.04, life: 0.22, alpha: 0.5, color: 0xb48cff, tilt: p.tilt || 0 }); }
    else if (c.el === 'web') { FX.glow(pt, 4, { color: 0xffffff, size: 0.12, speed: 3, dir: c.fwdV.multiplyScalar(2) }); if (p.arc !== false) FX.arc(c.pos, p.reach || 1.1, 0, 1.7, pt.y, { th: 0.03, life: 0.22, alpha: 0.5, color: c.buffs.symbiote ? 0x50505a : 0xffffff, tilt: p.tilt || 0 }); }
    else FX.dust(pt.clone().setY(Math.max(0.1, pt.y - 0.8)), 3, { spread: 0.6, size: 0.4 });
    G.SFX.play(air || c.el === 'web' ? 'whoosh' : c.el === 'fire' ? 'fire' : c.el === 'water' ? 'splash' : c.el === 'smoke' ? 'smoke' : 'hit', 0.4);
    if (G.bodyDist(o, pt) < (p.rad || 0.85)) {
      const res = G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb || 3, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.3, el: c.el, ub: p.ub, dir: c.fwdV, pos: pt, burn: p.burn, chill: p.chill });
      if (c.el === 'web' && G.webApply && (p.slow || p.root)) G.webApply(c, o, res, p);
      if (!air && p.rocks) FX.debris(pt, p.rocks, { speed: 4, dir: c.fwdV, dirAmt: 4 });
    }
  };

  A.leap = (c, p) => {
    c.vel.y = p.vy || 10; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.02);
    const fw = c.fwdV;
    const towards = p.toTarget ? Math.min(1, c.distOpp() / Math.max(1, p.fwd || 1)) : 1;
    c.vel.x = fw.x * (p.fwd || 0) * towards + c.rightV.x * (p.side || 0);
    c.vel.z = fw.z * (p.fwd || 0) * towards + c.rightV.z * (p.side || 0);
    if (c.el === 'air') { FX.wind(c.pos.clone().setY(0.3), 16, { spread: 3, size: 0.5 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.4); G.SFX.play('gust', 0.7); }
    else if (c.el === 'fire') {
      FX.flame(c.pos.clone().setY(0.1), G.Q && G.Q.low ? 12 : 22, { spread: 1.5, up: -2.5, size: 0.6, smoke: 4 }); G.SFX.play('fire', 0.7);
      if (FX.LF) { // jatos de fogo vivos saindo dos pés, que acompanham o salto
        FX.LF.expand(c.pos.clone().setY(0), 2.2, 0.35, 'fire', { h: 0.9 });
        for (const s of ['footL', 'footR']) FX.LF.flick(c.pos.clone(), 1.5, 0.45, 'fire', { dir: new T.Vector3(0, -1, 0), w: 0.4, follow: (m) => { const q = c.rig.jointPos(s); m.position.set(q.x, q.y + 0.05, q.z); } });
      } else FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.35, { color: 0xff8a2a });
    }
    else if (c.el === 'water') { FX.splash(c.pos.clone().setY(0.1), 22, { speed: 5 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.4, { color: 0x6fd0ff }); G.SFX.play('splash', 0.7); }
    else if (c.el === 'smoke') { FX.smoke(c.pos.clone().setY(0.2), 18, { spread: 1.6, size: 0.9 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.4, { color: 0xb4a8e0 }); G.SFX.play('smoke', 0.7); }
    else if (c.el === 'star') { FX.glow(c.pos.clone().setY(0.3), 14, { color: 0xb48cff, speed: 3 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.4, { color: 0xb48cff }); FX.dust(c.pos, 6, { spread: 1 }); G.SFX.play('whoosh', 0.7); }
    else if (c.el === 'web') { FX.dust(c.pos, 8, { spread: 1.2 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 2, 0.35, { color: 0xffffff, alpha: 0.4 }); if (G.webStrand) { const top = c.pos.clone().setY(c.pos.y + 11).addScaledVector(c.fwdV, 2); G.webStrand(() => c.rig.jointPos('handR'), top, 0.35); } G.SFX.play('thwip', 0.7); }
    else { FX.dust(c.pos, 14, { spread: 1.6 }); FX.crack(c.pos, 2); G.SFX.play('rock', 0.7); }
    if (p.float) c.addBuff('float', p.float);
    if (p.slam) c.onLand = (f) => A[p.slam.type || 'quake'](f, Object.assign({ at: 'self' }, p.slam));
  };

  // investida (com ou sem dano)
  A.dash = (c, p) => {
    let dir;
    if (p.dir === 'back') dir = c.fwdV.multiplyScalar(-1);
    else if (p.dir === 'left') dir = c.rightV.multiplyScalar(-1);
    else if (p.dir === 'right') dir = c.rightV;
    else if (p.dir === 'side') dir = c.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    else if (p.dir === 'behind') { // aparece atrás do alvo
      const o = c.opp; const d = o.pos.clone().sub(c.pos).setY(0); const dist = d.length() + 1.6; dir = d.normalize();
      p = Object.assign({}, p, { dist });
    } else dir = c.fwdV;
    let dist = p.dist || 6;
    if (p.toTarget) dist = Math.max(1, Math.min(dist, c.distOpp() - 0.9));
    const spd = p.spd || 26;
    if (p.dive) p = Object.assign({}, p, { vy: -c.pos.y / Math.max(0.05, dist / spd) });
    c.dash = { vel: dir.multiplyScalar(spd).setY(p.vy || 0), t: dist / spd, noGrav: p.noGrav, hit: p.dmg ? { dmg: p.dmg, kb: p.kb || 6, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: c.el } : null, r: p.r || 1.1, multi: p.multi };
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    const air = c.el === 'air';
    if (c.el === 'fire' && FX.LF) FX.LF.aura(c, Math.min(0.9, dist / spd + 0.15), 'fire', { op: p.dmg ? 0.75 : 0.5, tongue: p.dmg ? 2.4 : 1.6, sx: 0.7, sy: 1.0 }); // envolto em chamas vivas
    c.dash.trail = (f) => {
      if (air) { FX.wind(f.pos.clone().setY(f.pos.y + 1), 3, { size: 0.5, alpha: 0.35 }); if (Math.random() < 0.3) FX.streak(f.pos.clone().setY(f.pos.y + G.rand(0.4, 1.8)), f.dash.vel.clone().multiplyScalar(-1), 2.5, { speed: 2 }); }
      else if (c.el === 'fire') FX.flame(f.pos.clone().setY(f.pos.y + 0.4), 3, { spread: 0.5, size: 0.55, dir: f.dash.vel.clone().multiplyScalar(-0.15) });
      else if (c.el === 'water') FX.splash(f.pos.clone().setY(f.pos.y + 0.2), 3, { speed: 2.5, noGlow: true });
      else if (c.el === 'smoke') FX.smoke(f.pos.clone().setY(f.pos.y + 0.9), 3, { spread: 0.5, size: 0.8, dir: f.dash.vel.clone().multiplyScalar(-0.1) });
      else if (c.el === 'web') FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: 0xffffff, size: 0.12, speed: 0.4 });
      else FX.dust(f.pos, 2, { spread: 0.8, size: 0.6 });
    };
    G.SFX.play(air ? 'whoosh' : c.el === 'fire' ? 'fire' : c.el === 'water' ? 'splash' : c.el === 'smoke' ? 'smoke' : 'rumble', 0.6);
  };

  // efeitos de cena
  A.shake = (c, p) => FX.shake(p.a || 0.4);
  A.slow = (c, p) => FX.slowmo(p.s || 0.4, p.t || 0.4);
  A.sfx = (c, p) => G.SFX.play(p.n, p.v || 1);
  A.cam = (c, p) => G.Cam.focus(c, p.t || 0.8);
  A.stomp = (c, p) => {
    const ft = c.rig.jointPos(p.foot === 'L' ? 'footL' : 'footR');
    ft.y = 0;
    if (c.el === 'earth') { FX.dust(ft, p.n || 10, { spread: 1.3 }); FX.crack(ft, p.size || 1.8, 3); G.SFX.play('rock', 0.7); FX.shake(p.a || 0.25); }
    else if (c.el === 'fire') { FX.flame(ft.setY(0.1), 12, { spread: 1.2, size: 0.5 }); G.SFX.play('fire', 0.5); }
    else if (c.el === 'water') { FX.splash(ft.setY(0.1), 12, { speed: 3.5 }); G.SFX.play('splash', 0.5); }
    else if (c.el === 'smoke') { FX.smoke(ft.setY(0.15), 12, { spread: 1.4, size: 0.7 }); G.SFX.play('smoke', 0.5); }
    else if (c.el === 'web') { FX.dust(ft, 6, { spread: 1 }); G.SFX.play('land', 0.5); }
    else { FX.wind(ft.setY(0.2), 12, { spread: 2.5 }); FX.ring(ft.clone(), 0.2, 1.6, 0.3); G.SFX.play('gust', 0.5); }
  };
  A.gather = (c, p) => { // energia se juntando nas mãos
    const air = c.el === 'air';
    for (const s of ['L', 'R']) {
      const hp = c.handPos(s);
      if (air) FX.swirl(hp.clone().setY(hp.y - 0.3), 0.5, 0.6, 8, { w: 14, up: 0.6, size: 0.25, alpha: 0.5 });
      else if (c.el === 'fire') FX.flame(hp, 5, { spread: 0.2, size: 0.35, up: 1 });
      else if (c.el === 'water') FX.swirl(hp.clone().setY(hp.y - 0.3), 0.4, 0.6, 6, { w: 10, up: 0.5, size: 0.25, alpha: 0.6, color: 0x6fd0ff });
      else if (c.el === 'star') FX.glow(hp, 4, { color: 0xb48cff, speed: 1.2, size: 0.3 });
      else if (c.el === 'web') FX.swirl(hp.clone().setY(hp.y - 0.3), 0.4, 0.6, 5, { w: 10, up: 0.5, size: 0.14, alpha: 0.7, color: 0xffffff });
      else if (c.el === 'smoke') { FX.smoke(hp, 3, { spread: 0.25, size: 0.4, up: 0.6 }); FX.swirl(hp.clone().setY(hp.y - 0.3), 0.4, 0.6, 3, { w: 10, up: 0.5, size: 0.2, alpha: 0.5, color: 0xb8a4ff }); }
      else FX.dust(hp, 4, { spread: 0.4, size: 0.35, up: -0.5 });
    }
    if (c.el === 'earth') FX.debris(c.pos.clone().add(c.fwdV.multiplyScalar(1)), p.n || 3, { speed: 3, upMul: 1.5, size: 0.5 });
  };
  A.heal = (c, p) => {
    c.hp = Math.min(c.maxHp, c.hp + (p.hp || 80));
    FX.text(c.pos.clone().setY(c.pos.y + 2), '+' + (p.hp || 80), 'heal');
    FX.glow(c.pos.clone().setY(1), 20, { color: { air: 0xc8f6ff, fire: 0xffd08a, water: 0x8ae0ff, smoke: 0xc8b8ff, star: 0xd8c8ff, web: 0xffffff, heaven: 0xffe8a8, umbra: 0xb89cff, weather: 0xbfe8ff, causa: 0xffb08a }[c.el] || 0xd8ffb0, speed: 2, grav: -3 });
    if (c.el === 'water') FX.swirl(c.pos, 1.1, 2.2, 30, { w: 6, up: 1.5, size: 0.3, color: 0x8ae0ff, alpha: 0.5 });
    if (c.el === 'fire' && FX.LF) { FX.LF.aura(c, 1.2, 'sun', { op: 0.35, tongue: 1.2 }); FX.swirl(c.pos, 1.1, 2.2, G.Q && G.Q.low ? 12 : 26, { w: 6, up: 1.5, size: 0.32, color: 0xffc060, alpha: 0.6 }); }
    G.SFX.play('chi');
  };
  A.chi = (c, p) => { c.chi = Math.min(c.maxChi, c.chi + (p.v || 30)); FX.text(c.pos.clone().setY(c.pos.y + 2.2), '+chi', 'heal'); G.SFX.play('chi'); };
  A.buff = (c, p) => {
    const extra = {};
    if (p.kind === 'speed') extra.mult = p.mult || 1.5;
    if (p.kind === 'focus') extra.focus = true;
    if (p.kind === 'power') extra.val = p.val || 0.25;
    if (p.kind === 'armor') extra.val = p.val || 0.35;
    c.addBuff(p.kind, p.t || 4, extra);
    FX.glow(c.pos.clone().setY(1), 18, { color: FX.elCol(c.el), speed: 3 });
    if (c.el === 'fire') { FX.flame(c.pos.clone().setY(0.2), 24, { spread: 1.2, size: 0.55, up: 3 }); if (FX.LF) { FX.LF.aura(c, p.t || 4, p.kind === 'power' ? 'fire' : 'sun', { op: p.kind === 'power' ? 0.38 : 0.26, tongue: p.kind === 'power' ? 1.7 : 1.1 }); FX.LF.expand(c.pos.clone().setY(0), 2.4, 0.4, 'fire', { h: 1.2 }); } }
    if (c.el === 'smoke') FX.smoke(c.pos.clone().setY(0.3), 16, { spread: 1.2, size: 0.8, up: 2 });
    G.SFX.play('chi');
  };
  A.invul = (c, p) => { c.inv = Math.max(c.inv, p.t || 0.3); };
  A.face = (c) => { const o = c.opp; c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z); };
  A.hide = (c, p) => { c.hidden = !!p.on; c.rig.setVisible(!p.on); };
  // repete outro arquétipo várias vezes
  A.repeat = (c, p) => {
    for (let i = 0; i < p.n; i++) G.W.later(i * p.gap, () => { if (c.state === 'move' || p.force) A[p.type](c, Object.assign({ i }, p.p)); }, c);
  };
})();
