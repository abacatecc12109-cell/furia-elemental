# Nova dobra: OITO PORTÕES (taijutsu dos portões internos)

Pedido de 2026-12-17. Chave interna: `portoes`. Nome no menu: OITO PORTÕES. Nome curto: Portões.
Inspiração: o taijutsu de Might Guy e Rock Lee. Nada de elemento: só corpo, velocidade e os portões internos.
Branch: `portoes/oito-portoes` (saiu da main local, que já tem Sombra e Teia refeitas).

## Pedido (resumo)
- Todas as habilidades dos oito portões internos: **força, resistência, velocidade, perda de vida e aumento de dano**.
- Os portões **aumentam conforme o tempo da batalha passa**.
- **50 golpes** bons, além do aumento dos portões.
- Supremos com animação caprichada: **Yagai, Kuukihou, Asa Kujaku, Asa Gorira, Konoha Ryuujin, Hirudora, Lótus**, e outras técnicas de Guy e Lee nos golpes comuns.
- Visual: **colete verde-claro, roupa verde-escura por baixo (macacão), cabelo tigela**.
- Balanceado com o meta atual para **x1 e campanha** (coop).

## Divisão do trabalho (quem mexe em qual arquivo)
Ninguém edita arquivo de outro dono. Se precisar de algo de outro arquivo, use o contrato abaixo ou deixe um pedido na seção "Pedidos" deste documento.

| Arquivo | Dono | Conteúdo |
|---|---|---|
| `js/portoes-modelos.js` | Modelos | `G.PortoesV` (fábricas de malhas das técnicas e do visual), `G.LOOK.portoes` e `G.LOOK.portoes2` |
| `js/rig.js` | Modelos | estilo `style: 'portoes'`: colete verde-claro, macacão verde-escuro, cabelo tigela (e detalhes) |
| `js/portoes-base.js` | P&D | registro da dobra, stats, sistema dos portões, HUD dos portões, ganchos em `G.hit`/`update` |
| `js/portoes-golpes.js` | P&D | `G.BASICLIST.portoes`, `G.MOVELIST.portoes` (pg01–pg50), arquétipos `pg*` dos golpes comuns |
| `index.html`, `js/ui.js`, `js/combat.js`, `js/main.js`, `js/pad.js`, `js/ai.js`, `js/coop*.js` | P&D | integração (já existe o esqueleto: card, abas, oponente, lista de scripts, loadout provisório) |
| `js/portoes-anim.js` | Animação 1 | poses `pt*`, postura/idle/corrida do taijutsu, abertura visual dos portões no corpo, `G.PortoesFX` |
| `js/anim.js` | Animação 1 | só as entradas de postura/locomoção da chave `portoes` |
| `js/portoes-supremos.js` | Animação 2 | poses `ps*`, arquétipos `pgs*`, `G.PORTOES_SUP` com `a`/`ev` dos 7 supremos |
| `NOTAS-PORTOES.md` | P&D | notas finais no formato de `NOTAS-TEIA.md` |

Ordem de carga (já em `index.html`): `... arch-papel, portoes-modelos, portoes-base, gesture, ... moves-papel, portoes-anim, portoes-supremos, portoes-golpes, ai ...`

## Contrato
- Ids dos golpes: `pg01`…`pg50`. Combo básico: `pgb1`…`pgb3` (ou mais).
- **Supremos (ids fixos, `type: 'sup'`)** — Animação 2 escreve `G.PORTOES_SUP[id] = { a, ev }`; P&D escreve nome, custo, recarga, alcance, descrição, portão mínimo e junta com `Object.assign`:
  | id | nome | portão mínimo sugerido | arquétipo |
  |---|---|---|---|
  | pg44 | Ura Renge · Lótus Oculta | 5 | `pgsLotus` |
  | pg45 | Asa Kujaku · Pavão da Manhã | 6 | `pgsKujaku` |
  | pg46 | Hirudora · Tigre do Meio-Dia | 7 | `pgsHirudora` |
  | pg47 | Kuukihou · Canhão de Ar | 7 | `pgsKuukihou` |
  | pg48 | Asa Gorira · Gorila da Manhã | 6 | `pgsGorira` |
  | pg49 | Konoha Ryuujin · Deus Dragão da Folha | 6 | `pgsRyuujin` |
  | pg50 | Yagai · Noite da Fera | 8 | `pgsYagai` |
