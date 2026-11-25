// Grava o deck quadro a quadro com o relógio da página controlado (vídeo liso mesmo em máquina lenta).
// Abra com ?gravar para começar no preto e avançar pelo roteiro.
// Uso: node ferramentas/gravar.mjs URL PASTA "5,6.5,4"   (segundos em cada etapa)
// Depois: ffmpeg -framerate 30 -i PASTA/%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 16 saida.mp4
import { abrir } from './comum.mjs';
import { mkdirSync } from 'node:fs';
const [url, out, roteiro] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await abrir();
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await p.clock.install({ time: new Date('2026-11-25T09:00:00') });
await p.goto(url);
await p.waitForFunction(() => window.__teste && [...document.images].every(i => i.complete) && document.fonts.status === 'loaded');
await p.clock.pauseAt(new Date('2026-11-25T09:01:00'));
let n = 0;
for (const seg of roteiro.split(',').map(Number)) {
  await p.evaluate(() => window.__teste.avancar());
  for (let f = 0; f < Math.round(seg * 30); f++) { await p.clock.runFor(1000 / 30); await p.screenshot({ path: `${out}/${String(n++).padStart(5, '0')}.jpg`, quality: 92 }); }
}
console.log('quadros', n); await b.close();
