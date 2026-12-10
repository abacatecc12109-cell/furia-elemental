// 52 GOLPES DA ELETRICIDADE + combo básico. Rápida e versátil: recargas curtas, muita mobilidade e golpes encadeados.
(function () {
  const S = 'vStance';
  const zap = (t1, t2) => [[0, S], [0.08, 'fBolt', 'snap'], [t1, 'fBolt'], [t2, S, 'sine']];
  const sky = (t1, t2) => [[0, S], [0.12, 'vSky', 'io'], [t1, 'vSky'], [t2, S, 'sine']];
  const chg = (t1, t2) => [[0, S], [0.12, 'fCharge', 'io'], [t1, 'fCharge'], [t2, S, 'sine']];
  const palm = (t1, t2) => [[0, S], [0.08, 'aDoublePalm', 'snap'], [t1, 'aDoublePalm'], [t2, S, 'sine']];
  const dash = (t1, t2) => [[0, S], [0.05, 'dashDive', 'snap'], [t1, 'dashDive'], [t2, S, 'sine']];
  G.BASICLIST = G.BASICLIST || {};
  G.BASICLIST.volt = [
    { id: 'vb1', n: 'Jab Faísca', a: [[0, S], [0.05, 'ePunchR', 'snap'], [0.24, S, 'sine']], ev: [[0.05, 'vJab', { dmg: 14, kb: 2 }]] },
    { id: 'vb2', n: 'Direto Estalo', a: [[0, 'ePunchR'], [0.07, 'ePunchL', 'snap'], [0.26, S, 'sine']], ev: [[0.06, 'vJab', { dmg: 16, kb: 3 }]] },
    { id: 'vb3', n: 'Chute Trovão', a: [[0, 'ePunchL'], [0.1, 'aCrouch', 'out'], [0.2, 'eFrontKick', 'snap'], [0.44, S, 'sine']], ev: [[0.18, 'vJab', { reach: 1.3, dmg: 20, kb: 10, up: 3, arcTo: 2 }]] },
  ];
  const L = [
    ['v01', 'Faísca Rápida', 'atk', 5, 1.4, [0, 16], 'Um raio sai da ponta dos dedos e acerta na hora.', zap(0.2, 0.36), [[0.08, 'vBolt', { dmg: 18 }]]],
    ['v02', 'Raio em Cadeia', 'atk', 9, 3, [0, 14], 'O raio pula de inimigo em inimigo (até 4).', zap(0.25, 0.42), [[0.08, 'vChain', { n: 4, dmg: 22 }]]],
    ['v03', 'Relâmpago Certeiro', 'atk', 10, 4, [4, 24], 'Mira com calma e dispara um relâmpago preciso de longe.', zap(0.45, 0.6), [[0.35, 'vBolt', { dmg: 34, range: 26, w: 0.12, kb: 6, para: 0.4 }]]],
    ['v04', 'Tridente Elétrico', 'atk', 10, 3.5, [0, 16], 'Três raios ao mesmo tempo nos três inimigos mais perto.', palm(0.25, 0.42), [[0.1, 'vBolt', { k: 3, dmg: 20, para: 0.3 }]]],
    ['v05', 'Rajada de Faíscas', 'atk', 8, 2.5, [0, 14], 'Quatro raios curtos em sequência, alternando as mãos.', zap(0.5, 0.65), [[0.08, 'vBolt', { n: 4, gap: 0.1, dmg: 8 }]]],
    ['v06', 'Lança de Plasma', 'atk', 12, 4.5, [0, 18], 'Um raio grosso atravessa todos na linha.', palm(0.35, 0.55), [[0.15, 'vBolt', { line: true, dmg: 30, w: 0.16, kb: 9 }]]],
    ['v07', 'Bola de Raio', 'atk', 9, 3, [2, 18], 'Uma esfera de raio lenta voa até o alvo dando choques em quem passa perto.', palm(0.25, 0.42), [[0.1, 'vShot', { kind: 'orb', spd: 8, life: 3, size: 0.45, dmg: 22, pulse: 4, home: 1.5 }]]],
    ['v08', 'Espírito Saltador', 'atk', 8, 3, [0, 22], 'Um espírito elétrico corre até o inimigo, explode e salta para mais 3.', zap(0.25, 0.4), [[0.08, 'vShot', { kind: 'spirit', spd: 14, dmg: 18, jumps: 3, para: 0.25 }]]],
    ['v09', 'Raio do Céu', 'atk', 9, 3, [0, 26], 'Aponta para cima e um raio cai em cima do alvo.', sky(0.4, 0.55), [[0.1, 'vSky', { dmg: 28, delay: 0.3 }]]],
    ['v10', 'Tambores do Trovão', 'atk', 14, 6, [0, 26], 'Cinco raios caem seguidos em volta do alvo, como batidas de tambor.', sky(0.9, 1.1), [[0.1, 'vSky', { n: 5, gap: 0.22, ring: 1.5, dmg: 12, last: 2, r: 1.5 }]]],
    ['v11', 'Soco Relâmpago', 'atk', 7, 2.5, [0, 9], 'Aparece colado no alvo num passo-relâmpago e solta um soco eletrificado.', dash(0.2, 0.36), [[0.04, 'vBlink', { to: 'front', dmg: 24, r: 2, kb: 8, para: 0.25 }]], { noLock: true }],
    ['v12', 'Corte Trovejante', 'atk', 10, 3.5, [0, 12], 'Atravessa o alvo como um raio, cortando todos no caminho.', dash(0.25, 0.42), [[0.05, 'vBlink', { to: 'behind', line: true, dmg: 26, kb: 6 }]], { noLock: true }],
    ['v13', 'Passos de Mil Raios', 'atk', 14, 6, [0, 14], 'Pisca entre os inimigos cinco vezes, batendo em cada um.', dash(0.8, 0.95), [[0.05, 'vBlink', { n: 5, gap: 0.14, to: 'behind', dmg: 12, r: 2, kb: 3 }]], { noLock: true }],
    ['v14', 'Disco Ricochete', 'atk', 9, 3, [2, 16], 'Lança um disco de metal eletrificado que atravessa todos e volta.', zap(0.25, 0.4), [[0.08, 'vShot', { kind: 'disc', spd: 18, life: 1.6, dmg: 16, pierce: true }]]],
    ['v15', 'Descarga Concentrada', 'atk', 11, 4, [0, 18], 'Gasta toda a carga acumulada num único raio (+15% por carga).', chg(0.3, 0.5), [[0.2, 'vBolt', { dmg: 26, spend: true, w: 0.14, kb: 8 }]]],
    ['v16', 'Leque de Plasma', 'atk', 10, 3.5, [0, 14], 'Cinco bolinhas de plasma em leque.', palm(0.25, 0.42), [[0.08, 'vShot', { kind: 'orb', n: 5, gap: 0, spread: 0.22, spd: 18, life: 1.2, dmg: 10, size: 0.2 }]]],
    ['v17', 'Garra Estática', 'atk', 6, 1.8, [0, 3], 'Rasgo de perto que deixa o alvo paralisado por um instante.', [[0, S], [0.06, 'ePunchL', 'snap'], [0.3, S, 'sine']], [[0.06, 'vJab', { reach: 1.2, dmg: 18, para: 0.35 }]]],
    ['v18', 'Cascata de Raios', 'atk', 15, 7, [0, 20], 'Um raio em cadeia que pula entre TODOS os inimigos.', palm(0.35, 0.5), [[0.12, 'vChain', { all: true, dmg: 24, fall: 0.92, jr: 12, para: 0.2 }]]],
    ['v19', 'Martelo do Trovão', 'atk', 13, 5.5, [0, 3.5], 'Junta o raio no punho e bate no chão: descarga em volta.', [[0, S], [0.15, 'eHammerUp', 'io'], [0.3, 'eSlam', 'snap'], [0.55, S, 'sine']], [[0.3, 'vNova', { r: 3.2, dmg: 32, kb: 10, up: 5 }]]],
    ['v20', 'Raio Gêmeo', 'atk', 8, 2.5, [0, 16], 'Dois raios seguidos no mesmo alvo; o segundo paralisa.', zap(0.35, 0.5), [[0.08, 'vBolt', { dmg: 12 }], [0.26, 'vBolt', { dmg: 14, para: 0.3 }]]],
    ['v21', 'Zap', 'ctl', 6, 3, [0, 18], 'Um estalo elétrico na área do alvo: pouco dano e paralisia.', zap(0.2, 0.36), [[0.06, 'vNova', { at: 'target', r: 2.4, dmg: 8, kb: 0, para: 0.8 }]]],
    ['v22', 'Rede Elétrica', 'ctl', 8, 4, [2, 16], 'Uma rede de raios prende o alvo no chão.', palm(0.25, 0.42), [[0.08, 'vShot', { kind: 'net', spd: 15, dmg: 12, root: 1.6, size: 0.35 }]]],
    ['v23', 'Campo Magnético', 'ctl', 10, 7, [0, 8], 'Um campo à sua volta puxa os inimigos, dá choques e desvia projéteis.', chg(0.35, 0.5), [[0.1, 'vField', { r: 5, dur: 4, pull: 0.6, deflect: true, dmg: 5, tick: 0.6 }]]],
    ['v24', 'Ímã', 'ctl', 7, 4, [3, 11], 'Puxa o inimigo mais perto até você com magnetismo.', palm(0.25, 0.4), [[0.08, 'vMagnet', { range: 11, dmg: 10, stun: 0.7 }]]],
    ['v25', 'Curto-Circuito', 'ctl', 10, 7, [0, 14], 'Frita os poderes do alvo: todos entram em recarga por 2,5s.', zap(0.3, 0.45), [[0.1, 'vHack', { dmg: 10, cd: 2.5, chiDrain: 15 }]]],
    ['v26', 'Torre Tesla', 'ctl', 10, 7, [0, 10], 'Uma torre surge do chão e dá choques no inimigo mais perto por 6s.', [[0, S], [0.15, 'ePalmGround', 'io'], [0.4, S, 'sine']], [[0.15, 'vTower', { dur: 6, dmg: 9, gap: 0.8, range: 7, para: 0.15 }]]],
    ['v27', 'Minas de Faísca', 'ctl', 8, 6, [0, 14], 'Quatro minas em volta do alvo paralisam quem pisar.', [[0, S], [0.12, 'aScoop', 'io'], [0.4, S, 'sine']], [[0.1, 'vTrap', { n: 4, R: 2.2, dmg: 14, para: 0.9, dur: 7 }]]],
    ['v28', 'Ponteiros', 'ctl', 6, 4, [0, 20], 'Três ponteiros grudam nos inimigos e os marcam: golpes de raio dão +20% e miram neles.', zap(0.3, 0.45), [[0.08, 'vShot', { kind: 'orb', n: 3, spread: 0.3, spd: 20, life: 1.4, dmg: 6, size: 0.12, mark: 8 }]]],
    ['v29', 'Ímã Repulsor', 'ctl', 8, 5, [0, 6], 'Empurra para longe todos os inimigos perto com magnetismo.', palm(0.25, 0.42), [[0.08, 'vMagnet', { range: 6, all: true, push: true, dmg: 14 }]]],
    ['v30', 'Gaiola de Raios', 'ctl', 12, 8, [0, 16], 'Um campo elétrico prende a área do alvo: lento, choques e projéteis desviados.', chg(0.35, 0.5), [[0.1, 'vField', { at: 'target', r: 3.5, dur: 3.5, pull: 1.2, slow: true, dmg: 6, tick: 0.5 }]]],
    ['v31', 'Redirecionar Raio', 'def', 6, 5, [0, 40], 'Por 1s, o próximo golpe é absorvido e devolvido como raio em quem atacou.', [[0, S], [0.08, 'aMeditate', 'snap'], [0.3, S, 'sine']], [[0.04, 'vBuff', { kind: 'redirect', t: 1.1, k: 1.3, min: 30 }]]],
    ['v32', 'Velocidade Divina', 'def', 12, 12, [0, 40], 'Reflexo automático por 6s: esquiva sozinho dos golpes e contra-ataca com raio.', chg(0.3, 0.45), [[0.1, 'vBuff', { kind: 'reflex', t: 6, n: 5, ch: 0.6, counter: 16 }]]],
    ['v33', 'Corpo de Raio', 'def', 11, 11, [0, 40], 'Vira raio por 5s: mais rápido, metade dos golpes leves atravessa e dá choque em quem chega perto.', chg(0.3, 0.45), [[0.1, 'vBuff', { kind: 'form', t: 5, ch: 0.5, touch: 7 }]]],
    ['v34', 'Escudo Estático', 'def', 9, 9, [0, 40], 'Escudo elétrico que absorve 110 de dano e dá choque em quem bate.', chg(0.25, 0.4), [[0.1, 'vBuff', { kind: 'shield', t: 5, hp: 110, touch: 10 }]]],
    ['v35', 'Sentir as Presenças', 'def', 7, 10, [0, 40], 'Lê a eletricidade no ar: marca todos os inimigos e esquiva de alguns golpes.', [[0, S], [0.15, 'aMeditate', 'io'], [0.45, S, 'sine']], [[0.1, 'vBuff', { kind: 'sense', t: 6, n: 3, ch: 0.45 }]]],
    ['v36', 'Gerador Interno', 'def', 0, 9, [0, 40], 'Carrega o corpo: ganha 3 cargas e 20 de chi.', chg(0.4, 0.55), [[0.15, 'vBuff', { kind: 'charge', n: 3, chi: 20 }]]],
    ['v37', 'Aura Elétrica', 'def', 10, 12, [0, 40], 'Aura de raio por 6s: +25% de dano e mais velocidade.', chg(0.3, 0.45), [[0.1, 'vBuff', { kind: 'aura', t: 6, val: 0.25, mult: 1.2 }]]],
    ['v38', 'Religar', 'def', 8, 12, [0, 40], 'Reinicia o sistema: recupera 70 de vida e as recargas andam 2s.', chg(0.4, 0.55), [[0.15, 'vBuff', { kind: 'charge', n: 1, heal: 70, cdCut: 2 }]]],
    ['v39', 'Passo-Relâmpago', 'mob', 4, 1.6, [0, 40], 'Teleporta como um raio para frente, invencível.', dash(0.15, 0.3), [[0.03, 'vBlink', { to: 'fwd', dist: 7, inv: 0.35 }]], { noLock: true }],
    ['v40', 'Recuo Relâmpago', 'mob', 4, 2, [0, 40], 'Some num raio para longe do inimigo.', dash(0.15, 0.3), [[0.03, 'vBlink', { to: 'away', dist: 7, inv: 0.35 }]], { noLock: true }],
    ['v41', 'Raio Lateral', 'mob', 3, 1.6, [0, 40], 'Pisca para o lado, invencível.', dash(0.12, 0.26), [[0.03, 'vBlink', { to: 'side', dist: 4.5, inv: 0.3 }]], { noLock: true }],
    ['v42', 'Surfar no Disco', 'mob', 6, 7, [0, 40], 'Sobe num disco de metal magnético: muito mais rápido por 4s.', [[0, S], [0.1, 'aCrouch', 'io'], [0.3, S, 'sine']], [[0.05, 'vBuff', { kind: 'surf', t: 4, mult: 1.7 }]]],
    ['v43', 'Teleporte do Trovão', 'mob', 6, 3, [0, 30], 'Vira raio e aparece atrás do alvo, com um choque.', dash(0.2, 0.35), [[0.04, 'vBlink', { to: 'behind', dmg: 10, r: 1.8, para: 0.2 }]], { noLock: true }],
    ['v44', 'Investida Elétrica', 'mob', 5, 2.5, [0, 14], 'Avança como raio atravessando quem estiver no caminho.', dash(0.18, 0.32), [[0.03, 'vBlink', { to: 'fwd', dist: 8, line: true, dmg: 14, kb: 5 }]], { noLock: true }],
    ['v45', 'Julgamento do Céu', 'sup', 60, 20, [0, 30], 'SUPREMA: um pilar de raios gigante cai em cada inimigo três vezes; o último paralisa.', sky(1.2, 1.5), [[0.2, 'vSky', { all: true, n: 3, gap: 0.45, dmg: 22, last: 2, r: 2.4, w: 0.4, shake: 0.8, para: 0.6 }]], { sa: true }],
    ['v46', 'Dragão de Raios', 'sup', 60, 20, [0, 30], 'SUPREMA: um dragão de raios persegue e atravessa todos os inimigos.', palm(1.0, 1.3), [[0.25, 'vShot', { kind: 'dragon', spd: 12, life: 4, dmg: 40, kb: 10, up: 5, para: 0.4 }]], { sa: true }],
    ['v47', 'Sobrecarga', 'sup', 55, 18, [0, 7], 'SUPREMA: libera tudo de uma vez em três descargas enormes. Depois fica atordoado por 1,2s.', chg(1.0, 1.2), [[0.2, 'vNova', { r: 7, n: 3, gap: 0.3, dmg: 26, last: 1.6, spend: true, selfStun: 1.2, kb: 12, up: 6 }]], { sa: true }],
    ['v48', 'Tempestade Viva', 'sup', 55, 20, [0, 40], 'SUPREMA: por 5s raios caem atrás dos inimigos pela arena inteira.', sky(0.9, 1.2), [[0.2, 'vStorm', { dur: 5, gap: 0.3, dmg: 18, r: 1.6, para: 0.2 }]], { sa: true }],
    ['v49', 'Deus Relâmpago', 'sup', 60, 22, [0, 14], 'SUPREMA: pisca entre os inimigos oito vezes e fecha com uma descarga em volta.', dash(1.4, 1.6), [[0.05, 'vBlink', { n: 8, gap: 0.13, to: 'behind', dmg: 9, r: 2.2, kb: 3, inv: 1.4 }], [1.15, 'vNova', { r: 5, dmg: 24, kb: 12, up: 6 }]], { sa: true, noLock: true }],
    ['v50', 'Bateria Viva', 'atk', 9, 3.5, [0, 16], 'Raio que rouba 20 de chi do alvo.', zap(0.3, 0.45), [[0.1, 'vBolt', { dmg: 20, chiDrain: 20 }]]],
    ['v51', 'Descarga Guiada', 'atk', 10, 4, [0, 40], 'Raios caem em todos os inimigos marcados por ponteiros, onde estiverem (+30%).', sky(0.35, 0.5), [[0.12, 'vGuide', { dmg: 22, para: 0.3 }]]],
    ['v52', 'Torres Gêmeas', 'ctl', 14, 9, [0, 14], 'Duas torres tesla surgem perto do alvo.', [[0, S], [0.15, 'ePalmGround', 'io'], [0.45, S, 'sine']], [[0.15, 'vTower', { n: 2, at: 'target', dur: 5, dmg: 8, gap: 0.9, range: 6 }]]],
  ];
  G.MOVELIST = G.MOVELIST || {};
  G.MOVELIST.volt = L.map(([id, n, type, cost, cd, r, d, a, ev, x]) => Object.assign({ id, n, type, cost, cd, r, d, a, ev }, type === 'sup' ? { sup: true } : {}, x || {}));
})();
