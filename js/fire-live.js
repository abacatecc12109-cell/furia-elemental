// FOGO VIVO: motor de chamas animadas por shader (sem modelos parados).
//  - LF.ball:   bola de fogo com labaredas que se mexem (casca + miolo, as pontas puxam para trás do movimento)
//  - LF.sheet:  material de "parede de chamas" (línguas de fogo subindo) para cilindros, cones, fitas e planos
//  - LF.burst / LF.column / LF.wall / LF.flick / LF.arc / LF.cone / LF.aura: efeitos prontos que somem sozinhos
//  - LF.dragon: corpo de dragão inteiro feito de fogo vivo (coluna em shader, cabeça, chifres, asas de chama)
// Tudo é aditivo, sem efeito de tela cheia. No modo leve (G.Q.low) as malhas têm menos polígonos e menos camadas.
(function () {
  const T = THREE, FX = G.FX;
  const LF = (FX.LF = {});
  const uT = { value: 0 };
  LF.uT = uT;
  const low = () => !!(G.Q && G.Q.low);
  const rnd = (a, b) => a + Math.random() * (b - a);
  // o relógio do fogo anda com o tempo do jogo (câmera lenta deixa as chamas lentas também)
  const upd0 = FX.update;
  FX.update = (dt, rdt) => { uT.value = (uT.value + dt) % 1000; upd0(dt, rdt); };

  // ---------- paletas: [miolo, amarelo, laranja, borda] ----------
  const PAL = {
    fire: [0xfffbe6, 0xffd040, 0xff6a10, 0xb01400],
    blue: [0xffffff, 0xb8ecff, 0x3a90ff, 0x0a28c0],
    sun: [0xffffff, 0xfff2a8, 0xffb020, 0xd05000],
    hot: [0xffffff, 0xfff4c0, 0xffa030, 0xe03a00], // miolo das bolas: mais claro
    red: [0xffe8c0, 0xff8a30, 0xe02a08, 0x700400], // dragão vermelho da dança
    head: [0xffd878, 0xffa030, 0xe8500c, 0x8a1000], // cabeça dos dragões: laranja firme, ponta vermelha
    wing: [0xffb050, 0xff7020, 0xd02c08, 0x600400], // asas: membrana laranja/vermelha, sem branco
    green: [0xf0fff0, 0xa8ff80, 0x30d040, 0x086018],
    violet: [0xfff0ff, 0xe0a8ff, 0x9a3aff, 0x400a90],
  };
  LF.PAL = PAL;
  LF.palOf = (k) => (k && k.blue ? 'blue' : k && k.sun ? 'sun' : 'fire');
  const colV = (hex) => new T.Color(hex);
  // mistura pré-multiplicada: cor * a + fundo * (1 - a * uDark). uDark = 0 é aditivo puro.
  LF.DARK = 0.7;
  const BL = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

  // ---------- GLSL comum: ruído de valor 3D/2D, barato (roda bem sem placa de vídeo) ----------
  const NOISE = `
    float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1.,0.,0.)), f.x), mix(h3(i + vec3(0.,1.,0.)), h3(i + vec3(1.,1.,0.)), f.x), f.y),
                 mix(mix(h3(i + vec3(0.,0.,1.)), h3(i + vec3(1.,0.,1.)), f.x), mix(h3(i + vec3(0.,1.,1.)), h3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
    float fb3(vec3 p){ return n3(p) * 0.55 + n3(p * 2.03 + 7.1) * 0.3 + n3(p * 4.01 + 3.3) * 0.15; }
  `;
  const NOISE2 = `
    float h2(vec2 p){ p = fract(p * vec2(0.3183, 0.3679) + 0.1); p *= 23.0; return fract(p.x * p.y * (p.x + p.y)); }
    float n2(vec2 x){ vec2 i = floor(x); vec2 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.,0.)), f.x), mix(h2(i + vec2(0.,1.)), h2(i + vec2(1.,1.)), f.x), f.y); }
  `;
  // cor do fogo pela "temperatura" h (0 = ponta fria/escura, 1 = miolo branco) + modo arco-íris (dragões ancestrais)
  const COLOR = `
    uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uRainbow; uniform float uHue; uniform float uDark;
    // soma a luz do fogo e escurece um pouco o que está atrás (num chão claro o fogo continua laranja/vermelho, não vira branco)
    vec4 fireOut(vec3 c, float a){ return vec4(c * a, a * uDark); }
    vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.,4.,2.), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
    vec3 fireCol(float h, float hue){
      vec3 c = h > 0.75 ? mix(uC1, uC0, (h - 0.75) / 0.25) : h > 0.45 ? mix(uC2, uC1, (h - 0.45) / 0.3) : mix(uC3, uC2, clamp((h - 0.08) / 0.37, 0.0, 1.0));
      if (uRainbow > 0.0) { vec3 r = hsv(fract(hue), 0.9, 1.0) * (0.5 + h * 0.55); r = mix(r, vec3(1.0), smoothstep(0.9, 1.0, h) * 0.45); c = mix(c, r, uRainbow); }
      return c;
    }
  `;

  // ---------- 1) CASCA DE FOGO (bolas, lâminas, explosões, auras) ----------
  // Desloca os vértices com ruído que sobe pela direção uDir (para trás do movimento / para cima): vira labaredas.
  const SHELL_VS = `
    uniform float uT; uniform float uAmp; uniform float uTongue; uniform float uFreq; uniform float uSpd; uniform float uSeed; uniform vec3 uDir;
    varying float vHeat; varying float vEdge; varying float vN; varying float vHue;
    ${NOISE}
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 ctr = modelMatrix[3].xyz;
      float s = length(modelMatrix[0].xyz);
      vec3 wn = normalize(mat3(modelMatrix) * normal);
      vec3 rel = (wp.xyz - ctr) / max(s, 0.0001);
      #ifdef LOW
      float n = n3(rel * uFreq + uSeed - uDir * uT * uSpd) * 0.8 + 0.1; // modo leve: 1 camada de ruído
      #else
      float n = fb3(rel * uFreq + uSeed - uDir * uT * uSpd);
      #endif
      float n2v = n3(rel * uFreq * 2.7 + uSeed * 1.7 - uDir * uT * uSpd * 1.6);
      float along = dot(wn, uDir);
      float tg = smoothstep(-0.25, 1.0, along); tg *= tg;
      float tongue = uTongue * tg * (0.25 + 1.9 * n * n2v);
      vec3 lat = vec3(sin(uT * 7.3 + rel.y * 5.0 + uSeed), 0.0, cos(uT * 6.1 + rel.x * 5.0 + uSeed)) * 0.16 * tongue;
      wp.xyz += wn * s * (uAmp * (n - 0.35)) + uDir * s * tongue + lat * s;
      vN = n;
      vHeat = clamp(1.05 - tg * (0.35 + 0.9 * n2v) - (0.45 - n) * 0.7, 0.0, 1.0);
      vec3 vd = normalize(cameraPosition - wp.xyz);
      vEdge = abs(dot(wn, vd));
      vHue = atan(rel.z, rel.x) * 0.159 + rel.y * 0.3 + uT * 0.35;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const SHELL_FS = `
    uniform float uOp; uniform float uCore; uniform float uSolid;
    varying float vHeat; varying float vEdge; varying float vN; varying float vHue;
    ${COLOR}
    void main(){
      float e = mix(vEdge, 1.0, uSolid * 0.6); // uSolid: peças finas (chifres, presas) não somem nas bordas
      float h = vHeat * (0.3 + 0.7 * pow(e, 0.7)) + uCore * e * 0.35 + (vN - 0.5) * 0.25;
      h = clamp(h, 0.0, 1.0);
      float a = uOp * smoothstep(0.04, 0.32, h) * (0.45 + 0.55 * e);
      gl_FragColor = fireOut(fireCol(h, vHue), a);
    }`;
  const baseShell = new T.ShaderMaterial({
    vertexShader: SHELL_VS, fragmentShader: SHELL_FS, transparent: true, depthWrite: false, ...BL,
    uniforms: { uT, uAmp: { value: 0.3 }, uTongue: { value: 0.9 }, uFreq: { value: 2.2 }, uSpd: { value: 2.6 }, uSeed: { value: 0 }, uDir: { value: new T.Vector3(0, 1, 0) }, uOp: { value: 0.85 }, uCore: { value: 0 }, uSolid: { value: 0 },
      uC0: { value: colV(PAL.fire[0]) }, uC1: { value: colV(PAL.fire[1]) }, uC2: { value: colV(PAL.fire[2]) }, uC3: { value: colV(PAL.fire[3]) }, uRainbow: { value: 0 }, uHue: { value: 0 }, uDark: { value: 0.5 } },
  });
  const setPal = (m, pal) => { const P = PAL[pal] || pal || PAL.fire; for (let i = 0; i < 4; i++) m.uniforms['uC' + i].value.set(P[i]); m.uniforms.uDark.value = LF.DARK; };
  LF.shellMat = (pal = 'fire', o = {}) => {
    const m = baseShell.clone();
    m.uniforms.uT = uT; if (o.low != null ? o.low : low()) m.defines.LOW = 1;
    setPal(m, pal);
    m.uniforms.uAmp.value = o.amp != null ? o.amp : 0.3;
    m.uniforms.uTongue.value = o.tongue != null ? o.tongue : 0.9;
    m.uniforms.uFreq.value = o.freq || 2.2;
    m.uniforms.uSpd.value = o.spd || 2.6;
    m.uniforms.uSeed.value = Math.random() * 40;
    m.uniforms.uOp.value = o.op != null ? o.op : 0.85;
    m.uniforms.uCore.value = o.core || 0;
    m.uniforms.uSolid.value = o.solid || 0;
    m.uniforms.uRainbow.value = o.rainbow || 0;
    if (o.dark != null) m.uniforms.uDark.value = o.dark;
    if (o.dir) m.uniforms.uDir.value.copy(o.dir);
    if (o.side) m.side = o.side;
    return m;
  };
  // geometrias compartilhadas (não são descartadas)
  const keep = (g) => { g.userData.keep = true; return g; };
  const geoCache = {};
  LF.sphere = (big) => { const d = low() ? (big ? 5 : 3) : big ? 11 : 6; return geoCache['s' + d] || (geoCache['s' + d] = keep(new T.IcosahedronGeometry(1, d))); };

  // descarta materiais de um grupo (o mundo só descarta geometrias)
  LF.dispose = (o) => o.traverse((c) => { if (c.material && c.material.dispose) c.material.dispose(); if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); });
  // efeito temporário que limpa os próprios materiais
  LF.temp = (m, life, upd) => FX.temp(m, life, (e, k, dt) => { if (upd) upd(e, k, dt); if (k >= 1 && !e.disp) { e.disp = true; LF.dispose(m); } });

  // ---------- BOLA DE FOGO VIVA ----------
  //  o: great (grande chama: 3 camadas, labaredas enormes e redemoinho), tongue, pal
  LF.ball = (r, pal = 'fire', o = {}) => {
    const g = new T.Group();
    const big = r > 0.5 || o.great;
    const out = new T.Mesh(LF.sphere(big), LF.shellMat(pal, { amp: o.great ? 0.55 : 0.38, tongue: o.tongue || (o.great ? 1.7 : 1.05), freq: o.great ? 1.9 : 2.3, spd: o.great ? 3.2 : 2.8, op: 0.8 }));
    out.scale.setScalar(r); g.add(out);
    const core = new T.Mesh(LF.sphere(false), LF.shellMat(pal === 'fire' ? 'hot' : pal, { amp: 0.35, tongue: 0.5, freq: 3.4, spd: 4, op: 0.7, core: 0.4, dark: 0.3 }));
    core.scale.setScalar(r * 0.5); g.add(core);
    const mats = [out.material, core.material];
    if (o.great && !low()) { // terceira camada: véu de chamas externo, mais rápido e mais solto
      const veil = new T.Mesh(LF.sphere(true), LF.shellMat(pal === 'fire' ? 'red' : pal, { amp: 0.7, tongue: 2.3, freq: 1.5, spd: 4.2, op: 0.5 }));
      veil.scale.setScalar(r * 1.18); g.add(veil); mats.push(veil.material);
    }
    g.userData.lf = { mats, out, core, r };
    g.userData.out = null; // o código antigo não deve mais escalar a casca
    return g;
  };
  // aponta as labaredas: para cima + para trás do movimento
  const tdir = new T.Vector3();
  LF.aim = (grp, vel, upAmt = 0.55) => {
    const lf = grp.userData.lf; if (!lf) return;
    tdir.set(0, upAmt, 0);
    if (vel && vel.lengthSq() > 0.01) tdir.addScaledVector(vel.clone().normalize(), -1);
    if (tdir.lengthSq() < 1e-4) tdir.set(0, 1, 0);
    tdir.normalize();
    for (const m of lf.mats) m.uniforms.uDir.value.lerp(tdir, 0.35).normalize();
  };
  LF.fade = (grp, a) => { const lf = grp.userData.lf; if (lf) for (const m of lf.mats) { if (m.userData.op0 == null) m.userData.op0 = m.uniforms.uOp.value; m.uniforms.uOp.value = m.userData.op0 * a; } };

  // ---------- 2) PAREDE DE CHAMAS (uv): línguas de fogo subindo ----------
  const SHEET_VS = `
    uniform float uT; uniform float uWave; uniform float uSeed;
    varying vec2 vUv; varying float vEdge;
    ${NOISE}
    void main(){
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 wn = normalize(mat3(modelMatrix) * normal);
      float n = n3(wp.xyz * 0.9 + vec3(0.0, -uT * 2.2, uSeed));
      wp.xyz += wn * (n - 0.5) * uWave * (0.3 + uv.y);
      vEdge = abs(dot(wn, normalize(cameraPosition - wp.xyz)));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const SHEET_FS = `
    uniform float uT; uniform float uRep; uniform float uSpd; uniform float uOp; uniform float uFall; uniform float uSeed; uniform float uScaleY; uniform float uBase; uniform float uEdge;
    varying vec2 vUv; varying float vEdge;
    ${NOISE2}
    ${COLOR}
    void main(){
      float y = vUv.y;
      vec2 p = vec2(vUv.x * uRep + uSeed, y * uScaleY - uT * uSpd);
      #ifdef LOW
      float n = n2(p); // modo leve: 1 ruído por pixel em vez de 3
      float sway = sin(vUv.x * uRep * 1.7 + uSeed + uT * 1.3) * 0.35;
      #else
      float n = n2(p) * 0.62 + n2(p * 2.31 + 5.7) * 0.38;
      float sway = n2(vec2(vUv.x * uRep * 0.5 + uSeed, uT * 1.3)) - 0.5;
      #endif
      float ex = abs(fract(vUv.x) * 2.0 - 1.0);
      // línguas de fogo separadas: a base é cheia, o meio vira labaredas e só algumas pontas chegam no alto
      float shape = n * 1.4 - 0.42 - pow(y, uFall) * 0.95 + (1.0 - y) * uBase + sway * 0.14 - uEdge * ex * ex * (0.55 + y);
      if (shape <= 0.0) discard;
      float h = clamp(shape * 1.5 + (1.0 - y) * 0.12, 0.0, 1.0);
      float a = uOp * smoothstep(0.0, 0.18, shape) * (0.5 + 0.5 * vEdge) * smoothstep(0.0, 0.06, y + 0.02);
      gl_FragColor = fireOut(fireCol(h, vUv.x * 1.0 + y * 0.25 + uT * 0.45 + uHue) * (0.55 + 0.45 * h), a);
    }`;
  const baseSheet = new T.ShaderMaterial({
    vertexShader: SHEET_VS, fragmentShader: SHEET_FS, transparent: true, depthWrite: false, ...BL, side: T.DoubleSide, forceSinglePass: true, // 1 desenho só (frente e verso juntos)
    uniforms: { uT, uWave: { value: 0.25 }, uSeed: { value: 0 }, uRep: { value: 8 }, uSpd: { value: 2.2 }, uOp: { value: 0.9 }, uFall: { value: 1.3 }, uScaleY: { value: 2.2 }, uBase: { value: 0.3 }, uEdge: { value: 0 },
      uC0: { value: colV(PAL.fire[0]) }, uC1: { value: colV(PAL.fire[1]) }, uC2: { value: colV(PAL.fire[2]) }, uC3: { value: colV(PAL.fire[3]) }, uRainbow: { value: 0 }, uHue: { value: 0 }, uDark: { value: 0.5 } },
  });
  LF.sheetMat = (pal = 'fire', o = {}) => {
    const m = baseSheet.clone();
    m.uniforms.uT = uT; if (o.low != null ? o.low : low()) m.defines.LOW = 1;
    setPal(m, pal);
    m.uniforms.uWave.value = o.wave != null ? o.wave : 0.25;
    m.uniforms.uSeed.value = Math.random() * 40;
    m.uniforms.uRep.value = o.rep || 8;
    m.uniforms.uSpd.value = o.spd || 2.2;
    m.uniforms.uOp.value = o.op != null ? o.op : 0.9;
    m.uniforms.uFall.value = o.fall || 1.3;
    m.uniforms.uScaleY.value = o.sy || 2.2;
    m.uniforms.uBase.value = o.base != null ? o.base : 0.3;
    m.uniforms.uRainbow.value = o.rainbow || 0;
    m.uniforms.uHue.value = o.hue || 0;
    m.uniforms.uEdge.value = o.edge || 0;
    if (o.dark != null) m.uniforms.uDark.value = o.dark;
    return m;
  };
  const cylG = (top, bot, seg) => { const key = 'c' + top + '_' + bot + '_' + seg; return geoCache[key] || (geoCache[key] = keep(new T.CylinderGeometry(top, bot, 1, seg, low() ? 3 : 8, true).translate(0, 0.5, 0))); };

  // parede circular de chamas (anel no chão, círculo de fogo, prisão)
  LF.ringWall = (pal = 'fire', o = {}) => {
    const m = new T.Mesh(cylG(1, o.flare || 1, low() ? 28 : 56), LF.sheetMat(pal, Object.assign({ rep: o.rep || 14, sy: 1.6, fall: 1.1 }, o)));
    return m;
  };
  // anel de fogo que se expande (eRing): parede baixa que corre pra fora
  LF.expand = (ctr, r1, dur, pal = 'fire', o = {}) => {
    const h = o.h || 1.4, m = LF.ringWall(pal, { rep: 18, op: 0.95, flare: 1.15 });
    m.position.copy(ctr).setY(0.02);
    return LF.temp(m, dur, (e, k) => { const r = G.lerp(0.5, r1, G.E.cubic(k)); m.scale.set(r, h * (1 - k * 0.6) * Math.min(1, k * 6), r); m.material.uniforms.uOp.value = 0.95 * (1 - k * k); });
  };
  // coluna de fogo que sobe do chão (erupção, pilar)
  LF.column = (pos, r, h, dur, pal = 'fire', o = {}) => {
    const g = new T.Group(); g.position.copy(pos).setY(pos.y || 0);
    const op = o.op || 0.95;
    const outer = new T.Mesh(cylG(0.55, 1, low() ? 20 : 36), LF.sheetMat(pal, { rep: 6, sy: 1.4, spd: 4.5, fall: 1.6, base: 0.45, op, rainbow: o.rainbow || 0, wave: 0.4 }));
    g.add(outer);
    let inner = null;
    if (!low() && !o.noInner) { inner = new T.Mesh(cylG(0.4, 0.7, 20), LF.sheetMat(pal === 'fire' ? 'hot' : pal, { rep: 4, sy: 1.8, spd: 6, fall: 2, base: 0.6, op: 0.9, dark: 0.3, rainbow: o.rainbow ? o.rainbow * 0.6 : 0 })); g.add(inner); }
    return LF.temp(g, dur, (e, k) => {
      const rise = G.E.out(Math.min(1, k * 4)), fall = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      outer.scale.set(r * (1 - k * 0.35), h * rise, r * (1 - k * 0.35)); outer.rotation.y += 0.08;
      outer.material.uniforms.uOp.value = op * fall;
      if (inner) { inner.scale.set(r * 0.6, h * 1.05 * rise, r * 0.6); inner.rotation.y -= 0.12; inner.material.uniforms.uOp.value = 0.9 * fall; }
    });
  };
  // explosão de fogo viva: casca que estoura com labaredas para fora e um miolo branco
  LF.burst = (pos, r, pal = 'fire', o = {}) => {
    const dur = o.dur || 0.45, g = new T.Group(); g.position.copy(pos);
    const shell = new T.Mesh(LF.sphere(r > 1.2), LF.shellMat(pal, { amp: 0.55, tongue: 0.8, freq: 2.8, spd: 5, op: 0.9, rainbow: o.rainbow || 0 }));
    g.add(shell);
    const core = new T.Mesh(LF.sphere(false), LF.shellMat(pal === 'fire' ? 'hot' : pal, { amp: 0.3, tongue: 0.5, freq: 2.6, spd: 6, op: 1, core: 1, dark: 0.3, rainbow: o.rainbow ? 0.5 : 0 }));
    g.add(core);
    // labaredas espalham pra fora: a direção das pontas é "para fora" (normal), então uDir sobe aos poucos
    shell.material.uniforms.uDir.value.set(0, 1, 0);
    return LF.temp(g, dur, (e, k) => {
      const s = r * (0.25 + 0.85 * G.E.out(Math.min(1, k * 2.2)));
      shell.scale.setScalar(s); core.scale.setScalar(s * 0.55 * (1 - k));
      shell.material.uniforms.uOp.value = 0.9 * (1 - k) * (1 - k * 0.3);
      shell.material.uniforms.uTongue.value = 0.8 + k * 0.8;
      core.material.uniforms.uOp.value = 1 - k;
    });
  };
  // labareda solta (duas folhas cruzadas): mãos, rastros, chão em brasa
  const flickG = (() => { let g = null; return () => g || (g = keep((() => {
    const a = new T.PlaneGeometry(1, 1, 1, low() ? 2 : 4).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2);
    const pos = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]);
    const uv = new Float32Array([...a.attributes.uv.array, ...b.attributes.uv.array]);
    const nr = new Float32Array([...a.attributes.normal.array, ...b.attributes.normal.array]);
    const ia = a.index.array, off = a.attributes.position.count, idx = [...ia, ...Array.from(b.index.array, (x) => x + off)];
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(pos, 3)); g2.setAttribute('uv', new T.BufferAttribute(uv, 2)); g2.setAttribute('normal', new T.BufferAttribute(nr, 3)); g2.setIndex(idx);
    return g2;
  })())); })();
  LF.flick = (pos, size, life, pal = 'fire', o = {}) => {
    const m = new T.Mesh(flickG(), LF.sheetMat(pal, { rep: 1, sy: 1.4, spd: 3.5, fall: 1.1, base: 0.32, op: o.op || 0.95, wave: 0.05, rainbow: o.rainbow || 0, hue: o.hue || 0, edge: 1.3 }));
    m.position.copy(pos); m.rotation.y = Math.random() * 3;
    const w = size * (o.w || 0.7);
    if (o.dir) { m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), o.dir.clone().normalize()); }
    return LF.temp(m, life, (e, k, dt) => {
      if (o.follow) o.follow(m);
      const s = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      m.scale.set(w * (0.6 + s * 0.4), size * (0.3 + s * 0.9), w * (0.6 + s * 0.4));
      if (o.rise) m.position.y += o.rise * dt;
      m.material.uniforms.uOp.value = (o.op || 0.95) * Math.min(1, (1 - k) * 2.5);
    });
  };
  // arco/lâmina de fogo (chicote, corte, disco): toro com casca de fogo; as labaredas vão para trás do giro
  LF.arcMesh = (r, span, th, pal = 'fire', o = {}) => {
    const geo = new T.TorusGeometry(r, th, low() ? 6 : 10, low() ? 28 : 64, span);
    const m = new T.Mesh(geo, LF.shellMat(pal, { amp: 0.6, tongue: o.tongue || 2.2, freq: 3.2 / Math.max(0.6, r), spd: 4.5, op: 0.9 }));
    return m;
  };
  LF.arc = (ctr, r, a0, a1, y, o = {}) => {
    const pal = o.pal || 'fire', span = Math.abs(a1 - a0);
    const m = LF.arcMesh(r, span, o.th || 0.12, pal, o);
    m.position.set(ctr.x, y, ctr.z);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.min(a0, a1);
    if (o.tilt) m.rotation.y = o.tilt;
    const spin = o.spin || 6, life = o.life || 0.35;
    m.material.uniforms.uDir.value.set(0, 1, 0);
    return LF.temp(m, life, (e, k, dt) => { m.rotation.z += spin * dt; const s = 1 + k * (o.grow || 0.2); m.scale.set(s, s, 1 + k * 2); m.material.uniforms.uOp.value = 0.92 * (1 - k * k); });
  };
  // cone de chamas (lança-chamas): segue quem sopra até acabar
  LF.cone = (getFrom, getDir, range, dur, pal = 'fire', o = {}) => {
    const geo = cylG(o.wide || 0.55, 0.06, low() ? 18 : 32);
    const g = new T.Group();
    const out = new T.Mesh(geo, LF.sheetMat(pal, { rep: 5, sy: 1.3, spd: 7, fall: 1.5, base: 0.5, op: 0.9, wave: 0.6 })); g.add(out);
    let inner = null;
    if (!low()) { inner = new T.Mesh(cylG(0.28, 0.04, 16), LF.sheetMat(pal === 'fire' ? 'hot' : pal, { rep: 3, sy: 1.6, spd: 9, fall: 2.2, base: 0.7, op: 0.9, wave: 0.3, dark: 0.3 })); g.add(inner); }
    const up = new T.Vector3(0, 1, 0), dv = new T.Vector3();
    let gone = 0;
    return LF.temp(g, dur + 0.25, (e, k, dt) => {
      const t = k * (dur + 0.25);
      const alive = o.alive ? o.alive() : true;
      if (!alive || t > dur) gone = Math.min(1, gone + dt * 5);
      g.position.copy(getFrom());
      dv.copy(getDir()).normalize();
      g.quaternion.setFromUnitVectors(up, dv);
      const grow = Math.min(1, t * 5), len = range * grow * (1 - gone * 0.4);
      out.scale.set(range * 0.55 * grow, len, range * 0.55 * grow);
      out.material.uniforms.uOp.value = 0.9 * (1 - gone);
      if (inner) { inner.scale.set(range * 0.5 * grow, len * 0.75, range * 0.5 * grow); inner.material.uniforms.uOp.value = 0.9 * (1 - gone); }
    });
  };
  // aura de fogo em volta do corpo (segue o lutador)
  LF.aura = (f, dur, pal = 'fire', o = {}) => {
    const m = new T.Mesh(LF.sphere(false), LF.shellMat(pal, { amp: 0.25, tongue: o.tongue || 1.3, freq: 2.4, spd: 3.4, op: o.op || 0.5 }));
    const sx = o.sx || 0.62, sy = o.sy || 1.05;
    return LF.temp(m, dur, (e, k) => {
      m.position.set(f.pos.x, f.pos.y + 0.95, f.pos.z);
      const s = Math.min(1, k * dur * 5) * Math.min(1, (1 - k) * dur * 4);
      m.scale.set(sx * s, sy * s, sx * s);
      m.material.uniforms.uOp.value = (o.op || 0.5) * s;
      if (f.state === 'dead') m.visible = false;
    });
  };

  // ======================================================================
  // 3) DRAGÃO DE FOGO VIVO
  //  Corpo = um cilindro cujos anéis são colocados ao longo da "espinha" (pontos que seguem o caminho da cabeça).
  //  Tudo é feito no vertex shader: 1 desenho para o corpo inteiro, com crina, escamas e labaredas.
  // ======================================================================
  const NS = 32;
  const SPINE_VS = `
    uniform vec3 uSp[${NS}]; uniform float uRad; uniform float uT; uniform float uSeed; uniform float uTongue; uniform float uMane;
    varying float vHeat; varying float vEdge; varying float vN; varying float vHue; varying float vU;
    ${NOISE}
    void main(){
      float u = clamp(0.5 - position.y, 0.0, 1.0);
      float f = u * ${NS - 1}.0; int i = int(floor(f)); float fr = f - float(i);
      int j = i + 1; if (j > ${NS - 1}) j = ${NS - 1};
      vec3 p0 = uSp[i]; vec3 p1 = uSp[j];
      vec3 ctr = mix(p0, p1, fr);
      int ia = i > 0 ? i - 1 : 0;
      vec3 tng = uSp[j] - uSp[ia]; tng = length(tng) > 1e-4 ? normalize(tng) : vec3(0.0, 0.0, 1.0);
      vec3 upv = abs(tng.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 side = normalize(cross(tng, upv)); vec3 nrm = normalize(cross(side, tng));
      float ang = atan(position.z, position.x);
      vec3 rd = side * cos(ang) + nrm * sin(ang);
      float prof = (u < 0.04 ? mix(0.15, 0.62, u / 0.04) : mix(0.62, 1.0, smoothstep(0.04, 0.22, u))) * (1.0 - smoothstep(0.32, 1.0, u) * 0.9);
      float r = uRad * prof;
      vec3 q = ctr * 0.7 + rd * 1.3 + vec3(0.0, -uT * 3.0, uSeed);
      #ifdef LOW
      float n = n3(q) * 0.8 + 0.1;
      #else
      float n = fb3(q);
      #endif
      float n2v = n3(q * 2.6 + 3.0);
      float top = max(0.0, dot(rd, nrm));
      float spike = pow(1.0 - fract(u * 18.0), 1.5) * smoothstep(0.03, 0.12, u) * (1.0 - smoothstep(0.8, 1.0, u));
      float mane = pow(top, 5.0) * spike * uMane;
      float upf = max(0.0, dot(rd, vec3(0.0, 1.0, 0.0)));
      float tongue = uTongue * (0.35 + u * 0.9) * (0.3 + upf) * n * n2v * 2.2;
      vec3 wp = ctr + rd * r * (1.0 + (n - 0.4) * 0.45 + mane * 1.6) + vec3(0.0, 1.0, 0.0) * r * tongue - tng * r * tongue * 0.6;
      vN = n; vU = u;
      vHeat = clamp(0.88 - u * 0.4 - mane * 0.5 - tongue * 0.35 + (n - 0.45) * 0.7 + (n3(vec3(u * 40.0, ang * 2.0, uT)) - 0.5) * 0.12, 0.0, 1.0);
      vEdge = abs(dot(rd, normalize(cameraPosition - wp)));
      vHue = u * 1.6 + ang * 0.08 + uT * 0.4;
      gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    }`;
  const SPINE_FS = `
    uniform float uOp;
    varying float vHeat; varying float vEdge; varying float vN; varying float vHue; varying float vU;
    ${COLOR}
    void main(){
      float h = clamp(vHeat * (0.35 + 0.65 * pow(vEdge, 0.6)) + (vN - 0.5) * 0.2, 0.0, 1.0);
      float a = uOp * smoothstep(0.04, 0.3, h) * (0.5 + 0.5 * vEdge) * (1.0 - smoothstep(0.88, 1.0, vU) * 0.7);
      gl_FragColor = fireOut(fireCol(h, vHue), a);
    }`;
  const spineBase = new T.ShaderMaterial({
    vertexShader: SPINE_VS, fragmentShader: SPINE_FS, transparent: true, depthWrite: false, ...BL, side: T.DoubleSide, forceSinglePass: true,
    uniforms: { uT, uSp: { value: [] }, uRad: { value: 0.5 }, uSeed: { value: 0 }, uTongue: { value: 1 }, uMane: { value: 1 }, uOp: { value: 0.9 },
      uC0: { value: colV(PAL.fire[0]) }, uC1: { value: colV(PAL.fire[1]) }, uC2: { value: colV(PAL.fire[2]) }, uC3: { value: colV(PAL.fire[3]) }, uRainbow: { value: 0 }, uHue: { value: 0 }, uDark: { value: 0.5 } },
  });
  // asa de chama: leque de triângulos com uv (v = da raiz para a ponta), as chamas correm para a borda
  const wingGeo = () => geoCache.wing || (geoCache.wing = keep((() => {
    const N = low() ? 5 : 9, R = low() ? 3 : 6, pos = [], uv = [], idx = [];
    // ossos do leque: ângulos de -10° a 75°, comprimento decrescente
    for (let b = 0; b <= N; b++) {
      const a = (-0.2 + (b / N) * 1.6), L = 1 - (b / N) * 0.4;
      for (let s = 0; s <= R; s++) {
        const t = s / R; const sag = Math.sin(t * Math.PI) * 0.12 * (b % 2 ? 1 : 0.4);
        pos.push(Math.cos(a) * L * t, -sag + t * 0.15, -Math.sin(a) * L * t);
        uv.push(b / N, t);
      }
    }
    for (let b = 0; b < N; b++) for (let s = 0; s < R; s++) { const a = b * (R + 1) + s, c = a + R + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  })()));

  // o: rad, len, pal, rainbow, wings, mane, op
  LF.dragon = (o = {}) => {
    const rad = o.rad || 0.5, len = o.len || 8, pal = o.pal || 'fire', rb = o.rainbow || 0;
    const root = new T.Group();
    // corpo
    const bodyG = geoCache['body' + low()] || (geoCache['body' + low()] = keep(new T.CylinderGeometry(1, 1, 1, low() ? 10 : 16, low() ? 48 : 120, true)));
    const mat = spineBase.clone(); mat.uniforms.uT = uT; setPal(mat, pal); if (low()) mat.defines.LOW = 1;
    const sp = []; for (let i = 0; i < NS; i++) sp.push(new T.Vector3());
    mat.uniforms.uSp.value = sp; mat.uniforms.uRad.value = rad; mat.uniforms.uSeed.value = Math.random() * 40; mat.uniforms.uRainbow.value = rb;
    mat.uniforms.uMane.value = o.mane != null ? o.mane : 1; mat.uniforms.uOp.value = o.op || 0.9; mat.uniforms.uTongue.value = o.tongue != null ? o.tongue : 0.55;
    const body = new T.Mesh(bodyG, mat); body.frustumCulled = false; root.add(body);
    // cabeça (olha para +Z): crânio, focinho, sobrancelhas, mandíbula com presas, chifres longos, bigodes, crina de chama e olhos acesos
    const head = new T.Group(); root.add(head);
    const HS = (o.head || 1.85) * rad;
    const hp = pal === 'fire' ? 'head' : pal;
    const hm = LF.shellMat(hp, { amp: 0.16, tongue: 0.55, freq: 3.2, spd: 4, op: 0.85, solid: 0.3, dark: 0.8, rainbow: rb });           // crânio/focinho: forma firme
    const mn = LF.shellMat(pal === 'fire' ? 'red' : pal, { amp: 0.3, tongue: 1.7, freq: 2.6, spd: 5, op: 0.7, rainbow: rb }); // crina: labaredas para trás
    const hrn = LF.shellMat(hp, { amp: 0.06, tongue: 0.2, freq: 4, spd: 3, op: 0.95, solid: 1, dark: 0.85, rainbow: rb });          // chifres, presas, bigodes
    const hot = LF.shellMat(pal === 'fire' ? 'hot' : pal, { amp: 0.18, tongue: 0.4, freq: 3, spd: 4, op: 0.5, core: 0.3, dark: 0.3, rainbow: rb * 0.5 });
    const S = LF.sphere(false);
    const part = (m, sx, sy, sz, x, y, z, parent = head) => { const p = new T.Mesh(S, m); p.scale.set(sx * HS, sy * HS, sz * HS); p.position.set(x * HS, y * HS, z * HS); parent.add(p); return p; };
    part(hm, 0.78, 0.6, 0.9, 0, 0.12, 0);              // crânio
    part(hm, 0.46, 0.32, 0.85, 0, 0.04, 1.0);          // focinho
    part(hot, 0.34, 0.24, 0.7, 0, 0.1, 0.55);          // brilho interno
    for (const s of [-1, 1]) { const b = part(hm, 0.2, 0.11, 0.5, s * 0.34, 0.44, 0.5); b.rotation.set(0.25, s * 0.3, 0); } // sobrancelhas
    const mane = part(mn, 0.7, 0.55, 0.55, 0, 0.3, -0.45); // crina de fogo saindo da nuca
    const jaw = new T.Group(); jaw.position.set(0, -0.2 * HS, 0.2 * HS); head.add(jaw);
    part(hm, 0.4, 0.13, 0.88, 0, -0.06, 0.78, jaw);    // mandíbula
    const mouthGlow = part(hot, 0.28, 0.1, 0.65, 0, 0.02, 0.75, jaw);
    const hornG = geoCache.horn || (geoCache.horn = keep(new T.ConeGeometry(0.2, 1, 6, 4).translate(0, 0.5, 0)));
    const cone = (m, sx, sy, x, y, z, rx, ry, rz, parent = head) => { const h = new T.Mesh(hornG, m); h.scale.set(HS * sx, HS * sy, HS * sx); h.position.set(x * HS, y * HS, z * HS); h.rotation.set(rx, ry, rz); parent.add(h); return h; };
    for (const s of [-1, 1]) {
      // (o cone aponta para +Y; Rz abre para o lado e Rx deita para trás)
      cone(hrn, 1.15, 1.7, s * 0.3, 0.5, -0.15, -1.2, 0, -s * 0.26);      // chifre longo para trás e para cima
      cone(hrn, 0.7, 0.85, s * 0.45, 0.3, 0.05, -1.31, 0, -s * 0.68);     // chifre menor, mais aberto
      cone(hrn, 0.42, 1.8, s * 0.3, -0.02, 1.55, -1.71, 0, -s * 0.79);    // bigode: para trás, para fora e um pouco para baixo
      cone(hrn, 0.42, 0.42, s * 0.2, -0.08, 1.62, Math.PI, 0, 0);          // presa de cima
      cone(hrn, 0.36, 0.34, s * 0.18, 0.02, 1.4, 0, 0, 0, jaw);           // presa de baixo
    }
    const eyeM = new T.MeshBasicMaterial({ color: pal === 'blue' ? 0xe8f8ff : 0xfff0a0, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending });
    for (const s of [-1, 1]) { const e = new T.Mesh(LF.sphere(false), eyeM); e.scale.set(0.17 * HS, 0.1 * HS, 0.24 * HS); e.position.set(s * 0.4 * HS, 0.33 * HS, 0.62 * HS); e.rotation.set(0.1, s * 0.5, s * -0.25); head.add(e); }
    // asas de chama (opcional)
    const wings = [];
    if (o.wings) {
      const wl = new T.Group(); root.add(wl);
      for (const s of [-1, 1]) {
        const piv = new T.Group(); wl.add(piv);
        const w = new T.Mesh(wingGeo(), LF.sheetMat(pal === 'fire' ? 'wing' : pal, { rep: 7, sy: 2.6, spd: 3.6, fall: 3, base: 1.0, op: 0.7, wave: 0.15, dark: 0.8, rainbow: rb }));
        w.scale.set(s * len * 0.42, len * 0.32, len * 0.32);
        piv.add(w); wings.push({ piv, s });
      }
      root.userData.wingRoot = wl;
    }
    // caminho da cabeça (para a espinha seguir)
    const path = [];
    const seg = len / (NS - 1);
    const D = {
      root, head, jaw, mat, wings, rad, len, sp, path, flap: 0, jawOpen: 0, roll: 0,
      pos: new T.Vector3(), fwd: new T.Vector3(0, 0, 1),
      // nasce de um ponto: o corpo se desenrola atrás da cabeça (sai da boca, de uma explosão...)
      spawn(p, fwd) { this.pos.copy(p); this.fwd.copy(fwd).normalize(); path.length = 0; path.push(p.clone(), p.clone()); this.clampTail = true; this.sync(); },
      reset(p, fwd) {
        this.clampTail = false;
        this.pos.copy(p); this.fwd.copy(fwd).normalize(); path.length = 0;
        for (let i = 40; i >= 0; i--) path.push(p.clone().addScaledVector(this.fwd, -i * len / 40));
        this.sync();
      },
      // move a cabeça para p olhando para fwd, com inclinação (roll) e asas batendo
      step(p, fwd, dt, roll = 0) {
        this.pos.copy(p); if (fwd.lengthSq() > 1e-6) this.fwd.copy(fwd).normalize(); this.roll = roll;
        const n = path.length; // o último ponto acompanha a cabeça; um ponto novo fica a cada meio segmento
        if (n < 2 || path[n - 2].distanceTo(p) > seg * 0.5) path.push(p.clone()); else path[n - 1].copy(p);
        // corta o caminho velho
        let tot = 0; for (let i = path.length - 1; i > 0; i--) { tot += path[i].distanceTo(path[i - 1]); if (tot > len * 1.3) { path.splice(0, i - 1); break; } }
        this.flap += dt;
        this.sync();
      },
      sync() {
        // amostra a espinha a cada 'seg' metros pelo caminho, da cabeça para a cauda (com ondulação viva)
        let i = path.length - 1, acc = 0, prev = path[i];
        sp[0].copy(path[i]);
        for (let k = 1; k < NS; k++) {
          const want = k * seg;
          while (i > 0) { const d = prev.distanceTo(path[i - 1]); if (acc + d >= want) { sp[k].lerpVectors(prev, path[i - 1], (want - acc) / Math.max(1e-4, d)); break; } acc += d; prev = path[--i]; }
          if (i <= 0) { if (this.clampTail) sp[k].copy(path[0]); else sp[k].copy(path[0]).addScaledVector(this.fwd, -(want - acc)); }
        }
        const t = uT.value;
        for (let k = 1; k < NS; k++) { const w = Math.sin(t * 5 - k * 0.55) * 0.12 * rad * (k / NS) * 3; sp[k].y += w; }
        // cabeça
        head.position.copy(sp[0]);
        _m.lookAt(this.fwd, ZERO, Math.abs(this.fwd.y) > 0.97 ? ZAX : YAX);
        head.quaternion.setFromRotationMatrix(_m);
        _q.setFromAxisAngle(ZAX, this.roll); head.quaternion.multiply(_q);
        jaw.rotation.x = 0.1 + this.jawOpen * 0.75 + Math.sin(t * 9) * 0.04;
        mouthGlow.visible = this.jawOpen > 0.2;
        // as chamas da cabeça escorrem para trás, como num voo
        hm.uniforms.uDir.value.copy(this.fwd).multiplyScalar(-1).add(_v.set(0, 0.55, 0)).normalize();
        mn.uniforms.uDir.value.copy(this.fwd).multiplyScalar(-1).add(_v.set(0, 0.35, 0)).normalize();
        // asas no "ombro" (ponto 4 da espinha), batendo
        if (wings.length) {
          const wr = root.userData.wingRoot, a = sp[4], b = sp[6];
          wr.position.copy(a);
          _v.subVectors(a, b); if (_v.lengthSq() < 1e-6) _v.copy(this.fwd);
          _m.lookAt(_v.normalize(), ZERO, YAX); wr.quaternion.setFromRotationMatrix(_m);
          _q.setFromAxisAngle(ZAX, this.roll * 0.8); wr.quaternion.multiply(_q);
          const fl = Math.sin(this.flap * (this.flapSpd || 7));
          for (const w of wings) { w.piv.rotation.z = w.s * (0.15 + fl * 0.55); w.piv.rotation.y = w.s * 0.25; w.piv.position.x = w.s * rad * 0.5; }
        }
      },
      setOp(a) { mat.uniforms.uOp.value = (o.op || 0.9) * a; hm.uniforms.uOp.value = 0.85 * a; mn.uniforms.uOp.value = 0.7 * a; hrn.uniforms.uOp.value = 0.95 * a; hot.uniforms.uOp.value = 0.5 * a; eyeM.opacity = a; for (const w of wings) w.piv.children[0].material.uniforms.uOp.value = 0.7 * a; },
      mouth(out) { return out.set(0, -0.12 * HS, 1.7 * HS).applyQuaternion(head.quaternion).add(head.position); },
      // ponto do corpo k (0 = cabeça)
      at(k) { return sp[Math.max(0, Math.min(NS - 1, k))]; },
      dispose() { LF.dispose(root); },
    };
    return D;
  };
  // fita em hélice (prisão espiral, redemoinho): raio 1, altura 1; as chamas sobem pela largura da fita
  LF.helixGeo = (turns = 2.25, w = 0.2) => {
    const key = 'hx' + turns + '_' + w + low();
    return geoCache[key] || (geoCache[key] = keep((() => {
      const N = low() ? 90 : 220, pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N, a = s * turns * Math.PI * 2, y = s * (1 - w), x = Math.cos(a), z = Math.sin(a);
        pos.push(x, y, z, x, y + w, z); uv.push(s * turns, 0, s * turns, 1);
        if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    })()));
  };
  // parede reta (quadrado de fogo): largura 1, altura 1, base em y=0
  LF.planeGeo = () => geoCache.pl || (geoCache.pl = keep(new T.PlaneGeometry(1, 1, low() ? 6 : 16, low() ? 3 : 6).translate(0, 0.5, 0)));
  LF.cylGeo = cylG;

  // ---------- programas de shader sempre vivos ----------
  // O three.js apaga o programa de um shader quando o último material que o usa é descartado, e o próximo golpe
  // recompila tudo (no Windows sem placa de vídeo isso travava o jogo a cada golpe de fogo).
  // Três peças sem pixels (um triângulo de área zero) ficam na cena para sempre e seguram os três programas.
  LF.keepAlive = (scene) => {
    if (!scene || scene.getObjectByName('lf-keep')) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(6), 2));
    g.userData.keep = true;
    const sp = []; for (let i = 0; i < NS; i++) sp.push(new T.Vector3(0, 0, i * 0.1));
    const grp = new T.Group(); grp.name = 'lf-keep';
    let left = 0;
    for (const lo of [false, true]) {
      const spine = spineBase.clone(); spine.uniforms.uT = uT; spine.uniforms.uSp.value = sp; if (lo) spine.defines.LOW = 1;
      const extra = lo ? [] : [FX.airMat(0.5), new T.MeshBasicMaterial({ map: FX.crackTex, transparent: true, depthWrite: false }), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })]; // anéis, rachaduras do chão, véus de dois lados
      for (const m of [LF.shellMat('fire', { low: lo }), LF.sheetMat('fire', { low: lo }), spine, ...extra]) {
        const k = new T.Mesh(g, m); k.frustumCulled = false; grp.add(k); left++;
        // depois de desenhar uma vez (programa compilado e guardado pelo main.js), a peça sai da cena
        k.onAfterRender = () => { k.onAfterRender = () => {}; if (--left <= 0) setTimeout(() => { if (G.pinnedN != null) scene.remove(grp); }, 0); };
      }
    }
    scene.add(grp);
  };
  const init0 = FX.init;
  FX.init = (scene, camera) => { init0(scene, camera); LF.keepAlive(scene); };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _v = new T.Vector3(), ZERO = new T.Vector3(), YAX = new T.Vector3(0, 1, 0), ZAX = new T.Vector3(0, 0, 1);
  LF.NS = NS;
})();
