# Corpo realista do lutador — design

Data: 2026-12-06 · Jogo: Fúria Elemental 3D (Three.js r160, `js/rig.js`)

## Intenção

Hoje o lutador é feito de cápsulas, esferas e caixas soltas presas às juntas: parece peça de Lego, sem continuidade entre as partes. O usuário quer um corpo humano **genérico, bem proporcionado e o mais detalhado possível**, que pareça contínuo, mas **dividido em partes** (não uma malha única). As roupas serão trocadas depois, em cima desse corpo.

## Metas

- Corpo contínuo: cotovelo, joelho, ombro, quadril e coluna dobram como pele, sem emendas nem buracos.
- Anatomia: clavícula, peitoral, abdômen, deltoide, bíceps/tríceps, antebraço, glúteo, coxa, panturrilha, joelho, tornozelo; mãos com 5 dedos; pés com calcanhar e dedos (bloco único); cabeça com rosto (testa, olhos, nariz, boca, queixo, orelhas).
- Partes separadas, cada uma trocável sozinha (base para as roupas).
- Dois níveis de detalhe: **alto** (máximo que roda) e **leve** (usado em `G.Q.low`).

## Não-metas

- Roupas, cabelo novo, texturas pintadas, expressões faciais, dedos animados.
- Mudar poses, golpes, tempos, colisão ou rede.

## Anti-metas (seria fracasso mesmo funcionando)

- Quebrar qualquer animação ou pose (inclusive o dash novo).
- Derrubar o FPS no PC sem placa de vídeo.
- Emenda ou buraco visível ao dobrar braço/perna.

## Restrições

- As 17 juntas (`G.JN`), suas posições e `HIP_Y = 1.0` não mudam. `setPose`, `groundLock`, `jointPos`, `tint`, `setVisible`, `secondary`, `resetChains` continuam com a mesma interface.
- `tint()` mexe em `emissive` de `this.mats` — o material da pele precisa estar em `this.mats`.
- O modo leve troca `MeshStandardMaterial` por `MeshLambertMaterial` (`main.js` `toLow`); ambos aceitam skinning.
- **Atenção:** no PC do usuário (renderização por software) o jogo já começa em `G.Q.level = 3` → `G.Q.low = true`. Ou seja, no PC dele vai aparecer quase sempre a versão leve. A versão leve precisa ser boa por si só.
- Sem bibliotecas novas nem arquivos 3D externos: tudo gerado em código, como o resto do jogo.

## Abordagens consideradas

1. **Partes separadas com pele que dobra (escolhida pelo usuário).** ~6 regiões (cabeça+pescoço, tronco, braço E/D, perna E/D), cada uma um `SkinnedMesh` esculpido em código, com pesos que misturam juntas vizinhas. Contínuo nas dobras, trocável por região, detalhe por região. Mais trabalho (pesos).
2. Peças melhores presas às juntas, com bolas nas articulações. Rápido, mas a emenda ainda aparece ao dobrar.
3. Modelo pronto da internet. Ossos não batem com as 17 juntas e é pesado demais. Descartado.

## Como funciona (decidido)

- **Juntas viram ossos:** em `rig.js`, `mk()` passa a criar `THREE.Bone` em vez de `Group` (mesma API de `Object3D`, nada muda para quem usa `rig.j`). Um `THREE.Skeleton` com os 17 ossos na ordem de `G.JN` é criado na pose de descanso (todas as rotações zero) e compartilhado por todas as regiões.
- **Contrato entre as regiões (o que os dois agentes seguem):**
  - Cada região é uma função `G.BODY.<regiao>(opts)` que devolve `{ hi: BufferGeometry, lo: BufferGeometry }`.
  - Geometria em coordenadas do **espaço do root** na pose de descanso (quadril em y = 1.0, frente = +z, esquerda do lutador = +x), com atributos `position`, `normal`, `skinIndex` (índices em `G.JN`) e `skinWeight` (até 4 por vértice, soma 1).
  - Posições de referência das juntas: lidas de `G.BODY.rest[nome]` (Vector3 do mundo em descanso), nunca números copiados à mão.
  - Bordas entre regiões (pescoço, ombro, quadril) usam anéis com o mesmo número de vértices e um pequeno sobreposição para nunca abrir buraco.
- **Montagem:** `rig.js` chama as regiões, cria um `SkinnedMesh` por região com o material `skin` (cor de pele) ou `shorts` (short neutro no quadril), liga tudo ao mesmo esqueleto e troca entre `hi`/`lo` quando `G.Q.low` muda.
- **Corpo antigo:** as peças antigas (túnica, abas, faixa, cabelo, correntes) ficam no código mas escondidas enquanto o corpo novo está ligado; uma chave `G.BODY_NEW` (padrão `true`) volta ao corpo antigo para comparar. O cabelo/correntes antigos podem continuar visíveis — decisão do usuário ao ver.
- **Orçamento de polígonos por lutador:** alto ≈ 16–20 mil triângulos; leve ≈ 4–5 mil. (Hoje: ~5 mil.)

## Divisão entre os dois agentes

- **Agente 1 — `js/body-core.js`:** utilidades compartilhadas (gerador de "tubo com perfil" por anéis, cálculo de pesos entre duas juntas, `G.BODY.rest`), **tronco** (pelve, abdômen, peito, costas, clavícula, short) e **cabeça + pescoço** com rosto e orelhas.
- **Agente 2 — `js/body-limbs.js`:** **braços** com mãos de 5 dedos e **pernas** com pés. Usa as utilidades do agente 1 só via contrato acima; se precisar antes de ficarem prontas, escreve as suas próprias dentro do próprio arquivo.
- **Eu (integração):** mudança em `rig.js` (ossos, esqueleto, montagem, troca hi/lo, chave), `index.html` (carregar os 2 arquivos), teste no jogo e revisão.

## Fica a cargo de quem constrói

- Formato exato dos perfis/músculos, número de anéis e lados dentro do orçamento.
- Tom exato da pele e do short.
