// 52 GOLPES DO CLIMA (stand "Estação", que manda no tempo atmosférico) + combo básico
// Raios, chuva, granizo, sapos caindo do céu, neblina, tornados, arco-íris, ar rarefeito, umidade, calor e frio,
// miragens, bolhas de nuvem que estouram e o "tempo de raio" (uma nuvem negra persegue o alvo e descarrega).
(function () {
  const S = 'wxStance';
  const call = (t1, t2) => [[0, S], [0.1, 'tCall', 'out'], [t1, 'tCall'], [t2, S, 'sine']];
  const point = (t1, t2) => [[0, S], [0.1, 'hFinger', 'snap'], [t1, 'hFinger'], [t2, S, 'sine']];
  const sky = (t1, t2) => [[0, S], [0.12, 'wxSky', 'io'], [t1, 'wxSky'], [t2, S, 'sine']];
  const raise = (t1, t2) => [[0, S], [0.15, 'hRaise', 'io'], [t1, 'hRaise'], [t2, S, 'sine']];
  const toss = (t1, t2) => [[0, S], [0.08, 'eThrowWind', 'out'], [0.16, 'eThrow', 'snap'], [t1, 'eThrow'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.weather = [
    { id: 'cb1', n: 'Soco Nublado', a: [[0, S], [0.06, 'hFinger', 'snap'], [0.28, S, 'sine']], ev: [[0.02, 'wxPunch', { reach: 1.9, dmg: 16, kb: 2, t: 0.09, after: 0.18, fx: 'wind' }]] },
    { id: 'cb2', n: 'Soco de Garoa', a: [[0, 'hFinger'], [0.08, '~hFinger', 'snap'], [0.3, S, 'sine']], ev: [[0.02, 'wxPunch', { reach: 1.9, dmg: 18, kb: 3, pose: 'ePunchL', t: 0.09, after: 0.18, fx: 'water', wet: 2 }]] },
    { id: 'cb3', n: 'Chute Trovejante', a: [[0, '~hFinger'], [0.12, 'tCall', 'out'], [0.24, 'hFinger', 'snap'], [0.5, S, 'sine']], ev: [[0.04, 'wxPunch', { reach: 2.0, dmg: 22, kb: 13, up: 3, kick: true, t: 0.16, after: 0.24, fx: 'zap' }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.weather = [
    // ---------- ataque ----------
    { id: 'c01', n: 'Soco Trovejante', type: 'atk', cost: 7, cd: 1.5, r: [0, 3.2], d: 'O stand aparece com o punho carregado de eletricidade: um soco pesado que dá choque (35% a mais em quem estiver molhado).',
      a: point(0.3, 0.5), ev: [[0.02, 'wxPunch', { dmg: 34, kb: 9, up: 2, heavy: true, t: 0.1, fx: 'zap' }]] },
    { id: 'c02', n: 'Rajada de Tempestade', type: 'atk', cost: 13, cd: 5, r: [0, 3.2], d: 'Socos que caem como uma chuva grossa, molhando o adversário, e um raio no soco final.',
      a: call(1.0, 1.2), ev: [[0.05, 'wxRush', { dur: 1.1, dmg: 4, fin: 30, wet: true }]] },
    { id: 'c03', n: 'Raio Certeiro', type: 'atk', cost: 7, cd: 2.2, r: [2, 22], d: 'Uma sombra escura aparece sob o adversário e um raio cai do céu em cima dele.',
      a: sky(0.45, 0.65), ev: [[0.1, 'wxBolt', { n: 1, dmg: 28, r: 1.4, kb: 4, up: 3, delay: 0.42 }]] },
    { id: 'c04', n: 'Trovoada Tripla', type: 'atk', cost: 12, cd: 5, r: [2, 22], d: 'Três raios seguidos perseguem o adversário.',
      a: sky(0.9, 1.1), ev: [[0.1, 'wxBolt', { n: 3, gap: 0.32, dmg: 17, r: 1.3, kb: 2, up: 1, delay: 0.35 }]] },
    { id: 'c05', n: 'Corrente em Cadeia', type: 'atk', cost: 10, cd: 3.5, r: [0, 11], d: 'Um relâmpago sai da mão e salta de inimigo em inimigo (no 1x1 acerta o mesmo alvo várias vezes, mais fraco).',
      a: point(0.45, 0.65), ev: [[0.12, 'wxChain', { n: 4, dmg: 18, range: 11 }]] },
    { id: 'c06', n: 'Granizo', type: 'atk', cost: 10, cd: 4, r: [2, 20], d: 'Pedras de gelo caem numa área em volta do adversário, machucando e deixando lento.',
      a: sky(0.5, 0.7), ev: [[0.12, 'wxHail', { n: 16, dmg: 6, R: 2.6 }]] },
    { id: 'c07', n: 'Pedra de Gelo Gigante', type: 'atk', cost: 13, cd: 6, r: [2, 18], d: 'Uma única pedra de granizo do tamanho de um carro despenca em cima do adversário.',
      a: sky(0.6, 0.8), ev: [[0.12, 'wxHail', { big: true, dmg: 44, r: 2, size: 1.1 }]] },
    { id: 'c08', n: 'Chuva de Sapos', type: 'atk', cost: 11, cd: 5, r: [2, 20], d: 'O céu despeja sapos em cima do adversário. Cada um machuca pouco, mas deixa o chão escorregadio e lento.',
      a: sky(0.6, 0.8), ev: [[0.12, 'wxFrogs', { n: 14, dmg: 7, R: 2.4, slow: 1.2 }]] },
    { id: 'c09', n: 'Bolha de Trovão', type: 'atk', cost: 8, cd: 2.8, r: [2, 18], d: 'Uma bolinha de nuvem escura sai da mão, flutua atrás do adversário e estoura num raio.',
      a: toss(0.3, 0.5), ev: [[0.12, 'wxCloud', { n: 1, kind: 'thunder', dmg: 26, r: 1.8 }]] },
    { id: 'c10', n: 'Cacho de Bolhas', type: 'atk', cost: 12, cd: 5, r: [2, 16], d: 'Três bolhas de nuvem (trovão, chuva e frio) flutuam até os inimigos e estouram, cada uma com seu clima.',
      a: toss(0.4, 0.6), ev: [[0.12, 'wxCloud', { n: 3, kinds: ['thunder', 'rain', 'cold'], dmg: 16, r: 1.8, multi: true }]] },
    { id: 'c11', n: 'Tempo de Raio', type: 'atk', cost: 15, cd: 7, r: [0, 24], d: 'Uma nuvem negra nasce sobre o adversário e o segue por 1,6s carregando. Depois descarrega um raio enorme que derruba.',
      a: sky(0.7, 0.9), ev: [[0.12, 'wxTempo', { dmg: 46, r: 2, dur: 1.6 }]] },
    { id: 'c12', n: 'Funil de Vento', type: 'atk', cost: 10, cd: 4.5, r: [0, 12], d: 'Um tornado nasce do seu lado e persegue o adversário, levantando e cortando.',
      a: call(0.5, 0.7), ev: [[0.1, 'fTwisters', { n: 1, dur: 3, r: 1.4, dmg: 9, maxHits: 4, up: 5 }]] },
    { id: 'c13', n: 'Três Redemoinhos', type: 'atk', cost: 14, cd: 7, r: [0, 12], d: 'Três tornados saem em leque e caçam os inimigos.',
      a: raise(0.6, 0.8), ev: [[0.1, 'fTwisters', { n: 3, dur: 3.2, r: 1.3, dmg: 6, maxHits: 3, up: 4 }]] },
    { id: 'c14', n: 'Vendaval', type: 'atk', cost: 9, cd: 4, r: [0, 12], d: 'Uma parede de vento varre em linha reta e arremessa todos para longe.',
      a: call(0.4, 0.6), ev: [[0.1, 'fSweep', { kind: 'wind', w: 3, len: 13, spd: 16, dmg: 20, kb: 16, up: 4 }]] },
    { id: 'c15', n: 'Implosão de Pressão', type: 'atk', cost: 12, cd: 5.5, r: [0, 14], d: 'O ar em volta do adversário é sugado de uma vez: todos são puxados para o centro e a pressão implode.',
      a: point(0.6, 0.8), ev: [[0.1, 'wxPressure', { r: 3.6, dmg: 32, pull: 5, delay: 0.55 }]] },
    { id: 'c16', n: 'Lança de Gelo', type: 'atk', cost: 7, cd: 2, r: [3, 22], d: 'Um pingente de gelo afiado disparado como uma bala: deixa lento.',
      a: toss(0.3, 0.5), ev: [[0.12, 'wxShot', { kind: 'ice', dmg: 22, kb: 3, spd: 28, chill: 2 }]] },
    { id: 'c17', n: 'Onda de Calor', type: 'atk', cost: 10, cd: 5, r: [0, 4.5], d: 'O ar em volta esquenta de repente e explode numa onda de calor que queima.',
      a: raise(0.4, 0.6), ev: [[0.12, 'fNova', { at: 'self', r: 4.5, dmg: 22, kb: 10, up: 3, kind: 'fire', burn: 3, burnDps: 8 }]] },
    { id: 'c18', n: 'Martelo de Chuva', type: 'atk', cost: 11, cd: 4, r: [0, 3], d: 'O stand desce os dois punhos com o peso de uma tromba d’água e racha o chão. Molha o adversário.',
      a: call(0.5, 0.7), ev: [[0.02, 'wxPunch', { pose: 'eSlam', wind: 'eHammerUp', dmg: 40, kb: 4, up: 8, heavy: true, t: 0.2, fx: 'water', wet: 4, crack: true }]] },
    { id: 'c19', n: 'Chute do Vendaval', type: 'atk', cost: 9, cd: 3, r: [0, 3], d: 'Um chute com uma rajada de vento atrás: arremessa longe.',
      a: call(0.4, 0.6), ev: [[0.02, 'wxPunch', { kick: true, dmg: 28, kb: 16, up: 4, t: 0.14, fx: 'wind' }]] },
    { id: 'c20', n: 'Relâmpago Horizontal', type: 'atk', cost: 9, cd: 3, r: [2, 24], d: 'Um raio disparado na horizontal, rápido demais para desviar, que atravessa todos na linha.',
      a: point(0.3, 0.5), ev: [[0.1, 'wxShot', { kind: 'bolt', dmg: 20, kb: 4, spd: 55, pierce: true, life: 0.6 }]] },
    { id: 'c21', n: 'Tromba-d’Água', type: 'atk', cost: 12, cd: 5, r: [0, 16], d: 'Uma coluna de água sobe do chão embaixo do adversário e o joga para o alto, encharcado.',
      a: sky(0.5, 0.7), ev: [[0.12, 'fNova', { r: 2.2, dmg: 30, kb: 2, up: 10, heavy: true, kind: 'water', pillar: true, delay: 0.4 }], [0.6, 'wxZone', { kind: 'humid', r: 2.2, dur: 1.5 }]] },
    { id: 'c22', n: 'Microexplosão', type: 'atk', cost: 12, cd: 5.5, r: [0, 16], d: 'Uma coluna de ar despenca do céu como um martelo e esmaga todos no chão.',
      a: sky(0.5, 0.7), ev: [[0.12, 'fNova', { r: 3, dmg: 34, kb: 3, up: 0, heavy: true, kind: 'wind', pillar: true, delay: 0.45, shake: 0.6 }]] },
    { id: 'c23', n: 'Gotas Perfurantes', type: 'atk', cost: 8, cd: 2.5, r: [2, 18], d: 'Cinco gotas de chuva endurecidas disparadas em leque: molham quem acertam.',
      a: toss(0.3, 0.5), ev: [[0.12, 'wxShot', { kind: 'water', n: 5, spread: 0.06, dmg: 8, kb: 1, spd: 30, wet: 3 }]] },
    { id: 'c24', n: 'Raio Globular', type: 'atk', cost: 12, cd: 5.5, r: [2, 16], d: 'Uma esfera de eletricidade flutua até o adversário dando choques em quem passa perto e explode no fim.',
      a: toss(0.4, 0.6), ev: [[0.12, 'wxCloud', { n: 1, kind: 'ball', dmg: 24, zdmg: 4, spd: 4.5, life: 3.4, r: 2 }]] },

    // ---------- controle ----------
    { id: 'c25', n: 'Neblina', type: 'ctl', cost: 10, cd: 9, r: [0, 6], d: 'Uma neblina espessa nasce em volta de você por 5s: quem está dentro fica cego, e enquanto você estiver nela o adversário perde você de vista.',
      a: raise(0.4, 0.6), ev: [[0.1, 'wxZone', { kind: 'fog', at: 'self', r: 4.5, dur: 5 }]] },
    { id: 'c26', n: 'Garoa Pesada', type: 'ctl', cost: 9, cd: 7, r: [0, 18], d: 'Uma nuvem de chuva para em cima do adversário e o segue: ele fica molhado (leva mais dano de raio) e lento.',
      a: sky(0.4, 0.6), ev: [[0.1, 'wxZone', { kind: 'rain', follow: 'target', r: 3, dur: 4.5, chase: 2.2 }]] },
    { id: 'c27', n: 'Ar Rarefeito', type: 'ctl', cost: 12, cd: 9, r: [0, 16], d: 'O ar some em volta do adversário: ele fica sem fôlego, perde chi, anda devagar e se machuca aos poucos.',
      a: point(0.5, 0.7), ev: [[0.1, 'wxZone', { kind: 'thin', follow: 'target', r: 2.6, dur: 4, dmg: 4, chi: 6, chase: 3 }]] },
    { id: 'c28', n: 'Frente Fria', type: 'ctl', cost: 10, cd: 8, r: [0, 16], d: 'Uma massa de ar gelado cai sobre a área: todos ficam lentos e, de vez em quando, congelam no lugar.',
      a: sky(0.5, 0.7), ev: [[0.1, 'wxZone', { kind: 'cold', r: 3.6, dur: 4, dmg: 4 }]] },
    { id: 'c29', n: 'Umidade Sufocante', type: 'ctl', cost: 9, cd: 8, r: [0, 16], d: 'O ar fica tão úmido em volta do adversário que pesa: ele fica molhado, lento e cansado (perde chi).',
      a: point(0.4, 0.6), ev: [[0.1, 'wxZone', { kind: 'humid', follow: 'target', r: 2.8, dur: 4.5, chase: 2.5 }]] },
    { id: 'c30', n: 'Céu Escuro', type: 'ctl', cost: 11, cd: 10, r: [0, 10], d: 'Nuvens negras cobrem tudo e um relâmpago cega: todos em até 10m ficam cegos e erram por 2,5s.',
      a: sky(0.4, 0.6), ev: [[0.1, 'fNova', { at: 'self', r: 10, dmg: 6, kb: 2, kind: 'wind', blind: 2.5, shake: 0.2 }], [0.12, 'wxBolt', { n: 1, dmg: 8, r: 1.2, delay: 0 }]] },
    { id: 'c31', n: 'Vento Contrário', type: 'ctl', cost: 9, cd: 8, r: [0, 14], d: 'Um vento forte sopra contra o adversário por 3,5s, empurrando-o para longe de você e deixando-o lento.',
      a: call(0.5, 0.7), ev: [[0.1, 'wxZone', { kind: 'headwind', follow: 'target', r: 2.8, dur: 3.5, push: 3.2, chase: 4, onTick: null }], [0.12, 'wxZone', { kind: 'thin', follow: 'target', r: 2.4, dur: 3.5, chi: 2, chase: 4 }]] },
    { id: 'c32', n: 'Geada', type: 'ctl', cost: 11, cd: 8, r: [0, 14], d: 'A temperatura despenca em volta do adversário: ele congela no lugar por 1,3s e a casca de gelo estoura.',
      a: point(0.4, 0.6), ev: [[0.12, 'wxFreeze', { r: 2.2, hold: 1.3, dmg: 24 }]] },

    // ---------- defesa ----------
    { id: 'c33', n: 'Armadura de Nuvem', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'Nuvens se enrolam no seu corpo: absorvem até 110 de dano por 5s.',
      a: raise(0.4, 0.6), ev: [[0.1, 'wxSuit', { hp: 110, t: 5 }]] },
    { id: 'c34', n: 'Muralha de Ar', type: 'def', cost: 10, cd: 10, r: [0, 40], d: 'Uma parede de ar comprimido em volta de você por 3,5s: projéteis voltam, você recebe 30% menos dano e quem está colado é arremessado.',
      a: call(0.4, 0.6), ev: [[0.08, 'wxWall', { t: 3.5, val: 0.3, r: 3.2, dmg: 10 }]] },
    { id: 'c35', n: 'Para-Raios', type: 'def', cost: 10, cd: 11, r: [0, 40], d: 'Por 6s, os próximos 3 que te acertarem de perto levam um raio na cabeça.',
      a: sky(0.4, 0.6), ev: [[0.1, 'wxRod', { t: 6, n: 3, dmg: 26, armor: 0.15 }]] },
    { id: 'c36', n: 'Céu Limpo', type: 'def', cost: 9, cd: 11, r: [0, 40], d: 'As nuvens se abrem e o sol aparece: tira lentidão, prisão, cegueira e dano contínuo e cura 45.',
      a: sky(0.4, 0.6), ev: [[0.1, 'wxClear', { hp: 45 }]] },
    { id: 'c37', n: 'Arco-Íris', type: 'def', cost: 12, cd: 13, r: [0, 40], d: 'Um arco-íris se abre sobre você: recupera 80 de vida em 5s e seus golpes causam 15% a mais.',
      a: raise(0.5, 0.7), ev: [[0.1, 'wxRainbow', { hp: 80, t: 5, power: 0.15 }]] },
    { id: 'c38', n: 'Olho do Furacão', type: 'def', cost: 12, cd: 12, r: [0, 40], d: 'Você fica no olho de um furacão por 4s: recebe 45% menos dano e os ventos empurram e cortam quem chega perto.',
      a: raise(0.4, 0.6), ev: [[0.1, 'wxEye', { t: 4, val: 0.45, dmg: 5 }]] },

    // ---------- movimento ----------
    { id: 'c39', n: 'Corrente de Vento', type: 'mob', cost: 4, cd: 1.6, r: [3, 20], d: 'Uma corrente de vento te leva 7m para frente, sem ser tocado.',
      a: [[0, 'dashDive'], [0.25, S, 'sine']], ev: [[0.02, 'wxRide', { dist: 7 }]] },
    { id: 'c40', n: 'Degrau de Nuvem', type: 'mob', cost: 5, cd: 3, r: [0, 40], d: 'Você pisa numa nuvem que surge do nada: um salto alto que flutua.',
      a: [[0, 'aCrouch'], [0.1, 'aLeap', 'out'], [0.5, S, 'sine']], ev: [[0.08, 'wxCloudStep', { vy: 12.5, fwd: 4, float: 0.7 }]] },
    { id: 'c41', n: 'Viagem do Raio', type: 'mob', cost: 8, cd: 4.5, r: [1, 14], d: 'Você vira um raio, aparece atrás do adversário e o stand já acerta um choque.',
      a: [[0, 'dashDive'], [0.15, 'hFinger', 'snap'], [0.45, S, 'sine']], ev: [[0.02, 'wxBoltStep', { d: 1.4, hit: { dmg: 20, kb: 8, up: 2 } }]] },
    { id: 'c42', n: 'Recuo na Neblina', type: 'mob', cost: 5, cd: 3, r: [0, 6], d: 'Salta 6m para trás e deixa uma neblina no lugar que cega quem entrar.',
      a: [[0, 'dodge'], [0.25, S, 'sine']], ev: [[0.02, 'wxZone', { kind: 'fog', at: 'self', r: 2.6, dur: 3 }], [0.03, 'wxRide', { dir: 'back', dist: 6 }]] },
    { id: 'c43', n: 'Miragem', type: 'mob', cost: 8, cd: 8, r: [0, 40], d: 'O ar quente deixa uma miragem sua no lugar e você escorrega 5m para o lado. Por 3s o adversário mira na miragem.',
      a: [[0, 'dashSide'], [0.25, S, 'sine']], ev: [[0.02, 'wxMirage', { t: 3, d: 5 }]] },
    { id: 'c44', n: 'Ponte do Arco-Íris', type: 'mob', cost: 8, cd: 5, r: [3, 12], d: 'Um arco-íris te leva num salto até o adversário; você cai com um clarão que acerta todos em volta.',
      a: [[0, 'aCrouch'], [0.1, 'aLeap', 'out'], [0.6, S, 'sine']], ev: [[0.06, 'wxRainbowLeap', { fwd: 9, r: 2.8, dmg: 24 }]] },

    // ---------- supremas ----------
    { id: 'c45', n: 'Tempestade Perfeita', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 40], d: 'SUPREMA: o céu escurece por 7s. Chove em todos (molhados e lentos) e raios caem sem parar em cima de cada inimigo.',
      a: sky(1.2, 1.5), sa: true, ev: [[0.15, 'wxStorm', { dur: 7, dmg: 16, every: 0.75 }]] },
    { id: 'c46', n: 'Dilúvio de Sapos', type: 'sup', sup: true, cost: 60, cd: 20, r: [0, 24], d: 'SUPREMA: um dilúvio de sapos cai sobre cada inimigo e, no fim, um sapo gigante despenca em cima dele.',
      a: sky(1.3, 1.6), sa: true, ev: [[0.15, 'wxFrogs', { all: true, n: 26, dmg: 5, R: 3, gap: 0.06, slow: 2, king: 40 }]] },
    { id: 'c47', n: 'Supercélula', type: 'sup', sup: true, cost: 70, cd: 24, r: [0, 30], d: 'SUPREMA: um tornado gigante caça os inimigos por 5s enquanto raios caem em todos eles.',
      a: raise(1.2, 1.5), sa: true, ev: [[0.15, 'fTwisters', { n: 1, dur: 5, r: 2.8, dmg: 9, maxHits: 9, tick: 0.4, spd: 5, up: 6 }], [0.4, 'wxBolt', { all: true, n: 4, gap: 1, dmg: 16, r: 1.4, delay: 0.35 }]] },
    { id: 'c48', n: 'Prisma Pesado', type: 'sup', sup: true, cost: 65, cd: 22, r: [0, 14], d: 'SUPREMA: um arco-íris enorme cobre a arena. A luz atravessa todos em até 14m: causam 35% menos dano por 6s, ficam lentos e perdem chi.',
      a: raise(1.0, 1.3), sa: true, ev: [[0.2, 'wxPrism', { R: 14, dmg: 26, t: 6, val: 0.35, slow: 3, drain: 35 }]] },
    { id: 'c49', n: 'Zero Absoluto', type: 'sup', sup: true, cost: 70, cd: 22, r: [0, 16], d: 'SUPREMA: uma nevasca instantânea congela todos em até 16m por 1,8s; depois o gelo estoura com força.',
      a: raise(1.1, 1.4), sa: true, ev: [[0.2, 'wxAbsZero', { R: 16, hold: 1.8, dmg: 48 }]] },

    // ---------- extras ----------
    { id: 'c50', n: 'Previsão do Tempo', type: 'def', cost: 9, cd: 11, r: [0, 40], d: 'Você sabe de onde o vento vem: por 5s cada golpe tem 55% de chance de errar sozinho, e quem errou leva um choque.',
      a: [[0, S], [0.15, 'wxSky', 'io'], [0.4, 'wxSky'], [0.6, S, 'sine']], ev: [[0.1, 'fSense', { t: 5, ch: 0.55, n: 4, counter: 14, kind: 'wind' }]] },
    { id: 'c51', n: 'Nevasca', type: 'atk', cost: 12, cd: 5.5, r: [0, 16], d: 'Três rajadas de neve cortante explodem em cima do adversário, uma depois da outra, deixando-o lento.',
      a: sky(0.8, 1.0), ev: [[0.12, 'fNova', { r: 2.8, n: 3, gap: 0.3, dmg: 12, last: 1.6, kb: 3, kind: 'ice', chill: 1.5, delay: 0.3 }]] },
    { id: 'c52', n: 'Bolha de Calor', type: 'atk', cost: 9, cd: 3.5, r: [2, 16], d: 'Uma bolha de ar quente flutua até o adversário e estoura queimando.',
      a: toss(0.3, 0.5), ev: [[0.12, 'wxCloud', { n: 1, kind: 'heat', dmg: 20, r: 1.8 }]] },
  ];
  G.MOVELIST.weather.sort((a, b) => a.id.localeCompare(b.id));
})();
