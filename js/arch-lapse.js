// Arquétipos do LAPSO (stand carmesim). O usuário é um chefe frio que luta com um espírito vermelho de golpes cortantes.
// Poderes: apagar o tempo (o adversário age, mas nada que ele faz tem efeito e ele não enxerga o usuário),
// apagar um pedaço do espaço para puxar o adversário direto para um combo, abrir portais para uma dimensão extra
// (o usuário enxerga a luta de lá, o adversário não o vê) e o presságio (prever o próximo golpe e pular o instante dele).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const UP = new T.Vector3(0, 1, 0);
  const low = () => !!(G.Q && G.Q.low);
  const EL = 'lapse';
  const COL = 0xe0203e, PALE = 0xffa8b8, DEEP = 0x8a0a22, VOIDC = 0x10020a, LILAC = 0xb070ff;
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const sphG = keep(new T.SphereGeometry(1, 12, 8));
  const bigSphG = keep(new T.SphereGeometry(1, 32, 20));
  const diskG = keep(new T.CircleGeometry(1, 32));
  const rimG = keep(new T.RingGeometry(0.9, 1.1, 40));
  const shardG = keep(new T.CircleGeometry(0.2, 3));
  const crackG = keep(new T.PlaneGeometry(0.06, 0.7)); crackG.translate(0, 0.35, 0);
  const flatG = keep(new T.PlaneGeometry(1, 1)); flatG.rotateX(-Math.PI / 2);
  const wallG = keep(new T.PlaneGeometry(1, 1)); wallG.translate(0, 0.5, 0);
  const crescG = keep(new T.TorusGeometry(0.7, 0.05, 4, 20, Math.PI));
  const JOINTS = ['head', 'chest', 'hips', 'handL', 'handR', 'footL', 'footR'];
  const add = (mat) => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, mat));
  const dark = (mat) => new T.MeshBasicMaterial(Object.assign({ color: VOIDC, transparent: true, depthWrite: false, side: T.DoubleSide }, mat));

  // ---------- poses do usuário ----------
  const PO = G.POSE;
  PO.kStance = { hips: [0, 0.15, 0], spine: [-0.03], chest: [-0.06, -0.08, 0], head: [-0.12, -0.1, 0], legL: [-0.06, 0, 0.1], shinL: [0.1], legR: [0.1, 0, -0.1], shinR: [0.1], armL: [0.05, 0, 0.14], foreL: [-0.2], handL: [0.15], armR: [-0.4, 0, -0.22], foreR: [-1.25], handR: [0.35] };
  PO.kReach = { hips: [0, 0.3, 0], spine: [0.05, 0.1], chest: [0, 0.25, 0], head: [-0.08, -0.3, 0], legL: [-0.15, 0, 0.16], shinL: [0.2], legR: [0.2, 0, -0.14], shinR: [0.15], armR: [-1.5, 0, -0.08], foreR: [-0.08], handR: [-0.7], armL: [0.12, 0, 0.18], foreL: [-0.4] };

  // ---------- voz (português, grave e calma) ----------
  let voice;
  function pickVoice() {
    if (voice !== undefined || !window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return;
    voice = vs.find((v) => /^pt/i.test(v.lang) && /daniel|male|ricardo|antonio|felipe/i.test(v.name)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
  }
  G.lapseSay = (txt, rate = 0.85) => {
    const s = window.speechSynthesis;
    if (!s || !G.SFX.on) return;
    try {
      s.cancel(); pickVoice();
      const u = new SpeechSynthesisUtterance(txt);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'pt-BR';
      u.rate = rate; u.pitch = 0.45; u.volume = 1;
      s.speak(u);
    } catch (e) {}
  };

  // ---------- o stand (um boneco por lutador) ----------
  const SLOOK = {
    a: { skin: 0xc4223a, robe: 0xc4223a, trim: 0xf2ece0, pants: 0x7a1024, hair: 0x2a0610, style: 'lstand' },
    b: { skin: 0x5a2a78, robe: 0x5a2a78, trim: 0xe8d070, pants: 0x34184a, hair: 0x1a0a20, style: 'lstand' },
  };
  function lapseStand(f) {
    if (f.stand && f.stand._lapse) return f.stand;
    if (f.stand && G.starRemove) G.starRemove(f);
    const alt = G.LOOK.lapse2 && f.rig.o === G.LOOK.lapse2;
    const rig = new G.Rig(SLOOK[alt ? 'b' : 'a']);
    const st = { rig, anim: new G.Animator(rig, 'stand'), act: null, a: -1, vis: false, pos: f.pos.clone(), yaw: f.yaw, lowS: null, _lapse: true };
    rig.setVisible(false);
    G.scene.add(rig.root); G.scene.add(rig.fxGroup);
    f.stand = st;
    return st;
  }
  G.lapseStand = lapseStand;
  G.lapsePrewarm = (f) => {
    if (!f || f.el !== EL || !G.renderer) return;
    const st = lapseStand(f);
    st.rig.root.position.set(0, -60, 0); st.rig.setVisible(true); st.rig.setFade(0.6);
    f.rig.setFade(0.45); // prepara a versão translúcida do usuário (sem placa de vídeo, montar isso na hora trava)
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    f.rig.setFade(1);
    st.rig.setVisible(false);
  };
  const veiledFor = (c) => G.lapseVeiled(c) && !c.isP;
  const act = (c, o) => { lapseStand(c); return G.W.add(new G.StandAct(Object.assign({ owner: c, col: COL, alpha: veiledFor(c) ? 0.1 : 0.62 }, o))); };
  G.lapseAct = act;
  const clipC = {};
  const clipOf = (key, keys, opt) => clipC[key] || (clipC[key] = G.makeClip(keys, Object.assign({ out: 0.15 }, opt)));
  const mirror = (p) => (p === 'ePunchR' ? 'ePunchL' : p === 'ePunchL' ? 'ePunchR' : p[0] === '~' ? p.slice(1) : '~' + p);

  // ---------- efeitos ----------
  // estilhaços vermelhos e brancos (o "vidro" do tempo quebrando)
  function shatter(pt, n, spd = 7) {
    n = low() ? Math.min(5, Math.ceil(n / 5)) : Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(shardG, add({ color: G.pick([COL, PALE, 0xffffff, DEEP]), opacity: 0.9 }));
      const v = new T.Vector3(G.rand(-1, 1), G.rand(-0.6, 1), G.rand(-1, 1)).normalize().multiplyScalar(spd * G.rand(0.4, 1));
      const rv = new T.Vector3(G.rand(-9, 9), G.rand(-9, 9), G.rand(-9, 9));
      m.position.copy(pt); m.scale.setScalar(G.rand(0.6, 1.6));
      FX.temp(m, G.rand(0.4, 0.8), (e, k, dt) => { m.position.addScaledVector(v, dt || 0.016); m.rotation.x += rv.x * (dt || 0.016); m.rotation.y += rv.y * (dt || 0.016); m.material.opacity = 0.9 * (1 - k); });
    }
  }
  // rastro do corpo: pontos vermelhos nas juntas (a "trajetória" que o usuário enxerga)
  function afterimage(f, col = COL, alpha = 0.55, life = 1.4) {
    for (const jn of low() ? ['head', 'chest', 'footL'] : JOINTS) FX.glow(f.rig.jointPos(jn, tv), 1, { color: col, speed: 0.12, size: 0.34, alpha, life, drag: 6 });
  }
  // portal (fenda para a dimensão extra): disco escuro, borda vermelha e rachaduras
  class Rift {
    constructor(o) {
      Object.assign(this, { r: 1, life: 0.7, grow: 0.12 }, o);
      const g = (this.mesh = new T.Group());
      this.mats = [dark({ opacity: 0.94 }), add({ color: COL, opacity: 0.9 }), add({ color: PALE, opacity: 0.7 }), add({ color: LILAC, opacity: 0.5 })];
      const disk = new T.Mesh(diskG, this.mats[0]); disk.renderOrder = 6; g.add(disk);
      const rim = new T.Mesh(rimG, this.mats[1]); rim.renderOrder = 7; g.add(rim);
      const inner = new T.Mesh(rimG, this.mats[3]); inner.scale.setScalar(0.55); inner.renderOrder = 7; g.add(inner);
      for (let i = 0; i < 7; i++) { const c = new T.Mesh(crackG, this.mats[2]); const a = (i / 7) * 6.283 + G.rand(-0.3, 0.3); c.position.set(Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.01); c.rotation.z = -a; c.scale.y = G.rand(0.4, 1.1); g.add(c); }
      g.position.copy(this.at);
      g.lookAt(tv.copy(this.at).add(this.face || G.fwd(0)));
      g.scale.setScalar(0.01);
    }
    update(dt) {
      this.t += dt;
      const k = this.t, open = Math.min(1, k / this.grow), close = Math.min(1, (this.life - k) / 0.15);
      const s = this.r * G.E.out(open) * Math.max(0, close);
      this.mesh.scale.setScalar(Math.max(0.01, s));
      this.mesh.rotateZ(dt * 0.8);
      this.mats[1].opacity = 0.75 + Math.sin(k * 40) * 0.2;
      if (!low() && Math.random() < 0.15) FX.glow(this.at, 1, { color: G.pick([COL, LILAC]), speed: 1.5, size: 0.22 });
      return k < this.life;
    }
    cleanup() { for (const m of this.mats) m.dispose(); }
  }
  const riftAt = (c, at, r = 1, life = 0.7, face) => G.W.add(new Rift({ owner: c, at: at.clone(), r, life, face: face ? face.clone().normalize() : (G.camera ? G.camera.position.clone().sub(at).setY(0).normalize() : null) }));
  G.lapseRift = riftAt;
  // espaço apagado: uma faixa de vazio no chão e uma "cortina" que desaba entre a e b
  function voidStrip(a, b, w = 1.3, life = 0.5) {
    const d = tv2.copy(b).sub(a).setY(0), len = Math.max(0.5, d.length()); const yaw = Math.atan2(d.x, d.z);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const mk = (geo, mat, y, sx, sz) => { const m = new T.Mesh(geo, mat); m.position.set(mid.x, y, mid.z); m.rotation.y = yaw; m.scale.set(sx, 1, sz); m.renderOrder = 6; return m; };
    const fl = mk(flatG, dark({ opacity: 0.9 }), 0.03, w, len), glow = mk(flatG, add({ color: COL, opacity: 0.7 }), 0.025, w * 1.5, len + 0.6);
    const cur = new T.Mesh(wallG, dark({ opacity: 0.75 })); cur.position.set(mid.x, 0, mid.z); cur.rotation.y = yaw + Math.PI / 2; cur.scale.set(len, 2.4, 1); cur.renderOrder = 6;
    const curG = new T.Mesh(wallG, add({ color: COL, opacity: 0.6 })); curG.position.copy(cur.position); curG.rotation.copy(cur.rotation); curG.scale.set(len + 0.4, 2.7, 1);
    const fade = (m, a0, f) => FX.temp(m, life, (e, k) => { const q = 1 - G.E.in(k); f(m, q); m.material.opacity = a0 * q * (0.7 + Math.random() * 0.3); });
    fade(fl, 0.9, (m, q) => m.scale.set(w * q, 1, len)); fade(glow, 0.7, (m, q) => m.scale.set(w * 1.5 * q, 1, len + 0.6));
    fade(cur, 0.75, (m, q) => m.scale.set(len, 2.4 * q, 1)); fade(curG, 0.6, (m, q) => m.scale.set(len + 0.4, 2.7 * q, 1));
    if (!low()) for (let i = 0; i < 10; i++) FX.glow(a.clone().lerp(b, Math.random()).setY(G.rand(0.2, 2)), 1, { color: G.pick([COL, PALE]), speed: 1, size: 0.25 });
  }
  // o usuário fica "fora do tempo": quase invisível para o adversário (o próprio jogador ainda se vê translúcido)
  const ghostA = (c) => (c.isP ? 0.42 : c.pad ? 0.3 : 0.07);
  // invisível de verdade: o boneco vai para uma camada que só a câmera do próprio dono desenha (P1 = câmera 1, P2 = câmera 2)
  function setLayer(c, on) {
    if (G.camera) G.camera.layers.enable(1); if (G.camera2) G.camera2.layers.enable(2);
    const L = on ? (c === G.P1 ? 1 : 2) : 0;
    const fix = (o) => { if (o) o.traverse((m) => m.layers.set(L)); };
    fix(c.rig.root); fix(c.rig.fxGroup); fix(c.shadow);
    if (c.stand) { fix(c.stand.rig.root); fix(c.stand.rig.fxGroup); }
  }
  function setGhost(c, on) {
    const a = on ? 0.45 : 1;
    c.fadeA = a;
    if (!c.hidden && !c.rig.root.visible) c.rig.setVisible(true);
    c.rig.setFade(a);
    setLayer(c, on);
  }
  G.lapseVeiled = (f) => !!(f && ((G.TE && G.TE.owner === f) || (f.buffs && f.buffs.lapseDim)));
  // quem mira no usuário escondido (ou está cego de sangue) erra
  const smokeMiss0 = G.smokeMiss;
  G.smokeMiss = (c, aim, ground) => {
    if (smokeMiss0) smokeMiss0(c, aim, ground);
    if (!c || !c.opp) return;
    let err = 0;
    if (G.lapseVeiled(c.opp)) err += 3;
    if (c.lblindUntil > G.W.time) err += 2.2;
    if (!err) return;
    const a = Math.random() * 6.283, r = err * (0.5 + Math.random() * 0.5);
    aim.x += Math.cos(a) * r; aim.z += Math.sin(a) * r;
  };

  // pular um instante: o lutador some e reaparece em outro lugar
  function skipTo(c, to) {
    afterimage(c, PALE, 0.5, 0.8);
    FX.flash(c.pos.clone().setY(c.pos.y + 1), COL, 0.9, 0.12);
    to.y = Math.max(0, c.pos.y); inArena(to);
    c.pos.copy(to); c.rig.root.position.copy(to); c.rig.resetChains();
    c.dash = null; c.vel.x = 0; c.vel.z = 0;
    FX.flash(to.clone().setY(to.y + 1), COL, 1.1, 0.15);
    FX.ring(to.clone().setY(0.08), 0.3, 1.8, 0.3, { color: COL });
    if (!low()) shatter(to.clone().setY(to.y + 1.1), 6, 4);
    G.SFX.play('tskip', 0.8);
    if (c.stand && c.stand.vis) c.stand.pos.copy(to).addScaledVector(c.rightV, 0.6).setY(to.y + 0.2);
  }
  G.lapseSkipTo = skipTo;

  // ---------- golpe do stand num ponto ----------
  function strike(c, pt, p, from) {
    const o = c.opp;
    FX.flash(pt, COL, 0.6 + (p.heavy ? 0.6 : 0), 0.1);
    if (!low()) FX.glow(pt, 4, { color: PALE, speed: 4, size: 0.22 });
    if (o.state === 'dead' || G.bodyDist(o, pt) > (p.rad || 1.0)) return false;
    const dir = tv3.copy(o.pos).sub(from || c.pos).setY(0).clone();
    if (c.buffs.lapseDim) riftAt(c, pt, 0.55, 0.35, c.pos.clone().sub(pt)); // o golpe sai de uma fenda da outra dimensão
    return G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.35, el: EL, ub: p.ub, minor: p.minor, dir, pos: pt.clone() });
  }
  function slashFx(s, pt, i) { // corte de mão em faca: arco vermelho
    FX.arc(s.st.pos, 1.05, 0, 1.9, pt.y, { color: COL, th: 0.035, life: 0.2, alpha: 0.85, tilt: (i % 2 ? -0.5 : 0.5), spin: 10 });
    G.SFX.play('slash', 0.55);
  }

  // ---------- SOCO / CORTE / CHUTE do stand ----------
  A.lapsePunch = (c, p) => {
    const hitT = p.t || 0.14, n = p.n || 1, gap = p.gap || 0.16;
    const pose = p.pose || (p.chop ? 'eChopR' : p.hand === 'L' ? 'ePunchL' : 'ePunchR');
    const wind = p.wind || (p.kick ? 'aCrouch' : 'tWind');
    const dur = hitT + (p.after || 0.32);
    const keys = [[0, 'tStand'], [hitT * 0.55, wind, 'out'], [hitT, pose, 'snap']];
    for (let i = 1; i < n; i++) keys.push([hitT + i * gap - gap * 0.5, 'tWind', 'out'], [hitT + i * gap, i % 2 ? mirror(pose) : pose, 'snap']);
    keys.push([dur + (n - 1) * gap, 'tStand', 'sine']);
    const clip = clipOf('k_' + pose + wind + n + hitT + gap + (p.after || 0), keys);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([hitT + i * gap, (s) => {
      const pt = s.front(p.kick ? 1.05 : 0.95, p.y || (p.kick ? 1.0 : 1.25));
      const last = i === n - 1;
      const res = strike(c, pt, Object.assign({}, p, last ? {} : { dmg: p.dmg2 || p.dmg, kb: 1, up: 0, heavy: false }), s.st.pos);
      if (p.chop) slashFx(s, pt, i); else FX.streak(pt.clone(), G.fwd(s.st.yaw), 1.6, { speed: 8, life: 0.18, color: COL, w: 2 });
      G.SFX.play(res && res !== 'block' ? (p.heavy && last ? 'heavy' : 'hit') : 'whoosh', 0.5);
      if (p.pierce && last) { // o punho atravessa e sai do outro lado
        const f = G.fwd(s.st.yaw), back = pt.clone().addScaledVector(f, 1.2);
        FX.streak(pt.clone(), f, 3, { speed: 14, life: 0.25, color: COL, w: 3 }); FX.glow(back, 10, { color: PALE, speed: 4, dir: f.clone().multiplyScalar(3) });
        if (res && res !== 'block' && res !== 'parry') { FX.text(pt.clone().setY(pt.y + 0.6), 'ATRAVESSOU!', 'crit'); FX.shake(0.4); }
      }
      if (p.crack && last) { FX.crack(pt.clone().setY(0), 2.2, 3); FX.dust(pt.clone().setY(0.1), 10, { spread: 1.4 }); FX.shake(0.25); }
    }]);
    act(c, { at: 'front', reach: p.reach || 2.2, dur: dur + (n - 1) * gap, clip, ev, spd: 22, lift: 0.15, interrupt: !p.sa });
  };

  // ---------- RAJADA de socos / cortes ----------
  function ghostFists(from, to, n, chop) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(sphG, add({ color: G.pick([COL, PALE, 0xff5a70]), opacity: 0.55 }));
      const a = from.clone().add(new T.Vector3(G.rand(-0.45, 0.45), G.rand(-0.35, 0.4), G.rand(-0.45, 0.45)));
      const b = to.clone().add(new T.Vector3(G.rand(-0.5, 0.5), G.rand(-0.45, 0.5), G.rand(-0.5, 0.5)));
      m.scale.set(chop ? 0.05 : 0.11, chop ? 0.22 : 0.11, 0.11); m.position.copy(a);
      if (chop) m.rotation.z = G.rand(-1, 1);
      FX.temp(m, 0.11, (e, k) => { m.position.lerpVectors(a, b, G.E.out(k)); m.material.opacity = 0.6 * (1 - k * 0.6); });
    }
  }
  A.lapseRush = (c, p) => {
    const dur = p.dur || 1.1, gap = p.gap || 0.06, reach = p.reach || 2.2;
    let acc = 0, k = 0;
    const finT = dur - 0.22;
    const loop = p.chop ? clipOf('krushC', [[0, 'eChopR'], [0.06, '~eChopR', 'snap'], [0.12, 'eChopR', 'snap']], { loop: true, noLock: true })
      : clipOf('krush', [[0, 'ePunchR'], [0.05, 'ePunchL', 'snap'], [0.1, 'ePunchR', 'snap']], { loop: true, noLock: true });
    const finClip = clipOf('krushFin', [[0, 'tWind'], [0.1, p.chop ? 'eChopR' : 'ePunchR', 'snap'], [0.3, 'tStand', 'sine']]);
    act(c, {
      at: 'front', reach, dur: dur + 0.2, clip: loop, cspeed: 1.5, spd: p.follow ? 9 : 20, lift: 0.15, interrupt: !p.sa,
      place: p.follow ? (s, out) => { const o = c.opp; const d = tv2.copy(c.pos).sub(o.pos).setY(0).normalize(); return out.copy(o.pos).addScaledVector(d, 1.05); } : null,
      tick: (s, dt) => {
        if (s.t >= finT) return;
        acc -= dt; if (acc > 0) return;
        acc = gap; k++;
        const o = c.opp, from = s.front(0.4, 1.3), tgt = s.front(1.1, 1.25);
        ghostFists(from, tgt, low() ? 1 : 3, p.chop);
        if (k % 2 === 0) G.SFX.play(p.chop ? 'slash' : 'hit', 0.3);
        if (G.bodyDist(o, tgt) < (p.rad || 1.25)) {
          G.hit(o, { src: c, dmg: p.dmg || 3, kb: 0.4, up: o.grounded ? 0 : 0.6, stun: 0.3, minor: true, el: EL, ub: p.ub, dir: tv3.copy(o.pos).sub(s.st.pos).setY(0).clone(), pos: tgt });
          if (k % 2 === 0) FX.flash(tgt, COL, 0.5, 0.07);
          if (o.state === 'hit') { o.vel.x *= 0.5; o.vel.z *= 0.5; }
        }
      },
      ev: [[finT, (s) => {
        s.play(finClip);
        const pt = s.front(1.1, 1.2);
        strike(c, pt, { dmg: p.fin || 28, kb: p.finKb || 15, up: p.finUp || 5, heavy: true, rad: 1.3, ub: p.ub }, s.st.pos);
        FX.shake(0.5); G.SFX.play('heavy', 0.8);
        if (p.chop) slashFx(s, pt, 0);
        FX.ring(pt.clone(), 0.3, 2.4, 0.3, { vertical: G.fwd(s.st.yaw), color: COL });
      }]],
    });
  };

  // ---------- giro cortante em volta do usuário ----------
  A.lapseSpin = (c, p) => {
    const r = p.r || 3.2;
    const clip = clipOf('kspin', [[0, 'tStand'], [0.12, 'tWind', 'out'], [0.22, 'eChopR', 'snap'], [0.5, '~eChopR'], [0.7, 'tStand', 'sine']], { spin: [[0.18, 0.5, 1]] });
    act(c, { at: 'side', dur: 0.75, clip, lift: 0.15, ev: [[0.24, (s) => {
      FX.arc(c.pos, r * 0.8, 0, 6.28, c.pos.y + 1.1, { color: COL, th: 0.06, life: 0.35, alpha: 0.9, spin: 14, grow: 0.3 });
      FX.ring(c.pos.clone().setY(0.1), 0.4, r, 0.3, { color: COL }); G.SFX.play('slash', 0.8);
      const o = c.opp;
      if (o.state !== 'dead' && c.distOpp() < r && Math.abs(o.pos.y - c.pos.y) < 2.2) G.hit(o, { src: c, dmg: p.dmg || 30, kb: p.kb || 10, up: p.up || 3, heavy: p.heavy, stun: 0.5, el: EL, dir: tv3.copy(o.pos).sub(c.pos).setY(0).clone() });
    }]] });
  };

  // ---------- LÂMINA: o stand corta o ar e o corte voa ----------
  A.lapseSlash = (c, p) => {
    const n = p.n || 1, gap = p.gap || 0.16, angs = p.angs || [];
    const clip = n > 1 ? clipOf('kslashN', [[0, 'tWind'], [0.07, 'eChopR', 'snap'], [0.14, '~eChopR', 'snap']], { loop: true })
      : clipOf('kslash', [[0, 'tStand'], [0.08, 'tWind', 'out'], [0.16, 'eChopR', 'snap'], [0.5, 'tStand', 'sine']]);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([0.16 + i * gap, (s) => {
      const sz = p.size || 1;
      const m = new T.Mesh(crescG, add({ color: COL, opacity: 0.9 }));
      const inner = new T.Mesh(crescG, add({ color: PALE, opacity: 0.8 })); inner.scale.setScalar(0.8); m.add(inner);
      m.scale.setScalar(sz);
      const tilt = (i % 2 ? -1 : 1) * (p.tilt != null ? p.tilt : 0.4);
      const start = s.front(0.8, 1.2);
      const pr = new G.Proj({ mesh: m, owner: c, el: EL, phase: 'fly', pos: start, spd: p.spd || 30, dmg: p.dmg || 24, kb: p.kb || 5, up: p.up || 1, r: 0.45 * sz, life: p.life || 1.1, lead: 0.15, pierce: !!p.pierce, stun: 0.4, heavy: p.heavy, ub: p.ub, spinV: new T.Vector3(0, 0, 0), ang: angs[i] || 0 });
      pr.vis = (q) => { q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); q.mesh.rotateZ(tilt); };
      pr.trail = (q) => { if (Math.random() < 0.6) FX.glow(q.pos, 1, { color: COL, speed: 0.3, size: 0.25 * sz }); };
      pr.onDie = (q) => { FX.flash(q.pos, COL, 0.6, 0.1); FX.glow(q.pos, 5, { color: PALE, speed: 3 }); inner.material.dispose(); m.material.dispose(); };
      pr.launch(); G.W.add(pr);
      G.SFX.play('slash', 0.7);
    }]);
    act(c, { at: 'side', dur: 0.4 + n * gap + 0.2, clip, ev, lift: 0.2 });
  };

  // ---------- FENDA: um corte no espaço corre pelo chão até o inimigo ----------
  class SpaceCut {
    constructor(o) { Object.assign(this, { len: 11, spd: 22, w: 0.95, dmg: 30, kb: 3, up: 9 }, o); this.head = 0; this.seg = 0; this.pos = this.start; }
    update(dt) {
      this.t += dt;
      const prev = this.head;
      this.head = Math.min(this.len, this.head + this.spd * dt);
      while (this.seg <= this.head) { segFx(this.start.clone().addScaledVector(this.dir, this.seg), this.dir); this.seg += low() ? 1.1 : 0.7; }
      const o = this.owner.opp;
      if (!this.done && o && o.state !== 'dead' && o.pos.y < 1.3) {
        const rel = tv.copy(o.pos).sub(this.start).setY(0), along = rel.dot(this.dir);
        const lat = rel.addScaledVector(this.dir, -along).length();
        if (along > prev - 0.7 && along < this.head + 0.7 && lat < this.w) {
          this.done = true;
          G.hit(o, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, heavy: this.up > 7, stun: 0.6, el: EL, dir: this.dir.clone(), ub: this.ub });
          shatter(o.pos.clone().setY(1), 10, 6); FX.flash(o.pos.clone().setY(1), COL, 1.4, 0.15); G.SFX.play('erase', 0.7);
        }
      }
      return this.head < this.len;
    }
  }
  function segFx(q, dir) {
    const yaw = Math.atan2(dir.x, dir.z);
    const m = new T.Mesh(flatG, dark({ opacity: 0.9 })); m.position.set(q.x, 0.03, q.z); m.rotation.y = yaw + G.rand(-0.2, 0.2); m.scale.set(0.35, 1, 0.9); m.renderOrder = 6;
    FX.temp(m, 0.9, (e, k) => { m.scale.x = 0.35 * (1 - k * k); m.material.opacity = 0.9 * (1 - k); });
    const g = new T.Mesh(flatG, add({ color: COL, opacity: 0.8 })); g.position.set(q.x, 0.025, q.z); g.rotation.y = yaw; g.scale.set(0.8, 1, 1.0);
    FX.temp(g, 0.6, (e, k) => { g.material.opacity = 0.8 * (1 - k); });
    if (!low() && Math.random() < 0.5) FX.glow(q.clone().setY(0.3), 2, { color: G.pick([COL, PALE]), speed: 2, dir: UP, dirAmt: 2 });
  }
  A.lapseLine = (c, p) => {
    const o = c.opp;
    const dir = o.pos.clone().sub(c.pos).setY(0); if (dir.lengthSq() < 0.01) dir.copy(c.fwdV); dir.normalize();
    if (p.ang) dir.applyAxisAngle(UP, p.ang);
    G.W.add(new SpaceCut({ owner: c, start: c.pos.clone().addScaledVector(dir, 0.8).setY(0), dir, len: p.len || 11, spd: p.spd || 22, dmg: p.dmg || 30, kb: p.kb || 3, up: p.up || 9, ub: p.ub }));
    G.SFX.play('erase', 0.8);
    if (!p.noStand) act(c, { at: 'front', reach: 1.0, dur: 0.6, clip: clipOf('kground', [[0, 'tStand'], [0.1, 'eHammerUp', 'io'], [0.2, 'eChopR', 'snap'], [0.55, 'tStand', 'sine']]), lift: 0.15 });
  };

  // ---------- APAGAR O ESPAÇO: o adversário é puxado e o stand já emenda o combo ----------
  const KIND = { p: ['ePunchR', 'ePunchL'], c: ['eChopR', '~eChopR'], u: ['eUpperR', 'eUpperR'], k: ['eFrontKick', 'eSideKick'], s: ['eSlam', 'eSlam'], f: ['ePunchR', 'ePunchR'] };
  const COMBOS = {
    base: [[0.12, 'p', { dmg: 12 }], [0.26, 'p', { dmg: 12 }], [0.42, 'c', { dmg: 14 }], [0.62, 'f', { dmg: 24, kb: 13, up: 4, heavy: true }]],
    launch: [[0.12, 'c', { dmg: 12 }], [0.28, 'c', { dmg: 12 }], [0.48, 'u', { dmg: 26, kb: 2, up: 14, heavy: true }]],
    slam: [[0.12, 'p', { dmg: 12 }], [0.26, 'k', { dmg: 12 }], [0.5, 's', { dmg: 32, kb: 2, up: 9, heavy: true, crack: true }]],
    long: [[0.12, 'p', { dmg: 11 }], [0.24, 'p', { dmg: 11 }], [0.36, 'c', { dmg: 12 }], [0.48, 'c', { dmg: 12 }], [0.62, 'k', { dmg: 13 }], [0.78, 'u', { dmg: 14, up: 3 }], [1.0, 'f', { dmg: 40, kb: 18, up: 6, heavy: true, pierce: true }]],
  };
  A.lapsePull = (c, p) => {
    const o = c.opp, range = p.range || 9, d = c.distOpp();
    const dir = o.pos.clone().sub(c.pos).setY(0); if (dir.lengthSq() < 0.01) dir.copy(c.fwdV); dir.normalize();
    const ok = d <= range && o.state !== 'dead' && !o.hidden && !(o.inv > 0) && o.pos.y < 3 && !(o.buffs.lapseDim) && !(o.buffs.starGuard) && !o.grabbed;
    voidStrip(c.pos, ok ? o.pos : c.pos.clone().addScaledVector(dir, Math.min(range, d)), p.w || 1.3);
    G.SFX.play('erase', 0.9);
    if (!ok) {
      act(c, { at: 'front', reach: 1.2, dur: 0.5, clip: clipOf('kswipe', [[0, 'tStand'], [0.08, 'tWind', 'out'], [0.2, '~eChopR', 'snap'], [0.45, 'tStand', 'sine']]) });
      FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'errou', 'miss');
      return;
    }
    // o pedaço de espaço entre os dois deixa de existir: o adversário aparece na frente do stand
    const stop = p.stop || 1.75;
    afterimage(o, COL, 0.6, 0.9);
    o.endMove(true); o.dash = null;
    o.state = 'hit'; o.stun = 1.0; o.vel.set(0, Math.min(0, o.vel.y), 0);
    if (d > stop) { o.pos.copy(c.pos).addScaledVector(dir, stop).setY(o.pos.y); inArena(o.pos); o.rig.root.position.copy(o.pos); o.rig.resetChains(); }
    o.yaw = Math.atan2(c.pos.x - o.pos.x, c.pos.z - o.pos.z);
    o.anim.play(G.CLIPS.hitHeavy, { fade: 0.04 });
    FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'PUXADO!', 'crit');
    FX.flash(o.pos.clone().setY(o.pos.y + 1), COL, 1.6, 0.18); shatter(o.pos.clone().setY(o.pos.y + 1), 10, 5); FX.shake(0.3);
    // combo do stand
    const seq = p.combo ? (typeof p.combo === 'string' ? COMBOS[p.combo] : p.combo) : COMBOS.base;
    const keys = [[0, 'tStand']], ev = [];
    seq.forEach(([t, kind, hp], i) => {
      const pose = KIND[kind][i % 2];
      keys.push([Math.max(keys[keys.length - 1][0] + 0.02, t - 0.06), 'tWind', 'out'], [t, pose, 'snap']);
      const last = i === seq.length - 1;
      ev.push([t, (s) => {
        const y = kind === 'k' ? 1.0 : kind === 's' ? 0.9 : 1.25;
        const pt = s.front(0.95, y);
        const res = strike(c, pt, Object.assign({ rad: 1.3, kb: 0.6, stun: 0.6 }, hp, { ub: true }), s.st.pos);
        if (kind === 'c') slashFx(s, pt, i); else FX.streak(pt.clone(), G.fwd(s.st.yaw), 1.6, { speed: 8, life: 0.18, color: COL, w: 2 });
        G.SFX.play(res ? (last ? 'heavy' : 'hit') : 'whoosh', 0.55);
        if (!last && o.state === 'hit') { o.stun = Math.max(o.stun, 0.5); o.vel.x *= 0.3; o.vel.z *= 0.3; }
        if (hp.crack) { FX.crack(pt.clone().setY(0), 2.6, 3); FX.dust(pt.clone().setY(0.1), 12, { spread: 1.6 }); FX.shake(0.45); }
        if (hp.pierce && res && res !== 'block') { FX.streak(pt.clone(), G.fwd(s.st.yaw), 3, { speed: 14, life: 0.25, color: COL, w: 3 }); FX.text(pt.clone().setY(pt.y + 0.6), 'ATRAVESSOU!', 'crit'); }
        if (last) FX.ring(pt.clone(), 0.3, 2.2, 0.3, { vertical: G.fwd(s.st.yaw), color: COL });
      }]);
    });
    const lastT = seq[seq.length - 1][0];
    keys.push([lastT + 0.3, 'tStand', 'sine']);
    act(c, { at: 'front', gapE: 0.8, reach: stop, dur: lastT + 0.35, clip: clipOf('kcombo' + (typeof p.combo === 'string' ? p.combo : 'base'), keys), ev, spd: 30, interrupt: false, lift: 0.15 });
  };

  // ---------- GOLPE DIMENSIONAL: uma fenda abre ao lado do adversário e o punho do stand sai dela ----------
  A.lapseRift = (c, p) => {
    const o = c.opp;
    if (o.state === 'dead') return;
    const away = c.pos.clone().sub(o.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(o.fwdV); away.normalize();
    const right = new T.Vector3(away.z, 0, -away.x);
    const side = p.side != null ? p.side : (Math.random() < 0.5 ? 1 : -1);
    const at = p.from === 'behind' ? o.pos.clone().addScaledVector(away, -1.4) : o.pos.clone().addScaledVector(right, 1.4 * side).addScaledVector(away, 0.2);
    at.y = o.pos.y + 1.2; inArena(at, 0.4);
    const face = o.pos.clone().setY(at.y).sub(at).normalize();
    riftAt(c, at, 0.85, 0.7, face);
    G.SFX.play('rift', 0.55);
    const clip = clipOf('kriftPunch', [[0, 'tWind'], [0.12, p.chop ? 'eChopR' : 'ePunchR', 'snap'], [0.45, 'tStand', 'sine']]);
    act(c, {
      manual: true, manualYaw: true, dur: 0.55, clip, interrupt: false, lift: 0,
      onStart: (s) => { s.st.pos.copy(at).addScaledVector(face, -0.55).setY(o.pos.y + 0.1); s.st.yaw = Math.atan2(face.x, face.z); },
      ev: [[0.12, (s) => {
        const pt = o.pos.clone().setY(o.pos.y + 1.1);
        const res = strike(c, pt, Object.assign({ rad: 1.6 }, p), at);
        if (p.chop) slashFx(s, pt, 0);
        G.SFX.play(res ? 'hit' : 'whoosh', 0.55);
      }]],
    });
  };
  // ---------- PORTAL-ARMADILHA: o chão vira uma fenda, o adversário cai e despenca lá do alto ----------
  A.lapseTrap = (c, p) => {
    const o = c.opp;
    const at = o.pos.clone().addScaledVector(o.vel, 0.3).setY(0.04); inArena(at, 1);
    riftAt(c, at, 1.4, 0.9, UP.clone());
    FX.marker(at, 1.4, 0.4, 0x5a0018);
    G.SFX.play('rift', 0.7);
    act(c, { at: 'side', dur: 0.8, clip: clipOf('ktrap', [[0, 'tStand'], [0.12, 'eHammerUp', 'io'], [0.25, 'ePalmGround', 'snap'], [0.7, 'tStand', 'sine']]), lift: 0.3 });
    G.W.later(0.38, () => {
      if (o.state === 'dead' || o.inv > 0 || o.hidden || o.buffs.lapseDim || o.grabbed) return;
      if (Math.hypot(o.pos.x - at.x, o.pos.z - at.z) > 1.6 || o.pos.y > 1.2) { FX.text(at.clone().setY(1.5), 'errou', 'miss'); return; }
      afterimage(o, COL, 0.6, 0.8);
      o.endMove(true); o.dash = null;
      o.pos.set(at.x, p.h || 5, at.z); o.vel.set(0, -6, 0); o.grounded = false; o.rig.root.position.copy(o.pos); o.rig.resetChains();
      riftAt(c, o.pos.clone().setY(o.pos.y + 1.6), 1.3, 0.7, UP.clone().multiplyScalar(-1));
      G.hit(o, { src: c, dmg: p.dmg || 30, kb: 2, up: 1, heavy: true, el: EL, ub: true, dir: tv3.copy(o.pos).sub(c.pos).setY(0).clone(), pos: o.pos.clone().setY(o.pos.y + 1) });
      FX.text(o.pos.clone().setY(o.pos.y + 2.4), 'caiu na fenda!', 'crit'); G.SFX.play('tskip', 0.9);
    }, c);
  };

  // ---------- GOTAS RUBRAS: respingos que cegam ----------
  let bloodMat = null;
  A.lapseBlood = (c, p) => {
    const n = p.n || 3;
    for (let i = 0; i < n; i++) G.W.later(i * 0.06, () => {
      if (c.state === 'dead') return;
      const m = new T.Mesh(sphG, bloodMat || (bloodMat = new T.MeshStandardMaterial({ color: 0x9a0a1c, roughness: 0.2, metalness: 0.1, emissive: 0x3a0008 })));
      m.scale.setScalar(0.09);
      const start = c.handPos('R');
      const pr = new G.Proj({ mesh: m, owner: c, el: EL, phase: 'fly', pos: start, spd: p.spd || 30, dmg: p.dmg || 6, kb: 1, up: 0, r: 0.2, life: 1.2, lead: 0.1, stun: 0.25, ang: (i - (n - 1) / 2) * 0.06, spinV: new T.Vector3(0, 0, 0), clash: false });
      pr.trail = (q) => { if (Math.random() < 0.5) FX.glow(q.pos, 1, { color: 0xc0102a, speed: 0.2, size: 0.12, alpha: 0.6 }); };
      pr.onHit = (q, o, res) => { if (res && res !== 'block' && res !== 'parry') { o.lblindUntil = G.W.time + (p.blind || 2); FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'cego!', 'crit'); } };
      pr.onDie = (q) => FX.glow(q.pos, 4, { color: 0xa0081c, speed: 2, size: 0.15 });
      pr.launch(); G.W.add(pr);
    }, c);
    G.SFX.play('whoosh', 0.5);
  };

  // ---------- PULO NO TEMPO: some e reaparece ----------
  A.lapseSkip = (c, p) => {
    const o = c.opp, d = p.dist || 2;
    const away = c.pos.clone().sub(o.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(c.fwdV).multiplyScalar(-1); away.normalize();
    let to;
    if (p.to === 'behind') to = o.pos.clone().addScaledVector(away, -(p.dist || 1.5));
    else if (p.to === 'front') to = o.pos.clone().addScaledVector(away, p.dist || 1.7);
    else if (p.to === 'back') to = c.pos.clone().addScaledVector(away, d);
    else if (p.to === 'side') to = c.pos.clone().addScaledVector(new T.Vector3(away.z, 0, -away.x), d * (p.dir || (Math.random() < 0.5 ? 1 : -1)));
    else to = c.pos.clone().addScaledVector(c.fwdV, d);
    skipTo(c, to);
    A.face(c);
    c.inv = Math.max(c.inv, p.inv != null ? p.inv : 0.25);
  };

  // ---------- APAGAR ATAQUES: tudo do adversário por perto deixa de existir ----------
  A.lapseVoid = (c, p) => {
    const o = c.opp, r = p.r || 6; let n = 0;
    for (const e of G.W.ents) {
      if (e.dead || e.owner !== o) continue;
      const q = e.pos || e.c; if (!q) continue;
      let d = Math.hypot(q.x - c.pos.x, q.z - c.pos.z);
      if (e instanceof G.Ring) d = Math.abs(d - (e.r0 + e.spd * e.t));
      const er = e instanceof G.Area || (G.SmokeCloud && e instanceof G.SmokeCloud) ? e.r || 0 : 0;
      if (d > r + er) continue;
      n++;
      const fx = new T.Vector3(q.x, Math.max(0.5, q.y || 0), q.z);
      if (e.shatter) e.shatter(); else if (e.die) e.die(); else { if (e.poof) e.poof(); e.dead = true; }
      FX.flash(fx, COL, 1, 0.12); shatter(fx, 5, 4);
    }
    FX.ring(c.pos.clone().setY(0.1), 0.4, r, 0.35, { color: COL }); G.SFX.play('erase', 0.9);
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), n ? n + ' apagado' + (n > 1 ? 's' : '') + '!' : 'apagar', n ? 'crit' : 'miss');
    act(c, { at: 'front', reach: 1, dur: 0.7, clip: clipOf('kvoid', [[0, 'tStand'], [0.1, 'aArmsOut', 'out'], [0.25, '~eChopR', 'snap'], [0.6, 'tStand', 'sine']]), lift: 0.2 });
  };

  // ---------- PRESSÁGIO (epitáfio): prevê o próximo golpe e pula o instante dele ----------
  A.lapseOmen = (c, p) => {
    c.addBuff('lapseOmen', p.t || 2.5, { n: p.n || 1, counter: p.counter || 0, tick: (f, dt, b) => {
      if ((b._g = (b._g || 0) - dt) <= 0) { b._g = low() ? 0.2 : 0.08; FX.glow(f.rig.jointPos('head', tv).setY(f.pos.y + 1.75), 1, { color: COL, speed: 0.4, size: 0.18, alpha: 0.7 }); }
    } });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.4, { color: COL }); FX.glow(c.pos.clone().setY(c.pos.y + 1.7), 10, { color: PALE, speed: 2 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'presságio', 'lapse');
    G.SFX.play('omen', 0.8);
    act(c, { at: 'side', dur: 0.9, clip: clipOf('komen', [[0, 'tStand'], [0.2, 'tPoint', 'io'], [2, 'tPoint']]), lift: 0.35 });
  };
  function omenDodge(tgt, src, o) {
    const b = tgt.buffs.lapseOmen;
    b.n--; if (b.n <= 0) b.t = 0;
    const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.2)).clone();
    FX.text(hp, 'PREVISTO!', 'parry');
    const away = tgt.pos.clone().sub(src.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(tgt.fwdV).multiplyScalar(-1); away.normalize();
    const near = src.pos.distanceTo(tgt.pos) < 6;
    const to = near ? src.pos.clone().addScaledVector(away, -1.5) : tgt.pos.clone().addScaledVector(new T.Vector3(away.z, 0, -away.x), 2.4 * (Math.random() < 0.5 ? 1 : -1));
    skipTo(tgt, to); A.face(tgt);
    tgt.inv = Math.max(tgt.inv, 0.4);
    if (tgt.state === 'block') tgt.state = 'free';
    if (b.counter && near) G.W.later(0.08, () => { if (tgt.state !== 'dead' && src.state !== 'dead') A.lapsePunch(tgt, { reach: 1.9, dmg: b.counter, kb: 12, up: 3, heavy: true, chop: true, ub: true, t: 0.1, after: 0.25, sa: true }); }, tgt);
    return false;
  }

  // ---------- VISÃO DO FUTURO: o usuário vê o rastro do que o adversário vai fazer ----------
  A.lapseSight = (c, p) => {
    const t = p.t || 4, o = c.opp;
    c.addBuff('lapseSight', t, { tick: (f, dt, b) => { if ((b._a = (b._a || 0) - dt) <= 0) { b._a = low() ? 0.2 : 0.1; if (f.opp && f.opp.state !== 'dead') afterimage(f.opp, COL, 0.45, 1.1); } } });
    if (p.pw) c.addBuff('power', t, { val: p.pw });
    if (p.slow && o.state !== 'dead' && !(o.inv > 0)) { o.slowT = Math.max(o.slowT, p.slow); FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'lento', 'miss'); }
    FX.glow(c.pos.clone().setY(c.pos.y + 1.7), 12, { color: COL, speed: 2 }); G.SFX.play('omen', 0.6);
    act(c, { at: 'back', dur: 1.1, clip: clipOf('ksight', [[0, 'tStand'], [0.2, 'aArmsOut', 'io'], [2, 'aArmsOut']]), lift: 0.4 });
  };

  // ---------- presença do stand ----------
  A.lapsePose = (c, p) => {
    act(c, { at: p.at || 'side', dur: p.dur || 1.0, clip: p.pose ? clipOf('kpose' + p.pose, [[0, 'tStand'], [0.2, p.pose, 'io'], [5, p.pose]]) : null, lift: 0.3 });
  };

  // ---------- PORTAL: o stand soca o espaço, abre uma fenda e o usuário entra na dimensão extra ----------
  A.lapsePortal = (c, p) => {
    const t = p.t || 2.6;
    const clip = clipOf('kportal', [[0, 'tStand'], [0.1, 'tWind', 'out'], [0.18, 'ePunchR', 'snap'], [0.5, 'ePunchR'], [0.7, 'tStand', 'sine']]);
    act(c, { at: 'front', reach: 1.1, dur: 0.75, clip, lift: 0.15, interrupt: false, ev: [[0.18, (s) => {
      const pt = s.front(0.95, 1.2);
      FX.flash(pt, COL, 1.3, 0.15); shatter(pt, 14, 6); G.SFX.play('rift', 1); FX.shake(0.3);
      riftAt(c, pt, 1.4, 1.3, c.pos.clone().sub(pt).setY(0));
      // o usuário mergulha no portal: corre, salta de cabeça e some dentro da fenda
      const to = pt.clone().setY(c.pos.y), dir = to.clone().sub(c.pos).setY(0), dist = dir.length();
      if (dist > 0.05) dir.multiplyScalar(1 / dist); else dir.copy(c.fwdV);
      c.anim.play(G.CLIPS.dodgeF, { fade: 0.04 });
      c.inv = Math.max(c.inv, 0.6);
      const T0 = 0.28;
      c.dash = { vel: dir.multiplyScalar(Math.max(dist + 0.6, 1) / T0), t: T0, noGrav: true,
        trail: (f) => { f.rig.root.scale.setScalar(Math.max(0.15, f.rig.root.scale.x - 0.06)); FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: LILAC, speed: 0.5, size: 0.25 }); },
        end: (f) => { f.rig.root.scale.setScalar(1); FX.flash(pt, LILAC, 1.4, 0.15); G.SFX.play('tskip', 0.7); enterDim(f, t, p); } };
      G.W.later(0.6, () => { if (c.rig.root.scale.x !== 1) { c.rig.root.scale.setScalar(1); if (!c.buffs.lapseDim) enterDim(c, t, p); } }, c);
    }]] });
  };
  function enterDim(c, t, p) {
    c.addBuff('lapseDim', t, {
      ambush: p.ambush || 0,
      tick: (f, dt, b) => {
        f.inv = Math.max(f.inv, 0.06);
        if ((b._f = (b._f || 0) - dt) <= 0) { b._f = 0.4; setGhost(f, true); }
        if (!G.noTime && (b._g = (b._g || 0) - dt) <= 0) { b._g = low() ? 0.18 : 0.07; FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.2, 1.9)).add(new T.Vector3(G.rand(-0.5, 0.5), 0, G.rand(-0.5, 0.5))), 1, { color: G.pick([LILAC, COL]), speed: 0.5, size: 0.2, alpha: veiledFor(f) ? 0.1 : 0.5 }); }
      },
      end: (f, b) => exitDim(f, b),
    });
    if (p.pw) c.addBuff('power', t, { val: p.pw });
    setGhost(c, true);
    if (c.isP && !G.noTime) document.body.classList.add('ldim');
    if (c.isP && !(G.TE) && !G.noTime) skyTint(0x140a24, 0x2a1440);
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'outra dimensão', 'lapse');
  }
  function exitDim(f, b) {
    if (f.isP) { document.body.classList.remove('ldim'); if (!G.TE) skyTint(null); }
    if (!(G.TE && G.TE.owner === f)) setGhost(f, false);
    if (!(G.fightLive || G.mode === 'preview') || f.state === 'dead') return;
    const o = f.opp;
    if (b && b.ambush && b.t <= 0 && o && o.state !== 'dead' && f.distOpp() < 12) {
      // sai da dimensão bem nas costas do adversário e corta
      const away = f.pos.clone().sub(o.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(o.fwdV); away.normalize();
      const to = o.pos.clone().addScaledVector(away, -1.4);
      riftAt(f, to.clone().setY(1.2), 1.1, 0.6, away.clone().multiplyScalar(-1));
      skipTo(f, to); A.face(f);
      G.W.later(0.05, () => A.lapsePunch(f, { reach: 1.8, dmg: b.ambush, kb: 13, up: 3, heavy: true, chop: true, ub: true, t: 0.1, after: 0.25, sa: true }), f);
    } else riftAt(f, f.pos.clone().setY(f.pos.y + 1.1), 1.0, 0.5, f.fwdV);
    G.SFX.play('rift', 0.6);
  }

  // ---------- APAGAR O TEMPO (suprema) ----------
  // por alguns segundos o tempo "pula": o adversário continua agindo, mas nada que ele faz tem efeito no usuário e ele não
  // enxerga o usuário. Quem apagou vê o rastro vermelho do adversário (o futuro dele) e pode bater normalmente.
  // céu tingido: troca só a cor do fundo e da névoa (de graça, mesmo sem placa de vídeo)
  let skySave = null;
  function skyTint(bg, fog) {
    const sc = G.scene;
    if (bg != null) {
      if (!skySave) skySave = { bg: sc.background, sky: G.sky ? G.sky.visible : false, fog: sc.fog ? sc.fog.color.getHex() : null };
      if (G.sky) G.sky.visible = false;
      sc.background = new T.Color(bg); if (sc.fog) sc.fog.color.setHex(fog);
    } else if (skySave) {
      sc.background = skySave.bg; if (G.sky) G.sky.visible = skySave.sky && !(G.Q && G.Q.low); if (sc.fog && skySave.fog != null) sc.fog.color.setHex(skySave.fog);
      skySave = null;
    }
  }
  class EraseField {
    constructor(c, p) { this.owner = c; this.p = p; this.dur = p.t || 3; this.beat = 0.3; this.trail = 0; this.fadeT = 0; this.rushed = false; }
    update(dt) {
      this.t += dt;
      const c = this.owner, o = c.opp;
      if (G.TE !== this) return false;
      if (c.state === 'dead' || !o || o.state === 'dead') { this.natural = true; return false; }
      const k = this.t;
      c.inv = Math.max(c.inv, 0.06);
      if ((this.fadeT -= dt) <= 0) { this.fadeT = 0.4; setGhost(c, true); }
      if (!G.noTime && (this.trail -= dt) <= 0) { this.trail = low() ? 0.25 : 0.1; afterimage(o, COL, 0.55, 1.2); }
      if (!low() && !G.noTime && Math.random() < 0.3) FX.glow(c.pos.clone().setY(c.pos.y + G.rand(0.3, 1.8)), 1, { color: PALE, speed: 0.6, size: 0.2, alpha: veiledFor(c) ? 0.06 : 0.4 });
      if ((this.beat -= dt) <= 0) { this.beat = 0.75; G.SFX.play('tbeat', 0.9); }
      if (this.p.rush && !this.rushed && k > 0.3) {
        this.rushed = true;
        c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
        A.lapseRush(c, { dur: this.p.rush, dmg: 3, fin: 32, follow: true, sa: true, ub: true, chop: true });
      }
      if (k >= this.dur) { this.natural = true; return false; }
      return true;
    }
    cleanup() { endErase(this); }
  }
  // ---------- VOLTAR 10 SEGUNDOS: o jogo guarda uma foto da luta a cada 0,25s ----------
  const HIST = [];
  setInterval(() => {
    if (G.mode !== 'fight' || !G.fightLive || G.paused || !G.P1 || !G.P2 || !G.W) return;
    const snap = (f) => ({ pos: f.pos.clone(), yaw: f.yaw, hp: f.hp, chi: f.chi });
    HIST.push({ t: G.W.time, a: snap(G.P1), b: snap(G.P2) });
    while (HIST.length && HIST[0].t < G.W.time - 14) HIST.shift();
  }, 250);
  function rewind(c, secs) {
    const now = G.W.time; let s = null;
    for (const h of HIST) { if (h.t <= now - secs) s = h; else break; }
    if (!s) s = HIST[0];
    if (!s || c.state === 'dead' || c.opp.state === 'dead') return false;
    const o = c.opp;
    for (const e of G.W.ents) if (!e.dead && e.owner === o) { if (e.die) e.die(); else e.dead = true; } // o que ele lançou deixa de existir
    for (const [f, d] of [[G.P1, s.a], [G.P2, s.b]]) {
      if (!G.noTime) for (let i = 0; i < 6; i++) FX.glow(f.pos.clone().lerp(d.pos, i / 5).setY(1), 2, { color: PALE, speed: 0.4, size: 0.3 });
      if (f !== c) f.endMove(true);
      if (f.state === 'hit' || f.state === 'down') { f.state = 'free'; f.stun = 0; f.anim.stop(0.1); }
      f.pos.copy(d.pos); f.yaw = d.yaw; f.vel.set(0, 0, 0); f.dash = null; f.rig.root.position.copy(f.pos); f.rig.resetChains();
      f.hp = Math.max(1, d.hp);
      f.chi = f === c ? Math.min(f.chi, d.chi) : d.chi;
    }
    HIST.length = 0;
    FX.text(c.pos.clone().setY(c.pos.y + 2.8), '−' + secs + ' SEGUNDOS', 'crit');
    G.SFX.play('treturn');
    return true;
  }
  G.lapseRewind = rewind;
  A.lapseErase = (c, p) => {
    if (p.rewind) rewind(c, p.rewind);
    if (G.TE) { if (G.TE.owner === c) G.TE.dur += 0.5; return; }
    const f = new EraseField(c, p);
    G.TE = f; G.W.add(f);
    if (!G.noTime) { skyTint(0x3a0612, 0x5a0a1c); document.body.classList.add('terase'); }
    G.SFX.play('terase');
    G.lapseSay('Este instante não existe.', 0.8);
    FX.screen('rgba(230,20,60,.8)', 0.5); FX.shake(0.4);
    const mid = c.pos.clone().setY(c.pos.y + 1.2);
    if (!G.noTime) {
      shatter(mid, 34, 11);
      FX.ring(c.pos.clone().setY(0.1), 0.5, 14, 0.6, { color: COL, alpha: 0.8 });
      FX.ring(mid.clone(), 0.3, 6, 0.5, { vertical: c.fwdV, color: PALE });
    }
    FX.text(c.pos.clone().setY(c.pos.y + 2.6), 'TEMPO APAGADO', 'crit');
    setGhost(c, true);
    act(c, { at: 'back', dur: 1.2, clip: clipOf('kerasePose', [[0, 'tStand'], [0.25, 'aArmsOut', 'io'], [2, 'aArmsOut']]), lift: 0.45, interrupt: false });
  };
  function endErase(f) {
    if (G.TE !== f) return;
    G.TE = null;
    document.body.classList.remove('terase');
    skyTint(null);
    const c = f.owner, o = c.opp;
    if (!c.buffs.lapseDim) setGhost(c, false);
    if (!f.natural) return; // fim de luta ou troca de tela: só limpa
    G.SFX.play('treturn');
    FX.screen('rgba(255,170,190,.7)', 0.5);
    if (!G.noTime) shatter(c.pos.clone().setY(c.pos.y + 1.2), 14, 6);
    if (o && o.state !== 'dead' && c.state !== 'dead') {
      FX.text(o.pos.clone().setY(o.pos.y + 2.5), 'o tempo pulou', 'lapse');
      if (f.p.fin) destiny(c, f.p);
    }
  }
  // GOLPE DO DESTINO: quando o tempo volta, o stand já está atrás do adversário cortando
  function destiny(c, p) {
    const o = c.opp;
    if (c.distOpp() > (p.finR || 7)) { FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'longe demais', 'miss'); return; }
    const back = o.fwdV.multiplyScalar(-1);
    const clip = clipOf('kdestiny', [[0, 'eChopUp'], [0.12, 'eChopR', 'snap'], [0.5, 'tStand', 'sine']]);
    act(c, {
      manual: true, manualYaw: true, dur: 0.6, clip, interrupt: false,
      onStart: (s) => { s.st.pos.copy(o.pos).addScaledVector(back, 0.95).setY(o.pos.y + 0.15); s.st.yaw = Math.atan2(-back.x, -back.z); },
      ev: [[0.12, (s) => {
        const pt = o.pos.clone().setY(o.pos.y + 1.2);
        strike(c, pt, { dmg: p.fin, kb: 16, up: 6, heavy: true, ub: true, rad: 1.8 }, s.st.pos);
        slashFx(s, pt, 0); shatter(pt, 16, 7); FX.shake(0.7); FX.flash(pt, COL, 2.4, 0.2); G.SFX.play('boom', 0.8);
        FX.text(pt.clone().setY(pt.y + 0.9), 'DESTINO!', 'crit');
      }]],
    });
  }

  // ---------- ganchos no dano (chamado por G.hit) ----------
  let missT = 0;
  G.lapseHit = (tgt, o) => {
    const src = o.src;
    if (!src || src === tgt || !tgt.buffs) return undefined;
    if ((G.TE && G.TE.owner === tgt) || tgt.buffs.lapseDim) { // o golpe acontece, mas não tem efeito nenhum
      const now = performance.now();
      if (!o.minor && now - missT > 350) { missT = now; const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.2)).clone(); FX.glow(hp, 4, { color: COL, speed: 1.5, size: 0.2, alpha: veiledFor(tgt) ? 0.15 : 0.6 }); if (!veiledFor(tgt)) FX.text(hp, 'sem efeito', 'miss'); }
      return false;
    }
    if (tgt.buffs.lapseOmen && !o.minor && !(tgt.inv > 0) && !tgt.grabbed && tgt.state !== 'dead' && src.pos) return omenDodge(tgt, src, o);
    return undefined;
  };
})();
