// Copia só o que o navegador precisa (index.html + js/) para dist/, que a Cloudflare publica.
// Assim server.js, tools/, docs/ etc. nunca vão para a internet.
import { rmSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'js'), { recursive: true });
copyFileSync(join(root, 'index.html'), join(out, 'index.html'));
let n = 0;
for (const f of readdirSync(join(root, 'js'))) if (/^[\w-]+\.js$/.test(f)) { copyFileSync(join(root, 'js', f), join(out, 'js', f)); n++; }
console.log(`dist/ pronto: index.html + ${n} arquivos em js/`);
