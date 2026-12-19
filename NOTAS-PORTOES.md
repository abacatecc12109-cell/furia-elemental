# Nova dobra: Oito Portões (`portoes`)

## Arquivos
- `js/portoes-malhas.js`: malhas das técnicas esculpidas no Blender, em `G.PortoesM` (gerado; não editar à mão). Tigre (Hirudora), dragão oriental (Yagai e Konoha Ryuujin) e rastro de punho em chamas (Asa Kujaku) refeitos no estilo do anime; gorila, folha, pétala e punho de ar vêm da versão anterior.
- `js/portoes-modelos.js`: lê `G.PortoesM` (`G.PortoesV.malha`) e exporta as fábricas `G.PortoesV` (`tiger`, `gorilla`, `peacockFeather`, `dragonHead('blood'|'leaf')`, `airBullet`, `airCannon`, `dome`, `lotus`, `leaf`, `aura`, `vapor`, `sunset`, `weight`, `rock`, `nunchaku`, `bandage`, mais `rimMat`, `tick` e `fade`). Também define `G.LOOK.portoes`/`portoes2` (style `'portoes'` em `rig.js`). Carrega antes de `portoes-base`.
- `js/portoes-base.js`: registro da dobra, sistema dos portões (`G.Portoes`), wrappers de `Fighter.update/cast/ready/reset` e de `G.hit`.
- `js/portoes-anim.js`: poses `pt*`, visual dos portões (aura, pele avermelhando, vapor, cabelo arrepiado no 8º) e `G.PortoesFX`.
- `js/portoes-supremos.js`: cenas dos 7 supremos (`G.PORTOES_SUP`, arquétipos visuais `pgs*`). Carrega antes de `portoes-golpes`.
- `js/portoes-golpes.js`: arquétipos `pg*`, combo básico `pgb1–pgb4`, golpes `pg01–pg50`, pesos da IA, `G.PORTOES_SUBS`.
- Integração: `combat.js` (som, cor, FX de acerto, esquiva), `ai.js` (`aiHook`, `aiW`, `deckFor`, pressão colada), `ui.js` (recomendados, abas, prévia, trava de portão nos slots, HUD dos 8 portões e Chama), `coop.js` (embalo entre fases), `index.html` (abas e CSS).
- Blender: `portoes-anime.blend` no scratchpad da sessão (coleções `PT2_*`). O exportador (`pg_encode`) grava `malhas_novas.json` e `merge-malhas.js` junta no `js/portoes-malhas.js`.
- Plano/design: `docs/superpowers/specs/2026-12-17-dobra-portoes.md`.

## Sistema dos portões
- O embalo (`_pgT`, segundos de luta) abre os portões sozinho em 0, 3, 9, 16, 24, 33, 43, 55 s (até o 7º). O 8º só abre com Yagai (pg50).
- Por portão: mais dano, menos dano recebido, mais velocidade, tempo e recarga; chi por segundo; dreno de vida a partir do 4º (0,4 / 0,7 / 1,1 / 1,6 por s; 8 no 8º); armadura parcial a partir do 4º.
- Derrubado perde 3 s de embalo; aparado perde 2 s. Pesos nas pernas (`pg28` solta). Chama da Juventude (100 = embalo extra, vida e força).
- 8º portão: 3 s de poder máximo e depois Esgotamento (7 s fraco e lento, portões fechados).
- Campanha: o dreno é ×0,6 e o embalo passa para a fase seguinte pela metade (até o 5º portão).

## Categorias (abas do livro)
`G.PORTOES_SUBS`: portoes ⛩, chutes 🦵, socos 👊, lotus 🪷, treino 🏋, juventude 🔥, suiken 🍶, armas 🥢, supremos 🐉.

