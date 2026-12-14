// FOGO — golpes novos feitos de fogo vivo (js/fire-live.js):
//  fDragon    dragão de fogo que sai da boca, serpenteia e devora o inimigo (Fúria do Dragão)
//  fGuardian  dança do fogo que invoca um dragão médio com vida: voa, desvia no ar e tem 3 ataques
//  fPrison    prisão de fogo de ~20 m em volta do inimigo: espiral multicolorida que gira, cresce e fecha
//  fSquare    quadrado de fogo de ~20 m que gira muito rápido enquanto fecha
//  fMind      dobra de explosão com a mente (terceiro olho): explode o inimigo onde ele estiver
//  fBlueSpiral redemoinho de fogo azul
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, LF = FX.LF;
  const low = () => !!(G.Q && G.Q.low);
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const alive = (f) => f && f.state !== 'dead';
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const ARENA = () => (G.ARENA_R || 19) - 1;
  const inArena = (p, m = 1) => { const r = Math.hypot(p.x, p.z), R = (G.ARENA_R || 19) - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const hueCol = (h) => new T.Color().setHSL(((h % 1) + 1) % 1, 1, 0.62);
  const rainbowSpark = (p, n, o = {}) => { for (let i = 0; i < n; i++) FX.glow(p, 1, Object.assign({ color: hueCol(Math.random()), size: 0.28, speed: 3 }, o)); };
  const disposeDeep = (o) => LF.dispose(o);

  // ======================================================================
  // DRAGÃO QUE SAI DA BOCA (suprema f46)
  // ======================================================================
  A.fDragon = (c, p) => {
    const o = c.opp, lo = low();
    const D = LF.dragon({ rad: p.rad || 0.6, len: p.len || 10, pal: p.pal || 'fire', mane: 1.2 });
    const mouth = c.rig.jointPos('head').addScaledVector(c.fwdV, 0.3);
    D.spawn(mouth, c.fwdV.add(tv.set(0, 0.15, 0)));
    const life = p.life || 2.6, dmg = p.dmg || 55, tick = p.tick || 7;
    const vel = c.fwdV.multiplyScalar(p.spd || 15).setY(1.2), H = mouth.clone();
    let passed = false, bit = false, ticks = 0, tickT = 0, t = 0, end = 0, wig = Math.random() * 6;
    const prevF = new T.Vector3().copy(vel).normalize();
    let roll = 0;
    G.SFX.play('fire', 1); G.SFX.play('boom', 0.5); FX.shake(0.4);
    LF.burst(mouth, 1.1, 'fire', { dur: 0.3 });
    const ent = {
      mesh: D.root, owner: c,
      update(dt) {
        t += dt;
        const spd = p.spd || 15;
        // alvo: o peito do inimigo; depois de atravessar, sobe em curva e some numa explosão
        if (!passed && alive(o)) {
          tv.copy(chest(o)).sub(H);
          const d = tv.length();
          if (d < 1.4 || (t > 0.25 && tv.dot(vel) < 0)) passed = true;
          tv.normalize().multiplyScalar(spd);
          vel.lerp(tv, Math.min(1, 4.5 * dt));
        } else { tv.copy(vel).setY(0).normalize().multiplyScalar(spd * 0.6).add(tv2.set(0, spd * 0.8, 0)); vel.lerp(tv, Math.min(1, 2.4 * dt)); }
        // serpenteia: um balanço lateral na velocidade
        tv2.copy(vel).cross(UP).normalize().multiplyScalar(Math.sin(t * 9 + wig) * spd * 0.35);
        H.addScaledVector(vel, dt).addScaledVector(tv2, dt);
        if (H.y < 0.7) { H.y = 0.7; vel.y = Math.abs(vel.y); }
        inArena(H, 0.5);
        const f = tv.copy(vel).add(tv2).normalize();
        const yawRate = prevF.clone().cross(f).y / Math.max(dt, 1e-3);
        roll = G.lerp(roll, G.clamp(-yawRate * 0.3, -1, 1), 1 - Math.exp(-6 * dt));
        prevF.copy(f);
        D.jawOpen = passed ? 0.3 : 1;
        D.step(H, f, dt, roll);
        // fogo solto do corpo
        if (Math.random() < (lo ? 0.3 : 0.8)) { const q = D.at(Math.floor(Math.random() * LF.NS)); FX.flame(q, 1, { spread: 0.3, size: 0.55, up: 1.6 }); }
        // mordida: o primeiro contato da cabeça
        if (alive(o) && !bit && G.bodyDist(o, H) < 1.3 + D.rad) {
          bit = true;
          G.hit(o, { src: c, dmg, kb: 10, up: 6, heavy: true, el: 'fire', burn: p.burn || 3, burnDps: p.burnDps || 10, dir: vel.clone().setY(0), pos: H.clone() });
          LF.burst(H.clone(), 1.6, 'fire', { dur: 0.4 }); FX.shake(0.6); G.SFX.play('boom', 0.8);
        }
        // o corpo passando também queima (devora)
        tickT -= dt;
        if (alive(o) && bit && ticks < (p.ticks || 6) && tickT <= 0) {
          for (let k = 2; k < LF.NS; k += 3) if (G.bodyDist(o, D.at(k)) < 0.9 + D.rad) { ticks++; tickT = 0.12; G.hit(o, { src: c, dmg: tick, kb: 2, up: 1, minor: true, el: 'fire', dir: vel.clone().setY(0) }); break; }
        }
        if (t > life) {
          end += dt;
          D.setOp(Math.max(0, 1 - end / 0.35));
          if (end === dt) { for (let k = 0; k < LF.NS; k += lo ? 10 : 6) LF.burst(D.at(k).clone(), 1.2, 'fire', { dur: 0.35 }); G.SFX.play('boom', 0.6); }
          if (end > 0.35) return false;
        }
        return true;
      },
      cleanup() { D.dispose(); },
    };
    G.W.add(ent);
  };

  // ======================================================================
  // DANÇA DO FOGO → DRAGÃO GUARDIÃO (médio, com vida, voa, desvia, 3 ataques)
  // ======================================================================
  function hpBar() {
    const g = new T.Group();
    const geo = new T.PlaneGeometry(1, 1).translate(0.5, 0, 0);
    const bg = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x1a0a04, transparent: true, opacity: 0.7, depthWrite: false, depthTest: false }));
    bg.scale.set(1.5, 0.14, 1); bg.position.x = -0.75; g.add(bg);
    const fg = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }));
    fg.scale.set(1.44, 0.09, 1); fg.position.set(-0.72, 0, 0.01); g.add(fg);
    bg.renderOrder = 998; fg.renderOrder = 999;
    g.userData.set = (k) => { fg.scale.x = Math.max(0.001, 1.44 * k); fg.material.color.setHex(k > 0.5 ? 0xff7a1a : k > 0.25 ? 0xffc020 : 0xff2a10); };
    return g;
  }
  A.fGuardian = (c, p) => {
    const o = c.opp, mv = c.move, lo = low();
    const danceT = p.dance || 2.2;
    // dança: duas chamas (vermelha e azul) giram em volta e sobem em espiral
    const orbs = [LF.ball(0.26, 'red', { tongue: 1.6 }), LF.ball(0.26, 'blue', { tongue: 1.6 })];
    const root = new T.Group();
    for (const b of orbs) root.add(b);
    let D = null, bar = null;
    const S = {
      mode: 'dance', t: 0, mt: 0, hp: p.hp || 240, max: p.hp || 240, life: p.life || 16,
      H: new T.Vector3(), V: new T.Vector3(), F: new T.Vector3(0, 0, 1), face: null, roll: 0, spin: 0, spinT: 0,
      ang: Math.random() * 6.28, cd: 1.2, atk: 0, order: ['breath', 'volley', 'dive'].sort(() => Math.random() - 0.5),
      dodgeCd: 0, inv: 0, seen: new Set(), lastMv: null, shots: 0, hitDone: false, dying: 0, cone: false, tick: 0,
    };
    const prevF = new T.Vector3(0, 0, 1);
    const spawnAt = () => inArena(c.pos.clone().addScaledVector(c.fwdV, 1.6).setY(3.2), 2);
    const hurt = (d, at) => {
      if (S.inv > 0 || S.mode === 'die' || S.mode === 'dance') return;
      S.hp -= d; FX.text(at.clone().setY(at.y + 0.6), Math.round(d) + '', 'fire');
      LF.burst(at.clone(), 0.9, 'fire', { dur: 0.25 }); G.SFX.play('hit', 0.5);
      if (S.hp <= 0) die();
    };
    const die = () => {
      if (S.mode === 'die') return;
      S.mode = 'die'; S.mt = 0;
      for (let k = 0; k < LF.NS; k += lo ? 8 : 4) G.W.later(k * 0.012, () => { if (D) LF.burst(D.at(k).clone(), 1.3, k % 8 ? 'fire' : 'red', { dur: 0.4 }); });
      G.SFX.play('boom', 0.9); FX.shake(0.5);
    };
    const pickTarget = (out, dt) => { // ponto de voo em volta do inimigo, do lado de quem chamou (fica na tela)
      S.ang += dt;
      const base = Math.atan2(c.pos.z - o.pos.z, c.pos.x - o.pos.x), a = base + Math.sin(S.ang * 0.75) * 1.7;
      const R = 5.8 + Math.sin(S.t * 0.7) * 1.3, h = 3.4 + Math.sin(S.t * 1.3) * 1.2;
      return inArena(out.set(o.pos.x + Math.cos(a) * R, h, o.pos.z + Math.sin(a) * R), 2.5);
    };
    // direção (no chão) do inimigo para o dragão, puxada para o lado de quem chamou: os ataques acontecem na frente da câmera
    const sideDir = (out) => { out.copy(S.H).sub(o.pos).setY(0); if (out.lengthSq() < 1e-4) out.set(1, 0, 0); out.normalize(); tv3.copy(c.pos).sub(o.pos).setY(0); if (tv3.lengthSq() > 1e-4) out.addScaledVector(tv3.normalize(), 1.3); return out.normalize(); };
    const steer = (target, spd, rate, dt) => {
      tv.copy(target).sub(S.H); const d = tv.length();
      tv.normalize().multiplyScalar(Math.min(spd, d * 2.2));
      S.V.lerp(tv, 1 - Math.exp(-rate * dt));
    };
    const mouth = new T.Vector3();
    const startAttack = () => {
      const kind = S.order[S.atk % 3]; S.atk++;
      if (S.atk % 3 === 0) S.order.sort(() => Math.random() - 0.5);
      S.mode = kind; S.mt = 0; S.shots = 0; S.hitDone = false; S.cone = false;
      if (kind === 'breath') G.SFX.play('fire', 0.6);
      if (kind === 'dive') G.SFX.play('whoosh', 0.8);
    };
    // desvio no ar: vê projéteis do inimigo chegando e dá um parafuso para o lado
    const dodgeCheck = () => {
      for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === c || S.seen.has(e)) continue;
        tv.copy(S.H).sub(e.pos); const d = tv.length();
        if (d > 7) continue;
        const sp = e.vel.length(); if (sp < 1) continue;
        if (tv.dot(e.vel) / (d * sp) < 0.75) continue;
        S.seen.add(e);
        if (S.dodgeCd > 0 || Math.random() < 0.25) continue; // às vezes não dá tempo
        const side = e.vel.clone().cross(UP).normalize().multiplyScalar(Math.random() < 0.5 ? -1 : 1);
        S.V.addScaledVector(side, 13).addScaledVector(UP, Math.random() < 0.5 ? 5 : -2);
        S.spin = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2; S.spinT = 0.5; S.inv = 0.45; S.dodgeCd = 1.1;
        G.SFX.play('whoosh', 0.6);
        return;
      }
    };
    const takeHits = () => {
      if (!D) return;
      for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === c) continue;
        for (let k = 0; k < 14; k += 2) if (e.pos.distanceTo(D.at(k)) < e.r + D.rad * 1.5) { const at = e.pos.clone(); e.die(); hurt(e.dmg || 20, at); break; }
      }
      if (alive(o) && o.state === 'move' && o.move && o.move !== S.lastMv && !(o.move.type === 'def' || o.move.type === 'mob')) {
        const oc = chest(o);
        for (let k = 0; k < 12; k += 2) if (oc.distanceTo(D.at(k)) < 2.1) { S.lastMv = o.move; G.W.later(0.18, () => hurt(18, D ? D.at(k).clone() : oc)); break; }
      }
    };
    const ent = {
      mesh: root, owner: c, S, guardian: true,
      update(dt) {
        S.t += dt; S.mt += dt; S.dodgeCd -= dt; S.inv -= dt;
        // ---------- dança ----------
        if (S.mode === 'dance') {
          if (c.state !== 'move' || c.move !== mv || !alive(c)) { // interrompido: as chamas se apagam
            for (const b of orbs) LF.burst(b.position.clone(), 0.8, 'fire', { dur: 0.25 });
            return false;
          }
          const k = Math.min(1, S.t / danceT);
          for (let i = 0; i < 2; i++) {
            const a = S.t * (5 + k * 6) + i * Math.PI, r = 1.4 - k * 0.5 + Math.sin(S.t * 3 + i) * 0.2;
            const b = orbs[i];
            b.position.set(c.pos.x + Math.cos(a) * r, c.pos.y + 0.5 + k * 2.4 + Math.sin(S.t * 6 + i * 2) * 0.3, c.pos.z + Math.sin(a) * r);
            LF.aim(b, tv.set(-Math.sin(a), 0, Math.cos(a)), 0.6);
            if (Math.random() < (lo ? 0.4 : 0.9)) FX.flame(b.position, 1, { spread: 0.15, size: 0.45, up: 0.6, blue: i === 1 });
            if (!lo && Math.random() < 0.25) LF.flick(b.position.clone(), 0.7, 0.3, i ? 'blue' : 'red', { rise: 1.5 });
          }
          if (S.t >= danceT) {
            // as duas chamas sobem e se juntam: nasce o dragão
            const at = spawnAt();
            for (const b of orbs) { root.remove(b); disposeDeep(b); }
            LF.burst(at, 1.5, 'fire', { dur: 0.45, rainbow: 0.5 }); LF.burst(at, 0.9, 'blue', { dur: 0.35 });
            G.SFX.play('boom', 1); FX.shake(0.6);
            D = LF.dragon({ rad: 0.42, len: 7, pal: 'fire', wings: true, mane: 1.1 });
            root.add(D.root);
            S.H.copy(at); S.V.set(0, 6, 0).addScaledVector(c.fwdV, 3);
            D.spawn(at, S.V);
            bar = hpBar(); root.add(bar);
            S.mode = 'rise'; S.mt = 0;
          }
          return true;
        }
        if (!D) return false;
        // ---------- morte ----------
        if (S.mode === 'die') {
          D.setOp(Math.max(0, 1 - S.mt / 0.6)); bar.visible = false;
          S.V.multiplyScalar(Math.exp(-2 * dt)); S.V.y -= 6 * dt; S.H.addScaledVector(S.V, dt); if (S.H.y < 0.5) S.H.y = 0.5;
          D.step(S.H, S.F, dt, S.roll);
          return S.mt < 0.6;
        }
        if (!alive(c) || !alive(o) || S.t > danceT + S.life) { die(); return true; }
        dodgeCheck(); takeHits();
        S.face = null;
        const m = S.mode;
        if (m === 'rise') { // sobe em espiral logo depois de nascer
          const a = S.mt * 4.5;
          tv2.set(S.H.x + Math.cos(a) * 3, Math.min(6, S.H.y + 2), S.H.z + Math.sin(a) * 3);
          steer(tv2, 9, 3, dt);
          if (S.mt > 1.1) { S.mode = 'fly'; S.mt = 0; }
        } else if (m === 'fly') {
          steer(pickTarget(tv2, dt), 9.5, 2.4, dt);
          S.cd -= dt;
          if (S.cd <= 0) { S.cd = G.rand(1.6, 2.4); startAttack(); }
        } else if (m === 'breath') { // chega perto, para no ar inclinado e cospe fogo
          const oc = chest(o);
          if (S.mt < 1.2 && !S.cone) {
            sideDir(tv).multiplyScalar(5.2).add(o.pos).setY(3.6);
            steer(inArena(tv2.copy(tv), 2.5), 11, 3, dt);
            if (S.H.distanceTo(tv2) < 1.6) S.mt = 1.2; // chegou: começa a cuspir fogo
          } else {
            S.V.multiplyScalar(Math.exp(-4 * dt));
            S.face = oc.sub(D.mouth(mouth)).normalize();
            D.jawOpen = Math.min(1, D.jawOpen + dt * 5);
            if (!S.cone) {
              S.cone = true; S.mt = 1.2;
              const myFace = S.face.clone();
              LF.cone(() => D.mouth(tv2).clone(), () => (S.face ? myFace.lerp(S.face, 0.3) : myFace), 7.5, 1.3, 'fire', { alive: () => S.mode === 'breath', wide: 0.45 });
            }
            if (Math.random() < (lo ? 0.5 : 1)) FX.flame(D.mouth(tv2), 2, { dir: S.face.clone().multiplyScalar(13), spread: 0.25, size: 0.6, up: 0.3, life: 0.5, drag: 0.8 });
            S.tick -= dt;
            if (S.tick <= 0) {
              S.tick = 0.15;
              const mp = D.mouth(tv2), to = chest(o).sub(mp), d = to.length();
              if (d < 8 && to.normalize().dot(S.face) > Math.cos(0.34)) G.hit(o, { src: c, dmg: p.breathDmg || 7, kb: 1.5, minor: true, el: 'fire', burn: 1.5, burnDps: 6, dir: S.face.clone().setY(0) });
            }
            if (S.mt > 2.5) { S.mode = 'fly'; S.mt = 0; D.jawOpen = 0; }
          }
        } else if (m === 'volley') { // fica de lado e cospe 3 bolas de fogo vivas
          sideDir(tv);
          tv2.copy(o.pos).addScaledVector(tv, 6.5).setY(4).addScaledVector(tv.cross(UP), Math.sin(S.mt * 2) * 2);
          steer(inArena(tv2, 2.5), 6, 2.5, dt);
          S.face = chest(o).sub(D.mouth(mouth)).normalize();
          D.jawOpen = Math.max(0, D.jawOpen - dt * 3);
          if (S.mt > 0.45 + S.shots * 0.3 && S.shots < 3) {
            S.shots++; D.jawOpen = 1;
            const mp = D.mouth(mouth).clone();
            const pr = new G.Proj({ mesh: LF.ball(0.4, 'fire'), owner: c, el: 'fire', phase: 'fly', pos: mp, spd: 24, dmg: p.ballDmg || 20, kb: 7, up: 2, r: 0.4, life: 2.5, spinV: new T.Vector3(), clash: true, burn: 1.5, lead: 0.25 });
            pr.trail = (q) => { LF.aim(q.mesh, q.vel, 0.4); if (Math.random() < 0.7) FX.flame(q.pos, 1, { spread: 0.2, size: 0.5, up: 1, life: 0.7 }); };
            pr.onDie = (q) => G.explode(c, q.pos.clone(), 1.6, 12, G.KIND.fire, { skip: q.hitSet, kb: 8, up: 4, burn: 1 });
            pr.launch(); G.W.add(pr);
            LF.burst(mp, 0.7, 'fire', { dur: 0.2 }); G.SFX.play('fire', 0.6);
          }
          if (S.mt > 1.6) { S.mode = 'fly'; S.mt = 0; }
        } else if (m === 'dive') { // sobe, mergulha através do inimigo e sobe de novo
          if (S.mt < 0.8) {
            sideDir(tv).multiplyScalar(5).add(o.pos).setY(6.5);
            steer(inArena(tv2.copy(tv), 2.5), 12, 3, dt);
          } else if (S.mt < 0.85) {
            S.V.copy(chest(o).sub(S.H).normalize().multiplyScalar(24));
          } else if (S.mt < 1.6) {
            if (!S.hitDone) { tv.copy(chest(o)).sub(S.H).normalize().multiplyScalar(24); S.V.lerp(tv, 1 - Math.exp(-1.2 * dt)); }
            if (!S.hitDone && G.bodyDist(o, S.H) < 1.4) {
              S.hitDone = true;
              G.hit(o, { src: c, dmg: p.diveDmg || 36, kb: 13, up: 7, heavy: true, el: 'fire', burn: 2, dir: S.V.clone().setY(0), pos: S.H.clone() });
              LF.burst(S.H.clone(), 1.6, 'fire', { dur: 0.4 }); FX.shake(0.5); G.SFX.play('boom', 0.8);
            }
            if (Math.random() < 0.8) FX.flame(S.H, 2, { spread: 0.4, size: 0.6, up: 1 });
          } else {
            tv2.copy(c.pos).sub(o.pos).setY(0).normalize().multiplyScalar(4).add(o.pos).setY(6);
            steer(inArena(tv2, 2.5), 12, 3.2, dt);
            if (S.mt > 2.3) { S.mode = 'fly'; S.mt = 0; }
          }
        }
        // ---------- movimento, inclinação e parafuso ----------
        S.H.addScaledVector(S.V, dt);
        if (S.H.y < 1.0) { S.H.y = 1.0; if (S.V.y < 0) S.V.y = Math.abs(S.V.y) * 0.5 + 2; }
        if (S.H.y > 7.5) { S.H.y = 7.5; S.V.y = Math.min(S.V.y, 0); }
        inArena(S.H, 1.5);
        const want = S.face || (S.V.lengthSq() > 0.2 ? tv.copy(S.V).normalize() : S.F);
        S.F.lerp(want, 1 - Math.exp(-(S.face ? 7 : 9) * dt)).normalize();
        const yawRate = prevF.clone().cross(S.F).y / Math.max(dt, 1e-3);
        prevF.copy(S.F);
        let roll = G.clamp(-yawRate * 0.45, -1.2, 1.2);
        if (S.spinT > 0) { S.spinT -= dt; roll += S.spin * (1 - Math.max(0, S.spinT) / 0.5); }
        S.roll = G.lerp(S.roll, roll, 1 - Math.exp(-(S.spinT > 0 ? 30 : 6) * dt));
        D.flapSpd = S.mode === 'breath' || S.mode === 'volley' ? 5 : S.V.y > 1 ? 10 : 6.5;
        D.step(S.H, S.F, dt, S.roll);
        if (Math.random() < (lo ? 0.25 : 0.7)) FX.flame(D.at(Math.floor(Math.random() * LF.NS)), 1, { spread: 0.25, size: 0.5, up: 1.4 });
        // barra de vida
        bar.position.copy(S.H).setY(S.H.y + 1.3); bar.quaternion.copy(FX.camera.quaternion); bar.userData.set(Math.max(0, S.hp / S.max));
        return true;
      },
      cleanup() { if (D) D.dispose(); disposeDeep(root); },
    };
    G.W.add(ent);
  };

  // ======================================================================
  // PRISÃO ESPIRAL DOS DRAGÕES ANCESTRAIS (~20 m): gira cada vez mais rápido, cresce e fecha
  // ======================================================================
  A.fPrison = (c, p) => {
    const o = c.opp, lo = low();
    const ctr = inArena(o.pos.clone().setY(0), 1.5);
    const R0 = p.r || 10, R1 = 1.3, dur = p.dur || 2.8;
    const root = new T.Group(); root.position.copy(ctr);
    const wall = LF.ringWall('fire', { rainbow: 1, rep: 40, op: 0.8, sy: 1.2, base: 0.35 }); root.add(wall);
    const wall2 = null;
    const ribbons = [];
    for (let i = 0; i < (lo ? 1 : 2); i++) {
      const rb = new T.Mesh(LF.helixGeo(2.25, 0.22), LF.sheetMat('fire', { rainbow: 1, rep: 7, sy: 1.2, spd: 4, fall: 1.0, base: 0.18, op: 0.75, hue: i / 2, wave: 0.3 }));
      const piv = new T.Group(); piv.rotation.y = (i / 2) * Math.PI * 2; piv.add(rb); root.add(piv); ribbons.push(piv);
    }
    FX.marker(ctr, R0, 0.4, 0x502000);
    G.SFX.play('fire', 1); G.SFX.play('rumble', 0.6);
    let acc = 0, fx = 0, done = false;
    const ent = {
      mesh: root, owner: c,
      update(dt) {
        this.t += dt;
        const t = this.t, k = Math.min(1, t / dur);
        const R = R0 + (R1 - R0) * Math.pow(k, 1.6), H = 1.2 + 5.5 * k, w = 2.5 + 17 * Math.pow(k, 1.5);
        const rise = Math.min(1, t * 4);
        wall.scale.set(R, H * rise, R); wall.rotation.y += w * dt;
        if (wall2) { wall2.scale.set(R * 0.93, H * 0.8 * rise, R * 0.93); wall2.rotation.y -= w * 0.7 * dt; }
        for (let i = 0; i < ribbons.length; i++) { const pv = ribbons[i]; pv.scale.set(R * (1.03 + i * 0.02), H * 1.15 * rise, R * (1.03 + i * 0.02)); pv.rotation.y += w * 1.25 * dt; }
        // brilho multicolorido girando
        fx += dt;
        if (fx > (lo ? 0.08 : 0.035)) {
          fx = 0;
          const a = Math.random() * 6.283;
          rainbowSpark(tv.set(ctr.x + Math.cos(a) * R, G.rand(0.2, H), ctr.z + Math.sin(a) * R), lo ? 1 : 3, { speed: 2, size: 0.3 });
          if (!lo) FX.flame(tv.set(ctr.x + Math.cos(a + 1) * R, 0.2, ctr.z + Math.sin(a + 1) * R), 1, { spread: 0.3, size: 0.7, up: 3 });
        }
        // o inimigo fica preso: encostar na parede queima e empurra para dentro
        if (alive(o) && !done) {
          const dx = o.pos.x - ctr.x, dz = o.pos.z - ctr.z, d = Math.hypot(dx, dz) || 1e-3;
          if (d > R - 0.55 && o.pos.y < H + 0.5) {
            const nd = Math.max(0.1, R - 0.75);
            o.pos.x = ctr.x + (dx / d) * nd; o.pos.z = ctr.z + (dz / d) * nd;
            o.vel.x *= 0.3; o.vel.z *= 0.3;
            acc -= dt;
            if (acc <= 0) { acc = 0.25; G.hit(o, { src: c, dmg: p.tick || 8, kb: 0.5, up: 0, minor: true, stun: 0.2, el: 'fire', dir: tv.set(-dx, 0, -dz).clone() }); }
          }
          if (d < R + 0.5) o.slowT = Math.max(o.slowT, 0.25);
        }
        if (t >= dur && !done) {
          done = true;
          // a espiral se fecha: coluna arco-íris e explosão
          LF.column(ctr, 2.3, 11, 1.1, 'fire', { rainbow: 1, noInner: true, op: 0.75 });
          LF.burst(ctr.clone().setY(1.2), 2.2, 'fire', { dur: 0.5, rainbow: 1 });
          rainbowSpark(ctr.clone().setY(1.5), lo ? 12 : 30, { speed: 9, size: 0.35 });
          FX.shake(0.8); G.SFX.play('boom', 1);
          if (alive(o) && flatD(o.pos, ctr) < 2.8) G.hit(o, { src: c, dmg: p.dmg || 62, kb: 4, up: 13, heavy: true, el: 'fire', burn: 3, burnDps: 10, ub: true, dir: tv.copy(o.pos).sub(ctr).setY(0).clone() });
        }
        if (t > dur) { const f = 1 - (t - dur) / 0.35; wall.material.uniforms.uOp.value = 0.8 * f; for (const pv of ribbons) pv.children[0].material.uniforms.uOp.value = 0.75 * f; root.scale.y = Math.max(0.01, f); }
        return t < dur + 0.35;
      },
      cleanup() { disposeDeep(root); },
    };
    G.W.add(ent);
  };

  // ======================================================================
  // QUADRADO DE FOGO (~20 m): 4 paredes que giram muito rápido enquanto fecham
  // ======================================================================
  A.fSquare = (c, p) => {
    const o = c.opp, lo = low();
    const ctr = inArena(o.pos.clone().setY(0), 1.5);
    const S0 = p.size || 20, S1 = 2.2, dur = p.dur || 2.5;
    const root = new T.Group(); root.position.copy(ctr);
    const walls = [], posts = [];
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(LF.planeGeo(), LF.sheetMat(i % 2 ? 'fire' : 'sun', { rep: 20, sy: 1.5, spd: 3.2, fall: 1.1, base: 0.35, op: 0.95, wave: 0.35 }));
      root.add(m); walls.push(m);
      const pst = new T.Mesh(LF.cylGeo(0.5, 1, lo ? 12 : 20), LF.sheetMat('hot', { rep: 3, sy: 1.6, spd: 5, fall: 1.4, base: 0.5, op: 0.95 }));
      root.add(pst); posts.push(pst);
    }
    FX.marker(ctr, S0 * 0.55, 0.4, 0x502000);
    G.SFX.play('fire', 1); G.SFX.play('rumble', 0.5);
    let acc = 0, done = false, rot = 0;
    const ent = {
      mesh: root, owner: c,
      update(dt) {
        this.t += dt;
        const t = this.t, k = Math.min(1, t / dur);
        const Sz = S0 + (S1 - S0) * Math.pow(k, 1.4), half = Sz / 2, H = (1.4 + 2.6 * k) * Math.min(1, t * 4), w = 2 + 20 * Math.pow(k, 1.3);
        rot += w * dt; root.rotation.y = rot;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2, m = walls[i];
          m.position.set(Math.sin(a) * half, 0, Math.cos(a) * half); m.rotation.y = a;
          m.scale.set(Sz, H, 1); m.material.uniforms.uRep.value = Math.max(3, Sz * 1.1);
          const pc = posts[i], ca = a + Math.PI / 4;
          pc.position.set(Math.sin(ca) * half * Math.SQRT2, 0, Math.cos(ca) * half * Math.SQRT2); pc.scale.set(0.55, H * 1.35, 0.55);
        }
        if (!lo && Math.random() < 0.5) { const i = Math.floor(Math.random() * 4), a = (i * Math.PI) / 2 + rot, u = G.rand(-half, half); FX.flame(tv.set(ctr.x + Math.sin(a) * half + Math.cos(a) * u, 0.3, ctr.z + Math.cos(a) * half - Math.sin(a) * u), 1, { spread: 0.3, size: 0.7, up: 3 }); }
        if (alive(o) && !done) {
          // posição do inimigo no "espaço do quadrado" (que está girando)
          const dx = o.pos.x - ctr.x, dz = o.pos.z - ctr.z, cs = Math.cos(-rot), sn = Math.sin(-rot);
          let lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
          const m = Math.max(Math.abs(lx), Math.abs(lz));
          if (m > half - 0.5 && o.pos.y < H + 0.5) {
            const lim = Math.max(0.1, half - 0.7);
            lx = G.clamp(lx, -lim, lim); lz = G.clamp(lz, -lim, lim);
            const c2 = Math.cos(rot), s2 = Math.sin(rot);
            o.pos.x = ctr.x + lx * c2 + lz * s2; o.pos.z = ctr.z - lx * s2 + lz * c2;
            o.vel.x *= 0.3; o.vel.z *= 0.3;
            acc -= dt;
            if (acc <= 0) { acc = 0.22; G.hit(o, { src: c, dmg: p.tick || 9, kb: 1, minor: true, stun: 0.2, el: 'fire', burn: 1, dir: tv.set(-dx, 0, -dz).clone() }); }
          }
        }
        if (t >= dur && !done) {
          done = true;
          LF.burst(ctr.clone().setY(1), 2.6, 'fire', { dur: 0.5 }); LF.expand(ctr, 5, 0.4, 'fire', { h: 1.5 });
          FX.flame(ctr.clone().setY(0.5), lo ? 16 : 36, { spread: 2, up: 6, size: 0.8, smoke: 6 });
          FX.shake(0.7); G.SFX.play('boom', 1);
          if (alive(o) && flatD(o.pos, ctr) < 2.6) G.hit(o, { src: c, dmg: p.dmg || 52, kb: 6, up: 10, heavy: true, el: 'fire', burn: 2, dir: tv.copy(o.pos).sub(ctr).setY(0).clone() });
        }
        if (t > dur) { const f = 1 - (t - dur) / 0.3; root.scale.y = Math.max(0.01, f); }
        return t < dur + 0.3;
      },
      cleanup() { disposeDeep(root); },
    };
    G.W.add(ent);
  };

  // ======================================================================
  // DOBRA DE EXPLOSÃO (mente / terceiro olho): o inimigo explode onde estiver
  // ======================================================================
  const eyeMat = () => new T.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending });
  function thirdEye(c, dur, big) {
    const g = new T.Group();
    const core = new T.Mesh(LF.sphere(false), eyeMat()); core.material.color.setHex(0xfff2c0); g.add(core);
    const halo = new T.Mesh(LF.sphere(false), LF.shellMat('fire', { amp: 0.2, tongue: 0.8, freq: 3, spd: 5, op: 0.9 })); g.add(halo);
    // marca vertical do terceiro olho (um risco de luz)
    const mark = new T.Mesh(new T.PlaneGeometry(0.05, 0.26), eyeMat()); g.add(mark);
    return LF.temp(g, dur, (e, k) => {
      if (!alive(c)) { g.visible = false; return; }
      const hp = c.rig.jointPos('head');
      g.position.copy(hp).addScaledVector(c.fwdV, 0.2).add(tv.set(0, 0.1, 0));
      g.quaternion.copy(FX.camera.quaternion);
      const pulse = 0.85 + Math.sin(k * dur * 30) * 0.15, grow = Math.min(1, k * dur * 6) * (big ? 1 + k * 0.8 : 1);
      core.scale.setScalar(0.05 * grow * pulse); halo.scale.setScalar(0.12 * grow * pulse);
      mark.scale.set(1, grow, 1);
      halo.material.uniforms.uOp.value = 0.9 * (1 - Math.max(0, k - 0.8) * 5);
    });
  }
  // linha de energia da testa até o alvo (fina, tremida)
  function mindBeam(a, b, w = 1) {
    const low_ = low(), pts = [a.clone()];
    const n = low_ ? 8 : 16;
    for (let i = 1; i < n; i++) { const q = a.clone().lerp(b, i / n); const e = Math.sin((i / n) * Math.PI) * 0.12; q.x += G.rand(-e, e); q.y += G.rand(-e, e); q.z += G.rand(-e, e); pts.push(q); }
    pts.push(b.clone());
    const curve = new T.CatmullRomCurve3(pts);
    for (const [r, col, op] of [[0.018, 0xfff6d0, 1], [0.06, 0xff8a20, 0.45]]) {
      const m = new T.Mesh(new T.TubeGeometry(curve, n * 3, r * w, low_ ? 4 : 6), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending }));
      FX.temp(m, 0.14, (e, k) => { m.material.opacity = op * (1 - k); });
    }
  }
  function mindBoom(c, at, r, dmg, o = {}) {
    const lo = low(), f = c.opp;
    LF.burst(at, r, 'fire', { dur: 0.5 + r * 0.05 });
    if (!lo) LF.burst(at, r * 0.6, 'hot', { dur: 0.3 });
    FX.flame(at, (lo ? 10 : 22) + Math.round(r * 6), { spread: r * 1.2, size: 0.7, up: 3, smoke: lo ? 3 : 7 });
    FX.smoke(at, lo ? 3 : 7, { spread: r, size: 1, up: 1.6, dark: true });
    FX.ring(at.clone(), 0.3, r * 1.8, 0.3, { color: 0xffe0a0, alpha: 0.6, vertical: tv.copy(at).sub(FX.camera.position) });
    if (at.y < 2.5) { LF.expand(at.clone().setY(0), r * 1.5, 0.35, 'fire', { h: 1.0 }); FX.debris(at.clone().setY(0.2), lo ? 3 : 7, { speed: 6 }); FX.crack(at, r * 1.3, 2.5); }
    FX.shake(Math.min(1, 0.3 + r * 0.12)); G.SFX.play('boom', Math.min(1, 0.6 + r * 0.1));
    if (alive(f) && G.bodyDist(f, at) < r + 0.35) G.hit(f, { src: c, dmg, kb: o.kb || 12, up: o.up != null ? o.up : 6, heavy: o.heavy !== false, ub: o.ub, el: 'fire', burn: o.burn, stun: o.stun, dir: tv.copy(f.pos).sub(c.pos).setY(0).clone(), pos: at.clone() });
  }
  A.fMind = (c, p) => {
    const o = c.opp, mode = p.mode || 'eye', range = p.range || 24, mv = c.move;
    const ok = () => alive(c) && alive(o) && !o.hidden && flatD(c.pos, o.pos) <= range;
    const head = () => c.rig.jointPos('head').addScaledVector(c.fwdV, 0.2).add(tv2.set(0, 0.1, 0));
    const longe = () => FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss');
    if (mode === 'eye') {
      thirdEye(c, (p.delay || 0.35) + 0.25);
      G.W.later(p.delay || 0.35, () => {
        if (!ok()) { if (alive(c)) longe(); return; }
        const at = chest(o); mindBeam(head(), at);
        mindBoom(c, at, p.r || 2.0, p.dmg || 46, { kb: 12, up: 6, burn: 1.5 });
      }, c);
    } else if (mode === 'chain') {
      thirdEye(c, 1.3);
      const n = p.n || 5;
      for (let i = 0; i < n; i++) G.W.later((p.delay || 0.3) + i * (p.gap || 0.2), () => {
        if (!alive(c) || (c.state !== 'move' || c.move !== mv) && i === 0) return;
        if (!ok()) { if (i === 0) longe(); return; }
        // as primeiras andam do conjurador até o inimigo; as últimas explodem nele, onde ele estiver
        const tgt = chest(o), walk = i < 2 ? (i + 1) / 3 : 1;
        const at = walk < 1 ? c.pos.clone().setY(1).lerp(tgt, walk) : tgt.add(tv.set(G.rand(-0.3, 0.3), G.rand(-0.2, 0.3), G.rand(-0.3, 0.3)));
        mindBeam(head(), at, 0.8);
        const last = i === n - 1;
        mindBoom(c, at, last ? 2.3 : 1.5, last ? p.last || 28 : p.dmg || 14, { kb: last ? 12 : 3, up: last ? 7 : 1.5, heavy: last, stun: last ? 0.6 : 0.35 });
      }, c);
    } else { // suprema: carrega o terceiro olho, um traço de luz e uma explosão gigante com réplicas
      const ch = p.charge || 0.9;
      thirdEye(c, ch + 0.4, true);
      for (let i = 0; i < 8; i++) G.W.later(i * (ch / 8), () => { if (alive(c)) { const h = head(); FX.glow(h.clone().add(tv.set(G.rand(-1.5, 1.5), G.rand(-0.8, 1.2), G.rand(-1.5, 1.5))), low() ? 2 : 4, { color: 0xffb040, speed: 0.5, size: 0.22, dir: h.clone().sub(c.pos).multiplyScalar(0.3) }); } }, c);
      G.W.later(ch, () => {
        if (!ok()) { if (alive(c)) longe(); return; }
        const at = chest(o);
        mindBeam(head(), at, 1.6);
        FX.slowmo(0.4, 0.18);
        mindBoom(c, at, p.r || 3.4, p.dmg || 92, { kb: 16, up: 10, ub: true, burn: 3 });
        G.W.later(0.12, () => LF.column(at.clone().setY(0), 1.8, 8, 0.8, 'fire'));
        for (let j = 1; j <= 2; j++) G.W.later(0.18 * j + 0.1, () => { const q = at.clone().add(tv.set(G.rand(-2, 2), G.rand(-0.3, 1.2), G.rand(-2, 2))); mindBoom(c, q, 1.8, p.after || 12, { kb: 6, up: 4, heavy: false }); });
      }, c);
    }
    G.SFX.play('chi', 0.5);
  };

  // ======================================================================
  // REDEMOINHO AZUL: coluna de fogo azul com fitas em espiral; vários acertos e um lançamento no fim
  // ======================================================================
  A.fBlueSpiral = (c, p) => {
    const o = c.opp, lo = low(), r = p.r || 2, dur = p.dur || 1.5, delay = p.delay || 0.3;
    const ctr = inArena(c.aimPos ? c.aimPos(0.3).setY(0) : o.pos.clone().setY(0), 1.5);
    FX.marker(ctr, r, delay, 0x0a2060);
    G.W.later(delay, () => {
      if (!alive(c)) return;
      LF.column(ctr, r * 0.8, 8, dur + 0.2, 'blue');
      const root = new T.Group(); root.position.copy(ctr);
      const rbs = [];
      for (let i = 0; i < (lo ? 2 : 3); i++) { const m = new T.Mesh(LF.helixGeo(3, 0.16), LF.sheetMat('blue', { rep: 3, sy: 1.6, spd: 5, fall: 1.2, base: 0.45, op: 0.95, wave: 0.2 })); const pv = new T.Group(); pv.rotation.y = (i / 3) * 6.283; pv.add(m); root.add(pv); rbs.push(pv); }
      let acc = 0, ticks = 0;
      G.SFX.play('fire', 1); G.SFX.play('gust', 0.6);
      G.W.add({
        mesh: root, owner: c,
        update(dt) {
          this.t += dt;
          const t = this.t, k = Math.min(1, t / dur), grow = Math.min(1, t * 5);
          for (let i = 0; i < rbs.length; i++) { const pv = rbs[i]; pv.rotation.y += (9 + i * 2) * dt; pv.scale.set(r * (1.15 - k * 0.4 + i * 0.08), 7 * grow, r * (1.15 - k * 0.4 + i * 0.08)); }
          if (Math.random() < (lo ? 0.3 : 0.8)) FX.flame(tv.set(ctr.x + G.rand(-r, r), 0.2, ctr.z + G.rand(-r, r)), 1, { spread: 0.3, size: 0.6, up: 5, blue: true });
          if (alive(o) && t < dur) {
            const d = flatD(o.pos, ctr);
            if (d < r + 0.4) {
              tv.set(ctr.x - o.pos.x, 0, ctr.z - o.pos.z); o.vel.x += tv.x * 6 * dt; o.vel.z += tv.z * 6 * dt; // puxa para o centro
              acc -= dt;
              if (acc <= 0 && ticks < (p.n || 6)) { acc = 0.2; ticks++; G.hit(o, { src: c, dmg: p.tick || 9, kb: 0.5, up: 1.5, stun: 0.3, el: 'fire', burn: 2, burnDps: 9, dir: tv.clone() }); }
            }
          }
          if (t >= dur && !this.fin) {
            this.fin = true;
            LF.burst(ctr.clone().setY(1.2), 2.4, 'blue', { dur: 0.5 }); FX.shake(0.5); G.SFX.play('boom', 0.9);
            if (alive(o) && flatD(o.pos, ctr) < r + 0.6) G.hit(o, { src: c, dmg: p.dmg || 36, kb: 4, up: 12, heavy: true, el: 'fire', burn: 3, burnDps: 12, dir: tv.copy(o.pos).sub(ctr).setY(0).clone() });
          }
          if (t > dur) for (const pv of rbs) pv.children[0].material.uniforms.uOp.value = 0.95 * Math.max(0, 1 - (t - dur) / 0.3);
          return t < dur + 0.3;
        },
        cleanup() { disposeDeep(root); },
      });
    }, c);
  };
})();
