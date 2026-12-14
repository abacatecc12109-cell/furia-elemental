// TERRA ampliada: sub-estilos LAVA, METAL e AREIA VIVA (e60–e74).
// Mecânicas inspiradas em vários estilos de dobra de terra, mas todos os golpes têm nomes e visual próprios.
// Texturas são geradas por código uma vez só (canvas 128px) e reaproveitadas; malhas compartilhadas não são
// descartadas (userData.keep). No modo leve: menos partículas, menos segmentos, menos meteoros.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const S = 'eStance';
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const inArena = (p, m = 0.8) => { const r = Math.hypot(p.x, p.z), R = G.ARENA_R - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };
  const keep = (g) => { g.userData.keep = true; return g; };
  const Y = new T.Vector3(0, 1, 0);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const strike = (c, f, p, from) => (G.forcaStrike ? G.forcaStrike(c, f, p, from) : G.hit(f, Object.assign({ src: c, el: 'earth', dir: dirTo(from || c.pos, f.pos) }, p)));
  const sstep = (a, b, x) => { const t = G.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // entidade simples do mundo (some sozinha no fim da luta / ao limpar a arena)
  function ent(mesh, life, upd, owner) {
    const e = { mesh, owner, life, update(dt) { this.age = (this.age || 0) + dt; const k = Math.min(1, this.age / this.life); const r = upd(k, dt, this); return r !== false && this.age < this.life; } };
    return G.W.add(e);
  }

  // ======================================================================
  // TEXTURAS PROCEDURAIS (uma vez, 128px): crosta de lava, aço escovado, areia, reflexo do céu
  // ======================================================================
  const TX = {};
  function paint(size, fn) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'), img = g.createImageData(size, size), d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; const c = fn(x / size, y / size); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] == null ? 255 : c[3]; }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  // ruído que fecha nas bordas (cilindro em u, faixa em v com espelho suave)
  const tileN = (u, v, f, s, o) => { const a = u * 6.2832, r = f / 6.2832; return FX.fbm(Math.cos(a) * r, Math.sin(a) * r, v * f, s, o); };
  function buildTextures() {
    if (TX.lava) return;
    const N = 128;
    // lava: crosta escura de basalto com veios incandescentes (mapa de cor + mapa de brilho)
    const lavaVal = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      const n = tileN(u, v, 5, 3, 4), n2 = tileN(u, v, 11, 7, 3);
      const ridge = 1 - Math.abs(n * 2.2);
      const vein = sstep(0.78, 0.97, ridge) + sstep(0.32, 0.55, n2) * 0.6;
      lavaVal.push([G.clamp(vein, 0, 1), 0.65 + n2 * 0.5]);
    }
    TX.lava = paint(N, (u, v) => { const [g, fine] = lavaVal[Math.floor(v * N) * N + Math.floor(u * N)]; const cr = 36 * fine, cg = 24 * fine, cb = 20 * fine; return [cr + (255 - cr) * g, cg + (140 - cg) * g * g, cb + (40 - cb) * g * g * g]; });
    TX.lavaE = paint(N, (u, v) => { const [g] = lavaVal[Math.floor(v * N) * N + Math.floor(u * N)]; return [255 * g, 120 * g * g + 30 * g, 25 * g * g * g]; });
    // aço escovado: riscos horizontais finos, manchas suaves e alguns arranhões
    TX.steel = paint(N, (u, v) => { const b = 0.62 + tileN(u * 0.2, v, 64, 21, 2) * 0.22 + tileN(u, v, 3, 5, 2) * 0.12; const sc = Math.abs(Math.sin(u * 40 + v * 7)) > 0.995 ? 0.25 : 0; const k = G.clamp(b + sc, 0, 1) * 255; return [k, k * 1.01, k * 1.05]; });
    // areia: grãos claros/escuros e ondulações de duna
    TX.sand = paint(N, (u, v) => { const rip = Math.sin((v * 9 + tileN(u, v, 3, 31, 2) * 1.4) * 6.2832) * 0.08; const gr = (Math.random() - 0.5) * 0.22; const k = G.clamp(0.82 + rip + gr + tileN(u, v, 8, 41, 2) * 0.12, 0, 1.1); return [Math.min(255, 236 * k), Math.min(255, 204 * k), Math.min(255, 142 * k)]; });
    // reflexo: céu quente em cima, horizonte claro, chão de terra embaixo (o aço precisa de algo para refletir)
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#9cc4e8'); gr.addColorStop(0.45, '#fff4dc'); gr.addColorStop(0.55, '#a08060'); gr.addColorStop(1, '#2a1f16');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 32);
    TX.env = new T.CanvasTexture(cv); TX.env.mapping = T.EquirectangularReflectionMapping; TX.env.colorSpace = T.SRGBColorSpace;
  }
  buildTextures();

  const M = {
    lavaRock: new T.MeshStandardMaterial({ color: 0xffffff, map: TX.lava, emissive: 0xffffff, emissiveMap: TX.lavaE, emissiveIntensity: 1.7, roughness: 0.85, flatShading: true }),
    lavaFlow: new T.MeshStandardMaterial({ color: 0xffffff, map: TX.lava, emissive: 0xffffff, emissiveMap: TX.lavaE, emissiveIntensity: 2.2, roughness: 0.6, side: T.DoubleSide }),
    cooled: new T.MeshStandardMaterial({ color: 0x4a3a32, map: TX.lava, emissive: 0xff4a10, emissiveMap: TX.lavaE, emissiveIntensity: 0.35, roughness: 0.95, flatShading: true }),
    glow: new T.MeshBasicMaterial({ color: 0xff7a1e, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }),
    steel: new T.MeshStandardMaterial({ color: 0xd2d6de, map: TX.steel, metalness: 0.88, roughness: 0.3, envMap: TX.env, envMapIntensity: 1.25 }),
    darkSteel: new T.MeshStandardMaterial({ color: 0x5a6070, map: TX.steel, metalness: 0.8, roughness: 0.4, envMap: TX.env, envMapIntensity: 0.9 }),
    sand: new T.MeshStandardMaterial({ color: 0xffffff, map: TX.sand, roughness: 1, flatShading: true }),
    sandSoft: new T.MeshStandardMaterial({ color: 0xffffff, map: TX.sand, roughness: 1, transparent: true, opacity: 0.9, side: T.DoubleSide }),
    eye: new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }),
  };
  // ---------- materiais animados por shader (um relógio só: FX.time) ----------
  // LAVA: os veios incandescentes correm por baixo da crosta em duas camadas e pulsam; uCool (0..1) esfria
  // de fora para dentro (a borda apaga primeiro, o miolo brilha mais tempo)
  function lavaShader(mat, cool) {
    mat.userData.cool = cool || { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = FX.time; sh.uniforms.uCool = mat.userData.cool;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uCool; varying vec3 vLp;')
        .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
  vec2 fa = vEmissiveMapUv + vec2(uTime * 0.035, uTime * 0.06);
  vec2 fb = vEmissiveMapUv * 1.7 - vec2(uTime * 0.05, uTime * 0.025);
  vec3 e1 = texture2D(emissiveMap, fa).rgb, e2 = texture2D(emissiveMap, fb).rgb;
  float pulse = 0.72 + 0.28 * sin(uTime * 2.6 + e2.r * 7.0 + vLp.x * 1.3);
  vec3 em = max(e1, e2 * 0.85) * pulse + e1 * e2 * 1.6;
  float rr = length(vLp.xz);
  float coolK = clamp(uCool * 1.6 - (1.0 - clamp(rr, 0.0, 1.0)) * 0.6, 0.0, 1.0);
  em *= 1.0 - coolK * 0.96;
  diffuseColor.rgb *= 1.0 - coolK * 0.45;
  totalEmissiveRadiance *= em;
#endif`);
    };
    mat.customProgramCacheKey = () => 'tf-lava'; mat.userData.noLow = true;
    return mat;
  }
  lavaShader(M.lavaRock); lavaShader(M.lavaFlow); lavaShader(M.cooled, { value: 0.55 });
  // cópia da lava com resfriamento próprio (poças, ondas)
  const lavaMat = (base = M.lavaFlow) => { const m = lavaShader(base.clone(), { value: 0 }); return m; };
  // degradê redondo (centro forte, borda zero): brilho de calor, halos
  TX.radial = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
  M.heat = new T.MeshBasicMaterial({ color: 0xff7a2a, map: TX.radial, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending });
  // bolha de lava: incha, treme e estoura soltando brasas e um respingo
  function lavaBubble(p, r) {
    const b = new T.Mesh(SPH, M.lavaFlow); b.position.copy(p); b.scale.setScalar(0.01);
    const at = p.clone();
    ent(b, G.rand(0.35, 0.6), (k) => {
      const s = r * G.E.out(Math.min(1, k / 0.85)) * (1 + Math.sin(k * 40) * 0.06); b.scale.set(s, s * 0.7, s);
      if (k >= 1 || k > 0.97) { FX.embers(at, 3, { size: 0.09, up: 1.3 }); FX.glow(at, 2, { color: 0xffb050, size: 0.12, speed: 1.5 }); return false; }
    });
  }
  // AÇO: uma faixa de brilho passa pela peça (parece luz correndo no metal) e a borda acende de leve
  function steelShader(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = FX.time;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float band = dot(vViewPosition, vec3(0.55, 0.9, 0.25)) * 1.4 - uTime * 3.2;
  float sh1 = pow(max(0.0, sin(band)), 24.0);
  float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * (sh1 * 0.85 + fr * 0.22);`);
    };
    mat.customProgramCacheKey = () => 'tf-steel'; mat.userData.noLow = true;
  }
  steelShader(M.steel); steelShader(M.darkSteel);

  TX.sandScroll = TX.sand.clone(); TX.sandScroll.needsUpdate = true;
  M.dustCone = new T.MeshBasicMaterial({ color: 0xf2dcae, map: TX.sandScroll, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending });
  M.tornado = new T.MeshStandardMaterial({ color: 0xe8cf98, map: TX.sandScroll, roughness: 1, transparent: true, opacity: 0.62, depthWrite: false, side: T.DoubleSide });
  G.TerraForja = { TX, M };

  const SPH = keep(new T.SphereGeometry(1, 14, 10));
  const CYL = keep(new T.CylinderGeometry(1, 1, 1, 10, 1)); // altura 1, centrada
  const DISC = keep(new T.CircleGeometry(1, 28)); DISC.rotateX(-Math.PI / 2);

  // pedra de lava (forma de pedra do jogo + textura de crosta incandescente)
  function lavaRock(size) { const m = new T.Mesh(FX.rockGeo(size, Math.max(1, FX.rockDetail(size) - 1)), M.lavaRock); m.castShadow = true; return m; }
  // cilindro entre dois pontos (braços, cabos)
  function between(mesh, a, b, r) { tv.copy(b).sub(a); const L = tv.length(); mesh.position.copy(a).addScaledVector(tv, 0.5); mesh.quaternion.setFromUnitVectors(Y, tv.normalize()); mesh.scale.set(r, Math.max(0.001, L), r); }
  // poça incandescente que esfria e vira pedra
  function lavaPool(pos, r, life, opt = {}) {
    const m = new T.Mesh(DISC, lavaMat()); m.position.copy(pos).setY(0.03); m.scale.set(0.01, 1, 0.01); m.rotation.y = Math.random() * 6.28; m.receiveShadow = true;
    const mat = m.material, coolU = mat.userData.cool;
    // brilho de calor: disco aditivo um pouco acima, que ondula (mais barato que distorcer a tela)
    const heat = low() ? null : new T.Mesh(DISC, M.heat); if (heat) { heat.position.y = 0.25; m.add(heat); }
    let bub = 0;
    const pe = ent(m, life, (k, dt, e) => {
      // espalha como líquido grosso: passa um pouco do tamanho e volta (sem crescer seco)
      const sp = G.E.back(Math.min(1, k * 7)); const s = r * Math.max(0.01, sp) * (1 + Math.sin(e.age * 3) * 0.02); m.scale.set(s, 1, s);
      const cool = sstep(0.45, 1, k); coolU.value = cool;
      if (heat) { heat.scale.set(1 + Math.sin(e.age * 5) * 0.04, 1, 1 + Math.cos(e.age * 4.3) * 0.04); heat.position.y = 0.25 + Math.sin(e.age * 3) * 0.05; heat.visible = cool < 0.6; }
      // bolhas que incham e estouram soltando brasas
      bub -= dt;
      if (bub <= 0 && cool < 0.5) { bub = G.rand(0.12, 0.35) * (low() ? 2.2 : 1); const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * s * 0.75; lavaBubble(tv.set(pos.x + Math.cos(a) * rr, 0.05, pos.z + Math.sin(a) * rr), 0.08 + Math.random() * 0.12 * r); }
      if (Math.random() < 0.25 * (1 - cool)) FX.embers(tv.set(pos.x + G.rand(-s, s) * 0.6, 0.1, pos.z + G.rand(-s, s) * 0.6), 1, { size: 0.1 });
      if (cool > 0.3 && cool < 0.95 && Math.random() < 0.12) FX.dustBillow(tv.set(pos.x + G.rand(-s, s) * 0.5, 0.2, pos.z + G.rand(-s, s) * 0.5), 1, { color: 0x6a605a, size: 0.6, alpha: 0.22, up: 1.2 });
      if (opt.tick) opt.tick(k, dt, e);
      if (k > 0.92) m.position.y = 0.03 - (k - 0.92) * 0.5;
    });
    pe.cleanup = () => mat.dispose();
    return pe;
  }

  // ======================================================================
  // RESSECAMENTO: o corpo seca e racha; recebe mais dano, anda mais devagar e perde vida aos poucos
  // ======================================================================
  // acumula até 3 níveis (cada reaplicação depois de 0,6s sobe um): +12% / +20% / +28% de dano recebido
  const DRY_VAL = [0, 0.12, 0.2, 0.28];
  G.dryApply = (f, t, val) => {
    if (!alive(f)) return;
    const old = f.buffs.dry, now = G.W.time;
    if (G.Clima && G.Clima.is && G.Clima.is('sandstorm')) t *= 1.5; // tempestade de areia: seca por mais tempo
    let st = old ? old.st : 0;
    if (!old || now - old.last > 0.6) st = Math.min(3, st + 1);
    if (old && old.st === st) { old.t = Math.max(old.t, t); return; } // mesmo nível: só renova o tempo (sem refazer o buff)
    const v = Math.max(DRY_VAL[st], val && st === 1 ? Math.min(val, 0.2) : 0);
    f.addBuff('dry', Math.max(t, old ? old.t : 0), {
      val: v, st, last: now, acc: 0, fx: 0,
      tick: (q, dt, b) => {
        if (q.state === 'dead') return;
        b.acc += dt; b.fx += dt;
        if (q.slowT < 0.1 + b.st * 0.05) q.slowT = 0.1 + b.st * 0.05;
        // lascas de pele seca e areia escorrendo (mais forte em níveis altos)
        if (b.fx > (low() ? 0.32 : 0.16) / b.st) {
          b.fx = 0;
          const y = q.pos.y + G.rand(0.4, 1.7);
          FX.grains(tv.set(q.pos.x + G.rand(-0.25, 0.25), y, q.pos.z + G.rand(-0.25, 0.25)), 1 + b.st, { spread: 0.12, up: -0.3, color: 0xc9a46a, size: 0.07, grav: 7 });
          if (Math.random() < 0.3) FX.dustBillow(tv.set(q.pos.x, y - 0.3, q.pos.z), 1, { color: 0xcdb084, size: 0.4, life: 0.9 });
        }
        if (b.acc >= 0.5) {
          b.acc = 0; q.hp -= 1 + b.st; q.chi = Math.max(0, q.chi - 1.5);
          if (q.hp <= 0 && q.remote) q.hp = 1;
          if (q.hp <= 0) { q.hp = 0; q.die(G.fwd(q.yaw).multiplyScalar(-1), {}); }
        }
      },
    });
    FX.text(f.pos.clone().setY(f.pos.y + 2.3), st > 1 ? 'ressecado ' + 'I'.repeat(st) : 'ressecado', 'earth');
    FX.grains(f.pos.clone().setY(f.pos.y + 1.2), low() ? 6 : 14, { spread: 0.4, up: 1.2, color: 0xd8b47a, size: 0.08 });
  };
  // golpes com "dry" (segundos) ressecam quem acertam durante a janela do golpe (inclui projéteis disparados nele)
  {
    const fire0 = G.Fighter.prototype.fire;
    G.Fighter.prototype.fire = function (ev) {
      const m = this.move;
      if (m && m.dry) { this._dryUntil = G.W.time + (m.dryWin || 3); this._dryT = m.dry; }
      return fire0.call(this, ev);
    };
    const hit0 = G.hit;
    G.hit = (tgt, o) => {
      const r = hit0(tgt, o);
      const s = o && o.src;
      if (s && s !== tgt && s._dryUntil > G.W.time && (r === 'hit' || r === 'armor' || r === 'sa') && tgt && tgt.state !== 'dead') G.dryApply(tgt, s._dryT || 4);
      return r;
    };
  }

  // ======================================================================
  // LAVA
  // ======================================================================
  // Dilúvio de Magma: meteoros de lava por TODA a arena; alguns procuram os inimigos
  A.tlMagmaRain = (c, p) => {
    const n = low() ? Math.round((p.n || 30) * 0.6) : p.n || 30, span = p.span || 3.4, R = G.ARENA_R - 1;
    FX.screen('rgba(255,90,20,.35)', 0.6); G.SFX.play('rumble'); FX.shake(0.4);
    // brasas sobem do chão na arena inteira, avisando o que vem
    for (let i = 0; i < (low() ? 8 : 18); i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * R; FX.flame(tv.set(Math.cos(a) * r, 0.2, Math.sin(a) * r), 2, { size: 0.35, up: 4 }); }
    for (let i = 0; i < n; i++) {
      const wait = 0.35 + (i / n) * span + G.rand(-0.08, 0.08);
      G.W.later(wait, () => {
        if (c.state === 'dead') return;
        const list = foes(c);
        let tgt;
        if (list.length && Math.random() < 0.34) { const f = G.pick(list); tgt = f.pos.clone().addScaledVector(f.vel, 0.55).add(tv.set(G.rand(-1.2, 1.2), 0, G.rand(-1.2, 1.2))).setY(0); }
        else { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * R; tgt = new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); }
        inArena(tgt, 0.6);
        const size = (p.size || 0.55) * G.rand(0.75, 1.3), fall = 0.6;
        FX.marker(tgt, size * 2.4, fall, 0x7a1c00);
        const start = tgt.clone().add(new T.Vector3(G.rand(-4, 4), 18, G.rand(-4, 4)));
        const vel = tgt.clone().sub(start).multiplyScalar(1 / fall);
        const grp = new T.Group(); const rock = lavaRock(size); grp.add(rock);
        const halo = new T.Mesh(SPH, M.glow); halo.scale.setScalar(size * 1.5); grp.add(halo);
        grp.position.copy(start);
        let flying = true;
        if (!low() && i % 2 === 0) FX.ribbon(() => (flying ? grp.position : null), { color: 0xff6a1a, w: size * 0.9, n: 12, alpha: 0.75 });
        ent(grp, fall, (k, dt) => {
          grp.position.addScaledVector(vel, dt); rock.rotation.x += dt * 9; rock.rotation.z += dt * 6;
          halo.scale.setScalar(size * (1.4 + Math.sin(k * 40) * 0.12));
          FX.flame(grp.position, 1, { size: size * 0.9, up: 0.5, spread: 0.4 });
          if (Math.random() < 0.7) FX.embers(grp.position, 1, { size: 0.11, up: 0.3, spread: 0.3 });
          if (!low() && Math.random() < 0.4) FX.dust(grp.position, 1, { color: 0x3a3030, up: 0.4, size: size * 1.4, alpha: 0.35 });
          if (k >= 1 || grp.position.y <= size * 0.3) {
            impact(); return false;
          }
        }, c);
        let done = false;
        function impact() {
          if (done) return; done = true; flying = false;
          const q = tgt;
          FX.flame(q.clone().setY(0.3), low() ? 6 : 12, { spread: 1.4, size: 0.6, up: 3.5, smoke: 3 });
          FX.sparks(q.clone().setY(0.3), 10, { color: 0xffc060, speed: 7, size: 0.13, noFlash: true }); FX.embers(q.clone().setY(0.2), 8, { up: 1.6, spread: 1 });
          FX.dustBillow(q.clone().setY(0.3), 3, { color: 0x4a403a, size: 1, alpha: 0.3, up: 1.5 });
          FX.debris(q.clone().setY(0.2), 4, { speed: 7, size: 0.9 }); FX.crack(q, size * 4.2, 3); FX.ring(q.clone().setY(0.08), 0.3, size * 3.2, 0.35, { color: 0xff8a2a, alpha: 0.7 });
          FX.shake(0.22); G.SFX.play(Math.random() < 0.5 ? 'boom' : 'rock', 0.45);
          for (const f of foes(c)) if (flatD(f.pos, q) < size + 1.25 && f.pos.y < 2) strike(c, f, { dmg: p.dmg || 26, kb: 5, up: 5, stun: 0.4, burn: p.burn || 2, burnDps: 10 }, q);
          if (i % 2 === 0) lavaPool(q, size * 1.9, 2.4, { tick: (k2, dt2, e) => { e.tk = (e.tk || 0) - dt2; if (e.tk > 0 || k2 > 0.55) return; e.tk = 0.4; for (const f of foes(c)) if (flatD(f.pos, q) < size * 1.9 && f.pos.y < 0.4) G.hit(f, { src: c, dmg: 4, kb: 0, minor: true, stun: 0, el: 'earth' }); } });
        }
      }, c);
    }
  };

  // Onda de Magma: uma muralha de lava rola em frente e deixa um rastro que esfria e vira pedra
  A.tlLavaWave = (c, p) => {
    const dir = dirTo(c.pos, c.aimPos(0.2)), w = p.w || 3.2, len = p.len || 14, spd = p.spd || 12;
    const start = c.pos.clone().addScaledVector(dir, 1.2).setY(0);
    const geo = new T.CylinderGeometry(1, 1, 1, low() ? 10 : 18, 1, true, 0, Math.PI); geo.rotateZ(Math.PI / 2); // meia-calha deitada
    const crest = new T.Mesh(geo, M.lavaFlow); crest.castShadow = true;
    const grp = new T.Group(); grp.add(crest); grp.position.copy(start); grp.rotation.y = Math.atan2(dir.x, dir.z);
    const hitSet = new Set(); let dist = 0, acc = 0;
    G.SFX.play('fire', 0.8); G.SFX.play('rumble', 0.6);
    ent(grp, len / spd + 0.4, (k, dt) => {
      const d = spd * dt; dist += d; acc += d;
      if (dist < len) grp.position.addScaledVector(dir, d);
      const grow = Math.min(1, dist / 2.5), fade = dist > len ? Math.max(0, 1 - (dist - len) / 3) : 1;
      const h = (p.h || 1.9) * grow * fade;
      crest.scale.set(w / 2 * (0.8 + grow * 0.2), w, h); crest.position.y = 0; crest.rotation.x = -0.25 + Math.sin(dist * 2) * 0.05;
      TX.lava.offset.y -= dt * 0.6; TX.lavaE.offset.y -= dt * 0.6;
      if (acc > 1.0) { acc = 0; lavaPool(grp.position.clone().addScaledVector(dir, -0.6), w * 0.42, 2.8); }
      FX.flame(tv.copy(grp.position).add(tv2.set(G.rand(-1, 1) * w * 0.4, 0, 0).applyAxisAngle(Y, grp.rotation.y)).setY(h * 0.8), low() ? 1 : 3, { size: 0.5, up: 2.5, spread: 0.6 });
      for (const f of foes(c)) {
        if (hitSet.has(f) || f.pos.y > h + 0.6) continue;
        tv.copy(f.pos).sub(grp.position); const fw = tv.dot(dir), sd = Math.abs(tv.x * dir.z - tv.z * dir.x);
        if (Math.abs(fw) < 0.9 && sd < w / 2 + 0.3) { hitSet.add(f); strike(c, f, { dmg: p.dmg || 44, kb: 11, up: 5, heavy: true, burn: 3, burnDps: 10, dir }, grp.position); }
      }
      if (fade <= 0) return false;
    }, c);
  };

  // Chão Derretido: o chão sob o inimigo vira lava (prende e queima) e depois endurece em pedra
  A.tlMeltFloor = (c, p) => {
    const ctr = inArena(c.aimPos(0.35).setY(0)), r = p.r || 2.3, melt = 2.0;
    FX.marker(ctr, r, 0.45, 0x8a2000); FX.crack(ctr, r * 2.2, 3); G.SFX.play('rumble', 0.6);
    G.W.later(0.45, () => {
      G.SFX.play('fire', 0.7);
      lavaPool(ctr, r, melt + 0.8, {
        tick: (k, dt, e) => {
          e.tk = (e.tk || 0) - dt;
          const hot = e.age < melt;
          for (const f of foes(c)) {
            if (flatD(f.pos, ctr) > r + 0.2 || f.pos.y > 0.6) continue;
            if (hot) { f.slowT = Math.max(f.slowT, 0.3); if (e.tk <= 0) G.hit(f, { src: c, dmg: p.tick || 7, kb: 0, minor: true, stun: 0.1, el: 'earth' }); }
          }
          if (e.tk <= 0) e.tk = 0.3;
          if (!e.hard && e.age >= melt) { // endurece: quem ainda estiver dentro fica preso na pedra
            e.hard = true; G.SFX.play('crack'); FX.shake(0.35);
            for (let i = 0; i < (low() ? 6 : 10); i++) { const a = (i / 10) * 6.28, m = new T.Mesh(FX.rockGeo(0.32, 1), M.cooled); m.position.set(ctr.x + Math.cos(a) * r * 0.75, 0, ctr.z + Math.sin(a) * r * 0.75); m.scale.set(1, 1.6, 1); ent(m, 1.6, (q) => { m.position.y = q < 0.1 ? G.lerp(-0.5, 0.2, q / 0.1) : q > 0.85 ? G.lerp(0.2, -0.6, (q - 0.85) / 0.15) : 0.2; }); }
            for (const f of foes(c)) if (flatD(f.pos, ctr) < r + 0.2 && f.pos.y < 0.6) { const res = strike(c, f, { dmg: p.dmg || 34, kb: 0, up: 0, stun: 0.6, ub: true }, ctr); if (ok(res) || res === 'armor' || res === 'sa') f.rootT = Math.max(f.rootT, p.root || 1.4); }
          }
        },
      });
    }, c);
  };

  // Discos de Obsidiana: discos derretidos giram em leque e queimam
  A.tlObsidian = (c, p) => {
    const n = p.n || 3;
    for (let i = 0; i < n; i++) G.W.later(i * 0.12, () => {
      if (c.state === 'dead') return;
      const grp = new T.Group();
      const g = new T.CylinderGeometry(0.42, 0.42, 0.07, low() ? 14 : 22, 1); const disc = new T.Mesh(g, M.lavaRock); disc.rotation.x = 0.25; grp.add(disc);
      const rim = new T.Mesh(SPH, M.glow); rim.scale.set(0.55, 0.08, 0.55); grp.add(rim);
      const hp = c.handPos(i % 2 ? 'L' : 'R').add(c.fwdV.multiplyScalar(0.4));
      const pr = new G.Proj({ mesh: grp, owner: c, el: 'earth', phase: 'fly', pos: hp, spd: p.spd || 26, dmg: p.dmg || 24, kb: 4, up: 1, r: 0.45, life: 1.6, ang: (i - (n - 1) / 2) * 0.22, home: 1.2, lead: 0.25, burn: 1.5, burnDps: 12 });
      pr.spinV.set(0, 28, 0);
      FX.ribbon(() => (pr.dead ? null : pr.pos), { color: 0xff7a2a, w: 0.32, n: 14, alpha: 0.6 });
      pr.trail = (q) => { if (Math.random() < 0.6) FX.embers(q.pos, 1, { size: 0.1, up: 0.4, spread: 0.2 }); };
      pr.onDie = (q) => { FX.flame(q.pos, 6, { spread: 1, size: 0.5 }); FX.sparks(q.pos, 8, { color: 0xffa040, speed: 6, noFlash: true }); FX.debris(q.pos, 3, { speed: 4, size: 0.5 }); G.SFX.play('crack', 0.5); };
      pr.launch(); G.W.add(pr); G.SFX.play('fire', 0.4);
    }, c);
  };

  // ======================================================================
  // METAL
  // ======================================================================
  // Chicote de Cabos: dois cabos de aço saem dos pulsos, laçam o inimigo e puxam
  A.tlCable = (c, p) => {
    const range = p.range || 11;
    const o = foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0];
    const tgtPt = o ? o.pos.clone().setY(o.pos.y + 1.1) : c.front(range, 1.1);
    const dist = Math.min(range, c.pos.distanceTo(tgtPt));
    const can = o && dist < range && Math.abs(G.fwd(c.yaw).angleTo(dirTo(c.pos, o.pos))) < 0.9;
    const cables = ['L', 'R'].map((s) => { const m = new T.Mesh(CYL, M.steel); m.castShadow = true; return { s, m }; });
    const tip = cables.map(() => { const t = new T.Mesh(new T.ConeGeometry(0.07, 0.22, 6), M.darkSteel); return t; });
    const grp = new T.Group(); cables.forEach((q, i) => { grp.add(q.m); grp.add(tip[i]); });
    let hooked = false, tried = false;
    G.SFX.play('clatter', 0.6);
    ent(grp, 0.9, (k) => {
      const out = k < 0.25 ? G.E.out(k / 0.25) : hooked ? 1 : Math.max(0, 1 - (k - 0.25) / 0.3);
      const end = hooked && o ? o.pos.clone().setY(o.pos.y + 1.1) : c.handPos('R').lerp(can ? tgtPt : c.front(dist, 1.1), 1);
      cables.forEach((q, i) => {
        const a = c.handPos(q.s), b = a.clone().lerp(end.clone().add(tv2.set(0, (i - 0.5) * 0.25, 0)), out);
        between(q.m, a, b, 0.028); tip[i].position.copy(b); tip[i].quaternion.copy(q.m.quaternion);
      });
      if (!tried && can && k >= 0.25) {
        tried = true; hooked = true;
        const res = strike(c, o, { dmg: p.dmg || 28, kb: 0, up: 0, stun: 0.7, ub: true }, c.pos);
        G.SFX.play('block', 0.8); FX.sparks(o.pos.clone().setY(o.pos.y + 1.1), 12, { speed: 7 });
        if (ok(res) || res === 'armor') { const d = dirTo(o.pos, c.pos); const pull = Math.max(0, flatD(o.pos, c.pos) - 1.6) * 3.2; o.vel.x += d.x * pull; o.vel.z += d.z * pull; o.vel.y = Math.max(o.vel.y, 2.5); o.grounded = false; }
      }
      if (hooked && k > 0.6) hooked = false;
    }, c);
  };

  // Couraça de Aço: o corpo vira metal (quase não sente os golpes, mas fica pesado e lento)
  A.tlIronHide = (c, p) => {
    const t = p.t || 4;
    const parts = [];
    const add = (j, sx, sy, sz, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(sx, sy, sz, 1, 1, 1), M.steel); b.position.set(x, y, z); b.scale.setScalar(0.01); c.rig.j[j].add(b); parts.push(b); };
    add('chest', 0.34, 0.26, 0.08, 0, 0.12, 0.13); add('chest', 0.3, 0.22, 0.08, 0, 0.12, -0.12);
    add('armL', 0.12, 0.2, 0.12, 0, -0.14, 0); add('armR', 0.12, 0.2, 0.12, 0, -0.14, 0); add('foreL', 0.1, 0.2, 0.1, 0, -0.13, 0); add('foreR', 0.1, 0.2, 0.1, 0, -0.13, 0);
    add('legL', 0.13, 0.26, 0.13, 0, -0.2, 0.02); add('legR', 0.13, 0.26, 0.13, 0, -0.2, 0.02); add('shinL', 0.11, 0.24, 0.12, 0, -0.2, 0.03); add('shinR', 0.11, 0.24, 0.12, 0, -0.2, 0.03);
    add('head', 0.24, 0.1, 0.26, 0, 0.14, 0.01);
    let age = 0;
    c.addBuff('ironSkin', t, {
      tick: (f, dt) => { age += dt; const s = Math.min(1, age / 0.3); for (const b of parts) b.scale.setScalar(s); if (f.slowT < 0.12) f.slowT = 0.12; if (!low() && Math.random() < 0.06) FX.glow(f.pos.clone().setY(f.pos.y + G.rand(0.5, 1.6)), 1, { color: 0xeaf2ff, size: 0.1, speed: 1 }); },
      end: () => { for (const b of parts) { const wp = b.getWorldPosition(new T.Vector3()); b.parent && b.parent.remove(b); b.geometry.dispose(); FX.glow(wp, 2, { color: 0xdfe8ff, size: 0.12, speed: 3 }); } G.SFX.play('clatter', 0.5); },
    });
    c.addBuff('armor', t, { val: p.val || 0.65 });
    FX.ring(c.pos.clone().setY(1), 0.3, 2.4, 0.35, { color: 0xe8f0ff, alpha: 0.7 }); FX.sparks(c.pos.clone().setY(1.1), 16, { speed: 6 });
    G.SFX.play('clatter'); G.SFX.play('block', 0.7); FX.shake(0.3);
  };

  // Leque de Lâminas: tiras de aço saem dos braceletes, giram e disparam
  A.tlBlades = (c, p) => {
    const n = p.n || 7;
    for (let i = 0; i < n; i++) {
      const blade = new T.Mesh(new T.BoxGeometry(0.06, 0.02, 0.7), M.steel); blade.castShadow = true;
      const a = (i / (n - 1) - 0.5) * 2.4;
      const off = new T.Vector3(Math.sin(a) * 1.1, 1.5 + Math.cos(a * 2) * 0.25, 0.5);
      const hold = off.clone().applyAxisAngle(Y, c.yaw).add(c.pos);
      const start = c.handPos(i % 2 ? 'L' : 'R');
      const pr = new G.Proj({ mesh: blade, owner: c, el: 'earth', phase: 'rise', pos: start.clone(), start, hold, follow: off, riseT: 0.18, holdT: 0.12 + i * 0.05, spd: p.spd || 34, dmg: p.dmg || 11, kb: 1.5, up: 0, stun: 0.25, r: 0.25, life: 1.4, home: i >= n - 2 ? 2.5 : 0.4, lead: 0.2, ang: (i - (n - 1) / 2) * 0.05 });
      pr.spinV.set(0, 0, 0);
      pr.vis = (q, dt) => { if (q.phase === 'fly') q.mesh.lookAt(tv.copy(q.pos).add(q.vel)); else { q.mesh.lookAt(q.owner.opp.pos.clone().setY(1)); q.mesh.rotateZ(q.t * 20); } };
      FX.ribbon(() => (pr.dead ? null : pr.pos), { color: 0xcfe2ff, w: 0.12, n: 12, alpha: 0.55 });
      pr.onDie = (q) => { FX.sparks(q.pos, 7, { speed: 8 }); G.SFX.play('block', 0.25); };
      G.W.add(pr);
    }
    G.SFX.play('clatter', 0.7);
  };

  // Martelo do Gigante: um martelo de pedra cintado de ferro nasce do chão, sobe e esmaga
  A.tlHammer = (c, p) => {
    const yaw = c.yaw, fw = G.fwd(yaw), dist = Math.min(p.reach || 5, Math.max(2.5, flatD(c.pos, c.aimPos(0.3))));
    const pivot = c.pos.clone().addScaledVector(G.right(yaw), 1.2).setY(0);
    const hit = c.pos.clone().addScaledVector(fw, dist).setY(0);
    const L = Math.hypot(dist, 1.2) - 0.2;
    const grp = new T.Group(); grp.position.copy(pivot); grp.rotation.y = Math.atan2(hit.x - pivot.x, hit.z - pivot.z);
    const arm = new T.Group(); grp.add(arm);
    const lo = low();
    const hg = FX.chisel(new T.CylinderGeometry(0.22, 0.3, L, lo ? 7 : 10, lo ? 3 : 6), 0.05); hg.translate(0, L / 2, 0);
    const handle = new T.Mesh(hg, FX.rockMatV(0x7b6a52)); handle.castShadow = true; arm.add(handle);
    const headG = FX.chisel(new T.BoxGeometry(1.5, 1.2, 2.4, lo ? 3 : 6, lo ? 3 : 5, lo ? 4 : 8), 0.1); const head = new T.Mesh(headG, FX.rockMatV(0x8a7458)); head.position.y = L; head.castShadow = true; arm.add(head);
    for (const z of [-0.85, 0.85]) { const band = new T.Mesh(new T.BoxGeometry(1.62, 1.32, 0.18), M.darkSteel); band.position.set(0, L, z); arm.add(band); }
    const ring = new T.Mesh(new T.TorusGeometry(0.33, 0.07, 6, 14), M.steel); ring.rotation.x = Math.PI / 2; ring.position.y = L * 0.15; arm.add(ring);
    arm.scale.setScalar(0.01);
    let slammed = false;
    FX.crack(pivot, 3, 3); FX.dust(pivot, 14, { spread: 1.6 }); G.SFX.play('rumble');
    ent(grp, 2.1, (k) => {
      const t = k * 2.1;
      const rise = G.E.back(Math.min(1, t / 0.4));
      const sq = t >= 0.95 ? Math.exp(-(t - 0.95) * 9) * Math.cos((t - 0.95) * 32) * 0.14 : 0; // achata e balança no impacto
      arm.scale.set(Math.max(0.01, rise) * (1 + sq), Math.max(0.01, rise) * (1 - sq), Math.max(0.01, rise) * (1 + sq));
      let ang; // 0 = de pé, +PI/2 = deitado na direção do alvo
      if (t < 0.4) ang = -0.15;
      else if (t < 0.75) ang = G.lerp(-0.15, -0.65, G.E.out((t - 0.4) / 0.35)); // puxa para trás
      else if (t < 0.95) ang = G.lerp(-0.65, Math.PI / 2, G.E.in ? G.E.in((t - 0.75) / 0.2) : ((t - 0.75) / 0.2) ** 2);
      else ang = Math.PI / 2 - Math.max(0, Math.sin((t - 0.95) * 18)) * 0.06 * Math.max(0, 1 - (t - 0.95) * 4);
      arm.rotation.x = ang;
      if (!slammed && t >= 0.95) {
        slammed = true;
        FX.shake(0.9); G.SFX.play('heavy'); G.SFX.play('rumble');
        FX.crack(hit, 5, 4); FX.dust(hit, 14, { spread: 3 }); FX.dustBillow(hit.clone().setY(0.3), 6, { spread: 2.4, size: 1.4, color: 0xa88e6a }); FX.debris(hit.clone().setY(0.4), 12, { speed: 9, size: 1.2 });
        FX.sparks(hit.clone().setY(0.5), 22, { speed: 11, size: 0.11 });        FX.ring(hit.clone().setY(0.1), 0.5, 4.2, 0.45, { color: 0x8a6a45, alpha: 0.6, normal: true });
        for (const f of foes(c)) if (flatD(f.pos, hit) < (p.r || 2.4) && f.pos.y < 3) strike(c, f, { dmg: p.dmg || 82, kb: 9, up: 9, heavy: true, ub: true }, hit);
        if (A.quake) A.quake(c, { at: hit.clone(), r1: 5, dmg: 18, up: 4, kb: 4, spd: 16, quiet: true });
      }
      if (t > 1.5) { grp.position.y = -(t - 1.5) * 4; if (Math.random() < 0.5) FX.dust(hit, 2, { spread: 2 }); }
    }, c);
  };

  // ======================================================================
  // ROCHA (técnicas avulsas)
  // ======================================================================
  // Fenda Engolidora: o chão se abre numa fenda sob o inimigo; as bordas sobem e se fecham com tudo
  A.tlRift = (c, p) => {
    const ctr = inArena(c.aimPos(0.3).setY(0)), dir = dirTo(c.pos, ctr), side = new T.Vector3(dir.z, 0, -dir.x), len = p.len || 6;
    const grp = new T.Group(); grp.position.copy(ctr); grp.rotation.y = Math.atan2(dir.x, dir.z);
    const lo = low();
    const lips = [-1, 1].map((s) => {
      const g = FX.chisel(new T.BoxGeometry(0.9, 2.2, len, lo ? 3 : 5, lo ? 3 : 5, lo ? 6 : 12), 0.12); g.translate(0, 1.1, 0);
      const m = new T.Mesh(g, FX.rockMatV(0x7b6a52)); m.castShadow = true; m.position.set(s * 1.1, -2.3, 0); grp.add(m); return { m, s };
    });
    const pit = new T.Mesh(new T.PlaneGeometry(1.8, len), new T.MeshBasicMaterial({ color: 0x0a0604, transparent: true, opacity: 0, depthWrite: false })); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.025; grp.add(pit);
    FX.crack(ctr, len * 0.9, 3); FX.marker(ctr, 1.4, 0.4, 0x2a0e00); G.SFX.play('rumble');
    const caught = new Set(); let shut = false;
    ent(grp, 2.0, (k) => {
      const t = k * 2.0;
      pit.material.opacity = Math.min(0.92, t * 3) * (t > 1.6 ? Math.max(0, 1 - (t - 1.6) * 3) : 1);
      for (const L of lips) {
        if (t < 0.35) { L.m.position.y = G.lerp(-2.3, 0, G.E.out(t / 0.35)); L.m.rotation.z = L.s * 0.45 * (t / 0.35); }
        else if (t < 0.8) { L.m.position.y = 0; L.m.rotation.z = L.s * 0.45; }
        else if (t < 0.95) { const u = (t - 0.8) / 0.15; L.m.rotation.z = L.s * 0.45 * (1 - u * u); L.m.position.x = L.s * G.lerp(1.1, 0.48, u * u); }
        else if (t > 1.4) L.m.position.y = -(t - 1.4) * 4;
      }
      if (t > 0.3 && t < 0.8) for (const f of foes(c)) { // quem está na fenda afunda e fica preso
        tv.copy(f.pos).sub(ctr); if (Math.abs(tv.dot(dir)) < len / 2 && Math.abs(tv.dot(side)) < 1.1 && f.pos.y < 0.8) { caught.add(f); f.rootT = Math.max(f.rootT, 0.25); f.slowT = Math.max(f.slowT, 0.3); if (Math.random() < 0.3) FX.dust(f.pos, 2, { spread: 0.6 }); }
      }
      if (!shut && t >= 0.95) {
        shut = true; FX.shake(0.85); G.SFX.play('heavy'); G.SFX.play('crack');
        FX.dust(ctr, 22, { spread: len * 0.5 }); FX.debris(ctr.clone().setY(0.8), 10, { speed: 7, size: 1 });
        for (const f of caught) strike(c, f, { dmg: p.dmg || 88, kb: 4, up: 11, heavy: true, ub: true }, ctr);
      }
    }, c);
  };

  // Bala de Pedra Giratória: pedra pontuda que gira muito rápido, carregada na palma e disparada
  const bulletGeo = (() => {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new T.Vector2(Math.max(0.001, 0.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) * (t > 0.8 ? 1 - (t - 0.8) * 1.2 : 1)), t * 0.9 - 0.45)); }
    const g = new T.LatheGeometry(pts, 10); g.rotateX(Math.PI / 2); // ponta para +z
    return keep(FX.chisel(g, 0.012));
  })();
  A.tlStoneBullet = (c, p) => {
    const outer = new T.Group(), inner = new T.Mesh(bulletGeo, FX.rockMatV(0x5e5248)); inner.castShadow = true; outer.add(inner);
    const halo = new T.Mesh(keep(new T.TorusGeometry(0.32, 0.03, 4, 18)), new T.MeshBasicMaterial({ color: 0xf4e6c8, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); outer.add(halo);
    const hold = c.front(0.9, 1.25);
    const charge = p.charge || 0.5;
    const pr = new G.Proj({ mesh: outer, owner: c, el: 'earth', phase: 'rise', pos: c.handPos('R'), start: c.handPos('R'), hold, follow: new T.Vector3(0, 1.25, 0.9), riseT: 0.08, holdT: charge, spd: p.spd || 58, dmg: p.dmg || 72, kb: 13, up: 3, heavy: true, r: 0.24, life: 1.2, pierce: true, lead: 0.15, clash: true });
    pr.spinV.set(0, 0, 0);
    let spin = 0;
    pr.vis = (q, dt) => {
      if (q.phase === 'fly') outer.lookAt(tv.copy(q.pos).add(q.vel)); else outer.lookAt(q.owner.opp.pos.clone().setY(1));
      spin += dt * (q.phase === 'fly' ? 70 : 10 + q.t * 90); inner.rotation.z = spin;
      const s = q.phase === 'fly' ? 1 : Math.min(1, q.t * 2); inner.scale.setScalar(s);
      halo.scale.setScalar(q.phase === 'fly' ? 1.2 : 0.6 + Math.sin(q.t * 30) * 0.15); halo.material.opacity = q.phase === 'fly' ? 0.25 : 0.7;
      if (q.phase !== 'fly' && Math.random() < 0.5) FX.dust(q.pos, 1, { spread: 0.4, up: 0, size: 0.25, alpha: 0.4, color: 0xcbb898 });
    };
    pr.onLaunch = () => { G.SFX.play('gust', 0.8); FX.ring(pr.pos.clone(), 0.2, 1.4, 0.25, { vertical: pr.vel.clone(), color: 0xf4e6c8 }); FX.shake(0.25); };
    let acc = 0;
    pr.trail = (q, dt) => { acc += dt; if (acc > 0.05) { acc = 0; FX.ring(q.pos.clone(), 0.1, 0.7, 0.2, { vertical: q.vel.clone(), color: 0xf4e6c8, alpha: 0.35 }); } if (!low()) FX.streak(q.pos.clone(), q.vel.clone().multiplyScalar(-1), 2.4, { color: 0xf8f0dc, alpha: 0.45, life: 0.12, w: 0.8 }); };
    G.W.add(pr); G.SFX.play('rock', 0.6);
  };

  // ======================================================================
  // AREIA VIVA
  // ======================================================================
  // Pirâmide de Poeira: rajada cônica de pó que termina num quadrado (a base esmaga o chão em quadrado)
  A.tlDustCone = (c, p) => {
    const L = p.len || 9, half = p.half || 2.4, dur = p.dur || 1.0;
    const yaw = c.yaw, fw = G.fwd(yaw), base = c.pos.clone().setY(c.pos.y + 1.2).addScaledVector(fw, 0.6);
    const mk = (mat, sc) => { const g = new T.ConeGeometry(1, 1, 4, 1, true); g.rotateY(Math.PI / 4); g.translate(0, -0.5, 0); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, mat); m.userData.sc = sc; return m; }; // ponta na origem, base quadrada em +z
    const grp = new T.Group(); grp.position.copy(base); grp.rotation.y = yaw;
    const outer = mk(M.dustCone, 1), inner = mk(M.dustCone.clone(), 0.55); inner.material.opacity = 0.6; inner.material.color.set(0xfff3d6);
    grp.add(outer, inner);
    const sq = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); grp.add(sq);
    const edge = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(2, 2)), new T.LineBasicMaterial({ color: 0xfff8e0, transparent: true, opacity: 0 })); grp.add(edge);
    const hitAcc = new Map(); let stamped = false;
    G.SFX.play('wind', 0.9); G.SFX.play('gust', 0.7);
    ent(grp, dur + 0.35, (k, dt) => {
      const t = k * (dur + 0.35);
      const grow = G.E.out(Math.min(1, t / 0.22)), fade = t > dur ? Math.max(0, 1 - (t - dur) / 0.35) : 1;
      const l = L * grow;
      for (const m of [outer, inner]) { const s = m.userData.sc; m.scale.set(half * s * grow, half * s * grow, l); }
      outer.material.opacity = 0.42 * fade * (0.85 + Math.sin(t * 40) * 0.15); inner.material.opacity = 0.55 * fade;
      TX.sandScroll.offset.y -= dt * 3.2;
      sq.position.z = l; sq.scale.set(half * grow, half * grow, 1); sq.material.opacity = 0.35 * fade * grow;
      edge.position.z = l + 0.01; edge.scale.copy(sq.scale); edge.material.opacity = 0.9 * fade * grow;
      // pó correndo por dentro da pirâmide
      for (let i = 0; i < (low() ? 2 : 5); i++) {
        const z = Math.random() * l, w = (z / L) * half;
        tv.set(G.rand(-w, w), G.rand(-w, w), z).applyAxisAngle(Y, yaw).add(base);
        FX.dustS.emit(tv.clone(), fw.clone().multiplyScalar(G.rand(10, 18)), 0.35, 0.3, 1.1, G.pick([0xe9d2a0, 0xf6e7c4, 0xcfb27a]), 0.45, 0, 1.5);
      }
      // acerto: quem está dentro da pirâmide (frente, e lados que crescem com a distância)
      if (fade > 0.2) for (const f of foes(c)) {
        tv.set(f.pos.x - base.x, f.pos.y + 1 - base.y, f.pos.z - base.z).applyAxisAngle(Y, -yaw);
        const w = (tv.z / L) * half + 0.35;
        if (tv.z < 0.2 || tv.z > l + 0.4 || Math.abs(tv.x) > w || Math.abs(tv.y) > w + 0.4) continue;
        const a = (hitAcc.get(f) || 0) - dt; hitAcc.set(f, a);
        if (a <= 0) { hitAcc.set(f, 0.2); strike(c, f, { dmg: p.tick || 8, kb: 2.5, up: 0.5, stun: 0.25, minor: true, dir: fw }, base); f.vel.x += fw.x * 2; f.vel.z += fw.z * 2; }
      }
      // término quadrado: a base da pirâmide afunda o chão num quadrado
      if (!stamped && t >= dur * 0.75) {
        stamped = true;
        const end = c.pos.clone().addScaledVector(fw, 0.6 + L).setY(0);
        const box = new T.Mesh(new T.PlaneGeometry(half * 2, half * 2), new T.MeshBasicMaterial({ map: FX.crackTex, color: 0x6a5238, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
        box.rotation.x = -Math.PI / 2; box.rotation.z = -yaw; box.position.copy(end).setY(0.02);
        const rim = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(half * 2, half * 2)), new T.LineBasicMaterial({ color: 0x3a2a1a, transparent: true })); rim.rotation.copy(box.rotation); rim.position.copy(end).setY(0.04);
        FX.temp(box, 3.5, (e, q) => { box.material.opacity = q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1; });
        FX.temp(rim, 3.5, (e, q) => { rim.material.opacity = q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1; });
        for (let i = 0; i < 4; i++) { const a = yaw + Math.PI / 4 + i * Math.PI / 2; FX.dust(end.clone().add(tv2.set(Math.sin(a) * half * 1.3, 0, Math.cos(a) * half * 1.3)), 6, { spread: 1.2, color: 0xd8c08a, up: 3 }); }
        FX.dust(end, 18, { spread: half * 1.3, color: 0xe2cc98, up: 3.5 }); FX.shake(0.5); G.SFX.play('boom', 0.6);
        for (const f of foes(c)) { tv.copy(f.pos).sub(end).applyAxisAngle(Y, -yaw); if (Math.abs(tv.x) < half + 0.3 && Math.abs(tv.z) < half + 0.3 && f.pos.y < 2.5) strike(c, f, { dmg: p.dmg || 46, kb: 12, up: 6, heavy: true, dir: fw }, base); }
      }
    }, c);
  };

  // Redemoinho Ressecante: tornado de areia quente que persegue, levanta e resseca quem pega
  const funnelGeo = (() => {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector2(0.35 + Math.pow(t, 1.6) * 1.9 + Math.sin(t * 9) * 0.06, t * 5)); }
    return keep(new T.LatheGeometry(pts, 20, 0, Math.PI * 2));
  })();
  A.tlDryTornado = (c, p) => {
    const pos = c.front(2.2, 0).setY(0); inArena(pos);
    const dur = p.dur || 4.6, r = p.r || 1.9;
    const grp = new T.Group(); grp.position.copy(pos);
    const f1 = new T.Mesh(funnelGeo, M.tornado), f2 = new T.Mesh(funnelGeo, M.tornado); f2.scale.set(0.72, 0.9, 0.72); f2.rotation.y = 1.3;
    grp.add(f1, f2);
    const vel = new T.Vector3(); const tick = new Map();
    G.SFX.play('wind'); G.SFX.play('gust', 0.6);
    ent(grp, dur, (k, dt, e) => {
      const grow = G.E.back(Math.min(1, e.age / 0.4)), fade = k > 0.88 ? Math.max(0.01, 1 - (k - 0.88) / 0.12) : 1;
      grp.scale.set(grow * fade, grow, grow * fade);
      f1.rotation.y += dt * 7; f2.rotation.y -= dt * 9; TX.sandScroll.offset.x += dt * 1.4;
      grp.rotation.z = Math.sin(e.age * 2.3) * 0.06; grp.rotation.x = Math.cos(e.age * 1.7) * 0.06;
      // anda devagar atrás do inimigo mais perto
      const o = foes(c).sort((a, b) => flatD(a.pos, grp.position) - flatD(b.pos, grp.position))[0];
      if (o) { const d = dirTo(grp.position, o.pos); vel.lerp(d.multiplyScalar(p.spd || 5.2), Math.min(1, dt * 1.8)); }
      grp.position.addScaledVector(vel, dt); inArena(grp.position, 1);
      FX.swirl(grp.position, r * 1.1, 4.6, low() ? 2 : 5, { w: 7, up: 1.6, color: 0xd9bd84, size: 0.55, alpha: 0.4, dust: low() ? 1 : 3 });
      if (Math.random() < 0.4) FX.dust(grp.position, 2, { spread: r * 1.4, color: 0xcfb27a, up: 1 });
      for (const f of foes(c)) {
        const d = flatD(f.pos, grp.position);
        if (d > r + 0.4 || f.pos.y > 5) continue;
        const pull = dirTo(f.pos, grp.position); f.vel.x += pull.x * 18 * dt; f.vel.z += pull.z * 18 * dt;
        if (f.state !== 'block') { f.vel.y = Math.max(f.vel.y, 2.4); f.grounded = false; }
        const a = (tick.get(f) || 0) - dt; tick.set(f, a);
        if (a <= 0) { tick.set(f, 0.3); const res = strike(c, f, { dmg: p.tick || 7, kb: 0.5, up: 0, stun: 0.3, minor: true }, grp.position); if (ok(res) || res === 'armor' || res === 'sa') G.dryApply(f, p.dry || 6, p.dryVal || 0.2); }
      }
    }, c);
  };

  // Garra Árida: agarra com a mão aberta e suga a água do corpo (golpe curto que resseca)
  A.tlDryGrip = (c, p) => {
    const o = foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0];
    const hp = c.handPos('R').add(c.fwdV.multiplyScalar(0.3));
    FX.dust(hp, 8, { spread: 0.6, color: 0xd8c08a, up: 1 });
    if (!o || flatD(o.pos, c.pos) > (p.range || 2.6) || G.fwd(c.yaw).dot(dirTo(c.pos, o.pos)) < 0.3) { G.SFX.play('whoosh', 0.5); return; }
    const res = strike(c, o, { dmg: p.dmg || 30, kb: 2, up: 0, stun: 0.7 }, c.pos);
    if (ok(res) || res === 'armor' || res === 'sa') {
      G.dryApply(o, p.dry || 8, p.dryVal || 0.25);
      for (let i = 0; i < 10; i++) G.W.later(i * 0.05, () => { if (alive(o)) { const a = o.pos.clone().setY(o.pos.y + 1.1); FX.dustS.emit(a, c.handPos('R').sub(a).multiplyScalar(3), 0.35, 0.25, 0.1, 0x9fd8ff, 0.6, 0, 0); } });
      G.leechHeal && G.leechHeal(c, p.heal || 14);
    }
    G.SFX.play('poof', 0.6);
  };

  // Asas de Areia: a areia forma asas nas costas; plana para a frente e mergulha numa explosão de areia
  function wingGeo() {
    const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.6, 0.9, 1.7, 0.85); s.lineTo(1.45, 0.55); s.lineTo(1.65, 0.38); s.lineTo(1.3, 0.2); s.lineTo(1.45, 0.02); s.lineTo(1.0, -0.08); s.quadraticCurveTo(0.45, -0.2, 0, 0);
    return new T.ShapeGeometry(s, 6);
  }
  A.tlSandWings = (c, p) => {
    const wings = new T.Group();
    const wg = wingGeo();
    const L = new T.Mesh(wg, M.sandSoft), R = new T.Mesh(wg, M.sandSoft); R.scale.x = -1;
    L.position.set(0.05, 0.12, -0.12); R.position.set(-0.05, 0.12, -0.12);
    wings.add(L, R); c.rig.j.chest.add(wings); wings.scale.setScalar(0.01);
    const fw = c.fwdV, time = p.t || 1.05, spd = p.spd || 15;
    const D = { vel: new T.Vector3(fw.x * spd, 0, fw.z * spd), t: time, noGrav: true };
    let el = 0;
    D.trail = (f, dt) => {
      el += dt;
      D.vel.y = el < 0.25 ? 9 : el < time * 0.7 ? 0.3 : -14;
      if (f.pos.y > 3.4) f.pos.y = 3.4;
      FX.dust(f.pos.clone().setY(f.pos.y + 1), low() ? 1 : 2, { spread: 0.5, color: 0xdcc490, up: 0.2, size: 0.5, alpha: 0.45 });
    };
    D.end = (f) => {
      f.vel.y = -6;
      const at = f.pos.clone().setY(0);
      FX.dust(at, 22, { spread: 2.6, color: 0xdcc490, up: 3 }); FX.ring(at.clone().setY(0.1), 0.3, 3.4, 0.35, { color: 0xe8d3a0, alpha: 0.6 }); FX.shake(0.4); G.SFX.play('boom', 0.5);
      for (const q of foes(f)) if (flatD(q.pos, at) < (p.r || 2.6) && q.pos.y < 2.5) strike(f, q, { dmg: p.dmg || 38, kb: 7, up: 6, stun: 0.5, blind: 0.8 }, at);
    };
    c.dash = D; c.grounded = false; c.pos.y = Math.max(c.pos.y, 0.15);
    G.SFX.play('wind', 0.7);
    ent(null, time + 0.5, (k, dt, e) => {
      const t = e.age, s = t < 0.2 ? G.E.back(t / 0.2) : t > time ? Math.max(0.01, 1 - (t - time) / 0.4) : 1;
      wings.scale.setScalar(s * 1.25);
      const flap = Math.sin(t * (t < 0.3 ? 22 : 7)) * (t < 0.3 ? 0.5 : 0.18);
      L.rotation.set(0, -0.35 + flap * 0.4, 0.15 + flap); R.rotation.set(0, 0.35 - flap * 0.4, -0.15 - flap);
      if (!low() && Math.random() < 0.6) { const wp = L.getWorldPosition(tv); FX.dust(wp, 1, { spread: 0.4, color: 0xe6d2a2, up: -0.5, size: 0.35, alpha: 0.4 }); }
      if (k >= 1) { wings.parent && wings.parent.remove(wings); wg.dispose(); }
    }, c);
  };

  // Chacal de Areia: uma fera de areia corre até o inimigo, morde duas vezes e desmancha
  function jackal() {
    const g = new T.Group(), m = M.sand, lo = low();
    const body = new T.Mesh(new T.CapsuleGeometry(0.28, 0.75, lo ? 3 : 5, lo ? 7 : 10), m); body.rotation.x = Math.PI / 2; body.position.y = 0.75; g.add(body);
    const chest = new T.Mesh(new T.SphereGeometry(0.34, lo ? 8 : 12, lo ? 6 : 9), m); chest.position.set(0, 0.82, 0.4); g.add(chest);
    const head = new T.Group(); head.position.set(0, 1.08, 0.72); g.add(head);
    const skull = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), m); skull.scale.set(1, 0.9, 1.15); head.add(skull);
    const snout = new T.Mesh(new T.ConeGeometry(0.11, 0.4, 7), m); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.04, 0.3); head.add(snout);
    const jaw = new T.Mesh(new T.ConeGeometry(0.08, 0.3, 6), m); jaw.rotation.x = Math.PI / 2 + 0.2; jaw.position.set(0, -0.12, 0.22); head.add(jaw);
    for (const s of [-1, 1]) { const ear = new T.Mesh(new T.ConeGeometry(0.07, 0.3, 5), m); ear.position.set(s * 0.1, 0.24, -0.04); ear.rotation.z = -s * 0.25; head.add(ear); const eye = new T.Mesh(SPH, M.eye); eye.scale.setScalar(0.03); eye.position.set(s * 0.09, 0.04, 0.16); head.add(eye); }
    const legs = [];
    for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.38], [0.17, -0.38]]) { const lg = new T.Group(); lg.position.set(x, 0.72, z); const bone = new T.Mesh(new T.CylinderGeometry(0.06, 0.04, 0.72, 6), m); bone.position.y = -0.36; lg.add(bone); g.add(lg); legs.push(lg); }
    const tail = new T.Mesh(new T.ConeGeometry(0.08, 0.6, 6), m); tail.position.set(0, 0.9, -0.7); tail.rotation.x = -2.2; g.add(tail);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { g, head, jaw, legs, tail };
  }
  A.tlJackal = (c, p) => {
    const J = jackal(); const g = J.g;
    g.position.copy(c.front(1.2, 0, 0.8)).setY(0); g.rotation.y = c.yaw; g.scale.setScalar(0.01);
    let bites = 0, cd = 0, phase = 'form';
    G.SFX.play('poof', 0.6);
    ent(g, p.life || 5, (k, dt, e) => {
      const t = e.age;
      if (phase === 'form') { g.scale.setScalar(G.E.back(Math.min(1, t / 0.35)) * 1.15); FX.dust(g.position, 1, { spread: 0.8, color: 0xd8c08a }); if (t > 0.35) phase = 'run'; return; }
      const o = foes(c).sort((a, b) => flatD(a.pos, g.position) - flatD(b.pos, g.position))[0];
      if (!o || phase === 'crumble') {
        if (phase !== 'crumble') { phase = 'crumble'; e.ct = t; }
        const u = (t - e.ct) / 0.5; g.scale.set(1.15 * (1 + u * 0.3), 1.15 * Math.max(0.01, 1 - u), 1.15 * (1 + u * 0.3)); if (Math.random() < 0.8) FX.dust(g.position, 3, { spread: 1, color: 0xd8c08a, up: 1.5 });
        return u < 1;
      }
      const d = dirTo(g.position, o.pos), dist = flatD(g.position, o.pos);
      g.rotation.y = Math.atan2(d.x, d.z);
      cd -= dt;
      if (dist > 1.3) { // corre
        g.position.addScaledVector(d, Math.min(dist - 1.2, (p.spd || 11) * dt));
        const gait = t * 18; J.legs.forEach((lg, i) => (lg.rotation.x = Math.sin(gait + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * 0.7)); g.position.y = Math.abs(Math.sin(gait)) * 0.12;
        if (Math.random() < 0.6) FX.dust(g.position, 1, { spread: 0.5, color: 0xd8c08a, size: 0.5 });
        J.jaw.rotation.x = Math.PI / 2 + 0.2;
      } else if (cd <= 0) { // morde
        cd = 0.55; bites++;
        J.jaw.rotation.x = Math.PI / 2 + 0.75; G.W.later(0.12, () => (J.jaw.rotation.x = Math.PI / 2 + 0.1));
        J.head.position.z = 0.9; G.W.later(0.15, () => (J.head.position.z = 0.72));
        strike(c, o, { dmg: bites === 1 ? p.dmg1 || 18 : p.dmg2 || 30, kb: bites === 1 ? 2 : 8, up: bites === 1 ? 0 : 5, stun: 0.45, heavy: bites > 1 }, g.position);
        FX.dust(o.pos.clone().setY(o.pos.y + 1), 6, { spread: 0.6, color: 0xd8c08a }); G.SFX.play('hit', 0.6);
        if (bites >= 2) { phase = 'crumble'; e.ct = t + 0.3; }
      }
      J.tail.rotation.y = Math.sin(t * 12) * 0.4;
      if (t > (p.life || 5) - 0.6 && phase !== 'crumble') { phase = 'crumble'; e.ct = t; }
    }, c);
  };

  // ---------- material da deusa de areia (shader): areia escorrendo, borda dourada, grãos que cintilam,
  // nasce de baixo para cima com uma borda incandescente e se desfaz de cima para baixo ----------
  const GODDESS_VS_HEAD = '#include <common>\nvarying vec3 vGW; varying vec3 vGL;';
  const GODDESS_VS_BODY = '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGL = position;';
  const GODDESS_FS_HEAD = `#include <common>
uniform float uTime, uRise, uGone, uBaseY, uH; varying vec3 vGW; varying vec3 vGL;
float gh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gh3(i), gh3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gh3(i + vec3(0.0, 1.0, 0.0)), gh3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(gh3(i + vec3(0.0, 0.0, 1.0)), gh3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gh3(i + vec3(0.0, 1.0, 1.0)), gh3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }`;
  const GODDESS_FS_CLIP = `#include <clipping_planes_fragment>
  float gH = (vGW.y - uBaseY) / uH;
  float gN = gn3(vGW * 3.2) * 0.7 + gn3(vGW * 9.0) * 0.3;
  float gE1 = (uRise * 1.2 - 0.1) + (gN - 0.5) * 0.18 - gH;
  float gE2 = (1.08 - uGone * 1.25) + (gN - 0.5) * 0.18 - gH;
  if (gE1 < 0.0 || gE2 < 0.0) discard;
  float gEdge = max(uRise < 0.999 ? 1.0 - smoothstep(0.0, 0.06, gE1) : 0.0, uGone > 0.001 ? 1.0 - smoothstep(0.0, 0.06, gE2) : 0.0);`;
  const GODDESS_FS_MAP = `#include <map_fragment>
#ifndef GOLD
  float gSt = gn3(vec3(vGW.x * 5.0, vGW.y * 1.4 + uTime * 1.25, vGW.z * 5.0));
  float gSt2 = gn3(vec3(vGW.x * 13.0, vGW.y * 3.0 + uTime * 2.1, vGW.z * 13.0));
  float gGr = gn3(vGW * 34.0);
  diffuseColor.rgb *= 0.72 + 0.34 * gSt + 0.12 * gSt2 + 0.3 * (gGr - 0.5);
  // filetes de areia escorrendo (linhas claras finas que descem)
  float gRiv = smoothstep(0.8, 0.97, gn3(vec3(vGW.x * 9.0, vGW.y * 0.55 + uTime * 1.8, vGW.z * 9.0)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.22 + vec3(0.07, 0.05, 0.0), gRiv * 0.65);
  diffuseColor.rgb *= mix(0.7, 1.04, smoothstep(0.0, 0.5, gH)); // mais escura perto do chão
#endif
#ifdef COLLAR
  float gCr = fract(length(vGL.xz) * 15.0);
  diffuseColor.rgb = gCr < 0.5 ? diffuseColor.rgb : (gCr < 0.76 ? vec3(0.08, 0.46, 0.5) : vec3(0.6, 0.18, 0.08));
#endif
#ifdef NEMES
  float gNs = fract(vGL.y * 13.0);
  diffuseColor.rgb = gNs < 0.5 ? diffuseColor.rgb : vec3(0.06, 0.16, 0.42);
#endif
#ifdef SKIRT
  float gAng = atan(vGL.z, vGL.x);
  float gBand = 0.5 + 0.5 * sin(gAng * 4.0 + vGL.y * 3.4 - uTime * 1.6);
  float gBand2 = 0.5 + 0.5 * sin(gAng * 7.0 - vGL.y * 5.0 + uTime * 2.3);
  float gA = smoothstep(0.2, 0.8, gBand) * 0.75 + smoothstep(0.55, 0.95, gBand2) * 0.35;
  diffuseColor.a *= clamp(mix(0.05 + gA * 0.85, 1.0, smoothstep(1.45, 1.95, vGL.y)), 0.0, 1.0) * smoothstep(-0.02, 0.45, vGL.y);
#endif`;
  // esmalte (listras azuis/turquesa/vermelhas) não é metal: sem isso o azul virava reflexo lilás do céu
  const GODDESS_FS_METAL = `#include <metalnessmap_fragment>
#ifdef COLLAR
  metalnessFactor *= gCr < 0.5 ? 1.0 : 0.0;
#endif
#ifdef NEMES
  metalnessFactor *= gNs < 0.5 ? 1.0 : 0.0;
#endif`;
  const GODDESS_FS_EM = `#include <emissivemap_fragment>
  // vViewPosition = -mvPosition: já aponta do fragmento para a câmera
  float gFr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
  vec3 gRim = vec3(1.0, 0.78, 0.42);
#ifdef GOLD
  totalEmissiveRadiance += gRim * gFr * 0.35 + vec3(1.0, 0.85, 0.5) * pow(max(0.0, sin(dot(vViewPosition, vec3(0.5, 0.9, 0.3)) * 2.0 - uTime * 2.6)), 20.0) * 0.9;
#else
  totalEmissiveRadiance += gRim * gFr * 0.38;
  vec3 gC = vGW * 46.0;
  float gSp = gh3(floor(gC));
  float gDot = smoothstep(0.32, 0.08, length(fract(gC) - 0.5)); // ponto redondo dentro da célula (sem quadradinhos)
  totalEmissiveRadiance += vec3(1.0, 0.86, 0.55) * step(0.985, gSp) * gDot * (0.55 + 0.45 * sin(uTime * 7.0 + gSp * 90.0)) * 0.9;
#endif
  totalEmissiveRadiance += vec3(1.0, 0.55, 0.15) * gEdge * 3.2;`;
  // aplica o shader da deusa num MeshStandardMaterial (U = uniformes da invocação, compartilhados por todas as partes)
  function goddessShader(m, U, defs) {
    m.defines = Object.assign({}, m.defines, defs || {});
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = FX.time; sh.uniforms.uRise = U.rise; sh.uniforms.uGone = U.gone; sh.uniforms.uBaseY = U.baseY; sh.uniforms.uH = U.h;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', GODDESS_VS_HEAD).replace('#include <project_vertex>', GODDESS_VS_BODY);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', GODDESS_FS_HEAD).replace('#include <clipping_planes_fragment>', GODDESS_FS_CLIP)
        .replace('#include <map_fragment>', GODDESS_FS_MAP).replace('#include <emissivemap_fragment>', GODDESS_FS_EM)
        .replace('#include <metalnessmap_fragment>', GODDESS_FS_METAL);
    };
    const key = 'tf-goddess-' + Object.keys(m.defines).join('-');
    m.customProgramCacheKey = () => key; m.userData.noLow = true;
    return m;
  }

  // ---------- geometrias da Guardiã (feitas uma vez, reaproveitadas a cada invocação) ----------
  const GG = {};
  function guardianGeos() {
    const lo = low(), key = lo ? 'lo' : 'hi';
    if (GG[key]) return GG[key];
    const seg = lo ? 18 : 34;
    // torso: quadril -> cintura fina -> costelas -> busto -> ombros -> pescoço (achatado na frente/costas, largo nos ombros)
    const prof = [[0.001, 1.66], [0.5, 1.7], [0.64, 1.88], [0.62, 2.1], [0.5, 2.32], [0.4, 2.5], [0.41, 2.62], [0.48, 2.8], [0.53, 2.96], [0.53, 3.08], [0.5, 3.18], [0.43, 3.29], [0.26, 3.39], [0.155, 3.47], [0.145, 3.66], [0.12, 3.74], [0.001, 3.76]];
    const torso = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), seg);
    { const pa = torso.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const sh = sstep(2.85, 3.25, y) * (1 - sstep(3.36, 3.46, y)); // faixa dos ombros
        const sx = 1 + sh * 0.32 + sstep(1.7, 2.0, y) * (1 - sstep(2.1, 2.4, y)) * 0.08;
        const sz = y > 2.6 ? 0.74 : y > 2.3 ? 0.8 : 0.86;
        const spine = z < 0 ? -0.02 * Math.sin(Math.min(1, Math.max(0, (y - 2.3) / 1)) * Math.PI) : 0; // curva das costas
        pa.setXYZ(i, x * sx, y, z * sz + spine);
      }
      torso.computeVertexNormals(); }
    // saia-vórtice: casca de areia torcida, com caneluras, que abre na base
    const skirtProf = [[1.95, 0], [1.55, 0.18], [1.2, 0.5], [0.95, 0.95], [0.78, 1.4], [0.66, 1.78], [0.6, 2.0], [0.001, 2.02]];
    const skirt = (tw, fl) => {
      const g = new T.LatheGeometry(skirtProf.map(([r, y]) => new T.Vector2(r, y)), seg + 6);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), r = Math.hypot(x, z); if (r < 0.01) continue;
        const a = Math.atan2(z, x) + y * tw;
        const nr = r * (1 + fl * Math.sin(a * 9 + y * 3) * (1 - y / 2.2));
        pa.setXYZ(i, Math.cos(a) * nr, y, Math.sin(a) * nr * 0.92);
      }
      g.computeVertexNormals(); return g;
    };
    // cabeça oval com queixo afinado e o rosto um pouco para a frente
    const HR = 0.3;
    const head = new T.SphereGeometry(HR, lo ? 16 : 32, lo ? 14 : 26);
    { const pa = head.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const ny = y / HR, nx = x / HR;
        if (ny < 0) { const k = 1 - 0.4 * -ny; x *= k; z = z * k + 0.06 * HR / 0.27 * -ny * (z > 0 ? 1 : 0.3); } // queixo fino
        x *= 0.82; y *= 1.1; z *= 0.96;
        if (z > 0) {
          z -= Math.exp(-((nx * 0.82 - 0.3) ** 2 + (ny - 0.05) ** 2) * 60) * 0.03; z -= Math.exp(-((nx * 0.82 + 0.3) ** 2 + (ny - 0.05) ** 2) * 60) * 0.03; // órbitas dos olhos
          z += Math.exp(-((nx * 0.82) ** 2 * 180 + (ny + 0.06) ** 2 * 14)) * 0.045 * (ny < 0.12 ? 1 : 0); // nariz
          z += Math.exp(-((ny - 0.22) ** 2) * 90) * Math.exp(-(nx * nx) * 3) * 0.012; // testa/sobrancelhas
          z += Math.exp(-((nx * 0.82) ** 2 * 60 + (ny + 0.42) ** 2 * 160)) * 0.012; // lábios
        }
        pa.setXYZ(i, x, y, z);
      }
      head.computeVertexNormals(); }
    // colar largo (estilo egípcio) sobre o peito e os ombros
    const collar = new T.LatheGeometry([[0.165, 3.52], [0.25, 3.46], [0.36, 3.38], [0.47, 3.29], [0.55, 3.21]].map(([r, y]) => new T.Vector2(r, y)), seg);
    { const pa = collar.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const sh = sstep(2.85, 3.25, y) * (1 - sstep(3.36, 3.46, y)); pa.setXYZ(i, x * (1 + sh * 0.32) * 1.05, y + 0.012, z * 0.8 * 1.05 + (z > 0 ? 0.01 : 0)); } collar.computeVertexNormals(); }
    // braço com músculo: ombro/bíceps e antebraço que afina no pulso (altura 1, centrado, ponta em +y)
    const limb = (pr) => new T.LatheGeometry(pr.map(([r, y]) => new T.Vector2(r, y)), lo ? 9 : 16);
    // mecha de cabelo: fita que afina na ponta
    const strand = (L) => { const g = new T.PlaneGeometry(0.15, L, 1, lo ? 6 : 14); g.translate(0, -L / 2, 0); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const d = -pa.getY(i) / L; pa.setX(i, pa.getX(i) * (1.15 - d * 0.95)); } g.computeVertexNormals(); return g; };
    // braço afunilado (ombro -> cotovelo, cotovelo -> pulso): altura 1, centrado
    const upper = limb([[0.001, -0.52], [0.8, -0.5], [1.0, -0.32], [0.9, -0.08], [0.96, 0.12], [0.8, 0.36], [0.68, 0.5], [0.001, 0.52]]);
    const fore = limb([[0.001, -0.52], [0.72, -0.5], [0.95, -0.3], [0.84, -0.02], [0.64, 0.3], [0.5, 0.5], [0.001, 0.52]]);
    const sph = new T.SphereGeometry(1, lo ? 10 : 16, lo ? 8 : 12);
    const finger = new T.CapsuleGeometry(1, 1, 2, lo ? 5 : 8); finger.rotateX(Math.PI / 2);
    const ring = new T.TorusGeometry(1, 0.16, 6, lo ? 14 : 24);
    // diadema: faixa aberta que abraça a testa (em vez de um arco fino que de frente parecia um palito)
    const diadem = new T.CylinderGeometry(0.262, 0.272, 0.05, lo ? 16 : 32, 1, true, -Math.PI * 0.56, Math.PI * 1.12);
    // toucado (nemes): tecido listrado que cobre o alto e as laterais da cabeça e cai sobre os ombros
    const nemes = new T.LatheGeometry([[0.001, 0.37], [0.12, 0.355], [0.215, 0.3], [0.268, 0.19], [0.285, 0.06], [0.3, -0.1], [0.35, -0.28], [0.42, -0.52]].map(([r, y]) => new T.Vector2(r, y)), lo ? 14 : 30, Math.PI * 0.3, Math.PI * 1.4);
    { const pa = nemes.attributes.position; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, pa.getX(i) * 0.86, pa.getY(i) * 1.08, pa.getZ(i) * 0.98 - (pa.getY(i) < 0 ? 0.04 : 0)); nemes.computeVertexNormals(); }
    const halo = new T.TorusGeometry(0.46, 0.014, 6, 48); const halo2 = new T.TorusGeometry(0.4, 0.006, 4, 48);
    const gem = new T.OctahedronGeometry(0.045, 0);
    const out = { torso, collar, skirts: [skirt(1.5, 0.06), skirt(-1.1, 0.09), skirt(2.2, 0.04)], head, strands: [strand(1.5), strand(1.9), strand(2.25), strand(1.9), strand(1.5)], upper, fore, sph, finger, ring, diadem, nemes, halo, halo2, gem, disc: DISC };
    for (const k in out) { const v = out[k]; (Array.isArray(v) ? v : [v]).forEach((g) => (g.userData.keep = true)); }
    return (GG[key] = out);
  }

  // mão articulada: palma + 4 dedos de 2 falanges + polegar. curl(0 aberta .. 1 punho)
  function goddessHand(geo, mat) {
    const hand = new T.Group();
    const palm = new T.Mesh(geo.sph, mat); palm.scale.set(0.15, 0.055, 0.19); palm.position.z = 0.06; hand.add(palm);
    const fingers = [];
    const mk = (x, z, len, yaw, thumb) => {
      const root = new T.Group(); root.position.set(x, 0, z); root.rotation.y = yaw; hand.add(root);
      const a = new T.Mesh(geo.finger, mat); a.scale.set(0.03, 0.03, len * 0.32); a.position.z = len * 0.25; root.add(a);
      const mid = new T.Group(); mid.position.z = len * 0.52; root.add(mid);
      const b = new T.Mesh(geo.finger, mat); b.scale.set(0.026, 0.026, len * 0.26); b.position.z = len * 0.2; mid.add(b);
      fingers.push({ root, mid, thumb });
    };
    [-0.09, -0.03, 0.03, 0.09].forEach((x, i) => mk(x, 0.22, [0.27, 0.32, 0.3, 0.24][i], (i - 1.5) * 0.06));
    mk(-0.14, 0.04, 0.22, -0.9, true);
    hand.userData.curl = (k, t) => { for (const f of fingers) { const w = f.thumb ? 0.7 : 1; f.root.rotation.x = (0.25 + k * 1.25) * w + Math.sin(t * 2 + f.root.position.x * 20) * 0.04; f.mid.rotation.x = (0.3 + k * 1.4) * w; } };
    return hand;
  }

  // ======================================================================
  // SUPREMA: GUARDIÃ DAS DUNAS — uma deusa de areia nasce de um redemoinho atrás do dobrador,
  // abraça e protege (escudo + mãos que pegam projéteis) e ataca com braços que se esticam
  // ======================================================================
  A.tlGuardian = (c, p) => {
    const life = p.t || 9, scale = p.scale || 1.15, H = 4.35 * scale;
    const geo = guardianGeos();
    const U = { rise: { value: 0 }, gone: { value: 0 }, baseY: { value: 0 }, h: { value: H } };
    const mkSand = (o = {}) => goddessShader(new T.MeshStandardMaterial(Object.assign({ color: 0xcf9f62, roughness: 0.9, metalness: 0, transparent: true }, o)), U, o.skirt ? { SKIRT: '' } : null);
    const gm = mkSand(), hairM = mkSand({ side: T.DoubleSide, color: 0xb8864c });
    const skirtM = [0, 1, 2].map((i) => { const m = mkSand({ side: T.DoubleSide, depthWrite: false, color: [0xc89a5e, 0xb88a50, 0xdcb47a][i] }); m.defines.SKIRT = ''; m.userData.skirt = [0.95, 0.85, 0.6][i]; return m; });
    skirtM.forEach((m) => goddessShader(m, U, { SKIRT: '' }));
    const gold = goddessShader(new T.MeshStandardMaterial({ color: 0xd99a2b, metalness: 1, roughness: 0.32, envMap: TX.env, envMapIntensity: 0.95, transparent: true }), U, { GOLD: '' });
    const mats = [gm, hairM, gold, ...skirtM];
    const glowMats = [];
    const glow = (col, op) => { const m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); m.userData.op = op; glowMats.push(m); return m; };
    const halo = (col, size, op) => { const m = new T.SpriteMaterial({ map: TX.radial, color: col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); m.userData.op = op; glowMats.push(m); const s = new T.Sprite(m); s.scale.setScalar(size); return s; };

    const root = new T.Group(); // segue o dobrador
    const body = new T.Mesh(geo.torso, gm); root.add(body);
    // ombros, busto e clavícula
    for (const s of [-1, 1]) { const d = new T.Mesh(geo.sph, gm); d.scale.set(0.15, 0.14, 0.14); d.position.set(s * 0.56, 3.2, 0); root.add(d); }
    // saia-vórtice (3 camadas que giram em sentidos diferentes)
    const skirts = geo.skirts.map((g, i) => { const m = new T.Mesh(g, skirtM[i]); m.scale.setScalar([1, 0.86, 1.08][i]); m.renderOrder = 2 + i; root.add(m); return m; });
    // joias: cinto, colar, diadema com joia, disco solar atrás da cabeça
    const belt = new T.Mesh(geo.ring, gold); belt.scale.set(0.43, 0.43 * 0.82, 0.1); belt.rotation.x = Math.PI / 2; belt.position.y = 2.5; root.add(belt);
    const beltGem = new T.Mesh(geo.gem, glow(0xffb040, 0.95)); beltGem.scale.set(1, 1.6, 1); beltGem.position.set(0, 2.42, 0.36); root.add(beltGem);
    const collarM = goddessShader(gold.clone(), U, { GOLD: '', COLLAR: '' }); collarM.side = T.DoubleSide; mats.push(collarM);
    const collar = new T.Mesh(geo.collar, collarM); root.add(collar);
    const head = new T.Group(); head.position.y = 3.99; root.add(head);
    const skull = new T.Mesh(geo.head, gm); head.add(skull);
    const eyes = [-1, 1].map((s) => { const e = new T.Mesh(geo.sph, glow(0xffc860, 1)); e.scale.set(0.05, 0.014, 0.018); e.position.set(s * 0.082, 0.015, 0.268); e.rotation.z = s * 0.16; head.add(e); const hs = halo(0xffa030, 0.13, 0.55); hs.position.copy(e.position); hs.position.z += 0.03; head.add(hs); return e; });
    // contorno escuro dos olhos (delineado egípcio), alongado para fora
    const kohl = goddessShader(new T.MeshStandardMaterial({ color: 0x24160c, roughness: 0.6, transparent: true }), U, null); mats.push(kohl);
    for (const s of [-1, 1]) { const k = new T.Mesh(geo.sph, kohl); k.scale.set(0.066, 0.022, 0.018); k.position.set(s * 0.086, 0.013, 0.26); k.rotation.z = s * 0.2; head.add(k); }
    const nemesM = goddessShader(gold.clone(), U, { GOLD: '', NEMES: '' }); nemesM.side = T.DoubleSide; mats.push(nemesM);
    head.add(new T.Mesh(geo.nemes, nemesM));
    const dia = new T.Mesh(geo.diadem, gold); dia.position.y = 0.1; dia.rotation.x = -0.16; dia.scale.set(1.02, 1, 1.16); head.add(dia);
    const gem = new T.Mesh(geo.gem, glow(0xffa83a, 1)); gem.scale.set(0.9, 1.6, 0.6); gem.position.set(0, 0.15, 0.29); head.add(gem);
    const gemHalo = halo(0xffb050, 0.14, 0.6); gemHalo.position.copy(gem.position); head.add(gemHalo);
    const sun = new T.Group(); sun.position.set(0, 0.07, -0.3); head.add(sun);
    sun.add(new T.Mesh(geo.halo, gold)); sun.add(new T.Mesh(geo.halo2, gold));
    const sunGlow = halo(0xffc870, 1.25, 0.16); sun.add(sunGlow);
    // cabelo: 5 mechas abertas em leque nas costas
    const hairs = geo.strands.map((g, i) => { const m = new T.Mesh(g, hairM); const a = (i - 2) * 0.36; m.position.set(Math.sin(a) * 0.2, 0.12, -Math.cos(a) * 0.17); m.rotation.set(0.25, a * 0.55, -a * 0.25); m.userData.base = Float32Array.from(g.attributes.position.array); head.add(m); return m; });
    // redemoinho no chão
    const vortex = new T.Mesh(geo.disc, new T.MeshBasicMaterial({ color: 0xe8cf98, map: TX.sandScroll, alphaMap: TX.radial, transparent: true, opacity: 0, depthWrite: false })); vortex.position.y = 0.04; glowMats.push(vortex.material); vortex.material.userData.op = 0.7;
    root.scale.setScalar(scale);

    // braços: ficam no espaço do mundo (ombro -> cotovelo -> mão), cada um persegue um ponto
    const armsG = new T.Group();
    const mkArm = (s) => {
      const up = new T.Mesh(geo.upper, gm), lo2 = new T.Mesh(geo.fore, gm), elbow = new T.Mesh(geo.sph, gm);
      const band1 = new T.Mesh(geo.ring, gold), band2 = new T.Mesh(geo.ring, gold);
      const hand = goddessHand(geo, gm);
      armsG.add(up, lo2, elbow, band1, band2, hand);
      return { s, up, lo2, elbow, band1, band2, hand, cur: null, want: new T.Vector3(), atk: 0, atkT: 0, target: null, curl: 0.2, rib: null };
    };
    const arms = [mkArm(1), mkArm(-1)];
    const grp = new T.Group(); grp.add(root, armsG, vortex);
    const back = 1.15, yawS = { v: c.yaw };
    let nextAtk = 1.9, side = 0, shieldSet = false, caught = 0, fadeA = 1, shadows = false;
    const sh = new T.Vector3(), el = new T.Vector3(), hp = new T.Vector3(), fw = new T.Vector3(), rt = new T.Vector3(), q4 = new T.Quaternion(), ZV = new T.Vector3(0, 0, 1);
    const ringOn = (m, a, b, f, r) => { tv.copy(b).sub(a); m.position.copy(a).addScaledVector(tv, f); m.quaternion.setFromUnitVectors(ZV, tv.normalize()); m.scale.set(r, r, r * 0.9); };
    G.SFX.play('rumble'); G.SFX.play('wind', 0.8); FX.shake(0.5);
    FX.crack(c.pos, 4, 4); FX.screen('rgba(240,200,130,.35)', 0.5);
    const grains = (pp, n, o) => FX.grains(pp, n, Object.assign({ color: 0xdcc390 }, o));
    const ge = ent(grp, life, (k, dt, e) => {
      const t = e.age;
      if (!alive(c)) { e.age = Math.max(e.age, life - 1.0); }
      yawS.v += Math.atan2(Math.sin(c.yaw - yawS.v), Math.cos(c.yaw - yawS.v)) * Math.min(1, dt * 4);
      fw.copy(G.fwd(yawS.v)); rt.set(fw.z, 0, -fw.x);
      root.position.copy(c.pos).setY(0).addScaledVector(fw, -back).addScaledVector(rt, -0.85 * scale); root.rotation.y = yawS.v;
      vortex.position.set(root.position.x, 0.04, root.position.z); vortex.rotation.y -= dt * 2.2; vortex.scale.setScalar(2.3 * scale * (1 + Math.sin(t * 3) * 0.03));
      TX.sandScroll.offset.x += dt * 0.08;
      // nasce de baixo para cima (borda incandescente); sai de cima para baixo
      const rise = sstep(0, 1.5, t), gone = sstep(life - 1.0, life, t);
      U.rise.value = rise; U.gone.value = gone;
      root.position.y = -0.7 * (1 - G.E.out(Math.min(1, t / 1.2)));
      U.baseY.value = root.position.y;
      if (!shadows && rise >= 1) { shadows = true; grp.traverse((o) => { if (o.isMesh && o !== vortex && o.material !== skirtM[0] && o.material !== skirtM[1] && o.material !== skirtM[2] && !glowMats.includes(o.material)) o.castShadow = true; }); }
      if (shadows && gone > 0.05) { shadows = false; grp.traverse((o) => (o.castShadow = false)); }
      // respiração, cabeça, saias girando, disco solar
      const breath = Math.sin(t * 1.6) * 0.018;
      body.scale.set(1 + breath, 1, 1 + breath * 1.4);
      head.rotation.set(Math.sin(t * 0.9) * 0.05 + 0.1, Math.sin(t * 0.55) * 0.1, Math.sin(t * 0.7) * 0.035);
      skirts[0].rotation.y += dt * 0.9; skirts[1].rotation.y -= dt * 1.4; skirts[2].rotation.y += dt * 1.9;
      sun.rotation.z += dt * 0.4; sunGlow.material.rotation += dt * 0.3; sunGlow.scale.setScalar(1.25 + Math.sin(t * 2) * 0.05);
      // brilhos (olhos, joias, halos) acendem quando ela termina de nascer
      const lit = sstep(1.2, 1.6, t) * (1 - gone);
      for (const m of glowMats) m.opacity = m.userData.op * (m === vortex.material ? Math.min(1, t * 2) * (1 - gone) : lit * (0.88 + Math.sin(t * 4.5) * 0.12)) * (m === vortex.material ? 1 : Math.max(0.4, fadeA));
      if (t > 1.2 && !e.lit) { e.lit = true; FX.flash(head.getWorldPosition(new T.Vector3()), 0xffd36a, 1.4, 0.3); G.SFX.play('chi', 0.8); }
      // cabelo ondulando ao vento, soltando areia nas pontas
      for (let h = 0; h < hairs.length; h++) {
        const m = hairs[h], pa = m.geometry === hairs[(h + 1) % hairs.length].geometry ? null : m.geometry.attributes.position, b0 = m.userData.base;
        m.rotation.x = 0.25 + Math.sin(t * 1.8 + h) * 0.08; m.rotation.z = -(h - 2) * 0.09 + Math.sin(t * 2.3 + h * 1.7) * 0.07;
        if (pa && (e.nf = (e.nf || 0) + 1) % 2 === 0) { for (let i = 0; i < pa.count; i++) { const y0 = b0[i * 3 + 1], d = -y0 / 2.2; pa.setZ(i, -d * 0.3 + Math.sin(t * 2.6 + d * 3 + h) * 0.14 * d); } pa.needsUpdate = true; }
      }
      // fica translúcida quando está entre a câmera e o lutador (não tapa a luta de quem a invocou)
      let block = false;
      for (const cam of [G.split && c === G.P2 ? G.camera2 : G.camera]) {
        if (!cam) continue;
        const cp = cam.position, ax = c.pos.x - cp.x, az = c.pos.z - cp.z, L2 = ax * ax + az * az || 1;
        const u = G.clamp(((root.position.x - cp.x) * ax + (root.position.z - cp.z) * az) / L2, 0, 1);
        if (u > 0.05 && u < 1.02 && Math.hypot(cp.x + ax * u - root.position.x, cp.z + az * u - root.position.z) < 1.05 * scale) block = true;
      }
      fadeA = G.damp(fadeA, block ? 0.5 : 1, 8, dt);
      for (const m of mats) { m.opacity = m.userData.skirt ? m.userData.skirt * fadeA : fadeA; if (!m.userData.skirt) m.depthWrite = fadeA > 0.95; }
      // escudo de areia no dobrador enquanto ela existe
      if (!shieldSet && t > 1.0) { shieldSet = true; c.addBuff('shieldHp', life - t - 0.6, { hp: p.shield || 220, tick: (f, d2, b) => { if (b.hp <= 0) b.t = 0; } }); }
      // partículas: grãos girando no redemoinho, areia escorrendo do corpo, poeira na base
      const mul = low() ? 0.35 : 1, rp = root.position;
      if (Math.random() < 1.6 * mul) { const a = Math.random() * 6.28, r = G.rand(0.8, 2.2) * scale; grains(tv.set(rp.x + Math.cos(a) * r, G.rand(0.05, 1.4), rp.z + Math.sin(a) * r), 1, { spread: 0, up: G.rand(0.5, 2.5), grav: 1.5, life: 1.3, orb: { x: rp.x, z: rp.z, w: 3.2, rv: -0.2 } }); }
      if (Math.random() < 0.7 * mul) grains(tv.copy(rp).add(tv2.set(G.rand(-0.5, 0.5), G.rand(1.9, 3.3) * scale, G.rand(-0.3, 0.3)).applyAxisAngle(Y, yawS.v)), 1, { spread: 0.05, up: -0.2, grav: 4, size: 0.12 });
      if (Math.random() < 0.25 * mul) FX.dustBillow(tv.set(rp.x + G.rand(-1.5, 1.5), 0.2, rp.z + G.rand(-1.5, 1.5)), 1, { size: 0.9, alpha: 0.25, color: 0xd8bd84 });
      if (Math.random() < 0.5 * mul) { const hm = hairs[(Math.random() * hairs.length) | 0]; grains(hm.localToWorld(tv.set(0, -2.0, 0)), 1, { spread: 0.1, up: -0.3, grav: 3, size: 0.1 }); }
      // nascer: coluna de areia subindo junto com a borda incandescente
      if (rise < 1) { const yy = U.baseY.value + rise * H * 1.1; grains(tv.set(rp.x + G.rand(-0.8, 0.8), yy, rp.z + G.rand(-0.8, 0.8)), low() ? 1 : 4, { spread: 0.6, up: 2.5, grav: 2, color: 0xe8c988 }); if (Math.random() < 0.5) FX.embers(tv.set(rp.x + G.rand(-0.7, 0.7), yy, rp.z + G.rand(-0.5, 0.5)), 1, { size: 0.08 }); if (t < 0.6 && Math.random() < 0.9) FX.dustBillow(rp.clone().setY(0.2), 2, { spread: 2.5, size: 1.4, up: 2.5 }); }
      // sair: a areia desmorona da borda que desce
      if (gone > 0) { const yy = U.baseY.value + (1.08 - gone * 1.25) * H; grains(tv.set(rp.x + G.rand(-0.7, 0.7), Math.max(0.2, yy), rp.z + G.rand(-0.6, 0.6)), low() ? 2 : 7, { spread: 0.5, up: -0.5, grav: 9, color: 0xe2c690 }); }
      // ombros no mundo
      const sy = 3.2 * scale + root.position.y;
      for (const A2 of arms) {
        sh.copy(root.position).addScaledVector(rt, A2.s * 0.6 * scale).setY(sy);
        const rest = c.pos.clone().addScaledVector(fw, 0.55).addScaledVector(rt, A2.s * 0.34).setY(c.pos.y + 1.15 + Math.sin(t * 1.6 + A2.s) * 0.06);
        const open = c.pos.clone().addScaledVector(rt, A2.s * 2.4).addScaledVector(fw, 0.4).setY(sy + 0.6);
        let want = t < 1.3 ? open : rest.clone().lerp(open, Math.max(0, 1 - (t - 1.3) / 0.6));
        if (gone > 0) want = rest.clone().lerp(open, gone);
        let curlWant = 0.15 + Math.sin(t * 1.3 + A2.s) * 0.08;
        // ataque: puxa o braço para trás (antecipação), estica e soca o inimigo, volta suave
        if (A2.atk > 0) {
          A2.atkT += dt; const u = A2.atkT;
          const tgt = A2.target && alive(A2.target) ? A2.target.pos.clone().setY(A2.target.pos.y + 1) : A2.tp;
          A2.tp = tgt;
          const wind = sh.clone().addScaledVector(fw, -0.9).addScaledVector(rt, A2.s * 1.0).setY(sy + 1.5);
          if (u < 0.34) want = want.clone().lerp(wind, G.E.io(u / 0.34));
          else if (u < 0.5) want = wind.clone().lerp(tgt, G.E.in((u - 0.34) / 0.16));
          else if (u < 0.72) want = tgt.clone();
          else want = tgt.clone().lerp(want, G.E.sine(Math.min(1, (u - 0.72) / 0.45)));
          curlWant = u < 0.25 ? 0.1 : u < 0.85 ? 1 : 0.3;
          if (u > 0.3 && !A2.rib) { A2.ribEnd = false; A2.rib = FX.ribbon(() => (!A2.ribEnd ? A2.hand.position : null), { color: 0xe8c98a, w: 0.38 * scale, n: 14, alpha: 0.55, normal: true }); }
          if (u > 0.82 && A2.rib && !A2.ribEnd) { A2.ribEnd = true; A2.rib.stop(); }
          if (u >= 0.5 && !A2.hitDone) {
            A2.hitDone = true;
            grains(tgt, 22, { spread: 1.6, up: 3.5 }); FX.dustBillow(tgt, 5, { spread: 1.4, size: 1.3 }); FX.ring(tgt.clone().setY(0.1), 0.3, 2.6, 0.32, { color: 0xe8d3a0, alpha: 0.55 }); FX.shake(0.45); G.SFX.play('heavy', 0.8);
            for (const f of foes(c)) if (f.pos.distanceTo(tv.copy(tgt).setY(f.pos.y)) < 1.7) { const r2 = strike(c, f, { dmg: p.dmg || 32, kb: 9, up: 6, heavy: true, ub: true }, sh); if ((ok(r2) || r2 === 'armor' || r2 === 'sa') && G.dryApply) G.dryApply(f, p.dry || 4, 0.2); }
          }
          if (u > 1.2) { A2.atk = 0; A2.target = null; A2.rib = null; A2.ribEnd = false; }
        }
        if (A2.grabT > 0) { A2.grabT -= dt; curlWant = 1; }
        A2.curl = G.damp(A2.curl, curlWant, 14, dt);
        if (!A2.cur) A2.cur = want.clone();
        A2.cur.lerp(want, 1 - Math.exp(-(A2.atk ? 20 : 8) * dt));
        // braço esticável: ombro -> cotovelo (para fora e para baixo) -> mão
        hp.copy(A2.cur);
        el.copy(sh).lerp(hp, 0.5).addScaledVector(rt, A2.s * 0.45 * scale).y -= 0.35 * scale;
        // mais grosso quando recolhido, afina um pouco ao esticar (a areia se espalha pelo comprimento)
        const rr = 0.19 * scale * G.clamp(2.6 / Math.max(1, sh.distanceTo(hp)), 0.72, 1);
        between(A2.up, sh, el, rr); between(A2.lo2, el, hp, rr * 0.8);
        A2.elbow.position.copy(el); A2.elbow.scale.setScalar(rr * 0.7);
        ringOn(A2.band1, sh, el, 0.3, rr * 0.98); ringOn(A2.band2, el, hp, 0.86, rr * 0.6);
        A2.hand.position.copy(hp); A2.hand.lookAt(tv.copy(hp).add(tv2.copy(hp).sub(el))); A2.hand.scale.setScalar(scale * 0.92);
        A2.hand.userData.curl(A2.curl, t);
        if (!low() && Math.random() < 0.3) grains(el, 1, { spread: 0.1, up: -0.4, grav: 4, size: 0.1 });
      }
      // defesa: uma das mãos pega no ar os projéteis inimigos que chegam perto
      if (t > 1.3 && gone <= 0) for (const q of G.W.ents) {
        if (!(q instanceof G.Proj) || q.dead || q.owner === c || q.phase !== 'fly') continue;
        if (q.pos.distanceTo(tv.copy(c.pos).setY(c.pos.y + 1)) < 3.2) {
          const A2 = arms[caught++ % 2]; if (!A2.atk) { A2.cur.lerp(q.pos, 0.75); A2.grabT = 0.35; }
          grains(q.pos, 16, { spread: 1, up: 2 }); FX.dustBillow(q.pos, 2, { size: 0.8 }); G.SFX.play('poof', 0.5); q.die();
        }
      }
      // ataques alternados
      if (t > nextAtk && t < life - 1.3) {
        const o = foes(c).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos))[0];
        if (o && flatD(o.pos, c.pos) < (p.reach || 9)) { const A2 = arms[side++ % 2]; A2.atk = 1; A2.atkT = 0; A2.hitDone = false; A2.target = o; A2.tp = o.pos.clone().setY(o.pos.y + 1); }
        nextAtk = t + (p.every || 1.35);
      }
      if (k >= 1) { grains(c.pos.clone().setY(0.5), 30, { spread: 3, up: 3 }); FX.dustBillow(c.pos.clone().setY(0.3), 6, { spread: 2.5, size: 1.5 }); }
    }, c);
    ge.cleanup = () => { for (const m of mats.concat(glowMats)) m.dispose(); for (const A2 of arms) if (A2.rib) A2.rib.stop(); };
  };
  // ======================================================================
  // GOLPES (e60–e74) + sub-estilo de cada golpe novo e dos golpes de areia antigos
  // ======================================================================
  const NEW = [
    // LAVA
    { id: 'e60', sub: 'lava', n: 'Dilúvio de Magma', type: 'atk', cost: 42, cd: 16, r: [0, 30], sa: true, d: 'Rasga o céu: meteoros de lava caem por TODA a arena (alguns procuram você), queimam e deixam poças de magma.',
      a: [[0, S], [0.18, 'eSink', 'out'], [0.4, 'eLiftHigh', 'back'], [0.75, 'eHammerUp', 'io'], [0.95, 'eSlam', 'expo'], [1.3, S, 'sine']],
      ev: [[0.95, 'tlMagmaRain', { n: 30, span: 3.4, dmg: 26 }], [0.95, 'shake', { a: 0.6 }]] },
    { id: 'e61', sub: 'lava', n: 'Onda de Magma', type: 'atk', cost: 18, cd: 6, r: [2, 14], d: 'Uma muralha de lava rola em frente, queima quem pega e deixa um rastro que esfria em pedra.',
      a: [[0, S], [0.15, 'eSink', 'out'], [0.32, 'eSweepLow', 'io'], [0.45, 'eDoublePush', 'snap'], [0.85, S, 'sine']],
      ev: [[0.45, 'tlLavaWave', { dmg: 44, len: 14, spd: 12 }]], fwd: [[0.3, 0], [0.45, 0.4]] },
    { id: 'e62', sub: 'lava', n: 'Chão Derretido', type: 'ctl', cost: 16, cd: 7, r: [2, 13], d: 'Derrete o chão sob o inimigo (lento e queimando); depois a lava endurece e prende os pés.',
      a: [[0, S], [0.18, 'ePalmGround', 'out'], [0.4, 'eKneel', 'io'], [0.6, 'eFistsDown', 'snap'], [0.95, S, 'sine']],
      ev: [[0.4, 'tlMeltFloor', { r: 2.3, dmg: 34, tick: 5 }], [0.6, 'stomp', {}]] },
    { id: 'e63', sub: 'lava', n: 'Discos de Obsidiana', type: 'atk', cost: 12, cd: 3.5, r: [3, 18], d: 'Três discos de rocha derretida giram em leque e perseguem o alvo, deixando queimadura.',
      a: [[0, S], [0.12, 'eTwistL', 'out'], [0.26, 'eThrowWind', 'io'], [0.36, 'eThrow', 'snap'], [0.75, S, 'sine']],
      ev: [[0.34, 'tlObsidian', { n: 3, dmg: 24 }]] },
    // METAL
    { id: 'e64', sub: 'metal', n: 'Chicote de Cabos', type: 'ctl', cost: 12, cd: 4.5, r: [2, 11], d: 'Dois cabos de aço saem dos pulsos, laçam o inimigo e o puxam para perto.',
      a: [[0, S], [0.1, 'ePullBack', 'out'], [0.22, 'ePushFwd', 'snap'], [0.45, 'ePullBack', 'back'], [0.8, S, 'sine']],
      ev: [[0.22, 'tlCable', { range: 11, dmg: 28 }]] },
    { id: 'e65', sub: 'metal', n: 'Couraça de Aço', type: 'def', cost: 20, cd: 15, r: [0, 40], d: 'O corpo vira metal por 4s: 65% menos dano e nada derruba, mas você fica pesado e lento.',
      a: [[0, S], [0.18, 'eSink', 'out'], [0.4, 'eArmor', 'back'], [0.62, 'eFlex', 'snap'], [0.95, S, 'sine']],
      ev: [[0.4, 'tlIronHide', { t: 4, val: 0.65 }], [0.62, 'shake', { a: 0.3 }]] },
    { id: 'e66', sub: 'metal', n: 'Leque de Lâminas', type: 'atk', cost: 14, cd: 4, r: [3, 18], d: 'Sete tiras de aço saem dos braceletes, giram no ar e disparam; as últimas perseguem.',
      a: [[0, S], [0.12, 'aGatherR', 'out'], [0.3, 'aArmsOut', 'io'], [0.52, 'ePushFwd', 'snap'], [0.9, S, 'sine']],
      ev: [[0.28, 'tlBlades', { n: 7, dmg: 11 }]] },
    { id: 'e67', sub: 'metal', n: 'Martelo do Gigante', type: 'atk', cost: 24, cd: 8, r: [2, 6], sa: true, d: 'Um martelo de pedra cintado de ferro nasce do chão ao seu lado e desce com tudo na frente.',
      a: [[0, S], [0.15, 'eLiftLow', 'out'], [0.4, 'eHammerUp', 'back'], [0.62, 'eHammerUp'], [0.78, 'eSlam', 'expo'], [1.1, S, 'sine']],
      ev: [[0.15, 'tlHammer', { dmg: 82, reach: 5 }]] },
    // ROCHA
    { id: 'e68', n: 'Fenda Engolidora', type: 'ctl', cost: 20, cd: 8, r: [2, 12], d: 'O chão se abre numa fenda sob o inimigo; as bordas sobem e se fecham com tudo, esmagando.',
      a: [[0, S], [0.15, 'eSpread', 'out'], [0.35, 'eSink', 'io'], [0.7, 'eArmor', 'snap'], [1.0, S, 'sine']],
      ev: [[0.3, 'tlRift', { dmg: 88, len: 6 }]] },
    { id: 'e69', n: 'Bala de Pedra Giratória', type: 'atk', cost: 16, cd: 5, r: [4, 22], d: 'Molda uma pedra pontuda, faz girar até zunir e dispara: rápida, atravessa e derruba.',
      a: [[0, S], [0.12, 'aGatherR', 'out'], [0.3, 'aPalmR', 'io'], [0.62, 'aPalmR'], [0.72, 'ePunchR', 'snap'], [1.0, S, 'sine']],
      ev: [[0.15, 'tlStoneBullet', { charge: 0.5, dmg: 72 }]] },
    // AREIA
    { id: 'e70', sub: 'areia', dry: 4, n: 'Pirâmide de Poeira', type: 'atk', cost: 22, cd: 7, r: [2, 9], sa: true, d: 'Solta uma rajada cônica de pó que termina num quadrado: a base esmaga o chão em quadrado e arremessa.',
      a: [[0, S], [0.15, 'aGatherR', 'out'], [0.32, 'aDoublePalm', 'snap'], [1.05, 'aDoublePalm'], [1.3, S, 'sine']],
      ev: [[0.32, 'tlDustCone', { len: 9, half: 2.4, dmg: 46 }]] },
    { id: 'e71', sub: 'areia', n: 'Redemoinho Ressecante', type: 'ctl', cost: 22, cd: 10, r: [2, 14], d: 'Um tornado de areia quente persegue o inimigo, o ergue e o RESSECA: recebe mais dano, fica lento e perde vida.',
      a: [[0, S], [0.15, 'aCircle1', 'out'], [0.32, 'aCircle2', 'io'], [0.5, 'aArmsUp', 'back'], [0.9, S, 'sine']],
      ev: [[0.45, 'tlDryTornado', { dur: 4.6, dry: 6 }]] },
    { id: 'e72', sub: 'areia', dry: 3, dryWin: 4, n: 'Asas de Areia', type: 'mob', cost: 14, cd: 6, r: [5, 16], d: 'A areia forma asas: plana para a frente por cima de tudo e mergulha numa explosão que cega.',
      a: [[0, S], [0.12, 'eSink', 'out'], [0.3, 'aGlide', 'out'], [1.1, 'aGlide'], [1.3, 'eStompDown', 'expo'], [1.55, S, 'sine']], dur: 1.6,
      ev: [[0.2, 'tlSandWings', { t: 1.05, spd: 15, dmg: 38 }]] },
    { id: 'e73', sub: 'areia', dry: 4, dryWin: 4, n: 'Chacal de Areia', type: 'atk', cost: 14, cd: 7, r: [2, 16], d: 'Uma fera de areia corre até o inimigo, morde duas vezes e se desmancha.',
      a: [[0, S], [0.15, 'ePalmGround', 'out'], [0.38, 'eLiftHigh', 'back'], [0.55, 'ePushFwd', 'snap'], [0.9, S, 'sine']],
      ev: [[0.4, 'tlJackal', { dmg1: 18, dmg2: 30 }]] },
    { id: 'e74', sub: 'areia', n: 'Garra Árida', type: 'atk', cost: 10, cd: 4, r: [0, 2.6], d: 'Agarra com a mão aberta e suga a água do corpo: dano, cura um pouco e RESSECA o alvo.',
      a: [[0, S], [0.1, 'ePullBack', 'out'], [0.2, 'ePushFwd', 'snap'], [0.45, 'ePullBack', 'io'], [0.75, S, 'sine']],
      ev: [[0.2, 'tlDryGrip', { dmg: 30, dry: 8 }]], fwd: [[0, 0], [0.2, 0.6]] },
    { id: 'e75', sub: 'areia', n: 'Guardiã das Dunas', type: 'sup', sup: true, cost: 70, cd: 24, r: [0, 9], sa: true, d: 'SUPREMA: uma mulher de areia nasce do chão atrás de você e te abraça: escudo de 220, pega projéteis no ar e soca com braços que se esticam por 9s.',
      a: [[0, S], [0.2, 'eKneel', 'out'], [0.5, 'ePalmGround', 'io'], [0.95, 'aArmsUp', 'back'], [1.35, 'aArmsOut', 'io'], [1.75, 'eCrossGuard', 'io'], [2.1, S, 'sine']],
      ev: [[0.5, 'tlGuardian', { t: 9, shield: 220, dmg: 32 }], [0.5, 'shake', { a: 0.5 }]] },
  ];
  const L = G.MOVELIST.earth;
  for (const m of NEW) { if (L.find((q) => q.id === m.id)) continue; L.push(m); if (G.earthFlow) G.earthFlow.rebuild(m); }
  for (const id of ['e54', 'e55', 'e56', 'e57', 'e58', 'e59']) { const m = L.find((q) => q.id === id); if (m && !m.sub) m.sub = 'areia'; }
  G.EARTH_SUBS = { lava: 'Lava', metal: 'Metal', areia: 'Areia', poeira: 'Poeira' };
  // usados por terra-areia.js (logia, homem-areia, tempestade, poeira)
  G.TF = { TX, M, ent, strike, alive, foes, dirTo, ok, inArena, keep, sstep, flatD };
})();
