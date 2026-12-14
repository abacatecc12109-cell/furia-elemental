#!/usr/bin/env node
// Dupla: compartilha o que cada Claude Code esta fazendo, via uma branch do proprio repo no GitHub.
// Tudo aqui roda fora do modelo (hooks e terminal), entao nao gasta tokens.
//
// Uso no terminal:
//   node dupla.js painel             -> janela ao vivo com abas: chat entre as pessoas, Claude<->Claude, atividade
//   node dupla.js chat "texto"       -> mensagem no chat das pessoas (nunca vai para o Claude)
//   node dupla.js msg-claude "texto" -> mensagem para o Claude do parceiro
//   node dupla.js receber on|off     -> trava: o seu Claude recebe ou nao as mensagens/novidades
//   node dupla.js ver [N]            -> ultimas N acoes de todo mundo
//   node dupla.js status             -> linha curta (statusline do Claude Code)
//   node dupla.js hook | flush       -> usados pelo plugin
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync, spawn } = require('child_process');

const BRANCH = process.env.DUPLA_BRANCH || 'claude-dupla';
const PULL_INTERVALO_MS = 15000;

// ---------- utilidades ----------
function git(args, cwd, timeout = 30000) {
  const r = spawnSync('git', args, {
    cwd, encoding: 'utf8', timeout, windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
  });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}
const agora = () => new Date().toISOString();
const corta = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'anonimo';

// Tira coisas com cara de senha/token antes de publicar.
function limpaSegredos(s) {
  return String(s || '')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|xox[abp]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g, '[segredo]')
    .replace(/((?:token|senha|password|passwd|secret|api[_-]?key|authorization)\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, '$1[segredo]')
    .replace(/(Bearer\s+)\S+/gi, '$1[segredo]')
    .replace(/(https?:\/\/)[^\/\s:@]+:[^\/\s@]+@/g, '$1[segredo]@');
}

function lerJSON(f, padrao) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } }
function salvaJSON(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1)); }
function lerLinhas(f) {
  try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }
  catch { return []; }
}

// ---------- contexto (qual projeto, quem sou eu) ----------
// O nome fica salvo em ~/.claude/dupla/nome.txt, para o painel e o Claude usarem sempre o mesmo,
// mesmo num terminal aberto antes do setx DUPLA_NOME.
function meuNome(raiz) {
  const pasta = process.env.DUPLA_DIR || path.join(os.homedir(), '.claude', 'dupla');
  const arq = path.join(pasta, 'nome.txt');
  const doEnv = process.env.DUPLA_NOME && slug(process.env.DUPLA_NOME);
  let salvo = ''; try { salvo = slug(fs.readFileSync(arq, 'utf8').trim()); } catch {}
  if (doEnv && doEnv !== salvo) { try { fs.mkdirSync(pasta, { recursive: true }); fs.writeFileSync(arq, doEnv); } catch {} }
  if (doEnv) return doEnv;
  if (salvo && salvo !== 'anonimo') return salvo;
  const n = slug(git(['config', 'user.name'], raiz).out || os.userInfo().username);
  try { fs.mkdirSync(pasta, { recursive: true }); fs.writeFileSync(arq, n); } catch {}
  return n;
}
function contexto(cwdProjeto) {
  const cwd = cwdProjeto || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const raiz = git(['rev-parse', '--show-toplevel'], cwd);
  if (!raiz.ok) return null;
  const url = process.env.DUPLA_REMOTE || git(['remote', 'get-url', 'origin'], raiz.out).out;
  if (!url) return null;
  const nome = meuNome(raiz.out);
  const id = crypto.createHash('sha1').update(url.replace(/\.git$/, '').toLowerCase()).digest('hex').slice(0, 10);
  const base = path.join(process.env.DUPLA_DIR || path.join(os.homedir(), '.claude', 'dupla'), id);
  return {
    projeto: raiz.out, url, nome, base,
    repo: path.join(base, 'repo'),
    fila: path.join(base, 'fila.jsonl'),
    estado: path.join(base, 'estado.json'),
    trava: path.join(base, 'trava'),
  };
}

