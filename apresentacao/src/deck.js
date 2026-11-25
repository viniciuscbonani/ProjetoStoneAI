import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { criarEstudio } from './estudio.js';

gsap.registerPlugin(SplitText, CustomEase);
gsap.ticker.lagSmoothing(0); // quadros lentos não atrasam a animação: ela pula para o tempo certo
CustomEase.create('saida', '0.16, 1, 0.3, 1');
CustomEase.create('meio', '0.65, 0, 0.35, 1');

const palco = document.getElementById('palco');
const slides = [...document.querySelectorAll('.slide')];
const gravando = new URLSearchParams(location.search).has('gravar');

// Mockups: moldura em PNG (Shots, com o buraco da tela) por cima do conteúdo da tela (imagem ou vídeo).
// Dois invólucros: .voo recebe a entrada e a saída, .boia recebe a flutuação contínua.
document.querySelectorAll('.aparelho').forEach(a => {
  const moldura = a.classList.contains('mac') ? 'macbook' : 'iphone-frente';
  const video = a.dataset.video ? `<video muted playsinline loop preload="auto" src="${a.dataset.video}"></video>` : '';
  a.innerHTML = `<div class="tela"><img src="${a.dataset.src}" alt="">${video}</div><img class="moldura" src="locais/mockups/${moldura}-recorte.png" alt="">`;
  const voo = document.createElement('div'); voo.className = 'voo';
  const boia = document.createElement('div'); boia.className = 'boia';
  a.replaceWith(voo); voo.appendChild(boia); boia.appendChild(a);
});
const originais = slides.map(s => s.innerHTML);
const secao = document.getElementById('secao');
const fundos = { listras: document.getElementById('bg-listras'), verde: document.getElementById('bg-verde') };

/* ---------- Palco escalado e estúdio 3D ---------- */
let estudio;

function iniciarEstudio() {
  if (estudio !== undefined) return;
  try {
    estudio = criarEstudio(document.getElementById('gl'));
    ajustar();
  } catch (erro) {
    estudio = null;
    console.warn('Sem WebGL: o deck segue sem os objetos 3D', erro);
  }
}

function ajustar() {
  const escala = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `translate(-50%, -50%) scale(${escala})`;
  estudio?.redimensionar(escala);
}
addEventListener('resize', ajustar);
ajustar();

/* ---------- Utilitários ---------- */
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
const voo = (el, sel) => el.querySelector(sel)?.closest('.voo');
function chegar(alvo, tl, t, de = {}) {
  if (!alvo) return;
  tl.from(alvo, { y: 420, rotationX: 28, autoAlpha: 0, duration: 1.8, ease: 'saida', ...de }, t);
  const boia = alvo.querySelector('.boia');
  gsap.to(boia, { y: -14, duration: 3.2 + Math.random(), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: Math.random() });
}
function sair(alvo, tl, t = 0, para = {}) {
  if (alvo) tl.to(alvo, { x: 500, z: -600, autoAlpha: 0, duration: 1.1, ease: 'power2.in', ...para }, t);
}
const mostrarPasso = (el, sel) => { const a = el.querySelector(sel); gsap.set(a, { autoAlpha: 1 }); return a; };

