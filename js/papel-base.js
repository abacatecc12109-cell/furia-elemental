// PAPEL (key 'papel'): stand de origami.
// Base: registro da dobra, papel (material com vincos e dissolução), partículas de folhas (1 InstancedMesh só),
// formas de origami (tsuru que se dobra em etapas, cão, lobo, pássaro...), o stand e a transformação.
//  - Shift direito (controle: L3) liga/desliga o stand; Ctrl (controle: R3) explode os controláveis. Sem stand não ataca (só a Explosão de Papel).
//  - Ao ligar: o braço direito vira papel, se desdobra em folhas e as folhas dobram o stand de cima para baixo.
//    Enquanto o stand está ligado o usuário fica sem o braço direito.
//  - Stand: orelhas de origami, olhos vermelhos, cabelo vermelho espetado para trás, L no peito e,
//    da cintura para baixo, se desfaz aos poucos em quadradinhos de papel até sumir.
(function () {
  const T = THREE, FX = G.FX;
  const EL = 'papel';
  const low = () => !!(G.Q && G.Q.low);
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tq = new T.Quaternion(), te = new T.Euler(), tm = new T.Matrix4(), ts = new T.Vector3();
  const keep = (g) => { g.userData.keep = true; return g; };

  // ---------- registro ----------
  if (!G.ELS.includes(EL)) G.ELS.push(EL);
  G.ELN[EL] = 'Papel';
  G.TEMPO[EL] = 0.95; G.CDMULT[EL] = 1.35; G.GAP[EL] = 0.5; G.DMG[EL] = 0.95; G.DEF[EL] = 0.85; G.SPD[EL] = 6.7; // a mais defensiva do jogo
  G.LOOK.papel = { skin: 0xe6c6a6, robe: 0x131117, trim: 0x2a2630, pants: 0x0f0e13, hair: 0x17131a, style: 'papel' };
  G.LOOK.papel2 = { skin: 0xc69a78, robe: 0x1b1522, trim: 0x5a1a26, pants: 0x121016, hair: 0x2a1a14, style: 'papel' };
  const PAPER = 0xf3eee0, PAPER2 = 0xe6dcc4, RED = 0xd3191f, INK = 0x1a1416;
  G.PAPEL = { PAPER, PAPER2, RED, INK };

  // ---------- sons ----------
  const play0 = G.SFX.play.bind(G.SFX);
  let ac = null, nb = null;
  function au() {
    if (ac) return true;
    try { G.SFX.play('ui', 0.0001); } catch (e) {}
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); const out = ac.createGain(); out.gain.value = 0.35; out.connect(ac.destination); ac._o = out; nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true; } catch (e) { return false; }
  }
  function rustle(dur, f0, f1, vol, q = 0.8, delay = 0) { // folhas de papel: ruído filtrado com tremor
    if (!au()) return;
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    const n = Math.max(2, Math.round(dur * 30));
    for (let i = 1; i <= n; i++) g.gain.linearRampToValueAtTime(vol * (0.35 + Math.random() * 0.65) * Math.sin(Math.PI * i / n), t + dur * i / n);
    s.connect(f); f.connect(g); g.connect(ac._o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  function snapS(vol, delay = 0) { // estalo de dobra
    if (!au()) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; f.type = 'highpass'; f.frequency.value = 2200; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    s.connect(f); f.connect(g); g.connect(ac._o); s.start(t, Math.random() * 0.5); s.stop(t + 0.08);
  }
  const lastP = {};
  G.SFX.play = function (name, vol = 1) {
    if (name && name.startsWith('pa')) {
      if (!this.on) return;
      const now = performance.now(); if (lastP[name] && now - lastP[name] < 40) return; lastP[name] = now;
      switch (name) {
        case 'paFold': rustle(0.18, 2600, 1400, 0.35 * vol, 1.2); snapS(0.25 * vol, 0.12); break; // uma dobra
        case 'paFolds': for (let i = 0; i < 4; i++) { rustle(0.1, 2400 + i * 300, 1500, 0.22 * vol, 1.3, i * 0.09); snapS(0.18 * vol, i * 0.09 + 0.07); } break; // várias dobras seguidas
        case 'paFlap': rustle(0.12, 900, 600, 0.3 * vol, 1.5); break; // asas
        case 'paSwarm': rustle(0.8, 1800, 700, 0.4 * vol, 0.6); break; // revoada
        case 'paTear': rustle(0.25, 3800, 1200, 0.45 * vol, 0.9); snapS(0.3 * vol, 0.02); break; // papel rasgando
        case 'paForm': rustle(1.0, 1200, 3200, 0.45 * vol, 0.7); for (let i = 0; i < 6; i++) snapS(0.16 * vol, 0.25 + i * 0.12); break; // o stand se dobrando
        case 'paUnform': rustle(0.6, 3000, 900, 0.4 * vol, 0.7); break;
        case 'paBurst': rustle(0.5, 4000, 600, 0.6 * vol, 0.5); play0('poof', 0.5 * vol); break; // explosão de papel
        case 'paCut': rustle(0.09, 5200, 3000, 0.4 * vol, 2); snapS(0.25 * vol); break; // corte de papel
        case 'paWhoosh': rustle(0.35, 700, 2400, 0.4 * vol, 0.7); break;
        case 'paWrap': rustle(0.5, 1500, 600, 0.45 * vol, 1.0); for (let i = 0; i < 3; i++) snapS(0.2 * vol, 0.1 + i * 0.13); break; // embrulhando
        case 'paHowl': try { play0('umhowl', 0.6 * vol); } catch (e) {} rustle(0.6, 900, 500, 0.25 * vol); break;
        case 'paBark': rustle(0.08, 900, 500, 0.4 * vol, 2); break;
        case 'paPile': rustle(0.7, 500, 300, 0.45 * vol, 0.6); break; // monte de papel arrastando
      }
      return;
    }
    return play0(name, vol);
  };

  // ======================================================================
  // MATERIAL DE PAPEL: vincos, faces planas e (no stand) dissolução gradual de baixo
  // ======================================================================
  // U: uniforms do stand (cada stand tem os seus): uReveal = abaixo desta altura (mundo) nada aparece
  function paperMat(color, U, opt = {}) {
    const m = new T.MeshLambertMaterial({ color, flatShading: true, side: opt.side || T.FrontSide, emissive: opt.em || 0, emissiveIntensity: opt.emI || 1 });
    const att = opt.att ? 1 : 0, fade = opt.fade ? 1 : 0;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uReveal = U.uReveal; sh.uniforms.uTop = U.uTop;
      sh.vertexShader = 'varying vec3 vPW;\nvarying vec3 vPR;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n vPR = position; vPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uReveal; uniform float uTop;\nvarying vec3 vPW;\nvarying vec3 vPR;\nfloat paH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vPW.y < uReveal || vPW.y > uTop) discard;
  ${fade ? `{ // da cintura (1.0) até abaixo do joelho (0.42): cada vez mais quadradinhos somem; abaixo disso nada
    float h = clamp((1.0 - vPR.y) / 0.58, 0.0, 1.0);
    float th = pow(h, 0.85) * 1.1 - 0.03;
    diffuseColor.a *= 1.0 - h * 0.6; // e vai ficando transparente
    float r = paH(floor(vPR * vec3(17.0, 19.0, 17.0)));
    if (r < th) discard;
    if (r - th < 0.07 && h > 0.02) diffuseColor.rgb *= 0.72; // borda rasgada mais escura
  }` : ''}
  { vec3 q = vPR * ${att ? '14.0' : '7.0'};
    float c1 = abs(fract(q.x * 0.9 + q.y * 0.55) - 0.5), c2 = abs(fract(q.z * 0.8 - q.y * 0.7 + 0.31) - 0.5);
    diffuseColor.rgb *= mix(0.84, 1.0, smoothstep(0.0, 0.04, min(c1, c2))); }
  { float e = smoothstep(0.08, 0.0, abs(vPW.y - uReveal)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), e * 0.6); }`);
    };
    if (fade) m.transparent = true;
    m.customProgramCacheKey = () => 'paper' + att + fade;
    return m;
  }
  const freeU = { uReveal: { value: -99 }, uTop: { value: 99 } }; // origamis soltos: nada some
  const matCache = {};
  const oriMat = (color, side = T.DoubleSide) => matCache[color + ':' + side] || (matCache[color + ':' + side] = Object.assign(paperMat(color, freeU, { side, att: true }), { userData: { keep: true } }));
  G.paperMat = oriMat;

  // ======================================================================
  // PARTÍCULAS DE PAPEL: folhinhas num InstancedMesh só (1 desenho por quadro)
  // ======================================================================
  const Pp = (G.PaperP = { list: [], mesh: null, max: 0 });
  function ensureP() {
    if (Pp.mesh || !G.scene) return !!Pp.mesh;
    const g = keep(new T.BufferGeometry());
    // folha dobrada na diagonal (2 triângulos com um vinco)
    g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0.12, -0.5, -0.5, 0, -0.5, -0.5, 0.12, 0.5, 0.5, 0, 0.5], 3));
    g.computeVertexNormals();
    Pp.max = 320;
    const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide, flatShading: true }), Pp.max);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0;
    m.setColorAt(0, new T.Color(1, 1, 1));
    Pp.mesh = m; G.scene.add(m);
    return true;
  }
  const CC = new T.Color();
  // o = { p, v, life, size, col, spin, grav, drag, seek: () => Vector3, sk, arrive, onArrive, flutter }
  Pp.emit = (o) => {
    if (!ensureP()) return null;
    const cap = low() ? 150 : Pp.max;
    if (Pp.list.length >= cap) Pp.list.shift();
    const q = {
      p: o.p.clone(), v: o.v ? o.v.clone() : new T.Vector3(G.rand(-1, 1), G.rand(0, 2), G.rand(-1, 1)),
      r: new T.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: new T.Vector3(G.rand(-1, 1), G.rand(-1, 1), G.rand(-1, 1)).multiplyScalar(o.spin != null ? o.spin : 8),
      life: o.life || 1.2, t: 0, s: o.size || G.rand(0.07, 0.13), col: o.col != null ? o.col : (Math.random() < 0.12 ? PAPER2 : PAPER),
      grav: o.grav != null ? o.grav : 2.2, drag: o.drag != null ? o.drag : 1.6, seek: o.seek, sk: o.sk || 7, spd: o.spd || 11, arrive: o.arrive || 0.25, onArrive: o.onArrive, flutter: o.flutter != null ? o.flutter : 1, floor: o.floor !== false,
    };
    Pp.list.push(q); return q;
  };
  // n folhas saindo de p numa explosão
  Pp.burst = (p, n, o = {}) => { const k = low() ? Math.ceil(n * 0.45) : n; for (let i = 0; i < k; i++) { const d = new T.Vector3(G.rand(-1, 1), G.rand(o.upMin != null ? o.upMin : -0.2, 1), G.rand(-1, 1)).normalize().multiplyScalar(G.rand(0.4, 1) * (o.speed || 5)); if (o.dir) d.addScaledVector(o.dir, o.dirK || 3); Pp.emit(Object.assign({ p: p.clone().add(tv.set(G.rand(-1, 1), G.rand(-1, 1), G.rand(-1, 1)).multiplyScalar(o.spread || 0.15)), v: d }, o)); } };
  // n folhas voando de "from" até um alvo que se mexe
  Pp.stream = (from, seek, n, o = {}) => { const k = low() ? Math.ceil(n * 0.5) : n; for (let i = 0; i < k; i++) Pp.emit(Object.assign({ p: from.clone().add(tv.set(G.rand(-1, 1), G.rand(-1, 1), G.rand(-1, 1)).multiplyScalar(o.spread || 0.2)), v: new T.Vector3(G.rand(-1, 1), G.rand(0.2, 1.5), G.rand(-1, 1)).multiplyScalar(o.speed || 3), seek, life: o.life || 2.5, grav: 0, drag: 0.5 }, o)); };
  Pp.update = (dt) => {
    if (!Pp.mesh) return;
    const L = Pp.list; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i]; q.t += dt;
      if (q.t >= q.life) { L.splice(i, 1); continue; }
      if (q.seek) {
        const tg = q.seek(q); if (!tg) { q.seek = null; } else {
          tv.copy(tg).sub(q.p); const d = tv.length();
          if (d < q.arrive) { if (q.onArrive) q.onArrive(q); L.splice(i, 1); continue; }
          tv.multiplyScalar(Math.min(q.spd, d * 6) / Math.max(d, 1e-4));
          q.v.lerp(tv, 1 - Math.exp(-q.sk * dt));
        }
      } else {
        q.v.y -= q.grav * dt; q.v.multiplyScalar(Math.exp(-q.drag * dt));
        if (q.flutter) { q.v.x += Math.sin(q.t * 7 + q.r.x) * 1.6 * dt * q.flutter; q.v.z += Math.cos(q.t * 6 + q.r.y) * 1.6 * dt * q.flutter; }
      }
      q.p.addScaledVector(q.v, dt);
      if (q.floor && q.p.y < 0.02) { q.p.y = 0.02; q.v.set(0, 0, 0); q.w.multiplyScalar(0.0); q.r.x = 0; q.r.z = 0; }
      q.r.addScaledVector(q.w, dt);
    }
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      const fade = Math.min(1, (q.life - q.t) / 0.3, q.t / 0.05);
      te.set(q.r.x, q.r.y, q.r.z); tq.setFromEuler(te); ts.setScalar(q.s * fade);
      tm.compose(q.p, tq, ts); Pp.mesh.setMatrixAt(n, tm); Pp.mesh.setColorAt(n, CC.setHex(q.col)); n++;
    }
    Pp.mesh.count = n;
    Pp.mesh.instanceMatrix.needsUpdate = true; if (Pp.mesh.instanceColor) Pp.mesh.instanceColor.needsUpdate = true;
  };
  Pp.clear = () => { Pp.list.length = 0; if (Pp.mesh) Pp.mesh.count = 0; };
  const fxU = FX.update, fxC = FX.clear;
  FX.update = (dt, rdt) => { fxU(dt, rdt); try { Pp.update(dt); } catch (e) { console.error(e); } };
  FX.clear = () => { fxC(); Pp.clear(); };

  // ======================================================================
  // FORMAS DE ORIGAMI
  // ======================================================================
  const tri = (arr) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return keep(g); };
  // TSURU que se dobra em etapas (morph targets): 0 folha quadrada → 1 triângulo → 2 triângulo menor → 3 tsuru → 4 tsuru de asas para cima
  const CRANE = (() => {
    const s = 0.5, P = [[-s, -s], [0, -s], [s, -s], [s, 0], [s, s], [0, s], [-s, s], [-s, 0]];
    const flat = [];
    for (let k = 0; k < 8; k++) { const a = P[k], b = P[(k + 1) % 8]; flat.push(0, 0, 0, a[0], 0, a[1], b[0], 0, b[1]); }
    const st1 = [], st2 = [];
    for (let i = 0; i < flat.length; i += 3) {
      let x = flat[i], z = flat[i + 2], y = 0;
      if (x + z < -1e-6) { const nx = -z, nz = -x; x = nx; z = nz; y = 0.012; }
      st1.push(x, y, z);
      if (x < z - 1e-6) { const nx = z, nz = x; x = nx; z = nz; y += 0.02; }
      st2.push(x, y, z);
    }
    // tsuru virado para +z: corpo (2), asas (2), pescoço, cabeça, cauda (2)
    const cr = [
      0, 0.1, -0.3, 0, 0.1, 0.3, -0.08, -0.12, 0,
      0, 0.1, 0.3, 0, 0.1, -0.3, 0.08, -0.12, 0,
      0, 0.1, -0.16, 0, 0.1, 0.16, -0.62, 0.22, -0.08,
      0, 0.1, 0.16, 0, 0.1, -0.16, 0.62, 0.22, -0.08,
      0, 0.1, 0.22, 0, -0.02, 0.16, 0, 0.46, 0.52,
      0, 0.46, 0.52, 0, 0.38, 0.48, 0, 0.4, 0.68,
      0, 0.1, -0.22, 0, -0.02, -0.16, 0, 0.42, -0.62,
      0, 0.1, -0.2, 0.025, 0.04, -0.18, 0, 0.36, -0.58,
    ];
    const up = cr.slice(); up[25] = 0.62; up[24] = -0.4; up[34] = 0.62; up[33] = 0.4; // asas levantadas
    const g = tri(flat);
    g.morphAttributes.position = [st1, st2, cr, up].map((a) => new T.Float32BufferAttribute(a, 3));
    g.userData.crStatic = tri(cr);
    return g;
  })();
  G.PAPEL.CRANE = CRANE;
  G.PAPEL.CRANE_STATIC = CRANE.userData.crStatic;
  // etapa contínua 0..3 (+ batida de asa 0..1)
  G.paperFold = (mesh, stage, flap = 0) => {
    const w = mesh.morphTargetInfluences; if (!w) return;
    w[0] = w[1] = w[2] = w[3] = 0;
    stage = G.clamp(stage, 0, 3);
    const i = Math.floor(stage), u = stage - i;
    const set = (k, v) => { if (k > 0) w[k - 1] += v; };
    if (i >= 3) { set(3, 1 - flap); set(4, flap); }
    else { set(i, 1 - u); set(i + 1, i + 1 === 3 ? u * (1 - flap) : u); if (i + 1 === 3) set(4, u * flap); }
  };
  G.paperCrane = (scale = 1, col = PAPER) => { const m = new T.Mesh(CRANE, oriMat(col)); m.morphTargetInfluences = [0, 0, 0, 0]; m.scale.setScalar(scale); m.castShadow = !low(); return m; };

  // CÃO / LOBO de origami: corpo facetado, cabeça pontuda, orelhas e 4 patas que correm
  const DOG = {
    body: keep(new T.OctahedronGeometry(0.3, 0)), head: keep(new T.ConeGeometry(0.15, 0.34, 4)), ear: keep(new T.ConeGeometry(0.06, 0.16, 3)),
    leg: keep((() => { const g = new T.ConeGeometry(0.06, 0.36, 3); g.translate(0, -0.18, 0); return g; })()), tail: keep((() => { const g = new T.ConeGeometry(0.05, 0.32, 3); g.translate(0, 0.16, 0); return g; })()),
    mane: keep(new T.ConeGeometry(0.07, 0.24, 3)), eye: keep(new T.SphereGeometry(0.025, 6, 4)),
  };
  G.paperDog = (wolf) => {
    const g = new T.Group(), M = oriMat(PAPER), M2 = oriMat(PAPER2), R = oriMat(RED);
    const body = new T.Mesh(DOG.body, M); body.scale.set(0.7, 0.62, 1.35); body.position.y = 0.48; g.add(body);
    const head = new T.Group(); head.position.set(0, 0.68, 0.42); g.add(head);
    const hm = new T.Mesh(DOG.head, M); hm.rotation.x = Math.PI / 2; hm.position.z = 0.12; head.add(hm);
    for (const s of [1, -1]) { const e = new T.Mesh(DOG.ear, M2); e.position.set(0.08 * s, 0.13, 0.02); e.rotation.z = -0.25 * s; head.add(e); }
    const legs = [];
    for (const [x, z] of [[0.13, 0.28], [-0.13, 0.28], [0.13, -0.28], [-0.13, -0.28]]) { const l = new T.Mesh(DOG.leg, M2); l.position.set(x, 0.42, z); g.add(l); legs.push(l); }
    const tail = new T.Mesh(DOG.tail, M); tail.position.set(0, 0.58, -0.4); tail.rotation.x = -0.9; g.add(tail);
    if (wolf) {
      for (let i = 0; i < 7; i++) { const mn = new T.Mesh(DOG.mane, i % 2 ? M2 : M); const a = (i / 6 - 0.5) * 2.2; mn.position.set(Math.sin(a) * 0.2, 0.62 + Math.cos(a) * 0.12, 0.22); mn.rotation.set(-1.1, 0, -a * 0.6); g.add(mn); }
      const em = new T.MeshBasicMaterial({ color: 0xff2020 }); em.userData.keep = true;
      for (const s of [1, -1]) { const e = new T.Mesh(DOG.eye, em); e.position.set(0.06 * s, 0.05, 0.16); head.add(e); }
    } else { const nose = new T.Mesh(DOG.eye, R); nose.position.set(0, -0.02, 0.29); head.add(nose); }
    g.traverse((m) => { if (m.isMesh) m.castShadow = !low(); });
    g.userData = { legs, head, tail };
    return g;
  };
  // corre: patas, cabeça e cauda
  G.paperRun = (g, t, spd = 1) => { const u = g.userData; if (!u.legs) return; const w = Math.sin(t * 14 * spd); u.legs[0].rotation.x = w * 0.7; u.legs[3].rotation.x = w * 0.7; u.legs[1].rotation.x = -w * 0.7; u.legs[2].rotation.x = -w * 0.7; u.head.position.y = 0.68 + Math.abs(w) * 0.04; u.tail.rotation.x = -0.9 + Math.sin(t * 9) * 0.3; };

  // junta as malhas filhas que usam o mesmo material numa só (menos pedidos de desenho: pesa muito sem placa de vídeo)
  const _inv = new T.Matrix4(), _rel = new T.Matrix4();
  function mergeKids(parent, list) {
    parent.updateMatrixWorld(true); _inv.copy(parent.matrixWorld).invert();
    const by = new Map();
    for (const m of list) { if (!m.isMesh) continue; const k = m.material; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    const out = [];
    for (const [mat, ms] of by) {
      if (ms.length < 2) { out.push(ms[0]); continue; }
      const arrs = []; let len = 0;
      for (const m of ms) { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); const pa = g.attributes.position.clone(); _rel.multiplyMatrices(_inv, m.matrixWorld); pa.applyMatrix4(_rel); arrs.push(pa.array); len += pa.array.length; g.dispose(); }
      const a = new Float32Array(len); let o = 0; for (const x of arrs) { a.set(x, o); o += x.length; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.computeVertexNormals();
      const mm = new T.Mesh(g, mat); mm.castShadow = ms[0].castShadow; mm.receiveShadow = ms[0].receiveShadow; parent.add(mm); out.push(mm);
      for (const m of ms) m.parent.remove(m);
    }
    return out;
  }
  G.paperMerge = mergeKids;
  const allMeshes = (o) => { const l = []; o.traverse((m) => { if (m.isMesh) l.push(m); }); return l; };
  // várias folhas/tsurus num desenho só (cercos, casulo, embrulhos, chuva de tsurus)
  G.PaperBatch = class {
    constructor(n, geo) {
      this.n = n; this.o = new T.Object3D();
      const m = (this.mesh = new T.InstancedMesh(geo || G.PAPEL.SHEET, oriMat(0xffffff), n));
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false;
      for (let i = 0; i < n; i++) { m.setColorAt(i, CC.setHex(i % 5 ? PAPER : PAPER2)); this.hide(i); }
      m.instanceColor.needsUpdate = true;
    }
    set(i, x, y, z, rx, ry, rz, sx, sy, sz) { const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }
    hide(i) { this.set(i, 0, -50, 0, 0, 0, 0, 0.0001); }
    color(i, hex) { this.mesh.setColorAt(i, CC.setHex(hex)); this.mesh.instanceColor.needsUpdate = true; }
    done() { this.mesh.instanceMatrix.needsUpdate = true; }
  };

  // folha solta (parede, escudo, cerco): plano com um vinco
  G.PAPEL.SHEET = tri([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0.08, -0.5, 0, 0, 0, 1, 0.08, -0.5, 1, 0, 0.5, 0, 0, 0.5, 1, 0, 0, 1, 0.08]);
  G.paperSheet = (w = 0.5, h = 0.8, col = PAPER) => { const m = new T.Mesh(G.PAPEL.SHEET, oriMat(col)); m.scale.set(w, h, w); m.castShadow = !low(); return m; };

  // ======================================================================
  // PEÇAS DO USUÁRIO: chapéu de bruxa preto de aba larga, decorado com origamis
  // ======================================================================
  G.papelHat = (rig, j) => {
    const lo = low(), seg = lo ? 18 : 36;
    const hm = (rig.clothMats.hat = rig.clothMats.hat || new T.MeshStandardMaterial({ color: 0x0d0c11, roughness: 0.85, side: T.DoubleSide }));
    const bm = (rig.clothMats.hatBand = rig.clothMats.hatBand || new T.MeshStandardMaterial({ color: 0x3a1622, roughness: 0.6, side: T.DoubleSide }));
    const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
    const hat = new T.Group(); hat.position.set(0, 0.2, -0.03); hat.rotation.x = -0.3; hat.scale.setScalar(0.8); j.head.add(hat);
    const brim = sh(new T.Mesh(new T.LatheGeometry([[0.13, 0.008], [0.16, 0.0], [0.24, -0.008], [0.32, -0.02], [0.39, -0.038], [0.43, -0.056], [0.44, -0.062]].map((p) => new T.Vector2(p[0], p[1])), seg), hm));
    { // aba ondulada (não perfeita)
      const P = brim.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x); if (r > 0.2) P.setY(i, P.getY(i) + Math.sin(a * 3 + 0.5) * 0.018 * (r - 0.2) / 0.24); }
      brim.geometry.computeVertexNormals();
    }
    hat.add(brim);
    // copa pontuda que entorta para trás
    const cg = new T.LatheGeometry([[0.145, 0.0], [0.135, 0.06], [0.118, 0.13], [0.096, 0.2], [0.072, 0.27], [0.048, 0.33], [0.026, 0.38], [0.004, 0.42]].map((p) => new T.Vector2(p[0], p[1])), seg, 0, Math.PI * 2);
    { const P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.18) { const k = (y - 0.18) / 0.24; P.setZ(i, P.getZ(i) - k * k * 0.16); P.setY(i, y - k * k * 0.05); } } cg.computeVertexNormals(); }
    hat.add(sh(new T.Mesh(cg, hm)));
    const band = sh(new T.Mesh(new T.CylinderGeometry(0.142, 0.146, 0.04, seg, 1, true), bm)); band.position.y = 0.025; hat.add(band);
    // origamis na aba e na faixa: tsurus brancos e vermelhos, estrelas e um leque
    const deco = [[0.25, 0.02, 0.12, 0.6, PAPER], [-0.27, 0.0, 0.1, -0.4, RED], [0.1, 0.0, -0.3, 2.7, PAPER], [-0.15, 0.0, -0.28, -2.6, PAPER2]];
    for (const [x, y, z, ry, c] of deco) { const cr = new T.Mesh(G.PAPEL.CRANE_STATIC, oriMat(c)); cr.scale.setScalar(0.13); cr.position.set(x, y + 0.01, z); cr.rotation.y = ry; hat.add(cr); }
    const starG = keep(new T.OctahedronGeometry(0.03, 0));
    for (let i = 0; i < (lo ? 3 : 5); i++) { const a = i * 1.3 + 0.4; const s = new T.Mesh(starG, oriMat(i % 2 ? RED : PAPER)); s.position.set(Math.cos(a) * 0.148, 0.03, Math.sin(a) * 0.148); s.scale.set(1, 1, 0.35); s.lookAt(0, 0.03, 0); hat.add(s); }
    const fan = new T.Group(); fan.position.set(-0.15, 0.06, 0.04); fan.rotation.set(0.2, -1.2, 0.4); hat.add(fan);
    for (let i = 0; i < 5; i++) { const p = G.paperSheet(0.035, 0.12, i % 2 ? RED : PAPER); p.rotation.z = (i - 2) * 0.28; fan.add(p); }
    mergeKids(hat, allMeshes(hat));
    rig.witchHat = hat;
    // ombro direito rasgado em papel (aparece quando o braço vira o stand)
    const stub = new T.Group(); stub.visible = false; j.chest.add(stub); stub.position.copy(j.armR.position);
    for (let i = 0; i < 7; i++) { const s = G.paperSheet(0.07, 0.09, i % 3 ? PAPER : PAPER2); const a = i / 7 * Math.PI * 2; s.position.set(Math.cos(a) * 0.05 - 0.02, -0.04, Math.sin(a) * 0.05); s.rotation.set(Math.PI + G.rand(-0.4, 0.4), a, G.rand(-0.5, 0.5)); s.castShadow = false; stub.add(s); }
    mergeKids(stub, allMeshes(stub));
    rig.paperStub = stub;
    // manchas de papel no braço direito (crescem na transformação)
    const patches = [];
    const spots = [['handR', 0, -0.05, 0.05], ['handR', 0.03, -0.02, -0.04], ['foreR', 0.05, -0.15, 0.02], ['foreR', -0.04, -0.08, -0.03], ['foreR', 0.0, -0.22, -0.05], ['armR', 0.06, -0.12, 0.0], ['armR', -0.05, -0.2, 0.04], ['armR', 0.0, -0.05, -0.07]];
    for (const [b, x, y, z] of spots) { const s = G.paperSheet(0.1, 0.1, PAPER); s.position.set(x, y, z); s.lookAt(tv.set(x * 4, y, z * 4)); s.scale.setScalar(0.0001); s.castShadow = false; j[b].add(s); patches.push({ m: s, b }); }
    rig.paperPatches = patches;
  };

  // ======================================================================
  // O STAND
  // ======================================================================
  const LOOK_ST = { skin: PAPER, robe: PAPER, trim: RED, pants: PAPER2, hair: RED, style: 'pstand' };
  // pose parada do stand: flutuando, braço esquerdo em guarda, cabeça erguida
  const PO = G.POSE;
  PO.paSt = { spine: [-0.05], chest: [-0.06, 0.1, 0], head: [-0.1, -0.1, 0], armL: [-0.5, 0, 0.45], foreL: [-1.3], handL: [0.2], armR: [-0.4, 0, -0.5], foreR: [-1.1], handR: [0.2], legL: [-0.35, 0, 0.1], shinL: [0.6], footL: [0.6], legR: [0.05, 0, -0.1], shinR: [0.4], footR: [0.6] };
  PO.paStB = { spine: [-0.02], chest: [-0.02, 0.06, 0], head: [-0.05, -0.06, 0], armL: [-0.45, 0, 0.5], foreL: [-1.2], handL: [0.3], armR: [-0.35, 0, -0.55], foreR: [-1.0], handR: [0.3], legL: [-0.3, 0, 0.1], shinL: [0.55], footL: [0.6], legR: [0.08, 0, -0.1], shinR: [0.35], footR: [0.6] };
  const idleClip = G.makeClip([[0, 'paSt'], [1.1, 'paStB', 'sine'], [2.2, 'paSt', 'sine']], { loop: true });
  G.PAPEL.idleClip = idleClip;

  function earGeo(inner) {
    const w = inner ? 0.075 : 0.13, h = inner ? 0.33 : 0.46, d = inner ? 0.02 : 0.05, z = inner ? 0.014 : 0;
    return tri([0, 0, z, w, 0.01, z + d, 0, h, z - 0.03, 0, 0, z, 0, h, z - 0.03, -w, 0.01, z + d]);
  }
  const EAR = earGeo(false), EARI = earGeo(true);
  const SPIKE = keep((() => { const g = new T.ConeGeometry(0.05, 1, 4); g.translate(0, 0.5, 0); g.scale(1.5, 1, 0.6); return g; })());
  const LBAR = keep(new T.BoxGeometry(1, 1, 1));
  function standGear(rig, U) {
    const j = rig.j;
    const red = paperMat(RED, U, { att: true, side: T.DoubleSide }), pap = paperMat(PAPER, U, { att: true, side: T.DoubleSide }), pink = paperMat(0xf0b0a8, U, { att: true, side: T.DoubleSide });
    const ink = paperMat(0x6a0c12, U, { att: true });
    // duas orelhas grandes de origami
    rig.paEars = [];
    for (const s of [1, -1]) {
      const e = new T.Group(); e.position.set(0.09 * s, 0.19, -0.01); e.rotation.set(-0.25, 0.35 * s, -0.62 * s); j.head.add(e);
      e.add(new T.Mesh(EAR, pap)); e.add(new T.Mesh(EARI, pink));
      rig.paEars.push(e);
    }
    // cabelo vermelho espetado para trás (tipo Curupira): mechas facetadas em pontas
    const hair = new T.Group(); hair.position.set(0, 0.12, -0.01); j.head.add(hair);
    const rows = [[5, 0.24, -0.55, 0.07, 0.05], [6, 0.33, -0.95, 0.09, -0.02], [5, 0.4, -1.3, 0.1, -0.08], [4, 0.36, -1.7, 0.08, -0.11]];
    for (const [n, len, rx, w, z] of rows) for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      const m = new T.Mesh(SPIKE, red); m.position.set(u * w * 2.3, 0.06 + Math.cos(u) * 0.03, z); m.rotation.set(rx + Math.abs(u) * 0.25, 0, -u * 0.9); m.scale.set(1, len * (1 - Math.abs(u) * 0.35), 1); hair.add(m);
    }
    mergeKids(hair, allMeshes(hair));
    // olhos vermelhos acesos
    const eyeM = new T.MeshBasicMaterial({ color: 0xff1418 });
    rig.paEyes = [];
    for (const s of [1, -1]) { const e = new T.Mesh(keep(new T.SphereGeometry(0.02, 8, 6)), eyeM); e.scale.set(1.6, 0.75, 0.5); e.position.set(0.043 * s, 0.122, 0.104); e.rotation.z = -0.25 * s; j.head.add(e); rig.paEyes.push(e); }
    // L no peito
    const L1 = new T.Mesh(LBAR, ink); L1.scale.set(0.032, 0.15, 0.02); L1.position.set(-0.02, 0.15, 0.142); j.chest.add(L1);
    const L2 = new T.Mesh(LBAR, ink); L2.scale.set(0.085, 0.032, 0.02); L2.position.set(0.006, 0.09, 0.145); j.chest.add(L2);
    rig.paL = mergeKids(j.chest, [L1, L2]);
    rig.paEyes = mergeKids(j.head, rig.paEyes);
  }
  // troca todos os materiais do boneco do stand por papel (dissolução de baixo) e coloca as peças
  function paperize(rig, U) {
    const body = paperMat(PAPER, U, { fade: true }), body2 = paperMat(PAPER2, U, { fade: true }), eyeW = paperMat(0xffffff, U, { fade: true }), eyeR = paperMat(0xff1418, U, { fade: true, em: 0xff0000 });
    const map = new Map();
    const swap = (mt) => { if (!mt) return mt; if (map.has(mt)) return map.get(mt); const n = mt === rig.mats.shorts || mt === rig.clothMats.pants ? body2 : mt === rig.eyeMats[0] ? eyeW : mt === rig.eyeMats[1] ? eyeR : body; map.set(mt, n); return n; };
    for (const k in rig.mats) rig.mats[k] = swap(rig.mats[k]);
    for (const k in rig.clothMats) rig.clothMats[k] = swap(rig.clothMats[k]);
    rig.eyeMats = rig.eyeMats.map(swap);
    rig.root.traverse((m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material); m.castShadow = false; } });
    rig.hairChain.group.visible = false; rig.sash1.group.visible = false; rig.sash2.group.visible = false;
    rig.secondary = function (dt) { const lw = !!(G.Q && G.Q.low); if (this.body && lw !== this._low) { this.setLod(lw); this.root.traverse((m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material); m.castShadow = false; } }); } };
    rig.tint = function () {};
    standGear(rig, U);
  }

  // estado do stand de cada lutador
  function getSt(f) {
    if (f.pst) return f.pst;
    const U = { uReveal: { value: 99 }, uTop: { value: 99 } };
    const rig = new G.Rig(LOOK_ST);
    paperize(rig, U);
    const st = { f, rig, U, anim: new G.Animator(rig, 'stand'), on: false, ph: 'off', t: 0, pos: f.pos.clone(), yaw: f.yaw, act: null, bob: Math.random() * 6, torn: {}, scale: 1, hide: 0 };
    rig.setVisible(false);
    G.scene.add(rig.root); G.scene.add(rig.fxGroup);
    st.anim.play(idleClip, { fade: 0 });
    f.pst = st;
    return st;
  }
  G.papelSt = getSt;
  G.papelOn = (f) => !!(f && f.el === EL && f.pst && f.pst.on && (f.pst.ph === 'on' || f.pst.ph === 'forming'));
  G.papelReady = (f) => !!(f && f.pst && f.pst.on && f.pst.ph === 'on');
  // primeiro desenho do boneco novo trava sem placa de vídeo: desenha uma vez fora da tela antes da luta
  G.papelPrewarm = (f) => {
    if (!f || f.el !== EL || !G.renderer) return;
    const st = getSt(f); ensureP();
    st.rig.root.position.set(0, -60, 0); st.rig.setVisible(true); st.U.uReveal.value = -99;
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    st.rig.setVisible(false);
  };
  G.papelRemove = (f) => { if (f && f.pst) { G.scene.remove(f.pst.rig.root); G.scene.remove(f.pst.rig.fxGroup); f.pst = null; } };
  const sp0 = G.starPrewarm, sr0 = G.starRemove;
  G.starPrewarm = (f) => { if (sp0) sp0(f); G.papelPrewarm(f); };
  G.starRemove = (f) => { if (sr0) sr0(f); G.papelRemove(f); };

  // ---------- braço direito do usuário ----------
  const ARM = ['handR', 'foreR', 'armR'];
  function armPaper(f, k) { // 0 = pele, 1 = todo de papel (manchas crescendo da mão até o ombro)
    const P = f.rig.paperPatches; if (!P) return;
    for (let i = 0; i < P.length; i++) { const d = i / P.length * 0.6; const s = G.clamp((k - d) / 0.4, 0, 1); P[i].m.scale.setScalar(Math.max(0.0001, s * 0.1)); P[i].m.visible = s > 0.01; }
  }
  function armScale(f, k) { // 1 = braço inteiro; 0 = sem braço (some da mão para o ombro)
    const j = f.rig.j;
    j.handR.scale.setScalar(Math.max(0.001, G.clamp(k * 3, 0, 1)));
    j.foreR.scale.setScalar(Math.max(0.001, G.clamp(k * 3 - 1, 0, 1)));
    j.armR.scale.setScalar(Math.max(0.001, G.clamp(k * 3 - 2, 0, 1)));
    if (f.rig.paperStub) f.rig.paperStub.visible = k < 0.67;
  }
  G.papelArm = (f, k) => armScale(f, k);

  // ---------- liga / desliga (Shift direito) ----------
  const FORM = 1.15, UNFORM = 0.7;
  G.papelToggle = (f, force) => {
    if (f.el !== EL || f.state === 'dead') return;
    const st = getSt(f);
    if (st.ph === 'forming' || st.ph === 'unforming') return;
    if (st.busy && !force) return; // golpes que usam o stand inteiro (cães, surfe...) terminam primeiro
    if (!st.on) {
      st.on = true; st.ph = 'forming'; st.t = 0; st.act = null;
      st.pos.copy(standHome(f, tv)); st.yaw = f.yaw;
      st.rig.setVisible(true); st.U.uReveal.value = 99; st.anim.play(idleClip, { fade: 0 });
      for (const e of st.rig.paEars) e.scale.setScalar(0.001);
      for (const e of st.rig.paEyes) e.visible = false;
      G.SFX.play('paForm', 0.9);
      if (f.state === 'free') f.anim.play(G.PAPEL.callClip, { fade: 0.08 });
    } else {
      st.on = false; st.ph = 'unforming'; st.t = 0; st.act = null;
      G.SFX.play('paUnform', 0.8);
    }
    if (G.Net && G.Net.on && (f.isP || f.pad)) try { G.Net.act(f, 'pstand', { on: st.on ? 1 : 0 }); } catch (e) {}
  };
  // desliga na hora (sem animação): começo de round, morte
  G.papelOff = (f) => {
    const st = f.pst; armScale(f, 1); armPaper(f, 0);
    if (!st) return;
    st.on = false; st.ph = 'off'; st.act = null; st.busy = false; st.rig.setVisible(false);
  };
  // liga na hora, já pronto (preview do livro de golpes): sem stand os golpes não mostram nada
  G.papelOnNow = (f) => {
    if (!f || f.el !== EL) return;
    const st = getSt(f);
    st.on = true; st.ph = 'on'; st.t = 0; st.act = null; st.busy = false; st._tore = st._ears = false;
    st.pos.copy(standHome(f, tv)); st.yaw = f.yaw;
    st.rig.setVisible(true); st.U.uReveal.value = -99; st.anim.play(idleClip, { fade: 0 });
    for (const e of st.rig.paEars) e.scale.setScalar(1);
    for (const e of st.rig.paEyes) e.visible = true;
    armScale(f, 0); armPaper(f, 0);
  };
  function standHome(f, out) { // flutua atrás, do lado do braço que virou papel
    return out.copy(f.pos).addScaledVector(f.fwdV, -0.55).addScaledVector(f.rightV, 0.62).setY(f.pos.y + 0.32);
  }
  G.papelHome = standHome;

  // pontos do corpo do stand para onde as folhas voam (formação)
  const SPOTS = ['head', 'neck', 'chest', 'chest', 'spine', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'hips'];
  function standUpdate(f, dt) {
    const st = f.pst; if (!st) return;
    if (st.ph === 'off') return;
    const rig = st.rig, j = f.rig.j;
    st.t += dt; st.bob += dt;
    const top = st.pos.y + 2.25, bot = st.pos.y - 0.05;
    if (st.ph === 'forming') {
      const t = st.t;
      // 1) o braço vira papel (0 → 0.35s), 2) se desdobra em folhas (0.3 → 0.62s)
      armPaper(f, G.clamp(t / 0.35, 0, 1));
      const ak = 1 - G.clamp((t - 0.3) / 0.32, 0, 1);
      if (ak < 1) {
        if (!st._tore) { st._tore = true; G.SFX.play('paTear', 0.8); }
        armScale(f, ak);
        if ((st._ep = (st._ep || 0) - dt) <= 0) {
          st._ep = low() ? 0.05 : 0.025;
          const b = ARM[Math.min(2, Math.floor((1 - ak) * 3))];
          const from = f.rig.jointPos(b === 'armR' ? 'armR' : b, tv2);
          Pp.stream(from, (q) => { q.tg = q.tg || G.pick(SPOTS); return rig.jointPos(q.tg, q._v || (q._v = new T.Vector3())); }, 3, { speed: 4, spd: 9, sk: 6, life: 1.6, size: G.rand(0.08, 0.13) });
        }
      }
      // 3) o stand se dobra de cima para baixo (0.45 → 1.05s)
      const rk = G.clamp((t - 0.42) / 0.6, 0, 1);
      st.U.uReveal.value = G.lerp(top, bot, G.E.io(rk));
      if (rk > 0 && rk < 1 && Math.random() < (low() ? 0.4 : 0.9)) Pp.emit({ p: tv.set(st.pos.x + G.rand(-0.35, 0.35), st.U.uReveal.value, st.pos.z + G.rand(-0.3, 0.3)), v: tv2.set(G.rand(-1, 1), G.rand(-0.5, 0.5), G.rand(-1, 1)), life: 0.5, size: 0.07, grav: 0.5 });
      // 4) olhos acendem e as orelhas de origami se abrem por último
      if (t > 0.9) for (const e of rig.paEyes) e.visible = true;
      const ek = G.clamp((t - 0.88) / 0.25, 0, 1);
      for (const e of rig.paEars) e.scale.setScalar(Math.max(0.001, G.E.back(ek)));
      if (t > 0.88 && !st._ears) { st._ears = true; G.SFX.play('paFold', 0.8); }
      if (t >= FORM) { st.ph = 'on'; st._tore = st._ears = false; st.U.uReveal.value = -99; armScale(f, 0); armPaper(f, 0); FX.glow(rig.jointPos('head', tv), low() ? 4 : 9, { color: 0xff2020, speed: 1.5, size: 0.15 }); }
    } else if (st.ph === 'unforming') {
      const t = st.t, k = G.clamp(t / UNFORM, 0, 1);
      st.U.uReveal.value = G.lerp(bot, top, G.E.in(Math.min(1, k * 1.25)));
      for (const e of rig.paEars) e.scale.setScalar(Math.max(0.001, 1 - k * 2));
      if (k > 0.4) for (const e of rig.paEyes) e.visible = false;
      if ((st._ep = (st._ep || 0) - dt) <= 0 && k < 0.8) {
        st._ep = low() ? 0.05 : 0.025;
        Pp.stream(tv2.set(st.pos.x + G.rand(-0.3, 0.3), st.U.uReveal.value, st.pos.z + G.rand(-0.3, 0.3)), () => f.rig.jointPos('armR', tv), 3, { speed: 2, spd: 10, sk: 7, life: 1.2 });
      }
      const ak = G.clamp((t - 0.25) / 0.45, 0, 1);
      armScale(f, ak); armPaper(f, 1 - ak);
      if (t >= UNFORM) { st.ph = 'off'; armScale(f, 1); armPaper(f, 0); rig.setVisible(false); st.busy = false; return; }
    }
    // posição: ação em andamento ou flutuando ao lado
    const A = st.act;
    if (A) {
      A.t += dt;
      while (A.evi < A.ev.length && A.ev[A.evi][0] <= A.t) { const e = A.ev[A.evi++]; try { e[1](A, st); } catch (err) { console.error('erro no stand de papel', err); } }
      if (A.tick) try { A.tick(A, st, dt); } catch (err) { console.error(err); }
      if (!A.manual) { const tg = A.place ? A.place(A, st, tv) : standHome(f, tv); st.pos.lerp(tg, 1 - Math.exp(-(A.spd || 14) * dt)); }
      if (A.t >= A.dur || f.state === 'dead') { st.act = null; if (A.end) try { A.end(A, st); } catch (e) {} st.anim.play(idleClip, { fade: 0.15 }); }
    } else {
      standHome(f, tv); tv.y += Math.sin(st.bob * 2) * 0.06;
      st.pos.lerp(tv, 1 - Math.exp(-9 * dt));
    }
    const o = f.opp;
    if (!(A && A.manualYaw)) { const want = o ? Math.atan2(o.pos.x - st.pos.x, o.pos.z - st.pos.z) : f.yaw; st.yaw += G.angDiff(st.yaw, want) * Math.min(1, dt * 10); }
    rig.root.visible = st.hide <= 0; st.hide -= dt;
    rig.root.position.copy(st.pos); rig.root.rotation.y = st.yaw + st.anim.yawOff;
    rig.root.scale.setScalar(st.scale);
    if (st.ph === 'on' && !A) st.U.uTop.value = 99;
    st.anim.update(dt, { speed: 0, fx: 1, sx: 0, grounded: false, vy: 0, block: false, ax: 0, az: 0 });
    // partes que o stand "gastou" (viraram origami) e vão se refazendo
    for (const b in st.torn) {
      const tr = st.torn[b]; tr.t -= dt;
      const k = tr.t > tr.regrow ? 0 : 1 - tr.t / tr.regrow;
      rig.j[b].scale.setScalar(Math.max(0.001, G.E.out(G.clamp(k, 0, 1))));
      if (tr.t <= 0) { rig.j[b].scale.setScalar(1); delete st.torn[b]; }
    }
    rig.secondary(dt);
    // folhinhas se soltando da borda de baixo (onde ele se desfaz)
    if (st.ph === 'on' && rig.root.visible && (st._fall = (st._fall || 0) - dt) <= 0) {
      st._fall = low() ? 0.16 : 0.07;
      const hp = rig.jointPos(Math.random() < 0.5 ? 'shinL' : 'shinR', tv);
      Pp.emit({ p: hp.add(tv2.set(G.rand(-0.15, 0.15), G.rand(0, 0.25), G.rand(-0.15, 0.15))), v: tv2.set(G.rand(-0.3, 0.3), -0.4, G.rand(-0.3, 0.3)), life: 1.1, size: G.rand(0.04, 0.08), grav: 0.6, drag: 2, col: PAPER });
    }
  }
  G.papelStandUpdate = standUpdate;
  // o stand gasta uma parte de si (vira origami): o osso some e volta a crescer depois
  G.papelTear = (f, bone, hold = 0.6, regrow = 0.8) => {
    const st = f.pst; if (!st) return;
    st.torn[bone] = { t: hold + regrow, regrow };
    G.SFX.play('paTear', 0.6);
    return st.rig.jointPos(bone, new T.Vector3());
  };
  // ação do stand: { dur, clip, place(A, st, out), spd, ev: [[t, fn(A, st)]], tick, end, manual, manualYaw }
  G.papelDo = (f, o) => {
    const st = getSt(f);
    if (!st.on) return null;
    const A = Object.assign({ t: 0, evi: 0, ev: [] }, o); A.ev = A.ev.slice().sort((a, b) => a[0] - b[0]);
    if (st.act && st.act.end) try { st.act.end(st.act, st); } catch (e) {}
    st.act = A;
    if (A.clip) st.anim.play(A.clip, { fade: 0.06, speed: A.cspeed || 1 });
    return A;
  };

  // ======================================================================
  // GANCHOS NO LUTADOR: entrada do stand, golpes só com stand, explosão a qualquer hora
  // ======================================================================
  const UP0 = G.Fighter.prototype.update, RESET0 = G.Fighter.prototype.reset;
  let nagT = 0;
  G.Fighter.prototype.reset = function (pos, yaw) {
    RESET0.call(this, pos, yaw);
    if (this.el === EL) { G.papelOff(this); if (this.rig.witchHat) this.rig.witchHat.visible = true; }
  };
  G.Fighter.prototype.update = function (dt) {
    if (!hookAI.done) hookAI();
    if (this.el !== EL) return UP0.call(this, dt);
    const inp = this.inp, st = getSt(this);
    // Explosão de Papel: espalhado pela arena até apertar Espaço (só anda com WASD, não faz mais nada)
    if (this._paHidden) {
      if (inp.jump) this._paGo = true;
      inp.jump = false; inp.dodge = false; inp.atk = false; inp.cast = -1; inp.block = false; inp.stand = false; inp.boom = false; this.bufCast = null;
    }
    if (inp.stand) { inp.stand = false; if (this.state !== 'dead') G.papelToggle(this); }
    // golpes controláveis: Ctrl (R3 no controle) explode os origamis guiados
    const boom = inp.boom; inp.boom = false;
    if (boom && this._paCtl && this._paCtl.length) { const l = this._paCtl.slice(); this._paCtl.length = 0; for (const e of l) { try { e.boom && e.boom(); } catch (er) {} } }
    // Explosão de Papel: a qualquer momento (no meio de golpes, apanhando, no chão), incancelável
    if (inp.cast >= 0) {
      const m = G.MOVES[this.deck[inp.cast]];
      if (m && m.anyTime && this.state !== 'dead' && this.state !== 'win' && !(this.cds[m.id] > 0) && this.chi >= m.cost && !(this.state === 'move' && this.move && this.move.anyTime)) {
        this.chi -= m.cost; this.cds[m.id] = m.cd; this.bufCast = null;
        this.stun = 0; this.downT = 0; this.vel.set(0, Math.min(0, this.vel.y), 0);
        this.state = 'free'; this.startMove(m); this.gcd = m.dur / this.tempo + 0.2; inp.cast = -1;
        if (G.Net) try { G.Net.act(this, 'cast', { s: this.deck.indexOf(m.id), pf: 0 }); } catch (e) {}
      }
    }
    // sem stand ligado: não ataca
    if (!G.papelReady(this)) {
      const want = inp.atk || (inp.cast >= 0 && !(G.MOVES[this.deck[inp.cast]] || {}).anyTime);
      if (want) {
        inp.atk = false; if (inp.cast >= 0 && !(G.MOVES[this.deck[inp.cast]] || {}).anyTime) inp.cast = -1; this.bufCast = null;
        if (this.isP && performance.now() - nagT > 1500) { nagT = performance.now(); FX.text(this.pos.clone().setY(this.pos.y + 2.4), 'Shift direito: stand', 'miss'); }
      }
    }
    UP0.call(this, dt);
    if (this.state === 'dead' && st.on) { st.on = false; st.ph = 'unforming'; st.t = 0; st.act = null; }
    standUpdate(this, dt);
    // surfe: flutua 1 m acima do chão
    if (this.buffs.paSurf) this.rig.root.position.y = this.pos.y + (this.buffs.paSurf.h || 0);
  };
  // online: o stand do amigo liga/desliga junto
  const NA0 = G.Fighter.prototype.netAct;
  G.Fighter.prototype.netAct = function (k, d) { if (k === 'pstand') { const st = getSt(this); if (!!d.on !== st.on) G.papelToggle(this, true); return; } return NA0.call(this, k, d); };

  // menos 50% de dano causado (custo da Explosão de Papel)
  const HIT0 = G.hit;
  G.hit = (tgt, o) => {
    if (o && o.src && o.src.buffs && o.src.buffs.paWeak && o.src !== tgt) o = Object.assign({}, o, { dmg: (o.dmg || 0) * 0.5 });
    if (tgt && tgt.buffs && tgt.buffs.paGuard && o && o.src && o.src !== tgt && G.papelGuardHit) { const r = G.papelGuardHit(tgt, o); if (r !== undefined) return r; }
    return HIT0(tgt, o);
  };

  // IA: liga o stand antes de lutar (ai.js carrega depois deste arquivo: o gancho entra na primeira atualização)
  function hookAI() {
    if (hookAI.done || !G.AI || !G.AI.update) return; hookAI.done = true;
    const AIU = G.AI.update.bind(G.AI);
    G.AI.update = (f, dt) => {
      if (f.el === EL && f.state !== 'dead') {
        const st = getSt(f);
        if (!st.on && st.ph === 'off' && (f._aiSt = (f._aiSt || 0) - dt) <= 0) { f._aiSt = 0.8; G.papelToggle(f); }
      }
      return AIU(f, dt);
    };
  }
  G.papelHookAI = hookAI;

  // pose do usuário chamando o stand (só o braço esquerdo: o direito virou papel)
  PO.paStance = { hips: [0, 0.3, 0], spine: [0.04], chest: [-0.02, -0.18, 0], head: [-0.04, -0.15, 0], legL: [-0.15, 0, 0.15], shinL: [0.22], legR: [0.18, 0, -0.14], shinR: [0.2], armL: [-0.3, 0, 0.35], foreL: [-1.2], handL: [0.3], armR: [0.05, 0, -0.2], foreR: [-0.4] };
  PO.paCall = { hips: [0, 0.2, 0], spine: [-0.06], chest: [-0.1, 0.25, 0], head: [-0.18, 0.2, 0], legL: [-0.2, 0, 0.2], shinL: [0.25], legR: [0.18, 0, -0.18], shinR: [0.2], armL: [-1.3, 0, 0.9], foreL: [-0.4], handL: [-0.3], armR: [-0.6, 0, -0.9], foreR: [-0.3], handR: [-0.3] };
  G.PAPEL.callClip = G.makeClip([[0, 'paStance'], [0.25, 'paCall', 'out'], [0.8, 'paCall'], [1.1, 'paStance', 'sine']], { upper: true });
})();
