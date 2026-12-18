// IA do oponente
(function () {
  const T = THREE;
  const LV = [
    { react: 0.55, aggro: 0.35, block: 0.25, dodge: 0.15, name: 'Aprendiz' },
    { react: 0.3, aggro: 0.6, block: 0.5, dodge: 0.3, name: 'Mestre' },
    { react: 0.14, aggro: 0.9, block: 0.75, dodge: 0.45, name: 'Lenda' },
  ];
  G.AI = {
    diff: 1,
    LV,
    update(f, dt) {
      const o = f.opp, inp = f.inp;
      const L = LV[this.diff];
      const st = f.ai || (f.ai = { t: 0, strafe: 1, want: 6, react: 0, blockT: 0, think: 0 });
      st.t -= dt; st.react -= dt; st.blockT -= dt; st.think -= dt;
      // fumaça: se o alvo sumiu (invisível, névoa, dentro da cortina) a IA mira no último lugar em que o viu, com erro
      // lapso: dentro do tempo apagado ou da outra dimensão o alvo some da vista; gotas rubras cegam
      const veiled = (G.smokeVeiled && G.smokeVeiled(o)) || (G.lapseVeiled && G.lapseVeiled(o)), blind = f.sblindT > 0 || f.lblindUntil > G.W.time;
      if (!veiled || !st.ghost) st.ghost = o.pos.clone();
      if (veiled) { st.ghostT = (st.ghostT || 0) - dt; if (st.ghostT <= 0) { st.ghostT = G.rand(0.6, 1.2); st.ghost.add(new T.Vector3(G.rand(-2.5, 2.5), 0, G.rand(-2.5, 2.5))); } }
      const tp = veiled ? st.ghost : o.pos;
      const d = veiled ? Math.hypot(tp.x - f.pos.x, tp.z - f.pos.z) : f.distOpp();
      const to = tp.clone().sub(f.pos).setY(0).normalize();
      const side = new T.Vector3(-to.z, 0, to.x);
      if (st.t <= 0) {
        st.t = G.rand(0.6, 1.5);
        st.strafe = G.pick([-1, 1, 0, 1, -1]);
        // distância preferida conforme o deck
        const rs = f.deck.map((id) => G.MOVES[id]).filter((m) => m && f.ready(m.id)).map((m) => (m.r[0] + Math.min(m.r[1], 12)) / 2);
        st.want = rs.length && Math.random() < 0.7 ? G.pick(rs) : G.rand(1.5, 7);
        if (f.hp < f.maxHp * 0.3 && Math.random() < 0.4) st.want = 12;
        if (f.el === 'portoes' && Math.random() < 0.75 && !(G.Portoes && G.Portoes.exhausted(f))) st.want = G.rand(1.2, 2.6); // taijutsu: pressiona colado (esgotado, foge)
      }
      if ((G.TS && G.TS.owner === f && G.TS.frozen) || (G.TE && G.TE.owner === f)) st.want = 1.6; // tempo parado/apagado: corre para bater
      let mv = 0;
      if (d > st.want + 1.2) mv = 1; else if (d < st.want - 1.2) mv = -1;
      inp.mx = to.x * mv + side.x * st.strafe * 0.7;
      inp.mz = to.z * mv + side.z * st.strafe * 0.7;
      inp.block = st.blockT > 0;
      if (o.state === 'dead') { inp.mx = inp.mz = 0; return; }

      // ameaças
      let threat = false;
      for (const e of G.W.ents) {
        if (e.owner !== o || e.dead) continue;
        if (e instanceof G.Proj && e.phase === 'fly') {
          const rel = f.pos.clone().setY(1).sub(e.pos);
          if (rel.length() < 7 && rel.dot(e.vel) > 0) { threat = true; break; }
        } else if (e.c && e.r0 != null) { // anel
          const dd = Math.hypot(f.pos.x - e.c.x, f.pos.z - e.c.z);
          if (dd < 7) { threat = true; break; }
        } else if (e.dir && e.spd && e.pos) { // corredor
          if (Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < 6) { threat = true; break; }
        }
      }
      if (o.state === 'move' && o.mt < 0.25 && d < 3.5) threat = true;
      if (threat && st.react <= 0 && (f.state === 'free' || f.state === 'block')) {
        st.react = L.react + G.rand(0, 0.2);
        // stand: usa a defesa total quando vem coisa perigosa
        if (f.canAct() && f.gcd <= 0 && Math.random() < 0.25 + this.diff * 0.2) {
          const gi = f.deck.findIndex((id) => G.MOVES[id] && G.MOVES[id].guard && f.ready(id));
          if (gi >= 0) { inp.cast = gi; return; }
        }
        const r = Math.random();
        if (r < L.block) { st.blockT = G.rand(0.35, 0.7); inp.block = true; }
        else if (r < L.block + L.dodge) { inp.mx = side.x * (Math.random() < 0.5 ? 1 : -1); inp.mz = side.z * (Math.random() < 0.5 ? 1 : -1); inp.dodge = true; }
        else if (Math.random() < 0.3) inp.jump = true;
        return;
      }
      if (st.blockT > 0) return;

      // portões: alvo lançado = emenda a Lótus/Kage Buyō na hora
      if (f.el === 'portoes' && G.Portoes && G.Portoes.aiHook && f.canAct()) { const s = G.Portoes.aiHook(f, d, o); if (s >= 0 && Math.random() < 0.55 + this.diff * 0.2) { inp.cast = s; return; } }
      // ataque
      if (st.think <= 0 && f.canAct()) {
        st.think = G.rand(0.35, 0.8) / (0.5 + L.aggro); // pensa mais devagar: luta menos frenética
        if (veiled || blind) st.think *= 1.8; // perdido na fumaça: hesita
        if (Math.random() > L.aggro * (veiled ? 0.45 : blind ? 0.7 : 1)) return;
        const cand = [];
        for (let i = 0; i < f.deck.length; i++) {
          const m = G.MOVES[f.deck[i]];
          if (!m || !f.ready(m.id)) continue;
          if (d < m.r[0] || d > m.r[1]) continue;
          let w = 1;
          if (m.sup) w = 3;
          if (m.type === 'def') w = f.hp < f.maxHp * 0.5 ? 1.2 : 0.4;
          if (m.id === 'e37' || m.id === 'a35' || m.heal) w = f.hp < f.maxHp * 0.6 && d > 8 ? 3 : 0;
          if (m.type === 'mob') w = 0.5;
          if (m.aiW) { w = m.aiW(f, d, o, w); if (!(w > 0)) continue; } // peso próprio do golpe (ex.: portões)
          cand.push([i, w]);
        }
        if (d < 2.4 && Math.random() < 0.6) { inp.atk = true; return; }
        if (cand.length) {
          let tot = cand.reduce((a, c) => a + c[1], 0), r = Math.random() * tot;
          for (const c of cand) { r -= c[1]; if (r <= 0) { inp.cast = c[0]; break; } }
        } else if (d < 3) inp.atk = true;
      } else if (f.state === 'move' && f.move && f.move.basic && d < 2.6 && Math.random() < L.aggro * 0.3) inp.atk = true;
    },
    deckFor(el) {
      if (el === 'portoes' && G.Portoes && G.Portoes.aiDeck) return G.Portoes.aiDeck();
      const list = G.MOVELIST[el];
      const by = (t) => list.filter((m) => m.type === t && !m.aiSkip).map((m) => m.id); // aiSkip: golpes que a IA não sabe usar bem
      const pickN = (arr, n) => { const a = arr.slice(); const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; };
      return [...pickN(by('atk'), 3), ...pickN(by('ctl'), 2), ...pickN(by('def'), 1), ...pickN(by('mob'), 1), ...pickN(by('sup'), 1)];
    },
  };
})();
