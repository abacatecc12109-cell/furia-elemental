# Corpo realista do lutador — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o boneco de peças do lutador por um corpo esculpido em 6 regiões skinned que dobram como pele, com versão alta e leve.

**Architecture:** Dois arquivos novos geram geometria (`BufferGeometry` com `skinIndex`/`skinWeight` nos índices de `G.JN`) em espaço do root na pose de descanso. `rig.js` troca `Group` por `Bone`, cria um `Skeleton` compartilhado, monta um `SkinnedMesh` por região e alterna alto/leve por `G.Q.low`.

**Tech Stack:** Three.js r160 (global `THREE`, sem build, sem npm), JS clássico em IIFE `(function(){ ... })();` como os outros arquivos de `js/`.

**Spec:** `docs/superpowers/specs/2026-12-06-corpo-realista-design.md`

## Global Constraints

- As 17 juntas `G.JN` = `['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR']`, suas posições e `HIP_Y = 1.0` não mudam.
- Interface pública de `G.Rig` não muda: `j`, `root`, `fxGroup`, `mats`, `meshes`, `headAnchor`, `setPose`, `groundLock`, `secondary`, `resetChains`, `setVisible`, `tint`, `jointPos`.
- Eixos: frente = +z, esquerda do lutador (`…L`) = +x, cima = +y, chão em y = 0.
- Orçamento por lutador (soma das 6 regiões): alto 16 000–20 000 triângulos; leve 4 000–5 000.
- Sem bibliotecas novas, sem arquivos 3D externos, sem texturas.
- Cada vértice: até 4 influências, pesos somam 1 (±0.001), índices em 0..16.
- Não mudar poses, golpes, tempos, colisão nem rede.

## Posições de descanso das juntas (espaço do root, vindas de `rig.js`)

| junta | pai | offset | mundo |
|---|---|---|---|
| hips | root | (0, 1.0, 0) | (0, 1.00, 0) |
| spine | hips | (0, 0.1, 0) | (0, 1.10, 0) |
| chest | spine | (0, 0.2, 0) | (0, 1.30, 0) |
| neck | chest | (0, 0.3, 0) | (0, 1.60, 0) |
| head | neck | (0, 0.1, 0) | (0, 1.70, 0) |
| armL/R | chest | (±0.24, 0.22, 0) | (±0.24, 1.52, 0) |
| foreL/R | arm | (0, −0.3, 0) | (±0.24, 1.22, 0) |
| handL/R | fore | (0, −0.27, 0) | (±0.24, 0.95, 0) |
| legL/R | hips | (±0.1, −0.05, 0) | (±0.10, 0.95, 0) |
| shinL/R | leg | (0, −0.45, 0) | (±0.10, 0.50, 0) |
| footL/R | shin | (0, −0.42, 0) | (±0.10, 0.08, 0) |

Topo da cabeça ≈ y 1.94. Braços pendem retos ao lado do corpo na pose de descanso.

## Review Focus

1. Braço dobrado a 150° (cotovelo) e perna a 140° (joelho) — sem pele virando para dentro (efeito "bala de papel"): pesos com transição de 3–4 anéis, volume de articulação extra no lado de fora.
2. Esquiva com mortal (poses `dashDive`, `dashSide`) — ombro e quadril sem buraco entre regiões (sobreposição de 0.03–0.05 m entre regiões).
3. Troca para modo leve no meio da luta (`G.Q.low` vira `true`) — corpo troca para o leve sem sumir e `tint()` continua funcionando.
4. Frustum culling de `SkinnedMesh` com bounding sphere de descanso — lutador sumindo ao pular/mortal: `frustumCulled = false`.
5. Dois lutadores na tela no PC sem placa — FPS não piora frente ao boneco antigo no modo leve.

---

### Task 1 (Agente 1): núcleo, tronco, cabeça — `js/body-core.js`

**Files:**
- Create: `js/body-core.js`

**Interfaces:**
- Produces:
  - `G.JOFF`: `{ [nome]: [pai|null, x, y, z] }` exatamente a tabela acima (root = `null`, hips = `[null,0,1.0,0]`).
  - `G.BODY = { rest, torso, head, validate }`
  - `G.BODY.rest`: `{ [nome]: THREE.Vector3 }` calculado de `G.JOFF`.
  - `G.BODY.torso(o) -> { hi: BufferGeometry, lo: BufferGeometry, groups: true }` — tronco de pele (pelve até base do pescoço, clavículas, peitoral, abdômen, costas, glúteo, deltoides até o encaixe do braço) **com** um short: geometria com dois grupos (`addGroup`) — grupo 0 = pele, grupo 1 = short (cintura até ~8 cm abaixo da virilha).
  - `G.BODY.head(o) -> { hi, lo }` — pescoço (começa 0.04 m dentro do tronco) + cabeça com testa, órbitas, olhos (bulbo), nariz, boca, queixo, mandíbula, orelhas. Pesos: pescoço `neck`/`chest`, cabeça `head`.
  - `G.BODY.validate(geom, nome) -> string[]` — lista de erros (vazia = ok): atributos faltando, pesos que não somam 1, índices fora de 0..16, NaN em posição/normal.
  - `o` = `{ }` reservado (genérico; sem uso agora).
