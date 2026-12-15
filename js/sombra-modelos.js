// SOMBRAS — MODELOS (G.SombraV): tudo o que a dobra de sombras cria. Corpo violeta quase preto com forma visível
// (luz suave + borda violeta), pontas que se desfazem em farrapos e olhos acesos de fenda.
// Convenções: frente = +Z, pés em y = 0, metros. Cada modelo é um THREE.Group (os materiais são compartilhados e nunca descartados).
// Peças orgânicas (lobo, guardião, elmos, estátuas...) vêm esculpidas de js/sombra-malhas.js; o resto é gerado aqui.
(function () {
  const T = THREE, V3 = T.Vector3;
  const low = () => !!(G.Q && G.Q.low);
  const keep = (g) => { g.userData.keep = true; return g; };
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const TIME = (G.FX && G.FX.time) || { value: 0 };
  const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; // sorteio com semente (o modelo sai sempre igual)

  // ======================================================================
  // SHADERS
  // ======================================================================
  const NOISE = `
  float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb(vec3 p){ return n3(p) * .62 + n3(p * 2.17 + 7.1) * .38; }
  `;
  const OUT = `
  vec3 tela(vec3 c){
  #ifdef TONE_MAPPING
    c = toneMapping(c);
  #endif
    return linearToOutputTexel(vec4(c, 1.)).rgb; }
  `;
  // corpo de sombra. aK = (desfazer 0..1, tom claro de armadura, oclusão, brilho próprio)
  // ARM: a malha é um tubo reto dobrado aqui mesmo numa curva de Bézier (tentáculos: mexer custa 3 vetores)
  const VS = `
  attribute vec4 aK; varying vec4 vK; varying vec3 vN, vW, vP;
  uniform float uT, uWob;
  #ifdef ARM
    attribute float aU; uniform vec3 p0, p1, p2, uB; uniform float uExt, uR;
  #endif
  void main(){
    vec3 p = position, n = normal; vK = aK; vP = position;
  #ifdef ARM
    float u = aU * uExt, i = 1. - u;
    vec3 c = p0 * i * i + p1 * 2. * i * u + p2 * u * u;
    vec3 tg = normalize((p1 - p0) * i + (p2 - p1) * u + vec3(1e-5));
    vec3 no = normalize(cross(uB, tg)), bi = cross(no, tg);
    float gr = uR * smoothstep(0., .25, uExt);
    c += (no * sin(uT * 5. - aU * 7.) + bi * cos(uT * 4.1 - aU * 6.)) * .09 * aU * (1. - aU * .6) * min(1., gr * 8.);
    p = c + (bi * position.x + no * position.y + tg * position.z) * gr;
    n = bi * normal.x + no * normal.y + tg * normal.z;
    vP = vec3(position.x, position.y, position.z * .3 + aU * 6.);
  #else
    float w = uWob * aK.x;
    p += vec3(sin(uT * 4.3 + position.z * 5. + position.y * 3.), cos(uT * 3.7 + position.x * 6. + position.z * 4.), sin(uT * 3.1 + position.y * 6.)) * w;
  #endif
  #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.)).xyz; n = mat3(instanceMatrix) * n;
  #endif
    vec4 w4 = modelMatrix * vec4(p, 1.); vW = w4.xyz; vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w4;
  }`;
  const FS = `
  varying vec4 vK; varying vec3 vN, vW, vP;
  uniform float uT, uD, uRim, uRimP, uSpec, uF, uA; uniform vec2 uE; uniform vec3 cA, cB, cM, cR, cE, cG;
  ${NOISE}${OUT}
  void main(){
    float d = max(vK.x, uD), ed = 0.;
    if (d > .004) {
      float nz = fb(vP * uF + vec3(0., -uT * .9, uT * .35));
      float c = nz + .08 - d * 1.12; if (c < 0.) discard;
      ed = smoothstep(uE.x, 0., c) * smoothstep(.02, .2, d);
    }
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW), S = vec3(.485, .809, .323);
    float nd = dot(N, S) * .5 + .5, f = 1. - clamp(dot(N, V), 0., 1.), ao = 1. - vK.z;
    vec3 base = mix(mix(cA, cB, nd * nd), cM * (.35 + .9 * nd * nd), vK.y);
    float ink = n3(vP * uF * .55 + vec3(uT * .12, -uT * .2, 0.));
    base *= .75 + .5 * ink; base *= mix(.25, 1., ao);
    float rim = pow(f, uRimP) * uRim * (.55 + .45 * N.y + .2) * mix(.45, 1., ao);
    float sp = pow(max(dot(reflect(-S, N), V), 0.), 22.) * uSpec * (.35 + vK.y) * ao;
    vec3 col = base + cR * rim + vec3(.8, .74, 1.) * sp + cE * ed * uE.y + cG * vK.w;
    gl_FragColor = vec4(tela(col), uA);
  }`;
  const C = (h) => new T.Color(h);
  const keepM = (m) => { m.userData.keep = true; m.userData.noLow = true; return m; };
  function shadowMat(o = {}) {
    return keepM(new T.ShaderMaterial({
      defines: o.arm ? { ARM: 1 } : {}, vertexShader: VS, fragmentShader: FS, side: o.side != null ? o.side : T.DoubleSide, transparent: !!o.transparent, depthWrite: o.dw !== false,
      uniforms: Object.assign({
        uT: TIME, uWob: { value: o.wob != null ? o.wob : 0.05 }, uD: { value: o.d || 0 }, uF: { value: o.f || 7 }, uA: { value: 1 }, uE: { value: new T.Vector2(o.ew || 0.09, o.ei != null ? o.ei : 0.6) },
        uRim: { value: o.rimI != null ? o.rimI : 0.85 }, uRimP: { value: o.rimP || 3.3 }, uSpec: { value: o.spec != null ? o.spec : 0.35 },
        cA: { value: C(o.a != null ? o.a : 0x07040d) }, cB: { value: C(o.b != null ? o.b : 0x2a1f44) }, cM: { value: C(o.m != null ? o.m : 0x4a3c70) },
        cR: { value: C(o.rim != null ? o.rim : 0x7c48ec) }, cE: { value: C(o.edge != null ? o.edge : 0xa060ff) }, cG: { value: C(o.glow != null ? o.glow : 0xc9a6ff) },
      }, o.u || {}),
    }));
  }
  const basic = (o) => keepM(new T.MeshBasicMaterial(o));
  const addM = (o) => basic(Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, o));
  const M = {
    dark: shadowMat(),
    dark2: shadowMat({ a: 0x0d0718, b: 0x35234f, spec: 0.5 }),
    steel: shadowMat({ a: 0x0c0914, b: 0x3a3052, m: 0x75689a, spec: 0.9, rim: 0x8658e8, rimI: 0.7 }), // armaduras
    rim: addM({ color: 0xd8c4ff, opacity: 0.95 }),
    eye: addM({ color: 0xc9a6ff }),
    eyeRed: addM({ color: 0xff3a5a }),
    glow: addM({ color: 0x8a4cff, opacity: 0.3 }),
    bone: shadowMat({ a: 0x4a3f58, b: 0xe6dcf4, m: 0xffffff, rim: 0x7a4cd0, rimI: 0.5, spec: 0.5 }),
    star: addM({ color: 0xffffff }),
  };

  // ======================================================================
  // GEOMETRIA: juntar peças, tubos afinados, malhas esculpidas
  // ======================================================================
  const GC = {}, geo = (k, fn) => { k += low() ? '_l' : ''; return GC[k] || (GC[k] = keep(fn())); }; // cada forma é feita uma vez só
  const mq = new T.Quaternion(), me = new T.Euler(), ms = new V3(), mp = new V3(), nm = new T.Matrix3(), tv = new V3(), tv2 = new V3(), tv3 = new V3(), tm = new T.Matrix4();
  // peça: geometria + posição/rotação/escala + k { d: desfazer, t: tom, o: oclusão, e: brilho } (números ou funções de (x,y,z))
  function P(g, p, r, s, k) {
    const m = new T.Matrix4();
    mp.set(...(p || [0, 0, 0])); mq.setFromEuler(me.set(...(r || [0, 0, 0]))); if (Array.isArray(s)) ms.set(...s); else ms.setScalar(s == null ? 1 : s);
    return { g, m: m.compose(mp, mq, ms), k: k || {} };
  }
  function join(parts) {
    let nv = 0, ni = 0;
    for (const q of parts) { const c = q.g.attributes.position.count; nv += c; ni += q.g.index ? q.g.index.count : c; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), ak = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    const val = (f, b) => (f == null ? b : typeof f === 'function' ? f(tv.x, tv.y, tv.z) : f);
    for (const q of parts) {
      const A = q.g.attributes, c = A.position.count, fl = q.m.determinant() < 0; nm.getNormalMatrix(q.m);
      for (let i = 0; i < c; i++) {
        tv.fromBufferAttribute(A.position, i).applyMatrix4(q.m); tv2.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize();
        const j = ov + i; pos[j * 3] = tv.x; pos[j * 3 + 1] = tv.y; pos[j * 3 + 2] = tv.z; nor[j * 3] = tv2.x; nor[j * 3 + 1] = tv2.y; nor[j * 3 + 2] = tv2.z;
        const K = A.aK;
        ak[j * 4] = Math.max(K ? K.getX(i) : 0, val(q.k.d, 0)); ak[j * 4 + 1] = val(q.k.t, K ? K.getY(i) : 0); ak[j * 4 + 2] = Math.max(K ? K.getZ(i) : 0, val(q.k.o, 0)); ak[j * 4 + 3] = Math.max(K ? K.getW(i) : 0, val(q.k.e, 0));
      }
      const I = q.g.index, n = I ? I.count : c;
      for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; idx[oi++] = a + ov; idx[oi++] = (fl ? d : b) + ov; idx[oi++] = (fl ? b : d) + ov; }
      ov += c;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aK', new T.BufferAttribute(ak, 4)); g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius *= 1.15;
    return g;
  }
  // tubo afinado por pontos. o: n anéis, m lados, fx/fy achatamento, d/t/e/oc função de u (0 raiz .. 1 ponta), tw torção, up direção do lado fy
  function tube(pts, rad, o = {}) {
    const n = o.n || 10, m = o.m || 6, cv = new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new V3(...p))), false, 'centripetal');
    const pos = [], ak = [], idx = [], aU = [], t = new V3(), t0 = new V3(), N = new V3(...(o.up || [0, 1, 0.01])), B = new V3(), p = new V3(), q = new T.Quaternion();
    const R = typeof rad === 'function' ? rad : (u) => { const x = u * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(x)); return rad[i] + (rad[i + 1] - rad[i]) * (x - i); };
    const f = (g, u, b) => (g == null ? b : typeof g === 'function' ? g(u) : g);
    for (let i = 0; i <= n; i++) {
      const u = i / n; cv.getPoint(u, p); cv.getTangent(u, t);
      if (i) { q.setFromUnitVectors(t0, t); N.applyQuaternion(q); }
      N.addScaledVector(t, -N.dot(t)).normalize(); B.crossVectors(t, N); t0.copy(t);
      const r = Math.max(0.0004, R(u)), tw = (o.tw || 0) * u;
      for (let j = 0; j < m; j++) {
        const a = (j / m) * Math.PI * 2 + tw, ca = Math.cos(a) * r * f(o.fx, u, 1), sa = Math.sin(a) * r * f(o.fy, u, 1);
        pos.push(p.x + B.x * ca + N.x * sa, p.y + B.y * ca + N.y * sa, p.z + B.z * ca + N.z * sa);
        ak.push(f(o.d, u, 0), f(o.t, u, 0), f(o.oc, u, 0), f(o.e, u, 0)); aU.push(u);
        if (i < n) { const a0 = i * m + j, a1 = i * m + ((j + 1) % m); idx.push(a0, a1, a0 + m, a1, a1 + m, a0 + m); }
      }
    }
    if (!o.open) for (const e of [0, n]) { // tampas
      const c = pos.length / 3, u = e / n; cv.getPoint(u, p); pos.push(p.x, p.y, p.z); ak.push(f(o.d, u, 0), f(o.t, u, 0), f(o.oc, u, 0), f(o.e, u, 0)); aU.push(u);
      for (let j = 0; j < m; j++) { const a = e * m + j, b = e * m + ((j + 1) % m); if (e) idx.push(a, b, c); else idx.push(b, a, c); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(ak, 4)); g.setIndex(idx); g.computeVertexNormals();
    if (o.keepU) g.userData.aU = aU;
    return g;
  }
  const SPH = keep(new T.SphereGeometry(1, 14, 10)), SPHLO = keep(new T.SphereGeometry(1, 9, 7)), BOX = keep(new T.BoxGeometry(1, 1, 1));
  const ell = (p, s, k, r) => P(low() ? SPHLO : SPH, p, r || [0, 0, 0], s, k);
  // malha esculpida (js/sombra-malhas.js, formato explicado lá). Sem o arquivo carregado sai uma bolinha no lugar, para nada quebrar
  const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  function baked(name) {
    const k = '#' + name, D = G.SombraMalhas && G.SombraMalhas[name]; if (GC[k]) return GC[k];
    if (!D) return join([P(SPHLO, 0, 0, 0.12)]);
    const b = bytes(D.p), o = bytes(D.o), q = bytes(D.i), c = o.length, pos = new Float32Array(c * 3), K = new Float32Array(c * 4), I = [];
    for (let i = 0; i < c * 3; i++) { const j = (i >> 1) * 3; pos[i] = (((i & 1 ? (b[j + 1] >> 4) | (b[j + 2] << 4) : b[j] | ((b[j + 1] & 15) << 8)) - 2048) * D.s) / 2047; }
    for (let i = 0; i < c; i++) K[i * 4 + 2] = o[i] / 255;
    for (let i = 0, hi = 0; i < q.length; ) { let v = 0, sh = 0, x; do { x = q[i++]; v |= (x & 127) << sh; sh += 7; } while (x & 128); I.push(v ? hi - v : hi++); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aK', new T.BufferAttribute(K, 4)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere();
    return (GC[k] = keep(g));
  }
  // assenta um olho na pele de uma malha: raio que vem de fora (direção out) até o alvo; devolve a entrada pronta para eyeSet
  const sitC = {};
  function sit(g, key, at, out, s, roll, o) {
    const O = new V3(...out).normalize(), k = key + at + out; let h = sitC[k];
    if (h == null) {
      const A = new V3(), B = new V3(), Cc = new V3(), p = g.attributes.position, I = g.index, hit = new V3(), ray = new T.Ray(new V3(...at).addScaledVector(O, 2), O.clone().negate()); let best = 1e9;
      for (let i = 0; i < I.count; i += 3) { A.fromBufferAttribute(p, I.getX(i)); B.fromBufferAttribute(p, I.getX(i + 1)); Cc.fromBufferAttribute(p, I.getX(i + 2)); if (ray.intersectTriangle(A, B, Cc, false, hit)) best = Math.min(best, hit.distanceTo(ray.origin)); }
      h = sitC[k] = best > 1e8 ? 0 : 2 - best;
    }
    const q = new V3(...at).addScaledVector(O, h + s * 0.02);
    return Object.assign({ p: q.toArray(), r: [Math.atan2(-O.y, O.z), Math.asin(O.x), roll || 0], s }, o);
  }
  const mesh = (g, m, par) => { const o = new T.Mesh(g, m || M.dark); if (par) par.add(o); return o; };
  const piv = (par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); return g; };

  // ======================================================================
  // OLHOS E BOCAS: um desenho de shader por cartão; todos os olhos de um modelo saem numa chamada só
  // aE = (aberto, olhar x, olhar y, tipo: 0 olho, 1 boca dentada, 2 olho que fechado ainda mostra a costura), aS = (semente, vermelho 0..1, piscar, brilho)
  // ======================================================================
  const EYEQ = (() => { // cartão levemente abaulado
    const g = new T.PlaneGeometry(2.6, 2, 8, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.3, y = p.getY(i); p.setZ(i, 0.22 * (1 - x * x) * (1 - y * y * 0.6)); }
    return g;
  })();
  const eyeMat = keepM(new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uT: TIME },
    vertexShader: `attribute vec4 aE, aS; varying vec4 vE, vS; varying vec2 q;
    void main(){ vE = aE; vS = aS; q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec4 vE, vS; varying vec2 q; uniform float uT;
    ${NOISE}${OUT}
    void main(){
      float sd = vS.x, aa = fwidth(q.x) * 1.2 + .004;
      float o = clamp(vE.x, 0., 1.2);
      if (vE.w > .5 && vE.w < 1.5) { // boca: sorriso largo de dentes que se encaixam
        float x = q.x / 1.22, e = 1. - x * x; if (e <= 0.) discard;
        float yc = (x * x - .38) * .62, h = o * .56 * pow(e, .62) * (1. + .05 * sin(uT * 2. + sd * 9.)) + .012;
        float y = q.y - yc, n = 8.5, t1 = abs(fract(x * n + .25) - .5) * 2., t2 = abs(fract(x * n + .75) - .5) * 2.;
        float bl = mix(.5, 1.12, pow(e, .5));
        float up = h - 2. * h * .58 * bl * pow(t1, .8), dn = -h + 2. * h * .58 * bl * pow(t2, .8);
        float inm = smoothstep(aa, -aa, abs(y) - h), tU = smoothstep(-aa, aa, y - up), tD = smoothstep(-aa, aa, dn - y), th = max(tU, tD) * inm;
        float lip = smoothstep(aa, -aa, abs(y) - h - .07 - .05 * n3(vec3(x * 9., uT, sd)));
        vec3 tc = mix(vec3(.30, .24, .42), vec3(.93, .88, 1.), clamp(abs(y) / h * .8 + .25, 0., 1.)); tc = mix(tc, vec3(.95, .55, .62), vS.y * .4);
        vec3 c = mix(vec3(.10, .02, .17) * (1. - abs(y) / h), tc, th);
        float vis = smoothstep(.0, .12, o), gl = exp(-max(0., abs(y) - h) * 9.) * .35 * e * vis;
        vec3 gc = mix(vec3(.45, .2, .95), vec3(1., .1, .2), vS.y);
        float a = lip * vis; gl_FragColor = vec4(mix(vec3(.012, .006, .022), c, inm) * a + gc * gl * (1. - inm), a); return;
      }
      float bt = uT * (.17 + .1 * fract(sd * 7.3)) + sd * 5., bk = fract(bt); // piscada de vez em quando
      o *= mix(1., smoothstep(0., .035, abs(bk - .5)), vS.z);
      vec2 p = q; p.y += p.x * .1; float x = p.x, e = max(0., 1. - x * x);
      float yt = .62 * o * pow(e, .75) * (1. + .22 * x), yb = -.46 * o * pow(e, .85);
      float dt = yt - p.y, db = p.y - yb, di = min(dt, db); float ins = smoothstep(-aa, aa, di) * step(abs(x), 1.);
      float ss = floor(uT * .55 + sd * 11.); vec2 lk = vE.yz + (vec2(h3(vec3(ss, sd, 1.)), h3(vec3(ss, sd, 2.))) - .5) * vec2(.5, .35);
      vec2 ic = clamp(lk, -1., 1.) * vec2(.4, .16); vec2 r = p - ic; float d = length(r), an = atan(r.y, r.x);
      vec3 sA = mix(vec3(.82, .74, 1.), vec3(.42, .02, .05), vS.y), sB = mix(vec3(.30, .12, .62), vec3(.10, .0, .02), vS.y);
      vec3 iA = mix(vec3(.50, .16, 1.), vec3(1., .10, .12), vS.y), iB = mix(vec3(.95, .72, 1.), vec3(1., .72, .30), vS.y);
      vec3 c = mix(sA, sB, clamp(abs(x) * .95 + smoothstep(.22, 0., dt) * .45 + smoothstep(.1, 0., db) * .2, 0., 1.));
      float ri = .42, st = .5 + .5 * sin(an * 26. + sin(an * 9.) * 2.);
      vec3 ir = mix(iB, iA, smoothstep(.05, .34, d)) * (.72 + .5 * st * smoothstep(.1, .3, d)); ir = mix(ir, iA * .12, smoothstep(ri - .08, ri, d));
      c = mix(c, ir, smoothstep(ri + aa, ri - aa, d));
      float sl = abs(r.x) / .105 + pow(abs(r.y) / .37, 1.7); c = mix(c, vec3(.008, .0, .015), smoothstep(1. + aa * 8., 1. - aa * 8., sl));
      c += vec3(1.) * smoothstep(.085 + aa, .085 - aa, length(r - vec2(-.15, .15))) * .9;
      float bd = .13 * smoothstep(1.28, .6, abs(x)) + .012; // pálpebra preta, mais grossa em cima
      float lid = smoothstep(aa, -aa, max(p.y - yt - bd * 1.5, yb - p.y - bd)) * smoothstep(1.26, 1.18, abs(x));
      float seam = smoothstep(.04, .0, abs(p.y - (yt + yb) * .5)) * (1. - smoothstep(.0, .12, o)) * smoothstep(1.05, .6, abs(x));
      float vis = vE.w > 1.5 ? 1. : smoothstep(.0, .1, o);
      float dO = max(max(p.y - yt, yb - p.y), 0.) + max(0., abs(x) - .9); float hl = exp(-dO * 5.5) * .55 * min(1., o * 1.5) * smoothstep(1.3, .95, abs(x)) * smoothstep(1., .7, abs(q.y));
      vec3 gc = mix(vec3(.46, .2, 1.), vec3(1., .08, .16), vS.y);
      float a = max(lid, ins) * vis; vec3 col = mix(vec3(.010, .005, .02) + gc * seam, c * vS.w, ins);
      gl_FragColor = vec4(col * a + gc * hl * vis * (1. - ins) * .9, a);
    }`,
  }));
  // lista: [{ p:[x,y,z], r:[rx,ry,rz], s, k: tipo, red, o: aberto, bl: piscar }]
  function eyeSet(list, par) {
    const n = list.length, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(EYEQ.attributes.position.array, 3)); g.setIndex(new T.BufferAttribute(EYEQ.index.array, 1));
    const aE = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), aS = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('aE', aE); g.setAttribute('aS', aS); g.boundingSphere = new T.Sphere(new V3(), 2);
    const im = new T.InstancedMesh(g, eyeMat, n); im.eyes = [];
    list.forEach((q, i) => {
      const o = new T.Object3D(); o.position.set(...q.p); if (q.r) o.rotation.set(...q.r); const s = q.s; o.scale.set(s, s * (q.sy || 1), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      aE.setXYZW(i, q.o != null ? q.o : 1, 0, 0, q.k || 0); aS.setXYZW(i, q.seed != null ? q.seed : (i * 0.377 + s * 3.1) % 1, q.red ? 1 : 0, q.k === 1 ? 0 : q.bl != null ? q.bl : 1, q.br || 1.15);
      const e = { i, size: s, position: o.position, obj: o, base: q.o != null ? q.o : 1 };
      e.open = (k) => { aE.setX(i, k); aE.needsUpdate = true; };
      e.look = (x, y) => { aE.setY(i, x); aE.setZ(i, y); aE.needsUpdate = true; };
      e.place = () => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.instanceMatrix.needsUpdate = true; };
      im.eyes.push(e);
    });
    im.computeBoundingSphere(); im.setOpen = (k) => { for (let i = 0; i < n; i++) aE.setX(i, k * im.eyes[i].base); aE.needsUpdate = true; };
    im.renderOrder = 2; if (par) par.add(im);
    return im;
  }
  function mkEye(size = 0.3, o = {}) {
    const g = new T.Group(), s = eyeSet([{ p: [0, 0, 0], s: size / 2, red: o.red, k: o.seam ? 2 : 0, seed: Math.random() }], g), e = s.eyes[0];
    Object.assign(g.userData, { open: e.open, look: e.look, set: s });
    return g;
  }

  // ======================================================================
  // SOMBRA VIVA: mancha de borda rasgada cheia de olhos e sorrisos (no chão ou em pé como parede)
  // ======================================================================
  const liveMat = (wall) => keepM(new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    defines: wall ? { WALL: 1 } : {}, uniforms: { uT: TIME, uO: { value: 1 }, uS: { value: Math.random() * 50 }, uL: { value: 0 }, uAsp: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform float uT, uO, uS, uL, uAsp;
    ${NOISE}${OUT}
    void main(){
      float t = uT * .7 + uS, m; vec2 p = q;
    #ifdef WALL
      vec2 a = vec2(p.x * uAsp * 1.6, 0.); float y = (p.y + 1.) * .5;
      float ton = pow(n3(vec3(a.x * 2.2, y * 1.4 - t * .9, uS + 3.)), 1.6) * .46 + n3(vec3(a.x * 5., y * 3. - t * 1.3, uS)) * .12;
      float top = uO * (.60 + ton) * (1. - .42 * p.x * p.x);
      float sd = (1. - abs(p.x)) * uAsp * .5 - .16 * n3(vec3(y * 5. - t, p.x * 2., uS)) * (.5 + y);
      m = min(top - y, sd);
    #else
      float r = length(p), an = atan(p.y, p.x); vec2 u = p / max(r, 1e-4);
      float ton = pow(n3(vec3(u * 3.4, t * .5)), 2.2) * .62 + n3(vec3(u * 8., t * .9)) * .10;
      m = uO * (.56 + ton) - r;
    #endif
      float aa = fwidth(m) + .003; if (m < -.02) discard;
      float al = smoothstep(-aa, aa, m);
      vec2 w = p * 2.4 + vec2(n3(vec3(p * 3., t * .3)), n3(vec3(p * 3. + 9., t * .3))) * 1.3;
      float ink = fb(vec3(w * 1.5, t * .25)), vein = smoothstep(.10, .0, abs(ink - .5)) * .5;
      vec3 c = mix(vec3(.010, .005, .020), vec3(.075, .035, .15), smoothstep(.35, .8, ink)) + vec3(.12, .05, .28) * vein * .55;
      float ed = smoothstep(.10, .0, m), ed2 = smoothstep(.022, .0, m);
      c += vec3(.23, .09, .55) * ed * .55 + vec3(.62, .36, 1.) * ed2 * .75;
      al *= mix(.97, .55, uL); c *= mix(1., .6, uL);
      gl_FragColor = vec4(tela(c) * al, al);
    }`,
  }));
  // espalha olhos (e sorrisos) sem encostar um no outro
  function scatter(R, n, grins, seed, inside, sMin = 0.1, sMax = 0.24) {
    const rd = rng(seed), out = [];
    const put = (s, k, tries = 60) => { for (let i = 0; i < tries; i++) { const x = rd() * 2 - 1, y = rd() * 2 - 1; if (!inside(x, y, s)) continue; let ok = true; for (const o of out) if (Math.hypot((x - o.x) / 1.15, (y - o.y) / 0.85) < (o.s + s) * 1.02) { ok = false; break; } if (ok) { out.push({ x, y, s, k, rot: (rd() - 0.5) * 0.5, seed: rd() }); return; } } };
    for (let i = 0; i < grins; i++) put(i ? 0.24 : 0.36, 1, 200);
    for (let i = 0; i < n; i++) put(sMin + (sMax - sMin) * Math.pow(1 - i / n, 1.6), 0);
    return out;
  }
  let wSeed = 11;
  function mkWatcher(R = 2) {
    const g = new T.Group(), mt = liveMat(false), gm = geo('wq', () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    const m = mesh(gm, mt, g); m.scale.setScalar(R * 1.32); m.position.y = 0.03; m.renderOrder = 1;
    const L = scatter(R, low() ? 7 : 12, R > 1.4 ? 2 : 1, (wSeed += 17), (x, y, s) => Math.hypot(x, y) + s * 0.6 < 0.82);
    const es = eyeSet(L.map((o) => ({ p: [o.x * R, 0.035, o.y * R], r: [-Math.PI / 2, 0, Math.PI + o.rot], s: o.s * R, k: o.k, seed: o.seed })), g);
    const U = g.userData; U.eyes = es.eyes; U.mat = mt;
    U.setOpen = (k) => { mt.uniforms.uO.value = G.E.out(clamp(k * 1.5)); for (let i = 0; i < es.eyes.length; i++) es.eyes[i].open(sm(0.3 + (i % 5) * 0.08, 0.62 + (i % 5) * 0.09, k)); };
    U.update = () => {};
    return g;
  }
  function mkWatcherWall(w = 4, h = 3) {
    const g = new T.Group(), U = g.userData, gm = geo('wwq', () => new T.PlaneGeometry(2, 2).translate(0, 1, 0)), mats = [];
    for (let i = low() ? 0 : 1; i >= 0; i--) { const mt = liveMat(true), m = mesh(gm, mt, g); mt.uniforms.uAsp.value = w / h; mt.uniforms.uL.value = i; m.scale.set(w / 2 * (1 + i * 0.12), h / 2 * (1.12 + i * 0.14), 1); m.position.z = -0.16 * i; m.renderOrder = 1 - i; mats.push(mt); }
    const asp = w / h;
    const L = scatter(1, low() ? 7 : 12, w > 2.5 ? 2 : 1, (wSeed += 17), (x, y, s) => Math.abs(x) * asp + s < 0.86 * asp && y - s * 0.7 > -0.92 && y + s * 0.8 < 0.30 - 0.5 * x * x, 0.08, 0.2);
    const es = eyeSet(L.map((o) => ({ p: [(o.x * w) / 2, ((o.y + 1) / 2) * h, 0.03], r: [0, 0, o.rot], s: (o.s * h) / 2 * 1.2, k: o.k, seed: o.seed })), g);
    U.eyes = es.eyes; U.setOpen = (k) => { for (const m of mats) m.uniforms.uO.value = G.E.out(clamp(k * 1.5)); for (let i = 0; i < es.eyes.length; i++) es.eyes[i].open(sm(0.3 + (i % 5) * 0.08, 0.62 + (i % 5) * 0.09, k)); }; U.update = () => {};
    return g;
  }

  // ======================================================================
  // BRAÇO DE SOMBRA: tentáculo afinado que a placa de vídeo dobra sozinha; com lâmina de foice e olhos ao longo
  // ======================================================================
  function armGeo(n, blade) {
    return geo('arm' + n + (blade ? 'b' : ''), () => {
      const m = low() ? 6 : 8, pos = [], u = [], ak = [], idx = [];
      const R = (v) => (blade ? 1.25 - 0.8 * v : (1.3 - 1.28 * Math.pow(v, 1.5)));
      for (let i = 0; i <= n; i++) { const v = i / n; for (let j = 0; j < m; j++) { const a = (j / m) * 6.2832, r = R(v) * (1 + 0.13 * Math.sin(v * 26 + a * 2) + 0.1 * Math.sin(v * 11 + a)); pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); u.push(v); ak.push(0.32 * sm(0.14, 0, v), 0, 0.25 * (0.5 + 0.5 * Math.sin(v * 26 + a * 2)), 0); if (i < n) { const b = i * m + j, c = i * m + ((j + 1) % m); idx.push(b, c, b + m, c, c + m, b + m); } } }
      if (blade) { // foice: plano (x fino, y alto) curvando para baixo, fio aceso
        const prof = [[-0.2, 0.5, -0.5], [0.9, 1.1, -1.0], [2.4, 1.5, -0.9], [4.2, 1.35, -0.15], [6.0, 0.5, 0.15], [7.6, -0.9, -0.95]], st = pos.length / 3; // [z, dorso y, fio y]
        prof.forEach(([z, a, b], i) => { const mid = (a + b) / 2, th = 0.34 * (1 - i / 5.2); for (const [x, y, e] of [[0, a, 0.15], [th, mid, 0], [0, b, 1], [-th, mid, 0]]) { pos.push(x, y, z); u.push(1); ak.push(0, 0.5, 0, e * 0.9); } if (i < 5) for (let k = 0; k < 4; k++) { const p = st + i * 4 + k, q = st + i * 4 + ((k + 1) % 4); idx.push(p, p + 4, q, q, p + 4, q + 4); } });
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(u, 1)); g.setAttribute('aK', new T.Float32BufferAttribute(ak, 4)); g.setIndex(idx);
      // normais no tubo reto
      const f = new Float32Array(pos); for (let i = 0; i < u.length; i++) f[i * 3 + 2] += u[i] * 12; const t = new T.BufferGeometry(); t.setAttribute('position', new T.BufferAttribute(f, 3)); t.setIndex(idx); t.computeVertexNormals(); g.setAttribute('normal', t.attributes.normal);
      return g;
    });
  }
  function mkArm(o = {}) {
    const n = low() ? Math.min(12, o.n || 12) : o.n || 18, r = o.r || 0.13, g = new T.Group(), ne = o.eyes ? (typeof o.eyes === 'number' ? o.eyes : low() ? 2 : 4) : 0;
    const u = { p0: { value: new V3() }, p1: { value: new V3(0, 1, 0) }, p2: { value: new V3(0, 1, 1) }, uB: { value: new V3(1, 0, 0) }, uExt: { value: 1 }, uR: { value: r } };
    const mt = shadowMat({ arm: 1, u, f: 2.4, rimI: 1.1 }), m = mesh(armGeo(n, !!o.blade), mt, g); m.frustumCulled = false;
    const L = []; for (let i = 0; i < ne; i++) L.push({ p: [0, 0, 0], s: r * (1.15 - i * 0.13), seed: (i * 0.31 + 0.1) % 1 });
    const es = ne ? eyeSet(L, g) : null; if (es) es.frustumCulled = false;
    const B = u.uB.value, t = new V3(), no = new V3(), c = new V3();
    g.userData.setCurve = (p0, p1, p2, ext = 1) => {
      u.p0.value.copy(p0); u.p1.value.copy(p1); u.p2.value.copy(p2); u.uExt.value = ext; m.visible = ext > 0.01; if (es) es.visible = ext > 0.2;
      B.subVectors(p1, p0).cross(t.subVectors(p2, p1)); if (B.lengthSq() < 1e-6) { B.set(1, 0, 0); t.subVectors(p2, p0); if (Math.abs(t.x) > t.length() * 0.9) B.set(0, 0, 1); } B.normalize();
      if (!es || ext <= 0.2) return;
      for (let i = 0; i < ne; i++) {
        const a = 0.2 + (0.62 * i) / Math.max(1, ne - 0.5), v = a * ext, w = 1 - v, e = es.eyes[i];
        c.copy(p0).multiplyScalar(w * w).addScaledVector(p1, 2 * w * v).addScaledVector(p2, v * v);
        t.subVectors(p1, p0).multiplyScalar(w).addScaledVector(p2, v).addScaledVector(p1, -v).normalize(); no.crossVectors(B, t).normalize();
        const ang = (i % 2 ? 2.5 : 0.6) + i * 0.35, rr = r * (o.blade ? 1.25 - 0.8 * a : 1.3 - 1.28 * Math.pow(a, 1.5));
        tv.copy(B).multiplyScalar(Math.cos(ang)).addScaledVector(no, Math.sin(ang)); // para fora da pele
        e.obj.position.copy(c).addScaledVector(tv, rr * 0.98); tv2.crossVectors(tv, t).normalize(); tm.makeBasis(t, tv2.crossVectors(tv, t), tv); e.obj.quaternion.setFromRotationMatrix(tm); e.place();
      }
    };
    g.userData.setCurve(u.p0.value.clone(), u.p1.value.clone(), u.p2.value.clone(), 1);
    g.userData.mat = mt;
    return g;
  }

  // ======================================================================
  // LOBO
  // ======================================================================
  // mecha de sombra: chama achatada que se desfaz na ponta
  const lock = (a, b, c, r, o = {}) => tube([a, b, c], (u) => r * Math.sin(Math.PI * Math.min(1, 0.28 + u * 0.72)) * (1 - u * 0.55), Object.assign({ n: 6, m: 5, fx: 0.42, d: (u) => sm(0.25, 1, u) * 0.85 }, o));
  function mkHound(s = 1) {
    const g = new T.Group(), b = new T.Group(); g.add(b);
    mesh(geo('hBody', () => {
      const L = [P(baked('loboCorpo'))], rd = rng(7), N = low() ? 12 : 26;
      for (let i = 0; i < N; i++) { // juba eriçada para trás
        const u = i / N, sg = i % 2 ? 1 : -1, z = 0.5 - u * 0.8, x = sg * (0.015 + rd() * 0.1) * (1 - u * 0.4), y = 0.95 - u * 0.16 - Math.abs(x) * 0.55, l = 0.26 * (1 - u * 0.5) * (0.75 + rd() * 0.6);
        L.push(P(lock([x * 0.6, y - 0.07, z], [x * 1.2, y + l * 0.42, z - l * 0.5], [x * 1.9, y + l * 0.5 + rd() * 0.06, z - l * 1.5], 0.052 * (1 - u * 0.3), { fx: 0.3 })));
      }
      for (let i = 0; i < (low() ? 5 : 10); i++) { const a = i * 2.4, q = 0.035 * Math.sqrt(i / 3), x = Math.cos(a) * q, y = Math.sin(a) * q; L.push(P(lock([x * 0.6, 0.77 + y * 0.6, -0.44], [x * 2.2, 0.8 + y * 2.4, -0.74], [x * 3.4 + 0.03, 0.56 + y * 4 + rd() * 0.16, -1.08 - rd() * 0.26], 0.062, { n: 8, fx: 0.5 }))); }
      return join(L);
    }), M.dark, b);
    const head = piv(b, 0, 0.95, 0.56), jaw = piv(head, 0, -0.045, 0.05);
    mesh(baked('loboCabeca'), M.dark, head);
    mesh(baked('loboBoca'), M.dark, jaw);
    jaw.rotation.x = 0.12;
    eyeSet([1, -1].map((x) => sit(baked('loboCabeca'), 'lc', [0.07 * x, 0.05, 0.125], [0.72 * x, 0.2, 0.62], 0.046, 0.4 * x, { bl: 0.6, br: 1.5 })), head);
    eyeSet([sit(baked('loboCorpo'), 'lb', [0.05, 0.79, 0.29], [1, 0.15, 0.1], 0.062, 0.25), sit(baked('loboCorpo'), 'lb', [0.05, 0.7, 0.12], [1, 0, -0.1], 0.036, -0.2), sit(baked('loboCorpo'), 'lb', [-0.05, 0.76, 0.24], [-1, 0.1, 0.1], 0.054, -0.2)], b);
    const legs = [[0.12, 0.34], [-0.12, 0.34], [0.12, -0.34], [-0.12, -0.34]].map(([x, z], i) => { const p = piv(b, x, 0.62, z); const m = mesh(baked(i > 1 ? 'loboPataT' : 'loboPataF'), M.dark, p); if (x < 0) m.scale.x = -1; return p; });
    g.scale.setScalar(s);
    Object.assign(g.userData, { legs, head, jaw, b, jaw0: 0.12, update: (dt, t) => { head.rotation.z = Math.sin(t * 1.3) * 0.05; b.scale.y = 1 + Math.sin(t * 3) * 0.012; } });
    return g;
  }

  // ======================================================================
  // CORVO
  // ======================================================================
  // pena: lâmina chata com ponta
  const feather = (len, w, o = {}) => tube([[0, 0, 0], [len * 0.5, 0.0, o.bend ? o.bend * 0.4 : 0], [len, o.dy || 0, o.bend || 0]], (u) => w * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.8)) + 0.001, { n: 4, m: 4, fy: 0.12, up: o.up || [0, 1, 0], d: (u) => sm(0.55, 1, u) * (o.d != null ? o.d : 0.6), t: o.t || 0 });
  const wingGeo = (key, sc, nF) => geo(key, () => { // asa aberta em +X: osso em cima, penas primárias em leque
    const L = [P(tube([[0, 0, 0], [0.16 * sc, 0.05 * sc, 0.05 * sc], [0.34 * sc, 0.02 * sc, 0.03 * sc], [0.5 * sc, 0, -0.02 * sc]], [0.03 * sc, 0.028 * sc, 0.02 * sc, 0.008 * sc], { n: 6, m: 6 }))];
    for (let i = 0; i < nF; i++) { const u = i / (nF - 1), x = (0.06 + 0.42 * u) * sc, a = 1.45 - 1.25 * u * u, l = (0.2 + 0.26 * Math.sin(u * 2.2)) * sc; L.push(P(feather(l, 0.045 * sc * (9 / nF) ** 0.5, { bend: -0.05 * sc, t: (i % 2) * 0.12 }), [x, 0.012 * sc - u * 0.01, 0.02 * sc * (1 - u)], [0, a, 0])); if (i < nF - 2) L.push(P(feather(l * 0.45, 0.04 * sc, { d: 0.1, t: 0.2 }), [x, 0.03 * sc - u * 0.01, 0.03 * sc * (1 - u)], [0, a, 0])); }
    return join(L);
  });
  function mkBird() {
    const g = new T.Group(), U = g.userData;
    mesh(geo('bBody', () => join([P(baked('corvo')),
      P(tube([[0, 0.045, 0.2], [0, 0.04, 0.27], [0, 0.005, 0.315]], [0.026, 0.02, 0.002], { n: 5, m: 5, t: 0.5 })),
      ...[-2, -1, 0, 1, 2].map((i) => P(feather(0.26, 0.04, { t: (i & 1) * 0.15 }), [i * 0.012, 0.004, -0.12], [0, Math.PI / 2 + i * 0.16, 0]))])), M.dark, g);
    eyeSet([1, -1].map((x) => sit(baked('corvo'), 'cv', [0.01 * x, 0.056, 0.185], [1 * x, 0.2, 0.35], 0.022, 0.15 * x, { red: true, bl: 0.3, br: 1.5 })), g);
    for (const s of [1, -1]) { const p = piv(g, 0.045 * s, 0.03, 0.04), m = mesh(wingGeo('bWing', 1, low() ? 6 : 9), M.dark, p); m.scale.x = s; U[s > 0 ? 'wL' : 'wR'] = p; }
    U.update = (dt, t) => { const f = Math.sin(t * 9) * 0.5; U.wL.rotation.z = f; U.wR.rotation.z = -f; };
    return g;
  }

  // ======================================================================
  // SOLDADOS DAS SOMBRAS
  // ======================================================================
  const swordGeo = () => geo('sword', () => { // espada que continua o braço (para baixo), guarda em asa
    const bl = new T.CylinderGeometry(1, 1, 1, 4, 4); const p = bl.attributes.position; for (let i = 0; i < p.count; i++) { const u = 0.5 - p.getY(i), w = u > 0.97 ? 0.02 : 1 - u * 0.35; p.setXYZ(i, p.getX(i) * 0.012 * w, -0.64 - u * 0.95, p.getZ(i) * 0.055 * w); } bl.computeVertexNormals();
    return join([P(bl, 0, 0, 1, { t: 0.7, e: (x, y, z) => (Math.abs(z) > 0.03 ? 0.6 : 0.04) }), P(tube([[0, -0.6, -0.15], [0, -0.66, 0], [0, -0.6, 0.15]], [0.006, 0.026, 0.006], { n: 6, m: 5, t: 0.6 })), P(tube([[0, -0.44, 0], [0, -0.64, 0]], [0.018, 0.018], { n: 2, m: 6, t: 0.3 }))]);
  });
  const capeGeo = () => geo('cape', () => { // capa rasgada: pano curvo que se desfaz embaixo
    const g = new T.PlaneGeometry(1, 1, 10, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = 0.5 - p.getY(i), w = 0.44 + u * 0.34; p.setXYZ(i, x * w, -u * 1.22, -0.03 - 0.1 * u + Math.abs(x) * Math.abs(x) * 0.34 * (1 - u * 0.4) + Math.sin(x * 19) * 0.022 * u); }
    g.computeVertexNormals(); return join([P(g, 0, 0, 1, { d: (x, y) => sm(-0.62, -1.24, y) * 0.8, t: 0.1 })]);
  });
  // sombra do próprio usuário: cabeça lisa com cabelo comprido e chifres (o corpo enfaixado é esculpido)
  const shadeHead = () => join([ell([0, 0.0, 0.005], [0.085, 0.125, 0.1]), ell([0, -0.06, 0.03], [0.062, 0.07, 0.075]),
    ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const a = i * 0.5, S = Math.sin(a), Cs = Math.cos(a); return P(lock([S * 0.05, 0.1, -0.02 - Cs * 0.045], [S * 0.125, -0.08, -0.03 - Cs * 0.11], [S * 0.15, -0.56 + Math.abs(i) * 0.05, -0.05 - Cs * 0.13], 0.05, { n: 9, fx: 1, fy: 0.45 })); }),
    ...[-2, -1, 0, 1, 2].map((i) => P(lock([i * 0.02, 0.12, 0.03], [i * 0.036, 0.105, 0.105], [i * 0.042, 0.035 - (i & 1) * 0.02, 0.115], 0.026, { fy: 0.5, d: 0 }))),
    ...[-1, 1].map((x) => P(tube([[0.05 * x, 0.09, 0.05], [0.115 * x, 0.16, 0.06], [0.14 * x, 0.27, 0.02], [0.1 * x, 0.37, -0.02]], (u) => 0.025 * Math.pow(1 - u, 0.6) + 0.001, { n: 10, m: 6, t: (u) => 0.2 + 0.4 * u })))]);
  const plumeGeo = () => geo('plume', () => join(Array.from({ length: low() ? 4 : 8 }, (_, i) => { const x = ((i % 3) - 1) * 0.02, k = i / 8; return P(lock([x, 0.17 - k * 0.04, -0.04 - k * 0.05], [x * 2.4, 0.3 - k * 0.2, -0.22 - k * 0.04], [x * 3.6, 0.02 - k * 0.28, -0.42 - (i % 2) * 0.06], 0.05, { n: 8 })); })));
  const bowGeo = () => geo('bow', () => join([ // arco na mão esquerda: curva para a frente quando o braço aponta para o alvo
    P(tube([[0, -0.4, 0.62], [0, -0.5, 0.56], [0, -0.66, 0.34], [0, -0.645, 0.1], [0, -0.62, 0], [0, -0.645, -0.1], [0, -0.66, -0.34], [0, -0.5, -0.56], [0, -0.4, -0.62]], (u) => 0.006 + 0.022 * Math.sin(Math.PI * u), { n: 22, m: 5, t: 0.55 })),
    P(tube([[0, -0.4, 0.62], [0, -0.4, 0], [0, -0.4, -0.62]], [0.0035, 0.0035], { n: 2, m: 3, e: 0.8 })),
    ...[-1, 1].map((x) => P(tube([[0, -0.6, 0.3 * x], [0, -0.74, 0.36 * x], [0, -0.8, 0.5 * x]], [0.02, 0.012, 0.001], { n: 4, m: 4, t: 0.5 })))]));
  const maceGeo = () => geo('mace', () => join([P(tube([[0, -0.42, 0.02], [0, -1.5, 0.02]], [0.028, 0.034], { n: 4, m: 6, t: 0.3 })), P(new T.IcosahedronGeometry(0.17, 1), [0, -1.62, 0.02], 0, [1, 1.15, 1], { t: 0.35 }),
    ...Array.from({ length: 11 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4, v = new V3(r * Math.cos(a), y, r * Math.sin(a)); return P(tube([v.clone().multiplyScalar(0.13).add(new V3(0, -1.62, 0.02)), v.clone().multiplyScalar(0.32).add(new V3(0, -1.62, 0.02))], [0.05, 0.001], { n: 2, m: 5, t: (u) => 0.4 + 0.4 * u })); })]));
  const shieldGeo = () => geo('shield', () => { // escudo pontudo com espinho central
    const g = new T.PlaneGeometry(1, 1, 8, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, v = 0.5 - p.getY(i), w = 0.27 * (v < 0.45 ? 1 - 0.12 * Math.cos(v * 7) : Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.45) / 0.55, 2)))); p.setXYZ(i, 0.1 - 0.07 * x * x - (v > 0.9 ? 0.03 : 0), -0.12 - v * 0.86 - (Math.abs(x) < 0.3 ? 0 : -0.05 * (v < 0.1 ? 1 : 0)), x * w); }
    g.computeVertexNormals(); return join([P(g, [0.02, 0, 0.02], 0, 1, { t: (x, y, z) => (Math.abs(z - 0.02) > 0.2 || Math.abs(z - 0.02) < 0.03 ? 0.75 : 0.28) }), P(tube([[0.1, -0.48, 0.02], [0.28, -0.5, 0.02]], [0.055, 0.001], { n: 3, m: 6, t: 0.7 }))]);
  });
  function mkSoldier(kind = 'knight') {
    const g = new T.Group(), U = g.userData, sh = kind === 'shade', mt = sh ? M.dark : M.steel, L = sh ? 'Liso' : '';
    mesh(baked('torso' + L), mt, g);
    U.head = piv(g, 0, 1.74, 0); mesh(sh ? geo('shH', shadeHead) : baked('elmo_' + kind), mt, U.head);
    if (kind === 'general' || kind === 'guard') mesh(plumeGeo(), M.dark, U.head);
    const ez = { archer: [-0.02, 0.098], shade: [0.0, 0.108], guard: [0.01, 0.112] }[kind] || [0.012, 0.118];
    eyeSet([1, -1].map((s) => ({ p: [0.042 * s, ez[0], ez[1]], r: [0, 0.3 * s, 0.3 * s], s: 0.034, red: kind === 'general' || kind === 'giant', bl: 0, br: 1.7 })), U.head);
    const limb = (n, x, y) => { const p = piv(g, x, y, 0), m = mesh(baked(n), mt, p); if (x < 0) m.scale.x = -1; return p; };
    U.armL = limb('braco' + L, 0.3, 1.5); U.armR = limb('braco' + L, -0.3, 1.5); U.legL = limb(sh ? 'pernaLisa' : 'perna', 0.11, 0.9); U.legR = limb(sh ? 'pernaLisa' : 'perna', -0.11, 0.9);
    if (!sh) { U.cape = piv(g, 0, 1.5, -0.13); mesh(capeGeo(), M.dark2, U.cape); U.cape.rotation.x = 0.12; } else U.cape = null;
    if (kind === 'knight' || kind === 'general' || kind === 'guard') mesh(swordGeo(), M.steel, U.armR);
    if (kind === 'guard') mesh(shieldGeo(), M.steel, U.armL);
    if (kind === 'archer') mesh(bowGeo(), M.steel, U.armL);
    if (kind === 'giant') mesh(maceGeo(), M.steel, U.armR);
    U.update = (dt, t) => { if (U.cape) U.cape.rotation.z = Math.sin(t * 1.7) * 0.03; };
    return g;
  }

  // ======================================================================
  // SERPENTE
  // ======================================================================
  // cabeça com maxilar e mandíbula em pivôs (repouso = 0; abrir: jawU.rotation.x negativo, jawL.rotation.x positivo, ou userData.open(k))
  function mkSerpentHead() {
    const g = new T.Group(), U = g.userData;
    mesh(baked('serpCabeca'), M.dark, g);
    U.jawU = piv(g, 0, 0.05, 0.14); mesh(baked('serpMaxila'), M.dark, U.jawU);
    U.jawL = piv(g, 0, -0.09, 0.1); mesh(baked('serpMandibula'), M.dark, U.jawL);
    mesh(geo('serpL', () => join([P(tube([[0, 0, 0.1], [0, 0.02, 0.36], [0, -0.03, 0.56]], [0.035, 0.026, 0.02], { n: 6, m: 5, t: 0.7, e: 0.12 })), ...[-1, 1].map((x) => P(tube([[0, -0.03, 0.55], [0.03 * x, -0.02, 0.66], [0.07 * x, 0.02, 0.74]], [0.016, 0.011, 0.001], { n: 4, m: 4, t: 0.7, e: 0.12 })))])), M.dark, U.jawL);
    eyeSet([1, -1].flatMap((s) => [{ p: [0.205 * s, 0.135, 0.185], r: [-0.1, 0.85 * s, 0.35 * s], s: 0.076, red: true, bl: 0.3, br: 1.4 }, sit(baked('serpCabeca'), 'sc', [0.1 * s, 0, -0.05], [1 * s, 0.25, 0.25], 0.045, 0.3 * s, { red: true })]), g);
    U.open = (k) => { U.jawU.rotation.x = -0.5 * k; U.jawL.rotation.x = 0.62 * k; }; U.open(0.25);
    return g;
  }
  // anel do corpo: escamas do ventre, espinhos no dorso e nas laterais. Raio 0.42 na base até 0.18 na ponta (como a serpente de antes)
  function mkSerpentSeg(i = 0, n = 16) {
    const g = new T.Group(), u = i / Math.max(1, n - 1), v = i % 2;
    const m = mesh(geo('serpS' + v, () => {
      const b = new T.SphereGeometry(1, low() ? 10 : 14, low() ? 7 : 9), p = b.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(x, y), r = 1 + 0.07 * Math.cos(a * 3) + (Math.abs(a) > 2.2 ? 0.05 * Math.sin(z * 9) : 0.03 * Math.cos(a * 8) * Math.cos(z * 5)); p.setXYZ(k, x * r, y * r * 0.94, z * 1.28); }
      b.computeVertexNormals(); const L = [P(b, 0, 0, 1, { t: (x, y) => (y < -0.55 ? 0.5 : 0) })];
      const sp = (a, l, w) => { const s = Math.sin(a), c = Math.cos(a); L.push(P(tube([[s * 0.8, c * 0.78, 0.25], [s * (1 + l * 0.55), c * (0.95 + l * 0.55), -0.15], [s * (1 + l * 0.85), c * (0.95 + l * 0.85), -0.25 - l]], [w, w * 0.6, 0.004], { n: 5, m: 5, fx: 0.5, up: [s, c, 0], t: (u2) => 0.4 * u2 }))); };
      sp(0, v ? 0.75 : 0.5, 0.26); if (v) { sp(1.15, 0.6, 0.17); sp(-1.15, 0.6, 0.17); }
      return join(L);
    }), M.dark, g);
    m.scale.setScalar(0.42 - 0.24 * u); g.userData.r = 0.42 - 0.24 * u;
    if (i % 5 === 2 && !low()) eyeSet([1, -1].map((s) => ({ p: [0.97 * s * m.scale.x, 0.12 * m.scale.x, 0.1], r: [0, 1.5 * s, 0.2], s: 0.3 * m.scale.x })), g);
    return g;
  }

  // ======================================================================
  // BOCARRA
  // ======================================================================
  function mkMaw(R = 1.7) {
    const g = new T.Group(), U = g.userData, n = low() ? 9 : 13; U.fangs = [];
    const fg = geo('fang', () => join([P(tube([[0, -0.2, 0], [0, 0.7, -0.14], [0, 1.6, -0.02], [0, 2.45, 0.42]], (u) => 0.4 * Math.pow(1 - u, 0.75) + 0.004, { n: 10, m: 7, fy: 0.5, up: [0, 0, 1], t: (u) => sm(0.35, 0.8, u) * 0.9 }))]));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, p = piv(g, Math.sin(a) * R, 0, Math.cos(a) * R); p.rotation.order = 'YXZ'; p.rotation.y = a + Math.PI; const m = mesh(fg, M.dark, p); m.scale.set(R / 1.7, R / 1.7 * (i % 2 ? 0.86 : 1), R / 1.7); U.fangs.push(p); }
    const lip = mesh(geo('mlip', () => { // anel de gengiva que sai do chão
      const t = new T.TorusGeometry(1.06, 0.15, low() ? 6 : 8, low() ? 30 : 52).rotateX(-Math.PI / 2), q = t.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), v = 1 + 0.06 * Math.sin(a * 13) + 0.04 * Math.sin(a * 29 + 1); q.setXYZ(i, (x / r) * (1.06 + (r - 1.06) * 1.3 * v), y * 1.1 * v + 0.03, (z / r) * (1.06 + (r - 1.06) * 1.3 * v)); }
      t.computeVertexNormals(); return join([P(t, 0, 0, 1, { d: (x, y, z) => 0.5 * sm(1.14, 1.27, Math.hypot(x, z)) })]);
    }), M.dark, g); lip.scale.setScalar(R);
    const L = []; for (let i = 0; i < (low() ? 5 : 8); i++) { const a = (i / 8) * 6.2832 + 0.24; L.push({ p: [Math.sin(a) * R * 1.17, 0.17 * R, Math.cos(a) * R * 1.17], r: [-Math.atan(0.9 * Math.cos(a)), Math.asin(Math.sin(a) * 0.743), (i % 3 - 1) * 0.3], s: 0.16 + (i % 3) * 0.04 }); }
    const es = eyeSet(L, g); U.eyes = es.eyes;
    U.close = (k) => { for (const f of U.fangs) f.rotation.x = -0.12 + 0.72 * k * k; }; U.close(0); U.update = () => {};
    return g;
  }

  // ======================================================================
  // BURACO NEGRO
  // ======================================================================
  const premul = (fs, u, o = {}) => keepM(new T.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: Object.assign({ uT: TIME }, u), vertexShader: 'varying vec2 q; varying vec3 vN, vV; void main(){ q = uv * 2. - 1.; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec2 q; varying vec3 vN, vV; uniform float uT;\n${NOISE}${OUT}${fs}` }, o)));
  const holeM = {
    core: basic({ color: 0x010002 }), ball: keep(new T.SphereGeometry(1, 32, 22)),
    halo: premul('void main(){ float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); float a = smoothstep(0., .75, f) * .55; gl_FragColor = vec4(vec3(.16, .06, .38) * pow(1. - f, 2.) * f * 2.2, a); }', {}, { side: T.FrontSide }),
    ring: premul(`void main(){ float r = length(q) * 2.6, a = atan(q.y, q.x); float dop = .62 + .38 * cos(a - .6);
      float ph = exp(-pow((r - 1.03) * 26., 2.)) * 1.5; float arc = smoothstep(1.02, 1.12, r) * exp(-(r - 1.1) * 4.2) * smoothstep(.12, .75, abs(q.y) / max(length(q), 1e-3));
      float sw = .6 + .4 * sin(a * 9. + r * 14. - uT * 5.); vec3 hot = mix(vec3(1., .86, .62), vec3(.62, .34, 1.), smoothstep(1.05, 1.7, r));
      gl_FragColor = vec4((vec3(1., .95, .9) * ph + hot * arc * sw * .8) * dop, 0.) * step(.97, r); }`),
    disk: (dir) => premul(`void main(){ float r = length(q) * 2.7, a = atan(q.y, q.x); float k = (r - 1.22) / 1.48; if (k < 0. || k > 1.) discard;
      float s = a * ${dir > 0 ? '2.' : '3.'} + ${dir > 0 ? '' : '-'}7. / (r * .8 + .25); float st = n3(vec3(cos(s) * 2.4, sin(s) * 2.4, r * 7.)) * .6 + n3(vec3(cos(a) * 3., sin(a) * 3., r * 16.)) * .4;
      float d = smoothstep(.0, .07, k) * pow(1. - k, 1.35) * (.35 + 1.3 * st * st);
      vec3 c = mix(vec3(1.5, 1.15, .75), vec3(1., .42, .16), smoothstep(0., .3, k)); c = mix(c, vec3(.48, .16, 1.), smoothstep(.22, .7, k));
      gl_FragColor = vec4(c * d * ${dir > 0 ? '1.25' : '.6'}, d * ${dir > 0 ? '.75' : '.35'}); }`),
  };
  holeM.d1 = holeM.disk(1); holeM.d2 = holeM.disk(-1);
  function mkHole(s = 1) {
    const g = new T.Group(), i = new T.Group(), U = g.userData, q = geo('hq', () => new T.PlaneGeometry(2, 2)); i.scale.setScalar(s); g.add(i);
    U.core = mesh(holeM.ball, holeM.core, i);
    U.halo = mesh(SPH, holeM.halo, i); U.halo.scale.setScalar(1.8);
    U.ring = new T.Group(); i.add(U.ring); const r = mesh(q, holeM.ring, U.ring); r.scale.setScalar(2.6); r.renderOrder = 3;
    const tilt = (m, sc) => { const p = mesh(q, m, i); p.rotation.x = -Math.PI / 2 + 0.35; p.scale.setScalar(sc); return p; };
    U.disk = new T.Group(); U.disk.rotation.x = -Math.PI / 2 + 0.35; i.add(U.disk); mesh(q, holeM.d1, U.disk).scale.setScalar(2.7); U.disk.children[0].renderOrder = 2;
    U.disk2 = new T.Group(); U.disk2.rotation.x = -Math.PI / 2 + 0.35; i.add(U.disk2); mesh(q, holeM.d2, U.disk2).scale.setScalar(2.7); U.disk2.scale.setScalar(1.25);
    return g;
  }

  // ======================================================================
  // GUARDIÃO: fera-ave de crista chifruda que flutua atrás do ombro do dono, presa a ele por uma cauda de fumaça
  // ======================================================================
  function mkGuardian() {
    const g = new T.Group(), U = g.userData;
    const body = (U.body = piv(g, 0, 0.62, 0));
    mesh(geo('gTail', () => { // cauda de fumaça: um miolo e mechas torcidas em volta
      const L = [P(tube([[0, 0.02, -0.005], [0.03, -0.18, -0.05], [-0.03, -0.4, -0.06], [0, -0.62, 0]], [0.098, 0.082, 0.04, 0.003], { n: 14, m: 8, d: (u) => 0.42 * sm(0.5, 1, u) }))], n = low() ? 4 : 9;
      for (let i = 0; i < n; i++) { const a = i * 2.4, c = Math.cos(a), q = Math.sin(a), l = 0.34 + (i % 3) * 0.12; L.push(P(lock([c * 0.075, 0.06, q * 0.06], [c * 0.13 + q * 0.04, -l * 0.5, q * 0.11 - 0.04], [c * 0.05 - q * 0.07, -l - 0.04, q * 0.05 - 0.05], 0.05, { n: 7, fx: 0.5 }))); }
      return join(L);
    }), M.dark, body);
    mesh(baked('guardaCorpo'), M.dark, body);
    const head = (U.head = piv(body, 0, 0.52, 0.1));
    mesh(baked('guardaCabeca'), M.dark, head);
    U.beakU = piv(head, 0, 0.04, 0.12); U.beakL = piv(head, 0, 0, 0.1);
    mesh(baked('guardaBicoC'), M.dark2, U.beakU); mesh(baked('guardaBicoB'), M.dark2, U.beakL);
    U.eyes = eyeSet([1, -1].map((s) => sit(baked('guardaCabeca'), 'gc', [0.066 * s, 0.072, 0.09], [0.72 * s, 0.12, 0.68], 0.046, 0.45 * s, { red: true, bl: 0.3, br: 1.6 })), head);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', a = (U['arm' + n] = piv(body, 0.3 * s, 0.36, 0)), f = (U['fore' + n] = piv(a, 0.02 * s, -0.34, 0)); a.rotation.order = f.rotation.order = 'YXZ';
      const m1 = mesh(baked('guardaBraco'), M.dark, a), m2 = mesh(baked('guardaGarra'), M.dark, f);
      m1.scale.x = m2.scale.x = s;
    }
    // poses: ângulos [braçoL x,y,z, antebraçoL x,y,z, braçoR..., antebraçoR..., corpo x,y, bico]
    const POSE = { idle: [-0.35, 0, 0.55, -1.0, 0, 0, -0.35, 0, -0.55, -1.0, 0, 0, 0.1, 0, 0.12], guard: [-1.25, -0.5, 0.1, -0.5, -1.15, 0, -1.25, 0.5, -0.1, -0.5, 1.15, 0, 0.18, 0, 0.05], up: [-0.2, 0, 0.6, -0.9, 0, 0, -2.7, 0, -0.5, -0.7, 0, 0, -0.18, -0.5, 0.5], down: [0.2, 0, 0.6, -0.7, 0, 0, -0.7, 0.4, 0.3, -0.15, 0, 0, 0.45, 0.6, 0.6] };
    const J = [U.armL, U.foreL, U.armR, U.foreR], cur = POSE.idle.slice();
    const put = () => { for (let i = 0; i < 4; i++) J[i].rotation.set(cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2]); body.rotation.x = cur[12]; body.rotation.y = cur[13]; U.beakL.rotation.x = cur[14]; };
    const mix = (a, b, k) => { for (let i = 0; i < 15; i++) cur[i] = a[i] + (b[i] - a[i]) * k; };
    U.pose = (name, k = 1) => { if (name === 'strike') { if (k < 0.4) mix(POSE.idle, POSE.up, sm(0, 0.4, k)); else if (k < 0.62) mix(POSE.up, POSE.down, sm(0.4, 0.62, k)); else mix(POSE.down, POSE.idle, sm(0.62, 1, k)); } else mix(POSE.idle, POSE[name] || POSE.idle, sm(0, 1, k)); put(); };
    U.update = (dt, t) => { body.position.y = 0.62 + Math.sin(t * 1.8) * 0.03; head.rotation.y = Math.sin(t * 0.8) * 0.18; head.rotation.x = Math.sin(t * 1.1) * 0.06; };
    put();
    return g;
  }

  // ======================================================================
  // MONUMENTO DA PENITÊNCIA E CORRENTES
  // ======================================================================
  const canvasTex = (k, w, h, draw) => GC['tex' + k] || (GC['tex' + k] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })());
  // runas próprias: traços ligados numa grade 3x4
  function rune(x, px, py, s, rd) {
    x.beginPath(); let a = Math.floor(rd() * 3), b = 0; x.moveTo(px + a * s, py);
    const n = 3 + Math.floor(rd() * 3); for (let i = 0; i < n; i++) { if (rd() < 0.55) b = Math.min(3, b + 1 + Math.floor(rd() * 2)); else a = (a + 1 + Math.floor(rd() * 2)) % 3; x.lineTo(px + a * s, py + b * s); }
    x.stroke(); if (rd() < 0.5) { x.beginPath(); x.arc(px + s, py + s * (1 + rd() * 2), s * 0.35, 0, 6.3); x.stroke(); }
  }
  const glyphTex = () => canvasTex('gly', 256, 1024, (x, w, h) => {
    const rd = rng(91); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#e8d8ff'; x.shadowColor = '#8a4cff'; x.shadowBlur = 14; x.lineWidth = 5;
    for (let r = 0; r < 10; r++) { const y = 30 + r * 98; if (r === 2 || r === 3) continue; for (let c = 0; c < 3; c++) rune(x, 38 + c * 70, y, 17, rd); }
    x.lineWidth = 3; x.strokeRect(12, 10, w - 24, h - 20);
  });
  function mkMonument(H = 5) {
    const g = new T.Group(), U = g.userData, s = H / 5; g.scale.setScalar(1);
    const b = new T.Group(); b.scale.setScalar(s); g.add(b);
    mesh(geo('mon', () => {
      const st = new T.BoxGeometry(1, 1, 1, 6, 16, 3), p = st.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getY(i) + 0.5, x = p.getX(i), z = p.getZ(i), w = 1.5 - 0.42 * u; p.setXYZ(i, x * w, u * 5 - (u > 0.97 ? Math.abs(x + 0.12) * 1.1 : 0) - 0.1, z * (0.62 - 0.2 * u)); }
      st.computeVertexNormals(); const L = [P(st, 0, 0, 1, { t: 0.18 }), P(BOX, [0, 0.12, 0], 0, [2.3, 0.3, 1.5], { t: 0.1, o: 0.55 }), P(BOX, [0, 0.32, 0], 0, [1.9, 0.2, 1.1], { t: 0.14, o: 0.5 })];
      for (const q of [[1.32, 0.5, -1.15, 1], [-1.32, 0.5, 1.15, 1.04], ...(low() ? [] : [[1.2, -0.75, -2.2, 0.9], [-1.2, -0.75, 2.2, 0.92]])]) L.push(P(baked('penitente'), [q[0], 0, q[1]], [0, q[2], 0], q[3]));
      for (const q of low() ? [[0.42, 1.0, 2.9, 0.75]] : [[0.5, 1.02, 2.8, 0.78], [-0.46, 1.1, -2.9, 0.66], [0.04, 1.28, 3.3, 0.55]]) L.push(P(baked('mao'), [q[0], -0.02, q[1]], [0, q[2], 0], q[3]));
      return join(L);
    }), M.dark, b);
    const gm = addM({ map: glyphTex(), color: 0xb48cff, opacity: 0.5 }); const pl = mesh(geo('monq', () => new T.PlaneGeometry(0.95, 4.1)), gm, b); pl.position.set(0, 2.55, 0.275); pl.rotation.x = -0.043;
    const e = mkEye(0.95, { seam: true }); e.position.set(0, 3.42, 0.28); b.add(e); e.userData.open(0); U.eye = e;
    U.glyphs = gm; U.setGlow = (k) => { gm.opacity = 0.12 + 0.88 * k; }; U.setGlow(0.4);
    U.anchors = [[0.72, 3.9, 0], [-0.72, 3.9, 0], [0.85, 1.6, 0], [-0.85, 1.6, 0]].map((a) => new V3(...a).multiplyScalar(s)); U.update = () => {};
    return g;
  }
  function mkChain(n = 18) {
    if (low()) n = Math.ceil(n * 0.6);
    const g = new T.Group(), lk = geo('link', () => join([P(new T.TorusGeometry(0.062, 0.02, 5, 9), 0, 0, [0.72, 1.25, 1], { t: 0.45 })])), im = new T.InstancedMesh(lk, M.dark, n); im.frustumCulled = false; g.add(im);
    const o = new T.Object3D(), p = new V3(), q = new V3(), Y = new V3(0, 1, 0);
    g.userData.setEnds = (a, b, sag = 0.3) => {
      const L = a.distanceTo(b) * (1 + sag * 0.25), sc = Math.max(0.3, L / n / 0.115);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, v = u + 0.01; p.lerpVectors(a, b, u); p.y -= 4 * u * (1 - u) * sag; q.lerpVectors(a, b, v); q.y -= 4 * v * (1 - v) * sag; o.position.copy(p); o.quaternion.setFromUnitVectors(Y, q.sub(p).normalize()); if (i % 2) o.rotateY(Math.PI / 2); o.scale.set(Math.min(sc, 1.5), sc, Math.min(sc, 1.5)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
      im.instanceMatrix.needsUpdate = true;
    };
    g.userData.setEnds(new V3(-1, 1, 0), new V3(1, 1, 0), 0.3);
    return g;
  }

  // ======================================================================
  // JARDIM DAS SOMBRAS (domínio incompleto)
  // ======================================================================
  function mkGarden(R = 17) {
    const g = new T.Group(), U = g.userData, NR = low() ? 3 : 6;
    const rip = []; for (let i = 0; i < NR; i++) rip.push(new V3(0, 0, -99));
    const fm = keepM(new T.ShaderMaterial({
      defines: { NR }, uniforms: { uT: TIME, uO: { value: 1 }, uR: { value: R }, rp: { value: rip } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'varying vec3 vW, vP; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW, vP; uniform float uT, uO, uR; uniform vec3 rp[NR];
      ${NOISE}${OUT}
      void main(){
        vec2 p = vP.xz; float r = length(p); vec2 u = p / max(r, .01);
        float lim = uO * uR * (1. - .10 * n3(vec3(u * 4., uT * .2)) - .05 * n3(vec3(u * 13., uT * .3))); float m = lim - r; if (m < 0.) discard;
        vec2 gr = (vec2(n3(vec3(p * .9, uT * .35)), n3(vec3(p * .9 + 31., uT * .35))) - .5) * .17 + (vec2(n3(vec3(p * 3.1, uT * .6)), n3(vec3(p * 3.1 + 17., uT * .6))) - .5) * .07;
        for (int i = 0; i < NR; i++) { vec2 d = p - rp[i].xy; float l = length(d), ag = uT - rp[i].z; if (ag > 4.) continue; float x = l - ag * 4.2; gr += d / max(l, .05) * sin(x * 5.5) * exp(-abs(x) * 1.5) * exp(-ag * 1.1) * .55; }
        vec3 N = normalize(vec3(gr.x, 1., gr.y)), V = normalize(cameraPosition - vW), Rr = reflect(-V, N);
        float f = pow(1. - max(dot(N, V), 0.), 3.);
        vec3 c = mix(vec3(.006, .003, .014), vec3(.018, .008, .040), n3(vec3(p * .35 + gr * 2., uT * .1)));
        c += vec3(.045, .022, .11) * f * (.5 + .5 * Rr.y);
        float mo = max(dot(Rr, normalize(vec3(.35, .55, .76))), 0.), mo2 = max(dot(Rr, normalize(vec3(-.6, .4, -.5))), 0.); c += vec3(.62, .42, 1.) * (pow(mo, 420.) * .5 + pow(mo2, 260.) * .2);
        float dr = fb(vec3(p * .55 + gr, uT * .12)); c += vec3(.10, .04, .26) * smoothstep(.68, .95, dr) * .35; // luzes afogadas
        c += vec3(.55, .3, 1.) * (smoothstep(.5, 0., m) * .55 + smoothstep(.08, .0, m) * .8);
        gl_FragColor = vec4(tela(c), .965);
      }`,
    }));
    const fl = mesh(keep(new T.CircleGeometry(R, low() ? 32 : 64).rotateX(-Math.PI / 2)), fm, g); fl.position.y = 0.045; fl.renderOrder = 0;
    const rb = new T.Group(), rk = 'gard' + R; g.add(rb);
    mesh(geo(rk, () => {
      const L = [], rd = rng(5), n = low() ? 12 : 24;
      for (let i = 0; i < n; i++) { // costelas da barreira que nunca foi terminada
        const a = (i / n) * 6.2832 + (rd() - 0.5) * 0.16, h = [6.4, 3.2, 5.2, 2.2, 7.2, 4.2][i % 6] * (0.85 + rd() * 0.3), q = (x, y, z) => new V3(Math.sin(a) * (R - x) + Math.cos(a) * z, y, Math.cos(a) * (R - x) - Math.sin(a) * z), tw = (rd() - 0.5) * 1.4;
        const end = h > 4.8 ? 3.6 : 1.4;
        L.push(P(tube([q(-0.1, -0.4, 0), q(-0.35, h * 0.4, tw * 0.3), q(0.4, h * 0.8, tw * 0.7), q(end, h * 1.02, tw)], (u) => 0.42 * (1 - u * 0.82) * (h / 6) ** 0.4, { n: 12, m: 6, fx: 0.6, up: [Math.sin(a), 0, Math.cos(a)], d: (u) => sm(0.72, 1, u) * 0.7, t: 0.12 })));
        if (h > 4) for (let k = 1; k < 4; k++) { const b = q(-0.1 + k * 0.12, h * 0.2 * k, 0), c = q(0.9, h * 0.2 * k + 0.5, (k % 2 ? 1 : -1) * 0.9); L.push(P(tube([b, b.clone().lerp(c, 0.6).add(new V3(0, 0.12, 0)), c], [0.13, 0.08, 0.004], { n: 4, m: 5, t: 0.12 }))); }
      }
      for (let i = 0; i < (low() ? 6 : 12); i++) { // cacos da parede preta, rasgados em cima, com céu aberto entre eles
        const a = (i / 12) * 6.2832 * (low() ? 2 : 1) + (rd() - 0.5) * 0.3, w = 0.1 + rd() * 0.13, h = 2 + rd() * 4.2, pg = new T.PlaneGeometry(1, 1, 8, 4), p = pg.attributes.position, J = []; for (let k = 0; k < 9; k++) J.push(h * (0.35 + 0.65 * rd()) * (1 - 0.55 * Math.pow(Math.abs(k / 4 - 1), 2)));
        for (let k = 0; k < p.count; k++) { const x = p.getX(k) * 2, u = p.getY(k) + 0.5, c = k % 9, top = u * J[c], b = a + x * w * (1 - u * 0.25), r = R - 0.05 - 0.34 * Math.pow(top / 2.6, 2) + (c % 2) * 0.12; p.setXYZ(k, Math.sin(b) * r, top - 0.1, Math.cos(b) * r); }
        pg.computeVertexNormals(); L.push(P(pg, 0, 0, 1, { t: 0.1, e: (x, y) => 0.1 * sm(h * 0.6, h, y) }));
      }
      for (let i = 0; i < (low() ? 3 : 6); i++) { // colunas de vértebras afogadas
        const a = i * 1.05 + 0.5, r = R * (0.62 + rd() * 0.2), x = Math.sin(a) * r, z = Math.cos(a) * r, n2 = 4 + Math.floor(rd() * 5), lx = (rd() - 0.5) * 0.12, lz = (rd() - 0.5) * 0.12;
        for (let k = 0; k < n2; k++) { const y = k * 0.36, sc = 0.34 - k * 0.018, c = [x + lx * k * k * 0.5, y, z + lz * k * k * 0.5], ry = a + k * 0.12; L.push(P(SPHLO, c, [0, ry, 0], [sc, sc * 0.55, sc * 0.85], { t: 0.3 })); for (const [bx, bz, l] of [[1, -0.2, 0.75], [-1, -0.2, 0.75], [0, -1, 0.95]]) { const d = new V3(bx, 0, bz).normalize().applyAxisAngle(new V3(0, 1, 0), ry); L.push(P(tube([c, [c[0] + d.x * l * 0.45, y + 0.02, c[2] + d.z * l * 0.45], [c[0] + d.x * l * 0.8, y - 0.16, c[2] + d.z * l * 0.8]], [0.12, 0.08, 0.005], { n: 3, m: 4, t: 0.35 }))); } }
        for (let k = 0; k < 3; k++) { const b = a + k * 2.1, l = 1.4 + rd() * 1.4; L.push(P(tube([[x, 0.15, z], [x + Math.sin(b) * l * 0.5, 0.28, z + Math.cos(b) * l * 0.5], [x + Math.sin(b + 0.4) * l, -0.1, z + Math.cos(b + 0.4) * l]], [0.16, 0.1, 0.03], { n: 6, m: 5 }))); }
      }
      return join(L);
    }), M.dark, rb);
    const rd = rng(23), L = []; for (let i = 0; i < (low() ? 7 : 16); i++) { const a = i * 2.4, r = R * (0.2 + 0.62 * Math.sqrt((i + 0.5) / 16)); L.push({ p: [Math.sin(a) * r, 0.055, Math.cos(a) * r], r: [-Math.PI / 2, 0, Math.PI + (rd() - 0.5)], s: 0.35 + rd() * 0.55, seed: rd(), d: r / R }); }
    const es = eyeSet(L, g); U.eyes = es.eyes; let ni = 0;
    U.setOpen = (k) => { fm.uniforms.uO.value = G.E.out(clamp(k / 0.7)); rb.scale.y = Math.max(0.001, sm(0.45, 1, k)); rb.visible = k > 0.45; es.eyes.forEach((e, i) => e.open(sm(0.45 + L[i].d * 0.3, 0.65 + L[i].d * 0.35, k))); };
    U.ripple = (x, z) => { rip[ni].set(x, z, TIME.value); ni = (ni + 1) % NR; };
    let acc = 0; U.update = (dt) => { acc -= dt; if (acc <= 0) { acc = 0.9 + Math.random(); const a = Math.random() * 6.28, r = Math.random() * R * 0.8; U.ripple(Math.sin(a) * r, Math.cos(a) * r); } };
    return g;
  }

  // ======================================================================
  // RODA DOS ASTROS
  // ======================================================================
  // símbolos próprios em traços: listas de pontos numa caixa -1..1 (círculo: ['c', x, y, r])
  const SIG = [
    [[-0.8, 0.3, -0.5, 0.8, -0.1, 0.5, 0, -0.8], [0.8, 0.3, 0.5, 0.8, 0.1, 0.5, 0, -0.8], [-0.35, -0.2, 0.35, -0.2]],
    [['c', 0, -0.25, 0.48], [-0.8, 0.9, -0.5, 0.35, 0, 0.23, 0.5, 0.35, 0.8, 0.9], [0, 0.23, 0, 0.75]],
    [[-0.4, 0.8, -0.4, -0.8], [0.4, 0.8, 0.4, -0.8], [-0.8, 0.9, 0, 0.7, 0.8, 0.9], [-0.8, -0.9, 0, -0.7, 0.8, -0.9], [-0.4, 0, 0.4, 0.2]],
    [['c', -0.45, 0.35, 0.28], ['c', 0.45, -0.35, 0.28], [-0.7, 0.5, 0, 0.85, 0.8, 0.45], [0.7, -0.5, 0, -0.85, -0.8, -0.45]],
    [['c', -0.35, -0.3, 0.3], [-0.1, -0.1, -0.3, 0.6, 0.2, 0.9, 0.6, 0.5, 0.35, -0.2, 0.5, -0.8, 0.85, -0.6], [0, 0.55, 0.25, 0.55]],
    [[-0.8, 0.7, -0.6, -0.7], [-0.6, 0.5, -0.2, 0.7, -0.15, -0.7], [-0.15, 0.5, 0.3, 0.7, 0.3, -0.5, 0.8, -0.9], [0.3, 0.2, 0.8, 0.3, 0.3, -0.5]],
    [[-0.9, -0.7, 0.9, -0.7], [-0.9, -0.3, -0.35, -0.3, -0.45, 0.3, 0, 0.65, 0.45, 0.3, 0.35, -0.3, 0.9, -0.3], [0, 0.65, 0, 0.95]],
    [[-0.8, 0.6, -0.8, -0.6], [-0.8, 0.4, -0.3, 0.6, -0.3, -0.6], [-0.3, 0.4, 0.2, 0.6, 0.2, -0.5, 0.75, -0.6, 0.75, 0.1], [0.5, -0.15, 0.75, 0.15, 0.98, -0.15]],
    [[-0.8, -0.8, 0.8, 0.8], [0.2, 0.8, 0.8, 0.8, 0.8, 0.2], [-0.5, 0.05, 0.05, -0.5], [-0.75, -0.3, -0.3, -0.75]],
    [[-0.8, 0.6, -0.4, -0.5, 0, 0.5, 0.2, -0.3], ['c', 0.48, -0.35, 0.3], [0.2, -0.3, 0.1, -0.9, -0.3, -0.9], [-0.8, 0.6, -0.95, 0.85]],
    [[-0.9, 0.35, -0.55, 0.65, -0.2, 0.35, 0.15, 0.65, 0.5, 0.35, 0.85, 0.65], [-0.9, -0.1, -0.55, 0.2, -0.2, -0.1, 0.15, 0.2, 0.5, -0.1, 0.85, 0.2], [0, -0.35, 0, -0.9], [-0.25, -0.65, 0, -0.9, 0.25, -0.65]],
    [[-0.85, 0.8, -0.4, 0.3, -0.4, -0.3, -0.85, -0.8], [0.85, 0.8, 0.4, 0.3, 0.4, -0.3, 0.85, -0.8], [-0.75, 0, 0.75, 0], ['c', 0, 0, 0.16]],
  ];
  const drawSig = (x, S, cx, cy, s, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, -s); x.lineWidth /= s; for (const l of S) { x.beginPath(); if (l[0] === 'c') x.arc(l[1], l[2], l[3], 0, 6.3); else { x.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) x.lineTo(l[i], l[i + 1]); } x.stroke(); } x.restore(); };
  const star4 = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, q = i % 2 ? r * 0.28 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
  const zTexA = () => canvasTex('zA' + (low() ? 'l' : ''), low() ? 512 : 1024, low() ? 512 : 1024, (x, W) => {
    const c = W / 2, k = W / 1024; x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
    for (const [r, w] of [[505, 5], [488, 2], [330, 4], [318, 2]]) { x.lineWidth = w * k; x.beginPath(); x.arc(c, c, r * k, 0, 6.3); x.stroke(); }
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * 6.2832; x.lineWidth = 3 * k; x.beginPath(); x.moveTo(c + Math.cos(a) * 330 * k, c + Math.sin(a) * 330 * k); x.lineTo(c + Math.cos(a) * 488 * k, c + Math.sin(a) * 488 * k); x.stroke(); star4(x, c + Math.cos(a) * 409 * k, c + Math.sin(a) * 409 * k, 15 * k); const b = (i / 12) * 6.2832; x.lineWidth = 7 * k; drawSig(x, SIG[i], c + Math.cos(b) * 409 * k, c + Math.sin(b) * 409 * k, 46 * k, b + Math.PI / 2); }
  });
  const zTexB = () => canvasTex('zB' + (low() ? 'l' : ''), low() ? 512 : 1024, low() ? 512 : 1024, (x, W) => {
    const c = W / 2, k = W / 1024, rd = rng(77); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round';
    for (const [r, w] of [[308, 2], [262, 3], [250, 1.5], [96, 3]]) { x.lineWidth = w * k; x.beginPath(); x.arc(c, c, r * k, 0, 6.3); x.stroke(); }
    for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, l = i % 6 ? 284 : 266; x.lineWidth = (i % 6 ? 2 : 5) * k; x.beginPath(); x.moveTo(c + Math.cos(a) * l * k, c + Math.sin(a) * l * k); x.lineTo(c + Math.cos(a) * 306 * k, c + Math.sin(a) * 306 * k); x.stroke(); }
    x.lineWidth = 2 * k; for (const off of [0, 0.5236]) for (let t = 0; t < 2; t++) { x.beginPath(); for (let i = 0; i <= 3; i++) { const a = off + t * 1.0472 + (i / 3) * 6.2832; x.lineTo(c + Math.cos(a) * 250 * k, c + Math.sin(a) * 250 * k); } x.stroke(); }
    for (let i = 0; i < 26; i++) { const a = rd() * 6.28, r = (110 + rd() * 130) * k; star4(x, c + Math.cos(a) * r, c + Math.sin(a) * r, (5 + rd() * 9) * k); }
    x.lineWidth = 4 * k; x.beginPath(); x.arc(c, c, 62 * k, 0, 6.3); x.stroke(); x.beginPath(); x.arc(c + 20 * k, c, 50 * k, 0, 6.3); x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; x.beginPath(); x.moveTo(c + Math.cos(a) * 70 * k, c + Math.sin(a) * 70 * k); x.lineTo(c + Math.cos(a) * (i % 2 ? 82 : 92) * k, c + Math.sin(a) * (i % 2 ? 82 : 92) * k); x.stroke(); }
  });
  function mkZodiac(R = 5) {
    const g = new T.Group(), U = g.userData, lit = new Float32Array(12), q = geo('zq', () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    const mkM = (tex, sec) => premul(`uniform sampler2D tx; uniform float uL[12]; uniform float uO;
      void main(){ float r = length(q); if (r > 1. || r > uO * 1.02) discard; float t = texture2D(tx, q * .5 + .5).a; float L = 0.;
      ${sec ? 'float a = atan(-q.y, q.x) / 6.28318 * 12. + .5; a = mod(a, 12.); L = uL[int(floor(a))] * step(.64, r);' : ''}
      vec3 c = mix(vec3(.50, .28, 1.), vec3(1., .88, .62), L); float gl = t * (.8 + .25 * sin(uT * 2. + r * 9.)) * (1. + L * .15);
      float bg = ${sec ? '(smoothstep(.62,.64,r) * .86)' : '.8 * step(r, .62)'}; vec3 bc = vec3(.012, .006, .03) + L * vec3(.34, .16, .62) * smoothstep(.5, .0, abs(r - .8));
      float e = smoothstep(1.02, .98, r / max(uO, .01)); gl_FragColor = vec4((bc * bg + c * gl) * e, max(bg, t * .6) * e); }`, { tx: { value: tex }, uL: { value: lit }, uO: { value: 1 } });
    const mA = mkM(zTexA(), true), mB = mkM(zTexB(), false);
    U.ringA = new T.Group(); U.ringB = new T.Group(); g.add(U.ringA, U.ringB);
    const a = mesh(q, mA, U.ringA), b = mesh(q, mB, U.ringB); a.scale.setScalar(R); b.scale.setScalar(R); a.position.y = 0.05; b.position.y = 0.055; a.renderOrder = b.renderOrder = 1;
    U.marks = []; for (let i = 0; i < 12; i++) { const an = (i / 12) * 6.2832, m = new T.Group(); m.position.set(Math.cos(an) * R * 0.8, 0.06, Math.sin(an) * R * 0.8); U.ringA.add(m); U.marks.push(m); }
    U.light = (i, k) => { lit[((i % 12) + 12) % 12] = k; }; U.setOpen = (k) => { mA.uniforms.uO.value = mB.uniforms.uO.value = Math.max(0.001, k); }; U.update = (dt) => { U.ringA.rotation.y += dt * 0.15; U.ringB.rotation.y -= dt * 0.25; };
    return g;
  }

  // ======================================================================
  // CONSTELAÇÕES (estrelas ligadas por linhas e um corpo de sombra ao fundo)
  // ======================================================================
  const CONST = {
    // s: estrelas [x, y, brilho]; l: ligações; b: contornos do corpo
    arqueiro: { s: [[0, 2.75, 1.2], [0, 2.3, 0.7], [-0.45, 2.25, 0.8], [0.45, 2.25, 0.8], [0.95, 2.3, 0.7], [1.4, 2.3, 1], [-0.75, 1.95, 0.7], [-0.15, 2.28, 0.6], [0, 1.45, 1], [-0.4, 0.8, 0.7], [-0.65, 0.05, 0.9], [0.45, 0.8, 0.7], [0.7, 0.05, 0.9], [1.15, 3.0, 0.8], [1.15, 1.6, 0.8], [1.95, 2.3, 1.2]], l: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [2, 6], [6, 7], [1, 8], [8, 9], [9, 10], [8, 11], [11, 12], [13, 5], [5, 14], [13, 7], [14, 7], [7, 15]] },
    escorpiao: { s: [[0, 0.75, 1.2], [0.1, 1.15, 0.8], [-0.35, 0.7, 0.7], [0.35, 0.7, 0.7], [-0.8, 1.0, 0.8], [0.8, 1.0, 0.8], [-1.25, 0.7, 0.8], [-1.3, 1.35, 1], [1.25, 0.7, 0.8], [1.3, 1.35, 1], [0.35, 1.6, 0.8], [0.4, 2.1, 0.8], [0.1, 2.55, 0.9], [-0.4, 2.7, 0.9], [-0.75, 2.4, 1.4], [-0.75, 0.1, 0.6], [0.75, 0.1, 0.6], [-0.4, 0.05, 0.5], [0.4, 0.05, 0.5]], l: [[0, 2], [0, 3], [2, 4], [3, 5], [4, 6], [4, 7], [5, 8], [5, 9], [0, 1], [1, 10], [10, 11], [11, 12], [12, 13], [13, 14], [2, 15], [3, 16], [0, 17], [0, 18]] },
    leao: { s: [[0.75, 2.2, 1.3], [1.15, 1.95, 0.9], [1.05, 1.7, 0.7], [0.6, 1.75, 0.7], [0.4, 2.55, 0.9], [0.05, 2.15, 0.8], [0.2, 1.6, 1], [-0.7, 1.6, 0.8], [-1.15, 1.3, 1], [0.45, 0.9, 0.7], [0.6, 0.05, 0.9], [0.0, 0.8, 0.6], [0.05, 0.05, 0.7], [-0.95, 0.75, 0.7], [-0.8, 0.05, 0.8], [-1.35, 0.6, 0.6], [-1.4, 0.05, 0.8], [-1.6, 1.8, 0.7], [-1.5, 2.45, 1.1]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [3, 6], [6, 7], [7, 8], [6, 9], [9, 10], [6, 11], [11, 12], [8, 13], [13, 14], [8, 15], [15, 16], [8, 17], [17, 18]] },
    serpente: { s: [[0.35, 2.95, 1.2], [0.75, 2.75, 1], [0.3, 2.6, 0.8], [-0.1, 2.2, 0.8], [0.0, 1.75, 0.8], [0.45, 1.4, 0.9], [0.75, 1.0, 0.8], [0.5, 0.6, 0.8], [-0.1, 0.5, 0.9], [-0.7, 0.65, 0.8], [-0.95, 0.3, 0.8], [-0.5, 0.08, 0.9], [0.2, 0.05, 0.7], [0.9, 0.12, 0.8], [1.35, 0.4, 1], [1.1, 2.85, 0.6], [1.1, 2.6, 0.6]], l: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [1, 15], [1, 16]] },
  };
  const starMat = () => keepM(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uT: TIME, uK: { value: 1 } },
    // aA início, aB fim (linha) ou igual (estrela); aC = (canto x, canto y, tamanho, ordem)
    vertexShader: `attribute vec3 aB; attribute vec4 aC; uniform float uK, uT; varying vec2 q; varying float vL, vI;
    void main(){ vec3 A = position; float line = step(.0001, distance(A, aB)); vL = line; q = aC.xy; vec4 a = modelViewMatrix * vec4(A, 1.), p = a; float sc = length(modelMatrix[0].xyz);
      if (line > .5) { float t = clamp((uK - .32 - aC.w * .36) / .10, 0., 1.); vec4 b = modelViewMatrix * vec4(mix(A, aB, t), 1.); vec2 d = normalize(b.xy - a.xy + 1e-5); p = mix(a, b, aC.x * .5 + .5); p.xy += vec2(-d.y, d.x) * aC.y * aC.z * sc; vI = step(.001, t); }
      else { float t = clamp((uK - aC.w * .3) / .08, 0., 1.); float s = aC.z * t * (1. + 1.4 * (1. - t)) * (1. + .12 * sin(uT * 3. + aC.w * 40.)); p.xy += aC.xy * s * sc; p.z += .02; vI = step(.001, t); }
      gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 q; varying float vL, vI; void main(){ if (vI < .5) discard; if (vL > .5) { float a = 1. - abs(q.y); float c = smoothstep(.45, 1., a); gl_FragColor = vec4(vec3(.50, .30, 1.) * a * .6 + vec3(.9, .85, 1.) * c * .7, c * .5); return; }
      float r = length(q), g = exp(-r * r * 9.), st = exp(-abs(q.x) * 26.) * exp(-abs(q.y) * 3.2) + exp(-abs(q.y) * 26.) * exp(-abs(q.x) * 3.2); float e = smoothstep(1., .6, r); float c = smoothstep(.2, .1, r);
      gl_FragColor = vec4((vec3(.55, .32, 1.) * g * .9 + vec3(1., .94, .85) * (st * .9 + c)) * e, c); }` }));
  function starsGeo(S, L, sz) {
    const A = [], B = [], Cc = [], I = []; const quad = (a, b, s, o) => { const v = A.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { A.push(...a); B.push(...b); Cc.push(x, y, s, o); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
    const z = (i) => Math.sin(i * 2.7) * 0.12, pt = (i) => [S[i][0], S[i][1], z(i)];
    L.forEach(([a, b], i) => quad(pt(a), pt(b), 0.022, i / L.length)); S.forEach((s, i) => quad(pt(i), pt(i), s[2] * sz, i / S.length));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(Cc, 4)); g.setIndex(I); g.boundingSphere = new T.Sphere(new V3(0, 1.5, 0), 3); return g;
  }
  // corpo de sombra atrás das estrelas: r = raio em cada estrela (0 = sem corpo ali), x = contornos extras [x, y, ...]
  const CBODY = {
    arqueiro: { r: [0.17, 0.13, 0.15, 0.15, 0.07, 0.07, 0.08, 0.07, 0.2, 0.13, 0.07, 0.13, 0.07, 0.02, 0.02, 0.02], x: [[-0.2, 2.35, -0.95, 1.5, -1.25, 0.75, -0.95, 0.95, -0.85, 0.5, -0.55, 0.85, -0.3, 0.6, -0.1, 1.5], [-0.18, 2.75, -0.1, 3.05, 0.04, 2.93, 0.2, 2.72], [-0.45, 2.45, -0.75, 2.75, -0.62, 2.35], [-0.3, 1.5, -0.35, 0.95, 0, 0.75, 0.35, 0.95, 0.3, 1.5]] },
    escorpiao: { r: [0.3, 0.26, 0.17, 0.17, 0.12, 0.12, 0.1, 0.1, 0.1, 0.1, 0.2, 0.17, 0.15, 0.13, 0.13, 0.03, 0.03, 0.03, 0.03], x: [[-0.65, 2.5, -0.9, 2.3, -0.98, 1.95, -0.72, 2.2], [-1.2, 1.2, -1.55, 1.45, -1.35, 1.85, -1.28, 1.5, -1.12, 1.75, -1.02, 1.35], [1.2, 1.2, 1.55, 1.45, 1.35, 1.85, 1.28, 1.5, 1.12, 1.75, 1.02, 1.35], [-1.2, 0.85, -1.55, 0.65, -1.4, 0.3, -1.28, 0.58, -1.1, 0.38, -1.02, 0.75], [1.2, 0.85, 1.55, 0.65, 1.4, 0.3, 1.28, 0.58, 1.1, 0.38, 1.02, 0.75]] },
    leao: { r: [0.2, 0.14, 0.1, 0.22, 0.2, 0.26, 0.42, 0.3, 0.32, 0.15, 0.1, 0.14, 0.09, 0.16, 0.1, 0.13, 0.09, 0.06, 0.12], x: [[0.75, 2.75, 0.35, 3.0, 0.3, 2.72, -0.15, 2.75, -0.02, 2.45, -0.5, 2.3, -0.25, 2.0, -0.55, 1.75, -0.15, 1.6, -0.2, 1.2, 0.2, 1.25, 0.4, 0.95, 0.55, 1.35, 0.85, 1.4, 0.8, 1.9], [0.62, 2.4, 0.62, 2.68, 0.82, 2.4], [-1.35, 2.35, -1.75, 2.6, -1.5, 2.85, -1.3, 2.7], [0.45, 0.14, 0.85, 0.12, 0.85, 0, 0.45, 0], [-0.1, 0.12, 0.28, 0.1, 0.28, 0, -0.1, 0], [-0.95, 0.14, -0.58, 0.1, -0.58, 0, -0.95, 0], [-1.55, 0.14, -1.18, 0.1, -1.18, 0, -1.55, 0]] },
    serpente: { r: [0.13, 0.12, 0.2, 0.22, 0.2, 0.2, 0.2, 0.2, 0.19, 0.17, 0.16, 0.14, 0.11, 0.07, 0.02, 0.07, 0.05], x: [[0.5, 3.05, 0.1, 2.95, -0.35, 2.55, -0.42, 2.1, -0.15, 1.75, 0.15, 1.95, 0.4, 2.3, 0.65, 2.6], [0.3, 3.0, 0.0, 3.3, 0.45, 3.08], [0.55, 2.98, 0.4, 3.35, 0.75, 2.9], [1.0, 2.8, 1.32, 2.72, 1.05, 2.9], [1.02, 2.62, 1.28, 2.52, 1.0, 2.5]] },
  };
  const cTex = (kind, D) => canvasTex('cb' + kind, 320, 320, (x, W) => {
    const X = (v) => (v / 4.2 + 0.5) * W, Y = (v) => W - ((v + 0.35) / 4.2) * W, k = W / 4.2, B = CBODY[kind]; x.fillStyle = x.strokeStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 10; x.lineJoin = 'round';
    for (const [a, b] of D.l) { const A = D.s[a], C2 = D.s[b], n = 16; for (let i = 0; i <= n; i++) { const u = i / n, r = B.r[a] + (B.r[b] - B.r[a]) * u; x.beginPath(); x.arc(X(A[0] + (C2[0] - A[0]) * u), Y(A[1] + (C2[1] - A[1]) * u), r * k, 0, 6.3); x.fill(); } }
    for (const q of B.x) { x.beginPath(); for (let i = 0; i < q.length; i += 2) x.lineTo(X(q[i]), Y(q[i + 1])); x.closePath(); x.fill(); x.lineWidth = 0.05 * k; x.stroke(); }
  });
  const cBodyFS = `uniform sampler2D tx; uniform float uB;
    void main(){ vec2 p = q * .5 + .5; float w = (n3(vec3(q * 7., uT * .5)) - .5); vec2 o = vec2(w, n3(vec3(q * 7. + 9., uT * .5 + 4.)) - .5) * .03; float a = texture2D(tx, p + o).a;
      float e = a - .5 - (1. - uB) * (.2 + fb(vec3(q * 4., uT * .3))) * 1.1; if (a < .02) discard; float in1 = smoothstep(-.06, .12, e), ed = exp(-abs(e - .04) * 14.);
      float nb = fb(vec3(q * 5., uT * .2)), st = step(.975, h3(vec3(floor(q * 46.), 2.))) * smoothstep(.34, .1, length(fract(q * 46.) - .5)); vec3 c = vec3(.012, .006, .03) + vec3(.13, .06, .32) * smoothstep(.45, .85, nb) + vec3(.8, .75, 1.) * st * .6;
      float g = smoothstep(.0, .5, a) * .12; gl_FragColor = vec4((tela(c) * in1 * .9 + vec3(.50, .26, 1.) * ed * .55 * in1 + vec3(.4, .2, .9) * g * (1. - in1)) * uB, in1 * .9 * uB); }`;
  function mkConstellation(kind = 'escorpiao') {
    const D = CONST[kind] || CONST.escorpiao, g = new T.Group(), U = g.userData, mt = starMat(); if (!CONST[kind]) kind = 'escorpiao'; const gm = premul(cBodyFS, { tx: { value: cTex(kind, D) }, uB: { value: 1 } });
    const bd = mesh(geo('hq', () => new T.PlaneGeometry(2, 2)), gm, g); bd.position.set(0, 1.75, -0.2); bd.scale.setScalar(2.1); bd.renderOrder = 2;
    const st = mesh(geo('st' + kind, () => starsGeo(D.s, D.l, 0.24)), mt, g); st.renderOrder = 3;
    U.reveal = (k) => { mt.uniforms.uK.value = k; const b = sm(0.72, 1, k); bd.visible = b > 0.01; gm.uniforms.uB.value = b; }; U.reveal(1); U.update = () => {};
    return g;
  }

  // ======================================================================
  // SUPERNOVA INVERTIDA
  // ======================================================================
  function mkNova(s = 1) {
    const g = new T.Group(), U = g.userData, i = new T.Group(); i.scale.setScalar(s); g.add(i);
    const cm = shadowMat({ a: 0x010002, b: 0x050209, rim: 0xb070ff, rimI: 2.2, rimP: 3.2, spec: 0 }); U.core = mesh(geo('nv', () => join([P(new T.IcosahedronGeometry(1, low() ? 2 : 4))])), cm, i);
    U.shells = []; const cols = [0xffc878, 0x9a4cff, 0xd48cff];
    for (let k = 0; k < (low() ? 2 : 3); k++) { const m = shadowMat({ a: 0x030106, b: 0x120822, rim: 0x5a20c0, rimI: 0.8, edge: cols[k], d: 0.5, ew: 0.03, ei: 1.1, f: 2.1 + k * 0.9, side: T.DoubleSide, spec: 0 }); const sh = mesh(U.core.geometry, m, i); sh.rotation.set(k, k * 2, 0); U.shells.push(sh); }
    const rm = keepM(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: TIME, uK: { value: 0 } },
      vertexShader: `attribute vec4 aC; uniform float uK, uT; varying vec2 q; varying float vS, vA; void main(){ q = aC.xy; vS = fract(aC.z * 7.7); float s = aC.z, r0, r1;
        if (uK < .5) { float c = fract(s * 3. + uT * 1.6); float e = uK * 2.; r0 = mix(3.6, 1., c * c) * mix(1., .55, e); r1 = r0 + .9 * (1. - c); vA = (1. - abs(c - .5) * 2.) * (.35 + e); } else { float e = (uK - .5) * 2.; float o = 1. - pow(1. - e, 3.); r1 = (1.2 + s * 3.6) * o * 1.25 + .2; r0 = r1 * (.25 + .6 * e); vA = pow(1. - e, .8) * 1.6; }
        vec3 d = normalize(position); vec4 a = modelViewMatrix * vec4(d * r0, 1.), b = modelViewMatrix * vec4(d * r1, 1.); vec4 p = mix(a, b, aC.x * .5 + .5); vec2 n = normalize(b.xy - a.xy + 1e-5); p.xy += vec2(-n.y, n.x) * aC.y * .05 * length(modelMatrix[0].xyz) * (.5 + s); gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'varying vec2 q; varying float vS, vA; void main(){ float a = (1. - abs(q.y)) * smoothstep(-1., .6, q.x) * smoothstep(1., .8, q.x); vec3 c = mix(vec3(.55, .25, 1.), vec3(1., .74, .36), step(.5, vS)); gl_FragColor = vec4((c + pow(1. - abs(q.y), 6.) * .6) * a * vA, 1.); }' }));
    U.rays = mesh(geo('nray', () => { const A = [], Cc = [], I = [], rd = rng(31); for (let k = 0; k < (low() ? 28 : 70); k++) { const z = rd() * 2 - 1, a = rd() * 6.2832, r = Math.sqrt(1 - z * z), v = A.length / 3, sd = rd(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { A.push(r * Math.cos(a), z, r * Math.sin(a)); Cc.push(x, y, sd, 0); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(A, 3)); q.setAttribute('aC', new T.Float32BufferAttribute(Cc, 4)); q.setIndex(I); q.boundingSphere = new T.Sphere(new V3(), 6); return q; }), rm, i); U.rays.renderOrder = 3;
    U.set = (k) => {
      rm.uniforms.uK.value = k; const e = clamp((k - 0.5) * 2), c = clamp(k * 2), o = 1 - Math.pow(1 - e, 3);
      U.core.scale.setScalar(k < 0.5 ? 1 - 0.78 * c * c : Math.max(0.001, 0.22 + 0.9 * sm(0, 0.15, e) - 1.1 * sm(0.2, 0.8, e)));
      U.shells.forEach((h, j) => { h.visible = true; h.scale.setScalar(k < 0.5 ? (1.25 + j * 0.22) * (1 - 0.72 * c) : 0.3 + o * (2.1 + j * 1.0)); h.material.uniforms.uD.value = k < 0.5 ? 0.56 - j * 0.03 : 0.3 + 0.68 * e; h.rotation.y = j * 2 + k * 3; });
    }; U.set(0);
    return g;
  }

  // ======================================================================
  // LÂMINAS
  // ======================================================================
  function mkKatana() { // encaixa direto no osso da mão (handR): cabo na palma, lâmina para +Z do osso, fio para -Y
    const g = new T.Group(), U = g.userData; const b = new T.Group(); b.position.set(0, -0.07, 0.01); g.add(b);
    mesh(geo('kat', () => {
      const L = [], pr = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pr.push([0.11 + u * 0.98, 0.055 * u * u, 0.017 * (1 - 0.25 * u) * (u > 0.93 ? (1 - u) / 0.07 : 1) + 0.0008]); }
      const pos = [], ak = [], I = []; pr.forEach(([z, y, h], i) => { for (const [x, yy, e, t] of [[0, h, 0, 0.4], [0.0045, h * 0.3, 0, 0.25], [0, -h * 1.25, 1, 0.2], [-0.0045, h * 0.3, 0, 0.25]]) { pos.push(x, y + yy, z); ak.push(0, t, 0, e); } if (i < 12) for (let k = 0; k < 4; k++) { const a = i * 4 + k, c = i * 4 + ((k + 1) % 4); I.push(a, a + 4, c, c, a + 4, c + 4); } });
      const bl = new T.BufferGeometry(); bl.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bl.setAttribute('aK', new T.Float32BufferAttribute(ak, 4)); bl.setIndex(I); bl.computeVertexNormals(); L.push(P(bl));
      L.push(P(new T.CylinderGeometry(0.044, 0.044, 0.008, 12), [0, 0, 0.1], [Math.PI / 2, 0, 0], [1, 1, 0.8], { t: 0.8 }));
      L.push(P(tube([[0, 0, 0.1], [0, 0.002, -0.06], [0, -0.004, -0.2]], (u) => 0.0135 + 0.0022 * Math.abs(Math.sin(u * 22)), { n: 14, m: 7, fx: 0.8, t: (u) => 0.15 + 0.5 * Math.abs(Math.sin(u * 22)) })));
      for (let i = 0; i < 3; i++) L.push(P(tube([[0, 0, -0.2], [0.02 * (i - 1), -0.06, -0.24 - i * 0.03], [0.03 * (i - 1), -0.16 - i * 0.04, -0.26]], (u) => 0.008 * (1 - u * 0.6), { n: 5, m: 4, d: (u) => sm(0.4, 1, u) * 0.8 })));
      return join(L);
    }), M.dark2, b);
    U.blade = b; return g;
  }
  const slashFS = (eq) => `uniform float uK, uV;
    void main(){ float x = q.x, back = 1. - abs(x); if (back <= 0.) discard; float z = q.y;
      float arc = .78 * (1. - x * x) - .12; float d = arc - z; // distância atrás do fio
      float w = .30 * pow(1. - x * x, .7) + .01; float dz = fwidth(z) + .002;
      float side = smoothstep(-.02, .02, x);
      vec3 ed = vec3(.92, .84, 1.), vi = vec3(.50, .18, 1.), dk = vec3(.006, .002, .014);
      ${eq ? 'ed = mix(vec3(.62, .32, 1.), vec3(1., .97, .88), side); vi = mix(vec3(.36, .10, .9), vec3(1., .86, .58), side); dk = mix(dk, vec3(.80, .74, .62), side);' : ''}
      float tr = n3(vec3(x * 22., z * 3. + uT * 9., 3.)); float tail = smoothstep(w + .9 * tr * (1. - x * x), w * .6, d);
      float a = smoothstep(-dz, dz, d) * max(step(d, w), tail * .75 * step(.35, tr));
      float f = exp(-abs(d) * 30.) + exp(-abs(d) * 140.) * 1.6; float inner = exp(-abs(d - w) * 22.) * .5 * step(0., d);
      float cr = smoothstep(.06, .0, abs(n3(vec3(x * 14., z * 14., uT * 2.)) - .5)) * step(0., d) * step(d, w * 2.2);
      float e = smoothstep(0., .12, back) * uV; vec3 c = dk * a + vi * (f * .75 + inner + cr * .35) + ed * exp(-abs(d) * 90.) * 1.5;
      gl_FragColor = vec4(c * e, a * e * .96); }`;
  const slashM = shadowMat({ a: 0x010002, b: 0x07030e, rim: 0xe2ccff, rimI: 1.5, rimP: 2, spec: 0 });
  function mkDimSlash(w = 3, o = {}) { // lua crescente deitada, barriga para +Z
    const g = new T.Group(), U = g.userData, mt = premul(slashFS(o.eq), { uK: { value: 0 }, uV: { value: 1 } });
    const q = geo('dsq', () => new T.PlaneGeometry(2, 2, 24, 1).rotateX(-Math.PI / 2).rotateY(Math.PI).scale(-1, 1, 1)); // q.y = +Z
    const pl = mesh(q, mt, g); pl.scale.set(w / 2, 1, w * 0.34); pl.renderOrder = 3;
    // espessura: lâmina de verdade no fio, para aparecer de lado
    const bl = mesh(geo('dsb', () => { const pt = [], n = 16; for (let i = 0; i <= n; i++) { const x = -0.97 + 1.94 * (i / n); pt.push([x, 0, 0.78 * (1 - x * x) - 0.2]); } return join([P(tube(pt, (u) => 0.02 * Math.pow(Math.sin(Math.PI * clamp(u, 0.001, 0.999)), 0.6) + 0.0006, { n: 20, m: 4, fy: 1, fx: 1.8, up: [0, 1, 0] }))]); }), slashM, g); bl.scale.set(w / 2, w * 0.45, w * 0.34);
    if (o.eq) { const d = new T.Group(); d.position.z = w * 0.2; g.add(d); const c = mesh(holeM.ball, holeM.core, d); c.scale.setScalar(w * 0.085); const r = mesh(geo('hq', () => new T.PlaneGeometry(2, 2)), holeM.ring, d); r.scale.setScalar(w * 0.085 * 2.6); r.renderOrder = 4; r.onBeforeRender = (rn, sc, cam) => { r.quaternion.copy(cam.quaternion); g.getWorldQuaternion(mq).invert(); r.quaternion.premultiply(mq); r.updateMatrixWorld(); r.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, r.matrixWorld); }; U.eclipse = d; }
    U.set = (k) => { mt.uniforms.uV.value = k; }; U.mat = mt;
    return g;
  }
  function mkRift(len = 3) { // talho ao longo de X, virado para +Z
    const g = new T.Group(), U = g.userData, mt = premul(`uniform float uO, uA;
      void main(){ float x = q.x, e = 1. - x * x; if (e <= 0.) discard; float j = (n3(vec3(x * 9., 1., 4.)) - .5) * .30 + (n3(vec3(x * 31., 2., 4.)) - .5) * .16; float h = uO * (.50 * pow(e, 1.3) + .03) ; float y = q.y - j * e * .7; float m = h * (1. + .35 * n3(vec3(x * 16., uT * 2., sign(y)))) - abs(y); float aa = fwidth(y) + .004;
        float ins = smoothstep(-aa, aa, m); vec2 p = vec2(x * uA, q.y) * 5. + vV.xy * 2.; vec3 c = vec3(.004, .002, .012) + vec3(.16, .05, .34) * fb(vec3(p * .6, uT * .15)) * .5;
        for (int i = 0; i < 2; i++) { vec2 s = p * (1.6 + float(i) * 1.5) + vV.xy * float(i) * 2.; vec2 id = floor(s), f = fract(s) - .5; float r = h3(vec3(id, 5. + float(i))); vec2 o = (vec2(h3(vec3(id, 1.)), h3(vec3(id, 2.))) - .5) * .6; c += vec3(.95, .9, 1.) * step(.55, r) * smoothstep(.14, .0, length(f - o)) * (.6 + .5 * sin(uT * 4. + r * 40.)); }
        float ed = exp(-abs(m) * 26.), gl = exp(-max(0., -m) * 7.) * .5; float v = smoothstep(0., .04, uO) * smoothstep(0., .1, e);
        gl_FragColor = vec4((c * ins + vec3(.62, .30, 1.) * (ed * .9 + gl * (1. - ins)) + vec3(1.) * exp(-abs(m) * 90.) * .8) * v, ins * v); }`, { uO: { value: 1 }, uA: { value: 2.4 } });
    const pl = mesh(geo('hq', () => new T.PlaneGeometry(2, 2)), mt, g); pl.scale.set(len / 2, len * 0.21, 1); pl.renderOrder = 3;
    U.open = (k) => { mt.uniforms.uO.value = k; pl.visible = k > 0.005; }; U.mat = mt; return g;
  }
  function mkClaw(s = 1) {
    const g = new T.Group();
    mesh(geo('claw', () => join([-1.5, -0.5, 0.5, 1.5].map((i) => { const l = 1.02 - Math.abs(i) * 0.12; return P(tube([[i * 0.09, 0.06, -0.04], [i * 0.15, -0.3 * l, -0.14], [i * 0.175, -0.66 * l, -0.07], [i * 0.17, -l, 0.17]], (u) => 0.062 * Math.pow(Math.sin(Math.PI * (0.3 + 0.7 * u)), 0.8) + 0.0015, { n: 10, m: 6, fx: 0.62, up: [0, 0, 1], t: (u) => 0.5 * sm(0.4, 1, u), d: (u) => 0.45 * sm(0.22, 0, u) })); }))), M.dark, g).scale.setScalar(s);
    if (!low()) { const e = mesh(geo('clawE', () => { const L = [-1.5, -0.5, 0.5, 1.5].map((i) => { const l = 1.02 - Math.abs(i) * 0.12; return P(tube([[i * 0.15, -0.3 * l, -0.1], [i * 0.175, -0.66 * l, -0.02], [i * 0.17, -l - 0.01, 0.185]], (u) => 0.013 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)), { n: 8, m: 4 })); }); return join(L); }), M.rim, g); e.scale.setScalar(s); }
    return g;
  }
  function mkSpike(h = 1.6) {
    const g = new T.Group(), v = Math.floor(Math.random() * 3);
    const m = mesh(geo('spk' + v, () => {
      const rd = rng(41 + v * 9), bx = (rd() - 0.5) * 0.12, pts = [[0, -0.12, 0], [bx * 0.6, 0.3, 0.05], [-bx, 0.65, -0.04], [bx * 0.4, 1, 0.03]], cv = new T.CatmullRomCurve3(pts.map((p) => new V3(...p)));
      const L = [P(tube(pts, (u) => 0.125 * Math.pow(1 - u, 0.8) * (1 + 0.1 * Math.sin(u * 25)) + 0.001, { n: 14, m: 5, tw: 2.6, t: (u) => 0.55 * sm(0.5, 1, u), d: (u) => 0.3 * sm(0.15, 0, u) }))];
      for (let i = 0; i < (low() ? 4 : 8); i++) { const u = 0.16 + i * 0.09, p = cv.getPoint(u), a = i * 2.4 + v, l = 0.2 * (1 - u * 0.75), d = new V3(Math.cos(a), 0.1, Math.sin(a)); L.push(P(tube([p, p.clone().addScaledVector(d, l * 0.55).add(new V3(0, 0.02, 0)), p.clone().addScaledVector(d, l).add(new V3(0, l * 0.75, 0))], [0.04 * (1.1 - u), 0.026 * (1.1 - u), 0.001], { n: 4, m: 4, t: 0.35 }))); }
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + v; L.push(P(lock([Math.cos(a) * 0.08, -0.04, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2], [Math.cos(a) * 0.3, 0.17, Math.sin(a) * 0.3], 0.05))); }
      return join(L);
    }), M.dark, g); const w = Math.pow(h, 0.75); m.scale.set(w, h, w); m.rotation.y = Math.random() * 6.28;
    return g;
  }
  function mkWings() {
    const g = new T.Group(), U = g.userData;
    const wg = geo('wing', () => {
      const L = [P(tube([[0, 0, 0], [0.32, 0.3, -0.1], [0.75, 0.42, -0.14], [1.2, 0.28, -0.1]], [0.05, 0.048, 0.032, 0.006], { n: 10, m: 6 }))], n = low() ? 8 : 13, cv = new T.CatmullRomCurve3([new V3(0, 0, 0), new V3(0.32, 0.3, -0.1), new V3(0.75, 0.42, -0.14), new V3(1.2, 0.28, -0.1)]);
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const u = 0.06 + 0.92 * (i / (n - 1)), p = cv.getPoint(u), a = -1.75 + 1.35 * Math.pow(u, 1.7), l = (r ? 0.36 : 0.62 + 0.42 * Math.sin(u * 2.6)); L.push(P(feather(l, r ? 0.06 : 0.075, { up: [0, 0, 1], bend: -0.1 * l, d: r ? 0.25 : 0.75, t: r * 0.3 + (i % 2) * 0.12 }), [p.x, p.y, p.z + r * 0.025 + (i % 2) * 0.006], [0, 0, a])); }
      return join(L);
    });
    for (const s of [1, -1]) { const p = piv(g, 0.09 * s, 0, 0), m = mesh(wg, M.dark, p); m.scale.x = s; U[s > 0 ? 'wL' : 'wR'] = p; }
    U.update = (dt, t) => { const f = Math.sin(t * 2.2) * 0.12; U.wL.rotation.y = f; U.wR.rotation.y = -f; };
    return g;
  }

  // ======================================================================
  // RUÍNA
  // ======================================================================
  function mkRuin() {
    const g = new T.Group(), U = g.userData, mt = premul('', {}, { transparent: false, depthWrite: true, blending: T.NormalBlending,
      vertexShader: `attribute vec4 aK; varying vec3 vN, vW, vP; uniform float uT; ${NOISE} void main(){ vec3 p = normalize(position + 1e-5); float b = fb(position * 14. + vec3(0., -uT * 2.2, uT)); vec3 q = position + normal * (b * .06 - .012) * aK.x; vP = position; vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN, vW, vP; uniform float uT; ${NOISE}${OUT} void main(){ float n = fb(vP * 17. + vec3(0., -uT * 1.6, 0.)); float cr = smoothstep(.055, .0, abs(n - .5)), k = n3(vP * 9. + uT * .4); vec3 V = normalize(cameraPosition - vW); float f = pow(1. - clamp(abs(dot(normalize(vN), V)), 0., 1.), 2.2);
        vec3 c = vec3(.010, .006, .016) + mix(vec3(.50, .16, 1.), vec3(.25, 1., .42), smoothstep(.42, .62, k)) * cr * 1.1 + vec3(.22, .12, .42) * f; gl_FragColor = vec4(tela(c), 1.); }` });
    mesh(geo('ruin', () => { const L = [ell([0, -0.055, 0], [0.066, 0.1, 0.07], { d: 1 }), ell([0, 0.05, 0], [0.056, 0.08, 0.058], { d: 0.8 })]; for (let i = 0; i < 5; i++) { const z = (i - 1.5) * 0.034, th = i === 4, l = 0.25 - Math.abs(i - 1.5) * 0.022; L.push(P(tube(th ? [[0, -0.05, 0.05], [0.01, -0.1, 0.105], [0.0, -0.17, 0.12], [-0.03, -0.23, 0.1]] : [[0, -0.1, z], [0.035, -0.1 - l * 0.4, z * 1.5], [0.02, -0.1 - l * 0.75, z * 1.75], [-0.04, -0.1 - l, z * 1.8]], [0.03, 0.026, 0.019, 0.001], { n: 10, m: 7, d: (u) => 0.45 * (1 - u) }))); } return join(L); }), mt, g);
    const n = low() ? 8 : 20, im = new T.InstancedMesh(geo('rp', () => new T.IcosahedronGeometry(1, 0)), holeM.core, n), o = new T.Object3D(), sd = []; im.frustumCulled = false; for (let i = 0; i < n; i++) sd.push([Math.random() * 6.28, Math.random(), 0.5 + Math.random()]); g.add(im);
    U.update = (dt, t) => { for (let i = 0; i < n; i++) { const [a, b, c] = sd[i], k = (t * 0.7 * c + b) % 1, r = 0.07 + k * 0.12; o.position.set(Math.cos(a + k * 2) * r, -0.14 + k * 0.34, Math.sin(a + k * 2) * r); o.scale.setScalar(0.016 * c * Math.sin(Math.PI * k) + 0.0005); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; }; U.update(0, 0);
    return g;
  }
  const rotTex = () => canvasTex('rot', 512, 512, (x, W) => { // vermelho = momento em que a rachadura chega, alfa = traço
    const rd = rng(63), c = W / 2; x.lineCap = 'round';
    const br = (px, py, a, r, w, dep) => { while (r < c - 8 && w > 0.5) { const l = 9 + rd() * 14; a += (rd() - 0.5) * 0.85; const nx = px + Math.cos(a) * l, ny = py + Math.sin(a) * l; r = Math.hypot(nx - c, ny - c); const t = Math.floor(Math.min(1, r / c) * 255); x.strokeStyle = `rgb(${t},${dep * 70},0)`; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; w *= 0.955; if (dep < 3 && rd() < 0.3) br(px, py, a + (rd() < 0.5 ? 0.8 : -0.8), r, w * 0.65, dep + 1); } };
    for (let i = 0; i < 11; i++) br(c, c, (i / 11) * 6.28 + rd() * 0.4, 0, 9 + rd() * 5, 0);
  });
  function mkRot(R = 3) {
    const g = new T.Group(), U = g.userData, t = rotTex(); t.colorSpace = T.NoColorSpace;
    const mt = premul(`uniform sampler2D tx; uniform float uK; void main(){ vec4 s = texture2D(tx, q * .5 + .5); float r = length(q); vec2 u = q / max(r, .01); float lim = uK * (1.02 + .0 * u.x); float on = smoothstep(lim, lim - .06, r); float n = n3(vec3(q * 9., uT * .7));
      float st = smoothstep(uK * (.55 + .5 * n3(vec3(u * 3., 2.))), 0., r) * .72; float a = s.a * on; float fr = smoothstep(lim - .22, lim, r) * a; vec3 c = mix(vec3(.46, .14, 1.), vec3(.2, .95, .4), smoothstep(.45, .65, n));
      gl_FragColor = vec4(c * a * (smoothstep(.95, .4, s.a) * .7 + fr * 1.3 + .28 * n), max(a, st * on)); }`, { tx: { value: t }, uK: { value: 1 } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = mesh(geo('zq', () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), mt, g); m.scale.setScalar(R); m.position.y = 0.035; m.rotation.y = Math.random() * 6.28; m.renderOrder = 1;
    U.set = (k) => { mt.uniforms.uK.value = k; }; return g;
  }

  // ======================================================================
  const V = (G.SombraV = {
    M, mkEye, mkWatcher, mkWatcherWall, mkArm, mkHound, mkBird, mkSoldier, mkSerpentHead, mkSerpentSeg, mkMaw, mkHole, mkGuardian, mkMonument, mkChain, mkGarden, mkZodiac, mkConstellation, mkNova,
    mkKatana, mkDimSlash, mkRift, mkRuin, mkRot, mkClaw, mkSpike, mkWings,
    prewarm: () => [mkEye(0.3), mkWatcher(1), mkWatcherWall(2, 2), mkArm({ eyes: true, blade: true }), mkHound(1), mkBird(), ...['knight', 'guard', 'general', 'archer', 'giant', 'shade'].map(mkSoldier), mkSerpentHead(), mkSerpentSeg(0, 16), mkMaw(1.7), mkHole(1), mkGuardian(),
      mkMonument(5), mkChain(12), mkGarden(17), mkZodiac(5), ...Object.keys(CONST).map((k) => mkConstellation(k)), mkNova(1), mkKatana(), mkDimSlash(2), mkDimSlash(2, { eq: true }), mkRift(2), mkRuin(), mkRot(2), mkClaw(1), mkSpike(1), mkWings()],
  });
  V._int = { P, join, tube, baked, sit, eyeSet, shadowMat, geo, ell, lock, feather, rng, sm }; // ferramentas para outros arquivos das sombras (o traje em rig.js não depende disto)
})();
