// OITO PORTÕES (key 'portoes'): MODELOS. Exporta G.PortoesV (fábricas das malhas das técnicas) e o visual do lutador
// (G.LOOK.portoes / portoes2, style 'portoes' em rig.js: macacão verde-escuro, colete verde-claro, polainas laranja, cabelo tigela).
// Direção de arte: as técnicas são EFEITOS translúcidos e emissivos com silhueta (borda acesa, miolo quase transparente),
// nunca bichos sólidos. As formas vêm das malhas esculpidas no Blender (G.PortoesM, em portoes-malhas.js).
// Carrega ANTES de portoes-base.
(function () {
  const T = THREE;
  const V = (G.PortoesV = G.PortoesV || {});
  // robe/pants = macacão verde-escuro, vest = colete verde-claro (vest2 = costuras e barra), trim = polainas,
  // belt = faixa da cintura, band = ataduras das mãos, sole = sandália, eye = íris
  G.LOOK.portoes = { skin: 0xe8bc94, robe: 0x23552a, pants: 0x23552a, vest: 0xa4d46c, vest2: 0x6f9a44, trim: 0xf07a22, belt: 0xc4262a, band: 0xebe3cf, sole: 0x2c3448, hair: 0x0a0a0e, eye: 0x120e0c, style: 'portoes' };
  G.LOOK.portoes2 = { skin: 0xc99470, robe: 0x1c4440, pants: 0x1c4440, vest: 0xcbd877, vest2: 0x8d9a48, trim: 0xd8382a, belt: 0x26262e, band: 0xd8d0bc, sole: 0x3a2c24, hair: 0x1c1410, hairGloss: 0xa89880, eye: 0x1a120c, style: 'portoes' };

  // ======================================================================
  // LEITOR das malhas do Blender: posições de 12 bits (dois números em 3 bytes, little-endian) em [-s, s];
  // índices por "marca d'água": varint de 7 bits, 0 = vértice novo, k = (próximo novo − k).
  // ======================================================================
  const GEO = {};
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function malha(key) {
    if (GEO[key]) return GEO[key];
    const d = G.PortoesM && G.PortoesM[key];
    if (!d) return null;
    const P = b64(d.p), I = b64(d.i), pos = new Float32Array(d.n * 3);
    let k = 0;
    for (let j = 0; j + 2 < P.length && k < pos.length; j += 3) {
      const a = P[j] | ((P[j + 1] & 15) << 8), b = (P[j + 1] >> 4) | (P[j + 2] << 4);
      pos[k++] = (a / 4095 * 2 - 1) * d.s; if (k < pos.length) pos[k++] = (b / 4095 * 2 - 1) * d.s;
    }
    const idx = []; let hw = 0, v = 0, sh = 0;
    for (const x of I) { v |= (x & 127) << sh; if (x & 128) { sh += 7; continue; } idx.push(v === 0 ? hw++ : hw - v); v = 0; sh = 0; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingBox();
    g.userData.keep = true;
    return (GEO[key] = g);
  }
  V.malha = malha;

  // ======================================================================
  // MATERIAIS: casca de efeito (borda acesa, miolo transparente) e chama
  // ======================================================================
  const RIM_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`;
  const RIM_FS = `uniform vec3 uCol; uniform vec3 uCore; uniform float uOp; uniform float uPow; uniform float uTime; uniform float uFlow;
    varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); float rim = pow(f, uPow);
      float st = 0.75 + 0.25 * sin(vP.y * 6. + vP.z * 4. - uTime * uFlow);
      vec3 c = mix(uCore, uCol, rim); float a = uOp * (0.12 + rim * 0.95) * st; gl_FragColor = vec4(c, a); }`;
  // material "casca": cada instância é sua (a técnica muda opacity/uOp e descarta no fim)
  V.rimMat = (col, o = {}) => {
    const m = new T.ShaderMaterial({ vertexShader: RIM_VS, fragmentShader: RIM_FS, transparent: true, depthWrite: false, side: o.side != null ? o.side : T.DoubleSide, blending: o.normal ? T.NormalBlending : T.AdditiveBlending,
      uniforms: { uCol: { value: new T.Color(col) }, uCore: { value: new T.Color(o.core != null ? o.core : col) }, uOp: { value: o.op != null ? o.op : 0.8 }, uPow: { value: o.pow || 2.2 }, uTime: { value: 0 }, uFlow: { value: o.flow || 3 } } });
    // compatível com quem anima "opacity"
    Object.defineProperty(m, 'opacity', { get() { return m.uniforms.uOp.value; }, set(v) { if (m.uniforms) m.uniforms.uOp.value = v; }, configurable: true });
    m.userData.rim = true;
    return m;
  };
  const basic = (col, op, add) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, blending: add === false ? T.NormalBlending : T.AdditiveBlending });
  // anima o tempo dos materiais "casca" de um grupo (chame a cada quadro com o tempo do mundo)
  V.tick = (obj, t) => { obj.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.userData && m.userData.rim) m.uniforms.uTime.value = t; }); };
  // muda a opacidade de todos os materiais próprios de um grupo
  V.fade = (obj, k) => { for (const m of obj.userData.mats || []) { if (m.userData.op0 == null) m.userData.op0 = m.opacity; m.opacity = m.userData.op0 * k; } };

  // monta um grupo com uma peça (malha do Blender ou primitiva de reserva) escalada para "size" na maior dimensão
  function piece(key, fallback, size, mat) {
    let g = malha(key), sc = 1;
    if (g) { const b = g.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) || 1; sc = size / s; }
    else { g = fallback; }
    const m = new T.Mesh(g, mat); m.scale.setScalar(sc); return m;
  }
  // peça no tamanho nativo do Blender (as peças de uma criatura dividem o mesmo referencial)
  function nat(key, mat, fallback, fbSize) { const g = malha(key); const m = new T.Mesh(g || fallback, mat); if (!g) m.scale.setScalar(fbSize || 1); return m; }
  const keepG = (g) => { g.userData.keep = true; return g; };
  const SPH = keepG(new T.SphereGeometry(0.5, 16, 12)), CONE = keepG(new T.ConeGeometry(0.5, 1, 14, 1, true)), TOR = keepG(new T.TorusGeometry(1, 0.06, 8, 40));
  const BOX = keepG(new T.BoxGeometry(1, 1, 1)), CYL = keepG(new T.CylinderGeometry(1, 1, 1, 10)), PLANE = keepG(new T.PlaneGeometry(1, 1));
  const grp = (mats) => { const g = new T.Group(); g.userData.mats = mats; g.userData.parts = {}; return g; };

  // ======================================================================
  // OBJETOS DO TREINO (sólidos)
  // ======================================================================
  const MAT_LEAD = new T.MeshStandardMaterial({ color: 0x3a3c44, roughness: 0.5, metalness: 0.5 }), MAT_ORANGE = new T.MeshStandardMaterial({ color: 0xf07a22, roughness: 0.7 });
  const MAT_ROCK = new T.MeshStandardMaterial({ color: 0x8a8270, roughness: 0.95, flatShading: true }), MAT_WOOD = new T.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.6 }), MAT_CHAIN = new T.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.8, roughness: 0.3 });
  for (const m of [MAT_LEAD, MAT_ORANGE, MAT_ROCK, MAT_WOOD, MAT_CHAIN]) m.userData.keep = true;
  const RING_W = keepG(new T.TorusGeometry(0.13, 0.07, 8, 16));
  // peso de perna: caneleira de chumbo com faixa laranja (~0,26 m)
  V.weight = () => { const g = grp([]); const a = new T.Mesh(RING_W, MAT_LEAD); a.rotation.x = Math.PI / 2; a.scale.set(1, 1, 1.6); const b = new T.Mesh(RING_W, MAT_ORANGE); b.rotation.x = Math.PI / 2; b.scale.set(1.04, 1.04, 0.5); g.add(a); g.add(b); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; };
  V.rock = () => { const g = grp([]); const m = new T.Mesh(keepG(V._rockG || (V._rockG = new T.DodecahedronGeometry(0.3, 0))), MAT_ROCK); m.castShadow = true; g.add(m); return g; };
  // nunchaku: dois bastões e a corrente, origem no meio (~0,6 m)
  V.nunchaku = () => {
    const g = grp([]);
    for (const s of [-1, 1]) { const st = new T.Mesh(CYL, MAT_WOOD); st.scale.set(0.028, 0.3, 0.028); st.rotation.z = Math.PI / 2; st.position.x = s * 0.2; g.add(st); g.userData.parts[s < 0 ? 'stickL' : 'stickR'] = st; }
    const ch = new T.Mesh(CYL, MAT_CHAIN); ch.scale.set(0.008, 0.1, 0.008); ch.rotation.z = Math.PI / 2; g.add(ch);
    return g;
  };
  // faixa branca esticada no eixo +z, comprimento len
  V.bandage = (len = 1) => { const mat = new T.MeshStandardMaterial({ color: 0xece4d0, roughness: 0.9, side: T.DoubleSide }); const g = grp([mat]); const m = new T.Mesh(PLANE, mat); m.rotation.x = Math.PI / 2; m.scale.set(0.07, len, 1); m.position.z = len / 2; g.add(m); g.userData.parts.strip = m; return g; };

  // ======================================================================
  // AR COMPRIMIDO (Sekizō, Shōken, Kuukihou): punho de pressão quase invisível + anéis de choque. Olha para +z.
  // ======================================================================
  V.airBullet = (scale = 1) => {
    const mBody = V.rimMat(0xdff4ff, { core: 0x80a8ff, op: 0.55, pow: 2.6, flow: 9 }), mRing = basic(0xf4fbff, 0.55);
    const g = grp([mBody, mRing]);
    const body = piece('punhoAr', SPH, 1.3 * scale, mBody); body.rotation.y = 0; g.add(body); g.userData.parts.body = body;
    const rings = new T.Group(); for (let i = 0; i < 3; i++) { const r = new T.Mesh(TOR, mRing); r.scale.setScalar((0.35 + i * 0.18) * scale); r.position.z = -i * 0.35 * scale; rings.add(r); } g.add(rings); g.userData.parts.rings = rings;
    return g;
  };
  V.airCannon = (scale = 1) => { const g = V.airBullet(1.6 * scale); return g; };

  // ======================================================================
  // HIRUDORA: cabeça de tigre de ar comprimido branco-azulada (~4 m, origem no centro, olha para +z). parts: jaw, eyes, mane
  // ======================================================================
  V.tiger = () => {
    const mHead = V.rimMat(0xe8f6ff, { core: 0x6a9cff, op: 0.85, pow: 2.0, flow: 6 }), mMane = V.rimMat(0xb8e0ff, { core: 0x3a6aff, op: 0.6, pow: 1.6, flow: 10 }), mEye = basic(0xffffff, 0.95);
    const g = grp([mHead, mMane, mEye]), S = 1.6; // peças no mesmo referencial do Blender: escala única
    const root = new T.Group(); root.scale.setScalar(S); g.add(root);
    const head = nat('tigreCabeca', mHead, SPH, 0.6); root.add(head);
    const mane = nat('tigreJuba', mMane, SPH, 0.7); root.add(mane);
    const jawPivot = new T.Group(); jawPivot.position.set(0, -0.45, 0.2); const jaw = nat('tigreMandibula', mHead, SPH, 0.3); jaw.position.set(0, 0.45, -0.2); jawPivot.add(jaw); root.add(jawPivot);
    const eyes = new T.Group(); for (const s of [-1, 1]) { const e = new T.Mesh(SPH, mEye); e.scale.set(0.2, 0.07, 0.06); e.position.set(s * 0.36, 0.38, 0.82); e.rotation.z = -s * 0.4; eyes.add(e); } root.add(eyes);
    Object.assign(g.userData.parts, { jaw: jawPivot, eyes, mane, head });
    return g;
  };

  // ======================================================================
  // ASA GORIRA: gorila de pressão de ar verde translúcida (~5 m de altura, origem no chão). parts: armL/armR (pivô no ombro), head, eyes
  // ======================================================================
  V.gorilla = () => {
    const mBody = V.rimMat(0xb8ffb0, { core: 0x2ac060, op: 0.75, pow: 1.8, flow: 5 }), mEye = basic(0xf4fff0, 0.95);
    const g = grp([mBody, mEye]), S = 2.3;
    const root = new T.Group(); root.scale.setScalar(S); root.position.y = 0.95 * S + 0.1; g.add(root);
    const body = nat('gorilaCorpo', mBody, SPH, 1); root.add(body);
    for (const s of [-1, 1]) {
      const sh = new T.Group(); sh.position.set(s * 0.95, 0.55, 0.05);
      const arm = nat('gorilaBraco', mBody, SPH, 0.6); arm.position.set(s * 0.12, 0, 0.1); sh.add(arm); root.add(sh);
      g.userData.parts[s < 0 ? 'armL' : 'armR'] = sh; g.userData.parts[s < 0 ? 'foreL' : 'foreR'] = arm;
    }
    const eyes = new T.Group(); for (const s of [-1, 1]) { const e = new T.Mesh(SPH, mEye); e.scale.set(0.12, 0.05, 0.05); e.position.set(s * 0.16, 0.62, 0.6); eyes.add(e); } root.add(eyes);
    g.userData.parts.eyes = eyes; g.userData.parts.head = body;
    return g;
  };
  // ======================================================================
  // ASA KUJAKU: rastro de punho em chamas (o leque de pavão é feito com dezenas deles). ~0,9 × 3,2 m, origem na base, cresce para +y
  // ======================================================================
  V.peacockFeather = () => {
    const mF = V.rimMat(0xffd070, { core: 0xff4a10, op: 0.95, pow: 1.4, flow: 14 }), mC = basic(0xffe0a0, 0.35);
    const g = grp([mF, mC]);
    const tr = piece('rastroPunho', CONE, 3.2, mF); tr.rotation.x = -Math.PI / 2; tr.position.y = 1.6; g.add(tr);
    const core = new T.Mesh(SPH, mC); core.scale.set(0.28, 0.34, 0.28); core.position.y = 3.05; g.add(core);
    g.userData.parts.trail = tr; g.userData.parts.fist = core;
    return g;
  };
  V.fistTrail = V.peacockFeather;

  // ======================================================================
  // DRAGÃO: cabeça ('blood' = vapor de sangue do Yagai, 'leaf' = vento verde com folhas). ~1,6 m, origem na nuca, focinho para +z
  // ======================================================================
  V.dragonHead = (kind = 'leaf', size = 1.6) => {
    const blood = kind === 'blood';
    const mH = V.rimMat(blood ? 0xff5040 : 0xc8ffb0, { core: blood ? 0x8a0008 : 0x1aa040, op: 0.85, pow: 1.7, flow: 8 }), mEye = basic(blood ? 0xffe0a0 : 0xffffff, 0.95);
    const g = grp([mH, mEye]);
    const root = new T.Group(); const S = size / 3.0; root.scale.setScalar(S); g.add(root);
    const head = nat(blood ? 'yagaiCabeca' : 'ventoCabeca', mH, SPH, 1); root.add(head);
    const jawP = new T.Group(); jawP.position.set(0, -0.25, -0.1); const jaw = nat(blood ? 'yagaiMandibula' : 'ventoMandibula', mH, SPH, 0.4); jaw.position.set(0, 0.25, 0.1); jawP.add(jaw); root.add(jawP);
    const hb = (malha(blood ? 'yagaiCabeca' : 'ventoCabeca') || { boundingBox: new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5)) }).boundingBox;
    const eyes = new T.Group(); for (const s of [-1, 1]) { const e = new T.Mesh(SPH, mEye); e.scale.set(0.14, 0.05, 0.07); e.position.set(s * 0.3, 0.3, 0.22); e.rotation.z = -s * 0.35; eyes.add(e); } root.add(eyes);
    Object.assign(g.userData.parts, { jaw: jawP, eyes, head });
    return g;
  };

  // ======================================================================
  // FOLHA (partículas) e LÓTUS (pétalas que abrem no chão, só no impacto)
  // ======================================================================
  V.leaf = () => { const mat = new T.MeshStandardMaterial({ color: 0x5aa83a, roughness: 0.7, side: T.DoubleSide }); const g = grp([mat]); const geo = malha('folha'); const m = new T.Mesh(geo || PLANE, mat); if (geo) { const b = geo.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) || 1; m.scale.setScalar(0.22 / s); } else m.scale.set(0.12, 0.22, 1); g.add(m); g.userData.geo = geo; return g; };
  V.lotus = (size = 3) => {
    const mP = V.rimMat(0xffd8f0, { core: 0xff70b8, op: 0.85, pow: 1.5, flow: 4 });
    const g = grp([mP]); const petals = [];
    for (let i = 0; i < 10; i++) { const pv = new T.Group(); pv.rotation.y = (i / 10) * Math.PI * 2; const p = piece('lotusPetala', SPH, size * 0.42, mP); p.position.z = size * 0.22; pv.add(p); g.add(pv); petals.push(pv); }
    g.userData.parts.petals = petals;
    return g;
  };

  // ======================================================================
  // AURA DOS PORTÕES e vapor (Animação usa): casca verde-azulada (5º–7º), vermelha no 8º
  // ======================================================================
  V.aura = (red) => { const m = V.rimMat(red ? 0xff3020 : 0x7affd0, { core: red ? 0x600000 : 0x0a6a5a, op: 0.6, pow: 2.4, flow: 6 }); const g = grp([m]); const s = new T.Mesh(SPH, m); s.scale.set(1.3, 2.3, 1.1); s.position.y = 1.0; g.add(s); return g; };
  // domo de pressão (explosão do ar comprimido): só a casca de fora, achatado; por dentro some (câmera dentro não estoura de branco)
  V.dome = (col = 0xe0f0ff) => { const m = V.rimMat(col, { core: 0x203050, op: 0.5, pow: 3, flow: 12, side: T.FrontSide }); const g = grp([m]); const s = new T.Mesh(SPH, m); s.scale.set(2, 1.2, 2); g.add(s); return g; };
  V.vapor = (red) => { const m = basic(red ? 0xff4030 : 0xffffff, 0.35, red); const g = grp([m]); const s = new T.Mesh(SPH, m); s.scale.setScalar(0.5); g.add(s); return g; };
  V.sunset = () => { const mS = basic(0xffa040, 0.85, false), mW = basic(0xff6a3a, 0.4, false); const g = grp([mS, mW]); const sun = new T.Mesh(SPH, mS); sun.scale.set(3, 3, 0.2); g.add(sun); for (let i = 0; i < 4; i++) { const w = new T.Mesh(PLANE, mW); w.scale.set(9, 0.12, 1); w.position.y = -1.8 - i * 0.35; g.add(w); } return g; };
})();
