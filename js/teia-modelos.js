// TEIA — MODELOS (G.TeiaV): tudo o que a dobra de teia cria além do próprio lutador.
// Marionetes de madeira laqueada com juntas aparentes, areia de ferro, espectro de fios, gato do destino, grimório,
// agulha, patas mecânicas, asas de grifo, linhas cósmicas e ecos holográficos de outros trajes.
// Convenções: frente = +Z, pés em y = 0, metros (o lutador tem ~1,8 m). Cada função devolve um THREE.Group novo com
// userData.parts (juntas para girar) e userData.anchor (onde os fios do marionetista se prendem).
// Geometrias e materiais são compartilhados entre cópias (geometria com userData.keep = true; materiais nunca descartados).
(function () {
  const T = THREE, V3 = T.Vector3;
  const low = () => !!(G.Q && (G.Q.low || G.Q.level >= 2));
  const keep = (g) => { g.userData.keep = true; return g; };
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; // sorteio com semente
  const TIME = (G.FX && G.FX.time) || { value: 0 };
  const GC = {}, MC = {};
  const geo = (k, fn) => { const kk = k + (low() ? '_l' : ''); return GC[kk] || (GC[kk] = keep(fn(low()))); };
  const mc = (k, fn) => MC[k] || (MC[k] = fn());
  const sh = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
  const piv = (parent, x = 0, y = 0, z = 0) => { const o = new T.Group(); o.position.set(x, y, z); if (parent) parent.add(o); return o; };
  const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = sh(new T.Mesh(g, m)); o.position.set(x, y, z); if (parent) parent.add(o); return o; };
  const strip = (g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; };

  // ======================================================================
  // GEOMETRIA
  // ======================================================================
  // junta várias geometrias (posição + normal [+ cor]) numa só; aceita [geo, matriz] para posicionar
  const _m = new T.Matrix4();
  function join(list) {
    const pos = [], nor = [], col = [], idx = []; let off = 0; const hasC = list.every((e) => (e.isBufferGeometry ? e : e[0]).attributes.color);
    for (const e of list) {
      let g = e.isBufferGeometry ? e : e[0]; g = strip(g.clone()); if (!e.isBufferGeometry) g.applyMatrix4(e[1]);
      if (!g.attributes.normal) g.computeVertexNormals();
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, flip = !e.isBufferGeometry && e[1].determinant() < 0;
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); if (hasC) col.push(C.getX(i), C.getY(i), C.getZ(i)); }
      const I = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i);
      for (let t = 0; t < I.length; t += 3) if (flip) idx.push(I[t] + off, I[t + 2] + off, I[t + 1] + off); else idx.push(I[t] + off, I[t + 1] + off, I[t + 2] + off);
      off += P.count; g.dispose();
    }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    if (hasC) out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.setIndex(idx); out.computeBoundingSphere(); return out;
  }
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => _m.clone().compose(new V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new V3(sx, sy, sz));
  // torno: pontos [raio, altura] de baixo para cima
  const lathe = (pts, seg) => strip(new T.LatheGeometry(pts.map((p) => new T.Vector2(Math.max(0.0001, p[0]), p[1])), seg));
  // perfil de membro: de y = 0 até y = -len, raio r0 -> r1, barriga no meio e pontas arredondadas
  function limbG(len, r0, r1, bul = 0.1, seg = 12) {
    const pts = [], n = 10;
    for (let i = 0; i <= 3; i++) { const a = (i / 3) * Math.PI / 2; pts.push([Math.sin(a) * r1, -len - Math.cos(a) * r1 * 0.5 + r1 * 0.5]); }
    for (let i = 1; i < n; i++) { const t = 1 - i / n, r = (r0 + (r1 - r0) * t) * (1 + bul * Math.sin(Math.PI * t)); pts.push([r, -t * len]); }
    for (let i = 3; i >= 0; i--) { const a = (i / 3) * Math.PI / 2; pts.push([Math.sin(a) * r0, Math.cos(a) * r0 * 0.5]); }
    return lathe(pts, seg);
  }
  // tubo com raio variável ao longo de pontos (cauda, chifre, lâmina curva, fio)
  function sweep(pts, rf, o = {}) {
    const n = o.n || 16, m = o.m || 8, cv = new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new V3(...p))), !!o.closed, 'centripetal');
    const fr = cv.computeFrenetFrames(n, !!o.closed), pos = [], idx = [], p = new V3(), sx = o.sx || 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n; cv.getPointAt(u, p); const r = typeof rf === 'function' ? rf(u) : rf, N = fr.normals[i], B = fr.binormals[i];
      for (let j = 0; j < m; j++) { const a = (j / m) * 6.2832, c = Math.cos(a) * r * sx, s = Math.sin(a) * r; pos.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s); if (i < n) { const q = i * m + j, w = i * m + ((j + 1) % m); idx.push(q, w, q + m, w, w + m, q + m); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // forma 2D extrudada (lâminas, penas, emblemas), centrada na espessura
  function slab(pts, depth, bevel = 0.002, curve = 8) {
    const s = new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1])));
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curve });
    g.translate(0, 0, -depth / 2); return strip(g);
  }
  // ruído de vértice estável (hash da posição): madeira entalhada, pano rasgado
  const hash = (x, y, z) => { const h = Math.sin(Math.round(x * 1e3) * 12.9898 + Math.round(y * 1e3) * 78.233 + Math.round(z * 1e3) * 37.719) * 43758.5453; return h - Math.floor(h); };
  function dent(g, amt) { const P = g.attributes.position; g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const k = (hash(P.getX(i), P.getY(i), P.getZ(i)) - 0.5) * amt; P.setXYZ(i, P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k); } g.computeVertexNormals(); return g; }
  // junta as malhas paradas de cada junta que usam o mesmo material (menos chamadas de desenho); o que está em parts fica solto
  function compact(root, U) {
    const prot = new Set(), walk = (v) => { if (!v) return; if (v.isObject3D) prot.add(v); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === 'object') Object.values(v).forEach(walk); };
    walk(U); root.updateMatrixWorld(true);
    const nodes = []; root.traverse((o) => { if (!o.isMesh) nodes.push(o); });
    for (const n of nodes) {
      const by = new Map();
      for (const c of n.children) if (c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && !c.children.length && !prot.has(c) && !Array.isArray(c.material) && c.visible) { const k = c.material.uuid + (c.castShadow ? 's' : ''); if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
      for (const list of by.values()) {
        if (list.length < 2) continue;
        const hasC = list.every((c) => c.geometry.attributes.color), L = list.map((c) => { c.updateMatrix(); let gg = c.geometry; if (!hasC && gg.attributes.color) { gg = gg.clone(); gg.deleteAttribute('color'); } return [gg, c.matrix]; });
        const m = sh(new T.Mesh(join(L), list[0].material), list[0].castShadow); n.add(m);
        for (const c of list) { n.remove(c); if (!c.geometry.userData.keep) c.geometry.dispose(); }
      }
    }
    return root;
  }
  // pinta a geometria com uma cor por vértice (para juntar peças de cores diferentes numa malha só)
  function paint(g, hex) { const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }

  // ======================================================================
  // MATERIAIS
  // ======================================================================
  const NOISE = `
  float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  // madeira laqueada: veios compridos ao longo do eixo da peça, anéis finos e um brilho de verniz nas bordas
  function wood(hex, o = {}) {
    return mc('w' + hex + '_' + (o.r || '') + (o.vc ? 'v' : ''), () => {
      const m = new T.MeshStandardMaterial({ color: hex, roughness: o.r || 0.3, metalness: 0.05, vertexColors: !!o.vc });
      m.onBeforeCompile = (s) => {
        s.vertexShader = 'varying vec3 vOp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;');
        s.fragmentShader = 'varying vec3 vOp;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float n = n3(vOp * vec3(14., 1.6, 14.)), f = n3(vOp * vec3(60., 6., 60.));
          float g = sin((vOp.x * .8 + vOp.z) * 70. + n * 7.) * .5 + .5;
          diffuseColor.rgb *= .8 + .16 * g + .1 * f; }`).replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, v), 0., 1.), 3.); outgoingLight += vec3(.9, .85, .8) * fr * .12; }
        #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'teia-madeira';
      return m;
    });
  }
  const M = {
    brass: () => mc('brass', () => new T.MeshStandardMaterial({ color: 0xc09048, roughness: 0.32, metalness: 0.65 })),
    iron: () => mc('iron', () => new T.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.42, metalness: 0.6 })),
    blk: () => mc('blk', () => new T.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 0.6 })),
    eyeW: () => mc('eyeW', () => new T.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.15 })),
    glint: () => mc('glint', () => new T.MeshBasicMaterial({ color: 0xffffff })),
    steel: () => mc('steel', () => new T.MeshStandardMaterial({ color: 0xc8ccd6, roughness: 0.18, metalness: 0.85 })),
    cloth: (hex) => mc('c' + hex, () => new T.MeshStandardMaterial({ color: hex, roughness: 0.92, side: T.DoubleSide })),
    iris: (hex, e = 0.35) => mc('i' + hex + e, () => new T.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: e, roughness: 0.2 })),
    glow: (hex) => mc('g' + hex, () => new T.MeshBasicMaterial({ color: hex, toneMapped: false })),
  };

  // ======================================================================
  // MARIONETES — peças comuns
  // ======================================================================
  const SEG = () => (low() ? 8 : 14);
  // junta aparente: esfera com pino atravessado
  function joint(parent, r, jm, x = 0, y = 0, z = 0) {
    mesh(geo('jb' + r, () => strip(new T.SphereGeometry(r, SEG(), Math.max(6, SEG() * 0.6 | 0)))), jm, parent, x, y, z);
    if (!low()) mesh(geo('jp' + r, () => { const g = strip(new T.CylinderGeometry(r * 0.32, r * 0.32, r * 2.5, 8)); g.rotateZ(Math.PI / 2); return g; }), M.brass(), parent, x, y, z);
  }
  // olho de vidro: branco, íris, pupila e brilho
  function eye(parent, x, y, z, r, iris, o = {}) {
    const e = piv(parent, x, y, z); e.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    const w = mesh(geo('eW', () => strip(new T.SphereGeometry(1, 14, 10))), o.white || M.eyeW(), e); w.scale.set(r, r * (o.sq || 1), r * 0.7); w.castShadow = false;
    const ir = mesh(geo('eI', () => strip(new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.32))), M.iris(iris, o.e != null ? o.e : 0.35), e, 0, 0, 0); ir.rotation.x = Math.PI / 2; ir.scale.setScalar(r * 1.02); ir.scale.y = r * 0.72;
    const pu = mesh(geo('eP', () => strip(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.16))), M.blk(), e); pu.rotation.x = Math.PI / 2; pu.scale.set(r * 1.04, r * 0.72, r * 1.04);
    const gl = mesh(geo('eG', () => strip(new T.SphereGeometry(1, 6, 4))), M.glint(), e, r * 0.3, r * 0.3 * (o.sq || 1), r * 0.62); gl.scale.setScalar(r * 0.16); gl.castShadow = false;
    return e;
  }
  // mão de marionete: palma, quatro dedos em dois gomos e polegar (uma malha só)
  const handG = () => geo('hand', (lo) => {
    const L = [[strip(new T.SphereGeometry(1, lo ? 8 : 12, lo ? 6 : 8)), at(0, -0.045, 0, 0, 0, 0, 0.042, 0.055, 0.02)]];
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.019, l = 0.05 - Math.abs(i - 1.5) * 0.006; L.push([strip(new T.CapsuleGeometry(0.0085, l, 2, 6)), at(x, -0.1 - l * 0.4, 0.006, 0.25, 0, 0)]); }
    L.push([strip(new T.CapsuleGeometry(0.01, 0.035, 2, 6)), at(0.04, -0.05, 0.02, 0.4, 0, -0.7)]);
    return join(L);
  });
  // cabeça em ovo cortada na boca: topo (parado) e queixo (articulado em parts.jaw)
  function headParts(parent, o) {
    const h = o.h || 0.25, w = o.w || 0.11, md = o.mouth || 0.075, seg = SEG() + 4;
    const egg = (y) => { const t = clamp(y / h); return w * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.85)))) * (0.82 + 0.18 * t); };
    const prof = (y0, y1) => { const pts = [], n = 12; for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n; pts.push([egg(y), y]); } return pts; };
    const fl = o.flat || 0.95;
    const top = geo('hT' + h + w + fl, () => { const pts = prof(0.002, h); pts.unshift([0, 0.002]); const g = lathe(pts, seg); g.scale(1, 1, fl); return g; });
    // queixo articulado: casca na frente de baixo do rosto (as linhas da boca descem dos cantos, como num boneco de ventríloquo)
    const jawG = geo('hJ' + h + w + md + fl, () => { const pts = prof(0.004, md).map((p) => [p[0] + 0.004, p[1]]); const g = strip(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg, -0.8, 1.6)); g.translate(0, -md, 0); g.scale(1, 1, fl); return g; });
    const head = mesh(top, o.mat, parent, 0, 0, 0);
    mesh(geo('hMo' + w, () => { const g = strip(new T.CircleGeometry(1, 16)); g.scale(0.026, 0.008, 1); return g; }), M.blk(), parent, 0, md - 0.004, w * fl * 0.9 + 0.004);
    const jaw = piv(parent, 0, md, -0.02); const jm = mesh(jawG, o.mat, jaw, 0, 0, 0.02);
    // nariz entalhado e orelhas
    if (o.nose !== false) mesh(geo('nose', () => { const g = strip(new T.ConeGeometry(0.018, 0.05, 4)); g.rotateX(Math.PI / 2 + 0.35); g.scale(0.8, 1, 1); return g; }), o.mat, parent, 0, md + 0.04, w * (o.flat || 0.95) + 0.008);
    if (o.ears !== false) for (const s of [1, -1]) { const e = mesh(geo('ear', () => { const g = strip(new T.SphereGeometry(0.026, 8, 6)); g.scale(0.45, 1, 0.8); return g; }), o.mat, parent, s * w * 0.98, md + 0.05, -0.01); }
    return { head, jaw, jm };
  }
  // corpo humano genérico de marionete. o: { wood, skin, joint, s, torso: [[r, y]...], shoulder, hip, thin }
  function figure(o) {
    const g = new T.Group(), U = {}, wd = o.wood, sk = o.skin || wd, jm = o.joint || M.brass(), k = o.k || 1, seg = SEG();
    U.body = piv(g, 0, 0.95, 0);
    mesh(geo('pel' + k, () => { const g2 = lathe([[0.0, -0.1], [0.1, -0.09], [0.15 * k, -0.03], [0.16 * k, 0.03], [0.13 * k, 0.09], [0, 0.1]], seg); g2.scale(1, 1, 0.72); return g2; }), wd, U.body);
    U.chest = piv(U.body, 0, 0.11, 0);
    const tp = o.torso || [[0.0, 0.0], [0.12, 0.01], [0.13 * k, 0.12], [0.17 * k, 0.28], [0.2 * k, 0.4], [0.17 * k, 0.47], [0.06, 0.52], [0, 0.53]];
    mesh(geo('tor' + JSON.stringify(tp), () => { const g2 = lathe(tp, seg + 2); g2.scale(1, 1, 0.68); return g2; }), wd, U.chest);
    joint(U.chest, 0.06 * k, jm, 0, 0.005, 0);
    mesh(geo('neck', () => strip(new T.CylinderGeometry(0.04, 0.048, 0.1, 10))), sk, U.chest, 0, 0.55, 0);
    U.head = piv(U.chest, 0, 0.6, 0);
    const sw = (o.shoulder || 0.215) * k;
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      U['arm' + n] = piv(U.chest, s * sw, 0.42, 0); joint(U['arm' + n], 0.05 * k, jm);
      mesh(geo('ua' + k, () => limbG(0.27, 0.045 * k, 0.036 * k, 0.12, seg)), wd, U['arm' + n], 0, -0.03, 0);
      U['fore' + n] = piv(U['arm' + n], 0, -0.31, 0); joint(U['fore' + n], 0.038 * k, jm);
      mesh(geo('fa' + k, () => limbG(0.24, 0.036 * k, 0.028 * k, 0.12, seg)), wd, U['fore' + n], 0, -0.03, 0);
      U['hand' + n] = piv(U['fore' + n], 0, -0.29, 0); joint(U['hand' + n], 0.024, jm);
      const hm = mesh(handG(), sk, U['hand' + n], 0, -0.01, 0); hm.scale.x = s;
      U['leg' + n] = piv(U.body, s * 0.095 * k, -0.06, 0); joint(U['leg' + n], 0.06 * k, jm);
      mesh(geo('th' + k, () => limbG(0.38, 0.065 * k, 0.045 * k, 0.1, seg)), wd, U['leg' + n], 0, -0.03, 0);
      U['shin' + n] = piv(U['leg' + n], 0, -0.43, 0); joint(U['shin' + n], 0.045 * k, jm);
      mesh(geo('sh' + k, () => limbG(0.36, 0.048 * k, 0.034 * k, 0.14, seg)), wd, U['shin' + n], 0, -0.03, 0);
      U['foot' + n] = piv(U['shin' + n], 0, -0.42, 0); joint(U['foot' + n], 0.03 * k, jm);
      mesh(geo('ft' + k, () => { const g2 = strip(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)); g2.scale(0.05 * k, 0.05, 0.12 * k); g2.translate(0, -0.05, 0.05); return g2; }), wd, U['foot' + n]);
    }
    U.anchor = piv(U.head, 0, 0.3, 0); U.tp = tp; U.k = k;
    return { g, U };
  }
  // pano que cai: cone aberto com barra rasgada e dobras
  function drape(r0, r1, len, o = {}) {
    return geo('dr' + [r0, r1, len, o.open || 0, o.tear || 0, o.seed || 1].join('_'), (lo) => {
      const seg = lo ? 16 : 32, rows = lo ? 5 : 10, g = new T.CylinderGeometry(r0, r1, len, seg, rows, true, o.open ? o.open / 2 : 0, Math.PI * 2 - (o.open || 0)), P = g.attributes.position, rd = rng(o.seed || 1);
      const cut = Array.from({ length: seg + 1 }, () => rd());
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = (len / 2 - y) / len, a = Math.atan2(x, z), j = Math.round(((a / 6.2832 + 1) % 1) * seg);
        const fold = 1 + 0.06 * Math.sin(a * (o.folds || 9)) * u;
        let yy = y; if (u > 0.98) yy -= (o.tear || 0) * cut[j % (seg + 1)];
        P.setXYZ(i, x * fold, yy, z * fold * (o.flat || 1));
      }
      g.translate(0, -len / 2, 0); return strip(g);
    });
  }
  // lâmina de faca: curvada, fio de um lado (para braços, rabos, leques)
  const bladeG = (len, w, cur = 0.15) => geo('bl' + len + w + cur, () => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([w * (1 - t) * (0.6 + 0.4 * Math.sin(Math.PI * t * 0.9)) + cur * t * t * w * 3, -t * len]); } for (let i = 8; i >= 0; i--) { const t = i / 8; pts.push([-w * 0.25 * (1 - t) + cur * t * t * w * 3, -t * len]); } const g = slab(pts, 0.008, 0.0015); return g; });

  // ======================================================================
  // MARIONETES — cada tipo com silhueta própria
  // ======================================================================
  const PUP = {};
  // GRALHA: corcunda, capa com gola alta, cabelo arrepiado, três olhos, boca de dentes e quatro braços com lâminas
  PUP.gralha = () => {
    const wd = wood(0x4a3a34), face = wood(0x5a4a44), { g, U } = figure({ wood: wd, skin: face, k: 1.02, torso: [[0, 0], [0.12, 0.01], [0.14, 0.14], [0.18, 0.3], [0.21, 0.42], [0.2, 0.48], [0.07, 0.53], [0, 0.54]] });
    U.chest.rotation.x = 0.28; U.head.rotation.x = -0.2; U.body.position.y = 0.93;
    const hp = headParts(U.head, { mat: face, h: 0.26, w: 0.105, mouth: 0.085 }); U.jaw = hp.jaw;
    // dentes de serra na boca e listras roxas pintadas no rosto
    const tm = M.eyeW();
    mesh(geo('teeth', () => { const L = []; for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.1; L.push([strip(new T.ConeGeometry(0.008, 0.022, 4)), at(Math.sin(a) * 0.088, 0.077, Math.cos(a) * 0.085, Math.PI, 0, 0)]); } return join(L); }), tm, U.head);
    mesh(geo('teethB', () => { const L = []; for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 1.9; L.push([strip(new T.ConeGeometry(0.007, 0.02, 4)), at(Math.sin(a) * 0.084, -0.008, Math.cos(a) * 0.08 + 0.02)]); } return join(L); }), tm, U.jaw);
    const paint = M.cloth(0x6a2a86);
    for (const s of [1, -1]) { const st = mesh(geo('stripe', () => strip(new T.BoxGeometry(0.01, 0.07, 0.006))), paint, U.head, s * 0.048, 0.06, 0.093); st.rotation.set(-0.35, s * 0.42, 0); }
    eye(U.head, 0.042, 0.135, 0.088, 0.019, 0xd8b040, { ry: 0.35 }); eye(U.head, -0.042, 0.135, 0.088, 0.019, 0xd8b040, { ry: -0.35 });
    eye(U.head, 0, 0.19, 0.095, 0.016, 0xd8b040, { rz: Math.PI / 2, sq: 0.6, rx: -0.4 }); // o terceiro, de pé na testa
    // cabelo arrepiado: espetos para trás e para cima
    mesh(geo('spikes', (lo) => { const L = [], rd = rng(5), n = lo ? 10 : 18; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * 3.4 + (rd() - 0.5) * 0.3, up = 0.15 + rd() * 0.12, len = 0.14 + rd() * 0.1; L.push([strip(new T.ConeGeometry(0.03, len, 5)), at(Math.sin(a) * 0.08, up + 0.02, -0.03 - Math.cos(a) * 0.06, -1.1 - rd() * 0.5 + Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.9)]); } return join(L); }), wood(0x141012), U.head);
    // capa com gola alta (pano escuro), presa no peito
    const cape = mesh(drape(0.24, 0.48, 1.05, { open: 1.2, tear: 0.12, seed: 3, folds: 11, flat: 0.8 }), M.cloth(0x3b3436), U.chest, 0, 0.52, -0.02); cape.rotation.x = -0.28;
    mesh(geo('collar', () => { const g2 = strip(new T.CylinderGeometry(0.13, 0.2, 0.16, 18, 1, true, Math.PI * 0.35, Math.PI * 1.3)); g2.translate(0, 0.08, 0); return g2; }), M.cloth(0x2a2426), U.chest, 0, 0.5, -0.03).rotation.y = Math.PI;
    // segundo par de braços (mais baixo, sai das costelas)
    const jm = M.brass(); U.arms = [U.armL, U.armR]; U.blades = [];
    for (const [s, n] of [[1, 'L2'], [-1, 'R2']]) {
      const a = (U['arm' + n] = piv(U.chest, s * 0.2, 0.22, 0.04)); joint(a, 0.042, jm);
      mesh(geo('ua2', () => limbG(0.24, 0.038, 0.032, 0.1, SEG())), wd, a, 0, -0.03, 0);
      const f = (U['fore' + n] = piv(a, 0, -0.27, 0)); joint(f, 0.032, jm); mesh(geo('fa2', () => limbG(0.22, 0.032, 0.026, 0.1, SEG())), wd, f, 0, -0.03, 0);
      const h = (U['hand' + n] = piv(f, 0, -0.26, 0)); const hm = mesh(handG(), face, h); hm.scale.set(0.9 * s, 0.9, 0.9);
      a.rotation.set(-0.3, 0, s * 0.95); f.rotation.x = -1.1; U.arms.push(a);
    }
    // lâminas que saem dos antebraços (parts.blades[i].position.y: 0 recolhida, -0.2 para fora; ou setBlades)
    for (const n of ['L', 'R', 'L2', 'R2']) { const b = piv(U['fore' + n], 0, -0.12, 0.02); mesh(bladeG(0.32, 0.03), M.steel(), b).rotation.y = Math.PI / 2; U.blades.push(b); }
    U.armL.rotation.set(-0.2, 0, 0.25); U.armR.rotation.set(-0.2, 0, -0.25); U.foreL.rotation.x = -0.5; U.foreR.rotation.x = -0.5;
    U.legL.rotation.set(0.15, 0, 0.08); U.legR.rotation.set(0.15, 0, -0.08); U.shinL.rotation.x = -0.3; U.shinR.rotation.x = -0.3;
    g.userData.setBlades = (k) => { for (const b of U.blades) { b.position.y = -0.12 - 0.2 * k; b.visible = k > 0.02; } };
    g.userData.setBlades(1);
    return { g, U };
  };
  // BESOURO: baixo e largo, o tronco é um caixão de seis lados que abre ao meio (lidL/lidR) com espetos por dentro
  PUP.besouro = () => {
    const wd = wood(0x1f2a24), dark = wood(0x101512), gold = M.brass(), red = M.cloth(0x4a0c10), g = new T.Group(), U = {}, seg = SEG();
    U.body = piv(g, 0, 0.62, 0);
    // contorno do caixão (de frente): estreito embaixo, largo nos ombros
    const out = [[0, -0.42], [0.22, -0.42], [0.36, 0.25], [0.26, 0.62], [0, 0.62]], full = [...out, ...out.slice(1, -1).reverse().map((p) => [-p[0], p[1]])];
    const D = 0.5; // fundo
    const box = geo('coffin', () => { const s = new T.Shape(full.map((p) => new T.Vector2(p[0], p[1]))), h = new T.Path(full.map((p) => new T.Vector2(p[0] * 0.84, p[1] * 0.9 + 0.02)).reverse()); s.holes.push(h); const g2 = strip(new T.ExtrudeGeometry(s, { depth: D - 0.06, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 })); g2.translate(0, 0, -D / 2); return g2; });
    mesh(box, wd, U.body);
    mesh(geo('cofBack', () => { const g2 = slab(full, 0.05, 0.01); g2.translate(0, 0, -D / 2 - 0.0); return g2; }), wd, U.body);
    // por dentro: forro vermelho e espetos
    mesh(geo('cofIn', () => { const g2 = slab(full.map((p) => [p[0] * 0.84, p[1] * 0.9 + 0.02]), 0.01, 0); g2.translate(0, 0, -D / 2 + 0.04); return g2; }), red, U.body);
    mesh(geo('cofSp', (lo) => { const L = [], rd = rng(9); for (let i = 0; i < (lo ? 8 : 16); i++) { const y = -0.3 + rd() * 0.8, x = (rd() - 0.5) * 0.4; L.push([strip(new T.ConeGeometry(0.018, 0.12, 5)), at(x, y, -D / 2 + 0.1, Math.PI / 2, 0, 0)]); } return join(L); }), M.steel(), U.body);
    // tampas: cada metade gira na dobradiça da borda de fora
    const half = (s) => { const pts = s > 0 ? out : out.map((p) => [-p[0], p[1]]).reverse(); return pts; };
    for (const [s, n] of [[1, 'lidL'], [-1, 'lidR']]) {
      const hinge = (U[n] = piv(U.body, s * 0.36, 0, D / 2 - 0.02));
      const lid = mesh(geo('lid' + s, () => { const g2 = slab(half(s).map((p) => [p[0] - s * 0.36, p[1]]), 0.045, 0.008); return g2; }), wd, hinge, 0, 0, 0.02);
      // moldura dourada e tachas
      mesh(geo('lidT' + s, () => { const pts = half(s).map((p) => [p[0] - s * 0.36, p[1]]), cx = -s * 0.17, cy = 0.1, sh2 = new T.Shape(pts.map((p) => new T.Vector2(cx + (p[0] - cx) * 0.9, cy + (p[1] - cy) * 0.92))); sh2.holes.push(new T.Path(pts.map((p) => new T.Vector2(cx + (p[0] - cx) * 0.72, cy + (p[1] - cy) * 0.8)).reverse())); return strip(new T.ExtrudeGeometry(sh2, { depth: 0.012, bevelEnabled: false })); }), gold, hinge, 0, 0, 0.042);
      mesh(geo('lidK' + s, () => { const L = []; for (const [x, y] of [[0.17, 0.5], [0.12, 0.1], [0.1, -0.3]]) L.push([strip(new T.SphereGeometry(0.018, 8, 5)), at(-s * x, y, 0.05)]); return join(L); }), gold, hinge);
      mesh(geo('lidS' + s, (lo) => { const L = [], rd = rng(4 + s); for (let i = 0; i < (lo ? 4 : 8); i++) L.push([strip(new T.ConeGeometry(0.015, 0.1, 5)), at(-s * (0.08 + rd() * 0.2), -0.25 + rd() * 0.7, -0.04, -Math.PI / 2, 0, 0)]); return join(L); }), M.steel(), hinge);
    }
    // cabeça redonda no topo: três olhos, chifre curvo e queixo
    U.head = piv(U.body, 0, 0.66, 0.02);
    const hp = headParts(U.head, { mat: wood(0x2a3530), h: 0.2, w: 0.11, mouth: 0.06, ears: false, flat: 1.05 }); U.jaw = hp.jaw;
    eye(U.head, 0.05, 0.1, 0.1, 0.022, 0xc83020, { ry: 0.4, e: 0.6 }); eye(U.head, -0.05, 0.1, 0.1, 0.022, 0xc83020, { ry: -0.4, e: 0.6 }); eye(U.head, 0, 0.145, 0.105, 0.018, 0xc83020, { e: 0.6 });
    mesh(geo('horn', () => sweep([[0, 0.17, 0.04], [0, 0.26, 0.1], [0, 0.34, 0.06], [0, 0.38, -0.04]], (u) => 0.03 * (1 - u) + 0.003, { n: 12, m: 7 })), dark, U.head);
    // braços grossos de três juntas e pernas curtas
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      U['arm' + n] = piv(U.body, s * 0.4, 0.45, 0); joint(U['arm' + n], 0.065, gold);
      mesh(geo('bua', () => limbG(0.26, 0.06, 0.05, 0.15, seg)), wd, U['arm' + n], 0, -0.04, 0);
      U['fore' + n] = piv(U['arm' + n], 0, -0.31, 0); joint(U['fore' + n], 0.05, gold); mesh(geo('bfa', () => limbG(0.24, 0.05, 0.045, 0.15, seg)), wd, U['fore' + n], 0, -0.04, 0);
      U['hand' + n] = piv(U['fore' + n], 0, -0.29, 0); const hm = mesh(handG(), wd, U['hand' + n]); hm.scale.set(1.4 * s, 1.3, 1.4);
      U['arm' + n].rotation.z = s * 0.35; U['fore' + n].rotation.x = -0.4;
      U['leg' + n] = piv(U.body, s * 0.16, -0.4, 0); joint(U['leg' + n], 0.06, gold);
      mesh(geo('bth', () => limbG(0.18, 0.07, 0.06, 0.1, seg)), wd, U['leg' + n], 0, -0.03, 0);
      U['shin' + n] = piv(U['leg' + n], 0, -0.22, 0); joint(U['shin' + n], 0.055, gold); mesh(geo('bsh', () => limbG(0.14, 0.06, 0.05, 0.1, seg)), wd, U['shin' + n], 0, -0.03, 0);
      mesh(geo('bft', () => { const g2 = strip(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)); g2.scale(0.07, 0.06, 0.13); g2.translate(0, -0.2, 0.05); return g2; }), wd, U['shin' + n]);
      U['leg' + n].rotation.z = s * 0.15;
    }
    U.anchor = piv(U.body, 0, 0.62, 0);
    g.userData.setOpen = (k) => { U.lidL.rotation.y = k * 1.9; U.lidR.rotation.y = -k * 1.9; };
    return { g, U };
  };
  // LAGARTO: réptil de quatro patas, cabeça chata de boca larga, cauda em gomos e casco de placas que abre em duas metades
  PUP.lagarto = () => {
    const wd = wood(0x6b4a2c), belly = wood(0xb08a5a), shellM = wood(0x33241a, { r: 0.25 }), gold = M.brass(), g = new T.Group(), U = {}, seg = SEG();
    U.body = piv(g, 0, 0.62, 0);
    mesh(geo('lzB', () => { const g2 = lathe([[0, -0.75], [0.12, -0.7], [0.26, -0.45], [0.32, -0.05], [0.3, 0.35], [0.2, 0.62], [0.1, 0.7], [0, 0.72]], seg + 4); g2.rotateX(Math.PI / 2); g2.scale(1.05, 0.62, 1); return g2; }), wd, U.body);
    mesh(geo('lzBel', () => { const g2 = strip(new T.BoxGeometry(0.4, 0.03, 1.1, 1, 1, 6)); return g2; }), belly, U.body, 0, -0.17, 0);
    // casco: duas metades de cúpula com placas (gomos levantados) presas na linha da coluna
    U.shell = piv(U.body, 0, 0.1, -0.05);
    const half = geo('lzSh', (lo) => {
      const g2 = new T.SphereGeometry(1, lo ? 12 : 24, lo ? 8 : 14, 0, Math.PI, 0, Math.PI / 2), P = g2.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), b = Math.acos(clamp(y)), pl = Math.abs(Math.sin(a * 5)) * Math.abs(Math.sin(b * 4)), k = 1 + 0.06 * Math.pow(pl, 0.3); P.setXYZ(i, x * k, y * k, z * k); }
      g2.rotateY(-Math.PI / 2); g2.rotateZ(-Math.PI / 2); g2.scale(1, 1, 1); g2.computeVertexNormals(); return strip(g2);
    });
    for (const [s, n] of [[1, 'shellL'], [-1, 'shellR']]) {
      const h = (U[n] = piv(U.shell, 0, 0.32, 0)); // dobradiça na linha da coluna
      mesh(half, shellM, h, 0, -0.32, 0).scale.set(0.42 * s, 0.32, 0.72);
      mesh(geo('lzRim', () => { const g2 = strip(new T.TorusGeometry(1, 0.035, 6, 24, Math.PI)); g2.rotateZ(-Math.PI / 2); g2.rotateX(Math.PI / 2); return g2; }), gold, h, 0, -0.32, 0).scale.set(0.42 * s, 1, 0.72);
      // por dentro: tubos lançadores (aparecem quando o casco abre)
      mesh(geo('lzTub', (lo) => { const L = []; for (let i = 0; i < (lo ? 3 : 6); i++) for (let r = 0; r < 2; r++) L.push([strip(new T.CylinderGeometry(0.03, 0.035, 0.1, 8, 1, true)), at(0.08 + r * 0.1, 0.06 + (1 - r) * 0.04, -0.4 + i * 0.16, 0, 0, -0.5)]); return join(L); }), M.iron(), U.shell).scale.x = s;
    }
    // espinhos dourados da coluna entre as metades
    mesh(geo('lzSp', () => { const L = []; for (let i = 0; i < 7; i++) L.push([strip(new T.ConeGeometry(0.03, 0.09, 5)), at(0, 0.33, -0.5 + i * 0.16)]); return join(L); }), gold, U.shell);
    // cabeça e mandíbula
    U.head = piv(U.body, 0, 0.06, 0.68);
    mesh(geo('lzH', () => { const g2 = lathe([[0, 0], [0.12, 0.02], [0.17, 0.12], [0.15, 0.28], [0.08, 0.36], [0, 0.37]], seg); g2.rotateX(Math.PI / 2); g2.scale(1.1, 0.45, 1); return g2; }), wd, U.head, 0, 0.03, -0.02);
    U.jaw = piv(U.head, 0, -0.02, 0.02); mesh(geo('lzJ', () => { const g2 = lathe([[0, 0], [0.12, 0.02], [0.16, 0.12], [0.13, 0.28], [0, 0.33]], seg); g2.rotateX(Math.PI / 2); g2.scale(1.05, 0.22, 1); return g2; }), belly, U.jaw);
    mesh(geo('lzTeeth', () => { const L = []; for (let i = 0; i < 12; i++) { const t = i / 11, a = (t - 0.5) * 2.3; L.push([strip(new T.ConeGeometry(0.01, 0.03, 4)), at(Math.sin(a) * 0.14, -0.005, 0.15 + Math.cos(a) * 0.15, Math.PI, 0, 0)]); } return join(L); }), M.eyeW(), U.head);
    for (const s of [1, -1]) eye(U.head, s * 0.12, 0.1, 0.18, 0.03, 0xe0a020, { ry: s * 0.9, sq: 0.7, e: 0.5 });
    // patas abertas para o lado (parts.legs[i] = { hip, knee })
    U.legs = [];
    for (const [x, z] of [[1, 0.42], [-1, 0.42], [1, -0.4], [-1, -0.4]]) {
      const hip = piv(U.body, x * 0.28, -0.05, z); joint(hip, 0.06, gold); hip.rotation.z = x * 1.1;
      mesh(geo('lzT', () => limbG(0.28, 0.07, 0.055, 0.12, seg)), wd, hip, 0, -0.03, 0);
      const knee = piv(hip, 0, -0.32, 0); joint(knee, 0.05, gold); knee.rotation.z = -x * 1.5;
      mesh(geo('lzS', () => limbG(0.3, 0.055, 0.045, 0.1, seg)), wd, knee, 0, -0.03, 0);
      const ft = mesh(geo('lzF', () => { const L = []; for (let i = 0; i < 4; i++) L.push([strip(new T.ConeGeometry(0.02, 0.12, 5)), at((i - 1.5) * 0.035, -0.33, 0.05, Math.PI / 2 + 0.3, 0, (i - 1.5) * 0.25)]); return join(L); }), gold, knee);
      ft.rotation.z = x * 0.35;
      U.legs.push({ hip, knee, tip: ft });
    }
    // cauda em gomos
    U.tail = []; let p = U.body, z0 = -0.72;
    for (let i = 0; i < (low() ? 5 : 8); i++) { const q = piv(p, 0, 0, z0); const r = 0.14 * (1 - i / 9); joint(q, r * 0.7, wd); const m = mesh(geo('lzTl' + i, () => { const g2 = limbG(0.17, r, r * 0.85, 0.05, 10); g2.rotateX(-Math.PI / 2); g2.scale(1, 0.7, 1); return g2; }), wd, q); q.rotation.x = i ? 0.06 : 0.15; U.tail.push(q); p = q; z0 = -0.18; }
    U.anchor = piv(U.body, 0, 0.4, 0);
    g.userData.setOpen = (k) => { U.shellL.rotation.z = k * 1.2; U.shellR.rotation.z = -k * 1.2; U.shell.position.y = 0.1 + k * 0.08; };
    return { g, U };
  };
  // ESCORPIÃO: casca corcunda de armadura (o dono vai dentro), manto rasgado até o chão, máscara de careta e cauda de ferrão
  PUP.escorpiao = () => {
    const arm = wood(0x3a3440, { r: 0.28 }), plate = wood(0x24202a, { r: 0.24 }), gold = M.brass(), mask = wood(0xd9cbb0), g = new T.Group(), U = {}, seg = SEG();
    U.body = piv(g, 0, 0, 0);
    // casca: cúpula inclinada para frente com placas sobrepostas
    U.shell = piv(U.body, 0, 0.62, -0.08);
    const dome = geo('scD', (lo) => {
      const pts = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; pts.push([Math.cos(a), Math.sin(a)]); }
      const g2 = new T.LatheGeometry(pts.map((p) => new T.Vector2(Math.max(1e-4, p[0]), p[1])), lo ? 16 : 32), P = g2.attributes.position, C = [];
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), saw = (((z + y * 0.4) * 3.2 + 10) % 1), k = 1 + 0.05 * saw * saw * Math.min(1, y * 3);
        const hump = 1 + 0.3 * Math.max(0, -z) * y; P.setXYZ(i, x * k * 0.68, y * k * 1.12 * hump, z * k * 0.7 - y * 0.12);
        C.push(0.45 + 0.55 * (1 - saw * saw * saw), 0.45 + 0.55 * (1 - saw * saw * saw), 0.5 + 0.5 * (1 - saw * saw * saw));
      }
      g2.computeVertexNormals(); strip(g2); g2.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g2;
    });
    mesh(dome, wood(0x6a5470, { vc: true, r: 0.36 }), U.shell);
    mesh(geo('scRim', () => { const g2 = strip(new T.TorusGeometry(1, 0.05, 6, 36)); g2.rotateX(Math.PI / 2); g2.scale(0.7, 1, 0.72); return g2; }), M.brass(), U.shell, 0, 0.02, 0);
    // espigões na crista
    mesh(geo('scSp', () => { const L = []; for (let i = 0; i < 6; i++) L.push([strip(new T.ConeGeometry(0.04, 0.16, 5)), at(0, 1.05 - i * 0.02, -0.3 - i * 0.12, -0.6 - i * 0.1, 0, 0)]); return join(L); }), gold, U.shell);
    // manto: do aro da casca até o chão, rasgado
    mesh(drape(0.66, 0.78, 0.66, { tear: 0.1, seed: 7, folds: 13 }), M.cloth(0x2a2430), U.body, 0, 0.66, -0.08);
    // máscara na frente, baixa (corcunda): careta com sobrancelhas, olhos estreitos e boca de dentes (parts.jaw)
    U.head = piv(U.shell, 0, 0.18, 0.66); U.head.scale.setScalar(1.35);
    mesh(geo('scM', () => { const g2 = lathe([[0, -0.02], [0.12, 0.0], [0.16, 0.1], [0.15, 0.2], [0.09, 0.27], [0, 0.28]], seg); g2.scale(1.05, 1, 0.55); return g2; }), mask, U.head);
    for (const s of [1, -1]) {
      const b = mesh(geo('scBrow', () => strip(new T.BoxGeometry(0.08, 0.018, 0.03))), M.blk(), U.head, s * 0.06, 0.19, 0.075); b.rotation.z = s * -0.35;
      eye(U.head, s * 0.06, 0.155, 0.072, 0.017, 0x9a2a3a, { sq: 0.45, e: 0.7 });
      const scar = mesh(geo('scScar', () => strip(new T.BoxGeometry(0.006, 0.09, 0.006))), M.cloth(0x7a1a2a), U.head, s * 0.11, 0.12, 0.06); scar.rotation.z = s * 0.2;
    }
    U.jaw = piv(U.head, 0, 0.06, 0.04);
    mesh(geo('scJ', () => { const g2 = lathe([[0, -0.1], [0.08, -0.09], [0.12, -0.04], [0.12, 0.0], [0, 0.0]], seg, 0); g2.scale(1, 1, 0.55); return g2; }), mask, U.jaw);
    mesh(geo('scTeeth', () => { const L = []; for (let i = 0; i < 10; i++) { const a = (i / 9 - 0.5) * 2; L.push([strip(new T.BoxGeometry(0.014, 0.024, 0.01)), at(Math.sin(a) * 0.1, -0.012, Math.cos(a) * 0.05 + 0.02)]); } return join(L); }), M.eyeW(), U.jaw);
    // cabelo preso em coque atrás da máscara
    mesh(geo('scBun', () => strip(new T.SphereGeometry(0.07, 10, 8))), wood(0x15121a), U.head, 0, 0.3, -0.05);
    // braço mecânico que sai do manto
    U.arm = piv(U.body, 0.42, 0.75, 0.25); joint(U.arm, 0.05, gold); U.arm.rotation.set(-0.8, 0, 0.4);
    mesh(geo('scA', () => limbG(0.3, 0.045, 0.04, 0.1, seg)), plate, U.arm, 0, -0.03, 0);
    U.fore = piv(U.arm, 0, -0.33, 0); joint(U.fore, 0.04, gold); U.fore.rotation.x = -0.8; mesh(geo('scF', () => limbG(0.26, 0.04, 0.05, 0, seg)), plate, U.fore, 0, -0.03, 0);
    mesh(geo('scNoz', () => strip(new T.CylinderGeometry(0.02, 0.035, 0.08, 8, 1, true))), M.iron(), U.fore, 0, -0.33, 0);
    // cauda: gomos encaixados que sobem pelas costas e curvam por cima (parts.tail[], ponta parts.sting)
    U.tail = []; let p = U.shell; const n = low() ? 7 : 11; let len = 0.2;
    const base = piv(U.shell, 0, 0.55, -0.6); base.rotation.x = -0.6; p = base;
    for (let i = 0; i < n; i++) {
      const q = piv(p, 0, i ? len : 0, 0), r = 0.095 * (1 - (i / n) * 0.55); len = 0.2 * (1 - (i / n) * 0.35);
      mesh(geo('scT' + i + n, () => { const g2 = lathe([[r * 0.7, 0], [r, 0.03], [r * 1.05, len * 0.6], [r * 0.8, len], [r * 0.6, len + 0.02]], 10); g2.scale(1, 1, 0.85); return g2; }), i % 2 ? plate : arm, q);
      joint(q, r * 0.55, gold);
      if (!low()) mesh(geo('scTs', () => { const g2 = strip(new T.ConeGeometry(0.02, 0.06, 4)); g2.rotateX(-0.6); return g2; }), gold, q, 0, len * 0.5, -r);
      q.rotation.x = i < 3 ? 0.18 : 0.34; U.tail.push(q); p = q;
    }
    U.sting = piv(p, 0, len, 0); U.sting.rotation.x = 0.6;
    mesh(geo('scSt', () => sweep([[0, 0, 0], [0, 0.12, 0.02], [0, 0.22, 0.09], [0, 0.26, 0.2]], (u) => 0.05 * Math.pow(1 - u, 0.8) + 0.003, { n: 12, m: 8 })), M.steel(), U.sting);
    mesh(geo('scV', () => strip(new T.SphereGeometry(0.012, 6, 4))), M.glow(0xb050ff), U.sting, 0, 0.26, 0.21);
    U.anchor = piv(U.shell, 0, 1.15, -0.2);
    return { g, U };
  };
  // cabelo: touca + mechas longas (mae, rei) ou coque com rabo (pai)
  function hair(head, mat, kind, o = {}) {
    // touca: coroa inteira por cima e a parte de trás descendo até a nuca (o rosto fica livre)
    mesh(geo('hc' + kind, () => { const a = strip(new T.SphereGeometry(0.118, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.3)), b = strip(new T.SphereGeometry(0.118, 12, 8, Math.PI / 2 + 0.9, Math.PI * 2 - 1.8, 0, Math.PI * 0.62)); const g2 = join([a, b]); g2.scale(1.02, 1.05, 1.08); g2.translate(0, 0.12, -0.008); return g2; }), mat, head);
    if (kind === 'long') mesh(geo('hl' + (o.len || 0.6), (lo) => { const L = [], n = lo ? 9 : 17; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 3.6, len = (o.len || 0.6) * (0.75 + 0.25 * Math.cos(a * 0.5)); L.push(sweep([[Math.sin(a) * 0.1, 0.2, -Math.cos(a) * 0.1 - 0.01], [Math.sin(a) * 0.125, 0.12, -Math.cos(a) * 0.12], [Math.sin(a) * 0.13, 0.0, -Math.cos(a) * 0.12 - 0.02], [Math.sin(a) * 0.14 * 1.1, -len, -Math.cos(a) * 0.1 - 0.05]], (u) => 0.03 * (1 - u * 0.7), { n: 8, m: 5, sx: 1.6 })); } return join(L); }), mat, head);
    if (kind === 'knot') {
      mesh(geo('hk', () => strip(new T.SphereGeometry(0.05, 10, 8))), mat, head, 0, 0.25, -0.06);
      mesh(geo('hkT', () => sweep([[0, 0.25, -0.08], [0, 0.2, -0.17], [0, 0.05, -0.2], [0, -0.12, -0.17]], (u) => 0.035 * (1 - u * 0.75), { n: 10, m: 6 })), mat, head);
      mesh(geo('hkB', () => strip(new T.TorusGeometry(0.03, 0.009, 5, 12))), M.cloth(0xb02a2a), head, 0, 0.24, -0.09).rotation.x = 0.8;
    }
  }
  // traje de manto: saia larga + mangas largas + gola
  function robe(U, col, o = {}) {
    const cm = M.cloth(col), tr = M.cloth(o.trim || 0xc8a040), tp = U.tp, k = U.k;
    mesh(drape(0.17 * k, o.hem || 0.42, o.len || 0.95, { seed: o.seed || 2, folds: 10, flat: 0.8 }), cm, U.body, 0, 0.12, 0);
    // blusa justa: o próprio tronco um pouco inflado, gola em V cruzada
    mesh(geo('rbTop' + k, () => { const g2 = lathe(tp.map((p) => [p[0] * 1.08 + 0.006, p[1] * 1.0 - 0.01]), SEG() + 2); g2.scale(1, 1, 0.72); return g2; }), cm, U.chest);
    for (const s of [1, -1]) { const l = mesh(geo('rbLap', () => strip(new T.BoxGeometry(0.03, 0.34, 0.012))), tr, U.chest, s * 0.07, 0.31, 0.13 * k); l.rotation.set(-0.12, s * 0.25, -s * 0.42); }
    mesh(geo('rbTrim' + (o.hem || 0.42), () => { const g2 = strip(new T.TorusGeometry(o.hem || 0.42, 0.012, 5, 32)); g2.rotateX(Math.PI / 2); g2.scale(1, 1, 0.8); return g2; }), tr, U.body, 0, 0.12 - (o.len || 0.95) + 0.01, 0);
    for (const n of ['L', 'R']) {
      mesh(geo('rbUa' + k, () => limbG(0.27, 0.053 * k, 0.045 * k, 0.1, SEG())), cm, U['arm' + n], 0, -0.03, 0);
      mesh(drape(0.05 * k, o.sleeve || 0.11, 0.27, { seed: 8, folds: 6 }), cm, U['fore' + n], 0, 0.02, 0);
      mesh(geo('rbCuff' + (o.sleeve || 0.11), () => { const g2 = strip(new T.TorusGeometry(o.sleeve || 0.11, 0.008, 4, 20)); g2.rotateX(Math.PI / 2); return g2; }), tr, U['fore' + n], 0, -0.245, 0);
    }
    mesh(geo('rbSash' + k, () => { const g2 = strip(new T.TorusGeometry(0.15 * k, 0.03, 6, 24)); g2.rotateX(Math.PI / 2); g2.scale(1, 1, 0.75); return g2; }), tr, U.body, 0, 0.1, 0);
  }
  // REI: governante antigo — manto azul de bordas douradas, rosto sereno com marcas, cabelo longo e compartimentos nos antebraços
  PUP.rei = () => {
    const wd = wood(0xcbb08c), skin = wood(0xe0c8a4), { g, U } = figure({ wood: wd, skin, k: 1.04 });
    const hp = headParts(U.head, { mat: skin, h: 0.255, w: 0.102, mouth: 0.07 }); U.jaw = hp.jaw;
    for (const s of [1, -1]) {
      eye(U.head, s * 0.04, 0.135, 0.088, 0.016, 0x2a2a3a, { sq: 0.5, ry: s * 0.3 }); // olhar baixo e calmo
      const mk = mesh(geo('reiMk', () => strip(new T.BoxGeometry(0.01, 0.05, 0.004))), M.cloth(0x2a4ab0), U.head, s * 0.045, 0.095, 0.094); mk.rotation.y = s * 0.35;
    }
    hair(U.head, wood(0x2a1c14), 'long', { len: 0.45 });
    robe(U, 0x24365e, { trim: 0xd8b048, hem: 0.44, len: 0.95, sleeve: 0.12 });
    // ombreiras altas e medalhão
    for (const s of [1, -1]) mesh(geo('reiSh', () => { const g2 = strip(new T.SphereGeometry(0.09, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)); g2.scale(1.2, 0.6, 1.1); return g2; }), M.brass(), U.chest, s * 0.2, 0.46, 0).rotation.z = -s * 0.35;
    mesh(geo('reiMed', () => strip(new T.CylinderGeometry(0.04, 0.04, 0.012, 16))), M.brass(), U.chest, 0, 0.36, 0.12).rotation.x = Math.PI / 2;
    // compartimentos: tampa no antebraço que abre (parts.compL/compR rotation.z) mostrando o cano por dentro
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const c = (U['comp' + n] = piv(U['fore' + n], s * 0.04, -0.06, 0));
      mesh(geo('reiLid', () => { const g2 = strip(new T.CylinderGeometry(0.042, 0.036, 0.2, 10, 1, false, -Math.PI / 2, Math.PI)); g2.translate(-0.04, -0.1, 0); return g2; }), wood(0x9a7a50), c).scale.x = s;
      mesh(geo('reiTube', () => strip(new T.CylinderGeometry(0.018, 0.018, 0.18, 8))), M.iron(), U['fore' + n], 0, -0.16, 0);
    }
    g.userData.setOpen = (k) => { U.compL.rotation.z = k * 1.6; U.compR.rotation.z = -k * 1.6; };
    return { g, U };
  };
  // PAI e MÃE: casal de marionetes. Pai: largo, cabelo amarrado, lâminas em leque nos antebraços.
  // Mãe: esguia, cabelo longo, ventosas nas palmas e uma lâmina curva em cada antebraço.
  PUP.pai = () => {
    const wd = wood(0xb88a5c), { g, U } = figure({ wood: wd, k: 1.08, shoulder: 0.225 });
    const hp = headParts(U.head, { mat: wd, h: 0.26, w: 0.108, mouth: 0.07 }); U.jaw = hp.jaw;
    for (const s of [1, -1]) { eye(U.head, s * 0.042, 0.135, 0.09, 0.017, 0x3a2a1a, { ry: s * 0.3 }); mesh(geo('paiBr', () => strip(new T.BoxGeometry(0.05, 0.012, 0.012))), wood(0x1a1210), U.head, s * 0.045, 0.165, 0.098).rotation.z = s * 0.2; }
    hair(U.head, wood(0x16100c), 'knot');
    robe(U, 0x25382c, { trim: 0x8a6a3a, hem: 0.36, len: 0.55, sleeve: 0.1 });
    U.blades = [];
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const f = piv(U['fore' + n], s * 0.035, -0.12, -0.02); U.blades.push(f);
      for (let i = 0; i < 3; i++) { const b = mesh(bladeG(0.26, 0.026, 0.1), M.steel(), f); b.rotation.set(0, Math.PI / 2, s * (0.35 - i * 0.2)); b.position.y = 0.04; }
    }
    U.anchor = piv(U.head, 0, 0.3, 0);
    return { g, U };
  };
  PUP.mae = () => {
    const wd = wood(0xd2aa80), { g, U } = figure({ wood: wd, k: 0.95, torso: [[0, 0], [0.11, 0.01], [0.115, 0.14], [0.15, 0.3], [0.18, 0.4], [0.15, 0.47], [0.06, 0.52], [0, 0.53]] });
    const hp = headParts(U.head, { mat: wd, h: 0.245, w: 0.098, mouth: 0.068 }); U.jaw = hp.jaw;
    for (const s of [1, -1]) { eye(U.head, s * 0.04, 0.13, 0.086, 0.017, 0x5a2a3a, { ry: s * 0.3 }); mesh(geo('maeLip', () => strip(new T.BoxGeometry(0.03, 0.006, 0.006))), M.cloth(0x8a1a2a), U.head, 0, 0.073, 0.098); }
    hair(U.head, wood(0x1a1012), 'long', { len: 0.72 });
    robe(U, 0x6a1e30, { trim: 0xe8e0d0, hem: 0.46, len: 0.92, sleeve: 0.13 });
    U.blades = [];
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      // ventosas na palma
      for (let i = 0; i < 3; i++) mesh(geo('maeCup', () => { const g2 = strip(new T.CylinderGeometry(0.012, 0.016, 0.01, 10)); g2.rotateZ(Math.PI / 2); return g2; }), M.blk(), U['hand' + n], -s * 0.02, -0.03 - i * 0.025, 0);
      const f = piv(U['fore' + n], -s * 0.03, -0.1, 0); U.blades.push(f); mesh(bladeG(0.3, 0.03, 0.25), M.steel(), f).rotation.y = -Math.PI / 2 * s;
    }
    U.anchor = piv(U.head, 0, 0.3, 0);
    return { g, U };
  };
  // SOLDADO: marionete simples e barata (geometrias de poucos lados, compartilhadas), cor do tabardo em opts.tint
  PUP.soldado = (o) => {
    const g = new T.Group(), U = {}, wd = wood(0xa88458), tint = M.cloth(o.tint != null ? o.tint : 0x8a2a2a), jm = wood(0x3a2a1c);
    U.body = piv(g, 0, 0.92, 0);
    mesh(geo('soT', () => join([[lathe([[0, -0.08], [0.13, -0.06], [0.14, 0.15], [0.19, 0.42], [0.08, 0.52], [0, 0.53]], 8), at(0, 0, 0, 0, 0, 0, 1, 1, 0.7)], [strip(new T.CylinderGeometry(0.035, 0.04, 0.1, 6)), at(0, 0.56, 0)]])), wd, U.body);
    mesh(geo('soTab', () => { const g2 = strip(new T.CylinderGeometry(0.17, 0.2, 0.62, 8, 1, true)); g2.scale(1, 1, 0.72); g2.translate(0, 0.16, 0); return g2; }), tint, U.body);
    U.chest = U.body;
    U.head = piv(U.body, 0, 0.66, 0);
    mesh(geo('soH', () => join([[lathe([[0, -0.08], [0.08, -0.06], [0.1, 0.04], [0.085, 0.11], [0, 0.13]], 8), at(0, 0, 0)], [strip(new T.SphereGeometry(0.014, 5, 4)), at(0.035, 0.03, 0.085)], [strip(new T.SphereGeometry(0.014, 5, 4)), at(-0.035, 0.03, 0.085)]])), wd, U.head);
    mesh(geo('soHat', () => { const g2 = strip(new T.ConeGeometry(0.12, 0.09, 8)); g2.translate(0, 0.15, 0); return g2; }), tint, U.head);
    const lim = geo('soL', () => strip(limbG(0.78, 0.04, 0.032, 0.05, 6))), arm = geo('soA', () => strip(limbG(0.52, 0.035, 0.028, 0.05, 6))), jg = geo('soJ', () => strip(new T.SphereGeometry(0.045, 6, 4)));
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      U['arm' + n] = piv(U.body, s * 0.21, 0.43, 0); mesh(jg, jm, U['arm' + n]); mesh(arm, wd, U['arm' + n], 0, -0.03, 0);
      U['leg' + n] = piv(U.body, s * 0.09, -0.06, 0); mesh(jg, jm, U['leg' + n]); mesh(lim, wd, U['leg' + n], 0, -0.03, 0);
      mesh(geo('soFt', () => { const g2 = strip(new T.BoxGeometry(0.08, 0.05, 0.16)); g2.translate(0, -0.84, 0.04); return g2; }), jm, U['leg' + n]);
      if (n === 'R') { const sp = mesh(geo('soSp', () => join([[strip(new T.CylinderGeometry(0.01, 0.01, 1.3, 5)), at(0, 0, 0)], [strip(new T.ConeGeometry(0.03, 0.12, 4)), at(0, 0.7, 0)]])), M.iron(), U.armR, 0, -0.55, 0.03); sp.rotation.x = Math.PI / 2 * 0; }
    }
    U.anchor = piv(U.head, 0, 0.25, 0);
    return { g, U };
  };
  // monta, aplica escala e devolve o grupo (parts = U)
  G.TeiaV = G.TeiaV || {};
  G.TeiaV.puppet = (kind, opts = {}) => {
    const b = (PUP[kind] || PUP.soldado)(opts), g = b.g;
    g.userData.parts = b.U; g.userData.anchor = b.U.anchor || b.U.head; g.userData.kind = kind;
    g.userData.anchors = [b.U.anchor || b.U.head, b.U.handL, b.U.handR].filter(Boolean);
    if (kind === 'escorpiao') g.scale.setScalar(opts.scale || 1);
    compact(g, b.U);
    return g;
  };

  // ======================================================================
  // AREIA DE FERRO: grãos pretos de brilho metálico que flutuam em nuvem e viram espetos ou muralha
  // userData.setShape(t, modo): t 0 = nuvem, 1 = forma do modo ('cloud', 'spikes', 'wall'). Origem no chão.
  // ======================================================================
  const SAND_VS = `
    attribute vec3 aS, aW; attribute vec4 aR; uniform float uT, uK, uM, uPx; varying float vL;
    void main(){
      float a = uT * (.35 + aR.y * .5) + aR.x * 6.2832; vec3 c = position;
      c.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * c.xz; c.y += sin(uT * 1.3 + aR.z * 9.) * .08;
      vec3 t = uM < .5 ? c : uM < 1.5 ? aS : aW;
      t += vec3(sin(uT * 3. + aR.w * 20.), cos(uT * 2.6 + aR.x * 17.), sin(uT * 2.2 + aR.y * 13.)) * .025 * (1. + (1. - uK) * 2.);
      vec3 p = mix(c, t, smoothstep(aR.w * .35, aR.w * .35 + .65, uK));
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = (.025 + aR.z * .03) * uPx * 600. / -mv.z; vL = aR.y;
    }`;
  const SAND_FS = `varying float vL;
    void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard;
      float hl = pow(max(0., 1. - length(q - vec2(-.35, -.35)) * 1.6), 3.);
      vec3 c = vec3(.035, .035, .045) * (1. - r * .4) + vec3(.55, .58, .7) * hl * (.4 + vL * .6);
      gl_FragColor = vec4(c, 1.); }`;
  G.TeiaV.ironSand = (n = 2200) => {
    n = low() ? Math.min(n, 800) : n;
    const g = new T.Group(), rd = rng(11), P = new Float32Array(n * 3), S = new Float32Array(n * 3), W = new Float32Array(n * 3), R = new Float32Array(n * 4);
    const spikes = 14, dirs = []; for (let k = 0; k < spikes; k++) { const a = (k / spikes) * 6.2832 + rd() * 0.3, e = 0.1 + rd() * 0.8; dirs.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 1.4 + rd() * 1.2]); }
    for (let i = 0; i < n; i++) {
      // nuvem: elipsoide achatado, mais denso no meio
      const u = rd() * 6.2832, v = Math.acos(2 * rd() - 1), r = Math.pow(rd(), 0.6) * 1.1;
      P[i * 3] = Math.sin(v) * Math.cos(u) * r * 1.2; P[i * 3 + 1] = 1.2 + Math.cos(v) * r * 0.55; P[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r * 1.2;
      // espetos: grãos ao longo de raios afinando na ponta
      const d = dirs[i % spikes], t = Math.pow(rd(), 0.7), w = (1 - t) * 0.12 + 0.01;
      S[i * 3] = d[0] * d[3] * t + (rd() - 0.5) * w; S[i * 3 + 1] = 1.0 + d[1] * d[3] * t + (rd() - 0.5) * w; S[i * 3 + 2] = d[2] * d[3] * t + (rd() - 0.5) * w;
      // muralha na frente: placa de 3 x 2,6 m com a borda de cima irregular
      const x = (rd() - 0.5) * 3, y = rd() * (2.4 + 0.25 * Math.sin(x * 4));
      W[i * 3] = x; W[i * 3 + 1] = y; W[i * 3 + 2] = 1.1 + (rd() - 0.5) * 0.16 - x * x * 0.08;
      R[i * 4] = rd(); R[i * 4 + 1] = rd(); R[i * 4 + 2] = rd(); R[i * 4 + 3] = rd();
    }
    const geo2 = new T.BufferGeometry(); geo2.setAttribute('position', new T.BufferAttribute(P, 3)); geo2.setAttribute('aS', new T.BufferAttribute(S, 3)); geo2.setAttribute('aW', new T.BufferAttribute(W, 3)); geo2.setAttribute('aR', new T.BufferAttribute(R, 4));
    const U2 = { uT: TIME, uK: { value: 0 }, uM: { value: 0 }, uPx: (G.FX && G.FX.pxU) || { value: 1 } };
    const pts = new T.Points(geo2, new T.ShaderMaterial({ vertexShader: SAND_VS, fragmentShader: SAND_FS, uniforms: U2 })); pts.frustumCulled = false; g.add(pts);
    g.userData.parts = { points: pts };
    g.userData.anchor = g;
    g.userData.setShape = (t, mode) => { U2.uK.value = clamp(t); U2.uM.value = mode === 'spikes' ? 1 : mode === 'wall' ? 2 : 0; };
    g.userData.dispose = () => { geo2.dispose(); pts.material.dispose(); };
    return g;
  };

  // ======================================================================
  // O PRÓPRIO LUTADOR COMO MARIONETE: núcleo no peito com cabos enrolados, hélice de lâminas nas costas e bocais nas palmas
  // devolve um grupo com attach(rig) / detach(); parts.cables[i] = pivô (gire e estique scale.z para lançar)
  // ======================================================================
  G.TeiaV.selfPuppetParts = () => {
    const holder = new T.Group(), U = {}, gold = M.brass(), core = new T.Group(), back = new T.Group(), hands = [new T.Group(), new T.Group()];
    // núcleo: cilindro de vidro com brilho, moldura e cabos enrolados
    mesh(geo('spCore', () => { const g2 = strip(new T.CylinderGeometry(0.06, 0.06, 0.05, 20)); g2.rotateX(Math.PI / 2); return g2; }), M.glow(0xff6a3a), core, 0, 0, 0.02);
    mesh(geo('spRing', () => strip(new T.TorusGeometry(0.07, 0.014, 8, 24))), gold, core, 0, 0, 0.04);
    mesh(geo('spPlate', () => { const g2 = strip(new T.CylinderGeometry(0.12, 0.13, 0.03, 8)); g2.rotateX(Math.PI / 2); return g2; }), wood(0x3a2a22), core, 0, 0, -0.005);
    mesh(geo('spCoil', () => sweep(Array.from({ length: 40 }, (_, i) => { const a = i * 0.55, r = 0.095 + 0.004 * Math.sin(i); return [Math.cos(a) * r, Math.sin(a) * r, 0.01 + i * 0.0012]; }), 0.008, { n: 80, m: 6 })), M.iron(), core);
    U.cables = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832 + 0.3, p = piv(core, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.03); p.rotation.set(-Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0); mesh(geo('spCab', () => { const g2 = strip(new T.CylinderGeometry(0.006, 0.006, 1, 6)); g2.rotateX(Math.PI / 2); g2.translate(0, 0, 0.5); return g2; }), M.iron(), p).castShadow = false; mesh(geo('spHook', () => { const g2 = strip(new T.ConeGeometry(0.014, 0.04, 6)); g2.rotateX(Math.PI / 2); g2.translate(0, 0, 1.02); return g2; }), M.steel(), p); p.scale.z = 0.08; U.cables.push(p); }
    // hélice: cubo nas costas com seis lâminas (gire parts.blades.rotation.z)
    U.blades = piv(back, 0, 0, -0.04);
    mesh(geo('spHub', () => { const g2 = strip(new T.CylinderGeometry(0.05, 0.06, 0.06, 12)); g2.rotateX(Math.PI / 2); return g2; }), gold, U.blades);
    for (let i = 0; i < 6; i++) { const b = mesh(bladeG(0.34, 0.035, 0.2), M.steel(), U.blades); b.rotation.set(Math.PI / 2 * 0, 0, (i / 6) * 6.2832); b.rotation.order = 'ZXY'; }
    // bocais de chama nas palmas
    U.nozzles = hands.map((h) => { mesh(geo('spNoz', () => strip(new T.CylinderGeometry(0.014, 0.022, 0.03, 10, 1, true))), M.iron(), h).rotation.x = Math.PI / 2; mesh(geo('spNzG', () => strip(new T.CircleGeometry(0.012, 10))), M.glow(0xff8a3a), h, 0, 0, 0.012); return h; });
    holder.userData.parts = U; holder.userData.anchor = core;
    let rig0 = null;
    holder.attach = (rig) => {
      rig0 = rig; const j = rig.j;
      core.position.set(0, 0.1, 0.115); core.scale.setScalar(0.75); j.chest.add(core);
      back.position.set(0, 0.16, -0.13); j.chest.add(back);
      hands[0].position.set(0, -0.06, 0.03); j.handL.add(hands[0]); hands[1].position.set(0, -0.06, 0.03); j.handR.add(hands[1]);
      return holder;
    };
    holder.detach = () => { for (const o of [core, back, ...hands]) if (o.parent) o.parent.remove(o); rig0 = null; };
    return holder;
  };

  // ======================================================================
  // ESPECTRO DE FIOS: humanoide musculoso feito de fios trançados, translúcido azul-esverdeado, costuras e olhos de linha
  // é um G.Rig (userData.rig; parts = juntas do boneco: chest, head, armL, foreL, handL, armR...); userData.setTether(pontoMundo|null)
  // ======================================================================
  function threadMat(hex, glow) {
    const m = new T.MeshStandardMaterial({ color: hex, emissive: glow, emissiveIntensity: 0.55, roughness: 0.45, transparent: true, opacity: 0.86 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = TIME; s.uniforms.uG = { value: new T.Color(glow) };
      s.vertexShader = 'varying vec3 vBp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBp = position;');
      s.fragmentShader = 'varying vec3 vBp; uniform float uT; uniform vec3 uG;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 p = vBp; float a = atan(p.z, p.x - sign(p.x) * .16);
          float b1 = sin((p.y * 1. + a * .045) * 260.), b2 = sin((p.y * 1. - a * .045) * 260. + 1.5); // trança: dois feixes cruzados
          float f = max(b1, b2) * .5 + .5; diffuseColor.rgb *= .55 + .6 * f;
          float seam = 1. - smoothstep(.0, .004, abs(p.x)) ; // costura no meio
          float st = step(.5, fract(p.y * 90.)) * seam; diffuseColor.rgb = mix(diffuseColor.rgb, uG * 1.6, st * .8);
          diffuseColor.a *= .78 + .22 * f; }`).replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, v), 0., 1.), 2.2);
          outgoingLight += uG * fr * (1.1 + .25 * sin(uT * 3. + vBp.y * 8.)); diffuseColor.a = min(1., diffuseColor.a + fr * .3); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'teia-fios';
    return m;
  }
  G.TeiaV.stand = (o = {}) => {
    const rig = new G.Rig({ skin: o.color || 0x2aa89c, robe: o.color || 0x2aa89c, trim: 0x8af0e0, pants: o.color || 0x2aa89c, hair: 0x103a36, style: 'pstand' });
    rig.sash1.group.visible = false; rig.sash2.group.visible = false; rig.hairChain.group.visible = false;
    const tm = threadMat(o.color || 0x2aa89c, o.glow || 0x3af0d8);
    const dress = (m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(() => tm) : tm; m.castShadow = false; } };
    rig.root.traverse(dress);
    const mk = rig.makeBody.bind(rig); rig.makeBody = (lv) => { const l = mk(lv); l.forEach(dress); return l; }; // troca de qualidade no meio da luta
    rig.mats = {}; // rig.tint não apaga o brilho dos fios (setFade continua funcionando)
    const g = new T.Group(); g.add(rig.root); rig.root.scale.set(1.12, 1.06, 1.16); // mais largo: musculoso
    const j = rig.j, glow = M.glow(o.eye || 0xd8fff8);
    // olhos de linha: dois fios acesos esticados no rosto
    for (const s of [1, -1]) { const e = mesh(geo('stEye', () => { const g2 = strip(new T.CapsuleGeometry(0.0055, 0.04, 2, 6)); g2.rotateZ(Math.PI / 2); return g2; }), glow, j.head, s * 0.036, 0.128, 0.094); e.rotation.set(0, s * 0.3, -s * 0.18); e.castShadow = false; }
    // carretel no peito e fios soltos nos pulsos
    mesh(geo('stSpool', () => { const g2 = strip(new T.TorusGeometry(0.05, 0.012, 6, 20)); return g2; }), glow, j.chest, 0, 0.1, 0.13).castShadow = false;
    for (const s of ['L', 'R']) mesh(geo('stWr', () => { const g2 = strip(new T.TorusGeometry(0.036, 0.005, 4, 16)); g2.rotateX(Math.PI / 2); return g2; }), glow, j['fore' + s], 0, -0.22, 0).castShadow = false;
    // fio que liga ao dono
    const teth = new T.Mesh(geo('stTeth', () => { const g2 = strip(new T.CylinderGeometry(0.008, 0.008, 1, 6, 1, true)); g2.translate(0, 0.5, 0); return g2; }), glow); teth.visible = false; teth.frustumCulled = false; g.add(teth);
    const a = new V3(), b = new V3(), up = new V3(0, 1, 0);
    g.userData.setTether = (to) => {
      if (!to) { teth.visible = false; return; }
      g.updateMatrixWorld(true); j.chest.getWorldPosition(a); a.y -= 0.05; g.worldToLocal(a); b.copy(to); g.worldToLocal(b);
      b.sub(a); const L = b.length(); if (L < 1e-3) { teth.visible = false; return; }
      teth.position.copy(a); teth.quaternion.setFromUnitVectors(up, b.divideScalar(L)); teth.scale.set(1, L, 1); teth.visible = true;
    };
    g.userData.rig = rig; g.userData.parts = Object.assign({ tether: teth }, j); g.userData.anchor = j.chest;
    return g;
  };

  // ======================================================================
  // GATO DO DESTINO: gato negro espectral, elegante, olhos vermelhos e um fio vermelho no pescoço que corre até a cauda
  // ======================================================================
  function spectral(hex, rim) {
    return mc('sp' + hex + rim, () => {
      const m = new T.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.1 });
      m.onBeforeCompile = (s) => { s.uniforms.uR = { value: new T.Color(rim) }; s.uniforms.uT = TIME; s.fragmentShader = 'uniform vec3 uR; uniform float uT;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, v), 0., 1.), 2.6); outgoingLight += uR * fr * (.9 + .2 * sin(uT * 2.)); }
        #include <opaque_fragment>`); };
      m.customProgramCacheKey = () => 'teia-espectro'; return m;
    });
  }
  G.TeiaV.fateCat = () => {
    const g = new T.Group(), U = {}, fur = spectral(0x0d0b12, 0x5a2a90), red = M.cloth(0xc0101c), redG = M.glow(0xff2030), seg = SEG() + 2;
    U.body = piv(g, 0, 0.5, 0);
    mesh(geo('catB', () => { const g2 = lathe([[0, -0.46], [0.08, -0.44], [0.12, -0.32], [0.11, -0.12], [0.105, 0.05], [0.125, 0.22], [0.11, 0.36], [0.06, 0.44], [0, 0.45]], seg); g2.rotateX(Math.PI / 2); g2.scale(0.82, 1, 1); return g2; }), fur, U.body);
    // pescoço e cabeça
    U.neck = piv(U.body, 0, 0.05, 0.36); U.neck.rotation.x = 0.55;
    mesh(geo('catN', () => limbG(0.2, 0.07, 0.055, 0.05, seg)), fur, U.neck, 0, 0, 0).rotation.x = Math.PI;
    U.head = piv(U.neck, 0, 0.21, 0.01); U.head.rotation.x = -0.55;
    mesh(geo('catH', () => { const L = [[strip(new T.SphereGeometry(0.085, seg, 10)), at(0, 0, 0, 0, 0, 0, 1, 0.85, 1.05)], [strip(new T.SphereGeometry(0.045, 10, 8)), at(0, -0.03, 0.065, 0, 0, 0, 1, 0.75, 0.9)]]; for (const s of [1, -1]) L.push([strip(new T.ConeGeometry(0.038, 0.1, 4)), at(s * 0.048, 0.085, -0.01, -0.1, s * 0.3 + Math.PI / 4, -s * 0.25, 1, 1, 0.45)]); return join(L); }), fur, U.head);
    mesh(geo('catNose', () => strip(new T.SphereGeometry(0.01, 6, 4))), M.blk(), U.head, 0, -0.018, 0.108);
    for (const s of [1, -1]) { const e = mesh(geo('catEye', () => { const g2 = strip(new T.SphereGeometry(1, 10, 6)); g2.scale(0.02, 0.011, 0.01); return g2; }), redG, U.head, s * 0.036, 0.012, 0.077); e.rotation.set(0, s * 0.5, -s * 0.35); e.castShadow = false; }
    // pernas finas e patas
    U.legs = [];
    for (const [x, z, f] of [[1, 0.3, 1], [-1, 0.3, 1], [1, -0.34, 0], [-1, -0.34, 0]]) {
      const hip = piv(U.body, x * 0.07, -0.02, z); mesh(geo('catT' + f, () => limbG(0.24, f ? 0.045 : 0.065, 0.03, 0.2, seg)), fur, hip, 0, 0, 0);
      const knee = piv(hip, 0, -0.24, 0); mesh(geo('catS', () => limbG(0.22, 0.026, 0.022, 0.05, seg)), fur, knee);
      mesh(geo('catP', () => { const g2 = strip(new T.SphereGeometry(0.028, 8, 6)); g2.scale(1, 0.55, 1.3); g2.translate(0, -0.235, 0.012); return g2; }), fur, knee);
      if (!f) { hip.rotation.x = 0.55; knee.rotation.x = -0.75; } else { hip.rotation.x = -0.05; } U.legs.push({ hip, knee });
    }
    // cauda longa em S
    U.tail = []; let p = piv(U.body, 0, 0.04, -0.43); p.rotation.x = -1.2; const n = low() ? 6 : 10;
    for (let i = 0; i < n; i++) { const q = i ? piv(p, 0, 0.075, 0) : p, r = 0.032 * (1 - i / (n + 3)); mesh(geo('catTl' + i, () => limbG(0.075, r, r * 0.92, 0, 8)), fur, q).rotation.x = Math.PI; if (i) q.rotation.x = i < n / 2 ? -0.16 : 0.24; U.tail.push(q); p = q; }
    // fio vermelho: duas voltas no pescoço, laço e a ponta caindo; anéis vermelhos na cauda
    mesh(geo('catCol', () => sweep(Array.from({ length: 26 }, (_, i) => { const a = (i / 25) * 6.2832 * 2; return [Math.cos(a) * 0.066, 0.06 + i * 0.0015, Math.sin(a) * 0.06]; }), 0.006, { n: 60, m: 5 })), red, U.neck);
    mesh(geo('catBow', () => sweep([[0, 0.08, 0.062], [0.02, 0.04, 0.1], [-0.01, -0.03, 0.11], [0.02, -0.11, 0.09]], 0.006, { n: 14, m: 5 })), red, U.neck);
    U.tail.forEach((q, i) => { if (i % 3 === 2) mesh(geo('catRing', () => { const g2 = strip(new T.TorusGeometry(0.024, 0.005, 4, 14)); g2.rotateX(Math.PI / 2); return g2; }), red, q, 0, 0.035, 0); });
    g.userData.parts = U; g.userData.anchor = U.head;
    return compact(g, U);
  };

  // ======================================================================
  // GRIMÓRIO: capa de couro gravada, cantos de latão, fecho de linha vermelha e páginas que abrem
  // userData.setOpen(k): 0 fechado (capa de frente para +Z), 1 aberto chato. Lombada no eixo Y.
  // ======================================================================
  function leatherTex() {
    return mc('leatherT', () => {
      const N = 256, cv = document.createElement('canvas'); cv.width = N; cv.height = N * 1.4 | 0; const x = cv.getContext('2d'), H = cv.height;
      x.fillStyle = '#5a2a1c'; x.fillRect(0, 0, N, H); const rd = rng(3);
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rd() < 0.5 ? '20,8,4' : '120,60,40'},${0.06 + rd() * 0.08})`; x.fillRect(rd() * N, rd() * H, 1 + rd() * 3, 1 + rd() * 3); }
      x.strokeStyle = '#c89a48'; x.lineWidth = 4; x.strokeRect(14, 14, N - 28, H - 28); x.lineWidth = 1.5; x.strokeRect(24, 24, N - 48, H - 48);
      // sigilo próprio: carretel com fios em espiral e oito raios
      x.save(); x.translate(N / 2, H / 2); x.strokeStyle = '#d8aa58'; x.lineWidth = 3;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); x.stroke(); }
      x.lineWidth = 2; x.beginPath(); for (let t = 0; t < 40; t += 0.05) { const r = 8 + t * 1.8; x.lineTo(Math.cos(t * 1.6) * r, Math.sin(t * 1.6) * r); } x.stroke();
      x.fillStyle = '#8a1018'; x.beginPath(); x.arc(0, 0, 12, 0, 6.2832); x.fill(); x.restore();
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
    });
  }
  function pageTex() {
    return mc('pageT', () => {
      const N = 256, cv = document.createElement('canvas'); cv.width = N; cv.height = N * 1.4 | 0; const x = cv.getContext('2d'), H2 = cv.height, rd = rng(21);
      x.fillStyle = '#eadfc4'; x.fillRect(0, 0, N, H2); x.strokeStyle = 'rgba(60,30,20,.55)'; x.lineWidth = 1.4;
      for (let y = 26; y < H2 - 20; y += 11) { if (y > 120 && y < 200) continue; let px = 22; x.beginPath(); while (px < N - 22) { const w = 6 + rd() * 22; x.moveTo(px, y + rd() * 1.5); x.lineTo(px + w, y + rd() * 1.5); px += w + 5; } x.stroke(); }
      x.strokeStyle = 'rgba(140,20,30,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(N / 2, 160, 34, 0, 6.2832); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832; x.moveTo(N / 2, 160); x.lineTo(N / 2 + Math.cos(a) * 34, 160 + Math.sin(a) * 34); } x.stroke();
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
    });
  }
  G.TeiaV.grimoire = () => {
    const g = new T.Group(), U = {}, W = 0.3, H = 0.42, th = 0.014;
    const lm = mc('leather', () => new T.MeshStandardMaterial({ map: leatherTex(), bumpMap: leatherTex(), bumpScale: 1.2, roughness: 0.7 }));
    const edge = mc('leatherE', () => new T.MeshStandardMaterial({ color: 0x3a1a12, roughness: 0.75 })), paper = mc('paper', () => new T.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95 })), pageM = mc('pageM', () => new T.MeshStandardMaterial({ map: pageTex(), roughness: 0.95, side: T.DoubleSide })), gold = M.brass(), red = M.cloth(0xb0121c);
    U.book = piv(g, 0, 0, 0);
    mesh(geo('gSpine', () => { const g2 = strip(new T.CylinderGeometry(0.04, 0.04, H + 0.01, 12, 1, false, Math.PI / 2, Math.PI)); g2.scale(1, 1, 0.9); return g2; }), edge, U.book, 0, 0, -0.005);
    const cover = geo('gCov', () => { const g2 = new T.BoxGeometry(W, H, th); g2.translate(W / 2 + 0.005, 0, 0); return g2; });
    const corner = geo('gCor', () => { const g2 = slab([[0, 0], [0.05, 0], [0, 0.05]], th + 0.006, 0); return g2; });
    for (const [s, n] of [[-1, 'coverL'], [1, 'coverR']]) {
      const c = (U[n] = piv(U.book, 0, 0, 0)); mesh(cover, s < 0 ? [edge, edge, edge, edge, lm, paper] : [edge, edge, edge, edge, paper, lm], c);
      for (const [cx, cy, r] of [[W, H / 2, Math.PI], [W, -H / 2, Math.PI / 2]]) { const k = mesh(corner, gold, c, cx + 0.005, cy, 0); k.rotation.z = r; }
      c.userData.side = s;
    }
    // fecho: botão no meio da borda e a linha vermelha enrolada nele
    mesh(geo('gBtn', () => { const g2 = strip(new T.CylinderGeometry(0.018, 0.018, 0.012, 14)); g2.rotateX(Math.PI / 2); return g2; }), gold, U.coverL, W - 0.02, 0, th / 2 + 0.006);
    mesh(geo('gTh', () => sweep(Array.from({ length: 30 }, (_, i) => { const a = i * 0.7; return [W - 0.02 + Math.cos(a) * 0.022, Math.sin(a) * 0.022, th / 2 + 0.008 + i * 0.0002]; }).concat([[W - 0.03, -0.06, 0.02], [W - 0.06, -0.16, 0.03], [W - 0.04, -0.26, 0.02]]), 0.0035, { n: 90, m: 5 })), red, U.coverL);
    // páginas
    U.pages = [];
    const pg = geo('gPage', () => { const g2 = new T.PlaneGeometry(W - 0.02, H - 0.03, 6, 1), P = g2.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + (W - 0.02) / 2; P.setXYZ(i, x + 0.006, P.getY(i), Math.sin((x / W) * Math.PI) * 0.012); } g2.computeVertexNormals(); return g2; });
    const np = low() ? 6 : 12;
    for (let i = 0; i < np; i++) { const p = piv(U.book, 0, 0, 0); mesh(pg, pageM, p).castShadow = false; U.pages.push(p); }
    const setOpen = (k) => {
      k = clamp(k);
      U.coverL.rotation.y = Math.PI - (1 - k) * Math.PI; // fechado: capa esquerda dobrada por cima da direita
      U.coverL.position.z = (1 - k) * 0.05; U.coverR.position.z = 0;
      U.pages.forEach((p, i) => { const u = (i + 0.5) / np, t = u < 0.5 ? 0.03 + u * 0.1 : Math.PI - 0.03 - (1 - u) * 0.1; p.rotation.y = t * k; p.position.z = 0.009 + (u >= 0.5 ? 0.016 * k : 0) + (1 - k) * 0.034 * u; });
    };
    g.userData.setOpen = setOpen; setOpen(0);
    g.userData.parts = U; g.userData.anchor = U.book;
    return g;
  };

  // ======================================================================
  // AGULHA: agulha longa (ponta em +Z), buraco na ponta de trás e um fio azul claro passando por ele
  // ======================================================================
  G.TeiaV.needle = (len = 0.9) => {
    const g = new T.Group(), U = {};
    mesh(geo('ndShaft' + len, () => { const g2 = lathe([[0.0, 0], [0.004, 0.03], [0.011, 0.25], [0.012, len - 0.12], [0.01, len - 0.06]], 12); g2.rotateX(-Math.PI / 2); g2.translate(0, 0, len); g2.scale(1, 1, 1); return g2; }), M.steel(), g);
    // olho: oval achatado com furo comprido
    const eyeS = new T.Shape(); eyeS.absellipse(0, 0, 0.012, 0.065, 0, Math.PI * 2); const hole = new T.Path(); hole.absellipse(0, 0, 0.0045, 0.042, 0, Math.PI * 2, true); eyeS.holes.push(hole);
    mesh(geo('ndEye', () => { const g2 = strip(new T.ExtrudeGeometry(eyeS, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 16 })); g2.translate(0, 0, -0.004); g2.rotateX(-Math.PI / 2); g2.rotateZ(Math.PI / 2); g2.translate(0, 0, 0.055); return g2; }), M.steel(), g);
    U.thread = mesh(geo('ndThread', () => sweep([[0, 0.12, 0.2], [0, 0.04, 0.09], [0, 0, 0.055], [0, -0.03, 0.03], [0.05, -0.06, -0.12], [-0.04, -0.05, -0.32], [0.03, -0.09, -0.5]], 0.0035, { n: 50, m: 5 })), M.glow(0x9ae6ff), g);
    U.thread.castShadow = false; U.tip = piv(g, 0, 0, len);
    g.userData.parts = U; g.userData.anchor = U.tip;
    return g;
  };

  // ======================================================================
  // PATAS MECÂNICAS: quatro patas douradas e vermelhas para as costas (origem = placa nas costas, patas para trás/lados)
  // parts.legs[i] = { hip, knee, tip } (gire hip/knee; tip é a garra)
  // ======================================================================
  G.TeiaV.ironLegs = () => {
    const g = new T.Group(), U = {}, gold = mc('ilGold', () => new T.MeshStandardMaterial({ color: 0xe0b048, roughness: 0.24, metalness: 0.75 })), red = mc('ilRed', () => new T.MeshStandardMaterial({ color: 0xb3141c, roughness: 0.3, metalness: 0.45 })), dark = M.iron(), seg = SEG();
    mesh(geo('ilPlate', () => { const g2 = slab([[-0.1, 0.16], [0.1, 0.16], [0.14, 0], [0.08, -0.16], [-0.08, -0.16], [-0.14, 0]], 0.04, 0.008); return g2; }), red, g, 0, 0, -0.02);
    mesh(geo('ilCore', () => { const g2 = strip(new T.CylinderGeometry(0.045, 0.05, 0.05, 16)); g2.rotateX(Math.PI / 2); return g2; }), gold, g, 0, 0, -0.05);
    mesh(geo('ilLight', () => strip(new T.CircleGeometry(0.03, 16))), M.glow(0xffd070), g, 0, 0, -0.0755).rotation.y = Math.PI;
    // segmento: corpo vermelho facetado com trilhos dourados e pistão
    const segG = (len, r) => geo('ilS' + len + r, () => join([[lathe([[r * 0.6, 0], [r, -0.04], [r * 1.1, -len * 0.4], [r * 0.9, -len + 0.04], [r * 0.5, -len]], 6), at(0, 0, 0, 0, Math.PI / 6, 0, 1, 1, 0.7)]]));
    const railG = (len, r) => geo('ilR' + len + r, () => join([[strip(new T.BoxGeometry(r * 0.5, len * 0.8, r * 0.5)), at(0, -len / 2, r * 0.75)], [strip(new T.BoxGeometry(r * 0.5, len * 0.8, r * 0.5)), at(0, -len / 2, -r * 0.75)], [strip(new T.CylinderGeometry(r * 0.22, r * 0.22, len * 0.55, 8)), at(r * 0.95, -len * 0.45, 0)]]));
    U.legs = [];
    for (const [x, y, z, up] of [[1, 0.07, 0, 1], [-1, 0.07, 0, 1], [1, -0.08, 0, 0], [-1, -0.08, 0, 0]]) {
      const hip = piv(g, x * 0.1, y, -0.06); const L1 = 0.62, L2 = 0.85;
      joint(hip, 0.05, gold); mesh(segG(L1, 0.045), red, hip); mesh(railG(L1, 0.045), gold, hip);
      const knee = piv(hip, 0, -L1, 0); joint(knee, 0.042, gold); mesh(segG(L2, 0.038), red, knee); mesh(railG(L2, 0.038), gold, knee);
      const tip = piv(knee, 0, -L2, 0); mesh(geo('ilClaw', () => join([[strip(new T.ConeGeometry(0.03, 0.16, 6)), at(0, -0.06, 0, Math.PI, 0, 0)], [strip(new T.ConeGeometry(0.015, 0.09, 5)), at(0.025, -0.02, 0, Math.PI, 0, 0.6)], [strip(new T.ConeGeometry(0.015, 0.09, 5)), at(-0.025, -0.02, 0, Math.PI, 0, -0.6)]])), gold, tip);
      // pose de descanso: sobem por cima do ombro e descem para os lados, como pernas de aranha
      hip.rotation.set(up ? -0.5 : 0.35, 0, x * (up ? 2.3 : 1.85)); knee.rotation.z = -x * (up ? 1.6 : 1.3);
      U.legs.push({ hip, knee, tip });
    }
    g.userData.parts = U; g.userData.anchor = g;
    return compact(g, U);
  };

  // ======================================================================
  // LINHAS CÓSMICAS: fios de brilho violeta com estrelas correndo por dentro
  // cosmicStrings({ n, w, color }): userData.update(from[], to[]) liga cada par (vetores do mundo; o grupo fica na origem)
  // ======================================================================
  const COS_VS = `varying vec2 vUv; varying float vL, vF; uniform float uW;
    void main(){ vUv = uv; vL = length(modelMatrix[1].xyz);
      vec4 wp = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal), v = normalize(cameraPosition - wp.xyz);
      vF = abs(dot(n, v)); gl_Position = projectionMatrix * viewMatrix * wp; }`;
  const COS_FS = `varying vec2 vUv; varying float vL, vF; uniform float uT; uniform vec3 uC;
    float hs(float x){ return fract(sin(x * 91.7) * 43758.5); }
    void main(){ float core = pow(vF, 2.), y = vUv.y * vL * 14. - uT * 3.;
      float id = floor(y), st = step(.82, hs(id)) * smoothstep(.5, 0., abs(fract(y) - .5)) * (.6 + .4 * sin(uT * 9. + id));
      vec3 c = mix(uC, vec3(1.), core * .55) * (core * 1.3 + .25) + vec3(1., .92, 1.) * st * 1.6;
      gl_FragColor = vec4(c, (core * .85 + st) * smoothstep(0., .04, vUv.y) * smoothstep(1., .96, vUv.y)); }`;
  function cosmicMat(hex) { return mc('cos' + hex, () => new T.ShaderMaterial({ vertexShader: COS_VS, fragmentShader: COS_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: TIME, uC: { value: new T.Color(hex) } } })); }
  const cosG = () => geo('cosG', () => { const g2 = new T.CylinderGeometry(1, 1, 1, 8, 1, true); g2.translate(0, 0.5, 0); return g2; });
  G.TeiaV.cosmicStrings = (o = {}) => {
    const g = new T.Group(), n = o.n || 12, w = o.w || 0.02, mt = cosmicMat(o.color || 0xa060ff), list = [], up = new V3(0, 1, 0), d = new V3();
    for (let i = 0; i < n; i++) { const m = new T.Mesh(cosG(), mt); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; g.add(m); list.push(m); }
    g.userData.update = (from, to) => {
      for (let i = 0; i < n; i++) {
        const m = list[i], a = from[i], b = to[i]; if (!a || !b) { m.visible = false; continue; }
        d.copy(b).sub(a); const L = d.length(); if (L < 1e-4) { m.visible = false; continue; }
        m.position.copy(a); m.quaternion.setFromUnitVectors(up, d.divideScalar(L)); m.scale.set(w, L, w); m.visible = true;
      }
    };
    g.userData.parts = { strings: list }; g.userData.anchor = g;
    return g;
  };

  // ======================================================================
  // ASAS DE GRIFO: asas grandes, escuras e espectrais, penas de metal violeta e fios cósmicos saindo das pontas
  // origem = costas; parts.wingL/wingR (ombro), foreL/foreR (cotovelo), handL/handR (mão): gire para abrir/fechar
  // ======================================================================
  G.TeiaV.griffonWings = () => {
    const g = new T.Group(), U = {}, seg = SEG();
    const feat = mc('gfF', () => { const m = new T.MeshStandardMaterial({ color: 0x6a48a8, roughness: 0.2, metalness: 0.75, emissive: 0x220c48, emissiveIntensity: 0.9, side: T.DoubleSide });
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - abs(dot(normal, v)), 3.); outgoingLight += vec3(.75, .5, 1.) * fr * .9; }
        #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'teia-pena'; return m; });
    const bone = spectral(0x120c1c, 0x8a5ad8), cm = cosmicMat(0xb080ff);
    const fG = (len, w) => geo('gfFt' + len + w, () => { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([w * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t * 0.35), -t * len]); } for (let i = 10; i >= 0; i--) { const t = i / 10; pts.push([-w * 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.1)), -t * len]); } const g2 = slab(pts, 0.008, 0.002); const P = g2.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + Math.pow(-P.getY(i) / len, 2) * 0.05); g2.computeVertexNormals(); return g2; });
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const sh2 = (U['wing' + n] = piv(g, s * 0.12, 0.05, -0.04)); sh2.rotation.set(0, -s * 0.35, s * 0.45);
      const fo = (U['fore' + n] = piv(sh2, s * 0.55, 0, 0)), ha = (U['hand' + n] = piv(fo, s * 0.62, 0, 0)); fo.rotation.z = -s * 0.35; ha.rotation.z = -s * 0.25;
      // ossos
      for (const [p, l, r] of [[sh2, 0.55, 0.045], [fo, 0.62, 0.035], [ha, 0.42, 0.028]]) { const b = mesh(geo('gfB' + l, () => limbG(l, r, r * 0.8, 0.12, seg)), bone, p); b.rotation.z = s * Math.PI / 2; joint(p, r * 1.15, bone); }
      // penas: cobertura curta no braço, secundárias no antebraço, primárias longas na mão (penduradas para baixo e para trás)
      const rows = [[sh2, 7, 0.55, 0.34, 0.075, 0.15], [fo, 8, 0.62, 0.78, 0.09, 0.3], [ha, 7, 0.42, 1.2, 0.1, 0.75]];
      const tips = [];
      for (const [p, k, L, fl, fw, sp] of rows) for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k, f = mesh(fG(fl * (0.85 + 0.3 * t * (p === ha ? 1 : 0.4)), fw), feat, p, s * L * t, -0.02, -0.01 * i);
        f.rotation.set(-0.25, 0, s * (sp * t + (p === ha ? 0.2 : 0)) * 1.0); if (p === ha && i % 2 === 0) tips.push([f, fl]);
      }
      // fios cósmicos pendurados nas pontas das primárias
      for (const [f, fl] of tips) { const c = new T.Mesh(cosG(), cm); c.scale.set(0.012, 0.9 + fl * 0.4, 0.012); c.rotation.x = Math.PI; c.position.y = -fl * 1.15; c.frustumCulled = false; c.renderOrder = 3; f.add(c); }
    }
    g.userData.parts = U; g.userData.anchor = g;
    compact(g, U);
    g.userData.setOpen = (k) => { for (const [s, n] of [[1, 'L'], [-1, 'R']]) { U['wing' + n].rotation.set(0, -s * (0.35 + (1 - k) * 0.9), s * (0.45 - (1 - k) * 0.9)); U['fore' + n].rotation.z = -s * (0.35 + (1 - k) * 1.4); U['hand' + n].rotation.z = -s * (0.25 + (1 - k) * 0.8); } };
    return g;
  };

  // ======================================================================
  // ECOS DE TRAJES: o próprio aranha com outro traje, holográfico (translúcido, linhas de varredura, borda acesa)
  // variantEcho(kind) com kind em 'punk', 'noir', 'bio', 'ferro', 'simbionte'. É um G.Rig (userData.rig, parts = juntas)
  // ======================================================================
  const ECO = {
    punk: { look: { skin: 0xa8162a, robe: 0xa8162a, trim: 0x1c2a6a, pants: 0x1c2a6a, hair: 0x101010, line: 0x200408 }, holo: 0xff4aa8 },
    noir: { look: { skin: 0x2c2c30, robe: 0x2c2c30, trim: 0x18181a, pants: 0x1c1c1e, hair: 0x101010, line: 0x55555c }, holo: 0xe0e4f0 },
    bio: { look: { skin: 0x0e0e12, robe: 0x0e0e12, trim: 0xb01020, pants: 0x0e0e12, hair: 0x101010, line: 0x3a0a10 }, holo: 0xff3040 },
    ferro: { look: { skin: 0xb3141c, robe: 0xb3141c, trim: 0xd9a83a, pants: 0x7a0d12, hair: 0x101010, line: 0x3a0606 }, holo: 0xffc860 },
    simbionte: { look: { skin: 0x0b0b10, robe: 0x0b0b10, trim: 0x101018, pants: 0x0b0b10, hair: 0x101010, line: 0x22222a }, holo: 0x9ab8ff },
  };
  function holo(m, hex) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
    m.transparent = true; m.opacity = 0.62; m.depthWrite = true;
    m.onBeforeCompile = (s, r) => {
      if (prev) prev(s, r);
      s.uniforms.uHc = { value: new T.Color(hex) }; s.uniforms.uHt = TIME;
      s.fragmentShader = 'uniform vec3 uHc; uniform float uHt;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, v), 0., 1.), 2.);
        float sl = sin(gl_FragCoord.y * 1.3 + uHt * 14.) * .5 + .5, band = smoothstep(.97, 1., sin(gl_FragCoord.y * .02 - uHt * 3.));
        outgoingLight = outgoingLight * .75 + uHc * (fr * 1.4 + band * .6) + uHc * .12;
        diffuseColor.a = clamp(diffuseColor.a * (.75 + .25 * sl) + fr * .4 + band * .3, 0., 1.) * (.92 + .08 * sin(uHt * 37.)); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'teia-eco-' + key;
  }
  // jaqueta aberta na frente que acompanha o tronco do lutador (peito do boneco em y = 1,3)
  const jacket = (k, gap) => geo(k, () => { const pts = [[0.165, -0.24], [0.17, -0.1], [0.165, 0.05], [0.19, 0.16], [0.205, 0.24], [0.17, 0.3], [0.1, 0.34]]; const g2 = strip(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 20, gap, Math.PI * 2 - gap * 2)); g2.scale(1.18, 1, 0.82); return g2; });
  G.TeiaV.variantEcho = (kind = 'punk') => {
    const E = ECO[kind] || ECO.punk, rig = new G.Rig(Object.assign({ style: 'web' }, E.look)), j = rig.j;
    rig.sash1.group.visible = false; rig.sash2.group.visible = false; rig.hairChain.group.visible = false;
    const g = new T.Group(); g.add(rig.root);
    const add = (parent, gg, mt, x = 0, y = 0, z = 0) => mesh(gg, mt, parent, x, y, z);
    if (kind === 'punk') { // crista de espetos, jaqueta sem manga com tachas, alfinetes
      add(j.head, geo('ekMoh', () => { const L = []; for (let i = 0; i < 7; i++) L.push([strip(new T.ConeGeometry(0.022, 0.13 - Math.abs(i - 3) * 0.012, 5)), at(0, 0.24 - Math.abs(i - 3) * 0.012, 0.09 - i * 0.035, -0.5 - i * 0.12, 0, 0)]); return join(L); }), wood(0x1a3a8a));
      add(j.chest, jacket('ekVest', 0.5), M.cloth(0x2a3048));
      for (const s of [1, -1]) add(j['arm' + (s > 0 ? 'L' : 'R')], geo('ekStud', () => { const L = []; for (let i = 0; i < 5; i++) L.push([strip(new T.ConeGeometry(0.012, 0.035, 5)), at(s * 0.0 + Math.cos(i) * 0.05, 0.05, Math.sin(i * 1.3) * 0.05)]); return join(L); }), M.steel());
    }
    if (kind === 'noir') { // chapéu de aba larga, sobretudo e cachecol
      add(j.head, geo('enHat', () => join([[lathe([[0.001, 0.0], [0.24, 0.0], [0.25, 0.012], [0.12, 0.02], [0.115, 0.12], [0.06, 0.135], [0, 0.13]], 24), at(0, 0.2, -0.01, -0.12, 0, 0)]])), M.cloth(0x1a1a1c));
      add(j.chest, jacket('enCoat', 0.3), M.cloth(0x2a2a2e));
      add(j.hips, drape(0.19, 0.3, 0.72, { open: 0.7, seed: 12, folds: 8, flat: 0.8 }), M.cloth(0x2a2a2e), 0, 0.12, 0);
      add(j.neck, geo('enScarf', () => { const g2 = strip(new T.TorusGeometry(0.075, 0.025, 6, 16)); g2.rotateX(Math.PI / 2); return g2; }), M.cloth(0x3a3a40), 0, 0.03, 0);
    }
    if (kind === 'bio') { // raios vermelhos acesos pelo corpo
      const bolt = geo('ebBolt', () => slab([[0, 0], [0.03, -0.08], [0.012, -0.085], [0.04, -0.17], [-0.01, -0.07], [0.008, -0.066], [-0.012, 0]], 0.004, 0));
      const rm = M.glow(0xff2a3a);
      for (const [p, x, y, z, ry, sc] of [['chest', 0.09, 0.24, 0.11, 0.4, 1.2], ['chest', -0.09, 0.24, 0.11, -0.4, 1.2], ['foreL', 0.035, -0.05, 0, 1.57, 0.9], ['foreR', -0.035, -0.05, 0, -1.57, 0.9], ['shinL', 0.04, -0.05, 0.03, 1.2, 1.1], ['shinR', -0.04, -0.05, 0.03, -1.2, 1.1]]) { const b = add(j[p], bolt, rm, x, y, z); b.rotation.y = ry; b.scale.setScalar(sc); b.castShadow = false; }
    }
    if (kind === 'ferro') { const L = G.TeiaV.ironLegs(); L.scale.setScalar(0.7); L.position.set(0, 0.16, -0.12); j.chest.add(L); }
    if (kind === 'simbionte') { // tentáculos nas costas
      const tm = spectral(0x0b0b10, 0x5a6aa0);
      for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, hi = i < 2 ? 0.25 : 0.05; add(j.chest, geo('esT' + i, () => sweep([[s * 0.06, hi, -0.12], [s * 0.25, hi + 0.12, -0.35], [s * 0.45, hi + 0.02, -0.45], [s * 0.6, hi - 0.15 + i * 0.05, -0.38]], (u) => 0.035 * (1 - u) + 0.004, { n: 14, m: 6 })), tm); }
    }
    // tudo vira holograma
    const swap = new Map();
    const dress = (m) => {
      if (!m.material) return; m.castShadow = false;
      const one = (mt) => { if (!mt || (!mt.isMeshStandardMaterial && !mt.isMeshBasicMaterial)) return mt; if (!swap.has(mt)) { const c = mt.isMeshBasicMaterial ? new T.MeshStandardMaterial({ color: mt.color, emissive: mt.color, emissiveIntensity: 1 }) : mt.clone(); if (!mt.isMeshBasicMaterial) { c.onBeforeCompile = mt.onBeforeCompile; c.customProgramCacheKey = mt.customProgramCacheKey; } c.userData = Object.assign({}, mt.userData); holo(c, E.holo); swap.set(mt, c); } return swap.get(mt); };
      m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
    };
    g.traverse(dress);
    const mk = rig.makeBody.bind(rig); rig.makeBody = (lv) => { const l = mk(lv); l.forEach(dress); return l; };
    g.userData.rig = rig; g.userData.parts = j; g.userData.anchor = j.chest; g.userData.kind = kind;
    return g;
  };

  // ======================================================================
  // EXÉRCITO: muitas marionetes simples numa malha instanciada só (uma chamada de desenho para 100)
  // soldierArmy(n, { tints: [..] }): userData.set(i, x, y, z, yaw, k) põe a marionete i; userData.sway(t) balança todas
  // ======================================================================
  G.TeiaV.soldierArmy = (n = 100, o = {}) => {
    const tints = o.tints || [0x8a2a2a, 0x2a4a8a, 0x3a6a3a, 0x8a6a2a];
    const base = geo('armyG', () => {
      const W = 0xa88458, D = 0x3a2a1c, L = [];
      L.push([paint(lathe([[0, -0.08], [0.13, -0.06], [0.14, 0.15], [0.19, 0.42], [0.08, 0.52], [0, 0.53]], 7), W), at(0, 0.92, 0, 0, 0, 0, 1, 1, 0.7)]);
      L.push([paint(strip(new T.CylinderGeometry(0.18, 0.21, 0.6, 7, 1)), 0xffffff), at(0, 1.08, 0, 0, 0, 0, 1, 1, 0.74)]); // tabardo (branco = cor da instância)
      L.push([paint(lathe([[0, -0.08], [0.08, -0.06], [0.1, 0.04], [0.085, 0.11], [0, 0.13]], 7), W), at(0, 1.58, 0)]);
      L.push([paint(strip(new T.ConeGeometry(0.12, 0.09, 7)), 0xffffff), at(0, 1.73, 0)]);
      for (const s of [1, -1]) {
        L.push([paint(strip(new T.CylinderGeometry(0.035, 0.03, 0.52, 5)), W), at(s * 0.22, 1.08, 0.04, -0.3, 0, s * 0.08)]);
        L.push([paint(strip(new T.CylinderGeometry(0.04, 0.032, 0.8, 5)), W), at(s * 0.09, 0.46, 0)]);
        L.push([paint(strip(new T.BoxGeometry(0.08, 0.05, 0.16)), D), at(s * 0.09, 0.03, 0.04)]);
      }
      L.push([paint(strip(new T.CylinderGeometry(0.01, 0.01, 1.3, 4)), 0x2a2a30), at(-0.22, 1.2, 0.2)]);
      return join(L);
    });
    // a cor da instância tinge só o que é branco na malha (tabardo e chapéu)
    const mat = mc('armyM', () => { const m = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor = vec3(1.);
        #ifdef USE_COLOR
          vColor = color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          if (min(color.r, min(color.g, color.b)) > .99) vColor = instanceColor.xyz;
        #endif`); }; m.customProgramCacheKey = () => 'teia-exercito'; return m; });
    const im = new T.InstancedMesh(base, mat, n); im.castShadow = !low(); im.receiveShadow = true; im.frustumCulled = false;
    const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pos = [], yaws = [];
    for (let i = 0; i < n; i++) { im.setColorAt(i, c.setHex(tints[i % tints.length])); pos.push(new V3(0, -99, 0)); yaws.push(0); }
    const put = (i, k = 1, bob = 0, tilt = 0) => { e.set(tilt, yaws[i], 0); q.setFromEuler(e); m4.compose(tv.set(pos[i].x, pos[i].y + bob, pos[i].z), q, sv.set(k, k, k)); im.setMatrixAt(i, m4); };
    const tv = new V3(), sv = new V3();
    for (let i = 0; i < n; i++) put(i);
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    const g = new T.Group(); g.add(im);
    g.userData.set = (i, x, y, z, yaw = 0, k = 1) => { pos[i].set(x, y, z); yaws[i] = yaw; pos[i].k = k; put(i, k); im.instanceMatrix.needsUpdate = true; };
    g.userData.sway = (t) => { for (let i = 0; i < n; i++) if (pos[i].y > -50) put(i, pos[i].k || 1, Math.abs(Math.sin(t * 6 + i * 1.7)) * 0.06, Math.sin(t * 3 + i) * 0.05); im.instanceMatrix.needsUpdate = true; };
    g.userData.parts = { mesh: im }; g.userData.anchor = g; g.userData.count = n;
    return g;
  };
})();
