// Combate: mundo, lutadores, entidades (projéteis, áreas, ondas, muros), dano, bloqueio, parry
(function () {
  const T = THREE, FX = G.FX;
  const ARENA_R = 19;
  G.ARENA_R = ARENA_R;
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  G.MOVES = {}; G.ARCH = G.ARCH || {}; G.BASIC = {};
  // ---------------- Ritmo da luta por elemento ----------------
  G.ELS = ['earth', 'air', 'fire', 'water', 'smoke', 'star', 'web', 'lapse', 'heaven', 'umbra', 'weather', 'causa', 'volt'];
  G.ELN = { earth: 'Terra', air: 'Ar', fire: 'Fogo', water: 'Água', smoke: 'Fumaça', star: 'Estrela', web: 'Teia', lapse: 'Lapso', heaven: 'Céu', umbra: 'Sombra', weather: 'Clima', causa: 'Causalidade', volt: 'Eletricidade' };
  G.TEMPO = { earth: 0.95, air: 0.84, fire: 0.9, water: 0.88, smoke: 0.86, star: 0.94, web: 0.92, lapse: 0.92, heaven: 0.95, umbra: 0.9, weather: 0.92, causa: 0.92, volt: 1.0 };  // velocidade das animações das dobras (<1 = mais lenta)
  G.CDMULT = { earth: 1.4, air: 1.6, fire: 1.45, water: 1.4, smoke: 1.45, star: 1.35, web: 1.32, lapse: 1.32, heaven: 1.5, umbra: 1.5, weather: 1.45, causa: 1.45, volt: 1.2 }; // recarga das dobras
  G.GAP = { earth: 0.5, air: 0.7, fire: 0.6, water: 0.55, smoke: 0.6, star: 0.5, web: 0.5, lapse: 0.55, heaven: 0.6, umbra: 0.6, weather: 0.55, causa: 0.55, volt: 0.45 };      // pausa obrigatória depois de cada dobra
  // balanceamento (medido em lutas IA×IA): dano causado e dano recebido por dobra
  G.DMG = { earth: 0.98, air: 1.1, fire: 1.04, water: 1.1, smoke: 1.0, star: 1.18, web: 1.25, lapse: 1.25, heaven: 0.88, umbra: 0.92, weather: 1.0, causa: 1.0, volt: 1.0 };
  G.DEF = { earth: 0.98, air: 0.94, fire: 0.96, water: 0.9, smoke: 1.0, star: 0.92, web: 0.86, lapse: 0.88, heaven: 1.12, umbra: 1.04, weather: 1.0, causa: 1.0, volt: 1.0 };
  // parada do tempo: no 1x1 congela o oponente; na campanha, todos os inimigos (G.TS.set)
  G.tsFrozen = (f) => !!(f && G.TS && G.TS.frozen && (G.TS.set ? G.TS.set.has(f) : G.TS.frozen === f));
  G.SPD = { earth: 6.2, air: 7.2, fire: 6.9, water: 6.8, smoke: 7.0, star: 6.6, web: 7.4, lapse: 6.7, heaven: 6.9, umbra: 6.9, weather: 6.9, causa: 6.6, volt: 7.4 };
  const SFXEL = { earth: 'rock', air: 'whoosh', fire: 'fire', water: 'splash', smoke: 'smoke', star: 'whoosh', web: 'thwip', lapse: 'slash', heaven: 'hknife', umbra: 'umdark', weather: 'zap', causa: 'clatter', volt: 'zap', rubber: 'boing', arqueiro: 'thwip', papel: 'paCut', portoes: 'whoosh' };

  // ---------------- Mundo ----------------
  G.World = class {
    constructor(scene) { this.scene = scene; this.ents = []; this.timers = []; this.time = 0; this.fighters = []; this.solids = []; }
    add(e) { e.t = 0; this.ents.push(e); if (e.mesh) this.scene.add(e.mesh); return e; }
    later(t, fn, owner) { this.timers.push({ t: this.time + t, fn, owner }); }
    update(dt) {
      this.time += dt;
      const fz = G.TS && G.TS.frozen; // parada do tempo: entidades e timers dos lutadores congelados não andam
      if (fz) for (const x of this.timers) if (x.owner && G.tsFrozen(x.owner)) x.t += dt;
      if (this.timers.length) {
        const due = this.timers.filter((x) => x.t <= this.time);
        if (due.length) {
          this.timers = this.timers.filter((x) => x.t > this.time);
          for (const d of due) { try { d.fn(); } catch (e) { console.error(e); } }
        }
      }
      for (let i = this.ents.length - 1; i >= 0; i--) {
        const e = this.ents[i];
        if (fz && e.owner && !e.dead && G.tsFrozen(e.owner)) continue;
        let alive = true;
        const sdt = e.owner && G.hvScale ? dt * G.hvScale(e.owner) : dt; // céu: o tempo de cada um anda numa velocidade
        try { alive = e.update(sdt, this) !== false && !e.dead; } catch (err) { console.error(err); alive = false; }
        if (!alive) { e.dead = true; if (e.mesh) { this.scene.remove(e.mesh); G.disposeObj(e.mesh); } if (e.cleanup) e.cleanup(); this.ents.splice(i, 1); }
      }
      this.solids = this.ents.filter((e) => e.solid && !e.dead);
    }
    clear() {
      for (const e of this.ents) { if (e.mesh) { this.scene.remove(e.mesh); G.disposeObj(e.mesh); } if (e.cleanup) e.cleanup(); }
      this.ents = []; this.timers = []; this.solids = [];
      if (G.TSclear) G.TSclear();
      if (G.HVclear) G.HVclear();
    }
  };

  // distância ponto→corpo do lutador
  G.bodyDist = (f, p) => {
    const y = G.clamp(p.y, f.pos.y + 0.25, f.pos.y + 1.7);
    return Math.hypot(p.x - f.pos.x, p.y - y, p.z - f.pos.z);
  };
  G.solidHit = (s, p, r) => {
    if (p.y > s.top + r) return false;
    const dx = p.x - s.pos.x, dz = p.z - s.pos.z;
    if (s.round) return Math.hypot(dx, dz) < s.hx + r;
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    return Math.abs(lx) < s.hx + r && Math.abs(lz) < s.hz + r;
  };

  // muro de pé no caminho entre a e b (muros de quem ataca não contam: os golpes dele passam pelos próprios muros)
  const wv = new T.Vector3();
  G.wallBetween = (a, b) => {
    if (!G.W || !G.W.solids) return null;
    const ax = a.pos.x, az = a.pos.z, ay = a.pos.y + 1, bx = b.pos.x, bz = b.pos.z, by = b.pos.y + 1;
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.15));
    for (const s of G.W.solids) {
      if (!s.wall || !s.solid || s.dead || s.owner === a || (s.t || 0) < s.riseT * 0.6) continue;
      for (let k = 1; k < n; k++) { const t = k / n; if (G.solidHit(s, wv.set(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t), 0.05)) return s; }
    }
    return null;
  };

  // ---------------- Dano ----------------
  G.hit = (tgt, o) => {
    if (!tgt || tgt.state === 'dead' || tgt.dummyOff) return false;
    // parada do tempo: golpes no congelado ficam guardados; o congelado não acerta ninguém
    if (G.TS && G.TS.frozen) {
      if (G.tsFrozen(tgt) && !o._ts) { G.TSstore(tgt, o); return 'hit'; }
      if (o.src && G.tsFrozen(o.src) && !o._ts) return false;
    }
    // lapso: tempo apagado / outra dimensão (sem efeito) e presságio (pula o instante do golpe)
    if (G.lapseHit) { const lr = G.lapseHit(tgt, o); if (lr !== undefined) return lr; }
    // céu: esquiva acelerada (o golpe nunca chega; ele já está atrás de quem atacou)
    if (G.heavenHit) { const hr = G.heavenHit(tgt, o); if (hr !== undefined) return hr; }
    if (G.umbraHit) { const ur = G.umbraHit(tgt, o); if (ur !== undefined) return ur; }
    // terra: corpo de areia viva (logia) — golpes que não são de água atravessam
    if (G.sandLogiaHit && tgt.buffs && tgt.buffs.sandLogia) { const lr = G.sandLogiaHit(tgt, o); if (lr !== undefined) return lr; }
    if (tgt.hidden) return false;
    // stand: defesa total rebate tudo; contra-ataque anula o golpe e revida
    if (o.src && o.src !== tgt && tgt.buffs) {
      if (tgt.buffs.starGuard) { G.starDeflect(tgt, o); return false; }
      if (tgt.buffs.starCounter && !o.minor && G.starCounter(tgt, o)) return 'parry';
    }
    if (tgt.inv > 0) { if (!o.minor) FX.text(tgt.pos.clone().setY(tgt.pos.y + 2), 'esquiva', 'miss'); return false; }
    // teia: o sentido aranha esquiva sozinho
    if (o.src && o.src !== tgt && tgt.buffs && tgt.buffs.spiderSense && G.webSense && G.webSense(tgt, o)) return false;
    // ar: sentido do vento / instinto do avatar esquiva sozinho
    if (o.src && o.src !== tgt && tgt.buffs && tgt.buffs.airSense && G.airSense && G.airSense(tgt, o)) return false;
    // muro (pedra ou gelo) entre quem ataca e quem é atingido: qualquer golpe bate no muro e não passa
    if (o.src && o.src !== tgt && o.src.pos) {
      const wl = G.wallBetween(o.src, tgt);
      if (wl) { wl.damage((o.dmg || 0) * (o.minor ? 0.5 : 1), o.src); return false; }
    }
    const src = o.src;
    const dir = o.dir ? o.dir.clone().setY(0) : tv.copy(tgt.pos).sub(src ? src.pos : tgt.pos).setY(0).clone();
    if (dir.lengthSq() < 1e-4) dir.copy(G.fwd(tgt.yaw)).multiplyScalar(-1);
    dir.normalize();
    const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.1)).clone();
    let dmg = o.dmg || 0;
    if (src && src.perfectUntil > G.W.time) dmg *= 1.2;
    if (src && src.buffs && src.buffs.power) dmg *= 1 + (src.buffs.power.val || 0.25);
    if (src && src !== tgt && G.DMG[src.el]) dmg *= G.DMG[src.el];
    if (G.DEF[tgt.el] && !(src && src === tgt)) dmg *= G.DEF[tgt.el];
    if (G.dmgMod) dmg = G.dmgMod(tgt, o, dmg, src); // clima (tempestade de areia) e fraqueza da areia à água
    const facing = G.fwd(tgt.yaw).dot(dir) < -0.1;
    // bloqueio / parry
    if (tgt.state === 'block' && !o.ub && facing) {
      if (tgt.blockT < 0.2 && !o.minor) {
        FX.text(hp, 'PARRY!', 'parry'); G.SFX.play('parry'); FX.slowmo(0.25, 0.35); FX.flash(hp, 0xfff2b0, 1.4, 0.25);
        tgt.chi = Math.min(tgt.maxChi, tgt.chi + 25); tgt.blockT = 1;
        if (src && src.pos.distanceTo(tgt.pos) < 5 && src.state !== 'dead') src.stagger(0.9);
        G.stats && G.stats(tgt, 'parry');
        return 'parry';
      }
      dmg *= 0.15;
      tgt.hp -= dmg; tgt.chi = Math.max(0, tgt.chi - 4);
      tgt.vel.addScaledVector(dir, (o.kb || 4) * 0.35);
      tgt.anim.flinch(-0.4, 0);
      if (!o.minor) { G.SFX.play('block'); FX.glow(hp, 8, { color: 0xffe7a0, speed: 4 }); FX.text(hp, Math.round(dmg) + '', 'blk'); }
      if (tgt.hp <= 0) { tgt.hp = 1; }
      return 'block';
    }
    if (tgt.buffs.dry) dmg *= 1 + (tgt.buffs.dry.val || 0.2); // ressecado (terra/areia): o corpo seco recebe mais dano
    const armor = Math.max(tgt.buffs.armor ? tgt.buffs.armor.val : 0, tgt.buffs.smokeform ? tgt.buffs.smokeform.val : 0, tgt.buffs.webArmor ? tgt.buffs.webArmor.val : 0);
    dmg *= 1 - armor;
    if (tgt.state === 'down') dmg *= 0.55; // proteção contra combos infinitos no chão
    if (tgt.buffs.shieldHp) { const ab = Math.min(tgt.buffs.shieldHp.hp, dmg); tgt.buffs.shieldHp.hp -= ab; dmg -= ab; }
    tgt.hp -= dmg;
    if (src) src.chi = Math.min(src.maxChi, src.chi + dmg * 0.05 + (o.minor ? 0 : 2));
    tgt.chi = Math.min(tgt.maxChi, tgt.chi + dmg * 0.03);
    tgt.lastHit = performance.now();
    if (dmg >= 1) FX.text(hp, Math.round(dmg) + '', (o.el || '') + (dmg > 90 ? ' big' : ''));
    if (!o.minor) {
      FX.hitstop(0.035 + Math.min(0.12, dmg / 900));
      FX.shake(Math.min(0.9, 0.12 + dmg / 160));
      G.SFX.play(dmg > 70 ? 'heavy' : 'hit');
      FX.flash(hp, { air: 0xe0fbff, fire: 0xffa040, water: 0xa8e8ff, smoke: 0xc8c0e8, star: 0xc8a8ff, web: 0xf4f4ff, lapse: 0xff4060, heaven: 0xe8fff0, umbra: 0x9a6cff, weather: 0xeaf4ff, causa: 0xff8a6a, volt: 0xfff27a, rubber: 0xfff0d8, arqueiro: 0xd8f0ff, papel: 0xfff8ea, portoes: 0xe0ffc8 }[o.el] || 0xffd9a0, 0.6 + dmg / 120, 0.12);
      if (o.el === 'air') FX.wind(hp, 10, { dir: dir.clone().multiplyScalar(6), size: 0.4 });
      else if (o.el === 'fire') FX.flame(hp, 12, { dir: dir.clone().multiplyScalar(3), spread: 1, smoke: 2 });
      else if (o.el === 'water') FX.splash(hp, 12, { dir: dir.clone().multiplyScalar(3) });
      else if (o.el === 'smoke') FX.smoke(hp, 10, { dir: dir.clone().multiplyScalar(2.5), size: 0.6 });
      else if (o.el === 'star') { FX.glow(hp, 10, { color: 0xc8a8ff, speed: 5, dir: dir.clone().multiplyScalar(2) }); FX.glow(hp, 4, { color: 0xffd36b, speed: 3 }); }
      else if (o.el === 'web') { FX.glow(hp, 10, { color: 0xffffff, size: 0.14, speed: 4, dir: dir.clone().multiplyScalar(2) }); if (src && src.buffs && src.buffs.symbiote) FX.glow(hp, 6, { color: 0x30303a, size: 0.22, speed: 3 }); }
      else if (o.el === 'lapse') { FX.glow(hp, 10, { color: 0xe0203e, speed: 5, dir: dir.clone().multiplyScalar(2) }); FX.glow(hp, 4, { color: 0xffffff, speed: 3, size: 0.18 }); }
      else if (o.el === 'umbra') { FX.smoke(hp, 7, { color: 0x100820, alpha: 0.75, size: 0.55, dir: dir.clone().multiplyScalar(2) }); FX.glow(hp, 6, { color: 0x9a6cff, speed: 4 }); }
      else if (o.el === 'weather') { FX.glow(hp, 8, { color: 0xfff07a, speed: 5, size: 0.14, dir: dir.clone().multiplyScalar(2) }); FX.splash(hp, 4, { speed: 2.5, noGlow: true }); }
      else if (o.el === 'papel' && G.PaperP) { G.PaperP.burst(hp, 6, { speed: 4, dir, dirK: 2, life: 0.9 }); }
      else if (o.el === 'arqueiro') { FX.glow(hp, 6, { color: 0x8ad8ff, speed: 3, size: 0.1 }); FX.ring(hp.clone(), 0.1, 0.7, 0.18, { color: 0xf4fbff, alpha: 0.5, vertical: dir }); }
      else if (o.el === 'portoes') { FX.ring(hp.clone(), 0.15, 0.8 + Math.min(0.8, dmg / 60), 0.18, { color: 0xe0ffc8, alpha: 0.55, vertical: dir }); FX.dust(hp.clone().setY(Math.max(0.1, hp.y - 0.6)), 3, { spread: 0.6, size: 0.4 }); }
      else if (o.el === 'rubber') { FX.ring(hp.clone(), 0.15, 0.9, 0.22, { color: 0xfff0d8, alpha: 0.6, vertical: dir }); FX.glow(hp, 5, { color: 0xff7aa8, speed: 3, size: 0.12 }); }
          else if (o.el === 'volt') { FX.glow(hp, 8, { color: 0xfff27a, speed: 5, size: 0.14, dir: dir.clone().multiplyScalar(2) }); FX.glow(hp, 4, { color: 0x7ad8ff, speed: 3, size: 0.14 }); }
      else if (o.el === 'causa') { FX.glow(hp, 6, { color: 0xff5a3a, speed: 4, dir: dir.clone().multiplyScalar(2) }); FX.debris(hp, 2, { speed: 4, size: 0.5 }); }
      else if (o.el === 'heaven') { FX.glow(hp, 9, { color: 0xbff7d8, speed: 5, dir: dir.clone().multiplyScalar(2) }); FX.glow(hp, 4, { color: 0xffd56a, speed: 3, size: 0.16 }); }
      else FX.debris(hp, 3, { speed: 4, size: 0.6 });
      if (o.burn) G.dot(tgt, src, o.el, o.burn, o.burnDps || 10);
      if (o.chill) tgt.slowT = Math.max(tgt.slowT, o.chill);
    } else FX.shake(0.05);
    G.stats && G.stats(tgt, 'hit', dmg);
    if (tgt.hp <= 0 && tgt.remote) tgt.hp = 1; // online: só o PC do amigo decide se ele caiu
    if (tgt.hp <= 0) { tgt.hp = 0; tgt.die(dir, o); return 'ko'; }
    if (tgt.dummy) { tgt.anim.flinch(-0.6, (Math.random() - 0.5) * 0.4); tgt.vel.addScaledVector(dir, Math.min(6, o.kb || 3)); if (o.up) { tgt.vel.y = Math.min(8, o.up); tgt.grounded = false; } return 'hit'; }
    // chefe da campanha em dupla: não fica atordoado (só um golpe pesado às vezes derruba)
    if (tgt.boss && !(o.heavy && Math.random() < 0.2)) { tgt.anim.flinch(-0.3, 0); return 'armor'; }
    if (armor > 0 && !o.heavy) { tgt.anim.flinch(-0.3, 0); return 'armor'; }
    if (tgt.state === 'move' && tgt.move && tgt.move.sa && !o.heavy) { tgt.anim.flinch(-0.4, 0); return 'sa'; }
    const kb = o.kb || 0, up = o.up || 0;
    tgt.endMove();
    if (o.heavy || up > 7 || kb > 13) tgt.knockdown(dir, kb, up);
    else {
      tgt.state = 'hit'; tgt.stun = o.stun != null ? o.stun : 0.35;
      tgt.vel.x = dir.x * kb; tgt.vel.z = dir.z * kb;
      if (up > 0) { tgt.vel.y = up; tgt.grounded = false; }
      if (!o.minor) tgt.anim.play(G.CLIPS[kb > 7 ? 'hitHeavy' : 'hitLight'], { fade: 0.04 });
      tgt.anim.flinch(-0.8 - kb * 0.03, (Math.random() - 0.5) * 0.6);
    }
    return 'hit';
  };

  // dano contínuo (queimadura / escaldo): não interrompe o alvo
  G.dot = (tgt, src, el, t, dps) => {
    if (!tgt || tgt.state === 'dead') return;
    tgt.addBuff('burn', t, {
      acc: 0, el,
      tick: (f, dt, b) => {
        if (f.state === 'dead' || f.buffs.starGuard) return;
        b.acc += dt;
        if (Math.random() < 0.5) FX.flame(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.6)), 1, { spread: 0.4, size: 0.35, blue: el === 'blue' });
        if (b.acc >= 0.5) {
          b.acc = 0;
          const d = dps * 0.5;
          f.hp -= d; FX.text(f.pos.clone().setY(f.pos.y + 1.8), Math.round(d) + '', 'fire');
          if (src) src.chi = Math.min(src.maxChi, src.chi + 0.5);
          if (f.hp <= 0 && f.remote) f.hp = 1;
          if (f.hp <= 0) { f.hp = 0; f.die(G.fwd(f.yaw).multiplyScalar(-1), {}); }
        }
      },
    });
  };

  // cone instantâneo
  G.coneHit = (c, range, ang, info) => {
    const o = c.opp;
    const d = tv.copy(o.pos).sub(c.pos); const dy = d.y; d.y = 0;
    const dist = d.length();
    if (dist > range || dy > 3) return false;
    const a = Math.acos(G.clamp(d.normalize().dot(G.fwd(c.yaw)), -1, 1));
    if (a > ang && dist > 1.2) return false;
    return G.hit(o, Object.assign({ src: c, dir: d.clone() }, info));
  };

  // ---------------- Entidades ----------------
  // Projétil (sobe do chão, espera, voa)
  G.Proj = class {
    constructor(o) {
      Object.assign(this, { r: 0.4, dmg: 40, kb: 6, up: 1, grav: 0, life: 4, home: 0, pierce: false, bounce: 0, el: 'earth', phase: 'fly', spd: 22, lead: 0.25, ang: 0, yOff: 0, clash: true, spinV: new T.Vector3(G.rand(-8, 8), G.rand(-8, 8), G.rand(-8, 8)) }, o);
      this.pos = this.pos || this.mesh.position.clone();
      this.vel = this.vel || new T.Vector3();
      this.hitSet = new Set();
      if (this.phase === 'rise') { this.start = this.pos.clone(); this.mesh.position.copy(this.start); }
      this.mesh.position.copy(this.pos);
    }
    launch() {
      const o = this.owner.opp;
      const aim = o.pos.clone(); aim.y += 1.0 + this.yOff;
      aim.addScaledVector(o.vel, this.lead * Math.min(1, this.pos.distanceTo(aim) / 15));
      if (this.aimPoint) aim.copy(this.aimPoint);
      if (G.smokeMiss) G.smokeMiss(this.owner, aim);
      const d = aim.clone().sub(this.pos);
      if (this.ang) d.applyAxisAngle(new T.Vector3(0, 1, 0), this.ang);
      if (this.grav > 0) {
        const h = Math.hypot(d.x, d.z), tt = Math.max(0.3, h / this.spd);
        this.vel.set(d.x / tt, (d.y + 0.5 * this.grav * tt * tt) / tt, d.z / tt);
      } else this.vel.copy(d.normalize().multiplyScalar(this.spd));
      this.phase = 'fly';
      if (this.onLaunch) this.onLaunch(this);
      G.SFX.play(SFXEL[this.el] || 'rock', 0.6);
    }
    update(dt, w) {
      this.t += dt;
      const m = this.mesh;
      if (this.phase === 'rise') {
        const k = Math.min(1, this.t / this.riseT);
        this.pos.lerpVectors(this.start, this.hold, G.E.back(k));
        if (Math.random() < 0.5) FX.dust(tv.set(this.start.x, 0, this.start.z), 1, { spread: 0.8, size: 0.5 });
        if (k >= 1) { this.phase = 'hold'; this.ht = this.holdT || 0; }
      } else if (this.phase === 'hold') {
        this.ht -= dt;
        if (this.follow) { // acompanha o conjurador
          const f = this.owner; tv.copy(this.follow).applyAxisAngle(new T.Vector3(0, 1, 0), f.yaw).add(f.pos); this.pos.lerp(tv, 1 - Math.exp(-18 * dt));
        }
        this.pos.y += Math.sin(this.t * 14) * 0.004;
        if (this.ht <= 0) this.launch();
      } else {
        this.life -= dt;
        const o = this.owner.opp;
        if (this.owner.steering) { G.Gesture.turn(this.vel, this.owner.steer, 3.5, dt); this.home = 0; this.owner.ctrlUse(this.pos); }
        if (this.home > 0 && o && !(G.lapseVeiled && G.lapseVeiled(o))) {
          tv.copy(o.pos); tv.y += 1;
          tv.sub(this.pos).normalize().multiplyScalar(this.vel.length());
          this.vel.lerp(tv, Math.min(1, this.home * dt));
        }
        this.vel.y -= this.grav * dt;
        if (this.accel) this.vel.multiplyScalar(1 + this.accel * dt);
        this.pos.addScaledVector(this.vel, dt);
        if (this.trail) this.trail(this, dt);
        // reflexo
        if (o && o.buffs.reflect && !this.reflected && G.bodyDist(o, this.pos) < 1.4) {
          this.reflected = true; this.owner = o; this.vel.multiplyScalar(-1.15); this.hitSet.clear();
          FX.ring(this.pos.clone(), 0.3, 1.6, 0.3, { vertical: this.vel }); G.SFX.play('gust');
          return true;
        }
        if (o && !this.hitSet.has(o) && G.bodyDist(o, this.pos) < this.r + 0.42) {
          this.hitSet.add(o);
          const vd = this.vel.clone().setY(0);
          const res = G.hit(o, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, dir: vd.lengthSq() > 0.01 ? vd : null, heavy: this.heavy, stun: this.stun, el: this.el, ub: this.ub, pos: this.pos.clone(), burn: this.burn, chill: this.chill });
          if (this.onHit) this.onHit(this, o, res);
          if (!this.pierce || res === 'block' || res === 'parry') return this.die();
        }
        for (const s of w.solids) if (s !== this.ignore && s.owner !== this.owner && G.solidHit(s, this.pos, this.r)) { s.damage(this.dmg, this); return this.die(); }
        if (this.clash) for (const e of w.ents) {
          if (e !== this && e instanceof G.Proj && e.phase === 'fly' && e.clash && e.owner !== this.owner && !e.dead && e.pos.distanceTo(this.pos) < e.r + this.r) {
            const big = this.r >= e.r * 1.6 && this.el === 'earth';
            e.die(); if (!big) return this.die();
          }
        }
        if (this.pos.y < this.r * 0.5) {
          if (this.bounce > 0) { this.bounce--; this.pos.y = this.r * 0.5; this.vel.y = Math.abs(this.vel.y) * 0.55 + 2; FX.dust(this.pos, 4); G.SFX.play('rock', 0.4); }
          else return this.die();
        }
        if (this.life <= 0 || Math.hypot(this.pos.x, this.pos.z) > ARENA_R + 6) return this.die();
      }
      m.position.copy(this.pos);
      m.rotation.x += this.spinV.x * dt; m.rotation.y += this.spinV.y * dt; m.rotation.z += this.spinV.z * dt;
      if (this.vis) this.vis(this, dt);
      return true;
    }
    die() {
      if (this.dead) return false;
      this.dead = true;
      if (this.onDie) this.onDie(this);
      else if (this.el === 'fire' || this.el === 'water') { FX.elBurst(this.el, this.pos, 6 + Math.round(this.r * 10), { spread: 1 + this.r }); FX.flash(this.pos, FX.elCol(this.el), 0.6 + this.r, 0.15); G.SFX.play(SFXEL[this.el], 0.5); }
      else if (this.el === 'smoke') { FX.smoke(this.pos, 8 + Math.round(this.r * 10), { spread: 1 + this.r, size: 0.7 }); G.SFX.play('poof', 0.5); }
      else if (this.el === 'air') { FX.wind(this.pos, 14, { spread: 4, size: 0.45 }); FX.ring(this.pos.clone(), 0.2, 1.6 * Math.max(0.6, this.r), 0.3, { vertical: G.v3(0, 1, 0).add(this.vel.clone().normalize()) }); }
      else { FX.debris(this.pos, 4 + Math.round(this.r * 6), { speed: 5, size: Math.max(0.6, this.r * 1.6) }); FX.dust(this.pos, 6, { spread: 1.5 }); G.SFX.play('crack', 0.6); }
      return false;
    }
  };

  // Área contínua (tornados, vórtices, areia)
  G.Area = class {
    constructor(o) {
      Object.assign(this, { r: 2, h: 3, dur: 2, tickT: 0.3, dmg: 10, pull: 0, lift: 0, push: 0, slow: 0, el: 'air', acc: 0 }, o);
      this.pos = this.pos.clone(); this.vel = this.vel || null;
    }
    update(dt, w) {
      this.t += dt;
      if (this.follow) this.pos.copy(this.follow.pos).setY(0);
      else if (this.owner.steering && this.dur > 0.6) {
        const S = this.owner.steer;
        if (this.vel) { G.Gesture.turn(this.vel, S, 4, dt); this.home = 0; }
        else { this.pos.addScaledVector(S, 4.5 * dt); const rr = Math.hypot(this.pos.x, this.pos.z); if (rr > ARENA_R - 1) this.pos.multiplyScalar((ARENA_R - 1) / rr); }
        this.ctrlPull = this.pull && S.dot(this.owner.fwdV) < -0.5 ? 1.7 : 1;
        this.owner.ctrlUse(tv.copy(this.pos).setY(1.2));
      } else this.ctrlPull = 1;
      if (this.vel) {
        if (this.home && this.owner.opp) { tv.copy(this.owner.opp.pos).sub(this.pos).setY(0).normalize().multiplyScalar(this.vel.length()); this.vel.lerp(tv, Math.min(1, this.home * dt)); }
        this.pos.addScaledVector(this.vel, dt);
        if (Math.hypot(this.pos.x, this.pos.z) > ARENA_R) return false;
        for (const s of w.solids) if (s.owner !== this.owner && G.solidHit(s, tv.copy(this.pos).setY(0.5), this.r * 0.5)) { s.damage(this.dmg * 2, this); if (this.breakOnSolid) return false; }
      }
      const o = this.owner.opp;
      if (o && o.state !== 'dead' && !o.hidden) {
        const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d < this.r && o.pos.y < this.pos.y + this.h && o.inv <= 0) {
          const blocking = o.state === 'block';
          const f = blocking ? 0.3 : 1;
          if (this.pull) { const pf = this.pull * (this.ctrlPull || 1); o.vel.x += (dx / (d || 1)) * pf * dt * f * 8; o.vel.z += (dz / (d || 1)) * pf * dt * f * 8; }
          if (this.push) { o.vel.x -= (dx / (d || 1)) * this.push * dt * f * 8; o.vel.z -= (dz / (d || 1)) * this.push * dt * f * 8; }
          if (this.lift && !blocking) { o.vel.y = Math.max(o.vel.y, this.lift); o.grounded = false; }
          if (this.slow) o.slowT = Math.max(o.slowT, 0.3);
          if (this.blind) { o.blindT = Math.max(o.blindT || 0, 0.3); if (this.el === 'smoke') o.sblindT = Math.max(o.sblindT || 0, 0.4); }
          if (this.root && !blocking) o.rootT = Math.max(o.rootT, 0.2);
          this.acc -= dt;
          if (this.acc <= 0) {
            this.acc = this.tickT;
            G.hit(o, { src: this.owner, dmg: this.dmg, kb: this.kb || 0.5, up: 0, stun: this.stun || 0.15, minor: !this.major, el: this.el, dir: tv2.set(-dx, 0, -dz).clone() });
            if (this.onTick) this.onTick(this, o);
          }
        }
      }
      if (this.vis) this.vis(this, dt);
      if (this.t >= this.dur) { if (this.onEnd) this.onEnd(this); return false; }
      return true;
    }
    cleanup() { if (this.meshes) for (const m of this.meshes) { G.W.scene.remove(m); G.disposeObj(m); } }
  };

  // Onda de choque em anel
  G.Ring = class {
    constructor(o) { Object.assign(this, { r0: 0.5, r1: 7, spd: 16, w: 1.0, dmg: 40, kb: 6, up: 3, ground: true, el: 'earth' }, o); this.done = false; }
    update(dt) {
      this.t += dt;
      const r = this.r0 + this.spd * this.t;
      const o = this.owner.opp;
      if (!this.done && o) {
        const d = Math.hypot(o.pos.x - this.c.x, o.pos.z - this.c.z);
        if (Math.abs(d - r) < this.w + 0.3 && (!this.ground || o.pos.y < 0.7)) {
          this.done = true;
          G.hit(o, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, stun: this.stun, heavy: this.heavy, el: this.el, dir: tv.copy(o.pos).sub(this.c).setY(0).clone(), ub: this.ub });
        }
      }
      if (this.vis) this.vis(this, r, dt);
      return r < this.r1;
    }
  };

  // Sólido (muros, colunas, espinhos)
  G.Solid = class {
    constructor(o) {
      Object.assign(this, { solid: true, hp: 150, life: 5, riseT: 0.16, round: false, yaw: 0, hx: 1, hz: 0.3, h: 2, el: 'earth' }, o);
      this.pos = this.pos.clone(); this.top = -this.h; this.base = this.pos.y || 0;
      this.mesh.position.set(this.pos.x, -this.h, this.pos.z); this.mesh.rotation.y = this.yaw;
      this.hitDone = false; this.shk = 0;
    }
    update(dt, w) {
      this.t += dt;
      let y;
      if (this.t < this.riseT) y = G.lerp(-this.h, 0, G.E.back(this.t / this.riseT));
      else if (this.t > this.life) { const k = (this.t - this.life) / 0.5; y = G.lerp(0, -this.h, G.E.in(Math.min(1, k))); if (k >= 1) return false; this.solid = false; }
      else y = 0;
      if (this.pushable && !this.vel && !this.dead && this.t > this.riseT && this.owner.steering) {
        const d = tv.copy(this.pos).sub(this.owner.pos).setY(0);
        if (d.length() < (this.pushR || 9) && this.owner.steer.dot(d.normalize()) > 0.6) {
          this.vel = d.clone().multiplyScalar(this.onPush ? 18 : 16); this.pushDmg = this.pushDmg || 60; this.pushKb = 15; this.life = Math.max(this.life, this.t + 2.5);
          this.owner.chi = Math.max(0, this.owner.chi - 6); G.SFX.play('rumble'); FX.dust(this.pos, 10, { spread: 1.5 });
          if (this.onPush) this.onPush(this);
        }
      }
      if (this.vel) {
        this.pos.addScaledVector(this.vel, dt);
        if (Math.random() < 0.6) FX.dust(tv.set(this.pos.x, 0, this.pos.z), 1, { spread: 1, size: 0.7 });
        const o = this.owner.opp;
        if (o && !this.hitDone && G.solidHit(this, tv.copy(o.pos).setY(0.8), 0.45)) {
          this.hitDone = true;
          G.hit(o, { src: this.owner, dmg: this.pushDmg || 60, kb: this.pushKb || 14, up: 4, heavy: true, dir: this.vel.clone(), el: 'earth' });
          this.shatter(); return false;
        }
        for (const s of w.solids) if (s !== this && s.owner !== this.owner && s.solid && G.solidHit(s, this.pos.clone().setY(1), this.hx * 0.6)) { s.damage(200, this); this.shatter(); return false; }
        if (Math.hypot(this.pos.x, this.pos.z) > ARENA_R + 1) { this.shatter(); return false; }
      }
      // checagem de erupção (dano ao subir)
      if (this.eruptDmg && !this.hitDone && !(this.shared && this.shared.hit) && this.t < this.riseT + 0.05) {
        const o = this.owner.opp;
        if (o && G.solidHit(this, tv.copy(o.pos).setY(0.3), 0.5)) {
          this.hitDone = true; if (this.shared) this.shared.hit = true;
          G.hit(o, { src: this.owner, dmg: this.eruptDmg, kb: this.eruptKb || 2, up: this.eruptUp || 11, heavy: this.eruptUp > 7, el: 'earth', dir: tv.copy(o.pos).sub(this.owner.pos).setY(0).clone(), ub: this.ub });
          if (this.eruptUp > 7) { o.pos.y = Math.max(o.pos.y, 0.3); }
        }
      }
      this.top = y + this.h;
      if (this.shk > 0) { this.shk -= dt; y += 0; this.mesh.position.x = this.pos.x + G.rand(-0.06, 0.06); this.mesh.position.z = this.pos.z + G.rand(-0.06, 0.06); }
      else { this.mesh.position.x = this.pos.x; this.mesh.position.z = this.pos.z; }
      this.mesh.position.y = y;
      if (this.vis) this.vis(this, dt);
      return !this.dead;
    }
    damage(d, src) {
      this.hp -= d; this.shk = 0.15;
      FX.debris(tv.set(this.pos.x, Math.max(0.5, this.top * 0.6), this.pos.z), 3, { speed: 4 });
      G.SFX.play('crack', 0.5);
      if (this.hp <= 0) this.shatter();
    }
    shatter() {
      if (this.dead) return;
      this.dead = true; this.solid = false;
      const n = Math.min(14, 4 + Math.round(this.hx * this.h * 2));
      for (let i = 0; i < 3; i++) FX.debris(tv.set(this.pos.x, this.top * (0.3 + i * 0.3), this.pos.z), Math.ceil(n / 3), { speed: 6, size: 1.2 });
      FX.dust(tv.set(this.pos.x, 0.3, this.pos.z), 12, { spread: 2 });
      G.SFX.play('rock');
    }
  };

  // ---------------- Clipes genéricos ----------------
  G.initClips = () => {
    const C = (G.CLIPS = {});
    C.hitLight = G.makeClip([[0, 'hitLight', 'snap'], [0.12, 'hitLight'], [0.35, 'neutral', 'sine']], { out: 0.2 });
    C.hitHeavy = G.makeClip([[0, 'hitHeavy', 'snap'], [0.2, 'hitHeavy'], [0.55, 'neutral', 'sine']], { out: 0.2 });
    C.knockAir = G.makeClip([[0, 'airborneHit', 'snap'], [0.4, 'tuck'], [0.8, 'airborneHit']], { noLock: true, loop: true });
    C.lie = G.makeClip([[0, 'lying', 'out'], [0.55, 'lying'], [0.8, 'getUp', 'io'], [1.15, 'neutral', 'back']], { out: 0.2 });
    C.dead = G.makeClip([[0, 'lying', 'out'], [5, 'lying']], {});
    // dash pra frente: agacha, mergulha esticado, rola encolhido e levanta com a mão no chão
    C.dodgeF = G.makeClip([[0, 'dashCrouch', 'snap'], [0.05, 'dashDive', 'out'], [0.12, 'tuck', 'io'], [0.27, 'tuck'], [0.33, 'dashLand', 'out'], [0.46, 'neutral', 'sine']], { flip: [[0.07, 0.31, 1]], lift: [[0, 0], [0.08, 0.45], [0.2, 0.55], [0.31, 0]], noLock: true });
    // dash lateral, 2 variações que se alternam (L = pro lado esquerdo do lutador, R = espelhado):
    //  rolamento: se joga de lado, rola encolhido rente ao chão e levanta agachado
    //  mortal: carrega, salta e dá um mortal lateral encolhido, cai com a mão no chão
    const sideClips = (m, sg) => ({
      roll: G.makeClip([[0, m + 'sRollPush', 'snap'], [0.07, 'tuck', 'out'], [0.24, 'tuck'], [0.33, m + 'sRollUp', 'out'], [0.46, 'neutral', 'sine']], { roll: [[0.05, 0.31, sg]], lift: [[0, 0], [0.06, -0.12], [0.13, -0.42], [0.23, -0.42], [0.31, 0]], noLock: true }),
      flip: G.makeClip([[0, m + 'sFlipLoad', 'snap'], [0.06, m + 'sFlipOpen', 'out'], [0.11, 'tuck', 'io'], [0.26, 'tuck'], [0.33, m + 'dashLand', 'out'], [0.46, 'neutral', 'sine']], { roll: [[0.06, 0.31, sg]], lift: [[0, 0], [0.08, 0.4], [0.19, 0.6], [0.31, 0]], noLock: true }),
    });
    C.dodgeSL = sideClips('', -1); C.dodgeSR = sideClips('~', 1);
    // dash pra trás: mortal de costas com preparação e aterrissagem baixa
    C.dodgeB = G.makeClip([[0, 'dashCrouch', 'snap'], [0.06, 'dashDive', 'out'], [0.12, 'tuck', 'io'], [0.26, 'tuck'], [0.33, 'dashLand', 'out'], [0.46, 'neutral', 'sine']], { flip: [[0.06, 0.32, -1]], lift: [[0, 0], [0.1, 0.7], [0.22, 0.6], [0.32, 0]], noLock: true });
    C.flipJump = G.makeClip([[0, 'tuck', 'out'], [0.35, 'tuck'], [0.5, 'aGlide']], { flip: [[0, 0.45, 1]], noLock: true });
    C.victoryE = G.makeClip([[0, 'eFlex', 'back'], [0.6, 'eFlex'], [1.0, 'victory', 'back'], [3, 'victory']], {});
    C.victoryA = G.makeClip([[0, 'aMeditate', 'io'], [0.8, 'bow', 'io'], [1.6, 'aArmsUp', 'back'], [3, 'aArmsUp']], { spin: [[0.8, 1.6, 1]] });
    C.stagger = G.makeClip([[0, 'hitHeavy', 'snap'], [0.4, 'hitHeavy'], [0.9, 'neutral']], {});
    C.taunt = G.makeClip([[0, 'bow', 'io'], [0.6, 'bow'], [1.0, 'neutral']], {});
  };

  G.compileMove = (m, el) => {
    m.el = el;
    if (!m.basic && m.cd && !m._cdDone) { m._cdDone = true; m.cd = Math.round(m.cd * (G.CDMULT[el] || 1.4) * 10) / 10; }
    // dobras que não deslocam o corpo podem ser lançadas andando (só o tronco anima, as pernas continuam correndo)
    const evs = (m.ev || []).map((e) => e[1]);
    const bodyMove = m.fwd || m.flip || m.lift || m.noLock || m.type === 'mob' || evs.some((t) => ['dash', 'leap', 'recoil', 'flurry', 'vacuum', 'phantom', 'blink', 'swap', 'shadowFlurry', 'standToss', 'zip', 'swing', 'hop', 'diveKick', 'pairPull', 'swingCombo', 'sling', 'lapseSkip', 'hvBlitz', 'hvBlink', 'hvDrop', 'hvEnd', 'umSwap', 'umStep', 'umDive', 'umLeap', 'umDecoy'].includes(t));
    if (!bodyMove) { if (m.mob == null) { m.mob = m.sup ? 0.35 : m.basic ? 0.45 : 0.7; if (m.track == null) m.track = 10; } m.upper = true; }
    m.clip = G.makeClip(m.a, { spin: m.spin, flip: m.flip, lift: m.lift, noLock: m.noLock, upper: m.upper, fade: m.fade || 0.07, out: 0.2 });
    m.dur = m.dur || m.clip.dur;
    m.rec = m.rec || m.dur * 0.82;
    m.ev = (m.ev || []).slice().sort((a, b) => a[0] - b[0]);
    const AIM = {
      pillar: (p) => ['target', 'random', undefined].includes(p.pattern) || (p.pattern === 'ring' && p.center !== 'self'),
      quake: (p) => p.at === 'target', tornado: (p) => p.at === 'target', vortex: (p) => p.at !== 'self', wall: (p) => p.at === 'target',
      uplift: () => true, downdraft: () => true, trap: () => true, meteor: () => true, quicksand: () => true,
      zone: (p) => !p.follow && p.at !== 'self' && p.at !== 'front', skyfall: () => true, geyser: (p) => p.at !== 'self', freeze: () => true,
      icespike: (p) => ['target', 'random', undefined].includes(p.pattern), eRing: (p) => p.at === 'target',
      webTrap: (p) => !p.ring && p.at !== 'self' && p.at !== 'front',
      fNova: (p) => p.at !== 'self' && p.at !== 'front', fColossus: (p) => p.at !== 'self' && p.at !== 'front', fDust: (p) => p.at !== 'self', fCocoon: (p) => p.at !== 'self', fGaze: () => true,
    };
    m.aimable = m.ev.some((e) => AIM[e[1]] && AIM[e[1]](e[2] || {}));
    G.MOVES[m.id] = m;
    return m;
  };

  G.seenPos = (f, o) => (G.lapseVeiled && G.lapseVeiled(o) && f.ai && f.ai.ghost ? f.ai.ghost : o.pos);

  // ---------------- Lutador ----------------
  const LOOK = {
    earth: { skin: 0xd5a479, robe: 0x4f7a3a, trim: 0xc9a24a, pants: 0x5b4630, hair: 0x2a1c12, style: 'earth' },
    air: { skin: 0xe6bf98, robe: 0xe8e2d0, trim: 0x2f9db3, pants: 0x7d97a5, hair: 0x3b2a1e, style: 'air' },
    earth2: { skin: 0xc28d63, robe: 0x7a5a2e, trim: 0x6fae3c, pants: 0x3e3326, hair: 0x111111, style: 'earth' },
    air2: { skin: 0xd9ab83, robe: 0xd7e7ec, trim: 0xd98a2b, pants: 0x5f7380, hair: 0x6b4a2a, style: 'air' },
    fire: { skin: 0xe2b48c, robe: 0x9a1f18, trim: 0xe0a23a, pants: 0x2c1a16, hair: 0x14100c, style: 'fire' },
    fire2: { skin: 0xc99a72, robe: 0x5a1a14, trim: 0xff6a2a, pants: 0x1c1412, hair: 0x2a1a10, style: 'fire' },
    water: { skin: 0xc8946a, robe: 0x2a5f9e, trim: 0xd8eef8, pants: 0x1e3550, hair: 0x2a1a12, fur: 0xf1e8d4, boot: 0x6b4e36, style: 'water' },
    water2: { skin: 0xdcae86, robe: 0x1d7a86, trim: 0xa8e0ff, pants: 0x173a40, hair: 0x101010, fur: 0xc9ced3, boot: 0x4a3d33, style: 'water' },
    smoke: { skin: 0xd2a983, robe: 0x3a3742, trim: 0x9b8cd8, pants: 0x24222a, hair: 0x0e0c10, style: 'smoke' },
    smoke2: { skin: 0xb98a64, robe: 0x5a5560, trim: 0xd8c8a0, pants: 0x2e2a30, hair: 0x6a6a70, style: 'smoke' },
    star: { skin: 0xd8a882, robe: 0x1d2333, trim: 0xd9a83a, pants: 0x191c26, hair: 0x101014, style: 'star' },
    star2: { skin: 0xc49470, robe: 0x3b2c4a, trim: 0xb8bccb, pants: 0x241c2c, hair: 0x2a1a10, style: 'star' },
    // teia: traje inteiro pintado no corpo (rig.js webSuit): skin = cor principal com a teia em relevo, trim = painéis laterais,
    // pants = calça, line = cor das linhas da teia (2: traje preto de painéis brancos e linhas cinza)
    web: { skin: 0xb81c24, robe: 0xb81c24, trim: 0x1c2f78, pants: 0x1c2f78, hair: 0x141414, line: 0x2a0508, style: 'web' },
    web2: { skin: 0x1a1a22, robe: 0x1a1a22, trim: 0xe8e8f0, pants: 0x22222c, hair: 0x101010, line: 0x5a5a68, style: 'web' },
    // lapso: casaco escuro aberto, detalhes verdes e cabelo rosado comprido (2: casaco carmesim e cabelo prateado)
    lapse: { skin: 0xe0b090, robe: 0x2c2433, trim: 0x8ac43a, pants: 0x4a2a3a, hair: 0xe890b8, style: 'lapse' },
    lapse2: { skin: 0xc89a72, robe: 0x6a1424, trim: 0xd9c070, pants: 0x2a1a1a, hair: 0xd8d0c8, style: 'lapse' },
    // céu: batina preta de gola branca e cabelo branco curto (2: batina branca com detalhes verdes e cabelo escuro)
    heaven: { skin: 0x8a5a3c, robe: 0x1c1c24, trim: 0xf0ece0, pants: 0x1c1c24, hair: 0xe8e8e8, style: 'heaven' },
    umbra: { skin: 0xd2b4a0, robe: 0x241c33, trim: 0x7a3cff, pants: 0x1a1524, hair: 0x0b090f, band: 0xd9d5d8, band2: 0x55398a, stain: 0x452a72, eye: 0x8a3cff, style: 'umbra' },
    umbra2: { skin: 0xb48c74, robe: 0x331726, trim: 0xd0305e, pants: 0x1f121a, hair: 0x0b090f, band: 0x75697a, band2: 0x8a2448, stain: 0x2a1420, eye: 0xff3a5a, style: 'umbra' },
    weather: { skin: 0xc89a78, robe: 0x2c3e5c, trim: 0x9ad0ff, pants: 0x1c2638, hair: 0xe8e8f0, style: 'air' },
    weather2: { skin: 0x9a6a4a, robe: 0x5a6a7a, trim: 0xf2d84a, pants: 0x2a3038, hair: 0x1a1a1a, style: 'air' },
    causa: { skin: 0xd8b08c, robe: 0xeeeae2, trim: 0x3a3a48, pants: 0x2a2a34, hair: 0x8a8a90, style: 'heaven' },
    causa2: { skin: 0xb08060, robe: 0x2a2430, trim: 0xc8283a, pants: 0x1a1620, hair: 0x2a1a10, style: 'heaven' },
    volt: { skin: 0xd8a882, robe: 0x1a2236, trim: 0xffd84a, pants: 0x141a28, hair: 0xf4e8a0, style: 'air' },
    volt2: { skin: 0xb08060, robe: 0xe8eef8, trim: 0x3aa8ff, pants: 0x2a3446, hair: 0x101418, style: 'air' },
    heaven2: { skin: 0xc09070, robe: 0xeeeae0, trim: 0x2a7a4a, pants: 0xd8d4c8, hair: 0x2a2a2a, style: 'heaven' },
  };
  G.LOOK = LOOK;

  G.Fighter = class {
    constructor(world, el, opt = {}) {
      this.w = world; this.el = el; this.isP = !!opt.player; this.name = opt.name || G.ELN[el]; this.tempo = G.TEMPO[el] || 1;
      this.rig = new G.Rig(LOOK[opt.look || el]);
      this.anim = new G.Animator(this.rig, el);
      world.scene.add(this.rig.root); world.scene.add(this.rig.fxGroup);
      this.pos = new T.Vector3(); this.vel = new T.Vector3(); this.yaw = 0;
      this.maxHp = 1000; this.maxChi = 100;
      this.deck = opt.deck || [];
      this.inp = { mx: 0, mz: 0, jump: false, dodge: false, block: false, atk: false, cast: -1, perfect: false };
      this.steer = new T.Vector3(); this.steerOn = false; this.aim = null; this.perfectUntil = 0; this.ctrlPt = null;
      this.reset();
      // sombra simples
      const sh = new T.Mesh(new T.CircleGeometry(0.45, 20), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; this.shadow = sh; world.scene.add(sh);
      world.fighters.push(this);
    }
    reset(pos, yaw) {
      if (this.buffs) for (const k in this.buffs) { const b = this.buffs[k]; if (b.end) { try { b.end(this, b); } catch (e) {} } }
      this.hp = this.maxHp; this.chi = 40; this.cds = {}; this.buffs = {};
      this.state = 'free'; this.move = null; this.mt = 0; this.evi = 0;
      this.stun = 0; this.inv = 0; this.downT = 0; this.gcd = 0; this.combo = -1; this.comboT = 0;
      this.blockT = 0; this.jumps = 0; this.grounded = true; this.hidden = false; this.slowT = 0; this.rootT = 0; this.blindT = 0;
      this.dash = null; this.rmPrev = 0; this.landed = true; this.floatT = 0;
      this.vel.set(0, 0, 0);
      if (pos) this.pos.copy(pos);
      if (yaw != null) this.yaw = yaw;
      this.rig.setVisible(true); this.rig.tint(0, 0); this.rig.setFade && this.rig.setFade(1); this.fadeA = 1; this.sblindT = 0; this.wblindUntil = 0; this.lblindUntil = 0;
      this.anim.stop(0); this.anim.yawOff = 0;
      this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw;
      this.rig.resetChains();
      for (const k in this.buffMeshes || {}) this.w.scene.remove(this.buffMeshes[k]);
      this.buffMeshes = {};
    }
    get fwdV() { return G.fwd(this.yaw); }
    get rightV() { return G.right(this.yaw); }
    handPos(s = 'R') {
      if (s === 'C') return this.pos.clone().add(this.fwdV.multiplyScalar(0.5)).setY(this.pos.y + 1.2);
      return this.rig.jointPos('hand' + s);
    }
    front(d = 1, y = 1.1, side = 0) { return this.pos.clone().add(this.fwdV.multiplyScalar(d)).add(this.rightV.multiplyScalar(side)).setY(this.pos.y + y); }
    get steering() { return (this.isP || this.remote || this.pad) && this.steerOn && this.chi > 0.5 && this.state !== 'dead'; }
    ctrlUse(pt) { this.ctrlPt = pt.clone ? pt.clone() : pt; }
    aimPos(lead = 0.25) { if (this.aim) return this.aim.clone(); const o = this.opp; const a = o.pos.clone().addScaledVector(o.vel, lead).setY(Math.max(0, o.pos.y)); if (G.smokeMiss) G.smokeMiss(this, a, true); return a; }
    distOpp() { return Math.hypot(this.opp.pos.x - this.pos.x, this.opp.pos.z - this.pos.z); }
    canAct() {
      if (this.state === 'free') return true;
      if (this.state === 'move' && this.mt >= this.recT() && !(this.gcd > 0 && !this.move.basic)) return true;
      return false;
    }
    recT(m = this.move) { return m ? (this.buffs.rbFlow ? m.rec * 0.55 : m.rec) : 0; } // borracha: cancelamento elástico encurta a recuperação
    ready(id) {
      const m = G.MOVES[id];
      return m && !(this.cds[id] > 0) && this.chi >= m.cost;
    }
    cast(slot, perfect) {
      const id = this.deck[slot];
      const m = G.MOVES[id];
      if (!m) return false;
      if (!this.canAct()) return false;
      if (this.cds[id] > 0) return false;
      if (this.gcd > 0) return false;
      if (this.chi < m.cost) { if (this.isP) { FX.text(this.pos.clone().setY(this.pos.y + 2.3), 'sem chi', 'miss'); } return false; }
      this.chi -= m.cost; this.cds[id] = m.cd; this.bufCast = null;
      this.startMove(m);
      this.gcd = (m.gcdT || m.dur) / this.tempo + (G.GAP[this.el] || 0.6);
      if (this.buffs.rbFlow) this.gcd *= 0.4; // borracha: cancelamento elástico emenda uma dobra na outra
      if (perfect) { this.perfectUntil = G.W.time + m.dur + 2.5; G.Gesture.perfectFx(this, m.dur + 0.3); }
      if (G.Net) G.Net.act(this, 'cast', { s: slot, pf: perfect ? 1 : 0 });
      return true;
    }
    // online: repete no lutador do amigo uma ação que já aconteceu no PC dele
    netAct(k, d) {
      if (this.state === 'dead' || this.state === 'win') return;
      const unstick = () => { if (this.state !== 'move') { this.state = 'free'; this.stun = 0; } };
      if (k === 'cast') {
        const m = G.MOVES[this.deck[d.s]];
        if (!m) return;
        unstick();
        this.chi = Math.max(0, this.chi - m.cost); this.cds[m.id] = m.cd;
        this.startMove(m);
        this.gcd = (m.gcdT || m.dur) / this.tempo + (G.GAP[this.el] || 0.6);
        if (d.pf) { this.perfectUntil = G.W.time + m.dur + 2.5; G.Gesture.perfectFx(this, m.dur + 0.3); }
      } else if (k === 'atk') {
        const chain = G.BASIC[this.el], m = chain[d.c] || chain[0];
        unstick();
        this.combo = chain.indexOf(m); this.startMove(m); this.comboT = m.dur + 0.35;
      } else if (k === 'jump') { unstick(); this.endMove(true); this.doJump(); }
      else if (k === 'dodge') { unstick(); this.endMove(true); this.doDodge(d.x || 0, d.z || 0, d.v); }
    }
    basic() {
      if (!this.canAct() && !(this.state === 'move' && this.move.basic && this.mt > (this.move.chainT || this.move.dur * 0.55))) return;
      const chain = G.BASIC[this.el];
      this.combo = this.comboT > 0 ? (this.combo + 1) % chain.length : 0;
      const m = chain[this.combo];
      this.startMove(m);
      this.comboT = m.dur + 0.35;
      if (G.Net) G.Net.act(this, 'atk', { c: this.combo });
    }
    startMove(m) {
      this.endMove(true);
      this.state = 'move'; this.move = m; this.mt = 0; this.evi = 0; this.rmPrev = 0;
      this.holdT = 0; this.holdDone = false; this._hw = null; this._rbFull = false;
      if (G.smokeBreak) G.smokeBreak(this, m); // sair da invisibilidade/névoa ao atacar
      if (this.grounded && !m.mob && !this.dashCast) { this.vel.x *= 0.3; this.vel.z *= 0.3; }
      const o = this.opp; if (o) { const op = G.seenPos(this, o); this.yaw = Math.atan2(op.x - this.pos.x, op.z - this.pos.z); }
      this.anim.play(m.clip, { fade: m.fade || 0.07, speed: this.tempo });
      if ((this.isP || this.remote || this.pad) && m.aimable && o) this.aim = o.pos.clone().addScaledVector(o.vel, 0.3).setY(0);
      if (m.sup) {
        if (this.el !== 'lapse') FX.slowmo(0.3, 0.9); // câmera lenta (tempo parando) é só das outras supremas
        FX.screen({ earth: 'rgba(255,170,60,.5)', air: 'rgba(180,240,255,.6)', fire: 'rgba(255,90,30,.55)', water: 'rgba(60,150,255,.55)', smoke: 'rgba(70,60,90,.65)', star: 'rgba(140,90,240,.6)', web: 'rgba(220,40,50,.55)', lapse: 'rgba(200,20,50,.65)', heaven: 'rgba(230,255,240,.7)', umbra: 'rgba(40,10,70,.75)', weather: 'rgba(200,225,255,.65)', causa: 'rgba(120,20,30,.6)', volt: 'rgba(255,240,120,.55)', omni: 'rgba(60,255,110,.55)', rubber: 'rgba(255,130,170,.5)', arqueiro: 'rgba(150,210,255,.55)', papel: 'rgba(250,245,232,.4)', portoes: 'rgba(90,230,110,.45)' }[this.el], 0.6);
        G.SFX.play('super'); if (G.Cam) G.Cam.focus(this, 1.0);
      }
      if (G.UI && !m.basic) G.UI.callout(this, m);
    }
    endMove(silent) {
      if (this.state === 'move' && this.move && this.move.onEnd) this.move.onEnd(this);
      if (this.dash) this.dash = null;
      if (this.aim) { this.aim = null; if (this.isP) G.Gesture.aimMarker(null); }
      if (this.hidden) { this.hidden = false; this.rig.setVisible(true); }
      if (this.state === 'move') { this.state = 'free'; this.move = null; if (!silent) this.anim.stop(0.2); }
    }
    stagger(t) {
      if (this.buffs.armor) return;
      this.endMove(true); this.state = 'hit'; this.stun = t; this.anim.play(G.CLIPS.stagger);
      FX.text(this.pos.clone().setY(this.pos.y + 2.2), 'atordoado', 'miss');
    }
    knockdown(dir, kb, up) {
      this.state = 'down'; this.landed = false; this.downT = 99;
      this.vel.set(dir.x * Math.max(kb, 5), Math.max(up, 5), dir.z * Math.max(kb, 5));
      this.grounded = false; this.pos.y = Math.max(this.pos.y, 0.05);
      this.yaw = Math.atan2(-dir.x, -dir.z);
      this.anim.play(G.CLIPS.knockAir, { fade: 0.05 });
    }
    die(dir, o) {
      this.endMove(true);
      this.state = 'dead'; this.landed = false;
      this.vel.set(dir.x * 9, 7, dir.z * 9); this.grounded = false;
      this.yaw = Math.atan2(-dir.x, -dir.z);
      this.anim.play(G.CLIPS.knockAir, { fade: 0.05 });
      FX.slowmo(0.2, 1.4); G.SFX.play('ko'); FX.shake(1);
      if (G.Net) G.Net.myKO(this, dir);
      if (G.onKO) G.onKO(this);
    }
    addBuff(name, t, data = {}) {
      const old = this.buffs[name];
      if (old && old.end) old.end(this);
      this.buffs[name] = Object.assign({ t }, data);
    }
    fire(ev) {
      const fn = G.ARCH[ev[1]];
      if (!fn) { console.warn('arquétipo desconhecido', ev[1]); return; }
      fn(this, ev[2] || {}, this.move);
    }

    update(dt) {
      const inp = this.inp, o = this.opp;
      // guarda o toque por 0,3s: se o lutador ainda estava preso na dobra anterior, solta assim que puder (resposta mais rápida)
      if (inp.cast >= 0) this.bufCast = { s: inp.cast, pf: inp.perfect, t: 0.3 };
      else if (this.bufCast && (this.bufCast.t -= dt) > 0 && (this.state === 'free' || this.state === 'move')) { inp.cast = this.bufCast.s; inp.perfect = this.bufCast.pf; }
      // timers
      this.inv -= dt; this.comboT -= dt; this.gcd -= dt; this.slowT -= dt; this.rootT -= dt; this.blindT -= dt; this.sblindT -= dt;
      for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt;
      for (const k in this.buffs) {
        const b = this.buffs[k]; b.t -= dt;
        if (b.tick) b.tick(this, dt, b);
        if (b.t <= 0) { if (b.end) b.end(this, b); delete this.buffs[k]; }
      }
      if (this.state !== 'dead') this.chi = Math.min(this.maxChi, this.chi + (5.5 + (this.buffs.focus ? 6 : 0)) * dt);
      const op = o ? G.seenPos(this, o) : null; // lapso: quem não enxerga o alvo vira para onde o viu por último
      const toOpp = o ? Math.atan2(op.x - this.pos.x, op.z - this.pos.z) : this.yaw;
      const spdBase = (G.SPD[this.el] || 6.8) * (this.buffs.speed ? this.buffs.speed.mult : 1) * (this._ox && this._ox.spd || 1) * (this.slowT > 0 ? 0.45 : 1);
      let wantX = 0, wantZ = 0;
      const ml = Math.hypot(inp.mx, inp.mz);
      const mdx = ml > 0.01 ? inp.mx / ml : 0, mdz = ml > 0.01 ? inp.mz / ml : 0;

      switch (this.state) {
        case 'free':
          if (this.rootT <= 0) { wantX = mdx * spdBase; wantZ = mdz * spdBase; }
          this.yaw += G.angDiff(this.yaw, toOpp) * Math.min(1, dt * 14);
          if (inp.jump && this.rootT <= 0 && (this.grounded || this.jumps < (this.el === 'air' || this.el === 'web' ? 2 : 1))) this.doJump();
          if (inp.dodge && this.rootT <= 0) this.doDodge(mdx, mdz);
          else if (inp.block && this.grounded) { this.state = 'block'; this.blockT = 0; }
          else if (inp.atk) this.basic();
          else if (inp.cast >= 0) this.cast(inp.cast, inp.perfect);
          break;
        case 'block':
          this.blockT += dt;
          this.yaw += G.angDiff(this.yaw, toOpp) * Math.min(1, dt * 14);
          if (!inp.block) this.state = 'free';
          else if (inp.dodge) { this.state = 'free'; this.doDodge(mdx, mdz); }
          break;
        case 'move': {
          const m = this.move;
          // golpes com "hold": enquanto o botão fica apertado, o golpe congela na puxada (estica mais e chega depois)
          if (m.hold && !this.holdDone && this.mt >= m.hold.at) {
            if (this.holdT < m.hold.max && G.castHeld && G.castHeld(this)) {
              this.holdT += dt; this.anim.speed = 0;
              if (m.onHold) m.onHold(this, dt);
              this.yaw += G.angDiff(this.yaw, toOpp) * Math.min(1, dt * 10);
              if (m.mob && this.rootT <= 0) { wantX = mdx * spdBase * m.mob * 0.5; wantZ = mdz * spdBase * m.mob * 0.5; }
              break;
            }
            this.holdDone = true; this.anim.speed = this.tempo;
          }
          this.mt += dt * this.tempo;
          if (this.aim && o) {
            if (this.steerOn) this.aim.addScaledVector(this.steer, 10 * dt);
            const dx = this.aim.x - o.pos.x, dz = this.aim.z - o.pos.z, dd = Math.hypot(dx, dz);
            if (dd > 6) { this.aim.x = o.pos.x + dx / dd * 6; this.aim.z = o.pos.z + dz / dd * 6; }
            const rr = Math.hypot(this.aim.x, this.aim.z); if (rr > ARENA_R - 0.5) this.aim.multiplyScalar((ARENA_R - 0.5) / rr);
            if (this.isP) G.Gesture.aimMarker(this.aim, this.el);
          }
          while (this.evi < m.ev.length && m.ev[this.evi][0] <= this.mt) {
            const ev = m.ev[this.evi++];
            try { this.fire(ev); } catch (e) { console.error('erro na dobra', m.id, ev, e); }
            if (this.state !== 'move') break;
          }
          if (this.state !== 'move') break;
          if (m.track) this.yaw += G.angDiff(this.yaw, toOpp) * Math.min(1, dt * m.track);
          if (m.fwd) {
            const d = G.curve(m.fwd, this.mt);
            const dd = d - this.rmPrev; this.rmPrev = d;
            this.pos.addScaledVector(this.fwdV, dd);
          }
          if (m.mob && this.rootT <= 0) { wantX = mdx * spdBase * m.mob; wantZ = mdz * spdBase * m.mob; }
          if (this.dash) {
            const D = this.dash; D.t -= dt;
            this.pos.addScaledVector(D.vel, dt);
            if (D.trail) D.trail(this, dt);
            if (D.hit && o && !D.done && G.bodyDist(o, this.pos.clone().setY(this.pos.y + 1)) < (D.r || 1.1)) {
              D.cd = (D.cd || 0) - dt;
              if (!D.multi || D.cd <= 0) {
                D.done = !D.multi; D.cd = 0.13;
                G.hit(o, Object.assign({ src: this, dir: D.vel.clone() }, D.hit));
              }
            }
            if (D.t <= 0) { this.dash = null; if (D.end) D.end(this); }
          }
          if (this.mt >= m.dur) { this.endMove(); break; }
          if (this.mt >= this.recT(m) && (inp.dodge || (inp.cast >= 0 && !(this.gcd > 0)) || (inp.atk && !m.basic) || (ml > 0.5 && (!m.mob || m.flow)) || inp.jump)) {
            this.endMove(true); this.state = 'free'; this.anim.stop(0.15);
            if (inp.dodge) this.doDodge(mdx, mdz); else if (inp.cast >= 0) this.cast(inp.cast, inp.perfect); else if (inp.atk) this.basic(); else if (inp.jump) this.doJump();
          } else if (m.basic && inp.atk && this.mt > (m.chainT || m.dur * 0.55)) this.basic();
          break;
        }
        case 'dodge':
          this.stun -= dt;
          // dá pra soltar o poder no meio do dash: cancela a esquiva e já sai golpeando (mantém o embalo)
          if (inp.cast >= 0 && !(this.gcd > 0)) {
            const st = this.stun; this.state = 'free'; this.dashCast = true;
            const ok = this.cast(inp.cast, inp.perfect);
            this.dashCast = false;
            if (!ok) { this.state = 'dodge'; this.stun = st; }
            break;
          }
          if (this.stun <= 0) this.state = 'free';
          break;
        case 'hit':
          this.stun -= dt;
          this.vel.x = G.damp(this.vel.x, 0, 5, dt); this.vel.z = G.damp(this.vel.z, 0, 5, dt);
          if (this.stun <= 0 && this.grounded) { this.state = 'free'; }
          break;
        case 'down':
        case 'dead':
          if (this.grounded && !this.landed) {
            this.landed = true;
            FX.dust(this.pos, 14, { spread: 1.5 }); G.SFX.play('land'); FX.shake(0.2);
            if (this.state === 'down') { this.anim.play(G.CLIPS.lie, { fade: 0.08 }); this.downT = G.CLIPS.lie.dur; }
            else this.anim.play(G.CLIPS.dead, { fade: 0.08 });
          }
          if (this.grounded) { this.vel.x = G.damp(this.vel.x, 0, 6, dt); this.vel.z = G.damp(this.vel.z, 0, 6, dt); }
          if (this.state === 'down' && this.landed) {
            this.downT -= dt;
            if (this.downT <= 0) { this.state = 'free'; this.inv = 0.45; }
          }
          break;
        case 'win':
          this.vel.x = 0; this.vel.z = 0;
          break;
      }
      // velocidade horizontal
      if (this.state === 'free' || (this.state === 'move' && this.move && !this.dash)) {
        const k = this.grounded ? 12 : 3.5;
        const ax = (wantX - this.vel.x), az = (wantZ - this.vel.z);
        this.vel.x = G.damp(this.vel.x, wantX, k, dt); this.vel.z = G.damp(this.vel.z, wantZ, k, dt);
        this._ax = ax; this._az = az;
      } else if (this.state === 'block') { this.vel.x = G.damp(this.vel.x, 0, 10, dt); this.vel.z = G.damp(this.vel.z, 0, 10, dt); }
      // gravidade
      if (!this.grounded || this.vel.y > 0) {
        let g = 27;
        if (this.vel.y < 0 && this.buffs.float) g = 6;
        if (this.state === 'move' && this.move && this.move.hang && this.mt < this.move.hang) g = 2;
        if (this.dash && this.dash.noGrav) g = 0;
        this.vel.y -= g * dt;
      }
      this.pos.addScaledVector(this.vel, dt);
      // chão
      if (this.pos.y <= 0) {
        if (!this.grounded && this.vel.y < -4 && this.state !== 'down' && this.state !== 'dead') {
          FX.dust(this.pos, 6, { spread: 0.8, size: 0.5 }); G.SFX.play('land', 0.6);
          if (this.onLand) { const f = this.onLand; this.onLand = null; f(this); }
        }
        this.pos.y = 0; if (this.vel.y < 0) this.vel.y = 0;
        this.grounded = true; this.jumps = 0;
      } else this.grounded = false;
      // arena
      const r = Math.hypot(this.pos.x, this.pos.z);
      if (r > ARENA_R) { this.pos.x *= ARENA_R / r; this.pos.z *= ARENA_R / r; }
      // sólidos
      for (const s of this.w.solids) {
        if (!s.solid || this.pos.y > s.top - 0.2) continue;
        tv.copy(this.pos).setY(Math.min(this.pos.y + 0.5, s.top - 0.1));
        if (G.solidHit(s, tv, 0.4)) {
          if (s.round) {
            const dx = this.pos.x - s.pos.x, dz = this.pos.z - s.pos.z, d = Math.hypot(dx, dz) || 1e-3;
            const push = s.hx + 0.41 - d;
            this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push;
          } else {
            const dx = this.pos.x - s.pos.x, dz = this.pos.z - s.pos.z;
            const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
            const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
            const px = s.hx + 0.41 - Math.abs(lx), pz = s.hz + 0.41 - Math.abs(lz);
            if (px < pz) { const sx = Math.sign(lx) * px; this.pos.x += sx * c; this.pos.z += -sx * sn; }
            else { const sz = Math.sign(lz) * pz; this.pos.x += sz * sn; this.pos.z += sz * c; }
          }
        }
      }
      // separação entre lutadores
      if (o && !this.hidden && !o.hidden) {
        const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
        const gap = G.bodyGap ? G.bodyGap(this, o) : 0.85; // aliens grandes do Relógio ocupam mais espaço
        if (d < gap && d > 1e-4 && Math.abs(this.pos.y - o.pos.y) < 1.5) { const p = (gap - d) * 0.5; this.pos.x += (dx / d) * p; this.pos.z += (dz / d) * p; }
      }
      // visual
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw + this.anim.yawOff;
      const hs = Math.hypot(this.vel.x, this.vel.z);
      const fw = this.fwdV, rt = this.rightV;
      const L = {
        speed: this.state === 'free' || this.state === 'block' || (this.state === 'move' && this.move.mob) ? hs : 0,
        fx: hs > 0.1 ? (this.vel.x * fw.x + this.vel.z * fw.z) / hs : 1,
        sx: hs > 0.1 ? -(this.vel.x * rt.x + this.vel.z * rt.z) / hs : 0,
        grounded: this.grounded, vy: this.vel.y, block: this.state === 'block',
        ax: this._ax ? this._ax * fw.x + this._az * fw.z : 0,
        az: this._ax ? -(this._ax * rt.x + this._az * rt.z) : 0,
      };
      this.anim.update(dt, L);
      const wind = this.windV || (this.windV = new T.Vector3());
      wind.set(-this.vel.x * 25, 0, -this.vel.z * 25);
      if (this.el === 'air' || this.buffs.float) wind.y += 4;
      this.rig.secondary(dt, wind);
      this.shadow.position.set(this.pos.x, 0.02, this.pos.z);
      const sh = Math.max(0.3, 1 - this.pos.y * 0.15);
      this.shadow.scale.set(sh, sh, sh); this.shadow.visible = !this.hidden && !(this.fadeA < 0.3);
      // brilho de chi cheio/armadura
      if (this.lastHit && performance.now() - this.lastHit < 90) this.rig.tint(0xffffff, 0.3);
      else if (this.buffs.ironSkin) this.rig.tint(0xb8c2d0, 0.5);
      else if (this.el === 'umbra' && (this.buffs.armor || this.buffs.float || this.buffs.speed)) this.rig.tint(0x1c0a40, 0.12); // sombra: roupa e cabelo continuam pretos
      else if (this.buffs.armor) this.rig.tint(0x6b4a20, 0.25);
      else if (this.buffs.sandLogia) this.rig.tint(0xd8a860, 0.4);
      else if (this.buffs.dry) this.rig.tint(0xc9a06a, 0.3);
      else if (this.buffs.float || this.buffs.speed) this.rig.tint(0x88e6ff, 0.18);
      else this.rig.tint(0, 0);
      // controle do elemento: gasta chi e liga a mão ao elemento
      if (this.ctrlPt) {
        this.chi = Math.max(0, this.chi - 9 * dt);
        G.Gesture.ctrlFx(this, this.ctrlPt, dt);
        if (this.state === 'free' && !this.anim.playing) this.anim.play(G.Gesture.ctrlClip(), { fade: 0.12 });
        this.ctrlPt = null;
      }
      // limpa entradas de pulso
      inp.jump = false; inp.dodge = false; inp.atk = false; inp.cast = -1; inp.perfect = false;
    }
    doJump() {
      const air = this.el === 'air';
      this.vel.y = air ? (this.jumps ? 10.5 : 11.5) : 10.5;
      this.grounded = false; this.jumps++;
      G.SFX.play('jump');
      if (G.Net) G.Net.act(this, 'jump');
      if (air) { FX.wind(this.pos.clone().setY(this.pos.y + 0.2), 12, { spread: 2.5, size: 0.45 }); FX.ring(this.pos.clone().setY(this.pos.y + 0.1), 0.3, 1.8, 0.35); if (this.jumps === 2) this.anim.play(G.CLIPS.flipJump, { fade: 0.05 }); }
      else if (this.el === 'fire') { FX.flame(this.pos.clone().setY(0.1), 12, { spread: 1, up: -1.5, size: 0.5 }); }
      else if (this.el === 'water') { FX.splash(this.pos.clone().setY(0.1), 12, { speed: 3 }); }
      else if (this.el === 'smoke') { FX.smoke(this.pos.clone().setY(0.2), 10, { spread: 1, size: 0.6 }); }
      else if (this.el === 'web') { FX.dust(this.pos, 5, { spread: 0.8 }); if (this.jumps === 2) { this.anim.play(G.CLIPS.flipJump, { fade: 0.05 }); if (G.webStrand) { const top = this.pos.clone().setY(this.pos.y + 9).addScaledVector(this.fwdV, 2); G.webStrand(() => this.rig.jointPos('handR'), top, 0.3); } G.SFX.play('thwip', 0.5); } }
      else { FX.dust(this.pos, 8, { spread: 1 }); }
    }
    doDodge(mx, mz, v) {
      let dx = mx, dz = mz;
      const fw = this.fwdV;
      if (Math.hypot(dx, dz) < 0.1) { dx = -fw.x; dz = -fw.z; }
      const dot = dx * fw.x + dz * fw.z;
      // lateral: alterna rolamento (0) e mortal (1); o lado vem do produto com a esquerda do lutador
      if (v == null) v = this.sideVar = this.sideVar ? 0 : 1;
      const side = dx * fw.z - dz * fw.x > 0 ? G.CLIPS.dodgeSL : G.CLIPS.dodgeSR;
      let clip = v ? side.flip : side.roll;
      if (dot > 0.6) clip = G.CLIPS.dodgeF; else if (dot < -0.6) clip = G.CLIPS.dodgeB;
      const sp = ({ air: 16, earth: 13.5, fire: 15, water: 15, smoke: 16, star: 14.5, web: 17, lapse: 15, heaven: 17, umbra: 16, weather: 16, causa: 15, volt: 18, rubber: 17, arqueiro: 19, papel: 16, portoes: 16 }[this.el] || 14) * (this.dodgeMul || 1);
      this.vel.x = dx * sp; this.vel.z = dz * sp;
      this.state = 'dodge'; this.stun = 0.36; this.inv = 0.28;
      if (G.Net) G.Net.act(this, 'dodge', { x: Math.round(dx * 100) / 100, z: Math.round(dz * 100) / 100, v });
      this.anim.play(clip, { fade: 0.04 });
      if (this.el === 'air') { FX.wind(this.pos.clone().setY(1), 14, { dir: G.v3(-dx * 6, 0, -dz * 6), size: 0.5 }); G.SFX.play('whoosh', 0.6); }
      else if (this.el === 'fire') { FX.flame(this.pos.clone().setY(0.4), 10, { dir: G.v3(-dx * 4, 0, -dz * 4), size: 0.45 }); G.SFX.play('fire', 0.4); }
      else if (this.el === 'water') { FX.splash(this.pos.clone().setY(0.2), 12, { dir: G.v3(-dx * 3, 0, -dz * 3) }); G.SFX.play('splash', 0.5); }
      else if (this.el === 'smoke') { FX.smoke(this.pos.clone().setY(0.6), 12, { dir: G.v3(-dx * 3, 0, -dz * 3), size: 0.7 }); G.SFX.play('smoke', 0.5); }
      else if (this.el === 'star') { FX.glow(this.pos.clone().setY(0.9), 10, { color: 0xb48cff, speed: 2, dir: G.v3(-dx * 3, 0, -dz * 3) }); FX.dust(this.pos, 5, { spread: 1 }); G.SFX.play('whoosh', 0.5); }
      else if (this.el === 'web') { FX.glow(this.pos.clone().setY(0.9), 8, { color: 0xffffff, size: 0.12, speed: 2, dir: G.v3(-dx * 3, 0, -dz * 3) }); FX.dust(this.pos, 4, { spread: 0.8 }); G.SFX.play('whoosh', 0.5); }
      else if (this.el === 'lapse') { FX.glow(this.pos.clone().setY(0.9), 10, { color: 0xe0203e, speed: 2, dir: G.v3(-dx * 3, 0, -dz * 3) }); FX.dust(this.pos, 4, { spread: 0.8 }); G.SFX.play('whoosh', 0.5); }
      else if (this.el === 'umbra') { if (G.umbraPuddle) G.umbraPuddle(this.pos, 1, 0.5); if (G.umbraMurk) G.umbraMurk(this.pos.clone().setY(0.6), 6); G.SFX.play('umsink', 0.5); }
      else if (this.el === 'heaven') { if (G.heavenAfter) G.heavenAfter(this, 0xbff7d8, 0.45, 0.45); FX.dust(this.pos, 4, { spread: 0.8 }); G.SFX.play('hzip', 0.5); }
      else { FX.dust(this.pos, 8, { spread: 1.2 }); G.SFX.play('land', 0.6); }
    }
  };
})();
