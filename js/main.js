// Cena, arena, câmera, entrada e laço principal
(function () {
  const T = THREE, FX = G.FX;

  function stoneTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d');
    x.fillStyle = '#a89a80'; x.fillRect(0, 0, 1024, 1024);
    // anéis de lajes
    const cx = 512, cy = 512;
    for (let ring = 0; ring < 9; ring++) {
      const r0 = ring * 58, r1 = r0 + 58, n = Math.max(1, Math.round((ring + 0.5) * 6.5));
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + ring * 0.3, a1 = ((i + 1) / n) * Math.PI * 2 + ring * 0.3;
        const l = 58 + Math.random() * 14;
        x.fillStyle = `hsl(${32 + Math.random() * 10},${14 + Math.random() * 8}%,${l}%)`;
        x.beginPath(); x.arc(cx, cy, r1 - 3, a0 + 0.01, a1 - 0.01); x.arc(cx, cy, Math.max(0, r0 + 3), a1 - 0.01, a0 + 0.01, true); x.closePath(); x.fill();
      }
    }
    // símbolo central
    x.strokeStyle = 'rgba(70,55,35,.55)'; x.lineWidth = 10;
    x.beginPath(); x.arc(cx, cy, 80, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, 200, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80); x.lineTo(cx + Math.cos(a) * 200, cy + Math.sin(a) * 200); x.stroke(); }
    // sujeira
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(60,45,30,${Math.random() * 0.12})`; x.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 5, 2 + Math.random() * 5); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // junta os enfeites fixos do cenário (pedras, árvores, montanhas) em poucas malhas:
  // o PC faz bem menos "pedidos de desenho" por quadro (isso pesa muito sem placa de vídeo
  // e dobra na tela dividida). Separa em 8 fatias ao redor da arena para cada câmera ainda
  // pular o que está fora da tela. A aparência fica igual.
  function mergeStatic(scene, from) {
    scene.updateMatrixWorld(true);
    const roots = scene.children.slice(from), groups = new Map(), wp = new T.Vector3();
    for (const r of roots) r.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || o === G.sky) return;
      const g = o.geometry; if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
      o.getWorldPosition(wp);
      const sec = Math.floor((Math.atan2(wp.z, wp.x) + Math.PI) / (Math.PI / 4)) % 8;
      const k = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + o.castShadow + o.receiveShadow + '|' + sec;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    });
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const parts = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); return g; });
      const merged = new T.BufferGeometry();
      for (const name in parts[0].attributes) {
        const a0 = parts[0].attributes[name]; let len = 0;
        for (const g of parts) len += g.attributes[name].array.length;
        const arr = new a0.array.constructor(len); let off = 0;
        for (const g of parts) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; }
        merged.setAttribute(name, new T.BufferAttribute(arr, a0.itemSize, a0.normalized));
      }
      merged.computeBoundingSphere();
      const m = new T.Mesh(merged, list[0].material);
      m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.matrixAutoUpdate = false;
      scene.add(m);
      for (const o of list) o.parent.remove(o);
      for (const g of parts) g.dispose();
    }
    for (const r of roots) if (r.isGroup && !r.children.length) scene.remove(r); // árvores que ficaram vazias
  }

  G.mergeStatic = mergeStatic; // os mapas da campanha (coop-maps.js) também juntam os enfeites
  function buildArena(scene) {
    const R = G.ARENA_R, from = scene.children.length, before = new Set(scene.children);
    // céu
    const skyG = new T.SphereGeometry(300, 32, 16);
    const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: {}, vertexShader: 'varying vec3 vp; void main(){ vp=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vp; void main(){ float h=normalize(vp).y; vec3 a=vec3(.98,.86,.66), b=vec3(.42,.66,.92), c=vec3(.75,.7,.62); vec3 col=h>0.?mix(a,b,pow(h,.55)):c; gl_FragColor=vec4(col,1.); }' });
    G.sky = new T.Mesh(skyG, skyM); scene.add(G.sky);
    scene.fog = new T.Fog(0xe9d9bc, 60, 220);
    // chão em volta
    const ground = new T.Mesh(new T.CircleGeometry(260, 48), new T.MeshStandardMaterial({ color: 0x8f9a5a, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.6; ground.receiveShadow = true; scene.add(ground);
    // plataforma
    const plat = new T.Mesh(new T.CylinderGeometry(R + 0.6, R + 1.4, 1.2, 64), [new T.MeshStandardMaterial({ color: 0x8c7b60, roughness: 1 }), new T.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.95 }), new T.MeshStandardMaterial({ color: 0x8c7b60 })]);
    plat.position.y = -0.6; plat.receiveShadow = true; plat.castShadow = true; scene.add(plat);
    // borda de pedras
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const big = i % 6 === 0;
      const m = big ? new T.Mesh(new T.CylinderGeometry(0.45, 0.55, 3.2, 6), FX.rockMat(0x7d6d55)) : FX.mkRock(G.rand(0.35, 0.6), 0x857356);
      m.position.set(Math.cos(a) * (R + 1.1), big ? 1.0 : 0.15, Math.sin(a) * (R + 1.1));
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
      if (big) {
        const cap = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.25, 6), FX.rockMat(0x6c5d48)); cap.position.copy(m.position); cap.position.y = 2.7; cap.castShadow = true; scene.add(cap);
        const fl = new T.Mesh(new T.PlaneGeometry(0.7, 1.4), new T.MeshStandardMaterial({ color: i % 12 === 0 ? 0x3f7a35 : 0x2f9db3, side: T.DoubleSide }));
        fl.position.copy(m.position); fl.position.y = 2.0; fl.position.x *= 0.985; fl.position.z *= 0.985; fl.lookAt(0, 2, 0); scene.add(fl);
      }
    }
    // montanhas distantes
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
      const h = G.rand(25, 70), r = G.rand(20, 40);
      const m = new T.Mesh(new T.ConeGeometry(r, h, 7), new T.MeshStandardMaterial({ color: new T.Color().setHSL(0.08 + Math.random() * 0.05, 0.2, 0.45 + Math.random() * 0.1), flatShading: true, roughness: 1 }));
      m.position.set(Math.cos(a) * G.rand(140, 200), h / 2 - 2, Math.sin(a) * G.rand(140, 200));
      scene.add(m);
    }
    // árvores
    const trunkM = new T.MeshStandardMaterial({ color: 0x5b4330 }), leafM = new T.MeshStandardMaterial({ color: 0x5f8a3c, flatShading: true });
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(R + 6, 70);
      const g = new T.Group();
      const tr = new T.Mesh(new T.CylinderGeometry(0.2, 0.3, 2.4, 6), trunkM); tr.position.y = 1.2; tr.castShadow = true; g.add(tr);
      const lf = new T.Mesh(new T.IcosahedronGeometry(G.rand(1.2, 2), 0), leafM); lf.position.y = 3.2; lf.castShadow = true; g.add(lf);
      g.position.set(Math.cos(a) * d, -0.6, Math.sin(a) * d); g.scale.setScalar(G.rand(0.8, 1.6));
      scene.add(g);
    }
    mergeStatic(scene, from);
    G.arenaObjs = scene.children.filter((o) => !before.has(o) && o !== G.sky); // a campanha esconde isto quando troca de mapa
  }

  // ---------------- Câmera ----------------
  const Cam = (G.Cam = {
    pos: new T.Vector3(0, 5, -10), look: new T.Vector3(), back: new T.Vector3(0, 0, -1), yawOff: 0, focusT: 0, focusF: null, mode: 'fight',
    focus(f, t) { this.focusF = f; this.focusT = t; },
    update(dt, rdt, cam, p, e) {
      let wantPos, wantLook;
      if (this.mode === 'orbit') { // menus: órbita lenta
        this.yawOff += rdt * 0.08;
        const c = this.orbitC || new T.Vector3();
        wantPos = new T.Vector3(c.x + Math.sin(this.yawOff) * 9, 3.6, c.z + Math.cos(this.yawOff) * 9);
        wantLook = c.clone().setY(1.1);
      } else if (this.mode === 'preview') {
        const mid = p.pos.clone().lerp(e.pos, 0.5);
        const side = G.right(p.yaw);
        const sep = p.pos.distanceTo(e.pos);
        wantPos = mid.clone().addScaledVector(side, 5 + sep * 0.95).add(new T.Vector3(0, 2.6 + sep * 0.1, 0)).addScaledVector(G.fwd(p.yaw), -1.8);
        const camR = side.clone().multiplyScalar(-1).cross(new T.Vector3(0, 1, 0)).normalize();
        wantLook = mid.clone().setY(1.0).addScaledVector(camR, -(1.2 + sep * 0.25));
      } else if (this.focusT > 0 && this.focusF) {
        this.focusT -= rdt;
        const f = this.focusF;
        wantPos = f.pos.clone().addScaledVector(f.fwdV, 3.6).addScaledVector(f.rightV, 1.4).setY(f.pos.y + 1.7);
        wantLook = f.pos.clone().setY(f.pos.y + 1.2);
      } else {
        const d = p.pos.clone().sub(e.pos).setY(0);
        const sep = d.length();
        if (sep > 0.8) this.back.lerp(d.normalize(), 1 - Math.exp(-2.5 * rdt)).normalize();
        const b = this.back.clone().applyAxisAngle(new T.Vector3(0, 1, 0), this.yawOff);
        const right = new T.Vector3(-b.z, 0, b.x);
        const dist = G.clamp(4.6 + sep * 0.42, 5, 15);
        wantPos = p.pos.clone().setY(0).addScaledVector(b, dist).addScaledVector(right, -1.3).add(new T.Vector3(0, 2.4 + sep * 0.1 + Math.max(0, p.pos.y) * 0.5, 0));
        wantLook = p.pos.clone().lerp(e.pos, 0.55).setY(1.0 + (p.pos.y + e.pos.y) * 0.35);
      }
      const k = this.focusT > 0 ? 6 : 5;
      this.pos.lerp(wantPos, 1 - Math.exp(-k * rdt));
      this.look.lerp(wantLook, 1 - Math.exp(-(k + 3) * rdt));
      cam.position.copy(this.pos);
      if (FX.shakeAmt > 0.001) {
        const s = FX.shakeAmt * 0.35;
        cam.position.x += G.rand(-s, s); cam.position.y += G.rand(-s, s); cam.position.z += G.rand(-s, s);
        FX.shakeAmt = Math.max(0, FX.shakeAmt - rdt * 2.6);
      }
      cam.lookAt(this.look);
    },
    snap(cam, p, e) { this.focusT = 0; this.back.copy(p.pos).sub(e.pos).setY(0).normalize(); for (let i = 0; i < 60; i++) this.update(0.05, 0.05, cam, p, e); },
  });
  // câmera do Jogador 2 (tela dividida): mesma lógica, mas olhando por trás do lutador 2
  const Cam2 = (G.Cam2 = Object.assign(Object.create(Cam), { pos: new T.Vector3(0, 5, 10), look: new T.Vector3(), back: new T.Vector3(0, 0, 1), yawOff: 0, focusT: 0, focusF: null, mode: 'fight' }));

  // ---------------- Entrada ----------------
  const keys = {};
  const pressed = {};
  const arrowQ = []; // toques nas setas com o tempo exato do evento
  G.keys = keys;
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.code === 'ShiftRight' && !keys[k]) pressed['rshift'] = true; // Papel: Shift direito liga/desliga o stand
    if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !keys[k]) pressed['ctrl'] = true; // Papel: Ctrl explode os golpes controláveis
    if (!keys[k]) { pressed[k] = true; if (G.Gesture && G.Gesture.ARROWS[k] && G.mode === 'fight') arrowQ.push({ d: G.Gesture.ARROWS[k], t: e.timeStamp / 1000 }); }
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && G.mode === 'fight') e.preventDefault();
    G.SFX.unlock();
    if (G.UI && G.UI.key) G.UI.key(k, e);
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  let dragging = false, lastX = 0;
  addEventListener('mousedown', (e) => { if (e.target.tagName === 'CANVAS') { dragging = true; lastX = e.clientX; if (e.button === 0 && G.mode === 'fight') pressed['mouse0'] = true; if (e.button === 2 && G.mode === 'fight') keys['mouse2'] = true; } G.SFX.unlock(); });
  addEventListener('mouseup', (e) => { dragging = false; if (e.button === 2) keys['mouse2'] = false; });
  addEventListener('contextmenu', (e) => { if (e.target.tagName === 'CANVAS') e.preventDefault(); });
  addEventListener('mousemove', (e) => { if (dragging && e.buttons & 4) { Cam.yawOff -= (e.clientX - lastX) * 0.005; lastX = e.clientX; } });

  function readPlayer(p, cam) {
    const inp = p.inp;
    const f = new T.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
    const r = new T.Vector3(-f.z, 0, f.x);
    let ws = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0);
    let ad = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
    inp.mx = f.x * ws + r.x * ad; inp.mz = f.z * ws + r.z * ad;
    // setas = mãos do dobrador: gestos lançam, segurar guia o elemento
    while (arrowQ.length) {
      const a = arrowQ.shift();
      if (G.OmniReg && G.OmniReg.dialing(p)) { G.OmniReg.dialDir(p, a.d); continue; } // Relógio: as setas digitam o código
      G.Gesture.armFx(p, a.d, f, r);
      const g = G.Gesture.press(a.d, a.t, p.deck);
      if (g) { inp.cast = g.slot; inp.perfect = g.perfect; }
    }
    const su = (keys['arrowup'] ? 1 : 0) - (keys['arrowdown'] ? 1 : 0), sr = (keys['arrowright'] ? 1 : 0) - (keys['arrowleft'] ? 1 : 0);
    p.steer.set(f.x * su + r.x * sr, 0, f.z * su + r.z * sr);
    p.steerOn = p.steer.lengthSq() > 0.01;
    if (p.steerOn) p.steer.normalize();
    if (pressed[' ']) inp.jump = true;
    const stK = p.el === 'papel' && pressed['rshift']; // Papel: Shift direito é o stand (esquiva continua no Shift esquerdo)
    if (stK) inp.stand = true;
    if (p.el === 'papel' && pressed['ctrl']) inp.boom = true;
    if ((pressed['shift'] && !stK) || pressed['l']) inp.dodge = true;
    inp.block = !!(keys['k'] || keys['mouse2']);
    if (pressed['j'] || pressed['mouse0']) inp.atk = true;
    if (pressed['r'] && p._ox && p._ox.k) inp.oxRevert = true; // Relógio: R destransforma
    for (let i = 1; i <= 8; i++) if (pressed[String(i)]) { inp.cast = i - 1; inp.perfect = false; }
    p.castHold = false; for (let i = 1; i <= 8; i++) if (keys[String(i)]) p.castHold = true; // segurar o número estica golpes com "hold"
    if (keys['q']) Cam.yawOff += 0.03; if (keys['e']) Cam.yawOff -= 0.03;
    if (!keys['q'] && !keys['e'] && !keys['mouse2']) Cam.yawOff *= 0.985;
  }

  // ---------------- Boot ----------------
  G.boot = () => {
    if (G.OmniReg) G.OmniReg.aiHook(); // Relógio: IA digita códigos e o deck da IA é o mostrador
    // sem placa de vídeo (renderização por software, ex.: navegador embutido): o antisserrilhado custa ~35% do quadro, então sai
    let soft = false;
    try {
      const cv = document.createElement('canvas'), gl0 = cv.getContext('webgl2') || cv.getContext('webgl');
      const d0 = gl0 && gl0.getExtension('WEBGL_debug_renderer_info');
      soft = /Basic Render|SwiftShader|llvmpipe|Software/i.test(d0 ? String(gl0.getParameter(d0.UNMASKED_RENDERER_WEBGL)) : '');
      const lose = gl0 && gl0.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) {}
    const renderer = new T.WebGLRenderer({ antialias: !soft && devicePixelRatio < 1.5, powerPreference: 'high-performance' });
    G.Q = { pr: Math.min(devicePixelRatio, 1.25), level: 0, soft };
    renderer.setPixelRatio(G.Q.pr); FX.pxU.value = G.Q.pr;
    renderer.setSize(innerWidth, innerHeight);
    // shaders já compilados ficam guardados: o three.js apaga o programa quando o último material que o usa some,
    // e o próximo efeito igual compila tudo de novo (no Windows sem placa de vídeo cada compilação trava o jogo)
    const render0 = renderer.render.bind(renderer);
    renderer.render = (s, c) => {
      render0(s, c);
      const ps = renderer.info.programs;
      if (ps && ps.length !== G.pinnedN) { for (const p of ps) if (!p.pinned) { p.pinned = true; p.usedTimes++; } G.pinnedN = ps.length; }
    };
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    document.getElementById('game').appendChild(renderer.domElement);
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 700);
    const cam2 = new T.PerspectiveCamera(55, innerWidth / 2 / innerHeight, 0.1, 700);
    G.scene = scene; G.camera = cam; G.camera2 = cam2; G.renderer = renderer;
    scene.add(new T.HemisphereLight(0xdcecff, 0x6b5a40, 0.9));
    const sun = new T.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(18, 30, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    scene.add(sun);
    addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });

    FX.init(scene, cam);
    buildArena(scene);
    G.initClips();
    for (const el of G.ELS) {
      (G.MOVELIST[el] || []).forEach((m) => G.compileMove(m, el));
      G.BASIC[el] = (G.BASICLIST[el] || []).map((m) => { m.basic = true; return G.compileMove(m, el); });
    }
    G.W = new G.World(scene);
    G.P1 = new G.Fighter(G.W, 'earth', { player: true });
    G.P2 = new G.Fighter(G.W, 'air', {});
    G.P1.opp = G.P2; G.P2.opp = G.P1;
    G.mode = 'menu';
    G.UI.init();

    let last = performance.now();
    // qualidade adaptativa: se o FPS ficar baixo, reduz resolução, sombras e materiais
    const lowCache = new WeakMap();
    function lowOf(m) {
      if (!m || !m.isMeshStandardMaterial || (m.userData && m.userData.noLow)) return m;
      let l = lowCache.get(m);
      if (!l) {
        if (m.map) { m.map.anisotropy = 1; m.map.needsUpdate = true; }
        l = new T.MeshLambertMaterial({ color: m.color, map: m.map, transparent: m.transparent, opacity: m.opacity, side: m.side, emissive: m.emissive, depthWrite: m.depthWrite, flatShading: m.flatShading, vertexColors: m.vertexColors });
        lowCache.set(m, l);
      }
      return l;
    }
    G.lowOf = lowOf; // quem muda a cor de um material em jogo (Omnitrix) também atualiza a cópia leve
    function toLow(o) {
      if (!o.material) return;
      if (Array.isArray(o.material)) { if (o.material.some((m) => m.isMeshStandardMaterial)) o.material = o.material.map(lowOf); }
      else if (o.material.isMeshStandardMaterial) o.material = lowOf(o.material);
    }
    // G.Q.sl = degraus extras SÓ da tela dividida (baixam a resolução enquanto há 2 jogadores;
    // ao voltar para 1 jogador a resolução volta ao normal)
    G.Q.sl = 0;
    function applyQ() {
      const L = G.Q.level;
      G.Q.pr = [Math.min(devicePixelRatio, 1.25), 1, 0.75, 0.6, 0.45, 0.4, 0.36][Math.min(6, L + (G.split ? G.Q.sl : 0))];
      renderer.setPixelRatio(G.Q.pr); FX.pxU.value = G.Q.pr;
      if (L >= 2 && sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      if (L >= 3 && renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
      G.Q.low = L >= 3;
      if (G.Q.low && G.sky && G.sky.visible) { G.sky.visible = false; scene.background = new T.Color(0xc9d9e6); }
    }
    G.Q.level = 0;
    try { // sem placa de vídeo (renderização por software) → já começa no modo leve
      const gl = renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
      const name = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : '';
      G.Q.gpu = name;
      if (/Basic Render|SwiftShader|llvmpipe|Software/i.test(name)) G.Q.level = 3;
    } catch (e) {}
    applyQ();
    if (G.Q.low) scene.traverse(toLow);
    let acc = 0, cnt = 0, lowT = 0;
    function adapt(ms) {
      if (G.Q.low && (lowT += ms) > 500) { lowT = 0; scene.traverse(toLow); }
      acc += ms; cnt++;
      if (acc < 2000) return;
      const avg = acc / cnt; acc = 0; cnt = 0;
      if (document.hidden || avg > 250) return;
      if (avg > 22) {
        // na tela dividida, primeiro baixa só a resolução do modo dividido (não estraga o modo de 1 jogador)
        if (G.split && G.Q.sl < 2) { G.Q.sl++; applyQ(); }
        else if (G.Q.level < (G.Q.soft ? 5 : 4)) { G.Q.level++; applyQ(); } // por software pode descer mais um degrau
      }
    }
    G.applyQ = applyQ;
    function frame(now) {
      requestAnimationFrame(frame);
      adapt(now - last);
      const rdt = Math.min(0.05, (now - last) / 1000); last = now;
      let dt = rdt;
      if (G.paused) dt = 0;
      if (FX.hitstopT > 0) { FX.hitstopT -= rdt; dt = 0; }
      if (FX.slowT > 0) { FX.slowT -= rdt; dt *= FX.slowScale; }
      const p = G.P1, e = G.P2;
      if (G.coop && !G.coopSolo && !e.remote && G.mode === 'fight' && !G.paused && G.fightLive) { readPlayer(p, cam); G.Pad.read(e, G.split ? cam2 : cam, G.split ? Cam2 : null); } // campanha em dupla: tela dividida, cada um com a sua câmera
      else if (G.mode === 'fight' && !G.paused && G.fightLive) { readPlayer(p, cam); if (e.pad) G.Pad.read(e, cam2, Cam2); else if (G.Pad && G.UI.ctlView === 'pad') G.Pad.read(p, cam, Cam, true); else if (G.Pad && G.Pad.get()) G.Pad.save(G.Pad.get()); } // sem 2 jogadores, o controle também comanda o seu lutador
      else {
        if (G.mode !== 'preview') { p.inp.mx = 0; p.inp.mz = 0; p.inp.block = false; p.steerOn = false; arrowQ.length = 0; }
        if (e.pad) G.Pad.idle(e); else if (G.Pad && G.Pad.get()) G.Pad.save(G.Pad.get());
      }
      for (const k in pressed) delete pressed[k];
      if (dt > 0) {
        if (G.mode === 'fight' || G.mode === 'preview') {
          if (G.Net && G.Net.on && e.remote) { if (G.mode === 'fight') G.Net.tick(p, e, dt); }
          else if (G.AI && G.mode === 'fight' && G.fightLive && !e.pad && !G.coopSolo && !G.tsFrozen(e)) G.AI.update(e, dt * (G.hvScale ? G.hvScale(e) : 1));
          if (G.UI.previewTick && G.mode === 'preview') G.UI.previewTick(dt);
        }
        // sub-passos para física estável (parada do tempo: o lutador congelado não anda)
        if (G.coop && G.Coop) G.Coop.update(dt);
        const steps = dt > 0.02 ? 2 : 1;
        for (let s = 0; s < steps; s++) {
          const fz = G.TS && G.TS.frozen;
          const hs = G.hvScale || (() => 1); // céu: tempo acelerado para o dono, lento para os outros
          p.update(fz && G.tsFrozen(p) ? 0 : dt / steps * hs(p)); if (!G.coopSolo) e.update(fz && G.tsFrozen(e) ? 0 : dt / steps * hs(e)); // campanha solo: o lutador 2 fica fora
          if (G.coop && G.Coop) for (const x of G.Coop.foes) x.update(fz && G.tsFrozen(x) ? 0 : dt / steps * hs(x));
          G.W.update(dt / steps);
        }
        if (G.TSupdate) G.TSupdate(dt);
        if (G.HVupdate) G.HVupdate(dt);
        if (G.coop && G.Coop) G.Coop.post(dt);
      }
      FX.update(G.TS && G.TS.frozen ? dt * 0.3 : dt, rdt);
      // 2 jogadores no mesmo PC: tela dividida no meio (esquerda = Jogador 1, direita = Jogador 2)
      const split = !!(e.pad && G.mode === 'fight'); // 1x1 de 2 jogadores e campanha em dupla
      const tgtOf = (a, b) => (G.coop ? (a.opp && a.opp !== a && a.opp.pos ? a.opp : b) : b); // na campanha cada câmera mira o inimigo do seu jogador
      if (split !== G.split) { G.split = split; document.body.classList.toggle('split', split); applyQ(); acc = 0; cnt = 0; }
      if (split) { const sa = FX.shakeAmt; Cam2.update(dt, rdt, cam2, e, tgtOf(e, p)); FX.shakeAmt = sa; }
      Cam.update(dt, rdt, cam, p, split ? tgtOf(p, e) : e);
      if (G.UI.frame) G.UI.frame(rdt);
      const W = innerWidth, H = innerHeight;
      if (split) {
        const hw = Math.floor(W / 2);
        if (cam.aspect !== hw / H) { cam.aspect = hw / H; cam.updateProjectionMatrix(); }
        if (cam2.aspect !== (W - hw) / H) { cam2.aspect = (W - hw) / H; cam2.updateProjectionMatrix(); }
        // a sombra do sol não depende da câmera: calcula uma vez só e as 2 metades usam a mesma
        renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
        renderer.setScissorTest(true);
        renderer.setViewport(0, 0, hw, H); renderer.setScissor(0, 0, hw, H); renderer.render(scene, cam);
        renderer.setViewport(hw, 0, W - hw, H); renderer.setScissor(hw, 0, W - hw, H); renderer.render(scene, cam2);
        renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
        renderer.shadowMap.autoUpdate = true;
      } else {
        if (cam.aspect !== W / H) { cam.aspect = W / H; cam.updateProjectionMatrix(); }
        renderer.render(scene, cam);
      }
    }
    requestAnimationFrame(frame);
  };
})();