/* ---------- Roteiro do texto de cada slide ---------- */
const roteiros = {
  's-capa': {
    entrar(el, tl) {
      const linhas = new SplitText(el.querySelector('h1'), { type: 'lines', mask: 'lines' });
      tl.from(el.querySelector('.foto-palco'), { opacity: 0, duration: 1.05, ease: 'power1.out' }, 0)
        .from(el.querySelector('.foto'), { x: 52, y: 14, scale: 1.30, duration: 3.6, ease: 'power2.out' }, 0)
        .add(surgir(el.querySelector('.piloto-marca'), { y: 10 }), 0.25)
        .from(linhas.lines, { yPercent: 108, duration: 1.02, ease: 'saida', stagger: 0.11 }, 0.39)
        .add(surgir(el.querySelector('.sub'), { y: 17 }), 0.97)
        .add(surgir(el.querySelector('.assinatura'), { y: 12 }), 1.2);
    },
    passos: [],
  },
  's-mudanca': {
    entrar(el, tl) {
      gsap.set(el.querySelectorAll('.passo'), { autoAlpha: 0 });
      tl.from(el.querySelector('.foto'), { x: 16, y: 14, scale: 1.31, duration: 2.5, ease: 'power2.out' }, 0)
        .add(surgir(el.querySelector('.piloto-marca'), { y: 10 }), 0.58)
        .add(surgir(el.querySelector('.numero'), { y: 26, duration: 1.1 }), 0.67)
        .add(surgir(el.querySelector('.frase'), { y: 24, duration: 1.0 }), 0.9)
        .add(surgir(el.querySelector('.fonte'), { y: 8 }), 1.27);
    },
    passos: [
      (el, tl) => tl.add(surgir(mostrarPasso(el, '.algoritmo'), { y: 22 }), 0),
      (el, tl) => {
        const cena = el.querySelector('.foto-palco');
        const h = mostrarPasso(el, '.hipoteses');
        tl.to(cena, { autoAlpha: 0, duration: 0.89, ease: 'power1.inOut' }, 0)
          .to(cena.querySelector('.foto'), { x: 27, y: -23, duration: 0.89, ease: 'power2.inOut' }, 0)
          .add(surgir(h.querySelector('.pergunta'), { y: 17 }), 0.59)
          .from(h.querySelector('table'), { autoAlpha: 0, duration: 0.33, ease: 'power1.out' }, 0.76)
          .add(surgir(h.querySelectorAll('thead, tbody tr'), { y: 10, duration: 0.64, stagger: 0.078 }), 0.76)
          .add(surgir(h.querySelector('.veredito'), { y: 14 }), 1.2);
      },
    ],
  },
  's-metodo': {
    entrar(el, tl) {
      gsap.set(el.querySelectorAll('.passo'), { autoAlpha: 0 });
      gsap.set(voo(el, '.fone-metodo'), { autoAlpha: 0 });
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
        const v = voo(el, '.fone-metodo'); gsap.set(v, { autoAlpha: 1 }); chegar(v, tl, 0.2, { y: 520 });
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
      chegar(voo(el, '.mac-plataforma'), tl, 0.3);
      cicloEtiquetas(el);
    },
    passos: [
      (el, tl) => {
        clearInterval(el._ciclo);
        el.querySelectorAll('.etiqueta').forEach(e => e.classList.remove('ativa'));
        sair(voo(el, '.mac-plataforma'), tl, 0, { x: 300, y: 200 });
        el.querySelectorAll('.cascata img').forEach((img, i) => {
          gsap.set(img, { left: 740 + i * 150, top: 120 + i * 118, rotationY: -24, rotationX: 8, z: i * 70 });
          tl.fromTo(img, { autoAlpha: 0, y: 300, z: -400 + i * 70, rotationY: -50 },
            { autoAlpha: 1, y: 0, z: i * 70, rotationY: -24, duration: 1.4, ease: 'saida' }, 0.35 + i * 0.12);
        });
      },
    ],
  },
  's-mcp': {
    entrar(el, tl) {
      tl.add(palavras(el.querySelector('h2')), 0.3)
        .add(palavras(el.querySelector('.sub'), { stagger: 0.015 }), 0.7)
        .add(surgir(el.querySelectorAll('.ferramenta'), { x: -20, y: 0 }), 1.0);
      chegar(voo(el, '.mac-mcp'), tl, 0.3);
      tocar(el.querySelector('.mac-mcp'));
    },
    passos: [],
  },
  's-criativos': {
    entrar(el, tl) {
      gsap.set(el.querySelector('.destaque-criativo'), { autoAlpha: 0 });
      tl.add(palavras(el.querySelector('h2')), 0.5);
      el.querySelectorAll('.arco .fone').forEach((f, i) => {
        const d = i - 2.5;
        gsap.set(f, { left: 960 + d * 290 - 108, rotationY: d * -10, z: -Math.abs(d) * 90, y: Math.abs(d) * 12, rotationZ: d * 0.8 });
        chegar(f.closest('.voo'), tl, 0.6 + Math.abs(d) * 0.12, { y: 700, rotationX: 40 });
      });
    },
    passos: [
      (el, tl) => {
        el.querySelectorAll('.arco .fone').forEach((f, i) => {
          if (i === 2) { gsap.set(f.closest('.voo'), { zIndex: 10 }); tl.to(f, { left: 380, y: 40, z: 0, scale: 1.35, rotationY: 14, rotationZ: 0, duration: 1.4, ease: 'meio' }, 0); }
          else {
            const k = i < 2 ? i : i - 1;
            gsap.set(f.closest('.voo'), { zIndex: 5 - k }); tl.to(f, { left: 110 + k * 55, y: 30 + k * 6, z: -200 - k * 60, scale: 1.05, rotationY: 30, rotationZ: -1, duration: 1.4, ease: 'meio' }, 0.04 * k);
          }
        });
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

// Etiquetas da plataforma acendem junto com a tela do notebook (enquanto não há vídeo).
function cicloEtiquetas(el) {
  const ap = el.querySelector('.mac-plataforma');
  if (tocar(ap)) return;
  const img = ap.querySelector('.tela img');
  const etq = [...el.querySelectorAll('.etiqueta')];
  let i = 0;
  const acender = () => {
    etq.forEach((e, k) => e.classList.toggle('ativa', k === i));
    gsap.fromTo(img, { autoAlpha: 0.3 }, { autoAlpha: 1, duration: 0.5 });
    img.src = `locais/telas/${etq[i].dataset.tela}-dark.png`;
    i = (i + 1) % etq.length;
  };
  clearInterval(el._ciclo);
  setTimeout(acender, 1500);
  el._ciclo = setInterval(acender, 3200);
}
// Toca o vídeo da tela, se o arquivo existir; devolve se tocou.
function tocar(ap) {
  const v = ap?.querySelector('video');
  if (!v) return false;
  const iniciar = () => { v.classList.add('pronto'); v.currentTime = 0; v.play().catch(() => {}); };
  if (v.readyState >= 2) { iniciar(); return true; }
  v.addEventListener('loadeddata', iniciar, { once: true });
  return false;
}

/* ---------- Navegação ---------- */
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
  const mudaParaVerde = velho?.id === 's-capa' && novo.id === 's-mudanca' && !instantaneo;
  tlAtual?.progress(1);
  if (velho && !mudaParaVerde) {
    gsap.to(velho, { autoAlpha: 0, y: -20, duration: instantaneo ? 0 : 0.45, ease: 'power2.in',
      onComplete: () => { velho.classList.remove('ativo'); resetar(velho, slides.indexOf(velho)); } });
  }
  resetar(novo, i);
  novo.classList.add('ativo');
  atual = i; passo = ate;
  if (!novo.classList.contains('piloto')) iniciarEstudio();
  aplicarFundo(novo, instantaneo ? 0 : 1.2);

  const r = roteiros[novo.id];
  const tl = gsap.timeline({ delay: velho && !instantaneo && !mudaParaVerde ? 0.3 : 0 });
  const tl3d = gsap.timeline();
  r.entrar(novo, tl);
  if (mudaParaVerde) {
    // A diagonal que ilumina o notebook continua como a borda do plano verde.
    gsap.set(novo, { zIndex: 5 });
    tl.fromTo(novo,
      { clipPath: 'polygon(133% 0%, 155% 0%, 155% 100%, 109% 100%)' },
      { clipPath: 'polygon(-1% 0%, 155% 0%, 155% 100%, -25% 100%)', duration: 1.12, ease: 'meio' }, 0)
      .call(() => {
        velho.classList.remove('ativo');
        resetar(velho, slides.indexOf(velho));
        gsap.set(novo, { clearProps: 'clipPath,zIndex' });
      }, [], 1.13);
  }
  estudio?.aplicar(novo.id, ate, tl3d, primeira);
  for (let k = 0; k < ate; k++) { tl.progress(1); const t2 = gsap.timeline(); r.passos[k](novo, t2); t2.progress(1); }
  if (ate > 0 || instantaneo) { tl.progress(1); tl3d.progress(1); }
  tlAtual = tl;
  history.replaceState(null, '', `#${atual + 1}.${passo}`);
}

function avancar() {
  if (atual < 0) { mostrar(0, 0, { primeira: true }); return; }
  const r = roteiros[slides[atual].id];
  if (passo < r.passos.length) {
    tlAtual?.progress(1);
    const tl = gsap.timeline();
    r.passos[passo](slides[atual], tl);
    estudio?.passo(slides[atual].id, passo, gsap.timeline());
    passo++;
    tlAtual = tl;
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
  else if (e.key === 'Home') mostrar(0);
  else if (e.key === 'End') mostrar(slides.length - 1);
});
addEventListener('click', e => { if (e.button === 0) avancar(); });
addEventListener('contextmenu', e => { e.preventDefault(); voltar(); });
addEventListener('mousemove', e => estudio?.mouse((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
setTimeout(() => { document.getElementById('dica').style.opacity = 0; }, 4000);

const [s0, p0] = (location.hash.slice(1) || '1.0').split('.').map(Number);
const inicio = Math.min(Math.max((s0 || 1) - 1, 0), slides.length - 1);
document.fonts.ready.then(() => {
  if (gravando) window.__teste = { avancar };
  else mostrar(inicio, Math.min(p0 || 0, roteiros[slides[inicio].id].passos.length), { instantaneo: inicio !== 0, primeira: inicio === 0 });
});