- Os arquétipos `pgs*` recebem nas opções os números de jogo (`dmg`, `kb`, `stun`...) com padrões razoáveis; P&D pode ajustar os números no `ev` sem mexer na animação.
- Estado dos portões no lutador (P&D define e mantém): `c._pgGate` (0–8, portões abertos agora). Leitura pública: `G.Portoes.gate(c)`. Ao abrir um portão P&D chama `G.PortoesFX.gateOpen && G.PortoesFX.gateOpen(c, n)`; ao fechar, `G.PortoesFX.gateClose && G.PortoesFX.gateClose(c)`.
- Visual por portão (Animação 1, a cada quadro, lendo `c._pgGate`): 1–2 brilho leve; 3 pele avermelhando; 4 veias; 5–6 aura verde/azul com vapor; 7 aura forte, olhos brancos, chão tremendo; 8 vapor de sangue vermelho (Yagai). Usa as malhas de `G.PortoesV` (aura, vapor, veias).
- Efeitos de movimento: P&D chama `G.PortoesFX.<nome>(c, opts)` sempre com guarda (`G.PortoesFX.x && G.PortoesFX.x(...)`). Animação 1 implementa. Lista dos nomes na seção do P&D abaixo.
- Peças presas no corpo vão em `c.rig.j.<junta>` e são removidas no `cleanup` (ver `NOTAS-TEIA.md`).
- Partículas leves: InstancedMesh ou o `G.FX` existente; respeitar `G.Q.low` (modo leve). Nada de efeito de tela cheia pesado.
- Teste: servidor já roda em http://localhost:8787 (não pare). Use **sua própria aba** do navegador embutido (`tabs_create` + `navigate`, sempre passando `tabId`); não feche abas dos outros. `node --check js/<arquivo>.js` para sintaxe.
- Não faça commit. O coordenador junta e commita no fim.

## Design dos 50 golpes e do sistema dos portões
(P&D preenche esta seção PRIMEIRO, antes de codar: tabela com id, nome, aba/`sub`, tipo, custo, recarga, alcance, portão mínimo,
poses pedidas à Animação 1 (`pt*`), efeitos `G.PortoesFX.*` pedidos e modelos `G.PortoesV.*` pedidos.)

**Status: FASE 1 FECHADA (P&D, 2026-12-17).** Os nomes abaixo (poses `pt*`, `G.PortoesFX.*`, `G.PortoesV.*`) são o contrato.
Tudo que P&D chama vai com guarda; pose `pt*` que não existir cai numa pose antiga parecida (fallback em `portoes-golpes.js`),
então nada quebra se ainda não estiver pronto.

### 1. Sistema dos portões

**Estado no lutador** (P&D mantém, todos zerados no `reset`):
`c._pgGate` (0–8, portões abertos), `c._pgT` (segundos de "embalo" acumulados), `c._pgW` (pesos nas pernas: 2 = com os dois, 0 = sem),
`c._pgFlame` (Chama da Juventude, 0–100), `c.buffs.pgExhaust` (esgotado depois do 8º portão), `c.buffs.pgLaunch` (no ALVO: "lançado", janela da Lótus).
Leitura: `G.Portoes.gate(c)`, `G.Portoes.flame(c)`, `G.Portoes.weights(c)`, `G.Portoes.exhausted(c)`.

**Como os portões abrem**
- **Com o tempo de luta** (automático): o embalo `_pgT` sobe 1/s enquanto `G.fightLive` e o lutador não está morto. Com os pesos nas pernas sobe **15% mais rápido** (o treino pesado acelera).
  Limiares: 1º 4s · 2º 12s · 3º 21s · 4º 31s · 5º 42s · 6º 54s · 7º 68s. **O 8º nunca abre sozinho** (só o Yagai).
- **Forçar** (golpe pg01 *Kaimon!*): abre o próximo portão na hora (até o 7º) e pula o embalo para o limiar dele; custa vida.
- **Fechar** (golpe pg02 *Respiro Profundo*): fecha todos, zera o embalo e devolve vida/chi proporcional aos portões fechados (tem que subir de novo).
- **Chama da Juventude cheia**: +6s de embalo (pode abrir o próximo portão).
- **Contrajogo do oponente**: derrubar o usuário (knockdown) tira 3s de embalo; dar parry nele tira 2s. Nunca abaixo do limiar do portão atual
  (atrasa o próximo portão, não fecha o atual → sem piscar o visual). Pressão constante = portões mais lentos.
- **Campanha (coop)**: o embalo só corre com `G.fightLive` (entre fases o relógio para). Ao começar a fase seguinte, o lutador mantém **metade** do embalo
  (no máximo o do 5º portão); fases novas do zero (`start(false)`) zeram. A drenagem na campanha é **×0,6**.
- Não há tecla nova: forçar/fechar são golpes do deck (a escolha de levar ou não pg01/pg02 nas 8 vagas faz parte do deck).

**Bônus por portão** (valores totais com N portões abertos; aplicados por P&D):

| N | portão | abre aos | dano causado | dano recebido | andar | animação (`tempo`) | recarga | chi/s extra | drena vida/s | pele de aço* |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | — | — | ×1,00 | ×1,00 | ×1,00 | ×1,00 | ×1,00 | 0 | 0 | — |
| 1 | Abertura (Kaimon) | 4s | ×1,04 | ×0,98 | ×1,03 | ×1,02 | ×1,03 | 0 | 0 | — |
| 2 | Descanso (Kyūmon) | 12s | ×1,08 | ×0,96 | ×1,06 | ×1,04 | ×1,06 | +1,5 | 0 | — |
| 3 | Vida (Seimon) | 21s | ×1,12 | ×0,94 | ×1,09 | ×1,06 | ×1,09 | +1,5 | 0,8 | — |
| 4 | Dor (Shōmon) | 31s | ×1,17 | ×0,91 | ×1,12 | ×1,09 | ×1,12 | +1,5 | 1,5 | < 10 |
| 5 | Limite (Tomon) | 42s | ×1,22 | ×0,88 | ×1,16 | ×1,12 | ×1,16 | +2 | 2,4 | < 14 |
| 6 | Visão (Keimon) | 54s | ×1,28 | ×0,85 | ×1,20 | ×1,15 | ×1,20 | +2 | 3,5 | < 18 |
| 7 | Maravilha (Kyōmon) | 68s | ×1,35 | ×0,82 | ×1,25 | ×1,19 | ×1,25 | +2,5 | 5,0 | < 22 |
| 8 | Morte (Shimon) | só Yagai | ×1,55 | ×0,70 | ×1,35 | ×1,26 | ×1,40 | +4 | 10 | < 35 |

