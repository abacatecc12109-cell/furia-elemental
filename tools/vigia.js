// Vigia do servidor: liga o server.js e, de tempos em tempos, pega as novidades do GitHub (branch main).
// - Mudou só o jogo (index.html, js/...): o servidor já entrega os arquivos novos; basta recarregar a página.
// - Mudou o server.js: o servidor é reiniciado sozinho (quem estiver jogando online cai e precisa entrar de novo).
// - Se o servidor cair por erro, ele é ligado de novo.
// Uso: node tools/vigia.js   (PORT é repassada para o server.js; VIGIA_MIN = minutos entre checagens, padrão 1)
const { spawn, execFile } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BRANCH = 'main';
const EVERY = Math.max(0.25, +process.env.VIGIA_MIN || 1) * 60 * 1000;

const hora = () => new Date().toLocaleTimeString('pt-BR');
const log = (msg) => console.log(`[${hora()}] ${msg}`);

function git(args) {
  return new Promise((ok) => {
    execFile('git', args, { cwd: ROOT, windowsHide: true, timeout: 60000 }, (err, out, errOut) => {
      ok({ err, out: String(out || '').trim(), errOut: String(errOut || '').trim() });
    });
  });
}

// ---------- servidor ----------
let server = null, parando = false;
function ligar() {
  server = spawn(process.execPath, ['server.js'], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit', 'ipc'], windowsHide: true });
  const este = server;
  este.on('exit', (code) => {
    if (server !== este || parando) return;
    log(`O servidor parou (código ${code}). Ligando de novo em 3 segundos...`);
    setTimeout(() => { if (server === este) ligar(); }, 3000);
  });
}
function reiniciar() {
  return new Promise((ok) => {
    const velho = server;
    parando = true;
    const fim = () => { parando = false; ligar(); ok(); };
    if (!velho || velho.exitCode !== null) return fim();
    const t = setTimeout(() => { try { velho.kill(); } catch (e) {} }, 3000);
    velho.once('exit', () => { clearTimeout(t); setTimeout(fim, 500); });
    try { velho.send('sair'); } catch (e) { velho.kill(); }
  });
}

// ---------- atualização ----------
let semGit = false, avisouBranch = false, avisouLocal = false;
let semRepo = false;
async function checar(primeira) {
  if (primeira) {
    const r = await git(['rev-parse', '--is-inside-work-tree']);
    if (r.err && r.err.code === 'ENOENT') { semGit = true; return; }
    if (r.err) { semRepo = true; return; }
  }
  const f = await git(['fetch', '--quiet', 'origin', BRANCH]);
  if (f.err) {
    if (f.err.code === 'ENOENT') { semGit = true; return; }
    log('Não consegui falar com o GitHub agora (sem internet?). Tento de novo depois.');
    return;
  }
  const br = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).out;
  if (br !== BRANCH) {
    if (!avisouBranch) log(`Esta pasta está na branch "${br}", não na "${BRANCH}". Não vou atualizar sozinho (rode: git checkout ${BRANCH}).`);
    avisouBranch = true;
    return;
  }
  avisouBranch = false;
  const antes = (await git(['rev-parse', 'HEAD'])).out;
  const novo = (await git(['rev-parse', 'FETCH_HEAD'])).out;
  if (!antes || !novo || antes === novo) return;
  // só avança se o que está no PC já faz parte do que está no GitHub (nunca apaga nada seu)
  const anc = await git(['merge-base', '--is-ancestor', antes, novo]);
  if (anc.err) {
    if (!avisouLocal) log('Esta pasta tem commits que não estão no GitHub. Não vou atualizar sozinho para não perder nada.');
    avisouLocal = true;
    return;
  }
  const m = await git(['merge', '--ff-only', '--quiet', novo]);
  if (m.err) {
    if (!avisouLocal) log('Não consegui atualizar: tem arquivo mexido aqui no PC que a versão nova também muda.\n' + (m.errOut || ''));
    avisouLocal = true;
    return;
  }
  avisouLocal = false;
  const mudou = (await git(['diff', '--name-only', antes, novo])).out.split('\n').filter(Boolean);
  const titulo = (await git(['log', '-1', '--format=%s', novo])).out;
  log(`Versão nova baixada: "${titulo}" (${mudou.length} arquivo(s)).`);
  if (!primeira && mudou.includes('server.js')) {
    log('O server.js mudou: reiniciando o servidor...');
    await reiniciar();
  } else if (!primeira) {
    log('Recarregue a página do jogo (F5) para ver a novidade.');
  }
  if (!primeira && mudou.includes('tools/vigia.js')) log('Obs.: o próprio vigia mudou. Feche e abra o iniciar-online.bat quando der.');
}

(async () => {
  log('Procurando atualização no GitHub antes de ligar...');
  await checar(true);
  if (semGit) log('Git não encontrado: o servidor vai rodar, mas sem atualizar sozinho. Instale em https://git-scm.com e abra de novo.');
  if (semRepo) log('Esta pasta não é uma cópia do GitHub (git clone): o servidor vai rodar, mas sem atualizar sozinho.');
  ligar();
  if (semGit || semRepo) return;
  log(`Vou olhar o GitHub a cada ${EVERY / 60000} minuto(s).`);
  let ocupado = false;
  setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try { await checar(false); } catch (e) { log('Erro ao checar atualização: ' + e.message); }
    ocupado = false;
  }, EVERY);
})();

// fechar a janela / Ctrl+C: desliga o servidor junto
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => { parando = true; try { server && server.send('sair'); } catch (e) {} setTimeout(() => process.exit(0), 500); });
}
