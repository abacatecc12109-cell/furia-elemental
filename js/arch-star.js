// Arquétipos da ESTRELA (stand): um espírito lutador semi-transparente aparece ao lado do usuário e luta por ele.
// Curto alcance, mas com poderes especiais: parar o tempo, defesa total, agarrar, arremessar o usuário, dedo que estica,
// muro empurrável e a rajada de milhares de socos. Todo soco do stand grita "CHOSEN!".
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const low = () => !!(G.Q && G.Q.low);
  const COL = 0xb48cff, GOLD = 0xffd36b;
  const ALPHA = 0.55;
  const inArena = (p, m = 0.6) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const sphG = new T.SphereGeometry(1, 12, 8); sphG.userData.keep = true;
  const bigSphG = new T.SphereGeometry(1, 32, 20); bigSphG.userData.keep = true;

  // ---------- poses próprias ----------
  const PO = G.POSE;
  PO.tStance = { hips: [0, 0.25, 0], spine: [0.04], chest: [-0.02, -0.12, 0], head: [-0.06, -0.12, 0], legL: [-0.12, 0, 0.14], shinL: [0.18], legR: [0.14, 0, -0.12], shinR: [0.14], armL: [0.12, 0, 0.16], foreL: [-0.35], handL: [0.2], armR: [0.08, 0, -0.18], foreR: [-0.55], handR: [0.2] };
  PO.tPoint = { hips: [0, 0.35, 0], spine: [0.05, 0.15], chest: [0, 0.3, 0], head: [-0.05, -0.35, 0], legL: [-0.15, 0, 0.16], shinL: [0.2], legR: [0.2, 0, -0.14], shinR: [0.15], armR: [-1.58, 0, -0.04], foreR: [0], handR: [-0.1], armL: [0.15, 0, 0.18], foreL: [-0.5] };
  PO.tCall = { hips: [0, 0.2, 0], spine: [-0.05], chest: [-0.08, -0.1, 0], head: [-0.15, -0.1, 0], legL: [-0.2, 0, 0.2], shinL: [0.25], legR: [0.15, 0, -0.18], shinR: [0.2], armR: [-1.9, 0, -0.35], foreR: [-0.9], handR: [-0.4], armL: [0.1, 0, 0.2], foreL: [-0.45] };
  PO.tGuard = { root: [0, -0.1, 0], spine: [0.15], chest: [0.05], head: [-0.15], legL: [-0.4, 0, 0.3], shinL: [0.6], legR: [0.2, 0, -0.3], shinR: [0.5], armL: [-1.3, 0, -0.55], foreL: [-1.7], armR: [-1.3, 0, 0.55], foreR: [-1.7] };
  // stand: braços cruzados flutuando, socos, preparação
  PO.tStand = { spine: [-0.06], chest: [-0.08], head: [-0.12], armL: [-1.05, 0, -0.62], foreL: [-1.95], armR: [-1.05, 0, 0.62], foreR: [-1.95], legL: [-0.25, 0, 0.12], shinL: [0.45], footL: [0.5], legR: [0.08, 0, -0.1], shinR: [0.35], footR: [0.5] };
  PO.tWind = { hips: [0, -0.45, 0], spine: [0.1, -0.35], chest: [0, -0.45, 0], head: [-0.1, 0.5, 0], armR: [0.4, 0, -0.5], foreR: [-1.9], armL: [-1.3, 0, 0.3], foreL: [-1.6], legL: [-0.3, 0, 0.15], shinL: [0.5], legR: [0.2, 0, -0.15], shinR: [0.4] };
  PO.tGrab = { spine: [0.25], chest: [0.15], head: [-0.25], armL: [-1.45, 0, 0.15], foreL: [-0.35], handL: [-0.5], armR: [-1.45, 0, -0.15], foreR: [-0.35], handR: [-0.5], legL: [-0.5, 0, 0.15], shinL: [0.6], legR: [0.3, 0, -0.15], shinR: [0.4] };
  PO.tToss = { spine: [-0.2], chest: [-0.15], head: [-0.3], armL: [-2.6, 0, 0.3], foreL: [-0.3], armR: [-2.6, 0, -0.3], foreR: [-0.3], legL: [-0.2, 0, 0.2], shinL: [0.4], legR: [0.2, 0, -0.2], shinR: [0.3] };

  // ---------- voz: "CHOSEN!" ----------
  let voice;
  function pickVoice() {
    if (voice !== undefined || !window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return;
    voice = vs.find((v) => /^en/i.test(v.lang) && /male|david|mark|guy|daniel|george/i.test(v.name)) || vs.find((v) => /^en/i.test(v.lang)) || vs[0] || null;
  }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voice = undefined; pickVoice(); };
  let vT = 0;
  G.starSay = (txt, rate = 1.6, force) => {
    const s = window.speechSynthesis;
    if (!s || !G.SFX.on) return;
    const now = performance.now();
    if (!force && (s.speaking || now - vT < 220)) return; // a fala atrasa: o "blip" sintetizado cobre os outros socos
    try {
      if (force) s.cancel();
      vT = now; pickVoice();
      const u = new SpeechSynthesisUtterance(txt);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.rate = Math.min(10, rate); u.pitch = 0.75; u.volume = 1;
      s.speak(u);
    } catch (e) {}
  };
  // todo soco do stand: texto flutuante + blip de voz + fala
  let txtT = 0;
  function chosen(c, pt, o = {}) {
    const now = performance.now();
    if (o.big || now - txtT > 140) { txtT = now; FX.text(pt.clone().setY(pt.y + 0.5), 'CHOSEN!', 'chosen' + (o.big ? ' big' : '')); }
    G.SFX.play('chosen', o.v || 0.8);
    if (!o.mute) G.starSay(o.say || 'chosen!', o.rate || 1.5, o.force);
  }
  G.starChosen = chosen;

  // ---------- o stand (um boneco por lutador, reaproveitado) ----------
  const LOOKS = {
    a: { skin: 0x7b74d6, robe: 0x4a3f9c, trim: 0xc8242c, pants: 0x3b3282, hair: 0x15101f, style: 'stand' },
    b: { skin: 0x5c9ccc, robe: 0x2f5a86, trim: 0xe0b040, pants: 0x23405e, hair: 0x2a1f12, style: 'stand' },
  };
  function getStand(f) {
    if (f.stand) return f.stand;
    const alt = G.LOOK.star2 && f.rig.o === G.LOOK.star2;
    const rig = new G.Rig(LOOKS[alt ? 'b' : 'a']);
    const st = { rig, anim: new G.Animator(rig, 'stand'), act: null, a: -1, vis: false, pos: f.pos.clone(), yaw: f.yaw, lowS: null };
    rig.setVisible(false);
    G.scene.add(rig.root); G.scene.add(rig.fxGroup);
    f.stand = st;
    return st;
  }
  G.starStand = getStand;
  // prepara o stand antes da luta (o primeiro desenho de um boneco novo trava o PC sem placa de vídeo)
  G.starPrewarm = (f) => {
    if (!f || f.el !== 'star' || !G.renderer) return;
    const st = getStand(f);
    st.rig.root.position.set(0, -60, 0); st.rig.setVisible(true); st.rig.setFade(ALPHA);
    try { G.renderer.render(G.scene, G.camera); } catch (e) {}
    st.rig.setVisible(false);
  };
  G.starRemove = (f) => { if (f && f.stand) { G.scene.remove(f.stand.rig.root); G.scene.remove(f.stand.rig.fxGroup); f.stand = null; } };

  const L0 = { speed: 0, fx: 1, sx: 0, grounded: true, vy: 0, block: false, ax: 0, az: 0 };
  const WIND = new T.Vector3(0, 3, 0);
  const clipC = {};
  const clipOf = (key, keys, opt) => clipC[key] || (clipC[key] = G.makeClip(keys, Object.assign({ out: 0.15 }, opt)));
  const idleClip = () => clipOf('idle', [[0, 'tStand'], [1, 'tStand']], { loop: true });
  const rushClip = () => clipOf('rush', [[0, 'ePunchR'], [0.05, 'ePunchL', 'snap'], [0.1, 'ePunchR', 'snap']], { loop: true, noLock: true });

  // uma "ação" do stand: aparece, se posiciona, anima, dispara eventos e some
  class StandAct {
    constructor(o) {
      Object.assign(this, { dur: 0.6, alpha: ALPHA, spd: 16, interrupt: true, lift: 0.25, at: 'side', reach: 1.2 }, o);
      this.ev = (this.ev || []).slice().sort((a, b) => a[0] - b[0]); this.evi = 0; this.t = 0;
      const c = this.owner, st = (this.st = getStand(c));
      const fresh = !st.act || !st.vis;
      if (st.act && st.act !== this) { st.act.replaced = true; st.act.done = true; }
      st.act = this;
      if (fresh) { // aparece atrás do usuário
        st.pos.copy(c.pos).addScaledVector(c.fwdV, -0.55).addScaledVector(c.rightV, 0.45); st.pos.y = c.pos.y + this.lift; st.yaw = c.yaw;
        st.a = -1; st.vis = true; st.rig.setVisible(true); st.rig.resetChains();
        FX.glow(st.pos.clone().setY(st.pos.y + 1.1), low() ? 6 : 14, { color: this.col || COL, speed: 3, size: 0.35 });
        G.SFX.play('chi', 0.4);
      }
      st.anim.play(this.clip || idleClip(), { fade: fresh ? 0 : 0.06, speed: this.cspeed || 1 });
      if (this.onStart) this.onStart(this);
    }
    target(out) {
      const c = this.owner, o = c.opp;
      if (this.place) return this.place(this, out);
      if (this.at === 'side') return out.copy(c.pos).addScaledVector(c.fwdV, -0.45).addScaledVector(c.rightV, 0.7);
      if (this.at === 'back') return out.copy(c.pos).addScaledVector(c.fwdV, -0.8);
      // 'front': na direção do inimigo, até `reach`, parando um pouco antes dele
      const d = tv2.copy(o.pos).sub(c.pos).setY(0); const dist = d.length();
      if (dist > 0.01) d.multiplyScalar(1 / dist); else d.copy(c.fwdV);
      const r = Math.max(0.5, Math.min(this.reach, dist - (this.gapE != null ? this.gapE : 0.9)));
      return out.copy(c.pos).addScaledVector(d, r);
    }
    fist(side = 'R', out) { return this.st.rig.jointPos('hand' + side, out); }
    front(d = 0.9, y = 1.2) { const st = this.st; return st.pos.clone().add(G.fwd(st.yaw).multiplyScalar(d)).setY(st.pos.y - this.lift + y); }
    play(clip, speed) { this.st.anim.play(clip, { fade: 0.04, speed: speed || 1 }); }
    update(dt) {
      this.t += dt;
      const c = this.owner, st = this.st, rig = st.rig;
      if (this.done || st.act !== this) return false;
      if (!this.cut && (c.state === 'dead' || (this.interrupt && (c.state === 'hit' || c.state === 'down')))) { this.cut = true; this.dur = Math.min(this.dur, this.t + 0.18); }
      while (!this.cut && this.evi < this.ev.length && this.ev[this.evi][0] <= this.t) { const e = this.ev[this.evi++]; try { e[1](this); } catch (err) { console.error('erro no stand', err); } }
      if (this.tick && !this.cut) { try { this.tick(this, dt); } catch (err) { console.error('erro no stand', err); } }
      if (!this.manual) {
        const tg = this.target(tv); tg.y = (this.yAbs != null ? this.yAbs : c.pos.y + this.lift) + (this.yOff || 0);
        st.pos.lerp(tg, 1 - Math.exp(-this.spd * dt));
      }
      inArena(st.pos, 0.3);
      if (!this.manualYaw) { const o = c.opp; const want = Math.atan2(o.pos.x - st.pos.x, o.pos.z - st.pos.z); st.yaw += G.angDiff(st.yaw, want) * Math.min(1, dt * 14); }
      // aparece e some devagar
      const life = Math.max(0, Math.min(1, this.t / 0.12, (this.dur - this.t) / 0.2));
      const a = Math.round(this.alpha * life * 20) / 20;
      if (a !== st.a) { st.a = a; if (a <= 0.02) rig.root.visible = false; else { rig.root.visible = true; rig.setFade(a); } }
      if (st.lowS !== rig._low) { st.lowS = rig._low; rig.root.traverse((m) => { if (m.isMesh) m.castShadow = false; }); }
      rig.root.position.copy(st.pos); rig.root.rotation.y = st.yaw + st.anim.yawOff;
      st.anim.update(dt, L0);
      rig.secondary(dt, WIND);
      if ((this._pt = (this._pt || 0) - dt) <= 0) {
        this._pt = low() ? 0.14 : 0.05;
        FX.glow(rig.jointPos(G.pick(['handL', 'handR', 'chest', 'head', 'footL'])), 1, { color: this.col || COL, speed: 0.6, size: 0.3, alpha: 0.5 });
      }
      return this.t < this.dur;
    }
    cleanup() {
      const st = this.st;
      if (st.act === this) { st.act = null; st.vis = false; st.rig.setVisible(false); st.anim.stop(0); }
      if (this.onEnd) { try { this.onEnd(this); } catch (e) { console.error(e); } }
    }
  }
  G.StandAct = StandAct;
  const act = (c, o) => G.W.add(new StandAct(Object.assign({ owner: c }, o)));
  G.standAct = act;

  // soco do stand num ponto
  function strike(c, pt, p, from) {
    const o = c.opp;
    FX.flash(pt, COL, 0.6 + (p.heavy ? 0.6 : 0), 0.1);
    if (!low()) FX.glow(pt, 4, { color: GOLD, speed: 4, size: 0.25 });
    if (o.state === 'dead' || G.bodyDist(o, pt) > (p.rad || 1.0)) return false;
    const dir = tv3.copy(o.pos).sub(from || c.pos).setY(0).clone();
    return G.hit(o, { src: c, dmg: p.dmg || 20, kb: p.kb != null ? p.kb : 4, up: p.up || 0, heavy: p.heavy, stun: p.stun || 0.35, el: 'star', ub: p.ub, minor: p.minor, dir, pos: pt.clone() });
  }
  // punhos fantasmas (rajada de milhares de socos)
  function ghostFists(from, to, n) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: G.pick([COL, 0xd8c8ff, 0x8a7ae8]), transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
      const a = from.clone().add(new T.Vector3(G.rand(-0.45, 0.45), G.rand(-0.35, 0.4), G.rand(-0.45, 0.45)));
      const b = to.clone().add(new T.Vector3(G.rand(-0.5, 0.5), G.rand(-0.45, 0.5), G.rand(-0.5, 0.5)));
      m.scale.setScalar(0.11); m.position.copy(a);
      FX.temp(m, 0.11, (e, k) => { m.position.lerpVectors(a, b, G.E.out(k)); m.material.opacity = 0.6 * (1 - k * 0.6); m.scale.setScalar(0.1 + k * 0.05); });
    }
  }

  // ---------- SOCO / CHUTE do stand ----------
  // reach = até onde o stand avança na direção do inimigo; pose = golpe; t = quando bate
  A.standPunch = (c, p) => {
    const hitT = p.t || 0.14, dur = hitT + (p.after || 0.32), pose = p.pose || (p.hand === 'L' ? 'ePunchL' : 'ePunchR');
    const wind = p.wind || (p.kick ? 'aCrouch' : 'tWind');
    const n = p.n || 1, gap = p.gap || 0.16;
    const keys = [[0, 'tStand'], [hitT * 0.55, wind, 'out'], [hitT, pose, 'snap']];
    for (let i = 1; i < n; i++) keys.push([hitT + i * gap - gap * 0.5, i % 2 ? 'tWind' : wind, 'out'], [hitT + i * gap, i % 2 ? (pose === 'ePunchR' ? 'ePunchL' : 'ePunchR') : pose, 'snap']);
    keys.push([dur + (n - 1) * gap, 'tStand', 'sine']);
    const clip = clipOf('p_' + pose + wind + n + hitT + gap, keys);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([hitT + i * gap, (s) => {
      const pt = s.front(p.kick ? 1.05 : 0.95, p.y || (p.kick ? 1.0 : 1.25));
      const last = i === n - 1;
      const res = strike(c, pt, Object.assign({}, p, last ? {} : { dmg: p.dmg2 || p.dmg, kb: 1, up: 0, heavy: false }), s.st.pos);
      chosen(c, pt, { big: last && p.heavy });
      G.SFX.play(res && res !== 'block' ? (p.heavy && last ? 'heavy' : 'hit') : 'whoosh', 0.5);
      FX.streak(pt.clone(), G.fwd(s.st.yaw), 1.6, { speed: 8, life: 0.18, color: COL, w: 2 });
      if (p.crack && last) { FX.crack(pt.clone().setY(0), 2.2, 3); FX.dust(pt.clone().setY(0.1), 10, { spread: 1.4 }); FX.shake(0.25); }
    }]);
    act(c, { at: 'front', reach: p.reach || 2.2, dur: dur + (n - 1) * gap, clip, ev, spd: 22, lift: 0.15 });
  };

  // ---------- RAJADA de milhares de socos ----------
  A.standRush = (c, p) => {
    const dur = p.dur || 1.1, gap = p.gap || 0.055, reach = p.reach || 2.2;
    let acc = 0, k = 0;
    const finT = dur - 0.22;
    G.starSay(Array(Math.max(4, Math.round(dur * 7))).fill('chosen').join(' ') + '!', 2.4, true);
    const finClip = clipOf('rushFin', [[0, 'tWind'], [0.1, 'ePunchR', 'snap'], [0.3, 'tStand', 'sine']]);
    act(c, {
      at: p.follow ? 'chase' : 'front', reach, dur: dur + 0.2, clip: rushClip(), cspeed: 1.6, spd: p.follow ? 9 : 20, lift: 0.15, interrupt: !p.sa,
      place: p.follow ? (s, out) => { const o = c.opp; const d = tv2.copy(c.pos).sub(o.pos).setY(0).normalize(); return out.copy(o.pos).addScaledVector(d, 1.05); } : null,
      tick: (s, dt) => {
        if (s.t >= finT) return;
        acc -= dt;
        if (acc > 0) return;
        acc = gap; k++;
        const o = c.opp, from = s.front(0.4, 1.3), tgt = s.front(1.1, 1.25);
        ghostFists(from, tgt, low() ? 1 : 3);
        G.SFX.play('chosen', 0.45);
        if (k % 3 === 0) chosen(c, tgt, { mute: true, v: 0.5 });
        if (G.bodyDist(o, tgt) < (p.rad || 1.25)) {
          G.hit(o, { src: c, dmg: p.dmg || 3, kb: 0.4, up: o.grounded ? 0 : 0.6, stun: 0.3, minor: true, el: 'star', ub: p.ub, dir: tv3.copy(o.pos).sub(s.st.pos).setY(0).clone(), pos: tgt });
          if (k % 2 === 0) FX.flash(tgt, COL, 0.5, 0.07);
          if (o.state === 'hit') { o.vel.x *= 0.5; o.vel.z *= 0.5; } // fica preso na rajada
        }
      },
      ev: [[finT, (s) => {
        s.play(finClip);
        const pt = s.front(1.1, 1.2);
        strike(c, pt, { dmg: p.fin || 28, kb: p.finKb || 15, up: p.finUp || 5, heavy: true, rad: 1.3, ub: p.ub }, s.st.pos);
        chosen(c, pt, { big: true, say: 'CHOSEN!', rate: 1.1, force: true });
        FX.shake(0.5); G.SFX.play('heavy', 0.8);
        FX.ring(pt.clone(), 0.3, 2.4, 0.3, { vertical: G.fwd(s.st.yaw), color: COL });
      }]],
    });
  };

  // ---------- STAND LANÇADO contra o inimigo ----------
  A.standLaunch = (c, p) => {
    const o = c.opp, spd = p.spd || 24, range = p.range || 10;
    const dir = o.pos.clone().sub(c.pos).setY(0); if (dir.lengthSq() < 0.01) dir.copy(c.fwdV); dir.normalize();
    let hitDone = false, back = false, traveled = 0;
    const flyClip = clipOf('fly', [[0, 'tWind'], [0.08, 'sLunge', 'out'], [0.6, 'sLunge']]);
    const finClip = clipOf('flyHit', [[0, 'sLunge'], [0.06, 'ePunchR', 'snap'], [0.35, 'tStand', 'sine']]);
    act(c, {
      manual: true, dur: range / spd + 0.9, clip: flyClip, lift: 0.3, interrupt: false,
      onStart: (s) => { s.st.pos.copy(c.pos).addScaledVector(dir, 0.6); s.st.pos.y = c.pos.y + 0.3; G.SFX.play('whoosh', 0.8); },
      tick: (s, dt) => {
        const st = s.st;
        if (!hitDone && !back) {
          // corrige um pouco a mira no caminho
          const want = tv2.copy(o.pos).sub(st.pos).setY(0).normalize(); dir.lerp(want, Math.min(1, dt * 2.5)).normalize();
          st.pos.addScaledVector(dir, spd * dt); traveled += spd * dt;
          st.pos.y = c.pos.y + 0.35;
          if (Math.random() < 0.7) FX.streak(st.pos.clone().setY(st.pos.y + G.rand(0.6, 1.6)), dir.clone().multiplyScalar(-1), 2, { speed: 4, color: COL, life: 0.2 });
          const pt = st.pos.clone().addScaledVector(dir, 0.8).setY(st.pos.y + 1.0);
          for (const sd of G.W.solids) if (sd.owner !== c && sd.solid && G.solidHit(sd, pt, 0.3)) { sd.damage(p.dmg * 2 || 80, c); hitDone = true; s.play(finClip); chosen(c, pt); }
          if (!hitDone && G.bodyDist(o, pt) < 1.1 && o.state !== 'dead') {
            hitDone = true; s.play(finClip);
            const res = strike(c, pt, { dmg: p.dmg || 40, kb: p.kb || 13, up: p.up || 4, heavy: p.heavy, stun: 0.6, rad: 2, ub: p.ub }, st.pos);
            chosen(c, pt, { big: true });
            FX.shake(0.35);
            if (p.rush && res && res !== 'block' && res !== 'parry') { G.W.later(0.15, () => A.standRush(c, { dur: p.rush, dmg: 2.5, fin: p.rushFin || 22, follow: true })); s.dur = s.t + 0.15; }
          }
          if (traveled >= range && !hitDone) { back = true; }
          if (hitDone) { s.hitAt = s.t; }
        } else if (s.t - (s.hitAt || 0) > 0.3 || back) {
          back = true;
          const home = tv2.copy(c.pos).addScaledVector(c.rightV, 0.6).setY(c.pos.y + 0.3);
          st.pos.lerp(home, 1 - Math.exp(-7 * dt));
          if (st.pos.distanceTo(home) < 0.8 && s.dur - s.t > 0.2) s.dur = s.t + 0.2;
        }
        st.yaw = Math.atan2(dir.x, dir.z);
      }, manualYaw: true,
    });
  };

  // ---------- DEDO QUE ESTICA ----------
  const fingerG = new T.CylinderGeometry(0.035, 0.05, 1, 6); fingerG.translate(0, 0.5, 0); fingerG.rotateX(Math.PI / 2); fingerG.userData.keep = true;
  A.standFinger = (c, p) => {
    const range = p.range || 11, out = p.outT || 0.13;
    const clip = clipOf('finger', [[0, 'tStand'], [0.1, 'tWind', 'out'], [0.18, 'fBolt', 'snap'], [0.6, 'fBolt'], [0.8, 'tStand', 'sine']]);
    let mesh = null, hitDone = false, len = 0;
    act(c, {
      at: 'front', reach: 1.0, dur: 0.9, clip, lift: 0.15,
      ev: [[0.18, (s) => {
        mesh = new T.Mesh(fingerG, new T.MeshStandardMaterial({ color: s.st.rig.o.skin, transparent: true, opacity: 0.75, roughness: 0.4, emissive: COL, emissiveIntensity: 0.35 }));
        G.scene.add(mesh); G.SFX.play('zap', 0.5); chosen(c, s.front(1, 1.3), { say: 'chosen' });
      }]],
      tick: (s, dt) => {
        if (!mesh) return;
        const k = s.t - 0.18;
        const want = k < out ? range * G.E.out(k / out) : k < out + 0.15 ? range : range * Math.max(0, 1 - (k - out - 0.15) / 0.15);
        len = hitDone ? Math.min(len, want) : want;
        const h = s.fist('R', tv2), o = c.opp;
        const dir = tv3.copy(o.pos).setY(o.pos.y + 1.1).sub(h);
        if (!s.aim) s.aim = dir.clone().normalize(); // a direção fica fixa depois de lançado
        mesh.position.copy(h); mesh.lookAt(h.clone().add(s.aim)); mesh.scale.set(1, 1, Math.max(0.05, len));
        if (!hitDone && k < out + 0.1) {
          // ponto mais perto do corpo do inimigo ao longo do dedo
          const op = o.pos.clone().setY(o.pos.y + 1.0), rel = op.clone().sub(h), proj = G.clamp(rel.dot(s.aim), 0, len);
          const q = h.clone().addScaledVector(s.aim, proj);
          if (G.bodyDist(o, q) < 0.55 && o.state !== 'dead') {
            hitDone = true; len = proj;
            const res = G.hit(o, { src: c, dmg: p.dmg || 32, kb: p.kb || 6, up: p.up || 1, stun: p.stun || 0.5, heavy: p.heavy, el: 'star', ub: p.ub, dir: s.aim.clone(), pos: q });
            FX.flash(q, COL, 1, 0.12); chosen(c, q, { big: !!p.heavy });
            if (p.pull && res && res !== 'block' && res !== 'parry') { o.vel.addScaledVector(s.aim, -p.pull); }
          }
          for (const sd of G.W.solids) if (sd.owner !== c && sd.solid && G.solidHit(sd, h.clone().addScaledVector(s.aim, len), 0.1)) { sd.damage(p.dmg || 32, c); hitDone = true; }
        }
        if (len < 0.06 && k > out) { G.scene.remove(mesh); mesh.material.dispose(); mesh = null; }
      },
      onEnd: () => { if (mesh) { G.scene.remove(mesh); mesh.material.dispose(); mesh = null; } },
    });
  };

  // ---------- AGARRA e bate no chão (ou arremessa / puxa) ----------
  A.standGrab = (c, p) => {
    const o = c.opp, range = p.range || 4.2;
    const can = c.distOpp() < range && o.state !== 'dead' && !o.hidden && !(o.inv > 0) && o.pos.y < 2.5;
    const grabClip = clipOf('grab', [[0, 'tStand'], [0.1, 'tGrab', 'out'], [0.3, 'tGrab'], [0.55, 'eLiftHigh', 'io'], [0.75, 'eLiftHigh'], [0.85, 'eSlam', 'snap'], [1.2, 'tStand', 'sine']]);
    const missClip = clipOf('grabMiss', [[0, 'tStand'], [0.1, 'tGrab', 'out'], [0.35, 'tGrab'], [0.55, 'tStand', 'sine']]);
    if (!can) {
      act(c, { at: 'front', reach: range - 0.8, dur: 0.6, clip: missClip, spd: 20 });
      FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'errou', 'miss');
      return;
    }
    let held = false, done = false;
    const mode = p.mode || 'slam';
    const dur = mode === 'pull' ? 1.0 : mode === 'throw' ? 1.15 : 1.25;
    const clip = mode === 'slam' ? grabClip : clipOf('grab_' + mode, [[0, 'tStand'], [0.1, 'tGrab', 'out'], [0.3, 'tGrab'], [0.7, 'tGrab'], [0.82, mode === 'throw' ? 'eThrow' : 'ePunchR', 'snap'], [1.1, 'tStand', 'sine']], mode === 'throw' ? { spin: [[0.3, 0.8, 1]] } : {});
    act(c, {
      at: 'front', gapE: 0.75, reach: range, dur, clip, spd: 26, interrupt: false,
      place: (s, out) => {
        if (mode === 'pull' && held) return out.copy(c.pos).addScaledVector(G.fwd(c.yaw), 1.9);
        const d = tv2.copy(c.pos).sub(o.pos).setY(0); if (d.lengthSq() < 0.01) d.copy(c.fwdV).multiplyScalar(-1); d.normalize();
        return out.copy(o.pos).addScaledVector(d, 0.8);
      },
      ev: [[0.16, () => {
        if (o.state === 'dead' || o.inv > 0 || o.hidden) { done = true; return; }
        held = true; o.endMove(true); o.state = 'hit'; o.stun = 2; o.grabbed = true;
        o.anim.play(G.CLIPS.hitHeavy, { fade: 0.04 });
        G.SFX.play('block', 0.6); FX.text(o.pos.clone().setY(o.pos.y + 2.2), 'agarrado!', 'crit');
        G.hit(o, { src: c, dmg: p.grabDmg || 8, kb: 0, stun: 2, el: 'star', ub: true, minor: true });
      }], [mode === 'pull' ? 0.62 : 0.86, (s) => {
        if (!held) return;
        held = false; done = true; o.grabbed = false;
        const pt = o.pos.clone().setY(Math.max(0.3, o.pos.y + 0.8));
        if (mode === 'slam') {
          o.pos.y = 0.05;
          G.hit(o, { src: c, dmg: p.dmg || 55, kb: 2, up: 5, heavy: true, stun: 0.8, el: 'star', ub: true, dir: c.fwdV, pos: pt });
          FX.crack(o.pos, 3, 3.5); FX.dust(o.pos, 18, { spread: 2 }); FX.debris(o.pos.clone().setY(0.2), 6, { speed: 6 }); FX.shake(0.6); G.SFX.play('rumble');
          chosen(c, pt, { big: true, say: 'CHOSEN!', rate: 1.1, force: true });
        } else if (mode === 'throw') {
          const d = tv3.copy(o.pos).sub(c.pos).setY(0).normalize().clone();
          G.hit(o, { src: c, dmg: p.dmg || 40, kb: p.kb || 20, up: p.up || 8, heavy: true, el: 'star', ub: true, dir: d, pos: pt });
          chosen(c, pt, { big: true }); FX.shake(0.4);
        } else { // puxa e soca
          strike(c, s.front(0.9, 1.25), { dmg: p.dmg || 34, kb: 12, up: 3, heavy: true, rad: 1.6, ub: true }, s.st.pos);
          chosen(c, pt, { big: true });
        }
      }]],
      tick: (s, dt) => {
        if (!held) return;
        if (o.state === 'dead') { held = false; o.grabbed = false; return; }
        o.state = 'hit'; o.stun = Math.max(o.stun, 0.4); o.vel.set(0, 0, 0);
        const st = s.st, f = G.fwd(st.yaw);
        let y = c.pos.y + 0.2;
        if (mode === 'slam') y += 2.2 * G.E.out(G.clamp((s.t - 0.3) / 0.35, 0, 1));
        if (mode === 'throw') y += 1.2 * G.clamp((s.t - 0.2) / 0.3, 0, 1);
        const hold = tv2.copy(st.pos).addScaledVector(f, 0.85); hold.y = y;
        o.pos.lerp(hold, 1 - Math.exp(-25 * dt)); o.grounded = o.pos.y <= 0.01;
        o.rig.root.position.copy(o.pos);
      },
      onEnd: () => { if (held) { o.grabbed = false; if (o.state === 'hit') o.stun = 0.2; } },
    });
  };

  // ---------- STAND ARREMESSA O PRÓPRIO USUÁRIO (desvio) ----------
  // to: side | back | up | over (por cima do inimigo) | fwd (para perto do inimigo)
  A.standToss = (c, p) => {
    const o = c.opp, to = p.to || 'side';
    let hv = new T.Vector3(), vy = p.vy || 8, Tt = p.T || 0.55;
    const away = c.pos.clone().sub(o.pos).setY(0); if (away.lengthSq() < 0.01) away.copy(c.fwdV).multiplyScalar(-1); away.normalize();
    if (to === 'side') hv.copy(c.rightV).multiplyScalar((p.dir || (Math.random() < 0.5 ? 1 : -1)) * (p.f || 13));
    else if (to === 'back') hv.copy(away).multiplyScalar(p.f || 15);
    else if (to === 'up') { hv.copy(away).multiplyScalar(p.f || 2); vy = p.vy || 16; Tt = 0.9; }
    else { // over / fwd: calcula o voo até o ponto
      const tgt = to === 'over' ? o.pos.clone().addScaledVector(away, -(p.past || 2.2)) : o.pos.clone().addScaledVector(away, p.stop || 1.6);
      inArena(tgt, 1);
      Tt = p.T || (to === 'over' ? 0.8 : 0.45);
      hv.copy(tgt).sub(c.pos).setY(0).multiplyScalar(1 / Tt);
      vy = 0.5 * 27 * Tt - c.pos.y / Tt;
    }
    c.vel.set(0, vy, 0); c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.03);
    c.dash = { vel: hv, t: Tt };
    c.inv = Math.max(c.inv, p.inv != null ? p.inv : 0.45);
    if (p.float) c.addBuff('float', p.float);
    if (to === 'over') c.onLand = (f) => { A.face(f); };
    // o stand aparece atrás e empurra
    const clip = clipOf('toss', [[0, 'tGrab'], [0.08, 'tToss', 'snap'], [0.5, 'tToss'], [0.7, 'tStand', 'sine']]);
    const at = c.pos.clone().sub(hv.clone().setY(0).normalize().multiplyScalar(0.7));
    act(c, { manual: true, dur: 0.65, clip, interrupt: false, onStart: (s) => { s.st.pos.copy(at).setY(c.pos.y + 0.1); s.st.yaw = Math.atan2(hv.x, hv.z); }, manualYaw: true });
    FX.glow(c.pos.clone().setY(c.pos.y + 0.9), low() ? 6 : 14, { color: COL, speed: 4 });
    FX.ring(c.pos.clone().setY(0.1), 0.3, 2.2, 0.35, { color: COL });
    G.SFX.play('whoosh', 0.8);
    if (p.say) G.starSay(p.say, 1.4);
  };

  // ---------- DEFESA TOTAL: o stand rebate tudo do inimigo dentro do raio ----------
  // projéteis voltam para o dono; ondas, áreas, nuvens, anéis, clones e muros somem; nenhum golpe do inimigo acerta o usuário.
  G.starErase = (c, center, r, reflect, projOnly) => {
    const o = c.opp; let n = 0;
    for (const e of G.W.ents) {
      if (e.dead || e.owner !== o) continue;
      if (projOnly && !(e instanceof G.Proj)) continue;
      const p = e.pos || e.c; if (!p) continue;
      let d = Math.hypot(p.x - center.x, p.z - center.z);
      if (e instanceof G.Ring) d = Math.abs(d - (e.r0 + e.spd * e.t)); // frente da onda de choque
      const er = (e instanceof G.Area || (G.SmokeCloud && e instanceof G.SmokeCloud)) ? (e.r || 0) : 0;
      if (d > r + er) continue;
      n++;
      const fx = (p.y != null ? tv.set(p.x, Math.max(0.5, p.y || 0), p.z) : tv.set(p.x, 1, p.z)).clone();
      if (e instanceof G.Proj && e.phase === 'fly' && reflect) {
        if (e._starRef) continue;
        e._starRef = true; e.owner = c; e.home = 0; e.hitSet.clear(); e.dmg *= 0.7; e.ignore = null;
        const back = tv2.copy(o.pos).setY(o.pos.y + 1).sub(e.pos).normalize().multiplyScalar(Math.max(18, e.vel.length() * 1.1));
        e.vel.copy(back);
        FX.ring(e.pos.clone(), 0.2, 1.2, 0.25, { vertical: back, color: COL });
      } else if (e.shatter) e.shatter();
      else if (e.die) e.die();
      else { if (e.poof) e.poof(); e.dead = true; }
      FX.flash(fx, COL, 1, 0.12); FX.glow(fx, low() ? 4 : 10, { color: GOLD, speed: 5, size: 0.3 });
      chosen(c, fx, { v: 0.6 });
    }
    return n;
  };
  G.starDeflect = (tgt, o) => { // golpe bloqueado pela defesa do stand
    const now = performance.now();
    if (now - (tgt._dfT || 0) < 160) return;
    tgt._dfT = now;
    const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.2)).clone();
    FX.text(hp, 'rebatido!', 'parry'); FX.flash(hp, COL, 1.2, 0.15); G.SFX.play('block', 0.7);
    if (tgt.stand && tgt.stand.vis) chosen(tgt, hp, { v: 0.6 });
  };
  A.standGuard = (c, p) => {
    const t = p.t || 2.5, r = p.r || 3.4;
    const dome = new T.Mesh(bigSphG, new T.MeshBasicMaterial({ color: COL, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    G.scene.add(dome);
    let acc = 0;
    const only = !!p.projOnly; // só pega projéteis (os outros golpes ainda acertam)
    c.addBuff(only ? 'starCatch' : 'starGuard', t, {
      t0: t,
      tick: (f, dt, b) => {
        const life = Math.min(1, (b.t0 - b.t) * 6, b.t * 4);
        dome.position.copy(f.pos).setY(f.pos.y + 0.4); dome.scale.setScalar(r); dome.material.opacity = 0.09 * life;
        G.starErase(f, f.pos, r, true, only);
        if (f.stand && f.stand.vis) G.starErase(f, f.stand.pos, 1.6, true, only);
        acc -= dt;
        if (acc <= 0) { acc = low() ? 0.12 : 0.05; const a = Math.random() * 6.283; FX.glow(tv.set(f.pos.x + Math.cos(a) * r * 0.95, G.rand(0.2, 2.2), f.pos.z + Math.sin(a) * r * 0.95), 1, { color: COL, speed: 0.5, size: 0.4, alpha: 0.5 }); }
      },
      end: () => { G.scene.remove(dome); dome.material.dispose(); },
    });
    // o stand fica na frente socando tudo que chega
    act(c, {
      at: 'front', reach: 1.1, dur: t, clip: rushClip(), cspeed: 1.2, lift: 0.2, interrupt: false,
      tick: (s, dt) => { if ((s._b = (s._b || 0) - dt) <= 0) { s._b = 0.09; ghostFists(s.front(0.3, 1.3), s.front(1.3, 1.3), low() ? 1 : 2); G.SFX.play('chosen', 0.3); } },
    });
    G.starSay('chosen chosen chosen chosen chosen!', 2.2, true);
    FX.ring(c.pos.clone().setY(0.1), 0.5, r, 0.4, { color: COL });
    G.SFX.play('parry', 0.6);
  };

  // ---------- CONTRA-ATAQUE: o próximo golpe é anulado e o stand revida ----------
  A.standCounter = (c, p) => {
    c.addBuff('starCounter', p.t || 0.9, { fin: p.fin || 30, dur: p.dur || 0.6 });
    act(c, { at: 'front', reach: 0.8, dur: p.t || 0.9, clip: clipOf('counterIdle', [[0, 'tStand'], [0.15, 'eCrossGuard', 'out'], [2, 'eCrossGuard']]), lift: 0.15 });
    FX.glow(c.pos.clone().setY(1.2), 10, { color: GOLD, speed: 2 });
  };
  G.starCounter = (tgt, o) => {
    const b = tgt.buffs.starCounter; if (!b) return false;
    delete tgt.buffs.starCounter;
    const hp = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.2)).clone();
    FX.text(hp, 'CONTRA!', 'parry'); G.SFX.play('parry'); FX.slowmo(0.3, 0.3);
    tgt.inv = Math.max(tgt.inv, 0.3);
    A.standRush(tgt, { dur: b.dur, dmg: 3, fin: b.fin, follow: true });
    return true;
  };

  // ---------- MURO: o stand sobe, junta força e soca o chão; ↑ segurado faz o stand socar o muro para frente ----------
  function pushWall(s) {
    const c = s.owner;
    if (s.dead || s.vel) return;
    const d = tv2.copy(s.pos).sub(c.pos).setY(0).normalize();
    s.vel = d.clone().multiplyScalar(18); s.pushDmg = s.pushDmg || 70; s.pushKb = 16; s.life = Math.max(s.life, s.t + 2.5);
    G.SFX.play('rumble'); FX.dust(s.pos, 10, { spread: 1.5 });
    standHitsWall(s);
  }
  function standHitsWall(s) {
    const c = s.owner;
    const clip = clipOf('wallPunch', [[0, 'tWind'], [0.08, 'ePunchR', 'snap'], [0.45, 'tStand', 'sine']]);
    const back = tv3.copy(c.pos).sub(s.pos).setY(0).normalize().clone();
    act(c, {
      manual: true, dur: 0.55, clip, interrupt: false, manualYaw: true,
      onStart: (a) => { a.st.pos.copy(s.pos).addScaledVector(back, 1.2).setY(0.2); a.st.yaw = Math.atan2(-back.x, -back.z); },
      ev: [[0.08, (a) => { const pt = s.pos.clone().addScaledVector(back, 0.4).setY(1.3); FX.flash(pt, COL, 1.4, 0.15); FX.debris(pt, 5, { speed: 6 }); FX.shake(0.4); chosen(c, pt, { big: true, say: 'CHOSEN!', rate: 1.1, force: true }); }]],
    });
  }
  A.standWall = (c, p) => {
    const rise = p.rise || 0.55;
    const clip = clipOf('wallMake', [[0, 'tStand'], [0.2, 'eHammerUp', 'io'], [rise, 'eHammerUp'], [rise + 0.12, 'ePalmGround', 'snap'], [rise + 0.5, 'ePalmGround'], [rise + 0.75, 'tStand', 'sine']]);
    act(c, {
      at: 'front', reach: 1.3, dur: rise + 0.8, clip, interrupt: false, spd: 10,
      yOff: 0, tick: (s, dt) => {
        // sobe juntando força e desce de uma vez para o soco no chão
        s.yOff = s.t < rise ? 1.2 * G.E.out(Math.min(1, s.t / rise)) : Math.max(0, 1.2 - (s.t - rise) * 14);
        if (s.t < rise && (s._g = (s._g || 0) - dt) <= 0) { s._g = 0.05; const h = s.fist(Math.random() < 0.5 ? 'L' : 'R', tv2); FX.glow(h, 2, { color: GOLD, speed: 1.5, size: 0.35 }); FX.swirl(s.st.pos.clone().setY(s.st.pos.y), 0.7, 2, low() ? 1 : 3, { w: 10, up: 1, size: 0.25, color: COL, alpha: 0.5 }); }
      },
      ev: [[0.05, () => G.SFX.play('chi', 0.6)], [rise + 0.12, (s) => {
        const sw = A.wall(c, Object.assign({ dist: p.dist || 2.4, w: p.w || 3.2, h: p.h || 2.6, th: 0.6, hp: p.hp || 220, life: p.life || 6, color: 0x7a6a8e }));
        const pt = s.st.pos.clone().setY(0.1);
        FX.crack(pt, 3.2, 4); FX.ring(pt.clone().setY(0.1), 0.4, 4, 0.4, { color: COL }); FX.shake(0.55); G.SFX.play('heavy');
        chosen(c, pt.clone().setY(1), { big: true, say: 'CHOSEN!', rate: 1.1, force: true });
        if (sw) {
          sw.pushR = p.pushR || 6; sw.pushDmg = p.pushDmg || 70; sw.onPush = (w) => standHitsWall(w);
          // a IA (que não segura setas) empurra sozinha quando o inimigo está do outro lado
          if (!(c.isP || c.remote || c.pad)) G.W.later(0.9, () => { const o = c.opp; if (!sw.dead && !sw.vel && c.pos.distanceTo(sw.pos) < sw.pushR && o.pos.distanceTo(c.pos) > sw.pos.distanceTo(c.pos)) pushWall(sw); }, c);
        }
      }]],
    });
  };

  // ---------- PETELECO: o stand atira uma pedrinha com o dedo ----------
  const pebG = new T.IcosahedronGeometry(1, 0); pebG.userData.keep = true;
  A.standFlick = (c, p) => {
    const n = p.n || 1, gap = p.gap || 0.12;
    const clip = clipOf('flick', [[0, 'tStand'], [0.08, 'tWind', 'out'], [0.16, 'fBolt', 'snap'], [0.24, 'tWind', 'out'], [0.32, 'fBolt', 'snap'], [0.5, 'tStand', 'sine']]);
    const ev = [];
    for (let i = 0; i < n; i++) ev.push([0.16 + i * gap, (s) => {
      const m = new T.Mesh(pebG, FX.rockMat(0x8a8090)); m.scale.setScalar(p.size || 0.09); m.castShadow = true;
      const start = s.fist('R', new T.Vector3());
      const pr = new G.Proj({ mesh: m, owner: c, el: 'star', phase: 'fly', pos: start, spd: p.spd || 46, dmg: p.dmg || 22, kb: p.kb || 4, up: 1, r: 0.18, life: 1.5, lead: 0.1, stun: 0.35, spinV: new T.Vector3(30, 20, 10) });
      pr.trail = (q) => { if (Math.random() < 0.7) FX.glow(q.pos, 1, { color: COL, speed: 0.2, size: 0.18 }); };
      pr.onDie = (q) => { FX.debris(q.pos, 2, { speed: 4, size: 0.4 }); FX.flash(q.pos, COL, 0.5, 0.08); };
      pr.launch(); G.W.add(pr);
      G.SFX.play('whoosh', 0.4); chosen(c, start, { mute: i > 0 });
    }]);
    act(c, { at: 'side', dur: 0.4 + n * gap + 0.2, clip: n > 2 ? clipOf('flickN', [[0, 'tWind'], [0.06, 'fBolt', 'snap'], [0.12, 'tWind', 'snap']], { loop: true }) : clip, ev });
  };

  // ---------- SOCO NO CHÃO: onda de choque em volta do stand ----------
  A.standQuake = (c, p) => {
    const clip = clipOf('quake', [[0, 'tStand'], [0.15, 'eHammerUp', 'io'], [0.32, 'eSlam', 'snap'], [0.7, 'tStand', 'sine']]);
    act(c, {
      at: 'front', reach: p.reach || 2.2, dur: 0.8, clip, spd: 14,
      ev: [[0.32, (s) => {
        const pos = s.st.pos.clone().addScaledVector(G.fwd(s.st.yaw), 0.7).setY(0);
        G.W.add(new G.Ring({ owner: c, c: pos, r0: 0.4, r1: p.r || 5, spd: 14, w: 0.9, dmg: p.dmg || 26, kb: p.kb || 5, up: p.up || 8, el: 'star', heavy: p.heavy }));
        FX.ring(pos.clone().setY(0.12), 0.4, p.r || 5, (p.r || 5) / 14, { color: COL, alpha: 0.7 });
        FX.crack(pos, 2.5, 3); FX.dust(pos, 16, { spread: 2 }); FX.shake(0.45); G.SFX.play('rumble');
        chosen(c, pos.clone().setY(1), { big: true });
      }]],
    });
  };

  // ---------- OLHAR PARALISANTE ----------
  A.starStare = (c, p) => {
    const o = c.opp;
    if (c.distOpp() > (p.range || 7) || o.inv > 0 || o.hidden || o.state === 'dead') { FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'errou', 'miss'); return; }
    const hp = o.rig.jointPos('head');
    FX.ring(o.pos.clone().setY(0.1), 0.2, 1.8, 0.5, { color: COL }); FX.glow(hp, 10, { color: COL, speed: 2 }); G.SFX.play('parry', 0.5);
    if (o.state === 'block') { o.slowT = Math.max(o.slowT, (p.slow || 2) * 0.5); FX.text(hp, 'lento', 'miss'); return; }
    o.rootT = Math.max(o.rootT, p.root || 1); o.slowT = Math.max(o.slowT, p.slow || 2);
    FX.text(hp, 'paralisado!', 'crit');
  };

  // ---------- presença do stand (buffs com o stand visível) ----------
  A.standPose = (c, p) => {
    act(c, { at: p.at || 'side', dur: p.dur || 1.0, clip: p.pose ? clipOf('pose' + p.pose, [[0, 'tStand'], [0.2, p.pose, 'io'], [5, p.pose]]) : null, lift: 0.3 });
  };

  // ---------- ESTRELA CADENTE: o stand cai do alto socando o chão em cima do inimigo ----------
  A.standMeteor = (c, p) => {
    const o = c.opp, tgt = o.pos.clone().setY(0);
    FX.marker(tgt, 2.4, 0.55, 0x3a1a6a);
    const clip = clipOf('meteor', [[0, 'eHammerUp'], [0.45, 'eHammerUp'], [0.6, 'eSlam', 'snap'], [1.0, 'tStand', 'sine']]);
    act(c, {
      manual: true, dur: 1.05, clip, interrupt: false,
      onStart: (s) => { s.st.pos.copy(tgt).setY(7); },
      tick: (s, dt) => {
        const st = s.st;
        if (s.t < 0.45) { st.pos.x += (o.pos.x - st.pos.x) * Math.min(1, dt * 3); st.pos.z += (o.pos.z - st.pos.z) * Math.min(1, dt * 3); st.pos.y = 7 - s.t * 2; }
        else if (s.t < 0.6) st.pos.y = Math.max(0, st.pos.y - dt * 45);
        if (s.t < 0.6 && Math.random() < 0.8) FX.streak(st.pos.clone().setY(st.pos.y + 1.5), new T.Vector3(0, 1, 0), 2.5, { speed: 6, color: COL, life: 0.2 });
      },
      ev: [[0.6, (s) => {
        const pos = s.st.pos.clone().setY(0);
        G.W.add(new G.Ring({ owner: c, c: pos, r0: 0.3, r1: p.r || 4.5, spd: 18, w: 1.2, dmg: p.ringDmg || 30, kb: 8, up: 8, el: 'star', heavy: true }));
        strike(c, pos.clone().setY(0.9), { dmg: p.dmg || 60, kb: 6, up: 9, heavy: true, rad: 1.9, ub: true }, pos.clone().addScaledVector(c.fwdV, -1));
        FX.ring(pos.clone().setY(0.12), 0.4, p.r || 4.5, 0.3, { color: COL, alpha: 0.8 }); FX.crack(pos, 4, 4); FX.dust(pos, 26, { spread: 3 }); FX.debris(pos.clone().setY(0.3), 10, { speed: 8 });
        FX.flash(pos.clone().setY(1), COL, 4, 0.25); FX.shake(0.9); G.SFX.play('boom');
        chosen(c, pos.clone().setY(1.5), { big: true, say: 'CHOSEN!', rate: 1, force: true });
      }]],
      manualYaw: true,
    });
  };

  // ---------- PARADA DO TEMPO (suprema) ----------
  // o inimigo e tudo dele congela; golpes dados nele ficam guardados e caem todos quando o tempo volta.
  let sph = null, sph2 = null;
  function tsVisual(on) {
    document.body.classList.toggle('tstop', !!on && !G.noTime);
  }
  G.TSclear = () => {
    if (!G.TS) return;
    G.TS = null; tsVisual(false);
    if (sph) { G.scene.remove(sph); G.scene.remove(sph2); }
  };
  A.timeStop = (c, p) => {
    if (G.TS) return;
    const o = c.opp;
    G.TS = { owner: c, frozen: null, t: p.t || 3.2, q: [], rt: 0, tick: 0, n: 0, rush: p.rush, center: c.pos.clone().setY(1) };
    if (!sph) {
      sph = new T.Mesh(bigSphG, new T.MeshBasicMaterial({ color: 0x9a5cff, transparent: true, opacity: 0.35, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending }));
      sph2 = new T.Mesh(bigSphG, new T.MeshBasicMaterial({ color: 0xe0c8ff, transparent: true, opacity: 0.25, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending }));
      sph.renderOrder = 5; sph2.renderOrder = 5;
    }
    sph.scale.setScalar(0.1); sph2.scale.setScalar(0.1); sph.position.copy(G.TS.center); sph2.position.copy(G.TS.center);
    if (!G.noTime) { G.scene.add(sph); G.scene.add(sph2); }
    G.SFX.play('tstop');
    G.starSay('Time... stop!', 0.9, true);
    FX.screen('rgba(130,60,230,.85)', 1.2);
    act(c, { at: 'side', dur: 1.2, clip: clipOf('tsPose', [[0, 'tStand'], [0.25, 'aArmsOut', 'io'], [2, 'aArmsOut']]), lift: 0.4, interrupt: false });
  };
  // quem congela: no 1x1 o oponente; na campanha TODOS os inimigos vivos do dono
  function tsFoes(c) {
    const alive = (f) => f && f.state !== 'dead' && !f.dummyOff;
    if (G.coop && G.Coop && G.Coop.foes) {
      if (c.coopPl) return G.Coop.foes.filter(alive);
      if (c.foe) return [G.P1, G.P2].filter((p) => alive(p) && p.coopPl);
    }
    return alive(c.opp) ? [c.opp] : [];
  }
  G.TSstore = (tgt, o) => {
    const TS = G.TS;
    const h = Object.assign({}, o, { _ts: true, _tgt: tgt, dir: o.dir ? o.dir.clone() : null, pos: o.pos ? o.pos.clone() : null, ub: true, minor: false });
    h.dmg = (h.dmg || 0) * 0.85;
    const mine = TS.q.filter((x) => x._tgt === tgt);
    if (mine.length < 16 && TS.q.length < 48) TS.q.push(h);
    else if (mine.length) { const last = mine[mine.length - 1]; last.dmg += h.dmg * 0.5; }
    const hp = h.pos || tgt.pos.clone().setY(tgt.pos.y + 1.1);
    if (!G.noTime) FX.flash(hp, 0xd8b8ff, 0.5, 0.2);
    G.SFX.play('tick', 0.5);
    TS.n++;
    if (TS.n % 2 === 1) FX.text(hp, '×' + TS.q.filter((x) => x._tgt === tgt).length, 'chosen');
  };
  // chamado pelo laço principal (dt do jogo: pausa e câmera lenta valem)
  G.TSupdate = (dt) => {
    const TS = G.TS; if (!TS) return;
    const c = TS.owner, o = c.opp;
    TS.rt += dt;
    // esfera: cresce rápido, depois encolhe rápido (câmera lenta no começo)
    const k = TS.rt;
    if (sph && k < 1.1) {
      const s = k < 0.5 ? 40 * G.E.out(k / 0.5) : 40 * Math.max(0, 1 - G.E.in((k - 0.5) / 0.6));
      sph.scale.setScalar(Math.max(0.05, s)); sph2.scale.setScalar(Math.max(0.05, s * 0.97));
      sph.material.opacity = 0.4 * (k < 0.5 ? 1 : 1 - (k - 0.5) / 0.6); sph2.material.opacity = 0.22 * (k < 0.5 ? 1 : 1 - (k - 0.5) / 0.6);
    } else if (sph && sph.parent) { G.scene.remove(sph); G.scene.remove(sph2); }
    if (!TS.frozen && k >= 0.35) {
      const list = tsFoes(c);
      if (c.state === 'dead' || !list.length) { G.TSclear(); return; }
      TS.frozen = list.includes(o) ? o : list[0]; TS.set = new Set(list); tsVisual(true);
      for (const f of list) { f.inp.mx = f.inp.mz = 0; f.inp.cast = -1; f.inp.atk = false; }
      FX.text(TS.frozen.pos.clone().setY(TS.frozen.pos.y + 2.4), list.length > 1 ? 'TEMPO PARADO ×' + list.length : 'TEMPO PARADO', 'crit');
      if (TS.rush) G.W.later(0.15, () => { if (G.TS && G.TS.frozen) { const o = c.opp && G.tsFrozen(c.opp) ? c.opp : G.TS.frozen; c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z); A.standRush(c, { dur: TS.rush, dmg: 3, fin: 30, follow: true, sa: true, ub: true }); } }, c);
    }
    if (!TS.frozen) return;
    TS.t -= dt;
    TS.tick -= dt;
    if (TS.tick <= 0) { TS.tick = 0.5; TS.tk = !TS.tk; G.SFX.play(TS.tk ? 'tick' : 'tock', 0.8); }
    if (TS.t <= 0 || c.state === 'dead') {
      // o tempo volta: todos os golpes guardados caem de uma vez
      const q = TS.q.slice();
      G.TSclear();
      G.SFX.play('tresume');
      FX.screen('rgba(200,170,255,.6)', 0.5);
      // cada congelado recebe de uma vez os golpes que levou
      const byT = new Map();
      for (const h of q) { const t = h._tgt || o; if (!byT.has(t)) byT.set(t, []); byT.get(t).push(h); }
      for (const [t, hs] of byT) {
        if (t.state === 'dead') continue;
        t.inv = 0;
        FX.text(t.pos.clone().setY(t.pos.y + 2.6), hs.length + ' golpes!', 'crit');
        hs.forEach((h, i) => G.W.later(i * 0.045, () => { if (t.state !== 'dead') { if (i < hs.length - 1) { h.heavy = false; h.kb = Math.min(h.kb || 0, 2); h.up = 0; } G.hit(t, h); } }));
      }
    }
  };
})();
