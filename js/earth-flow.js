// Dobra de Terra, animação refeita: todo golpe vira um clipe denso (>= 80 quadros a 22 por segundo)
// com antecipação antes de cada pancada, passagem do ponto (overshoot), arrasto das pontas do corpo
// (cabeça e mãos chegam um pouco depois do tronco) e um fechamento próprio da terra
// (respira, sacode a poeira das mãos, saúda ou firma o pé) antes de voltar à guarda.
// O golpe pode ser cancelado logo depois do último efeito, então o fechamento longo não trava a luta.
(function () {
  const FPS = 22, MIN_FR = 81, TARGET = (MIN_FR - 1) / FPS; // 80 intervalos = 3,64s
  const KEYS = G.JN.concat(['root']);
  const Z = [0, 0, 0];
  const S = 'eStance';
  const def = (n, p) => (G.POSE[n] = p);

  // ---------- poses novas do fechamento ----------
  def('eExhale', { root: [0, -0.12, 0], hips: [0, 0.2, 0], spine: [0.32], chest: [0.18, -0.1, 0], head: [0.2, -0.1, 0], legR: [-0.45, 0, -0.32], shinR: [0.7], legL: [0.3, 0, 0.32], shinL: [0.6], armL: [-0.25, 0, 0.3], foreL: [-0.9], armR: [-0.3, 0, -0.3], foreR: [-0.9], handL: [0.3], handR: [0.3] });
  def('eSalute', { root: [0, -0.04, 0], hips: [0, 0.1, 0], spine: [0.28], chest: [0.12], head: [0.32], legR: [-0.3, 0, -0.28], shinR: [0.35], legL: [0.2, 0, 0.28], shinL: [0.3], armR: [-1.25, 0, 0.42], foreR: [-1.55], handR: [0, 0, 0.2], armL: [-1.2, 0, -0.42], foreL: [-1.5], handL: [-0.5, 0, -0.3] });
  def('eSaluteUp', { root: [0, 0.02, 0], hips: [0, 0.1, 0], spine: [0.02], chest: [-0.05], head: [-0.08], legR: [-0.3, 0, -0.28], shinR: [0.3], legL: [0.2, 0, 0.28], shinL: [0.25], armR: [-1.3, 0, 0.42], foreR: [-1.6], handR: [0, 0, 0.2], armL: [-1.25, 0, -0.42], foreL: [-1.55], handL: [-0.5, 0, -0.3] });
  def('eDustA', { root: [0, -0.06, 0], spine: [0.22], chest: [0.1, 0.15, 0], head: [0.35, 0.1, 0], legR: [-0.4, 0, -0.3], shinR: [0.55], legL: [0.25, 0, 0.3], shinL: [0.45], armL: [-0.85, 0, -0.15], foreL: [-1.0], handL: [0.4, 0, 0.5], armR: [-0.75, 0, 0.2], foreR: [-1.25], handR: [-0.2, 0, -0.6] });
  def('eDustB', { root: [0, -0.06, 0], spine: [0.22], chest: [0.1, -0.15, 0], head: [0.35, -0.1, 0], legR: [-0.4, 0, -0.3], shinR: [0.55], legL: [0.25, 0, 0.3], shinL: [0.45], armL: [-0.75, 0, -0.2], foreL: [-1.25], handL: [-0.2, 0, 0.6], armR: [-0.85, 0, 0.15], foreR: [-1.0], handR: [0.4, 0, -0.5] });
  def('eNeckL', { root: [0, -0.02, 0], hips: [0, 0.25, 0], spine: [0.1], chest: [-0.12, -0.1, 0.05], head: [-0.1, 0.25, 0.45], legR: [-0.42, 0, -0.3], shinR: [0.5], legL: [0.3, 0, 0.3], shinL: [0.45], armR: [-0.45, 0, -0.4], foreR: [-1.2], armL: [0.1, 0, 0.55], foreL: [-0.4], handL: [0, 0, 0.3] });
  def('eNeckR', { root: [0, -0.02, 0], hips: [0, 0.25, 0], spine: [0.1], chest: [-0.12, 0.1, -0.05], head: [-0.1, -0.25, -0.45], legR: [-0.42, 0, -0.3], shinR: [0.5], legL: [0.3, 0, 0.3], shinL: [0.45], armR: [0.1, 0, -0.55], foreR: [-0.4], armL: [-0.45, 0, 0.4], foreL: [-1.2], handR: [0, 0, -0.3] });
  def('eFootPlant', { root: [0, -0.22, 0], hips: [0, 0.3, 0], spine: [0.22], chest: [0.05, -0.15, 0], head: [-0.15, -0.15, 0], legR: [-0.55, 0, -0.5], shinR: [0.9], legL: [0.35, 0, 0.5], shinL: [0.8], armR: [-1.3, 0, -0.35], foreR: [-1.5], armL: [-0.7, 0, 0.45], foreL: [-1.95], handR: [0.2], handL: [0.2] });
  def('eReady', { root: [0, -0.04, 0], hips: [0, 0.32, 0], spine: [0.1], chest: [0.02, -0.18, 0], head: [-0.12, -0.18, 0], legR: [-0.48, 0, -0.32], shinR: [0.6], legL: [0.3, 0, 0.32], shinL: [0.55], armR: [-1.25, 0, -0.22], foreR: [-1.45], armL: [-0.6, 0, 0.35], foreL: [-2.05] });
  // três fechamentos diferentes, escolhidos por golpe
  const TAILS = [
    [['eDustA', 'io'], ['eDustB', 'io'], ['eDustA', 'io'], ['eReady', 'sine']], // sacode a poeira das mãos
    [['eSalute', 'io'], ['eSalute', 'lin'], ['eSaluteUp', 'out'], ['eReady', 'sine']], // punho na palma, curva a cabeça
    [['eNeckL', 'io'], ['eNeckR', 'io'], ['eFootPlant', 'expo'], ['eReady', 'sine']], // estala o pescoço e firma o pé
  ];

  // ---------- aritmética de poses ----------
  const pose = (n) => G.getPose(n);
  const get = (p, n) => p[n] || Z;
  function mix(a, b, t) { return G.P.blend(a, b, t); }
  function extra(a, b, k) { // a + (a-b)*k: passa além de a, na direção oposta a b
    const o = {};
    for (const n of KEYS) {
      if (!a[n] && !b[n]) continue;
      const x = get(a, n), y = get(b, n);
      o[n] = [(x[0] || 0) + ((x[0] || 0) - (y[0] || 0)) * k, (x[1] || 0) + ((x[1] || 0) - (y[1] || 0)) * k, (x[2] || 0) + ((x[2] || 0) - (y[2] || 0)) * k];
    }
    return o;
  }
  function evalKeys(k, t) {
    if (t <= k[0].t) return k[0].p;
    for (let i = 0; i < k.length - 1; i++) {
      if (t < k[i + 1].t) {
        const u = (t - k[i].t) / Math.max(1e-4, k[i + 1].t - k[i].t);
        return mix(k[i].p, k[i + 1].p, (G.E[k[i + 1].e] || G.E.io)(u));
      }
    }
    return k[k.length - 1].p;
  }
  // arrasto: as pontas do corpo seguem o tronco com um pequeno atraso (segundos)
  const LAG = { chest: 0.015, neck: 0.03, head: 0.045, foreL: 0.02, foreR: 0.02, handL: 0.04, handR: 0.04, footL: 0.015, footR: 0.015 };
  const STRIKE = { snap: 1, expo: 1, back: 1 };
  const TIMED = ['rise', 'hold', 'gap', 'delay', 'rate'];
  let hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

  function rebuild(m) {
    if (m._flow) return;
    m._flow = true;
    const a = m.a.map((q) => [q[0], q[1], q[2]]).sort((x, y) => x[0] - y[0]);
    const evT = (m.ev || []).map((e) => e[0]);
    const lastEv = evT.length ? Math.max(...evT) : 0;
    const endT = Math.max(m.dur || 0, a[a.length - 1][0]);
    const actEnd = a.length > 1 ? a[a.length - 2][0] : a[0][0];
    const tA = Math.max(lastEv, actEnd, 0.05);
    // a parte de ação fica mais lenta e cheia; o retorno à guarda é substituído pelo fechamento
    const s1 = G.clamp(0.9 / tA, 1.15, 2.0);
    const R = (t) => (t <= tA ? t * s1 : tA * s1 + (t - tA) * 1.4);
    const tS = R(tA);
    const D = Math.max(TARGET + 0.02, tS + 1.1);

    // 1) keyframes da ação no tempo novo, com antecipação e overshoot
    const src = a.filter((q) => q[0] <= tA + 1e-6).map((q) => ({ t: R(q[0]), p: pose(q[1]), e: q[2] || 'io' }));
    if (!src.length) src.push({ t: 0, p: pose(S), e: 'io' });
    const k = [src[0]];
    for (let i = 1; i < src.length; i++) {
      const prev = src[i - 1], cur = src[i], next = src[i + 1];
      const gap = cur.t - prev.t;
      if (STRIKE[cur.e] && gap > 0.09) { // recua antes de bater
        k.push({ t: cur.t - Math.min(0.13, gap * 0.4), p: extra(prev.p, cur.p, 0.22), e: 'io' });
      }
      k.push(cur);
      if (STRIKE[cur.e]) { // passa do ponto e volta
        const room = next ? next.t - cur.t : 0.3;
        if (room > 0.08) k.push({ t: cur.t + Math.min(0.09, room * 0.35), p: extra(cur.p, prev.p, 0.1), e: 'out' });
      }
    }
    // 2) fechamento: segura o impacto, solta o ar, gesto da terra, guarda
    const last = k[k.length - 1].p;
    const L = D - tS;
    const tail = TAILS[hash(m.id) % TAILS.length];
    k.push({ t: tS + L * 0.14, p: mix(last, pose('eExhale'), 0.25), e: 'out' });
    k.push({ t: tS + L * 0.3, p: pose('eExhale'), e: 'sine' });
    k.push({ t: tS + L * 0.46, p: pose(tail[0][0]), e: tail[0][1] });
    k.push({ t: tS + L * 0.58, p: pose(tail[1][0]), e: tail[1][1] });
    k.push({ t: tS + L * 0.7, p: pose(tail[2][0]), e: tail[2][1] });
    k.push({ t: tS + L * 0.86, p: pose(tail[3][0]), e: tail[3][1] });
    k.push({ t: D, p: pose(S), e: 'sine' });

    // 3) amostra a 22 quadros por segundo, com arrasto e respiração pesada no fechamento
    const nF = Math.max(MIN_FR, Math.ceil(D * FPS) + 1);
    const out = [];
    for (let f = 0; f < nF; f++) {
      const t = Math.min(D, f / FPS);
      const base = G.P.clone(evalKeys(k, t));
      for (const n in LAG) { const lp = evalKeys(k, Math.max(0, t - LAG[n])); if (lp[n] || base[n]) base[n] = (lp[n] || Z).slice(); }
      if (t > tS) { // ofegante depois do esforço, diminuindo até a guarda
        const w = Math.max(0, 1 - (t - tS) / L) * Math.min(1, (t - tS) * 4);
        const b = Math.sin((t - tS) * 7.5) * w;
        G.P.add(base, 'chest', b * 0.06, 0, 0); G.P.add(base, 'head', -b * 0.04, 0, 0);
        G.P.add(base, 'armL', b * 0.05, 0, b * 0.03); G.P.add(base, 'armR', b * 0.05, 0, -b * 0.03);
      }
      out.push([t, base, 'lin']);
    }
    m.a = out;
    m.dur = D;
    m.frames = nF;

    // 4) eventos e curvas no tempo novo (o fechamento não dispara nada)
    m.ev = (m.ev || []).map((e) => {
      const p = e[2] ? Object.assign({}, e[2]) : e[2];
      if (p) for (const key of TIMED) if (typeof p[key] === 'number') p[key] *= s1;
      return [R(e[0]), e[1], p].concat(e.slice(3));
    });
    const seg = (list) => list && list.map((s) => [R(s[0]), R(s[1])].concat(s.slice(2)));
    const crv = (list) => list && list.map((s) => [R(s[0])].concat(s.slice(1)));
    if (m.spin) m.spin = seg(m.spin);
    if (m.flip) m.flip = seg(m.flip);
    if (m.roll) m.roll = seg(m.roll);
    if (m.lift) m.lift = crv(m.lift);
    if (m.fwd) m.fwd = crv(m.fwd);
    if (m.hold && typeof m.hold.at === 'number') m.hold = Object.assign({}, m.hold, { at: R(m.hold.at) });
    // pode cancelar o fechamento: emenda golpe, anda, pula ou esquiva logo depois do último efeito
    const lastR = m.ev.length ? Math.max(...m.ev.map((e) => e[0])) : 0;
    m.rec = Math.min(D, Math.max(lastR, tS) + 0.2);
    m.chainT = Math.max(lastR + 0.1, tS * 0.75);
    m.gcdT = tS + 0.3; // pausa entre dobras medida pela ação, não pelo fechamento
    m.flow = true;
  }

  for (const list of [G.MOVELIST && G.MOVELIST.earth, G.BASICLIST && G.BASICLIST.earth]) if (list) list.forEach(rebuild);
  G.earthFlow = { rebuild, FPS, MIN_FR };
})();
