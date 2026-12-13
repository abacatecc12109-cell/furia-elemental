// Controles de toque (celular), estilo PSP, com a tela deitada.
//   esquerda = analógico (andar)     direita = as 4 setas em losango (dobrar 2× / segurar guiar)
//   em volta das setas: golpe, pular, esquiva, bloquear     no alto: pausa
//   tocar nas cartas de baixo lança o golpe direto; arrastar o dedo no meio da tela gira a câmera.
// Tudo vira "tecla" para o jogo (as mesmas do teclado), então não muda nada nas regras.
(function () {
  const q = new URLSearchParams(location.search);
  const isTouch = q.get('touch') === '1' || (q.get('touch') !== '0' && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0) && !matchMedia('(pointer:fine)').matches);
  const Touch = (G.Touch = { on: isTouch, x: 0, y: 0 });
  if (!isTouch) return;
  document.body.classList.add('touch');

  const css = `
  body.touch .keys, body.touch .keysPad, body.touch .ctl1, body.touch .coopk, body.touch #padStatus, body.touch #padWarn { display:none !important; }
  @media (max-height:560px) { body.touch .screen:not(#hud) { zoom:.55; } body.touch #bigmsg { font-size:46px; } }
  @media (max-height:560px) { body.touch .bars { padding:6px 12px 0; } body.touch .hpbar { height:14px; } body.touch .pname { font-size:12px; } body.touch #timer { font-size:26px; } body.touch .mid { width:84px; } }
  body.touch #slots { left:44%; bottom:6px; gap:3px; pointer-events:auto; z-index:26; }
  body.touch #slots .slot { width:46px !important; min-width:0 !important; height:38px; padding:2px 3px; font-size:8px; border-radius:5px; }
  body.touch .slot b { font-size:10px; } body.touch .slot .sc { font-size:8px; top:2px; right:3px; } body.touch .slot .sn { font-size:8px; }
  #tc { position:fixed; inset:0; z-index:25; pointer-events:none; display:none; touch-action:none; -webkit-user-select:none; user-select:none; }
  #tc.on { display:block; }
  #tc .zone { position:absolute; pointer-events:auto; touch-action:none; }
  #tcL { left:0; bottom:0; width:34%; height:62%; }
  #tcCam { left:34%; right:34%; top:16%; bottom:56px; }
  #tcBase { position:absolute; width:96px; height:96px; margin:-48px 0 0 -48px; border-radius:50%; background:rgba(255,255,255,.10); border:2px solid rgba(255,255,255,.35); pointer-events:none; }
  #tcKnob { position:absolute; left:50%; top:50%; width:42px; height:42px; margin:-21px 0 0 -21px; border-radius:50%; background:rgba(255,255,255,.45); border:2px solid rgba(255,255,255,.8); box-shadow:0 2px 6px rgba(0,0,0,.4); }
  #tc .b { position:absolute; pointer-events:auto; touch-action:none; width:42px; height:42px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:bold; color:#fff; font-size:17px; text-shadow:0 1px 2px #000;
    background:rgba(20,16,10,.45); border:2px solid rgba(255,255,255,.55); box-shadow:0 2px 6px rgba(0,0,0,.35); }
  #tc .b.dn { background:rgba(255,220,120,.6); transform:scale(.92); }
  #tc .b.s { width:38px; height:38px; font-size:10px; letter-spacing:.3px; }
  #tc .b.atk { border-color:#ff9b6b; } #tc .b.blk { border-color:#7ecbff; } #tc .b.jmp { border-color:#a6e36b; } #tc .b.dsh { border-color:#e8c26a; }
  #tc .b.pz { width:34px; height:26px; border-radius:6px; font-size:12px; left:50%; margin-left:-17px; top:auto; bottom:auto; }
  #tc .pp { display:none; } #tc.papel .pp { display:flex; }
  #tcRot { position:fixed; inset:0; z-index:60; background:#120d08; color:#f3e6c8; display:none; flex-direction:column; align-items:center; justify-content:center; text-align:center; font-size:20px; padding:30px; gap:18px; }
  #tcRot .ph { font-size:64px; animation:tcr 1.6s infinite ease-in-out; }
  @keyframes tcr { 0%,30% { transform:rotate(0) } 60%,100% { transform:rotate(-90deg) } }
  #tcRot button { padding:10px 18px; border-radius:8px; background:#e8c26a; color:#1d1710; font-weight:bold; font-size:16px; }
  @media (orientation:portrait) { body.touch:not(.tcPortraitOk) #tcRot { display:flex; } }
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // posições: R = distância da borda direita, B = distância de baixo (centro do botão)
  const R0 = 92, B0 = 92, D = 44; // centro do losango e distância de cada seta
  const btns = [
    { id: 'U', t: '▲', key: 'ArrowUp', r: R0, b: B0 + D },
    { id: 'D', t: '▼', key: 'ArrowDown', r: R0, b: B0 - D },
    { id: 'L', t: '◀', key: 'ArrowLeft', r: R0 + D, b: B0 },
    { id: 'Rt', t: '▶', key: 'ArrowRight', r: R0 - D, b: B0 },
    { id: 'atk', t: 'GOLPE', key: 'j', r: R0 + 96, b: 30, c: 's atk' },
    { id: 'jmp', t: 'PULAR', key: ' ', r: R0 + 100, b: 78, c: 's jmp' },
    { id: 'dsh', t: 'ESQ.', key: 'l', r: R0 + 82, b: 126, c: 's dsh' },
    { id: 'blk', t: 'BLOQ', key: 'k', r: 22, b: B0 + 88, c: 's blk' },
    { id: 'std', t: 'STAND', key: 'Shift', code: 'ShiftRight', l: 22, b: 196, c: 's pp' },
    { id: 'bom', t: 'BUM', key: 'Control', code: 'ControlLeft', l: 68, b: 220, c: 's pp' },
  ];
  const root = document.createElement('div'); root.id = 'tc';
  root.innerHTML = `<div class="zone" id="tcL"><div id="tcBase"><div id="tcKnob"></div></div></div><div class="zone" id="tcCam"></div>`
    + btns.map((b) => `<div class="b ${b.c || ''}" data-i="${b.id}" style="${b.l != null ? 'left:' + (b.l) + 'px' : 'right:' + (b.r - 21) + 'px'};bottom:${b.b - 21}px">${b.t}</div>`).join('')
    + `<div class="b pz" data-i="pz" style="top:44px">II</div>`;
  document.body.appendChild(root);
  const rot = document.createElement('div'); rot.id = 'tcRot';
  rot.innerHTML = `<div class="ph">📱</div><div>Gire o celular e deixe a tela deitada para jogar</div><button>Jogar assim mesmo</button>`;
  rot.querySelector('button').onclick = () => document.body.classList.add('tcPortraitOk');
  document.body.appendChild(rot);

  const key = (type, k, code) => dispatchEvent(new KeyboardEvent(type, { key: k, code: code || (k.length === 1 ? 'Key' + k.toUpperCase() : k), bubbles: true }));

  // tela cheia + deitada no primeiro toque (o navegador só deixa depois de um toque)
  let fsTried = false;
  addEventListener('pointerdown', () => {
    if (fsTried) return; fsTried = true;
    const el = document.documentElement;
    try { const p = el.requestFullscreen && el.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  }, { capture: true });

  // ---- botões (vários dedos ao mesmo tempo) ----
  const held = new Map(); // pointerId -> botão
  const down = (el, pid) => {
    const b = btns.find((x) => x.id === el.dataset.i);
    el.classList.add('dn');
    if (el.dataset.i === 'pz') { key('keydown', 'Escape'); key('keyup', 'Escape'); return; }
    if (!b) return;
    held.set(pid, { el, b });
    key('keydown', b.key, b.code);
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
  };
  const up = (pid) => {
    const h = held.get(pid); if (!h) return;
    held.delete(pid); h.el.classList.remove('dn');
    key('keyup', h.b.key, h.b.code);
  };
  root.querySelectorAll('.b').forEach((el) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) {} down(el, e.pointerId); G.SFX && G.SFX.unlock && G.SFX.unlock(); });
    const end = (e) => { if (el.dataset.i === 'pz') el.classList.remove('dn'); up(e.pointerId); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  });

  // ---- analógico flutuante: encosta o dedo em qualquer lugar da esquerda ----
  const L = root.querySelector('#tcL'), base = root.querySelector('#tcBase'), knob = root.querySelector('#tcKnob');
  const rest = () => { base.style.left = '78px'; base.style.top = (L.clientHeight - 78) + 'px'; knob.style.transform = ''; base.style.opacity = '.55'; };
  let jid = null, jx = 0, jy = 0; const RAD = 40;
  L.addEventListener('pointerdown', (e) => {
    if (jid != null) return; e.preventDefault(); jid = e.pointerId; try { L.setPointerCapture(jid); } catch (er) {}
    const r = L.getBoundingClientRect();
    jx = Math.max(50, Math.min(r.width - 50, e.clientX - r.left)); jy = Math.max(50, Math.min(r.height - 50, e.clientY - r.top));
    base.style.left = jx + 'px'; base.style.top = jy + 'px'; base.style.opacity = '1';
    move(e);
  });
  const move = (e) => {
    if (e.pointerId !== jid) return;
    const r = L.getBoundingClientRect();
    let dx = e.clientX - r.left - jx, dy = e.clientY - r.top - jy; const d = Math.hypot(dx, dy);
    if (d > RAD) { dx *= RAD / d; dy *= RAD / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    let x = dx / RAD, y = -dy / RAD; const m = Math.hypot(x, y);
    if (m < 0.18) x = y = 0; else { const k = Math.min(1, (m - 0.18) / 0.62) / m; x *= k; y *= k; } // zona morta pequena e chega no máximo antes da borda
    Touch.x = x; Touch.y = y;
  };
  const jend = (e) => { if (e.pointerId !== jid) return; jid = null; Touch.x = Touch.y = 0; rest(); };
  L.addEventListener('pointermove', move); L.addEventListener('pointerup', jend); L.addEventListener('pointercancel', jend);

  // ---- câmera: arrastar o dedo no meio da tela ----
  const C = root.querySelector('#tcCam'); let cid = null, cx = 0;
  C.addEventListener('pointerdown', (e) => { if (cid != null) return; cid = e.pointerId; cx = e.clientX; try { C.setPointerCapture(cid); } catch (er) {} });
  C.addEventListener('pointermove', (e) => { if (e.pointerId !== cid || !G.Cam) return; G.Cam.yawOff -= (e.clientX - cx) * 0.008; cx = e.clientX; });
  const cend = (e) => { if (e.pointerId === cid) cid = null; };
  C.addEventListener('pointerup', cend); C.addEventListener('pointercancel', cend);

  // ---- cartas de baixo: tocar lança o golpe (como as teclas 1–8) ----
  const slots = document.getElementById('slots');
  const sHeld = new Map();
  if (slots) {
    document.body.appendChild(slots); // sai do HUD para ficar por cima do analógico (o HUD tem camada própria)
    slots.style.position = 'fixed'; slots.style.zIndex = '26';
    slots.addEventListener('pointerdown', (e) => {
      const s = e.target.closest('.slot'); if (!s) return; e.preventDefault();
      const i = [...slots.children].indexOf(s); if (i < 0 || i > 7) return;
      sHeld.set(e.pointerId, String(i + 1)); key('keydown', String(i + 1), 'Digit' + (i + 1));
    });
    const send = (e) => { const k = sHeld.get(e.pointerId); if (k) { sHeld.delete(e.pointerId); key('keyup', k, 'Digit' + k); } };
    slots.addEventListener('pointerup', send); slots.addEventListener('pointercancel', send); slots.addEventListener('pointerleave', send);
  }

  // mostra só durante a luta
  let was = false;
  const tick = () => {
    const on = G.mode === 'fight' && !G.paused;
    if (on !== was) {
      was = on; root.classList.toggle('on', on); if (slots) slots.style.display = on ? '' : 'none';
      if (!on) { for (const pid of [...held.keys()]) up(pid); jid = null; Touch.x = Touch.y = 0; }
      rest();
    }
    if (on) root.classList.toggle('papel', !!(G.P1 && G.P1.el === 'papel'));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener('resize', () => { if (was) rest(); });
})();
