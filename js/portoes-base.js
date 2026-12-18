// OITO PORTÕES (key 'portoes'): BASE. Dono: agente de pesquisa e desenvolvimento.
// Registro da dobra e o SISTEMA DOS PORTÕES:
//  - os portões abrem sozinhos conforme o tempo de luta passa (embalo c._pgT); o 8º só com o Yagai;
//  - cada portão aberto dá força (dano), resistência (menos dano recebido e "pele de aço"), velocidade (andar, animação,
//    recarga) e chi, e custa vida por segundo (a drenagem nunca mata: para em 12% da vida, 5% no 8º);
//  - pesos nas pernas (c._pgW), Chama da Juventude (c._pgFlame), alvo "lançado" (buffs.pgLaunch), Esgotamento depois do 8º;
//  - golpes com portão mínimo (m.gate) não saem com os portões fechados (e a IA não escolhe);
//  - contrajogo: derrubar o usuário tira 3s de embalo, dar parry nele tira 2s (nunca fecha o portão atual).
// Todo bônus de dano/defesa passa por G.hit (embrulhado aqui); velocidade/tempo/recarga no update (embrulhado aqui).
(function () {
  const T = THREE, FX = G.FX;
  const EL = 'portoes';
  if (!G.ELS.includes(EL)) G.ELS.push(EL);
  G.ELN[EL] = 'Portões';
  const BASE_SPD = 6.9, BASE_TEMPO = 0.96;
  G.TEMPO[EL] = BASE_TEMPO; G.CDMULT[EL] = 1.35; G.GAP[EL] = 0.5; G.DMG[EL] = 1.25; G.DEF[EL] = 0.85; G.SPD[EL] = BASE_SPD;

  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const PFX = () => G.PortoesFX || {};
  const say = (c, t, cls) => FX.text(c.pos.clone().setY(c.pos.y + 2.4), t, cls || 'portoes');

  // ======================================================================
  // TABELA DOS PORTÕES (valores totais com N portões abertos)
  // ======================================================================
  const OPEN_AT = [0, 3, 9, 16, 24, 33, 43, 55];           // segundos de embalo para abrir cada portão (o 8º não abre sozinho)
  const NOME = ['', 'Abertura', 'Descanso', 'Vida', 'Dor', 'Limite', 'Visão', 'Maravilha', 'Morte'];
  const JAP = ['', 'Kaimon', 'Kyūmon', 'Seimon', 'Shōmon', 'Tomon', 'Keimon', 'Kyōmon', 'Shimon'];
  const ORD = ['', 'Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto', 'Sexto', 'Sétimo', 'Oitavo'];
  //            dano  recebe andar  tempo  recarga chi/s drena aço
  const TAB = [[1.00, 1.00, 1.00, 1.00, 1.00, 0, 0, 0],
    [1.04, 0.98, 1.03, 1.02, 1.03, 0, 0, 0],
    [1.08, 0.96, 1.06, 1.04, 1.06, 1.5, 0, 0],
    [1.12, 0.94, 1.09, 1.06, 1.09, 1.5, 0, 0],
    [1.17, 0.91, 1.12, 1.09, 1.12, 1.5, 0.4, 10],
    [1.22, 0.88, 1.16, 1.12, 1.16, 2, 0.7, 14],
    [1.28, 0.85, 1.20, 1.15, 1.20, 2, 1.1, 18],
    [1.35, 0.82, 1.25, 1.19, 1.25, 2.5, 1.6, 22],
    [1.55, 0.70, 1.35, 1.26, 1.40, 4, 8, 35]];
  const COOP_DRAIN = 0.6, FLOOR = 0.12, FLOOR8 = 0.05, WEIGHT_RATE = 1.15, EXHAUST_T = 7, EIGHT_AFTER = 3;

  const gate = (c) => (c && c.el === EL ? c._pgGate || 0 : 0);
  const gateFor = (t) => { let n = 0; for (let i = 1; i <= 7; i++) if (t >= OPEN_AT[i]) n = i; return n; };
  const exhausted = (c) => !!(c && c.buffs && c.buffs.pgExhaust);

  // multiplicadores atuais de um lutador dos portões (portões × pesos × esgotamento × buffs próprios)
  function mods(c) {
    const r = TAB[gate(c)] || TAB[0];
    const w = (c._pgW == null ? 2 : c._pgW) / 2; // 1 = com os dois pesos
    const o = { dmg: r[0], def: r[1], spd: r[2], tempo: r[3], cd: r[4], chi: r[5], drain: r[6], iron: r[7], dodge: 1 };
    o.spd *= 0.92 * w + 1.10 * (1 - w); o.tempo *= 0.97 * w + 1.04 * (1 - w); o.def *= 0.96 * w + 1 * (1 - w); o.dodge = 1 + 0.12 * (1 - w);
    if (exhausted(c)) { o.dmg *= 0.8; o.def *= 1.15; o.spd *= 0.6; o.tempo *= 0.85; o.chi = -5.5; o.cd = 1; o.dodge *= 0.85; }
    const b = c.buffs || {};
    if (b.pgPromise) o.iron = Math.max(o.iron, 14);
    if (b.pgNoDrain) o.drain = 0;
    return o;
  }

  // ======================================================================
  // ABRIR / FECHAR
  // ======================================================================
  function callout(c, n) {
    const txt = ORD[n] + ' Portão, Portão d' + (n === 2 || n === 5 || n === 8 ? 'o ' : 'a ') + NOME[n] + ': ABRA!';
    if (G.UI && G.UI.callout && G.mode === 'fight') G.UI.callout(c, { n: txt, sup: n >= 7 });
    say(c, JAP[n].toUpperCase() + '!', n >= 7 ? 'crit' : 'portoes');
    if (!low()) FX.ring(c.pos.clone().setY(0.1), 0.3, 1.6 + n * 0.25, 0.35, { color: n >= 8 ? 0xff3030 : n >= 5 ? 0x8affc0 : 0xb8ff8a, alpha: 0.55 });
    G.SFX.play(n >= 7 ? 'heavy' : 'chi', 0.6);
    if (n >= 6) FX.shake(0.15 + (n - 6) * 0.12);
  }
  // muda o número de portões abertos (quiet = sem anúncio, ex.: prévia do livro)
  function setGate(c, n, quiet) {
    if (!c || c.el !== EL) return;
    n = G.clamp(n | 0, 0, 8);
    const old = c._pgGate || 0;
    if (n === old) return;
    c._pgGate = n;
    const fx = PFX();
    if (n < old) { try { fx.gateClose && fx.gateClose(c); } catch (e) { console.error(e); } if (n > 0) try { fx.gateOpen && fx.gateOpen(c, n); } catch (e) { console.error(e); } }
    else { try { fx.gateOpen && fx.gateOpen(c, n); } catch (e) { console.error(e); } if (!quiet) callout(c, n); }
    if (n === 8) c._pg8Left = EIGHT_AFTER;
  }
  // abre o próximo portão à força (até o 7º); devolve o novo número
  function force(c) {
    const n = gate(c);
    if (n >= 7 || exhausted(c)) return n;
    setGate(c, n + 1);
    c._pgT = Math.max(c._pgT || 0, OPEN_AT[n + 1]);
    return n + 1;
  }
  // fecha tudo e zera o embalo; devolve quantos estavam abertos
  function closeAll(c) {
    const n = gate(c);
    setGate(c, 0);
    c._pgT = 0;
    return n;
  }
  // embalo: soma (ou tira) segundos; tirar nunca fecha o portão atual
  function addT(c, s) {
    if (!c || c.el !== EL || exhausted(c)) return;
    const n = gate(c);
    c._pgT = Math.max(n >= 8 ? OPEN_AT[7] : OPEN_AT[Math.min(7, n)], (c._pgT || 0) + s);
  }
  // perde vida pelo próprio corpo (portões): nunca abaixo do piso
  function selfCost(c, hp, floorK) {
    const fl = c.maxHp * (floorK == null ? FLOOR : floorK);
    if (c.hp <= fl) return 0;
    const d = Math.min(hp, c.hp - fl);
    c.hp -= d;
    return d;
  }

  // ======================================================================
  // ESGOTAMENTO (depois do 8º portão)
  // ======================================================================
  function exhaust(c, t) {
    if (!c || c.el !== EL || c.state === 'dead') return;
    c._pg8Left = 0;
    closeAll(c);
    c.addBuff('pgExhaust', t || EXHAUST_T, { fx: 0, tick: (f, dt, b) => { if ((b.fx -= dt) <= 0) { b.fx = low() ? 0.5 : 0.22; FX.smoke(f.pos.clone().setY(f.pos.y + G.rand(0.6, 1.7)), 1, { size: 0.5, up: 1.4, color: 0xd8d0c8, alpha: 0.5 }); } } });
    say(c, 'ESGOTADO', 'miss');
    try { PFX().exhaust && PFX().exhaust(c, { t: t || EXHAUST_T }); } catch (e) { console.error(e); }
  }

  // ======================================================================
  // CHAMA DA JUVENTUDE
  // ======================================================================
  function addFlame(c, k) {
    if (!c || c.el !== EL || c.state === 'dead' || !(k > 0)) return;
    c._pgFlame = Math.min(100, (c._pgFlame || 0) + k);
    if (c._pgFlame >= 100) {
      c._pgFlame = 0;
      addT(c, 6);
      c.hp = Math.min(c.maxHp, c.hp + 40);
      c.addBuff('power', 4, { val: 0.1 });
      say(c, 'CHAMA DA JUVENTUDE!', 'crit');
      FX.text(c.pos.clone().setY(c.pos.y + 2), '+40', 'heal');
      FX.glow(c.pos.clone().setY(1), low() ? 8 : 18, { color: 0x6aff5a, speed: 3, grav: -3 });
      G.SFX.play('chi', 0.8);
      try { PFX().flame && PFX().flame(c, { t: 4 }); } catch (e) { console.error(e); }
    }
  }
  function spendFlame(c) { const n = c._pgFlame || 0; c._pgFlame = 0; return n; }

  // ======================================================================
  // LANÇADO (janela da Lótus)
  // ======================================================================
  function launch(tgt, t) { if (alive(tgt)) tgt.addBuff('pgLaunch', Math.max(t || 1.6, tgt.buffs.pgLaunch ? tgt.buffs.pgLaunch.t : 0)); }
  const launched = (tgt) => !!(tgt && tgt.buffs && (tgt.buffs.pgLaunch || (!tgt.grounded && tgt.pos.y > 1.0 && (tgt.state === 'hit' || tgt.state === 'down'))));

  // ======================================================================
  // RESET (rodada nova / fase nova) e campanha
  // ======================================================================
  const r0 = G.Fighter.prototype.reset;
  G.Fighter.prototype.reset = function (...a) {
    if (this._pgGate > 0) { try { PFX().gateClose && PFX().gateClose(this); } catch (e) {} }
    this._pgPrevT = this._pgT || 0;
    this._pgGate = 0; this._pgT = 0; this._pgW = 2; this._pgFlame = 0; this._pg8Left = 0; this._pgPrevSt = null; this._pgLockMsg = 0;
    return r0.apply(this, a);
  };
  // coop.js chama ao começar uma fase: keep = continuação (guarda metade do embalo, no máximo o do 5º portão)
  function stage(c, keep) {
    if (!c || c.el !== EL) return;
    c._pgT = keep ? Math.min(OPEN_AT[5], (c._pgPrevT || 0) * 0.5) : 0;
    setGate(c, gateFor(c._pgT), true);
  }

  // ======================================================================
  // GANCHO NO UPDATE: velocidade, tempo, embalo, drenagem, chi, recarga, 8º portão
  // ======================================================================
  const u0 = G.Fighter.prototype.update;
  G.Fighter.prototype.update = function (dt) {
    if (this.el !== EL) return u0.call(this, dt);
    const m = mods(this);
    G.SPD[EL] = BASE_SPD * m.spd;
    this.tempo = BASE_TEMPO * m.tempo;
    this.dodgeMul = m.dodge;
    const r = u0.call(this, dt);
    G.SPD[EL] = BASE_SPD;
    if (!(dt > 0) || this.state === 'dead') return r;
    const live = G.mode === 'fight' && G.fightLive && !this.dummyOff;
    // derrubado: perde o embalo
    if (this.state === 'down' && this._pgPrevSt !== 'down' && live) addT(this, -3);
    this._pgPrevSt = this.state;
    if (live) {
      if (!exhausted(this) && gate(this) < 8) {
        this._pgT = (this._pgT || 0) + dt * (this._pgW > 0 ? 1 + (WEIGHT_RATE - 1) * this._pgW / 2 : 1);
        const n = gateFor(this._pgT);
        if (n > gate(this)) setGate(this, n);
      }
      // drenagem de vida
      if (m.drain > 0) selfCost(this, m.drain * dt * (G.coop ? COOP_DRAIN : 1), gate(this) >= 8 ? FLOOR8 : FLOOR);
      // chi extra (Descanso em diante) ou nenhum chi (esgotado)
      this.chi = G.clamp(this.chi + m.chi * dt, 0, this.maxChi);
      // recarga mais rápida
      if (m.cd > 1) { const k = (m.cd - 1) * dt; for (const id in this.cds) if (this.cds[id] > 0) this.cds[id] -= k; }
      // 8º portão: fica aberto durante o Yagai e mais alguns segundos, depois esgota
      if (gate(this) >= 8 && !(this.state === 'move' && this.move && this.move.opens8)) {
        this._pg8Left = (this._pg8Left || EIGHT_AFTER) - dt;
        if (this._pg8Left <= 0) exhaust(this, EXHAUST_T);
      }
    }
    return r;
  };

  // ======================================================================
  // GANCHO NO DANO: bônus/defesa dos portões, pele de aço, Punho Bêbado, contragolpe, Chama, rival
  // ======================================================================
  const h0 = G.hit;
  G.hit = (tgt, o) => {
    if (!tgt || !o || !tgt.buffs) return h0(tgt, o);
    const src = o.src && o.src.el === EL && o.src !== tgt && o.src.buffs ? o.src : null;
    const me = tgt.el === EL && !(o.src && o.src === tgt) ? tgt : null;
    if (!src && !me) return h0(tgt, o);
    const atk = o.src && o.src !== tgt && o.src.pos ? o.src : null;
    if (me && atk && alive(me) && !o.minor && !(me.inv > 0) && me.state !== 'down' && !me.hidden && flatD(atk.pos, me.pos) < 5) {
      // contragolpe da Folha (pg32): anula e responde
      if (me.buffs.pgCounter) { delete me.buffs.pgCounter; counter(me, atk); return 'parry'; }
      // Punho Bêbado: cambaleia para fora do golpe (40%)
      if (me.buffs.pgDrunk && flatD(atk.pos, me.pos) < 4 && Math.random() < 0.4) { drunkDodge(me, atk); return false; }
    }
    let k = 1, q = o;
    if (src) { k *= mods(src).dmg; if (o.suiken && src.buffs.pgDrunk) k *= 1.4; }
    if (me) {
      const mm = mods(me);
      k *= mm.def;
      if (mm.iron > 0 && !o.heavy && (o.dmg || 0) * k < mm.iron) q = Object.assign({}, q, { stun: Math.min(o.stun != null ? o.stun : 0.35, 0.12), kb: (o.kb || 0) * 0.4, up: Math.min(o.up || 0, 2) });
    }
    if (k !== 1) q = Object.assign(q === o ? Object.assign({}, o) : q, { dmg: (o.dmg || 0) * k });
    const hp0 = tgt.hp, r = h0(tgt, q), dealt = Math.max(0, hp0 - tgt.hp);
    if (src) {
      if (dealt > 0) addFlame(src, dealt * 0.12);
      if (r === 'parry') addT(src, -2);
      const rv = src.buffs.pgRival; if (rv && rv.tgt === tgt) rv.dealt += dealt;
    }
    if (me) {
      if (dealt > 0) { addFlame(me, dealt * (me.buffs.pgPromise ? 0.15 : 0.15) + (me.buffs.pgPromise && !o.minor ? 15 : 0)); }
      if (r === 'parry') addFlame(me, 20);
      const rv = me.buffs.pgRival; if (rv && atk && rv.tgt === atk) rv.taken += dealt;
    }
    return r;
  };

  // contragolpe (chute pesado de volta)
  let CLIP_CTR = null, CLIP_DRUNK = null;
  function counter(c, atk) {
    c.endMove(true); c.state = 'free'; c.inv = Math.max(c.inv, 0.35);
    c.yaw = Math.atan2(atk.pos.x - c.pos.x, atk.pos.z - c.pos.z);
    if (!CLIP_CTR) CLIP_CTR = G.makeClip([[0, 'ptCounterGuard'], [0.07, 'ptSenpuHigh', 'snap'], [0.3, 'ptSenpuHigh'], [0.5, 'ptStance', 'sine']], { noLock: true });
    c.anim.play(CLIP_CTR, { fade: 0.03 });
    say(c, 'CONTRAGOLPE!', 'crit'); FX.flash(c.pos.clone().setY(1.2), 0xb8ff8a, 1.4, 0.15); G.SFX.play('parry', 0.8);
    G.W.later(0.08, () => { if (alive(atk) && alive(c)) G.hit(atk, { src: c, dmg: 28, kb: 10, up: 4, stun: 0.6, el: EL, ub: true, dir: new T.Vector3(atk.pos.x - c.pos.x, 0, atk.pos.z - c.pos.z), pos: atk.pos.clone().setY(atk.pos.y + 1.2) }); try { PFX().impact && PFX().impact(atk.pos.clone().setY(atk.pos.y + 1.2), { r: 1.2 }); } catch (e) {} }, c);
  }
  function drunkDodge(c, atk) {
    c.inv = Math.max(c.inv, 0.25);
    const side = c.rightV.multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    c.vel.x += side.x * 7; c.vel.z += side.z * 7;
    if (!CLIP_DRUNK) CLIP_DRUNK = G.makeClip([[0, 'ptDrunkSway', 'snap'], [0.25, 'ptElbow', 'snap'], [0.45, 'ptDrunkSway', 'sine']], { noLock: true, upper: true });
    if (c.state === 'free') c.anim.play(CLIP_DRUNK, { fade: 0.04 });
    FX.text(c.pos.clone().setY(c.pos.y + 2.2), 'cambaleou!', 'miss');
    G.W.later(0.22, () => { if (alive(atk) && alive(c) && flatD(atk.pos, c.pos) < 3.2) G.hit(atk, { src: c, dmg: 10, kb: 4, stun: 0.45, el: EL, minor: false, suiken: true, dir: new T.Vector3(atk.pos.x - c.pos.x, 0, atk.pos.z - c.pos.z) }); }, c);
  }

  // ======================================================================
  // TRAVAS: golpe com portão mínimo não sai; a IA não escolhe
  // ======================================================================
  const lockOf = (c, m) => (c && c.el === EL && m && m.gate && gate(c) < m.gate ? m.gate : 0);
  const ready0 = G.Fighter.prototype.ready;
  G.Fighter.prototype.ready = function (id) { if (this.el === EL && lockOf(this, G.MOVES[id])) return false; return ready0.call(this, id); };
  const cast0 = G.Fighter.prototype.cast;
  G.Fighter.prototype.cast = function (slot, perfect) {
    if (this.el === EL) {
      const m = G.MOVES[this.deck[slot]], lk = lockOf(this, m);
      if (lk) {
        if ((this.isP || this.pad) && performance.now() - (this._pgLockMsg || 0) > 600) { this._pgLockMsg = performance.now(); FX.text(this.pos.clone().setY(this.pos.y + 2.3), 'PORTÃO ' + lk + ' FECHADO', 'miss'); }
        return false;
      }
    }
    const ok = cast0.call(this, slot, perfect);
    if (ok && this.el === EL && this.move && this.move.opens8 && gate(this) < 8) { setGate(this, 8); c8(this); }
    return ok;
  };
  const c8 = (c) => { FX.flash(c.pos.clone().setY(1.2), 0xff2020, 2.4, 0.3); FX.shake(0.6); };

  // ======================================================================
  // API pública
  // ======================================================================
  G.Portoes = {
    EL, OPEN_AT, NOME, JAP, TAB,
    gate, setGate, force, closeAll, addT, mods, selfCost, exhausted, exhaust,
    flame: (c) => (c && c._pgFlame) || 0, addFlame, spendFlame,
    weights: (c) => (c && c._pgW != null ? c._pgW : 2),
    launch, launched, lockOf, stage,
    // progresso até o próximo portão (0..1) para o HUD
    next: (c) => { const n = gate(c); if (n >= 7 || exhausted(c)) return 0; const a = OPEN_AT[n], b = OPEN_AT[n + 1]; return G.clamp(((c._pgT || 0) - a) / (b - a), 0, 1); },
    // o Yagai (Animação 2) chama no fim da cena: o 8º fica aberto mais um pouco e então vem o Esgotamento
    yagaiSpent: (c, opts) => { if (!c || c.el !== EL) return; c._pg8Left = Math.min(c._pg8Left || EIGHT_AFTER, 2); },
    // prévia do livro de golpes: mostra o golpe com o portão mínimo dele aberto, sem anúncio
    preview: (c, m) => { if (!c || c.el !== EL) return; c._pgW = 2; setGate(c, m && m.opens8 ? 8 : (m && m.gate) || 0, true); },
  };
})();
