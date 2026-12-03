import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { criarEstudio } from './estudio.js';

// v2 (reconstruída): aparelhos e parede de Reels em three.js, cabeçalho com logo plano.
gsap.registerPlugin(SplitText, CustomEase);
gsap.ticker.lagSmoothing(0);
CustomEase.create('saida', '0.16, 1, 0.3, 1');
CustomEase.create('meio', '0.65, 0, 0.35, 1');

const palco = document.getElementById('palco');
const slides = [...document.querySelectorAll('.slide')];
const originais = slides.map(s => s.innerHTML);
const secao = document.getElementById('secao');
const fundos = { listras: document.getElementById('bg-listras'), verde: document.getElementById('bg-verde') };

let estudio = null;
try { estudio = criarEstudio(document.getElementById('gl')); }
catch (erro) { console.warn('Sem WebGL: o deck segue sem os objetos 3D', erro); }

function ajustar() {
  const escala = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${escala})`;
  estudio?.redimensionar(escala);
}
addEventListener('resize', ajustar);
ajustar();

const fmt = new Intl.NumberFormat('pt-BR', { useGrouping: 'always' });
function palavras(el, opcoes = {}) {
  if (!el) return gsap.timeline();
  const s = new SplitText(el, { type: 'lines,words', mask: 'lines' });
  return gsap.from(s.words, { yPercent: 115, duration: 1.1, ease: 'saida', stagger: opcoes.stagger ?? 0.03, ...opcoes });
}
const surgir = (alvos, o = {}) => gsap.from(alvos, { autoAlpha: 0, y: 30, duration: 0.9, ease: 'saida', stagger: 0.08, ...o });
function contar(el, o = {}) {
  const ate = Number(el.dataset.ate), v = { n: 0 };
  return gsap.to(v, { n: ate, duration: o.duration ?? 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = fmt.format(Math.round(v.n)); } });
}
const mostrarPasso = (el, sel) => { const a = el.querySelector(sel); gsap.set(a, { autoAlpha: 1 }); return a; };

const roteiros = {
  's-capa': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h1'), { stagger: 0.045 }), 0.5)
        .add(palavras(el.querySelector('.sub'), { stagger: 0.03 }), 1.1)
        .add(surgir(el.querySelector('.assinatura')), 1.6);
    },
    passos: [],
  },
  's-mudanca': {
    entrar(el, tl) {
      gsap.set(el.querySelectorAll('.passo'), { autoAlpha: 0 });
      tl.from(el.querySelector('.numero'), { autoAlpha: 0, y: 40, duration: 1.4, ease: 'saida' }, 0.3)
        .add(contar(el.querySelector('.conta'), { duration: 2 }), 0.3)
        .add(palavras(el.querySelector('.frase')), 0.9)
        .from(el.querySelector('.fonte'), { autoAlpha: 0, duration: 1 }, 1.6);
    },
    passos: [
      (el, tl) => tl.add(palavras(mostrarPasso(el, '.algoritmo'), { stagger: 0.02 }), 0),
      (el, tl) => {
        const h = mostrarPasso(el, '.hipoteses');
        const linhas = h.querySelectorAll('.hip');
        tl.add(palavras(h.querySelector('.pergunta'), { stagger: 0.02 }), 0.5)
          .from(linhas, { autoAlpha: 0, x: 60, duration: 0.9, ease: 'saida', stagger: 0.08 }, 0.7)
          .to(h.querySelectorAll('.risco'), { scaleX: 1, duration: 0.55, ease: 'power2.inOut', stagger: 0.1 }, 1.7)
          .to(linhas, { opacity: 0.45, duration: 0.55, stagger: 0.1 }, 1.7)
          .add(palavras(h.querySelector('.veredito'), { stagger: 0.025 }), 2.4);
      },
    ],
  },
  's-metodo': {
    entrar(el, tl) {
      gsap.set(el.querySelectorAll('.passo'), { autoAlpha: 0 });
      tl.add(palavras(el.querySelector('h2')), 0.3)
        .add(surgir(el.querySelectorAll('.metricas .m'), { stagger: 0.15 }), 0.8);
      el.querySelectorAll('.metricas .conta').forEach((c, i) => tl.add(contar(c), 0.85 + i * 0.15));
    },
    passos: [
      (el, tl) => {
        const am = mostrarPasso(el, '.amostra');
        tl.to(el.querySelector('.metricas'), { autoAlpha: 0, y: -30, duration: 0.6, ease: 'power2.in' }, 0)
          .add(surgir(am.children, { stagger: 0.14 }), 0.6);
      },
      (el, tl) => {
        const f = mostrarPasso(el, '.ficha');
        tl.to(el.querySelector('.amostra'), { autoAlpha: 0, y: -30, duration: 0.6, ease: 'power2.in' }, 0)
          .add(palavras(f.querySelector('.lead-ficha'), { stagger: 0.02 }), 0.6)
          .add(surgir(f.querySelectorAll('.c, .mais'), { stagger: 0.07, y: 16 }), 0.9);
      },
    ],
  },
  's-achados': {
    entrar(el, tl) {
      const ls = el.querySelectorAll('.achado');
      gsap.set([ls[1], ls[2], el.querySelector('.nota')], { autoAlpha: 0 });
      tl.add(palavras(el.querySelector('h2')), 0.3).add(linhaAchado(ls[0]), 0.8);
    },
    passos: [
      (el, tl) => { const l = el.querySelectorAll('.achado')[1]; gsap.set(l, { autoAlpha: 1 }); tl.add(linhaAchado(l), 0); },
      (el, tl) => {
        const l = el.querySelectorAll('.achado')[2]; gsap.set(l, { autoAlpha: 1 });
        tl.add(linhaAchado(l), 0).add(surgir(mostrarPasso(el, '.nota')), 1);
      },
    ],
  },
  's-diagnostico': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h2')), 0.5).add(surgir(el.querySelector('.sub-d')), 0.9);
      el.querySelectorAll('.lacuna').forEach((l, i) => {
        const t0 = 1.2 + i * 0.35, esc = l.querySelector('.escala');
        const s = +esc.dataset.stone, t = +esc.dataset.top, max = 40, pc = v => `${(v / max) * 100}%`;
        const ms = esc.querySelector('.stone'), mt = esc.querySelector('.top'), lig = esc.querySelector('.ligacao');
        gsap.set(ms, { left: pc(s) }); gsap.set(mt, { left: pc(t) }); gsap.set(lig, { left: pc(s), width: pc(t - s) });
        tl.from(l.querySelector('.vezes'), { autoAlpha: 0, y: 50, duration: 1.2, ease: 'saida' }, t0)
          .add(palavras(l.querySelector('h3'), { stagger: 0.03 }), t0 + 0.2)
          .from(esc.querySelector('.eixo'), { scaleX: 0, transformOrigin: '0 50%', duration: 1, ease: 'meio' }, t0 + 0.3)
          .from(ms, { autoAlpha: 0, y: 16, duration: 0.7, ease: 'saida' }, t0 + 0.6)
          .from(mt, { left: pc(s), autoAlpha: 0, duration: 1.4, ease: 'meio' }, t0 + 0.9)
          .from(lig, { scaleX: 0, duration: 1.4, ease: 'meio' }, t0 + 0.9);
      });
      tl.from(el.querySelector('.fonte'), { autoAlpha: 0, duration: 1 }, 2.8);
    },
    passos: [],
  },
  's-plataforma': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h2')), 0.3)
        .add(palavras(el.querySelector('.sub'), { stagger: 0.015 }), 0.7)
        .add(surgir(el.querySelectorAll('.etiqueta'), { x: -20, y: 0 }), 1.0);
      cicloEtiquetas(el);
    },
    passos: [
      el => { clearInterval(el._ciclo); el.querySelectorAll('.etiqueta').forEach(e => e.classList.remove('ativa')); },
    ],
  },
  's-mcp': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h2')), 0.3)
        .add(palavras(el.querySelector('.sub'), { stagger: 0.015 }), 0.7)
        .add(surgir(el.querySelectorAll('.ferramenta'), { x: -20, y: 0 }), 1.0);
      tocar('video-mcp');
    },
    passos: [],
  },
  's-criativos': {
    entrar(el, tl) {
      gsap.set(el.querySelector('.destaque-criativo'), { autoAlpha: 0 });
      tl.add(palavras(el.querySelector('h2')), 0.5);
    },
    passos: [
      (el, tl) => {
        const d = mostrarPasso(el, '.destaque-criativo');
        tl.add(palavras(d.querySelector('.q'), { stagger: 0.03 }), 0.7)
          .add(surgir(d.querySelectorAll('.itens div'), { stagger: 0.12 }), 1.2);
      },
    ],
  },
  's-rigor': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h2')), 0.3);
      el.querySelectorAll('.selo-c').forEach((s, i) => {
        const q = s.querySelector('.qt'); q.dataset.ate = q.textContent;
        tl.from(s, { autoAlpha: 0, y: 40, duration: 1, ease: 'saida' }, 0.8 + i * 0.12).add(contar(q, { duration: 1.4 }), 0.8 + i * 0.12);
      });
      tl.from(el.querySelector('.garantias'), { autoAlpha: 0, duration: 0.8 }, 1.6)
        .add(surgir(el.querySelectorAll('.garantias div'), { stagger: 0.12 }), 1.7);
    },
    passos: [],
  },
  's-fim': {
    entrar(el, tl) {
      tl.from(el.querySelector('.obrigado'), { autoAlpha: 0, y: 40, filter: 'blur(12px)', duration: 1.6, ease: 'saida' }, 0.4)
        .add(palavras(el.querySelector('h2')), 0.9)
        .add(surgir(el.querySelectorAll('.passo-f'), { stagger: 0.14 }), 1.4);
    },
    passos: [],
  },
};

function linhaAchado(l) {
  return gsap.timeline()
    .from(l, { autoAlpha: 0, y: 30, duration: 0.9, ease: 'saida' }, 0)
    .from(l.querySelector('.mult'), { autoAlpha: 0, y: 40, duration: 1.1, ease: 'saida' }, 0.1)
    .add(palavras(l.querySelector('h3'), { stagger: 0.03 }), 0.25)
    .from(l.querySelectorAll('.desc p, .selo'), { autoAlpha: 0, duration: 0.6 }, 0.7)
    .from(l.querySelectorAll('.enche'), { scaleX: 0, duration: 1.3, ease: 'meio', stagger: 0.18 }, 0.4);
}
function cicloEtiquetas(el) {
  const etq = [...el.querySelectorAll('.etiqueta')];
  const v = document.getElementById('video-plataforma');
  if (v.readyState >= 2) { tocar('video-plataforma'); return; }
  let i = 0;
  const acender = () => { etq.forEach((e, k) => e.classList.toggle('ativa', k === i)); estudio?.telaPlataforma(etq[i].dataset.tela); i = (i + 1) % etq.length; };
  clearInterval(el._ciclo);
  setTimeout(acender, 1500);
  el._ciclo = setInterval(acender, 3200);
}
function tocar(id) {
  const v = document.getElementById(id);
  if (v.readyState >= 2) { v.currentTime = 0; v.play().catch(() => {}); estudio?.usarVideo(id); }
}

let atual = -1, passo = 0, tlAtual = null;
function resetar(el, i) {
  clearInterval(el._ciclo);
  gsap.killTweensOf(el.querySelectorAll('*'));
  el.innerHTML = originais[i];
  gsap.set(el, { clearProps: 'all' });
}
function aplicarFundo(el, d) {
  const f = el.dataset.fundo;
  palco.classList.toggle('em-verde', f === 'verde');
  gsap.to(fundos.listras, { opacity: f === 'listras' ? 1 : 0, duration: d, ease: 'meio' });
  gsap.to(fundos.verde, { opacity: f === 'verde' ? 1 : 0, duration: d, ease: 'meio' });
  estudio?.aurora(f === 'aurora' ? 1 : f === 'aurora-fraca' ? 0.35 : 0, d * 1.3);
  const n = slides.indexOf(el) + 1;
  secao.innerHTML = el.dataset.secao ? `<b>${el.dataset.secao}</b>${String(n).padStart(2, '0')} / ${slides.length}` : '';
}
function mostrar(i, ate = 0, { instantaneo = false, primeira = false } = {}) {
  const novo = slides[i];
  const velho = atual >= 0 && atual !== i ? slides[atual] : null;
  tlAtual?.progress(1);
  if (velho) {
    gsap.to(velho, { autoAlpha: 0, y: -20, duration: instantaneo ? 0 : 0.45, ease: 'power2.in',
      onComplete: () => { velho.classList.remove('ativo'); resetar(velho, slides.indexOf(velho)); } });
  }
  resetar(novo, i);
  novo.classList.add('ativo');
  atual = i; passo = ate;
  aplicarFundo(novo, instantaneo ? 0 : 1.2);
  const r = roteiros[novo.id];
  const tl = gsap.timeline({ delay: velho && !instantaneo ? 0.3 : 0 });
  const tl3d = gsap.timeline();
  r.entrar(novo, tl);
  estudio?.aplicar(novo.id, ate, tl3d, primeira);
  for (let k = 0; k < ate; k++) { tl.progress(1); const t2 = gsap.timeline(); r.passos[k](novo, t2); t2.progress(1); }
  if (ate > 0 || instantaneo) { tl.progress(1); tl3d.progress(1); }
  tlAtual = tl;
  history.replaceState(null, '', `#${atual + 1}.${passo}`);
}
function avancar() {
  const r = roteiros[slides[atual].id];
  if (passo < r.passos.length) {
    tlAtual?.progress(1);
    const tl = gsap.timeline();
    r.passos[passo](slides[atual], tl);
    estudio?.passo(slides[atual].id, passo, gsap.timeline());
    passo++; tlAtual = tl;
    history.replaceState(null, '', `#${atual + 1}.${passo}`);
  } else if (atual < slides.length - 1) mostrar(atual + 1);
}
function voltar() {
  if (passo > 0) mostrar(atual, passo - 1, { instantaneo: true });
  else if (atual > 0) mostrar(atual - 1, roteiros[slides[atual - 1].id].passos.length);
}
addEventListener('keydown', e => {
  if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); avancar(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(e.key)) { e.preventDefault(); voltar(); }
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
});
addEventListener('click', e => { if (e.button === 0) avancar(); });
addEventListener('contextmenu', e => { e.preventDefault(); voltar(); });
addEventListener('mousemove', e => estudio?.mouse((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
setTimeout(() => { document.getElementById('dica').style.opacity = 0; }, 4000);

const [s0, p0] = (location.hash.slice(1) || '1.0').split('.').map(Number);
const inicio = Math.min(Math.max((s0 || 1) - 1, 0), slides.length - 1);
document.fonts.ready.then(() => {
  mostrar(inicio, Math.min(p0 || 0, roteiros[slides[inicio].id].passos.length), { instantaneo: inicio !== 0, primeira: inicio === 0 });
});
