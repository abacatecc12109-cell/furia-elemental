// Corpo realista — braços (com mãos de 5 dedos) e pernas (com pés).
// G.BODY.arm(side, o) e G.BODY.leg(side, o) -> { hi, lo } (BufferGeometry skinned,
// espaço do root na pose de descanso: frente +z, esquerda do lutador +x, chão y = 0).
// Tudo é construído no lado esquerdo "canônico" (+x) e espelhado para 'R'.
(function () {
  const G = window.G || (window.G = {});
  G.BODY = G.BODY || {};

  const JN_FALLBACK = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
  const REST_FALLBACK = {
    hips: [0, 1.0, 0], spine: [0, 1.1, 0], chest: [0, 1.3, 0], neck: [0, 1.6, 0], head: [0, 1.7, 0],
    armL: [0.24, 1.52, 0], foreL: [0.24, 1.22, 0], handL: [0.24, 0.95, 0],
    armR: [-0.24, 1.52, 0], foreR: [-0.24, 1.22, 0], handR: [-0.24, 0.95, 0],
    legL: [0.1, 0.95, 0], shinL: [0.1, 0.5, 0], footL: [0.1, 0.08, 0],
    legR: [-0.1, 0.95, 0], shinR: [-0.1, 0.5, 0], footR: [-0.1, 0.08, 0],
  };
  const PI = Math.PI, TAU = Math.PI * 2;

  function jn() { return G.JN && G.JN.length === 17 ? G.JN : JN_FALLBACK; }
  // posição de descanso em espaço do root, lida na hora da chamada
  function rest(name) {
    const r = G.BODY && G.BODY.rest && G.BODY.rest[name];
    if (r && isFinite(r.x)) return [r.x, r.y, r.z];
    return REST_FALLBACK[name].slice();
  }
  // posição canônica (lado esquerdo, +x)
  function restC(name, s) { const p = rest(name); p[0] *= s; return p; }

  // ---------- vetores em arrays ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const madd = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.sqrt(dot(a, a));
  const norm = (a) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function rotAxis(v, k, th) { // Rodrigues
    const c = Math.cos(th), s = Math.sin(th), kv = cross(k, v), d = dot(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d];
  }
  function rotToward(dir, target, th) {
    const ax = cross(dir, target), l = len(ax);
    return l < 1e-9 ? dir : norm(rotAxis(dir, mul(ax, 1 / l), th));
  }

  // ---------- funções de forma ----------
  function ss(e0, e1, x) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
  // envelope suave: 0 em d0 e d1, 1 em dp
  function env(d, d0, dp, d1) {
    if (d <= d0 || d >= d1) return 0;
    const t = d < dp ? (d - d0) / (dp - d0) : (d1 - d) / (d1 - dp);
    return t * t * (3 - 2 * t);
  }
  function gauss(a, c, w) { const x = Math.atan2(Math.sin(a - c), Math.cos(a - c)) / w; return Math.exp(-x * x); }
  // spline Catmull-Rom não uniforme sobre chaves [[x, y], ...] (ordenadas)
  function spline(keys) {
    const n = keys.length, m = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
      m[i] = b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
    }
    return function (x) {
      if (x <= keys[0][0]) return keys[0][1];
      if (x >= keys[n - 1][0]) return keys[n - 1][1];
      let i = 0; while (x > keys[i + 1][0]) i++;
      const x0 = keys[i][0], x1 = keys[i + 1][0], h = x1 - x0, t = (x - x0) / h;
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }
  // músculos: [ânguloCentro, larguraAngular, d0, dPico, d1, amplitude(m)]
  // ângulo: 0 = lateral (+x canônico), PI/2 = frente (+z), PI = medial, -PI/2 = trás
  function bumpFn(list, d) {
    const act = [];
    for (const b of list) { const e = env(d, b[2], b[3], b[4]); if (e > 0) act.push([b[0], b[1], b[5] * e]); }
    if (!act.length) return null;
    return (a) => { let r = 0; for (const b of act) r += b[2] * gauss(a, b[0], b[1]); return r; };
  }

  // ---------- construtor de malha ----------
  function Builder() { this.P = []; this.W = []; this.I = []; }
  Builder.prototype.vert = function (p, w) { this.P.push(p[0], p[1], p[2]); this.W.push(w); return this.P.length / 3 - 1; };

  function frame(t, ref) {
    t = norm(t);
    let u = sub(ref, mul(t, dot(ref, t)));
    if (len(u) < 1e-6) u = sub([0, 0, 1], mul(t, t[2]));
    u = norm(u);
    return { t, u, v: cross(t, u) };
  }
  function domeRings(r, n, L, sign) {
    const out = [];
    for (let k = n; k >= 1; k--) {
      const th = (k / (n + 1)) * PI / 2, c = Math.cos(th);
      out.push(Object.assign({}, r, { c: madd(r.c, norm(r.t), L * Math.sin(th) * sign), rx: r.rx * c, ry: r.ry * c, rs: (r.rs == null ? 1 : r.rs) * c }));
    }
    return sign < 0 ? out : out.reverse();
  }
  // Tubo por anéis. ring: { c, t, ref | (u, v explícitos, t = u×v), rx, ry, rad?(a), rs?, shape?(ca,sa)->[x,y], post?(p,a,ca,sa), w: obj | fn(a,p) }
  // opt: { sides, phase, cap0: len | null, cap1: len | null, dome0: [n, len], dome1: [n, len] }
  function loft(B, rings, opt) {
    const N = opt.sides, ph = opt.phase || 0;
    let rs = rings.slice(), pole0 = null, pole1 = null;
    if (opt.dome0) { const r = rs[0]; rs = domeRings(r, opt.dome0[0], opt.dome0[1], -1).concat(rs); pole0 = { c: madd(r.c, norm(r.t), -opt.dome0[1]), r }; }
    else if (opt.cap0 != null) { const r = rs[0]; pole0 = { c: madd(r.c, norm(r.t), -opt.cap0), r }; }
    if (opt.dome1) { const r = rs[rs.length - 1]; rs = rs.concat(domeRings(r, opt.dome1[0], opt.dome1[1], 1)); pole1 = { c: madd(r.c, norm(r.t), opt.dome1[1]), r }; }
    else if (opt.cap1 != null) { const r = rs[rs.length - 1]; pole1 = { c: madd(r.c, norm(r.t), opt.cap1), r }; }
    const idx = [];
    for (const r of rs) {
      const f = r.u ? { u: r.u, v: r.v } : frame(r.t, r.ref || [1, 0, 0]), row = [], k = r.rs == null ? 1 : r.rs;
      for (let i = 0; i < N; i++) {
        const a = ph + (TAU * i) / N, ca = Math.cos(a), sa = Math.sin(a);
        const sh = r.shape ? r.shape(ca, sa) : [ca, sa];
        let p = add(r.c, add(mul(f.u, sh[0] * r.rx), mul(f.v, sh[1] * r.ry)));
        if (r.rad) { const e = r.rad(a) * k; p = add(p, add(mul(f.u, ca * e), mul(f.v, sa * e))); }
        if (r.post) r.post(p, a, ca, sa, k);
        row.push(B.vert(p, typeof r.w === 'function' ? r.w(a, p) : r.w));
      }
      idx.push(row);
    }
    for (let j = 0; j < idx.length - 1; j++) {
      const A = idx[j], C = idx[j + 1];
      for (let i = 0; i < N; i++) {
        const i1 = (i + 1) % N;
        B.I.push(A[i], A[i1], C[i1], A[i], C[i1], C[i]);
      }
    }
    const wOf = (pl) => (typeof pl.r.w === 'function' ? pl.r.w(0, pl.c) : pl.r.w);
    if (pole0) { const p = B.vert(pole0.c, wOf(pole0)), R = idx[0]; for (let i = 0; i < N; i++) B.I.push(p, R[(i + 1) % N], R[i]); }
    if (pole1) { const p = B.vert(pole1.c, wOf(pole1)), R = idx[idx.length - 1]; for (let i = 0; i < N; i++) B.I.push(p, R[i], R[(i + 1) % N]); }
  }

  // Cadeia de juntas: pontos e comprimentos "de projeto" (escala para o real)
  function chain(pts, lens, blend) {
    const dirs = [], real = [];
    for (let i = 0; i < pts.length - 1; i++) { const d = sub(pts[i + 1], pts[i]); dirs.push(norm(d)); real.push(len(d)); }
    const acc = [0]; for (let i = 0; i < lens.length; i++) acc.push(acc[i] + lens[i]);
    return function (d) {
      let i = 0; while (i < lens.length - 1 && d > acc[i + 1]) i++;
      const p = madd(pts[i], dirs[i], ((d - acc[i]) / lens[i]) * real[i]);
      let t = dirs[i];
      for (let k = 1; k < lens.length; k++) { // tangente suavizada nas juntas
        const x = d - acc[k];
        if (Math.abs(x) < blend) t = norm(lerp(dirs[k - 1], dirs[k], ss(-blend, blend, x)));
      }
      return { p, t };
    };
  }

  // ---------- finalização: espelho, normais, pesos, BufferGeometry ----------
  function finalize(B, side) {
    const s = side === 'R' ? -1 : 1, names = jn();
    const nv = B.P.length / 3, P = new Float32Array(B.P), I = B.I.slice();
    if (s < 0) {
      for (let i = 0; i < nv; i++) P[i * 3] = -P[i * 3];
      for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    }
    // normais suaves (média ponderada por área)
    const N = new Float32Array(nv * 3);
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const n = cross(e1, e2);
      for (const v of [a, b, c]) { N[v] += n[0]; N[v + 1] += n[1]; N[v + 2] += n[2]; }
    }
    for (let i = 0; i < nv; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
    }
    const map = { arm: 'arm' + side, fore: 'fore' + side, hand: 'hand' + side, leg: 'leg' + side, shin: 'shin' + side, foot: 'foot' + side, chest: 'chest', hips: 'hips', spine: 'spine' };
    const SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      const w = B.W[i], list = [];
      for (const k in w) if (w[k] > 1e-4) {
        const j = names.indexOf(map[k] || k);
        if (j < 0) throw new Error('body-limbs: junta desconhecida ' + k);
        list.push([j, w[k]]);
      }
      list.sort((x, y) => y[1] - x[1]);
      list.length = Math.min(4, list.length);
      let sum = 0; for (const e of list) sum += e[1];
      if (!(sum > 0)) { list.length = 0; list.push([names.indexOf(map.hand), 1]); sum = 1; }
      for (let k = 0; k < 4; k++) {
        SI[i * 4 + k] = k < list.length ? list[k][0] : 0;
        SW[i * 4 + k] = k < list.length ? list[k][1] / sum : 0;
      }
    }
    const T = THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4));
    g.setIndex(new T.BufferAttribute(nv > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }

  // =====================================================================
  // BRAÇO
  // =====================================================================
  // d = distância (projeto) descendo a partir da junta do ombro: cotovelo 0.30, pulso 0.57
  const ARM = {
    rx: spline([[-0.05, 0.050], [0, 0.052], [0.05, 0.049], [0.10, 0.044], [0.16, 0.041], [0.22, 0.038], [0.27, 0.036], [0.30, 0.0385], [0.34, 0.0395],
      [0.40, 0.0355], [0.46, 0.030], [0.52, 0.0235], [0.57, 0.0195], [0.60, 0.0195], [0.63, 0.0175], [0.66, 0.0158], [0.69, 0.0148]]),
    rz: spline([[-0.05, 0.054], [0, 0.055], [0.05, 0.051], [0.10, 0.046], [0.16, 0.044], [0.22, 0.041], [0.27, 0.0365], [0.30, 0.0345], [0.34, 0.038],
      [0.40, 0.036], [0.46, 0.032], [0.52, 0.028], [0.57, 0.0265], [0.60, 0.033], [0.63, 0.040], [0.66, 0.0425], [0.69, 0.041]]),
    off: spline([[-0.05, -0.03], [0, -0.012], [0.06, 0], [0.57, 0], [0.62, 0.002], [0.69, 0.001]]), // deslocamento lateral do eixo
    offZ: spline([[-0.05, 0], [0.57, 0], [0.62, 0.003], [0.69, 0.001]]),
    bumps: [
      [0, 1.3, -0.06, 0.02, 0.15, 0.011],              // deltoide (lateral)
      [1.0, 0.7, -0.06, 0.0, 0.11, 0.006],             // deltoide anterior
      [-1.0, 0.7, -0.06, 0.0, 0.11, 0.005],            // deltoide posterior
      [PI / 2 + 0.1, 0.75, 0.07, 0.19, 0.28, 0.0105],  // bíceps
      [-PI / 2 + 0.25, 0.85, 0.03, 0.12, 0.25, 0.009], // tríceps (cabeça lateral/longa)
      [-PI / 2 - 0.5, 0.6, 0.06, 0.15, 0.26, 0.005],   // tríceps medial
      [-PI / 2, 0.55, 0.25, 0.30, 0.345, 0.010],       // olécrano: volume extra fora da dobra
      [0, 0.45, 0.27, 0.30, 0.33, 0.004],              // epicôndilo lateral
      [PI, 0.45, 0.27, 0.30, 0.33, 0.005],             // epicôndilo medial
      [PI / 2, 0.6, 0.27, 0.30, 0.32, -0.003],         // fossa do cotovelo (dentro da dobra)
      [PI / 4, 0.6, 0.27, 0.33, 0.45, 0.008],          // braquiorradial
      [3 * PI / 4, 0.7, 0.29, 0.35, 0.48, 0.007],      // flexores
      [-PI / 4, 0.6, 0.30, 0.35, 0.46, 0.004],         // extensores
      [-PI / 2 - 0.4, 0.35, 0.545, 0.565, 0.585, 0.003],// estiloide da ulna
      [PI - 0.75, 0.55, 0.575, 0.615, 0.665, 0.008],   // tenar (base do polegar)
      [PI + 0.7, 0.6, 0.585, 0.63, 0.685, 0.005],      // hipotenar
      [PI, 0.45, 0.61, 0.645, 0.69, -0.003],           // concha da palma
      [0, 0.9, 0.60, 0.65, 0.70, 0.002],               // dorso da mão
    ],
  };
  const ARM_Q = {
    hi: {
      sides: 16,
      d: [-0.05, -0.03, -0.005, 0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.20, 0.23, 0.25, 0.27, 0.285, 0.30, 0.315, 0.33, 0.35, 0.375, 0.40, 0.43,
        0.46, 0.49, 0.515, 0.54, 0.56, 0.58, 0.60, 0.625, 0.65, 0.672, 0.69],
      dome: [2, 0.009], fSides: 8, fHi: true,
    },
    lo: {
      sides: 10,
      d: [-0.05, 0.0, 0.07, 0.15, 0.23, 0.275, 0.30, 0.325, 0.37, 0.45, 0.52, 0.57, 0.615, 0.66, 0.69],
      dome: [1, 0.008], fSides: 5, fHi: false,
    },
  };
  function armWeights(d) {
    const wc = 0.4 * (1 - ss(-0.05, 0.04, d));
    const wf = ss(0.25, 0.35, d), wh = ss(0.54, 0.60, d);
    return { chest: wc, arm: (1 - wf) * (1 - wc), fore: wf * (1 - wh) * (1 - wc), hand: wh * (1 - wc) };
  }

  // dedos: [deslocamento z, recuo do nó, raio, [falanges], [flexões MCP, PIP, DIP], abertura]
  const FINGERS = [
    [0.0255, 0.004, 0.0096, [0.043, 0.026, 0.021], [0.18, 0.36, 0.22], 0.06],  // indicador
    [0.0085, 0.000, 0.0101, [0.047, 0.029, 0.022], [0.22, 0.42, 0.24], 0.0],   // médio
    [-0.0090, 0.003, 0.0093, [0.044, 0.027, 0.021], [0.27, 0.48, 0.27], -0.045],// anelar
    [-0.0255, 0.011, 0.0081, [0.035, 0.021, 0.019], [0.33, 0.55, 0.30], -0.11], // mínimo
  ];

  function tubeAlong(B, pts, rads, scaleX, ref, w, q, extra) {
    // pts: lista de pontos de controle; rads: raios; gera anéis + ponta arredondada
    const rings = [];
    for (let i = 0; i < pts.length; i++) {
      const tin = i > 0 ? norm(sub(pts[i], pts[i - 1])) : null, tout = i < pts.length - 1 ? norm(sub(pts[i + 1], pts[i])) : null;
      const t = tin && tout ? norm(add(tin, tout)) : tin || tout;
      rings.push({ c: pts[i], t, ref, rx: rads[i] * scaleX, ry: rads[i], w, rad: extra ? extra(i, pts.length) : null });
    }
    const rt = rads[rads.length - 1];
    loft(B, rings, q.fHi ? { sides: q.fSides, phase: PI / q.fSides, dome1: [2, rt * 0.95] } : { sides: q.fSides, phase: PI / 2, cap1: rt * 0.9 });
  }

  function buildHand(B, W, Dh, q) {
    const X = [1, 0, 0], Z = norm(sub([0, 0, 1], mul(Dh, Dh[2]))), wH = { hand: 1 };
    const palmEnd = 0.69 - 0.57; // do pulso até a linha dos nós
    for (const f of FINGERS) {
      const [zo, back, r, ph, bend, spread] = f;
      const base = add(add(madd(W, Dh, palmEnd - back - 0.022), mul(Z, zo)), mul(X, 0.001));
      const mcp = madd(base, Dh, 0.022);
      let dir = rotToward(Dh, Z, spread);
      dir = rotToward(dir, mul(X, -1), bend[0]);
      const pip = madd(mcp, dir, ph[0]);
      dir = rotToward(dir, mul(X, -1), bend[1]);
      const dip = madd(pip, dir, ph[1]);
      dir = rotToward(dir, mul(X, -1), bend[2]);
      const tip = madd(dip, dir, ph[2] - r * 0.8 * 0.95);
      const pad = (i, n) => (i >= n - 3 ? (a) => 0.0012 * gauss(a, PI, 0.7) - 0.0006 * gauss(a, 0, 0.6) : null);
      if (q.fHi) {
        tubeAlong(B,
          [base, mcp, lerp(mcp, pip, 0.5), pip, lerp(pip, dip, 0.5), dip, lerp(dip, tip, 0.5), tip],
          [r, r * 1.12, r * 0.93, r * 0.96, r * 0.87, r * 0.88, r * 0.84, r * 0.8], 0.9, X, wH, q, pad);
      } else {
        tubeAlong(B, [base, pip, dip, tip], [r, r * 0.95, r * 0.87, r * 0.8], 0.9, X, wH, q, null);
      }
    }
    // polegar
    const tb = add(add(madd(W, Dh, 0.024), mul(Z, 0.013)), mul(X, -0.005));
    let dir = norm(add(add(mul(Dh, 0.80), mul(Z, 0.50)), mul(X, -0.20)));
    const mcp = madd(tb, dir, 0.036);
    dir = rotToward(dir, Dh, 0.25); dir = rotToward(dir, mul(X, -1), 0.10);
    const ip = madd(mcp, dir, 0.029);
    dir = rotToward(dir, mul(X, -1), 0.22); dir = rotToward(dir, mul(Z, -1), 0.10);
    const tip = madd(ip, dir, 0.025 - 0.0095 * 0.95);
    const pad = (i, n) => (i >= n - 3 ? (a) => 0.0012 * gauss(a, PI, 0.8) : null);
    if (q.fHi) {
      tubeAlong(B, [tb, lerp(tb, mcp, 0.5), mcp, lerp(mcp, ip, 0.5), ip, lerp(ip, tip, 0.5), tip],
        [0.0165, 0.0145, 0.0122, 0.0108, 0.0108, 0.0102, 0.0095], 0.88, X, wH, q, pad);
    } else {
      tubeAlong(B, [tb, mcp, ip, tip], [0.0165, 0.0122, 0.0107, 0.0095], 0.88, X, wH, q, null);
    }
  }

  function buildArm(side, q) {
    const s = side === 'R' ? -1 : 1;
    const A = restC('arm' + side, s), E = restC('fore' + side, s), W = restC('hand' + side, s);
    const ch = chain([A, E, W], [0.30, 0.27], 0.04);
    const B = new Builder(), rings = [];
    for (const d of q.d) {
      const c = ch(d), f = frame(c.t, [1, 0, 0]);
      const p = add(add(c.p, mul(f.u, ARM.off(d))), mul(f.v, ARM.offZ(d)));
      rings.push({ c: p, t: c.t, ref: [1, 0, 0], rx: ARM.rx(d), ry: ARM.rz(d), rad: bumpFn(ARM.bumps, d), w: armWeights(d) });
    }
    loft(B, rings, { sides: q.sides, phase: 0, cap0: 0.012, dome1: q.dome });
    buildHand(B, W, norm(sub(W, E)), q);
    return finalize(B, side);
  }

  // =====================================================================
  // PERNA
  // =====================================================================
  // d = distância (projeto) descendo a partir da junta do quadril: joelho 0.45, tornozelo 0.87
  const LEG = {
    rx: spline([[-0.06, 0.089], [0, 0.087], [0.08, 0.083], [0.16, 0.077], [0.24, 0.070], [0.32, 0.062], [0.38, 0.056], [0.42, 0.052], [0.45, 0.050],
      [0.48, 0.048], [0.52, 0.046], [0.58, 0.047], [0.66, 0.047], [0.72, 0.043], [0.78, 0.037], [0.82, 0.033], [0.85, 0.032], [0.875, 0.031], [0.89, 0.028], [0.905, 0.024]]),
    rz: spline([[-0.06, 0.090], [0, 0.089], [0.08, 0.086], [0.16, 0.080], [0.24, 0.073], [0.32, 0.066], [0.38, 0.060], [0.42, 0.055], [0.45, 0.051],
      [0.48, 0.049], [0.52, 0.049], [0.58, 0.052], [0.66, 0.055], [0.72, 0.050], [0.78, 0.042], [0.82, 0.037], [0.85, 0.035], [0.875, 0.034], [0.89, 0.031], [0.905, 0.026]]),
    off: spline([[-0.06, 0.008], [0, 0.006], [0.08, 0.004], [0.2, 0.002], [0.4, 0], [0.9, 0]]),
    offZ: spline([[-0.06, -0.004], [0.1, 0], [0.5, 0], [0.62, -0.004], [0.75, -0.003], [0.85, -0.004], [0.905, -0.006]]),
    bumps: [
      [PI / 2, 0.9, -0.03, 0.15, 0.38, 0.010],          // reto femoral
      [0.35, 0.8, 0.0, 0.20, 0.40, 0.009],              // vasto lateral
      [PI - 0.75, 0.6, 0.20, 0.35, 0.43, 0.011],        // vasto medial (gota)
      [-PI / 2, 0.9, -0.02, 0.15, 0.40, 0.008],         // isquiotibiais
      [PI, 0.7, -0.06, 0.03, 0.22, 0.006],              // adutores
      [PI / 2, 0.55, 0.39, 0.455, 0.53, 0.013],         // patela: volume extra fora da dobra
      [0, 0.5, 0.40, 0.46, 0.52, 0.004],                // côndilo lateral
      [PI, 0.5, 0.40, 0.46, 0.52, 0.005],               // côndilo medial
      [-PI / 2, 0.6, 0.42, 0.46, 0.50, -0.004],         // fossa poplítea (dentro da dobra)
      [PI / 2, 0.4, 0.50, 0.535, 0.57, 0.005],          // tuberosidade da tíbia
      [-PI / 2 - 0.55, 0.75, 0.49, 0.60, 0.78, 0.013],  // gastrocnêmio medial
      [-1.0, 0.65, 0.49, 0.58, 0.72, 0.010],            // gastrocnêmio lateral
      [1.15, 0.5, 0.52, 0.60, 0.78, 0.005],             // tibial anterior
      [-PI / 2, 0.35, 0.76, 0.82, 0.88, 0.004],         // tendão de Aquiles
      [PI, 0.45, 0.83, 0.855, 0.885, 0.0075],           // maléolo medial
      [0, 0.45, 0.845, 0.875, 0.90, 0.007],             // maléolo lateral
    ],
  };
  const LEG_Q = {
    hi: {
      sides: 16,
      d: [-0.06, -0.03, 0.0, 0.04, 0.08, 0.12, 0.16, 0.20, 0.24, 0.28, 0.32, 0.355, 0.385, 0.41, 0.43, 0.45, 0.47, 0.49, 0.515, 0.545, 0.575,
        0.61, 0.645, 0.68, 0.715, 0.75, 0.785],
      k: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 9, 10, 11, 12], dome: [1, 0.008],
      toes: true,
    },
    lo: {
      sides: 10,
      d: [-0.06, 0.03, 0.15, 0.29, 0.39, 0.45, 0.51, 0.60, 0.70, 0.79],
      k: [0, 1.5, 3, 4, 5, 6.5, 8, 10, 11.5, 13, 14], dome: [1, 0.01],
      toes: false,
    },
  };
  // Pé + tornozelo como continuação do mesmo tubo da perna ("meia"): cada anel é o segmento
  // entre um ponto do perfil de cima/frente (f) e um do perfil de trás/sola (b), vistos de lado
  // (z, y; z relativo ao tornozelo, y com chão = 0). Os segmentos varrem o calcanhar sem se cruzar.
  // [fz, fy, bz, by, meia-largura, deslocamento lateral]
  const FOOTK = [
    [0.032, 0.140, -0.041, 0.140, 0.033, 0],
    [0.034, 0.115, -0.043, 0.112, 0.034, 0],
    [0.036, 0.099, -0.050, 0.078, 0.0355, 0],
    [0.040, 0.091, -0.059, 0.047, 0.034, 0],
    [0.046, 0.086, -0.063, 0.024, 0.032, 0],
    [0.052, 0.082, -0.053, 0.0085, 0.031, 0],
    [0.060, 0.078, -0.035, 0.008, 0.032, 0],
    [0.075, 0.071, -0.010, 0.008, 0.035, 0],
    [0.090, 0.064, 0.030, 0.008, 0.039, -0.001],
    [0.105, 0.056, 0.072, 0.008, 0.042, -0.001],
    [0.120, 0.049, 0.108, 0.008, 0.045, -0.002],
    [0.135, 0.044, 0.133, 0.008, 0.046, -0.003],
    [0.150, 0.039, 0.150, 0.008, 0.044, -0.005],
    [0.165, 0.034, 0.165, 0.009, 0.039, -0.007],
    [0.180, 0.028, 0.180, 0.011, 0.029, -0.010],
  ];
  const FOOTS = [0, 1, 2, 3, 4, 5].map((c) => spline(FOOTK.map((k, i) => [i, k[c]])));
  // músculos/ossos do pé no parâmetro k: [ângulo, largura, k0, kPico, k1, amplitude]
  const FOOT_BUMPS = [
    [0, 0.5, 0.6, 1.7, 2.8, 0.0065],        // maléolo lateral (mais baixo)
    [PI, 0.5, 0.2, 1.2, 2.3, 0.007],        // maléolo medial
    [-PI / 2, 0.35, -0.1, 0.6, 1.8, 0.003], // tendão de Aquiles
    [PI / 2, 0.5, 2, 3, 5, 0.002],          // tendões no peito do pé
  ];  // dedos do pé: [x (lateral), base z, comprimento, raio]
  const TOES = [[-0.025, 0.104, 0.072, 0.0135], [-0.005, 0.110, 0.064, 0.0088], [0.010, 0.108, 0.058, 0.0082], [0.023, 0.104, 0.050, 0.0077], [0.034, 0.100, 0.042, 0.0071]];

  function buildLeg(side, q) {
    const s = side === 'R' ? -1 : 1;
    const H = restC('leg' + side, s), K = restC('shin' + side, s), F = restC('foot' + side, s);
    const ch = chain([H, K, F], [0.45, 0.42], 0.05);
    const yF = F[1];
    // pesos: quadril->coxa no topo, coxa->canela no joelho (±0.06), canela->pé no tornozelo (±0.04 por altura;
    // o peito do pé à frente do tornozelo vai para o pé)
    const legW = (d) => (a, p) => {
      const wh = 0.5 * (1 - ss(-0.06, 0.08, d)), ws = ss(0.39, 0.51, d);
      const sf = ss(yF - 0.04, yF + 0.04, p[1] - 0.8 * Math.max(0, p[2] - F[2] - 0.02));
      return { hips: wh, leg: (1 - ws) * (1 - wh), shin: ws * sf * (1 - wh), foot: ws * (1 - sf) * (1 - wh) };
    };
    const B = new Builder(), rings = [];
    for (const d of q.d) {
      const c = ch(d), f = frame(c.t, [1, 0, 0]);
      const p = add(add(c.p, mul(f.u, LEG.off(d))), mul(f.v, LEG.offZ(d)));
      rings.push({ c: p, t: c.t, ref: [1, 0, 0], rx: LEG.rx(d), ry: LEG.rz(d), rad: bumpFn(LEG.bumps, d), w: legW(d) });
    }
    // ---- tornozelo, calcanhar e pé (mesmo tubo) ----
    const ground = yF - 0.08, wFoot = legW(0.87), U = [1, 0, 0];
    for (const k of q.k) {
      const fz = FOOTS[0](k), fy = FOOTS[1](k), bz = FOOTS[2](k), by = FOOTS[3](k), rx = FOOTS[4](k), xo = FOOTS[5](k);
      const top = [F[0] + xo, ground + fy, F[2] + fz], bot = [F[0] + xo, ground + by, F[2] + bz];
      const v = norm(sub(top, bot)), flat = ss(3, 5, k); // sola achatada a partir do calcanhar
      const pb = 1 - 0.58 * flat, px = 1 - 0.28 * ss(1, 5, k), arch = 0.012 * env(k, 5.3, 7.5, 9.6);
      const sulco = !q.toes ? 0.002 * env(k, 12, 13.5, 15) : 0;
      rings.push({
        c: lerp(top, bot, 0.5), u: U, v, t: cross(U, v), rx, ry: len(sub(top, bot)) / 2, w: wFoot,
        shape: (ca, sa) => [Math.sign(ca) * Math.pow(Math.abs(ca), px), sa >= 0 ? Math.pow(sa, 0.9) : -Math.pow(-sa, pb)],
        rad: bumpFn(FOOT_BUMPS, k),
        post: (p, a, ca, sa, kk) => {
          if (arch && ca < 0 && sa < 0) p[1] += arch * Math.pow(-ca, 1.3) * Math.pow(-sa, 0.6) * kk; // arco plantar medial
          if (sulco && sa > 0.2) p[1] -= sulco * Math.abs(Math.sin(5 * Math.acos(ca))); // divisões dos dedos (leve)
        },
      });
    }
    loft(B, rings, { sides: q.sides, phase: 0, cap0: 0.014, dome1: q.dome });
    const sole = ground + 0.008;
    if (q.toes) {
      const wT = { foot: 1 };
      for (const t of TOES) {
        const [x, z0, L, r] = t, x0 = F[0] + x;
        const yb = sole + r * 1.3, yt = sole + r * 0.98;
        const pts = [[x0, yb + 0.002, F[2] + z0], [x0, yb, F[2] + z0 + L * 0.35], [x0 - x * 0.04, (yb + yt) / 2 + 0.001, F[2] + z0 + L * 0.65], [x0 - x * 0.06, yt, F[2] + z0 + L - r * 0.9]];
        const rads = [r, r * 0.96, r * 0.92, r * 0.88], rings2 = [];
        for (let i = 0; i < pts.length; i++) {
          const tin = i > 0 ? norm(sub(pts[i], pts[i - 1])) : null, tout = i < pts.length - 1 ? norm(sub(pts[i + 1], pts[i])) : null;
          rings2.push({ c: pts[i], t: tin && tout ? norm(add(tin, tout)) : tin || tout, ref: [1, 0, 0], rx: rads[i], ry: rads[i] * 0.82, w: wT,
            rad: i === 2 ? (a) => 0.0008 * gauss(a, PI / 2, 0.8) : null });
        }
        loft(B, rings2, { sides: 7, phase: PI / 2, cap0: 0.003, dome1: [1, r * 0.9] });
      }
    }
    return finalize(B, side);
  }

  G.BODY.arm = function (side, o) {
    side = side === 'R' ? 'R' : 'L';
    return { hi: buildArm(side, ARM_Q.hi), lo: buildArm(side, ARM_Q.lo) };
  };
  G.BODY.leg = function (side, o) {
    side = side === 'R' ? 'R' : 'L';
    return { hi: buildLeg(side, LEG_Q.hi), lo: buildLeg(side, LEG_Q.lo) };
  };
})();
