# Rework da dobra de Água

## Arquivos novos
- `js/agua-base.js`: materiais, modelos, clima, estado molhado e dobra de sangue. Exporta `G.AguaV`.
- `js/agua-golpes.js`: arquétipos `ag*` e os golpes w60–w78.
- Os dois carregam logo depois de `moves-water` (lista em `index.html`).

## Água que parece água
- `liquid(mat, key, o)`: shader por `onBeforeCompile` + `customProgramCacheKey`. Tem:
  - fresnel com `normalize(vViewPosition)`;
  - centro mais transparente que a borda (refração barata: o fundo "aparece" através da água);
  - brilhos de cáustica correndo pela superfície;
  - ondulação de vértice opcional (`wob`).
- Reflexo de céu gerado por canvas (128x64, uma vez só).
- Materiais: `water`, `waterWob`, `waterThin`, `ice`, `iceSolid`, `iceGlass`, `blood`, `vine`.
  - Todos marcados com `userData.noLow`.
  - `main.js` (`lowOf`) agora respeita `noLow`: o modo leve não troca esses materiais por Lambert.
- `drops`, `frost` e `ripple` são respingos com gotas e brilho, névoa de gelo e anéis na água do chão.

## Modelos
- **Dragão do mar** (`mkDragon`):
  - cabeça com crânio, focinho, narinas, olhos, sobrancelhas, chifres de gelo, bigodes que balançam, crina, mandíbula com dentes que abre;
  - 24 segmentos que seguem a trilha da cabeça (serpenteia de verdade), barbatana dorsal, 4 garras, cauda em leque;
  - no modo leve, 12 segmentos.
- **Tubarão** (`mkShark`): corpo torneado (Lathe), barbatana dorsal, nadadeiras, guelras, olhos, boca com dentes e cauda que bate.
- **Cristal de gelo** (`mkCrystal`): prisma hexagonal com ponta e lascas na base.
- **Bicicleta de gelo** (`mkBike`): rodas com raios, quadro, selim, guidão com manoplas e pedivela com pedais.
  - O dobrador fica MONTADO: o corpo sobe até o selim, as pernas pedalam no ritmo do pedivela e as mãos seguram o guidão.
  - Durante uma dobra, os braços ficam livres para o golpe.
  - Isso é feito no `Fighter.update` embrulhado, depois do `anim.update`.

## Clima: Monção (chuva)
- `G.Chuva` funciona como a tempestade de areia: selo no HUD (`#chuvaBadge`), barra de tempo e atualização pendurada em `FX.update`/`FX.clear`.
- Efeitos da chuva:
  - água (e gelo) +30%, fogo -40%;
  - todos ficam molhados;
  - dobradores de água recuperam vida devagar.
- Visual: linhas de chuva, nuvem escura e filtro CSS no canvas, que escurece sem mexer nas luzes. Também há raios na tela e respingos no chão.
- Convivência com a Terra (um clima por vez, o mais novo substitui):
  - começar a chuva chama `G.Clima.end`;
  - `G.Clima.set` é embrulhado para encerrar a chuva;
  - tudo é verificado na hora; funciona com e sem `terra-areia.js`.
- A chuva também vem de outros golpes:
  - Tempestade Perfeita (`wxStorm`) chama a Monção;
  - Garoa Pesada (`wxZone` chuva) e Tromba d'Água (w75), sem clima no céu, chamam uma garoa (metade do efeito).
- Dano: `G.hit` é embrulhado. Em `main` ainda não existe `G.dmgMod`; quando a branch de Terra entrar, dá para mover isso para lá.
- MOLHADO (buff `wet`):
  - pinga água;
  - água, raio e clima causam +15%; fogo, -25%;
  - lentidão (`chill`) dura 50% mais;
  - os cristais de gelo prendem por 35% mais tempo.

## Dobra de sangue
- `Fighter.update` é embrulhado. Com o buff `blood`, antes do update original:
  - `lock`: sem golpe, pulo, esquiva ou defesa, e o corpo anda sozinho até o dobrador;
  - `invert`: os comandos saem invertidos.
- O alvo fica tingido de vermelho (`rig.tint`), com fios vermelhos das mãos do dobrador até cabeça, mãos e pés.
- Contra chefes, o efeito dura 40%.

## Golpes (abas de sub-estilo no deck: Gelo, Sangue, Mar, Clima, Cura, Névoa, Plantas)
| id | sub | nome | o que faz |
|---|---|---|---|
| w60 | gelo | Inverno Absoluto | anéis de espinhos de gelo até raio 14 (InstancedMesh), congela |
| w61 | gelo | Era Glacial (SUPREMA) | gelo cobre a arena inteira, todos viram estátua 3,2s e estilhaçam (150) |
| w62 | gelo | Relicário de Gelo | sela o alvo num cristal 3,5s (recebe metade do dano) |
| w63 | gelo | Bicicleta de Geada | montado numa bicicleta de gelo 7s, +55% velocidade, rastro que gela; dá para dobrar pedalando |
| w64 | gelo | Lótus do Inverno Eterno | flor de gelo abre sob o alvo e fecha sobre ele |
| w65 | gelo | Espadas do Céu Gelado | auréola de 8 espadas de gelo que caem uma a uma, perseguindo |
| w66 | sangue | Marionete Rubra | 3s sem controle, anda até você, depois cai |
| w67 | sangue | Pulso Invertido | 4,5s de comandos invertidos |
| w68 | sangue | Vergar Ossos | ergue, gira e crava o alvo no chão |
| w69 | sangue | Febre Rubra | dano contínuo, lentidão e roubo de vida |
| w70 | mar | Vórtice do Dragão Abissal | dragão sobe em espiral e avança mordendo |
| w71 | mar | Cauda do Dragão Abissal | dragão emerge atrás e varre a frente com corpo e cauda |
| w72 | mar | Cárcere Esférico | esfera de água prende e afoga 3s; quebra se o dobrador apanhar |
| w73 | mar | Cardume Faminto | 4 tubarões de água velocíssimos e teleguiados |
| w74 | clima | Monção | CLIMA de chuva 16s |
| w75 | clima | Tromba d'Água | coluna de água sob o alvo, arremessa; deixa garoa |
| w76 | cura | Bálsamo das Marés | cura 110 em 4s (+40% na chuva) e limpa debuffs |
| w77 | nevoa | Manto de Neblina | névoa 6s: você some e fica rápido, inimigos lentos e molhados |
| w78 | planta | Raízes do Pântano | vinhas de água prendem 2,5s |

- Os golpes antigos de gelo, cura e névoa ganham a aba certa automaticamente.
- `ui.js` mostra as abas `.ftab.fsub` pelo `data-el` e usa `G.SUB_ICONS` para os ícones dos cards.

## Skin
- Parka da Tribo da Água do Sul (`rig.js` `waterParka`, `clothesFor` 'water'):
  - gola, punhos e barra de pelo;
  - faixa larga na cintura;
  - manoplas e botas de pele com borda de pelo;
  - rabinho e trancinhas.
- Cores `fur`/`boot` no LOOK de `water` e `water2`.

## Teste
- `node --check` passa em tudo.
- Cada golpe w60–w78 foi disparado num teste automatizado contra um oponente parado. Todos acertam ou aplicam o efeito, sem erro no console.

## Próxima ideia
- Mover o multiplicador de clima/molhado para `G.dmgMod` quando a branch de Terra entrar no main.
- Fazer a IA saber usar a Monção quando estiver contra fogo.
