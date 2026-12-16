# Rework da dobra do Relógio (key `omni`)

## Ideia
Os números (e as setas de gesto, que caem nos mesmos slots) deixam de soltar golpes enquanto o herói está na forma humana.
Eles viram um **mostrador**: digitar um **código de dois dígitos** (ex.: `1` depois `3`) em até 1,2s transforma o herói no
alienígena daquele código. Durante a transformação (≈25s, gigantes/supremos ≈15s) as teclas 1–8 soltam os **8 golpes
próprios daquele alienígena**. Quando o tempo acaba o relógio apita vermelho, o herói volta e o relógio recarrega (≈6s)
antes de aceitar outro código. `R` (ou digitar `0`) destransforma na hora.

Política do projeto: mecânicas inspiradas em desenhos/HQs/jogos, mas **nomes e aparência próprios em PT**. Nada de nomes
de obras ou personagens registrados no código, comentários ou textos do jogo.

## Arquivos
- `js/omni-relogio.js` (núcleo, feito pela thread principal): registro dos aliens, mostrador, troca de deck, timer,
  esconder/mostrar o corpo humano, HUD do mostrador, IA, online, livro (abas por alien). Carrega depois de `moves-omni`.
- `js/omni-aliens-a.js` (agente A): brasa, disparo, prisma, brutamontes, circuito.
- `js/omni-aliens-b.js` (agente B): colosso, infinito, nucleo, dinamo, assombro.
- `js/omni-aliens-c.js` (agente C): ressoa, ressoaSup, saurox, zumbido, uivo, couraca.
Ordem de carga: `... moves-omni, omni-relogio, omni-aliens-a, omni-aliens-b, omni-aliens-c, moves-rubber ...`.
Os agentes NÃO editam arquivos compartilhados (index.html, ui.js, main.js, combat.js, arch-omni.js, omni-relogio.js).
Se precisarem de algo no núcleo, descrevem no relatório final.

## API do núcleo (`G.OmniReg`)
```js
G.OmniReg.add({
  key: 'brasa',            // id interno
  n: 'BRASA',              // nome mostrado (maiúsculas)
  code: '11',              // código do mostrador (fixo, ver tabela)
  icon: '🔥',              // ícone da aba do livro
  s: 1.05,                 // escala do boneco (rig.root) durante a forma
  armor: 0.1,              // fração de dano a menos (0..0.35)
  spd: 1.0,                // multiplicador de velocidade de andar
  dur: 25,                 // segundos de transformação
  glow: 0xff8a2a,          // cor do flash/brilho da troca
  hideBen: true,           // esconde o corpo humano (default true); false = só pinta com col
  col: [skin, robe, trim, pants, hair, eye], // opcional, usado se hideBen=false
  stance: 'xaBrasaStance', // pose de base dos golpes (opcional)
  build(c) { return [/* Object3D presos em c.rig.j[osso] ou c.rig.root */]; }, // 1x por lutador; núcleo marca userData.omx e liga/desliga
  tick(c, dt, parts) {},   // animação viva das peças enquanto transformado (opcional)
  onEnter(c) {}, onExit(c) {}, // opcionais
  moves: [ /* EXATAMENTE 8 golpes no formato normal: {id,n,type,cost,cd,r,d,a,ev, ...extras} */ ],
});
```
- Ids dos golpes: `'ox' + code + n` (n = 1..8). Ex.: Brasa = `ox111`..`ox118`.
- O núcleo põe `sub = key` e `alien = key` em cada golpe e coloca em `G.MOVELIST.omni`.
- Golpes NÃO usam `oForm` (a transformação é do mostrador). Quando um golpe de alien é usado sem estar na forma
  (prévia do livro), o núcleo transforma em silêncio antes.
- Estado do lutador: `G.OmniReg.formOf(c)` → key ou `null`. `G.OmniReg.get(key)` → def.
- Teste rápido no console: `G.OmniReg.debug(G.P1, 'brasa')` transforma P1 na hora.
- Ossos do rig: root, hips, spine, chest, neck, head, armL/R, foreL/R, handL/R, legL/R, shinL/R, footL/R (`c.rig.j`).
- Helpers de geometria/material: `G.OmniK = { merge, M4, cone, cyl, sph, box, oct, tor, std, add, keep }` (mesmos do arch-omni:
  `merge([[geo, M4(x,y,z,rx,ry,rz,sx,sy,sz)], ...])` junta tudo numa malha; materiais com `userData.keep = true`).
  Modelos: poucas malhas por alien (ideal ≤ 12), sem sombra, geometria compartilhada entre lutadores (construa as
  geometrias uma vez no escopo do arquivo, só as Mesh por lutador).

## Arquétipos disponíveis (G.ARCH)
Os do Relógio antigo (`js/arch-omni.js`): oShot, oNova, oCone, oBeam, oMelee, oDash, oBounce, oLeap, oWall, oCage,
oSpikes, oZone, oPull, oBuff, oTurret, oSky, oSwap, oPossess, oGrab, oVine, oWhip, oRoots, oSwing, oDitto, oWeak,
oFlyUp, oBomb, oSight, oTank, oGulp (leia os parâmetros lá; alguns olham `c._om` da forma antiga — confira).
Mais os gerais de outros elementos. Arquétipos novos: prefixo do agente (`xa*`, `xb*`, `xc*`), definidos no próprio arquivo,
todo dano por `G.hit`, acertando todos os inimigos (`G.umbraFoes(c)`).
Poses novas: prefixo `xa`/`xb`/`xc` em `G.POSE`.

