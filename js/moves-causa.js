// 52 GOLPES DA CAUSALIDADE + combo básico
// Quem persegue o usuário sofre azar: objetos caem do alto, o chão treme, raios caem do céu limpo, a pessoa tropeça.
// Inversão de causa e efeito, destino fixado, consequências adiadas e golpes que voltam contra quem atacou.
(function () {
  const S = 'cxStance';
  const snap = (t1, t2) => [[0, S], [0.1, 'cxSnap', 'snap'], [t1, 'cxSnap'], [t2, S, 'sine']];
  const point = (t1, t2) => [[0, S], [0.1, 'hFinger', 'snap'], [t1, 'hFinger'], [t2, S, 'sine']];
  const raise = (t1, t2) => [[0, S], [0.15, 'hRaise', 'io'], [t1, 'hRaise'], [t2, S, 'sine']];
  const calm = (t1, t2) => [[0, S], [0.2, 'aArmsOut', 'io'], [t1, 'aArmsOut'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.causa = [
    { id: 'xb1', n: 'Empurrão do Acaso', a: [[0, S], [0.06, 'ePunchR', 'snap'], [0.28, S, 'sine']], ev: [[0.06, 'melee', { reach: 1.0, dmg: 16, kb: 2 }]] },
    { id: 'xb2', n: 'Mão Pesada', a: [[0, 'ePunchR'], [0.08, 'ePunchL', 'snap'], [0.3, S, 'sine']], ev: [[0.06, 'melee', { reach: 1.0, dmg: 18, kb: 3 }]] },
    { id: 'xb3', n: 'Chute do Infortúnio', a: [[0, 'ePunchL'], [0.12, 'aCrouch', 'out'], [0.24, 'eFrontKick', 'snap'], [0.5, S, 'sine']], ev: [[0.2, 'melee', { reach: 1.2, dmg: 20, kb: 12, up: 3 }], [0.24, 'cxFall', { obj: 'tijolo', dmg: 8, kb: 1, up: 0, wait: 0.1, minor: true, lead: 0.1 }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.causa = [
    // ---------- ataque: desastres e acidentes ----------
    { id: 'x01', n: 'Vaso na Cabeça', type: 'atk', cost: 6, cd: 1.8, r: [0, 20], d: 'Um vaso de planta cai do nada na cabeça do adversário. Não dá para bloquear o azar.',
      a: snap(0.3, 0.5), ev: [[0.1, 'cxFall', { obj: 'vaso', dmg: 22, kb: 2, up: 1, doom: 10 }]] },
    { id: 'x02', n: 'Viga Despencando', type: 'atk', cost: 12, cd: 5, r: [0, 20], d: 'Uma viga de aço despenca do céu e derruba o adversário.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxFall', { obj: 'viga', dmg: 38, kb: 5, up: 7, heavy: true, r: 1.8, wait: 0.45 }]] },
    { id: 'x03', n: 'Poste Tombado', type: 'atk', cost: 10, cd: 4, r: [0, 20], d: 'Um poste de luz tomba atravessado em cima do adversário.',
      a: point(0.4, 0.6), ev: [[0.1, 'cxFall', { obj: 'poste', dmg: 30, kb: 4, up: 5, heavy: true, r: 1.8, wait: 0.4 }]] },
    { id: 'x04', n: 'Chuva de Entulho', type: 'atk', cost: 10, cd: 4, r: [0, 20], d: 'Tijolos, vidro e pedaços de prédio caem numa área em volta do adversário.',
      a: raise(0.5, 0.7), ev: [[0.1, 'cxFall', { obj: ['tijolo', 'vidro', 'tijolo', 'vaso'], n: 9, R: 2.4, gap: 0.07, dmg: 7, kb: 1, up: 0, minor: true, stun: 0.3, doom: 3 }]] },
    { id: 'x05', n: 'Terremoto', type: 'atk', cost: 13, cd: 6, r: [0, 18], d: 'O chão embaixo do adversário treme três vezes; a última joga todo mundo para cima.',
      a: calm(0.8, 1.0), ev: [[0.1, 'cxQuake', { r: 3.2, n: 3, gap: 0.3, dmg: 12, last: 2, kb: 2, up: 4, delay: 0.3 }]] },
    { id: 'x06', n: 'Falha Geológica', type: 'atk', cost: 11, cd: 5, r: [0, 14], d: 'Uma rachadura corre pelo chão de você até o adversário e o engole por um instante.',
      a: point(0.5, 0.7), ev: [[0.1, 'cxRift', { dmg: 26, up: 5, root: 0.8, w: 1.4 }]] },
    { id: 'x07', n: 'Deslizamento', type: 'atk', cost: 14, cd: 6.5, r: [0, 18], d: 'Uma avalanche de pedras desce de um lado e atravessa o adversário, levando tudo.',
      a: calm(0.6, 0.8), ev: [[0.1, 'cxSlide', { dmg: 32, kb: 13, up: 5, w: 2.4, len: 12 }]] },
    { id: 'x08', n: 'Raio em Céu Limpo', type: 'atk', cost: 8, cd: 3, r: [0, 22], d: 'Não tem uma nuvem no céu, mas um raio cai em cima do adversário mesmo assim.',
      a: snap(0.4, 0.6), ev: [[0.1, 'wxBolt', { n: 1, dmg: 26, r: 1.3, kb: 3, up: 2, delay: 0.35, red: true }]] },
    { id: 'x09', n: 'Tropeço Fatal', type: 'atk', cost: 9, cd: 4, r: [0, 12], d: 'O adversário tropeça no próprio pé e cai de cara no chão (perde chi). Em seguida, um vaso cai em cima dele.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxTrip', { range: 12, pow: 1.2, follow: 0.8, doom: 10 }]] },
    { id: 'x10', n: 'Acidente em Cadeia', type: 'atk', cost: 13, cd: 6, r: [0, 22], d: 'Um acidente puxa o outro: quatro desgraças seguidas, cada uma pior, pulando entre os inimigos.',
      a: raise(0.6, 0.8), ev: [[0.1, 'cxDomino', { n: 4, pow: 0.8, gap: 0.4 }]] },
    { id: 'x11', n: 'Ferida Antecipada', type: 'atk', cost: 10, cd: 4, r: [0, 16], d: 'O efeito vem antes da causa: o adversário se machuca agora, sem defesa; só depois aparece o vaso que "causou" a ferida.',
      a: snap(0.3, 0.5), ev: [[0.08, 'cxEffectFirst', { dmg: 28, kb: 3, up: 1, doom: 12 }]] },
    { id: 'x12', n: 'Consequência Adiada', type: 'atk', cost: 12, cd: 9, r: [0, 16], d: 'Por 4s, tudo o que você causar ao adversário fica guardado. No fim chega de uma vez, 35% maior, e derruba.',
      a: point(0.4, 0.6), ev: [[0.1, 'cxDebt', { t: 4, dmg: 14, mul: 1.35 }]] },
    { id: 'x13', n: 'Pedra que Rola', type: 'atk', cost: 9, cd: 3.5, r: [2, 16], d: 'Uma rocha se solta do nada e desce rolando na direção do adversário.',
      a: point(0.3, 0.5), ev: [[0.1, 'cxBoulder', { dmg: 26, kb: 11, up: 4, size: 0.9, spd: 15, len: 16 }]] },
    { id: 'x14', n: 'Cofre Despencando', type: 'atk', cost: 15, cd: 7, r: [0, 18], d: 'Um cofre de ferro despenca do alto. Demora um pouco para cair, mas quem ficar embaixo sente.',
      a: snap(0.6, 0.8), ev: [[0.1, 'cxFall', { obj: 'cofre', dmg: 52, kb: 6, up: 8, heavy: true, r: 1.9, wait: 0.7, lead: 0.6 }]] },
    { id: 'x15', n: 'Chão que Cede', type: 'atk', cost: 10, cd: 5, r: [0, 16], d: 'O chão cede embaixo do adversário: ele afunda, fica preso e se machuca.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxQuake', { r: 1.8, dmg: 22, kb: 0, up: 0, root: 1.2, stun: 0.8, delay: 0.25, shake: 0.4 }]] },
    { id: 'x16', n: 'Tempestade Repentina', type: 'atk', cost: 13, cd: 6, r: [0, 22], d: 'O tempo vira de repente: três raios caem sobre cada inimigo.',
      a: raise(0.8, 1.0), ev: [[0.1, 'wxBolt', { all: true, n: 3, gap: 0.35, dmg: 14, r: 1.3, delay: 0.3, red: true }]] },
    { id: 'x17', n: 'Placa de Rua', type: 'atk', cost: 8, cd: 2.5, r: [0, 20], d: 'Uma placa de rua solta pelo vento cai girando no adversário.',
      a: snap(0.3, 0.5), ev: [[0.1, 'cxFall', { obj: 'placa', dmg: 24, kb: 4, up: 2, doom: 8 }]] },
    { id: 'x18', n: 'Janela Estilhaçada', type: 'atk', cost: 10, cd: 4.5, r: [0, 18], d: 'Uma janela estoura lá em cima e cacos de vidro chovem no adversário, deixando-o lento.',
      a: raise(0.5, 0.7), ev: [[0.1, 'cxFall', { obj: 'vidro', n: 8, R: 1.6, gap: 0.05, dmg: 6, kb: 0.5, up: 0, minor: true, slow: 1.4, stun: 0.25 }]] },
    { id: 'x19', n: 'Maré de Azar', type: 'atk', cost: 9, cd: 5, r: [0, 18], d: 'O adversário fica com azar de verdade: o medidor de azar dele enche muito e uma pequena desgraça já acontece.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxCalam', { n: 1, pow: 0.8 }], [0.12, 'cxJinx', { t: 0.1, doom: 45, label: 'MÁ SORTE' }]] },
    { id: 'x20', n: 'Fio Desencapado', type: 'atk', cost: 11, cd: 5, r: [0, 16], d: 'Um fio de alta tensão cai ao lado do adversário e fica soltando choque no chão por 2,5s.',
      a: point(0.4, 0.6), ev: [[0.1, 'cxWire', { dmg: 18, dps: 14, dur: 2.5 }]] },
    { id: 'x21', n: 'Avalanche', type: 'atk', cost: 13, cd: 6, r: [0, 13], d: 'Uma parede de neve e gelo se solta e varre tudo à sua frente.',
      a: calm(0.5, 0.7), ev: [[0.1, 'fSweep', { kind: 'ice', w: 3.2, len: 13, spd: 13, dmg: 30, kb: 13, up: 5, chill: 2 }]] },
    { id: 'x22', n: 'Meteorito', type: 'atk', cost: 15, cd: 7, r: [0, 20], d: 'Por pura falta de sorte, um meteorito em chamas cai exatamente onde o adversário está.',
      a: raise(0.7, 0.9), ev: [[0.1, 'cxFall', { obj: 'meteoro', dmg: 46, kb: 7, up: 8, heavy: true, r: 2.1, wait: 0.6, burn: 3, burnDps: 8, scale: 1.3 }]] },
    { id: 'x23', n: 'Atração do Desastre', type: 'atk', cost: 13, cd: 7, r: [0, 16], d: 'Todos em volta do adversário são puxados para o mesmo ponto — bem onde um cofre está caindo.',
      a: point(0.5, 0.7), ev: [[0.1, 'cxMagnet', { r: 5, dmg: 34, obj: 'cofre' }]] },
    { id: 'x24', n: 'Ruína Inevitável', type: 'atk', cost: 12, cd: 6, r: [0, 18], d: 'Marca o adversário: em 2s a ruína chega, sem bloqueio nem esquiva possível.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxFate', { t: 2, dmg: 34 }]] },

    // ---------- controle ----------
    { id: 'x25', n: 'Azar Contagioso', type: 'ctl', cost: 11, cd: 9, r: [0, 16], d: 'Por 6s, metade dos golpes do adversário escorrega: causa 60% menos dano e uma desgraça cai em cima dele.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxJinx', { t: 6, ch: 0.5, doom: 15 }]] },
    { id: 'x26', n: 'Destino Fixado', type: 'ctl', cost: 14, cd: 12, r: [0, 18], d: 'O destino do adversário é escrito: em 4s ele recebe 50 de dano mais 15% da vida que já perdeu. Enquanto isso, não consegue ficar invulnerável e anda mais devagar.',
      a: point(0.5, 0.7), ev: [[0.1, 'cxFate', { t: 4, dmg: 50, miss: 0.15, lock: true, slow: 1.5 }]] },
    { id: 'x27', n: 'Passo em Falso', type: 'ctl', cost: 9, cd: 7, r: [0, 14], d: 'Uma armadilha do acaso fica embaixo do adversário: se ele pisar nela nos próximos 6s, uma calamidade acontece e ele fica preso.',
      a: snap(0.3, 0.5), ev: [[0.1, 'cxTrap', { r: 1.6, dur: 6, pow: 1.1, root: 0.8, arm: 0.2 }]] },
    { id: 'x28', n: 'Chão Escorregadio', type: 'ctl', cost: 11, cd: 9, r: [0, 16], d: 'Três armadilhas do acaso em volta do adversário: qualquer passo pode virar acidente.',
      a: calm(0.5, 0.7), ev: [[0.1, 'cxTrap', { r: 1.4, dur: 6, pow: 0.9, arm: 0.3 }], [0.2, 'cxTrap', { r: 1.4, dur: 6, pow: 0.9, arm: 0.6 }], [0.3, 'cxTrap', { r: 1.4, dur: 6, pow: 0.9, arm: 0.9 }]] },
    { id: 'x29', n: 'Nada Dá Certo', type: 'ctl', cost: 14, cd: 13, r: [0, 14], d: 'Tudo dá errado para o adversário: todas as dobras dele ganham mais 2,5s de recarga e ele perde 25 de chi.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxJinx', { t: 3, ch: 0.3, cds: 2.5, chi: 25, label: 'NADA DÁ CERTO' }]] },
    { id: 'x30', n: 'Mau Pressentimento', type: 'ctl', cost: 9, cd: 8, r: [0, 14], d: 'Todos em volta sentem que algo ruim vai acontecer: ficam lentos, perdem chi e o azar deles aumenta.',
      a: calm(0.4, 0.6), ev: [[0.1, 'cxDoom', { v: 40, slow: 2, chi: 15, range: 14 }]] },
    { id: 'x31', n: 'Gato Preto', type: 'ctl', cost: 10, cd: 9, r: [0, 18], d: 'Um mau agouro cruza o caminho dos inimigos: o medidor de azar de todos sobe muito.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxDoom', { v: 65, range: 18 }]] },
    { id: 'x32', n: 'Laço do Destino', type: 'ctl', cost: 10, cd: 8, r: [0, 14], d: 'O chão se abre no caminho até o adversário e prende os pés dele por 1,5s.',
      a: point(0.4, 0.6), ev: [[0.1, 'cxRift', { dmg: 12, up: 0, kb: 0, root: 1.5, w: 1.5, stun: 0.2 }]] },

    // ---------- defesa ----------
    { id: 'x33', n: 'Causa Invertida', type: 'def', cost: 11, cd: 10, r: [0, 40], d: 'Por 4s, os próximos 2 golpes que te acertarem voltam inteiros para quem bateu.',
      a: calm(0.3, 0.5), ev: [[0.05, 'cxInvert', { t: 4, n: 2, mul: 1 }]] },
    { id: 'x34', n: 'Adiar a Dor', type: 'def', cost: 10, cd: 11, r: [0, 40], d: 'Por 3,5s, nenhum golpe te machuca na hora. Depois a dor chega aos poucos, só 55% dela, e nunca mata.',
      a: calm(0.3, 0.5), ev: [[0.05, 'cxPostpone', { t: 3.5, k: 0.55 }]] },
    { id: 'x35', n: 'Ninguém Me Alcança', type: 'def', cost: 12, cd: 12, r: [0, 40], d: 'Por 5s, quem chega perto de você sofre um acidente na hora, e o azar de quem te persegue enche três vezes mais rápido.',
      a: calm(0.4, 0.6), ev: [[0.1, 'cxNoReach', { t: 5, r: 3.2, gap: 1.4, pow: 0.9, armor: 0.15 }]] },
    { id: 'x36', n: 'Sorte Absurda', type: 'def', cost: 9, cd: 10, r: [0, 40], d: 'Por 5s, cada golpe tem 55% de chance de errar por pura sorte, e quem errou leva o troco.',
      a: snap(0.3, 0.5), ev: [[0.05, 'fSense', { t: 5, ch: 0.55, n: 4, counter: 14, kind: 'crimson' }]] },
    { id: 'x37', n: 'Efeito Sem Causa', type: 'def', cost: 10, cd: 12, r: [0, 40], d: 'A ferida perde a causa e deixa de existir: recupera 25 de vida mais metade do dano que você sofreu nos últimos 4s, e se solta de lentidão e prisão.',
      a: calm(0.3, 0.5), ev: [[0.05, 'cxUndo', { base: 25, k: 0.5 }]] },
    { id: 'x38', n: 'Guarda-Chuva do Azar', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'Você recebe 40% menos dano por 3,5s, e o entulho que cai em volta acerta quem estiver perto.',
      a: calm(0.4, 0.6), ev: [[0.05, 'buff', { kind: 'armor', t: 3.5, val: 0.4 }], [0.15, 'cxFall', { all: true, obj: ['tijolo', 'vaso'], n: 3, R: 1.2, gap: 0.15, dmg: 10, kb: 3, up: 1, range: 4 }]] },

    // ---------- movimento ----------
    { id: 'x39', n: 'Passo Antecipado', type: 'mob', cost: 4, cd: 1.6, r: [3, 20], d: 'A sua imagem chega ao destino antes de você: avança 7m num instante.',
      a: [[0, 'dashDive'], [0.2, S, 'sine']], ev: [[0.02, 'cxStep', { d: 7 }]] },
    { id: 'x40', n: 'Recuo Calculado', type: 'mob', cost: 5, cd: 2.5, r: [0, 6], d: 'Some 6m para trás e deixa uma armadilha do acaso onde estava.',
      a: [[0, 'dodge'], [0.2, S, 'sine']], ev: [[0.02, 'cxStep', { to: 'back', d: 6, trapAt: true, trapPow: 0.9 }]] },
    { id: 'x41', n: 'Já Estava Lá', type: 'mob', cost: 8, cd: 4.5, r: [1, 14], d: 'Quando o adversário olha, você já estava nas costas dele, e o golpe já aconteceu.',
      a: [[0, 'dashDive'], [0.12, 'ePunchR', 'snap'], [0.45, S, 'sine']], ev: [[0.02, 'cxStep', { to: 'behind', d: 1.4, hit: { dmg: 20, kb: 8, up: 2, ub: true }, hitDoom: 10 }]] },
    { id: 'x42', n: 'Desvio do Destino', type: 'mob', cost: 4, cd: 1.6, r: [0, 10], d: 'O destino te tira da frente: aparece 5m para o lado.',
      a: [[0, 'dashSide'], [0.2, S, 'sine']], ev: [[0.02, 'cxStep', { to: 'side', d: 5, inv: 0.3 }]] },
    { id: 'x43', n: 'Salto da Sorte', type: 'mob', cost: 5, cd: 3, r: [0, 40], d: 'Um salto alto que, por sorte, flutua.',
      a: [[0, 'aCrouch'], [0.1, 'aLeap', 'out'], [0.5, S, 'sine']], ev: [[0.08, 'leap', { vy: 12.5, fwd: 4, float: 0.6 }]] },
    { id: 'x44', n: 'Troca de Lugar', type: 'mob', cost: 9, cd: 6, r: [1, 14], d: 'Você e o adversário trocam de lugar; na confusão ele tropeça e cai.',
      a: snap(0.25, 0.45), ev: [[0.08, 'cxSwap', { pow: 0.9 }]] },

    // ---------- supremas ----------
    { id: 'x45', n: 'Calamidade', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 40], d: 'SUPREMA: por 6s, acidentes caem sem parar em cima de cada inimigo: vasos, vigas, raios, tremores e tombos.',
      a: calm(1.0, 1.3), sa: true, ev: [[0.15, 'cxReap', { dur: 6, every: 0.7, pow: 0.95 }]] },
    { id: 'x46', n: 'Destino Inevitável', type: 'sup', sup: true, cost: 70, cd: 24, r: [0, 30], d: 'SUPREMA: o destino de todos os inimigos é selado. Em 2,5s cada um recebe 45 de dano mais 20% da vida que já perdeu, sem defesa possível.',
      a: point(1.0, 1.3), sa: true, ev: [[0.15, 'cxDoomAll', { t: 2.5, dmg: 45, miss: 0.2 }]] },
    { id: 'x47', n: 'Cidade em Colapso', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 30], d: 'SUPREMA: um prédio inteiro desmorona sobre cada inimigo — entulho, vidro, vigas e, no fim, um cofre.',
      a: raise(1.2, 1.5), sa: true, ev: [[0.15, 'cxCity', { dmg: 8, fin: 42 }]] },
    { id: 'x48', n: 'Grande Terremoto', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 14], d: 'SUPREMA: um terremoto enorme sacode tudo em volta de você cinco vezes, jogando todos para o alto.',
      a: calm(1.4, 1.7), sa: true, ev: [[0.15, 'cxQuake', { at: 'self', r: 9, n: 5, gap: 0.35, dmg: 12, last: 2.2, kb: 3, up: 5, shake: 0.8 }]] },
    { id: 'x49', n: 'Perseguição Inútil', type: 'sup', sup: true, cost: 60, cd: 24, r: [0, 40], d: 'SUPREMA: por 8s, perseguir você é inútil. Quem chega perto sofre acidentes seguidos, os 3 próximos golpes voltam para quem bateu e você recebe 30% menos dano.',
      a: calm(0.8, 1.1), sa: true, ev: [[0.1, 'cxNoReach', { t: 8, r: 4, gap: 0.9, pow: 1, armor: 0.3, invert: 3 }]] },

    // ---------- extras ----------
    { id: 'x50', n: 'Armadilha do Acaso', type: 'ctl', cost: 7, cd: 5, r: [0, 40], d: 'Deixa uma armadilha do acaso aos seus pés: quem vier atrás de você e pisar nela sofre uma calamidade.',
      a: snap(0.25, 0.45), ev: [[0.08, 'cxTrap', { at: 'self', r: 1.6, dur: 8, pow: 1.2, root: 0.6, arm: 0.5 }]] },
    { id: 'x51', n: 'Dívida Cobrada', type: 'atk', cost: 11, cd: 6, r: [0, 18], d: 'Cobra o azar acumulado do adversário: uma viga (ou um cofre, se o azar for grande) cai com dano proporcional ao medidor, que zera.',
      a: snap(0.4, 0.6), ev: [[0.1, 'cxCollect', { dmg: 14, k: 0.45 }]] },
    { id: 'x52', n: 'Golpe de Misericórdia do Acaso', type: 'atk', cost: 12, cd: 5.5, r: [0, 22], d: 'Duas calamidades seguidas no adversário, escolhidas pelo acaso.',
      a: raise(0.5, 0.7), ev: [[0.1, 'cxCalam', { n: 2, gap: 0.5, pow: 1.1 }]] },
  ];
  G.MOVELIST.causa.sort((a, b) => a.id.localeCompare(b.id));
})();