\*Pele de aço: golpes que não são `heavy` com dano menor que o valor não atordoam (atordoamento ≤ 0,12s e empurrão ×0,4).
- **Drenagem nunca mata**: para em 12% da vida máxima (portões 3–7) e em 5% no 8º. Abaixo disso o corpo "segura" (os bônus continuam).
- **Base da dobra** (fraca no começo, forte no fim): `DMG 0,92`, `DEF 1,06`, `SPD 6,9`, `TEMPO 0,96`, `CDMULT 1,35`, `GAP 0,5`, esquiva 16.
- **8º portão / Yagai**: o Yagai (pg50) exige 7 portões; ao lançar, abre o 8º (`gateOpen(c, 8)`). O 8º fica aberto durante o golpe + 3s,
  drenando 10/s (piso 5%). Depois vem o **Esgotamento** (7s, `buffs.pgExhaust`): portões fechados e embalo zerado, andar ×0,6, animação ×0,85,
  dano ×0,8, dano recebido ×1,15, sem regenerar chi. Não tira vida direto (não mata injustamente), mas é a grande janela de punição do oponente.
  Yagai uma vez por rodada (recarga 999).

### 2. Mecânicas extras

- **Pesos nas pernas** (`_pgW`): começa a rodada com os dois. Com pesos: andar ×0,92, animação ×0,97, dano recebido ×0,96, embalo +15%.
  Sem pesos: andar ×1,10, animação ×1,04, esquiva ×1,12 (mais longe). pg28 solta os dois (cratera); pg29 arremessa um (projétil pesado).
  Cada peso tirado conta metade do efeito. Não voltam até a próxima rodada.
- **Chama da Juventude** (`_pgFlame` 0–100): +0,12×dano causado, +0,15×dano recebido, +20 por parry dado, golpes da aba Juventude enchem.
  Ao chegar a 100: "CHAMA DA JUVENTUDE!" → +6s de embalo, cura 40, 4s de `power` +10%, volta a 0 (`G.PortoesFX.flame(c, {t: 4})`).
  pg36 gasta a Chama antes disso (dano cresce com ela).
- **Lançado** (`buffs.pgLaunch` no alvo, 1,6s): posto pelos lançadores (pg10 Shōfū, pg25 Tsumuji, pg09 Reppū no chão não). Kage Buyō (pg22) e Lótus (pg23, sup pg44)
  ficam completos só contra alvo lançado; sem isso saem numa versão fraca (chute que lança) → o jogador aprende "lança → persegue → Lótus".
- **Punho Bêbado** (`buffs.pgDrunk`): 40% de chance de esquivar sozinho de golpes corpo a corpo (até 4m) com contra-cotovelada; golpes da aba Suiken +40%.
- **Dynamic Entry**: a voadora pega quem está no meio de uma dobra com +60% e atordoamento longo (pune quem lança de longe).
- **Rivalidade** (pg34): placar de dano por 10s; vencer o desafio dá embalo/chi/Chama, perder custa chi.
- **Contra-golpes**: pg32 (guarda de 0,5s que anula e responde) e Suiken.
- **Golpes bloqueados por portão**: com menos portões que o mínimo o golpe não sai ("PORTÃO N FECHADO"), o botão fica apagado com 🔒N e a IA não escolhe.

### 3. Tabela dos 50 golpes

`G.PORTOES_SUBS = { portoes: 'Portões', chutes: 'Chutes da Folha', socos: 'Punhos', lotus: 'Lótus e Aéreos', treino: 'Pesos e Treino', juventude: 'Juventude', suiken: 'Punho Bêbado', armas: 'Nunchaku', supremos: 'Supremos' }`
Ícones: portoes ⛩ · chutes 🦵 · socos 👊 · lotus 🪷 · treino 🏋 · juventude 🔥 · suiken 🍶 · armas 🥢 · supremos 🐉.
Custo = chi. Recarga = base (o jogo multiplica por `CDMULT` 1,35). Dano = antes dos multiplicadores. "P" = portão mínimo.

