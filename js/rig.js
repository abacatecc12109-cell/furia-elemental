// Boneco articulado com roupas que balançam (correntes verlet)
(function () {
  const T = THREE;
  const JN = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
  G.JN = JN;
  const HIP_Y = 1.0;

  function mat(c, o = {}) { return new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0 }, o)); }
  function shade(m) { m.castShadow = true; m.receiveShadow = true; return m; }
  function cap(r, len, m) { return shade(new T.Mesh(new T.CapsuleGeometry(r, len, 4, 12), m)); }

  // Corrente verlet (faixa, rabo de cavalo, mangas)
  G.Chain = class {
    constructor(n, seg, w, th, material) {
      this.n = n; this.seg = seg;
      this.p = []; this.o = [];
      for (let i = 0; i < n; i++) { this.p.push(new T.Vector3()); this.o.push(new T.Vector3()); }
      this.group = new T.Group();
      this.links = [];
      const g = new T.BoxGeometry(w, th, seg * 1.08);
      // desempenho: os elos são só transformações; uma malha instanciada desenha todos numa chamada só
      this.inst = shade(new T.InstancedMesh(g, material, n - 1));
      this.inst.frustumCulled = false; this.group.add(this.inst);
      for (let i = 0; i < n - 1; i++) this.links.push(new T.Object3D());
      this.init = false;
    }
    update(anchor, dt, wind) {
      if (!this.init) {
        for (let i = 0; i < this.n; i++) { this.p[i].copy(anchor); this.p[i].y -= i * this.seg; this.o[i].copy(this.p[i]); }
        this.init = true;
      }
      dt = Math.min(dt, 0.033);
      this.p[0].copy(anchor); this.o[0].copy(anchor);
      const tmp = new T.Vector3();
      for (let i = 1; i < this.n; i++) {
        const p = this.p[i], o = this.o[i];
        tmp.copy(p).sub(o).multiplyScalar(0.93);
        o.copy(p);
        p.add(tmp);
        p.y -= 9.8 * dt * dt * 1.2;
        if (wind) p.addScaledVector(wind, dt * dt);
        if (p.y < 0.03) p.y = 0.03;
      }
      for (let k = 0; k < 3; k++) {
        for (let i = 1; i < this.n; i++) {
          const a = this.p[i - 1], b = this.p[i];
          tmp.copy(b).sub(a);
          const d = tmp.length() || 1e-4;
          const diff = (d - this.seg) / d;
          if (i === 1) b.addScaledVector(tmp, -diff);
          else { a.addScaledVector(tmp, diff * 0.5); b.addScaledVector(tmp, -diff * 0.5); }
        }
        this.p[0].copy(anchor);
        if (this.col) for (let i = 1; i < this.n; i++) this.col(this.p[i]);
      }
      this.draw();
    }
    draw() {
      for (let i = 0; i < this.n - 1; i++) {
        const m = this.links[i];
        m.position.copy(this.p[i]).add(this.p[i + 1]).multiplyScalar(0.5);
        m.lookAt(this.p[i + 1]);
        m.updateMatrix(); this.inst.setMatrixAt(i, m.matrix);
      }
      this.inst.instanceMatrix.needsUpdate = true;
    }
    reset() { this.init = false; }
  };

  // ---------- roupas de monge ----------
  // Cada peça é uma "casca" feita do próprio corpo: mesmos vértices e ossos, empurrados um pouco para fora
  // pela normal, ficando só os triângulos da região da roupa. Assim a roupa dobra junto com o corpo.
  const BI = {}; JN.forEach((n, i) => (BI[n] = i));
  function shell(src, keep, off) {
    const P = src.attributes.position, N = src.attributes.normal, SI = src.attributes.skinIndex, SW = src.attributes.skinWeight;
    const n = P.count, dom = new Int16Array(n), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let bw = -1, b = 0;
      for (let c = 0; c < 4; c++) { const w = SW.array[i * 4 + c]; if (w > bw) { bw = w; b = SI.array[i * 4 + c]; } }
      dom[i] = b;
    }
    const v = (i) => ({ i, b: dom[i], x: P.getX(i), y: P.getY(i), z: P.getZ(i) });
    const idx = src.index ? src.index.array : null, cnt = idx ? idx.length : n, out = [];
    for (let t = 0; t < cnt; t += 3) {
      const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2;
      if (keep(v(a)) && keep(v(b)) && keep(v(c))) out.push(a, b, c);
    }
    for (let i = 0; i < n; i++) {
      const o = typeof off === 'function' ? off(v(i)) : off;
      pos[i * 3] = P.getX(i) + N.getX(i) * o; pos[i * 3 + 1] = P.getY(i) + N.getY(i) * o; pos[i * 3 + 2] = P.getZ(i) + N.getZ(i) * o;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', N); g.setAttribute('skinIndex', SI); g.setAttribute('skinWeight', SW);
    g.setIndex(out); g.computeBoundingSphere(); g.userData.keep = true;
    return g;
  }
  // casca alisada: como shell, mas os vértices vêm de uma versão alisada (Taubin) da malha, nunca por dentro da pele.
  // Some com o relevo dos músculos (colete grosso por cima do peito, não "pintado" nele).
  function smoothShell(src, keep, off, it = 16) {
    const P = src.attributes.position, N = src.attributes.normal, n = P.count, I = src.index.array, rep = new Int32Array(n), seen = new Map();
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k); }
    const nb = new Map(), link = (a, b) => { a = rep[a]; b = rep[b]; if (a === b) return; if (!nb.has(a)) nb.set(a, new Set()); nb.get(a).add(b); };
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) link(I[t + e], I[t + ((e + 1) % 3)]), link(I[t + ((e + 1) % 3)], I[t + e]);
    const ck = src.uuid + '_' + it; let X = smoothShell.C[ck];
    if (!X) { X = Float32Array.from(P.array); for (let k = 0; k < it; k++) { const k2 = k % 2 ? -0.53 : 0.5, Y2 = Float32Array.from(X); for (const [a, s] of nb) { let sx = 0, sy = 0, sz = 0; for (const b of s) { sx += X[b * 3]; sy += X[b * 3 + 1]; sz += X[b * 3 + 2]; } const c = s.size; Y2[a * 3] += k2 * (sx / c - X[a * 3]); Y2[a * 3 + 1] += k2 * (sy / c - X[a * 3 + 1]); Y2[a * 3 + 2] += k2 * (sz / c - X[a * 3 + 2]); } X = Y2; } smoothShell.C[ck] = X; }
    const g = shell(src, keep, 0), pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const r = rep[i], nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), d = (P.getX(i) - X[r * 3]) * nx + (P.getY(i) - X[r * 3 + 1]) * ny + (P.getZ(i) - X[r * 3 + 2]) * nz;
      const o = Math.max(d + 0.009, typeof off === 'function' ? off({ x: P.getX(i), y: P.getY(i), z: P.getZ(i) }) : off);
      pos.setXYZ(i, X[r * 3] + nx * o, X[r * 3 + 1] + ny * o, X[r * 3 + 2] + nz * o);
    }
    // normais da superfície nova, iguais nos vértices repetidos (costuras)
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.computeVertexNormals();
    const G2 = g.attributes.normal, acc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = rep[i]; acc[r * 3] += G2.getX(i); acc[r * 3 + 1] += G2.getY(i); acc[r * 3 + 2] += G2.getZ(i); }
    for (let i = 0; i < n; i++) { const r = rep[i], l = Math.hypot(acc[r * 3], acc[r * 3 + 1], acc[r * 3 + 2]) || 1; G2.setXYZ(i, acc[r * 3] / l, acc[r * 3 + 1] / l, acc[r * 3 + 2] / l); }
    return g;
  }
  smoothShell.C = {};
  // ---------- bandagens ----------
  // Tira de pano enrolada de verdade no corpo: para cada ponto do caminho (ângulo, altura) acha a pele com um raio saindo do
  // centro do membro, estica o pano por cima dos vãos e copia os pesos dos ossos da pele (dobra junto com o corpo).
  // A borda de baixo fica mais alta que a de cima, então cada volta aparece como uma tira separada por cima da outra.
  class Skin {
    constructor(src, ax, ok) { // ax 'y': enrola em volta do eixo vertical (tronco, braço, perna); 'z': em volta do comprimento do pé
      const P = src.attributes.position, I = src.index.array; this.src = src; this.ax = ax; this.B = new Map(); this.b = 0.012;
      const n = P.count, X = (this.X = new Float32Array(n)), V = (this.V = new Float32Array(n)), W = (this.W = new Float32Array(n));
      for (let i = 0; i < n; i++) { X[i] = P.getX(i); V[i] = ax === 'z' ? P.getZ(i) : P.getY(i); W[i] = ax === 'z' ? P.getY(i) : P.getZ(i); }
      for (let t = 0; t < I.length; t += 3) { if (ok && !ok(X[I[t]], V[I[t]], W[I[t]])) continue; const a = V[I[t]], b = V[I[t + 1]], c = V[I[t + 2]], lo = Math.floor(Math.min(a, b, c) / this.b), hi = Math.floor(Math.max(a, b, c) / this.b); for (let k = lo; k <= hi; k++) { if (!this.B.has(k)) this.B.set(k, []); this.B.get(k).push(t); } }
    }
    cut(v) { // contorno do membro na altura v: segmentos [x, w, x, w, vértice]
      const I = this.src.index.array, { X, V, W } = this, S = [];
      for (const t of this.B.get(Math.floor(v / this.b)) || []) {
        const p = []; for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)], da = V[a] - v, db = V[b] - v; if (da < 0 === db < 0) continue; const u = da / (da - db); p.push(X[a] + (X[b] - X[a]) * u, W[a] + (W[b] - W[a]) * u, u < 0.5 ? a : b); }
        if (p.length === 6) S.push(p);
      }
      return S;
    }
    hit(a, v, c) {
      if (!this.mem) this.mem = new Map(); const key = Math.round(v * 2000); let S = this.mem.get(key); if (!S) this.mem.set(key, (S = this.cut(key / 2000)));
      const dx = Math.sin(a), dw = Math.cos(a); let best = -1, vi = 0;
      for (const s of S) { const ax = s[0] - c[0], aw = s[1] - c[1], bx = s[3] - c[0], bw = s[4] - c[1], ca = dx * aw - dw * ax, cb = dx * bw - dw * bx; if (ca < 0 === cb < 0) continue; const u = ca / (ca - cb), r = dx * (ax + (bx - ax) * u) + dw * (aw + (bw - aw) * u); if (r > best) { best = r; vi = u < 0.5 ? s[2] : s[5]; } }
      return { r: best, vi };
    }
    // path: função u -> [ângulo, altura]; c: centro [x, w] (ou função da altura); w largura; o0/o1 folga da borda de cima/baixo
    strip(path, o) {
      const N = o.n || 24, w = o.w || 0.03, o0 = o.o0 != null ? o.o0 : 0.004, o1 = o.o1 != null ? o.o1 : 0.0095, ce = typeof o.c === 'function' ? o.c : () => o.c, K = [];
      for (let i = 0; i <= N; i++) { const [a, v] = path(i / N), q = { a, v, h: [] }; for (const s of [0.5, -0.5]) { const c = ce(v + s * w), h = this.hit(a, v + s * w, c); q.h.push({ r: h.r, vi: h.vi, c, v: v + s * w }); } K.push(q); }
      for (const j of [0, 1]) { let last = 0.05, lv = 0; for (const q of K) { if (q.h[j].r > 0) { last = q.h[j].r; lv = q.h[j].vi; } else { q.h[j].r = last; q.h[j].vi = lv; } } for (let it = 0; it < (o.st || 3); it++) for (let i = 1; i < N; i++) K[i].h[j].r = Math.max(K[i].h[j].r, (K[i - 1].h[j].r + K[i + 1].h[j].r) / 2 - 0.0005); }
      const A = this.src.attributes, nv = (N + 1) * 4, pos = new Float32Array(nv * 3), si = new A.skinIndex.array.constructor(nv * 4), sw = new A.skinWeight.array.constructor(nv * 4), idx = [];
      K.forEach((q, i) => { [[0, o0], [1, o1], [1, o1], [1, -0.002]].forEach(([j, off], k) => {
        const h = q.h[j], r = h.r + off, x = h.c[0] + Math.sin(q.a) * r, d = h.c[1] + Math.cos(q.a) * r, b = i * 4 + k; pos[b * 3] = x; pos[b * 3 + 1] = this.ax === 'z' ? d : h.v; pos[b * 3 + 2] = this.ax === 'z' ? h.v : d;
        for (let m = 0; m < 4; m++) { si[b * 4 + m] = A.skinIndex.array[h.vi * 4 + m]; sw[b * 4 + m] = A.skinWeight.array[h.vi * 4 + m]; }
      }); const m = q.h[1], mx = m.c[0] + Math.sin(q.a) * m.r; if (i < N && !(o.skip && o.skip(mx, m.v))) { const b = i * 4; idx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4, b + 2, b + 3, b + 6, b + 3, b + 7, b + 6); } });
      if ((K[N].a > K[0].a) === (this.ax === 'z')) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4, A.skinIndex.normalized)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, A.skinWeight.normalized));
      g.setIndex(idx); g.computeVertexNormals(); g.userData.keep = true; return g;
    }
    mid(v) { let x0 = 9, x1 = -9, w0 = 9, w1 = -9; for (const s of this.cut(v)) { x0 = Math.min(x0, s[0], s[3]); x1 = Math.max(x1, s[0], s[3]); w0 = Math.min(w0, s[1], s[4]); w1 = Math.max(w1, s[1], s[4]); } return x0 > x1 ? [0, 0] : [(x0 + x1) / 2, (w0 + w1) / 2]; }
    // espiral de v0 até v1 em várias voltas irregulares
    coil(v0, v1, w, o = {}) {
      const turns = Math.max(1, Math.round(Math.abs(v1 - v0) / (w * 0.72))), out = [], a0 = o.a || 0, memo = new Map(), c = (v) => { const k = Math.round(v * 60); if (!memo.has(k)) memo.set(k, this.mid(Math.min(Math.max(v0, v1), Math.max(Math.min(v0, v1), k / 60)))); return memo.get(k); };
      for (let t = 0; t < turns; t++) { const b = v0 + ((v1 - v0) * (t + 0.5)) / turns, sl = Math.sin(t * 2.3 + a0) * w * 0.3, ph = t * 1.9 + a0; out.push(this.strip((u) => [ph + u * 6.5, b + Math.sin(u * 6.2832 + ph * 0.7) * sl + (u - 0.5) * w * 0.25], Object.assign({ w: w * (0.94 + 0.16 * Math.sin(t * 5.1)), c: o.c || c, n: o.n }, o.s, o.grow ? { o0: 0.004 + t * 0.0003, o1: 0.0095 + t * 0.0003 } : {}))); }
      return out;
    }
  }
  // ---------- desenho de cada roupa (uma por elemento) ----------
  // Terra: monge pesado — túnica fechada sem manga, calça bem larga, cinto grosso de corda, faixas altas nas canelas,
  //        ombreira de pedra no ombro esquerdo, braçadeiras e avental na frente e atrás.
  // Ar:    nômade do vento — túnica de mangas compridas que abrem no punho, faixa cruzada no peito, avental longo atrás.
  // Fogo:  lutador — colete aberto até a barriga, sem mangas, cinto largo com fivela, ombreiras e braçadeiras douradas.
  // Água:  sábio — manto com gola em V, mangas compridas com punhos claros, saia do manto cobrindo as coxas e aventais.
  // Fumaça: ninja das cinzas — jaqueta justa de gola alta, só a manga esquerda (a direita é enfaixada), calça larga presa
  //        por faixas altas, faixa larga na cintura, máscara de pano no rosto, bolsa de bombas e retalhos rasgados atrás.
  // Sombras: lutador das trevas — túnica escura de um ombro só, braços, mãos, pescoço, costelas, canelas e pés enfaixados,
  //        máscara de bandagem no rosto, faixa na cintura, abas rasgadas, cabelo preto comprido e chifres.
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  function clothesFor(style, geo, lv, Y) {
    const is = (b, ...names) => names.some((nm) => BI[nm] === b);
    const torso = geo.torso[lv], LR = ['L', 'R'];
    const body = (p) => is(p.b, 'spine', 'chest') || (is(p.b, 'hips') && p.y > Y.waist - 0.03);
    const vcut = (depth, w) => (p) => p.z > 0 && p.y > depth && Math.abs(p.x) < w + (p.y - depth) * 0.55;
    const sleeves = (toWrist, flare) => LR.map((s) => shell(geo['arm' + s][lv],
      (p) => is(p.b, 'chest', 'arm' + s) || (toWrist && is(p.b, 'fore' + s) && p.y > Y.wrist + 0.02),
      (p) => 0.016 + flare * clamp01((Y.elbow - p.y) / (Y.elbow - Y.wrist))));
    const pants = (loose) => [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.02 + loose * 0.3),
      ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.foot + 0.12,
        (p) => 0.02 + loose * clamp01((Y.knee + 0.15 - p.y) / 0.3) * clamp01((p.y - Y.foot - 0.12) / 0.12) + loose * 0.3))];
    const belt = (h, off) => shell(torso, (p) => Math.abs(p.y - Y.waist) < h && !is(p.b, 'chest', 'neck', 'head'), off);
    const wraps = (top) => LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'shin' + s, 'foot' + s) && p.y > Y.foot + 0.02 && p.y < Y.foot + top, 0.028));
    const D = {
      earth: () => ({ robe: [shell(torso, body, 0.016)], pants: pants(0.045), trim: [belt(0.055, 0.042), ...wraps(0.28)] }),
      air: () => ({ robe: [shell(torso, (p) => body(p) && !vcut(Y.chest + 0.02, 0.015)(p), 0.014), ...sleeves(true, 0.05)], pants: pants(0.03),
        trim: [shell(torso, (p) => body(p) && Math.abs(p.y - Y.waist - 0.2 - p.x * 0.9) < 0.04, 0.026), belt(0.022, 0.03), ...wraps(0.16)] }),
      fire: () => ({ robe: [shell(torso, (p) => body(p) && !vcut(Y.waist + 0.06, 0.03)(p), 0.015)], pants: pants(0.015),
        trim: [belt(0.05, 0.036), ...wraps(0.14)] }),
      water: () => ({ robe: [shell(torso, (p) => body(p) && !vcut(Y.chest - 0.06, 0.01)(p), 0.015), ...sleeves(true, 0.02),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s) && p.y > Y.knee + 0.06 && p.y < Y.waist, 0.05))],
        pants: [...pants(0.02), belt(0.04, 0.034)], // faixa larga escura na cintura
        trim: [belt(0.009, 0.04), ...LR.map((s) => shell(geo['arm' + s][lv], (p) => is(p.b, 'fore' + s, 'hand' + s) && p.y > Y.wrist + 0.0 && p.y < Y.wrist + 0.07, 0.03))] }),
      smoke: () => ({ robe: [shell(torso, (p) => body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.3), 0.017),
        shell(geo.armL[lv], (p) => is(p.b, 'chest', 'armL') || (is(p.b, 'foreL') && p.y > Y.wrist + 0.02), (p) => 0.016 + 0.012 * clamp01((Y.elbow - p.y) / (Y.elbow - Y.wrist)))],
        pants: pants(0.04),
        trim: [belt(0.06, 0.04), shell(torso, (p) => body(p) && Math.abs(p.y - Y.waist - 0.22 + p.x * 0.9) < 0.035, 0.03), ...wraps(0.34),
          shell(geo.armR[lv], (p) => is(p.b, 'foreR', 'handR') && p.y > Y.wrist - 0.02 && p.y < Y.elbow - 0.02, 0.022)] }),
      // Estrela (usuário do stand): sobretudo comprido escuro de gola alta, aberto no peito, com a saia do casaco até abaixo do joelho
      star: () => ({ robe: [shell(torso, (p) => (body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.26)) && !vcut(Y.chest - 0.04, 0.02)(p), 0.017), ...sleeves(true, 0.012),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.knee - 0.14 && p.y < Y.waist, (p) => 0.05 + 0.03 * clamp01((Y.knee - p.y + 0.1) / 0.3)))],
        pants: pants(0.012), trim: [belt(0.028, 0.034)] }),
      // Teia: o traje é pintado no próprio corpo (webSuit); só a máscara alisada por cima da cabeça
      web: () => ({ robe: [], pants: [], trim: [], mask: [webMask(geo.head[lv])] }),
      // stand: peito nu, calção justo, faixa na cintura e caneleiras
      stand: () => ({ robe: [], pants: [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.012),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s) && p.y > Y.knee + 0.05, 0.012))], trim: [belt(0.045, 0.03), ...wraps(0.1)] }),
      // Lapso (usuário): casaco aberto até a barriga, mangas compridas com punhos, cinto fino; calça justa
      lapse: () => ({ robe: [shell(torso, (p) => (body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.2)) && !vcut(Y.waist + 0.02, 0.025)(p), 0.016), ...sleeves(true, 0.01)],
        pants: pants(0.014), trim: [belt(0.03, 0.034), ...LR.map((s) => shell(geo['arm' + s][lv], (p) => is(p.b, 'fore' + s, 'hand' + s) && p.y > Y.wrist && p.y < Y.wrist + 0.06, 0.03))] }),
      // stand do Lapso: corpo liso com calção curto, cinto e caneleiras
      lstand: () => ({ robe: [], pants: [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.012)], trim: [belt(0.04, 0.03), ...wraps(0.12)] }),
      // Céu (usuário): batina fechada de gola alta até a canela, mangas compridas e faixa fina
      heaven: () => ({ robe: [shell(torso, (p) => body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.24), 0.017), ...sleeves(true, 0.012),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.knee - 0.3 && p.y < Y.waist, (p) => 0.05 + 0.045 * clamp01((Y.knee - p.y + 0.1) / 0.45)))],
        pants: pants(0.012), trim: [belt(0.022, 0.036)] }),
      // stand do Céu: corpo liso, coxas largas (patas de centauro) e cascos escuros
      hstand: () => ({ robe: [], pants: [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.012),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s) && p.y > Y.knee - 0.02, 0.022))], trim: [belt(0.03, 0.03), ...wraps(0.14)] }),
      // Relógio Alien (herói humano): camiseta de manga curta com a listra preta no meio do peito e calça cargo larga
      // Papel (usuário): sobretudo preto comprido e fechado, de gola alta, mangas compridas
      papel: () => ({ robe: [shell(torso, (p) => body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.24), 0.017), ...sleeves(true, 0.014),
        ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.knee - 0.2 && p.y < Y.waist, (p) => 0.05 + 0.04 * clamp01((Y.knee - p.y + 0.1) / 0.35)))],
        pants: pants(0.014), trim: [belt(0.026, 0.036), ...wraps(0.22)] }),
      // stand de papel: corpo liso (as peças de papel vêm em js/papel-base.js)
      pstand: () => ({ robe: [], pants: [], trim: [] }),
      // Oito Portões: macacão verde-escuro inteiriço e justo (mangas até o punho, calça até as polainas), colete tático
      // verde-claro grosso por cima (barra, zíper, costura das costas, ombros acolchoados), polainas laranja franzidas,
      // faixa vermelha na cintura, ataduras nas mãos e sandália ninja. Gola, bolsos, cabelo tigela e sobrancelhas: portoesGear.
      portoes: () => {
        const band = [], n = lv === 'lo' ? 10 : 20;
        for (const s of LR) { const A = new Skin(geo['arm' + s][lv], 'y'); band.push(...A.coil(Y.wrist - 0.085, Y.wrist + 0.05, 0.027, { n: Math.round(n * 0.8), a: s === 'R' ? 0.4 : 2.2, grow: 1 })); }
        const vestOn = (p) => (body(p) || (is(p.b, 'armL', 'armR') && Math.abs(p.x) < 0.2)) && p.y > Y.waist - 0.012, SM = (p) => 0.03 + 0.006 * clamp01((p.y - Y.waist) / 0.25);
        const legs = (f, off) => LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'shin' + s, 'foot' + s) && f(p), off));
        return {
          robe: [shell(torso, (p) => body(p) || is(p.b, 'armL', 'armR') || (is(p.b, 'neck') && p.y < Y.chest + 0.2), 0.011), ...sleeves(true, 0.004)],
          pants: pants(0.006),
          vest: [smoothShell(torso, vestOn, SM, 30)],
          vestd: [smoothShell(torso, (p) => vestOn(p) && p.y < Y.waist + 0.03, (p) => SM(p) + 0.009, 30), // barra grossa
            smoothShell(torso, (p) => vestOn(p) && p.z < -0.02 && Math.abs(p.y - Y.chest - 0.03) < 0.011, (p) => SM(p) + 0.005, 30), // costura das costas
            smoothShell(torso, (p) => vestOn(p) && p.z > 0.02 && Math.abs(Math.abs(p.x) - 0.085) < 0.011 && p.y < Y.chest + 0.02, (p) => SM(p) + 0.004, 30)], // recortes da frente
          zip: [smoothShell(torso, (p) => vestOn(p) && p.z > 0 && Math.abs(p.x) < 0.0125, (p) => SM(p) + 0.006, 30)],
          belt: [shell(torso, (p) => Math.abs(p.y - (Y.waist - 0.05)) < 0.027 && !is(p.b, 'chest', 'neck', 'head'), 0.034)],
          // polainas: franzidas (ondas na casca) com um punho dobrado em cima
          trim: [...legs((p) => p.y > Y.foot - 0.02 && p.y < Y.foot + 0.255, (p) => 0.027 + 0.008 * (0.5 + 0.5 * Math.sin(p.y * 105)) + 0.006 * clamp01((p.y - Y.foot) / 0.2)),
            ...legs((p) => p.y > Y.foot + 0.225 && p.y < Y.foot + 0.29, 0.045)],
          sole: [...legs((p) => is(p.b, 'foot' + 'L', 'foot' + 'R') && p.y < 0.03, 0.008), ...legs((p) => is(p.b, 'footL', 'footR') && p.y < 0.075 && Math.abs(p.z - 0.075) < 0.017, 0.011),
            ...legs((p) => is(p.b, 'footL', 'footR') && p.y < 0.06 && p.z < -0.015, 0.011)],
          band,
        };
      },
      umbra: () => {
        const n = lv === 'lo' ? 12 : 26, tS = new Skin(torso, 'y'), hS = new Skin(geo.head[lv], 'y'), band = [], band2 = [], trim = [];
        const line = (x) => 1.345 + x * 1.15; // borda da túnica: do ombro esquerdo até as costelas direitas
        const C0 = [0, -0.005], hid = (x, y) => y < line(x) - 0.008; // o que a túnica cobre não é desenhado
        // costelas e peito direito
        band.push(...tS.coil(Y.waist + 0.075, Y.chest + 0.09, 0.042, { c: C0, n: n + 10, a: 0.6, s: { skip: hid } }));
        // pescoço e máscara
        band.push(...hS.coil(Y.chest + 0.2, Y.chest + 0.285, 0.026, { n, a: 1, s: { st: 2 } }));
        const face = [0, 0.012];
        for (const [y, w, t, a] of [[1.7, 0.034, 0.1, 2.4], [1.727, 0.034, -0.14, 3.6], [1.752, 0.034, 0.08, 2.9], [1.778, 0.032, -0.1, 3.3]]) (a === 3.6 ? band2 : band).push(hS.strip((u) => { const g = a + u * 6.35; return [g, y + Math.cos(g) * -0.01 + Math.sin(g) * t * 0.07 - Math.cos(g * 2) * 0.004]; }, { w, c: face, n: n + 12, st: 5, o0: 0.0065, o1: 0.0115 }));
        for (const s of ['L', 'R']) {
          const A = new Skin(geo['arm' + s][lv], 'y'), L = new Skin(geo['leg' + s][lv], 'y'), F = new Skin(geo['leg' + s][lv], 'z', (x, v, w) => w < 0.12), top = s === 'R' ? Y.elbow + 0.13 : Y.elbow - 0.03;
          const ar = A.coil(Y.wrist - 0.1, top, 0.031, { n: Math.round(n * 0.75), a: s === 'R' ? 0 : 2, grow: 1 }); ar.forEach((g, i) => (i % 5 === 3 ? band2 : band).push(g));
          if (s === 'R') band.push(...A.coil(Y.elbow + 0.2, Y.elbow + 0.275, 0.034, { n, a: 1.5 }));
          const sh = L.coil(Y.foot + 0.0, Y.knee - 0.07, 0.037, { n: Math.round(n * 0.8), a: s === 'R' ? 1 : 3, grow: 1 }); sh.forEach((g, i) => (i % 6 === 4 ? band2 : band).push(g));
          for (const z of [0.035, 0.065, 0.095]) band.push(F.strip((u) => [u * 6.35 + z * 30, z + Math.sin(u * 6.28) * 0.006], { w: 0.036, c: [s === 'L' ? 0.1 : -0.1, 0.035], n: Math.round(n * 0.6), st: 4 }));
        }
        band2.push(...tS.coil(Y.waist - 0.03, Y.waist + 0.065, 0.044, { c: C0, n: n + 10, a: 2, s: { o0: 0.036, o1: 0.046 } })); // faixa da cintura
        // debrum da túnica
        trim.push(tS.strip((u) => { const a = u * 6.2832; let y = 1.35; for (let i = 0; i < 12; i++) { const h = tS.hit(a, Math.min(1.53, Math.max(1.1, y)), C0); y = y * 0.5 + 0.5 * line(Math.sin(a) * Math.max(0.05, h.r)); } return [a, Math.min(1.53, y) - 0.004]; }, { w: 0.021, c: C0, n: n * 2, st: 2, o0: 0.02, o1: 0.0235, skip: (x) => x > 0.125 }));
        return { robe: [shell(torso, (p) => (body(p) || is(p.b, 'armL')) && p.y < line(p.x) + 0.012, 0.0185), shell(geo.armL[lv], (p) => is(p.b, 'chest', 'armL') && p.y > Y.elbow + 0.06, (p) => 0.017 + 0.02 * clamp01((1.42 - p.y) / 0.2))],
          pants: [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.028), ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.knee - 0.14, (p) => 0.028 + 0.045 * Math.sin(Math.PI * clamp01((Y.knee + 0.3 - p.y) / 0.46))))],
          trim, band, band2 };
      },
      // camiseta branca de manga curta com gola redonda (a listra preta do peito vem em addGear, presa nos ossos),
      // calça cargo de pernas retas com barra dobrada e cinto; os bolsos laterais e o tênis também vêm em addGear
      omni: () => ({ robe: [shell(torso, (p) => body(p) || (is(p.b, 'neck') && p.y < Y.chest + 0.15), 0.014),
        ...LR.map((s) => shell(geo['arm' + s][lv], (p) => is(p.b, 'chest', 'arm' + s) && p.y > Y.elbow + 0.1, (p) => 0.016 + 0.01 * clamp01((Y.elbow + 0.2 - p.y) / 0.1)))],
        pants: [shell(torso, (p) => is(p.b, 'hips') && p.y < Y.waist + 0.01, 0.024),
          ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'hips', 'leg' + s, 'shin' + s) && p.y > Y.foot + 0.03, (p) => 0.024 + 0.012 * clamp01((Y.knee + 0.1 - p.y) / 0.3))),
          ...LR.map((s) => shell(geo['leg' + s][lv], (p) => is(p.b, 'shin' + s, 'foot' + s) && p.y > Y.foot + 0.03 && p.y < Y.foot + 0.1, 0.046))],
        trim: [belt(0.018, 0.045)] }),
    };
    return (D[style] || D.earth)();
  }
  // cabelo (o corpo novo não tem): touca + mechas presas na cabeça
  function hairOn(rig, j, kind) {
    const hm = (rig.clothMats.hair = rig.clothMats.hair || new T.MeshStandardMaterial({ color: rig.o.hair, roughness: 0.85, side: T.DoubleSide }));
    const cap = new T.Mesh(new T.SphereGeometry(0.142, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hm); cap.position.set(0, 0.11, -0.012); cap.scale.set(0.98, 1.05, 1.06); cap.castShadow = true; j.head.add(cap);
    if (kind === 'long') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 2.4, len = 0.38 + (1 - Math.abs(a) / 1.2) * 0.22;
        const g = new T.ConeGeometry(0.045, len, 5); g.translate(0, -len / 2, 0);
        const m = new T.Mesh(g, hm); m.position.set(Math.sin(a) * 0.12, 0.16, -Math.cos(a) * 0.11); m.rotation.set(-0.35 - Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.3); m.castShadow = true; j.head.add(m);
      }
      for (let i = 0; i < 4; i++) { const g = new T.ConeGeometry(0.035, 0.16, 5); const m = new T.Mesh(g, hm); m.position.set((i - 1.5) * 0.055, 0.23, 0.06); m.rotation.set(1.1, 0, (i - 1.5) * 0.25); j.head.add(m); } // franja
    } else {
      for (let i = 0; i < 5; i++) { const g = new T.ConeGeometry(0.04, 0.13, 5); const m = new T.Mesh(g, hm); m.position.set((i - 2) * 0.05, 0.22, -0.02 - Math.abs(i - 2) * 0.01); m.rotation.set(-0.5, 0, (i - 2) * 0.3); j.head.add(m); }
    }
  }
  // terra: chapéu de palha de aba larga (palha trançada em faixas) e cabelo comprido solto que balança
  function strawHatHair(rig, j) {
    const M = rig.clothMats, low = !!(G.Q && G.Q.low);
    const hm = (M.hair = M.hair || new T.MeshStandardMaterial({ color: rig.hairM ? rig.hairM.color.getHex() : 0x2a1c12, roughness: 0.8, side: T.DoubleSide }));
    const straw = (M.straw = M.straw || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: T.DoubleSide }));
    const bandM = (M.band = M.band || new T.MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.7 }));
    const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
    // touca de cabelo por baixo do chapéu e franja
    const cap = sh(new T.Mesh(new T.SphereGeometry(0.143, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hm)); cap.position.set(0, 0.11, -0.014); cap.scale.set(0.99, 1.04, 1.08); j.head.add(cap);
    for (let i = 0; i < 7; i++) {
      const g = new T.ConeGeometry(0.03, 0.075, 6); g.translate(0, -0.037, 0);
      const m = sh(new T.Mesh(g, hm)); m.position.set((i - 3) * 0.034, 0.22, 0.09 - Math.abs(i - 3) * 0.012); m.rotation.set(-0.7, 0, (i - 3) * 0.12); j.head.add(m);
    }
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) { // mechas nas laterais do rosto
      const len = 0.24 + i * 0.05, g = new T.ConeGeometry(0.032, len, 6); g.translate(0, -len / 2, 0);
      const m = sh(new T.Mesh(g, hm)); m.position.set(0.118 * s, 0.17, 0.03 - i * 0.045); m.rotation.set(0.12, 0, 0.1 * s); j.head.add(m);
    }
    // chapéu: copa e aba por torno, com anéis claros/escuros da palha trançada
    const lathe = (pts, seg) => {
      const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg);
      const P = g.attributes.position, C = new Float32Array(P.count * 3), c = new T.Color();
      for (let i = 0; i < P.count; i++) {
        const r = Math.hypot(P.getX(i), P.getZ(i)), a = Math.atan2(P.getZ(i), P.getX(i));
        const ring = 0.5 + 0.5 * Math.sin(r * 140 + P.getY(i) * 160), weave = 0.5 + 0.5 * Math.sin(a * 24 + r * 60);
        c.setRGB(0.8, 0.6, 0.28).multiplyScalar(0.78 + ring * 0.16 + weave * 0.1);
        C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
    };
    const seg = low ? 20 : 40;
    const hat = new T.Group(); hat.position.set(0, 0.165, -0.01); hat.rotation.x = -0.12; hat.scale.setScalar(0.95); j.head.add(hat);
    const crown = sh(new T.Mesh(lathe([[0.001, 0.125], [0.07, 0.122], [0.12, 0.108], [0.142, 0.08], [0.152, 0.03], [0.156, -0.005]], seg), straw)); hat.add(crown);
    const brim = sh(new T.Mesh(lathe([[0.15, 0.0], [0.19, -0.004], [0.23, -0.013], [0.265, -0.027], [0.29, -0.045], [0.296, -0.053]], seg), straw)); hat.add(brim);
    const band = sh(new T.Mesh(new T.CylinderGeometry(0.153, 0.157, 0.032, seg, 1, true), bandM)); band.position.y = 0.012; hat.add(band);
    const knot = sh(new T.Mesh(new T.SphereGeometry(0.022, 10, 8), bandM)); knot.position.set(-0.15, 0.012, 0.03); knot.scale.set(0.6, 1, 1.3); hat.add(knot);
    for (const s of [-1, 1]) { const tl = sh(new T.Mesh(new T.BoxGeometry(0.012, 0.09, 0.026), bandM)); tl.position.set(-0.158, -0.035, 0.03 + s * 0.018); tl.rotation.z = 0.15; tl.rotation.x = s * 0.2; hat.add(tl); }
    rig.strawHat = hat;
    // cabelo comprido: mechas com física, presas na nuca, que não atravessam as costas
    const nL = low ? 3 : 6;
    rig.longHair = [];
    for (let i = 0; i < nL; i++) {
      const u = nL === 1 ? 0 : i / (nL - 1) - 0.5;
      const an = new T.Object3D(); an.position.set(u * 0.2, 0.1 - Math.abs(u) * 0.05, -0.118 + Math.abs(u) * 0.04); j.head.add(an);
      const ch = new G.Chain(low ? 7 : 10, 0.07, 0.085, 0.03, hm);
      ch.col = (p) => rig._hairCol(p);
      rig.fxGroup.add(ch.group);
      rig.longHair.push({ an, ch });
    }
    rig._hc = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    rig._hairCol = (p) => { // mantém as mechas fora das costas: cápsula da coluna até o pescoço, empurra só para os lados/trás
      const A = rig._hc[1], B = rig._hc[2];
      if (p.y > B.y) return;
      const abx = B.x - A.x, aby = B.y - A.y, abz = B.z - A.z, L2 = abx * abx + aby * aby + abz * abz || 1;
      const u = Math.max(0, Math.min(1, ((p.x - A.x) * abx + (p.y - A.y) * aby + (p.z - A.z) * abz) / L2));
      const cx = A.x + abx * u, cz = A.z + abz * u, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), R = 0.17;
      if (d < R && d > 1e-5) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; }
    };
  }
  // água: parka acolchoado de tribo polar — gola, punhos e barra de pelo, faixa escura com detalhe claro,
  // manoplas, botas de pele de cano peludo e rabinho de cabelo. Tudo preso aos ossos que já animam.
  function waterParka(rig, j, Y, apron, sh) {
    const M = rig.clothMats, o = rig.o, low = !!(G.Q && G.Q.low);
    const GC = G.BODY._wgeo || (G.BODY._wgeo = {});
    // anel de pelo: toro de poucos lados com ruído de vértice (hash da posição -> sem rachar na emenda)
    const fur = (R, r) => {
      const k = R + '_' + r + (low ? 'l' : 'h');
      if (GC[k]) return GC[k];
      const g = new T.TorusGeometry(R, r, low ? 5 : 6, low ? 10 : 12), P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const h = Math.sin(Math.round(x * 1e3) * 12.9898 + Math.round(y * 1e3) * 78.233 + Math.round(z * 1e3) * 37.719) * 43758.5453;
        const n = (h - Math.floor(h)) * r * 0.45;
        P.setXYZ(i, x + N.getX(i) * n, y + N.getY(i) * n, z + N.getZ(i) * n);
      }
      g.computeVertexNormals(); return (GC[k] = g);
    };
    const furM = (M.fur = M.fur || new T.MeshStandardMaterial({ color: o.fur || 0xf1e8d4, roughness: 1, flatShading: true }));
    const gloveM = (M.glove = M.glove || new T.MeshStandardMaterial({ color: new T.Color(o.robe).multiplyScalar(0.78), roughness: 0.85 }));
    const bootM = (M.boot = M.boot || new T.MeshStandardMaterial({ color: o.boot || 0x6b4e36, roughness: 0.95 }));
    const ring = (parent, R, r, y, sx, sz, z) => { const m = sh(new T.Mesh(fur(R, r), furM)); m.rotation.x = Math.PI / 2; m.position.set(0, y, z || 0); m.scale.set(sx || 1, sz || 1, 1); parent.add(m); return m; };
    // gola de pelo grossa apoiada nos ombros (no peito, não segue a cabeça)
    ring(j.chest, 0.1, 0.038, 0.29, 1.3, 1.05, -0.005);
    // abas do parka na frente/atrás (balançam com as pernas) com barra de pelo
    for (const f of [true, false]) { const piv = apron(f, 0.4, M.robe); const b = sh(new T.Mesh(new T.BoxGeometry(0.22, 0.04, 0.04), furM)); b.position.set(0, -0.4, f ? 0.014 : -0.014); piv.add(b); }
    for (const s of ['L', 'R']) {
      // barra de pelo do casaco nas coxas (meio da coxa)
      ring(j['leg' + s], 0.105, 0.022, Y.knee + 0.07 - (Y.knee + 0.45), 1, 1.05);
      // punho de pelo no fim da manga + manopla curta
      ring(j['fore' + s], 0.056, 0.019, -0.225);
      const mit = sh(new T.Mesh(GC.mit || (GC.mit = new T.SphereGeometry(1, 8, 6)), gloveM)); mit.position.set(0, -0.055, 0.004); mit.scale.set(0.036, 0.068, 0.05); j['hand' + s].add(mit);
      const cuff = sh(new T.Mesh(GC.gcuff || (GC.gcuff = new T.CylinderGeometry(0.04, 0.036, 0.05, 10, 1, true)), gloveM)); cuff.position.y = -0.255; j['fore' + s].add(cuff);
      // bota de pele: cano grosso na canela, pé arredondado, borda de pelo em cima
      const shaft = sh(new T.Mesh(GC.boot || (GC.boot = new T.CylinderGeometry(0.088, 0.066, 0.21, 10)), bootM)); shaft.position.set(0, -0.325, -0.004); shaft.scale.z = 1.08; j['shin' + s].add(shaft);
      ring(j['shin' + s], 0.088, 0.026, -0.22, 1, 1.08, -0.004);
      const toe = sh(new T.Mesh(GC.toe || (GC.toe = new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), bootM)); toe.position.set(0, -0.08, 0.045); toe.scale.set(0.066, 0.09, 0.135); j['foot' + s].add(toe);
    }
    // faixa da cintura: nó claro na frente
    const knot = sh(new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.02), M.trim)); knot.position.set(0.05, Y.waist - 1.0, Y.frontZ + 0.012); knot.rotation.z = 0.785; j.hips.add(knot);
    // cabelo: touca curta + "rabo de lobo" pequeno atrás + duas trancinhas na frente das orelhas
    hairOn(rig, j, 'short');
    const hm = M.hair;
    const tie = sh(new T.Mesh(new T.CylinderGeometry(0.022, 0.026, 0.03, 8), furM)); tie.position.set(0, 0.2, -0.12); tie.rotation.x = -0.9; j.head.add(tie);
    const tail = new T.ConeGeometry(0.036, 0.13, 6); tail.translate(0, 0.065, 0);
    const tm = sh(new T.Mesh(tail, hm)); tm.position.set(0, 0.21, -0.13); tm.rotation.x = -1.9; j.head.add(tm);
    for (const s of [1, -1]) {
      const br = sh(new T.Mesh(new T.CylinderGeometry(0.012, 0.01, 0.15, 6), hm)); br.position.set(0.122 * s, 0.07, 0.045); br.rotation.z = 0.06 * s; j.head.add(br);
      const bead = sh(new T.Mesh(new T.SphereGeometry(0.016, 6, 4), M.trim)); bead.position.set(0.126 * s, -0.01, 0.045); j.head.add(bead);
    }
  }
  // ---------- sombras: cabelo preto comprido (mechas com física numa malha só), chifres e abas rasgadas ----------
  // tubo achatado e afinado por pontos: w(u) largura, t(u) espessura, side direção da largura
  function curl(pts, w, t, o = {}) {
    const n = o.n || 8, m = o.m || 6, cv = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, 'centripetal'), pos = [], col = [], idx = [], p = new T.Vector3(), tg = new T.Vector3(), S = new T.Vector3(...(o.side || [1, 0, 0])), N = new T.Vector3(), B = new T.Vector3(), c = new T.Color();
    for (let i = 0; i <= n; i++) {
      const u = i / n; cv.getPoint(u, p); cv.getTangent(u, tg); B.copy(S).addScaledVector(tg, -S.dot(tg)).normalize(); N.crossVectors(tg, B);
      for (let j = 0; j < m; j++) { const a = (j / m) * 6.2832, x = Math.cos(a) * w(u), y = Math.sin(a) * t(u); pos.push(p.x + B.x * x + N.x * y, p.y + B.y * x + N.y * y, p.z + B.z * x + N.z * y); if (o.col) { o.col(u, c); col.push(c.r, c.g, c.b); } if (i < n) { const q = i * m + j, r = i * m + ((j + 1) % m); idx.push(q, r, q + m, r, r + m, q + m); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (o.col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function fuse(list) { // junta geometrias com os mesmos atributos
    const out = new T.BufferGeometry(), idx = []; let off = 0;
    for (const k in list[0].attributes) { const a = []; for (const g of list) for (const v of g.attributes[k].array) a.push(v); out.setAttribute(k, new T.Float32BufferAttribute(a, list[0].attributes[k].itemSize)); }
    for (const g of list) { for (const i of g.index.array) idx.push(i + off); off += g.attributes.position.count; }
    out.setIndex(idx); return out;
  }
  const HM = 6; // lados de cada mecha
  class Lock extends G.Chain { // corrente verlet desenhada como uma mecha lisa e afinada dentro da malha do cabelo
    constructor(n, seg, w, th, mesh, at, ctr) { super(n, seg, 0.001, 0.001, mesh.material); this.inst.geometry.dispose(); this.mesh = mesh; this.at = at; this.ctr = ctr; this.w = w; this.th = th; }
    draw() {
      const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal, pa = P.array, na = N.array, n = this.n; let k = this.at * 3;
      for (let i = 0; i < n; i++) {
        const p = this.p[i], a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(n - 1, i + 1)], u = i / (n - 1);
        let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z, l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        let ox = p.x - this.ctr.x, oz = p.z - this.ctr.z; const d = ox * tx + oz * tz; ox -= d * tx; const oy = -d * ty; oz -= d * tz; l = Math.hypot(ox, oy, oz) || 1; const nx = ox / l, ny = oy / l, nz = oz / l;
        const sx = ty * nz - tz * ny, sy = tz * nx - tx * nz, sz = tx * ny - ty * nx, r = i === n - 1 ? 0.03 : Math.sqrt(1 - u * u * 0.9) * Math.min(1, 0.3 + u * 5), w = this.w * r * (1 + 0.18 * Math.sin(u * 5 + this.at)), h = this.th * r;
        for (let j = 0; j < HM; j++) { const c = Lock.C[j], s = Lock.S[j]; pa[k] = p.x + sx * c * w + nx * s * h; pa[k + 1] = p.y + sy * c * w + ny * s * h; pa[k + 2] = p.z + sz * c * w + nz * s * h; const ax = sx * c * 0.45 + nx * s, ay = sy * c * 0.45 + ny * s, az = sz * c * 0.45 + nz * s, q = Math.hypot(ax, ay, az) || 1; na[k] = ax / q; na[k + 1] = ay / q; na[k + 2] = az / q; k += 3; }
      }
      P.needsUpdate = true; N.needsUpdate = true;
    }
  }
  Lock.C = []; Lock.S = []; for (let j = 0; j < HM; j++) { Lock.C.push(Math.cos((j / HM) * 6.2832)); Lock.S.push(Math.sin((j / HM) * 6.2832)); }
  // brilho violeta nas bordas (cabelo) e manchas no pano (bandagem)
  const sheen = (m, hex, k) => { const c = { value: new T.Color(hex) }; m.onBeforeCompile = (sh) => { sh.uniforms.uSh = c; sh.fragmentShader = 'uniform vec3 uSh;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float f = 1. - clamp(dot(normal, v), 0., 1.); outgoingLight += uSh * (pow(f, 4.) * .16 + pow(clamp(1. - abs(dot(normal, normalize(v + vec3(0., .8, 0.))) - .86) * 9., 0., 1.), 2.) * .035); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'sombra-cabelo'; return m; };
  const stain = (m, hex) => { const c = { value: new T.Color(hex) }; m.onBeforeCompile = (sh) => { sh.uniforms.uSt = c; sh.vertexShader = 'varying vec3 vBp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBp = position;');
    sh.fragmentShader = `varying vec3 vBp; uniform vec3 uSt; float hB(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float nB(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hB(i),hB(i+vec3(1,0,0)),f.x),mix(hB(i+vec3(0,1,0)),hB(i+vec3(1,1,0)),f.x),f.y),mix(mix(hB(i+vec3(0,0,1)),hB(i+vec3(1,0,1)),f.x),mix(hB(i+vec3(0,1,1)),hB(i+vec3(1,1,1)),f.x),f.y),f.z); }\n` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float a = nB(vBp * vec3(22., 60., 22.)), b = nB(vBp * 11. + 5.); diffuseColor.rgb *= .70 + .42 * a; diffuseColor.rgb = mix(diffuseColor.rgb, uSt, smoothstep(.64, .73, b) * .7); }'); }; m.customProgramCacheKey = () => 'sombra-faixa'; return m; };
  function umbraGear(rig, j, Y, sh) {
    const M = rig.clothMats, o = rig.o, lo = !!(G.Q && G.Q.low), GC = G.BODY._umg || (G.BODY._umg = {}), geo = (k, fn) => { if (!GC[k]) { GC[k] = fn(); GC[k].userData.keep = true; } return GC[k]; };
    M.band = stain(new T.MeshStandardMaterial({ color: o.band || 0xcbbfb0, roughness: 0.95, side: T.DoubleSide }), o.stain || 0x4a2a78);
    M.band2 = stain(new T.MeshStandardMaterial({ color: o.band2 || 0x5c3f8c, roughness: 0.9, side: T.DoubleSide }), 0x140a22);
    const hm = (M.hair = sheen(new T.MeshStandardMaterial({ color: o.hair, roughness: 0.5, side: T.DoubleSide }), o.trim));
    // chifres: saem da testa, abrem para os lados e viram para cima; anéis na base e ponta violeta
    const hornM = (M.horn = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38 })), tip = new T.Color(o.trim), dk = new T.Color(0x0d0912);
    const hg = geo('horn' + o.trim, () => curl([[0.058, 0.185, 0.085], [0.098, 0.235, 0.112], [0.15, 0.29, 0.085], [0.165, 0.37, 0.02], [0.13, 0.44, -0.03]], (u) => 0.0275 * Math.pow(1 - u, 0.62) * (1 + 0.11 * Math.abs(Math.sin(u * 30)) * (1 - u)) + 0.0008, (u) => 0.0275 * Math.pow(1 - u, 0.62) * (1 + 0.11 * Math.abs(Math.sin(u * 30)) * (1 - u)) + 0.0008, { n: 26, m: 9, col: (u, c) => c.copy(dk).lerp(tip, Math.pow(clamp01((u - 0.28) / 0.72), 1.4) * 0.9).multiplyScalar(0.75 + 0.5 * Math.abs(Math.sin(u * 30))) }));
    for (const s of [1, -1]) { const h = sh(new T.Mesh(hg, hornM)); h.scale.set(0.9 * s, 0.86, 0.9); h.position.set(0, 0.026, 0.008); j.head.add(h); }
    // touca, franja e mechas do rosto (uma malha só, presa na cabeça)
    j.head.add(sh(new T.Mesh(geo('cap', () => {
      const L = [], cap = new T.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), P = cap.attributes.position; cap.deleteAttribute('uv');
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), fr = clamp01((z - 0.25) / 0.5) * clamp01((0.75 - y) / 0.5); P.setXYZ(i, x * 0.123 * (1 + 0.02 * Math.sin(Math.atan2(x, z) * 14)), 0.115 + y * 0.146, -0.012 + z * 0.141 - fr * 0.05); }
      cap.computeVertexNormals(); L.push(cap);
      const W = (w) => (u) => w * Math.pow(Math.sin(Math.PI * (0.22 + 0.78 * u)), 0.8) + 0.0006, lk = (a, b, c, e, w, sd) => L.push(curl([a, b, c, e], W(w), W(w * 0.36), { n: 8, m: 6, side: sd || [1, 0, 0] }));
      for (const [x, e, l, w] of [[-0.092, -0.118, 0.115, 0.026], [-0.066, -0.09, 0.142, 0.025], [-0.036, -0.058, 0.15, 0.024], [-0.008, -0.012, 0.108, 0.021], [0.016, 0.035, 0.148, 0.023], [0.046, 0.073, 0.146, 0.025], [0.076, 0.103, 0.13, 0.026]]) lk([x * 0.5, 0.262, 0.03], [x * 0.95, 0.232, 0.105], [(x + e) / 2, (0.23 + l) / 2 - 0.005, 0.14 - Math.abs(x) * 0.42], [e, l, 0.133 - Math.abs(e) * 0.42], w);
      for (const s of [1, -1]) { lk([0.085 * s, 0.225, 0.05], [0.126 * s, 0.17, 0.055], [0.138 * s, 0.06, 0.06], [0.118 * s, -0.07, 0.09], 0.026, [0.2 * s, 0, 1]); lk([0.09 * s, 0.22, 0.015], [0.135 * s, 0.15, 0.015], [0.142 * s, 0.03, 0.02], [0.135 * s, -0.12, 0.05], 0.03, [0.1 * s, 0, 1]); lk([0.09 * s, 0.22, -0.02], [0.136 * s, 0.14, -0.03], [0.14 * s, 0.02, -0.03], [0.14 * s, -0.09, -0.02], 0.034, [0, 0, 1]); }
      return fuse(L.map((g) => { for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }));
    }), hm)));
    // mechas compridas com física
    const nL = lo ? 6 : 11, nP = lo ? 7 : 10, pos = new Float32Array(nL * nP * HM * 3), idx = [], hg2 = new T.BufferGeometry();
    for (let l = 0; l < nL; l++) for (let i = 0; i < nP - 1; i++) for (let k = 0; k < HM; k++) { const a = (l * nP + i) * HM + k, b = (l * nP + i) * HM + ((k + 1) % HM); idx.push(a, a + HM, b, b, a + HM, b + HM); }
    hg2.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); hg2.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.length), 3).setUsage(T.DynamicDrawUsage)); hg2.setIndex(idx); hg2.userData.keep = true;
    const hmesh = sh(new T.Mesh(hg2, hm)); hmesh.frustumCulled = false; rig.fxGroup.add(hmesh);
    rig._hc = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; rig.longHair = [];
    const hd = new T.Object3D(); hd.position.set(0, 0.1, -0.01); j.head.add(hd); const hc = new T.Vector3();
    rig._hairCol = (p) => { // fora da cabeça e das costas
      let dx = p.x - hc.x, dy = p.y - hc.y, dz = p.z - hc.z, d = Math.hypot(dx, dy, dz); if (d < 0.145 && d > 1e-5) { d = 0.145 / d; p.x = hc.x + dx * d; p.y = hc.y + dy * d; p.z = hc.z + dz * d; }
      const A = rig._hc[1], B = rig._hc[2]; if (p.y > B.y) return;
      const ax = B.x - A.x, ay = B.y - A.y, az = B.z - A.z, u = clamp01(((p.x - A.x) * ax + (p.y - A.y) * ay + (p.z - A.z) * az) / (ax * ax + ay * ay + az * az || 1)), cx = A.x + ax * u, cz = A.z + az * u, R = 0.165; dx = p.x - cx; dz = p.z - cz; d = Math.hypot(dx, dz); if (d < R && d > 1e-5) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; }
    };
    for (let l = 0; l < nL; l++) {
      const up = l % 2, u = nL === 1 ? 0 : l / (nL - 1) - 0.5, a = u * 3.5, an = new T.Object3D(); an.position.set(Math.sin(a) * 0.118, up ? 0.205 : 0.13, -0.012 - Math.cos(a) * (up ? 0.105 : 0.128)); j.head.add(an);
      const ch = new Lock(nP, ((up ? 0.6 : 0.68) - Math.abs(u) * 0.2) / (nP - 1), lo ? 0.056 : 0.044, 0.017, hmesh, l * nP * HM, hc); ch.col = rig._hairCol; rig.longHair.push({ an, ch });
      if (!l) { const up0 = ch.update.bind(ch); ch.update = (p, dt, w) => { hd.getWorldPosition(hc); up0(p, dt, w); }; }
    }
    // pontas soltas de bandagem: pulsos e nuca (a faixa da cintura usa as duas correntes que o boneco já tem)
    rig.sash1.inst.material = M.trimE = new T.MeshStandardMaterial({ color: o.band2 || 0x5c3f8c, roughness: 0.9 }); rig.sash2.inst.material = M.bandE = new T.MeshStandardMaterial({ color: o.band || 0xcbbfb0, roughness: 0.95 });
    const ends = [['foreL', 0.012, -0.21, -0.024, 5], ['foreR', -0.012, -0.22, -0.024, 6], ['neck', 0.045, 0.03, -0.075, 6], ['armR', -0.03, -0.19, -0.035, 4]].slice(0, lo ? 2 : 4);
    for (const [b, x, y, z, n] of ends) { const an = new T.Object3D(); an.position.set(x, y, z); j[b].add(an); const ch = new G.Chain(n, 0.055, 0.026, 0.005, M.bandE); rig.fxGroup.add(ch.group); rig.longHair.push({ an, ch }); }
    // ombreira de pano rasgado no ombro esquerdo, amarrada com bandagem
    const om = sh(new T.Mesh(geo('omb', () => { const g = new T.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), P = g.attributes.position; g.deleteAttribute('uv'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), lo2 = clamp01((0.45 - y) / 0.6); const r = 1 + 0.05 * Math.sin(a * 6) * (1 - y) + lo2 * 0.1; P.setXYZ(i, x * 0.094 * r, y * 0.085 - lo2 * (0.028 + 0.034 * Math.abs(Math.sin(a * 3.5 + 1))), z * 0.1 * r); } g.computeVertexNormals(); return g; }), M.robe)); om.position.set(0.004, 0.032, 0); om.rotation.z = -0.22; j.armL.add(om);
    // abas rasgadas da túnica: atrás comprida em três pontas, na frente uma só de lado
    const rag = (key, w, len, pts, side) => geo(key, () => { const g = new T.PlaneGeometry(1, 1, 8, 8), P = g.attributes.position; g.deleteAttribute('uv'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), u = 0.5 - P.getY(i), L = len * (1 - 0.3 * Math.abs(Math.sin((x + 0.5) * Math.PI * pts)) * 1 - (x + 0.5) * 0.12); P.setXYZ(i, (x * (w + u * 0.1)), -u * L, side * (0.012 + 0.03 * u + Math.sin(x * 14) * 0.008 * u)  - side * x * x * 0.2); } g.computeVertexNormals(); return g; });
    const bk = new T.Object3D(); bk.position.set(0, Y.waist - 1.0 - 0.02, -Y.frontZ + 0.02); j.hips.add(bk); bk.add(sh(new T.Mesh(rag('rb', 0.3, 0.66, 3, -1), M.robe))); rig.apronB = bk;
    const ft = new T.Object3D(); ft.position.set(0.055, Y.waist - 1.0 - 0.02, Y.frontZ - 0.012); j.hips.add(ft); ft.add(sh(new T.Mesh(rag('rf', 0.17, 0.42, 2, 1), M.robe))); rig.apronF = ft;
  }
  // ---------- teia: traje de malha com linhas de teia em relevo ----------
  // O desenho do traje (painéis, botas, contornos e a teia) é pintado num shader a partir da posição de montagem do corpo,
  // então as bordas ficam lisas e acompanham o corpo. A teia vem de uma célula desenhada em canvas (fio radial + arco caído),
  // repetida em coordenadas polares (cabeça e peito) ou cilíndricas (braços e pernas), e vira relevo pela derivada da altura.
  const WEBC = () => G.BODY._web || (G.BODY._web = {});
  function webTile() {
    const C = WEBC(); if (C.tile) return C.tile;
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
    // relevo arredondado: traços largos e fracos por baixo de traços finos e fortes
    const ridge = (draw, ch) => { for (const [w, a] of [[22, 0.18], [14, 0.4], [8, 0.75], [4, 1]]) { x.strokeStyle = ch === 'r' ? `rgba(255,0,0,${a})` : `rgba(0,255,0,${a})`; x.lineWidth = w; draw(); } };
    x.globalCompositeOperation = 'lighter';
    ridge(() => { for (const ox of [0, N]) { x.beginPath(); x.moveTo(ox, -10); x.lineTo(ox, N + 10); x.stroke(); } }, 'r'); // fio radial
    ridge(() => { for (const oy of [0, N]) { x.beginPath(); x.moveTo(-4, oy); x.quadraticCurveTo(N / 2, oy + N * 0.62, N + 4, oy); x.stroke(); } }, 'g'); // arco caído
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.colorSpace = T.NoColorSpace;
    return (C.tile = t);
  }
  function webSuit(m, rig) {
    const o = rig.o, red = rig.mats.skin.color, blue = rig.clothMats.trim.color, leg = rig.mats.shorts.color;
    const lineC = new T.Color(o.line != null ? o.line : new T.Color(o.skin).getHSL({}).l < 0.15 ? 0x5c5c6a : new T.Color(o.skin).multiplyScalar(0.16).getHex());
    m.roughness = 0.62;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uWeb: { value: webTile() }, uRed: { value: red }, uBlue: { value: blue }, uLeg: { value: leg }, uLine: { value: lineC } });
      sh.vertexShader = 'varying vec3 vBp; varying vec4 vRw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vBp = position;
        #ifdef USE_SKINNING
          vRw = vec4(0.);
          for (int k = 0; k < 4; k++) { float b = skinIndex[k], w = skinWeight[k];
            if (b > 2.5 && b < 4.5) vRw.x += w; else if (b < 2.5) vRw.y += w; else if (b < 10.5) vRw.z += w; else vRw.w += w; }
        #else
          vRw = vec4(0., 1., 0., 0.);
        #endif`);
      sh.fragmentShader = `varying vec3 vBp; varying vec4 vRw; uniform sampler2D uWeb; uniform vec3 uRed, uBlue, uLeg, uLine; float wH = 0.;
        vec2 webS(float a, float r, float N, float S) { // célula da teia: a ângulo, r distância ao centro
          vec2 uv = vec2(a * N / 6.28318, r / S), uv2 = vec2(fract(a / 6.28318 + .5) * N, uv.y);
          vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
          if (abs(dx2.x) < abs(dx.x)) dx.x = dx2.x; if (abs(dy2.x) < abs(dy.x)) dy.x = dy2.x;
          return textureGrad(uWeb, uv, dx, dy).rg; }
        float pipe(float f) { return 1. - smoothstep(.0022, .0022 + fwidth(f) * 1.2, abs(f)); }
        ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = vBp; float rk = 1., pp = 0.; vec2 w = vec2(0.); vec3 base = uRed;
          float mr = max(max(vRw.x, vRw.y), max(vRw.z, vRw.w));
          if (vRw.x >= mr) { // cabeça: teia saindo do meio do rosto
            vec3 d = p - vec3(0., 1.8, -.02), n = normalize(d); float ph = acos(clamp(n.z, -1., 1.));
            w = webS(atan(d.y, d.x), ph + .06, 16., .2); w.r *= smoothstep(.1, .32, ph);
          } else if (vRw.y >= mr) { // tronco: teia do peito e das costas, painéis laterais e calção
            float s = p.z < 0. ? -1. : 1.; vec3 d = p - vec3(0., 1.36, 0.), n = normalize(d); float ph = acos(clamp(abs(n.z), -1., 1.));
            w = webS(atan(d.y, d.x * s), ph + .05, 20., .17); w.r *= smoothstep(.1, .3, ph);
            float th = atan(abs(p.x), p.z), hw = mix(.78, .26, smoothstep(1.1, 1.42, p.y)) - .6 * smoothstep(1.42, 1.5, p.y);
            float fp = (hw - abs(th - 1.62)) * .13; // > 0 dentro do painel
            float yb = 1.035 - .055 * (1. - smoothstep(0., .9, th)) - .02 * smoothstep(2.2, 3.1, th), fb = (yb - p.y);
            float fl = max(fp, fb);
            rk = 1. - smoothstep(-fwidth(fl), fwidth(fl), fl); pp = max(pipe(fp) * step(fb, 0.), pipe(fb));
            base = fb > 0. ? uLeg : uBlue;
          } else if (vRw.z >= mr) { // braços: fios ao longo do braço, faixa interna e contorno da luva
            float sd = p.x < 0. ? -1. : 1., a = atan(p.z, (p.x - .24 * sd) * sd);
            w = webS(a, 1.62 - p.y, 10., .075);
            float hw = .95 * smoothstep(1.16, 1.36, p.y) * (1. - smoothstep(1.5, 1.58, p.y)), fp = (hw - (3.14159 - abs(a))) * .028;
            rk = 1. - smoothstep(-fwidth(fp), fwidth(fp), fp); pp = pipe(fp) * step(.01, hw);
            float yg = .985 + .03 * (1. - smoothstep(0., 1.4, abs(a))); pp = max(pp, pipe(p.y - yg)); base = uBlue;
          } else { // pernas: calça e bota com bico na canela
            float sd = p.x < 0. ? -1. : 1., a = atan(p.z, (p.x - .1 * sd) * sd);
            w = webS(a, 1. - p.y, 10., .07);
            float yk = .4 + .09 * (1. - smoothstep(0., 1.2, abs(a - 1.5708))), fk = p.y - yk;
            rk = 1. - smoothstep(-fwidth(fk), fwidth(fk), fk); pp = pipe(fk); base = uLeg;
          }
          vec3 col = mix(base, uRed, rk);
          float h = max(w.r, w.g) * rk;
          col = mix(col, uLine, smoothstep(.25, .85, h));
          col = mix(col, vec3(.015), pp);
          diffuseColor.rgb = col; wH = max(h * .7, pp * .9);
        }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .38, clamp(wH * 1.3, 0., 1.));')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(wH), hy = dFdy(wH);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .0045); }`);
    };
    m.customProgramCacheKey = () => 'teia-traje';
    return m;
  }
  // máscara: a cabeça alisada (Taubin) e empurrada para fora, cobrindo nariz e boca como o tecido cobriria
  function webMask(src) {
    const C = WEBC(), ck = 'mask' + src.uuid; if (C[ck]) return C[ck];
    const P = src.attributes.position, N = src.attributes.normal, n = P.count, I = src.index.array, rep = new Int32Array(n), seen = new Map();
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k); }
    const nb = new Map(); const link = (a, b) => { a = rep[a]; b = rep[b]; if (a === b) return; if (!nb.has(a)) nb.set(a, new Set()); nb.get(a).add(b); };
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { link(I[t + e], I[t + (e + 1) % 3]); link(I[t + (e + 1) % 3], I[t + e]); }
    let X = Float32Array.from(P.array);
    for (let it = 0; it < 14; it++) {
      const k = it % 2 ? -0.53 : 0.5, Y2 = Float32Array.from(X);
      for (const [a, s] of nb) { let sx = 0, sy = 0, sz = 0; for (const b of s) { sx += X[b * 3]; sy += X[b * 3 + 1]; sz += X[b * 3 + 2]; } const c = s.size; Y2[a * 3] += k * (sx / c - X[a * 3]); Y2[a * 3 + 1] += k * (sy / c - X[a * 3 + 1]); Y2[a * 3 + 2] += k * (sz / c - X[a * 3 + 2]); }
      X = Y2;
    }
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = rep[i], nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const d = (P.getX(i) - X[r * 3]) * nx + (P.getY(i) - X[r * 3 + 1]) * ny + (P.getZ(i) - X[r * 3 + 2]) * nz, o = Math.max(0, d) + 0.0032;
      pos[i * 3] = X[r * 3] + nx * o; pos[i * 3 + 1] = X[r * 3 + 1] + ny * o; pos[i * 3 + 2] = X[r * 3 + 2] + nz * o;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('skinIndex', src.attributes.skinIndex); g.setAttribute('skinWeight', src.attributes.skinWeight); g.setIndex(Array.from(I));
    g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.keep = true;
    return (C[ck] = g);
  }
  // relevo colado no corpo: forma 2D extrudada e projetada na superfície (raio na direção z)
  function webStick(shapes, surf, box, dir, depth, bevel, ml = 0.005) {
    // mapa de altura da superfície (rasteriza os triângulos numa grade de 1,5 mm, fica o mais saliente)
    const P = surf.attributes.position, I = surf.index.array, cs = 0.0015, nx = Math.ceil((box[1] - box[0]) / cs) + 1, ny = Math.ceil((box[3] - box[2]) / cs) + 1, H = new Float32Array(nx * ny).fill(-9);
    for (let t = 0; t < I.length; t += 3) {
      const ax = P.getX(I[t]) * dir, ay = P.getY(I[t]), az = P.getZ(I[t]) * dir, bx = P.getX(I[t + 1]) * dir, by = P.getY(I[t + 1]), bz = P.getZ(I[t + 1]) * dir, cx = P.getX(I[t + 2]) * dir, cy = P.getY(I[t + 2]), cz = P.getZ(I[t + 2]) * dir;
      if (az + bz + cz < 0) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - box[0]) / cs)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - box[0]) / cs)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - box[2]) / cs)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - box[2]) / cs));
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = box[0] + i * cs, y = box[2] + j * cs, u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, w = 1 - u - v;
        if (u < -0.02 || v < -0.02 || w < -0.02) continue;
        const z = u * az + v * bz + w * cz, k = j * nx + i; if (z > H[k]) H[k] = z;
      }
    }
    for (let it = 0; it < 6; it++) for (let k = 0; k < H.length; k++) if (H[k] < -8) { const i = k % nx, j = (k / nx) | 0; let m = -9; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < ny) m = Math.max(m, H[jj * nx + ii]); } H[k] = m; }
    const hAt = (x, y) => { const fx = Math.min(nx - 1.001, Math.max(0, (x - box[0]) / cs)), fy = Math.min(ny - 1.001, Math.max(0, (y - box[2]) / cs)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, h = (a, b) => Math.max(H[b * nx + a], 0); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const g0 = new T.ExtrudeGeometry(shapes, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 10 });
    // tampa dividida em triângulos pequenos para dobrar junto com a superfície
    const A = g0.attributes.position.array, out = [];
    const tri = (a, b, c, d) => {
      const l = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
      if (l < ml || d > 5) { out.push(...a, ...b, ...c); return; }
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      tri(a, ab, ca, d + 1); tri(ab, b, bc, d + 1); tri(ca, bc, c, d + 1); tri(ab, bc, ca, d + 1);
    };
    for (let i = 0; i < A.length; i += 9) tri([A[i], A[i + 1], A[i + 2]], [A[i + 3], A[i + 4], A[i + 5]], [A[i + 6], A[i + 7], A[i + 8]], 0);
    g0.dispose();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    const Q = g.attributes.position;
    for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i); Q.setXYZ(i, x * dir, y, dir * (hAt(x, y) + Q.getZ(i) - 0.0015)); }
    // solda os vértices iguais (normais suaves)
    const V = Q.array, km = new Map(), pos = [], idx = [];
    for (let i = 0; i < Q.count; i++) { const k = Math.round(V[i * 3] * 1e5) + ',' + Math.round(V[i * 3 + 1] * 1e5) + ',' + Math.round(V[i * 3 + 2] * 1e5); let v = km.get(k); if (v === undefined) { v = pos.length / 3; km.set(k, v); pos.push(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); } idx.push(v); }
    const gi = new T.BufferGeometry(); gi.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gi.setIndex(idx);
    gi.computeVertexNormals(); g.dispose(); gi.userData.keep = true;
    return gi;
  }
  // contorno 2D a partir de uma lista de pontos (fecha sozinho) e o mesmo contorno afastado para fora
  const poly = (pts) => new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1])));
  function grow(pts, d) {
    const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
    const sg = A > 0 ? 1 : -1;
    return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; return [p[0] + (nx / l) * d * sg, p[1] + (ny / l) * d * sg]; });
  }
  // traço grosso (perna do emblema) virado polígono, com ponta fina
  function stroke(pts, w) {
    const L = [], R = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1, ww = w * (1 - 0.55 * (i / (pts.length - 1))); L.push([p[0] + (nx / l) * ww, p[1] + (ny / l) * ww]); R.push([p[0] - (nx / l) * ww, p[1] - (ny / l) * ww]); });
    const e = pts[pts.length - 1], f = pts[pts.length - 2], dx = e[0] - f[0], dy = e[1] - f[1], l = Math.hypot(dx, dy);
    return poly([...L, [e[0] + (dx / l) * w * 1.5, e[1] + (dy / l) * w * 1.5], ...R.reverse()]);
  }
  // emblema: aranha estilizada de abdômen em gota, pernas angulosas (as da frente mais longas)
  function emblemShapes(s, cy) {
    const S = (p) => [p[0] * s, p[1] * s + cy], sh = [];
    const oval = (cx, cy, rx, ry, n = 18) => poly(Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832; return S([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }));
    sh.push(oval(0, 0.031, 0.0085, 0.0085), oval(0, 0.014, 0.012, 0.015));
    sh.push(poly([[0, 0.004], [0.011, -0.006], [0.0125, -0.02], [0.006, -0.042], [0, -0.056], [-0.006, -0.042], [-0.0125, -0.02], [-0.011, -0.006]].map(S)));
    const legs = [[[0.006, 0.022], [0.03, 0.05], [0.036, 0.083]], [[0.009, 0.017], [0.046, 0.034], [0.062, 0.062]], [[0.009, 0.01], [0.046, 0.0], [0.064, -0.034]], [[0.007, 0.006], [0.032, -0.022], [0.04, -0.064]]];
    for (const L of legs) for (const sg of [1, -1]) sh.push(stroke(L.map((p) => S([p[0] * sg, p[1]])), 0.0034 * s));
    return sh;
  }
  function webGear(rig, j, Y, sh) {
    const M = rig.clothMats, o = rig.o, C = WEBC(), geo = rig.geo;
    const dark = new T.Color(o.skin).getHSL({}).l < 0.15;
    webSuit(rig.mats.skin, rig); webSuit(rig.mats.shorts, rig);
    M.mask = rig.mats.skin;
    // segura os materiais de painel e calça na árvore (a troca de traje recolore pelo material)
    const hold = new T.Mesh(new T.BufferGeometry(), [M.trim, M.pants]); hold.visible = false; j.hips.add(hold);
    const lensM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.12, metalness: 0 }); lensM.userData.role = 'lens';
    const rimM = new T.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.3, metalness: 0.2 }); rimM.userData.role = 'rim';
    const emM = new T.MeshStandardMaterial({ color: dark ? 0xeeeef4 : 0x0c0c10, roughness: 0.4 }); emM.userData.role = 'emblem';
    const shM = new T.MeshStandardMaterial({ color: 0x8a8a96, roughness: 0.28, metalness: 0.55 }); shM.userData.role = 'shooter';
    // lentes: gota angulosa com o canto de fora puxado para a têmpora, borda grossa em relevo
    if (!C.lens) {
      const mask = webMask(geo.head.hi), Ls = [], Rs = [];
      const eye = [[0.011, 1.818], [0.016, 1.836], [0.03, 1.849], [0.05, 1.858], [0.071, 1.868], [0.067, 1.848], [0.058, 1.828], [0.042, 1.809], [0.024, 1.806]];
      const sm = (pts) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; for (let k = 0; k < 4; k++) { const u = k / 4; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } } for (let it = 0; it < 3; it++) for (let i = 0; i < out.length; i++) { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; out[i] = [(a[0] + b[0] + out[i][0] * 2) / 4, (a[1] + b[1] + out[i][1] * 2) / 4]; } return out; };
      for (const s of [1, -1]) {
        const inn = sm(eye.map((p) => [p[0] * s, p[1]])), out = grow(inn, 0.0065), rim = poly(out); rim.holes.push(new T.Path(inn.map((p) => new T.Vector2(p[0], p[1]))));
        Rs.push(rim); Ls.push(poly(grow(inn, 0.0005)));
      }
      const box = [-0.1, 0.1, 1.76, 1.9];
      C.lens = webStick(Ls, mask, box, 1, 0.0035); C.rim = webStick(Rs, mask, box, 1, 0.006, 0.0012);
      C.lens.translate(0, -1.7, 0); C.rim.translate(0, -1.7, 0);
      C.emF = webStick(emblemShapes(1.05, 1.392), geo.torso.hi, [-0.13, 0.13, 1.28, 1.5], 1, 0.0028, 0.0007, 0.009); C.emF.translate(0, -1.3, 0);
      C.emB = webStick(emblemShapes(2.0, 1.36), geo.torso.hi, [-0.2, 0.2, 1.12, 1.58], -1, 0.003, 0.0008, 0.016); C.emB.translate(0, -1.3, 0);
      for (const k of ['lens', 'rim', 'emF', 'emB']) C[k].userData.keep = true;
    }
    const lens = new T.Mesh(C.lens, lensM), rim = sh(new T.Mesh(C.rim, rimM)); j.head.add(lens, rim);
    // emblema na frente (na altura do peito) e um maior nas costas
    const ef = sh(new T.Mesh(C.emF, emM)); j.chest.add(ef);
    const eb = sh(new T.Mesh(C.emB, emM)); j.chest.add(eb);
    // lançadores de teia: pulseira, caixa com bico e gatilho na palma
    if (!C.sh) {
      const band = new T.CylinderGeometry(0.031, 0.033, 0.034, 16, 1, true); band.translate(0, -0.222, 0);
      const ring = new T.TorusGeometry(0.032, 0.0035, 6, 18); ring.rotateX(Math.PI / 2);
      const r1 = ring.clone().translate(0, -0.206, 0), r2 = ring.clone().translate(0, -0.238, 0);
      const box = new T.BoxGeometry(0.02, 0.046, 0.03, 1, 1, 1); box.translate(-0.03, -0.222, 0);
      const noz = new T.CylinderGeometry(0.0055, 0.0075, 0.014, 8); noz.translate(-0.034, -0.251, 0);
      const cap2 = new T.CylinderGeometry(0.009, 0.009, 0.006, 10); cap2.rotateZ(Math.PI / 2); cap2.translate(-0.041, -0.215, 0);
      C.shParts = [band, r1, r2, box, noz, cap2].map((g) => { g.deleteAttribute('uv'); g.userData.keep = true; return g; });
    }
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, grp = new T.Group(); grp.scale.x = sg; j['fore' + s].add(grp);
      C.shParts.forEach((g, i) => grp.add(sh(new T.Mesh(g, i === 4 ? rimM : shM))));
    }
    rig.sash1.group.visible = false; rig.sash2.group.visible = false; // sem faixa na cintura
  }
  // ---------- oito portões: cabelo tigela, sobrancelhas grossas, gola do colete, bolsos, placa do cinto e pele dos portões ----------
  // maior z (ou menor, dir = -1) da superfície perto de (x, y), em coordenadas de montagem
  function surfZ(src, x, y, dir = 1, w = 0.008) { const P = src.attributes.position; let b = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < w && Math.abs(P.getY(i) - y) < w) b = Math.max(b, P.getZ(i) * dir); return b < -8 ? 0.1 : b * dir; }
  const smS = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // cabelo tigela: casca que segue o crânio (raio medido da malha da cabeça por ângulo), cai reto pelas laterais
  // (parede vertical depois do ponto mais largo) e é cortada numa linha: franja reta logo acima das sobrancelhas,
  // degrau na têmpora, laterais na altura da orelha e nuca reta. Tem espessura (lábio para dentro) e fios em relevo.
  function bowlHair(src, hj, lo) {
    const P = src.attributes.position, NA = 72, NP = 40, Rb = new Float32Array(NA * NP), C = [0, 0.13, -0.008], TAU = Math.PI * 2;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) - hj.x - C[0], y = P.getY(i) - hj.y - C[1], z = P.getZ(i) - hj.z - C[2], r = Math.hypot(x, y, z); if (r < 1e-4) continue;
      let a = Math.atan2(x, z); if (a < 0) a += TAU;
      const ia = Math.floor((a / TAU) * NA) % NA, ip = Math.min(NP - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, y / r))) / Math.PI) * NP)), k = ip * NA + ia;
      if (r > Rb[k]) Rb[k] = r;
    }
    for (let it = 0; it < 6; it++) for (let p = 0; p < NP; p++) for (let a = 0; a < NA; a++) { const k = p * NA + a; if (Rb[k]) continue; let m = 0; for (const [dp, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const pp = p + dp; if (pp < 0 || pp >= NP) continue; m = Math.max(m, Rb[pp * NA + ((a + da + NA) % NA)]); } Rb[k] = m; }
    for (let it = 0; it < 2; it++) { const S = Rb.slice(); for (let p = 0; p < NP; p++) for (let a = 0; a < NA; a++) { let s = S[p * NA + a] * 2, c = 2; for (const [dp, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const pp = p + dp; if (pp < 0 || pp >= NP) continue; s += S[pp * NA + ((a + da + NA) % NA)]; c++; } Rb[p * NA + a] = Math.max(S[p * NA + a] * 0.985, s / c); } }
    for (let a = 0; a < NA; a++) Rb[a] = Rb[NA + a] = Math.max(...Array.from({ length: NA }, (_, k) => Rb[NA + k])) * 0.995; // topo liso
    const R = (a, ph) => { const fa = ((a / TAU) * NA - 0.5 + NA) % NA, fp = Math.min(NP - 1.001, Math.max(0, (ph / Math.PI) * NP - 0.5)), a0 = Math.floor(fa), p0 = Math.floor(fp), u = fa - a0, v = fp - p0, a1 = (a0 + 1) % NA, g = (p, q) => Rb[p * NA + q]; return (g(p0, a0) * (1 - u) + g(p0, a1) * u) * (1 - v) + (g(p0 + 1, a0) * (1 - u) + g(p0 + 1, a1) * u) * v; };
    // linha de corte (altura local da cabeça) por ângulo: 0 = frente, PI = nuca
    const hE = (a) => { const s = Math.abs(a > Math.PI ? a - TAU : a); return s < 0.8 ? 0.178 : s < 1.0 ? 0.178 + (0.07 - 0.178) * smS(0.8, 1.0, s) : 0.07 + (0.035 - 0.07) * smS(1.45, 2.7, s); };
    const NC = lo ? 48 : 96, NV = lo ? 12 : 20, pos = [], idx = [];
    for (let c = 0; c < NC; c++) {
      const a = (c / NC) * TAU, sa = Math.sin(a), ca = Math.cos(a), e = hE(a), grv = lo ? 0 : 0.0022 * (0.5 + 0.5 * Math.cos(a * (NC / 4)));
      const col = []; let hm = 0, wall = false, last = null;
      for (let k = 0; k <= 120; k++) {
        let px, py;
        if (!wall) {
          const ph = (k / 120) * 2.6, off = 0.019 + 0.011 * Math.max(0, Math.cos(ph)) + grv * smS(0.25, 1.0, ph) + 0.006 * smS(0.9, 1.7, ph), r = R(a, ph) + off;
          px = Math.sin(ph) * r; py = C[1] + Math.cos(ph) * r;
          if (px >= hm) hm = px; else wall = true;
        }
        if (wall) { px = hm; py = (last ? last[1] : C[1]) - 0.008; }
        if (py <= e) { if (last) { const t = (last[1] - e) / Math.max(1e-5, last[1] - py); col.push([last[0] + (px - last[0]) * t, e]); } else col.push([px, e]); break; }
        col.push([px, py]); last = [px, py];
      }
      // reamostra por comprimento
      const L = [0]; for (let i = 1; i < col.length; i++) L.push(L[i - 1] + Math.hypot(col[i][0] - col[i - 1][0], col[i][1] - col[i - 1][1]));
      const tot = L[L.length - 1];
      for (let v = 0; v <= NV; v++) {
        const want = (tot * v) / NV; let i = 1; while (i < L.length - 1 && L[i] < want) i++;
        const t = (want - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), q0 = col[i - 1], q1 = col[i] || q0;
        const px = q0[0] + (q1[0] - q0[0]) * t - 0.006 * smS(0.8, 1, v / NV), py = q0[1] + (q1[1] - q0[1]) * t;
        pos.push(C[0] + sa * px, py, C[2] + ca * px);
      }
      const ex = pos[pos.length - 3] - C[0], ez = pos[pos.length - 1] - C[2], ey = pos[pos.length - 2], el = Math.hypot(ex, ez) || 1;
      for (const [d, h] of [[0.016, 0.002], [0.021, 0.016]]) pos.push(C[0] + ex - (ex / el) * d, ey + h, C[2] + ez - (ez / el) * d); // lábio (espessura)
    }
    const RW = NV + 3;
    for (let c = 0; c < NC; c++) for (let v = 0; v < RW - 1; v++) { const a = c * RW + v, b = ((c + 1) % NC) * RW + v; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // garante normais para fora (confere um ponto do topo da frente)
    const N = g.attributes.normal, i0 = 4; if (N.getY(i0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    g.userData.keep = true; return g;
  }
  // pele dos portões: avermelha (portão 3+, vermelha no 8º) e mostra veias saltadas no rosto, pescoço e mãos (portão 4+).
  // Uniforms em rig.pgU: uRub 0..1, uVeia 0..1. Instala uma vez por material de pele.
  G.portoesPele = function (rig) {
    if (rig.pgU) return rig.pgU;
    const U = (rig.pgU = { uRub: { value: 0 }, uVeia: { value: 0 }, uVeiaC: { value: new T.Color(0x4a0c1c) }, uRubC: { value: new T.Color(0xff6a52) } }), m = rig.mats.skin;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vBp; varying float vVm;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vBp = position; vVm = 0.;
        #ifdef USE_SKINNING
          for (int k = 0; k < 4; k++) { float b = skinIndex[k]; if ((b > 2.5 && b < 4.5) || abs(b - 7.) < .5 || abs(b - 10.) < .5) vVm += skinWeight[k]; }
        #endif`);
      s.fragmentShader = `varying vec3 vBp; varying float vVm; uniform float uRub, uVeia; uniform vec3 uVeiaC, uRubC; float pvH = 0.;
        float pgH(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float pgN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(pgH(i),pgH(i+vec3(1,0,0)),f.x),mix(pgH(i+vec3(0,1,0)),pgH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pgH(i+vec3(0,0,1)),pgH(i+vec3(1,0,1)),f.x),mix(pgH(i+vec3(0,1,1)),pgH(i+vec3(1,1,1)),f.x),f.y),f.z); }
        ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uRubC * 1.35, uRub * .7);
        if (uVeia > .001) {
          vec3 q = vBp * 24.; q += vec3(pgN(q * .45), pgN(q * .45 + 7.), pgN(q * .45 + 13.)) * 2.2;
          float r1 = 1. - abs(pgN(q) * 2. - 1.), r2 = 1. - abs(pgN(q * 2.3 + 3.) * 2. - 1.);
          float v = max(smoothstep(.9, .975, r1), smoothstep(.935, .985, r2) * .65);
          pvH = v * vVm * smoothstep(.3, .62, pgN(vBp * 7. + 2.)) * uVeia;
          diffuseColor.rgb = mix(diffuseColor.rgb, uVeiaC, pvH * .8);
        }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uVeia > .001) { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(pvH), hy = dFdy(pvH);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .004); }`);
    };
    m.customProgramCacheKey = () => 'portoes-pele'; m.needsUpdate = true;
    return U;
  };
  // brilho de cabelo liso: anel de luz (reflexo largo em volta da cabeça) + borda
  const hairGloss = (m, hex) => { const c = { value: new T.Color(hex) }; m.onBeforeCompile = (s) => { s.uniforms.uGl = c; s.fragmentShader = 'uniform vec3 uGl;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float f = 1. - clamp(dot(normal, v), 0., 1.);
      float ring = pow(clamp(1. - abs(dot(normal, normalize(v + vec3(0., .9, 0.))) - .8) * 7., 0., 1.), 2.);
      outgoingLight += uGl * (pow(f, 4.) * .14 + ring * .16); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'portoes-cabelo'; return m; };
  // caixa de cantos arredondados (bolsos, placa)
  function rbox(w, h, d, r, seg = 3) {
    const g = new T.BoxGeometry(1, 1, 1, seg * 2, seg * 2, seg * 2), P = g.attributes.position, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, v = new T.Vector3();
    for (let i = 0; i < P.count; i++) { v.set(P.getX(i) * w, P.getY(i) * h, P.getZ(i) * d); const cx = Math.max(-hx, Math.min(hx, v.x)), cy = Math.max(-hy, Math.min(hy, v.y)), cz = Math.max(-hz, Math.min(hz, v.z)); const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz, l = Math.hypot(dx, dy, dz) || 1; P.setXYZ(i, cx + (dx / l) * r, cy + (dy / l) * r, cz + (dz / l) * r); }
    g.deleteAttribute('uv'); g.computeVertexNormals(); g.userData.keep = true; return g;
  }
  function portoesGear(rig, j, Y, sh) {
    const M = rig.clothMats, o = rig.o, lo = !!(G.Q && G.Q.low), GC = G.BODY._pgg || (G.BODY._pgg = {}), geo = rig.geo;
    const hj = j.head.getWorldPosition(new T.Vector3()).sub(rig.root.position), cj = j.chest.getWorldPosition(new T.Vector3()).sub(rig.root.position);
    M.vest = new T.MeshStandardMaterial({ color: o.vest || 0x9fd06a, roughness: 0.82, side: T.DoubleSide });
    M.vestd = new T.MeshStandardMaterial({ color: o.vest2 || new T.Color(o.vest || 0x9fd06a).multiplyScalar(0.72), roughness: 0.85, side: T.DoubleSide });
    M.zip = new T.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.4, metalness: 0.5, side: T.DoubleSide });
    M.belt = new T.MeshStandardMaterial({ color: o.belt || 0xc0282a, roughness: 0.75, side: T.DoubleSide });
    M.band = new T.MeshStandardMaterial({ color: o.band || 0xe8e0cc, roughness: 0.95, side: T.DoubleSide });
    M.sole = new T.MeshStandardMaterial({ color: o.sole || 0x2c3448, roughness: 0.8, side: T.DoubleSide });
    M.metal = new T.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 0.85 });
    M.hair = hairGloss(new T.MeshStandardMaterial({ color: o.hair, roughness: 0.34, metalness: 0.05, side: T.DoubleSide }), o.hairGloss || 0x8fa8d0);
    rig.sash1.inst.material = M.belt; rig.sash2.inst.material = M.belt; // pontas da faixa vermelha
    // cabelo tigela
    const hk = 'hair' + (lo ? 'l' : 'h'); if (!GC[hk]) GC[hk] = bowlHair(geo.head.hi, hj, lo);
    j.head.add(sh(new T.Mesh(GC[hk], M.hair)));
    // sobrancelhas grossas (fitas achatadas sobre o arco da testa)
    if (!GC.brow) {
      const H = geo.head.hi, L = [];
      for (const s of [1, -1]) {
        const pts = [[0.012, 0.155], [0.032, 0.162], [0.052, 0.163], [0.07, 0.155]].map(([x, y]) => [x * s, y, surfZ(H, x * s, y + hj.y, 1, 0.007) - hj.z + 0.004]);
        L.push(curl(pts, (u) => 0.0115 * (1 - u * 0.35) * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * u)), 0.35) + 0.002, () => 0.0055, { n: 10, m: 6, side: [0, 1, 0] }));
      }
      GC.brow = fuse(L); GC.brow.computeVertexNormals(); GC.brow.userData.keep = true;
    }
    j.head.add(new T.Mesh(GC.brow, M.hair));
    // gola alta dobrada do colete (aberta na frente, onde passa o zíper)
    if (!GC.col) {
      const pr = [[0.086, 0.235], [0.082, 0.3], [0.08, 0.352], [0.085, 0.374], [0.1, 0.383], [0.115, 0.375], [0.125, 0.348], [0.13, 0.31], [0.137, 0.275], [0.152, 0.24]];
      GC.col = new T.LatheGeometry(pr.map((p) => new T.Vector2(p[0], p[1])), lo ? 16 : 30, 0.2, Math.PI * 2 - 0.4); GC.col.deleteAttribute('uv'); GC.col.userData.keep = true;
    }
    const col = sh(new T.Mesh(GC.col, M.vest)); col.position.set(0, 0, -0.01); col.scale.set(1.1, 1, 1.02); j.chest.add(col);
    // bolsos de pergaminho: dois de cada lado do peito, com tampa e botão de pressão
    if (!GC.pouch) { GC.pouch = rbox(0.05, 0.1, 0.032, 0.009, lo ? 1 : 2); GC.flap = rbox(0.055, 0.034, 0.037, 0.008, lo ? 1 : 2); GC.btn = new T.CylinderGeometry(0.0055, 0.0055, 0.004, 8); GC.btn.rotateX(Math.PI / 2); GC.btn.userData.keep = true; }
    for (const x of [0.04, 0.097, -0.04, -0.097]) {
      const y = 1.355, T0 = geo.torso.hi, z = Math.max(surfZ(T0, x, y + 0.04, 1, 0.012), surfZ(T0, x, y, 1, 0.012)), dz = surfZ(T0, x + 0.015, y, 1, 0.012) - surfZ(T0, x - 0.015, y, 1, 0.012);
      const g = new T.Group(); g.position.set(x, y - cj.y, z + 0.03 + 0.012); g.rotation.set(-0.1, Math.atan2(-dz, 0.03) * 0.9, 0); j.chest.add(g);
      g.add(sh(new T.Mesh(GC.pouch, M.vest)));
      const f = sh(new T.Mesh(GC.flap, M.vestd)); f.position.set(0, 0.04, 0.002); g.add(f);
      const b = new T.Mesh(GC.btn, M.zip); b.position.set(0, 0.033, 0.021); g.add(b);
    }
    // placa de metal lisa na faixa vermelha
    if (!GC.plate) GC.plate = rbox(0.085, 0.05, 0.012, 0.005, 1);
    const pz = surfZ(geo.torso.hi, 0, Y.waist - 0.05, 1, 0.012);
    const pl = sh(new T.Mesh(GC.plate, M.metal)); pl.position.set(0, Y.waist - 0.05 - 1.0, pz + 0.042); j.hips.add(pl);
    G.portoesPele(rig);
  }
  // Relógio (estilo 'omni'): listra preta no meio do peito, bolsos da calça cargo, tênis, cabelo castanho repicado
  // com franja de lado e o relógio grande no pulso esquerdo. Cores vêm do visual (robe/trim/pants/hair) para as variações.
  function omniGear(rig, j, Y, sh) {
    const M = rig.clothMats, GC = G.BODY._ogeo || (G.BODY._ogeo = {});
    rig.sash1.group.visible = false; rig.sash2.group.visible = false; // sem pontas de faixa na cintura
    // listra do peito: fita que acompanha a frente do tronco (medida na malha do corpo), um pedaço por osso
    if (!GC.stripe) {
      const P = rig.geo.torso.lo.attributes.position, y0 = Y.waist + 0.03, y1 = Y.chest + 0.13, n = 12, prof = [];
      for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; let z = 0.08; for (let k = 0; k < P.count; k++) if (Math.abs(P.getY(k) - y) < 0.025 && Math.abs(P.getX(k)) < 0.05) z = Math.max(z, P.getZ(k)); prof.push([y, z + 0.024]); }
      GC.stripe = prof;
    }
    const wy = (n) => j[n].getWorldPosition(new T.Vector3()).y - rig.root.position.y;
    const cuts = [['hips', -9, wy('spine')], ['spine', wy('spine'), wy('chest')], ['chest', wy('chest'), 9]];
    for (const [bone, a, b] of cuts) {
      const pts = GC.stripe.filter(([y]) => y >= a - 0.03 && y <= b + 0.03); if (pts.length < 2) continue;
      const base = wy(bone), pos = [], idx = [], w = 0.05;
      pts.forEach(([y, z], i) => { pos.push(-w, y - base, z, w, y - base, z); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = sh(new T.Mesh(g, M.trim)); j[bone].add(m);
    }
    // bolsos laterais da calça cargo (com lapela) e barra dobrada
    for (const s of ['L', 'R']) {
      const sg = j['leg' + s].position.x > 0 ? 1 : -1;
      const pk = sh(new T.Mesh(GC.pocket || (GC.pocket = new T.BoxGeometry(0.035, 0.11, 0.1)), M.pants)); pk.position.set(0.105 * sg, -0.25, 0.0); pk.rotation.z = 0.06 * sg; j['leg' + s].add(pk);
      const fl = sh(new T.Mesh(GC.flap || (GC.flap = new T.BoxGeometry(0.04, 0.03, 0.105)), M.pants)); fl.position.set(0.11 * sg, -0.19, 0.0); fl.rotation.z = 0.06 * sg; j['leg' + s].add(fl);
    }
    // tênis: cano baixo escuro, sola e biqueira brancas, cadarço
    const shoeM = (M.shoe = M.shoe || new T.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.7 }));
    const soleM = (M.sole = M.sole || new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }));
    for (const s of ['L', 'R']) {
      const f = j['foot' + s];
      const up = sh(new T.Mesh(GC.shoe || (GC.shoe = new T.CapsuleGeometry(0.05, 0.12, 4, 10).rotateX(Math.PI / 2)), shoeM)); up.position.set(0, -0.035, 0.045); up.scale.set(1.08, 0.85, 1); f.add(up);
      const so = sh(new T.Mesh(GC.sole || (GC.sole = new T.BoxGeometry(0.105, 0.03, 0.235)), soleM)); so.position.set(0, -0.07, 0.045); f.add(so);
      const toe = sh(new T.Mesh(GC.toe || (GC.toe = new T.SphereGeometry(0.048, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), soleM)); toe.position.set(0, -0.06, 0.125); toe.scale.set(1.05, 0.55, 0.9); f.add(toe);
      const lace = sh(new T.Mesh(GC.lace || (GC.lace = new T.BoxGeometry(0.04, 0.012, 0.08)), soleM)); lace.position.set(0, 0.005, 0.07); lace.rotation.x = 0.35; f.add(lace);
    }
    // cabelo castanho: touca alta (deixa a testa livre), franja varrida para o lado e mechas repicadas
    const hm = (M.hair = M.hair || new T.MeshStandardMaterial({ color: rig.o.hair, roughness: 0.85, side: T.DoubleSide }));
    const cap = sh(new T.Mesh(GC.cap || (GC.cap = new T.SphereGeometry(0.146, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)), hm)); cap.position.set(0, 0.125, -0.014); cap.scale.set(1.0, 0.95, 1.08); cap.rotation.x = -0.2; j.head.add(cap);
    const back = sh(new T.Mesh(GC.back || (GC.back = new T.SphereGeometry(0.142, 14, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.3)), hm)); back.position.set(0, 0.1, -0.02); back.rotation.y = Math.PI; back.scale.set(1.02, 1.05, 1.08); j.head.add(back);
    // mechas: cone com a base presa na cabeça e a ponta apontando para d
    const lock = (len, r) => GC['lk' + len + r] || (GC['lk' + len + r] = new T.ConeGeometry(r, len, 5).translate(0, len / 2, 0));
    const put = (x, y, z, d, len, r) => { const m = sh(new T.Mesh(lock(len, r), hm)); m.position.set(x, y, z); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d).normalize()); j.head.add(m); };
    // franja grossa varrida para a direita da testa
    put(0.07, 0.215, 0.085, [-0.5, -0.35, 0.8], 0.11, 0.042); put(0.025, 0.225, 0.095, [-0.55, -0.45, 0.7], 0.12, 0.045); put(-0.025, 0.215, 0.095, [-0.6, -0.55, 0.55], 0.11, 0.042); put(-0.07, 0.2, 0.08, [-0.5, -0.8, 0.3], 0.09, 0.036);
    // laterais curtas sobre as orelhas e pontas repicadas para trás
    for (const sg of [1, -1]) { put(0.12 * sg, 0.16, 0.02, [sg, -0.9, 0.1], 0.08, 0.035); put(0.12 * sg, 0.17, -0.05, [sg * 0.8, -0.7, -0.5], 0.09, 0.036); }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; put(Math.sin(a) * 0.09, 0.22 - Math.abs(i - 2) * 0.025, -0.06 - Math.cos(a) * 0.04, [Math.sin(a) * 0.6, 0.15 - Math.abs(i - 2) * 0.25, -1], 0.11, 0.04); }
    put(0.0, 0.255, 0.02, [0.1, 1, -0.6], 0.08, 0.04); put(0.05, 0.25, -0.02, [0.4, 1, -0.8], 0.07, 0.035);
    // relógio no pulso esquerdo: pulseira, caixa grande, mostrador verde aceso e dois botões
    // materiais fora de clothMats: rig.tint zera o brilho de tudo que está em rig.mats
    const wm = (addGear.omW = addGear.omW || new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4, metalness: 0.4 }));
    const gr = (addGear.omGr = addGear.omGr || new T.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.35, metalness: 0.6 }));
    const gm = (addGear.omG = addGear.omG || new T.MeshStandardMaterial({ color: 0x101010, emissive: 0x3aff6a, emissiveIntensity: 1.2, roughness: 0.3 }));
    const band = sh(new T.Mesh(GC.band || (GC.band = new T.CylinderGeometry(0.052, 0.054, 0.075, 14)), wm)); band.position.y = -0.21; j.foreL.add(band);
    const body = sh(new T.Mesh(GC.wbody || (GC.wbody = new T.CylinderGeometry(0.046, 0.05, 0.035, 16)), gr)); body.rotation.z = Math.PI / 2; body.position.set(0.058, -0.21, 0); j.foreL.add(body);
    const face = new T.Mesh(GC.wface || (GC.wface = new T.CylinderGeometry(0.034, 0.034, 0.012, 16)), gm); face.rotation.z = Math.PI / 2; face.position.set(0.078, -0.21, 0); j.foreL.add(face);
    const ring = sh(new T.Mesh(GC.wring || (GC.wring = new T.TorusGeometry(0.038, 0.007, 6, 16)), wm)); ring.rotation.y = Math.PI / 2; ring.position.set(0.079, -0.21, 0); j.foreL.add(ring);
    for (const z of [0.04, -0.04]) { const b = sh(new T.Mesh(GC.wbtn || (GC.wbtn = new T.BoxGeometry(0.018, 0.014, 0.014)), gr)); b.position.set(0.058, -0.21, z * 1.2); j.foreL.add(b); }
    for (const k in GC) if (GC[k] && GC[k].isBufferGeometry) GC[k].userData.keep = true;
    rig.omWatch = true;
  }
  // peças duras presas nos ossos (ombreiras, braçadeiras, fivela, aventais que balançam com as pernas)
  function addGear(rig, style, Y) {
    const j = rig.j, M = rig.clothMats, sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
    const stone = (M.stone = M.stone || new T.MeshStandardMaterial({ color: 0x7d6d55, roughness: 1, flatShading: true }));
    const gold = (M.gold = M.gold || new T.MeshStandardMaterial({ color: 0xd9a83a, roughness: 0.35, metalness: 0.7 }));
    const dome = (r) => new T.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const pauldron = (side, mat, r) => { const s = j['arm' + side].position.x > 0 ? 1 : -1; const m = sh(new T.Mesh(dome(r), mat)); m.position.set(0.025 * s, 0.02, 0); m.scale.set(1.05, 0.75, 1.15); m.rotation.z = -0.35 * s; j['arm' + side].add(m); };
    const bracer = (side, mat) => { const m = sh(new T.Mesh(new T.CylinderGeometry(0.05, 0.046, 0.09, 10), mat)); m.position.y = -0.2; j['fore' + side].add(m); };
    const apron = (front, len, mat) => {
      const piv = new T.Object3D(); piv.position.set(0, Y.waist - 1.0 - 0.02, front ? Y.frontZ : -Y.frontZ); j.hips.add(piv);
      const m = sh(new T.Mesh(new T.BoxGeometry(0.2, len, 0.014), mat)); m.position.set(0, -len / 2, front ? 0.012 : -0.012); piv.add(m);
      if (front) rig.apronF = piv; else rig.apronB = piv;
      return piv;
    };
    if (style === 'earth') { pauldron('L', stone, 0.12); const m2 = sh(new T.Mesh(dome(0.085), stone)); m2.position.set(0.03, 0.06, 0); j.armL.add(m2); bracer('L', M.trim); bracer('R', M.trim); apron(true, 0.3, M.robe); apron(false, 0.3, M.robe); strawHatHair(rig, j); }
    if (style === 'air') { apron(false, 0.5, M.robe); }
    if (style === 'fire') { pauldron('L', gold, 0.1); pauldron('R', gold, 0.1); bracer('L', gold); bracer('R', gold);
      const b = sh(new T.Mesh(new T.BoxGeometry(0.09, 0.065, 0.02), gold)); b.position.set(0, Y.waist - 1.0, Y.frontZ + 0.03); j.hips.add(b); }
    if (style === 'water') waterParka(rig, j, Y, apron, sh);
    if (style === 'star') {
      // corrente dourada na gola e botões
      const ch = sh(new T.Mesh(new T.TorusGeometry(0.05, 0.008, 6, 16), gold)); ch.position.set(0.07, 0.18, 0.11); ch.rotation.set(0.3, 0.5, 0); j.chest.add(ch);
      for (let i = 0; i < 3; i++) { const b = sh(new T.Mesh(new T.SphereGeometry(0.014, 6, 4), gold)); b.position.set(0.075, 0.08 - i * 0.09, 0.125); j.chest.add(b); }
      hairOn(rig, j, 'short');
    }
    if (style === 'umbra') umbraGear(rig, j, Y, sh);
    if (style === 'stand') {
      // braceletes dourados, cachecol vermelho esvoaçante e cabelo escuro comprido
      bracer('L', gold); bracer('R', gold);
      for (const s of ['L', 'R']) { const band = sh(new T.Mesh(new T.CylinderGeometry(0.058, 0.058, 0.035, 10), gold)); band.position.y = -0.12; j['arm' + s].add(band); }
      const sc = sh(new T.Mesh(new T.TorusGeometry(0.08, 0.034, 8, 18), M.trim)); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.02, 0); j.neck.add(sc);
      for (const s of [1, -1]) { const tail = sh(new T.Mesh(new T.BoxGeometry(0.08, 0.42, 0.016), M.trim)); tail.geometry.translate(0, -0.21, 0); tail.position.set(0.05 * s, 0.3, -0.12); tail.rotation.set(0.25, 0, 0.08 * s); j.chest.add(tail); rig['scarf' + (s > 0 ? 'L' : 'R')] = tail; }
      const b = sh(new T.Mesh(new T.BoxGeometry(0.09, 0.065, 0.02), gold)); b.position.set(0, Y.waist - 1.0, Y.frontZ + 0.02); j.hips.add(b);
      hairOn(rig, j, 'long');
    }
    if (style === 'papel') { pauldron('L', M.robe, 0.1); pauldron('R', M.robe, 0.1); apron(false, 0.62, M.robe); hairOn(rig, j, 'short'); if (G.papelHat) G.papelHat(rig, j); }
    if (style === 'lapse') {
      // cabelo comprido com manchas escuras e uma gola alta
      hairOn(rig, j, 'long');
      const spM = new T.MeshStandardMaterial({ color: 0x2f5a1c, roughness: 0.8 });
      for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.3, b = 0.35 + (i % 3) * 0.32; const sp = new T.Mesh(new T.SphereGeometry(0.024, 6, 4), spM); sp.position.set(Math.sin(a) * Math.sin(b) * 0.145, 0.11 + Math.cos(b) * 0.15, -0.012 + Math.cos(a) * Math.sin(b) * 0.15); sp.scale.set(1, 0.6, 1); j.head.add(sp); }
      const col = sh(new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.08, 14, 1, true, Math.PI * 0.6, Math.PI * 1.8), M.robe)); col.position.set(0, 0.04, -0.01); j.neck.add(col);
    }
    if (style === 'lstand') {
      // stand carmesim: coroa de três pontas, olhos verdes acesos, joia na testa, losangos claros no peito e nos ombros
      bracer('L', M.trim); bracer('R', M.trim);
      const eyeM = new T.MeshBasicMaterial({ color: 0x8aff5a });
      for (const s of [1, -1]) { const e = new T.Mesh(new T.SphereGeometry(0.02, 8, 6), eyeM); e.scale.set(1.5, 0.7, 0.5); e.position.set(0.042 * s, 0.125, 0.1); e.rotation.z = -0.3 * s; j.head.add(e); }
      for (let i = -1; i <= 1; i++) { const sp = sh(new T.Mesh(new T.ConeGeometry(0.03, i ? 0.12 : 0.17, 6), M.trim)); sp.position.set(i * 0.06, 0.24 - Math.abs(i) * 0.02, 0.03); sp.rotation.set(-0.25, 0, -i * 0.35); j.head.add(sp); }
      const gem = sh(new T.Mesh(new T.OctahedronGeometry(0.028, 0), M.trim)); gem.position.set(0, 0.19, 0.115); gem.scale.set(0.8, 1.3, 0.5); j.head.add(gem);
      const dia = new T.OctahedronGeometry(0.035, 0);
      for (const [x, y] of [[0.07, 0.13], [-0.07, 0.13], [0, 0.03], [0, -0.07]]) { const d = sh(new T.Mesh(dia, M.trim)); d.position.set(x, y, 0.15); d.scale.set(0.9, 1.3, 0.35); j.chest.add(d); }
      for (const s of ['L', 'R']) { const sg = j['arm' + s].position.x > 0 ? 1 : -1; const d = sh(new T.Mesh(dia, M.trim)); d.position.set(0.075 * sg, -0.01, 0); d.scale.set(0.5, 1.4, 1.2); j['arm' + s].add(d); }
      rig.sash1.group.visible = false; rig.sash2.group.visible = false;
    }
    if (style === 'heaven') {
      // cabelo curto, colarinho branco e um pingente de relógio dourado
      hairOn(rig, j, 'short');
      const col = sh(new T.Mesh(new T.TorusGeometry(0.075, 0.016, 6, 18), M.trim)); col.rotation.x = Math.PI / 2; col.position.set(0, 0.06, 0); j.neck.add(col);
      const tab = sh(new T.Mesh(new T.BoxGeometry(0.04, 0.035, 0.01), M.trim)); tab.position.set(0, 0.04, 0.085); j.neck.add(tab);
      const pend = sh(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.01, 16), gold)); pend.rotation.x = Math.PI / 2; pend.position.set(0, -0.02, 0.135); j.chest.add(pend);
      const ch = new T.Mesh(new T.TorusGeometry(0.09, 0.004, 4, 16, Math.PI), gold); ch.rotation.z = Math.PI; ch.position.set(0, 0.08, 0.12); j.chest.add(ch);
    }
    if (style === 'hstand') {
      // stand branco: mostrador de relógio no peito, ponteiros na cabeça como chifres, olhos verdes, orelhas de cavalo e cascos
      rig.sash1.group.visible = false; rig.sash2.group.visible = false;
      const dark = (M.hdark = M.hdark || new T.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.5 }));
      const eyeM = new T.MeshBasicMaterial({ color: 0x3cff9a });
      for (const s of [1, -1]) { const e = new T.Mesh(new T.SphereGeometry(0.02, 8, 6), eyeM); e.scale.set(1.6, 0.6, 0.5); e.position.set(0.042 * s, 0.125, 0.1); e.rotation.z = 0.25 * s; j.head.add(e); }
      for (const s of [1, -1]) { const h = sh(new T.Mesh(new T.ConeGeometry(0.022, 0.3, 5), dark)); h.position.set(0.05 * s, 0.25, -0.02); h.rotation.set(-0.7, 0, -0.35 * s); j.head.add(h); }
      for (const s of [1, -1]) { const ear = sh(new T.Mesh(new T.ConeGeometry(0.03, 0.09, 4), M.robe)); ear.position.set(0.1 * s, 0.2, -0.03); ear.rotation.set(-0.2, 0, -0.5 * s); j.head.add(ear); }
      const crest = sh(new T.Mesh(new T.BoxGeometry(0.02, 0.07, 0.26), dark)); crest.position.set(0, 0.24, -0.04); j.head.add(crest);
      const dial = sh(new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.012, 24), M.robe)); dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.07, 0.145); j.chest.add(dial);
      const rim = sh(new T.Mesh(new T.TorusGeometry(0.085, 0.008, 6, 24), dark)); rim.position.set(0, 0.07, 0.15); j.chest.add(rim);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, t = new T.Mesh(new T.BoxGeometry(0.008, 0.02, 0.004), dark); t.position.set(Math.sin(a) * 0.068, 0.07 + Math.cos(a) * 0.068, 0.153); t.rotation.z = -a; j.chest.add(t); }
      const hh = new T.Mesh(new T.BoxGeometry(0.008, 0.045, 0.004), dark); hh.geometry.translate(0, 0.022, 0); hh.position.set(0, 0.07, 0.156); hh.rotation.z = -0.9; j.chest.add(hh);
      const mh = new T.Mesh(new T.BoxGeometry(0.006, 0.065, 0.004), eyeM); mh.geometry.translate(0, 0.032, 0); mh.position.set(0, 0.07, 0.157); mh.rotation.z = 2.1; j.chest.add(mh);
      for (const s of ['L', 'R']) { const sg = j['arm' + s].position.x > 0 ? 1 : -1; const pad = sh(new T.Mesh(new T.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dark)); pad.position.set(0.02 * sg, 0.02, 0); pad.scale.set(1, 0.6, 1.1); pad.rotation.z = -0.35 * sg; j['arm' + s].add(pad); }
      bracer('L', dark); bracer('R', dark);
    }
    if (style === 'portoes') portoesGear(rig, j, Y, sh); // colete, gola, bolsos, cabelo tigela, sobrancelhas, pele dos portões
    if (style === 'web') webGear(rig, j, Y, sh); // traje, máscara com lentes, emblemas e lançadores (ver webGear)
    if (style === 'omni') omniGear(rig, j, Y, sh);
    if (style === 'smoke') {
      // retalhos rasgados atrás (dois, de tamanhos diferentes) e um curto na frente
      apron(false, 0.55, M.robe); apron(true, 0.22, M.trim);
      const rag = sh(new T.Mesh(new T.BoxGeometry(0.09, 0.4, 0.012), M.robe)); rag.position.set(0.11, -0.2, 0.004); rag.rotation.z = 0.12; rig.apronB.add(rag);
      // máscara de pano cobrindo nariz e boca (meio cilindro preso na cabeça)
      const mg = new T.CylinderGeometry(0.106, 0.112, 0.085, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24);
      const mask = sh(new T.Mesh(mg, M.robe)); mask.position.set(0, 0.0, 0.004); mask.scale.set(0.97, 1, 1.1); j.head.add(mask);
      // bolsa de bombas de fumaça no cinto
      const pouch = sh(new T.Mesh(new T.BoxGeometry(0.08, 0.075, 0.05), M.pants)); pouch.position.set(0.15, Y.waist - 1.0 - 0.04, Y.frontZ * 0.55); pouch.rotation.y = 0.9; j.hips.add(pouch);
      const flap = sh(new T.Mesh(new T.BoxGeometry(0.085, 0.03, 0.056), M.trim)); flap.position.set(0, 0.035, 0); pouch.add(flap);
    }
  }

  // junta geometrias skinned do mesmo esqueleto numa só, com os triângulos agrupados por "slot" de material
  function mergeSkinned(parts) {
    const A = ['position', 'normal', 'skinIndex', 'skinWeight'];
    for (const p of parts) if (!p.g.index || A.some((a) => !p.g.attributes[a])) throw new Error('atributos diferentes');
    const total = parts.reduce((s, p) => s + p.g.attributes.position.count, 0);
    const out = {};
    for (const a of A) { const s = parts[0].g.attributes[a]; out[a] = { arr: new s.array.constructor(total * s.itemSize), size: s.itemSize, norm: s.normalized }; }
    const slots = [], tris = {};
    let off = 0;
    for (const p of parts) {
      const g = p.g, n = g.attributes.position.count, idx = g.index.array;
      for (const a of A) out[a].arr.set(g.attributes[a].array, off * out[a].size);
      const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
      for (const gr of groups) {
        const s = Array.isArray(p.s) ? p.s[gr.materialIndex] : p.s;
        if (!tris[s]) { tris[s] = []; slots.push(s); }
        const t = tris[s], end = Math.min(idx.length, gr.start + gr.count);
        for (let i = gr.start; i < end; i++) t.push(idx[i] + off);
      }
      off += n;
    }
    const geo = new T.BufferGeometry();
    for (const a of A) geo.setAttribute(a, new T.BufferAttribute(out[a].arr, out[a].size, out[a].norm));
    const all = new Uint32Array(slots.reduce((s, k) => s + tris[k].length, 0));
    let st = 0;
    slots.forEach((k, i) => { all.set(tris[k], st); geo.addGroup(st, tris[k].length, i); st += tris[k].length; });
    geo.setIndex(new T.BufferAttribute(all, 1));
    geo.userData.keep = true;
    return { geo, slots };
  }

  G.Rig = class {
    constructor(o) {
      this.o = o;
      const root = (this.root = new T.Group());
      const j = (this.j = {});
      const mk = (name, parent, x, y, z) => { const g = new T.Bone(); g.position.set(x, y, z); parent.add(g); j[name] = g; return g; };
      const skin = mat(o.skin), robe = mat(o.robe), trim = mat(o.trim, { roughness: 0.5 }), pants = mat(o.pants), shoe = mat(0x2b2118), hairM = mat(o.hair, { roughness: 0.9 });
      this.mats = { skin, robe, trim, pants, shoe };
      this.fxGroup = new T.Group(); // coisas em espaço do mundo (correntes)

      const hips = mk('hips', root, 0, HIP_Y, 0);
      const pel = shade(new T.Mesh(new T.SphereGeometry(0.17, 14, 10), pants)); pel.scale.set(1.15, 0.8, 0.85); hips.add(pel);
      const belt = shade(new T.Mesh(new T.TorusGeometry(0.17, 0.035, 8, 20), trim)); belt.rotation.x = Math.PI / 2; belt.position.y = 0.07; belt.scale.set(1.05, 0.82, 1); hips.add(belt);
      // abas da túnica (seguem as coxas)
      const flapG = new T.BoxGeometry(0.3, 0.42, 0.03); flapG.translate(0, -0.21, 0);
      this.flapF = shade(new T.Mesh(flapG, robe)); this.flapF.position.set(0, 0.02, 0.14); hips.add(this.flapF);
      this.flapB = shade(new T.Mesh(flapG, robe)); this.flapB.position.set(0, 0.02, -0.14); hips.add(this.flapB);
      const sideG = new T.BoxGeometry(0.03, 0.36, 0.24); sideG.translate(0, -0.18, 0);
      this.flapL = shade(new T.Mesh(sideG, robe)); this.flapL.position.set(0.18, 0.02, 0); hips.add(this.flapL);
      this.flapR = shade(new T.Mesh(sideG, robe)); this.flapR.position.set(-0.18, 0.02, 0); hips.add(this.flapR);
      this.fl = { f: 0, b: 0, l: 0, r: 0, vf: 0, vb: 0, vl: 0, vr: 0 };

      const spine = mk('spine', hips, 0, 0.1, 0);
      const belly = cap(0.15, 0.1, robe); belly.position.y = 0.08; belly.scale.set(1.05, 1, 0.85); spine.add(belly);
      const chest = mk('chest', spine, 0, 0.2, 0);
      const torso = cap(0.18, 0.14, robe); torso.position.y = 0.12; torso.scale.set(1.2, 1, 0.8); chest.add(torso);
      const collar = shade(new T.Mesh(new T.TorusGeometry(0.09, 0.03, 6, 14), trim)); collar.rotation.x = Math.PI / 2; collar.position.y = 0.29; chest.add(collar);
      // faixa diagonal no peito
      const strap = shade(new T.Mesh(new T.BoxGeometry(0.07, 0.42, 0.33), trim)); strap.position.set(0, 0.12, 0); strap.rotation.z = 0.6; strap.scale.set(1, 1, 0.98); chest.add(strap);

      const neck = mk('neck', chest, 0, 0.3, 0);
      const nm = cap(0.055, 0.06, skin); nm.position.y = 0.04; neck.add(nm);
      const head = mk('head', neck, 0, 0.1, 0);
      const hm = shade(new T.Mesh(new T.SphereGeometry(0.13, 18, 14), skin)); hm.position.y = 0.1; hm.scale.set(0.92, 1.05, 1); head.add(hm);
      const eyeM = mat(0x1a1410);
      for (const s of [1, -1]) {
        const e = new T.Mesh(new T.SphereGeometry(0.018, 8, 6), eyeM); e.position.set(0.045 * s, 0.115, 0.115); head.add(e);
        const brow = new T.Mesh(new T.BoxGeometry(0.05, 0.012, 0.01), hairM); brow.position.set(0.045 * s, 0.15, 0.122); brow.rotation.z = -0.15 * s; head.add(brow);
      }
      const nose = new T.Mesh(new T.ConeGeometry(0.018, 0.04, 6), skin); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.09, 0.135); head.add(nose);
      this.headAnchor = new T.Object3D(); head.add(this.headAnchor);

      if (o.style === 'earth') {
        const hair = shade(new T.Mesh(new T.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM)); hair.position.y = 0.11; hair.scale.set(0.98, 1.05, 1.05); head.add(hair);
        const band = shade(new T.Mesh(new T.TorusGeometry(0.128, 0.02, 6, 20), trim)); band.rotation.x = Math.PI / 2 - 0.15; band.position.y = 0.16; head.add(band);
        this.headAnchor.position.set(0, 0.17, -0.12);
        this.hairChain = new G.Chain(4, 0.09, 0.05, 0.015, trim); // pontas da faixa
      } else {
        const knot = shade(new T.Mesh(new T.SphereGeometry(0.06, 10, 8), hairM)); knot.position.set(0, 0.25, -0.05); head.add(knot);
        const hair = shade(new T.Mesh(new T.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), hairM)); hair.position.y = 0.12; head.add(hair);
        this.headAnchor.position.set(0, 0.25, -0.09);
        this.hairChain = new G.Chain(6, 0.08, 0.06, 0.04, hairM); // rabo de cavalo
      }
      this.fxGroup.add(this.hairChain.group);

      for (const s of [1, -1]) {
        const n = s === 1 ? 'L' : 'R';
        const arm = mk('arm' + n, chest, 0.24 * s, 0.22, 0);
        const pad = shade(new T.Mesh(new T.SphereGeometry(0.085, 10, 8), robe)); pad.scale.set(1.1, 0.9, 1); arm.add(pad);
        const up = cap(0.065, 0.2, robe); up.position.y = -0.14; arm.add(up);
        const fore = mk('fore' + n, arm, 0, -0.3, 0);
        const cuff = shade(new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.08, 10), trim)); cuff.position.y = -0.02; fore.add(cuff);
        const fm = cap(0.052, 0.17, skin); fm.position.y = -0.13; fore.add(fm);
        const hand = mk('hand' + n, fore, 0, -0.27, 0);
        const hmesh = shade(new T.Mesh(new T.SphereGeometry(0.062, 10, 8), skin)); hmesh.scale.set(0.9, 1.15, 0.7); hmesh.position.y = -0.04; hand.add(hmesh);
        const leg = mk('leg' + n, hips, 0.1 * s, -0.05, 0);
        const th = cap(0.088, 0.26, pants); th.position.y = -0.22; leg.add(th);
        const shin = mk('shin' + n, leg, 0, -0.45, 0);
        const sm = cap(0.072, 0.26, pants); sm.position.y = -0.2; shin.add(sm);
        const wrap = shade(new T.Mesh(new T.CylinderGeometry(0.08, 0.075, 0.12, 10), trim)); wrap.position.y = -0.32; shin.add(wrap);
        const foot = mk('foot' + n, shin, 0, -0.42, 0);
        const fmesh = shade(new T.Mesh(new T.BoxGeometry(0.11, 0.07, 0.24), shoe)); fmesh.position.set(0, -0.025, 0.05); foot.add(fmesh);
      }
      // pontas da faixa da cintura
      this.sashAnchor = new T.Object3D(); this.sashAnchor.position.set(-0.08, 0.07, -0.16); hips.add(this.sashAnchor);
      this.sash1 = new G.Chain(6, 0.09, 0.07, 0.015, trim);
      this.sash2 = new G.Chain(5, 0.09, 0.07, 0.015, trim);
      this.fxGroup.add(this.sash1.group, this.sash2.group);
      this.groundW = 1;
      this._v = new T.Vector3(); this._v2 = new T.Vector3();
      this.hairM = hairM;
      if (G.BODY_NEW == null) G.BODY_NEW = !/[?&]velho\b/.test(location.search); // ?velho na URL = boneco antigo
      if (G.BODY_NEW && G.BODY && G.BODY.torso && G.BODY.head && G.BODY.arm && G.BODY.leg) this.buildBody(o);
      this.meshes = [];
      root.traverse((m) => { if (m.isMesh) this.meshes.push(m); });
    }

    // corpo novo: 6 regiões skinned (js/body-core.js + js/body-limbs.js) num esqueleto só
    buildBody(o) {
      const j = this.j, root = this.root;
      // corpo genérico: esconde todas as peças antigas (roupa, cabelo, faixas) — roupas novas vêm depois
      root.traverse((m) => { if (m.isMesh) m.visible = false; });
      this.hairChain.group.visible = false;
      this.sash1.group.visible = true; this.sash2.group.visible = true; // pontas da faixa da cintura balançando
      // geometrias compartilhadas por todos os lutadores (torso/head geram hi/lo só quando lidos)
      this.geo = G.BODY._geo || (G.BODY._geo = {
        torso: G.BODY.torso({}), head: G.BODY.head({}),
        armL: G.BODY.arm('L', {}), armR: G.BODY.arm('R', {}),
        legL: G.BODY.leg('L', {}), legR: G.BODY.leg('R', {}),
      });
      root.updateMatrixWorld(true);
      this.skel = new T.Skeleton(JN.map((n) => j[n]));
      this.mats.shorts = new T.MeshStandardMaterial({ color: o.pants, roughness: 0.85, metalness: 0 });
      // altura de cada parte do corpo na pose de montagem, para recortar as roupas
      const wy = (n) => j[n].getWorldPosition(new T.Vector3()).y - root.position.y;
      this.clothY = { waist: (wy('hips') + wy('spine')) / 2 + 0.03, chest: wy('chest') + 0.08, knee: wy('shinL'), foot: wy('footL'), elbow: wy('foreL'), wrist: wy('handL') };
      { // frente da barriga na altura do cinto (para fivela e aventais)
        const P = this.geo.torso.lo.attributes.position; let fz = 0.12;
        for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - this.clothY.waist) < 0.03) fz = Math.max(fz, Math.abs(P.getZ(i)));
        this.clothY.frontZ = fz + 0.035;
      }
      this.style = o.style || 'earth';
      this.clothMats = {
        robe: new T.MeshStandardMaterial({ color: o.robe, roughness: 0.9, metalness: 0, side: T.DoubleSide }),
        pants: new T.MeshStandardMaterial({ color: o.pants, roughness: 0.95, metalness: 0, side: T.DoubleSide }),
        trim: new T.MeshStandardMaterial({ color: o.trim, roughness: 0.6, metalness: 0, side: T.DoubleSide }),
      };
      addGear(this, this.style, this.clothY);
      for (const k in this.clothMats) this.mats['c_' + k] = this.clothMats[k];
      this.eyeMats = [new T.MeshStandardMaterial({ color: 0xeeeae4, roughness: 0.35 }), new T.MeshStandardMaterial({ color: o.eye || 0x3b2a1c, roughness: 0.3, emissive: o.eye || 0, emissiveIntensity: 0.9 })];
      this.body = { hi: null, lo: null };
      this._low = null; this.setLod(!!(G.Q && G.Q.low));
    }
    makeBody(lv) {
      // roupas
      const cache = G.BODY._cloth || (G.BODY._cloth = {});
      const ck = this.style + '_' + lv;
      const cl = cache[ck] || (cache[ck] = clothesFor(this.style, this.geo, lv, this.clothY));
      // desempenho: corpo + roupas usam o mesmo esqueleto, então viram UMA malha com um grupo por material
      // (~7 chamadas de desenho por lutador em vez de ~13). A geometria juntada é compartilhada por estilo.
      const mc = G.BODY._merged || (G.BODY._merged = {});
      let mg = mc[ck];
      if (mg === undefined) {
        const parts = [];
        for (const k in this.geo) parts.push({ g: this.geo[k][lv], s: k === 'torso' ? ['skin', 'shorts'] : k === 'head' ? ['skin', 'eye0', 'eye1'] : 'skin' });
        for (const k in cl) for (const g of cl[k]) parts.push({ g, s: 'c_' + k });
        try { mg = mc[ck] = mergeSkinned(parts); } catch (e) { console.warn('corpo não juntado', e); mg = mc[ck] = null; }
      }
      const slot = (s) => (s === 'eye0' ? this.eyeMats[0] : s === 'eye1' ? this.eyeMats[1] : s === 'skin' ? this.mats.skin : s === 'shorts' ? this.mats.shorts : this.clothMats[s.slice(2)]);
      const list = [];
      const put = (g, mt) => {
        const m = new T.SkinnedMesh(g, mt);
        m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
        this.root.add(m); m.bind(this.skel);
        list.push(m);
      };
      if (mg) put(mg.geo, mg.slots.map(slot));
      else {
        for (const k in this.geo) { const g = this.geo[k][lv]; g.userData.keep = true; put(g, k === 'torso' ? [this.mats.skin, this.mats.shorts] : k === 'head' ? [this.mats.skin, ...this.eyeMats] : this.mats.skin); }
        for (const k in cl) for (const g of cl[k]) put(g, this.clothMats[k]);
      }
      if (this.meshes) this.meshes.push(...list);
      return list;
    }
    setLod(low) {
      if (!this.body) return;
      this._low = low;
      const want = low ? 'lo' : 'hi';
      if (!this.body[want]) this.body[want] = this.makeBody(want);
      for (const lv of ['hi', 'lo']) if (this.body[lv]) for (const m of this.body[lv]) m.visible = lv === want;
    }

    setPose(p) {
      const j = this.j;
      for (let i = 0; i < JN.length; i++) {
        const n = JN[i], r = p[n], g = j[n];
        if (r) g.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
        else g.rotation.set(0, 0, 0);
      }
      const ro = p.root;
      j.hips.position.set(ro ? ro[0] : 0, HIP_Y + (ro ? ro[1] : 0), ro ? ro[2] : 0);
    }

    // pés plantados: ajusta altura do quadril para o pé mais baixo tocar o chão
    groundLock(w) {
      if (w <= 0.001) return;
      this.root.updateMatrixWorld(true);
      const a = this.j.footL.getWorldPosition(this._v).y;
      const b = this.j.footR.getWorldPosition(this._v2).y;
      const low = Math.min(a, b) - this.root.position.y;
      this.j.hips.position.y -= (low - 0.065) * w;
    }

    secondary(dt, wind) {
      const j = this.j, f = this.fl;
      if (this.body) { const low = !!(G.Q && G.Q.low); if (low !== this._low) this.setLod(low); }
      const lx = j.legL.rotation.x, rx = j.legR.rotation.x;
      const tf = Math.min(0, lx, rx) * 0.95 - 0.04, tb = Math.max(0, lx, rx) * 0.9 + 0.04;
      const tl = Math.max(0, j.legL.rotation.z) * 0.9 + 0.05, tr = Math.min(0, j.legR.rotation.z) * 0.9 - 0.05;
      const k = 260, d = 16;
      f.vf += ((tf - f.f) * k - f.vf * d) * dt; f.f += f.vf * dt;
      f.vb += ((tb - f.b) * k - f.vb * d) * dt; f.b += f.vb * dt;
      f.vl += ((tl - f.l) * k - f.vl * d) * dt; f.l += f.vl * dt;
      f.vr += ((tr - f.r) * k - f.vr * d) * dt; f.r += f.vr * dt;
      this.flapF.rotation.x = f.f; this.flapB.rotation.x = f.b;
      if (this.apronF) this.apronF.rotation.x = f.f * 1.1; if (this.apronB) this.apronB.rotation.x = f.b * 1.1;
      if (this.scarfL) { const w = Math.sin(performance.now() / 260); this.scarfL.rotation.x = 0.35 + f.b * 0.8 + w * 0.12; this.scarfR.rotation.x = 0.3 + f.b * 0.8 - w * 0.1; }
      this.flapL.rotation.z = f.l; this.flapR.rotation.z = f.r;
      this.root.updateMatrixWorld(true);
      this.hairChain.update(this.headAnchor.getWorldPosition(this._v), dt, wind);
      if (this.longHair) {
        this.j.chest.getWorldPosition(this._hc[0]); this._hc[0].y += 0.12;
        this.j.spine.getWorldPosition(this._hc[1]); this._hc[1].y += 0.05;
        this.j.neck.getWorldPosition(this._hc[2]); this._hc[2].y += 0.02;
        for (const h of this.longHair) h.ch.update(h.an.getWorldPosition(this._v), dt, wind);
      }
      const sa = this.sashAnchor.getWorldPosition(this._v);
      this.sash1.update(sa, dt, wind);
      this._v2.copy(sa).add(G.right(this.root.rotation.y).multiplyScalar(-0.07));
      this.sash2.update(this._v2, dt, wind);
    }

    resetChains() { this.hairChain.reset(); this.sash1.reset(); this.sash2.reset(); if (this.longHair) for (const h of this.longHair) h.ch.reset(); }

    setVisible(v) { this.root.visible = v; this.fxGroup.visible = v; }

    // deixa o boneco translúcido (fumaça: invisível, corpo de fumaça, clones). a = 1 volta ao normal
    setFade(a) {
      const tr = a < 0.99;
      if (!tr && !this._faded) return;
      this._faded = tr;
      const fix = (m) => {
        if (!m.material) return;
        const ms = Array.isArray(m.material) ? m.material : [m.material];
        for (const mm of ms) {
          if (mm.transparent !== tr) { mm.transparent = tr; mm.needsUpdate = true; }
          mm.opacity = tr ? a : 1; mm.depthWrite = !tr;
        }
      };
      this.root.traverse(fix); this.fxGroup.traverse(fix);
    }

    tint(color, amt) {
      for (const k in this.mats) this.mats[k].emissive.setHex(color), (this.mats[k].emissiveIntensity = amt);
    }

    jointPos(name, out) { return this.j[name].getWorldPosition(out || new T.Vector3()); }
  };
})();