- Orçamento sugerido: tronco alto ~6 000 tri / leve ~1 500; cabeça alto ~4 000 / leve ~1 000.
- Pesos do tronco: `hips` (pelve, glúteo, short), `spine` (abdômen), `chest` (peito, costas altas), deltoides misturando `chest`→`armL/R` (até 0.5 no topo do ombro), base das coxas no short misturando `hips`→`legL/R`.

- [ ] **Step 1:** Escrever `G.JOFF`, `G.BODY.rest` e `G.BODY.validate`.
- [ ] **Step 2:** Escrever utilitário privado de "tubo por anéis" (seções elípticas com perfil de raio por altura, deformações senoidais para músculos) e cálculo de pesos por distância ao longo do eixo entre duas juntas (smoothstep).
- [ ] **Step 3:** `G.BODY.torso` alto e leve (leve = mesmo algoritmo, menos anéis e lados).
- [ ] **Step 4:** `G.BODY.head` alto e leve.
- [ ] **Step 5: Verificar** — rodar no PowerShell `node -e` não é possível (sem three local); em vez disso, checagem de sintaxe: `node --check js/body-core.js` → sem saída. A verificação no navegador é feita na Task 3.

### Task 2 (Agente 2): braços e pernas — `js/body-limbs.js`

**Files:**
- Create: `js/body-limbs.js`

**Interfaces:**
- Consumes: `G.BODY.rest` (lido **dentro** das funções, na hora da chamada, nunca no topo do arquivo); `G.JN` para índices.
- Produces: `G.BODY.arm(side, o) -> { hi, lo }` e `G.BODY.leg(side, o) -> { hi, lo }`, `side` = `'L'` ou `'R'` (`L` em +x). Usar `G.BODY = G.BODY || {}` e só acrescentar chaves.
- Braço: começa 0.05 m acima e 0.03 m para dentro do `arm` (dentro do deltoide do tronco); deltoide inferior, bíceps, tríceps, cotovelo, antebraço afinando, pulso; mão com palma, 4 dedos com 3 falanges cada e polegar, levemente curvados (pose relaxada). Pesos: `arm` → `fore` (transição centrada no cotovelo, ±0.05 m) → `hand` (±0.03 m no pulso); dedos 100 % `hand`.
- Perna: começa 0.06 m acima do `leg` (dentro do short/pelve); coxa (quadríceps), joelho com patela, panturrilha, tornozelo; pé com calcanhar, arco, dedos em bloco com divisões, apontando +z, sola em y ≈ 0.01. Pesos: `hips`→`leg` no topo, `leg`→`shin` no joelho (±0.06 m), `shin`→`foot` no tornozelo (±0.04 m).
- Orçamento sugerido por braço: alto ~1 800 (mão ~900 disso) / leve ~350; por perna: alto ~1 400 / leve ~350.
- Utilitários próprios privados no arquivo (não depender de funções de `body-core.js` além de `G.BODY.rest`).

- [ ] **Step 1:** Utilitários privados (tubo por anéis + pesos).
- [ ] **Step 2:** `G.BODY.arm` alto e leve, simétrico por `side`.
- [ ] **Step 3:** `G.BODY.leg` alto e leve.
- [ ] **Step 4: Verificar** — `node --check js/body-limbs.js` → sem saída.

### Task 3 (eu): integração em `rig.js` e `index.html`

**Files:**
- Modify: `js/rig.js` (construtor de `G.Rig`, `mk`, novo método de troca alto/leve, `setVisible`)
- Modify: `index.html:261` (lista `files`: `'body-core', 'body-limbs'` antes de `'rig'`)

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces: `G.BODY_NEW` (padrão `true`); `rig.body = { hi: SkinnedMesh[], lo: SkinnedMesh[] }`; `rig.setLod(low: boolean)` chamado em `secondary()` quando `G.Q.low` muda.

- [ ] **Step 1:** `mk()` cria `THREE.Bone`; offsets vindos de `G.JOFF`.
- [ ] **Step 2:** Com `G.BODY_NEW`: criar `Skeleton(JN.map(n => j[n]))` com `root.updateMatrixWorld(true)` antes; para cada região criar `SkinnedMesh` (material pele `skin`, short = novo `mats.shorts` em array de materiais), `bind(skeleton)`, `frustumCulled = false`, `castShadow`; adicionar ao `root`; esconder peças antigas de pele/roupa (manter cabelo, faixa e correntes).
- [ ] **Step 3: Verificar no navegador** (`javascript_tool`): para cada geometria de região, `G.BODY.validate(...)` → `[]`; soma de triângulos alto em 16 000–20 000 e leve em 4 000–5 000.
- [ ] **Step 4: Verificar visual**: screenshots parado, andando, golpe, dash para frente/lado/trás, com `G.Q.low` true e false; conferir Review Focus 1–4.
- [ ] **Step 5: Verificar FPS**: comparar ms médio por quadro com `G.BODY_NEW` true vs false no modo leve.