## Golpes
| id | nome | aba | tipo | chi | portão |
|---|---|---|---|---|---|
| pg01 | Kaimon! · Abrir o Próximo Portão | portoes | def | 10 | - |
| pg02 | Respiro Profundo · Fechar os Portões | portoes | def | 4 | - |
| pg03 | Kyūmon · Fôlego do Descanso | portoes | def | 0 | 2 |
| pg04 | Shōmon · Corpo Que Não Cai | portoes | def | 12 | 4 |
| pg05 | Tomon · Rompante do Limite | portoes | mob | 10 | 5 |
| pg06 | Keimon · Olhos da Visão | portoes | ctl | 14 | 6 |
| pg07 | Konoha Senpū · Redemoinho da Folha | chutes | atk | 6 | - |
| pg08 | Konoha Daisenpū · Grande Redemoinho | chutes | atk | 11 | - |
| pg09 | Konoha Reppū · Rasteira da Folha | chutes | atk | 5 | - |
| pg10 | Konoha Shōfū · Ascensão da Folha | chutes | atk | 7 | - |
| pg11 | Konoha Gōriki Senpū · Redemoinho da Força | chutes | atk | 10 | 1 |
| pg12 | Konoha Kongōriki Senpū · Redemoinho Diamante | chutes | atk | 14 | 3 |
| pg13 | Dynamic Entry · Entrada Dinâmica | chutes | atk | 8 | - |
| pg14 | Konoha Dai Senkō · Grande Lampejo da Folha | chutes | atk | 10 | - |
| pg15 | Tsūtenkyaku · Pé do Céu Doloroso | chutes | atk | 16 | 6 |
| pg16 | Soco Honesto da Folha | socos | atk | 4 | - |
| pg17 | Konoha Rendan · Rajada da Folha | socos | atk | 10 | - |
| pg18 | Uraken · Revés Giratório | socos | atk | 6 | - |
| pg19 | Sekizō · Elefante da Tarde | socos | atk | 18 | 7 |
| pg20 | Shōken · Soco de Vento Comprimido | socos | atk | 9 | 4 |
| pg21 | Hijiuchi · Cotovelada Quebra-Guarda | socos | atk | 7 | - |
| pg22 | Kage Buyō · Sombra da Folha Dançante | lotus | mob | 6 | - |
| pg23 | Omote Renge · Lótus Primária | lotus | atk | 16 | 1 |
| pg24 | Jōkū Gōriki Senpū · Redemoinho Aéreo | lotus | atk | 9 | - |
| pg25 | Konoha Tsumuji · Pião Antiaéreo | lotus | atk | 8 | - |
| pg26 | Laço das Faixas | lotus | ctl | 7 | - |
| pg27 | Queda Giratória da Folha | lotus | atk | 9 | - |
| pg28 | Soltar os Pesos | treino | mob | 0 | - |
| pg29 | Arremesso do Peso | treino | atk | 8 | - |
| pg30 | Mil Flexões · Treino Relâmpago | treino | def | 6 | - |
| pg31 | Corrida de Bananeira | treino | mob | 7 | - |
| pg32 | Contragolpe da Folha | treino | def | 5 | - |
| pg33 | Nice Guy · Sorriso Brilhante | juventude | def | 4 | - |
| pg34 | Desafio Eterno · Rival! | juventude | ctl | 8 | - |
| pg35 | Promessa Ardente | juventude | def | 8 | - |
| pg36 | Explosão da Juventude | juventude | atk | 8 | - |
| pg37 | Pôr do Sol da Juventude | juventude | ctl | 12 | - |
| pg38 | Kiai · Grito da Juventude | juventude | ctl | 6 | - |
| pg39 | Suiken · Postura do Punho Bêbado | suiken | def | 10 | - |
| pg40 | Suiken · Cambalhota Embriagada | suiken | atk | 8 | - |
| pg41 | Suiken · Cabeçada Tropeçada | suiken | atk | 6 | - |
| pg42 | Nunchaku · Dança do Dragão Gêmeo | armas | atk | 10 | - |
| pg43 | Nunchaku · Bumerangue | armas | atk | 8 | - |
| pg44 | Ura Renge · Lótus Oculta | supremos | sup | 50 | 5 |
| pg45 | Asa Kujaku · Pavão da Manhã | supremos | sup | 55 | 6 |
| pg46 | Hirudora · Tigre do Meio-Dia | supremos | sup | 65 | 7 |
| pg47 | Kuukihou · Canhão de Ar | supremos | sup | 60 | 7 |
| pg48 | Asa Gorira · Gorila da Manhã | supremos | sup | 55 | 6 |
| pg49 | Konoha Ryuujin · Deus Dragão da Folha | supremos | sup | 60 | 6 |
| pg50 | Yagai · Noite da Fera | supremos | sup | 85 | 7 |

