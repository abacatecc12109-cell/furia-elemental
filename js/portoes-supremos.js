// OITO PORTÕES: SUPREMOS. G.PORTOES_SUP = { pgXX: { patch, add, ... } }, juntado em portoes-golpes.js:
//   patch = [[índice do ev, opções]] (troca só o visual de um evento de jogo), add = eventos de efeito 'pgs*' (não mexem no dano).
// O dano/alcance/tempos continuam em portoes-golpes.js (balanceamento); aqui fica a cena: modelos de G.PortoesV (efeitos
// translúcidos e emissivos com silhueta, fiéis ao anime) + G.PortoesFX (Animação) + câmera lenta e tremor.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const SUP = (G.PORTOES_SUP = G.PORTOES_SUP || {});
  const V = () => G.PortoesV || {};
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []).filter(alive);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearest = (c, max) => { let b = null, bd = max || 1e9; for (const f of foes(c)) { const d = flatD(f.pos, c.pos); if (d < bd) { bd = d; b = f; } } return b; };
  const fx = (n, ...a) => { const F = G.PortoesFX; if (F && F[n]) { try { F[n](...a); return true; } catch (e) { console.error('PortoesFX.' + n, e); } } return false; };
  const ease = (k) => k * k * (3 - 2 * k);
  const out = (k) => 1 - (1 - k) * (1 - k);
  const fwdOf = (c) => new T.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
  const sideOf = (c) => new T.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
  const tgtPos = (c, max, dflt) => { const o = nearest(c, max || 20); return o ? o.pos.clone() : c.pos.clone().addScaledVector(fwdOf(c), dflt || 5); };

  // põe um modelo no mundo por "dur" segundos; upd(k 0..1, t, obj). Os materiais são do modelo e saem com ele.
  function spawn(c, obj, dur, upd) {
    if (!obj) return null;
    const e = { mesh: obj, owner: c, t: 0,
      update(dt) { this.t += dt; const k = Math.min(1, this.t / dur); try { upd && upd(k, this.t, obj); } catch (er) { console.error(er); return false; } if (V().tick) V().tick(obj, G.W.time); return this.t < dur; },
      cleanup() { for (const m of obj.userData.mats || []) m.dispose(); } };
    G.W.add(e); return e;
  }
  const make = (name, ...args) => { try { return V()[name] ? V()[name](...args) : null; } catch (e) { console.error(e); return null; } };
  const fade = (obj, k) => { if (V().fade) V().fade(obj, k); };

  // ======================================================================
  // ARQUÉTIPOS VISUAIS (pgs*): só cena, nenhum dano
  // ======================================================================
  // carga: aura do portão, vapor, anel no chão e (opcional) câmera lenta
  A.pgsCharge = (c, p) => {
    fx('gateBurst', c, { n: Math.max(5, G.Portoes ? G.Portoes.gate(c) : 5), r: p.r || 2.2, soft: !p.hard });
    fx(p.red ? 'bloodSteam' : 'steam', c, { n: p.n });
    if (p.kiai) fx('kiai', c, {});
    if (p.slow) FX.slowmo(p.slow, p.slowT || 0.4);
    FX.ring(c.pos.clone().setY(0.08), 0.3, p.r || 2.2, 0.45, { color: p.col || 0xb8ff8a, alpha: 0.55 });
    if (p.shake) FX.shake(p.shake);
  };

  // ASA KUJAKU: dezenas de rastros de punho em chamas abrindo um leque de pavão à frente, atrás do alvo
  A.pgsPeacock = (c, p) => {
    const n = low() ? 12 : p.n || 26, f = fwdOf(c), base = c.pos.clone().addScaledVector(f, 1.1).setY(c.pos.y + 1.2);
    for (let i = 0; i < n; i++) {
      const delay = (i / n) * (p.spread || 0.55), u = (i % 2 ? 1 : -1) * Math.ceil(i / 2) / Math.ceil(n / 2); // de dentro para fora
      G.W.later(delay, () => {
        const tr = make('peacockFeather'); if (!tr) return;
        tr.position.copy(base); tr.rotation.order = 'YXZ'; tr.rotation.y = c.yaw;
        const ang = u * 1.5, tilt = 1.0 + Math.random() * 0.25;  // leque: abre de lado a lado e inclina para a frente
        tr.rotation.x = tilt; tr.rotation.z = -ang;
        const s0 = 0.85 + Math.random() * 0.35;
        // len: comprimento do fogo (1 = normal); push: metros que o rastro avança enquanto queima; life: duração
        const len = p.len || 1, push = p.push || 0, life = p.life || 0.55, dir = new T.Vector3(0, 1, 0).applyEuler(tr.rotation);
        spawn(c, tr, life, (k) => {
          tr.scale.set(s0, s0 * len * (0.3 + out(Math.min(1, k * 2.5)) * 0.9), s0);
          if (push) tr.position.copy(base).addScaledVector(dir, push * out(k));
          fade(tr, k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
        });
        if (Math.random() < 0.5) FX.flash(base.clone().addScaledVector(f, 2), 0xffa040, 0.7, 0.08);
      }, c);
    }
    if (!low()) FX.glow(base.clone().addScaledVector(f, 2.5), 20, { color: 0xff8a30, speed: 4, grav: -2 });
    G.SFX.play('fire', 0.7);
  };

  // HIRUDORA: o punho comprime o ar numa cabeça de tigre branco-azulada que avança rugindo (o pgShot carrega o modelo);
  // aqui: domo de pressão em volta do punho e, no fim, a explosão do domo
  A.pgsTigerCharge = (c) => {
    const s = make('airBullet', 1.4); if (!s) return;
    spawn(c, s, 0.5, (k) => { s.position.copy(c.handPos ? c.handPos('R') : c.pos.clone().setY(1.2)); s.scale.setScalar(0.25 + (1 - k) * 0.8); fade(s, 0.3 + k * 0.5); s.rotation.y += 0.2; });
    FX.wind(c.pos.clone().setY(1.2), low() ? 4 : 12, { spread: 2.5, size: 0.5, alpha: 0.3 });
  };
  const tigerFly = (mesh, k) => { const P = mesh.userData.parts || {}; if (P.jaw) P.jaw.rotation.x = 0.15 + Math.min(1, k * 3) * 0.55; if (P.mane) P.mane.scale.setScalar(1 + Math.sin(k * 30) * 0.05); };
  const domeAt = (c, at, r, col) => {
    const d = make('dome', col); if (!d) return;
    d.position.copy(at).setY(0); spawn(c, d, 0.6, (k) => { d.scale.setScalar(0.3 + out(k) * r * 0.5); fade(d, 1 - k); });
    FX.ring(at.clone().setY(0.1), 0.4, r * 1.6, 0.5, { color: col || 0xe0f0ff, alpha: 0.6 }); FX.shake(0.4);
  };

  // KUUKIHOU: colunas de pressão quase invisíveis, uma atrás da outra, com anéis de choque cada vez maiores
  A.pgsCannon = (c, p) => {
    const f = fwdOf(c), from = c.pos.clone().addScaledVector(f, 1).setY(c.pos.y + 1.2), n = p.n || 5;
    for (let i = 0; i < n; i++) G.W.later(i * 0.05, () => {
      const at = from.clone().addScaledVector(f, 1 + i * 2.6), r = 0.6 + i * 0.35;
      FX.ring(at, 0.2, r, 0.3, { color: 0xf0f8ff, alpha: 0.55, vertical: f.clone() });
      if (!low()) FX.wind(at, 4, { dir: f.clone().multiplyScalar(14), spread: r * 0.5, size: 0.35, alpha: 0.25 });
    }, c);
    FX.shake(0.25);
  };

  // ASA GORIRA: gorila gigante de ar verde surge atrás do usuário, ergue os punhos e esmaga junto da queda
  A.pgsGorilla = (c, p) => {
    const g = make('gorilla'); if (!g) return;
    const f = fwdOf(c), P = g.userData.parts || {}, dur = p.t || 1.15, hitAt = p.hitAt || 0.6;
    spawn(c, g, dur, (k, t) => {
      g.position.copy(c.pos).addScaledVector(f, 1.0).setY(Math.max(0, c.pos.y - 2.6)); g.rotation.y = c.yaw;
      const up = t < hitAt ? ease(Math.min(1, t / hitAt)) : Math.max(0, 1 - (t - hitAt) * 9);
      for (const a of [P.armL, P.armR]) if (a) a.rotation.x = -2.6 * up;
      g.scale.setScalar(0.35 + Math.min(1, t * 4) * 0.5);
      fade(g, k < 0.75 ? Math.min(1, t * 5) : 1 - (k - 0.75) / 0.25);
    });
    G.W.later(hitAt, () => domeAt(c, c.pos.clone().addScaledVector(f, 1.5), 4, 0xc8ffc0), c);
  };

  // KONOHA RYUUJIN: tornado verde de folhas sobe no alvo e um dragão de vento espirala por ele e mergulha
  A.pgsLeafDragon = (c, p) => {
    const at = tgtPos(c, 16, 4).setY(0), dur = p.t || 1.1;
    fx('whirlwind', c, { at, r: 2.2, t: dur });
    const d = make('dragonHead', 'leaf', 2.4);
    if (d) spawn(c, d, dur, (k) => {
      const a = k * Math.PI * 4, r = 2.4 * (1 - k * 0.5), y = k < 0.7 ? 0.5 + k * 7 : 5.4 - (k - 0.7) / 0.3 * 5;
      const nx = at.x + Math.cos(a) * r, nz = at.z + Math.sin(a) * r;
      d.lookAt(nx + -Math.sin(a), y + (k < 0.7 ? 0.6 : -2), nz + Math.cos(a)); d.position.set(nx, y, nz);
      const P = d.userData.parts || {}; if (P.jaw) P.jaw.rotation.x = 0.25 + Math.sin(k * 20) * 0.15;
      fade(d, k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15);
    });
    const nL = low() ? 8 : 24;
    for (let i = 0; i < nL; i++) {
      const l = make('leaf'); if (!l) break;
      const a0 = Math.random() * 6.28, r0 = 0.6 + Math.random() * 2, h0 = Math.random() * 1.5, sp = 6 + Math.random() * 5;
      spawn(c, l, dur, (k, t) => { const a = a0 + t * sp; l.position.set(at.x + Math.cos(a) * r0 * (1 + k * 0.4), h0 + k * 6, at.z + Math.sin(a) * r0 * (1 + k * 0.4)); l.rotation.set(t * 7, a, t * 5); });
    }
    G.SFX.play('gust', 0.9);
  };

  // LÓTUS OCULTA: imagens residuais em volta do alvo no ar e, quando ele crava no chão, pétalas de lótus só no impacto
  A.pgsRicochet = (c, p) => {
    const o = nearest(c, 10); if (!o) return;
    const n = p.n || 5;
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.07), () => {
      if (!alive(o)) return; const a = Math.random() * 6.28, at = o.pos.clone().add(new T.Vector3(Math.cos(a) * 1.4, 1 + Math.random() * 0.8, Math.sin(a) * 1.4));
      fx('impact', c, { at, power: 1.5 }) || FX.flash(at, 0xe0ffc8, 1, 0.08);
      FX.arc && FX.arc(o.pos, 1.5, a, a + 2.2, o.pos.y + 1.1, { th: 0.05, life: 0.18, alpha: 0.6, color: 0xe0ffc8 });
    }, c);
    fx('afterimage', c, { n: 6, life: 0.5 });
  };
  A.pgsLotusBloom = (c, p) => {
    const o = nearest(c, 12), at = (o ? o.pos.clone() : c.pos.clone()).setY(0.05);
    let tries = 0;
    const bloom = () => {
      if (o && o.pos.y > 0.25 && tries++ < 20) { G.W.later(0.03, bloom, c); return; }
      const L = make('lotus', p.size || 3.2); if (!L) return;
      L.position.copy(o ? o.pos.clone().setY(0.05) : at); const pet = (L.userData.parts || {}).petals || [];
      spawn(c, L, 1.0, (k) => { pet.forEach((pv, i) => { if (pv.children[0]) pv.children[0].rotation.x = -0.2 - out(Math.min(1, k * 3)) * 1.1; }); L.rotation.y = k * 0.6; L.scale.setScalar(0.6 + out(k) * 0.6); fade(L, k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5); });
      FX.slowmo(0.35, 0.3);
    };
    bloom();
  };

  // YAGAI: vapor de sangue forma um dragão oriental em volta; o espaço se curva no rastro do chute; impacto gigante
  A.pgsYagaiAura = (c, p) => {
    fx('bloodSteam', c, { n: low() ? 8 : 24 });
    FX.slowmo(0.45, p.slowT || 0.6);
    const d = make('dragonHead', 'blood', 4.2), dur = p.t || 1.1;
    if (d) spawn(c, d, dur, (k) => {
      const a = c.yaw + Math.PI * 0.6 + k * Math.PI * 2.2, r = 2.6, y = 1.2 + k * 2.4;
      const nx = c.pos.x + Math.sin(a) * r, nz = c.pos.z + Math.cos(a) * r;
      d.position.set(nx, c.pos.y + y, nz); d.lookAt(nx + Math.cos(a), c.pos.y + y + 0.3, nz - Math.sin(a));
      const P = d.userData.parts || {}; if (P.jaw) P.jaw.rotation.x = 0.1 + Math.max(0, Math.sin(k * 9)) * 0.5;
      fade(d, Math.min(1, k * 4) * (k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15));
    });
    const au = make('aura', true);
    if (au) spawn(c, au, dur + 0.4, (k) => { au.position.copy(c.pos); au.scale.setScalar(1 + Math.sin(k * 40) * 0.05 + k * 0.3); fade(au, k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2); });
    for (let i = 0; i < 6; i++) G.W.later(i * 0.15, () => fx('bloodSteam', c, { n: low() ? 3 : 8 }), c);
    G.SFX.play('super', 0.9);
  };
  A.pgsYagaiKick = (c, p) => {
    const f = fwdOf(c), from = c.pos.clone().setY(c.pos.y + 1), len = p.len || 14;
    // trilha que curva o espaço: tubo vermelho translúcido esticado ao longo do caminho
    const tube = new T.Group(); const mat = V().rimMat ? V().rimMat(0xff4030, { core: 0x400000, op: 0.7, pow: 1.6, flow: 30 }) : new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.4 });
    tube.userData.mats = [mat];
    const cyl = new T.Mesh(new T.CylinderGeometry(0.9, 0.5, 1, 18, 1, true), mat); cyl.rotation.x = Math.PI / 2; tube.add(cyl);
    tube.position.copy(from); tube.lookAt(from.clone().add(f));
    spawn(c, tube, 0.9, (k) => { const L = len * out(Math.min(1, k * 3)); cyl.scale.set(1 + k * 1.5, L, 1 + k * 1.5); cyl.position.z = L / 2; fade(tube, 1 - k); });
    tube.userData.cleanupGeo = cyl.geometry;
    const d = make('dragonHead', 'blood', 3.4);
    if (d) spawn(c, d, 0.5, (k) => { d.position.copy(from).addScaledVector(f, -1 + k * len); d.lookAt(d.position.clone().add(f)); const P = d.userData.parts || {}; if (P.jaw) P.jaw.rotation.x = 0.7; fade(d, 1 - k * 0.6); });
    if (!low()) for (let i = 0; i < 8; i++) FX.ring(from.clone().addScaledVector(f, i * len / 8), 0.3, 1.4 + i * 0.25, 0.35, { color: 0xff3a2a, alpha: 0.35, vertical: f.clone() });
    FX.shake(0.6); G.SFX.play('boom', 1);
    G.W.later(0.32, () => { const at = c.pos.clone(); domeAt(c, at, 5, 0xff6050); fx('crater', c, { at: at.setY(0), r: 3, big: true }); FX.flash(at.clone().setY(1.2), 0xff3020, 3, 0.25); }, c);
  };
  A.pgsYagaiEnd = (c) => { if (G.Portoes && G.Portoes.yagaiSpent) G.Portoes.yagaiSpent(c, {}); fx('exhaust', c, { t: 7 }); };

  // ======================================================================
  // CENAS DOS SETE SUPREMOS (índices de patch = posição do evento no ev de portoes-golpes.js)
  // ======================================================================
  SUP.pg44 = { add: [[0.02, 'pgsCharge', { r: 1.8 }], [0.48, 'pgsRicochet', { n: 6, gap: 0.06 }], [1.0, 'pgsLotusBloom', { size: 3.2 }]] };
  SUP.pg45 = { add: [[0.05, 'pgsCharge', { r: 2, kiai: true }], [0.3, 'pgsPeacock', { n: 26, spread: 0.55, len: 2.1, push: 3.5, life: 0.7 }], [0.88, 'pgsPeacock', { n: 10, spread: 0.12 }]] };
  SUP.pg46 = {
    patch: [[0, { mesh: 'tiger', scale: 1.0, grow: 0.045, quiet: true, onFly: tigerFly, onEnd: null }]],
    add: [[0.05, 'pgsCharge', { r: 2.4, slow: 0.5, slowT: 0.35 }], [0.3, 'pgsTigerCharge', {}], [0.82, 'pgsCannon', { n: 3 }]],
  };
  SUP.pg47 = { patch: [[0, { mesh: 'airCannon', scale: 1.3, grow: 0.06, quiet: true }]], add: [[0.05, 'pgsCharge', { r: 2 }], [0.58, 'pgsCannon', { n: 6 }]] };
  SUP.pg48 = { add: [[0.05, 'pgsCharge', { r: 2.2 }], [0.12, 'pgsGorilla', { t: 1.2, hitAt: 0.66 }]] };
  SUP.pg49 = { add: [[0.05, 'pgsCharge', { r: 2 }], [0.6, 'pgsLeafDragon', { t: 1.1 }]] };
  SUP.pg50 = { add: [[0.05, 'pgsCharge', { r: 3, red: true, hard: true, shake: 0.3 }], [0.3, 'pgsYagaiAura', { t: 1.15, slowT: 0.7 }], [1.45, 'pgsYagaiKick', { len: 16 }], [2.3, 'pgsYagaiEnd', {}]] };
  // explosão do domo no fim do tigre: o pgShot chama onEnd com a posição final
  SUP.pg46.patch[0][1].onEnd = (at) => { const c = null; const d = make('dome'); if (!d) return; d.position.copy(at).setY(0); spawn(c, d, 0.6, (k) => { d.scale.setScalar(0.3 + out(k) * 2.6); fade(d, 1 - k); }); FX.ring(at.clone().setY(0.1), 0.4, 7, 0.5, { color: 0xe0f0ff, alpha: 0.6 }); FX.shake(0.45); G.SFX.play('boom', 0.8); };
})();