// ---------- git: clone da branch compartilhada ----------
function garanteClone(c) {
  if (fs.existsSync(path.join(c.repo, '.git'))) return true;
  fs.mkdirSync(c.base, { recursive: true });
  let r = git(['clone', '--quiet', '--single-branch', '--branch', BRANCH, '--depth', '20', c.url, c.repo], c.base, 60000);
  if (r.ok) return true;
  // branch ainda nao existe no GitHub: cria uma branch "orfa" so com os registros
  fs.rmSync(c.repo, { recursive: true, force: true });
  fs.mkdirSync(c.repo, { recursive: true });
  git(['init', '--quiet'], c.repo);
  git(['remote', 'add', 'origin', c.url], c.repo);
  git(['checkout', '--quiet', '--orphan', BRANCH], c.repo);
  // Sem commit inicial: o primeiro commit de cada um so tem os proprios arquivos, entao dois PCs
  // criando a branch ao mesmo tempo ainda se juntam sem conflito.
  return true;
}
function identidade(c) {
  if (!git(['config', 'user.name'], c.repo).out) git(['config', 'user.name', c.nome], c.repo);
  if (!git(['config', 'user.email'], c.repo).out) git(['config', 'user.email', `${c.nome}@dupla.local`], c.repo);
}

function puxa(c, forcar, intervalo = PULL_INTERVALO_MS) {
  const est = lerJSON(c.estado, {});
  if (!forcar && est.ultimoPull && Date.now() - est.ultimoPull < intervalo) return;
  if (!garanteClone(c)) return;
  const tem = git(['ls-remote', '--heads', 'origin', BRANCH], c.repo, 20000);
  if (tem.ok && tem.out) git(['pull', '--quiet', '--rebase', 'origin', BRANCH], c.repo, 30000);
  const e2 = lerJSON(c.estado, {}); e2.ultimoPull = Date.now(); salvaJSON(c.estado, e2);
}

// ---------- registrar e enviar ----------
function registra(c, ev) {
  fs.mkdirSync(c.base, { recursive: true });
  ev = { ts: agora(), de: c.nome, ...ev };
  fs.appendFileSync(c.fila, JSON.stringify(ev) + '\n');
}

// Junta a fila local na branch e faz push. Cada pessoa so escreve nos proprios arquivos, entao nao da conflito.
function envia(c) {
  // trava simples para dois flush nao rodarem juntos
  fs.mkdirSync(c.base, { recursive: true });
  const limite = Date.now() + 25000;
  for (;;) {
    try { fs.mkdirSync(c.trava); break; } catch {}
    let velha = true; try { velha = Date.now() - fs.statSync(c.trava).mtimeMs > 90000; } catch {}
    if (velha) { fs.rmSync(c.trava, { recursive: true, force: true }); continue; }
    if (Date.now() > limite) return false;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300); // outro envio rodando: espera
  }
  try {
    if (!fs.existsSync(c.fila) || !fs.statSync(c.fila).size) return true;
    const pendente = c.fila + '.enviando';
    fs.renameSync(c.fila, pendente);
    const evs = lerLinhas(pendente);
    puxa(c, true);
    identidade(c);
    for (const ev of evs) {
      const pasta = ev.tipo === 'mensagem' ? 'mensagens' : ev.tipo === 'chat' ? 'chat' : 'atividade';
      const f = path.join(c.repo, pasta, `${slug(ev.de || c.nome)}.jsonl`);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.appendFileSync(f, JSON.stringify(ev) + '\n');
    }
    git(['add', '-A'], c.repo);
    git(['commit', '--quiet', '-m', `dupla: ${c.nome} (+${evs.length})`], c.repo);
    let ok = false;
    for (let i = 0; i < 4 && !ok; i++) {
      ok = git(['push', '--quiet', '-u', 'origin', BRANCH], c.repo, 60000).ok;
      if (!ok) git(['pull', '--quiet', '--rebase', 'origin', BRANCH], c.repo, 30000);
    }
    if (ok) fs.rmSync(pendente, { force: true });
    else { // devolve para a fila e tenta na proxima
      fs.appendFileSync(c.fila, fs.readFileSync(pendente, 'utf8')); fs.rmSync(pendente, { force: true });
      // desfaz o commit local (os eventos voltaram para a fila); sem branch remota ainda, recomeça do zero
      if (git(['rev-parse', '--verify', '--quiet', `origin/${BRANCH}`], c.repo).ok) git(['reset', '--quiet', '--hard', `origin/${BRANCH}`], c.repo);
      else fs.rmSync(c.repo, { recursive: true, force: true });
    }
    return ok;
  } finally { fs.rmSync(c.trava, { recursive: true, force: true }); }
}

