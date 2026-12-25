// CAMPANHA EM DUPLA
// Jogador 1 (teclado) + Jogador 2 (controle) na MESMA tela (sem dividir), contra hordas de dobradores fracos
// (no máximo 3 de cada vez, cada um focando um jogador — às vezes 2 contra 1) e 14 chefes (um por estilo) com padrões de ataque
// (balas em anel, espirais, raios que giram, chuva com aviso no chão, investidas, ondas de choque, invocações).
// 14 capítulos (cada um com mapa próprio, ver coop-maps.js) · 43 fases + 14 chefes, cada chefe com um golpe exclusivo. A dupla tem 3 vidas: se os DOIS caírem ao mesmo tempo perde 1 vida e repete
// a fase; sem vidas, a campanha volta do começo. Um jogador caído levanta se o parceiro ficar perto dele.
(function () {
  const T = THREE, FX = G.FX;
  const $ = (s) => document.querySelector(s);
  const tv = new T.Vector3(), tv2 = new T.Vector3();
  const LIVES = 3;
  // campanha solo (só o Jogador 1, teclado ou controle) guarda o progresso separado da dupla
  const saveKey = () => (G.coopSolo ? 'fe3d_solo' : 'fe3d_coop');
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ---------------- Capítulos ----------------
  // um capítulo (com mapa e chefe próprios) para cada um dos 14 estilos; o último (Lapso) mistura todos
  const CH = [
    { n: 'Vale de Pedra', el: 'earth', mix: ['earth'], stages: 3, fog: 0xe9d9bc, boss: 'golem' },
    { n: 'Lagoa Congelada', el: 'water', mix: ['earth'], stages: 3, fog: 0xcfe2ef, boss: 'mares' },
    { n: 'Cratera em Brasa', el: 'fire', mix: ['earth', 'water'], stages: 3, fog: 0xf0c4a4, boss: 'brasa' },
    { n: 'Picos do Vento', el: 'air', mix: ['fire', 'water'], stages: 3, fog: 0xe4f2f6, boss: 'monge' },
    { n: 'Pântano de Cinzas', el: 'smoke', mix: ['air', 'fire', 'earth'], stages: 3, fog: 0xbab2c4, boss: 'semrosto' },
    { n: 'Ninho de Seda', el: 'web', mix: ['smoke', 'air', 'water'], stages: 3, fog: 0xd8d0d8, boss: 'tecela' },
    { n: 'Observatório Estelar', el: 'star', mix: ['web', 'smoke', 'fire'], stages: 3, fog: 0x1a1d33, boss: 'punho' },
    { n: 'Torres Trovejantes', el: 'volt', mix: ['star', 'air', 'water'], stages: 3, fog: 0x5a6070, boss: 'trovao' },
    { n: 'Planalto da Tempestade', el: 'weather', mix: ['volt', 'water', 'air'], stages: 3, fog: 0x8a96a6, boss: 'tormenta' },
    { n: 'Bosque Eclipsado', el: 'umbra', mix: ['weather', 'smoke', 'star'], stages: 3, fog: 0x2a2236, boss: 'eclipse' },
    { n: 'Biblioteca do Destino', el: 'causa', mix: ['umbra', 'web', 'volt'], stages: 3, fog: 0xd8c8b8, boss: 'destino' },
    { n: 'Santuário Celeste', el: 'heaven', mix: ['causa', 'star', 'weather'], stages: 3, fog: 0xf2f6ff, boss: 'celeste' },
    { n: 'Cratera do Meteoro', el: 'omni', mix: ['heaven', 'umbra', 'causa', 'volt'], stages: 3, fog: 0xb8d0b0, boss: 'formas' },
    { n: 'Fenda do Tempo', el: 'lapse', mix: ['earth', 'water', 'fire', 'air', 'smoke', 'web', 'star', 'volt', 'weather', 'umbra', 'causa', 'heaven', 'omni'], stages: 4, fog: 0xd8a8b0, boss: 'imperador', final: true },
  ];
  const LAST = CH.length - 1;
  // ---------------- Chefes ----------------
  // ph = padrões de cada fase da luta (vida >66%, >33%, resto); iv = intervalo entre padrões
  // cada chefe tem um golpe exclusivo (o primeiro nome em MAIÚSCULAS na lista "sig" é anunciado na tela)
  const BOSS = {
    golem: { n: 'Golem Ancião', el: 'earth', look: 'earth2', scale: 1.75, hp: 4200, col: 0xd9a45a, tint: 0x6b4a20, minEl: 'earth', dmg: -0.25, iv: [3.4, 2.8, 2.1],
      ph: [['rain', 'fan', 'shock', 'avalanche'], ['rain', 'fan', 'shock2', 'summon', 'avalanche'], ['rain', 'shock2', 'spiral', 'fan2', 'summon', 'avalanche']] },
    mares: { n: 'Senhora das Marés', el: 'water', look: 'water2', scale: 1.6, hp: 4700, col: 0x7fd4ff, tint: 0x2a6fd0, minEl: 'water', dmg: -0.22, iv: [3.2, 2.6, 2.0],
      ph: [['ring', 'fan', 'spiral', 'maremoto'], ['ring', 'spiral', 'homing', 'summon', 'maremoto'], ['ring2', 'spiral2', 'homing', 'rain', 'summon', 'maremoto']] },
    brasa: { n: 'General Brasa', el: 'fire', look: 'fire2', scale: 1.65, hp: 5200, col: 0xff7a2a, tint: 0xff4a10, minEl: 'fire', dmg: -0.19, iv: [3.0, 2.4, 1.9],
      ph: [['fan', 'beam', 'rain', 'trilha'], ['fan2', 'beam', 'rain', 'charge', 'summon', 'trilha'], ['beam2', 'rain', 'fan2', 'charge', 'spiral', 'trilha']] },
    monge: { n: 'Monge da Tempestade', el: 'air', look: 'air2', scale: 1.55, hp: 5700, col: 0xe6fbff, tint: 0x88e6ff, minEl: 'air', dmg: -0.16, iv: [2.8, 2.3, 1.8],
      ph: [['spiral', 'charge', 'ring', 'tornado'], ['spiral2', 'charge', 'ring', 'shock', 'summon', 'tornado'], ['spiral2', 'charge3', 'ring2', 'beam', 'summon', 'tornado']] },
    semrosto: { n: 'O Sem-Rosto', el: 'smoke', look: 'smoke2', scale: 1.6, hp: 6200, col: 0xb4a8e0, tint: 0x302840, minEl: 'smoke', dmg: -0.13, iv: [2.8, 2.2, 1.7],
      ph: [['blink', 'ring', 'homing', 'sosias'], ['blink', 'ring', 'homing', 'summon', 'rain', 'sosias'], ['blink', 'ring2', 'homing', 'spiral2', 'summon', 'beam', 'sosias']] },
    tecela: { n: 'Rainha Tecelã', el: 'web', look: 'web2', scale: 1.7, hp: 6800, col: 0xf4f4ff, tint: 0x101018, minEl: 'web', dmg: -0.1, iv: [2.6, 2.1, 1.6],
      ph: [['webrain', 'fan', 'summon', 'tear'], ['webrain', 'fan2', 'summon', 'beam', 'charge', 'tear'], ['webrain', 'fan2', 'summon', 'beam2', 'spiral2', 'charge', 'tear']] },
    punho: { n: 'Punho Estelar', el: 'star', look: 'star2', scale: 1.65, hp: 7300, col: 0xb48cff, tint: 0x3b2c6a, minEl: 'star', dmg: -0.08, iv: [2.7, 2.2, 1.7],
      ph: [['fan', 'charge', 'ring', 'rajada'], ['fan2', 'charge', 'homing', 'summon', 'rajada'], ['fan2', 'charge3', 'ring2', 'summon', 'rajada', 'spiral']] },
    trovao: { n: 'Barão Trovão', el: 'volt', look: 'volt2', scale: 1.6, hp: 7800, col: 0xfff27a, tint: 0x3aa8ff, minEl: 'volt', dmg: -0.06, iv: [2.6, 2.1, 1.6],
      ph: [['charge', 'fan', 'beam', 'relampago'], ['charge3', 'beam', 'fan2', 'summon', 'relampago'], ['charge3', 'beam2', 'spiral2', 'summon', 'relampago', 'homing']] },
    tormenta: { n: 'Rainha Tormenta', el: 'weather', look: 'weather2', scale: 1.65, hp: 8300, col: 0x9ad0ff, tint: 0x2c3e5c, minEl: 'weather', dmg: -0.04, iv: [2.6, 2.1, 1.6],
      ph: [['rain', 'spiral', 'ring', 'granizo'], ['rain', 'spiral2', 'tempestade', 'summon', 'granizo'], ['tempestade', 'spiral2', 'ring2', 'summon', 'granizo', 'beam']] },
    eclipse: { n: 'O Eclipse', el: 'umbra', look: 'umbra2', scale: 1.7, hp: 8800, col: 0x9a6cff, tint: 0x15121c, minEl: 'umbra', dmg: -0.02, iv: [2.5, 2.0, 1.55],
      ph: [['blink', 'homing', 'fan', 'jaula'], ['blink', 'homing', 'jaula', 'summon', 'ring2'], ['blink', 'jaula', 'spiral2', 'summon', 'beam2', 'homing']] },
    destino: { n: 'Arauto do Destino', el: 'causa', look: 'causa2', scale: 1.65, hp: 9300, col: 0xff5a3a, tint: 0x8a1020, minEl: 'causa', dmg: 0, iv: [2.5, 2.0, 1.5],
      ph: [['fan', 'ring', 'rain', 'eco'], ['fan2', 'eco', 'ring2', 'summon', 'homing'], ['eco', 'fan2', 'spiral2', 'summon', 'beam2', 'charge']] },
    celeste: { n: 'Sacerdote Celeste', el: 'heaven', look: 'heaven2', scale: 1.7, hp: 9900, col: 0xbff7d8, tint: 0x2a7a4a, minEl: 'heaven', dmg: 0.02, iv: [2.4, 1.95, 1.5],
      ph: [['ring', 'spiral', 'beam', 'aceleracao'], ['ring2', 'aceleracao', 'beam2', 'summon', 'charge'], ['aceleracao', 'spiral2', 'beam4', 'summon', 'ring2', 'charge3']] },
    formas: { n: 'Mestre das Formas', el: 'omni', look: 'omni2', scale: 1.65, hp: 10600, col: 0x3aff6a, tint: 0x0a3a1a, minEl: 'omni', dmg: 0.03, iv: [2.4, 1.9, 1.45],
      ph: [['fan', 'shock', 'charge', 'transformar'], ['transformar', 'fan2', 'shock2', 'summon', 'homing'], ['transformar', 'beam2', 'spiral2', 'summon', 'charge3', 'rain']] },
    imperador: { n: 'Imperador Rubro', el: 'lapse', look: 'lapse2', scale: 1.75, hp: 11500, col: 0xff3050, tint: 0x7a0a20, minEl: null, dmg: 0.05, iv: [2.4, 1.9, 1.4],
      ph: [['spiral', 'rain', 'fan2', 'charge', 'apagar'], ['spiral2', 'beam2', 'rain', 'summon', 'ring2', 'charge', 'apagar'], ['spiral2', 'beam4', 'rain', 'ring2', 'summon', 'charge3', 'homing', 'apagar']] },
  };
  // nome dos golpes exclusivos (aparece na tela quando o chefe usa)
  const SIG = { avalanche: 'AVALANCHE!', maremoto: 'MAREMOTO!', trilha: 'TRILHA DE MAGMA!', tornado: 'TORNADO FURIOSO!', sosias: 'SÓSIAS DE FUMAÇA!', tear: 'TEAR MORTAL!',
    rajada: 'RAJADA ESTELAR!', relampago: 'RELÂMPAGO EM CADEIA!', granizo: 'CHUVA DE GRANIZO!', tempestade: 'OLHO DA TEMPESTADE!', jaula: 'JAULA DE SOMBRAS!',
    eco: 'ECO DO DESTINO!', aceleracao: 'ACELERAÇÃO CELESTE!', transformar: 'TRANSFORMAÇÃO!', apagar: 'APAGAR O TEMPO!' };
  // lista de encontros: fases do capítulo e, no fim, o chefe
  const ENC = [];
  { let s = 0; CH.forEach((c, ci) => { for (let k = 0; k < c.stages; k++) ENC.push({ kind: 'horde', ci, k, s: s++ }); ENC.push({ kind: 'boss', ci, bi: ci, s: s - 1 }); }); }
  const NST = ENC.filter((e) => e.kind === 'horde').length; // total de fases (sem contar chefes)
  // saves antigos (7 capítulos, 30 fases): converte a posição para a campanha nova
  const OLD = [[0, 4], [1, 4], [2, 4], [3, 4], [4, 5], [5, 5], [LAST, 4]];
  function migrate(idx) {
    let i = 0;
    for (const [ci, n] of OLD) {
      for (let k = 0; k <= n; k++, i++) if (i === idx) {
        const boss = k === n, st = CH[ci].stages;
        return ENC.findIndex((e) => e.ci === ci && (boss ? e.kind === 'boss' : e.kind === 'horde' && e.k === Math.min(k, st - 1)));
      }
    }
    return 0;
  }

  // dificuldade de cada fase: inimigos fracos, mas muitos e cada vez mais espertos
  // (a curva é a mesma de antes, quando eram 30 fases: s vai de 0 a 29 ao longo da campanha inteira)
  const cfgFor = (s0) => { const s = s0 * 29 / Math.max(1, NST - 1), solo = !!G.coopSolo; return {
    count: Math.round((9 + s * 0.55) * (solo ? 0.7 : 1)), max: s === 0 || (solo && s < 12) ? 2 : 3, // solo: menos inimigos
    hp: 240 + s * 10, mul: 0.42 + s * 0.012,
    lv: s < 5 ? 0 : s < 15 ? 1 : 2,
    elite: s < 6 ? 0 : 0.1 + s * 0.006,
    gang: solo ? 0 : 0.18 + s * 0.012, // chance de 2 contra 1
  }; };
  // deck simples: só ataques baratos (e um controle para os de elite)
  function minionDeck(el, elite) {
    const L = G.MOVELIST[el] || [];
    const atk = L.filter((m) => m.type === 'atk' && m.cost <= 14).map((m) => m.id);
    const pickN = (arr, n) => { const a = arr.slice(), out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; };
    const d = pickN(atk, elite ? 4 : 3);
    if (elite) d.push(...pickN(L.filter((m) => m.type === 'ctl' && m.cost <= 18).map((m) => m.id), 1));
    return d;
  }

  // ---------------- Entidades dos chefes (acertam OS DOIS jogadores) ----------------
  const players = () => (G.coopSolo ? [G.P1] : [G.P1, G.P2]);
  const BGEO = new T.SphereGeometry(1, 10, 8); BGEO.userData.keep = true;
  const BMAT = {};
  const bmat = (c) => BMAT[c] || (BMAT[c] = new T.MeshBasicMaterial({ color: c }));
  const ELFX = (el, p, n) => { if (!/^(earth|air|fire|water|smoke|web|lapse)$/.test(el)) { FX.glow(p, n, { color: FX.elCol(el === 'omni' ? 'heaven' : el), speed: 4 }); } else if (el === 'lapse') { FX.glow(p, n, { color: 0xe0203e, speed: 4 }); FX.glow(p, 4, { color: 0xffffff, size: 0.16, speed: 3 }); } else FX.elBurst(el, p, n, {}); };

  class Bullet {
    constructor(o) {
      Object.assign(this, { r: 0.36, dmg: 45, kb: 4, up: 1, life: 6, home: 0, el: 'earth', col: 0xffffff, coopHaz: true }, o);
      this.mesh = new T.Mesh(BGEO, bmat(this.col)); this.mesh.scale.setScalar(this.r); this.mesh.position.copy(this.pos); this.hitSet = new Set();
    }
    update(dt, w) {
      this.t += dt; this.life -= dt;
      if (this.home > 0) {
        let best = null, bd = 1e9; for (const p of players()) if (alive(p)) { const d = this.pos.distanceTo(p.pos); if (d < bd) { bd = d; best = p; } }
        if (best) { tv.copy(best.pos).setY(best.pos.y + 1).sub(this.pos).normalize().multiplyScalar(this.vel.length()); this.vel.lerp(tv, Math.min(1, this.home * dt)); }
      }
      if (this.acc) this.vel.multiplyScalar(1 + this.acc * dt);
      this.pos.addScaledVector(this.vel, dt);
      this.mesh.position.copy(this.pos);
      const s = this.r * (1 + Math.sin(this.t * 22) * 0.12); this.mesh.scale.setScalar(s);
      for (const p of players()) {
        if (!alive(p) || this.hitSet.has(p) || G.bodyDist(p, this.pos) > this.r + 0.4) continue;
        this.hitSet.add(p);
        const res = G.hit(p, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, stun: 0.3, dir: this.vel.clone().setY(0), el: this.el === 'lapse' ? 'lapse' : this.el, pos: this.pos.clone(), chill: this.chill, burn: this.burn, burnDps: 12 });
        if (res) { if (this.slow && res === 'hit') p.slowT = Math.max(p.slowT, this.slow); this.pop(); return false; }
      }
      for (const s2 of w.solids) if (s2.owner !== this.owner && G.solidHit(s2, this.pos, this.r)) { s2.damage(this.dmg, this); this.pop(); return false; }
      if (this.life <= 0 || this.pos.y < 0 || Math.hypot(this.pos.x, this.pos.z) > G.ARENA_R + 3) return false;
      return true;
    }
    pop() { FX.flash(this.pos, this.col, 0.7, 0.12); FX.glow(this.pos, 4, { color: this.col, speed: 3 }); }
  }

  // círculo de aviso no chão → explosão
  class Blast {
    constructor(o) {
      Object.assign(this, { r: 2.2, delay: 1.1, dmg: 70, up: 7, kb: 5, el: 'earth', col: 0xff4030, coopHaz: true }, o);
      this.pos = this.pos.clone().setY(0);
      this.mat1 = new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide });
      this.mat2 = new T.MeshBasicMaterial({ color: this.col, transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide });
      const g = new T.Group();
      const ring = new T.Mesh(new T.RingGeometry(this.r - 0.14, this.r, 40), this.mat1); ring.rotation.x = -Math.PI / 2; g.add(ring);
      this.fill = new T.Mesh(new T.CircleGeometry(this.r, 32), this.mat2); this.fill.rotation.x = -Math.PI / 2; this.fill.position.y = 0.01; g.add(this.fill);
      g.position.set(this.pos.x, 0.05, this.pos.z); this.mesh = g;
    }
    update(dt) {
      this.t += dt;
      const k = Math.min(1, this.t / this.delay);
      this.fill.scale.set(Math.max(0.01, k), Math.max(0.01, k), 1);
      this.mat1.opacity = 0.5 + 0.4 * Math.sin(this.t * 18);
      if (k < 1) return true;
      const p0 = this.pos.clone().setY(0.6);
      ELFX(this.el, p0, 16); FX.flash(p0, this.col, this.r * 1.2, 0.2); FX.dust(this.pos, 10, { spread: this.r });
      if (this.el === 'earth') { FX.debris(p0, 6, { speed: 7, size: 1 }); FX.crack(this.pos, this.r * 1.6, 2.5); }
      G.SFX.play(this.el === 'water' ? 'splash' : this.el === 'web' ? 'webhit' : 'boom', 0.7); FX.shake(0.25);
      for (const p of players()) {
        if (!alive(p) || flatD(p.pos, this.pos) > this.r + 0.3 || p.pos.y > 3) continue;
        const res = G.hit(p, { src: this.owner, dmg: this.dmg, kb: this.kb, up: this.up, heavy: this.up > 7, el: this.el, dir: tv.copy(p.pos).sub(this.pos).setY(0).clone(), pos: p.pos.clone().setY(1) });
        if (this.root && res === 'hit') { p.rootT = Math.max(p.rootT, this.root); p.slowT = Math.max(p.slowT, this.root + 1); FX.text(p.pos.clone().setY(2.2), 'preso na teia!', 'miss'); }
      }
      return false;
    }
    cleanup() { this.mat1.dispose(); this.mat2.dispose(); }
  }

  // onda de choque no chão: pule para escapar
  class Shock {
    constructor(o) {
      Object.assign(this, { r: 0.6, r1: 24, spd: 11, dmg: 60, el: 'earth', col: 0xffc46b, coopHaz: true }, o);
      this.c = this.c.clone(); this.hitSet = new Set();
      this.mat = new T.MeshBasicMaterial({ color: this.col, transparent: true, opacity: 0.75, depthWrite: false, side: T.DoubleSide });
      this.mesh = new T.Mesh(new T.RingGeometry(0.82, 1, 64), this.mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.set(this.c.x, 0.08, this.c.z);
    }
    update(dt) {
      this.t += dt; this.r += this.spd * dt;
      this.mesh.scale.set(this.r, this.r, 1); this.mat.opacity = 0.75 * (1 - this.r / this.r1);
      if (Math.random() < 0.5) { const a = Math.random() * 6.28; FX.dust(tv.set(this.c.x + Math.cos(a) * this.r, 0.1, this.c.z + Math.sin(a) * this.r), 2, { spread: 0.5 }); }
      for (const p of players()) {
        if (!alive(p) || this.hitSet.has(p)) continue;
        const d = flatD(p.pos, this.c);
        if (Math.abs(d - this.r) < 0.75 && p.pos.y < 0.6) { this.hitSet.add(p); G.hit(p, { src: this.owner, dmg: this.dmg, kb: 7, up: 6, el: this.el, dir: tv.copy(p.pos).sub(this.c).setY(0).clone() }); }
      }
      return this.r < this.r1;
    }
    cleanup() { this.mat.dispose(); }
  }

  // raio que gira em volta do chefe (primeiro um aviso fino, depois queima)
  class Beam {
    constructor(o) {
      Object.assign(this, { a: 0, w: 0.9, warm: 0.9, dur: 2.4, len: 24, dmg: 26, el: 'fire', col: 0xff7a2a, coopHaz: true }, o);
      this.acc = {}; this.mat = new T.MeshBasicMaterial({ color: this.col, transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending });
      const geo = new T.BoxGeometry(1, 1, this.len); geo.translate(0, 0, this.len / 2);
      this.beam = new T.Mesh(geo, this.mat); this.beam.scale.set(0.12, 0.12, 1);
      this.mesh = new T.Group(); this.mesh.add(this.beam);
    }
    origin() { const b = this.owner; return tv2.set(b.pos.x, b.pos.y + 1.1 * (b.def ? b.def.scale * 0.7 : 1), b.pos.z); }
    update(dt) {
      this.t += dt;
      const b = this.owner; if (!alive(b)) return false;
      const o = this.origin(); this.mesh.position.copy(o); this.mesh.rotation.y = this.a;
      if (this.t < this.warm) { this.mat.opacity = 0.18 + 0.15 * Math.sin(this.t * 30); return true; }
      if (!this.on) { this.on = true; this.beam.scale.set(0.75, 0.75, 1); G.SFX.play(this.el === 'fire' ? 'fire' : 'zap', 0.8); }
      this.a += this.w * dt;
      this.mat.opacity = 0.75 + 0.2 * Math.sin(this.t * 40);
      const dx = Math.sin(this.a), dz = Math.cos(this.a);
      if (Math.random() < 0.6) { const k = Math.random() * this.len; ELFX(this.el, tv.set(o.x + dx * k, o.y, o.z + dz * k), 2); }
      for (const p of players()) {
        if (!alive(p)) continue;
        const rx = p.pos.x - o.x, rz = p.pos.z - o.z, along = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx);
        const id = p === G.P1 ? 1 : 2;
        this.acc[id] = (this.acc[id] || 0) - dt;
        if (along > 0 && along < this.len && side < 0.8 && p.pos.y < o.y + 1.4 && this.acc[id] <= 0) {
          this.acc[id] = 0.3;
          G.hit(p, { src: b, dmg: this.dmg, kb: 3, up: 0, stun: 0.2, el: this.el, dir: new T.Vector3(dz, 0, -dx), burn: this.el === 'fire' ? 1.5 : 0 });
        }
      }
      return this.t < this.warm + this.dur;
    }
    cleanup() { this.mat.dispose(); }
  }

  // jato de balas que gira (espiral)
  class Emitter {
    constructor(o) { Object.assign(this, { dur: 2.6, rate: 0.09, arms: 2, rot: 2.4, spd: 9, a: Math.random() * 6.28, acc2: 0, racc: 0, bacc: 0, coopHaz: true }, o); }
    update(dt) {
      this.t += dt; const b = this.owner; if (!alive(b)) return false;
      this.rot += this.racc * dt * Math.sign(this.rot); // racc: o giro vai acelerando
      this.a += this.rot * dt; this.acc2 -= dt;
      if (this.acc2 <= 0) { this.acc2 = this.rate; for (let i = 0; i < this.arms; i++) Co.shoot(b, this.a + (i / this.arms) * Math.PI * 2, this.spd, { r: 0.3, acc: this.bacc || undefined }); G.SFX.play('tick', 0.25); }
      return this.t < this.dur;
    }
  }

  // investida: linha de aviso, depois o chefe atravessa a arena
  class Charge {
    constructor(o) {
      Object.assign(this, { n: 1, spd: 26, dmg: 90, coopHaz: true }, o);
      this.mat = new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.4, depthWrite: false });
      const geo = new T.BoxGeometry(2.2, 0.04, 1); geo.translate(0, 0, 0.5);
      this.line = new T.Mesh(geo, this.mat); this.mesh = new T.Group(); this.mesh.add(this.line);
      this.next();
    }
    next() {
      const b = this.owner, t = alive(b.opp) ? b.opp : players().find(alive) || b.opp;
      this.dir = tv.copy(t.pos).sub(b.pos).setY(0); if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1); this.dir = this.dir.clone().normalize();
      this.dist = Math.min(30, flatD(t.pos, b.pos) + 5); this.ph = 'aim'; this.pt = 0; this.hitSet = new Set();
      b.yaw = Math.atan2(this.dir.x, this.dir.z);
      this.line.scale.z = this.dist; this.line.visible = true;
      G.SFX.play('omen', 0.6);
    }
    update(dt) {
      const b = this.owner; if (!alive(b)) { b.busy = 0; return false; }
      this.pt += dt; b.busy = 9; b.inp.mx = b.inp.mz = 0;
      this.mesh.position.set(b.pos.x, 0.06, b.pos.z); this.mesh.rotation.y = Math.atan2(this.dir.x, this.dir.z);
      if (this.ph === 'aim') {
        this.mat.opacity = 0.25 + 0.25 * Math.sin(this.pt * 25); b.yaw = Math.atan2(this.dir.x, this.dir.z);
        if (this.pt > 0.6) { this.ph = 'run'; this.pt = 0; this.line.visible = false; b.anim.play(G.CLIPS.dodgeF, { fade: 0.05, speed: 0.6 }); G.SFX.play('whoosh'); }
        return true;
      }
      const step = this.spd * dt; this.dist -= step;
      b.pos.addScaledVector(this.dir, step); b.vel.set(0, 0, 0); b.yaw = Math.atan2(this.dir.x, this.dir.z);
      const r = Math.hypot(b.pos.x, b.pos.z); if (r > G.ARENA_R - 0.5) { b.pos.x *= (G.ARENA_R - 0.5) / r; b.pos.z *= (G.ARENA_R - 0.5) / r; this.dist = 0; FX.shake(0.5); G.SFX.play('heavy'); }
      FX.elBurst(b.def.el === 'lapse' ? 'fire' : b.def.el, b.pos.clone().setY(0.4), 2, { spread: 0.6 });
      for (const p of players()) {
        if (!alive(p) || this.hitSet.has(p) || flatD(p.pos, b.pos) > 1.5 * b.def.scale * 0.8) continue;
        this.hitSet.add(p);
        G.hit(p, { src: b, dmg: this.dmg, kb: 13, up: 6, heavy: true, el: b.def.el, dir: this.dir.clone() });
      }
      if (this.dist <= 0) {
        if (--this.n > 0) { this.next(); return true; }
        b.busy = 0.35; return false;
      }
      return true;
    }
    cleanup() { this.mat.dispose(); }
  }

  // campanha online: o host repassa os perigos dos chefes (o convidado cria a mesma coisa do lado dele)
  Bullet.net = 'B'; Blast.net = 'L'; Shock.net = 'S'; Beam.net = 'M'; Charge.net = 'C';
  const HZC = { B: Bullet, L: Blast, S: Shock, M: Beam, C: Charge };
  const HZK = { B: ['pos', 'vel', 'col', 'el', 'dmg', 'r', 'home', 'life', 'kb', 'up', 'chill', 'burn', 'slow', 'acc'], L: ['pos', 'r', 'delay', 'dmg', 'el', 'col', 'root', 'up', 'kb'],
    S: ['c', 'dmg', 'el', 'col', 'r1', 'spd'], M: ['a', 'w', 'dmg', 'el', 'col', 'dur', 'warm', 'len'], C: ['n', 'dmg', 'spd'] };

  // ---------------- Padrões dos chefes ----------------
  const aimAt = (b, t) => Math.atan2(t.pos.x - b.pos.x, t.pos.z - b.pos.z);
  const tgtOf = (b) => (alive(b.opp) ? b.opp : players().find(alive) || b.opp);
  const tele = (b) => {
    const c = G.BASIC[b.el]; if (c && c.length) b.anim.play(c[G.randi(0, c.length - 1)].clip, { fade: 0.08, speed: 0.7 });
    FX.glow(b.pos.clone().setY(1.6 * b.def.scale), 14, { color: b.def.col, speed: 4 }); G.SFX.play('chi');
  };
  const tierDmg = (b, base) => Math.round(base * (1 + (b.bi || 0) * 6 / LAST * 0.08)); // mesmo ganho de antes do 1º ao último chefe
  // tiro solto de qualquer ponto (para golpes que não saem do corpo do chefe)
  const shotAt = (b, pos, vel, o = {}) => G.W.add(new Bullet(Object.assign({ owner: b, pos: pos.clone(), vel, col: b.def.col, el: b.def.el, dmg: tierDmg(b, 42) }, o)));
  const inArena = (v, m = 1) => { const r = Math.hypot(v.x, v.z); if (r > G.ARENA_R - m) v.multiplyScalar((G.ARENA_R - m) / r); return v; };
  const blastAt = (b, pos, o = {}) => G.W.add(new Blast(Object.assign({ owner: b, pos: inArena(pos.clone().setY(0)), r: 2.2, delay: 1.1, dmg: tierDmg(b, 70), el: b.def.el, col: b.def.col, up: 7 }, o)));
  const PAT = {
    ring(b, off) { tele(b); Co.later(0.45, () => { if (!alive(b)) return; const n = 14 + b.phase * 4, a0 = (off || 0) + Math.random() * 6.28; for (let i = 0; i < n; i++) Co.shoot(b, a0 + (i / n) * Math.PI * 2, 8.5 + b.phase * 1.5); G.SFX.play('boom', 0.5); }); return 0.8; },
    ring2(b) { PAT.ring(b); Co.later(0.8, () => alive(b) && PAT.ring(b, 0.12)); return 1.3; },
    fan(b, t) { tele(b); Co.later(0.4, () => { if (!alive(b)) return; const tg = t || tgtOf(b), a = aimAt(b, tg), n = 5 + b.phase * 2, sp = 0.95; for (let i = 0; i < n; i++) Co.shoot(b, a + (i / (n - 1) - 0.5) * sp, 15, { r: 0.42 }); G.SFX.play('whoosh'); }); return 0.7; },
    fan2(b) { const P = players(), a = P[0], c = P[P.length - 1]; PAT.fan(b, a.state !== 'dead' ? a : c); Co.later(0.55, () => alive(b) && PAT.fan(b, c.state !== 'dead' ? c : a)); return 1.1; },
    spiral(b) { tele(b); G.W.add(new Emitter({ owner: b, dur: 2.6, rate: 0.1 - b.phase * 0.01, arms: 2, rot: 2.4, spd: 8.5 })); return 1.0; },
    spiral2(b) { tele(b); G.W.add(new Emitter({ owner: b, dur: 3.2, rate: 0.085, arms: 3, rot: Math.random() < 0.5 ? -2.7 : 2.7, spd: 9.5 })); return 1.2; },
    rain(b, root) {
      tele(b);
      const spots = [];
      for (const p of players()) if (alive(p)) spots.push(p.pos.clone().addScaledVector(p.vel, 0.5));
      const extra = 3 + b.phase * 2;
      for (let i = 0; i < extra; i++) { const p = G.pick(players()); const a = Math.random() * 6.28, d = G.rand(2, 8); spots.push(tv.set(p.pos.x + Math.cos(a) * d, 0, p.pos.z + Math.sin(a) * d).clone()); }
      spots.forEach((s, i) => { const r = Math.hypot(s.x, s.z); if (r > G.ARENA_R - 1) s.multiplyScalar((G.ARENA_R - 1) / r); Co.later(i * 0.08, () => alive(b) && G.W.add(new Blast({ owner: b, pos: s, r: root ? 2 : 2.3, delay: 1.15, dmg: tierDmg(b, root ? 45 : 70), el: b.def.el === 'lapse' ? 'lapse' : b.def.el, col: b.def.col, root: root ? 1.6 : 0, up: root ? 0 : 7 }))); });
      return 0.6;
    },
    webrain(b) { return PAT.rain(b, true); },
    shock(b) { tele(b); Co.later(0.5, () => { if (!alive(b)) return; G.W.add(new Shock({ owner: b, c: b.pos, dmg: tierDmg(b, 60), el: b.def.el, col: b.def.col })); FX.shake(0.6); G.SFX.play('rumble'); FX.crack(b.pos, 5, 2); }); return 0.9; },
    shock2(b) { PAT.shock(b); Co.later(0.6, () => alive(b) && PAT.shock(b)); Co.later(1.2, () => alive(b) && PAT.shock(b)); return 1.9; },
    beam(b, n = 1) { tele(b); const a0 = aimAt(b, tgtOf(b)) - 0.9, w = (Math.random() < 0.5 ? -1 : 1) * (0.85 + b.phase * 0.15); for (let i = 0; i < n; i++) G.W.add(new Beam({ owner: b, a: a0 + (i / n) * Math.PI * 2, w, dmg: tierDmg(b, 24), el: b.def.el === 'lapse' ? 'lapse' : b.def.el, col: b.def.col, dur: 2.2 + b.phase * 0.4 })); return 3.3 + b.phase * 0.4; },
    beam2(b) { return PAT.beam(b, 2); },
    beam4(b) { return PAT.beam(b, 4); },
    charge(b, n = 1) { G.W.add(new Charge({ owner: b, n, dmg: tierDmg(b, 85) })); return 9; },
    charge3(b) { return PAT.charge(b, 3); },
    summon(b) { tele(b); G.SFX.play('roar', 0.6); Co.later(0.5, () => alive(b) && Co.summon(1 + (b.phase > 0 ? 1 : 0), b.def.minEl, b)); return 0.9; },
    blink(b) {
      FX.smoke(b.pos.clone().setY(1), 22, { spread: 2, size: 1.1 }); G.SFX.play('poof');
      let best = null, bd = -1;
      for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, d = G.rand(4, 14), c = G.v3(Math.cos(a) * d, 0, Math.sin(a) * d); const m = Math.min(...players().map((p) => flatD(p.pos, c))); if (m > bd && m < 12) { bd = m; best = c; } }
      if (best) b.pos.copy(best); b.vel.set(0, 0, 0);
      FX.smoke(b.pos.clone().setY(1), 22, { spread: 2, size: 1.1 });
      Co.later(0.35, () => alive(b) && PAT.ring(b));
      return 1.1;
    },
    homing(b) {
      tele(b);
      Co.later(0.4, () => {
        if (!alive(b)) return;
        for (const p of players()) if (alive(p)) { const a = aimAt(b, p); for (let i = -1; i <= 1; i++) Co.shoot(b, a + i * 0.7, 6.5, { home: 1.7, life: 5.5, r: 0.45, dmg: tierDmg(b, 50) }); }
        G.SFX.play('zap', 0.6);
      });
      return 0.8;
    },

    // ----- golpes exclusivos de cada chefe -----
    // Golem: pedregulhos enormes caem em cima de cada jogador (círculo grande, demora mais, dói muito)
    avalanche(b) {
      tele(b); FX.shake(0.4); G.SFX.play('rumble');
      for (const p of players()) if (alive(p)) {
        blastAt(b, p.pos.clone().addScaledVector(p.vel, 0.4), { r: 3.4, delay: 1.5, dmg: tierDmg(b, 95), up: 9 });
        for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; Co.later(0.5 + i * 0.25, () => alive(b) && blastAt(b, tv.set(p.pos.x + Math.cos(a) * 4, 0, p.pos.z + Math.sin(a) * 4), { r: 1.6, delay: 1, dmg: tierDmg(b, 50) })); }
      }
      return 1.4;
    },
    // Marés: três ondas no chão (pule!) e um anel de gotas que gelam
    maremoto(b) {
      tele(b);
      for (let i = 0; i < 3; i++) Co.later(0.4 + i * 0.55, () => { if (!alive(b)) return; G.W.add(new Shock({ owner: b, c: b.pos, dmg: tierDmg(b, 55), el: 'water', col: 0x7fd4ff, spd: 9 })); G.SFX.play('splash', 0.8); });
      Co.later(1.9, () => { if (!alive(b)) return; const n = 18; for (let i = 0; i < n; i++) Co.shoot(b, (i / n) * 6.283, 7.5, { chill: 1.5, r: 0.38 }); });
      return 2.4;
    },
    // Brasa: uma trilha de explosões de magma anda do chefe até cada jogador
    trilha(b) {
      tele(b);
      for (const p of players()) if (alive(p)) {
        const from = b.pos.clone(), to = p.pos.clone(), n = Math.max(4, Math.round(flatD(from, to) / 2.2));
        for (let i = 1; i <= n + 2; i++) { const k = i / n; Co.later(i * 0.12, () => alive(b) && blastAt(b, from.clone().lerp(to, k).setY(0), { r: 1.5, delay: 0.75, dmg: tierDmg(b, 55), up: 5 })); }
      }
      return 1.3;
    },
    // Monge: dois tornados grandes e lentos que perseguem os jogadores e jogam para cima
    tornado(b) {
      tele(b); G.SFX.play('whoosh');
      Co.later(0.4, () => { if (!alive(b)) return; for (const p of players()) if (alive(p)) Co.shoot(b, aimAt(b, p), 4.2, { home: 1.1, life: 6.5, r: 0.95, dmg: tierDmg(b, 60), up: 9, kb: 3 }); });
      return 1.0;
    },
    // Sem-Rosto: três sósias de fumaça aparecem em volta e atiram ao mesmo tempo
    sosias(b) {
      G.SFX.play('poof');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 + Math.random(), c = inArena(G.v3(Math.cos(a) * 9, 0, Math.sin(a) * 9), 2);
        FX.smoke(c.clone().setY(1), 14, { spread: 1.4, size: 1 });
        Co.later(0.6, () => {
          if (!alive(b)) return;
          const t = players().filter(alive).sort((x, y) => flatD(x.pos, c) - flatD(y.pos, c))[0]; if (!t) return;
          const a0 = Math.atan2(t.pos.x - c.x, t.pos.z - c.z), o = c.clone().setY(1.1);
          for (let k = -2; k <= 2; k++) { const aa = a0 + k * 0.22; shotAt(b, o, new T.Vector3(Math.sin(aa) * 12, 0, Math.cos(aa) * 12), { r: 0.36 }); }
          FX.smoke(o, 8, { spread: 1, size: 0.8 });
        });
      }
      return 1.2;
    },
    // Tecelã: fios giram em volta dela enquanto teias prendem o chão embaixo dos jogadores
    tear(b) {
      tele(b);
      for (let i = 0; i < 3; i++) G.W.add(new Beam({ owner: b, a: (i / 3) * 6.283, w: 0.55, warm: 1.0, dur: 3.2, dmg: tierDmg(b, 18), el: 'web', col: 0xf4f4ff }));
      Co.later(0.8, () => { if (!alive(b)) return; for (const p of players()) if (alive(p)) blastAt(b, p.pos, { r: 2, delay: 1.1, dmg: tierDmg(b, 40), root: 1.4, up: 0 }); });
      return 4.3;
    },
    // Punho Estelar: uma rajada de socos (balas rápidas e curtas) em leque contra um jogador
    rajada(b) {
      const t = tgtOf(b); tele(b);
      for (let i = 0; i < 16; i++) Co.later(0.35 + i * 0.07, () => { if (!alive(b) || !alive(t)) return; const a = aimAt(b, t) + G.rand(-0.35, 0.35); Co.shoot(b, a, 20, { r: 0.32, life: 0.9, dmg: tierDmg(b, 20), kb: 2, up: 0 }); G.SFX.play('hit', 0.25); });
      return 1.6;
    },
    // Barão Trovão: raios retos travam em cada jogador por um instante e disparam
    relampago(b) {
      tele(b);
      for (const p of players()) if (alive(p)) G.W.add(new Beam({ owner: b, a: aimAt(b, p), w: 0, warm: 0.7, dur: 0.45, dmg: tierDmg(b, 45), el: 'volt', col: 0xfff27a }));
      Co.later(1.3, () => { if (!alive(b)) return; for (const p of players()) if (alive(p)) G.W.add(new Beam({ owner: b, a: aimAt(b, p), w: 0, warm: 0.5, dur: 0.4, dmg: tierDmg(b, 45), el: 'volt', col: 0xfff27a })); });
      return 2.4;
    },
    // Tormenta: granizo cai do céu em cima dos jogadores (e gela)
    granizo(b) {
      tele(b);
      for (let i = 0; i < 14 + b.phase * 4; i++) Co.later(0.3 + i * 0.09, () => {
        if (!alive(b)) return;
        const p = G.pick(players().filter(alive)); if (!p) return;
        const x = inArena(G.v3(p.pos.x + G.rand(-3, 3), 0, p.pos.z + G.rand(-3, 3)));
        shotAt(b, x.setY(11), new T.Vector3(0, -15, 0), { r: 0.42, chill: 1.2, dmg: tierDmg(b, 30), kb: 2, up: 0 });
      });
      return 1.6;
    },
    // Tormenta: raios caem por toda a arena (os círculos avisam)
    tempestade(b) {
      tele(b); G.SFX.play('zap');
      for (let i = 0; i < 12 + b.phase * 3; i++) Co.later(i * 0.12, () => { if (!alive(b)) return; const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * (G.ARENA_R - 1.5); blastAt(b, G.v3(Math.cos(a) * d, 0, Math.sin(a) * d), { r: 1.7, delay: 0.9, dmg: tierDmg(b, 60), col: 0xfff27a, el: 'volt' }); });
      return 1.8;
    },
    // Eclipse: um anel de sombras se fecha em volta de cada jogador (só um lado fica aberto)
    jaula(b) {
      tele(b);
      for (const p of players()) if (alive(p)) {
        const c = p.pos.clone(), gap = Math.random() * 6.28, n = 8;
        for (let i = 0; i < n; i++) { const a = gap + ((i + 1) / (n + 1)) * 6.283; blastAt(b, G.v3(c.x + Math.cos(a) * 3, 0, c.z + Math.sin(a) * 3), { r: 1.35, delay: 1.3, dmg: tierDmg(b, 55) }); }
        Co.later(1.4, () => alive(b) && blastAt(b, c, { r: 1.6, delay: 0.6, dmg: tierDmg(b, 55) }));
      }
      return 1.9;
    },
    // Arauto do Destino: marca onde os jogadores estão e a explosão se repete 3 vezes no mesmo lugar
    eco(b) {
      tele(b);
      const spots = players().filter(alive).map((p) => p.pos.clone());
      for (let k = 0; k < 3; k++) Co.later(k * 0.8, () => { if (!alive(b)) return; spots.forEach((s) => blastAt(b, s, { r: 2.4 - k * 0.2, delay: 0.95, dmg: tierDmg(b, 55) })); if (k) for (const p of players()) if (alive(p)) spots.push(p.pos.clone()); });
      return 2.2;
    },
    // Sacerdote Celeste: espiral que gira cada vez mais rápido, com balas que aceleram
    aceleracao(b) {
      tele(b); G.SFX.play('chi');
      G.W.add(new Emitter({ owner: b, dur: 3.4, rate: 0.08, arms: 3, rot: Math.random() < 0.5 ? -1.2 : 1.2, racc: 1.4, spd: 4.5, bacc: 0.9 }));
      return 1.6;
    },
    // Mestre das Formas: vira um "alien" e usa o golpe exclusivo de outro chefe
    transformar(b) {
      FX.flash(b.pos.clone().setY(1.5), 0x3aff6a, 5, 0.35); FX.glow(b.pos.clone().setY(1.2), 24, { color: 0x3aff6a, speed: 5 }); G.SFX.play('zap');
      const k = G.pick(['avalanche', 'maremoto', 'trilha', 'tornado', 'rajada', 'relampago', 'jaula', 'eco']);
      Co.later(0.45, () => { if (!alive(b)) return; G.UI.msg(SIG[k], 1.0); PAT[k](b); });
      return 2.2;
    },
    // Imperador: some, reaparece atrás de um jogador e corta em leque duas vezes
    apagar(b) {
      const t = tgtOf(b); if (!alive(t)) return PAT.fan2(b);
      FX.glow(b.pos.clone().setY(1), 20, { color: 0xe0203e, speed: 5 }); FX.screen('rgba(200,20,50,.35)', 0.35); G.SFX.play('omen');
      const back = G.v3(-Math.sin(t.yaw), 0, -Math.cos(t.yaw)).multiplyScalar(3.5);
      b.pos.copy(inArena(t.pos.clone().add(back).setY(0), 1.5)); b.vel.set(0, 0, 0); b.yaw = aimAt(b, t);
      FX.glow(b.pos.clone().setY(1), 20, { color: 0xe0203e, speed: 5 });
      Co.later(0.45, () => alive(b) && PAT.fan(b, t));
      Co.later(0.95, () => alive(b) && PAT.fan(b, t));
      return 1.6;
    },
  };

  // ---------------- O modo ----------------
  const Co = (G.Coop = {
    foes: [], pool: {}, tm: [], idx: 0, lives: LIVES, kills: 0, time: 0, enc: null, queue: [], cfg: null, boss: null,
    spawnT: 0, assignT: 0, clearT: 0, wipeT: 0, over: false, revive: [0, 0], C: {},
    later(t, fn) { this.tm.push({ t, fn }); },
    shoot(b, a, spd, o = {}) {
      const p = b.pos.clone().setY(b.pos.y + 1.1 * Math.min(1.2, b.def.scale * 0.7));
      p.x += Math.sin(a) * 0.9; p.z += Math.cos(a) * 0.9;
      return G.W.add(new Bullet(Object.assign({ owner: b, pos: p, vel: new T.Vector3(Math.sin(a) * spd, 0, Math.cos(a) * spd), col: b.def.col, el: b.def.el === 'lapse' ? 'lapse' : b.def.el, dmg: tierDmg(b, 42) }, o)));
    },
    load() {
      try { const d = JSON.parse(localStorage.getItem(saveKey())); if (d && !d.v && d.idx >= 0) d.idx = migrate(d.idx | 0); if (d && d.idx >= 0 && d.idx < ENC.length) return { idx: d.idx | 0, lives: G.clamp(d.lives | 0, 1, LIVES), kills: d.kills | 0, time: +d.time || 0 }; } catch (e) {}
      return { idx: 0, lives: LIVES, kills: 0, time: 0 };
    },
    save() { localStorage.setItem(saveKey(), JSON.stringify({ v: 2, idx: this.idx, lives: this.lives, kills: this.kills, time: Math.round(this.time) })); },
    // cheat: pula na hora para qualquer fase ou chefe (vidas cheias; o progresso salvo vai junto)
    jumpTo(i) {
      i = G.clamp(i | 0, 0, ENC.length - 1);
      this.idx = i; this.lives = LIVES; this.save();
      G.UI.pause(false); this.start(false);
    },
    label(e) { return `Cap. ${e.ci + 1} · ${CH[e.ci].n} · ` + (e.kind === 'boss' ? 'CHEFE' : `Fase ${e.s + 1}/${NST}`); },
    progText() { const d = this.load(); return `Progresso salvo: ${this.label(ENC[d.idx])} · ${'❤'.repeat(d.lives)}${'🖤'.repeat(LIVES - d.lives)}`; },

    // ---------- inimigos ----------
    getFoe(el, look) {
      const key = el + '|' + look, pool = this.pool[key] || (this.pool[key] = []);
      let f = pool.find((x) => !x.active);
      if (!f) {
        f = new G.Fighter(G.W, el, { look });
        if (G.smokePrewarm) try { G.smokePrewarm(f); } catch (e) {}
        if (G.starPrewarm) try { G.starPrewarm(f); } catch (e) {}
        if (G.lapsePrewarm) try { G.lapsePrewarm(f); } catch (e) {}
        if (G.heavenPrewarm) try { G.heavenPrewarm(f); } catch (e) {}
        if (G.umbraPrewarm) try { G.umbraPrewarm(f); } catch (e) {}
        if (G.weatherPrewarm) try { G.weatherPrewarm(f); } catch (e) {}
        if (G.causaPrewarm) try { G.causaPrewarm(f); } catch (e) {}
        if (G.omniPrewarm) try { G.omniPrewarm(f); } catch (e) {}
        pool.push(f);
      }
      f.active = true; f.dummyOff = false; f.dummy = false; f.foe = true;
      return f;
    },
    deactivate(f) {
      if (G.starRemove) try { G.starRemove(f); } catch (e) {}
      f.reset(G.v3(0, -80, 0), 0); f.rig.setVisible(false); f.shadow.visible = false;
      f.active = false; f.dummyOff = true; f.boss = false; f.minion = false; f.def = null; f.remote = false; f.nid = 0;
      f.rig.root.scale.setScalar(1);
      const i = this.foes.indexOf(f); if (i >= 0) this.foes.splice(i, 1);
    },
    // monta antes, durante o aviso da fase, os inimigos que ela vai usar: criar um lutador no meio da luta trava o jogo
    prebuild(e) {
      const want = {}, need = (el, n) => { const k = el + '|' + el + '2'; want[k] = Math.max(want[k] || 0, n); };
      if (e.kind === 'horde') {
        const cnt = {};
        for (const x of this.foes.concat(this.queue)) cnt[x.el] = (cnt[x.el] || 0) + 1;
        for (const el in cnt) need(el, Math.min(cnt[el], this.cfg.max));
      } else if (this.boss) {
        const d = this.boss.def;
        if (d.minEl) need(d.minEl, 2); else for (const el of CH[LAST].mix || []) need(el, 1);
      }
      let i = 0;
      for (const k in want) {
        const [el, look] = k.split('|');
        for (let n = (this.pool[k] || []).length; n < want[k]; n++) this.later(0.15 + 0.3 * i++, () => { if (G.coop && G.mode === 'fight') this.warm(el, look); });
      }
    },
    warm(el, look) {
      const free = (this.pool[el + '|' + look] || []).filter((x) => !x.active);
      free.forEach((x) => (x.active = true)); // força o getFoe a criar um novo (com todos os pré-aquecimentos)
      const f = this.getFoe(el, look);
      free.forEach((x) => (x.active = false));
      this.deactivate(f);
    },
    purge(all) {
      for (const f of this.foes.slice()) this.deactivate(f);
      this.foes = [];
      if (all) {
        for (const k in this.pool) for (const f of this.pool[k]) { G.scene.remove(f.rig.root); G.scene.remove(f.rig.fxGroup); G.scene.remove(f.shadow); }
        this.pool = {};
      }
    },
    spawnPos(near) {
      let best = null, bd = -1;
      for (let i = 0; i < 10; i++) {
        let c;
        if (near) { const a = Math.random() * 6.28, d = G.rand(2.5, 4); c = G.v3(near.pos.x + Math.cos(a) * d, 0, near.pos.z + Math.sin(a) * d); const r = Math.hypot(c.x, c.z); if (r > G.ARENA_R - 1) c.multiplyScalar((G.ARENA_R - 1) / r); }
        else { const a = Math.random() * 6.28, d = G.rand(13, 17); c = G.v3(Math.cos(a) * d, 0, Math.sin(a) * d); }
        const m = Math.min(...players().map((p) => flatD(p.pos, c)));
        if (m > bd) { bd = m; best = c; }
      }
      return best;
    },
    spawnFx(pos, el, big) {
      const c = FX.elCol(el === 'lapse' ? 'star' : el);
      FX.flash(pos.clone().setY(1), c, big ? 4 : 2, 0.3); FX.dust(pos, big ? 24 : 12, { spread: big ? 3 : 1.6 });
      FX.ring(pos.clone().setY(0.1), 0.3, big ? 5 : 2.4, 0.45, { color: c });
      ELFX(el, pos.clone().setY(0.8), big ? 18 : 8);
      G.SFX.play(big ? 'roar' : 'poof', big ? 1 : 0.6);
    },
    spawnMinion(el, elite, near) {
      if (this.guest) return null; // online: só o host cria inimigos (o convidado recebe pelo c_fs)
      const cfg = this.cfg;
      const f = this.getFoe(el, el + '2');
      f.minion = true; f.boss = false; f.elite = !!elite;
      f.maxHp = Math.round(cfg.hp * (elite ? 1.9 : 1) * 0.5); // vida dos NPCs da campanha cortada pela metade
      const pos = this.spawnPos(near);
      f.reset(pos, Math.atan2(-pos.x, -pos.z));
      f.deck = minionDeck(el, elite);
      f.addBuff('power', 1e9, { val: cfg.mul * (elite ? 1.25 : 1) - 1 });
      f.rig.root.scale.setScalar(elite ? 1.15 : 1);
      f.aiLv = Math.min(2, cfg.lv + (elite ? 1 : 0)); f.ai = null; f.inv = 0.9; f.chi = 35;
      f.name = (elite ? 'Elite ' : '') + G.ELN[el];
      f.opp = players().find(alive) || G.P1;
      this.foes.push(f);
      this.spawnFx(pos, el, false);
      this.assignT = 0;
      if (this.hostN) this.netSpawn(f, el + '2', cfg.mul * (elite ? 1.25 : 1) - 1);
      return f;
    },
    pickEl() { const c = CH[this.enc.ci]; return c.el && Math.random() < 0.7 ? c.el : G.pick(c.mix); },
    summon(n, el, near) {
      for (let i = 0; i < n; i++) {
        if (this.foes.filter(alive).length >= 3) return;
        this.spawnMinion(el || G.pick(CH[LAST].mix), false, near);
      }
    },
    spawnBoss(e) {
      if (this.guest) return null;
      const def = BOSS[CH[e.ci].boss];
      const f = this.getFoe(def.el, def.look);
      f.boss = true; f.minion = false; f.def = def; f.bi = e.ci;
      f.maxHp = Math.round(def.hp * 0.25 * (G.coopSolo ? 0.7 : 1)); f.reset(G.v3(0, 0, 9), Math.PI); // chefes: vida cortada pela metade duas vezes (25%)
      f.deck = G.AI.deckFor(def.el);
      f.addBuff('power', 1e9, { val: def.dmg });
      f.rig.root.scale.setScalar(def.scale);
      f.phase = 0; f.patT = 3.2; f.busy = 0; f.aiLv = 2; f.ai = null; f.chi = 60;
      f.name = def.n; f.opp = G.P1;
      this.foes.push(f); this.boss = f;
      this.spawnFx(f.pos, def.el, true);
      if (this.hostN) this.netSpawn(f, def.look, def.dmg);
      return f;
    },

    // ---------- fluxo ----------
    begin(p1El, p1Deck, p2El, p2Deck, solo) {
      const UI = G.UI;
      this.purge(true);
      G.coop = true; G.coopSolo = !!solo; document.body.classList.add('coop'); document.body.classList.toggle('solo', !!solo);
      UI.rebuild(p1El, p2El, false);
      G.P2.pad = !solo; G.P1.coopPl = 1; G.P2.coopPl = 2;
      G.P1.deck = p1Deck.slice(); G.P2.deck = p2Deck.slice();
      G.P1.name = (solo ? 'Você (' : 'Jogador 1 (') + G.ELN[p1El] + ')'; G.P2.name = 'Jogador 2 (' + G.ELN[p2El] + ')';
      $('#n1').textContent = G.P1.name; $('#n2').textContent = G.P2.name;
      $('#pl1').className = 'pl ' + p1El; $('#pl2').className = 'pl r ' + p2El;
      UI.buildSlots(); this.C = {}; UI.dmgBar = [1, 1]; UI.wins = [0, 0];
      const d = this.load(); this.idx = d.idx; this.lives = d.lives; this.kills = d.kills; this.time = d.time;
      G.mode = 'fight'; G.Cam.mode = 'coop'; G.paused = false;
      UI.show('hud');
      this.start(false);
    },
    start(keep) {
      const e = (this.enc = ENC[this.idx]), ch = CH[e.ci];
      const hp = players().map((p) => p.hp), chi = players().map((p) => p.chi);
      G.W.clear(); FX.clear(); this.purge(false);
      this.tm = []; this.clearT = 0; this.wipeT = 0; this.boss = null; this.over = false; this.revive = [0, 0]; this.spawnT = 0.6; this.assignT = 0;
      if (G.scene.fog) G.scene.fog.color.setHex(ch.fog);
      if (G.CoopMaps) try { G.CoopMaps.apply(ch.el); } catch (er) { console.error(er); } // mapa do capítulo
      const sw = this.guest ? -1 : 1; // online: o convidado nasce do lado direito (as posições são as mesmas nos dois PCs)
      G.P1.reset(G.v3(-2.2 * sw, 0, -5), 0); G.P2.reset(G.v3(2.2 * sw, 0, -5), 0);
      if (keep) players().forEach((p, i) => { p.hp = Math.max(1, Math.min(p.maxHp, hp[i])); p.chi = chi[i]; });
      if (G.Portoes) players().forEach((p) => G.Portoes.stage(p, keep)); // portões: a fase seguinte guarda metade do embalo
      if (G.coopSolo) this.hideP2();
      this.cfg = cfgFor(e.s);
      G.fightLive = false;
      if (this.net) { if (G.Net.host) this.serial = (this.serial || 0) + 1; G.UI.round = this.serial; G.Net.roundReset(); this.fsx = null; this.snT = 0; this.deadRx = null; }
      if (this.guest) this.queue = (this.netQ || []).map((el) => ({ el, elite: false })); // os inimigos chegam do host
      else if (e.kind === 'horde') {
        this.queue = [];
        for (let i = 0; i < this.cfg.count; i++) this.queue.push({ el: this.pickEl(), elite: i > 1 && Math.random() < this.cfg.elite });
        if (this.hostN) this.netStart(keep);
        for (let i = 0; i < this.cfg.max; i++) { const q = this.queue.shift(); this.spawnMinion(q.el, q.elite); }
      } else { this.queue = []; if (this.hostN) this.netStart(keep); this.spawnBoss(e); }
      this.prebuild(e);
      this.retarget(); this.assign();
      for (let i = 0; i < 60; i++) G.Cam.update(0.05, 0.05, G.camera, G.P1, G.P2);
      const UI = G.UI;
      if (e.kind === 'boss') { UI.msg('CHEFE!', 1.4); this.later(1.4, () => UI.msg(this.boss.def.n.toUpperCase(), 1.6)); this.later(3.0, () => this.go()); }
      else if (e.k === 0) { UI.msg('CAPÍTULO ' + (e.ci + 1), 1.4); this.later(1.4, () => UI.msg(ch.n.toUpperCase(), 1.4)); this.later(2.8, () => UI.msg('FASE ' + (e.s + 1), 1.0)); this.later(3.8, () => this.go()); }
      else { UI.msg('FASE ' + (e.s + 1), 1.2); this.later(1.3, () => this.go()); }
    },
    // solo: o lutador 2 some da arena (ninguém mira nele, não aparece, não leva dano)
    hideP2() {
      const e = G.P2; if (!e) return;
      if (G.starRemove) try { G.starRemove(e); } catch (er) {}
      e.reset(G.v3(0, -80, 0), 0); e.rig.setVisible(false); e.shadow.visible = false;
      e.dummyOff = true; e.pad = false; e.inp.mx = e.inp.mz = 0; e.opp = G.P1;
    },
    go(fromNet) { if (!G.coop || G.mode !== 'fight') return; if (this.guest && !fromNet) return; if (this.hostN) G.Net.send({ t: 'c_go', sr: this.serial }); G.fightLive = true; G.UI.msg('LUTEM!', 0.8); G.SFX.play('rock'); },
    stop(keepEnd) {
      document.body.classList.remove('coop', 'nopad', 'solo');
      if (!keepEnd) $('#eAgain').textContent = 'Revanche';
      if (!G.coop) return;
      G.coop = false; G.coopSolo = false; G.fightLive = false; this.tm = []; this.fsx = null; this.pendSt = null;
      G.W.clear(); this.purge(true);
      if (G.scene.fog) G.scene.fog.color.setHex(0xe9d9bc);
      if (G.CoopMaps) G.CoopMaps.restore();
    },
    stageClear() {
      const e = this.enc, UI = G.UI;
      G.fightLive = false;
      if (this.hostN) G.Net.send({ t: 'c_cl', sr: this.serial });
      for (const x of G.W.ents) if (x.coopHaz || x.owner && x.owner.foe) x.dead = true;
      UI.msg(e.kind === 'boss' ? 'CHEFE DERROTADO!' : 'FASE CONCLUÍDA!', 2);
      G.SFX.play('parry');
      // cura: depois de chefe, tudo; depois de fase, um pouco. Quem caiu levanta.
      for (const p of players()) {
        if (p.state === 'dead') this.reviveP(p, e.kind === 'boss' ? 1 : 0.35);
        else p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (e.kind === 'boss' ? 1 : 0.35));
        p.chi = Math.min(p.maxChi, p.chi + 30);
        if (e.kind === 'boss') { p.endMove(true); p.state = 'win'; p.anim.play(p.el === 'earth' || p.el === 'fire' || p.el === 'star' ? G.CLIPS.victoryE : G.CLIPS.victoryA); }
      }
      this.idx++;
      if (this.guest) return; // online: a próxima fase (ou o fim) vem do host
      if (this.idx >= ENC.length) { this.later(3.5, () => this.finish(true)); return; }
      this.save();
      this.later(e.kind === 'boss' ? 4.5 : 3, () => { if (G.coop && G.mode === 'fight') this.start(true); });
    },
    wipe(netLives) {
      const UI = G.UI;
      if (this.guest) { this.lives = netLives; G.fightLive = false; if (this.lives > 0) UI.msg(this.lives === 1 ? 'ÚLTIMA VIDA!' : 'RESTAM ' + this.lives + ' VIDAS', 2); return; }
      this.lives--; G.fightLive = false;
      if (this.hostN) G.Net.send({ t: 'c_wp', sr: this.serial, l: this.lives });
      if (this.lives <= 0) { this.finish(false); return; }
      this.save();
      UI.msg(this.lives === 1 ? 'ÚLTIMA VIDA!' : 'RESTAM ' + this.lives + ' VIDAS', 2);
      this.later(2.4, () => { if (G.coop && G.mode === 'fight') this.start(false); });
    },
    finish(won) {
      const UI = G.UI, label = this.label(this.enc), mins = Math.round(this.time / 60);
      const solo = !!G.coopSolo;
      if (this.hostN) G.Net.send({ t: 'c_fin', w: won ? 1 : 0, k: this.kills, tm: Math.round(this.time) });
      if (!this.guest) localStorage.setItem(saveKey(), JSON.stringify({ v: 2, idx: 0, lives: LIVES, kills: 0, time: 0 }));
      this.stop(true);
      $('#endTitle').textContent = won ? 'CAMPANHA VENCIDA!' : 'FIM DE JOGO';
      $('#endTitle').className = won ? 'win' : 'lose';
      $('#endSub').textContent = won ? `${solo ? 'Você derrotou' : 'A dupla derrotou'} os ${CH.length} chefes! ${this.kills} inimigos vencidos em ${mins} min.` : `As 3 vidas acabaram em ${label}. A campanha volta do começo! (${this.kills} inimigos vencidos)`;
      $('#eAgain').textContent = won ? 'Jogar de novo' : 'Recomeçar';
      UI.show('end');
      G.mode = 'menu'; G.Cam.mode = 'orbit'; G.Cam.orbitC = G.P1.pos.clone();
    },
    reviveP(p, frac) {
      const pos = p.pos.clone().setY(0), yaw = p.yaw;
      p.reset(pos, yaw); p.hp = Math.round(p.maxHp * frac); p.inv = 2; p.chi = 40;
      FX.glow(pos.clone().setY(1), 24, { color: 0x9dff8a, speed: 4 }); FX.ring(pos.clone().setY(0.1), 0.3, 3, 0.6, { color: 0x9dff8a });
      FX.text(pos.clone().setY(2.3), 'DE PÉ!', 'heal'); G.SFX.play('parry', 0.7);
      this.assignT = 0;
    },
    onKO(f) {
      if (!G.coop) return;
      if (f.foe) {
        f.dieAt = this.time;
        if (this.hostN && f.nid) { const v = f.vel, l = Math.hypot(v.x, v.z) || 1; G.Net.send({ t: 'c_fk', i: f.nid, dx: Math.round(v.x / l * 100) / 100, dz: Math.round(v.z / l * 100) / 100 }); }
        if (!f.boss) { this.kills++; return; }
        if (this.guest) { this.kills++; FX.slowmo(0.25, 1.8); FX.screen('rgba(255,240,200,.7)', 0.6); return; } // o fim da fase vem do host
        // chefe caiu: some tudo que é dele e dos ajudantes
        this.kills++;
        FX.slowmo(0.25, 1.8); FX.screen('rgba(255,240,200,.7)', 0.6);
        for (const x of this.foes) if (x !== f && alive(x)) { x.hp = 0; x.die(G.v3(0, 0, 1), {}); }
        this.later(1.6, () => this.stageClear());
        return;
      }
      // jogador caiu
      if (this.net && f === G.P2) this.deadRx = G.Net.rx; // só levanta com um estado novo do amigo
      G.UI.msg(G.coopSolo ? 'VOCÊ CAIU!' : this.net ? (f === G.P1 ? 'VOCÊ CAIU!' : 'SEU AMIGO CAIU!') : (f === G.P1 ? 'JOGADOR 1' : 'JOGADOR 2') + ' CAIU!', 1.4);
      this.assignT = 0;
    },

    // ---------- alvos ----------
    retarget() {
      const foes = this.foes.filter(alive);
      if (!foes.length) return;
      for (const p of players()) {
        if (p.remote) continue; // online: o alvo do amigo vem do PC dele
        let best = null, bd = 1e9;
        for (const f of foes) { const d = flatD(f.pos, p.pos) - (f === p.opp ? 3.5 : 0); if (d < bd) { bd = d; best = f; } }
        if (best) p.opp = best;
      }
    },
    // cada inimigo foca um jogador; às vezes dois vão em cima do mesmo
    assign() {
      if (this.guest) return; // online: o host decide quem cada inimigo persegue
      const P = players().filter(alive); if (!P.length) return;
      const foes = this.foes.filter(alive);
      const cnt = new Map(P.map((p) => [p, 0]));
      let last = null;
      for (const f of foes) {
        let t;
        if (P.length === 1) t = P[0];
        else if (last && Math.random() < this.cfg.gang) t = last;
        else t = P.reduce((a, b) => (cnt.get(b) < cnt.get(a) || (cnt.get(b) === cnt.get(a) && flatD(f.pos, b.pos) < flatD(f.pos, a.pos)) ? b : a));
        cnt.set(t, cnt.get(t) + 1); last = t;
        f.opp = t;
      }
    },
    // projéteis/áreas que passam por outro inimigo (ou pelo outro jogador) também acertam
    nearestFor(owner, p, rad) {
      const list = owner.coopPl ? this.foes : owner.foe ? players() : null;
      if (!list) return null;
      let best = null, bd = rad;
      for (const f of list) { if (!alive(f)) continue; const d = flatD(f.pos, p); if (d < bd) { bd = d; best = f; } }
      return best;
    },

    // ---------- campanha online (2 PCs) ----------
    // O host manda nos inimigos, nas fases e nas vidas; cada PC manda no próprio lutador (como no 1x1 online).
    // O convidado recebe: início de fase (c_st), "lutem" (c_go), inimigos novos (c_fs), estado dos inimigos ~15x/s (c_sn),
    // ações deles (c_fa), quedas (c_fk), padrões dos chefes (c_fp), perigos dos chefes (c_fh), fase limpa (c_cl), vida perdida (c_wp) e fim (c_fin).
    get net() { return !!(G.coop && G.Net && G.Net.on && G.Net.coop); },
    get guest() { return this.net && !G.Net.host; },
    get hostN() { return this.net && !!G.Net.host; },
    nidC: 0, serial: 0,
    code(f) { return (f === G.P1) === !!G.Net.host ? 0 : 1; }, // 0 = lutador do host, 1 = do convidado
    plOf(c) { return (c === 0) === !!G.Net.host ? G.P1 : G.P2; },
    byId(i) { if (!i) return null; for (const f of this.foes) if (f.nid === i) return f; return null; },
    beginNet(me, him) {
      const UI = G.UI;
      G.SFX.unlock();
      this.purge(true);
      G.coop = true; document.body.classList.add('coop');
      UI.pEl = me.el; UI.eEl = him.el;
      UI.rebuild(me.el, him.el, false);
      G.P2.remote = true; G.P2.pad = false; G.P1.coopPl = 1; G.P2.coopPl = 2;
      G.P1.deck = me.deck.slice(); G.P2.deck = him.deck.filter((id) => G.MOVES[id]).slice(0, 8);
      G.P1.name = 'Você (' + G.ELN[me.el] + ')'; G.P2.name = 'Amigo (' + G.ELN[him.el] + ')';
      $('#n1').textContent = G.P1.name; $('#n2').textContent = G.P2.name;
      $('#pl1').className = 'pl ' + me.el; $('#pl2').className = 'pl r ' + him.el;
      UI.buildSlots(); this.C = {}; UI.dmgBar = [1, 1]; UI.wins = [0, 0];
      if (!G.W._coopNet) { // o host repassa os perigos dos chefes que entram no mundo
        G.W._coopNet = true;
        const wadd = G.W.add;
        G.W.add = function (e) { const r = wadd.call(this, e); if (e && e.coopHaz && e.constructor.net && Co.hostN && e.owner && e.owner.nid) Co.netHaz(e); return r; };
      }
      this.fsx = null; this.enc = null; this.tm = [];
      G.mode = 'fight'; G.Cam.mode = 'coop'; G.paused = false;
      UI.show('hud');
      if (G.Net.host) { const d = this.load(); this.idx = d.idx; this.lives = d.lives; this.kills = d.kills; this.time = d.time; this.start(false); }
      else { this.time = 0; UI.msg('Esperando o host…', 3); const d = this.pendSt; this.pendSt = null; if (d) this.netRecv(d); }
    },
    netStart(keep) {
      G.Net.send({ t: 'c_st', sr: this.serial, idx: this.idx, l: this.lives, k: this.kills, kp: keep ? 1 : 0, q: this.queue.map((x) => x.el) });
    },
    netSpawn(f, look, pw, again) {
      if (!again) { f.nid = ++this.nidC; f.netLook = look; f.netPw = pw; }
      G.Net.send({ t: 'c_fs', sr: this.serial, i: f.nid, el: f.el, lk: look, b: f.boss ? 1 : 0, bi: f.bi || 0, e: f.elite ? 1 : 0, hp: f.maxHp,
        x: Math.round(f.pos.x * 100) / 100, z: Math.round(f.pos.z * 100) / 100, y: Math.round(f.yaw * 100) / 100, dk: f.deck, pw, sc: f.rig.root.scale.x, nm: f.name, o: this.code(f.opp) });
    },
    netSpawnRx(d) {
      let f;
      if (d.b) {
        const def = BOSS[CH[d.bi].boss];
        f = this.getFoe(def.el, def.look);
        f.boss = true; f.minion = false; f.def = def; f.bi = d.bi; f.phase = 0; f.busy = 0; f.chi = 60; this.boss = f;
      } else { f = this.getFoe(d.el, d.lk); f.minion = true; f.boss = false; f.elite = !!d.e; f.chi = 35; }
      f.nid = d.i; f.remote = true; // remote: só o host decide quando o inimigo cai
      f.maxHp = d.hp; f.reset(G.v3(d.x, 0, d.z), d.y);
      f.deck = (d.dk || []).filter((id) => G.MOVES[id]);
      f.addBuff('power', 1e9, { val: d.pw || 0 });
      f.rig.root.scale.setScalar(d.sc || 1);
      f.ai = null; f.inv = d.b ? 0 : 0.9; f.name = d.nm; f.opp = this.plOf(d.o);
      this.foes.push(f);
      this.spawnFx(f.pos, f.el, !!d.b);
      if (d.b && this.enc) this.prebuild(this.enc);
    },
    // host: o amigo voltou depois de cair → manda a fase inteira de novo (inimigos vivos com o mesmo número; vida/fase do chefe vão no c_sn)
    netResume() {
      if (!this.hostN || !this.enc) return;
      G.paused = false;
      this.serial++; G.UI.round = this.serial; G.Net.roundReset();
      G.Net.send({ t: 'c_rs', sr: this.serial, idx: this.idx, l: this.lives, k: this.kills, q: this.queue.map((x) => x.el), live: G.fightLive ? 1 : 0, ov: this.over ? 1 : 0 });
      for (const f of this.foes) if (f.nid && alive(f)) this.netSpawn(f, f.netLook, f.netPw, true);
      this.snT = 0;
    },
    netSnap(dt) {
      this.snT = (this.snT || 0) - dt;
      if (this.snT > 0) return;
      this.snT = 0.066;
      const r2 = (v) => Math.round(v * 100) / 100, L = [];
      for (const f of this.foes) if (f.nid) L.push([f.nid, r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), r2(f.vel.x), r2(f.vel.y), r2(f.vel.z), r2(f.inp.mx), r2(f.inp.mz), f.inp.block ? 1 : 0, Math.round(f.hp), this.code(f.opp), f.phase || 0]);
      G.Net.send({ t: 'c_sn', sr: this.serial, f: L, q: this.queue.length, k: this.kills });
    },
    netApply(dt) {
      const s = this.fsx; if (!s) return;
      this.queue.length = s.q; this.kills = s.k;
      for (const a of s.f) {
        const f = this.byId(a[0]); if (!f || f.state === 'dead') continue;
        const [, px, py, pz, vx, vy, vz, mx, mz, bl, hp, oc, ph] = a;
        f.inp.mx = mx; f.inp.mz = mz; f.inp.block = !!bl && f.state !== 'move';
        f.opp = this.plOf(oc);
        const ex = px - f.pos.x, ey = py - f.pos.y, ez = pz - f.pos.z, err = Math.hypot(ex, ez);
        if (err > 2.5) { f.pos.set(px, py, pz); f.vel.set(vx, vy, vz); }
        else if (err > 0.05 || Math.abs(ey) > 0.3) { const k = Math.min(1, dt * 8); f.pos.x += ex * k; f.pos.z += ez * k; if (Math.abs(ey) > 0.3) f.pos.y += ey * k; }
        f.hp = Math.min(f.maxHp, Math.max(1, hp));
        if (f.boss && ph > (f.phase || 0)) this.phaseFx(f, ph);
      }
    },
    netHaz(e) {
      const K = HZK[e.constructor.net], o = {}, r2 = (v) => Math.round(v * 100) / 100;
      for (const k of K) { const v = e[k]; if (v == null) continue; o[k] = v && v.isVector3 ? [r2(v.x), r2(v.y), r2(v.z)] : v; }
      G.Net.send({ t: 'c_fh', sr: this.serial, c: e.constructor.net, i: e.owner.nid, o });
    },
    // amigo (lutador remoto): alvo dele e se ele levantou
    netRemote(e, x) {
      if (x.o) { const f = this.byId(x.o); if (f && alive(f)) e.opp = f; }
      if (e.state === 'dead' && e.grounded) { e.pos.x += (x.px - e.pos.x) * 0.2; e.pos.z += (x.pz - e.pos.z) * 0.2; } // caído: o corpo fica onde o PC dele diz (para o parceiro achar)
      if (e.state === 'dead' && x !== this.deadRx && x.st && x.st !== 'dead' && G.fightLive) this.reviveP(e, Math.max(0.05, Math.min(1, x.hp / e.maxHp)));
    },
    netRecv(d) {
      if (!G.Net || G.Net.host) return;
      if (!G.coop || G.mode !== 'fight') { if (d.t === 'c_st') this.pendSt = d; return; }
      const f = d.i ? this.byId(d.i) : null;
      switch (d.t) {
        case 'c_st': this.serial = d.sr; this.idx = d.idx; this.lives = d.l; this.kills = d.k; this.netQ = d.q || []; this.start(!!d.kp); break;
        case 'c_go': if (d.sr === this.serial) this.go(true); break;
        case 'c_rs': { // o host reenviou a fase depois de uma queda
          this.serial = d.sr; G.UI.round = d.sr; G.Net.roundReset();
          this.idx = d.idx; this.enc = ENC[d.idx]; this.cfg = cfgFor(this.enc.s); this.lives = d.l; this.kills = d.k;
          for (const x of G.W.ents) if (x.coopHaz || x.owner && x.owner.foe) x.dead = true;
          this.purge(false); this.boss = null; this.fsx = null; this.tm = []; this.deadRx = null;
          this.queue = (d.q || []).map((el) => ({ el, elite: false }));
          this.over = !!d.ov; G.fightLive = !!d.live; G.paused = false; this.C = {};
          G.UI.msg('DE VOLTA!', 1.2);
          break;
        }
        case 'c_fs': if (d.sr === this.serial && !f) this.netSpawnRx(d); break;
        case 'c_sn': if (d.sr === this.serial) this.fsx = d; break;
        case 'c_fa': if (f && alive(f)) f.netAct(d.k, d); break;
        case 'c_fk': if (f && f.state !== 'dead') { f.hp = 0; f.die(G.v3(d.dx || 0, 0, d.dz || 1), {}); } break;
        case 'c_fp': if (f && alive(f)) {
          if (d.n === 'blink') { FX.smoke(f.pos.clone().setY(1), 22, { spread: 2, size: 1.1 }); G.SFX.play('poof'); }
          else if (!d.n.startsWith('charge')) tele(f);
          if (SIG[d.n]) G.UI.msg(SIG[d.n], 1.2);
        } break;
        case 'c_fh': if (d.sr === this.serial && f && alive(f) && HZC[d.c]) {
          const o = {}; for (const k in d.o) { const v = d.o[k]; o[k] = Array.isArray(v) ? G.v3(v[0], v[1], v[2]) : v; }
          o.owner = f; G.W.add(new HZC[d.c](o));
        } break;
        case 'c_cl': if (d.sr === this.serial && !this.over) { this.over = true; this.stageClear(); } break;
        case 'c_wp': if (d.sr === this.serial) { this.over = true; this.wipe(d.l); } break;
        case 'c_fin': this.kills = d.k; this.time = d.tm; this.finish(!!d.w); break;
      }
    },

    // ---------- quadro a quadro ----------
    update(dt) {
      if (!G.coop || G.mode !== 'fight' || !this.enc) return;
      if (G.fightLive) this.time += dt;
      // timers
      if (this.tm.length) {
        for (const x of this.tm) x.t -= dt;
        const due = this.tm.filter((x) => x.t <= 0); this.tm = this.tm.filter((x) => x.t > 0);
        for (const d of due) { try { d.fn(); } catch (e) { console.error(e); } }
      }
      this.retarget();
      this.assignT -= dt;
      if (this.assignT <= 0 || this.foes.some((f) => alive(f) && !alive(f.opp))) { this.assign(); this.assignT = G.rand(5, 8); }
      // IA dos inimigos (online: só no host; o convidado segue o que o host manda)
      if (this.guest) { if (G.fightLive) this.netApply(dt); else for (const f of this.foes) { f.inp.mx = f.inp.mz = 0; f.inp.block = false; } }
      else if (G.fightLive) {
        const keep = G.AI.diff;
        for (const f of this.foes) {
          if (!alive(f) || G.tsFrozen(f)) continue;
          if (!alive(f.opp)) { f.inp.mx = f.inp.mz = 0; f.inp.block = false; continue; }
          if (f.boss) { this.bossTick(f, dt); continue; }
          G.AI.diff = f.aiLv; G.AI.update(f, dt);
        }
        G.AI.diff = keep;
      } else for (const f of this.foes) { f.inp.mx = f.inp.mz = 0; f.inp.block = false; }
      // corpos somem
      for (const f of this.foes.slice()) if (f.state === 'dead' && f.dieAt != null && this.time - f.dieAt > 1.5 && f.grounded) {
        FX.smoke(f.pos.clone().setY(0.5), 10, { spread: 1, size: 0.7 }); this.deactivate(f);
      }
      // empurra os corpos uns dos outros (todo mundo, não só o par da luta)
      const all = players().concat(this.foes.filter((f) => f.state !== 'dead'));
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j]; if (a.hidden || b.hidden || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
        const ra = 0.42 * (a.def ? a.def.scale : 1), rb = 0.42 * (b.def ? b.def.scale : 1);
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz), min = ra + rb;
        if (d < min && d > 1e-4) { const k = (min - d) / d, wa = a.boss ? 0.1 : b.boss ? 0.9 : 0.5; a.pos.x += dx * k * wa; a.pos.z += dz * k * wa; b.pos.x -= dx * k * (1 - wa); b.pos.z -= dz * k * (1 - wa); }
      }
      if (this.hostN) this.netSnap(dt);
      if (!G.fightLive) return;
      // novas ondas (no máximo 3 de cada vez)
      const live = this.foes.filter(alive).length;
      if (!this.guest && this.enc.kind === 'horde' && this.queue.length && live < this.cfg.max) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) { const q = this.queue.shift(); this.spawnMinion(q.el, q.elite); this.spawnT = G.rand(0.8, 1.6); }
      }
      // reviver: fique perto do parceiro caído
      players().forEach((p, i) => {
        const o = i ? G.P1 : G.P2;
        if (p.remote) return; // online: cada PC levanta o próprio lutador
        if (p.state !== 'dead') { this.revive[i] = 0; return; }
        if (alive(o) && flatD(o.pos, p.pos) < 2.6) {
          this.revive[i] += dt / 3;
          if (Math.random() < 0.3) FX.glow(p.pos.clone().setY(0.6), 2, { color: 0x9dff8a, speed: 2 });
          if (this.revive[i] >= 1) { this.revive[i] = 0; this.reviveP(p, 0.4); }
        } else this.revive[i] = Math.max(0, this.revive[i] - dt * 0.4);
      });
      // os dois caídos = perde uma vida
      if (this.guest) return; // online: perder vida e passar de fase é o host que decide
      if (players().every((p) => p.state === 'dead')) { this.wipeT += dt; if (this.wipeT > 2.2 && !this.over) { this.over = true; this.wipe(); } }
      else this.wipeT = 0;
      // fase limpa
      if (this.enc.kind === 'horde' && !this.queue.length && !live) { this.clearT += dt; if (this.clearT > 1.2 && !this.over) { this.over = true; this.stageClear(); } }
    },
    bossTick(b, dt) {
      const d = b.def, k = b.hp / b.maxHp;
      const ph = k > 0.66 ? 0 : k > 0.33 ? 1 : 2;
      if (ph > b.phase) {
        this.phaseFx(b, ph); b.patT = 1.2;
        this.later(0.6, () => alive(b) && this.summon(2, d.minEl, b));
      }
      b.busy -= dt; b.patT -= dt;
      if (b.busy > 0) { b.inp.mx = b.inp.mz = 0; b.inp.block = false; return; }
      if (b.patT <= 0 && b.canAct() && b.grounded) {
        const name = G.pick(d.ph[b.phase]);
        b.patT = d.iv[b.phase] * G.rand(0.85, 1.2);
        b.endMove(true); b.state = 'free';
        b.yaw = Math.atan2(b.opp.pos.x - b.pos.x, b.opp.pos.z - b.pos.z);
        if (this.hostN) G.Net.send({ t: 'c_fp', i: b.nid, n: name });
        if (SIG[name]) G.UI.msg(SIG[name], 1.2);
        b.busy = (PAT[name] ? PAT[name](b) : 0) || 0;
        b.inp.mx = b.inp.mz = 0; return;
      }
      G.AI.diff = 2; G.AI.update(b, dt); b.inp.block = false;
    },
    phaseFx(b, ph) {
      const d = b.def;
      b.phase = ph;
      G.UI.msg(ph === 2 ? 'FÚRIA FINAL!' : d.n.toUpperCase() + ' SE ENFURECE!', 1.6);
      FX.screen('rgba(255,60,30,.45)', 0.5); G.SFX.play('roar'); FX.shake(0.8);
      if (ph === 2) b.addBuff('speed', 1e9, { mult: 1.25 });
      b.inv = 1;
    },
    // depois dos lutadores andarem: cores dos chefes e elites
    post() {
      if (!G.coop) return;
      for (const f of this.foes) {
        if (!alive(f) || (f.lastHit && performance.now() - f.lastHit < 90)) continue;
        if (f.boss) f.rig.tint(f.def.tint, f.phase === 2 ? 0.4 : 0.18);
        else if (f.elite) f.rig.tint(0xffc040, 0.28);
      }
    },
    // HUD da campanha
    hud() {
      const C = this.C, set = (id, v) => { if (C[id] !== v) { C[id] = v; $(id).textContent = v; } };
      if (!this.enc) return;
      set('#coopStage', this.label(this.enc));
      set('#coopLives', '❤'.repeat(Math.max(0, this.lives)) + '🖤'.repeat(Math.max(0, LIVES - this.lives)));
      const left = this.enc.kind === 'horde' ? this.queue.length + this.foes.filter(alive).length : 0;
      set('#coopLeft', this.enc.kind === 'horde' ? 'Inimigos: ' + left : '');
      const b = this.boss, showB = !!(b && b.active);
      if (C.bossOn !== showB) { C.bossOn = showB; $('#bossBox').classList.toggle('hidden', !showB); }
      if (showB) {
        set('#bossName', b.def.n + (b.phase === 2 ? ' · FÚRIA' : ''));
        const k = Math.max(0, b.hp / b.maxHp); this.bossD = Math.max(k, (this.bossD == null ? 1 : this.bossD) - 0.004); if (this.bossD < k) this.bossD = k;
        const w = (k * 100).toFixed(1) + '%', wd = (this.bossD * 100).toFixed(1) + '%';
        if (C.bw !== w) { C.bw = w; $('#bossHp').style.width = w; }
        if (C.bd !== wd) { C.bd = wd; $('#bossHd').style.width = wd; }
      } else this.bossD = 1;
      let note = '';
      if (G.coopSolo) note = '';
      else if (this.net) players().forEach((p, i) => { if (p.state === 'dead' && G.fightLive) note += i ? 'Seu amigo caiu! Fique perto dele para levantar.  ' : `Você caiu! Seu amigo precisa ficar perto (${Math.round(this.revive[0] * 100)}%)  `; });
      else players().forEach((p, i) => { if (p.state === 'dead' && G.fightLive) note += `Jogador ${i + 1} caiu! ${i ? 'Jogador 1' : 'Jogador 2'}: fique perto para levantar (${Math.round(this.revive[i] * 100)}%)  `; });
      set('#coopNote', note);
    },
  });

  // ---------------- Ganchos no resto do jogo ----------------
  // inimigos comuns morrem sem câmera lenta (são muitos)
  const die0 = G.Fighter.prototype.die;
  G.Fighter.prototype.die = function (dir, o) {
    if (!(G.coop && this.minion)) return die0.call(this, dir, o);
    this.endMove(true);
    this.state = 'dead'; this.landed = false;
    this.vel.set(dir.x * 8, 6, dir.z * 8); this.grounded = false;
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.anim.play(G.CLIPS.knockAir, { fade: 0.05 });
    G.SFX.play('heavy', 0.7); FX.shake(0.3); FX.hitstop(0.06);
    if (G.onKO) G.onKO(this);
  };
  // projéteis, áreas, anéis e muros: acertam quem estiver no caminho (não só o alvo do dono)
  const wrapEnt = (Cls, posOf, rad) => {
    if (!Cls) return;
    const u = Cls.prototype.update;
    Cls.prototype.update = function (dt, w) {
      const ow = this.owner;
      if (!G.coop || !ow || !ow.pos) return u.call(this, dt, w);
      const p = posOf(this);
      if (!p) return u.call(this, dt, w);
      const keep = ow.opp, t = Co.nearestFor(ow, p, rad(this));
      if (!t || t === keep) return u.call(this, dt, w);
      ow.opp = t;
      try { return u.call(this, dt, w); } finally { if (ow.opp === t) ow.opp = keep; }
    };
  };
  wrapEnt(G.Proj, (e) => (e.phase === 'fly' ? e.pos : null), (e) => e.r + 2);
  wrapEnt(G.Area, (e) => e.pos, (e) => e.r + 1);
  wrapEnt(G.Ring, (e) => e.c, () => 30);
  wrapEnt(G.Solid, (e) => e.pos, () => 4);

  // câmera da dupla: de cima, enquadra os dois jogadores
  const camUp = G.Cam.update;
  const soloT = { pos: new T.Vector3(0, 0, 9) };
  G.Cam.update = function (dt, rdt, cam, p, e) {
    if (this.mode !== 'coop' || G.split) return camUp.apply(this, arguments); // tela dividida: câmera de luta normal para cada jogador
    if (G.coopSolo) { // solo: a mesma câmera de luta dos outros modos, atrás do jogador mirando o inimigo dele
      const t = p.opp && p.opp !== G.P2 && alive(p.opp) ? p.opp : null;
      if (t) soloT.pos.copy(t.pos);
      else if (flatD(soloT.pos, p.pos) < 2) soloT.pos.copy(p.pos).addScaledVector(G.fwd(p.yaw), 6).setY(0); // sem inimigo: olha para a frente
      return camUp.call(this, dt, rdt, cam, p, soloT);
    }
    if (G.Net && G.Net.on) return camUp.call(this, dt, rdt, cam, p, p.opp && p.opp !== p && p.opp.pos && alive(p.opp) ? p.opp : e); // online: cada PC tem a sua câmera
    const P = players(), on = P.filter((x) => x.state !== 'dead');
    const L = on.length ? on : P;
    const mid = new T.Vector3(); L.forEach((x) => mid.add(x.pos)); mid.multiplyScalar(1 / L.length); mid.y = 0;
    const sep = P.length > 1 ? flatD(P[0].pos, P[1].pos) : 0;
    const back = new T.Vector3(0, 0, -1).applyAxisAngle(new T.Vector3(0, 1, 0), this.yawOff);
    const dist = G.clamp(9 + sep * 0.55, 10, 22);
    const wantPos = mid.clone().addScaledVector(back, dist).add(new T.Vector3(0, 7.5 + sep * 0.32, 0));
    const wantLook = mid.clone().addScaledVector(back, -1.5).setY(0.8);
    this.pos.lerp(wantPos, 1 - Math.exp(-4 * rdt));
    this.look.lerp(wantLook, 1 - Math.exp(-6 * rdt));
    cam.position.copy(this.pos);
    if (FX.shakeAmt > 0.001) {
      const s = FX.shakeAmt * 0.35;
      cam.position.x += G.rand(-s, s); cam.position.y += G.rand(-s, s); cam.position.z += G.rand(-s, s);
      FX.shakeAmt = Math.max(0, FX.shakeAmt - rdt * 2.6);
    }
    cam.lookAt(this.look);
  };

  // telas e HUD
  const UI = G.UI;
  const ui = { init: UI.init, onKO: UI.onKO, toMenu: UI.toMenu, startMatch: UI.startMatch, show: UI.show, frame: UI.frame, callout: UI.callout, startOnline: UI.startOnline };
  UI.init = function () {
    ui.init.call(this);
    const wrapBtn = (id) => { const b = $(id), f = b.onclick; b.onclick = (ev) => { this.coopMode = false; this.soloMode = false; G.coopSolo = false; f.call(b, ev); }; };
    wrapBtn('#btnPlay'); wrapBtn('#btnLocal2'); wrapBtn('#btnOnline');
    $('#btnSolo').onclick = () => { G.SFX.play('ui'); this.local2 = false; this.coopMode = true; this.soloMode = true; G.coopSolo = true; this.p2Picked = false; this.p2Step = false; this.show('select'); };
    $('#btnCoop').onclick = () => { G.SFX.play('ui'); this.local2 = true; this.coopMode = true; this.soloMode = false; G.coopSolo = false; this.p2Picked = false; this.p2Step = false; this.show('select'); };
    $('#netCreateCoop').onclick = () => { // sala de campanha online (aparece como "Campanha" na lista)
      G.SFX.play('ui');
      const nome = $('#netName').value.trim() || 'Campanha ' + Math.floor(Math.random() * 90 + 10);
      G.Net.start(G.Net.newId(), { nome, coop: true }); this.coopMode = true; this.soloMode = false; G.coopSolo = false;
      this.netScreen('Criando a sala de campanha "' + nome + '"…', true);
    };
    // cheat: escolher em qual fase (ou chefe) a campanha começa. Online vale o save de quem cria a sala.
    const jump = $('#coopJump');
    ENC.forEach((e, i) => { const o = document.createElement('option'); o.value = i; o.textContent = (e.kind === 'boss' ? '★ ' : '') + Co.label(e) + (e.kind === 'boss' ? ' · ' + BOSS[CH[e.ci].boss].n : ''); jump.appendChild(o); });
    jump.onchange = () => {
      G.SFX.play('ui');
      const d = Co.load();
      localStorage.setItem(saveKey(), JSON.stringify({ v: 2, idx: +jump.value, lives: LIVES, kills: d.kills, time: Math.round(d.time) }));
      $('#coopProg').textContent = Co.progText();
    };
    // mesmo cheat na pausa, durante a campanha (solo ou dupla no mesmo PC)
    const pj = $('#pJump');
    ENC.forEach((e, i) => { const o = document.createElement('option'); o.value = i; o.textContent = jump.options[i].textContent; pj.appendChild(o); });
    $('#pGo').onclick = () => { G.SFX.play('ui'); Co.jumpTo(+pj.value); };
    $('#coopReset').onclick = () => { G.SFX.play('ui'); localStorage.setItem(saveKey(), JSON.stringify({ v: 2, idx: 0, lives: LIVES, kills: 0, time: 0 })); $('#coopProg').textContent = Co.progText(); $('#coopJump').value = 0; };
  };
  UI.onKO = function (f) { if (G.coop) return Co.onKO(f); return ui.onKO.call(this, f); };
  UI.toMenu = function () { Co.stop(); this.coopMode = false; this.soloMode = false; G.coopSolo = false; return ui.toMenu.call(this); };
  UI.callout = function (f, m) { if (G.coop && f.foe && !f.boss) return; return ui.callout.call(this, f, m); };
  UI.show = function (id) {
    ui.show.call(this, id);
    const cheat = id === 'pause' && G.coop && !G.Net.on && !!this.escPause; // só pelo Esc do teclado, não pelo controle
    $('#pCheat').classList.toggle('hidden', !cheat);
    if (cheat) $('#pJump').value = Co.idx;
    const on = id === 'select' && !!this.coopMode;
    $('#coopInfo').classList.toggle('hidden', !on);
    if (on) {
      const net = G.Net.on, guest = net && !G.Net.host;
      $('#coopProg').textContent = guest ? 'Campanha online: o progresso salvo é o de quem criou a sala.' : Co.progText();
      $('#coopReset').classList.toggle('hidden', guest);
      $('#coopCheat').classList.toggle('hidden', guest); if (!guest) $('#coopJump').value = Co.load().idx;
      const solo = !!this.soloMode && !net;
      $('#coopTitle').textContent = solo ? 'Campanha Solo' : 'Campanha em Dupla';
      $('#coopWho').textContent = solo ? 'Só você, no teclado ou no controle · menos inimigos e chefes mais fracos' : 'Jogador 1 no teclado, Jogador 2 no controle';
      $('#select .opps').classList.toggle('hidden', solo || net);
      $('#selTitle').textContent = solo ? 'Campanha Solo · escolha seu elemento' : net ? 'Campanha online · escolha seu elemento' : 'Campanha em Dupla · ' + (this.p2Step ? 'Jogador 2' : 'Jogador 1') + ': escolha seu elemento';
      $('#localSel').classList.add('hidden');
      if (net) $('#netSel').classList.add('hidden');
    }
  };
  UI.startMatch = function () {
    if (!this.coopMode || G.Net.on) return ui.startMatch.call(this); // online: o "pronto" é o mesmo do 1x1
    if (this.soloMode) { G.SFX.unlock(); localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck)); G.coopSolo = true; Co.begin(this.pEl, this.deck, this.pEl, [], true); return; }

    G.SFX.unlock();
    if (this.p2Building) { // terminou o deck do Jogador 2: guarda e volta o Jogador 1
      localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck));
      this.p2Deck = this.deck.slice(); this.pEl = this.p1Saved.el; this.deck = this.p1Saved.deck; this.p2Building = false; this.p2Picked = true;
    }
    localStorage.setItem('fe3d_deck_' + this.pEl, JSON.stringify(this.deck));
    if (!this.p2Picked) { this.p2Step = true; this.show('select'); return; }
    Co.begin(this.pEl, this.deck, this.p2El, this.p2Deck && this.p2Deck.length ? this.p2Deck : G.AI.deckFor(this.p2El));
  };
  // campanha online: alguém caiu → congela a fase nos dois PCs e mostra o aviso até voltar (ou até 30 s)
  UI.netWait = function (on, txt) {
    if (G.coop && G.mode === 'fight') G.paused = on;
    if (on) this.msg(txt || 'Reconectando…', 31); else this.msg('', 0.01);
  };
  UI.startOnline = function (me, him) { if (G.Net.coop) return Co.beginNet(me, him); return ui.startOnline.call(this, me, him); };
  UI.frame = function (rdt) {
    if (!(G.coop && G.mode === 'fight')) return ui.frame.call(this, rdt);
    this.timer = 999; // sem relógio na campanha
    ui.frame.call(this, rdt);
    const C = this._c || (this._c = {});
    const sty = (key, el, prop, v) => { if (C[key] !== v) { C[key] = v; el.style[prop] = v; } };
    if (!G.coopSolo) this.slotTick(G.P2, this.slotEls2, G.Pad, 't', C, sty);
    // a tela é dos dois: nada de cobrir a tela inteira por causa de um só
    for (const [k, id] of [['blind', '#blind'], ['sblind', '#sblind'], ['wblind', '#wblind'], ['lblind', '#lblind'], ['sblind2', '#sblind2']]) sty(k, $(id), 'opacity', '0');
    document.body.classList.toggle('nopad', !G.coopSolo && !G.Net.on && !G.Pad.get());
    Co.hud();
  };
})();