| id | nome | sub | tipo | custo | rec. | alcance | P | o que faz | poses (Anim 1) | FX / malhas |
|---|---|---|---|---|---|---|---|---|---|---|
| pg01 | Kaimon! · Abrir o Próximo Portão | portoes | def | 10 | 5 | 0–40 | – | abre o próximo portão (até o 7º), custa 25 de vida, onda de chi empurra quem está a 2,5m (8) | ptGateCross, ptGateRoar | gateBurst(c,{n,r:2.5}) |
| pg02 | Respiro Profundo · Fechar os Portões | portoes | def | 4 | 12 | 0–40 | – | fecha todos: +15 vida e +5 chi por portão, zera o embalo | ptBreath | gateClose (automático), breath(c,{}) |
| pg03 | Kyūmon · Fôlego do Descanso | portoes | def | 0 | 14 | 0–40 | 2 | +40 chi e +35 vida na hora | ptMeditate | gateBurst(c,{n:2,r:1.2,soft:true}) |
| pg04 | Shōmon · Corpo Que Não Cai | portoes | def | 12 | 14 | 0–40 | 4 | 4s de super-armadura (armor 0,25, não é interrompido); custa 25 de vida | ptIron | ironBody(c,{t:4}) |
| pg05 | Tomon · Rompante do Limite | portoes | mob | 10 | 6 | 2–12 | 5 | atravessa o alvo como um borrão (invencível) e bate 3 vezes (3×10) | ptBlurRun, ptPunchR | afterimage(c,{n:6,life:0.4}) |
| pg06 | Keimon · Olhos da Visão | portoes | ctl | 14 | 12 | 0–12 | 6 | o alvo fica lento 2,5s e você ganha `speed` ×1,3 por 3s | ptVision | vision(c,{t:3}) |
| pg07 | Konoha Senpū · Redemoinho da Folha | chutes | atk | 6 | 2.5 | 0–3.5 | – | chute giratório alto e baixo, pega 360° (10 + 12) | ptSenpuHigh, ptSenpuLow | leafSwirl(c,{r:2.4}), kickTrail(c,{foot:'R'}) |
| pg08 | Konoha Daisenpū · Grande Redemoinho | chutes | atk | 11 | 5 | 0–4 | – | 4 giros subindo, o último arremessa (3×9 + 18) | ptSenpuHigh, ptSenpuLow | leafSwirl(c,{r:3.2,n:2}) |
| pg09 | Konoha Reppū · Rasteira da Folha | chutes | atk | 5 | 2.5 | 0–3 | – | rasteira por baixo da guarda (não dá para bloquear), derruba leve (14) | ptSenpuLow | leafSwirl(c,{r:1.8,low:true}) |
| pg10 | Konoha Shōfū · Ascensão da Folha | chutes | atk | 7 | 3.5 | 0–3 | – | chute vertical que LANÇA (marca `pgLaunch`) (15) | ptShofu | kickTrail(c,{foot:'R',up:true}) |
| pg11 | Konoha Gōriki Senpū · Redemoinho da Força | chutes | atk | 10 | 4 | 0–3.5 | 1 | chute giratório pesado que arremessa longe (24) | ptGorikiWind, ptGorikiKick | leafSwirl, impact(pos,{r:1.5}) |
| pg12 | Konoha Kongōriki Senpū · Redemoinho Diamante | chutes | atk | 14 | 7 | 0–4 | 3 | redemoinho de força diamante: quebra a guarda (32, pesado) | ptGorikiWind, ptGorikiKick | leafSwirl(c,{r:3}), impact(pos,{r:2,big:true}) |
| pg13 | Dynamic Entry · Entrada Dinâmica | chutes | atk | 8 | 5 | 4–16 | – | voadora de longe; +60% e atordoa 0,9s quem está no meio de uma dobra (18) | ptDynEntry | dynEntry(c,{}) , afterimage |
| pg14 | Konoha Dai Senkō · Grande Lampejo da Folha | chutes | atk | 10 | 5 | 0–10 | – | salta alto e mergulha com o calcanhar no alvo, área 2m (26) | ptDaiSenkoUp, ptDaiSenkoDown | crater(pos,{r:2}) |
| pg15 | Tsūtenkyaku · Pé do Céu Doloroso | chutes | atk | 16 | 8 | 0–8 | 6 | calcanhar em queda de meteoro, área 3m, quebra guarda (44, pesado) | ptHeelUp, ptHeelDrop | crater(pos,{r:3,big:true}), impact |
| pg16 | Soco Honesto da Folha | socos | atk | 4 | 1.8 | 0–3 | – | soco reto rapidíssimo que dá para soltar andando (16) | ptPunchR | impact(pos,{r:0.6}) |
| pg17 | Konoha Rendan · Rajada da Folha | socos | atk | 10 | 4.5 | 0–3 | – | 8 socos em sequência avançando, o último empurra (8×5 + 12) | ptPunchL, ptPunchR | afterimage(c,{n:3}) |
| pg18 | Uraken · Revés Giratório | socos | atk | 6 | 3 | 0–3 | – | revés girando 360°: pega quem flanqueia, atordoa 0,6s (17) | ptBackfist | kickTrail(c,{foot:'handR'}) |
| pg19 | Sekizō · Elefante da Tarde | socos | atk | 18 | 9 | 0–16 | 7 | 5 socos de ar comprimido em linha (4×13 + 22 pesado) | ptElephantLoad, ptElephantPunch | airPunch(from,dir,{len:14,r:1.2}) / V.airBullet |
| pg20 | Shōken · Soco de Vento Comprimido | socos | atk | 9 | 4 | 0–9 | 4 | soco que solta uma bolha de ar (projétil curto) (22) | ptPunchR | airPunch(from,dir,{len:8,r:0.7}) |
| pg21 | Hijiuchi · Cotovelada Quebra-Guarda | socos | atk | 7 | 3.5 | 0–2.5 | – | cotovelada curta: quem bloqueia fica atordoado 0,8s (18) | ptElbow | impact(pos,{r:0.9}) |
| pg22 | Kage Buyō · Sombra da Folha Dançante | lotus | mob | 6 | 3.5 | 0–8 | – | alvo lançado: salta e gruda nas costas dele no ar (prolonga `pgLaunch`); sem alvo lançado: salto com chute que lança fraco (10) | ptShadowLeaf | afterimage, leafSwirl(c,{r:1}) |
| pg23 | Omote Renge · Lótus Primária | lotus | atk | 16 | 7 | 0–4 | 1 | alvo lançado: enrola nas faixas, gira e crava de cabeça no chão (48 pesado); sem: chute que lança (14) | ptBandageCast, ptLotusGrab, ptLotusSpin | bandage(c,tgt,{t:0.6}), lotusSpin(c,tgt,{t:0.8}), crater / V.bandage |
| pg24 | Jōkū Gōriki Senpū · Redemoinho Aéreo | lotus | atk | 9 | 4 | 0–5 | – | salta girando 3 chutes; +40% em alvo no ar (3×10) | ptAirKick, ptSenpuHigh | leafSwirl(c,{r:2,air:true}) |
| pg25 | Konoha Tsumuji · Pião Antiaéreo | lotus | atk | 8 | 3.5 | 0–3.5 | – | sobe girando, +50% em quem está no ar, lança (2×9) | ptSenpuHigh | leafSwirl |
| pg26 | Laço das Faixas | lotus | ctl | 7 | 5 | 2–8 | – | faixas do braço puxam o alvo colado (preso 0,6s); no ar ele continua lançado (8) | ptBandageCast | bandage(c,tgt,{t:0.5}) / V.bandage |
| pg27 | Queda Giratória da Folha | lotus | atk | 9 | 4 | 0–6 | – | mergulho com joelho que crava o alvo no chão; ×1,4 em alvo no ar ou caído (22) | ptKneeDrop | crater(pos,{r:1.5}) |
| pg28 | Soltar os Pesos | treino | mob | 0 | 6 | 0–40 | – | larga os pesos (cratera, 20 em quem estiver a 2,5m) e fica leve; sem pesos: 4s de `speed` ×1,3 | ptWeightsDrop | weightDrop(c,{}), crater / V.weight |
| pg29 | Arremesso do Peso | treino | atk | 8 | 5 | 3–14 | – | arremessa um peso (projétil pesado 30, deixa lento); sem pesos: pedra de treino (18) | ptWeightThrow | V.weight, V.rock, crater |
| pg30 | Mil Flexões · Treino Relâmpago | treino | def | 6 | 10 | 0–40 | – | flexões absurdas por 0,9s: +30 Chama e +6s de embalo (vulnerável) | ptPushup | flame(c,{t:0.9,small:true}) |
| pg31 | Corrida de Bananeira | treino | mob | 7 | 4 | 0–10 | – | corre plantando bananeira até o alvo e chuta (3×8) | ptHandstand | afterimage |
| pg32 | Contragolpe da Folha | treino | def | 5 | 5 | 0–40 | – | 0,5s de guarda: golpe físico recebido é anulado e respondido com chute (28) | ptCounterGuard, ptSenpuHigh | impact |
| pg33 | Nice Guy · Sorriso Brilhante | juventude | def | 4 | 10 | 0–40 | – | joinha e dente brilhando: cura 30, +35 Chama, 3s de +10% dano, drenagem pausada 3s | ptNiceGuy | niceGuy(c) |
| pg34 | Desafio Eterno · Rival! | juventude | ctl | 8 | 16 | 0–20 | – | 10s de desafio: quem bater mais vence. Vitória: +8s embalo, +30 chi, +40 Chama. Derrota: −30 chi | ptPointRival | rival(c,tgt,{t:10}) |
| pg35 | Promessa Ardente | juventude | def | 8 | 14 | 0–40 | – | 6s: pele de aço do 5º portão (mesmo fechado) e cada golpe recebido dá +15 Chama | ptCry | flame(c,{t:6,small:true}) |
| pg36 | Explosão da Juventude | juventude | atk | 8 | 6 | 0–5 | – | gasta toda a Chama: explosão verde em volta, 15 + 0,45×Chama (raio 3,5) | ptKiai | flame(c,{t:0.6}), gateBurst(c,{r:3.5}) |
| pg37 | Pôr do Sol da Juventude | juventude | ctl | 12 | 14 | 0–6 | – | miragem de pôr do sol: quem estiver olhando a até 6m fica parado 1,2s | ptSunset | sunset(c,{t:1.5}) / V.sunset |
| pg38 | Kiai · Grito da Juventude | juventude | ctl | 6 | 6 | 0–3.5 | – | grito que empurra e interrompe quem está perto (atordoa 0,6s, 8), +15 Chama | ptKiai | kiai(c,{r:3.5}) |
| pg39 | Suiken · Postura do Punho Bêbado | suiken | def | 10 | 15 | 0–40 | – | 6s: 40% de esquivar sozinho golpes de perto com contra-cotovelada; golpes Suiken +40% | ptDrunkSway | drunk(c,{t:6}) |
| pg40 | Suiken · Cambalhota Embriagada | suiken | atk | 8 | 4 | 0–5 | – | rola cambaleando (invencível no início) e bate 3 vezes de ângulos tortos (3×9) | ptDrunkSway, ptDrunkRoll | — |
| pg41 | Suiken · Cabeçada Tropeçada | suiken | atk | 6 | 3.5 | 0–3 | – | tropeça para a frente e dá cabeçada que atordoa 0,7s (20) | ptDrunkHead | impact |
| pg42 | Nunchaku · Dança do Dragão Gêmeo | armas | atk | 10 | 4.5 | 0–3.5 | – | gira o nunchaku: 6 batidas em arco (5×6 + 14) | ptNunSpin, ptNunStrike | nunchaku(c,{t:1,mode:'spin'}) / V.nunchaku |
| pg43 | Nunchaku · Bumerangue | armas | atk | 8 | 4 | 3–12 | – | arremessa o nunchaku girando, ele vai e volta (14 + 10) | ptNunThrow | V.nunchaku |
| pg44 | Ura Renge · Lótus Oculta | supremos | sup | 50 | 18 | 0–4 | 5 | (Anim 2) lança, persegue e bate no ar; +25% em alvo lançado. dano total 58 | (ps*) | pgsLotus |
| pg45 | Asa Kujaku · Pavão da Manhã | supremos | sup | 55 | 20 | 0–7 | 6 | (Anim 2) chuva de socos em chamas em leque. dano total 62 | (ps*) | pgsKujaku |
| pg46 | Hirudora · Tigre do Meio-Dia | supremos | sup | 65 | 24 | 0–18 | 7 | (Anim 2) tigre de ar comprimido em linha. 66 | (ps*) | pgsHirudora |
| pg47 | Kuukihou · Canhão de Ar | supremos | sup | 60 | 22 | 0–20 | 7 | (Anim 2) canhão de ar de longe. 58 | (ps*) | pgsKuukihou |
| pg48 | Asa Gorira · Gorila da Manhã | supremos | sup | 55 | 20 | 0–8 | 6 | (Anim 2) socos de gorila em martelo, área. 60 | (ps*) | pgsGorira |
| pg49 | Konoha Ryuujin · Deus Dragão da Folha | supremos | sup | 60 | 22 | 0–14 | 6 | (Anim 2) dragão de chi que sobe e engole. 62 | (ps*) | pgsRyuujin |
| pg50 | Yagai · Noite da Fera | supremos | sup | 85 | 999 | 0–22 | 7 (abre o 8º) | (Anim 2) investida do 8º portão; depois, Esgotamento. 150 (×1,55 do 8º) | (ps*) | pgsYagai |

