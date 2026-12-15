# Rework da dobra de Sombras

## Arquivos
- `js/sombra-malhas.js`: malhas esculpidas no Blender, compactadas em base64. Gerado; não editar à mão.
- `js/sombra-modelos.js`: todos os modelos. Exporta `G.SombraV`. Carrega ANTES de `arch-umbra`.
- `js/arch-umbra.js`: arquétipos antigos (`um*`), agora com os modelos novos. Exporta as peças internas em `G.Umbra`.
- `js/sombra-golpes.js`: poses novas, arquétipos `sb*` e os golpes u51–u74. Carrega DEPOIS de `moves-umbra`.

## Personagem
- `LOOK.umbra` e `LOOK.umbra2` usam `style: 'umbra'` em `rig.js`: cabelo preto longo, chifres e roupa de bandagens.

## Animação
- As poses `u*` são redefinidas em `sombra-golpes.js` e valem também para os golpes antigos.
- Os golpes antigos ganharam preparação e continuação. O tempo em que cada um acerta não mudou.
- `anim.js`: parada de predador, corrida baixa com as garras para trás e guarda cruzada, só para `umbra`.

## Categorias (abas do livro)
- `G.UMBRA_SUBS`: corte, vigia, fera, legiao, astro, laco, furto, dominio.
- Cada golpe tem `sub`. Os ícones ficam em `G.SUB_ICONS` e os botões em `index.html`.

## Golpes novos
| id | nome | o que faz |
|---|---|---|
| u51 | Corte entre Mundos | corte de 42 m a 82 m/s, atravessa muros, não dá para bloquear |
| u52 | Corte do Equinócio (suprema) | corte de 9 m de largura; a ferida abre depois de um silêncio |
| u53 | Aquilo que Observa | sombra viva com olhos corre até o alvo e o perfura |
| u54 | Ceifa dos Mil Olhos | braços-foice giram em volta |
| u55 | Muralha Vigilante | parede viva que bloqueia e ataca quem chega perto |
| u56 | Sorriso Faminto | boca que persegue, mastiga e devolve vida |
| u57 | Monumento da Penitência (suprema) | sela todos e devolve parte do dano recebido nos últimos 15 s |
| u58 | Jardim Inacabado (suprema) | domínio aberto de 17,5 m de raio por 11 s |
| u59 | Supernova Invertida (suprema) | engole projéteis e criaturas e explode mais forte por isso |
| u60 | Roda do Zodíaco Sombrio | um signo diferente a cada uso |
| u61 | Constelação Cortante | as linhas entre as estrelas cortam |
| u62 | Órbita de Luas Negras | três luas que protegem e depois são lançadas |
| u63 | Fusão Binária | dois buracos negros se fundem e soltam ondas |
| u64 | Guardião da Penumbra | contra-ataque automático de perto por 10 s |
| u65 | Voo da Penumbra | o guardião carrega você até o inimigo |
| u66 | Ladrão de Sombras | rouba a sombra: alvo mais fraco, você mais forte |
| u67 | Servo da Sombra Roubada | a sombra roubada luta com os golpes básicos do dono |
| u68 | Banquete de Sombras | engole criaturas e a sombra roubada para crescer |
| u69 | Elo da Sombra | o alvo repete seus passos e gestos |
| u70 | Garrote da Sombra | mãos de sombra sobem e apertam; mais forte com o Elo |
| u71 | Agulhas da Penumbra | nove agulhas em curva que prendem |
| u72 | Rede de Sombras | prega no chão e divide o dano entre os ligados |
| u73 | Toque da Ruína | o próximo golpe básico destrói escudos e apodrece |
| u74 | Campo em Ruínas | rachaduras que desfazem muros em volta |

## Ganchos
- `G.hit` é embrulhado em `sombra-golpes.js`: guardião, dano guardado para o Monumento, sombra roubada, rede e ruína.
- `Fighter.prototype.update` é embrulhado: Elo (repete os comandos e a pose), corpo que afunda no Jardim e alvo sem sombra no chão.
- Estado no lutador: `_sbGuard`, `_sbHurt`, `_sbStolen`, `_sbSign`, `_sbSink`, `_sbNS`.
- Marcas em `buffs`: `sbGarden`, `sbSealed`, `sbThief`, `sbNoShadow`, `sbMirror`, `sbLink`, `sbRuin`, `sbFeast`.
- Chefes resistem: prisões viram lentidão e o Elo dura 40%.

## Cuidados
- `f.dash` só anda enquanto o lutador está num golpe. Para arrastar quem foi atingido, use `drag()` em `arch-umbra.js` (era por isso que o Abraço do Vazio não puxava).
- O brilho de velocidade e armadura é mais escuro para `umbra` (`combat.js`), senão a roupa preta fica toda azul.
