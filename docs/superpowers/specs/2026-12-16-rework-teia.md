# Rework da dobra de Teia (2026-12-16)

Pedido: rework completo da Teia. Personagem e modelos mais bonitos, animações e acrobacias melhores,
dash que é um puxão de teia (ancora e é puxado), cooldown do dash menor, passar por baixo/por cima de golpes,
e muitos golpes novos. Política do projeto: mecânicas inspiradas em obras, mas NOMES E VISUAIS PRÓPRIOS em PT
(nada de nomes de obras, personagens ou técnicas reais em texto do jogo, comentários incluídos).

Três frentes, cada uma dona dos seus arquivos (não editar arquivos de outra frente):

| frente | arquivos |
|---|---|
| Modelos | `js/teia-malhas.js` (opcional, malhas assadas), `js/teia-modelos.js` (novo), `js/rig.js` (só o bloco `style === 'web'` e a roupa `web` em `clothesFor`), `js/combat.js` só as linhas `web:`/`web2:` do LOOK |
| Animações | `js/teia-anim.js` (novo: poses, clipes, dash de teia, locomoção), `js/anim.js` (só o bloco `A.style === 'web'`), `js/combat.js` só se precisar de um gancho mínimo |
| Golpes (sessão principal) | `js/teia-golpes.js` (novo), `js/moves-web.js`, `js/arch-web.js`, `js/ui.js`, `index.html`, `NOTAS-TEIA.md` |

Ordem de carga em `index.html`: `... 'arch-web', 'teia-malhas', 'teia-modelos', ... 'moves-web', 'teia-anim', 'teia-golpes', ...`
Clipes de golpes são compilados no `main.js` depois de tudo carregado, então poses definidas em `teia-anim.js` valem para todos os golpes.

## Contrato dos modelos: `G.TeiaV` (js/teia-modelos.js)

Todas as funções devolvem um `THREE.Group` novo (pronto para `G.W.scene.add`), com `userData.parts` (juntas nomeadas
para animar girando `.rotation`) e `userData.anchor` (Object3D onde os fios do marionetista se prendem, normalmente
cabeça/ombros). Materiais podem ser compartilhados; geometrias reaproveitadas devem ter `userData.keep = true`.
Altura de referência: o lutador tem ~1,8 m. Frente = +Z. Pé no y = 0.
Modo leve: respeitar `G.Q.level >= 2` (ou `low()` em arch-umbra) para baixar segmentos.

- `puppet(kind)`: marionetes de madeira laqueada com juntas aparentes, cada uma com silhueta própria:
  - `'gralha'`: marionete de três olhos, capa, quatro braços articulados que saem lâminas (`parts.arms[]`, `parts.blades[]`, `parts.jaw`), cabelo arrepiado.
  - `'besouro'`: marionete atarracada de três olhos com o corpo-caixão que abre ao meio (`parts.lidL`, `parts.lidR`) para engolir o alvo.
  - `'lagarto'`: marionete réptil de quatro patas com casco-escudo nas costas que abre como uma carapaça (`parts.shell`).
  - `'escorpiao'`: casca corcunda de armadura com máscara e cauda segmentada de ferrão (`parts.tail[]` segmentos, `parts.sting`). O dono fica DENTRO (escala para cobrir o lutador).
  - `'rei'`: marionete humana de um antigo governante, manto, rosto sereno, compartimentos nos braços; acompanha `ironSand()`.
  - `'pai'` e `'mae'`: duas marionetes humanas de casal (pai de cabelo amarrado, mãe de cabelo longo), braços com lâminas/ventosas (`parts.armL`, `parts.armR`).
  - `'soldado'`: marionete simples genérica, várias cores via `opts` (usar `puppet('soldado', { tint })`), barata (para 10 e 100 marionetes); `parts.armL/armR/legL/legR`.
- `ironSand(n)`: punhado de areia de ferro preta flutuante (Points ou instâncias) com `userData.setShape(t, mode)` modos `'cloud'`, `'spikes'`, `'wall'`.
- `selfPuppetParts()`: peças para pôr NO lutador (`rig.j.chest` etc.): núcleo no peito com cabos enrolados (`parts.cables[]`), hélice/lâminas nas costas (`parts.blades`), bocais de chama nas palmas. Devolve `{ attach(rig), detach() }`.
- `stand()`: espectro humanoide feito de fios trançados (azul-esverdeado translúcido com costuras e fio aparente), musculoso, com olhos de linha e um fio que o liga ao dono; precisa de juntas de braço para socos (`parts.armL, foreL, armR, foreR, head, chest`). Ideal: usar `new G.Rig(...)` com material translúcido de fios se ficar melhor.
- `fateCat()`: gato negro espectral elegante com um fio vermelho no pescoço/cauda e olhos vermelhos (`parts.tail[]`, `parts.head`).
- `grimoire()`: grimório flutuante com capa de couro, fecho de linha vermelha e páginas que abrem (`parts.coverL`, `parts.coverR`, `parts.pages[]`).
- `needle()`: agulha longa com buraco e fio azul claro.
- `ironLegs()`: quatro patas mecânicas douradas/vermelhas novas e bonitas (`parts.legs[]`, cada uma `{ hip, knee, tip }`) para pôr nas costas.
- `griffonWings()`: grandes asas espectrais escuras com penas de metal violeta e fios cósmicos saindo das pontas (`parts.wingL`, `parts.wingR`).
- `cosmicStrings()`: helper para linhas cósmicas (brilho violeta/estrelado) `update(from[], to[])`.
- `variantEcho(kind)`: eco holográfico translúcido do próprio aranha com um traje diferente, `kind` em `'punk'`, `'noir'`, `'bio'` (preto e vermelho com raios), `'ferro'` (vermelho e dourado), `'simbionte'`. Pode ser um `G.Rig` com `LOOK` próprio e material de holograma.

