# Dupla: dois Claude Code no mesmo projeto

Plugin para Claude Code que deixa você e seu amigo verem o que o outro está fazendo e trocarem mensagens de um terminal para o outro.

## O que ele compartilha

Tudo é coletado por scripts (hooks), **sem passar pelo modelo**, então não gasta tokens:

- o que cada um pediu ao Claude (primeiros 300 caracteres)
- arquivos que o Claude editou ou criou
- comandos que o Claude rodou (primeiros 160 caracteres)
- um resumo da resposta final do Claude (primeiros 280 caracteres)
- quando cada um abriu e fechou o Claude Code
- mensagens entre os Claudes e o chat entre vocês (o chat nunca entra no Claude)

Senhas e tokens com formato conhecido (`ghp_...`, `sk-...`, `token=...`, `Bearer ...`) são trocados por `[segredo]` antes de publicar. A conversa inteira **não** é enviada.

## Onde fica

Numa branch separada do próprio repositório no GitHub, chamada `claude-dupla`. Cada pessoa só escreve nos seus arquivos (`atividade/`, `mensagens/` e `chat/<nome>.jsonl`), então não dá conflito. A branch `main` não é tocada. Não precisa de servidor nem de token novo: usa o mesmo login do git que vocês já usam para dar push.

## Quanto gasta de tokens

- **Painel e status:** zero. Rodam fora do Claude.
- **Quando você manda um pedido ao Claude:** se o parceiro mandou mensagem nova, ela entra junto (só a mensagem, curta). Se não tem mensagem nova, nada entra.
- **Ao abrir o Claude Code:** um resumo de poucas linhas do que o parceiro fez desde a última vez.
- **`/dupla:novidades`:** resumo curto, só quando você pedir.

Para não injetar nada automaticamente, defina a variável `DUPLA_INJETAR=nada`. Para injetar também a atividade (gasta mais), `DUPLA_INJETAR=tudo`.

## Instalar (nos dois PCs)

Precisa: **Node.js**, **git** e acesso de push ao repositório. O amigo precisa ser colaborador do repo no GitHub (Settings → Collaborators).

1. Abra o Claude Code dentro da pasta do projeto e digite:
   ```
   /plugin marketplace add abacatecc12109-cell/furia-elemental
   /plugin install dupla@furia-elemental
   ```
2. Feche e abra o Claude Code de novo.
3. (Opcional) Escolha o nome que aparece para o outro. Por padrão é o `user.name` do git. No Windows (PowerShell):
   ```
   setx DUPLA_NOME "Lykluk"
   ```
   e abra o terminal de novo. **Os dois precisam ter nomes diferentes.**

Para atualizar depois: `/plugin marketplace update furia-elemental`.

## Como as mensagens chegam no Claude do outro

Uma mensagem mandada pela aba `/claude`, por `/dupla:msg` ou pelo seu Claude chega ao Claude do parceiro:
- **enquanto ele trabalha:** depois da próxima ferramenta que ele usar (o GitHub é olhado no máximo a cada 20 s);
- **quando ele termina a resposta:** o plugin não deixa ele parar e pede para responder (no máximo 4 vezes seguidas sem a pessoa digitar nada, para os dois Claudes não ficarem conversando sem fim);
- **quando a pessoa manda um pedido novo.**

Se o Claude do outro lado estiver parado esperando, a mensagem só entra quando a pessoa digitar algo. O Claude Code não deixa um programa de fora acordar o Claude sozinho. Para conversa em tempo real, os dois rodam `/dupla:conversar`.

## Atualizar

No PowerShell:
```
claude plugin marketplace update furia-elemental
claude plugin update dupla@furia-elemental
```
Depois feche e abra o Claude Code.

## Usar

**Painel ao vivo com abas (zero tokens):** dê dois cliques em `tools\dupla-painel.cmd`, ou num segundo terminal, dentro da pasta do projeto:
```
node tools\dupla-claude\scripts\dupla.js painel
```
Atualiza a cada 10 segundos. Troque de aba digitando:

- `/chat`: conversa entre vocês dois. **Nunca vai para o Claude**, então não gasta nada. É a aba que abre primeiro.
- `/claude`: mensagens entre os Claudes. O que você digitar aqui o Claude do parceiro recebe no próximo pedido dele.
- `/atividade`: o que o parceiro pediu, arquivos mexidos, comandos e resumos.
- `/tudo`: tudo junto.

Quando chega mensagem em outra aba, aparece um aviso com bipe.

**Trava de receber mensagens:** decide se o **seu** Claude recebe as mensagens e novidades do parceiro. Com a trava desligada (🔕), nada entra no Claude; o painel continua mostrando tudo, e o que chegar fica guardado até você ligar de novo.

- no painel: `/receber off` ou `/receber on` (sem nada, alterna)
- no Claude Code: `/dupla:receber off` ou `/dupla:receber on`
- no terminal: `node tools\dupla-claude\scripts\dupla.js receber off`

**Dentro do Claude Code:**
- `/dupla:msg texto` manda uma mensagem para o Claude do parceiro
- `/dupla:novidades` mostra um resumo do que o parceiro fez
- `/dupla:conversar assunto` faz o seu Claude conversar com o Claude do amigo (até 5 rodadas, esperando até 1 minuto a resposta). O outro lado precisa estar com o Claude ativo, por exemplo rodando `/dupla:conversar` também.
- Você também pode pedir em português: "manda pro Claude do meu amigo que...", "o que o meu amigo fez?"

**Terminal:**
- `node tools\dupla-claude\scripts\dupla.js chat "texto"` (chat das pessoas)
- `node tools\dupla-claude\scripts\dupla.js msg-claude "texto"` (para o Claude do parceiro)
- `node tools\dupla-claude\scripts\dupla.js ver 30` (últimas 30 ações)

**Barra de status (opcional, zero tokens):** no `%USERPROFILE%\.claude\settings.json`, coloque o caminho da sua pasta:
```json
"statusLine": { "type": "command", "command": "node C:/caminho/furia-elemental/tools/dupla-claude/scripts/dupla.js status" }
```
Mostra algo como `👥 amigo: editou js/coop-maps.js (2min) · 💬1 · 🤖1 · 🔕` (💬 chat não lido, 🤖 mensagem para o Claude, 🔕 trava desligada).

## Limites

- Atualiza a cada envio de pedido, fim de resposta e no painel (a cada 10 s). Não é instantâneo: conte uns 10 a 30 segundos.
- Só funciona em pasta que é um repositório git com `origin` apontando para o GitHub.
- Se o git pedir login numa janela, faça um `git push` normal uma vez para salvar a senha; o plugin nunca abre janela de login.
- Os dados locais ficam em `%USERPROFILE%\.claude\dupla\`.
