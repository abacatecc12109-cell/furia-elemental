// Arquétipos novos de TEIA (técnicas de fios: balas, marionete, gaiola que encolhe e o Fio Vermelho do Destino)
// e de CARMESIM/Lapso (técnicas especulativas: apagar o dano sofrido, pular o instante do inimigo, laço temporal, réquiem).
// Áreas acertam TODOS os inimigos na campanha (G.umbraFoes). Todo dano passa por G.hit.
(function () {
  const T = THREE, FX = G.FX, A = G.ARCH;
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const foes = (c) => (G.umbraFoes ? G.umbraFoes(c) : alive(c.opp) ? [c.opp] : []);
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dirTo = (a, b) => { const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); const l = d.length(); return l > 0.01 ? d.multiplyScalar(1 / l) : G.fwd(0); };
  const ok = (r) => !!r && r !== 'block' && r !== 'parry';
  const nearest = (c, range) => foes(c).filter((f) => flatD(f.pos, c.pos) < range).sort((a, b) => flatD(a.pos, c.pos) - flatD(b.pos, c.pos));
  const RED = 0xff2040, WHITE = 0xf4f4ff, CRIM = 0xe0203e;

  // fio fino (linha) entre dois pontos que some aos poucos; "follow" faz as pontas seguirem lutadores
  function thread(a, b, color = WHITE, life = 0.35, fa, fb) {
    const geo = new T.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
    const line = new T.Line(geo, new T.LineBasicMaterial({ color, transparent: true, opacity: 1 }));
    FX.temp(line, life, (e, k) => {
      if (fa || fb) { const pa = fa ? fa() : a, pb = fb ? fb() : b; const ar = geo.attributes.position.array; ar[0] = pa.x; ar[1] = pa.y; ar[2] = pa.z; ar[3] = pb.x; ar[4] = pb.y; ar[5] = pb.z; geo.attributes.position.needsUpdate = true; }
      line.material.opacity = 1 - k * k;
    });
    return line;
  }
  G.fiosThread = thread;

  // ======================================================================
  // GANCHO NO G.hit: registro do dano sofrido (para "apagar o dano") e o Fio Vermelho do Destino
  // ======================================================================
  const h0 = G.hit;
  G.hit = (tgt, o) => {
    const hp0 = tgt ? tgt.hp : 0;
    const r = h0(tgt, o);
    if (!tgt || !o) return r;
    const d = hp0 - tgt.hp;
    if (d > 0) {
      const L = tgt._dl || (tgt._dl = []); L.push([G.W.time, d]); while (L.length && G.W.time - L[0][0] > 4) L.shift();
      if (!o._fate) {
        // quem lançou o fio sofre dano -> parte vai pelo fio até o alvo preso
        const host = tgt.buffs && tgt.buffs.fateHost;
        if (host && alive(host.tgt)) fateHit(host.tgt, tgt, d * host.mirror);
        // inimigo preso leva dano -> ecoa nos outros presos pelo mesmo destino
        const lk = tgt.buffs && tgt.buffs.fateLink;
        if (lk) for (const f of lk.group) if (f !== tgt && alive(f) && f.buffs.fateLink && f.buffs.fateLink.owner === lk.owner) fateHit(f, lk.owner, d * lk.echo);
      }
    }
    return r;
  };
  function fateHit(f, src, dmg) {
    if (dmg < 1) return;
    thread(src.pos.clone().setY(src.pos.y + 1.1), f.pos.clone().setY(f.pos.y + 1.1), RED, 0.25);
    h0(f, { src, dmg, kb: 0, minor: true, ub: true, el: 'web', _fate: true });
    FX.glow(f.pos.clone().setY(f.pos.y + 1.2), low() ? 2 : 5, { color: RED, speed: 2 });
  }

  // ======================================================================
  // TEIA
  // ======================================================================
  // balas de fio: disparos instantâneos (fios esticados) até os inimigos mais perto
  A.fThreads = (c, p) => {
    const n = p.n || 4, list = nearest(c, p.range || 16);
    if (!list.length) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    for (let i = 0; i < n; i++) G.W.later(i * (p.gap || 0.07), () => {
      const f = list[i % Math.min(list.length, p.multi || 1)];
      if (!alive(f) || c.state === 'dead') return;
      const from = c.handPos(i % 2 ? 'L' : 'R'), to = f.pos.clone().setY(f.pos.y + G.rand(0.8, 1.5));
      thread(from, to, p.color || WHITE, 0.22);
      FX.glow(to, low() ? 1 : 3, { color: p.color || WHITE, size: 0.12, speed: 3 });
      G.forcaStrike(c, f, Object.assign({ kb: 1.5, stun: 0.3 }, p, { dmg: (p.dmg || 8) * (i === n - 1 && p.last ? p.last : 1) }), c.pos);
      G.SFX.play('thwip', 0.35);
    }, c);
  };
  // fio parasita: o corpo do inimigo vira marionete (não age e anda até você); na campanha ele bate nos outros
  A.fPuppet = (c, p) => {
    const list = nearest(c, p.range || 12).slice(0, p.multi || 1);
    if (!list.length) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    for (const f of list) {
      const res = G.hit(f, { src: c, dmg: p.dmg || 12, kb: 0, stun: 0.3, ub: true, el: 'web', minor: true, dir: dirTo(c.pos, f.pos) });
      if (!res || res === 'parry' || f.boss) continue;
      const t = p.t || 1.8;
      f.endMove && f.endMove(true);
      f.addBuff('puppet', t, {
        acc: 0, tick: (g, dt, b) => {
          if (g.state === 'dead') return;
          if (g.state !== 'down') { g.state = 'hit'; g.stun = Math.max(g.stun || 0, 0.15); }
          const d = dirTo(g.pos, c.pos), dist = flatD(g.pos, c.pos);
          if (dist > 2.2) { g.vel.x = d.x * 3.2; g.vel.z = d.z * 3.2; }
          b.acc += dt;
          if (b.acc > 0.12) { b.acc = 0; for (const s of ['handL', 'handR', 'footL', 'footR']) thread(g.rig.jointPos(s), g.pos.clone().setY(g.pos.y + 7), WHITE, 0.14); }
          if (G.coop && !b.hit && dist < 99) for (const o of foes(c)) if (o !== g && flatD(o.pos, g.pos) < 1.6) { b.hit = true; G.forcaStrike(c, o, { dmg: p.dmg2 || 26, kb: 9, up: 3 }, g.pos); }
        },
      });
      FX.text(f.pos.clone().setY(f.pos.y + 2.3), 'MARIONETE', 'crit');
    }
    G.SFX.play('thwip', 0.8);
  };
  // gaiola de fios: um cercado de fios em volta de você encolhe; quem toca a parede leva corte; no fim, corta todo mundo dentro
  A.fCage = (c, p) => {
    const ctr = c.pos.clone().setY(0), R0 = p.r0 || 13, R1 = p.r1 || 3, dur = p.dur || 4;
    const N = low() ? 18 : 32;
    const grp = new T.Group(); const mat = new T.LineBasicMaterial({ color: WHITE, transparent: true, opacity: 0.85 });
    const pts = []; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283; pts.push(new T.Vector3(Math.cos(a), 0, Math.sin(a)), new T.Vector3(Math.cos(a) * 0.2, 9, Math.sin(a) * 0.2)); }
    const geo = new T.BufferGeometry().setFromPoints(pts); const ls = new T.LineSegments(geo, mat); grp.add(ls); grp.position.copy(ctr); G.scene.add(grp);
    let age = 0; const last = new Map();
    G.W.add({
      owner: c, t: 0, update(dt) {
        age += dt; const k = Math.min(1, age / dur), R = R0 + (R1 - R0) * G.E.in(k);
        grp.scale.set(R, 1, R); grp.rotation.y += dt * 0.6;
        for (const f of foes(c)) {
          const d = flatD(f.pos, ctr);
          if (d > R - 0.6) {
            const dv = dirTo(f.pos, ctr); f.vel.x += dv.x * 12 * dt * 8; f.vel.z += dv.z * 12 * dt * 8;
            if (d > R) { f.pos.x = ctr.x + (f.pos.x - ctr.x) * (R / d); f.pos.z = ctr.z + (f.pos.z - ctr.z) * (R / d); }
            if (age - (last.get(f) || -9) > 0.45) { last.set(f, age); G.forcaStrike(c, f, { dmg: p.tick || 9, kb: 2, stun: 0.25 }, ctr.clone().addScaledVector(dirTo(ctr, f.pos), R + 2)); }
          }
        }
        if (k >= 1) {
          FX.flash(ctr.clone().setY(1.5), WHITE, R1 * 2, 0.3); FX.shake(0.6); G.SFX.play('slash', 0.9);
          for (const f of foes(c)) if (flatD(f.pos, ctr) < R1 + 1) { G.forcaStrike(c, f, { dmg: p.dmg || 60, kb: 10, up: 6, heavy: true, ub: true }, ctr); for (let i = 0; i < 5; i++) thread(f.pos.clone().add(new T.Vector3(G.rand(-2, 2), G.rand(0, 3), G.rand(-2, 2))), f.pos.clone().add(new T.Vector3(G.rand(-2, 2), G.rand(0, 3), G.rand(-2, 2))), WHITE, 0.3); }
          return false;
        }
        return c.state !== 'dead';
      },
      cleanup() { G.scene.remove(grp); geo.dispose(); mat.dispose(); },
    });
    FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'GAIOLA DE FIOS', 'crit'); G.SFX.play('thwip');
  };
  // fio vermelho do destino: liga você ao alvo (e, na campanha, os inimigos perto dele entre si)
  A.fFate = (c, p) => {
    const list = nearest(c, p.range || 14);
    if (!list.length) { FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss'); return; }
    const main = list[0], t = p.t || 7;
    const group = [main].concat(foes(c).filter((f) => f !== main && flatD(f.pos, main.pos) < (p.groupR || 6))).slice(0, 5);
    for (const f of group) {
      f.addBuff('fateLink', t, {
        owner: c, group, echo: p.echo || 0.3, fx: 0,
        tick: (g, dt, b) => {
          if (g.state === 'dead' || !alive(c)) return;
          const dist = flatD(g.pos, c.pos);
          if (g === main && dist > (p.leash || 8)) { const d = dirTo(g.pos, c.pos); g.vel.x += d.x * 30 * dt; g.vel.z += d.z * 30 * dt; }
          b.fx -= dt; if (b.fx <= 0) { b.fx = low() ? 0.3 : 0.15; thread(c.handPos('R'), g.pos.clone().setY(g.pos.y + 1.1), RED, low() ? 0.3 : 0.16); }
        },
      });
      FX.glow(f.pos.clone().setY(f.pos.y + 1.1), 8, { color: RED, speed: 2 });
    }
    c.addBuff('fateHost', t, { tgt: main, mirror: p.mirror || 0.35 });
    G.hit(main, { src: c, dmg: p.dmg || 10, kb: 0, stun: 0.3, el: 'web', ub: true, dir: dirTo(c.pos, main.pos) });
    FX.text(main.pos.clone().setY(main.pos.y + 2.4), 'DESTINO LIGADO' + (group.length > 1 ? ' ×' + group.length : ''), 'crit');
    G.SFX.play('thwip', 0.9);
  };

  // ======================================================================
  // CARMESIM (Lapso)
  // ======================================================================
  const eraseFx = (pos, r = 2) => { FX.flash(pos, CRIM, r, 0.2); FX.ring(pos.clone().setY(0.12), 0.3, r * 1.4, 0.35, { color: CRIM }); FX.glow(pos, low() ? 4 : 10, { color: CRIM, speed: 4 }); };
  // apagar o dano: o que você sofreu nos últimos segundos nunca aconteceu
  A.fUndo = (c, p) => {
    const win = p.win || 3, L = c._dl || [];
    let sum = 0; for (const [t, d] of L) if (G.W.time - t <= win) sum += d;
    sum = Math.min(p.max || 160, sum * (p.frac || 1));
    c._dl = [];
    c.slowT = 0; c.rootT = 0; if (c.buffs.burn) delete c.buffs.burn; if (c.buffs.bflame) delete c.buffs.bflame;
    if (sum >= 1) G.leechHeal(c, sum); else FX.text(c.pos.clone().setY(c.pos.y + 2.1), 'nada a apagar', 'miss');
    eraseFx(c.pos.clone().setY(1.1), 2.5); FX.screen('rgba(200,20,50,.35)', 0.25); G.SFX.play('slash', 0.6);
  };
  // pular o instante do inimigo: a ação dele é apagada (golpe cancelado, recargas atrasam)
  A.fSkipFoe = (c, p) => {
    const ctr = p.at === 'self' ? c.pos : c.aimPos(0.2), r = p.r || 3;
    let any = false;
    for (const f of foes(c)) {
      if (flatD(f.pos, ctr) > r + 0.5) continue;
      any = true;
      if (f.state === 'move' && !f.boss) f.endMove && f.endMove(true);
      for (const k in f.cds) f.cds[k] += p.delay || 2;
      f.gcd = Math.max(f.gcd || 0, 0.6);
      G.forcaStrike(c, f, Object.assign({ kb: 3, stun: 0.6, ub: true }, p), ctr);
      eraseFx(f.pos.clone().setY(f.pos.y + 1.1), 1.5);
      FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'INSTANTE PULADO', 'crit');
    }
    if (!any) FX.text(ctr.clone().setY(1.8), 'errou', 'miss');
    G.SFX.play('slash', 0.7);
  };
  // laço temporal: o alvo volta para onde estava (o tempo dele repete) e o golpe guardado cai no retorno
  A.fLoop = (c, p) => {
    const list = nearest(c, p.range || 14).slice(0, p.multi || 3);
    for (const f of list) {
      const back = f.pos.clone();
      const mk = new T.Mesh(new T.RingGeometry(0.6, 0.75, 32), new T.MeshBasicMaterial({ color: CRIM, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
      mk.rotation.x = -Math.PI / 2; mk.position.copy(back).setY(0.05);
      FX.temp(mk, p.t || 2, (e, k) => { mk.material.opacity = 0.8 * (1 - k * 0.5); mk.rotation.z += 0.05; });
      G.W.later(p.t || 2, () => {
        if (!alive(f)) return;
        thread(f.pos.clone().setY(1), back.clone().setY(1), CRIM, 0.3);
        f.pos.x = back.x; f.pos.z = back.z; f.vel.set(0, 0, 0);
        if (f.state === 'move' && !f.boss) f.endMove && f.endMove(true);
        G.forcaStrike(c, f, Object.assign({ kb: 4, up: 3, root: 0.7, ub: true }, p), back.clone().add(new T.Vector3(0.01, 0, 0)));
        eraseFx(back.clone().setY(1.1), 1.8);
      }, c);
    }
    if (!list.length) FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'longe', 'miss');
    G.SFX.play('slash', 0.6);
  };
  // réquiem carmesim: o tempo de TODOS os inimigos em volta é apagado; quando volta, o resultado (os cortes) já aconteceu
  A.fRequiem = (c, p) => {
    const r = p.r || 12, t = p.t || 2.2;
    const list = foes(c).filter((f) => flatD(f.pos, c.pos) < r);
    FX.screen('rgba(160,0,30,.6)', 0.6); FX.shake(0.6); G.SFX.play('slash');
    for (const f of list) {
      if (!f.boss) { f.endMove && f.endMove(true); f.state = 'hit'; f.stun = t; f.vel.set(0, 0, 0); f.rootT = Math.max(f.rootT, t); }
      for (const k in f.cds) f.cds[k] += p.delay || 4;
      eraseFx(f.pos.clone().setY(f.pos.y + 1.1), 2);
      FX.text(f.pos.clone().setY(f.pos.y + 2.4), 'TEMPO APAGADO', 'crit');
      for (let i = 0; i < (p.cuts || 4); i++) G.W.later(t * (0.35 + 0.15 * i), () => { if (alive(f)) thread(f.pos.clone().add(new T.Vector3(G.rand(-1.5, 1.5), G.rand(0, 2.6), G.rand(-1.5, 1.5))), f.pos.clone().add(new T.Vector3(G.rand(-1.5, 1.5), G.rand(0, 2.6), G.rand(-1.5, 1.5))), CRIM, 0.25); }, c);
      G.W.later(t, () => { if (alive(f)) { G.forcaStrike(c, f, Object.assign({ kb: 12, up: 7, heavy: true, ub: true }, p), c.pos); eraseFx(f.pos.clone().setY(1.1), 2.5); } }, c);
    }
    if (!list.length) FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'ninguém perto', 'miss');
  };
})();
