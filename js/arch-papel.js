// Golpes do PAPEL (stand de origami). Base, stand e partículas em js/papel-base.js.
// Todo dano passa por G.hit; na campanha as áreas acertam todos os inimigos (foes).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'papel';
  const low = () => !!(G.Q && G.Q.low);
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const PP = () => G.PaperP;
  const C = () => G.PAPEL;
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : new T.Vector3(0, 0, 1); };
  const inArena = (p, m = 0.6) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const chest = (f) => f.pos.clone().setY(f.pos.y + 1.1);
  const say = (f, t) => FX.text(f.pos.clone().setY(f.pos.y + 2.5), t, EL);
  const hitF = (c, o, p, pos, dir) => G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun != null ? p.stun : 0.35, minor: p.minor, el: EL, ub: p.ub, dir: (dir || dirTo(c.pos, o.pos)).clone(), pos: (pos || chest(o)).clone() });
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const add = (e) => { e.t = 0; return G.W.add(e); };
  const ctl = (c, e) => { (c._paCtl || (c._paCtl = [])).push(e); };
  const unctl = (c, e) => { if (c._paCtl) { const i = c._paCtl.indexOf(e); if (i >= 0) c._paCtl.splice(i, 1); } };
  const isHuman = (c) => !!(c.isP || c.pad || c.remote);
  const stOf = (c) => c.pst;
  const mk = (keys, o) => G.makeClip(keys, Object.assign({ out: 0.15 }, o));
  const clipC = {};
  const clip = (k, keys, o) => clipC[k] || (clipC[k] = mk(keys, o));
  const grp = () => new T.Group();

  // ======================================================================
  // GOLPES DO STAND (corte, mil cortes, lança, martelo, básicos)
  // ======================================================================
  const BLADE = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.09, 0, 0.1, 0, 0, 1, 0, 0, 0, 0, 0, 1, -0.06, 0.02, 0.5], 3)); g.userData.keep = true; return g; })();
  function bladeOn(st, len, kind) { // folha afiada/lança/sanfona presa na mão direita do stand
    const hand = st.rig.j.handR;
    if (!st.blade) { st.blade = new T.Mesh(BLADE, G.paperMat(C().PAPER)); st.blade.rotation.x = Math.PI / 2; hand.add(st.blade); }
    st.blade.visible = true; st.blade.scale.set(kind === 'hammer' ? 3 : 1.4, 1, 0.001); st.blade.userData.len = len; st.blade.userData.k = 0;
    return st.blade;
  }
  A.paStrike = (c, p) => {
    const st = stOf(c); if (!st) return;
    const hitT = p.t || 0.14, n = p.n || 1, gap = p.gap || 0.12, dur = hitT + (n - 1) * gap + (p.after || 0.34);
    const keys = [[0, 'paSt'], [hitT * 0.55, p.wind || 'psWind', 'out'], [hitT, p.pose || 'psCutEnd', 'snap']];
    for (let i = 1; i < n; i++) keys.push([hitT + i * gap - gap * 0.5, i % 2 ? p.pose || 'psCutEnd' : p.wind || 'psCut', 'out'], [hitT + i * gap, i % 2 ? p.wind || 'psCut' : p.pose || 'psCutEnd', 'snap']);
    keys.push([dur, 'paSt', 'sine']);
    const len = p.len || (p.blade ? 1.1 : 0);
    const ev = [];
    if (len) ev.push([0, (Aq, s) => { const b = bladeOn(s, len, p.hammer ? 'hammer' : p.spear ? 'spear' : 'blade'); G.SFX.play('paFolds', 0.5); Aq.blade = b; }]);
    for (let i = 0; i < n; i++) ev.push([hitT + i * gap, (Aq, s) => {
      const last = i === n - 1;
      const fw = G.fwd(s.yaw), reach = (p.len || 0.9) + 0.3;
      const pt = s.pos.clone().addScaledVector(fw, Math.min(reach, 1.0 + reach * 0.6)).setY(s.pos.y + (p.hammer ? 0.6 : 1.15));
      G.SFX.play(p.blade || p.spear ? 'paCut' : 'hit', 0.6);
      FX.streak(pt.clone(), fw, p.spear ? 3 : 1.6, { speed: 8, life: 0.16, color: 0xffffff, w: 2 });
      PP().burst(pt, low() ? 2 : 4, { speed: 3, dir: fw, life: 0.7 });
      for (const o of foes(c)) {
        const d = p.spear ? segDist(s.pos, fw, reach + 1.2, o) : G.bodyDist(o, pt);
        if (d > (p.rad || 1.1)) continue;
        const q = last ? (p.fin ? Object.assign({}, p, { dmg: p.fin, kb: 12, up: 3, heavy: true }) : p) : Object.assign({}, p, { kb: 0.5, up: 0, heavy: false, minor: true });
        hitF(c, o, q, pt, fw);
      }
      if (p.hammer && last) { FX.crack(pt.clone().setY(0.02), 2, 2.5); PP().burst(pt.clone().setY(0.1), 14, { speed: 6, upMin: 0.3 }); FX.shake(0.35); }
    }]);
    G.papelDo(c, {
      dur, clip: mk(keys), spd: 20, ev,
      place: (Aq, s, out) => { const o = c.opp; const d = dirTo(c.pos, o.pos); const dist = flatD(c.pos, o.pos); const r = Math.max(0.7, Math.min(p.reach || 2, dist - 1.0 - (p.len || 0) * 0.6)); return out.copy(c.pos).addScaledVector(d, r).setY(c.pos.y + 0.25); },
      tick: (Aq, s, dt) => { const b = Aq.blade; if (!b) return; const u = b.userData; u.k = Math.min(1, u.k + dt * 6); const k = Aq.t > dur - 0.2 ? Math.max(0.001, (dur - Aq.t) / 0.2) : G.E.back(u.k); b.scale.z = Math.max(0.001, u.len * k); },
      end: (Aq, s) => { if (s.blade) s.blade.visible = false; },
    });
  };
  function segDist(from, dir, len, o) { const v = tv3.copy(o.pos).sub(from).setY(0); const t = G.clamp(v.dot(dir), 0, len); return Math.hypot(v.x - dir.x * t, v.z - dir.z * t) + Math.max(0, Math.abs(o.pos.y + 1 - from.y - 1) - 1); }

  // ======================================================================
  // 1. REVOADA DE ORIGAMI: o stand gasta uma parte de si e cada folha se dobra em etapas até virar tsuru
  // ======================================================================
  class Crane {
    constructor(o) {
      Object.assign(this, { spd: 14, turn: 3.4, life: 5, rad: 0.9, dmg: 10, scale: 0.55, foldT: 1, delay: 0, stage: 0 }, o);
      this.mesh = G.paperCrane(this.scale, this.col); this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw || 0;
      this.vel = new T.Vector3(); this.dir = this.dir || new T.Vector3(0, 0, 1);
    }
    update(dt) {
      this.t += dt;
      const c = this.owner, m = this.mesh;
      if (this.t < this.delay) { m.visible = false; return true; }
      m.visible = true;
      const ft = this.t - this.delay;
      if (ft < this.foldT) { // dobrando na frente de todos: folha → triângulo → triângulo menor → tsuru
        const k = ft / this.foldT, stage = k * 3;
        const prev = Math.floor(this.stage); this.stage = stage;
        if (Math.floor(stage) > prev) { G.SFX.play('paFold', 0.35); if (!low()) FX.glow(m.position, 2, { color: 0xffffff, speed: 1, size: 0.08 }); }
        G.paperFold(m, stage, 0);
        if (this.hold) this.hold(this, tv); else tv.copy(this.pos);
        m.position.lerp(tv, 1 - Math.exp(-10 * dt));
        // a folha gira devagar para mostrar cada dobra
        m.rotation.set(-Math.PI / 2 * (1 - G.E.io(k)), (this.yaw || 0) + Math.sin(k * Math.PI) * 0.6, 0); // começa de pé (folha virada para quem olha) e deita ao virar pássaro
        return true;
      }
      // voa batendo as asas até o alvo
      const o = this.target ? this.target() : c.opp;
      if (!this.launched) { this.launched = true; this.dir.copy(G.fwd(m.rotation.y)); this.dir.y = 0.25; this.dir.normalize(); G.SFX.play('paFlap', 0.4); }
      if (o && alive(o)) { const want = tv.copy(chest(o)).sub(m.position).normalize(); this.dir.lerp(want, 1 - Math.exp(-this.turn * dt)).normalize(); }
      m.position.addScaledVector(this.dir, this.spd * dt);
      m.lookAt(tv2.copy(m.position).add(this.dir));
      G.paperFold(m, 3, 0.5 + 0.5 * Math.sin(ft * 22));
      if (Math.random() < (low() ? 0.08 : 0.2)) PP().emit({ p: m.position, v: tv.set(0, -0.3, 0), life: 0.6, size: 0.04, grav: 0.4 });
      for (const f of foes(c)) if (G.bodyDist(f, m.position) < this.rad) { hitF(c, f, { dmg: this.dmg, kb: 2, stun: 0.25 }, m.position, this.dir); this.pop(); return false; }
      if (m.position.y < 0.05 || ft > this.life) { this.pop(); return false; }
      return true;
    }
    pop() { PP().burst(this.mesh.position, low() ? 3 : 7, { speed: 3.5, life: 0.9 }); }
  }
  A.paSwarm = (c, p) => {
    const st = stOf(c); if (!st) return;
    const n = p.n || 6, foldT = p.foldT || 1.1;
    G.papelDo(c, { dur: foldT + 0.9, clip: clip('tear', [[0, 'paSt'], [0.25, 'psTear', 'out'], [foldT, 'psTear'], [foldT + 0.2, 'psThrust', 'snap'], [foldT + 0.9, 'paSt', 'sine']]), spd: 10,
      place: (Aq, s, out) => G.papelHome(c, out).addScaledVector(c.fwdV, 0.8),
      ev: [[0.2, (Aq, s) => {
        const from = G.papelTear(c, p.bone || 'foreL', foldT + 0.3, 1.0);
        G.SFX.play('paFolds', 0.7);
        for (let i = 0; i < n; i++) {
          const u = n === 1 ? 0 : i / (n - 1) - 0.5;
          // cada folha sai da parte rasgada e vai para o seu lugar num leque na frente do stand
          const slot = (cr, out) => { const fw = G.fwd(s.yaw), rt = G.right(s.yaw); return out.copy(s.pos).addScaledVector(fw, 1.1 + Math.abs(u) * 0.2).addScaledVector(rt, u * 2.4).setY(s.pos.y + 1.4 + Math.cos(u * 2.4) * 0.35); };
          add(new Crane({ owner: c, pos: from.clone(), yaw: s.yaw, hold: slot, foldT: foldT - i * 0.04, delay: i * 0.04, dmg: p.dmg || 9, spd: p.spd || 15, scale: 0.72 }));
        }
      }]] });
  };

  // ======================================================================
  // PAREDES DE PAPEL (escudo redondo, biombo, sanfona) — bloqueiam golpes (G.wallBetween)
  // ======================================================================
  class PWall {
    constructor(o) { Object.assign(this, { solid: true, wall: true, hp: 140, life: 5, riseT: 0.5, round: false, yaw: 0, hx: 0.4, hz: 0.12, h: 2.0, top: 2.0 }, o); this.pos = this.pos.clone(); this.dead = false; }
    damage(d) { this.hp -= d; this.shk = 0.15; PP().burst(this.pos.clone().setY(1.2), low() ? 2 : 4, { speed: 3, life: 0.7 }); if (this.hp <= 0) { this.dead = true; this.solid = false; PP().burst(this.pos.clone().setY(1), 12, { speed: 5 }); G.SFX.play('paTear', 0.5); } }
    update(dt) { this.t += dt; if (this.follow) this.follow(this, dt); if (this.vis) this.vis(this, dt); if (this.t > this.life) { this.solid = false; if (!this.gone) { this.gone = true; if (this.onEnd) this.onEnd(this); } return this.t < this.life + 0.4; } return !this.dead; }
  }
  A.paShield = (c, p) => {
    const st = stOf(c); if (!st) return;
    const life = p.life || 5, N = low() ? 7 : 9, R = 1.55;
    const center = c.pos.clone(), yaw0 = c.yaw;
    G.papelDo(c, { dur: 1.2, clip: clip('shield', [[0, 'paSt'], [0.3, 'psOpen', 'out'], [0.9, 'psOpen'], [1.2, 'paSt', 'sine']]), spd: 10, ev: [[0.15, (Aq, s) => { G.papelTear(c, 'armL', 0.8, 1); G.papelTear(c, 'chest', 0.6, 1.1); G.SFX.play('paFolds', 0.7); }]] });
    // arco de ~250° na frente, com abertura atrás; segmentos tortos, de alturas diferentes, com buracos
    for (let i = 0; i < N; i++) {
      const a = yaw0 + (i / (N - 1) - 0.5) * 4.3 + G.rand(-0.08, 0.08);
      if (i === 2 || (i === N - 3 && !low())) continue; // buracos: não é perfeito
      const pos = center.clone().add(tv.set(Math.sin(a) * R, 0, Math.cos(a) * R));
      const h = G.rand(1.6, 2.2), g = grp();
      const sheets = [];
      for (let k = 0; k < (low() ? 3 : 5); k++) {
        const sh = G.paperSheet(G.rand(0.45, 0.62), h * G.rand(0.45, 0.6), k % 3 ? C().PAPER : C().PAPER2);
        sh.position.set(G.rand(-0.12, 0.12), (k % 2) * h * 0.45, G.rand(-0.05, 0.05)); sh.rotation.set(G.rand(-0.15, 0.15), G.rand(-0.3, 0.3), G.rand(-0.25, 0.25));
        sh.userData.home = sh.position.clone(); sh.userData.rot = sh.rotation.clone();
        sh.visible = false; g.add(sh); sheets.push(sh);
      }
      g.position.copy(pos); g.rotation.y = a;
      const from = st.rig.jointPos('chest');
      const delay = 0.25 + i * 0.07;
      add(new PWall({ owner: c, pos, yaw: a, hx: 0.38, hz: 0.14, h, top: h, life: life + delay, riseT: delay + 0.5, mesh: g, hp: 120,
        vis: (w, dt) => {
          const k = G.clamp((w.t - delay) / 0.5, 0, 1);
          for (let q = 0; q < sheets.length; q++) {
            const sh = sheets[q], kk = G.clamp(k * 1.4 - q * 0.1, 0, 1);
            sh.visible = kk > 0;
            // voa da peito do stand até o lugar, girando, e se encaixa
            tv.copy(from).sub(g.position); tv.applyAxisAngle(tv2.set(0, 1, 0), -a);
            sh.position.lerpVectors(tv, sh.userData.home, G.E.out(kk));
            sh.rotation.set(sh.userData.rot.x + (1 - kk) * 3, sh.userData.rot.y + (1 - kk) * 4, sh.userData.rot.z);
          }
          if (w.t > w.life) { const f = (w.t - w.life) / 0.4; g.scale.setScalar(Math.max(0.01, 1 - f)); }
          if (w.shk > 0) { w.shk -= dt; g.position.x = w.pos.x + G.rand(-0.04, 0.04); } else g.position.x = w.pos.x;
        },
        onEnd: (w) => PP().burst(w.pos.clone().setY(1), 6, { speed: 3 }) }));
    }
  };
  A.paScreen = (c, p) => {
    const fw = c.fwdV, pos = c.pos.clone().addScaledVector(fw, 1.8), yaw = c.yaw, g = grp(), panels = [];
    const N = 4, W = 0.75, H = 2.1;
    for (let i = 0; i < N; i++) {
      const pn = grp(); pn.position.x = (i - (N - 1) / 2) * W * 0.92;
      const fr = new T.Mesh(boxG(), G.paperMat(C().INK)); fr.scale.set(W, H, 0.05); fr.position.y = H / 2; pn.add(fr);
      const pap = new T.Mesh(boxG(), G.paperMat(i % 2 ? C().PAPER : C().PAPER2)); pap.scale.set(W * 0.88, H * 0.9, 0.06); pap.position.y = H / 2; pn.add(pap);
      const art = G.paperCrane(0.3, C().RED); G.paperFold(art, 3); art.position.set(0, H * 0.62, 0.05); art.rotation.set(Math.PI / 2, 0, 0); pn.add(art);
      pn.rotation.y = (i % 2 ? 0.35 : -0.35); g.add(pn); panels.push(pn);
    }
    g.position.copy(pos); g.rotation.y = yaw;
    G.SFX.play('paFolds', 0.8);
    add(new PWall({ owner: c, pos, yaw, hx: N * W * 0.46, hz: 0.2, h: H, top: H, life: p.life || 6, riseT: 0.4, mesh: g, hp: 200,
      vis: (w) => { const k = G.clamp(w.t / 0.45, 0, 1); for (let i = 0; i < N; i++) { panels[i].scale.x = Math.max(0.05, G.E.back(G.clamp(k * 1.6 - i * 0.18, 0, 1))); panels[i].rotation.y = (i % 2 ? 0.35 : -0.35) * k + (1 - k) * (i % 2 ? 1.4 : -1.4); } if (w.t > w.life) g.scale.y = Math.max(0.01, 1 - (w.t - w.life) / 0.4); } }));
  };
  let _box; const boxG = () => _box || (_box = (() => { const g = new T.BoxGeometry(1, 1, 1); g.userData.keep = true; return g; })());
  A.paAccordion = (c, p) => {
    const fw = c.fwdV.clone(), yaw = c.yaw, start = c.pos.clone().addScaledVector(fw, 0.9), g = grp(), N = low() ? 8 : 14, H = 1.8, W = 2.4;
    const folds = [];
    for (let i = 0; i < N; i++) { const s = new T.Mesh(boxG(), G.paperMat(i % 2 ? C().PAPER : C().PAPER2)); s.scale.set(W, H, 0.03); s.position.y = H / 2; g.add(s); folds.push(s); }
    g.position.copy(start); g.rotation.y = yaw;
    G.SFX.play('paWhoosh', 0.8);
    const hitSet = new Set(), len = p.len || 9;
    add(new PWall({ owner: c, pos: start.clone(), yaw, hx: W / 2, hz: 0.3, h: H, top: H, life: 2.2, riseT: 0.1, mesh: g, hp: 260,
      follow: (w, dt) => {
        const k = G.clamp(w.t / 1.0, 0, 1), ext = G.E.out(k) * len;
        // as dobras se abrem uma a uma, em zigue-zague, e a ponta empurra
        for (let i = 0; i < N; i++) { const z = (i / (N - 1)) * ext; folds[i].position.z = z; folds[i].rotation.y = (i % 2 ? 0.5 : -0.5) * (1 - k * 0.6); }
        w.pos.copy(start).addScaledVector(fw, ext);
        for (const o of foes(c)) {
          const rel = tv.copy(o.pos).sub(start); const along = rel.dot(fw), side = Math.abs(rel.x * fw.z - rel.z * fw.x);
          if (along > 0 && along < ext + 0.6 && side < W / 2 + 0.3) {
            o.pos.addScaledVector(fw, Math.max(0, ext + 0.6 - along)); inArena(o.pos);
            if (!hitSet.has(o) && k > 0.15) { hitSet.add(o); hitF(c, o, { dmg: p.dmg || 26, kb: 10, up: 2 }, null, fw); }
          }
        }
      },
      vis: (w) => { if (w.t > w.life) g.scale.y = Math.max(0.01, 1 - (w.t - w.life) / 0.4); } }));
  };

  // ======================================================================
  // 3. EXPLOSÃO DE PAPEL: vira papel parte por parte, some, se espalha e volta (incancelável)
  // ======================================================================
  const BODY = ['handL', 'handR', 'foreL', 'foreR', 'head', 'armL', 'armR', 'chest', 'spine', 'footL', 'footR', 'shinL', 'shinR', 'legL', 'legR', 'hips'];
  A.paBurst = (c, p) => {
    const scatter = p.scatter || 1.15;
    c.inv = Math.max(c.inv, scatter + 0.75);
    // jogador espalhado fica sumido até apertar Espaço (IA e preview voltam sozinhos)
    const waits = !!(c.isP || c.pad) && G.mode === 'fight';
    let tBack = null;
    say(c, 'EXPLOSÃO DE PAPEL');
    G.SFX.play('paBurst', 1);
    const st = stOf(c);
    const scale0 = {};
    for (const b of BODY) scale0[b] = c.rig.j[b].scale.x;
    const parts = [];
    let gone = false, back = false;
    const target = c.pos.clone();
    add({ owner: c, update(dt) {
      this.t += dt;
      const t = this.t;
      // 0 → 0.28s: cada parte do corpo vira papel e estoura, rápido (das pontas para o centro)
      if (t < 0.3) {
        const k = t / 0.28;
        for (let i = 0; i < BODY.length; i++) {
          const b = BODY[i], when = i / BODY.length;
          if (k >= when && !parts[i]) {
            parts[i] = true;
            const pt = c.rig.jointPos(b, tv);
            PP().burst(pt, low() ? 3 : 7, { speed: 7, life: scatter + 1.2, grav: 3, flutter: 1.4 });
            c.rig.j[b].scale.setScalar(0.001);
          }
        }
        return true;
      }
      if (!gone) { gone = true; c._paHidden = true; c._paGo = false; c.hidden = true; c.rig.setVisible(false); if (st && st.on) st.hide = scatter + 0.6; PP().burst(chest(c), low() ? 10 : 24, { speed: 9, life: scatter + 1.3, grav: 4, upMin: 0.1, spread: 0.6 }); FX.shake(0.25); }
      // espalhado pela arena: WASD aponta onde ele vai se juntar
      if (tBack == null && (waits ? !c._paGo && c.state !== 'dead' && G.mode === 'fight' : t < scatter)) {
        if (!c.hidden) { c.hidden = true; c.rig.setVisible(false); } // o fim do golpe não pode fazê-lo reaparecer
        c.inv = Math.max(c.inv, 0.6); if (st && st.on) st.hide = Math.max(st.hide || 0, 0.6);
        const inp = c.inp, ml = Math.hypot(inp.mx, inp.mz);
        if (ml > 0.1) { target.x += inp.mx / ml * 9 * dt; target.z += inp.mz / ml * 9 * dt; inArena(target, 1); }
        else if (!isHuman(c) && c.opp) { const away = dirTo(c.opp.pos, c.pos); target.addScaledVector(away, 5 * dt); inArena(target, 1); }
        c.pos.x = target.x; c.pos.z = target.z;
        if (Math.random() < (low() ? 0.25 : 0.6)) PP().emit({ p: tv.set(target.x + G.rand(-0.6, 0.6), 0.05, target.z + G.rand(-0.6, 0.6)), v: tv2.set(0, 0.5, 0), life: 0.6, size: 0.06, grav: 0.3, col: 0xffffff });
        return true;
      }
      // tudo voa de volta e se junta, e ele reaparece
      if (!back) {
        back = true; tBack = t; c._paHidden = false; c.inv = Math.max(c.inv, 0.75); G.SFX.play('paForm', 0.7);
        c.addBuff('paWeak', 9 + 0.5, { end: () => {} }); // -50% de dano por 9s depois de voltar
        const L = PP().list;
        for (const q of L) if (!q.seek && q.t < 3) { q.seek = () => tv3.set(target.x, 1.0, target.z); q.spd = 14; q.sk = 8; q.arrive = 0.35; q.life = q.t + 1.2; }
        PP().stream(tv.set(target.x, 0.1, target.z), () => tv3.set(target.x, 1.0, target.z), 18, { speed: 6, spread: 2.5, life: 1 });
      }
      const k = G.clamp((t - tBack) / 0.5, 0, 1);
      if (k > 0.35 && c.hidden) { c.hidden = false; c.rig.setVisible(true); }
      for (let i = 0; i < BODY.length; i++) { const b = BODY[i], when = 1 - (i + 1) / BODY.length; const kk = G.clamp((k - 0.35) / 0.65 * 1.3 - when * 0.3, 0, 1); if (!(b === 'armR' || b === 'foreR' || b === 'handR') || !(st && st.on)) c.rig.j[b].scale.setScalar(Math.max(0.001, kk * (scale0[b] || 1))); }
      if (k >= 1) { for (const b of BODY) if (!(st && st.on && (b === 'armR' || b === 'foreR' || b === 'handR'))) c.rig.j[b].scale.setScalar(scale0[b] || 1); FX.glow(chest(c), 6, { color: 0xffffff, speed: 2 }); return false; }
      return true;
    }, cleanup() { c._paHidden = false; if (c.hidden) { c.hidden = false; c.rig.setVisible(true); } for (const b of BODY) if (c.rig.j[b].scale.x < 0.01 && !(st && st.on && (b === 'armR' || b === 'foreR' || b === 'handR'))) c.rig.j[b].scale.setScalar(1); } });
  };

  // ======================================================================
  // 4. MATILHA DE PAPEL: 3 cães → (↑) 7 pássaros em parede / (↓) lobo grande
  // ======================================================================
  function steerUD(c) { // seta ↑ ou ↓ (pelo jogador); a IA escolhe sozinha
    if (!isHuman(c)) return null;
    if (c.isP && G.keys) { if (G.keys['arrowup']) return 'U'; if (G.keys['arrowdown']) return 'D'; }
    if (!c.steerOn) return null;
    const cam = c.pad && G.camera2 ? G.camera2 : G.camera; cam.getWorldDirection(tv); tv.y = 0; tv.normalize();
    const d = c.steer.dot(tv); return d > 0.7 ? 'U' : d < -0.7 ? 'D' : null;
  }
  A.paPack = (c, p) => {
    const st = stOf(c); if (!st) return;
    st.busy = true;
    const dogs = [], o0 = c.opp;
    let mode = 'dogs', t = 0, wolf = null, birds = [], decided = false;
    G.SFX.play('paTear', 0.8);
    // o stand se desfaz em 3 partes que caem e se dobram em cães
    st.hide = 99;
    PP().burst(st.rig.jointPos('chest'), low() ? 10 : 22, { speed: 4, life: 0.8 });
    for (let i = 0; i < 3; i++) {
      const m = G.paperDog(false), pos = st.pos.clone().add(tv.set((i - 1) * 0.8, 0, 0)).setY(0);
      m.position.copy(pos); m.scale.setScalar(0.001); G.scene.add(m);
      dogs.push({ m, pos, vel: new T.Vector3(), off: (i - 1) * 1.1, cd: 0 });
    }
    const aiPick = G.pick(['U', 'D', null]);
    const ent = add({ owner: c, update(dt) {
      t += dt;
      const tgts = foes(c), o = tgts[0] || o0;
      if (mode === 'dogs') {
        for (let i = 0; i < dogs.length; i++) {
          const d = dogs[i];
          d.m.scale.setScalar(Math.max(0.001, G.E.back(G.clamp(t / 0.4 - i * 0.15, 0, 1))));
          if (t < 0.45) continue;
          // perseguem: cada um vem por um lado
          const goal = tv.copy(o.pos).addScaledVector(G.right(Math.atan2(o.pos.x - d.pos.x, o.pos.z - d.pos.z)), d.off * Math.min(1, flatD(d.pos, o.pos) / 4));
          const dir = dirTo(d.pos, goal); d.vel.lerp(dir.multiplyScalar(10.5), 1 - Math.exp(-4 * dt));
          d.pos.addScaledVector(d.vel, dt); inArena(d.pos);
          d.m.position.copy(d.pos); d.m.rotation.y = Math.atan2(d.vel.x, d.vel.z); G.paperRun(d.m, t + i);
          d.cd -= dt;
          if (d.cd <= 0 && flatD(d.pos, o.pos) < 1.1) { d.cd = 0.7; G.SFX.play('paBark', 0.7); hitF(c, o, { dmg: p.dmg || 9, kb: 2, stun: 0.3, minor: false }, d.pos.clone().setY(0.7), d.vel); }
        }
        const ud = isHuman(c) ? steerUD(c) : (t > 1.2 ? aiPick : null);
        if (t > 0.5 && ud === 'U') toBirds(); else if (t > 0.5 && ud === 'D') toWolf();
        if (t > 4.5) return false;
      } else if (mode === 'birds') {
        // 7 pássaros em linha, uma parede que vem até ele
        for (const b of birds) {
          b.t += dt; const m = b.m;
          if (b.t < 0.35) { G.paperFold(m, 1 + b.t / 0.35 * 2, 0); m.position.y += 2.5 * dt; continue; }
          const side = G.right(Math.atan2(b.dir.x, b.dir.z));
          const want = tv.copy(o.pos).addScaledVector(side, b.off).setY(1.1);
          b.dir.lerp(dirTo(m.position, want), 1 - Math.exp(-1.6 * dt)).normalize();
          m.position.addScaledVector(b.dir, 13 * dt); m.position.y = G.damp(m.position.y, 1.2, 4, dt);
          m.lookAt(tv2.copy(m.position).add(b.dir)); G.paperFold(m, 3, 0.5 + 0.5 * Math.sin(b.t * 24));
          if (!b.done && G.bodyDist(o, m.position) < 1.0) { b.done = true; hitF(c, o, { dmg: 13, kb: 3, stun: 0.3 }, m.position, b.dir); PP().burst(m.position, 5, { speed: 3 }); m.visible = false; }
        }
        if (birds.every((b) => b.done || b.t > 2.6)) return false;
      } else if (mode === 'wolf') {
        const w = wolf; w.t += dt;
        w.m.scale.setScalar(Math.max(0.001, 2.3 * G.E.back(G.clamp(w.t / 0.5, 0, 1))));
        if (w.t < 0.5) return true;
        const d = flatD(w.pos, o.pos);
        if (w.atk > 0) { w.atk -= dt; w.m.rotation.x = -Math.sin((0.5 - w.atk) / 0.5 * Math.PI) * 0.35; }
        else {
          w.m.rotation.x = 0;
          const dir = dirTo(w.pos, o.pos); w.vel.lerp(dir.multiplyScalar(d > 2 ? 8.5 : 2), 1 - Math.exp(-4 * dt));
          w.pos.addScaledVector(w.vel, dt); inArena(w.pos); w.m.rotation.y = Math.atan2(dir.x, dir.z); G.paperRun(w.m, w.t, 0.7);
          w.cd -= dt;
          if (d < 2.2 && w.cd <= 0) { // mordida / patada
            w.cd = 1.3; w.atk = 0.5; w.hits++;
            G.SFX.play(w.hits % 2 ? 'paBark' : 'umbite', 0.8);
            hitF(c, o, { dmg: 20, kb: w.hits % 3 === 0 ? 10 : 4, up: w.hits % 3 === 0 ? 4 : 1, stun: 0.45, heavy: w.hits % 3 === 0 }, w.pos.clone().setY(1.2));
            PP().burst(w.pos.clone().setY(1.2), 6, { speed: 4 });
          }
        }
        w.m.position.copy(w.pos);
        if (w.hits >= 5 || w.t > 12 || w.hp <= 0) return false;
      }
      return true;
    }, cleanup() {
      for (const d of dogs) { PP().burst(d.m.position.clone().setY(0.5), 6, { speed: 3 }); G.scene.remove(d.m); }
      for (const b of birds) G.scene.remove(b.m);
      if (wolf) { PP().burst(wolf.pos.clone().setY(1), 22, { speed: 5 }); G.scene.remove(wolf.m); }
      // o papel volta e o stand se refaz
      if (st) { st.hide = 0.6; st.busy = false; PP().stream(wolf ? wolf.pos.clone().setY(1) : (dogs[0] ? dogs[0].pos.clone().setY(0.5) : c.pos.clone()), () => st.rig.jointPos('chest', tv3), 14, { speed: 4, life: 1.5 }); }
    } });
    function toBirds() {
      if (decided) return; decided = true; mode = 'birds'; G.SFX.play('paSwarm', 0.9); say(c, '7 PÁSSAROS');
      const fw = dirTo(dogs[1].pos, o0.pos);
      for (let i = 0; i < 7; i++) {
        const src = dogs[Math.min(2, Math.floor(i / 7 * 3))];
        const m = G.paperCrane(0.6); m.position.copy(src.pos).setY(0.5); G.scene.add(m);
        birds.push({ m, dir: fw.clone(), off: (i - 3) * 0.95, t: -i * 0.03, done: false });
      }
      for (const d of dogs) { PP().burst(d.m.position.clone().setY(0.5), 8, { speed: 3 }); d.m.visible = false; }
    }
    function toWolf() {
      if (decided) return; decided = true; mode = 'wolf'; G.SFX.play('paHowl', 1); say(c, 'LOBO');
      const mid = new T.Vector3(); for (const d of dogs) mid.add(d.pos); mid.multiplyScalar(1 / 3); mid.y = 0;
      for (const d of dogs) { PP().stream(d.m.position.clone().setY(0.5), () => tv3.copy(mid).setY(1), 6, { speed: 2 }); d.m.visible = false; }
      const m = G.paperDog(true); m.position.copy(mid); m.scale.setScalar(0.001); G.scene.add(m);
      wolf = { m, pos: mid, vel: new T.Vector3(), t: 0, cd: 0.3, atk: 0, hits: 0, hp: 1 };
    }
    G.papelDo(c, { dur: 0.6, clip: clip('split', [[0, 'paSt'], [0.2, 'psOpen', 'expo'], [0.6, 'psOpen']]) });
    return ent;
  };

  // ======================================================================
  // 5. SURFE DE PAPEL: o stand envolve as pernas, flutua 1 m e corre 50% mais
  // ======================================================================
  A.paSurf = (c, p) => {
    const st = stOf(c); if (!st) return;
    const T0 = p.t || 8;
    st.busy = true; st.hide = 99;
    G.SFX.play('paWrap', 0.8); say(c, 'SURFE');
    // o stand se desfaz e as folhas voam para as pernas
    PP().stream(st.rig.jointPos('chest'), () => c.rig.jointPos('shinL', tv3), low() ? 10 : 20, { speed: 3, life: 0.8 });
    const g = grp(); G.scene.add(g);
    // prancha de origami + faixas enroladas nas pernas
    const board = new T.Mesh(boxG(), G.paperMat(C().PAPER)); board.scale.set(0.55, 0.05, 1.7); g.add(board);
    const nose = new T.Mesh(G.PAPEL.SHEET, G.paperMat(C().RED)); nose.scale.set(0.5, 0.35, 0.5); nose.rotation.set(-Math.PI / 2, 0, 0); nose.position.set(0, 0.03, 0.85); g.add(nose);
    const wraps = [];
    for (let i = 0; i < (low() ? 6 : 12); i++) { const s = G.paperSheet(0.16, 0.12, i % 2 ? C().PAPER : C().PAPER2); s.castShadow = false; c.rig.j[i % 2 ? 'shinL' : 'shinR'].add(s); s.position.set(Math.cos(i * 1.7) * 0.09, -0.05 - (i >> 1) * 0.05, Math.sin(i * 1.7) * 0.09); s.lookAt(tv.set(s.position.x * 5, s.position.y, s.position.z * 5)); s.scale.setScalar(0.001); wraps.push(s); }
    c.addBuff('paSurf', T0, { h: 0, end: () => {} });
    c.addBuff('speed', T0, { mult: 1.5 });
    add({ owner: c, update(dt) {
      this.t += dt; const t = this.t;
      const b = c.buffs.paSurf; if (!b) return false;
      const k = G.clamp(t / 0.5, 0, 1), out = G.clamp((T0 - t) / 0.4, 0, 1);
      b.h = 1.0 * G.E.out(k) * out + Math.sin(t * 3) * 0.05 * k;
      for (let i = 0; i < wraps.length; i++) wraps[i].scale.setScalar(Math.max(0.001, G.clamp(k * 2 - i * 0.08, 0, 1) * out * 0.16));
      g.position.set(c.pos.x, c.pos.y + b.h - 0.02, c.pos.z);
      const sp = Math.hypot(c.vel.x, c.vel.z);
      if (sp > 0.5) g.rotation.y = G.damp(g.rotation.y, Math.atan2(c.vel.x, c.vel.z), 8, dt);
      g.rotation.z = G.damp(g.rotation.z, G.clamp((c._ax || 0) * 0.02, -0.3, 0.3), 6, dt);
      g.scale.setScalar(Math.max(0.01, k * out));
      if (sp > 3 && Math.random() < (low() ? 0.3 : 0.8)) PP().emit({ p: tv.set(c.pos.x, Math.max(0.05, c.pos.y + b.h - 0.1), c.pos.z), v: tv2.set(-c.vel.x * 0.2, 0.4, -c.vel.z * 0.2), life: 0.7, size: 0.06, grav: 1 });
      return t < T0 && c.state !== 'dead';
    }, cleanup() {
      G.scene.remove(g); for (const w of wraps) w.parent && w.parent.remove(w);
      if (c.buffs.paSurf) delete c.buffs.paSurf;
      if (st) { st.busy = false; st.hide = 0.4; PP().stream(c.rig.jointPos('shinL'), () => st.rig.jointPos('chest', tv3), 12, { speed: 3, life: 1.2 }); }
    } });
  };

  // ======================================================================
  // CONTROLÁVEIS: seguem as setas e explodem no Ctrl
  // ======================================================================
  const SHUR = (() => { const g = new T.BufferGeometry(); const v = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; v.push(0, 0.03, 0, Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45, Math.cos(b) * 0.14, 0, Math.sin(b) * 0.14, 0, -0.03, 0, Math.cos(b) * 0.14, 0, Math.sin(b) * 0.14, Math.cos(a + Math.PI / 2) * 0.45, 0, Math.sin(a + Math.PI / 2) * 0.45); } g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.userData.keep = true; return g; })();
  const PLANE = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.6, -0.42, 0.04, -0.4, 0, -0.02, -0.4, 0, 0, 0.6, 0, -0.02, -0.4, 0.42, 0.04, -0.4, 0, 0, 0.6, 0, -0.02, -0.4, 0, -0.16, -0.35], 3)); g.userData.keep = true; return g; })();
  const WING = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.42, 0.05, 0.3, 0.36, 0, -0.1, 0, 0, 0, 0.36, 0, -0.1, 0.25, -0.02, -0.38], 3)); g.userData.keep = true; return g; })();
  function model(kind, sc = 1) {
    const g = grp(), P = G.paperMat(C().PAPER), R = G.paperMat(C().RED), P2 = G.paperMat(C().PAPER2);
    if (kind === 'crane') { const m = G.paperCrane(1.1 * sc); G.paperFold(m, 3); g.add(m); g.userData.crane = m; }
    else if (kind === 'plane') { g.add(new T.Mesh(PLANE, P)); }
    else if (kind === 'shuriken') { const m = new T.Mesh(SHUR, R); g.add(m); g.userData.spin = m; }
    else if (kind === 'frog') { const b = new T.Mesh(new T.OctahedronGeometry(0.25, 0), G.paperMat(0x9ad06a)); b.scale.set(1, 0.6, 1.2); b.position.y = 0.15; g.add(b); for (const s of [1, -1]) { const l = new T.Mesh(new T.ConeGeometry(0.06, 0.3, 3), G.paperMat(0x7ab04a)); l.position.set(0.18 * s, 0.08, -0.15); l.rotation.set(-1.2, 0, 0.5 * s); g.add(l); const e = new T.Mesh(new T.TetrahedronGeometry(0.06), P); e.position.set(0.1 * s, 0.32, 0.18); g.add(e); } }
    else if (kind === 'butterfly') { for (const s of [1, -1]) { const w = new T.Mesh(WING, s > 0 ? R : P); w.scale.x = s; g.add(w); (g.userData.wings || (g.userData.wings = [])).push(w); } const b = new T.Mesh(new T.ConeGeometry(0.03, 0.4, 3), G.paperMat(C().INK)); b.rotation.x = Math.PI / 2; g.add(b); }
    else if (kind === 'snake') { const segs = []; for (let i = 0; i < (low() ? 7 : 12); i++) { const s = new T.Mesh(boxG(), i % 2 ? P : P2); s.scale.set(0.3 - i * 0.012, 0.1, 0.3); g.add(s); segs.push(s); } const h = new T.Mesh(new T.ConeGeometry(0.17, 0.4, 4), R); h.rotation.x = Math.PI / 2; segs[0].add(h); h.scale.set(1 / 0.3, 1 / 0.1, 1 / 0.3); g.userData.segs = segs; }
    g.traverse((m) => { if (m.isMesh) m.castShadow = !low(); });
    g.scale.setScalar(sc);
    return g;
  }
  class Guided {
    constructor(o) {
      Object.assign(this, { spd: 11, life: 4, dmg: 20, rad: 2, turn: 2.2 }, o);
      this.mesh = model(this.kind, this.scale || 1); this.pos = this.pos.clone(); this.mesh.position.copy(this.pos);
      this.dir = this.dir.clone(); this.trail = []; this.hop = 0;
      ctl(this.owner, this);
    }
    update(dt) {
      this.t += dt;
      const c = this.owner, o = foes(c)[0] || c.opp, m = this.mesh, k = this.kind;
      if (this.done) return false;
      // guiar: setas do jogador; sem guia, segue o adversário sozinho
      if (c.steering && this.t > 0.15) { G.Gesture.turn(this.dir, c.steer, this.turn + 1, dt); c.ctrlUse(this.pos); }
      else if (o && alive(o) && this.t > 0.25) { const want = dirTo(this.pos, o.pos); if (k !== 'butterfly') { this.dir.y = 0; this.dir.lerp(want, 1 - Math.exp(-this.turn * dt)).normalize(); } }
      if (this.curve) this.dir.applyAxisAngle(tv.set(0, 1, 0), Math.sin(this.t * 3 + this.ph) * 0.7 * dt);
      let sp = this.spd;
      if (k === 'frog') { this.hop += dt; const ph = (this.hop % 0.55) / 0.55; sp = ph < 0.6 ? this.spd * 1.7 : 0; this.pos.y = Math.sin(Math.min(1, ph / 0.6) * Math.PI) * 1.1; if (ph < 0.05 && this.hop > 0.3) G.SFX.play('paFlap', 0.3); }
      else if (k === 'snake') { this.pos.y = 0.08; }
      else if (k === 'butterfly') { // ronda o ponto guiado
        this.home = this.home || this.pos.clone();
        if (c.steering) this.home.addScaledVector(c.steer, 7 * dt); else if (o) this.home.lerp(o.pos, 1 - Math.exp(-0.8 * dt));
        const a = this.t * 2.4 + this.ph; tv.set(this.home.x + Math.cos(a) * 1.4, 1.4 + Math.sin(this.t * 3 + this.ph) * 0.4, this.home.z + Math.sin(a) * 1.4);
        this.dir.copy(tv).sub(this.pos); const L = this.dir.length(); if (L > 0.01) this.dir.multiplyScalar(1 / L); sp = Math.min(this.spd, L * 4);
      } else { this.pos.y = G.damp(this.pos.y, k === 'plane' ? 1.3 : 1.5, 4, dt); }
      this.pos.addScaledVector(this.dir, sp * dt); inArena(this.pos, 0.3);
      m.position.copy(this.pos);
      if (k === 'shuriken') { m.userData.spin.rotation.y += dt * 22; }
      else if (k === 'butterfly') { const w = m.userData.wings, f = Math.sin(this.t * 26) * 0.9; w[0].rotation.z = f; w[1].rotation.z = -f; m.rotation.y = Math.atan2(this.dir.x, this.dir.z); }
      else if (k === 'snake') { // corpo segue a cabeça
        this.trail.unshift(this.pos.clone()); if (this.trail.length > 60) this.trail.pop();
        const segs = m.userData.segs; m.position.set(0, 0, 0);
        for (let i = 0; i < segs.length; i++) { const p = this.trail[Math.min(this.trail.length - 1, i * 3)]; segs[i].position.copy(p).setY(0.08 + Math.sin(this.t * 10 - i * 0.7) * 0.04); const q = this.trail[Math.min(this.trail.length - 1, i * 3 + 2)]; segs[i].rotation.y = Math.atan2(p.x - q.x, p.z - q.z) + Math.sin(this.t * 8 - i) * 0.2; }
        if (Math.random() < 0.3) PP().emit({ p: this.pos, v: tv.set(0, 0.6, 0), life: 0.5, size: 0.05 });
      } else { m.lookAt(tv.copy(this.pos).add(this.dir)); if (m.userData.crane) G.paperFold(m.userData.crane, 3, 0.5 + 0.5 * Math.sin(this.t * 18)); }
      // encostou: explode; tempo acabou: explode
      const touch = o && alive(o) && G.bodyDist(o, k === 'snake' ? this.pos.clone().setY(0.4) : this.pos) < 1.05;
      if (touch && !this.chain || this.t > this.life || (this.fuse != null && (this.fuse -= dt) <= 0)) { this.boom(); return false; }
      return true;
    }
    boom() {
      if (this.done) return; this.done = true; unctl(this.owner, this);
      const c = this.owner, p = this.pos.clone().setY(Math.max(0.4, this.pos.y));
      G.SFX.play('paBurst', 0.7); FX.shake(0.2);
      PP().burst(p, low() ? 10 : 24, { speed: 7, life: 1.2, grav: 3 });
      FX.ring(p.clone().setY(0.08), 0.2, this.rad, 0.3, { color: 0xffffff, alpha: 0.5 });
      for (const o of foes(c)) {
        if (flatD(o.pos, p) > this.rad || Math.abs(o.pos.y + 1 - p.y) > 2.2) continue;
        const r = hitF(c, o, { dmg: this.dmg, kb: 5, up: 2, stun: 0.4 }, p, dirTo(p, o.pos));
        if (ok(r)) { if (this.root) { o.rootT = Math.max(o.rootT, this.root); wrapLegs(o, this.root); } if (this.slow) o.slowT = Math.max(o.slowT, this.slow); }
      }
      if (this.mesh) this.mesh.visible = false;
      if (this.next) this.next();
    }
  }
  A.paGuided = (c, p) => {
    const st = stOf(c); if (!st) return;
    const n = p.n || 1, list = [];
    const from = st.rig.jointPos(p.kind === 'snake' || p.kind === 'frog' ? 'hips' : 'handL');
    G.papelTear(c, p.kind === 'snake' ? 'foreR' : 'handL', 0.5, 0.8);
    G.SFX.play('paFolds', 0.6);
    G.papelDo(c, { dur: 0.8, clip: clip('throw', [[0, 'paSt'], [0.25, 'psWind', 'out'], [0.4, 'psThrust', 'snap'], [0.8, 'paSt', 'sine']]) });
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      const dir = c.fwdV.clone().applyAxisAngle(tv.set(0, 1, 0), u * 1.0);
      const pos = from.clone().addScaledVector(G.right(c.yaw), u * 0.8);
      if (p.kind === 'snake') pos.y = 0.08;
      const e = new Guided(Object.assign({ owner: c, pos, dir, ph: i * 1.7 }, p, { scale: p.scale || 1 }));
      if (p.kind === 'butterfly') e.fuse = 2.2 + i * 0.6;
      list.push(e); add(e);
    }
    // explodem uma por vez (bando / borboletas): o J estoura a próxima
    if (p.one || p.chain) { c._paCtl = (c._paCtl || []).filter((e) => !list.includes(e)); const q = list.slice(); const nx = () => { const e = q.shift(); if (e) { c._paCtl.push({ boom: () => { e.boom(); if (q.length) nx(); } }); } }; nx(); }
  };

  // papel subindo pelas pernas (prende)
  function wrapLegs(o, t, h = 1.0) {
    const g = grp(), N = low() ? 8 : 16, sheets = [];
    for (let i = 0; i < N; i++) { const s = G.paperSheet(0.28, 0.3, i % 3 ? C().PAPER : C().PAPER2); s.castShadow = false; const a = i * 2.4; s.userData = { a, y: (i / N) * h }; g.add(s); sheets.push(s); }
    G.scene.add(g); G.SFX.play('paWrap', 0.7);
    add({ owner: o, update(dt) {
      this.t += dt; const k = G.clamp(this.t / 0.45, 0, 1), out = G.clamp((t - this.t) / 0.3, 0, 1);
      g.position.set(o.pos.x, o.pos.y, o.pos.z);
      for (const s of sheets) { const u = s.userData, vis = k * h >= u.y; s.visible = vis && out > 0; s.position.set(Math.cos(u.a) * 0.3, u.y, Math.sin(u.a) * 0.3); s.rotation.set(0, -u.a + Math.PI / 2, 0.25); s.scale.setScalar(0.3 * out + 0.001); }
      if (this.t > t) { PP().burst(o.pos.clone().setY(0.5), 8, { speed: 3 }); return false; }
      return true;
    }, cleanup() { G.scene.remove(g); } });
  }
  G.papelWrapLegs = wrapLegs;

  // ======================================================================
  // DEFESA
  // ======================================================================
  A.paCocoon = (c, p) => {
    const T0 = p.t || 4, g = grp(), N = low() ? 10 : 22, sheets = [];
    for (let i = 0; i < N; i++) { const s = G.paperSheet(0.42, 0.5, i % 3 ? C().PAPER : C().PAPER2); s.castShadow = false; const a = i * 2.39996, y = (i / N) * 1.9; s.userData = { a, y }; g.add(s); sheets.push(s); }
    G.scene.add(g); G.SFX.play('paWrap', 0.8);
    c.addBuff('shieldHp', T0, { hp: p.hp || 160 });
    add({ owner: c, update(dt) {
      this.t += dt; const k = G.clamp(this.t / 0.5, 0, 1);
      g.position.copy(c.pos); g.rotation.y += dt * 0.6;
      const left = c.buffs.shieldHp ? c.buffs.shieldHp.hp / (p.hp || 160) : 0;
      for (let i = 0; i < N; i++) { const s = sheets[i], u = s.userData, on = i / N < left + 0.05; s.visible = on && k * 1.9 >= u.y; const r = 0.55 - Math.abs(u.y - 0.95) * 0.12; s.position.set(Math.cos(u.a) * r, u.y, Math.sin(u.a) * r); s.rotation.set(0, -u.a + Math.PI / 2, 0.2); }
      if (!c.buffs.shieldHp || this.t > T0 || c.state === 'dead') {
        // estoura para fora e empurra
        PP().burst(chest(c), low() ? 12 : 30, { speed: 9, life: 1 }); G.SFX.play('paBurst', 0.8);
        for (const o of foes(c)) if (flatD(o.pos, c.pos) < 3.2) hitF(c, o, { dmg: 18, kb: 12, up: 3 }, null, dirTo(c.pos, o.pos));
        return false;
      }
      return true;
    }, cleanup() { G.scene.remove(g); if (c.buffs.shieldHp) delete c.buffs.shieldHp; } });
  };
  A.paSkin = (c, p) => {
    const N = p.n || 6, T0 = p.t || 8;
    const bones = ['chest', 'spine', 'armL', 'legL', 'legR', 'head'], pieces = [];
    for (let i = 0; i < N; i++) { const s = G.paperSheet(0.22, 0.26, i % 2 ? C().PAPER : C().PAPER2); s.castShadow = false; const b = bones[i % bones.length]; c.rig.j[b].add(s); s.position.set(G.rand(-0.06, 0.06), b === 'head' ? 0.12 : -0.12, b === 'head' ? 0.12 : 0.14); s.rotation.set(-0.2, G.rand(-0.3, 0.3), G.rand(-0.4, 0.4)); s.scale.setScalar(0.001); pieces.push(s); }
    G.SFX.play('paWrap', 0.7); say(c, 'PELE DE PAPEL');
    let n = N;
    c.addBuff('armor', T0, { val: 0.35, end: () => {} });
    const hp0 = { v: c.hp };
    add({ owner: c, update(dt) {
      this.t += dt;
      for (let i = 0; i < pieces.length; i++) pieces[i].scale.setScalar(i < n ? Math.max(0.001, G.clamp(this.t * 4 - i * 0.3, 0, 1) * 0.24) : 0.001);
      if (c.hp < hp0.v - 1) { hp0.v = c.hp; n--; const pc = pieces[n]; if (pc) PP().burst(pc.getWorldPosition(tv), 5, { speed: 4 }); G.SFX.play('paTear', 0.5); } else hp0.v = Math.max(hp0.v, c.hp);
      if (n <= 0 || this.t > T0 || !c.buffs.armor) { if (c.buffs.armor) delete c.buffs.armor; return false; }
      return true;
    }, cleanup() { for (const s of pieces) s.parent && s.parent.remove(s); } });
  };
  // leque: rebate (defesa) ou varre (ataque)
  const FANG = (() => { const g = new T.BufferGeometry(), v = [], N = 14; for (let i = 0; i < N; i++) { const a0 = -1.2 + (i / N) * 2.4, a1 = -1.2 + ((i + 1) / N) * 2.4, z = i % 2 ? 0.08 : -0.08; v.push(0, 0, 0, Math.sin(a0) * 1.6, Math.cos(a0) * 1.6, z, Math.sin(a1) * 1.6, Math.cos(a1) * 1.6, -z); } g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.userData.keep = true; return g; })();
  A.paFan = (c, p) => {
    const st = stOf(c); if (!st) return;
    const fan = new T.Mesh(FANG, G.paperMat(C().PAPER)), rib = new T.Mesh(FANG, G.paperMat(C().RED)); rib.scale.setScalar(0.35); rib.position.z = 0.01; fan.add(rib);
    fan.castShadow = !low();
    st.rig.j.handL.add(fan); fan.position.set(0, -0.1, 0); fan.rotation.set(-Math.PI / 2, 0, 0); fan.scale.setScalar(0.001);
    G.SFX.play('paFolds', 0.8);
    const sweep = p.mode === 'sweep';
    const dur = sweep ? 0.9 : (p.t || 2.5) + 0.3;
    if (!sweep) { c.addBuff('paGuard', p.t || 2.5, { mode: 'fan' }); }
    let hitDone = false;
    G.papelDo(c, { dur, spd: 16,
      clip: sweep ? clip('fanS', [[0, 'paSt'], [0.2, 'psCut', 'out'], [0.38, 'psCutEnd', 'snap'], [0.9, 'paSt', 'sine']]) : clip('fanG', [[0, 'paSt'], [0.2, 'psOpen', 'out'], [0.35, 'psHug', 'snap'], [2.5, 'psHug'], [2.8, 'paSt', 'sine']]),
      place: (Aq, s, out) => { const d = dirTo(c.pos, c.opp.pos); return out.copy(c.pos).addScaledVector(d, sweep ? 1.4 : 1.0).setY(c.pos.y + 0.2); },
      tick: (Aq, s, dt) => {
        const k = G.clamp(Aq.t / 0.25, 0, 1), out = G.clamp((dur - Aq.t) / 0.2, 0, 1);
        fan.scale.setScalar(Math.max(0.001, G.E.back(k) * out * (sweep ? 1.3 : 1.6)));
        if (sweep && !hitDone && Aq.t > 0.38) {
          hitDone = true; G.SFX.play('paWhoosh', 0.9);
          const fw = G.fwd(s.yaw);
          for (const o of foes(c)) { const d = tv.copy(o.pos).sub(s.pos).setY(0); if (d.length() < 4.2 && d.normalize().dot(fw) > 0.25) hitF(c, o, { dmg: p.dmg || 28, kb: 14, up: 3 }, null, fw); }
          for (let i = 0; i < (low() ? 8 : 18); i++) PP().emit({ p: s.pos.clone().setY(s.pos.y + 1.2), v: fw.clone().multiplyScalar(G.rand(6, 11)).add(tv.set(G.rand(-3, 3), G.rand(-0.5, 1.5), G.rand(-3, 3))), life: 0.9 });
        }
      },
      end: () => { fan.parent && fan.parent.remove(fan); if (!sweep && c.buffs.paGuard) delete c.buffs.paGuard; } });
  };
  // defesas que anulam golpes: leque (de frente), contra-ataque, tsurus de guarda
  G.papelGuardHit = (tgt, o) => {
    const g = tgt.buffs.paGuard; if (!g) return undefined;
    const src = o.src, dir = dirTo(tgt.pos, src.pos);
    if (g.mode === 'fan') {
      if (G.fwd(tgt.yaw).dot(dir) < -0.2) return undefined; // só de frente
      FX.text(chest(tgt).setY(tgt.pos.y + 2), 'REBATIDO', 'parry'); G.SFX.play('paCut', 0.8); PP().burst(chest(tgt).addScaledVector(dir, 1), 6, { speed: 4, dir, dirK: 4 });
      if (src.pos.distanceTo(tgt.pos) < 4.5 && !o.minor) hitF(tgt, src, { dmg: 16, kb: 6 }, null, dir);
      else if (!o.minor) add(new Crane({ owner: tgt, pos: chest(tgt).addScaledVector(dir, 1), yaw: tgt.yaw, foldT: 0.01, dmg: 14, spd: 18, scale: 0.5 }));
      return false;
    }
    if (g.mode === 'counter') {
      if (o.minor) return undefined;
      delete tgt.buffs.paGuard;
      tgt.inv = Math.max(tgt.inv, 0.4);
      // o corpo dobra para o lado e o stand corta de volta
      const side = G.right(tgt.yaw).multiplyScalar(Math.random() < 0.5 ? 1.3 : -1.3); tgt.pos.add(side); inArena(tgt.pos);
      FX.text(chest(tgt).setY(tgt.pos.y + 2), 'DOBRA!', 'parry'); G.SFX.play('paFold', 1); PP().burst(chest(tgt), 8, { speed: 3 });
      G.papelDo(tgt, { dur: 0.5, clip: clip('cnt', [[0, 'psCut'], [0.12, 'psCutEnd', 'snap'], [0.5, 'paSt', 'sine']]), spd: 30, place: (Aq, s, out) => out.copy(src.pos).addScaledVector(dirTo(src.pos, tgt.pos), 1.1).setY(src.pos.y + 0.2), ev: [[0.12, () => { G.SFX.play('paCut', 1); hitF(tgt, src, { dmg: g.dmg || 34, kb: 9, up: 3, heavy: true }); FX.streak(chest(src), dirTo(tgt.pos, src.pos), 2, { color: 0xffffff, life: 0.2 }); }]] });
      return false;
    }
    if (g.mode === 'cranes') {
      if (o.minor || !g.list || !g.list.length) return undefined;
      const cr = g.list.shift(); PP().burst(cr.getWorldPosition(tv), 8, { speed: 4 }); cr.visible = false;
      FX.text(chest(tgt).setY(tgt.pos.y + 2), 'TSURU!', 'parry'); G.SFX.play('paFlap', 0.8);
      if (!g.list.length) delete tgt.buffs.paGuard;
      return false;
    }
    return undefined;
  };
  A.paCounter = (c, p) => { c.addBuff('paGuard', p.t || 1.3, { mode: 'counter', dmg: p.dmg }); FX.glow(chest(c), 6, { color: 0xffffff, speed: 1 }); G.SFX.play('paFold', 0.5); };
  A.paGuardCranes = (c, p) => {
    const g = grp(), list = [];
    for (let i = 0; i < (p.n || 4); i++) { const m = G.paperCrane(0.4, i % 2 ? C().RED : C().PAPER); G.paperFold(m, 3); g.add(m); list.push(m); }
    G.scene.add(g); G.SFX.play('paFolds', 0.7);
    c.addBuff('paGuard', p.t || 10, { mode: 'cranes', list: list.slice() });
    add({ owner: c, update(dt) {
      this.t += dt; g.position.copy(c.pos);
      for (let i = 0; i < list.length; i++) { const a = this.t * 2.2 + i / list.length * Math.PI * 2, m = list[i]; m.position.set(Math.cos(a) * 1.0, 1.3 + Math.sin(this.t * 3 + i) * 0.2, Math.sin(a) * 1.0); m.rotation.y = -a; G.paperFold(m, 3, 0.5 + 0.5 * Math.sin(this.t * 14 + i)); }
      const b = c.buffs.paGuard; return !!(b && b.mode === 'cranes') && this.t < (p.t || 10);
    }, cleanup() { G.scene.remove(g); } });
  };
  // boneco de papel: um bonequinho de folhas parecido com você fica no lugar; você aparece atrás dele
  A.paDecoy = (c) => {
    const o = c.opp, g = grp(), P = G.paperMat(C().PAPER), K = G.paperMat(C().INK);
    const parts = [[0, 1.05, 0, 0.36, 0.7, 0.22, K], [0, 1.62, 0, 0.22, 0.24, 0.2, P], [0.12, 0.45, 0, 0.13, 0.85, 0.15, K], [-0.12, 0.45, 0, 0.13, 0.85, 0.15, K], [0.24, 1.0, 0, 0.1, 0.6, 0.1, K]];
    for (const [x, y, z, sx, sy, sz, m] of parts) { const b = new T.Mesh(boxG(), m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); g.add(b); }
    const hat = new T.Mesh(new T.ConeGeometry(0.4, 0.06, 10), K); hat.position.y = 1.78; g.add(hat); const tip = new T.Mesh(new T.ConeGeometry(0.15, 0.4, 6), K); tip.position.y = 2.0; tip.rotation.x = -0.3; g.add(tip);
    g.position.copy(c.pos); g.rotation.y = c.yaw; G.scene.add(g);
    PP().burst(chest(c), 12, { speed: 4 }); G.SFX.play('paBurst', 0.6);
    const behind = o.pos.clone().addScaledVector(G.fwd(o.yaw), -1.6); inArena(behind);
    c.pos.copy(behind); c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z); c.inv = Math.max(c.inv, 0.35);
    PP().burst(chest(c), 10, { speed: 3 });
    if (c.pst && c.pst.on) c.pst.pos.copy(G.papelHome(c, tv));
    // a IA ataca o boneco por um tempo (o lapso de visão usa a mesma ideia)
    if (o && !isHuman(o)) { o._paDecoyT = 1.2; }
    add({ owner: c, update(dt) { this.t += dt; if (this.t > 2.5) { PP().burst(g.position.clone().setY(1), 16, { speed: 5 }); return false; } g.rotation.z = Math.sin(this.t * 2) * 0.03; return true; }, cleanup() { G.scene.remove(g); } });
  };

  // ======================================================================
  // MONTES DE PAPEL NO CHÃO
  // ======================================================================
  function pileMesh(r = 0.7, n) {
    const g = grp(); n = n || (low() ? 8 : 16);
    for (let i = 0; i < n; i++) { const s = G.paperSheet(G.rand(0.3, 0.5), G.rand(0.3, 0.5), i % 3 ? C().PAPER : C().PAPER2); s.castShadow = false; const a = Math.random() * 6.28, d = Math.random() * r; s.position.set(Math.cos(a) * d, Math.random() * 0.25 * (1 - d / r), Math.sin(a) * d); s.rotation.set(G.rand(-1.4, -0.4), Math.random() * 6.28, G.rand(-0.5, 0.5)); g.add(s); }
    return g;
  }
  A.paFlow = (c, p) => {
    const T0 = p.t || 1.3, pile = pileMesh(0.8); G.scene.add(pile);
    c.hidden = true; c.rig.setVisible(false); c.inv = Math.max(c.inv, T0 + 0.1);
    if (c.pst && c.pst.on) c.pst.hide = T0 + 0.2;
    PP().burst(chest(c), 14, { speed: 4 }); G.SFX.play('paPile', 0.9);
    add({ owner: c, update(dt) {
      this.t += dt;
      const o = c.opp, inp = c.inp, ml = Math.hypot(inp.mx, inp.mz);
      const dir = ml > 0.1 ? tv.set(inp.mx / ml, 0, inp.mz / ml) : dirTo(c.pos, o.pos);
      if (flatD(c.pos, o.pos) > 1.0) c.pos.addScaledVector(dir, 11 * dt); inArena(c.pos);
      pile.position.set(c.pos.x, 0, c.pos.z); pile.rotation.y += dt * 4;
      if (Math.random() < (low() ? 0.4 : 0.9)) PP().emit({ p: tv2.set(c.pos.x, 0.1, c.pos.z), v: tv3.set(G.rand(-1, 1), 1.2, G.rand(-1, 1)), life: 0.8, size: 0.07 });
      if (this.t >= T0) { // ressurge com gancho
        c.hidden = false; c.rig.setVisible(true);
        PP().burst(chest(c), 18, { speed: 6, upMin: 0.4 }); G.SFX.play('paBurst', 0.7);
        for (const f of foes(c)) if (flatD(f.pos, c.pos) < 2.2) hitF(c, f, { dmg: p.dmg || 32, kb: 3, up: 11, heavy: true });
        return false;
      }
      return true;
    }, cleanup() { G.scene.remove(pile); if (c.hidden) { c.hidden = false; c.rig.setVisible(true); } } });
  };
  A.paWave = (c, p) => {
    const fw = c.fwdV.clone(), start = c.pos.clone(), len = p.len || 14, hit = new Set();
    G.SFX.play('paSwarm', 0.8);
    add({ owner: c, update(dt) {
      this.t += dt; const d = this.t * 15; if (d > len) return false;
      const front = start.clone().addScaledVector(fw, d), rt = G.right(Math.atan2(fw.x, fw.z));
      for (let i = 0; i < (low() ? 3 : 7); i++) PP().emit({ p: front.clone().addScaledVector(rt, G.rand(-1.4, 1.4)).setY(0.05), v: fw.clone().multiplyScalar(G.rand(4, 8)).setY(G.rand(2, 4)), life: 0.7, size: G.rand(0.08, 0.15), grav: 9 });
      for (const o of foes(c)) if (!hit.has(o) && flatD(o.pos, front) < 1.6 && o.pos.y < 1) { hit.add(o); hitF(c, o, { dmg: p.dmg || 26, kb: 7, up: 6 }, null, fw); }
      return true;
    } });
  };
  A.paPileTrap = (c, p) => {
    const o = c.opp, at = o.pos.clone().setY(0), g = pileMesh(1.0); g.position.copy(at); g.scale.setScalar(0.01); G.scene.add(g);
    G.SFX.play('paPile', 1);
    add({ owner: c, update(dt) {
      this.t += dt;
      g.scale.setScalar(Math.max(0.01, G.E.back(G.clamp(this.t / 0.35, 0, 1)) * 1.2));
      if (!this.done && this.t > 0.3) { this.done = true; for (const f of foes(c)) if (flatD(f.pos, at) < 1.6 && f.pos.y < 0.8) { const r = hitF(c, f, { dmg: p.dmg || 18, kb: 0, stun: 0.5 }); if (ok(r)) { f.rootT = Math.max(f.rootT, p.root || 2); wrapLegs(f, p.root || 2, 0.8); } } }
      if (this.t > (p.root || 2) + 0.4) { g.scale.multiplyScalar(0.9); if (this.t > (p.root || 2) + 0.8) return false; }
      return true;
    }, cleanup() { G.scene.remove(g); } });
  };
  A.paTrail = (c, p) => {
    const T0 = p.t || 7, spots = [];
    say(c, 'TRILHA'); G.SFX.play('paPile', 0.6);
    add({ owner: c, update(dt) {
      this.t += dt;
      if (this.t < T0 && (this.k = (this.k || 0) - dt) <= 0) { this.k = 0.25; const m = pileMesh(0.5, low() ? 3 : 6); m.position.set(c.pos.x, 0, c.pos.z); G.scene.add(m); spots.push({ m, t: 0, p: c.pos.clone() }); }
      for (let i = spots.length - 1; i >= 0; i--) { const s = spots[i]; s.t += dt; if (s.t > 4) { G.scene.remove(s.m); spots.splice(i, 1); continue; } for (const o of foes(c)) if (flatD(o.pos, s.p) < 0.9) o.slowT = Math.max(o.slowT, 0.4); }
      return this.t < T0 + 4;
    }, cleanup() { for (const s of spots) G.scene.remove(s.m); } });
  };
  A.paEmerge = (c, p) => {
    const st = stOf(c); if (!st) return;
    let pile = null;
    G.papelDo(c, { dur: 1.5, manual: true, clip: clip('emerge', [[0, 'paSt'], [0.3, 'psSmash', 'out'], [0.85, 'psSmash'], [0.95, 'psLift', 'snap'], [1.5, 'paSt', 'sine']]), ev: [
      [0.05, (Aq, s) => { pile = pileMesh(0.8); pile.position.copy(s.pos).setY(0); G.scene.add(pile); G.SFX.play('paPile', 1); }],
      [0.45, (Aq, s) => { s.hide = 0.5; if (pile) { const o = c.opp; pile.position.set(o.pos.x, 0, o.pos.z); } }],
      [0.92, (Aq, s) => { const o = c.opp; s.pos.set(o.pos.x, -1, o.pos.z); Aq.up = true; PP().burst(o.pos.clone().setY(0.2), 16, { speed: 6, upMin: 0.4 }); for (const f of foes(c)) if (flatD(f.pos, o.pos) < 1.8) hitF(c, f, { dmg: p.dmg || 34, kb: 2, up: 12, heavy: true }); G.SFX.play('paBurst', 0.8); }],
    ], tick: (Aq, s, dt) => { if (Aq.t < 0.45) s.pos.y = G.damp(s.pos.y, -1.5, 5, dt); else if (Aq.up) s.pos.y = G.damp(s.pos.y, c.opp.pos.y + 0.6, 9, dt); },
    end: (Aq, s) => { if (pile) G.scene.remove(pile); s.pos.copy(G.papelHome(c, tv)); PP().burst(s.pos.clone().setY(s.pos.y + 1), 8, { speed: 3 }); } });
  };

  // ======================================================================
  // O STAND ENVOLVENDO O ADVERSÁRIO
  // ======================================================================
  A.paWrap = (c, p) => {
    const st = stOf(c); if (!st) return;
    const o = c.opp, mode = p.mode || 'hold', T0 = p.t || 2;
    let caught = false, wrap = null, sheets = [];
    G.papelDo(c, { dur: 0.55 + T0 + 0.5, spd: 13, clip: clip('wrap' + mode, [[0, 'paSt'], [0.15, 'psOpen', 'out'], [0.5, 'psHug', 'snap'], [0.55 + T0, 'psHug'], [1.05 + T0, 'paSt', 'sine']]),
      place: (Aq, s, out) => caught ? out.copy(o.pos).addScaledVector(dirTo(o.pos, c.pos), 0.35).setY(o.pos.y + 0.1) : out.copy(o.pos).addScaledVector(dirTo(o.pos, c.pos), 1.0).setY(o.pos.y + 0.2),
      ev: [[0.5, (Aq, s) => {
        if (G.bodyDist(o, s.pos.clone().setY(s.pos.y + 1)) > 2.2 || !alive(o)) { G.SFX.play('paWhoosh', 0.5); Aq.t = Aq.dur - 0.4; return; }
        const r = hitF(c, o, { dmg: mode === 'blind' ? p.dmg : 6, kb: 0, stun: 0.6 });
        if (!ok(r)) { Aq.t = Aq.dur - 0.4; return; }
        caught = true; G.SFX.play('paWrap', 1);
        s.hide = mode === 'blind' ? 0 : T0 + 0.1; // o stand vira a folha que embrulha
        wrap = grp(); const N = low() ? 10 : 22, H = mode === 'blind' ? 0.35 : 1.9, y0 = mode === 'blind' ? 1.45 : 0;
        for (let i = 0; i < N; i++) { const sh = G.paperSheet(0.5, 0.55, i % 3 ? C().PAPER : C().PAPER2); sh.castShadow = false; sh.userData = { a: i * 2.39996, y: y0 + (i / N) * H }; wrap.add(sh); sheets.push(sh); }
        G.scene.add(wrap);
        if (mode === 'blind') { o.blindT = Math.max(o.blindT || 0, T0); o.sblindT = Math.max(o.sblindT || 0, T0); say(o, 'CEGO'); }
        else { o.rootT = Math.max(o.rootT, T0); o.stun = Math.max(o.stun || 0, mode === 'fold' ? T0 : 0.2); if (o.state === 'free' || o.state === 'move') { o.endMove(true); o.state = 'hit'; o.stun = Math.max(o.stun, Math.min(T0, 1.2)); } }
      }]],
      tick: (Aq, s, dt) => {
        if (!caught || !wrap) return;
        const k = G.clamp((Aq.t - 0.5) / 0.35, 0, 1), left = 0.55 + T0 - Aq.t;
        wrap.position.copy(o.pos); wrap.rotation.y += dt * (mode === 'throw' ? 14 : 1.2);
        for (const sh of sheets) { const u = sh.userData, rr = mode === 'blind' ? 0.2 : 0.42 - Math.abs(u.y - 0.95) * 0.1; sh.visible = k * 1.2 > (u.y - (mode === 'blind' ? 1.45 : 0)) / 1.9 * 1.2 || mode === 'blind'; sh.position.set(Math.cos(u.a) * rr, u.y, Math.sin(u.a) * rr); sh.rotation.set(0, -u.a + Math.PI / 2, 0.15); sh.scale.setScalar(mode === 'blind' ? 0.25 : 0.5); }
        if (mode === 'hold' && (Aq._d = (Aq._d || 0) - dt) <= 0) { Aq._d = 0.4; hitF(c, o, { dmg: (p.dmg || 30) / (T0 / 0.4), kb: 0, stun: 0.45, minor: true }); }
        if (mode === 'throw') { o.pos.y = Math.min(1.2, (Aq.t - 0.5) * 2); o.vel.set(0, 0, 0); }
        if (left <= 0 && !Aq.fin) {
          Aq.fin = true;
          PP().burst(chest(o), low() ? 14 : 30, { speed: 8 }); G.SFX.play('paBurst', 0.9);
          if (mode === 'throw') hitF(c, o, { dmg: p.dmg || 38, kb: 18, up: 7, heavy: true }, null, dirTo(c.pos, o.pos));
          else if (mode === 'fold') { hitF(c, o, { dmg: p.dmg || 44, kb: 4, up: 9, heavy: true }); FX.shake(0.4); }
          else if (mode === 'hold') hitF(c, o, { dmg: 8, kb: 6, up: 2 });
          wrap.visible = false; s.hide = 0;
        }
      },
      end: () => { if (wrap) G.scene.remove(wrap); } });
  };

  // ======================================================================
  // CERCOS
  // ======================================================================
  // CÍRCULO DE PAPEL (e variantes: fio de tsurus, muro em espiral): fecha, engrossa e prende
  A.paCircle = (c, p) => {
    const o = c.opp, cen = o.pos.clone().setY(0), R0 = p.R || 8, T0 = p.t || 3.2;
    const N = low() ? 34 : (p.cranes ? 44 : 64), g = grp(), items = [];
    for (let i = 0; i < N; i++) {
      const m = p.cranes ? G.paperCrane(0.32, i % 4 ? C().PAPER : C().RED) : G.paperSheet(0.42, 0.5, i % 5 ? C().PAPER : C().PAPER2);
      if (p.cranes) G.paperFold(m, 3);
      m.castShadow = false; m.userData = { a: i / N * Math.PI * 2 + G.rand(-0.03, 0.03), j: G.rand(0.85, 1.15), lay: i % 3 };
      g.add(m); items.push(m);
    }
    // fio (anel fino) que aparece primeiro
    const line = new T.Mesh(new T.TorusGeometry(1, 0.02, 4, low() ? 40 : 72), G.paperMat(C().PAPER)); line.rotation.x = Math.PI / 2; line.position.y = 0.05; g.add(line);
    g.position.copy(cen); G.scene.add(g);
    G.SFX.play('paSwarm', 0.9); say(c, p.cranes ? 'FIO DE TSURUS' : p.spiral ? 'ESPIRAL' : 'CÍRCULO DE PAPEL');
    let closed = false;
    const ent = add({ owner: c, update(dt) {
      this.t += dt; const t = this.t;
      const k = G.clamp(t / T0, 0, 1);
      const r = Math.max(0.55, R0 * (1 - G.E.in(k) * 0.93)); // fecha (mais rápido no fim)
      const thick = 0.15 + k * 1.6;                          // engrossa: mais folhas e mais altas
      line.scale.set(r, r, 1);
      const spin = p.cranes ? t * 1.2 : 0;
      for (const m of items) {
        const u = m.userData, a = u.a + spin + (p.spiral ? (1 - k) * 3.5 * (u.a / 6.28) : 0);
        const rr = p.spiral ? r + (1 - k) * (u.a / 6.28) * 2.5 : r + (u.lay - 1) * 0.12 * k;
        const show = t > 0.2 + (u.lay * 0.35 + u.a / 6.28 * 0.25) * (T0 * 0.35);
        m.visible = show;
        if (!show) continue;
        m.position.set(Math.cos(a) * rr, p.cranes ? 0.6 + Math.sin(t * 3 + u.a * 4) * 0.25 + u.lay * 0.35 : 0, Math.sin(a) * rr);
        if (p.cranes) { m.rotation.y = -a; G.paperFold(m, 3, 0.5 + 0.5 * Math.sin(t * 16 + u.a * 5)); }
        else { m.rotation.set(0, -a + Math.PI / 2, (u.lay - 1) * 0.2); m.scale.set(0.42 + k * 0.15, (0.12 + thick * 0.75) * u.j, 0.42); }
      }
      // ninguém sai do círculo (só com esquiva enquanto ainda está fino)
      for (const f of foes(c)) {
        const d = flatD(f.pos, cen);
        if (!closed && d > r - 0.45 && d < r + 1.5 && !(f.state === 'dodge' && k < 0.45)) { const dd = Math.max(0.01, d); f.pos.x = cen.x + (f.pos.x - cen.x) / dd * (r - 0.45); f.pos.z = cen.z + (f.pos.z - cen.z) / dd * (r - 0.45); }
      }
      if (!closed && k >= 1) {
        closed = true; FX.shake(0.3); G.SFX.play('paWrap', 1);
        for (const f of foes(c)) if (flatD(f.pos, cen) < 1.6) { const rs = hitF(c, f, { dmg: p.dmg || 34, kb: 0, stun: 0.6, heavy: true }); if (ok(rs)) { f.rootT = Math.max(f.rootT, p.root || 2.5); wrapLegs(f, p.root || 2.5, 1.3); } }
        PP().burst(cen.clone().setY(0.5), low() ? 10 : 24, { speed: 4, upMin: 0.2 });
      }
      if (closed) { g.scale.setScalar(Math.max(0.01, 1 - (t - T0) / 0.5)); g.position.y = -(t - T0) * 0.5; return t < T0 + 0.5; }
      return true;
    }, cleanup() { G.scene.remove(g); line.geometry.dispose(); } });
    return ent;
  };
  // ANÉIS GÊMEOS: o de fora fecha, o de dentro abre; quem fica no meio é prensado
  A.paTwin = (c, p) => {
    const o = c.opp, cen = o.pos.clone().setY(0), T0 = p.t || 2.4, g = grp(), A1 = [], A2 = [], N = low() ? 18 : 30;
    for (let i = 0; i < N; i++) { const a = G.paperSheet(0.4, 0.9, C().PAPER), b = G.paperSheet(0.4, 0.9, C().RED); a.castShadow = b.castShadow = false; g.add(a); g.add(b); A1.push(a); A2.push(b); }
    g.position.copy(cen); G.scene.add(g); G.SFX.play('paSwarm', 0.8);
    let done = false;
    add({ owner: c, update(dt) {
      this.t += dt; const k = G.clamp(this.t / T0, 0, 1);
      const rOut = 6.5 - k * 4.6, rIn = 0.3 + k * 1.3;
      for (let i = 0; i < N; i++) { const a1 = i / N * 6.28 + this.t * 1.4, a2 = i / N * 6.28 - this.t * 1.8; A1[i].position.set(Math.cos(a1) * rOut, 0, Math.sin(a1) * rOut); A1[i].rotation.y = -a1 + Math.PI / 2; A2[i].position.set(Math.cos(a2) * rIn, 0, Math.sin(a2) * rIn); A2[i].rotation.y = -a2 + Math.PI / 2; }
      for (const f of foes(c)) { const d = flatD(f.pos, cen); if (d > rOut - 0.4) { const dd = Math.max(0.01, d); f.pos.x = cen.x + (f.pos.x - cen.x) / dd * (rOut - 0.4); f.pos.z = cen.z + (f.pos.z - cen.z) / dd * (rOut - 0.4); } else if (d < rIn + 0.4 && d > 0.01) { f.pos.x = cen.x + (f.pos.x - cen.x) / d * (rIn + 0.4); f.pos.z = cen.z + (f.pos.z - cen.z) / d * (rIn + 0.4); } }
      if (!done && k >= 1) { done = true; G.SFX.play('paBurst', 0.9); FX.shake(0.35); for (const f of foes(c)) if (flatD(f.pos, cen) < 2.6) hitF(c, f, { dmg: p.dmg || 36, kb: 2, up: 7, heavy: true }); PP().burst(cen.clone().setY(0.8), 20, { speed: 6 }); }
      if (done) { g.scale.setScalar(Math.max(0.01, 1 - (this.t - T0) / 0.4)); return this.t < T0 + 0.4; }
      return true;
    }, cleanup() { G.scene.remove(g); } });
  };
  // gaiola, labirinto hexagonal, lótus, estrela de kirigami, rede, fitas
  A.paCage = (c, p) => {
    const o = c.opp, cen = o.pos.clone().setY(0), kind = p.kind, T0 = p.t || 3, g = grp(), parts = [];
    g.position.copy(cen); G.scene.add(g);
    const P = G.paperMat(C().PAPER), R = G.paperMat(C().RED), K = G.paperMat(C().INK);
    let walls = [], boxR = 0;
    if (kind === 'cage') { // grades em quadrado
      const n = low() ? 4 : 6, s = 1.6;
      for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2 * s; const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 2.4, 5), i % 2 ? P : G.paperMat(C().PAPER2)); const x = side < 2 ? u : (side === 2 ? s : -s), z = side < 2 ? (side === 0 ? s : -s) : u; b.position.set(x, -1.2, z); g.add(b); parts.push(b); }
      const top = new T.Mesh(boxG(), P); top.scale.set(3.4, 0.05, 3.4); top.position.y = 2.4; top.visible = false; g.add(top); parts.top = top;
      boxR = s - 0.3;
    } else if (kind === 'hex') { // seis biombos com uma saída que gira
      for (let i = 0; i < 6; i++) { const w = grp(); const pn = new T.Mesh(boxG(), i % 2 ? P : G.paperMat(C().PAPER2)); pn.scale.set(2.3, 2, 0.06); pn.position.y = 1; w.add(pn); const fr = new T.Mesh(boxG(), K); fr.scale.set(2.35, 0.08, 0.08); fr.position.y = 2; w.add(fr); g.add(w); parts.push(w); }
    } else if (kind === 'lotus') {
      for (let i = 0; i < (low() ? 8 : 12); i++) { const pt = new T.Mesh(G.PAPEL.SHEET, i % 2 ? P : G.paperMat(0xf6c8d0)); const a = i / (low() ? 8 : 12) * 6.28; const piv = grp(); piv.rotation.y = -a + Math.PI / 2; piv.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2); pt.scale.set(1.5, 2.6, 1.5); piv.add(pt); g.add(piv); parts.push(piv); }
    } else if (kind === 'star') {
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const piv = grp(); piv.position.set(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4); piv.rotation.y = -a - Math.PI / 2; const bl = new T.Mesh(new T.ConeGeometry(0.4, 2.2, 3), i % 2 ? R : P); bl.scale.z = 0.15; bl.position.y = 1.1; piv.add(bl); g.add(piv); parts.push(piv); const ln = new T.Mesh(boxG(), K); ln.scale.set(0.04, 0.01, 2.6); ln.position.set(Math.cos(a) * 1.3, 0.03, Math.sin(a) * 1.3); ln.rotation.y = -a + Math.PI / 2; g.add(ln); }
    } else if (kind === 'net') {
      const net = grp(); for (let i = -3; i <= 3; i++) { const a = new T.Mesh(boxG(), i % 2 ? P : R); a.scale.set(4.2, 0.03, 0.12); a.position.z = i * 0.6; net.add(a); const b = new T.Mesh(boxG(), i % 2 ? R : P); b.scale.set(0.12, 0.03, 4.2); b.position.x = i * 0.6; net.add(b); }
      net.position.y = 7; g.add(net); parts.push(net);
    } else if (kind === 'ribbons') {
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.3; const r = new T.Mesh(boxG(), i % 2 ? R : P); r.userData = { a }; g.add(r); parts.push(r); }
    }
    G.SFX.play(kind === 'net' ? 'paWhoosh' : 'paFolds', 0.9);
    let done = false;
    add({ owner: c, update(dt) {
      this.t += dt; const t = this.t, k = G.clamp(t / 0.6, 0, 1);
      if (kind === 'cage') {
        for (const b of parts) b.position.y = G.lerp(-1.2, 1.2, G.E.back(k));
        parts.top.visible = k >= 1;
        if (k > 0.5) for (const f of foes(c)) { const dx = f.pos.x - cen.x, dz = f.pos.z - cen.z; if (Math.abs(dx) < boxR + 1.2 && Math.abs(dz) < boxR + 1.2) { f.pos.x = cen.x + G.clamp(dx, -boxR, boxR); f.pos.z = cen.z + G.clamp(dz, -boxR, boxR); if ((this.d = (this.d || 0) - dt) <= 0) { this.d = 1; hitF(c, f, { dmg: (p.dmg || 12) / 3, kb: 0, minor: true }); } } }
      } else if (kind === 'hex') {
        const gap = Math.floor(t / 1.2) % 6;
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, w = parts[i]; w.position.set(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6); w.rotation.y = -a + Math.PI / 2; w.scale.y = Math.max(0.01, G.E.back(k) * (i === gap ? 0.05 : 1)); }
        for (const f of foes(c)) { const d = flatD(f.pos, cen); if (d > 1.9 && d < 3.8) { const a = Math.atan2(f.pos.z - cen.z, f.pos.x - cen.x); const seg = ((Math.round(a / (6.28 / 6)) % 6) + 6) % 6; if (seg !== gap) { f.pos.x = cen.x + (f.pos.x - cen.x) / d * 1.9; f.pos.z = cen.z + (f.pos.z - cen.z) / d * 1.9; } } }
      } else if (kind === 'lotus') {
        const close = G.clamp((t - 0.6) / 0.6, 0, 1);
        for (const piv of parts) { piv.children[0].rotation.x = G.lerp(-0.2, 0.75, G.E.in(close)); piv.scale.setScalar(Math.max(0.01, k)); }
        for (const f of foes(c)) { const d = flatD(f.pos, cen); if (d > 1.8 && d < 3.5) { f.pos.x = cen.x + (f.pos.x - cen.x) / d * 1.8; f.pos.z = cen.z + (f.pos.z - cen.z) / d * 1.8; } }
        if (!done && close >= 1) { done = true; FX.shake(0.4); G.SFX.play('paBurst', 1); for (const f of foes(c)) if (flatD(f.pos, cen) < 2.4) hitF(c, f, { dmg: p.dmg || 40, kb: 1, up: 6, heavy: true }); PP().burst(cen.clone().setY(1.5), 20, { speed: 5 }); }
      } else if (kind === 'star') {
        const rise = G.clamp((t - 0.5) / 0.25, 0, 1);
        for (const piv of parts) { piv.scale.setScalar(Math.max(0.01, G.E.back(rise))); piv.children[0].rotation.x = -rise * 0.9; }
        if (!done && rise >= 1) { done = true; G.SFX.play('paCut', 1); for (const f of foes(c)) { const d = flatD(f.pos, cen); if (d < 3.6) hitF(c, f, { dmg: p.dmg || 36, kb: 6, up: 6, heavy: true }, null, dirTo(cen, f.pos)); } }
      } else if (kind === 'net') {
        const net = parts[0]; net.position.y = Math.max(0.15, 7 - G.E.in(k) * 7); net.rotation.y += dt;
        if (!done && k >= 1) { done = true; G.SFX.play('paWrap', 1); for (const f of foes(c)) if (flatD(f.pos, cen) < 2.4) { const r = hitF(c, f, { dmg: p.dmg || 16, kb: 0, stun: 0.6 }); if (ok(r)) { f.rootT = Math.max(f.rootT, p.root || 2); wrapLegs(f, p.root || 2, 1.0); } } }
      } else if (kind === 'ribbons') {
        for (const r of parts) { const a = r.userData.a, far = tv.set(Math.cos(a) * 8, 1.2, Math.sin(a) * 8), near = tv2.set(Math.cos(a) * 0.35, 1.0, Math.sin(a) * 0.35); const end = tv3.lerpVectors(far, near, G.E.in(k)); const L = far.distanceTo(end); r.position.copy(far).add(end).multiplyScalar(0.5); r.scale.set(0.08, 0.22, Math.max(0.01, L)); r.lookAt(end.clone().add(cen)); }
        if (!done && k >= 1) { done = true; G.SFX.play('paWrap', 1); for (const f of foes(c)) if (flatD(f.pos, cen) < 1.8) { const r = hitF(c, f, { dmg: p.dmg || 24, kb: 0, stun: 0.6 }); if (ok(r)) { f.rootT = Math.max(f.rootT, p.root || 2); wrapLegs(f, p.root || 2, 1.6); } } }
      }
      if (t > T0) { g.scale.y = Math.max(0.01, 1 - (t - T0) / 0.4); return t < T0 + 0.4; }
      return true;
    }, cleanup() { PP().burst(cen.clone().setY(0.8), 10, { speed: 3 }); G.scene.remove(g); } });
  };
  A.paCyclone = (c, p) => {
    const o = c.opp, cen = o.pos.clone().setY(0), T0 = p.t || 3;
    G.SFX.play('paSwarm', 1);
    add({ owner: c, update(dt) {
      this.t += dt;
      if (Math.random() < (low() ? 0.6 : 1)) for (let i = 0; i < (low() ? 2 : 4); i++) { const a = Math.random() * 6.28, r = G.rand(1.2, 3); PP().emit({ p: tv.set(cen.x + Math.cos(a) * r, G.rand(0.1, 2.5), cen.z + Math.sin(a) * r), v: tv2.set(-Math.sin(a) * 9, 1.2, Math.cos(a) * 9), life: 0.6, grav: 0, drag: 0.2, flutter: 0 }); }
      for (const f of foes(c)) { const d = flatD(f.pos, cen); if (d < 4) { const pull = dirTo(f.pos, cen); f.pos.addScaledVector(pull, Math.min(d, 2.4 * dt)); if ((this.d = (this.d || 0) - dt) <= 0) { this.d = 0.3; hitF(c, f, { dmg: p.dmg || 4, kb: 0, minor: true, stun: 0.35 }); } } }
      if (this.t > T0) { for (const f of foes(c)) if (flatD(f.pos, cen) < 3) hitF(c, f, { dmg: 16, kb: 10, up: 6 }, null, dirTo(cen, f.pos)); PP().burst(cen.clone().setY(1), 20, { speed: 8 }); return false; }
      return true;
    } });
  };
  A.paDogRing = (c, p) => {
    const st = stOf(c); if (!st) return;
    const o = c.opp, n = p.n || 5, dogs = [];
    st.hide = 3.4; PP().burst(st.rig.jointPos('chest'), 16, { speed: 4 });
    for (let i = 0; i < n; i++) { const m = G.paperDog(false); m.scale.setScalar(0.001); G.scene.add(m); dogs.push({ m, a: i / n * 6.28, atk: -1 }); }
    let turn = 0, nxt = 0.9;
    add({ owner: c, update(dt) {
      this.t += dt; const t = this.t;
      for (let i = 0; i < n; i++) {
        const d = dogs[i]; d.a += dt * 1.4;
        d.m.scale.setScalar(Math.max(0.001, G.E.back(G.clamp(t / 0.4 - i * 0.1, 0, 1)) * (t > 3.1 ? Math.max(0, 1 - (t - 3.1) / 0.3) : 1)));
        let r = 3.2;
        if (d.atk >= 0) { d.atk += dt; r = 3.2 - Math.sin(Math.min(1, d.atk / 0.45) * Math.PI) * 2.6; if (d.atk > 0.22 && !d.hit) { d.hit = true; G.SFX.play('paBark', 0.8); if (flatD(o.pos, d.m.position) < 1.4) hitF(c, o, { dmg: p.dmg || 12, kb: 2, stun: 0.35 }, d.m.position.clone().setY(0.6)); } if (d.atk > 0.45) d.atk = -1; }
        d.m.position.set(o.pos.x + Math.cos(d.a) * r, 0, o.pos.z + Math.sin(d.a) * r);
        d.m.rotation.y = d.atk >= 0 ? Math.atan2(o.pos.x - d.m.position.x, o.pos.z - d.m.position.z) : -d.a; G.paperRun(d.m, t + i);
      }
      if (t > nxt && t < 3) { nxt = t + 0.42; const d = dogs[turn++ % n]; d.atk = 0; d.hit = false; }
      return t < 3.4;
    }, cleanup() { for (const d of dogs) { PP().burst(d.m.position.clone().setY(0.4), 5, { speed: 3 }); G.scene.remove(d.m); } } });
  };

  // ======================================================================
  // SUPREMAS
  // ======================================================================
  A.paRain = (c, p) => {
    const o = c.opp, T0 = p.t || 2.6, list = [];
    G.SFX.play('paSwarm', 1); say(c, 'MIL TSURUS');
    add({ owner: c, update(dt) {
      this.t += dt;
      if (this.t < T0 && (this.k = (this.k || 0) - dt) <= 0) {
        this.k = low() ? 0.09 : 0.045;
        const m = G.paperCrane(0.5, Math.random() < 0.2 ? C().RED : C().PAPER); G.paperFold(m, 3);
        const tgt = o.pos.clone().add(tv.set(G.rand(-1.8, 1.8), 0, G.rand(-1.8, 1.8)));
        m.position.copy(tgt).add(tv.set(G.rand(-3, 3), G.rand(8, 11), G.rand(-3, 3))); G.scene.add(m);
        list.push({ m, tgt, v: tgt.clone().setY(1).sub(m.position).normalize().multiplyScalar(17), t: 0 });
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i]; q.t += dt; q.m.position.addScaledVector(q.v, dt); q.m.lookAt(tv.copy(q.m.position).add(q.v)); G.paperFold(q.m, 3, 0.5 + 0.5 * Math.sin(q.t * 25));
        let hit = false;
        for (const f of foes(c)) if (G.bodyDist(f, q.m.position) < 0.9) { hitF(c, f, { dmg: p.dmg || 7, kb: 0.5, stun: 0.3, minor: Math.random() < 0.6 }, q.m.position, q.v); hit = true; }
        if (hit || q.m.position.y < 0.1) { PP().burst(q.m.position, 3, { speed: 2.5 }); G.scene.remove(q.m); list.splice(i, 1); }
      }
      return this.t < T0 || list.length;
    }, cleanup() { for (const q of list) G.scene.remove(q.m); } });
  };
  A.paDragon = (c, p) => {
    const st = stOf(c); if (!st) return;
    const o = c.opp, N = low() ? 16 : 28, g = grp(), segs = [];
    for (let i = 0; i < N; i++) {
      const s = grp(); const b = new T.Mesh(new T.OctahedronGeometry(0.42 - i * 0.011, 0), G.paperMat(i % 2 ? C().PAPER : C().PAPER2)); b.scale.set(1, 0.7, 1.3); s.add(b);
      const fin = new T.Mesh(G.PAPEL.SHEET, G.paperMat(C().RED)); fin.scale.set(0.25, 0.35, 0.25); fin.position.y = 0.2; s.add(fin);
      if (i === 0) { const jaw = new T.Mesh(new T.ConeGeometry(0.35, 0.9, 4), G.paperMat(C().PAPER)); jaw.rotation.x = Math.PI / 2; jaw.position.z = 0.55; s.add(jaw); for (const sd of [1, -1]) { const h = new T.Mesh(new T.ConeGeometry(0.08, 0.6, 3), G.paperMat(C().RED)); h.position.set(0.18 * sd, 0.35, -0.1); h.rotation.set(-0.9, 0, 0.3 * sd); s.add(h); const e = new T.Mesh(new T.SphereGeometry(0.05, 6, 4), new T.MeshBasicMaterial({ color: 0xff2020 })); e.position.set(0.15 * sd, 0.12, 0.35); s.add(e); } }
      g.add(s); segs.push(s);
    }
    G.scene.add(g); st.hide = 4.6; st.busy = true;
    PP().burst(st.rig.jointPos('chest'), 24, { speed: 5 }); G.SFX.play('paForm', 1); say(c, 'DRAGÃO DE PAPEL');
    const path = [], head = st.pos.clone().setY(1.5), hv = new T.Vector3(0, 3, 0);
    let mode = 'fly', coilT = 0, done = false;
    add({ owner: c, update(dt) {
      this.t += dt; const t = this.t;
      if (mode === 'fly') {
        const want = o.pos.clone().setY(1.5 + Math.sin(t * 3) * 0.8);
        hv.lerp(want.sub(head).normalize().multiplyScalar(14), 1 - Math.exp(-2.2 * dt));
        head.addScaledVector(hv, dt);
        if (t > 0.8 && flatD(head, o.pos) < 1.6 || t > 2.6) { mode = 'coil'; G.SFX.play('paWrap', 1); o.rootT = Math.max(o.rootT, 2); o.endMove && o.endMove(true); o.state = 'hit'; o.stun = 2; }
      } else if (mode === 'coil') {
        coilT += dt; const a = coilT * 7, y = 0.3 + coilT * 0.9;
        head.set(o.pos.x + Math.cos(a) * 0.9, y, o.pos.z + Math.sin(a) * 0.9); o.vel.set(0, 0, 0);
        if ((this.d = (this.d || 0) - dt) <= 0) { this.d = 0.25; hitF(c, o, { dmg: 3, kb: 0, minor: true, stun: 0.5 }); }
        if (coilT > 1.7 && !done) { done = true; mode = 'end'; FX.shake(0.7); G.SFX.play('paBurst', 1); G.SFX.play('boom', 0.6); PP().burst(chest(o), low() ? 30 : 70, { speed: 11, life: 1.5 }); hitF(c, o, { dmg: p.dmg || 90, kb: 14, up: 9, heavy: true }); g.visible = false; }
      }
      path.unshift(head.clone()); if (path.length > N * 4) path.pop();
      for (let i = 0; i < N; i++) { const q = path[Math.min(path.length - 1, i * 3)], q2 = path[Math.min(path.length - 1, i * 3 + 2)]; segs[i].position.copy(q); if (q2 && q2 !== q) segs[i].lookAt(tv.copy(q).add(q).sub(q2)); }
      return mode !== 'end' || t < 0.1;
    }, cleanup() { G.scene.remove(g); if (st) { st.busy = false; st.hide = 0.3; } } });
  };
  A.paFinal = (c, p) => {
    const o = c.opp;
    const ring = A.paCircle(c, { R: 9, t: 2.0, root: 3.5, dmg: 20 });
    let big = null, k0 = -1;
    say(c, 'ORIGAMI FINAL');
    add({ owner: c, update(dt) {
      this.t += dt; const t = this.t;
      if (t > 2.05 && !big && alive(o)) { // dobra o adversário num tsuru gigante
        big = G.paperCrane(2.2, C().PAPER); big.position.copy(o.pos).setY(o.pos.y + 0.8); G.scene.add(big); k0 = t;
        o.rootT = Math.max(o.rootT, 3.4); o.hidden = true; o.rig.setVisible(false); o.endMove && o.endMove(true); o.state = 'hit'; o.stun = 3.4; o.inv = 0;
        G.SFX.play('paFolds', 1); FX.shake(0.4);
      }
      if (big) {
        const k = t - k0;
        G.paperFold(big, Math.min(3, k * 2.2), k > 1.4 ? 0.5 + 0.5 * Math.sin(k * 8) : 0);
        big.position.set(o.pos.x, o.pos.y + 0.8 + Math.max(0, k - 1.4) * 0.3, o.pos.z); big.rotation.y = k * 0.6;
        if (k > 3) { // desdobra com uma explosão
          o.hidden = false; o.rig.setVisible(true); G.scene.remove(big); big = null;
          PP().burst(chest(o), low() ? 40 : 90, { speed: 12, life: 1.6 }); FX.shake(0.9); G.SFX.play('paBurst', 1); G.SFX.play('boom', 0.8);
          hitF(c, o, { dmg: p.dmg || 120, kb: 12, up: 10, heavy: true });
          return false;
        }
      }
      return t < 6;
    }, cleanup() { if (big) G.scene.remove(big); if (o.hidden) { o.hidden = false; o.rig.setVisible(true); } } });
    return ring;
  };
  A.paRecall = (c, p) => {
    const L = PP().list; let n = 0;
    for (const q of L) { q.seek = () => chest(c); q.spd = 16; q.sk = 7; q.arrive = 0.4; q.life = q.t + 1.6; n++; }
    for (let i = 0; i < (low() ? 10 : 24); i++) { const a = Math.random() * 6.28, r = G.rand(3, 12); PP().emit({ p: tv.set(c.pos.x + Math.cos(a) * r, 0.05, c.pos.z + Math.sin(a) * r), v: tv2.set(0, 2, 0), seek: () => chest(c), spd: 14, sk: 5, life: 2 }); }
    G.SFX.play('paForm', 0.8);
    c.hp = Math.min(c.maxHp, c.hp + (p.hp || 60)); c.chi = Math.min(c.maxChi, c.chi + (p.chi || 30));
    FX.text(chest(c).setY(c.pos.y + 2.2), '+' + (p.hp || 60), 'heal');
  };
})();
