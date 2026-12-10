// 50 GOLPES DA ESTRELA (stand) + combo básico
// O stand luta de perto e com muita força; o usuário só aponta e se mexe. Alcance curto, compensado por poderes especiais.
(function () {
  const S = 'tStance';
  const call = (t1, t2) => [[0, S], [0.1, 'tCall', 'out'], [t1, 'tCall'], [t2, S, 'sine']];
  const point = (t1, t2) => [[0, S], [0.1, 'tPoint', 'snap'], [t1, 'tPoint'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  // combo básico: 3 socos do stand
  G.BASICLIST.star = [
    { id: 'pb1', n: 'Soco do Stand', a: [[0, S], [0.06, 'tPoint', 'snap'], [0.3, S, 'sine']], ev: [[0.02, 'standPunch', { reach: 1.9, dmg: 17, kb: 2, t: 0.1, after: 0.2 }]] },
    { id: 'pb2', n: 'Soco Cruzado do Stand', a: [[0, 'tPoint'], [0.08, '~tPoint', 'snap'], [0.32, S, 'sine']], ev: [[0.02, 'standPunch', { reach: 1.9, dmg: 19, kb: 3, hand: 'L', t: 0.1, after: 0.2 }]] },
    { id: 'pb3', n: 'Direto Estelar', a: [[0, '~tPoint'], [0.12, 'tCall', 'out'], [0.24, 'tPoint', 'snap'], [0.55, S, 'sine']], ev: [[0.04, 'standPunch', { reach: 2.0, dmg: 23, kb: 13, up: 3, t: 0.18, after: 0.25, heavy: false }]] },
  ];

  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.star = [
    // ---------- ataques (curto alcance, muito dano) ----------
    { id: 'p01', n: 'Soco Estelar', type: 'atk', cost: 7, cd: 1.4, r: [0, 3.2], d: 'O stand aparece e acerta um soco pesado na frente.',
      a: point(0.3, 0.5), ev: [[0.05, 'standPunch', { reach: 2.3, dmg: 32, kb: 9, up: 2 }]] },
    { id: 'p02', n: 'Rajada Chosen', type: 'atk', cost: 14, cd: 3.5, r: [0, 3], d: 'Milhares de socos em um segundo: "chosen chosen chosen!" e um soco final que arremessa.',
      a: call(0.9, 1.15), ev: [[0.05, 'standRush', { dur: 1.0, dmg: 3, fin: 26, reach: 2.2 }]] },
    { id: 'p03', n: 'Stand Lançado', type: 'atk', cost: 12, cd: 3, r: [2, 10], d: 'Lança o stand voando contra o inimigo: ele bate com tudo e volta.',
      a: point(0.4, 0.6), ev: [[0.08, 'standLaunch', { range: 10, spd: 24, dmg: 40, kb: 14, up: 4, heavy: true }]] },
    { id: 'p04', n: 'Dedo Estelar', type: 'atk', cost: 10, cd: 2.5, r: [2, 11], d: 'O dedo do stand estica bem longe e perfura o inimigo.',
      a: point(0.5, 0.75), ev: [[0.02, 'standFinger', { range: 11, dmg: 34, kb: 6, stun: 0.55 }]] },
    { id: 'p05', n: 'Gancho do Stand', type: 'atk', cost: 10, cd: 2.6, r: [0, 3], d: 'Um gancho de baixo para cima que joga o inimigo no ar.',
      a: point(0.3, 0.55), ev: [[0.05, 'standPunch', { reach: 2.1, dmg: 34, kb: 3, up: 11, heavy: true, pose: 'eUpperR', wind: 'aCrouch', t: 0.18 }]] },
    { id: 'p06', n: 'Chute Estelar', type: 'atk', cost: 9, cd: 2.2, r: [0, 3.2], d: 'O stand dá um chute frontal que empurra longe.',
      a: point(0.3, 0.55), ev: [[0.05, 'standPunch', { reach: 2.3, dmg: 30, kb: 14, up: 3, kick: true, pose: 'eFrontKick', t: 0.18, rad: 1.1 }]] },
    { id: 'p07', n: 'Rajada Longa', type: 'atk', cost: 20, cd: 5, r: [0, 3], d: 'Uma rajada de quase dois segundos que prende o inimigo e termina num soco enorme.',
      a: call(1.7, 2.0), ev: [[0.05, 'standRush', { dur: 1.8, dmg: 3, fin: 36, reach: 2.2 }]] },
    { id: 'p08', n: 'Um-Dois', type: 'atk', cost: 9, cd: 2, r: [0, 3], d: 'Dois socos rápidos do stand, direita e esquerda.',
      a: point(0.35, 0.6), ev: [[0.05, 'standPunch', { reach: 2.2, n: 2, gap: 0.15, dmg: 20, dmg2: 18, kb: 7 }]] },
    { id: 'p09', n: 'Golpe em Dupla', type: 'atk', cost: 10, cd: 2.4, r: [0, 2.6], d: 'Você e o stand socam juntos.',
      a: [[0, S], [0.1, 'ePunchR', 'snap'], [0.4, S, 'sine']], fwd: [[0, 0], [0.12, 0.35]],
      ev: [[0.02, 'standPunch', { reach: 2.0, dmg: 24, kb: 8, t: 0.12 }], [0.1, 'melee', { dmg: 14, kb: 3, reach: 1.2 }]] },
    { id: 'p10', n: 'Martelo do Stand', type: 'atk', cost: 13, cd: 3.5, r: [0, 3.2], d: 'O stand ergue os dois punhos e martela o inimigo no chão.',
      a: call(0.45, 0.7), ev: [[0.05, 'standPunch', { reach: 2.2, dmg: 40, kb: 2, up: 9, heavy: true, pose: 'eSlam', wind: 'eHammerUp', t: 0.3, crack: true, rad: 1.2 }]] },
    { id: 'p11', n: 'Investida Estelar', type: 'atk', cost: 16, cd: 5, r: [2, 9], d: 'O stand voa até o inimigo e, se acertar, emenda uma rajada de socos.',
      a: point(1.2, 1.4), ev: [[0.08, 'standLaunch', { range: 9, spd: 26, dmg: 24, kb: 2, up: 0, rush: 0.8, rushFin: 22 }]] },
    { id: 'p12', n: 'Dedo Duplo', type: 'atk', cost: 13, cd: 3.5, r: [2, 11], d: 'Dois dedos esticam seguidos: o segundo puxa o inimigo para perto.',
      a: point(0.9, 1.1), ev: [[0.02, 'standFinger', { range: 11, dmg: 20, stun: 0.6 }], [0.5, 'standFinger', { range: 11, dmg: 18, kb: 0, pull: 14, stun: 0.5 }]] },
    { id: 'p13', n: 'Rajada Perseguidora', type: 'atk', cost: 16, cd: 5, r: [0, 6], d: 'O stand corre atrás do inimigo socando sem parar.',
      a: call(1.2, 1.45), ev: [[0.05, 'standRush', { dur: 1.3, dmg: 2.6, fin: 24, follow: true }]] },
    { id: 'p14', n: 'Soco Quebra-Guarda', type: 'atk', cost: 12, cd: 4, r: [0, 3], d: 'Um soco tão forte que atravessa a defesa do inimigo.',
      a: call(0.4, 0.65), ev: [[0.05, 'standPunch', { reach: 2.2, dmg: 30, kb: 10, up: 2, ub: true, t: 0.26, wind: 'eThrowWind' }]] },
    { id: 'p15', n: 'Peteleco Estelar', type: 'atk', cost: 6, cd: 1.6, r: [3, 22], d: 'O stand atira uma pedrinha com o dedo, rápida como bala.',
      a: point(0.3, 0.5), ev: [[0.02, 'standFlick', { n: 1, dmg: 24, spd: 48 }]] },
    { id: 'p16', n: 'Chuva de Pedrinhas', type: 'atk', cost: 13, cd: 4, r: [3, 20], d: 'Cinco pedrinhas disparadas em sequência.',
      a: point(0.9, 1.1), ev: [[0.02, 'standFlick', { n: 5, gap: 0.12, dmg: 11, kb: 2, spd: 46 }]] },
    { id: 'p17', n: 'Soco Rápido', type: 'atk', cost: 5, cd: 1, r: [0, 2.8], d: 'Um soco curto e muito rápido do stand.',
      a: point(0.2, 0.35), ev: [[0.02, 'standPunch', { reach: 2.0, dmg: 20, kb: 4, t: 0.08, after: 0.2 }]] },

    // ---------- controle ----------
    { id: 'p18', n: 'Agarrar e Esmagar', type: 'ctl', cost: 14, cd: 5, r: [0, 4], d: 'O stand agarra o adversário, ergue bem alto e bate ele no chão.',
      a: call(1.0, 1.3), ev: [[0.05, 'standGrab', { range: 4.2, dmg: 55 }]] },
    { id: 'p19', n: 'Arremesso Giratório', type: 'ctl', cost: 14, cd: 5, r: [0, 4], d: 'O stand agarra, gira e arremessa o inimigo para longe.',
      a: call(1.0, 1.25), ev: [[0.05, 'standGrab', { range: 4.2, mode: 'throw', dmg: 40, kb: 22, up: 8 }]] },
    { id: 'p20', n: 'Puxão do Stand', type: 'ctl', cost: 13, cd: 5, r: [2, 5.5], d: 'O stand busca o inimigo, arrasta até você e soca.',
      a: call(0.9, 1.1), ev: [[0.05, 'standGrab', { range: 5.8, mode: 'pull', dmg: 32 }]] },
    { id: 'p21', n: 'Soco no Chão', type: 'ctl', cost: 13, cd: 4.5, r: [0, 6], d: 'O stand soca o chão: uma onda de choque derruba quem estiver perto.',
      a: call(0.6, 0.85), ev: [[0.05, 'standQuake', { reach: 1.8, r: 5.5, dmg: 28, up: 8 }]] },
    { id: 'p22', n: 'Lançador', type: 'ctl', cost: 11, cd: 3.5, r: [0, 3], d: 'Um gancho baixo que joga o inimigo bem alto, indefeso.',
      a: point(0.3, 0.55), ev: [[0.05, 'standPunch', { reach: 2.1, dmg: 22, kb: 1, up: 15, heavy: true, pose: 'eUpperR', wind: 'eLiftLow', t: 0.2 }]] },
    { id: 'p23', n: 'Rasteira do Stand', type: 'ctl', cost: 11, cd: 3.5, r: [0, 3.2], d: 'O stand varre as pernas do inimigo e o derruba.',
      a: point(0.3, 0.55), ev: [[0.05, 'standPunch', { reach: 2.2, dmg: 26, kb: 3, up: 9, heavy: true, kick: true, pose: 'eSweepLow', y: 0.4, t: 0.2, rad: 1.2 }]] },
    { id: 'p24', n: 'Empurrão Estelar', type: 'ctl', cost: 10, cd: 3.5, r: [0, 3], d: 'As duas palmas do stand empurram o inimigo para muito longe.',
      a: call(0.35, 0.6), ev: [[0.05, 'standPunch', { reach: 2.1, dmg: 20, kb: 20, up: 4, heavy: true, pose: 'eDoublePush', t: 0.2, rad: 1.2 }]] },
    { id: 'p25', n: 'Olhar Paralisante', type: 'ctl', cost: 12, cd: 7, r: [0, 7], d: 'O stand encara o inimigo: ele fica preso no lugar e lento.',
      a: point(0.5, 0.75), ev: [[0.05, 'standPose', { at: 'front', dur: 1.0, pose: 'tPoint' }], [0.3, 'starStare', { range: 7, root: 1.0, slow: 2 }]] },
    { id: 'p26', n: 'Puxar pelo Dedo', type: 'ctl', cost: 11, cd: 4, r: [3, 11], d: 'O dedo estica, fisga o inimigo e puxa ele para perto do stand.',
      a: point(0.5, 0.75), ev: [[0.02, 'standFinger', { range: 11, dmg: 16, kb: 0, pull: 20, stun: 0.7 }]] },

    // ---------- defesa ----------
    { id: 'p27', n: 'Defesa Total', type: 'def', cost: 18, cd: 9, r: [0, 40], guard: true, d: 'Por 2,6s o stand rebate TUDO do inimigo num raio grande: projéteis voltam, ondas, áreas, clones e muros somem. Nada te acerta.',
      a: [[0, S], [0.12, 'tGuard', 'out'], [0.45, 'tGuard'], [0.65, S, 'sine']], ev: [[0.05, 'standGuard', { t: 2.6, r: 3.6 }]] },
    { id: 'p28', n: 'Guarda Rápida', type: 'def', cost: 10, cd: 5, r: [0, 40], guard: true, d: 'O stand rebate tudo bem de perto por 1,2s.',
      a: [[0, S], [0.08, 'tGuard', 'snap'], [0.35, S, 'sine']], ev: [[0.02, 'standGuard', { t: 1.2, r: 2.6 }]] },
    { id: 'p29', n: 'Contra-ataque', type: 'def', cost: 10, cd: 5, r: [0, 6], d: 'Fica pronto: o próximo golpe que vier é anulado e o stand revida com uma rajada.',
      a: [[0, S], [0.1, 'tGuard', 'out'], [0.8, 'tGuard'], [1.0, S, 'sine']], ev: [[0.05, 'standCounter', { t: 0.95, fin: 32, dur: 0.6 }]] },
    { id: 'p30', n: 'Muro do Stand', type: 'def', cost: 14, cd: 7, r: [0, 40], d: 'O stand sobe juntando força e soca o chão: levanta um muro. Segure ↑ perto do muro (6m) e o stand soca o muro para frente.',
      a: call(0.9, 1.2), ev: [[0.05, 'standWall', { dist: 2.4, pushR: 6, pushDmg: 72 }]] },
    { id: 'p31', n: 'Pele de Estrela', type: 'def', cost: 12, cd: 12, r: [0, 40], d: 'O stand se cola em você: metade do dano por 4s e você não cai com golpes leves.',
      a: call(0.5, 0.75), ev: [[0.1, 'standPose', { at: 'back', dur: 1.2, pose: 'eCrossGuard' }], [0.3, 'buff', { kind: 'armor', t: 4, val: 0.5 }]] },
    { id: 'p32', n: 'Captura de Projéteis', type: 'def', cost: 9, cd: 6, r: [0, 40], guard: true, d: 'O stand pega no ar tudo que for atirado em você e devolve (1,6s).',
      a: [[0, S], [0.08, 'tGuard', 'snap'], [0.35, S, 'sine']], ev: [[0.02, 'standGuard', { t: 1.6, r: 4.5, projOnly: true }]] },
    { id: 'p33', n: 'Respiração Concentrada', type: 'def', cost: 0, cd: 16, r: [8, 40], heal: true, d: 'O stand vigia enquanto você respira fundo: recupera 85 de vida.',
      a: [[0, S], [0.3, 'aMeditate', 'io'], [1.3, 'aMeditate'], [1.6, S, 'sine']], ev: [[0.1, 'standPose', { at: 'front', dur: 1.5, pose: 'eCrossGuard' }], [0.9, 'heal', { hp: 85 }]] },
    { id: 'p34', n: 'Espírito Inabalável', type: 'def', cost: 10, cd: 16, r: [0, 40], d: 'Foca o espírito: o chi regenera o dobro por 8s.',
      a: [[0, S], [0.2, 'aMeditate', 'io'], [0.6, 'tCall', 'io'], [0.9, S, 'sine']], ev: [[0.2, 'standPose', { at: 'back', dur: 1.0, pose: 'aArmsOut' }], [0.5, 'buff', { kind: 'focus', t: 8 }]] },

    // ---------- mobilidade: o stand arremessa você ----------
    { id: 'p35', n: 'Arremesso Lateral', type: 'mob', cost: 6, cd: 2.2, r: [0, 40], d: 'O stand te joga para o lado, desviando de tudo.',
      a: [[0, S], [0.05, 'tuck', 'out'], [0.4, 'tuck'], [0.6, S, 'sine']], flip: [[0.05, 0.45, 1]], noLock: true,
      ev: [[0.02, 'standToss', { to: 'side', f: 13, vy: 7, inv: 0.4 }]] },
    { id: 'p36', n: 'Arremesso para Trás', type: 'mob', cost: 6, cd: 2.2, r: [0, 40], d: 'O stand te puxa e te arremessa para longe do inimigo.',
      a: [[0, S], [0.05, 'aBackflip', 'out'], [0.45, 'aBackflip'], [0.65, S, 'sine']], flip: [[0.05, 0.5, -1]], noLock: true,
      ev: [[0.02, 'standToss', { to: 'back', f: 16, vy: 8, inv: 0.4 }]] },
    { id: 'p37', n: 'Arremesso para o Alto', type: 'mob', cost: 7, cd: 3, r: [0, 40], d: 'O stand te lança bem alto e você desce devagar.',
      a: [[0, S], [0.05, 'aLeap', 'snap'], [0.5, 'aLeap'], [0.9, 'aGlide', 'io']], noLock: true,
      ev: [[0.02, 'standToss', { to: 'up', vy: 16, inv: 0.5, float: 1.2 }]] },
    { id: 'p38', n: 'Por Cima do Inimigo', type: 'mob', cost: 9, cd: 3.5, r: [1, 9], d: 'O stand te arremessa por cima do inimigo: você cai nas costas dele.',
      a: [[0, S], [0.05, 'tuck', 'out'], [0.7, 'tuck'], [0.9, S, 'sine']], flip: [[0.05, 0.75, 1]], noLock: true,
      ev: [[0.02, 'standToss', { to: 'over', past: 2.2, T: 0.75, inv: 0.6 }]] },
    { id: 'p39', n: 'Avanço do Stand', type: 'mob', cost: 8, cd: 3, r: [3, 12], d: 'O stand te arremessa até o inimigo e já chega socando.',
      a: [[0, S], [0.05, 'aRun', 'snap'], [0.4, 'aRun'], [0.5, 'tPoint', 'snap'], [0.8, S, 'sine']], noLock: true,
      ev: [[0.02, 'standToss', { to: 'fwd', stop: 1.6, T: 0.4, inv: 0.25 }], [0.45, 'standPunch', { reach: 1.9, dmg: 24, kb: 9, t: 0.08 }]] },
    { id: 'p40', n: 'Salvamento do Stand', type: 'mob', cost: 8, cd: 4, r: [0, 6], d: 'O stand te tira do perigo de lado e você fica intocável por um instante.',
      a: [[0, S], [0.05, 'tuck', 'out'], [0.35, 'tuck'], [0.55, S, 'sine']], roll: [[0.05, 0.35, 1]], noLock: true,
      ev: [[0.02, 'standToss', { to: 'side', f: 15, vy: 4, inv: 0.7 }]] },
    { id: 'p41', n: 'Salto Estelar', type: 'mob', cost: 6, cd: 2.5, r: [0, 40], d: 'O stand te dá impulso: um salto alto para frente.',
      a: [[0, S], [0.08, 'aCrouch', 'out'], [0.16, 'aLeap', 'snap'], [0.5, 'aLeap'], [0.75, S, 'sine']], noLock: true,
      ev: [[0.12, 'leap', { vy: 13, fwd: 6 }], [0.12, 'standPose', { at: 'back', dur: 0.5, pose: 'tToss' }]] },
    { id: 'p42', n: 'Passo Estelar', type: 'mob', cost: 6, cd: 2.5, r: [0, 40], d: 'Um passo rápido para o lado, intocável.',
      a: [[0, S], [0.05, 'dashSide', 'snap'], [0.3, 'dashSide'], [0.45, S, 'sine']],
      ev: [[0.03, 'dash', { dir: 'side', dist: 4.5, spd: 26, inv: 0.3 }]] },

    // ---------- supremas ----------
    { id: 'p43', n: 'O Tempo Parou', type: 'sup', sup: true, cost: 70, cd: 22, r: [0, 40], d: 'SUPREMA: para o tempo por 3s. O inimigo e tudo dele congelam; os golpes que você der ficam guardados e caem todos quando o tempo volta.',
      a: [[0, S], [0.2, 'tCall', 'io'], [0.7, 'tCall'], [0.9, 'aArmsOut', 'expo'], [1.2, S, 'sine']], sa: true,
      ev: [[0.15, 'timeStop', { t: 3.2 }]] },
    { id: 'p44', n: 'Mil Socos Chosen', type: 'sup', sup: true, cost: 65, cd: 20, r: [0, 3.5], d: 'SUPREMA: uma rajada de quase três segundos que não para por nada e termina num soco devastador.',
      a: call(2.6, 2.9), sa: true, ev: [[0.05, 'standRush', { dur: 2.7, dmg: 3, fin: 58, finKb: 20, finUp: 8, reach: 2.2, sa: true, rad: 1.4 }]] },
    { id: 'p45', n: 'Tempo Parado: Rajada', type: 'sup', sup: true, cost: 75, cd: 24, r: [0, 8], d: 'SUPREMA: para o tempo por 2,4s e o stand voa até o inimigo socando sem parar; tudo cai de uma vez quando o tempo volta.',
      a: [[0, S], [0.2, 'tCall', 'io'], [0.6, 'tCall'], [0.8, 'tPoint', 'snap'], [1.1, S, 'sine']], sa: true,
      ev: [[0.15, 'timeStop', { t: 2.4, rush: 2.0 }]] },
    { id: 'p46', n: 'Estrela Cadente', type: 'sup', sup: true, cost: 60, cd: 18, r: [0, 14], d: 'SUPREMA: o stand sobe aos céus e cai como um meteoro em cima do inimigo.',
      a: [[0, S], [0.2, 'tCall', 'io'], [0.9, 'tCall'], [1.1, 'tPoint', 'snap'], [1.4, S, 'sine']], sa: true,
      ev: [[0.2, 'standMeteor', { dmg: 62, ringDmg: 30, r: 4.5 }]] },
    { id: 'p47', n: 'Dedo da Estrela Final', type: 'sup', sup: true, cost: 60, cd: 18, r: [2, 16], d: 'SUPREMA: um dedo gigante estica pela arena inteira e perfura com força total.',
      a: [[0, S], [0.3, 'tCall', 'io'], [0.6, 'tPoint', 'snap'], [1.2, 'tPoint'], [1.4, S, 'sine']], sa: true,
      ev: [[0.35, 'standFinger', { range: 17, outT: 0.18, dmg: 85, kb: 16, up: 6, heavy: true, ub: true }], [0.55, 'shake', { a: 0.5 }]] },
    { id: 'p48', n: 'Fúria do Stand', type: 'sup', sup: true, cost: 65, cd: 20, r: [0, 4.5], d: 'SUPREMA: o stand agarra o inimigo, bate no chão e emenda uma rajada de socos.',
      a: call(2.2, 2.5), sa: true, ev: [[0.05, 'standGrab', { range: 4.8, dmg: 45 }], [1.3, 'standRush', { dur: 1.0, dmg: 3, fin: 40, follow: true, sa: true }]] },

    // ---------- extras ----------
    { id: 'p49', n: 'Pedrada do Stand', type: 'ctl', cost: 12, cd: 4, r: [3, 16], d: 'O stand arranca um bloco do chão e arremessa no inimigo.',
      a: call(0.6, 0.85), ev: [[0.1, 'standPose', { at: 'front', dur: 0.7, pose: 'eThrow' }], [0.35, 'rock', { size: 0.5, dmg: 34, spd: 26, kb: 11, up: 3, dist: 1.6, hy: 1.7, hold: 0.05 }]] },
    { id: 'p50', n: 'Aura Estelar', type: 'def', cost: 10, cd: 14, r: [0, 40], d: 'O stand brilha atrás de você: seus golpes causam +25% de dano por 6s.',
      a: call(0.6, 0.85), ev: [[0.1, 'standPose', { at: 'back', dur: 1.2, pose: 'aArmsOut' }], [0.3, 'buff', { kind: 'power', t: 6, val: 0.25 }]] },
  ];
  // ordem do livro: 1 a 50
  G.MOVELIST.star.sort((a, b) => a.id.localeCompare(b.id));
})();
