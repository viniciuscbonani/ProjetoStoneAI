// Um print por etapa do deck. Uso: node ferramentas/prints.mjs URL PASTA [etapas] [espera_ms]
import { abrir } from './comum.mjs';
import { mkdirSync } from 'node:fs';
const [url, out, etapas = '18', espera = '4200'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await abrir();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const erros = []; p.on('pageerror', e => erros.push(e.message));
await p.goto(url); await p.waitForTimeout(+espera + 1500);
for (let n = 0; n < +etapas; n++) {
  if (n) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(+espera); }
  await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}.jpg`, quality: 85 });
}
console.log('prints', etapas, 'erros', JSON.stringify(erros)); await b.close();
