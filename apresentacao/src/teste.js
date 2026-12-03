import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';

// Teste de 2 slides (capa → plataforma → cascata de telas) com movimento contínuo:
// o mesmo notebook e o mesmo celular ficam numa camada única e viajam entre os slides.

gsap.registerPlugin(SplitText, CustomEase);
gsap.ticker.lagSmoothing(0);
CustomEase.create('entra', '0.16, 1, 0.3, 1');      // desacelera longo (expo out suave)
CustomEase.create('viaja', '0.7, 0, 0.2, 1');       // arranca e pousa devagar

const $ = s => document.querySelector(s);
const palco = $('#palco');
function ajustar() {
  const e = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${e})`;
}
addEventListener('resize', ajustar); ajustar();

const mac = $('.pos.mac'), fone = $('.pos.fone'), brilho = $('.brilho');
const telaMac = mac.querySelector('.tela');
const [imgA, imgB] = telaMac.querySelectorAll('img');
const capa = $('#t-capa'), plat = $('#t-plataforma');
const secao = $('#secao');

gsap.set([mac, fone], { xPercent: -50, yPercent: -50, transformPerspective: 0 });

const POSE = {
  capa: {
    mac: { x: 0, y: 228, z: 0, rotationX: -5, rotationY: 0, rotationZ: 0, scale: 1, autoAlpha: 1 },
    fone: { x: 590, y: 262, z: 60, rotationX: 2, rotationY: -18, rotationZ: -7, scale: 1, autoAlpha: 1 },
    brilho: { x: 0, y: 300, autoAlpha: 1 },
  },
  plataforma: {
    mac: { x: 345, y: 58, z: 0, rotationX: 4, rotationY: -19, rotationZ: 0, scale: 0.9, autoAlpha: 1 },
    fone: { x: 1050, y: 330, z: -200, rotationX: 2, rotationY: -55, rotationZ: -12, scale: 0.9, autoAlpha: 0 },
    brilho: { x: 360, y: 120, autoAlpha: 0.7 },
  },
};

/* deriva lenta: o aparelho nunca fica totalmente parado */
gsap.fromTo(mac.querySelector('.deriva'), { rotationY: -2.2, y: 6 }, { rotationY: 2.2, y: -6, duration: 7, ease: 'sine.inOut', yoyo: true, repeat: -1 });
gsap.fromTo(fone.querySelector('.deriva'), { rotationY: 3, rotationZ: -1, y: -8 }, { rotationY: -3, rotationZ: 1, y: 8, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });

/* texto */
const partes = new Map();
function palavras(el) {
  if (!partes.has(el)) partes.set(el, new SplitText(el, { type: 'lines,words', mask: 'lines' }));
  return partes.get(el).words;
}
function textoEntra(tl, els, t) {
  els.forEach((el, i) => {
    if (el.matches('h1, h2, .sub')) tl.fromTo(palavras(el), { yPercent: 115 }, { yPercent: 0, duration: 1.2, ease: 'entra', stagger: 0.035 }, t + i * 0.18);
    else tl.fromTo(el, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'entra' }, t + i * 0.18);
  });
}
function textoSai(tl, els, t) {
  els.forEach((el, i) => {
    if (el.matches('h1, h2, .sub')) tl.to(palavras(el), { yPercent: -115, duration: 0.6, ease: 'power2.in', stagger: 0.012 }, t + i * 0.05);
    else tl.to(el, { autoAlpha: 0, y: -16, duration: 0.5, ease: 'power2.in' }, t + i * 0.05);
  });
}

/* tela do notebook: troca com fusão suave */
let ciclo = null;
function trocarTela(src, t = 0.8) {
  imgB.src = src;
  gsap.fromTo(imgB, { autoAlpha: 0, scale: 1.03 }, { autoAlpha: 1, scale: 1, duration: t, ease: 'power2.out', onComplete: () => {
    imgA.src = src; gsap.set(imgB, { autoAlpha: 0 });
  } });
}

/* ---------- roteiro ---------- */
let etapa = -1;
const etapas = [
  // 0: capa (chegada)
  () => {
    capa.classList.add('ativo');
    secao.innerHTML = '';
    const tl = gsap.timeline();
    tl.fromTo(mac, { ...POSE.capa.mac, y: POSE.capa.mac.y + 560, rotationX: -34, autoAlpha: 0 }, { ...POSE.capa.mac, duration: 2.6, ease: 'entra' }, 0.2)
      .fromTo(mac.querySelector('.apagada'), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.9, ease: 'power1.inOut' }, 1.5)
      .fromTo(brilho, { autoAlpha: 0, x: 0, y: 420 }, { ...POSE.capa.brilho, duration: 2.4, ease: 'power2.out' }, 0.6)
      .fromTo(fone, { ...POSE.capa.fone, x: POSE.capa.fone.x + 420, rotationY: -62, autoAlpha: 0 }, { ...POSE.capa.fone, duration: 2.2, ease: 'entra' }, 1.0);
    textoEntra(tl, [capa.querySelector('h1'), capa.querySelector('.sub'), capa.querySelector('.assinatura')], 0.35);
    return tl;
  },
  // 1: capa → plataforma (o notebook viaja; o celular sai pela direita)
  () => {
    const tl = gsap.timeline();
    textoSai(tl, [capa.querySelector('h1'), capa.querySelector('.sub'), capa.querySelector('.assinatura')], 0);
    tl.to(mac, { ...POSE.plataforma.mac, duration: 2.2, ease: 'viaja' }, 0.15)
      .to(fone, { ...POSE.plataforma.fone, duration: 1.5, ease: 'power2.in' }, 0.05)
      .to(brilho, { ...POSE.plataforma.brilho, duration: 2.2, ease: 'viaja' }, 0.15)
      .add(() => { capa.classList.remove('ativo'); plat.classList.add('ativo'); secao.innerHTML = '<b>A solução</b>06 / 10'; }, 0.75)
      .add(() => trocarTela('locais/telas/perguntar-dark.png', 1.0), 1.1);
    const etq = [...plat.querySelectorAll('.etiqueta')];
    gsap.set([plat.querySelector('h2'), plat.querySelector('.sub')], { autoAlpha: 1 });
    textoEntra(tl, [plat.querySelector('h2'), plat.querySelector('.sub')], 0.9);
    tl.fromTo(etq, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.9, ease: 'entra', stagger: 0.08 }, 1.5);
    let i = 0;
    const acender = () => { etq.forEach((e, k) => e.classList.toggle('ativa', k === i)); };
    tl.add(acender, 1.4);
    tl.add(() => {
      ciclo = setInterval(() => {
        i = (i + 1) % etq.length;
        acender();
        trocarTela(`locais/telas/${etq[i].dataset.tela}-dark.png`);
      }, 3000);
    }, 1.4);
    return tl;
  },
  // 2: a tela do notebook se abre em cascata (ref. C)
  () => {
    clearInterval(ciclo);
    plat.querySelectorAll('.etiqueta').forEach(e => e.classList.remove('ativa'));
    const tl = gsap.timeline();
    const r = telaMac.getBoundingClientRect(), p = palco.getBoundingClientRect(), e = p.width / 1920;
    const cx = (r.left + r.width / 2 - p.left) / e, cy = (r.top + r.height / 2 - p.top) / e, w = r.width / e;
    const imgs = [...document.querySelectorAll('.cascata img')];
    imgs.forEach((img, k) => {
      gsap.set(img, { x: cx - 380, y: cy - 237, scale: w / 760, rotationY: -19, rotationX: 4, z: 0, autoAlpha: 0 });
      tl.to(img, { autoAlpha: 1, duration: 0.25 }, 0.35 + k * 0.04)
        .to(img, { x: 750 + k * 112, y: 150 + k * 98, z: k * 70, scale: 0.86, rotationY: -24, rotationX: 7, duration: 1.8, ease: 'viaja' }, 0.4 + k * 0.1);
    });
    tl.to(mac, { x: 230, y: 160, z: -700, rotationY: -30, autoAlpha: 0, duration: 1.6, ease: 'viaja' }, 0.3)
      .to(brilho, { x: 520, y: 40, autoAlpha: 0.5, duration: 1.8, ease: 'viaja' }, 0.3);
    return tl;
  },
];

let tlAtual = null;
function avancar() {
  if (etapa >= etapas.length - 1) return;
  tlAtual?.progress(1);
  etapa++;
  tlAtual = etapas[etapa]();
}
addEventListener('keydown', ev => { if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(ev.key)) { ev.preventDefault(); avancar(); } });
addEventListener('click', avancar);

gsap.set([mac, fone, brilho], { autoAlpha: 0 });
window.__teste = { avancar };
if (!location.search.includes('gravar')) document.fonts.ready.then(avancar);
