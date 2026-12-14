// ÁGUA (rework) — BASE: materiais de água/gelo/sangue com shader próprio (fresnel, brilho, ondulação, refração barata),
// gotas e respingos, modelos (dragão do mar, tubarão, cristal de gelo, bicicleta de gelo), clima CHUVA (Monção),
// estado MOLHADO e o controle do corpo pela dobra de sangue. Os golpes ficam em agua-golpes.js.
// Mecânicas inspiradas em várias obras, mas todos os nomes e visuais são próprios.
(function () {
  const T = THREE, FX = G.FX;
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const keep = (g) => { g.userData.keep = true; return g; };
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const U = { uT: { value: 0 } }; // tempo compartilhado pelos shaders de água

  // ======================================================================
  // REFLEXO: céu nublado claro em cima, horizonte branco, mar escuro embaixo (128x64, gerado 1 vez)
  // ======================================================================
  const env = (() => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, '#6fa8d8'); gr.addColorStop(0.42, '#e8f6ff'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.56, '#3a7aa8'); gr.addColorStop(1, '#0a2238');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
    g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(Math.random() * 128, 6 + Math.random() * 18, 10 + Math.random() * 14, 3 + Math.random() * 3, 0, 0, 6.29); g.fill(); }
    const t = new T.CanvasTexture(cv); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; return t;
  })();

  // shader de água: borda fresnel brilhante + centro mais transparente (parece refratar o fundo),
  // brilhos de cáustica que correm pela superfície e ondulação leve dos vértices
  function liquid(mat, key, o = {}) {
    mat.userData.noLow = true; mat.userData.keep = true;
    const rim = new T.Color(o.rim != null ? o.rim : 0xbff0ff), wob = o.wob || 0, caus = o.caus != null ? o.caus : 0.5, aMin = o.aMin != null ? o.aMin : 0.4;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = U.uT; sh.uniforms.uRim = { value: rim }; sh.uniforms.uWob = { value: wob };
      sh.vertexShader = 'uniform float uT;\nuniform float uWob;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        if (uWob > 0.0) transformed += objectNormal * (sin(position.x * 5.0 + uT * 6.0) * 0.5 + sin(position.y * 7.0 - uT * 5.0) * 0.35 + sin(position.z * 6.0 + uT * 4.3) * 0.3) * uWob;`);
      sh.fragmentShader = 'uniform float uT;\nuniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec3 vd = normalize(vViewPosition);
        float fr = pow(1.0 - clamp(abs(dot(normal, vd)), 0.0, 1.0), 2.4);
        vec3 q = vViewPosition * 2.2;
        float c1 = sin(q.x * 1.7 + uT * 2.3 + sin(q.y * 2.1 - uT * 1.6)) * sin(q.y * 1.9 - uT * 1.7 + sin(q.x * 1.3 + uT));
        float cs = pow(max(c1, 0.0), 6.0) * ${caus.toFixed(2)};
        gl_FragColor.rgb += uRim * (fr * 0.85 + cs);
        gl_FragColor.a = clamp(gl_FragColor.a * (${aMin.toFixed(2)} + fr * 1.1) + cs * 0.3, 0.0, 1.0);`);
    };
    mat.customProgramCacheKey = () => 'agua_' + key;
    return mat;
  }
  const mkWater = (o = {}) => liquid(new T.MeshStandardMaterial({ color: o.color || 0x1f8fd8, roughness: 0.05, metalness: 0.1, envMap: env, envMapIntensity: 1.5, emissive: o.emis || 0x063a6a, emissiveIntensity: 0.55, transparent: true, opacity: o.op || 0.85, depthWrite: o.dw !== false, side: o.side || T.FrontSide }), o.key || 'w', { rim: o.rim, wob: o.wob, caus: o.caus, aMin: o.aMin });
  const mkIce = (o = {}) => liquid(new T.MeshStandardMaterial({ color: o.color || 0xcfeeff, roughness: 0.12, metalness: 0.05, envMap: env, envMapIntensity: 1.3, emissive: 0x4aa8ff, emissiveIntensity: o.emI != null ? o.emI : 0.22, transparent: true, opacity: o.op || 0.82, flatShading: true, depthWrite: o.dw !== false, side: o.side || T.FrontSide }), o.key || 'ice', { rim: 0xffffff, caus: 0.25, aMin: o.aMin != null ? o.aMin : 0.55 });
  const M = {
    water: mkWater({ key: 'w' }),
    waterWob: mkWater({ key: 'ww', wob: 0.06 }),
    waterThin: mkWater({ key: 'wt', op: 0.6, dw: false, wob: 0.05, aMin: 0.25, side: T.DoubleSide }),
    ice: mkIce({}),
    iceSolid: mkIce({ key: 'ice2', op: 0.94, aMin: 0.75 }),
    iceGlass: mkIce({ key: 'ice3', op: 0.55, aMin: 0.2, dw: false, side: T.DoubleSide }),
    blood: liquid(new T.MeshStandardMaterial({ color: 0x8a0a16, roughness: 0.1, metalness: 0.1, envMap: env, envMapIntensity: 0.8, emissive: 0x3a0006, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }), 'blood', { rim: 0xff5a6a, wob: 0.04, caus: 0.2, aMin: 0.6 }),
    vine: liquid(new T.MeshStandardMaterial({ color: 0x2f8a46, roughness: 0.35, metalness: 0, envMap: env, envMapIntensity: 0.6, emissive: 0x0a3a1a, emissiveIntensity: 0.5 }), 'vine', { rim: 0x9affd0, caus: 0.15, aMin: 1 }),
    eye: keep(new T.MeshBasicMaterial({ color: 0xeaffff })),
    eyeRed: keep(new T.MeshBasicMaterial({ color: 0xff2a3a })),
    dark: keep(new T.MeshBasicMaterial({ color: 0x06223a })),
    tooth: keep(new T.MeshBasicMaterial({ color: 0xf4fbff })),
    glowB: keep(new T.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending })),
    glowR: keep(new T.MeshBasicMaterial({ color: 0xff2a40, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending })),
  };
  const GEO = {
    sph: keep(new T.SphereGeometry(1, 14, 10)), sphLo: keep(new T.SphereGeometry(1, 8, 6)),
    cone: keep(new T.ConeGeometry(1, 1, 6)), cone4: keep(new T.ConeGeometry(1, 1, 4)),
    cyl: keep(new T.CylinderGeometry(1, 1, 1, 8)), disc: keep(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2)),
    ring: keep(new T.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2)),
  };
  GEO.coneUp = keep(new T.ConeGeometry(1, 1, 5).translate(0, 0.5, 0)); // base no chão
  GEO.sph.translate(0, 0, 0);

  // ======================================================================
  // GOTAS: respingo com gotas, brilho branco e névoa fina
  // ======================================================================
  const drops = (p, n = 10, o = {}) => {
    const m = low() ? 0.5 : 1;
    FX.splash(p, Math.ceil(n * m), Object.assign({ speed: 4.5 }, o));
    if (!low()) FX.glow(p, Math.ceil(n / 3), { color: 0xffffff, size: 0.09, speed: (o.speed || 4.5) * 0.8, life: 0.7 });
    if (o.mist) FX.wind(p, Math.ceil(o.mist * m), { color: o.ice ? 0xeafaff : 0xcdefff, size: 0.55, alpha: 0.22, spread: 1.2 });
  };
  const frost = (p, n = 8, o = {}) => { FX.glow(p, n, Object.assign({ color: 0xeafaff, size: 0.14, speed: 1.6, grav: -0.6 }, o)); if (!low()) FX.wind(p, Math.ceil(n / 2), { color: 0xf2fbff, size: 0.7, alpha: 0.18, spread: 0.8 }); };
  const ripple = (p, r = 1.6, o = {}) => FX.ring(tv.set(p.x, 0.04, p.z).clone(), 0.2, r, o.dur || 0.6, { color: o.color || 0xbfefff, alpha: o.alpha || 0.5 });

  // ======================================================================
  // MODELOS
  // ======================================================================
  function between(mesh, a, b, r) { tv.copy(b).sub(a); const L = tv.length(); mesh.position.copy(a).addScaledVector(tv, 0.5); mesh.quaternion.setFromUnitVectors(Y, tv.normalize()); mesh.scale.set(r, Math.max(0.001, L), r); }
  const part = (geo, mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; };

  // DRAGÃO DO MAR: cabeça com focinho, mandíbula que abre, dentes, chifres, barbatanas da crina e bigodes;
  // corpo serpenteando (segue a trilha da cabeça), barbatana dorsal, quatro garras e cauda em leque.
  function mkDragon(o = {}) {
    const s = o.s || 1, n = low() ? 12 : o.n || 24, mat = o.mat || M.waterWob, finM = o.finMat || M.waterThin;
    const root = new T.Group();
    const head = new T.Group(); root.add(head);
    head.add(part(GEO.sph, mat, 0.5 * s, 0.42 * s, 0.62 * s, 0, 0, 0)); // crânio
    head.add(part(GEO.sph, mat, 0.36 * s, 0.2 * s, 0.7 * s, 0, 0.06 * s, 0.62 * s)); // focinho / maxilar
    head.add(part(GEO.sph, mat, 0.14 * s, 0.1 * s, 0.14 * s, 0.16 * s, 0.18 * s, 1.12 * s)); // narinas
    head.add(part(GEO.sph, mat, 0.14 * s, 0.1 * s, 0.14 * s, -0.16 * s, 0.18 * s, 1.12 * s));
    for (const sg of [-1, 1]) {
      head.add(part(GEO.sph, M.eye, 0.09 * s, 0.07 * s, 0.1 * s, sg * 0.3 * s, 0.2 * s, 0.32 * s));
      const brow = part(GEO.cone4, mat, 0.1 * s, 0.32 * s, 0.1 * s, sg * 0.3 * s, 0.3 * s, 0.25 * s); brow.rotation.x = -1.9; head.add(brow);
      const horn = new T.Group(); horn.position.set(sg * 0.24 * s, 0.32 * s, -0.12 * s); horn.rotation.set(-2.3, 0, sg * 0.35);
      const h1 = part(GEO.cone, M.iceSolid, 0.1 * s, 0.75 * s, 0.1 * s, 0, 0.37 * s, 0); horn.add(h1);
      const h2 = part(GEO.cone, M.iceSolid, 0.06 * s, 0.4 * s, 0.06 * s, 0, 0.62 * s, 0.12 * s); h2.rotation.x = 0.7; horn.add(h2); head.add(horn);
      const wh = new T.Group(); wh.position.set(sg * 0.3 * s, 0.02 * s, 0.95 * s); wh.rotation.set(-1.25, sg * 0.5, 0);
      wh.add(part(GEO.cyl, finM, 0.025 * s, 1.1 * s, 0.025 * s, 0, 0.55 * s, 0)); head.add(wh); (head.userData.wh = head.userData.wh || []).push(wh);
      const fr = part(GEO.cone4, finM, 0.05 * s, 0.6 * s, 0.32 * s, sg * 0.42 * s, 0.05 * s, -0.25 * s); fr.rotation.set(-1.9, 0, sg * 0.8); head.add(fr);
    }
    for (let i = 0; i < 3; i++) { const mn = part(GEO.cone4, finM, 0.04 * s, (0.55 - i * 0.1) * s, 0.25 * s, 0, 0.4 * s, (-0.2 - i * 0.22) * s); mn.rotation.x = -2.1; head.add(mn); }
    const jaw = new T.Group(); jaw.position.set(0, -0.14 * s, 0.18 * s); head.add(jaw);
    jaw.add(part(GEO.sph, mat, 0.3 * s, 0.11 * s, 0.62 * s, 0, -0.02 * s, 0.4 * s));
    jaw.add(part(GEO.sph, M.dark, 0.24 * s, 0.05 * s, 0.5 * s, 0, 0.07 * s, 0.4 * s)); // boca escura
    for (let i = 0; i < (low() ? 3 : 5); i++) for (const sg of [-1, 1]) {
      const z = (0.25 + i * 0.13) * s, x = sg * (0.2 - i * 0.02) * s;
      jaw.add(part(GEO.cone4, M.tooth, 0.035 * s, 0.12 * s, 0.035 * s, x, 0.12 * s, z));
      const up = part(GEO.cone4, M.tooth, 0.035 * s, 0.12 * s, 0.035 * s, x, -0.08 * s, z + 0.2 * s); up.rotation.x = Math.PI; head.add(up);
    }
    // corpo
    const segs = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const r = s * (0.5 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.1))) * (1 - t * 0.82);
      const g = new T.Group(); g.userData.r = r;
      g.add(part(GEO.sph, mat, r, r * 0.92, r * 1.7));
      if (i % 2 === 0 && t < 0.92) { const fin = part(GEO.cone4, finM, 0.04 * s, r * 1.4, r * 1.1, 0, r * 1.15, -r * 0.2); fin.rotation.x = -0.55; g.add(fin); }
      if (i === 3 || i === 9) for (const sg of [-1, 1]) {
        const leg = new T.Group(); leg.position.set(sg * r * 0.8, -r * 0.5, 0); leg.rotation.set(0.5, 0, sg * 0.9);
        leg.add(part(GEO.cyl, mat, 0.08 * s, 0.6 * s, 0.08 * s, 0, -0.3 * s, 0));
        for (let k = -1; k <= 1; k++) { const cl = part(GEO.cone4, M.iceSolid, 0.035 * s, 0.22 * s, 0.035 * s, k * 0.07 * s, -0.66 * s, 0.06 * s); cl.rotation.x = 2.4; leg.add(cl); }
        g.add(leg); (g.userData.legs = g.userData.legs || []).push(leg);
      }
      if (i === n - 1) {
        const fan = new T.Group(); fan.position.z = -r * 1.2;
        for (const sg of [-1, 1]) { const lb = part(GEO.cone4, finM, 0.05 * s, 1.1 * s, 0.5 * s, 0, sg * 0.35 * s, -0.4 * s); lb.rotation.x = -Math.PI / 2 + sg * 0.6; fan.add(lb); }
        g.add(fan);
      }
      root.add(g); segs.push(g);
    }
    const sp = (o.sp || 0.52) * s;
    const trail = [];
    const P = [];
    const dr = { root, head, jaw, segs, trail, s, open: 0,
      prime(pos, dir) { trail.length = 0; for (let i = 0; i < n * 3; i++) trail.push(pos.clone().addScaledVector(dir, -i * sp * 0.4)); },
      step(pos, dir, t) {
        head.position.copy(pos); head.lookAt(tv.copy(pos).add(dir));
        jaw.rotation.x = G.lerp(0.05, 0.75, dr.open);
        if (head.userData.wh) head.userData.wh.forEach((w, i) => (w.rotation.z = Math.sin(t * 4 + i * 2) * 0.25));
        if (!trail.length || trail[0].distanceToSquared(pos) > (sp * 0.25) ** 2) { trail.unshift(pos.clone()); if (trail.length > n * 8) trail.pop(); }
        // cada segmento fica a uma distância fixa ao longo da trilha
        P.length = 0; P.push(pos); for (const q of trail) P.push(q);
        let j = 0, acc = 0, want = sp * 0.9;
        for (let i = 0; i < n; i++) {
          while (j < P.length - 1) { const L = P[j].distanceTo(P[j + 1]); if (acc + L >= want) break; acc += L; j++; }
          const g = segs[i];
          if (j >= P.length - 1) g.position.copy(P[P.length - 1]);
          else { const L = P[j].distanceTo(P[j + 1]) || 1; g.position.copy(P[j]).lerp(P[j + 1], (want - acc) / L); }
          const prev = i === 0 ? pos : segs[i - 1].position;
          if (g.position.distanceToSquared(prev) > 1e-6) g.lookAt(prev);
          g.rotateZ(Math.sin(t * 5 - i * 0.6) * 0.15);
          if (g.userData.legs) g.userData.legs.forEach((l, k) => (l.rotation.x = 0.5 + Math.sin(t * 7 + k * 3) * 0.5));
          want += sp;
        }
      },
    };
    return dr;
  }

  // TUBARÃO: corpo torneado, barbatana dorsal alta, nadadeiras peitorais, cauda em meia-lua que bate, boca com dentes
  const SHARK = (() => {
    const pts = [[0, -1.35], [0.12, -1.2], [0.22, -0.9], [0.36, -0.4], [0.42, 0.05], [0.4, 0.45], [0.31, 0.85], [0.18, 1.18], [0.06, 1.38], [0, 1.45]].map((q) => new T.Vector2(q[0], q[1]));
    const g = new T.LatheGeometry(pts, 12); g.rotateX(Math.PI / 2); g.scale(1, 0.82, 1); g.rotateZ(Math.PI / 12);
    const fin = new T.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(0.12, 0.45, -0.3, 0.75); fin.quadraticCurveTo(-0.25, 0.3, -0.55, 0); fin.lineTo(0, 0);
    const finG = new T.ShapeGeometry(fin, 4); finG.rotateY(Math.PI / 2);
    return { body: keep(g), fin: keep(finG) };
  })();
  function mkShark(s = 1, mat) {
    mat = mat || M.water;
    const root = new T.Group(), body = new T.Group(); root.add(body);
    body.add(part(SHARK.body, mat, s, s, s));
    const dors = new T.Mesh(SHARK.fin, M.waterThin); dors.scale.setScalar(s); dors.position.set(0, 0.3 * s, 0.25 * s); body.add(dors);
    for (const sg of [-1, 1]) {
      const pf = new T.Mesh(SHARK.fin, M.waterThin); pf.scale.set(0.8 * s, 0.7 * s, 0.7 * s); pf.position.set(sg * 0.32 * s, -0.15 * s, 0.45 * s); pf.rotation.set(0, 0, sg * -1.9); body.add(pf);
      body.add(part(GEO.sphLo, M.dark, 0.05 * s, 0.05 * s, 0.05 * s, sg * 0.21 * s, 0.07 * s, 1.0 * s));
      for (let k = 0; k < 3; k++) body.add(part(GEO.cyl, M.dark, 0.008 * s, 0.18 * s, 0.008 * s, sg * 0.37 * s, 0, (0.62 - k * 0.08) * s));
    }
    const jaw = new T.Group(); jaw.position.set(0, -0.12 * s, 1.05 * s); body.add(jaw);
    jaw.add(part(GEO.sph, M.dark, 0.18 * s, 0.05 * s, 0.22 * s, 0, 0, 0.05 * s));
    for (let k = 0; k < (low() ? 4 : 7); k++) { const a = -1.2 + (k / 6) * 2.4; jaw.add(part(GEO.cone4, M.tooth, 0.025 * s, 0.07 * s, 0.025 * s, Math.sin(a) * 0.16 * s, 0.05 * s, Math.cos(a) * 0.17 * s)); }
    const tail = new T.Group(); tail.position.set(0, 0, -1.25 * s); body.add(tail);
    const t1 = new T.Mesh(SHARK.fin, M.waterThin); t1.scale.set(s * 1.1, s * 1.1, s * 0.9); t1.rotation.set(0, 0, 0); t1.position.set(0, 0, 0.1 * s); tail.add(t1);
    const t2 = new T.Mesh(SHARK.fin, M.waterThin); t2.scale.set(s * 0.8, -s * 0.8, s * 0.6); t2.position.set(0, 0, 0.1 * s); tail.add(t2);
    return { root, body, jaw, tail };
  }

  // cristal de gelo (prisma hexagonal com pontas e lascas em volta da base)
  function mkCrystal(h = 3, r = 1, mat) {
    mat = mat || M.iceGlass;
    const g = new T.Group();
    const core = new T.Mesh(new T.CylinderGeometry(r * 0.9, r, h, 6), mat); core.position.y = h / 2; g.add(core);
    const tip = new T.Mesh(new T.ConeGeometry(r * 0.9, h * 0.35, 6), mat); tip.position.y = h + h * 0.175; g.add(tip);
    const nS = low() ? 5 : 9;
    for (let i = 0; i < nS; i++) {
      const a = (i / nS) * 6.283 + Math.random() * 0.4, hh = h * G.rand(0.3, 0.7), sh = new T.Mesh(GEO.coneUp, M.ice);
      sh.scale.set(r * G.rand(0.2, 0.35), hh, r * G.rand(0.2, 0.35)); sh.position.set(Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
      sh.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); g.add(sh);
    }
    return g;
  }

  // bicicleta de gelo (duas rodas com raios, quadro, selim e guidão)
  function mkBike() {
    const g = new T.Group(), wheels = [], mat = M.iceSolid;
    const tor = new T.TorusGeometry(0.42, 0.055, 6, low() ? 12 : 20);
    for (const z of [-0.62, 0.62]) {
      const w = new T.Group(); w.position.set(0, 0.45, z);
      const t = new T.Mesh(tor, mat); t.rotation.y = Math.PI / 2; w.add(t);
      for (let k = 0; k < 3; k++) { const sp = part(GEO.cyl, M.iceGlass, 0.02, 0.8, 0.02); sp.rotation.x = (k / 3) * Math.PI; w.add(sp); }
      g.add(w); wheels.push(w);
    }
    const P = (x, y, z) => new T.Vector3(x, y, z);
    const bars = [[P(0, 0.45, -0.62), P(0, 0.95, -0.12)], [P(0, 0.95, -0.12), P(0, 0.95, 0.42)], [P(0, 0.45, 0.62), P(0, 1.15, 0.45)], [P(0, 0.45, -0.62), P(0, 0.5, 0.05)], [P(0, 0.5, 0.05), P(0, 0.95, -0.12)], [P(0, 0.5, 0.05), P(0, 0.95, 0.42)]];
    for (const [a, b] of bars) { const m = new T.Mesh(GEO.cyl, mat); between(m, a, b, 0.045); g.add(m); }
    g.add(part(GEO.sph, mat, 0.13, 0.06, 0.24, 0, 1.0, -0.15)); // selim
    const hb = part(GEO.cyl, mat, 0.035, 0.7, 0.035, 0, 1.17, 0.45); hb.rotation.z = Math.PI / 2; g.add(hb);
    for (const sg of [-1, 1]) g.add(part(GEO.sph, mat, 0.05, 0.05, 0.11, sg * 0.35, 1.17, 0.43)); // manoplas
    // pedivela com dois pedais (gira junto com as pernas do ciclista)
    const crank = new T.Group(); crank.position.set(0, 0.5, 0.05); g.add(crank);
    for (const sg of [-1, 1]) {
      const arm = new T.Group(); arm.position.x = sg * 0.13; arm.rotation.x = sg > 0 ? 0 : Math.PI; crank.add(arm);
      arm.add(part(GEO.cyl, mat, 0.025, 0.2, 0.025, 0, -0.1, 0));
      arm.add(part(GEO.sph, mat, 0.08, 0.025, 0.05, sg * 0.06, -0.2, 0));
    }
    return { g, wheels, crank };
  }

  // ======================================================================
  // ESTADO MOLHADO: pinga água; água/raio/clima causam +15%, fogo -25%, gelo prende mais tempo
  // ======================================================================
  const wet = (f, t = 6) => {
    if (!alive(f) || !f.buffs) return;
    const b = f.buffs.wet;
    if (b) { b.t = Math.max(b.t, t); return; }
    f.addBuff('wet', t, { tick: (ff, dt) => { if (Math.random() < dt * (low() ? 3 : 7)) FX.splash(tv.set(ff.pos.x + G.rand(-0.3, 0.3), ff.pos.y + G.rand(0.6, 1.7), ff.pos.z + G.rand(-0.3, 0.3)), 1, { speed: 0.6, size: 0.12, noGlow: true, upMul: 0.2 }); } });
    if (f.isP || !G.split) FX.text(tv.set(f.pos.x, f.pos.y + 2.3, f.pos.z).clone(), 'molhado', 'water');
  };
  const isWet = (f) => !!(f && f.buffs && f.buffs.wet);

  // ======================================================================
  // CLIMA: MONÇÃO (chuva). Um clima por vez: começar a chuva encerra a tempestade de areia (G.Clima, da Terra)
  // e uma tempestade de areia nova encerra a chuva.
  // ======================================================================
  const Chuva = (G.Chuva = { cur: null });
  Chuva.is = () => !!Chuva.cur && !Chuva.cur.ending;
  function hookClima() {
    const C = G.Clima; if (!C || C._agua) return; C._agua = true;
    const s0 = C.set; C.set = function () { if (Chuva.cur) Chuva.end('a areia secou a chuva'); return s0.apply(this, arguments); };
  }
  hookClima();
  function badge(on, c) {
    let el = document.getElementById('chuvaBadge');
    if (!on) { if (el) el.style.opacity = 0; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'chuvaBadge';
      el.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:30;pointer-events:none;padding:7px 16px 8px;border-radius:12px;background:linear-gradient(180deg,rgba(20,48,84,.88),rgba(10,26,48,.88));border:1px solid rgba(140,210,255,.55);box-shadow:0 4px 18px rgba(0,40,90,.45);color:#e8f6ff;font:700 13px system-ui,sans-serif;letter-spacing:.06em;text-align:center;transition:opacity .4s;min-width:220px';
      el.innerHTML = '<div id="chuvaTit">🌧 MONÇÃO</div><div style="margin-top:5px;height:4px;border-radius:3px;background:rgba(0,0,0,.35);overflow:hidden"><div id="chuvaBar" style="height:100%;width:100%;background:linear-gradient(90deg,#9fe4ff,#2a8ad8);border-radius:3px"></div></div><div style="margin-top:4px;font-weight:500;font-size:11px;color:#bfe6ff;opacity:.9">Água +30% · Fogo -40% · todos molhados</div>';
      document.body.appendChild(el);
    }
    el.querySelector('#chuvaTit').textContent = c && c.light ? '🌦 GAROA' : '🌧 MONÇÃO';
    el.style.opacity = 1;
  }
  Chuva.start = (owner, dur = 14, o = {}) => {
    hookClima();
    if (G.Clima && G.Clima.cur && !G.Clima.cur.ending && G.Clima.end) G.Clima.end('a chuva assentou a areia');
    if (Chuva.cur) { const c = Chuva.cur; if (!c.ending && (!o.light || c.light)) { c.dur = Math.max(c.dur, c.t + dur); c.owner = owner; c.light = c.light && !!o.light; badge(true, c); return c; } Chuva.clear(); }
    const N = low() ? 450 : 1400;
    const pos = new Float32Array(N * 6), vel = new Float32Array(N);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.LineBasicMaterial({ color: 0xb8dcff, transparent: true, opacity: 0, depthWrite: false });
    const lines = new T.LineSegments(geo, mat); lines.frustumCulled = false;
    const R = G.ARENA_R + 6;
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R; pos[i * 6] = Math.cos(a) * r; pos[i * 6 + 1] = Math.random() * 22; pos[i * 6 + 2] = Math.sin(a) * r; vel[i] = G.rand(26, 36); }
    FX.scene.add(lines);
    const cloud = new T.Mesh(new T.CircleGeometry(R * 1.6, 32), new T.MeshBasicMaterial({ color: 0x1c2a3a, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    cloud.rotation.x = Math.PI / 2; cloud.position.y = 24; FX.scene.add(cloud);
    const cv = document.querySelector('canvas');
    const c = (Chuva.cur = { owner, t: 0, dur, k: 0, ending: false, lines, cloud, geo, mat, pos, vel, N, R, light: !!o.light, cv, filt0: cv ? cv.style.filter : '', wetT: 0, sfx: 0, bolt: G.rand(3, 6), wind: G.rand(-4, 4) });
    badge(true, c);
    G.SFX.play('rain', 0.8);
    if (owner && owner.pos) FX.text(tv.set(owner.pos.x, owner.pos.y + 2.6, owner.pos.z).clone(), c.light ? 'GAROA' : 'MONÇÃO', 'water big');
    return c;
  };
  Chuva.end = (why) => { const c = Chuva.cur; if (!c || c.ending) return; c.ending = true; if (why && c.owner && c.owner.pos) FX.text(tv.set(c.owner.pos.x, c.owner.pos.y + 2.4, c.owner.pos.z).clone(), why, 'water'); };
  Chuva.clear = () => {
    const c = Chuva.cur; if (!c) return;
    FX.scene.remove(c.lines); FX.scene.remove(c.cloud); c.geo.dispose(); c.mat.dispose(); c.cloud.geometry.dispose(); c.cloud.material.dispose();
    if (c.cv) c.cv.style.filter = c.filt0 || '';
    Chuva.cur = null; badge(false);
  };
  Chuva.update = (dt) => {
    const c = Chuva.cur; if (!c) return;
    c.t += dt;
    if (!c.ending && c.t >= c.dur) Chuva.end('a chuva passou');
    c.k = G.damp(c.k, c.ending ? 0 : 1, c.ending ? 2.5 : 1.6, dt);
    if (c.ending && c.k < 0.02) { Chuva.clear(); return; }
    const k = c.k * (c.light ? 0.55 : 1);
    c.mat.opacity = 0.5 * k; c.cloud.material.opacity = 0.55 * k;
    if (c.cv) c.cv.style.filter = `brightness(${(1 - 0.2 * k).toFixed(3)}) saturate(${(1 - 0.18 * k).toFixed(3)}) contrast(${(1 + 0.06 * k).toFixed(3)})`;
    // gotas caem inclinadas pelo vento; ao tocar o chão voltam ao topo (às vezes com respingo)
    const p = c.pos, wx = c.wind, L = c.light ? 0.45 : 0.8, sp = c.light ? 0.65 : 1;
    let spl = low() ? 1 : 3;
    for (let i = 0; i < c.N; i++) {
      const o = i * 6; let y = p[o + 1] - c.vel[i] * sp * dt;
      p[o] += wx * dt * 0.3;
      if (y < 0) {
        if (spl > 0 && Math.random() < 0.08) { spl--; FX.splash(tv.set(p[o], 0.05, p[o + 2]), 2, { speed: 1.3, size: 0.1, noGlow: true }); }
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.R; p[o] = Math.cos(a) * r; p[o + 2] = Math.sin(a) * r; y = G.rand(18, 24);
      }
      p[o + 1] = y; p[o + 3] = p[o] - wx * 0.03; p[o + 4] = y + L; p[o + 5] = p[o + 2];
    }
    c.geo.attributes.position.needsUpdate = true;
    if (!low() && Math.random() < dt * 4) ripple(tv2.set(G.rand(-12, 12), 0, G.rand(-12, 12)), G.rand(0.4, 0.9), { dur: 0.7, alpha: 0.3 });
    if ((c.sfx -= dt) <= 0) { c.sfx = 2.2; G.SFX.play('rain', 0.35 * k); }
    if (!c.light && (c.bolt -= dt) <= 0) { c.bolt = G.rand(4, 8); FX.screen('rgba(225,238,255,1)', 0.35); G.SFX.play('thunder', 0.5); }
    // todos ficam molhados; dobradores de água se hidratam (recuperam vida devagar)
    if ((c.wetT -= dt) <= 0 && !c.ending) {
      c.wetT = 0.5;
      for (const f of G.W.fighters || []) { if (!alive(f)) continue; wet(f, 3); if (f.el === 'water' && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + (c.light ? 1 : 2.5)); }
    }
  };
  // golpes de chuva/tempestade dos outros estilos também chamam a chuva (Tempestade Perfeita e Garoa Pesada do Clima)
  {
    const A = G.ARCH;
    for (const nm of ['wxStorm', 'wxZone']) {
      const f0 = A[nm]; if (!f0) continue;
      A[nm] = (c, p, m) => { if (nm === 'wxStorm') Chuva.start(c, (p.dur || 7) + 5); else if (p && p.kind === 'rain' && !Chuva.is()) Chuva.start(c, 7, { light: true }); return f0(c, p, m); };
    }
  }

  // ======================================================================
  // DANO: clima e corpo molhado (como nos jogos de monstrinhos: chuva fortalece água e enfraquece fogo)
  // ======================================================================
  {
    const h0 = G.hit;
    G.hit = (tgt, o) => {
      if (o && tgt && o.dmg) {
        const el = o.el || (o.src && o.src.el);
        let k = 1;
        if (Chuva.is()) { const kk = Chuva.cur.light ? 0.5 : 1; if (el === 'water' || o.kind === 'ice') k *= 1 + 0.3 * kk; else if (el === 'fire') k *= 1 - 0.4 * kk; }
        if (isWet(tgt)) { if (el === 'water' || el === 'volt' || el === 'weather') k *= 1.15; else if (el === 'fire') k *= 0.75; }
        if (k !== 1 || (o.chill && isWet(tgt))) { o = Object.assign({}, o, { dmg: o.dmg * k }); if (o.chill && isWet(tgt)) o.chill *= 1.5; }
      }
      const r = h0(tgt, o);
      if (r && r !== 'block' && r !== 'parry' && o && !o.minor && ((o.el || (o.src && o.src.el)) === 'water') && Chuva.is()) wet(tgt, 6);
      return r;
    };
  }

  // ======================================================================
  // DOBRA DE SANGUE: o corpo do alvo obedece a quem dobra
  //  lock   → nada de golpes/pulos/defesa e o corpo anda sozinho até o dobrador
  //  invert → os comandos saem ao contrário
  // ======================================================================
  {
    const u0 = G.Fighter.prototype.update;
    G.Fighter.prototype.update = function (dt) {
      const b = this.buffs && this.buffs.blood;
      if (b && this.state !== 'dead') {
        const inp = this.inp;
        if (b.mode === 'lock') {
          inp.jump = inp.dodge = inp.block = inp.atk = false; inp.cast = -1; inp.perfect = false; this.bufCast = null;
          const to = b.to || (alive(b.src) ? b.src.pos : null);
          if (to) { const dx = to.x - this.pos.x, dz = to.z - this.pos.z, d = Math.hypot(dx, dz); if (d > (b.stop || 2.2)) { inp.mx = (dx / d) * (b.pull || 0.8); inp.mz = (dz / d) * (b.pull || 0.8); } else inp.mx = inp.mz = 0; }
          else inp.mx = inp.mz = 0;
          if (this.state === 'move' && this.move && !this.move.basic) this.endMove();
        } else if (b.mode === 'invert') { inp.mx = -inp.mx; inp.mz = -inp.mz; }
      }
      const r = u0.call(this, dt);
      // montado na bicicleta de gelo: sentado no selim, pernas pedalando, mãos no guidão (menos durante uma dobra)
      const bk = this._iceBike;
      if (bk && this.state !== 'dead' && this.rig && this.rig.j) {
        const j = this.rig.j, ph = bk.ph, sp = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4);
        this.rig.root.position.y += 0.14 * bk.k;
        const k = bk.k, mix = (o, x, y, z) => { o.rotation.x = G.lerp(o.rotation.x, x, k); o.rotation.y = G.lerp(o.rotation.y, y, k); o.rotation.z = G.lerp(o.rotation.z, z, k); };
        for (const [s, sg] of [['L', 1], ['R', -1]]) {
          const a = ph + (sg > 0 ? 0 : Math.PI);
          mix(j['leg' + s], -1.05 - Math.cos(a) * 0.38, 0, sg * 0.06);
          mix(j['shin' + s], 1.25 + Math.sin(a) * 0.45, 0, 0);
          mix(j['foot' + s], -0.15 + Math.sin(a) * 0.2, 0, 0);
        }
        mix(j.hips, 0.12, 0, 0); mix(j.spine, 0.32 + sp * 0.12, 0, Math.sin(ph) * 0.04);
        if (this.state !== 'move') {
          mix(j.chest, 0.12, 0, 0);
          for (const [s, sg] of [['L', 1], ['R', -1]]) { mix(j['arm' + s], -1.15, 0, sg * 0.22); mix(j['fore' + s], -0.55, 0, 0); }
        }
      }
      return r;
    };
  }
  const bloodBind = (f, src, mode, t, o = {}) => {
    if (!alive(f)) return;
    if (f.boss) t *= 0.4;
    const prev = f.buffs.blood;
    f.addBuff('blood', t, Object.assign({ mode, src, end: (ff) => { if (ff.rig && ff.rig.tint) ff.rig.tint(0x000000, 0); } }, o));
    if (f.rig && f.rig.tint) f.rig.tint(0x7a0010, mode === 'lock' ? 0.55 : 0.3);
    if (!prev) FX.text(tv.set(f.pos.x, f.pos.y + 2.4, f.pos.z).clone(), mode === 'lock' ? 'SEM CONTROLE' : 'INVERTIDO', 'lapse');
  };

  // prende o lutador no lugar (congelado / preso): sem agir, sem andar
  const hold = (f, t) => { if (!alive(f)) return; if (f.state === 'move') f.endMove(); if (f.state !== 'down') { f.state = 'hit'; f.stun = Math.max(f.stun || 0, t); } f.vel.x = f.vel.z = 0; f.rootT = Math.max(f.rootT || 0, t); };

  // tempo dos shaders + clima (pendurados no laço do FX, como a tempestade de areia)
  { const u0 = FX.update, c0 = FX.clear; FX.update = function (dt) { const r = u0.apply(this, arguments); U.uT.value += dt || 0; Chuva.update(dt || 0); return r; }; FX.clear = function () { Chuva.clear(); return c0.apply(this, arguments); }; }

  G.AguaV = { M, GEO, U, env, mkWater, mkIce, liquid, drops, frost, ripple, mkDragon, mkShark, mkCrystal, mkBike, between, part, wet, isWet, bloodBind, hold, Chuva };
})();
