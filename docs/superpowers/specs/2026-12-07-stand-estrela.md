# Novo lutador: STAND "Estrela" (inspirado no Star Platinum de JoJo)

Pedido do usuário (2026-12-07). É um STAND, não uma dobra: pode funcionar diferente dos outros elementos, mas equilibrado e forte o bastante.

## Regras do usuário
- Chave interna sugerida: `star`. Nome no menu: ESTRELA (stand). 50 golpes, como os outros.
- Curto alcance no geral, compensado por poderes especiais.
- Stand semi-transparente (rig próprio com `setFade` ~0.5, pele violeta-azulada, cabelo escuro comprido, cachecol vermelho, braceletes dourados), aparece atrás/ao lado do usuário e some depois.
- TODO soco do stand fala "CHOSEN" (obrigatório): texto "CHOSEN!" flutuante em cada soco + voz (speechSynthesis; na rajada, falar "chosen chosen chosen..." rápido) + um "blip" de voz sintetizado por soco caso a fala atrase.

## Poderes pedidos
1. Parada do tempo (suprema): som próprio (subida invertida, estrondo, sino agudo, tique-taque do relógio durante a parada, som de volta). Visual: tela fica roxa, esfera/onda se expande e ENCOLHE rápido, em câmera lenta; mundo fica roxo/dessaturado enquanto parado. Inimigo e coisas dele ficam congelados; golpes dados durante a parada ficam guardados e caem todos quando o tempo volta.
2. Stand lançado contra o inimigo para dar dano.
3. Rajada de milhares de socos.
4. Stand vai na direção dos poderes e rebate TODOS por alguns segundos num certo alcance: projéteis, tsunami/ondas, relâmpago, sombra/fumaça, áreas, anéis, clones, muros — tudo do inimigo dentro do raio some; e nenhum golpe do inimigo acerta o usuário nesse tempo.
5. Agarra o adversário e bate ele no chão.
6. Stand arremessa o próprio usuário para desviar (várias formas: lado, trás, alto, por cima do inimigo).
7. Dedo que estica bem longe.
8. Muro: stand sobe, animação juntando força, soca o chão com tudo e levanta um muro; apertando para frente (seta ↑ segurada, igual ao muro de Terra `pushable`) o stand soca o muro e o joga para frente, só se o usuário estiver perto (~6 m).
9. Completar até 50 golpes + combo básico de 3 socos do stand.

## Onde ligar no código (achado lendo o projeto)
- Modelo a seguir: Fumaça (`js/arch-smoke.js` + `js/moves-smoke.js`); clones usam rigs reaproveitados por lutador (`getRig`, `smokePrewarm`) — fazer o mesmo para o stand.
- `index.html`: cartão `.elcard`, botões de oponente, abas do livro, lista `files` (adicionar `arch-star`, `moves-star`), CSS de callout/dmg/chibar.
- `combat.js`: `G.ELS`, `G.ELN`, `G.TEMPO`, `G.CDMULT`, `G.GAP`, `G.SPD`, `SFXEL`, `LOOK.star/star2`, cor do flash, velocidade do dash, cor da suprema em `startMove`. `G.hit` precisa: bloquear golpes do inimigo durante a defesa total; guardar golpes durante a parada do tempo.
- `main.js` laço `frame`: parada do tempo = `update(0)` no inimigo; em `G.World.update` pular entidades/timers do inimigo; FX em ~0.15 de velocidade.
- `core.js` `G.SFX`: novos sons `tstop`, `tick`, `tresume`, `chosen`.
- `anim.js` linha 46: postura do estilo; `rig.js` `clothesFor`/`addGear`: roupa do estilo `star` (cai em earth se faltar).
- `ui.js` linha 9 (deck padrão), linha 55 (nomes de sala), `smokePrewarm` em `rebuild`.
- `combat.js` `G.Solid.update`: ganchos para o muro empurrável (`onPush` para animar o soco do stand).
- `ai.js`: usa `r` dos golpes; conferir que a IA usa a parada e a defesa.
- Backup antes: `backup_antes_stand/`.
