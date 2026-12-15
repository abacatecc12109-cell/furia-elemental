// 50 GOLPES DAS SOMBRAS + combo básico
// Garras e espinhos que saem do chão, feras de sombra, soldados que se erguem da própria sombra,
// mergulhar e trocar de lugar pela sombra, escuridão que puxa e anula poderes e buracos negros.
(function () {
  const S = 'uStance';
  const claw = (t1, t2) => [[0, S], [0.09, 'uClawUp', 'out'], [0.16, 'uClaw', 'snap'], [t1, 'uClawEnd', 'out'], [t2, S, 'sine']];
  const grasp = (t1, t2) => [[0, S], [0.06, 'uGraspLoad', 'out'], [0.13, 'uGrasp', 'snap'], [t1, 'uGraspHold', 'io'], [t2, S, 'sine']];
  const summon = (t1, t2) => [[0, S], [0.07, 'uSeal1', 'out'], [0.15, 'uSummon', 'snap'], [t1, 'uSeal3', 'io'], [t2, S, 'sine']];
  const ground = (t1, t2) => [[0, S], [0.12, 'uRiseLoad', 'out'], [0.22, 'uPalm', 'snap'], [t1, 'uPalm'], [t2, S, 'sine']];
  const voidP = (t1, t2) => [[0, S], [0.1, 'uVoidLoad', 'out'], [0.22, 'uVoid', 'io'], [t1, 'uVoid'], [t2, S, 'sine']];
  const rise = (t1, t2) => [[0, S], [0.09, 'uRiseLoad', 'out'], [0.22, 'uRise', 'back'], [t1, 'uRiseHold', 'sine'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  // combo básico: garra, garra reversa e chute
  G.BASICLIST.umbra = [
    { id: 'ub1', n: 'Garra Rasante', a: [[0, S], [0.05, 'uClawUp', 'out'], [0.1, 'uClaw', 'snap'], [0.3, S, 'sine']], ev: [[0.1, 'umStrike', { dmg: 16, kb: 2, reach: 1.2 }]] },
    { id: 'ub2', n: 'Garra Reversa', a: [[0, 'uClaw'], [0.05, '~uClawUp', 'out'], [0.1, '~uClaw', 'snap'], [0.32, S, 'sine']], ev: [[0.1, 'umStrike', { dmg: 18, kb: 3, reach: 1.2, flip: true }]] },
    { id: 'ub3', n: 'Chute da Penumbra', a: [[0, S], [0.1, 'aCrouch', 'out'], [0.18, 'eFrontKick', 'snap'], [0.5, S, 'sine']], ev: [[0.18, 'umStrike', { dmg: 22, kb: 13, up: 3, reach: 1.3, kick: true }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.umbra = [
    // ---------- ataques ----------
    { id: 'u01', n: 'Garra Sombria', type: 'atk', cost: 7, cd: 1.4, r: [0, 3], d: 'A sombra cresce no seu braço e vira uma garra enorme que rasga o inimigo.',
      a: claw(0.3, 0.5), ev: [[0.16, 'umStrike', { dmg: 34, kb: 8, up: 2, size: 1.3, heavy: true }]] },
    { id: 'u02', n: 'Lâmina da Penumbra', type: 'atk', cost: 9, cd: 2.5, r: [0, 3], d: 'Dois cortes cruzados de garras negras, um em cada direção.',
      a: [[0, S], [0.08, 'uClawUp', 'out'], [0.16, 'uClaw', 'snap'], [0.3, '~uClawUp', 'out'], [0.38, '~uClaw', 'snap'], [0.48, '~uClawEnd', 'out'], [0.7, S, 'sine']], ev: [[0.16, 'umStrike', { n: 2, gap: 0.2, dmg: 24, dmg2: 14, kb: 7, up: 2 }]] },
    { id: 'u03', n: 'Esfera Umbral', type: 'atk', cost: 6, cd: 1.6, r: [3, 22], d: 'Lança uma esfera de escuridão pura com um anel violeta que persegue o alvo.',
      a: grasp(0.25, 0.45), ev: [[0.12, 'umBolt', { dmg: 24, kb: 4 }]] },
    { id: 'u04', n: 'Revoada de Corvos', type: 'atk', cost: 11, cd: 4.5, r: [3, 20], d: 'Sete corvos de sombra saem do seu manto e mergulham no alvo. O último cega por 1,2s.',
      a: rise(0.5, 0.75), ev: [[0.15, 'umBird', { n: 7, dmg: 7, blind: 1.2 }]] },
    { id: 'u05', n: 'Trilha de Espinhos', type: 'atk', cost: 10, cd: 3.5, r: [2, 12], d: 'Uma fileira de espinhos negros cada vez maiores rasga o chão até o inimigo e o arremessa para cima.',
      a: ground(0.45, 0.7), ev: [[0.22, 'umSpike', { pattern: 'line', n: 9, dmg: 30, up: 9 }]] },
    { id: 'u06', n: 'Jardim de Lanças', type: 'atk', cost: 12, cd: 5, r: [0, 16], d: 'Três anéis de lanças de sombra brotam em volta do alvo e vão fechando até o centro.',
      a: ground(0.6, 0.85), ev: [[0.22, 'umSpike', { pattern: 'ring', waves: 3, dmg: 14, R: 3.2, all: true }]] },
    { id: 'u07', n: 'Lobo da Meia-Noite', type: 'atk', cost: 10, cd: 4, r: [0, 18], d: 'Um lobo de sombra de olhos violeta sai da sua sombra, corre até o inimigo e morde três vezes.',
      a: summon(0.4, 0.6), ev: [[0.15, 'umHound', { n: 1, bites: 3, dmg: 9, fin: 20 }]] },
    { id: 'u08', n: 'Matilha Faminta', type: 'atk', cost: 16, cd: 8, r: [0, 20], d: 'Três lobos de sombra caçam ao mesmo tempo, cada um atrás de um inimigo diferente.',
      a: summon(0.55, 0.8), ev: [[0.15, 'umHound', { n: 3, bites: 2, dmg: 8, fin: 14, all: true }]] },
    { id: 'u09', n: 'Serpente do Abismo', type: 'atk', cost: 14, cd: 6, r: [0, 15], d: 'Uma serpente gigante de sombra sobe girando debaixo do alvo, faz um arco no ar e despenca em cima dele.',
      a: ground(0.6, 0.85), ev: [[0.22, 'umSerpent', { dmg1: 18, dmg: 32 }]] },
    { id: 'u10', n: 'Bocarra da Noite', type: 'atk', cost: 16, cd: 9, r: [0, 13], d: 'Presas negras saem do chão em volta do inimigo e se fecham: ele é engolido pela escuridão e depois cuspido longe.',
      a: [[0, S], [0.15, 'uVoid', 'io'], [0.5, 'uChoke', 'io'], [0.62, 'uChokeEnd', 'snap'], [0.8, 'uChokeEnd'], [1.0, S, 'sine']], ev: [[0.2, 'umMaw', { dmg1: 10, dmg: 46, t: 1.1 }]] },
    { id: 'u11', n: 'Cavaleiro Sombrio', type: 'atk', cost: 13, cd: 8, r: [0, 22], d: 'Um cavaleiro de armadura negra e espada violeta se ergue da sua sombra e luta ao seu lado por 7s.',
      a: rise(0.55, 0.8), ev: [[0.2, 'umSoldier', { kinds: ['knight'], life: 7 }]] },
    { id: 'u12', n: 'Arqueiros do Vazio', type: 'atk', cost: 13, cd: 8, r: [0, 25], d: 'Dois arqueiros de sombra se erguem atrás de você e atiram flechas negras de longe por 6s.',
      a: rise(0.55, 0.8), ev: [[0.2, 'umSoldier', { kinds: ['archer', 'archer'], life: 6 }]] },
    { id: 'u13', n: 'Singularidade Menor', type: 'atk', cost: 14, cd: 7, r: [3, 18], d: 'Uma esfera escura que, ao parar, vira um pequeno buraco negro: puxa tudo, engole projéteis e implode.',
      a: voidP(0.4, 0.65), ev: [[0.2, 'umVoid', { mode: 'proj', R: 0.55, r: 5, dur: 1.5, pull: 9, dmg: 3, fin: 30, finR: 2.8 }]] },
    { id: 'u14', n: 'Horizonte de Eventos', type: 'atk', cost: 14, cd: 8, r: [0, 15], d: 'Um anel de escuridão se fecha em volta do alvo: quem está dentro não consegue sair, sofre dano contínuo e o anel colapsa no fim.',
      a: voidP(0.55, 0.8), ev: [[0.2, 'umHorizon', { R: 3.6, dur: 3, dps: 9, fin: 28 }]] },
    { id: 'u15', n: 'Tentáculos Famintos', type: 'atk', cost: 12, cd: 5, r: [0, 5], d: 'A sombra embaixo de você vira tentáculos que chicoteiam tudo em volta e terminam com um golpe que arremessa.',
      a: [[0, S], [0.08, 'uDomain', 'out'], [0.2, 'uDomainOpen', 'snap'], [1.0, 'uRiseHold', 'sine'], [1.2, S, 'sine']], ev: [[0.1, 'umLash', { R: 5, n: 5, dmg: 6, fin: 22 }]] },
    { id: 'u16', n: 'Maré Negra', type: 'atk', cost: 13, cd: 5.5, r: [0, 13], d: 'Uma muralha de espinhos de sombra avança pelo chão e arrasta todos que estiverem na frente.',
      a: [[0, S], [0.16, 'uVoidLoad', 'io'], [0.3, 'eDoublePush', 'expo'], [0.6, 'ePushFwd', 'out'], [0.85, S, 'sine']], ev: [[0.3, 'umTide', { len: 13, W: 5, dmg: 30, kb: 11, up: 3 }]] },
    { id: 'u17', n: 'Chuva de Lanças Negras', type: 'atk', cost: 12, cd: 5, r: [0, 20], d: 'Treze lanças de sombra caem do céu sobre o alvo.',
      a: rise(0.5, 0.75), ev: [[0.2, 'umRain', { n: 13, dmg: 8 }]] },
    { id: 'u18', n: 'Punho do Eclipse', type: 'atk', cost: 12, cd: 4.5, r: [0, 3], d: 'Um soco de cima para baixo envolto em trevas que racha o chão e levanta espinhos em volta.',
      a: [[0, S], [0.17, 'uGreatUp', 'out'], [0.3, 'uGreatCut', 'expo'], [0.6, 'uGreatCut'], [0.88, S, 'sine']], ev: [[0.3, 'umStrike', { dmg: 44, kb: 4, up: 8, heavy: true, crack: true, size: 1.6, y: 0.9 }]] },
    { id: 'u19', n: 'Crescente Negro', type: 'atk', cost: 10, cd: 3, r: [2, 20], d: 'Um corte em forma de lua crescente negra voa e atravessa todos no caminho.',
      a: claw(0.3, 0.5), ev: [[0.16, 'umCrescent', { dmg: 30, kb: 6 }]] },
    { id: 'u20', n: 'Sombra Sanguessuga', type: 'atk', cost: 13, cd: 7, r: [0, 9], d: 'Fios de sombra ligam você a todos os inimigos perto e sugam a vida deles por 2s.',
      a: [[0, S], [0.08, 'uGraspLoad', 'out'], [0.18, 'uGrasp', 'snap'], [0.9, 'uGraspHold', 'io'], [1.5, 'uGrasp', 'io'], [2.0, 'uPull', 'snap'], [2.3, S, 'sine']], ev: [[0.15, 'umDrain', { R: 9, dur: 2, dmg: 4, heal: 0.8 }]] },
    { id: 'u21', n: 'Explosão Umbral', type: 'atk', cost: 12, cd: 5, r: [0, 4], d: 'A escuridão se encolhe no seu corpo e explode de uma vez, com espinhos para todos os lados.',
      a: [[0, S], [0.15, 'uDomain', 'io'], [0.3, 'uEat', 'expo'], [0.6, 'uEat'], [0.88, S, 'sine']], ev: [[0.05, 'umBurst', { R: 4.2, dmg: 32, kb: 12, up: 5 }]] },
    { id: 'u22', n: 'Punhal da Própria Sombra', type: 'atk', cost: 12, cd: 5, r: [0, 15], d: 'A sombra do próprio inimigo se levanta atrás dele e o apunhala pelas costas (não dá para bloquear).',
      a: grasp(0.4, 0.6), ev: [[0.1, 'umBehind', { dmg: 30, kb: 8, up: 2 }]] },
    { id: 'u23', n: 'Gigante das Trevas', type: 'atk', cost: 16, cd: 10, r: [0, 20], d: 'Um gigante de sombra com uma clava se ergue do chão e esmaga a área em volta por 5,5s.',
      a: rise(0.65, 0.9), ev: [[0.25, 'umSoldier', { kinds: ['giant'], life: 5.5 }]] },
    { id: 'u24', n: 'Lança Espiral do Vazio', type: 'atk', cost: 13, cd: 5, r: [3, 24], d: 'Uma lança enorme de escuridão gira como broca e atravessa todos no caminho.',
      a: grasp(0.35, 0.55), ev: [[0.18, 'umBolt', { dmg: 42, kb: 9, up: 2, size: 1.7, pierce: true, heavy: true, spd: 26, drill: true, home: 0.3 }]] },

    // ---------- controle ----------
    { id: 'u25', n: 'Correntes Sombrias', type: 'ctl', cost: 10, cd: 6, r: [0, 13], d: 'Tentáculos saem do chão e prendem as mãos, o pé e o peito do inimigo por 1,8s, corroendo a vida dele.',
      a: grasp(0.4, 0.6), ev: [[0.12, 'umBind', { t: 1.8, dmg: 8, dot: { t: 1.8, dps: 8 } }]] },
    { id: 'u26', n: 'Abraço do Vazio', type: 'ctl', cost: 11, cd: 6, r: [2, 13], d: 'Um tentáculo agarra o inimigo e puxa ele até você para uma garra pesada.',
      a: [[0, S], [0.06, 'uGraspLoad', 'out'], [0.13, 'uGrasp', 'snap'], [0.3, 'uGraspHold', 'io'], [0.42, 'uPull', 'snap'], [0.6, 'uClawUp', 'io'], [0.7, 'uClaw', 'snap'], [1.0, S, 'sine']], ev: [[0.12, 'umPull', { dmg: 10, follow: { dmg: 26, kb: 9, up: 3, heavy: true } }]] },
    { id: 'u27', n: 'Toque da Anulação', type: 'ctl', cost: 16, cd: 12, r: [0, 10], d: 'A escuridão engole o poder do inimigo: todos os golpes dele ficam em recarga por 3,2s, ele perde os efeitos bons e o chi.',
      a: grasp(0.45, 0.7), ev: [[0.15, 'umSeal', { t: 3.2, dmg: 10, strip: true, chi: 25 }]] },
    { id: 'u28', n: 'Noite Sem Lua', type: 'ctl', cost: 12, cd: 10, r: [0, 10], d: 'Tudo fica escuro, olhos se abrem na escuridão e os inimigos perto ficam cegos por 3s.',
      a: rise(0.5, 0.75), ev: [[0.15, 'umVeil', { R: 10, t: 3 }]] },
    { id: 'u29', n: 'Poço de Piche', type: 'ctl', cost: 10, cd: 7, r: [0, 13], d: 'O chão vira uma poça de sombra grudenta: deixa lento, prende quem pisa e machuca aos poucos.',
      a: ground(0.4, 0.65), ev: [[0.22, 'umTar', { r: 2.6, dur: 3.5, dmg: 4, root: 0.9 }]] },
    { id: 'u30', n: 'Costura de Sombra', type: 'ctl', cost: 9, cd: 7, r: [0, 14], d: 'Sua sombra corre pelo chão e costura a sombra do inimigo no lugar: ele fica preso por 2,2s.',
      a: ground(0.4, 0.65), ev: [[0.22, 'umPin', { t: 2.2, slow: 1.5 }]] },
    { id: 'u31', n: 'Gravidade Profunda', type: 'ctl', cost: 12, cd: 8, r: [0, 12], d: 'Um buraco negro abre na sua frente por um instante, arrasta todos para perto e engole os projéteis.',
      a: [[0, S], [0.15, 'uVoidLoad', 'io'], [0.28, 'uGrasp', 'snap'], [0.45, 'uPull', 'snap'], [0.65, 'uPull'], [0.9, S, 'sine']], ev: [[0.3, 'umGrav', { R: 12, dmg: 8, slow: 2 }]] },
    { id: 'u32', n: 'Mil Olhos', type: 'ctl', cost: 11, cd: 9, r: [0, 9], d: 'Centenas de olhos se abrem no escuro em volta: os inimigos fogem de terror, perdem chi e ficam lentos.',
      a: rise(0.5, 0.75), ev: [[0.15, 'umFear', { R: 9, dmg: 8, chi: 20, slow: 2, blind: 1 }]] },

    // ---------- defesa ----------
    { id: 'u33', n: 'Manto da Noite', type: 'def', cost: 8, cd: 9, r: [0, 40], d: 'A escuridão cobre seu corpo como um manto: recebe 50% menos dano por 4s.',
      a: summon(0.3, 0.5), ev: [[0.1, 'buff', { kind: 'armor', t: 4, val: 0.5 }], [0.1, 'umAura', { t: 4 }]] },
    { id: 'u34', n: 'Vazio Absorvente', type: 'def', cost: 9, cd: 10, r: [0, 40], d: 'Um vazio envolve você e engole os próximos 2 golpes fortes (5s), transformando-os em chi.',
      a: voidP(0.3, 0.5), ev: [[0.1, 'umNullGuard', { n: 2, t: 5, chi: 12 }]] },
    { id: 'u35', n: 'Guarda dos Mortos', type: 'def', cost: 12, cd: 12, r: [0, 40], d: 'Dois guardas de sombra com escudo se erguem para protegê-lo por 7s e você ganha 30% de armadura.',
      a: rise(0.55, 0.8), ev: [[0.2, 'umSoldier', { kinds: ['guard', 'guard'], life: 7 }], [0.2, 'buff', { kind: 'armor', t: 4, val: 0.3 }]] },
    { id: 'u36', n: 'Devorar a Luz', type: 'def', cost: 10, cd: 11, r: [0, 40], d: 'Por 4s a escuridão em volta engole os projéteis inimigos e cada um cura 14 de vida.',
      a: voidP(0.35, 0.55), ev: [[0.1, 'umDevour', { t: 4, heal: 14 }]] },
    { id: 'u37', n: 'Retorno da Sombra', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'O próximo golpe forte some no vazio e você sai da sombra atrás de quem atacou com uma garra de 40.',
      a: voidP(0.3, 0.5), ev: [[0.1, 'umNullGuard', { n: 1, t: 4, cdmg: 40 }]] },
    { id: 'u38', n: 'Coração Sombrio', type: 'def', cost: 12, cd: 14, r: [0, 40], d: 'Um coração de sombra bate no seu peito: tira os efeitos ruins e cura 85 de vida em 4s.',
      a: summon(0.45, 0.7), ev: [[0.15, 'umHeart', { hp: 85, t: 4 }]] },

    // ---------- mobilidade ----------
    { id: 'u39', n: 'Mergulho na Sombra', type: 'mob', cost: 8, cd: 7, r: [0, 40], d: 'Você afunda na própria sombra por 2,2s: fica invisível, intocável e mais rápido. Ao sair, acerta quem estiver perto. Atacar sai da sombra com emboscada.',
      a: [[0, S], [0.1, 'aCrouch', 'out'], [0.2, 'eSink', 'snap'], [0.35, S, 'sine']], ev: [[0.15, 'umDive', { t: 2.2, spd: 1.7, rise: { dmg: 24, kb: 6, up: 7 } }]] },
    { id: 'u40', n: 'Troca de Sombras', type: 'mob', cost: 6, cd: 4, r: [0, 30], d: 'Troca de lugar com um soldado de sombra. Sem soldados, sai da sombra bem na frente do inimigo e corta.',
      a: claw(0.3, 0.5), ev: [[0.05, 'umSwap', { hit: { dmg: 18, kb: 6, up: 2 } }]] },
    { id: 'u41', n: 'Passo pela Sombra', type: 'mob', cost: 5, cd: 3, r: [0, 40], d: 'Afunda numa poça e sai 7 metros à frente.',
      a: [[0, S], [0.08, 'aCrouch', 'snap'], [0.3, S, 'sine']], ev: [[0.06, 'umStep', { to: 'fwd', d: 7 }]] },
    { id: 'u42', n: 'Recuo Sombrio', type: 'mob', cost: 6, cd: 4, r: [0, 40], d: 'Some para trás pela sombra e deixa uma silhueta que explode logo depois.',
      a: [[0, S], [0.08, 'aCrouch', 'snap'], [0.3, S, 'sine']], ev: [[0.06, 'umStep', { to: 'back', d: 6, decoy: { dmg: 16 } }]] },
    { id: 'u43', n: 'Asas da Noite', type: 'mob', cost: 6, cd: 4, r: [0, 40], d: 'Asas de sombra se abrem nas suas costas e você salta alto, planando um pouco.',
      a: [[0, S], [0.1, 'aCrouch', 'out'], [0.2, 'aLeap', 'snap'], [0.7, 'aLeap'], [1.0, S, 'sine']], ev: [[0.18, 'umLeap', { vy: 13, fwd: 4, float: 0.8 }]] },
    { id: 'u44', n: 'Clone de Sombra', type: 'mob', cost: 8, cd: 8, r: [0, 40], d: 'Deixa uma silhueta de sombra no lugar que atrai os ataques do inimigo e explode depois de 3s, enquanto você escapa para o lado.',
      a: [[0, S], [0.1, 'dashSide', 'snap'], [0.35, S, 'sine']], ev: [[0.05, 'umDecoy', { t: 3, d: 5, dmg: 18 }]] },

    // ---------- supremas ----------
    { id: 'u45', n: 'Exército das Sombras', type: 'sup', sup: true, cost: 70, cd: 24, r: [0, 30], d: 'SUPREMA: "Levantem-se!" Um general, dois cavaleiros, dois arqueiros e um gigante se erguem das sombras e lutam por você por 9s.',
      a: rise(1.3, 1.6), sa: true, ev: [[0.2, 'umArmy', { life: 9 }]] },
    { id: 'u46', n: 'Singularidade', type: 'sup', sup: true, cost: 70, cd: 24, r: [0, 22], d: 'SUPREMA: um buraco negro gigante com disco de luz puxa tudo num raio de 14m, engole os projéteis e implode com 70 de dano.',
      a: voidP(1.4, 1.7), sa: true, ev: [[0.2, 'umSingularity', { R: 1.7, r: 14, dur: 3.2, pull: 11, dmg: 5, fin: 70, finR: 6 }]] },
    { id: 'u47', n: 'Eclipse Total', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 30], d: 'SUPREMA: um sol negro cobre o céu, todos os inimigos ficam cegos e três colunas de trevas caem em cima de cada um. Seus golpes ficam mais fortes.',
      a: rise(1.5, 1.8), sa: true, ev: [[0.2, 'umEclipse', { dmg: 16, fin: 34, t: 3.2 }]] },
    { id: 'u48', n: 'Abismo Absoluto', type: 'sup', sup: true, cost: 75, cd: 26, r: [0, 13], d: 'SUPREMA: o chão vira um abismo: tentáculos prendem todos os inimigos, anulam os poderes deles e no fim uma erupção de espinhos causa 58 de dano.',
      a: ground(2.0, 2.3), sa: true, ev: [[0.22, 'umAbyss', { R: 13, dmg: 58, seal: 3 }]] },
    { id: 'u49', n: 'Fera do Eclipse', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 25], d: 'SUPREMA: um lobo de sombra gigante atravessa os inimigos três vezes e termina com uma explosão de trevas.',
      a: summon(1.6, 1.9), sa: true, ev: [[0.2, 'umBeast', { passes: 3, dmg: 30, fin: 30 }]] },

    // ---------- extra ----------
    { id: 'u50', n: 'Reino das Sombras', type: 'def', cost: 12, cd: 15, r: [0, 40], d: 'Por 6s o chão em volta vira seu reino: inimigos dentro ficam cegos e lentos, e seus golpes causam +30% de dano.',
      a: rise(0.6, 0.85), ev: [[0.15, 'umDomain', { t: 6, R: 7 }], [0.3, 'buff', { kind: 'power', t: 6, val: 0.3 }]] },
  ];
  G.MOVELIST.umbra.sort((a, b) => a.id.localeCompare(b.id));
})();
