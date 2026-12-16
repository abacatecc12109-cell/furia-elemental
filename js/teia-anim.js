// TEIA (rework) — animações: poses tw*, poses x* redesenhadas, locomoção de aranha, pulos duplos,
// pouso de três apoios e o DASH DE TEIA (fio até uma âncora alta, corpo puxado num arco; passa por baixo ou por cima do inimigo).
// Carrega depois de moves-web e antes de teia-golpes. Os clipes dos golpes são compilados no main.js, então as poses daqui valem para todos.
(function () {
  const T = THREE, FX = G.FX, EL = 'web';
  const PO = G.POSE;
  const PI = Math.PI;
  // troca o conteúdo de uma pose mantendo o mesmo objeto (quem já guardou a referência vê a nova)
  const def = (n, p) => { const o = PO[n]; if (o && o !== p) { for (const k in o) delete o[k]; Object.assign(o, p); } else PO[n] = p; return PO[n]; };
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const inArena = (p, m = 1) => { const r = Math.hypot(p.x, p.z), R = (G.ARENA_R || 22) - m; if (r > R) { p.x *= R / r; p.z *= R / r; } return p; };

  // ======================================================================
  // POSES (radianos). Frente = +z, esquerda = +x.
  // braço x<0 levanta para frente; braçoL z>0 / braçoR z<0 abre para o lado; antebraço x<0 dobra o cotovelo
  // perna x<0 para frente; canela x>0 dobra o joelho; coluna x>0 inclina para frente; y>0 traz o ombro direito à frente
  // ======================================================================
  // guarda de aranha: bem baixa, pernas abertas, mão esquerda à frente com os dedos abertos, direita armada no quadril
  def('twStance', { root: [0, -0.24, 0], hips: [0.06, 0.28, 0], spine: [0.42, 0.06, 0], chest: [0.12, -0.14, 0.03], head: [-0.52, -0.16, 0],
    legL: [-0.95, 0, 0.6], shinL: [1.45], footL: [0.4], legR: [-0.05, 0, -0.62], shinR: [1.2], footR: [0.3],
    armL: [-1.1, 0, 0.42], foreL: [-0.6], handL: [-0.85, 0, 0.25], armR: [-0.25, 0, -0.78], foreR: [-1.45], handR: [-0.75] });
  def('twBlock', { root: [0, -0.3, 0], hips: [0.08, 0.1, 0], spine: [0.5], chest: [0.15], head: [-0.4],
    legL: [-1.0, 0, 0.62], shinL: [1.6], footL: [0.4], legR: [-0.3, 0, -0.62], shinR: [1.5], footR: [0.35],
    armL: [-1.45, 0, -0.35], foreL: [-1.55], handL: [0.3, 0, 0.4], armR: [-1.45, 0, 0.35], foreR: [-1.55], handR: [0.3, 0, -0.4] });
  // voando puxado: braço da teia esticado à frente e para cima, o resto do corpo arrastado atrás
  def('twZip', { root: [0, 0.05, 0], hips: [0.55, 0, 0], spine: [0.1, 0.25, 0], chest: [-0.05, 0.3, 0], head: [-0.55, -0.35, 0],
    legL: [0.35, 0, 0.12], shinL: [1.1], footL: [0.7], legR: [-0.55, 0, -0.1], shinR: [1.5], footR: [0.6],
    armR: [-2.75, 0, -0.1], foreR: [-0.05], handR: [-1.2], armL: [0.6, 0, 0.75], foreL: [-0.9], handL: [-0.5] });
  // puxado para o lado (feita para a esquerda = +x; a direita usa '~')
  def('twZipSide', { root: [0, 0.05, 0], hips: [0.15, 0, 0.45], spine: [0.05, 0, 0.25], chest: [0, 0.1, 0.15], head: [-0.2, 0.3, -0.25],
    legL: [-0.4, 0, 0.3], shinL: [1.2], footL: [0.6], legR: [-0.9, 0, -0.1], shinR: [1.9], footR: [0.6],
    armL: [-0.6, 0, 2.65], foreL: [-0.05], handL: [-1.1], armR: [-0.8, 0, -0.6], foreR: [-1.4], handR: [-0.6] });
  // puxado para trás (de frente para o inimigo): braço por cima da cabeça apontando para trás
  def('twZipBack', { root: [0, 0.05, 0], hips: [-0.35], spine: [-0.2, 0.15, 0], chest: [-0.2, 0.15, 0], head: [0.15, -0.2, 0],
    legL: [-1.3, 0, 0.15], shinL: [1.6], footL: [0.6], legR: [-0.8, 0, -0.15], shinR: [1.2], footR: [0.6],
    armR: [-3.3, 0, -0.15], foreR: [-0.1], handR: [-1.0], armL: [-1.0, 0, 0.8], foreL: [-1.0], handL: [-0.4] });
  // chute no topo de um mortal: perna direita esticada para cima e à frente, esquerda dobrada
  def('twFlipKick', { hips: [-0.75, 0, 0], spine: [-0.3], chest: [-0.15], head: [0.35],
    legR: [-2.4, 0, -0.05], shinR: [0.05], footR: [0.6], legL: [-0.6, 0, 0.15], shinL: [2.0], footL: [0.5],
    armL: [0.3, 0, 1.5], foreL: [-0.3], handL: [-0.4], armR: [0.4, 0, -1.4], foreR: [-0.3], handR: [-0.4] });
  // parafuso: corpo esticado, braços colados no peito, pés juntos à frente
  def('twCorkscrew', { hips: [-0.35], spine: [-0.05], chest: [-0.05], head: [0.1],
    legL: [-0.45, 0, 0.04], shinL: [0.08], footL: [0.7], legR: [-0.42, 0, -0.04], shinR: [0.1], footR: [0.7],
    armL: [-0.55, 0, -0.35], foreL: [-2.3], handL: [0.2], armR: [-0.55, 0, 0.35], foreR: [-2.3], handR: [0.2] });
  // apoio de mão invertido: de cabeça para baixo nas mãos, pernas abertas no alto
  def('twHandspring', { root: [0, 0.32, 0], hips: [2.95, 0, 0], spine: [0.12], chest: [0.05], head: [-0.6],
    legL: [0.55, 0, 0.35], shinL: [0.3], footL: [0.6], legR: [-0.45, 0, -0.35], shinR: [0.5], footR: [0.6],
    armL: [-2.95, 0, 0.32], foreL: [-0.05], handL: [-1.3], armR: [-2.95, 0, -0.32], foreR: [-0.05], handR: [-1.3] });
  // espacate no ar chutando dos dois lados
  def('twSplitKick', { root: [0, 0.1, 0], hips: [-0.15], spine: [0.05], chest: [0], head: [-0.05],
    legL: [-0.2, 0, 1.45], shinL: [0.05], footL: [0.5], legR: [-0.2, 0, -1.45], shinR: [0.05], footR: [0.5],
    armL: [-1.4, 0, -0.25], foreL: [-1.6], handL: [0.4], armR: [-1.4, 0, 0.25], foreR: [-1.6], handR: [0.4] });
  // empoleirado: agachado em cima de algo, mãos no chão entre os pés, cabeça erguida
  def('twPerch', { root: [0, -0.62, 0], hips: [0.4, 0, 0], spine: [0.55], chest: [0.15], head: [-1.0],
    legL: [-1.75, 0, 0.62], shinL: [2.5], footL: [0.5], legR: [-1.7, 0, -0.62], shinR: [2.5], footR: [0.5],
    armL: [-0.95, 0, 0.12], foreL: [-0.2], handL: [1.3], armR: [-0.95, 0, -0.12], foreR: [-0.2], handR: [1.3] });
  // deslizando de costas, pés à frente: uma mão arrasta no chão, a outra mira
  def('twSlide', { root: [0, -0.6, 0], hips: [-1.22, 0, 0], spine: [0.38], chest: [0.22], head: [0.45],
    legL: [-0.15, 0, 0.12], shinL: [0.1], footL: [0.3], legR: [-0.55, 0, -0.1], shinR: [1.1], footR: [0.4],
    armL: [0.55, 0, 0.75], foreL: [-0.2], handL: [1.0], armR: [-1.0, 0, -0.25], foreR: [-0.15], handR: [-1.2] });
  // salto sobre: corpo na horizontal por cima, mãos apontando para baixo
  def('twVault', { root: [0, 0.35, 0], hips: [1.45, 0, 0], spine: [0.05], chest: [0], head: [-1.1],
    legL: [0.2, 0, 0.3], shinL: [0.4], footL: [0.6], legR: [-0.3, 0, -0.3], shinR: [0.9], footR: [0.6],
    armL: [-1.5, 0, 0.3], foreL: [-0.05], handL: [-1.4], armR: [-1.5, 0, -0.3], foreR: [-0.05], handR: [-1.4] });
  // pouso de três apoios: joelho direito quase no chão, punho direito no chão, braço esquerdo aberto para trás
  def('twHeroLand', { root: [0, -0.6, 0], hips: [0.3, 0.15, 0], spine: [0.7, 0.05, 0], chest: [0.25, -0.1, 0], head: [-1.05, 0, 0],
    legL: [-1.55, 0, 0.45], shinL: [2.25], footL: [0.5], legR: [0.15, 0, -0.35], shinR: [2.2], footR: [0.9],
    armR: [-1.15, 0, -0.08], foreR: [-0.1], handR: [0.2], armL: [0.75, 0, 1.05], foreL: [-0.3], handL: [-0.3] });
  // pouso leve de dash: agachado, mão esquerda tocando o chão
  def('twLandSoft', { root: [0, -0.45, 0], hips: [0.2, 0.15, 0], spine: [0.55], chest: [0.15, -0.1, 0], head: [-0.75],
    legL: [-1.3, 0, 0.55], shinL: [2.0], footL: [0.45], legR: [-0.35, 0, -0.55], shinR: [1.7], footR: [0.4],
    armL: [-1.0, 0, 0.35], foreL: [-0.15], handL: [1.0], armR: [0.2, 0, -1.1], foreR: [-0.5], handR: [-0.5] });
  // girando o alvo preso na teia: braços esticados para o lado, peito torcido
  def('twSpinThrow', { root: [0, -0.18, 0], hips: [0, -0.35, 0], spine: [-0.12, -0.2, 0.15], chest: [-0.1, -0.45, 0.1], head: [-0.05, 0.55, -0.1],
    legL: [-0.65, 0, 0.6], shinL: [0.95], footL: [0.3], legR: [0.25, 0, -0.6], shinR: [0.8], footR: [0.25],
    armL: [-1.5, 0, -0.15], foreL: [-0.05], handL: [-0.5], armR: [-1.5, 0, 0.1], foreR: [-0.1], handR: [-0.5] });
  // marionetista: braços à frente, dedos abertos e curvados
  def('twPuppetCast', { root: [0, -0.1, 0], hips: [0.02], spine: [0.18], chest: [0.06], head: [-0.2],
    legL: [-0.45, 0, 0.3], shinL: [0.6], footL: [0.2], legR: [0.15, 0, -0.3], shinR: [0.5], footR: [0.2],
    armL: [-1.4, 0, 0.35], foreL: [-0.3], handL: [0.75, 0, -0.3], armR: [-1.4, 0, -0.35], foreR: [-0.3], handR: [0.75, 0, 0.3] });
  def('twPuppetPull', { root: [0, -0.18, -0.05], hips: [-0.1], spine: [-0.25], chest: [-0.2], head: [0.05],
    legL: [-0.85, 0, 0.3], shinL: [0.8], footL: [0.3], legR: [0.45, 0, -0.3], shinR: [0.45], footR: [0.2],
    armL: [0.45, 0, 0.5], foreL: [-1.9], handL: [-0.9, 0, -0.3], armR: [0.45, 0, -0.5], foreR: [-1.9], handR: [-0.9, 0, 0.3] });
  // maestro: braços abertos no alto, peito aberto
  def('twConduct', { root: [0, 0.02, 0], spine: [-0.18], chest: [-0.22], head: [-0.3],
    legL: [-0.25, 0, 0.3], shinL: [0.25], legR: [0.15, 0, -0.3], shinR: [0.2],
    armL: [-2.3, 0, 1.0], foreL: [-0.4], handL: [0.6, 0, -0.2], armR: [-2.3, 0, -1.0], foreR: [-0.4], handR: [0.6, 0, 0.2] });
  // pose de comando: braço direito esticado apontando, mão esquerda na cintura
  def('twStandPoint', { root: [0, 0, 0], hips: [0, 0.25, 0], spine: [-0.05, 0.1, 0], chest: [-0.1, 0.3, 0], head: [-0.05, -0.55, 0],
    legL: [-0.2, 0, 0.32], shinL: [0.15], legR: [0.2, 0, -0.25], shinR: [0.1],
    armR: [-1.6, 0, -0.05], foreR: [0], handR: [0.1], armL: [0.35, 0, 0.75], foreL: [-1.85], handL: [0.4, 0, 0.3] });
  // arremesso de agulha entre os dedos: braço cruzando na frente do corpo depois do lance
  def('twNeedle', { root: [0, -0.12, 0.05], hips: [0.05, 0.45, 0], spine: [0.2, 0.25, 0], chest: [0.1, 0.4, 0], head: [-0.25, -0.75, 0],
    legL: [0.3, 0, 0.35], shinL: [0.6], footL: [0.2], legR: [-0.8, 0, -0.25], shinR: [0.95], footR: [0.2],
    armR: [-1.55, 0, 0.45], foreR: [-0.1], handR: [0.5, 0, 0.3], armL: [-0.2, 0, 0.8], foreL: [-1.4], handL: [-0.3] });
  // costurando no ar: uma mão puxa uma linha comprida para o alto e para o lado
  def('twStitch', { root: [0, -0.05, 0], hips: [0, -0.2, 0], spine: [0.05, -0.15, 0], chest: [-0.05, -0.3, 0.1], head: [-0.25, 0.35, 0],
    legL: [-0.35, 0, 0.3], shinL: [0.4], legR: [0.2, 0, -0.3], shinR: [0.3],
    armL: [-1.4, 0, -0.1], foreL: [-0.9], handL: [0.3, 0, -0.4], armR: [-2.3, 0, -1.25], foreR: [-0.1], handR: [-0.5, 0, 0.6] });
  // grimório na mão esquerda (aberto à frente do peito), direita estendida conjurando
  def('twBookOpen', { root: [0, -0.06, 0], hips: [0, 0.15, 0], spine: [0.05, 0.1, 0], chest: [0, 0.15, 0], head: [0.15, -0.25, 0],
    legL: [-0.3, 0, 0.3], shinL: [0.35], legR: [0.15, 0, -0.28], shinR: [0.3],
    armL: [-0.75, 0, 0.15], foreL: [-1.55], handL: [0.1, 0, -0.6], armR: [-1.65, 0, -0.35], foreR: [-0.1], handR: [-0.9, 0, 0.3] });
  // ajoelhado, mão estendida ao lado chamando o gato
  def('twCatCall', { root: [0, -0.55, 0], hips: [0.1, -0.2, 0], spine: [0.2, -0.15, 0.1], chest: [0.05, -0.2, 0.1], head: [0.15, 0.5, 0.15],
    legL: [-1.45, 0, 0.3], shinL: [1.6], footL: [0.3], legR: [0.25, 0, -0.25], shinR: [2.3], footR: [1.0],
    armL: [-0.9, 0, 1.15], foreL: [-0.1], handL: [0.4, 0, 0.2], armR: [-0.4, 0, -0.35], foreR: [-1.2], handR: [0.2] });
  // carregando: curvado, punhos fechados ao lado do quadril
  def('twBioCharge', { root: [0, -0.32, 0], hips: [0.15], spine: [0.6], chest: [0.3], head: [-0.6],
    legL: [-1.0, 0, 0.6], shinL: [1.5], footL: [0.4], legR: [-0.4, 0, -0.6], shinR: [1.4], footR: [0.35],
    armL: [0.55, 0, 0.55], foreL: [-1.7], handL: [0.6], armR: [0.55, 0, -0.55], foreR: [-1.7], handR: [0.6] });
  // soco explosivo para frente
  def('twBioPunch', { root: [0, -0.2, 0.25], hips: [0.1, 0.32, 0], spine: [0.3, 0.12, 0], chest: [0.15, 0.22, 0], head: [-0.4, -0.5, 0],
    legL: [0.55, 0, 0.3], shinL: [0.45], footL: [0.3], legR: [-1.1, 0, -0.25], shinR: [1.05], footR: [0.25],
    armR: [-1.55, 0, -0.8], foreR: [-0.02], handR: [0.1], armL: [0.6, 0, 0.6], foreL: [-1.6], handL: [0.4] });
  // punhos juntos descendo do alto
  def('twBioSlam', { root: [0, -0.45, 0.15], hips: [0.25], spine: [0.75], chest: [0.35], head: [-0.7],
    legL: [-1.3, 0, 0.55], shinL: [1.8], footL: [0.4], legR: [-0.3, 0, -0.55], shinR: [1.6], footR: [0.4],
    armL: [-0.85, 0, -0.32], foreL: [-0.15], handL: [0.4], armR: [-0.85, 0, 0.32], foreR: [-0.15], handR: [0.4] });
  // erguido nas patas mecânicas: em pé, braços abertos
  def('twArmorRise', { root: [0, 0.05, 0], spine: [-0.12], chest: [-0.2], head: [-0.25],
    legL: [-0.1, 0, 0.18], shinL: [0.1], footL: [0.3], legR: [0.05, 0, -0.18], shinR: [0.1], footR: [0.3],
    armL: [-0.4, 0, 1.3], foreL: [-0.35], handL: [0.3], armR: [-0.4, 0, -1.3], foreR: [-0.35], handR: [0.3] });
  // fibras: braços cruzados no peito, depois abertos arremessando
  def('twBindWrap', { root: [0, -0.2, 0], hips: [0.05], spine: [0.35], chest: [0.25], head: [-0.15],
    legL: [-0.7, 0, 0.35], shinL: [1.1], footL: [0.35], legR: [-0.2, 0, -0.35], shinR: [0.95], footR: [0.3],
    armL: [-1.2, 0, -0.85], foreL: [-1.7], handL: [0.6], armR: [-1.2, 0, 0.85], foreR: [-1.7], handR: [0.6] });
  def('twBindThrow', { root: [0, -0.08, 0], spine: [-0.2], chest: [-0.3], head: [-0.25],
    legL: [-0.4, 0, 0.42], shinL: [0.45], footL: [0.2], legR: [0.2, 0, -0.42], shinR: [0.35], footR: [0.2],
    armL: [-1.25, 0, 1.45], foreL: [-0.05], handL: [-0.7], armR: [-1.25, 0, -1.45], foreR: [-0.05], handR: [-0.7] });
  // mão espalmada para cima, dedos curvados; a outra atrás das costas
  def('twCosmicHand', { root: [0, -0.02, 0], hips: [0, -0.15, 0], spine: [-0.05, -0.1, 0], chest: [-0.05, -0.15, 0], head: [0.15, 0.2, 0],
    legL: [-0.2, 0, 0.25], shinL: [0.15], legR: [0.15, 0, -0.22], shinR: [0.12],
    armL: [-1.05, 0, 0.35], foreL: [-1.25], handL: [-0.6, 0, 0.4], armR: [0.5, 0, 0.15], foreR: [-1.6], handR: [0.2, 0, 0.3] });
  // braços abertos como asas, peito para frente
  def('twGriffon', { root: [0, 0.05, 0], hips: [-0.05], spine: [-0.3], chest: [-0.35], head: [-0.35],
    legL: [-0.15, 0, 0.2], shinL: [0.2], footL: [0.3], legR: [0.25, 0, -0.18], shinR: [0.3], footR: [0.3],
    armL: [0.45, 0, 1.55], foreL: [-0.15], handL: [0.3], armR: [0.45, 0, -1.55], foreR: [-0.15], handR: [0.3] });
  // puxa um fio esticado entre as mãos como um arco: esquerda à frente, direita no queixo
  def('twThreadBow', { root: [0, -0.1, 0], hips: [0, -0.55, 0], spine: [0.05, -0.3, 0], chest: [0, -0.5, 0], head: [-0.1, 1.2, 0],
    legL: [-0.5, 0, 0.4], shinL: [0.45], footL: [0.2], legR: [0.3, 0, -0.45], shinR: [0.4], footR: [0.2],
    armL: [-0.15, 0, 1.5], foreL: [-0.02], handL: [-0.3], armR: [-0.15, 0, -1.4], foreR: [-2.3], handR: [0.2] });
  // giro aéreo encolhido
  def('twSpinAir', { hips: [0.25], spine: [0.45], chest: [0.35], head: [0.1],
    legL: [-1.9, 0, 0.18], shinL: [2.45], footL: [0.6], legR: [-1.75, 0, -0.18], shinR: [2.4], footR: [0.6],
    armL: [-1.0, 0, 0.15], foreL: [-1.9], handL: [0.3], armR: [-1.0, 0, -0.15], foreR: [-1.9], handR: [0.3] });
  // estrela (pulo em roda): braços e pernas abertos
  def('twStar', { spine: [0], chest: [-0.05], head: [0],
    legL: [-0.05, 0, 0.85], shinL: [0.1], footL: [0.4], legR: [-0.05, 0, -0.85], shinR: [0.1], footR: [0.4],
    armL: [-0.3, 0, 2.3], foreL: [-0.05], handL: [-0.6], armR: [-0.3, 0, -2.3], foreR: [-0.05], handR: [-0.6] });
  // queda de aranha: braços e pernas abertos, mãos em garra
  def('twFall', { hips: [0.3], spine: [0.25], chest: [-0.05], head: [-0.75],
    legL: [-0.95, 0, 0.45], shinL: [1.6], footL: [0.5], legR: [-0.3, 0, -0.5], shinR: [1.25], footR: [0.5],
    armL: [-0.55, 0, 1.35], foreL: [-0.55], handL: [-0.7], armR: [-0.85, 0, -1.25], foreR: [-0.45], handR: [-0.7] });
  // subindo do pulo: pernas recolhidas, braço direito esticado para cima
  def('twRise', { hips: [0.1], spine: [0.15], chest: [-0.05], head: [-0.45],
    legL: [-1.45, 0, 0.25], shinL: [2.1], footL: [0.6], legR: [-0.55, 0, -0.25], shinR: [1.5], footR: [0.6],
    armR: [-2.8, 0, -0.2], foreR: [-0.1], handR: [-1.1], armL: [-0.7, 0, 0.95], foreL: [-1.0], handL: [-0.5] });
  // corpo se desfazendo: braços soltos para baixo, cabeça para trás
  def('twUnravel', { root: [0, -0.05, 0], hips: [-0.08], spine: [-0.2], chest: [-0.25], head: [0.55],
    legL: [-0.1, 0, 0.12], shinL: [0.2], footL: [0.3], legR: [0.05, 0, -0.12], shinR: [0.25], footR: [0.35],
    armL: [0.2, 0, 0.35], foreL: [-0.05], handL: [0.5], armR: [0.25, 0, -0.3], foreR: [-0.05], handR: [0.5] });

  // ---------------- poses antigas x*: mais peso, preparação e continuação ----------------
  def('xStance', PO.twStance === PO.xStance ? PO.twStance : Object.assign({}, PO.twStance));
  // disparo do pulso direito: avança o ombro, mão em gatilho
  def('xShootLoad', { root: [0, -0.24, -0.04], hips: [0.05, -0.25, 0], spine: [0.38, -0.15, 0], chest: [0.12, -0.35, 0], head: [-0.45, 0.45, 0],
    legL: [-0.95, 0, 0.5], shinL: [1.4], footL: [0.35], legR: [0.05, 0, -0.5], shinR: [1.3], footR: [0.3],
    armR: [0.1, 0, -0.35], foreR: [-2.0], handR: [-0.4], armL: [-1.35, 0, 0.25], foreL: [-0.3], handL: [-0.9] });
  def('xShoot', { root: [0, -0.18, 0.08], hips: [0.05, 0.3, 0], spine: [0.28, 0.1, 0], chest: [0.08, 0.2, 0], head: [-0.32, -0.45, 0],
    legR: [-0.95, 0, -0.3], shinR: [1.05], footR: [0.25], legL: [0.4, 0, 0.5], shinL: [0.85], footL: [0.25],
    armR: [-1.6, 0, -0.65], foreR: [0], handR: [-1.4], armL: [-0.3, 0, 0.75], foreL: [-1.65], handL: [-0.4] });
  def('xShootEnd', { root: [0, -0.2, 0.12], hips: [0.08, 0.36, 0], spine: [0.34, 0.14, 0], chest: [0.12, 0.24, 0], head: [-0.38, -0.55, 0],
    legR: [-1.05, 0, -0.3], shinR: [1.2], footR: [0.3], legL: [0.5, 0, 0.5], shinL: [0.9], footL: [0.25],
    armR: [-1.45, 0, -0.8], foreR: [-0.25], handR: [-0.8], armL: [-0.15, 0, 0.8], foreL: [-1.7], handL: [-0.4] });
  // disparo duplo: puxa os dois punhos no quadril e solta à frente
  def('xShoot2Load', { root: [0, -0.3, -0.05], hips: [0.1], spine: [0.5], chest: [0.2], head: [-0.55],
    legL: [-1.0, 0, 0.55], shinL: [1.6], footL: [0.4], legR: [-0.35, 0, -0.55], shinR: [1.45], footR: [0.35],
    armL: [0.45, 0, 0.35], foreL: [-1.8], handL: [-0.3], armR: [0.45, 0, -0.35], foreR: [-1.8], handR: [-0.3] });
  def('xShoot2', { root: [0, -0.18, 0.06], spine: [0.32], chest: [0.1], head: [-0.38],
    legL: [-0.8, 0, 0.5], shinL: [1.15], footL: [0.3], legR: [-0.2, 0, -0.5], shinR: [1.0], footR: [0.25],
    armL: [-1.55, 0, -0.12], foreL: [-0.03], handL: [-1.4], armR: [-1.55, 0, 0.12], foreR: [-0.03], handR: [-1.4] });
  def('xShoot2End', { root: [0, -0.16, 0.02], spine: [0.22], chest: [0.02], head: [-0.32],
    legL: [-0.75, 0, 0.5], shinL: [1.1], footL: [0.3], legR: [-0.15, 0, -0.5], shinR: [0.95], footR: [0.25],
    armL: [-1.8, 0, -0.05], foreL: [-0.3], handL: [-0.7], armR: [-1.8, 0, 0.05], foreR: [-0.3], handR: [-0.7] });
  // engatinhar de aranha: rente ao chão, mãos espalmadas e cabeça de pé
  def('xCrawl', { root: [0, -0.6, 0], hips: [0.25, 0.1, 0], spine: [0.95], chest: [0.3, -0.1, 0], head: [-1.05, 0.1, 0],
    legL: [-1.5, 0, 0.8], shinL: [2.3], footL: [0.45], legR: [-1.15, 0, -0.85], shinR: [2.2], footR: [0.45],
    armL: [-0.45, 0, 0.62], foreL: [-0.25], handL: [1.25], armR: [-0.7, 0, -0.5], foreR: [-0.3], handR: [1.25] });
  // balanço: pendurado na mão direita, joelhos recolhidos, a esquerda equilibra
  def('xSwingLoad', { root: [0, -0.3, 0], hips: [0.15], spine: [0.45], chest: [0.1], head: [-0.7],
    legL: [-1.2, 0, 0.45], shinL: [1.8], footL: [0.4], legR: [-0.45, 0, -0.45], shinR: [1.6], footR: [0.4],
    armR: [-2.6, 0, -0.25], foreR: [-0.2], handR: [-1.0], armL: [-0.3, 0, 0.9], foreL: [-1.0], handL: [-0.5] });
  def('xSwing', { hips: [-0.1], spine: [-0.12, 0.1, 0], chest: [-0.15, 0.2, 0], head: [-0.3, -0.25, 0],
    armR: [-3.05, 0, -0.1], foreR: [-0.05], handR: [-0.9], armL: [-0.45, 0, 1.2], foreL: [-0.7], handL: [-0.5],
    legL: [-1.4, 0, 0.1], shinL: [1.9], footL: [0.6], legR: [-0.6, 0, -0.1], shinR: [1.3], footR: [0.7] });
  // chute com os dois pés: encolhe, estica tudo e recolhe
  def('xDropKickLoad', { hips: [-0.35], spine: [0.1], chest: [0.15], head: [0.05],
    legL: [-2.1, 0, 0.12], shinL: [2.4], footL: [0.5], legR: [-2.1, 0, -0.12], shinR: [2.4], footR: [0.5],
    armL: [-0.4, 0, 1.0], foreL: [-1.0], armR: [-0.4, 0, -1.0], foreR: [-1.0] });
  def('xDropKick', { hips: [-0.75], spine: [-0.35], chest: [-0.2], head: [0.4],
    legL: [-1.65, 0, 0.1], shinL: [0.02], footL: [0.7], legR: [-1.65, 0, -0.1], shinR: [0.02], footR: [0.7],
    armL: [0.45, 0, 1.35], foreL: [-0.25], handL: [-0.3], armR: [0.45, 0, -1.35], foreR: [-0.25], handR: [-0.3] });
  def('xDropKickEnd', { hips: [-0.5], spine: [-0.1], chest: [0], head: [0.2],
    legL: [-1.4, 0, 0.15], shinL: [1.1], footL: [0.5], legR: [-1.2, 0, -0.15], shinR: [0.8], footR: [0.5],
    armL: [0.1, 0, 1.2], foreL: [-0.5], armR: [0.1, 0, -1.2], foreR: [-0.5] });
  // puxão: agarra o fio lá na frente, joga o peso para trás e passa os cotovelos do corpo
  def('xPullLoad', { root: [0, -0.2, 0.05], spine: [0.4], chest: [0.15], head: [-0.4],
    legL: [-0.75, 0, 0.35], shinL: [1.0], footL: [0.3], legR: [0.2, 0, -0.35], shinR: [0.8], footR: [0.25],
    armL: [-1.45, 0, 0.12], foreL: [-0.15], handL: [0.6], armR: [-1.45, 0, -0.12], foreR: [-0.15], handR: [0.6] });
  def('xPull', { root: [0, -0.16, -0.05], hips: [-0.05], spine: [-0.32], chest: [-0.25], head: [-0.05],
    legL: [-1.0, 0, 0.32], shinL: [0.95], footL: [0.3], legR: [0.5, 0, -0.32], shinR: [0.5], footR: [0.25],
    armL: [0.4, 0, 0.45], foreL: [-2.1], handL: [0.6], armR: [0.4, 0, -0.45], foreR: [-2.1], handR: [0.6] });
  def('xPullEnd', { root: [0, -0.2, -0.1], hips: [-0.1], spine: [-0.4], chest: [-0.3], head: [0.05],
    legL: [-1.1, 0, 0.32], shinL: [1.05], footL: [0.3], legR: [0.55, 0, -0.32], shinR: [0.6], footR: [0.25],
    armL: [0.7, 0, 0.5], foreL: [-1.8], handL: [0.4], armR: [0.7, 0, -0.5], foreR: [-1.8], handR: [0.4] });
  // sentido aranha: dedos na têmpora, cabeça virando para o perigo
  def('xSense', { root: [0, -0.2, 0], hips: [0, 0.15, 0], spine: [0.25], chest: [0, 0.18, 0], head: [-0.2, 0.45, 0.12],
    legL: [-0.75, 0, 0.5], shinL: [1.1], footL: [0.3], legR: [-0.15, 0, -0.55], shinR: [0.95], footR: [0.3],
    armL: [-2.25, 0, 0.55], foreL: [-2.35], handL: [0.3], armR: [-0.85, 0, -0.65], foreR: [-1.25], handR: [-0.85] });
  // rugido: agacha bem e abre os braços
  def('xRoarLoad', { root: [0, -0.4, 0], hips: [0.15], spine: [0.7], chest: [0.35], head: [-0.2],
    legL: [-1.1, 0, 0.55], shinL: [1.7], footL: [0.4], legR: [-0.6, 0, -0.55], shinR: [1.6], footR: [0.4],
    armL: [-1.1, 0, -0.6], foreL: [-1.6], handL: [0.5], armR: [-1.1, 0, 0.6], foreR: [-1.6], handR: [0.5] });
  def('xRoar', { root: [0, -0.28, 0], spine: [0.4], chest: [0.15], head: [-0.75],
    legL: [-0.65, 0, 0.7], shinL: [1.15], footL: [0.35], legR: [-0.65, 0, -0.7], shinR: [1.15], footR: [0.35],
    armL: [0.15, 0, 1.2], foreL: [-1.0], handL: [0.8], armR: [0.15, 0, -1.2], foreR: [-1.0], handR: [0.8] });

  // golpes antigos: insere preparação antes e continuação depois das poses x*, sem mexer no tempo das chaves (nem no acerto)
  const PRE = { xShoot: 'xShootLoad', xShoot2: 'xShoot2Load', xSwing: 'xSwingLoad', xDropKick: 'xDropKickLoad', xPull: 'xPullLoad', xRoar: 'xRoarLoad' };
  const POST = { xShoot: 'xShootEnd', xShoot2: 'xShoot2End', xDropKick: 'xDropKickEnd', xPull: 'xPullEnd' };
  const base = (n) => (typeof n === 'string' ? n.replace(/^~/, '') : null);
  const mir = (n) => (typeof n === 'string' && n[0] === '~' ? '~' : '');
  function enrich(m) {
    if (!m || !Array.isArray(m.a) || m._twAnim) return;
    m._twAnim = true;
    const a = m.a, out = [];
    for (let i = 0; i < a.length; i++) {
      const k = a[i], b = base(k[1]), prev = a[i - 1], next = a[i + 1];
      if (prev && PRE[b] && base(prev[1]) !== b && !PRE[base(prev[1])] && k[0] - prev[0] >= 0.09) out.push([prev[0] + (k[0] - prev[0]) * 0.5, mir(k[1]) + PRE[b], 'out']);
      out.push(k);
      if (next && POST[b] && base(next[1]) !== b && !POST[base(next[1])] && !PRE[base(next[1])] && next[0] - k[0] >= 0.16) out.push([k[0] + Math.min(0.12, (next[0] - k[0]) * 0.4), mir(k[1]) + POST[b], 'out']);
    }
    m.a = out;
  }
  for (const m of (G.MOVELIST && G.MOVELIST.web) || []) enrich(m);
  for (const m of (G.BASICLIST && G.BASICLIST.web) || []) enrich(m);

  // ======================================================================
  // CLIPES próprios (dash, pulo duplo, pouso)
  // ======================================================================
  const mk = (keys, o) => G.makeClip(keys, Object.assign({ noLock: true }, o));
  const CL = {};
  // dash de puxão: k = 'f' (frente), 's' (lado: sg 1 = esquerda), 'b' (trás); fl = floreio 0..2; air = termina no ar
  function pullClip(k, fl, sg, air) {
    const key = k + fl + sg + (air ? 'a' : 'g');
    if (CL[key]) return CL[key];
    const m = sg < 0 ? '~' : '';
    const end = air ? [[0.3, 'twFall', 'io'], [0.42, 'twFall']] : [[0.27, m + 'twLandSoft', 'snap'], [0.46, 'twStance', 'sine']];
    let c;
    if (k === 'f') {
      if (fl === 1) c = mk([[0, 'twZip', 'snap'], [0.09, 'twZip'], [0.14, 'twCorkscrew', 'out'], [0.23, 'twCorkscrew']].concat(end), { roll: [[0.08, 0.26, 1]] });
      else if (fl === 2) c = mk([[0, 'twZip', 'snap'], [0.08, 'twZip'], [0.13, 'twSpinAir', 'out'], [0.22, 'twSpinAir']].concat(end), { spin: [[0.07, 0.27, 1]] });
      else c = mk([[0, 'twZip', 'snap'], [0.08, 'twZip'], [0.13, 'twSpinAir', 'out'], [0.23, 'twSpinAir']].concat(end), { flip: [[0.07, 0.27, 1]] });
    } else if (k === 's') {
      if (fl === 1) c = mk([[0, m + 'twZipSide', 'snap'], [0.07, m + 'twZipSide'], [0.12, 'twStar', 'out'], [0.22, 'twStar']].concat(end), { roll: [[0.07, 0.27, sg]] });
      else c = mk([[0, m + 'twZipSide', 'snap'], [0.08, m + 'twZipSide'], [0.13, 'twSpinAir', 'out'], [0.23, 'twSpinAir']].concat(end), { roll: [[0.07, 0.27, sg]] });
    } else {
      if (fl === 1) c = mk([[0, 'twZipBack', 'snap'], [0.07, 'twZipBack'], [0.12, 'twCorkscrew', 'out'], [0.23, 'twCorkscrew']].concat(end), { flip: [[0.06, 0.27, -1]], spin: [[0.08, 0.27, 1]] });
      else c = mk([[0, 'twZipBack', 'snap'], [0.07, 'twZipBack'], [0.12, 'twSpinAir', 'out'], [0.23, 'twSpinAir']].concat(end), { flip: [[0.06, 0.27, -1]] });
    }
    return (CL[key] = c);
  }
  // passar por baixo: desliza de costas e levanta virando para o inimigo
  const slideClip = (d) => CL['sl' + d] || (CL['sl' + d] = mk([[0, 'dashCrouch', 'snap'], [0.06, 'twSlide', 'out'], [d - 0.05, 'twSlide'], [d + 0.06, 'twPerch', 'out'], [d + 0.3, 'twStance', 'sine']], {}));
  // passar por cima: mortal com meia pirueta (o giro do corpo vem do caminho) ou salto apoiando as mãos
  const overClip = (d, vault) => CL['ov' + d + vault] || (CL['ov' + d + vault] = vault
    ? mk([[0, 'dashCrouch', 'snap'], [0.07, 'twZip', 'out'], [d * 0.32, 'twVault', 'out'], [d * 0.55, 'twVault'], [d * 0.78, 'twSpinAir', 'out'], [d, 'twHeroLand', 'snap'], [d + 0.3, 'twStance', 'sine']], {})
    : mk([[0, 'dashCrouch', 'snap'], [0.07, 'twZip', 'out'], [d * 0.3, 'twSpinAir', 'out'], [d * 0.7, 'twSpinAir'], [d * 0.86, 'twFall', 'out'], [d, 'twLandSoft', 'snap'], [d + 0.3, 'twStance', 'sine']], { flip: [[d * 0.22, d * 0.82, 1]] }));
  // pulos duplos: mortal, parafuso, estrela
  CL.jMortal = mk([[0, 'twSpinAir', 'out'], [0.3, 'twSpinAir'], [0.5, 'twFall', 'io']], { flip: [[0, 0.42, 1]] });
  CL.jScrew = mk([[0, 'twRise', 'snap'], [0.06, 'twCorkscrew', 'out'], [0.38, 'twCorkscrew'], [0.55, 'twFall', 'io']], { spin: [[0.04, 0.46, 2]] });
  CL.jStarL = mk([[0, 'twStar', 'out'], [0.32, 'twStar'], [0.5, 'twFall', 'io']], { roll: [[0, 0.44, 1]] });
  CL.jStarR = mk([[0, 'twStar', 'out'], [0.32, 'twStar'], [0.5, 'twFall', 'io']], { roll: [[0, 0.44, -1]] });
  CL.heroLand = mk([[0, 'twHeroLand', 'snap'], [0.16, 'twHeroLand'], [0.42, 'twStance', 'sine']], { noLock: false });

  // ======================================================================
  // LOCOMOÇÃO de aranha (chamada pelo anim.js no lugar da genérica)
  // ======================================================================
  const twRun = {}, twAir = {};
  G.twLoco = (A, L, dt) => {
    const P = G.P, t = A.t;
    const p = P.clone(G.getPose('twStance'));
    // guarda viva: respira, passa o peso de uma perna para a outra, a cabeça vigia e os dedos coçam o gatilho
    const br = Math.sin(t * 2.7), sw = Math.sin(t * 1.25), sw2 = Math.sin(t * 0.55 + 1);
    P.add(p, 'root', sw * 0.035, Math.sin(t * 4.3) * 0.016 + br * 0.008, 0);
    P.add(p, 'hips', 0, sw * 0.07, sw * 0.03);
    P.add(p, 'spine', br * 0.03, -sw * 0.04, 0);
    P.add(p, 'chest', br * 0.035, -sw * 0.06, -sw * 0.03);
    P.add(p, 'head', -br * 0.02, Math.sin(t * 0.8) * 0.16 + sw2 * 0.06, Math.sin(t * 0.6) * 0.05);
    P.add(p, 'legL', -sw * 0.05, 0, 0); P.add(p, 'shinL', -sw * 0.08, 0, 0);
    P.add(p, 'legR', sw * 0.05, 0, 0); P.add(p, 'shinR', sw * 0.08, 0, 0);
    P.add(p, 'armL', br * 0.05, 0, br * 0.03 + sw * 0.04);
    P.add(p, 'handL', Math.sin(t * 2.3) * 0.22, 0, Math.sin(t * 3.1) * 0.08);
    const fl = (t % 3.4) / 3.4, flick = fl > 0.9 ? Math.sin((fl - 0.9) / 0.1 * PI) : 0; // de vez em quando, um peteleco de pulso
    P.add(p, 'handR', -flick * 0.6, 0, 0); P.add(p, 'foreR', flick * 0.2, 0, 0);
    // pouso: amortece descendo e voltando
    if (A._twLand > 0.001) {
      const k = A._twLand; A._twLand = Math.max(0, k - dt * 4);
      const d = Math.sin(k * PI * 0.5);
      P.add(p, 'root', 0, -0.2 * d, 0); P.add(p, 'spine', 0.25 * d, 0, 0); P.add(p, 'head', -0.2 * d, 0, 0);
      P.add(p, 'legL', -0.3 * d, 0, 0); P.add(p, 'shinL', 0.5 * d, 0, 0); P.add(p, 'legR', -0.3 * d, 0, 0); P.add(p, 'shinR', 0.5 * d, 0, 0);
      P.add(p, 'armL', 0.2 * d, 0, 0.3 * d); P.add(p, 'armR', 0.2 * d, 0, -0.3 * d);
    }
    // corrida: para frente, tronco baixo e braços jogados para trás; de lado ou de costas, anda baixo com a guarda
    const sp = L.speed, amp = G.clamp(sp / 7, 0, 1.2);
    A.ph += dt * (4.8 + sp * 1.3);
    A.walkW = G.damp(A.walkW, amp > 0.08 && L.grounded ? 1 : 0, 10, dt);
    let out = p;
    if (A.walkW > 0.01) {
      const s = Math.sin(A.ph), c = Math.cos(A.ph);
      const f = L.fx, sd = L.sx, a = Math.min(amp, 1);
      const bw = clamp01(f * 1.4 - 0.2) * clamp01((sp - 2.5) / 3); // quanto da corrida é "braços para trás"
      const st = 0.8 * a;
      const r = twRun;
      r.root = [0, -0.1 - 0.06 * bw + Math.abs(c) * 0.05 * a, 0];
      r.hips = [0.08 * a * f + 0.1 * bw, 0.16 * s * f, 0];
      r.spine = [0.2 + 0.12 * a * f + 0.3 * bw, -0.1 * s * f, 0];
      r.chest = [0.06 + 0.1 * bw, -0.14 * s * f, -0.05 * sd];
      r.head = [-0.25 - 0.12 * a * f - 0.35 * bw, 0.18 * s * f, 0];
      r.legL = [-s * st * f - 0.25, 0, s * 0.35 * a * sd + 0.12];
      r.shinL = [0.45 + Math.max(0, -c) * 1.35 * a, 0, 0];
      r.legR = [s * st * f - 0.25, 0, -s * 0.35 * a * sd - 0.12];
      r.shinR = [0.45 + Math.max(0, c) * 1.35 * a, 0, 0];
      r.footL = [Math.max(0, c) * 0.4 * a, 0, 0]; r.footR = [Math.max(0, -c) * 0.4 * a, 0, 0];
      // braços: guarda baixa que balança <-> jogados para trás com as mãos abertas
      const gL = [s * 0.45 * a * f - 0.75, 0, 0.45], gR = [-s * 0.45 * a * f - 0.45, 0, -0.55];
      r.armL = [G.lerp(gL[0], 1.2 + s * 0.08, bw), 0, G.lerp(gL[2], 0.3, bw)];
      r.armR = [G.lerp(gR[0], 1.2 - s * 0.08, bw), 0, G.lerp(gR[2], -0.3, bw)];
      r.foreL = [G.lerp(-1.0, -0.2, bw), 0, 0]; r.foreR = [G.lerp(-1.3, -0.2, bw), 0, 0];
      r.handL = [G.lerp(-0.6, 0.55, bw), 0, 0]; r.handR = [G.lerp(-0.6, 0.55, bw), 0, 0];
      out = P.blend(p, r, A.walkW * 0.92);
    }
    // no ar: subindo recolhe as pernas e estica a mão; caindo abre o corpo como aranha
    A.airW = G.damp(A.airW, L.grounded ? 0 : 1, 14, dt);
    if (A.airW > 0.01) {
      const up = clamp01((L.vy + 1) / 4);
      const ap = P.blend(G.getPose('twFall'), G.getPose('twRise'), up);
      const fz = Math.sin(t * 9) * 0.06 * (1 - up);
      P.add(ap, 'armL', 0, 0, fz); P.add(ap, 'armR', 0, 0, -fz); P.add(ap, 'legL', fz, 0, 0);
      Object.assign(twAir, ap);
      out = P.blend(out, twAir, A.airW);
    }
    // defesa
    A.blockW = G.damp(A.blockW, L.block ? 1 : 0, 18, dt);
    if (A.blockW > 0.01) out = P.blend(out, G.getPose('twBlock'), A.blockW);
    // inclinação por aceleração
    A.leanX = G.damp(A.leanX, (L.ax || 0) * 0.015, 6, dt);
    A.leanZ = G.damp(A.leanZ, (L.az || 0) * 0.015, 6, dt);
    P.add(out, 'spine', G.clamp(A.leanX, -0.3, 0.3), 0, G.clamp(-A.leanZ, -0.25, 0.25));
    return out;
  };

  // ======================================================================
  // DASH DE TEIA
  // ======================================================================
  // v (vai pela rede): 0..2 = puxão com floreio; 3 = desliza por baixo; 4 = mortal por cima; 5 = salto apoiando as mãos
  const DASH = (G.TW_DASH = { lock: 0.2, chain: 3, pause: 0.5, window: 0.6, inv: 0.28, dist: 6.4, dur: 0.24, near: 5 });
  const handR = (f) => f.rig.jointPos('handR');
  const handL = (f) => f.rig.jointPos('handL');
  const tv = new T.Vector3();
  // decide a variante (só no PC de quem esquivou; o resultado vai em v)
  function pickVariant(f, dx, dz) {
    const o = f.opp;
    if (alive(o) && !o.hidden && o !== f) {
      const tx = o.pos.x - f.pos.x, tz = o.pos.z - f.pos.z, d = Math.hypot(tx, tz);
      if (d < DASH.near && d > 0.3 && (dx * tx + dz * tz) / d > 0.7 && Math.abs(o.pos.y - f.pos.y) < 3) {
        const busy = o.pos.y > 0.6 || (o.state === 'move' && o.move && o.move.type !== 'def' && o.move.type !== 'mob'); // golpeando ou no ar: por baixo
        if (busy) return 3;
        f._twOv = (f._twOv || 0) + 1;
        return f._twOv % 3 === 2 ? 5 : 4;
      }
    }
    f._twFl = ((f._twFl || 0) + 1) % 3;
    return f._twFl;
  }
  // termina o caminho (mantém o embalo)
  function endPath(f, keepVel) {
    const D = f._twD; if (!D) return;
    f._twD = null;
    if (keepVel !== false) { f.vel.x = D.carry.x; f.vel.z = D.carry.z; f.vel.y = D.carry.y; }
    if (D.face && alive(f.opp)) f.yaw = Math.atan2(f.opp.pos.x - f.pos.x, f.opp.pos.z - f.pos.z);
  }
  function stepPath(f, dt) {
    const D = f._twD;
    if (f.state !== 'dodge' && f.state !== 'free') { endPath(f, true); return; }
    D.t += dt;
    const u = clamp01(D.t / D.dur);
    const q = D.fn(u, tv);
    inArena(q, 0.6);
    if (q.y < 0) q.y = 0;
    if (dt > 0) { f.vel.set((q.x - f.pos.x) / dt, (q.y - f.pos.y) / dt, (q.z - f.pos.z) / dt); }
    f.pos.copy(q);
    f.grounded = q.y <= 0.001;
    if (f.state === 'dodge' && D.yaw) f.yaw = D.yaw(u);
    // visual (o update já copiou a posição velha)
    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.yaw + f.anim.yawOff;
    if (f.shadow) { f.shadow.position.set(f.pos.x, 0.02, f.pos.z); const sh = Math.max(0.3, 1 - f.pos.y * 0.15); f.shadow.scale.set(sh, sh, sh); }
    if (D.trail && Math.random() < (low() ? 0.25 : 0.6)) FX.glow(f.pos.clone().setY(f.pos.y + 1), 1, { color: 0xffffff, size: 0.1, speed: 0.4, life: 0.3 });
    if (u >= 1) {
      endPath(f, true);
      if (f.grounded && D.landFx) { FX.dust(f.pos, low() ? 4 : 9, { spread: 1 }); G.SFX.play('land', 0.45); if (f.anim) f.anim._twLand = 0.6; }
    }
  }
  const yawOf = (x, z) => Math.atan2(x, z);
  function webDash(f, dx, dz, v) {
    const fw = f.fwdV, dot = dx * fw.x + dz * fw.z;
    const S = f.pos.clone(), air = S.y > 0.25;
    const o = f.opp;
    let dur, fn, anchor, clip, carry, yawFn = null, face = false, hand = 'R', inv = DASH.inv, stun = DASH.lock;
    if ((v === 3 || v === 4 || v === 5) && alive(o)) {
      // passar por baixo / por cima do inimigo e cair atrás dele virado para ele
      const op = o.pos.clone().setY(0);
      const tx = op.x - S.x, tz = op.z - S.z, td = Math.hypot(tx, tz) || 1;
      const ux = tx / td, uz = tz / td;
      const E = op.clone(); E.x += ux * 2.3; E.z += uz * 2.3; E.y = 0; inArena(E, 1);
      const y0 = yawOf(ux, uz);
      if (v === 3) {
        dur = G.clamp((td + 2.3) / 17, 0.3, 0.42);
        fn = (u, out) => { const k = u * (1.15 - 0.15 * u); out.set(G.lerp(S.x, E.x, k), Math.max(0, S.y * (1 - u * 3)), G.lerp(S.z, E.z, k)); return out; };
        yawFn = (u) => y0 + PI * G.E.io(clamp01((u - 0.72) / 0.28));
        anchor = E.clone().setY(0.25); anchor.x += ux * 4; anchor.z += uz * 4;
        clip = slideClip(Math.round(dur * 100) / 100);
      } else {
        dur = v === 5 ? 0.46 : 0.44;
        const h = 2.5 + Math.max(0, o.pos.y) + (v === 5 ? 0.2 : 0);
        fn = (u, out) => { const k = G.E.sine(u); out.set(G.lerp(S.x, E.x, k), G.lerp(S.y, 0, u) + h * Math.sin(PI * u), G.lerp(S.z, E.z, k)); return out; };
        yawFn = (u) => y0 + PI * G.E.io(clamp01((u - (v === 5 ? 0.5 : 0.3)) / 0.55));
        anchor = op.clone().setY(9); anchor.x += ux * 1.5; anchor.z += uz * 1.5;
        clip = overClip(dur, v === 5 ? 1 : 0);
      }
      face = true; inv = dur + 0.1; stun = dur;
      carry = new T.Vector3(0, 0, 0);
      f._twD = { t: 0, dur, fn, carry, yaw: yawFn, face, trail: true, landFx: true, pass: true };
      FX.ring(f.pos.clone().setY(0.05), 0.2, 1.4, 0.25, { color: 0xffffff, alpha: 0.4 });
    } else {
      // puxão: fio até uma âncora alta na direção do dash
      const k = dot > 0.5 ? 'f' : dot < -0.5 ? 'b' : 's';
      const sg = dx * fw.z - dz * fw.x > 0 ? 1 : -1; // 1 = esquerda do lutador
      const fl = (v | 0) % 3;
      const D0 = air ? DASH.dist * 0.95 : DASH.dist;
      const E = S.clone(); E.x += dx * D0; E.z += dz * D0; E.y = air ? S.y + 0.25 : 0; inArena(E, 1);
      const h = air ? 0.8 : 1.15;
      dur = DASH.dur;
      fn = (u, out) => { const kk = u * (2 - u); out.set(G.lerp(S.x, E.x, kk), G.lerp(S.y, E.y, kk) + h * Math.sin(PI * u), G.lerp(S.z, E.z, kk)); return out; };
      if (k === 'f') { const y1 = yawOf(dx, dz); yawFn = () => y1; }
      hand = k === 's' && sg > 0 ? 'L' : 'R';
      anchor = E.clone().setY(Math.max(S.y, 0) + 8); anchor.x += dx * 3.5; anchor.z += dz * 3.5;
      clip = pullClip(k, k === 'f' ? fl : k === 's' ? fl % 2 : fl % 2, sg, air);
      carry = new T.Vector3(dx * (air ? 8 : 4), air ? 3.2 : 0, dz * (air ? 8 : 4));
      f._twD = { t: 0, dur, fn, carry, yaw: yawFn, face: false, trail: true, landFx: !air };
    }
    f.state = 'dodge'; f.stun = stun; f.inv = Math.max(f.inv, inv);
    f.vel.set(0, 0, 0);
    f.anim.play(clip, { fade: 0.04 });
    // o fio sai do pulso e vai até a âncora
    if (G.webStrand) G.webStrand(() => (hand === 'L' ? handL(f) : handR(f)), anchor, dur + 0.06, { w: 0.022 });
    const hp = hand === 'L' ? handL(f) : handR(f);
    FX.glow(hp, low() ? 2 : 5, { color: 0xffffff, size: 0.12, speed: 2.2, dir: anchor.clone().sub(hp).setLength(3) });
    G.SFX.play('thwip', 0.55); G.SFX.play('zip', 0.45);
    if (!air) FX.dust(f.pos, low() ? 2 : 5, { spread: 0.8 });
  }

  const FP = G.Fighter.prototype, dodge0 = FP.doDodge, upd0 = FP.update, jump0 = FP.doJump;
  FP.doDodge = function (mx, mz, v) {
    if (this.el !== EL || (this.buffs && this.buffs.arNoDodge) || !this.rig) return dodge0.call(this, mx, mz, v);
    const net = v != null; // veio pela rede: já foi aceito no PC do dono
    const now = this._twClock || 0;
    if (!net) {
      if (this._twCool > 0) return; // pausa depois de 3 seguidos
      if (now - (this._twLast != null ? this._twLast : -9) > DASH.window + DASH.lock) this._twN = 0;
    }
    let dx = mx, dz = mz;
    const fw = this.fwdV;
    if (Math.hypot(dx, dz) < 0.1) { dx = -fw.x; dz = -fw.z; }
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    if (this._twD) endPath(this, false);
    if (v == null) v = pickVariant(this, dx, dz);
    webDash(this, dx, dz, v);
    this._twLast = now;
    this._twN = (this._twN || 0) + 1;
    if (this._twN >= DASH.chain && !net) { this._twN = 0; this._twCool = this.stun + DASH.pause; }
    if (G.Net) G.Net.act(this, 'dodge', { x: Math.round(dx * 100) / 100, z: Math.round(dz * 100) / 100, v });
  };
  FP.doJump = function () {
    if (this.el === EL && this._twD) endPath(this, true);
    const r = jump0.apply(this, arguments);
    if (this.el === EL && this.anim) {
      if (this.jumps === 2) {
        const n = (this._twJv = ((this._twJv || 0) + 1) % 3);
        const c = n === 0 ? CL.jMortal : n === 1 ? CL.jScrew : this.inp && (this.inp.mx * this.rightV.x + this.inp.mz * this.rightV.z) > 0.2 ? CL.jStarR : CL.jStarL;
        this.anim.play(c, { fade: 0.05 });
      }
    }
    return r;
  };
  FP.update = function (dt) {
    if (this.el !== EL || !this.rig) {
      // quem está levando o drible não empurra o aranha que passa por baixo/por cima dele
      const o = this.opp;
      if (o && o !== this && o._twD && o._twD.pass && !o.hidden) { o.hidden = true; try { return upd0.call(this, dt); } finally { o.hidden = false; } }
      return upd0.call(this, dt);
    }
    this._twClock = (this._twClock || 0) + dt;
    if (this._twCool > 0) this._twCool -= dt;
    // pouso de três apoios: cancela se o jogador quiser andar
    const A = this.anim;
    if (A && A.clip === CL.heroLand && A.ct > 0.12 && Math.hypot(this.inp.mx, this.inp.mz) > 0.5 && this.state === 'free') A.stop(0.12);
    const wasAir = !this.grounded, vy0 = this.vel.y;
    if (wasAir) this._twFall = Math.min(this._twFall || 0, vy0);
    const r = upd0.call(this, dt);
    if (this._twD) stepPath(this, dt);
    if (wasAir && this.grounded && !this._twD) {
      const fall = this._twFall || 0; this._twFall = 0;
      if (A) {
        A._twLand = G.clamp(-fall / 12, 0.3, 1);
        const big = fall < -11 && this.state === 'free' && (!A.clip || A.clip === CL.jMortal || A.clip === CL.jScrew || A.clip === CL.jStarL || A.clip === CL.jStarR || G.CLIPS && A.clip === G.CLIPS.flipJump);
        if (big) { A.play(CL.heroLand, { fade: 0.03 }); FX.ring(this.pos.clone().setY(0.05), 0.2, 1.6, 0.3, { color: 0xffffff, alpha: 0.35 }); FX.shake(0.12); }
      }
    } else if (this.grounded) this._twFall = 0;
    return r;
  };

  // para os golpes: G.TW.clips, G.TW.dash(f, dx, dz, v) e G.TW.endDash(f)
  G.TW = { clips: CL, pick: pickVariant, dash: (f, dx, dz, v) => webDash(f, dx, dz, v == null ? pickVariant(f, dx, dz) : v), endDash: endPath, pullClip };
})();
