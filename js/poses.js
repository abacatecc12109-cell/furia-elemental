// Biblioteca de poses (radianos). Personagem olha para +z; esquerda = +x.
// braço x<0 = levanta pra frente; braço L z>0 / R z<0 = abre pro lado; antebraço x<0 = dobra cotovelo
// perna x<0 = pra frente; canela x>0 = dobra joelho; coluna/peito x>0 = inclina pra frente; y>0 = ombro direito vem pra frente
(function () {
  const P = (G.POSE = {});
  const def = (name, p) => (P[name] = p);

  // ---------------- genéricas ----------------
  def('neutral', {});
  def('hitLight', { spine: [-0.25, 0, 0.1], chest: [-0.2, 0.2, 0], head: [-0.4, 0, 0.2], armL: [0.3, 0, 0.6], foreL: [-0.6], armR: [0.4, 0, -0.5], foreR: [-0.5], legL: [-0.3], shinL: [0.4], legR: [0.2], shinR: [0.3] });
  def('hitHeavy', { spine: [-0.5, 0, 0], chest: [-0.4, -0.3, 0.2], head: [-0.6, 0.2, 0], armL: [-0.6, 0, 1.4], foreL: [-0.4], armR: [-0.4, 0, -1.5], foreR: [-0.3], legL: [-0.7], shinL: [0.9], legR: [0.1], shinR: [0.4] });
  def('airborneHit', { hips: [-0.6, 0, 0], spine: [-0.3], chest: [-0.2], head: [-0.4], armL: [-2.2, 0, 0.9], foreL: [-0.4], armR: [-2.0, 0, -1.0], foreR: [-0.3], legL: [-1.0], shinL: [1.3], legR: [-0.5], shinR: [0.6] });
  def('lying', { root: [0, -0.85, -0.3], hips: [-1.52, 0, 0], spine: [0.05], head: [0.2, 0.3, 0], armL: [-0.3, 0, 1.2], foreL: [-0.3], armR: [-0.2, 0, -1.0], foreR: [-0.6], legL: [-0.1, 0, 0.15], shinL: [0.3], legR: [-0.25, 0, -0.1], shinR: [0.6], footL: [0.8], footR: [0.6] });
  def('getUp', { root: [0, -0.45, 0], hips: [0.2], spine: [0.6], chest: [0.3], head: [-0.4], armL: [-0.6, 0, 0.3], foreL: [-0.3], armR: [-1.0, 0, -0.3], foreR: [-0.2], legL: [-1.6], shinL: [2.3], legR: [-0.3, 0, -0.3], shinR: [2.0] });
  def('dodge', { spine: [0.5, 0, 0], chest: [0.4], head: [-0.6], armL: [-0.4, 0, 0.6], foreL: [-1.6], armR: [-0.3, 0, -0.6], foreR: [-1.6], legL: [-1.3], shinL: [1.8], legR: [0.4], shinR: [1.4] });
  // dash/esquiva: preparação, voo esticado, giro lateral e aterrissagem com a mão no chão
  def('dashCrouch', { hips: [0.15], spine: [0.55], chest: [0.3], head: [-0.4], armL: [0.6, 0, 0.5], foreL: [-0.9], armR: [0.7, 0, -0.5], foreR: [-0.9], legL: [-1.5], shinL: [2.1], legR: [-0.6], shinR: [1.6], footL: [0.4], footR: [0.5] });
  def('dashDive', { spine: [0.35], chest: [0.15], head: [-0.5], armL: [-2.7, 0, 0.25], foreL: [-0.2], armR: [-2.7, 0, -0.25], foreR: [-0.2], legL: [0.35], shinL: [0.5], legR: [0.5], shinR: [0.3], footL: [0.6], footR: [0.6] });
  def('dashSide', { spine: [0.15, 0, 0.45], chest: [0.1, 0, 0.25], head: [-0.1, 0, -0.3], armL: [-0.3, 0, 2.4], foreL: [-0.2], armR: [-0.4, 0, -2.4], foreR: [-0.2], legL: [-0.3, 0, 0.9], shinL: [0.4], legR: [-0.3, 0, -0.9], shinR: [0.4] });
  // dash lateral (feitas para o lado esquerdo = +x; o lado direito usa '~' espelhado)
  def('sRollPush', { hips: [0.1, 0, -0.2], spine: [0.45, 0, -0.35], chest: [0.2, 0, -0.15], head: [-0.3, 0, 0.25], armL: [-1.0, 0, 0.5], foreL: [-1.1], armR: [-1.3, 0, -0.2], foreR: [-1.3], legL: [-1.3, 0, 0.35], shinL: [1.9], legR: [-0.3, 0, -0.5], shinR: [1.1], footL: [0.4], footR: [0.3] });
  def('sRollUp', { hips: [0.15, 0, 0.1], spine: [0.5, 0, 0.15], chest: [0.25], head: [-0.45, 0, -0.1], armL: [0.3, 0, 1.0], foreL: [-0.4], armR: [-0.9, 0, -0.5], foreR: [-1.2], legL: [-0.4, 0, 0.6], shinL: [1.0], legR: [-1.6, 0, -0.1], shinR: [2.2], footL: [0.3], footR: [0.5] });
  def('sFlipLoad', { hips: [0.1, 0, -0.1], spine: [0.35, 0, -0.25], chest: [0.15], head: [-0.3, 0, 0.15], armL: [0.5, 0, 0.3], foreL: [-0.8], armR: [0.6, 0, -0.3], foreR: [-0.8], legL: [-1.2, 0, 0.2], shinL: [1.9], legR: [-0.9, 0, -0.2], shinR: [1.6], footL: [0.4], footR: [0.4] });
  def('sFlipOpen', { spine: [0.1, 0, -0.2], chest: [0.05], head: [-0.2], armL: [-2.8, 0, 0.15], foreL: [-0.2], armR: [-2.8, 0, -0.15], foreR: [-0.2], legL: [-0.2], shinL: [0.4], legR: [-0.1], shinR: [0.3], footL: [0.5], footR: [0.5] });
  def('dashLand', { hips: [0.1], spine: [0.45, 0, -0.1], chest: [0.25], head: [-0.45], armL: [0.2, 0, 0.9], foreL: [-0.5], armR: [-0.6, 0, -1.2], foreR: [-0.3], legL: [-1.7], shinL: [2.2], legR: [0.2, 0, -0.5], shinR: [0.9], footL: [0.5], footR: [0.2] });
  def('tuck', { hips: [0.3], spine: [0.5], chest: [0.4], head: [0.2], armL: [-1.2, 0, 0.3], foreL: [-1.8], armR: [-1.2, 0, -0.3], foreR: [-1.8], legL: [-2.0], shinL: [2.4], legR: [-2.0], shinR: [2.4] });
  def('victory', { spine: [-0.1], chest: [-0.1, 0.2], head: [-0.2], armR: [-2.9, 0, -0.3], foreR: [-0.2], armL: [0.1, 0, 0.3], foreL: [-1.9], legL: [0, 0, 0.25], legR: [-0.1, 0, -0.2] });
  def('bow', { spine: [0.5], chest: [0.3], head: [0.4], armL: [-1.0, 0, -0.2], foreL: [-1.6, 0, 0], armR: [-1.0, 0, 0.2], foreR: [-1.6, 0, 0] });
  def('defeat', { root: [0, -0.4, 0], spine: [0.7], chest: [0.3], head: [0.6], armL: [-0.7, 0, 0.1], foreL: [-0.2], armR: [-0.7, 0, -0.1], foreR: [-0.2], legL: [-0.3], shinL: [2.4], legR: [0.2], shinR: [2.2] });

  // ---------------- TERRA (base larga, pesada) ----------------
  def('eStance', { hips: [0, 0.3, 0], spine: [0.12], chest: [0.05, -0.15, 0], head: [-0.1, -0.15, 0], legR: [-0.45, 0, -0.3], shinR: [0.55], legL: [0.3, 0, 0.3], shinL: [0.5], armR: [-1.15, 0, -0.25], foreR: [-1.35], armL: [-0.55, 0, 0.35], foreL: [-2.0] });
  def('eHorse', { root: [0, -0.2, 0], spine: [0.15], chest: [0], head: [-0.15], legL: [-0.5, 0, 0.6], shinL: [1.1], legR: [-0.5, 0, -0.6], shinR: [1.1], armL: [-0.7, 0, 0.4], foreL: [-1.6], armR: [-0.7, 0, -0.4], foreR: [-1.6] });
  def('eLiftLow', { root: [0, -0.35, 0], spine: [0.55], chest: [0.25], head: [-0.3], legL: [-0.8, 0, 0.55], shinL: [1.6], legR: [-0.6, 0, -0.55], shinR: [1.4], armL: [-0.35, 0, 0.35], foreL: [-0.4], armR: [-0.35, 0, -0.35], foreR: [-0.4], handL: [0.4], handR: [0.4] });
  def('eLiftHigh', { spine: [-0.15], chest: [-0.1], head: [-0.3], legL: [-0.4, 0, 0.45], shinL: [0.6], legR: [-0.2, 0, -0.45], shinR: [0.5], armL: [-2.4, 0, 0.35], foreL: [-0.6], armR: [-2.4, 0, -0.35], foreR: [-0.6], handL: [-0.6], handR: [-0.6] });
  def('ePunchR', { hips: [0, 0.6, 0], spine: [0.2, 0.2, 0], chest: [0.1, 0.45, 0], head: [-0.1, -0.7, 0], legR: [-0.9, 0, -0.25], shinR: [1.0], legL: [0.6, 0, 0.3], shinL: [0.2], armR: [-1.6, 0.1, 0.05], foreR: [-0.05], armL: [-0.3, 0, 0.4], foreL: [-2.2] });
  def('ePunchL', { hips: [0, -0.4, 0], spine: [0.2, -0.2, 0], chest: [0.1, -0.45, 0], head: [-0.1, 0.7, 0], legL: [-0.9, 0, 0.25], shinL: [1.0], legR: [0.6, 0, -0.3], shinR: [0.2], armL: [-1.6, -0.1, -0.05], foreL: [-0.05], armR: [-0.3, 0, -0.4], foreR: [-2.2] });
  def('eDoublePush', { root: [0, -0.15, 0.1], spine: [0.3], chest: [0.15], head: [-0.25], legL: [-1.0, 0, 0.25], shinL: [1.1], legR: [0.55, 0, -0.25], shinR: [0.2], armL: [-1.5, 0, -0.1], foreL: [-0.1], armR: [-1.5, 0, 0.1], foreR: [-0.1], handL: [-1.2], handR: [-1.2] });
  def('ePushFwd', { root: [0, -0.25, 0.25], spine: [0.4], chest: [0.2], head: [-0.35], legL: [-1.2, 0, 0.2], shinL: [1.3], legR: [0.75, 0, -0.2], shinR: [0.15], armL: [-1.55, 0, -0.15], foreL: [-0.05], armR: [-1.55, 0, 0.15], foreR: [-0.05], handL: [-1.3], handR: [-1.3] });
  def('eStompUp', { spine: [-0.05], chest: [0, 0, 0.1], head: [0.1], legR: [-1.5, 0, -0.2], shinR: [1.8], legL: [0.05, 0, 0.1], shinL: [0.15], armL: [-2.2, 0, 0.6], foreL: [-1.0], armR: [-2.2, 0, -0.6], foreR: [-1.0] });
  def('eStompDown', { root: [0, -0.3, 0], spine: [0.4], chest: [0.2], head: [-0.2], legR: [-0.6, 0, -0.65], shinR: [1.1], legL: [-0.6, 0, 0.65], shinL: [1.1], armL: [-0.2, 0, 0.7], foreL: [-0.3], armR: [-0.2, 0, -0.7], foreR: [-0.3], handL: [0.8], handR: [0.8] });
  def('eSlam', { root: [0, -0.45, 0.2], spine: [0.9], chest: [0.4], head: [-0.5], legL: [-1.4, 0, 0.3], shinL: [2.0], legR: [0.2, 0, -0.3], shinR: [1.7], armL: [-0.9, 0, 0.1], foreL: [-0.1], armR: [-0.9, 0, -0.1], foreR: [-0.1] });
  def('eHammerUp', { spine: [-0.35], chest: [-0.2], head: [-0.4], legL: [-0.3, 0, 0.3], shinL: [0.4], legR: [0.2, 0, -0.3], shinR: [0.3], armL: [-3.0, 0, -0.3], foreL: [-0.5], armR: [-3.0, 0, 0.3], foreR: [-0.5] });
  def('eUpperR', { root: [0, 0.05, 0], hips: [0, 0.4, 0], spine: [-0.25, 0.3], chest: [-0.2, 0.3, 0], head: [-0.4, -0.3, 0], legR: [-0.7, 0, -0.2], shinR: [0.6], legL: [0.4, 0, 0.2], shinL: [0.3], armR: [-2.6, 0, 0.2], foreR: [-0.8], armL: [0.2, 0, 0.5], foreL: [-1.8] });
  def('eFrontKick', { spine: [-0.25], chest: [-0.1], head: [0.1], legR: [-1.7, 0, 0], shinR: [0.1], legL: [0.1, 0, 0.1], shinL: [0.3], armL: [-0.9, 0, 0.6], foreL: [-1.8], armR: [0.3, 0, -0.7], foreR: [-1.4] });
  def('eSideKick', { hips: [0, -1.2, 0], spine: [0, 0, -0.5], chest: [0, 0, -0.2], head: [0, 1.0, 0.4], legR: [-0.2, 0, -1.6], shinR: [0.15], legL: [0.0, 0, 0.1], shinL: [0.35], armL: [-0.5, 0, 1.2], foreL: [-1.0], armR: [-1.3, 0, -0.3], foreR: [-1.9] });
  def('eWallRise', { root: [0, -0.2, 0], spine: [0.1], chest: [-0.1], head: [-0.25], legL: [-0.6, 0, 0.55], shinL: [1.0], legR: [-0.6, 0, -0.55], shinR: [1.0], armL: [-2.0, 0, 0.15], foreL: [-1.2], armR: [-2.0, 0, -0.15], foreR: [-1.2], handL: [-1.0], handR: [-1.0] });
  def('eArmor', { root: [0, -0.15, 0], spine: [0.1], chest: [-0.05], head: [-0.15], legL: [-0.5, 0, 0.6], shinL: [0.9], legR: [-0.5, 0, -0.6], shinR: [0.9], armL: [-1.1, 0, -0.6], foreL: [-1.9], armR: [-1.1, 0, 0.6], foreR: [-1.9] });
  def('eFlex', { root: [0, -0.15, 0], spine: [-0.1], chest: [-0.15], head: [-0.3], legL: [-0.5, 0, 0.6], shinL: [0.9], legR: [-0.5, 0, -0.6], shinR: [0.9], armL: [-0.2, 0, 1.5], foreL: [-2.2], armR: [-0.2, 0, -1.5], foreR: [-2.2] });
  def('eThrowWind', { hips: [0, -0.5, 0], spine: [-0.1, -0.3, 0], chest: [-0.15, -0.5, 0], head: [0, 0.6, 0], legL: [-0.6, 0, 0.3], shinL: [0.6], legR: [0.5, 0, -0.35], shinR: [0.6], armR: [-2.3, 0, -1.0], foreR: [-1.4], armL: [-1.2, 0, 0.5], foreL: [-0.5] });
  def('eThrow', { hips: [0, 0.5, 0], spine: [0.35, 0.25, 0], chest: [0.3, 0.45, 0], head: [-0.2, -0.6, 0], legR: [-0.8, 0, -0.25], shinR: [0.9], legL: [0.6, 0, 0.3], shinL: [0.25], armR: [-1.2, 0, 0.1], foreR: [-0.1], armL: [0.3, 0, 0.5], foreL: [-1.6] });
  def('eSweepLow', { root: [0, -0.55, 0], hips: [0, 0.6, 0], spine: [0.6], chest: [0.2, 0.3], head: [-0.3, -0.4], legL: [-1.4, 0, 0.5], shinL: [2.2], legR: [0.1, 0, -1.3], shinR: [0.1], armL: [-0.6, 0, 0.6], foreL: [-0.3], armR: [-0.9, 0, -0.3], foreR: [-0.2] });
  def('eChopR', { hips: [0, 0.4, 0], spine: [0.45, 0.2], chest: [0.3, 0.3], head: [-0.3, -0.4], legR: [-0.8, 0, -0.3], shinR: [1.2], legL: [0.4, 0, 0.3], shinL: [0.5], armR: [-0.8, 0, 0.2], foreR: [-0.05], handR: [0, 0, 1.5], armL: [-0.2, 0, 0.5], foreL: [-2.0] });
  def('eChopUp', { hips: [0, 0.2, 0], spine: [-0.2], chest: [-0.2, 0.2], head: [-0.3], legR: [-0.4, 0, -0.3], shinR: [0.5], legL: [0.2, 0, 0.3], shinL: [0.4], armR: [-3.0, 0, -0.4], foreR: [-0.3], handR: [0, 0, 1.5], armL: [-0.6, 0, 0.5], foreL: [-1.8] });
  def('eKneel', { root: [0, -0.5, 0], spine: [0.4], chest: [0.1], head: [-0.2], legL: [-1.5, 0, 0.3], shinL: [1.6], legR: [0.3, 0, -0.2], shinR: [2.3], armL: [-0.5, 0, 0.3], foreL: [-1.0], armR: [-0.1, 0, -0.2], foreR: [-0.1], handR: [0.6] });
  def('ePalmGround', { root: [0, -0.55, 0], spine: [1.0], chest: [0.3], head: [-0.6], legL: [-1.4, 0, 0.5], shinL: [2.1], legR: [0.0, 0, -0.5], shinR: [1.9], armL: [-0.6, 0, 0.2], foreL: [-0.1], handL: [1.4], armR: [-0.7, 0, -0.2], foreR: [-0.1], handR: [1.4] });
  def('eSpread', { spine: [-0.1], chest: [-0.15], head: [-0.3], legL: [-0.3, 0, 0.55], shinL: [0.6], legR: [-0.3, 0, -0.55], shinR: [0.6], armL: [-0.3, 0, 1.6], foreL: [-0.2], armR: [-0.3, 0, -1.6], foreR: [-0.2], handL: [0, 0, 0.6], handR: [0, 0, -0.6] });
  def('eTwistL', { hips: [0, -0.6, 0], spine: [0.1, -0.4], chest: [0.05, -0.5], head: [0, 0.8], legL: [-0.5, 0, 0.4], shinL: [0.8], legR: [0.3, 0, -0.4], shinR: [0.6], armL: [0.5, 0, 0.6], foreL: [-0.6], armR: [-1.5, 0, 0.5], foreR: [-1.4] });
  def('eSink', { root: [0, -0.6, 0], spine: [0.3], chest: [0.1], head: [0.1], legL: [-1.2, 0, 0.6], shinL: [2.3], legR: [-1.2, 0, -0.6], shinR: [2.3], armL: [-1.6, 0, -0.5], foreL: [-1.6], armR: [-1.6, 0, 0.5], foreR: [-1.6] });
  def('eFistsDown', { root: [0, -0.25, 0], spine: [0.25], chest: [0.15], head: [-0.15], legL: [-0.6, 0, 0.6], shinL: [1.1], legR: [-0.6, 0, -0.6], shinR: [1.1], armL: [0.3, 0, 0.35], foreL: [-0.1], armR: [0.3, 0, -0.35], foreR: [-0.1] });
  def('ePullBack', { hips: [0, -0.3, 0], spine: [-0.2, -0.2], chest: [-0.2, -0.3], head: [0, 0.4], legL: [0.3, 0, 0.35], shinL: [0.6], legR: [-0.7, 0, -0.3], shinR: [0.9], armL: [0.4, 0, 0.6], foreL: [-1.6], armR: [0.4, 0, -0.6], foreR: [-1.6] });
  def('eJumpUp', { spine: [-0.2], chest: [-0.2], head: [-0.3], legL: [-1.6], shinL: [2.0], legR: [-0.3], shinR: [0.6], armL: [-2.6, 0, 0.5], foreL: [-0.4], armR: [-2.6, 0, -0.5], foreR: [-0.4] });
  def('eDiveFist', { hips: [0.6], spine: [0.4], chest: [0.3], head: [-0.6], legL: [0.5], shinL: [1.4], legR: [0.2], shinR: [1.0], armL: [-2.4, 0, -0.2], foreL: [-0.1], armR: [-2.4, 0, 0.2], foreR: [-0.1] });
  def('eCrossGuard', { root: [0, -0.1, 0], spine: [0.25], chest: [0.15], head: [0.1], legL: [-0.5, 0, 0.45], shinL: [0.8], legR: [0.2, 0, -0.45], shinR: [0.6], armL: [-1.4, 0, -0.5], foreL: [-1.0], armR: [-1.4, 0, 0.5], foreR: [-1.0] });

  // ---------------- AR (leve, circular) ----------------
  def('aStance', { hips: [0, -0.35, 0], spine: [0.05, -0.1], chest: [0, -0.15, 0], head: [-0.05, 0.4, 0], legL: [-0.3, 0, 0.15], shinL: [0.35], footL: [0.2], legR: [0.15, 0, -0.15], shinR: [0.45], armL: [-1.2, 0, 0.2], foreL: [-0.7], handL: [-0.5], armR: [-0.6, 0, -0.35], foreR: [-1.4], handR: [-0.3] });
  def('aPalmR', { hips: [0, 0.4, 0], spine: [0.15, 0.25], chest: [0.1, 0.4], head: [-0.1, -0.6], legR: [-0.7, 0, -0.15], shinR: [0.6], legL: [0.5, 0, 0.15], shinL: [0.2], armR: [-1.55, 0, 0.1], foreR: [-0.05], handR: [-1.3], armL: [0.2, 0, 0.5], foreL: [-1.5] });
  def('aPalmL', { hips: [0, -0.4, 0], spine: [0.15, -0.25], chest: [0.1, -0.4], head: [-0.1, 0.6], legL: [-0.7, 0, 0.15], shinL: [0.6], legR: [0.5, 0, -0.15], shinR: [0.2], armL: [-1.55, 0, -0.1], foreL: [-0.05], handL: [-1.3], armR: [0.2, 0, -0.5], foreR: [-1.5] });
  def('aDoublePalm', { spine: [0.2], chest: [0.1], head: [-0.2], legL: [-0.8, 0, 0.1], shinL: [0.6], legR: [0.5, 0, -0.1], shinR: [0.2], armL: [-1.5, 0, -0.15], foreL: [-0.1], handL: [-1.3], armR: [-1.5, 0, 0.15], foreR: [-0.1], handR: [-1.3] });
  def('aGatherR', { hips: [0, -0.6, 0], spine: [-0.05, -0.4], chest: [-0.05, -0.5], head: [0, 0.8], legL: [-0.4, 0, 0.2], shinL: [0.5], legR: [0.3, 0, -0.2], shinR: [0.6], armR: [-0.3, 0, -0.6], foreR: [-1.5], handR: [0, 0, 0.6], armL: [-0.6, 0, 0.3], foreL: [-1.6], handL: [0, 0, -0.6] });
  def('aGatherL', { hips: [0, 0.6, 0], spine: [-0.05, 0.4], chest: [-0.05, 0.5], head: [0, -0.8], legR: [-0.4, 0, -0.2], shinR: [0.5], legL: [0.3, 0, 0.2], shinL: [0.6], armL: [-0.3, 0, 0.6], foreL: [-1.5], handL: [0, 0, -0.6], armR: [-0.6, 0, -0.3], foreR: [-1.6], handR: [0, 0, 0.6] });
  def('aCircle1', { spine: [0, 0.2], chest: [-0.1, 0.3], head: [-0.2, -0.3], legL: [-0.2, 0, 0.3], shinL: [0.4], legR: [0.1, 0, -0.3], shinR: [0.4], armL: [-2.6, 0, 0.6], foreL: [-0.3], armR: [-0.4, 0, -1.2], foreR: [-0.3] });
  def('aCircle2', { spine: [0, -0.2], chest: [-0.1, -0.3], head: [-0.2, 0.3], legL: [-0.2, 0, 0.3], shinL: [0.4], legR: [0.1, 0, -0.3], shinR: [0.4], armR: [-2.6, 0, -0.6], foreR: [-0.3], armL: [-0.4, 0, 1.2], foreL: [-0.3] });
  def('aArmsUp', { spine: [-0.15], chest: [-0.2], head: [-0.5], legL: [-0.15, 0, 0.15], shinL: [0.2], legR: [0.05, 0, -0.15], shinR: [0.2], armL: [-3.0, 0, 0.35], foreL: [-0.15], armR: [-3.0, 0, -0.35], foreR: [-0.15], footL: [0.5], footR: [0.5] });
  def('aArmsOut', { spine: [0], chest: [-0.1], head: [-0.15], legL: [-0.1, 0, 0.2], shinL: [0.2], legR: [0.05, 0, -0.2], shinR: [0.2], armL: [-0.1, 0, 1.55], foreL: [-0.05], handL: [0, 0, -0.3], armR: [-0.1, 0, -1.55], foreR: [-0.05], handR: [0, 0, 0.3] });
  def('aSpinKickR', { hips: [0.2, -1.4, 0], spine: [-0.3, 0, -0.4], chest: [0, 0, -0.2], head: [0, 1.0, 0.3], legR: [-0.4, 0, -1.7], shinR: [0.05], legL: [0, 0, 0.1], shinL: [0.25], footL: [0.5], armL: [-0.3, 0, 1.5], foreL: [-0.3], armR: [-0.6, 0, -1.0], foreR: [-0.8] });
  def('aCrescent', { hips: [0, 0.4, 0], spine: [-0.2, 0.2], chest: [-0.15, 0.3], head: [-0.1, -0.4], legR: [-2.1, 0, -0.5], shinR: [0.1], footR: [0.6], legL: [0.1, 0, 0.1], shinL: [0.2], footL: [0.6], armL: [-0.6, 0, 1.1], foreL: [-0.6], armR: [-0.3, 0, -1.3], foreR: [-0.4] });
  def('aKneelPalm', { root: [0, -0.5, 0], spine: [0.5], chest: [0.2], head: [-0.4], legL: [-1.5, 0, 0.2], shinL: [1.6], legR: [0.3, 0, -0.2], shinR: [2.3], armL: [-1.1, 0, 0.1], foreL: [-0.1], handL: [-1.3], armR: [-0.4, 0, -0.6], foreR: [-0.3] });
  def('aCrouch', { root: [0, -0.5, 0], spine: [0.45], chest: [0.2], head: [-0.35], legL: [-1.3, 0, 0.3], shinL: [2.2], legR: [-1.2, 0, -0.3], shinR: [2.2], armL: [0.6, 0, 0.6], foreL: [-0.3], armR: [0.6, 0, -0.6], foreR: [-0.3] });
  def('aLeap', { spine: [-0.2], chest: [-0.25], head: [-0.4], legL: [-0.4], shinL: [0.3], legR: [0.5], shinR: [0.6], armL: [-2.8, 0, 0.6], foreL: [-0.2], armR: [-2.8, 0, -0.6], foreR: [-0.2], footL: [0.8], footR: [0.8] });
  def('aGlide', { hips: [0.6], spine: [0.3], chest: [0.1], head: [-0.8], legL: [0.4, 0, 0.1], shinL: [0.5], legR: [0.3, 0, -0.1], shinR: [0.6], armL: [0.1, 0, 1.4], foreL: [-0.1], armR: [0.1, 0, -1.4], foreR: [-0.1] });
  def('aSliceR', { hips: [0, -0.7, 0], spine: [0.05, -0.5], chest: [0, -0.6], head: [0, 0.9], legL: [-0.6, 0, 0.3], shinL: [0.7], legR: [0.4, 0, -0.3], shinR: [0.4], armR: [-1.4, -0.3, -1.2], foreR: [-0.1], handR: [0, 0, 1.4], armL: [-0.2, 0, 0.5], foreL: [-1.5] });
  def('aSliceRFin', { hips: [0, 0.7, 0], spine: [0.15, 0.4], chest: [0.1, 0.6], head: [0, -0.9], legR: [-0.7, 0, -0.3], shinR: [0.7], legL: [0.4, 0, 0.3], shinL: [0.3], armR: [-1.45, 0.3, 1.0], foreR: [-0.1], handR: [0, 0, 1.4], armL: [-0.2, 0, 0.6], foreL: [-1.5] });
  def('aPull', { hips: [0, 0, 0], spine: [-0.15], chest: [-0.2], head: [-0.1], legL: [0.3, 0, 0.2], shinL: [0.5], legR: [-0.5, 0, -0.2], shinR: [0.7], armL: [-0.4, 0, 0.4], foreL: [-2.0], handL: [0.7], armR: [-0.4, 0, -0.4], foreR: [-2.0], handR: [0.7] });
  def('aPushDown', { root: [0, -0.2, 0], spine: [0.3], chest: [0.15], head: [0.2], legL: [-0.6, 0, 0.4], shinL: [1.0], legR: [-0.6, 0, -0.4], shinR: [1.0], armL: [-0.7, 0, 0.3], foreL: [-0.2], handL: [1.5], armR: [-0.7, 0, -0.3], foreR: [-0.2], handR: [1.5] });
  def('aMeditate', { root: [0, -0.05, 0], spine: [-0.05], chest: [-0.05], head: [0.1], legL: [-0.1, 0, 0.15], shinL: [0.15], legR: [-0.1, 0, -0.15], shinR: [0.15], armL: [-1.2, 0, -0.4], foreL: [-1.7], armR: [-1.2, 0, 0.4], foreR: [-1.7], handL: [0, 0.5], handR: [0, -0.5] });
  def('aFlyKick', { hips: [-0.2], spine: [-0.3], chest: [-0.15], head: [0.2], legR: [-1.5], shinR: [0.05], legL: [-0.6], shinL: [1.9], armL: [0.4, 0, 1.2], foreL: [-0.3], armR: [0.3, 0, -1.3], foreR: [-0.3] });
  def('aTwirl', { spine: [0], chest: [0], head: [-0.2], legL: [-0.1, 0, 0.1], shinL: [0.1], footL: [0.7], legR: [-0.9, 0, -0.1], shinR: [1.7], armL: [-0.5, 0, 1.4], foreL: [-0.3], armR: [-0.5, 0, -1.4], foreR: [-0.3] });
  def('aScoop', { root: [0, -0.25, 0], spine: [0.35, 0.2], chest: [0.1, 0.3], head: [-0.3], legL: [-0.6, 0, 0.4], shinL: [1.0], legR: [-0.4, 0, -0.4], shinR: [1.0], armL: [-0.2, 0, -0.1], foreL: [-0.5], handL: [0.3, 0, 0.6], armR: [-0.3, 0, 0.2], foreR: [-0.6], handR: [0.3, 0, -0.6] });
  def('aOverhead', { hips: [0, 0.2, 0], spine: [-0.25], chest: [-0.35, 0.2], head: [-0.4], legL: [-0.2, 0, 0.25], shinL: [0.3], legR: [0.4, 0, -0.25], shinR: [0.5], armL: [-2.9, 0, -0.1], foreL: [-0.5], armR: [-2.9, 0, 0.1], foreR: [-0.5] });
  def('aOverheadFin', { hips: [0, 0, 0], spine: [0.5], chest: [0.3], head: [-0.4], legL: [-0.8, 0, 0.2], shinL: [1.0], legR: [0.5, 0, -0.2], shinR: [0.4], armL: [-1.2, 0, -0.05], foreL: [-0.05], handL: [-0.9], armR: [-1.2, 0, 0.05], foreR: [-0.05], handR: [-0.9] });
  def('aSideStretch', { hips: [0, -1.2, 0], spine: [0, 0, 0.35], chest: [0, 0, 0.2], head: [0, 1.1, 0], legL: [-0.1, 0, 0.4], shinL: [0.2], legR: [0.1, 0, -0.5], shinR: [0.2], armL: [0, 0, 2.6], foreL: [-0.1], armR: [-0.2, 0, -1.4], foreR: [-0.1] });
  def('aBackflip', { hips: [-0.5], spine: [-0.5], chest: [-0.3], head: [-0.6], legL: [-1.6], shinL: [1.8], legR: [-1.4], shinR: [1.6], armL: [-2.8, 0, 0.6], foreL: [-0.4], armR: [-2.8, 0, -0.6], foreR: [-0.4] });
  def('aRun', { hips: [0.2], spine: [0.4], chest: [0.1], head: [-0.4], legL: [-1.1], shinL: [0.8], legR: [0.6], shinR: [1.4], armL: [1.0, 0, 0.3], foreL: [-0.1], armR: [1.0, 0, -0.3], foreR: [-0.1] });
  def('aBall', { root: [0, 0.15, 0], spine: [0.25], chest: [0.1], head: [-0.2], legL: [-0.5, 0, 0.3], shinL: [0.9], legR: [-0.3, 0, -0.3], shinR: [0.8], armL: [-0.6, 0, 0.7], foreL: [-0.6], armR: [-0.6, 0, -0.7], foreR: [-0.6] });

  // ---------------- FOGO (punhos, chutes, respiração) ----------------
  def('fStance', { hips: [0, 0.35, 0], spine: [0.15], chest: [0.05, -0.2, 0], head: [-0.1, -0.2, 0], legR: [-0.5, 0, -0.3], shinR: [0.6], legL: [0.35, 0, 0.3], shinL: [0.5], armR: [-1.2, 0, -0.15], foreR: [-1.7], armL: [-0.9, 0, 0.25], foreL: [-1.9] });
  def('fBreath', { spine: [0.3], chest: [0.2], head: [-0.3], armL: [-1.3, 0, -0.6], foreL: [-2.0], armR: [-1.3, 0, 0.6], foreR: [-2.0], legL: [-0.7, 0, 0.2], shinL: [0.8], legR: [0.5, 0, -0.2], shinR: [0.3] });
  def('fBolt', { hips: [0, 0.5, 0], spine: [0.1, 0.3], chest: [0.05, 0.5, 0], head: [-0.1, -0.7], armR: [-1.6, 0, 0.05], foreR: [0], handR: [-0.2], armL: [0.6, 0, 0.6], foreL: [-0.4], legR: [-0.8, 0, -0.3], shinR: [0.8], legL: [0.6, 0, 0.3], shinL: [0.3] });
  def('fCharge', { root: [0, -0.2, 0], spine: [0.1], chest: [-0.1], head: [-0.2], legL: [-0.5, 0, 0.5], shinL: [0.9], legR: [-0.5, 0, -0.5], shinR: [0.9], armL: [-0.4, 0, 1.0], foreL: [-1.5], handL: [-0.6], armR: [-0.4, 0, -1.0], foreR: [-1.5], handR: [-0.6] });
  // ---------------- ÁGUA (fluida, circular) ----------------
  // postura base: joelhos soltos, peso baixo no quadril, mãos em onda (pulsos curvos, sem ângulo reto)
  def('wStance', { root: [0, -0.04, 0], hips: [0, -0.25, 0], spine: [0.1, 0, 0.03], chest: [0, -0.12, -0.02], head: [-0.05, 0.25, 0], legL: [-0.38, 0, 0.22], shinL: [0.55], legR: [0.22, 0, -0.22], shinR: [0.6], armL: [-0.95, 0, 0.42], foreL: [-0.85, 0.15, 0], handL: [0.35, 0, -0.25], armR: [-0.65, 0, -0.5], foreR: [-1.15, -0.15, 0], handR: [0.4, 0, 0.3] });
  def('wFreeze', { root: [0, -0.16, 0], hips: [0, -0.1, 0], spine: [0.35, -0.05], chest: [0.12, -0.05], head: [-0.3, 0.05], armL: [-1.2, 0, -0.18], foreL: [-0.55, 0.2, 0], handL: [0.9, 0, -0.3], armR: [-1.15, 0, 0.22], foreR: [-0.65, -0.2, 0], handR: [0.85, 0, 0.3], legL: [-0.72, 0, 0.3], shinL: [1.05], legR: [0.3, 0, -0.3], shinR: [0.7] });
  def('wFlow', { root: [0, -0.06, 0], hips: [0, -0.32, 0], spine: [0.06, -0.2, 0.05], chest: [-0.05, -0.3, 0.04], head: [0, 0.4], legL: [-0.42, 0, 0.26], shinL: [0.6], legR: [0.25, 0, -0.25], shinR: [0.6], armL: [-1.55, 0, 0.85], foreL: [-0.4, 0.2, 0], handL: [0.35, 0, -0.35], armR: [-0.35, 0, -0.85], foreR: [-0.95, -0.2, 0], handR: [0.45, 0, 0.3] });
  // --- dobra de água: poses de fluxo (feitas para o lado direito; '~' espelha) ---
  def('wPushR', { root: [0, -0.1, 0.05], hips: [0, 0.45, 0], spine: [0.18, 0.2, 0], chest: [0.08, 0.35, 0], head: [-0.1, -0.55, 0], legR: [-0.75, 0, -0.15], shinR: [0.85], legL: [0.45, 0, 0.2], shinL: [0.4], armR: [-1.5, 0, 0.05], foreR: [-0.15], handR: [-1.1, 0, 0.2], armL: [-0.2, 0, 0.75], foreL: [-0.9, 0.2, 0], handL: [0.45, 0, -0.35] });
  def('wGrip', { root: [0, -0.12, 0.03], hips: [0, 0.4, 0], spine: [0.2, 0.18, 0.03], chest: [0.1, 0.32, 0], head: [-0.15, -0.5, 0], legR: [-0.7, 0, -0.15], shinR: [0.9], legL: [0.45, 0, 0.2], shinL: [0.45], armR: [-1.4, 0.15, 0.1], foreR: [-0.4, -0.2, 0], handR: [0.7, 0, 0.45], armL: [-0.3, 0, 0.7], foreL: [-1.0, 0.2, 0], handL: [0.5, 0, -0.4] });
  def('wPushBoth', { root: [0, -0.16, 0.12], spine: [0.28], chest: [0.12], head: [-0.25], legL: [-0.95, 0, 0.22], shinL: [1.0], legR: [0.55, 0, -0.22], shinR: [0.3], armL: [-1.45, 0, -0.05], foreL: [-0.2, 0.15, 0], handL: [-1.15, 0, -0.15], armR: [-1.45, 0, 0.05], foreR: [-0.2, -0.15, 0], handR: [-1.15, 0, 0.15] });
  def('wPullBoth', { root: [0, -0.14, -0.05], hips: [-0.05, -0.1, 0], spine: [-0.12, -0.05], chest: [-0.15, -0.05], head: [-0.05, 0.1], legL: [-0.55, 0, 0.25], shinL: [0.55], legR: [0.15, 0, -0.25], shinR: [1.0], armL: [0.35, 0, 0.45], foreL: [-1.7, 0.2, 0], handL: [0.6, 0, -0.3], armR: [0.35, 0, -0.45], foreR: [-1.7, -0.2, 0], handR: [0.6, 0, 0.3] });
  def('wCircleHigh', { root: [0, -0.06, 0], hips: [0, -0.35, 0], spine: [0, -0.15, 0.12], chest: [-0.12, -0.25, 0.08], head: [-0.25, 0.3, 0], legL: [-0.35, 0, 0.28], shinL: [0.5], legR: [0.2, 0, -0.28], shinR: [0.6], armL: [-2.7, 0, 0.9], foreL: [-0.5, 0.3, 0], handL: [-0.3, 0, 0.45], armR: [-0.9, 0, 0.3], foreR: [-1.25, -0.2, 0], handR: [0.4, 0, 0.35] });
  def('wCircleLow', { root: [0, -0.26, 0], hips: [0, 0.25, 0], spine: [0.4, 0.25, -0.15], chest: [0.15, 0.25, -0.05], head: [-0.3, -0.3, 0.1], legL: [-0.65, 0, 0.45], shinL: [1.15], legR: [-0.25, 0, -0.45], shinR: [1.1], armR: [-0.3, 0, -0.75], foreR: [-0.45, -0.2, 0], handR: [0.55, 0, 0.3], armL: [-0.65, 0, -0.3], foreL: [-0.65, 0.2, 0], handL: [0.5, 0, -0.3] });
  def('wSquatPalms', { root: [0, -0.5, 0], spine: [0.55], chest: [0.22], head: [-0.35], legL: [-1.3, 0, 0.5], shinL: [2.0], legR: [-1.3, 0, -0.5], shinR: [2.0], footL: [0.3], footR: [0.3], armL: [-0.6, 0, 0.38], foreL: [-0.3, 0.15, 0], handL: [1.2, 0, -0.2], armR: [-0.6, 0, -0.38], foreR: [-0.3, -0.15, 0], handR: [1.2, 0, 0.2] });
  def('wRiseArms', { root: [0, 0.02, 0], spine: [-0.12], chest: [-0.2], head: [-0.35], legL: [-0.15, 0, 0.18], shinL: [0.15], legR: [0.05, 0, -0.18], shinR: [0.2], footL: [0.35], footR: [0.35], armL: [-2.5, 0, 0.7], foreL: [-0.45, 0.2, 0], handL: [-0.5, 0, -0.2], armR: [-2.5, 0, -0.7], foreR: [-0.45, -0.2, 0], handR: [-0.5, 0, 0.2] });
  def('wSummon', { root: [0, -0.3, 0], spine: [-0.1], chest: [-0.25], head: [-0.35], legL: [-0.6, 0, 0.55], shinL: [1.2], legR: [-0.6, 0, -0.55], shinR: [1.2], armL: [-1.3, 0, 0.6], foreL: [-1.2, 0.2, 0], handL: [-0.6, 0, 0.3], armR: [-1.3, 0, -0.6], foreR: [-1.2, -0.2, 0], handR: [-0.6, 0, -0.3] });
  def('wHalo', { spine: [-0.15], chest: [-0.2, 0, 0], head: [-0.3], legL: [-0.15, 0, 0.2], shinL: [0.25], legR: [0.08, 0, -0.2], shinR: [0.25], footL: [0.2], footR: [0.2], armL: [-2.9, 0, 0.6], foreL: [-1.1, 0.2, 0], handL: [0, 0, -0.4], armR: [-2.9, 0, -0.6], foreR: [-1.1, -0.2, 0], handR: [0, 0, 0.4] });
  def('wWhipWind', { root: [0, -0.12, 0], hips: [0, -0.6, 0], spine: [0.05, -0.4, 0.06], chest: [-0.05, -0.5, 0], head: [0, 0.7], legL: [-0.6, 0, 0.25], shinL: [0.8], legR: [0.35, 0, -0.25], shinR: [0.65], armR: [0.5, 0, -1.1], foreR: [-1.2, -0.2, 0], handR: [0.3, 0, 0.4], armL: [-1.3, 0, 0.2], foreL: [-0.5, 0.2, 0], handL: [-0.4, 0, -0.2] });
  def('wWhipFin', { root: [0, -0.14, 0.08], hips: [0, 0.6, 0], spine: [0.25, 0.45, -0.05], chest: [0.1, 0.5, 0], head: [-0.15, -0.5], legR: [-0.8, 0, -0.2], shinR: [0.9], legL: [0.5, 0, 0.25], shinL: [0.4], armR: [-1.3, 0, 0.6], foreR: [-0.15], handR: [0.2, 0, -0.4], armL: [0.3, 0, 0.9], foreL: [-0.7, 0.2, 0], handL: [0.4, 0, -0.3] });
  def('wGroundSlam', { root: [0, -0.55, 0], spine: [0.6], chest: [0.3], head: [-0.3], legL: [-1.5, 0, 0.25], shinL: [1.7], legR: [0.35, 0, -0.2], shinR: [2.3], armL: [-0.9, 0, 0.25], foreL: [-0.1], handL: [1.3, 0, -0.2], armR: [-0.9, 0, -0.25], foreR: [-0.1], handR: [1.3, 0, 0.2] });
  def('wRide', { root: [0, -0.1, 0], spine: [0.35], chest: [0.15], head: [-0.4], armL: [-1.2, 0, 0.25], foreL: [-0.6], handL: [0.4], armR: [-1.2, 0, -0.25], foreR: [-0.6], handR: [0.4], legL: [-1.2, 0, 0.1], shinL: [1.6], footL: [0.3], legR: [-0.3, 0, -0.1], shinR: [0.9] });
  def('wHealHands', { root: [0, -0.06, 0], spine: [0.1], chest: [0.05], head: [0.18], legL: [-0.2, 0, 0.18], shinL: [0.3], legR: [0.05, 0, -0.18], shinR: [0.3], armL: [-1.0, 0, 0.15], foreL: [-1.5, 0.3, 0], handL: [-0.3, 0.4, 0], armR: [-1.0, 0, -0.15], foreR: [-1.5, -0.3, 0], handR: [-0.3, -0.4, 0] });
  // --- dobra de sangue: mãos em garra, braços tortos, corpo tenso ---
  def('wBloodClaw', { root: [0, -0.15, 0], hips: [0, -0.1, 0], spine: [0.3, 0, 0.06], chest: [0.2, 0.1, 0], head: [-0.35, -0.1, 0.08], legL: [-0.7, 0, 0.3], shinL: [0.95], legR: [0.25, 0, -0.3], shinR: [0.75], armL: [-1.35, 0.3, 0.25], foreL: [-0.75, 0.4, 0], handL: [0.85, 0.3, -0.5], armR: [-1.2, -0.3, -0.35], foreR: [-0.95, -0.4, 0], handR: [0.9, -0.3, 0.55] });
  def('wBloodPull', { root: [0, -0.18, -0.08], hips: [-0.05, 0.1, 0], spine: [0.05, 0.05, -0.05], chest: [-0.1, 0.1, 0], head: [-0.4, -0.1, -0.06], legL: [-0.5, 0, 0.3], shinL: [0.8], legR: [0.3, 0, -0.3], shinR: [1.05], armL: [-0.9, 0.4, 0.5], foreL: [-1.7, 0.5, 0], handL: [1.0, 0.3, -0.6], armR: [-0.8, -0.4, -0.55], foreR: [-1.8, -0.5, 0], handR: [1.05, -0.3, 0.6] });
  def('wBloodLift', { root: [0, -0.1, 0], spine: [-0.05, 0, -0.05], chest: [-0.15, -0.1, 0], head: [-0.45, 0.1, -0.05], legL: [-0.5, 0, 0.32], shinL: [0.7], legR: [0.25, 0, -0.32], shinR: [0.6], armL: [-2.3, 0.35, 0.45], foreL: [-0.9, 0.4, 0], handL: [1.0, 0.2, -0.5], armR: [-2.15, -0.35, -0.5], foreR: [-1.05, -0.4, 0], handR: [1.0, -0.2, 0.55] });
  def('wBloodTwist', { root: [0, -0.14, 0], hips: [0, 0.35, 0], spine: [0.25, 0.25, 0.1], chest: [0.15, 0.35, 0.05], head: [-0.3, -0.45, 0.12], legR: [-0.65, 0, -0.2], shinR: [0.9], legL: [0.4, 0, 0.25], shinL: [0.6], armR: [-1.45, -0.6, 0.0], foreR: [-0.7, -0.8, 0], handR: [0.9, -0.6, 0.7], armL: [-0.9, 0.4, 0.5], foreL: [-1.4, 0.5, 0], handL: [1.0, 0.4, -0.6] });

  // ---------------- FUMAÇA (furtiva, baixa, mãos em selo) ----------------
  def('sStance', { hips: [0, -0.4, 0], root: [0, -0.08, 0], spine: [0.22, -0.1], chest: [0.05, -0.2, 0], head: [-0.15, 0.35, 0], legL: [-0.45, 0, 0.3], shinL: [0.75], footL: [0.2], legR: [0.25, 0, -0.3], shinR: [0.7], armL: [-0.7, 0, 0.5], foreL: [-1.6], handL: [0.2], armR: [-1.1, 0, -0.3], foreR: [-1.3], handR: [-0.2] });
  def('sSeal', { root: [0, -0.1, 0], spine: [0.15], chest: [0.05], head: [-0.15], legL: [-0.4, 0, 0.3], shinL: [0.7], legR: [0.25, 0, -0.3], shinR: [0.6], armL: [-1.25, 0, -0.55], foreL: [-1.5], handL: [0.4], armR: [-1.25, 0, 0.55], foreR: [-1.5], handR: [0.4] });
  def('sThrow', { hips: [0, 0.4, 0], spine: [0.2, 0.3], chest: [0.05, 0.45, 0], head: [-0.1, -0.6], armR: [-1.4, 0, -0.2], foreR: [-0.15], handR: [0.4], armL: [0.5, 0, 0.5], foreL: [-0.6], legR: [-0.7, 0, -0.3], shinR: [0.7], legL: [0.55, 0, 0.3], shinL: [0.35] });
  def('sWindup', { hips: [0, -0.5, 0], spine: [0.1, -0.4], chest: [-0.05, -0.5, 0], head: [0, 0.6], armR: [0.6, 0, -0.9], foreR: [-1.4], handR: [0.4], armL: [-1.2, 0, 0.4], foreL: [-0.5], legL: [-0.5, 0, 0.3], shinL: [0.7], legR: [0.3, 0, -0.3], shinR: [0.5] });
  def('sVanish', { root: [0, -0.3, 0], spine: [0.55], chest: [0.2], head: [-0.2], legL: [-1.0, 0, 0.35], shinL: [1.6], footL: [0.5], legR: [-0.2, 0, -0.35], shinR: [1.7], footR: [0.4], armL: [-1.4, 0, -0.9], foreL: [-1.3], armR: [-1.4, 0, 0.9], foreR: [-1.3] });
  def('sLunge', { root: [0, -0.15, 0], hips: [0.15, 0.3, 0], spine: [0.35, 0.2], chest: [0.15, 0.3], head: [-0.4, -0.4], armR: [-1.55, 0, -0.1], foreR: [-0.1], handR: [0.2], armL: [0.8, 0, 0.4], foreL: [-0.3], legL: [-1.1, 0, 0.25], shinL: [0.9], legR: [0.8, 0, -0.25], shinR: [0.4] });
  def('sRise', { spine: [-0.15], chest: [-0.1], head: [0.2], armL: [-2.6, 0, 0.5], foreL: [-0.3], handL: [-0.4], armR: [-2.6, 0, -0.5], foreR: [-0.3], handR: [-0.4], legL: [-0.1, 0, 0.15], legR: [0.05, 0, -0.15] });

  // espelha L<->R
  G.mirrorPose = (p) => {
    const o = {};
    for (const k in p) {
      const v = p[k];
      let n = k;
      if (k.endsWith('L')) n = k.slice(0, -1) + 'R';
      else if (k.endsWith('R')) n = k.slice(0, -1) + 'L';
      if (k === 'root') o[n] = [-(v[0] || 0), v[1] || 0, v[2] || 0];
      else o[n] = [v[0] || 0, -(v[1] || 0), -(v[2] || 0)];
    }
    return o;
  };
  // resolve "nome", "~nome" (espelhado) ou objeto
  const cache = {};
  G.getPose = (n) => {
    if (typeof n !== 'string') return n;
    if (cache[n]) return cache[n];
    let p;
    if (n[0] === '~') p = G.mirrorPose(G.getPose(n.slice(1)));
    else p = P[n];
    if (!p) { console.warn('pose desconhecida', n); p = {}; }
    cache[n] = p;
    return p;
  };
})();
