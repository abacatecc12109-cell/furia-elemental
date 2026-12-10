// Dobra pelas setas: gestos para lançar, setas seguradas para guiar o elemento, ritmo perfeito
(function () {
  const T = THREE, FX = G.FX;
  const ARROWS = { arrowup: 'U', arrowdown: 'D', arrowleft: 'L', arrowright: 'R' };
  const SYM = { U: '↑', D: '↓', L: '←', R: '→' };
  const SLOTS = ['UU', 'DD', 'LL', 'RR', 'DU', 'UD', 'LR', 'RL'];
  const WIN = 0.35;          // tempo máximo entre dois toques
  const PERF = [0.06, 0.2];  // janela do ritmo perfeito

  const Gs = (G.Gesture = {
    ARROWS, SYM, SLOTS,
    buf: [],
    pending: null, // gesto de suprema esperando o 3º toque
    lastHint: '', hintT: 0,
    sym: (code) => code.split('').map((c) => SYM[c]).join(''),
    slotLabel(slot, m) { return Gs.sym(SLOTS[slot]) + (m && m.sup ? '↑' : ''); },

    // toque numa seta → devolve {slot, perfect} quando um gesto se completa
    press(dir, t, deck) {
      const b = Gs.buf;
      if (b.length && t - b[b.length - 1].t > WIN) b.length = 0;
      if (Gs.pending && t - Gs.pending.t > WIN + 0.1) Gs.pending = null;
      b.push({ d: dir, t });
      Gs.hintT = 0.6; Gs.lastHint = b.map((x) => x.d).join('');
      // 3º toque de uma suprema
      if (Gs.pending) {
        const pd = Gs.pending; Gs.pending = null;
        if (dir === 'U') { b.length = 0; return { slot: pd.slot, perfect: pd.perfect && t - pd.t >= PERF[0] && t - pd.t <= PERF[1] + 0.05 }; }
      }
      if (b.length < 2) return null;
      const a = b[b.length - 2], z = b[b.length - 1];
      const code = a.d + z.d, gap = z.t - a.t;
      const slot = SLOTS.indexOf(code);
      if (slot < 0) return null;
      const m = deck && G.MOVES[deck[slot]];
      const perfect = gap >= PERF[0] && gap <= PERF[1];
      b.length = 0;
      if (m && m.sup) { Gs.pending = { slot, perfect, t }; return null; }
      return { slot, perfect };
    },
    reset() { Gs.buf.length = 0; Gs.pending = null; Gs.lastHint = ''; },
  });

  // ---------- poses dos gestos (só tronco e braços) ----------
  const def = (n, p) => (G.POSE[n] = p);
  def('gU', { chest: [0.15, 0.1, 0], armR: [-1.6, 0, 0.05], foreR: [-0.1], handR: [-1.2], armL: [-1.4, 0, -0.05], foreL: [-0.3], handL: [-1.1] });
  def('gD', { spine: [0.2], chest: [0.15], armR: [0.3, 0, -0.35], foreR: [-1.9], armL: [0.3, 0, 0.35], foreL: [-1.9] });
  def('gL', { chest: [0.05, -0.5, 0], armL: [-1.3, 0, 1.1], foreL: [-0.2], handL: [-0.8], armR: [-1.3, 0, 0.5], foreR: [-0.6] });
  def('gR', { chest: [0.05, 0.5, 0], armR: [-1.3, 0, -1.1], foreR: [-0.2], handR: [-0.8], armL: [-1.3, 0, -0.5], foreL: [-0.6] });
  def('gCtrl', { chest: [0.1, 0.15, 0], armR: [-1.45, 0, -0.1], foreR: [-0.25], handR: [-0.9], armL: [-1.2, 0, 0.3], foreL: [-0.9], handL: [-0.6] });

  let clips = null;
  function getClips() {
    if (clips) return clips;
    clips = {};
    for (const d of ['U', 'D', 'L', 'R']) clips[d] = G.makeClip([[0, 'g' + d, 'back'], [0.12, 'g' + d], [0.32, 'neutral', 'sine']], { upper: true, out: 0.15 });
    return clips;
  }

  let ctrlC = null;
  Gs.ctrlClip = () => ctrlC || (ctrlC = G.makeClip([[0, 'gCtrl', 'out'], [0.25, 'gCtrl'], [0.45, 'neutral', 'sine']], { upper: true, out: 0.15 }));

  // efeito visual do toque: braço faz o gesto e solta energia da mão
  Gs.armFx = (f, dir, camF, camR) => {
    if (f.state === 'free' || f.state === 'block') { if (f.state === 'free') f.anim.play(getClips()[dir], { fade: 0.05 }); }
    const h = f.handPos('R');
    const v = dir === 'U' ? camF.clone() : dir === 'D' ? camF.clone().multiplyScalar(-1) : dir === 'L' ? camR.clone().multiplyScalar(-1) : camR.clone();
    const col = FX.elCol(f.el);
    FX.glow(h, 6, { color: col, size: 0.22, speed: 1.5, dir: v.clone().multiplyScalar(3), life: 0.6 });
    FX.streak(h, v, 0.9, { speed: 5, life: 0.25 });
    G.SFX.play('whoosh', 0.18);
  };

  // brilho dourado das mãos no ritmo perfeito
  Gs.perfectFx = (f, dur) => {
    FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'Perfeito!', 'crit');
    G.SFX.play('super', 0.35);
    FX.ring(f.pos.clone().setY(0.1), 0.3, 2.4, 0.35, { color: 0xffd36b });
    f.addBuff('perfect', dur, { tick: (c) => { if (Math.random() < 0.6) { FX.glow(c.handPos('R'), 1, { color: 0xffd36b, size: 0.25, speed: 0.6 }); FX.glow(c.handPos('L'), 1, { color: 0xffd36b, size: 0.25, speed: 0.6 }); } } });
  };

  // ---------- marcador de mira no chão ----------
  let aimM = null;
  Gs.aimMarker = (pos, el) => {
    if (!aimM) {
      const g = new T.Group();
      const ring = new T.Mesh(new T.RingGeometry(0.75, 0.95, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
      const dot = new T.Mesh(new T.CircleGeometry(0.18, 16), ring.material);
      ring.rotation.x = dot.rotation.x = -Math.PI / 2;
      g.add(ring, dot); g.userData.ring = ring; g.renderOrder = 5;
      aimM = g; G.scene.add(g);
    }
    if (!pos) { aimM.visible = false; return; }
    aimM.visible = true;
    aimM.position.set(pos.x, 0.05, pos.z);
    aimM.userData.ring.material.color.set({ earth: 0xffb347, air: 0x9ee8ff, fire: 0xff6a2a, water: 0x4ab8ff, smoke: 0xb4a8e0, star: 0xb48cff }[el] || 0xffffff);
    aimM.rotation.y += 0.08;
    const s = 1 + Math.sin(performance.now() / 120) * 0.08; aimM.scale.set(s, 1, s);
  };

  // linha de energia da mão até o elemento guiado
  let acc = 0;
  Gs.ctrlFx = (f, pt, dt) => {
    acc += dt; if (acc < 0.03) return; acc = 0;
    const h = f.handPos('R');
    const col = FX.elCol(f.el);
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      FX.glow(new T.Vector3(G.lerp(h.x, pt.x, k), G.lerp(h.y, pt.y, k) + Math.sin(k * Math.PI) * 0.4, G.lerp(h.z, pt.z, k)), 1, { color: col, size: 0.16, speed: 0.2, life: 0.4, alpha: 0.5 });
    }
  };

  // gira um vetor horizontal na direção do alvo (velocidade angular limitada)
  Gs.turn = (v, to, rate, dt) => {
    const sp = Math.hypot(v.x, v.z); if (sp < 0.05) return;
    const cur = Math.atan2(v.x, v.z), tgt = Math.atan2(to.x, to.z);
    const na = cur + G.clamp(G.angDiff(cur, tgt), -rate * dt, rate * dt);
    v.x = Math.sin(na) * sp; v.z = Math.cos(na) * sp;
  };
})();
