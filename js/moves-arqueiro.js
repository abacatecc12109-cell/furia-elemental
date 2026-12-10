// 98 GOLPES DO ARQUEIRO SAGRADO + combo básico. Combate à distância com arco espiritual.
// Núcleo do arco (partículas, passo sagrado, veias), 26 títulos de A a Z (2 ou mais golpes cada; A, B, D, V, X e Z com mais)
// e as técnicas do Rei (ver o futuro, reescrever, voltar no tempo, roubar poder, ascensão).
// "hold" = segure o botão para puxar mais a corda: a flecha sai mais tarde e mais forte.
(function () {
  const S = 'arStance';
  const H = (at, max) => ({ hold: { at, max }, onHold: (c, dt) => G.arOnHold && G.arOnHold(c, dt) });
  const D = (w, t2) => [[0, S], [w * 0.6, 'arDraw', 'io'], [w, 'arDraw'], [w + 0.05, 'arLoose', 'snap'], [t2, S, 'sine']];
  const K = (w, t2) => [[0, S], [w * 0.6, 'arKneel', 'io'], [w, 'arKneel'], [t2, S, 'sine']];
  const SK = (w, t2) => [[0, S], [w * 0.6, 'arSky', 'io'], [w, 'arSky'], [t2, S, 'sine']];
  const CA = (w, t2) => [[0, S], [w, 'arCast', 'io'], [t2, S, 'sine']];
  const RI = (w, t2) => [[0, S], [w, 'arRise', 'out'], [t2, S, 'sine']];
  const RAP = (t2) => [[0, S], [0.08, 'arDraw', 'io'], [0.12, 'arLoose', 'snap'], [0.2, 'arDraw', 'snap'], [0.26, 'arLoose', 'snap'], [0.34, 'arDraw', 'snap'], [0.4, 'arLoose', 'snap'], [t2, S, 'sine']];
  const STEP = (t2) => [[0, S], [0.04, 'dashDive', 'snap'], [0.2, 'arDraw', 'io'], [0.26, 'arLoose', 'snap'], [t2, S, 'sine']];
  const GREEN = 0x9aff6a, GOLD = 0xffe28a, PURPLE = 0xb07aff, FIREC = 0xff7a30, PINK = 0xff8ac8, WHITE = 0xf4fbff;
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.arqueiro = [
    { id: 'arb1', n: 'Tiro Rápido', a: [[0, S], [0.05, 'arLoose', 'snap'], [0.22, S, 'sine']], ev: [[0.05, 'arJab', { dmg: 11 }]] },
    { id: 'arb2', n: 'Tiro Duplo', a: [[0, 'arDraw'], [0.06, 'arLoose', 'snap'], [0.26, S, 'sine']], ev: [[0.05, 'arJab', { dmg: 12, kb: 2.5 }]] },
    { id: 'arb3', n: 'Tiro de Recuo', a: [[0, 'arDraw'], [0.1, 'arKneel', 'out'], [0.18, 'arLoose', 'snap'], [0.44, S, 'sine']], ev: [[0.16, 'arJab', { dmg: 16, kb: 9, up: 2 }], [0.2, 'arStep', { to: 'away', dist: 3, spd: 30 }]] },
  ];
  const L = [
    // ---------- NÚCLEO DO ARCO ----------
    ['ar01', 'Flecha Sagrada', 'atk', 4, 1.2, [0, 30], 'Flecha de luz que segue o alvo travado. Segure para puxar a corda: sai depois e bate mais forte. De longe (6 a 16 m) bate até 30% mais.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 16, spd: 55, home: 3, holdDmg: 1.2 }]], H(0.16, 0.8)],
    ['ar02', 'Rajada de Luz', 'atk', 7, 3, [0, 26], 'Seis flechas rápidas em sequência. Ótima para pressionar de longe.', RAP(0.6), [[0.1, 'arShot', { n: 6, gap: 0.07, dmg: 6, jit: 0.06, spd: 58, home: 2 }]]],
    ['ar03', 'Leque de Flechas', 'atk', 7, 3, [0, 14], 'Cinco flechas em leque: difícil de esquivar para o lado.', D(0.12, 0.4), [[0.15, 'arShot', { n: 5, fan: 0.16, dmg: 9, spd: 52, home: 0.5 }]]],
    ['ar04', 'Tiro Perfurante', 'atk', 8, 4, [0, 32], 'Flecha grossa que atravessa todos em linha. Segure para carregar.', D(0.2, 0.5), [[0.23, 'arShot', { dmg: 20, pierce: true, size: 1.6, spd: 75, home: 1, kb: 6, holdDmg: 1.0 }]], H(0.2, 0.8)],
    ['ar05', 'Chuva de Flechas', 'ctl', 9, 6, [4, 30], 'Marca o chão no alvo e uma chuva de flechas cai ali por 1,6s.', SK(0.2, 0.5), [[0.2, 'arRain', { n: 18, r: 3, dur: 1.6, dmg: 5, kb: 1, stun: 0.25 }]]],
    ['ar06', 'Passo Sagrado', 'mob', 3, 2.5, [0, 8], 'Desliza muito rápido de volta para a distância ideal (11 m), sem tomar dano no caminho.', [[0, S], [0.04, 'dashDive', 'snap'], [0.3, S, 'sine']], [[0.03, 'arStep', { to: 'range', want: 11, spd: 40 }]], { noLock: true }],
    ['ar07', 'Passo e Disparo', 'mob', 6, 4, [0, 14], 'Passo sagrado para o lado e três flechas quando para.', STEP(0.5), [[0.03, 'arStep', { to: 'side', dist: 6, shot: { n: 3, gap: 0.06, dmg: 8 } }]], { noLock: true }],
    ['ar08', 'Absorver Partículas', 'def', 0, 8, [0, 40], 'Puxa as partículas do ar: +40 partículas, cura 40 e junta partículas 2x mais rápido por 3s.', CA(0.15, 0.45), [[0.12, 'arBuff', { kind: 'absorb', t: 3, heal: 40, part: 40 }]]],
    ['ar09', 'Flecha Carregada', 'atk', 10, 5, [0, 34], 'Gasta até 40 partículas numa flecha enorme que explode. Segure para carregar mais.', K(0.3, 0.6), [[0.32, 'arShot', { dmg: 26, spend: 40, spendK: 0.8, size: 2, explode: 2.5, kb: 9, spd: 50 }]], H(0.3, 1.2)],
    ['ar10', 'Disparo Celeste', 'atk', 8, 4, [0, 30], 'Atira para o céu e seis flechas caem em cima do alvo, por cima da guarda de frente.', SK(0.18, 0.45), [[0.18, 'arShot', { n: 6, gap: 0.06, from: 'sky', scatter: 0.6, dmg: 8, spd: 45, home: 1, ub: true }]]],
    ['ar11', 'Veia de Sangue', 'def', 6, 10, [0, 40], 'Por 6s, as flechas batem 25% mais. Troca de lugar com a Veia de Ferro (uma de cada vez).', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'blood', t: 6 }]]],
    ['ar12', 'Flecha Congelante', 'ctl', 7, 5, [0, 30], 'Flecha gelada que prende os pés do alvo por 1s e deixa lento.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 12, freeze: 1, color: 0xd8f6ff, spd: 55, home: 3 }]]],

    // ---------- A · ANTÍTESE ----------
    ['ar13', 'A · Antítese', 'ctl', 12, 9, [0, 30], 'Troca o dano: você recupera a vida que perdeu nos últimos 4s e o alvo leva esse mesmo dano (até 140). Lentidão e prisão também trocam.', CA(0.2, 0.5), [[0.2, 'arAntithesis', { sec: 4, cap: 140 }]]],
    ['ar14', 'A · Troca de Lugar', 'mob', 6, 6, [0, 25], 'Troca de lugar com o alvo (interrompe o golpe dele) e atira duas flechas nas costas.', CA(0.12, 0.45), [[0.12, 'arSwap', { shot: { n: 2, gap: 0.05, dmg: 10 } }]]],
    ['ar15', 'A · Inversão', 'def', 6, 8, [0, 40], 'Por 4s, o próximo golpe que você levar volta inteiro para quem bateu.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'reverse', t: 4 }]]],
    ['ar16', 'A · Espelho Inverso', 'def', 5, 8, [0, 40], 'Por 6s, se te deixarem lento ou preso, quem fez isso fica lento ou preso no seu lugar.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'mirror', t: 6 }]]],
    ['ar17', 'A · Antítese Total', 'sup', 55, 40, [0, 30], 'SUPREMO: iguala as vidas. Se o alvo tem mais vida (em %) que você, até 25% da vida passa dele para você.', CA(0.3, 0.8), [[0.3, 'arHpSwap', { cap: 0.25 }]]],

    // ---------- B · BALANÇA ----------
    ['ar18', 'B · Balança', 'def', 8, 10, [0, 40], 'Por 5s, o azar se divide: metade de todo dano que você levar é devolvida a quem bateu.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'balance', t: 5 }]]],
    ['ar19', 'B · Peso do Azar', 'atk', 7, 5, [0, 30], 'Tira de você lentidão, prisão, cegueira e queimadura, passa tudo para o alvo e atira uma flecha mais forte quanto mais azar você tinha.', D(0.14, 0.42), [[0.17, 'arBalanceShot', {}]]],
    ['ar20', 'B · Equilíbrio', 'def', 8, 12, [0, 40], 'Se você está com menos vida (em %) que o alvo, cura 35% da diferença.', CA(0.15, 0.45), [[0.12, 'arEquilibrium', { k: 0.35 }]]],
    ['ar21', 'B · Prato Pesado', 'ctl', 8, 10, [0, 30], 'Por 6s, suas 3 próximas flechas batem 50% mais e os 3 próximos golpes do alvo batem 50% menos.', CA(0.15, 0.45), [[0.12, 'arBuff', { kind: 'weigh', t: 6 }]]],

    // ---------- C · CERCO ----------
    ['ar22', 'C · Lei do Cerco', 'ctl', 8, 8, [0, 30], 'Flecha dourada: quem é acertado não consegue esquivar por 3s.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 10, noDodge: 3, spd: 60, home: 5, color: GOLD }]]],
    ['ar23', 'C · Jaula da Lei', 'ctl', 10, 10, [0, 25], 'Ergue uma jaula de luz de 3,5 m em volta do alvo por 4s: quem tenta sair é empurrado de volta.', CA(0.2, 0.5), [[0.2, 'arZone', { cage: true, r: 3.5, dur: 4, color: GOLD }]]],

    // ---------- D · DOSE LETAL ----------
    ['ar24', 'D · Flecha Tóxica', 'atk', 5, 2.5, [0, 30], 'Duas flechas com veneno: cada acerto soma uma dose. Na 4ª dose, o veneno estoura (45 de dano que não dá para bloquear).', D(0.12, 0.45), [[0.15, 'arShot', { n: 2, gap: 0.1, dmg: 8, dose: 1, color: GREEN }]]],
    ['ar25', 'D · Dose Letal', 'def', 7, 12, [0, 40], 'Por 8s, seu corpo aprende: depois de levar um golpe de um elemento, fica imune a esse elemento até o fim.', CA(0.15, 0.45), [[0.12, 'arBuff', { kind: 'dose', t: 8 }]]],
    ['ar26', 'D · Dose Exata', 'atk', 9, 7, [0, 32], 'Flecha que bate mais quanto mais vida falta ao alvo: ótima para terminar a luta.', D(0.2, 0.5), [[0.23, 'arExact', { dmg: 10, k: 0.22 }]]],
    ['ar27', 'D · Antídoto', 'def', 6, 12, [0, 40], 'Tira lentidão, prisão, cegueira e queimadura e cura 40.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'antidote', heal: 40 }]]],
    ['ar28', 'D · Névoa Tóxica', 'ctl', 9, 9, [0, 26], 'Nuvem venenosa no alvo por 4s: dano constante e uma dose a cada 0,8s dentro dela.', CA(0.2, 0.5), [[0.2, 'arZone', { r: 3, dur: 4, dps: 5, every: 0.8, dose: 1, color: GREEN }]]],

    // ---------- E · EXPLOSÃO ----------
    ['ar29', 'E · Flecha Explosiva', 'atk', 7, 3.5, [0, 30], 'Flecha que explode no impacto e acerta quem estiver perto.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 12, explode: 2.5, color: 0xffa040 }]]],
    ['ar30', 'E · Bombardeio', 'ctl', 11, 8, [4, 30], 'Oito flechas explosivas caem em volta do alvo.', SK(0.2, 0.5), [[0.2, 'arRain', { n: 8, r: 3.5, dur: 1.4, dmg: 8, explode: 1.8, color: 0xffa040 }]]],

    // ---------- F · FOBIA ----------
    ['ar31', 'F · Pesadelo', 'ctl', 8, 9, [0, 20], 'Enche o alvo de medo: ele é jogado para longe, interrompido, fica lento por 3s e sem enxergar por 2s.', CA(0.15, 0.45), [[0.15, 'arFear', { slow: 3, blind: 2 }]]],
    ['ar32', 'F · Flecha do Medo', 'atk', 6, 4, [0, 30], 'Flecha sombria que cega por 1,5s e deixa lento.', D(0.14, 0.42), [[0.17, 'arShot', { dmg: 12, blind: 1.5, slowT: 2, color: PURPLE }]]],

    // ---------- G · GULA ----------
    ['ar33', 'G · Devorar Poder', 'ctl', 9, 10, [0, 30], 'Rouba os poderes ativos do alvo (força, velocidade, armadura, reflexo) e 25 de chi, e cura você.', CA(0.2, 0.5), [[0.2, 'arDevour', { chi: 25, heal: 25 }]]],
    ['ar34', 'G · Flecha Faminta', 'atk', 6, 4, [0, 30], 'Flecha que suga: cura 60% do dano e rouba 10 de chi.', D(0.14, 0.42), [[0.17, 'arShot', { dmg: 12, drain: 0.6, chiSteal: 10, color: PURPLE }]]],

    // ---------- H · HIPERTERMIA ----------
    ['ar35', 'H · Flecha Incandescente', 'atk', 6, 3, [0, 30], 'Flecha em brasa que deixa o alvo queimando por 3s.', D(0.14, 0.42), [[0.17, 'arShot', { dmg: 10, burn: 3, burnDps: 10, color: FIREC }]]],
    ['ar36', 'H · Solo em Brasa', 'ctl', 9, 9, [0, 26], 'O chão em volta do alvo ferve por 4s: queima quem ficar.', CA(0.2, 0.5), [[0.2, 'arZone', { r: 3, dur: 4, dps: 7, burn: 2, color: FIREC }]]],

    // ---------- I · INABALÁVEL ----------
    ['ar37', 'I · Veia de Ferro', 'def', 6, 10, [0, 40], 'Por 6s, você leva 35% menos dano e é empurrado bem menos. Troca de lugar com a Veia de Sangue.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'iron', t: 6 }]]],
    ['ar38', 'I · Inabalável', 'def', 9, 14, [0, 40], 'Por 4s, nada te derruba nem te atordoa, e você leva metade do dano.', CA(0.15, 0.45), [[0.12, 'arBuff', { kind: 'armor', t: 4, val: 0.5 }]]],

    // ---------- J · JAULA ----------
    ['ar39', 'J · Flecha Âncora', 'ctl', 7, 6, [0, 30], 'Flecha que crava o alvo no chão por 1,4s.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 10, root: 1.4, color: GOLD, home: 4 }]]],
    ['ar40', 'J · Prisão de Luz', 'ctl', 12, 12, [0, 24], 'Prende o alvo numa jaula pequena e despeja flechas dentro dela.', SK(0.25, 0.6), [[0.2, 'arZone', { cage: true, r: 2.6, dur: 3.5, color: GOLD }], [0.4, 'arRain', { n: 12, r: 2.4, dur: 2, dmg: 5 }]]],

    // ---------- K · CINÉTICO ----------
    ['ar41', 'K · Flecha Cinética', 'atk', 7, 4, [0, 30], 'Flecha pesada que arremessa o alvo para longe (mantém a distância).', D(0.18, 0.45), [[0.21, 'arShot', { dmg: 14, kb: 18, up: 3, size: 1.4, spd: 60 }]]],
    ['ar42', 'K · Flecha Arpão', 'ctl', 7, 5, [3, 30], 'Flecha com corda de luz que puxa o alvo para perto de você.', D(0.18, 0.45), [[0.21, 'arShot', { dmg: 10, kb: -14, up: 1, stun: 0.6, color: GOLD }]]],

    // ---------- L · LAÇO ----------
    ['ar43', 'L · Flecha do Coração', 'atk', 6, 5, [0, 30], 'Flecha rosa que encanta: o alvo larga o golpe e anda até você sem atacar por 1,2s.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 10, charm: 1.2, color: PINK }]]],
    ['ar44', 'L · Encanto', 'ctl', 10, 12, [0, 9], 'Encanta todos perto (até 9 m) por 1,6s e atira 4 flechas de coração que batem 60% mais em quem está encantado.', CA(0.2, 0.6), [[0.15, 'arCharmAll', { r: 9, t: 1.6 }], [0.4, 'arShot', { n: 4, gap: 0.08, dmg: 8, heart: true, color: PINK }]]],

    // ---------- M · MILAGRE ----------
    ['ar45', 'M · Milagre', 'def', 10, 16, [0, 40], 'Cura 60, tira os estados ruins e dá +30% de força por 5s.', RI(0.2, 0.55), [[0.15, 'arBuff', { kind: 'antidote', heal: 60 }], [0.2, 'arBuff', { kind: 'power', t: 5, val: 0.3 }]]],
    ['ar46', 'M · Milagre das Partículas', 'def', 0, 10, [0, 40], 'Enche o arco com 60 partículas e cura 30.', RI(0.2, 0.5), [[0.15, 'arLevel', { n: 60, heal: 30 }]]],

    // ---------- N · NOTURNO ----------
    ['ar47', 'N · Pesadelo Noturno', 'ctl', 9, 9, [0, 26], 'Sombra no chão por 4s: quem está dentro fica lento e cego.', CA(0.2, 0.5), [[0.2, 'arZone', { r: 3.2, dur: 4, dps: 3, slow: true, blind: 0.6, color: PURPLE }]]],
    ['ar48', 'N · Sombra', 'mob', 6, 6, [0, 40], 'Some na sombra (não leva golpes), aparece atrás do alvo e atira 3 flechas.', CA(0.1, 0.4), [[0.08, 'arBuff', { kind: 'shade', inv: 0.6, shot: { n: 3, gap: 0.05, dmg: 9 } }]], { noLock: true }],

    // ---------- O · OGRO ----------
    ['ar49', 'O · Ogro', 'def', 10, 15, [0, 40], 'Fica 30% maior por 6s: +25% de força, menos dano e quase não é empurrado.', RI(0.2, 0.55), [[0.15, 'arBuff', { kind: 'grow', t: 6 }]]],
    ['ar50', 'O · Flecha Colossal', 'atk', 12, 7, [0, 34], 'Flecha gigante e lenta que explode e derruba. Segure para carregar.', K(0.35, 0.7), [[0.38, 'arShot', { dmg: 30, size: 3.2, r: 0.7, spd: 34, kb: 14, heavy: true, explode: 3, home: 1.5 }]], H(0.35, 1.0)],

    // ---------- P · POTÊNCIA ----------
    ['ar51', 'P · Potência', 'def', 7, 12, [0, 40], '+35% de força por 6s.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'power', t: 6, val: 0.35 }]]],
    ['ar52', 'P · Disparo Potente', 'atk', 9, 5, [0, 32], 'Flecha pesada que atravessa armadura de golpe e empurra muito. Segure para carregar.', D(0.22, 0.5), [[0.25, 'arShot', { dmg: 22, kb: 10, heavy: true, spd: 70, size: 1.3 }]], H(0.22, 0.8)],

    // ---------- Q · QUIMERA ----------
    ['ar53', 'Q · Duplo', 'def', 8, 12, [0, 40], 'Por 5s, toda flecha sai em dobro.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'twin', t: 5 }]]],
    ['ar54', 'Q · Flechas Gêmeas', 'atk', 7, 4, [0, 30], 'Quatro flechas saem de trás de você, em volta, e convergem no alvo.', CA(0.15, 0.45), [[0.15, 'arShot', { n: 4, gap: 0.05, from: 'behind', dmg: 8, spd: 50, home: 4, noBow: true }]]],

    // ---------- R · RUGIDO ----------
    ['ar55', 'R · Rugido', 'ctl', 9, 8, [0, 6], 'Grito de luz em volta de você: interrompe e arremessa todos até 6 m (afasta quem chega perto).', CA(0.15, 0.45), [[0.15, 'arRoar', { r: 6 }]]],
    ['ar56', 'R · Onda Sonora', 'atk', 8, 5, [0, 24], 'Raio largo de som em linha que empurra todos que estiverem nela.', D(0.18, 0.45), [[0.2, 'arBeam', { w: 1.1, len: 24, dmg: 14, kb: 10, stun: 0.5, color: WHITE }]]],

    // ---------- S · SENSAÇÃO ----------
    ['ar57', 'S · Herói', 'def', 7, 12, [0, 40], 'Por 8s, cada flecha que acerta te deixa 5% mais forte (até +40%).', RI(0.15, 0.45), [[0.12, 'arBuff', { kind: 'hero', t: 8 }]]],
    ['ar58', 'S · Chuva de Estrelas', 'atk', 10, 7, [0, 30], 'Oito estrelas aparecem em círculo em volta do alvo e disparam juntas para o meio.', SK(0.2, 0.5), [[0.2, 'arShot', { n: 8, gap: 0.04, from: 'around', dmg: 6, spd: 30, home: 0, color: GOLD, noBow: true }]]],

    // ---------- T · TROVÃO ----------
    ['ar59', 'T · Relâmpago', 'atk', 8, 4, [0, 32], 'Um raio cai do céu direto no alvo e atordoa.', SK(0.18, 0.45), [[0.2, 'arBeam', { sky: true, dmg: 20, w: 0.7, len: 18, stun: 0.7, color: 0xfff3a0 }]]],
    ['ar60', 'T · Tempestade', 'ctl', 12, 9, [0, 30], 'Quatro raios caem seguidos em cima do alvo.', SK(0.2, 1.1), [[0.2, 'arBeam', { sky: true, n: 4, gap: 0.25, dmg: 9, w: 0.6, len: 18, stun: 0.35, color: 0xfff3a0 }]]],

    // ---------- U · UMBRAL ----------
    ['ar61', 'U · Umbral', 'mob', 7, 7, [0, 40], 'Some por quase 1s, aparece atrás do alvo e solta uma flecha grande.', CA(0.1, 0.4), [[0.08, 'arBuff', { kind: 'shade', inv: 0.9, shot: { dmg: 20, size: 1.6 } }]], { noLock: true }],
    ['ar62', 'U · Cerco Sombrio', 'atk', 10, 7, [0, 28], 'Seis flechas sombrias surgem em volta do alvo e fecham nele.', CA(0.2, 0.5), [[0.2, 'arShot', { n: 6, gap: 0.03, from: 'around', dmg: 7, spd: 28, home: 0, color: PURPLE, noBow: true }]]],

    // ---------- V · VISIONÁRIO ----------
    ['ar63', 'V · Olhar do Futuro', 'def', 8, 12, [0, 40], 'Por 5s, você já viu os próximos 2 golpes: desvia deles sozinho (golpes pesados ainda pegam).', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'sight', t: 5, n: 2 }]]],
    ['ar64', 'V · Destino Fixo', 'ctl', 9, 7, [0, 32], 'Marca onde o alvo VAI estar em 1s e um raio cai ali (40 de dano e lança para cima).', CA(0.15, 0.45), [[0.15, 'arDestiny', { delay: 1.0, dmg: 40 }]]],
    ['ar65', 'V · Previsão', 'def', 6, 9, [0, 40], 'Por 5s, quando o alvo começar um golpe especial, um raio dourado interrompe ele na hora.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'predict', t: 5 }]]],
    ['ar66', 'V · Flecha do Futuro', 'atk', 7, 4, [0, 34], 'Atira onde o alvo vai estar, não onde está: pega quem foge correndo.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 16, lead: 1.0, spd: 65, home: 1, color: GOLD }]]],
    ['ar67', 'V · Visão Total', 'def', 9, 14, [0, 40], 'Por 5s, toda flecha vê o futuro: mira na frente do alvo e gruda nele.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'sight3', t: 5 }]]],
    ['ar68', 'V · Futuro Inevitável', 'sup', 55, 40, [0, 32], 'SUPREMO: três destinos fixos seguidos no alvo, com Visão Total ligada.', CA(0.3, 1.4), [[0.2, 'arBuff', { kind: 'sight3', t: 4 }], [0.3, 'arDestiny', { delay: 0.8, dmg: 32 }], [0.7, 'arDestiny', { delay: 0.8, dmg: 32 }], [1.1, 'arDestiny', { delay: 0.8, dmg: 40 }]]],

    // ---------- W · VENTANIA ----------
    ['ar69', 'W · Ventania', 'atk', 8, 4, [0, 26], 'Sete flechas rápidas em leque fechado que empurram.', D(0.14, 0.42), [[0.17, 'arShot', { n: 7, fan: 0.09, dmg: 6, spd: 70, kb: 5, home: 0.5 }]]],
    ['ar70', 'W · Passo do Vento', 'mob', 6, 4, [0, 12], 'Salta para longe do alvo e atira um leque de 3 flechas no fim.', STEP(0.5), [[0.03, 'arStep', { to: 'away', dist: 8, shot: { n: 3, fan: 0.1, dmg: 8 } }]], { noLock: true }],

    // ---------- X · EIXO X ----------
    ['ar71', 'X · Eixo', 'atk', 8, 4, [0, 30], 'Raio reto e instantâneo que atravessa tudo na linha: guarda, muros e escudos que rebatem.', D(0.16, 0.42), [[0.19, 'arBeam', { axis: true, dmg: 18, len: 30, w: 0.45, kb: 5 }]]],
    ['ar72', 'X · Cruz do Eixo', 'atk', 11, 6, [0, 22], 'Dois raios vindos dos lados se cruzam no alvo: não adianta esquivar para trás.', CA(0.15, 0.5), [[0.15, 'arBeam', { cross: true, n: 2, gap: 0.15, axis: true, dmg: 14, len: 14 }]]],
    ['ar73', 'X · Furo do Eixo', 'mob', 8, 6, [0, 16], 'Atravessa o alvo pelo eixo, aparece atrás dele e atira outro raio de volta.', [[0, S], [0.04, 'dashDive', 'snap'], [0.2, 'arLoose', 'snap'], [0.45, S, 'sine']], [[0.05, 'arAxisStep', {}]], { noLock: true }],
    ['ar74', 'X · Giro do Eixo', 'atk', 12, 8, [0, 14], 'Oito raios em todas as direções: acerta quem estiver em volta.', CA(0.15, 0.55), [[0.15, 'arBeam', { spin: true, n: 8, gap: 0.03, axis: true, dmg: 10, len: 16 }]]],
    ['ar75', 'X · Eixo Celeste', 'atk', 10, 7, [0, 32], 'Três raios do eixo caem do céu em cima do alvo.', SK(0.2, 0.8), [[0.2, 'arBeam', { sky: true, n: 3, gap: 0.2, axis: true, dmg: 12, w: 0.5, len: 18 }]]],
    ['ar76', 'X · Leque do Eixo', 'atk', 10, 6, [0, 26], 'Três raios do eixo em leque.', D(0.16, 0.45), [[0.19, 'arBeam', { fan: 0.22, n: 3, gap: 0, axis: true, dmg: 12, len: 26 }]]],

    // ---------- Y · REFLEXO ----------
    ['ar77', 'Y · Reflexo Sombrio', 'def', 6, 8, [0, 40], 'Por 4s, um golpe vindo de longe (mais de 5 m) é amortecido e devolvido como uma flecha mais forte.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'answer', t: 4 }]]],
    ['ar78', 'Y · Retribuição', 'atk', 8, 6, [0, 30], 'Flecha que bate mais quanto mais dano você levou nos últimos 5s.', D(0.18, 0.45), [[0.21, 'arRetribution', { dmg: 10, k: 0.5 }]]],

    // ---------- Z · ZUMBI ----------
    ['ar79', 'Z · Flecha Zumbi', 'atk', 7, 5, [0, 30], 'Transforma o alvo em zumbi por 6s: ele bate 30% menos, leva 15% mais, e tudo que ele acertar te cura pela metade.', D(0.16, 0.42), [[0.19, 'arShot', { dmg: 12, zombie: 6, color: GREEN }]]],
    ['ar80', 'Z · Contágio', 'ctl', 8, 8, [0, 40], 'Os zumbis espalham a marca para quem estiver perto (6 m) e ficam zumbis por mais tempo. Sem zumbi, atira uma flecha zumbi.', CA(0.15, 0.45), [[0.15, 'arSpread', { r: 6 }]]],
    ['ar81', 'Z · Marionete', 'ctl', 9, 10, [0, 30], 'Os zumbis largam o golpe e andam até você sem atacar por 1,6s.', CA(0.15, 0.45), [[0.15, 'arPuppet', { t: 1.6 }]]],
    ['ar82', 'Z · Horda', 'atk', 9, 7, [0, 26], 'Três flechas rastejam pelo chão até o alvo, mordem, deixam lento, viram zumbi e te curam.', K(0.15, 0.45), [[0.15, 'arHorde', { n: 3 }]]],
    ['ar83', 'Z · Mãos do Túmulo', 'ctl', 8, 7, [0, 26], 'Mãos saem do chão e prendem o alvo por 1,6s (não pega quem está pulando).', CA(0.15, 0.45), [[0.15, 'arTomb', { root: 1.6 }]]],
    ['ar84', 'Z · Morto-Vivo', 'def', 12, 20, [0, 40], 'Por 4s, você não morre: a vida não cai abaixo de 1.', RI(0.15, 0.45), [[0.12, 'arBuff', { kind: 'undead', t: 4 }]]],

    // ---------- O REI ----------
    ['ar85', 'Rei · Olho Onisciente', 'sup', 55, 40, [0, 40], 'SUPREMO: por 6s você vê todo o futuro: desvia de qualquer golpe (até os pesados) e as flechas grudam no alvo.', RI(0.3, 0.8), [[0.3, 'arBuff', { kind: 'omni', t: 6 }]]],
    ['ar86', 'Rei · Reescrever o Futuro', 'def', 9, 12, [0, 40], 'Por 4s, o próximo golpe que te acertar é apagado do futuro e quem bateu fica atordoado.', CA(0.12, 0.4), [[0.1, 'arBuff', { kind: 'rewrite', t: 4 }]]],
    ['ar87', 'Rei · Volta do Destino', 'def', 10, 18, [0, 40], 'Volta para onde estava 3s atrás, com a vida que tinha (se era mais), e sai de atordoamento.', RI(0.12, 0.4), [[0.1, 'arBuff', { kind: 'rewind', sec: 3 }]]],
    ['ar88', 'Rei · Roubo de Poder', 'ctl', 12, 14, [0, 24], 'Rouba todos os poderes ativos do alvo e 40 de chi, e cura você.', CA(0.25, 0.6), [[0.25, 'arDevour', { chi: 40, heal: 40 }]]],
    ['ar89', 'Rei · Asas de Luz', 'mob', 8, 10, [0, 40], 'Abre asas de luz: sobe e flutua por 5s, leva menos dano de quem está no chão e atira de cima.', RI(0.15, 0.6), [[0.1, 'arBuff', { kind: 'wings', t: 5 }], [0.4, 'arShot', { n: 4, gap: 0.06, dmg: 8 }]], { noLock: true }],
    ['ar90', 'Rei · Ascensão', 'sup', 60, 45, [0, 40], 'SUPREMO: por 8s, partículas sem fim, +1 flecha em todo disparo, +30% de força e mais velocidade.', RI(0.3, 0.8), [[0.3, 'arBuff', { kind: 'ascend', t: 8 }]]],
    ['ar91', 'Rei · Chuva Sagrada', 'sup', 55, 40, [0, 34], 'SUPREMO: 60 flechas caem por 3s numa área grande que segue o alvo.', SK(0.3, 0.8), [[0.3, 'arRain', { n: 60, r: 5, dur: 3, dmg: 8, follow: true }]]],

    // ---------- SUPREMOS COMBINADOS (letras misturadas) ----------
    ['ar92', 'Supremo · Eixo Onisciente', 'sup', 55, 40, [0, 40], 'SUPREMO (V + X): por 3,5s você vê todo o futuro (desvia de tudo) e o arco dispara sozinho um raio do eixo onde o alvo VAI estar a cada 0,35s. Atravessa guarda, muros e reflexo.', RI(0.3, 0.8), [[0.3, 'arAutoBeam', { t: 3.5, every: 0.3, dmg: 15, sight: true }]]],
    ['ar93', 'Supremo · Sentença do Eixo', 'sup', 55, 40, [0, 40], 'SUPREMO (D + X + V): mira o futuro e solta um raio do eixo gigante que bate 90 mais 40% da vida que falta ao alvo. Feito para terminar a luta.', K(0.45, 0.9), [[0.1, 'arBuff', { kind: 'sight', t: 2, n: 99 }], [0.48, 'arExecute', { dmg: 90, k: 0.4 }]]],
    ['ar94', 'Supremo · Julgamento Futuro', 'sup', 55, 40, [0, 40], 'SUPREMO (V + X): seis destinos fixos seguidos no futuro do alvo; cada um vira uma coluna de luz que lança para cima. Correr não adianta.', SK(0.3, 1.2), [[0.3, 'arJudgement', { n: 6, gap: 0.3, delay: 0.7, dmg: 36 }]]],
    ['ar95', 'Supremo · Mil Eixos', 'sup', 55, 40, [0, 22], 'SUPREMO (X + Q): o arco gira e solta 30 raios do eixo em todas as direções, em três voltas (um de cada volta mira o alvo), e fecha com um eixo gigante no futuro dele.', CA(0.25, 1.2), [[0.25, 'arBuff', { kind: 'armor', t: 1.4, val: 0.6 }], [0.3, 'arThousand', { turns: 3, per: 10, dmg: 10, aimDmg: 24, final: 90, len: 22 }]]],
    ['ar96', 'Supremo · Antítese do Destino', 'sup', 55, 40, [0, 40], 'SUPREMO (A + V + Rei): volta 3s no tempo (vida e lugar), troca com o alvo todo o dano dos últimos 5s (até 200) e fecha com um raio do eixo no futuro dele.', RI(0.3, 0.9), [[0.2, 'arBuff', { kind: 'rewind', sec: 3 }], [0.35, 'arAntithesis', { sec: 5, cap: 200 }], [0.6, 'arBeam', { axis: true, dmg: 60, len: 40, w: 0.6, kb: 10, stun: 0.8, color: GOLD }]]],
    ['ar97', 'Supremo · Praga do Rei', 'sup', 55, 40, [0, 34], 'SUPREMO (Z + D): chuva de 40 flechas zumbi com veneno que segue o alvo, mais uma horda de 5 flechas rastejando. Vira zumbi e estoura a dose letal.', SK(0.3, 0.9), [[0.3, 'arPlague', { n: 40, r: 5, dur: 2.6 }]]],
    ['ar98', 'Supremo · Balança do Juízo', 'sup', 55, 40, [0, 40], 'SUPREMO (B + A + X): por 5s metade do dano que você levar volta para quem bateu, o primeiro golpe é devolvido inteiro, e raios do eixo disparam sozinhos no alvo.', CA(0.3, 0.8), [[0.2, 'arBuff', { kind: 'balance', t: 5 }], [0.25, 'arBuff', { kind: 'reverse', t: 5 }], [0.35, 'arAutoBeam', { t: 3, every: 0.35, dmg: 15, name: 'JUÍZO' }]]],
  ];
  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.arqueiro = L.map(([id, n, type, cost, cd, r, d, a, ev, x]) => Object.assign({ id, n, type, cost, cd, r, d, a, ev }, type === 'sup' ? { sup: true } : {}, x || {}));
  // a IA não usa bem esses (dependem de ler a luta)
  for (const m of G.MOVELIST.arqueiro) if (['ar16', 'ar20', 'ar25', 'ar81', 'ar87'].includes(m.id)) m.aiSkip = true;
})();