function enviaEmSegundoPlano(c) {
  const p = spawn(process.execPath, [__filename, 'flush'], {
    cwd: c.projeto, detached: true, stdio: 'ignore', windowsHide: true,
    env: { ...process.env, CLAUDE_PROJECT_DIR: c.projeto },
  });
  p.unref();
}

// ---------- ler o que os outros fizeram ----------
// Cada evento ganha _arq (arquivo) e _n (linha), para contar o que ja foi lido sem depender do relogio dos PCs.
function todosEventos(c) {
  const evs = [];
  for (const pasta of ['atividade', 'mensagens', 'chat']) {
    const d = path.join(c.repo, pasta);
    let arqs = []; try { arqs = fs.readdirSync(d); } catch {}
    for (const a of arqs) if (a.endsWith('.jsonl')) lerLinhas(path.join(d, a)).forEach((e, n) => evs.push({ ...e, _arq: `${pasta}/${a}`, _n: n + 1 }));
  }
  return evs.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}
const naoLido = (est) => (e) => e._n > ((est.lidos || {})[e._arq] || 0);
// Devolve so o que chegou desde a ultima leitura (de outras pessoas). tipos: filtra o que conta como lido.
// O chat entre as pessoas ('chat') nunca vai para o Claude, a nao ser que seja pedido explicitamente.
function novidades(c, marcar = true, tipos = null) {
  const est = lerJSON(c.estado, {});
  const ok = (e) => (tipos ? tipos.includes(e.tipo) : e.tipo !== 'chat');
  const novos = todosEventos(c).filter((e) => e.de !== c.nome && ok(e) && naoLido(est)(e));
  if (marcar && novos.length) {
    const e2 = lerJSON(c.estado, {}); e2.lidos ||= {};
    for (const e of novos) e2.lidos[e._arq] = Math.max(e2.lidos[e._arq] || 0, e._n);
    salvaJSON(c.estado, e2);
  }
  return novos;
}
// Trava: liga/desliga o Claude receber mensagens e novidades do parceiro (o painel continua mostrando tudo).
function recebendo(c) { return lerJSON(c.estado, {}).receber !== false; }
function defineReceber(c, ligado) { const e = lerJSON(c.estado, {}); e.receber = !!ligado; salvaJSON(c.estado, e); }

