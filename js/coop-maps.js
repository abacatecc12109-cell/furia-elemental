// MAPAS DA CAMPANHA EM DUPLA
// Cada capítulo da campanha tem um cenário próprio em volta da arena (chão, plataforma, borda, enfeites e céu).
// A arena continua do mesmo tamanho (G.ARENA_R): só muda a aparência. Os enfeites ficam FORA da área de luta
// e são juntados em poucas malhas (G.mergeStatic), então o modo leve (PC sem placa de vídeo) aguenta.
// Cada mapa é montado uma vez, na primeira vez que o capítulo aparece, e fica guardado (escondido) depois.
(function () {
  const T = THREE;
  const M = (G.CoopMaps = { cache: {}, cur: null, saved: null });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mat = (c, o = {}) => new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o));
  const glow = (c, o = {}) => new T.MeshBasicMaterial(Object.assign({ color: c }, o));

  // textura do topo da plataforma: anéis de lajes na cor do tema + desenho no centro
  function topTex(t) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), cx = S / 2, base = new T.Color(t.top), hsl = {}; base.getHSL(hsl);
    x.fillStyle = '#' + base.getHexString(); x.fillRect(0, 0, S, S);
    for (let ring = 0; ring < 9; ring++) {
      const r0 = ring * 29, r1 = r0 + 29, n = Math.max(1, Math.round((ring + 0.5) * 6.5));
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * 6.283 + ring * 0.3, a1 = ((i + 1) / n) * 6.283 + ring * 0.3;
        x.fillStyle = `hsl(${hsl.h * 360 + rnd(-6, 6)},${hsl.s * 100}%,${hsl.l * 100 + rnd(-7, 5)}%)`;
        x.beginPath(); x.arc(cx, cx, r1 - 1.5, a0 + 0.01, a1 - 0.01); x.arc(cx, cx, Math.max(0, r0 + 1.5), a1 - 0.01, a0 + 0.01, true); x.closePath(); x.fill();
      }
    }
    const ac = '#' + new T.Color(t.mark).getHexString();
    x.strokeStyle = ac; x.globalAlpha = 0.6; x.lineWidth = 5;
    x.beginPath(); x.arc(cx, cx, 40, 0, 6.283); x.stroke(); x.beginPath(); x.arc(cx, cx, 100, 0, 6.283); x.stroke();
    const n = t.sym || 4;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.785; x.beginPath(); x.moveTo(cx + Math.cos(a) * 40, cx + Math.sin(a) * 40); x.lineTo(cx + Math.cos(a) * 100, cx + Math.sin(a) * 100); x.stroke(); }
    if (t.cracks) { x.lineWidth = 2.5; x.strokeStyle = t.cracks; x.globalAlpha = 0.85; for (let i = 0; i < 14; i++) { let px = rnd(40, S - 40), py = rnd(40, S - 40); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rnd(-30, 30); py += rnd(-30, 30); x.lineTo(px, py); } x.stroke(); } }
    x.globalAlpha = 1;
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // peças de cenário (todas baratas: poucos lados)
  const GEO = {};
  const geo = (k, f) => GEO[k] || (GEO[k] = f());
  const PIECE = {
    cone: (m, s) => new T.Mesh(geo('cone', () => new T.ConeGeometry(1, 2, 6)), m),
    spike: (m, s) => new T.Mesh(geo('spike', () => new T.ConeGeometry(0.5, 3, 5)), m),
    rock: (m) => new T.Mesh(geo('rock', () => new T.IcosahedronGeometry(1, 0)), m),
    crystal: (m) => new T.Mesh(geo('crys', () => new T.OctahedronGeometry(1, 0)), m),
    pillar: (m) => new T.Mesh(geo('pil', () => new T.CylinderGeometry(0.5, 0.6, 4, 6)), m),
    box: (m) => new T.Mesh(geo('box', () => new T.BoxGeometry(1, 1, 1)), m),
    disc: (m) => new T.Mesh(geo('disc', () => new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2)), m),
    torus: (m) => new T.Mesh(geo('tor', () => new T.TorusGeometry(1, 0.12, 5, 18)), m),
    ball: (m) => new T.Mesh(geo('ball', () => new T.SphereGeometry(1, 8, 6)), m),
  };
  // coloca n peças em volta da arena, entre d0 e d1 de distância do centro
  function scatter(g, kind, m, n, d0, d1, s0, s1, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.even ? (i / n) * 6.283 + (o.off || 0) : Math.random() * 6.283, d = rnd(d0, d1), s = rnd(s0, s1);
      const p = PIECE[kind](m);
      p.position.set(Math.cos(a) * d, (o.y != null ? o.y : 0) + (o.yr ? rnd(0, o.yr) : 0), Math.sin(a) * d);
      if (o.sy) p.scale.set(s, s * o.sy, s); else p.scale.setScalar(s);
      if (o.up) p.position.y += p.scale.y * o.up;
      p.rotation.y = Math.random() * 6.283;
      if (o.tilt) { p.rotation.x = rnd(-o.tilt, o.tilt); p.rotation.z = rnd(-o.tilt, o.tilt); }
      if (o.face) p.lookAt(0, p.position.y, 0);
      p.castShadow = !!o.shadow && d < G.ARENA_R + 8;
      g.add(p);
    }
  }

  // ---------------- Os temas ----------------
  // ground = chão em volta · side/top = plataforma · mark = desenho no centro · sky = cor do céu · build = enfeites
  const R = () => G.ARENA_R;
  const THEME = {
    // Lagoa Congelada: gelo, montes de neve e estalactites de gelo
    water: { ground: 0xe8f2f8, side: 0x9cc4dc, top: 0xbfe2f2, mark: 0x2a6fd0, sky: 0xcfe2ef, cracks: 'rgba(255,255,255,.9)', sym: 6,
      build(g) { const ice = mat(0xa8dcf4, { transparent: true, opacity: 0.85 }), snow = mat(0xf4f8fc);
        scatter(g, 'spike', ice, 22, R() + 1.4, R() + 3, 0.7, 1.4, { up: 1.2, tilt: 0.25, shadow: true });
        scatter(g, 'rock', snow, 26, R() + 5, 60, 1.5, 4, { sy: 0.45 });
        scatter(g, 'cone', mat(0xdce9f2), 18, 120, 180, 22, 40, { sy: 1.6, up: 0.9 });
        scatter(g, 'disc', glow(0x7fc8ec), 6, R() + 6, 40, 4, 9, { y: -0.55 }); } },
    // Cratera em Brasa: rocha escura, lagos de lava e vulcões
    fire: { ground: 0x3a2622, side: 0x4a3028, top: 0x6a4a3a, mark: 0xff6a2a, sky: 0xf0c4a4, cracks: 'rgba(255,110,30,.9)', sym: 5,
      build(g) { const rock = mat(0x2e221e), lava = glow(0xff5a1a);
        scatter(g, 'rock', rock, 30, R() + 1.3, R() + 3, 0.5, 1.1, { shadow: true });
        scatter(g, 'disc', lava, 10, R() + 5, 45, 2.5, 7, { y: -0.55 });
        scatter(g, 'spike', rock, 18, R() + 6, 50, 1.2, 3, { up: 1.2, tilt: 0.2 });
        scatter(g, 'cone', mat(0x3e2a24), 14, 130, 190, 25, 45, { sy: 1.2, up: 0.9 });
        scatter(g, 'disc', lava, 8, 120, 190, 5, 8, { y: 40 }); } },
    // Picos do Vento: montanhas altas, pilares de pedra clara e nuvens
    air: { ground: 0x9ab68a, side: 0xb8b0a0, top: 0xd8d2c2, mark: 0x2f9db3, sky: 0xe4f2f6, sym: 4,
      build(g) { const st = mat(0xd8d0c0), cloud = mat(0xffffff, { flatShading: false });
        scatter(g, 'pillar', st, 8, R() + 1.4, R() + 1.4, 0.7, 0.8, { even: true, up: 0.5, shadow: true });
        scatter(g, 'torus', glow(0x2f9db3), 8, R() + 1.4, R() + 1.4, 0.5, 0.5, { even: true, y: 4.2, face: true });
        scatter(g, 'ball', cloud, 26, 30, 110, 3, 7, { y: 6, yr: 18, sy: 0.45 });
        scatter(g, 'cone', mat(0xa8b8c4), 22, 110, 180, 20, 34, { sy: 2.4, up: 0.9 }); } },
    // Pântano de Cinzas: água parada escura, árvores mortas e névoa
    smoke: { ground: 0x3c3a3e, side: 0x4a4650, top: 0x6a6670, mark: 0x9b8cd8, sky: 0xbab2c4, sym: 3,
      build(g) { const dead = mat(0x2a2628), bog = glow(0x4a4458);
        scatter(g, 'disc', bog, 12, R() + 4, 45, 3, 8, { y: -0.55 });
        scatter(g, 'spike', dead, 34, R() + 3, 60, 0.6, 1.4, { up: 1.2, tilt: 0.35, sy: 2 });
        scatter(g, 'ball', mat(0x8a8494, { flatShading: false, transparent: true, opacity: 0.55 }), 18, R() + 6, 70, 3, 6, { y: 0.5, sy: 0.35 });
        scatter(g, 'cone', mat(0x5a5660), 16, 120, 180, 20, 35, { up: 0.9 }); } },
    // Ninho de Seda: casulos, pilares e fios de teia em volta
    web: { ground: 0x4a4048, side: 0x3a3238, top: 0x8a8088, mark: 0xf4f4ff, sky: 0xd8d0d8, sym: 8,
      build(g) { const silk = mat(0xf0eef4), dark = mat(0x2a2228);
        scatter(g, 'pillar', dark, 10, R() + 1.4, R() + 1.4, 0.6, 0.8, { even: true, up: 0.5, shadow: true });
        const n = 10, line = mat(0xffffff);
        for (let i = 0; i < n; i++) { // fios entre um pilar e o próximo
          const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, r = R() + 1.4;
          const p1 = new T.Vector3(Math.cos(a) * r, 3.2, Math.sin(a) * r), p2 = new T.Vector3(Math.cos(b) * r, 3.2, Math.sin(b) * r);
          const f = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, p1.distanceTo(p2), 4), line);
          f.position.copy(p1).add(p2).multiplyScalar(0.5); f.lookAt(p2); f.rotateX(Math.PI / 2); g.add(f);
        }
        scatter(g, 'ball', silk, 22, R() + 4, 50, 0.8, 1.6, { sy: 1.7, y: 0.6 });
        scatter(g, 'spike', dark, 24, R() + 6, 60, 1, 2.2, { up: 1.2, tilt: 0.3, sy: 2.2 });
        scatter(g, 'cone', mat(0x4a3e48), 16, 120, 180, 18, 30, { sy: 1.8, up: 0.9 }); } },
    // Observatório Estelar: noite, cristais violetas e estrelas no céu
    star: { ground: 0x1e2236, side: 0x2a2e46, top: 0x3e4262, mark: 0xd9a83a, sky: 0x1a1d33, sym: 5, night: true,
      build(g) { const cr = mat(0xb48cff, { emissive: 0x3a2266 }), gold = glow(0xd9a83a);
        scatter(g, 'crystal', cr, 16, R() + 1.4, R() + 2.5, 0.6, 1.2, { sy: 2, up: 1, shadow: true });
        scatter(g, 'torus', gold, 6, R() + 8, R() + 8, 2.5, 2.5, { even: true, y: 4, face: true });
        scatter(g, 'crystal', cr, 26, R() + 8, 70, 1, 3, { sy: 2.5, up: 1 });
        scatter(g, 'ball', glow(0xffffff), 90, 150, 240, 0.4, 1.1, { y: 30, yr: 120 });
        scatter(g, 'cone', mat(0x262a40), 16, 120, 190, 20, 40, { up: 0.9 }); } },
    // Torres Trovejantes: metal, para-raios e céu de tempestade
    volt: { ground: 0x2e3440, side: 0x3e4656, top: 0x5a6476, mark: 0xffd84a, sky: 0x5a6070, cracks: 'rgba(255,230,90,.85)', sym: 4,
      build(g) { const metal = mat(0x6a7486), y = glow(0xfff27a);
        scatter(g, 'pillar', metal, 6, R() + 1.6, R() + 1.6, 0.5, 0.5, { even: true, sy: 1.8, up: 0.9, shadow: true });
        scatter(g, 'ball', y, 6, R() + 1.6, R() + 1.6, 0.45, 0.45, { even: true, y: 7.4 });
        scatter(g, 'box', metal, 18, R() + 8, 70, 2, 5, { sy: 3, up: 0.5 });
        scatter(g, 'box', mat(0x3a4250), 18, 110, 180, 10, 20, { sy: 4, up: 0.5 });
        scatter(g, 'ball', mat(0x4a5060, { flatShading: false }), 20, 30, 120, 6, 12, { y: 30, yr: 15, sy: 0.4 }); } },
    // Planalto da Tempestade: grama molhada, pedras e nuvens escuras baixas
    weather: { ground: 0x4a6a50, side: 0x6a7470, top: 0x8a9690, mark: 0x9ad0ff, sky: 0x8a96a6, sym: 6,
      build(g) { const st = mat(0x6a7072), cl = mat(0x5a6270, { flatShading: false });
        scatter(g, 'rock', st, 24, R() + 1.4, R() + 3, 0.5, 1.2, { shadow: true });
        scatter(g, 'pillar', st, 7, R() + 1.5, R() + 1.5, 0.6, 0.7, { even: true, up: 0.5 });
        scatter(g, 'ball', cl, 30, 20, 110, 5, 10, { y: 16, yr: 12, sy: 0.4 });
        scatter(g, 'disc', glow(0x7a98b0), 8, R() + 5, 40, 2, 5, { y: -0.55 });
        scatter(g, 'cone', mat(0x5a6a6a), 18, 110, 180, 18, 32, { sy: 1.6, up: 0.9 }); } },
    // Bosque Eclipsado: árvores negras, lua escura e brilho roxo
    umbra: { ground: 0x16121c, side: 0x221c2a, top: 0x3a3046, mark: 0x7a3cff, sky: 0x2a2236, sym: 3, night: true,
      build(g) { const black = mat(0x0e0c12), pur = mat(0x7a3cff, { emissive: 0x3a1a80 });
        scatter(g, 'spike', black, 30, R() + 2, 60, 0.8, 1.8, { up: 1.2, sy: 2.4, tilt: 0.2 });
        scatter(g, 'crystal', pur, 14, R() + 1.4, R() + 3, 0.4, 0.8, { sy: 2, up: 1 });
        const moon = new T.Mesh(new T.SphereGeometry(18, 16, 12), glow(0x2a1a40)); moon.position.set(60, 70, 160); g.add(moon);
        const halo = new T.Mesh(new T.TorusGeometry(19, 1.2, 6, 32), glow(0xc8a8ff)); halo.position.copy(moon.position); halo.lookAt(0, 0, 0); g.add(halo);
        scatter(g, 'cone', mat(0x1a1622), 16, 120, 180, 20, 36, { up: 0.9 }); } },
    // Biblioteca do Destino: estantes gigantes e engrenagens/anéis flutuando
    causa: { ground: 0x3a2e28, side: 0x6a5a4a, top: 0xc8b89a, mark: 0xc8283a, sky: 0xd8c8b8, sym: 12,
      build(g) { const wood = mat(0x5a3e2a), book = [mat(0xc8283a), mat(0x2a4a8a), mat(0xd9a83a), mat(0x3a6a3a)];
        for (let i = 0; i < 14; i++) { // estantes
          const a = (i / 14) * 6.283, r = R() + 4.5, sh = new T.Mesh(PIECE.box(wood).geometry, wood);
          sh.scale.set(4, 9, 1); sh.position.set(Math.cos(a) * r, 4, Math.sin(a) * r); sh.lookAt(0, 4, 0); g.add(sh);
          for (let k = 0; k < 4; k++) { const b = new T.Mesh(PIECE.box(wood).geometry, book[(i + k) % 4]); b.scale.set(3.4, 1.4, 0.4); b.position.copy(sh.position); b.position.y = 1.3 + k * 2.1; b.rotation.copy(sh.rotation); b.translateZ(0.55); g.add(b); }
        }
        scatter(g, 'torus', glow(0xc8283a), 10, 20, 50, 2, 4, { y: 10, yr: 12, tilt: 1.2 });
        scatter(g, 'box', mat(0x4a3a2e), 14, 110, 180, 12, 22, { sy: 3, up: 0.5 }); } },
    // Santuário Celeste: chão branco, colunas e anéis de luz
    heaven: { ground: 0xe8eef0, side: 0xd8d4c8, top: 0xf2efe6, mark: 0x2a7a4a, sky: 0xf2f6ff, sym: 8,
      build(g) { const wh = mat(0xf4f2ea), gl = glow(0xbff7d8);
        scatter(g, 'pillar', wh, 12, R() + 1.4, R() + 1.4, 0.6, 0.7, { even: true, sy: 1.3, up: 0.65, shadow: true });
        scatter(g, 'torus', gl, 5, 0, 0, 1, 1, { y: 22, yr: 0 });
        g.children.slice(-5).forEach((t, i) => { t.scale.setScalar(R() + 6 + i * 6); t.rotation.set(Math.PI / 2, 0, 0); t.position.y = 22 + i * 4; });
        scatter(g, 'ball', mat(0xffffff, { flatShading: false }), 30, 30, 130, 4, 9, { y: -1, yr: 4, sy: 0.4 });
        scatter(g, 'cone', mat(0xdce4ea), 14, 130, 190, 20, 36, { up: 0.9 }); } },
    // Cratera do Meteoro: rocha verde-acinzentada, cristais verdes brilhantes e peças de metal
    omni: { ground: 0x3a4436, side: 0x4a5048, top: 0x6a7266, mark: 0x3aff6a, sky: 0xb8d0b0, cracks: 'rgba(60,255,110,.8)', sym: 4,
      build(g) { const gr = glow(0x3aff6a), rock = mat(0x4a5246), metal = mat(0x8a96a0);
        scatter(g, 'crystal', gr, 18, R() + 1.4, R() + 3, 0.4, 0.9, { sy: 2.2, up: 1 });
        scatter(g, 'rock', rock, 26, R() + 4, 60, 1.5, 4, { sy: 0.6 });
        scatter(g, 'box', metal, 10, R() + 6, 40, 1.2, 3, { tilt: 0.6, up: 0.4 });
        const m = new T.Mesh(new T.IcosahedronGeometry(9, 0), mat(0x2a3028)); m.position.set(-50, 2, 70); g.add(m);
        scatter(g, 'cone', mat(0x4a5444), 16, 120, 180, 18, 34, { up: 0.9 }); } },
    // Fenda do Tempo: chão rachado em vermelho, pedaços flutuando no ar e céu carmesim
    lapse: { ground: 0x3a1820, side: 0x4a2028, top: 0x7a4a50, mark: 0xff3050, sky: 0xd8a8b0, cracks: 'rgba(255,40,70,.9)', sym: 12,
      build(g) { const rock = mat(0x5a2a32), red = glow(0xe0203e);
        scatter(g, 'rock', rock, 30, R() + 3, 50, 0.8, 2.5, { y: 2, yr: 14, tilt: 3 });
        scatter(g, 'crystal', red, 14, R() + 1.4, R() + 2.5, 0.3, 0.7, { sy: 2.5, up: 1 });
        scatter(g, 'torus', red, 6, 40, 80, 6, 10, { y: 20, yr: 30, tilt: 1.5 });
        scatter(g, 'cone', mat(0x4a2028), 16, 120, 180, 20, 40, { up: 0.9 }); } },
  };
  M.THEME = THEME;

  function build(el) {
    const t = THEME[el], g = new T.Group();
    const ground = new T.Mesh(new T.CircleGeometry(260, 48), mat(t.ground, { flatShading: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.58; ground.receiveShadow = true; g.add(ground);
    const r = G.ARENA_R;
    const plat = new T.Mesh(new T.CylinderGeometry(r + 0.6, r + 1.4, 1.2, 48), [mat(t.side), new T.MeshLambertMaterial({ map: topTex(t) }), mat(t.side)]);
    plat.position.y = -0.6; plat.receiveShadow = true; g.add(plat);
    const rim = mat(new T.Color(t.side).multiplyScalar(0.8).getHex());
    scatter(g, 'rock', rim, 40, r + 1.05, r + 1.15, 0.32, 0.5, { even: true });
    t.build(g);
    G.mergeStatic(g, 2); // junta os enfeites (o chão e a plataforma ficam como estão)
    g.visible = false; g.userData.el = el;
    G.scene.add(g);
    if (G.Q.low && G.lowOf) g.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material = G.lowOf(o.material); });
    return g;
  }

  // liga o mapa do capítulo (el = estilo do capítulo; sem tema = arena original)
  M.apply = function (el) {
    const want = THEME[el] ? el : null;
    if (this.cur === want) return;
    if (this.cur) this.cache[this.cur].visible = false;
    if (!want) { this.restore(); return; }
    if (!this.saved) this.saved = { bg: G.scene.background, sky: G.sky ? G.sky.visible : false };
    const g = this.cache[want] || (this.cache[want] = build(want));
    g.visible = true; this.cur = want;
    for (const o of G.arenaObjs || []) o.visible = false;
    if (G.sky) G.sky.visible = false;
    G.scene.background = new T.Color(THEME[want].sky);
  };
  M.restore = function () {
    if (this.cur) this.cache[this.cur].visible = false;
    this.cur = null;
    for (const o of G.arenaObjs || []) o.visible = true;
    if (this.saved) {
      G.scene.background = this.saved.bg; if (G.sky) G.sky.visible = this.saved.sky && !G.Q.low;
      if (G.Q.low && !G.scene.background) G.scene.background = new T.Color(0xc9d9e6); // o modo leve ligou no meio da campanha
      this.saved = null;
    }
  };
})();