**Números dos supremos para a Animação 2** (P&D pode ajustar no `ev` depois): dano total acima, `kb`/`up` à vontade da animação,
`heavy: true` no golpe final, todos `sa: true`. Por favor exponha `dmg` nas opções do arquétipo e **passe todo dano por `G.hit`** (P&D aplica os bônus dos portões lá).
Use `G.Portoes.launch(tgt, t)` se quiser marcar o alvo como lançado. O Yagai: P&D abre o 8º portão no `cast`, antes do primeiro `ev`; ao fim do golpe P&D cuida do Esgotamento.

### 4. Combo básico (pgb1–pgb4)
| id | nome | dano | detalhe | poses |
|---|---|---|---|---|
| pgb1 | Jab da Folha | 11 | soco curto | ptPunchL |
| pgb2 | Direto | 12 | soco reto | ptPunchR |
| pgb3 | Chute Baixo Giratório | 14 | pega por baixo | ptSenpuLow |
| pgb4 | Chute Alto da Folha | 18 | empurra (kb 8) | ptSenpuHigh |

### 5. Listas consolidadas

**Para a Animação 1 — poses `pt*`** (todas são poses estáticas para `G.POSE`; o golpe monta a sequência):
`ptStance` (postura da Folha: mão esquerda nas costas, direita estendida aberta), `ptGateCross` (braços cruzados à frente, agachado concentrando),
`ptGateRoar` (abre os braços, peito para frente, grito), `ptBreath` (inspira fundo, mãos descendo à frente do ventre), `ptMeditate` (punho fechado no peito, olhos fechados),
`ptIron` (base larga, braços em guarda alta, músculos tensos), `ptBlurRun` (corrida ninja inclinada, braços para trás), `ptVision` (mão aberta na frente do rosto, olhar entre os dedos),
`ptSenpuHigh` (chute giratório alto, perna direita na altura da cabeça), `ptSenpuLow` (agachado, perna esticada varrendo o chão), `ptShofu` (chute vertical, perna acima da cabeça, tronco para trás),
`ptGorikiWind` (tronco torcido carregando o giro), `ptGorikiKick` (chute giratório pesado na altura do peito), `ptDynEntry` (voadora: direita esticada, esquerda dobrada, braços para trás),
`ptDaiSenkoUp` (salto encolhido no alto), `ptDaiSenkoDown` (mergulho com o calcanhar à frente), `ptHeelUp` (perna esticada acima da cabeça, de pé), `ptHeelDrop` (calcanhar cravado no chão, agachado),
`ptPunchR`, `ptPunchL` (soco de taijutsu com o punho vertical), `ptElephantLoad` (braços cruzados nos punhos, contração), `ptElephantPunch` (soco reto com o corpo inteiro à frente),
`ptBackfist` (revés no fim do giro), `ptElbow` (cotovelada curta à frente), `ptShadowLeaf` (no ar, colado atrás, mão aberta para frente), `ptBandageCast` (braço à frente soltando as faixas),
`ptLotusGrab` (abraçando o alvo de cabeça para baixo), `ptLotusSpin` (encolhido de cabeça para baixo, girando), `ptAirKick` (chute aéreo de lado), `ptKneeDrop` (joelhada descendo, cotovelos juntos),
`ptWeightsDrop` (curvado, mãos nas canelas tirando os pesos), `ptWeightThrow` (arremesso por cima do ombro), `ptPushup` (flexão: corpo horizontal no chão, `root` baixo),
`ptHandstand` (bananeira de pernas abertas), `ptCounterGuard` (palma aberta à frente, base baixa), `ptNiceGuy` (joinha com a direita, esquerda na cintura, sorriso),
`ptPointRival` (aponta para o rival com o braço esticado), `ptCry` (punhos cerrados para cima, chorando de emoção), `ptKiai` (grito, punhos para baixo, peito aberto),
`ptSunset` (braços abertos para um abraço), `ptDrunkSway` (cambaleando, mão como se segurasse uma cabaça), `ptDrunkRoll` (rolando torto, encolhido de lado), `ptDrunkHead` (tropeço com cabeçada à frente),
`ptNunSpin` (braço direito acima girando o nunchaku), `ptNunStrike` (golpe de nunchaku à frente), `ptNunThrow` (arremesso de lado).