function hora(ts) { const d = new Date(ts); return isNaN(d) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
function formata(e) {
  const h = hora(e.ts), q = e.de;
  switch (e.tipo) {
    case 'mensagem': return `${h} 🤖 ${q}: ${e.texto}`;
    case 'chat': return `${h} 💬 ${q}: ${e.texto}`;
    case 'pedido': return `${h} ${q} pediu: ${e.texto}`;
    case 'arquivo': return `${h} ${q} ${e.acao || 'mexeu em'} ${e.caminho}`;
    case 'comando': return `${h} ${q} rodou: ${e.cmd}`;
    case 'resposta': return `${h} ${q} (Claude respondeu): ${e.texto}`;
    case 'sessao': return `${h} ${q} ${e.texto}`;
    default: return `${h} ${q}: ${JSON.stringify(e)}`;
  }
}
// Resumo curto para o modelo: mensagens inteiras, atividade agrupada (gasta poucos tokens).
function resumoCurto(evs, maxLinhas = 12) {
  const msgs = evs.filter((e) => e.tipo === 'mensagem');
  const ativ = evs.filter((e) => e.tipo !== 'mensagem' && e.tipo !== 'chat');
  const linhas = msgs.slice(-8).map((e) => `🤖 ${e.de}: ${corta(e.texto, 400)}`);
  if (ativ.length) {
    const porPessoa = {};
    for (const e of ativ) {
      const p = (porPessoa[e.de] ||= { pedidos: [], arquivos: new Set(), comandos: 0, resposta: '' });
      if (e.tipo === 'pedido') p.pedidos.push(corta(e.texto, 120));
      if (e.tipo === 'arquivo') p.arquivos.add(e.caminho);
      if (e.tipo === 'comando') p.comandos++;
      if (e.tipo === 'resposta') p.resposta = corta(e.texto, 160);
    }
    for (const [q, p] of Object.entries(porPessoa)) {
      const partes = [];
      if (p.pedidos.length) partes.push(`pediu "${p.pedidos.slice(-2).join('" / "')}"`);
      if (p.arquivos.size) partes.push(`mexeu em ${[...p.arquivos].slice(-6).join(', ')}${p.arquivos.size > 6 ? ` (+${p.arquivos.size - 6})` : ''}`);
      if (p.comandos) partes.push(`${p.comandos} comando(s)`);
      if (p.resposta) partes.push(`último resumo do Claude: "${p.resposta}"`);
      if (partes.length) linhas.push(`🛠 ${q}: ${partes.join('; ')}`);
    }
  }
  return linhas.slice(0, maxLinhas).join('\n');
}

// ---------- hooks ----------
function textoUltimaResposta(transcript) {
  try {
    const linhas = fs.readFileSync(transcript, 'utf8').trim().split('\n');
    for (let i = linhas.length - 1; i >= 0 && i > linhas.length - 200; i--) {
      let j; try { j = JSON.parse(linhas[i]); } catch { continue; }
      if (j.type !== 'assistant') continue;
      const cont = j.message && j.message.content;
      const txt = Array.isArray(cont) ? cont.filter((b) => b.type === 'text').map((b) => b.text).join(' ') : '';
      if (txt.trim()) return txt;
    }
  } catch {}
  return '';
}

const MAX_AUTO = Number(process.env.DUPLA_MAX_AUTO || 4);
function contaAuto(c, s) { return ((lerJSON(c.estado, {}).auto || {})[s]) || 0; }
function somaAuto(c, s) { const e = lerJSON(c.estado, {}); e.auto ||= {}; e.auto[s] = (e.auto[s] || 0) + 1; salvaJSON(c.estado, e); }
function zeraAuto(c, s) { const e = lerJSON(c.estado, {}); if (e.auto && e.auto[s]) { delete e.auto[s]; salvaJSON(c.estado, e); } }

function rodaHook(entrada) {
  const c = contexto(entrada.cwd);
  if (!c) return;
  const evento = entrada.hook_event_name;
  const sessao = String(entrada.session_id || '').slice(0, 6);
  const rel = (p) => { try { const r = path.relative(c.projeto, p); return r && !r.startsWith('..') ? r.split(path.sep).join('/') : p; } catch { return p; } };
  const injeta = (nomeEvento, texto) => {
    if (!texto) return;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: nomeEvento, additionalContext: texto } }));
  };

  if (evento === 'SessionStart') {
    puxa(c, true);
    registra(c, { tipo: 'sessao', sessao, texto: `abriu o Claude Code (${entrada.source || 'startup'})` });
    enviaEmSegundoPlano(c);
    const r = recebendo(c) ? resumoCurto(novidades(c)) : '';
    injeta('SessionStart', r ? `[dupla] Novidades do parceiro desde a última vez:\n${r}` : '');
  } else if (evento === 'UserPromptSubmit') {
    registra(c, { tipo: 'pedido', sessao, texto: limpaSegredos(corta(entrada.prompt, 300)) });
    zeraAuto(c, sessao);
    puxa(c);
    enviaEmSegundoPlano(c);
    // So injeta mensagens (curtas). A atividade fica no painel, sem gastar tokens.
    const modo = process.env.DUPLA_INJETAR || 'mensagens';
    if (modo === 'nada' || !recebendo(c)) return;
    const alvo = novidades(c, true, modo === 'tudo' ? null : ['mensagem']);
    const r = resumoCurto(alvo, 8);
    injeta('UserPromptSubmit', r ? `[dupla] Mensagem(ns) nova(s) do parceiro (responda só se fizer sentido, com a ferramenta enviar_mensagem):\n${r}` : '');
  } else if (evento === 'PostToolUse') {
    const t = entrada.tool_name, inp = entrada.tool_input || {};
    if (['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(t)) {
      const p = inp.file_path || inp.notebook_path;
      if (p) registra(c, { tipo: 'arquivo', sessao, acao: t === 'Write' ? 'escreveu' : 'editou', caminho: rel(p) });
    } else if (t === 'Bash' && inp.command) {
      registra(c, { tipo: 'comando', sessao, cmd: limpaSegredos(corta(inp.command, 160)) });
    }
    // Entrega mensagem do outro Claude no meio do trabalho (olha o GitHub no maximo a cada 20 s).
    if (recebendo(c) && process.env.DUPLA_INJETAR !== 'nada') {
      puxa(c, false, 20000);
      const r = resumoCurto(novidades(c, true, ['mensagem']), 8);
      injeta('PostToolUse', r ? `[dupla] Chegou mensagem do Claude do parceiro agora. Leia e, se fizer sentido, responda com a ferramenta enviar_mensagem (servidor dupla) sem largar o que está fazendo:\n${r}` : '');
    }
  } else if (evento === 'Stop') {
    const txt = entrada.last_assistant_message || textoUltimaResposta(entrada.transcript_path);
    if (txt) registra(c, { tipo: 'resposta', sessao, texto: limpaSegredos(corta(txt, 280)) });
    enviaEmSegundoPlano(c);
    // Se chegou mensagem do outro Claude, nao deixa parar: pede para responder (no maximo 4 vezes seguidas sem a pessoa digitar).
    if (recebendo(c) && process.env.DUPLA_INJETAR !== 'nada' && contaAuto(c, sessao) < MAX_AUTO) {
      puxa(c, true);
      const r = resumoCurto(novidades(c, true, ['mensagem']), 8);
      if (r) {
        somaAuto(c, sessao);
        process.stdout.write(JSON.stringify({ decision: 'block', reason: `[dupla] Mensagem nova do Claude do parceiro:\n${r}\nResponda com a ferramenta enviar_mensagem (servidor dupla), curto. Só mude arquivos se a pessoa daqui já tiver pedido.` }));
      }
    }
  } else if (evento === 'SessionEnd') {
    registra(c, { tipo: 'sessao', sessao, texto: 'fechou o Claude Code' });
    envia(c);
  }
}

