// RELÓGIO (rework) — aliens do grupo C: RESSOA (23), RESSOA SUPREMO (24), SAUROX SUPREMO (25), ZUMBIDO (26), UIVO (27) e COURAÇA (28).
// Cada alien: corpo próprio de primitivas juntadas presas nos ossos do boneco (o corpo humano some), poses 'xc*',
// 8 golpes e arquétipos novos 'xc*' (clones sônicos, discos, mordida, espinhos da couraça, enxame, lua cheia, bola rolando...).
// Todo dano passa por G.hit; áreas e tiros acertam todos os inimigos (G.umbraFoes). Geometrias e materiais são criados uma
// vez e compartilhados entre lutadores (userData.keep), sem sombra.
(function () {
  if (!window.G || !G.OmniReg) return;
  const T = THREE, FX = G.FX, A = G.ARCH, PO = G.POSE;
  const EL = 'omni';
  const PI = Math.PI;
  const tv = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const landed = (r) => ok(r) || r === 'armor' || r === 'sa';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keepG = (g) => { g.userData.keep = true; return g; };
  const scl = (c) => (c.rig && c.rig.root.scale.x) || 1;
  const formOf = (c) => (G.OmniReg.formOf ? G.OmniReg.formOf(c) : null);
  const target = (c, range = 40) => {
    if (alive(c.opp) && flatD(c.opp.pos, c.pos) < range && foes(c).includes(c.opp)) return c.opp;
    let b = null, bd = range; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b;
  };
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };
  const say = (p, s, cls = 'omni') => FX.text(p, s, cls);
  const nova = (c, pos, p) => (G.omniNova ? G.omniNova(c, pos, p) : []);
  const burst = (k, pos, r) => G.omniBurst && G.omniBurst(k, pos, r);
  const SON = 0xbfe0ff, GREEN = 0x3aff6a;

  // dano de um golpe nosso (com prender, lentidão e ponto fraco)
  function hit(c, f, p, dir, pos) {
    const res = G.hit(f, { src: c, dmg: p.dmg != null ? p.dmg : 10, kb: p.kb != null ? p.kb : 5, up: p.up || 0, heavy: p.heavy, stun: p.stun, el: EL, dir: dir || dirTo(c.pos, f.pos), pos, ub: p.ub, minor: p.minor });
    if (landed(res)) {
      if (p.root) f.rootT = Math.max(f.rootT, p.root);
      if (p.slow) f.slowT = Math.max(f.slowT, p.slow);
      if (p.weak) f.addBuff('omWeak', p.weak, {});
    }
    return res;
  }

  // ---------- geometria (mesmos auxiliares do relógio; cópia local para não depender da ordem) ----------
  const K = G.OmniK || {};
  const M4 = K.M4 || ((x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)));
  function merge(items) {
    const pos = [], nor = [];
    for (const [g, m] of items) {
      const h = g.index ? g.toNonIndexed() : g.clone(); h.applyMatrix4(m);
      if (!h.attributes.normal) h.computeVertexNormals();
      pos.push(...h.attributes.position.array); nor.push(...h.attributes.normal.array); h.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.computeBoundingSphere(); return keepG(out);
  }
  const cone = (r, h, s = 6) => { const g = new T.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return g; };
  const cyl = (r0, r1, h, s = 8) => new T.CylinderGeometry(r0, r1, h, s);
  const sph = (r, a = 10, b = 7, ...x) => new T.SphereGeometry(r, a, b, ...x);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const tor = (R, r, a = 6, b = 16, arc) => new T.TorusGeometry(R, r, a, b, arc);
  const std = (color, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, o)); m.userData.keep = true; return m; };
  const addM = (color, opacity = 0.8) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.keep = true; return m; };
  // tubo de segmentos ligando pontos (cabo, cauda)
  const tube = (pts, r0, r1, s = 6) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), L = d.length(), k = i / (pts.length - 1), k2 = (i + 1) / (pts.length - 1); const g = cyl(G.lerp(r0, r1, k2), G.lerp(r0, r1, k), L * 1.08, s); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); out.push([g, new T.Matrix4().compose(a.clone().lerp(b, 0.5), q, new T.Vector3(1, 1, 1))]); out.push([sph(G.lerp(r0, r1, k2), s, 4), M4(b.x, b.y, b.z)]); } return out; };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  // anel com o furo apontando para n
  const torN = (R, r, n, a = 5, b = 16) => { const g = tor(R, r, a, b); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize())); return g; };

  const MAT = {
    white: std(0xf2f2ee, { roughness: 0.45 }), black: std(0x16181c, { roughness: 0.5, metalness: 0.3 }), grey: std(0x7a8088, { roughness: 0.35, metalness: 0.6 }),
    visor: std(0x0a2a12, { emissive: GREEN, emissiveIntensity: 1.1, roughness: 0.2 }),
    supDark: std(0x24282e, { roughness: 0.4, metalness: 0.55 }), supWhite: std(0xe4e8ec, { roughness: 0.35, metalness: 0.3 }), supGlow: std(0x0a2a12, { emissive: GREEN, emissiveIntensity: 1.4, roughness: 0.2 }),
    dino: std(0x56682e, { roughness: 0.85, flatShading: true }), bone: std(0xdcd2b0, { roughness: 0.55, flatShading: true }), belly: std(0xc8ac72, { roughness: 0.8 }), dinoEye: std(0x2a1a00, { emissive: 0xffb020, emissiveIntensity: 1.2 }),
    bug: std(0x7cb82a, { roughness: 0.35, metalness: 0.15 }), bugDark: std(0x2e3a16, { roughness: 0.5 }), bugAbd: std(0xc8d03a, { roughness: 0.4 }), bugEye: std(0x103a10, { emissive: 0x8aff3a, emissiveIntensity: 1.2, roughness: 0.15 }),
    wing: new T.MeshStandardMaterial({ color: 0xe0f8d0, emissive: 0x3a5a20, emissiveIntensity: 0.4, transparent: true, opacity: 0.6, side: T.DoubleSide, roughness: 0.2, depthWrite: false }),
    fur: std(0x323c56, { roughness: 1, flatShading: true }), mane: std(0xc4ccd8, { roughness: 1, flatShading: true }), claw: std(0xf0f0ea, { roughness: 0.3 }),
    wolfEye: std(0x0a2a12, { emissive: 0x6aff8a, emissiveIntensity: 1.4 }), throat: std(0x0a1a12, { emissive: 0x2aff8a, emissiveIntensity: 0.9 }),
    shell: std(0xf2c41a, { roughness: 0.3, metalness: 0.35 }), plate: std(0xf2ecd8, { roughness: 0.5 }), skinD: std(0x3a3a42, { roughness: 0.7 }),
    // efeitos
    sonic: addM(SON, 0.35), green: addM(GREEN, 0.5), moon: new T.MeshBasicMaterial({ color: 0xf2f4ff, transparent: true, opacity: 0.95, fog: false }), moonHalo: addM(0xcfe0ff, 0.3),
    domeA: addM(GREEN, 0.12), domeB: addM(SON, 0.07), domeR: addM(GREEN, 0.55),
    muzzle: addM(0xffd27a, 0.9), bolt: addM(0xffb84a, 0.85), boltIn: addM(0xfff4c0, 1),
    goo: std(0x9acd2a, { emissive: 0x3a5a00, emissiveIntensity: 0.4, roughness: 0.2 }), swarm: std(0x4a6a1a, { roughness: 0.5 }),
  };
  MAT.wing.userData.keep = true; MAT.moon.userData.keep = true;

  // malha presa num osso (ou na raiz); kids = malhas filhas (outro material, mesmo movimento)
  function part(c, bone, geo, mat, tag, kids, pos, rot) {
    const m = new T.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false; m.userData.tag = tag || '';
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    for (const [g, mm] of kids || []) { const k = new T.Mesh(g, mm); k.castShadow = false; m.add(k); }
    (bone === 'root' ? c.rig.root : c.rig.j[bone]).add(m);
    return m;
  }
  // encolhe os ossos das pernas (o quadril desce sozinho: os pés continuam plantados no chão); volta a 1 ao sair da forma
  const legScale = (c, k) => { if (c.rig && c.rig.j.legL) { c.rig.j.legL.scale.setScalar(k); c.rig.j.legR.scale.setScalar(k); } };
  const RLEG = 0.6, ALEG = 0.8;
  const once = (fn) => { let v = null; return () => v || (v = fn()); };
  const mouthK = (c, dt) => { const want = c._xcMouth > G.W.time ? 1 : 0; c._xcMo = G.damp(c._xcMo || 0, want, 18, dt); return c._xcMo; };
  A.xcMouth = (c, p) => { c._xcMouth = G.W.time + (p.t || 0.5); };

  // =====================================================================================
  // POSES (radianos). Frente = +z. braço x<0 levanta à frente; braçoL z>0 / braçoR z<0 abre; antebraço x<0 dobra;
  // perna x<0 à frente; canela x>0 dobra o joelho; coluna x>0 inclina à frente; cabeça x<0 olha para cima.
  // =====================================================================================
  const def = (n, p) => { PO[n] = p; };
  // RESSOA: baixinho largo, braços abertos, joelhos dobrados
  def('xcRessoaStance', { hips: [0.05, 0.15, 0], spine: [0.12], chest: [0.05, -0.1, 0], head: [-0.1, -0.1, 0], legL: [-0.35, 0, 0.32], shinL: [0.7], footL: [0.3], legR: [0.2, 0, -0.32], shinR: [0.6], footR: [0.35],
    armL: [-0.45, 0, 0.75], foreL: [-0.9], handL: [0.2], armR: [-0.45, 0, -0.75], foreR: [-0.9], handR: [0.2] });
  // grito: tronco à frente, braços jogados para trás, boca projetada
  def('xcScream', { hips: [0.1], spine: [0.35], chest: [0.25], head: [-0.25], legL: [-0.6, 0, 0.3], shinL: [0.8], footL: [0.3], legR: [0.45, 0, -0.3], shinR: [0.3], footR: [0.3],
    armL: [0.55, 0, 0.75], foreL: [-0.25], handL: [0.4], armR: [0.55, 0, -0.75], foreR: [-0.25], handR: [0.4] });
  // dividir: abre braços e pernas de uma vez (o clone salta de dentro)
  def('xcSplit', { root: [0, 0.06, 0], spine: [-0.15], chest: [-0.1], head: [-0.3], legL: [0.05, 0, 0.6], shinL: [0.15], footL: [0.2], legR: [0.05, 0, -0.6], shinR: [0.15], footR: [0.2],
    armL: [-0.3, 0, 1.6], foreL: [-0.25], handL: [0], armR: [-0.3, 0, -1.6], foreR: [-0.25], handR: [0] });
  // regente: aponta o alvo com a direita, esquerda erguida (comanda os clones)
  def('xcConduct', { hips: [0, 0.2, 0], spine: [0.1, 0.15, 0], chest: [0, 0.2, 0], head: [-0.1, -0.2, 0], legL: [-0.4, 0, 0.25], shinL: [0.5], legR: [0.25, 0, -0.25], shinR: [0.45],
    armR: [-1.55, 0, -0.1], foreR: [-0.05], handR: [0], armL: [-2.4, 0, 0.5], foreL: [-0.4], handL: [0.3] });
  // pisão de traseiro (bate-estaca): agachado com os punhos no chão
  def('xcPound', { root: [0, -0.35, 0], hips: [0.35], spine: [0.55], chest: [0.2], head: [-0.6], legL: [-1.3, 0, 0.45], shinL: [2.0], footL: [0.4], legR: [-1.2, 0, -0.45], shinR: [2.0], footR: [0.4],
    armL: [-0.9, 0, 0.3], foreL: [-0.2], handL: [0.6], armR: [-0.9, 0, -0.3], foreR: [-0.2], handR: [0.6] });
  // RESSOA SUPREMO: firme, ombros largos, punho direito armado
  def('xcSupStance', { hips: [0, 0.18, 0], spine: [0.05], chest: [0, -0.12, 0], head: [-0.05, -0.08, 0], legL: [-0.35, 0, 0.22], shinL: [0.45], footL: [0.2], legR: [0.25, 0, -0.22], shinR: [0.4], footR: [0.25],
    armL: [-0.75, 0, 0.45], foreL: [-1.2], handL: [0], armR: [-0.35, 0, -0.55], foreR: [-1.1], handR: [0.2] });
  // arremesso de disco: carrega cruzando o braço e solta num arco
  def('xcDiscLoad', { hips: [0, 0.4, 0], spine: [0.1, 0.35, 0], chest: [0.05, 0.5, 0], head: [-0.05, -0.6, 0], legL: [-0.5, 0, 0.2], shinL: [0.6], legR: [0.3, 0, -0.25], shinR: [0.5],
    armR: [-1.3, 0, 1.0], foreR: [-1.5], handR: [0.3], armL: [-0.6, 0, 0.9], foreL: [-0.6] });
  def('xcDiscThrow', { hips: [0, -0.3, 0], spine: [0.2, -0.4, 0], chest: [0.1, -0.5, 0], head: [-0.05, 0.6, 0], legL: [-0.6, 0, 0.25], shinL: [0.5], legR: [0.45, 0, -0.25], shinR: [0.3],
    armR: [-1.55, 0, -1.2], foreR: [-0.05], handR: [0], armL: [0.2, 0, 1.0], foreL: [-0.4] });
  // peito para fora, braços para trás: o alto-falante do peito dispara
  def('xcChestBlast', { root: [0, -0.05, 0], hips: [-0.1], spine: [-0.25], chest: [-0.3], head: [0.15], legL: [-0.6, 0, 0.3], shinL: [0.8], footL: [0.3], legR: [0.5, 0, -0.3], shinR: [0.4], footR: [0.3],
    armL: [0.7, 0, 0.9], foreL: [-0.3], handL: [0.4], armR: [0.7, 0, -0.9], foreR: [-0.3], handR: [0.4] });
  // SAUROX: curvado, cabeça para a frente, bracinhos fortes armados, pernas grossas abertas
  def('xcSauroxStance', { hips: [0.2, 0.1, 0], spine: [0.3], chest: [0.12, -0.08, 0], neck: [0.1], head: [-0.5, -0.05, 0], legL: [-0.45, 0, 0.3], shinL: [0.8], footL: [0.3], legR: [0.15, 0, -0.3], shinR: [0.7], footR: [0.35],
    armL: [-0.8, 0, 0.35], foreL: [-1.1], handL: [0.5], armR: [-0.8, 0, -0.35], foreR: [-1.1], handR: [0.5] });
  def('xcBiteLoad', { hips: [0.05], spine: [-0.15], chest: [-0.2], neck: [-0.2], head: [-0.7], legL: [-0.2, 0, 0.3], shinL: [0.6], legR: [0.5, 0, -0.3], shinR: [0.5],
    armL: [-1.6, 0, 0.75], foreL: [-0.9], handL: [0.6], armR: [-1.6, 0, -0.75], foreR: [-0.9], handR: [0.6] });
  def('xcBite', { root: [0, -0.1, 0], hips: [0.4], spine: [0.55], chest: [0.25], neck: [0.2], head: [-0.15], legL: [-1.0, 0, 0.25], shinL: [0.9], footL: [0.3], legR: [0.7, 0, -0.25], shinR: [0.2], footR: [0.4],
    armL: [-1.3, 0, 0.25], foreL: [-0.5], handL: [0.5], armR: [-1.3, 0, -0.25], foreR: [-0.5], handR: [0.5] });
  // giro da cauda: quadril torce, braços abertos para dar impulso
  def('xcTailSpin', { root: [0, -0.1, 0], hips: [0.25, 1.0, 0], spine: [0.35, 0.45, 0], chest: [0.1, 0.3, 0], head: [-0.4, -0.6, 0], legL: [-0.6, 0, 0.45], shinL: [1.0], legR: [0.3, 0, -0.45], shinR: [0.9],
    armL: [-0.4, 0, 1.4], foreL: [-0.5], armR: [-0.4, 0, -1.4], foreR: [-0.5] });
  // rugido: peito aberto, cabeça para cima, garras abertas
  def('xcRoar', { hips: [-0.05], spine: [-0.2], chest: [-0.3], neck: [-0.2], head: [-0.55], legL: [-0.5, 0, 0.45], shinL: [0.7], footL: [0.3], legR: [0.35, 0, -0.45], shinR: [0.6], footR: [0.3],
    armL: [-0.5, 0, 1.25], foreL: [-0.8], handL: [-0.6], armR: [-0.5, 0, -1.25], foreR: [-0.8], handR: [-0.6] });
  // pisão: perna direita erguida bem alto
  def('xcStompUp', { root: [0, 0.05, 0], hips: [-0.15, 0, 0.1], spine: [-0.1], chest: [-0.1], head: [-0.2], legL: [0, 0, 0.12], shinL: [0.15], footL: [0.1], legR: [-1.8, 0, -0.2], shinR: [1.5], footR: [0.2],
    armL: [-0.7, 0, 1.0], foreL: [-0.9], armR: [-0.7, 0, -1.0], foreR: [-0.9] });
  def('xcStompDown', { root: [0, -0.22, 0], hips: [0.3], spine: [0.4], chest: [0.15], head: [-0.6], legL: [-0.3, 0, 0.35], shinL: [1.1], footL: [0.3], legR: [-0.9, 0, -0.3], shinR: [0.9], footR: [0.2],
    armL: [-0.4, 0, 0.9], foreL: [-1.0], handL: [0.5], armR: [-0.4, 0, -0.9], foreR: [-1.0], handR: [0.5] });
  // corcunda: mostra as costas (dispara os espinhos da couraça)
  def('xcHunch', { root: [0, -0.15, 0], hips: [0.5], spine: [0.8], chest: [0.4], neck: [0.2], head: [-1.0], legL: [-0.7, 0, 0.35], shinL: [1.2], footL: [0.3], legR: [-0.3, 0, -0.35], shinR: [1.1], footR: [0.3],
    armL: [-0.3, 0, 0.4], foreL: [-1.6], handL: [0.4], armR: [-0.3, 0, -0.4], foreR: [-1.6], handR: [0.4] });
  // ZUMBIDO: pairando, pernas soltas, mãos-garra à frente
  def('xcBugStance', { hips: [0.15], spine: [0.25], chest: [0.05], head: [-0.25], legL: [-0.25, 0, 0.12], shinL: [0.9], footL: [0.8], legR: [-0.05, 0, -0.12], shinR: [0.75], footR: [0.8],
    armL: [-0.9, 0, 0.4], foreL: [-1.4], handL: [0.6], armR: [-0.9, 0, -0.4], foreR: [-1.4], handR: [0.6] });
  // cuspe pelos olhos: cabeça enfiada à frente
  def('xcSpit', { hips: [0.2], spine: [0.4], chest: [0.15], head: [0.3], legL: [0.2, 0, 0.15], shinL: [0.9], footL: [0.8], legR: [0.4, 0, -0.15], shinR: [1.0], footR: [0.8],
    armL: [0.3, 0, 0.7], foreL: [-0.6], armR: [0.3, 0, -0.7], foreR: [-0.6] });
  // batida de asas: peito aberto, braços abertos para trás
  def('xcWings', { hips: [-0.1], spine: [-0.25], chest: [-0.2], head: [0.05], legL: [0.1, 0, 0.3], shinL: [0.6], footL: [0.7], legR: [0.1, 0, -0.3], shinR: [0.6], footR: [0.7],
    armL: [0.1, 0, 1.35], foreL: [-0.5], handL: [0.4], armR: [0.1, 0, -1.35], foreR: [-0.5], handR: [0.4] });
  // UIVO: lobisomem curvado, garras baixas e abertas
  def('xcWolfStance', { root: [0, -0.08, 0], hips: [0.2, 0.15, 0], spine: [0.45], chest: [0.15, -0.1, 0], head: [-0.65, -0.1, 0], legL: [-0.6, 0, 0.3], shinL: [1.2], footL: [0.4], legR: [0.05, 0, -0.3], shinR: [1.1], footR: [0.45],
    armL: [-0.45, 0, 0.55], foreL: [-0.9], handL: [-0.5], armR: [-0.45, 0, -0.55], foreR: [-0.9], handR: [-0.5] });
  def('xcHowl', { hips: [-0.05], spine: [-0.3], chest: [-0.35], neck: [-0.3], head: [-1.0], legL: [-0.4, 0, 0.35], shinL: [0.6], footL: [0.3], legR: [0.3, 0, -0.35], shinR: [0.5], footR: [0.3],
    armL: [0.35, 0, 1.05], foreL: [-0.4], handL: [-0.5], armR: [0.35, 0, -1.05], foreR: [-0.4], handR: [-0.5] });
  def('xcClawUp', { hips: [0.1, -0.3, 0], spine: [0.2, -0.3, 0], chest: [0, -0.3, 0], head: [-0.3, 0.3, 0], legL: [-0.6, 0, 0.3], shinL: [0.9], legR: [0.3, 0, -0.3], shinR: [0.8],
    armR: [-2.6, 0, -0.5], foreR: [-0.4], handR: [-0.6], armL: [-2.4, 0, 0.6], foreL: [-0.5], handL: [-0.6] });
  def('xcClawDown', { root: [0, -0.15, 0], hips: [0.4, 0.3, 0], spine: [0.6, 0.3, 0], chest: [0.3, 0.3, 0], head: [-0.6, -0.3, 0], legL: [-1.0, 0, 0.3], shinL: [1.2], legR: [0.4, 0, -0.3], shinR: [0.8],
    armR: [-0.4, 0, 0.3], foreR: [-0.2], handR: [-0.6], armL: [-0.5, 0, -0.2], foreL: [-0.2], handL: [-0.6] });
  // farejando: cabeça baixa à frente, mão no chão
  def('xcSniff', { root: [0, -0.3, 0], hips: [0.5], spine: [0.7], chest: [0.3], head: [-0.4, 0.3, 0], legL: [-1.1, 0, 0.35], shinL: [1.8], footL: [0.4], legR: [-0.4, 0, -0.35], shinR: [1.6], footR: [0.4],
    armL: [-1.0, 0, 0.2], foreL: [-0.2], handL: [1.0], armR: [-0.3, 0, -0.6], foreR: [-1.0], handR: [-0.5] });
  // COURAÇA: atarracado, punhos à frente
  def('xcShellStance', { root: [0, -0.04, 0], hips: [0.15, 0.1, 0], spine: [0.3], chest: [0.08, -0.1, 0], head: [-0.35], legL: [-0.4, 0, 0.3], shinL: [0.8], footL: [0.3], legR: [0.15, 0, -0.3], shinR: [0.7], footR: [0.35],
    armL: [-1.0, 0, 0.35], foreL: [-1.3], handL: [0.2], armR: [-0.7, 0, -0.45], foreR: [-1.4], handR: [0.2] });
  // SAUROX — mãos-canhão: os dois braços esticados à frente na altura do ombro (um recua a cada tiro)
  const aimBase = { root: [0, -0.06, 0], hips: [0.1], spine: [0.22], chest: [0.05], neck: [0.05], head: [-0.4], legL: [-0.55, 0, 0.32], shinL: [0.75], footL: [0.3], legR: [0.35, 0, -0.32], shinR: [0.45], footR: [0.35] };
  def('xcCannonAim', Object.assign({}, aimBase, { armL: [-1.5, 0, -0.12], foreL: [-0.12], handL: [0], armR: [-1.5, 0, 0.12], foreR: [-0.12], handR: [0] }));
  def('xcCannonL', Object.assign({}, aimBase, { chest: [0.05, 0.12, 0], armL: [-1.25, 0, -0.05], foreL: [-0.6], handL: [-0.2], armR: [-1.55, 0, 0.12], foreR: [-0.05], handR: [0] }));
  def('xcCannonR', Object.assign({}, aimBase, { chest: [0.05, -0.12, 0], armL: [-1.55, 0, -0.12], foreL: [-0.05], handL: [0], armR: [-1.25, 0, 0.05], foreR: [-0.6], handR: [-0.2] }));
  // mãos-canhão para o céu (artilharia)
  def('xcCannonUp', { root: [0, -0.1, 0], hips: [-0.05], spine: [-0.2], chest: [-0.25], neck: [-0.15], head: [-0.5], legL: [-0.5, 0, 0.4], shinL: [0.8], footL: [0.3], legR: [0.4, 0, -0.4], shinR: [0.6], footR: [0.3],
    armL: [-2.75, 0, 0.3], foreL: [-0.15], handL: [0], armR: [-2.75, 0, -0.3], foreR: [-0.15], handR: [0] });
  // martelada dupla: punhos juntos acima da cabeça → descem no alvo
  def('xcHammerUp', { root: [0, 0.02, 0], hips: [-0.1], spine: [-0.25], chest: [-0.2], neck: [-0.1], head: [-0.3], legL: [-0.5, 0, 0.3], shinL: [0.5], footL: [0.3], legR: [0.4, 0, -0.3], shinR: [0.4], footR: [0.3],
    armL: [-2.75, 0, -0.32], foreL: [-0.55], handL: [0.3], armR: [-2.75, 0, 0.32], foreR: [-0.55], handR: [0.3] });
  def('xcHammerDown', { root: [0, -0.22, 0], hips: [0.35], spine: [0.6], chest: [0.25], neck: [0.1], head: [-0.7], legL: [-0.9, 0, 0.32], shinL: [1.0], footL: [0.3], legR: [0.55, 0, -0.32], shinR: [0.4], footR: [0.4],
    armL: [-1.0, 0, -0.32], foreL: [-0.15], handL: [0.3], armR: [-1.0, 0, 0.32], foreR: [-0.15], handR: [0.3] });
  // recuo: canhões apontados para o chão à frente
  def('xcRecoil', { root: [0, -0.18, 0], hips: [0.3], spine: [0.45], chest: [0.1], head: [-0.6], legL: [-0.8, 0, 0.35], shinL: [1.2], footL: [0.3], legR: [-0.2, 0, -0.35], shinR: [1.0], footR: [0.3],
    armL: [-0.75, 0, -0.08], foreL: [-0.05], handL: [0.2], armR: [-0.75, 0, 0.08], foreR: [-0.05], handR: [0.2] });
  // UIVO — galope de quatro patas (dois quadros que se alternam)
  def('xcGallopA', { root: [0, -0.42, 0], hips: [0.45], spine: [0.75], chest: [0.3], neck: [0.1], head: [-1.25], legL: [0.55, 0, 0.18], shinL: [0.5], footL: [0.4], legR: [0.35, 0, -0.18], shinR: [0.7], footR: [0.4],
    armL: [-1.65, 0, 0.18], foreL: [-0.05], handL: [0.9], armR: [-1.4, 0, -0.18], foreR: [-0.15], handR: [0.9] });
  def('xcGallopB', { root: [0, -0.3, 0], hips: [0.55], spine: [0.85], chest: [0.35], neck: [0.1], head: [-1.3], legL: [-0.95, 0, 0.18], shinL: [1.5], footL: [0.5], legR: [-0.75, 0, -0.18], shinR: [1.3], footR: [0.5],
    armL: [-0.35, 0, 0.2], foreL: [-0.7], handL: [0.6], armR: [-0.55, 0, -0.2], foreR: [-0.6], handR: [0.6] });
  // ZUMBIDO — solta o gás: dobra o corpo e aponta o abdômen para a frente, asas abertas
  def('xcStink', { root: [0, 0.45, 0], hips: [-1.05], spine: [0.75], chest: [0.3], head: [-0.4], legL: [0.55, 0, 0.3], shinL: [1.3], footL: [0.6], legR: [0.75, 0, -0.3], shinR: [1.2], footR: [0.6],
    armL: [-0.5, 0, 1.1], foreL: [-0.9], handL: [0.4], armR: [-0.5, 0, -1.1], foreR: [-0.9], handR: [0.4] });
  // RESSOA SUPREMO — puxado pelo cabo sônico: braço do disco esticado à frente
  def('xcPull', { root: [0, 0.05, 0], hips: [-0.1, -0.3, 0], spine: [0.15, -0.2, 0], chest: [0.1, -0.3, 0], head: [-0.15, 0.4, 0], legL: [-0.3, 0, 0.2], shinL: [1.0], footL: [0.4], legR: [0.6, 0, -0.2], shinR: [0.9], footR: [0.5],
    armR: [-1.6, 0, 0.1], foreR: [-0.05], handR: [0], armL: [0.4, 0, 0.9], foreL: [-0.4], handL: [0.2] });

  // =====================================================================================
  // MODELOS
  // =====================================================================================
  // ---------- RESSOA: baixinho branco, alto-falante no peito e na boca, olho único verde, cabo com plugue nas costas ----------
  const GR = once(() => {
    const speakerHoles = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; speakerHoles.push([sph(0.014, 5, 4), M4(Math.cos(a) * 0.145, 0.0 + Math.sin(a) * 0.145, 0.235)]); }
    return {
      body: merge([[sph(0.25, 16, 12), M4(0, -0.05, 0.01, 0, 0, 0, 1.05, 1.3, 0.95)], [cyl(0.07, 0.09, 0.2, 10), M4(0, 0.33, 0)]]),
      dark: merge([[tor(0.135, 0.028, 6, 20), M4(0, 0.0, 0.215)], [cyl(0.262, 0.262, 0.06, 16), M4(0, -0.27, 0.01, 0, 0, 0, 1.06, 1, 0.97)], [cyl(0.2, 0.2, 0.05, 16), M4(0, 0.2, 0.0, 0, 0, 0, 1.06, 1, 0.97)], ...speakerHoles]),
      spk: merge([[sph(0.115, 14, 8), M4(0, 0, 0.205, 0, 0, 0, 1, 1, 0.4)], [sph(0.035, 8, 6), M4(0, 0, 0.255)]]),
      head: merge([[sph(0.2, 16, 12), M4(0, 0.11, 0, 0, 0, 0, 1.15, 0.95, 1.0)], [cone(0.05, 0.12, 8), M4(0, 0.28, -0.04, -0.3)]]),
      headDark: merge([[cyl(0.075, 0.075, 0.05, 12), M4(0.225, 0.1, 0, 0, 0, PI / 2)], [cyl(0.075, 0.075, 0.05, 12), M4(-0.225, 0.1, 0, 0, 0, PI / 2)], [box(0.2, 0.05, 0.05), M4(0, 0.01, 0.185, 0.2)], [box(0.18, 0.012, 0.055), M4(0, 0.035, 0.19, 0.2)]]),
      visor: merge([[sph(0.075, 14, 8), M4(0, 0.14, 0.17, 0, 0, 0, 1.75, 0.8, 0.6)]]),
      arm: merge([[sph(0.085, 10, 8), M4(0, 0, 0)], [cyl(0.07, 0.06, 0.3, 8), M4(0, -0.15, 0)]]),
      fore: merge([[cyl(0.06, 0.05, 0.25, 8), M4(0, -0.13, 0)], [sph(0.085, 10, 8), M4(0, -0.32, 0.01, 0, 0, 0, 1, 1.1, 0.85)], [cone(0.03, 0.08, 5), M4(0.04, -0.37, 0.04, 2.6)], [cone(0.03, 0.08, 5), M4(-0.04, -0.37, 0.04, 2.6)]]),
      // pernas curtas: o osso da perna é encolhido (RLEG) e a malha é mais grossa para compensar
      leg: merge([[sph(0.15, 10, 8), M4(0, -0.02, 0)], [cyl(0.15, 0.12, 0.44, 10), M4(0, -0.22, 0)]]),
      shin: merge([[sph(0.125, 10, 8), M4(0, 0, 0)], [cyl(0.12, 0.115, 0.4, 10), M4(0, -0.2, 0)]]),
      boot: merge([[sph(0.17, 12, 8), M4(0, -0.42, 0.07, 0, 0, 0, 1, 0.62, 1.45)], [cyl(0.15, 0.15, 0.05, 12), M4(0, -0.5, 0.06, 0, 0, 0, 1, 1, 1.4)]]),
      hips: merge([[sph(0.21, 12, 8), M4(0, 0.02, 0, 0, 0, 0, 1.15, 0.75, 1)]]),
      belt: merge([[tor(0.23, 0.035, 6, 20), M4(0, 0.07, 0, PI / 2, 0, 0, 1.08, 0.95, 1)], [cyl(0.06, 0.06, 0.03, 10), M4(0, 0.07, 0.235, PI / 2)]]),
      cable: merge([...tube([V(0, 0.0, -0.17), V(0, -0.12, -0.34), V(0.05, -0.36, -0.45), V(0.08, -0.62, -0.4), V(0.06, -0.8, -0.28)], 0.03, 0.025), [cyl(0.045, 0.045, 0.12, 8), M4(0.06, -0.86, -0.26, 0.4)], [cyl(0.016, 0.016, 0.12, 6), M4(0.06, -0.96, -0.22, 0.4)]]),
    };
  });
  function buildRessoa(c) {
    const g = GR(), R = (c._xcRessoa = {});
    const out = [];
    const body = part(c, 'chest', g.body, MAT.white, 'body', [[g.dark, MAT.black]]); out.push(body);
    R.spk = new T.Mesh(g.spk, MAT.grey); body.add(R.spk);
    const head = part(c, 'head', g.head, MAT.white, 'head', [[g.headDark, MAT.black], [g.visor, MAT.visor]]); out.push(head);
    for (const s of ['L', 'R']) { out.push(part(c, 'arm' + s, g.arm, MAT.white)); out.push(part(c, 'fore' + s, g.fore, MAT.white)); out.push(part(c, 'leg' + s, g.leg, MAT.white)); out.push(part(c, 'shin' + s, g.shin, MAT.white, '', [[g.boot, MAT.black]])); }
    out.push(part(c, 'hips', g.hips, MAT.white, 'hips', [[g.belt, MAT.black]]));
    R.cable = part(c, 'hips', g.cable, MAT.black, 'cable'); out.push(R.cable);
    return out;
  }
  function tickRessoa(c, dt) {
    const R = c._xcRessoa; if (!R) return; const t = G.W.time, mo = mouthK(c, dt);
    R.cable.rotation.y = Math.sin(t * 2.6) * 0.3; R.cable.rotation.x = Math.sin(t * 3.4) * 0.12 + (c.state === 'move' ? 0.2 : 0);
    R.spk.scale.set(1 + mo * (0.15 + Math.sin(t * 50) * 0.12), 1 + mo * (0.15 + Math.sin(t * 50) * 0.12), 1 + mo * 1.2);
  }

  // ---------- clone do Ressoa (modelo solto em unidades do mundo, ~1,3 de altura) ----------
  const GC = once(() => {
    const g = GR();
    return {
      body: merge([[sph(0.25, 12, 10), M4(0, 0.62, 0, 0, 0, 0, 1.05, 1.3, 0.95)], [sph(0.2, 12, 10), M4(0, 1.1, 0, 0, 0, 0, 1.15, 0.95, 1)], [cone(0.05, 0.12, 6), M4(0, 1.27, -0.04, -0.3)]]),
      dark: merge([[tor(0.135, 0.028, 6, 16), M4(0, 0.66, 0.215)], [sph(0.1, 10, 6), M4(0, 0.66, 0.2, 0, 0, 0, 1, 1, 0.4)], [cyl(0.075, 0.075, 0.05, 10), M4(0.225, 1.09, 0, 0, 0, PI / 2)], [cyl(0.075, 0.075, 0.05, 10), M4(-0.225, 1.09, 0, 0, 0, PI / 2)], [box(0.2, 0.05, 0.05), M4(0, 1.0, 0.185, 0.2)]]),
      visor: merge([[sph(0.075, 10, 6), M4(0, 1.13, 0.17, 0, 0, 0, 1.75, 0.8, 0.6)]]),
      arm: merge([[cyl(0.065, 0.05, 0.42, 6), M4(0, -0.21, 0)], [sph(0.085, 8, 6), M4(0, -0.45, 0)]]),
      leg: merge([[cyl(0.09, 0.07, 0.3, 6), M4(0, -0.15, 0)], [sph(0.095, 8, 6), M4(0, -0.33, 0.05, 0, 0, 0, 1, 0.6, 1.5)]]),
      _g: g,
    };
  });
  function cloneMesh() {
    const g = GC(), root = new T.Group(), P = {};
    root.add(new T.Mesh(g.body, MAT.white)); P.dark = new T.Mesh(g.dark, MAT.black); root.add(P.dark); root.add(new T.Mesh(g.visor, MAT.visor));
    for (const s of [1, -1]) {
      const a = new T.Group(); a.position.set(0.27 * s, 0.86, 0); a.add(new T.Mesh(g.arm, MAT.white)); root.add(a); P[s > 0 ? 'armL' : 'armR'] = a;
      const l = new T.Group(); l.position.set(0.11 * s, 0.36, 0); l.add(new T.Mesh(g.leg, MAT.white)); root.add(l); P[s > 0 ? 'legL' : 'legR'] = l;
    }
    root.scale.setScalar(0.86); // do tamanho do Ressoa
    root.userData.parts = P; return root;
  }
  // um clone: corre e soca (rush), cerca e grita (ring), cai do céu (drop), fica e grita (twin)
  class XcClone {
    constructor(o) {
      Object.assign(this, { mode: 'rush', life: 3, spd: 9.5, dmg: 6, kb: 3, delay: 0, i: 0, pulses: 1, gap: 0.35 }, o);
      this.mesh = cloneMesh(); this.mesh.visible = false; this.pos = this.pos.clone(); this.yaw = this.owner.yaw;
      this.st = 0; this.age = 0; this.acd = 0.15; this.swing = 0; this.walk = 0; this.ph = Math.random() * 6; this.live = false; this.vy = 0; this.scr = 0; this.np = 0;
    }
    poof() { if (!this.gone) { this.gone = true; FX.glow(this.pos.clone().setY(this.pos.y + 0.7), low() ? 4 : 8, { color: 0xffffff, speed: 3 }); FX.ring(this.pos.clone().setY(0.08), 0.2, 0.9, 0.3, { color: SON, alpha: 0.5 }); } return false; }
    tgtOf() { const c = this.owner; return this.tgt && alive(this.tgt) && foes(c).includes(this.tgt) ? this.tgt : target(c, 30); }
    scream(f) {
      // grito do clone: anéis até o alvo; o líder (ou cada um, se solo) acerta
      this.scr = 0.45;
      const a = this.pos.clone().setY(this.pos.y + 0.75), b = f ? f.pos.clone().setY(f.pos.y + 1) : a.clone().add(G.fwd(this.yaw).multiplyScalar(4));
      sonicLine(a, b, 0.35, 4);
      if (!f) return;
      if (this.areaHit) { if (this.leader) for (const e of foes(this.owner)) if (flatD(e.pos, f.pos) < this.areaHit) hit(this.owner, e, this.hitP(), dirTo(this.pos, e.pos)); }
      else if (flatD(f.pos, this.pos) < 7.5) hit(this.owner, f, this.hitP(), dirTo(this.pos, f.pos));
    }
    hitP() { const last = this.np >= this.pulses; return last && this.lastP ? this.lastP : { dmg: this.dmg, kb: this.kb, stun: this.stun || 0.5, slow: this.slow, up: this.up || 0, minor: this.minor }; }
    update(dt) {
      const c = this.owner;
      if (this.gone || !alive(c)) return this.poof();
      this.age += dt;
      if (this.age < this.delay) return true;
      if (!this.live) {
        this.live = true; this.st = 0; this.mesh.visible = true;
        if (this.mode === 'drop') {
          // pilha de clones: cada clone pula de perto do Ressoa num arco e cai em cima do alvo
          const f = this.tgtOf(), to = f ? f.pos.clone().add(G.v3(G.rand(-0.3, 0.3), 0, G.rand(-0.3, 0.3))) : c0front(this.owner, 4);
          const T0 = this.airT || 0.6; this.pos.y = 0.4;
          this.vx = (to.x - this.pos.x) / T0; this.vz = (to.z - this.pos.z) / T0; this.vy = (-0.4 + 0.5 * 30 * T0 * T0) / T0;
          this.yaw = Math.atan2(this.vx, this.vz);
        }
        FX.glow(this.pos.clone().setY(this.pos.y + 0.7), low() ? 4 : 8, { color: 0xffffff, speed: 3 }); FX.ring(this.pos.clone().setY(0.08), 0.2, 1.0, 0.3, { color: 0xffffff, alpha: 0.6 }); G.SFX.play('poof', 0.3);
      }
      this.st += dt; this.swing = Math.max(0, this.swing - dt * 3.2); this.scr = Math.max(0, this.scr - dt); this.walk = Math.max(0, this.walk - dt * 5);
      const f = this.tgtOf();
      if (f && this.mode !== 'drop') { const d = dirTo(this.pos, f.pos); this.yaw += G.angDiff(this.yaw, Math.atan2(d.x, d.z)) * Math.min(1, dt * 12); }
      if (this.mode === 'rush') {
        if (!f) return this.poof();
        const d = flatD(f.pos, this.pos);
        if (d > 1.05) { this.pos.addScaledVector(dirTo(this.pos, f.pos), Math.min(d - 1, this.spd * dt)); this.walk = 1; this.ph += dt * 14; }
        else if ((this.acd -= dt) <= 0) {
          this.acd = 0.6; this.swing = 1;
          G.W.later(0.1, () => {
            if (this.gone || !alive(f) || flatD(f.pos, this.pos) > 1.8) return;
            if ((f._xcGate || 0) > G.W.time) return; f._xcGate = G.W.time + 0.28; // vários clones no mesmo alvo não derretem a vida
            const pt = this.pos.clone().add(G.fwd(this.yaw).multiplyScalar(0.7)).setY(0.9); burst('punch', pt, 0.3);
            hit(c, f, { dmg: this.dmg, kb: this.kb, stun: 0.35, up: 1 }, G.fwd(this.yaw), pt);
          }, c);
        }
      } else if (this.mode === 'ring' || this.mode === 'twin') {
        const t0 = this.mode === 'twin' ? 0.2 : 0.35 + (this.lag || 0);
        if (this.st > t0 + this.np * this.gap && this.np < this.pulses) { this.np++; if (this.mode === 'twin') { this.scr = 0.45; nova(c, this.pos.clone(), { kind: 'sonic', r: this.r || 2.4, dmg: this.dmg, kb: 8, up: 2, stun: 0.5 }); } else this.scream(f); }
        if (this.st > t0 + this.pulses * this.gap + 0.35) return this.poof();
      } else if (this.mode === 'drop') {
        if (this.state !== 'land') {
          this.vy -= 30 * dt; this.pos.y += this.vy * dt; this.pos.x += (this.vx || 0) * dt; this.pos.z += (this.vz || 0) * dt;
          if (this.pos.y <= 0) {
            this.pos.y = 0; this.state = 'land'; this.st = 0;
            FX.dust(this.pos, 8, { spread: 1 }); FX.ring(this.pos.clone().setY(0.08), 0.2, 1.8, 0.3, { color: SON, alpha: 0.6 }); G.SFX.play('heavy', 0.5); FX.shake(0.2);
            for (const e of foes(c)) if (flatD(e.pos, this.pos) < 1.5) hit(c, e, { dmg: this.dmg, kb: 2, up: 0, stun: 0.5, root: this.root || 0 }, dirTo(this.pos, e.pos));
          }
        } else if (this.st > 0.5) return this.poof();
      } else if (this.mode === 'run') {
        // troca de lugar: o clone dispara até o ponto e, ao chegar, troca de lugar com o Ressoa
        const d = flatD(this.goal, this.pos);
        this.yaw = Math.atan2(this.goal.x - this.pos.x, this.goal.z - this.pos.z) || this.yaw;
        if (d > 0.15 && this.st < this.runT + 0.15) { this.pos.addScaledVector(dirTo(this.pos, this.goal), Math.min(d, this.spd * dt)); this.walk = 1; this.ph += dt * 22; }
        else { this.mode = 'decoy'; this.st = 0; if (this.onArrive) this.onArrive(this); }
      } else if (this.mode === 'decoy') {
        // o clone fica no lugar antigo do Ressoa gritando por um instante (isca) e some
        if (this.st > 0.15 && this.np < 1) { this.np = 1; this.scr = 0.6; }
        if (this.st > (this.life || 1)) return this.poof();
      }
      if (this.st > this.life + (this.mode === 'rush' ? 0 : 3)) return this.poof();
      if (this.mode !== 'drop') { inArena(this.pos); this.pos.y = 0; }
      else inArena(this.pos);
      // corpo
      const m = this.mesh, P = m.userData.parts, sw = Math.sin(this.ph) * 0.7 * this.walk;
      m.position.copy(this.pos); m.position.y += Math.abs(Math.sin(this.ph)) * 0.06 * this.walk; m.rotation.y = this.yaw;
      const falling = this.mode === 'drop' && this.state !== 'land';
      P.legL.rotation.x = falling ? -1.2 : sw; P.legR.rotation.x = falling ? -1.2 : -sw;
      const u = 1 - this.swing, punch = this.swing > 0 ? (u < 0.3 ? -1.6 * (u / 0.3) : -1.6 + 1.6 * ((u - 0.3) / 0.7)) : 0;
      const op = this.scr > 0 ? 1 : 0;
      P.armL.rotation.set(-sw * 0.6 + op * 0.6 + (falling ? -2.6 : 0), 0, 0.35 + op * 0.6 + (falling ? 0.4 : 0));
      P.armR.rotation.set(sw * 0.6 + punch + op * 0.6 + (falling ? -2.6 : 0), 0, -0.35 - op * 0.6 - (falling ? 0.4 : 0));
      m.rotation.x = op * 0.25 + this.walk * 0.1;
      P.dark.scale.setScalar(1 + op * Math.abs(Math.sin(this.age * 40)) * 0.08);
      return true;
    }
  }
  // clones: p.mode, n, dmg, life, gap (atraso entre eles), r (raio do cerco)
  A.xcClones = (c, p) => {
    const f = target(c, 24), n = p.n || 2;
    const center = f ? f.pos.clone() : c.front(4, 0);
    for (let i = 0; i < n; i++) {
      let pos;
      if (p.mode === 'ring') { const a = (i / n) * PI * 2 + c.yaw + PI; pos = center.clone().add(G.v3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.r || 2.3)); }
      else if (p.mode === 'twin') pos = c.pos.clone();
      else pos = c.pos.clone().addScaledVector(c.rightV, n > 1 ? (i - (n - 1) / 2) * 1.3 : 1.1).addScaledVector(c.fwdV, 0.4);
      pos.y = 0; inArena(pos);
      G.W.add(new XcClone(Object.assign({}, p, { owner: c, pos, tgt: f, i, center, leader: i === 0, delay: (p.delay || 0) + i * (p.stagger || 0.05), lag: p.mode === 'ring' ? (n - 1 - i) * 0.0 : 0 })));
    }
    FX.glow(c.pos.clone().setY(c.pos.y + 1), low() ? 6 : 12, { color: 0xffffff, speed: 4 });
    if (p.say) say(c.pos.clone().setY(c.pos.y + 2.2), p.say);
    G.SFX.play('poof', 0.6);
  };
  const c0front = (c, d) => c.front(d, 0);
  // troca de lugar: um clone corre até perto do alvo e os dois trocam de posição num estalo sônico
  A.xcSwap = (c, p) => {
    const f = target(c, p.range || 18);
    let goal;
    if (f) { faceTo(c, f.pos); const d = flatD(c.pos, f.pos); goal = c.pos.clone().addScaledVector(dirTo(c.pos, f.pos), G.clamp(d - 1.5, 1, p.dist || 11)); }
    else goal = c.pos.clone().addScaledVector(c.fwdV, p.dist || 8);
    goal.y = 0; inArena(goal);
    const runT = p.runT || 0.32, spd = Math.max(8, flatD(goal, c.pos) / runT);
    G.W.add(new XcClone({ owner: c, pos: c.pos.clone().setY(0), mode: 'run', goal, runT, spd, tgt: f, life: p.decoy || 1.0,
      onArrive: (q) => {
        if (!alive(c)) return;
        const old = c.pos.clone().setY(0), at = q.pos.clone();
        c.pos.x = at.x; c.pos.z = at.z; c.vel.x = 0; c.vel.z = 0; c.dash = null; c.inv = Math.max(c.inv, 0.3);
        const ff = target(c, 20); if (ff) faceTo(c, ff.pos);
        q.pos.copy(old); q.yaw = c.yaw;
        sonicLine(old.clone().setY(0.9), at.clone().setY(0.9), 0.3, 6, GREEN);
        FX.flash(at.clone().setY(1), 0xffffff, 1.6, 0.12); FX.ring(at.clone().setY(0.08), 0.2, 2.4, 0.3, { color: GREEN, alpha: 0.7 });
        nova(c, at, { kind: 'sonic', r: p.r || 2.2, dmg: p.dmg || 10, kb: p.kb || 6, up: 2, stun: 0.6 });
        say(at.clone().setY(2.2), 'TROCA!'); G.SFX.play('poof', 0.6);
      } }));
    FX.glow(c.pos.clone().setY(c.pos.y + 1), low() ? 6 : 12, { color: 0xffffff, speed: 4 }); G.SFX.play('poof', 0.5);
  };
  // muralha de clones: três clones de braços dados viram um muro sólido (bloqueia golpes e tiros) e empurram quem está perto
  A.xcCloneWall = (c, p) => {
    const pos = c.pos.clone().addScaledVector(c.fwdV, p.dist || 1.6).setY(0), w = p.w || 3.0;
    const mesh = new T.Group();
    for (let i = 0; i < 3; i++) { const m = cloneMesh(); m.position.set((i - 1) * 0.95, 0, 0); m.scale.setScalar(1.15); const P = m.userData.parts; P.armL.rotation.z = 1.35; P.armR.rotation.z = -1.35; P.armL.rotation.x = -0.2; P.armR.rotation.x = -0.2; mesh.add(m); }
    const s = new G.Solid({ mesh, pos, yaw: c.yaw, hx: w / 2, hz: 0.35, h: 1.6, owner: c, hp: p.hp || 200, life: p.life || 4, riseT: 0.2, ub: true, el: EL });
    s.wall = true; s.pushable = false;
    G.W.add(s);
    nova(c, pos.clone(), { kind: 'sonic', r: p.r || 2.4, dmg: p.dmg || 8, kb: p.kb || 11, up: 2, stun: 0.4 });
    FX.glow(pos.clone().setY(0.8), 12, { color: 0xffffff, speed: 4 }); G.SFX.play('poof', 0.7); say(pos.clone().setY(2.6), 'MURALHA!');
  };

  // ---------- efeitos sônicos ----------
  function sonicLine(a, b, w = 0.5, n = 6, col = SON) {
    const d = b.clone().sub(a), len = d.length(); d.normalize();
    for (let i = 0; i < n; i++) { const q = a.clone().addScaledVector(d, (i + 0.5) * len / n); G.W.later(i * 0.025, () => FX.ring(q, 0.15, w + 0.3 + i * 0.08, 0.28, { color: col, alpha: 0.5, vertical: d })); }
    G.SFX.play('umhowl', 0.4);
  }
  // ressonância: o som fica vibrando dentro do corpo de quem foi atingido (dano pequeno e lentidão em pulsos)
  function vibrate(c, f, t, dmg) {
    let acc = 0.4;
    f.addBuff('xcVibra', t, { tick: (q, dt, b) => {
      if (!alive(q) || !alive(c)) { b.t = 0; return; }
      q.slowT = Math.max(q.slowT, 0.3);
      if ((acc -= dt) <= 0) { acc = 0.5; FX.ring(q.pos.clone().setY(q.pos.y + 1), 0.2, 0.9, 0.25, { color: SON, alpha: 0.6, vertical: G.v3(0, 1, 0) }); hit(c, q, { dmg, kb: 0, stun: 0.15, minor: true }); }
    } });
  }
  A.xcResonance = (c, p) => {
    const hits = nova(c, c.pos.clone(), { kind: 'sonic', r: p.r || 4, dmg: p.dmg || 10, kb: p.kb || 4, up: 1, stun: 0.5 });
    for (const f of hits) vibrate(c, f, p.dur || 3, p.tick || 4);
    for (let i = 0; i < 4; i++) G.W.later(i * 0.08, () => FX.ring(c.pos.clone().setY(1), 0.4, (p.r || 4) * (0.6 + i * 0.2), 0.4, { color: i % 2 ? GREEN : SON, alpha: 0.4, vertical: G.v3(0, 1, 0) }), c);
    if (hits.length) say(c.pos.clone().setY(c.pos.y + 2.4), 'RESSONÂNCIA');
  };

  // ---------- RESSOA SUPREMO: corpo blindado preto e branco, discos-alto-falante nas costas ----------
  const GS = once(() => {
    const disk = merge([[cyl(0.19, 0.19, 0.045, 20), M4(0, 0, 0, PI / 2)], [cyl(0.07, 0.07, 0.07, 12), M4(0, 0, 0.01, PI / 2)]]);
    const ring = merge([[tor(0.135, 0.022, 6, 22), M4(0, 0, 0.03)], [tor(0.05, 0.015, 6, 12), M4(0, 0, 0.05)]]);
    return {
      torso: merge([[sph(0.25, 16, 12), M4(0, 0.04, 0, 0, 0, 0, 1.25, 1.3, 0.95)], [sph(0.14, 10, 8), M4(0.32, 0.25, 0, 0, 0, -0.3, 1.25, 0.8, 1.15)], [sph(0.14, 10, 8), M4(-0.32, 0.25, 0, 0, 0, 0.3, 1.25, 0.8, 1.15)], [cyl(0.1, 0.13, 0.16, 10), M4(0, 0.33, 0)], [cyl(0.24, 0.2, 0.12, 12), M4(0, -0.26, 0)]]),
      // placas brancas do peito, ombreiras-disco (alto-falantes menores nos ombros) e cinto
      plate: merge([[sph(0.2, 14, 10), M4(0, 0.06, 0.12, 0, 0, 0, 1.15, 1.05, 0.55)], [box(0.06, 0.18, 0.05), M4(0.31, 0.3, 0.06, 0, 0, -0.3)], [box(0.06, 0.18, 0.05), M4(-0.31, 0.3, 0.06, 0, 0, 0.3)],
        [cyl(0.13, 0.13, 0.04, 16), M4(0.4, 0.36, -0.02, 0, 0, -1.15)], [cyl(0.13, 0.13, 0.04, 16), M4(-0.4, 0.36, -0.02, 0, 0, 1.15)],
        [cyl(0.25, 0.22, 0.05, 14), M4(0, -0.33, 0)], [box(0.12, 0.08, 0.05), M4(0, -0.33, 0.21)]]),
      glow: merge([[tor(0.11, 0.024, 6, 22), M4(0, 0.07, 0.235)], [sph(0.05, 10, 6), M4(0, 0.07, 0.23, 0, 0, 0, 1, 1, 0.5)],
        [torN(0.075, 0.018, V(0.91, 0.41, 0)), M4(0.42, 0.37, -0.02)], [torN(0.075, 0.018, V(-0.91, 0.41, 0)), M4(-0.42, 0.37, -0.02)]]),
      disk, ring,
      head: merge([[sph(0.17, 14, 10), M4(0, 0.11, -0.01, 0, 0, 0, 1.05, 1.05, 1.12)], [box(0.045, 0.16, 0.3), M4(0, 0.27, -0.04, -0.15)], [cyl(0.07, 0.07, 0.06, 12), M4(0.18, 0.1, 0, 0, 0, PI / 2)], [cyl(0.07, 0.07, 0.06, 12), M4(-0.18, 0.1, 0, 0, 0, PI / 2)]]),
      face: merge([[sph(0.12, 12, 8), M4(0, 0.03, 0.08, 0, 0, 0, 1.1, 0.7, 0.8)]]),
      visor: merge([[box(0.24, 0.05, 0.06), M4(0, 0.13, 0.155)]]),
      arm: merge([[sph(0.1, 10, 8), M4(0, 0, 0)], [cyl(0.085, 0.07, 0.3, 8), M4(0, -0.15, 0)]]),
      fore: merge([[cyl(0.085, 0.075, 0.24, 8), M4(0, -0.13, 0)], [tor(0.08, 0.02, 5, 12), M4(0, -0.03, 0, PI / 2)], [sph(0.08, 10, 8), M4(0, -0.31, 0.01, 0, 0, 0, 1, 1.1, 0.85)]]),
      leg: merge([[cyl(0.12, 0.09, 0.45, 8), M4(0, -0.22, 0)]]),
      shin: merge([[cyl(0.095, 0.08, 0.4, 8), M4(0, -0.2, 0)], [sph(0.1, 10, 8), M4(0, -0.06, 0.06, 0, 0, 0, 1, 1, 0.8)], [sph(0.11, 10, 8), M4(0, -0.42, 0.06, 0, 0, 0, 1, 0.6, 1.5)]]),
    };
  });
  function buildSup(c) {
    const g = GS(), R = (c._xcSup = {}), out = [];
    out.push(part(c, 'chest', g.torso, MAT.supDark, 'torso', [[g.plate, MAT.supWhite], [g.glow, MAT.supGlow]]));
    R.disks = [];
    for (const s of [1, -1]) { const d = part(c, 'chest', g.disk, MAT.supWhite, 'disk', [[g.ring, MAT.supGlow]], [0.2 * s, 0.2, -0.24], [0, 0.45 * s, 0]); R.disks.push(d); out.push(d); }
    out.push(part(c, 'head', g.head, MAT.supDark, 'head', [[g.face, MAT.supWhite], [g.visor, MAT.supGlow]]));
    for (const s of ['L', 'R']) { out.push(part(c, 'arm' + s, g.arm, MAT.supDark)); out.push(part(c, 'fore' + s, g.fore, MAT.supWhite)); out.push(part(c, 'leg' + s, g.leg, MAT.supDark)); out.push(part(c, 'shin' + s, g.shin, MAT.supWhite)); }
    return out;
  }
  function tickSup(c, dt) {
    const R = c._xcSup; if (!R) return; const mo = mouthK(c, dt);
    R.disks.forEach((d, i) => { d.rotation.z += dt * (3 + mo * 25) * (i ? -1 : 1); });
  }
  // disco sônico (malha solta)
  const DISCG = once(() => ({ d: merge([[cyl(0.3, 0.3, 0.05, 20), M4(0, 0, 0)], [cyl(0.1, 0.1, 0.09, 12), M4(0, 0, 0)]]), r: merge([[tor(0.22, 0.03, 6, 22), M4(0, 0.03, 0, PI / 2)]]) }));
  function discMesh(s = 1) { const g = new T.Group(), D = DISCG(); g.add(new T.Mesh(D.d, MAT.supDark)); g.add(new T.Mesh(D.r, MAT.supGlow)); g.scale.setScalar(s); return g; }
  // tiro com malha própria (reaproveita o projétil do relógio: acerta todos, bate em muros)
  function shot(c, pos, o, mesh, spin) {
    const s = new G.OmniShot(Object.assign({ owner: c, pos: pos.clone(), kind: 'sonic', r: 0.3, dmg: 10, kb: 5, up: 1, spd: 22, life: 2.5 }, o));
    if (mesh) { s.mesh = mesh; mesh.position.copy(pos); mesh.userData.spear = !!o.spear; }
    if (!o.vel) s.aimNow(); else s.vel = o.vel;
    if (spin) { const u = s.update.bind(s); s.update = (dt, w) => { s.mesh.rotation.y += dt * spin; return u(dt, w); }; }
    return G.W.add(s);
  }
  A.xcDiscShot = (c, p) => {
    const n = p.n || 3;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.08), () => {
      if (!alive(c)) return;
      const pos = c.handPos('R').add(c.fwdV.multiplyScalar(0.3));
      const s = shot(c, pos, { kind: 'sonic', r: 0.32, dmg: p.dmg || 10, kb: p.kb || 5, up: 1, spd: p.spd || 22, home: p.home || 2, ang: (i - (n - 1) / 2) * (p.spread || 0.22), stun: 0.4, life: 2.2 }, discMesh(0.85), 16);
      s.ang = (i - (n - 1) / 2) * (p.spread || 0.22); s.aimNow();
      s.onDie = (q) => { FX.ring(q.pos.clone(), 0.2, 1.4, 0.3, { color: GREEN, alpha: 0.6, vertical: G.v3(0, 1, 0) }); };
      G.SFX.play('whoosh', 0.5);
    }, c);
  };
  // disco prisão: o disco gruda no alvo e mais dois aparecem girando em volta — preso, vibrando, e estoura no fim
  class XcOrbit {
    constructor(o) { Object.assign(this, { n: 3, r: 1.2, life: 2, spin: 5, y: 1.0 }, o); this.mesh = new T.Group(); this.discs = []; for (let i = 0; i < this.n; i++) { const d = discMesh(this.ds || 0.7); this.mesh.add(d); this.discs.push(d); } this.acc = 0; this.tt = 0; this.place(0); }
    place(dt) { const c = this.center(); if (c) this.mesh.position.copy(c); this.ang = (this.ang || 0) + dt * this.spin; this.discs.forEach((d, i) => { const a = this.ang + (i / this.n) * PI * 2; d.position.set(Math.sin(a) * this.r, Math.sin(a * 2 + this.tt * 4) * 0.15, Math.cos(a) * this.r); d.rotation.set(0.4 * Math.sin(a), this.tt * 12, 0.4 * Math.cos(a)); }); }
    update(dt) { this.tt += dt; if (!alive(this.owner) || (this.tgt && !alive(this.tgt))) return this.end(false); this.place(dt); if (this.tick) this.tick(this, dt); if (this.tt > this.life) return this.end(true); return true; }
    end(full) { if (this.done) return false; this.done = true; if (this.onEnd) this.onEnd(this, full); return false; }
  }
  A.xcDiscCage = (c, p) => {
    const pos = c.handPos('R').add(c.fwdV.multiplyScalar(0.3));
    const s = shot(c, pos, { kind: 'sonic', r: 0.34, dmg: 6, kb: 0, up: 0, spd: 24, home: 3, stun: 0.4, life: 2 }, discMesh(0.9), 18);
    G.SFX.play('whoosh', 0.6);
    s.onHit = (q, f, res) => {
      if (!landed(res)) return;
      const dur = f.boss ? (p.dur || 2) * 0.5 : p.dur || 2;
      f.rootT = Math.max(f.rootT, dur); say(f.pos.clone().setY(f.pos.y + 2.6), 'PRESO NO SOM');
      let acc = 0.3;
      G.W.add(new XcOrbit({ owner: c, tgt: f, n: 3, r: 1.0, life: dur, spin: 6, center: () => f.pos.clone().setY(f.pos.y + 1.0),
        tick: (o, dt) => { f.rootT = Math.max(f.rootT, 0.2); if ((acc -= dt) <= 0) { acc = 0.4; hit(c, f, { dmg: p.tick || 4, kb: 0, stun: 0.45, minor: true }); FX.ring(f.pos.clone().setY(f.pos.y + 1), 0.2, 1.1, 0.25, { color: GREEN, alpha: 0.6, vertical: G.v3(0, 1, 0) }); } },
        onEnd: (o, full) => { if (!alive(f)) return; nova(c, f.pos.clone(), { kind: 'sonic', r: 1.8, dmg: p.dmg || 18, kb: 8, up: 5, stun: 0.4 }); FX.flash(f.pos.clone().setY(1.1), GREEN, 2, 0.2); } }));
    };
  };
  // cúpula de som: escudo que absorve dano, rebate projéteis e empurra quem está perto
  const DOMER = keepG(new T.TorusGeometry(1, 0.015, 4, 40));
  const DOMEG = keepG((() => { const g = new T.SphereGeometry(1.25, 16, 10, 0, PI * 2, 0, PI * 0.55); return g; })());
  A.xcDome = (c, p) => {
    c.addBuff('shieldHp', p.dur || 4, { hp: p.shield || 130 }); c.addBuff('reflect', p.reflect || 1.5);
    nova(c, c.pos.clone(), { kind: 'sonic', r: p.r || 3, dmg: p.dmg || 8, kb: p.kb || 12, up: 2, stun: 0.3 });
    // cúpula transparente: casca verde fraca + anéis de onda que sobem por ela
    const g = new T.Group(); const m = new T.Mesh(DOMEG, MAT.domeA); const m2 = new T.Mesh(DOMEG, MAT.domeB); m2.scale.setScalar(0.97); g.add(m); g.add(m2);
    const rings = []; for (let i = 0; i < 3; i++) { const r = new T.Mesh(DOMER, MAT.domeR); r.rotation.x = PI / 2; g.add(r); rings.push(r); }
    FX.temp(g, p.dur || 4, (e, k) => { g.position.copy(c.pos); const sb = c.buffs.shieldHp; g.visible = !!sb && sb.hp > 0 && alive(c); const s = scl(c) * (1 + Math.sin(G.W.time * 9) * 0.02) * Math.min(1, k * 20); g.scale.setScalar(s * 1.2); m.rotation.y += 0.03;
      rings.forEach((r, i) => { const u = (G.W.time * 0.8 + i / 3) % 1, a = u * PI * 0.5; r.position.y = Math.sin(a) * 1.25; r.scale.setScalar(Math.cos(a) * 1.25); }); });
    say(c.pos.clone().setY(c.pos.y + 2.6), 'CÚPULA DE SOM'); G.SFX.play('super', 0.5);
  };
  // eco supremo: a onda sai de si e repete duas vezes onde o alvo estava
  A.xcEco = (c, p) => {
    nova(c, c.pos.clone(), { kind: 'sonic', r: p.r || 3.5, dmg: p.dmg || 12, kb: 5, up: 1, stun: 0.5 });
    const f = target(c, 20); if (!f) return;
    const at = f.pos.clone();
    for (let i = 1; i <= (p.n || 2); i++) G.W.later(i * (p.gap || 0.35), () => { if (!alive(c)) return; FX.ring(at.clone().setY(0.1), 0.2, 3.2, 0.4, { color: GREEN, alpha: 0.6 }); nova(c, at.clone(), { kind: 'sonic', r: p.r2 || 2.6, dmg: p.dmg2 || 10, kb: 3, up: 1, stun: 0.6, slow: 1 }); say(at.clone().setY(2.4), 'eco'); }, c);
  };
  // disco âncora: arremessa um disco que crava no chão lá na frente e se puxa até ele pelo cabo sônico
  A.xcAnchor = (c, p) => {
    const f = target(c, p.range || 18);
    let goal;
    if (f) { faceTo(c, f.pos); const d = flatD(c.pos, f.pos); goal = c.pos.clone().addScaledVector(dirTo(c.pos, f.pos), G.clamp(d - 1.4, 2, p.dist || 12)); }
    else goal = c.pos.clone().addScaledVector(c.fwdV, p.dist || 10);
    goal.y = 0; inArena(goal);
    const from = c.handPos('R'), fly = p.fly || 0.22, disc = discMesh(1.1), q = new T.Vector3();
    // o disco voa até o ponto e crava em pé no chão
    let pulled = false;
    FX.temp(disc, fly + (p.pullT || 0.4) + 0.35, (e, k) => {
      const t = k * e.max;
      if (t < fly) { disc.position.lerpVectors(from, q.copy(goal).setY(0.35), t / fly); disc.rotation.set(PI / 2, 0, t * 30); }
      else { disc.position.copy(goal).setY(0.3); disc.rotation.set(PI / 2 - 0.5, c.yaw, disc.rotation.z + 0.4); if (!pulled) { pulled = true; pull(); } }
      // cabo sônico da mão ao disco enquanto puxa
      if (pulled && alive(c) && c.dash && c.dash._anchor && Math.random() < 0.8) { const h = c.handPos('R'); FX.glow(h.lerp(disc.position, Math.random()), 1, { color: GREEN, speed: 0.3, size: 0.12 }); }
    });
    G.SFX.play('whoosh', 0.6);
    function pull() {
      if (!alive(c) || c.state !== 'move') return;
      FX.ring(goal.clone().setY(0.08), 0.2, 1.6, 0.3, { color: GREEN, alpha: 0.7 }); FX.dust(goal, 6, { spread: 0.6 }); G.SFX.play('clank', 0.6);
      const d = flatD(goal, c.pos), T0 = Math.max(0.08, d / (p.spd || 30)), dir = dirTo(c.pos, goal), y0 = c.pos.y, done = new Set();
      sonicLine(c.handPos('R'), goal.clone().setY(0.4), 0.2, 6, GREEN);
      let k = 0; c.inv = Math.max(c.inv, T0 + 0.1);
      c.dash = { _anchor: true, vel: dir.multiplyScalar(d / T0), t: T0, noGrav: true, hit: null,
        trail: (qq, dt) => { k += dt / T0; qq.pos.y = y0 + Math.sin(Math.min(1, k) * PI) * 0.6; if (Math.random() < 0.6) FX.glow(qq.pos.clone().setY(qq.pos.y + 1), 1, { color: GREEN, speed: 0.6, size: 0.14 });
          for (const e of foes(c)) { if (done.has(e) || G.bodyDist(e, qq.pos.clone().setY(qq.pos.y + 1)) > 1.3) continue; done.add(e); hit(c, e, { dmg: p.dmg || 8, kb: 7, up: 2, stun: 0.4 }, dir); } },
        end: (qq) => { qq.pos.y = Math.max(0, y0); nova(c, qq.pos.clone(), { kind: 'sonic', r: p.r || 2.2, dmg: p.dmg2 || 10, kb: 7, up: 2, stun: 0.5 }); } };
    }
  };
  // quebra-escudo: uma frequência que estilhaça escudos e armaduras (não dá para bloquear) e deixa o alvo vulnerável
  A.xcShieldBreak = (c, p) => {
    const f = target(c, p.range || 14);
    const a = c.front(0.6 * scl(c), 1.25 * scl(c));
    if (!f || flatD(f.pos, c.pos) > (p.range || 14)) { sonicLine(a, a.clone().add(c.fwdV.multiplyScalar(6)), 0.5, 5, GREEN); return; }
    faceTo(c, f.pos);
    sonicLine(a, f.pos.clone().setY(f.pos.y + 1.1), 0.45, 7, GREEN);
    let broke = false;
    for (const k of ['shieldHp', 'armor', 'omArmor', 'webArmor', 'smokeform']) if (f.buffs[k]) { const b = f.buffs[k]; delete f.buffs[k]; if (b.end) try { b.end(f, b); } catch (e) {} broke = true; }
    if (broke) { FX.flash(f.pos.clone().setY(1.2), 0xffffff, 2.2, 0.2); FX.debris(f.pos.clone().setY(1.2), 6, { speed: 6, color: 0x9afff0 }); G.SFX.play('crack', 0.8); }
    hit(c, f, { dmg: (p.dmg || 20) * (broke ? 1.3 : 1), kb: p.kb || 6, up: 1, stun: 0.5, ub: true, weak: p.weak || 4 });
    say(f.pos.clone().setY(f.pos.y + 2.6), broke ? 'ESCUDO QUEBRADO' : 'VULNERÁVEL');
  };
  // orquestra final: seis discos giram em volta e tocam juntos — rajadas em todos os inimigos e um acorde final
  A.xcOrchestra = (c, p) => {
    const hits = p.hits || [0.45, 0.85, 1.25, 1.65];
    let k = 0;
    G.W.add(new XcOrbit({ owner: c, n: 6, r: 1.6, ds: 0.8, life: (p.life || 2.2), spin: 2.5, center: () => c.pos.clone().setY(c.pos.y + 1.6 * scl(c)),
      tick: (o) => {
        if (k < hits.length && o.tt >= hits[k]) {
          k++;
          for (const f of foes(c)) { if (flatD(f.pos, c.pos) > 22) continue; const d = o.discs[(k * 2) % o.discs.length]; const a = d.getWorldPosition(new T.Vector3()); sonicLine(a, f.pos.clone().setY(f.pos.y + 1), 0.4, 5, k % 2 ? GREEN : SON); hit(c, f, { dmg: p.dmg || 8, kb: 1, stun: 0.45 }); }
          G.SFX.play('zap', 0.4); FX.shake(0.15);
        }
      },
      onEnd: (o, full) => {
        if (!full) return;
        const f = target(c, 24), at = f ? f.pos.clone() : c.front(4, 0);
        for (const d of o.discs) { const a = d.getWorldPosition(new T.Vector3()); sonicLine(a, at.clone().setY(1), 0.5, 4, GREEN); }
        G.W.later(0.12, () => { nova(c, at, { kind: 'sonic', r: p.r || 4.2, dmg: p.final || 32, kb: 14, up: 7, heavy: true }); FX.flash(at.clone().setY(1.2), GREEN, 4, 0.3); FX.ring(at.clone().setY(0.1), 0.3, 5, 0.6, { color: GREEN, alpha: 0.7 }); say(at.clone().setY(3), 'ACORDE FINAL'); }, c);
      } }));
    say(c.pos.clone().setY(c.pos.y + 2.8), 'ORQUESTRA!');
  };

  // ---------- SAUROX SUPREMO: dinossauro gigante blindado, couraça cheia de espinhos, cauda-martelo e mandíbula enorme ----------
  const GD = once(() => {
    const backSpikes = [], tailSpikes = [];
    for (const [x, y, z, s] of [[0, 0.42, -0.2, 1.2], [0.17, 0.32, -0.27, 1], [-0.17, 0.32, -0.27, 1], [0, 0.18, -0.36, 1.15], [0.2, 0.08, -0.32, 0.9], [-0.2, 0.08, -0.32, 0.9], [0, -0.08, -0.38, 1], [0.34, 0.38, -0.04, 0.8], [-0.34, 0.38, -0.04, 0.8]]) {
      const ax = Math.abs(x) > 0.3 ? -0.3 : -1.1; backSpikes.push([cone(0.065 * s, 0.32 * s, 5), M4(x, y, z, ax, 0, -x * 1.6)]);
    }
    for (let i = 0; i < 4; i++) tailSpikes.push([cone(0.05 - i * 0.008, 0.2 - i * 0.03, 5), M4(0, 0.07 - i * 0.07, -0.3 - i * 0.22, -0.9)]);
    const teethU = [], teethL = [];
    for (let i = 0; i < 5; i++) { const z = 0.16 + i * 0.065; teethU.push([cone(0.018, 0.06, 4), M4(0.085, 0.025, z, PI)]); teethU.push([cone(0.018, 0.06, 4), M4(-0.085, 0.025, z, PI)]); teethL.push([cone(0.016, 0.05, 4), M4(0.075, 0.015, z - 0.02)]); teethL.push([cone(0.016, 0.05, 4), M4(-0.075, 0.015, z - 0.02)]); }
    const claws = (n, y, z, s = 1) => { const o = []; for (let i = 0; i < n; i++) o.push([cone(0.03 * s, 0.13 * s, 4), M4((i - (n - 1) / 2) * 0.06 * s, y, z, 1.9)]); return o; };
    return {
      torso: merge([[sph(0.3, 14, 10), M4(0, 0.02, 0, 0, 0, 0, 1.25, 1.15, 1.05)], [cyl(0.15, 0.2, 0.32, 10), M4(0, 0.3, 0.03, 0.15)], [cyl(0.28, 0.24, 0.2, 12), M4(0, -0.3, 0)]]),
      belly: merge([[sph(0.26, 12, 8), M4(0, -0.02, 0.12, 0, 0, 0, 1, 1.1, 0.62)]]),
      shell: merge([[sph(0.34, 12, 8), M4(0, 0.1, -0.13, 0, 0, 0, 1.3, 1.15, 0.8)], [sph(0.15, 8, 6), M4(0.36, 0.26, 0, 0, 0, -0.4, 1.2, 0.8, 1.1)], [sph(0.15, 8, 6), M4(-0.36, 0.26, 0, 0, 0, 0.4, 1.2, 0.8, 1.1)], ...backSpikes]),
      skull: merge([[sph(0.16, 12, 9), M4(0, 0.11, 0.06, 0, 0, 0, 1.1, 0.9, 1.25)], [box(0.2, 0.12, 0.3), M4(0, 0.08, 0.26)], [sph(0.06, 8, 6), M4(0, 0.07, 0.42, 0, 0, 0, 1.6, 0.9, 0.8)]]),
      helmet: merge([[sph(0.16, 10, 7), M4(0, 0.17, 0.08, 0, 0, 0, 1.15, 0.55, 1.4)], [box(0.26, 0.04, 0.06), M4(0, 0.17, 0.2)], [cone(0.045, 0.26, 5), M4(0.11, 0.2, -0.04, -1.3, 0, -0.3)], [cone(0.045, 0.26, 5), M4(-0.11, 0.2, -0.04, -1.3, 0, 0.3)], [cone(0.04, 0.12, 4), M4(0, 0.15, 0.38, -0.4)], ...teethU]),
      eyes: merge([[sph(0.03, 6, 5), M4(0.11, 0.15, 0.2)], [sph(0.03, 6, 5), M4(-0.11, 0.15, 0.2)]]),
      jaw: merge([[box(0.18, 0.07, 0.36), M4(0, -0.02, 0.2)], [sph(0.1, 8, 6), M4(0, -0.03, 0.03, 0, 0, 0, 1.1, 0.6, 1)]]),
      jawT: merge(teethL),
      tail: merge([...tube([V(0, 0.02, -0.15), V(0, -0.08, -0.42), V(0, -0.22, -0.68), V(0, -0.38, -0.92), V(0, -0.52, -1.12)], 0.17, 0.07, 8)]),
      tailA: merge([...tailSpikes.map(([g, m]) => [g, m]), [sph(0.14, 8, 6), M4(0, -0.56, -1.2, 0, 0, 0, 1.2, 0.9, 1.2)], [cone(0.04, 0.14, 4), M4(0.14, -0.56, -1.2, 0, 0, -1.57)], [cone(0.04, 0.14, 4), M4(-0.14, -0.56, -1.2, 0, 0, 1.57)], [cone(0.04, 0.14, 4), M4(0, -0.44, -1.22)]]),
      arm: merge([[sph(0.15, 10, 8), M4(0, 0, 0)], [cyl(0.13, 0.1, 0.3, 8), M4(0, -0.15, 0)]]),
      fore: merge([[cyl(0.11, 0.09, 0.26, 8), M4(0, -0.13, 0)], [sph(0.11, 8, 6), M4(0, -0.3, 0.02, 0, 0, 0, 1.1, 0.9, 1.15)]]),
      // mão-canhão: quatro canos de osso saindo do punho (é por eles que saem os disparos)
      foreA: merge([[cyl(0.1, 0.1, 0.1, 8), M4(0, -0.08, 0)], [cyl(0.12, 0.1, 0.06, 10), M4(0, -0.36, 0.02)],
        ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [cyl(0.04, 0.045, 0.17, 7), M4(a * 0.05, -0.45, 0.02 + b * 0.05)]),
        ...claws(2, -0.27, 0.12, 0.9)]),
      muzzle: merge([...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [cyl(0.024, 0.024, 0.02, 6), M4(a * 0.05, -0.535, 0.02 + b * 0.05)])]),
      flash: merge([[sph(0.13, 10, 6), M4(0, -0.6, 0.02, 0, 0, 0, 1, 1.6, 1)]]),
      leg: merge([[cyl(0.2, 0.14, 0.46, 9), M4(0, -0.22, 0.01)], [sph(0.2, 10, 8), M4(0, -0.03, 0, 0, 0, 0, 1, 1, 1.1)]]),
      shin: merge([[cyl(0.14, 0.11, 0.4, 8), M4(0, -0.2, 0)], [sph(0.15, 8, 6), M4(0, -0.42, 0.08, 0, 0, 0, 1.15, 0.55, 1.7)]]),
      shinA: merge([[sph(0.08, 6, 5), M4(0, -0.02, 0.08, 0, 0, 0, 1.2, 1, 0.8)], ...claws(3, -0.43, 0.27, 1.2)]),
    };
  });
  function buildSaurox(c) {
    const g = GD(), R = (c._xcSaur = {}), out = [];
    out.push(part(c, 'chest', g.torso, MAT.dino, 'torso', [[g.belly, MAT.belly]]));
    out.push(part(c, 'chest', g.shell, MAT.bone, 'shell'));
    const sk = part(c, 'head', g.skull, MAT.dino, 'skull', [[g.helmet, MAT.bone], [g.eyes, MAT.dinoEye]]); sk.scale.setScalar(1.3); out.push(sk);
    R.jaw = part(c, 'head', g.jaw, MAT.dino, 'jaw', [[g.jawT, MAT.bone]], [0, 0.04, 0.03]); R.jaw.scale.setScalar(1.3); out.push(R.jaw);
    R.tail = part(c, 'hips', g.tail, MAT.dino, 'tail', [[g.tailA, MAT.bone]]); out.push(R.tail);
    R.fl = {};
    for (const s of ['L', 'R']) {
      out.push(part(c, 'arm' + s, g.arm, MAT.dino));
      const fo = part(c, 'fore' + s, g.fore, MAT.dino, '', [[g.foreA, MAT.bone], [g.muzzle, MAT.dinoEye]]); out.push(fo);
      const fl = new T.Mesh(g.flash, MAT.muzzle); fl.visible = false; fo.add(fl); R.fl[s] = fl;
      out.push(part(c, 'leg' + s, g.leg, MAT.dino)); out.push(part(c, 'shin' + s, g.shin, MAT.dino, '', [[g.shinA, MAT.bone]]));
    }
    return out;
  }
  function tickSaurox(c, dt) {
    const R = c._xcSaur; if (!R) return; const t = G.W.time, mo = mouthK(c, dt);
    R.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.3)) * 0.05 + mo * 0.75;
    const whip = c._xcWhip > t ? 1 : 0;
    R.tail.rotation.y = Math.sin(t * 1.6) * 0.18 + whip * Math.sin(t * 30) * 0.4;
    R.tail.rotation.x = Math.sin(t * 2.1) * 0.05;
    // clarão na boca dos canos logo depois de cada disparo
    for (const s of ['L', 'R']) { const k = ((c._xcMuz && c._xcMuz[s]) || 0) - t, fl = R.fl[s]; fl.visible = k > 0; if (k > 0) fl.scale.setScalar(0.6 + k * 6 + Math.random() * 0.3); }
  }

  // mordida (Saurox e Uivo): avança até o alvo, crava os dentes e sacode
  A.xcBite = (c, p) => {
    const sc = scl(c), f = target(c, p.range || 6);
    c._xcMouth = G.W.time + (p.dash || 0.25) + 0.35;
    const reach = (p.reach || 1.0) * sc;
    const chomp = () => {
      if (!alive(c) || c.state !== 'move') return;
      const pt = c.front(reach, 1.1 * sc);
      FX.arc(c.pos, reach * 0.9, -0.6, 0.6, 1.2 * sc, { th: 0.06, life: 0.2, alpha: 0.8, color: 0xffffff, tilt: 1.2 });
      G.SFX.play('umbite', 0.8);
      let got = false;
      for (const e of foes(c)) {
        if (G.bodyDist(e, pt) > (p.rad || 1.1) * Math.max(1, sc * 0.75)) continue;
        const r = hit(c, e, { dmg: p.dmg || 24, kb: 1, stun: 0.6, up: 0 }, c.fwdV, pt);
        if (!landed(r)) continue; got = true;
        FX.flash(pt, 0xffffff, 1.2, 0.12); FX.debris(pt, 3, { speed: 4, size: 0.4, color: 0x8a2020 });
        G.W.later(0.28, () => { if (!alive(e) || !alive(c)) return; hit(c, e, { dmg: p.dmg2 || 10, kb: p.kb || 10, up: p.up || 4, stun: 0.4, slow: p.slow || 0 }, c.fwdV.clone().applyAxisAngle(G.v3(0, 1, 0), 0.6)); burst('punch', e.pos.clone().setY(e.pos.y + 1), 0.6); }, c);
      }
      if (got) say(pt.clone().setY(pt.y + 1.2), p.say || 'NHAC!');
    };
    if (f && flatD(f.pos, c.pos) > reach + 0.5) {
      faceTo(c, f.pos);
      const dir = dirTo(c.pos, f.pos), d = Math.min(flatD(f.pos, c.pos) - reach * 0.8, p.dist || 5), spd = p.spd || 20;
      c.dash = { vel: dir.clone().multiplyScalar(spd), t: Math.max(0.05, d / spd), hit: null, trail: (q) => { if (Math.random() < 0.5) FX.dust(q.pos, 1, { spread: 0.5 }); }, end: () => chomp() };
    } else G.W.later(0.06, chomp, c);
  };
  // mãos-canhão: os punhos viram canhões e disparam rajadas de energia alternando as mãos (nada sai das costas)
  const BOLTG = once(() => ({ o: merge([[sph(1, 10, 7), M4(0, 0, 0, 0, 0, 0, 0.55, 0.55, 1.5)]]), i: merge([[sph(1, 8, 6), M4(0, 0, 0.15, 0, 0, 0, 0.3, 0.3, 1.1)]]) }));
  function boltMesh(s = 1) { const g = new T.Group(), B = BOLTG(); g.add(new T.Mesh(B.o, MAT.bolt)); g.add(new T.Mesh(B.i, MAT.boltIn)); g.scale.setScalar(0.32 * s); return g; }
  // ponta dos canos da mão s ('L'/'R'), em coordenadas do mundo, e a direção para onde o cano aponta
  const muzzleOf = (c, s) => { const fo = c.rig.j['fore' + s]; const p = new T.Vector3(0, -0.62, 0.02); fo.localToWorld(p); const d = new T.Vector3(0, -1, 0).transformDirection(fo.matrixWorld); return { p, d }; };
  // disparo só visual (sobe para o céu, estoura no chão à frente): não acerta ninguém
  function visBolt(pos, vel, life, s = 1.4) {
    const g = boltMesh(s); g.position.copy(pos); const v = vel.clone(), q = new T.Vector3();
    FX.temp(g, life, (e, k, dt) => { g.position.addScaledVector(v, dt || 0.016); g.lookAt(q.copy(g.position).add(v)); });
  }
  function fireHand(c, s, o, aim) {
    const sc = scl(c), m = muzzleOf(c, s);
    (c._xcMuz || (c._xcMuz = {}))[s] = G.W.time + 0.1;
    FX.flash(m.p, 0xffd27a, 0.45 * sc, 0.06); FX.glow(m.p, low() ? 2 : 4, { color: 0xffc04a, speed: 3, size: 0.14 });
    if (o.fxOnly) { visBolt(m.p, m.d.clone().multiplyScalar(30), 0.12, Math.min(1.6, sc)); return null; }
    const sh = shot(c, m.p, Object.assign({ kind: 'missile', r: 0.3 * Math.min(1.5, sc), dmg: 7, kb: 3, up: 1, spd: 30, life: 2, stun: 0.3, spear: true }, o, aim ? { vel: aim } : {}), boltMesh(o.big || Math.min(1.6, sc)));
    return sh;
  }
  A.xcHandCannon = (c, p) => {
    const n = p.n || 8;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.09), () => {
      if (!alive(c) || c.state !== 'move') return;
      const f = target(c, 30); if (f) faceTo(c, f.pos);
      fireHand(c, i % 2 ? 'L' : 'R', { dmg: p.dmg || 6, kb: p.kb || 3, home: p.home || 1.5, spd: p.spd || 30, stun: 0.3 });
      G.SFX.play('zap', 0.35);
    }, c);
  };
  // martelada dupla: dá um passo até o alvo e desce os dois punhos juntos — quica o alvo no chão
  A.xcHammer = (c, p) => {
    const sc = scl(c), f = target(c, p.range || 7);
    const smash = () => {
      if (!alive(c) || c.state !== 'move') return;
      const pt = c.front(1.25 * sc, 0.2);
      FX.crack(pt.clone().setY(0.06), 1.6, 2); FX.dust(pt, 10, { spread: 1.2 }); FX.debris(pt.clone().setY(0.4), low() ? 3 : 6, { speed: 6 }); FX.shake(0.3); G.SFX.play('heavy', 0.9);
      let got = false;
      for (const e of foes(c)) { if (G.bodyDist(e, pt.clone().setY(0.9)) > (p.rad || 1.4) * Math.max(1, sc * 0.7)) continue; const r = hit(c, e, { dmg: p.dmg || 26, kb: p.kb || 3, up: p.up || 9, stun: 0.7, heavy: true }, c.fwdV, pt); if (landed(r)) got = true; }
      if (got) say(pt.clone().setY(pt.y + 2.4), p.say || 'POW!');
    };
    if (f && flatD(f.pos, c.pos) > 1.3 * sc + 0.4) {
      faceTo(c, f.pos);
      const d = Math.min(flatD(f.pos, c.pos) - 1.1 * sc, p.dist || 4), spd = p.spd || 16;
      c.dash = { vel: dirTo(c.pos, f.pos).multiplyScalar(spd), t: Math.max(0.05, d / spd), hit: null, trail: (q) => { if (Math.random() < 0.4) FX.dust(q.pos, 1, { spread: 0.5 }); } };
    }
    G.W.later(p.at || 0.22, smash, c);
  };
  // recuo explosivo: os canhões das mãos estouram no chão à frente e o coice joga o dinossauro para trás num arco
  A.xcRecoil = (c, p) => {
    const sc = scl(c), f = target(c, 20); if (f) faceTo(c, f.pos);
    for (const s of ['L', 'R']) fireHand(c, s, { fxOnly: true });
    const pt = c.front(2.2 * sc, 0);
    nova(c, pt, { kind: 'missile', r: p.r || 2.6, dmg: p.dmg || 14, kb: p.kb || 12, up: 4 });
    const dist = p.dist || 9, T0 = p.t || 0.55, y0 = c.pos.y, back = c.fwdV.multiplyScalar(-dist / T0), H = p.h || 2.2;
    let k = 0;
    c.inv = Math.max(c.inv, 0.25);
    c.dash = { vel: back, t: T0, noGrav: true, hit: null,
      trail: (q, dt) => { k += dt / T0; q.pos.y = y0 + Math.sin(Math.min(1, k) * PI) * H; if (Math.random() < 0.5) FX.smoke(q.pos.clone().setY(q.pos.y + 1.2 * sc), 1, { size: 0.5, spread: 0.2 }); },
      end: (q) => { q.pos.y = Math.max(0, y0); FX.dust(q.pos, 10, { spread: 1.4 }); G.SFX.play('land', 0.8); FX.shake(0.2); } };
    G.SFX.play('boom', 0.7); say(c.pos.clone().setY(c.pos.y + 3.6), 'RECUO!');
  };
  // placas blindadas: fecha as placas (dano bem menor) e quem encosta leva espinhos
  A.xcPlates = (c, p) => {
    const dur = p.dur || 3.5; c.addBuff('armor', dur, { val: p.armor || 0.55 }); if (p.reflect) c.addBuff('reflect', p.reflect);
    let acc = 0;
    c.addBuff('xcThorns', dur, { tick: (q, dt) => { if ((acc -= dt) > 0) return; acc = 0.45; for (const e of foes(q)) if (flatD(e.pos, q.pos) < (p.r || 1.7) * scl(q) * 0.75 + 0.6) { hit(q, e, { dmg: p.thorn || 6, kb: 5, stun: 0.25, minor: true }); FX.debris(e.pos.clone().setY(1), 2, { speed: 4, size: 0.3, color: 0xdcd2b0 }); } } });
    for (let i = 0; i < 3; i++) FX.ring(c.pos.clone().setY(0.4 + i * 0.9), 1.4, 1.0, 0.4, { color: 0xdcd2b0, alpha: 0.6, normal: true });
    FX.flash(c.pos.clone().setY(1.6), 0xfff0c0, 2.5, 0.2); G.SFX.play('clank', 0.9); say(c.pos.clone().setY(c.pos.y + 3.6), 'PLACAS FECHADAS');
  };
  // extinção: as duas mãos-canhão miram o céu e disparam uma salva que chove sobre todos os inimigos; fecha com o tiro duplo carregado
  A.xcExtinct = (c, p) => {
    const n = p.n || 5;
    c._xcMouth = G.W.time + 0.5; say(c.pos.clone().setY(c.pos.y + 3.8), 'EXTINÇÃO!');
    for (let i = 0; i < n; i++) G.W.later(0.15 + i * (p.gap || 0.2), () => {
      if (!alive(c) || c.state !== 'move') return;
      for (const s of ['L', 'R']) {
        const m = muzzleOf(c, s);
        // sobe do cano...
        visBolt(m.p, m.d.clone().multiplyScalar(26).add(G.v3(0, 6, 0)), 0.6, 1.4);
        (c._xcMuz || (c._xcMuz = {}))[s] = G.W.time + 0.1; FX.flash(m.p, 0xffd27a, 0.7, 0.06);
      }
      G.SFX.play('zap', 0.45);
      // ...e desce em cima de cada inimigo, com marca no chão
      for (const f of foes(c)) {
        if (flatD(f.pos, c.pos) > 26) continue;
        const pt = f.pos.clone().add(G.v3(G.rand(-1, 1), 0, G.rand(-1, 1))).setY(0); FX.marker(pt, 1.4, 0.6, 0x5a2000);
        G.W.later(0.45, () => {
          if (!alive(c)) return;
          const pos = pt.clone().add(G.v3(G.rand(-2, 2), 12, G.rand(-2, 2)));
          shot(c, pos, { kind: 'missile', r: 0.45, dmg: p.dmg || 8, kb: 5, up: 4, boom: 1.8, boomDmg: p.boomDmg || 6, life: 2, spear: true, vel: pt.clone().setY(0.3).sub(pos).normalize().multiplyScalar(30) }, boltMesh(1.8));
        }, c);
      }
    }, c);
  };
  // o tiro final: as duas mãos juntas disparam uma rajada gorda que explode no alvo
  A.xcBigShot = (c, p) => {
    const f = target(c, 30); if (f) faceTo(c, f.pos);
    const a = muzzleOf(c, 'L').p, b = muzzleOf(c, 'R').p, pos = a.lerp(b, 0.5);
    (c._xcMuz || (c._xcMuz = {})).L = c._xcMuz.R = G.W.time + 0.2;
    FX.flash(pos, 0xffe0a0, 3, 0.2); FX.shake(0.35); G.SFX.play('boom', 0.9);
    shot(c, pos, { kind: 'missile', r: 0.7, dmg: p.dmg || 30, kb: p.kb || 14, up: p.up || 6, heavy: true, spd: 26, home: 2, life: 2.5, boom: p.boom || 3.2, boomDmg: p.boomDmg || 14, spear: true }, boltMesh(3.2));
  };

  // ---------- ZUMBIDO: inseto voador, quatro asas, olhos em hastes, abdômen com ferrão ----------
  const GZ = once(() => {
    const wing = (s) => merge([[sph(1, 14, 6), M4(0.42 * s, 0.22, -0.1, 0, -0.45 * s, -0.35 * s, 0.5, 0.012, 0.14)], [sph(1, 14, 6), M4(0.34 * s, -0.02, -0.1, 0, -0.25 * s, 0.2 * s, 0.4, 0.012, 0.1)]]);
    const stalk = (s) => [[cyl(0.018, 0.024, 0.26, 6), M4(0.09 * s, 0.31, 0.07, 0.25, 0, -0.55 * s)]];
    // abdômen: elipsoide inclinado para baixo e para trás (eixo ax); listras escuras perpendiculares ao eixo
    const ax = V(0, -0.54, -0.84), AC = V(0, -0.24, -0.4), AR = 0.24, AL = 0.24 * 1.7;
    const abdStripes = []; for (const t of [-0.12, 0.06, 0.22]) { const q = AC.clone().addScaledVector(ax, t); abdStripes.push([tor(AR * 0.97 * Math.sqrt(Math.max(0.05, 1 - (t / AL) ** 2)) + 0.012, 0.028, 5, 16), M4(q.x, q.y, q.z, 2.57)]); }
    const tip = AC.clone().addScaledVector(ax, AL - 0.04);
    return {
      thorax: merge([[sph(0.2, 12, 9), M4(0, 0.07, 0, 0, 0, 0, 1.15, 1.1, 1.05)], [sph(0.12, 10, 7), M4(0, 0.28, 0, 0, 0, 0, 1.2, 0.8, 1)], [cyl(0.16, 0.12, 0.16, 10), M4(0, -0.22, 0)]]),
      wingL: wing(1), wingR: wing(-1),
      head: merge([[sph(0.13, 12, 9), M4(0, 0.1, 0.04, 0, 0, 0, 1.05, 0.9, 1.15)], [cone(0.03, 0.12, 4), M4(0.05, 0.02, 0.15, 1.9, 0, 0.3)], [cone(0.03, 0.12, 4), M4(-0.05, 0.02, 0.15, 1.9, 0, -0.3)]]),
      stalk: merge([...stalk(1), ...stalk(-1)]),
      eyes: merge([[sph(0.065, 10, 8), M4(0.165, 0.42, 0.11)], [sph(0.065, 10, 8), M4(-0.165, 0.42, 0.11)]]),
      abd: merge([[sph(AR, 14, 10), M4(AC.x, AC.y, AC.z, 1.0, 0, 0, 0.95, 1.7, 0.95)]]),
      abdD: merge([...abdStripes, [cone(0.06, 0.26, 6), M4(tip.x, tip.y, tip.z, -2.14)]]),
      arm: merge([[sph(0.065, 8, 6), M4(0, 0, 0)], [cyl(0.055, 0.045, 0.3, 7), M4(0, -0.15, 0)]]),
      fore: merge([[sph(0.05, 7, 5), M4(0, 0, 0)], [cyl(0.045, 0.035, 0.26, 7), M4(0, -0.13, 0)], [cone(0.035, 0.14, 4), M4(0.025, -0.27, 0.0, PI + 0.3)], [cone(0.035, 0.14, 4), M4(-0.025, -0.27, 0.0, PI - 0.3)]]),
      leg: merge([[sph(0.075, 8, 6), M4(0, 0, 0)], [cyl(0.07, 0.05, 0.44, 7), M4(0, -0.22, 0)]]),
      shin: merge([[sph(0.055, 7, 5), M4(0, 0, 0)], [cyl(0.05, 0.035, 0.4, 7), M4(0, -0.2, 0)], [cone(0.035, 0.16, 4), M4(0, -0.4, 0.05, 2.2)], [cone(0.03, 0.13, 4), M4(0, -0.4, -0.03, PI + 0.5)]]),
      // mandíbulas laterais
      mand: merge([[cone(0.025, 0.1, 4), M4(0.06, -0.01, 0.13, 2.1, 0, 0.5)], [cone(0.025, 0.1, 4), M4(-0.06, -0.01, 0.13, 2.1, 0, -0.5)]]),
      bug: merge([[sph(0.075, 6, 5), M4(0, 0, 0, 0, 0, 0, 0.8, 0.7, 1.5)], [sph(0.05, 6, 5), M4(0, 0.01, 0.11)]]),
      bugW: merge([[sph(1, 8, 4), M4(0.1, 0.05, -0.01, 0, 0, -0.3, 0.12, 0.008, 0.05)], [sph(1, 8, 4), M4(-0.1, 0.05, -0.01, 0, 0, 0.3, 0.12, 0.008, 0.05)]]),
    };
  });
  function buildZumbido(c) {
    const g = GZ(), R = (c._xcBug = {}), out = [];
    out.push(part(c, 'chest', g.thorax, MAT.bug, 'thorax'));
    R.wL = part(c, 'chest', g.wingL, MAT.wing, 'wing', null, [0.08, 0.22, -0.16]); R.wR = part(c, 'chest', g.wingR, MAT.wing, 'wing', null, [-0.08, 0.22, -0.16]); out.push(R.wL, R.wR);
    out.push(part(c, 'head', g.head, MAT.bug, 'head', [[g.mand, MAT.bugDark]]));
    R.stalk = part(c, 'head', g.stalk, MAT.bugDark, 'stalk', [[g.eyes, MAT.bugEye]]); out.push(R.stalk);
    R.abd = part(c, 'hips', g.abd, MAT.bugAbd, 'abd', [[g.abdD, MAT.bugDark]]); out.push(R.abd);
    for (const s of ['L', 'R']) { out.push(part(c, 'arm' + s, g.arm, MAT.bugDark)); out.push(part(c, 'fore' + s, g.fore, MAT.bugDark)); out.push(part(c, 'leg' + s, g.leg, MAT.bug)); out.push(part(c, 'shin' + s, g.shin, MAT.bugDark)); }
    return out;
  }
  function tickZumbido(c, dt) {
    const R = c._xcBug; if (!R) return; const t = G.W.time;
    const fly = !c.grounded || c.buffs.xcFly || c.dash ? 1 : 0.35;
    const w = Math.sin(t * (fly > 0.5 ? 55 : 22)) * (0.25 + 0.35 * fly);
    R.wL.rotation.set(0, 0.2, w); R.wR.rotation.set(0, -0.2, -w);
    R.stalk.rotation.set(Math.sin(t * 3.1) * 0.12, 0, Math.sin(t * 2.3) * 0.12);
    R.abd.rotation.x = Math.sin(t * 2.5) * 0.12 + (c.state === 'move' ? -0.2 : 0);
    if (fly > 0.5 && Math.random() < (low() ? 0.05 : 0.15)) FX.glow(c.pos.clone().setY(c.pos.y + 1.2), 1, { color: 0xd8f4c8, speed: 0.4, size: 0.12 });
  }
  // voo: fica no alto enquanto for o Zumbido
  A.xcFly = (c, p) => {
    const H = p.h || 2.6;
    if (c.buffs.xcFly && p.keep) { c.buffs.xcFly.t = Math.max(c.buffs.xcFly.t, p.dur || 2.5); return; }
    c.addBuff('xcFly', p.dur || 5, { tick: (f, dt, b) => {
      if (f.state === 'hit' || f.state === 'down' || f.state === 'dead' || formOf(f) !== 'zumbido') { b.t = 0; return; }
      if (!f.dash) { f.pos.y = G.damp(f.pos.y, H, 6, dt); f.vel.y = 0; f.grounded = false; }
      if (Math.random() < (low() ? 0.08 : 0.25)) FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: 0xb8e83a, speed: 0.5, size: 0.16 });
    } });
    c.vel.y = 6; c.grounded = false;
    FX.dust(c.pos.clone().setY(0), 10, { spread: 1.2 }); G.SFX.play('gust', 0.6);
  };
  // nuvem fedorenta: solta um gás verde pelo abdômen; quem fica dentro tosse (dano em pulsos, lento e mais frágil)
  const STINK = [0x8aa82a, 0x6a8a1a, 0xa8c03a, 0x5a7020];
  A.xcStink = (c, p) => {
    const R = p.r || 3.2, dur = p.dur || 3.5, at = c.pos.clone().setY(0).addScaledVector(c.fwdV, p.fwd || 0.8);
    let k = 0, acc = 0.15, puff = 0;
    FX.smoke(at.clone().setY(1), low() ? 10 : 22, { color: G.pick(STINK), spread: R * 0.5, size: 1.4, alpha: 0.5, up: 0.5 });
    G.W.add({ mesh: new T.Group(), update(dt) {
      k += dt; if (!alive(c) || k > dur) return false;
      if ((puff -= dt) <= 0) { puff = low() ? 0.18 : 0.08; const a = Math.random() * PI * 2, r = Math.sqrt(Math.random()) * R * 0.85; FX.smoke(at.clone().add(G.v3(Math.cos(a) * r, G.rand(0.3, 1.4), Math.sin(a) * r)), 1, { color: G.pick(STINK), size: 1.5, alpha: 0.4, up: 0.25, spread: 0.3, life: 1.3 }); }
      if ((acc -= dt) <= 0) {
        acc = p.tick || 0.45;
        for (const f of foes(c)) { if (flatD(f.pos, at) > R + 0.3 || f.pos.y > 3.5) continue; const r = hit(c, f, { dmg: p.dmg || 4, kb: 0, stun: 0.2, minor: true, slow: 0.6 }, dirTo(at, f.pos)); if (landed(r) && Math.random() < 0.3) say(f.pos.clone().setY(f.pos.y + 2.2), 'COF!', 'miss'); if (landed(r)) f.addBuff('omWeak', 1, {}); }
      }
      return true;
    } });
    say(c.pos.clone().setY(c.pos.y + 2.4), 'FEDOR!'); G.SFX.play('gust', 0.6);
  };
  // enxame: uma nuvem de insetos voa até cada inimigo, pica sem parar e estoura em gosma
  class XcSwarm {
    constructor(o) {
      Object.assign(this, { dur: 3, dmg: 4, n: 10, spd: 12 }, o);
      this.mesh = new T.Group(); this.bugs = [];
      const G0 = GZ().bug, GW = GZ().bugW; for (let i = 0; i < (low() ? Math.ceil(this.n * 0.6) : this.n); i++) { const b = new T.Mesh(G0, MAT.bugAbd); b.add(new T.Mesh(GW, MAT.wing)); b.scale.setScalar(1.6); b.userData.ph = Math.random() * 10; b.userData.r = G.rand(0.4, 0.9); this.mesh.add(b); this.bugs.push(b); }
      this.p = this.pos.clone(); this.mesh.position.copy(this.p); this.st = 'go'; this.k = 0; this.acc = 0.2;
    }
    update(dt) {
      const c = this.owner, f = this.tgt; this.k += dt;
      if (!alive(c)) return false;
      if (!alive(f)) { FX.glow(this.p, 6, { color: 0xb8e83a, speed: 2 }); return false; }
      const goal = f.pos.clone().setY(f.pos.y + 1.1);
      if (this.st === 'go') { const d = goal.clone().sub(this.p), L = d.length(); if (L < 0.6) { this.st = 'bite'; this.k = 0; say(goal.clone().setY(goal.y + 1.5), 'ENXAME'); } else this.p.addScaledVector(d.normalize(), Math.min(L, this.spd * dt)); if (this.k > 2.5) return false; }
      else {
        this.p.lerp(goal, Math.min(1, dt * 10));
        f.slowT = Math.max(f.slowT, 0.3);
        if ((this.acc -= dt) <= 0) { this.acc = 0.3; hit(c, f, { dmg: this.dmg, kb: 0, stun: 0.25, minor: true }); }
        if (Math.random() < 0.3) G.SFX.play('zip', 0.15);
        if (this.k > this.dur) { nova(c, f.pos.clone(), { kind: 'goo', r: 2.2, dmg: this.boom || 16, kb: 8, up: 4, slow: 2 }); return false; }
      }
      this.mesh.position.copy(this.p);
      const tm = G.W.time, spread = this.st === 'bite' ? 0.75 : 0.5;
      this.bugs.forEach((b, i) => { const ph = b.userData.ph + tm * (5 + i % 3), r = b.userData.r * spread; b.position.set(Math.sin(ph) * r, Math.sin(ph * 1.7) * r * 0.8, Math.cos(ph * 1.3) * r); b.rotation.y = ph + PI / 2; b.children[0].rotation.z = Math.sin(tm * 60 + i) * 0.6; });
      if (Math.random() < (low() ? 0.15 : 0.4)) FX.glow(this.p.clone().add(G.v3(G.rand(-0.5, 0.5), G.rand(-0.5, 0.5), G.rand(-0.5, 0.5))), 1, { color: 0xd8f070, speed: 0.6, size: 0.1 });
      return true;
    }
  }
  A.xcSwarm = (c, p) => {
    const list = foes(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 22)).slice(0, p.max || 4);
    for (const f of list) G.W.add(new XcSwarm(Object.assign({}, p, { owner: c, tgt: f, pos: c.pos.clone().setY(c.pos.y + 1.3) })));
    FX.glow(c.pos.clone().setY(c.pos.y + 1.3), low() ? 8 : 16, { color: 0xb8e83a, speed: 4 }); G.SFX.play('gust', 0.6);
    say(c.pos.clone().setY(c.pos.y + 2.6), 'ENXAME!');
  };

  // ---------- UIVO: lobisomem sônico de focinho que se abre em duas bandas, juba clara ----------
  const GU = once(() => {
    const mane = []; for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; const fr = Math.cos(a); mane.push([cone(0.075, 0.28 - fr * 0.06, 5), M4(Math.sin(a) * 0.17, 0.3 + fr * 0.02, Math.cos(a) * 0.12 - 0.02, -0.5 - Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.9)]); }
    mane.push([sph(0.16, 8, 6), M4(0, 0.16, 0.14, 0, 0, 0, 1.2, 1.0, 0.6)]);
    for (const s of [1, -1]) mane.push([cone(0.06, 0.2, 5), M4(0.33 * s, 0.3, 0, 0, 0, -1.1 * s)]);
    const half = (s) => merge([[sph(0.085, 8, 6), M4(0.04 * s, 0, 0.13, 0, 0, 0, 0.6, 0.85, 1.7)], [cone(0.03, 0.06, 4), M4(0.05 * s, -0.04, 0.2, PI)], [cone(0.03, 0.06, 4), M4(0.05 * s, -0.04, 0.12, PI)]]);
    const claws = []; for (let i = 0; i < 3; i++) claws.push([cone(0.022, 0.13, 4), M4((i - 1) * 0.04, -0.37, 0.05, PI - 0.35)]);
    return {
      torso: merge([[sph(0.22, 12, 9), M4(0, 0.06, 0, 0, 0, 0, 1.3, 1.25, 0.95)], [sph(0.12, 8, 6), M4(0.25, 0.22, 0, 0, 0, 0, 1.1, 0.9, 1.0)], [sph(0.12, 8, 6), M4(-0.25, 0.22, 0, 0, 0, 0, 1.1, 0.9, 1.0)], [cyl(0.2, 0.15, 0.26, 9), M4(0, -0.22, 0)]]),
      mane: merge(mane),
      head: merge([[sph(0.14, 12, 9), M4(0, 0.12, -0.01, 0, 0, 0, 1, 0.95, 1.05)], [cone(0.05, 0.17, 4), M4(0.09, 0.22, -0.03, -0.25, 0, -0.35)], [cone(0.05, 0.17, 4), M4(-0.09, 0.22, -0.03, -0.25, 0, 0.35)], [box(0.2, 0.035, 0.06), M4(0, 0.17, 0.11, 0.3)]]),
      eyes: merge([[sph(0.026, 6, 5), M4(0.06, 0.14, 0.125, 0, 0, 0, 1.3, 0.7, 1)], [sph(0.026, 6, 5), M4(-0.06, 0.14, 0.125, 0, 0, 0, 1.3, 0.7, 1)]]),
      throat: merge([[sph(0.06, 8, 6), M4(0, 0.07, 0.14)]]),
      jawL: half(1), jawR: half(-1),
      tail: merge([[sph(0.1, 8, 6), M4(0, -0.18, -0.38, 0.9, 0, 0, 1, 2.8, 1)], [sph(0.07, 6, 5), M4(0, -0.42, -0.6, 0.9, 0, 0, 1, 2.2, 1)]]),
      arm: merge([[sph(0.1, 8, 6), M4(0, 0, 0)], [cyl(0.085, 0.07, 0.3, 7), M4(0, -0.15, 0)]]),
      fore: merge([[cyl(0.075, 0.06, 0.26, 7), M4(0, -0.13, 0)], [sph(0.075, 8, 6), M4(0, -0.3, 0.01, 0, 0, 0, 1, 1.15, 0.8)], [cone(0.05, 0.12, 4), M4(0, -0.08, -0.07, -2.5)]]),
      claws: merge(claws),
      leg: merge([[cyl(0.11, 0.08, 0.45, 7), M4(0, -0.22, 0)]]),
      shin: merge([[cyl(0.08, 0.06, 0.4, 7), M4(0, -0.2, 0)], [sph(0.08, 8, 6), M4(0, -0.42, 0.07, 0, 0, 0, 1, 0.6, 1.6)]]),
      toes: merge([[cone(0.02, 0.09, 4), M4(0.04, -0.44, 0.19, 1.8)], [cone(0.02, 0.09, 4), M4(-0.04, -0.44, 0.19, 1.8)]]),
    };
  });
  function buildUivo(c) {
    const g = GU(), R = (c._xcWolf = {}), out = [];
    out.push(part(c, 'chest', g.torso, MAT.fur, 'torso'));
    out.push(part(c, 'chest', g.mane, MAT.mane, 'mane'));
    out.push(part(c, 'head', g.head, MAT.fur, 'head', [[g.eyes, MAT.wolfEye], [g.throat, MAT.throat]]));
    R.jL = part(c, 'head', g.jawL, MAT.fur, 'jaw', null, [0, 0.07, 0.04]); R.jR = part(c, 'head', g.jawR, MAT.fur, 'jaw', null, [0, 0.07, 0.04]); out.push(R.jL, R.jR);
    R.tail = part(c, 'hips', g.tail, MAT.fur, 'tail'); out.push(R.tail);
    for (const s of ['L', 'R']) { out.push(part(c, 'arm' + s, g.arm, MAT.fur)); out.push(part(c, 'fore' + s, g.fore, MAT.fur, '', [[g.claws, MAT.claw]])); out.push(part(c, 'leg' + s, g.leg, MAT.fur)); out.push(part(c, 'shin' + s, g.shin, MAT.fur, '', [[g.toes, MAT.claw]])); }
    return out;
  }
  function tickUivo(c, dt) {
    const R = c._xcWolf; if (!R) return; const t = G.W.time, mo = mouthK(c, dt);
    // o focinho se abre em duas bandas para os lados e um pouco para baixo
    R.jL.rotation.set(mo * 0.25, mo * 0.75 + Math.sin(t * 1.7) * 0.02, -mo * 0.35);
    R.jR.rotation.set(mo * 0.25, -mo * 0.75 - Math.sin(t * 1.7) * 0.02, mo * 0.35);
    R.tail.rotation.y = Math.sin(t * 2.2) * 0.3; R.tail.rotation.x = c.state === 'move' ? -0.3 : Math.sin(t * 1.4) * 0.08;
    if (c._xcHunt > t && Math.random() < 0.2) FX.glow(c.pos.clone().setY(c.pos.y + 0.4), 1, { color: 0x6aff8a, speed: 0.5, size: 0.14 }); // faro ligado: rastro verde nos pés
  }
  // faro do caçador: marca a presa (leva mais dano, fica lenta) e o lobo acelera
  A.xcHunt = (c, p) => {
    const f = target(c, p.range || 22);
    c._xcHunt = G.W.time + (p.dur || 5);
    c.addBuff('power', p.dur || 5, { val: p.power || 0.15 });
    say(c.pos.clone().setY(c.pos.y + 2.5), 'FARO');
    if (!f) return;
    const a = c.rig.jointPos('head'), b = f.pos.clone().setY(f.pos.y + 1.2);
    for (let i = 0; i < 8; i++) { const q = a.clone().lerp(b, i / 8); G.W.later(i * 0.03, () => FX.glow(q, 2, { color: 0x6aff8a, speed: 0.6, size: 0.14 }), c); }
    const r = hit(c, f, { dmg: p.dmg || 6, kb: 0, stun: 0.3, minor: true, slow: p.slow || 1.5 });
    if (landed(r) || r === 'hit') {
      f.addBuff('omWeak', p.weak || 5, {});
      let acc = 0; f.addBuff('xcMarked', p.weak || 5, { tick: (q, dt) => { if ((acc -= dt) <= 0) { acc = 0.4; FX.ring(q.pos.clone().setY(0.08), 0.2, 0.9, 0.35, { color: 0x6aff8a, alpha: 0.6 }); } } });
      say(f.pos.clone().setY(f.pos.y + 2.6), 'PRESA MARCADA');
    }
  };
  // galope: cai de quatro e dispara (o jogador ainda dirige); quem estiver no caminho leva um tranco uma vez
  A.xcGallop = (c, p) => {
    const dur = p.dur || 1.3, done = new Set(); let k = 0;
    c.inv = Math.max(c.inv, 0.2);
    G.W.add({ mesh: new T.Group(), update(dt) {
      k += dt; if (!alive(c) || c.state !== 'move' || k > dur) return false;
      // sem direção no controle: segue reto em frente; com direção: vira para onde corre
      const v = Math.hypot(c.vel.x, c.vel.z);
      if (v < 3 && c.rootT <= 0) c.pos.addScaledVector(c.fwdV, (p.spd || 15) * dt);
      else if (v >= 3) c.yaw += G.angDiff(c.yaw, Math.atan2(c.vel.x, c.vel.z)) * Math.min(1, dt * 14);
      if (Math.random() < 0.5) FX.dust(c.pos, 1, { spread: 0.4, size: 0.5 });
      if (Math.random() < 0.35) FX.streak(c.pos.clone().setY(c.pos.y + G.rand(0.3, 1.1)), c.fwdV.multiplyScalar(-1), 1.6, { color: 0x9ad0ff, speed: 2 });
      for (const e of foes(c)) { if (done.has(e) || G.bodyDist(e, c.pos.clone().setY(c.pos.y + 0.8)) > 1.3) continue; done.add(e); hit(c, e, { dmg: p.dmg || 12, kb: 9, up: 3, stun: 0.4 }, c.fwdV); FX.flash(e.pos.clone().setY(1), 0xffffff, 1, 0.1); k = dur; } // trombou: para (não atravessa)
      return true;
    } });
    G.SFX.play('whoosh', 0.7);
  };
  // lua cheia: a lua aparece atrás do lobo, três uivos que crescem e varrem a arena; o lobo fica mais forte
  const MOONG = keepG(new T.SphereGeometry(1, 20, 14));
  A.xcMoon = (c, p) => {
    const g = new T.Group(); const m = new T.Mesh(MOONG, MAT.moon); const h = new T.Mesh(MOONG, MAT.moonHalo); h.scale.setScalar(1.5); g.add(m); g.add(h);
    // a lua fica 'no infinito': acompanha a câmera, sempre no alto do céu à frente de quem olha
    const cam = FX.camera, cd = new T.Vector3();
    FX.temp(g, p.life || 2.6, (e, k) => {
      if (cam) { cam.getWorldDirection(cd); cd.y = 0; if (cd.lengthSq() < 1e-4) cd.set(0, 0, 1); cd.normalize(); g.position.copy(cam.position).addScaledVector(cd, 30).setY(cam.position.y + 5.6); }
      const s = 2.7 * Math.min(1, k * 6) * (k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1); g.scale.setScalar(Math.max(0.01, s));
    });
    FX.screen('rgba(150,190,255,.35)', 0.8);
    c._xcMouth = G.W.time + (p.life || 2.4);
    const waves = p.waves || [[0.5, 6, 14], [0.95, 8, 14], [1.5, 10, 30]];
    waves.forEach(([t, r, dmg], i) => G.W.later(t, () => {
      if (!alive(c)) return;
      const last = i === waves.length - 1;
      nova(c, c.pos.clone(), { kind: 'sonic', r, dmg, kb: last ? 14 : 4, up: last ? 7 : 1, stun: last ? 0.5 : 0.7, slow: 2, heavy: last });
      FX.ring(c.pos.clone().setY(0.1), 0.5, r * 1.1, 0.5, { color: 0xcfe0ff, alpha: 0.6 });
      G.SFX.play('umhowl', 1);
    }, c));
    G.W.later(waves[waves.length - 1][0] + 0.1, () => { if (!alive(c)) return; c.addBuff('power', p.pdur || 6, { val: p.power || 0.25 }); const hh = c.maxHp * (p.heal || 0.06); c.hp = Math.min(c.maxHp, c.hp + hh); FX.text(c.pos.clone().setY(c.pos.y + 3), '+' + Math.round(hh), 'heal'); say(c.pos.clone().setY(c.pos.y + 3.4), 'LUA CHEIA'); }, c);
  };

  // ---------- COURAÇA: tatu de placas amarelas e brancas; vira bola ao rolar ou se defender ----------
  const GA = once(() => {
    // carapaça em placas sobrepostas (cada uma um pouco maior que a de cima), com um friso branco na borda de cada placa
    const PL = [[0.36, 0.29], [0.18, 0.34], [0.0, 0.355], [-0.18, 0.33]];
    const plates = PL.map(([y, R]) => [sph(R, 16, 8, 0, PI * 2, 0, PI * 0.62), M4(0, y + 0.06, -0.09, 0, 0, 0, 1.3, 0.5, 1.0)]);
    const bands = PL.map(([y, R]) => [tor(R * 0.99, 0.022, 5, 24), M4(0, y + 0.06 - R * 0.5 * 0.37, -0.09, -PI / 2, 0, 0, 1.3 * 0.93, 0.93, 1)]);
    const belly = []; for (let i = 0; i < 4; i++) belly.push([box(0.3 - Math.abs(i - 1.5) * 0.04, 0.09, 0.06), M4(0, 0.22 - i * 0.13, 0.19 - Math.abs(i - 1.5) * 0.02, 0.1)]);
    const ballBands = [[tor(0.772, 0.04, 6, 36), M4(0, 0, 0)], [tor(0.772, 0.04, 6, 36), M4(0, 0, 0, PI / 2)], [tor(0.632, 0.036, 6, 30), M4(0.45, 0, 0, 0, PI / 2)], [tor(0.632, 0.036, 6, 30), M4(-0.45, 0, 0, 0, PI / 2)]];
    return {
      // casco grande que sobe atrás da cabeça como um capuz; ombreiras largas
      shell: merge([...plates, [sph(0.3, 14, 9, 0, PI * 2, 0, PI * 0.6), M4(0, 0.5, -0.2, -0.5, 0, 0, 1.25, 0.8, 0.95)],
        [sph(0.19, 10, 7), M4(0.39, 0.27, 0, 0, 0, -0.35, 1.2, 0.85, 1.15)], [sph(0.19, 10, 7), M4(-0.39, 0.27, 0, 0, 0, 0.35, 1.2, 0.85, 1.15)], [cyl(0.3, 0.26, 0.22, 12), M4(0, -0.27, -0.02)]]),
      bands: merge(bands),
      belly: merge([[sph(0.26, 12, 8), M4(0, 0.06, 0.1, 0, 0, 0, 1.1, 1.25, 0.62)], ...belly.map(([g, m]) => [g, new T.Matrix4().makeTranslation(0, 0.02, 0.04).multiply(m)])]),
      head: merge([[sph(0.13, 12, 9), M4(0, 0.08, 0.04, 0, 0, 0, 1, 0.9, 1.15)], [cone(0.07, 0.16, 8), M4(0, 0.05, 0.14, PI / 2)], [cone(0.04, 0.12, 5), M4(0.1, 0.2, -0.04, -0.3, 0, -0.4)], [cone(0.04, 0.12, 5), M4(-0.1, 0.2, -0.04, -0.3, 0, 0.4)]]),
      helm: merge([[sph(0.14, 12, 8), M4(0, 0.15, 0.0, 0, 0, 0, 1.12, 0.55, 1.25)], [box(0.05, 0.03, 0.14), M4(0, 0.2, 0.1)]]),
      eyes: merge([[sph(0.025, 6, 5), M4(0.07, 0.12, 0.14)], [sph(0.025, 6, 5), M4(-0.07, 0.12, 0.14)]]),
      arm: merge([[sph(0.11, 10, 8), M4(0, 0.01, 0, 0, 0, 0, 1.15, 0.9, 1.1)], [cyl(0.085, 0.075, 0.3, 8), M4(0, -0.15, 0)]]),
      fore: merge([[cyl(0.095, 0.08, 0.24, 8), M4(0, -0.12, 0)], [tor(0.09, 0.02, 5, 12), M4(0, -0.02, 0, PI / 2)], [tor(0.085, 0.02, 5, 12), M4(0, -0.14, 0, PI / 2)]]),
      hand: merge([[sph(0.085, 10, 8), M4(0, -0.31, 0.01, 0, 0, 0, 1.05, 1.0, 1.0)]]),
      // pernas curtas e grossas (osso encolhido por ALEG)
      leg: merge([[cyl(0.17, 0.13, 0.45, 10), M4(0, -0.22, 0)], [sph(0.17, 10, 7), M4(0, -0.02, 0)]]),
      shin: merge([[cyl(0.13, 0.115, 0.4, 10), M4(0, -0.2, 0)], [sph(0.13, 8, 6), M4(0, -0.02, 0.05, 0, 0, 0, 1, 1, 0.8)], [sph(0.15, 10, 8), M4(0, -0.42, 0.08, 0, 0, 0, 1, 0.6, 1.5)]]),
      ball: merge([[sph(0.78, 20, 14), M4(0, 0, 0)]]),
      ballB: merge(ballBands),
    };
  });
  function buildCouraca(c) {
    const g = GA(), R = (c._xcBall = {}), out = [];
    out.push(part(c, 'chest', g.shell, MAT.shell, 'body', [[g.bands, MAT.plate]]));
    out.push(part(c, 'chest', g.belly, MAT.plate, 'body'));
    out.push(part(c, 'head', g.head, MAT.skinD, 'body', [[g.helm, MAT.shell], [g.eyes, MAT.black]]));
    for (const s of ['L', 'R']) { out.push(part(c, 'arm' + s, g.arm, MAT.shell, 'body')); out.push(part(c, 'fore' + s, g.fore, MAT.plate, 'body', [[g.hand, MAT.skinD]])); out.push(part(c, 'leg' + s, g.leg, MAT.shell, 'body')); out.push(part(c, 'shin' + s, g.shin, MAT.plate, 'body')); }
    R.ball = part(c, 'root', g.ball, MAT.shell, 'ball', [[g.ballB, MAT.plate]], [0, 0.82, 0]); R.ball.visible = false; R.ball.userData.oxHidden = true; out.push(R.ball);
    R.body = out.filter((m) => m !== R.ball);
    return out;
  }
  const rolling = (c) => c._xcRollUntil > G.W.time && c.state !== 'hit' && c.state !== 'down' && c.state !== 'dead';
  function tickCouraca(c, dt) {
    const R = c._xcBall; if (!R) return;
    const on = rolling(c);
    R.ball.visible = on; for (const m of R.body) m.visible = !on;
    if (on && c._xcTopUntil > G.W.time) { R.ball.rotation.x = G.damp(R.ball.rotation.x % (PI * 2), 0.25, 10, dt); R.ball.rotation.y += dt * 28; R.ball.position.y = 0.82 + Math.sin(G.W.time * 30) * 0.03; }
    else if (on) { R.ball.position.y = 0.82; const v = c.dash ? c.dash.vel : c.vel; const sp = Math.max(c._xcSpin || 0, Math.hypot(v.x, v.z)); R.ball.rotation.x += dt * Math.max(8, sp / 0.9); }
  }
  A.xcRollOn = (c, p) => { c._xcRollUntil = Math.max(c._xcRollUntil || 0, G.W.time + (p.t || 1)); c._xcSpin = p.spin || 0; FX.dust(c.pos, 6, { spread: 0.8 }); G.SFX.play('clank', 0.5); };
  // pião: em pé como um pião, gira tão rápido que o redemoinho de poeira puxa todo mundo para perto; no fim arremessa
  A.xcTop = (c, p) => {
    const dur = p.dur || 1.4, R = p.r || 6; let k = 0, acc = 0.2, puff = 0;
    c._xcRollUntil = G.W.time + dur + 0.1; c._xcTopUntil = G.W.time + dur + 0.1;
    G.W.add({ mesh: new T.Group(), update(dt) {
      k += dt; if (!alive(c) || c.state === 'hit' || c.state === 'down') { c._xcTopUntil = 0; return false; }
      if (k > dur) {
        c._xcTopUntil = 0; c._xcRollUntil = G.W.time + 0.12;
        nova(c, c.pos.clone(), { kind: 'ball', r: 2.6, dmg: p.final || 14, kb: 14, up: 4, stun: 0.4 }); say(c.pos.clone().setY(c.pos.y + 2.6), 'PIÃO!');
        return false;
      }
      if ((puff -= dt) <= 0) { puff = low() ? 0.12 : 0.05; const a = k * 14 + Math.random(), r = G.rand(1, R * 0.8); FX.dust(c.pos.clone().add(G.v3(Math.cos(a) * r, 0, Math.sin(a) * r)), 1, { spread: 0.3, size: 0.7 }); }
      if (Math.random() < 0.3) FX.ring(c.pos.clone().setY(0.1), R * 0.9, 0.8, 0.35, { color: 0xf2c41a, alpha: 0.35 });
      for (const f of foes(c)) {
        const d = flatD(f.pos, c.pos); if (d > R || f.pos.y > 3) continue;
        if (d > 1.2 && f.state !== 'down') { const pv = dirTo(f.pos, c.pos).multiplyScalar(Math.min(d - 1.1, (p.pull || 6) * dt)); f.pos.add(pv); }
        f.slowT = Math.max(f.slowT, 0.25);
      }
      if ((acc -= dt) <= 0) { acc = 0.3; for (const f of foes(c)) if (flatD(f.pos, c.pos) < 1.9 && f.pos.y < 3) hit(c, f, { dmg: p.dmg || 4, kb: 0, stun: 0.3, minor: true }); }
      return true;
    } });
    G.SFX.play('rumble', 0.7);
  };
  // canhonaço: gira no lugar acumulando força e sai disparado como uma bala de canhão
  A.xcCannon = (c, p) => {
    const wind = p.wind || 0.4; c._xcRollUntil = G.W.time + wind + 1.0; c._xcSpin = 30;
    let k = 0; const g = new T.Group(); FX.temp(g, wind, () => { if (k++ % 2 === 0) { FX.dust(c.pos, 2, { spread: 0.6 }); FX.ring(c.pos.clone().setY(0.1), 0.3, 1.4, 0.2, { color: 0xf2c41a, alpha: 0.6 }); } });
    G.SFX.play('rumble', 0.6);
    G.W.later(wind, () => {
      if (!alive(c) || c.state !== 'move') return;
      FX.flash(c.pos.clone().setY(1), 0xffe27a, 2.2, 0.15); G.SFX.play('boom', 0.5); say(c.pos.clone().setY(c.pos.y + 2.6), 'CANHONAÇO');
      A.oDash(c, { kind: 'ball', to: 'target', dist: p.dist || 14, spd: p.spd || 34, dmg: p.dmg || 28, kb: p.kb || 16, up: p.up || 5, heavy: true, r: 1.6, ball: true,
        endNova: { kind: 'ball', r: 2.2, dmg: p.boom || 12, kb: 8, up: 3 }, onEnd: (f) => { f._xcRollUntil = G.W.time + 0.3; } });
    }, c);
  };
  // fliperama: quica entre os inimigos como uma bola de fliperama e termina com uma pancada no chão
  A.xcPinball = (c, p) => {
    let n = p.n || 6;
    c._xcRollUntil = G.W.time + 6; c._xcSpin = 20;
    const go = () => {
      if (!alive(c) || c.state !== 'move') { c._xcRollUntil = 0; return; }
      if (n-- <= 0) {
        // última bola: sobe, pega impulso e cai em cheio no alvo
        A.oDash(c, { kind: 'ball', to: 'target', dist: p.dist || 9, spd: 26, lift: 2.2, dmg: p.final || 24, kb: 15, up: 7, heavy: true, r: 1.7, ball: true,
          onEnd: (f) => { f._xcRollUntil = G.W.time + 0.2; FX.flash(f.pos.clone().setY(1), 0xffe23a, 3, 0.2); FX.shake(0.35); say(f.pos.clone().setY(f.pos.y + 2.8), 'TILT!'); } });
        return;
      }
      A.oDash(c, { kind: 'ball', to: 'behind', dist: p.dist || 9, spd: p.spd || 30, dmg: p.dmg || 12, kb: 8, up: 3, r: 1.6, ball: true, back: 0,
        onEnd: (f) => {
          const cols = [0xff3a8a, 0x3ad8ff, 0xffe23a, 0x6aff6a]; const col = cols[n % cols.length];
          FX.flash(f.pos.clone().setY(1), col, 2, 0.15); FX.ring(f.pos.clone().setY(0.1), 0.3, 2.2, 0.3, { color: col, alpha: 0.8 }); G.SFX.play('boing', 0.6);
          say(f.pos.clone().setY(f.pos.y + 2.2), ['PING', 'PONG', 'BOING', 'TUM'][n % 4]);
          go();
        } });
    };
    go();
  };

  // =====================================================================================
  // GOLPES
  // =====================================================================================
  // animação: [0, base] → pose → segura → volta
  const W = (S) => (pose, t1, t2, e = 'snap') => [[0, S], [0.1, pose, e], [t1, pose], [t2, S, 'sine']];
  const W2 = (S) => (p1, p2, t1, t2, t3) => [[0, S], [0.12, p1, 'io'], [t1, p2, 'snap'], [t2, p2], [t3, S, 'sine']];
  const mv = (id, n, type, cost, cd, r, d, a, ev, x) => Object.assign({ id, n, type, cost, cd, r, d, a, ev }, type === 'sup' ? { sup: true, sa: true } : {}, x || {});

  // ---------------- RESSOA (23) ----------------
  {
    const S = 'xcRessoaStance', w = W(S), w2 = W2(S);
    G.OmniReg.add({ key: 'ressoa', n: 'RESSOA', code: '23', icon: '🔊', s: 0.72, armor: 0, spd: 1.1, dur: 25, glow: 0xffffff, hideBen: true, stance: S,
      build: buildRessoa, tick: (c, dt) => tickRessoa(c, dt), onEnter: (c) => legScale(c, RLEG), onExit: (c) => legScale(c, 1),
      moves: [
        mv('ox231', 'Grito Sônico', 'atk', 7, 2.5, [0, 8], 'Grita pelo alto-falante do peito: duas ondas sônicas em cone que empurram e atordoam.', w('xcScream', 0.6, 0.78),
          [[0.12, 'xcMouth', { t: 0.5 }], [0.15, 'oCone', { kind: 'sonic', len: 8, ang: 0.5, n: 2, gap: 0.16, dmg: 10, kb: 6, stun: 0.45 }]]),
        mv('ox232', 'Clones Ressoantes', 'atk', 11, 5, [0, 14], 'Se divide: dois clones correm até o alvo e socam sem parar por 3s.', w('xcSplit', 0.45, 0.6),
          [[0.14, 'xcClones', { mode: 'rush', n: 2, dmg: 6, kb: 3, life: 3, say: 'DIVIDIR!' }]]),
        mv('ox233', 'Coro de Clones', 'ctl', 10, 6, [0, 16], 'Três clones surgem em volta do alvo e gritam juntos: atordoa e deixa lento.', w('xcConduct', 0.7, 0.85),
          [[0.14, 'xcClones', { mode: 'ring', n: 3, r: 2.3, dmg: 7, kb: 2, stun: 0.6, slow: 1.5, pulses: 1, life: 0.2, stagger: 0.06 }]]),
        mv('ox234', 'Troca de Lugar', 'mob', 6, 3.5, [0, 18], 'Um clone dispara até perto do alvo e os dois trocam de lugar num estalo sônico: o Ressoa aparece lá (atordoando quem estiver perto) e o clone fica para trás como isca.', [[0, S], [0.1, 'xcSplit', 'snap'], [0.3, 'xcSplit'], [0.45, 'xcConduct', 'snap'], [0.7, 'xcConduct'], [0.85, S, 'sine']],
          [[0.12, 'xcSwap', { dist: 11, runT: 0.32, dmg: 10, r: 2.2, decoy: 1.0 }]]),
        mv('ox235', 'Muralha de Clones', 'def', 7, 6, [0, 30], 'Três clones de braços dados viram uma muralha à frente (bloqueia golpes e tiros) e empurram quem está perto.', w('xcSplit', 0.5, 0.65),
          [[0.15, 'xcCloneWall', { dist: 1.7, w: 3.0, hp: 200, life: 4, dmg: 8, kb: 11 }]]),
        mv('ox236', 'Ressonância', 'ctl', 9, 5.5, [0, 4], 'Vibra numa frequência que fica dentro de quem é atingido: dano em pulsos e lentidão por 3s.', w('xcChestBlast', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.45 }], [0.16, 'xcResonance', { r: 4, dmg: 10, kb: 4, dur: 3, tick: 4 }]]),
        mv('ox237', 'Pilha de Clones', 'atk', 9, 4, [0, 12], 'Três clones pulam do Ressoa num arco, um atrás do outro, e caem em cima do alvo; o último prende no chão.', [[0, S], [0.1, 'xcSplit', 'snap'], [0.3, 'xcConduct', 'io'], [0.9, 'xcConduct'], [1.05, S, 'sine']],
          [[0.14, 'xcClones', { mode: 'drop', n: 3, stagger: 0.18, dmg: 10, root: 0.8, airT: 0.55 }]]),
        mv('ox238', 'Uníssono', 'sup', 60, 20, [0, 18], 'SUPREMA: seis clones cercam o alvo e gritam em uníssono três vezes; o último grito arremessa longe.', [[0, S], [0.12, 'xcSplit', 'snap'], [0.4, 'xcSplit'], [0.55, 'xcConduct', 'snap'], [1.6, 'xcConduct'], [1.8, S, 'sine']],
          [[0.15, 'xcClones', { mode: 'ring', n: 6, r: 2.5, dmg: 13, kb: 1, stun: 0.6, pulses: 3, gap: 0.38, life: 0.2, stagger: 0.04, areaHit: 3, lastP: { dmg: 34, kb: 15, up: 8, heavy: true }, say: 'UNÍSSONO!' }], [0.5, 'xcMouth', { t: 1.2 }]]),
      ] });
  }

  // ---------------- RESSOA SUPREMO (24) ----------------
  {
    const S = 'xcSupStance', w = W(S), w2 = W2(S);
    G.OmniReg.add({ key: 'ressoaSup', n: 'RESSOA SUPREMO', code: '24', icon: '📢', s: 1.1, armor: 0.12, spd: 1.0, dur: 15, glow: GREEN, hideBen: true, stance: S,
      build: buildSup, tick: (c, dt) => tickSup(c, dt),
      moves: [
        mv('ox241', 'Discos Sônicos', 'atk', 9, 3, [2, 18], 'Arremessa três discos-alto-falante teleguiados em leque.', w2('xcDiscLoad', 'xcDiscThrow', 0.28, 0.45, 0.62),
          [[0.28, 'xcDiscShot', { n: 3, spread: 0.24, dmg: 10, kb: 5, spd: 22, home: 2 }]]),
        mv('ox242', 'Cúpula de Som', 'def', 7, 6, [0, 30], 'Uma cúpula sônica: absorve 130 de dano por 4s, rebate projéteis e empurra quem está perto.', w('aArmsUp', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.4 }], [0.16, 'xcDome', { shield: 130, dur: 4, reflect: 1.5, r: 3, dmg: 8, kb: 12 }]]),
        mv('ox243', 'Rajada Amplificada', 'atk', 11, 4.5, [0, 18], 'O alto-falante do peito dispara um raio sônico enorme que atravessa todos.', [[0, S], [0.12, 'fCharge', 'io'], [0.35, 'xcChestBlast', 'snap'], [0.7, 'xcChestBlast'], [0.85, S, 'sine']],
          [[0.3, 'xcMouth', { t: 0.5 }], [0.36, 'oBeam', { kind: 'sonic', hand: 'C', len: 18, w: 0.95, dmg: 30, kb: 12, up: 2 }]]),
        mv('ox244', 'Disco Prisão', 'ctl', 10, 6, [2, 18], 'Um disco gruda no alvo e outros giram em volta: preso e vibrando por 2s, depois estoura.', w2('xcDiscLoad', 'xcDiscThrow', 0.28, 0.45, 0.62),
          [[0.28, 'xcDiscCage', { dur: 2, tick: 4, dmg: 18 }]]),
        mv('ox245', 'Eco Supremo', 'ctl', 9, 5, [0, 16], 'Uma onda em volta de si que ecoa duas vezes onde o alvo estava, atordoando de novo.', w('xcChestBlast', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.4 }], [0.16, 'xcEco', { r: 3.5, dmg: 12, n: 2, gap: 0.35, r2: 2.6, dmg2: 10 }]]),
        mv('ox246', 'Disco Âncora', 'mob', 5, 3, [0, 18], 'Arremessa um disco que crava no chão perto do alvo e se puxa até ele pelo cabo sônico, atropelando quem estiver no caminho.', [[0, S], [0.1, 'xcDiscLoad', 'io'], [0.26, 'xcDiscThrow', 'snap'], [0.48, 'xcPull', 'io'], [0.95, 'xcPull'], [1.1, S, 'sine']],
          [[0.26, 'xcAnchor', { dist: 12, fly: 0.22, spd: 30, dmg: 8, dmg2: 10, r: 2.2 }]], { noLock: true }),
        mv('ox247', 'Quebra-Escudo', 'atk', 8, 4, [0, 14], 'Uma frequência que estilhaça escudos e armaduras, não pode ser bloqueada e deixa o alvo vulnerável (+20% de dano) por 4s.', w('aPalmR', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.35 }], [0.18, 'xcShieldBreak', { range: 14, dmg: 18, kb: 6, weak: 4 }]]),
        mv('ox248', 'Orquestra Final', 'sup', 60, 20, [0, 22], 'SUPREMA: seis discos giram em volta e tocam juntos — quatro rajadas em todos os inimigos e um acorde final explosivo.', [[0, S], [0.12, 'aArmsUp', 'io'], [0.4, 'oCosmic', 'io'], [2.1, 'oCosmic'], [2.3, 'xcChestBlast', 'snap'], [2.6, S, 'sine']],
          [[0.2, 'xcOrchestra', { dmg: 8, final: 32, r: 4.2, life: 2.2 }], [0.3, 'xcMouth', { t: 2 }]]),
      ] });
  }

  // ---------------- SAUROX SUPREMO (25) ----------------
  {
    const S = 'xcSauroxStance', w = W(S), w2 = W2(S);
    G.OmniReg.add({ key: 'saurox', n: 'SAUROX SUPREMO', code: '25', icon: '🦖', s: 1.9, armor: 0.3, spd: 0.85, dur: 15, glow: 0xdcd2b0, hideBen: true, stance: S,
      build: buildSaurox, tick: (c, dt) => tickSaurox(c, dt),
      moves: [
        mv('ox251', 'Martelada Dupla', 'atk', 8, 3, [0, 6], 'Junta os dois punhos acima da cabeça, dá um passo e desce com tudo: o alvo quica no chão.', [[0, S], [0.14, 'xcHammerUp', 'io'], [0.36, 'xcHammerUp'], [0.46, 'xcHammerDown', 'snap'], [0.75, 'xcHammerDown'], [0.92, S, 'sine']],
          [[0.15, 'xcMouth', { t: 0.3 }], [0.2, 'xcHammer', { range: 7, dist: 4, spd: 16, at: 0.26, dmg: 26, kb: 3, up: 9, rad: 1.5 }]], { noLock: true }),
        mv('ox252', 'Rabo-Martelo', 'atk', 9, 3.5, [0, 5], 'Gira o corpo inteiro: a cauda-martelo varre tudo em volta.', [[0, S], [0.12, 'xcTailSpin', 'io'], [0.55, 'xcTailSpin'], [0.75, S, 'sine']],
          [[0.15, 'xcMouth', { t: 0.2 }], [0.36, 'oNova', { kind: 'punch', r: 4.2, dmg: 26, kb: 14, up: 4 }]], { spin: [[0.12, 0.55, 1]], noLock: true }),
        mv('ox253', 'Recuo Explosivo', 'mob', 6, 3, [0, 12], 'Atira com as duas mãos-canhão no chão à frente: a explosão acerta quem estiver ali e o coice joga o Saurox para trás num arco.', [[0, S], [0.1, 'xcRecoil', 'snap'], [0.24, 'xcRecoil'], [0.34, 'aLeap', 'out'], [0.72, 'aLeap'], [0.9, S, 'sine']],
          [[0.22, 'xcRecoil', { dist: 9, t: 0.55, h: 2.2, r: 2.6, dmg: 14, kb: 12 }]], { noLock: true }),
        mv('ox254', 'Rugido Primitivo', 'ctl', 9, 5, [0, 11], 'Um rugido que treme o chão: atordoa por 1s e deixa lento quem está à frente.', w('xcRoar', 0.75, 0.9),
          [[0.12, 'xcMouth', { t: 0.7 }], [0.16, 'oCone', { kind: 'sonic', len: 11, ang: 0.75, dmg: 12, kb: 7, stun: 1.0, slow: 2.5 }]]),
        mv('ox255', 'Pisão Sísmico', 'ctl', 10, 5, [0, 6], 'Ergue a perna e pisa: tremor enorme que joga todos para cima e um anel de rochas.', [[0, S], [0.14, 'xcStompUp', 'io'], [0.42, 'xcStompDown', 'snap'], [0.7, 'xcStompDown'], [0.88, S, 'sine']],
          [[0.42, 'oNova', { kind: 'quake', r: 5.5, dmg: 24, kb: 6, up: 9 }], [0.44, 'oSpikes', { mat: 'rock', ring: true, n: 12, rad: 3.6, w: 1.0, h: 1.5, dmg: 6, up: 4 }]]),
        mv('ox256', 'Mãos-Canhão', 'atk', 9, 3.5, [3, 20], 'Os punhos viram canhões: estica os dois braços e dispara oito rajadas de energia, alternando as mãos.', [[0, S], [0.12, 'xcCannonAim', 'io'], [0.22, 'xcCannonR', 'snap'], [0.31, 'xcCannonL', 'snap'], [0.4, 'xcCannonR', 'snap'], [0.49, 'xcCannonL', 'snap'], [0.58, 'xcCannonR', 'snap'], [0.67, 'xcCannonL', 'snap'], [0.76, 'xcCannonR', 'snap'], [0.85, 'xcCannonL', 'snap'], [0.95, 'xcCannonAim', 'io'], [1.1, S, 'sine']],
          [[0.2, 'xcHandCannon', { n: 8, gap: 0.09, dmg: 6, kb: 3, spd: 30, home: 1.5 }]]),
        mv('ox257', 'Placas Blindadas', 'def', 7, 7, [0, 30], 'Fecha as placas: recebe bem menos dano por 3,5s e quem encosta leva espinhos.', w('eCrossGuard', 0.55, 0.7),
          [[0.16, 'xcPlates', { dur: 3.5, armor: 0.55, reflect: 1, thorn: 6 }]]),
        mv('ox258', 'Extinção', 'sup', 60, 20, [0, 26], 'SUPREMA: ergue as duas mãos-canhão e dispara uma salva para o céu que chove sobre todos os inimigos; fecha com um tiro duplo carregado que explode no alvo.', [[0, S], [0.12, 'xcRoar', 'io'], [0.3, 'xcCannonUp', 'io'], [1.35, 'xcCannonUp'], [1.55, 'xcCannonAim', 'io'], [1.75, 'xcCannonAim'], [1.85, 'xcChestBlast', 'snap'], [2.15, 'xcCannonAim', 'io'], [2.35, S, 'sine']],
          [[0.1, 'xcMouth', { t: 0.4 }], [0.35, 'xcExtinct', { n: 5, gap: 0.2, dmg: 8, boomDmg: 6 }], [1.8, 'xcBigShot', { dmg: 30, kb: 14, up: 6, boom: 3.2, boomDmg: 14 }]]),
      ] });
  }

  // ---------------- ZUMBIDO (26) ----------------
  {
    const S = 'xcBugStance', w = W(S), w2 = W2(S);
    G.OmniReg.add({ key: 'zumbido', n: 'ZUMBIDO', code: '26', icon: '🪲', s: 0.92, armor: 0, spd: 1.15, dur: 25, glow: 0xb8e83a, hideBen: true, stance: S,
      build: buildZumbido, tick: (c, dt) => tickZumbido(c, dt),
      moves: [
        mv('ox261', 'Rajada de Gosma', 'ctl', 7, 3.5, [2, 16], 'Cospe gosma pelos olhos: duas bolas grudentas que prendem e deixam lento.', w('xcSpit', 0.5, 0.65),
          [[0.16, 'oShot', { kind: 'goo', from: 'chest', n: 2, gap: 0.14, spd: 22, size: 0.34, dmg: 9, kb: 2, slow: 2.5, root: 0.7 }]]),
        mv('ox262', 'Ferrão Mergulho', 'atk', 8, 3, [0, 12], 'Mergulha voando e crava o ferrão: o alvo fica lento.', w('dashDive', 0.6, 0.75),
          [[0.15, 'oDash', { kind: 'bug', to: 'target', dist: 10, spd: 22, lift: 1.4, dmg: 22, kb: 7, slow: 1.8 }]], { noLock: true }),
        mv('ox263', 'Voo Prolongado', 'mob', 6, 7, [0, 30], 'Levanta voo e fica no ar por 5s, por cima dos golpes do chão.', w('xcWings', 0.5, 0.65),
          [[0.15, 'xcFly', { dur: 5, h: 2.6 }]]),
        mv('ox264', 'Bombardeio Aéreo', 'atk', 10, 4.5, [0, 16], 'Sobe voando e larga cinco bombas de gosma em cima do alvo.', w('oFly', 1.1, 1.25),
          [[0.15, 'xcFly', { dur: 2.5, keep: true }], [0.4, 'oBomb', { n: 5, gap: 0.14, dmg: 9, boom: 1.6, boomDmg: 8 }]]),
        mv('ox265', 'Ventania das Asas', 'def', 6, 5, [0, 9], 'Bate as quatro asas de uma vez: a ventania empurra todos para longe e rebate projéteis por 1s.', w('xcWings', 0.55, 0.7),
          [[0.15, 'oCone', { kind: 'wind', len: 8, ang: 1.0, n: 2, gap: 0.18, dmg: 6, kb: 12, slow: 1.2 }], [0.15, 'oBuff', { kind: 'wind', reflect: 1, inv: 0.25 }]]),
        mv('ox266', 'Nuvem Fedorenta', 'atk', 8, 4, [0, 6], 'Vira o abdômen para a frente e solta um gás fedorento: quem fica na nuvem tosse (dano em pulsos), fica lento e mais frágil.', [[0, S], [0.12, 'xcStink', 'io'], [0.6, 'xcStink'], [0.8, S, 'sine']],
          [[0.2, 'xcStink', { r: 3.2, dur: 3.5, dmg: 4, tick: 0.45, fwd: 1.2 }]]),
        mv('ox267', 'Chuva de Gosma', 'ctl', 9, 5, [0, 16], 'Uma poça de gosma no alvo prende quem pisar, e bolhas caem do alto.', w('aArmsUp', 0.5, 0.65),
          [[0.16, 'oZone', { kind: 'goo', at: 'target', r: 2.8, dur: 4, tick: 0.5, dmg: 3, slow: true }], [0.26, 'oShot', { kind: 'goo', from: 'above', n: 3, gap: 0.12, spd: 18, size: 0.28, dmg: 8, slow: 2 }]]),
        mv('ox268', 'Enxame', 'sup', 58, 20, [0, 22], 'SUPREMA: solta um enxame de insetos que voa até cada inimigo, pica sem parar por 3s e estoura em gosma.', [[0, S], [0.12, 'xcWings', 'io'], [0.3, 'xcSpit', 'snap'], [1.0, 'xcSpit'], [1.2, S, 'sine']],
          [[0.3, 'xcSwarm', { dur: 3, dmg: 5, n: 12, boom: 18 }]]),
      ] });
  }

  // ---------------- UIVO (27) ----------------
  {
    const S = 'xcWolfStance', w = W(S), w2 = W2(S);
    G.OmniReg.add({ key: 'uivo', n: 'UIVO', code: '27', icon: '🐺', s: 1.15, armor: 0.05, spd: 1.15, dur: 25, glow: 0x9ad0ff, hideBen: true, stance: S,
      build: buildUivo, tick: (c, dt) => tickUivo(c, dt),
      moves: [
        mv('ox271', 'Uivo Sônico', 'ctl', 9, 4.5, [0, 9], 'O focinho se abre e uiva três vezes: ondas em cone que atordoam e deixam lento.', w('xcHowl', 0.7, 0.85),
          [[0.12, 'xcMouth', { t: 0.65 }], [0.16, 'oCone', { kind: 'sonic', len: 9, ang: 0.65, n: 3, gap: 0.15, dmg: 7, kb: 3, stun: 0.5, slow: 2 }]]),
        mv('ox272', 'Grito Focado', 'atk', 9, 3.5, [0, 16], 'Um grito sônico concentrado atravessa todos em linha.', w('xcScream', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.45 }], [0.18, 'oBeam', { kind: 'sonic', hand: 'C', len: 16, w: 0.65, dmg: 26, kb: 10 }]]),
        mv('ox273', 'Garras', 'atk', 7, 2.5, [0, 8], 'Salta no alvo e rasga três vezes com as garras.', [[0, S], [0.1, 'xcClawUp', 'snap'], [0.32, 'xcClawDown', 'snap'], [0.44, 'xcClawUp', 'snap'], [0.56, 'xcClawDown', 'snap'], [0.8, S, 'sine']],
          [[0.12, 'oDash', { kind: 'claw', to: 'target', dist: 6, spd: 26 }], [0.32, 'oMelee', { kind: 'claw', n: 3, gap: 0.12, dmg: 9, kb: 2, reach: 1.2, rad: 1.2, lastKb: 9, lastDmg: 13 }]], { noLock: true }),
        mv('ox274', 'Eco Ensurdecedor', 'def', 7, 6, [0, 5], 'Um uivo em volta de si empurra todos e rebate projéteis por 1s.', w('xcHowl', 0.5, 0.65),
          [[0.12, 'xcMouth', { t: 0.4 }], [0.16, 'oNova', { kind: 'sonic', r: 4.5, dmg: 10, kb: 14 }], [0.16, 'oBuff', { kind: 'sonic', reflect: 1 }]]),
        mv('ox275', 'Galope Selvagem', 'mob', 5, 3, [0, 30], 'Cai de quatro patas e dispara em galope (dá para dirigir): bem mais rápido, desvia no começo e derruba quem estiver no caminho.', [[0, S], [0.1, 'xcGallopB', 'io'], [0.25, 'xcGallopA', 'io'], [0.4, 'xcGallopB', 'io'], [0.55, 'xcGallopA', 'io'], [0.7, 'xcGallopB', 'io'], [0.85, 'xcGallopA', 'io'], [1.0, 'xcGallopB', 'io'], [1.15, 'xcGallopA', 'io'], [1.3, 'xcGallopB', 'io'], [1.5, S, 'sine']],
          [[0.08, 'xcGallop', { dur: 1.35, spd: 15, dmg: 12 }]], { noLock: true, mob: 2.1 }),
        mv('ox276', 'Faro do Caçador', 'ctl', 7, 7, [0, 22], 'Fareja a presa: ela fica marcada (+20% de dano recebido e lenta) e o lobo fica 15% mais forte por 5s.', w('xcSniff', 0.6, 0.75),
          [[0.2, 'xcHunt', { range: 22, dur: 5, power: 0.15, weak: 5, slow: 1.5, dmg: 6 }]]),
        mv('ox277', 'Mordida', 'atk', 9, 3.5, [0, 6], 'Pula no pescoço do alvo e morde com o focinho aberto; sacode e joga longe.', w2('xcBiteLoad', 'xcBite', 0.26, 0.5, 0.66),
          [[0.24, 'xcBite', { range: 7, reach: 1.0, rad: 1.1, dmg: 22, dmg2: 9, kb: 10, up: 3, dist: 5.5, spd: 24, slow: 1.5, say: 'MORDIDA!' }]], { noLock: true }),
        mv('ox278', 'Uivo da Lua Cheia', 'sup', 60, 20, [0, 10], 'SUPREMA: a lua cheia surge atrás do lobo e ele uiva três vezes, cada onda maior; depois fica 25% mais forte e se cura um pouco.', [[0, S], [0.14, 'xcSniff', 'io'], [0.45, 'xcHowl', 'snap'], [1.75, 'xcHowl'], [2.0, S, 'sine']],
          [[0.1, 'xcMoon', { life: 2.6, power: 0.25, pdur: 6, heal: 0.06 }]]),
      ] });
  }

  // ---------------- COURAÇA (28) ----------------
  {
    const S = 'xcShellStance', w = W(S), w2 = W2(S);
    const ball = (t) => [[0, S], [0.1, 'tuck', 'io'], [t - 0.15, 'tuck'], [t, S, 'sine']];
    G.OmniReg.add({ key: 'couraca', n: 'COURAÇA', code: '28', icon: '🛡️', s: 1.2, armor: 0.2, spd: 0.95, dur: 25, glow: 0xf2c41a, hideBen: true, stance: S,
      build: buildCouraca, tick: (c, dt) => tickCouraca(c, dt),
      onEnter: (c) => { c._xcRollUntil = 0; c._xcTopUntil = 0; legScale(c, ALEG); }, onExit: (c) => { c._xcRollUntil = 0; c._xcTopUntil = 0; legScale(c, 1); },
      moves: [
        mv('ox281', 'Rolada', 'mob', 5, 2.5, [0, 14], 'Se fecha numa bola e atravessa o alvo rolando.', ball(0.85),
          [[0.12, 'xcRollOn', { t: 0.7 }], [0.14, 'oDash', { kind: 'ball', to: 'behind', dist: 11, spd: 22, dmg: 18, kb: 10, up: 3, ball: true, r: 1.5, inv: 0.2 }]], { noLock: true }),
        mv('ox282', 'Ricochete', 'atk', 11, 5, [0, 14], 'Rola e quica entre os inimigos três vezes.', ball(1.9),
          [[0.12, 'xcRollOn', { t: 1.75 }], [0.14, 'oBounce', { kind: 'ball', n: 3, dist: 9, spd: 24, dmg: 15, kb: 8, up: 3, r: 1.5 }]], { noLock: true }),
        mv('ox283', 'Casca Blindada', 'def', 5, 5, [0, 30], 'Fecha a casca: recebe só 25% do dano por 1,5s.', ball(1.0),
          [[0.12, 'xcRollOn', { t: 1.5, spin: 0.01 }], [0.12, 'oBuff', { kind: 'ball', dur: 1.5 }], [0.12, 'xcArmor', { val: 0.75, dur: 1.5, text: 'CASCA FECHADA' }]]),
        mv('ox284', 'Pião', 'ctl', 10, 5, [0, 8], 'Fica em pé como um pião e gira tão rápido que o redemoinho puxa todos num raio de 6 m para perto, batendo em quem encosta; no fim arremessa.', ball(1.75),
          [[0.12, 'xcTop', { dur: 1.4, r: 6, pull: 6, dmg: 4, final: 14 }]]),
        mv('ox285', 'Bumerangue', 'atk', 9, 4, [0, 14], 'Rola através de todos e volta como um bumerangue.', ball(1.7),
          [[0.12, 'xcRollOn', { t: 1.55 }], [0.14, 'oDash', { kind: 'ball', to: 'behind', dist: 11, spd: 22, dmg: 16, kb: 6, up: 2, ball: true, r: 1.5, back: 1 }]], { noLock: true }),
        mv('ox286', 'Casca Rebatedora', 'ctl', 7, 6, [0, 4], 'Gira fechado na casca: empurra quem está perto, rebate tiros e recebe metade do dano por 1,6s.', ball(1.0),
          [[0.12, 'xcRollOn', { t: 1.6, spin: 25 }], [0.12, 'oBuff', { kind: 'ball', reflect: 1.6 }], [0.12, 'xcArmor', { val: 0.5, dur: 1.6 }], [0.16, 'oNova', { kind: 'punch', r: 2.8, dmg: 12, kb: 13, up: 2 }]]),
        mv('ox287', 'Canhonaço', 'atk', 10, 4, [3, 16], 'Gira no lugar acumulando força e sai disparado como bala de canhão; explode no impacto.', ball(1.35),
          [[0.12, 'xcCannon', { wind: 0.4, dist: 14, spd: 34, dmg: 26, kb: 16, up: 5, boom: 12 }]], { noLock: true }),
        mv('ox288', 'Fliperama', 'sup', 58, 20, [0, 16], 'SUPREMA: quica seis vezes entre os inimigos como bola de fliperama e termina com uma última bola que sobe e cai em cheio no alvo.', ball(3.4),
          [[0.12, 'xcPinball', { n: 6, dist: 9, spd: 30, dmg: 10, final: 24, r: 4.5 }]], { noLock: true }),
      ] });
  }
  // armadura simples (o golpe defensivo da Couraça): dano recebido reduzido
  A.xcArmor = (c, p) => { c.addBuff('armor', p.dur || 1.5, { val: p.val || 0.5 }); if (p.text) say(c.pos.clone().setY(c.pos.y + 2.4), p.text); FX.flash(c.pos.clone().setY(1), 0xf2c41a, 1.6, 0.15); };
})();
