// Arquétipos do CÉU (stand branco que acelera o tempo). O usuário é um padre sereno cujo stand passou por três fases:
// Serpente Branca (discos que roubam memória e o poder do adversário), Lua Invertida (gravidade virada do avesso)
// e Céu (aceleração do tempo: ele e o stand ficam velozes demais; o resto do mundo, lento).
// Funciona no 1x1 e na campanha: os golpes de área procuram TODOS os inimigos (foesOf).
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const EL = 'heaven';
  const COL = 0xbff7d8, WHITE = 0xffffff, GREEN = 0x3cff9a, GOLD = 0xffd56a, NIGHT = 0x1a2a6a, MOON = 0xb8c8ff;
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const add = (mat) => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, mat));
  const bladeG = keep(new T.ConeGeometry(0.045, 0.46, 4)); bladeG.rotateX(Math.PI / 2); bladeG.translate(0, 0, 0.12);
  const hiltG = keep(new T.BoxGeometry(0.05, 0.05, 0.16)); hiltG.translate(0, 0, -0.16);
  const discG = keep(new T.CylinderGeometry(0.32, 0.32, 0.025, 24)); discG.rotateX(Math.PI / 2);
  const holeG = keep(new T.RingGeometry(0.05, 0.1, 16));
  const handG = keep(new T.BoxGeometry(0.09, 0.05, 1.6)); handG.translate(0, 0, 0.6);
  const JOINTS = ['head', 'chest', 'hips', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR'];
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;

  // ---------- quem são os inimigos (1x1: o oponente; campanha: todos do outro lado) ----------
  function foesOf(c) {
    if (G.coop && G.Coop && G.Coop.foes) {
      if (c.coopPl) return G.Coop.foes.filter(alive);
      if (c.foe) return [G.P1, G.P2].filter((p) => alive(p) && p.coopPl);
    }
    return alive(c.opp) ? [c.opp] : [];
  }
  G.heavenFoes = foesOf;
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const near = (c, p, r) => foesOf(c).filter((f) => flatD(f.pos, p) < r).sort((a, b) => flatD(a.pos, p) - flatD(b.pos, p));
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const hitOne = (c, f, o) => G.hit(f, Object.assign({ src: c, el: EL, dir: dirTo(c.pos, f.pos) }, o));

  // ---------- poses do usuário ----------
  const PO = G.POSE;
  PO.hStance = { hips: [0, 0.05, 0], spine: [-0.02], chest: [-0.04, 0, 0], head: [-0.08, 0, 0], legL: [-0.05, 0, 0.06], shinL: [0.08], legR: [0.08, 0, -0.06], shinR: [0.08],
    armL: [-0.55, 0, 0.32], foreL: [-1.55], handL: [0.2], armR: [-0.55, 0, -0.32], foreR: [-1.55], handR: [0.2] }; // mãos juntas na frente do peito
  PO.hRaise = { hips: [0, 0, 0], spine: [-0.15], chest: [-0.2, 0, 0], head: [-0.45, 0, 0], legL: [-0.08, 0, 0.1], legR: [0.08, 0, -0.1],
    armL: [-2.6, 0, 0.35], foreL: [-0.15], armR: [-2.6, 0, -0.35], foreR: [-0.15] }; // braços ao céu
  PO.hFinger = { hips: [0, 0.2, 0], spine: [0.02], chest: [0, 0.25, 0], head: [-0.1, -0.25, 0], legL: [-0.15, 0, 0.12], shinL: [0.15], legR: [0.18, 0, -0.1], shinR: [0.1],
    armL: [-0.4, 0, 0.3], foreL: [-1.5], armR: [-1.55, 0, -0.05], foreR: [-0.05], handR: [0.1] }; // aponta para o adversário

  // ---------- voz ----------
  let voice;
  function pickVoice() {
    if (voice !== undefined || !window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return;
    voice = vs.find((v) => /^pt/i.test(v.lang) && /daniel|male|ricardo|antonio|felipe/i.test(v.name)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
  }
  let sayT = 0;
  G.heavenSay = (txt, rate = 1.0, force) => {
    const s = window.speechSynthesis;
    if (!s || !G.SFX.on) return;
    const now = performance.now(); if (!force && now - sayT < 2500) return; sayT = now;
    try {
      s.cancel(); pickVoice();
      const u = new SpeechSynthesisUtterance(txt);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'pt-BR';
      u.rate = rate; u.pitch = 0.75; u.volume = 1;
      s.speak(u);
    } catch (e) {}
  };
  const WORDS = ['Escada em espiral', 'Besouro rinoceronte', 'Cidade em ruínas', 'Torta de figo', 'Caminho de Via Dolorosa', 'Ponto singular', 'Giotto', 'Anjo', 'Hortênsia', 'Besouro rinoceronte', 'Ponto singular', 'Imperador secreto'];
  const word = () => G.pick(WORDS);

  // ---------- o stand (um boneco por lutador) ----------
  const SLOOK = {
    a: { skin: 0xf4f2ea, robe: 0xf4f2ea, trim: 0x22242a, pants: 0xdedbd0, hair: 0x2a2c32, style: 'hstand' },
    b: { skin: 0xe8d8a8, robe: 0xe8d8a8, trim: 0x2a5a3a, pants: 0xc8b888, hair: 0x2a3a2a, style: 'hstand' },
  };
  function heavenStand(f) {
    if (f.stand && f.stand._heaven) return f.stand;
    if (f.stand && G.starRemove) G.starRemove(f);
    const alt = G.LOOK.heaven2 && f.rig.o === G.LOOK.heaven2;
    const rig = new G.Rig(SLOOK[alt ? 'b' : 'a']);
    const st = { rig, anim: new G.Animator(rig, 'stand'), act: null, a: -1, vis: false, pos: f.pos.clone(), yaw: f.yaw, lowS: null, _heaven: true };
    rig.setVisible(false);
    G.scene.add(rig.root); G.scene.add(rig.fxGroup);
    f.stand = st;
    return st;
  }
  G.heavenStand = heavenStand;
  G.heavenPrewarm = (f) => {
    if (!f || f.el !== EL || !G.renderer) return;
    const st = heavenStand(f);
    st.rig.root.position.set(0, -60, 0); st.rig.setVisible(true); st.rig.setFade(0.6);
    f.rig.setFade(0.5);
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    f.rig.setFade(1);
    st.rig.setVisible(false);
  };
  const act = (c, o) => { heavenStand(c); return G.W.add(new G.StandAct(Object.assign({ owner: c, col: COL, alpha: 0.6 }, o))); };
  G.heavenAct = act;
  const clipC = {};
  const clipOf = (key, keys, opt) => clipC[key] || (clipC[key] = G.makeClip(keys, Object.assign({ out: 0.15 }, opt)));
  const mirror = (p) => (p === 'ePunchR' ? 'ePunchL' : p === 'ePunchL' ? 'ePunchR' : p[0] === '~' ? p.slice(1) : '~' + p);

  // ---------- efeitos ----------
  // rastro de velocidade: brilho nas juntas do corpo (a imagem que fica para trás)
  function afterimage(f, col = COL, alpha = 0.5, life = 0.7, off) {
    for (const jn of low() ? ['head', 'chest', 'footL'] : JOINTS) {
      const p = f.rig.jointPos(jn, tv); if (off) p.add(off);
      FX.glow(p, 1, { color: col, speed: 0.1, size: 0.32, alpha, life, drag: 6 });
    }
  }
  G.heavenAfter = afterimage;
  // mostrador de relógio no chão (ponteiros girando)
  function clockFx(p, r = 1.6, life = 0.8, col = COL) {
    if (G.noTime) return; // modo sem efeitos de tempo
    const g = new T.Group();
    const ring = new T.Mesh(keep(clockFx.ringG || (clockFx.ringG = keep(new T.RingGeometry(0.92, 1, 48)))), add({ color: col, opacity: 0.8 }));
    ring.rotation.x = -Math.PI / 2; g.add(ring);
    for (let i = 0; i < 12; i++) { const t = new T.Mesh(clockFx.tickG || (clockFx.tickG = keep(new T.PlaneGeometry(0.05, 0.16))), add({ color: col, opacity: 0.8 })); const a = (i / 12) * 6.283; t.position.set(Math.sin(a) * 0.84, 0.01, Math.cos(a) * 0.84); t.rotation.set(-Math.PI / 2, 0, -a); g.add(t); }
    const hh = new T.Mesh(handG, add({ color: GOLD, opacity: 0.85 })); hh.scale.set(0.8, 0.3, 0.38); hh.position.y = 0.02; g.add(hh);
    const mh = new T.Mesh(handG, add({ color: WHITE, opacity: 0.85 })); mh.scale.set(0.5, 0.3, 0.55); mh.position.y = 0.03; g.add(mh);
    g.position.copy(p).setY(0.05); g.scale.setScalar(r);
    FX.temp(g, life, (e, k, dt) => {
      const d = dt || 0.016; hh.rotation.y -= d * 6; mh.rotation.y -= d * 40;
      g.traverse((m) => { if (m.material) m.material.opacity = 0.85 * (1 - k); });
      g.scale.setScalar(r * (0.8 + 0.2 * G.E.out(Math.min(1, k * 4))));
    });
  }
  G.heavenClock = clockFx;
  // traço de velocidade entre dois pontos
  function blurLine(a, b, col = COL) {
    const d = tv2.copy(b).sub(a); const len = d.length(); if (len < 0.1) return;
    d.multiplyScalar(1 / len);
    for (let i = 0; i < (low() ? 2 : 5); i++) FX.streak(a.clone().add(new T.Vector3(G.rand(-0.3, 0.3), G.rand(0.4, 1.8), G.rand(-0.3, 0.3))), d.clone(), len, { speed: 2, life: 0.22, color: i % 2 ? WHITE : col, w: 2 });
  }
  // teleporte veloz (o corpo corre tão rápido que parece sumir)
  function blinkTo(c, to, col = COL) {
    afterimage(c, col, 0.55, 0.6);
    const from = c.pos.clone();
    to.y = Math.max(0, c.pos.y); inArena(to);
    c.pos.copy(to); c.rig.root.position.copy(to); c.rig.resetChains();
    c.dash = null; c.vel.x = 0; c.vel.z = 0;
    blurLine(from, to, col);
    FX.ring(to.clone().setY(0.08), 0.2, 1.4, 0.25, { color: col });
    G.SFX.play('hzip', 0.7);
    if (c.stand && c.stand.vis) c.stand.pos.copy(to).addScaledVector(c.rightV, 0.6).setY(to.y + 0.2);
  }
  G.heavenBlink = blinkTo;
  const faceTo = (c, p) => { c.yaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); };

  // ======================================================================
  // ACELERAÇÃO DO TEMPO: o dono vive mais rápido; os outros (e o que eles lançaram), mais devagar.
  // main.js e World multiplicam o dt de cada lutador/entidade por G.hvScale(dono).
  // ======================================================================
  G.HV = null;
  G.hvScale = (f) => {
    if (!f) return 1;
    const h = G.HV; let s = 1;
    if (h) s = f === h.owner ? h.self : h.other;
    if (f.hvNat > 1 && f.state !== 'dead') s *= f.hvNat;                 // aceleração natural do usuário do Céu
    if (f.buffs && f.buffs.hvDecel) s *= 1 - f.buffs.hvDecel.val;      // desaceleração: o tempo do alvo se arrasta
    return s;
  };
  // ACELERAÇÃO NATURAL: o usuário do Céu vive sempre um pouco mais rápido, e o tempo dele acelera ao longo da luta
  // (8% no começo da rodada, até 20% depois de 100s — rebalanceado). Cada golpe do stand que acerta adianta o relógio dele.
  const NAT0 = 1.08, NATMAX = 1.2, NATT = 100;
  const r0 = G.Fighter.prototype.reset;
  G.Fighter.prototype.reset = function (...a) { this.hvT = 0; this.hvNat = this.el === EL ? NAT0 : 1; return r0.apply(this, a); };
  function passive(rdt) {
    if (G.mode !== 'fight' || !G.fightLive) return;
    const list = [G.P1, G.P2].concat(G.coop && G.Coop && G.Coop.foes ? G.Coop.foes : []);
    for (const f of list) {
      if (!f || f.el !== EL || f.dummyOff || f.state === 'dead') continue;
      f.hvT = (f.hvT || 0) + rdt;
      f.hvNat = Math.min(NATMAX, NAT0 + (NATMAX - NAT0) * Math.min(1, f.hvT / NATT));
      // rastro leve de velocidade quando ele se move
      if ((f.hvAi = (f.hvAi || 0) - rdt) <= 0) { f.hvAi = low() ? 0.3 : 0.14 / f.hvNat; if (Math.hypot(f.vel.x, f.vel.z) > 2 || f.state === 'move') afterimage(f, COL, 0.18 + (f.hvNat - 1), 0.35); }
    }
  }
  // DESACELERAÇÃO: o tempo do alvo anda a (1 - val) da velocidade (movimento, golpes, recargas e o que ele lança)
  function decel(o, val, t) {
    if (!alive(o) || (o.buffs && o.buffs.starGuard)) return;
    const until = G.W.time + t, b = o.buffs.hvDecel;
    if (b && b.val > val && b.until > until) return;
    o.addBuff('hvDecel', 999, { val: Math.max(val, b ? b.val : 0), until: Math.max(until, b ? b.until : 0), tick: (f, dt, bb) => {
      if (G.W.time >= bb.until) bb.t = 0;
      if (!low() && Math.random() < 0.25) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.8)), 1, { color: MOON, speed: 0.05, size: 0.35, alpha: 0.35, life: 1.2 });
    } });
    o.rig.tint && o.rig.tint(0x6070c0, 0.25);
    FX.text(o.pos.clone().setY(o.pos.y + 2.4), 'DESACELERADO!', 'miss');
    clockFx(o.pos, 1.1, 0.8, MOON);
    G.SFX.play('hslow', 0.7);
  }
  G.heavenDecel = decel;
  let veil = null;
  function veilEl() {
    if (veil || typeof document === 'undefined') return veil;
    veil = document.getElementById('hvveil');
    if (!veil) { veil = document.createElement('div'); veil.id = 'hvveil'; document.body.appendChild(veil); }
    return veil;
  }
  function accel(c, p) {
    const h = G.HV;
    const self = p.self || 1.5, other = p.other || 0.6, t = p.t || 6;
    if (h && h.owner !== c) G.HVclear(); // dois céus: o mais novo vence
    if (G.HV && G.HV.owner === c) { const H = G.HV; H.t = Math.max(H.t, t); H.tot = Math.max(H.tot, H.t); H.self = Math.max(H.self, self); H.other = Math.min(H.other, other); }
    else G.HV = { owner: c, t, tot: t, self, other, tick: 0, ph: 0, big: !!p.big };
    if (p.big) G.HV.big = true;
    document.body.classList.add('haccel');
    if (p.big) document.body.classList.add('hbig');
    if (G.noTime) document.body.classList.remove('haccel', 'hbig');
    clockFx(c.pos, p.big ? 4 : 2.4, 1.2, p.big ? GOLD : COL);
    if (!G.noTime) FX.ring(c.pos.clone().setY(0.1), 0.4, p.big ? 22 : 12, 0.7, { color: COL });
    FX.screen(p.big ? 'rgba(255,250,220,.75)' : 'rgba(200,255,230,.4)', p.big ? 0.6 : 0.3);
    G.SFX.play(p.big ? 'hheaven' : 'haccel', 1);
    if (p.say !== false) G.heavenSay(p.big ? 'O tempo acelera! Céu!' : 'Acelere!', 1.05, !!p.big);
  }
  G.HVupdate = (rdt) => {
    passive(rdt);
    const h = G.HV; if (!h) return;
    const c = h.owner;
    h.t -= rdt;
    if (h.t <= 0 || !c || c.state === 'dead' || c.dummyOff || G.mode !== 'fight') { G.HVclear(); return; }
    // dia e noite passando rápido na tela
    h.ph += rdt * (h.big ? 2.2 : 1.3);
    const v = G.noTime ? null : veilEl();
    if (v) {
      const k = (Math.sin(h.ph * 6.283) + 1) / 2, fade = Math.min(1, h.t / 0.5, (h.tot - h.t) / 0.3);
      const top = `rgba(${Math.round(255 - k * 225)},${Math.round(240 - k * 200)},${Math.round(200 - k * 90)},${(0.08 + k * 0.32) * fade})`;
      const bot = `rgba(${Math.round(255 - k * 235)},${Math.round(200 - k * 170)},${Math.round(140 - k * 40)},${(0.05 + k * 0.22) * fade})`;
      v.style.background = `linear-gradient(180deg, ${top}, ${bot})`;
      v.style.opacity = '1';
    }
    // relógio acelerado
    h.tick -= rdt;
    if (h.tick <= 0) { h.tick = h.big ? 0.07 : 0.11; G.SFX.play((h.n = (h.n || 0) + 1) % 2 ? 'tick' : 'tock', 0.35); }
    if (G.noTime) return; // sem rastros nem imagens residuais do tempo acelerado
    if ((h.ai = (h.ai || 0) - rdt) <= 0) { h.ai = low() ? 0.12 : 0.05; afterimage(c, h.big ? GOLD : COL, 0.35, 0.45); }
    // o resto do mundo fica com um rastro arrastado
    if ((h.bi = (h.bi || 0) - rdt) <= 0) { h.bi = 0.25; for (const f of foesOf(c)) FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: MOON, speed: 0.1, size: 0.6, alpha: 0.25, life: 0.6 }); }
  };
  G.HVclear = () => {
    if (!G.HV) return;
    G.HV = null;
    if (typeof document !== 'undefined') { document.body.classList.remove('haccel', 'hbig'); const v = veilEl(); if (v) v.style.opacity = '0'; }
  };
  A.hvAccel = (c, p) => accel(c, p);

  // ---------- golpe do stand num ponto: acerta todos os inimigos que estiverem ali ----------
  function strike(c, pt, p, from) {
    FX.flash(pt, COL, 0.55 + (p.heavy ? 0.6 : 0), 0.1);
    if (!low()) FX.glow(pt, 4, { color: WHITE, speed: 4, size: 0.2 });
    let res = false;
    for (const o of foesOf(c)) {
      if (G.bodyDist(o, pt) > (p.rad || 1.0)) continue;
      const r = G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.35, el: EL, ub: p.ub, minor: p.minor, dir: tv3.copy(o.pos).sub(from || c.pos).setY(0).clone(), pos: pt.clone() });
      if (r && r !== 'block' && r !== 'parry' && p.onHit) p.onHit(o, r);
      if (!res || res === 'block') res = r;
    }
    return res;
  }

  // ---------- SOCO / CHUTE / CORTE do stand ----------
  A.hvPunch = (c, p) => {
    const hitT = p.t || 0.12, n = p.n || 1, gap = p.gap || 0.12;
    const pose = p.pose || (p.kick ? 'eFrontKick' : p.chop ? 'eChopR' : p.up ? 'eUpperR' : p.hand === 'L' ? 'ePunchL' : 'ePunchR');
    const wind = p.wind || (p.kick ? 'aCrouch' : 'tWind');
    const dur = hitT + (p.after || 0.3);
    const keys = [[0, 'tStand'], [hitT * 0.55, wind, 'out'], [hitT, pose, 'snap']];
    for (let i = 1; i < n; i++) keys.push([hitT + i * gap - gap * 0.5, 'tWind', 'out'], [hitT + i * gap, i % 2 ? mirror(pose) : pose, 'snap']);
    keys.push([dur + (n - 1) * gap, 'tStand', 'sine']);
    const clip = clipOf('h_' + pose + wind + n + hitT + gap + (p.after || 0), keys);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([hitT + i * gap, (s) => {
      const pt = s.front(p.kick ? 1.05 : 0.95, p.y || (p.kick ? 1.0 : 1.25));
      const last = i === n - 1;
      const extra = last ? { onHit: (o) => { if (p.dot) invert(c, o, p.dot); if (p.decel) decel(o, p.decel, p.decelT || 2.5); if (c.hvNat) c.hvT = (c.hvT || 0) + 1.5; } } : { dmg: p.dmg2 || p.dmg, kb: 1, up: 0, heavy: false };
      const res = strike(c, pt, Object.assign({}, p, extra), s.st.pos);
      FX.streak(pt.clone(), G.fwd(s.st.yaw), 1.5, { speed: 9, life: 0.16, color: i % 2 ? WHITE : COL, w: 2 });
      if (p.chop) FX.arc(s.st.pos, 1.05, 0, 1.9, pt.y, { color: COL, th: 0.03, life: 0.2, alpha: 0.85, tilt: (i % 2 ? -0.5 : 0.5), spin: 10 });
      G.SFX.play(res && res !== 'block' ? (p.heavy && last ? 'heavy' : 'hit') : 'whoosh', 0.5);
      if (p.pierce && last) {
        const f = G.fwd(s.st.yaw);
        FX.streak(pt.clone(), f, 3.5, { speed: 16, life: 0.25, color: GOLD, w: 3 }); FX.ring(pt.clone(), 0.2, 1.8, 0.25, { vertical: f, color: GOLD });
        if (res && res !== 'block' && res !== 'parry') { FX.text(pt.clone().setY(pt.y + 0.6), 'AMANHECER!', 'crit'); FX.shake(0.4); }
      }
      if (p.crack && last) { FX.crack(pt.clone().setY(0), 2.2, 3); FX.dust(pt.clone().setY(0.1), 10, { spread: 1.4 }); clockFx(pt, 1.6, 0.6); FX.shake(0.3); }
      if (p.blur && last) for (const o of near(c, pt, 2)) afterimage(o, MOON, 0.4, 0.5);
    }]);
    act(c, { at: 'front', reach: p.reach || 2.2, dur: dur + (n - 1) * gap, clip, ev, spd: 26, lift: 0.15, interrupt: !p.sa });
  };

  // ---------- RAJADA acelerada ----------
  function ghostFists(from, to, n) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(G.heavenSph || (G.heavenSph = keep(new T.SphereGeometry(1, 10, 6))), add({ color: G.pick([COL, WHITE, GREEN]), opacity: 0.55 }));
      const a = from.clone().add(new T.Vector3(G.rand(-0.45, 0.45), G.rand(-0.35, 0.4), G.rand(-0.45, 0.45)));
      const b = to.clone().add(new T.Vector3(G.rand(-0.5, 0.5), G.rand(-0.45, 0.5), G.rand(-0.5, 0.5)));
      m.scale.setScalar(0.1); m.position.copy(a);
      FX.temp(m, 0.09, (e, k) => { m.position.lerpVectors(a, b, G.E.out(k)); m.material.opacity = 0.6 * (1 - k * 0.6); });
    }
  }
  A.hvRush = (c, p) => {
    const dur = p.dur || 1.0, gap = p.gap || 0.045, reach = p.reach || 2.2;
    let acc = 0, k = 0;
    const finT = dur - 0.2;
    const loop = clipOf('hrush', [[0, 'ePunchR'], [0.04, 'ePunchL', 'snap'], [0.08, 'ePunchR', 'snap']], { loop: true, noLock: true });
    const finClip = clipOf('hrushFin', [[0, 'tWind'], [0.1, p.kick ? 'eFrontKick' : 'ePunchR', 'snap'], [0.3, 'tStand', 'sine']]);
    act(c, {
      at: 'front', reach, dur: dur + 0.2, clip: loop, cspeed: 1.9, spd: p.follow ? 12 : 22, lift: 0.15, interrupt: !p.sa,
      place: p.follow ? (s, out) => { const o = c.opp; const d = tv2.copy(c.pos).sub(o.pos).setY(0).normalize(); return out.copy(o.pos).addScaledVector(d, 1.05); } : null,
      tick: (s, dt) => {
        if (s.t >= finT) return;
        acc -= dt; if (acc > 0) return;
        acc = gap; k++;
        const from = s.front(0.4, 1.3), tgt = s.front(1.1, 1.25);
        ghostFists(from, tgt, low() ? 1 : 3);
        if (k % 2 === 0) G.SFX.play('hit', 0.3);
        if (k % 6 === 0) afterimage(s.st.rig ? { rig: s.st.rig } : c, COL, 0.3, 0.3);
        for (const o of foesOf(c)) {
          if (G.bodyDist(o, tgt) > (p.rad || 1.3)) continue;
          G.hit(o, { src: c, dmg: p.dmg || 3, kb: 0.4, up: o.grounded ? 0 : 0.6, stun: 0.3, minor: true, el: EL, dir: tv3.copy(o.pos).sub(s.st.pos).setY(0).clone(), pos: tgt });
          if (k % 2 === 0) FX.flash(tgt, COL, 0.5, 0.07);
          if (o.state === 'hit') { o.vel.x *= 0.5; o.vel.z *= 0.5; }
        }
      },
      ev: [[finT, (s) => {
        s.play(finClip);
        const pt = s.front(1.1, 1.2);
        strike(c, pt, { dmg: p.fin || 26, kb: p.finKb || 15, up: p.finUp || 5, heavy: true, rad: 1.4 }, s.st.pos);
        FX.shake(0.5); G.SFX.play('heavy', 0.8);
        FX.ring(pt.clone(), 0.3, 2.4, 0.3, { vertical: G.fwd(s.st.yaw), color: COL });
        if (p.say) G.heavenSay(p.say, 1.1);
      }]],
    });
  };

  // ---------- FACAS ACELERADAS ----------
  // a faca sai devagar e vai ficando cada vez mais rápida (o tempo dela corre mais depressa)
  function knifeMesh(gold) {
    const m = new T.Group();
    const b = new T.Mesh(bladeG, new T.MeshBasicMaterial({ color: gold ? GOLD : 0xe8f0f0 })); m.add(b);
    const h = new T.Mesh(hiltG, new T.MeshBasicMaterial({ color: 0x30343a })); m.add(h);
    const gl = new T.Mesh(bladeG, add({ color: COL, opacity: 0.45 })); gl.scale.set(2.2, 2.2, 1.3); m.add(gl);
    return m;
  }
  function knife(c, start, o) {
    const m = knifeMesh(o.gold); if (o.size) m.scale.setScalar(o.size);
    const pr = new G.Proj(Object.assign({ mesh: m, owner: c, el: EL, phase: 'fly', pos: start, spd: 8, accel: 3.2, dmg: 14, kb: 2, up: 0.5, r: 0.28, life: 2.2, lead: 0.35, stun: 0.3, clash: true }, o));
    pr.spinV.set(0, 0, 0);
    const vmax = o.vmax || 70;
    const u = pr.update;
    pr.update = function (dt, w) {
      if (this.phase === 'fly' && this.vel.lengthSq() > vmax * vmax) this.accel = 0;
      return u.call(this, dt, w);
    };
    pr.vis = (q) => { q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); };
    pr.trail = (q) => { if (!low() && Math.random() < 0.6) FX.glow(q.pos, 1, { color: q.vel.lengthSq() > 900 ? WHITE : COL, speed: 0.2, size: 0.16 }); };
    pr.onDie = (q) => { FX.flash(q.pos, COL, 0.4, 0.08); G.SFX.play('hknife', 0.35); m.traverse((x) => { if (x.material) x.material.dispose(); }); };
    if (o.aimAt) { pr.aimPoint = o.aimAt.clone(); }
    pr.launch(); G.W.add(pr);
    return pr;
  }
  A.hvKnife = (c, p) => {
    const n = p.n || 1, spread = p.spread || 0.18, gap = p.gap || 0;
    const fire = (i) => {
      const start = c.pos.clone().addScaledVector(c.fwdV, 0.6).addScaledVector(c.rightV, -0.25).setY(c.pos.y + 1.3);
      const tgts = p.multi ? foesOf(c) : [c.opp];
      const o = tgts.length ? tgts[i % tgts.length] : c.opp;
      const aim = o ? o.pos.clone().setY(o.pos.y + 1) : null;
      knife(c, start, { dmg: p.dmg || 14, kb: p.kb || 2, up: p.up || 0.5, ang: (i - (n - 1) / 2) * spread, spd: p.spd || 8, accel: p.accel || 3.2, pierce: !!p.pierce, size: p.size, gold: p.gold, heavy: p.heavy, stun: p.stun || 0.3, aimAt: p.multi && aim ? aim : null, life: p.life || 2.2 });
    };
    for (let i = 0; i < n; i++) { if (gap) G.W.later(i * gap, () => { if (c.state !== 'dead') fire(i); }, c); else fire(i); }
    FX.glow(c.pos.clone().addScaledVector(c.fwdV, 0.6).setY(c.pos.y + 1.3), 6, { color: COL, speed: 3 });
    G.SFX.play('hknife', 0.7);
    if (p.stand) act(c, { at: 'side', dur: 0.6, clip: clipOf('hthrow', [[0, 'tStand'], [0.1, 'eThrowWind', 'out'], [0.2, 'eThrow', 'snap'], [0.5, 'tStand', 'sine']]), lift: 0.2 });
  };
  // facas em círculo em volta de cada inimigo, que fecham juntas
  A.hvKnifeRing = (c, p) => {
    const n = low() ? Math.min(6, p.n || 8) : p.n || 8, delay = p.delay || 0.5;
    const tg = p.all ? foesOf(c) : alive(c.opp) ? [c.opp] : [];
    for (const o of tg) {
      if (flatD(o.pos, c.pos) > (p.range || 16)) continue;
      const ctr = o.pos.clone().setY(o.pos.y + 1.1);
      clockFx(o.pos, 2, delay + 0.3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283, start = ctr.clone().add(new T.Vector3(Math.sin(a) * 3.2, G.rand(-0.2, 0.6), Math.cos(a) * 3.2));
        const m = knifeMesh(p.gold); m.position.copy(start); m.lookAt(ctr);
        FX.temp(m, delay, (e, k) => { m.position.copy(start).lerp(ctr, k * 0.08); m.lookAt(ctr); });
        G.W.later(delay, () => {
          if (c.state === 'dead') return;
          const tgtP = o.pos.clone().setY(o.pos.y + 1);
          knife(c, start, { dmg: p.dmg || 8, kb: 1, up: 0, spd: 18, accel: 4, life: 0.8, aimAt: tgtP, gold: p.gold, minorFx: true, stun: 0.25, clash: false });
        }, c);
      }
    }
    G.SFX.play('hknife', 0.8);
  };
  // chuva de facas caindo do céu em volta do alvo
  class KnifeFall {
    constructor(o) { Object.assign(this, o); this.pos = this.at.clone(); this.y = 9 + Math.random() * 3; this.v = 2; this.hit = false;
      this.mesh = knifeMesh(this.gold); this.mesh.position.set(this.at.x, this.y, this.at.z); this.mesh.rotation.x = Math.PI / 2; }
    update(dt) {
      this.t += dt;
      if (this.t < this.wait) { this.mesh.visible = false; return true; }
      this.mesh.visible = true;
      this.v += 40 * dt; this.y -= this.v * dt;
      this.mesh.position.y = this.y;
      if (!low() && Math.random() < 0.4) FX.glow(this.mesh.position, 1, { color: COL, speed: 0.2, size: 0.15 });
      if (this.y <= 1.6 && !this.hit) {
        this.hit = true;
        for (const f of foesOf(this.owner)) if (flatD(f.pos, this.at) < 0.95 && f.pos.y < 2.2) hitOne(this.owner, f, { dmg: this.dmg, kb: 1, up: 0, stun: 0.25, minor: !this.big, pos: this.at.clone().setY(1.2), dir: null });
      }
      if (this.y <= 0.05) { FX.flash(this.at.clone().setY(0.2), COL, 0.4, 0.08); FX.dust(this.at, 2, { spread: 0.4 }); G.SFX.play('hknife', 0.25); return false; }
      return true;
    }
  }
  A.hvRain = (c, p) => {
    const n = low() ? Math.ceil((p.n || 14) / 2) : p.n || 14, R = p.R || 2.4;
    const tg = p.all ? foesOf(c) : alive(c.opp) ? [c.opp] : [];
    for (const o of tg) {
      const ctr = o.pos.clone().addScaledVector(o.vel, 0.3).setY(0);
      FX.marker(ctr, R, 0.6, 0x60c0a0);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = i < 3 ? Math.random() * 0.5 : Math.sqrt(Math.random()) * R;
        G.W.add(new KnifeFall({ owner: c, at: ctr.clone().add(new T.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r)), dmg: p.dmg || 7, wait: 0.3 + i * (p.gap || 0.05), gold: p.gold }));
      }
    }
    G.SFX.play('hknife', 0.8);
  };

  // ---------- INVESTIDA veloz: atravessa os inimigos (vários passes, um em cada inimigo na campanha) ----------
  A.hvBlitz = (c, p) => {
    const n = p.n || 1, gap = p.gap || 0.13;
    const step = (i) => {
      if (c.state === 'dead' || c.state === 'hit' || c.state === 'down') return;
      const list = foesOf(c).filter((f) => flatD(f.pos, c.pos) < (p.range || 12));
      if (!list.length) return;
      const o = p.cycle ? list[i % list.length] : list.includes(c.opp) ? c.opp : list[0];
      const d = dirTo(c.pos, o.pos), from = c.pos.clone();
      const side = (i % 2 ? 1 : -1) * (p.zig ? 1.2 : 0);
      const to = o.pos.clone().addScaledVector(d, p.past || 1.8).add(new T.Vector3(-d.z * side, 0, d.x * side));
      blinkTo(c, to);
      faceTo(c, o.pos);
      // acerta todos que ficaram no caminho
      for (const f of foesOf(c)) {
        const rel = tv.copy(f.pos).sub(from).setY(0), seg = tv2.copy(to).sub(from).setY(0), L = seg.length() || 1;
        const along = rel.dot(seg) / L;
        if (along < -0.5 || along > L + 0.5) continue;
        const lat = rel.addScaledVector(seg, -along / L).length();
        if (lat < 1.3) { hitOne(c, f, { dmg: p.dmg || 18, kb: p.kb || 4, up: p.up || 1, heavy: p.heavy && i === n - 1, stun: 0.45, dir: d.clone(), pos: f.pos.clone().setY(f.pos.y + 1.1) }); FX.flash(f.pos.clone().setY(f.pos.y + 1.1), WHITE, 0.7, 0.1); }
      }
      if (p.stand && i === n - 1) act(c, { at: 'front', reach: 1.6, dur: 0.45, lift: 0.15, clip: clipOf('hblitzFin', [[0, 'tWind'], [0.08, 'ePunchR', 'snap'], [0.35, 'tStand', 'sine']]), ev: [[0.08, (s) => strike(c, s.front(1, 1.2), { dmg: p.fin || 20, kb: 12, up: 4, heavy: true, rad: 1.4 }, s.st.pos)]] });
    };
    for (let i = 0; i < n; i++) { if (i === 0) step(0); else G.W.later(i * gap, () => step(i), c); }
    c.inv = Math.max(c.inv, n * gap + 0.1);
  };

  // ---------- IMAGENS RESIDUAIS: cópias de velocidade aparecem em volta do alvo e golpeiam ----------
  A.hvAfter = (c, p) => {
    const n = p.n || 4, gap = p.gap || 0.12;
    const tg = p.all ? foesOf(c) : alive(c.opp) ? [c.opp] : [];
    for (const o of tg) {
      if (flatD(o.pos, c.pos) > (p.range || 10)) continue;
      for (let i = 0; i < n; i++) G.W.later(0.1 + i * gap, () => {
        if (c.state === 'dead' || !alive(o)) return;
        const a = (i / n) * 6.283 + Math.random() * 0.5;
        const spot = o.pos.clone().add(new T.Vector3(Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1));
        afterimage(c, i % 2 ? WHITE : COL, 0.75, 0.5, tv3.copy(spot).sub(c.pos).setY(0).clone());
        blurLine(spot, o.pos.clone(), COL);
        hitOne(c, o, { dmg: p.dmg || 9, kb: i === n - 1 ? (p.finKb || 9) : 1, up: i === n - 1 ? (p.up || 3) : 0, stun: 0.35, minor: i < n - 1, heavy: i === n - 1, dir: dirTo(spot, o.pos), pos: o.pos.clone().setY(o.pos.y + 1.1) });
        G.SFX.play('hit', 0.4);
      }, c);
    }
    afterimage(c, COL, 0.6, 0.5);
    G.SFX.play('hzip', 0.6);
  };

  // ---------- CENTAURO: o stand galopa em linha reta pisoteando tudo ----------
  A.hvHorse = (c, p) => {
    const len = p.len || 10, dur = p.dur || 0.7;
    const d = c.opp ? dirTo(c.pos, c.opp.pos) : c.fwdV;
    const a0 = c.pos.clone().addScaledVector(d, 0.4), hitSet = new Set();
    const clip = clipOf('hhorse', [[0, 'aRun'], [0.12, 'dashDive'], [0.24, 'aRun']], { loop: true, noLock: true });
    act(c, {
      dur: dur + 0.25, clip, cspeed: 2.2, lift: 0.1, manual: true, manualYaw: true, alpha: 0.7,
      onStart: (s) => { s.st.pos.copy(a0); s.st.yaw = Math.atan2(d.x, d.z); },
      tick: (s, dt) => {
        const k = Math.min(1, s.t / dur);
        s.st.pos.copy(a0).addScaledVector(d, len * k); s.st.pos.y = c.pos.y + 0.1 + Math.abs(Math.sin(s.t * 26)) * 0.25;
        if (k >= 1) return;
        if (Math.random() < 0.7) FX.dust(s.st.pos.clone().setY(0), 2, { spread: 0.6 });
        if (Math.random() < 0.5) afterimage({ rig: s.st.rig }, COL, 0.35, 0.35);
        if ((s.ht = (s.ht || 0) - dt) <= 0) { s.ht = 0.09; G.SFX.play('tock', 0.4); }
        for (const f of foesOf(c)) {
          if (hitSet.has(f) || G.bodyDist(f, s.st.pos.clone().setY(s.st.pos.y + 1)) > 1.4) continue;
          hitSet.add(f);
          hitOne(c, f, { dmg: p.dmg || 30, kb: p.kb || 12, up: p.up || 6, heavy: true, stun: 0.6, dir: d.clone() });
          FX.flash(f.pos.clone().setY(1), WHITE, 1, 0.12); FX.shake(0.35); G.SFX.play('heavy', 0.7);
        }
      },
    });
    G.SFX.play('hgallop', 0.9);
  };

  // ---------- giro dos ponteiros: corte em volta do usuário ----------
  A.hvSweep = (c, p) => {
    const r = p.r || 3.2;
    const clip = clipOf('hsweep', [[0, 'tStand'], [0.1, 'tWind', 'out'], [0.2, 'eChopR', 'snap'], [0.45, '~eChopR'], [0.65, 'tStand', 'sine']], { spin: [[0.16, 0.45, 1]] });
    act(c, { at: 'side', dur: 0.7, clip, lift: 0.15, ev: [[0.22, (s) => {
      FX.arc(c.pos, r * 0.8, 0, 6.28, c.pos.y + 1.1, { color: COL, th: 0.06, life: 0.35, alpha: 0.9, spin: 18, grow: 0.3 });
      clockFx(c.pos, r * 0.9, 0.5);
      G.SFX.play('slash', 0.8);
      for (const o of foesOf(c)) if (flatD(o.pos, c.pos) < r && Math.abs(o.pos.y - c.pos.y) < 2.2) hitOne(c, o, { dmg: p.dmg || 26, kb: p.kb || 9, up: p.up || 3, heavy: p.heavy, stun: 0.5 });
    }]] });
  };

  // ---------- ESCADA EM ESPIRAL: facas giram subindo em volta do usuário e cortam quem estiver perto ----------
  class Spiral {
    constructor(o) {
      Object.assign(this, { r: 2.4, dur: 1.6, dmg: 5, n: 8 }, o);
      this.pos = this.owner.pos.clone(); this.knives = [];
      this.mesh = new T.Group();
      for (let i = 0; i < (low() ? 4 : this.n); i++) { const k = knifeMesh(i % 3 === 0); this.mesh.add(k); this.knives.push(k); }
      this.acc = 0;
    }
    update(dt) {
      this.t += dt;
      const c = this.owner; this.pos.copy(c.pos);
      const n = this.knives.length;
      this.knives.forEach((k, i) => {
        const a = this.t * 9 + (i / n) * 6.283, y = 0.3 + ((this.t * 1.6 + i / n) % 1) * 2.4;
        k.position.set(c.pos.x + Math.sin(a) * this.r, c.pos.y + y, c.pos.z + Math.cos(a) * this.r);
        k.lookAt(tv.set(c.pos.x + Math.sin(a + 0.4) * this.r, k.position.y + 0.15, c.pos.z + Math.cos(a + 0.4) * this.r));
      });
      this.acc -= dt;
      if (this.acc <= 0) {
        this.acc = 0.22;
        G.SFX.play('hknife', 0.25);
        for (const f of foesOf(c)) if (flatD(f.pos, c.pos) < this.r + 0.8) hitOne(c, f, { dmg: this.dmg, kb: 0.8, up: 0.3, stun: 0.25, minor: true });
      }
      if (this.t >= this.dur) {
        for (const f of foesOf(c)) if (flatD(f.pos, c.pos) < this.r + 1.4) hitOne(c, f, { dmg: this.fin || 18, kb: 10, up: 5, heavy: true, stun: 0.5 });
        FX.ring(c.pos.clone().setY(0.2), 0.4, this.r + 2, 0.35, { color: COL }); G.SFX.play('heavy', 0.6);
        return false;
      }
      return true;
    }
  }
  A.hvSpiral = (c, p) => { G.W.add(new Spiral(Object.assign({ owner: c }, p))); G.heavenSay('Escada em espiral', 1.1); };

  // ---------- METEORO: o usuário pula e o stand despenca em cima do alvo ----------
  A.hvDrop = (c, p) => {
    const o = c.opp; if (!o) return;
    const at = o.pos.clone().addScaledVector(o.vel, 0.25).setY(0); inArena(at);
    const R = p.R || 2.8, wait = p.wait || 0.45;
    FX.marker(at, R, wait + 0.1, 0x60c0a0);
    c.vel.y = 8; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.02);
    const clip = clipOf('hdrop', [[0, 'aBall'], [wait * 0.8, 'eDiveFist', 'out'], [wait + 0.3, 'eSlam'], [wait + 0.55, 'tStand', 'sine']]);
    act(c, {
      dur: wait + 0.65, clip, manual: true, alpha: 0.7,
      onStart: (s) => { s.st.pos.copy(at).setY(7); },
      tick: (s) => { const k = Math.min(1, s.t / wait); s.st.pos.set(at.x, 7 * (1 - G.E.in(k)), at.z); if (k < 1 && Math.random() < 0.5) FX.glow(s.st.pos.clone().setY(s.st.pos.y + 1), 1, { color: COL, speed: 0.3, size: 0.3 }); },
      ev: [[wait, () => {
        FX.flash(at.clone().setY(0.5), WHITE, 2.4, 0.18); FX.ring(at.clone().setY(0.1), 0.4, R + 1, 0.4, { color: COL }); FX.crack(at, R, 3); FX.dust(at, 16, { spread: R }); FX.shake(0.6);
        clockFx(at, R, 0.7); G.SFX.play('boom', 0.9);
        for (const f of foesOf(c)) if (flatD(f.pos, at) < R && f.pos.y < 2.5) hitOne(c, f, { dmg: p.dmg || 40, kb: p.kb || 6, up: p.up || 9, heavy: true, stun: 0.7, dir: dirTo(at, f.pos) });
      }]],
    });
  };

  // ---------- AVESSO (Lua Invertida): o toque vira o corpo do avesso — dano contínuo ----------
  function invert(c, o, d) {
    if (!alive(o)) return;
    const t = d.t || 4, dps = d.dps || 8;
    FX.text(o.pos.clone().setY(o.pos.y + 2.1), 'AVESSO!', 'crit');
    o.addBuff('hvInvert', t, { acc: 0, tick: (f, dt, b) => {
      if (f.state === 'dead' || f.buffs.starGuard) return;
      b.acc += dt;
      if (!low() && Math.random() < 0.35) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.3, 1.7)), 1, { color: MOON, speed: 1.2, size: 0.25, grav: 3 });
      if (b.acc >= 0.5) {
        b.acc = 0;
        const dm = dps * 0.5;
        f.hp -= dm; FX.text(f.pos.clone().setY(f.pos.y + 1.8), Math.round(dm) + '', 'heaven');
        if (c) c.chi = Math.min(c.maxChi, c.chi + 0.5);
        if (f.hp <= 0 && f.remote) f.hp = 1;
        if (f.hp <= 0) { f.hp = 0; f.die(G.fwd(f.yaw).multiplyScalar(-1), {}); }
      }
    } });
    G.SFX.play('hgrav', 0.5);
  }
  G.heavenInvert = invert;

  // ---------- GRAVIDADE (Lua Invertida): empurra/lança ou puxa tudo em volta ----------
  A.hvGrav = (c, p) => {
    const R = p.R || 6, pull = !!p.pull;
    FX.ring(c.pos.clone().setY(0.15), pull ? R : 0.4, pull ? 0.4 : R, 0.5, { color: MOON });
    FX.ring(c.pos.clone().setY(1.2), pull ? R * 0.8 : 0.3, pull ? 0.3 : R * 0.8, 0.45, { color: WHITE, alpha: 0.5 });
    if (!low()) for (let i = 0; i < 18; i++) { const a = Math.random() * 6.283, r = Math.random() * R; FX.glow(c.pos.clone().add(new T.Vector3(Math.sin(a) * r, 0.2, Math.cos(a) * r)), 1, { color: MOON, speed: 0.5, size: 0.3, grav: pull ? 0 : -6 }); }
    G.SFX.play('hgrav', 1);
    for (const f of foesOf(c)) {
      const d = flatD(f.pos, c.pos); if (d > R) continue;
      const dir = pull ? dirTo(f.pos, c.pos) : dirTo(c.pos, f.pos);
      const res = hitOne(c, f, { dmg: p.dmg || 12, kb: pull ? Math.min(14, d * 2.2) : p.kb || 10, up: p.up != null ? p.up : (pull ? 1 : 9), heavy: !pull, stun: p.stun || 0.6, dir });
      if (res && res !== 'block' && res !== 'parry') { if (p.slow) f.slowT = Math.max(f.slowT, p.slow); if (p.dot) invert(c, f, p.dot); }
    }
    if (p.stand) act(c, { at: 'back', dur: 0.8, lift: 0.5, clip: clipOf('hgrav', [[0, 'tStand'], [0.15, 'aArmsOut', 'out'], [0.6, 'aArmsOut'], [0.8, 'tStand', 'sine']]) });
  };

  // ---------- ÂNCORA: a gravidade prende os pés do alvo ----------
  A.hvRoot = (c, p) => {
    const tg = (p.all ? foesOf(c) : alive(c.opp) ? [c.opp] : []).filter((f) => flatD(f.pos, c.pos) < (p.range || 12));
    for (const o of tg) {
      clockFx(o.pos, 1.3, p.t || 1.6, MOON);
      FX.ring(o.pos.clone().setY(0.1), 1.6, 0.3, 0.4, { color: MOON });
      const res = hitOne(c, o, { dmg: p.dmg || 8, kb: 0, up: 0, stun: 0.2, minor: true });
      if (res && res !== 'block' && res !== 'parry') { o.rootT = Math.max(o.rootT || 0, p.t || 1.6); o.vel.x = 0; o.vel.z = 0; o.dash = null; if (p.slow) o.slowT = Math.max(o.slowT, p.slow); if (p.decel) decel(o, p.decel, p.decelT || 2); }
    }
    G.SFX.play('hgrav', 0.7);
  };

  // ---------- SOL DO MEIO-DIA / NOITE INSTANTÂNEA: o céu muda num piscar e cega ----------
  A.hvSun = (c, p) => {
    const night = !!p.night, R = p.R || 9;
    FX.screen(night ? 'rgba(10,15,50,.8)' : 'rgba(255,250,210,.85)', night ? 0.7 : 0.35);
    FX.flash(c.pos.clone().setY(c.pos.y + 3), night ? MOON : GOLD, night ? 2 : 4, 0.3);
    G.SFX.play(night ? 'hgrav' : 'hsun', 0.9);
    for (const f of foesOf(c)) {
      const d = flatD(f.pos, c.pos); if (d > R) continue;
      f.lblindUntil = Math.max(f.lblindUntil || 0, G.W.time + (p.t || 2.2));
      f.sblindT = Math.max(f.sblindT || 0, p.t || 2.2);
      FX.text(f.pos.clone().setY(f.pos.y + 2), night ? 'NOITE!' : 'OFUSCADO!', 'miss');
      if (p.dmg && d < (p.dR || 4)) hitOne(c, f, { dmg: p.dmg, kb: p.kb || 4, up: 1, stun: 0.5 });
    }
  };

  // ---------- ONDA DO TEMPO: um anel que empurra todos ----------
  class Wave {
    constructor(o) { Object.assign(this, { r: 0.4, R: 9, spd: 18, dmg: 16, kb: 9, up: 2 }, o); this.c = this.owner.pos.clone(); this.pos = this.c; this.set = new Set(); }
    update(dt) {
      this.t += dt; this.r += this.spd * dt;
      for (const f of foesOf(this.owner)) {
        if (this.set.has(f)) continue;
        const d = flatD(f.pos, this.c);
        if (Math.abs(d - this.r) < 0.9 && f.pos.y < 2.5) { this.set.add(f); const r = hitOne(this.owner, f, { dmg: this.dmg, kb: this.kb, up: this.up, stun: 0.5, dir: dirTo(this.c, f.pos) }); if (this.decel && r && r !== 'block' && r !== 'parry') decel(f, this.decel, this.decelT || 2.5); }
      }
      return this.r < this.R;
    }
  }
  A.hvWave = (c, p) => {
    G.W.add(new Wave(Object.assign({ owner: c }, p)));
    FX.ring(c.pos.clone().setY(0.2), 0.4, p.R || 9, (p.R || 9) / (p.spd || 18), { color: COL });
    FX.ring(c.pos.clone().setY(1), 0.4, (p.R || 9) * 0.9, (p.R || 9) / (p.spd || 18), { color: WHITE, alpha: 0.4 });
    clockFx(c.pos, 2.5, 0.6);
    G.SFX.play('gust', 0.9);
  };

  // ---------- ÁCIDO da Serpente Branca: névoa que derrete devagar ----------
  class Melt {
    constructor(o) { Object.assign(this, { r: 2.4, dur: 3, dmg: 5, tick: 0.4, acc: 0 }, o); this.pos = this.at.clone(); }
    update(dt) {
      this.t += dt; this.acc -= dt;
      if (!low() && Math.random() < 0.6) { const a = Math.random() * 6.283, r = Math.random() * this.r; FX.glow(this.pos.clone().add(new T.Vector3(Math.sin(a) * r, 0.2, Math.cos(a) * r)), 1, { color: G.pick([GREEN, WHITE, 0x9ad0b0]), speed: 0.3, size: 0.4, grav: -1.5, alpha: 0.5 }); }
      if (this.acc <= 0) {
        this.acc = this.tick;
        for (const f of foesOf(this.owner)) if (flatD(f.pos, this.pos) < this.r && f.pos.y < 2.4) { hitOne(this.owner, f, { dmg: this.dmg, kb: 0, up: 0, stun: 0.15, minor: true, dir: null }); f.slowT = Math.max(f.slowT, 0.5); }
      }
      return this.t < this.dur;
    }
  }
  A.hvMelt = (c, p) => {
    const o = c.opp; if (!o) return;
    const at = (flatD(o.pos, c.pos) < (p.range || 12) ? o.pos : c.pos.clone().addScaledVector(c.fwdV, 4)).clone().setY(0);
    FX.marker(at, p.r || 2.4, p.dur || 3, 0x2a8a5a);
    G.W.add(new Melt(Object.assign({ owner: c, at }, p)));
    act(c, { at: 'side', dur: 0.6, lift: 0.2, clip: clipOf('hmelt', [[0, 'tStand'], [0.12, 'aPalmR', 'out'], [0.45, 'aPalmR'], [0.6, 'tStand', 'sine']]) });
    G.SFX.play('smoke', 0.7);
  };

  // ---------- DISCOS (Serpente Branca): memória e poder roubados ----------
  function seal(o, kind, t) {
    const ids = (G.MOVELIST[o.el] || []).map((m) => m.id);
    if (kind === 'stand') { for (const id of ids) o.cds[id] = Math.max(o.cds[id] || 0, t); FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'PODER ROUBADO!', 'crit'); }
    else { const pick = ids.filter(() => Math.random() < 0.45); for (const id of pick) o.cds[id] = Math.max(o.cds[id] || 0, t); o.chi = Math.max(0, o.chi - 25); FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'MEMÓRIA ROUBADA!', 'crit'); }
    o.addBuff(kind === 'stand' ? 'hvSealed' : 'hvAmnesia', t, {});
    // o disco sai da testa do alvo
    const disc = new T.Mesh(discG, new T.MeshBasicMaterial({ color: kind === 'stand' ? GOLD : 0xdfe8ff, transparent: true }));
    const from = o.pos.clone().setY(o.pos.y + 1.7);
    FX.temp(disc, 0.7, (e, k) => { disc.position.copy(from).setY(from.y + k * 1.4); disc.rotation.y += 0.3; disc.material.opacity = 1 - k; });
    G.SFX.play('hdisc', 0.9);
  }
  G.heavenSeal = seal;
  // DISCO DE ORDEM: a ordem gravada no disco é obedecida — o alvo anda até você e fica parado, de guarda aberta
  function command(c, o, p) {
    FX.text(o.pos.clone().setY(o.pos.y + 2.3), p.order || 'ORDEM: VENHA!', 'crit');
    G.SFX.play('hdisc', 1);
    const d = dirTo(o.pos, c.pos), dist = Math.max(0, flatD(o.pos, c.pos) - 1.6);
    o.dash = { vel: d.multiplyScalar(9), t: dist / 9, noGrav: false, hit: null, r: 1 };
    o.stun = Math.max(o.stun || 0, dist / 9 + (p.hold || 1.2)); o.state = 'hit';
    o.rootT = Math.max(o.rootT || 0, dist / 9 + (p.hold || 1.2));
    if (p.decel) decel(o, p.decel, p.decelT || 2.5);
    for (let i = 0; i < 6; i++) G.W.later(i * 0.15, () => alive(o) && FX.glow(o.pos.clone().setY(o.pos.y + 1.9), 2, { color: COL, speed: 0.5, size: 0.2 }), c);
  }
  // DISCO ROUBADO: tira o poder do adversário e usa um golpe dele contra ele mesmo
  function steal(c, o, p) {
    seal(o, 'memory', p.t || 3);
    const pool = (G.MOVELIST[o.el] || []).filter((m) => m.type === 'atk' && !m.sup && m.ev && m.ev.every((e) => typeof e[1] === 'string' && G.ARCH[e[1]]));
    const m = G.pick(pool); if (!m) return;
    FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'ROUBEI: ' + m.n.toUpperCase() + '!', 'crit');
    G.heavenSay('Este poder agora é meu', 1.1);
    G.W.later(0.35, () => {
      if (!alive(c)) return;
      const keepOpp = c.opp; if (alive(o)) c.opp = o; faceTo(c, o.pos);
      for (const e of m.ev) G.W.later(e[0], () => { if (!alive(c)) return; const k = c.opp; if (alive(o)) c.opp = o; try { G.ARCH[e[1]](c, Object.assign({}, e[2] || {})); } catch (err) { console.warn('disco roubado', m.id, err); } c.opp = k; }, c);
      c.opp = keepOpp;
    }, c);
  }
  A.hvDisc = (c, p) => {
    const m = new T.Group();
    const d = new T.Mesh(discG, new T.MeshBasicMaterial({ color: p.kind === 'stand' ? GOLD : p.kind === 'memory' ? 0xdfe8ff : 0xc8d0d8 })); m.add(d);
    const h = new T.Mesh(holeG, new T.MeshBasicMaterial({ color: 0x202020, side: T.DoubleSide })); h.position.z = 0.015; m.add(h);
    const gl = new T.Mesh(discG, add({ color: COL, opacity: 0.4 })); gl.scale.setScalar(1.35); m.add(gl);
    m.scale.setScalar(p.size || 1);
    const start = c.pos.clone().addScaledVector(c.fwdV, 0.7).setY(c.pos.y + 1.3);
    const pr = new G.Proj({ mesh: m, owner: c, el: EL, phase: 'fly', pos: start, spd: p.spd || 22, dmg: p.dmg || 10, kb: 2, up: 0.5, r: 0.38 * (p.size || 1), life: 1.3, lead: 0.3, stun: 0.5, home: p.home || 1.2, pierce: !!p.pierce, ang: p.ang || 0 });
    pr.spinV.set(0, 0, 0);
    pr.vis = (q, dt) => { q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); q.mesh.rotateX(Math.PI / 2); q.mesh.rotateY(q.t * 30); };
    pr.trail = (q) => { if (Math.random() < 0.5) FX.glow(q.pos, 1, { color: COL, speed: 0.2, size: 0.2 }); };
    if (p.kind) pr.onHit = (q, o, res) => { if (!res || res === 'block' || res === 'parry') return; if (p.kind === 'command') command(c, o, p); else if (p.kind === 'steal') steal(c, o, p); else seal(o, p.kind, p.t || 4); };
    pr.onDie = (q) => { FX.flash(q.pos, COL, 0.5, 0.1); m.traverse((x) => { if (x.material) x.material.dispose(); }); };
    pr.launch(); G.W.add(pr);
    act(c, { at: 'side', dur: 0.55, lift: 0.2, clip: clipOf('hdiscT', [[0, 'tStand'], [0.1, 'eThrowWind', 'out'], [0.18, 'eThrow', 'snap'], [0.5, 'tStand', 'sine']]) });
    G.SFX.play('hdisc', 0.7);
  };

  // ---------- ESQUIVA ACELERADA: o próximo golpe nunca chega — ele já está nas costas de quem atacou ----------
  function dodge(tgt, o) {
    const b = tgt.buffs.hvDodge, src = o.src;
    b.n--; if (b.n <= 0) delete tgt.buffs.hvDodge;
    const behind = src.pos.clone().addScaledVector(dirTo(tgt.pos, src.pos), 1.3);
    blinkTo(tgt, behind, WHITE);
    faceTo(tgt, src.pos);
    tgt.inv = Math.max(tgt.inv, 0.25);
    FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'ACELERADO!', 'miss');
    if (b.cdmg) G.W.later(0.08, () => {
      if (!alive(tgt) || !alive(src)) return;
      act(tgt, { at: 'front', reach: 1.5, dur: 0.45, lift: 0.15, clip: clipOf('hcounter', [[0, 'tWind'], [0.06, 'ePunchR', 'snap'], [0.35, 'tStand', 'sine']]),
        ev: [[0.06, (s) => { hitOne(tgt, src, { dmg: b.cdmg, kb: 10, up: 3, heavy: true, stun: 0.6 }); FX.flash(src.pos.clone().setY(1.2), WHITE, 1, 0.1); G.SFX.play('heavy', 0.8); }]] });
    }, tgt);
    return false;
  }
  G.heavenHit = (tgt, o) => {
    const src = o.src;
    if (!src || src === tgt || !tgt.buffs || !tgt.buffs.hvDodge) return undefined;
    if (o.minor || tgt.inv > 0 || tgt.state === 'dead' || tgt.grabbed || !src.pos) return undefined;
    return dodge(tgt, o);
  };
  A.hvDodge = (c, p) => {
    c.addBuff('hvDodge', p.t || 5, { n: p.n || 2, cdmg: p.cdmg || 0 });
    afterimage(c, WHITE, 0.6, 0.6); clockFx(c.pos, 1.4, 0.6);
    G.SFX.play('haccel', 0.5);
  };

  // ---------- presença do stand (pose atrás do usuário) ----------
  A.hvPose = (c, p) => {
    const pose = p.pose || 'aArmsOut';
    act(c, { at: p.at || 'back', dur: p.dur || 1, lift: p.lift || 0.45, clip: clipOf('hpose' + pose, [[0, 'tStand'], [0.2, pose, 'out'], [Math.max(0.3, (p.dur || 1) - 0.2), pose], [p.dur || 1, 'tStand', 'sine']]) });
    clockFx(c.pos, 1.6, 0.8, p.gold ? GOLD : COL);
  };
  // limpa efeitos ruins e cura
  A.hvCleanse = (c, p) => {
    for (const k of ['burn', 'hvInvert', 'hvAmnesia', 'hvSealed']) if (c.buffs[k]) delete c.buffs[k];
    c.slowT = 0; c.rootT = 0; c.blindT = 0; c.sblindT = 0; c.lblindUntil = 0;
    if (p.hp) A.heal(c, { hp: p.hp });
    clockFx(c.pos, 1.8, 0.9, GOLD);
    FX.glow(c.pos.clone().setY(1.1), 16, { color: WHITE, speed: 2.5, grav: -2 });
  };
  // cura aos poucos (dias passando no corpo dele)
  A.hvRegen = (c, p) => {
    const t = p.t || 5, tot = p.hp || 90;
    c.addBuff('hvRegen', t, { acc: 0, tick: (f, dt, b) => {
      if (f.state === 'dead') return;
      b.acc += dt;
      if (b.acc >= 0.5) { b.acc = 0; const h = tot * 0.5 / t; f.hp = Math.min(f.maxHp, f.hp + h); if (Math.random() < 0.5) FX.glow(f.pos.clone().setY(f.pos.y + 1), 3, { color: GOLD, speed: 1.5, grav: -2 }); }
    } });
    clockFx(c.pos, 1.6, 0.9, GOLD);
    G.SFX.play('chi', 0.8);
  };

  // ---------- movimentos ----------
  A.hvBlink = (c, p) => {
    const o = c.opp;
    let to;
    if (p.to === 'behind' && o) to = o.pos.clone().addScaledVector(dirTo(c.pos, o.pos), p.d || 1.4);
    else if (p.to === 'back') to = c.pos.clone().addScaledVector(c.fwdV, -(p.d || 6));
    else if (p.to === 'side') to = c.pos.clone().addScaledVector(c.rightV, (Math.random() < 0.5 ? 1 : -1) * (p.d || 4.5));
    else to = c.pos.clone().addScaledVector(c.fwdV, p.d || 7);
    blinkTo(c, to);
    if (o && p.to === 'behind') faceTo(c, o.pos);
    c.inv = Math.max(c.inv, p.inv || 0.25);
    if (p.hit && o) G.W.later(0.06, () => { if (alive(o) && flatD(o.pos, c.pos) < 2.4) A.hvPunch(c, Object.assign({ reach: 1.6 }, p.hit)); }, c);
  };

  // ---------- DESACELERAÇÃO em área: o tempo de todos em volta se arrasta ----------
  A.hvDecel = (c, p) => {
    const R = p.R || 10;
    FX.ring(c.pos.clone().setY(0.15), R, 0.4, 0.6, { color: MOON }); clockFx(c.pos, Math.min(R, 6), 1.2, MOON);
    FX.screen('rgba(80,100,170,.35)', 0.4);
    for (const f of foesOf(c)) if (flatD(f.pos, c.pos) < R) { decel(f, p.val || 0.6, p.t || 3); if (p.dmg) hitOne(c, f, { dmg: p.dmg, kb: 1, up: 0, stun: 0.3, minor: true }); }
    if (p.stand) act(c, { at: 'back', dur: 0.9, lift: 0.5, clip: clipOf('hdec', [[0, 'tStand'], [0.15, 'aPalmR', 'out'], [0.7, 'aPalmR'], [0.9, 'tStand', 'sine']]) });
  };
  // ---------- QUEDA PARA O CÉU: a gravidade de um alvo vira — ele cai para cima e despenca ----------
  A.hvFlip = (c, p) => {
    const o = c.opp; if (!alive(o) || flatD(o.pos, c.pos) > (p.range || 12)) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    act(c, { at: 'front', reach: 2, dur: 0.7, lift: 0.2, clip: clipOf('hflip', [[0, 'tStand'], [0.12, 'aCrouch', 'out'], [0.22, 'aArmsUp', 'snap'], [0.7, 'tStand', 'sine']]) });
    const r = hitOne(c, o, { dmg: p.dmg1 || 12, kb: 0.5, up: 17, stun: 1.1, heavy: true });
    if (!r || r === 'block' || r === 'parry') return;
    FX.streak(o.pos.clone().setY(0.2), G.v3(0, 1, 0), 6, { speed: 20, life: 0.4, color: MOON, w: 3 }); G.SFX.play('hgrav', 0.9);
    o.addBuff('float', 0.5);
    G.W.later(0.75, () => { if (alive(o)) { o.vel.y = -26; FX.streak(o.pos.clone().setY(o.pos.y + 1), G.v3(0, -1, 0), 4, { speed: 24, life: 0.3, color: MOON, w: 3 }); } }, c);
    G.W.later(1.0, () => {
      if (!alive(o)) return;
      FX.flash(o.pos.clone().setY(0.6), MOON, 1.8, 0.15); FX.crack(o.pos.clone().setY(0), 2, 3); FX.dust(o.pos, 10, { spread: 1.6 }); FX.shake(0.5); G.SFX.play('boom', 0.8);
      hitOne(c, o, { dmg: p.dmg || 34, kb: 3, up: 2, heavy: true, stun: 0.8, dir: null });
      if (p.dot) invert(c, o, p.dot);
    }, c);
  };
  // ---------- QUEDA LATERAL: a gravidade aponta para o lado — todos despencam na horizontal ----------
  A.hvSide = (c, p) => {
    const R = p.R || 9, side = c.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    G.SFX.play('hgrav', 1); FX.screen('rgba(90,110,190,.3)', 0.3);
    for (let i = 0; i < (low() ? 4 : 10); i++) FX.streak(c.pos.clone().add(new T.Vector3(G.rand(-R, R) * 0.6, G.rand(0.3, 2.2), G.rand(-R, R) * 0.6)), side.clone(), 4, { speed: 22, life: 0.35, color: MOON, w: 2 });
    for (const f of foesOf(c)) {
      if (flatD(f.pos, c.pos) > R) continue;
      const r = hitOne(c, f, { dmg: p.dmg || 20, kb: p.kb || 24, up: 1.5, heavy: true, stun: 0.9, dir: side.clone() });
      if (r && r !== 'block' && r !== 'parry') { afterimage(f, MOON, 0.5, 0.5); G.W.later(0.6, () => { if (!alive(f)) return; const edge = Math.hypot(f.pos.x, f.pos.z) > G.ARENA_R - 2.5; if (edge) { hitOne(c, f, { dmg: p.wall || 22, kb: 2, up: 1, heavy: true, stun: 0.6, dir: null }); FX.flash(f.pos.clone().setY(1), WHITE, 1.4, 0.12); FX.text(f.pos.clone().setY(f.pos.y + 2.2), 'ESMAGADO!', 'crit'); FX.shake(0.4); } }, c); }
    }
    act(c, { at: 'side', dur: 0.8, lift: 0.3, clip: clipOf('hside', [[0, 'tStand'], [0.12, 'eThrowWind', 'out'], [0.24, 'aPalmR', 'snap'], [0.8, 'tStand', 'sine']]) });
  };
  // ---------- POÇO GRAVITACIONAL: um ponto puxa todos para dentro e implode ----------
  class Well {
    constructor(o) { Object.assign(this, { r: 5, dur: 1.8, dmg: 30, pull: 9 }, o); this.pos = this.at.clone(); this.acc = 0; }
    update(dt) {
      this.t += dt; this.acc -= dt;
      if (this.acc <= 0) { this.acc = low() ? 0.2 : 0.08; const a = Math.random() * 6.283; FX.glow(this.pos.clone().add(new T.Vector3(Math.sin(a) * this.r, G.rand(0.2, 2), Math.cos(a) * this.r)), 1, { color: MOON, speed: 4, dir: new T.Vector3(-Math.sin(a) * 5, 0, -Math.cos(a) * 5), size: 0.3 }); }
      for (const f of foesOf(this.owner)) {
        const d = flatD(f.pos, this.pos); if (d > this.r || d < 0.4 || f.inv > 0) continue;
        const k = dirTo(f.pos, this.pos).multiplyScalar(this.pull * dt * (1 - d / this.r * 0.5));
        f.pos.add(k); f.slowT = Math.max(f.slowT, 0.2);
      }
      if (this.t >= this.dur) {
        FX.flash(this.pos.clone().setY(1), WHITE, 3, 0.2); FX.ring(this.pos.clone().setY(0.2), 0.3, this.r + 1, 0.4, { color: MOON }); FX.shake(0.6); G.SFX.play('boom', 0.9);
        for (const f of foesOf(this.owner)) if (flatD(f.pos, this.pos) < 2.6) { hitOne(this.owner, f, { dmg: this.dmg, kb: 13, up: 7, heavy: true, stun: 0.7, dir: dirTo(this.pos, f.pos) }); if (this.decel) decel(f, this.decel, 2.5); }
        return false;
      }
      return true;
    }
  }
  A.hvWell = (c, p) => {
    const o = c.opp, at = (o && flatD(o.pos, c.pos) < (p.range || 14) ? o.pos : c.pos.clone().addScaledVector(c.fwdV, 5)).clone().setY(0); inArena(at);
    FX.marker(at, p.r || 5, p.dur || 1.8, 0x283068); clockFx(at, 2, p.dur || 1.8, MOON);
    G.W.add(new Well(Object.assign({ owner: c, at }, p)));
    act(c, { at: 'side', dur: 0.8, lift: 0.3, clip: clipOf('hwell', [[0, 'tStand'], [0.15, 'aPalmR', 'out'], [0.6, 'aPalmR'], [0.8, 'tStand', 'sine']]) });
    G.SFX.play('hgrav', 1);
  };
  // ---------- REPULSÃO LUNAR: a gravidade em volta dele repele — projéteis voltam e quem encosta é jogado longe ----------
  A.hvRepel = (c, p) => {
    c.addBuff('hvRepel', p.t || 4, { acc: 0, tick: (f, dt, b) => {
      b.acc -= dt;
      if (b.acc <= 0) { b.acc = 0.12; if (!low()) FX.ring(f.pos.clone().setY(1), 1.4, 3, 0.25, { color: MOON, alpha: 0.35 }); }
      for (const e of G.W.ents) {
        if (!(e instanceof G.Proj) || e.dead || e.phase !== 'fly' || e.owner === f || e.pos.distanceTo(tv.copy(f.pos).setY(f.pos.y + 1)) > 3) continue;
        e.vel.multiplyScalar(-1.2); e.owner = f; e.hitSet.clear(); e.home = 0;
        FX.flash(e.pos, MOON, 0.6, 0.1); G.SFX.play('parry', 0.5);
      }
      for (const o of foesOf(f)) if (flatD(o.pos, f.pos) < 1.6 && !(b.pushT > G.W.time)) { b.pushT = G.W.time + 0.5; hitOne(f, o, { dmg: p.dmg || 10, kb: 14, up: 4, stun: 0.5, dir: dirTo(f.pos, o.pos) }); }
    } });
    clockFx(c.pos, 2.2, 0.8, MOON); G.SFX.play('hgrav', 0.8);
    act(c, { at: 'back', dur: 0.8, lift: 0.5, clip: clipOf('hrep', [[0, 'tStand'], [0.15, 'aArmsOut', 'out'], [0.6, 'aArmsOut'], [0.8, 'tStand', 'sine']]) });
  };
  // ---------- ILUSÃO DA SERPENTE: um alucinação fica no seu lugar; você corre invisível para o lado ----------
  A.hvIllusion = (c, p) => {
    const at = c.pos.clone();
    c.addBuff('hvIllusion', p.t || 3, { at });
    for (let i = 0; i < 4; i++) G.W.later(i * 0.25, () => afterimage({ rig: c.rig }, WHITE, 0.6, 0.9, tv3.copy(at).sub(c.pos).setY(0).clone()), c);
    FX.glow(at.clone().setY(1), 20, { color: GREEN, speed: 2, alpha: 0.5 });
    A.hvBlink(c, { to: 'side', d: p.d || 5, inv: 0.4 });
    G.SFX.play('smoke', 0.6);
  };
  const smokeMiss0 = G.smokeMiss;
  G.smokeMiss = (c, aim, ground) => {
    if (smokeMiss0) smokeMiss0(c, aim, ground);
    const o = c && c.opp; if (!o || !o.buffs || !o.buffs.hvIllusion) return;
    const at = o.buffs.hvIllusion.at; aim.x = at.x + G.rand(-0.5, 0.5); aim.z = at.z + G.rand(-0.5, 0.5); // mira na alucinação
  };

  // ======================================================================
  // SUPREMAS
  // ======================================================================
  // Reinício do universo: o tempo chega ao fim e tudo recomeça — só ele lembra da luta.
  A.hvReset = (c, p) => {
    accel(c, { t: 1.6, self: 2.4, other: 0.2, big: true, say: false });
    G.heavenSay('O universo recomeça!', 1.0, true);
    FX.screen('rgba(255,255,255,.95)', 1.0);
    act(c, { at: 'back', dur: 2.2, lift: 0.6, clip: clipOf('hreset', [[0, 'tStand'], [0.3, 'aArmsUp', 'out'], [1.6, 'aArmsUp'], [2.2, 'tStand', 'sine']]) });
    for (let i = 0; i < 6; i++) G.W.later(i * 0.2, () => clockFx(c.pos, 2 + i * 1.8, 0.9, i % 2 ? GOLD : COL), c);
    G.W.later(1.3, () => {
      if (c.state === 'dead') return;
      G.SFX.play('hreset', 1);
      FX.flash(c.pos.clone().setY(2), WHITE, 9, 0.5); FX.shake(1.0);
      FX.ring(c.pos.clone().setY(0.2), 0.5, 26, 0.9, { color: GOLD });
      for (const f of foesOf(c)) {
        hitOne(c, f, { dmg: p.dmg || 60, kb: 8, up: 7, heavy: true, stun: 1.0 });
        f.chi = Math.max(0, f.chi - (p.drain || 40));
        if (p.seal) seal(f, 'memory', p.seal);
      }
      c.hp = Math.min(c.maxHp, c.hp + (p.heal || 110)); FX.text(c.pos.clone().setY(c.pos.y + 2.2), '+' + (p.heal || 110), 'heal');
      for (const k in c.cds) if (k !== p.self) c.cds[k] = Math.min(c.cds[k], 0.5); // ele lembra de tudo: golpes prontos de novo
      for (const k of ['burn', 'hvInvert', 'hvAmnesia', 'hvSealed']) if (c.buffs[k]) delete c.buffs[k];
      c.slowT = 0; c.rootT = 0;
    }, c);
  };
  // Fim dos tempos: o usuário corre entre todos os inimigos várias vezes, rápido demais para ver
  A.hvEnd = (c, p) => {
    accel(c, { t: (p.n || 8) * 0.14 + 1.2, self: 2, other: 0.35, big: true, say: false });
    G.heavenSay(word(), 1.15, true);
    A.hvBlitz(c, { n: p.n || 8, gap: 0.14, dmg: p.dmg || 11, kb: 2, up: 0.5, cycle: true, zig: true, range: 22, past: 1.4 });
    G.W.later((p.n || 8) * 0.14 + 0.1, () => {
      if (c.state === 'dead') return;
      FX.flash(c.pos.clone().setY(1.5), WHITE, 5, 0.3); FX.shake(0.8); G.SFX.play('boom', 1);
      for (const f of foesOf(c)) if (flatD(f.pos, c.pos) < 14) { hitOne(c, f, { dmg: p.fin || 34, kb: 14, up: 8, heavy: true, stun: 0.8 }); afterimage(f, MOON, 0.6, 0.6); }
    }, c);
  };
  // Mil facas: um mostrador gigante de facas fecha em volta de cada inimigo
  A.hvThousand = (c, p) => {
    accel(c, { t: 3, self: 1.6, other: 0.45, say: false });
    G.heavenSay('Mil facas!', 1.1, true);
    act(c, { at: 'back', dur: 1.4, lift: 0.5, clip: clipOf('hthousand', [[0, 'tStand'], [0.2, 'aArmsOut', 'out'], [1.0, 'aArmsOut'], [1.4, 'tStand', 'sine']]) });
    for (let w = 0; w < (p.waves || 3); w++) G.W.later(w * 0.45, () => { if (c.state !== 'dead') A.hvKnifeRing(c, { n: p.n || 10, dmg: p.dmg || 6, all: true, range: 30, delay: 0.35, gold: w === (p.waves || 3) - 1 }); }, c);
    G.W.later((p.waves || 3) * 0.45 + 0.4, () => { if (c.state !== 'dead') A.hvRain(c, { n: 16, dmg: 6, all: true, gold: true }); }, c);
  };
  // Lua Invertida (suprema): a gravidade vira — todos sobem, ficam de cabeça para baixo e despencam do avesso
  A.hvMoon = (c, p) => {
    const R = p.R || 14;
    G.heavenSay('Gravidade invertida!', 1.05, true);
    FX.screen('rgba(60,70,140,.6)', 0.6);
    act(c, { at: 'back', dur: 1.6, lift: 0.8, clip: clipOf('hmoon', [[0, 'tStand'], [0.2, 'aArmsUp', 'out'], [1.2, 'aArmsUp'], [1.6, 'tStand', 'sine']]) });
    FX.ring(c.pos.clone().setY(0.15), 0.4, R, 0.7, { color: MOON }); FX.ring(c.pos.clone().setY(3), R, 0.4, 0.7, { color: WHITE, alpha: 0.5 });
    G.SFX.play('hgrav', 1);
    const tg = foesOf(c).filter((f) => flatD(f.pos, c.pos) < R);
    for (const f of tg) {
      hitOne(c, f, { dmg: 14, kb: 0.5, up: 16, stun: 1.2, heavy: true });
      f.addBuff('float', 0.7);
      G.W.later(0.9, () => { if (!alive(f)) return; f.vel.y = -22; FX.streak(f.pos.clone().setY(f.pos.y + 1), G.v3(0, -1, 0), 4, { speed: 20, life: 0.3, color: MOON, w: 3 }); }, c);
      G.W.later(1.2, () => {
        if (!alive(f)) return;
        FX.flash(f.pos.clone().setY(0.6), MOON, 2, 0.15); FX.crack(f.pos.clone().setY(0), 2.4, 3); FX.dust(f.pos, 12, { spread: 2 }); FX.shake(0.6); G.SFX.play('boom', 0.8);
        hitOne(c, f, { dmg: p.dmg || 36, kb: 4, up: 3, heavy: true, stun: 0.8, dir: null });
        invert(c, f, { t: p.dotT || 4, dps: p.dps || 10 });
      }, c);
    }
  };
})();
