# Rework da dobra de Teia

## Arquivos
- `js/teia-modelos.js` (e `js/teia-malhas.js`, se existir): todos os modelos novos. Exporta `G.TeiaV`. Carrega logo depois de `arch-web`.
- `js/teia-anim.js`: poses `tw*`, poses `x*` refeitas, dash de teia e acrobacias. Carrega depois de `moves-web`.
- `js/teia-golpes.js`: arquétipos `tk*`, a classe `G.TeiaMinion` (marionetes, duplo de linha, soldados) e os golpes t61–t112. Carrega depois de `teia-anim`.
- `js/arch-web.js`: exporta as peças internas em `G.WebK` (fios, puxões, `pathMove`, `wStrike`...).
- Plano original: `docs/superpowers/specs/2026-12-16-rework-teia.md`.

## Categorias (abas do livro)
- `G.WEB_SUBS`: classica, acro, traje, bio, fios, destino, marionete, espectro, tecelao. Os golpes antigos também ganharam `sub`.
- Botões em `index.html` (`data-el="web"`), ícones em `G.SUB_ICONS`, filtro em `ui.js` (`web: G.WEB_SUBS`).

## Golpes novos
| id | nome | aba |
|---|---|---|
| t61 | Órbita Pendular | acro |
| t62 | Tesoura Invertida | acro |
| t63 | Escorregão Aranha | acro |
| t64 | Salto e Laço nas Costas | acro |
| t65 | Parafuso Aéreo | acro |
| t66 | Ricochete de Teia | acro |
| t67 | Martelo Giratório | acro |
| t68 | Pouso de Três Apoios | acro |
| t69 | Pinça das Patas de Ferro | traje |
| t70 | Cúpula de Patas | traje |
| t71 | Garras do Simbionte | traje |
| t72 | Bote do Simbionte | traje |
| t73 | Espinhos do Simbionte | traje |
| t74 | Acorde Anárquico | traje |
| t75 | Ecos de Outros Mundos | traje |
| t76 | Soco Bioelétrico | bio |
| t77 | Explosão Bioelétrica | bio |
| t78 | Camuflagem Bioelétrica | bio |
| t79 | Gancho Trovejante | bio |
| t80 | Mergulho Bioelétrico | bio |
| t81 | Chicote Incandescente | fios |
| t82 | Remendo de Fios Internos | fios |
| t83 | Duplo de Linha | fios |
| t84 | Lança dos Dezesseis Fios | fios |
| t85 | Fio Parasita Total | fios |
| t86 | Gato do Fio Rubro | destino |
| t87 | Destino Desviado | destino |
| t88 | Berço Remendador | destino |
| t89 | Palco das Marionetes (suprema) | destino |
| t90 | Gralha das Lâminas | marionete |
| t91 | Caixão do Besouro | marionete |
| t92 | Lagarto-Escudo | marionete |
| t93 | Casca do Escorpião | marionete |
| t94 | Areia Férrea do Rei | marionete |
| t95 | Abraço do Casal | marionete |
| t96 | Corpo-Marionete | marionete |
| t97 | Dez Marionetes da Anciã (suprema) | marionete |
| t98 | Desfile das Cem Marionetes (suprema) | marionete |
| t99 | Rajada do Espectro | espectro |
| t100 | Corpo Desfiado | espectro |
| t101 | Laço sem Fim | espectro |
| t102 | Fio-Sentinela | espectro |
| t103 | Soco de Linha Longa | espectro |
| t104 | Fibras de Contenção | tecelao |
| t105 | Arremesso de Fibras | tecelao |
| t106 | Marionete Cósmica | tecelao |
| t107 | Asas do Grifo | tecelao |
| t108 | Agulha Costureira | tecelao |
| t109 | Pontos Invisíveis | tecelao |
| t110 | Linhas Invisíveis | tecelao |
| t111 | Juízo dos Fios Cósmicos (suprema) | tecelao |
| t112 | Tempestade do Espectro (suprema) | espectro |

## Ganchos
- `G.hit` é embrulhado em `teia-golpes.js`: Corpo Desfiado (85% dos golpes atravessam), Gato do Fio Rubro (desfaz um golpe e o próximo seu sai mais forte) e Destino Desviado (golpes do alvo erram).
- Marcas em `buffs`: `tkFate`, `tkUnravel`, `tkMisfate`, `tkRegen`, `tkSewn`. Estado no lutador: `_tkLegs`, `_tkStand`, `_tkFateBoost`, `_tkGate`.
- Exércitos de marionetes usam `gate`: um mesmo alvo só toma um acerto de minion a cada `gate` segundos (senão 100 marionetes derretem a vida).
- Os arquétipos `w*` antigos (garras, bote, guitarra, bioeletricidade, camuflagem) estavam sem uso e agora estão nos golpes t71–t78.

## Cuidados
- Peças presas no corpo (patas, asas, corpo-marionete) vão em `c.rig.j.chest` e saem no `cleanup` do `ent`.
- Para testar localmente sem internet: o three.js vem do unpkg; no Playwright, sirva o arquivo por `page.route`.
