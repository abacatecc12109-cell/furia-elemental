// 92 GOLPES DO OMNITRIX + combo básico. Cada golpe começa com o tapa no relógio (brilho verde) e vira um alienígena:
// Chama, XLR8, Diamante, Quatro Braços, Lobisomem, Múmia, Frankenstrike, Insectóide, Ultra-T, Bala de Canhão, Alien X e Atômico X.
// Repetir a mesma forma dá DOMÍNIO (+10% de dano por 3s). A forma dura alguns segundos e o relógio apita vermelho ao voltar.
(function () {
  const S = 'oStance';
  // tapa no relógio e depois a pose do golpe
  const W = (pose, t1, t2, e = 'snap') => [[0, S], [0.07, 'oWatch', 'snap'], [0.17, pose, e], [t1, pose], [t2, S, 'sine']];
  // Gwen: sem tapa no relógio, Ben só aponta enquanto ela lança
  const GW = (pose, t) => [[0, S], [0.12, pose, 'io'], [t - 0.15, pose], [t, S, 'sine']];
  const W2 = (p1, p2, t1, t2, t3) => [[0, S], [0.07, 'oWatch', 'snap'], [0.17, p1, 'io'], [t1, p2, 'snap'], [t2, p2], [t3, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.omni = [
    { id: 'ob1', n: 'Soco do Ben', a: [[0, S], [0.05, 'ePunchR', 'snap'], [0.25, S, 'sine']], ev: [[0.05, 'oMelee', { kind: 'cur', dmg: 14, kb: 2 }]] },
    { id: 'ob2', n: 'Chute de Herói', a: [[0, 'ePunchR'], [0.08, 'eFrontKick', 'snap'], [0.3, S, 'sine']], ev: [[0.08, 'oMelee', { kind: 'cur', reach: 1.3, dmg: 16, kb: 3 }]] },
    { id: 'ob3', n: 'Tapa no Relógio', a: [[0, 'eFrontKick'], [0.08, 'oWatch', 'snap'], [0.2, 'eHammerUp', 'io'], [0.3, 'eSlam', 'snap'], [0.52, S, 'sine']],
      ev: [[0.09, 'oForm', { f: 'four', dur: 1.6 }], [0.3, 'oMelee', { kind: 'punch', reach: 1.3, rad: 1.3, dmg: 22, kb: 10, up: 3 }]] },
  ];
  // [id, forma, nome, tipo, chi, recarga, alcance, descrição, animação, eventos, extra]
  const L = [
    // ---------- CHAMA (fogo) ----------
    ['o01', 'heat', 'Bola de Fogo do Chama', 'atk', 6, 2, [2, 20], 'Vira o Chama e arremessa uma bola de fogo.', W('fBolt', 0.4, 0.55), [[0.2, 'oShot', { kind: 'fire', size: 0.42, spd: 24, dmg: 22, burn: 1.5 }]]],
    ['o02', 'heat', 'Lança-Chamas', 'atk', 9, 3.5, [0, 7], 'Solta um jato de fogo contínuo à frente.', W('fBreath', 0.85, 1.0), [[0.2, 'oCone', { kind: 'fire', len: 6.5, ang: 0.45, n: 6, gap: 0.1, dmg: 6, kb: 1, minor: false, burn: 1 }]]],
    ['o03', 'heat', 'Voo Flamejante', 'mob', 6, 3, [0, 16], 'Voa como um cometa de fogo até o alvo e explode ao descer.', W('oFly', 0.7, 0.85), [[0.18, 'oDash', { kind: 'fire', to: 'target', dist: 10, spd: 18, lift: 2.2, dmg: 12, kb: 4, endNova: { r: 2.4, dmg: 16, kb: 8, up: 4 } }]], { noLock: true }],
    ['o04', 'heat', 'Supernova', 'atk', 12, 5, [0, 4], 'Explode em chamas para todos os lados.', W2('fCharge', 'aArmsOut', 0.45, 0.6, 0.8), [[0.45, 'oNova', { kind: 'fire', r: 4.2, dmg: 34, kb: 11, up: 6, burn: 2 }]]],
    // ---------- XLR8 (velocidade) ----------
    ['o05', 'xlr8', 'Investida XLR8', 'atk', 6, 2.5, [0, 12], 'Atravessa o alvo numa corrida supersônica.', W('dashDive', 0.5, 0.65), [[0.18, 'oDash', { kind: 'speed', to: 'behind', dist: 9, spd: 34, dmg: 18, kb: 6 }]], { noLock: true }],
    ['o06', 'xlr8', 'Redemoinho Veloz', 'ctl', 9, 5, [0, 12], 'Corre em círculos em volta do alvo e cria um redemoinho que puxa e levanta.', W('aCircle1', 0.5, 0.65), [[0.2, 'oZone', { kind: 'tornado', at: 'target', r: 2.6, dur: 2.2, tick: 0.35, dmg: 4, pull: 0.9, endBoom: { r: 2.8, dmg: 12, up: 8, kb: 4 } }]]],
    ['o07', 'xlr8', 'Mil Golpes', 'atk', 10, 4, [0, 10], 'Pisca em volta do alvo batendo seis vezes.', W('ePunchR', 0.85, 1.0), [[0.18, 'oMelee', { kind: 'speed', blink: true, n: 6, gap: 0.1, dmg: 6, kb: 1, lastKb: 9, lastDmg: 12 }]], { noLock: true }],
    ['o08', 'xlr8', 'Fuga Supersônica', 'def', 4, 3, [0, 30], 'Some para trás tão rápido que nada o acerta.', W('dashDive', 0.4, 0.55), [[0.16, 'oDash', { kind: 'speed', dir: 'back', to: 'fwd', dist: 8, spd: 40, inv: 0.5 }]], { noLock: true }],
    // ---------- DIAMANTE (cristal) ----------
    ['o09', 'diamond', 'Muro de Cristal', 'def', 6, 5, [0, 30], 'Ergue um muro de cristal que bloqueia golpes e tiros.', W('eWallRise', 0.4, 0.55), [[0.2, 'oWall', { dist: 1.8, w: 2.8, h: 2.4, life: 5, hp: 200, dmg: 10, up: 6 }]]],
    ['o10', 'diamond', 'Prisão de Cristal', 'ctl', 9, 6, [0, 14], 'Cristais brotam em volta do alvo e o prendem; depois estilhaçam.', W('ePalmGround', 0.45, 0.6), [[0.2, 'oCage', { range: 15, dur: 1.7, dmg: 22 }]]],
    ['o11', 'diamond', 'Lanças de Cristal', 'atk', 8, 3, [2, 18], 'Cinco lanças de cristal em leque que atravessam todos.', W('aDoublePalm', 0.4, 0.55), [[0.2, 'oShot', { kind: 'crystal', n: 5, spread: 0.13, spd: 26, size: 0.26, dmg: 11, pierce: true, kb: 4 }]]],
    ['o12', 'diamond', 'Rampa de Cristal', 'mob', 6, 3.5, [0, 14], 'Cria uma rampa de cristal, salta por ela e cai em cima do alvo com espinhos.', W('aLeap', 0.85, 1.0), [[0.18, 'oLeap', { ramp: true, vy: 11, fwd: 11, slam: { kind: 'crystal', r: 2.6, dmg: 22, kb: 6, up: 6 }, spikes: { n: 6, rad: 2.2, w: 0.7, h: 1.2, dmg: 8, up: 4 } }]], { noLock: true }],
    ['o13', 'diamond', 'Trilha de Espinhos', 'ctl', 8, 4, [0, 14], 'Uma fileira de espinhos de cristal corre pelo chão até o alvo.', W('ePalmGround', 0.45, 0.6), [[0.2, 'oSpikes', { n: 10, step: 1.15, w: 0.85, h: 1.7, dmg: 20, up: 8, kb: 3 }]]],
    // ---------- QUATRO BRAÇOS (força) ----------
    ['o14', 'four', 'Arremesso de Rocha', 'atk', 9, 3.5, [3, 20], 'Arranca uma rocha do chão e arremessa em arco.', W2('eLiftHigh', 'eThrow', 0.4, 0.5, 0.7), [[0.4, 'oShot', { kind: 'rock', size: 0.75, spd: 15, arc: 16, dmg: 28, kb: 9, up: 4, boom: 2.2, boomDmg: 14 }]]],
    ['o15', 'four', 'Soco no Chão', 'ctl', 10, 4.5, [0, 6], 'Esmurra o chão com os quatro punhos: o tremor joga todos para cima.', W2('eHammerUp', 'eSlam', 0.4, 0.55, 0.75), [[0.4, 'oNova', { kind: 'quake', r: 5, dmg: 22, kb: 6, up: 9 }]]],
    ['o16', 'four', 'Quádruplo Soco', 'atk', 8, 3, [0, 3], 'Quatro socos seguidos, um de cada braço; o último arremessa.', [[0, S], [0.07, 'oWatch', 'snap'], [0.17, 'ePunchR', 'snap'], [0.3, 'ePunchL', 'snap'], [0.43, 'ePunchR', 'snap'], [0.56, 'eUpperR', 'snap'], [0.78, S, 'sine']], [[0.18, 'oMelee', { kind: 'punch', n: 4, gap: 0.13, dmg: 9, kb: 0.5, stun: 0.4, rad: 1.4, lastKb: 12, lastUp: 4, lastDmg: 14 }]]],
    ['o17', 'four', 'Palmas Trovejantes', 'ctl', 8, 4, [0, 8], 'Bate as quatro mãos: uma onda de choque empurra e atordoa.', W('oClap', 0.4, 0.55), [[0.2, 'oCone', { kind: 'sonic', len: 8, ang: 0.6, dmg: 16, kb: 14, stun: 0.6 }]]],
    // ---------- LOBISOMEM (som) ----------
    ['o18', 'wolf', 'Uivo Sônico', 'ctl', 9, 4.5, [0, 9], 'Uiva três vezes: ondas sônicas em cone que atordoam e deixam lento.', W('oHowl', 0.7, 0.85), [[0.2, 'oCone', { kind: 'sonic', len: 9, ang: 0.65, n: 3, gap: 0.15, dmg: 7, kb: 3, stun: 0.5, slow: 2 }]]],
    ['o19', 'wolf', 'Grito Focado', 'atk', 9, 3.5, [0, 16], 'Um grito sônico concentrado atravessa todos em linha.', W('oHowl', 0.45, 0.6), [[0.22, 'oBeam', { kind: 'sonic', hand: 'C', len: 16, w: 0.65, dmg: 26, kb: 10 }]]],
    ['o20', 'wolf', 'Garras do Lobisomem', 'atk', 7, 2.5, [0, 8], 'Salta no alvo e rasga com as duas garras.', W('aSliceR', 0.6, 0.75), [[0.17, 'oDash', { kind: 'claw', to: 'target', dist: 6, spd: 26 }], [0.36, 'oMelee', { kind: 'claw', n: 2, gap: 0.12, dmg: 12, kb: 3, lastKb: 8 }]], { noLock: true }],
    ['o21', 'wolf', 'Eco Ensurdecedor', 'def', 7, 6, [0, 5], 'Um uivo em volta de si empurra todos e rebate projéteis por 1s.', W('oHowl', 0.45, 0.6), [[0.2, 'oNova', { kind: 'sonic', r: 4.5, dmg: 10, kb: 14 }], [0.2, 'oBuff', { kind: 'sonic', reflect: 1 }]]],
    // ---------- MÚMIA (faixas) ----------
    ['o22', 'mummy', 'Faixas Prendedoras', 'ctl', 8, 4, [2, 16], 'Lança faixas que enrolam o alvo e o prendem no lugar.', W('aPalmR', 0.4, 0.55), [[0.2, 'oShot', { kind: 'band', spd: 24, size: 0.3, dmg: 12, root: 1.7, kb: 0 }]]],
    ['o23', 'mummy', 'Puxão da Múmia', 'ctl', 8, 4.5, [2, 14], 'Agarra o alvo com uma faixa e o puxa para perto.', W2('aPalmR', 'aPull', 0.3, 0.45, 0.6), [[0.2, 'oPull', { range: 14, dmg: 14, root: 0.6, stun: 0.5 }]]],
    ['o24', 'mummy', 'Casulo de Faixas', 'def', 8, 7, [0, 30], 'Se enrola em faixas: recebe metade do dano por 2,5s e se recupera um pouco.', W('eCrossGuard', 0.5, 0.65), [[0.2, 'oBuff', { kind: 'band', armor: 0.5, dur: 2.5, heal: 0.05 }]]],
    ['o25', 'mummy', 'Chicote de Faixas', 'atk', 8, 3, [0, 5], 'Gira as faixas num arco largo que acerta todos à frente.', W('aSliceR', 0.4, 0.55), [[0.2, 'oCone', { kind: 'band', len: 5, ang: 1.2, dmg: 20, kb: 8, slow: 1 }]]],
    // ---------- FRANKENSTRIKE (eletricidade) ----------
    ['o26', 'frank', 'Descarga dos Parafusos', 'atk', 9, 3.5, [0, 14], 'Os parafusos soltam um raio que pula para mais dois inimigos.', W('fBolt', 0.45, 0.6), [[0.22, 'oBeam', { kind: 'bolt', len: 14, w: 0.6, dmg: 22, kb: 5, chain: 2, para: 0.3 }]]],
    ['o27', 'frank', 'Punho Galvânico', 'atk', 7, 2.5, [0, 3], 'Soco carregado que paralisa.', W2('eHammerUp', 'ePunchR', 0.3, 0.45, 0.6), [[0.3, 'oMelee', { kind: 'bolt', reach: 1.3, rad: 1.2, dmg: 24, kb: 8, para: 0.5 }]]],
    ['o28', 'frank', 'Tempestade Tesla', 'ctl', 11, 6, [0, 20], 'Chama três raios do céu em cima do alvo.', W('oCosmic', 0.9, 1.05), [[0.2, 'oSky', { n: 3, gap: 0.3, r: 1.6, dmg: 14, kb: 3, para: 0.3 }]]],
    ['o29', 'frank', 'Recarga Elétrica', 'def', 6, 8, [0, 30], 'Puxa um raio para si: cura 6% e ganha +20% de dano por 5s.', W('oCosmic', 0.5, 0.65), [[0.25, 'oBuff', { kind: 'bolt', heal: 0.06, power: 0.2, dur: 5 }]]],
    // ---------- INSECTÓIDE (gosma e voo) ----------
    ['o30', 'bug', 'Rajada de Gosma', 'ctl', 7, 3.5, [2, 16], 'Cospe gosma pelos olhos: o alvo fica grudado e lento.', W('aDoublePalm', 0.4, 0.55), [[0.2, 'oShot', { kind: 'goo', spd: 22, size: 0.38, dmg: 12, kb: 2, slow: 2.5, root: 0.7 }]]],
    ['o31', 'bug', 'Voo do Inseto', 'mob', 5, 2.5, [0, 14], 'Bate as asas e voa por cima de tudo.', W('oFly', 0.55, 0.7), [[0.17, 'oDash', { kind: 'bug', to: 'fwd', dist: 8, spd: 18, lift: 2.6, inv: 0.25 }]], { noLock: true }],
    ['o32', 'bug', 'Ferrão Mergulho', 'atk', 8, 3, [0, 10], 'Mergulha voando e ferroa o alvo, que fica lento.', W('dashDive', 0.6, 0.75), [[0.17, 'oDash', { kind: 'bug', to: 'target', dist: 9, spd: 22, lift: 1.4, dmg: 22, kb: 7, slow: 1.5 }]], { noLock: true }],
    ['o33', 'bug', 'Chuva de Gosma', 'ctl', 9, 5, [0, 16], 'Uma poça de gosma no alvo prende quem pisar, e bolhas caem do alto.', W('aArmsUp', 0.5, 0.65), [[0.2, 'oZone', { kind: 'goo', at: 'target', r: 2.8, dur: 4, tick: 0.5, dmg: 3, slow: true }], [0.3, 'oShot', { kind: 'goo', from: 'above', n: 3, gap: 0.12, spd: 18, size: 0.28, dmg: 8, slow: 2 }]]],
    // ---------- ULTRA-T (tecnologia) ----------
    ['o34', 'tech', 'Canhão Ultra-T', 'atk', 12, 5, [0, 20], 'Funde-se a um canhão e dispara um laser verde enorme.', W('oCannon', 0.65, 0.8), [[0.45, 'oBeam', { kind: 'laser', len: 20, w: 0.75, dmg: 36, kb: 12, up: 3 }]]],
    ['o35', 'tech', 'Torreta Fundida', 'ctl', 10, 7, [0, 16], 'Monta uma torreta que atira sozinha por 5s.', W('ePalmGround', 0.45, 0.6), [[0.22, 'oTurret', { dur: 5, gap: 0.6, dmg: 8 }]]],
    ['o36', 'tech', 'Rajada de Laser', 'atk', 8, 3, [0, 18], 'Três disparos de laser seguidos do braço-canhão.', W('oCannon', 0.6, 0.75), [[0.2, 'oShot', { kind: 'laser', n: 3, gap: 0.12, spd: 42, size: 0.2, dmg: 11, kb: 3 }]]],
    ['o37', 'tech', 'Armadura Tecnológica', 'def', 7, 8, [0, 30], 'Vira uma armadura: escudo de 120 de vida por 5s.', W('eArmor', 0.5, 0.65), [[0.22, 'oBuff', { kind: 'laser', shield: 120, dur: 5 }]]],
    // ---------- BALA DE CANHÃO (rolando) ----------
    ['o38', 'ball', 'Rolada Canhão', 'atk', 8, 3.5, [0, 14], 'Se fecha numa bola e atravessa todos rolando.', W('tuck', 1.0, 1.15), [[0.2, 'oDash', { kind: 'ball', to: 'behind', dist: 11, spd: 20, dmg: 26, kb: 12, up: 4, ball: true, r: 1.5 }]], { noLock: true }],
    ['o39', 'ball', 'Ricochete', 'atk', 12, 5, [0, 14], 'Rola e quica entre os inimigos três vezes.', W('tuck', 2.0, 2.15), [[0.2, 'oBounce', { kind: 'ball', n: 3, dist: 9, spd: 24, dmg: 15, kb: 8, up: 3, r: 1.5 }]], { noLock: true }],
    ['o40', 'ball', 'Casca Blindada', 'def', 5, 5, [0, 30], 'Fecha a casca: recebe só 25% do dano por 1,4s.', W('tuck', 0.9, 1.05), [[0.18, 'oBuff', { kind: 'ball', armor: 0.75, dur: 1.4, ball: true }]]],
    ['o41', 'ball', 'Bola Demolidora', 'ctl', 10, 5, [0, 12], 'Pula bem alto e cai como bola de demolição: tremor em volta.', W('tuck', 0.9, 1.05), [[0.18, 'oLeap', { ball: true, vy: 13, fwd: 12, slam: { kind: 'quake', r: 4, dmg: 26, kb: 6, up: 9 } }]], { noLock: true }],
    // ---------- ALIEN X (realidade) ----------
    ['o42', 'alien', 'Reescrever a Realidade', 'ctl', 10, 7, [0, 18], 'Troca de lugar com o alvo, que fica lento e confuso.', W('oCosmic', 0.45, 0.6), [[0.22, 'oSwap', { range: 18, dmg: 10, slow: 1.8 }]], { noLock: true }],
    ['o43', 'alien', 'Universo Congelado', 'ctl', 12, 9, [0, 30], 'Para todos os inimigos no lugar por 1,6s, estejam onde estiverem.', W('oCosmic', 0.6, 0.75), [[0.25, 'oNova', { kind: 'star', all: true, r: 1.6, dmg: 8, kb: 0, up: 0, root: 1.6, stun: 1.4 }]]],
    ['o44', 'alien', 'Big Bang', 'sup', 60, 20, [0, 30], 'SUPREMA: cria um universo novo em cima de cada inimigo. Explosão de estrelas enorme.', W2('aMeditate', 'oCosmic', 0.5, 1.0, 1.25), [[0.5, 'oZone', { kind: 'star', at: 'self', r: 6, dur: 0.6, tick: 0.3, dmg: 4 }], [0.8, 'oNova', { kind: 'star', all: true, r: 3, dmg: 70, kb: 14, up: 9, shake: 1 }]], { sa: true }],
    ['o45', 'alien', 'Desfazer', 'def', 8, 10, [0, 30], 'Desfaz o que aconteceu: cura 12% e tira lentidão, prisão e queimadura.', W('aMeditate', 0.5, 0.65), [[0.22, 'oBuff', { kind: 'star', heal: 0.12, cleanse: true }]]],
    // ---------- ATÔMICO X (energia nuclear) ----------
    ['o46', 'atom', 'Fissão', 'atk', 10, 4, [2, 18], 'Uma esfera de energia nuclear que explode no impacto.', W('aDoublePalm', 0.45, 0.6), [[0.25, 'oShot', { kind: 'atom', size: 0.5, spd: 17, dmg: 20, kb: 8, boom: 3, boomDmg: 18 }]]],
    ['o47', 'atom', 'Fusão Nuclear', 'sup', 60, 20, [0, 8], 'SUPREMA: junta energia e explode como uma estrela. Área enorme.', W2('fCharge', 'aArmsOut', 0.7, 0.95, 1.2), [[0.25, 'oZone', { kind: 'rad', at: 'self', r: 3, dur: 0.5, tick: 0.25, dmg: 3 }], [0.75, 'oNova', { kind: 'atom', r: 8, dmg: 80, kb: 16, up: 10 }]], { sa: true }],
    ['o48', 'atom', 'Raio Atômico', 'atk', 11, 4.5, [0, 18], 'Um raio verde de energia nuclear que atravessa todos.', W('aDoublePalm', 0.55, 0.7), [[0.3, 'oBeam', { kind: 'atom', hand: 'C', len: 18, w: 0.9, dmg: 30, kb: 10 }]]],
    // ---------- RELÓGIO ----------
    ['o49', null, 'Rodízio do Omnitrix', 'sup', 60, 20, [0, 14], 'SUPREMA: troca de forma cinco vezes seguidas — Chama, Quatro Braços, XLR8, Frankenstrike e Atômico X — com um golpe de cada.', W('oWatch', 2.0, 2.2), [[0.12, 'oCycle', { gap: 0.42 }]], { sa: true, noLock: true }],
    ['o50', null, 'Controle Mestre', 'sup', 55, 20, [0, 30], 'SUPREMA: libera o controle mestre — por 10s as formas não acabam e todo golpe dá +25% de dano.', W('aArmsUp', 0.55, 0.7), [[0.2, 'oBuff', { kind: 'laser', master: 10, heal: 0.05 }]]],
    // ---------- GWEN (magia de mana, sem transformar: ela aparece ao lado e some) ----------
    ['o51', null, 'Rajada de Mana', 'atk', 7, 2.5, [2, 18], 'Gwen aparece ao lado e lança três rajadas de mana teleguiadas.', GW('aPalmR', 0.75), [[0.05, 'oGwen', { act: 'bolt', n: 3, gap: 0.12, dmg: 8 }]]],
    ['o52', null, 'Escudo de Mana', 'def', 6, 6, [0, 30], 'Gwen ergue um escudo hexagonal: absorve 100 de dano por 4s e rebate projéteis por 1,5s.', GW('aArmsUp', 0.7), [[0.05, 'oGwen', { act: 'shield', shield: 100, dur: 4, reflect: 1.5 }]]],
    ['o53', null, 'Prisão de Mana', 'ctl', 9, 6, [0, 16], 'Gwen prende o alvo numa bolha de mana que estoura no fim.', GW('aPalmR', 0.75), [[0.05, 'oGwen', { act: 'cage', dur: 1.7, dmg: 20 }]]],
    ['o54', null, 'Onda de Mana', 'ctl', 8, 4, [0, 8], 'Gwen solta uma onda de mana em cone que empurra e levanta.', GW('aDoublePalm', 0.7), [[0.05, 'oGwen', { act: 'wave', len: 8, ang: 0.6, dmg: 14, kb: 13, up: 3 }]]],
    ['o55', null, 'Portal Mágico', 'mob', 5, 3, [0, 30], 'Gwen abre um portal e Ben sai bem atrás do alvo.', GW('aPalmR', 0.6), [[0.05, 'oGwen', { act: 'tele', delay: 0.2 }]], { noLock: true }],
    ['o56', null, 'Levitação Mística', 'ctl', 10, 6, [0, 16], 'Gwen ergue os inimigos perto do alvo no ar e os joga no chão.', GW('aArmsUp', 0.9), [[0.05, 'oGwen', { act: 'lev', r: 4, dmg: 18 }]]],
    // ---------- FANTASMÁTICO ----------
    ['o57', 'ghost', 'Possessão', 'ctl', 12, 8, [0, 9], 'Entra no corpo do alvo: ele fica preso e sofre por dentro até o Fantasmático sair explodindo. Chefes só levam dano e ficam lentos.', W('oFly', 2.4, 2.6), [[0.18, 'oPossess', { range: 9, dur: 1.6, tick: 0.3, dmg: 5, outDmg: 20 }]], { noLock: true }],
    ['o58', 'ghost', 'Intangível', 'def', 5, 5, [0, 30], 'Fica quase invisível e intocável por 1,4s.', W('aMeditate', 0.45, 0.6), [[0.18, 'oBuff', { kind: 'ghost', inv: 1.4, fade: 0.18, dur: 1.4, text: 'INTANGÍVEL' }]]],
    ['o59', 'ghost', 'Susto Fantasma', 'ctl', 8, 4.5, [0, 7], 'Mostra a cara verdadeira: quem está à frente fica atordoado e lento de medo.', W('oHowl', 0.45, 0.6), [[0.2, 'oCone', { kind: 'ghost', len: 7, ang: 0.6, dmg: 10, kb: 9, stun: 0.9, slow: 2 }]]],
    ['o60', 'ghost', 'Garras Espectrais', 'atk', 7, 2.5, [0, 10], 'Some e reaparece em volta do alvo arranhando três vezes.', W('aSliceR', 0.65, 0.8), [[0.18, 'oMelee', { kind: 'ghost', blink: true, n: 3, gap: 0.15, dmg: 8, kb: 1, lastDmg: 14, lastKb: 8 }]], { noLock: true }],
    // ---------- XLR8 e BALA DE CANHÃO: ida e volta ----------
    ['o61', 'xlr8', 'Ida e Volta', 'atk', 8, 3, [0, 12], 'Atravessa o alvo correndo e volta batendo de novo.', W('dashDive', 1.0, 1.15), [[0.18, 'oDash', { kind: 'speed', to: 'behind', dist: 9, spd: 34, dmg: 13, kb: 3, back: 1 }]], { noLock: true }],
    ['o62', 'xlr8', 'Zigue-Zague Supersônico', 'atk', 11, 5, [0, 12], 'Atravessa o alvo quatro vezes, indo e voltando.', W('dashDive', 1.6, 1.75), [[0.18, 'oDash', { kind: 'speed', to: 'behind', dist: 8, spd: 36, dmg: 8, kb: 2, back: 3 }]], { noLock: true }],
    ['o63', 'ball', 'Bumerangue Canhão', 'atk', 9, 4, [0, 14], 'Rola através de todos e volta como um bumerangue.', W('tuck', 1.75, 1.9), [[0.2, 'oDash', { kind: 'ball', to: 'behind', dist: 11, spd: 22, dmg: 17, kb: 6, up: 2, ball: true, r: 1.5, back: 1 }]], { noLock: true }],
    ['o64', 'ball', 'Casca Rebatedora', 'def', 6, 6, [0, 30], 'Gira fechado na casca: empurra quem está perto, rebate tiros e recebe metade do dano por 1,6s.', W('tuck', 0.9, 1.05), [[0.18, 'oBuff', { kind: 'ball', armor: 0.5, dur: 1.6, ball: true, reflect: 1.6 }], [0.2, 'oNova', { kind: 'ball', r: 2.6, dmg: 10, kb: 12 }]]],
    // ---------- QUATRO BRAÇOS ----------
    ['o65', 'four', 'Agarrão e Arremesso', 'atk', 10, 4, [0, 3.2], 'Agarra o alvo, ergue sobre a cabeça e arremessa longe.', W2('eLiftHigh', 'eThrow', 0.6, 0.75, 0.95), [[0.2, 'oGrab', { range: 3.2, hold: 0.4, dmg: 10, throwDmg: 22, kb: 16, up: 6 }]]],
    ['o66', 'four', 'Salto Trovejante', 'ctl', 11, 5, [0, 14], 'Salta alto e cai batendo as quatro mãos: tremor que atordoa.', W('aLeap', 0.9, 1.05), [[0.18, 'oLeap', { vy: 12, fwd: 12, slam: { kind: 'quake', r: 4.5, dmg: 22, kb: 6, up: 8, stun: 0.7 } }]], { noLock: true }],
    ['o67', 'four', 'Onda de Pedras', 'atk', 10, 4, [0, 14], 'Esmurra o chão e uma fileira de pedras brota até o alvo.', W2('eHammerUp', 'eSlam', 0.35, 0.5, 0.7), [[0.38, 'oSpikes', { mat: 'rock', n: 10, step: 1.2, w: 0.9, h: 1.3, dmg: 20, up: 7, kb: 4 }]]],
    // ---------- ULTRA-T: armas ----------
    ['o68', 'tech', 'Metralhadora', 'atk', 9, 3.5, [0, 16], 'O braço vira metralhadora: dez tiros rápidos.', W('oCannon', 0.95, 1.1), [[0.2, 'oShot', { kind: 'laser', n: 10, gap: 0.065, spd: 46, size: 0.12, dmg: 3.6, kb: 0.5, minor: true }]]],
    ['o69', 'tech', 'Mísseis Teleguiados', 'atk', 11, 5, [3, 22], 'Quatro mísseis saem dos ombros e perseguem o alvo.', W('oCannon', 0.75, 0.9), [[0.22, 'oShot', { kind: 'missile', from: 'shoulder', n: 4, gap: 0.12, spd: 15, home: 3.2, size: 0.2, dmg: 8, boom: 1.5, boomDmg: 6, life: 3.2 }]]],
    ['o70', 'tech', 'Rifle de Precisão', 'atk', 12, 5, [4, 28], 'Mira com o laser vermelho e dispara um tiro que atravessa tudo.', W('oCannon', 0.95, 1.1), [[0.2, 'oSight', { dur: 0.55 }], [0.78, 'oBeam', { kind: 'laser', len: 28, w: 0.25, dmg: 38, kb: 10, up: 2 }]]],
    ['o71', 'tech', 'Lâmina de Plasma', 'atk', 8, 3, [0, 3], 'O braço vira uma lâmina de plasma: dois cortes largos.', [[0, S], [0.07, 'oWatch', 'snap'], [0.17, 'aSliceR', 'snap'], [0.35, 'ePunchL', 'snap'], [0.6, S, 'sine']], [[0.18, 'oCone', { kind: 'blade', n: 2, gap: 0.18, len: 2.8, ang: 1.1, dmg: 12, kb: 5 }]]],
    ['o72', 'tech', 'Fusão com Tanque', 'sup', 60, 20, [0, 22], 'SUPREMA: funde-se a um tanque — três tiros de canhão explosivos e uma rajada de metralhadora.', W('oCannon', 2.4, 2.6), [[0.2, 'oTank', { dur: 2.4 }], [0.5, 'oShot', { kind: 'missile', from: 'tank', n: 3, gap: 0.5, spd: 28, size: 0.32, dmg: 26, kb: 10, up: 4, boom: 3, boomDmg: 20 }], [0.7, 'oShot', { kind: 'laser', from: 'tank2', n: 12, gap: 0.1, spd: 46, size: 0.12, dmg: 3, kb: 0.5, minor: true }]], { sa: true }],
    // ---------- CIPÓ SELVAGEM ----------
    ['o73', 'vine', 'Agarrão de Cipó', 'ctl', 9, 4.5, [2, 14], 'Laça o alvo de longe com um cipó, puxa, ergue e bate no chão.', W2('aPalmR', 'aPull', 0.3, 0.45, 0.95), [[0.2, 'oVine', { range: 14, dmg: 8, slamDmg: 18 }]]],
    ['o74', 'vine', 'Sementes Explosivas', 'atk', 9, 3.5, [3, 18], 'Arremessa três sementes em arco que explodem.', W('aDoublePalm', 0.45, 0.6), [[0.2, 'oShot', { kind: 'seed', n: 3, spread: 0.22, arc: 16, spd: 15, size: 0.22, dmg: 8, kb: 6, boom: 1.8, boomDmg: 12 }]]],
    ['o75', 'vine', 'Raízes Presas', 'ctl', 11, 6, [0, 16], 'Raízes brotam embaixo de todos os inimigos perto e os prendem.', W('ePalmGround', 0.45, 0.6), [[0.2, 'oRoots', { range: 16, root: 1.8, dmg: 12 }]]],
    ['o76', 'vine', 'Chicote de Cipó', 'atk', 7, 2.5, [0, 7.5], 'Um chicote de cipó comprido e estreito.', W('aSliceR', 0.4, 0.55), [[0.2, 'oWhip', { len: 7.5, ang: 0.28, dmg: 18, kb: 7 }]]],
    ['o77', 'vine', 'Balanço de Cipó', 'mob', 5, 3, [0, 16], 'Se balança num cipó por cima de tudo e chuta ao chegar.', W('oFly', 0.85, 1.0), [[0.17, 'oSwing', { dist: 10, spd: 16, dmg: 14, kb: 6 }]], { noLock: true }],
    // ---------- IDEM: clones ----------
    ['o78', 'ditto', 'Clones do Idem', 'atk', 19, 6, [0, 12], 'Dois clones correm até o alvo e socam.', W('ePunchR', 0.5, 0.65), [[0.2, 'oDitto', { kind: 'rush', n: 2, dmg: 12, kb: 5 }]]],
    ['o79', 'ditto', 'Montinho de Idem', 'ctl', 20, 7, [0, 10], 'Três clones pulam em cima do alvo e o seguram no chão.', W('aArmsUp', 0.5, 0.65), [[0.2, 'oDitto', { kind: 'pile', n: 3, dmg: 8, root: 1.4 }]]],
    ['o80', 'ditto', 'Cerco do Idem', 'atk', 21, 7, [0, 14], 'Três clones surgem em volta do alvo e batem juntos.', W('eUpperR', 0.5, 0.65), [[0.2, 'oDitto', { kind: 'ring', n: 3, dmg: 11, kb: 6, delay: 0.3, gap: 0 }]]],
    ['o81', 'ditto', 'Idem Isca', 'def', 19, 7, [0, 30], 'Deixa um clone no lugar e pula para trás; quem chega perto do clone leva um contragolpe.', W('dashDive', 0.5, 0.65), [[0.15, 'oDitto', { kind: 'decoy', n: 1, dmg: 14, life: 3 }], [0.18, 'oDash', { kind: 'speed', dir: 'back', to: 'fwd', dist: 5, spd: 30, inv: 0.5 }]], { noLock: true }],
    // ---------- MASSA CINZENTA ----------
    ['o82', 'grey', 'Massa Cinzenta', 'def', 6, 8, [0, 30], 'Vira o Massa Cinzenta por 7s: minúsculo, muito rápido e difícil de acertar.', W('aMeditate', 0.45, 0.6), [[0.2, 'oBuff', { kind: 'grey', inv: 0.4, text: 'PEQUENO E RÁPIDO' }]], { fdur: 7 }],
    ['o83', 'grey', 'Ponto Fraco', 'atk', 7, 3.5, [0, 9], 'Corre até o alvo e acerta o ponto fraco: atordoa e ele leva +20% de dano por 4s.', W('ePunchR', 0.6, 0.75), [[0.17, 'oDash', { kind: 'grey', to: 'target', dist: 8, spd: 26 }], [0.4, 'oWeak', { dmg: 14, stun: 0.8, dur: 4 }]], { noLock: true }],
    ['o84', 'grey', 'Engenhoca Elétrica', 'ctl', 9, 6, [0, 16], 'Monta uma armadilha no alvo que dá choques e paralisa quem pisar.', W('ePalmGround', 0.45, 0.6), [[0.2, 'oZone', { kind: 'bolt', at: 'target', r: 2.4, dur: 4, tick: 0.5, dmg: 3, para: 0.35, slow: true }]]],
    // ---------- INSECTÓIDE: voo ----------
    ['o85', 'bug', 'Voo Prolongado', 'mob', 6, 7, [0, 30], 'Levanta voo e fica no ar por 5s, por cima dos golpes do chão.', W('oFly', 0.5, 0.65), [[0.18, 'oFlyUp', { dur: 5 }]], { fdur: 6.5 }],
    ['o86', 'bug', 'Bombardeio Aéreo', 'atk', 10, 4.5, [0, 16], 'Sobe voando e larga cinco bombas de gosma em cima do alvo.', W('oFly', 1.2, 1.35), [[0.18, 'oFlyUp', { dur: 2.5, keep: true }], [0.4, 'oBomb', { n: 5, gap: 0.14, dmg: 9, boom: 1.6, boomDmg: 8 }]]],
    ['o87', 'bug', 'Rasante', 'atk', 8, 3, [0, 14], 'Mergulha num voo rasante através do alvo (do alto, desce e volta a subir).', W('dashDive', 0.75, 0.9), [[0.17, 'oDash', { kind: 'bug', to: 'behind', dist: 10, spd: 24, lift: 1.4, dip: true, dmg: 20, kb: 8 }]], { noLock: true }],
    ['o88', 'bug', 'Ventania das Asas', 'ctl', 8, 4, [0, 9], 'Bate as asas com força: duas rajadas de vento empurram e deixam lento.', W('oFly', 0.6, 0.75), [[0.2, 'oCone', { kind: 'wind', len: 9, ang: 0.55, n: 2, gap: 0.2, dmg: 7, kb: 9, slow: 1.5 }]]],
    // ---------- GIGANTE (supremas) ----------
    ['o89', 'waybig', 'Raio Cósmico', 'sup', 60, 20, [0, 26], 'SUPREMA: vira o Gigante e dispara o raio cósmico com os braços cruzados.', W2('fCharge', 'oCross', 0.6, 1.1, 1.35), [[0.65, 'oBeam', { kind: 'cosmic', hand: 'C', len: 26, w: 1.6, dmg: 70, kb: 16, up: 4 }]], { sa: true, fdur: 3 }],
    ['o90', 'waybig', 'Pisão Gigante', 'sup', 55, 20, [0, 9], 'SUPREMA: vira o Gigante e pisa no chão: tremor enorme em volta.', W2('oStomp', 'eSlam', 0.5, 0.65, 0.95), [[0.6, 'oNova', { kind: 'quake', r: 7.5, dmg: 62, kb: 12, up: 10 }], [0.62, 'oSpikes', { mat: 'rock', ring: true, n: 10, rad: 4, w: 1.1, h: 1.6, dmg: 8, up: 4 }]], { sa: true, fdur: 3 }],
    // ---------- GLUTÃO ----------
    ['o91', 'upchuck', 'Engolir e Cuspir', 'def', 7, 6, [0, 30], 'Engole os projéteis inimigos por 1,5s e cospe uma bola de gosma maior para cada um.', W('aArmsOut', 1.5, 1.65), [[0.18, 'oGulp', { dur: 1.5, dmg: 12 }]]],
    ['o92', 'upchuck', 'Cuspe Explosivo', 'atk', 9, 3.5, [2, 18], 'Cospe uma bola de energia que explode.', W('aDoublePalm', 0.45, 0.6), [[0.25, 'oShot', { kind: 'goo', from: 'chest', size: 0.45, spd: 20, dmg: 18, kb: 8, boom: 2.2, boomDmg: 14 }]]],
  ];
  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.omni = L.map(([id, f, n, type, cost, cd, r, d, a, ev, x]) => {
    const evs = f ? [[0.07, 'oForm', { f, dur: x && x.fdur ? x.fdur : type === 'def' || type === 'mob' ? 4.5 : 6 }], ...ev] : ev;
    return Object.assign({ id, n, type, cost, cd, r, d, a, ev: evs, form: f }, type === 'sup' ? { sup: true } : {}, x || {});
  });
})();
