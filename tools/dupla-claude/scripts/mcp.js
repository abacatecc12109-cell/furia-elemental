#!/usr/bin/env node
// Servidor MCP minimo (sem dependencias) para o Claude ler e mandar mensagens da dupla.
'use strict';
const d = require('./dupla.js');

const FERRAMENTAS = [
  {
    name: 'enviar_mensagem',
    description: 'Manda uma mensagem curta para o parceiro da dupla (a outra pessoa e o Claude dela veem).',
    inputSchema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] },
  },
  {
    name: 'novidades',
    description: 'Resumo curto do que o parceiro fez e disse desde a última leitura. Use só quando precisar.',
    inputSchema: { type: 'object', properties: { detalhado: { type: 'boolean', description: 'true = lista linha a linha (gasta mais)' } } },
  },
  {
    name: 'aguardar_mensagem',
    description: 'Espera até N segundos (máx 120) por uma mensagem nova do parceiro. Use para conversar em tempo real.',
    inputSchema: { type: 'object', properties: { segundos: { type: 'number' } } },
  },
];

const ctx = () => {
  const c = d.contexto();
  if (!c) throw new Error('Esta pasta não é um repositório git com origin; a dupla não funciona aqui.');
  return c;
};
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

async function chama(nome, a = {}) {
  const c = ctx();
  if (nome === 'enviar_mensagem') {
    const texto = String(a.texto || '').trim();
    if (!texto) return 'Mensagem vazia.';
    d.registra(c, { tipo: 'mensagem', texto: texto.slice(0, 2000) });
    return d.envia(c) ? 'Enviada.' : 'Sem conexão com o GitHub agora; ficou na fila e vai na próxima.';
  }
  if (nome !== 'enviar_mensagem' && !d.recebendo(c)) return 'O recebimento está desligado (trava 🔕). Ligue com: node tools/dupla-claude/scripts/dupla.js receber on';
  if (nome === 'novidades') {
    d.puxa(c, true);
    const evs = d.novidades(c, true);
    if (!evs.length) return 'Nada novo do parceiro.';
    return a.detalhado ? evs.slice(-60).map(d.formata).join('\n') : d.resumoCurto(evs, 15);
  }
  if (nome === 'aguardar_mensagem') {
    const fim = Date.now() + Math.min(Math.max(Number(a.segundos) || 60, 5), 120) * 1000;
    while (Date.now() < fim) {
      d.puxa(c, true);
      const msgs = d.novidades(c, true, ['mensagem']);
      if (msgs.length) return msgs.map((e) => `🤖 ${e.de}: ${e.texto}`).join('\n');
      await dorme(6000);
    }
    return 'Nenhuma mensagem nova nesse tempo.';
  }
  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

function responde(id, result, error) {
  process.stdout.write(JSON.stringify(error ? { jsonrpc: '2.0', id, error } : { jsonrpc: '2.0', id, result }) + '\n');
}

async function trata(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return; // notificacao
  try {
    if (method === 'initialize') {
      return responde(id, {
        protocolVersion: (params && params.protocolVersion) || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'dupla', version: '0.1.0' },
      });
    }
    if (method === 'ping') return responde(id, {});
    if (method === 'tools/list') return responde(id, { tools: FERRAMENTAS });
    if (method === 'tools/call') {
      try {
        const texto = await chama(params.name, params.arguments);
        return responde(id, { content: [{ type: 'text', text: texto }] });
      } catch (e) {
        return responde(id, { content: [{ type: 'text', text: `Erro: ${e.message}` }], isError: true });
      }
    }
    responde(id, null, { code: -32601, message: `Método não suportado: ${method}` });
  } catch (e) {
    responde(id, null, { code: -32603, message: e.message });
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const linha = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!linha) continue;
    let msg; try { msg = JSON.parse(linha); } catch { continue; }
    trata(msg);
  }
});
