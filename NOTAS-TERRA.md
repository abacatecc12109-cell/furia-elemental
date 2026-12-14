# Melhorias da dobra de Terra (loop)

## Ciclo 1 — modelagem das rochas
- `fx.js` `FX.rockGeo`: cada rocha é esticada/achatada de um jeito (sx/sz aleatórios) e tem cor por vértice: fendas escuras, quinas claras, faixas de sedimento.
- Novo `FX.rockMatV` (vertexColors); `FX.mkRock` usa ele. `FX.rockMat` continua igual (cilindros/detritos sem atributo de cor).
- Backup: `backup_terra/fx.ciclo1.js`.

## Próxima ideia
- Animação do Punho de Rocha (e01): antecipação maior (agachar e puxar o braço antes de arrancar a rocha) e rocha subindo do chão com rachadura + poeira antes do arremesso.

## Ciclo 2 — pedras com mais polígonos (pedido do usuário)
- `fx.js`: ruído 3D (`FX.noise`, `FX.fbm`) + `buildRock`: forma por ruído, 2-4 lascas planas, base achatada, cor escura nas fendas.
- Cache: 8 variantes por detalhe, geradas 1 vez; cada pedra é cópia escalada/girada (nada é gerado no meio da luta).
- `FX.rockDetail(size)`: pedra grande 500 tri, média 320, pequena 80; no modo leve (sem placa de vídeo) 2 níveis a menos (grande = 180 tri, antes 80).
- Backups: `backup_terra/fx.antes-poligonos.js`, `arch-earth.antes-poligonos.js`.

## Próxima ideia
- Passo 5 do plano: em arch-earth.js trocar Icosahedron/Box crus por FX.mkRock e dar bordas lascadas a muros e colunas (Box com segmentos + ruído).

## Ciclo 3 — colunas e muros esculpidos
- `fx.js`: `FX.chisel(geo, amt)` — ruído fbm nos vértices (soldados por posição) + cor nas fendas.
- `arch-earth.js`: `G.spawnPillar` (colunas, não-espinho) = cilindro 12x5 segmentos esculpido (8x3 no modo leve); `A.wall` = caixa 8x6x2 esculpida (4x3x2 no leve). Ambos com `FX.rockMatV`.
- Testado: sem erros no console.

## Próxima ideia
- Espinhos (`p.spike`, cone) e projéteis-disco/estaca (linhas 68/72/183 de arch-earth.js) também esculpidos; depois animação do Punho de Rocha (e01).

## Ciclo 4 — espinhos, discos e estacas esculpidos
- `arch-earth.js`: `discMesh` (cilindro 16 lados), `spearMesh` (cone 10x5) e espinhos de `spawnPillar` (cone 10x6) agora passam por `FX.chisel` + `FX.rockMatV`; menos segmentos no modo leve. Backup: `backup_terra/arch-earth.ciclo4.js`. Sem erros.

## Próxima ideia
- Animação do Punho de Rocha (e01): antecipação (agachar/puxar o braço) e a rocha sair do chão com rachadura + poeira antes do arremesso.

## Ciclo — Guardiã, ressecamento, Logia, Tempestade e Poeira
- Guardiã das Dunas (e75) redesenhada: toucado listrado (nemes), delineado nos olhos, diadema em faixa, colar com esmalte não metálico, braços mais grossos, brilho em pontos redondos. Ela fica deslocada para o lado para não tampar o lutador.
- Bug corrigido: o fresnel da deusa e do aço usava `-vViewPosition` (sinal invertido) e iluminava o corpo inteiro; por isso ela ficava pálida.
- `main.js` `lowOf`: materiais com `userData.noLow` (lava, aço, deusa) não viram Lambert no modo leve, porque perderiam o shader.
- Ressecamento: níveis I–III (+12/+20/+28%). Golpes com `dry` (segundos) ressecam quem acertam durante a janela do golpe (`dryWin`, padrão 3s). Na Tempestade dura 1,5x. Marcados: e54, e56, e59, e70, e72, e73, e77, e79, e80.
- `terra-areia.js` (novo): Logia `Corpo de Areia Viva` (e76), homem-areia (e77–e81), `Tempestade Desértica` (e82, clima `G.Clima`) e Poeira (e83–e88). e57/e58 foram para a aba Poeira.
- `combat.js`: ganchos `G.sandLogiaHit` (golpe atravessa a areia) e `G.dmgMod` (clima e água ×1,6 na logia).

## Próxima ideia
- Medir FPS com a tempestade ligada em tela dividida; se cair, desligar a cortina interna e reduzir os grãos.