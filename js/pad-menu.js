// Menus pela manete + escolha do método de controle (teclado e mouse OU manete).
//   UI.ctlView = 'kb' | 'pad' (salvo em localStorage 'fe3d_ctl'). Botão #ctlMode nas telas, #dkCtl no deck, SELECT na manete.
//   kb  → a manete não mexe nos menus nem na luta de 1 jogador (só o SELECT, que troca o método)
//   pad → a manete navega em todas as telas e comanda a luta; teclado e mouse continuam funcionando como reserva
//   2 jogadores no mesmo PC: na luta a manete é sempre do Jogador 2, qualquer que seja o método
(function () {
  const UI = G.UI, $ = (s) => document.querySelector(s);
  const SCREENS = ['pause', 'end', 'online', 'p2deck', 'deck', 'help', 'select', 'menu']; // ordem: a de cima primeiro
  const FIRST = { menu: '#btnPlay', select: '.elcard', deck: '.card', help: '#helpBack', online: '#netCreate', pause: '#pResume', end: '#eAgain', p2deck: '.pm' };
  const BACK = { select: '#selBack', deck: '#dkBack', help: '#helpBack', online: '#netBack', pause: '#pResume', end: '#eMenu', p2deck: '#p2dBack' };
  const START = { deck: '#dkFight', pause: '#pResume', end: '#eAgain', p2deck: '#p2dFight' };
  const OK = '{A} escolher', VOLTA = '{B} voltar', TIPO = ' · {X} tipo de manete'; // {A} etc. viram o nome do botão da manete ligada
  const HINT = {
    menu: OK + ' · {LB} {RB} dificuldade' + TIPO, select: OK + ' · {LB} {RB} oponente · ' + VOLTA + TIPO, help: VOLTA + TIPO, online: OK + ' · ' + VOLTA,
    deck: '{A} pôr ou tirar · {LB} {RB} categorias · {Y} lista ou botões · {S} lutar · ' + VOLTA, book: '{LB} {RB} categorias · {LT} {RT} lutador · {Y} lista ou botões · ' + VOLTA,
    pause: OK + ' · {S} continuar' + TIPO, end: OK + ' · {S} revanche · {B} menu', p2deck: OK + ' · {S} lutar · ' + VOLTA,
  };
  const shown = (e) => !!e && !e.disabled && e.getClientRects().length > 0;
  const keyOf = (e) => ({ id: e.id, pid: e.parentElement && e.parentElement.id, i: e.parentElement ? [...e.parentElement.children].indexOf(e) : 0 });
  const refind = (k) => (k.id ? document.getElementById(k.id) : k.pid ? document.getElementById(k.pid).children[k.i] : null);

  Object.assign(UI, {
    padScreen() { for (const s of SCREENS) if (!$('#' + s).classList.contains('hidden')) return s; return null; },
    setCtl(v, quiet) {
      this.ctlView = v === 'pad' ? 'pad' : 'kb';
      localStorage.setItem('fe3d_ctl', this.ctlView);
      if (!quiet) { G.SFX.play('ui'); this.msg(v === 'pad' ? 'MANETE' : 'TECLADO E MOUSE', 0.9); }
      this.ctlRefresh();
    },
    // troca o desenho dos botões: automático → Xbox → PlayStation
    padTipo() {
      const l = ['auto', 'xbox', 'ps'], P = G.Pad;
      P.tipo = l[(l.indexOf(P.tipo) + 1) % 3]; localStorage.setItem('fe3d_padtipo', P.tipo);
      G.SFX.play('ui'); this.padSkin(true);
    },
    // põe na tela os botões do tipo de manete atual (só mexe no DOM quando muda)
    padSkin(force) {
      const P = G.Pad, k = P.kind(); if (k === this.padKind && !force) return;
      const changed = k !== this.padKind; this.padKind = k;
      document.body.classList.toggle('ps', k === 'ps');
      document.querySelectorAll('[data-pb]').forEach((e) => { e.textContent = P.nome(e.dataset.pb); });
      $('#padTipo').textContent = 'Botões: ' + (P.tipo === 'auto' ? 'automático · ' : '') + (k === 'ps' ? 'PlayStation △ ✕ □ ○' : 'Xbox Y A X B');
      $('#padTipo').classList.toggle('hidden', this.ctlView !== 'pad' && !this.local2);
      if (changed && G.mode === 'preview' && !this.bookMode && !$('#deck').classList.contains('hidden')) this.renderCards();
    },
    // itens que a manete alcança na tela atual
    padItems(scr) {
      const cur = this._pf, box = $('#cards'), inCards = cur && box.contains(cur), r = box.getBoundingClientRect();
      return [...document.querySelectorAll(`#${scr} button, #${scr} .card, #${scr} .dslot:not(.empty), #${scr} select`)].filter((e) => {
        if (e.id === 'cardUp' || e.id === 'cardDn' || !shown(e)) return false;
        if (!inCards && box.contains(e)) { const q = e.getBoundingClientRect(), y = (q.top + q.bottom) / 2; return y > r.top && y < r.bottom; } // golpe rolado para fora da lista não conta
        return true;
      });
    },
    padFocusOn(e, quiet) {
      if (this._pf && this._pf !== e) this._pf.classList.remove('padfoc');
      this._pf = e || null; if (!e) return;
      this._pfk = keyOf(e); e.classList.add('padfoc');
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (!quiet) { G.SFX.play('ui'); if (e.classList.contains('card') && e.onmouseenter) e.onmouseenter(); }
    },
    padFirst(scr) { const on = scr === 'select' && $(`#select .elcard[data-el="${this.pEl}"]`), e = on || [...document.querySelectorAll(`#${scr} ${FIRST[scr]}`)].find(shown); this.padFocusOn(shown(e) ? e : this.padItems(scr)[0], true); },
    padMove(scr, d) {
      const f = this._pf; if (!f) return this.padFirst(scr);
      if (f.tagName === 'SELECT' && (d === 'L' || d === 'R')) { // lista de fases: esquerda/direita troca a opção
        const n = Math.max(0, Math.min(f.options.length - 1, f.selectedIndex + (d === 'R' ? 1 : -1)));
        if (n !== f.selectedIndex) { f.selectedIndex = n; f.dispatchEvent(new Event('change')); } return;
      }
      const a = f.getBoundingClientRect(), hor = d === 'L' || d === 'R', sg = d === 'R' || d === 'D' ? 1 : -1;
      let best = null, bs = 1e9;
      for (const e of this.padItems(scr)) {
        if (e === f) continue;
        const b = e.getBoundingClientRect();
        const along = sg * (hor ? (b.left + b.right - a.left - a.right) / 2 : (b.top + b.bottom - a.top - a.bottom) / 2); if (along < 4) continue;
        const edge = Math.max(0, sg > 0 ? (hor ? b.left - a.right : b.top - a.bottom) : hor ? a.left - b.right : a.top - b.bottom);
        const gap = hor ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
        const off = Math.abs(hor ? (b.top + b.bottom - a.top - a.bottom) / 2 : (b.left + b.right - a.left - a.right) / 2);
        if (hor && gap > 0 && edge === 0) continue; // para o lado: não pula para outra linha quase na mesma coluna
        const s = edge + gap * 2.5 + off * 0.3;
        if (s < bs) { bs = s; best = e; }
      }
      if (best) this.padFocusOn(best);
    },
    // anterior/próximo numa fila de botões (categorias, lutadores, dificuldade, oponente)
    padCycle(sel, d) {
      const l = [...document.querySelectorAll(sel)].filter(shown); if (!l.length) return;
      const n = l[(l.findIndex((e) => e.classList.contains('on')) + d + l.length) % l.length];
      n.click(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (sel.includes('tab')) { $('#cards').scrollTop = 0; this.padFirst('deck'); }
    },
    padMenus(rdt) {
      const keys = G.Pad.uiPress(rdt), scr = this.padScreen(), same = scr === this._pscr;
      this._pscr = scr;
      if (!same) this.padFocusOn(null);
      if (keys.length && !this.local2 && !localStorage.getItem('fe3d_ctl')) { this.setCtl('pad'); return; } // primeira vez que alguém usa a manete: já liga
      if (keys.includes('SEL') && (scr || (this.ctlView !== 'pad' && !this.local2))) { this.setCtl(this.ctlView === 'pad' ? 'kb' : 'pad'); return; }
      const pad = this.ctlView === 'pad';
      // no teclado, com 2 jogadores, a manete do Jogador 2 ainda responde na pausa e no fim da luta
      if (!scr || !G.Pad.get() || (!pad && !(this.local2 && (scr === 'pause' || scr === 'end')))) { if (this._pf) this.padFocusOn(null); return; }
      if (this._pf && (!this._pf.isConnected || !shown(this._pf))) { const e = this._pfk && refind(this._pfk); this._pf = null; if (shown(e) && !e.classList.contains('empty')) this.padFocusOn(e, true); } // a lista foi redesenhada
      if (!this._pf) this.padFirst(scr);
      if (!same) return; // o toque que abriu a tela não vale nela
      for (const k of keys) {
        if (this.padScreen() !== scr) break;
        if ('LRUD'.includes(k)) this.padMove(scr, k);
        else if (k === 'A') { const f = this._pf; if (f && f.tagName !== 'SELECT') f.click(); }
        else if (k === 'B') { const b = BACK[scr] && $(BACK[scr]); if (shown(b)) b.click(); }
        else if (k === 'X') this.padTipo();
        else if (k === 'S') { const b = START[scr] && $(START[scr]); if (shown(b)) b.click(); else if (scr === 'deck' && !this.bookMode) this.msg('Escolha 8 dobras', 1.2); }
        else if (k === 'LB' || k === 'RB') { const d = k === 'RB' ? 1 : -1; if (scr === 'deck') this.padCycle('.ftab', d); else if (scr === 'menu') this.padCycle('.diff', d); else if (scr === 'select') this.padCycle('#select .opp', d); }
        else if ((k === 'LT' || k === 'RT') && scr === 'deck' && this.bookMode) this.padCycle('.btab', k === 'RT' ? 1 : -1);
        else if (k === 'Y' && scr === 'deck') { const low = this._pf && this._pf.closest('.dkBottom'); if (low) this.padFirst('deck'); else this.padFocusOn([...document.querySelectorAll('#dkFight, #dkRec, #dkBack')].find(shown)); }
      }
    },
    padHint() { const s = this.padScreen(); return s ? HINT[s === 'deck' && this.bookMode ? 'book' : s].replace(/\{(\w+)\}/g, (_, b) => G.Pad.nome(b)) : ''; },
  });
})();
