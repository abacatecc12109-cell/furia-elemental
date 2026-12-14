// Efeitos: partículas, detritos, anéis, rachaduras, rastros, tremor, hitstop, câmera lenta, números de dano
(function () {
  const T = THREE;
  const FX = (G.FX = {});
  FX.pxU = { value: 1 };
  FX.time = { value: 0 }; // relógio único dos shaders animados (lava, aço, areia)
  const tmp = new T.Vector3();

  const VS = `uniform float pxScale; attribute float size; attribute float alpha; attribute vec3 col; varying float vA; varying vec3 vC;
    void main(){ vA=alpha; vC=col; if(alpha<0.004){ gl_PointSize=0.0; gl_Position=vec4(2.0,2.0,2.0,1.0); return; } vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(size*(520.0/-mv.z)*pxScale,160.0); gl_Position=projectionMatrix*mv; }`;
  const FS = `varying float vA; varying vec3 vC; uniform float soft;
    void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard; float a=smoothstep(0.5,soft,r)*vA; gl_FragColor=vec4(vC,a); }`;

  // grão / nuvem de areia: borda irregular (ruído), giro próprio por partícula e luz vinda de cima (parece volume)
  const VSG = `uniform float pxScale; attribute float size; attribute float alpha; attribute vec3 col; attribute float seed; varying float vA; varying vec3 vC; varying float vS;
    void main(){ vA=alpha; vC=col; vS=seed; if(alpha<0.004){ gl_PointSize=0.0; gl_Position=vec4(2.0,2.0,2.0,1.0); return; } vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(size*(520.0/-mv.z)*pxScale,200.0); gl_Position=projectionMatrix*mv; }`;
  const FSG = `varying float vA; varying vec3 vC; varying float vS;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x), mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x), f.y); }
    void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard;
      float a=vS*6.2831; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*d;
      float nn=vn(q*4.5+vS*37.0)*0.65+vn(q*10.0+vS*91.0)*0.35;
      float m=smoothstep(0.5,0.08,r+(nn-0.5)*0.42);
      if(m<0.01) discard;
      float shade=0.78+0.42*(0.5-d.y)+(nn-0.5)*0.3;
      gl_FragColor=vec4(vC*shade,m*vA); }`;

  class PSys {
    constructor(scene, n, additive, opt = {}) {
      this.n = n; this.i = 0;
      const g = new T.BufferGeometry();
      this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
      this.size = new Float32Array(n); this.alpha = new Float32Array(n);
      g.setAttribute('position', new T.BufferAttribute(this.pos, 3));
      g.setAttribute('col', new T.BufferAttribute(this.col, 3));
      g.setAttribute('size', new T.BufferAttribute(this.size, 1));
      g.setAttribute('alpha', new T.BufferAttribute(this.alpha, 1));
      if (opt.grain) { this.seed = new Float32Array(n); for (let i = 0; i < n; i++) this.seed[i] = Math.random(); g.setAttribute('seed', new T.BufferAttribute(this.seed, 1)); }
      this.g = g;
      const m = new T.ShaderMaterial({ vertexShader: opt.grain ? VSG : VS, fragmentShader: opt.grain ? FSG : FS, transparent: true, depthWrite: false, uniforms: { soft: { value: additive ? 0.0 : 0.25 }, pxScale: FX.pxU }, blending: additive ? T.AdditiveBlending : T.NormalBlending });
      this.pts = new T.Points(g, m); this.pts.frustumCulled = false;
      scene.add(this.pts);
      this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
      this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n);
      this.grav = new Float32Array(n); this.drag = new Float32Array(n);
      this.ox = new Float32Array(n); this.oz = new Float32Array(n); this.w = new Float32Array(n); this.rv = new Float32Array(n);
    }
    emit(p, v, life, s0, s1, color, a0, grav, drag, orb) {
      // tela dividida: a cena é desenhada 2 vezes, então solta só metade das partículas (um pouco maiores)
      if (G.split) { if ((this.sk = !this.sk)) return; s0 *= 1.2; s1 *= 1.2; }
      const i = this.i; this.i = (this.i + 1) % this.n;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
      this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0;
      this.grav[i] = grav; this.drag[i] = drag;
      const c = color.isColor ? color : tmpC.set(color);
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      if (orb) { this.ox[i] = orb.x; this.oz[i] = orb.z; this.w[i] = orb.w; this.rv[i] = orb.rv || 0; } else this.w[i] = 0;
    }
    update(dt) {
      const P = this.pos, V = this.vel;
      let live = 0, lo = this.n, hi = -1; // lo..hi = trecho com partículas vivas (só ele é desenhado e enviado)
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; live++; if (i < lo) lo = i; hi = i; } continue; }
        live++; if (i < lo) lo = i; hi = i;
        this.life[i] -= dt;
        const k = 1 - this.life[i] / this.max[i];
        const dr = Math.exp(-this.drag[i] * dt);
        V[i * 3] *= dr; V[i * 3 + 1] = V[i * 3 + 1] * dr - this.grav[i] * dt; V[i * 3 + 2] *= dr;
        P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
        if (this.w[i]) { // órbita (tornados, vórtices)
          const dx = P[i * 3] - this.ox[i], dz = P[i * 3 + 2] - this.oz[i];
          const a = this.w[i] * dt, ca = Math.cos(a), sa = Math.sin(a);
          let nx = dx * ca - dz * sa, nz = dx * sa + dz * ca;
          const r = Math.hypot(nx, nz) || 1e-3, nr = Math.max(0.05, r + this.rv[i] * dt);
          nx *= nr / r; nz *= nr / r;
          P[i * 3] = this.ox[i] + nx; P[i * 3 + 2] = this.oz[i] + nz;
        }
        if (P[i * 3 + 1] < 0.02 && this.grav[i] > 0) { P[i * 3 + 1] = 0.02; V[i * 3 + 1] *= -0.3; V[i * 3] *= 0.6; V[i * 3 + 2] *= 0.6; }
        this.size[i] = G.lerp(this.s0[i], this.s1[i], k);
        this.alpha[i] = this.a0[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      }
      // nada vivo: não desenha nada (antes o PC processava as 3500 partículas em cada câmera)
      this.pts.visible = live > 0;
      if (!live) return;
      const cnt = hi - lo + 1;
      this.g.setDrawRange(lo, cnt);
      for (const nm of ['position', 'col', 'size', 'alpha']) {
        const a = this.g.attributes[nm];
        if (a.addUpdateRange) { a.clearUpdateRanges(); a.addUpdateRange(lo * a.itemSize, cnt * a.itemSize); }
        a.needsUpdate = true;
      }
    }
    clear() { this.life.fill(0); }
  }
  const tmpC = new T.Color();

  // ---------- rochas ----------
  const rockMats = {};
  FX.rockMat = (c = 0x8a7458) => rockMats[c] || (rockMats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true }));
  // ---- ruído 3D (value noise) para modelar pedras ----
  const hash3 = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const sm = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
    const L = (a, b, t) => a + (b - a) * t;
    const c = (i, j, k) => hash3(xi + i, yi + j, zi + k, s);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
  }
  const fbm = (x, y, z, s, oct = 4) => { let a = 0, amp = 0.5, f = 1; for (let i = 0; i < oct; i++) { a += vnoise(x * f, y * f, z * f, s + i * 17) * amp; f *= 2.1; amp *= 0.5; } return a; };
  FX.noise = vnoise; FX.fbm = fbm;

  // pedra modelada (raio 1): forma irregular por ruído, lascas planas, base achatada, cor nas fendas
  function buildRock(detail, jitter, seed) {
    let g = new T.IcosahedronGeometry(1, detail);
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const sx = 0.78 + hash3(seed, 1, 2, 3) * 0.5, sz = 0.78 + hash3(seed, 4, 5, 6) * 0.5, sy = 0.75 + hash3(seed, 7, 8, 9) * 0.3;
    // planos de lasca (pedra quebrada)
    const cuts = [];
    const nc = 2 + Math.floor(hash3(seed, 9, 9, 9) * 3);
    for (let c = 0; c < nc; c++) { const n = new T.Vector3(hash3(seed, c, 1, 0) - 0.5, hash3(seed, c, 2, 0) - 0.5, hash3(seed, c, 3, 0) - 0.5).normalize(); cuts.push([n, 0.72 + hash3(seed, c, 4, 0) * 0.2]); }
    const v = new T.Vector3(), cache = {};
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      const key = v.x.toFixed(4) + ',' + v.y.toFixed(4) + ',' + v.z.toFixed(4);
      let r = cache[key];
      if (!r) {
        const big = fbm(v.x * 1.3, v.y * 1.3, v.z * 1.3, seed, 2), fine = fbm(v.x * 4.5, v.y * 4.5, v.z * 4.5, seed + 99, 3);
        const k = 1 + big * jitter * 1.6 + fine * jitter * 0.45;
        const q = v.clone().multiplyScalar(k);
        q.x *= sx; q.y *= sy; q.z *= sz;
        for (const [n, d] of cuts) { const dd = q.dot(n) - d; if (dd > 0) q.addScaledVector(n, -dd); }
        if (q.y < -0.62) q.y = -0.62 - (q.y + 0.62) * 0.15; // base achatada
        const sh = G.clamp(0.8 + big * 0.35 + fine * 0.5 + 0.05 * Math.sin(q.y * 9 + seed), 0.5, 1.15);
        r = cache[key] = [q.x, q.y, q.z, sh];
      }
      p.setXYZ(i, r[0], r[1], r[2]);
      col[i * 3] = r[3] * 1.03; col[i * 3 + 1] = r[3]; col[i * 3 + 2] = r[3] * 0.94;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  // cache: 8 variantes por nível de detalhe, geradas uma vez; cada pedra é uma cópia escalada
  const rockCache = {};
  FX.rockGeo = (size, detail = 0, jitter = 0.28) => {
    const key = detail + '_' + jitter;
    const list = rockCache[key] || (rockCache[key] = []);
    let base;
    if (list.length < 8) { base = buildRock(detail, jitter, list.length * 31 + 7); list.push(base); }
    else base = list[Math.floor(Math.random() * list.length)];
    const g = base.clone();
    g.scale(size, size, size);
    g.rotateY(Math.random() * Math.PI * 2);
    return g;
  };
  // esculpe uma geometria lisa (caixa/cilindro) em pedra: ruído nos vértices + cor nas fendas (usar com FX.rockMatV)
  FX.chisel = (g, amt = 0.08, seed = Math.random() * 999) => {
    const p = g.attributes.position, col = new Float32Array(p.count * 3), cache = {};
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = x.toFixed(3) + ',' + y.toFixed(3) + ',' + z.toFixed(3);
      let r = cache[key];
      if (!r) {
        const n1 = fbm(x * 1.7, y * 1.7, z * 1.7, seed, 3), n2 = fbm(x * 1.7 + 9, y * 1.7, z * 1.7, seed + 5, 2), n3 = fbm(x * 1.7, y * 1.7 + 9, z * 1.7, seed + 11, 2);
        r = cache[key] = [x + n1 * amt * 2, y + n3 * amt, z + n2 * amt * 2, G.clamp(0.82 + n1 * 0.6 + 0.05 * Math.sin(y * 6 + seed), 0.5, 1.12)];
      }
      p.setXYZ(i, r[0], r[1], r[2]);
      col[i * 3] = r[3] * 1.03; col[i * 3 + 1] = r[3]; col[i * 3 + 2] = r[3] * 0.94;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  // detalhe das pedras grandes: mais polígonos, menos no modo leve (sem placa de vídeo)
  FX.rockDetail = (size) => Math.max(1, (size > 0.7 ? 4 : size > 0.3 ? 3 : 1) - (G.Q && G.Q.low ? 2 : 0));
  const rockMatsV = {};
  FX.rockMatV = (c = 0x8a7458) => rockMatsV[c] || (rockMatsV[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true, vertexColors: true }));
  FX.mkRock = (size, color) => {
    const m = new T.Mesh(FX.rockGeo(size, FX.rockDetail(size)), FX.rockMatV(color || G.pick([0x8a7458, 0x7b6a52, 0x958066, 0x6f604b])));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  // material de ar (translúcido)
  // (aditivo não depende da ordem: frente e verso num desenho só, em vez de dois)
  FX.airMat = (op = 0.35, color = 0xdff6ff) => new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true });

  FX.init = (scene, camera) => {
    FX.scene = scene; FX.camera = camera;
    FX.dustS = new PSys(scene, 3500, false);
    FX.glowS = new PSys(scene, 3500, true);
    FX.grainS = new PSys(scene, 2600, false, { grain: true });
    // detritos
    FX.deb = [];
    const dg = [FX.rockGeo(0.12), FX.rockGeo(0.18), FX.rockGeo(0.09)];
    for (let i = 0; i < 160; i++) {
      const m = new T.Mesh(dg[i % 3], FX.rockMat(G.pick([0x8a7458, 0x7b6a52, 0x958066])));
      m.visible = false; scene.add(m);
      FX.deb.push({ m, v: new T.Vector3(), r: new T.Vector3(), life: 0 });
    }
    FX.di = 0;
    FX.meshes = []; // efeitos temporários (anéis, rachaduras, rastros)
    FX.shakeAmt = 0; FX.hitstopT = 0; FX.slowT = 0; FX.slowScale = 1;
    FX.texts = [];
    // textura de rachadura
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const cx = cv.getContext('2d');
    cx.strokeStyle = 'rgba(30,20,10,0.95)'; cx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, x = 128, y = 128;
      cx.lineWidth = 7;
      cx.beginPath(); cx.moveTo(x, y);
      for (let s = 0; s < 7; s++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 17; y += Math.sin(a) * 17; cx.lineWidth = 7 - s; cx.lineTo(x, y); }
      cx.stroke();
    }
    const grd = cx.createRadialGradient(128, 128, 0, 128, 128, 50); grd.addColorStop(0, 'rgba(40,28,15,0.8)'); grd.addColorStop(1, 'rgba(40,28,15,0)');
    cx.fillStyle = grd; cx.fillRect(0, 0, 256, 256);
    FX.crackTex = new T.CanvasTexture(cv);
  };

  FX.clear = () => {
    FX.dustS.clear(); FX.glowS.clear(); FX.grainS.clear();
    for (const d of FX.deb) { d.life = 0; d.m.visible = false; }
    for (const e of FX.meshes) { FX.scene.remove(e.m); }
    FX.meshes = [];
    for (const t of FX.texts) t.el.remove();
    FX.texts = [];
  };

  const V = (x, y, z) => new T.Vector3(x, y, z);
  const rnd = G.rand;

  FX.dust = (p, n = 10, o = {}) => {
    const sp = o.spread || 1, up = o.up != null ? o.up : 2, col = o.color || 0xa08a6a, sz = o.size || 0.7;
    if (G.Q && G.Q.low) n = Math.ceil(n * 0.5); // modo leve: metade das partículas (menos pixels para pintar)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * sp;
      FX.dustS.emit(V(p.x + Math.cos(a) * r * 0.3, p.y + 0.1, p.z + Math.sin(a) * r * 0.3), V(Math.cos(a) * r * 2.2 + (o.vx || 0), rnd(0.3, 1) * up, Math.sin(a) * r * 2.2 + (o.vz || 0)), rnd(0.6, 1.3) * (o.life || 1), sz * 0.5, sz * rnd(1.4, 2.2), col, o.alpha || 0.55, -0.4, 2.2);
    }
  };
  FX.glow = (p, n = 10, o = {}) => {
    const sp = o.speed || 3, col = o.color || 0xdff6ff, sz = o.size || 0.3;
    if (G.Q && G.Q.low) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) {
      const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * rnd(0.3, 1));
      if (o.dir) d.addScaledVector(o.dir, o.dirAmt || 1);
      FX.glowS.emit(V(p.x, p.y, p.z), d, rnd(0.3, 0.7) * (o.life || 1), sz, sz * (o.grow || 0.2), col, o.alpha || 0.7, o.grav || 0, o.drag || 3);
    }
  };
  FX.wind = (p, n = 8, o = {}) => {
    const col = o.color || 0xe8fbff;
    for (let i = 0; i < n; i++) {
      const v = o.dir ? o.dir.clone().multiplyScalar(rnd(0.5, 1.2)) : V(0, 0, 0);
      v.add(V(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).multiplyScalar(o.spread || 1.5));
      FX.glowS.emit(V(p.x + rnd(-0.2, 0.2), p.y + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2)), v, rnd(0.3, 0.8) * (o.life || 1), (o.size || 0.35) * rnd(0.6, 1.2), (o.size || 0.35) * 1.8, col, o.alpha || 0.28, 0, o.drag || 2.5);
    }
  };
  FX.swirl = (c, r, h, n = 10, o = {}) => {
    const col = o.color || 0xeefcff;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, y = Math.random() * h, rr = r * (0.3 + 0.7 * (y / h)) * rnd(0.7, 1.1);
      FX.glowS.emit(V(c.x + Math.cos(a) * rr, c.y + y, c.z + Math.sin(a) * rr), V(0, o.up != null ? o.up : rnd(1, 4), 0), rnd(0.4, 0.9) * (o.life || 1), (o.size || 0.35), (o.size || 0.35) * 1.6, col, o.alpha || 0.35, 0, 0.5, { x: c.x, z: c.z, w: o.w || 9, rv: o.rv || 0 });
    }
    if (o.dust) for (let i = 0; i < (o.dust | 0); i++) {
      const a = Math.random() * Math.PI * 2, rr = r * rnd(0.3, 1);
      FX.dustS.emit(V(c.x + Math.cos(a) * rr, c.y + rnd(0, h * 0.5), c.z + Math.sin(a) * rr), V(0, rnd(1, 3), 0), rnd(0.6, 1.2), 0.4, 1.0, 0xb7a487, 0.4, 0, 0.5, { x: c.x, z: c.z, w: o.w || 9, rv: 0 });
    }
  };
  // chamas: sobem e mudam de amarelo para vermelho
  const FLAME = [0xfff0a0, 0xffc34a, 0xff8a2a, 0xff5a1a];
  const BLUEF = [0xeaf6ff, 0x9fd0ff, 0x4a8aff, 0x2a5aff];
  FX.flame = (p, n = 8, o = {}) => {
    const cols = o.blue ? BLUEF : FLAME, sp = o.spread || 0.6, sz = o.size || 0.5;
    for (let i = 0; i < n; i++) {
      const v = V(rnd(-1, 1) * sp, rnd(0.6, 1.4) * (o.up != null ? o.up : 2.2), rnd(-1, 1) * sp);
      if (o.dir) v.addScaledVector(o.dir, rnd(0.4, 1));
      FX.glowS.emit(V(p.x + rnd(-0.15, 0.15) * sp, p.y + rnd(-0.1, 0.1), p.z + rnd(-0.15, 0.15) * sp), v, rnd(0.25, 0.6) * (o.life || 1), sz * rnd(0.7, 1.2), sz * 0.15, G.pick(cols), o.alpha || 0.8, -1.5, o.drag || 2.5);
    }
    if (o.smoke) FX.dust(p, o.smoke, { spread: sp, color: 0x5a524a, up: 2.5, size: sz * 1.2, alpha: 0.3 });
  };
  // respingos de água: gotas com gravidade
  const WATER = [0x6fd0ff, 0xbfefff, 0x3a9ad9, 0x9fe4ff];
  FX.splash = (p, n = 10, o = {}) => {
    const sp = o.speed || 4, sz = o.size || 0.3;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(0.2, 1);
      const v = V(Math.cos(a) * r * sp, rnd(0.5, 1.4) * sp * (o.upMul || 1), Math.sin(a) * r * sp);
      if (o.dir) v.addScaledVector(o.dir, rnd(0.3, 1));
      FX.dustS.emit(V(p.x, p.y, p.z), v, rnd(0.4, 0.9) * (o.life || 1), sz * rnd(0.7, 1.3), sz * 0.5, G.pick(o.ice ? [0xeafaff, 0xcfefff, 0xffffff] : WATER), o.alpha || 0.85, 14, 0.6);
    }
    if (!o.noGlow) FX.glow(p, Math.ceil(n / 3), { color: o.ice ? 0xeafaff : 0xbfefff, size: sz * 0.8, speed: sp * 0.4 });
  };
  // ---------- areia, poeira, brasas, faíscas (terra ampliada) ----------
  const lowQ = () => !!(G.Q && G.Q.low);
  const tC = new T.Color(), tC2 = new T.Color();
  // tom de areia variado (3 tons ao redor da cor base): os grãos não ficam todos iguais
  const shadeOf = (base, k) => tC.set(base).offsetHSL(rnd(-0.015, 0.015), rnd(-0.06, 0.04), k);
  // grãos de areia: pequenos, com peso (caem) e tom variado
  FX.grains = (p, n = 10, o = {}) => {
    if (lowQ()) n = Math.ceil(n * 0.4);
    const sp = o.spread != null ? o.spread : 1, up = o.up != null ? o.up : 2, base = o.color || 0xd9bd84, sz = o.size || 0.16;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r = Math.random() * sp;
      const v = V(Math.cos(a) * r * 2 + (o.vx || 0), rnd(0.3, 1) * up + (o.vy || 0), Math.sin(a) * r * 2 + (o.vz || 0));
      if (o.dir) v.addScaledVector(o.dir, rnd(0.5, 1) * (o.dirAmt || 1));
      FX.grainS.emit(V(p.x + Math.cos(a) * r * 0.35, p.y, p.z + Math.sin(a) * r * 0.35), v, rnd(0.5, 1.1) * (o.life || 1), sz * rnd(0.7, 1.3), sz * (o.grow || 0.8), shadeOf(base, rnd(-0.12, 0.08)), o.alpha || 0.95, o.grav != null ? o.grav : 9, o.drag || 1.2, o.orb);
    }
  };
  // nuvem de poeira: cresce devagar, quase parada (camada de trás dos impactos de areia)
  FX.dustBillow = (p, n = 4, o = {}) => {
    if (lowQ()) n = Math.max(1, Math.ceil(n * 0.4));
    const sp = o.spread || 1.2, base = o.color || 0xcfb07a, sz = o.size || 1.1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r = Math.random() * sp;
      const v = V(Math.cos(a) * r * 1.4 + (o.vx || 0), rnd(0.2, 1) * (o.up != null ? o.up : 0.8), Math.sin(a) * r * 1.4 + (o.vz || 0));
      FX.grainS.emit(V(p.x + Math.cos(a) * r * 0.5, p.y + rnd(-0.1, 0.2), p.z + Math.sin(a) * r * 0.5), v, rnd(1.0, 1.8) * (o.life || 1), sz * rnd(0.5, 0.8), sz * rnd(1.8, 2.8), shadeOf(base, rnd(-0.08, 0.06)), o.alpha || 0.38, -0.15, 1.6);
    }
  };
  // brasas: sobem ondulando e esfriam (amarelo -> laranja -> vermelho escuro)
  const EMB = [0xfff2b0, 0xffc04a, 0xff8a2a, 0xff5a1a, 0xc83a12];
  FX.embers = (p, n = 6, o = {}) => {
    if (lowQ()) n = Math.ceil(n * 0.45);
    const sp = o.spread || 0.6;
    for (let i = 0; i < n; i++) {
      const v = V(rnd(-1, 1) * sp * 1.4, rnd(1.2, 3.2) * (o.up || 1), rnd(-1, 1) * sp * 1.4);
      if (o.dir) v.addScaledVector(o.dir, rnd(0.3, 1));
      const c = EMB[Math.min(EMB.length - 1, (Math.random() * Math.random() * EMB.length) | 0)];
      FX.glowS.emit(V(p.x + rnd(-sp, sp) * 0.4, p.y, p.z + rnd(-sp, sp) * 0.4), v, rnd(0.6, 1.5) * (o.life || 1), (o.size || 0.12) * rnd(0.7, 1.4), (o.size || 0.12) * 0.3, c, 0.95, -0.6, 1.1, o.swirl ? { x: p.x, z: p.z, w: rnd(-3, 3), rv: 0.4 } : null);
    }
  };
  // faíscas de metal: rápidas, caem e quicam; cada uma é um rastrinho de 3 pontos (parece um risco)
  FX.sparks = (p, n = 10, o = {}) => {
    if (lowQ()) n = Math.ceil(n * 0.45);
    const sp = o.speed || 9, col = o.color || 0xfff0c0;
    for (let i = 0; i < n; i++) {
      const v = V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * rnd(0.4, 1));
      if (o.dir) v.addScaledVector(o.dir, sp * rnd(0.3, 0.8));
      const life = rnd(0.25, 0.55), s = (o.size || 0.09) * rnd(0.8, 1.3);
      const segs = lowQ() ? 1 : 3;
      for (let k = 0; k < segs; k++) FX.glowS.emit(V(p.x - v.x * 0.014 * k, p.y - v.y * 0.014 * k, p.z - v.z * 0.014 * k), v, life, s * (1 - k * 0.25), s * 0.2, k ? 0xffb050 : col, 1 - k * 0.25, 16, 0.8);
    }
    if (!o.noFlash) FX.glowS.emit(V(p.x, p.y, p.z), V(0, 0, 0), 0.09, (o.size || 0.09) * 9, (o.size || 0.09) * 3, 0xfff6dc, 0.9, 0, 0);
  };
  // fita de rastro que segue um ponto (lâminas, cabos, discos, braços de areia). get() devolve a posição atual.
  // devolve { stop() }: depois do stop a fita encolhe e some.
  const ribV = new T.Vector3(), ribS = new T.Vector3(), ribC = new T.Vector3();
  FX.ribbon = (get, o = {}) => {
    const N = lowQ() ? Math.max(6, (o.n || 16) >> 1) : o.n || 16;
    const pts = []; const p0 = get() || new T.Vector3(); for (let i = 0; i < N; i++) pts.push(p0.clone());
    const pos = new Float32Array(N * 2 * 3), al = new Float32Array(N * 2);
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('alpha', new T.BufferAttribute(al, 1)); g.setIndex(idx);
    const mat = new T.ShaderMaterial({
      uniforms: { uCol: { value: new T.Color(o.color || 0xffffff) }, uA: { value: o.alpha || 0.7 } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(uCol, vA*uA); }',
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: o.normal ? T.NormalBlending : T.AdditiveBlending,
    });
    const m = new T.Mesh(g, mat); m.frustumCulled = false;
    let stopped = false, fade = 1, acc = 0;
    const w = o.w || 0.25, step = o.step || 0.016;
    const h = { stop() { stopped = true; } };
    FX.temp(m, 999, (e2, k, dt) => {
      if (stopped) { fade -= dt / (o.fadeT || 0.25); e2.life = Math.min(e2.life, 0.3); }
      else { const np = get(); if (!np) stopped = true; else { acc += dt; if (acc >= step) { acc = 0; pts.pop(); pts.unshift(np.clone()); } else pts[0].copy(np); } }
      const cam = FX.camera.position;
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[Math.min(N - 1, i + 1)], c0 = pts[Math.max(0, i - 1)];
        ribV.copy(c0).sub(b); ribC.copy(cam).sub(a); ribS.crossVectors(ribV, ribC).normalize();
        const u = i / (N - 1), ww = w * (1 - u) * (o.taper === false ? 1 : 1);
        pos[i * 6] = a.x + ribS.x * ww; pos[i * 6 + 1] = a.y + ribS.y * ww; pos[i * 6 + 2] = a.z + ribS.z * ww;
        pos[i * 6 + 3] = a.x - ribS.x * ww; pos[i * 6 + 4] = a.y - ribS.y * ww; pos[i * 6 + 5] = a.z - ribS.z * ww;
        al[i * 2] = al[i * 2 + 1] = (1 - u) * (1 - u) * Math.max(0, fade);
      }
      g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
      if (o.life && e2.max - e2.life > o.life) stopped = true;
    });
    return h;
  };
  // cor de cada elemento
  FX.elCol =(el) => ({ earth: 0xffc46b, air: 0xcff6ff, fire: 0xff8a2a, water: 0x6fd0ff, smoke: 0xb4a8e0, star: 0xb48cff, web: 0xf4f4ff, heaven: 0xbff7d8, umbra: 0x9a6cff, weather: 0x9ad0ff, causa: 0xff5a3a, volt: 0xfff27a }[el] || 0xffffff);
  // fumaça: nuvens cinzentas que crescem, sobem devagar e somem (no modo leve: menos e menores)
  const SMOKE = [0x5c5a66, 0x75727e, 0x8d8a96, 0x4a4852, 0x9a96a6];
  const SMOKED = [0x2a282e, 0x3a3840, 0x4a4650, 0x221f26];
  FX.smoke = (p, n = 8, o = {}) => {
    const low = G.Q && G.Q.low;
    n = low ? Math.ceil(n * 0.4) : n;
    const sp = o.spread || 1, sz = (o.size || 0.8) * (low ? 0.85 : 1), up = o.up != null ? o.up : 0.9;
    const cols = o.dark ? SMOKED : SMOKE;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * sp;
      const v = V(Math.cos(a) * r * 1.6, rnd(0.3, 1) * up, Math.sin(a) * r * 1.6);
      if (o.dir) v.addScaledVector(o.dir, rnd(0.4, 1));
      FX.dustS.emit(V(p.x + Math.cos(a) * r * 0.25, p.y + rnd(-0.15, 0.15), p.z + Math.sin(a) * r * 0.25), v, rnd(0.7, 1.4) * (o.life || 1), sz * rnd(0.4, 0.7), sz * rnd(1.6, 2.6), o.color || G.pick(cols), o.alpha || 0.5, -0.25, o.drag || 1.8);
    }
    // faíscas violetas (energia da dobra): só no modo bonito
    if (o.spark && !low) FX.glow(p, o.spark, { color: 0xb8a4ff, size: 0.16, speed: 2.2 });
  };
  // explosão de impacto genérica do elemento
  FX.elBurst = (el, p, n = 8, o = {}) => {
    if (el === 'air') FX.wind(p, n, { spread: o.spread || 3, size: 0.45, dir: o.dir });
    else if (el === 'fire') FX.flame(p, n + 4, { spread: o.spread || 1.2, size: 0.55, dir: o.dir, smoke: 2 });
    else if (el === 'water') FX.splash(p, n + 4, { speed: o.speed || 4.5, dir: o.dir });
    else if (el === 'smoke') FX.smoke(p, n + 4, { spread: o.spread || 1.2, dir: o.dir, size: 0.8, spark: 3 });
    else if (el === 'web') FX.glow(p, n + 4, { color: 0xffffff, size: 0.14, speed: o.speed || 4, dir: o.dir });
    else { FX.debris(p, Math.ceil(n / 2), { speed: 4, size: 0.6 }); FX.dust(p, n, { spread: o.spread || 1.2 }); }
  };

  FX.debris = (p, n = 6, o = {}) => {
    const sp = o.speed || 5;
    for (let i = 0; i < n; i++) {
      const d = FX.deb[FX.di]; FX.di = (FX.di + 1) % FX.deb.length;
      d.m.visible = true; d.m.position.set(p.x + rnd(-0.3, 0.3), Math.max(0.1, p.y + rnd(-0.1, 0.3)), p.z + rnd(-0.3, 0.3));
      const a = Math.random() * Math.PI * 2;
      d.v.set(Math.cos(a) * sp * rnd(0.2, 1), sp * rnd(0.6, 1.4) * (o.upMul || 1), Math.sin(a) * sp * rnd(0.2, 1));
      if (o.dir) d.v.addScaledVector(o.dir, o.dirAmt || 3);
      d.r.set(rnd(-10, 10), rnd(-10, 10), rnd(-10, 10));
      d.life = rnd(1.2, 2.2); d.s = (o.size || 1) * rnd(0.6, 1.4);
      d.m.scale.setScalar(d.s);
    }
  };
  // malhas temporárias com atualização própria
  FX.temp = (m, life, upd) => { FX.scene.add(m); FX.meshes.push({ m, life, max: life, upd }); return m; };
  const ringGeo = new T.RingGeometry(0.85, 1, 48); ringGeo.userData.keep = true;
  const sphGeo = new T.SphereGeometry(1, 12, 10); sphGeo.userData.keep = true;
  FX.ring = (p, r0, r1, dur = 0.5, o = {}) => {
    const mat = new T.MeshBasicMaterial({ color: o.color || 0xffffff, transparent: true, opacity: o.alpha || 0.6, side: T.DoubleSide, forceSinglePass: !o.normal, depthWrite: false, blending: o.normal ? T.NormalBlending : T.AdditiveBlending });
    const m = new T.Mesh(o.geo || ringGeo, mat);
    m.position.copy(p);
    if (o.vertical) { m.lookAt(p.clone().add(o.vertical)); } else m.rotation.x = -Math.PI / 2;
    const a0 = mat.opacity;
    return FX.temp(m, dur, (e, k) => { const s = G.lerp(r0, r1, G.E.cubic(k)); m.scale.set(s, s, s); mat.opacity = a0 * (1 - k); });
  };
  FX.crack = (p, size = 2, dur = 4) => {
    const mat = new T.MeshBasicMaterial({ map: FX.crackTex, transparent: true, depthWrite: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: -4 });
    const m = new T.Mesh(new T.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.position.set(p.x, 0.015, p.z);
    m.receiveShadow = true;
    return FX.temp(m, dur, (e, k) => { const s = Math.min(1, k * 12); m.scale.set(s, s, 1); mat.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; });
  };
  const streakGeo = new T.CylinderGeometry(0.02, 0.02, 1, 5, 1, true); streakGeo.rotateX(Math.PI / 2); streakGeo.userData.keep = true;
  FX.streak = (p, dir, len = 2, o = {}) => {
    const mat = new T.MeshBasicMaterial({ color: o.color || 0xf2fdff, transparent: true, opacity: o.alpha || 0.6, depthWrite: false, blending: T.AdditiveBlending });
    const m = new T.Mesh(streakGeo, mat);
    m.position.copy(p); m.lookAt(p.clone().add(dir));
    const w = o.w || 1;
    const sp = o.speed || 18;
    const d = dir.clone().normalize();
    return FX.temp(m, o.life || 0.35, (e, k, dt) => { m.position.addScaledVector(d, sp * dt); m.scale.set(w * (1 - k), w * (1 - k), len * (0.3 + k)); mat.opacity = (o.alpha || 0.6) * (1 - k); });
  };
  // fita curva de vento (arco)
  FX.arc = (c, r, a0, a1, y, o = {}) => {
    const geo = new T.TorusGeometry(r, o.th || 0.04, 4, 24, Math.abs(a1 - a0));
    const mat = new T.MeshBasicMaterial({ color: o.color || 0xf0fcff, transparent: true, opacity: o.alpha || 0.55, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const m = new T.Mesh(geo, mat);
    m.position.set(c.x, y, c.z);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.min(a0, a1);
    if (o.tilt) m.rotation.y = o.tilt;
    const spin = o.spin || 6;
    return FX.temp(m, o.life || 0.45, (e, k, dt) => { m.rotation.z += spin * dt; const s = 1 + k * (o.grow || 0.6); m.scale.set(s, s, 1); mat.opacity = (o.alpha || 0.55) * (1 - k); });
  };
  FX.flash = (p, color = 0xffffff, size = 1.5, dur = 0.15) => {
    const m = new T.Mesh(sphGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending }));
    m.position.copy(p);
    return FX.temp(m, dur, (e, k) => { const s = size * (0.4 + k); m.scale.set(s, s, s); m.material.opacity = 0.45 * (1 - k); });
  };
  // sombra-alvo no chão (aviso de meteoro etc.)
  FX.marker = (p, r, dur, color = 0x501a00) => {
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, depthWrite: false });
    const m = new T.Mesh(new T.CircleGeometry(r, 24), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.02, p.z);
    return FX.temp(m, dur, (e, k) => { mat.opacity = 0.45 * k; const s = 0.4 + 0.6 * k; m.scale.set(s, s, 1); });
  };

  FX.shake = (a) => { FX.shakeAmt = Math.min(1.2, Math.max(FX.shakeAmt, a)); };
  FX.hitstop = (t) => { FX.hitstopT = Math.max(FX.hitstopT, t); };
  FX.slowmo = (scale, t) => { FX.slowScale = scale; FX.slowT = t; };
  FX.screen = (color, dur = 0.25) => {
    const el = document.getElementById('flash');
    if (!el) return;
    el.style.transition = 'none'; el.style.background = color; el.style.opacity = 0.55;
    requestAnimationFrame(() => { el.style.transition = `opacity ${dur}s`; el.style.opacity = 0; });
  };
  FX.text = (p, str, cls = '') => {
    const el = document.createElement('div');
    el.className = 'dmg ' + cls; el.textContent = str;
    document.getElementById('texts').appendChild(el);
    FX.texts.push({ el, p: p.clone().add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))), life: 1.0 });
  };

  FX.update = (dt, rdt) => {
    FX.dustS.update(dt); FX.glowS.update(dt); FX.grainS.update(dt);
    FX.time.value += dt;
    for (const d of FX.deb) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.v.y -= 22 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.r.x * dt; d.m.rotation.y += d.r.y * dt;
      if (d.m.position.y < 0.08 * d.s) { d.m.position.y = 0.08 * d.s; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; d.r.multiplyScalar(0.6); }
      if (d.life < 0.4) d.m.scale.setScalar(d.s * (d.life / 0.4));
      if (d.life <= 0) d.m.visible = false;
    }
    for (let i = FX.meshes.length - 1; i >= 0; i--) {
      const e = FX.meshes[i];
      e.life -= dt;
      const k = 1 - Math.max(0, e.life) / e.max;
      if (e.upd) e.upd(e, k, dt);
      if (e.life <= 0) { FX.scene.remove(e.m); if (e.m.material && e.m.material.dispose) e.m.material.dispose(); if (e.m.geometry && !e.m.geometry.userData.keep) e.m.geometry.dispose(); FX.meshes.splice(i, 1); }
    }
    // números de dano
    const cam = FX.camera, w = G.split ? Math.floor(innerWidth / 2) : innerWidth, h = innerHeight; // tela dividida: números na metade do Jogador 1
    for (let i = FX.texts.length - 1; i >= 0; i--) {
      const t = FX.texts[i];
      t.life -= rdt; t.p.y += rdt * 1.2;
      tmp.copy(t.p).project(cam);
      t.el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${1 + Math.max(0, t.life - 0.8) * 3})`;
      t.el.style.opacity = Math.min(1, t.life * 2);
      if (t.life <= 0 || tmp.z > 1) { t.el.remove(); FX.texts.splice(i, 1); }
    }
  };
})();
