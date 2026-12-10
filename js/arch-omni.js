// Arquétipos do OMNITRIX (key 'omni'): o relógio de transformações alienígenas.
// Cada golpe começa com o tapa no relógio (oForm): brilho verde, a forma muda de cor, de tamanho e ganha partes extras
// (chamas, cristais, braços extras, asas, faixas, parafusos, casca, chifres, anel nuclear...). A forma dura alguns
// segundos e depois o relógio apita vermelho e volta ao Ben. Áreas e tiros acertam TODOS os inimigos na campanha
// (foes = G.umbraFoes). Todo dano passa por G.hit. Partes das formas: poucas malhas, sem sombra, construídas uma vez.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const EL = 'omni';
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const GREEN = 0x3aff6a, RED = 0xff3a3a;

  // ---------- registro da dobra (sem mexer nas tabelas de combat.js) ----------
  if (!G.ELS.includes(EL)) G.ELS.push(EL);
  G.ELN[EL] = 'Omnitrix';
  // medido em lutas IA×IA (2026-12-08): 1.0/1.0/1.3 venceu 7 de 8; 0.8/1.1/1.5 venceu 3 de 10
  G.TEMPO[EL] = 1.0; G.CDMULT[EL] = 1.4; G.GAP[EL] = 0.5; G.DMG[EL] = 0.9; G.DEF[EL] = 1.04; G.SPD[EL] = 7.0;
  // Ben: camiseta branca de listra preta, calça verde-oliva e o relógio no pulso esquerdo (2: Ben 10.000, traje preto e verde)
  G.LOOK.omni = { skin: 0xe8c09a, robe: 0xf2f2ee, trim: 0x1a1a1a, pants: 0x5f6e44, hair: 0x5a3a20, style: 'omni' };
  G.LOOK.omni2 = { skin: 0xd8b08a, robe: 0x161616, trim: 0x3aff6a, pants: 0x161616, hair: 0x3a2414, style: 'omni' };

  // ---------- poses ----------
  const PO = G.POSE;
  PO.oStance = { hips: [0, 0.2, 0], spine: [0.1], chest: [0.05, -0.1, 0], head: [-0.05, -0.1, 0], legL: [-0.35, 0, 0.15], shinL: [0.55], footL: [0.2], legR: [0.25, 0, -0.15], shinR: [0.5], footR: [0.3],
    armL: [-0.9, 0, 0.35], foreL: [-1.4], handL: [0], armR: [-0.4, 0, -0.4], foreR: [-1.5], handR: [0.3] };
  // tapa no relógio: o braço esquerdo cruza o peito e a mão direita bate no mostrador
  PO.oWatch = { hips: [0, 0.1, 0], spine: [0.15], chest: [0.15, 0.25, 0], head: [0.35, 0.15, 0], legL: [-0.3, 0, 0.15], shinL: [0.5], legR: [0.2, 0, -0.15], shinR: [0.45],
    armL: [-1.35, 0, -0.25], foreL: [-1.6], handL: [0], armR: [-1.0, 0, 0.15], foreR: [-1.55], handR: [0.2] };
  PO.oHowl = { spine: [-0.25], chest: [-0.35, 0, 0], head: [-0.8, 0, 0], armL: [-0.4, 0, 1.2], foreL: [-0.4], armR: [-0.4, 0, -1.2], foreR: [-0.4], legL: [-0.2, 0, 0.2], shinL: [0.3], legR: [0.2, 0, -0.2], shinR: [0.3] };
  PO.oFly = { hips: [0.5, 0, 0], spine: [0.35], chest: [0.2], head: [-0.5], armL: [0.5, 0, 0.5], foreL: [-0.2], armR: [0.5, 0, -0.5], foreR: [-0.2], legL: [0.2], shinL: [0.6], legR: [0.35], shinR: [0.7] };
  PO.oCannon = { spine: [0.1], chest: [0.05, 0.4, 0], head: [-0.05, 0.3, 0], armR: [-1.55, 0, -0.05], foreR: [-0.05], handR: [0], armL: [-1.2, 0, 0.3], foreL: [-1.3], legL: [-0.35, 0, 0.15], shinL: [0.4], legR: [0.3, 0, -0.15], shinR: [0.4] };
  PO.oClap = { spine: [0.25], chest: [0.2, 0, 0], head: [0.1], armL: [-1.5, 0, -0.1], foreL: [-0.2], armR: [-1.5, 0, 0.1], foreR: [-0.2], legL: [-0.4, 0, 0.2], shinL: [0.6], legR: [0.3, 0, -0.2], shinR: [0.6] };
  PO.oCross = { spine: [0.05], chest: [0.05, 0, 0], head: [0], armL: [-1.5, 0, -0.55], foreL: [-0.9], armR: [-1.5, 0, 0.55], foreR: [-0.9], legL: [-0.3, 0, 0.18], shinL: [0.35], legR: [0.25, 0, -0.18], shinR: [0.35] };
  PO.oStomp = { spine: [-0.1], chest: [-0.1, 0, 0], head: [0.1], armL: [-0.6, 0, 0.9], foreL: [-0.6], armR: [-0.6, 0, -0.9], foreR: [-0.6], legL: [0, 0, 0.1], shinL: [0.1], legR: [-1.5, 0, -0.1], shinR: [1.3], footR: [0.2] };
  PO.oCosmic = { spine: [-0.15], chest: [-0.2, 0, 0], head: [-0.3], armL: [-2.2, 0, 0.7], foreL: [-0.1], armR: [-2.2, 0, -0.7], foreR: [-0.1], legL: [0, 0, 0.12], legR: [0, 0, -0.12] };

  // ---------- geometria: juntar várias peças numa malha (uma chamada de desenho) ----------
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  function merge(items) {
    const pos = [], nor = [];
    for (const [g, m] of items) {
      const h = (g.index ? g.toNonIndexed() : g.clone()); h.applyMatrix4(m);
      if (!h.attributes.normal) h.computeVertexNormals();
      pos.push(...h.attributes.position.array); nor.push(...h.attributes.normal.array); h.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.computeBoundingSphere(); return keep(out);
  }
  const cone = (r, h, s = 6) => { const g = new T.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return g; };
  const cyl = (r0, r1, h, s = 8) => new T.CylinderGeometry(r0, r1, h, s);
  const sph = (r, a = 10, b = 7) => new T.SphereGeometry(r, a, b);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const oct = (r) => new T.OctahedronGeometry(r, 0);

  const std = (color, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, o)); m.userData.keep = true; return m; };
  const add = (color, opacity = 0.8) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.keep = true; return m; };
  const MAT = {
    badge: std(0x101010, { emissive: GREEN, emissiveIntensity: 1.2, roughness: 0.3 }),
    flame: add(0xff7a1a, 0.75), flameCore: add(0xffe27a, 0.9),
    visor: std(0x0a1a3a, { emissive: 0x1a4aff, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.5 }), xtail: std(0x101820, { roughness: 0.5 }),
    crystal: std(0x6af0d0, { emissive: 0x0a5a48, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.3, flatShading: true }),
    red: std(0xc8382a, { roughness: 0.7 }),
    fur: std(0x4a5a7a, { roughness: 1 }), fang: std(0xf0f0e8, { roughness: 0.4 }),
    band: std(0xd8c89a, { roughness: 1 }), bandDark: std(0x8a7a5a, { roughness: 1 }),
    metal: std(0x8a8a94, { roughness: 0.35, metalness: 0.8 }), coil: std(0x6a5030, { emissive: 0xffe27a, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.6 }),
    wing: new T.MeshStandardMaterial({ color: 0xbfe87a, transparent: true, opacity: 0.55, side: T.DoubleSide, roughness: 0.3, depthWrite: false }), eyestalk: std(0x8aa82a), goo: std(0x9acd2a, { emissive: 0x3a5a00, emissiveIntensity: 0.4, roughness: 0.2, transparent: true, opacity: 0.85 }),
    circuit: add(GREEN, 0.9), techBody: std(0x141414, { roughness: 0.3, metalness: 0.6 }),
    shell: std(0xf2c41a, { roughness: 0.35, metalness: 0.2 }), shellIn: std(0xf2ecd8, { roughness: 0.6 }),
    horn: std(0xf4f4f4, { emissive: 0x7ae0ff, emissiveIntensity: 0.15, roughness: 0.3 }), stars: add(0xffffff, 0.95),
    atom: std(0xe8ece8, { roughness: 0.4, metalness: 0.4 }), halo: add(GREEN, 0.7),
    watch: std(0x111111, { roughness: 0.4, metalness: 0.4 }),
    // formas novas
    wisp: add(0xcfd8ff, 0.45), chain: std(0x2a2a36, { roughness: 0.5, metalness: 0.6 }),
    petal: std(0xd8402a, { roughness: 0.6 }), vine: std(0x3a7a2a, { roughness: 0.8 }), leaf: std(0x6ab83a, { roughness: 0.7, side: T.DoubleSide }),
    ditto: std(0xf2f2f2, { roughness: 0.5 }), greyHead: std(0x8a9a8a, { roughness: 0.7 }), blackEye: std(0x0a0a0a, { roughness: 0.15, metalness: 0.2 }),
    fin: std(0x2a3a8a, { roughness: 0.4 }), wbWhite: std(0xf0f0f0, { roughness: 0.5 }),
    tent: std(0x3a6a2a, { roughness: 0.6 }), belly: std(0xd8c87a, { roughness: 0.6 }),
    rockS: std(0x8a7458, { roughness: 0.95, flatShading: true }), seed: std(0x7a5a2a, { roughness: 0.7 }),
    mana: add(0xff5ad8, 0.55), manaIn: add(0xffe0f6, 0.9), tankC: add(GREEN, 0.85),
  };
  MAT.wing.userData.keep = true;

  // ---------- as formas ----------
  // col: cores do corpo (skin, robe, trim, pants, hair, eye); s: tamanho; armor: dano recebido a menos; spd: velocidade
  const FORM = {
    ben: { n: 'Ben', s: 1 },
    heat: { n: 'CHAMA', s: 1.05, col: [0x3a2420, 0x5a2a18, 0xff8a20, 0x3a2018, 0xffb020, 0xfff080], glow: 0xff8a2a },
    xlr8: { n: 'XLR8', s: 0.94, col: [0x1a2a5a, 0x101820, 0x3aa0ff, 0x101820, 0x101820, GREEN], glow: 0x3aa0ff, spd: 1.35 },
    diamond: { n: 'DIAMANTE', s: 1.12, col: [0x5ae8c0, 0x1a2a2a, GREEN, 0x1a2a2a, 0x5ae8c0, GREEN], glow: 0x6af0d0, armor: 0.2 },
    four: { n: 'QUATRO BRAÇOS', s: 1.35, col: [0xc8382a, 0x1a1a1a, 0xf0f0f0, 0x1a1a1a, 0x1a1a1a, 0xffd84a], glow: 0xff5a3a, armor: 0.12 },
    wolf: { n: 'LOBISOMEM', s: 1.15, col: [0x6a7a9a, 0x2a2a3a, GREEN, 0x2a2a3a, 0x4a5a7a, GREEN], glow: 0x9ad0ff },
    mummy: { n: 'MÚMIA', s: 1.05, col: [0xd8c89a, 0xd0c090, 0xb8a878, 0xd0c090, 0xd8c89a, GREEN], glow: 0xe8dcae },
    frank: { n: 'FRANKENSTRIKE', s: 1.3, col: [0x5a8a5a, 0x2a2a30, 0x8a8a94, 0x2a2a30, 0x1a1a1a, 0xfff27a], glow: 0xfff27a, armor: 0.08 },
    bug: { n: 'INSECTÓIDE', s: 0.92, col: [0x8aa82a, 0x3a4a1a, 0xd8d020, 0x3a4a1a, 0x8aa82a, GREEN], glow: 0xb8e83a, spd: 1.15 },
    tech: { n: 'ULTRA-T', s: 1.0, col: [0x141414, 0x141414, GREEN, 0x141414, 0x141414, GREEN], glow: GREEN },
    ball: { n: 'BALA DE CANHÃO', s: 1.25, col: [0xf2ecd8, 0xf2c41a, 0x2a2a2a, 0x2a2a2a, 0xf2c41a, 0x2a2a2a], glow: 0xf2c41a, armor: 0.22 },
    alien: { n: 'ALIEN X', s: 1.12, col: [0x08080e, 0x08080e, 0xf4f4f4, 0x08080e, 0xf4f4f4, 0x7ae0ff], glow: 0xe8f4ff },
    atom: { n: 'ATÔMICO X', s: 1.25, col: [0xe8ece8, 0x2a8a3a, 0xffd84a, 0xe8ece8, 0x2a8a3a, GREEN], glow: GREEN, armor: 0.1 },
    // fade: corpo translúcido; small: hitbox menor (G.bodyDist soma isso); spd: velocidade
    ghost: { n: 'FANTASMÁTICO', s: 1.05, col: [0xdcdce6, 0x2a2a36, 0x101010, 0x2a2a36, 0xdcdce6, GREEN], glow: 0xcfd8ff, fade: 0.5 },
    vine: { n: 'CIPÓ SELVAGEM', s: 1.15, col: [0x3a7a2a, 0x2a4a1a, 0x8ac43a, 0x2a4a1a, 0xd8402a, 0xffe27a], glow: 0x8ac43a },
    ditto: { n: 'IDEM', s: 0.78, col: [0xf2f2f2, 0x1a1a1a, 0xf2f2f2, 0x1a1a1a, 0xf2f2f2, GREEN], glow: 0xffffff },
    grey: { n: 'MASSA CINZENTA', s: 0.42, col: [0x8a9a8a, 0x5a6a5a, 0x2a2a2a, 0x5a6a5a, 0x8a9a8a, 0x0a0a0a], glow: 0x9ad0b0, spd: 1.6, small: 0.4 },
    waybig: { n: 'GIGANTE', s: 2.6, col: [0xd83a2a, 0xf0f0f0, 0x1a1a1a, 0xd83a2a, 0x2a3a8a, 0xffe27a], glow: 0x7ae0ff, armor: 0.3 },
    upchuck: { n: 'GLUTÃO', s: 0.85, col: [0x4a7a3a, 0x2a3a2a, 0xd8c040, 0x2a3a2a, 0x4a7a3a, 0x8ad8ff], glow: 0xb8e83a },
  };
  G.OMNI_FORMS = FORM;

  // peças de cada forma: [osso, geometria, material, nome] (geometrias juntadas e compartilhadas por todos)
  let PARTS = null;
  function partDefs() {
    if (PARTS) return PARTS;
    const P = (PARTS = {});
    const badge = merge([[cyl(0.055, 0.055, 0.02, 14), M4(0, 0.16, 0.165, Math.PI / 2)]]);
    P.heat = [['head', merge([[cone(0.15, 0.42, 7), M4(0, 0.17, -0.02, -0.25)], [cone(0.07, 0.25, 5), M4(0.09, 0.12, 0, -0.2, 0, -0.5)], [cone(0.07, 0.25, 5), M4(-0.09, 0.12, 0, -0.2, 0, 0.5)]]), MAT.flame, 'flame'],
      ['head', merge([[cone(0.08, 0.28, 6), M4(0, 0.2, -0.01, -0.2)]]), MAT.flameCore, 'flame'],
      ['chest', merge([[cone(0.06, 0.22, 5), M4(0.26, 0.24, 0, 0, 0, -0.3)], [cone(0.06, 0.22, 5), M4(-0.26, 0.24, 0, 0, 0, 0.3)]]), MAT.flame, 'flame']];
    P.xlr8 = [['head', merge([[sph(0.16, 12, 8), M4(0, 0.12, -0.02, 0, 0, 0, 1, 1.05, 1.35)]]), MAT.visor],
      ['hips', merge([[cone(0.08, 0.7, 6), M4(0, 0, -0.15, -2.2)], [box(0.3, 0.04, 0.12), M4(0, 0.02, -0.75, 0.3)]]), MAT.xtail, 'tail']];
    P.diamond = [['head', merge([[oct(0.16), M4(0, 0.25, 0, 0, 0, 0, 0.8, 1.7, 0.8)], [oct(0.08), M4(0.12, 0.18, 0, 0, 0, -0.5, 0.7, 1.6, 0.7)], [oct(0.08), M4(-0.12, 0.18, 0, 0, 0, 0.5, 0.7, 1.6, 0.7)]]), MAT.crystal],
      ['chest', merge([[oct(0.12), M4(0.27, 0.3, -0.02, 0, 0, -0.6, 0.7, 1.9, 0.7)], [oct(0.12), M4(-0.27, 0.3, -0.02, 0, 0, 0.6, 0.7, 1.9, 0.7)], [oct(0.1), M4(0.08, 0.2, -0.18, -0.8, 0, -0.2, 0.7, 2, 0.7)], [oct(0.1), M4(-0.08, 0.2, -0.18, -0.8, 0, 0.2, 0.7, 2, 0.7)]]), MAT.crystal]];
    // Quatro Braços: o par de baixo sai do peito e mexe sozinho
    const lowArm = (s) => merge([[cyl(0.065, 0.055, 0.32, 8), M4(0, -0.16, 0)], [sph(0.065, 8, 6), M4(0, 0, 0)], [cyl(0.055, 0.05, 0.28, 8), M4(0, -0.44, 0.08, -0.4)], [sph(0.075, 8, 6), M4(0, -0.6, 0.15)]]);
    P.four = [['chest', lowArm(1), MAT.red, 'armL', M4(0.22, 0.02, 0, 0, 0, 0.35)], ['chest', lowArm(-1), MAT.red, 'armR', M4(-0.22, 0.02, 0, 0, 0, -0.35)]];
    P.wolf = [['head', merge([[box(0.12, 0.09, 0.2), M4(0, 0.07, 0.17)], [cone(0.05, 0.18, 4), M4(0.08, 0.2, -0.02, -0.2, 0, -0.25)], [cone(0.05, 0.18, 4), M4(-0.08, 0.2, -0.02, -0.2, 0, 0.25)]]), MAT.fur],
      ['chest', merge([[cone(0.2, 0.3, 7), M4(0, 0.28, -0.06, 0, 0, 0, 1.3, 1, 1)]]), MAT.fur]];
    P.mummy = [['chest', merge([[box(0.05, 0.4, 0.015), M4(0.12, -0.05, -0.17, 0.2, 0, 0.1)], [box(0.05, 0.5, 0.015), M4(-0.05, -0.1, -0.18, 0.25, 0, -0.08)], [box(0.42, 0.04, 0.33), M4(0, 0.05, 0, 0, 0, 0.25)], [box(0.42, 0.04, 0.33), M4(0, 0.2, 0, 0, 0, -0.3)]]), MAT.bandDark],
      ['head', merge([[box(0.3, 0.035, 0.3), M4(0, 0.12, 0, 0, 0, 0.3)], [box(0.3, 0.035, 0.3), M4(0, 0.05, 0, 0, 0, -0.2)], [box(0.04, 0.3, 0.012), M4(0.06, 0, -0.15, 0.25)]]), MAT.bandDark]];
    P.frank = [['neck', merge([[cyl(0.025, 0.025, 0.36, 8), M4(0, 0.02, 0, 0, 0, Math.PI / 2)], [cyl(0.04, 0.04, 0.04, 8), M4(0.18, 0.02, 0, 0, 0, Math.PI / 2)], [cyl(0.04, 0.04, 0.04, 8), M4(-0.18, 0.02, 0, 0, 0, Math.PI / 2)]]), MAT.metal],
      ['chest', merge([[cyl(0.04, 0.05, 0.5, 8), M4(0.1, 0.35, -0.2, -0.2)], [cyl(0.04, 0.05, 0.5, 8), M4(-0.1, 0.35, -0.2, -0.2)], [sph(0.06, 8, 6), M4(0.1, 0.6, -0.25)], [sph(0.06, 8, 6), M4(-0.1, 0.6, -0.25)]]), MAT.coil],
      ['head', merge([[box(0.27, 0.06, 0.25), M4(0, 0.24, 0)]]), MAT.metal]];
    P.bug = [['chest', merge([[box(0.5, 0.01, 0.2), M4(0.3, 0.2, -0.2, 0, 0.3, -0.35)], [box(0.5, 0.01, 0.2), M4(-0.3, 0.2, -0.2, 0, -0.3, 0.35)], [box(0.42, 0.01, 0.15), M4(0.26, 0.05, -0.2, 0, 0.2, -0.65)], [box(0.42, 0.01, 0.15), M4(-0.26, 0.05, -0.2, 0, -0.2, 0.65)]]), MAT.wing, 'wings'],
      ['head', merge([[cyl(0.015, 0.02, 0.2, 6), M4(0.06, 0.22, 0.04, 0.3, 0, -0.35)], [cyl(0.015, 0.02, 0.2, 6), M4(-0.06, 0.22, 0.04, 0.3, 0, 0.35)], [sph(0.04, 8, 6), M4(0.1, 0.31, 0.08)], [sph(0.04, 8, 6), M4(-0.1, 0.31, 0.08)]]), MAT.eyestalk]];
    P.tech = [['chest', merge([[box(0.02, 0.36, 0.33), M4(0.09, 0.12, 0, 0, 0, 0.15)], [box(0.02, 0.36, 0.33), M4(-0.09, 0.12, 0, 0, 0, -0.15)], [box(0.42, 0.02, 0.34), M4(0, 0.02, 0)]]), MAT.circuit],
      ['head', merge([[new T.TorusGeometry(0.06, 0.018, 6, 16), M4(0, 0.12, 0.13)], [sph(0.045, 10, 6), M4(0, 0.12, 0.12)]]), MAT.circuit],
      ['foreR', merge([[cyl(0.09, 0.11, 0.42, 10), M4(0, -0.25, 0)], [new T.TorusGeometry(0.1, 0.02, 6, 14), M4(0, -0.47, 0, Math.PI / 2)]]), MAT.techBody, 'cannon']];
    P.ball = [['chest', merge([[sph(0.32, 14, 8, ), M4(0, 0.1, -0.12, 0, 0, 0, 1.05, 1.15, 0.8)]]), MAT.shell],
      ['root', merge([[sph(0.82, 16, 10), M4(0, 0, 0)]]), MAT.shell, 'roll']];
    const st = []; for (let i = 0; i < 22; i++) { const a = i * 2.39, y = -0.12 + (i % 7) * 0.07; st.push([oct(0.012 + (i % 3) * 0.006), M4(Math.sin(a) * 0.19, y, Math.cos(a) * 0.15)]); }
    P.alien = [['head', merge([[cone(0.045, 0.32, 6), M4(0.09, 0.2, 0, -0.1, 0, -0.35)], [cone(0.045, 0.32, 6), M4(-0.09, 0.2, 0, -0.1, 0, 0.35)]]), MAT.horn],
      ['chest', merge(st), MAT.stars, 'stars']];
    P.atom = [['chest', merge([[new T.TorusGeometry(0.42, 0.035, 6, 32), M4(0, 0.25, -0.28)]]), MAT.halo, 'halo'],
      ['chest', merge([[cone(0.08, 0.3, 5), M4(0.3, 0.3, 0, 0, 0, -0.5)], [cone(0.08, 0.3, 5), M4(-0.3, 0.3, 0, 0, 0, 0.5)], [oct(0.1), M4(0, 0.15, 0.17, 0, 0, 0, 1, 1.4, 0.6)]]), MAT.atom],
      ['head', merge([[cone(0.06, 0.22, 5), M4(0, 0.23, 0.02, -0.3)]]), MAT.atom]];
    // Fantasmático: cauda de névoa no lugar das pernas e correntes no peito
    P.ghost = [['hips', merge([[cone(0.24, 0.7, 7), M4(0, 0.05, 0, Math.PI)]]), MAT.wisp, 'wisp'],
      ['chest', merge([[new T.TorusGeometry(0.2, 0.02, 5, 14), M4(0, 0.18, 0, Math.PI / 2 - 0.4, 0, 0, 1.1, 0.85, 1)], [new T.TorusGeometry(0.2, 0.02, 5, 14), M4(0, 0.05, 0, Math.PI / 2 + 0.4, 0, 0, 1.1, 0.85, 1)]]), MAT.chain]];
    // Cipó Selvagem: botão de flor na cabeça e cipós saindo dos braços
    const pet = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; pet.push([cone(0.07, 0.24, 5), M4(Math.sin(a) * 0.08, 0.15, Math.cos(a) * 0.08, Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9)]); }
    P.vine = [['head', merge(pet), MAT.petal],
      ['foreR', merge([[cyl(0.025, 0.015, 0.55, 5), M4(0.02, -0.5, 0.05, 0.3)], [box(0.1, 0.01, 0.06), M4(0.06, -0.45, 0.08, 0, 0, 0.5)]]), MAT.vine, 'vineR'],
      ['foreL', merge([[cyl(0.025, 0.015, 0.55, 5), M4(-0.02, -0.5, 0.05, 0.3)], [box(0.1, 0.01, 0.06), M4(-0.06, -0.45, 0.08, 0, 0, -0.5)]]), MAT.vine, 'vineR']];
    P.ditto = [['head', merge([[cone(0.05, 0.22, 5), M4(0, 0.2, 0, -0.3)], [cone(0.04, 0.18, 5), M4(0.08, 0.17, 0, -0.2, 0, -0.6)], [cone(0.04, 0.18, 5), M4(-0.08, 0.17, 0, -0.2, 0, 0.6)]]), MAT.ditto]];
    // Massa Cinzenta: cabeça grande de sapo e olhões pretos
    P.grey = [['head', merge([[sph(0.17, 12, 8), M4(0, 0.1, 0, 0, 0, 0, 1.2, 0.95, 1.15)]]), MAT.greyHead],
      ['head', merge([[sph(0.07, 10, 6), M4(0.09, 0.14, 0.15, 0, 0, 0, 1, 1.15, 0.6)], [sph(0.07, 10, 6), M4(-0.09, 0.14, 0.15, 0, 0, 0, 1, 1.15, 0.6)]]), MAT.blackEye]];
    // Gigante: crista e barbatanas azuis
    P.waybig = [['head', merge([[box(0.04, 0.32, 0.36), M4(0, 0.26, -0.03, 0.15)], [cone(0.06, 0.22, 4), M4(0.13, 0.12, 0, 0, 0, -1.2)], [cone(0.06, 0.22, 4), M4(-0.13, 0.12, 0, 0, 0, 1.2)]]), MAT.fin],
      ['chest', merge([[box(0.05, 0.3, 0.26), M4(0.27, 0.33, -0.02, 0, 0, -0.5)], [box(0.05, 0.3, 0.26), M4(-0.27, 0.33, -0.02, 0, 0, 0.5)]]), MAT.fin]];
    // Glutão: tentáculos no queixo e barrigão
    const tn = []; for (let i = 0; i < 4; i++) tn.push([cyl(0.022, 0.012, 0.3, 5), M4(-0.09 + i * 0.06, -0.08, 0.1, 0.35, 0, (i - 1.5) * 0.25)]);
    P.upchuck = [['head', merge(tn), MAT.tent, 'tent'], ['chest', merge([[sph(0.22, 12, 8), M4(0, -0.05, 0.06, 0, 0, 0, 1.15, 1, 1)]]), MAT.belly]];
    // Ultra-T fundido a um tanque (só aparece na suprema)
    P.tech.push(['root', merge([[box(1.5, 0.6, 2.3), M4(0, 0.5, 0.1)], [box(0.36, 0.55, 2.6), M4(0.86, 0.3, 0.1)], [box(0.36, 0.55, 2.6), M4(-0.86, 0.3, 0.1)], [box(0.95, 0.42, 1.05), M4(0, 1.0, -0.05)], [cyl(0.11, 0.13, 1.7, 8), M4(0, 1.05, 1.25, Math.PI / 2)]]), MAT.techBody, 'tank'],
      ['root', merge([[box(1.52, 0.04, 0.05), M4(0, 0.82, 0.9)], [box(1.52, 0.04, 0.05), M4(0, 0.82, -0.7)], [box(0.05, 0.04, 2.3), M4(0, 0.82, 0.1)], [new T.TorusGeometry(0.14, 0.03, 5, 12), M4(0, 1.05, 2.1)]]), MAT.tankC, 'tank']);
    P._badge = badge;
    return P;
  }
  // monta as peças da forma no boneco (uma vez por lutador)
  function partsOf(c, k) {
    const om = c._omP || (c._omP = {});
    if (om[k]) return om[k];
    const list = [];
    const D = partDefs();
    if (k !== 'ben') {
      const b = new T.Mesh(D._badge, MAT.badge); b.visible = false; b.userData.omPart = true; c.rig.j.chest.add(b); list.push(b);
      for (const [bone, g, m, tag, mtx] of D[k] || []) {
        const mesh = new T.Mesh(g, m); mesh.visible = false; mesh.userData.tag = tag; mesh.userData.omPart = true;
        if (mtx) { mesh.applyMatrix4(mtx); mesh.userData.r0 = mesh.rotation.clone(); }
        (bone === 'root' ? c.rig.root : c.rig.j[bone]).add(mesh); list.push(mesh);
        if (tag === 'roll') mesh.position.y = 0.95;
      }
    }
    om[k] = list;
    return list;
  }

  // ---------- relógio no pulso do Ben (também quando a roupa é a antiga) ----------
  function watchOn(c) {
    if (c._omWatch || c.rig.omWatch || !c.rig.j.foreL) return; // a roupa do Ben já traz o relógio
    const g = merge([[cyl(0.065, 0.065, 0.07, 12), M4(0, -0.22, 0)]]);
    const w = new T.Mesh(g, MAT.watch); c.rig.j.foreL.add(w);
    const face = new T.Mesh(merge([[cyl(0.045, 0.045, 0.02, 12), M4(0.07, -0.22, 0, 0, 0, Math.PI / 2)]]), MAT.badge); c.rig.j.foreL.add(face);
    c._omWatch = { w, face };
  }

  // ---------- trocar de forma ----------
  const MATKEYS = [['skin', 0], ['robe', 1], ['c_robe', 1], ['trim', 2], ['c_trim', 2], ['pants', 3], ['c_pants', 3], ['shorts', 3], ['c_hair', 4]];
  function setColors(c, k) {
    const r = c.rig, F = FORM[k];
    const orig = c._omOrig || (c._omOrig = (() => {
      const o = {}; for (const [mk] of MATKEYS) if (r.mats[mk]) o[mk] = r.mats[mk].color.getHex();
      if (r.hairM) o._hair = r.hairM.color.getHex(); if (r.clothMats && r.clothMats.hair) o._chair = r.clothMats.hair.color.getHex();
      if (r.eyeMats) o._eye = r.eyeMats[1].color.getHex();
      return o;
    })());
    // no modo leve os materiais do boneco viram cópias Lambert (G.lowOf): pinta as duas
    const paint = (m, hex) => { m.color.setHex(hex); const l = G.Q && G.Q.low && G.lowOf ? G.lowOf(m) : null; if (l && l !== m) l.color.setHex(hex); };
    for (const [mk, i] of MATKEYS) if (r.mats[mk] && orig[mk] != null) paint(r.mats[mk], F.col ? F.col[i] : orig[mk]);
    if (r.hairM) paint(r.hairM, F.col ? F.col[4] : orig._hair);
    if (r.clothMats && r.clothMats.hair) paint(r.clothMats.hair, F.col ? F.col[4] : orig._chair);
    if (r.eyeMats) {
      const e = r.eyeMats[1]; paint(e, F.col ? F.col[5] : orig._eye);
      for (const m of [e, G.Q && G.Q.low && G.lowOf ? G.lowOf(e) : null]) if (m && m.emissive) { m.emissive.setHex(F.col ? F.col[5] : 0); m.emissiveIntensity = F.col ? 0.8 : 0; }
    }
  }
  function showParts(c, k, v) { for (const m of partsOf(c, k)) m.visible = v && m.userData.tag !== 'roll' && m.userData.tag !== 'tank'; }
  // corpo translúcido (Fantasmático): só os materiais do boneco; as peças das formas (aditivas, compartilhadas) ficam de fora
  function fadeRig(c, a) {
    const tr = a < 0.99; if (!tr && !c._omFaded) return; c._omFaded = tr;
    c.rig.root.traverse((o) => {
      if (!o.material || o.userData.omPart) return;
      for (const mm of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mm.userData && mm.userData.keep) continue;
        if (mm.transparent !== tr) { mm.transparent = tr; mm.needsUpdate = true; }
        mm.opacity = tr ? a : 1; mm.depthWrite = !tr;
      }
    });
  }
  const formFade = (c) => (c._omFadeUntil > G.W.time ? c._omFadeA : (FORM[G.omniFormOf(c)] || {}).fade || 1);
  function watchFx(c, col = GREEN, big = true) {
    const hp = c.rig.jointPos('handL');
    FX.flash(hp, col, big ? 1.6 : 0.9, 0.2);
    if (!big) return;
    const p = c.pos.clone();
    FX.flash(p.clone().setY(p.y + 1.1), col, 3.2, 0.28);
    FX.ring(p.clone().setY(0.08), 0.3, 2.6, 0.4, { color: col, alpha: 0.7 });
    FX.glow(p.clone().setY(p.y + 1), low() ? 8 : 18, { color: col, speed: 4, size: 0.18 });
    // coluna de luz verde subindo pelo corpo
    const g = new T.Group(); const m = new T.Mesh(COL, MAT.colG); g.add(m); g.position.copy(p);
    FX.temp(g, 0.35, (e, k) => { m.scale.set(0.9 - k * 0.5, 2.6 + k * 1.5, 0.9 - k * 0.5); m.material.opacity = 0.5 * (1 - k); });
  }
  const COL = keep(new T.CylinderGeometry(1, 1, 1, 16, 1, true)); COL.translate(0, 0.5, 0);
  MAT.colG = add(GREEN, 0.5);

  // vira a forma k por dur segundos (dur 0 = só o golpe)
  function transform(c, k, dur = 6) {
    if (!c || !c.rig || !FORM[k]) return;
    watchOn(c);
    const om = c._om || (c._om = { k: 'ben', t: 0, s0: 1, sc: 1 });
    const same = om.k === k;
    if (!same) {
      if (om.k === 'ben') om.s0 = c.rig.root.scale.x || 1;
      if (om.k !== 'ben') showParts(c, om.k, false);
      om.k = k; setColors(c, k); showParts(c, k, true); fadeRig(c, formFade(c));
      watchFx(c, GREEN, true);
      G.SFX.play('chosen', 0.45); G.SFX.play('zap', 0.35);
      FX.text(c.pos.clone().setY(c.pos.y + 2.5), FORM[k].n + '!', 'omni');
    } else {
      watchFx(c, GREEN, false);
      om.streak = (om.streak || 0) + 1;
      if (om.streak === 2) FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'DOMÍNIO', 'omni');
      c.addBuff('power', 3, { val: 0.1 });
    }
    if (!same) om.streak = 0;
    om.t = Math.max(om.t, dur);
    if (!c.buffs.omniForm) c.buffs.omniForm = { t: 9999, tick: formTick, end: (f) => revert(f, false) };
  }
  function revert(c, beep) {
    const om = c._om; if (!om || om.k === 'ben') return;
    showParts(c, om.k, false);
    om.k = 'ben'; om.t = 0; om.streak = 0;
    setColors(c, 'ben'); fadeRig(c, 1);
    c.rig.root.scale.setScalar(om.s0 || 1);
    if (beep) { watchFx(c, RED, true); G.SFX.play('ui', 0.6); FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'tempo esgotado', 'miss'); }
  }
  G.omniForm = transform; G.omniRevert = revert;
  G.omniFormOf = (c) => (c && c._om ? c._om.k : 'ben');

  function formTick(c, dt, b) {
    b.t = 9999;
    const om = c._om; if (!om || om.k === 'ben') return;
    const F = FORM[om.k];
    if (!c.buffs.omMaster) om.t -= dt;
    if (om.t <= 0 && c.state !== 'move') { revert(c, true); delete c.buffs.omniForm; return; }
    // tamanho
    const want = (om.s0 || 1) * F.s, s = c.rig.root.scale.x;
    if (Math.abs(s - want) > 0.002) c.rig.root.scale.setScalar(G.damp(s, want, 14, dt));
    // velocidade (XLR8, inseto)
    if (F.spd) c.buffs.speed = { t: 0.2, mult: F.spd };
    // peças vivas
    const tm = G.W.time;
    for (const m of c._omP[om.k] || []) {
      const tag = m.userData.tag;
      if (tag === 'flame') { const f = 1 + Math.sin(tm * 31 + m.id) * 0.12 + Math.random() * 0.08; m.scale.set(f, 1 + (f - 1) * 2, f); }
      else if (tag === 'wings') m.rotation.y = Math.sin(tm * 40) * 0.25;
      else if (tag === 'halo') m.rotation.z = tm * 2.5;
      else if (tag === 'stars') m.material.opacity = 0.75 + Math.sin(tm * 7) * 0.2;
      else if (tag === 'tail') m.rotation.y = Math.sin(tm * 6) * 0.25;
      else if (tag === 'wisp') { m.rotation.y = tm * 3; m.scale.set(1, 1 + Math.sin(tm * 5) * 0.12, 1); }
      else if (tag === 'tent' || tag === 'vineR') m.rotation.x = Math.sin(tm * 4 + m.id) * 0.25;
      else if (tag === 'tank') m.visible = c._omTankUntil > tm;
      else if ((tag === 'armL' || tag === 'armR') && m.userData.r0) { const sg = tag === 'armL' ? 1 : -1, mv = c.state === 'move' ? Math.sin(tm * 22) * 0.9 : Math.sin(tm * 3) * 0.15; m.rotation.x = m.userData.r0.x + mv * sg - (c.state === 'move' ? 0.6 : 0); }
    }
    // translúcido: reaplica de tempos em tempos (o modo leve troca os materiais por cópias)
    const fa = formFade(c);
    if (fa < 0.99 || c._omFaded) { if ((c._omFT = (c._omFT || 0) - dt) <= 0 || (fa >= 0.99) !== !c._omFaded) { c._omFT = 0.4; fadeRig(c, fa); } }
    if (om.k === 'ghost' && Math.random() < (low() ? 0.1 : 0.3)) FX.glow(c.pos.clone().setY(c.pos.y + G.rand(0.3, 1.6)), 1, { color: 0xcfd8ff, speed: 0.6, size: 0.2 });
    if (om.k === 'ball') { const on = !!(c.dash || c.onLand || c._omRollUntil > tm); for (const m of c._omP.ball) if (m.userData.tag === 'roll') m.visible = on; }
    if (om.k === 'heat' && Math.random() < (low() ? 0.15 : 0.35)) FX.flame(c.pos.clone().setY(c.pos.y + G.rand(0.6, 1.9) * F.s), 1, { spread: 0.3, size: 0.3 });
    if (om.k === 'atom' && Math.random() < (low() ? 0.08 : 0.2)) FX.glow(c.pos.clone().setY(c.pos.y + G.rand(0.4, 2)), 1, { color: GREEN, speed: 1, size: 0.16 });
    if (om.k === 'frank' && Math.random() < 0.05 && G.voltBoltFx) { const a = c.rig.jointPos('chest'); G.voltBoltFx(a.clone().add(G.v3(0.15, 0.5, -0.2)), a.clone().add(G.v3(-0.15, 0.5, -0.2)), { w: 0.02, life: 0.1, yel: true }); }
    if (om.t < 1.2 && om.t > 0 && Math.floor(om.t * 6) !== Math.floor((om.t + dt) * 6)) FX.flash(c.rig.jointPos('handL'), RED, 0.6, 0.12); // relógio piscando: vai voltar
  }
  function rollVis(c, v) { const l = c._omP && c._omP.ball; if (!l) return; for (const m of l) if (m.userData.tag === 'roll') m.visible = v; }

  // ---------- dano ----------
  // forma ativa: menos dano recebido (Diamante, Quatro Braços, Bala de Canhão...), casca blindada e controle mestre
  const prevHit = G.hit;
  G.hit = (tgt, o) => {
    if (tgt && tgt._om && o && o.src !== tgt) {
      let k = 1;
      const F = FORM[tgt._om.k]; if (F && F.armor) k *= 1 - F.armor;
      if (tgt.buffs && tgt.buffs.omArmor) k *= 1 - tgt.buffs.omArmor.val;
      if (k < 1) o = Object.assign({}, o, { dmg: (o.dmg || 0) * k });
    }
    if (o && o.src && o.src.buffs && o.src.buffs.omMaster && o.src !== tgt) o = Object.assign({}, o, { dmg: (o.dmg || 0) * 1.25 });
    if (tgt && tgt.buffs && tgt.buffs.omWeak && o && o.src !== tgt) o = Object.assign({}, o, { dmg: (o.dmg || 0) * 1.2 }); // ponto fraco (Massa Cinzenta)
    return prevHit(tgt, o);
  };
  // Massa Cinzenta: corpo pequeno, mais difícil de acertar
  const prevBD = G.bodyDist;
  G.bodyDist = (f, p) => { const d = prevBD(f, p); const F = f && f._om && FORM[f._om.k]; return F && F.small ? d + F.small : d; };
  function hitOne(c, f, p, dir, pos) {
    const res = G.hit(f, { src: c, dmg: p.dmg || 15, kb: p.kb != null ? p.kb : 5, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: EL, dir: dir || dirTo(c.pos, f.pos), pos, burn: p.burn, ub: p.ub, minor: p.minor });
    if (ok(res) || res === 'armor' || res === 'sa') {
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.para && G.voltParalyze) G.voltParalyze(f, p.para);
      if (p.chiDrain) { f.chi = Math.max(0, f.chi - p.chiDrain); }
      if (p.goo) FX.glow(f.pos.clone().setY(f.pos.y + 1), 6, { color: 0xb8e83a, speed: 2 });
    }
    return res;
  }
  const target = (c, range = 40) => {
    if (alive(c.opp) && flatD(c.opp.pos, c.pos) < range && foes(c).includes(c.opp)) return c.opp;
    let b = null, bd = range; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b || (alive(c.opp) ? c.opp : null);
  };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };

  // ---------- visual por tipo ----------
  const KC = { fire: 0xff8a2a, crystal: 0x6af0d0, rock: 0x8a7458, quake: 0xd9a45a, sonic: 0xbfe0ff, band: 0xe8dcae, bolt: 0xfff27a, goo: 0xb8e83a, laser: GREEN, ball: 0xf2c41a, star: 0xe8f4ff, atom: GREEN, speed: 0x3aa0ff, claw: 0xbfe0ff, punch: 0xff5a3a, bug: 0xb8e83a,
    mana: 0xff5ad8, vine: 0x8ac43a, ghost: 0xcfd8ff, missile: 0xff9a3a, seed: 0x8ac43a, cosmic: 0x7ae0ff, wind: 0xd8f0a0, grey: 0x9ad0b0, blade: GREEN };
  const kindOf = (c, p) => p.kind && p.kind !== 'cur' ? p.kind : ({ heat: 'fire', xlr8: 'speed', diamond: 'crystal', four: 'punch', wolf: 'claw', mummy: 'band', frank: 'bolt', bug: 'goo', tech: 'laser', ball: 'ball', alien: 'star', atom: 'atom', ghost: 'ghost', vine: 'vine', ditto: 'punch', grey: 'grey', waybig: 'cosmic', upchuck: 'goo' }[G.omniFormOf(c)] || 'punch');
  function burst(kind, pos, r = 1) {
    const col = KC[kind] || GREEN;
    if (kind === 'missile') { FX.flame(pos, low() ? 6 : 12, { spread: 0.5 + r, size: 0.5, smoke: 3 }); FX.flash(pos, 0xffb04a, 1 + r, 0.18); G.SFX.play('boom', 0.5); return; }
    if (kind === 'vine' || kind === 'seed') { FX.glow(pos, 8, { color: 0x8ac43a, speed: 3 }); FX.debris(pos, low() ? 2 : 4, { speed: 4, size: 0.3, color: 0x3a7a2a }); G.SFX.play('crack', 0.4); return; }
    if (kind === 'fire') { FX.flame(pos, low() ? 8 : 10 + Math.round(r * 10), { spread: 0.6 + r, size: 0.5 + r * 0.25, smoke: 2 }); FX.flash(pos, 0xff9a3a, 0.8 + r, 0.18); G.SFX.play('fire', 0.5); }
    else if (kind === 'crystal') { FX.glow(pos, 10, { color: col, speed: 4 }); FX.debris(pos, low() ? 2 : 4, { speed: 5, size: 0.5, color: 0x6af0d0 }); G.SFX.play('ice', 0.5); }
    else if (kind === 'rock' || kind === 'quake' || kind === 'punch') { FX.debris(pos, low() ? 3 : 6, { speed: 6 }); FX.dust(pos, 8, { spread: 1 + r }); G.SFX.play('crack', 0.6); }
    else if (kind === 'goo') { FX.splash(pos, 8, { speed: 3, color: col, noGlow: true }); FX.glow(pos, 6, { color: col, speed: 2 }); G.SFX.play('splash', 0.5); }
    else if (kind === 'bolt') { FX.glow(pos, 10, { color: col, speed: 5, size: 0.14 }); FX.flash(pos, col, 1 + r * 0.5, 0.12); G.SFX.play('zap', 0.5); }
    else if (kind === 'sonic' || kind === 'claw') { FX.ring(pos.clone(), 0.2, 1 + r, 0.3, { color: col, alpha: 0.5, vertical: G.v3(0, 0.3, 1) }); G.SFX.play('umhowl', 0.3); }
    else if (kind === 'atom') { FX.flash(pos, GREEN, 1.4 + r, 0.22); FX.glow(pos, 12, { color: GREEN, speed: 5 }); FX.ring(pos.clone().setY(Math.max(0.05, pos.y)), 0.2, 1 + r * 1.4, 0.35, { color: GREEN }); G.SFX.play('boom', 0.5); }
    else if (kind === 'star') { FX.flash(pos, 0xffffff, 1.2 + r, 0.2); FX.glow(pos, 12, { color: col, speed: 4, size: 0.14 }); G.SFX.play('chosen', 0.4); }
    else { FX.glow(pos, 8, { color: col, speed: 4 }); FX.flash(pos, col, 0.8 + r * 0.5, 0.12); G.SFX.play('hit', 0.4); }
  }
  G.omniBurst = burst;

  // ---------- projétil próprio (acerta todos os inimigos) ----------
  const SHOTG = { sph: keep(sph(1, 12, 8)), spear: keep((() => { const g = new T.ConeGeometry(0.45, 3, 6); g.rotateX(Math.PI / 2); return g; })()), beam: keep((() => { const g = new T.CylinderGeometry(1, 1, 1, 6, 1, true); g.rotateX(Math.PI / 2); return g; })()), ring: keep(new T.TorusGeometry(1, 0.12, 6, 24)), band: keep(box(0.25, 0.06, 1.6)) };
  const SHOTM = { fireOut: add(0xff7a1a, 0.5), fireIn: add(0xfff0a0, 0.95), crystal: MAT.crystal, goo: MAT.goo, laser: add(GREEN, 0.9), laserIn: add(0xeaffea, 0.95), sonic: add(0xbfe0ff, 0.6), band: MAT.band, atom: add(GREEN, 0.6), atomIn: add(0xffffff, 0.95), star: add(0xe8f4ff, 0.7), bolt: add(0xfff27a, 0.8), mana: MAT.mana, manaIn: MAT.manaIn, cosmic: add(0x7ae0ff, 0.75), seed: MAT.seed, metal: MAT.metal };
  function shotMesh(kind, r) {
    const g = new T.Group(); const put = (geo, m, s, sx) => { const mm = new T.Mesh(geo, m); if (sx) mm.scale.set(sx[0], sx[1], sx[2]); else mm.scale.setScalar(s); g.add(mm); return mm; };
    if (kind === 'fire') { put(SHOTG.sph, SHOTM.fireIn, r * 0.55); g.userData.out = put(SHOTG.sph, SHOTM.fireOut, r); }
    else if (kind === 'crystal') { put(SHOTG.spear, SHOTM.crystal, r * 1.4); g.userData.spear = true; }
    else if (kind === 'rock') { const m = FX.mkRock(r * 2.2); g.add(m); }
    else if (kind === 'goo') { put(SHOTG.sph, SHOTM.goo, 0, [r, r * 0.85, r * 1.2]); }
    else if (kind === 'laser') { put(SHOTG.beam, SHOTM.laser, 0, [r * 0.5, r * 0.5, 2.2]); put(SHOTG.beam, SHOTM.laserIn, 0, [r * 0.22, r * 0.22, 2.2]); g.userData.spear = true; }
    else if (kind === 'sonic') { put(SHOTG.ring, SHOTM.sonic, r); g.userData.spear = true; }
    else if (kind === 'band') { put(SHOTG.band, SHOTM.band, 0, [1.4, 1.4, 1.4]); g.userData.spear = true; }
    else if (kind === 'atom') { put(SHOTG.sph, SHOTM.atomIn, r * 0.5); g.userData.out = put(SHOTG.sph, SHOTM.atom, r); }
    else if (kind === 'star') { put(SHOTG.sph, SHOTM.star, r); }
    else if (kind === 'mana') { put(SHOTG.sph, SHOTM.manaIn, r * 0.5); g.userData.out = put(SHOTG.sph, SHOTM.mana, r); }
    else if (kind === 'missile') { put(SHOTG.beam, SHOTM.metal, 0, [r * 0.45, r * 0.45, r * 4]); put(SHOTG.sph, SHOTM.fireIn, r * 0.4).position.z = -r * 2; g.userData.spear = true; }
    else if (kind === 'seed') { put(SHOTG.sph, SHOTM.seed, 0, [r, r * 1.3, r]); }
    else if (kind === 'cosmic') { put(SHOTG.sph, SHOTM.laserIn, r * 0.5); g.userData.out = put(SHOTG.sph, SHOTM.cosmic, r); }
    else { put(SHOTG.sph, SHOTM.bolt, r); }
    return g;
  }
  class OShot {
    constructor(o) {
      Object.assign(this, { r: 0.35, dmg: 15, kb: 6, up: 1, life: 2.5, grav: 0, pierce: false, home: 0, kind: 'fire' }, o);
      this.mesh = shotMesh(this.kind, this.r); this.mesh.position.copy(this.pos); this.hitSet = new Set(); this.r0 = this.r;
    }
    update(dt, w) {
      this.life -= dt; this.t += dt;
      if (this.hold > 0) { this.hold -= dt; this.mesh.position.copy(this.pos); if (this.hold <= 0) this.aimNow(); return true; }
      if (this.home > 0) { const f = target(this.owner); if (f) { tv.copy(f.pos); tv.y += 1; tv.sub(this.pos).normalize().multiplyScalar(this.vel.length()); this.vel.lerp(tv, Math.min(1, this.home * dt)); } }
      this.vel.y -= this.grav * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.trail(dt);
      if (this.grow) { const s = 1 + this.t * this.grow; this.mesh.scale.setScalar(s); this.r = this.r0 * s; }
      for (const f of foes(this.owner)) {
        if (this.hitSet.has(f) || G.bodyDist(f, this.pos) > this.r + 0.42) continue;
        this.hitSet.add(f);
        const res = hitOne(this.owner, f, this, this.vel.clone().setY(0), this.pos.clone());
        if (this.onHit) this.onHit(this, f, res);
        if (!this.pierce || res === 'block' || res === 'parry') return this.die();
      }
      for (const s of w.solids) if (s.owner !== this.owner && G.solidHit(s, this.pos, this.r)) { s.damage(this.dmg, this); return this.die(); }
      if (this.pos.y < this.r * 0.4 || this.life <= 0 || Math.hypot(this.pos.x, this.pos.z) > G.ARENA_R + 4) return this.die();
      this.mesh.position.copy(this.pos);
      if (this.mesh.userData.spear) this.mesh.lookAt(tv.copy(this.pos).add(this.vel));
      else if (this.kind === 'rock') { this.mesh.rotation.x += dt * 6; this.mesh.rotation.z += dt * 4; }
      const o = this.mesh.userData.out; if (o) o.scale.setScalar(this.r * (1 + Math.sin(this.t * 40) * 0.1));
      return true;
    }
    aimNow() {
      const f = target(this.owner); const aim = f ? f.pos.clone().setY(f.pos.y + 1) : this.pos.clone().add(this.owner.fwdV.multiplyScalar(10));
      if (f) aim.addScaledVector(f.vel, 0.15);
      const d = aim.sub(this.pos); if (this.ang) d.applyAxisAngle(G.v3(0, 1, 0), this.ang);
      if (this.grav > 0) { const h = Math.hypot(d.x, d.z), tt = Math.max(0.3, h / this.spd); this.vel = new T.Vector3(d.x / tt, (d.y + 0.5 * this.grav * tt * tt) / tt, d.z / tt); }
      else this.vel = d.normalize().multiplyScalar(this.spd);
    }
    trail() {
      const k = this.kind, p = this.pos, lo = low();
      if (k === 'fire') FX.flame(p, lo ? 1 : 2, { spread: this.r * 0.5, size: 0.3 + this.r * 0.7, up: 1, life: 0.7 });
      else if (k === 'goo') { if (Math.random() < 0.5) FX.glow(p, 1, { color: 0xb8e83a, speed: 0.5, size: 0.2 }); }
      else if (k === 'crystal') { if (Math.random() < 0.4) FX.glow(p, 1, { color: 0x9afff0, speed: 0.5, size: 0.14 }); }
      else if (k === 'rock') { if (Math.random() < 0.3) FX.dust(p, 1, { spread: 0.3, size: 0.5 }); }
      else if (k === 'atom') FX.glow(p, lo ? 1 : 2, { color: GREEN, speed: 1, size: 0.2 });
      else if (k === 'star') FX.glow(p, 1, { color: 0xffffff, speed: 1, size: 0.16 });
      else if (k === 'bolt') { if (Math.random() < 0.5) FX.glow(p, 1, { color: 0xfff27a, speed: 3, size: 0.12 }); }
      else if (k === 'band') { if (Math.random() < 0.3) FX.dust(p, 1, { spread: 0.2, size: 0.3, color: 0xd8c89a }); }
      else if (k === 'mana') FX.glow(p, 1, { color: 0xff5ad8, speed: 0.8, size: 0.18 });
      else if (k === 'missile') { FX.flame(p, 1, { spread: 0.05, size: 0.25, life: 0.3 }); if (!lo && Math.random() < 0.4) FX.smoke(p, 1, { size: 0.3, spread: 0.05, life: 0.6 }); }
    }
    die() {
      if (this.dead) return false; this.dead = true;
      if (this.boom) novaAt(this.owner, this.pos.clone(), { r: this.boom, dmg: this.boomDmg || this.dmg * 0.6, kind: this.kind, kb: 10, up: 5, skip: this.hitSet });
      else burst(this.kind, this.pos, this.r);
      if (this.onDie) this.onDie(this);
      return false;
    }
  }
  G.OmniShot = OShot;

  // ---------- área instantânea ----------
  function novaAt(c, pos, p) {
    const r = p.r || 3, kind = kindOf(c, p), col = KC[kind] || GREEN;
    const g = pos.clone().setY(0.08);
    FX.ring(g, 0.3, r * 1.15, 0.4, { color: col, alpha: 0.7 });
    if (kind === 'missile') { FX.flame(pos.clone().setY(pos.y + 0.5), low() ? 10 : 22, { spread: r * 0.7, size: 0.7, smoke: 5, up: 3 }); FX.flash(pos.clone().setY(1), 0xffb04a, r * 0.8, 0.25); G.SFX.play('boom', 0.8); }
    else if (kind === 'fire') { FX.flame(pos.clone().setY(pos.y + 0.6), low() ? 14 : 28, { spread: r * 0.8, size: 0.7, smoke: 4, up: 3 }); FX.flash(pos.clone().setY(1), 0xff9a3a, r * 0.8, 0.25); G.SFX.play('boom', 0.7); }
    else if (kind === 'quake' || kind === 'rock' || kind === 'punch') { FX.crack(g, r, 3); FX.dust(g, low() ? 10 : 20, { spread: r, size: 0.8 }); FX.debris(g.clone().setY(0.3), low() ? 4 : 8, { speed: 7 }); G.SFX.play('rumble', 0.8); }
    else if (kind === 'sonic') { for (let i = 0; i < 3; i++) G.W.later(i * 0.07, () => FX.ring(pos.clone().setY(pos.y + 1), 0.4, r * (0.7 + i * 0.25), 0.35, { color: col, alpha: 0.45, vertical: G.v3(0, 1, 0) })); G.SFX.play('umhowl', 0.6); }
    else if (kind === 'atom') { FX.flash(pos.clone().setY(1.2), GREEN, r * 0.9, 0.35); FX.flash(pos.clone().setY(1.2), 0xffffff, r * 0.4, 0.2); FX.glow(pos.clone().setY(1), low() ? 14 : 30, { color: GREEN, speed: 8, size: 0.24 }); FX.ring(g, 0.3, r * 1.4, 0.6, { color: 0xeaffea, alpha: 0.5 }); G.SFX.play('boom', 1); }
    else if (kind === 'star') { FX.flash(pos.clone().setY(1.2), 0xffffff, r * 0.7, 0.3); FX.glow(pos.clone().setY(1), low() ? 12 : 24, { color: 0xe8f4ff, speed: 5, size: 0.16 }); FX.ring(g, 0.3, r, 0.5, { color: 0x7ae0ff, alpha: 0.5 }); G.SFX.play('chosen', 0.6); }
    else if (kind === 'bolt') { if (G.voltBoltFx) for (let i = 0; i < (low() ? 3 : 6); i++) { const a = Math.random() * 6.28; G.voltBoltFx(pos.clone().setY(1), pos.clone().add(G.v3(Math.cos(a) * r, G.rand(0, 1), Math.sin(a) * r)), { life: 0.2, yel: true }); } G.SFX.play('thunder', 0.5); }
    else if (kind === 'goo') { FX.splash(pos.clone().setY(0.5), 16, { speed: 5, color: col, noGlow: true }); G.SFX.play('splash', 0.7); }
    else if (kind === 'crystal') { FX.glow(pos.clone().setY(0.6), 16, { color: col, speed: 6 }); FX.debris(g.clone().setY(0.3), 5, { speed: 6 }); G.SFX.play('ice', 0.8); }
    else { FX.glow(pos.clone().setY(1), 14, { color: col, speed: 5 }); FX.flash(pos.clone().setY(1), col, r * 0.6, 0.2); G.SFX.play('heavy', 0.6); }
    FX.shake(Math.min(0.7, 0.15 + r * 0.06));
    const hit = [];
    for (const f of foes(c)) {
      if (p.skip && p.skip.has(f)) continue;
      if (!p.all && flatD(f.pos, pos) > r + 0.4) continue;
      if (!p.air && f.pos.y > (p.hy || 3.5)) continue;
      hitOne(c, f, p, dirTo(pos, f.pos)); hit.push(f);
      if (p.lift) { f.vel.y = Math.max(f.vel.y, p.lift); f.grounded = false; }
    }
    return hit;
  }
  G.omniNova = novaAt;
  const atOf = (c, p) => {
    if (p.at === 'target') { const f = target(c); return f ? f.pos.clone() : c.front(4, 0); }
    if (p.at === 'front') return c.front(p.dist || 1.6, 0);
    return c.pos.clone();
  };
  const rep = (c, p, fn) => { const n = p.n || 1; for (let i = 0; i < n; i++) { if (i === 0) fn(i); else G.W.later(i * (p.gap || 0.15), () => { if (alive(c)) fn(i); }, c); } };

  // ================= ARQUÉTIPOS =================
  A.oForm = (c, p) => transform(c, p.f, p.dur != null ? p.dur : 6);

  // tiro(s): p.kind, n, spread, gap, spd, size, arc (gravidade), home, pierce, boom, from (hand|above|chest)
  A.oShot = (c, p) => {
    const kind = kindOf(c, p);
    rep(c, Object.assign({}, p, { n: p.spread ? 1 : p.n }), () => {
      const n = p.spread ? p.n || 1 : 1;
      for (let i = 0; i < n; i++) {
        let pos;
        if (p.from === 'above') pos = c.pos.clone().add(G.v3(G.rand(-1.2, 1.2), 3.4, G.rand(-1.2, 1.2)));
        else if (p.from === 'chest') pos = c.front(0.7, 1.25 * (c.rig.root.scale.x || 1));
        else if (p.from === 'shoulder') pos = c.front(-0.1, 1.9, (Math.random() < 0.5 ? -0.35 : 0.35));
        else if (p.from === 'tank') pos = c.front(2.2, 1.1);
        else if (p.from === 'tank2') pos = c.front(1.2, 0.75, (Math.random() < 0.5 ? -0.6 : 0.6));
        else if (p.from === 'gwen' && c._omGwenE && !c._omGwenE.dead) pos = c._omGwenE.hand();
        else pos = c.handPos(p.hand || 'R').add(c.fwdV.multiplyScalar(0.3));
        const s = new OShot({ owner: c, pos, kind, r: p.size || 0.35, dmg: p.dmg, kb: p.kb != null ? p.kb : 6, up: p.up || 1, spd: p.spd || 24, grav: p.arc || 0, home: p.home || 0, pierce: !!p.pierce, life: p.life || 2.5,
          boom: p.boom, boomDmg: p.boomDmg, root: p.root, slow: p.slow, para: p.para, burn: p.burn, stun: p.stun, heavy: p.heavy, grow: p.grow, goo: kind === 'goo',
          ang: n > 1 ? (i - (n - 1) / 2) * p.spread : 0, hold: p.hold || 0 });
        if (!s.hold) s.aimNow();
        if (p.pullTo) s.onHit = (q, f, res) => { if (ok(res) || res === 'armor') pullTo(c, f, 1.4); };
        G.W.add(s);
      }
      if (kind === 'fire') FX.flame(c.front(0.8, 1.2), 6, { dir: c.fwdV.multiplyScalar(4), size: 0.4 });
      else FX.glow(c.front(0.8, 1.2), 4, { color: KC[kind] || GREEN, speed: 3 });
      G.SFX.play(kind === 'fire' ? 'fire' : kind === 'laser' ? 'zap' : kind === 'rock' ? 'rock' : kind === 'goo' ? 'splash' : kind === 'band' ? 'thwip' : 'whoosh', 0.6);
    });
  };

  // área em volta (self | target | front); p.all = todos os inimigos onde estiverem
  A.oNova = (c, p) => rep(c, p, (i) => {
    if (p.all) { for (const f of foes(c)) novaAt(c, f.pos.clone(), Object.assign({}, p, { all: false, r: p.r || 2.2, dmg: i === (p.n || 1) - 1 && p.lastDmg ? p.lastDmg : p.dmg })); return; }
    novaAt(c, atOf(c, p), Object.assign({}, p, { dmg: i === (p.n || 1) - 1 && p.lastDmg ? p.lastDmg : p.dmg }));
  });

  // cone na frente (chamas, uivo, palmas, chicote de faixas)
  A.oCone = (c, p) => rep(c, p, () => {
    const kind = kindOf(c, p), len = p.len || 6, ang = p.ang || 0.5, fw = c.fwdV, o = c.front(0.6, 1.2);
    if (kind === 'fire') FX.flame(o, low() ? 8 : 16, { dir: fw.clone().multiplyScalar(len * 1.6), spread: 0.4, size: 0.55, life: 0.55 });
    else if (kind === 'sonic') { for (let i = 0; i < 3; i++) { const d = 1 + i * len / 3; FX.ring(c.front(d, 1.2), 0.3 + d * Math.tan(ang) * 0.6, 0.5 + d * Math.tan(ang), 0.3, { color: 0xbfe0ff, alpha: 0.45, vertical: fw }); } G.SFX.play('umhowl', 0.5); }
    else if (kind === 'band') FX.arc(c.pos, len * 0.8, -ang, ang, 1.1, { th: 0.12, life: 0.3, alpha: 0.8, color: 0xd8c89a, normal: true });
    else if (kind === 'wind') { for (let i = 0; i < (low() ? 4 : 9); i++) FX.streak(c.front(G.rand(0.5, len * 0.6), G.rand(0.4, 2), G.rand(-1.5, 1.5)), fw, 3, { color: 0xe8ffd0, speed: 8 }); FX.ring(c.front(1.5, 1.2), 0.3, 1.6, 0.3, { color: 0xe8ffd0, alpha: 0.4, vertical: fw }); G.SFX.play('gust', 0.7); }
    else if (kind === 'ghost') { FX.glow(c.front(1.2, 1.6), low() ? 8 : 16, { color: 0xcfd8ff, speed: 6, dir: fw.clone().multiplyScalar(5) }); FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'BUU!', 'omni'); G.SFX.play('umhowl', 0.6); }
    else if (kind === 'mana') { for (let i = 0; i < 3; i++) { const d = 1 + i * len / 3; FX.ring(c.front(d, 1.2), 0.3 + d * Math.tan(ang) * 0.5, 0.5 + d * Math.tan(ang), 0.35, { color: 0xff5ad8, alpha: 0.55, vertical: fw }); } G.SFX.play('chosen', 0.5); }
    else if (kind === 'blade') { FX.arc(c.pos, len, -ang, ang, 1.15, { th: 0.1, life: 0.22, alpha: 0.9, color: GREEN }); G.SFX.play('umslash', 0.6); }
    else FX.arc(c.pos, len * 0.7, -ang, ang, 1.1, { th: 0.08, life: 0.25, alpha: 0.6, color: KC[kind] || GREEN });
    if (kind === 'fire') G.SFX.play('fire', 0.5);
    for (const f of foes(c)) {
      const d = flatD(f.pos, c.pos); if (d > len + 0.4) continue;
      const to = dirTo(c.pos, f.pos); if (d > 0.8 && to.dot(fw) < Math.cos(ang)) continue;
      hitOne(c, f, p, to);
    }
  });

  // raio reto (laser, grito sônico, raio atômico, descarga dos parafusos com p.chain)
  A.oBeam = (c, p) => rep(c, p, () => {
    const kind = kindOf(c, p), len = p.len || 14, w = p.w || 0.5;
    const f0 = target(c, len + 2); if (f0) faceTo(c, f0.pos);
    const sc = c.rig.root.scale.x || 1;
    const a = p.hand === 'C' ? c.front(0.6 * sc, 1.25 * sc) : c.handPos(p.hand || 'R'), dir = c.fwdV;
    let b = a.clone().addScaledVector(dir, len);
    if (f0 && flatD(f0.pos, c.pos) < len) b.y = f0.pos.y + 1;
    const hits = [];
    for (const f of foes(c)) {
      tv.copy(f.pos).sub(c.pos).setY(0); const along = tv.dot(dir); if (along < -0.3 || along > len + 0.5) continue;
      const side = Math.abs(tv.x * dir.z - tv.z * dir.x); if (side > w + 0.45) continue;
      hits.push(f);
    }
    beamFx(kind, a, b, w);
    for (const f of hits) hitOne(c, f, p, dir.clone());
    if (p.chain && hits.length) { // a descarga pula para os mais perto
      let last = hits[0]; const done = new Set(hits);
      for (let j = 0; j < p.chain; j++) {
        let nx = null, nd = p.jr || 7; for (const f of foes(c)) { if (done.has(f)) continue; const d = flatD(f.pos, last.pos); if (d < nd) { nd = d; nx = f; } }
        if (!nx) break; done.add(nx);
        if (G.voltBoltFx) G.voltBoltFx(last.pos.clone().setY(last.pos.y + 1.1), nx.pos.clone().setY(nx.pos.y + 1.1), { yel: true });
        hitOne(c, nx, Object.assign({}, p, { dmg: (p.dmg || 20) * 0.75 }), dirTo(last.pos, nx.pos)); last = nx;
      }
    }
  });
  function beamFx(kind, a, b, w) {
    const len = a.distanceTo(b);
    if (kind === 'bolt' && G.voltBoltFx) { G.voltBoltFx(a, b, { w: 0.06, life: 0.25, yel: true }); G.voltBoltFx(a, b, { w: 0.03, life: 0.2 }); G.SFX.play('zap', 0.8); return; }
    if (kind === 'sonic') { const d = b.clone().sub(a).normalize(); for (let i = 0; i < 6; i++) { const q = a.clone().addScaledVector(d, (i + 0.5) * len / 6); G.W.later(i * 0.03, () => FX.ring(q, 0.2, w + 0.4 + i * 0.12, 0.3, { color: 0xbfe0ff, alpha: 0.5, vertical: d })); } G.SFX.play('umhowl', 0.7); return; }
    if (kind === 'fire') { FX.flame(a, low() ? 10 : 22, { dir: b.clone().sub(a).multiplyScalar(1.4), spread: 0.3, size: 0.6, life: 0.6 }); G.SFX.play('fire', 0.8); return; }
    const col = KC[kind] || GREEN;
    const g = new T.Group();
    const m1 = new T.Mesh(SHOTG.beam, SHOTM[kind === 'cosmic' ? 'cosmic' : kind === 'mana' ? 'mana' : 'laser']), m2 = new T.Mesh(SHOTG.beam, SHOTM.laserIn);
    for (const m of [m1, m2]) { m.position.copy(a).lerp(b, 0.5); m.lookAt(b); g.add(m); }
    m1.scale.set(w * 0.6, w * 0.6, len); m2.scale.set(w * 0.25, w * 0.25, len);
    FX.temp(g, 0.32, (e, k) => { const s = 1 - k * 0.8; m1.scale.x = m1.scale.y = w * 0.6 * s; m2.scale.x = m2.scale.y = w * 0.25 * s; });
    FX.flash(a, col, 1, 0.15); FX.flash(b, col, 1.4, 0.2); FX.glow(b, 8, { color: col, speed: 4 });
    G.SFX.play(kind === 'atom' ? 'boom' : 'zap', 0.8);
  }

  // soco/garra/golpe perto (p.n golpes; p.blink = aparece colado no alvo antes)
  A.oMelee = (c, p) => rep(c, p, (i) => {
    const kind = kindOf(c, p);
    if (p.blink) { const f = target(c, 14); if (f) { const d = dirTo(f.pos, c.pos); const old = c.pos.clone(); c.pos.copy(inArena(f.pos.clone().addScaledVector(d.applyAxisAngle(G.v3(0, 1, 0), G.rand(-1.2, 1.2)), 1.1))).setY(f.pos.y); faceTo(c, f.pos); FX.streak(old.setY(1), c.pos.clone().sub(old).setY(0), 2, { color: KC[kind] || KC.speed }); if (kind === 'ghost') FX.glow(c.pos.clone().setY(1), 6, { color: 0xcfd8ff, speed: 2 }); } }
    const pt = c.front(p.reach || 1.1, 1.1);
    const last = i === (p.n || 1) - 1;
    burst(kind, pt, 0.4);
    if (kind === 'claw' || kind === 'speed') FX.arc(c.pos, p.reach || 1.2, -0.8, 0.8, 1.1 + (i % 2 ? 0.3 : -0.2), { th: 0.05, life: 0.2, alpha: 0.7, color: KC[kind], tilt: i % 2 ? 0.5 : -0.5 });
    if (kind === 'bolt' && G.voltBoltFx) G.voltBoltFx(c.handPos('R'), pt.clone().addScaledVector(c.fwdV, 1.2), { yel: true, life: 0.15 });
    G.SFX.play(kind === 'claw' ? 'umslash' : 'hit', 0.5);
    for (const f of foes(c)) {
      if (G.bodyDist(f, pt) > (p.rad || 1.0)) continue;
      hitOne(c, f, last && p.lastKb ? Object.assign({}, p, { kb: p.lastKb, up: p.lastUp || p.up, dmg: p.lastDmg || p.dmg }) : p, c.fwdV);
    }
  });

  // investida (pelo chão ou voando em arco): acerta cada inimigo do caminho uma vez
  A.oDash = (c, p) => {
    const kind = kindOf(c, p);
    let dir = c.fwdV, dist = p.dist || 8;
    const f0 = target(c, 30);
    if (p.dir === 'back') { dir = c.fwdV.multiplyScalar(-1); }
    else if (f0 && p.to !== 'fwd') {
      dir = dirTo(c.pos, f0.pos); faceTo(c, f0.pos);
      const d = flatD(c.pos, f0.pos);
      dist = p.to === 'behind' ? Math.min(d + 2, dist + 4) : Math.max(1, Math.min(dist, d - 0.9));
    }
    const spd = p.spd || 24, T0 = dist / spd, done = new Set(), y0 = c.pos.y;
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    if (p.ball) rollVis(c, true);
    c.dash = { vel: dir.clone().multiplyScalar(spd), t: T0, noGrav: !!p.lift, hit: null,
      trail: (f) => {
        const k = 1 - Math.max(0, f.dash ? f.dash.t : 0) / T0;
        if (p.dip && y0 > 1) f.pos.y = y0 - Math.sin(Math.min(1, k) * Math.PI) * (y0 - 0.5); // rasante: desce no meio e volta a subir
        else if (p.lift) f.pos.y = y0 + Math.sin(Math.min(1, k) * Math.PI) * p.lift;
        const q = f.pos.clone().setY(f.pos.y + 1);
        if (kind === 'fire') FX.flame(q, low() ? 1 : 3, { spread: 0.4, size: 0.6, dir: dir.clone().multiplyScalar(-2) });
        else if (kind === 'speed') { if (Math.random() < 0.6) FX.streak(f.pos.clone().setY(f.pos.y + G.rand(0.4, 1.6)), dir.clone().multiplyScalar(-1), 2.5, { color: KC.speed, speed: 2 }); }
        else if (kind === 'ball') { FX.dust(f.pos, 1, { spread: 0.6, size: 0.6 }); const l = f._omP && f._omP.ball; if (l) for (const m of l) if (m.userData.tag === 'roll') m.rotation.x += 0.5; }
        else if (kind === 'goo' || kind === 'bug') { if (Math.random() < 0.4) FX.glow(q, 1, { color: 0xb8e83a, speed: 0.5 }); }
        else if (Math.random() < 0.5) FX.glow(q, 1, { color: KC[kind] || GREEN, speed: 0.6 });
        if (p.dmg) for (const e of foes(f)) { if (done.has(e) || G.bodyDist(e, q) > (p.r || 1.3)) continue; done.add(e); hitOne(f, e, p, dir.clone()); }
      },
      end: (f) => {
        if (p.lift && !(p.dip && y0 > 1)) f.pos.y = Math.max(0, y0); if (p.ball && !(p.back > 0)) rollVis(f, false);
        if (p.endNova) novaAt(f, f.pos.clone(), Object.assign({ kind }, p.endNova)); if (p.onEnd) p.onEnd(f);
        // ida e volta: atravessa de novo, voltando pelo mesmo caminho
        if (p.back > 0 && f.state === 'move') A.oDash(f, Object.assign({}, p, { to: 'behind', dir: null, back: p.back - 1, inv: 0 }));
      } };
    G.SFX.play(kind === 'fire' ? 'fire' : kind === 'ball' ? 'rumble' : 'whoosh', 0.7);
    if (kind === 'speed') FX.ring(c.pos.clone().setY(0.1), 0.2, 1.6, 0.25, { color: KC.speed });
  };

  // ricochete da Bala de Canhão: rola e quica entre os inimigos
  A.oBounce = (c, p) => {
    let n = p.n || 3;
    const go = () => {
      if (!alive(c) || n-- <= 0 || c.state !== 'move') { rollVis(c, false); return; }
      A.oDash(c, Object.assign({}, p, { to: 'behind', ball: true, onEnd: () => { FX.dust(c.pos, 8, { spread: 1.2 }); G.SFX.play('boing', 0.5); go(); } }));
    };
    go();
  };

  // salto com pancada na queda (rampa de cristal, bola demolidora)
  A.oLeap = (c, p) => {
    const kind = kindOf(c, p), f0 = target(c, 20);
    if (f0) faceTo(c, f0.pos);
    if (p.ramp) rampFx(c);
    G.SFX.play('jump', 0.6);
    // arco controlado (o ar freia a velocidade solta): sobe, cruza a distância e cai com a pancada
    const dd = G.clamp((f0 ? flatD(c.pos, f0.pos) : 6) - 0.9, 1, p.fwd || 10);
    A.oDash(c, { kind, to: 'target', dist: p.fwd || 10, spd: Math.max(4, dd / 0.55), lift: p.lift || (p.vy ? p.vy * 0.28 : 3), ball: p.ball,
      endNova: Object.assign({}, p.slam || {}, { kind: (p.slam && p.slam.kind) || kind }),
      onEnd: (f) => { FX.shake(0.35); if (p.spikes) A.oSpikes(f, Object.assign({ ring: true }, p.spikes)); } });
  };
  function rampFx(c) {
    const g = new T.Group(); const m = new T.Mesh(RAMPG, MAT.crystal); g.add(m);
    g.position.copy(c.pos).setY(0); g.rotation.y = c.yaw;
    FX.temp(g, 1.4, (e, k) => { m.scale.y = k < 0.1 ? k / 0.1 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1; });
    FX.glow(c.pos.clone().setY(0.4), 10, { color: 0x9afff0, speed: 4 }); G.SFX.play('ice', 0.7);
  }
  const RAMPG = keep((() => { const g = new T.BoxGeometry(1.4, 0.18, 3.2); g.translate(0, 0, 1.6); g.rotateX(-0.5); return g; })());

  // muro de cristal (sólido: bloqueia golpes e tiros)
  A.oWall = (c, p) => {
    const n = p.n || 1;
    for (let i = 0; i < n; i++) {
      const a = c.yaw + (n > 1 ? (i - (n - 1) / 2) * (p.arc || 0.9) : 0);
      const pos = c.pos.clone().add(G.v3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.dist || 1.8)).setY(0);
      const w = p.w || 2.6, h = p.h || 2.4;
      const mesh = new T.Group(); const m = new T.Mesh(WALLG, MAT.crystal); m.scale.set(w, h, 1); mesh.add(m);
      const s = new G.Solid({ mesh, pos, yaw: a, hx: w / 2, hz: 0.3, h, owner: c, hp: p.hp || 180, life: p.life || 5, riseT: 0.18, eruptDmg: p.dmg || 0, eruptUp: p.up || 0, ub: true, el: EL });
      s.wall = true; s.pushable = false;
      G.W.add(s);
      FX.glow(pos.clone().setY(0.5), 10, { color: 0x9afff0, speed: 4 }); FX.crack(pos, w, 3);
    }
    // o muro também acerta quem estiver em cima dele ao subir (todos na campanha)
    if (p.dmg) for (const f of foes(c)) if (flatD(f.pos, c.front(p.dist || 1.8, 0)) < 1.4) hitOne(c, f, Object.assign({}, p, { up: p.up || 6 }));
    G.SFX.play('ice', 0.9); FX.shake(0.25);
  };
  const WALLG = keep((() => { const g = new T.Group(); const parts = []; for (let i = 0; i < 5; i++) parts.push([new T.OctahedronGeometry(0.5, 0), M4(-0.4 + i * 0.2, 0.5 + (i % 2) * 0.05, 0, 0, 0.3 * i, 0, 0.22, 1.05 - Math.abs(i - 2) * 0.12, 0.35)]); return merge(parts); })());

  // prisão de cristal no alvo: prende e estilhaça no fim
  A.oCage = (c, p) => {
    const list = p.all ? foes(c) : [target(c, p.range || 16)].filter(Boolean);
    for (const f of list) {
      if (!f || flatD(f.pos, c.pos) > (p.range || 16)) continue;
      const res = hitOne(c, f, Object.assign({}, p, { dmg: p.dmg0 || 6, kb: 0, up: 0, stun: p.dur || 1.6, root: p.dur || 1.6 }));
      if (!ok(res) && res !== 'armor') continue;
      const g = new T.Group(); const m = new T.Mesh(p.mana ? HEXG : CAGEG, p.mana ? MAT.mana : MAT.crystal); g.add(m); g.position.copy(f.pos).setY(0);
      FX.temp(g, p.dur || 1.6, (e, k) => { m.scale.set(1, Math.min(1, k * 8), 1); g.position.x = f.pos.x; g.position.z = f.pos.z; });
      G.SFX.play('ice', 0.8); FX.glow(f.pos.clone().setY(1), 12, { color: 0x9afff0, speed: 3 });
      G.W.later(p.dur || 1.6, () => { if (!alive(f)) return; burst(p.mana ? 'mana' : 'crystal', f.pos.clone().setY(1), 1.2); hitOne(c, f, Object.assign({}, p, { dmg: p.dmg || 20, kb: 6, up: 5 })); }, c);
    }
  };
  const HEXG = keep((() => { const g = new T.SphereGeometry(1.05, 6, 4); g.translate(0, 1.0, 0); g.scale(1, 1.05, 1); return g; })());
  const CAGEG = keep((() => { const parts = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; parts.push([new T.OctahedronGeometry(0.5, 0), M4(Math.sin(a) * 0.62, 1.05, Math.cos(a) * 0.62, Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15, 0.16, 2.3, 0.16)]); } return merge(parts); })());

  // espinhos de cristal em linha (ou em anel): sobem um depois do outro
  A.oSpikes = (c, p) => {
    const n = p.n || 8, step = p.step || 1.1, w = p.w || 0.9, done = new Set();
    const f0 = target(c, 30); const dir = p.ring ? null : f0 ? dirTo(c.pos, f0.pos) : c.fwdV; const o = (p.center || c.pos).clone().setY(0);
    for (let i = 0; i < n; i++) {
      G.W.later(i * (p.gap || 0.05), () => {
        const pt = p.ring ? o.clone().add(G.v3(Math.sin((i / n) * 6.28) * (p.rad || 2.2), 0, Math.cos((i / n) * 6.28) * (p.rad || 2.2))) : o.clone().addScaledVector(dir, 1.2 + i * step);
        const g = new T.Group(); const m = new T.Mesh(SPIKEG, p.mat === 'rock' ? MAT.rockS : p.mat === 'vine' ? MAT.vine : MAT.crystal); g.add(m); g.position.copy(pt); g.rotation.set(G.rand(-0.2, 0.2), G.rand(0, 6), G.rand(-0.2, 0.2));
        const h = p.h || 1.6;
        FX.temp(g, 0.9, (e, k) => { const s = k < 0.15 ? G.E.back(k / 0.15) : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; m.scale.set(w, h * Math.max(0.01, s), w); });
        if (i % 2 === 0) { if (p.mat === 'rock') { FX.dust(pt, 3, { spread: 0.5 }); G.SFX.play('rock', 0.4); } else { FX.glow(pt.clone().setY(0.4), 3, { color: p.mat === 'vine' ? 0x8ac43a : 0x9afff0, speed: 3 }); G.SFX.play('ice', 0.3); } }
        if (!p.noHit) for (const f of foes(c)) { if (done.has(f) || flatD(f.pos, pt) > w + 0.45 || f.pos.y > 2.5) continue; done.add(f); hitOne(c, f, p, dir ? dir.clone() : dirTo(o, f.pos)); }
      }, c);
    }
  };
  const SPIKEG = keep((() => { const g = new T.ConeGeometry(0.5, 1, 5); g.translate(0, 0.5, 0); return g; })());

  // área que dura (redemoinho, poça de gosma, radiação, estrelas): p.r, dur, tick, dmg, pull, lift, slow, root
  class OZone {
    constructor(o) { Object.assign(this, { r: 2.5, dur: 3, tick: 0.35, dmg: 4, kind: 'goo' }, o); this.acc = 0; this.mesh = new T.Group(); this.mesh.position.copy(this.pos).setY(0.05);
      const z = new T.Mesh(ZONEG.disc, this.kind === 'goo' ? MAT.goo : SHOTM[{ tornado: 'sonic', star: 'star', mana: 'mana', bolt: 'bolt' }[this.kind] || 'atom']); z.rotation.x = -Math.PI / 2; z.scale.setScalar(this.r); this.mesh.add(z); this.disc = z;
      if (this.kind === 'tornado') { const t = new T.Mesh(ZONEG.funnel, SHOTM.sonic); t.scale.set(this.r * 0.7, 3.2, this.r * 0.7); this.mesh.add(t); this.funnel = t; }
    }
    update(dt) {
      this.acc -= dt; this.t += dt;
      if (this.funnel) this.funnel.rotation.y += dt * 12;
      this.disc.material === MAT.goo || (this.disc.scale.setScalar(this.r * (0.95 + Math.sin(this.t * 10) * 0.05)));
      const k = this.kind, p = this.pos;
      if (k === 'tornado' && Math.random() < 0.7) FX.swirl(p.clone().setY(0.2), this.r * 0.8, 3, 2, { w: 9, size: 0.3, color: 0xbfe0ff, alpha: 0.5 });
      if (k === 'tornado' && Math.random() < 0.5) FX.streak(p.clone().add(G.v3(G.rand(-this.r, this.r), G.rand(0.3, 1.6), G.rand(-this.r, this.r))), G.v3(G.rand(-1, 1), 0, G.rand(-1, 1)), 2, { color: KC.speed, speed: 3 });
      if (k === 'star' && Math.random() < 0.5) FX.glow(p.clone().add(G.v3(G.rand(-this.r, this.r), G.rand(0.2, 2.5), G.rand(-this.r, this.r))), 1, { color: 0xffffff, speed: 0.3, size: 0.16 });
      if (k === 'bolt' && Math.random() < (low() ? 0.1 : 0.3) && G.voltBoltFx) { const a = Math.random() * 6.28, b = a + G.rand(1, 2.5); G.voltBoltFx(p.clone().add(G.v3(Math.cos(a) * this.r, 0.2, Math.sin(a) * this.r)), p.clone().add(G.v3(Math.cos(b) * this.r, 0.2, Math.sin(b) * this.r)), { life: 0.12, yel: true, w: 0.03 }); }
      if (k === 'rad' && Math.random() < 0.4) FX.glow(p.clone().add(G.v3(G.rand(-this.r, this.r), 0.3, G.rand(-this.r, this.r))), 1, { color: GREEN, speed: 1.5, size: 0.2 });
      for (const f of foes(this.owner)) {
        const d = flatD(f.pos, p); if (d > this.r + 0.3) continue;
        if (this.pull && d > 0.5) { const v = dirTo(f.pos, p).multiplyScalar(this.pull * 6 * dt); f.pos.add(v); }
        if (this.slow) f.slowT = Math.max(f.slowT, 0.3);
        if (this.root) f.rootT = Math.max(f.rootT, 0.25);
      }
      if (this.acc <= 0) {
        this.acc = this.tick;
        for (const f of foes(this.owner)) if (flatD(f.pos, p) < this.r + 0.3) {
          hitOne(this.owner, f, { dmg: this.dmg, kb: 0, up: this.lift || 0, stun: 0.25, minor: !this.lift, para: this.para });
          if (this.lift) { f.vel.y = Math.max(f.vel.y, this.lift); f.grounded = false; }
        }
      }
      if (this.t > this.dur) { if (this.endBoom) novaAt(this.owner, p.clone(), Object.assign({ kind: this.kind === 'tornado' ? 'sonic' : this.kind }, this.endBoom)); return false; }
      return true;
    }
  }
  const ZONEG = { disc: keep(new T.CircleGeometry(1, 28)), funnel: keep((() => { const g = new T.CylinderGeometry(1, 0.25, 1, 14, 1, true); g.translate(0, 0.5, 0); return g; })()) };
  A.oZone = (c, p) => { G.W.add(new OZone(Object.assign({ owner: c, pos: inArena(atOf(c, p)) }, p))); if (p.kind === 'goo') G.SFX.play('splash', 0.7); else if (p.kind === 'tornado') G.SFX.play('gust', 0.8); };

  // faixa da Múmia: agarra e puxa o alvo para a frente
  function pullTo(c, f, d = 1.4) {
    const to = inArena(c.front(d, 0)); const from = f.pos.clone(); let k = 0;
    const step = () => { if (!alive(f)) return; k = Math.min(1, k + 0.2); f.pos.x = G.lerp(from.x, to.x, k); f.pos.z = G.lerp(from.z, to.z, k); if (k < 1) G.W.later(0.03, step, c); };
    step();
  }
  A.oPull = (c, p) => {
    const f = target(c, p.range || 14); if (!f || flatD(f.pos, c.pos) > (p.range || 14)) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    faceTo(c, f.pos);
    const a = c.handPos('R'), b = f.pos.clone().setY(f.pos.y + 1.1);
    const g = new T.Group(); const m = new T.Mesh(SHOTG.band, MAT.band); g.add(m); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b) / 1.6);
    FX.temp(g, 0.35, (e, k) => { const bb = f.pos.clone().setY(f.pos.y + 1.1), aa = c.handPos('R'); m.position.copy(aa).lerp(bb, 0.5); m.lookAt(bb); m.scale.z = Math.max(0.05, aa.distanceTo(bb) / 1.6); });
    G.SFX.play('thwip', 0.8);
    const res = hitOne(c, f, Object.assign({ kb: 0, up: 0 }, p));
    if (ok(res) || res === 'armor') pullTo(c, f, 1.3);
  };

  // buffs em si mesmo: heal, armor, shield, power, inv, cleanse, reflect, master
  A.oBuff = (c, p) => {
    const kind = kindOf(c, p), hp = c.pos.clone().setY(c.pos.y + 1.1);
    if (p.heal) { const h = c.maxHp * p.heal; c.hp = Math.min(c.maxHp, c.hp + h); FX.text(hp.clone().setY(hp.y + 1), '+' + Math.round(h), 'heal'); }
    if (p.armor) { c.addBuff('omArmor', p.dur || 2, { val: p.armor }); }
    if (p.shield) c.addBuff('shieldHp', p.dur || 5, { hp: p.shield });
    if (p.power) c.addBuff('power', p.dur || 5, { val: p.power });
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    if (p.reflect) c.addBuff('reflect', p.reflect);
    if (p.cleanse) { c.slowT = 0; c.rootT = 0; c.blindT = 0; c.sblindT = 0; for (const k of ['burn', 'puppet', 'peace', 'bflame', 'vMark']) if (c.buffs[k]) { const b = c.buffs[k]; if (b.end) try { b.end(c, b); } catch (e) {} delete c.buffs[k]; } FX.text(hp.clone().setY(hp.y + 1.3), 'DESFEITO', 'omni'); }
    if (p.master) { c.addBuff('omMaster', p.master, { tick: (f, dt, b) => { if (Math.random() < (low() ? 0.1 : 0.3)) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.2, 2)), 1, { color: GREEN, speed: 1.2, size: 0.18 }); } }); if (c._om) c._om.t = Math.max(c._om.t, p.master); FX.text(hp.clone().setY(hp.y + 1.3), 'CONTROLE MESTRE', 'omni'); }
    if (p.ball) { rollVis(c, true); c._omRollUntil = G.W.time + (p.dur || 1.4); }
    if (p.fade) { c._omFadeA = p.fade; c._omFadeUntil = G.W.time + (p.dur || 1.4); fadeRig(c, p.fade); c._omFT = 0; }
    if (p.text) FX.text(hp.clone().setY(hp.y + 1.3), p.text, 'omni');
    // visual
    const col = KC[kind] || GREEN;
    if (kind === 'band') { for (let i = 0; i < 3; i++) FX.ring(c.pos.clone().setY(0.4 + i * 0.6), 0.6, 0.5, 0.5, { color: 0xd8c89a, alpha: 0.6, normal: true }); }
    else if (kind === 'bolt' && G.voltBoltFx) { for (let i = 0; i < 3; i++) G.voltBoltFx(c.pos.clone().add(G.v3(G.rand(-1, 1), 9, G.rand(-1, 1))), hp, { w: 0.08, life: 0.25, yel: true }); G.SFX.play('thunder', 0.6); }
    else if (kind === 'laser') { FX.ring(hp, 0.3, 1.4, 0.5, { color: GREEN, alpha: 0.6, vertical: G.v3(0, 1, 0) }); }
    FX.flash(hp, col, 2, 0.25); FX.glow(hp, low() ? 6 : 14, { color: col, speed: 3 });
    G.SFX.play(p.heal ? 'chi' : 'super', 0.5);
  };

  // torreta do Ultra-T (funde-se a uma arma e a deixa atirando sozinha)
  class Turret {
    constructor(o) { Object.assign(this, { dur: 5, gap: 0.7, dmg: 8 }, o); this.acc = 0.4; this.mesh = new T.Group(); this.mesh.position.copy(this.pos).setY(0);
      const b = new T.Mesh(TURG.base, MAT.techBody); this.mesh.add(b); const h = new T.Mesh(TURG.head, MAT.techBody); h.position.y = 1.0; this.mesh.add(h); this.head = h;
      const e = new T.Mesh(TURG.eye, MAT.circuit); e.position.set(0, 1.0, 0.28); h.add(e); e.position.set(0, 0, 0.28); }
    update(dt) {
      this.t += dt;
      const f = target(this.owner, 18);
      if (f) this.head.rotation.y = Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
      this.mesh.scale.setScalar(Math.min(1, this.t * 5));
      if ((this.acc -= dt) <= 0 && f && flatD(f.pos, this.pos) < 18) {
        this.acc = this.gap;
        const a = this.pos.clone().setY(1.0).add(G.v3(Math.sin(this.head.rotation.y) * 0.5, 0, Math.cos(this.head.rotation.y) * 0.5));
        const s = new OShot({ owner: this.owner, pos: a, kind: 'laser', r: 0.18, dmg: this.dmg, kb: 2, up: 0.5, spd: 34, life: 1.2 });
        s.aimNow(); G.W.add(s); G.SFX.play('zap', 0.3);
      }
      if (this.t > this.dur) { burst('laser', this.pos.clone().setY(1), 1); return false; }
      return true;
    }
  }
  const TURG = { base: keep((() => { const g = new T.CylinderGeometry(0.25, 0.4, 0.9, 8); g.translate(0, 0.45, 0); return g; })()), head: keep(new T.BoxGeometry(0.5, 0.32, 0.6)), eye: keep(new T.SphereGeometry(0.09, 8, 6)) };
  A.oTurret = (c, p) => { for (let i = 0; i < (p.n || 1); i++) { const pos = inArena(c.front(1.6, 0, (i - ((p.n || 1) - 1) / 2) * 1.6)); G.W.add(new Turret(Object.assign({ owner: c, pos }, p))); FX.glow(pos.clone().setY(0.6), 10, { color: GREEN, speed: 3 }); } G.SFX.play('clank', 0.8); };

  // raios do céu nos alvos (Frankenstrike)
  A.oSky = (c, p) => rep(c, p, (i) => {
    for (const f of (p.all ? foes(c) : [target(c, 30)]).filter(Boolean)) {
      const pt = f.pos.clone().add(G.v3(G.rand(-0.6, 0.6), 0, G.rand(-0.6, 0.6))).setY(0);
      FX.marker && FX.marker(pt, p.r || 1.4, 0.25, 0xfff27a);
      G.W.later(p.delay || 0.2, () => {
        if (G.voltBoltFx) G.voltBoltFx(pt.clone().setY(12), pt.clone().setY(0.1), { w: 0.12, life: 0.3, yel: true });
        FX.flash(pt.clone().setY(0.5), 0xfff27a, 2, 0.2); FX.ring(pt.clone().setY(0.08), 0.2, p.r || 1.4, 0.3, { color: 0xfff27a }); G.SFX.play('thunder', 0.5);
        for (const e of foes(c)) if (flatD(e.pos, pt) < (p.r || 1.4) + 0.4) hitOne(c, e, p, dirTo(pt, e.pos));
      }, c);
    }
  });

  // Alien X: troca de lugar com o alvo e deixa ele lento
  A.oSwap = (c, p) => {
    const f = target(c, p.range || 18); if (!f) return;
    const a = c.pos.clone(), b = f.pos.clone();
    burst('star', a.clone().setY(1), 1); burst('star', b.clone().setY(1), 1);
    c.pos.copy(b); f.pos.copy(a); faceTo(c, f.pos);
    if (p.dmg) hitOne(c, f, Object.assign({ kb: 0, up: 0, stun: 0.6 }, p));
    f.slowT = Math.max(f.slowT, p.slow || 1.5);
    FX.text(b.clone().setY(2.6), 'REALIDADE REESCRITA', 'omni');
  };

  // rodízio do Omnitrix: várias formas seguidas, um golpe de cada
  A.oCycle = (c, p) => {
    const steps = [
      ['heat', 'oShot', { kind: 'fire', size: 0.5, spd: 26, dmg: 20, boom: 1.8 }],
      ['four', 'oNova', { kind: 'quake', r: 4, dmg: 18, up: 6 }],
      ['xlr8', 'oDash', { kind: 'speed', to: 'behind', dist: 9, spd: 34, dmg: 16 }],
      ['frank', 'oBeam', { kind: 'bolt', len: 14, dmg: 16, chain: 2, para: 0.3 }],
      ['atom', 'oNova', { kind: 'atom', r: 5, dmg: 30, kb: 14, up: 8 }],
    ];
    steps.forEach(([f, a, q], i) => G.W.later(i * (p.gap || 0.42), () => { if (!alive(c)) return; transform(c, f, 3); A[a](c, q); }, c));
  };

  // ================= GOLPES NOVOS (o51+) =================
  // ---------- bonecos ajudantes: Gwen (1) e clones do Idem (até 3), reaproveitados por dono ----------
  const GLOOK = { skin: 0xf0c8a0, robe: 0x2a6ad8, trim: 0xf4f4f4, pants: 0xf0f0ea, hair: 0xe8682a, style: 'omni' };
  const DLOOK = { skin: 0xf2f2f2, robe: 0x1a1a1a, trim: 0xf2f2f2, pants: 0x1a1a1a, hair: 0xf2f2f2, style: 'omni' };
  const isPl = (c) => c === G.P1 || c === G.P2;
  function helperRig(owner, kind, make) {
    const key = kind === 'gwen' ? '_omGwen' : '_omDit', pool = owner[key] || (owner[key] = []);
    let r = pool.find((x) => !x.busy);
    if (!r) {
      if (pool.length >= (kind === 'gwen' ? 1 : 3) || !(make || isPl(owner))) return null; // minions não criam bonecos (custa caro)
      const rig = new G.Rig(kind === 'gwen' ? GLOOK : DLOOK);
      if (kind === 'gwen') rig.j.foreL.traverse((o) => { const pr = o.geometry && o.geometry.parameters; if (pr && (pr.radiusTop === 0.058 || pr.radiusTop === 0.04)) o.visible = false; }); // Gwen sem relógio
      r = { rig, anim: new G.Animator(rig, 'omni') }; pool.push(r);
    }
    r.busy = true; G.scene.add(r.rig.root); G.scene.add(r.rig.fxGroup);
    r.rig.setVisible(true); r.rig.resetChains(); r.anim.stop(0);
    return r;
  }
  function freeRig(r) { if (!r) return; r.busy = false; r.rig.setVisible(false); r.anim.stop(0); G.scene.remove(r.rig.root); G.scene.remove(r.rig.fxGroup); }
  const clip = (k) => G.makeClip(k, { out: 0.2 });
  let CL = null;
  const clips = () => CL || (CL = {
    cast: clip([[0, 'oStance'], [0.12, 'aPalmR', 'io'], [0.5, 'aPalmR'], [0.7, 'oStance', 'sine']]),
    up: clip([[0, 'oStance'], [0.12, 'aArmsUp', 'io'], [0.6, 'aArmsUp'], [0.8, 'oStance', 'sine']]),
    punch: clip([[0, 'oStance'], [0.08, 'ePunchR', 'snap'], [0.3, 'oStance', 'sine']]),
    upper: clip([[0, 'oStance'], [0.08, 'eUpperR', 'snap'], [0.32, 'oStance', 'sine']]),
    tuck: clip([[0, 'oStance'], [0.1, 'tuck', 'io'], [0.6, 'tuck']]),
  });
  function rigStep(slot, pos, yaw, dt, speed) {
    const rig = slot.rig; rig.root.position.copy(pos); rig.root.rotation.y = yaw;
    slot.anim.update(dt, { speed: speed || 0, fx: 1, sx: 0, grounded: pos.y < 0.05, vy: 0, block: false, ax: 0, az: 0 });
    rig.secondary(dt, tv.set(0, 2, 0));
  }

  // Gwen aparece ao lado, faz o feitiço e some
  class Gwen {
    constructor(o) {
      Object.assign(this, { life: 1.1 }, o);
      this.slot = helperRig(this.owner, 'gwen');
      this.pos = inArena(this.owner.pos.clone().addScaledVector(this.owner.rightV, -1.3).addScaledVector(this.owner.fwdV, -0.4)).setY(0);
      this.yaw = this.owner.yaw;
      if (this.slot) { this.slot.rig.root.scale.setScalar(0.92); this.slot.anim.play(clips()[this.pose || 'cast'], { fade: 0.05 }); }
      FX.ring(this.pos.clone().setY(0.08), 0.2, 1.4, 0.4, { color: 0xff5ad8, alpha: 0.7 }); FX.glow(this.pos.clone().setY(1), 10, { color: 0xff5ad8, speed: 3 });
      G.SFX.play('chosen', 0.4);
    }
    hand() { return this.slot ? this.slot.rig.jointPos('handR') : this.owner.handPos('R'); }
    update(dt) {
      const c = this.owner; this.age = (this.age || 0) + dt;
      if (!alive(c)) return false;
      const f = target(c); if (f) this.yaw = Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
      if (this.slot) rigStep(this.slot, this.pos, this.yaw, dt);
      if (Math.random() < (low() ? 0.15 : 0.4)) FX.glow(this.hand(), 1, { color: 0xff5ad8, speed: 1, size: 0.16 });
      if (this.age > this.life) { FX.glow(this.pos.clone().setY(1), 8, { color: 0xff5ad8, speed: 3 }); return false; }
      return true;
    }
    cleanup() { freeRig(this.slot); this.slot = null; if (this.owner._omGwenE === this) this.owner._omGwenE = null; }
  }
  const SPELL = { bolt: 'Lumen Ignis!', shield: 'Protectus!', cage: 'Carcer Mana!', wave: 'Ventus Mana!', tele: 'Portalus!', lev: 'Corpus Levitas!' };
  A.oGwen = (c, p) => {
    if (c._omGwenE && !c._omGwenE.dead) c._omGwenE.life = (c._omGwenE.age || 0) + 1.1;
    else c._omGwenE = G.W.add(new Gwen({ owner: c, pose: p.act === 'lev' || p.act === 'shield' ? 'up' : 'cast' }));
    const gw = c._omGwenE;
    FX.text(gw.pos.clone().setY(2.5), SPELL[p.act] || 'Mana!', 'omni');
    G.W.later(p.delay || 0.25, () => { if (alive(c)) GWEN[p.act](c, p, gw); }, c);
  };
  const GWEN = {
    bolt: (c, p) => A.oShot(c, Object.assign({ kind: 'mana', from: 'gwen', size: 0.26, spd: 20, home: 2.4, dmg: 8, kb: 3, life: 2.6 }, p)),
    shield: (c, p) => {
      c.addBuff('shieldHp', p.dur || 4, { hp: p.shield || 100 }); c.addBuff('reflect', p.reflect || 1.5);
      const g = new T.Group(); const m = new T.Mesh(HEXG, MAT.mana); m.scale.set(1.1, 1.05, 1.1); g.add(m);
      FX.temp(g, p.dur || 4, (e, k) => { g.position.copy(c.pos); const sb = c.buffs.shieldHp; g.visible = !!sb && sb.hp > 0; m.rotation.y += 0.02; });
      G.SFX.play('super', 0.5);
    },
    cage: (c, p) => A.oCage(c, Object.assign({ mana: true, range: 16, dur: 1.7, dmg: 20 }, p)),
    wave: (c, p) => A.oCone(c, Object.assign({ kind: 'mana', len: 8, ang: 0.6, dmg: 14, kb: 13, up: 3 }, p)),
    tele: (c, p) => {
      const f = target(c, 30), a = c.pos.clone();
      const to = f ? inArena(f.pos.clone().addScaledVector(dirTo(c.pos, f.pos), 1.7)) : inArena(c.front(6, 0));
      for (const q of [a, to]) { FX.ring(q.clone().setY(0.08), 0.2, 1.6, 0.45, { color: 0xff5ad8, alpha: 0.8 }); FX.ring(q.clone().setY(1.1), 0.2, 1.2, 0.4, { color: 0xff5ad8, alpha: 0.6, vertical: G.v3(0, 0, 1) }); FX.glow(q.clone().setY(1), 10, { color: 0xff5ad8, speed: 3 }); }
      c.pos.x = to.x; c.pos.z = to.z; c.inv = Math.max(c.inv, 0.4); if (f) faceTo(c, f.pos);
      G.SFX.play('chosen', 0.6);
    },
    lev: (c, p) => {
      const f0 = target(c, p.range || 16); if (!f0) return;
      const ctr = f0.pos.clone(), r = p.r || 4;
      FX.ring(ctr.clone().setY(0.08), 0.3, r, 0.6, { color: 0xff5ad8, alpha: 0.7 });
      for (const f of foes(c)) {
        if (flatD(f.pos, ctr) > r + 0.4) continue;
        if (f.boss) { hitOne(c, f, { dmg: (p.dmg || 18) * 0.6, kb: 0, slow: 2 }); continue; }
        const res = hitOne(c, f, { dmg: 4, kb: 0, up: 0, stun: 1.3, minor: true });
        if (!ok(res) && res !== 'armor') continue;
        f.vel.set(0, 9, 0); f.grounded = false;
        FX.glow(f.pos.clone().setY(1), 8, { color: 0xff5ad8, speed: 2 });
        G.W.later(0.75, () => { if (!alive(f)) return; f.vel.y = -20; G.W.later(0.18, () => { if (!alive(f)) return; burst('mana', f.pos.clone().setY(0.5), 1); hitOne(c, f, { dmg: p.dmg || 18, kb: 3, up: 3, heavy: true }); }, c); }, c);
      }
    },
  };

  // ---------- Fantasmático: possessão ----------
  A.oPossess = (c, p) => {
    const f = target(c, p.range || 9);
    if (!f || flatD(f.pos, c.pos) > (p.range || 9) + 0.5) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    faceTo(c, f.pos);
    const d = flatD(c.pos, f.pos), dir = dirTo(c.pos, f.pos);
    c.inv = Math.max(c.inv, 0.5);
    c.dash = { vel: dir.clone().multiplyScalar(24), t: Math.max(0.05, (d - 0.3) / 24), hit: null,
      trail: (q) => { if (Math.random() < 0.6) FX.glow(q.pos.clone().setY(q.pos.y + 1), 1, { color: 0xcfd8ff, speed: 0.5, size: 0.24 }); },
      end: (q) => { if (q.state !== 'move' || !alive(f)) return; possessIn(q, f, p); } };
    G.SFX.play('umhowl', 0.5);
  };
  function possessIn(c, f, p) {
    if (f.boss) { // chefes resistem: só dano e lentidão
      burst('ghost', f.pos.clone().setY(1.2), 1.2); hitOne(c, f, { dmg: (p.outDmg || 20) * 1.2, kb: 4, slow: 2.5 });
      FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'RESISTIU', 'miss'); return;
    }
    const res = hitOne(c, f, { dmg: 6, kb: 0, up: 0, stun: 0.5, minor: true });
    if (!ok(res) && res !== 'armor') return;
    c.hidden = true; c.rig.setVisible(false); c.inv = Math.max(c.inv, (p.dur || 1.6) + 0.3);
    FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'POSSUÍDO', 'omni'); G.SFX.play('umhowl', 0.7);
    const id = c.move && c.move.id; let acc = 0;
    c.addBuff('omPossess', p.dur || 1.6, {
      tick: (q, dt, b) => {
        if (!alive(f) || q.state !== 'move' || !q.move || q.move.id !== id) { b.t = 0; return; }
        q.pos.copy(f.pos); f.rootT = Math.max(f.rootT, 0.3);
        if (Math.random() < (low() ? 0.2 : 0.5)) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.4, 1.8)), 1, { color: 0xcfd8ff, speed: 1, size: 0.22 });
        if ((acc -= dt) <= 0) { acc = p.tick || 0.3; hitOne(q, f, { dmg: p.dmg || 5, kb: 0, up: 0, stun: 0.45, minor: true }); }
      },
      end: (q) => {
        if (q.hidden) { q.hidden = false; q.rig.setVisible(true); }
        if (!alive(f)) return;
        const out = dirTo(f.pos, q.pos.clone().addScaledVector(q.fwdV, -1));
        q.pos.copy(inArena(f.pos.clone().addScaledVector(out, 1.4))).setY(0); faceTo(q, f.pos);
        burst('ghost', f.pos.clone().setY(1.2), 1.5); FX.ring(f.pos.clone().setY(1), 0.3, 2.4, 0.4, { color: 0xcfd8ff, alpha: 0.6, vertical: G.v3(0, 1, 0) });
        hitOne(q, f, { dmg: p.outDmg || 20, kb: 10, up: 5, dir: out.clone().multiplyScalar(-1) });
      } });
  }

  // ---------- Quatro Braços: agarra, ergue e arremessa ----------
  A.oGrab = (c, p) => {
    const f = target(c, (p.range || 3.2) + 1);
    if (!f || flatD(f.pos, c.pos) > (p.range || 3.2)) { burst('punch', c.front(1.2, 1.1), 0.5); return; }
    faceTo(c, f.pos);
    if (f.boss) { hitOne(c, f, { dmg: (p.throwDmg || 22) + (p.dmg || 10), kb: 4, up: 1, stun: 0.5 }); burst('punch', f.pos.clone().setY(1.2), 1); return; }
    const res = hitOne(c, f, { dmg: p.dmg || 10, kb: 0, up: 0, stun: (p.hold || 0.4) + 0.4 });
    if (!ok(res)) return;
    G.SFX.play('heavy', 0.6);
    let k = 0; const hold = p.hold || 0.4;
    const step = () => {
      if (!alive(f) || c.state !== 'move') return;
      k += 0.03; const top = c.pos.clone().setY(c.pos.y + 2.3 * (c.rig.root.scale.x || 1));
      f.pos.lerp(top, 0.35); f.vel.set(0, 0, 0); f.grounded = false;
      if (k < hold) { G.W.later(0.03, step, c); return; }
      // arremesso
      const dir = c.fwdV;
      hitOne(c, f, { dmg: p.throwDmg || 22, kb: p.kb || 16, up: p.up || 6, heavy: true, dir });
      G.SFX.play('whoosh', 0.8);
      G.W.later(0.55, () => { if (alive(f)) novaAt(c, f.pos.clone(), { kind: 'quake', r: 2.2, dmg: 10, kb: 6, up: 4, skip: new Set([f]) }); }, c);
    };
    step();
  };

  // ---------- Cipó Selvagem ----------
  const VINEG = keep((() => { const g = new T.CylinderGeometry(0.05, 0.035, 1, 5, 1, true); g.rotateX(Math.PI / 2); return g; })());
  // cipó esticado da mão até um ponto (segue a mão e o alvo por life segundos)
  function vineLine(c, toFn, life) {
    const g = new T.Group(); const m = new T.Mesh(VINEG, MAT.vine); g.add(m);
    const set = () => { const a = c.handPos('R'), b = toFn(); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.set(1, 1, Math.max(0.05, a.distanceTo(b))); };
    set(); FX.temp(g, life, set); G.SFX.play('thwip', 0.7);
  }
  A.oVine = (c, p) => {
    const f = target(c, p.range || 14); if (!f || flatD(f.pos, c.pos) > (p.range || 14)) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    faceTo(c, f.pos);
    vineLine(c, () => f.pos.clone().setY(f.pos.y + 1.1), 0.55);
    const res = hitOne(c, f, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.8, root: 0.5 });
    if (!ok(res) && res !== 'armor') return;
    if (f.boss) { f.slowT = Math.max(f.slowT, 1.5); return; }
    pullTo(c, f, 1.6);
    G.W.later(0.22, () => { if (!alive(f)) return; f.vel.set(0, 7, 0); f.grounded = false; }, c);
    G.W.later(0.5, () => { if (!alive(f)) return; f.vel.y = -18; FX.shake(0.3); hitOne(c, f, { dmg: p.slamDmg || 18, kb: 2, up: 2, heavy: true }); novaAt(c, f.pos.clone(), { kind: 'quake', r: 1.8, dmg: 6, kb: 4, up: 3, skip: new Set([f]) }); }, c);
  };
  A.oWhip = (c, p) => {
    const f = target(c, (p.len || 7) + 2); if (f) faceTo(c, f.pos);
    const tip = () => c.front(p.len || 7, 1.0);
    vineLine(c, tip, 0.22);
    A.oCone(c, Object.assign({ kind: 'vine' }, p));
  };
  A.oRoots = (c, p) => {
    const list = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 16));
    for (const f of list) {
      A.oSpikes(c, { mat: 'vine', ring: true, n: 5, rad: 0.7, w: 0.35, h: 1.3, noHit: true, center: f.pos.clone() });
      hitOne(c, f, { dmg: p.dmg || 12, kb: 0, up: 0, root: p.root || 1.8, slow: (p.root || 1.8) + 1 });
      FX.glow(f.pos.clone().setY(0.5), 8, { color: 0x8ac43a, speed: 2 });
    }
    G.SFX.play('crack', 0.7); FX.shake(0.25);
  };
  A.oSwing = (c, p) => {
    const f0 = target(c, 20), mid = f0 ? c.pos.clone().lerp(f0.pos, 0.5) : c.front(4, 0);
    const anchor = mid.setY(7);
    vineLine(c, () => anchor, (p.dist || 10) / (p.spd || 16) + 0.15);
    A.oDash(c, Object.assign({ kind: 'vine', to: 'target', lift: 2.4 }, p));
  };

  // ---------- Idem: clones ----------
  class Ditto {
    constructor(o) {
      Object.assign(this, { kind: 'rush', life: 3, spd: 12, dmg: 12, kb: 5, delay: 0 }, o);
      this.pos = this.pos.clone(); this.st = 0; this.state = 'wait';
      this.slot = helperRig(this.owner, 'ditto');
      if (this.slot) { this.slot.rig.setVisible(false); this.slot.rig.root.scale.setScalar(((this.owner._om && this.owner._om.s0) || 1) * 0.78); }
      this.yaw = this.owner.yaw;
    }
    poof() { if (this.gone) return; this.gone = true; FX.glow(this.pos.clone().setY(0.8), 8, { color: 0xffffff, speed: 3 }); FX.ring(this.pos.clone().setY(0.08), 0.2, 0.9, 0.3, { color: 0xffffff, alpha: 0.5 }); }
    strike(f, p) {
      const pt = this.pos.clone().add(G.fwd(this.yaw).multiplyScalar(0.8)).setY(0.9);
      burst('punch', pt, 0.4);
      if (alive(f) && G.bodyDist(f, pt) < 1.4) hitOne(this.owner, f, Object.assign({ dmg: this.dmg, kb: this.kb, up: 2, stun: 0.4 }, p || {}), G.fwd(this.yaw));
    }
    update(dt) {
      const c = this.owner;
      if (this.gone || !alive(c)) { this.poof(); return false; }
      this.st += dt; this.age = (this.age || 0) + dt;
      if (this.state === 'wait') {
        if (this.age < this.delay) return true;
        this.state = 'live'; this.st = 0; this.from = this.pos.clone();
        if (this.slot) this.slot.rig.setVisible(true);
        FX.glow(this.pos.clone().setY(0.8), 8, { color: 0xffffff, speed: 3 }); G.SFX.play('poof', 0.3);
        if (!this.slot) { const f = this.tgt || target(c); if (f) { this.pos.copy(f.pos); this.strike(f); } this.poof(); return false; } // sem boneco: golpe direto
      }
      const f = this.tgt && alive(this.tgt) ? this.tgt : target(c);
      if (!f) { this.poof(); return false; }
      const d = tv2.copy(f.pos).sub(this.pos).setY(0), dist = d.length();
      this.yaw += G.angDiff(this.yaw, Math.atan2(d.x, d.z)) * Math.min(1, dt * 12);
      let speed = 0; const an = this.slot.anim, CLP = clips();
      if (this.kind === 'rush') {
        if (this.state === 'live') { if (dist > 1.1) { d.normalize(); this.pos.addScaledVector(d, this.spd * dt); speed = this.spd; } else { this.state = 'hit'; this.st = 0; an.play(CLP.punch, { fade: 0.05 }); } }
        else if (this.state === 'hit' && this.st > 0.1 && !this.done) { this.done = true; this.strike(f); }
        else if (this.state === 'hit' && this.st > 0.35) { this.poof(); return false; }
      } else if (this.kind === 'ring') { // cerco: todos batem juntos
        if (this.state === 'live' && this.st > 0.05) { this.state = 'hit'; this.st = 0; an.play(CLP.upper, { fade: 0.05 }); }
        else if (this.state === 'hit') { if (dist > 1.0) this.pos.addScaledVector(d.normalize(), Math.min(dist - 1, 14 * dt)); if (this.st > 0.12 && !this.done) { this.done = true; this.strike(f, { up: 5 }); } if (this.st > 0.45) { this.poof(); return false; } }
      } else if (this.kind === 'pile') { // pula no alvo e fica em cima segurando
        if (this.state === 'live') { if (this.st < 0.05) an.play(CLP.tuck, { fade: 0.05 }); const k = Math.min(1, this.st / 0.45); this.pos.lerpVectors(this.from, f.pos, k); this.pos.y = Math.sin(k * Math.PI) * 2.2 + k * (1.0 + this.i * 0.45);
          if (k >= 1) { this.state = 'on'; this.st = 0; hitOne(c, f, { dmg: this.dmg, kb: 0, up: 0, stun: f.boss ? 0 : 0.6, root: f.boss ? 0 : this.root || 1.4, slow: 1.5 }); burst('punch', f.pos.clone().setY(1.5), 0.6); } }
        else { this.pos.copy(f.pos); this.pos.y = f.pos.y + 1.0 + this.i * 0.45; this.pos.x += Math.sin(this.i * 2.1) * 0.25; if (this.st > (this.root || 1.4)) { this.poof(); return false; } }
      } else if (this.kind === 'decoy') { // isca: dança parada; quem chega perto leva um contragolpe
        if (this.state === 'live' && dist < 1.5) { this.state = 'hit'; this.st = 0; an.play(CLP.upper, { fade: 0.05 }); }
        else if (this.state === 'hit' && this.st > 0.1 && !this.done) { this.done = true; this.strike(f, { stun: 0.9, up: 4 }); }
        else if (this.state === 'hit' && this.st > 0.4) { this.poof(); return false; }
        for (const e of G.W.ents) if (e !== this && e.vel && e.owner && e.owner !== c && !e.dead && e.pos && flatD(e.pos, this.pos) < 0.8 && e.pos.y < 2) { this.poof(); return false; }
      }
      if (this.st > this.life && this.state !== 'on') { this.poof(); return false; }
      if (this.kind !== 'pile') { inArena(this.pos); this.pos.y = 0; }
      rigStep(this.slot, this.pos, this.yaw, dt, speed);
      return true;
    }
    cleanup() { freeRig(this.slot); this.slot = null; }
  }
  A.oDitto = (c, p) => {
    const f = target(c, 20), n = p.n || 2;
    for (let i = 0; i < n; i++) {
      let pos;
      if (p.kind === 'ring' && f) { const a = (i / n) * 6.283 + c.yaw; pos = f.pos.clone().add(G.v3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.3)); }
      else if (p.kind === 'decoy') pos = c.pos.clone();
      else pos = c.pos.clone().addScaledVector(c.rightV, n > 1 ? (i - (n - 1) / 2) * 1.4 : 1.2).addScaledVector(c.fwdV, 0.3);
      pos.y = 0; inArena(pos);
      G.W.add(new Ditto(Object.assign({}, p, { owner: c, pos, tgt: f, i, delay: (p.delay || 0) + i * (p.gap || 0.05) })));
    }
    FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'IDEM x' + n, 'omni');
  };

  // ---------- Massa Cinzenta: ponto fraco ----------
  A.oWeak = (c, p) => {
    const f = target(c, 3); if (!f || flatD(f.pos, c.pos) > 2.6) { burst('grey', c.front(1, 0.8), 0.4); return; }
    const res = hitOne(c, f, Object.assign({ kb: 2, up: 0 }, p, { dur: undefined }));
    if (ok(res) || res === 'armor') { f.addBuff('omWeak', p.dur || 4, {}); FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'PONTO FRACO', 'omni'); FX.ring(f.pos.clone().setY(1.2), 0.2, 0.9, 0.4, { color: 0x9ad0b0, alpha: 0.8, vertical: G.v3(0, 1, 0) }); }
  };

  // ---------- Insectóide: voo prolongado e bombardeio ----------
  A.oFlyUp = (c, p) => {
    const H = p.h || 2.6;
    if (c.buffs.omFly && p.keep) { c.buffs.omFly.t = Math.max(c.buffs.omFly.t, p.dur || 2.5); return; }
    c.addBuff('omFly', p.dur || 5, {
      tick: (f, dt, b) => {
        if (f.state === 'hit' || f.state === 'down' || f.state === 'dead' || G.omniFormOf(f) !== 'bug') { b.t = 0; return; }
        if (!f.dash) { f.pos.y = G.damp(f.pos.y, H, 6, dt); f.vel.y = 0; f.grounded = false; }
        if (Math.random() < (low() ? 0.08 : 0.25)) FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: 0xb8e83a, speed: 0.5, size: 0.16 });
      } });
    c.vel.y = 6; c.grounded = false;
    FX.dust(c.pos.clone().setY(0), 10, { spread: 1.2 }); G.SFX.play('gust', 0.6);
  };
  A.oBomb = (c, p) => rep(c, p, () => {
    const f = target(c, 24);
    const aim = f ? f.pos.clone().add(G.v3(G.rand(-1.2, 1.2), 0, G.rand(-1.2, 1.2))) : c.front(5, 0);
    const s = new OShot({ owner: c, pos: c.pos.clone().setY(c.pos.y + 0.6), kind: 'goo', r: 0.3, dmg: p.dmg || 9, kb: 4, up: 2, grav: 22, boom: p.boom || 1.6, boomDmg: p.boomDmg || 8, slow: 1.5, goo: true, life: 3 });
    const d = aim.sub(s.pos), h = Math.hypot(d.x, d.z), tt = Math.max(0.35, h / 10);
    s.vel = new T.Vector3(d.x / tt, (d.y + 0.5 * 22 * tt * tt) / tt, d.z / tt);
    G.W.add(s); G.SFX.play('splash', 0.4);
  });

  // ---------- Ultra-T: mira, tanque ----------
  A.oSight = (c, p) => {
    const f = target(c, 30); if (!f) return;
    const g = new T.Group(); const m = new T.Mesh(SHOTG.beam, SIGHTM); g.add(m);
    FX.temp(g, p.dur || 0.55, () => { const a = c.handPos('R'), b = f.pos.clone().setY(f.pos.y + 1.4); faceTo(c, f.pos); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.set(0.025, 0.025, a.distanceTo(b)); });
    FX.ring(f.pos.clone().setY(1.4), 0.1, 0.5, p.dur || 0.55, { color: 0xff3a3a, alpha: 0.8, vertical: G.v3(0, 0, 1) });
    G.SFX.play('clank', 0.5);
  };
  const SIGHTM = add(0xff3a3a, 0.8);
  A.oTank = (c, p) => {
    c._omTankUntil = G.W.time + (p.dur || 2.4);
    c.addBuff('omArmor', p.dur || 2.4, { val: 0.5 });
    FX.glow(c.pos.clone().setY(0.8), low() ? 10 : 20, { color: GREEN, speed: 4 }); FX.text(c.pos.clone().setY(c.pos.y + 2.6), 'FUSÃO: TANQUE', 'omni');
    G.SFX.play('clank', 0.9); FX.shake(0.3);
  };

  // ---------- Glutão: engole projéteis e cospe ----------
  A.oGulp = (c, p) => {
    let n = 0;
    c.addBuff('omArmor', p.dur || 1.5, { val: 0.3 });
    c.addBuff('omGulp', p.dur || 1.5, {
      tick: (f, dt) => {
        const mouth = f.front(0.5, 1.0 * (f.rig.root.scale.x || 1));
        if (Math.random() < 0.3) FX.glow(mouth, 1, { color: 0xb8e83a, speed: -2, size: 0.14 });
        for (const e of G.W.ents) {
          if (e.dead || !e.vel || !e.pos || !e.owner || e.owner === f || typeof e.die !== 'function' || e.vel.lengthSq() < 4 || e.solid) continue;
          if (flatD(e.pos, f.pos) > 2.6 || e.pos.y > 3.5) continue;
          // engolido: some sem explodir
          n++; e.dead = true; if (e.mesh) e.mesh.visible = false; e.pos.set(999, -50, 999); e.vel.set(0, 0, 0);
          FX.glow(mouth, 6, { color: 0xb8e83a, speed: 2 }); FX.text(mouth.clone().setY(mouth.y + 1.2), 'GLUP', 'omni'); G.SFX.play('splash', 0.5);
        }
      },
      end: (f) => {
        if (!alive(f)) return;
        const s = new OShot({ owner: f, pos: f.front(0.7, 1.0 * (f.rig.root.scale.x || 1)), kind: 'goo', r: 0.3 + Math.min(n, 4) * 0.1, dmg: (p.dmg || 12) + n * 12, kb: 6 + n * 2, up: 2, spd: 22, slow: 2, goo: true, boom: n ? 1.4 + n * 0.3 : 0, boomDmg: 8 + n * 4 });
        s.aimNow(); G.W.add(s); G.SFX.play('splash', 0.8);
        if (n) FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'CUSPE x' + n, 'omni');
      } });
    G.SFX.play('whoosh', 0.5);
  };

  // ---------- pré-aquecimento (campanha/1x1): monta todas as peças de uma vez ----------
  G.omniPrewarm = (f) => {
    if (!f || f.el !== EL) return;
    watchOn(f);
    for (const k in FORM) partsOf(f, k);
    // ajudantes (Gwen e 3 clones do Idem) só para os jogadores da luta: o primeiro desenho de um boneco novo trava o PC sem placa
    if (!isPl(f) || !G.renderer) return;
    const got = []; const g = helperRig(f, 'gwen', true); if (g) got.push(g);
    for (let i = 0; i < 3; i++) { const r = helperRig(f, 'ditto', true); if (r) got.push(r); }
    got.forEach((r, i) => r.rig.root.position.set(i, -60, 0));
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    for (const r of got) freeRig(r);
  };
  // reset do lutador: volta ao Ben
  const prevReset = G.Fighter.prototype.reset;
  G.Fighter.prototype.reset = function (...a) {
    if (this._om && this._om.k !== 'ben') revert(this, false);
    if (this._omFaded) fadeRig(this, 1);
    this._omFadeUntil = 0; this._omTankUntil = 0;
    return prevReset.apply(this, a);
  };
})();
