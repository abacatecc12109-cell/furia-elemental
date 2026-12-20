// Aliens do Relógio — grupo A: BRASA (11), DISPARO (12), PRISMA (13), BRUTAMONTES (14) e CIRCUITO (15).
// Cada alien: corpo inteiro de peças low-poly juntadas (uma malha por osso, cores por vértice e brilho próprio),
// poses 'xa*', 8 golpes (~3 atk, 2 ctl, 1 def, 1 mob, 1 suprema) e arquétipos novos 'xa*' quando os do relógio antigo
// (arch-omni.js) não bastam. Todo dano passa por G.hit e acerta todos os inimigos (G.umbraFoes).
// Geometrias e materiais são criados uma vez (compartilhados entre lutadores); por lutador só as Mesh.
(function () {
  if (!G.OmniReg) return;
  const T = THREE, FX = G.FX, A = G.ARCH, PO = G.POSE, EL = 'omni';
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  const scl = (c) => c.rig.root.scale.x || 1;
  const keep = (x) => { x.userData.keep = true; return x; };
  const tv = new T.Vector3();
  const target = (c, range = 40) => {
    if (alive(c.opp) && flatD(c.opp.pos, c.pos) < range && foes(c).includes(c.opp)) return c.opp;
    let b = null, bd = range; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b;
  };
  function hitOne(c, f, p, dir, pos) {
    const res = G.hit(f, { src: c, dmg: p.dmg || 10, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: EL, dir: dir || dirTo(c.pos, f.pos), pos, burn: p.burn, minor: p.minor });
    if (ok(res) || res === 'armor' || res === 'sa') {
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
    }
    return res;
  }
  const KC = { fire: 0xff8a2a, crystal: 0x8afff0, laser: 0x3aff6a, speed: 0x5ab8ff, punch: 0xff5a3a, sonic: 0xbfe0ff, quake: 0xd9a45a, goo: 0x3aff6a };

  // =====================================================================================
  // GEOMETRIA: peças com cor por vértice e "brilho" (atributo glow) juntadas numa malha só
  // =====================================================================================
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const tc = new T.Color();
  // itens: [geometria, matriz, cor, brilho(0..2)]
  function mergeC(items) {
    const pos = [], nor = [], col = [], glw = [];
    for (const it of items) {
      if (!it) continue;
      const [g, m, hex = 0xffffff, gl = 0] = it;
      const h = g.index ? g.toNonIndexed() : g.clone();
      if (m) h.applyMatrix4(m);
      if (!h.attributes.normal) h.computeVertexNormals();
      const P = h.attributes.position.array, N = h.attributes.normal.array, flip = !!m && m.determinant() < 0;
      tc.setHex(hex);
      const nv = P.length / 3;
      for (let t = 0; t < nv; t += 3) for (const o of flip ? [0, 2, 1] : [0, 1, 2]) {
        const i = (t + o) * 3; pos.push(P[i], P[i + 1], P[i + 2]); nor.push(N[i], N[i + 1], N[i + 2]); col.push(tc.r, tc.g, tc.b); glw.push(gl);
      }
      h.dispose(); g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.setAttribute('glow', new T.Float32BufferAttribute(glw, 1));
    out.computeBoundingSphere(); return keep(out);
  }
  const sph = (r, a = 10, b = 8) => new T.SphereGeometry(r, a, b);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const cyl = (r0, r1, h, s = 8) => new T.CylinderGeometry(r0, r1, h, s);
  const cone = (r, h, s = 6) => { const g = new T.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return g; }; // base em 0, ponta em +h
  const oct = (r) => new T.OctahedronGeometry(r, 0);
  const ico = (r, d = 0) => new T.IcosahedronGeometry(r, d);
  const dod = (r) => new T.DodecahedronGeometry(r, 0);
  const tor = (r, t, a = 6, b = 16, arc) => new T.TorusGeometry(r, t, a, b, arc);
  // membro: cilindro de y = 0 (raio r0) até y = -len (raio r1)
  const seg = (len, r0, r1, col, gl = 0, s = 8, x = 0, z = 0) => [cyl(r0, r1, len, s), M4(x, -len / 2, z), col, gl];
  // haste entre dois pontos
  const Yv = new T.Vector3(0, 1, 0);
  function rod(a, b, r0, r1, col, gl = 0, s = 7) {
    const A0 = new T.Vector3(...a), B0 = new T.Vector3(...b), d = B0.clone().sub(A0), len = d.length();
    const q = new T.Quaternion().setFromUnitVectors(Yv, d.normalize());
    return [cyl(r1, r0, len, s), new T.Matrix4().compose(A0.clone().add(B0).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)), col, gl];
  }
  // material do corpo: cor por vértice + emissão onde o vértice tem brilho (olhos, lava, circuitos, cristais)
  function bodyMat(o = {}) {
    const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.55, metalness: 0.1 }, o));
    const gk = { value: 1 }; m.userData.keep = true; m.userData.gk = gk;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGK = gk;
      sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vGlow = glow;');
      sh.fragmentShader = 'varying float vGlow;\nuniform float uGK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vGlow * uGK;');
    };
    m.customProgramCacheKey = () => 'xaGlowBody';
    return m;
  }
  const glowMat = (op = 0.85) => { const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.keep = true; return m; };
  const flatM = (op = 0.85) => { const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide }); m.userData.keep = true; return m; };
  const addM = (color, op = 0.7) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.keep = true; return m; };

  // monta as peças de um alien num lutador: [osso, geometria, material, nome, filhoDe]
  function mountParts(c, key, defs, mats) {
    const out = [], ref = {};
    for (const [bone, geo, mk, tag, under] of defs) {
      const m = new T.Mesh(geo, mats[mk]); m.castShadow = false; m.receiveShadow = false;
      if (under) { ref[under].add(m); } else {
        const parent = bone === 'root' ? c.rig.root : c.rig.j[bone]; if (!parent) continue;
        parent.add(m); out.push(m);
      }
      if (tag) ref[tag] = m;
    }
    (c._xaRef || (c._xaRef = {}))[key] = ref;
    return out;
  }
  const refOf = (c, key) => (c._xaRef && c._xaRef[key]) || {};
  const moveIs = (c, ids) => c.state === 'move' && c.move && ids.includes(c.move.id);

  // =====================================================================================
  // POSES (frente = +z, esquerda = +x; braço x<0 levanta pra frente; antebraço x<0 dobra)
  // =====================================================================================
  Object.assign(PO, {
    // ---- comuns ----
    xaThrowWind: { hips: [0, -0.4, 0], spine: [0.05], chest: [-0.1, -0.5, 0], head: [0, 0.4, 0], armR: [0.6, 0, -1.1], foreR: [-1.4], armL: [-1.2, 0, 0.5], foreL: [-0.5], legL: [-0.5, 0, 0.2], shinL: [0.45], legR: [0.4, 0, -0.2], shinR: [0.6] },
    xaThrow: { hips: [0, 0.35, 0], spine: [0.25], chest: [0.15, 0.45, 0], head: [-0.15, -0.35, 0], armR: [-1.6, 0, -0.1], foreR: [-0.1], handR: [-0.3], armL: [-0.3, 0, 0.7], foreL: [-1.2], legL: [-0.7, 0, 0.15], shinL: [0.8], legR: [0.5, 0, -0.15], shinR: [0.2], footR: [0.4] },
    xaJet: { spine: [0.15], chest: [0.05], head: [-0.05], armL: [-1.5, 0, -0.15], foreL: [-0.15], handL: [-0.6], armR: [-1.5, 0, 0.15], foreR: [-0.15], handR: [-0.6], legL: [-0.5, 0, 0.2], shinL: [0.55], legR: [0.4, 0, -0.2], shinR: [0.5] },
    xaFly: { hips: [1.05, 0, 0], spine: [0.1], chest: [0.05], head: [-0.95], armR: [-2.9, 0, -0.15], foreR: [-0.05], armL: [0.2, 0, 0.35], foreL: [-0.3], legL: [0.1, 0, 0.05], shinL: [0.35], legR: [0.25, 0, -0.05], shinR: [0.6] },
    xaSweepWind: { hips: [0, -0.5, 0], spine: [0.15], chest: [0.1, -0.4, 0], head: [0, 0.3, 0], armR: [-1.3, 0, 0.6], foreR: [-0.5], armL: [-1.0, 0, 0.2], foreL: [-1.0], legL: [-0.4, 0, 0.25], shinL: [0.7], legR: [0.4, 0, -0.25], shinR: [0.7] },
    xaSweepOut: { hips: [0, 0.3, 0], spine: [0.35], chest: [0.15, 0.3, 0], head: [-0.2], armR: [-1.1, 0, -1.4], foreR: [-0.1], armL: [-1.1, 0, 1.4], foreL: [-0.1], legL: [-0.5, 0, 0.3], shinL: [0.9], legR: [0.5, 0, -0.3], shinR: [0.9] },
    xaSkyCall: { spine: [-0.25], chest: [-0.3], head: [-0.6], armL: [-2.8, 0, 0.4], foreL: [-0.2], armR: [-2.8, 0, -0.4], foreR: [-0.2], legL: [-0.1, 0, 0.2], shinL: [0.1], legR: [0.1, 0, -0.2], shinR: [0.1] },
    xaUpperLoad: { root: [0, -0.12, 0], hips: [0.2, -0.4, 0], spine: [0.4], chest: [0.2, -0.3, 0], head: [-0.4], armR: [0.5, 0, -0.4], foreR: [-1.9], armL: [-1.0, 0, 0.5], foreL: [-1.5], legL: [-1.0, 0, 0.2], shinL: [1.6], legR: [0.3, 0, -0.2], shinR: [1.3] },
    xaUpper: { hips: [-0.1, 0.4, 0], spine: [-0.2], chest: [-0.2, 0.4, 0], head: [-0.3], armR: [-2.9, 0, -0.2], foreR: [-0.2], armL: [-0.3, 0, 0.6], foreL: [-1.2], legL: [-0.2, 0, 0.15], shinL: [0.2], legR: [0.4, 0, -0.15], shinR: [0.5], footR: [0.6] },
    xaGuardX: { spine: [0.15], chest: [0.1], head: [0.15], armL: [-1.5, 0, -0.45], foreL: [-1.5], armR: [-1.5, 0, 0.45], foreR: [-1.5], legL: [-0.4, 0, 0.25], shinL: [0.7], legR: [0.3, 0, -0.25], shinR: [0.7] },
    xaCurl: { root: [0, -0.15, 0], hips: [0.3], spine: [0.5], chest: [0.4], head: [0.3], armL: [-0.8, 0, -0.3], foreL: [-2.2], armR: [-0.8, 0, 0.3], foreR: [-2.2], legL: [-1.2, 0, 0.2], shinL: [1.9], legR: [-0.5, 0, -0.2], shinR: [1.5] },
    xaStar: { spine: [-0.35], chest: [-0.3], head: [-0.5], armL: [-0.4, 0, 2.3], foreL: [0], armR: [-0.4, 0, -2.3], foreR: [0], legL: [0, 0, 0.55], shinL: [0.1], legR: [0, 0, -0.55], shinR: [0.1] },
    xaPalmGround: { root: [0, -0.3, 0], hips: [0.4, 0, 0], spine: [0.6], chest: [0.3], head: [-0.6], armR: [-1.1, 0, -0.2], foreR: [-0.3], handR: [-1.0], armL: [-0.2, 0, 0.8], foreL: [-0.6], legL: [-1.5, 0, 0.25], shinL: [2.1], legR: [0.2, 0, -0.3], shinR: [1.6] },
    xaRaiseLoad: { root: [0, -0.2, 0], hips: [0.2], spine: [0.4], chest: [0.2], head: [-0.3], armL: [-0.4, 0, 0.4], foreL: [-0.5], armR: [-0.4, 0, -0.4], foreR: [-0.5], legL: [-1.0, 0, 0.25], shinL: [1.6], legR: [-0.3, 0, -0.25], shinR: [1.3] },
    xaRaise: { spine: [-0.1], chest: [-0.15], head: [-0.2], armL: [-2.0, 0, 0.3], foreL: [-0.4], armR: [-2.0, 0, -0.3], foreR: [-0.4], handL: [1], handR: [1], legL: [-0.4, 0, 0.25], shinL: [0.6], legR: [0.4, 0, -0.25], shinR: [0.6] },
    xaLeapUp: { hips: [-0.2], spine: [-0.2], chest: [-0.1], head: [-0.3], armL: [-2.6, 0, 0.5], foreL: [-0.2], armR: [-2.6, 0, -0.5], foreR: [-0.2], legL: [-1.2, 0, 0.1], shinL: [1.8], legR: [0.1], shinR: [0.6] },
    xaDash: { hips: [0.6, 0, 0], spine: [0.4], chest: [0.2], head: [-1.0], armL: [0.9, 0, 0.25], foreL: [-0.3], armR: [0.9, 0, -0.25], foreR: [-0.3], legL: [-1.3, 0, 0], shinL: [1.4], legR: [-0.2, 0, 0], shinR: [1.0] },
    xaJetFly: { root: [0, 0.05, 0], hips: [0.85, 0, 0], spine: [0.1], chest: [0.05], head: [-0.8], armL: [0.45, 0, 0.3], foreL: [-0.25], handL: [0.3], armR: [0.45, 0, -0.3], foreR: [-0.25], handR: [0.3], legL: [0.12, 0, 0.06], shinL: [0.35], footL: [0.5], legR: [0.3, 0, -0.06], shinR: [0.6], footR: [0.5] },
    xaSurf: { root: [0, -0.08, 0], hips: [0.1, 1.25, 0], spine: [0.15], chest: [0.1, -0.35, 0], head: [0, -0.8, 0], armL: [-0.3, 0, 1.25], foreL: [-0.35], armR: [-0.1, 0, -1.3], foreR: [-0.3], legL: [-0.5, 0, 0.32], shinL: [0.8], footL: [0.25], legR: [0.45, 0, -0.32], shinR: [0.75], footR: [0.2] },
    xaPrismCharge: { spine: [-0.2], chest: [-0.25], head: [-0.3], armL: [-0.6, 0, 1.45], foreL: [-0.2], armR: [-0.6, 0, -1.45], foreR: [-0.2], legL: [-0.3, 0, 0.3], shinL: [0.4], legR: [0.3, 0, -0.3], shinR: [0.4] },
    xaPrismFire: { root: [0, -0.05, 0], spine: [0.15], chest: [0.2], head: [0.05], armL: [0.45, 0, 1.0], foreL: [-0.15], armR: [0.45, 0, -1.0], foreR: [-0.15], legL: [-0.6, 0, 0.25], shinL: [0.7], legR: [0.5, 0, -0.25], shinR: [0.3] },
    xaPillarWind: { root: [0, -0.1, 0], hips: [0, -0.45, 0], spine: [0.1], chest: [0, -0.85, 0], head: [0, 0.7, 0], armL: [-1.3, 0, -0.1], foreL: [-0.35], armR: [-1.3, 0, 0.1], foreR: [-0.35], legL: [-0.4, 0, 0.3], shinL: [0.7], legR: [0.35, 0, -0.3], shinR: [0.6] },
    xaPillarSwing: { root: [0, -0.05, 0], hips: [0, 0.5, 0], spine: [0.15], chest: [0.05, 0.85, 0], head: [0, -0.7, 0], armL: [-1.45, 0, -0.1], foreL: [-0.2], armR: [-1.45, 0, 0.1], foreR: [-0.2], legL: [-0.6, 0, 0.3], shinL: [0.6], legR: [0.5, 0, -0.3], shinR: [0.4] },
    xaDoubleUpper: { hips: [-0.1], spine: [-0.25], chest: [-0.25], head: [-0.35], armL: [-2.9, 0, 0.25], foreL: [-0.25], armR: [-2.9, 0, -0.25], foreR: [-0.25], legL: [-0.3, 0, 0.2], shinL: [0.3], legR: [0.4, 0, -0.2], shinR: [0.4], footR: [0.5] },
    // ---- BRASA ----
    xaBrasaStance: { hips: [0, 0.15, 0], spine: [0.12], chest: [0.08, -0.1, 0], head: [-0.05, 0.1, 0], armL: [-0.5, 0, 0.45], foreL: [-1.3], armR: [-0.3, 0, -0.5], foreR: [-1.4], legL: [-0.3, 0, 0.2], shinL: [0.5], footL: [0.15], legR: [0.3, 0, -0.2], shinR: [0.45], footR: [0.25] },
    // ---- DISPARO (curvado para a frente, como um velocista réptil) ----
    xaRunStance: { hips: [0.25, 0, 0], spine: [0.3], chest: [0.15], head: [-0.55], armL: [0.4, 0, 0.35], foreL: [-1.2], armR: [0.4, 0, -0.35], foreR: [-1.2], legL: [-0.6, 0, 0.1], shinL: [0.9], footL: [0.3], legR: [-0.1, 0, -0.1], shinR: [0.8], footR: [0.4] },
    xaJabR: { hips: [0.1, 0.3, 0], spine: [0.2], chest: [0.1, 0.5, 0], head: [-0.2, -0.4, 0], armR: [-1.6, 0, 0], foreR: [-0.05], armL: [-0.6, 0, 0.4], foreL: [-1.8], legL: [-0.5, 0, 0.15], shinL: [0.6], legR: [0.3, 0, -0.15], shinR: [0.5] },
    xaTailSpin: { root: [0, -0.25, 0], hips: [0.5, 0, 0], spine: [0.4], chest: [0.1], head: [-0.6], armL: [0.4, 0, 1.0], foreL: [-0.4], armR: [0.4, 0, -1.0], foreR: [-0.4], legL: [-1.6, 0, 0.3], shinL: [2.2], legR: [0, 0, -1.1], shinR: [0.2] },
    xaSkid: { hips: [-0.2, 0.5, 0], spine: [0.3, 0, 0.2], chest: [0.1, 0.3, 0], head: [-0.3, -0.4, 0], armL: [-0.2, 0, 1.2], foreL: [-0.3], armR: [-0.9, 0, -0.5], foreR: [-0.6], legL: [-0.9, 0, 0.3], shinL: [0.5], legR: [0.3, 0, -0.3], shinR: [1.4] },
    xaFocus: { spine: [0.05], chest: [0, -0.2, 0], head: [0.15, 0.2, 0], armR: [-1.2, 0, 0.6], foreR: [-2.3], armL: [-0.6, 0, 0.9], foreL: [-0.4], handL: [0.5], legL: [-0.4, 0, 0.2], shinL: [0.6], legR: [0.3, 0, -0.2], shinR: [0.6] },
    // ---- PRISMA ----
    xaPrismaStance: { hips: [0, 0.2, 0], spine: [0.05], chest: [0.05, -0.15, 0], head: [0, 0.1, 0], armL: [-0.4, 0, 0.5], foreL: [-0.9], armR: [-0.5, 0, -0.45], foreR: [-1.1], legL: [-0.3, 0, 0.18], shinL: [0.4], legR: [0.25, 0, -0.18], shinR: [0.35] },
    xaShardLoad: { spine: [-0.1], chest: [-0.05, -0.3, 0], head: [0, 0.2, 0], armL: [0.3, 0, 0.9], foreL: [-1.4], armR: [0.4, 0, -0.9], foreR: [-1.4], legL: [-0.4, 0, 0.2], shinL: [0.6], legR: [0.4, 0, -0.2], shinR: [0.6] },
    xaBladeWind: { hips: [0, -0.5, 0], spine: [0.1], chest: [0, -0.6, 0], head: [0, 0.5, 0], armR: [-2.4, 0, 0.8], foreR: [-0.6], armL: [-0.6, 0, 0.5], foreL: [-1.4], legL: [-0.4, 0, 0.2], shinL: [0.6], legR: [0.4, 0, -0.2], shinR: [0.6] },
    xaBladeCut: { hips: [0, 0.5, 0], spine: [0.3], chest: [0.2, 0.7, 0], head: [0, -0.5, 0], armR: [-1.3, 0, -1.2], foreR: [-0.05], armL: [-0.3, 0, 0.8], foreL: [-1.0], legL: [-0.7, 0, 0.2], shinL: [0.9], legR: [0.5, 0, -0.2], shinR: [0.4] },
    // ---- BRUTAMONTES ----
    xaBrutoStance: { root: [0, -0.05, 0], hips: [0.05, 0, 0], spine: [0.2], chest: [0.15, 0, 0], head: [-0.2], armL: [-0.6, 0, 0.8], foreL: [-1.2], armR: [-0.6, 0, -0.8], foreR: [-1.2], legL: [-0.25, 0, 0.35], shinL: [0.45], footL: [0.1], legR: [0.2, 0, -0.35], shinR: [0.45], footR: [0.15] },
    xaPunchR: { hips: [0, 0.5, 0], spine: [0.3], chest: [0.15, 0.6, 0], head: [-0.2, -0.5, 0], armR: [-1.6, 0, 0.05], foreR: [-0.05], armL: [-0.4, 0, 0.9], foreL: [-1.8], legL: [-0.8, 0, 0.2], shinL: [0.8], legR: [0.5, 0, -0.25], shinR: [0.3] },
    xaClapWind: { spine: [-0.1], chest: [-0.2], head: [-0.1], armL: [-1.3, 0, 1.4], foreL: [-0.3], armR: [-1.3, 0, -1.4], foreR: [-0.3], legL: [-0.3, 0, 0.3], shinL: [0.4], legR: [0.3, 0, -0.3], shinR: [0.4] },
    xaClap: { spine: [0.3], chest: [0.25], head: [-0.1], armL: [-1.55, 0, -0.15], foreL: [-0.1], armR: [-1.55, 0, 0.15], foreR: [-0.1], legL: [-0.5, 0, 0.25], shinL: [0.7], legR: [0.4, 0, -0.25], shinR: [0.7] },
    xaHammerUp: { spine: [-0.25], chest: [-0.3], head: [-0.3], armL: [-2.9, 0, -0.2], foreL: [-0.6], armR: [-2.9, 0, 0.2], foreR: [-0.6], legL: [-0.2, 0, 0.3], shinL: [0.2], legR: [0.2, 0, -0.3], shinR: [0.2] },
    xaSlam: { root: [0, -0.35, 0], hips: [0.5, 0, 0], spine: [0.7], chest: [0.4], head: [-0.5], armL: [-1.0, 0, -0.1], foreL: [-0.1], armR: [-1.0, 0, 0.1], foreR: [-0.1], legL: [-1.2, 0, 0.4], shinL: [1.8], legR: [0.1, 0, -0.4], shinR: [1.4] },
    xaLift: { spine: [-0.15], chest: [-0.2], head: [-0.35], armL: [-2.8, 0, 0.45], foreL: [-0.7], armR: [-2.8, 0, -0.45], foreR: [-0.7], legL: [-0.3, 0, 0.3], shinL: [0.5], legR: [0.3, 0, -0.3], shinR: [0.5] },
    xaHurl: { hips: [0, 0.2, 0], spine: [0.5], chest: [0.4], head: [-0.3], armL: [-1.4, 0, 0.2], foreL: [-0.1], armR: [-1.4, 0, -0.2], foreR: [-0.1], legL: [-0.8, 0, 0.2], shinL: [0.9], legR: [0.5, 0, -0.2], shinR: [0.2] },
    xaRoar: { spine: [-0.3], chest: [-0.4], head: [-0.6], armL: [-0.3, 0, 1.2], foreL: [-1.6], armR: [-0.3, 0, -1.2], foreR: [-1.6], legL: [-0.2, 0, 0.4], shinL: [0.4], legR: [0.2, 0, -0.4], shinR: [0.4] },
    // ---- CIRCUITO ----
    xaTechStance: { hips: [0, 0.25, 0], spine: [0.08], chest: [0.05, -0.15, 0], head: [0, 0.15, 0], armL: [-0.5, 0, 0.3], foreL: [-1.2], armR: [-0.7, 0, -0.3], foreR: [-0.9], legL: [-0.35, 0, 0.15], shinL: [0.45], legR: [0.25, 0, -0.15], shinR: [0.4] },
    xaCannon: { spine: [0.1], chest: [0.05, 0.4, 0], head: [-0.05, -0.3, 0], armR: [-1.55, 0, -0.05], foreR: [-0.05], handR: [0], armL: [-1.2, 0, 0.3], foreL: [-1.3], legL: [-0.35, 0, 0.15], shinL: [0.4], legR: [0.3, 0, -0.15], shinR: [0.4] },
    xaCannonKick: { spine: [-0.15], chest: [-0.15, 0.4, 0], head: [-0.15, -0.3, 0], armR: [-1.8, 0, -0.05], foreR: [-0.2], armL: [-1.0, 0, 0.4], foreL: [-1.2], legL: [-0.2, 0, 0.15], shinL: [0.3], legR: [0.45, 0, -0.15], shinR: [0.5] },
    xaPods: { spine: [-0.05], chest: [-0.15], head: [-0.2], armL: [-0.3, 0, 1.0], foreL: [-0.9], armR: [-0.3, 0, -1.0], foreR: [-0.9], legL: [-0.35, 0, 0.25], shinL: [0.5], legR: [0.3, 0, -0.25], shinR: [0.5] },
    xaMelt: { root: [0, -0.55, 0], hips: [0.9, 0, 0], spine: [0.6], chest: [0.4], head: [-0.9], armL: [-1.8, 0, 0.6], foreL: [-0.1], armR: [-1.8, 0, -0.6], foreR: [-0.1], legL: [0.2, 0, 0.4], shinL: [1.6], legR: [0.2, 0, -0.4], shinR: [1.6] },
    xaArmor: { spine: [0.15], chest: [0.1], head: [0.2], armL: [-0.3, 0, 0.6], foreL: [-1.9], armR: [-0.3, 0, -0.6], foreR: [-1.9], legL: [-0.3, 0, 0.3], shinL: [0.6], legR: [0.3, 0, -0.3], shinR: [0.6] },
    xaTankCrouch: { root: [0, -0.2, 0], hips: [0.1], spine: [0.2], chest: [0.05], head: [-0.15], armL: [-1.2, 0, 0.2], foreL: [-0.8], armR: [-1.2, 0, -0.2], foreR: [-0.8], legL: [-1.0, 0, 0.3], shinL: [1.4], legR: [-1.0, 0, -0.3], shinR: [1.4] },
  });
  // chaves de animação: [0 base] -> carga -> golpe -> segura -> base
  const AW = (S, wind, hit, tw, th, thold, tend) => [[0, S], [tw, wind, 'io'], [th, hit, 'snap'], [thold, hit], [tend, S, 'sine']];
  const A1 = (S, pose, t1, t2, e = 'snap') => [[0, S], [0.1, pose, e], [t1, pose], [t2, S, 'sine']];

  // =====================================================================================
  // MALHAS E MATERIAIS DE EFEITO (compartilhados)
  // =====================================================================================
  const FXM = {
    fireOut: addM(0xff6a1a, 0.6), fireIn: addM(0xffd27a, 0.9),
    crystal: (() => { const m = new T.MeshStandardMaterial({ color: 0x8af4ff, emissive: 0x1a7a70, emissiveIntensity: 0.7, roughness: 0.12, metalness: 0.3, flatShading: true }); m.userData.keep = true; return m; })(),
    rock: (() => { const m = new T.MeshStandardMaterial({ color: 0x5a3a28, roughness: 0.95, flatShading: true, emissive: 0x401000, emissiveIntensity: 0.6 }); m.userData.keep = true; return m; })(),
    stone: (() => { const m = new T.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.95, flatShading: true }); m.userData.keep = true; return m; })(),
    shellCry: (() => { const m = new T.MeshStandardMaterial({ color: 0x9afff0, emissive: 0x1a6a5a, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.32, flatShading: true, depthWrite: false, side: T.DoubleSide }); m.userData.keep = true; return m; })(),
    shellFire: addM(0xff6a1a, 0.22), shellTech: (() => { const m = addM(0x3aff6a, 0.45); m.wireframe = true; return m; })(),
    slow: addM(0x5ab8ff, 0.18), puddle: (() => { const m = new T.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.85, depthWrite: false }); m.userData.keep = true; return m; })(),
  };
  const FXG = {
    flame: mergeC([[cone(0.42, 1.7, 7), null, 0xff4a0a], [cone(0.3, 1.25, 6), M4(0, 0.02, 0.05), 0xff9a1a], [cone(0.18, 0.8, 6), M4(0, 0.02, 0.1), 0xffe070]]),
    meteor: keep(new T.DodecahedronGeometry(0.32, 0)), glowS: keep(new T.SphereGeometry(1, 10, 8)),
    shard: keep((() => { const g = new T.OctahedronGeometry(0.3, 0); g.scale(0.45, 2.6, 0.45); return g; })()),
    shell: keep(new T.IcosahedronGeometry(1, 1)), disc: keep(new T.CircleGeometry(1, 20)),
    heldRock: keep(new T.DodecahedronGeometry(0.5, 1)),
  };

  // =====================================================================================
  // ARQUÉTIPOS NOVOS (xa*)
  // =====================================================================================
  // energia convergindo antes do golpe (fogo, laser...)
  A.xaCharge = (c, p) => {
    const dur = p.dur || 0.6, col = KC[p.kind] || 0xffffff;
    const at = () => (p.hand ? c.handPos(p.hand) : c.pos.clone().setY(c.pos.y + 1.15 * scl(c)));
    G.W.add({ owner: c, age: 0, update(dt) {
      this.age += dt; if (!alive(c) || c.state !== 'move') return false;
      const ctr = at();
      for (let i = 0; i < (low() ? 1 : 3); i++) {
        const d = new T.Vector3(G.rand(-1, 1), G.rand(-0.6, 1), G.rand(-1, 1)).normalize(), r = G.rand(1.1, 2.2) * (p.r || 1);
        const pt = ctr.clone().addScaledVector(d, r);
        if (p.kind === 'fire') FX.flame(pt, 1, { dir: d.clone().multiplyScalar(-r * 3), up: 0, size: 0.45, spread: 0.05, life: 0.5 });
        else FX.glow(pt, 1, { color: col, dir: d.clone().multiplyScalar(-r * 2.6), speed: 0.2, size: 0.18, life: 0.6 });
      }
      return this.age < dur;
    } });
    FX.flash(at(), col, p.hand ? 0.55 : 1.1, dur); G.SFX.play(p.kind === 'fire' ? 'fire' : 'chi', 0.5);
  };

  // malhas extras dos golpes novos
  FXG.pillar = mergeC([[cyl(0.24, 0.28, 2.6, 7), null, 0x8a7458], [cyl(0.3, 0.3, 0.16, 7), M4(0, 1.22, 0), 0x6a5a44], [dod(0.3), M4(0, -1.3, 0, 0.4, 0.3, 0, 1, 0.7, 1), 0x6a5040]]);
  FXG.plate = keep((() => { const g = new T.OctahedronGeometry(0.5, 0); g.scale(0.9, 0.22, 0.6); return g; })());
  FXG.spikeC = keep((() => { const g = new T.OctahedronGeometry(0.2, 0); g.scale(0.7, 2.2, 0.7); g.translate(0, 0.3, 0); return g; })());
  FXG.beam = keep((() => { const g = new T.CylinderGeometry(1, 1, 1, 8, 1, true); g.rotateX(Math.PI / 2); return g; })());
  FXG.funnel = (() => { const g = new T.CylinderGeometry(1.5, 0.25, 3.2, 14, 4, true); g.translate(0, 1.6, 0); const P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const k = P.getY(i) / 3.2; tc.setHex(0xffd060).lerp(new T.Color(0xd8300a), k); C.push(tc.r, tc.g, tc.b); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return keep(g); })();
  FXG.lane = keep((() => { const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.5); return g; })());
  FXG.chev = mergeC([[box(0.6, 0.02, 0.12), M4(0.24, 0, 0, 0, 0.7, 0), 0x9ad8ff], [box(0.6, 0.02, 0.12), M4(-0.24, 0, 0, 0, -0.7, 0), 0x9ad8ff]]);
  FXM.tornado = flatM(0.5); FXM.tornadoIn = flatM(0.35);
  FXM.lane = addM(0x2a7aff, 0.28); FXM.chev = glowMat(0.8);
  FXM.white = addM(0xffffff, 0.7); FXM.whiteMain = addM(0xeafff8, 0.45);
  const RAINBOW = [0xff4a4a, 0xffa040, 0xfff060, 0x5aff8a, 0x4ad8ff, 0x6a7aff, 0xd06aff].map((c) => addM(c, 0.55));
  const PI = Math.PI;
  const steerDir = (f, fallback) => { const ml = Math.hypot(f.inp.mx, f.inp.mz); return ml > 0.3 ? new T.Vector3(f.inp.mx / ml, 0, f.inp.mz / ml) : fallback; };

  // puxão: o calor/gravidade arrasta os inimigos para perto (Supernova)
  A.xaPull = (c, p) => {
    const r = p.r || 8, dur = p.dur || 0.8, str = p.str || 6;
    G.W.add({ owner: c, age: 0, update(dt) {
      this.age += dt; if (!alive(c) || c.state !== 'move') return false;
      for (const f of foes(c)) {
        const d = flatD(f.pos, c.pos); if (d > r || d < 1.2 || f.boss) continue;
        const v = dirTo(f.pos, c.pos).multiplyScalar(Math.min(d - 1.2, str * dt)); f.pos.x += v.x; f.pos.z += v.z; f.slowT = Math.max(f.slowT, 0.3);
        if (Math.random() < 0.3) FX.flame(f.pos.clone().setY(f.pos.y + 1), 1, { dir: dirTo(f.pos, c.pos).multiplyScalar(4), size: 0.35, up: 0 });
      }
      return this.age < dur;
    } });
  };

  // tornado de fogo: um redemoinho de chamas anda para a frente, puxa, queima e no fim explode
  class FireTornado {
    constructor(o) {
      Object.assign(this, { dur: 2.6, spd: 4.2, r: 2.4, dmg: 5, tick: 0.3 }, o); this.age = 0; this.acc = 0.1;
      this.mesh = new T.Group(); this.mesh.position.copy(this.pos);
      this.rings = [];
      for (let i = 0; i < 2; i++) { const m = new T.Mesh(FXG.funnel, i ? FXM.tornadoIn : FXM.tornado); m.userData.r = i ? 0.62 : 1; m.userData.ph = i * 2; this.mesh.add(m); this.rings.push(m); }
    }
    update(dt) {
      const c = this.owner; this.age += dt; if (!alive(c)) return false;
      const k = this.age / this.dur, grow = Math.min(1, this.age / 0.25) * (k > 0.9 ? (1 - k) / 0.1 : 1);
      this.pos.addScaledVector(this.dir, this.spd * dt); inArena(this.pos, 1); this.mesh.position.copy(this.pos);
      for (const m of this.rings) { const r = m.userData.r * grow * (1 + Math.sin(this.age * 9 + m.userData.ph) * 0.06); m.scale.set(r, grow * (0.85 + m.userData.r * 0.15), r); m.rotation.y += dt * (m.userData.r < 1 ? -11 : 8); m.rotation.z = Math.sin(this.age * 5 + m.userData.ph) * 0.08; }
      if (Math.random() < (low() ? 0.35 : 0.9)) { const a = this.age * 11 + Math.random(), h = Math.random() * 3; FX.flame(this.pos.clone().add(new T.Vector3(Math.cos(a) * (0.3 + h * 0.4), h, Math.sin(a) * (0.3 + h * 0.4))), 1, { spread: 0.1, size: 0.45, up: 2.5, life: 0.45 }); }
      if (Math.random() < 0.3) FX.dust(this.pos.clone().setY(0.05), 1, { spread: 1.2 });
      this.acc -= dt;
      for (const f of foes(c)) {
        const d = flatD(f.pos, this.pos); if (d > this.r + 0.6 || f.pos.y > 3.5) continue;
        if (!f.boss && d > 0.3) { const v = dirTo(f.pos, this.pos).multiplyScalar(Math.min(d, 4.5 * dt)); f.pos.x += v.x; f.pos.z += v.z; }
        f.slowT = Math.max(f.slowT, 0.35);
        if (this.acc <= 0) hitOne(c, f, { dmg: this.dmg, kb: 0.5, up: 1.5, minor: true, burn: 0.8, stun: 0.3 }, dirTo(this.pos, f.pos));
      }
      if (this.acc <= 0) this.acc = this.tick;
      if (this.age < this.dur) return true;
      G.omniNova(c, this.pos.clone().setY(0), { kind: 'fire', r: this.r + 0.4, dmg: this.boom || 12, kb: 7, up: 7, burn: 1.2 });
      FX.flame(this.pos.clone().setY(0.5), low() ? 8 : 20, { spread: 1, size: 0.7, up: 6, smoke: 3 });
      return false;
    }
  }
  A.xaFireTornado = (c, p) => {
    const f0 = target(c, 30); if (f0) faceTo(c, f0.pos);
    const pos = inArena(c.front(p.dist || 2, 0)).setY(0);
    G.W.add(new FireTornado(Object.assign({ owner: c, pos, dir: c.fwdV.clone() }, p)));
    FX.flame(pos.clone().setY(0.3), low() ? 8 : 18, { spread: 0.8, size: 0.6, up: 5 }); G.SFX.play('fire', 0.9); G.SFX.play('gust', 0.5);
  };

  // jato flamejante: decola com jatos de fogo nos pés e voa baixo, guiado pelo direcional; queima quem passar por baixo
  A.xaJetFlight = (c, p) => {
    const H = p.h || 2.0, dur = p.dur || 1.2, f0 = target(c, 30), inp = steerDir(c, null);
    const dir = inp || (f0 ? dirTo(c.pos, f0.pos) : c.fwdV.clone());
    const spd = !inp && f0 ? Math.min(p.spd || 15, Math.max(7, (flatD(c.pos, f0.pos) + 3.5) / dur)) : p.spd || 15; // sem direcional: passa por cima do alvo e pousa logo atrás
    const done = new Set(); let el = 0;
    c.vel.set(0, 0, 0);
    FX.flame(c.pos.clone().setY(0.1), low() ? 8 : 18, { spread: 0.6, size: 0.6, up: 2, smoke: 2 }); FX.ring(c.pos.clone().setY(0.08), 0.2, 2, 0.3, { color: KC.fire, alpha: 0.6 }); G.SFX.play('fire', 0.8);
    const D = c.dash = { vel: dir.multiplyScalar(spd), t: dur, noGrav: true, hit: null,
      trail: (f, dt) => {
        el += dt; const k = Math.min(1, el / dur);
        f.pos.y = H * (k < 0.25 ? Math.sin(k / 0.25 * PI / 2) : k > 0.8 ? Math.sin((1 - k) / 0.2 * PI / 2) : 1); f.vel.y = 0;
        const want = steerDir(f, null); if (want) { D.vel.lerp(want.multiplyScalar(spd), Math.min(1, dt * 5)); D.vel.setLength(spd); }
        f.yaw = Math.atan2(D.vel.x, D.vel.z); inArena(f.pos);
        for (const s of ['footL', 'footR']) if (Math.random() < (low() ? 0.4 : 0.9)) FX.flame(f.rig.jointPos(s), 1, { dir: D.vel.clone().multiplyScalar(-0.3).setY(-5), spread: 0.05, size: 0.42, up: 0, life: 0.35 });
        if (Math.random() < 0.5) FX.streak(f.pos.clone().setY(f.pos.y + 1), D.vel.clone().normalize().multiplyScalar(-1), 2, { color: KC.fire, speed: 1 });
        for (const e of foes(f)) if (!done.has(e) && flatD(e.pos, f.pos) < 1.4) { done.add(e); hitOne(f, e, { dmg: p.dmg || 8, kb: 2, up: 2, burn: 1, minor: true }, D.vel.clone().normalize()); FX.flame(e.pos.clone().setY(e.pos.y + 1), 6, { spread: 0.3, size: 0.5, up: 3 }); }
      },
      end: (f) => { f.vel.set(0, 0, 0); if (f0 && alive(f0)) faceTo(f, f0.pos); FX.flame(f.pos.clone().setY(0.1), 8, { spread: 0.5, size: 0.5, up: 1.5 }); } };
  };

  // pista supersônica: estende uma faixa azul no chão e corre por ela; enquanto a pista dura, quem é dono corre o dobro em cima dela
  class SpeedLane {
    constructor(o) {
      Object.assign(this, { len: 14, w: 1.4, dur: 4.5, boost: 1.2 }, o); this.age = 0;
      this.mesh = new T.Group(); this.mesh.position.copy(this.pos).setY(0.04); this.mesh.rotation.y = Math.atan2(this.dir.x, this.dir.z);
      const b = new T.Mesh(FXG.lane, FXM.lane); b.scale.set(this.w, 1, this.len); this.mesh.add(b);
      this.ch = [];
      for (let i = 0; i < (low() ? 5 : 9); i++) { const m = new T.Mesh(FXG.chev, FXM.chev); m.position.y = 0.01; this.mesh.add(m); this.ch.push(m); }
    }
    update(dt) {
      const c = this.owner; this.age += dt; if (!alive(c)) return false;
      const k = this.age / this.dur, n = this.ch.length;
      this.ch.forEach((m, i) => { const u = ((i / n) + this.age * 0.9) % 1; m.position.z = u * this.len; m.visible = u * this.len < this.len * Math.min(1, this.age * 4); });
      this.mesh.children[0].scale.z = this.len * Math.min(1, this.age * 4);
      this.mesh.children.forEach((m) => { m.scale.x = (m === this.mesh.children[0] ? this.w : 1) * (k > 0.85 ? (1 - k) / 0.15 : 1); });
      tv.copy(c.pos).sub(this.pos); const along = tv.x * this.dir.x + tv.z * this.dir.z, side = Math.abs(tv.x * this.dir.z - tv.z * this.dir.x);
      if (along > -0.3 && along < this.len + 0.3 && side < this.w * 0.5 + 0.35 && c.pos.y < 1) {
        if (c.state === 'free' && !c.dash) { c.pos.x += c.vel.x * dt * this.boost; c.pos.z += c.vel.z * dt * this.boost; }
        if (Math.hypot(c.vel.x, c.vel.z) > 3 && Math.random() < 0.6) FX.streak(c.pos.clone().setY(G.rand(0.3, 1.3)), c.vel.clone().setY(0).normalize().multiplyScalar(-1), 2.2, { color: KC.speed, speed: 2 });
      }
      return this.age < this.dur;
    }
  }
  A.xaSpeedLane = (c, p) => {
    const f0 = target(c, 30), len = p.len || 13;
    let dir = steerDir(c, null);
    if (!dir) { dir = f0 ? dirTo(c.pos, f0.pos) : c.fwdV.clone(); dir.applyAxisAngle(Yv, f0 && flatD(c.pos, f0.pos) < len ? 0.35 * (Math.random() < 0.5 ? 1 : -1) : 0); }
    const pos = c.pos.clone().setY(0);
    const end = inArena(pos.clone().addScaledVector(dir, len), 1.2), L = flatD(pos, end);
    G.W.add(new SpeedLane(Object.assign({ owner: c, pos, dir: dir.clone(), len: Math.max(2, L) }, p)));
    G.SFX.play('whoosh', 0.9); FX.ring(pos.clone().setY(0.1), 0.2, 1.6, 0.25, { color: KC.speed });
    c.inv = Math.max(c.inv, 0.25); c.yaw = Math.atan2(dir.x, dir.z);
    c.dash = { vel: dir.clone().multiplyScalar(p.spd || 34), t: L / (p.spd || 34), hit: null,
      trail: (f) => { if (Math.random() < 0.9) FX.streak(f.pos.clone().setY(G.rand(0.3, 1.5)), dir.clone().multiplyScalar(-1), 2.4, { color: KC.speed, speed: 2 }); },
      end: (f) => { f.vel.set(0, 0, 0); if (f0 && alive(f0)) faceTo(f, f0.pos); FX.dust(f.pos, 6, { spread: 0.8 }); } };
  };

  // surfe de cristal: desliza numa trilha de placas de cristal que ficam no chão ferindo e prendendo quem pisa
  class CrystalTrail {
    constructor(o) { Object.assign(this, { dur: 3.2, dmg: 6, tick: 0.45 }, o); this.age = 0; this.acc = 0.2; this.pts = []; this.mesh = new T.Group(); }
    add(p) {
      const m = new T.Mesh(this.pts.length % 2 ? FXG.spikeC : FXG.plate, FXM.crystal); m.position.copy(p).setY(this.pts.length % 2 ? 0 : 0.08); m.rotation.y = Math.random() * PI; m.scale.setScalar(0.05);
      m.userData.t = this.age; this.mesh.add(m); this.pts.push(m);
    }
    update(dt) {
      this.age += dt; const c = this.owner;
      for (const m of this.pts) { const a = this.age - m.userData.t, life = this.dur - m.userData.t; const s = Math.min(1, a * 8) * (this.age > this.dur - 0.4 ? Math.max(0.01, (this.dur - this.age) / 0.4) : 1); m.scale.setScalar(Math.max(0.01, s)); }
      this.acc -= dt;
      if (this.acc <= 0 && alive(c)) {
        this.acc = this.tick;
        for (const f of foes(c)) { if (f.pos.y > 1) continue; if (this.pts.some((m) => flatD(m.position, f.pos) < 0.85)) hitOne(c, f, { dmg: this.dmg, kb: 1, up: 2, minor: true, stun: 0.3, slow: 1 }); }
      }
      return this.age < this.dur && (alive(c) || this.age < 0.5);
    }
  }
  A.xaCrystalSurf = (c, p) => {
    const f0 = target(c, 30), spd = p.spd || 17;
    let dir = steerDir(c, null), dist = p.dist || 10;
    if (!dir) { // sem direcional: vai até o alvo; se ele já está perto, contorna pelo lado
      dir = f0 ? dirTo(c.pos, f0.pos) : c.fwdV.clone();
      if (f0 && flatD(c.pos, f0.pos) < 5.5) { dir.applyAxisAngle(Yv, (Math.random() < 0.5 ? 1 : -1) * 1.15); dist = 8; }
      else if (f0) dist = Math.min(dist, flatD(c.pos, f0.pos) - 1.6);
    }
    const trail = G.W.add(new CrystalTrail(Object.assign({ owner: c }, p)));
    let acc = 0, last = c.pos.clone();
    c.vel.set(0, 0, 0); G.SFX.play('ice', 0.8); FX.debris(c.pos.clone().setY(0.2), low() ? 3 : 6, { speed: 4, size: 0.3, color: 0x8afff0 });
    c.dash = { vel: dir.clone().multiplyScalar(spd), t: dist / spd, noGrav: true, hit: null,
      trail: (f, dt) => {
        f.pos.y = G.damp(f.pos.y, 0.38, 18, dt); f.vel.y = 0; f.yaw = Math.atan2(dir.x, dir.z); inArena(f.pos);
        if ((acc += flatD(f.pos, last)) > 0.6) { acc = 0; trail.add(f.pos.clone().setY(0)); }
        last.copy(f.pos);
        if (Math.random() < 0.7) FX.glow(f.pos.clone().setY(0.2), 1, { color: 0xbafff4, speed: 1.2, size: 0.16 });
      },
      end: (f) => { f.vel.set(0, 0, 0); if (f0 && alive(f0)) faceTo(f, f0.pos); FX.debris(f.pos.clone().setY(0.3), low() ? 3 : 6, { speed: 5, size: 0.35, color: 0x8afff0 }); G.SFX.play('ice', 0.5); } };
  };

  // refração prismática: o peito junta a luz e solta um leque de raios coloridos (o do meio, branco, é o mais forte)
  function prismBeam(a, b, mat, w, life) {
    const g = new T.Group(), m = new T.Mesh(FXG.beam, mat), core = new T.Mesh(FXG.beam, FXM.white), len = a.distanceTo(b);
    for (const q of [m, core]) { q.position.copy(a).lerp(b, 0.5); q.lookAt(b); g.add(q); }
    m.scale.set(w, w, len); core.scale.set(w * 0.3, w * 0.3, len); core.visible = mat === FXM.whiteMain;
    FX.temp(g, life, (e, k) => { const s = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; m.scale.x = m.scale.y = w * s; core.scale.x = core.scale.y = w * 0.3 * s; });
  }
  A.xaPrismBeams = (c, p) => {
    const s = scl(c), a = c.front(0.35 * s, 1.38 * s), len = p.len || 22, n = p.n || 7, spread = p.spread || 1.2;
    const f0 = target(c, len + 2); if (f0) faceTo(c, f0.pos);
    const base = c.yaw, count = new Map(), dirs = [];
    for (let i = 0; i < n; i++) dirs.push({ y: base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread), main: i === (n - 1) / 2 });
    if (p.all) for (const f of foes(c)) if (f !== f0) dirs.push({ y: Math.atan2(f.pos.x - c.pos.x, f.pos.z - c.pos.z), main: true });
    dirs.forEach((d, i) => G.W.later(i * 0.035, () => {
      if (!alive(c)) return;
      const dir = G.fwd(d.y), b = a.clone().addScaledVector(dir, len); b.y = 0.9;
      prismBeam(a, b, d.main ? FXM.whiteMain : RAINBOW[i % RAINBOW.length], d.main ? 0.4 : 0.16, 0.55);
      FX.glow(b, 4, { color: 0xeafff8, speed: 3 });
      for (const f of foes(c)) {
        tv.copy(f.pos).sub(c.pos).setY(0); const along = tv.dot(dir); if (along < 0 || along > len) continue;
        if (Math.abs(tv.x * dir.z - tv.z * dir.x) > (d.main ? 1.0 : 0.65)) continue;
        const k = count.get(f) || 0; if (k >= 2) continue; count.set(f, k + 1);
        hitOne(c, f, { dmg: d.main ? p.dmg || 36 : p.dmg2 || 14, kb: d.main ? 10 : 3, up: d.main ? 4 : 1, stun: 0.5 }, dir);
      }
    }, c));
    FX.flash(a, 0xeafff8, 1.1, 0.25); FX.shake(0.35); G.SFX.play('zap', 0.9); G.SFX.play('chosen', 0.5);
  };

  // pilar arrancado: puxa uma coluna de pedra do chão e gira com ela num arco largo; a coluna segue as mãos
  A.xaPillar = (c, p) => {
    const g = new T.Group(), m = new T.Mesh(FXG.pillar, FXM.stone); g.add(m);
    const dur = p.dur || 0.75, s = scl(c);
    FX.dust(c.front(0.8, 0), 10, { spread: 1 }); FX.debris(c.front(0.8, 0.2), low() ? 3 : 6, { speed: 6 }); FX.crack(c.front(0.9, 0), 1.6, 3); G.SFX.play('rock', 0.9);
    const ch = new T.Vector3(), hd = new T.Vector3();
    FX.temp(g, dur, (e, k) => {
      if (!alive(c) || c.state !== 'move') { g.visible = false; return; }
      hd.copy(c.handPos('L')).add(c.handPos('R')).multiplyScalar(0.5); ch.copy(c.rig.jointPos('chest'));
      const d = hd.clone().sub(ch); d.y *= 0.6; d.normalize();
      g.position.copy(hd).addScaledVector(d, 1.15 * s); g.lookAt(hd.clone().addScaledVector(d, 3)); m.rotation.x = PI / 2;
      g.scale.setScalar(s * Math.min(1, 0.2 + k * 6) * 0.8);
    });
    G.W.later(p.at || 0.3, () => {
      if (!alive(c) || c.state !== 'move') return;
      FX.arc(c.pos, 3 * s, c.yaw - PI / 2 - 1.9, c.yaw - PI / 2 + 1.9, 1.2 * s, { th: 0.18, color: 0xd9a45a, alpha: 0.7, life: 0.3, spin: -4 }); FX.shake(0.4); G.SFX.play('heavy', 0.8); G.SFX.play('whoosh', 0.8);
      for (const f of foes(c)) {
        const d = flatD(f.pos, c.pos); if (d > (p.reach || 3.6) * s) continue;
        if (d > 1 && dirTo(c.pos, f.pos).dot(c.fwdV) < -0.35) continue;
        hitOne(c, f, { dmg: p.dmg || 26, kb: p.kb || 14, up: p.up || 5, heavy: true, stun: 0.6 }, dirTo(c.pos, f.pos));
      }
    }, c);
    G.W.later(dur, () => { FX.debris(c.front(2 * s, 1.2 * s), low() ? 4 : 8, { speed: 5, size: 0.4 }); FX.dust(c.front(2 * s, 0.4), 6, { spread: 1.2 }); }, c);
  };

  // muralha de fogo: linha de chamas na frente; queima e deixa lento quem cruza e queima projéteis inimigos
  class FireWall {
    constructor(o) {
      Object.assign(this, { w: 6, dur: 3.5, tick: 0.3, dmg: 4 }, o); this.age = 0; this.acc = 0;
      this.mesh = new T.Group(); this.mesh.position.copy(this.pos).setY(0); this.mesh.rotation.y = this.yaw;
      this.fl = [];
      const n = low() ? 5 : 8;
      for (let i = 0; i < n; i++) { const m = new T.Mesh(FXG.flame, flameWallM); m.position.x = (i / (n - 1) - 0.5) * this.w; m.userData.s = G.rand(0.8, 1.2); m.userData.ph = Math.random() * 6; this.mesh.add(m); this.fl.push(m); }
      this.ax = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); // ao longo da muralha
    }
    update(dt) {
      this.age += dt; const k = this.age / this.dur;
      const rise = Math.min(1, this.age / 0.2) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      for (const m of this.fl) { const s = m.userData.s, f = 1 + Math.sin(this.age * 18 + m.userData.ph) * 0.12; m.scale.set(s * f, s * rise * (1 + (f - 1) * 2), s * f); }
      if (Math.random() < (low() ? 0.3 : 0.8)) FX.flame(this.pos.clone().addScaledVector(this.ax, G.rand(-0.5, 0.5) * this.w).setY(0.3), 1, { spread: 0.3, size: 0.6, up: 3 });
      const inWall = (p, pad = 0.3) => { tv.copy(p).sub(this.pos); const along = tv.x * this.ax.x + tv.z * this.ax.z, side = Math.abs(tv.x * this.ax.z - tv.z * this.ax.x); return Math.abs(along) < this.w / 2 + pad && side < 0.75 + pad; };
      // projéteis inimigos queimam ao cruzar
      for (const e of G.W.ents) {
        if (e === this || e.dead || !e.vel || !e.pos || !e.owner || e.owner === this.owner || e.solid || typeof e.die !== 'function') continue;
        if (e.pos.y < 2.6 && inWall(e.pos, 0)) { FX.flame(e.pos, 6, { spread: 0.4, size: 0.5 }); try { e.die(); } catch (er) { e.dead = true; } e.dead = true; }
      }
      this.acc -= dt;
      for (const f of foes(this.owner)) {
        if (!inWall(f.pos) || f.pos.y > 2.4) continue;
        f.slowT = Math.max(f.slowT, 0.4);
        if (this.acc <= 0) hitOne(this.owner, f, { dmg: this.dmg, kb: 2, minor: true, burn: this.burn, stun: 0.2 });
      }
      if (this.acc <= 0) this.acc = this.tick;
      return this.age < this.dur && alive(this.owner);
    }
  }
  const flameWallM = flatM(0.82);
  A.xaFireWall = (c, p) => {
    const f0 = target(c, 20); if (f0) faceTo(c, f0.pos);
    const pos = inArena(c.front(p.dist || 3.2, 0)).setY(0);
    const w = G.W.add(new FireWall(Object.assign({ owner: c, pos, yaw: c.yaw }, p)));
    FX.flame(pos.clone().setY(0.4), low() ? 10 : 24, { spread: 1.6, size: 0.7, up: 4, smoke: 3 });
    G.SFX.play('fire', 0.9); FX.shake(0.25);
    if (p.dmg0) for (const f of foes(c)) { tv.copy(f.pos).sub(pos); if (Math.abs(tv.x * w.ax.x + tv.z * w.ax.z) < w.w / 2 + 0.4 && Math.abs(tv.x * w.ax.z - tv.z * w.ax.x) < 1.1) hitOne(c, f, { dmg: p.dmg0, kb: 3, up: p.up || 5, burn: p.burn }); }
  };

  // erupção: coluna de fogo que sobe do chão na frente
  A.xaErupt = (c, p) => {
    const pt = inArena(c.front(p.dist || 1.4, 0)).setY(0);
    FX.flame(pt.clone().setY(0.2), low() ? 12 : 30, { spread: 0.45, size: 0.8, up: 9, life: 0.8, smoke: 3 });
    FX.crack(pt, 2.2, 3); FX.flash(pt.clone().setY(1.2), 0xffa040, 1.2, 0.2);
    G.omniNova(c, pt, { kind: 'fire', r: p.r || 1.6, dmg: p.dmg || 8, kb: 2, up: p.up || 6, burn: p.burn || 1, skip: p.skip });
  };

  // buffs em si mesmo com visual: armadura, força, escudo, reflexo, invulnerável e aura de calor
  function shell(c, kind, dur, still) {
    const g = new T.Group(); const m = new T.Mesh(FXG.shell, kind === 'crystal' ? FXM.shellCry : kind === 'fire' ? FXM.shellFire : FXM.shellTech); g.add(m);
    FX.temp(g, dur, (e, k) => {
      const s = scl(c), pop = Math.min(1, k * dur * 8); g.position.copy(c.pos).setY(c.pos.y + 1.0 * s);
      const f = kind === 'fire' ? 1 + Math.sin(G.W.time * 20) * 0.04 : 1;
      m.scale.set(0.9 * s * pop * f, 1.2 * s * pop * f, 0.9 * s * pop * f); m.rotation.y += 0.015;
      g.visible = alive(c) && (!still || still());
    });
  }
  A.xaBuff = (c, p) => {
    const hp = c.pos.clone().setY(c.pos.y + 1.2 * scl(c)), col = KC[p.kind] || 0xffffff, dur = p.dur || 3;
    if (p.armor) c.addBuff('armor', dur, { val: p.armor });
    if (p.power) c.addBuff('power', dur, { val: p.power });
    if (p.shield) c.addBuff('shieldHp', dur, { hp: p.shield });
    if (p.reflect) c.addBuff('reflect', p.reflect);
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    if (p.heal) { const h = c.maxHp * p.heal; c.hp = Math.min(c.maxHp, c.hp + h); FX.text(hp.clone().setY(hp.y + 1), '+' + Math.round(h), 'heal'); }
    if (p.aura) {
      const a = p.aura;
      c.addBuff('xaAura', dur, { acc: 0.2, tick: (f, dt, b) => {
        if (Math.random() < (low() ? 0.25 : 0.6)) { const an = Math.random() * 6.28; FX.flame(f.pos.clone().add(new T.Vector3(Math.cos(an) * a.r * 0.6, 0.2, Math.sin(an) * a.r * 0.6)), 1, { spread: 0.2, size: 0.5, up: 2.5 }); }
        if ((b.acc -= dt) > 0) return; b.acc = a.tick || 0.4;
        for (const e of foes(f)) if (flatD(e.pos, f.pos) < a.r + 0.3 && e.pos.y < f.pos.y + 2.5) hitOne(f, e, { dmg: a.dmg || 4, kb: 3, minor: true, burn: a.burn, stun: 0.15 });
      } });
    }
    if (p.shell === 'crystal') shell(c, 'crystal', dur, () => !!(c.buffs.armor || c.buffs.reflect));
    else if (p.shell === 'fire') shell(c, 'fire', dur, () => !!c.buffs.armor);
    else if (p.shell === 'tech') shell(c, 'tech', dur, () => !!(c.buffs.shieldHp && c.buffs.shieldHp.hp > 0));
    if (p.text) FX.text(hp.clone().setY(hp.y + 1.3), p.text, 'omni');
    if (p.roar) { for (let i = 0; i < 3; i++) G.W.later(i * 0.08, () => FX.ring(c.pos.clone().setY(c.pos.y + 1.6 * scl(c)), 0.4, 3 + i, 0.4, { color: 0xffb08a, alpha: 0.5, vertical: G.v3(0, 1, 0) }), c); FX.shake(0.4); G.SFX.play('umhowl', 0.7); }
    if (p.kind === 'fire') FX.flame(hp, low() ? 8 : 18, { spread: 0.8, size: 0.6, up: 3 });
    FX.flash(hp, col, 1.2, 0.2); FX.glow(hp, low() ? 6 : 14, { color: col, speed: 3 });
    G.SFX.play(p.heal ? 'chi' : 'super', 0.5);
  };

  // corrida em círculos em volta do alvo (velocista): p.laps, r, dur, dmg (por passada), endBehind, inv
  A.xaCircle = (c, p) => {
    const f0 = target(c, 30);
    const ctr = (f0 ? f0.pos.clone() : c.front(3, 0)).setY(0);
    let ang = Math.atan2(c.pos.x - ctr.x, c.pos.z - ctr.z);
    const R = p.r || 2.4, dur = p.dur || 1, sg = Math.random() < 0.5 ? 1 : -1;
    const r0 = Math.max(1, flatD(c.pos, ctr)), w = sg * (p.laps || 1) * Math.PI * 2 / dur;
    const last = new Map(); let el = 0;
    if (p.inv) c.inv = Math.max(c.inv, p.inv);
    G.SFX.play('whoosh', 0.8); FX.ring(c.pos.clone().setY(0.1), 0.2, 1.6, 0.25, { color: KC.speed });
    c.dash = { vel: new T.Vector3(), t: dur, hit: null,
      trail: (f, dt) => {
        el += dt; ang += w * dt;
        const cc = p.follow && f0 && alive(f0) ? f0.pos : ctr, rr = G.lerp(r0, R, Math.min(1, el / 0.15));
        f.pos.x = cc.x + Math.sin(ang) * rr; f.pos.z = cc.z + Math.cos(ang) * rr; inArena(f.pos);
        f.yaw = Math.atan2(Math.cos(ang) * sg, -Math.sin(ang) * sg);
        if (Math.random() < 0.8) FX.streak(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.5)), f.fwdV.multiplyScalar(-1), 2.2, { color: KC.speed, speed: 2 });
        if (p.swirl && Math.random() < 0.7) FX.swirl(cc.clone().setY(0.1), R * 0.9, 3, low() ? 1 : 3, { w: 9 * sg, size: 0.3, color: 0x9ad0ff, alpha: 0.35, dust: 1 });
        if (p.pull) for (const e of foes(f)) { // o vento do ciclone puxa para o centro
          const d = flatD(e.pos, cc); if (d > R + 1.5 || e.boss) continue;
          e.slowT = Math.max(e.slowT, 0.3); if (d > 0.4) { const v = dirTo(e.pos, cc).multiplyScalar(Math.min(d, 5 * dt)); e.pos.x += v.x; e.pos.z += v.z; }
        }
        if (p.dmg) for (const e of foes(f)) {
          if (G.bodyDist(e, f.pos.clone().setY(f.pos.y + 1)) > 1.4 && flatD(e.pos, cc) > R + 0.5) continue; // perto dele ou dentro do círculo
          const lt = last.get(e); if (lt != null && G.W.time - lt < (p.gap || 0.3)) continue;
          last.set(e, G.W.time); hitOne(f, e, { dmg: p.dmg, kb: 1.5, stun: 0.35, minor: true }, f.fwdV);
        }
      },
      end: (f) => {
        if (f0 && alive(f0)) faceTo(f, f0.pos);
        FX.dust(f.pos, 6, { spread: 0.8 });
        if (p.endBoom) { const cc = p.follow && f0 && alive(f0) ? f0.pos.clone() : ctr; FX.swirl(cc.clone().setY(0.1), R, 4, low() ? 8 : 20, { w: 12 * sg, size: 0.4, color: 0xbfe0ff, alpha: 0.45, up: 6 }); G.omniNova(f, cc, Object.assign({ kind: 'sonic' }, p.endBoom)); }
        if (p.endHit && f0 && alive(f0) && flatD(f.pos, f0.pos) < 4) { FX.flash(f0.pos.clone().setY(f0.pos.y + 1.1), KC.speed, 1.4, 0.15); hitOne(f, f0, p.endHit, dirTo(f.pos, f0.pos)); }
      } };
  };

  // rasteira giratória: acerta todos em volta, rente ao chão
  A.xaSweep = (c, p) => {
    const r = p.r || 2.5;
    FX.arc(c.pos, r * 0.75, 0, 6.28, 0.35, { th: 0.12, color: KC[p.kind] || 0xffffff, alpha: 0.8, life: 0.3, spin: 14 });
    FX.dust(c.pos.clone().setY(0.1), low() ? 6 : 12, { spread: r });
    G.SFX.play('whoosh', 0.8);
    for (const f of foes(c)) if (flatD(f.pos, c.pos) < r + 0.35 && f.pos.y < c.pos.y + 1.2) hitOne(c, f, p, dirTo(c.pos, f.pos));
  };

  // o mundo fica lento: inimigos perto andam e golpeiam mais devagar; o velocista ganha força
  A.xaSlowWorld = (c, p) => {
    const r = p.r || 14, dur = p.dur || 3.5;
    FX.flash(c.pos.clone().setY(1.2), 0x5ab8ff, 3, 0.3);
    for (let i = 0; i < 3; i++) G.W.later(i * 0.1, () => FX.ring(c.pos.clone().setY(0.1), 0.5, r * (0.5 + i * 0.25), 0.6, { color: 0x9ad8ff, alpha: 0.5 }), c);
    FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'MUNDO LENTO', 'omni');
    if (c.isP && FX.screen) FX.screen('rgba(80,160,255,.35)', 0.8);
    G.SFX.play('chosen', 0.6);
    c.addBuff('power', dur, { val: p.power || 0.2 });
    for (const f of foes(c)) {
      if (flatD(f.pos, c.pos) > r) continue;
      hitOne(c, f, { dmg: p.dmg || 5, kb: 0, minor: true, stun: 0.2 });
      f.slowT = Math.max(f.slowT, dur);
      const ob = f.buffs.xaSlow; if (ob) { delete f.buffs.xaSlow; if (ob.end) ob.end(f, ob); } // reaplicar não acumula
      const t0 = f.tempo; f.tempo = t0 * 0.6;
      f.addBuff('xaSlow', dur, { tick: (q) => { if (Math.random() < (low() ? 0.1 : 0.3)) FX.glow(q.pos.clone().setY(q.pos.y + G.rand(0.3, 1.8)), 1, { color: 0x9ad8ff, speed: 0.3, size: 0.2 }); }, end: (q) => { q.tempo = t0; } });
    }
  };

  // ida e volta: atravessa o alvo várias vezes; na última passada joga para cima
  A.xaZig = (c, p) => {
    let left = p.n || 8;
    const go = () => {
      if (!alive(c) || c.state !== 'move') return;
      left--; const last = left <= 0;
      A.oDash(c, { kind: 'speed', to: 'behind', dist: p.dist || 8, spd: p.spd || 36, dmg: last ? p.finDmg || 26 : p.dmg || 8, kb: last ? 9 : p.kb || 1, up: last ? 9 : 0, stun: 0.6, inv: 0.12,
        onEnd: (f) => {
          FX.ring(f.pos.clone().setY(0.1), 0.2, 1.2, 0.2, { color: KC.speed });
          if (!last) go();
          else { FX.flash(f.pos.clone().setY(1.2), KC.speed, 2.5, 0.25); FX.shake(0.5); G.SFX.play('heavy', 0.7); }
        } });
    };
    go();
  };

  // tempestade de punhos: os quatro braços socam sem parar quem está na frente
  A.xaFlurry = (c, p) => {
    const n = p.n || 14;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.07), () => {
      if (!alive(c) || c.state !== 'move') return;
      const s = scl(c), side = (i % 2 ? 0.3 : -0.3) * s, hy = (i % 4 < 2 ? 1.25 : 0.9) * s;
      const pt = c.front(1.15 * s, hy, side);
      FX.flash(pt, 0xffb08a, 0.45, 0.08); FX.glow(pt, 3, { color: 0xff7a4a, speed: 3 });
      if (i % 3 === 0) FX.ring(pt.clone(), 0.1, 0.8, 0.15, { color: 0xffe0c0, alpha: 0.5, vertical: c.fwdV });
      G.SFX.play('hit', 0.35);
      for (const f of foes(c)) {
        if (G.bodyDist(f, pt) > 1.5 * s) continue;
        hitOne(c, f, { dmg: p.dmg || 3.5, kb: 0.3, stun: 0.45, minor: i % 2 === 1 }, c.fwdV);
        if (!f.boss) { f.vel.x *= 0.2; f.vel.z *= 0.2; }
      }
    }, c);
  };

  // rocha arrancada do chão, erguida e arremessada em arco
  A.xaHeldRock = (c, p) => {
    const g = new T.Group(); const m = new T.Mesh(FXG.heldRock, FXM.stone); g.add(m);
    const hold = p.hold || 0.4, at = () => c.front(0.15 * scl(c), 2.2 * scl(c));
    FX.dust(c.front(0.8, 0), 10, { spread: 1 }); FX.debris(c.front(0.8, 0.2), low() ? 3 : 6, { speed: 5 }); FX.crack(c.front(0.8, 0), 1.6, 3);
    G.SFX.play('rock', 0.8);
    FX.temp(g, hold, (e, k) => { g.position.copy(at()); const sc = (p.size || 1) * Math.min(1, 0.3 + k * 3); g.scale.setScalar(sc); m.rotation.y += 0.05; g.visible = alive(c) && c.state === 'move'; });
    G.W.later(hold, () => {
      if (!alive(c) || c.state !== 'move') return;
      const s = new G.OmniShot({ owner: c, pos: at(), kind: 'rock', r: 0.75 * (p.size || 1), dmg: p.dmg || 28, kb: 9, up: 4, spd: p.spd || 15, grav: p.arc || 16, boom: p.boom || 2.2, boomDmg: p.boomDmg || 14, life: 3 });
      s.aimNow(); G.W.add(s); G.SFX.play('whoosh', 0.8);
    }, c);
  };

  // infectar: uma gota de nanomáquinas que invade o alvo — dano contínuo, chi drenado e golpes travados
  A.xaInfect = (c, p) => {
    const f0 = target(c, 20); if (f0) faceTo(c, f0.pos);
    const s = new G.OmniShot({ owner: c, pos: c.handPos('R').add(c.fwdV.multiplyScalar(0.3)), kind: 'atom', r: 0.22, dmg: p.dmg || 8, kb: 2, up: 1, spd: 24, life: 2 });
    s.aimNow();
    s.onHit = (q, f, res) => { if (ok(res) || res === 'armor') infect(c, f, p); };
    G.W.add(s); G.SFX.play('zap', 0.6);
  };
  function infect(c, f, p) {
    if (!alive(f)) return;
    const dur = p.dur || 3, dps = p.dps || 6;
    f.chi = Math.max(0, f.chi - (p.drain || 15));
    if (p.hack && f.cds && f.deck) for (const id of f.deck) if (id && G.MOVES[id]) f.cds[id] = Math.max(f.cds[id] || 0, 0) + p.hack;
    f.slowT = Math.max(f.slowT, p.slow || 2);
    FX.text(f.pos.clone().setY(f.pos.y + 2.6), 'SISTEMA INFECTADO', 'omni');
    f.addBuff('xaInfect', dur, { acc: 0, tick: (q, dt, b) => {
      if (q.state === 'dead') return;
      if (Math.random() < (low() ? 0.2 : 0.5)) FX.glow(q.pos.clone().add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(0.3, 1.7), G.rand(-0.3, 0.3))), 1, { color: 0x3aff6a, speed: 0.6, size: 0.16 });
      b.acc += dt;
      if (b.acc >= 0.5) {
        b.acc = 0; const d = dps * 0.5;
        q.hp -= d; FX.text(q.pos.clone().setY(q.pos.y + 1.8), Math.round(d) + '', 'omni');
        if (alive(c)) c.chi = Math.min(c.maxChi, c.chi + 0.5);
        if (q.hp <= 0 && q.remote) q.hp = 1;
        if (q.hp <= 0) { q.hp = 0; q.die(G.fwd(q.yaw).multiplyScalar(-1), {}); }
      }
    } });
  }

  // escorrer: vira uma poça de gosma, desliza por baixo dos golpes e sai atrás do alvo
  A.xaMelt = (c, p) => {
    const f0 = target(c, 20);
    let dir = c.fwdV, dist = p.dist || 7;
    if (f0) { dir = dirTo(c.pos, f0.pos); faceTo(c, f0.pos); dist = Math.min(flatD(c.pos, f0.pos) + 2, dist + 3); }
    const T0 = p.t || 0.42, spd = dist / T0; // tempo fixo de poça: a animação de derreter/reformar casa com ele
    c.inv = Math.max(c.inv, T0 + 0.25); c.hidden = true; c.rig.setVisible(false); // poça: atravessa o alvo (sem empurrão entre corpos) e o corpo some
    const pud = new T.Group(); const m = new T.Mesh(FXG.disc, FXM.puddle); m.rotation.x = -Math.PI / 2; pud.add(m);
    FX.temp(pud, T0 + 0.3, (e, k) => { pud.position.copy(c.pos).setY(0.03); const s = Math.sin(Math.min(1, k * 1.2) * Math.PI); m.scale.set(1.05 * s + 0.05, 0.85 * s + 0.05, 1); });
    G.SFX.play('splash', 0.7);
    c.dash = { vel: dir.clone().multiplyScalar(spd), t: T0, hit: null,
      trail: (f) => { if (Math.random() < 0.6) FX.glow(f.pos.clone().setY(0.15), 1, { color: 0x3aff6a, speed: 0.6, size: 0.18 }); if (Math.random() < 0.3) FX.splash(f.pos.clone().setY(0.1), 2, { speed: 1.5, size: 0.18, noGlow: true }); },
      end: (f) => { f.hidden = false; f.rig.setVisible(true); if (f0 && alive(f0)) faceTo(f, f0.pos); FX.glow(f.pos.clone().setY(0.6), 10, { color: 0x3aff6a, speed: 3 }); if (p.slowR) for (const e of foes(f)) if (flatD(e.pos, f.pos) < p.slowR) e.slowT = Math.max(e.slowT, 1.5); } };
  };

  // torreta: brota da gosma do Circuito — tripé, cabeça giratória com cano e linhas verdes; atira laser no alvo
  let GTU = null;
  const turretGeo = () => GTU || (GTU = {
    base: mergeC([...[0, 1, 2].map((i) => { const a = i * 2.094; return rod([0, 0.55, 0], [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], 0.045, 0.03, 0x1c2228); }), [cyl(0.13, 0.17, 0.22, 8), M4(0, 0.6, 0), 0x0b0d0f],
      [tor(0.16, 0.016, 5, 16), M4(0, 0.68, 0, PI / 2), 0x3aff6a, 1.8], ...[0, 1, 2].map((i) => { const a = i * 2.094; return [sph(0.035, 6, 4), M4(Math.sin(a) * 0.5, 0.02, Math.cos(a) * 0.5), 0x3aff6a, 2]; })]),
    head: mergeC([[box(0.32, 0.22, 0.38), null, 0x0b0d0f], [box(0.2, 0.06, 0.3), M4(0, 0.13, -0.02), 0x1c2228], [cyl(0.055, 0.065, 0.55, 8), M4(0, 0, 0.42, PI / 2), 0x1c2228], [cyl(0.04, 0.05, 0.5, 8), M4(0.13, -0.05, 0.36, PI / 2), 0x1c2228],
      [tor(0.065, 0.014, 5, 10), M4(0, 0, 0.68), 0x3aff6a, 2.2], [box(0.33, 0.02, 0.02), M4(0, 0.05, 0.12), 0x3aff6a, 1.6], [box(0.02, 0.02, 0.36), M4(0.165, 0, 0), 0x3aff6a, 1.6], [box(0.02, 0.02, 0.36), M4(-0.165, 0, 0), 0x3aff6a, 1.6], [sph(0.045, 8, 6), M4(0, 0.07, 0.19), 0x3aff6a, 2.6]]),
  });
  class XaTurret {
    constructor(o) {
      Object.assign(this, { dur: 5, gap: 0.6, dmg: 8, range: 18 }, o); this.t = 0; this.acc = 0.5;
      const g = turretGeo(), mat = circuitoGeo().mats.body;
      this.mesh = new T.Group(); this.mesh.position.copy(this.pos).setY(0);
      this.mesh.add(new T.Mesh(g.base, mat)); this.head = new T.Mesh(g.head, mat); this.head.position.y = 0.82; this.mesh.add(this.head);
      this.head.rotation.y = this.yaw || 0;
    }
    update(dt) {
      const c = this.owner; this.t += dt; if (!alive(c)) return false;
      const grow = Math.min(1, this.t * 4) * (this.t > this.dur - 0.25 ? Math.max(0.01, (this.dur - this.t) / 0.25) : 1); this.mesh.scale.set(grow, grow, grow);
      let f = null, bd = this.range; for (const e of foes(c)) { const d = flatD(e.pos, this.pos); if (d < bd) { bd = d; f = e; } }
      if (f) this.head.rotation.y += G.angDiff(this.head.rotation.y, Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z)) * Math.min(1, dt * 10);
      if ((this.acc -= dt) <= 0 && f && this.t > 0.3) {
        this.acc = this.gap;
        const yaw = this.head.rotation.y, a = this.pos.clone().setY(0.82).add(G.v3(Math.sin(yaw) * 0.72, 0, Math.cos(yaw) * 0.72));
        const aim = f.pos.clone().setY(f.pos.y + 1).sub(a).normalize();
        G.W.add(new G.OmniShot({ owner: c, pos: a, vel: aim.multiplyScalar(34), t: 0, kind: 'laser', r: 0.16, dmg: this.dmg, kb: 2, up: 0.5, life: 1.2 }));
        FX.flash(a, 0x3aff6a, 0.5, 0.08); G.SFX.play('zap', 0.3);
      }
      if (this.t < this.dur) return true;
      FX.glow(this.pos.clone().setY(0.8), 10, { color: 0x3aff6a, speed: 3 }); FX.splash(this.pos.clone().setY(0.2), 6, { speed: 2, size: 0.18, noGlow: true });
      return false;
    }
  }
  A.xaTurret = (c, p) => {
    const f0 = target(c, 30); if (f0) faceTo(c, f0.pos);
    const pos = inArena(c.front(p.dist || 1.4, 0, p.side || 0.6)).setY(0);
    G.W.add(new XaTurret(Object.assign({ owner: c, pos, yaw: c.yaw }, p)));
    FX.glow(pos.clone().setY(0.5), low() ? 8 : 16, { color: 0x3aff6a, speed: 3 }); FX.splash(pos.clone().setY(0.1), 6, { speed: 2, size: 0.2, noGlow: true }); G.SFX.play('clank', 0.8);
  };

  // fusão com tanque: o corpo vira um tanque blindado por alguns segundos
  A.xaTank = (c, p) => {
    c._xaTankUntil = G.W.time + (p.dur || 2.6);
    c.addBuff('armor', p.dur || 2.6, { val: 0.5 });
    FX.glow(c.pos.clone().setY(0.8), low() ? 10 : 22, { color: 0x3aff6a, speed: 4 }); FX.text(c.pos.clone().setY(c.pos.y + 2.8), 'FUSÃO: TANQUE', 'omni');
    FX.ring(c.pos.clone().setY(0.1), 0.4, 3, 0.4, { color: 0x3aff6a, alpha: 0.7 });
    G.SFX.play('clank', 0.9); FX.shake(0.35);
  };

  // =====================================================================================
  // BRASA (11) — corpo de rocha vulcânica com rachaduras de lava e cabeça em chamas
  // =====================================================================================
  let GB = null;
  function brasaGeo() {
    if (GB) return GB;
    const R = 0x4a2a1c, R2 = 0x6c3c26, R3 = 0x2c1610, LV = 0xff5a10, HOT = 0xffc040;
    const vein = (x, y, z, h, rz = 0, gl = 1.3) => [box(0.018, h, 0.018), M4(x, y, z, 0, 0, rz), LV, gl];
    const arm = (s) => mergeC([[dod(0.125), M4(0.035 * s, 0.04, 0, 0.3, 0.2, 0, 1.3, 1.0, 1.15), R2], [dod(0.07), M4(0.1 * s, 0.1, -0.02, 0.5, 0, 0.3 * s), R3], seg(0.3, 0.088, 0.074, R),
      vein(0.083 * s, -0.15, 0.02, 0.18, 0.15 * s), vein(-0.03 * s, -0.2, 0.078, 0.12, -0.3 * s), [tor(0.077, 0.015, 5, 14), M4(0, -0.29, 0, PI / 2), LV, 1.3], [dod(0.06), M4(0.04 * s, -0.12, -0.06), R3]]);
    const fore = (s) => mergeC([seg(0.27, 0.078, 0.064, R2), [dod(0.088), M4(0, -0.12, 0, 0, 0, 0, 1.05, 1.5, 1.05), R], vein(0.064 * s, -0.12, 0.04, 0.16, 0.25 * s), vein(-0.055 * s, -0.16, -0.03, 0.1, -0.2 * s),
      [tor(0.066, 0.015, 5, 12), M4(0, -0.255, 0, PI / 2), LV, 1.4], [cone(0.03, 0.08, 5), M4(0.06 * s, -0.08, -0.04, 0.3, 0, -1.2 * s), R3]]);
    const hand = () => mergeC([[dod(0.06), M4(0, -0.055, 0.01, 0, 0, 0, 1.2, 1.05, 1.15), R], ...[0, 1, 2, 3].map((i) => [box(0.025, 0.04, 0.034), M4((i - 1.5) * 0.027, -0.105, 0.028), R3]),
      [box(0.026, 0.05, 0.032), M4(0, -0.05, 0.064, 0.4, 0, 0), R2], [box(0.1, 0.012, 0.012), M4(0, -0.084, 0.05), HOT, 1.8]]);
    const leg = (s) => mergeC([seg(0.45, 0.125, 0.095, R), [dod(0.1), M4(0.02 * s, -0.1, 0.04, 0, 0, 0, 1.3, 1.4, 1.2), R2], vein(0.095 * s, -0.22, 0.03, 0.26, 0.1 * s), vein(-0.02 * s, -0.3, 0.1, 0.14, -0.2), [dod(0.085), M4(0, -0.45, 0.06), R2]]);
    const shin = (s) => mergeC([seg(0.42, 0.095, 0.072, R2), [box(0.11, 0.28, 0.06), M4(0, -0.18, 0.06, 0.05), R], vein(0, -0.2, 0.094, 0.2), [tor(0.077, 0.015, 5, 12), M4(0, -0.39, 0, PI / 2), LV, 1.3], vein(-0.075 * s, -0.22, 0, 0.18, 0.1)]);
    const foot = () => mergeC([[box(0.125, 0.08, 0.22), M4(0, -0.04, 0.05), R], [dod(0.055), M4(0, -0.03, 0.17, 0, 0, 0, 1.3, 0.8, 0.9), R2], [box(0.1, 0.012, 0.012), M4(0, -0.035, 0.168), HOT, 1.6], [box(0.1, 0.06, 0.07), M4(0, -0.04, -0.05), R3]]);
    GB = {
      hips: mergeC([[dod(0.185), M4(0, -0.03, 0, 0, 0.3, 0, 1.25, 0.8, 1), R], [tor(0.18, 0.025, 5, 18), M4(0, 0.06, 0, PI / 2, 0, 0, 1.06, 0.85, 1), LV, 1.3], [box(0.15, 0.13, 0.05), M4(0, -0.07, 0.15, -0.15), R2], vein(0, -0.07, 0.18, 0.08)]),
      spine: mergeC([[ico(0.165), M4(0, 0.08, 0, 0, 0, 0, 1.12, 1, 0.86), R2], ...[[0.045, 0.035], [-0.045, 0.035], [0.045, 0.11], [-0.045, 0.11]].map(([x, y]) => [box(0.075, 0.06, 0.04), M4(x, y, 0.13), R]), [box(0.012, 0.15, 0.012), M4(0, 0.07, 0.14), LV, 1.5], [box(0.17, 0.012, 0.012), M4(0, 0.073, 0.135), LV, 1.3]]),
      chest: mergeC([[dod(0.21), M4(0, 0.13, 0, 0, 0.2, 0, 1.5, 1.08, 0.88), R], [ico(0.105), M4(0.1, 0.16, 0.085, 0, 0, 0, 1.2, 0.85, 0.72), R2], [ico(0.105), M4(-0.1, 0.16, 0.085, 0, 0, 0, 1.2, 0.85, 0.72), R2],
        [box(0.022, 0.26, 0.02), M4(0, 0.1, 0.17), LV, 1.3], [box(0.016, 0.15, 0.02), M4(0.075, 0.03, 0.155, 0, 0, 0.6), LV, 1.2], [box(0.016, 0.15, 0.02), M4(-0.075, 0.03, 0.155, 0, 0, -0.6), LV, 1.2],
        [oct(0.05), M4(0, 0.2, 0.17), HOT, 2.2], [dod(0.12), M4(0.2, 0.27, -0.01, 0.3, 0, 0, 1.15, 0.85, 1.1), R2], [dod(0.12), M4(-0.2, 0.27, -0.01, 0.3, 0, 0, 1.15, 0.85, 1.1), R2],
        [cyl(0.075, 0.1, 0.16, 7), M4(0, 0.31, 0), R2], [dod(0.13), M4(0, 0.2, -0.1, 0, 0, 0, 1.45, 1.05, 0.8), R], [box(0.012, 0.2, 0.012), M4(0.08, 0.17, -0.19, 0, 0, 0.3), LV, 1.2], [box(0.012, 0.2, 0.012), M4(-0.08, 0.17, -0.19, 0, 0, -0.3), LV, 1.2]]),
      head: mergeC([[ico(0.138), M4(0, 0.1, 0, 0, 0, 0, 0.95, 1.05, 1.02), R], [box(0.15, 0.065, 0.13), M4(0, 0.02, 0.045), R2], [box(0.22, 0.04, 0.07), M4(0, 0.14, 0.1, 0.25), R3], [box(0.05, 0.05, 0.05), M4(0, 0.09, 0.13, 0.5), R2],
        [sph(0.028, 8, 6), M4(0.05, 0.112, 0.12, 0, 0, -0.25, 1.5, 0.6, 0.6), HOT, 2.4], [sph(0.028, 8, 6), M4(-0.05, 0.112, 0.12, 0, 0, 0.25, 1.5, 0.6, 0.6), HOT, 2.4],
        [box(0.09, 0.014, 0.02), M4(0, 0.035, 0.115), LV, 1.8], [cone(0.03, 0.08, 5), M4(0.12, 0.05, 0.02, 0, 0, -1.8), R3], [cone(0.03, 0.08, 5), M4(-0.12, 0.05, 0.02, 0, 0, 1.8), R3]]),
      flameHead: mergeC([[cone(0.15, 0.5, 7), M4(0, 0.13, -0.05, -0.35), 0xe8400c], [cone(0.08, 0.3, 6), M4(0.09, 0.13, -0.02, -0.25, 0, -0.55), 0xf05010], [cone(0.08, 0.3, 6), M4(-0.09, 0.13, -0.02, -0.25, 0, 0.55), 0xf05010],
        [cone(0.1, 0.38, 6), M4(0, 0.15, -0.02, -0.3), 0xff9a1a], [cone(0.06, 0.26, 5), M4(0.04, 0.17, 0.0, -0.25, 0, -0.2), 0xffd860], [cone(0.06, 0.24, 5), M4(-0.04, 0.17, 0.0, -0.25, 0, 0.2), 0xffd860],
        [cone(0.055, 0.24, 5), M4(0, 0.14, -0.14, -1.0), 0xd83008], [cone(0.04, 0.16, 5), M4(0.06, 0.12, -0.12, -1.2, 0, -0.3), 0xe8400c], [cone(0.04, 0.16, 5), M4(-0.06, 0.12, -0.12, -1.2, 0, 0.3), 0xe8400c]]),
      flameSh: mergeC([[cone(0.07, 0.26, 6), M4(0.21, 0.33, -0.03, -0.1, 0, -0.3), 0xe8400c], [cone(0.07, 0.26, 6), M4(-0.21, 0.33, -0.03, -0.1, 0, 0.3), 0xe8400c],
        [cone(0.04, 0.17, 5), M4(0.21, 0.34, -0.02, -0.1, 0, -0.3), 0xffc040], [cone(0.04, 0.17, 5), M4(-0.21, 0.34, -0.02, -0.1, 0, 0.3), 0xffc040],
        [cone(0.05, 0.22, 5), M4(0.08, 0.27, -0.2, -0.7), 0xff6a10], [cone(0.05, 0.22, 5), M4(-0.08, 0.27, -0.2, -0.7), 0xff6a10]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), handL: hand(), handR: hand(), legL: leg(1), legR: leg(-1), shinL: shin(1), shinR: shin(-1), footL: foot(), footR: foot(),
    };
    GB.mats = { body: bodyMat({ roughness: 0.85, metalness: 0.05, flatShading: true }), fl: flatM(0.88) };
    return GB;
  }
  const BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];
  const bodyDefs = (g, skip = []) => BONES.filter((b) => g[b] && !skip.includes(b)).map((b) => [b, g[b], 'body', b]);

  const SB = 'xaBrasaStance';
  G.OmniReg.add({
    key: 'brasa', n: 'BRASA', code: '11', icon: '🔥', s: 1.05, armor: 0.06, spd: 1.0, dur: 25, glow: 0xff8a2a, hideBen: true, stance: SB,
    build(c) { const g = brasaGeo(); return mountParts(c, 'brasa', bodyDefs(g).concat([['head', g.flameHead, 'fl', 'flame'], ['chest', g.flameSh, 'fl', 'flameSh']]), g.mats); },
    tick(c, dt) {
      const r = refOf(c, 'brasa'), t = G.W.time;
      if (r.flame) { const f = 1 + Math.sin(t * 29 + c.pos.x) * 0.1 + Math.random() * 0.06; r.flame.scale.set(f, 1 + (f - 1) * 2.5, f); }
      if (r.flameSh) { const f = 1 + Math.sin(t * 23 + 1) * 0.12; r.flameSh.scale.set(1, f, 1); }
      if (GB) GB.mats.body.userData.gk.value = 1 + Math.sin(t * 3.5) * 0.3;
      if (Math.random() < (low() ? 0.12 : 0.35)) FX.flame(c.rig.jointPos('head').setY(c.rig.jointPos('head').y + 0.28 * scl(c)), 1, { spread: 0.15, size: 0.35, up: 2 });
      if (Math.random() < (low() ? 0.05 : 0.15)) FX.flame(c.rig.jointPos(Math.random() < 0.5 ? 'handL' : 'handR'), 1, { spread: 0.1, size: 0.22, up: 1.5 });
    },
    moves: [
      { id: 'ox111', n: 'Bola de Magma', type: 'atk', cost: 6, cd: 2, r: [2, 20], d: 'Arremessa uma bola de magma que explode e deixa o alvo queimando.',
        a: AW(SB, 'xaThrowWind', 'xaThrow', 0.14, 0.26, 0.42, 0.6), ev: [[0.26, 'oShot', { kind: 'fire', size: 0.45, spd: 22, dmg: 18, kb: 6, burn: 1.5, boom: 1.6, boomDmg: 9 }]] },
      { id: 'ox112', n: 'Jato de Chamas', type: 'atk', cost: 9, cd: 3.5, r: [0, 7], d: 'Solta um jato contínuo de fogo pelas duas mãos.',
        a: [[0, SB], [0.12, 'xaJet', 'snap'], [0.95, 'xaJet'], [1.12, SB, 'sine']], ev: [[0.15, 'oCone', { kind: 'fire', len: 7, ang: 0.42, n: 7, gap: 0.11, dmg: 5, kb: 1.2, burn: 1 }]] },
      { id: 'ox113', n: 'Jato Flamejante', type: 'mob', cost: 6, cd: 3, r: [0, 16], d: 'Decola com jatos de fogo nos pés e voa baixo por 1s, guiado pelo direcional; queima quem passar por baixo.', noLock: true,
        a: [[0, SB], [0.1, 'xaCurl', 'io'], [0.22, 'xaJetFly', 'snap'], [1.22, 'xaJetFly'], [1.4, SB, 'sine']],
        ev: [[0.18, 'xaJetFlight', { dur: 1.15, h: 2.0, spd: 15, dmg: 8 }]] },
      { id: 'ox114', n: 'Muralha de Fogo', type: 'ctl', cost: 9, cd: 6, r: [0, 8], d: 'Ergue uma muralha de chamas à frente: queima e deixa lento quem cruza e queima os tiros inimigos.',
        a: AW(SB, 'xaSweepWind', 'xaSweepOut', 0.15, 0.3, 0.55, 0.75), ev: [[0.3, 'xaFireWall', { dist: 3.2, w: 6, dur: 3.5, tick: 0.3, dmg: 4, burn: 1, dmg0: 12, up: 5 }]] },
      { id: 'ox115', n: 'Tornado de Fogo', type: 'ctl', cost: 10, cd: 5, r: [0, 12], d: 'Gira e solta um redemoinho de chamas que anda para a frente, puxa, queima e explode no fim.',
        a: [[0, SB], [0.12, 'xaSweepWind', 'io'], [0.3, 'xaSweepOut', 'snap'], [0.55, 'xaSweepOut'], [0.75, SB, 'sine']], spin: [[0.12, 0.42, 1]],
        ev: [[0.3, 'xaFireTornado', { dist: 2, dur: 2.6, spd: 4.2, r: 2.4, dmg: 5, boom: 12 }]] },
      { id: 'ox116', n: 'Punho Vulcânico', type: 'atk', cost: 8, cd: 3, r: [0, 3], d: 'Gancho em brasa que joga o alvo para cima numa erupção de fogo.',
        a: [[0, SB], [0.14, 'xaUpperLoad', 'io'], [0.3, 'xaUpper', 'snap'], [0.52, 'xaUpper'], [0.72, SB, 'sine']],
        ev: [[0.3, 'oMelee', { kind: 'fire', reach: 1.1, rad: 1.3, dmg: 20, kb: 4, up: 10, burn: 1.2 }], [0.34, 'xaErupt', { dist: 1.3, r: 1.6, dmg: 8, up: 6 }]] },
      { id: 'ox117', n: 'Escudo Térmico', type: 'def', cost: 7, cd: 7, r: [0, 30], d: 'Envolve o corpo em calor: recebe 45% menos dano por 3,5s e queima quem chega perto.',
        a: [[0, SB], [0.12, 'xaGuardX', 'snap'], [0.32, 'xaStar', 'snap'], [0.5, 'xaStar'], [0.68, SB, 'sine']], ev: [[0.3, 'xaBuff', { kind: 'fire', armor: 0.45, dur: 3.5, shell: 'fire', aura: { r: 2.2, dmg: 4, tick: 0.4, burn: 1 }, text: 'ESCUDO TÉRMICO' }]] },
      { id: 'ox118', n: 'Supernova', type: 'sup', cost: 60, cd: 20, r: [0, 9], d: 'SUPREMA: vira um pequeno sol que puxa os inimigos para perto e explode como uma estrela. Área enorme e queimadura forte.', sa: true,
        a: [[0, SB], [0.15, 'xaCurl', 'io'], [0.85, 'xaCurl'], [0.98, 'xaStar', 'snap'], [1.45, 'xaStar'], [1.7, SB, 'sine']], lift: [[0, 0], [0.3, 0.5], [0.9, 0.8], [1.1, 0.4], [1.5, 0]],
        ev: [[0.15, 'xaCharge', { kind: 'fire', dur: 0.8, r: 1.4 }], [0.15, 'xaPull', { r: 9, dur: 0.8, str: 5 }], [0.98, 'oNova', { kind: 'fire', r: 8, dmg: 72, kb: 15, up: 9, burn: 3 }]] },
    ],
  });

  // =====================================================================================
  // DISPARO (12) — velocista réptil azul de capacete com visor, cauda e rodas nos pés
  // =====================================================================================
  let GD = null;
  function disparoGeo() {
    if (GD) return GD;
    const BL = 0x2458d0, B2 = 0x173c94, BK = 0x121418, CY = 0x46e6ff, VI = 0x0a1e44, WH = 0xe8ecf2;
    const arm = (s) => mergeC([[sph(0.078, 10, 8), M4(0.015 * s, 0.015, 0, 0, 0, 0, 1.1, 1, 1), BK], seg(0.28, 0.062, 0.05, BL), [tor(0.056, 0.012, 5, 12), M4(0, -0.12, 0, PI / 2), BK], [box(0.012, 0.16, 0.012), M4(0.058 * s, -0.15, 0.0), CY, 1.2]]);
    const fore = (s) => mergeC([seg(0.26, 0.052, 0.042, BL), [cyl(0.054, 0.056, 0.1, 8), M4(0, -0.19, 0), BK], [box(0.012, 0.1, 0.012), M4(0.045 * s, -0.1, 0.02), CY, 1.2],
      [cone(0.02, 0.09, 5), M4(0.035 * s, -0.1, -0.035, -2.6, 0, 0.3 * s), BK]]);
    const hand = () => mergeC([[box(0.07, 0.065, 0.075), M4(0, -0.04, 0.01), BK], ...[-1, 0, 1].map((i) => [cone(0.014, 0.075, 5), M4(i * 0.022, -0.075, 0.035, 2.75), WH]), [cone(0.013, 0.06, 5), M4(0, -0.04, 0.055, 1.9), WH]]);
    const leg = (s) => mergeC([seg(0.43, 0.092, 0.062, BL), [box(0.022, 0.3, 0.11), M4(0.075 * s, -0.2, 0, 0, 0, 0.12 * s), BK], [box(0.012, 0.28, 0.012), M4(0.087 * s, -0.2, 0.05, 0, 0, 0.12 * s), CY, 1.2], [sph(0.065, 8, 6), M4(0, -0.43, 0.02), BK]]);
    const shin = () => mergeC([seg(0.38, 0.064, 0.048, BK), [box(0.012, 0.22, 0.012), M4(0, -0.18, 0.06), CY, 1.3], [box(0.075, 0.2, 0.05), M4(0, -0.24, 0.045, -0.08), BL]]);
    const foot = () => mergeC([[box(0.1, 0.07, 0.2), M4(0, -0.035, 0.05), BL], [box(0.06, 0.02, 0.06), M4(0, -0.005, 0.12, 0.45), CY, 1.2], [box(0.11, 0.03, 0.22), M4(0, -0.075, 0.05), BK], [box(0.08, 0.04, 0.05), M4(0, -0.04, -0.04), BK]]);
    const wheel = () => mergeC([[tor(0.062, 0.024, 6, 14), M4(0, 0, 0, 0, PI / 2, 0), BK], [cyl(0.045, 0.045, 0.05, 10), M4(0, 0, 0, 0, 0, PI / 2), CY, 0.9], [box(0.052, 0.1, 0.012), M4(0, 0, 0), WH]]);
    // cauda: segmentos listrados, sai do quadril para trás e desce
    const tp = [[0, 0.02, -0.12], [0, 0.07, -0.38], [0, 0.07, -0.62], [0, 0.02, -0.85], [0, -0.06, -1.05]], tr = [0.08, 0.064, 0.048, 0.034, 0.02];
    const tail = [];
    for (let i = 0; i < tp.length - 1; i++) tail.push(rod(tp[i], tp[i + 1], tr[i], tr[i + 1], i % 2 ? BK : BL, 0, 7));
    tail.push([cone(0.024, 0.18, 5), M4(0, -0.06, -1.05, -1.8), CY, 1.4], [box(0.01, 0.06, 0.2), M4(0, 0.11, -0.4, -0.05), CY, 1.1]);
    GD = {
      hips: mergeC([[sph(0.155, 10, 8), M4(0, -0.02, 0, 0, 0, 0, 1.12, 0.82, 0.96), BK], [box(0.16, 0.05, 0.04), M4(0, 0.02, 0.135), B2], [box(0.04, 0.012, 0.01), M4(0, 0.02, 0.157), CY, 1.4]]),
      spine: mergeC([[sph(0.135, 10, 8), M4(0, 0.08, 0, 0, 0, 0, 1.05, 1, 0.84), BK], [box(0.13, 0.13, 0.04), M4(0, 0.08, 0.1), B2]]),
      chest: mergeC([[sph(0.18, 12, 9), M4(0, 0.13, 0, 0, 0, 0, 1.14, 1.15, 0.84), BL], [cyl(0.115, 0.135, 0.24, 8), M4(0, -0.06, 0), BK], [box(0.26, 0.18, 0.06), M4(0, 0.13, 0.12, -0.1), BK],
        [box(0.068, 0.016, 0.012), M4(0.026, 0.16, 0.152, 0, 0, 0.6), CY, 1.6], [box(0.068, 0.016, 0.012), M4(-0.026, 0.16, 0.152, 0, 0, -0.6), CY, 1.6],
        [box(0.068, 0.016, 0.012), M4(0.026, 0.12, 0.152, 0, 0, 0.6), CY, 1.6], [box(0.068, 0.016, 0.012), M4(-0.026, 0.12, 0.152, 0, 0, -0.6), CY, 1.6],
        [sph(0.085, 8, 6), M4(0.2, 0.25, 0, 0, 0, -0.3, 1.2, 0.7, 1.1), BK], [sph(0.085, 8, 6), M4(-0.2, 0.25, 0, 0, 0, 0.3, 1.2, 0.7, 1.1), BK],
        [cyl(0.052, 0.064, 0.16, 8), M4(0, 0.33, 0), BK], [box(0.02, 0.16, 0.22), M4(0, 0.2, -0.15, 0.2), BK], [box(0.15, 0.03, 0.12), M4(0, 0.3, 0.02), B2]]),
      head: mergeC([[sph(0.145, 12, 10), M4(0, 0.12, -0.04, 0, 0, 0, 1.0, 1.0, 1.38), BL], [box(0.03, 0.07, 0.34), M4(0, 0.25, -0.08, 0.08), BK], [box(0.012, 0.02, 0.3), M4(0, 0.29, -0.08, 0.08), CY, 1.3],
        [new T.SphereGeometry(0.135, 14, 8, 0, PI, 0.3 * PI, 0.38 * PI), M4(0, 0.11, 0.0, 0, 0, 0, 1.05, 1.0, 1.25), VI, 0.35],
        [box(0.17, 0.02, 0.02), M4(0, 0.115, 0.165), CY, 2.2], [box(0.11, 0.06, 0.12), M4(0, 0.025, 0.075), BL], [box(0.08, 0.012, 0.02), M4(0, 0.005, 0.13), BK], [box(0.1, 0.03, 0.08), M4(0, -0.01, 0.05), BK],
        [cone(0.032, 0.18, 5), M4(0.085, 0.16, -0.22, -2.3), BK], [cone(0.032, 0.18, 5), M4(-0.085, 0.16, -0.22, -2.3), BK], [cone(0.025, 0.12, 5), M4(0.11, 0.08, -0.15, -2.1, 0, 0.3), B2], [cone(0.025, 0.12, 5), M4(-0.11, 0.08, -0.15, -2.1, 0, -0.3), B2]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), handL: hand(), handR: hand(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), footL: foot(), footR: foot(),
      tail: mergeC(tail), wheel: wheel(),
    };
    GD.mats = { body: bodyMat({ roughness: 0.35, metalness: 0.25 }) };
    return GD;
  }
  const SD = 'xaRunStance';
  G.OmniReg.add({
    key: 'disparo', n: 'DISPARO', code: '12', icon: '💨', s: 0.94, armor: 0, spd: 1.4, dur: 25, glow: 0x3aa0ff, hideBen: true, stance: SD,
    build(c) {
      const g = disparoGeo();
      return mountParts(c, 'disparo', bodyDefs(g).concat([['hips', g.tail, 'body', 'tail'], ['footL', g.wheel, 'body', 'wL'], ['footR', g.wheel, 'body', 'wR']]), g.mats);
    },
    onEnter(c) { const r = refOf(c, 'disparo'); for (const w of [r.wL, r.wR]) if (w) w.position.set(0, -0.03, -0.075); },
    tick(c, dt) {
      const r = refOf(c, 'disparo'), t = G.W.time;
      const lp = c._xaLP || (c._xaLP = c.pos.clone()); const sp = Math.min(60, Math.hypot(c.pos.x - lp.x, c.pos.z - lp.z) / Math.max(dt, 1e-3)); lp.copy(c.pos);
      if (r.tail) { const fast = Math.min(1, sp / 12); r.tail.rotation.y = Math.sin(t * 6) * 0.3 * (1 - fast * 0.7); r.tail.rotation.x = G.damp(r.tail.rotation.x, -0.25 * fast + Math.sin(t * 3) * 0.05, 8, dt); }
      for (const w of [r.wL, r.wR]) if (w) w.rotation.x += (sp / 0.09 + 2) * dt;
      if (sp > 9 && Math.random() < (low() ? 0.3 : 0.8)) FX.streak(c.pos.clone().setY(c.pos.y + G.rand(0.3, 1.4)), c.fwdV.multiplyScalar(-1), 2, { color: KC.speed, speed: 2 });
      if (sp > 9 && Math.random() < 0.3) FX.glow(c.pos.clone().setY(0.1), 1, { color: 0x9ad8ff, speed: 1, size: 0.14 });
    },
    moves: [
      { id: 'ox121', n: 'Investida Supersônica', type: 'atk', cost: 6, cd: 2.5, r: [0, 12], d: 'Atravessa o alvo numa corrida tão rápida que deixa um rastro azul.', noLock: true,
        a: [[0, SD], [0.08, 'xaDash', 'snap'], [0.42, 'xaDash'], [0.52, 'xaSkid', 'io'], [0.72, SD, 'sine']], ev: [[0.1, 'oDash', { kind: 'speed', to: 'behind', dist: 9, spd: 36, dmg: 18, kb: 6, inv: 0.15 }]] },
      { id: 'ox122', n: 'Mil Golpes', type: 'atk', cost: 10, cd: 4, r: [0, 10], d: 'Pisca em volta do alvo socando sete vezes; o último soco levanta.', noLock: true,
        a: [[0, SD], [0.08, 'xaJabR', 'snap'], [0.165, '~xaJabR', 'snap'], [0.25, 'xaJabR', 'snap'], [0.335, '~xaJabR', 'snap'], [0.42, 'xaJabR', 'snap'], [0.505, '~xaJabR', 'snap'], [0.6, 'xaUpper', 'snap'], [0.78, 'xaUpper'], [0.95, SD, 'sine']],
        ev: [[0.08, 'oMelee', { kind: 'speed', blink: true, n: 7, gap: 0.085, dmg: 4.5, kb: 0.8, stun: 0.35, lastKb: 8, lastUp: 6, lastDmg: 13 }]] },
      { id: 'ox123', n: 'Ciclone Circular', type: 'ctl', cost: 9, cd: 5, r: [0, 12], d: 'Corre em círculos em volta do alvo até virar um ciclone que puxa e arremessa para cima.', noLock: true,
        a: [[0, SD], [0.08, 'xaDash', 'snap'], [1.15, 'xaDash'], [1.3, 'xaSkid', 'io'], [1.5, SD, 'sine']],
        ev: [[0.1, 'xaCircle', { laps: 3, r: 2.4, dur: 1.05, dmg: 4, gap: 0.3, swirl: true, pull: true, endBoom: { r: 2.9, dmg: 14, up: 9, kb: 4 } }]] },
      { id: 'ox124', n: 'Fuga Relâmpago', type: 'def', cost: 4, cd: 3, r: [0, 30], d: 'Some para trás tão rápido que nada o acerta e deixa um clarão no lugar.', noLock: true,
        a: [[0, SD], [0.06, 'xaSkid', 'snap'], [0.4, 'xaSkid'], [0.55, SD, 'sine']], ev: [[0.06, 'xaBuff', { kind: 'speed', inv: 0.6, dur: 0.6 }], [0.08, 'oDash', { kind: 'speed', dir: 'back', to: 'fwd', dist: 8, spd: 42, inv: 0.5 }]] },
      { id: 'ox125', n: 'Rasteira de Cauda', type: 'ctl', cost: 7, cd: 3.5, r: [0, 3.5], d: 'Gira agachado e varre todos em volta com a cauda: derruba.',
        a: [[0, SD], [0.1, 'xaTailSpin', 'snap'], [0.45, 'xaTailSpin'], [0.62, SD, 'sine']], spin: [[0.08, 0.42, 1]], ev: [[0.2, 'xaSweep', { kind: 'speed', r: 2.6, dmg: 14, kb: 4, up: 8 }]] },
      { id: 'ox126', n: 'Pista Supersônica', type: 'mob', cost: 6, cd: 4, r: [0, 30], d: 'Risca uma pista azul no chão e dispara por ela (vai para onde o direcional mandar). Por 4,5s ele corre o dobro em cima da pista.', noLock: true,
        a: [[0, SD], [0.06, 'xaDash', 'snap'], [0.46, 'xaDash'], [0.56, 'xaSkid', 'io'], [0.74, SD, 'sine']], ev: [[0.08, 'xaSpeedLane', { len: 13, spd: 34, dur: 4.5, boost: 1.2 }]] },
      { id: 'ox127', n: 'Mundo Lento', type: 'ctl', cost: 10, cd: 8, r: [0, 30], d: 'Acelera tanto que o mundo parece parado: inimigos perto ficam lentos (andam e golpeiam devagar) por 3,5s e ele bate 20% mais forte.',
        a: [[0, SD], [0.12, 'xaFocus', 'io'], [0.45, 'xaFocus'], [0.65, SD, 'sine']], ev: [[0.3, 'xaSlowWorld', { r: 14, dur: 3.5, dmg: 6, power: 0.2 }]] },
      { id: 'ox128', n: 'Ida e Volta Infinita', type: 'sup', cost: 60, cd: 20, r: [0, 14], d: 'SUPREMA: atravessa o alvo dez vezes indo e voltando; a última passada joga longe.', noLock: true, sa: true,
        a: [[0, SD], [0.1, 'xaDash', 'snap'], [1.5, 'xaDash'], [1.62, 'xaUpper', 'snap'], [1.9, 'xaUpper'], [2.1, SD, 'sine']], ev: [[0.12, 'xaZig', { n: 10, dist: 8, spd: 34, dmg: 6, kb: 1, finDmg: 26 }]] },
    ],
  });

  // =====================================================================================
  // PRISMA (13) — corpo de cristal facetado sobre uma base de obsidiana, lâminas nos ombros e nas costas
  // =====================================================================================
  let GP = null;
  function prismaGeo() {
    if (GP) return GP;
    const CR = 0x3ec8b4, C2 = 0x9af6ff, C3 = 0x5ae8d8, DK = 0x1c5a60, CO = 0xeafff8;
    const shard = (x, y, z, r, len, rx, rz, col = C2, gl = 0.4) => [oct(r), M4(x, y, z, rx, 0, rz, 0.55, len, 0.55), col, gl];
    const arm = (s) => mergeC([[oct(0.13), M4(0.04 * s, 0.05, 0, 0, 0.4, -0.4 * s, 1.0, 1.25, 1.0), C3, 0.2], shard(0.11 * s, 0.17, -0.02, 0.07, 2.6, -0.2, -0.5 * s), shard(0.05 * s, 0.17, -0.08, 0.05, 2.2, -0.6, -0.25 * s),
      [cyl(0.075, 0.064, 0.3, 6), M4(0, -0.15, 0), CR, 0.1], [oct(0.075), M4(0, -0.16, 0.01, 0, 0.4, 0, 1.15, 2.0, 1.15), C3, 0.15]]);
    const fore = (s) => mergeC([[cyl(0.068, 0.056, 0.27, 6), M4(0, -0.13, 0), CR, 0.12], [oct(0.075), M4(0, -0.13, 0, 0, 0.4, 0, 1.1, 1.9, 1.1), C3, 0.12], shard(0.04 * s, -0.06, -0.07, 0.045, 2.2, 2.3, 0.2 * s)]);
    const hand = () => mergeC([[oct(0.055), M4(0, -0.05, 0.01, 0, 0.4, 0, 1.15, 1.15, 0.9), C2, 0.25], ...[-1, 0, 1].map((i) => [oct(0.022), M4(i * 0.024, -0.1, 0.03, 0, 0, 0, 0.7, 2.0, 0.7), C3, 0.3]), [oct(0.02), M4(0, -0.05, 0.06, 0.9, 0, 0, 0.7, 1.8, 0.7), C3, 0.3]]);
    const leg = (s) => mergeC([[cyl(0.1, 0.08, 0.45, 6), M4(0, -0.22, 0), DK], [oct(0.12), M4(0, -0.2, 0.03, 0, 0.4, 0, 1.05, 2.0, 1.05), CR, 0.12], [oct(0.1), M4(0, -0.2, -0.03, 0, 0.4, 0, 1.0, 1.9, 1.0), C3, 0.1],
      shard(0.08 * s, -0.12, 0, 0.05, 1.8, 0, -0.5 * s), [oct(0.06), M4(0, -0.44, 0.07, 0, 0, 0, 0.8, 1.2, 0.6), C2, 0.35]]);
    const shin = () => mergeC([[cyl(0.078, 0.06, 0.42, 6), M4(0, -0.2, 0), CR, 0.12], [oct(0.085), M4(0, -0.18, 0.02, 0, 0.4, 0, 1.0, 2.2, 1.0), C3, 0.12], shard(0, -0.2, 0.06, 0.05, 2.4, 0, 0), shard(0, -0.12, -0.06, 0.04, 1.6, -0.5, 0, CR, 0.2)]);
    const foot = () => mergeC([[oct(0.1), M4(0, -0.04, 0.05, 0, 0, 0, 0.6, 0.45, 1.25), DK], [oct(0.06), M4(0, -0.03, 0.14, 0, 0, 0, 0.8, 0.5, 1.0), C3, 0.2]]);
    GP = {
      hips: mergeC([[oct(0.19), M4(0, -0.03, 0, 0, PI / 4, 0, 1.2, 0.75, 0.95), DK], [oct(0.07), M4(0, -0.04, 0.13, 0, 0, 0, 1.1, 1.3, 0.5), CR, 0.2], [oct(0.07), M4(0.12, -0.02, 0.04, 0, 0, -0.6, 0.6, 1.5, 0.6), C3, 0.2], [oct(0.07), M4(-0.12, -0.02, 0.04, 0, 0, 0.6, 0.6, 1.5, 0.6), C3, 0.2]]),
      spine: mergeC([[cyl(0.14, 0.16, 0.22, 6), M4(0, 0.08, 0), DK], [oct(0.11), M4(0, 0.08, 0.06, 0, 0, 0, 1.1, 1.1, 0.7), CR, 0.15], [oct(0.05), M4(0.05, 0.05, 0.12, 0, 0, 0, 0.8, 1.1, 0.5), C3, 0.2], [oct(0.05), M4(-0.05, 0.05, 0.12, 0, 0, 0, 0.8, 1.1, 0.5), C3, 0.2]]),
      chest: mergeC([[cyl(0.25, 0.15, 0.32, 6), M4(0, 0.12, 0, 0, PI / 6, 0, 1, 1, 0.72), CR, 0.12], [oct(0.11), M4(0.09, 0.17, 0.085, 0, 0, 0, 1.2, 0.9, 0.5), C2, 0.2], [oct(0.11), M4(-0.09, 0.17, 0.085, 0, 0, 0, 1.2, 0.9, 0.5), C2, 0.2],
        [oct(0.05), M4(0, 0.2, 0.14, 0, 0, 0, 1, 1.35, 0.7), CO, 2.0], [cyl(0.065, 0.075, 0.12, 6), M4(0, 0.31, 0), DK], [oct(0.13), M4(0.21, 0.27, 0, 0, 0.3, 0, 1.1, 0.9, 1.1), C3, 0.15], [oct(0.13), M4(-0.21, 0.27, 0, 0, 0.3, 0, 1.1, 0.9, 1.1), C3, 0.15],
        shard(0.13, 0.33, -0.13, 0.1, 2.5, -0.6, -0.45), shard(-0.13, 0.33, -0.13, 0.1, 2.5, -0.6, 0.45), shard(0, 0.29, -0.16, 0.08, 2.6, -0.85, 0), shard(0.2, 0.15, -0.15, 0.06, 2.0, -1.0, -0.6), shard(-0.2, 0.15, -0.15, 0.06, 2.0, -1.0, 0.6)]),
      head: mergeC([[oct(0.14), M4(0, 0.1, 0, 0, PI / 4, 0, 0.88, 1.15, 0.98), CR, 0.12], shard(0, 0.25, -0.03, 0.07, 2.5, -0.3, 0, C2, 0.45),
        shard(0.085, 0.2, -0.02, 0.04, 2.1, 0, -0.6), shard(-0.085, 0.2, -0.02, 0.04, 2.1, 0, 0.6), shard(0.05, 0.22, -0.08, 0.035, 2.0, -0.6, -0.3), shard(-0.05, 0.22, -0.08, 0.035, 2.0, -0.6, 0.3),
        [box(0.05, 0.014, 0.012), M4(0.043, 0.115, 0.1, 0, 0.45, -0.25), CO, 2.4], [box(0.05, 0.014, 0.012), M4(-0.043, 0.115, 0.1, 0, -0.45, 0.25), CO, 2.4], [oct(0.06), M4(0, 0.03, 0.05, 0, PI / 4, 0, 1, 0.8, 1.1), DK]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), handL: hand(), handR: hand(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), footL: foot(), footR: foot(),
      blade: mergeC([[oct(0.1), M4(0, -0.78, 0.02, 0, 0, 0, 0.32, 4.4, 0.13), C2, 0.7], [oct(0.05), M4(0, -0.4, 0.02, 0, 0, 0, 0.9, 0.9, 0.5), CR, 0.5]]),
    };
    GP.mats = { body: bodyMat({ roughness: 0.16, metalness: 0.3, flatShading: true }) };
    return GP;
  }
  const SP = 'xaPrismaStance';
  G.OmniReg.add({
    key: 'prisma', n: 'PRISMA', code: '13', icon: '💎', s: 1.12, armor: 0.18, spd: 0.95, dur: 25, glow: 0x6af0d0, hideBen: true, stance: SP,
    build(c) { const g = prismaGeo(); return mountParts(c, 'prisma', bodyDefs(g).concat([['foreR', g.blade, 'body', 'blade', 'foreR']]), g.mats); },
    tick(c, dt) {
      const r = refOf(c, 'prisma');
      if (r.blade) { const on = moveIs(c, ['ox136']); r.blade.visible = on; if (r.handR) r.handR.visible = !on; if (on) r.blade.scale.y = G.damp(r.blade.scale.y, 1, 20, dt); else r.blade.scale.y = 0.2; }
      if (GP) GP.mats.body.userData.gk.value = 1 + Math.sin(G.W.time * 2.2) * 0.25;
      if (Math.random() < (low() ? 0.04 : 0.12)) FX.glow(c.pos.clone().add(new T.Vector3(G.rand(-0.35, 0.35), G.rand(0.5, 2) * scl(c), G.rand(-0.35, 0.35))), 1, { color: 0xeafff8, speed: 0.3, size: 0.12 });
    },
    moves: [
      { id: 'ox131', n: 'Lanças de Cristal', type: 'atk', cost: 8, cd: 3, r: [2, 18], d: 'Dispara cinco lanças de cristal em leque que atravessam todos.',
        a: AW(SP, 'xaShardLoad', 'xaJet', 0.14, 0.3, 0.45, 0.62), ev: [[0.3, 'oShot', { kind: 'crystal', n: 5, spread: 0.13, spd: 26, size: 0.26, dmg: 11, pierce: true, kb: 4 }]] },
      { id: 'ox132', n: 'Muro de Cristal', type: 'ctl', cost: 6, cd: 5, r: [0, 30], d: 'Ergue um muro de cristal que bloqueia golpes e tiros e joga para cima quem estiver em cima.',
        a: AW(SP, 'xaRaiseLoad', 'xaRaise', 0.14, 0.3, 0.5, 0.68), ev: [[0.3, 'oWall', { dist: 1.9, w: 3, h: 2.5, life: 5, hp: 220, dmg: 12, up: 7 }]] },
      { id: 'ox133', n: 'Prisão de Cristal', type: 'ctl', cost: 9, cd: 6, r: [0, 14], d: 'Cristais brotam em volta do alvo e o prendem; depois estilhaçam.',
        a: AW(SP, 'xaRaiseLoad', 'xaPalmGround', 0.14, 0.3, 0.55, 0.75), ev: [[0.3, 'oCage', { range: 15, dur: 1.7, dmg: 22 }]] },
      { id: 'ox134', n: 'Trilha de Espinhos', type: 'atk', cost: 8, cd: 4, r: [0, 14], d: 'Uma fileira de espinhos de cristal corre pelo chão até o alvo e o lança para cima.',
        a: AW(SP, 'xaUpperLoad', 'xaPalmGround', 0.12, 0.28, 0.5, 0.7), ev: [[0.28, 'oSpikes', { n: 10, step: 1.15, w: 0.85, h: 1.7, dmg: 20, up: 8, kb: 3 }]] },
      { id: 'ox135', n: 'Escudo Refletor', type: 'def', cost: 7, cd: 7, r: [0, 30], d: 'Cobre o corpo de cristal espelhado: rebate projéteis e recebe metade do dano por 2s.',
        a: [[0, SP], [0.12, 'xaGuardX', 'snap'], [0.5, 'xaGuardX'], [0.66, SP, 'sine']], ev: [[0.15, 'xaBuff', { kind: 'crystal', armor: 0.5, reflect: 2, dur: 2, shell: 'crystal', text: 'ESCUDO REFLETOR' }]] },
      { id: 'ox136', n: 'Braço-Lâmina', type: 'atk', cost: 7, cd: 2.5, r: [0, 3.2], d: 'O braço vira uma lâmina de cristal: dois cortes largos; o segundo empurra.',
        a: [[0, SP], [0.12, 'xaBladeWind', 'io'], [0.24, 'xaBladeCut', 'snap'], [0.36, 'xaBladeWind', 'io'], [0.46, 'xaBladeCut', 'snap'], [0.62, 'xaBladeCut'], [0.8, SP, 'sine']],
        ev: [[0.24, 'oCone', { kind: 'crystal', len: 3.1, ang: 1.1, dmg: 13, kb: 3 }], [0.46, 'oCone', { kind: 'crystal', len: 3.1, ang: 1.1, dmg: 15, kb: 9 }]] },
      { id: 'ox137', n: 'Surfe de Cristal', type: 'mob', cost: 6, cd: 3.5, r: [0, 14], d: 'Surfa numa trilha de placas de cristal (vai para onde o direcional mandar); a trilha fica no chão 3s ferindo e prendendo quem pisa.', noLock: true,
        a: [[0, SP], [0.1, 'xaSurf', 'snap'], [0.72, 'xaSurf'], [0.9, SP, 'sine']],
        ev: [[0.1, 'xaCrystalSurf', { dist: 10, spd: 17, dur: 3.2, dmg: 6 }]] },
      { id: 'ox138', n: 'Refração Prismática', type: 'sup', cost: 60, cd: 20, r: [0, 22], d: 'SUPREMA: o corpo de cristal absorve a luz e solta um leque de raios coloridos; o raio branco do meio é o mais forte e cada inimigo leva um raio próprio.', sa: true,
        a: [[0, SP], [0.15, 'xaPrismCharge', 'io'], [1.0, 'xaPrismCharge'], [1.1, 'xaPrismFire', 'snap'], [1.6, 'xaPrismFire'], [1.85, SP, 'sine']],
        ev: [[0.15, 'xaCharge', { kind: 'crystal', dur: 0.9, r: 1.3 }], [1.1, 'xaPrismBeams', { n: 7, spread: 1.3, len: 22, dmg: 50, dmg2: 16, all: true }]] },
    ],
  });

  // =====================================================================================
  // BRUTAMONTES (14) — gigante vermelho de quatro braços e quatro olhos
  // =====================================================================================
  let GT = null;
  function brutoGeo() {
    if (GT) return GT;
    const RD = 0xc0392b, R2 = 0x92271c, R3 = 0xd85a40, BK = 0x1a1616, BD = 0xe8d48a, EY = 0xffd84a;
    const fist = (big = 1) => [[sph(0.07 * big, 10, 8), M4(0, -0.06 * big, 0.01, 0, 0, 0, 1.15, 1.05, 1.15), R2], ...[0, 1, 2, 3].map((i) => [box(0.03 * big, 0.04 * big, 0.04 * big), M4((i - 1.5) * 0.032 * big, -0.11 * big, 0.035 * big), RD]), [box(0.03 * big, 0.06 * big, 0.04 * big), M4(0, -0.06 * big, 0.075 * big, 0.4, 0, 0), RD]];
    const arm = (s) => mergeC([[sph(0.13, 10, 8), M4(0.02 * s, 0, 0, 0, 0, 0, 1.05, 0.9, 1), RD], seg(0.3, 0.105, 0.09, RD), [sph(0.085, 8, 6), M4(0, -0.13, 0.04), R3], [sph(0.07, 8, 6), M4(0, -0.15, -0.045), R2]]);
    const fore = () => mergeC([seg(0.27, 0.095, 0.078, RD), [sph(0.08, 8, 6), M4(0, -0.08, 0.03, 0, 0, 0, 1, 1.2, 0.9), R3], [cyl(0.09, 0.094, 0.1, 10), M4(0, -0.21, 0), BD], [tor(0.093, 0.01, 4, 12), M4(0, -0.17, 0, PI / 2), BK], [tor(0.093, 0.01, 4, 12), M4(0, -0.25, 0, PI / 2), BK]]);
    const hand = () => mergeC(fist(1.1));
    const leg = (s) => mergeC([seg(0.45, 0.14, 0.1, RD), [cyl(0.145, 0.13, 0.2, 10), M4(0, -0.08, 0), BK], [sph(0.09, 8, 6), M4(0, -0.28, 0.06), RD], [sph(0.085, 8, 6), M4(0, -0.45, 0.035), R2]]);
    const shin = () => mergeC([seg(0.42, 0.1, 0.078, RD), [sph(0.075, 8, 6), M4(0, -0.12, -0.05, 0, 0, 0, 1, 1.4, 1), RD], [cyl(0.082, 0.086, 0.07, 8), M4(0, -0.37, 0), BD]]);
    const foot = () => mergeC([[box(0.14, 0.08, 0.23), M4(0, -0.04, 0.05), R2], ...[-1, 0, 1].map((i) => [box(0.038, 0.05, 0.05), M4(i * 0.042, -0.05, 0.18), RD]), [box(0.15, 0.025, 0.24), M4(0, -0.075, 0.05), BK]]);
    // braço de baixo: inteiro numa malha (gira pelo ombro), antebraço dobrado para a frente, punho no fim
    const lowArm = () => { const f = fist(1.0).map(([g, m, c]) => [g, new T.Matrix4().makeTranslation(0, -0.36, 0.22).multiply(new T.Matrix4().makeRotationX(-1.1)).multiply(m), c]);
      return mergeC([[sph(0.095, 8, 6), M4(0, 0, 0), RD], seg(0.25, 0.085, 0.074, RD), rod([0, -0.25, 0], [0, -0.36, 0.2], 0.074, 0.064, RD), [cyl(0.072, 0.072, 0.08, 8), M4(0, -0.32, 0.14, -1.1), BD], ...f]); };
    GT = {
      hips: mergeC([[sph(0.2, 10, 8), M4(0, -0.03, 0, 0, 0, 0, 1.22, 0.82, 0.96), BK], [tor(0.205, 0.03, 5, 18), M4(0, 0.04, 0, PI / 2, 0, 0, 1.1, 0.85, 1), BD], [box(0.1, 0.07, 0.03), M4(0, 0.04, 0.19), BD]]),
      spine: mergeC([[sph(0.17, 10, 8), M4(0, 0.08, 0.01, 0, 0, 0, 1.18, 1.05, 0.86), RD], ...[[0.045, 0.04], [-0.045, 0.04], [0.045, 0.11], [-0.045, 0.11]].map(([x, y]) => [sph(0.045, 8, 6), M4(x, y, 0.13, 0, 0, 0, 1.1, 0.8, 0.5), R3])]),
      chest: mergeC([[sph(0.25, 12, 9), M4(0, 0.12, 0, 0, 0, 0, 1.38, 1.05, 0.86), RD], [sph(0.125, 10, 8), M4(0.105, 0.16, 0.11, 0, 0, 0, 1.2, 0.78, 0.6), R3], [sph(0.125, 10, 8), M4(-0.105, 0.16, 0.11, 0, 0, 0, 1.2, 0.78, 0.6), R3],
        [sph(0.14, 8, 6), M4(0.14, 0.31, -0.03, 0, 0, 0, 1, 0.62, 0.82), RD], [sph(0.14, 8, 6), M4(-0.14, 0.31, -0.03, 0, 0, 0, 1, 0.62, 0.82), RD], [cyl(0.1, 0.12, 0.14, 8), M4(0, 0.34, 0), RD],
        [sph(0.085, 8, 6), M4(0.25, 0.02, 0), R2], [sph(0.085, 8, 6), M4(-0.25, 0.02, 0), R2], [sph(0.2, 10, 8), M4(0, 0.17, -0.1, 0, 0, 0, 1.3, 1.0, 0.6), RD]]),
      head: mergeC([[sph(0.125, 12, 9), M4(0, 0.1, 0.01, 0, 0, 0, 1, 1.0, 1.05), RD], [box(0.17, 0.08, 0.13), M4(0, 0.02, 0.04), RD], [box(0.21, 0.035, 0.055), M4(0, 0.158, 0.1, 0.15), R2],
        [box(0.035, 0.05, 0.2), M4(0, 0.23, -0.02), R2], [box(0.08, 0.012, 0.012), M4(0, 0.025, 0.112), BK], [box(0.03, 0.035, 0.04), M4(0, 0.075, 0.12), R3],
        [sph(0.022, 8, 6), M4(0.038, 0.13, 0.12), EY, 2], [sph(0.022, 8, 6), M4(-0.038, 0.13, 0.12), EY, 2], [sph(0.02, 8, 6), M4(0.074, 0.098, 0.104), EY, 2], [sph(0.02, 8, 6), M4(-0.074, 0.098, 0.104), EY, 2]]),
      armL: arm(1), armR: arm(-1), foreL: fore(), foreR: fore(), handL: hand(), handR: hand(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), footL: foot(), footR: foot(), low: lowArm(),
    };
    GT.mats = { body: bodyMat({ roughness: 0.6, metalness: 0.05 }) };
    return GT;
  }
  const ST = 'xaBrutoStance';
  G.OmniReg.add({
    key: 'brutamontes', n: 'BRUTAMONTES', code: '14', icon: '💪', s: 1.35, rad: 0.68, armor: 0.15, spd: 0.9, dur: 25, glow: 0xff5a3a, hideBen: true, stance: ST,
    build(c) {
      const g = brutoGeo();
      const list = mountParts(c, 'brutamontes', bodyDefs(g).concat([['chest', g.low, 'body', 'lowL'], ['chest', g.low, 'body', 'lowR']]), g.mats);
      const r = refOf(c, 'brutamontes');
      if (r.lowL) { r.lowL.position.set(0.24, 0.02, 0.01); r.lowL.rotation.set(-0.3, 0, 0.35); }
      if (r.lowR) { r.lowR.position.set(-0.24, 0.02, 0.01); r.lowR.rotation.set(-0.3, 0, -0.35); }
      return list;
    },
    tick(c, dt) {
      const r = refOf(c, 'brutamontes'), t = G.W.time, mv = c.state === 'move';
      [[r.lowL, 1, 0], [r.lowR, -1, Math.PI]].forEach(([m, sg, ph]) => {
        if (!m) return;
        let rx = -0.3 + Math.sin(t * 2.2 + ph) * 0.08, rz = 0.35 * sg;
        if (mv) { const p = Math.max(0, Math.sin(t * 17 + ph)); rx = -0.55 - p * 1.0; rz = 0.12 * sg; }
        m.rotation.x = G.damp(m.rotation.x, rx, 22, dt); m.rotation.z = G.damp(m.rotation.z, rz, 12, dt);
      });
    },
    moves: [
      { id: 'ox141', n: 'Quádruplo Soco', type: 'atk', cost: 8, cd: 3, r: [0, 3], d: 'Quatro socos seguidos, um de cada braço; o último arremessa.',
        a: [[0, ST], [0.08, 'xaPunchR', 'snap'], [0.2, '~xaPunchR', 'snap'], [0.32, 'xaPunchR', 'snap'], [0.44, '~xaPunchR', 'snap'], [0.6, '~xaPunchR'], [0.8, ST, 'sine']],
        ev: [[0.1, 'oMelee', { kind: 'sonic', n: 4, gap: 0.12, dmg: 9, kb: 0.5, stun: 0.4, rad: 1.4, reach: 1.3, lastKb: 12, lastUp: 4, lastDmg: 15 }]] },
      { id: 'ox142', n: 'Palmas Trovejantes', type: 'ctl', cost: 8, cd: 4, r: [0, 8], d: 'Bate as quatro mãos: uma onda de choque empurra longe e atordoa.',
        a: AW(ST, 'xaClapWind', 'xaClap', 0.18, 0.32, 0.5, 0.7), ev: [[0.32, 'oCone', { kind: 'sonic', len: 8, ang: 0.6, dmg: 16, kb: 14, stun: 0.6 }]] },
      { id: 'ox143', n: 'Soco no Chão', type: 'ctl', cost: 10, cd: 4.5, r: [0, 6], d: 'Esmurra o chão com os quatro punhos: o tremor joga todos para cima.',
        a: AW(ST, 'xaHammerUp', 'xaSlam', 0.2, 0.38, 0.6, 0.8), ev: [[0.38, 'oNova', { kind: 'quake', r: 5, dmg: 22, kb: 6, up: 9 }]] },
      { id: 'ox144', n: 'Agarrão e Arremesso', type: 'atk', cost: 10, cd: 4, r: [0, 3.2], d: 'Agarra o alvo, ergue sobre a cabeça e arremessa longe.',
        a: [[0, ST], [0.1, 'xaClap', 'snap'], [0.25, 'xaLift', 'io'], [0.6, 'xaLift'], [0.72, 'xaHurl', 'snap'], [0.9, 'xaHurl'], [1.05, ST, 'sine']], ev: [[0.12, 'oGrab', { range: 3.3, hold: 0.45, dmg: 10, throwDmg: 22, kb: 16, up: 6 }]] },
      { id: 'ox145', n: 'Pilar Arrancado', type: 'atk', cost: 9, cd: 3.5, r: [0, 4], d: 'Arranca uma coluna de pedra do chão e gira com ela num arco enorme na frente: arremessa longe.',
        a: [[0, ST], [0.12, 'xaRaiseLoad', 'io'], [0.27, 'xaPillarWind', 'io'], [0.37, 'xaPillarSwing', 'snap'], [0.62, 'xaPillarSwing'], [0.85, ST, 'sine']], ev: [[0.1, 'xaPillar', { at: 0.26, dur: 0.72, reach: 3.6, dmg: 26, kb: 14, up: 5 }]] },
      { id: 'ox146', n: 'Salto Trovejante', type: 'mob', cost: 6, cd: 4, r: [0, 14], d: 'Salta alto e cai batendo as quatro mãos: tremor que atordoa.', noLock: true,
        a: [[0, ST], [0.1, 'xaSlam', 'io'], [0.2, 'xaLeapUp', 'snap'], [0.52, 'xaHammerUp', 'io'], [0.75, 'xaSlam', 'snap'], [0.95, 'xaSlam'], [1.12, ST, 'sine']],
        ev: [[0.2, 'oLeap', { kind: 'quake', vy: 12, fwd: 12, slam: { kind: 'quake', r: 4.5, dmg: 22, kb: 6, up: 8, stun: 0.7 } }]] },
      { id: 'ox147', n: 'Fúria dos Quatro', type: 'def', cost: 7, cd: 8, r: [0, 30], d: 'Ruge batendo no peito: empurra quem está perto e por 4s recebe 35% menos dano, não se abala com golpes e bate 20% mais forte.',
        a: [[0, ST], [0.15, 'xaRoar', 'snap'], [0.7, 'xaRoar'], [0.9, ST, 'sine']], ev: [[0.2, 'xaBuff', { kind: 'punch', armor: 0.35, power: 0.2, dur: 4, text: 'FÚRIA!', roar: true }], [0.22, 'oNova', { kind: 'sonic', r: 3, dmg: 6, kb: 10 }]] },
      { id: 'ox148', n: 'Tempestade de Punhos', type: 'sup', cost: 60, cd: 20, r: [0, 10], d: 'SUPREMA: avança e solta uma tempestade de socos com os quatro braços; termina com um gancho duplo que lança o alvo para o alto.', noLock: true, sa: true,
        a: [[0, ST], [0.1, 'xaDash', 'snap'], [0.32, 'xaPunchR', 'snap'], [0.42, '~xaPunchR', 'snap'], [0.52, 'xaPunchR', 'snap'], [0.62, '~xaPunchR', 'snap'], [0.72, 'xaPunchR', 'snap'], [0.82, '~xaPunchR', 'snap'],
          [0.92, 'xaPunchR', 'snap'], [1.02, '~xaPunchR', 'snap'], [1.12, 'xaPunchR', 'snap'], [1.22, '~xaPunchR', 'snap'], [1.42, 'xaUpperLoad', 'io'], [1.6, 'xaDoubleUpper', 'snap'], [1.9, 'xaDoubleUpper'], [2.1, ST, 'sine']],
        ev: [[0.1, 'oDash', { kind: 'punch', to: 'target', dist: 6, spd: 26 }], [0.32, 'xaFlurry', { n: 14, gap: 0.07, dmg: 3.5 }], [1.6, 'oMelee', { kind: 'sonic', reach: 1.3, rad: 1.8, dmg: 32, kb: 12, up: 13 }]] },
    ],
  });

  // =====================================================================================
  // CIRCUITO (15) — gosma tecnológica preta com circuitos verdes; braço vira canhão, ombros soltam mísseis
  // =====================================================================================
  let GC = null;
  function circuitoGeo() {
    if (GC) return GC;
    const BK = 0x0b0d0f, B2 = 0x1c2228, GN = 0x3aff6a;
    const ln = (x, y, z, w, h, ry = 0, rz = 0) => [box(w, h, 0.01), M4(x, y, z, 0, ry, rz), GN, 1.6];
    const dot = (x, y, z, r = 0.018) => [sph(r, 6, 4), M4(x, y, z), GN, 2.2];
    const arm = (s) => mergeC([[sph(0.1, 10, 8), M4(0.015 * s, 0, 0, 0, 0, 0, 1.1, 1, 1), B2], seg(0.3, 0.078, 0.066, BK), [box(0.012, 0.24, 0.012), M4(0.072 * s, -0.15, 0), GN, 1.6], dot(0.072 * s, -0.27, 0),
      [box(0.012, 0.18, 0.012), M4(0, -0.14, -0.07), GN, 1.6], [tor(0.1, 0.012, 5, 14), M4(0, 0.02, 0, PI / 2, 0, 0.3 * s), GN, 1.4]]);
    const fore = (s) => mergeC([seg(0.27, 0.066, 0.055, BK), [box(0.012, 0.2, 0.012), M4(0.06 * s, -0.12, 0.01), GN, 1.6], [tor(0.058, 0.01, 5, 12), M4(0, -0.24, 0, PI / 2), GN, 1.4], [box(0.012, 0.14, 0.012), M4(-0.02 * s, -0.12, -0.058), GN, 1.6]]);
    const hand = () => mergeC([[sph(0.055, 8, 6), M4(0, -0.045, 0.01, 0, 0, 0, 1.15, 1.1, 0.95), B2], ...[-1, 0, 1].map((i) => [box(0.018, 0.06, 0.02), M4(i * 0.025, -0.1, 0.02), BK]), ...[-1, 0, 1].map((i) => dot(i * 0.025, -0.13, 0.02, 0.01)), [box(0.018, 0.05, 0.02), M4(0, -0.04, 0.058, 0.6, 0, 0), BK]]);
    const leg = (s) => mergeC([seg(0.45, 0.1, 0.075, BK), [box(0.012, 0.36, 0.012), M4(0.095 * s, -0.22, 0), GN, 1.6], [box(0.012, 0.3, 0.012), M4(0, -0.2, 0.09), GN, 1.6], dot(0, -0.36, 0.088), [sph(0.07, 8, 6), M4(0, -0.44, 0.03), B2]]);
    const shin = () => mergeC([seg(0.42, 0.075, 0.058, B2), [box(0.012, 0.3, 0.012), M4(0, -0.2, 0.07), GN, 1.6], [box(0.012, 0.25, 0.012), M4(0, -0.2, -0.065), GN, 1.6], dot(0, -0.06, 0.07)]);
    const foot = () => mergeC([[sph(0.08, 8, 6), M4(0, -0.035, 0.05, 0, 0, 0, 1.05, 0.55, 1.8), BK], [box(0.07, 0.01, 0.01), M4(0, -0.03, 0.18), GN, 1.6], [box(0.01, 0.01, 0.12), M4(0, 0.005, 0.08), GN, 1.6]]);
    const lines = (y0) => [ln(0, y0, 0.172, 0.012, 0.22), ln(0.065, y0 + 0.07, 0.166, 0.13, 0.012, -0.35), ln(-0.065, y0 + 0.07, 0.166, 0.13, 0.012, 0.35),
      ln(0.13, y0 + 0.02, 0.14, 0.012, 0.1, -0.7), ln(-0.13, y0 + 0.02, 0.14, 0.012, 0.1, 0.7), dot(0, y0 + 0.12, 0.175, 0.022), dot(0.13, y0 - 0.03, 0.14), dot(-0.13, y0 - 0.03, 0.14),
      ln(0.06, y0 - 0.07, 0.16, 0.012, 0.08, -0.3), ln(-0.06, y0 - 0.07, 0.16, 0.012, 0.08, 0.3)];
    const back = (y0) => [ln(0, y0, -0.172, 0.012, 0.26), ln(0.07, y0 + 0.06, -0.16, 0.14, 0.012, 0.35), ln(-0.07, y0 + 0.06, -0.16, 0.14, 0.012, -0.35), ln(0.09, y0 - 0.05, -0.155, 0.012, 0.12, 0.5), ln(-0.09, y0 - 0.05, -0.155, 0.012, 0.12, -0.5), dot(0, y0 + 0.13, -0.175, 0.02)];
    // tanque (só na suprema): casco, esteiras, torre e cano, com linhas de circuito
    const tank = mergeC([[box(1.5, 0.55, 2.2), M4(0, 0.55, 0.1), B2], [box(0.36, 0.55, 2.5), M4(0.86, 0.32, 0.1), BK], [box(0.36, 0.55, 2.5), M4(-0.86, 0.32, 0.1), BK],
      [box(0.95, 0.4, 1.0), M4(0, 1.02, -0.05), B2], [cyl(0.11, 0.13, 1.7, 8), M4(0, 1.05, 1.25, PI / 2), BK], [tor(0.13, 0.03, 5, 12), M4(0, 1.05, 2.1), GN, 2],
      [box(1.52, 0.03, 0.04), M4(0, 0.83, 0.9), GN, 1.6], [box(1.52, 0.03, 0.04), M4(0, 0.83, -0.7), GN, 1.6], [box(0.04, 0.03, 2.2), M4(0, 0.83, 0.1), GN, 1.6],
      [box(0.38, 0.04, 2.5), M4(0.86, 0.12, 0.1), GN, 0.8], [box(0.38, 0.04, 2.5), M4(-0.86, 0.12, 0.1), GN, 0.8]]);
    GC = {
      hips: mergeC([[sph(0.17, 10, 8), M4(0, -0.02, 0, 0, 0, 0, 1.12, 0.82, 0.92), BK], [tor(0.17, 0.013, 5, 18), M4(0, 0.03, 0, PI / 2, 0, 0, 1.1, 0.86, 1), GN, 1.6], ln(0, -0.06, 0.15, 0.012, 0.08)]),
      spine: mergeC([[sph(0.15, 10, 8), M4(0, 0.08, 0, 0, 0, 0, 1.08, 1, 0.86), B2], ln(0, 0.08, 0.13, 0.012, 0.16), ln(0, 0.08, -0.13, 0.012, 0.16), ln(0.05, 0.05, 0.12, 0.06, 0.012, -0.3), ln(-0.05, 0.11, 0.12, 0.06, 0.012, 0.3)]),
      chest: mergeC([[sph(0.21, 12, 9), M4(0, 0.12, 0, 0, 0, 0, 1.22, 1.05, 0.86), BK], ...lines(0.08), ...back(0.12), [sph(0.075, 8, 6), M4(0, 0.31, 0, 0, 0, 0, 1, 1.4, 1), BK],
        [sph(0.1, 8, 6), M4(0.21, 0.26, 0, 0, 0, 0, 1.1, 0.75, 1.05), B2], [sph(0.1, 8, 6), M4(-0.21, 0.26, 0, 0, 0, 0, 1.1, 0.75, 1.05), B2], dot(0.24, 0.3, 0.06), dot(-0.24, 0.3, 0.06),
        [cone(0.03, 0.11, 5), M4(0.22, 0.2, 0.02, PI), B2], [cone(0.03, 0.11, 5), M4(-0.22, 0.2, 0.02, PI), B2]]),
      head: mergeC([[sph(0.14, 14, 10), M4(0, 0.1, 0, 0, 0, 0, 1.05, 1.12, 1.0), BK], [tor(0.056, 0.014, 6, 18), M4(0, 0.11, 0.126), GN, 2.4], [sph(0.028, 8, 6), M4(0, 0.11, 0.13), GN, 2.8], [tor(0.03, 0.006, 4, 12), M4(0.075, 0.16, 0.1, 0, 0.5, 0), GN, 2],
        [box(0.012, 0.012, 0.22), M4(0, 0.25, -0.02), GN, 1.6], [box(0.012, 0.1, 0.012), M4(0.135, 0.12, 0.02), GN, 1.6], [box(0.012, 0.1, 0.012), M4(-0.135, 0.12, 0.02), GN, 1.6], ln(0, 0.13, -0.14, 0.012, 0.14),
        [box(0.05, 0.012, 0.012), M4(0, 0.03, 0.12), GN, 1.4], [cone(0.025, 0.08, 5), M4(0.04, -0.01, 0.07, PI), B2], [cone(0.025, 0.08, 5), M4(-0.04, -0.01, 0.07, PI), B2]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), handL: hand(), handR: hand(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), footL: foot(), footR: foot(),
      cannon: mergeC([[cyl(0.1, 0.12, 0.44, 10), M4(0, -0.3, 0), B2], [tor(0.112, 0.018, 5, 14), M4(0, -0.2, 0, PI / 2), GN, 1.8], [tor(0.105, 0.018, 5, 14), M4(0, -0.38, 0, PI / 2), GN, 1.8],
        [tor(0.085, 0.024, 5, 14), M4(0, -0.52, 0, PI / 2), GN, 2.4], [cyl(0.06, 0.06, 0.04, 10), M4(0, -0.53, 0), GN, 2.6]]),
      pods: mergeC([[box(0.13, 0.12, 0.22), M4(0.17, 0.37, -0.05), B2], [box(0.13, 0.12, 0.22), M4(-0.17, 0.37, -0.05), B2],
        [cyl(0.025, 0.025, 0.01, 8), M4(0.14, 0.39, 0.065, PI / 2), GN, 2], [cyl(0.025, 0.025, 0.01, 8), M4(0.2, 0.35, 0.065, PI / 2), GN, 2],
        [cyl(0.025, 0.025, 0.01, 8), M4(-0.14, 0.39, 0.065, PI / 2), GN, 2], [cyl(0.025, 0.025, 0.01, 8), M4(-0.2, 0.35, 0.065, PI / 2), GN, 2]]),
      tank,
    };
    GC.mats = { body: bodyMat({ roughness: 0.22, metalness: 0.55 }) };
    return GC;
  }
  const SC = 'xaTechStance';
  const CANNON = ['ox151', 'ox152'], PODS = ['ox156'];
  G.OmniReg.add({
    key: 'circuito', n: 'CIRCUITO', code: '15', icon: '🔌', s: 1.0, armor: 0.08, spd: 1.0, dur: 25, glow: 0x3aff6a, hideBen: true, stance: SC,
    build(c) {
      const g = circuitoGeo();
      const anchor = new T.Group(); c.rig.root.add(anchor);
      const list = mountParts(c, 'circuito', bodyDefs(g).concat([['foreR', g.cannon, 'body', 'cannon', 'foreR'], ['chest', g.pods, 'body', 'pods', 'chest']]), g.mats);
      const tk = new T.Mesh(g.tank, g.mats.body); tk.castShadow = false; tk.visible = false; anchor.add(tk);
      refOf(c, 'circuito').tank = tk;
      list.push(anchor);
      return list;
    },
    onExit(c) { c._xaTankUntil = 0; },
    tick(c, dt) {
      const r = refOf(c, 'circuito'), t = G.W.time;
      if (r.cannon) { r.cannon.visible = moveIs(c, CANNON); if (r.handR) r.handR.visible = !r.cannon.visible; }
      if (r.pods) r.pods.visible = moveIs(c, PODS);
      if (r.tank) r.tank.visible = c._xaTankUntil > t && c.state !== 'dead';
      if (GC) GC.mats.body.userData.gk.value = 0.85 + Math.sin(t * 4) * 0.3;
      if (Math.random() < (low() ? 0.04 : 0.12)) FX.glow(c.pos.clone().add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(0.4, 1.8), G.rand(-0.3, 0.3))), 1, { color: 0x3aff6a, speed: 0.4, size: 0.12 });
    },
    moves: [
      { id: 'ox151', n: 'Canhão de Fusão', type: 'atk', cost: 12, cd: 5, r: [0, 20], d: 'O braço vira um canhão, carrega e dispara um raio verde enorme que atravessa todos.',
        a: [[0, SC], [0.12, 'xaCannon', 'io'], [0.5, 'xaCannon'], [0.56, 'xaCannonKick', 'snap'], [0.75, 'xaCannonKick'], [0.92, SC, 'sine']],
        ev: [[0.14, 'xaCharge', { kind: 'laser', dur: 0.36, hand: 'R', r: 0.6 }], [0.52, 'oBeam', { kind: 'laser', len: 20, w: 0.75, dmg: 34, kb: 12, up: 3 }]] },
      { id: 'ox152', n: 'Rajada de Laser', type: 'atk', cost: 8, cd: 3, r: [0, 18], d: 'Três disparos rápidos de laser do braço-canhão.',
        a: [[0, SC], [0.1, 'xaCannon', 'snap'], [0.6, 'xaCannon'], [0.76, SC, 'sine']], ev: [[0.18, 'oShot', { kind: 'laser', n: 3, gap: 0.12, spd: 42, size: 0.2, dmg: 11, kb: 3 }]] },
      { id: 'ox153', n: 'Torreta', type: 'ctl', cost: 10, cd: 7, r: [0, 16], d: 'A gosma do corpo vira uma torreta de tripé que gira e atira laser sozinha no inimigo mais perto por 5s.',
        a: AW(SC, 'xaRaiseLoad', 'xaPalmGround', 0.12, 0.28, 0.5, 0.7), ev: [[0.28, 'xaTurret', { dur: 5, gap: 0.6, dmg: 8 }]] },
      { id: 'ox154', n: 'Infectar Máquina', type: 'ctl', cost: 9, cd: 6, r: [2, 16], d: 'Cospe uma gota de nanomáquinas: o alvo perde chi, fica lento, sofre dano contínuo e tem todos os golpes travados por 1,5s.',
        a: AW(SC, 'xaThrowWind', 'xaThrow', 0.12, 0.25, 0.4, 0.58), ev: [[0.25, 'xaInfect', { dmg: 8, dur: 3, dps: 6, drain: 15, hack: 1.5, slow: 2.5 }]] },
      { id: 'ox155', n: 'Armadura Tecnológica', type: 'def', cost: 7, cd: 8, r: [0, 30], d: 'Recobre o corpo de placas: escudo que absorve 120 de dano por 5s.',
        a: [[0, SC], [0.15, 'xaArmor', 'snap'], [0.6, 'xaArmor'], [0.76, SC, 'sine']], ev: [[0.2, 'xaBuff', { kind: 'laser', shield: 120, dur: 5, shell: 'tech', text: 'ARMADURA TECNOLÓGICA' }]] },
      { id: 'ox156', n: 'Mísseis Teleguiados', type: 'atk', cost: 11, cd: 5, r: [3, 22], d: 'Abre lançadores nos ombros e solta quatro mísseis que perseguem o alvo.',
        a: [[0, SC], [0.15, 'xaPods', 'snap'], [0.75, 'xaPods'], [0.9, SC, 'sine']], ev: [[0.22, 'oShot', { kind: 'missile', from: 'shoulder', n: 4, gap: 0.12, spd: 15, home: 3.2, size: 0.2, dmg: 8, boom: 1.5, boomDmg: 6, life: 3.2 }]] },
      { id: 'ox157', n: 'Escorrer', type: 'mob', cost: 5, cd: 3, r: [0, 14], d: 'Derrete numa poça, escorre por baixo dos golpes (intocável) e sai atrás do alvo.', noLock: true,
        a: [[0, SC], [0.1, 'xaMelt', 'io'], [0.55, 'xaMelt'], [0.78, SC, 'sine']], ev: [[0.12, 'xaMelt', { dist: 7, t: 0.42, slowR: 1.6 }]] },
      { id: 'ox158', n: 'Fusão com Tanque', type: 'sup', cost: 60, cd: 20, r: [0, 22], d: 'SUPREMA: funde-se a um tanque blindado — três tiros de canhão explosivos e uma rajada de metralhadora.', sa: true,
        a: [[0, SC], [0.15, 'xaTankCrouch', 'io'], [2.6, 'xaTankCrouch'], [2.8, SC, 'sine']],
        ev: [[0.15, 'xaTank', { dur: 2.6 }], [0.55, 'oShot', { kind: 'missile', from: 'tank', n: 3, gap: 0.5, spd: 28, size: 0.32, dmg: 20, kb: 10, up: 4, boom: 3, boomDmg: 14 }], [0.8, 'oShot', { kind: 'laser', from: 'tank2', n: 12, gap: 0.1, spd: 46, size: 0.12, dmg: 3, kb: 0.5, minor: true }]] },
    ],
  });
})();
