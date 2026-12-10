// Corpo realista — núcleo compartilhado + tronco (com short) + cabeça/pescoço.
// G.JOFF, G.BODY.rest, G.BODY.validate, G.BODY.torso(o), G.BODY.head(o), G.BODY.triCount(geom)
//
// Geometria em espaço do root na pose de descanso (quadril y = 1.0, frente +z, esquerda do lutador +x),
// com atributos position, normal, skinIndex, skinWeight (índices = posição em G.JN).
//
// Como a forma é feita: cada região é um "campo de distância" (SDF) montado com elipsoides e cápsulas
// (músculos/ossos) unidos suavemente (smooth-min) e sulcos subtraídos. A malha é um tubo de anéis:
// para cada anel, raios saem de uma origem dentro do corpo e param na superfície do campo. Anéis e
// lados são distribuídos pelo comprimento de arco (mais vértices onde a forma muda), então a malha
// leve também segue a anatomia. Tudo é simétrico (o lado direito é espelho exato do esquerdo).
(function () {
  'use strict';
  const G = window.G || (window.G = {});
  const T = window.THREE;
  const PI = Math.PI, DEG = PI / 180;

  const JN = (G.JN && G.JN.length === 17) ? G.JN
    : ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
  if (!G.JN) G.JN = JN;
  const JI = {};
  JN.forEach((n, i) => { JI[n] = i; });

  // offsets das juntas: [pai | null, x, y, z] (mesma tabela de rig.js)
  G.JOFF = {
    hips: [null, 0, 1.0, 0],
    spine: ['hips', 0, 0.1, 0],
    chest: ['spine', 0, 0.2, 0],
    neck: ['chest', 0, 0.3, 0],
    head: ['neck', 0, 0.1, 0],
    armL: ['chest', 0.24, 0.22, 0], foreL: ['armL', 0, -0.3, 0], handL: ['foreL', 0, -0.27, 0],
    armR: ['chest', -0.24, 0.22, 0], foreR: ['armR', 0, -0.3, 0], handR: ['foreR', 0, -0.27, 0],
    legL: ['hips', 0.1, -0.05, 0], shinL: ['legL', 0, -0.45, 0], footL: ['shinL', 0, -0.42, 0],
    legR: ['hips', -0.1, -0.05, 0], shinR: ['legR', 0, -0.45, 0], footR: ['shinR', 0, -0.42, 0],
  };

  G.BODY = G.BODY || {};
  const restArr = {};
  for (const n of JN) {
    let x = 0, y = 0, z = 0, k = n;
    while (k) { const o = G.JOFF[k]; x += o[1]; y += o[2]; z += o[3]; k = o[0]; }
    restArr[n] = [x, y, z];
  }
  const rest = {};
  for (const n of JN) rest[n] = new T.Vector3(restArr[n][0], restArr[n][1], restArr[n][2]);
  G.BODY.rest = rest;

  // posição de descanso lida na hora da chamada
  function R(name) {
    const r = G.BODY.rest && G.BODY.rest[name];
    return r && isFinite(r.x) ? [r.x, r.y, r.z] : restArr[name].slice();
  }
  const at = (b, dx, dy, dz) => [b[0] + dx, b[1] + dy, b[2] + dz];

  // ---------------------------------------------------------------- matemática
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function ss(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
  function smax(a, b, k) { return -smin(-a, -b, k); }
  function dist3(a, b) { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }

  // rotação R = Rz * Ry * Rx (mundo = R * local)
  function rotM(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return [
      cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy, cy * sx, cy * cx,
    ];
  }

  // ---------------------------------------------------------------- primitivas SDF
  // elipsoide (aproximação de Inigo Quilez), rotação opcional [rx, ry, rz]
  function ell(c, r, rot) {
    const cx = c[0], cy = c[1], cz = c[2];
    const ia2 = 1 / (r[0] * r[0]), ib2 = 1 / (r[1] * r[1]), id2 = 1 / (r[2] * r[2]), mn = Math.min(r[0], r[1], r[2]);
    const M = rot ? rotM(rot[0], rot[1], rot[2]) : null;
    return bound(c, Math.max(r[0], r[1], r[2]), function (x, y, z) {
      let px = x - cx, py = y - cy, pz = z - cz;
      if (M) {
        const lx = M[0] * px + M[3] * py + M[6] * pz, ly = M[1] * px + M[4] * py + M[7] * pz, lz = M[2] * px + M[5] * py + M[8] * pz;
        px = lx; py = ly; pz = lz;
      }
      const k0 = Math.sqrt(px * px * ia2 + py * py * ib2 + pz * pz * id2);
      const k1 = Math.sqrt(px * px * ia2 * ia2 + py * py * ib2 * ib2 + pz * pz * id2 * id2);
      return k1 < 1e-9 ? -mn : k0 * (k0 - 1) / k1;
    });
  }
  // esfera envolvente (centro, raio) para pular primitivas longe do ponto
  function bound(c, r, f) { f.bx = c[0]; f.by = c[1]; f.bz = c[2]; f.br = r; return f; }
  // cápsula afinada de a (raio ra) até b (raio rb); sx = achatamento lateral opcional
  function cone(a, b, ra, rb, sx) {
    const isx = 1 / (sx || 1);
    const bx = (b[0] - a[0]) * isx, by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    return bound(mid, (dist3(a, b) / 2 + Math.max(ra, rb)) * Math.max(1, sx || 1), function (x, y, z) {
      const px = (x - a[0]) * isx, py = y - a[1], pz = z - a[2];
      const h = bb > 1e-12 ? clamp((px * bx + py * by + pz * bz) / bb, 0, 1) : 0;
      const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
      return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
    });
  }
  const sphere = (c, r) => cone(c, c, r, r);

  // forma = lista de operações avaliadas em x espelhado (|x|): tudo simétrico
  function Shape() { this.ops = []; }
  Shape.prototype.add = function (f, k, tag) { this.ops.push({ s: 0, f, k: k || 0, tag: tag || null }); return this; };
  Shape.prototype.sub = function (f, k) { this.ops.push({ s: 1, f, k: k || 0.002 }); return this; };
  Shape.prototype.eval = function (x, y, z, tags) {
    const ax = x < 0 ? -x : x, ops = this.ops;
    let d = 1e9;
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i], f = o.f;
      if (!tags) { // pula primitivas que não podem mudar o resultado
        const ex = ax - f.bx, ey = y - f.by, ez = z - f.bz, lb = Math.sqrt(ex * ex + ey * ey + ez * ez) - f.br;
        if (o.s === 0 ? lb >= d + o.k : lb >= o.k - d) continue;
      }
      const v = f(ax, y, z);
      if (o.s === 0) {
        d = o.k > 0 ? smin(d, v, o.k) : (v < d ? v : d);
        if (tags && o.tag && v < tags[o.tag]) tags[o.tag] = v;
      } else d = smax(d, -v, o.k);
    }
    return d;
  };

  // ---------------------------------------------------------------- raios e tubo
  // 'last' = última superfície vindo de fora (envelope); 'first' = primeira saída a partir da origem
  function castRay(sdf, o, d, tMax, h, mode) {
    const f = (t) => sdf(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    let tin, tout;
    if (mode === 'last') {
      let t = tMax, v = f(t);
      if (v <= 0) return tMax;
      for (;;) {
        const tn = t - Math.max(h, 0.8 * v);
        if (tn <= 0) { tin = 0; tout = t; break; }
        const vn = f(tn);
        if (vn <= 0) { tin = tn; tout = t; break; }
        t = tn; v = vn;
      }
    } else {
      let t = 0, v = f(0);
      if (v > 0) return 0;
      for (;;) {
        const tn = t + Math.max(h, -0.5 * v);
        if (tn >= tMax) return tMax;
        const vn = f(tn);
        if (vn > 0) { tin = t; tout = tn; break; }
        t = tn; v = vn;
      }
    }
    for (let i = 0; i < 11; i++) { const m = (tin + tout) * 0.5; if (f(m) <= 0) tin = m; else tout = m; }
    return (tin + tout) * 0.5;
  }

  // índice fracionário onde a soma acumulada c atinge target
  function invert(c, target) {
    const n = c.length - 1;
    if (target <= c[0]) return 0;
    if (target >= c[n]) return n;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= target) lo = m; else hi = m; }
    const span = c[hi] - c[lo];
    return lo + (span > 0 ? (target - c[lo]) / span : 0);
  }

  // Tubo por anéis lançados contra o SDF.
  // cfg: sdf, mode, tMax, h, N (lados, par), F (amostras finas), prof [[θ, peso]], alpha, feat(θ, anel),
  //      smooth, segs [{ path(s)->[ox,oy,oz,elevação], R, skipFirst, extra(s), forced[s] }], pole [o, d]
  function rayTube(cfg) {
    const N = cfg.N, half = N / 2, fh = cfg.F / 2, sdf = cfg.sdf;
    const ray = (q, th) => {
      const ce = Math.cos(q[3]), d = [Math.sin(th) * ce, Math.sin(q[3]), Math.cos(th) * ce];
      const t = castRay(sdf, q, d, cfg.tMax, cfg.h, cfg.mode);
      return [q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t];
    };
    const rings = [];
    cfg.segs.forEach((seg, si) => {
      // 1) distribuição vertical pelo comprimento de arco dos perfis
      const S = 72, pw = cfg.prof, cum = [0];
      let prev = pw.map((a) => ray(seg.path(0), a[0]));
      for (let i = 1; i <= S; i++) {
        const q = seg.path(i / S), cur = pw.map((a) => ray(q, a[0]));
        let inc = 0;
        for (let k = 0; k < pw.length; k++) inc += pw[k][1] * dist3(cur[k], prev[k]);
        const ex = seg.extra ? seg.extra((i - 0.5) / S) : 0;
        cum.push(cum[i - 1] + inc * Math.max(0.1, 1 + ex) + 1e-7);
        prev = cur;
      }
      let list = [];
      for (let r = 0; r < seg.R; r++) list.push(invert(cum, cum[S] * r / (seg.R - 1)) / S);
      // 2) anéis obrigatórios (bordas de material)
      if (seg.forced && seg.forced.length) {
        const base = list.slice();
        for (const f of seg.forced) {
          let i = 0;
          while (i < base.length - 2 && base[i + 1] <= f) i++;
          const gap = base[i + 1] - base[i];
          list = list.filter((s, k) => k === 0 || k === list.length - 1 || Math.abs(s - f) >= 0.45 * gap);
        }
        list = list.concat(seg.forced).sort((a, b) => a - b);
        list = list.filter((s, k) => k === 0 || s - list[k - 1] > 1e-6);
      }
      list.forEach((s, k) => {
        if (k === 0 && seg.skipFirst) return;
        const q = seg.path(s);
        rings.push({ si, s, q, e: q[3] });
      });
    });
    // 3) distribuição dos lados em cada anel (meia volta, espelhada)
    const TH = rings.map((rg) => {
      const pts = [];
      for (let k = 0; k <= fh; k++) pts.push(ray(rg.q, PI * k / fh));
      const L = [];
      let sum = 0;
      for (let k = 0; k < fh; k++) { const l = dist3(pts[k], pts[k + 1]); L.push(l); sum += l; }
      const mean = sum / fh || 1, cdf = [0];
      for (let k = 0; k < fh; k++) {
        const th = PI * (k + 0.5) / fh;
        const dn = cfg.alpha * L[k] / mean + (1 - cfg.alpha) + (cfg.feat ? cfg.feat(th, rg) : 0);
        cdf.push(cdf[k] + Math.max(0.05, dn));
      }
      const out = [];
      for (let j = 0; j <= half; j++) out.push(PI * invert(cdf, cdf[fh] * j / half) / fh);
      out[0] = 0; out[half] = PI;
      return out;
    });
    for (let p = 0; p < (cfg.smooth || 0); p++) {
      const old = TH.map((a) => a.slice());
      for (let r = 0; r < TH.length; r++) {
        const a = old[Math.max(0, r - 1)], b = old[r], c = old[Math.min(TH.length - 1, r + 1)];
        for (let j = 1; j < half; j++) TH[r][j] = 0.25 * a[j] + 0.5 * b[j] + 0.25 * c[j];
      }
    }
    // 4) vértices finais
    for (let r = 0; r < rings.length; r++) {
      const hv = TH[r].map((th) => ray(rings[r].q, th)), v = new Array(N);
      for (let j = 0; j < N; j++) {
        if (j <= half) v[j] = hv[j];
        else { const m = hv[N - j]; v[j] = [-m[0], m[1], m[2]]; }
      }
      v[0][0] = 0; v[half][0] = 0;
      rings[r].v = v;
    }
    let pole = null;
    if (cfg.pole) {
      const o = cfg.pole[0], d = cfg.pole[1], t = castRay(sdf, o, d, cfg.tMax, cfg.h, cfg.mode);
      pole = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    }
    return { rings, pole };
  }

  // ---------------------------------------------------------------- malha
  function Mesh() { this.p = []; this.part = []; this.g = [[], [], []]; }
  Mesh.prototype.v = function (p, part) { this.p.push(p[0], p[1], p[2]); this.part.push(part); return this.part.length - 1; };
  Mesh.prototype.at = function (i) { return [this.p[3 * i], this.p[3 * i + 1], this.p[3 * i + 2]]; };
  Mesh.prototype.d2 = function (a, b) {
    const p = this.p, x = p[3 * a] - p[3 * b], y = p[3 * a + 1] - p[3 * b + 1], z = p[3 * a + 2] - p[3 * b + 2];
    return x * x + y * y + z * z;
  };
  Mesh.prototype.tri = function (a, b, c, g) { if (typeof g === 'function') g = g(a, b, c); this.g[g].push(a, b, c); };

  // faixa entre dois anéis fechados (mesmo nº de vértices); "up" = anel seguinte no sentido do tubo
  function strip(M, lo, up, g) {
    const n = lo.length;
    for (let j = 0; j < n; j++) {
      const a = lo[j], b = lo[(j + 1) % n], c = up[(j + 1) % n], d = up[j];
      if (M.d2(a, c) <= M.d2(b, d)) { M.tri(a, b, c, g); M.tri(a, c, d, g); }
      else { M.tri(a, b, d, g); M.tri(b, c, d, g); }
    }
  }

  function toGeom(M, wfn) {
    const n = M.part.length;
    const pos = new Float32Array(M.p);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const w = wfn(M.p[3 * i], M.p[3 * i + 1], M.p[3 * i + 2], M.part[i]);
      let list = [];
      for (const k in w) { const v = w[k]; if (v > 1e-4 && JI[k] !== undefined) list.push([JI[k], v]); }
      list.sort((a, b) => b[1] - a[1]);
      if (list.length > 4) list.length = 4;
      let s = 0;
      for (const e of list) s += e[1];
      if (!(s > 0)) { list = [[JI.hips, 1]]; s = 1; }
      for (let c = 0; c < 4; c++) {
        if (c < list.length) { si[4 * i + c] = list[c][0]; sw[4 * i + c] = list[c][1] / s; }
      }
    }
    const idx = [].concat(M.g[0], M.g[1], M.g[2]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    geo.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    let off = 0;
    for (let g = 0; g < 3; g++) { const len = M.g[g].length; if (len) geo.addGroup(off, len, g); off += len; }
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    geo.userData.tris = idx.length / 3;
    return geo;
  }

  // mistura peito->pescoço (a mesma no tronco e no pescoço da cabeça: deformam juntos)
  function neckBlend() { const Nk = R('neck'); return (y) => ss(Nk[1] - 0.015, Nk[1] + 0.065, y); }

  // ================================================================ TRONCO
  function torsoShape(hi) {
    const P = R('hips'), C = R('chest'), A = R('armL'), L = R('legL'), Nk = R('neck');
    const S = new Shape();
    // massas centrais
    S.add(ell(at(C, 0, 0.07, -0.008), [0.148, 0.205, 0.108]), 0);                          // caixa torácica
    S.add(ell(at(C, 0, 0.20, 0.005), [0.13, 0.09, 0.085]), 0.04);                          // peito alto
    S.add(ell(at(P, 0, 0.15, 0.0), [0.134, 0.16, 0.094]), 0.06);                           // abdômen
    S.add(ell(at(P, 0, -0.015, -0.01), [0.162, 0.115, 0.104]), 0.06);                      // pelve
    S.add(ell(at(P, 0.10, 0.07, 0.0), [0.045, 0.06, 0.07]), 0.04);                         // flanco / crista ilíaca
    S.add(ell(at(L, -0.022, -0.005, -0.052), [0.082, 0.098, 0.078], [0, 0, 0.12]), 0.03);  // glúteo
    S.add(cone(at(L, 0.006, 0.05, 0), at(L, 0.008, -0.19, 0.002), 0.099, 0.099), 0.02);   // coxa dentro do short
    S.add(ell(at(P, 0, -0.07, 0.068), [0.034, 0.04, 0.03]), 0.03);                        // volume frontal do short
    // abdômen e costas
    S.add(ell(at(P, 0.034, 0.17, 0.068), [0.036, 0.155, 0.03]), 0.02);                    // reto abdominal
    S.add(ell(at(P, 0.11, 0.17, 0.035), [0.03, 0.12, 0.05], [0, 0, -0.12]), 0.03);        // oblíquo externo
    S.add(ell(at(P, 0.03, 0.17, -0.066), [0.03, 0.16, 0.032]), 0.03);                     // eretores da espinha
    S.add(cone(at(C, 0.152, 0.13, -0.035), at(P, 0.088, 0.16, -0.055), 0.042, 0.024), 0.04); // grande dorsal
    S.add(ell(at(C, 0.088, 0.15, -0.088), [0.058, 0.07, 0.032], [0, 0, 0.25]), 0.025);    // escápula
    S.add(ell(at(C, 0, 0.17, -0.072), [0.085, 0.12, 0.045]), 0.04);                        // trapézio médio
    // cintura escapular
    S.add(cone(at(Nk, 0.03, 0.032, -0.032), at(A, -0.035, 0.05, -0.012), 0.036, 0.024), 0.045); // trapézio superior (sobe pelo pescoço)
    S.add(cone(at(C, 0, 0.20, -0.01), at(Nk, 0, 0.0, -0.008), 0.05, 0.05), 0.02);          // base do pescoço (fica dentro do pescoço)
    S.add(ell(at(C, 0.07, 0.235, 0.02), [0.075, 0.04, 0.045]), 0.035);                     // fossa abaixo da clavícula preenchida
    S.add(cone(at(C, 0.022, 0.262, 0.056), at(C, 0.09, 0.268, 0.058), 0.0105, 0.0105), 0.022); // clavícula medial
    S.add(cone(at(C, 0.09, 0.268, 0.058), at(A, -0.045, 0.062, 0.024), 0.0105, 0.01), 0.022); // clavícula lateral
    S.add(ell(at(C, 0.074, 0.125, 0.06), [0.082, 0.062, 0.052], [0, 0, 0.3]), 0.014);      // peitoral maior
    S.add(cone(at(C, 0.12, 0.145, 0.056), at(A, -0.035, -0.03, 0.028), 0.03, 0.022), 0.035); // prega axilar anterior
    S.add(cone(at(C, 0.14, 0.13, -0.048), at(A, -0.035, -0.04, -0.028), 0.03, 0.022), 0.035); // prega axilar posterior
    S.add(cone(at(C, 0.08, 0.225, -0.01), at(A, -0.02, 0.0, 0.0), 0.048, 0.046), 0.04);    // massa do ombro (cabeça do úmero)
    // deltoide: capa compacta sobre o topo do braço (o braço tem o próprio deltoide abaixo dela)
    S.add(ell(at(A, -0.018, 0.02, 0.0), [0.07, 0.062, 0.075]), 0.035);
    // leve: folga extra em volta do anel de topo do braço (a malha grossa corta por dentro da curva)
    if (!hi) S.add(ell(at(A, -0.035, 0.045, 0.0), [0.06, 0.035, 0.072]), 0.03);
    if (hi) {
      for (let i = 0; i < 3; i++) S.add(ell(at(C, 0.113, 0.0 + i * 0.035, 0.052 - i * 0.008), [0.012, 0.01, 0.018], [0, 0, -0.4]), 0.01); // serrátil
    }
    // sulcos
    S.sub(sphere(at(C, 0, 0.27, 0.072), 0.017), 0.012);                                     // fúrcula
    S.sub(sphere(at(P, 0, 0.088, 0.1), 0.009), 0.008);                                      // umbigo
    // intersecções do abdômen e linha alba (mais largas no leve para sobreviver à malha grossa)
    const gr = hi ? 1 : 1.5;
    for (const y of [0.265, 0.195, 0.12]) S.sub(cone(at(P, 0, y, 0.1), at(P, 0.062, y - 0.004, 0.091), 0.0055 * gr, 0.0045 * gr), 0.012 * gr);
    S.sub(cone(at(P, 0, 0.05, 0.1), at(P, 0, 0.33, 0.104), 0.005 * gr, 0.005 * gr), 0.012 * gr);
    S.sub(cone(at(P, 0, 0.03, -0.10), at(C, 0, 0.22, -0.118), 0.007 * gr, 0.007 * gr), 0.014 * gr); // sulco da coluna
    return S;
  }

  const PART_T = 0, PART_SEAM = 1, PART_LL = 2, PART_LR = 3;

  function buildTorso(q) {
    const P = R('hips'), C = R('chest'), A = R('armL'), L = R('legL');
    const shape = torsoShape(q.hi);
    const yW = P[1] + 0.04;           // borda de cima do short (cós)
    const yB = yW - 0.028;            // borda de baixo do cós (só no alto)
    const yC = L[1] - 0.05;           // virilha: anel que se divide nas duas pernas do short
    const yTop = C[1] + 0.15;         // daqui para cima o tronco vira cúpula (ombros, trapézio)
    const infl = (y) => (y >= yW - 1e-5 ? 0 : q.hi ? (y >= yB - 1e-5 ? 0.0085 : 0.0045) : 0.0055);
    const sdf = (x, y, z) => shape.eval(x, y, z) - infl(y);
    const oz = -0.01;
    const forcedY = q.hi ? [yW, yW - 0.0006, yB, yB - 0.0006] : [yW, yW - 0.0006];
    const tube = rayTube({
      sdf, mode: 'last', tMax: 0.42, h: 0.004, N: q.N, F: q.F, alpha: 0.6, smooth: 2,
      prof: [[0, 1.2], [PI / 4, 0.8], [PI / 2, 1.2], [3 * PI / 4, 0.8], [PI, 1]],
      // mais lados na frente do peito/abdômen
      feat: (th, rg) => (rg.si === 0 ? q.frontT * Math.exp(-Math.pow(th / 0.7, 2)) * ss(P[1] + 0.03, P[1] + 0.1, rg.q[1]) : 0),
      segs: [
        {
          path: (s) => [0, yC + (yTop - yC) * s, oz, 0], R: q.R1, forced: forcedY.map((y) => (y - yC) / (yTop - yC)),
          // mais anéis no abdômen/peito, menos no short
          extra: (s) => { const y = yC + (yTop - yC) * s; return q.chestV * ss(P[1] + 0.03, P[1] + 0.1, y) - 0.35 * (1 - ss(P[1] - 0.03, P[1] + 0.02, y)); },
        },
        { path: (s) => [0, yTop, oz, s * q.eEnd], R: q.R2, skipFirst: true },
      ],
      pole: [[0, yTop, oz], [0, 1, 0]],
    });

    const M = new Mesh();
    const grp = (a, b, c) => ((M.p[3 * a + 1] + M.p[3 * b + 1] + M.p[3 * c + 1]) / 3 < yW - 1e-4 ? 1 : 0);
    const rings = tube.rings.map((rg) => rg.v.map((p) => M.v(p, PART_T)));
    for (let r = 0; r + 1 < rings.length; r++) strip(M, rings[r], rings[r + 1], grp);
    const pole = M.v(tube.pole, PART_T), top = rings[rings.length - 1];
    for (let j = 0; j < top.length; j++) M.tri(top[j], top[(j + 1) % top.length], pole, 0);

    // ---- pernas do short: o anel da virilha se divide em dois "D" fechados por uma costura em x = 0
    const N = q.N, half = N / 2, K = N / 4 - 1, hip = rings[0];
    const pf = M.at(hip[0]), pb = M.at(hip[half]);
    const seam = [];
    for (let k = 1; k <= K; k++) { const t = k / (K + 1); seam.push(M.v([0, yC, pb[2] + (pf[2] - pb[2]) * t], PART_SEAM)); }
    const cx = (y) => L[0] + 0.006 + 0.002 * (L[1] + 0.05 - y) / 0.24;
    for (const side of [1, -1]) {
      const part = side > 0 ? PART_LL : PART_LR;
      const topRing = side > 0 ? hip.slice(0, half + 1).concat(seam) : hip.slice(half).concat([hip[0]], seam.slice().reverse());
      const c0 = [side * cx(yC), yC, 0];
      const dirs = topRing.map((i) => {
        const p = M.at(i), dx = p[0] - c0[0], dz = p[2] - c0[2], l = Math.hypot(dx, dz) || 1;
        return [dx / l, 0, dz / l];
      });
      const clip = (x, y, z) => Math.max(sdf(x, y, z), -x * side);
      let prev = topRing;
      for (const dy of q.legY) {
        const y = yC - dy, c = [side * cx(y), y, 0];
        const ring = dirs.map((d) => { const t = castRay(clip, c, d, 0.25, 0.003, 'last'); return M.v([c[0] + d[0] * t, y, c[2] + d[2] * t], part); });
        strip(M, ring, prev, 1);
        prev = ring;
      }
      // barra: borda arredondada e dobra para dentro (dá espessura de tecido)
      const yH = yC - q.legY[q.legY.length - 1], ch = [side * cx(yH), yH, 0];
      const inward = (i, ins, dyy) => {
        const p = M.at(i), dx = ch[0] - p[0], dz = ch[2] - p[2], l = Math.hypot(dx, dz) || 1;
        return M.v([p[0] + dx / l * ins, p[1] + dyy, p[2] + dz / l * ins], part);
      };
      if (q.hem > 1) { const rr = prev.map((i) => inward(i, 0.004, -0.004)); strip(M, rr, prev, 1); prev = rr; }
      const lip = prev.map((i) => inward(i, q.hem > 1 ? 0.008 : 0.011, q.hem > 1 ? 0.012 : 0.008));
      strip(M, lip, prev, 1);
    }

    // ---- pesos
    const NW = neckBlend();
    const legW = (y) => { const d = L[1] - y; return d < -0.06 ? 0.5 * ss(-0.11, -0.06, d) : 1 - 0.5 * (1 - ss(-0.06, 0.08, d)); };
    const gate = (x, z, lx) => 1 - ss(0.075, 0.16, Math.hypot(x - lx, z));
    function wfn(x, y, z, part) {
      const s1 = ss(P[1] + 0.04, P[1] + 0.15, y), s2 = ss(C[1] - 0.08, C[1] + 0.06, y);
      const w = { hips: 1 - s1, spine: s1 * (1 - s2), chest: s1 * s2 };
      const take = (name, v) => {
        if (!(v > 0)) return;
        for (const k in w) w[k] *= 1 - v;
        w[name] = (w[name] || 0) + v;
      };
      const ax = Math.abs(x), sd = x >= 0 ? 'L' : 'R';
      if (part === PART_T) take('neck', NW(y) * (1 - ss(0.06, 0.09, ax)));
      const da = A[1] - y;
      take('arm' + sd, (1 - 0.4 * (1 - ss(-0.05, 0.04, da))) * ss(0.135, 0.205, ax) * ss(A[1] - 0.14, A[1] - 0.09, y));
      const W = legW(y);
      if (W > 0) {
        let wl, wr;
        const lx = cx(y);
        if (part === PART_T) { wl = W * gate(x, z, lx); wr = W * gate(x, z, -lx); }
        else if (part === PART_SEAM) { wl = wr = 0.5 * W; }
        else {
          const sg = part === PART_LL ? 1 : -1;
          const other = W * 0.5 * (1 - ss(0, 0.03, x * sg)) * ss(yC - 0.03, yC, y);
          if (sg > 0) { wl = W - other; wr = other; } else { wr = W - other; wl = other; }
        }
        let tot = wl + wr;
        if (tot > 1) { wl /= tot; wr /= tot; tot = 1; }
        for (const k in w) w[k] *= 1 - tot;
        w.legL = (w.legL || 0) + wl; w.legR = (w.legR || 0) + wr;
      }
      return w;
    }
    return toGeom(M, wfn);
  }

  // ================================================================ CABEÇA + PESCOÇO
  // referencial da cabeça: offsets em relação à junta head, escalados por K em torno do alto da cabeça
  function headFrame() {
    const H = R('head'), K = 1.06, TOP = 0.24;
    const hp = (dx, dy, dz) => [H[0] + dx * K, H[1] + TOP + (dy - TOP) * K, H[2] + dz * K];
    return { H, K, hp, eye: hp(0.032, 0.133, EYE_Z), eyeR: 0.0125 * K, O: hp(0, 0.10, 0) };
  }
  const EYE_Z = 0.072; // profundidade do centro do globo ocular (antes da escala)

  function headShape(hi) {
    const F = headFrame(), H = F.H, K = F.K, hp = F.hp;
    const E = (c, r, rot) => ell(hp(c[0], c[1], c[2]), [r[0] * K, r[1] * K, r[2] * K], rot);
    const C = (a, b, ra, rb) => cone(hp(a[0], a[1], a[2]), hp(b[0], b[1], b[2]), ra * K, rb * K);
    const S = new Shape();
    // pescoço (tag n) — não escala
    S.add(cone(at(H, 0, -0.17, -0.008), at(H, 0, 0.05, -0.014), 0.061, 0.054, 1.1), 0, 'n');
    S.add(cone(at(H, 0.05, 0.065, -0.022), at(H, 0.014, -0.135, 0.05), 0.011, 0.0095), 0.016, 'n'); // esternocleidomastoide
    S.add(ell(at(H, 0, -0.045, 0.042), [0.01, 0.014, 0.01]), 0.01, 'n');                            // pomo de adão
    // crânio e rosto (tag h)
    S.add(E([0, 0.142, -0.014], [0.079, 0.1, 0.099]), 0.025, 'h');                     // crânio
    S.add(E([0, 0.168, 0.028], [0.07, 0.056, 0.06]), 0.03, 'h');                       // testa
    S.add(E([0, 0.092, 0.03], [0.058, 0.058, 0.064]), 0.03, 'h');                      // maxila / meio do rosto
    S.add(E([0.05, 0.11, 0.048], [0.025, 0.013, 0.025]), 0.026, 'h');                  // maçã do rosto (zigomático)
    S.add(E([0.04, 0.075, 0.045], [0.021, 0.028, 0.026]), 0.026, 'h');                 // bochecha (magra)
    S.add(E([0, 0.048, 0.03], [0.045, 0.04, 0.056]), 0.022, 'h');                      // parte de baixo do rosto
    S.add(C([0.057, 0.094, -0.014], [0.051, 0.042, -0.004], 0.0105, 0.0105), 0.018, 'h'); // ramo da mandíbula
    S.add(C([0.051, 0.042, -0.004], [0.02, 0.013, 0.07], 0.0105, 0.0095), 0.018, 'h');   // corpo da mandíbula
    S.add(E([0, 0.015, 0.079], [0.025, 0.019, 0.018]), 0.016, 'h');                    // queixo
    S.add(C([0.012, 0.157, 0.088], [0.058, 0.158, 0.07], 0.011, 0.008), 0.015, 'h');   // arco da sobrancelha
    S.add(C([0, 0.142, 0.092], [0, 0.093, 0.116], 0.0082, 0.009), 0.012, 'h');         // dorso do nariz
    S.add(E([0, 0.088, 0.113], [0.0115, 0.0105, 0.0115]), 0.007, 'h');                // ponta do nariz
    S.add(E([0.0125, 0.0825, 0.102], [0.0085, 0.0075, 0.008]), 0.01, 'h');            // asas do nariz
    S.add(E([0, 0.086, 0.1], [0.011, 0.009, 0.013]), 0.008, 'h');                      // base do nariz
    S.add(C([0, 0.085, 0.112], [0, 0.081, 0.096], 0.0048, 0.0052), 0.006, 'h');       // columela
    S.add(E([0, 0.064, 0.09], [0.023, 0.0075, 0.011]), 0.01, 'h');                     // lábio superior
    S.add(E([0, 0.0515, 0.088], [0.02, 0.0078, 0.011]), 0.01, 'h');                    // lábio inferior
    S.add(E([0.079, 0.117, -0.015], [0.012, 0.032, 0.02], [-0.2, -0.3, 0]), 0.006, 'h'); // orelha
    // órbita (o globo ocular é uma malha à parte)
    S.sub(E([0.032, 0.133, 0.088], [0.022, 0.0135, 0.018]), 0.007);
    // pálpebras: esferas deslocadas do globo; cobrem a parte de cima e a de baixo do olho
    S.add(E([0.032, 0.139, EYE_Z], [0.0136, 0.013, 0.013]), 0.002, 'h');              // pálpebra superior
    S.add(E([0.032, 0.127, EYE_Z], [0.0128, 0.0118, 0.0118]), 0.002, 'h');            // pálpebra inferior
    if (hi) {
      S.sub(C([0, 0.0575, 0.1], [0.02, 0.0585, 0.094], 0.0016, 0.0016), 0.003);       // linha da boca
      S.sub(E([0.0075, 0.0775, 0.104], [0.0026, 0.002, 0.0035]), 0.003);              // narinas (por baixo)
      S.sub(E([0.09, 0.112, -0.01], [0.008, 0.014, 0.01]), 0.004);                    // concha da orelha
    }
    return S;
  }

  const PART_H = 0, PART_EYE = 1, IRIS = 0.45; // raio angular da íris (rad)

  // globo ocular: esfera com polo para +z; grupo 2 = íris (frente), grupo 1 = branco
  function addEye(M, c, r, angs, segs) {
    const A = [0].concat(angs, [PI]), rings = [];
    for (let i = 0; i < A.length; i++) {
      const a = A[i], ring = [];
      if (i === 0 || i === A.length - 1) { const id = M.v([c[0], c[1], c[2] + r * Math.cos(a)], PART_EYE); for (let k = 0; k < segs; k++) ring.push(id); }
      else for (let k = 0; k < segs; k++) {
        const f = 2 * PI * k / segs;
        ring.push(M.v([c[0] + r * Math.sin(a) * Math.cos(f), c[1] + r * Math.sin(a) * Math.sin(f), c[2] + r * Math.cos(a)], PART_EYE));
      }
      rings.push(ring);
    }
    for (let i = 0; i + 1 < rings.length; i++) {
      const g = A[i + 1] <= IRIS + 1e-6 ? 2 : 1, a0 = rings[i], a1 = rings[i + 1];
      for (let k = 0; k < segs; k++) {
        const k1 = (k + 1) % segs;
        if (i + 2 < rings.length) M.tri(a0[k], a1[k], a1[k1], g); // a1 não é o polo de trás
        if (i > 0) M.tri(a0[k], a1[k1], a0[k1], g);               // a0 não é o polo da frente
      }
    }
  }

  function buildHead(q) {
    const HF = headFrame(), H = HF.H, Nk = R('neck');
    const shape = headShape(q.hi);
    const sdf = (x, y, z) => shape.eval(x, y, z);
    const O = HF.O;
    const e0 = -58 * DEG, e1 = q.eEnd, y0 = Nk[1] - 0.045, y1 = Nk[1] + 0.055;
    const tube = rayTube({
      sdf, mode: 'last', tMax: 0.19, h: 0.002, N: q.N, F: q.F, alpha: 0.55, smooth: 1,
      prof: [[0, 2], [PI / 4, 1], [PI / 2, 1], [3 * PI / 4, 0.6], [PI, 0.6]],
      feat: (th, rg) => {
        if (rg.si === 0) return 0;
        const e = rg.e / DEG;
        const face = ss(-58, -45, e) * (1 - ss(28, 40, e)), ear = ss(-18, -8, e) * (1 - ss(28, 36, e));
        return q.faceT * Math.exp(-Math.pow(th / 0.75, 2)) * face + 0.6 * Math.exp(-Math.pow((th - 1.76) / 0.28, 2)) * ear;
      },
      segs: [
        { path: (s) => [0, y0 + (y1 - y0) * s, -0.006, 0], R: q.Rn },
        {
          path: (s) => [O[0], O[1], O[2], e0 + (e1 - e0) * s], R: q.Rc,
          extra: (s) => { const e = (e0 + (e1 - e0) * s) / DEG; return q.faceV * ss(-60, -45, e) * (1 - ss(28, 40, e)) - 0.45 * ss(40, 60, e); },
        },
      ],
      pole: [O, [0, 1, 0]],
    });
    const M = new Mesh();
    const rings = tube.rings.map((rg) => rg.v.map((p) => M.v(p, PART_H)));
    for (let r = 0; r + 1 < rings.length; r++) strip(M, rings[r], rings[r + 1], 0);
    const pole = M.v(tube.pole, PART_H), top = rings[rings.length - 1];
    for (let j = 0; j < top.length; j++) M.tri(top[j], top[(j + 1) % top.length], pole, 0);
    const ec = HF.eye;
    for (const s of [1, -1]) addEye(M, [s * ec[0], ec[1], ec[2]], HF.eyeR, q.eyeA, q.eyeSeg);

    const NW = neckBlend();
    function wfn(x, y, z, part) {
      if (part === PART_EYE) return { head: 1 };
      const tg = { h: 1e9, n: 1e9 };
      shape.eval(x, y, z, tg);
      const wh = Math.max(ss(-0.012, 0.012, tg.n - tg.h), ss(H[1] + 0.09, H[1] + 0.12, y));
      const nw = NW(y);
      return { head: wh, neck: (1 - wh) * nw, chest: (1 - wh) * (1 - nw) };
    }
    return toGeom(M, wfn);
  }

  // ================================================================ qualidade (alto / leve)
  const Q = {
    torso: {
      hi: { hi: true, N: 52, F: 104, R1: 40, R2: 16, eEnd: 82 * DEG, legY: [0.013, 0.028, 0.045, 0.062, 0.079, 0.093, 0.10], hem: 2, frontT: 0.4, chestV: 0.3 },
      lo: { hi: false, N: 24, F: 72, R1: 19, R2: 9, eEnd: 78 * DEG, legY: [0.035, 0.068, 0.10], hem: 1, frontT: 0.7, chestV: 0.6 },
    },
    head: {
      hi: { hi: true, N: 56, F: 112, Rn: 7, Rc: 34, eEnd: 84 * DEG, faceT: 0.9, faceV: 0.7, eyeA: [0.25, 0.45, 0.7, 1.05, 1.5, 1.95, 2.45], eyeSeg: 12 },
      lo: { hi: false, N: 28, F: 84, Rn: 4, Rc: 17, eEnd: 78 * DEG, faceT: 1.6, faceV: 1.6, eyeA: [0.45, 1.05, 1.9, 2.6], eyeSeg: 8 },
    },
  };

  // ================================================================ API
  // Geometrias geradas uma vez (na primeira leitura de .hi / .lo) e compartilhadas por todos os
  // lutadores: não altere nem descarte. Ler só .lo não gera a versão alta.
  function lazyPair(build, q, extra) {
    const out = Object.assign({}, extra), memo = {};
    for (const k of ['hi', 'lo']) {
      Object.defineProperty(out, k, { enumerable: true, get: () => memo[k] || (memo[k] = build(q[k])) });
    }
    return out;
  }
  const cache = {};
  G.BODY.torso = function (o) { return cache.torso || (cache.torso = lazyPair(buildTorso, Q.torso, { groups: true })); };
  G.BODY.head = function (o) { return cache.head || (cache.head = lazyPair(buildHead, Q.head, { eyes: true })); };
  // depuração: campos de distância (negativo = dentro), sem o short
  G.BODY._sdf = {
    torso: (hi) => { const s = torsoShape(hi !== false); return (x, y, z) => s.eval(x, y, z); },
    head: (hi) => { const s = headShape(hi !== false); return (x, y, z) => s.eval(x, y, z); },
  };
  G.BODY.triCount = function (geom) {
    if (!geom) return 0;
    return geom.index ? geom.index.count / 3 : geom.getAttribute('position').count / 3;
  };

  // lista de erros (vazia = ok)
  G.BODY.validate = function (geom, nome) {
    const E = [], pre = (nome || 'geom') + ': ';
    if (!geom || !geom.getAttribute) return [pre + 'geometria inválida'];
    const need = { position: 3, normal: 3, skinIndex: 4, skinWeight: 4 };
    for (const k in need) {
      const a = geom.getAttribute(k);
      if (!a) E.push(pre + 'falta atributo ' + k);
      else if (a.itemSize !== need[k]) E.push(pre + k + ' com itemSize ' + a.itemSize + ' (esperado ' + need[k] + ')');
    }
    if (E.length) return E;
    const Pa = geom.getAttribute('position'), Na = geom.getAttribute('normal'), SI = geom.getAttribute('skinIndex'), SW = geom.getAttribute('skinWeight');
    const n = Pa.count;
    for (const [k, a] of [['normal', Na], ['skinIndex', SI], ['skinWeight', SW]]) if (a.count !== n) E.push(pre + k + ' tem ' + a.count + ' itens, position tem ' + n);
    if (E.length) return E;
    let nanP = 0, nanN = 0, badSum = 0, badIdx = 0, badW = 0, ex = -1;
    for (let i = 0; i < n; i++) {
      if (!isFinite(Pa.getX(i)) || !isFinite(Pa.getY(i)) || !isFinite(Pa.getZ(i))) nanP++;
      if (!isFinite(Na.getX(i)) || !isFinite(Na.getY(i)) || !isFinite(Na.getZ(i))) nanN++;
      const w = [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)], j = [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)];
      let s = 0;
      for (let c = 0; c < 4; c++) {
        if (!isFinite(w[c]) || w[c] < 0) badW++;
        s += w[c];
        if (!(j[c] >= 0 && j[c] <= 16 && j[c] % 1 === 0)) badIdx++;
      }
      if (!(Math.abs(s - 1) <= 0.001)) { badSum++; if (ex < 0) ex = i; }
    }
    if (nanP) E.push(pre + nanP + ' posições com NaN/infinito');
    if (nanN) E.push(pre + nanN + ' normais com NaN/infinito');
    if (badW) E.push(pre + badW + ' pesos negativos ou inválidos');
    if (badSum) E.push(pre + badSum + ' vértices com soma de pesos != 1 (ex.: vértice ' + ex + ')');
    if (badIdx) E.push(pre + badIdx + ' índices de junta fora de 0..16');
    const I = geom.index;
    if (I) {
      if (I.count % 3) E.push(pre + 'índice não é múltiplo de 3');
      let out = 0;
      for (let i = 0; i < I.count; i++) { const v = I.getX(i); if (!(v >= 0 && v < n)) out++; }
      if (out) E.push(pre + out + ' índices de vértice fora do intervalo');
    } else if (n % 3) E.push(pre + 'sem índice e nº de vértices não é múltiplo de 3');
    return E;
  };
})();
