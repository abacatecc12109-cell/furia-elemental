# Nova dobra: PAPEL (stand de origami)

Pedido do Lykluk (2026-12-11). Seguir à risca: estilo, poderes, animação, golpe por golpe.
50 golpes bem animados + combo básico. Chave interna: `papel`. Nome no menu: PAPEL (stand).
Arquivos novos: `js/arch-papel.js` (stand, transformação, partículas, golpes) e `js/moves-papel.js` (lista).
Padrão de qualidade igual à Terra refeita: cada golpe é um clipe denso (≥ 81 quadros a 22 fps), com
antecipação, passagem do ponto e um fechamento próprio que pode ser cancelado depois do último efeito.

**Legenda:** [VOCÊ] = descrito por você, seguido à risca. [CRIADO] = inventado por mim no estilo que você pediu.

---

## 1. Personagem (o usuário)
- Roupa toda preta (casaco, calça, botas).
- Chapéu de bruxa preto, aba bem larga, copa pontuda meio torta, decorado com origamis (tsurus, estrelinhas
  e um sapinho dobrados, presos na aba e na faixa).
- ~8.000 triângulos como a Terra (chapéu por torno com segmentos, origamis com dobras de verdade).

## 2. O stand
- Feito de papel: superfície com vincos de dobra (faces planas, linhas de vinco mais escuras), cor de papel.
- **Duas orelhas que são dois origamis grandes** (orelhas dobradas, pontudas, tipo raposa/coelho de origami).
- **Olhos vermelhos** que brilham.
- **Cabelo vermelho espetado para trás**, como o do Curupira (mechas grossas em pontas, jogadas para trás).
- **Um L no peito.**
- **Transparente da metade para baixo, de forma gradual, até sumir.** Não é só opacidade: abaixo da cintura
  o corpo vai se quebrando em quadradinhos de papel que somem um a um (cada vez mais buracos quanto mais
  para baixo), e folhinhas soltas se desprendem da borda e caem flutuando. Nas canelas já não sobra nada.
  Parece que ele "aparece aos poucos" de cima para baixo.

> Dúvida 1: entendi que orelhas de origami, olhos vermelhos, cabelo vermelho e o L são do **stand**,
> e chapéu de bruxa + roupa preta são do **personagem**. Se o cabelo vermelho/olhos/L forem do personagem,
> me avise (posso dar aos dois).

## 3. Ligar o stand — Shift direito [VOCÊ]
- **Shift direito liga e desliga o stand.** No controle: clicar o analógico esquerdo (L3).
- A esquiva continua no **Shift esquerdo** (e no L / LT do controle).
- **Ctrl explode os golpes controláveis.** No controle: clicar o analógico direito (R3).
- **Sem o stand ligado ele não ataca** (nem soco básico nem golpes). Só anda, pula, esquiva e bloqueia.
  Exceção: a Explosão de Papel (golpe 3), que funciona a qualquer momento.
- **Transformação (a parte mais importante):** ~1,1 s, em etapas que aparecem na animação:
  1. o braço direito do usuário enrijece e a pele vira papel (manchas brancas com vincos sobem da mão até o ombro);
  2. o braço se desdobra em folhas (dedos viram tiras, antebraço abre em leque) e se solta do corpo;
  3. as folhas voam em espiral para trás dele e se dobram, peça por peça, formando o stand
     (cabeça e cabelo primeiro, depois peito com o L, braços, cintura; a parte de baixo nasce já sumindo);
  4. os olhos acendem em vermelho e as orelhas de origami se abrem por último.
- **Enquanto o stand está ligado o usuário fica sem o braço direito** (ombro termina em bordas de papel rasgadas).
- Desligar: o stand se desdobra em folhas que voltam e refazem o braço (mesmas etapas ao contrário, ~0,7 s).
- Se o stand é desligado à força (golpe 3, morte), o braço volta junto.

> Resposta (11/12): esquiva no Shift esquerdo, stand no Shift direito, Ctrl explode os controláveis, e sempre que o stand liga o braço direito vira o stand aos poucos.

## 4. Mecânicas gerais
- **Papel** (0–100): barra própria. O stand gasta papel para criar origamis; recarrega sozinho com o stand
  ligado e parado, e mais rápido recolhendo origamis que caíram no chão. (Isso explica "usa uma parte dele":
  quando gasta papel o stand fica visivelmente com partes faltando e vai se refazendo.)
- **Controláveis:** origamis guiados seguem as **setas** seguradas (igual ao sistema de guiar que já existe) e
  **explodem quando você aperta Ctrl**, ou sozinhos no fim do tempo.
