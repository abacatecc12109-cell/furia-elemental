// RELÓGIO — ALIENÍGENAS B: Colosso (16), Infinito (17), Núcleo (18), Dínamo (21) e Assombro (22).
// Cada alien: corpo próprio de primitivas juntadas (cores por vértice, poucas malhas, presas nos ossos do boneco), poses
// com prefixo xb, 8 golpes próprios e arquétipos novos xb* (todo dano por G.hit, acertando todos os inimigos).
// Geometrias e materiais são montados uma vez (compartilhados por todos os lutadores) e marcados userData.keep.
(function () {
  if (!window.G || !G.OmniReg) return;
  const T = THREE, FX = G.FX, A = G.ARCH, PO = G.POSE;
  const EL = 'omni';
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (o) => { o.userData.keep = true; return o; };
  const scl = (c) => (c.rig && c.rig.root.scale.x) || 1;
  const UP = new T.Vector3(0, 1, 0);

  // ---------- dano (igual ao resto do relógio: el 'omni', extras de prender/lentidão/paralisia/dreno) ----------
  function hitOne(c, f, p, dir, pos) {
    const res = G.hit(f, { src: c, dmg: p.dmg != null ? p.dmg : 10, kb: p.kb != null ? p.kb : 5, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: EL, dir: dir || p.dir || dirTo(c.pos, f.pos), pos, burn: p.burn, ub: p.ub, minor: p.minor });
    if (landed(res)) {
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.para && G.voltParalyze && !f.boss) G.voltParalyze(f, p.para);
      if (p.chiDrain) f.chi = Math.max(0, f.chi - p.chiDrain);
    }
    return res;
  }
  const target = (c, range = 40) => {
    if (alive(c.opp) && flatD(c.opp.pos, c.pos) < range && foes(c).includes(c.opp)) return c.opp;
    let b = null, bd = range; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b;
  };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  const rep = (c, p, fn) => { const n = p.n || 1; for (let i = 0; i < n; i++) { if (i === 0) fn(i); else G.W.later(i * (p.gap || 0.15), () => { if (alive(c)) fn(i); }, c); } };
  const moving = (c, id) => c.state === 'move' && c.move && c.move.id === id;
  // puxa o alvo até a frente de quem puxou
  function pullTo(c, f, d = 1.4) {
    const to = inArena(c.front(d * Math.max(1, scl(c) * 0.6), 0)); const from = f.pos.clone(); let k = 0;
    const step = () => { if (!alive(f)) return; k = Math.min(1, k + 0.2); f.pos.x = G.lerp(from.x, to.x, k); f.pos.z = G.lerp(from.z, to.z, k); if (k < 1) G.W.later(0.03, step, c); };
    step();
  }

  // ======================================================================
  // GEOMETRIA: primitivas juntadas numa malha com cor por vértice
  // ======================================================================
  const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const _c = new T.Color();
  // items: [geometria, matriz, cor]
  function vmerge(items) {
    const pos = [], nor = [], col = [];
    for (const [g, m, hex] of items) {
      const h = g.index ? g.toNonIndexed() : g.clone();
      if (m) h.applyMatrix4(m);
      if (!h.attributes.normal) h.computeVertexNormals();
      const P = h.attributes.position.array, N = h.attributes.normal.array, flip = m && m.determinant() < 0;
      _c.setHex(hex == null ? 0xffffff : hex);
      for (let t = 0; t < P.length / 3; t += 3) for (const o of flip ? [0, 2, 1] : [0, 1, 2]) { const i = (t + o) * 3; pos.push(P[i], P[i + 1], P[i + 2]); nor.push(N[i], N[i + 1], N[i + 2]); col.push(_c.r, _c.g, _c.b); }
      h.dispose(); g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.computeBoundingSphere(); out.boundingSphere.radius += 0.5; return keep(out);
  }
  const S = (r, a = 12, b = 8) => new T.SphereGeometry(r, a, b);
  const C = (r0, r1, h, s = 10) => new T.CylinderGeometry(r0, r1, h, s);
  const K = (r, h, s = 6) => { const g = new T.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return g; }; // base em y=0, ponta em y=h
  const B = (x, y, z) => new T.BoxGeometry(x, y, z);
  const O = (r) => new T.OctahedronGeometry(r, 0);
  const TR = (R, r, rs = 6, ts = 18, arc = Math.PI * 2) => new T.TorusGeometry(R, r, rs, ts, arc);
  // membro: de y=0 (r0) até y=-len (r1), pontas arredondadas e barriga leve
  function limb(len, r0, r1, seg = 10, bul = 0.12) {
    const V2 = (x, y) => new T.Vector2(Math.max(0.0005, x), y), pts = [];
    for (let i = 0; i <= 3; i++) { const a = (i / 3) * Math.PI / 2; pts.push(V2(Math.sin(a) * r1, -len - Math.cos(a) * r1 * 0.7)); }
    for (let i = 1; i < 6; i++) { const t = i / 6, r = (r1 + (r0 - r1) * t) * (1 + bul * Math.sin(Math.PI * t)); pts.push(V2(r, -len * (1 - t))); }
    for (let i = 0; i <= 3; i++) { const a = (1 - i / 3) * Math.PI / 2; pts.push(V2(Math.sin(a) * r0, Math.cos(a) * r0 * 0.7)); }
    return new T.LatheGeometry(pts, seg);
  }
  // tubo afinando ao longo de pontos (chifres, antenas, cauda, névoa)
  function sweep(pts, rf, n = 14, m = 7) {
    const cv = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, 'centripetal');
    const fr = cv.computeFrenetFrames(n, false), pos = [], idx = [], p = new T.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = i / n; cv.getPointAt(u, p); const r = typeof rf === 'function' ? rf(u) : rf, N = fr.normals[i], Bn = fr.binormals[i];
      for (let j = 0; j < m; j++) { const a = (j / m) * 6.2832, cc = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(p.x + N.x * cc + Bn.x * s, p.y + N.y * cc + Bn.y * s, p.z + N.z * cc + Bn.z * s); if (i < n) { const q = i * m + j, w = i * m + ((j + 1) % m); idx.push(q, w, q + m, w, w + m, q + m); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // barbatana fina: base ao longo de z (y=0), ponta para cima e para trás; espessura em x
  function finG(w, h, d = 0.03, lean = 0.5) {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0);
    s.quadraticCurveTo(w * 0.55, h * 0.55, w * lean, h); s.quadraticCurveTo(-w * 0.1, h * 0.5, -w / 2, 0);
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2);
    g.deleteAttribute('uv'); return g;
  }
  const GEO = {}; const geoOf = (k, fn) => GEO[k] || (GEO[k] = fn());
  const std = (o = {}) => keep(new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.1 }, o)));
  const glowM = (o = {}) => keep(new T.MeshBasicMaterial(Object.assign({ color: 0xffffff, vertexColors: true }, o)));
  const addM = (color, opacity = 0.7) => keep(new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  // malha presa num osso (sem sombra)
  function put(parent, geo, mat, tag) { const m = new T.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false; if (tag) m.userData.tag = tag; parent.add(m); return m; }
  function pivot(parent, x, y, z, tag) { const g = new T.Group(); g.position.set(x, y, z); g.userData.tag = tag; parent.add(g); return g; }

  // ---------- efeitos temporários (materiais próprios, liberados no fim) ----------
  function tempG(obj, life, upd) {
    const g = new T.Group(); g.add(obj);
    return FX.temp(g, life, (e, k, dt) => {
      if (upd) upd(k, dt, g);
      if (k >= 1) g.traverse((o) => { if (o.material && o.material.userData.tmp) o.material.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); });
    });
  }
  const tmpM = (color, opacity = 0.7, add = true) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: T.DoubleSide }); m.userData.tmp = true; return m; };
  const UNIT = { sph: keep(S(1, 16, 10)), beam: keep((() => { const g = new T.CylinderGeometry(1, 1, 1, 10, 1, true); g.rotateX(Math.PI / 2); return g; })()), ring: keep(TR(1, 0.06, 6, 36)), disc: keep(new T.CircleGeometry(1, 32)), oct: keep(O(1)) };
  // arco horizontal virado para onde o lutador olha (centro = frente)
  function arcFx(c, r, ang, y, o = {}) {
    const g = new T.Group(); g.position.set(c.pos.x, y, c.pos.z); g.rotation.y = c.yaw;
    const m = new T.Mesh(new T.TorusGeometry(r, o.th || 0.08, 4, 26, ang * 2), tmpM(o.color || 0xffffff, o.alpha || 0.8));
    m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.PI / 2 - ang; if (o.tilt) m.rotation.y = o.tilt; g.add(m);
    const a0 = o.alpha || 0.8, sp = o.spin || 0;
    tempG(g, o.life || 0.3, (k, dt) => { m.rotation.z += sp * dt; const s = 1 + k * (o.grow || 0.25); g.scale.set(s, 1, s); m.material.opacity = a0 * (1 - k); });
  }
  // esfera que cresce e some (explosões, singularidades)
  function sphereFx(pos, r0, r1, life, color, alpha = 0.6, ease = 'cubic') {
    const m = new T.Mesh(UNIT.sph, tmpM(color, alpha));
    m.position.copy(pos);
    tempG(m, life, (k) => { const s = G.lerp(r0, r1, G.E[ease](k)); m.scale.setScalar(Math.max(0.01, s)); m.material.opacity = alpha * (1 - k * k); });
  }
  function ringFx(pos, r0, r1, life, color, alpha = 0.7, normal) {
    const m = new T.Mesh(UNIT.ring, tmpM(color, alpha)); m.position.copy(pos);
    if (normal) m.lookAt(pos.clone().add(normal)); else m.rotation.x = -Math.PI / 2;
    tempG(m, life, (k) => { const s = G.lerp(r0, r1, G.E.cubic(k)); m.scale.set(s, s, s); m.material.opacity = alpha * (1 - k); });
  }
  const bolt = (a, b, o = {}) => { if (G.voltBoltFx) G.voltBoltFx(a, b, Object.assign({ w: 0.05, life: 0.18 }, o)); };

  // ======================================================================
  // MATERIAIS (uma vez por arquivo)
  // ======================================================================
  const MAT = {
    colBody: std({ roughness: 0.45, metalness: 0.15 }),
    glowY: glowM(), glowC: glowM(),
    horn: std({ roughness: 0.3, metalness: 0.05, emissive: 0x6a8aff, emissiveIntensity: 0.12 }),
    nucBody: std({ roughness: 0.32, metalness: 0.55 }),
    nucGlow: glowM(), halo: addM(0xb8ff3a, 0.75), haloIn: addM(0xf4ffd0, 0.6),
    dinBody: std({ roughness: 0.5, metalness: 0.25 }), dinGlow: glowM(),
    ghBody: std({ transparent: true, opacity: 0.6, roughness: 0.8, metalness: 0, emissive: 0x231a3a, emissiveIntensity: 0.6 }),
    ghPhase: keep(new T.MeshBasicMaterial({ color: 0x8a86b8, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true })),
    ghMist: addM(0x9aa4e8, 0.16), ghMist2: addM(0x6a5ab8, 0.13), ghChain: std({ roughness: 0.4, metalness: 0.7 }), ghEye: glowM(),
  };
  // céu estrelado dentro do corpo: estrelas presas à tela (o corpo é uma "janela" para o espaço), piscando, com borda azulada
  const TIME = (FX && FX.time) || { value: 0 };
  MAT.star = keep(new T.ShaderMaterial({
    uniforms: { uT: TIME },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }',
    fragmentShader: [
      'uniform float uT; varying vec3 vN; varying vec3 vV;',
      'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'void main(){',
      '  vec2 g = floor(gl_FragCoord.xy / 2.0); float r = h(g);',
      '  float s = step(0.965, r) * (0.55 + 0.45 * sin(uT * 3.0 + r * 90.0));',
      '  float r2 = h(floor(gl_FragCoord.xy / 9.0) + 17.0);',
      '  float big = step(0.985, r2) * (0.6 + 0.4 * sin(uT * 1.7 + r2 * 50.0));',
      '  float neb = 0.5 + 0.5 * sin(gl_FragCoord.x * 0.011 + gl_FragCoord.y * 0.007 + uT * 0.3);',
      '  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);',
      '  vec3 base = mix(vec3(0.015, 0.012, 0.05), vec3(0.14, 0.05, 0.26), neb * neb * 0.7);',
      '  vec3 col = base + vec3(s) + vec3(0.85, 0.92, 1.0) * big + vec3(0.35, 0.45, 1.0) * rim * 0.75;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'].join('\n'),
  }));

  // ======================================================================
  // MODELOS
  // ======================================================================
  // mão presa no osso da mão (pulso em y=0, dedos para baixo, frente = +z, palma virada para o corpo)
  // o: { s: lado (+1 esq / -1 dir), k: tamanho, col, n: dedos, curl, fl: comprimento do dedo, tip: cor da garra, tipL, thumb }
  function handItems(o) {
    const s = o.s || 1, k = o.k || 1, col = o.col, n = o.n || 4, fl = (o.fl || 0.075) * k, curl = o.curl == null ? 0.35 : o.curl, out = [];
    out.push([S(1, 10, 8), M(0, -0.045 * k, 0.006 * k, 0, 0, 0, (o.pw || 0.032) * k, 0.052 * k, 0.046 * k), col]);
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0.01 * k : (-0.024 + (i / (n - 1)) * 0.054) * k, len = fl * (i === 0 || i === n - 1 ? 0.86 : 1);
      const fg = limb(len, 0.012 * k * (o.fr || 1), 0.0095 * k * (o.fr || 1), 6, 0.05);
      const m = M(-0.004 * k * s, -0.088 * k, z, 0, 0, -curl * s);
      out.push([fg, m, col]);
      if (o.tip != null) { const t = K(0.011 * k, (o.tipL || 0.05) * k, 4); t.rotateX(Math.PI); t.translate(0, -len - 0.004 * k, 0); out.push([t, m, o.tip]); }
    }
    if (o.thumb !== false) out.push([limb(0.05 * k, 0.013 * k, 0.01 * k, 6, 0.05), M(-0.016 * k * s, -0.035 * k, 0.03 * k, -0.75, 0, -0.45 * s), col]);
    return out;
  }
  // pé preso no osso do pé (tornozelo em y=0, sola em y≈-0.08, frente = +z)
  function footItems(o) {
    const k = o.k || 1, col = o.col, out = [];
    out.push([S(1, 12, 8), M(0, -0.035, 0.045 * k, 0, 0, 0, 0.068 * k, 0.05, 0.12 * k), col]);
    if (o.sole != null) out.push([B(0.12 * k, 0.022, 0.25 * k), M(0, -0.07, 0.05 * k), o.sole]);
    const n = o.toes || 0;
    for (let i = 0; i < n; i++) {
      const x = (n === 1 ? 0 : (-0.04 + (i / (n - 1)) * 0.08)) * k;
      out.push([S(1, 8, 6), M(x, -0.05, 0.155 * k, 0, 0, 0, 0.024 * k, 0.026, 0.04 * k), o.toeCol != null ? o.toeCol : col]);
      if (o.claw != null) out.push([K(0.012 * k, 0.05 * k, 4), M(x, -0.055, 0.185 * k, Math.PI / 2, 0, 0), o.claw]);
    }
    return out;
  }

  // ---------- COLOSSO: gigante cósmico carmesim e marfim, crista e barbatanas cobalto ----------
  const CO = { R: 0xb3262a, Rd: 0x7e1820, W: 0xece4d2, Bl: 0x2a58d0, D: 0x1c1c28 };
  const gCol = () => geoOf('col', () => {
    const { R, Rd, W, Bl, D } = CO, g = {};
    g.chest = vmerge([
      [S(1, 14, 10), M(0, 0.1, 0, 0, 0, 0, 0.28, 0.27, 0.17), R],
      [S(1, 12, 8), M(0, 0.13, 0.072, 0, 0, 0, 0.2, 0.2, 0.11), W],
      [S(1, 10, 8), M(0.085, 0.13, 0.1, 0, 0, 0, 0.1, 0.085, 0.07), W], [S(1, 10, 8), M(-0.085, 0.13, 0.1, 0, 0, 0, 0.1, 0.085, 0.07), W],
      [C(0.16, 0.2, 0.24, 10), M(0, -0.1, 0), R],
      [B(0.09, 0.05, 0.03), M(0, -0.02, 0.165, 0.12), W], [B(0.085, 0.045, 0.03), M(0, -0.08, 0.168, 0.05), W], [B(0.08, 0.045, 0.03), M(0, -0.135, 0.165, -0.05), W],
      [C(0.085, 0.105, 0.17, 8), M(0, 0.33, 0), Rd],
      [finG(0.3, 0.36, 0.03, 0.6), M(0.29, 0.27, -0.04, 0, 0, -0.38), Bl],
      [finG(0.3, 0.36, 0.03, 0.6), M(-0.29, 0.27, -0.04, 0, 0, 0.38), Bl],
      [finG(0.32, 0.18, 0.03, 0.55), M(0, 0.04, -0.16, -0.35, 0, 0), Bl],
      [S(1, 10, 6), M(0.19, 0.26, 0, 0, 0, 0, 0.11, 0.07, 0.12), W], [S(1, 10, 6), M(-0.19, 0.26, 0, 0, 0, 0, 0.11, 0.07, 0.12), W],
    ]);
    g.emb = vmerge([[O(0.06), M(0, 0.15, 0.188, 0, 0, 0, 1, 1.35, 0.35), 0x9af4ff], [TR(0.075, 0.012, 4, 16), M(0, 0.15, 0.185), 0x3ab8ff]]);
    // crista curva da testa até a nuca
    const crest = sweep([[0, 0.17, 0.1], [0, 0.26, 0.06], [0, 0.3, -0.04], [0, 0.26, -0.15], [0, 0.17, -0.2]], (u) => 0.03 + 0.02 * Math.sin(u * Math.PI), 14, 6);
    g.head = vmerge([
      [S(0.13, 14, 10), M(0, 0.12, -0.01, 0, 0, 0, 0.96, 1.12, 1.05), R],
      [S(0.12, 12, 8), M(0, 0.085, 0.055, 0, 0, 0, 0.8, 0.9, 0.62), W],
      [B(0.17, 0.03, 0.04), M(0, 0.165, 0.1, 0.25), R],
      [B(0.05, 0.008, 0.01), M(0, 0.052, 0.118), D],
      [crest, M(0, 0, 0, 0, 0, 0, 1, 1, 1), Bl], [finG(0.28, 0.12, 0.03, 0.5), M(0, 0.27, -0.06, 0.1, 0, 0), Bl],
      [K(0.045, 0.17, 4), M(0.12, 0.12, -0.02, 0, 0, -1.25), Bl], [K(0.045, 0.17, 4), M(-0.12, 0.12, -0.02, 0, 0, 1.25), Bl],
    ]);
    g.eyes = vmerge([[S(0.024, 8, 6), M(0.045, 0.135, 0.124, 0, 0, -0.2, 1.7, 0.6, 0.5), 0xfff27a], [S(0.024, 8, 6), M(-0.045, 0.135, 0.124, 0, 0, 0.2, 1.7, 0.6, 0.5), 0xfff27a]]);
    g.hips = vmerge([
      [S(1, 12, 8), M(0, -0.02, 0, 0, 0, 0, 0.2, 0.15, 0.15), R],
      [TR(0.17, 0.03, 6, 18), M(0, 0.06, 0, Math.PI / 2, 0, 0, 1.12, 0.88, 1), D],
      [B(0.07, 0.05, 0.03), M(0, 0.06, 0.155), Bl],
      [C(0.15, 0.17, 0.16, 10), M(0, 0.13, 0), R],
    ]);
    const arm = (s) => vmerge([[S(0.105, 10, 8), M(0, 0.01, 0), R], [limb(0.3, 0.085, 0.07), null, R], [C(0.074, 0.074, 0.05, 10), M(0, -0.25, 0), W], [finG(0.14, 0.1, 0.025, 0.5), M(0.07 * s, -0.12, -0.01, 0, 0, -1.3 * s), Bl]]);
    g.armL = arm(1); g.armR = arm(-1);
    g.fore = vmerge([[limb(0.25, 0.07, 0.06), null, W], [C(0.08, 0.076, 0.06, 10), M(0, -0.2, 0), Bl], [TR(0.074, 0.01, 4, 14), M(0, -0.17, 0, Math.PI / 2), W]]);
    g.handL = vmerge(handItems({ s: 1, k: 1.3, col: R, n: 3, fr: 1.3, pw: 0.038, curl: 0.45 }));
    g.handR = vmerge(handItems({ s: -1, k: 1.3, col: R, n: 3, fr: 1.3, pw: 0.038, curl: 0.45 }));
    g.leg = vmerge([[limb(0.45, 0.1, 0.082), null, R], [S(0.072, 10, 8), M(0, -0.45, 0.045, 0, 0, 0, 1, 0.9, 0.7), W]]);
    g.shin = vmerge([[limb(0.4, 0.078, 0.068), null, W], [C(0.088, 0.082, 0.07, 10), M(0, -0.33, 0), R], [finG(0.12, 0.09, 0.022, 0.6), M(0, -0.2, -0.065, -0.4, 0, 0), Bl]]);
    g.foot = vmerge(footItems({ k: 1.1, col: R, sole: D, toes: 3, toeCol: W }));
    return g;
  });
  function buildColosso(c) {
    const j = c.rig.j, g = gCol(), m = MAT.colBody, out = [];
    out.push(put(j.chest, g.chest, m), put(j.chest, g.emb, MAT.glowC, 'emb'), put(j.head, g.head, m), put(j.head, g.eyes, MAT.glowY), put(j.hips, g.hips, m));
    out.push(put(j.armL, g.armL, m), put(j.armR, g.armR, m), put(j.foreL, g.fore, m), put(j.foreR, g.fore, m), put(j.handL, g.handL, m), put(j.handR, g.handR, m));
    out.push(put(j.legL, g.leg, m), put(j.legR, g.leg, m), put(j.shinL, g.shin, m), put(j.shinR, g.shin, m), put(j.footL, g.foot, m), put(j.footR, g.foot, m));
    return out;
  }

  // ---------- INFINITO: corpo de céu estrelado, chifres brancos curvos ----------
  const gInf = () => geoOf('inf', () => {
    const g = {};
    g.chest = vmerge([[S(1, 14, 10), M(0, 0.1, 0, 0, 0, 0, 0.24, 0.27, 0.15)], [C(0.14, 0.17, 0.24, 10), M(0, -0.1, 0)], [C(0.065, 0.08, 0.17, 8), M(0, 0.33, 0)], [S(0.09, 10, 8), M(0.2, 0.25, 0)], [S(0.09, 10, 8), M(-0.2, 0.25, 0)]]);
    g.head = vmerge([[S(0.125, 14, 10), M(0, 0.12, 0, 0, 0, 0, 0.88, 1.15, 1.0)], [S(0.07, 10, 6), M(0, 0.04, 0.05, 0, 0, 0, 1, 0.8, 1)]]);
    const horn = (s) => sweep([[0.07 * s, 0.17, 0.0], [0.15 * s, 0.26, 0.02], [0.2 * s, 0.38, 0.07], [0.19 * s, 0.5, 0.15], [0.14 * s, 0.57, 0.22]], (u) => 0.038 * (1 - u) + 0.003, 14, 7);
    g.horns = vmerge([[horn(1), null, 0xf6f6ff], [horn(-1), null, 0xf6f6ff], [B(0.16, 0.018, 0.02), M(0, 0.2, 0.105, -0.2), 0xf0f0ff], [TR(0.072, 0.008, 4, 16), M(0, 0.18, 0, Math.PI / 2 - 0.25, 0, 0, 1.15, 1.25, 1), 0xf0f0ff]]);
    // gola e ombreiras brancas finas (contorno do corpo cósmico)
    g.trim = vmerge([[TR(0.085, 0.012, 4, 18), M(0, 0.3, 0, Math.PI / 2), 0xf0f0ff], [K(0.022, 0.12, 4), M(0.21, 0.3, 0, 0, 0, -0.5), 0xf0f0ff], [K(0.022, 0.12, 4), M(-0.21, 0.3, 0, 0, 0, 0.5), 0xf0f0ff], [O(0.03), M(0, 0.15, 0.15, 0, 0, 0, 1, 1.6, 0.4), 0xdff8ff]]);
    g.eyes = vmerge([[S(0.028, 8, 6), M(0.045, 0.14, 0.118, 0, 0, -0.35, 1.6, 0.6, 0.6), 0xdff8ff], [S(0.028, 8, 6), M(-0.045, 0.14, 0.118, 0, 0, 0.35, 1.6, 0.6, 0.6), 0xdff8ff]]);
    g.hips = vmerge([[S(1, 12, 8), M(0, -0.02, 0, 0, 0, 0, 0.17, 0.13, 0.13)], [C(0.13, 0.15, 0.16, 10), M(0, 0.12, 0)]]);
    g.arm = vmerge([[S(0.085, 10, 8)], [limb(0.3, 0.065, 0.055)]]);
    g.fore = vmerge([[limb(0.25, 0.055, 0.042)]]);
    g.handL = vmerge(handItems({ s: 1, k: 1.05, n: 4, fl: 0.1, fr: 0.85, pw: 0.026, curl: 0.2 }));
    g.handR = vmerge(handItems({ s: -1, k: 1.05, n: 4, fl: 0.1, fr: 0.85, pw: 0.026, curl: 0.2 }));
    g.leg = vmerge([[limb(0.45, 0.085, 0.064)]]);
    g.shin = vmerge([[limb(0.41, 0.064, 0.044)]]);
    g.foot = vmerge([[S(1, 10, 8), M(0, -0.04, 0.05, 0, 0, 0, 0.05, 0.045, 0.12)], [K(0.03, 0.12, 6), M(0, -0.05, 0.13, Math.PI / 2, 0, 0)]]);
    return g;
  });
  function buildInfinito(c) {
    const j = c.rig.j, g = gInf(), m = MAT.star, out = [];
    out.push(put(j.chest, g.chest, m), put(j.chest, g.trim, MAT.horn), put(j.head, g.head, m), put(j.head, g.horns, MAT.horn), put(j.head, g.eyes, MAT.glowC, 'eyes'), put(j.hips, g.hips, m));
    out.push(put(j.armL, g.arm, m), put(j.armR, g.arm, m), put(j.foreL, g.fore, m), put(j.foreR, g.fore, m), put(j.handL, g.handL, m), put(j.handR, g.handR, m));
    out.push(put(j.legL, g.leg, m), put(j.legR, g.leg, m), put(j.shinL, g.shin, m), put(j.shinR, g.shin, m), put(j.footL, g.foot, m), put(j.footR, g.foot, m));
    return out;
  }

  // ---------- NÚCLEO: cavaleiro nuclear de armadura branca e verde, reator no peito e anel atrás ----------
  const NU = { W: 0xdfe3dc, G: 0x1f5a34, D: 0x24282a, Y: 0xc6ff3a };
  const gNuc = () => geoOf('nuc', () => {
    const { W, G: Gr, D } = NU, g = {};
    g.chest = vmerge([
      [S(1, 14, 10), M(0, 0.1, 0, 0, 0, 0, 0.28, 0.27, 0.18), Gr],
      [S(1, 14, 8), M(0, 0.12, 0.045, 0, 0, 0, 0.25, 0.24, 0.15), W],
      [TR(0.075, 0.022, 6, 18), M(0, 0.14, 0.18), D],
      [B(0.22, 0.04, 0.12), M(0, -0.06, 0.1), W], [B(0.2, 0.04, 0.12), M(0, -0.12, 0.09), W],
      [C(0.16, 0.19, 0.24, 10), M(0, -0.1, 0), Gr],
      [B(0.3, 0.3, 0.12), M(0, 0.14, -0.15), W], [C(0.04, 0.04, 0.3, 8), M(0.1, 0.17, -0.22), D], [C(0.04, 0.04, 0.3, 8), M(-0.1, 0.17, -0.22), D],
      [C(0.085, 0.1, 0.17, 8), M(0, 0.33, 0), D],
      [TR(0.11, 0.025, 6, 18), M(0, 0.3, 0, Math.PI / 2, 0, 0, 1.1, 1, 1), W],
    ]);
    g.core = vmerge([[S(0.058, 10, 8), M(0, 0.14, 0.18, 0, 0, 0, 1, 1, 0.6), NU.Y], [B(0.02, 0.12, 0.015), M(0.13, 0.12, 0.172, 0, 0, 0.25), 0x8aff6a], [B(0.02, 0.12, 0.015), M(-0.13, 0.12, 0.172, 0, 0, -0.25), 0x8aff6a], [S(0.028, 8, 6), M(0.1, 0.24, -0.215), NU.Y], [S(0.028, 8, 6), M(-0.1, 0.24, -0.215), NU.Y]]);
    g.halo = keep(TR(0.42, 0.026, 6, 40));
    g.haloIn = keep(TR(0.36, 0.012, 4, 36));
    g.head = vmerge([
      [S(0.14, 14, 10), M(0, 0.12, 0, 0, 0, 0, 1, 1.06, 1.08), W],
      [S(0.12, 12, 8), M(0, 0.08, 0.05, 0, 0, 0, 0.85, 0.85, 0.75), D],
      [B(0.035, 0.07, 0.3), M(0, 0.255, -0.01), Gr],
      [K(0.035, 0.16, 5), M(0.11, 0.2, -0.02, 0, 0, -0.9), Gr], [K(0.035, 0.16, 5), M(-0.11, 0.2, -0.02, 0, 0, 0.9), Gr],
      [B(0.13, 0.05, 0.03), M(0, 0.035, 0.125, -0.2), W], [C(0.03, 0.03, 0.06, 8), M(0.135, 0.1, 0.0, 0, 0, Math.PI / 2), Gr], [C(0.03, 0.03, 0.06, 8), M(-0.135, 0.1, 0.0, 0, 0, Math.PI / 2), Gr],
    ]);
    g.visor = vmerge([[B(0.17, 0.028, 0.02), M(0, 0.135, 0.14), NU.Y], [B(0.028, 0.08, 0.02), M(0, 0.09, 0.142), NU.Y]]);
    g.hips = vmerge([[S(1, 12, 8), M(0, -0.02, 0, 0, 0, 0, 0.2, 0.15, 0.15), Gr], [TR(0.17, 0.035, 6, 18), M(0, 0.06, 0, Math.PI / 2, 0, 0, 1.12, 0.88, 1), D], [C(0.15, 0.17, 0.16, 10), M(0, 0.13, 0), Gr], [B(0.09, 0.06, 0.03), M(0, 0.06, 0.15), W]]);
    g.buckle = vmerge([[S(0.024, 8, 6), M(0, 0.06, 0.168, 0, 0, 0, 1, 1, 0.5), NU.Y]]);
    const arm = (s) => vmerge([[new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), M(0, 0.0, 0, 0, 0, 0, 0.15, 0.15, 0.15), W], [TR(0.12, 0.014, 4, 16, Math.PI), M(0.03 * s, 0.02, 0, 0, Math.PI / 2, 0, 1, 1, 1), Gr], [K(0.045, 0.16, 5), M(0.11 * s, 0.07, 0, 0, 0, -1.0 * s), Gr], [limb(0.3, 0.075, 0.066), null, Gr], [C(0.08, 0.08, 0.05, 10), M(0, -0.12, 0), W]]);
    g.armL = arm(1); g.armR = arm(-1);
    g.fore = vmerge([[limb(0.25, 0.078, 0.07), null, W], [C(0.092, 0.082, 0.09, 10), M(0, -0.2, 0), Gr], [TR(0.088, 0.012, 4, 14), M(0, -0.245, 0, Math.PI / 2), NU.Y]]);
    const gaunt = (s) => { const l = [[B(0.065, 0.085, 0.1), M(0, -0.05, 0.005), D]]; for (let i = 0; i < 4; i++) l.push([B(0.02, 0.06, 0.02), M(-0.006 * s, -0.115, -0.033 + i * 0.022, 0, 0, -0.25 * s), D]); l.push([B(0.02, 0.05, 0.02), M(-0.03 * s, -0.04, 0.05, -0.6, 0, -0.3 * s), D]); l.push([B(0.07, 0.025, 0.105), M(0.002 * s, -0.01, 0.005), W]); return l; };
    g.handL = vmerge(gaunt(1)); g.handR = vmerge(gaunt(-1));
    g.leg = vmerge([[limb(0.45, 0.1, 0.082), null, Gr], [new T.CylinderGeometry(0.11, 0.1, 0.24, 10, 1, true, -Math.PI * 0.45, Math.PI * 0.9), M(0, -0.14, 0.005), W], [S(0.08, 10, 8), M(0, -0.45, 0.05, 0, 0, 0, 1, 1, 0.7), W], [K(0.03, 0.06, 4), M(0, -0.45, 0.1, Math.PI / 2, 0, 0), Gr]]);
    g.shin = vmerge([[limb(0.4, 0.085, 0.075), null, W], [C(0.092, 0.088, 0.06, 10), M(0, -0.32, 0), Gr]]);
    g.foot = vmerge([[B(0.13, 0.08, 0.26), M(0, -0.035, 0.055), D], [B(0.13, 0.035, 0.1), M(0, 0.0, 0.13), W], [B(0.135, 0.02, 0.27), M(0, -0.07, 0.055), Gr]]);
    return g;
  });
  function buildNucleo(c) {
    const j = c.rig.j, g = gNuc(), m = MAT.nucBody, out = [];
    out.push(put(j.chest, g.chest, m), put(j.chest, g.core, MAT.nucGlow, 'core'), put(j.head, g.head, m), put(j.head, g.visor, MAT.nucGlow), put(j.hips, g.hips, m), put(j.hips, g.buckle, MAT.nucGlow));
    const hp = pivot(j.chest, 0, 0.26, -0.34, 'halo'); put(hp, g.halo, MAT.halo); put(hp, g.haloIn, MAT.haloIn); out.push(hp);
    out.push(put(j.armL, g.armL, m), put(j.armR, g.armR, m), put(j.foreL, g.fore, m), put(j.foreR, g.fore, m), put(j.handL, g.handL, m), put(j.handR, g.handR, m));
    out.push(put(j.legL, g.leg, m), put(j.legR, g.leg, m), put(j.shinL, g.shin, m), put(j.shinR, g.shin, m), put(j.footL, g.foot, m), put(j.footR, g.foot, m));
    return out;
  }

  // ---------- DÍNAMO: grafite com listras laranja, antenas e cauda com plugue, dedos de plugue ----------
  const DI = { Gp: 0x4c5366, O: 0xff7a1a, W: 0xc8ccd2, C: 0x46e8ff };
  const gDin = () => geoOf('din', () => {
    const { Gp, O: Or, W } = DI, g = {};
    g.chest = vmerge([
      [S(1, 14, 10), M(0, 0.1, 0, 0, 0, 0, 0.23, 0.25, 0.15), Gp],
      [S(1, 12, 8), M(0, 0.13, 0.05, 0, 0, 0, 0.17, 0.18, 0.11), W],
      [B(0.04, 0.24, 0.02), M(0.09, 0.08, 0.15, 0.1, 0, 0.5), Or], [B(0.04, 0.24, 0.02), M(-0.09, 0.08, 0.15, 0.1, 0, -0.5), Or],
      [C(0.14, 0.17, 0.24, 10), M(0, -0.1, 0), Gp], [TR(0.15, 0.015, 4, 18), M(0, -0.05, 0, Math.PI / 2), Or],
      [C(0.06, 0.075, 0.17, 8), M(0, 0.33, 0), Gp],
      [S(0.085, 10, 8), M(0.2, 0.25, 0), Gp], [S(0.085, 10, 8), M(-0.2, 0.25, 0), Gp],
      [B(0.1, 0.07, 0.03), M(0, 0.2, 0.15, -0.15), Gp],
      [K(0.03, 0.1, 4), M(0.07, 0.24, -0.13, -0.8, 0, -0.3), Or], [K(0.03, 0.1, 4), M(-0.07, 0.24, -0.13, -0.8, 0, 0.3), Or], [K(0.026, 0.09, 4), M(0, 0.12, -0.15, -1.0, 0, 0), Or],
    ]);
    // tomada no peito (duas fendas que brilham)
    g.sock = vmerge([[B(0.014, 0.04, 0.01), M(0.022, 0.2, 0.168, -0.15), DI.C], [B(0.014, 0.04, 0.01), M(-0.022, 0.2, 0.168, -0.15), DI.C]]);
    g.head = vmerge([[S(0.12, 14, 10), M(0, 0.12, 0, 0, 0, 0, 0.92, 1.15, 1.08), Gp], [S(0.1, 12, 8), M(0, 0.1, 0.045, 0, 0, 0, 0.85, 0.75, 0.75), W], [B(0.03, 0.12, 0.2), M(0, 0.23, -0.02), Or],
      [B(0.06, 0.008, 0.01), M(0, 0.05, 0.12), 0x15161c], [B(0.012, 0.05, 0.01), M(0.07, 0.09, 0.11, 0, 0, 0.4), Or], [B(0.012, 0.05, 0.01), M(-0.07, 0.09, 0.11, 0, 0, -0.4), Or]]);
    g.eyes = vmerge([[S(0.03, 8, 6), M(0.048, 0.13, 0.115, 0, 0, -0.45, 1.6, 0.55, 0.45), DI.C], [S(0.03, 8, 6), M(-0.048, 0.13, 0.115, 0, 0, 0.45, 1.6, 0.55, 0.45), DI.C]]);
    const ant = (s) => sweep([[0.05 * s, 0.0, 0], [0.09 * s, 0.15, -0.05], [0.16 * s, 0.32, -0.16], [0.22 * s, 0.45, -0.33], [0.26 * s, 0.5, -0.5]], (u) => 0.022 * (1 - u * 0.6), 12, 6);
    const plug = (s) => [[B(0.06, 0.05, 0.08), M(0.265 * s, 0.505, -0.53), W]];
    g.ant = vmerge([[ant(1), null, Gp], [ant(-1), null, Gp], ...plug(1), ...plug(-1), [TR(0.025, 0.008, 4, 10), M(0.16, 0.32, -0.16, 0.7, 0, 0), Or], [TR(0.025, 0.008, 4, 10), M(-0.16, 0.32, -0.16, 0.7, 0, 0), Or]]);
    const prong = (s) => [[C(0.009, 0.009, 0.06, 5), M(0.265 * s + 0.015, 0.51, -0.6, Math.PI / 2), DI.C], [C(0.009, 0.009, 0.06, 5), M(0.265 * s - 0.015, 0.51, -0.6, Math.PI / 2), DI.C]];
    g.antTip = vmerge([...prong(1), ...prong(-1)]);
    g.hips = vmerge([[S(1, 12, 8), M(0, -0.02, 0, 0, 0, 0, 0.17, 0.13, 0.13), Gp], [TR(0.15, 0.02, 4, 18), M(0, 0.05, 0, Math.PI / 2, 0, 0, 1.1, 0.88, 1), Or], [C(0.13, 0.15, 0.16, 10), M(0, 0.12, 0), Gp]]);
    // cauda: sai da lombar, desce e termina num plugue de três pinos (o pivô gira com o golpe)
    const tail = sweep([[0, 0, 0], [0, -0.12, -0.18], [0, -0.38, -0.36], [0, -0.62, -0.5], [0, -0.78, -0.74], [0, -0.82, -0.98]], (u) => 0.055 * (1 - u * 0.65), 18, 7);
    g.tail = vmerge([[tail, null, Gp], [TR(0.042, 0.01, 4, 10), M(0, -0.38, -0.36, 1.0, 0, 0), Or], [TR(0.033, 0.01, 4, 10), M(0, -0.7, -0.6, 1.3, 0, 0), Or], [B(0.09, 0.07, 0.1), M(0, -0.82, -1.02), W]]);
    g.tailTip = vmerge([[C(0.01, 0.01, 0.07, 5), M(0.025, -0.82, -1.1, Math.PI / 2), DI.C], [C(0.01, 0.01, 0.07, 5), M(-0.025, -0.82, -1.1, Math.PI / 2), DI.C], [C(0.012, 0.012, 0.05, 5), M(0, -0.85, -1.09, Math.PI / 2), DI.C]]);
    g.arm = vmerge([[S(0.08, 10, 8), null, Gp], [limb(0.3, 0.062, 0.052), null, Gp], [TR(0.058, 0.012, 4, 14), M(0, -0.22, 0, Math.PI / 2), Or], [S(1, 10, 6), M(0, 0.03, 0, 0, 0, 0, 0.095, 0.06, 0.09), Or]]);
    g.fore = vmerge([[limb(0.25, 0.052, 0.045), null, Gp], [C(0.058, 0.055, 0.04, 10), M(0, -0.2, 0), Or]]);
    // mão com três dedos de plugue (pinos metálicos nas pontas)
    g.handL = vmerge(handItems({ s: 1, k: 1.05, col: Gp, n: 3, fl: 0.06, pw: 0.03, curl: 0.25, tip: W, tipL: 0.035 }));
    g.handR = vmerge(handItems({ s: -1, k: 1.05, col: Gp, n: 3, fl: 0.06, pw: 0.03, curl: 0.25, tip: W, tipL: 0.035 }));
    g.leg = vmerge([[limb(0.45, 0.082, 0.062), null, Gp], [TR(0.065, 0.012, 4, 14), M(0, -0.4, 0, Math.PI / 2), Or]]);
    g.shin = vmerge([[limb(0.41, 0.062, 0.046), null, Gp]]);
    g.foot = vmerge(footItems({ k: 0.95, col: Gp, toes: 2, claw: W }));
    return g;
  });
  function buildDinamo(c) {
    const j = c.rig.j, g = gDin(), m = MAT.dinBody, out = [];
    out.push(put(j.chest, g.chest, m), put(j.chest, g.sock, MAT.dinGlow, 'tip'), put(j.head, g.head, m), put(j.head, g.eyes, MAT.dinGlow), put(j.hips, g.hips, m));
    const ap = pivot(j.head, 0, 0.2, -0.02, 'ant'); put(ap, g.ant, m); put(ap, g.antTip, MAT.dinGlow, 'tip'); out.push(ap);
    const tp = pivot(j.hips, 0, 0.02, -0.12, 'tail'); put(tp, g.tail, m); put(tp, g.tailTip, MAT.dinGlow, 'tip'); out.push(tp);
    out.push(put(j.armL, g.arm, m), put(j.armR, g.arm, m), put(j.foreL, g.fore, m), put(j.foreR, g.fore, m), put(j.handL, g.handL, m), put(j.handR, g.handR, m));
    out.push(put(j.legL, g.leg, m), put(j.legR, g.leg, m), put(j.shinL, g.shin, m), put(j.shinR, g.shin, m), put(j.footL, g.foot, m), put(j.footR, g.foot, m));
    return out;
  }

  // ---------- ASSOMBRO: fantasma translúcido, um olho enorme, correntes e cauda de névoa no lugar das pernas ----------
  const AS = { P: 0xd2d0ea, D: 0x2a2640, Cl: 0x3a3650 };
  const gAss = () => geoOf('ass', () => {
    const { P, D } = AS, g = {};
    g.chest = vmerge([
      [S(1, 14, 10), M(0, 0.1, 0, 0, 0, 0, 0.23, 0.26, 0.15), P],
      [TR(0.2, 0.018, 4, 20), M(0, 0.02, 0, Math.PI / 2 + 0.25, 0, 0, 1.05, 0.72, 1), D], [TR(0.2, 0.018, 4, 20), M(0, 0.17, 0, Math.PI / 2 - 0.2, 0, 0, 1.15, 0.78, 1), D],
      [C(0.13, 0.17, 0.26, 10), M(0, -0.11, 0), P],
      [TR(0.15, 0.016, 4, 20), M(0, -0.12, 0, Math.PI / 2 + 0.1, 0, 0, 1, 0.85, 1), D],
      [C(0.06, 0.075, 0.17, 8), M(0, 0.33, 0), P],
      [S(0.085, 10, 8), M(0.2, 0.25, 0), P], [S(0.085, 10, 8), M(-0.2, 0.25, 0), P],
      [K(0.03, 0.14, 4), M(0.06, 0.28, -0.12, -0.9, 0, -0.2), D], [K(0.03, 0.14, 4), M(-0.06, 0.28, -0.12, -0.9, 0, 0.2), D],
    ]);
    // crânio alongado para trás, órbita escura e pupila em fenda
    g.head = vmerge([
      [S(0.13, 14, 10), M(0, 0.13, -0.03, -0.35, 0, 0, 0.95, 1.2, 1.2), P],
      [S(0.075, 10, 8), M(0, 0.13, 0.07, 0, 0, 0, 1, 1, 0.7), D],
      [B(0.012, 0.075, 0.01), M(0, 0.13, 0.145), 0x101010],
      [TR(0.12, 0.012, 4, 18, Math.PI), M(0, 0.12, -0.02, 0, Math.PI / 2, -0.6, 1, 1.15, 1), D],
      [B(0.12, 0.012, 0.02), M(0, 0.04, 0.11, 0.2), D],
      [TR(0.128, 0.011, 4, 20, Math.PI * 1.1), M(0.0, 0.14, -0.04, 0, Math.PI / 2, 0.5, 1, 1.2, 1.2), D], [TR(0.128, 0.011, 4, 20, Math.PI * 1.1), M(0.0, 0.14, -0.04, 0, -Math.PI / 2, 0.5, 1, 1.2, 1.2), D],
      [K(0.022, 0.09, 4), M(0.03, 0.035, 0.105, Math.PI, 0, 0), 0xe8e8f0], [K(0.022, 0.09, 4), M(-0.03, 0.035, 0.105, Math.PI, 0, 0), 0xe8e8f0],
      [K(0.014, 0.05, 4), M(0.0, 0.035, 0.112, Math.PI, 0, 0), 0xe8e8f0],
    ]);
    g.eye = vmerge([[S(0.06, 12, 8), M(0, 0.13, 0.095, 0, 0, 0, 1, 1, 0.62), 0xe8ff4a]]);
    // correntes em diagonal no peito e na cintura (elos alternados)
    const links = [];
    const chainAlong = (a, b, n) => { for (let i = 0; i <= n; i++) { const u = i / n; const p = new T.Vector3().lerpVectors(a, b, u); const d = b.clone().sub(a).normalize(); const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(d.y); links.push([TR(0.019, 0.0065, 4, 8), M(p.x, p.y, p.z, pitch, yaw, i % 2 ? Math.PI / 2 : 0, 1, 1.5, 1), AS.Cl]); } };
    const around = (y, rx, rz, n, tilt) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; links.push([TR(0.018, 0.006, 4, 8), M(Math.sin(a) * rx, y + Math.sin(a) * tilt, Math.cos(a) * rz, 0, a + Math.PI / 2, i % 2 ? Math.PI / 2 : 0, 1, 1.5, 1), AS.Cl]); } };
    chainAlong(new T.Vector3(0.2, 0.3, 0.13), new T.Vector3(-0.17, -0.06, 0.15), 14);
    chainAlong(new T.Vector3(-0.17, -0.06, -0.14), new T.Vector3(0.2, 0.3, -0.11), 13);
    around(-0.17, 0.165, 0.14, 22, 0.04);
    g.chains = vmerge(links);
    g.hips = vmerge([[S(1, 12, 8), M(0, 0.02, 0, 0, 0, 0, 0.17, 0.15, 0.14), P], [C(0.13, 0.15, 0.16, 10), M(0, 0.13, 0), P]]);
    // cauda: corpo que afina até virar névoa encostando no chão, com listras escuras
    const tpts = [[0, 0.02, 0], [0, -0.25, -0.02], [0, -0.5, -0.1], [0.02, -0.72, -0.24], [-0.02, -0.86, -0.42]];
    g.tail = vmerge([[sweep(tpts, (u) => 0.16 * (1 - u * 0.85), 16, 9), null, P], [TR(0.145, 0.014, 4, 18), M(0, -0.2, -0.015, Math.PI / 2 + 0.1, 0, 0), D], [TR(0.11, 0.013, 4, 16), M(0.005, -0.48, -0.09, Math.PI / 2 + 0.3, 0, 0), D], [TR(0.07, 0.011, 4, 14), M(0.015, -0.68, -0.21, Math.PI / 2 + 0.6, 0, 0), D]]);
    g.mist = keep(sweep([[0, 0.0, 0], [0.03, -0.3, -0.04], [-0.04, -0.6, -0.16], [0.04, -0.86, -0.36], [0, -0.95, -0.6]], (u) => 0.22 * (1 - u * 0.75) + 0.02, 14, 8));
    g.mist2 = keep(sweep([[0, -0.2, 0.02], [-0.05, -0.5, 0], [0.05, -0.78, -0.18], [0, -0.92, -0.4]], (u) => 0.27 * (1 - u * 0.6), 12, 8));
    g.arm = vmerge([[S(0.075, 10, 8), null, P], [limb(0.3, 0.058, 0.048), null, P], [TR(0.055, 0.01, 4, 12), M(0, -0.18, 0, Math.PI / 2), D], [TR(0.052, 0.009, 4, 12), M(0, -0.24, 0, Math.PI / 2), D]]);
    g.fore = vmerge([[limb(0.25, 0.048, 0.04), null, P], [TR(0.052, 0.014, 4, 12), M(0, -0.2, 0, Math.PI / 2), AS.Cl], [TR(0.046, 0.009, 4, 12), M(0, -0.1, 0, Math.PI / 2), D]]);
    // mãos magras com garras longas escuras
    g.handL = vmerge(handItems({ s: 1, k: 1.0, col: P, n: 3, fl: 0.07, fr: 0.8, pw: 0.028, curl: 0.5, tip: 0x1a1826, tipL: 0.07 }));
    g.handR = vmerge(handItems({ s: -1, k: 1.0, col: P, n: 3, fl: 0.07, fr: 0.8, pw: 0.028, curl: 0.5, tip: 0x1a1826, tipL: 0.07 }));
    return g;
  });
  function buildAssombro(c) {
    const j = c.rig.j, g = gAss(), m = MAT.ghBody, out = [];
    const ghost = (o) => { o.userData.ghost = true; o.userData.mat0 = o.material; return o; };
    out.push(ghost(put(j.chest, g.chest, m)), put(j.chest, g.chains, MAT.ghChain), ghost(put(j.head, g.head, m)), put(j.head, g.eye, MAT.ghEye, 'eye'), ghost(put(j.hips, g.hips, m)));
    // a cauda fica presa ao quadril mas não acompanha as pernas (as pernas do boneco ficam escondidas)
    const tp = pivot(j.hips, 0, -0.02, 0, 'tail'); ghost(put(tp, g.tail, m)); put(tp, g.mist, MAT.ghMist, 'mist'); put(tp, g.mist2, MAT.ghMist2, 'mist2'); out.push(tp);
    out.push(ghost(put(j.armL, g.arm, m)), ghost(put(j.armR, g.arm, m)), ghost(put(j.foreL, g.fore, m)), ghost(put(j.foreR, g.fore, m)), ghost(put(j.handL, g.handL, m)), ghost(put(j.handR, g.handR, m)));
    c._xbGhost = out;
    return out;
  }
  // translúcido extra (Intangível/Atravessar): troca o material do corpo por um quase invisível
  function phaseVis(c, on) {
    for (const o of c._xbGhost || []) o.traverse((q) => { if (q.userData.ghost) q.material = on ? MAT.ghPhase : q.userData.mat0; });
  }

  // ======================================================================
  // ANIMAÇÃO VIVA (tick) E ESTADOS
  // ======================================================================
  const tagged = (parts, tag) => { for (const p of parts) if (p.userData.tag === tag) return p; return null; };
  function tickColosso(c, dt, parts) {
    const e = tagged(parts, 'emb'); if (e) { const k = 1 + Math.sin(G.W.time * 4) * 0.08; e.scale.set(k, k, 1); }
    // passos pesados: poeira quando o gigante anda
    // Mudar de Tamanho: enquanto encolhido, segura a escala perto do tamanho normal (o relógio volta a crescer sozinho depois)
    if (c.buffs.xbShrink && c._xbSc != null) { const want = (c._ox && c._ox.s0) || 1; c._xbSc = G.damp(c._xbSc, want, 14, dt); c.rig.root.scale.setScalar(c._xbSc); return; }
    if (c.grounded && Math.hypot(c.vel.x, c.vel.z) > 2 && (c._xbStep = (c._xbStep || 0) - dt) <= 0) { c._xbStep = 0.42; FX.dust(c.pos.clone().setY(0.05), low() ? 3 : 6, { spread: 1.2, size: 0.9 }); FX.shake(0.06); }
  }
  function tickInfinito(c, dt, parts) {
    // guarda vida e posição dos últimos 4s (para o Desfazer)
    const h = c._xbHist || (c._xbHist = []), now = G.W.time;
    if (!h.length || now - h[h.length - 1].t > 0.1 || now < h[h.length - 1].t) h.push({ t: now, hp: c.hp, x: c.pos.x, z: c.pos.z });
    while (h.length && (now - h[0].t > 4.2 || h[0].t > now)) h.shift();
    const e = tagged(parts, 'eyes'); if (e) e.scale.setScalar(0.9 + Math.sin(now * 2.3) * 0.12);
    if (Math.random() < (low() ? 0.05 : 0.14)) FX.glow(c.pos.clone().add(G.v3(G.rand(-0.4, 0.4), G.rand(0.4, 1.9), G.rand(-0.4, 0.4))), 1, { color: 0xffffff, speed: 0.4, size: 0.1 });
  }
  function tickNucleo(c, dt, parts) {
    const t = G.W.time, h = tagged(parts, 'halo');
    if (h) { h.rotation.z = t * 2.2; const s = 1 + Math.sin(t * 6) * 0.04; h.scale.set(s, s, s); }
    const k = tagged(parts, 'core'); if (k) { const s = 1 + Math.sin(t * 9) * 0.1; k.scale.set(s, s, 1); }
    if (Math.random() < (low() ? 0.05 : 0.14)) FX.glow(c.pos.clone().setY(c.pos.y + G.rand(0.4, 2)), 1, { color: 0xb8ff3a, speed: 1, size: 0.14 });
  }
  const chOf = (c) => c._xbCh || 0;
  function addCharge(c, v) {
    const before = chOf(c); c._xbCh = G.clamp(before + v, 0, 150);
    if (Math.floor(c._xbCh / 25) > Math.floor(before / 25)) FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'CARGA ' + Math.round(c._xbCh), 'omni');
  }
  function tickDinamo(c, dt, parts) {
    const t = G.W.time, ch = chOf(c), k = ch / 150;
    const ap = tagged(parts, 'ant'); if (ap) { ap.rotation.x = Math.sin(t * 2.6) * 0.08 + (moving(c, 'ox213') ? Math.sin(c.mt * 26) * 0.5 : 0); ap.rotation.z = Math.sin(t * 1.9) * 0.06; }
    const tp = tagged(parts, 'tail');
    if (tp) { // a cauda balança; no Toque de Plugue ela passa por cima do ombro e espeta à frente
      let rx = Math.sin(t * 2.1) * 0.12, ry = Math.sin(t * 1.4) * 0.35;
      let st = 1;
      if (moving(c, 'ox214')) { const u = G.clamp((c.mt - 0.2) / 0.22, 0, 1), back = G.clamp((c.mt - 0.62) / 0.3, 0, 1); rx = 3.3 * G.E.snap(u) * (1 - back); ry = 0; st = 1 + 0.5 * G.E.snap(u) * (1 - back); }
      else if (moving(c, 'ox216')) { const u = G.clamp((c.mt - 0.05) / 0.15, 0, 1), back = G.clamp((c.mt - 0.75) / 0.25, 0, 1); rx = 3.1 * G.E.snap(u) * (1 - back); ry = 0; st = 1 + 0.5 * u * (1 - back); }
      tp.rotation.x = G.damp(tp.rotation.x, rx, 14, dt); tp.rotation.y = G.damp(tp.rotation.y, ry, 8, dt);
      const sz = G.damp(tp.scale.y, st, 16, dt); tp.scale.set(1, sz, sz);
    }
    for (const p of parts) p.traverse((o) => { if (o.userData.tag === 'tip') { const s = 1 + k * 0.9 + Math.sin(t * (8 + k * 20)) * 0.12 * (0.3 + k); o.scale.setScalar(s); } });
    if (ch > 10 && Math.random() < (low() ? 0.04 : 0.1) * (0.4 + k)) { const a = c.rig.jointPos('head').add(G.v3(G.rand(-0.4, 0.4), G.rand(0.3, 0.8), G.rand(-0.4, 0.1)).multiplyScalar(scl(c))); bolt(a, a.clone().add(G.v3(G.rand(-0.3, 0.3), G.rand(-0.3, 0.3), G.rand(-0.3, 0.3))), { w: 0.02, life: 0.08 }); }
  }
  function tickAssombro(c, dt, parts) {
    const t = G.W.time;
    const tp = tagged(parts, 'tail');
    if (tp) {
      tp.rotation.y = Math.sin(t * 1.6) * 0.25; tp.rotation.x = Math.sin(t * 2.2) * 0.08 + Math.min(0.6, Math.hypot(c.vel.x, c.vel.z) * 0.06);
      // a cauda não segue as pernas: compensa a inclinação do quadril para ela pender ao chão
      const hips = c.rig.j.hips; tp.rotation.z = -hips.rotation.z;
      for (const m of tp.children) { if (m.userData.tag === 'mist') { m.rotation.y = t * 1.8; m.scale.set(1 + Math.sin(t * 5) * 0.08, 1, 1 + Math.cos(t * 4) * 0.08); } else if (m.userData.tag === 'mist2') { m.rotation.y = -t * 1.3; } }
    }
    const e = tagged(parts, 'eye'); if (e) { const bl = (t % 3.7) < 0.12 ? 0.15 : 1; e.scale.set(1, bl, 1); }
    if (Math.random() < (low() ? 0.1 : 0.3)) FX.glow(c.pos.clone().add(G.v3(G.rand(-0.3, 0.3), G.rand(0.1, 0.9), G.rand(-0.5, 0.1))), 1, { color: 0xcfd8ff, speed: 0.5, size: 0.22, alpha: 0.4 });
  }

  // ======================================================================
  // ARQUÉTIPOS NOVOS (xb*)
  // ======================================================================
  // ponto de saída por nome (escala junto com o gigante)
  function origin(c, from) {
    const sc = scl(c);
    if (from === 'chest') return c.rig.jointPos('chest').addScaledVector(c.fwdV, 0.45 * sc).add(tv.set(0, 0.15 * sc, 0));
    if (from === 'hands') return c.rig.jointPos('handL').add(c.rig.jointPos('handR', tv2)).multiplyScalar(0.5).addScaledVector(c.fwdV, 0.15 * sc);
    if (from === 'head') return c.rig.jointPos('head').addScaledVector(c.fwdV, 0.2 * sc).add(tv.set(0, 0.12 * sc, 0));
    if (from === 'eye') return c.rig.jointPos('head').addScaledVector(c.fwdV, 0.16 * sc).add(tv.set(0, 0.13 * sc, 0));
    if (from === 'R' || from === 'L') return c.handPos(from);
    return c.front(0.6 * sc, 1.25 * sc);
  }

  // raio contínuo: sai do peito/mãos/olho, segue o alvo devagar e acerta tudo na linha a cada tick
  class XBeam {
    constructor(o) {
      Object.assign(this, { dur: 1, tick: 0.12, len: 18, w: 0.8, dmg: 5, kb: 1, col: 0x7ae0ff, core: 0xffffff, from: 'chest', turn: 2.2 }, o);
      this.id = this.owner.move && this.owner.move.id; this.acc = 0; this.n = 0;
      this.mesh = new T.Group();
      // casca colorida (mistura normal, para não estourar em branco no cenário claro), halo aditivo e miolo claro
      this.mo = new T.Mesh(UNIT.beam, tmpM(this.col, 0.62, false)); this.mh = new T.Mesh(UNIT.beam, tmpM(this.col, 0.25)); this.mi = new T.Mesh(UNIT.beam, tmpM(this.core, 0.95));
      this.mesh.add(this.mh, this.mo, this.mi);
      G.SFX.play('zap', 0.8); G.SFX.play('super', 0.4);
    }
    update(dt) {
      const c = this.owner; this.t += dt;
      if (!alive(c) || !moving(c, this.id) || this.t > this.dur) return false;
      const f0 = target(c, this.len + 3);
      if (f0) c.yaw += G.angDiff(c.yaw, Math.atan2(f0.pos.x - c.pos.x, f0.pos.z - c.pos.z)) * Math.min(1, this.turn * dt);
      const a = origin(c, this.from), dir = c.fwdV;
      const b = a.clone().addScaledVector(dir, this.len);
      if (f0 && flatD(f0.pos, c.pos) < this.len) b.y = G.lerp(a.y, f0.pos.y + 1, this.len / Math.max(1, flatD(f0.pos, c.pos)));
      if (b.y < 0.2) b.y = 0.2;
      const L = a.distanceTo(b), grow = Math.min(1, this.t / 0.12), fade = this.t > this.dur - 0.12 ? (this.dur - this.t) / 0.12 : 1, wv = this.w * grow * Math.max(0.05, fade) * (1 + Math.sin(this.t * 50) * 0.08);
      for (const m of [this.mo, this.mi, this.mh]) { m.position.copy(a).lerp(b, 0.5); m.lookAt(b); }
      this.mh.scale.set(wv * 0.85, wv * 0.85, L); this.mo.scale.set(wv * 0.5, wv * 0.5, L); this.mi.scale.set(wv * 0.2, wv * 0.2, L);
      if (Math.random() < (low() ? 0.3 : 0.8)) { FX.glow(b, 2, { color: this.col, speed: 4 }); FX.glow(a, 1, { color: this.core, speed: 1.5, size: 0.25 }); }
      if ((this.acc -= dt) <= 0) {
        this.acc = this.tick; this.n++;
        const last = this.t + this.tick > this.dur;
        FX.flash(b, this.col, 1 + this.w, 0.1); FX.shake(this.shake || 0.12);
        for (const f of foes(c)) {
          tv.copy(f.pos).sub(c.pos).setY(0); const along = tv.dot(dir); if (along < -0.3 || along > this.len + 0.5) continue;
          if (Math.abs(tv.x * dir.z - tv.z * dir.x) > this.w * 0.5 + 0.5) continue;
          hitOne(c, f, last ? { dmg: this.lastDmg || this.dmg * 2, kb: this.lastKb || 12, up: this.lastUp || 4, ub: this.ub } : { dmg: this.dmg * this.mult, kb: this.kb, up: 0, stun: 0.35, minor: true, para: this.para, slow: this.slow, ub: this.ub }, dir.clone());
        }
      }
      return true;
    }
    cleanup() { for (const m of [this.mo, this.mi, this.mh]) m.material.dispose(); }
  }
  A.xbBeam = (c, p) => {
    let mult = 1;
    if (p.useCharge) { const ch = chOf(c); mult = 1 + ch / 120; c._xbCh = 0; FX.text(c.pos.clone().setY(c.pos.y + 2.8), 'DEVOLVENDO ' + Math.round(ch), 'omni'); }
    const e = new XBeam(Object.assign({ owner: c }, p, { mult })); if (p.useCharge) { e.lastDmg = (p.lastDmg || 20) * mult; e.w = (p.w || 1) * Math.min(1.8, Math.sqrt(mult)); }
    G.W.add(e);
  };

  // brilho rápido num osso (olho, mão, emblema)
  A.xbFlash = (c, p) => { const pos = origin(c, p.from || 'chest'); FX.flash(pos, p.col || 0xffffff, (p.size || 1.4) * 0.45 * scl(c), p.dur || 0.2); if (p.glow) FX.glow(pos, p.glow, { color: p.col || 0xffffff, speed: 3 }); if (p.text) FX.text(c.pos.clone().setY(c.pos.y + 2.4 * scl(c)), p.text, 'omni'); if (p.sfx) G.SFX.play(p.sfx, 0.6); };
  // energia sendo puxada para um ponto (carregar)
  A.xbGather = (c, p) => {
    const dur = p.dur || 0.6, col = p.col || 0xffffff, sc = scl(c), r = (p.r || 2) * sc;
    const n = Math.round(dur / 0.05);
    for (let i = 0; i < n; i++) G.W.later(i * 0.05, () => {
      if (!alive(c)) return; const o = origin(c, p.from || 'chest');
      for (let k = 0; k < (low() ? 1 : 3); k++) { const d = G.v3(G.rand(-1, 1), G.rand(-0.6, 1), G.rand(-1, 1)).normalize(); FX.glow(o.clone().addScaledVector(d, r), 1, { color: col, speed: 0.1, dir: d.multiplyScalar(-r * 2.2), dirAmt: 1, size: 0.2, drag: 0.5 }); }
      if (i % 4 === 0) FX.flash(o, col, 0.6 * sc, 0.1);
    }, c);
    const core = new T.Mesh(UNIT.sph, tmpM(p.core || col, 0.85));
    tempG(core, dur, (k) => { if (alive(c)) core.position.copy(origin(c, p.from || 'chest')); core.scale.setScalar((0.08 + k * (p.size || 0.35)) * sc * (1 + Math.sin(k * 60) * 0.1)); });
    G.SFX.play(p.sfx || 'chi', 0.6);
  };

  // bolha em volta do lutador (escudos, absorver)
  A.xbBubble = (c, p) => {
    const dur = p.dur || 2, m = new T.Mesh(UNIT.sph, tmpM(p.col || 0xffffff, p.alpha || 0.22)), rim = new T.Mesh(UNIT.ring, tmpM(p.col || 0xffffff, 0.5));
    const g = new T.Group(); g.add(m, rim);
    tempG(g, dur, (k) => { if (!alive(c)) return; const sc = scl(c), r = (p.r || 1.2) * sc; g.position.copy(c.pos).setY(c.pos.y + 1 * sc); const s = r * (k < 0.08 ? G.E.back(k / 0.08) : 1) * (1 + Math.sin(k * 50) * 0.02); m.scale.set(s, s * 1.15, s); rim.scale.setScalar(s); rim.rotation.set(Math.PI / 2, 0, k * 20); m.material.opacity = (p.alpha || 0.22) * (k > 0.85 ? (1 - k) / 0.15 : 1); });
  };
  // congelado: casca estrelada em cada inimigo parado
  A.xbFreezeFx = (c, p) => {
    for (const f of foes(c)) {
      const m = new T.Mesh(UNIT.sph, tmpM(0x9ab8ff, 0.25)); const g = new T.Group(); g.add(m);
      tempG(g, p.dur || 1.5, (k) => { g.position.copy(f.pos).setY(f.pos.y + 1); m.scale.set(0.9, 1.25, 0.9); m.material.opacity = 0.25 * (1 - k * k); if (Math.random() < 0.3) FX.glow(f.pos.clone().add(G.v3(G.rand(-0.6, 0.6), G.rand(0.2, 2), G.rand(-0.6, 0.6))), 1, { color: 0xffffff, speed: 0.1, size: 0.12 }); });
    }
  };

  // ---------- COLOSSO ----------
  // tapa / varrida enorme em cone, visual na altura do braço do gigante
  A.xbSwipe = (c, p) => rep(c, p, () => {
    const sc = scl(c), len = p.len || 6, ang = p.ang || 1, fw = c.fwdV;
    arcFx(c, len * 0.8, ang, (p.y || 1.1) * sc, { color: p.col || 0xffe8d0, th: 0.09 * sc, life: 0.28, spin: p.spinDir || -5, alpha: 0.75 });
    for (let i = 0; i < (low() ? 4 : 8); i++) FX.wind(c.front(G.rand(1, len), 0.6 * sc, G.rand(-len * 0.4, len * 0.4)), 2, { dir: fw.clone().multiplyScalar(8), size: 0.6 });
    FX.dust(c.front(len * 0.6, 0.05), low() ? 6 : 12, { spread: len * 0.5, size: 1 });
    G.SFX.play('whoosh', 0.9); G.SFX.play('heavy', 0.5);
    for (const f of foes(c)) {
      const d = flatD(f.pos, c.pos); if (d > len + 0.5) continue;
      const to = dirTo(c.pos, f.pos); if (d > 1 && to.dot(fw) < Math.cos(ang)) continue;
      hitOne(c, f, p, p.side ? c.rightV.multiplyScalar(-p.side).add(fw).normalize() : to);
    }
  });
  // giro com as barbatanas: 360° com rastro cobalto
  A.xbSpin = (c, p) => rep(c, p, (i) => {
    const sc = scl(c), r = p.r || 5;
    arcFx(c, r * 0.85, Math.PI * 0.7, 1.3 * sc, { color: 0x3a6aff, th: 0.035 * sc, life: 0.3, spin: 16, alpha: 0.7 });
    arcFx(c, r * 0.7, Math.PI * 0.5, 1.45 * sc, { color: 0xbfe0ff, th: 0.02 * sc, life: 0.25, spin: 20, alpha: 0.6 });
    FX.dust(c.pos.clone().setY(0.05), low() ? 5 : 10, { spread: r * 0.6, size: 0.9 });
    G.SFX.play('umslash', 0.7); G.SFX.play('whoosh', 0.6);
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < r + 0.4) hitOne(c, f, i === (p.n || 1) - 1 ? Object.assign({}, p, { dmg: p.lastDmg || p.dmg, kb: p.lastKb || p.kb, up: p.lastUp || p.up }) : p, dirTo(c.pos, f.pos));
  });
  // pedregulho preso na mão antes do arremesso
  A.xbHeld = (c, p) => {
    const sc = scl(c), rock = FX.mkRock((p.size || 1.2) * 1.8);
    tempG(rock, p.dur || 0.5, (k) => { if (!alive(c)) return; rock.position.copy(origin(c, 'hands')).add(tv.set(0, 0.25 * sc, 0)); rock.rotation.y += 0.05; });
    FX.debris(c.front(1.5 * sc, 0.1), low() ? 3 : 6, { speed: 6 }); FX.dust(c.front(1.5 * sc, 0.05), 10, { spread: 1.5 }); FX.crack(c.front(1.5 * sc, 0), 2.5, 3);
    G.SFX.play('rock', 0.8); G.SFX.play('rumble', 0.4);
  };
  // agarrão gigante: pega o alvo na mão, aperta e bate no chão
  A.xbGrab = (c, p) => {
    const sc = scl(c), range = (p.range || 2.6) * Math.max(1, sc * 0.8);
    const f = target(c, range + 1.5);
    if (!f || flatD(f.pos, c.pos) > range) { FX.dust(c.front(range * 0.7, 0.05), 12, { spread: 1.5 }); FX.text(c.pos.clone().setY(c.pos.y + 2.4 * sc), 'escapou', 'miss'); return; }
    faceTo(c, f.pos);
    if (f.boss) { hitOne(c, f, { dmg: (p.dmg || 8) + (p.slamDmg || 28), kb: 5, up: 2, stun: 0.6, heavy: true }); FX.debris(f.pos.clone().setY(1), 6, { speed: 6 }); return; }
    const res = hitOne(c, f, { dmg: p.dmg || 8, kb: 0, up: 0, stun: (p.hold || 0.9) + 0.6 });
    if (!ok(res)) return;
    FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'AGARRADO', 'omni'); G.SFX.play('heavy', 0.7);
    const id = c.move && c.move.id, hold = p.hold || 0.9;
    G.W.add({ owner: c, acc: 0.15, update(dt) {
      this.t += dt;
      if (!alive(f) || !alive(c) || !moving(c, id)) return false;
      const hp = c.rig.jointPos('handR'); f.pos.x = hp.x; f.pos.z = hp.z; f.pos.y = Math.max(0, hp.y - 1.0); f.vel.set(0, 0, 0); f.grounded = false;
      if (f.state === 'hit') f.stun = Math.max(f.stun, 0.3);
      if ((this.acc -= dt) <= 0 && this.t > 0.2) { this.acc = 0.22; hitOne(c, f, { dmg: p.tick || 4, kb: 0, up: 0, stun: 0.5, minor: true }); FX.glow(hp, 4, { color: 0xffd0a0, speed: 3 }); }
      if (this.t >= hold) {
        f.vel.set(c.fwdV.x * 3, -26, c.fwdV.z * 3);
        hitOne(c, f, { dmg: p.slamDmg || 28, kb: 6, up: 6, heavy: true, dir: c.fwdV });
        G.W.later(0.12, () => { const g = f.pos.clone().setY(0); FX.crack(g, 3.5, 3); FX.dust(g, low() ? 10 : 22, { spread: 2.5, size: 1 }); FX.debris(g.clone().setY(0.3), 6, { speed: 7 }); FX.shake(0.6); G.SFX.play('rumble', 0.9);
          for (const e of foes(c)) if (e !== f && flatD(e.pos, g) < 3) hitOne(c, e, { dmg: 12, kb: 7, up: 5 }); }, c);
        return false;
      }
      return true;
    } });
  };

  // ---------- INFINITO ----------
  // desfazer: volta a vida e a posição de 3s atrás (cura no máximo uma parte) e limpa os efeitos ruins
  A.xbRewind = (c, p) => {
    const h = c._xbHist || [], want = G.W.time - (p.back || 3);
    let s = null; for (const q of h) if (q.t <= want) s = q; if (!s) s = h[0];
    const hp0 = c.pos.clone().setY(c.pos.y + 1.1);
    if (s) {
      const gain = Math.min(Math.max(0, s.hp - c.hp), c.maxHp * (p.cap || 0.18)) + c.maxHp * (p.heal || 0.04);
      c.hp = Math.min(c.maxHp, c.hp + gain); FX.text(hp0.clone().setY(hp0.y + 1), '+' + Math.round(gain), 'heal');
      const to = inArena(new T.Vector3(s.x, 0, s.z));
      if (flatD(to, c.pos) > 0.5) { FX.streak(hp0, to.clone().sub(c.pos).setY(0), flatD(to, c.pos), { color: 0xe8f4ff, speed: 4, life: 0.4 }); c.pos.x = to.x; c.pos.z = to.z; }
    }
    c.slowT = 0; c.rootT = 0; c.blindT = 0; c.sblindT = 0;
    for (const k of ['burn', 'puppet', 'peace', 'bflame', 'vMark', 'vShock', 'omWeak']) if (c.buffs[k]) { const b = c.buffs[k]; if (b.end) try { b.end(c, b); } catch (e) {} delete c.buffs[k]; }
    for (let i = 0; i < 3; i++) ringFx(c.pos.clone().setY(1.1), 1.8 - i * 0.4, 0.2, 0.45 + i * 0.1, 0xe8f4ff, 0.6, G.v3(0, 1, 0));
    sphereFx(c.pos.clone().setY(1.1), 2.2, 0.3, 0.4, 0xbfd8ff, 0.4, 'in');
    FX.glow(c.pos.clone().setY(1), low() ? 8 : 18, { color: 0xffffff, speed: 3 });
    FX.text(hp0.clone().setY(hp0.y + 1.4), 'DESFEITO', 'omni'); G.SFX.play('chosen', 0.7);
  };
  // apagar: um vazio branco engole o pedaço do mundo onde o alvo está e implode
  const BLACK = keep(new T.MeshBasicMaterial({ color: 0x000000 }));
  A.xbErase = (c, p) => {
    const f = target(c, p.range || 18); const pt = (f ? f.pos.clone() : c.front(5, 0)).setY(1.1); const r = p.r || 1.8, dl = p.delay || 0.45;
    FX.marker(pt.clone().setY(0), r, dl, 0x1a1a40);
    const g = new T.Group(); const core = new T.Mesh(UNIT.sph, BLACK); const shm = tmpM(0xffffff, 0.55); shm.side = T.BackSide; const shell = new T.Mesh(UNIT.sph, shm); g.add(core, shell); g.position.copy(pt);
    tempG(g, dl + 0.25, (k) => {
      const u = k * (dl + 0.25); if (f && u < dl * 0.8) { g.position.x = G.lerp(g.position.x, f.pos.x, 0.15); g.position.z = G.lerp(g.position.z, f.pos.z, 0.15); }
      const s = u < dl ? r * G.E.out(u / dl) : r * (1 - (u - dl) / 0.25); core.scale.setScalar(Math.max(0.01, s * 0.8)); shell.scale.setScalar(Math.max(0.01, s * 1.05)); shell.material.opacity = 0.55 * (1 - k * 0.5);
    });
    G.SFX.play('umdark', 0.6);
    G.W.later(dl, () => {
      if (!alive(c)) return; const ctr = g.position.clone();
      FX.flash(ctr, 0xffffff, r * 2.2, 0.25); ringFx(ctr.clone().setY(0.08), r * 1.6, 0.2, 0.3, 0xffffff, 0.8); FX.glow(ctr, low() ? 10 : 22, { color: 0xffffff, speed: -5, size: 0.2 }); FX.shake(0.35); G.SFX.play('boom', 0.6);
      for (const e of foes(c)) if (flatD(e.pos, ctr) < r + 0.5) { hitOne(c, e, { dmg: p.dmg || 32, kb: 2, up: 2, stun: 0.7, ub: true, dir: dirTo(e.pos, ctr) }); e.blindT = Math.max(e.blindT || 0, 0.8); FX.text(e.pos.clone().setY(e.pos.y + 2.5), 'APAGADO', 'omni'); }
    }, c);
  };
  // gravidade invertida: ergue todos perto do alvo, segura no alto e derruba
  A.xbGravity = (c, p) => {
    const f0 = target(c, p.range || 18); if (!f0) return;
    const ctr = f0.pos.clone().setY(0), r = p.r || 4.5;
    ringFx(ctr.clone().setY(0.08), 0.4, r, 0.6, 0xbfa8ff, 0.7);
    for (let i = 0; i < (low() ? 6 : 14); i++) FX.streak(ctr.clone().add(G.v3(G.rand(-r, r), G.rand(0, 0.6), G.rand(-r, r))), UP, 2.5, { color: 0xe8f4ff, speed: 10, life: 0.5 });
    G.SFX.play('gust', 0.7); G.SFX.play('chosen', 0.5);
    for (const f of foes(c)) {
      if (flatD(f.pos, ctr) > r + 0.4) continue;
      if (f.boss) { hitOne(c, f, { dmg: (p.dmg || 22) * 0.7, kb: 0, slow: 2 }); continue; }
      const res = hitOne(c, f, { dmg: 4, kb: 0, up: 0, stun: (p.hold || 0.8) + 0.7, minor: true });
      if (!landed(res)) continue;
      f.vel.set(0, p.lift || 11, 0); f.grounded = false; FX.text(f.pos.clone().setY(f.pos.y + 2.5), 'SEM GRAVIDADE', 'omni');
      G.W.later(p.hold || 0.8, () => { if (!alive(f)) return; f.vel.y = -26; FX.streak(f.pos.clone().setY(f.pos.y + 1), G.v3(0, -1, 0), 3, { color: 0xbfa8ff, speed: 14 });
        G.W.later(0.16, () => { if (!alive(f)) return; const g = f.pos.clone().setY(0.05); FX.crack(g, 2, 3); FX.dust(g, 14, { spread: 1.5 }); ringFx(g, 0.3, 2, 0.3, 0xe8f4ff, 0.7); hitOne(c, f, { dmg: p.dmg || 22, kb: 3, up: 3, heavy: true }); G.SFX.play('rumble', 0.6); }, c); }, c);
    }
  };
  // portal estelar: abre um portal e sai atrás do alvo
  A.xbPortal = (c, p) => {
    const f = target(c, 30), a = c.pos.clone();
    const to = f ? inArena(f.pos.clone().addScaledVector(dirTo(c.pos, f.pos), p.behind || 1.8)) : inArena(c.front(p.dist || 7, 0));
    for (const q of [a, to]) {
      const m = new T.Mesh(UNIT.disc, tmpM(0x000010, 0.85, false)); const rim = new T.Mesh(UNIT.ring, tmpM(0xbfe0ff, 0.9));
      const g = new T.Group(); g.add(m, rim); g.position.copy(q).setY(1.1); g.rotation.y = c.yaw;
      tempG(g, 0.55, (k) => { const s = k < 0.3 ? G.E.back(k / 0.3) : 1 - (k - 0.3) / 0.7; g.scale.set(0.9 * s, 1.25 * s, 1); rim.rotation.z += 0.2; });
      FX.glow(q.clone().setY(1.1), low() ? 6 : 14, { color: 0xffffff, speed: 3, size: 0.14 });
    }
    c.pos.x = to.x; c.pos.z = to.z; c.inv = Math.max(c.inv, 0.45); if (f) faceTo(c, f.pos);
    G.SFX.play('chosen', 0.6); G.SFX.play('whoosh', 0.5);
  };
  // chuva de estrelas: cadentes caem em volta do alvo
  A.xbRain = (c, p) => {
    const Shot = G.OmniShot; if (!Shot) return;
    const f0 = target(c, 30), r = p.r || 2.6;
    for (let i = 0; i < (p.n || 8); i++) G.W.later(i * (p.gap || 0.09), () => {
      if (!alive(c)) return; const f = target(c, 30) || f0;
      const rr = i % 3 === 0 ? 0.3 : r; const pt = (f ? f.pos.clone().addScaledVector(f.vel, 0.25) : c.front(6, 0)).add(G.v3(G.rand(-rr, rr), 0, G.rand(-rr, rr))).setY(0);
      const from = pt.clone().add(G.v3(G.rand(-2.5, 2.5), 10, G.rand(-2.5, 2.5)));
      FX.marker(pt, 0.7, 0.3, 0x2a2a6a);
      const s = new Shot({ owner: c, pos: from, kind: 'star', r: 0.28, dmg: p.dmg || 8, kb: 3, up: 3, spd: 30, life: 1.2, boom: i % 2 ? 1.3 : 0, boomDmg: 5 });
      s.vel = pt.sub(from).normalize().multiplyScalar(30); G.W.add(s);
    }, c);
    G.SFX.play('chosen', 0.5);
  };
  // big bang: um universo novo explode em volta — acerta todos os inimigos onde estiverem
  A.xbBigBang = (c, p) => {
    const o = c.pos.clone().setY(c.pos.y + 1.2);
    FX.flash(o, 0xffffff, 9, 0.5); sphereFx(o, 0.3, p.vis || 12, 0.9, 0xe8f4ff, 0.7); sphereFx(o, 0.2, (p.vis || 12) * 0.6, 0.7, 0x8a6aff, 0.5);
    for (let i = 0; i < 3; i++) G.W.later(i * 0.1, () => ringFx(o.clone().setY(0.1), 0.5, 10 + i * 4, 0.8, [0xffffff, 0x7ae0ff, 0xbfa8ff][i], 0.6), c);
    FX.glow(o, low() ? 20 : 50, { color: 0xffffff, speed: 14, size: 0.24 }); FX.shake(1); G.SFX.play('boom', 1); G.SFX.play('chosen', 0.8);
    if (FX.screen) FX.screen('rgba(240,245,255,.85)', 0.5);
    for (const f of foes(c)) { FX.flash(f.pos.clone().setY(1.1), 0xffffff, 3, 0.3); FX.glow(f.pos.clone().setY(1), 14, { color: 0xbfe0ff, speed: 6 }); hitOne(c, f, { dmg: p.dmg || 72, kb: 14, up: 9, heavy: true, ub: true }); }
  };

  // ---------- NÚCLEO ----------
  // fissão: esfera nuclear que se parte em três ao bater
  A.xbFission = (c, p) => {
    const Shot = G.OmniShot; if (!Shot) return;
    const s = new Shot({ owner: c, pos: origin(c, 'hands'), kind: 'atom', r: p.size || 0.45, dmg: p.dmg || 18, kb: 7, up: 2, spd: p.spd || 19, life: 2.2, boom: p.boom || 2, boomDmg: p.boomDmg || 8 });
    s.aimNow();
    s.onDie = (q) => {
      const n = p.split || 3, base = Math.atan2(q.vel.x, q.vel.z);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.9; const m = new Shot({ owner: c, pos: q.pos.clone().setY(Math.max(0.8, q.pos.y)), kind: 'atom', r: 0.22, dmg: p.splitDmg || 8, kb: 5, up: 2, spd: 15, life: 0.6 });
        m.vel = new T.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(15); for (const h of q.hitSet) m.hitSet.add(h); G.W.add(m);
      }
      FX.text(q.pos.clone().setY(q.pos.y + 1.2), 'FISSÃO', 'omni');
    };
    G.W.add(s); FX.glow(s.pos, 8, { color: 0xb8ff3a, speed: 3 }); G.SFX.play('zap', 0.6);
  };
  // aura radioativa: queima e deixa lento quem fica perto, acompanhando o Núcleo
  A.xbAura = (c, p) => {
    const dur = p.dur || 4, r = p.r || 3.2;
    const g = new T.Group(); const d = new T.Mesh(UNIT.disc, tmpM(0x8aff3a, 0.16)); d.rotation.x = -Math.PI / 2; const rg = new T.Mesh(UNIT.ring, tmpM(0x9aff4a, 0.4)); rg.rotation.x = -Math.PI / 2; g.add(d, rg);
    tempG(g, dur, (k) => { g.position.copy(c.pos).setY(0.06); const s = r * (k < 0.08 ? k / 0.08 : 1) * (1 + Math.sin(k * 60) * 0.03); g.scale.set(s, 1, s); rg.rotation.z += 0.03; d.material.opacity = 0.16 * (1 - Math.max(0, k - 0.85) / 0.15); rg.scale.set(1, 1, 0.4); });
    c.addBuff('xbAura', dur, { acc: 0.1, tick: (q, dt, b) => {
      if (!alive(q)) { b.t = 0; return; }
      if (Math.random() < (low() ? 0.2 : 0.6)) FX.glow(q.pos.clone().add(G.v3(G.rand(-r, r), G.rand(0.1, 1.5), G.rand(-r, r))), 1, { color: 0xb8ff3a, speed: 1, size: 0.2 });
      if ((b.acc -= dt) > 0) return; b.acc = p.tick || 0.4;
      for (const e of foes(q)) if (flatD(e.pos, q.pos) < r + 0.3) { hitOne(q, e, { dmg: p.dmg || 4, kb: 0, up: 0, stun: 0.15, minor: true, slow: p.slow || 0.6 }); FX.glow(e.pos.clone().setY(1), 3, { color: 0xb8ff3a, speed: 2 }); }
    } });
    FX.text(c.pos.clone().setY(c.pos.y + 2.6), 'RADIAÇÃO', 'omni'); G.SFX.play('super', 0.5);
  };
  // bomba de nêutrons: lança em arco, pousa, pisca e explode atordoando
  A.xbNeutron = (c, p) => {
    const Shot = G.OmniShot; if (!Shot) return;
    const s = new Shot({ owner: c, pos: c.handPos('R'), kind: 'atom', r: 0.3, dmg: p.dmg0 || 6, kb: 1, up: 0, spd: 14, grav: 20, life: 3 });
    s.aimNow();
    s.onDie = (q) => {
      const pos = q.pos.clone().setY(0.35), r = p.r || 3.6;
      const g = new T.Group(); const b = new T.Mesh(UNIT.sph, tmpM(0xd8ff7a, 0.9)); const shell = new T.Mesh(UNIT.sph, tmpM(0x6aff3a, 0.35)); g.add(b, shell); g.position.copy(pos);
      const fuse = p.fuse || 0.8;
      FX.marker(pos.clone().setY(0), r, fuse, 0x2a5a10);
      tempG(g, fuse, (k) => { const bl = Math.sin(k * k * 60) > 0 ? 1 : 0.5; b.scale.setScalar(0.3 * bl); shell.scale.setScalar(0.4 + k * r * 0.35); });
      G.W.later(fuse, () => {
        if (!alive(c)) return;
        FX.flash(pos, 0xd8ff7a, r * 1.4, 0.3); sphereFx(pos, 0.3, r, 0.45, 0x8aff3a, 0.5); ringFx(pos.clone().setY(0.08), 0.3, r * 1.3, 0.5, 0xeaffd0, 0.6); FX.glow(pos, low() ? 12 : 26, { color: 0xb8ff3a, speed: 7 }); FX.shake(0.4); G.SFX.play('boom', 0.8);
        for (const e of foes(c)) if (flatD(e.pos, pos) < r + 0.4) hitOne(c, e, { dmg: p.dmg || 20, kb: 4, up: 3, stun: p.stun || 1.2, slow: 2.5 });
      }, c);
    };
    G.W.add(s); G.SFX.play('whoosh', 0.6);
  };

  // ---------- DÍNAMO (carga: c._xbCh, 0..150) ----------
  // Absorver: por um tempo, todo dano vira carga (recebe só 25%) e os projéteis por perto são sugados
  A.xbAbsorb = (c, p) => {
    const dur = p.dur || 1.8;
    c.addBuff('armor', dur, { val: 0.75 });
    c.addBuff('xbAbsorb', dur, { tick: (q, dt) => {
      const o = q.rig.jointPos('chest'); if (Math.random() < 0.5) FX.glow(o.clone().add(G.v3(G.rand(-1.5, 1.5), G.rand(-0.8, 1), G.rand(-1.5, 1.5))), 1, { color: DI.C, speed: 0.2, dir: G.v3(0, 0, 0), size: 0.18 });
      for (const e of G.W.ents) {
        if (e.dead || !e.vel || !e.pos || !e.owner || e.owner === q || typeof e.die !== 'function' || e.solid) continue;
        if (flatD(e.pos, q.pos) > (p.r || 2.8) || e.pos.y > 3.5) continue;
        const ep = e.pos.clone(); addCharge(q, (e.dmg || 10) * 1.1); e.dead = true; if (e.mesh) e.mesh.visible = false; e.pos.set(999, -50, 999); e.vel.set(0, 0, 0);
        bolt(ep, o, { life: 0.15 }); FX.glow(o, 6, { color: DI.C, speed: 2 }); FX.text(o.clone().setY(o.y + 1), 'ABSORVIDO', 'omni'); G.SFX.play('zap', 0.5);
      }
    } });
    ringFx(c.pos.clone().setY(1.1), 2.4, 0.4, 0.35, DI.C, 0.7, G.v3(0, 1, 0)); FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'ABSORVENDO', 'omni'); G.SFX.play('chi', 0.7);
  };
  // Descarga: solta toda a carga guardada em volta (quanto mais carga, maior e mais forte)
  A.xbDischarge = (c, p) => {
    const ch = chOf(c); c._xbCh = 0;
    const r = (p.r || 3) + ch / 50, dmg = (p.dmg || 14) + ch * (p.k || 0.75), o = c.pos.clone().setY(c.pos.y + 1.1);
    FX.flash(o, DI.C, 1.5 + r * 0.6, 0.25); ringFx(c.pos.clone().setY(0.1), 0.3, r * 1.15, 0.4, DI.C, 0.8); ringFx(o, 0.3, r, 0.35, 0xffffff, 0.6, G.v3(0, 1, 0));
    for (let i = 0; i < (low() ? 4 : 8) + Math.round(ch / 25); i++) { const a = Math.random() * 6.28; bolt(o, c.pos.clone().add(G.v3(Math.cos(a) * r, G.rand(0.1, 1.6), Math.sin(a) * r)), { w: 0.05 + ch / 2500, life: 0.25 }); }
    FX.shake(0.2 + ch / 300); G.SFX.play('thunder', 0.5 + ch / 300); G.SFX.play('zap', 0.8);
    if (ch > 0) FX.text(o.clone().setY(o.y + 1.5), 'DESCARGA ' + Math.round(ch), 'omni');
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < r + 0.4) hitOne(c, f, { dmg, kb: 7 + ch / 15, up: 3 + ch / 40, para: 0.25 + ch / 400, heavy: ch >= 90 });
  };
  // chicote das antenas: duas chicotadas elétricas à frente; cada acerto carrega
  A.xbWhip = (c, p) => rep(c, p, (i) => {
    const len = p.len || 4.8, ang = p.ang || 0.55, f0 = target(c, len + 2); if (f0) faceTo(c, f0.pos);
    const a = origin(c, 'head');
    arcFx(c, len * 0.85, ang, 1.5, { color: DI.C, th: 0.05, life: 0.22, spin: i % 2 ? 9 : -9, alpha: 0.9, tilt: i % 2 ? 0.35 : -0.35 });
    bolt(a, c.front(len, 1.2, i % 2 ? 0.8 : -0.8), { life: 0.15 });
    G.SFX.play('umslash', 0.5); G.SFX.play('zap', 0.4);
    for (const f of foes(c)) {
      const d = flatD(f.pos, c.pos); if (d > len + 0.4) continue;
      const to = dirTo(c.pos, f.pos); if (d > 0.8 && to.dot(c.fwdV) < Math.cos(ang)) continue;
      if (landed(hitOne(c, f, i === (p.n || 1) - 1 ? Object.assign({}, p, { kb: p.lastKb || p.kb }) : p, to))) addCharge(c, p.gain || 6);
    }
  });
  // toque de plugue: a cauda espeta o alvo, rouba chi e paralisa — tudo vira carga
  // ponta da cauda do Dínamo no mundo (para os raios saírem do plugue)
  function tailTip(c) { const P = c._oxP && c._oxP.dinamo, tp = P && tagged(P, 'tail'); if (!tp) return c.front(-0.4, 0.8); tp.updateWorldMatrix(true, false); return tp.localToWorld(new T.Vector3(0, -0.84, -1.1)); }
  A.xbPlug = (c, p) => {
    const reach = p.reach || 2.8, f = target(c, reach + 1.5);
    const tip = tailTip(c);
    if (!f || flatD(f.pos, c.pos) > reach) { bolt(tip, c.front(reach, 1.1), { life: 0.12 }); FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    faceTo(c, f.pos);
    const at = f.pos.clone().setY(f.pos.y + 1.2);
    bolt(tip, at, { w: 0.07, life: 0.3 }); bolt(tip, at, { w: 0.03, life: 0.25 }); FX.flash(at, DI.C, 1.4, 0.2);
    const res = hitOne(c, f, { dmg: p.dmg || 12, kb: 1, up: 0, stun: 0.6, para: p.para || 0.9 });
    if (landed(res)) {
      const dr = Math.min(f.chi, p.drain || 22); f.chi -= dr; addCharge(c, dr + (p.dmg || 12) + 8);
      FX.text(at.clone().setY(at.y + 1.2), 'DRENADO', 'omni');
      for (let i = 0; i < 6; i++) G.W.later(i * 0.06, () => { if (alive(f)) FX.glow(f.pos.clone().setY(f.pos.y + 1.1), 2, { color: DI.C, dir: dirTo(f.pos, c.pos).multiplyScalar(6), speed: 1 }); }, c);
    }
    G.SFX.play('zap', 0.9);
  };
  // sobrecarga: arcos elétricos saltam para todos por perto várias vezes (a carga deixa mais forte)
  A.xbOverload = (c, p) => rep(c, p, () => {
    const r = p.r || 6, o = c.pos.clone().setY(c.pos.y + 1.2), bonus = chOf(c) * 0.06;
    ringFx(c.pos.clone().setY(0.08), 0.3, r, 0.35, DI.C, 0.6);
    for (let i = 0; i < (low() ? 2 : 5); i++) { const a = Math.random() * 6.28; bolt(c.pos.clone().setY(0.1), c.pos.clone().add(G.v3(Math.cos(a) * r * 0.7, 0.1, Math.sin(a) * r * 0.7)), { w: 0.03, life: 0.15 }); }
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < r + 0.4) { bolt(o, f.pos.clone().setY(f.pos.y + 1.1), { w: 0.05, life: 0.2 }); hitOne(c, f, { dmg: (p.dmg || 6) + bonus, kb: 1, up: 0, stun: 0.45, para: p.para, minor: !p.para }); }
    G.SFX.play('zap', 0.7);
  });

  // ---------- ASSOMBRO ----------
  // intangível: atravessa tudo e quase some
  A.xbPhase = (c, p) => {
    const dur = p.dur || 1.4;
    c.inv = Math.max(c.inv, dur);
    phaseVis(c, true);
    c.addBuff('xbPhase', dur, { tick: (q) => { if (Math.random() < 0.4) FX.glow(q.pos.clone().setY(q.pos.y + G.rand(0.3, 1.8)), 1, { color: 0xcfd8ff, speed: 0.6, size: 0.24 }); }, end: (q) => phaseVis(q, false) });
    if (p.text !== false) FX.text(c.pos.clone().setY(c.pos.y + 2.4), p.text || 'INTANGÍVEL', 'omni');
    if (p.spd) c.addBuff('speed', dur, { mult: p.spd });
    FX.glow(c.pos.clone().setY(1), low() ? 6 : 14, { color: 0xcfd8ff, speed: 3 }); G.SFX.play('umhowl', 0.4);
  };
  // correntes fantasmas: laçam o alvo, puxam e dão um tranco
  // corrente: pedaços de 1 m (11 elos) repetidos ao longo da linha; o último encolhe
  const CHAING = (() => { const l = []; for (let i = 0; i < 11; i++) l.push([TR(0.032, 0.009, 4, 8), M(0, 0, (i + 0.5) / 11, i % 2 ? Math.PI / 2 : 0, i % 2 ? 0 : Math.PI / 2, 0, i % 2 ? 1 : 1.5, i % 2 ? 1.5 : 1, 1), AS.Cl]); return vmerge(l); })();
  function chainFx(c, getB, life) {
    const g = new T.Group(), segs = [];
    for (let i = 0; i < 16; i++) { const m = new T.Mesh(CHAING, MAT.ghChain); m.visible = false; g.add(m); segs.push(m); }
    const set = () => {
      const a = c.handPos('R'), b = getB(), L = a.distanceTo(b); g.position.copy(a); g.lookAt(b);
      segs.forEach((m, i) => { m.visible = i < L; m.position.set(0, 0, i); m.scale.set(1, 1, Math.max(0.05, Math.min(1, L - i))); });
    };
    set(); tempG(g, life, set);
  }
  A.xbChain = (c, p) => {
    const range = p.range || 12, f = target(c, range);
    if (!f || flatD(f.pos, c.pos) > range) { chainFx(c, () => c.front(range * 0.7, 1.1), 0.25); FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    faceTo(c, f.pos);
    chainFx(c, () => f.pos.clone().setY(f.pos.y + 1.1), 0.6);
    G.SFX.play('clank', 0.8); G.SFX.play('thwip', 0.5);
    const res = hitOne(c, f, { dmg: p.dmg || 12, kb: 0, up: 0, stun: 0.8, root: p.root || 0.8, slow: 1.5 });
    if (!landed(res)) return;
    if (!f.boss) pullTo(c, f, 1.5);
    G.W.later(0.35, () => { if (!alive(f) || !alive(c)) return; FX.glow(f.pos.clone().setY(1.1), 8, { color: 0xcfd8ff, speed: 3 }); hitOne(c, f, { dmg: p.dmg2 || 12, kb: 4, up: 5, dir: c.fwdV }); G.SFX.play('clank', 0.6); }, c);
  };
  // pesadelo: prende cada inimigo num pesadelo (esfera escura e espectros girando), dano contínuo e golpe final
  A.xbNightmare = (c, p) => {
    const dur = p.dur || 2.2, list = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 24));
    if (FX.screen) FX.screen('rgba(30,8,50,.75)', 0.9);
    FX.text(c.pos.clone().setY(c.pos.y + 2.6), 'PESADELO', 'omni'); G.SFX.play('umhowl', 0.9); G.SFX.play('umdark', 0.8);
    for (const f of list) {
      const res = hitOne(c, f, { dmg: 4, kb: 0, up: 0, stun: f.boss ? 0.3 : dur + 0.2, root: f.boss ? 0 : dur, minor: true, ub: true });
      if (!landed(res)) continue;
      const g = new T.Group(); const sh = new T.Mesh(UNIT.sph, tmpM(0x12061e, 0.55, false)); sh.scale.set(1.2, 1.4, 1.2); sh.position.y = 1; g.add(sh);
      const wisps = []; for (let i = 0; i < 4; i++) { const w = new T.Mesh(UNIT.sph, tmpM(0xcfd8ff, 0.7)); w.scale.set(0.16, 0.26, 0.16); g.add(w); wisps.push(w); }
      const eye = new T.Mesh(UNIT.sph, tmpM(0xe8ff4a, 0.9)); eye.scale.set(0.2, 0.2, 0.08); g.add(eye);
      g.position.copy(f.pos);
      G.W.add({ owner: c, mesh: g, acc: 0.2, update(dt) {
        this.t += dt;
        if (!alive(f) || !alive(c)) return false;
        g.position.copy(f.pos);
        const t = this.t; wisps.forEach((w, i) => { const a = t * 4 + i * 1.57; w.position.set(Math.sin(a) * 1.3, 0.6 + Math.sin(t * 3 + i) * 0.6, Math.cos(a) * 1.3); });
        eye.position.set(Math.sin(t * 1.3) * 0.9, 1.9 + Math.sin(t * 2) * 0.1, Math.cos(t * 1.3) * 0.9); eye.lookAt(f.pos.clone().setY(1.2));
        sh.material.opacity = 0.55 * Math.min(1, t * 4) * (t > dur - 0.2 ? (dur - t) / 0.2 : 1);
        if ((this.acc -= dt) <= 0 && t < dur) { this.acc = p.tick || 0.3; hitOne(c, f, { dmg: p.dmg || 5, kb: 0, up: 0, stun: f.boss ? 0.2 : 0.5, minor: true, ub: true }); }
        if (t >= dur) { FX.flash(f.pos.clone().setY(1.1), 0xcfd8ff, 2.5, 0.25); FX.glow(f.pos.clone().setY(1.1), low() ? 10 : 22, { color: 0xcfd8ff, speed: 6 }); hitOne(c, f, { dmg: p.endDmg || 30, kb: 10, up: 7, heavy: true, ub: true }); G.SFX.play('umhowl', 0.7); return false; }
        return true;
      }, cleanup() { g.traverse((o) => { if (o.material && o.material.userData.tmp) o.material.dispose(); }); } });
    }
  };

  // ======================================================================
  // ARQUÉTIPOS NOVOS DA RODADA 2
  // ======================================================================
  // ---------- COLOSSO ----------
  // Peteleco Cósmico: um peteleco com dois dedos que arremessa o alvo longe
  A.xbFlick = (c, p) => {
    const sc = scl(c), range = (p.range || 2.4) * sc * 0.75, f = target(c, range + 1.5), hp = c.handPos('R');
    FX.flash(hp, 0xffffff, 0.5 * sc, 0.12); FX.glow(hp, low() ? 4 : 10, { color: 0xffe8d0, speed: 4 }); G.SFX.play('whoosh', 0.7);
    if (!f || flatD(f.pos, c.pos) > range) { FX.wind(c.front(range, 0.6), 4, { dir: c.fwdV.multiplyScalar(10), size: 0.5 }); return; }
    faceTo(c, f.pos);
    const at = f.pos.clone().setY(f.pos.y + 1);
    const res = hitOne(c, f, { dmg: p.dmg || 24, kb: p.kb || 22, up: p.up || 8, stun: 0.6, heavy: true }, c.fwdV);
    if (landed(res)) { FX.text(at.clone().setY(at.y + 1.4), 'PETELECO!', 'omni'); FX.streak(at, c.fwdV.setY(0.35).normalize(), 4, { color: 0xffffff, speed: 14, life: 0.35 }); }
    ringFx(at, 0.2, 1.4, 0.25, 0xfff4e0, 0.8, c.fwdV); FX.shake(0.3); G.SFX.play('heavy', 0.8);
  };
  // Mudar de Tamanho: encolhe até o tamanho de uma pessoa, corre muito; ao crescer de volta empurra quem está perto
  A.xbShrink = (c, p) => {
    const dur = p.dur || 2.4;
    c._xbSc = scl(c);
    FX.flash(c.pos.clone().setY(c.pos.y + 1.4 * scl(c)), 0x7ae0ff, 1.2, 0.2); sphereFx(c.pos.clone().setY(c.pos.y + 1.6 * scl(c)), 2.4, 0.4, 0.3, 0xbfe8ff, 0.4, 'in');
    FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'ENCOLHEU', 'omni'); G.SFX.play('chosen', 0.6);
    c.addBuff('speed', dur, { mult: p.spd || 2.4 });
    c.addBuff('xbShrink', dur, {
      tick: (q) => { if (Math.random() < (low() ? 0.15 : 0.4)) FX.streak(q.pos.clone().setY(q.pos.y + G.rand(0.3, 1.5)), q.fwdV.multiplyScalar(-1), 1.2, { color: 0x7ae0ff, speed: 2 }); },
      end: (q) => {
        q._xbSc = null;
        if (!alive(q) || G.OmniReg.formOf(q) !== 'colosso') return;
        // cresce de repente: empurrão em volta (não é tremor de chão)
        const o = q.pos.clone().setY(1.2), r = p.r || 3.4;
        sphereFx(o, 0.4, r, 0.35, 0xbfe8ff, 0.45); ringFx(q.pos.clone().setY(0.1), 0.4, r * 1.2, 0.35, 0x7ae0ff, 0.7); FX.shake(0.4); G.SFX.play('heavy', 0.8);
        FX.text(o.clone().setY(o.y + 2.2), 'CRESCEU', 'omni');
        for (const f of foes(q)) if (flatD(f.pos, q.pos) < r + 0.4) hitOne(q, f, { dmg: p.dmg || 16, kb: 13, up: 6, dir: dirTo(q.pos, f.pos) });
      } });
  };

  // ---------- INFINITO ----------
  // Constelação: estrelas aparecem em volta do alvo, se ligam por linhas (prende) e se fecham nele
  A.xbConstellation = (c, p) => {
    const f = target(c, p.range || 20); if (!f) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    const n = p.n || 6, r = p.r || 2.3, ctr = f.pos.clone(), hold = p.hold || 0.75, close = 0.22, life = hold + close + 0.1;
    const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.3; pts.push(G.v3(Math.sin(a) * r, 0.5 + ((i * 7) % 5) * 0.32, Math.cos(a) * r)); }
    const g = new T.Group(); g.position.copy(ctr);
    const stars = pts.map((q) => { const m = new T.Mesh(UNIT.oct, tmpM(0xffffff, 0.95)); m.position.copy(q); g.add(m); return m; });
    const lg = new T.BufferGeometry(); const arr = new Float32Array(n * 2 * 3); lg.setAttribute('position', new T.BufferAttribute(arr, 3));
    const lm = new T.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }); lm.userData.tmp = true;
    const line = new T.LineSegments(lg, lm); g.add(line);
    FX.marker(ctr.clone().setY(0), r, hold, 0x1a1a50);
    tempG(g, life, (k) => {
      const u = k * life, sh = u < hold ? 1 : Math.max(0, 1 - (u - hold) / close);
      stars.forEach((m, i) => { m.position.copy(pts[i]).multiplyScalar(sh).setY(G.lerp(1.1, pts[i].y, sh)); m.rotation.y += 0.2; m.scale.setScalar(0.13 * (u < 0.1 ? u / 0.1 : 1) * (1 + Math.sin(u * 30 + i) * 0.2)); });
      const vis = Math.min(n, Math.floor(u / (hold * 0.6) * n));
      for (let i = 0; i < n; i++) { const a = stars[i].position, b = stars[(i + 1) % n].position, on = i < vis; arr.set([a.x, a.y, a.z, on ? b.x : a.x, on ? b.y : a.y, on ? b.z : a.z], i * 6); }
      lg.attributes.position.needsUpdate = true; lm.opacity = 0.9 * (k > 0.9 ? (1 - k) / 0.1 : 1);
    });
    G.SFX.play('chosen', 0.6);
    // prende quem estiver dentro
    for (const e of foes(c)) if (flatD(e.pos, ctr) < r) hitOne(c, e, { dmg: 4, kb: 0, up: 0, stun: hold + close + 0.15, root: hold + close + 0.15, minor: true });
    G.W.later(hold + close, () => {
      if (!alive(c)) return; const o = ctr.clone().setY(1.1);
      FX.flash(o, 0xffffff, 1.6, 0.2); FX.glow(o, low() ? 10 : 24, { color: 0xbfe0ff, speed: 6, size: 0.16 }); ringFx(o, 0.2, 2.2, 0.3, 0xffffff, 0.7, G.v3(0, 1, 0)); FX.shake(0.3); G.SFX.play('boom', 0.5);
      for (const e of foes(c)) if (flatD(e.pos, ctr) < r + 0.4) hitOne(c, e, { dmg: p.dmg || 26, kb: 5, up: 7, dir: UP.clone() });
    }, c);
  };

  // ---------- NÚCLEO ----------
  // Recuo Atômico: dispara uma rajada à frente e o coice o lança para trás em arco
  A.xbRecoil = (c, p) => {
    const f0 = target(c, 20); if (f0) faceTo(c, f0.pos);
    const fw = c.fwdV, o = origin(c, 'hands');
    A.oNova(c, { kind: 'atom', at: 'front', dist: 1.6, r: p.r || 2.4, dmg: p.dmg || 14, kb: 12, up: 4 });
    FX.flash(o, 0xd8ff7a, 1.2, 0.2); for (let i = 0; i < (low() ? 3 : 7); i++) FX.streak(o.clone().add(G.v3(G.rand(-0.3, 0.3), G.rand(-0.3, 0.3), G.rand(-0.3, 0.3))), fw, 2.5, { color: 0xb8ff3a, speed: 12, life: 0.3 });
    const dist = p.dist || 9, spd = p.spd || 17, T0 = dist / spd, y0 = c.pos.y, back = fw.clone().multiplyScalar(-1);
    c.dash = { vel: back.multiplyScalar(spd), t: T0, noGrav: true, hit: null,
      trail: (q) => { const k = 1 - Math.max(0, q.dash ? q.dash.t : 0) / T0; q.pos.y = y0 + Math.sin(Math.min(1, k) * Math.PI) * (p.lift || 1.8); if (Math.random() < 0.7) FX.glow(origin(q, 'chest'), 2, { color: 0xb8ff3a, speed: 1, dir: fw.clone().multiplyScalar(4) }); },
      end: (q) => { q.pos.y = Math.max(0, y0); FX.dust(q.pos.clone().setY(0.05), 8, { spread: 1 }); ringFx(q.pos.clone().setY(0.08), 0.3, 1.6, 0.3, 0xb8ff3a, 0.6); } };
    FX.shake(0.25); G.SFX.play('boom', 0.5); G.SFX.play('whoosh', 0.6);
  };

  // ---------- DÍNAMO ----------
  // Cabo Magnético: o plugue da cauda voa até um ponto, prende e o Dínamo se puxa pelo cabo elétrico
  A.xbGrapple = (c, p) => {
    const f0 = target(c, (p.range || 13) + 2), fw = c.fwdV;
    let to;
    if (f0 && flatD(f0.pos, c.pos) < (p.range || 13) + 1) { faceTo(c, f0.pos); to = f0.pos.clone().addScaledVector(dirTo(f0.pos, c.pos), 1.6).setY(0); }
    else to = c.pos.clone().addScaledVector(fw, p.range || 13).setY(0);
    to = inArena(to);
    const id = c.move && c.move.id, anchor = to.clone().setY(1.0), from = () => tailTip(c);
    // o plugue voa e prende
    bolt(from(), anchor, { w: 0.06, life: 0.2 }); FX.flash(anchor, DI.C, 0.9, 0.2); FX.glow(anchor, 8, { color: DI.C, speed: 3 });
    const pl = new T.Mesh(UNIT.oct, tmpM(0xffffff, 0.95)); pl.position.copy(anchor); pl.scale.setScalar(0.12);
    const dist = flatD(to, c.pos), spd = p.spd || 22, T0 = Math.max(0.12, dist / spd), y0 = c.pos.y, dir = dirTo(c.pos, to);
    tempG(pl, T0 + 0.2, () => { pl.rotation.y += 0.3; });
    G.SFX.play('zap', 0.8); G.SFX.play('thwip', 0.6);
    G.W.later(0.08, () => {
      if (!alive(c) || !moving(c, id)) return;
      c.dash = { vel: dir.clone().multiplyScalar(spd), t: T0, noGrav: true, hit: null,
        trail: (q) => { const k = 1 - Math.max(0, q.dash ? q.dash.t : 0) / T0; q.pos.y = y0 + Math.sin(Math.min(1, k) * Math.PI) * 0.7; if (Math.random() < 0.8) bolt(from(), anchor, { w: 0.035, life: 0.06 }); },
        end: (q) => { q.pos.y = Math.max(0, y0); FX.flash(q.pos.clone().setY(1), DI.C, 1.2, 0.15); ringFx(q.pos.clone().setY(0.08), 0.3, p.r || 2.2, 0.3, DI.C, 0.8);
          for (const e of foes(q)) if (flatD(e.pos, q.pos) < (p.r || 2.2) + 0.4) { bolt(q.pos.clone().setY(1), e.pos.clone().setY(e.pos.y + 1), { w: 0.05 }); hitOne(q, e, { dmg: p.dmg || 9, kb: 5, up: 2, para: p.para || 0.35 }); }
          G.SFX.play('zap', 0.6); } };
    }, c);
  };

  // ---------- ASSOMBRO ----------
  // Susto: a cara fantasma cresce para fora do corpo e avança — quem estiver à frente congela de medo
  A.xbScare = (c, p) => {
    const fw = c.fwdV, o = origin(c, 'eye');
    const g = new T.Group(); const face = new T.Mesh(UNIT.sph, tmpM(0xb8b4e0, 0.38, false)); face.scale.set(0.8, 1, 0.55); const eye = new T.Mesh(UNIT.sph, tmpM(0xe8ff4a, 0.95)); eye.scale.set(0.34, 0.34, 0.12); eye.position.z = 0.5;
    const pup = new T.Mesh(UNIT.sph, tmpM(0x101010, 0.9, false)); pup.scale.set(0.05, 0.25, 0.04); pup.position.z = 0.58;
    const jaw = new T.Mesh(UNIT.ring, tmpM(0x2a2640, 0.8, false)); jaw.scale.set(0.5, 0.22, 0.5); jaw.position.set(0, -0.55, 0.42);
    g.add(face, eye, pup, jaw); g.position.copy(o); g.lookAt(o.clone().add(fw));
    const len = p.len || 6.5;
    tempG(g, 0.5, (k) => { const s = 0.3 + G.E.out(k) * 0.9; g.scale.setScalar(s); g.position.copy(o).addScaledVector(fw, 0.4 + k * len * 0.5); face.material.opacity = 0.38 * (1 - k); eye.material.opacity = 0.95 * (1 - k * k); pup.material.opacity = 0.9 * (1 - k); jaw.material.opacity = 0.8 * (1 - k); });
    for (let i = 0; i < 2; i++) G.W.later(i * 0.08, () => ringFx(c.front(1.5 + i * 1.8, 1.3), 0.4 + i * 0.4, 1.6 + i * 0.8, 0.3, 0xcfd8ff, 0.5, fw), c);
    FX.flash(o, 0xe8ff4a, 0.5, 0.15);
  };
  // Mergulho Sombrio: afunda no chão, desliza por baixo como uma sombra e sai debaixo do alvo
  A.xbSink = (c, p) => {
    const f0 = target(c, (p.range || 12) + 2);
    let to = f0 && flatD(f0.pos, c.pos) < (p.range || 12) + 1 ? f0.pos.clone() : c.pos.clone().addScaledVector(c.fwdV, p.range || 12);
    to = inArena(to.setY(0));
    const dist = flatD(to, c.pos), dir = dist > 0.1 ? dirTo(c.pos, to) : c.fwdV, T0 = p.travel || 0.45, spd = dist / T0;
    c.inv = Math.max(c.inv, T0 + 0.5);
    const disc = new T.Mesh(UNIT.disc, tmpM(0x120a22, 0.7, false)); disc.rotation.x = -Math.PI / 2;
    tempG(disc, T0 + 0.35, (k) => { disc.position.copy(c.pos).setY(0.03); const s = 0.9 * Math.min(1, k * 5) * (k > 0.8 ? (1 - k) / 0.2 : 1); disc.scale.setScalar(Math.max(0.01, s)); });
    c.dash = { vel: dir.clone().multiplyScalar(spd), t: T0, hit: null,
      trail: (q) => { if (Math.random() < 0.6) FX.glow(q.pos.clone().setY(0.15), 1, { color: 0x6a5ab8, speed: 0.6, size: 0.3 }); },
      end: (q) => { if (f0) faceTo(q, f0.pos); } };
    FX.glow(c.pos.clone().setY(0.2), 10, { color: 0xcfd8ff, speed: 2 }); G.SFX.play('umhowl', 0.4);
  };
  A.xbEmerge = (c, p) => {
    const o = c.pos.clone().setY(0.1);
    FX.glow(o.clone().setY(1), low() ? 8 : 18, { color: 0xcfd8ff, speed: 5, dir: UP.clone().multiplyScalar(4) }); ringFx(o, 0.2, 2, 0.3, 0x6a5ab8, 0.7); FX.dust(o, 6, { spread: 1 });
    G.SFX.play('umhowl', 0.6);
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < (p.r || 1.9)) hitOne(c, f, { dmg: p.dmg || 16, kb: 3, up: p.up || 9, stun: 0.5, slow: 1.5, dir: UP.clone() });
  };
  // Tentáculos do Peito: tentáculos fantasmas saem do peito e chicoteiam em leque à frente
  const TENTG = keep(sweep([[0, 0, 0], [0.04, 0.03, 0.25], [-0.05, 0.05, 0.5], [0.04, 0.02, 0.75], [0, 0, 1]], (u) => 0.07 * (1 - u * 0.85), 18, 6));
  A.xbTentacles = (c, p) => rep(c, p, (i) => {
    const len = p.len || 5.5, ang = p.ang || 0.55, f0 = target(c, len + 2); if (f0) faceTo(c, f0.pos);
    const o = origin(c, 'chest'), fw = c.fwdV, n = low() ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const a = c.yaw + (k - (n - 1) / 2) * (ang * 2 / (n - 1)) * (i % 2 ? -1 : 1), dy = G.rand(-0.35, 0.15);
      const m = new T.Mesh(TENTG, tmpM(k % 2 ? 0xbab4e8 : 0x7a70c0, 0.8, false)); m.position.copy(o);
      m.lookAt(o.clone().add(G.v3(Math.sin(a), dy, Math.cos(a))));
      const L = len * G.rand(0.8, 1), sw = G.rand(-0.6, 0.6);
      tempG(m, 0.42, (u) => { const s = u < 0.35 ? G.E.out(u / 0.35) : 1 - (u - 0.35) / 0.65; m.scale.set(1 + s * 0.5, 1 + s * 0.5, Math.max(0.02, s * L)); m.rotateOnAxis(UP, sw * 0.05); m.material.opacity = 0.8 * (u > 0.7 ? (1 - u) / 0.3 : 1); });
    }
    G.SFX.play('umslash', 0.6); G.SFX.play('umhowl', 0.3);
    for (const f of foes(c)) {
      const d = flatD(f.pos, c.pos); if (d > len + 0.4) continue;
      const to = dirTo(c.pos, f.pos); if (d > 0.8 && to.dot(fw) < Math.cos(ang)) continue;
      const last = i === (p.n || 1) - 1;
      if (landed(hitOne(c, f, last ? { dmg: p.lastDmg || p.dmg, kb: 0, up: 3, stun: 0.6, slow: 1.5 } : { dmg: p.dmg || 10, kb: 1, up: 0, stun: 0.4 }, to)) && last && !f.boss) pullTo(c, f, 1.6);
    }
  });

  // ---------- Dínamo: o dano recebido durante o Absorver vira carga (antes do corte de 75%) ----------
  const prevHit = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && o && tgt.buffs && tgt.buffs.xbAbsorb && o.src && o.src !== tgt && !(tgt.inv > 0) && tgt.state !== 'dead') {
      addCharge(tgt, (o.dmg || 0) * 0.9);
      const hp = tgt.pos.clone().setY(tgt.pos.y + 1.2); FX.glow(hp, 5, { color: DI.C, speed: 2 }); if (o.src.pos) bolt(o.src.pos.clone().setY(o.src.pos.y + 1.1), hp, { w: 0.03, life: 0.12 });
    }
    return prevHit(tgt, o);
  };

  // ======================================================================
  // POSES (prefixo xb)
  // ======================================================================
  // ---------- Colosso: pesadas, base larga ----------
  PO.xbCoStance = { spine: [0.12], chest: [0.08, 0, 0], head: [-0.1], armL: [-0.25, 0, 0.42], foreL: [-0.55], handL: [0.2], armR: [-0.25, 0, -0.42], foreR: [-0.55], handR: [0.2], legL: [-0.18, 0, 0.22], shinL: [0.32], footL: [-0.12], legR: [0.12, 0, -0.22], shinR: [0.3], footR: [-0.1] };
  PO.xbCoStompUp = { spine: [-0.1], chest: [-0.18, 0, 0], head: [-0.05], armL: [-0.5, 0, 1.0], foreL: [-0.5], armR: [-0.5, 0, -1.0], foreR: [-0.5], legL: [0.05, 0, 0.1], shinL: [0.15], legR: [-1.45, 0, -0.18], shinR: [1.3], footR: [0.3] };
  PO.xbCoStompDown = { root: [0, -0.12, 0], spine: [0.38], chest: [0.25, 0, 0], head: [0.1], armL: [-0.3, 0, 0.75], foreL: [-0.4], armR: [-0.3, 0, -0.75], foreR: [-0.4], legL: [0.2, 0, 0.28], shinL: [0.6], footL: [-0.3], legR: [-0.55, 0, -0.28], shinR: [0.6], footR: [0] };
  PO.xbCoSlapBack = { spine: [0.05, 0.35, 0], chest: [0, 0.65, 0], head: [0, -0.4, 0], armR: [-0.35, 0.3, -1.45], foreR: [-0.35], handR: [0], armL: [-0.8, 0, 0.35], foreL: [-1.2], legL: [-0.35, 0, 0.25], shinL: [0.4], legR: [0.25, 0, -0.25], shinR: [0.35] };
  PO.xbCoSlapFwd = { spine: [0.15, -0.4, 0], chest: [0.15, -0.75, 0], head: [0, 0.5, 0], armR: [-1.45, 0, 0.35], foreR: [-0.15], handR: [-0.2], armL: [-0.3, 0, 0.7], foreL: [-0.5], legL: [-0.6, 0, 0.2], shinL: [0.65], legR: [0.4, 0, -0.25], shinR: [0.2] };
  PO.xbCoLift = { root: [0, -0.05, 0], spine: [-0.2], chest: [-0.2, 0, 0], head: [-0.35], armL: [-2.9, 0, 0.3], foreL: [-0.55], armR: [-2.9, 0, -0.3], foreR: [-0.55], legL: [-0.25, 0, 0.25], shinL: [0.45], legR: [0.15, 0, -0.25], shinR: [0.4] };
  PO.xbCoThrow = { spine: [0.3, -0.25, 0], chest: [0.35, -0.3, 0], head: [-0.1], armR: [-1.3, 0, -0.1], foreR: [-0.1], armL: [-0.9, 0, 0.3], foreL: [-0.2], legL: [-0.7, 0, 0.15], shinL: [0.75], footL: [-0.2], legR: [0.45, 0, -0.15], shinR: [0.25] };
  PO.xbCoReach = { spine: [0.25, -0.15, 0], chest: [0.25, -0.3, 0], head: [0.05, 0.2, 0], armR: [-1.45, 0, 0.1], foreR: [-0.1], handR: [0.4], armL: [-0.4, 0, 0.6], foreL: [-0.7], legL: [-0.6, 0, 0.2], shinL: [0.7], legR: [0.35, 0, -0.2], shinR: [0.3] };
  PO.xbCoSqueeze = { spine: [0.05], chest: [-0.05, 0.15, 0], head: [-0.15], armR: [-1.75, 0, -0.35], foreR: [-1.1], handR: [0.5], armL: [-0.6, 0, 0.9], foreL: [-1.6], handL: [0.3], legL: [-0.25, 0, 0.22], shinL: [0.35], legR: [0.15, 0, -0.22], shinR: [0.3] };
  PO.xbCoSlam = { root: [0, -0.2, 0], spine: [0.6], chest: [0.4, -0.2, 0], head: [0.15], armR: [-0.7, 0, -0.1], foreR: [-0.1], handR: [0.4], armL: [-0.5, 0, 0.7], foreL: [-0.4], legL: [-0.9, 0, 0.25], shinL: [1.1], footL: [-0.2], legR: [0.3, 0, -0.25], shinR: [0.6] };
  PO.xbCoSpin = { spine: [0.05], chest: [0.05, 0, 0], head: [0], armL: [-0.15, 0, 1.45], foreL: [-0.15], handL: [0], armR: [-0.15, 0, -1.45], foreR: [-0.15], legL: [-0.2, 0, 0.3], shinL: [0.35], legR: [0.15, 0, -0.3], shinR: [0.35] };
  PO.xbCoRoar = { spine: [-0.2], chest: [-0.35, 0, 0], head: [-0.65], armL: [-0.45, 0, 1.15], foreL: [-1.35], handL: [0.3], armR: [-0.45, 0, -1.15], foreR: [-1.35], handR: [0.3], legL: [-0.2, 0, 0.35], shinL: [0.45], legR: [0.15, 0, -0.35], shinR: [0.45] };
  PO.xbCoCrouch = { root: [0, -0.3, 0], spine: [0.5], chest: [0.3], head: [-0.3], armL: [0.5, 0, 0.4], foreL: [-0.3], armR: [0.5, 0, -0.4], foreR: [-0.3], legL: [-1.0, 0, 0.22], shinL: [1.5], footL: [-0.4], legR: [-1.0, 0, -0.22], shinR: [1.5], footR: [-0.4] };
  PO.xbCoDive = { spine: [0.55], chest: [0.35], head: [-0.5], armL: [-2.6, 0, 0.75], foreL: [-0.25], armR: [-2.6, 0, -0.75], foreR: [-0.25], legL: [0.35, 0, 0.15], shinL: [0.6], legR: [0.25, 0, -0.15], shinR: [0.5] };
  PO.xbCoCharge = { spine: [-0.15], chest: [-0.25, 0, 0], head: [-0.3], armL: [0.55, 0, 0.6], foreL: [-1.0], armR: [0.55, 0, -0.6], foreR: [-1.0], legL: [-0.35, 0, 0.3], shinL: [0.5], legR: [0.25, 0, -0.3], shinR: [0.45] };
  PO.xbCoCross = { spine: [0.05], chest: [0.08, 0, 0], head: [0.05], armL: [-1.45, 0, -0.55], foreL: [-1.05], handL: [0], armR: [-1.45, 0, 0.5], foreR: [-0.95], handR: [0], legL: [-0.45, 0, 0.28], shinL: [0.55], footL: [-0.1], legR: [0.35, 0, -0.28], shinR: [0.45] };

  PO.xbCoFlickPrep = { root: [0, -0.08, 0], spine: [0.4, -0.15, 0], chest: [0.25, -0.2, 0], head: [-0.2, 0.15, 0], armR: [-1.0, 0, 0.2], foreR: [-0.9], handR: [0.9], armL: [-0.4, 0, 0.6], foreL: [-0.9], legL: [-0.6, 0, 0.22], shinL: [0.8], footL: [-0.2], legR: [0.2, 0, -0.22], shinR: [0.5] };
  PO.xbCoFlick = { root: [0, -0.04, 0], spine: [0.3, -0.3, 0], chest: [0.2, -0.45, 0], head: [-0.1, 0.3, 0], armR: [-1.5, 0, 0.15], foreR: [-0.1], handR: [-0.9], armL: [-0.4, 0, 0.7], foreL: [-1.0], legL: [-0.6, 0, 0.22], shinL: [0.75], legR: [0.3, 0, -0.22], shinR: [0.4] };

  // ---------- Infinito: quase imóvel, gestos lentos e amplos ----------
  PO.xbInStance = { spine: [-0.05], chest: [-0.06, 0, 0], head: [0.02], armL: [-0.12, 0, 0.28], foreL: [-0.35], handL: [0.1], armR: [-0.12, 0, -0.28], foreR: [-0.35], handR: [0.1], legL: [-0.04, 0, 0.07], shinL: [0.06], legR: [0.04, 0, -0.07], shinR: [0.06] };
  PO.xbInPoint = { spine: [-0.05], chest: [-0.05, -0.25, 0], head: [0, 0.15, 0], armR: [-1.6, 0, 0.05], foreR: [0], handR: [-0.3], armL: [-0.15, 0, 0.35], foreL: [-0.4], legL: [-0.05, 0, 0.08], legR: [0.05, 0, -0.08] };
  PO.xbInRaise = { spine: [-0.15], chest: [-0.25, 0, 0], head: [-0.45], armL: [-2.5, 0, 0.6], foreL: [-0.2], handL: [-0.3], armR: [-2.5, 0, -0.6], foreR: [-0.2], handR: [-0.3], legL: [-0.03, 0, 0.1], legR: [0.03, 0, -0.1] };
  PO.xbInOpen = { spine: [-0.1], chest: [-0.15, 0, 0], head: [-0.15], armL: [-0.65, 0, 1.3], foreL: [-0.35], handL: [-0.5], armR: [-0.65, 0, -1.3], foreR: [-0.35], handR: [-0.5], legL: [-0.03, 0, 0.12], legR: [0.03, 0, -0.12] };
  PO.xbInMeditate = { spine: [0.05], chest: [0.05, 0, 0], head: [0.25], armL: [-0.85, 0, -0.3], foreL: [-1.45], handL: [0], armR: [-0.85, 0, 0.3], foreR: [-1.45], handR: [0], legL: [-0.04, 0, 0.07], legR: [0.04, 0, -0.07] };
  PO.xbInGrasp = { spine: [0.1], chest: [0.12, -0.3, 0], head: [0.05, 0.2, 0], armR: [-1.5, 0, -0.05], foreR: [-0.25], handR: [0.9], armL: [-0.3, 0, 0.4], foreL: [-0.5], legL: [-0.2, 0, 0.1], shinL: [0.2], legR: [0.15, 0, -0.1], shinR: [0.15] };
  PO.xbInLift = { spine: [-0.1], chest: [-0.15, 0, 0], head: [-0.25], armL: [-1.25, 0, 0.45], foreL: [-0.7], handL: [-0.9], armR: [-1.25, 0, -0.45], foreR: [-0.7], handR: [-0.9], legL: [-0.05, 0, 0.1], legR: [0.05, 0, -0.1] };
  PO.xbInDrop = { spine: [0.25], chest: [0.3, 0, 0], head: [0.3], armL: [-0.95, 0, 0.45], foreL: [0], handL: [0.9], armR: [-0.95, 0, -0.45], foreR: [0], handR: [0.9], legL: [-0.25, 0, 0.12], shinL: [0.35], legR: [0.15, 0, -0.12], shinR: [0.3] };
  PO.xbInImplode = { root: [0, -0.08, 0], spine: [0.3], chest: [0.3, 0, 0], head: [0.35], armL: [-1.1, 0, -0.75], foreL: [-1.75], armR: [-1.1, 0, 0.75], foreR: [-1.75], legL: [-0.4, 0, 0.12], shinL: [0.7], legR: [-0.3, 0, -0.12], shinR: [0.6] };

  // ---------- Núcleo: guarda de cavaleiro ----------
  PO.xbNuStance = { spine: [0.08], chest: [0.05, -0.15, 0], head: [-0.05, 0.1, 0], armL: [-0.55, 0, 0.35], foreL: [-1.1], handL: [0.2], armR: [-0.3, 0, -0.35], foreR: [-1.15], handR: [0.2], legL: [-0.32, 0, 0.18], shinL: [0.42], footL: [-0.1], legR: [0.25, 0, -0.18], shinR: [0.36] };
  PO.xbNuOrb = { spine: [0.1], chest: [0.1, -0.1, 0], head: [0], armL: [-1.3, 0, -0.15], foreL: [-0.6], handL: [-0.4], armR: [-1.3, 0, 0.15], foreR: [-0.6], handR: [-0.4], legL: [-0.4, 0, 0.18], shinL: [0.45], legR: [0.3, 0, -0.18], shinR: [0.35] };
  PO.xbNuPush = { spine: [0.15], chest: [0.12, 0, 0], head: [-0.05], armL: [-1.55, 0, -0.12], foreL: [0], handL: [-1.1], armR: [-1.55, 0, 0.12], foreR: [0], handR: [-1.1], legL: [-0.55, 0, 0.2], shinL: [0.6], footL: [-0.1], legR: [0.45, 0, -0.2], shinR: [0.2] };
  PO.xbNuWind = { spine: [0.05, 0.3, 0], chest: [0.05, 0.55, 0], head: [0, -0.45, 0], armR: [0.45, 0, -0.4], foreR: [-1.9], handR: [0.2], armL: [-1.2, 0, 0.3], foreL: [-1.0], legL: [-0.45, 0, 0.2], shinL: [0.6], legR: [0.3, 0, -0.2], shinR: [0.4] };
  PO.xbNuPunch = { spine: [0.15, -0.25, 0], chest: [0.15, -0.6, 0], head: [-0.05, 0.4, 0], armR: [-1.6, 0, 0.12], foreR: [-0.05], handR: [0], armL: [-0.25, 0, 0.55], foreL: [-1.3], legL: [-0.75, 0, 0.12], shinL: [0.85], footL: [-0.2], legR: [0.5, 0, -0.12], shinR: [0.2] };
  PO.xbNuLob = { spine: [-0.1], chest: [-0.15, -0.2, 0], head: [-0.3], armR: [-2.3, 0, -0.25], foreR: [-0.35], handR: [-0.3], armL: [-0.5, 0, 0.5], foreL: [-0.8], legL: [-0.4, 0, 0.15], shinL: [0.3], legR: [0.35, 0, -0.15], shinR: [0.4] };
  PO.xbNuArmsOut = { spine: [-0.2], chest: [-0.3, 0, 0], head: [-0.45], armL: [-0.3, 0, 1.45], foreL: [-0.35], handL: [-0.4], armR: [-0.3, 0, -1.45], foreR: [-0.35], handR: [-0.4], legL: [-0.2, 0, 0.32], shinL: [0.3], legR: [0.15, 0, -0.32], shinR: [0.3] };
  PO.xbNuCurl = { root: [0, -0.1, 0], spine: [0.35], chest: [0.3, 0, 0], head: [0.3], armL: [-0.9, 0, 0.75], foreL: [-2.0], handL: [0.4], armR: [-0.9, 0, -0.75], foreR: [-2.0], handR: [0.4], legL: [-0.6, 0, 0.25], shinL: [1.0], footL: [-0.3], legR: [-0.5, 0, -0.25], shinR: [0.95], footR: [-0.3] };
  PO.xbNuFly = { spine: [0.35], chest: [0.3, 0, 0], head: [-0.75], armR: [-2.9, 0, -0.1], foreR: [-0.05], handR: [0], armL: [0.3, 0, 0.35], foreL: [-0.3], legL: [0.25, 0, 0.05], shinL: [0.35], legR: [0.4, 0, -0.05], shinR: [0.6] };
  PO.xbNuGuard = { spine: [0.15], chest: [0.15, 0, 0], head: [0.25], armL: [-1.35, 0, -0.45], foreL: [-1.55], handL: [0], armR: [-1.35, 0, 0.45], foreR: [-1.55], handR: [0], legL: [-0.4, 0, 0.25], shinL: [0.6], footL: [-0.15], legR: [0.3, 0, -0.25], shinR: [0.5] };

  // ---------- Dínamo: agachado e elétrico ----------
  PO.xbDiStance = { root: [0, -0.06, 0], spine: [0.3], chest: [0.2, 0, 0], head: [-0.35], armL: [-0.35, 0, 0.42], foreL: [-0.95], handL: [0.45], armR: [-0.35, 0, -0.42], foreR: [-0.95], handR: [0.45], legL: [-0.5, 0, 0.25], shinL: [0.9], footL: [-0.35], legR: [-0.1, 0, -0.25], shinR: [0.75], footR: [-0.3] };
  PO.xbDiAbsorb = { spine: [-0.15], chest: [-0.25, 0, 0], head: [-0.2], armL: [-1.0, 0, 1.0], foreL: [-0.25], handL: [-0.9], armR: [-1.0, 0, -1.0], foreR: [-0.25], handR: [-0.9], legL: [-0.3, 0, 0.3], shinL: [0.45], legR: [0.2, 0, -0.3], shinR: [0.4] };
  PO.xbDiRelease = { root: [0, -0.1, 0], spine: [0.45], chest: [0.3, 0, 0], head: [-0.3], armL: [-0.5, 0, 1.2], foreL: [-0.1], handL: [-0.8], armR: [-0.5, 0, -1.2], foreR: [-0.1], handR: [-0.8], legL: [-0.8, 0, 0.35], shinL: [1.1], footL: [-0.3], legR: [-0.3, 0, -0.35], shinR: [0.9], footR: [-0.3] };
  PO.xbDiWhipA = { spine: [0.25, 0.35, 0], chest: [0.2, 0.5, 0], head: [0.45, 0.5, 0.35], armL: [-0.2, 0, 0.6], foreL: [-0.9], armR: [-0.6, 0, -0.5], foreR: [-1.0], legL: [-0.45, 0, 0.25], shinL: [0.8], legR: [-0.1, 0, -0.25], shinR: [0.7] };
  PO.xbDiWhipB = { spine: [0.25, -0.35, 0], chest: [0.2, -0.5, 0], head: [0.45, -0.5, -0.35], armL: [-0.6, 0, 0.5], foreL: [-1.0], armR: [-0.2, 0, -0.6], foreR: [-0.9], legL: [-0.45, 0, 0.25], shinL: [0.8], legR: [-0.1, 0, -0.25], shinR: [0.7] };
  PO.xbDiSting = { root: [0, -0.12, 0], spine: [0.55], chest: [0.35, 0, 0], head: [-0.55], armL: [-0.7, 0, 0.6], foreL: [-1.1], handL: [0.4], armR: [-0.7, 0, -0.6], foreR: [-1.1], handR: [0.4], legL: [-0.75, 0, 0.3], shinL: [1.2], footL: [-0.4], legR: [-0.2, 0, -0.3], shinR: [1.0], footR: [-0.35] };
  PO.xbDiShoot = { spine: [0.15], chest: [0.12, 0, 0], head: [-0.1], armL: [-1.55, 0, -0.08], foreL: [0], handL: [-0.4], armR: [-1.55, 0, 0.08], foreR: [0], handR: [-0.4], legL: [-0.5, 0, 0.22], shinL: [0.65], legR: [0.3, 0, -0.22], shinR: [0.35] };
  PO.xbDiCrouch = { root: [0, -0.28, 0], spine: [0.6], chest: [0.35], head: [-0.45], armL: [0.7, 0, 0.5], foreL: [-0.4], armR: [0.7, 0, -0.5], foreR: [-0.4], legL: [-1.1, 0, 0.25], shinL: [1.7], footL: [-0.5], legR: [-1.1, 0, -0.25], shinR: [1.7], footR: [-0.5] };
  PO.xbDiLeap = { spine: [0.2], chest: [0.1], head: [-0.3], armL: [0.6, 0, 0.9], foreL: [-0.3], armR: [0.6, 0, -0.9], foreR: [-0.3], legL: [-1.2, 0, 0.2], shinL: [1.6], legR: [-0.6, 0, -0.2], shinR: [1.4] };
  PO.xbDiGround = { root: [0, -0.4, 0], spine: [0.75], chest: [0.4, 0, 0], head: [-0.5], armL: [-0.5, 0, 0.9], foreL: [-0.5], handL: [-0.6], armR: [-0.9, 0, -0.2], foreR: [-0.1], handR: [0.6], legL: [-1.2, 0, 0.3], shinL: [1.8], footL: [-0.5], legR: [-0.3, 0, -0.35], shinR: [1.9], footR: [0.4] };
  PO.xbDiBeam = { spine: [0.25], chest: [0.15, 0, 0], head: [0.25], armL: [-1.6, 0, -0.15], foreL: [-0.05], handL: [-1.0], armR: [-1.6, 0, 0.15], foreR: [-0.05], handR: [-1.0], legL: [-0.6, 0, 0.25], shinL: [0.75], footL: [-0.2], legR: [0.4, 0, -0.25], shinR: [0.3] };

  // ---------- Assombro: corcunda, garras soltas, pernas escondidas (só a cauda) ----------
  PO.xbAsStance = { spine: [0.28], chest: [0.22, 0, 0], head: [-0.25], armL: [-0.65, 0, 0.45], foreL: [-1.05], handL: [0.55], armR: [-0.65, 0, -0.45], foreR: [-1.05], handR: [0.55], legL: [0.05, 0, 0.04], shinL: [0.05], legR: [0.05, 0, -0.04], shinR: [0.05] };
  PO.xbAsLunge = { spine: [0.6], chest: [0.3, 0, 0], head: [-0.55], armL: [-2.5, 0, 0.25], foreL: [-0.1], handL: [0.4], armR: [-2.5, 0, -0.25], foreR: [-0.1], handR: [0.4] };
  PO.xbAsCloak = { spine: [0.35], chest: [0.3, 0, 0], head: [0.35], armL: [-1.0, 0, -0.85], foreL: [-1.8], handL: [0.4], armR: [-1.0, 0, 0.85], foreR: [-1.8], handR: [0.4] };
  // susto: inclina para a frente, cabeça esticada e garras abertas para os lados (nada passa por cima da cabeça)
  PO.xbAsScare = { spine: [0.4], chest: [0.15, 0, 0], head: [-0.25], armL: [-1.5, 0, 1.0], foreL: [-0.45], handL: [0.7], armR: [-1.5, 0, -1.0], foreR: [-0.45], handR: [0.7] };
  PO.xbAsSink = { root: [0, -2.1, 0], spine: [0.2], chest: [0.1, 0, 0], head: [-0.3], armL: [-2.9, 0, 0.3], foreL: [-0.2], armR: [-2.9, 0, -0.3], foreR: [-0.2] };
  PO.xbAsOpen = { spine: [-0.1], chest: [-0.3, 0, 0], head: [0.1], armL: [-0.2, 0, 1.25], foreL: [-0.4], handL: [0.4], armR: [-0.2, 0, -1.25], foreR: [-0.4], handR: [0.4] };
  PO.xbAsClawR = { spine: [0.3, -0.3, 0], chest: [0.2, -0.65, 0], head: [-0.2, 0.4, 0], armR: [-1.45, 0, 0.35], foreR: [-0.2], handR: [0.6], armL: [-0.6, 0, 0.7], foreL: [-1.0] };
  PO.xbAsThrow = { spine: [0.15, -0.2, 0], chest: [0.1, -0.35, 0], head: [-0.15], armR: [-1.6, 0, -0.15], foreR: [-0.05], handR: [-0.3], armL: [-0.6, 0, 0.5], foreL: [-1.1] };
  PO.xbAsPull = { spine: [-0.15, 0.25, 0], chest: [-0.15, 0.45, 0], head: [-0.2, -0.3, 0], armR: [-0.35, 0, -0.35], foreR: [-1.8], handR: [0.4], armL: [-0.9, 0, 0.6], foreL: [-0.6] };
  PO.xbAsWail = { spine: [0.05], chest: [-0.15, 0, 0], head: [0.15], armL: [-0.5, 0, 1.3], foreL: [-0.3], handL: [0.5], armR: [-0.5, 0, -1.3], foreR: [-0.3], handR: [0.5] };
  PO.xbAsWailUp = { spine: [-0.1], chest: [-0.35, 0, 0], head: [-0.6], armL: [-0.3, 0, 1.0], foreL: [-0.8], armR: [-0.3, 0, -1.0], foreR: [-0.8] };
  PO.xbAsDive = { spine: [0.75], chest: [0.35, 0, 0], head: [-0.65], armL: [0.6, 0, 0.35], foreL: [-0.2], armR: [0.6, 0, -0.35], foreR: [-0.2] };
  PO.xbAsRise = { spine: [-0.15], chest: [-0.4, 0, 0], head: [-0.55], armL: [-2.6, 0, 0.95], foreL: [-0.3], handL: [0.6], armR: [-2.6, 0, -0.95], foreR: [-0.3], handR: [0.6] };

  // ======================================================================
  // GOLPES
  // ======================================================================
  // [t, pose, ease]: começa e termina na base do alien
  const K3 = (st, keys, end, back = 0.22) => [[0, st], ...keys, [end + back, st, 'sine']];
  const mv = (id, n, type, cost, cd, r, d, a, ev, x) => Object.assign({ id, n, type, cost, cd, r, d, a, ev }, type === 'sup' ? { sup: true, sa: true } : {}, x || {});

  // ---------- COLOSSO (16) ----------
  const cS = 'xbCoStance';
  const COL_MOVES = [
    mv('ox161', 'Pisão Gigante', 'ctl', 11, 5, [0, 7], 'Ergue o pé enorme e pisa: o tremor joga todos em volta para cima e rochas brotam do chão.',
      K3(cS, [[0.35, 'xbCoStompUp', 'io'], [0.6, 'xbCoStompUp'], [0.72, 'xbCoStompDown', 'snap'], [1.05, 'xbCoStompDown']], 1.05, 0.3),
      [[0.72, 'oNova', { kind: 'quake', r: 6.5, dmg: 24, kb: 6, up: 9 }], [0.74, 'oSpikes', { mat: 'rock', ring: true, n: 9, rad: 3.6, w: 1.0, h: 1.6, dmg: 8, up: 5 }]], { mob: 0 }),
    mv('ox162', 'Tapa Colossal', 'atk', 8, 3, [0, 6], 'Um tapa de mão aberta que varre tudo à frente e arremessa longe.',
      K3(cS, [[0.32, 'xbCoSlapBack', 'io'], [0.5, 'xbCoSlapFwd', 'snap'], [0.8, 'xbCoSlapFwd']], 0.8),
      [[0.5, 'xbSwipe', { len: 6.2, ang: 1.05, y: 1.15, dmg: 26, kb: 14, up: 4, side: 1, col: 0xffe8d0 }]], { mob: 0.15 }),
    mv('ox163', 'Peteleco Cósmico', 'atk', 8, 3, [0, 5], 'Abaixa e dá um peteleco com dois dedos: o alvo voa longe pela arena.',
      K3(cS, [[0.3, 'xbCoFlickPrep', 'io'], [0.55, 'xbCoFlickPrep'], [0.62, 'xbCoFlick', 'snap'], [0.9, 'xbCoFlick']], 0.9),
      [[0.62, 'xbFlick', { range: 2.6, dmg: 24, kb: 22, up: 8 }]], { mob: 0 }),
    mv('ox164', 'Agarrão Gigante', 'ctl', 11, 5.5, [0, 5], 'Agarra o alvo com uma mão só, aperta e o esmaga contra o chão.',
      K3(cS, [[0.28, 'xbCoReach', 'snap'], [0.55, 'xbCoSqueeze', 'io'], [1.2, 'xbCoSqueeze'], [1.38, 'xbCoSlam', 'snap'], [1.65, 'xbCoSlam']], 1.65),
      [[0.3, 'xbGrab', { range: 2.6, dmg: 8, hold: 1.05, tick: 4, slamDmg: 30 }]], { mob: 0 }),
    mv('ox165', 'Barbatanas Cortantes', 'atk', 9, 3.5, [0, 5], 'Gira com os braços abertos: as barbatanas dos ombros cortam tudo em volta duas vezes.',
      K3(cS, [[0.25, 'xbCoSpin', 'io'], [0.95, 'xbCoSpin']], 0.95),
      [[0.35, 'xbSpin', { n: 2, gap: 0.3, r: 5, dmg: 13, kb: 3, up: 1, lastDmg: 18, lastKb: 12, lastUp: 4 }]], { spin: [[0.25, 0.95, 2]], noLock: true }),
    mv('ox166', 'Rugido do Colosso', 'def', 8, 8, [0, 30], 'Ruge tão alto que empurra todos para longe; fica com a pele dura (metade do dano) e mais forte por 4s.',
      K3(cS, [[0.3, 'xbCoCharge', 'io'], [0.45, 'xbCoRoar', 'snap'], [1.05, 'xbCoRoar']], 1.05),
      [[0.45, 'oNova', { kind: 'sonic', r: 6, dmg: 8, kb: 16 }], [0.47, 'oBuff', { kind: 'cosmic', armor: 0.5, dur: 4, power: 0.15, text: 'RUGIDO' }], [0.47, 'xbBubble', { dur: 4, col: 0xff6a4a, r: 0.95, alpha: 0.12 }]], { mob: 0 }),
    mv('ox167', 'Mudar de Tamanho', 'mob', 6, 4, [0, 30], 'Encolhe até o tamanho de uma pessoa e corre muito rápido por 2,6s; quando volta a crescer de repente, empurra e machuca quem estiver perto.',
      K3(cS, [[0.2, 'xbCoCrouch', 'io'], [0.45, 'xbCoCrouch']], 0.45, 0.2),
      [[0.22, 'xbShrink', { dur: 2.6, spd: 2.4, r: 3.4, dmg: 16 }]], { noLock: true }),
    mv('ox168', 'Raio Cósmico', 'sup', 60, 20, [0, 30], 'SUPREMA: cruza os braços e dispara o raio cósmico — um feixe enorme e contínuo que segue o alvo.',
      K3(cS, [[0.35, 'xbCoCharge', 'io'], [0.75, 'xbCoCross', 'snap'], [2.2, 'xbCoCross']], 2.2, 0.3),
      [[0.1, 'xbGather', { from: 'chest', col: 0x7ae0ff, core: 0xeaffff, dur: 0.65, r: 1.6, size: 0.4 }], [0.75, 'xbBeam', { from: 'chest', col: 0x5ad8ff, core: 0xf0ffff, dur: 1.45, tick: 0.12, len: 30, w: 2.2, dmg: 6, kb: 1.5, lastDmg: 26, lastKb: 16, lastUp: 5, turn: 1.4, shake: 0.25 }]], { mob: 0 }),
  ];

  // ---------- INFINITO (17) ----------
  const iS = 'xbInStance';
  const INF_MOVES = [
    mv('ox171', 'Reescrever a Realidade', 'atk', 9, 5, [0, 18], 'Aponta e reescreve a realidade: troca de lugar com o alvo, que fica tonto e lento.',
      K3(iS, [[0.3, 'xbInPoint', 'io'], [0.65, 'xbInPoint']], 0.65),
      [[0.32, 'oSwap', { range: 18, dmg: 18, slow: 2 }], [0.32, 'xbFlash', { from: 'R', col: 0xffffff, size: 1.2, glow: 10 }]], { noLock: true }),
    mv('ox172', 'Universo Congelado', 'ctl', 12, 8, [0, 30], 'Abre os braços e para o universo: todos os inimigos ficam congelados por 1,5s, onde estiverem.',
      K3(iS, [[0.4, 'xbInOpen', 'io'], [0.85, 'xbInOpen']], 0.85),
      [[0.45, 'oNova', { kind: 'star', all: true, r: 1.6, dmg: 8, kb: 0, up: 0, root: 1.5, stun: 1.5 }], [0.46, 'xbFreezeFx', { dur: 1.5 }], [0.45, 'xbFlash', { from: 'eye', col: 0xbff4ff, size: 2, text: 'PARADO' }]]),
    mv('ox173', 'Desfazer', 'def', 7, 9, [0, 30], 'Desfaz os últimos 3 segundos: volta para onde estava, recupera parte da vida perdida e tira lentidão, prisão e queimadura.',
      K3(iS, [[0.3, 'xbInMeditate', 'io'], [0.7, 'xbInMeditate']], 0.7),
      [[0.35, 'xbRewind', { back: 3, cap: 0.18, heal: 0.04 }]], { noLock: true }),
    mv('ox174', 'Apagar', 'atk', 10, 4.5, [0, 18], 'Fecha a mão e apaga um pedaço do mundo onde o alvo está: um vazio cresce e implode (não dá para bloquear).',
      K3(iS, [[0.25, 'xbInPoint', 'io'], [0.45, 'xbInGrasp', 'snap'], [0.9, 'xbInGrasp']], 0.9),
      [[0.3, 'xbErase', { range: 18, r: 1.5, delay: 0.5, dmg: 32 }]]),
    mv('ox175', 'Gravidade Invertida', 'ctl', 11, 6, [0, 18], 'Inverte a gravidade em volta do alvo: todos sobem, flutuam e despencam no chão.',
      K3(iS, [[0.35, 'xbInLift', 'io'], [1.0, 'xbInLift'], [1.15, 'xbInDrop', 'snap'], [1.35, 'xbInDrop']], 1.35),
      [[0.35, 'xbGravity', { range: 18, r: 4.5, hold: 0.8, lift: 11, dmg: 22 }]]),
    mv('ox176', 'Portal Estelar', 'mob', 5, 3, [0, 30], 'Abre um portal estrelado e sai logo atrás do alvo.',
      K3(iS, [[0.2, 'xbInPoint', 'io'], [0.45, 'xbInPoint']], 0.45),
      [[0.22, 'xbPortal', { behind: 1.8 }]], { noLock: true }),
    mv('ox177', 'Constelação', 'atk', 10, 4, [0, 20], 'Desenha uma constelação em volta do alvo: as estrelas se ligam, prendem quem está dentro e se fecham nele.',
      K3(iS, [[0.3, 'xbInOpen', 'io'], [0.85, 'xbInOpen'], [1.05, 'xbInGrasp', 'snap'], [1.3, 'xbInGrasp']], 1.3),
      [[0.3, 'xbConstellation', { n: 6, r: 2.3, hold: 0.65, dmg: 26 }]]),
    mv('ox178', 'Big Bang', 'sup', 60, 20, [0, 30], 'SUPREMA: comprime o universo num ponto e o deixa explodir — acerta todos os inimigos onde estiverem, sem bloqueio.',
      K3(iS, [[0.4, 'xbInImplode', 'io'], [1.1, 'xbInImplode'], [1.2, 'xbInOpen', 'snap'], [1.6, 'xbInOpen']], 1.6),
      [[0.15, 'xbGather', { from: 'chest', col: 0xffffff, core: 0x000000, dur: 1.0, r: 3, size: 0.5, sfx: 'umdark' }], [1.2, 'xbBigBang', { dmg: 72 }]], { mob: 0 }),
  ];

  // ---------- NÚCLEO (18) ----------
  const nS = 'xbNuStance';
  const NUC_MOVES = [
    mv('ox181', 'Fissão', 'atk', 9, 3.5, [2, 18], 'Junta energia nas mãos e lança uma esfera nuclear que explode e se parte em três.',
      K3(nS, [[0.2, 'xbNuOrb', 'io'], [0.4, 'xbNuPush', 'snap'], [0.6, 'xbNuPush']], 0.6),
      [[0.05, 'xbGather', { from: 'hands', col: 0xb8ff3a, dur: 0.35, r: 1, size: 0.25 }], [0.4, 'xbFission', { size: 0.45, dmg: 18, boom: 2, boomDmg: 8, split: 3, splitDmg: 8 }]]),
    mv('ox182', 'Raio Atômico', 'atk', 11, 4.5, [0, 18], 'Um raio verde contínuo sai das palmas e atravessa todos em linha.',
      K3(nS, [[0.25, 'xbNuOrb', 'io'], [0.4, 'xbNuPush', 'snap'], [1.2, 'xbNuPush']], 1.2),
      [[0.05, 'xbGather', { from: 'hands', col: 0xb8ff3a, dur: 0.35, r: 1, size: 0.2 }], [0.4, 'xbBeam', { from: 'hands', col: 0x6aff3a, core: 0xf4ffd0, dur: 0.8, tick: 0.1, len: 18, w: 1.0, dmg: 3.8, kb: 1, lastDmg: 12, lastKb: 10, lastUp: 3 }]]),
    mv('ox183', 'Aura Radioativa', 'ctl', 9, 7, [0, 4], 'Libera radiação por 4s: quem fica perto leva dano o tempo todo e anda devagar.',
      K3(nS, [[0.25, 'xbNuCurl', 'io'], [0.4, 'xbNuArmsOut', 'snap'], [0.75, 'xbNuArmsOut']], 0.75),
      [[0.4, 'xbAura', { dur: 4, r: 3.4, tick: 0.4, dmg: 4.5, slow: 0.6 }], [0.4, 'xbFlash', { from: 'chest', col: 0xb8ff3a, size: 2.2, glow: 16 }]]),
    mv('ox184', 'Punho de Plutônio', 'atk', 8, 3, [0, 5], 'Carrega o punho com plutônio e soca: explode no impacto e a onda segue em cone à frente.',
      K3(nS, [[0.3, 'xbNuWind', 'io'], [0.5, 'xbNuPunch', 'snap'], [0.8, 'xbNuPunch']], 0.8),
      [[0.08, 'xbGather', { from: 'R', col: 0xb8ff3a, dur: 0.4, r: 0.8, size: 0.18 }], [0.5, 'oNova', { kind: 'atom', at: 'front', dist: 1.4, r: 2.0, dmg: 26, kb: 12, up: 5 }], [0.52, 'oCone', { kind: 'atom', len: 5, ang: 0.35, dmg: 8, kb: 6 }]], { mob: 0.15 }),
    mv('ox185', 'Bomba de Nêutrons', 'ctl', 10, 5.5, [3, 16], 'Lança uma bomba que pousa, pisca e explode: atordoa e deixa lento todos na área.',
      K3(nS, [[0.25, 'xbNuCurl', 'io'], [0.45, 'xbNuLob', 'snap'], [0.7, 'xbNuLob']], 0.7),
      [[0.45, 'xbNeutron', { r: 3.6, fuse: 0.8, dmg: 20, stun: 1.2 }]]),
    mv('ox186', 'Recuo Atômico', 'mob', 6, 3, [0, 8], 'Dispara uma rajada atômica à frente e o coice o lança para trás num arco — ataca e foge ao mesmo tempo.',
      K3(nS, [[0.15, 'xbNuOrb', 'io'], [0.25, 'xbNuPush', 'snap'], [0.8, 'xbNuPush'], [0.92, 'xbNuGuard', 'io']], 0.92, 0.25),
      [[0.25, 'xbRecoil', { dist: 9, spd: 17, lift: 1.8, dmg: 14 }]], { noLock: true }),
    mv('ox187', 'Reator Blindado', 'def', 7, 8, [0, 30], 'Cruza os braços e sobrecarrega a armadura: metade do dano por 3s, escudo de 60 e um pulso que afasta quem está perto.',
      K3(nS, [[0.2, 'xbNuGuard', 'snap'], [0.8, 'xbNuGuard']], 0.8),
      [[0.22, 'oBuff', { kind: 'atom', armor: 0.5, dur: 3, shield: 60, text: 'REATOR BLINDADO' }], [0.22, 'xbBubble', { dur: 3, col: 0x8aff3a, r: 1.15, alpha: 0.2 }], [0.24, 'oNova', { kind: 'atom', r: 2.6, dmg: 6, kb: 12 }]]),
    mv('ox188', 'Fusão Nuclear', 'sup', 60, 20, [0, 8], 'SUPREMA: encolhe juntando energia e explode como uma estrela — área enorme.',
      K3(nS, [[0.3, 'xbNuCurl', 'io'], [1.0, 'xbNuCurl'], [1.1, 'xbNuArmsOut', 'snap'], [1.55, 'xbNuArmsOut']], 1.55),
      [[0.15, 'xbGather', { from: 'chest', col: 0xb8ff3a, core: 0xffffff, dur: 0.95, r: 3, size: 0.55 }], [0.3, 'oZone', { kind: 'rad', at: 'self', r: 3.2, dur: 0.8, tick: 0.25, dmg: 3 }], [1.1, 'oNova', { kind: 'atom', r: 8.5, dmg: 80, kb: 16, up: 10 }], [1.1, 'xbFlash', { from: 'chest', col: 0xeaffd0, size: 9, dur: 0.45, glow: 30 }]], { mob: 0 }),
  ];

  // ---------- DÍNAMO (21) ----------
  const dS = 'xbDiStance';
  const DIN_MOVES = [
    mv('ox211', 'Absorver', 'def', 5, 6, [0, 30], 'Abre os braços e absorve energia por 1,8s: recebe só 25% do dano, suga projéteis por perto e guarda tudo como CARGA.',
      K3(dS, [[0.15, 'xbDiAbsorb', 'snap'], [1.9, 'xbDiAbsorb']], 1.9),
      [[0.12, 'xbAbsorb', { dur: 1.8, r: 2.8 }], [0.12, 'xbBubble', { dur: 1.8, col: 0x46e8ff, r: 1.1, alpha: 0.18 }]], { mob: 0.3 }),
    mv('ox212', 'Descarga Acumulada', 'atk', 8, 4, [0, 5], 'Solta toda a carga guardada numa explosão elétrica em volta: quanto mais carga, maior o alcance e o dano.',
      K3(dS, [[0.25, 'xbDiCrouch', 'io'], [0.4, 'xbDiRelease', 'snap'], [0.75, 'xbDiRelease']], 0.75),
      [[0.4, 'xbDischarge', { r: 3, dmg: 14, k: 0.5 }]], { mob: 0 }),
    mv('ox213', 'Chicote de Antena', 'atk', 7, 2.5, [0, 5], 'Chicoteia com as antenas duas vezes à frente; cada acerto carrega energia.',
      K3(dS, [[0.15, 'xbDiWhipA', 'snap'], [0.32, 'xbDiWhipB', 'snap'], [0.55, 'xbDiWhipB']], 0.55),
      [[0.15, 'xbWhip', { n: 2, gap: 0.17, len: 4.8, ang: 0.55, dmg: 11, kb: 2, lastKb: 8, gain: 6, para: 0.15 }]]),
    mv('ox214', 'Toque de Plugue', 'ctl', 9, 5, [0, 5], 'Estica a cauda por cima do ombro e espeta o plugue no alvo: paralisa, rouba chi e vira carga.',
      K3(dS, [[0.18, 'xbDiCrouch', 'io'], [0.42, 'xbDiSting', 'snap'], [0.8, 'xbDiSting']], 0.8),
      [[0.42, 'xbPlug', { reach: 5, dmg: 12, drain: 22, para: 0.9 }]], { mob: 0 }),
    mv('ox215', 'Rajada Dupla', 'atk', 8, 3, [2, 18], 'Dispara dois raios dos dedos de plugue que atravessam os inimigos.',
      K3(dS, [[0.15, 'xbDiShoot', 'snap'], [0.32, 'xbDiShoot']], 0.32),
      [[0.15, 'oShot', { kind: 'bolt', n: 2, spread: 0.1, spd: 34, size: 0.28, dmg: 12, kb: 4, pierce: true, para: 0.15 }], [0.3, 'oShot', { kind: 'bolt', n: 2, spread: 0.1, spd: 34, size: 0.28, dmg: 8, kb: 5, pierce: true }]]),
    mv('ox216', 'Cabo Magnético', 'mob', 5, 3, [0, 13], 'Lança o plugue da cauda até um ponto, prende e se puxa pelo cabo elétrico; chega dando um choque em volta.',
      K3(dS, [[0.08, 'xbDiSting', 'snap'], [0.2, 'xbDiLeap', 'io'], [0.75, 'xbDiLeap'], [0.85, 'xbDiCrouch', 'io']], 0.85),
      [[0.06, 'xbGrapple', { range: 13, spd: 22, dmg: 9, para: 0.35 }]], { noLock: true }),
    mv('ox217', 'Sobrecarga', 'ctl', 10, 6, [0, 6], 'Crava a mão no chão e sobrecarrega a área: arcos elétricos saltam três vezes em todos por perto e paralisam (a carga deixa mais forte).',
      K3(dS, [[0.25, 'xbDiGround', 'snap'], [1.05, 'xbDiGround']], 1.05),
      [[0.28, 'xbOverload', { n: 3, gap: 0.3, r: 6, dmg: 7, para: 0.4 }]], { mob: 0 }),
    mv('ox218', 'Raio Devolvido', 'sup', 58, 20, [0, 26], 'SUPREMA: devolve toda a energia guardada num raio enorme pelas antenas e mãos — quanto mais carga, mais forte e largo.',
      K3(dS, [[0.3, 'xbDiAbsorb', 'io'], [0.7, 'xbDiBeam', 'snap'], [2.0, 'xbDiBeam']], 2.0),
      [[0.1, 'xbGather', { from: 'head', col: DI.C, core: 0xffffff, dur: 0.6, r: 2.2, size: 0.35 }], [0.7, 'xbBeam', { from: 'hands', useCharge: true, col: 0x46e8ff, core: 0xfff4c0, dur: 1.3, tick: 0.1, len: 26, w: 1.3, dmg: 4.5, kb: 1.5, lastDmg: 22, lastKb: 15, lastUp: 5, para: 0.2 }]], { mob: 0 }),
  ];

  // ---------- ASSOMBRO (22) ----------
  const aS = 'xbAsStance';
  const ASS_MOVES = [
    mv('ox221', 'Possessão', 'ctl', 12, 8, [0, 9], 'Mergulha dentro do alvo: ele fica preso e sofre por dentro até o Assombro sair explodindo. Chefes só levam dano e ficam lentos.',
      K3(aS, [[0.18, 'xbAsLunge', 'snap'], [2.4, 'xbAsLunge']], 2.4),
      [[0.18, 'oPossess', { range: 9, dur: 1.6, tick: 0.3, dmg: 5, outDmg: 22 }]], { noLock: true }),
    mv('ox222', 'Intangível', 'def', 5, 5, [0, 30], 'Fica quase invisível e intocável por 1,5s, deslizando mais rápido.',
      K3(aS, [[0.2, 'xbAsCloak', 'io'], [0.55, 'xbAsCloak']], 0.55),
      [[0.18, 'xbPhase', { dur: 1.5, spd: 1.35 }]]),
    mv('ox223', 'Susto', 'ctl', 8, 4.5, [0, 7], 'Mostra a cara verdadeira: um rosto fantasma enorme avança e quem está à frente fica paralisado de medo e lento.',
      K3(aS, [[0.22, 'xbAsCloak', 'io'], [0.38, 'xbAsScare', 'snap'], [0.85, 'xbAsScare']], 0.85),
      [[0.38, 'xbScare', { len: 6.5 }], [0.4, 'oCone', { kind: 'ghost', len: 7, ang: 0.65, dmg: 10, kb: 8, stun: 1.0, slow: 2 }]], { mob: 0 }),
    mv('ox224', 'Garras Espectrais', 'atk', 7, 2.5, [0, 10], 'Some e reaparece em volta do alvo arranhando três vezes.',
      K3(aS, [[0.15, 'xbAsClawR', 'snap'], [0.32, '~xbAsClawR', 'snap'], [0.5, 'xbAsClawR', 'snap'], [0.7, 'xbAsClawR']], 0.7),
      [[0.15, 'oMelee', { kind: 'ghost', blink: true, n: 3, gap: 0.17, dmg: 8, kb: 1, lastDmg: 14, lastKb: 9, rad: 1.2 }]], { noLock: true }),
    mv('ox225', 'Correntes Fantasmas', 'atk', 9, 4, [2, 12], 'Arremessa as correntes, laça o alvo, puxa para perto e dá um tranco que o joga para cima.',
      K3(aS, [[0.18, 'xbAsThrow', 'snap'], [0.4, 'xbAsThrow'], [0.55, 'xbAsPull', 'snap'], [0.85, 'xbAsPull']], 0.85),
      [[0.2, 'xbChain', { range: 12, dmg: 12, dmg2: 12, root: 0.8 }]]),
    mv('ox226', 'Mergulho Sombrio', 'mob', 5, 3, [0, 12], 'Afunda no chão, desliza por baixo como uma sombra e sai debaixo do alvo, jogando-o para cima.',
      K3(aS, [[0.25, 'xbAsSink', 'io'], [0.75, 'xbAsSink'], [0.95, 'xbAsRise', 'snap'], [1.15, 'xbAsRise']], 1.15),
      [[0.25, 'xbSink', { range: 12, travel: 0.45 }], [0.85, 'xbEmerge', { r: 1.9, dmg: 16, up: 9 }]], { noLock: true }),
    mv('ox227', 'Tentáculos do Peito', 'atk', 9, 3.5, [0, 6], 'Abre o peito e solta tentáculos fantasmas que chicoteiam em leque duas vezes e puxam o alvo.',
      K3(aS, [[0.2, 'xbAsCloak', 'io'], [0.35, 'xbAsOpen', 'snap'], [0.9, 'xbAsOpen']], 0.9),
      [[0.35, 'xbTentacles', { n: 2, gap: 0.28, len: 5.5, ang: 0.5, dmg: 11, lastDmg: 13 }]], { mob: 0 }),
    mv('ox228', 'Pesadelo', 'sup', 60, 20, [0, 24], 'SUPREMA: prende todos os inimigos num pesadelo — ficam presos no escuro, cercados por espectros, até levarem um último golpe.',
      K3(aS, [[0.35, 'xbAsRise', 'io'], [1.0, 'xbAsRise'], [1.15, 'xbAsScare', 'snap'], [1.45, 'xbAsScare']], 1.45),
      [[0.4, 'xbNightmare', { dur: 2.2, tick: 0.3, dmg: 5, endDmg: 32, range: 24 }], [0.4, 'xbFlash', { from: 'eye', col: 0xe8ff4a, size: 2.4, glow: 14 }]]),
  ];

  // ======================================================================
  // REGISTRO
  // ======================================================================
  G.OmniReg.add({
    key: 'colosso', n: 'COLOSSO', code: '16', icon: '🗿', s: 2.6, armor: 0.3, spd: 0.75, dur: 15, glow: 0x7ae0ff, hideBen: true, stance: cS,
    build: buildColosso, tick: tickColosso,
    onEnter: (c) => { c._xbSc = null; FX.shake(0.6); FX.dust(c.pos.clone().setY(0.05), low() ? 10 : 24, { spread: 3, size: 1.2 }); G.SFX.play('rumble', 0.8); },
    // ao sair do gigante nada pode ficar com o tamanho dele (o relógio também força isso)
    onExit: (c) => { c._xbSc = null; delete c.buffs.xbShrink; if (c.rig) c.rig.root.scale.setScalar((c._ox && c._ox.s0) || 1); },
    moves: COL_MOVES,
  });
  G.OmniReg.add({
    key: 'infinito', n: 'INFINITO', code: '17', icon: '🌌', s: 1.12, armor: 0.1, spd: 1.0, dur: 25, glow: 0xe8f4ff, hideBen: true, stance: iS,
    build: buildInfinito, tick: tickInfinito,
    onEnter: (c) => { c._xbHist = []; },
    moves: INF_MOVES,
  });
  G.OmniReg.add({
    key: 'nucleo', n: 'NÚCLEO', code: '18', icon: '☢️', s: 1.22, armor: 0.18, spd: 0.92, dur: 25, glow: 0xb8ff3a, hideBen: true, stance: nS,
    build: buildNucleo, tick: tickNucleo,
    moves: NUC_MOVES,
  });
  G.OmniReg.add({
    key: 'dinamo', n: 'DÍNAMO', code: '21', icon: '🔌', s: 1.02, armor: 0.05, spd: 1.12, dur: 25, glow: 0x46e8ff, hideBen: true, stance: dS,
    build: buildDinamo, tick: tickDinamo,
    onEnter: (c) => { c._xbCh = 0; }, onExit: (c) => { c._xbCh = 0; },
    moves: DIN_MOVES,
  });
  G.OmniReg.add({
    key: 'assombro', n: 'ASSOMBRO', code: '22', icon: '👻', s: 1.05, armor: 0, spd: 1.1, dur: 25, glow: 0xcfd8ff, hideBen: true, stance: aS,
    build: buildAssombro, tick: tickAssombro,
    onExit: (c) => phaseVis(c, false),
    moves: ASS_MOVES,
  });
})();
