import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { criarCena, criarCenaPlana } from './cena3d.js';

// v1 (reconstruída): símbolo 3D da Stone atravessando os slides.
gsap.registerPlugin(SplitText, CustomEase);
gsap.ticker.lagSmoothing(0);
CustomEase.create('saida', '0.16, 1, 0.3, 1');
CustomEase.create('meio', '0.65, 0, 0.35, 1');

const palco = document.getElementById('palco');
const slides = [...document.querySelectorAll('.slide')];
const fundoVerde = document.getElementById('fundo-verde');
const progresso = document.getElementById('progresso');
const num = document.getElementById('num');

let cena;
try { cena = criarCena(document.getElementById('gl')); }
catch (erro) { console.warn('Sem WebGL, usando o símbolo em 2D', erro); cena = criarCenaPlana(palco); }

function ajustar() {
  const escala = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${escala})`;
  cena.redimensionar(escala);
}
addEventListener('resize', ajustar);
ajustar();

const fmt = new Intl.NumberFormat('pt-BR', { useGrouping: 'always' });
function palavras(el, opcoes = {}) {
  if (!el) return gsap.timeline();
  const s = new SplitText(el, { type: 'lines,words', mask: 'lines' });
  return gsap.from(s.words, { yPercent: 115, duration: 1.1, ease: 'saida', stagger: opcoes.stagger ?? 0.035, ...opcoes });
}
function surgir(alvos, opcoes = {}) {
  return gsap.from(alvos, { autoAlpha: 0, y: 40, filter: 'blur(10px)', duration: 1, ease: 'saida', stagger: 0.08, ...opcoes });
}
function contar(el, opcoes = {}) {
  const ate = Number(el.dataset.ate), o = { v: 0 };
  return gsap.to(o, { v: ate, duration: opcoes.duration ?? 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = fmt.format(Math.round(o.v)); } });
}

const roteiros = {
  's-capa': {
    entrar(el, tl) {
      tl.from(el.querySelector('.logo'), { autoAlpha: 0, y: -20, duration: 1, ease: 'saida' }, 0.2)
        .from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 1, ease: 'saida' }, 0.5)
        .add(palavras(el.querySelector('h1'), { stagger: 0.045 }), 0.6)
        .add(palavras(el.querySelector('p.lead'), { stagger: 0.03 }), 1.2)
        .from(el.querySelector('.assinatura'), { autoAlpha: 0, y: 20, duration: 1, ease: 'saida' }, 1.8);
    },
    passos: [],
  },
  's-mudanca': {
    entrar(el, tl) {
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.1)
        .from(el.querySelector('.numero'), { autoAlpha: 0, scale: 0.86, filter: 'blur(24px)', transformOrigin: '0% 80%', duration: 1.6, ease: 'saida' }, 0.2)
        .add(contar(el.querySelector('.conta'), { duration: 2 }), 0.2)
        .add(palavras(el.querySelector('.texto-num h3')), 0.9)
        .from(el.querySelector('.fonte'), { autoAlpha: 0, duration: 1 }, 1.4);
      gsap.set(el.querySelectorAll('.passo'), { autoAlpha: 0 });
    },
    passos: [
      (el, tl) => { const p = el.querySelector('.algoritmo'); gsap.set(p, { autoAlpha: 1 }); tl.add(palavras(p, { stagger: 0.02 }), 0); },
      (el, tl) => {
        const h = el.querySelector('.hipoteses');
        gsap.set(h, { autoAlpha: 1 });
        const linhas = h.querySelectorAll('.hip');
        tl.to(el.querySelector('.numero'), { scale: 0.62, transformOrigin: '0% 0%', y: -20, duration: 1.2, ease: 'meio' }, 0)
          .to(el.querySelector('.texto-num'), { y: -190, scale: 0.78, transformOrigin: '0% 0%', duration: 1.2, ease: 'meio' }, 0)
          .to(el.querySelector('.algoritmo'), { y: -230, duration: 1.2, ease: 'meio' }, 0)
          .add(palavras(h.querySelector('h3'), { stagger: 0.02 }), 0.3)
          .from(linhas, { autoAlpha: 0, x: 80, duration: 0.9, ease: 'saida', stagger: 0.09 }, 0.5)
          .to(h.querySelectorAll('.risco'), { scaleX: 1, duration: 0.6, ease: 'power2.inOut', stagger: 0.12 }, 1.6)
          .to(linhas, { color: '#5f6b64', duration: 0.6, stagger: 0.12 }, 1.6)
          .from(h.querySelector('.veredito'), { autoAlpha: 0, y: 30, filter: 'blur(8px)', duration: 1, ease: 'saida' }, 2.4);
      },
    ],
  },
  's-metodo': {
    montar(el) {
      const parede = el.querySelector('.parede');
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 14 * 12; i++) {
        const t = document.createElement('div');
        t.className = 'tile';
        t.style.backgroundImage = `url(locais/reels/r${(i * 7 + (i % 5)) % 16}.jpg)`;
        frag.appendChild(t);
      }
      parede.appendChild(frag);
    },
    entrar(el, tl) {
      const tiles = el.querySelectorAll('.tile');
      gsap.set(tiles, { opacity: 0.32 });
      gsap.set(el.querySelectorAll('.passo, .passo-ficha'), { autoAlpha: 0 });
      tl.from(tiles, { opacity: 0, z: -600, rotateX: -40, duration: 1.4, ease: 'saida', stagger: { amount: 1.4, grid: [12, 14], from: 'end' } }, 0)
        .from(el.querySelector('.parede'), { rotateZ: -10, scale: 1.25, duration: 3, ease: 'saida' }, 0)
        .from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.2)
        .add(palavras(el.querySelector('h2')), 0.3)
        .add(surgir(el.querySelectorAll('.metricas .m'), { stagger: 0.15 }), 0.7)
        .from(el.querySelector('.formula'), { autoAlpha: 0, y: 20, duration: 1, ease: 'saida' }, 1.6);
      el.querySelectorAll('.metricas .conta').forEach((c, i) => tl.add(contar(c, { duration: 1.8 }), 0.75 + i * 0.15));
    },
    passos: [
      (el, tl) => {
        const tiles = [...el.querySelectorAll('.tile')];
        const ordem = tiles.map((t, i) => ({ t, r: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 })).sort((a, b) => a.r - b.r).map(o => o.t);
        const top = ordem.slice(0, 17), ctrl = ordem.slice(17, 34), resto = ordem.slice(34);
        top.forEach(t => t.classList.add('top'));
        ctrl.forEach(t => t.classList.add('controle'));
        const am = el.querySelector('.amostra');
        gsap.set(am, { autoAlpha: 1 });
        tl.to(el.querySelector('.metricas'), { autoAlpha: 0, y: -40, filter: 'blur(10px)', duration: 0.7, ease: 'power2.in' }, 0)
          .to(el.querySelector('.formula'), { autoAlpha: 0, duration: 0.5 }, 0)
          .to(resto, { opacity: 0.06, duration: 1, stagger: { amount: 0.6, from: 'random' } }, 0.1)
          .to(top, { opacity: 1, z: 60, duration: 1, ease: 'saida', stagger: { amount: 0.6, from: 'random' } }, 0.3)
          .to(ctrl, { opacity: 0.75, z: 30, duration: 1, ease: 'saida', stagger: { amount: 0.6, from: 'random' } }, 0.45)
          .add(surgir(am.querySelectorAll('.linha-am, p'), { stagger: 0.14 }), 0.7);
      },
      (el, tl) => {
        const f = el.querySelector('.ficha');
        gsap.set(f, { autoAlpha: 1 });
        tl.from(f, { autoAlpha: 0, scale: 0.6, rotateY: -30, transformPerspective: 1400, y: 60, duration: 1.1, ease: 'saida' }, 0)
          .from(f.querySelectorAll('.c, .mais'), { autoAlpha: 0, x: 24, duration: 0.6, ease: 'saida', stagger: 0.07 }, 0.4);
      },
    ],
  },
  's-achados': {
    entrar(el, tl) {
      const linhas = el.querySelectorAll('.achado');
      gsap.set([linhas[1], linhas[2], el.querySelector('.nota-achados')], { autoAlpha: 0 });
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.1)
        .add(palavras(el.querySelector('h2')), 0.2)
        .add(linhaAchado(linhas[0]), 0.7);
    },
    passos: [
      (el, tl) => { const l = el.querySelectorAll('.achado')[1]; gsap.set(l, { autoAlpha: 1 }); tl.add(linhaAchado(l), 0); },
      (el, tl) => {
        const l = el.querySelectorAll('.achado')[2]; gsap.set(l, { autoAlpha: 1 });
        const n = el.querySelector('.nota-achados'); gsap.set(n, { autoAlpha: 1 });
        tl.add(linhaAchado(l), 0).from(n, { autoAlpha: 0, y: 20, duration: 0.9, ease: 'saida' }, 1);
      },
    ],
  },
  's-diagnostico': {
    entrar(el, tl) {
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.5)
        .add(palavras(el.querySelector('h2')), 0.6);
      el.querySelectorAll('.lacuna').forEach((l, i) => {
        const t0 = 1.1 + i * 0.35, esc = l.querySelector('.escala');
        const s = +esc.dataset.stone, t = +esc.dataset.top, max = 40, pc = v => `${(v / max) * 100}%`;
        const ms = esc.querySelector('.marca.stone'), mt = esc.querySelector('.marca.top'), lig = esc.querySelector('.ligacao');
        gsap.set(ms, { left: pc(s) }); gsap.set(mt, { left: pc(t) }); gsap.set(lig, { left: pc(s), width: pc(t - s) });
        tl.from(l.querySelector('.vezes'), { autoAlpha: 0, y: 60, filter: 'blur(16px)', duration: 1.2, ease: 'saida' }, t0)
          .add(palavras(l.querySelector('h3'), { stagger: 0.03 }), t0 + 0.2)
          .from(esc.querySelector('.eixo'), { scaleX: 0, transformOrigin: '0 50%', duration: 1, ease: 'meio' }, t0 + 0.3)
          .from(ms, { autoAlpha: 0, y: 20, duration: 0.7, ease: 'saida' }, t0 + 0.6)
          .from(mt, { left: pc(s), autoAlpha: 0, duration: 1.4, ease: 'meio' }, t0 + 0.9)
          .from(lig, { scaleX: 0, duration: 1.4, ease: 'meio' }, t0 + 0.9);
      });
      tl.from(el.querySelector('.fonte'), { autoAlpha: 0, duration: 1 }, 2.8);
    },
    passos: [],
  },
  's-plataforma': {
    entrar(el, tl) {
      const note = el.querySelector('.note');
      gsap.set(el.querySelectorAll('.leque .print'), { autoAlpha: 0 });
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.1)
        .add(palavras(el.querySelector('h2')), 0.2)
        .add(palavras(el.querySelector('p.lead'), { stagger: 0.015 }), 0.6)
        .from(note, { y: 380, rotateX: 38, rotateY: -38, autoAlpha: 0, duration: 1.8, ease: 'saida' }, 0.3)
        .from(el.querySelectorAll('.etiqueta'), { autoAlpha: 0, x: -30, duration: 0.8, ease: 'saida', stagger: 0.08 }, 1.1);
      ligarTela(el, note);
    },
    passos: [
      (el, tl) => {
        const prints = el.querySelectorAll('.leque .print');
        const note = el.querySelector('.note');
        note.querySelector('video')?.pause();
        tl.to(note, { z: -900, x: 260, y: -80, rotateY: -32, autoAlpha: 0, duration: 1.2, ease: 'meio' }, 0);
        prints.forEach((p, i) => {
          gsap.set(p, { left: 740 + i * 150, top: 120 + i * 118, rotateY: -24, rotateX: 8, z: i * 70, autoAlpha: 0 });
          tl.fromTo(p, { autoAlpha: 0, y: 260, z: -400 + i * 70, rotateY: -50 }, { autoAlpha: 1, y: 0, z: i * 70, rotateY: -24, duration: 1.4, ease: 'saida' }, 0.35 + i * 0.12);
        });
        el.querySelectorAll('.etiqueta').forEach(e => e.classList.remove('ativa'));
        clearInterval(el._ciclo);
      },
    ],
  },
  's-mcp': {
    entrar(el, tl) {
      const jan = el.querySelector('.janela');
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.1)
        .add(palavras(el.querySelector('h2')), 0.2)
        .add(palavras(el.querySelector('p.lead'), { stagger: 0.015 }), 0.6)
        .from(el.querySelectorAll('.ferramenta'), { autoAlpha: 0, x: -50, duration: 0.8, ease: 'saida', stagger: 0.09 }, 0.9)
        .from(jan, { autoAlpha: 0, y: 200, rotateY: -40, rotateX: 20, duration: 1.6, ease: 'saida' }, 0.4);
      const v = el.querySelector('#video-mcp');
      gsap.set(v, { autoAlpha: 0 });
      v.addEventListener('loadeddata', () => { if (slides[atual] === el) setTimeout(() => { gsap.to(v, { autoAlpha: 1, duration: 0.4 }); v.currentTime = 0; v.play().catch(() => {}); }, 900); }, { once: true });
      tl.from(el.querySelector('.chat-falso').children, { autoAlpha: 0, y: 24, duration: 0.7, ease: 'saida', stagger: 0.35 }, 1.4);
    },
    passos: [],
  },
  's-criativos': {
    entrar(el, tl) {
      const fones = [...el.querySelectorAll('.arco .celular')];
      gsap.set(el.querySelector('.destaque-criativo'), { autoAlpha: 0 });
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.5)
        .add(palavras(el.querySelector('h2')), 0.6);
      fones.forEach((f, i) => {
        const d = i - 2.5;
        gsap.set(f, { left: 960 + d * 292 - 135, rotateY: d * -9, z: -Math.abs(d) * 70, y: Math.abs(d) * 16, rotateZ: d * 1.2 });
        tl.from(f, { y: 900, rotateX: 50, rotateZ: d * 12, duration: 1.6, ease: 'saida' }, 0.7 + Math.abs(d) * 0.12);
      });
    },
    passos: [
      (el, tl) => {
        const fones = [...el.querySelectorAll('.arco .celular')];
        const dest = el.querySelector('.destaque-criativo');
        gsap.set(dest, { autoAlpha: 1 });
        fones.forEach((f, i) => {
          if (i === 2) tl.to(f, { left: 430, y: -10, z: 260, rotateY: 14, rotateZ: 0, duration: 1.4, ease: 'meio' }, 0);
          else {
            const k = i < 2 ? i : i - 1;
            tl.to(f, { left: 90 + k * 46, y: 30 + k * 8, z: -260 - k * 40, rotateY: 30, rotateZ: -2, opacity: 0.55, duration: 1.4, ease: 'meio' }, 0.04 * k);
          }
        });
        tl.add(palavras(dest.querySelector('.q'), { stagger: 0.03 }), 0.7)
          .from(dest.querySelectorAll('.itens div'), { autoAlpha: 0, y: 24, duration: 0.8, ease: 'saida', stagger: 0.12 }, 1.2);
      },
    ],
  },
  's-rigor': {
    entrar(el, tl) {
      tl.from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.1)
        .add(palavras(el.querySelector('h2')), 0.2);
      el.querySelectorAll('.selo-c').forEach((s, i) => {
        const q = s.querySelector('.qt'); q.dataset.ate = q.textContent;
        tl.from(s, { autoAlpha: 0, y: 50, duration: 1, ease: 'saida' }, 0.7 + i * 0.12).add(contar(q, { duration: 1.4 }), 0.7 + i * 0.12);
      });
      tl.from(el.querySelector('.garantias'), { autoAlpha: 0, y: 30, duration: 1, ease: 'saida' }, 1.5)
        .from(el.querySelectorAll('.garantias div'), { autoAlpha: 0, y: 20, duration: 0.8, ease: 'saida', stagger: 0.12 }, 1.6);
    },
    passos: [],
  },
  's-fim': {
    entrar(el, tl) {
      tl.from(el.querySelector('.obrigado'), { autoAlpha: 0, y: -20, duration: 1, ease: 'saida' }, 0.6)
        .from(el.querySelector('.rotulo'), { autoAlpha: 0, x: -30, duration: 0.9, ease: 'saida' }, 0.4)
        .add(palavras(el.querySelector('h2')), 0.5)
        .from(el.querySelectorAll('.passo'), { autoAlpha: 0, y: 30, duration: 0.9, ease: 'saida', stagger: 0.14 }, 1.0);
    },
    passos: [],
  },
};

function linhaAchado(l) {
  return gsap.timeline()
    .from(l, { autoAlpha: 0, y: 40, duration: 0.9, ease: 'saida' }, 0)
    .from(l.querySelector('.mult'), { scale: 0.5, autoAlpha: 0, filter: 'blur(14px)', transformOrigin: '0% 70%', duration: 1.1, ease: 'saida' }, 0.1)
    .add(palavras(l.querySelector('h3'), { stagger: 0.03 }), 0.25)
    .from(l.querySelector('.selo'), { autoAlpha: 0, duration: 0.6 }, 0.7)
    .from(l.querySelectorAll('.enche'), { scaleX: 0, duration: 1.3, ease: 'meio', stagger: 0.18 }, 0.4);
}

function ligarTela(el, note) {
  const v = note.querySelector('video');
  const img = note.querySelector('img.slideshow');
  const etq = [...el.querySelectorAll('.etiqueta')];
  const ordem = ['perguntar', 'criar', 'avaliar', 'panorama', 'diagnostico'];
  gsap.set(v, { autoAlpha: 0 });
  let i = 0;
  const acender = () => {
    etq.forEach(e => e.classList.toggle('ativa', e.dataset.tela === ordem[i]));
    gsap.fromTo(img, { autoAlpha: 0.2 }, { autoAlpha: 1, duration: 0.5 });
    img.src = `locais/telas/${ordem[i]}-dark.png`;
  };
  clearInterval(el._ciclo);
  el._ciclo = setInterval(() => { i = (i + 1) % ordem.length; acender(); }, 3200);
  setTimeout(acender, 1400);
  v.addEventListener('loadeddata', () => {
    clearInterval(el._ciclo);
    etq.forEach(e => e.classList.remove('ativa'));
    if (slides[atual] !== el) return;
    setTimeout(() => { gsap.to(v, { autoAlpha: 1, duration: 0.5 }); v.currentTime = 0; v.play().catch(() => {}); }, 1200);
  }, { once: true });
}

/* navegação */
roteiros['s-metodo'].montar(slides.find(s => s.id === 's-metodo'));
const originais = slides.map(s => s.innerHTML);
let atual = -1, passo = 0, tlAtual = null;

function resetar(el, i) {
  clearInterval(el._ciclo);
  gsap.killTweensOf(el.querySelectorAll('*'));
  el.innerHTML = originais[i];
  gsap.set(el, { clearProps: 'all' });
}
function aplicarModo(el, instantaneo) {
  const modo = el.dataset.modo, verde = modo === 'verde';
  palco.classList.toggle('em-verde', verde);
  gsap.to(fundoVerde, { opacity: verde ? 1 : 0, duration: instantaneo ? 0 : 1.2, ease: 'meio' });
  cena.modo(modo, instantaneo ? 0 : 1.6);
  cena.pose(JSON.parse(el.dataset.pose), instantaneo ? 0 : 1.8);
}
function mostrar(i, ate = 0, { instantaneo = false } = {}) {
  const novo = slides[i];
  const velho = atual >= 0 && atual !== i ? slides[atual] : null;
  if (velho) {
    tlAtual?.kill();
    gsap.to(velho, { autoAlpha: 0, y: -24, filter: 'blur(8px)', duration: instantaneo ? 0 : 0.45, ease: 'power2.in',
      onComplete: () => { velho.classList.remove('ativo'); resetar(velho, slides.indexOf(velho)); } });
  }
  resetar(novo, i);
  novo.classList.add('ativo');
  atual = i; passo = ate;
  aplicarModo(novo, instantaneo && !velho);
  const r = roteiros[novo.id];
  const tl = gsap.timeline({ delay: velho && !instantaneo ? 0.35 : 0 });
  r.entrar(novo, tl);
  for (let k = 0; k < ate; k++) { tl.progress(1); const t2 = gsap.timeline(); r.passos[k](novo, t2); t2.progress(1); }
  if (ate > 0 || instantaneo) tl.progress(1);
  tlAtual = tl;
  atualizarUI();
}
function avancar() {
  const r = roteiros[slides[atual].id];
  if (passo < r.passos.length) {
    tlAtual?.progress(1);
    const tl = gsap.timeline();
    r.passos[passo](slides[atual], tl);
    passo++; tlAtual = tl; atualizarUI();
  } else if (atual < slides.length - 1) mostrar(atual + 1);
}
function voltar() {
  if (passo > 0) mostrar(atual, passo - 1, { instantaneo: true });
  else if (atual > 0) mostrar(atual - 1, roteiros[slides[atual - 1].id].passos.length);
}
function atualizarUI() {
  num.textContent = `${String(atual + 1).padStart(2, '0')} / ${slides.length}`;
  gsap.to(progresso, { scaleX: (atual + 1) / slides.length, duration: 0.8, ease: 'meio' });
  history.replaceState(null, '', `#${atual + 1}.${passo}`);
}
addEventListener('keydown', e => {
  if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); avancar(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(e.key)) { e.preventDefault(); voltar(); }
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
});
addEventListener('click', e => { if (e.button === 0) avancar(); });
addEventListener('contextmenu', e => { e.preventDefault(); voltar(); });
addEventListener('mousemove', e => cena.mouse((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
setTimeout(() => { document.getElementById('dica').style.opacity = 0; }, 4000);

const [s0, p0] = (location.hash.slice(1) || '1.0').split('.').map(Number);
const inicio = Math.min(Math.max((s0 || 1) - 1, 0), slides.length - 1);
document.fonts.ready.then(() => {
  mostrar(inicio, Math.min(p0 || 0, roteiros[slides[inicio].id].passos.length), { instantaneo: inicio !== 0 });
  if (inicio === 0) cena.chegada();
});