**Para a Animação 1 — `G.PortoesFX`** (P&D chama sempre com guarda; `pos`/`from` são `THREE.Vector3`, `dir` normalizado):
- `gateOpen(c, n)` / `gateClose(c)` (contrato) · `gateBurst(c, {n, r, soft})` explosão de chi verde ao forçar portão
- `breath(c, {})` vapor saindo ao fechar · `ironBody(c, {t})` pele em brasa (Shōmon) · `vision(c, {t})` olhos brilhando (Keimon) · `afterimage(c, {n, life})` imagens residuais
- `leafSwirl(c, {r, n, low, air})` folhas e vento girando nos pés · `kickTrail(c, {foot, up})` rastro do pé/mão (`foot`: 'R'|'L'|'handR')
- `dynEntry(c, {})` rastro da voadora + letreiro · `impact(pos, {r, big})` impacto (anel, poeira, rachado) · `crater(pos, {r, big})` cratera/queda
- `airPunch(from, dir, {len, r})` onda de ar comprimido (só visual; o acerto é de P&D) · `bandage(c, tgt, {t})` faixas da mão até o alvo · `lotusSpin(c, tgt, {t})` espiral da Lótus
- `weightDrop(c, {})` pesos caindo das canelas · `flame(c, {t, small})` aura de chama verde da Juventude · `niceGuy(c)` brilho do dente + estrela
- `rival(c, tgt, {t})` raio de rivalidade entre os olhos · `sunset(c, {t})` pôr do sol atrás · `kiai(c, {r})` onda do grito · `drunk(c, {t})` rosto vermelho/cambaleio
- `exhaust(c, {t})` vapor e corpo arriado do Esgotamento · `nunchaku(c, {t, mode})` nunchaku na mão por `t` s (`mode`: 'spin'|'strike')

