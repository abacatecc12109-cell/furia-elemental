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
    flame: mergeC([[cone(0.42, 1.7, 7), null, 0xb83a08], [cone(0.24, 1.15, 6), M4(0, 0.02, 0), 0xc07a20]]),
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

  // chuva do céu: meteoros de magma ou fragmentos de cristal caindo em volta do alvo (ou de todos com p.all)
  class Faller {
    constructor(o) {
      Object.assign(this, o); this.age = 0; this.T = o.fall || 0.5;
      this.from = this.to.clone().add(new T.Vector3(G.rand(-1.5, 1.5), 9, G.rand(-1.5, 1.5)));
      this.mesh = new T.Group();
      if (this.kind === 'crystal') { const m = new T.Mesh(FXG.shard, FXM.crystal); m.scale.setScalar(this.size || 1); this.mesh.add(m); this.spin = m; }
      else { const m = new T.Mesh(FXG.meteor, FXM.rock); m.scale.setScalar(this.size || 1); this.mesh.add(m); const g = new T.Mesh(FXG.glowS, FXM.fireOut); g.scale.setScalar(0.5 * (this.size || 1)); this.mesh.add(g); this.spin = m; }
      this.mesh.position.copy(this.from);
      FX.marker(this.to, this.r || 1.3, this.T, this.kind === 'crystal' ? 0x0a4a44 : 0x501a00);
    }
    update(dt) {
      this.age += dt; const k = Math.min(1, this.age / this.T);
      this.pos = this.from.clone().lerp(this.to, k * k);
      this.mesh.position.copy(this.pos);
      if (this.kind === 'crystal') this.spin.rotation.y += dt * 5;
      else { this.spin.rotation.x += dt * 8; this.spin.rotation.z += dt * 6; FX.flame(this.pos, low() ? 1 : 2, { spread: 0.2, size: 0.5, up: 1.5, life: 0.5 }); }
      if (k < 1) return true;
      const o = this.owner;
      if (alive(o)) G.omniNova(o, this.to.clone(), { kind: this.kind, r: this.r || 1.3, dmg: this.dmg || 8, kb: this.kb || 4, up: this.up || 3, burn: this.burn, slow: this.slow, stun: 0.3 });
      if (this.kind === 'crystal') FX.debris(this.to.clone().setY(0.3), low() ? 2 : 4, { speed: 5, size: 0.4, color: 0x8afff0 });
      return false;
    }
  }
  A.xaRain = (c, p) => {
    const n = p.n || 8, list = (p.all ? foes(c) : [target(c, 30)]).filter(Boolean);
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.08), () => {
      if (!alive(c)) return;
      const f = list.length ? list[i % list.length] : null;
      const ctr = f && alive(f) ? f.pos.clone() : c.front(5, 0);
      const a = Math.random() * 6.28, rr = i < list.length ? G.rand(0, 0.5) : G.rand(0.3, p.rad || 2.6);
      const to = inArena(ctr.add(new T.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr))).setY(0);
      G.W.add(new Faller(Object.assign({}, p, { owner: c, to })));
    }, c);
    G.SFX.play(p.kind === 'crystal' ? 'ice' : 'fire', 0.6);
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
  const flameWallM = glowMat(0.65);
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
    FX.crack(pt, 2.2, 3); FX.flash(pt.clone().setY(1.2), 0xffa040, 2.2, 0.25);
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
    FX.flash(hp, col, 2, 0.25); FX.glow(hp, low() ? 6 : 14, { color: col, speed: 3 });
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
    FX.flash(c.pos.clone().setY(1.2), 0x5ab8ff, r * 0.5, 0.4);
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
      FX.flash(pt, 0xffb08a, 0.7, 0.08); FX.glow(pt, 3, { color: 0xff7a4a, speed: 3 });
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
    const spd = p.spd || 20, T0 = dist / spd;
    c.inv = Math.max(c.inv, T0 + 0.25); c.hidden = true; // poça: atravessa o alvo (sem empurrão entre corpos)
    const pud = new T.Group(); const m = new T.Mesh(FXG.disc, FXM.puddle); m.rotation.x = -Math.PI / 2; pud.add(m);
    FX.temp(pud, T0 + 0.3, (e, k) => { pud.position.copy(c.pos).setY(0.03); const s = Math.sin(Math.min(1, k * 1.2) * Math.PI); m.scale.set(0.9 * s + 0.05, 0.7 * s + 0.05, 1); });
    G.SFX.play('splash', 0.7);
    c.dash = { vel: dir.clone().multiplyScalar(spd), t: T0, hit: null,
      trail: (f) => { if (Math.random() < 0.6) FX.glow(f.pos.clone().setY(0.15), 1, { color: 0x3aff6a, speed: 0.6, size: 0.18 }); if (Math.random() < 0.3) FX.splash(f.pos.clone().setY(0.1), 2, { speed: 1.5, size: 0.18, noGlow: true }); },
      end: (f) => { f.hidden = false; if (f0 && alive(f0)) faceTo(f, f0.pos); FX.glow(f.pos.clone().setY(0.6), 10, { color: 0x3aff6a, speed: 3 }); if (p.slowR) for (const e of foes(f)) if (flatD(e.pos, f.pos) < p.slowR) e.slowT = Math.max(e.slowT, 1.5); } };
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
    const R = 0x2c1a14, R2 = 0x4a2a1c, LV = 0xff5a10, HOT = 0xffb030;
    const arm = (s) => mergeC([[dod(0.105), M4(0.02 * s, 0.03, 0, 0.3, 0.2, 0, 1.15, 0.95, 1.05), R2], seg(0.3, 0.08, 0.066, R), [box(0.016, 0.2, 0.02), M4(0.075 * s, -0.15, 0.01), LV, 1.3],
      [tor(0.1, 0.014, 5, 14), M4(0.02 * s, -0.02, 0, Math.PI / 2, 0, 0.3 * s), LV, 1.2]]);
    const fore = (s) => mergeC([seg(0.26, 0.068, 0.058, R2), [tor(0.06, 0.013, 5, 12), M4(0, -0.24, 0, Math.PI / 2), LV, 1.3], [box(0.014, 0.14, 0.02), M4(0.05 * s, -0.12, 0.03, 0, 0, 0.2 * s), LV, 1.1],
      [dod(0.075), M4(0, -0.33, 0.01, 0.2, 0, 0, 0.95, 1.1, 0.95), R], [box(0.085, 0.022, 0.02), M4(0, -0.36, 0.06), HOT, 1.6]]);
    const leg = (s) => mergeC([seg(0.45, 0.1, 0.078, R), [dod(0.065), M4(0, -0.44, 0.04), R2], [box(0.016, 0.26, 0.02), M4(0.08 * s, -0.22, 0.02), LV, 1.2]]);
    const shin = (s) => mergeC([seg(0.4, 0.078, 0.062, R2), [box(0.016, 0.2, 0.02), M4(0, -0.2, 0.07), LV, 1.2], [tor(0.064, 0.012, 5, 12), M4(0, -0.37, 0, Math.PI / 2), LV, 1.3],
      [dod(0.085), M4(0, -0.44, 0.06, 0, 0, 0, 0.95, 0.6, 1.55), R], [box(0.09, 0.015, 0.02), M4(0, -0.44, 0.19), HOT, 1.4]]);
    GB = {
      hips: mergeC([[dod(0.17), M4(0, -0.03, 0, 0, 0.3, 0, 1.2, 0.75, 0.95), R], [tor(0.17, 0.022, 5, 18), M4(0, 0.05, 0, Math.PI / 2, 0, 0, 1.05, 0.85, 1), LV, 1.2]]),
      spine: mergeC([[ico(0.15), M4(0, 0.08, 0, 0, 0, 0, 1.05, 0.95, 0.85), R2], [sph(0.085, 8, 6), M4(0, 0.09, 0.065), LV, 1.4]]),
      chest: mergeC([[dod(0.2), M4(0, 0.13, 0, 0, 0.2, 0, 1.45, 1.05, 0.85), R], [ico(0.1), M4(0.095, 0.16, 0.08, 0, 0, 0, 1.15, 0.8, 0.7), R2], [ico(0.1), M4(-0.095, 0.16, 0.08, 0, 0, 0, 1.15, 0.8, 0.7), R2],
        [box(0.022, 0.24, 0.02), M4(0, 0.1, 0.165), LV, 1.3], [box(0.016, 0.15, 0.02), M4(0.07, 0.03, 0.15, 0, 0, 0.6), LV, 1.2], [box(0.016, 0.15, 0.02), M4(-0.07, 0.03, 0.15, 0, 0, -0.6), LV, 1.2],
        [oct(0.045), M4(0, 0.2, 0.165), HOT, 2], [cyl(0.075, 0.095, 0.15, 7), M4(0, 0.31, 0), R2], [dod(0.12), M4(0, 0.2, -0.1, 0, 0, 0, 1.4, 1, 0.8), R]]),
      head: mergeC([[ico(0.135), M4(0, 0.1, 0, 0, 0, 0, 0.95, 1.05, 1.0), R], [box(0.15, 0.06, 0.12), M4(0, 0.02, 0.045), R2], [box(0.21, 0.035, 0.06), M4(0, 0.138, 0.1, 0.25), R2],
        [sph(0.026, 8, 6), M4(0.047, 0.112, 0.118, 0, 0, -0.25, 1.4, 0.65, 0.6), HOT, 2.2], [sph(0.026, 8, 6), M4(-0.047, 0.112, 0.118, 0, 0, 0.25, 1.4, 0.65, 0.6), HOT, 2.2],
        [box(0.08, 0.012, 0.02), M4(0, 0.04, 0.11), LV, 1.6]]),
      flameHead: mergeC([[cone(0.13, 0.42, 7), M4(0, 0.15, -0.04, -0.35), 0xd0300a], [cone(0.065, 0.24, 6), M4(0.08, 0.14, -0.01, -0.2, 0, -0.55), 0xd8400c], [cone(0.065, 0.24, 6), M4(-0.08, 0.14, -0.01, -0.2, 0, 0.55), 0xd8400c],
        [cone(0.08, 0.3, 6), M4(0, 0.17, -0.02, -0.3), 0xe08a20], [cone(0.05, 0.2, 5), M4(0, 0.16, -0.13, -1.0), 0xc02808]]),
      flameSh: mergeC([[cone(0.065, 0.26, 6), M4(0.27, 0.27, -0.03, -0.1, 0, -0.3), 0xd0380a], [cone(0.065, 0.26, 6), M4(-0.27, 0.27, -0.03, -0.1, 0, 0.3), 0xd0380a],
        [cone(0.035, 0.17, 5), M4(0.27, 0.28, -0.03, -0.1, 0, -0.3), 0xe08a20], [cone(0.035, 0.17, 5), M4(-0.27, 0.28, -0.03, -0.1, 0, 0.3), 0xe08a20],
        [cone(0.05, 0.22, 5), M4(0.08, 0.27, -0.17, -0.7), 0xff5a10], [cone(0.05, 0.22, 5), M4(-0.08, 0.27, -0.17, -0.7), 0xff5a10]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), legL: leg(1), legR: leg(-1), shinL: shin(1), shinR: shin(-1),
    };
    GB.mats = { body: bodyMat({ roughness: 0.85, metalness: 0.05, flatShading: true }), fl: glowMat(0.7) };
    return GB;
  }
  const BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];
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
      { id: 'ox113', n: 'Voo de Cometa', type: 'mob', cost: 6, cd: 3, r: [0, 16], d: 'Voa como um cometa até o alvo e explode ao chegar.', noLock: true,
        a: [[0, SB], [0.1, 'xaCurl', 'io'], [0.2, 'xaFly', 'snap'], [0.66, 'xaFly'], [0.78, 'xaPalmGround', 'snap'], [0.92, SB, 'sine']],
        ev: [[0.2, 'oDash', { kind: 'fire', to: 'target', dist: 11, spd: 20, lift: 2.4, dmg: 12, kb: 4, endNova: { r: 2.6, dmg: 16, kb: 8, up: 5, burn: 1 } }]] },
      { id: 'ox114', n: 'Muralha de Fogo', type: 'ctl', cost: 9, cd: 6, r: [0, 8], d: 'Ergue uma muralha de chamas à frente: queima e deixa lento quem cruza e queima os tiros inimigos.',
        a: AW(SB, 'xaSweepWind', 'xaSweepOut', 0.15, 0.3, 0.55, 0.75), ev: [[0.3, 'xaFireWall', { dist: 3.2, w: 6, dur: 3.5, tick: 0.3, dmg: 4, burn: 1, dmg0: 12, up: 5 }]] },
      { id: 'ox115', n: 'Chuva de Brasas', type: 'ctl', cost: 10, cd: 5, r: [0, 18], d: 'Chama oito meteoros de magma que caem em volta do alvo.',
        a: AW(SB, 'xaCurl', 'xaSkyCall', 0.14, 0.28, 0.75, 0.95), ev: [[0.3, 'xaRain', { kind: 'fire', n: 8, gap: 0.09, rad: 2.8, r: 1.3, dmg: 8, burn: 1, size: 0.9 }]] },
      { id: 'ox116', n: 'Punho Vulcânico', type: 'atk', cost: 8, cd: 3, r: [0, 3], d: 'Gancho em brasa que joga o alvo para cima numa erupção de fogo.',
        a: [[0, SB], [0.14, 'xaUpperLoad', 'io'], [0.3, 'xaUpper', 'snap'], [0.52, 'xaUpper'], [0.72, SB, 'sine']],
        ev: [[0.3, 'oMelee', { kind: 'fire', reach: 1.1, rad: 1.3, dmg: 20, kb: 4, up: 10, burn: 1.2 }], [0.34, 'xaErupt', { dist: 1.3, r: 1.6, dmg: 8, up: 6 }]] },
      { id: 'ox117', n: 'Escudo Térmico', type: 'def', cost: 7, cd: 7, r: [0, 30], d: 'Envolve o corpo em calor: recebe 45% menos dano por 3,5s e queima quem chega perto.',
        a: [[0, SB], [0.12, 'xaGuardX', 'snap'], [0.32, 'xaStar', 'snap'], [0.5, 'xaStar'], [0.68, SB, 'sine']], ev: [[0.3, 'xaBuff', { kind: 'fire', armor: 0.45, dur: 3.5, shell: 'fire', aura: { r: 2.2, dmg: 4, tick: 0.4, burn: 1 }, text: 'ESCUDO TÉRMICO' }]] },
      { id: 'ox118', n: 'Supernova', type: 'sup', cost: 60, cd: 20, r: [0, 9], d: 'SUPREMA: junta todo o calor do corpo e explode como uma estrela. Área enorme e queimadura forte.', sa: true,
        a: [[0, SB], [0.15, 'xaCurl', 'io'], [0.85, 'xaCurl'], [0.98, 'xaStar', 'snap'], [1.45, 'xaStar'], [1.7, SB, 'sine']], lift: [[0, 0], [0.3, 0.5], [0.9, 0.8], [1.1, 0.4], [1.5, 0]],
        ev: [[0.15, 'xaCharge', { kind: 'fire', dur: 0.8, r: 1.4 }], [0.98, 'oNova', { kind: 'fire', r: 8, dmg: 72, kb: 15, up: 9, burn: 3 }]] },
    ],
  });

  // =====================================================================================
  // DISPARO (12) — velocista réptil azul de capacete com visor, cauda e rodas nos pés
  // =====================================================================================
  let GD = null;
  function disparoGeo() {
    if (GD) return GD;
    const BL = 0x2152c4, BK = 0x121418, CY = 0x46e6ff, VI = 0x0c2450, WH = 0xe8ecf2;
    const arm = (s) => mergeC([[sph(0.07, 10, 8), M4(0.01 * s, 0.01, 0), BK], seg(0.28, 0.056, 0.046, BL), [tor(0.052, 0.012, 5, 12), M4(0, -0.12, 0, Math.PI / 2), BK]]);
    const fore = (s) => mergeC([seg(0.24, 0.047, 0.04, BL), [cyl(0.048, 0.05, 0.08, 8), M4(0, -0.2, 0), BK], [box(0.012, 0.1, 0.012), M4(0.04 * s, -0.1, 0.02), CY, 1.2],
      [sph(0.048, 8, 6), M4(0, -0.29, 0.01, 0, 0, 0, 0.9, 1.1, 0.8), BK],
      [cone(0.013, 0.08, 5), M4(0.022, -0.31, 0.035, 2.6), WH], [cone(0.013, 0.08, 5), M4(-0.022, -0.31, 0.035, 2.6), WH], [cone(0.013, 0.07, 5), M4(0, -0.33, 0.03, 2.8), WH]]);
    const leg = (s) => mergeC([seg(0.43, 0.085, 0.056, BL), [box(0.02, 0.3, 0.1), M4(0.07 * s, -0.2, 0, 0, 0, 0.12 * s), BK], [sph(0.06, 8, 6), M4(0, -0.43, 0.02), BK]]);
    const shin = () => mergeC([seg(0.38, 0.058, 0.045, BK), [box(0.012, 0.22, 0.012), M4(0, -0.18, 0.055), CY, 1.3], [box(0.1, 0.07, 0.17), M4(0, -0.39, 0.03), BL], [box(0.06, 0.02, 0.06), M4(0, -0.36, 0.12, 0.5), CY, 1.2]]);
    const wheel = () => mergeC([[tor(0.062, 0.024, 6, 14), M4(0, 0, 0, 0, Math.PI / 2, 0), BK], [cyl(0.045, 0.045, 0.05, 10), M4(0, 0, 0, 0, 0, Math.PI / 2), CY, 0.9], [box(0.052, 0.1, 0.012), M4(0, 0, 0), WH]]);
    // cauda: segmentos listrados, sai do quadril para trás e desce
    const tp = [[0, 0.02, -0.12], [0, 0.07, -0.38], [0, 0.07, -0.62], [0, 0.02, -0.85], [0, -0.06, -1.05]], tr = [0.075, 0.06, 0.045, 0.032, 0.018];
    const tail = [];
    for (let i = 0; i < tp.length - 1; i++) tail.push(rod(tp[i], tp[i + 1], tr[i], tr[i + 1], i % 2 ? BK : BL, 0, 7));
    tail.push([cone(0.022, 0.16, 5), M4(0, -0.06, -1.05, -1.8), CY, 1.4]);
    GD = {
      hips: mergeC([[sph(0.15, 10, 8), M4(0, -0.02, 0, 0, 0, 0, 1.1, 0.8, 0.95), BK]]),
      chest: mergeC([[sph(0.17, 12, 9), M4(0, 0.13, 0, 0, 0, 0, 1.12, 1.15, 0.82), BL], [cyl(0.11, 0.13, 0.24, 8), M4(0, -0.06, 0), BK], [box(0.25, 0.17, 0.06), M4(0, 0.13, 0.115, -0.1), BK],
        [box(0.065, 0.016, 0.012), M4(0.025, 0.155, 0.148, 0, 0, 0.6), CY, 1.6], [box(0.065, 0.016, 0.012), M4(-0.025, 0.155, 0.148, 0, 0, -0.6), CY, 1.6],
        [box(0.065, 0.016, 0.012), M4(0.025, 0.115, 0.148, 0, 0, 0.6), CY, 1.6], [box(0.065, 0.016, 0.012), M4(-0.025, 0.115, 0.148, 0, 0, -0.6), CY, 1.6],
        [cyl(0.048, 0.06, 0.16, 8), M4(0, 0.33, 0), BK], [box(0.02, 0.14, 0.2), M4(0, 0.2, -0.14, 0.2), BK]]),
      head: mergeC([[sph(0.14, 12, 10), M4(0, 0.12, -0.04, 0, 0, 0, 1.0, 1.0, 1.35), BL], [box(0.03, 0.06, 0.3), M4(0, 0.25, -0.07, 0.08), BK],
        [new T.SphereGeometry(0.13, 14, 8, 0, Math.PI, 0.3 * Math.PI, 0.38 * Math.PI), M4(0, 0.11, 0.0, 0, 0, 0, 1.05, 1.0, 1.25), VI, 0.35],
        [box(0.16, 0.018, 0.02), M4(0, 0.115, 0.158), CY, 2], [box(0.1, 0.055, 0.11), M4(0, 0.025, 0.07), BL], [box(0.08, 0.012, 0.02), M4(0, 0.005, 0.12), BK],
        [cone(0.03, 0.16, 5), M4(0.08, 0.16, -0.2, -2.3), BK], [cone(0.03, 0.16, 5), M4(-0.08, 0.16, -0.2, -2.3), BK]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(),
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
    onEnter(c) { const r = refOf(c, 'disparo'); for (const w of [r.wL, r.wR]) if (w) w.position.set(0, -0.01, 0.03); },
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
      { id: 'ox126', n: 'Volta na Arena', type: 'mob', cost: 6, cd: 4, r: [0, 30], d: 'Dá uma volta e meia em volta do alvo numa piscada (intocável) e para atrás dele com um soco nas costas.', noLock: true,
        a: [[0, SD], [0.06, 'xaDash', 'snap'], [0.6, 'xaDash'], [0.72, 'xaSkid', 'io'], [0.9, SD, 'sine']], ev: [[0.08, 'xaCircle', { laps: 1.5, r: 2.8, dur: 0.55, dmg: 7, gap: 0.5, inv: 0.6, endHit: { dmg: 10, kb: 6, stun: 0.4 } }]] },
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
    const CR = 0x4ad8c4, C2 = 0x9af6ff, DK = 0x102a30, CO = 0xeafff8;
    const arm = (s) => mergeC([[oct(0.1), M4(0.03 * s, 0.05, 0, 0, 0, -0.5 * s, 0.85, 1.4, 0.85), C2, 0.25], [oct(0.05), M4(0.08 * s, 0.17, -0.02, 0, 0, -0.45 * s, 0.5, 2.4, 0.5), C2, 0.5],
      [cyl(0.068, 0.058, 0.3, 6), M4(0, -0.15, 0), DK], [oct(0.07), M4(0, -0.15, 0, 0, 0.4, 0, 1.05, 2.0, 1.05), CR, 0.12]]);
    const fore = (s) => mergeC([[cyl(0.06, 0.05, 0.26, 6), M4(0, -0.13, 0), CR, 0.12], [oct(0.04), M4(0.02 * s, -0.04, -0.06, 2.2, 0, 0, 0.5, 2, 0.5), C2, 0.4],
      [oct(0.06), M4(0, -0.32, 0.01, 0, 0.4, 0, 0.9, 1.35, 0.7), C2, 0.2]]);
    const leg = (s) => mergeC([[cyl(0.09, 0.07, 0.45, 6), M4(0, -0.22, 0), DK], [oct(0.11), M4(0, -0.2, 0.035, 0, 0.4, 0, 1.0, 2.1, 1.0), CR, 0.12], [oct(0.05), M4(0.07 * s, -0.12, 0, 0, 0, -0.5 * s, 0.5, 1.8, 0.5), C2, 0.3], [oct(0.05), M4(0, -0.43, 0.07, 0, 0, 0, 0.6, 1.4, 0.6), C2, 0.35]]);
    const shin = () => mergeC([[cyl(0.07, 0.055, 0.4, 6), M4(0, -0.2, 0), CR, 0.12], [oct(0.05), M4(0, -0.2, 0.05, 0, 0, 0, 0.6, 2.4, 0.6), C2, 0.3], [oct(0.08), M4(0, -0.45, 0.06, 0, 0, 0, 0.85, 0.55, 1.6), DK]]);
    GP = {
      hips: mergeC([[oct(0.17), M4(0, -0.03, 0, 0, Math.PI / 4, 0, 1.15, 0.7, 0.9), DK], [oct(0.06), M4(0, -0.02, 0.12, 0, 0, 0, 1, 1.2, 0.5), CR, 0.2]]),
      spine: mergeC([[cyl(0.12, 0.14, 0.2, 6), M4(0, 0.08, 0), DK]]),
      chest: mergeC([[cyl(0.23, 0.14, 0.3, 6), M4(0, 0.12, 0, 0, Math.PI / 6, 0, 1, 1, 0.7), CR, 0.12], [oct(0.1), M4(0.085, 0.17, 0.08, 0, 0, 0, 1.15, 0.85, 0.5), C2, 0.2], [oct(0.1), M4(-0.085, 0.17, 0.08, 0, 0, 0, 1.15, 0.85, 0.5), C2, 0.2],
        [oct(0.045), M4(0, 0.2, 0.135, 0, 0, 0, 1, 1.3, 0.7), CO, 1.8], [cyl(0.06, 0.07, 0.12, 6), M4(0, 0.31, 0), DK],
        [oct(0.1), M4(0.12, 0.32, -0.12, -0.6, 0, -0.45, 0.5, 2.3, 0.5), C2, 0.35], [oct(0.1), M4(-0.12, 0.32, -0.12, -0.6, 0, 0.45, 0.5, 2.3, 0.5), C2, 0.35], [oct(0.08), M4(0, 0.28, -0.15, -0.85, 0, 0, 0.5, 2.4, 0.5), C2, 0.35]]),
      head: mergeC([[oct(0.135), M4(0, 0.1, 0, 0, Math.PI / 4, 0, 0.85, 1.15, 0.95), CR, 0.12], [oct(0.07), M4(0, 0.25, -0.03, -0.3, 0, 0, 0.55, 2.3, 0.9), C2, 0.4],
        [oct(0.04), M4(0.085, 0.2, -0.02, 0, 0, -0.55, 0.6, 2, 0.6), C2, 0.4], [oct(0.04), M4(-0.085, 0.2, -0.02, 0, 0, 0.55, 0.6, 2, 0.6), C2, 0.4],
        [box(0.045, 0.013, 0.012), M4(0.042, 0.115, 0.098, 0, 0.45, -0.25), CO, 2.2], [box(0.045, 0.013, 0.012), M4(-0.042, 0.115, 0.098, 0, -0.45, 0.25), CO, 2.2], [box(0.06, 0.05, 0.08), M4(0, 0.03, 0.05), DK]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(),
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
      if (r.blade) { const on = moveIs(c, ['ox136']); r.blade.visible = on; if (on) r.blade.scale.y = G.damp(r.blade.scale.y, 1, 20, dt); else r.blade.scale.y = 0.2; }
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
      { id: 'ox137', n: 'Rampa de Cristal', type: 'mob', cost: 6, cd: 3.5, r: [0, 14], d: 'Cria uma rampa de cristal, salta por ela e cai sobre o alvo com um anel de espinhos.', noLock: true,
        a: [[0, SP], [0.1, 'xaRaiseLoad', 'io'], [0.2, 'xaLeapUp', 'snap'], [0.62, 'xaLeapUp'], [0.76, 'xaPalmGround', 'snap'], [0.98, 'xaPalmGround'], [1.15, SP, 'sine']],
        ev: [[0.18, 'oLeap', { kind: 'crystal', ramp: true, vy: 11, fwd: 11, slam: { kind: 'crystal', r: 2.6, dmg: 20, kb: 6, up: 6 }, spikes: { n: 6, rad: 2.2, w: 0.7, h: 1.2, dmg: 8, up: 4 } }]] },
      { id: 'ox138', n: 'Chuva de Fragmentos', type: 'sup', cost: 60, cd: 20, r: [0, 24], d: 'SUPREMA: uma chuva de fragmentos de cristal cai sobre todos os inimigos e no fim os prende em prisões que explodem.', sa: true,
        a: [[0, SP], [0.15, 'xaRaiseLoad', 'io'], [0.4, 'xaSkyCall', 'snap'], [1.4, 'xaSkyCall'], [1.55, 'xaPalmGround', 'snap'], [1.95, 'xaPalmGround'], [2.15, SP, 'sine']],
        ev: [[0.4, 'xaRain', { kind: 'crystal', all: true, n: 14, gap: 0.065, rad: 2.6, r: 1.2, dmg: 6, kb: 2, up: 2, size: 1.1, fall: 0.45 }], [1.55, 'oCage', { all: true, range: 40, dur: 1.0, dmg: 24 }]] },
    ],
  });

  // =====================================================================================
  // BRUTAMONTES (14) — gigante vermelho de quatro braços e quatro olhos
  // =====================================================================================
  let GT = null;
  function brutoGeo() {
    if (GT) return GT;
    const RD = 0xc0392b, R2 = 0x92271c, BK = 0x1a1616, BD = 0xe8dcc0, EY = 0xffd84a;
    const arm = (s) => mergeC([[sph(0.12, 10, 8), M4(0.02 * s, 0, 0, 0, 0, 0, 1, 0.9, 1), RD], seg(0.3, 0.1, 0.086, RD), [sph(0.08, 8, 6), M4(0, -0.14, 0.035), R2]]);
    const fore = () => mergeC([seg(0.27, 0.09, 0.075, RD), [cyl(0.087, 0.087, 0.09, 10), M4(0, -0.2, 0), BD], [sph(0.095, 10, 8), M4(0, -0.33, 0.02, 0, 0, 0, 1, 0.9, 1.05), R2]]);
    const leg = (s) => mergeC([seg(0.45, 0.125, 0.09, RD), [cyl(0.13, 0.12, 0.2, 10), M4(0, -0.08, 0), BK], [sph(0.08, 8, 6), M4(0, -0.44, 0.03), R2]]);
    const shin = () => mergeC([seg(0.4, 0.09, 0.07, RD), [box(0.075, 0.08, 0.24), M4(0.035, -0.45, 0.06), R2], [box(0.075, 0.08, 0.24), M4(-0.035, -0.45, 0.06), R2], [cyl(0.075, 0.08, 0.06, 8), M4(0, -0.38, 0), BD]]);
    // braço de baixo: inteiro numa malha (gira pelo ombro), antebraço dobrado para a frente
    const lowArm = () => mergeC([[sph(0.085, 8, 6), M4(0, 0, 0), RD], seg(0.25, 0.075, 0.066, RD), rod([0, -0.25, 0], [0, -0.36, 0.2], 0.066, 0.058, RD), [cyl(0.064, 0.064, 0.07, 8), M4(0, -0.33, 0.15, -1.1), BD],
      [sph(0.075, 8, 6), M4(0, -0.38, 0.26), R2]]);
    GT = {
      hips: mergeC([[sph(0.19, 10, 8), M4(0, -0.03, 0, 0, 0, 0, 1.2, 0.8, 0.95), BK], [tor(0.2, 0.025, 5, 18), M4(0, 0.04, 0, Math.PI / 2, 0, 0, 1.1, 0.85, 1), BD]]),
      spine: mergeC([[sph(0.16, 10, 8), M4(0, 0.08, 0.01, 0, 0, 0, 1.15, 1, 0.85), RD], [box(0.012, 0.12, 0.02), M4(0, 0.08, 0.14), R2], [box(0.12, 0.01, 0.02), M4(0, 0.1, 0.135), R2], [box(0.12, 0.01, 0.02), M4(0, 0.05, 0.135), R2]]),
      chest: mergeC([[sph(0.24, 12, 9), M4(0, 0.12, 0, 0, 0, 0, 1.35, 1.05, 0.85), RD], [sph(0.12, 10, 8), M4(0.1, 0.15, 0.1, 0, 0, 0, 1.15, 0.75, 0.6), RD], [sph(0.12, 10, 8), M4(-0.1, 0.15, 0.1, 0, 0, 0, 1.15, 0.75, 0.6), RD],
        [sph(0.13, 8, 6), M4(0.13, 0.3, -0.03, 0, 0, 0, 1, 0.6, 0.8), RD], [sph(0.13, 8, 6), M4(-0.13, 0.3, -0.03, 0, 0, 0, 1, 0.6, 0.8), RD], [cyl(0.09, 0.11, 0.14, 8), M4(0, 0.33, 0), RD],
        [sph(0.08, 8, 6), M4(0.24, 0.02, 0), R2], [sph(0.08, 8, 6), M4(-0.24, 0.02, 0), R2], [box(0.012, 0.16, 0.02), M4(0, 0.12, 0.19), R2]]),
      head: mergeC([[sph(0.12, 12, 9), M4(0, 0.1, 0.01, 0, 0, 0, 1, 1.0, 1.05), RD], [box(0.16, 0.075, 0.12), M4(0, 0.02, 0.04), RD], [box(0.2, 0.032, 0.05), M4(0, 0.155, 0.1, 0.15), R2],
        [box(0.03, 0.035, 0.18), M4(0, 0.22, -0.01), R2], [box(0.07, 0.01, 0.012), M4(0, 0.03, 0.105), BK],
        [sph(0.021, 8, 6), M4(0.036, 0.13, 0.116), EY, 1.8], [sph(0.021, 8, 6), M4(-0.036, 0.13, 0.116), EY, 1.8], [sph(0.019, 8, 6), M4(0.07, 0.095, 0.1), EY, 1.8], [sph(0.019, 8, 6), M4(-0.07, 0.095, 0.1), EY, 1.8]]),
      armL: arm(1), armR: arm(-1), foreL: fore(), foreR: fore(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), low: lowArm(),
    };
    GT.mats = { body: bodyMat({ roughness: 0.6, metalness: 0.05 }) };
    return GT;
  }
  const ST = 'xaBrutoStance';
  G.OmniReg.add({
    key: 'brutamontes', n: 'BRUTAMONTES', code: '14', icon: '💪', s: 1.35, armor: 0.15, spd: 0.9, dur: 25, glow: 0xff5a3a, hideBen: true, stance: ST,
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
        ev: [[0.1, 'oMelee', { kind: 'punch', n: 4, gap: 0.12, dmg: 9, kb: 0.5, stun: 0.4, rad: 1.4, reach: 1.3, lastKb: 12, lastUp: 4, lastDmg: 15 }]] },
      { id: 'ox142', n: 'Palmas Trovejantes', type: 'ctl', cost: 8, cd: 4, r: [0, 8], d: 'Bate as quatro mãos: uma onda de choque empurra longe e atordoa.',
        a: AW(ST, 'xaClapWind', 'xaClap', 0.18, 0.32, 0.5, 0.7), ev: [[0.32, 'oCone', { kind: 'sonic', len: 8, ang: 0.6, dmg: 16, kb: 14, stun: 0.6 }]] },
      { id: 'ox143', n: 'Soco no Chão', type: 'ctl', cost: 10, cd: 4.5, r: [0, 6], d: 'Esmurra o chão com os quatro punhos: o tremor joga todos para cima.',
        a: AW(ST, 'xaHammerUp', 'xaSlam', 0.2, 0.38, 0.6, 0.8), ev: [[0.38, 'oNova', { kind: 'quake', r: 5, dmg: 22, kb: 6, up: 9 }]] },
      { id: 'ox144', n: 'Agarrão e Arremesso', type: 'atk', cost: 10, cd: 4, r: [0, 3.2], d: 'Agarra o alvo, ergue sobre a cabeça e arremessa longe.',
        a: [[0, ST], [0.1, 'xaClap', 'snap'], [0.25, 'xaLift', 'io'], [0.6, 'xaLift'], [0.72, 'xaHurl', 'snap'], [0.9, 'xaHurl'], [1.05, ST, 'sine']], ev: [[0.12, 'oGrab', { range: 3.3, hold: 0.45, dmg: 10, throwDmg: 22, kb: 16, up: 6 }]] },
      { id: 'ox145', n: 'Arremesso de Rocha', type: 'atk', cost: 9, cd: 3.5, r: [3, 20], d: 'Arranca uma rocha do chão, ergue com os quatro braços e arremessa em arco.',
        a: [[0, ST], [0.12, 'xaSlam', 'io'], [0.3, 'xaLift', 'io'], [0.55, 'xaLift'], [0.64, 'xaHurl', 'snap'], [0.8, 'xaHurl'], [0.95, ST, 'sine']], ev: [[0.18, 'xaHeldRock', { hold: 0.46, dmg: 28, boom: 2.2, boomDmg: 14 }]] },
      { id: 'ox146', n: 'Salto Trovejante', type: 'mob', cost: 6, cd: 4, r: [0, 14], d: 'Salta alto e cai batendo as quatro mãos: tremor que atordoa.', noLock: true,
        a: [[0, ST], [0.1, 'xaSlam', 'io'], [0.2, 'xaLeapUp', 'snap'], [0.52, 'xaHammerUp', 'io'], [0.75, 'xaSlam', 'snap'], [0.95, 'xaSlam'], [1.12, ST, 'sine']],
        ev: [[0.2, 'oLeap', { kind: 'quake', vy: 12, fwd: 12, slam: { kind: 'quake', r: 4.5, dmg: 22, kb: 6, up: 8, stun: 0.7 } }]] },
      { id: 'ox147', n: 'Fúria dos Quatro', type: 'def', cost: 7, cd: 8, r: [0, 30], d: 'Ruge batendo no peito: empurra quem está perto e por 4s recebe 35% menos dano, não se abala com golpes e bate 20% mais forte.',
        a: [[0, ST], [0.15, 'xaRoar', 'snap'], [0.7, 'xaRoar'], [0.9, ST, 'sine']], ev: [[0.2, 'xaBuff', { kind: 'punch', armor: 0.35, power: 0.2, dur: 4, text: 'FÚRIA!', roar: true }], [0.22, 'oNova', { kind: 'sonic', r: 3, dmg: 6, kb: 10 }]] },
      { id: 'ox148', n: 'Tempestade de Punhos', type: 'sup', cost: 60, cd: 20, r: [0, 10], d: 'SUPREMA: avança e solta uma tempestade de socos com os quatro braços; termina com uma pancada dupla que racha o chão.', noLock: true, sa: true,
        a: [[0, ST], [0.1, 'xaDash', 'snap'], [0.32, 'xaPunchR', 'snap'], [0.42, '~xaPunchR', 'snap'], [0.52, 'xaPunchR', 'snap'], [0.62, '~xaPunchR', 'snap'], [0.72, 'xaPunchR', 'snap'], [0.82, '~xaPunchR', 'snap'],
          [0.92, 'xaPunchR', 'snap'], [1.02, '~xaPunchR', 'snap'], [1.12, 'xaPunchR', 'snap'], [1.22, '~xaPunchR', 'snap'], [1.42, 'xaHammerUp', 'io'], [1.6, 'xaSlam', 'snap'], [1.9, 'xaSlam'], [2.1, ST, 'sine']],
        ev: [[0.1, 'oDash', { kind: 'punch', to: 'target', dist: 9, spd: 30 }], [0.32, 'xaFlurry', { n: 14, gap: 0.07, dmg: 3.5 }], [1.6, 'oNova', { kind: 'quake', r: 4.5, dmg: 32, kb: 12, up: 10 }]] },
    ],
  });

  // =====================================================================================
  // CIRCUITO (15) — gosma tecnológica preta com circuitos verdes; braço vira canhão, ombros soltam mísseis
  // =====================================================================================
  let GC = null;
  function circuitoGeo() {
    if (GC) return GC;
    const BK = 0x0b0d0f, B2 = 0x1c2228, GN = 0x3aff6a;
    const arm = (s) => mergeC([[sph(0.09, 10, 8), M4(0.01 * s, 0, 0), B2], seg(0.3, 0.07, 0.06, BK), [box(0.012, 0.24, 0.012), M4(0.066 * s, -0.15, 0), GN, 1.6], [sph(0.016, 6, 4), M4(0.066 * s, -0.27, 0), GN, 2]]);
    const fore = (s) => mergeC([seg(0.26, 0.06, 0.05, BK), [box(0.012, 0.2, 0.012), M4(0.055 * s, -0.12, 0.01), GN, 1.6], [tor(0.052, 0.01, 5, 12), M4(0, -0.22, 0, Math.PI / 2), GN, 1.4],
      [sph(0.06, 8, 6), M4(0, -0.32, 0.01, 0, 0, 0, 0.95, 1.2, 0.8), B2], [cone(0.02, 0.06, 5), M4(0, -0.37, 0.02, Math.PI), BK]]);
    const leg = (s) => mergeC([seg(0.45, 0.09, 0.07, BK), [box(0.012, 0.36, 0.012), M4(0.085 * s, -0.22, 0), GN, 1.6], [sph(0.065, 8, 6), M4(0, -0.44, 0.03), B2]]);
    const shin = () => mergeC([seg(0.4, 0.07, 0.056, B2), [box(0.012, 0.3, 0.012), M4(0, -0.2, 0.065), GN, 1.6], [sph(0.075, 8, 6), M4(0, -0.44, 0.06, 0, 0, 0, 1, 0.55, 1.7), BK], [box(0.06, 0.01, 0.01), M4(0, -0.42, 0.17), GN, 1.6]]);
    const lines = (y0) => [[box(0.012, 0.22, 0.01), M4(0, y0, 0.172), GN, 1.6], [box(0.13, 0.012, 0.01), M4(0.065, y0 + 0.07, 0.166, 0, -0.35, 0), GN, 1.6], [box(0.13, 0.012, 0.01), M4(-0.065, y0 + 0.07, 0.166, 0, 0.35, 0), GN, 1.6],
      [box(0.012, 0.1, 0.01), M4(0.13, y0 + 0.02, 0.14, 0, -0.7, 0), GN, 1.6], [box(0.012, 0.1, 0.01), M4(-0.13, y0 + 0.02, 0.14, 0, 0.7, 0), GN, 1.6], [sph(0.02, 6, 4), M4(0, y0 + 0.12, 0.175), GN, 2.2]];
    // tanque (só na suprema): casco, esteiras, torre e cano, com linhas de circuito
    const tank = mergeC([[box(1.5, 0.55, 2.2), M4(0, 0.55, 0.1), B2], [box(0.36, 0.55, 2.5), M4(0.86, 0.32, 0.1), BK], [box(0.36, 0.55, 2.5), M4(-0.86, 0.32, 0.1), BK],
      [box(0.95, 0.4, 1.0), M4(0, 1.02, -0.05), B2], [cyl(0.11, 0.13, 1.7, 8), M4(0, 1.05, 1.25, Math.PI / 2), BK], [tor(0.13, 0.03, 5, 12), M4(0, 1.05, 2.1), GN, 2],
      [box(1.52, 0.03, 0.04), M4(0, 0.83, 0.9), GN, 1.6], [box(1.52, 0.03, 0.04), M4(0, 0.83, -0.7), GN, 1.6], [box(0.04, 0.03, 2.2), M4(0, 0.83, 0.1), GN, 1.6],
      [box(0.38, 0.04, 2.5), M4(0.86, 0.12, 0.1), GN, 0.8], [box(0.38, 0.04, 2.5), M4(-0.86, 0.12, 0.1), GN, 0.8]]);
    GC = {
      hips: mergeC([[sph(0.16, 10, 8), M4(0, -0.02, 0, 0, 0, 0, 1.1, 0.8, 0.9), BK], [tor(0.165, 0.012, 5, 18), M4(0, 0.03, 0, Math.PI / 2, 0, 0, 1.08, 0.85, 1), GN, 1.6]]),
      spine: mergeC([[sph(0.14, 10, 8), M4(0, 0.08, 0, 0, 0, 0, 1.05, 1, 0.85), B2], [box(0.012, 0.16, 0.01), M4(0, 0.08, 0.125), GN, 1.6]]),
      chest: mergeC([[sph(0.2, 12, 9), M4(0, 0.12, 0, 0, 0, 0, 1.2, 1.05, 0.85), BK], ...lines(0.08), [sph(0.07, 8, 6), M4(0, 0.31, 0, 0, 0, 0, 1, 1.4, 1), BK],
        [cone(0.03, 0.11, 5), M4(0.2, 0.25, 0.02, Math.PI), B2], [cone(0.03, 0.11, 5), M4(-0.2, 0.25, 0.02, Math.PI), B2], [cone(0.025, 0.09, 5), M4(0.06, -0.06, 0.12, Math.PI), B2]]),
      head: mergeC([[sph(0.135, 14, 10), M4(0, 0.1, 0, 0, 0, 0, 1.05, 1.12, 1.0), BK], [tor(0.052, 0.013, 6, 18), M4(0, 0.11, 0.122), GN, 2.4], [sph(0.026, 8, 6), M4(0, 0.11, 0.125), GN, 2.8],
        [box(0.012, 0.012, 0.2), M4(0, 0.245, -0.02), GN, 1.6], [box(0.012, 0.1, 0.012), M4(0.13, 0.12, 0.02), GN, 1.6], [box(0.012, 0.1, 0.012), M4(-0.13, 0.12, 0.02), GN, 1.6],
        [cone(0.025, 0.08, 5), M4(0.04, -0.01, 0.07, Math.PI), B2]]),
      armL: arm(1), armR: arm(-1), foreL: fore(1), foreR: fore(-1), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(),
      cannon: mergeC([[cyl(0.1, 0.12, 0.44, 10), M4(0, -0.3, 0), B2], [tor(0.112, 0.018, 5, 14), M4(0, -0.2, 0, Math.PI / 2), GN, 1.8], [tor(0.105, 0.018, 5, 14), M4(0, -0.38, 0, Math.PI / 2), GN, 1.8],
        [tor(0.085, 0.024, 5, 14), M4(0, -0.52, 0, Math.PI / 2), GN, 2.4], [cyl(0.06, 0.06, 0.04, 10), M4(0, -0.53, 0), GN, 2.6]]),
      pods: mergeC([[box(0.13, 0.12, 0.22), M4(0.17, 0.37, -0.05), B2], [box(0.13, 0.12, 0.22), M4(-0.17, 0.37, -0.05), B2],
        [cyl(0.025, 0.025, 0.01, 8), M4(0.14, 0.39, 0.065, Math.PI / 2), GN, 2], [cyl(0.025, 0.025, 0.01, 8), M4(0.2, 0.35, 0.065, Math.PI / 2), GN, 2],
        [cyl(0.025, 0.025, 0.01, 8), M4(-0.14, 0.39, 0.065, Math.PI / 2), GN, 2], [cyl(0.025, 0.025, 0.01, 8), M4(-0.2, 0.35, 0.065, Math.PI / 2), GN, 2]]),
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
      if (r.cannon) r.cannon.visible = moveIs(c, CANNON);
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
      { id: 'ox153', n: 'Torreta', type: 'ctl', cost: 10, cd: 7, r: [0, 16], d: 'Monta uma torreta que atira sozinha no inimigo mais perto por 5s.',
        a: AW(SC, 'xaRaiseLoad', 'xaPalmGround', 0.12, 0.28, 0.5, 0.7), ev: [[0.28, 'oTurret', { dur: 5, gap: 0.6, dmg: 8 }]] },
      { id: 'ox154', n: 'Infectar Máquina', type: 'ctl', cost: 9, cd: 6, r: [2, 16], d: 'Cospe uma gota de nanomáquinas: o alvo perde chi, fica lento, sofre dano contínuo e tem todos os golpes travados por 1,5s.',
        a: AW(SC, 'xaThrowWind', 'xaThrow', 0.12, 0.25, 0.4, 0.58), ev: [[0.25, 'xaInfect', { dmg: 8, dur: 3, dps: 6, drain: 15, hack: 1.5, slow: 2.5 }]] },
      { id: 'ox155', n: 'Armadura Tecnológica', type: 'def', cost: 7, cd: 8, r: [0, 30], d: 'Recobre o corpo de placas: escudo que absorve 120 de dano por 5s.',
        a: [[0, SC], [0.15, 'xaArmor', 'snap'], [0.6, 'xaArmor'], [0.76, SC, 'sine']], ev: [[0.2, 'xaBuff', { kind: 'laser', shield: 120, dur: 5, shell: 'tech', text: 'ARMADURA TECNOLÓGICA' }]] },
      { id: 'ox156', n: 'Mísseis Teleguiados', type: 'atk', cost: 11, cd: 5, r: [3, 22], d: 'Abre lançadores nos ombros e solta quatro mísseis que perseguem o alvo.',
        a: [[0, SC], [0.15, 'xaPods', 'snap'], [0.75, 'xaPods'], [0.9, SC, 'sine']], ev: [[0.22, 'oShot', { kind: 'missile', from: 'shoulder', n: 4, gap: 0.12, spd: 15, home: 3.2, size: 0.2, dmg: 8, boom: 1.5, boomDmg: 6, life: 3.2 }]] },
      { id: 'ox157', n: 'Escorrer', type: 'mob', cost: 5, cd: 3, r: [0, 14], d: 'Derrete numa poça, escorre por baixo dos golpes (intocável) e sai atrás do alvo.', noLock: true,
        a: [[0, SC], [0.1, 'xaMelt', 'io'], [0.5, 'xaMelt'], [0.72, SC, 'sine']], ev: [[0.12, 'xaMelt', { dist: 7, spd: 20, slowR: 1.6 }]] },
      { id: 'ox158', n: 'Fusão com Tanque', type: 'sup', cost: 60, cd: 20, r: [0, 22], d: 'SUPREMA: funde-se a um tanque blindado — três tiros de canhão explosivos e uma rajada de metralhadora.', sa: true,
        a: [[0, SC], [0.15, 'xaTankCrouch', 'io'], [2.6, 'xaTankCrouch'], [2.8, SC, 'sine']],
        ev: [[0.15, 'xaTank', { dur: 2.6 }], [0.55, 'oShot', { kind: 'missile', from: 'tank', n: 3, gap: 0.5, spd: 28, size: 0.32, dmg: 20, kb: 10, up: 4, boom: 3, boomDmg: 14 }], [0.8, 'oShot', { kind: 'laser', from: 'tank2', n: 12, gap: 0.1, spd: 46, size: 0.12, dmg: 3, kb: 0.5, minor: true }]] },
    ],
  });
})();