## Supremos (cenas)
- Dano, alcance e tempos ficam no `ev` de `portoes-golpes.js`. `G.PORTOES_SUP[id]` só acrescenta cena: `add` (eventos `pgs*`), `patch` (troca o visual de um evento, por exemplo a malha do `pgShot`) e `a` (coreografia, se quiser trocar).
- Ura Renge: imagens residuais e golpes ricocheteando em volta do alvo no ar; pétalas de lótus abrem só quando ele crava no chão.
- Asa Kujaku: leque de pavão com cerca de 26 rastros de punho em chamas, de dentro para fora.
- Hirudora: domo de pressão no punho, cabeça de tigre de ar branco-azulada que avança abrindo a boca e explode num domo no fim.
- Kuukihou: punho de ar quase invisível com anéis de choque, cada um maior.
- Asa Gorira: gorila de ar verde translúcido ergue os punhos e esmaga junto com a queda.
- Konoha Ryuujin: tornado verde de folhas e um dragão de vento espiralando no alvo.
- Yagai: vapor de sangue, aura vermelha, câmera lenta, dragão oriental vermelho rodeando, túnel vermelho que curva o espaço no chute, domo e cratera; no fim chama `G.Portoes.yagaiSpent` (Esgotamento).

## Balanceamento (IA contra IA, dificuldade 1)
- Base: DMG 1,25, DEF 0,85, SPD 6,9, TEMPO 0,96, CDMULT 1,35. O custo de abrir um portão (pg01) é 12 de vida.
- 48 lutas contra rubber, arqueiro, papel, umbra, web, fire, earth e water: cerca de 49% de vitórias. Fogo, como referência, ganhou cerca de 56%.
- Campanha solo (capítulo 1): avança no mesmo ritmo do Fogo (fase 0 limpa entre 71 e 89 s). Numa das três rodadas perdeu uma vida.

## Cuidados
- `portoes-supremos.js` carrega ANTES de `portoes-golpes.js`, porque a junção do `G.PORTOES_SUP` acontece na montagem do MOVELIST.
- As malhas do Blender são compartilhadas (`geometry.userData.keep`). Os materiais são de cada instância e são descartados no `cleanup` (`userData.mats`).
- `rimMat` usa mistura aditiva, com `opacity` mapeada para `uOp`. Para domos grandes, use `V.dome` (FrontSide), senão a câmera dentro estoura de branco.
- Abrir 7 portões de uma vez (só em teste) empilha muito vapor na frente da câmera.

## Manete nos menus e método de controle (2026-12-18)
- `js/pad-menu.js` (carrega depois de `ui`): foco com direcional/analógico em todas as telas, A confirma, B volta, LB/RB trocam categoria, dificuldade ou oponente, Start luta/continua.
- `UI.ctlView` = `'kb'` ou `'pad'` (localStorage `fe3d_ctl`): botão `#ctlMode` no alto das telas, `#dkCtl` no deck e SELECT na manete. Em `'kb'` a manete é ignorada na luta de 1 jogador. Com 2 jogadores no mesmo PC a manete é sempre do Jogador 2.
- Relógio: SELECT na luta destransforma.
- `pgLeap` + `pgDrop`: a queda completa a distância até o alvo, limitada ao `max` do salto.