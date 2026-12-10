// Núcleo: utilidades matemáticas, easings, áudio sintetizado
window.G = window.G || {};
(function () {
  const T = THREE;
  G.rand = (a, b) => a + Math.random() * (b - a);
  G.randi = (a, b) => Math.floor(G.rand(a, b + 1));
  G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  // libera geometrias de objetos removidos (evita vazamento de memória e travadas)
  G.disposeObj = (o) => { o.traverse && o.traverse((c) => { if (c.geometry && !c.geometry.userData.keep && c.geometry.dispose) c.geometry.dispose(); }); };
  G.damp = (a, b, k, dt) => G.lerp(a, b, 1 - Math.exp(-k * dt));
  G.angDiff = (a, b) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  G.v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  // yaw 0 = olhando para +z
  G.fwd = (yaw) => new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  // lado direito do personagem
  G.right = (yaw) => new T.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  G.flat = (v) => { v.y = 0; return v; };

  const c1 = 1.70158, c3 = c1 + 1;
  G.E = {
    lin: (t) => t,
    in: (t) => t * t,
    out: (t) => 1 - (1 - t) * (1 - t),
    io: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    cubic: (t) => 1 - Math.pow(1 - t, 3),
    expo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    snap: (t) => 1 - Math.pow(1 - t, 5),
    back: (t) => 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2),
    backIn: (t) => c3 * t * t * t - c1 * t * t,
    elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
    hold: (t) => (t < 1 ? 0 : 1),
  };

  // curva por pontos [[t,v],...] com interpolação suave
  G.curve = (pts, t) => {
    if (!pts || !pts.length) return 0;
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      if (t < pts[i + 1][0]) {
        const u = (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
        return G.lerp(pts[i][1], pts[i + 1][1], G.E.sine(u));
      }
    }
    return pts[pts.length - 1][1];
  };

  // ---------- Som sintetizado ----------
  let ac = null, master = null, noiseBuf = null;
  function ensure() {
    if (ac) return true;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.35;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }
  function noise(dur, type, f0, f1, q, vol, attack = 0.005) {
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  function tone(dur, f0, f1, vol, type = 'sine') {
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  // som que cresce (subida invertida) e sino
  function swell(dur, f0, f1, vol, type = 'sine') {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.08);
  }
  function bell(f, dur, vol) { tone(dur, f, f * 0.998, vol); tone(dur * 0.7, f * 2.76, f * 2.75, vol * 0.45); tone(dur * 0.45, f * 5.4, f * 5.38, vol * 0.2); }
  // "voz" sintetizada: dente-de-serra passando por um formante
  function vox(dur, f0, f1, form, vol, delay = 0) {
    const t = ac.currentTime + delay, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    fl.type = 'bandpass'; fl.frequency.value = form; fl.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  const after = (ms, fn) => setTimeout(() => { try { fn(); } catch (e) {} }, ms);
  let lastPlay = {};
  G.SFX = {
    on: true,
    unlock() { if (ensure() && ac.state === 'suspended') ac.resume(); },
    play(name, vol = 1) {
      if (!this.on || !ensure()) return;
      const now = performance.now();
      if (lastPlay[name] && now - lastPlay[name] < 35) return;
      lastPlay[name] = now;
      switch (name) {
        case 'rock': noise(0.35, 'lowpass', 900, 120, 1, 0.6 * vol); tone(0.25, 90, 40, 0.4 * vol); break;
        case 'rumble': noise(0.9, 'lowpass', 300, 60, 1, 0.7 * vol, 0.05); tone(0.8, 55, 30, 0.5 * vol); break;
        case 'crack': noise(0.18, 'highpass', 2500, 800, 1, 0.35 * vol); noise(0.3, 'lowpass', 600, 100, 1, 0.5 * vol); break;
        case 'whoosh': noise(0.4, 'bandpass', 500, 2400, 1.2, 0.45 * vol, 0.06); break;
        case 'wind': noise(1.0, 'bandpass', 300, 900, 0.8, 0.35 * vol, 0.2); break;
        case 'gust': noise(0.5, 'bandpass', 1800, 300, 0.7, 0.55 * vol, 0.02); break;
        case 'hit': noise(0.12, 'lowpass', 2000, 300, 1, 0.6 * vol); tone(0.12, 180, 70, 0.35 * vol, 'triangle'); break;
        case 'heavy': noise(0.3, 'lowpass', 1500, 80, 1, 0.8 * vol); tone(0.3, 120, 35, 0.6 * vol, 'triangle'); break;
        case 'block': tone(0.1, 500, 300, 0.25 * vol, 'square'); noise(0.08, 'highpass', 3000, 1500, 1, 0.2 * vol); break;
        case 'parry': tone(0.35, 1200, 1800, 0.25 * vol, 'sine'); tone(0.35, 1800, 2400, 0.15 * vol, 'sine'); break;
        case 'jump': noise(0.2, 'bandpass', 400, 1200, 1, 0.2 * vol); break;
        case 'land': noise(0.15, 'lowpass', 500, 100, 1, 0.3 * vol); break;
        case 'chi': tone(0.25, 400, 900, 0.15 * vol); break;
        case 'super': tone(1.2, 80, 40, 0.5 * vol, 'sawtooth'); noise(1.2, 'bandpass', 200, 2000, 0.6, 0.4 * vol, 0.3); break;
        case 'ko': tone(1.5, 200, 40, 0.5 * vol, 'triangle'); noise(1.2, 'lowpass', 800, 60, 1, 0.6 * vol); break;
        case 'ui': tone(0.06, 700, 900, 0.12 * vol, 'square'); break;
        case 'fire': noise(0.5, 'bandpass', 700, 250, 0.7, 0.55 * vol, 0.02); noise(0.25, 'highpass', 3500, 2000, 1, 0.15 * vol); tone(0.3, 110, 60, 0.2 * vol, 'triangle'); break;
        case 'boom': noise(0.6, 'lowpass', 1800, 70, 1, 0.8 * vol, 0.01); tone(0.5, 90, 30, 0.6 * vol, 'triangle'); break;
        case 'splash': noise(0.35, 'bandpass', 1600, 500, 1.4, 0.5 * vol, 0.01); noise(0.5, 'lowpass', 700, 150, 1, 0.3 * vol, 0.05); break;
        case 'ice': tone(0.15, 2400, 1600, 0.15 * vol, 'triangle'); noise(0.25, 'highpass', 4000, 2500, 1, 0.3 * vol); break;
        case 'smoke': noise(0.7, 'lowpass', 1100, 180, 0.7, 0.42 * vol, 0.05); noise(0.35, 'bandpass', 2600, 900, 0.9, 0.1 * vol, 0.03); break;
        case 'poof': noise(0.3, 'lowpass', 2200, 250, 1, 0.5 * vol, 0.005); tone(0.18, 260, 90, 0.18 * vol, 'triangle'); break;
        case 'chosen': // "cho-SEN!" curtinho (cobre a fala quando ela atrasa)
          noise(0.05, 'highpass', 3800, 2600, 1, 0.22 * vol, 0.004);
          vox(0.08, 190, 170, 750, 0.5 * vol, 0.03); vox(0.12, 175, 120, 1900, 0.42 * vol, 0.1);
          noise(0.06, 'bandpass', 5000, 4000, 2, 0.1 * vol, 0.004); break;
        case 'tstop': // subida invertida, estrondo, sino agudo
          swell(0.9, 80, 1500, 0.28 * vol, 'sawtooth'); noise(0.95, 'bandpass', 200, 5000, 0.7, 0.45 * vol, 0.88);
          after(900, () => { noise(1.4, 'lowpass', 1600, 45, 1, 0.9 * vol, 0.01); tone(1.4, 75, 26, 0.75 * vol, 'triangle'); bell(1980, 2.4, 0.22 * vol); bell(2970, 1.6, 0.08 * vol); });
          break;
        case 'tick': tone(0.045, 2600, 2400, 0.2 * vol, 'square'); noise(0.035, 'highpass', 7000, 5000, 1, 0.25 * vol, 0.002); break;
        case 'tock': tone(0.055, 1700, 1600, 0.18 * vol, 'square'); noise(0.04, 'highpass', 5000, 3500, 1, 0.2 * vol, 0.002); break;
        case 'tresume': // o tempo volta: desce rápido e bate
          noise(0.6, 'bandpass', 5000, 180, 0.8, 0.5 * vol, 0.02); tone(0.55, 1500, 80, 0.25 * vol, 'sawtooth');
          after(480, () => { noise(0.35, 'lowpass', 900, 70, 1, 0.7 * vol); tone(0.35, 95, 38, 0.5 * vol, 'triangle'); }); break;
        // lapso (stand carmesim)
        case 'terase': // tempo apagado: vidro estilhaçando, zumbido grave desafinado e sino dissonante
          noise(0.5, 'highpass', 6500, 2500, 1.5, 0.5 * vol, 0.002); after(60, () => noise(0.35, 'highpass', 8500, 3000, 2, 0.35 * vol, 0.002)); after(140, () => noise(0.3, 'bandpass', 4500, 1800, 3, 0.3 * vol, 0.002));
          tone(2.2, 62, 38, 0.45 * vol, 'sawtooth'); tone(2.2, 65.5, 40, 0.32 * vol, 'sawtooth'); swell(0.3, 2400, 140, 0.2 * vol, 'triangle');
          after(260, () => { bell(523, 2.4, 0.13 * vol); bell(554, 2.1, 0.11 * vol); vox(1.1, 70, 52, 320, 0.3 * vol); }); break;
        case 'tbeat': tone(0.14, 72, 44, 0.55 * vol, 'sine'); noise(0.08, 'lowpass', 300, 60, 1, 0.3 * vol, 0.004); after(170, () => tone(0.16, 64, 40, 0.42 * vol, 'sine')); break; // batida de coração
        case 'treturn': // o tempo volta: fita rebobinando e estalo
          tone(0.36, 120, 1900, 0.2 * vol, 'sawtooth'); noise(0.32, 'bandpass', 600, 5200, 1, 0.35 * vol, 0.01);
          after(340, () => { noise(0.12, 'highpass', 5000, 2500, 1, 0.45 * vol, 0.002); tone(0.45, 95, 34, 0.55 * vol, 'triangle'); noise(0.4, 'lowpass', 900, 60, 1, 0.5 * vol, 0.005); }); break;
        case 'tskip': tone(0.05, 1800, 600, 0.2 * vol, 'square'); after(45, () => tone(0.05, 420, 1600, 0.15 * vol, 'square')); noise(0.1, 'bandpass', 3000, 800, 2, 0.3 * vol, 0.002); break; // instante pulado
        case 'rift': noise(0.7, 'lowpass', 420, 60, 1, 0.6 * vol, 0.04); tone(0.8, 92, 38, 0.4 * vol, 'sawtooth'); noise(0.22, 'highpass', 5200, 2000, 1, 0.28 * vol, 0.004); tone(0.6, 300, 290, 0.06 * vol, 'sine'); break; // portal
        case 'erase': noise(0.26, 'bandpass', 200, 6500, 1.5, 0.42 * vol, 0.004); tone(0.22, 1700, 90, 0.22 * vol, 'sawtooth'); after(120, () => noise(0.15, 'lowpass', 700, 80, 1, 0.4 * vol, 0.003)); break; // espaço apagado
        case 'slash': noise(0.16, 'highpass', 3400, 7200, 1.2, 0.42 * vol, 0.003); tone(0.12, 2300, 900, 0.07 * vol, 'triangle'); break; // corte
        case 'omen': tone(0.6, 880, 870, 0.08 * vol, 'sine'); tone(0.6, 932, 925, 0.07 * vol, 'sine'); after(120, () => tone(0.25, 1760, 1500, 0.05 * vol, 'triangle')); break; // presságio
        case 'zap': tone(0.25, 900, 120, 0.3 * vol, 'sawtooth'); noise(0.3, 'highpass', 5000, 1500, 0.8, 0.5 * vol, 0.005); break;
        // clima e causalidade
        case 'thunder': noise(0.12, 'highpass', 6000, 2500, 0.8, 0.6 * vol, 0.002); after(60, () => noise(1.4, 'lowpass', 900, 40, 0.9, 0.8 * vol, 0.01)); tone(0.8, 70, 35, 0.3 * vol, 'sawtooth'); break;
        case 'rain': noise(1.2, 'highpass', 3000, 5000, 0.6, 0.18 * vol, 0.2); break;
        case 'croak': vox(0.16, 180, 120, 500, 0.25 * vol, 0); vox(0.14, 170, 110, 450, 0.2 * vol, 0.2); break;
        case 'hail': for (let i = 0; i < 5; i++) after(i * 60, () => noise(0.05, 'highpass', 4000, 3000, 2, 0.25 * vol)); break;
        case 'fatebell': bell(220, 1.6, 0.25 * vol); after(180, () => bell(165, 1.4, 0.18 * vol)); break;
        case 'clatter': noise(0.25, 'bandpass', 1800, 600, 2, 0.45 * vol, 0.002); after(90, () => noise(0.18, 'bandpass', 1200, 400, 2, 0.35 * vol)); tone(0.12, 300, 200, 0.2 * vol, 'square'); break;
        // teia
        // céu (stand que acelera o tempo)
        case 'haccel': swell(0.7, 120, 2400, 0.22 * vol, 'sawtooth'); noise(0.8, 'bandpass', 300, 6000, 0.8, 0.3 * vol, 0.5); for (let i = 0; i < 8; i++) after(80 + i * (70 - i * 6), () => tone(0.03, 2600, 2400, 0.12 * vol, 'square')); break; // relógio disparando
        case 'hheaven': swell(1.0, 90, 3000, 0.28 * vol, 'sawtooth'); noise(1.1, 'bandpass', 200, 7000, 0.7, 0.4 * vol, 0.9);
          for (let i = 0; i < 16; i++) after(60 + i * Math.max(18, 90 - i * 6), () => tone(0.025, 2700, 2500, 0.12 * vol, 'square'));
          after(1050, () => { bell(1568, 2.6, 0.2 * vol); bell(2093, 2.0, 0.12 * vol); bell(2637, 1.6, 0.07 * vol); tone(1.2, 70, 35, 0.5 * vol, 'triangle'); }); break;
        case 'hreset': noise(1.6, 'lowpass', 2000, 40, 1, 0.9 * vol, 0.01); tone(1.6, 60, 22, 0.7 * vol, 'triangle'); bell(1046, 3.2, 0.22 * vol); bell(1318, 3.0, 0.16 * vol); bell(1568, 2.8, 0.14 * vol); swell(0.5, 4000, 200, 0.15 * vol, 'sine'); break; // o universo recomeça
        case 'umdark': noise(0.5, 'lowpass', 900, 80, 1, 0.5 * vol, 0.05); tone(0.5, 110, 40, 0.35 * vol, 'sine'); break;
        case 'umsink': noise(0.45, 'lowpass', 600, 60, 2, 0.45 * vol, 0.02); tone(0.4, 180, 50, 0.25 * vol, 'sine'); break;
        case 'umslash': noise(0.14, 'bandpass', 2500, 500, 2, 0.4 * vol, 0.003); tone(0.12, 300, 90, 0.12 * vol, 'sawtooth'); break;
        case 'umspike': noise(0.18, 'bandpass', 1200, 300, 3, 0.4 * vol, 0.002); tone(0.15, 220, 70, 0.2 * vol, 'square'); break;
        case 'umhowl': vox(0.9, 260, 420, 600, 0.3 * vol, 0); tone(0.9, 130, 90, 0.1 * vol, 'sawtooth'); break;
        case 'umcaw': vox(0.18, 900, 600, 1400, 0.22 * vol, 0); vox(0.16, 850, 550, 1400, 0.18 * vol, 0.2); break;
        case 'umbite': noise(0.1, 'lowpass', 1500, 200, 1, 0.5 * vol, 0.002); tone(0.1, 160, 60, 0.3 * vol, 'square'); break;
        case 'umvoid': swell(0.8, 40, 180, 0.35 * vol, 'sine'); noise(0.8, 'lowpass', 300, 1200, 1, 0.25 * vol, 0.5); break;
        case 'umimplode': swell(0.35, 300, 40, 0.3 * vol, 'sawtooth'); after(330, () => { noise(0.9, 'lowpass', 1200, 40, 1, 0.7 * vol, 0.002); tone(0.9, 70, 25, 0.5 * vol, 'sine'); }); break;
        case 'umrise': noise(0.6, 'lowpass', 200, 1500, 1, 0.35 * vol, 0.2); tone(0.6, 60, 140, 0.25 * vol, 'sawtooth'); break;
        case 'umeclipse': tone(1.4, 55, 50, 0.18 * vol, 'sawtooth'); tone(1.4, 58, 52, 0.18 * vol, 'sawtooth'); tone(1.4, 82, 75, 0.12 * vol, 'sawtooth'); break;
        case 'umgrab': noise(0.3, 'bandpass', 400, 1600, 2, 0.35 * vol, 0.01); tone(0.25, 90, 160, 0.2 * vol, 'triangle'); break;
        case 'hknife': noise(0.08, 'highpass', 6000, 9000, 2, 0.28 * vol, 0.002); tone(0.09, 3200, 2600, 0.06 * vol, 'triangle'); break; // lâmina cortando o ar
        case 'hzip': noise(0.14, 'bandpass', 900, 5200, 1.4, 0.35 * vol, 0.004); tone(0.08, 600, 2200, 0.06 * vol, 'sine'); break; // passo rápido demais
        case 'hdisc': tone(0.3, 300, 1400, 0.12 * vol, 'triangle'); noise(0.25, 'bandpass', 2500, 900, 3, 0.2 * vol, 0.01); after(120, () => tone(0.2, 1400, 1800, 0.08 * vol, 'sine')); break; // disco girando
        case 'hgrav': tone(0.7, 220, 45, 0.35 * vol, 'sine'); noise(0.6, 'lowpass', 500, 60, 1, 0.45 * vol, 0.1); swell(0.5, 60, 600, 0.1 * vol, 'triangle'); break; // gravidade invertida
        case 'hsun': swell(0.35, 400, 3200, 0.18 * vol, 'sine'); after(320, () => { noise(0.5, 'highpass', 3000, 1200, 0.8, 0.35 * vol, 0.004); bell(2349, 1.2, 0.12 * vol); }); break; // sol estourando
        case 'hslow': tone(0.9, 900, 60, 0.18 * vol, 'sawtooth'); noise(0.8, 'lowpass', 1800, 90, 1, 0.3 * vol, 0.05); tone(0.9, 1200, 120, 0.06 * vol, 'sine'); break; // tempo se arrastando
        case 'hgallop': for (let i = 0; i < 6; i++) after(i * 110, () => { noise(0.06, 'lowpass', 700, 120, 1, 0.45 * vol, 0.003); tone(0.06, 140, 70, 0.25 * vol, 'triangle'); }); break; // galope
        case 'thwip': noise(0.09, 'bandpass', 3800, 1600, 2.2, 0.45 * vol, 0.003); tone(0.07, 1500, 700, 0.1 * vol, 'triangle'); break; // disparo do pulso
        case 'zip': noise(0.32, 'bandpass', 900, 3400, 3, 0.35 * vol, 0.01); tone(0.28, 600, 1300, 0.07 * vol, 'sine'); break; // fio esticando / sendo puxado
        case 'webhit': noise(0.16, 'lowpass', 1400, 200, 1, 0.45 * vol, 0.004); noise(0.12, 'bandpass', 2600, 1200, 3, 0.15 * vol, 0.01); break; // teia grudando
        case 'sense': tone(0.5, 2400, 2300, 0.05 * vol, 'sine'); tone(0.5, 2520, 2440, 0.05 * vol, 'sine'); tone(0.12, 1800, 2600, 0.06 * vol, 'triangle'); break; // formigamento do sentido aranha
        case 'roar': noise(0.9, 'lowpass', 600, 90, 1.2, 0.7 * vol, 0.04); tone(0.8, 90, 45, 0.45 * vol, 'sawtooth'); vox(0.7, 110, 70, 450, 0.25 * vol); break; // rugido do simbionte
        case 'clank': tone(0.12, 900, 600, 0.18 * vol, 'square'); noise(0.1, 'highpass', 4500, 2500, 1, 0.3 * vol, 0.002); tone(0.3, 2200, 2100, 0.06 * vol, 'sine'); break; // metal
        case 'boing': tone(0.35, 180, 620, 0.25 * vol, 'triangle'); noise(0.12, 'bandpass', 1200, 2400, 2, 0.15 * vol, 0.005); break; // teia elástica
        case 'rbstretch': tone(0.22, 140, 90, 0.16 * vol, 'sawtooth'); tone(0.22, 210, 150, 0.08 * vol, 'triangle'); break; // borracha esticando (rangido)
      }
    },
  };
})();