**Para os Modelos — `G.PortoesV`** (fábricas que devolvem `THREE.Object3D` novos; P&D usa nos projéteis):
`weight()` peso de perna (caneleira de chumbo ~0,25m), `rock()` pedra de treino, `nunchaku()` dois bastões + corrente (origem no meio, ~0,6m),
`bandage(len)` faixa branca esticada no eixo +z de comprimento `len`, `airBullet()` anel/bolha de ar comprimido, `sunset()` disco do sol + faixas (opcional),
`leaf()` folha (para partículas) e, como já está no contrato, `aura()`, `vapor()`, `veins()`. No rig: caneleiras laranja (os pesos ficam por baixo),
bandagens nas mãos/antebraços e protetor de testa da Folha na cintura ou testa.

## Pedidos
(Qualquer agente anota aqui o que precisa de outro dono. Formato: `- [de → para] pedido`.)
- [P&D → Animação 1] as poses `pt*` e as funções `G.PortoesFX.*` da seção 5. Prioridade: ptStance, ptPunchR/L, ptSenpuHigh/Low, ptShofu, ptDynEntry, ptGateCross/Roar, gateOpen/gateClose, leafSwirl, impact, afterimage.
- [P&D → Animação 2] supremos pg44–pg50 com os danos totais da tabela; todo dano por `G.hit`; `dmg` exposto nas opções; Yagai começa já com o 8º aberto (P&D abre).
- [P&D → Modelos] `G.PortoesV.weight/rock/nunchaku/bandage/airBullet/leaf/sunset` (seção 5) e caneleiras laranja no rig.
- [Animação 2 → Modelos] malhas dos supremos em `G.PortoesV` (nomes abaixo). Cada fábrica devolve um `THREE.Group` em escala 1 (≈ tamanho final em metros indicado), olhando para **+z**, com base/origem indicada; `userData.parts` com as peças que eu animo e `userData.mats` = lista de materiais **próprios** daquela instância (eu mudo `opacity` para aparecer/sumir e descarto no fim). Geometrias compartilhadas com `geometry.userData.keep = true`. Enquanto não existirem, `portoes-supremos.js` usa versões provisórias de primitivas (mesmos nomes de peças), então dá para trocar sem mexer em mim:
  - `tiger()` cabeça de tigre de ar comprimido (≈4 m de largura, origem no centro da cabeça). parts: `jaw` (gira em x para abrir), `eyes`.
  - `gorilla()` gorila de energia/ar (≈5 m de altura, origem no chão entre os pés). parts: `armL`, `armR` (pivô no ombro, rotation.x < 0 levanta o braço para a frente/cima), `foreL`, `foreR` (pivô no cotovelo), `head`, `eyes`.
  - `peacockFeather()` uma pena de fogo (≈0,9 × 3,2 m, origem na base, cresce para +y, de frente para +z). Eu monto o leque com 11–13 delas.
  - `airCannon()` punho/coluna de ar comprimido (raio ≈1, origem no centro, viaja para +z). parts: `rings` (eu giro).
  - `dragonHead(kind)` cabeça de dragão, `kind` = `'leaf'` (folhas verdes) ou `'blood'` (vapor carmesim) (≈1,6 m de comprimento, origem na nuca, focinho para +z). parts: `jaw`, `eyes`.
  - `leaf()` folha pequena (≈0,22 m) para InstancedMesh: pode ser só a `BufferGeometry` em `userData.geo`.
  - `lotus()` flor de lótus que abre no chão (≈3 m, origem no centro, plana em y=0). parts: `petals` (array; eu giro rotation.x para abrir).
  - `bandage()` não precisa (uso um fio simples), mas se tiver textura de bandagem, `userData.map`.
