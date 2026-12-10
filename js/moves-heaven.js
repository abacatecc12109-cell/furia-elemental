// 50 GOLPES DO CÉU (stand branco que acelera o tempo) + combo básico
// Três fases do mesmo stand: Serpente Branca (discos de memória e ácido), Lua Invertida (gravidade do avesso)
// e Céu (aceleração do tempo: facas que ganham velocidade, imagens residuais, investidas invisíveis e o reinício do universo).
(function () {
  const S = 'hStance';
  const call = (t1, t2) => [[0, S], [0.1, 'tCall', 'out'], [t1, 'tCall'], [t2, S, 'sine']];
  const point = (t1, t2) => [[0, S], [0.1, 'hFinger', 'snap'], [t1, 'hFinger'], [t2, S, 'sine']];
  const raise = (t1, t2) => [[0, S], [0.15, 'hRaise', 'io'], [t1, 'hRaise'], [t2, S, 'sine']];
  const toss = (t1, t2) => [[0, S], [0.08, 'eThrowWind', 'out'], [0.16, 'eThrow', 'snap'], [t1, 'eThrow'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  // combo básico: soco, soco e coice do stand
  G.BASICLIST.heaven = [
    { id: 'hb1', n: 'Soco Celeste', a: [[0, S], [0.06, 'hFinger', 'snap'], [0.28, S, 'sine']], ev: [[0.02, 'hvPunch', { reach: 1.9, dmg: 16, kb: 2, t: 0.09, after: 0.18 }]] },
    { id: 'hb2', n: 'Ponteiro dos Minutos', a: [[0, 'hFinger'], [0.08, '~hFinger', 'snap'], [0.3, S, 'sine']], ev: [[0.02, 'hvPunch', { reach: 1.9, dmg: 18, kb: 3, chop: true, t: 0.09, after: 0.18 }]] },
    { id: 'hb3', n: 'Coice do Centauro', a: [[0, '~hFinger'], [0.12, 'tCall', 'out'], [0.24, 'hFinger', 'snap'], [0.5, S, 'sine']], ev: [[0.04, 'hvPunch', { reach: 2.0, dmg: 22, kb: 14, up: 3, kick: true, t: 0.16, after: 0.24 }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.heaven = [
    // ---------- ataques do stand ----------
    { id: 'h01', n: 'Soco Celeste', type: 'atk', cost: 7, cd: 1.4, r: [0, 3.2], d: 'O stand aparece num instante e acerta um soco pesado.',
      a: point(0.3, 0.5), ev: [[0.02, 'hvPunch', { dmg: 36, kb: 9, up: 2, heavy: true, t: 0.1 }]] },
    { id: 'h02', n: 'Rajada Acelerada', type: 'atk', cost: 13, cd: 5, r: [0, 3.2], d: 'Uma rajada de socos tão rápida que vira um borrão, e um soco final que arremessa.',
      a: call(1.0, 1.2), ev: [[0.05, 'hvRush', { dur: 1.1, dmg: 4, fin: 31 }]] },
    { id: 'h03', n: 'Faca Acelerada', type: 'atk', cost: 6, cd: 1.6, r: [3, 24], d: 'Arremessa uma faca que sai devagar e vai ganhando velocidade até ficar impossível de ver.',
      a: toss(0.3, 0.5), ev: [[0.12, 'hvKnife', { n: 1, dmg: 22, kb: 3 }]] },
    { id: 'h04', n: 'Leque de Facas', type: 'atk', cost: 10, cd: 3.5, r: [2, 18], d: 'Cinco facas abertas em leque; todas aceleram no ar.',
      a: toss(0.35, 0.55), ev: [[0.12, 'hvKnife', { n: 5, spread: 0.16, dmg: 13, kb: 2 }]] },
    { id: 'h05', n: 'Investida Relâmpago', type: 'atk', cost: 9, cd: 3, r: [2, 11], d: 'Corre tão rápido que atravessa o adversário e aparece do outro lado, cortando no caminho.',
      a: [[0, S], [0.06, 'dashDive', 'snap'], [0.3, S, 'sine']], ev: [[0.04, 'hvBlitz', { n: 1, dmg: 26, kb: 5, up: 1, past: 2 }]] },
    { id: 'h06', n: 'Pisoteio do Centauro', type: 'atk', cost: 14, cd: 6, r: [0, 10], d: 'O stand galopa em linha reta como um centauro e pisoteia todos no caminho.',
      a: point(0.7, 0.9), ev: [[0.05, 'hvHorse', { len: 10, dmg: 36, kb: 12, up: 6 }]] },
    { id: 'h07', n: 'Ponteiros Cruzados', type: 'atk', cost: 9, cd: 2.5, r: [0, 3], d: 'Dois cortes de mão em faca, como os ponteiros do relógio se cruzando.',
      a: point(0.4, 0.6), ev: [[0.02, 'hvPunch', { n: 2, chop: true, dmg: 26, dmg2: 12, kb: 7, up: 2, gap: 0.12 }]] },
    { id: 'h08', n: 'Disco de Ordem', type: 'ctl', cost: 14, cd: 10, r: [2, 16], d: 'Serpente Branca: um disco com uma ordem gravada. Se acertar, o adversário obedece — anda até você e fica parado, de guarda aberta, com o tempo desacelerado.',
      a: [[0, 'hStance'], [0.08, 'eThrowWind', 'out'], [0.16, 'eThrow', 'snap'], [0.4, 'eThrow'], [0.6, 'hStance', 'sine']], ev: [[0.12, 'hvDisc', { kind: 'command', dmg: 8, home: 1.6, hold: 1.2, decel: 0.5, decelT: 2.2 }]] },
    { id: 'h09', n: 'Imagens Residuais', type: 'atk', cost: 12, cd: 4.5, r: [0, 9], d: 'Você se move tão rápido que quatro imagens suas cercam o adversário e golpeiam ao mesmo tempo.',
      a: call(0.6, 0.8), ev: [[0.05, 'hvAfter', { n: 4, dmg: 11, finKb: 9, up: 3 }]] },
    { id: 'h10', n: 'Chuva de Facas', type: 'atk', cost: 12, cd: 5, r: [2, 18], d: 'Facas despencam do céu em volta do adversário, cada vez mais rápidas.',
      a: raise(0.5, 0.7), ev: [[0.15, 'hvRain', { n: 14, dmg: 8 }]] },
    { id: 'h11', n: 'Relógio de Facas', type: 'atk', cost: 13, cd: 6, r: [0, 16], d: 'Oito facas param em círculo em volta do adversário, como as horas de um relógio, e fecham juntas.',
      a: point(0.6, 0.8), ev: [[0.1, 'hvKnifeRing', { n: 8, dmg: 10 }]] },
    { id: 'h12', n: 'Escada em Espiral', type: 'atk', cost: 13, cd: 7, r: [0, 3.2], d: 'Facas giram subindo em espiral em volta de você, cortando quem chegar perto, e explodem para fora no fim.',
      a: raise(1.4, 1.6), ev: [[0.1, 'hvSpiral', { r: 2.3, dur: 1.6, dmg: 6, fin: 22 }]] },
    { id: 'h13', n: 'Ponteiro dos Segundos', type: 'atk', cost: 11, cd: 3.5, r: [0, 3.2], d: 'O stand gira como o ponteiro dos segundos e corta tudo em volta.',
      a: call(0.5, 0.7), ev: [[0.05, 'hvSweep', { r: 3.2, dmg: 31, kb: 9, up: 3 }]] },
    { id: 'h14', n: 'Ponteiro das Horas', type: 'atk', cost: 12, cd: 4.5, r: [0, 3], d: 'Um golpe de cima para baixo que crava o adversário no chão e racha o mostrador.',
      a: call(0.5, 0.7), ev: [[0.02, 'hvPunch', { pose: 'eSlam', wind: 'eHammerUp', dmg: 43, kb: 4, up: 8, heavy: true, t: 0.2, crack: true }]] },
    { id: 'h15', n: 'Disco Roubado', type: 'atk', cost: 16, cd: 9, r: [2, 16], d: 'Serpente Branca: o disco arranca o poder do adversário (golpes dele em recarga) e você usa um golpe do próprio elemento dele contra ele.',
      a: [[0, 'hStance'], [0.08, 'eThrowWind', 'out'], [0.16, 'eThrow', 'snap'], [0.4, 'eThrow'], [0.6, 'hStance', 'sine']], ev: [[0.12, 'hvDisc', { kind: 'steal', dmg: 14, home: 1.5, t: 3 }]] },
    { id: 'h16', n: 'Zigue-Zague', type: 'atk', cost: 13, cd: 5.5, r: [2, 11], d: 'Três passes em zigue-zague através do adversário (na campanha, um em cada inimigo próximo).',
      a: [[0, S], [0.06, 'dashDive', 'snap'], [0.45, S, 'sine']], ev: [[0.04, 'hvBlitz', { n: 3, dmg: 14, kb: 2, zig: true, cycle: true, gap: 0.14, past: 1.6 }]] },
    { id: 'h17', n: 'Queda para o Céu', type: 'atk', cost: 13, cd: 5.5, r: [0, 12], d: 'Lua Invertida: a gravidade do adversário vira — ele cai para cima, depois despenca do avesso e continua perdendo vida.',
      a: [[0, 'hStance'], [0.15, 'hRaise', 'io'], [0.6, 'hRaise'], [0.8, 'hStance', 'sine']], ev: [[0.1, 'hvFlip', { dmg1: 12, dmg: 34, dot: { t: 3, dps: 8 } }]] },
    { id: 'h18', n: 'Poço Gravitacional', type: 'atk', cost: 14, cd: 7, r: [0, 14], d: 'Lua Invertida: um ponto de gravidade nasce no adversário, puxa todos para dentro por quase 2s e implode, desacelerando quem estiver no centro.',
      a: [[0, 'hStance'], [0.1, 'hFinger', 'snap'], [0.7, 'hFinger'], [0.9, 'hStance', 'sine']], ev: [[0.1, 'hvWell', { r: 5, dur: 1.8, dmg: 38, pull: 9, decel: 0.5 }]] },
    { id: 'h19', n: 'Meteoro Acelerado', type: 'atk', cost: 14, cd: 6, r: [2, 12], d: 'Você salta e o stand despenca do céu em cima do adversário, rachando o chão.',
      a: [[0, S], [0.1, 'aLeap', 'out'], [0.6, 'hRaise'], [0.9, S, 'sine']], ev: [[0.05, 'hvDrop', { dmg: 48, R: 2.8 }]] },
    { id: 'h20', n: 'Toque do Avesso', type: 'atk', cost: 11, cd: 5, r: [0, 2.8], d: 'Um toque da Lua Invertida: o adversário fica do avesso e perde vida por 4s.',
      a: point(0.4, 0.6), ev: [[0.02, 'hvPunch', { pose: 'aPalmR', dmg: 17, kb: 3, t: 0.12, dot: { t: 4, dps: 9 } }]] },
    { id: 'h21', n: 'Sol do Meio-dia', type: 'atk', cost: 12, cd: 7, r: [0, 9], d: 'O dia passa num instante e o sol do meio-dia explode: ofusca quem estiver perto e queima quem estiver colado.',
      a: raise(0.4, 0.6), ev: [[0.15, 'hvSun', { t: 2.2, dmg: 22, dR: 4 }]] },
    { id: 'h22', n: 'Soco Desacelerador', type: 'atk', cost: 13, cd: 5, r: [0, 3.2], d: 'Um soco que atravessa o corpo e arrasta o tempo dele: o adversário fica 70% mais lento em tudo por 2,5s.',
      a: [[0, 'hStance'], [0.1, 'hFinger', 'snap'], [0.45, 'hFinger'], [0.65, 'hStance', 'sine']], ev: [[0.02, 'hvPunch', { dmg: 36, kb: 6, up: 1, heavy: true, pierce: true, t: 0.16, decel: 0.7, decelT: 2.5 }]] },
    { id: 'h23', n: 'Onda de Desaceleração', type: 'atk', cost: 12, cd: 6, r: [0, 9], d: 'Um anel de tempo se espalha, empurra todos e deixa o tempo deles 55% mais lento por 2,5s.',
      a: [[0, 'hStance'], [0.15, 'hRaise', 'io'], [0.4, 'hRaise'], [0.6, 'hStance', 'sine']], ev: [[0.15, 'hvWave', { R: 9, dmg: 18, kb: 9, up: 2, decel: 0.55, decelT: 2.5 }]] },
    { id: 'h24', n: 'Ponteiro Arremessado', type: 'atk', cost: 13, cd: 5, r: [3, 26], d: 'Uma faca dourada enorme que acelera sem limite e atravessa tudo.',
      a: toss(0.4, 0.6), ev: [[0.15, 'hvKnife', { n: 1, dmg: 43, kb: 9, up: 2, size: 2.2, gold: true, pierce: true, accel: 4, heavy: true, vmax: 90 }]] },

    // ---------- controle ----------
    { id: 'h25', n: 'Disco da Memória', type: 'ctl', cost: 14, cd: 9, r: [2, 16], d: 'Serpente Branca: um disco que, se acertar, rouba memórias — vários golpes do adversário entram em recarga por 4s e ele perde chi.',
      a: toss(0.35, 0.55), ev: [[0.12, 'hvDisc', { kind: 'memory', t: 4, dmg: 10, home: 1.4 }]] },
    { id: 'h26', n: 'Disco do Poder', type: 'ctl', cost: 20, cd: 16, r: [2, 14], d: 'Serpente Branca: um disco dourado que, se acertar, rouba o poder inteiro — TODOS os golpes do adversário ficam travados por 3s.',
      a: toss(0.4, 0.6), ev: [[0.12, 'hvDisc', { kind: 'stand', t: 3, dmg: 8, home: 1.2, spd: 18 }]] },
    { id: 'h27', n: 'Gravidade Invertida', type: 'ctl', cost: 11, cd: 6, r: [0, 6], d: 'Lua Invertida: a gravidade vira em volta de você e arremessa todos para longe e para cima.',
      a: raise(0.5, 0.7), ev: [[0.12, 'hvGrav', { R: 6, dmg: 12, kb: 12, up: 9, stand: true }]] },
    { id: 'h28', n: 'Queda Lateral', type: 'ctl', cost: 13, cd: 7, r: [0, 9], d: 'Lua Invertida: a gravidade aponta para o lado e todos em volta despencam na horizontal. Quem bater na borda da arena é esmagado.',
      a: [[0, 'hStance'], [0.1, 'hFinger', 'snap'], [0.5, 'hFinger'], [0.7, 'hStance', 'sine']], ev: [[0.1, 'hvSide', { R: 9, dmg: 20, kb: 24, wall: 24 }]] },
    { id: 'h29', n: 'Tempo Arrastado', type: 'ctl', cost: 14, cd: 11, r: [0, 10], d: 'O tempo de todos em até 10m passa a se arrastar: ficam 60% mais lentos em tudo (andar, golpes, recargas, projéteis) por 3s.',
      a: [[0, 'hStance'], [0.15, 'hRaise', 'io'], [0.4, 'hRaise'], [0.6, 'hStance', 'sine']], ev: [[0.1, 'hvDecel', { R: 10, val: 0.6, t: 3, dmg: 6, stand: true }]] },
    { id: 'h30', n: 'Âncora da Gravidade', type: 'ctl', cost: 10, cd: 7, r: [0, 12], d: 'A gravidade prende os pés do adversário no chão por 1,6s.',
      a: point(0.4, 0.6), ev: [[0.1, 'hvRoot', { t: 1.6, dmg: 8 }]] },
    { id: 'h31', n: 'Noite Instantânea', type: 'ctl', cost: 10, cd: 9, r: [0, 10], d: 'A noite cai num piscar: todos perto de você ficam cegos e erram os golpes por 3s.',
      a: raise(0.4, 0.6), ev: [[0.12, 'hvSun', { night: true, t: 3, R: 10 }]] },
    { id: 'h32', n: 'Ácido da Serpente', type: 'ctl', cost: 11, cd: 7, r: [0, 12], d: 'Serpente Branca: uma névoa ácida em volta do adversário que derrete e deixa lento quem fica nela.',
      a: point(0.5, 0.7), ev: [[0.12, 'hvMelt', { r: 2.4, dur: 3, dmg: 5 }]] },

    // ---------- defesa ----------
    { id: 'h33', n: 'Esquiva Acelerada', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'Por 5s, os próximos 2 golpes fortes nunca chegam: você já está nas costas de quem atacou.',
      a: call(0.3, 0.5), ev: [[0.05, 'hvDodge', { n: 2, t: 5 }]] },
    { id: 'h34', n: 'Guarda Celeste', type: 'def', cost: 9, cd: 9, r: [0, 40], d: 'O stand cruza os braços na sua frente: você recebe 55% menos dano por 3s.',
      a: call(0.4, 0.6), ev: [[0.05, 'hvPose', { at: 'side', dur: 1.2, pose: 'eCrossGuard', lift: 0.15 }], [0.1, 'buff', { kind: 'armor', t: 3, val: 0.55 }]] },
    { id: 'h35', n: 'Dias Passando', type: 'def', cost: 12, cd: 14, r: [0, 40], d: 'Dias passam no seu corpo em segundos: recupera 90 de vida ao longo de 5s.',
      a: raise(0.5, 0.7), ev: [[0.1, 'hvRegen', { hp: 90, t: 5 }]] },
    { id: 'h36', n: 'Contra-ataque Acelerado', type: 'def', cost: 11, cd: 9, r: [0, 40], d: 'Por 4s, o próximo golpe forte erra: você aparece nas costas do atacante e o stand revida com força.',
      a: call(0.3, 0.5), ev: [[0.05, 'hvDodge', { n: 1, t: 4, cdmg: 40 }]] },
    { id: 'h37', n: 'Repulsão Lunar', type: 'def', cost: 12, cd: 12, r: [0, 40], d: 'Lua Invertida: por 4s a gravidade em volta de você repele — projéteis voltam contra quem lançou e quem encosta é arremessado.',
      a: [[0, 'hStance'], [0.15, 'hRaise', 'io'], [0.4, 'hRaise'], [0.6, 'hStance', 'sine']], ev: [[0.1, 'hvRepel', { t: 4, dmg: 12 }]] },
    { id: 'h38', n: 'Memória Reescrita', type: 'def', cost: 10, cd: 12, r: [0, 40], d: 'Reescreve a própria memória: tira lentidão, prisão, cegueira e dano contínuo e cura 40.',
      a: raise(0.4, 0.6), ev: [[0.1, 'hvCleanse', { hp: 40 }]] },

    // ---------- movimento ----------
    { id: 'h39', n: 'Passo Acelerado', type: 'mob', cost: 4, cd: 1.6, r: [3, 20], d: 'Avança 7m num piscar de olhos, sem ser tocado.',
      a: [[0, 'dashDive'], [0.2, S, 'sine']], ev: [[0.02, 'hvBlink', { to: 'fwd', d: 7 }]] },
    { id: 'h40', n: 'Recuo Instantâneo', type: 'mob', cost: 4, cd: 1.8, r: [0, 6], d: 'Some e reaparece 6m para trás.',
      a: [[0, 'dodge'], [0.2, S, 'sine']], ev: [[0.02, 'hvBlink', { to: 'back', d: 6 }]] },
    { id: 'h41', n: 'Atrás de Você', type: 'mob', cost: 8, cd: 4.5, r: [1, 14], d: 'Aparece nas costas do adversário e o stand já soca.',
      a: [[0, 'dashDive'], [0.15, 'hFinger', 'snap'], [0.45, S, 'sine']], ev: [[0.02, 'hvBlink', { to: 'behind', d: 1.4, hit: { dmg: 20, kb: 8, up: 2 } }]] },
    { id: 'h42', n: 'Salto Lunar', type: 'mob', cost: 5, cd: 3, r: [0, 40], d: 'A gravidade fica leve: um salto altíssimo que flutua no ar.',
      a: [[0, 'aCrouch'], [0.1, 'aLeap', 'out'], [0.5, S, 'sine']], ev: [[0.08, 'leap', { vy: 13, fwd: 4, float: 0.6 }]] },
    { id: 'h43', n: 'Ilusão da Serpente', type: 'mob', cost: 9, cd: 9, r: [0, 40], d: 'Serpente Branca: uma alucinação sua fica no lugar e você corre 5m para o lado. Por 3s o adversário mira na ilusão.',
      a: [[0, 'dashSide'], [0.25, 'hStance', 'sine']], ev: [[0.02, 'hvIllusion', { t: 3, d: 5 }]] },
    { id: 'h44', n: 'Passo Lateral', type: 'mob', cost: 4, cd: 1.6, r: [0, 10], d: 'Aparece 4,5m para o lado, saindo da linha do ataque.',
      a: [[0, 'dashSide'], [0.2, S, 'sine']], ev: [[0.02, 'hvBlink', { to: 'side', d: 4.5 }]] },

    // ---------- supremas ----------
    { id: 'h45', n: 'Lua Invertida', type: 'sup', sup: true, cost: 60, cd: 20, r: [0, 14], d: 'SUPREMA: a gravidade se inverte — todos em até 14m sobem, despencam do avesso no chão e continuam perdendo vida por 4s.',
      a: raise(1.2, 1.5), sa: true, ev: [[0.15, 'hvMoon', { R: 14, dmg: 36, dps: 10 }]] },
    { id: 'h46', n: 'Céu Acelerado', type: 'sup', sup: true, cost: 65, cd: 24, r: [0, 40], d: 'SUPREMA: o tempo acelera de verdade por 8s — você e o stand ficam 75% mais rápidos (golpes, recargas e movimento) e o resto do mundo anda a metade da velocidade.',
      a: raise(1.0, 1.3), sa: true, ev: [[0.15, 'hvAccel', { t: 8, self: 1.75, other: 0.5, big: true }]] },
    { id: 'h47', n: 'Reinício do Universo', type: 'sup', sup: true, cost: 75, cd: 26, r: [0, 40], d: 'SUPREMA: o tempo chega ao fim e o universo recomeça — todos os inimigos levam dano pesado e perdem chi; você se cura, se limpa e só você lembra: seus outros golpes voltam prontos.',
      a: raise(1.6, 2.0), sa: true, ev: [[0.15, 'hvReset', { dmg: 55, heal: 110, drain: 40, self: 'h47' }]] },
    { id: 'h48', n: 'Mil Facas', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 30], d: 'SUPREMA: três relógios de facas fecham em volta de cada inimigo e depois uma chuva de facas douradas cai do céu.',
      a: raise(1.4, 1.7), sa: true, ev: [[0.15, 'hvThousand', { waves: 3, n: 10, dmg: 6 }]] },
    { id: 'h49', n: 'Fim dos Tempos', type: 'sup', sup: true, cost: 70, cd: 22, r: [0, 14], d: 'SUPREMA: você corre entre os inimigos 8 vezes, rápido demais para ser visto, e termina com uma explosão de velocidade.',
      a: [[0, S], [0.1, 'dashDive', 'snap'], [1.3, 'dashDive'], [1.6, 'hFinger', 'snap'], [1.9, S, 'sine']], sa: true, ev: [[0.08, 'hvEnd', { n: 8, dmg: 11, fin: 34 }]] },

    // ---------- extra ----------
    { id: 'h50', n: 'Presença do Céu', type: 'def', cost: 10, cd: 14, r: [0, 40], d: 'O stand se ergue atrás de você com os braços abertos: seus golpes causam +25% de dano por 6s.',
      a: raise(0.6, 0.85), ev: [[0.1, 'hvPose', { at: 'back', dur: 1.2, pose: 'aArmsOut', gold: true }], [0.3, 'buff', { kind: 'power', t: 6, val: 0.25 }]] },
  ];
  G.MOVELIST.heaven.sort((a, b) => a.id.localeCompare(b.id));
})();