## Personagem
- `style: 'web'` em `rig.js`: traje com linhas de teia em relevo (textura gerada em canvas, normal/bump), lentes esculpidas com borda,
  aranha no peito estilizada, faixas laterais, luvas/botas com contorno, lançadores de teia nos pulsos com detalhe. Mais bonito e limpo.
- `LOOK.web` (vermelho/azul) e `LOOK.web2` (preto/branco) e manter o que o jogo usa (`G.webSuitOff`, simbionte, traje de ferro).

## Contrato das animações (js/teia-anim.js)

### Dash de teia (só `el === 'web'`)
Envolver `Fighter.prototype.doDodge` (sem quebrar os outros envoltórios: arqueiro e borracha já envolvem; guarde o anterior e chame-o para os outros elementos):
- Dispara um fio (`G.webStrand`) para um ponto de ancoragem no alto, na direção do dash, e o corpo é PUXADO até lá num arco (estilo jogo de aranha de mundo aberto): pose de puxão com braço esticado, giro no ar, pouso.
- Cooldown menor: trava de 0,2 s em vez de 0,36; até 3 dashes seguidos (no chão ou no ar) antes de uma pausa de 0,5 s. Mantém o `inv`.
- Passar por cima / por baixo: dash para frente com inimigo a menos de ~5 m à frente →
  se o inimigo estiver num golpe alto ou no ar: DESLIZA por baixo (corpo deitado, pés à frente) e para atrás dele;
  senão: SALTA por cima (mortal, apoio de mão opcional) e cai atrás dele virado para ele. Invulnerável durante a passagem.
- Rede (`G.Net.act`) tem que continuar funcionando: a variante escolhida deve ser determinística a partir dos dados enviados (use `v`).

### Acrobacias e locomoção
- `anim.js` bloco web: guarda baixa de aranha mais viva, corrida com braços para trás, pulo duplo com variações (mortal, parafuso, estrela), queda com teia/planando, pouso em três apoios.
- Redefinir as poses `x*` existentes (xStance, xShoot, xShoot2, xSwing, xDropKick, xCrawl, xPull, xSense, xRoar, aFlyKick usado pela teia não) para ficarem com mais peso, preparação e continuação, SEM mudar o tempo em que os golpes acertam.

### Poses novas que os golpes usam (definir todas em `G.POSE`)
twStance (guarda nova), twZip (voando puxado, braço da teia esticado à frente), twFlipKick (chute no topo de um mortal), twCorkscrew (corpo esticado girando, pés à frente),
twHandspring (apoio de mão invertido), twSplitKick (espacate no ar chutando dos dois lados), twPerch (agachado em cima de algo, mãos no chão como aranha), twSlide (deslizando de costas, pés à frente),
twVault (corpo horizontal por cima, mãos para baixo), twHeroLand (pouso de três apoios, punho no chão), twSpinThrow (girando o alvo preso na teia, braços esticados para o lado),
twPuppetCast (braços à frente, dedos abertos e curvados, fios saindo), twPuppetPull (puxa os fios com as duas mãos para trás), twConduct (maestro: braços abertos no alto, controla muitos),
twStandPoint (aponta com o braço esticado, outro na cintura, pose de comando), twNeedle (arremesso de agulha entre os dedos), twStitch (costurando no ar, uma mão puxa linha comprida),
twBookOpen (grimório na mão esquerda, direita estendida conjurando), twCatCall (ajoelhado, mão estendida ao lado), twBioCharge (curvado, punhos fechados carregando), twBioPunch (soco explosivo para frente),
twBioSlam (punhos juntos descendo do alto), twArmorRise (erguido nas patas mecânicas, braços abertos), twBindWrap (braços cruzados no peito, fibras saindo das mangas), twBindThrow (abre os braços arremessando as fibras),
twCosmicHand (mão espalmada para cima, dedos curvados como marionetista, outra mão atrás das costas), twGriffon (braços abertos como asas, peito para frente), twThreadBow (puxa um fio esticado entre as mãos como arco),
twSpinAir (giro aéreo encolhido), twUnravel (corpo se desfazendo: braços soltos para baixo, cabeça para trás).
Cada uma com variante espelhada automática `~nome` (o sistema já espelha com `~`).
