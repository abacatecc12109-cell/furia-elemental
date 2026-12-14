// TERRA — AREIA VIVA e POEIRA (e76–e88) + clima TEMPESTADE DESÉRTICA.
// Logia de areia ativável (fraca à água), golpes de homem-areia, clima global estilo "tempo de batalha"
// e técnicas de poeira (desintegração / leveza / peso / véu / cisão). Nomes e visual próprios.
// Modo leve (G.Q.low): menos partículas, sem cortina interna da tempestade, malhas com menos segmentos.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH, TF = G.TF;
  if (!TF) { console.warn('terra-areia: terra-forja não carregou'); return; }
  const { TX, ent, strike, alive, foes, dirTo, ok, inArena, keep, sstep, flatD } = TF;
  const S = 'eStance';
  const low = () => !!(G.Q && G.Q.low);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const SAND = 0xd6b277, DUST = 0xc9c6bd;
  const logia = (c) => !!(c && c.buffs && c.buffs.sandLogia);
  const sandMat = (o = {}) => new T.MeshStandardMaterial(Object.assign({ color: SAND, map: TX.sand, roughness: 1, transparent: true, opacity: 1 }, o));
  const isWater = (o) => !!o && (o.el === 'water' || o.wet || o.rain);

  // ======================================================================
  // CLIMA: TEMPESTADE DESÉRTICA (um clima por vez; o mais novo substitui)
  // +25% no dano de Terra, Terra recebe -15%, os outros perdem 1% da vida por segundo, ressecamento dura 1,5x.
  // Chuva (golpes de chuva/tempestade do estilo Clima) assenta a areia e encerra.
  // ======================================================================
  const Clima = (G.Clima = { cur: null });
  Clima.is = (k) => !!Clima.cur && Clima.cur.kind === k && !Clima.cur.ending;
  const OCRE = new T.Color(0xc8955a), OCRE_SKY = new T.Color(0xd9a566), SUN = new T.Color(0xffb067);

  // textura da cortina: faixas horizontais de areia que somem para cima (alpha)
  const curtainTex = (() => {
    const W = 128, H = 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = y / H, u = x / W;
      const streak = 0.55 + 0.45 * Math.sin((u * 6 + Math.sin(v * 9 + u * 6.28 * 2) * 0.25) * 6.2832) * Math.sin(v * 23 + u * 4);
      const n = FX.fbm ? FX.fbm(u * 8, v * 4, 0, 7, 3) : Math.random();
      const a = G.clamp((0.35 + streak * 0.4 + n * 0.5) * Math.pow(v, 0.7) * (1 - Math.pow(v, 6) * 0.3), 0, 1);
      const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * a; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv); t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.flipY = false;
    return t;
  })();

  function hud() {
    let el = document.getElementById('climaBadge');
    if (!el) {
      el = document.createElement('div'); el.id = 'climaBadge';
      el.style.cssText = 'position:fixed;top:74px;left:50%;transform:translate(-50%,-12px);opacity:0;transition:opacity .45s,transform .45s;pointer-events:none;z-index:40;' +
        'padding:6px 16px 8px;border-radius:12px;background:linear-gradient(180deg,rgba(120,72,28,.82),rgba(70,40,14,.86));border:1px solid rgba(255,206,130,.55);' +
        'box-shadow:0 4px 18px rgba(60,30,0,.35),inset 0 1px 0 rgba(255,230,180,.25);font:600 13px/1.2 system-ui,sans-serif;color:#ffe7bf;letter-spacing:.08em;text-align:center;min-width:210px;text-shadow:0 1px 2px rgba(0,0,0,.5)';
      el.innerHTML = '<div style="display:flex;gap:8px;align-items:center;justify-content:center"><span style="font-size:16px">🌪</span><span>TEMPESTADE DESÉRTICA</span></div>' +
        '<div style="margin-top:5px;height:4px;border-radius:3px;background:rgba(0,0,0,.35);overflow:hidden"><div id="climaBar" style="height:100%;width:100%;background:linear-gradient(90deg,#ffcf7a,#f08a2c);border-radius:3px"></div></div>' +
        '<div id="climaSub" style="margin-top:4px;font-weight:500;font-size:11px;letter-spacing:.02em;color:#f6d6a2;opacity:.9">Terra +25% · outros perdem vida</div>';
      document.body.appendChild(el);
    }
    return el;
  }
  function hudShow(v) { const el = hud(); el.style.opacity = v ? '1' : '0'; el.style.transform = v ? 'translate(-50%,0)' : 'translate(-50%,-12px)'; }

  function findLights() {
    let hemi = null, sun = null;
    G.scene.traverse((o) => { if (o.isHemisphereLight && !hemi) hemi = o; else if (o.isDirectionalLight && !sun) sun = o; });
    return { hemi, sun };
  }

  Clima.set = (kind, dur, owner) => {
    if (Clima.cur) Clima.clear();
    const sc = G.scene, L = findLights();
    const cur = (Clima.cur = { kind, t: 0, dur, owner, k: 0, ending: false, chip: 0, gust: 1.5, wind: Math.random() * 6.28, fx: 0, L, meshes: [] });
    cur.orig = {
      fog: sc.fog ? { c: sc.fog.color.clone(), near: sc.fog.near, far: sc.fog.far } : null,
      bg: sc.background && sc.background.isColor ? sc.background.clone() : null,
      hemi: L.hemi ? { c: L.hemi.color.clone(), g: L.hemi.groundColor.clone(), i: L.hemi.intensity } : null,
      sun: L.sun ? { c: L.sun.color.clone(), i: L.sun.intensity } : null,
    };
    // cortinas de areia: cilindros abertos girando em volta da arena
    const R = G.ARENA_R || 20;
    const mk = (r, h, op, rep, spd) => {
      const tex = curtainTex.clone(); tex.needsUpdate = true; tex.repeat.set(rep, 1);
      const m = new T.Mesh(new T.CylinderGeometry(r, r * 1.05, h, low() ? 24 : 48, 1, true),
        new T.MeshBasicMaterial({ color: 0xd2a062, alphaMap: tex, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false }));
      m.position.y = h / 2 - 0.3; m.userData = { op, spd, tex }; m.renderOrder = 5; sc.add(m); cur.meshes.push(m); return m;
    };
    mk(R + 6, 22, 0.75, 5, 0.05);
    if (!low()) mk(R * 0.62, 10, 0.32, 4, -0.09);
    hudShow(true);
    G.SFX.play('wind', 1); G.SFX.play('rumble', 0.6); FX.shake(0.35);
    FX.screen('rgba(210,150,80,.45)', 0.8);
    if (owner) FX.text(owner.pos.clone().setY(owner.pos.y + 2.6), 'TEMPESTADE DESÉRTICA', 'earth big');
  };
  Clima.end = (why) => {
    const c = Clima.cur; if (!c || c.ending) return;
    c.ending = true; hudShow(false);
    if (why) { const p = c.owner ? c.owner.pos : new T.Vector3(); FX.text(p.clone().setY(p.y + 2.6), why, 'water'); }
  };
  function restore(c) {
    const sc = G.scene, o = c.orig;
    if (o.fog && sc.fog) { sc.fog.color.copy(o.fog.c); sc.fog.near = o.fog.near; sc.fog.far = o.fog.far; }
    if (o.bg && sc.background && sc.background.isColor) sc.background.copy(o.bg);
    if (o.hemi && c.L.hemi) { c.L.hemi.color.copy(o.hemi.c); c.L.hemi.groundColor.copy(o.hemi.g); c.L.hemi.intensity = o.hemi.i; }
    if (o.sun && c.L.sun) { c.L.sun.color.copy(o.sun.c); c.L.sun.intensity = o.sun.i; }
    for (const m of c.meshes) { sc.remove(m); m.geometry.dispose(); m.material.dispose(); m.userData.tex.dispose(); }
  }
  Clima.clear = () => { const c = Clima.cur; if (!c) return; restore(c); Clima.cur = null; hudShow(false); };
  const tmpC = new T.Color();
  Clima.update = (dt) => {
    const c = Clima.cur; if (!c) return;
    c.t += dt;
    if (!c.ending && c.t >= c.dur) Clima.end('a tempestade passou');
    c.k = G.damp(c.k, c.ending ? 0 : 1, c.ending ? 2.2 : 1.4, dt);
    if (c.ending && c.k < 0.02) { Clima.clear(); return; }
    const k = c.k, sc = G.scene, o = c.orig;
    if (o.fog && sc.fog) { sc.fog.color.copy(o.fog.c).lerp(OCRE, k * 0.9); sc.fog.near = G.lerp(o.fog.near, 4, k); sc.fog.far = G.lerp(o.fog.far, low() ? 90 : 70, k); }
    if (o.bg && sc.background && sc.background.isColor) sc.background.copy(o.bg).lerp(OCRE_SKY, k * 0.85);
    if (o.hemi && c.L.hemi) { c.L.hemi.color.copy(o.hemi.c).lerp(tmpC.set(0xf0c890), k * 0.7); c.L.hemi.intensity = o.hemi.i * (1 - 0.15 * k); }
    if (o.sun && c.L.sun) { c.L.sun.color.copy(o.sun.c).lerp(SUN, k * 0.8); c.L.sun.intensity = o.sun.i * (1 - 0.35 * k); }
    // vento gira devagar; cortinas rolam
    c.wind += dt * 0.12;
    const wx = Math.cos(c.wind), wz = Math.sin(c.wind);
    for (const m of c.meshes) { m.material.opacity = m.userData.op * k; m.userData.tex.offset.x += dt * m.userData.spd; m.rotation.y += dt * m.userData.spd * 0.6; }
    // grãos cruzando a arena (perto da câmera, onde se vê)
    const cam = G.camera ? G.camera.position : tv2.set(0, 4, 10);
    const n = Math.round((low() ? 3 : 8) * k);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = 2 + Math.random() * 16;
      tv.set(cam.x * 0.5 + Math.cos(a) * r, G.rand(0.2, 4.5), cam.z * 0.5 + Math.sin(a) * r);
      FX.grains(tv, 1, { spread: 0, up: 0.2, vx: wx * G.rand(10, 17), vz: wz * G.rand(10, 17), grav: 0.4, size: G.rand(0.04, 0.08), color: 0xd8b07a });
    }
    if ((c.fx += dt) > (low() ? 0.5 : 0.22)) {
      c.fx = 0; const a = Math.random() * 6.28, r = Math.random() * (G.ARENA_R || 20);
      FX.dustBillow(tv.set(Math.cos(a) * r, 0.3, Math.sin(a) * r), 1, { color: 0xcc9e64, size: 1.8, life: 1.6, vx: wx * 5, vz: wz * 5, up: 0.2, alpha: 0.3 * k });
    }
    // rajadas
    if (!c.ending && (c.gust -= dt) <= 0) {
      c.gust = G.rand(2.6, 4.6); FX.shake(0.12); G.SFX.play('wind', 0.5);
      for (let i = 0; i < (low() ? 10 : 30); i++) { tv.set(cam.x * 0.5 + G.rand(-10, 10), G.rand(0.3, 3), cam.z * 0.5 + G.rand(-10, 10)); FX.grains(tv, 1, { spread: 0, up: 0, vx: wx * 22, vz: wz * 22, grav: 0.2, size: 0.06, color: 0xe2bc84 }); }
    }
    // efeitos de jogo
    if (!c.ending && G.mode === 'fight') {
      if ((c.chip += dt) >= 1) {
        c.chip = 0;
        for (const f of G.W.fighters || []) {
          if (!alive(f) || f.el === 'earth' || f.dummy) continue;
          f.hp = Math.max(1, f.hp - (f.maxHp || 1000) * 0.01);
          FX.grains(f.pos.clone().setY(f.pos.y + 1.2), 4, { spread: 0.3, up: 0.3, vx: wx * 6, vz: wz * 6, size: 0.06 });
        }
      }
    }
    const bar = document.getElementById('climaBar'); if (bar) bar.style.width = Math.max(0, 100 * (1 - c.t / c.dur)) + '%';
  };
  { const u0 = FX.update, c0 = FX.clear; FX.update = function (dt) { const r = u0.apply(this, arguments); Clima.update(dt); return r; }; FX.clear = function () { Clima.clear(); return c0.apply(this, arguments); }; }
  // chuva assenta a areia
  for (const nm of ['wxZone', 'wxStorm']) {
    const f0 = A[nm]; if (!f0) continue;
    A[nm] = (c, p, m) => { if (Clima.is('sandstorm') && (nm === 'wxStorm' || ['rain', 'humid', 'storm'].includes(p && p.kind))) Clima.end('a chuva assentou a areia'); return f0(c, p, m); };
  }
  A.tlSandstorm = (c, p) => {
    Clima.set('sandstorm', p.t || 14, c);
    FX.dustBillow(c.pos.clone().setY(0.4), low() ? 4 : 10, { color: 0xcf9e5e, size: 2, spread: 2.5, up: 2.5, life: 1.6 });
    FX.ring(c.pos.clone().setY(0.1), 0.5, 9, 0.8, { color: 0xffd08a, alpha: 0.5 });
  };

  // ======================================================================
  // DANO: clima e fraqueza da areia à água
  // ======================================================================
  G.dmgMod = (tgt, o, dmg, src) => {
    if (Clima.is('sandstorm') && Clima.cur.k > 0.4) {
      if (src && src !== tgt && src.el === 'earth') dmg *= 1.25;
      if (tgt.el === 'earth') dmg *= 0.85;
    }
    if (isWater(o) && (tgt.buffs.sandLogia || tgt._soakUntil > G.W.time)) dmg *= 1.6;
    return dmg;
  };

  // ======================================================================
  // LOGIA: CORPO DE AREIA VIVA (ativável). Golpes que não são de água atravessam (gastam chi);
  // água / estar molhado quebra na hora e o golpe entra com +60%.
  // ======================================================================
  A.tlSandLogia = (c, p) => {
    const dur = p.t || 9;
    G.SFX.play('wind', 0.8); FX.flash(c.pos.clone().setY(1.2), 0xffd48a, 1.3, 0.25);
    FX.grains(c.pos.clone().setY(1), low() ? 14 : 34, { spread: 0.6, up: 2.4, color: SAND, size: 0.08 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.5), 'CORPO DE AREIA', 'earth');
    c.addBuff('sandLogia', dur, {
      fx: 0, fd: 0, ang: 0,
      tick: (f, dt, b) => {
        if (f.state === 'dead') { b.t = 0; return; }
        const storm = Clima.is('sandstorm');
        f.chi = storm ? Math.min(f.maxChi, f.chi + dt * 1.2) : f.chi - (p.drain || 2) * dt; // na tempestade a areia se alimenta
        if (f.chi <= 0) { f.chi = 0; b.t = 0; FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'sem chi', 'miss'); }
        if ((b.fd -= dt) <= 0) { b.fd = 0.35; if (!f.hidden && f.rig.root.visible) f.rig.setFade(0.78); }
        b.fx += dt; b.ang += dt * 5;
        if (b.fx > (low() ? 0.12 : 0.05)) {
          b.fx = 0;
          // areia escorrendo do corpo e um redemoinho baixo nas pernas
          FX.grains(tv.set(f.pos.x + G.rand(-0.3, 0.3), f.pos.y + G.rand(0.5, 1.8), f.pos.z + G.rand(-0.3, 0.3)), 1, { spread: 0.05, up: -0.5, grav: 5, size: 0.06, color: SAND });
          const a = b.ang + Math.random() * 0.4;
          FX.grains(tv.set(f.pos.x + Math.cos(a) * 0.45, f.pos.y + G.rand(0.05, 0.6), f.pos.z + Math.sin(a) * 0.45), 1, { spread: 0, up: 0.8, vx: -Math.sin(a) * 2.5, vz: Math.cos(a) * 2.5, grav: 1, size: 0.07, color: 0xc9a066 });
        }
      },
      end: (f) => {
        f.rig.setFade(1);
        if (f.state !== 'dead') { FX.grains(f.pos.clone().setY(f.pos.y + 1), low() ? 8 : 20, { spread: 0.5, up: 1.4, color: SAND, size: 0.07 }); }
      },
    });
  };
  G.sandLogiaHit = (tgt, o) => {
    const b = tgt.buffs.sandLogia;
    if (!b || o.src === tgt) return;
    const at = (o.pos || tgt.pos.clone().setY(tgt.pos.y + 1.1)).clone();
    if (isWater(o) || tgt.buffs.wxWet) {
      tgt._soakUntil = G.W.time + 0.25; b.t = 0;
      tgt.slowT = Math.max(tgt.slowT, 2.2);
      FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.4), 'ENCHARCADA!', 'water big');
      FX.grains(at, low() ? 10 : 24, { spread: 0.5, up: -0.5, grav: 12, color: 0x6e5432, size: 0.09 });
      FX.splash && FX.splash(at, 8, { speed: 3 });
      return; // o golpe entra (dmgMod aplica +60%)
    }
    const cost = o.minor ? 1 : o.heavy ? 9 : 5;
    if (tgt.chi < cost) { b.t = 0; FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.3), 'a areia cedeu', 'miss'); return; }
    tgt.chi -= cost;
    // o golpe abre um buraco de areia que se refaz
    const d = o.dir ? o.dir.clone().setY(0).normalize() : dirTo(o.src ? o.src.pos : at, tgt.pos);
    FX.grains(at, low() ? 6 : (o.minor ? 6 : 18), { spread: 0.25, up: 0.6, dir: d.multiplyScalar(4), color: SAND, size: 0.08, grav: 6 });
    if (!o.minor) { FX.dustBillow(at, 1, { color: 0xd4b07a, size: 0.8, life: 0.7 }); FX.text(tgt.pos.clone().setY(tgt.pos.y + 2.2), 'atravessa', 'earth'); G.SFX.play('wind', 0.35); }
    G.W.later(0.25, () => { if (alive(tgt)) FX.grains(tgt.pos.clone().setY(tgt.pos.y + 1.1), low() ? 4 : 10, { spread: 0.9, up: 0, vx: 0, grav: -1, size: 0.06, color: SAND }); }, tgt);
    return false;
  };

  // ======================================================================
  // HOMEM-AREIA
  // ======================================================================
  const GEO = {};
  function geo() {
    if (GEO.ok === (low() ? 1 : 2)) return GEO;
    const lo = low(), s = lo ? 7 : 12;
    GEO.arm = keep(new T.CapsuleGeometry(0.34, 2.0, 3, s)); GEO.arm.rotateX(Math.PI / 2); GEO.arm.translate(0, 0, 1.2);
    GEO.fist = keep(FX.rockGeo ? FX.rockGeo(0.75, 1) : new T.IcosahedronGeometry(0.75, 1));
    GEO.sph = keep(new T.SphereGeometry(1, s, lo ? 6 : 10));
    GEO.fing = keep(new T.CapsuleGeometry(0.16, 0.7, 2, lo ? 5 : 8)); GEO.fing.translate(0, 0.5, 0);
    GEO.wave = keep(new T.SphereGeometry(1, s + 4, lo ? 5 : 8, 0, Math.PI * 2, 0, Math.PI / 2));
    GEO.cube = keep(new T.BoxGeometry(1, 1, 1)); GEO.edges = keep(new T.EdgesGeometry(GEO.cube));
    GEO.cone = keep(new T.ConeGeometry(0.2, 1, lo ? 6 : 10, 1, true)); GEO.cone.rotateX(Math.PI / 2); GEO.cone.translate(0, 0, 0.5);
    GEO.beam = keep(new T.CylinderGeometry(0.03, 0.03, 1, 6, 1, true)); GEO.beam.rotateX(Math.PI / 2); GEO.beam.translate(0, 0, 0.5);
    GEO.ok = lo ? 1 : 2;
    return GEO;
  }

  // Braço-Marreta: o braço vira uma marreta de areia gigante que desce do alto
  A.tlSandHammer = (c, p) => {
    const g = geo(), big = logia(c) ? 1.3 : 1, mat = sandMat();
    const root = new T.Group(), piv = new T.Group(); root.add(piv);
    const arm = new T.Mesh(g.arm, mat), fist = new T.Mesh(g.fist, mat);
    arm.castShadow = fist.castShadow = true; fist.position.z = 2.6; piv.add(arm, fist);
    root.scale.setScalar(0.01);
    let hit = false;
    const rs = p.rate || 1, life = 0.6 * rs + 0.55; // rate: o earth-flow estica o tempo da pose; o braço acompanha
    ent(root, life, (k, dt) => {
      const ta = k * life, t = ta < 0.45 * rs ? ta / rs : 0.45 + (ta - 0.45 * rs), fw = G.fwd(c.yaw), rt = tv2.set(fw.z, 0, -fw.x);
      root.position.copy(c.pos).addScaledVector(rt, -0.35).setY(c.pos.y + 1.5); root.rotation.y = c.yaw;
      let ang, sc;
      if (t < 0.29) { ang = G.lerp(-0.4, -2.5, G.E.out(t / 0.29)); sc = G.E.back(Math.min(1, t / 0.26)) * big; } // ergue pra trás crescendo
      else if (t < 0.45) { ang = G.lerp(-2.5, 0.5, G.E.in((t - 0.29) / 0.16)); sc = big; } // desce
      else { ang = 0.5; sc = big * (t < 0.6 ? 1 : Math.max(0.01, 1 - (t - 0.6) / 0.4)); }
      piv.rotation.x = ang; root.scale.setScalar(sc);
      // squash no impacto
      const sq = t >= 0.45 ? Math.exp(-(t - 0.45) * 10) * Math.cos((t - 0.45) * 34) * 0.22 : 0;
      fist.scale.set(1 + sq, 1 - sq, 1 + sq);
      if (t < 0.45 && Math.random() < 0.5) FX.grains(fist.getWorldPosition(tv), 1, { spread: 0.3, up: -0.5, size: 0.08, color: SAND });
      if (!hit && t >= 0.45) {
        hit = true;
        const at = c.pos.clone().addScaledVector(fw, 2.6 * big).setY(0); inArena(at);
        FX.shake(0.55); G.SFX.play('heavy'); FX.crack && FX.crack(at, 3.2 * big, 3);
        FX.ring(at.clone().setY(0.08), 0.3, 3.4 * big, 0.5, { color: 0xf0d29a, alpha: 0.55 });
        FX.grains(at.clone().setY(0.4), low() ? 14 : 40, { spread: 1.4 * big, up: 4, color: SAND, size: 0.1 });
        FX.dustBillow(at.clone().setY(0.3), low() ? 3 : 7, { color: 0xcfae78, size: 1.6 * big, spread: 1.6 * big, up: 1.2 });
        for (const f of foes(c)) if (flatD(f.pos, at) < 2.3 * big) strike(c, f, { dmg: (p.dmg || 36) * (logia(c) ? 1.3 : 1), kb: 8, up: 6, heavy: logia(c), stun: 0.5 }, at);
      }
      if (t > 0.6 && Math.random() < 0.7) FX.grains(fist.getWorldPosition(tv), 2, { spread: 0.4, up: 0.2, size: 0.08, color: SAND, grav: 6 });
    }, c).cleanup = () => mat.dispose();
  };

  // Dispersão: o corpo vira nuvem de areia, voa e se refaz em outro ponto
  A.tlSandScatter = (c, p) => {
    const o = c.opp;
    const from = c.pos.clone();
    let d = o && alive(o) ? dirTo(c.pos, o.pos) : G.fwd(c.yaw);
    const side = Math.random() < 0.5 ? 1 : -1;
    d.applyAxisAngle(new T.Vector3(0, 1, 0), side * 0.8);
    const dist = p.dist || 7, to = inArena(from.clone().addScaledVector(d, dist));
    c.inv = Math.max(c.inv, 0.75); c.rig.setVisible(false); c.vel.set(0, 0, 0);
    G.SFX.play('wind', 0.8);
    FX.grains(from.clone().setY(from.y + 1), low() ? 14 : 36, { spread: 0.5, up: 1.5, color: SAND, size: 0.08 });
    const life = 0.5;
    ent(null, life, (k) => {
      const e = G.E.io(k);
      c.pos.x = G.lerp(from.x, to.x, e); c.pos.z = G.lerp(from.z, to.z, e);
      tv.copy(c.pos).setY(c.pos.y + 0.9 + Math.sin(k * Math.PI) * 1.2);
      FX.grains(tv, low() ? 2 : 5, { spread: 0.35, up: 0.4, color: SAND, size: 0.08, grav: 2 });
      if (Math.random() < 0.4) FX.dustBillow(tv, 1, { color: 0xd4b07a, size: 0.9, life: 0.6 });
      if (k >= 1 || c.state === 'dead') return false;
    }, c).cleanup = () => {
      c.rig.setVisible(!c.hidden);
      if (o && alive(o)) c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      FX.grains(c.pos.clone().setY(c.pos.y + 0.2), low() ? 10 : 26, { spread: 0.2, up: 3, color: SAND, size: 0.08 });
      FX.ring(c.pos.clone().setY(0.08), 0.2, 1.6, 0.35, { color: 0xf0d29a, alpha: 0.5 });
    };
  };

  // Surfe de Duna: uma onda de areia sob os pés carrega o lutador e atropela
  A.tlDuneSurf = (c, p) => {
    const g = geo(), mat = sandMat({ map: TX.sandScroll }), big = logia(c) ? 1.25 : 1;
    const wave = new T.Mesh(g.wave, mat); wave.castShadow = true;
    const fw = G.fwd(c.yaw), spd = (p.spd || 15) * big, dur = p.t || 0.75;
    c.dash = { vel: fw.clone().multiplyScalar(spd), t: dur, noGrav: true, r: 1.5 * big, multi: false,
      hit: { dmg: (p.dmg || 28) * (logia(c) ? 1.25 : 1), kb: 10, up: 7, stun: 0.5, el: 'earth' } };
    G.SFX.play('wind', 0.9); G.SFX.play('rumble', 0.5);
    ent(wave, dur + 0.45, (k, dt, e) => {
      const t = k * (dur + 0.45);
      const rise = Math.min(1, t / 0.15), fall = t > dur ? Math.max(0.01, 1 - (t - dur) / 0.45) : 1;
      wave.position.copy(c.pos).addScaledVector(fw, -0.3).setY(0);
      wave.rotation.y = c.yaw;
      wave.scale.set(1.3 * big * rise, 1.0 * big * rise * fall, 2.0 * big * rise * fall);
      if (t < dur) { c.pos.y = Math.max(c.pos.y, 0.55 * rise * big); FX.grains(tv.copy(c.pos).setY(0.4), low() ? 2 : 5, { spread: 0.8, up: 2.5, dir: tv2.copy(fw).multiplyScalar(-3), color: SAND, size: 0.09 }); }
      TX.sandScroll.offset.y -= dt * 1.5;
    }, c).cleanup = () => mat.dispose();
  };

  // Mãos de Areia Presas: dois punhos brotam do chão, agarram e apertam
  function sandHand(mat) {
    const g = geo(), h = new T.Group(), palm = new T.Mesh(g.sph, mat);
    palm.scale.set(0.65, 0.85, 0.3); palm.position.y = 0.85; h.add(palm);
    const fingers = [];
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(g.fing, mat); f.position.set((i - 1.5) * 0.3, 1.55, 0); f.scale.setScalar(1.1 - Math.abs(i - 1.5) * 0.08); h.add(f); fingers.push(f); }
    const th = new T.Mesh(g.fing, mat); th.position.set(0.62, 0.95, 0.05); th.rotation.z = -0.9; h.add(th);
    const wrist = new T.Mesh(g.sph, mat); wrist.scale.set(0.5, 0.9, 0.35); h.add(wrist);
    h.userData.curl = (k) => { for (const f of fingers) f.rotation.x = k * 1.6; th.rotation.x = k * 0.9; };
    for (const m of h.children) m.castShadow = true;
    return h;
  }
  A.tlSandGrip = (c, p) => {
    const o = c.opp, big = logia(c) ? 1.25 : 1;
    if (!o || !alive(o) || flatD(c.pos, o.pos) > (p.r || 14)) { FX.text(c.front(2, 2), 'longe demais', 'miss'); return; }
    const ctr = o.pos.clone().setY(0), mat = sandMat();
    const grp = new T.Group(); grp.position.copy(ctr);
    const hands = [-1, 1].map((s) => { const h = sandHand(mat); h.userData.s = s; grp.add(h); return h; });
    const look = Math.atan2(c.pos.x - ctr.x, c.pos.z - ctr.z); grp.rotation.y = look + Math.PI / 2;
    G.SFX.play('rumble', 0.8); FX.crack && FX.crack(ctr, 2.6, 3);
    let grabbed = false, squeezed = false;
    const life = 2.0;
    ent(grp, life, (k) => {
      const t = k * life;
      if (!grabbed && alive(o)) grp.position.lerp(tv.copy(o.pos).setY(0), 0.25);
      for (const h of hands) {
        const s = h.userData.s;
        const up = t < 0.4 ? G.E.back(t / 0.4) : t > 1.6 ? Math.max(0.01, 1 - (t - 1.6) / 0.4) : 1;
        const close = t < 0.4 ? 0 : t < 0.6 ? G.E.in((t - 0.4) / 0.2) : 1;
        const sq = t > 1.3 && t < 1.5 ? Math.sin((t - 1.3) / 0.2 * Math.PI) * 0.15 : 0;
        h.position.set(s * G.lerp(1.25, 0.55 - sq, close) * big, G.lerp(-1.6, 0, up), 0);
        h.rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s * G.lerp(0.5, -0.25, close));
        h.scale.setScalar(big * Math.max(0.05, up));
        h.userData.curl(close * 0.9 + sq * 2);
      }
      if (t < 0.4 && Math.random() < 0.8) FX.grains(tv.copy(grp.position).setY(0.2), 2, { spread: 1.2, up: 3, color: SAND, size: 0.09 });
      if (!grabbed && t >= 0.55) {
        grabbed = true;
        if (alive(o) && flatD(o.pos, grp.position) < 1.7 * big) {
          const r = strike(c, o, { dmg: 12, kb: 0, up: 0, stun: 1.2, minor: true }, grp.position);
          if (ok(r) || r === 'armor' || r === 'sa') { o.rootT = Math.max(o.rootT, 1.4); o.vel.set(0, 0, 0); FX.text(o.pos.clone().setY(o.pos.y + 2.3), 'PRESO', 'earth'); }
          else grabbed = 'miss';
        } else grabbed = 'miss';
        FX.dustBillow(tv.copy(grp.position).setY(0.8), low() ? 2 : 5, { color: 0xcfae78, size: 1.1 });
      }
      if (grabbed === true && !squeezed && t >= 1.4) {
        squeezed = true; FX.shake(0.4); G.SFX.play('heavy');
        if (alive(o) && flatD(o.pos, grp.position) < 2) strike(c, o, { dmg: (p.dmg || 30) * (logia(c) ? 1.3 : 1), kb: 3, up: 7, stun: 0.6 }, grp.position);
        FX.grains(tv.copy(grp.position).setY(1.2), low() ? 14 : 36, { spread: 0.8, up: 2.5, color: SAND, size: 0.1 });
      }
      if (t > 1.6 && Math.random() < 0.8) FX.grains(tv.copy(grp.position).setY(G.rand(0.3, 1.6)), 2, { spread: 0.8, up: -0.3, grav: 6, color: SAND, size: 0.08 });
    }, c).cleanup = () => mat.dispose();
  };

  // Forma Colossal: cresce num gigante de areia por um tempo (mais forte, aguenta golpes, pisões que empurram)
  A.tlSandColossus = (c, p) => {
    const dur = p.t || 10, S1 = p.scale || 1.75;
    G.SFX.play('rumble', 1); FX.shake(0.7);
    FX.dustBillow(c.pos.clone().setY(0.5), low() ? 5 : 12, { color: 0xcfa66c, size: 2.2, spread: 2.2, up: 2 });
    c.addBuff('power', dur, { val: 0.3 });
    c.addBuff('armor', dur, { val: 0.25 });
    c.addBuff('sandColossus', dur, {
      st: 0, fx: 0,
      tick: (f, dt, b) => {
        const grow = Math.min(1, (dur - b.t) / 0.7), shrink = Math.min(1, b.t / 0.6);
        f.rig.root.scale.setScalar(1 + (S1 - 1) * G.E.out(Math.min(grow, shrink)));
        if ((b.fx += dt) > (low() ? 0.12 : 0.05)) { b.fx = 0; FX.grains(tv.set(f.pos.x + G.rand(-0.6, 0.6), f.pos.y + G.rand(1, 3.2), f.pos.z + G.rand(-0.6, 0.6)), 1, { spread: 0.1, up: -0.5, grav: 6, color: SAND, size: 0.1 }); }
        // pisões: andando, cada passo levanta poeira e empurra quem está muito perto
        const moving = Math.hypot(f.vel.x, f.vel.z) > 1.5 && f.grounded;
        if (moving && (b.st -= dt) <= 0) {
          b.st = 0.55; FX.ring(f.pos.clone().setY(0.06), 0.3, 2.2, 0.35, { color: 0xe8c890, alpha: 0.4 }); FX.shake(0.12);
          FX.dustBillow(f.pos.clone().setY(0.2), 1, { color: 0xcfae78, size: 1.2 });
          for (const q of foes(f)) if (flatD(q.pos, f.pos) < 2.2) strike(f, q, { dmg: 6, kb: 6, up: 2, minor: true, stun: 0.2 }, f.pos);
        }
      },
      end: (f) => { f.rig.root.scale.setScalar(1); FX.grains(f.pos.clone().setY(f.pos.y + 1.5), low() ? 14 : 40, { spread: 1, up: 1, color: SAND, size: 0.1 }); FX.dustBillow(f.pos.clone().setY(0.6), low() ? 3 : 7, { color: 0xcfae78, size: 1.8, spread: 1.4 }); },
    });
    FX.text(c.pos.clone().setY(c.pos.y + 3.4), 'FORMA COLOSSAL', 'earth big');
  };

  // ======================================================================
  // POEIRA (desintegração)
  // ======================================================================
  const dustAdd = (col, op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const dustBurst = (p, n, s = 1) => {
    FX.grains(p, low() ? Math.ceil(n * 0.4) : n, { spread: 0.8 * s, up: 2, color: DUST, size: 0.07 });
    FX.dustBillow(p, low() ? 2 : 5, { color: 0xd6d3cb, size: 1.2 * s, spread: s });
  };

  // Cubo do Mundo Primordial: um feixe fino abre um cubo translúcido; a esfera branca dentro desfaz tudo
  A.tlDustCube = (c, p) => {
    const g = geo(), o = c.opp, size = p.size || 3.2;
    const at = (o && alive(o) && flatD(c.pos, o.pos) < (p.r || 11) ? o.pos.clone() : c.front(6, 0)).setY(size / 2);
    inArena(at);
    const from = c.front(0.6, 1.3);
    const bm = dustAdd(0xffffff, 0.85), beam = new T.Mesh(g.beam, bm);
    beam.position.copy(from); beam.lookAt(at);
    const cm = dustAdd(0xe8f2ff, 0.0), cube = new T.Mesh(g.cube, cm);
    const em = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), edges = new T.LineSegments(g.edges, em);
    const sm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), core = new T.Mesh(g.sph, sm);
    const grp = new T.Group(); grp.add(beam); const box = new T.Group(); box.position.copy(at); box.add(cube, edges, core); grp.add(box);
    G.SFX.play('chi', 0.8);
    let fired = false;
    const L = from.distanceTo(at), life = 1.25;
    ent(grp, life, (k) => {
      const t = k * life;
      beam.scale.set(1, 1, L * Math.min(1, t / 0.16)); bm.opacity = t < 0.4 ? 0.85 : Math.max(0, 0.85 - (t - 0.4) * 4);
      const open = t < 0.16 ? 0 : G.E.back(Math.min(1, (t - 0.16) / 0.3));
      const col = t > 1.0 ? Math.max(0.01, 1 - (t - 1.0) / 0.25) : 1;
      box.scale.setScalar(size * Math.max(0.01, open) * col); box.rotation.y = c.yaw + t * 0.6;
      cm.opacity = 0.16 * open * col; em.opacity = 0.9 * open * col;
      const cr = t < 0.46 ? 0.04 : t < 0.72 ? G.lerp(0.04, 0.42, G.E.in((t - 0.46) / 0.26)) : 0.42 * col;
      core.scale.setScalar(cr / Math.max(0.01, size * open * col) * 1.0 + 0.0001);
      sm.opacity = t > 0.72 ? 0.95 * col : 0.95;
      if (!fired && t >= 0.72) {
        fired = true;
        FX.flash(at, 0xffffff, 3, 0.3); FX.shake(0.6); G.SFX.play('heavy'); FX.screen && FX.screen('rgba(255,255,255,.35)', 0.25);
        dustBurst(at.clone(), 40, 1.4);
        for (const f of foes(c)) {
          const lx = Math.abs(f.pos.x - at.x), lz = Math.abs(f.pos.z - at.z);
          if (Math.max(lx, lz) < size * 0.62) strike(c, f, { dmg: p.dmg || 88, kb: 4, up: 7, heavy: true, ub: true, stun: 0.6 }, at);
        }
      }
    }, c).cleanup = () => { bm.dispose(); cm.dispose(); em.dispose(); sm.dispose(); };
  };

  // Agulha de Pó: uma lança fina de poeira atravessa a arena em linha reta
  A.tlDustNeedle = (c, p) => {
    const g = geo(), o = c.opp, len = p.len || 16;
    const dir = o && alive(o) ? dirTo(c.pos, o.pos) : G.fwd(c.yaw);
    const from = c.front(0.6, 1.2), mat = dustAdd(0xf4f4f0, 0.9), core = dustAdd(0xffffff, 1);
    const m = new T.Mesh(g.cone, mat), m2 = new T.Mesh(g.cone, core);
    const grp = new T.Group(); grp.add(m, m2); grp.position.copy(from); grp.lookAt(tv.copy(from).add(dir));
    m2.scale.set(0.45, 0.45, 1);
    G.SFX.play('wind', 0.6); FX.ring(from.clone(), 0.1, 0.9, 0.25, { color: 0xffffff, alpha: 0.6, vertical: dir });
    const hitSet = new Set(), life = 0.55;
    ent(grp, life, (k) => {
      const t = k * life, ext = Math.min(1, t / 0.12), fade = t > 0.25 ? Math.max(0, 1 - (t - 0.25) / 0.3) : 1;
      const w = 1 + (1 - fade) * 1.5;
      grp.scale.set(w, w, len * ext);
      mat.opacity = 0.9 * fade; core.opacity = fade;
      for (const f of foes(c)) {
        if (hitSet.has(f)) continue;
        tv.copy(f.pos).sub(from).setY(0); const along = tv.dot(dir);
        if (along < 0 || along > len * ext) continue;
        const perp = Math.sqrt(Math.max(0, tv.lengthSq() - along * along));
        if (perp < 0.85) { hitSet.add(f); strike(c, f, { dmg: p.dmg || 34, kb: 6, up: 2, ub: true, stun: 0.5 }, from); dustBurst(f.pos.clone().setY(f.pos.y + 1.1), 14, 0.7); }
      }
      if (t < 0.25 && Math.random() < 0.6) FX.grains(tv2.copy(from).addScaledVector(dir, Math.random() * len * ext), 2, { spread: 0.1, up: 0.3, color: DUST, size: 0.05, grav: 0.5 });
    }, c).cleanup = () => { mat.dispose(); core.dispose(); };
  };

  // Leveza da Rocha: o próprio corpo fica leve — flutua, corre e pula mais
  A.tlDustLight = (c, p) => {
    const t = p.t || 7;
    c.addBuff('float', t, {});
    c.addBuff('speed', t, { mult: 1.35 });
    c.addBuff('dustLight', t, { fx: 0, tick: (f, dt, b) => { if ((b.fx += dt) > (low() ? 0.2 : 0.08)) { b.fx = 0; FX.grains(tv.set(f.pos.x + G.rand(-0.4, 0.4), f.pos.y + G.rand(0, 0.5), f.pos.z + G.rand(-0.4, 0.4)), 1, { spread: 0, up: 1.2, grav: -0.6, color: 0xe8e6de, size: 0.05 }); } } });
    FX.ring(c.pos.clone().setY(0.1), 0.2, 2, 0.4, { color: 0xffffff, alpha: 0.5 }); G.SFX.play('wind', 0.5);
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'leveza', 'earth');
  };

  // Peso de Mil Rochas: toca o inimigo e o deixa pesadíssimo (lento, não pula, afunda o chão)
  A.tlDustWeight = (c, p) => {
    const o = c.opp, reach = p.r || 3.2;
    const at = c.front(1.2, 1.1); dustBurst(at, 10, 0.5);
    if (!o || !alive(o) || flatD(c.pos, o.pos) > reach) { FX.text(c.front(1.5, 2), 'errou', 'miss'); return; }
    const r = strike(c, o, { dmg: p.dmg || 12, kb: 0, up: 0, stun: 0.4 }, c.pos);
    if (!(ok(r) || r === 'armor' || r === 'sa')) return;
    const t = p.t || 5;
    FX.text(o.pos.clone().setY(o.pos.y + 2.4), 'PESADO', 'earth big'); G.SFX.play('rumble', 0.7); FX.shake(0.3);
    FX.crack && FX.crack(o.pos.clone(), 2.2, t);
    o.addBuff('dustWeight', t, { fx: 0, tick: (f, dt, b) => {
      f.slowT = Math.max(f.slowT, 0.25);
      if (f.vel.y > 0) f.vel.y *= 0.25; // quase não sai do chão
      if (!f.grounded) f.vel.y -= 30 * dt;
      if ((b.fx += dt) > (low() ? 0.3 : 0.12)) { b.fx = 0; FX.grains(tv.set(f.pos.x + G.rand(-0.4, 0.4), f.pos.y + 2.2, f.pos.z + G.rand(-0.4, 0.4)), 1, { spread: 0, up: -2, grav: 14, color: 0x9a948a, size: 0.07 }); }
    } });
    if (o.buffs.float) delete o.buffs.float;
  };

  // Véu Sem Pó: some no ar (quase invisível), reaparece atrás do alvo e golpeia
  A.tlDustVeil = (c, p) => {
    const t = p.t || 1.3;
    c.inv = Math.max(c.inv, t * 0.7);
    G.SFX.play('smoke', 0.6); dustBurst(c.pos.clone().setY(c.pos.y + 1), 14, 0.6);
    c.addBuff('dustVeil', t, { fd: 0, tick: (f, dt, b) => { if ((b.fd -= dt) <= 0) { b.fd = 0.2; f.rig.setFade(0.07); } }, end: (f) => {
      f.rig.setFade(1);
      const o = f.opp;
      if (f.state === 'dead') return;
      if (o && alive(o) && flatD(f.pos, o.pos) < (p.r || 16)) {
        const back = G.fwd(o.yaw).multiplyScalar(-1.3);
        f.pos.copy(o.pos).add(back).setY(o.pos.y); inArena(f.pos);
        f.yaw = Math.atan2(o.pos.x - f.pos.x, o.pos.z - f.pos.z);
        dustBurst(f.pos.clone().setY(f.pos.y + 1), 20, 0.8); G.SFX.play('hit');
        strike(f, o, { dmg: p.dmg || 40, kb: 8, up: 3, ub: true, stun: 0.5 }, f.pos);
      } else dustBurst(f.pos.clone().setY(f.pos.y + 1), 12, 0.6);
    } });
  };

  // Cisão do Corpo: o corpo se divide; a metade de poeira ataca pelas costas enquanto você ataca de frente
  const cloneMat = new T.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 1, transparent: true, opacity: 0.8 });
  A.tlBodySplit = (c, p) => {
    const o = c.opp;
    const cl = c.rig.root.clone(true);
    cl.traverse((q) => { if (q.isMesh) { q.material = cloneMat; q.castShadow = false; } });
    const src = [], dst = [];
    c.rig.root.traverse((q) => src.push(q)); cl.traverse((q) => dst.push(q));
    const start = c.pos.clone(), tgt = o && alive(o) ? o : null;
    G.SFX.play('smoke', 0.7); dustBurst(start.clone().setY(start.y + 1), 18, 0.7);
    let hit = false, hitMe = false;
    const life = 1.5;
    G.scene.add(cl); // fora do ent: o clone divide as geometrias do lutador e não pode ser descartado
    ent(null, life, (k) => {
      const t = k * life;
      for (let i = 1; i < src.length && i < dst.length; i++) { dst[i].position.copy(src[i].position); dst[i].quaternion.copy(src[i].quaternion); dst[i].scale.copy(src[i].scale); }
      if (tgt && alive(tgt)) {
        const behind = tgt.pos.clone().add(G.fwd(tgt.yaw).multiplyScalar(-1.4)); inArena(behind);
        cl.position.lerpVectors(start, behind, G.E.io(Math.min(1, t / 0.45))); cl.position.y = start.y;
        cl.rotation.y = Math.atan2(tgt.pos.x - cl.position.x, tgt.pos.z - cl.position.z);
        if (!hit && t >= 0.55) { hit = true; dustBurst(tgt.pos.clone().setY(tgt.pos.y + 1.1), 16, 0.7); strike(c, tgt, { dmg: p.dmg || 26, kb: 6, up: 2, ub: true, stun: 0.45 }, cl.position); }
        if (!hitMe && t >= 0.62 && flatD(c.pos, tgt.pos) < 3.4) { hitMe = true; strike(c, tgt, { dmg: p.dmg2 || 20, kb: 7, up: 3, stun: 0.5 }, c.pos); }
      } else { cl.position.copy(start).addScaledVector(G.fwd(c.yaw + 1.2), Math.min(1, t / 0.4) * 2); cl.rotation.y = c.yaw; }
      if (t < 0.45 && Math.random() < 0.6) FX.grains(tv.copy(cl.position).setY(cl.position.y + 1), 2, { spread: 0.3, up: 0.3, color: DUST, size: 0.06 });
      const fade = t > 1.05 ? Math.max(0, 1 - (t - 1.05) / 0.45) : 1;
      cl.scale.setScalar(c.rig.root.scale.x * (0.6 + 0.4 * fade));
      if (t > 1.05 && Math.random() < 0.9) FX.grains(tv.copy(cl.position).setY(cl.position.y + G.rand(0.2, 1.8)), 3, { spread: 0.3, up: 0.6, color: DUST, size: 0.07, grav: 3 });
    }, c).cleanup = () => G.scene.remove(cl);
  };

  // ======================================================================
  // GOLPES NOVOS (e76–e88)
  // ======================================================================
  const NEW = [
    { id: 'e76', sub: 'areia', n: 'Corpo de Areia Viva', type: 'def', cost: 22, cd: 16, r: [0, 40], d: 'Vira areia por 9s: golpes que não são de água ATRAVESSAM o corpo (gasta chi por golpe e com o tempo). Água ou estar molhado quebra na hora e o golpe entra com +60%. Na Tempestade Desértica, recupera chi.',
      a: [[0, S], [0.15, 'eSink', 'out'], [0.4, 'aArmsOut', 'back'], [0.7, S, 'sine']],
      ev: [[0.3, 'tlSandLogia', { t: 9, drain: 2 }]] },
    { id: 'e77', sub: 'areia', n: 'Braço-Marreta', type: 'atk', dry: 4, cost: 14, cd: 5, r: [0, 4.6], d: 'O braço vira uma marreta de areia gigante que desce do alto e esmaga a frente. RESSECA. Maior e mais forte no Corpo de Areia.',
      a: [[0, S], [0.12, 'eTwistL', 'out'], [0.34, 'eHammerUp', 'io'], [0.5, 'eSlam', 'expo'], [0.95, S, 'sine']],
      ev: [[0.05, 'tlSandHammer', { dmg: 36, rate: 1 }]] },
    { id: 'e78', sub: 'areia', n: 'Dispersão', type: 'mob', cost: 10, cd: 5, r: [0, 9], d: 'O corpo se desfaz numa nuvem de areia, voa pelo flanco e se refaz em outro ponto (intocável no caminho).',
      a: [[0, S], [0.1, 'eSink', 'out'], [0.55, 'eSink'], [0.75, S, 'sine']],
      ev: [[0.08, 'tlSandScatter', { dist: 7 }]] },
    { id: 'e79', sub: 'areia', n: 'Surfe de Duna', type: 'mob', dry: 3, cost: 14, cd: 6, r: [2, 12], d: 'Uma onda de areia nasce sob os pés e te carrega para a frente, atropelando quem estiver no caminho. RESSECA.',
      a: [[0, S], [0.12, 'eSink', 'out'], [0.25, 'eDoublePush', 'snap'], [0.9, 'eDoublePush'], [1.15, S, 'sine']],
      ev: [[0.18, 'tlDuneSurf', { spd: 15, t: 0.75, dmg: 28 }]] },
    { id: 'e80', sub: 'areia', n: 'Mãos de Areia Presas', type: 'ctl', dry: 5, dryWin: 3, cost: 18, cd: 9, r: [2, 14], d: 'Dois punhos de areia brotam sob o inimigo, agarram e apertam até estourar. RESSECA.',
      a: [[0, S], [0.15, 'ePalmGround', 'out'], [0.45, 'eLiftHigh', 'io'], [0.75, 'eFistsDown', 'snap'], [1.2, S, 'sine']],
      ev: [[0.2, 'tlSandGrip', { r: 14, dmg: 30 }]] },
    { id: 'e81', sub: 'areia', n: 'Forma Colossal', type: 'sup', sup: true, cost: 70, cd: 26, r: [0, 40], sa: true, d: 'SUPREMA: cresce num gigante de areia por 10s — mais dano, aguenta golpes e cada pisão empurra quem está perto.',
      a: [[0, S], [0.2, 'eKneel', 'out'], [0.6, 'aArmsUp', 'back'], [1.0, 'eArmor', 'io'], [1.4, S, 'sine']],
      ev: [[0.5, 'tlSandColossus', { t: 10, scale: 1.75 }], [0.6, 'shake', { a: 0.6 }]] },
    { id: 'e82', sub: 'areia', n: 'Tempestade Desértica', type: 'ctl', cost: 30, cd: 32, r: [0, 40], d: 'CLIMA (14s): areia cobre a arena. Terra causa +25% e recebe -15%; os outros perdem 1% da vida por segundo; ressecamento dura mais. Chuva encerra.',
      a: [[0, S], [0.2, 'eSink', 'out'], [0.55, 'aArmsUp', 'back'], [0.9, 'aArmsOut', 'io'], [1.2, S, 'sine']],
      ev: [[0.5, 'tlSandstorm', { t: 14 }]] },
    { id: 'e83', sub: 'poeira', n: 'Cubo do Mundo Primordial', type: 'atk', cost: 26, cd: 10, r: [2, 11], sa: true, d: 'Um feixe fino abre um cubo translúcido sobre o inimigo; a esfera branca dentro desfaz tudo em pó. Ignora bloqueio.',
      a: [[0, S], [0.15, 'aGatherR', 'out'], [0.35, 'aDoublePalm', 'snap'], [1.0, 'aDoublePalm'], [1.25, S, 'sine']],
      ev: [[0.3, 'tlDustCube', { r: 11, size: 3.2, dmg: 88 }]] },
    { id: 'e84', sub: 'poeira', n: 'Agulha de Pó', type: 'atk', cost: 14, cd: 5, r: [2, 16], d: 'Uma lança fina de poeira atravessa a arena em linha reta e fura todos no caminho. Ignora bloqueio.',
      a: [[0, S], [0.12, 'ePullBack', 'out'], [0.24, 'ePushFwd', 'snap'], [0.6, S, 'sine']],
      ev: [[0.22, 'tlDustNeedle', { len: 16, dmg: 34 }]] },
    { id: 'e85', sub: 'poeira', n: 'Leveza da Rocha', type: 'mob', cost: 10, cd: 14, r: [0, 40], d: 'Deixa o próprio corpo leve por 7s: cai devagar, corre e pula mais.',
      a: [[0, S], [0.15, 'aArmsUp', 'out'], [0.45, S, 'sine']],
      ev: [[0.15, 'tlDustLight', { t: 7 }]] },
    { id: 'e86', sub: 'poeira', n: 'Peso de Mil Rochas', type: 'ctl', cost: 16, cd: 10, r: [0, 3.2], d: 'Toca o inimigo e o deixa pesadíssimo por 5s: lento, quase não pula e afunda o chão.',
      a: [[0, S], [0.12, 'ePullBack', 'out'], [0.25, 'ePushFwd', 'snap'], [0.65, S, 'sine']],
      ev: [[0.24, 'tlDustWeight', { r: 3.2, t: 5, dmg: 12 }]] },
    { id: 'e87', sub: 'poeira', n: 'Véu Sem Pó', type: 'mob', cost: 16, cd: 12, r: [0, 16], d: 'Some no ar por 1,3s (quase invisível e difícil de acertar), reaparece atrás do alvo e golpeia. Ignora bloqueio.',
      a: [[0, S], [0.12, 'eSink', 'out'], [0.4, S, 'sine']],
      ev: [[0.1, 'tlDustVeil', { t: 1.3, dmg: 40 }]] },
    { id: 'e88', sub: 'poeira', n: 'Cisão do Corpo', type: 'atk', cost: 24, cd: 11, r: [0, 12], d: 'O corpo se divide: a metade de poeira corre e ataca pelas costas enquanto você ataca de frente.',
      a: [[0, S], [0.12, 'eTwistL', 'out'], [0.55, 'eThrowWind', 'io'], [0.66, 'eThrow', 'snap'], [1.0, S, 'sine']],
      ev: [[0.1, 'tlBodySplit', { dmg: 26, dmg2: 20 }]] },
  ];
  const L = G.MOVELIST.earth;
  for (const m of NEW) { if (L.find((q) => q.id === m.id)) continue; L.push(m); if (G.earthFlow) G.earthFlow.rebuild(m); }
})();
G.SUB_ICONS = Object.assign(G.SUB_ICONS || {}, { poeira: '◇' });