- **A mais defensiva do jogo:** DEF 0,85 (recebe menos dano que todos), dano um pouco menor (0,95).
- **Partículas leves:** todos os pedaços de papel são um só InstancedMesh (1 desenho por quadro), no máximo
  300 folhas (120 no modo leve). Nada de efeito de tela cheia, véu, filtro ou esfera gigante.

## 5. Os 50 golpes

### Descritos por você
1. **Revoada de Origami** [VOCÊ] — o stand arranca uma parte de si (o braço esquerdo se abre em folhas) e cada
   folha se dobra na frente de todos, etapa por etapa: folha quadrada → dobra em triângulo → dobra de novo →
   pássaro (tsuru) → bate as asas e voa até o adversário. Stand e personagem completos na animação; o braço
   do stand se refaz depois.
2. **Escudo Redondo** [VOCÊ] — o stand tira folhas de si; os origamis vão até a frente do usuário e se encaixam
   formando uma parede circular, **que não fecha o círculo** (abertura atrás) e **não é perfeita** (folhas tortas,
   alturas diferentes, alguns buracos). Bloqueia tudo o que vem pela frente por 5 s.
3. **Explosão de Papel** [VOCÊ] — o usuário explode em papel: parte por parte do corpo vira folha, bem rápido
   (mão, braço, cabeça, tronco, pernas), ele some e as folhas ficam espalhadas pela arena; depois tudo voa de
   volta e se junta e ele reaparece (onde você apontar com WASD enquanto espalhado). **Ele fica sumido até você
   apertar Espaço (pedido de 12/12); enquanto isso não ataca e não leva dano.** **Pode ser usado a qualquer
   momento, inclusive no meio de golpes ou apanhando. Não pode ser cancelado. Depois disso o usuário causa 50%
   menos dano por 9 segundos.**
4. **Matilha de Papel** [VOCÊ] — o stand se divide em 3 cachorros de origami que perseguem o adversário.
   Enquanto correm: **seta ↑** → os 3 viram 7 pássaros que vão como uma parede larga e difícil de fugir;
   **seta ↓** → os 3 se unem num grande lobo que fica lutando por vários golpes (até 5 ataques ou 12 s).
5. **Surfe de Papel** [VOCÊ] — o stand envolve as pernas do usuário, ele sobe ~1 m do chão e surfa pela arena
   50% mais rápido (8 s). Pode atacar surfando.

### Controláveis (seguem as setas, Ctrl explode) [CRIADO]
6. **Grou Guiado** — um tsuru grande voa guiado; ao explodir vira uma chuva de lâminas de papel.
7. **Serpente de Papel** — cobra de tiras rasteja pelo chão guiada; explode e prende as pernas por 1 s.
8. **Bando de Tsurus** — 5 tsurus pequenos voam juntos guiados; cada toque no Ctrl explode um.
9. **Shurikens Dobradas** — duas estrelas ninja de papel giram em curva; explodem em cruz.
10. **Avião de Papel** — aviãozinho rápido e guiado; explode em confete cortante.
11. **Sapo Saltador** — sapo de origami pula em direção ao alvo (guiado entre pulos); explode grudando papel (lento).
12. **Borboletas Bomba** — 3 borboletas ficam rondando onde você guiar; explodem uma depois da outra.

### Defesa (a mais defensiva) [CRIADO]
13. **Casulo de Papel** — camadas de folhas envolvem o usuário e absorvem dano; quando você solta, o casulo
    explode para fora e empurra.
14. **Biombo** — um biombo dobrável de papel se abre na frente (muro sólido, bloqueia projéteis).
15. **Pele de Papel** — o corpo ganha camadas de papel (armadura 35% por 8 s); cada golpe recebido descasca uma.
16. **Leque Refletor** — o stand abre um leque gigante que rebate os projéteis de volta.
17. **Dobra de Contra-ataque** — postura: se for atingido, o corpo "dobra" para o lado (sem dano) e o stand corta de volta.
18. **Tsurus de Guarda** — 4 tsurus orbitam o usuário e se jogam na frente de projéteis (cada um para um).
19. **Boneco de Papel** — deixa um boneco de papel igual a você no lugar e reaparece atrás do adversário.
20. **Sanfona** — parede em sanfona que se estica para frente empurrando tudo.

### Montes de papel que fluem pelo chão [CRIADO]
21. **Maré de Papel** — o usuário vira um monte de folhas e flui pelo chão (só golpes de área acertam) e
    ressurge com um gancho.
