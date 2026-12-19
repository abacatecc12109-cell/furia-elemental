// Sistema de animação: camadas (locomoção + ação), keyframes com easing, crossfade, molas, pés no chão
(function () {
  const KEYS = G.JN.concat(['root']);
  const Z = [0, 0, 0];
  const lerp = G.lerp;

  const P = (G.P = {
    blend(a, b, t) {
      const o = {};
      for (let i = 0; i < KEYS.length; i++) {
        const n = KEYS[i], x = a[n], y = b[n];
        if (!x && !y) continue;
        const xa = x || Z, ya = y || Z;
        o[n] = [lerp(xa[0] || 0, ya[0] || 0, t), lerp(xa[1] || 0, ya[1] || 0, t), lerp(xa[2] || 0, ya[2] || 0, t)];
      }
      return o;
    },
    clone(a) { const o = {}; for (const k in a) o[k] = [a[k][0] || 0, a[k][1] || 0, a[k][2] || 0]; return o; },
    add(p, n, x, y, z) {
      const v = p[n] || (p[n] = [0, 0, 0]);
      v[0] = (v[0] || 0) + x; v[1] = (v[1] || 0) + y; v[2] = (v[2] || 0) + z;
    },
  });

  // compila clipe: keys [[t, pose, ease], ...]
  G.makeClip = (keys, opt = {}) => {
    const k = keys.map((q) => ({ t: q[0], p: G.getPose(q[1]), e: q[2] || 'io' }));
    return Object.assign({ k, dur: opt.dur || k[k.length - 1].t }, opt);
  };
  function evalClip(c, t) {
    const k = c.k;
    if (t <= k[0].t) return k[0].p;
    for (let i = 0; i < k.length - 1; i++) {
      if (t < k[i + 1].t) {
        const u = (t - k[i].t) / (k[i + 1].t - k[i].t);
        return P.blend(k[i].p, k[i + 1].p, (G.E[k[i + 1].e] || G.E.io)(u));
      }
    }
    return k[k.length - 1].p;
  }
  const UPPER = ['spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'];

  // --------- pose de locomoção procedural ---------
  function loco(A, L, dt) {
    if (A.style === 'web' && G.twLoco) return G.twLoco(A, L, dt); // aranha: guarda viva, corrida com braços para trás, pulos e pousos (teia-anim.js)
    if (A.style === 'portoes' && G.ptLoco) return G.ptLoco(A, L, dt); // oito portões: guarda do Lee (mão nas costas), quique, corrida ninja (portoes-anim.js)
    const earth = A.style === 'earth';
    const p = P.clone(G.getPose(A.oxStance || { earth: 'eStance', air: 'aStance', fire: 'fStance', water: 'wStance', smoke: 'sStance', star: 'tStance', stand: 'tStand', web: 'xStance', lapse: 'kStance', umbra: 'uStance', heaven: 'hStance', weather: 'wxStance', causa: 'cxStance', volt: 'vStance', rubber: 'rbStance', arqueiro: 'arStance', papel: 'paStance', portoes: 'ptStance' }[A.style] || 'aStance'));
    const t = A.t;
    // respiração
    const br = Math.sin(t * (earth ? 2.0 : 2.6));
    P.add(p, 'chest', br * 0.035, 0, 0);
    P.add(p, 'head', -br * 0.02, 0, 0);
    P.add(p, 'armL', br * 0.04, 0, br * 0.03);
    P.add(p, 'armR', br * 0.04, 0, -br * 0.03);
    if (A.style === 'stand') P.add(p, 'root', 0, Math.sin(t * 2.4) * 0.05, 0); // o stand flutua
    if (A.style === 'air' || A.style === 'water' || A.style === 'smoke') { // balanço leve, quase dançando
      P.add(p, 'root', 0, Math.sin(t * 3.2) * 0.015, 0);
      P.add(p, 'handL', Math.sin(t * 1.7) * 0.2, 0, 0);
      P.add(p, 'foreR', Math.sin(t * 1.3) * 0.15, 0, 0);
    }
    if (A.style === 'umbra') { // predador: peso passa de uma perna para a outra, garras abrem e fecham, cabeça fareja
      const w = Math.sin(t * 1.5), g = Math.max(0, Math.sin(t * 0.83));
      P.add(p, 'root', w * 0.018, Math.sin(t * 3) * 0.012, 0);
      P.add(p, 'hips', 0, w * 0.05, w * 0.02); P.add(p, 'chest', 0, -w * 0.07, -w * 0.03);
      P.add(p, 'handL', Math.sin(t * 2.1) * 0.22, 0, 0.1 * w); P.add(p, 'handR', Math.sin(t * 2.1 + 1.4) * 0.26, 0, 0.1 * w);
      P.add(p, 'foreR', Math.sin(t * 1.5 + 0.7) * 0.12, 0, 0); P.add(p, 'foreL', Math.sin(t * 1.5 + 2) * 0.1, 0, 0);
      P.add(p, 'head', 0, Math.sin(t * 0.7) * 0.12, g * g * g * 0.12);
    }
    // corrida
    const sp = L.speed;
    const amp = G.clamp(sp / (earth ? 6 : 7), 0, 1.2);
    A.ph += dt * (4.5 + sp * 1.25);
    A.walkW = G.damp(A.walkW, amp > 0.08 && L.grounded ? 1 : 0, 10, dt);
    let out = p;
    if (A.walkW > 0.01) {
      const s = Math.sin(A.ph), c = Math.cos(A.ph);
      const f = L.fx, sd = L.sx, a = Math.min(amp, 1);
      const sw = 0.75 * a;
      const r = {
        hips: [0.05 * a * f, 0.15 * s * f, 0],
        spine: [0.12 * a * f + 0.05, -0.1 * s * f, 0],
        chest: [0.05, -0.15 * s * f, -0.05 * sd],
        head: [-0.12 * a * f, 0.2 * s * f, 0],
        legL: [-s * sw * f, 0, s * 0.35 * a * sd + 0.06],
        shinL: [0.15 + Math.max(0, -c) * 1.25 * a, 0, 0],
        legR: [s * sw * f, 0, -s * 0.35 * a * sd - 0.06],
        shinR: [0.15 + Math.max(0, c) * 1.25 * a, 0, 0],
        footL: [Math.max(0, c) * 0.4 * a, 0, 0],
        footR: [Math.max(0, -c) * 0.4 * a, 0, 0],
      };
      if (earth || sp < 8) {
        r.armL = [s * 0.75 * a * f - 0.2, 0, 0.18]; r.foreL = [-1.2, 0, 0];
        r.armR = [-s * 0.75 * a * f - 0.2, 0, -0.18]; r.foreR = [-1.2, 0, 0];
      } else { // corredor do ar: braços para trás
        r.armL = [1.1, 0, 0.35 + s * 0.05]; r.foreL = [-0.1, 0, 0];
        r.armR = [1.1, 0, -0.35 - s * 0.05]; r.foreR = [-0.1, 0, 0];
        r.spine[0] += 0.25; r.head[0] -= 0.25;
      }
      if (A.style === 'umbra') { // corre baixo, tronco quase deitado, garras arrastando atrás
        const fr = Math.max(0, f) * a;
        r.spine[0] += 0.2 * fr; r.chest[0] += 0.1 * fr; r.head[0] -= 0.3 * fr; r.root = [0, -0.08 * fr, 0];
        r.armL = [G.lerp(r.armL[0], 0.95 + s * 0.12, fr), 0, 0.42 + c * 0.06]; r.foreL = [G.lerp(r.foreL[0], -0.35, fr), 0, 0]; r.handL = [0.35 * fr, 0, 0];
        r.armR = [G.lerp(r.armR[0], 0.95 - s * 0.12, fr), 0, -0.42 - c * 0.06]; r.foreR = [G.lerp(r.foreR[0], -0.35, fr), 0, 0]; r.handR = [0.35 * fr, 0, 0];
      }
      out = P.blend(p, r, A.walkW * 0.9);
    }
    // no ar
    A.airW = G.damp(A.airW, L.grounded ? 0 : 1, 14, dt);
    if (A.airW > 0.01) {
      const rising = L.vy > 1;
      const ap = rising ? { spine: [0.1], chest: [-0.05], head: [-0.2], legL: [-1.3], shinL: [1.9], legR: [-0.3], shinR: [0.9], armL: [-1.4, 0, 0.9], foreL: [-0.6], armR: [-1.4, 0, -0.9], foreR: [-0.6], footL: [0.5], footR: [0.6] }
        : { spine: [-0.05], head: [0.15], legL: [-0.5, 0, 0.1], shinL: [0.6], legR: [-0.1, 0, -0.1], shinR: [0.4], armL: [-0.6, 0, 1.3], foreL: [-0.4], armR: [-0.6, 0, -1.3], foreR: [-0.4], footL: [0.3], footR: [0.3] };
      if (!earth && !rising) { ap.armL = [-0.2, 0, 1.5]; ap.armR = [-0.2, 0, -1.5]; }
      out = P.blend(out, ap, A.airW);
    }
    // defesa
    A.blockW = G.damp(A.blockW, L.block ? 1 : 0, 18, dt);
    if (A.blockW > 0.01) out = P.blend(out, G.getPose(earth || A.style === 'fire' || A.style === 'umbra' ? 'eCrossGuard' : 'aMeditate'), A.blockW);
    // inclinação por aceleração
    A.leanX = G.damp(A.leanX, (L.ax || 0) * 0.015, 6, dt);
    A.leanZ = G.damp(A.leanZ, (L.az || 0) * 0.015, 6, dt);
    P.add(out, 'spine', G.clamp(A.leanX, -0.3, 0.3), 0, G.clamp(-A.leanZ, -0.25, 0.25));
    return out;
  }

  G.Animator = class {
    constructor(rig, style) {
      this.rig = rig; this.style = style;
      this.t = 0; this.ph = 0; this.walkW = 0; this.airW = 0; this.blockW = 0; this.leanX = 0; this.leanZ = 0;
      this.clip = null; this.ct = 0; this.speed = 1;
      this.snap = null; this.fade = 0; this.fadeDur = 0.1;
      this.cur = {};
      this.fx = 0; this.fvx = 0; this.fz = 0; this.fvz = 0; // mola de impacto
      this.yawOff = 0; this.liftOff = 0; this.flipOff = 0; this.rollOff = 0;
      this.lockW = 1;
    }
    play(clip, opt = {}) {
      this.snap = P.clone(this.cur);
      this.clip = clip; this.ct = 0;
      this.speed = opt.speed || 1;
      this.fadeDur = opt.fade != null ? opt.fade : clip.fade != null ? clip.fade : 0.08;
      this.fade = 0;
    }
    stop(fade = 0.16) {
      if (!this.clip) return;
      this.snap = P.clone(this.cur);
      this.clip = null; this.fadeDur = fade; this.fade = 0;
      this.yawOff = 0; this.liftOff = 0; this.flipOff = 0; this.rollOff = 0;
    }
    get playing() { return !!this.clip; }
    flinch(x, z) { this.fvx += x; this.fvz += z; }

    update(dt, L) {
      this.t += dt;
      const base = loco(this, L, dt);
      let pose = base;
      const c = this.clip;
      if (c) {
        this.ct += dt * this.speed;
        let cp = evalClip(c, Math.min(this.ct, c.dur));
        if (c.upper && L.speed > 0.5) { cp = P.clone(cp); for (const k in base) if (!UPPER.includes(k)) cp[k] = base[k]; for (const k in cp) if (!UPPER.includes(k) && !base[k]) delete cp[k]; }
        pose = cp;
        // giros e saltos dentro do golpe
        this.yawOff = 0; this.liftOff = 0; this.flipOff = 0;
        if (c.spin) for (const s of c.spin) { const u = G.clamp((this.ct - s[0]) / (s[1] - s[0]), 0, 1); if (u > 0 && u < 1) this.yawOff += s[2] * Math.PI * 2 * G.E.io(u); }
        if (c.flip) for (const s of c.flip) { const u = G.clamp((this.ct - s[0]) / (s[1] - s[0]), 0, 1); if (u > 0 && u < 1) this.flipOff += s[2] * Math.PI * 2 * G.E.io(u); }
        this.rollOff = 0;
        if (c.roll) for (const s of c.roll) { const u = G.clamp((this.ct - s[0]) / (s[1] - s[0]), 0, 1); if (u > 0 && u < 1) this.rollOff += s[2] * Math.PI * 2 * G.E.io(u); }
        if (c.lift) this.liftOff = G.curve(c.lift, this.ct);
        if (this.ct >= c.dur) {
          if (c.loop) this.ct = 0;
          else this.stop(c.out != null ? c.out : 0.18);
        }
      }
      if (this.snap) {
        this.fade += dt;
        const k = G.E.sine(Math.min(1, this.fade / Math.max(0.001, this.fadeDur)));
        pose = P.blend(this.snap, pose, k);
        if (k >= 1) this.snap = null;
      } else pose = P.clone(pose);
      // mola de impacto
      this.fvx += (-this.fx * 140 - this.fvx * 12) * dt; this.fx += this.fvx * dt;
      this.fvz += (-this.fz * 140 - this.fvz * 12) * dt; this.fz += this.fvz * dt;
      P.add(pose, 'spine', this.fx * 0.5, 0, this.fz * 0.4);
      P.add(pose, 'chest', this.fx * 0.7, 0, this.fz * 0.5);
      P.add(pose, 'head', this.fx * 0.9, 0, this.fz * 0.6);
      P.add(pose, 'armL', -this.fx * 0.6, 0, Math.abs(this.fx) * 0.5);
      P.add(pose, 'armR', -this.fx * 0.6, 0, -Math.abs(this.fx) * 0.5);
      if (this.flipOff) P.add(pose, 'hips', this.flipOff, 0, 0);
      if (this.rollOff) P.add(pose, 'hips', 0, 0, this.rollOff);
      // pés paralelos ao chão
      const grounded = L.grounded && !this.liftOff;
      this.lockW = G.damp(this.lockW, grounded && !(c && c.noLock) ? 1 : 0, 16, dt);
      const hx = pose.hips ? pose.hips[0] : 0;
      for (const s of ['L', 'R']) {
        const lg = pose['leg' + s], sh = pose['shin' + s];
        const tot = hx + (lg ? lg[0] : 0) + (sh ? sh[0] : 0);
        P.add(pose, 'foot' + s, -tot * 0.85 * this.lockW, 0, 0);
      }
      this.cur = pose;
      this.rig.setPose(pose);
      this.rig.groundLock(this.lockW);
      if (this.liftOff) this.rig.j.hips.position.y += this.liftOff;
    }
  };
})();