## Tabela de aliens (código → alien, 8 golpes sugeridos; 1 suprema cada)
| código | key | nome | ideia |
|---|---|---|---|
| 11 | brasa | BRASA | corpo de magma com chamas: Bola de Magma, Jato de Chamas, Voo de Cometa, Muralha de Fogo, Chuva de Brasas, Punho Vulcânico, Escudo Térmico, Supernova (sup) |
| 12 | disparo | DISPARO | velocista réptil de capacete/visor, cauda e rodas nos pés: Investida Supersônica, Mil Golpes, Ciclone Circular, Fuga Relâmpago, Rasteira de Cauda, Volta na Arena, Mundo Lento, Ida e Volta Infinita (sup) |
| 13 | prisma | PRISMA | corpo de cristal: Lanças de Cristal, Muro de Cristal, Prisão de Cristal, Trilha de Espinhos, Escudo Refletor, Braço-Lâmina, Rampa de Cristal, Chuva de Fragmentos (sup) |
| 14 | brutamontes | BRUTAMONTES | gigante de quatro braços: Quádruplo Soco, Palmas Trovejantes, Soco no Chão, Agarrão e Arremesso, Arremesso de Rocha, Salto Trovejante, Fúria dos Quatro, Tempestade de Punhos (sup) |
| 15 | circuito | CIRCUITO | gosma tecnológica preta com circuitos verdes: Canhão de Fusão, Rajada de Laser, Torreta, Infectar Máquina, Armadura Tecnológica, Mísseis Teleguiados, Escorrer, Fusão com Tanque (sup) |
| 16 | colosso | COLOSSO | gigante cósmico (escala ~2.6, dur 15): Pisão Gigante, Tapa Colossal, Arremesso de Pedregulho, Agarrão Gigante, Barbatanas Cortantes, Rugido do Colosso, Queda de Corpo, Raio Cósmico (sup) |
| 17 | infinito | INFINITO | corpo de céu estrelado com chifres: Reescrever a Realidade, Universo Congelado, Desfazer, Apagar, Gravidade Invertida, Portal Estelar, Chuva de Estrelas, Big Bang (sup) |
| 18 | nucleo | NÚCLEO | cavaleiro nuclear: Fissão, Raio Atômico, Aura Radioativa, Punho de Plutônio, Bomba de Nêutrons, Voo Atômico, Reator Blindado, Fusão Nuclear (sup) |
| 21 | dinamo | DÍNAMO | absorve energia, antenas e cauda de plugue: Absorver, Descarga Acumulada, Chicote de Antena, Toque de Plugue, Rajada Dupla, Salto Magnético, Sobrecarga, Raio Devolvido (sup) |
| 22 | assombro | ASSOMBRO | fantasma: Possessão, Intangível, Susto, Garras Espectrais, Correntes Fantasmas, Atravessar, Grito do Além, Pesadelo (sup) |
| 23 | ressoa | RESSOA | baixinho sônico que se duplica: Grito Sônico, Clones Ressoantes, Coro de Clones, Salto Duplicado, Muralha de Clones, Ressonância, Bate-Estaca, Uníssono (sup) |
| 24 | ressoaSup | RESSOA SUPREMO | versão suprema, maior, com discos-alto-falantes: Discos Sônicos, Cúpula de Som, Rajada Amplificada, Disco Prisão, Eco Supremo, Voo de Disco, Quebra-Escudo, Orquestra Final (sup) |
| 25 | saurox | SAUROX SUPREMO | dinossauro gigante blindado (escala ~1.9, dur 15): Mordida Blindada, Rabo-Martelo, Investida do Saurox, Rugido Primitivo, Pisão Sísmico, Espinhos de Couraça, Placas Blindadas, Extinção (sup) |
| 26 | zumbido | ZUMBIDO | inseto voador de gosma: Rajada de Gosma, Ferrão Mergulho, Voo Prolongado, Bombardeio Aéreo, Ventania das Asas, Rasante, Chuva de Gosma, Enxame (sup) |
| 27 | uivo | UIVO | lobisomem sônico: Uivo Sônico, Grito Focado, Garras, Eco Ensurdecedor, Salto Lunar, Faro do Caçador, Mordida, Uivo da Lua Cheia (sup) |
| 28 | couraca | COURAÇA | tatu blindado que vira bola: Rolada, Ricochete, Casca Blindada, Bola Demolidora, Bumerangue, Casca Rebatedora, Canhonaço, Fliperama (sup) |

Mix por alien: ~3 atk, 2 ctl, 1 def, 1 mob, 1 sup (ajuste ao personagem). Custos/recargas na faixa dos golpes atuais
(atk 6–12 chi / 2–5s; sup 55–60 chi / 20s). Descrições curtas em PT, como as atuais.