22. **Correnteza de Folhas** — uma onda de folhas corre rasteira e derruba quem estiver na frente.
23. **Monte que Engole** — um monte de papel brota embaixo do adversário e engole as pernas (preso).
24. **Trilha de Papel** — deixa um rastro de folhas no chão que deixa o adversário lento.
25. **Emergir** — o stand afunda num monte de papel e sai por baixo do adversário com um gancho.

### O stand envolvendo o adversário [CRIADO]
26. **Abraço do Stand** — o stand se desdobra numa folha enorme e embrulha o adversário (preso, dano contínuo).
27. **Embrulho e Arremesso** — embrulha, gira e arremessa.
28. **Máscara de Papel** — folhas envolvem a cabeça do adversário (cego, igual à cegueira da Fumaça).
29. **Dobradura Forçada** — envolve braços e pernas e "dobra" o adversário (atordoado + golpe pesado).

### Cercos [principal; o 30 é seu, os outros CRIADOS]
30. **Círculo de Papel** [VOCÊ] — uma camada fina de papel forma um círculo de ~16 m em volta do adversário,
    que vai se fechando e engrossando (mais folhas a cada segundo). Quando fecha, o papel sobe pelas pernas e
    prende (preso 2,5 s + dano).
31. **Fio de Mil Tsurus** — um fio com dezenas de tsurus gira em espiral em volta e vai apertando.
32. **Gaiola de Papel** — grades de papel enrolado sobem do chão num quadrado em volta dele.
33. **Labirinto de Biombos** — seis biombos aparecem em hexágono com uma só saída, que gira.
34. **Ciclone de Folhas** — um redemoinho de folhas em volta do adversário puxa para o centro e corta.
35. **Anéis Gêmeos** — dois anéis giram em sentidos opostos: o de fora fecha, o de dentro abre; quem fica entre apanha.
36. **Cerco dos Cães** — cachorros de papel cercam em roda e atacam um de cada vez.
37. **Flor de Lótus** — pétalas de papel sobem em volta e se fecham como uma flor, esmagando.
38. **Estrela de Kirigami** — linhas de corte em estrela aparecem no chão em volta; as pontas se levantam como lâminas.
39. **Rede de Origami** — uma rede de tiras cai de cima e prende quem estiver embaixo.
40. **Fitas Convergentes** — seis fitas saem de seis pontos da arena e se encontram nele, amarrando.
41. **Muro em Espiral** — um muro baixo de papel nasce em espiral de fora para dentro, empurrando para o centro.

### Golpes do stand [CRIADO]
42. **Corte de Papel** — o braço do stand vira uma folha afiada e corta.
43. **Mil Cortes** — rajada de cortes de papel rápidos.
44. **Lança Dobrada** — o braço dobra numa lança e estoca longe.
45. **Martelo Sanfona** — o braço se estica em sanfona e martela.
46. **Leque Cortante** — o leque varre na frente e empurra.

### Supremas [CRIADO]
47. **Chuva de Mil Tsurus** — o céu enche de tsurus que mergulham em cima do adversário.
48. **Dragão de Papel** — o stand se desdobra num dragão de origami que se enrola no adversário (cerco) e explode.
49. **Origami Final** — todo o papel da arena se junta num grande círculo que fecha, sobe pelo corpo do
    adversário e o dobra até virar um tsuru de papel por 3 s (preso), depois desdobra com uma explosão.

### Recuperação [CRIADO]
50. **Recolher** — o stand puxa de volta todo o papel do chão: recupera papel, chi e um pouco de vida.

### Combo básico (stand): tapa de papel → corte cruzado → folha que bate de cima.

## 6. Onde ligar no código
- Registro sozinho em `arch-papel.js` (igual Arqueiro): `G.ELS`, `ELN`, `TEMPO`, `CDMULT`, `GAP`, `DMG`, `DEF`, `SPD`, `LOOK`.
- `index.html`: cartão, oponente, aba do livro, CSS, lista `files`.
- `main.js`: Shift direito (`e.code === 'ShiftRight'`) → `inp.stand`; Ctrl → `inp.boom`; esquiva continua no Shift esquerdo / L.
- `pad.js`: L3 (botão 10) → `inp.stand`; R3 (botão 11) → `inp.boom`.
- `combat.js`: bloquear ataques sem stand (`basic`, `cast`), Explosão de Papel liberada em qualquer estado.
- `rig.js`: estilo `papel` (chapéu de bruxa) e `pstand` (orelhas, cabelo, L, dissolução de baixo).
- `ai.js`: IA liga o stand antes de atacar.
- `ui.js`: deck padrão, barra de papel e estados.
