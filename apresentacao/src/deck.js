import { gsap } from 'gsap';
import { criarVidro } from './vidro.js';
import { criarParede } from './parede.js';

// Deck "Impulso nos Reels". O fio visual é o Reel de vidro (src/vidro.js): vazio na capa, recua e vira o feed
// (parede apagada), o feed se enche de Reels reais (src/parede.js), e no fim o vidro volta com um criativo dentro.
// Teclas: → / espaço avançam, ← volta, F tela cheia. ?q=0.6 baixa a resolução do vidro se a máquina engasgar.
// ?gravar começa no preto (ferramentas/gravar.mjs chama window.__teste.avancar).

gsap.ticker.lagSmoothing(0);
const q = new URLSearchParams(location.search);
const palco = document.getElementById('palco');
function ajustar() {
  const e = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${e})`;
}
addEventListener('resize', ajustar); ajustar();

const vidro = criarVidro(document.getElementById('vidro'), { escala: +(q.get('q') || 0.8), fixa: q.has('q') });
const parede = criarParede(document.getElementById('parede'));

/* ---------- plataforma: telas planas, visão geral em perspectiva → uma tela em foco ---------- */
const plat = document.getElementById('s-plataforma');
const abas = [...plat.querySelectorAll('.abas li')];
const telas = [...plat.querySelectorAll('.tela')];
const GERAL = { x: 1500, y: 545, rx: 52, rz: -28 };
const GRADE = [[-390, -265], [390, -265], [-780, 265], [0, 265], [780, 265]];
const FOCO = { x: 1170, y: 560, s: 0.79 };   // tela inteira à direita do texto (538 a 1802 px), sem cortar
const PEQ = 740 / 1600;
const geral = i => ({ x: GERAL.x, y: GERAL.y, z: 0, rx: GERAL.rx, rz: GERAL.rz, s: PEQ, gx: GRADE[i][0] / PEQ, gy: GRADE[i][1] / PEQ, o: 1 });
const st = telas.map((_, i) => ({ ...geral(i), z: -700, o: 0 }));
function pintar(i) {
  const s = st[i];
  telas[i].style.transform = `translate3d(${s.x}px, ${s.y}px, ${s.z}px) rotateX(${s.rx}deg) rotateZ(${s.rz}deg) scale(${s.s}) translate(${s.gx}px, ${s.gy}px)`;
  telas[i].style.opacity = s.o;
}
telas.forEach((_, i) => pintar(i));
function irTelas(foco, entrada) {
  telas.forEach((el, i) => {
    let alvo;
    if (foco < 0) alvo = geral(i);
    else if (i === foco) alvo = { x: FOCO.x, y: FOCO.y, z: 0, rx: 0, rz: 0, s: FOCO.s, gx: 0, gy: 0, o: 1 };
    else alvo = { ...geral(i), z: -260, o: 0 };
    if (entrada) Object.assign(st[i], geral(i), { z: -700, o: 0 });
    el.style.zIndex = i === foco ? 2 : 1;
    gsap.to(st[i], { ...alvo, duration: entrada ? 1.6 : 1.15, delay: entrada ? 0.3 + i * 0.09 : (i === foco ? 0.05 : 0),
      ease: entrada ? 'power3.out' : 'power3.inOut', overwrite: true, onUpdate: () => pintar(i) });
  });
  abas.forEach((li, i) => li.classList.toggle('on', foco < 0 || i === foco));
}
function sumirTelas() { telas.forEach((_, i) => gsap.to(st[i], { o: 0, duration: 0.4, overwrite: true, onUpdate: () => pintar(i) })); }

/* ---------- slide de leitura: a agulha cruza a faixa de quadros, a onda e a fala ---------- */
// centros dos 8 quadros na tela e o tempo de cada um no vídeo (s): o eixo é o da faixa, não linear no tempo
const QX = [0, 1, 2, 3, 4, 5, 6, 7].map(i => 215 + i * 1490 / 7), QT = [0, 1, 2, 3, 44.64, 66.96, 109.6, 111.1];
const X0 = 120, X1 = 1800;   // começo e fim da faixa e da onda: a agulha vai de ponta a ponta
const tempoEm = x => { if (x <= QX[0]) return 0; for (let i = 0; i < 7; i++) if (x <= QX[i + 1]) return QT[i] + (QT[i + 1] - QT[i]) * (x - QX[i]) / (QX[i + 1] - QX[i]); return QT[7]; };
const xEm = t => { for (let i = 0; i < 7; i++) if (t <= QT[i + 1]) return QX[i] + (QX[i + 1] - QX[i]) * (t - QT[i]) / (QT[i + 1] - QT[i]); return QX[7]; };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function leitura(el, k, entrando) {
  const agulha = el.querySelector('.cabeca-l'), badge = agulha.querySelector('b');
  const figs = [...el.querySelectorAll('.faixa-l figure')], palavras = [...el.querySelectorAll('.fala-l span')];
  const barras = [...el.querySelectorAll('.onda-l i')], bx = barras.map((_, i) => 120 + (i + 0.5) * 1680 / barras.length);
  const pos = { x: X0 };
  const pintar = () => {
    agulha.style.left = `${pos.x}px`; badge.textContent = mmss(tempoEm(pos.x));
    figs.forEach((f, i) => f.classList.toggle('lit', pos.x >= QX[i] - 4 && k === 1));
    const t = tempoEm(pos.x);   // o gancho dura ~5 s: as palavras acendem nesse trecho, como karaokê
    palavras.forEach((p, i) => p.classList.toggle('dita', k >= 1 && t >= (i / palavras.length) * 5.0));
    barras.forEach((b, i) => b.classList.toggle('ouvida', k === 1 && bx[i] <= pos.x));   // a onda acende atrás da agulha
  };
  gsap.killTweensOf(pos);
  if (entrando && k === 0) {
    // o cartão do Reel pousa no lugar do 3º quadro; os outros quadros saem de trás dele para os seus lugares
    const faixa = el.querySelector('.faixa-l'), passo = 1490 / 7;
    const pousa = cartaoVoando ? 1.32 : 0.35;
    gsap.set(faixa, { opacity: 1, y: 0 });
    figs.forEach((f, i) => {
      gsap.killTweensOf(f);
      if (i === 2) { gsap.set(f, { x: 0, opacity: 0, zIndex: 2 }); gsap.to(f, { opacity: 1, duration: cartaoVoando ? 0.08 : 0.4, delay: pousa }); return; }
      gsap.set(f, { x: (2 - i) * passo, opacity: 0, zIndex: 1, scale: 0.94 });
      gsap.to(f, { x: 0, scale: 1, opacity: 1, duration: 0.9, ease: 'power3.out', delay: pousa + 0.12 + Math.abs(i - 2) * 0.05 });
    });
  } else if (entrando) {   // entrou direto na segunda etapa (voltando ou pulando): faixa já montada
    gsap.to(el.querySelector('.faixa-l'), { opacity: 1, y: 0, duration: 0.6, delay: 0.3 });
    figs.forEach(f => { gsap.killTweensOf(f); gsap.set(f, { x: 0, scale: 1, opacity: 1 }); });
  }
  el.classList.toggle('passo-0', k === 0);
  pos.x = X0; pintar();
  if (k === 1) {   // áudio e fala: a onda se desenha e a agulha cruza tudo em velocidade constante
    gsap.fromTo(barras, { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: 'power2.out', stagger: 0.0035, delay: 0.3 });
    gsap.to(pos, { x: X1, duration: 2.9, delay: 1.0, ease: 'none', onUpdate: pintar });
  }
}

/* ---------- slide do Gemini: os quadros vão da faixa para o mosaico de entrada e voltam à faixa com as marcas ---------- */
const MOSAICO = i => ({ x: 120 + (i % 4) * (95 + 12), y: 262 + Math.floor(i / 4) * (169 + 12), scale: 0.5 });
const FAIXA = i => ({ x: 120 + i * 1490 / 7, y: 285, scale: 1 });
function gemini(el, k, entrando, vindoDaLeitura) {
  const anterior = el._k ?? -1; el._k = k;
  const figs = [...el.querySelectorAll('.gm-quadros figure')];
  const fios = [...el.querySelectorAll('.gm-fios path')], linhas = [...el.querySelectorAll('.gm-json .j')];
  const chaves = [...el.querySelectorAll('.grupos-l .chave')], chips = [...el.querySelectorAll('.grupos-l .chip-l')];
  gsap.killTweensOf([...figs, ...fios, ...linhas, ...chaves, ...chips]);
  const naFaixa = k >= 2;
  // quadros: mosaico de entrada (cliques 1 a 3) ou faixa (4 e 5); vindo do slide anterior, saem do lugar da faixa
  figs.forEach((f, i) => {
    const alvo = naFaixa ? FAIXA(i) : MOSAICO(i);
    if (entrando && !naFaixa && vindoDaLeitura) gsap.set(f, { ...FAIXA(i), opacity: 1 });
    else if (entrando) gsap.set(f, { ...alvo, opacity: 0 });
    gsap.to(f, { ...alvo, opacity: 1, duration: entrando && vindoDaLeitura ? 1.1 : 0.9, ease: 'power3.inOut', delay: i * 0.03 });
  });
  // fios de entrada se desenham no 1º clique
  if (k === 0) fios.forEach((p, i) => { const L = p.getTotalLength(); gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.7, delay: 0.9 + i * 0.15, ease: 'power2.inOut' }); });
  // resposta em JSON, linha por linha
  if (k === 1) gsap.fromTo(linhas, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.14, delay: 0.5 });
  else gsap.set(linhas, { opacity: k > 2 ? 0 : 0 });
  if (!naFaixa) { gsap.to([...chaves, ...chips], { opacity: 0, duration: 0.3 }); return; }
  if (entrando) { gsap.to([...chaves, ...chips], { opacity: 1, x: 0, y: 0, duration: 0.5, delay: 0.4 }); return; }
  // os quadros voltam à faixa e a ficha sobe para cada trecho
  const tl = gsap.timeline({ delay: 0.9 });
  tl.fromTo(chaves, { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.05 }, 0);
  tl.fromTo(chips, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' }, 0.05);
}

/* ---------- slides: o que o vidro e a parede fazem em cada etapa ---------- */
const SLIDES = [
  { id: 's-capa', vidro: 'capa', parede: 'oculto' },
  { id: 's-mudanca', vidro: 'feed', parede: 'oculto' },
  { id: 's-metodo', vidro: 'mergulho', parede: k => ['reels', 'amostra'][k] },
  { id: 's-leitura', vidro: 'vazio', parede: 'leitura', leitura: true },
  { id: 's-gemini', vidro: 'vazio', parede: 'oculto', gemini: true },
  { id: 's-achados', vidro: 'vazio', parede: 'oculto' },
  { id: 's-diagnostico', vidro: 'vazio', parede: 'oculto' },
  { id: 's-plataforma', vidro: 'canelado', parede: 'oculto', telas: true },
  { id: 's-mcp', vidro: 'vazio', parede: 'oculto' },
  { id: 's-desafios', vidro: 'desafios', parede: 'oculto' },
  { id: 's-obrigado', vidro: 'qr', parede: 'oculto' },
];
SLIDES.forEach(S => { S.el = document.getElementById(S.id); S.passos = +S.el.dataset.passos; });
const etapas = SLIDES.flatMap((S, s) => Array.from({ length: S.passos + 1 }, (_, k) => ({ s, k })));
const val = (v, k) => (typeof v === 'function' ? v(k) : v);
const visivel = (el, k) => k >= +(el.dataset.de || 0) && k <= (el.dataset.ate != null ? +el.dataset.ate : 99);

let poseAtual = null, paredeAtual = 'oculto', capaVista = false, cartaoVoando = false;
function fundo(S, k) {
  const pv = val(S.vidro, k), pp = val(S.parede, k);
  if (vidro && pv !== poseAtual) {
    if (pv === 'capa' && !capaVista) vidro.entrarCapa();
    else if (pv === 'fileira' && poseAtual !== 'destaque') vidro.sequencia([['semente', 0.4, 1.0], ['fileira', 1.5, 1.7]]);   // um vidro se divide em seis
    else vidro.pose(pv, pv === 'mergulho' ? 1.5 : pv === 'feed' ? 1.9 : 1.7);
    poseAtual = pv; if (pv === 'capa') capaVista = true;
  }
  cartaoVoando = false;
  if (pp !== paredeAtual) { cartaoVoando = parede.aplicar(pp) === true; paredeAtual = pp; }
}

function contar(el) {
  el.querySelectorAll('[data-conta]').forEach(n => {
    const fim = +n.dataset.conta, o = { v: 0 };
    n.textContent = '0';
    gsap.to(o, { v: fim, duration: 1.8, ease: 'power3.out', delay: 0.6, onUpdate: () => { n.textContent = Math.round(o.v).toLocaleString('pt-BR'); } });
  });
}

function mostrar(S, k, entrando, primeiro) {
  const el = S.el;
  el.classList.add('ativo');
  const itens = [...el.querySelectorAll('.anima:not([data-manual])')];   // data-manual: animado à parte (faixa de quadros)
  const sai = itens.filter(e => !visivel(e, k)), entra = itens.filter(e => visivel(e, k) && (entrando || +gsap.getProperty(e, 'opacity') < 0.99));
  gsap.to(sai, { opacity: 0, y: -14, duration: 0.4, ease: 'power2.in', overwrite: true });
  // data-atraso: espera o vidro terminar de se mover antes de o texto entrar
  const atrasoBase = primeiro ? 1.1 : entrando ? 0.45 : 0.3;
  entra.forEach((e, i) => gsap.fromTo(e, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out',
    delay: (e.dataset.atraso ? +e.dataset.atraso : atrasoBase) + i * 0.09, overwrite: true }));
  const barras = entra.flatMap(e => [...e.querySelectorAll('.barra u, .cmp-linha u, .conc-l u, .chip-l u')]).filter((u, i, a) => a.indexOf(u) === i);
  if (barras.length) gsap.fromTo(barras, { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.out', stagger: 0.07, delay: entrando ? 0.9 : 0.6 });
  if (entrando) {
    if (S.id === 's-metodo' && k === 0) contar(el);
  }
  if (S.telas) irTelas(k - 1, entrando);
  fundo(S, k);
  if (S.leitura) leitura(el, k, entrando);
  if (S.gemini) gemini(el, k, entrando, vindoDe === 's-leitura');
}
function esconder(S) {
  const el = S.el;
  gsap.to(el.querySelectorAll('.anima'), { opacity: 0, duration: 0.4, ease: 'power2.in', overwrite: true,
    onComplete: () => { if (SLIDES[etapas[atual]?.s] !== S) el.classList.remove('ativo'); } });
  if (S.telas) sumirTelas();
}

let atual = -1;
let vindoDe = null;   // id do slide anterior (o do Gemini continua os quadros do slide de leitura)
function ir(n) {
  if (n < 0 || n >= etapas.length || n === atual) return;
  const de = etapas[atual], para = etapas[n];
  const Sde = de && SLIDES[de.s], Spara = SLIDES[para.s];
  const primeiro = !de;
  atual = n;
  vindoDe = Sde?.id ?? null;
  if (Sde !== Spara) { if (Sde) esconder(Sde); mostrar(Spara, para.k, true, primeiro); }
  else mostrar(Spara, para.k, false, false);
}

addEventListener('keydown', ev => {
  if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(ev.key)) { ev.preventDefault(); ir(atual + 1); }
  if (['ArrowLeft', 'PageUp', 'Backspace'].includes(ev.key)) { ev.preventDefault(); ir(atual - 1); }
  if (ev.key === 'f' || ev.key === 'F') document.documentElement.requestFullscreen?.();
});
palco.addEventListener('click', () => ir(atual + 1));
window.__teste = { avancar: () => ir(atual + 1), etapas: etapas.length };
if (!q.has('gravar')) ir(+(q.get('etapa') || 0));
