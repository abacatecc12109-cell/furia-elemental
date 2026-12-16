# Rework do Relógio Alien (antigo Omnitrix, key `omni`)

## Como funciona
- Na forma humana o código é feito com **dois toques de direção** em até 1,2s: setas no teclado, △ ✕ □ ○ no controle (o direcional e os números não digitam). 16 códigos = 16 aliens (ordem: Brasa ↑↑, Disparo ↑→ ... Couraça ←←; △=↑ ✕=↓ □=← ○=→).
- Transformado, as teclas 1–8 soltam os 8 golpes daquele alien. A forma dura 25s (Colosso, Ressoa Supremo e Saurox 15s).
- Fim do tempo: apito vermelho, volta à forma humana e o relógio recarrega 6s. `R` volta na hora (recarga 3s).
- HUD `#omDial` (index.html) mostra a tabela de códigos (símbolos do teclado ou do controle conforme `G.UI.ctlView`; os slots somem enquanto digita), o código digitado, o tempo da forma e a recarga.
- Deck do Relógio é sempre o mostrador (`oxd1`..`oxd8`, golpes escondidos `hide: true`). No livro, uma aba por alien.

## Arquivos
- `js/omni-relogio.js`: núcleo (`G.OmniReg`, `G.OmniK`), ganchos em `Fighter.cast/startMove/update/reset/netAct`, `G.hit` (armadura), `G.bodyDist` (formas grandes), IA (`aiHook`, chamado no `G.boot`).
- `js/omni-aliens-a.js`: Brasa 11, Disparo 12, Prisma 13, Brutamontes 14, Circuito 15 (arquétipos `xa*`, poses `xa*`).
- `js/omni-aliens-b.js`: Colosso 16, Infinito 17, Núcleo 18, Dínamo 21, Assombro 22 (`xb*`; Dínamo guarda carga em `c._xbCh`).
- `js/omni-aliens-c.js`: Ressoa 23, Ressoa Supremo 24, Saurox Supremo 25, Zumbido 26, Uivo 27, Couraça 28 (`xc*`).
- Golpes: id `'ox' + código + n` (ex.: Brasa = ox111..ox118). `arch-omni.js` e `moves-omni.js` continuam carregando (arquétipos `o*` reaproveitados), mas os 92 golpes antigos saíram da lista.
- `anim.js`: `A.oxStance` troca a pose de base da locomoção. `combat.js`: velocidade multiplica `c._ox.spd`.
- Online: a transformação vai como ação `ox` ({k}); os dígitos não trafegam.
- Plano: `docs/superpowers/specs/2026-12-16-rework-omni.md`.

## Pendências conhecidas
- Dínamo com carga cheia (150) ainda pode estar forte. Golpes corpo a corpo antigos (`oMelee`/`oCone`) não escalam com o tamanho.