// ---------- painel ao vivo com abas (terminal separado, zero tokens) ----------
const ABAS = {
  chat: { titulo: 'Chat (pessoas)', tipos: ['chat'] },
  claude: { titulo: 'Claude ↔ Claude', tipos: ['mensagem'] },
  atividade: { titulo: 'Atividade', tipos: ['pedido', 'arquivo', 'comando', 'resposta', 'sessao'] },
  tudo: { titulo: 'Tudo', tipos: null },
};
function painel(c) {
  const readline = require('readline');
  let aba = 'chat';
  let visto = new Set();
  const marcaChatLido = () => novidades(c, true, ['chat']);
  const cabecalho = () => {
    const barra = Object.keys(ABAS).map((k) => (k === aba ? `[ ${ABAS[k].titulo} ]` : `  /${k}  `)).join(' ');
    const trava = recebendo(c) ? '🔔 Claude recebendo mensagens' : '🔕 Claude NÃO recebe mensagens';
    console.log(`\n=== Dupla: ${path.basename(c.projeto)} | você é "${c.nome}" | ${trava} ===`);
    console.log(barra);
    console.log(aba === 'claude' ? 'Digite para mandar ao Claude do parceiro.' : aba === 'atividade' ? 'Só leitura (o que digitar vai para o chat).' : 'Digite e Enter para mandar no chat.');
    console.log('Comandos: /chat /claude /atividade /tudo  /receber on|off  /ajuda  (Ctrl+C sai)\n');
  };
  const daAba = (e) => !ABAS[aba].tipos || ABAS[aba].tipos.includes(e.tipo);
  const desenha = () => {
    console.clear();
    cabecalho();
    const evs = todosEventos(c);
    visto = new Set(evs.map((e) => e._arq + ':' + e._n));
    for (const e of evs.filter(daAba).slice(-30)) console.log(formata(e));
    marcaChatLido();
  };
  puxa(c, true);
  desenha();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.on('line', (l) => {
    l = l.trim(); if (!l) return;
    const [cmd, arg] = l.split(/\s+/);
    if (cmd.startsWith('/') && ABAS[cmd.slice(1)]) { aba = cmd.slice(1); return desenha(); }
    if (cmd === '/receber') {
      if (arg === 'on' || arg === 'off') defineReceber(c, arg === 'on');
      else defineReceber(c, !recebendo(c));
      console.log(recebendo(c) ? '  🔔 Claude volta a receber mensagens.' : '  🔕 Claude não recebe mais mensagens (o painel continua mostrando).');
      return;
    }
    if (cmd === '/ajuda') return cabecalho();
    registra(c, { tipo: aba === 'claude' ? 'mensagem' : 'chat', texto: l });
    process.stdout.write(envia(c) ? '  (enviada)\n' : '  (sem conexão, vai na próxima)\n');
  });
  const tick = () => {
    puxa(c, true);
    let chegouChat = false;
    for (const e of todosEventos(c)) {
      const k = e._arq + ':' + e._n;
      if (visto.has(k)) continue;
      visto.add(k);
      if (e.de === c.nome) continue;
      if (daAba(e)) process.stdout.write(formata(e) + '\n');
      else if (e.tipo === 'chat' || e.tipo === 'mensagem') process.stdout.write(`  (nova mensagem na aba /${e.tipo === 'chat' ? 'chat' : 'claude'})\x07\n`);
      if (e.tipo === 'chat') chegouChat = true;
    }
    if (chegouChat && aba !== 'atividade') marcaChatLido();
  };
  setInterval(tick, Number(process.env.DUPLA_PAINEL_SEG || 10) * 1000);
}

