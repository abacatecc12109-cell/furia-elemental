// 50 GOLPES DO PAPEL (stand de origami) + combo básico.
// Só ataca com o stand ligado (Shift direito). O usuário comanda com o braço esquerdo: o direito virou o stand.
// Todo golpe vira um clipe denso (>= 81 quadros a 22 por segundo) com antecipação, passagem do ponto e um
// fechamento próprio do papel (ajeita a aba do chapéu, sacode as folhas do casaco, o stand se curva) que pode
// ser cancelado logo depois do último efeito.
(function () {
  const S = 'paStance';
  const PO = G.POSE;
  // ---------- poses do usuário (braço esquerdo comanda) ----------
  PO.paPoint = { hips: [0, 0.4, 0], spine: [0.05, -0.12], chest: [0, -0.32, 0], head: [-0.05, 0.3, 0], legL: [-0.25, 0, 0.18], shinL: [0.25], legR: [0.2, 0, -0.15], shinR: [0.18], armL: [-1.55, 0, 0.05], foreL: [0], handL: [0.1], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paPull = { hips: [0, 0.25, 0], spine: [0.1], chest: [0.05, 0.2, 0], head: [-0.05, -0.1, 0], legL: [-0.3, 0, 0.22], shinL: [0.4], legR: [0.25, 0, -0.18], shinR: [0.35], armL: [-0.7, 0, 0.5], foreL: [-1.9], handL: [0.5], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paRaise = { hips: [0, 0.15, 0], spine: [-0.12], chest: [-0.15, 0.1, 0], head: [-0.35, 0, 0], legL: [-0.15, 0, 0.18], shinL: [0.2], legR: [0.12, 0, -0.16], shinR: [0.15], armL: [-2.9, 0, 0.25], foreL: [-0.2], handL: [-0.3], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paSweep = { hips: [0, -0.35, 0], spine: [0.08, 0.2], chest: [0, 0.45, 0], head: [-0.05, -0.4, 0], legL: [-0.35, 0, 0.28], shinL: [0.45], legR: [0.3, 0, -0.25], shinR: [0.35], armL: [-1.45, 0, -0.55], foreL: [-0.1], handL: [0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paSweepEnd = { hips: [0, 0.55, 0], spine: [0.08, -0.15], chest: [0, -0.5, 0], head: [-0.05, 0.4, 0], legL: [-0.35, 0, 0.28], shinL: [0.45], legR: [0.3, 0, -0.25], shinR: [0.35], armL: [-1.35, 0, 1.2], foreL: [-0.1], handL: [-0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paGuard = { root: [0, -0.08, 0], hips: [0, 0.2, 0], spine: [0.18], chest: [0.08, -0.1, 0], head: [-0.15, 0, 0], legL: [-0.45, 0, 0.3], shinL: [0.65], legR: [0.25, 0, -0.3], shinR: [0.55], armL: [-1.25, 0, -0.65], foreL: [-1.8], handL: [0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paKneel = { root: [0, -0.42, 0], hips: [0, 0.1, 0], spine: [0.42], chest: [0.2], head: [0.15], legL: [-1.45, 0, 0.2], shinL: [1.55], legR: [0.25, 0, -0.2], shinR: [2.1], armL: [-0.75, 0, 0.3], foreL: [-0.2], handL: [1.0], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paCrouch = { root: [0, -0.22, 0], hips: [0, 0.2, 0], spine: [0.3], chest: [0.15, -0.1, 0], head: [-0.15], legL: [-0.75, 0, 0.3], shinL: [1.1], legR: [0.15, 0, -0.3], shinR: [0.9], armL: [-0.3, 0, 0.9], foreL: [-0.6], handL: [0.4], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paHat = { hips: [0, 0.2, 0], spine: [0.02], chest: [-0.02, -0.12, 0], head: [0.18, -0.15, 0], legL: [-0.15, 0, 0.15], shinL: [0.22], legR: [0.18, 0, -0.14], shinR: [0.2], armL: [-2.2, 0, -0.2], foreL: [-1.6], handL: [0.4], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paHatUp = { hips: [0, 0.2, 0], spine: [-0.04], chest: [-0.06, -0.12, 0], head: [-0.12, -0.15, 0], legL: [-0.15, 0, 0.15], shinL: [0.22], legR: [0.18, 0, -0.14], shinR: [0.2], armL: [-2.4, 0, -0.1], foreL: [-1.5], handL: [-0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paBrush = { hips: [0, 0.15, 0], spine: [0.15], chest: [0.1, -0.35, 0], head: [0.3, -0.35, 0], legL: [-0.15, 0, 0.15], shinL: [0.22], legR: [0.18, 0, -0.14], shinR: [0.2], armL: [-0.9, 0, -0.7], foreL: [-1.2], handL: [0.3], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paBrush2 = { hips: [0, 0.15, 0], spine: [0.12], chest: [0.08, -0.25, 0], head: [0.25, -0.3, 0], legL: [-0.15, 0, 0.15], shinL: [0.22], legR: [0.18, 0, -0.14], shinR: [0.2], armL: [-0.6, 0, -0.95], foreL: [-0.7], handL: [-0.3], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paBow = { hips: [0, 0.2, 0], spine: [0.38], chest: [0.15, -0.1, 0], head: [0.3, 0, 0], legL: [-0.1, 0, 0.12], shinL: [0.15], legR: [0.12, 0, -0.12], shinR: [0.12], armL: [0.1, 0, 0.15], foreL: [-1.6], handL: [0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paOpen = { hips: [0, 0.1, 0], spine: [-0.15], chest: [-0.2, 0, 0], head: [-0.25, 0, 0], legL: [-0.3, 0, 0.3], shinL: [0.3], legR: [0.3, 0, -0.3], shinR: [0.3], armL: [-0.4, 0, 1.45], foreL: [-0.1], handL: [-0.2], armR: [-0.4, 0, -1.45], foreR: [-0.1] };
  PO.paTwirl = { hips: [0, 1.2, 0], spine: [0.05], chest: [0, 0.5, 0], head: [-0.1, -0.6, 0], legL: [-0.2, 0, 0.2], shinL: [0.2], legR: [0.2, 0, -0.2], shinR: [0.2], armL: [-1.0, 0, 1.4], foreL: [-0.3], armR: [0, 0, -0.2], foreR: [-0.3] };
  PO.paSurf = { root: [0, -0.05, 0], hips: [0, 0.9, 0], spine: [0.2, 0], chest: [0.05, -0.75, 0], head: [-0.1, 0.8, 0], legL: [-0.4, 0, 0.3], shinL: [0.6], footL: [0.2], legR: [0.35, 0, -0.35], shinR: [0.55], footR: [0.2], armL: [-0.6, 0, 1.2], foreL: [-0.3], armR: [-0.3, 0, -1.0], foreR: [-0.3] };
  PO.paBurstA = { root: [0, -0.15, 0], hips: [0, 0, 0], spine: [0.35], chest: [0.25], head: [0.3], legL: [-0.6, 0, 0.2], shinL: [0.9], legR: [0.3, 0, -0.2], shinR: [0.8], armL: [-0.4, 0, -0.9], foreL: [-1.9], handL: [0.5], armR: [-0.4, 0, 0.9], foreR: [-1.9] };
  PO.paBurstB = { root: [0, 0.05, 0], spine: [-0.25], chest: [-0.2], head: [-0.4], legL: [-0.1, 0, 0.45], shinL: [0.1], legR: [0.1, 0, -0.45], shinR: [0.1], armL: [-1.0, 0, 1.7], foreL: [0], handL: [-0.4], armR: [-1.0, 0, -1.7], foreR: [0], handR: [-0.4] };
  PO.paUpper = { hips: [0, -0.3, 0], spine: [-0.2], chest: [-0.25, -0.3, 0], head: [-0.3, 0.2, 0], legL: [-0.6, 0, 0.2], shinL: [0.5], legR: [0.5, 0, -0.2], shinR: [0.3], footR: [0.4], armL: [-2.8, 0, 0.3], foreL: [-0.3], handL: [-0.2], armR: [0, 0, -0.2], foreR: [-0.3] };
  // stand (no próprio boneco do stand)
  PO.psCut = { spine: [0.1, 0.4], chest: [0.05, 0.5, 0], head: [-0.1, -0.5, 0], armR: [-1.4, 0, -1.3], foreR: [-0.1], handR: [0, 0, 0.3], armL: [-0.5, 0, 0.6], foreL: [-1.2], legL: [-0.4, 0, 0.1], shinL: [0.6], legR: [0.1, 0, -0.1], shinR: [0.4] };
  PO.psCutEnd = { spine: [0.1, -0.4], chest: [0.05, -0.6, 0], head: [-0.1, 0.5, 0], armR: [-1.4, 0, 0.6], foreR: [-0.1], handR: [0, 0, -0.3], armL: [-0.5, 0, 0.6], foreL: [-1.2], legL: [-0.4, 0, 0.1], shinL: [0.6], legR: [0.1, 0, -0.1], shinR: [0.4] };
  PO.psThrust = { spine: [0.15, -0.3], chest: [0.1, -0.4, 0], head: [-0.15, 0.35, 0], armR: [-1.58, 0, 0], foreR: [0], handR: [0], armL: [0.3, 0, 0.4], foreL: [-1.4], legL: [-0.6, 0, 0.1], shinL: [0.4], legR: [0.3, 0, -0.1], shinR: [0.2] };
  PO.psWind = { spine: [-0.1, 0.4], chest: [-0.1, 0.5, 0], head: [-0.1, -0.5, 0], armR: [0.4, 0, -0.6], foreR: [-1.8], armL: [-1.2, 0, 0.4], foreL: [-1.5], legL: [-0.3, 0, 0.1], shinL: [0.5], legR: [0.2, 0, -0.1], shinR: [0.4] };
  PO.psSmash = { spine: [0.5], chest: [0.3], head: [0.2], armR: [-1.2, 0, -0.1], foreR: [-0.2], armL: [-1.2, 0, 0.1], foreL: [-0.2], legL: [-0.5, 0, 0.1], shinL: [0.7], legR: [0.2, 0, -0.1], shinR: [0.5] };
  PO.psLift = { spine: [-0.2], chest: [-0.2], head: [-0.3], armR: [-2.9, 0, -0.2], foreR: [-0.3], armL: [-2.9, 0, 0.2], foreL: [-0.3], legL: [-0.3, 0, 0.1], shinL: [0.5], legR: [0.1, 0, -0.1], shinR: [0.3] };
  PO.psOpen = { spine: [-0.1], chest: [-0.15], head: [-0.2], armR: [-0.3, 0, -1.5], foreR: [-0.1], armL: [-0.3, 0, 1.5], foreL: [-0.1], legL: [-0.4, 0, 0.3], shinL: [0.6], legR: [0.2, 0, -0.3], shinR: [0.5] };
  PO.psHug = { spine: [0.3], chest: [0.2], head: [0.1], armR: [-1.3, 0, -0.1], foreR: [-1.3], handR: [-0.4], armL: [-1.3, 0, 0.1], foreL: [-1.3], handL: [-0.4], legL: [-0.5, 0, 0.1], shinL: [0.6], legR: [0.2, 0, -0.1], shinR: [0.5] };
  PO.psTear = { spine: [-0.1, 0.3], chest: [-0.1, 0.4, 0], head: [-0.2, -0.3, 0], armR: [-0.8, 0, -1.6], foreR: [-0.4], armL: [-1.6, 0, -0.3], foreL: [-0.3], handL: [-0.4], legL: [-0.3, 0, 0.1], shinL: [0.5], legR: [0.1, 0, -0.1], shinR: [0.4] };
  PO.psBow = { spine: [0.45], chest: [0.2], head: [0.35], armR: [-0.2, 0, -0.3], foreR: [-1.4], armL: [-0.2, 0, 0.3], foreL: [-1.4], legL: [-0.2, 0, 0.1], shinL: [0.4], legR: [0.1, 0, -0.1], shinR: [0.3] };

  const call = (t1, t2) => [[0, S], [0.14, 'paPull', 'out'], [0.34, 'paCall', 'back'], [t1, 'paCall'], [t2, S, 'sine']];
  const point = (t1, t2) => [[0, S], [0.12, 'paPull', 'out'], [0.3, 'paPoint', 'snap'], [t1, 'paPoint'], [t2, S, 'sine']];
  const raise = (t1, t2) => [[0, S], [0.16, 'paCrouch', 'out'], [0.4, 'paRaise', 'back'], [t1, 'paRaise'], [t2, S, 'sine']];
  const guard = (t1, t2) => [[0, S], [0.12, 'paPull', 'out'], [0.3, 'paGuard', 'snap'], [t1, 'paGuard'], [t2, S, 'sine']];
  const kneel = (t1, t2) => [[0, S], [0.15, 'paCrouch', 'out'], [0.38, 'paKneel', 'snap'], [t1, 'paKneel'], [t2, S, 'sine']];
  const sweep = (t1, t2) => [[0, S], [0.16, 'paSweep', 'out'], [0.36, 'paSweepEnd', 'snap'], [t1, 'paSweepEnd'], [t2, S, 'sine']];
  const open = (t1, t2) => [[0, S], [0.16, 'paCrouch', 'out'], [0.38, 'paOpen', 'back'], [t1, 'paOpen'], [t2, S, 'sine']];

  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.papel = [
    { id: 'pab1', n: 'Tapa de Papel', a: [[0, S], [0.06, 'paPoint', 'snap'], [0.32, S, 'sine']], ev: [[0.03, 'paStrike', { reach: 1.9, dmg: 15, kb: 2, pose: 'psCutEnd', wind: 'psCut', t: 0.1 }]] },
    { id: 'pab2', n: 'Corte Cruzado', a: [[0, 'paPoint'], [0.08, 'paSweepEnd', 'snap'], [0.34, S, 'sine']], ev: [[0.03, 'paStrike', { reach: 1.9, dmg: 17, kb: 3, pose: 'psCut', wind: 'psCutEnd', t: 0.1 }]] },
    { id: 'pab3', n: 'Folha que Cai', a: [[0, 'paSweepEnd'], [0.12, 'paRaise', 'out'], [0.26, 'paPoint', 'snap'], [0.56, S, 'sine']], ev: [[0.05, 'paStrike', { reach: 2.0, dmg: 22, kb: 11, up: 3, pose: 'psSmash', wind: 'psLift', t: 0.2, heavy: true }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.papel = [
    // ---------- descritos pelo usuário ----------
    { id: 'pa01', n: 'Revoada de Origami', type: 'atk', cost: 14, cd: 4, r: [2, 16], d: 'O stand arranca uma parte de si: cada folha se dobra na sua frente (folha, triângulo, triângulo menor, tsuru) e voa até o adversário.',
      a: call(1.5, 1.8), ev: [[0.05, 'paSwarm', { n: 6, bone: 'foreL', foldT: 1.1, dmg: 9, spd: 15 }]] },
    { id: 'pa02', n: 'Escudo Redondo', type: 'def', cost: 14, cd: 7, r: [0, 14], d: 'O stand tira folhas de si; os origamis voam para a sua frente e formam uma parede redonda que não fecha e não é perfeita. Bloqueia tudo que vem pela frente por 5s.',
      a: guard(1.0, 1.3), ev: [[0.05, 'paShield', { life: 5 }]] },
    { id: 'pa03', n: 'Explosão de Papel', type: 'def', anyTime: true, noFlow: true, cost: 18, cd: 12, r: [0, 40], d: 'Funciona a QUALQUER momento (no meio de golpes, apanhando, caído) e não pode ser cancelado: o corpo vira papel parte por parte, some espalhado pela arena e só se junta de novo quando você aperta Espaço, no lugar que você apontar (WASD). Depois você causa 50% menos dano por 9s.',
      a: [[0, 'paBurstA', 'snap'], [0.22, 'paBurstB', 'expo'], [0.3, 'paBurstB'], [1.55, 'paBurstB'], [1.75, 'paCrouch', 'out'], [2.1, S, 'sine']], ev: [[0.0, 'paBurst', { scatter: 1.15 }]] },
    { id: 'pa04', n: 'Matilha de Papel', type: 'atk', cost: 20, cd: 9, r: [2, 18], d: 'O stand se divide em 3 cães que perseguem o adversário. Enquanto correm: seta ↑ = viram 7 pássaros numa parede difícil de fugir; seta ↓ = se unem num lobo grande que luta por vários golpes.',
      a: call(1.2, 1.5), ev: [[0.05, 'paPack', {}]] },
    { id: 'pa05', n: 'Surfe de Papel', type: 'mob', cost: 12, cd: 10, r: [0, 40], d: 'O stand envolve suas pernas: você flutua 1 m do chão e surfa pela arena 50% mais rápido por 8s. Dá para atacar surfando.',
      a: [[0, S], [0.18, 'paCrouch', 'out'], [0.5, 'paSurf', 'back'], [1.0, 'paSurf'], [1.2, S, 'sine']], ev: [[0.08, 'paSurf', { t: 8 }]] },
    // ---------- controláveis: seguem as setas, Ctrl explode ----------
    { id: 'pa06', n: 'Grou Guiado', type: 'ctl', cost: 12, cd: 4.5, r: [3, 20], d: 'Um tsuru grande voa guiado pelas setas. J (ou o tempo acabar) explode numa chuva de lâminas de papel.',
      a: point(0.9, 1.2), ev: [[0.08, 'paGuided', { kind: 'crane', n: 1, dmg: 30, rad: 2.4, life: 4, spd: 11 }]] },
    { id: 'pa07', n: 'Serpente de Papel', type: 'ctl', cost: 12, cd: 5, r: [2, 16], d: 'Uma cobra de tiras rasteja pelo chão guiada. Ao explodir prende as pernas por 1,2s.',
      a: kneel(0.9, 1.25), ev: [[0.1, 'paGuided', { kind: 'snake', n: 1, dmg: 18, rad: 2.2, life: 4.5, spd: 9, root: 1.2 }]] },
    { id: 'pa08', n: 'Bando de Tsurus', type: 'ctl', cost: 14, cd: 5.5, r: [3, 18], d: '5 tsurus pequenos voam juntos guiados; cada toque no Ctrl explode um.',
      a: call(1.0, 1.3), ev: [[0.08, 'paGuided', { kind: 'crane', n: 5, scale: 0.55, dmg: 9, rad: 1.4, life: 5, spd: 12, one: true }]] },
    { id: 'pa09', n: 'Shurikens Dobradas', type: 'ctl', cost: 10, cd: 4, r: [2, 16], d: 'Duas estrelas de papel giram em curva, guiadas; explodem em cruz.',
      a: sweep(0.8, 1.1), ev: [[0.1, 'paGuided', { kind: 'shuriken', n: 2, dmg: 14, rad: 1.6, life: 3, spd: 13, turn: 5, curve: true }]] },
    { id: 'pa10', n: 'Avião de Papel', type: 'ctl', cost: 9, cd: 3.5, r: [3, 22], d: 'Um aviãozinho rápido e guiado que explode em confete cortante.',
      a: point(0.7, 1.0), ev: [[0.06, 'paGuided', { kind: 'plane', n: 1, dmg: 22, rad: 1.8, life: 3.2, spd: 19 }]] },
    { id: 'pa11', n: 'Sapo Saltador', type: 'ctl', cost: 10, cd: 4.5, r: [2, 14], d: 'Um sapo de origami pula até o alvo (guiado entre os pulos). Explode grudando papel: lento por 2s.',
      a: kneel(0.8, 1.15), ev: [[0.1, 'paGuided', { kind: 'frog', n: 1, dmg: 16, rad: 2.0, life: 4, spd: 8, slow: 2 }]] },
    { id: 'pa12', n: 'Borboletas Bomba', type: 'ctl', cost: 13, cd: 6, r: [0, 14], d: '3 borboletas rondam onde você guiar e explodem uma depois da outra (J ou no fim).',
      a: open(1.0, 1.3), ev: [[0.1, 'paGuided', { kind: 'butterfly', n: 3, dmg: 12, rad: 1.8, life: 5, spd: 7, chain: true }]] },
    // ---------- defesa ----------
    { id: 'pa13', n: 'Casulo de Papel', type: 'def', cost: 14, cd: 8, r: [0, 6], d: 'Camadas de folhas te envolvem e absorvem 160 de dano por 4s; no fim o casulo explode para fora e empurra.',
      a: [[0, S], [0.15, 'paCrouch', 'out'], [0.35, 'paGuard', 'snap'], [1.3, 'paGuard'], [1.55, 'paOpen', 'expo'], [1.9, S, 'sine']], ev: [[0.08, 'paCocoon', { hp: 160, t: 4 }]] },
    { id: 'pa14', n: 'Biombo', type: 'def', cost: 10, cd: 5, r: [0, 18], d: 'Um biombo dobrável de papel se abre na frente: muro que bloqueia golpes e projéteis.',
      a: sweep(0.7, 1.0), ev: [[0.1, 'paScreen', { life: 6 }]] },
    { id: 'pa15', n: 'Pele de Papel', type: 'def', cost: 12, cd: 10, r: [0, 40], d: 'Camadas de papel cobrem o corpo: 35% menos dano por 8s. Cada golpe recebido descasca uma camada (6).',
      a: [[0, S], [0.2, 'paOpen', 'out'], [0.7, 'paOpen'], [0.9, 'paGuard', 'snap'], [1.2, S, 'sine']], ev: [[0.15, 'paSkin', { t: 8, n: 6 }]] },
    { id: 'pa16', n: 'Leque Refletor', type: 'def', cost: 12, cd: 6, r: [0, 16], d: 'O stand abre um leque gigante na frente: rebate projéteis e anula golpes de frente por 2,5s; quem acertar o leque leva o corte de volta.',
      a: guard(1.0, 1.3), ev: [[0.08, 'paFan', { mode: 'reflect', t: 2.5 }]] },
    { id: 'pa17', n: 'Dobra de Contra-ataque', type: 'def', cost: 8, cd: 4.5, r: [0, 4], d: 'Postura por 1,2s: se for atingido, o corpo "dobra" para o lado (sem dano) e o stand corta de volta.',
      a: [[0, S], [0.15, 'paGuard', 'snap'], [1.3, 'paGuard'], [1.5, S, 'sine']], ev: [[0.05, 'paCounter', { t: 1.3, dmg: 34 }]] },
    { id: 'pa18', n: 'Tsurus de Guarda', type: 'def', cost: 12, cd: 9, r: [0, 40], d: '4 tsurus giram à sua volta por 10s; cada um se joga na frente de um golpe e o anula.',
      a: open(0.9, 1.2), ev: [[0.1, 'paGuardCranes', { n: 4, t: 10 }]] },
    { id: 'pa19', n: 'Boneco de Papel', type: 'mob', cost: 10, cd: 6, r: [0, 12], d: 'Deixa um boneco de papel igual a você no lugar e reaparece atrás do adversário.',
      a: [[0, S], [0.1, 'paCrouch', 'out'], [0.3, 'paCrouch'], [0.55, 'paPoint', 'snap'], [0.85, S, 'sine']], ev: [[0.05, 'paDecoy', {}]] },
    { id: 'pa20', n: 'Sanfona', type: 'def', cost: 12, cd: 6, r: [0, 10], d: 'Uma parede em sanfona se estica para frente empurrando tudo (e bloqueia enquanto anda).',
      a: [[0, S], [0.15, 'paPull', 'out'], [0.35, 'paPoint', 'snap'], [1.0, 'paPoint'], [1.3, S, 'sine']], ev: [[0.12, 'paAccordion', { len: 9, dmg: 26 }]] },
    // ---------- montes de papel que fluem pelo chão ----------
    { id: 'pa21', n: 'Maré de Papel', type: 'mob', cost: 12, cd: 6, r: [2, 14], d: 'Você vira um monte de folhas e flui pelo chão até o adversário (só área acerta) e ressurge com um gancho.',
      a: [[0, S], [0.15, 'paCrouch', 'out'], [0.3, 'paKneel'], [1.45, 'paKneel'], [1.6, 'paUpper', 'snap'], [2.0, S, 'sine']], ev: [[0.25, 'paFlow', { t: 1.3, dmg: 32 }]] },
    { id: 'pa22', n: 'Correnteza de Folhas', type: 'atk', cost: 10, cd: 4, r: [1, 14], d: 'Uma onda de folhas corre rasteira para frente e derruba.',
      a: sweep(0.7, 1.0), ev: [[0.1, 'paWave', { dmg: 26, len: 14 }]] },
    { id: 'pa23', n: 'Monte que Engole', type: 'ctl', cost: 12, cd: 6, r: [2, 16], d: 'Um monte de papel brota embaixo do adversário e engole as pernas: preso 2s.',
      a: kneel(0.8, 1.15), ev: [[0.12, 'paPileTrap', { root: 2, dmg: 18 }]] },
    { id: 'pa24', n: 'Trilha de Papel', type: 'ctl', cost: 9, cd: 8, r: [0, 40], d: 'Por 7s você deixa um rastro de folhas no chão: quem pisa fica lento.',
      a: sweep(0.6, 0.9), ev: [[0.1, 'paTrail', { t: 7 }]] },
    { id: 'pa25', n: 'Emergir', type: 'atk', cost: 13, cd: 5, r: [1, 14], d: 'O stand afunda num monte de papel e sai por baixo do adversário com um gancho que joga para cima.',
      a: kneel(1.1, 1.4), ev: [[0.1, 'paEmerge', { dmg: 34 }]] },
    // ---------- o stand envolvendo o adversário ----------
    { id: 'pa26', n: 'Abraço do Stand', type: 'ctl', cost: 16, cd: 7, r: [0, 10], d: 'O stand voa e se desdobra numa folha enorme que embrulha o adversário: preso 2,2s, dano contínuo.',
      a: call(1.6, 1.9), ev: [[0.08, 'paWrap', { mode: 'hold', t: 2.2, dmg: 30 }]] },
    { id: 'pa27', n: 'Embrulho e Arremesso', type: 'atk', cost: 15, cd: 6, r: [0, 9], d: 'Embrulha, gira o pacote e arremessa longe.',
      a: call(1.4, 1.7), ev: [[0.08, 'paWrap', { mode: 'throw', t: 0.9, dmg: 38 }]] },
    { id: 'pa28', n: 'Máscara de Papel', type: 'ctl', cost: 11, cd: 7, r: [0, 12], d: 'Folhas envolvem a cabeça do adversário: cego por 3s.',
      a: point(0.8, 1.1), ev: [[0.08, 'paWrap', { mode: 'blind', t: 3, dmg: 10 }]] },
    { id: 'pa29', n: 'Dobradura Forçada', type: 'atk', cost: 17, cd: 7, r: [0, 9], d: 'O stand envolve braços e pernas e "dobra" o adversário: atordoado e um golpe pesado.',
      a: call(1.5, 1.8), ev: [[0.08, 'paWrap', { mode: 'fold', t: 1.1, dmg: 44 }]] },
    // ---------- cercos ----------
    { id: 'pa30', n: 'Círculo de Papel', type: 'ctl', cost: 18, cd: 9, r: [0, 18], d: 'Uma camada fina de papel forma um círculo de 16 m em volta do adversário, fecha e engrossa; quando fecha, o papel sobe pelas pernas e prende 2,5s.',
      a: open(1.2, 1.5), ev: [[0.1, 'paCircle', { R: 8, t: 3.2, root: 2.5, dmg: 34 }]] },
    { id: 'pa31', n: 'Fio de Mil Tsurus', type: 'ctl', cost: 16, cd: 8, r: [0, 16], d: 'Um fio de tsurus gira em espiral em volta do adversário e vai apertando até amarrar.',
      a: raise(1.1, 1.4), ev: [[0.1, 'paCircle', { R: 6, t: 2.6, root: 1.8, dmg: 30, cranes: true }]] },
    { id: 'pa32', n: 'Gaiola de Papel', type: 'ctl', cost: 15, cd: 8, r: [0, 16], d: 'Grades de papel enrolado sobem do chão num quadrado em volta dele: preso lá dentro 3s.',
      a: raise(0.9, 1.2), ev: [[0.12, 'paCage', { kind: 'cage', t: 3, dmg: 12 }]] },
    { id: 'pa33', n: 'Labirinto de Biombos', type: 'ctl', cost: 15, cd: 9, r: [0, 16], d: 'Seis biombos aparecem em hexágono com uma só saída, que gira devagar.',
      a: sweep(0.9, 1.2), ev: [[0.12, 'paCage', { kind: 'hex', t: 5, dmg: 0 }]] },
    { id: 'pa34', n: 'Ciclone de Folhas', type: 'ctl', cost: 15, cd: 7, r: [0, 16], d: 'Um redemoinho de folhas em volta do adversário puxa para o centro e corta por 3s.',
      a: [[0, S], [0.16, 'paCrouch', 'out'], [0.4, 'paTwirl', 'back'], [1.0, 'paTwirl'], [1.3, S, 'sine']], ev: [[0.1, 'paCyclone', { t: 3, dmg: 4 }]] },
    { id: 'pa35', n: 'Anéis Gêmeos', type: 'ctl', cost: 16, cd: 8, r: [0, 16], d: 'Dois anéis giram em sentidos opostos: o de fora fecha, o de dentro abre; quem fica entre eles apanha e é prensado.',
      a: open(1.1, 1.4), ev: [[0.1, 'paTwin', { t: 2.4, dmg: 36 }]] },
    { id: 'pa36', n: 'Cerco dos Cães', type: 'atk', cost: 18, cd: 9, r: [0, 16], d: 'Cinco cães de papel cercam o adversário em roda e atacam um de cada vez.',
      a: call(1.3, 1.6), ev: [[0.1, 'paDogRing', { n: 5, dmg: 12 }]] },
    { id: 'pa37', n: 'Flor de Lótus', type: 'atk', cost: 16, cd: 7, r: [0, 15], d: 'Pétalas de papel sobem em volta dele e se fecham como uma flor, esmagando.',
      a: raise(1.1, 1.4), ev: [[0.12, 'paCage', { kind: 'lotus', t: 1.6, dmg: 40 }]] },
    { id: 'pa38', n: 'Estrela de Kirigami', type: 'atk', cost: 14, cd: 6, r: [0, 15], d: 'Linhas de corte em estrela aparecem no chão em volta dele; as pontas se levantam como lâminas.',
      a: kneel(0.9, 1.2), ev: [[0.12, 'paCage', { kind: 'star', t: 1.3, dmg: 36 }]] },
    { id: 'pa39', n: 'Rede de Origami', type: 'ctl', cost: 13, cd: 7, r: [0, 15], d: 'Uma rede de tiras cai de cima e prende quem estiver embaixo por 2s.',
      a: raise(0.9, 1.2), ev: [[0.12, 'paCage', { kind: 'net', t: 1.2, dmg: 16, root: 2 }]] },
    { id: 'pa40', n: 'Fitas Convergentes', type: 'ctl', cost: 15, cd: 8, r: [0, 18], d: 'Seis fitas saem de seis pontos da arena e se encontram nele, amarrando por 2s.',
      a: open(1.0, 1.3), ev: [[0.1, 'paCage', { kind: 'ribbons', t: 1.3, dmg: 24, root: 2 }]] },
    { id: 'pa41', n: 'Muro em Espiral', type: 'ctl', cost: 15, cd: 8, r: [0, 18], d: 'Um muro baixo de papel nasce em espiral de fora para dentro e empurra o adversário para o centro.',
      a: [[0, S], [0.16, 'paCrouch', 'out'], [0.4, 'paTwirl', 'back'], [1.1, 'paTwirl'], [1.4, S, 'sine']], ev: [[0.1, 'paCircle', { R: 7, t: 2.8, root: 1.4, dmg: 26, spiral: true }]] },
    // ---------- golpes do stand ----------
    { id: 'pa42', n: 'Corte de Papel', type: 'atk', cost: 7, cd: 1.6, r: [0, 3.4], d: 'O braço do stand vira uma folha afiada e corta na frente.',
      a: point(0.4, 0.65), ev: [[0.05, 'paStrike', { reach: 2.4, dmg: 30, kb: 7, up: 2, pose: 'psCutEnd', wind: 'psCut', t: 0.16, blade: true }]] },
    { id: 'pa43', n: 'Mil Cortes', type: 'atk', cost: 15, cd: 4, r: [0, 3.2], d: 'Rajada de cortes de papel por 1,2s que termina num corte que empurra.',
      a: call(1.3, 1.6), ev: [[0.05, 'paStrike', { reach: 2.2, dmg: 4, kb: 1, n: 12, gap: 0.09, fin: 24, pose: 'psCutEnd', wind: 'psCut', t: 0.12, blade: true }]] },
    { id: 'pa44', n: 'Lança Dobrada', type: 'atk', cost: 10, cd: 2.8, r: [2, 7], d: 'O braço do stand se dobra numa lança comprida e estoca longe.',
      a: point(0.5, 0.8), ev: [[0.05, 'paStrike', { reach: 2.2, len: 4.6, dmg: 32, kb: 9, pose: 'psThrust', wind: 'psWind', t: 0.2, spear: true }]] },
    { id: 'pa45', n: 'Martelo Sanfona', type: 'atk', cost: 13, cd: 3.6, r: [1, 6], d: 'O braço se estica em sanfona e martela o adversário no chão.',
      a: raise(0.65, 0.95), ev: [[0.06, 'paStrike', { reach: 2.0, len: 3.5, dmg: 42, kb: 2, up: 8, heavy: true, pose: 'psSmash', wind: 'psLift', t: 0.3, hammer: true }]] },
    { id: 'pa46', n: 'Leque Cortante', type: 'atk', cost: 10, cd: 3.4, r: [0, 6], d: 'O stand abre o leque e varre na frente: corta e empurra longe.',
      a: sweep(0.6, 0.9), ev: [[0.06, 'paFan', { mode: 'sweep', dmg: 28 }]] },
    // ---------- supremas ----------
    { id: 'pa47', n: 'Chuva de Mil Tsurus', type: 'sup', sup: true, cost: 60, cd: 18, r: [0, 22], d: 'SUPREMA: o céu enche de tsurus que mergulham em cima do adversário por 2,6s.',
      a: raise(1.6, 1.9), ev: [[0.12, 'paRain', { t: 2.6, dmg: 7 }]] },
    { id: 'pa48', n: 'Dragão de Papel', type: 'sup', sup: true, cost: 65, cd: 20, r: [0, 18], d: 'SUPREMA: o stand se desdobra num dragão de origami que voa, se enrola no adversário (preso) e explode.',
      a: call(2.2, 2.5), ev: [[0.08, 'paDragon', { dmg: 90 }]] },
    { id: 'pa49', n: 'Origami Final', type: 'sup', sup: true, cost: 75, cd: 24, r: [0, 18], d: 'SUPREMA: todo o papel se junta num círculo que fecha, sobe pelo corpo e dobra o adversário num tsuru de papel por 3s; depois desdobra com uma explosão.',
      a: open(2.4, 2.8), ev: [[0.1, 'paFinal', { dmg: 120 }]] },
    // ---------- recuperação ----------
    { id: 'pa50', n: 'Recolher', type: 'def', cost: 0, cd: 14, r: [0, 40], d: 'O stand puxa de volta o papel do chão: recupera 30 de chi e 60 de vida.',
      a: [[0, S], [0.2, 'paOpen', 'out'], [1.0, 'paOpen'], [1.2, 'paBow', 'io'], [1.5, S, 'sine']], ev: [[0.1, 'paRecall', { hp: 60, chi: 30 }]] },
  ];

  // ======================================================================
  // ANIMAÇÃO DENSA (mesmo padrão da Terra refeita): >= 81 quadros a 22 fps
  // ======================================================================
  const FPS = 22, MIN_FR = 81, TARGET = (MIN_FR - 1) / FPS;
  const KEYS = G.JN.concat(['root']);
  const Z = [0, 0, 0];
  // fechamentos do papel
  const TAILS = [
    [['paHat', 'io'], ['paHatUp', 'out'], ['paHat', 'io'], [S, 'sine']],        // ajeita a aba do chapéu
    [['paBrush', 'io'], ['paBrush2', 'io'], ['paBrush', 'io'], [S, 'sine']],    // sacode as folhas do casaco
    [['paBow', 'io'], ['paBow', 'lin'], ['paHatUp', 'out'], [S, 'sine']],       // curva a cabeça segurando o chapéu
  ];
  const pose = (n) => G.getPose(n);
  const mix = (a, b, t) => G.P.blend(a, b, t);
  function extra(a, b, k) { const o = {}; for (const n of KEYS) { if (!a[n] && !b[n]) continue; const x = a[n] || Z, y = b[n] || Z; o[n] = [(x[0] || 0) + ((x[0] || 0) - (y[0] || 0)) * k, (x[1] || 0) + ((x[1] || 0) - (y[1] || 0)) * k, (x[2] || 0) + ((x[2] || 0) - (y[2] || 0)) * k]; } return o; }
  function evalKeys(k, t) { if (t <= k[0].t) return k[0].p; for (let i = 0; i < k.length - 1; i++) if (t < k[i + 1].t) { const u = (t - k[i].t) / Math.max(1e-4, k[i + 1].t - k[i].t); return mix(k[i].p, k[i + 1].p, (G.E[k[i + 1].e] || G.E.io)(u)); } return k[k.length - 1].p; }
  const LAG = { chest: 0.015, neck: 0.03, head: 0.045, foreL: 0.02, handL: 0.04, footL: 0.015, footR: 0.015 };
  const STRIKE = { snap: 1, expo: 1, back: 1 };
  const TIMED = ['t', 'gap', 'foldT', 'scatter', 'delay'];
  const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  function rebuild(m) {
    if (m._flow || m.noFlow) return;
    m._flow = true;
    const a = m.a.map((q) => [q[0], q[1], q[2]]).sort((x, y) => x[0] - y[0]);
    const evT = (m.ev || []).map((e) => e[0]);
    const lastEv = evT.length ? Math.max(...evT) : 0;
    const actEnd = a.length > 1 ? a[a.length - 2][0] : a[0][0];
    const tA = Math.max(lastEv, actEnd, 0.05);
    const s1 = G.clamp(0.9 / tA, 1.0, 1.6);
    const R = (t) => (t <= tA ? t * s1 : tA * s1 + (t - tA) * 1.4);
    const tS = R(tA), D = Math.max(TARGET + 0.02, tS + 1.1);
    const src = a.filter((q) => q[0] <= tA + 1e-6).map((q) => ({ t: R(q[0]), p: pose(q[1]), e: q[2] || 'io' }));
    if (!src.length) src.push({ t: 0, p: pose(S), e: 'io' });
    const k = [src[0]];
    for (let i = 1; i < src.length; i++) {
      const prev = src[i - 1], cur = src[i], next = src[i + 1], gap = cur.t - prev.t;
      if (STRIKE[cur.e] && gap > 0.09) k.push({ t: cur.t - Math.min(0.13, gap * 0.4), p: extra(prev.p, cur.p, 0.22), e: 'io' });
      k.push(cur);
      if (STRIKE[cur.e]) { const room = next ? next.t - cur.t : 0.3; if (room > 0.08) k.push({ t: cur.t + Math.min(0.09, room * 0.35), p: extra(cur.p, prev.p, 0.1), e: 'out' }); }
    }
    const last = k[k.length - 1].p, L = D - tS, tail = TAILS[hash(m.id) % TAILS.length];
    k.push({ t: tS + L * 0.14, p: mix(last, pose(S), 0.3), e: 'out' });
    k.push({ t: tS + L * 0.3, p: pose(S), e: 'sine' });
    k.push({ t: tS + L * 0.46, p: pose(tail[0][0]), e: tail[0][1] });
    k.push({ t: tS + L * 0.6, p: pose(tail[1][0]), e: tail[1][1] });
    k.push({ t: tS + L * 0.74, p: pose(tail[2][0]), e: tail[2][1] });
    k.push({ t: tS + L * 0.88, p: pose(tail[3][0]), e: tail[3][1] });
    k.push({ t: D, p: pose(S), e: 'sine' });
    const nF = Math.max(MIN_FR, Math.ceil(D * FPS) + 1), out = [];
    for (let f = 0; f < nF; f++) {
      const t = Math.min(D, f / FPS), base = G.P.clone(evalKeys(k, t));
      for (const n in LAG) { const lp = evalKeys(k, Math.max(0, t - LAG[n])); if (lp[n] || base[n]) base[n] = (lp[n] || Z).slice(); }
      if (t > tS) { const w = Math.max(0, 1 - (t - tS) / L) * Math.min(1, (t - tS) * 4), b = Math.sin((t - tS) * 6.5) * w; G.P.add(base, 'chest', b * 0.04, 0, 0); G.P.add(base, 'head', -b * 0.03, 0, 0); G.P.add(base, 'armL', b * 0.04, 0, b * 0.02); }
      out.push([t, base, 'lin']);
    }
    m.a = out; m.dur = D; m.frames = nF;
    m.ev = (m.ev || []).map((e) => { const p = e[2] ? Object.assign({}, e[2]) : e[2]; return [R(e[0]), e[1], p].concat(e.slice(3)); });
    const lastR = m.ev.length ? Math.max(...m.ev.map((e) => e[0])) : 0;
    m.rec = Math.min(D, Math.max(lastR, tS) + 0.2);
    m.chainT = Math.max(lastR + 0.1, tS * 0.75);
    m.gcdT = tS + 0.3;
    m.flow = true;
  }
  for (const list of [G.MOVELIST.papel, G.BASICLIST.papel]) list.forEach(rebuild);
  // a explosão de papel não pode ser cancelada
  for (const m of G.MOVELIST.papel) if (m.anyTime) { m.rec = 99; m.dur = m.dur || 2.1; }
  G.papelFlow = { rebuild, FPS, MIN_FR };
})();
