import { gsap } from 'gsap';
import { criarLaminas } from './laminas.js';

// Protótipo: capa (lâminas de vidro em destaque) → A mudança (as lâminas descem e viram fundo)
// → plataforma (fundo de vidro canelado atrás dos prints planos). ?gravar começa no preto (ferramentas/gravar.mjs).

const q = new URLSearchParams(location.search);
gsap.ticker.lagSmoothing(0); // no Chromium sem GPU os quadros são lentos; sem isso as animações andam em câmera lenta
const palco = document.getElementById('palco');
function ajustar() {
  const e = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${e})`;
}
addEventListener('resize', ajustar); ajustar();

const laminas = criarLaminas(document.getElementById('gl'));
const slides = { capa: document.getElementById('s-capa'), mudanca: document.getElementById('s-mudanca'), plat: document.getElementById('s-plataforma') };
const plat = slides.plat;
const abas = [...plat.querySelectorAll('.abas li')];
const telas = [...plat.querySelectorAll('.tela')];

/* ---------- telas: um só conjunto de números, interpolado entre a visão geral e o foco ---------- */
const GERAL = { x: 1500, y: 545, rx: 52, rz: -28 };
const GRADE = [[-390, -265], [390, -265], [-780, 265], [0, 265], [780, 265]];
const FOCO = { x: 1530, y: 700, s: 1 };
const PEQ = 740 / 1600; // as telas têm 1600 px (nítidas no foco) e encolhem na visão geral
const st = telas.map((_, i) => ({ x: GERAL.x, y: GERAL.y, z: -700, rx: GERAL.rx, rz: GERAL.rz, s: PEQ, gx: GRADE[i][0] / PEQ, gy: GRADE[i][1] / PEQ, o: 0 }));
function pintar(i) {
  const s = st[i];
  telas[i].style.transform = `translate3d(${s.x}px, ${s.y}px, ${s.z}px) rotateX(${s.rx}deg) rotateZ(${s.rz}deg) scale(${s.s}) translate(${s.gx}px, ${s.gy}px)`;
  telas[i].style.opacity = s.o;
}
telas.forEach((_, i) => pintar(i));
const geral = i => ({ x: GERAL.x, y: GERAL.y, z: 0, rx: GERAL.rx, rz: GERAL.rz, s: PEQ, gx: GRADE[i][0] / PEQ, gy: GRADE[i][1] / PEQ, o: 1 });

function irTelas(foco, entrada) {
  telas.forEach((el, i) => {
    let alvo;
    if (foco < 0) alvo = geral(i);
    else if (i === foco) alvo = { x: FOCO.x, y: FOCO.y, z: 0, rx: 0, rz: 0, s: FOCO.s, gx: 0, gy: 0, o: 1 };
    else alvo = { ...geral(i), z: -260, o: 0 };
    el.style.zIndex = i === foco ? 2 : 1;
    gsap.to(st[i], { ...alvo, duration: entrada ? 1.6 : 1.15, delay: entrada ? 0.25 + i * 0.09 : (i === foco ? 0.05 : 0),
      ease: entrada ? 'power3.out' : 'power3.inOut', overwrite: true, onUpdate: () => pintar(i) });
  });
  abas.forEach((li, i) => li.classList.toggle('on', foco < 0 || i === foco));
}

/* ---------- etapas ---------- */
const etapas = [{ s: 'capa' }, { s: 'mudanca' }, { s: 'plat', k: -1 }, ...telas.map((_, k) => ({ s: 'plat', k }))];
let atual = -1;

function mostrar(id, el) {
  el.classList.add('ativo');
  gsap.fromTo(el.querySelectorAll('.anima'), { y: 30, opacity: 0 },
    { y: 0, opacity: 1, duration: 1.2, stagger: 0.1, ease: 'power3.out', delay: id === 'capa' ? 1.0 : 0.55 });
}
function esconder(el) {
  gsap.to(el.querySelectorAll('.anima'), { opacity: 0, duration: 0.45, overwrite: true, onComplete: () => el.classList.remove('ativo') });
}

function ir(n) {
  if (n < 0 || n >= etapas.length || n === atual) return;
  const de = etapas[atual], para = etapas[n];
  if (para.s !== de?.s) {
    if (de) esconder(slides[de.s]);
    mostrar(para.s, slides[para.s]);
    if (para.s === 'capa') { if (!de) laminas.entrar(); else laminas.pose('capa'); }
    if (para.s === 'mudanca') laminas.pose('fundo', 2.2);
    if (para.s === 'plat') {
      laminas.pose('canto', 1.8);
      if (para.k >= 0) telas.forEach((_, i) => Object.assign(st[i], geral(i), { z: -700, o: 0 }));
      irTelas(para.k, true);
    }
    if (de?.s === 'plat') telas.forEach((_, i) => gsap.to(st[i], { o: 0, duration: 0.4, overwrite: true, onUpdate: () => pintar(i) }));
  } else if (para.s === 'plat') irTelas(para.k, false);
  atual = n;
}

addEventListener('keydown', ev => {
  if (['ArrowRight', ' ', 'PageDown'].includes(ev.key)) ir(atual + 1);
  if (['ArrowLeft', 'PageUp'].includes(ev.key)) ir(atual - 1);
  if (ev.key === 'f') document.documentElement.requestFullscreen?.();
});
palco.addEventListener('click', () => ir(atual + 1));

window.__teste = { avancar: () => ir(atual + 1) };
if (!q.has('gravar')) ir(0);