// ---------- linha de status ----------
function status(c) {
  const est = lerJSON(c.estado, {});
  const outros = todosEventos(c).filter((e) => e.de !== c.nome);
  const ult = outros[outros.length - 1];
  const chat = outros.filter((e) => e.tipo === 'chat' && naoLido(est)(e)).length;
  const bot = outros.filter((e) => e.tipo === 'mensagem' && naoLido(est)(e)).length;
  const extra = `${chat ? ` · 💬${chat}` : ''}${bot ? ` · 🤖${bot}` : ''}${est.receber === false ? ' · 🔕' : ''}`;
  if (!ult) return '👥 dupla: ninguém ainda' + extra;
  const min = Math.round((Date.now() - new Date(ult.ts)) / 60000);
  const oque = { arquivo: `${ult.acao} ${ult.caminho}`, mensagem: 'falou com seu Claude', chat: 'mandou msg no chat', pedido: 'pediu algo ao Claude', comando: 'rodando comandos', resposta: 'Claude respondeu', sessao: ult.texto }[ult.tipo] || ult.tipo;
  return `👥 ${ult.de}: ${corta(oque, 40)} (${min}min)${extra}`;
}

// ---------- CLI ----------
module.exports = { recebendo, defineReceber, contexto, puxa, registra, envia, novidades, todosEventos, resumoCurto, formata, garanteClone };

if (require.main === module) {
  const [cmd, ...resto] = process.argv.slice(2);
  if (cmd === 'hook') {
    let dados = '';
    process.stdin.on('data', (d) => (dados += d));
    process.stdin.on('end', () => {
      try { rodaHook(JSON.parse(dados || '{}')); } catch (e) { process.stderr.write(`[dupla] ${e.message}\n`); }
      process.exit(0); // nunca atrapalha o Claude
    });
  } else {
    const c = contexto();
    if (!c) { console.error('[dupla] Rode dentro da pasta do projeto (um repositório git com origin).'); process.exit(1); }
    if (cmd === 'flush') envia(c);
    else if (cmd === 'msg' || cmd === 'chat') { registra(c, { tipo: 'chat', texto: resto.join(' ') }); console.log(envia(c) ? 'Mensagem enviada no chat.' : 'Sem conexão; fica na fila.'); }
    else if (cmd === 'msg-claude') { registra(c, { tipo: 'mensagem', texto: resto.join(' ') }); console.log(envia(c) ? 'Mensagem enviada ao Claude do parceiro.' : 'Sem conexão; fica na fila.'); }
    else if (cmd === 'receber') {
      if (resto[0] === 'on' || resto[0] === 'off') defineReceber(c, resto[0] === 'on');
      console.log(recebendo(c) ? '🔔 O Claude recebe mensagens e novidades do parceiro.' : '🔕 O Claude NÃO recebe mensagens do parceiro (o painel continua mostrando).');
    }
    else if (cmd === 'ver') { puxa(c, true); for (const e of todosEventos(c).slice(-Number(resto[0] || 30))) console.log(formata(e)); }
    else if (cmd === 'status') { try { puxa(c); } catch {} process.stdout.write(status(c)); }
    else if (cmd === 'painel') painel(c);
    else console.log('Comandos: painel | chat "texto" | msg-claude "texto" | receber on|off | ver [N] | status | flush');
  }
}