- [Animação 2 → P&D] os supremos (`G.PORTOES_SUP`) já trazem `lift: [[0, 0]]` (truque para o `compileMove` tratar como golpe que move o corpo, sem mexer nas poses) e `sa: true`; o resto (nome, custo, recarga, alcance `r`, descrição, portão mínimo) é do P&D. Danos totais seguem a tabela da seção 3 (Lótus 58 com +25% em alvo `pgLaunch`, Pavão 62, Tigre 66, Canhão 58, Gorila 60, Dragão 62, Yagai 150). O Yagai só anima o esgotamento (ajoelhado, ofegante) no fim do próprio golpe; a regra (8º portão, Esgotamento) fica toda com o P&D. Se quiser um gancho no instante do impacto do Yagai, defina `G.Portoes.yagaiHit(c, alvo, res)` (chamo com guarda).

## Fechamento (um agente só, 2026-12-18)
Os papéis de Modelos, Animação 1 e Animação 2 foram juntados num agente só. Os pedidos acima foram resolvidos assim:
- **Supremos**: `portoes-supremos.js` não substitui o `ev` de jogo. `G.PORTOES_SUP[id] = { add, patch, a? }`, e `portoes-golpes.js` junta tudo na montagem: `add` são eventos `pgs*` só de cena, `patch` troca opções visuais de um evento (por exemplo, `pgShot` com `mesh: 'tiger'`). Por isso o dano continua sendo o da tabela de `portoes-golpes.js`, e o `lift` não foi necessário.
- **Modelos**: `G.PortoesV` foi implementado em `portoes-modelos.js` lendo `G.PortoesM`. Tigre, dragão oriental e rastro de punho em chamas foram refeitos no Blender como silhuetas de efeito; o material é a casca `rimMat` (borda acesa e miolo transparente, mistura aditiva). Novo: `V.dome` (domo de pressão).
- **Animação 1**: todos os `G.PortoesFX` chamados pelos golpes existem. O cabelo arrepiado do 8º portão acha a malha do cabelo pelo material `clothMats.hair` (2 malhas na cabeça).
- **Números finais** (diferem da seção 1): DMG 1,25 e DEF 0,85 de base. Portões abrem em 0/3/9/16/24/33/43/55 s. Dreno de vida por portão: 0/0/0/0/0,4/0,7/1,1/1,6/8 por s. pg01 custa 12 de vida. `pgStrike` tem avanço curto, as investidas perseguem o alvo e as quedas miram nele. A IA dos portões pressiona colada (1,2–2,6 m) e foge quando está esgotada.
- **Balanceamento medido**: cerca de 49% de vitórias em 48 lutas IA contra IA (8 dobras do meta); o Fogo, como referência, fez cerca de 56%. A campanha avança no mesmo ritmo das outras dobras. Detalhes em `NOTAS-PORTOES.md`.
