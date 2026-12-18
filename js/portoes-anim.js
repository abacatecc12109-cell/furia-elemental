// OITO PORTÕES: ANIMAÇÃO DOS GOLPES COMUNS. Dono: agente de animação 1.
// Poses 'pt*', postura/corrida/idle do taijutsu (G.ptLoco, chamada pelo anim.js), visual dos portões no corpo a cada quadro,
// esquiva com imagem residual e G.PortoesFX (efeitos de movimento chamados pelos golpes, sempre com guarda).
// Sequências prontas de keyframes (com antecipação, contato e fechamento) em G.PT.SEQ para o P&D montar os golpes.
// Carrega depois de moves-papel e antes de portoes-supremos / portoes-golpes.
(function () {
  const T = THREE, FX = G.FX, EL = 'portoes';
  const PO = G.POSE, PI = Math.PI;
  const def = (n, p) => { const o = PO[n]; if (o && o !== p) { for (const k in o) delete o[k]; Object.assign(o, p); } else PO[n] = p; return PO[n]; };
  const low = () => !!(G.Q && G.Q.low);
  const alive = (f) => !!f && f.state !== 'dead' && !f.dummyOff;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const V = () => G.PortoesV || {};
  const gateOf = (c) => { if (!c) return 0; const g = G.Portoes && G.Portoes.gate ? G.Portoes.gate(c) : c._pgGate; return Math.max(0, Math.min(8, g | 0)); };
  const tv = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
  const GREEN = 0x7dff8a, LEAF = [0x4f9a2a, 0x6cb83a, 0x3d7a22, 0x8acc4a], WHITE = 0xffffff, RED = 0xff3a2a;

  // ======================================================================
  // POSES (radianos). Frente = +z, esquerda = +x.
  // braço x<0 levanta para frente; braçoL z>0 / braçoR z<0 abre para o lado; antebraço x<0 dobra o cotovelo
  // perna x<0 para frente; canela x>0 dobra o joelho; coluna x>0 inclina para frente; y>0 traz o ombro direito à frente
  // (quadril y<0 = lado esquerdo virado para o inimigo, como a guarda do Lee)
  // ======================================================================
  // GUARDA: de lado, base baixa, mão esquerda aberta à frente, mão direita nas costas
  def('ptStance', { root: [0, -0.13, 0], hips: [0.04, -0.6, 0], spine: [0.14, -0.06, 0], chest: [0.02, -0.12, 0.02], head: [-0.08, 0.72, 0],
    legL: [-0.6, 0, 0.32], shinL: [0.7], footL: [0.12], legR: [0.42, 0, -0.34], shinR: [0.74], footR: [0.1],
    armL: [-1.3, 0, 0.62], foreL: [-0.5], handL: [-0.85, 0, 0.15], armR: [0.55, 0, 0.18], foreR: [-1.65], handR: [0.25, 0, 0.3] });
  // guarda alta (portões altos): mais baixa e tensa, punhos fechados
  def('ptStanceHi', { root: [0, -0.24, 0], hips: [0.08, -0.45, 0], spine: [0.3, -0.05, 0], chest: [0.1, -0.12, 0], head: [-0.25, 0.55, 0],
    legL: [-0.8, 0, 0.42], shinL: [1.05], footL: [0.2], legR: [0.35, 0, -0.45], shinR: [1.0], footR: [0.15],
    armL: [-1.2, 0, 0.55], foreL: [-1.2], handL: [0.3], armR: [-0.5, 0, -0.3], foreR: [-1.9], handR: [0.4] });
  def('ptBlock', { root: [0, -0.2, 0], hips: [0.05, -0.3, 0], spine: [0.32, -0.05, 0], chest: [0.1, -0.1, 0], head: [0.15, 0.35, 0],
    legL: [-0.72, 0, 0.36], shinL: [0.95], footL: [0.15], legR: [0.25, 0, -0.36], shinR: [0.88], footR: [0.1],
    armL: [-1.5, 0, -0.5], foreL: [-1.8], handL: [0.3], armR: [-1.5, 0, 0.5], foreR: [-1.8], handR: [0.3] });

  // ---------- socos ----------
  def('ptJabLLoad', { root: [0, -0.15, -0.04], hips: [0.04, -0.78, 0], spine: [0.16, -0.14, 0], chest: [0.04, -0.2, 0], head: [-0.1, 0.85, 0],
    legL: [-0.6, 0, 0.32], shinL: [0.8], footL: [0.12], legR: [0.42, 0, -0.34], shinR: [0.85], footR: [0.1],
    armL: [-0.95, 0, 0.45], foreL: [-1.9], handL: [0.2], armR: [0.55, 0, 0.18], foreR: [-1.65], handR: [0.25, 0, 0.3] });
  def('ptJabL', { root: [0, -0.17, 0.14], hips: [0.06, -0.36, 0], spine: [0.24, -0.05, 0], chest: [0.08, -0.06, 0], head: [-0.15, 0.45, 0],
    legL: [-0.9, 0, 0.3], shinL: [0.9], footL: [0.15], legR: [0.6, 0, -0.34], shinR: [0.4], footR: [0.35],
    armL: [-1.58, 0, 0.32], foreL: [-0.04], handL: [0.05], armR: [0.6, 0, 0.18], foreR: [-1.6], handR: [0.25, 0, 0.3] });
  def('ptJabLEnd', { root: [0, -0.15, 0.08], hips: [0.05, -0.45, 0], spine: [0.2, -0.06, 0], chest: [0.06, -0.1, 0], head: [-0.12, 0.55, 0],
    legL: [-0.8, 0, 0.3], shinL: [0.85], footL: [0.15], legR: [0.52, 0, -0.34], shinR: [0.55], footR: [0.25],
    armL: [-1.45, 0, 0.4], foreL: [-0.55], handL: [0.1], armR: [0.58, 0, 0.18], foreR: [-1.62], handR: [0.25, 0, 0.3] });
  // direto de trás (a mão sai das costas)
  def('ptJabRLoad', { root: [0, -0.2, -0.05], hips: [0.05, -0.85, 0], spine: [0.16, -0.3, 0], chest: [0.02, -0.32, 0], head: [-0.1, 1.0, 0],
    legL: [-0.65, 0, 0.32], shinL: [0.85], footL: [0.15], legR: [0.45, 0, -0.34], shinR: [0.9], footR: [0.1],
    armL: [-1.3, 0, 0.55], foreL: [-0.4], handL: [-0.6], armR: [0.45, 0, -0.45], foreR: [-2.0], handR: [0.3] });
  def('ptJabR', { root: [0, -0.2, 0.2], hips: [0.08, 0.45, 0], spine: [0.28, 0.25, 0], chest: [0.1, 0.35, 0], head: [-0.16, -0.5, 0],
    legL: [-0.95, 0, 0.26], shinL: [0.95], footL: [0.15], legR: [0.68, 0, -0.3], shinR: [0.3], footR: [0.55],
    armR: [-1.6, 0, -0.32], foreR: [-0.03], handR: [0.05], armL: [-0.45, 0, 0.5], foreL: [-1.95], handL: [0.3] });
  def('ptJabREnd', { root: [0, -0.19, 0.18], hips: [0.08, 0.52, 0], spine: [0.32, 0.3, 0], chest: [0.12, 0.38, 0], head: [-0.2, -0.55, 0],
    legL: [-1.0, 0, 0.26], shinL: [1.0], footL: [0.15], legR: [0.7, 0, -0.3], shinR: [0.35], footR: [0.5],
    armR: [-1.42, 0, -0.38], foreR: [-0.4], handR: [0.1], armL: [-0.35, 0, 0.5], foreL: [-1.95], handL: [0.3] });
  // rajada: socos inclinados para dentro, ombros trocando
  def('ptRushL', { root: [0, -0.22, 0.16], hips: [0.1, -0.25, 0], spine: [0.35, -0.2, 0], chest: [0.12, -0.25, 0], head: [-0.3, 0.3, 0],
    legL: [-0.95, 0, 0.3], shinL: [1.0], footL: [0.2], legR: [0.55, 0, -0.32], shinR: [0.6], footR: [0.35],
    armL: [-1.6, 0, 0.12], foreL: [-0.05], handL: [0], armR: [-0.7, 0, -0.35], foreR: [-1.9], handR: [0.3] });
  def('ptRushR', { root: [0, -0.22, 0.16], hips: [0.1, 0.25, 0], spine: [0.35, 0.2, 0], chest: [0.12, 0.25, 0], head: [-0.3, -0.3, 0],
    legL: [-0.95, 0, 0.3], shinL: [1.0], footL: [0.2], legR: [0.55, 0, -0.32], shinR: [0.6], footR: [0.35],
    armR: [-1.6, 0, -0.12], foreR: [-0.05], handR: [0], armL: [-0.7, 0, 0.35], foreL: [-1.9], handL: [0.3] });
  // gancho ascendente
  def('ptUpperLoad', { root: [0, -0.42, 0], hips: [0.2, -0.5, 0], spine: [0.55, -0.25, 0], chest: [0.2, -0.3, 0], head: [-0.5, 0.6, 0],
    legL: [-1.2, 0, 0.4], shinL: [1.8], footL: [0.3], legR: [-0.2, 0, -0.42], shinR: [1.5], footR: [0.3],
    armR: [0.6, 0, -0.35], foreR: [-1.8], handR: [0.4], armL: [-1.1, 0, 0.45], foreL: [-1.3], handL: [0.3] });
  def('ptUpper', { root: [0, 0.08, 0.1], hips: [-0.05, 0.45, 0], spine: [-0.25, 0.3, 0], chest: [-0.2, 0.35, 0], head: [-0.45, -0.35, 0],
    legL: [-0.3, 0, 0.22], shinL: [0.2], footL: [0.6], legR: [0.35, 0, -0.25], shinR: [0.3], footR: [0.7],
    armR: [-2.75, 0, -0.15], foreR: [-0.7], handR: [0.1], armL: [0.3, 0, 0.6], foreL: [-1.6], handL: [0.3] });
  // cotovelada
  def('ptElbowLoad', { root: [0, -0.2, -0.04], hips: [0.05, -0.75, 0], spine: [0.2, -0.32, 0], chest: [0.05, -0.35, 0], head: [-0.15, 0.9, 0],
    legL: [-0.7, 0, 0.34], shinL: [0.9], footL: [0.15], legR: [0.45, 0, -0.34], shinR: [0.85], footR: [0.1],
    armR: [0.35, 0, -0.7], foreR: [-2.3], handR: [0.4], armL: [-1.2, 0, 0.6], foreL: [-0.5], handL: [-0.5] });
  def('ptElbow', { root: [0, -0.22, 0.24], hips: [0.1, 0.62, 0], spine: [0.32, 0.38, 0], chest: [0.15, 0.45, 0], head: [-0.2, -0.65, 0],
    legL: [-1.0, 0, 0.25], shinL: [1.0], footL: [0.15], legR: [0.7, 0, -0.3], shinR: [0.35], footR: [0.55],
    armR: [-1.45, 0, 0.15], foreR: [-2.55], handR: [0.4], armL: [0.45, 0, 0.6], foreL: [-1.0], handL: [0.3] });
  // joelhada: agarra, puxa para baixo e sobe o joelho
  def('ptKneeLoad', { root: [0, -0.12, 0.08], hips: [0.08, 0, 0], spine: [0.22], chest: [0.08], head: [-0.25],
    legL: [-0.45, 0, 0.22], shinL: [0.6], footL: [0.2], legR: [0.25, 0, -0.22], shinR: [0.65], footR: [0.25],
    armL: [-1.55, 0, 0.18], foreL: [-0.55], handL: [0.7], armR: [-1.55, 0, -0.18], foreR: [-0.55], handR: [0.7] });
  def('ptKnee', { root: [0, 0.06, 0.14], hips: [0.05, 0.1, 0], spine: [0.38], chest: [0.2], head: [0.15],
    legR: [-1.95, 0, -0.05], shinR: [2.35], footR: [0.7], legL: [0.12, 0, 0.12], shinL: [0.1], footL: [0.55],
    armL: [-0.85, 0, 0.12], foreL: [-1.35], handL: [0.8], armR: [-0.85, 0, -0.12], foreR: [-1.35], handR: [0.8] });

  // ---------- chutes ----------
  // Reppū: chute giratório baixo (o giro vem do 'spin' do golpe)
  def('ptReppuLoad', { root: [0, -0.45, 0], hips: [0.12, 0.65, 0], spine: [0.45, 0.3, 0], chest: [0.15, 0.3, 0], head: [-0.35, -0.6, 0],
    legL: [-1.3, 0, 0.42], shinL: [2.0], footL: [0.3], legR: [-0.4, 0, -0.42], shinR: [1.45], footR: [0.3],
    armL: [-0.9, 0, 0.9], foreL: [-0.8], handL: [0.3], armR: [0.4, 0, -0.5], foreR: [-1.5], handR: [0.3] });
  def('ptReppu', { root: [0, -0.56, 0], hips: [0.15, -1.3, 0], spine: [0.55, 0, -0.3], chest: [0.15, 0, -0.1], head: [-0.25, 1.0, 0.15],
    legL: [-1.6, 0, 0.35], shinL: [2.3], footL: [0.4], legR: [-0.12, 0, -1.45], shinR: [0.05], footR: [0.35],
    armL: [-0.5, 0, 0.35], foreL: [-0.15], handL: [1.2], armR: [-0.4, 0, -1.25], foreR: [-0.3], handR: [-0.3] });
  def('ptReppuEnd', { root: [0, -0.4, 0], hips: [0.1, -0.7, 0], spine: [0.42, -0.1, -0.1], chest: [0.12, -0.1, 0], head: [-0.3, 0.75, 0],
    legL: [-1.2, 0, 0.4], shinL: [1.8], footL: [0.3], legR: [0.2, 0, -0.75], shinR: [0.9], footR: [0.25],
    armL: [-0.9, 0, 0.6], foreL: [-0.6], handL: [-0.4], armR: [0.4, 0, -0.3], foreR: [-1.4], handR: [0.3] });
  // Senpū: chute alto giratório na altura da cabeça
  def('ptSenpuuLoad', { root: [0, -0.22, 0], hips: [0.05, 0.75, 0], spine: [0.12, 0.42, 0], chest: [0, 0.42, 0], head: [-0.05, -0.8, 0],
    legL: [-0.6, 0, 0.3], shinL: [0.95], footL: [0.3], legR: [0.2, 0, -0.35], shinR: [0.95], footR: [0.3],
    armL: [-0.85, 0, 1.0], foreL: [-0.85], handL: [0.2], armR: [0.35, 0, -0.65], foreR: [-1.5], handR: [0.3] });
  def('ptSenpuu', { root: [0, 0.06, 0], hips: [0.25, -1.35, 0], spine: [-0.3, 0, -0.55], chest: [0, 0, -0.25], head: [0, 1.1, 0.4],
    legR: [-0.5, 0, -2.08], shinR: [0.05], footR: [0.6], legL: [0.05, 0, 0.12], shinL: [0.2], footL: [0.55],
    armL: [-0.3, 0, 1.5], foreL: [-0.3], handL: [-0.3], armR: [-0.55, 0, -0.6], foreR: [-1.4], handR: [0.3] });
  def('ptSenpuuEnd', { root: [0, -0.12, 0], hips: [0.12, -0.9, 0], spine: [0.05, 0, -0.3], chest: [0.02, 0, -0.1], head: [-0.05, 0.85, 0.2],
    legR: [-0.3, 0, -1.2], shinR: [0.9], footR: [0.4], legL: [0, 0, 0.2], shinL: [0.45], footL: [0.3],
    armL: [-0.7, 0, 1.1], foreL: [-0.6], handL: [-0.3], armR: [0.1, 0, -0.6], foreR: [-1.4], handR: [0.3] });
  // Daisenpū: chute giratório saltando (os dois joelhos passam pelo alto)
  def('ptDaisenpuu', { root: [0, 0.1, 0], hips: [-0.3, -1.25, 0.25], spine: [-0.15, 0, -0.45], chest: [0, 0, -0.2], head: [0.05, 1.1, 0.35],
    legR: [-0.45, 0, -1.95], shinR: [0.05], footR: [0.6], legL: [-1.4, 0, 0.35], shinL: [1.9], footL: [0.6],
    armL: [-0.2, 0, 1.6], foreL: [-0.2], handL: [-0.3], armR: [0.3, 0, -1.2], foreR: [-0.6], handR: [0.3] });
  // Shōfū: agacha com as mãos no chão e solta o chute vertical que lança
  def('ptShofuLoad', { root: [0, -0.62, 0], hips: [0.3, 0, 0], spine: [0.7], chest: [0.25], head: [-0.75],
    legL: [-1.7, 0, 0.45], shinL: [2.45], footL: [0.5], legR: [-1.4, 0, -0.45], shinR: [2.4], footR: [0.5],
    armL: [-0.8, 0, 0.3], foreL: [-0.2], handL: [1.3], armR: [-0.8, 0, -0.3], foreR: [-0.2], handR: [1.3] });
  def('ptShofu', { root: [0, 0.08, 0], hips: [-0.15, 0, 0], spine: [-0.4], chest: [-0.15], head: [-0.25],
    legR: [-2.95, 0, -0.05], shinR: [0.02], footR: [0.7], legL: [0.12, 0, 0.1], shinL: [0.08], footL: [0.5],
    armL: [-0.15, 0, 1.25], foreL: [-0.3], handL: [-0.3], armR: [-0.15, 0, -1.25], foreR: [-0.3], handR: [-0.3] });
  def('ptShofuEnd', { root: [0, -0.02, 0], hips: [-0.05, 0, 0], spine: [-0.15], chest: [-0.05], head: [-0.15],
    legR: [-2.1, 0, -0.05], shinR: [0.9], footR: [0.5], legL: [0.05, 0, 0.1], shinL: [0.25], footL: [0.3],
    armL: [-0.4, 0, 1.0], foreL: [-0.5], handL: [-0.3], armR: [-0.4, 0, -1.0], foreR: [-0.5], handR: [-0.3] });
  // Dynamic Entry: corrida, voadora com o pé esticado à frente, pouso
  def('ptDynLoad', { root: [0, -0.36, 0], hips: [0.25, -0.3, 0], spine: [0.55], chest: [0.15], head: [-0.6],
    legL: [-1.3, 0, 0.3], shinL: [2.0], footL: [0.3], legR: [-0.2, 0, -0.3], shinR: [1.5], footR: [0.4],
    armL: [0.95, 0, 0.4], foreL: [-0.2], handL: [0.4], armR: [0.95, 0, -0.4], foreR: [-0.2], handR: [0.4] });
  def('ptDynEntry', { hips: [-0.55, -0.45, 0], spine: [0.25, 0, 0], chest: [0.1], head: [0.35, 0.45, 0],
    legR: [-1.75, 0, -0.12], shinR: [0], footR: [-0.35], legL: [-1.0, 0, 0.25], shinL: [2.25], footL: [0.5],
    armL: [-0.5, 0, 1.15], foreL: [-0.45], handL: [0.3], armR: [0.65, 0, -0.95], foreR: [-0.3], handR: [0.3] });
  def('ptDynLand', { root: [0, -0.5, 0.05], hips: [0.2, -0.3, 0], spine: [0.6, -0.05, 0], chest: [0.2], head: [-0.85, 0.3, 0],
    legL: [-1.5, 0, 0.42], shinL: [2.2], footL: [0.45], legR: [0.15, 0, -0.4], shinR: [2.1], footR: [0.8],
    armL: [-1.25, 0, 0.5], foreL: [-0.5], handL: [-0.8], armR: [0.6, 0, 0.1], foreR: [-1.6], handR: [0.25, 0, 0.3] });
  // parada de mão / chute de capoeira invertido / estrela
  def('ptHandstand', { root: [0, 0.34, 0], hips: [3.0, 0, 0], spine: [0.1], chest: [0.05], head: [-0.6],
    legL: [0.7, 0, 0.38], shinL: [0.15], footL: [0.6], legR: [-0.55, 0, -0.38], shinR: [0.2], footR: [0.6],
    armL: [-3.0, 0, 0.3], foreL: [-0.05], handL: [-1.3], armR: [-3.0, 0, -0.3], foreR: [-0.05], handR: [-1.3] });
  def('ptHandKick', { root: [0, 0.34, 0], hips: [3.0, 0, 0], spine: [0.1], chest: [0.05], head: [-0.6],
    legL: [-0.05, 0, 1.45], shinL: [0.05], footL: [0.6], legR: [-0.05, 0, -1.45], shinR: [0.05], footR: [0.6],
    armL: [-3.0, 0, 0.32], foreL: [-0.05], handL: [-1.3], armR: [-3.0, 0, -0.32], foreR: [-0.05], handR: [-1.3] });
  def('ptStar', { spine: [0], chest: [-0.05], head: [0],
    legL: [-0.05, 0, 0.85], shinL: [0.1], footL: [0.4], legR: [-0.05, 0, -0.85], shinR: [0.1], footR: [0.4],
    armL: [-0.3, 0, 2.3], foreL: [-0.05], handL: [-0.6], armR: [-0.3, 0, -2.3], foreR: [-0.05], handR: [-0.6] });
  // chute de machado: sobe a perna esticada e desce o calcanhar
  def('ptAxeUp', { root: [0, 0.06, 0], hips: [-0.1, 0.2, 0], spine: [-0.28], chest: [-0.1], head: [0.12, -0.1, 0],
    legR: [-2.85, 0, -0.15], shinR: [0.02], footR: [0.4], legL: [0.1, 0, 0.12], shinL: [0.15], footL: [0.45],
    armL: [-0.6, 0, 1.2], foreL: [-0.4], handL: [0.2], armR: [-0.6, 0, -1.2], foreR: [-0.4], handR: [0.2] });
  def('ptAxeDown', { root: [0, -0.32, 0.22], hips: [0.15, 0.15, 0], spine: [0.55], chest: [0.3], head: [-0.35],
    legR: [-0.95, 0, -0.1], shinR: [0.1], footR: [-0.3], legL: [0.45, 0, 0.12], shinL: [1.05], footL: [0.3],
    armL: [0.5, 0, 0.6], foreL: [-0.5], handL: [0.3], armR: [0.5, 0, -0.6], foreR: [-0.5], handR: [0.3] });
  // rasteira: bem baixo, mão no chão, perna varrendo
  def('ptSweep', { root: [0, -0.66, 0], hips: [0.2, -1.25, 0], spine: [0.7, 0, -0.35], chest: [0.2, 0, -0.1], head: [-0.35, 1.0, 0.2],
    legL: [-1.75, 0, 0.4], shinL: [2.5], footL: [0.45], legR: [0.1, 0, -1.5], shinR: [0.05], footR: [0.4],
    armL: [-0.7, 0, 0.2], foreL: [-0.1], handL: [1.3], armR: [-0.6, 0, -0.2], foreR: [-0.1], handR: [1.3] });

  // ---------- técnicas de Guy e Lee ----------
  // pose "Nice Guy": polegar para cima, mão esquerda na cintura, sorriso
  def('ptNiceGuyLoad', { root: [0, -0.08, 0], hips: [0, 0.35, 0], spine: [0.08, 0.2, 0], chest: [0.05, 0.25, 0], head: [0.15, -0.3, 0],
    legL: [-0.3, 0, 0.25], shinL: [0.35], legR: [0.2, 0, -0.3], shinR: [0.35],
    armL: [0.3, 0, 0.6], foreL: [-1.9], handL: [0.3, 0, 0.4], armR: [0.3, 0, -0.45], foreR: [-1.9], handR: [0.3] });
  def('ptNiceGuy', { root: [0, 0.02, 0], hips: [0, 0.25, 0], spine: [-0.08, 0.18, 0], chest: [-0.14, 0.3, 0], head: [-0.15, -0.35, 0.14],
    legL: [-0.25, 0, 0.26], shinL: [0.15], footL: [0.05], legR: [0.18, 0, -0.32], shinR: [0.1],
    armL: [0.3, 0, 0.68], foreL: [-1.95], handL: [0.3, 0, 0.45], armR: [-1.55, 0, -0.22], foreR: [-0.3], handR: [0, 0.6, -0.5] });
  // saudação do punho na palma (início/fim de luta)
  def('ptSalute', { root: [0, -0.02, 0], spine: [0.25], chest: [0.12], head: [0.3],
    legL: [-0.05, 0, 0.08], shinL: [0.08], legR: [0.05, 0, -0.08], shinR: [0.08],
    armL: [-1.05, 0, -0.42], foreL: [-1.55], handL: [0, 0, -0.5], armR: [-1.05, 0, 0.42], foreR: [-1.55], handR: [0.3] });
  // Punho Bêbado: cambaleia para um lado e para o outro, golpe mole e queda chutando
  def('ptDrunk1', { root: [0.08, -0.16, 0], hips: [0, 0.22, 0.12], spine: [0.1, 0.2, 0.22], chest: [0.05, 0.15, 0.15], head: [0.22, -0.3, 0.38],
    legL: [-0.4, 0, 0.42], shinL: [0.7], footL: [0.15], legR: [0.3, 0, -0.05], shinR: [0.95], footR: [0.4],
    armL: [-0.4, 0, 0.95], foreL: [-1.2], handL: [1.0], armR: [-1.05, 0, -0.2], foreR: [-1.5], handR: [0.9] });
  def('ptDrunk2', { root: [-0.1, -0.2, 0], hips: [0, -0.3, -0.15], spine: [0.22, -0.2, -0.26], chest: [0.05, -0.12, -0.15], head: [-0.12, 0.42, -0.32],
    legL: [-0.2, 0, -0.12], shinL: [0.95], footL: [0.35], legR: [0.22, 0, -0.38], shinR: [0.5], footR: [0.1],
    armL: [-1.3, 0, 0.3], foreL: [-1.05], handL: [0.95], armR: [-0.2, 0, -1.05], foreR: [-0.6], handR: [1.1] });
  def('ptDrunkStrike', { root: [0, -0.26, 0.16], hips: [0.05, 0.62, 0.1], spine: [0.45, 0.35, 0.15], chest: [0.15, 0.3, 0.1], head: [-0.3, -0.5, 0.25],
    legR: [-0.9, 0, -0.2], shinR: [0.85], footR: [0.2], legL: [0.6, 0, 0.35], shinL: [0.6], footL: [0.4],
    armR: [-1.45, 0, -0.6], foreR: [-0.3], handR: [0.95], armL: [0.4, 0, 0.85], foreL: [-0.8], handL: [0.9] });
  def('ptDrunkFall', { root: [0, -0.48, 0], hips: [-0.62, 0, 0.1], spine: [-0.2, 0, 0.1], chest: [-0.05], head: [0.42, 0, 0.2],
    legR: [-2.05, 0, -0.1], shinR: [0.2], footR: [0.6], legL: [-0.6, 0, 0.22], shinL: [1.6], footL: [0.4],
    armL: [0.6, 0, 1.0], foreL: [-0.4], handL: [1.2], armR: [0.6, 0, -1.0], foreR: [-0.4], handR: [1.2] });
  // tirar os pesos das pernas
  def('ptWeightsBend', { root: [0, -0.36, 0], hips: [0.3, 0.2, 0], spine: [0.85, 0.05, 0.1], chest: [0.35], head: [0.25, -0.1, 0],
    legL: [-0.5, 0, 0.25], shinL: [1.0], footL: [0.2], legR: [0.1, 0, -0.28], shinR: [0.75], footR: [0.15],
    armL: [-0.75, 0, 0.12], foreL: [-0.25], handL: [0.6], armR: [-0.85, 0, 0.05], foreR: [-0.35], handR: [0.6] });
  def('ptWeightsHold', { root: [0, -0.02, 0], spine: [-0.06], chest: [-0.12], head: [-0.15],
    legL: [-0.1, 0, 0.3], shinL: [0.12], legR: [0.1, 0, -0.3], shinR: [0.12],
    armL: [-0.25, 0, 1.2], foreL: [-0.25], handL: [0.4], armR: [-0.25, 0, -1.2], foreR: [-0.25], handR: [0.4] });
  def('ptWeightsDrop', { root: [0, -0.05, 0], spine: [-0.1], chest: [-0.18], head: [-0.2],
    legL: [-0.1, 0, 0.32], shinL: [0.15], legR: [0.1, 0, -0.32], shinR: [0.15],
    armL: [0.1, 0, 0.95], foreL: [-0.15], handL: [-0.7], armR: [0.1, 0, -0.95], foreR: [-0.15], handR: [-0.7] });
  // Kage Buyō: aparece atrás do alvo no ar, dois dedos apontando, pernas recolhidas
  def('ptKageBuyo', { hips: [0.2, 0, 0], spine: [0.25], chest: [0.05], head: [-0.45],
    armR: [-1.7, 0, -0.1], foreR: [-0.1], handR: [-0.9], armL: [0.5, 0, 0.8], foreL: [-1.2], handL: [0.3],
    legL: [-1.6, 0, 0.3], shinL: [2.2], footL: [0.6], legR: [-0.6, 0, -0.2], shinR: [1.4], footR: [0.6] });
  // arremesso em parafuso: abraça, gira esticado e crava para baixo
  def('ptScrewGrab', { root: [0, -0.1, 0.05], spine: [0.3], chest: [0.15], head: [-0.1],
    legL: [-0.9, 0, 0.12], shinL: [1.4], footL: [0.5], legR: [-0.5, 0, -0.12], shinR: [1.0], footR: [0.5],
    armL: [-1.3, 0, -0.6], foreL: [-1.6], handL: [0.4], armR: [-1.3, 0, 0.6], foreR: [-1.6], handR: [0.4] });
  def('ptScrewSpin', { hips: [0.1], spine: [0.05], chest: [0], head: [0.05],
    legL: [-0.1, 0, 0.04], shinL: [0.05], footL: [0.7], legR: [-0.1, 0, -0.04], shinR: [0.05], footR: [0.7],
    armL: [-1.25, 0, -0.7], foreL: [-1.7], handL: [0.3], armR: [-1.25, 0, 0.7], foreR: [-1.7], handR: [0.3] });
  def('ptScrewThrow', { root: [0, -0.2, 0.1], hips: [0.3], spine: [0.6], chest: [0.3], head: [-0.4],
    legL: [0.45, 0, 0.15], shinL: [0.8], footL: [0.5], legR: [0.5, 0, -0.15], shinR: [0.9], footR: [0.5],
    armL: [-2.3, 0, 0.25], foreL: [-0.1], handL: [-0.6], armR: [-2.3, 0, -0.25], foreR: [-0.1], handR: [-0.6] });
  // Omote Renge: de cabeça para baixo abraçando o alvo (o giro vem do golpe)
  def('ptRengeWrap', { root: [0, 0.2, 0], hips: [3.05, 0, 0], spine: [0.05], chest: [0], head: [-0.2],
    legL: [-0.05, 0, 0.05], shinL: [0.05], footL: [0.7], legR: [-0.05, 0, -0.05], shinR: [0.05], footR: [0.7],
    armL: [-1.35, 0, -0.65], foreL: [-1.6], handL: [0.4], armR: [-1.35, 0, 0.65], foreR: [-1.6], handR: [0.4] });
  // abertura dos portões: tensiona (punhos ao lado do quadril) e grita com o peito aberto
  def('ptGateSeal', { root: [0, -0.12, 0], spine: [0.12], chest: [0.05], head: [0.25],
    legL: [-0.35, 0, 0.32], shinL: [0.45], legR: [-0.2, 0, -0.32], shinR: [0.45],
    armL: [-1.25, 0, -0.62], foreL: [-1.85], handL: [0.2], armR: [-1.25, 0, 0.62], foreR: [-1.85], handR: [0.2] });
  def('ptGateTense', { root: [0, -0.28, 0], hips: [0.05, 0, 0], spine: [0.32], chest: [0.25], head: [0.3],
    legL: [-0.62, 0, 0.52], shinL: [1.05], footL: [0.1], legR: [-0.62, 0, -0.52], shinR: [1.05], footR: [0.1],
    armL: [0.22, 0, 0.42], foreL: [-1.95], handL: [0.6], armR: [0.22, 0, -0.42], foreR: [-1.95], handR: [0.6] });
  def('ptGateRoar', { root: [0, -0.32, 0], spine: [-0.25], chest: [-0.35], head: [-0.6],
    legL: [-0.55, 0, 0.65], shinL: [1.0], footL: [0.1], legR: [-0.55, 0, -0.65], shinR: [1.0], footR: [0.1],
    armL: [-0.3, 0, 1.12], foreL: [-1.75], handL: [0.5], armR: [-0.3, 0, -1.12], foreR: [-1.75], handR: [0.5] });
  // deslocamento veloz (shunshin): baixo, tronco à frente, braços para trás
  def('ptDash', { root: [0, -0.3, 0.05], hips: [0.3, 0, 0], spine: [0.55], chest: [0.15], head: [-0.65],
    legL: [-1.2, 0, 0.15], shinL: [1.2], footL: [0.3], legR: [0.75, 0, -0.15], shinR: [1.5], footR: [0.6],
    armL: [1.25, 0, 0.3], foreL: [-0.15], handL: [0.5], armR: [1.25, 0, -0.3], foreR: [-0.15], handR: [0.5] });
  def('ptDashStop', { root: [0, -0.42, 0], hips: [-0.05, -0.45, 0], spine: [0.35, -0.05, 0], chest: [0.1], head: [-0.4, 0.6, 0],
    legL: [-0.95, 0, 0.5], shinL: [0.65], footL: [0.1], legR: [-0.3, 0, -0.42], shinR: [1.75], footR: [0.5],
    armL: [-1.2, 0, 0.62], foreL: [-0.5], handL: [-0.6], armR: [0.45, 0, 0.15], foreR: [-1.6], handR: [0.25, 0, 0.3] });
  // no ar e pouso
  def('ptRise', { hips: [0.05], spine: [0.15], chest: [0], head: [-0.3],
    legL: [-1.55, 0, 0.2], shinL: [2.1], footL: [0.55], legR: [-0.3, 0, -0.12], shinR: [0.95], footR: [0.6],
    armL: [0.65, 0, 0.5], foreL: [-0.35], handL: [0.4], armR: [0.65, 0, -0.5], foreR: [-0.35], handR: [0.4] });
  def('ptFall', { hips: [0.05], spine: [0.1], chest: [-0.02], head: [-0.15],
    legL: [-0.75, 0, 0.26], shinL: [1.05], footL: [0.35], legR: [-0.2, 0, -0.22], shinR: [0.75], footR: [0.35],
    armL: [-0.6, 0, 1.2], foreL: [-0.5], handL: [-0.3], armR: [-0.6, 0, -1.2], foreR: [-0.5], handR: [-0.3] });
  def('ptFlip', { hips: [0.25], spine: [0.45], chest: [0.35], head: [0.1],
    legL: [-1.95, 0, 0.18], shinL: [2.45], footL: [0.6], legR: [-1.8, 0, -0.18], shinR: [2.4], footR: [0.6],
    armL: [-1.0, 0, 0.15], foreL: [-1.9], handL: [0.3], armR: [-1.0, 0, -0.15], foreR: [-1.9], handR: [0.3] });
  def('ptLand', { root: [0, -0.52, 0], hips: [0.28, 0.15, 0], spine: [0.65, 0.05, 0], chest: [0.22, -0.1, 0], head: [-0.95, 0, 0],
    legL: [-1.55, 0, 0.45], shinL: [2.25], footL: [0.5], legR: [0.15, 0, -0.35], shinR: [2.15], footR: [0.9],
    armR: [-1.15, 0, -0.08], foreR: [-0.1], handR: [0.2], armL: [0.75, 0, 1.05], foreL: [-0.3], handL: [-0.3] });

  // ---------- guarda com a DIREITA à frente (contrato do P&D): as poses acima foram feitas com a esquerda à frente; aqui viram ----------
  const M = (n) => G.mirrorPose(PO[n]);
  for (const n of ['ptStance', 'ptStanceHi', 'ptDashStop', 'ptDynLand', 'ptUpperLoad', 'ptUpper', 'ptElbowLoad', 'ptElbow']) def(n, M(n));
  // socos: ptPunchR = direto da mão da frente (direita), ptPunchL = a esquerda que sai das costas
  def('ptPunchRLoad', M('ptJabLLoad')); def('ptPunchR', M('ptJabL')); def('ptPunchREnd', M('ptJabLEnd'));
  def('ptPunchLLoad', M('ptJabRLoad')); def('ptPunchL', M('ptJabR')); def('ptPunchLEnd', M('ptJabREnd'));
  for (const s of ['Load', '', 'End']) { def('ptJabR' + s, Object.assign({}, PO['ptPunchR' + s])); def('ptJabL' + s, Object.assign({}, PO['ptPunchL' + s])); }
  const alias = (n, src) => def(n, Object.assign({}, PO[src]));
  // nomes da tabela do P&D que são poses já feitas acima
  alias('ptSenpuHighLoad', 'ptSenpuuLoad'); alias('ptSenpuHigh', 'ptSenpuu'); alias('ptSenpuHighEnd', 'ptSenpuuEnd');
  alias('ptSenpuLowLoad', 'ptReppuLoad'); alias('ptSenpuLow', 'ptReppu'); alias('ptSenpuLowEnd', 'ptReppuEnd');
  alias('ptBlurRun', 'ptDash'); alias('ptHeelUp', 'ptAxeUp'); alias('ptHeelDrop', 'ptAxeDown');
  alias('ptLotusGrab', 'ptRengeWrap'); alias('ptDrunkSway', 'ptDrunk1'); alias('ptGateCrossOld', 'ptGateSeal');
  alias('ptWeightsLet', 'ptWeightsDrop'); alias('ptWeightsDrop', 'ptWeightsBend'); // contrato: ptWeightsDrop = curvado tirando os pesos
  def('ptElbowEnd', { root: [0, -0.2, 0.2], hips: [0.08, -0.5, 0], spine: [0.28, -0.3, 0], chest: [0.12, -0.35, 0], head: [-0.15, 0.55, 0],
    legR: [-0.95, 0, -0.25], shinR: [1.0], footR: [0.15], legL: [0.65, 0, 0.3], shinL: [0.4], footL: [0.5],
    armL: [-1.2, 0, -0.4], foreL: [-2.2], handL: [0.4], armR: [0.3, 0, -0.55], foreR: [-1.2], handR: [0.3] });
  // concentração dos portões: agachado, braços cruzados à frente
  def('ptGateCross', { root: [0, -0.3, 0], hips: [0.08, 0, 0], spine: [0.35], chest: [0.2], head: [0.35],
    legL: [-0.65, 0, 0.55], shinL: [1.1], footL: [0.1], legR: [-0.65, 0, -0.55], shinR: [1.1], footR: [0.1],
    armL: [-1.3, 0, -0.72], foreL: [-1.9], handL: [0.4], armR: [-1.3, 0, 0.72], foreR: [-1.9], handR: [0.4] });
  def('ptBreath', { root: [0, -0.06, 0], spine: [-0.12], chest: [-0.22], head: [-0.25],
    legL: [-0.12, 0, 0.3], shinL: [0.15], legR: [0.08, 0, -0.3], shinR: [0.15],
    armL: [-0.55, 0, -0.05], foreL: [-1.25], handL: [0.6, 0, -0.35], armR: [-0.55, 0, 0.05], foreR: [-1.25], handR: [0.6, 0, 0.35] });
  def('ptMeditate', { root: [0, -0.04, 0], spine: [0.05], chest: [0], head: [0.22],
    legL: [-0.05, 0, 0.12], shinL: [0.08], legR: [0.05, 0, -0.12], shinR: [0.08],
    armR: [-0.65, 0, 0.4], foreR: [-2.25], handR: [0.3], armL: [0.12, 0, 0.15], foreL: [-0.2], handL: [0.3] });
  def('ptIron', { root: [0, -0.3, 0], hips: [0.05], spine: [0.2], chest: [0], head: [-0.12],
    legL: [-0.6, 0, 0.62], shinL: [1.0], footL: [0.1], legR: [-0.6, 0, -0.62], shinR: [1.0], footR: [0.1],
    armL: [-0.3, 0, 1.45], foreL: [-1.95], handL: [0.5], armR: [-0.3, 0, -1.45], foreR: [-1.95], handR: [0.5] });
  def('ptVision', { root: [0, -0.1, 0], hips: [0, 0.42, 0], spine: [0.08, 0.12, 0], chest: [0, 0.15, 0], head: [0.05, -0.45, 0],
    legR: [-0.55, 0, -0.3], shinR: [0.65], legL: [0.35, 0, 0.32], shinL: [0.7],
    armR: [-1.85, 0, 0.35], foreR: [-1.75], handR: [-0.35], armL: [0.55, 0, -0.18], foreL: [-1.65], handL: [0.25, 0, -0.3] });
  // Gōriki Senpū: tronco torcido carregando o giro e o chute pesado na altura do peito
  def('ptGorikiWind', { root: [0, -0.36, 0], hips: [0.08, 0.9, 0], spine: [0.15, 0.55, 0], chest: [0.05, 0.5, 0], head: [-0.05, -1.05, 0],
    legL: [-0.72, 0, 0.36], shinL: [1.25], footL: [0.2], legR: [0.12, 0, -0.42], shinR: [1.1], footR: [0.2],
    armL: [-0.3, 0, 1.3], foreL: [-0.6], handL: [0.3], armR: [0.6, 0, -0.9], foreR: [-1.0], handR: [0.3] });
  def('ptGorikiKick', { root: [0, -0.08, 0], hips: [0.15, -1.42, 0], spine: [-0.15, 0, -0.45], chest: [0, 0, -0.2], head: [0, 1.15, 0.3],
    legR: [-0.2, 0, -1.65], shinR: [0.05], footR: [0.4], legL: [0.1, 0, 0.15], shinL: [0.45], footL: [0.3],
    armL: [-0.2, 0, 1.6], foreL: [-0.2], handL: [-0.3], armR: [0.25, 0, -1.0], foreR: [-1.0], handR: [0.3] });
  def('ptGorikiEnd', { root: [0, -0.22, 0], hips: [0.1, -0.8, 0], spine: [0.15, 0, -0.2], chest: [0.05], head: [-0.1, 0.8, 0.1],
    legR: [-0.2, 0, -0.9], shinR: [1.0], footR: [0.3], legL: [0.05, 0, 0.25], shinL: [0.7], footL: [0.2],
    armL: [-0.7, 0, 1.0], foreL: [-0.7], handL: [-0.2], armR: [0.3, 0, -0.6], foreR: [-1.4], handR: [0.3] });
  // Dai Senkō: encolhido no alto olhando o alvo, depois mergulha com o calcanhar
  def('ptDaiSenkoUp', { hips: [0.15], spine: [0.3], chest: [0.2], head: [0.45],
    legL: [-1.8, 0, 0.2], shinL: [2.4], footL: [0.6], legR: [-1.1, 0, -0.2], shinR: [2.0], footR: [0.6],
    armL: [-2.6, 0, 0.55], foreL: [-0.5], handL: [-0.3], armR: [-2.6, 0, -0.55], foreR: [-0.5], handR: [-0.3] });
  def('ptDaiSenkoDown', { hips: [0.45, 0, 0], spine: [-0.1], chest: [-0.05], head: [0.4],
    legR: [-1.45, 0, -0.05], shinR: [0], footR: [-0.45], legL: [0.3, 0, 0.15], shinL: [1.45], footL: [0.5],
    armL: [-0.4, 0, 1.35], foreL: [-0.3], handL: [-0.3], armR: [-0.4, 0, -1.35], foreR: [-0.3], handR: [-0.3] });
  // Sekizō: punhos cruzados contraindo, soco com o corpo inteiro
  def('ptElephantLoad', { root: [0, -0.32, -0.05], hips: [0.1, 0, 0], spine: [0.42], chest: [0.25], head: [-0.1],
    legL: [-0.65, 0, 0.55], shinL: [1.15], footL: [0.1], legR: [-0.55, 0, -0.55], shinR: [1.1], footR: [0.1],
    armL: [-1.0, 0, -0.78], foreL: [-0.6], handL: [0.3], armR: [-1.0, 0, 0.78], foreR: [-0.6], handR: [0.3] });
  def('ptElephantPunch', { root: [0, -0.28, 0.3], hips: [0.15, 0.3, 0], spine: [0.45, 0.2, 0], chest: [0.2, 0.3, 0], head: [-0.38, -0.4, 0],
    legL: [-1.15, 0, 0.3], shinL: [1.2], footL: [0.15], legR: [0.85, 0, -0.3], shinR: [0.25], footR: [0.6],
    armR: [-1.6, 0, -0.2], foreR: [-0.02], handR: [0.05], armL: [0.7, 0, 0.45], foreL: [-0.8], handL: [0.3] });
  def('ptElephantEnd', { root: [0, -0.26, 0.26], hips: [0.12, 0.2, 0], spine: [0.38, 0.12, 0], chest: [0.15, 0.2, 0], head: [-0.32, -0.3, 0],
    legL: [-1.05, 0, 0.3], shinL: [1.15], footL: [0.15], legR: [0.8, 0, -0.3], shinR: [0.35], footR: [0.5],
    armR: [-1.45, 0, -0.25], foreR: [-0.5], handR: [0.1], armL: [-0.4, 0, 0.5], foreL: [-1.8], handL: [0.3] });
  // revés giratório (o giro vem do golpe)
  def('ptBackfistLoad', { root: [0, -0.2, 0], hips: [0.05, 0.65, 0], spine: [0.15, 0.4, 0], chest: [0.05, 0.5, 0], head: [-0.1, -0.85, 0],
    legL: [-0.6, 0, 0.32], shinL: [0.85], legR: [0.35, 0, -0.34], shinR: [0.85],
    armR: [-1.25, 0, 0.95], foreR: [-1.9], handR: [0.3], armL: [-0.5, 0, 0.4], foreL: [-1.6], handL: [0.3] });
  def('ptBackfist', { root: [0, -0.18, 0.05], hips: [0.05, -0.9, 0], spine: [0.12, -0.4, 0], chest: [0.02, -0.5, 0], head: [-0.1, 0.95, 0],
    legL: [-0.6, 0, 0.35], shinL: [0.8], legR: [0.45, 0, -0.35], shinR: [0.6], footR: [0.3],
    armR: [-1.5, 0, 0.55], foreR: [-0.08], handR: [0, 0, -0.6], armL: [0.3, 0, 0.6], foreL: [-1.6], handL: [0.3] });
  def('ptBackfistEnd', { root: [0, -0.16, 0.02], hips: [0.05, -1.05, 0], spine: [0.1, -0.45, 0], chest: [0, -0.55, 0], head: [-0.1, 1.0, 0],
    legL: [-0.55, 0, 0.35], shinL: [0.75], legR: [0.45, 0, -0.35], shinR: [0.65],
    armR: [-1.3, 0, -0.25], foreR: [-0.5], handR: [0, 0, -0.3], armL: [0.3, 0, 0.6], foreL: [-1.6], handL: [0.3] });
  // Sombra da Folha: no ar, colado atrás, mão aberta empurrando para a frente
  def('ptShadowLeaf', { hips: [0.2, 0, 0], spine: [0.25], chest: [0.05], head: [-0.4],
    armR: [-1.65, 0, -0.08], foreR: [-0.1], handR: [-1.25], armL: [0.5, 0, 0.8], foreL: [-1.2], handL: [0.3],
    legL: [-1.6, 0, 0.3], shinL: [2.2], footL: [0.6], legR: [-0.6, 0, -0.2], shinR: [1.4], footR: [0.6] });
  // faixas: puxa o braço e solta a faixa à frente
  def('ptBandageLoad', { root: [0, -0.18, -0.05], hips: [0.05, -0.55, 0], spine: [0.12, -0.3, 0], chest: [0, -0.35, 0], head: [-0.1, 0.7, 0],
    legR: [-0.55, 0, -0.32], shinR: [0.8], legL: [0.4, 0, 0.34], shinL: [0.8],
    armR: [0.4, 0, -0.65], foreR: [-1.5], handR: [0.3], armL: [-1.2, 0, 0.4], foreL: [-0.8], handL: [-0.4] });
  def('ptBandageCast', { root: [0, -0.16, 0.12], hips: [0.05, 0.42, 0], spine: [0.22, 0.22, 0], chest: [0.08, 0.3, 0], head: [-0.15, -0.5, 0],
    legR: [-0.85, 0, -0.28], shinR: [0.9], legL: [0.55, 0, 0.32], shinL: [0.4], footL: [0.4],
    armR: [-1.55, 0, -0.18], foreR: [-0.05], handR: [0.35], armL: [-1.1, 0, -0.35], foreL: [-1.35], handL: [0.2] });
  // Lótus: encolhido de cabeça para baixo, girando
  def('ptLotusSpin', { root: [0, 0.2, 0], hips: [3.0, 0, 0], spine: [0.4], chest: [0.3], head: [0.3],
    legL: [-1.6, 0, 0.15], shinL: [2.2], footL: [0.6], legR: [-1.6, 0, -0.15], shinR: [2.2], footR: [0.6],
    armL: [-1.35, 0, -0.65], foreL: [-1.7], handL: [0.4], armR: [-1.35, 0, 0.65], foreR: [-1.7], handR: [0.4] });
  // chute aéreo de lado
  def('ptAirKickLoad', { hips: [0.2, -0.6, 0], spine: [0.35], chest: [0.2], head: [-0.2, 0.6, 0],
    legL: [-1.8, 0, 0.2], shinL: [2.4], footL: [0.6], legR: [-1.6, 0, -0.2], shinR: [2.4], footR: [0.6],
    armL: [-1.0, 0, 0.6], foreL: [-1.6], handL: [0.3], armR: [-1.0, 0, -0.6], foreR: [-1.6], handR: [0.3] });
  def('ptAirKick', { hips: [0, -1.3, 0.2], spine: [0, 0, -0.4], chest: [0, 0, -0.15], head: [0, 1.1, 0.3],
    legR: [-0.1, 0, -1.55], shinR: [0.05], footR: [0.3], legL: [-1.3, 0, 0.2], shinL: [2.1], footL: [0.6],
    armL: [-0.4, 0, 1.3], foreL: [-0.4], handL: [-0.3], armR: [-0.9, 0, -0.3], foreR: [-1.6], handR: [0.3] });
  def('ptAirKickEnd', { hips: [0.1, -0.8, 0.1], spine: [0.1, 0, -0.2], head: [0, 0.8, 0.1],
    legR: [-0.6, 0, -0.8], shinR: [1.2], footR: [0.5], legL: [-1.0, 0, 0.2], shinL: [1.6], footL: [0.5],
    armL: [-0.6, 0, 1.1], foreL: [-0.5], handL: [-0.3], armR: [-0.6, 0, -1.1], foreR: [-0.5], handR: [-0.3] });
  // joelhada descendo, cotovelos juntos à frente
  def('ptKneeDrop', { hips: [0.3], spine: [0.4], chest: [0.2], head: [0.3],
    legR: [-1.5, 0, -0.05], shinR: [2.3], footR: [0.6], legL: [0.2, 0, 0.15], shinL: [1.6], footL: [0.5],
    armL: [-1.2, 0, -0.42], foreL: [-2.0], handL: [0.4], armR: [-1.2, 0, 0.42], foreR: [-2.0], handR: [0.4] });
  // arremesso do peso por cima do ombro
  def('ptWeightThrowLoad', { root: [0, -0.15, -0.08], hips: [0, -0.5, 0], spine: [-0.2, -0.3, 0], chest: [-0.2, -0.35, 0], head: [-0.1, 0.55, 0],
    legL: [-0.6, 0, 0.3], shinL: [0.6], legR: [0.45, 0, -0.32], shinR: [0.75],
    armR: [-2.9, 0, -0.25], foreR: [-1.6], handR: [0.3], armL: [-1.3, 0, 0.5], foreL: [-0.4], handL: [-0.3] });
  def('ptWeightThrow', { root: [0, -0.2, 0.15], hips: [0.08, 0.52, 0], spine: [0.5, 0.35, 0], chest: [0.2, 0.4, 0], head: [-0.3, -0.55, 0],
    legL: [-0.95, 0, 0.3], shinL: [0.95], legR: [0.7, 0, -0.32], shinR: [0.35], footR: [0.5],
    armR: [-1.3, 0, 0.12], foreR: [-0.1], handR: [0.4], armL: [0.5, 0, 0.6], foreL: [-0.9], handL: [0.3] });
  // flexão: corpo deitado reto, braços apoiados
  def('ptPushup', { root: [0, -0.72, 0], hips: [1.42, 0, 0], spine: [0.02], chest: [0], head: [-1.1],
    legL: [0.02, 0, 0.06], shinL: [0.02], footL: [0.9], legR: [0.02, 0, -0.06], shinR: [0.02], footR: [0.9],
    armL: [-1.45, 0, 0.32], foreL: [-0.1], handL: [-1.3], armR: [-1.45, 0, -0.32], foreR: [-0.1], handR: [-1.3] });
  def('ptPushupDown', { root: [0, -0.84, 0], hips: [1.5, 0, 0], spine: [0.02], chest: [0], head: [-1.15],
    legL: [0.02, 0, 0.06], shinL: [0.02], footL: [0.9], legR: [0.02, 0, -0.06], shinR: [0.02], footR: [0.9],
    armL: [-0.9, 0, 0.6], foreL: [-1.6], handL: [-0.6], armR: [-0.9, 0, -0.6], foreR: [-1.6], handR: [-0.6] });
  def('ptCounterGuard', { root: [0, -0.3, 0], hips: [0.05, 0.5, 0], spine: [0.25, 0.2, 0], chest: [0.08, 0.2, 0], head: [-0.2, -0.55, 0],
    legR: [-0.75, 0, -0.35], shinR: [1.1], footR: [0.1], legL: [0.35, 0, 0.4], shinL: [1.0], footL: [0.1],
    armR: [-1.42, 0, -0.25], foreR: [-0.3], handR: [-1.2], armL: [0.45, 0, -0.18], foreL: [-1.6], handL: [0.25, 0, -0.3] });
  def('ptPointRival', { root: [0, 0, 0], hips: [0, 0.35, 0], spine: [-0.05, 0.25, 0], chest: [-0.12, 0.3, 0], head: [-0.12, -0.55, 0],
    legL: [-0.25, 0, 0.32], shinL: [0.15], legR: [0.2, 0, -0.35], shinR: [0.12],
    armR: [-1.62, 0, -0.08], foreR: [0], handR: [-0.1], armL: [0.3, 0, 0.62], foreL: [-1.9], handL: [0.3, 0, 0.4] });
  def('ptCry', { root: [0, -0.16, 0], spine: [-0.2], chest: [-0.25], head: [-0.48],
    legL: [-0.4, 0, 0.45], shinL: [0.6], legR: [-0.3, 0, -0.45], shinR: [0.6],
    armL: [-2.2, 0, 0.8], foreL: [-1.6], handL: [0.4], armR: [-2.2, 0, -0.8], foreR: [-1.6], handR: [0.4] });
  def('ptKiai', { root: [0, -0.3, 0], spine: [-0.15], chest: [-0.3], head: [-0.35],
    legL: [-0.55, 0, 0.62], shinL: [1.0], footL: [0.1], legR: [-0.55, 0, -0.62], shinR: [1.0], footR: [0.1],
    armL: [0.32, 0, 0.58], foreL: [-0.25], handL: [0.5], armR: [0.32, 0, -0.58], foreR: [-0.25], handR: [0.5] });
  def('ptSunset', { root: [0, -0.05, 0], spine: [-0.1], chest: [-0.18], head: [-0.22],
    legL: [-0.3, 0, 0.25], shinL: [0.35], legR: [0.15, 0, -0.25], shinR: [0.3],
    armL: [-1.2, 0, 1.0], foreL: [-0.6], handL: [-0.3], armR: [-1.2, 0, -1.0], foreR: [-0.6], handR: [-0.3] });
  def('ptDrunkRoll', { root: [0, -0.5, 0], hips: [0.4, 0, 0.6], spine: [0.6], chest: [0.4], head: [0.5],
    legL: [-1.9, 0, 0.2], shinL: [2.4], footL: [0.5], legR: [-1.7, 0, -0.2], shinR: [2.3], footR: [0.5],
    armL: [-1.0, 0, -0.3], foreL: [-1.9], handL: [0.4], armR: [-1.0, 0, 0.3], foreR: [-1.9], handR: [0.4] });
  def('ptDrunkHead', { root: [0, -0.26, 0.3], hips: [0.2, 0.15, 0.1], spine: [0.75, 0, 0.1], chest: [0.35], head: [0.25],
    legR: [-1.0, 0, -0.2], shinR: [0.6], footR: [0.2], legL: [0.8, 0, 0.3], shinL: [0.9], footL: [0.6],
    armL: [0.6, 0, 0.9], foreL: [-0.4], handL: [1.0], armR: [0.7, 0, -0.8], foreR: [-0.5], handR: [1.0] });
  // nunchaku
  def('ptNunSpin', { root: [0, -0.15, 0], hips: [0, -0.3, 0], spine: [0.1, -0.1, 0], chest: [0, -0.15, 0], head: [-0.1, 0.35, 0],
    legL: [-0.55, 0, 0.32], shinL: [0.7], legR: [0.38, 0, -0.34], shinR: [0.7],
    armR: [-2.8, 0, -0.3], foreR: [-0.6], handR: [0.2], armL: [-1.0, 0, 0.5], foreL: [-1.0], handL: [-0.3] });
  def('ptNunStrike', { root: [0, -0.2, 0.15], hips: [0.05, 0.5, 0], spine: [0.3, 0.3, 0], chest: [0.12, 0.35, 0], head: [-0.2, -0.5, 0],
    legL: [-0.95, 0, 0.28], shinL: [0.95], legR: [0.62, 0, -0.3], shinR: [0.35], footR: [0.5],
    armR: [-1.5, 0, 0.3], foreR: [-0.05], handR: [0.8], armL: [0.4, 0, 0.55], foreL: [-1.2], handL: [0.3] });
  def('ptNunThrowLoad', { root: [0, -0.18, 0], hips: [0, -0.5, 0], spine: [0.12, -0.3, 0], chest: [0, -0.4, 0], head: [-0.05, 0.75, 0],
    legL: [-0.6, 0, 0.32], shinL: [0.8], legR: [0.4, 0, -0.34], shinR: [0.8],
    armR: [-1.2, 0, 0.9], foreR: [-1.8], handR: [0.3], armL: [-0.8, 0, 0.5], foreL: [-1.2], handL: [0.2] });
  def('ptNunThrow', { root: [0, -0.18, 0.1], hips: [0.05, 0.62, 0], spine: [0.2, 0.42, 0], chest: [0.05, 0.42, 0], head: [-0.05, -0.65, 0],
    legL: [-0.85, 0, 0.3], shinL: [0.9], legR: [0.6, 0, -0.32], shinR: [0.4], footR: [0.4],
    armR: [-1.4, 0, -1.2], foreR: [-0.1], handR: [-0.3], armL: [0.3, 0, 0.6], foreL: [-1.1], handL: [0.3] });
  // esgotamento depois do 8º portão: curvado, mãos nos joelhos, ofegante
  def('ptExhaust', { root: [0, -0.26, 0], hips: [0.3], spine: [0.62], chest: [0.3], head: [-0.5],
    legL: [-0.6, 0, 0.25], shinL: [0.9], footL: [0.1], legR: [-0.4, 0, -0.25], shinR: [0.8], footR: [0.1],
    armL: [-0.75, 0, 0.1], foreL: [-0.3], handL: [0.4], armR: [-0.75, 0, -0.1], foreR: [-0.3], handR: [0.4] });

  // ---------- golpes do P&D: insere antecipação antes e continuação depois das poses de golpe (não mexe no tempo das chaves) ----------
  const PRE = { ptPunchR: 'ptPunchRLoad', ptPunchL: 'ptPunchLLoad', ptJabR: 'ptJabRLoad', ptJabL: 'ptJabLLoad', ptSenpuHigh: 'ptSenpuHighLoad', ptSenpuLow: 'ptSenpuLowLoad',
    ptShofu: 'ptShofuLoad', ptDynEntry: 'ptDynLoad', ptGorikiKick: 'ptGorikiWind', ptElephantPunch: 'ptElephantLoad', ptBackfist: 'ptBackfistLoad', ptElbow: 'ptElbowLoad',
    ptHeelDrop: 'ptHeelUp', ptAirKick: 'ptAirKickLoad', ptKneeDrop: 'ptDaiSenkoUp', ptDaiSenkoDown: 'ptDaiSenkoUp', ptWeightThrow: 'ptWeightThrowLoad', ptNunStrike: 'ptNunSpin',
    ptNunThrow: 'ptNunThrowLoad', ptBandageCast: 'ptBandageLoad', ptDrunkHead: 'ptDrunkSway', ptKiai: 'ptGateCross', ptGateRoar: 'ptGateTense', ptUpper: 'ptUpperLoad', ptKnee: 'ptKneeLoad' };
  const POST = { ptPunchR: 'ptPunchREnd', ptPunchL: 'ptPunchLEnd', ptJabR: 'ptJabREnd', ptJabL: 'ptJabLEnd', ptSenpuHigh: 'ptSenpuHighEnd', ptSenpuLow: 'ptSenpuLowEnd',
    ptShofu: 'ptShofuEnd', ptGorikiKick: 'ptGorikiEnd', ptElephantPunch: 'ptElephantEnd', ptBackfist: 'ptBackfistEnd', ptElbow: 'ptElbowEnd', ptAirKick: 'ptAirKickEnd' };
  const bname = (n) => (typeof n === 'string' ? n.replace(/^~/, '') : null);
  const mir = (n) => (typeof n === 'string' && n[0] === '~' ? '~' : '');
  function enrich(m) {
    if (!m || !Array.isArray(m.a) || m._ptAnim || m.noEnrich) return;
    m._ptAnim = true;
    const a = m.a, out = [];
    for (let i = 0; i < a.length; i++) {
      const k = a[i], b = bname(k[1]), prev = a[i - 1], next = a[i + 1];
      const pb = prev && bname(prev[1]);
      if (prev && PRE[b] && pb !== b && pb !== PRE[b] && !PRE[pb] && k[0] - prev[0] >= 0.09) out.push([prev[0] + (k[0] - prev[0]) * 0.5, mir(k[1]) + PRE[b], 'out']);
      out.push(k);
      const nb = next && bname(next[1]);
      if (next && POST[b] && nb !== b && nb !== POST[b] && !POST[nb] && !PRE[nb] && next[0] - k[0] >= 0.16) out.push([k[0] + Math.min(0.12, (next[0] - k[0]) * 0.4), mir(k[1]) + POST[b], 'out']);
    }
    m.a = out;
  }
  const compile0 = G.compileMove;
  G.compileMove = function (m, el) { if (el === EL) { try { enrich(m); } catch (e) { console.warn('portoes enrich', e); } } return compile0.apply(this, arguments); };

  // ======================================================================
  // SEQUÊNCIAS PRONTAS (G.PT.SEQ): a = keyframes com antecipação/contato/fechamento, hit = instante do contato,
  // e quando precisar spin/flip/roll/lift/noLock. Uso no golpe: Object.assign({ id, n, ... ev }, G.PT.SEQ.senpuu) e ev no 'hit'.
  // ======================================================================
  const S = 'ptStance';
  const SEQ = {
    jab: { a: [[0, S], [0.05, 'ptPunchRLoad', 'out'], [0.09, 'ptPunchR', 'snap'], [0.17, 'ptPunchR'], [0.24, 'ptPunchREnd', 'out'], [0.36, S, 'sine']], hit: 0.09, noEnrich: true },
    cross: { a: [[0, 'ptPunchREnd'], [0.07, 'ptPunchLLoad', 'out'], [0.12, 'ptPunchL', 'snap'], [0.2, 'ptPunchL'], [0.28, 'ptPunchLEnd', 'out'], [0.42, S, 'sine']], hit: 0.12, noEnrich: true },
    rush: { a: [[0, S], [0.08, 'ptPunchLLoad', 'out'], [0.12, 'ptRushL', 'snap'], [0.18, 'ptRushR', 'snap'], [0.24, 'ptRushL', 'snap'], [0.3, 'ptRushR', 'snap'], [0.36, 'ptRushL', 'snap'], [0.42, 'ptRushR', 'snap'], [0.5, 'ptPunchLEnd', 'out'], [0.66, S, 'sine']], hit: 0.12, every: 0.06, n: 6 },
    upper: { a: [[0, S], [0.1, 'ptUpperLoad', 'out'], [0.16, 'ptUpper', 'snap'], [0.3, 'ptUpper'], [0.5, S, 'sine']], hit: 0.16 },
    elbow: { a: [[0, S], [0.08, 'ptElbowLoad', 'out'], [0.14, 'ptElbow', 'snap'], [0.26, 'ptElbow'], [0.44, S, 'sine']], hit: 0.14 },
    knee: { a: [[0, S], [0.08, 'ptKneeLoad', 'out'], [0.15, 'ptKnee', 'snap'], [0.28, 'ptKnee'], [0.46, S, 'sine']], hit: 0.15 },
    reppu: { a: [[0, S], [0.08, 'ptReppuLoad', 'out'], [0.16, 'ptReppu', 'snap'], [0.34, 'ptReppu'], [0.44, 'ptReppuEnd', 'out'], [0.6, S, 'sine']], spin: [[0.1, 0.4, 1]], hit: 0.2 },
    senpuu: { a: [[0, S], [0.1, 'ptSenpuuLoad', 'out'], [0.14, 'ptSenpuuLoad'], [0.22, 'ptSenpuu', 'snap'], [0.36, 'ptSenpuu'], [0.46, 'ptSenpuuEnd', 'out'], [0.62, S, 'sine']], spin: [[0.13, 0.42, 1]], hit: 0.26 },
    daisenpuu: { a: [[0, S], [0.1, 'ptReppuLoad', 'out'], [0.18, 'ptDaisenpuu', 'snap'], [0.5, 'ptDaisenpuu'], [0.62, 'ptLand', 'out'], [0.85, S, 'sine']], spin: [[0.14, 0.56, 2]], lift: [[0, 0], [0.14, 0.15], [0.3, 0.75], [0.5, 0.55], [0.62, 0]], noLock: true, hit: 0.24, every: 0.2, n: 2 },
    shofu: { a: [[0, S], [0.1, 'ptShofuLoad', 'out'], [0.16, 'ptShofuLoad'], [0.22, 'ptShofu', 'snap'], [0.36, 'ptShofu'], [0.48, 'ptShofuEnd', 'out'], [0.66, S, 'sine']], hit: 0.22 },
    dynEntry: { a: [[0, S], [0.12, 'ptDynLoad', 'out'], [0.18, 'ptDynEntry', 'snap'], [0.5, 'ptDynEntry'], [0.6, 'ptDynLand', 'out'], [0.85, S, 'sine']], lift: [[0, 0], [0.18, 0.55], [0.45, 0.5], [0.6, 0]], noLock: true, hit: 0.3 },
    handstand: { a: [[0, S], [0.1, 'ptShofuLoad', 'out'], [0.24, 'ptHandstand', 'out'], [0.36, 'ptHandKick', 'snap'], [0.62, 'ptHandKick'], [0.74, 'ptHandstand'], [0.9, 'ptLand', 'out'], [1.1, S, 'sine']], spin: [[0.34, 0.66, 1]], noLock: true, hit: 0.4 },
    cartwheel: { a: [[0, S], [0.08, 'ptReppuLoad', 'out'], [0.16, 'ptStar', 'out'], [0.4, 'ptStar'], [0.5, 'ptLand', 'out'], [0.7, S, 'sine']], roll: [[0.12, 0.46, 1]], lift: [[0, 0], [0.14, 0.35], [0.3, 0.45], [0.46, 0]], noLock: true, hit: 0.3 },
    axe: { a: [[0, S], [0.16, 'ptAxeUp', 'out'], [0.26, 'ptAxeUp'], [0.32, 'ptAxeDown', 'snap'], [0.5, 'ptAxeDown'], [0.7, S, 'sine']], hit: 0.32 },
    sweep: { a: [[0, S], [0.08, 'ptShofuLoad', 'out'], [0.14, 'ptSweep', 'snap'], [0.32, 'ptSweep'], [0.44, 'ptReppuEnd', 'out'], [0.6, S, 'sine']], spin: [[0.1, 0.38, 1]], hit: 0.16 },
    niceGuy: { a: [[0, S], [0.15, 'ptNiceGuyLoad', 'out'], [0.3, 'ptNiceGuy', 'back'], [1.0, 'ptNiceGuy'], [1.25, S, 'sine']], hit: 0.32 },
    drunk: { a: [[0, S], [0.2, 'ptDrunk1', 'sine'], [0.48, 'ptDrunk2', 'sine'], [0.6, 'ptDrunkStrike', 'snap'], [0.78, 'ptDrunkStrike'], [0.98, 'ptDrunk1', 'sine'], [1.2, S, 'sine']], hit: 0.6 },
    drunkFall: { a: [[0, S], [0.18, 'ptDrunk2', 'sine'], [0.36, 'ptDrunkFall', 'out'], [0.44, 'ptDrunkFall'], [0.62, 'ptLand', 'out'], [0.85, S, 'sine']], hit: 0.38 },
    weights: { a: [[0, S], [0.2, 'ptWeightsBend', 'io'], [0.55, 'ptWeightsBend'], [0.75, 'ptWeightsHold', 'out'], [1.0, 'ptWeightsHold'], [1.1, 'ptWeightsDrop', 'snap'], [1.4, S, 'sine']], hit: 1.1 },
    kageBuyo: { a: [[0, S], [0.08, 'ptDynLoad', 'out'], [0.14, 'ptKageBuyo', 'snap'], [0.5, 'ptKageBuyo'], [0.6, 'ptFall', 'out'], [0.8, 'ptLand', 'out'], [1.0, S, 'sine']], noLock: true, hit: 0.14 },
    screw: { a: [[0, S], [0.1, 'ptScrewGrab', 'out'], [0.25, 'ptScrewSpin', 'io'], [0.7, 'ptScrewSpin'], [0.8, 'ptScrewThrow', 'snap'], [1.0, 'ptScrewThrow'], [1.2, S, 'sine']], roll: [[0.25, 0.75, 3]], noLock: true, hit: 0.8 },
    renge: { a: [[0, S], [0.1, 'ptShofuLoad', 'out'], [0.18, 'ptShofu', 'snap'], [0.4, 'ptShofu'], [0.5, 'ptRengeWrap', 'out'], [1.0, 'ptRengeWrap'], [1.1, 'ptLand', 'snap'], [1.35, S, 'sine']], spin: [[0.5, 1.05, 4]], noLock: true, hit: 0.18 },
    gateOpen: { a: [[0, 'ptGateCross', 'out'], [0.2, 'ptGateTense', 'io'], [0.32, 'ptGateTense'], [0.4, 'ptGateRoar', 'snap'], [0.75, 'ptGateRoar'], [1.0, S, 'sine']], hit: 0.4 },
    salute: { a: [[0, S], [0.25, 'ptSalute', 'io'], [0.8, 'ptSalute'], [1.05, S, 'sine']], hit: 0.25 },
  };
  // combo básico pronto (4 golpes, igual à tabela do P&D): jab da frente, esquerda das costas, giratório baixo, giratório alto
  SEQ.jabL = SEQ.jab; SEQ.jabR = SEQ.cross;
  const BASIC = [SEQ.jab, SEQ.cross, SEQ.reppu, SEQ.senpuu];

  // ======================================================================
  // LOCOMOÇÃO (G.ptLoco, chamada pelo anim.js para a chave 'portoes')
  // ======================================================================
  const ptRun = {}, ptAir = {};
  G.ptLoco = (A, L, dt) => {
    const P = G.P, t = A.t, f = A._ptF, gate = f ? (f._ptv ? f._ptv.g : gateOf(f)) : 0, hi = clamp01((gate - 4) / 3);
    let p = P.blend(G.getPose('ptStance'), G.getPose('ptStanceHi'), hi * 0.85);
    // Punho Bêbado: cambaleia de um lado para o outro; Esgotamento: curvado, ofegante
    const vv = f && f._ptv, bf0 = (f && f.buffs) || {};
    A._ptDk = G.damp(A._ptDk || 0, (vv && vv.drunk > 0) || bf0.pgDrunk ? 1 : 0, 4, dt);
    A._ptEx = G.damp(A._ptEx || 0, (vv && vv.exhaust > 0) || bf0.pgExhaust ? 1 : 0, 3, dt);
    if (A._ptDk > 0.01) { const dp = P.blend(G.getPose('ptDrunk1'), G.getPose('ptDrunk2'), 0.5 + 0.5 * Math.sin(t * 1.7)); P.add(dp, 'root', Math.sin(t * 1.7) * 0.06, 0, 0); p = P.blend(p, dp, A._ptDk * 0.8); }
    if (A._ptEx > 0.01) { const ep = P.clone(G.getPose('ptExhaust')), hv = Math.sin(t * 6); P.add(ep, 'chest', hv * 0.08, 0, 0); P.add(ep, 'spine', hv * 0.04, 0, 0); P.add(ep, 'head', -hv * 0.06, 0, 0); p = P.blend(p, ep, A._ptEx * 0.9); }
    // guarda viva: quique leve na ponta dos pés (mais rápido e curto com portões altos), mão da frente desenha círculos
    const bf = 4.6 + gate * 0.35, bob = Math.abs(Math.sin(t * bf * 0.5));
    const br = Math.sin(t * 2.6);
    P.add(p, 'root', 0, (bob * 0.045 - 0.02) * (1 - hi * 0.6), 0);
    P.add(p, 'footL', -bob * 0.18 * (1 - hi), 0, 0); P.add(p, 'footR', -bob * 0.22 * (1 - hi), 0, 0);
    P.add(p, 'shinL', bob * 0.08, 0, 0); P.add(p, 'shinR', bob * 0.08, 0, 0);
    P.add(p, 'chest', br * 0.03, Math.sin(t * 1.3) * 0.04, 0);
    P.add(p, 'head', -br * 0.02, Math.sin(t * 0.7) * 0.06, 0);
    P.add(p, 'armR', Math.sin(t * 2.1) * 0.06, 0, -Math.cos(t * 2.1) * 0.05); // mão da frente (direita) desenha círculos
    P.add(p, 'handR', Math.sin(t * 2.1 + 1) * 0.15, 0, 0);
    if (gate >= 7) { const tr = (Math.random() - 0.5) * 0.04 * hi; P.add(p, 'chest', tr, tr, 0); P.add(p, 'armL', tr, 0, tr); P.add(p, 'armR', -tr, 0, tr); } // tremor de força
    // pouso: amortece
    if (A._ptLand > 0.001) {
      const k = A._ptLand; A._ptLand = Math.max(0, k - dt * 4);
      const d = Math.sin(k * PI * 0.5);
      P.add(p, 'root', 0, -0.2 * d, 0); P.add(p, 'spine', 0.25 * d, 0, 0); P.add(p, 'head', -0.2 * d, 0, 0);
      P.add(p, 'legL', -0.3 * d, 0, 0); P.add(p, 'shinL', 0.5 * d, 0, 0); P.add(p, 'legR', -0.3 * d, 0, 0); P.add(p, 'shinR', 0.5 * d, 0, 0);
    }
    // corrida ninja: inclinada, braços jogados para trás quando rápida (o limite cai com o portão)
    const sp = L.speed, amp = G.clamp(sp / 7, 0, 1.2);
    A.ph += dt * (5 + sp * 1.3);
    A.walkW = G.damp(A.walkW, amp > 0.08 && L.grounded ? 1 : 0, 10, dt);
    let out = p;
    if (A.walkW > 0.01) {
      const s = Math.sin(A.ph), c = Math.cos(A.ph);
      const fx = L.fx, sd = L.sx, a = Math.min(amp, 1);
      const bw = clamp01(fx * 1.4 - 0.2) * clamp01((sp - (5.5 - gate * 0.35)) / 2.5);
      const st = 0.85 * a;
      const r = ptRun;
      r.root = [0, -0.08 - 0.08 * bw + Math.abs(c) * 0.05 * a, 0];
      r.hips = [0.06 * a * fx + 0.12 * bw, 0.16 * s * fx, 0];
      r.spine = [0.15 + 0.12 * a * fx + 0.38 * bw, -0.1 * s * fx, 0];
      r.chest = [0.05 + 0.1 * bw, -0.15 * s * fx, -0.05 * sd];
      r.head = [-0.18 - 0.12 * a * fx - 0.45 * bw, 0.18 * s * fx, 0];
      r.legL = [-s * st * fx - 0.15, 0, s * 0.35 * a * sd + 0.08];
      r.shinL = [0.3 + Math.max(0, -c) * 1.45 * a, 0, 0];
      r.legR = [s * st * fx - 0.15, 0, -s * 0.35 * a * sd - 0.08];
      r.shinR = [0.3 + Math.max(0, c) * 1.45 * a, 0, 0];
      r.footL = [Math.max(0, c) * 0.45 * a, 0, 0]; r.footR = [Math.max(0, -c) * 0.45 * a, 0, 0];
      const gL = [s * 0.8 * a * fx - 0.25, 0, 0.2], gR = [-s * 0.8 * a * fx - 0.25, 0, -0.2];
      r.armL = [G.lerp(gL[0], 1.3 + s * 0.06, bw), 0, G.lerp(gL[2], 0.3, bw)];
      r.armR = [G.lerp(gR[0], 1.3 - s * 0.06, bw), 0, G.lerp(gR[2], -0.3, bw)];
      r.foreL = [G.lerp(-1.35, -0.1, bw), 0, 0]; r.foreR = [G.lerp(-1.35, -0.1, bw), 0, 0];
      r.handL = [G.lerp(0.1, 0.6, bw), 0, 0]; r.handR = [G.lerp(0.1, 0.6, bw), 0, 0];
      out = P.blend(p, r, A.walkW * 0.94);
    }
    // no ar: subindo encolhe o joelho, caindo abre para pousar
    A.airW = G.damp(A.airW, L.grounded ? 0 : 1, 14, dt);
    if (A.airW > 0.01) {
      const up = clamp01((L.vy + 1) / 4);
      Object.assign(ptAir, P.blend(G.getPose('ptFall'), G.getPose('ptRise'), up));
      out = P.blend(out, ptAir, A.airW);
    }
    A.blockW = G.damp(A.blockW, L.block ? 1 : 0, 18, dt);
    if (A.blockW > 0.01) out = P.blend(out, G.getPose('ptBlock'), A.blockW);
    A.leanX = G.damp(A.leanX, (L.ax || 0) * 0.015, 6, dt);
    A.leanZ = G.damp(A.leanZ, (L.az || 0) * 0.015, 6, dt);
    P.add(out, 'spine', G.clamp(A.leanX, -0.3, 0.3), 0, G.clamp(-A.leanZ, -0.25, 0.25));
    return out;
  };

  // ======================================================================
  // IMAGEM RESIDUAL: silhueta do corpo em elipsoides aditivos (um InstancedMesh só para todos)
  // ======================================================================
  const SEGS = [['hips', 'neck', 0.17], ['neck', 'head', 0.12], ['armL', 'foreL', 0.07], ['foreL', 'handL', 0.06], ['armR', 'foreR', 0.07], ['foreR', 'handR', 0.06],
    ['legL', 'shinL', 0.09], ['shinL', 'footL', 0.075], ['legR', 'shinR', 0.09], ['shinR', 'footR', 0.075]];
  const NG = 18, NS = SEGS.length + 1; // +1: cabeça
  let ghostMesh = null; const ghosts = []; let gi = 0;
  const gm4 = new T.Matrix4(), gq = new T.Quaternion(), gs = new T.Vector3(), gup = new T.Vector3(0, 1, 0), gcol = new T.Color(), gzero = new T.Matrix4().makeScale(0, 0, 0);
  function ghostInit() {
    if (ghostMesh || !G.scene) return ghostMesh;
    const geo = new T.SphereGeometry(1, 10, 8); geo.userData.keep = true;
    const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending });
    ghostMesh = new T.InstancedMesh(geo, mat, NG * NS);
    ghostMesh.frustumCulled = false; ghostMesh.renderOrder = 5;
    for (let i = 0; i < NG * NS; i++) { ghostMesh.setMatrixAt(i, gzero); ghostMesh.setColorAt(i, gcol.setRGB(0, 0, 0)); }
    G.scene.add(ghostMesh);
    for (let i = 0; i < NG; i++) ghosts.push({ life: 0, max: 1, col: new T.Color(), a: 0.5, drift: new T.Vector3(), base: [] });
    return ghostMesh;
  }
  function ghostSpawn(c, o = {}) {
    if (!c || !c.rig || !ghostInit()) return;
    if (G.scene && ghostMesh.parent !== G.scene) G.scene.add(ghostMesh);
    const g = ghosts[gi], b = gi * NS; gi = (gi + 1) % NG;
    g.life = g.max = o.life || 0.45; g.a = o.alpha != null ? o.alpha : 0.55; g.col.set(o.color != null ? o.color : gateColor(gateOf(c)));
    g.drift.set(0, 0, 0); if (o.drift) g.drift.copy(o.drift);
    const rig = c.rig, off = o.off;
    rig.root.updateMatrixWorld(true);
    g.base.length = 0;
    for (let k = 0; k < SEGS.length; k++) {
      const s = SEGS[k], a = rig.jointPos(s[0], tv), e = rig.jointPos(s[1], tv2);
      if (off) { a.add(off); e.add(off); }
      const len = a.distanceTo(e) || 0.01;
      tv3.copy(e).sub(a).multiplyScalar(1 / len);
      gq.setFromUnitVectors(gup, tv3);
      gs.set(s[2], len * 0.55, s[2]);
      gm4.compose(tv3.copy(a).add(e).multiplyScalar(0.5), gq, gs);
      ghostMesh.setMatrixAt(b + k, gm4); g.base.push(gm4.clone());
    }
    const h = rig.jointPos('head', tv); if (off) h.add(off);
    h.y += 0.1; gq.identity(); gs.set(0.13, 0.15, 0.13);
    gm4.compose(h, gq, gs); ghostMesh.setMatrixAt(b + SEGS.length, gm4); g.base.push(gm4.clone());
    ghostMesh.instanceMatrix.needsUpdate = true;
  }
  const gtmp = new T.Matrix4(), gpos = new T.Vector3();
  function ghostTick(dt) {
    if (!ghostMesh) return;
    let colDirty = false, matDirty = false;
    for (let i = 0; i < NG; i++) {
      const g = ghosts[i], b = i * NS;
      if (g.life <= 0) continue;
      g.life -= dt; colDirty = true;
      const k = clamp01(g.life / g.max), a = g.a * k * k;
      for (let s = 0; s < NS; s++) ghostMesh.setColorAt(b + s, gcol.copy(g.col).multiplyScalar(a));
      if (g.drift.lengthSq() > 0) {
        matDirty = true;
        for (let s = 0; s < NS; s++) { gtmp.copy(g.base[s]); gpos.setFromMatrixPosition(gtmp).addScaledVector(g.drift, (1 - k) * g.max); gtmp.setPosition(gpos); ghostMesh.setMatrixAt(b + s, gtmp); }
      }
      if (g.life <= 0) { for (let s = 0; s < NS; s++) { ghostMesh.setMatrixAt(b + s, gzero); ghostMesh.setColorAt(b + s, gcol.setRGB(0, 0, 0)); } matDirty = true; }
    }
    if (colDirty && ghostMesh.instanceColor) ghostMesh.instanceColor.needsUpdate = true;
    if (matDirty) ghostMesh.instanceMatrix.needsUpdate = true;
  }
  function ghostClear() {
    if (!ghostMesh) return;
    for (let i = 0; i < NG; i++) ghosts[i].life = 0;
    for (let i = 0; i < NG * NS; i++) { ghostMesh.setMatrixAt(i, gzero); ghostMesh.setColorAt(i, gcol.setRGB(0, 0, 0)); }
    ghostMesh.instanceMatrix.needsUpdate = true; if (ghostMesh.instanceColor) ghostMesh.instanceColor.needsUpdate = true;
  }
  // o relógio dos efeitos próprios vem do FX.update (pausa junto com o jogo); FX.clear limpa tudo
  const fxUpd0 = FX.update, fxClr0 = FX.clear;
  const ticks = []; // { t, fn(dt) -> false para parar }
  FX.update = function (dt, rdt) {
    const r = fxUpd0.apply(this, arguments);
    ghostTick(dt);
    for (let i = ticks.length - 1; i >= 0; i--) { let keep = false; try { keep = ticks[i](dt) !== false; } catch (e) { console.error('PortoesFX', e); } if (!keep) ticks.splice(i, 1); }
    return r;
  };
  FX.clear = function () { const r = fxClr0.apply(this, arguments); ghostClear(); ticks.length = 0; return r; };
  // roda fn(dt, t) por dur segundos
  const during = (dur, fn) => { let t = 0; ticks.push((dt) => { t += dt; fn(dt, t); return t < dur; }); };

  // ======================================================================
  // VISUAL DOS PORTÕES NO CORPO
  // ======================================================================
  // chakra do anime: chama verde-azulada translúcida (5–7), vermelho-sangue no 8º
  const GATE_COL = [0xffffff, 0xc8ffe8, 0xb8ffe0, 0xffd0a0, 0xffb080, 0x5affc8, 0x4af0dc, 0x6af8ec, 0xff3a2a];
  const AURA_COL = { 5: [0x5affc8, 0x9affe0, 0x3ad8a8], 6: [0x4af0d8, 0x8afff0, 0x3ac8e8, 0x5affb8], 7: [0x6af8e8, 0xc8fff4, 0x3ad8ff, 0x5affb0], 8: [0xff3a2a, 0xff7a5a, 0xc81a1a, 0xffb0a0] };
  const SHELL_COL = { 5: 0x2affa8, 6: 0x2af0c8, 7: 0x3af8e0, 8: 0xff2a14 };
  const GATE_NAME = ['', 'Portão da Abertura', 'Portão do Descanso', 'Portão da Vida', 'Portão da Dor', 'Portão do Limite', 'Portão da Visão', 'Portão da Maravilha', 'Portão da Morte'];
  function gateColor(n) { return GATE_COL[Math.max(0, Math.min(8, n | 0))]; }
  const SKIN_RED = new T.Color(0xd8624e), SKIN_DEEP = new T.Color(0xc23a30), IRIS_W = new T.Color(0xf4f8ff);
  const AURA_J = ['head', 'chest', 'spine', 'hips', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR'];
  const STEAM_J = ['head', 'chest', 'armL', 'armR', 'foreL', 'foreR', 'neck'];
  function vis(c) {
    if (c._ptv) return c._ptv;
    const rig = c.rig, v = (c._ptv = { g: 0, gate: 0, auraAcc: 0, steamAcc: 0, tremT: 0, glowAcc: 0, openT: 0, openN: 0, veins: null, ring: null, aura: null, rig });
    v.skin0 = rig.mats.skin.color.clone();
    v.iris = rig.eyeMats ? rig.eyeMats[1] : null;
    if (v.iris) { v.iris0 = v.iris.color.clone(); v.irisE0 = v.iris.emissive.clone(); v.irisI0 = v.iris.emissiveIntensity; }
    // cabelo e roupa sobem com a aura: embrulha o secondary só deste boneco
    const sec = rig.secondary;
    rig.secondary = function (dt, wind) {
      const w = c._ptv;
      if (w && wind && (w.g > 0.3 || w.openT > 0)) {
        const up = Math.max(0, w.g - 4) * 3 + w.openT * 18;
        wind.y += up; wind.x += (Math.random() - 0.5) * up * 0.8; wind.z += (Math.random() - 0.5) * up * 0.8;
      }
      return sec.call(this, dt, wind);
    };
    return v;
  }
  // veias (portão 4+): G.PortoesV.veins se existir; senão traços finos vermelho-escuros nos antebraços, pescoço e têmporas
  const veinMat = new T.MeshBasicMaterial({ color: 0x7a0f1c, transparent: true, opacity: 0 });
  const veinGeo = new T.BoxGeometry(0.008, 1, 0.008); veinGeo.userData.keep = true;
  function buildVeins(c, v) {
    if (v.veins) return v.veins;
    const VV = V();
    if (VV.veins) { try { const r = VV.veins(c); if (r) { v.veins = { ext: r, list: [] }; return v.veins; } } catch (e) { console.warn('PortoesV.veins', e); } }
    const list = [], j = c.rig.j;
    const add = (jn, x, y, z, len, rz, rx) => { const m = new T.Mesh(veinGeo, veinMat); m.position.set(x, y, z); m.scale.y = len; m.rotation.set(rx || 0, 0, rz); j[jn].add(m); list.push(m); };
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R';
      add('fore' + n, 0.012 * s, -0.12, 0.048, 0.12, 0.25 * s); add('fore' + n, -0.01 * s, -0.17, 0.05, 0.08, -0.35 * s);
      add('fore' + n, 0.03 * s, -0.1, -0.035, 0.1, 0.2 * s, 0.1);
      add('arm' + n, 0.02 * s, -0.16, 0.06, 0.12, 0.15 * s);
      add('head', 0.1 * s, 0.17, 0.06, 0.05, 0.6 * s); // têmpora
      add('neck', 0.035 * s, 0.05, 0.04, 0.07, 0.3 * s);
    }
    for (const m of list) m.visible = false;
    v.veins = { list };
    return v.veins;
  }
  function showVeins(v, a) {
    const vv = v.veins; if (!vv) return;
    if (vv.ext) { const e = vv.ext; if (e.isObject3D) e.visible = a > 0.02; if (e.setAmount) e.setAmount(a); return; }
    for (const m of vv.list) m.visible = a > 0.02;
  }
  // anel de energia no chão (portão 7+)
  const ringGeo = new T.RingGeometry(0.7, 1, 40); ringGeo.userData.keep = true;
  function ensureRing(c, v) {
    if (v.ring) return v.ring;
    const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0x4af8dc, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.rotation.x = -PI / 2; m.renderOrder = 4;
    c.rig.fxGroup.add(m); v.ring = m; return m;
  }
  // aura de malha (G.PortoesV.aura), se os modelos tiverem uma; o fallback são as partículas
  function ensureAura(c, v) {
    if (v.aura !== null) return v.aura;
    v.aura = false;
    const VV = V();
    if (VV.aura) { try { const a = VV.aura(c); if (a) { v.aura = a; if (a.isObject3D && !a.parent) c.rig.j.hips.add(a); } } catch (e) { console.warn('PortoesV.aura', e); } }
    return v.aura;
  }
  function setAura(v, gate, k, t) {
    const a = v.aura; if (!a) return;
    if (a.isObject3D) a.visible = k > 0.02;
    if (a.setGate) a.setGate(gate, k, t); else if (a.update) a.update(gate, k, t);
  }
  // CHAMA DE CHAKRA: cópia do corpo (mesma malha e esqueleto) inflada pela normal, aditiva, só a borda acende (fresnel)
  // e com línguas de fogo subindo (ruído que corre para cima). Translúcida, nada sólido.
  function shellMat() {
    const U = { uT: { value: 0 }, uA: { value: 0 }, uInf: { value: 0.03 }, uC: { value: new T.Color(0x2affa8) } };
    const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'uniform float uT, uInf; varying float vF, vY;\n' + s.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float fl = 0.5 + 0.5 * sin(position.y * 16. - uT * 9. + position.x * 23. + position.z * 17.);
          transformed += normal * uInf * (0.55 + fl * 0.9) + vec3(0., fl * fl * uInf * 1.8, 0.);`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          #if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
            vF = 1. - abs(dot(normalize(normalMatrix * objectNormal), normalize(-mvPosition.xyz)));
          #else
            vF = 0.6;
          #endif
          vY = position.y;`);
      s.fragmentShader = 'uniform float uT, uA; uniform vec3 uC; varying float vF, vY;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
          float n1 = 0.5 + 0.5 * sin(vY * 21. - uT * 11. + vF * 7.), n2 = 0.5 + 0.5 * sin(vY * 9. - uT * 6.3 + 1.7);
          float a = (pow(vF, 1.7) * (0.45 + 0.55 * n1 * n2) + pow(vF, 6.) * 0.5) * uA;
          outgoingLight = mix(uC, vec3(1.), pow(vF, 5.) * 0.35);
          diffuseColor.a = clamp(a, 0., 1.);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'portoes-chakra';
    m.userData.U = U;
    return m;
  }
  function ensureShell(c, v) {
    if (v.shell !== undefined) return v.shell;
    v.shell = null;
    try {
      const rig = c.rig, lv = rig._low ? 'lo' : 'hi', src = rig.body && rig.body[lv] && rig.body[lv][0];
      if (!src || !src.isSkinnedMesh || !rig.skel) return null;
      const mat = shellMat();
      const m = new T.SkinnedMesh(src.geometry, mat); // material único: desenha a malha inteira uma vez
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 5;
      rig.root.add(m); m.bind(rig.skel, src.bindMatrix);
      m.visible = false; v.shell = m; v.shellU = mat.userData.U; v.shellA = 0;
    } catch (e) { console.warn('portoes chakra', e); v.shell = null; }
    return v.shell;
  }
  function shellTick(c, v, gate, g, off, dt, t) {
    const m = ensureShell(c, v); if (!m) return;
    const k = off ? 0 : clamp01(g - 4.3) + Math.min(0.6, v.openT * 0.8);
    v.shellA = G.damp(v.shellA, k, 5, dt);
    m.visible = v.shellA > 0.02;
    if (!m.visible) return;
    const U = v.shellU, gi = Math.max(5, Math.min(8, gate || 5));
    U.uT.value = t;
    U.uC.value.setHex(SHELL_COL[gi]);
    // cresce do 5º ao 7º; no 8º a chama fica maior e vermelha
    U.uInf.value = (gi >= 8 ? 0.055 : gi >= 7 ? 0.045 : gi >= 6 ? 0.034 : 0.026) * (1 + v.openT * 0.8);
    U.uA.value = Math.min(1.2, v.shellA * (gi >= 7 ? 1.05 : gi >= 6 ? 0.85 : 0.7) * (low() ? 0.8 : 1));
  }
  // 8º portão: cabelo tigela arrepiado para cima (e chicoteando ao abrir um portão)
  function hairOf(c, v) {
    if (v.hair) return v.hair;
    if ((v.hairTry = (v.hairTry || 0) + 1) > 30) return null; // procura algumas vezes e desiste
    v.hair = null;
    const hm = c.rig.clothMats && c.rig.clothMats.hair, head = c.rig.j.head;
    if (hm) for (const ch of head.children) if (ch.isMesh && ch.material === hm && ch.geometry && ch.geometry.attributes.position) { if (!v.hair || ch.geometry.attributes.position.count > v.hair.geometry.attributes.position.count) v.hair = ch; }
    if (v.hair) { v.hairS = v.hair.scale.clone(); v.hairP = v.hair.position.clone(); v.hairK = 0; }
    return v.hair;
  }
  function hairTick(c, v, on, dt, t) {
    const h = hairOf(c, v); if (!h) return;
    const shake = Math.min(1, v.openT * 1.5);
    v.hairK = G.damp(v.hairK, on, on ? 3 : 2, dt);
    const k = v.hairK;
    if (k < 0.002 && shake < 0.01) { if (v.hairBent) { h.scale.copy(v.hairS); h.position.copy(v.hairP); h.rotation.set(0, 0, 0); v.hairBent = false; } return; }
    v.hairBent = true;
    const tt = t || 0, jit = (0.03 * k + 0.05 * shake) * Math.sin(tt * 37);
    h.scale.set(v.hairS.x * (1 + 0.04 * k + jit), v.hairS.y * (1 + 0.38 * k + jit * 0.5), v.hairS.z * (1 + 0.05 * k - jit));
    h.position.set(v.hairP.x, v.hairP.y + 0.012 * k, v.hairP.z - 0.008 * k);
    h.rotation.set(-0.12 * k + 0.06 * shake * Math.sin(tt * 29), 0, 0.05 * shake * Math.sin(tt * 23));
  }
  const emitAura = (c, v, gate, n) => {
    const cols = AURA_COL[Math.min(8, gate)] || AURA_COL[5], big = gate >= 7 ? 1.35 : 1, rig = c.rig;
    for (let i = 0; i < n; i++) {
      const p = rig.jointPos(pick(AURA_J), tv);
      p.x += rnd(-0.12, 0.12); p.z += rnd(-0.12, 0.12);
      FX.glowS.emit(p.clone(), new T.Vector3(rnd(-0.4, 0.4) + c.vel.x * 0.3, rnd(1.6, 3.4) * big, rnd(-0.4, 0.4) + c.vel.z * 0.3), rnd(0.3, 0.6), rnd(0.22, 0.4) * big, 0.04, pick(cols), gate >= 7 ? 0.55 : 0.4, -1.2, 2.2);
    }
  };
  // vapor saindo da pele: branco (5–6), suor virando vapor verde-azulado intenso (7), vapor de SANGUE jorrando (8). Tudo translúcido.
  const emitSteam = (c, gate, n, red) => {
    const rig = c.rig, teal = !red && gate >= 7, gush = red ? 1.9 : 1;
    for (let i = 0; i < n; i++) {
      const p = rig.jointPos(pick(STEAM_J), tv);
      const vel = new T.Vector3(rnd(-0.35, 0.35) * gush, rnd(0.9, 2.0) * gush, rnd(-0.35, 0.35) * gush);
      if (red) FX.glowS.emit(p.clone(), vel, rnd(0.5, 0.95), rnd(0.2, 0.34), rnd(0.75, 1.15), pick([0xd8201a, 0xff3a2a, 0xb81a14, 0xff5a3a]), 0.3, -0.4, 1.5);
      else if (teal) FX.glowS.emit(p.clone(), vel, rnd(0.55, 0.95), rnd(0.18, 0.3), rnd(0.65, 1.05), pick([0x9af0e0, 0xc8fff4, 0x6ae8d8]), 0.2, -0.4, 1.6);
      else FX.dustS.emit(p.clone(), vel, rnd(0.7, 1.3), rnd(0.15, 0.25), rnd(0.6, 1.0), pick([0xf2f2f2, 0xe8eef0, 0xffffff]), 0.22, -0.3, 1.6);
    }
  };
  function gateTick(c, dt) {
    const v = c._ptv || (gateOf(c) > 0 ? vis(c) : null);
    if (!v) return;
    const dead = c.state === 'dead';
    const gate = dead ? 0 : gateOf(c);
    v.gate = gate;
    v.g = G.damp(v.g, gate, gate > v.g ? 6 : 1.5, dt);
    v.openT = Math.max(0, v.openT - dt);
    const g = v.g, rig = c.rig, skin = rig.mats.skin, t = (c.anim && c.anim.t) || 0;
    // estados com tempo (ironBody, vision, drunk, exhaust)
    if (v.iron > 0) v.iron -= dt; if (v.vision > 0) v.vision -= dt; if (v.drunk > 0) v.drunk -= dt; if (v.exhaust > 0) v.exhaust -= dt;
    const drunkOn = !dead && (v.drunk > 0 || !!(c.buffs && c.buffs.pgDrunk));
    if (drunkOn && !v.blush) blush(c, v);
    if (v.blush) for (const m of v.blush) m.visible = drunkOn;
    // pele: avermelha do portão 3 em diante (8: vermelho profundo)
    const red = clamp01((g - 2) / 5) * 0.6 + clamp01(g - 7) * 0.4;
    // o shader da pele (rig.pgU, modelos) avermelha e desenha as veias; sem ele (ou no modo leve) pinta a cor
    const U = rig.pgU, lq0 = !!(G.Q && G.Q.low && G.lowOf);
    if (U) { U.uRub.value = Math.min(1, red); U.uVeia.value = clamp01(g - 3.3) * (0.85 + 0.15 * Math.sin(t * 9)); }
    if (!U || lq0) {
      const sk = lq0 ? G.lowOf(skin) : skin;
      if (red > 0.002) { sk.color.copy(v.skin0).lerp(red > 0.6 ? SKIN_DEEP : SKIN_RED, Math.min(1, red)); v.tinted = true; }
      else if (v.tinted) { sk.color.copy(v.skin0); v.tinted = false; }
    }
    // brilho na pele (por cima do tint do combate, menos no clarão de dano)
    const flash = c.lastHit && performance.now() - c.lastHit < 90;
    if (!flash && v.iron > 0 && !dead) { skin.emissive.setHex(0xff5a1a); skin.emissiveIntensity = 0.3 + 0.15 * Math.sin(t * 11); if (Math.random() < (low() ? 0.05 : 0.15)) FX.embers(rig.jointPos(pick(AURA_J), tv), 1, { spread: 0.2, size: 0.08 }); }
    else if (!flash && (g > 0.2 || v.openT > 0)) {
      const pul = 0.5 + 0.5 * Math.sin(t * (4 + g));
      let ei = g < 3 ? 0.05 + 0.05 * pul * Math.min(1, g) : g < 5 ? 0.06 : 0.1 + 0.04 * pul + (g >= 7 ? 0.08 : 0);
      ei += v.openT * 0.5;
      skin.emissive.setHex(gate >= 8 ? 0xff2a1a : gate >= 5 ? 0x3affb8 : 0x9affd0); skin.emissiveIntensity = Math.min(0.6, ei);
    }
    // veias (4+)
    const va = rig.pgU && !(G.Q && G.Q.low) ? 0 : clamp01(g - 3.3); // com o shader da pele as veias são dele
    if (va > 0 || v.veins) { buildVeins(c, v); showVeins(v, va); veinMat.opacity = 0.65 + 0.25 * Math.sin(t * 9); } // pulsa
    // olhos brancos (7+)
    if (v.iris) {
      if (v.vision > 0 && !dead) { v.iris.color.setHex(0xc8ffd0); v.iris.emissive.setHex(0x7dff8a); v.iris.emissiveIntensity = 1.6; v.white = true; if (Math.random() < (low() ? 0.05 : 0.2)) { const h = rig.jointPos('head', tv); h.y += 0.11; h.addScaledVector(c.fwdV, 0.12); FX.glow(h, 1, { color: 0x9affb0, size: 0.1, speed: 0.3, life: 0.4 }); } }
      else if (g >= 6.6) { v.iris.color.copy(IRIS_W); v.iris.emissive.setHex(0xffffff); v.iris.emissiveIntensity = 0.7; v.white = true; }
      else if (v.white) { v.iris.color.copy(v.iris0); v.iris.emissive.copy(v.irisE0); v.iris.emissiveIntensity = v.irisI0; v.white = false; }
    }
    // aura: malha dos modelos (G.PortoesV.aura) se houver; senão a chama de chakra translúcida envolvendo o corpo
    if (g > 4.3 || v.aura || v.shell || v.openT > 0) {
      ensureAura(c, v);
      if (v.aura) setAura(v, gate, clamp01(g - 4.3), t);
      else shellTick(c, v, gate, g, dead || c.hidden, dt, t);
    }
    // 8º portão: cabelo arrepiado para cima; ao abrir qualquer portão ele chicoteia
    hairTick(c, v, gate >= 8 && !dead ? 1 : 0, dt, t);
    if (c.hidden || dead) { if (v.ring) v.ring.material.opacity = 0; return; }
    const lq = low();
    if (v.exhaust > 0 || (c.buffs && c.buffs.pgExhaust)) { v.exAcc = (v.exAcc || 0) + dt * (lq ? 2 : 6); while (v.exAcc >= 1) { v.exAcc -= 1; emitSteam(c, 5, 1, Math.random() < 0.4); } }
    // brilho leve (1–2): fagulhas verdes raras
    if (gate >= 1 && gate <= 4) {
      v.glowAcc += dt * (lq ? 2 : 5) * (gate >= 3 ? 1.4 : 1);
      while (v.glowAcc >= 1) { v.glowAcc -= 1; FX.glow(rig.jointPos(pick(AURA_J), tv), 1, { color: GREEN, size: 0.12, speed: 0.6, life: 0.8, alpha: 0.5 }); }
    }
    // aura de partículas (5+) e vapor
    if (gate >= 5) {
      const rate = ({ 5: 26, 6: 40, 7: 64, 8: 54 }[gate] || 26) * (lq ? 0.3 : 1) * (1 + v.openT * 2);
      v.auraAcc += dt * rate; const n = v.auraAcc | 0; v.auraAcc -= n; if (n) emitAura(c, v, gate, n);
      const sr = (gate >= 8 ? 44 : gate >= 7 ? 20 : gate >= 6 ? 10 : 6) * (lq ? 0.35 : 1);
      v.steamAcc += dt * sr; const m = v.steamAcc | 0; v.steamAcc -= m; if (m) emitSteam(c, gate, m, gate >= 8);
    }
    // 7+: anel no chão, pedrinhas e o chão tremendo
    if (gate >= 7 || (v.ring && v.ring.material.opacity > 0.01)) {
      const ring = ensureRing(c, v);
      const on = gate >= 7 && c.grounded ? 1 : 0;
      ring.material.opacity = G.damp(ring.material.opacity, on * (0.28 + 0.12 * Math.sin(t * 7)), 6, dt);
      ring.material.color.setHex(gate >= 8 ? 0xff3a2a : 0x4af8dc);
      const s = 1.3 + 0.25 * Math.sin(t * 5) + (gate >= 8 ? 0.3 : 0);
      ring.position.set(c.pos.x, 0.04, c.pos.z); ring.scale.set(s, s, s);
      if (on && (v.tremT -= dt) <= 0) {
        v.tremT = lq ? 0.5 : 0.22;
        const a = Math.random() * PI * 2, r = rnd(0.5, 1.6);
        tv.set(c.pos.x + Math.cos(a) * r, 0.05, c.pos.z + Math.sin(a) * r);
        FX.dust(tv, lq ? 1 : 2, { spread: 0.4, size: 0.4, up: 0.6, alpha: 0.35 });
        if (!lq && Math.random() < 0.5) FX.glow(tv, 1, { color: 0x6af8e8, size: 0.1, speed: 1.2, life: 0.5 });
        if (G.fightLive && Math.random() < 0.3) FX.shake(0.035);
      }
    }
  }
  function resetVis(c) {
    const v = c._ptv; if (!v) return;
    v.g = 0; v.gate = 0; v.openT = 0; v.iron = 0; v.vision = 0; v.drunk = 0; v.exhaust = 0;
    if (v.blush) for (const m of v.blush) m.visible = false;
    if (v.nun) { v.nun.kill(); v.nun = null; }
    const skin = c.rig.mats.skin; skin.color.copy(v.skin0); v.tinted = false;
    if (G.lowOf) { const l = G.lowOf(skin); if (l && l !== skin && l.color) l.color.copy(v.skin0); }
    if (c.rig.pgU) { c.rig.pgU.uRub.value = 0; c.rig.pgU.uVeia.value = 0; }
    if (v.shell) { v.shell.visible = false; v.shellA = 0; }
    v.hairK = 0; hairTick(c, v, 0, 1, 0);
    if (v.iris && v.white) { v.iris.color.copy(v.iris0); v.iris.emissive.copy(v.irisE0); v.iris.emissiveIntensity = v.irisI0; v.white = false; }
    showVeins(v, 0);
    if (v.ring) v.ring.material.opacity = 0;
    setAura(v, 0, 0, 0);
  }

  // ======================================================================
  // G.PortoesFX — efeitos. Todos aceitam (c, opts); 'at' pode ser um Vector3; sem 'at' usam o lutador.
  // ======================================================================
  const PF = (G.PortoesFX = G.PortoesFX || {});
  const footOf = (c, s) => c.rig.jointPos('foot' + (s || 'R'), new T.Vector3());
  const handOf = (c, s) => c.rig.jointPos('hand' + (s || 'R'), new T.Vector3());
  const front = (c, d = 1.1, y = 1.1) => c.pos.clone().addScaledVector(c.fwdV, d).setY(c.pos.y + y);
  const atOf = (c, o, d, y) => (o && o.at && o.at.isVector3 ? o.at.clone() : o && o.at === 'target' && c.opp ? c.opp.pos.clone().setY(c.opp.pos.y + (y != null ? y : 1)) : front(c, d, y));
  const ground = (p) => tv3.set(p.x, 0.05, p.z).clone();
  const limbJoint = (l) => (l === 'L' ? 'footL' : l === 'R' ? 'footR' : l === 'HL' ? 'handL' : l === 'HR' ? 'handR' : l === 'KL' ? 'shinL' : l === 'KR' ? 'shinR' : l === 'E' ? 'foreR' : 'footR');
  PF.gateName = (n) => GATE_NAME[n | 0] || '';
  PF.gateColor = gateColor;

  // abertura de um portão: tensiona, grita, onda de choque, pedras subindo, cabelo e roupa sacudindo
  PF.gateOpen = (c, n) => {
    if (!c || !c.rig) return;
    n = Math.max(1, Math.min(8, n | 0 || gateOf(c) || 1));
    const v = vis(c); v.openT = 0.9; v.openN = n; v.g = Math.max(v.g, n - 0.5);
    const col = gateColor(n), lq = low(), p = c.pos.clone();
    // corpo: só se estiver livre e parado (não quebra golpes nem corrida)
    if (c.state === 'free' && c.grounded && Math.hypot(c.vel.x, c.vel.z) < 2 && c.anim) c.anim.play(CL.gateOpen, { fade: 0.06 });
    const ch = c.rig.jointPos('chest', new T.Vector3());
    FX.flash(ch, col, 1.2 + n * 0.15, 0.25);
    FX.glow(ch, lq ? 6 : 16, { color: col, size: 0.3, speed: 4 + n * 0.4 });
    FX.ring(ground(p), 0.3, 2.5 + n * 0.35, 0.45, { color: col, alpha: 0.55 });
    FX.dust(p, lq ? 6 : 14, { spread: 2 + n * 0.2, up: 1.2 });
    if (n >= 3) FX.debris(p, lq ? 2 : 4 + n, { speed: 2.5 + n * 0.25, size: 0.3, upMul: 1.8 });
    if (n >= 5) { FX.crack(p, 1.6 + n * 0.25, 3); emitSteam(c, n, lq ? 4 : 12, n >= 8); }
    FX.shake(Math.min(0.6, 0.12 + n * 0.05));
    G.SFX.play(n >= 7 ? 'super' : n >= 4 ? 'boom' : 'rumble', 0.5 + n * 0.05);
    // o grito: segunda onda vertical na hora do rugido
    if (G.W) G.W.later(0.32, () => {
      if (!c.rig) return;
      const h = c.rig.jointPos('chest', new T.Vector3());
      FX.ring(h, 0.4, 2.2 + n * 0.3, 0.35, { color: col, alpha: 0.4, vertical: c.fwdV.clone() });
      FX.ring(ground(c.pos), 0.5, 3.5 + n * 0.4, 0.6, { color: WHITE, alpha: 0.3 });
      FX.wind(h, lq ? 4 : 10, { spread: 3, size: 0.4, color: col });
      if (n >= 7) { FX.screen(n >= 8 ? 'rgba(255,40,30,0.5)' : 'rgba(150,255,230,0.45)', 0.35); FX.debris(c.pos, lq ? 3 : 8, { speed: 4, size: 0.4, upMul: 2 }); }
    }, c);
  };
  PF.gateClose = (c) => {
    if (!c || !c.rig) return;
    const v = vis(c); v.openT = 0;
    emitSteam(c, 5, low() ? 4 : 12, v.gate >= 8);
    FX.smoke(c.rig.jointPos('chest', tv).clone(), low() ? 3 : 7, { size: 0.5, up: 1.2, color: 0xe8ecee, alpha: 0.35 });
  };
  // imagem residual (uma)
  PF.afterimage = (c, o = {}) => ghostSpawn(c, o);
  // rastro de imagens residuais durante 'dur' (uma a cada 'every')
  PF.afterTrail = (c, o = {}) => {
    const dur = o.dur || 0.35, every = (o.every || 0.06) * (low() ? 1.8 : 1);
    let acc = every;
    during(dur, (dt) => { if (!c.rig || !alive(c)) return; acc += dt; if (acc >= every) { acc = 0; ghostSpawn(c, { color: o.color, alpha: o.alpha != null ? o.alpha : 0.4, life: o.life || 0.35 }); } });
  };
  // rastro de chute / soco (fita no pé ou na mão). limb: 'R'|'L' (pés), 'HR'|'HL' (mãos), 'both'
  PF.kickTrail = (c, o = {}) => {
    if (!c || !c.rig) return;
    const limbs = o.limb === 'both' ? ['R', 'L'] : [o.limb || 'R'];
    const col = o.color != null ? o.color : gateOf(c) >= 5 ? gateColor(gateOf(c)) : 0xeafff0;
    for (const l of limbs) {
      const jn = limbJoint(l), out = new T.Vector3();
      FX.ribbon(() => (c.rig ? c.rig.jointPos(jn, out) : null), { color: col, w: o.w || 0.22, life: o.dur || 0.3, alpha: o.alpha || 0.65, n: 14, fadeT: 0.18 });
    }
  };
  PF.punchTrail = (c, o = {}) => PF.kickTrail(c, Object.assign({ limb: 'HR', w: 0.14, dur: 0.18 }, o));
  // onda de pressão do golpe: anel vertical que sai na direção do golpe
  PF.pressureWave = (c, o = {}) => {
    const p = atOf(c, o, 1.3, 1.1), dir = o.dir ? o.dir.clone() : c.fwdV.clone();
    const r = o.r || 1.4, col = o.color || WHITE;
    FX.ring(p, 0.2, r, o.life || 0.28, { color: col, alpha: o.alpha || 0.5, vertical: dir });
    if (!low()) FX.ring(p.clone().addScaledVector(dir, 0.6), 0.1, r * 0.7, (o.life || 0.28) * 0.8, { color: col, alpha: 0.3, vertical: dir });
    FX.wind(p, low() ? 3 : 7, { dir: dir.clone().multiplyScalar(6), spread: 0.8, size: 0.3 });
  };
  // impacto: clarão, faíscas, anel e tremor (força 0..3)
  PF.impact = (c, o = {}) => {
    const p = atOf(c, o, 1.1, 1.1), pw = o.power != null ? o.power : 1, col = o.color || (gateOf(c) >= 5 ? gateColor(gateOf(c)) : 0xfff6dc);
    FX.flash(p, col, 0.8 + pw * 0.5, 0.12);
    FX.sparks(p, low() ? 4 : 6 + pw * 4, { speed: 6 + pw * 2, color: 0xffffff, size: 0.07 });
    FX.ring(p, 0.15, 0.9 + pw * 0.6, 0.22, { color: col, alpha: 0.55, vertical: (o.dir || c.fwdV).clone() });
    if (pw >= 2) FX.shake(0.08 * pw);
  };
  // onda de choque no chão
  PF.shockwave = (c, o = {}) => {
    const p = ground(o.at && o.at.isVector3 ? o.at : c.pos), r = o.r || 3.5, col = o.color || WHITE;
    FX.ring(p, 0.3, r, o.life || 0.45, { color: col, alpha: 0.5 });
    if (!low()) FX.ring(p, 0.2, r * 0.6, (o.life || 0.45) * 0.7, { color: col, alpha: 0.35 });
    FX.dust(p, low() ? 5 : 12, { spread: r * 0.6, up: 0.8 });
    if (o.shake !== false) FX.shake(o.shake || 0.15);
  };
  // cratera: rachadura, pedras, poeira, anel
  PF.crater = (c, o = {}) => {
    const p = ground(o.at && o.at.isVector3 ? o.at : o.at === 'target' && c.opp ? c.opp.pos : c.pos), r = o.r || 2;
    FX.crack(p, r * 1.4, o.life || 4);
    FX.debris(p, low() ? 3 : 5 + (r * 2 | 0), { speed: 3 + r, size: 0.4, upMul: 1.4 });
    FX.dust(p, low() ? 6 : 14, { spread: r, up: 1.5 });
    FX.ring(p, 0.3, r * 1.6, 0.4, { color: 0xffffff, alpha: 0.4 });
    FX.shake(Math.min(0.5, 0.1 + r * 0.08)); G.SFX.play('rock', 0.6);
  };
  PF.groundCrack = (c, o = {}) => { const p = ground(o.at && o.at.isVector3 ? o.at : c.pos); FX.crack(p, o.size || 2.2, o.life || 3.5); FX.dust(p, low() ? 3 : 8, { spread: 1, up: 0.8 }); G.SFX.play('crack', 0.5); };
  PF.dust = (c, o = {}) => FX.dust(ground(o.at && o.at.isVector3 ? o.at : c.pos), o.n || 8, { spread: o.spread || 1.2, up: o.up || 1, vx: o.vx, vz: o.vz });
  // pedras subindo em volta (tensão antes de algo grande)
  PF.rocksRise = (c, o = {}) => {
    const dur = o.dur || 0.8, r = o.r || 2.2; let acc = 0;
    during(dur, (dt) => {
      acc += dt * (low() ? 6 : 16);
      while (acc >= 1) { acc -= 1; const a = Math.random() * PI * 2, rr = rnd(0.6, r); tv.set(c.pos.x + Math.cos(a) * rr, 0.1, c.pos.z + Math.sin(a) * rr); FX.debris(tv, 1, { speed: 1.2, size: rnd(0.15, 0.35), upMul: 2.2 }); }
    });
  };
  // borrão de velocidade: riscos passando pelo corpo
  PF.speedBlur = (c, o = {}) => {
    const dur = o.dur || 0.3; let acc = 0;
    const col = o.color || (gateOf(c) >= 5 ? gateColor(gateOf(c)) : WHITE);
    during(dur, (dt) => {
      if (!c.rig) return;
      acc += dt * (low() ? 20 : 50);
      const hs = Math.hypot(c.vel.x, c.vel.z), dir = hs > 0.5 ? tv2.set(-c.vel.x / hs, 0, -c.vel.z / hs) : tv2.copy(c.fwdV).multiplyScalar(-1);
      while (acc >= 1) { acc -= 1; const p = c.pos.clone().add(new T.Vector3(rnd(-0.5, 0.5), rnd(0.3, 1.9), rnd(-0.5, 0.5))); FX.streak(p, dir.clone(), rnd(1, 2.2), { speed: 6, life: 0.16, color: col, alpha: 0.45, w: 1.6 }); }
    });
  };
  PF.speedLines = PF.speedBlur;
  // folhas de Konoha girando em volta (Senpū, Kage Buyō, sumiço)
  PF.leafSwirl = (c, o = {}) => {
    const p = o.at && o.at.isVector3 ? o.at : c.pos, n = (o.n || 14) * (low() ? 0.4 : 1), r = o.r || 1.3;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, y = rnd(0.1, o.h || 1.8), rr = r * rnd(0.6, 1.1);
      FX.dustS.emit(new T.Vector3(p.x + Math.cos(a) * rr, p.y + y, p.z + Math.sin(a) * rr), new T.Vector3(0, rnd(0.3, 1.6), 0), rnd(0.8, 1.4), rnd(0.12, 0.2), rnd(0.1, 0.16), pick(LEAF), 0.95, 1.2, 0.8, { x: p.x, z: p.z, w: (o.dirSpin || 1) * rnd(6, 10), rv: 0.2 });
    }
  };
  PF.leaves = (c, o = {}) => {
    const p = atOf(c, o, 0, 1), n = (o.n || 10) * (low() ? 0.4 : 1);
    for (let i = 0; i < n; i++) FX.dustS.emit(p.clone().add(new T.Vector3(rnd(-0.4, 0.4), rnd(-0.3, 0.5), rnd(-0.4, 0.4))), new T.Vector3(rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2)), rnd(0.9, 1.6), rnd(0.12, 0.2), 0.12, pick(LEAF), 0.95, 2.5, 1.4);
  };
  // redemoinho do chute giratório: arcos horizontais em volta
  PF.whirlwind = (c, o = {}) => {
    const y = c.pos.y + (o.y != null ? o.y : 0.9), r = o.r || 1.7;
    FX.arc(c.pos, r, 0, PI * 1.5, y, { spin: (o.dir || 1) * 14, life: o.life || 0.35, alpha: 0.5, th: 0.05 });
    if (!low()) FX.arc(c.pos, r * 0.8, PI, PI * 2.3, y + 0.3, { spin: (o.dir || 1) * 12, life: (o.life || 0.35) * 0.9, alpha: 0.35, th: 0.035 });
    FX.wind(tv.set(c.pos.x, y, c.pos.z), low() ? 3 : 8, { spread: r, size: 0.35 });
    if (o.leaves !== false) PF.leafSwirl(c, { n: 8, r, h: 1.4 });
  };
  // vapor (portões): branco ou vermelho
  PF.steam = (c, o = {}) => { if (c && c.rig) emitSteam(c, gateOf(c), o.n || (low() ? 4 : 10), !!o.red || gateOf(c) >= 8); };
  PF.bloodSteam = (c, o = {}) => PF.steam(c, Object.assign({ red: true, n: low() ? 6 : 18 }, o));
  PF.tremor = (c, o = {}) => { const pw = o.power || 1; FX.shake(0.05 * pw); FX.dust(c.pos, low() ? 3 : 6 * pw, { spread: 1.5 * pw, up: 0.6 }); PF.rocksRise(c, { dur: 0.3 * pw, r: 1.6 * pw }); };
  // brilho no punho/pé (golpe carregado)
  PF.fistGlow = (c, o = {}) => {
    const jn = limbJoint(o.limb || 'HR'), col = o.color || gateColor(Math.max(5, gateOf(c))); let acc = 0;
    during(o.dur || 0.4, (dt) => { if (!c.rig) return; acc += dt * (low() ? 15 : 40); const p = c.rig.jointPos(jn, tv); while (acc >= 1) { acc -= 1; FX.glowS.emit(p.clone(), new T.Vector3(rnd(-0.6, 0.6), rnd(0.2, 1.2), rnd(-0.6, 0.6)), rnd(0.15, 0.3), rnd(0.15, 0.28), 0.03, col, 0.7, 0, 3); } });
  };
  // "Nice Guy": brilho no dente e no polegar com estalo
  PF.niceGuy = (c, o = {}) => {
    if (!c || !c.rig) return;
    const h = c.rig.jointPos('head', new T.Vector3()); h.y += 0.07; h.addScaledVector(c.fwdV, 0.14);
    const th = handOf(c, 'R'); th.y += 0.08;
    const star = (p, d) => G.W && G.W.later(d, () => { FX.flash(p, WHITE, 0.45, 0.18); FX.glow(p, low() ? 3 : 8, { color: WHITE, size: 0.14, speed: 1.6, life: 0.5 }); FX.streak(p, new T.Vector3(1, 0, 0), 0.5, { speed: 0, life: 0.25, alpha: 0.9, w: 2 }); FX.streak(p, new T.Vector3(0, 1, 0), 0.5, { speed: 0, life: 0.25, alpha: 0.9, w: 2 }); }, c);
    star(h, o.delay || 0); star(th, (o.delay || 0) + 0.12);
    G.SFX.play('parry', 0.5);
  };
  // tirar os pesos: dois pesos caem e afundam o chão
  PF.weightsDrop = (c, o = {}) => {
    if (!c || !c.rig) return;
    for (const s of ['L', 'R']) {
      const st = c.rig.jointPos('shin' + s, new T.Vector3());
      let m = null;
      const VV = V();
      if (VV.weight) { try { m = VV.weight(c); } catch (e) { m = null; } }
      if (!m) m = new T.Mesh(wGeo, wMat);
      m.position.copy(st); G.scene.add(m);
      let vy = 1.5, t = 0, landed = false;
      ticks.push((dt) => {
        t += dt;
        if (!landed) { vy -= 22 * dt; m.position.y += vy * dt; m.rotation.z += dt * 3; if (m.position.y <= 0.08) { m.position.y = 0.08; landed = true; PF.crater(c, { at: m.position.clone(), r: 1.2 }); G.SFX.play('heavy', 0.8); } }
        if (t > 3.5) { G.scene.remove(m); if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); return false; }
        return true;
      });
    }
    FX.text(c.pos.clone().setY(c.pos.y + 2.3), 'PESOS FORA!', 'crit');
  };
  const wGeo = new T.CylinderGeometry(0.11, 0.11, 0.26, 10); wGeo.rotateZ(PI / 2); wGeo.userData.keep = true;
  const wMat = new T.MeshStandardMaterial({ color: 0x6a6a5a, roughness: 0.6, metalness: 0.3 });
  // sumir / aparecer (deslocamento veloz): imagem residual no lugar antigo, folhas e poeira
  PF.vanish = (c, o = {}) => { ghostSpawn(c, { alpha: 0.7, life: 0.5 }); PF.leaves(c, { at: c.pos.clone().setY(c.pos.y + 1), n: 8 }); FX.dust(c.pos, low() ? 3 : 7, { spread: 1 }); G.SFX.play('whoosh', 0.6); };
  PF.appear = (c, o = {}) => { FX.ring(ground(c.pos), 0.2, 1.6, 0.3, { color: gateColor(Math.max(5, gateOf(c))), alpha: 0.5 }); FX.dust(c.pos, low() ? 3 : 8, { spread: 1.2 }); PF.leaves(c, { at: c.pos.clone().setY(c.pos.y + 1), n: 6 }); };
  PF.shunshin = (c, o = {}) => { PF.vanish(c, o); PF.afterTrail(c, { dur: o.dur || 0.25 }); };
  // Kage Buyō: sombra da folha, aparece atrás do alvo (o P&D move o corpo; aqui só o visual)
  PF.kageBuyo = (c, o = {}) => {
    const tg = (o.target || c.opp);
    PF.vanish(c);
    if (tg && tg.pos) { FX.ring(ground(tg.pos), 0.2, 1.5, 0.5, { color: 0x1a3a12, alpha: 0.5, normal: true }); PF.leafSwirl(c, { at: tg.pos, n: 12, r: 1 }); }
    PF.afterTrail(c, { dur: 0.3, every: 0.05 });
  };
  // giro em parafuso: fitas espirais em volta (Omote Renge, arremesso)
  PF.screwSpin = (c, o = {}) => {
    if (!c || !c.rig) return;
    const dur = o.dur || 0.6, col = o.color || 0xeafff0;
    for (const jn of ['handL', 'footR']) { const out = new T.Vector3(); FX.ribbon(() => (c.rig ? c.rig.jointPos(jn, out) : null), { color: col, w: 0.18, life: dur, alpha: 0.55, n: 18 }); }
    let acc = 0; during(dur, (dt) => { acc += dt * (low() ? 8 : 20); while (acc >= 1) { acc -= 1; FX.wind(c.rig.jointPos('chest', tv), 1, { spread: 1.5, size: 0.35 }); } });
    PF.leafSwirl(c, { at: c.pos, n: 10, r: 1 });
  };
  // bala de ar (soco que empurra o ar): cone que viaja para a frente (o dano é do P&D)
  PF.airBullet = (c, o = {}) => {
    const p = o.from && o.from.isVector3 ? o.from.clone() : handOf(c, o.limb === 'L' ? 'L' : 'R');
    const dir = (o.dir || c.fwdV).clone().normalize(), dist = o.dist || 8, spd = o.spd || 34, col = o.color || 0xeafcff;
    const m = new T.Mesh(coneGeo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.position.copy(p); m.lookAt(p.clone().add(dir));
    const life = dist / spd, s0 = o.size || 0.6;
    FX.temp(m, life, (e, k, dt) => { m.position.addScaledVector(dir, spd * dt); const s = s0 * (0.6 + k * 1.2); m.scale.set(s, s, s * 1.6); m.material.opacity = 0.45 * (1 - k * 0.8); if (Math.random() < (low() ? 0.2 : 0.6)) FX.ring(m.position, 0.1, s * 1.2, 0.2, { color: col, alpha: 0.25, vertical: dir }); });
    PF.pressureWave(c, { at: p.clone().addScaledVector(dir, 0.4), dir, r: s0 * 2 });
    G.SFX.play('gust', 0.7);
  };
  const coneGeo = new T.ConeGeometry(0.5, 1, 14, 1, true); coneGeo.rotateX(PI / 2); coneGeo.userData.keep = true;
  // poeira levantada pelos pés numa freada / corrida
  PF.skid = (c, o = {}) => { const dir = c.fwdV.clone().multiplyScalar(-1); FX.dust(c.pos, low() ? 3 : 8, { spread: 0.6, up: 0.5, vx: dir.x * 3, vz: dir.z * 3 }); if (!low()) FX.crack(c.pos, 0.9, 1.5); };
  // rubor do Punho Bêbado (rosto vermelho por alguns segundos)
  PF.drunkFlush = (c, o = {}) => { const v = vis(c); v.drunk = o.dur || 3; during(v.drunk, () => { if (c.rig && Math.random() < 0.06) FX.glow(c.rig.jointPos('head', tv), 1, { color: 0xff9aa0, size: 0.1, speed: 0.4, life: 0.6 }); }); };
  // golpe que desce do alto: cratera + poeira + anel
  PF.slam = (c, o = {}) => { PF.crater(c, Object.assign({ r: 2.4 }, o)); PF.shockwave(c, { at: o.at, r: (o.r || 2.4) * 1.8, shake: 0.25 }); };
  // chute que lança para cima: coluna de vento subindo
  PF.launch = (c, o = {}) => { const p = atOf(c, o, 1, 0.3); for (let i = 0; i < (low() ? 2 : 5); i++) FX.streak(p.clone().add(new T.Vector3(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))), new T.Vector3(0, 1, 0), rnd(1.5, 3), { speed: 14, life: 0.25, alpha: 0.5, w: 1.6 }); FX.ring(ground(p), 0.2, 1.4, 0.3, { alpha: 0.4 }); FX.dust(p, low() ? 3 : 7, { spread: 0.8, up: 2.5 }); };
  // rastro da voadora: fita longa no pé esticado + imagens residuais
  PF.dynamicEntry = (c, o = {}) => { PF.kickTrail(c, { limb: 'R', dur: o.dur || 0.4, w: 0.3 }); PF.afterTrail(c, { dur: o.dur || 0.35, every: 0.05 }); PF.speedBlur(c, { dur: o.dur || 0.3 }); G.SFX.play('whoosh', 0.7); };

  // ======================================================================
  // CONTRATO DO P&D (seção 5 da spec): mesmos nomes e assinaturas. Os de cima continuam valendo como extras.
  // ======================================================================
  // objetos próprios na cena: saem sozinhos no fim ou no FX.clear (troca de rodada/luta)
  const owned = new Set();
  const disposeObj = (o) => { o.traverse((m) => { if (m.material) { const ms = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of ms) if (!mm.userData || !mm.userData.keep) mm.dispose(); } if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); }); };
  function own(obj, dur, upd, parent) {
    (parent || G.scene).add(obj); const rec = { obj, dead: false }; owned.add(rec);
    let t = 0;
    const kill = () => { if (rec.dead) return; rec.dead = true; owned.delete(rec); if (obj.parent) obj.parent.remove(obj); disposeObj(obj); };
    rec.kill = kill;
    ticks.push((dt) => { if (rec.dead) return false; t += dt; let r; try { r = upd ? upd(Math.min(1, t / dur), dt, t) : true; } catch (e) { r = false; console.error(e); } if (t >= dur || r === false) { kill(); return false; } return true; });
    return rec;
  }
  const fxClr1 = FX.clear;
  FX.clear = function () { for (const r of Array.from(owned)) r.kill(); return fxClr1.apply(this, arguments); };
  const isF = (x) => !!(x && x.rig && x.pos);
  const posOf = (a, o) => (isF(a) ? atOf(a, o, 1.1, 1.1) : a && a.isVector3 ? a.clone() : new T.Vector3());
  const camDir = (p) => (FX.camera ? FX.camera.position.clone().sub(p).normalize() : new T.Vector3(0, 0, 1));
  const addMat = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const sphGeo = new T.SphereGeometry(1, 16, 12); sphGeo.userData.keep = true;

  // impacto num ponto: clarão, faíscas, anel, poeira; big = rachado no chão, pedras e tremor
  const impact0 = PF.impact;
  PF.impact = (a, o = {}) => {
    if (isF(a) && !o.r && !o.big) return impact0(a, o);
    const p = posOf(a, o), r = o.r || 1, big = !!o.big, col = o.color || 0xfff6dc;
    FX.flash(p, col, 0.8 + r * 0.6, 0.14);
    FX.sparks(p, low() ? 4 : 6 + r * 5, { speed: 6 + r * 3, color: WHITE, size: 0.07 });
    FX.ring(p, 0.15, 0.8 + r, 0.24, { color: col, alpha: 0.55, vertical: o.dir || camDir(p) });
    FX.dust(ground(p), low() ? 3 : 5 + r * 4, { spread: r, up: 1 });
    if (p.y < 1.6 || big) { FX.ring(ground(p), 0.2, 1 + r * 1.4, 0.3, { alpha: 0.35 }); if (big || r >= 1.5) FX.crack(ground(p), 1 + r, 3); }
    if (big) { FX.debris(p, low() ? 3 : 8, { speed: 5, size: 0.4 }); FX.shake(0.25); G.SFX.play('boom', 0.5); }
    else if (r >= 1.2) FX.shake(0.1);
  };
  // cratera / queda num ponto
  const crater0 = PF.crater;
  PF.crater = (a, o = {}) => {
    if (isF(a) && !o.at) return crater0(a, o);
    const p = isF(a) ? a.pos.clone() : posOf(a, o);
    crater0(isF(a) ? a : { pos: p }, Object.assign({}, o, { at: p, r: (o.r || 2) * (o.big ? 1.3 : 1) }));
    if (o.big) { FX.ring(ground(p), 0.4, (o.r || 2) * 3, 0.6, { color: WHITE, alpha: 0.35 }); FX.debris(p, low() ? 3 : 8, { speed: 7, size: 0.5, upMul: 1.6 }); FX.shake(0.4); G.SFX.play('boom', 0.8); }
  };
  // imagens residuais: n delas em sequência (n = 1: uma só)
  PF.afterimage = (c, o = {}) => {
    if (!isF(c)) return;
    const n = o.n || 1, life = o.life || 0.45;
    ghostSpawn(c, { alpha: o.alpha != null ? o.alpha : 0.55, life, color: o.color });
    if (n > 1) { let k = 1, acc = 0; const every = (o.every || 0.05) * (low() ? 1.6 : 1); during(n * every + 0.05, (dt) => { acc += dt; if (acc >= every && k < n && c.rig) { acc = 0; k++; ghostSpawn(c, { alpha: (o.alpha != null ? o.alpha : 0.55) * 0.8, life, color: o.color }); } }); }
  };
  // rastro do pé/mão: foot 'R'|'L'|'handR'|'handL'; up = chute para cima (fita mais longa e vento subindo)
  const kickTrail0 = PF.kickTrail;
  PF.kickTrail = (c, o = {}) => {
    if (!isF(c)) return;
    const f = o.foot || o.limb || 'R';
    const limb = f === 'handR' ? 'HR' : f === 'handL' ? 'HL' : f === 'both' ? 'both' : f === 'L' ? 'L' : f === 'HR' || f === 'HL' ? f : 'R';
    kickTrail0(c, Object.assign({}, o, { limb, dur: o.dur || (o.up ? 0.4 : 0.3), w: o.w || (limb[0] === 'H' ? 0.15 : 0.24) }));
    if (o.up) PF.launch(c, {});
  };
  // folhas e vento girando nos pés: r = raio, n = voltas (1–4), low = rente ao chão, air = na altura atual
  const leafSwirl0 = PF.leafSwirl;
  PF.leafSwirl = (c, o = {}) => {
    if (!isF(c)) { if (o.at) leafSwirl0({ pos: o.at }, o); return; }
    const r = o.r || 1.6, turns = o.n && o.n <= 6 ? o.n : 1, h = o.low ? 0.5 : o.air ? 1.2 : 1.6;
    const at = o.air ? c.pos.clone() : c.pos.clone().setY(0);
    leafSwirl0(c, { at, r, n: (o.n > 6 ? o.n : 14 * turns), h });
    for (let i = 0; i < turns; i++) {
      const y = (o.low ? 0.25 : o.air ? c.pos.y + 0.8 : 0.9) + i * 0.35;
      FX.arc(at, r * (1 - i * 0.12), i, i + PI * 1.4, y, { spin: (o.dir || 1) * 13, life: 0.35 + i * 0.08, alpha: 0.45, th: 0.045 });
    }
    FX.wind(at.clone().setY(at.y + (o.low ? 0.3 : 0.9)), low() ? 3 : 8, { spread: r, size: 0.35 });
    if (!o.air) FX.dust(at, low() ? 2 : 5, { spread: r * 0.6, up: 0.6 });
  };
  // voadora: rastro, imagens residuais e letreiro
  PF.dynEntry = (c, o = {}) => { if (!isF(c)) return; PF.dynamicEntry(c, o); FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'DYNAMIC ENTRY!', 'crit'); };
  // onda de ar comprimido (só visual): de 'from' na direção 'dir', comprimento len, raio r
  PF.airPunch = (from, dir, o = {}) => {
    let c = null;
    if (isF(from)) { c = from; from = handOf(c, 'R'); }
    if (!from || !from.isVector3) return;
    dir = dir && dir.isVector3 ? dir.clone().normalize() : c ? c.fwdV.clone() : new T.Vector3(0, 0, 1);
    const len = o.len || 8, r = o.r || 0.8, spd = o.spd || 36, col = o.color || 0xeafcff;
    const VV = V(); let m = null;
    if (VV.airBullet) { try { m = VV.airBullet(); } catch (e) { m = null; } }
    const mine = !m;
    if (mine) m = new T.Mesh(coneGeo, addMat(col, 0.45));
    m.position.copy(from); m.lookAt(from.clone().add(dir));
    let ringAcc = 0;
    own(m, len / spd, (k, dt) => {
      m.position.addScaledVector(dir, spd * dt);
      const s = r * (0.7 + k * 1.1); m.scale.set(s, s, mine ? s * 1.6 : s);
      if (mine) m.material.opacity = 0.45 * (1 - k * 0.7);
      else m.traverse((x) => { if (x.material && x.material.transparent) x.material.opacity = 0.8 * (1 - k * 0.6); });
      ringAcc += dt; if (ringAcc > (low() ? 0.08 : 0.035)) { ringAcc = 0; FX.ring(m.position, 0.1, s * 1.3, 0.22, { color: col, alpha: 0.28, vertical: dir }); }
    });
    FX.ring(from.clone().addScaledVector(dir, 0.4), 0.1, r * 2, 0.25, { color: col, alpha: 0.5, vertical: dir });
    FX.wind(from, low() ? 3 : 8, { dir: dir.clone().multiplyScalar(8), spread: 0.6, size: 0.3 });
    G.SFX.play('gust', 0.7);
  };
  // explosão de chi verde ao forçar um portão
  PF.gateBurst = (c, o = {}) => {
    if (!isF(c)) return;
    const n = o.n || gateOf(c) || 1, r = o.r || 2.5, soft = !!o.soft, col = gateColor(Math.max(5, n >= 8 ? 8 : 5)), lq = low();
    const ch = c.rig.jointPos('chest', new T.Vector3());
    const m = new T.Mesh(sphGeo, addMat(soft ? 0xb8ffc8 : 0x7dff8a, soft ? 0.25 : 0.4));
    m.position.copy(ch);
    own(m, soft ? 0.6 : 0.4, (k) => { const s = 0.3 + r * G.E.cubic(k); m.scale.set(s, s * 0.85, s); m.material.opacity = (soft ? 0.25 : 0.4) * (1 - k); });
    FX.ring(ground(c.pos), 0.3, r * 1.3, soft ? 0.7 : 0.45, { color: col, alpha: soft ? 0.35 : 0.55 });
    FX.glow(ch, lq ? 6 : soft ? 10 : 20, { color: col, size: 0.28, speed: soft ? 2 : 5 });
    PF.leaves(c, { at: ch, n: soft ? 6 : 12 });
    if (!soft) { FX.dust(c.pos, lq ? 5 : 12, { spread: r * 0.7, up: 1 }); FX.shake(0.15); G.SFX.play('boom', 0.5); emitSteam(c, 5, lq ? 3 : 8, n >= 8); }
    else G.SFX.play('chi', 0.6);
  };
  // respiro: vapor saindo da boca e do corpo
  PF.breath = (c, o = {}) => {
    if (!isF(c)) return;
    const h = c.rig.jointPos('head', new T.Vector3()).addScaledVector(c.fwdV, 0.15); h.y += 0.05;
    for (let i = 0; i < (low() ? 3 : 8); i++) FX.dustS.emit(h.clone(), c.fwdV.clone().multiplyScalar(rnd(0.8, 1.6)).add(new T.Vector3(rnd(-0.2, 0.2), rnd(0, 0.4), rnd(-0.2, 0.2))), rnd(0.6, 1.1), 0.1, 0.5, 0xf0f4f4, 0.35, -0.2, 2);
    emitSteam(c, 5, low() ? 4 : 12, false);
    FX.ring(ground(c.pos), 0.3, 1.6, 0.6, { color: 0xc8ffd0, alpha: 0.3 });
  };
  // estados com tempo (cuidados no gateTick / ptLoco)
  PF.ironBody = (c, o = {}) => { if (!isF(c)) return; const v = vis(c); v.iron = o.t || 4; FX.flash(c.rig.jointPos('chest', tv).clone(), 0xff8a3a, 1.4, 0.2); G.SFX.play('heavy', 0.5); };
  PF.vision = (c, o = {}) => { if (!isF(c)) return; const v = vis(c); v.vision = o.t || 3; const h = c.rig.jointPos('head', new T.Vector3()); FX.flash(h, 0x9affb0, 0.6, 0.2); G.SFX.play('parry', 0.4); };
  PF.drunk = (c, o = {}) => { if (!isF(c)) return; const v = vis(c); v.drunk = o.t || 6; blush(c, v); };
  PF.drunkFlush = PF.drunk;
  PF.exhaust = (c, o = {}) => { if (!isF(c)) return; const v = vis(c); v.exhaust = o.t || 7; emitSteam(c, 8, low() ? 6 : 18, true); };
  // chama da Juventude: labaredas verdes subindo do corpo por t segundos
  PF.flame = (c, o = {}) => {
    if (!isF(c)) return;
    const small = !!o.small, cols = [0x7dff8a, 0xc8ffc8, 0x3ad86a, 0xeaffd0]; let acc = 0;
    if (!small) { FX.flash(c.rig.jointPos('chest', tv).clone(), 0x7dff8a, 1.6, 0.25); FX.text(c.pos.clone().setY(c.pos.y + 2.4), 'CHAMA DA JUVENTUDE!', 'crit'); }
    during(o.t || 4, (dt) => {
      if (!c.rig || !alive(c) || c.hidden) return;
      acc += dt * (small ? 14 : 40) * (low() ? 0.35 : 1);
      while (acc >= 1) {
        acc -= 1;
        const p = c.rig.jointPos(pick(small ? ['footL', 'footR', 'hips', 'handL', 'handR'] : AURA_J), tv).clone();
        p.x += rnd(-0.15, 0.15); p.z += rnd(-0.15, 0.15);
        FX.glowS.emit(p, new T.Vector3(rnd(-0.3, 0.3), rnd(2.2, 4.2) * (small ? 0.7 : 1), rnd(-0.3, 0.3)), rnd(0.3, 0.55), rnd(0.3, 0.5) * (small ? 0.7 : 1), 0.05, pick(cols), 0.55, -1.5, 2.4);
      }
    });
  };
  // nice guy (contrato sem opções) — já definido acima como PF.niceGuy
  // pesos: nome do contrato
  PF.weightDrop = (c, o = {}) => PF.weightsDrop(c, o);
  // raio de rivalidade entre os olhos dos dois
  PF.rival = (c, tgt, o = {}) => {
    if (!isF(c) || !isF(tgt)) return;
    const N = 12, pos = new Float32Array(N * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const line = new T.Line(g, new T.LineBasicMaterial({ color: 0xfff27a, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
    line.frustumCulled = false;
    let acc = 1;
    const a = new T.Vector3(), b = new T.Vector3();
    own(line, o.t || 10, (k, dt) => {
      if (!alive(c) || !alive(tgt) || !c.rig || !tgt.rig) return false;
      acc += dt;
      if (acc < 0.05) return true; acc = 0;
      c.rig.jointPos('head', a); a.y += 0.12; tgt.rig.jointPos('head', b); b.y += 0.12;
      const d = a.distanceTo(b), j = Math.min(0.35, d * 0.05);
      for (let i = 0; i < N; i++) { const u = i / (N - 1); tv.copy(a).lerp(b, u); if (i && i < N - 1) { tv.x += rnd(-j, j); tv.y += rnd(-j, j); tv.z += rnd(-j, j); } pos[i * 3] = tv.x; pos[i * 3 + 1] = tv.y; pos[i * 3 + 2] = tv.z; }
      g.attributes.position.needsUpdate = true;
      line.material.opacity = (k > 0.9 ? (1 - k) * 10 : 1) * (0.7 + Math.random() * 0.3);
      if (Math.random() < (low() ? 0.15 : 0.4)) { FX.glow(a, 1, { color: 0xfff27a, size: 0.12, speed: 0.8, life: 0.4 }); FX.glow(b, 1, { color: 0xfff27a, size: 0.12, speed: 0.8, life: 0.4 }); }
      return true;
    });
    G.SFX.play('zap', 0.5);
  };
  // pôr do sol atrás do usuário (G.PortoesV.sunset se existir)
  const sunMat = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: o ? T.AdditiveBlending : T.NormalBlending });
  PF.sunset = (c, o = {}) => {
    if (!isF(c)) return;
    const dur = o.t || 1.5, tg = c.opp;
    const away = tg && tg.pos ? c.pos.clone().sub(tg.pos).setY(0) : c.fwdV.clone().multiplyScalar(-1);
    if (away.lengthSq() < 0.01) away.copy(c.fwdV).multiplyScalar(-1);
    away.normalize();
    let grp = null; const VV = V();
    if (VV.sunset) { try { grp = VV.sunset(); } catch (e) { grp = null; } }
    const mats = [];
    if (!grp) {
      grp = new T.Group();
      const sun = new T.Mesh(new T.CircleGeometry(3.2, 40), sunMat(0xffb04a, true)); grp.add(sun); mats.push([sun.material, 0.9]);
      const halo = new T.Mesh(new T.RingGeometry(3.2, 5.5, 40), sunMat(0xff6a2a, true)); grp.add(halo); mats.push([halo.material, 0.35]);
      for (let i = 0; i < 4; i++) { const st = new T.Mesh(new T.PlaneGeometry(8, 0.18 + i * 0.05), sunMat(0x8a2a3a)); st.position.set(0, -0.6 - i * 0.7, 0.02); grp.add(st); mats.push([st.material, 0.75]); }
      const sea = new T.Mesh(new T.PlaneGeometry(14, 3), sunMat(0xff7a3a, true)); sea.position.set(0, -2.6, 0.01); grp.add(sea); mats.push([sea.material, 0.25]);
    } else grp.traverse((m) => { if (m.material) { const ms = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of ms) { mm.transparent = true; mats.push([mm, mm.opacity || 1]); } } });
    grp.position.copy(c.pos).addScaledVector(away, 7).setY(2.6);
    grp.lookAt(c.pos.x - away.x * 20, 2.6, c.pos.z - away.z * 20);
    own(grp, dur, (k) => { const f = Math.min(1, k * 6, (1 - k) * 4); for (const [mm, a0] of mats) mm.opacity = a0 * f; grp.position.y = 2.6 - k * 0.6; });
    FX.screen('rgba(255,140,60,0.35)', 0.6);
  };
  // grito: onda que sai do peito e empurra o ar
  PF.kiai = (c, o = {}) => {
    if (!isF(c)) return;
    const r = o.r || 3.5, ch = c.rig.jointPos('chest', new T.Vector3()), col = 0xeafff0;
    FX.ring(ch, 0.3, r, 0.35, { color: col, alpha: 0.5, vertical: c.fwdV.clone() });
    FX.ring(ch, 0.2, r * 0.7, 0.3, { color: col, alpha: 0.35, vertical: camDir(ch) });
    FX.ring(ground(c.pos), 0.3, r * 1.1, 0.4, { color: WHITE, alpha: 0.4 });
    FX.wind(ch, low() ? 5 : 14, { spread: r * 0.8, size: 0.45, dir: c.fwdV.clone().multiplyScalar(5) });
    FX.dust(c.pos, low() ? 4 : 10, { spread: r * 0.6, up: 0.8 });
    FX.shake(0.15); G.SFX.play('gust', 0.8);
  };
  // faixas da mão até o alvo
  const bandMat = new T.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.9, side: T.DoubleSide }); bandMat.userData.keep = true;
  const bandGeo = new T.BoxGeometry(0.07, 0.012, 1); bandGeo.translate(0, 0, 0.5); bandGeo.userData.keep = true;
  PF.bandage = (c, tgt, o = {}) => {
    if (!isF(c)) return;
    const dur = o.t || 0.5; let m = null, len = 1; const VV = V();
    if (VV.bandage) { try { m = VV.bandage(1); } catch (e) { m = null; } }
    if (!m) m = new T.Mesh(bandGeo, bandMat);
    const h = new T.Vector3(), e = new T.Vector3();
    own(m, dur, (k) => {
      if (!c.rig) return false;
      c.rig.jointPos('handR', h);
      if (isF(tgt) && tgt.rig) tgt.rig.jointPos('chest', e); else e.copy(c.front(6, 1.2));
      const d = h.distanceTo(e), grow = Math.min(1, k * 5);
      m.position.copy(h); m.lookAt(e); m.scale.set(1, 1, Math.max(0.01, d * grow / len));
      if (grow >= 1 && isF(tgt) && Math.random() < (low() ? 0.1 : 0.3)) FX.ring(e, 0.25, 0.45, 0.2, { color: 0xffffff, alpha: 0.4, vertical: new T.Vector3(0, 1, 0) });
      return true;
    });
    G.SFX.play('whoosh', 0.5);
  };
  // espiral da Lótus em volta dos dois
  PF.lotusSpin = (c, tgt, o = {}) => {
    if (!isF(c)) return;
    const dur = o.t || 0.8, mid = new T.Vector3();
    const center = () => { if (!c.rig) return null; c.rig.jointPos('hips', mid); if (isF(tgt) && tgt.rig) { mid.add(tgt.rig.jointPos('chest', tv)).multiplyScalar(0.5); } return mid; };
    for (let s = 0; s < 2; s++) {
      const out = new T.Vector3(); let t0 = 0, last = performance.now();
      FX.ribbon(() => { const m = center(); if (!m) return null; const now = performance.now(); t0 += Math.min(0.05, (now - last) / 1000); last = now; const a = t0 * 22 + s * PI; return out.set(m.x + Math.cos(a) * 0.9, m.y + Math.sin(t0 * 7 + s) * 0.6, m.z + Math.sin(a) * 0.9); }, { color: s ? 0xffffff : 0xc8ffd0, w: 0.16, life: dur, alpha: 0.7, n: 20 });
    }
    let acc = 0; during(dur, (dt) => { const m = center(); if (!m) return; acc += dt * (low() ? 10 : 26); while (acc >= 1) { acc -= 1; FX.wind(m, 1, { spread: 1.6, size: 0.4 }); } });
    PF.leafSwirl(c, { at: c.pos, n: 16, r: 1.2 });
    G.SFX.play('wind', 0.6);
  };
  // nunchaku na mão por t segundos (mode 'spin' gira; 'strike' chicoteia)
  function nunFallback() {
    const g = new T.Group(), wood = new T.MeshStandardMaterial({ color: 0x6a3a1a, roughness: 0.6 });
    const stick = new T.CylinderGeometry(0.022, 0.022, 0.3, 8);
    const a = new T.Mesh(stick, wood); a.position.y = -0.17; g.add(a);
    const b = new T.Mesh(stick, wood); b.position.set(0, -0.5, 0.06); b.rotation.x = 0.4; b.name = 'tip'; g.add(b);
    const ch = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.08, 4), new T.MeshStandardMaterial({ color: 0x9a9aa0, metalness: 0.8, roughness: 0.3 })); ch.position.y = -0.34; g.add(ch);
    return g;
  }
  PF.nunchaku = (c, o = {}) => {
    if (!isF(c)) return;
    const v = vis(c); if (v.nun) v.nun.kill();
    let m = null; const VV = V();
    if (VV.nunchaku) { try { m = VV.nunchaku(); } catch (e) { m = null; } }
    if (!m) m = nunFallback();
    const holder = new T.Group(); holder.add(m); holder.position.set(0, -0.08, 0);
    const mode = o.mode || 'spin', trail = new T.Vector3();
    let rb = null;
    if (!low()) rb = FX.ribbon(() => (holder.parent ? holder.localToWorld(trail.set(0, -0.45, 0)) : null), { color: 0xffe0b0, w: 0.1, life: o.t || 1, alpha: 0.45, n: 12 });
    v.nun = own(holder, o.t || 1, (k, dt, t) => {
      if (!c.rig || c.state === 'dead') return false;
      if (mode === 'spin') { holder.rotation.x += dt * 26; holder.rotation.z = Math.sin(t * 9) * 0.4; }
      else holder.rotation.x = -1.2 + Math.sin(Math.min(1, t * 5) * PI) * 2.6;
      return true;
    }, c.rig.j.handR);
  };
  // rubor do Punho Bêbado: dois círculos rosados nas bochechas
  const blushMat = new T.MeshBasicMaterial({ color: 0xff6a7a, transparent: true, opacity: 0.55, depthWrite: false }); blushMat.userData.keep = true;
  const blushGeo = new T.CircleGeometry(0.028, 12); blushGeo.userData.keep = true;
  function blush(c, v) {
    if (v.blush) return;
    v.blush = [];
    for (const s of [1, -1]) { const m = new T.Mesh(blushGeo, blushMat); m.position.set(0.062 * s, 0.085, 0.112); m.rotation.y = 0.45 * s; c.rig.j.head.add(m); v.blush.push(m); }
  }

  // ======================================================================
  // CLIPES próprios e ganchos no lutador
  // ======================================================================
  const mk = (keys, o) => G.makeClip(keys, Object.assign({ out: 0.15 }, o));
  const CL = {
    gateOpen: mk(SEQ.gateOpen.a, { upper: true }),
    dashF: mk([[0, 'ptDynLoad', 'snap'], [0.05, 'ptDash', 'out'], [0.24, 'ptDash'], [0.32, 'ptDashStop', 'out'], [0.5, 'ptStance', 'sine']], { noLock: true }),
    land: mk([[0, 'ptLand', 'snap'], [0.14, 'ptLand'], [0.4, 'ptStance', 'sine']], {}),
    flip: mk([[0, 'ptFlip', 'out'], [0.3, 'ptFlip'], [0.45, 'ptFall', 'io']], { flip: [[0, 0.4, 1]], noLock: true }),
  };
  const FP = G.Fighter.prototype, upd0 = FP.update, dodge0 = FP.doDodge, reset0 = FP.reset, jump0 = FP.doJump;
  FP.update = function (dt) {
    if (this.el !== EL || !this.rig) return upd0.call(this, dt);
    if (this.anim) this.anim._ptF = this;
    const wasAir = !this.grounded, vy0 = this.vel.y;
    if (wasAir) this._ptFall = Math.min(this._ptFall || 0, vy0);
    const r = upd0.call(this, dt);
    if (wasAir && this.grounded && this.anim) {
      const fall = this._ptFall || 0; this._ptFall = 0;
      this.anim._ptLand = G.clamp(-fall / 12, 0.3, 1);
      if (fall < -12 && this.state === 'free' && (!this.anim.clip || this.anim.clip === CL.flip)) { this.anim.play(CL.land, { fade: 0.03 }); FX.dust(this.pos, low() ? 3 : 8, { spread: 1 }); }
    } else if (this.grounded) this._ptFall = 0;
    // imagens residuais quando corre muito rápido (portões altos)
    const g = gateOf(this), hs = Math.hypot(this.vel.x, this.vel.z);
    if (g >= 3 && hs > 8 && !this.hidden && this.state !== 'dead') { if ((this._ptAi = (this._ptAi || 0) - dt) <= 0) { this._ptAi = (low() ? 0.22 : 0.1) * (8 / Math.max(8, hs)); ghostSpawn(this, { alpha: 0.25 + g * 0.03, life: 0.3 }); } }
    try { gateTick(this, dt); } catch (e) { console.error('portões visual', e); }
    return r;
  };
  FP.reset = function () {
    const r = reset0.apply(this, arguments);
    if (this._ptv) { try { resetVis(this); } catch (e) {} }
    return r;
  };
  // esquiva: deslocamento veloz com imagens residuais (frente: corrida ninja rente ao chão)
  FP.doDodge = function (mx, mz, v) {
    const r = dodge0.apply(this, arguments);
    if (this.el !== EL || !this.rig || this.state !== 'dodge') return r;
    const fw = this.fwdV, hs = Math.hypot(this.vel.x, this.vel.z) || 1;
    const dot = (this.vel.x * fw.x + this.vel.z * fw.z) / hs;
    if (dot > 0.6 && this.anim) this.anim.play(CL.dashF, { fade: 0.03 });
    ghostSpawn(this, { alpha: 0.6, life: 0.4 });
    PF.afterTrail(this, { dur: 0.22, every: 0.06, alpha: 0.4 });
    PF.leaves(this, { at: this.pos.clone().setY(this.pos.y + 0.8), n: 5 });
    if (gateOf(this) >= 5) PF.speedBlur(this, { dur: 0.2 });
    return r;
  };
  FP.doJump = function () {
    const r = jump0.apply(this, arguments);
    if (this.el === EL && this.anim && this.state === 'free' && gateOf(this) >= 3) { ghostSpawn(this, { alpha: 0.4, life: 0.35 }); }
    return r;
  };

  // para os golpes e para os outros agentes
  G.PT = { SEQ, BASIC, clips: CL, ghost: ghostSpawn, gateOf, gateColor, during, vis, resetVis };
})();
