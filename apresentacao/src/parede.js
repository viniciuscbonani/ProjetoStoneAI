import * as THREE from 'three';
import { gsap } from 'gsap';

// Parede de 144 cartões de Reel em perspectiva (a parte aprovada do deck antigo, de estudio.js).
// Modos: oculto · feed (cartões apagados: o feed que disputa atenção, slide 2) · reels (os Reels reais, slide 3)
// · amostra (top em verde, controle em branco) · foco (só o top).

const FOV = 30, DIST = 12;
const MEIA_ALT = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DIST;
const MEIA_LARG = MEIA_ALT * 16 / 9;

function planoArredondado(w, h, r, seg = 8) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(s, seg);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  return g;
}

export function criarParede(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(1920, 1080, false);
  const anis = renderer.capabilities.getMaxAnisotropy();

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, DIST);

  const carregador = new THREE.TextureLoader();
  const texReels = Array.from({ length: 16 }, (_, i) => {
    const t = carregador.load(`locais/reels/r${i}.jpg`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; return t;
  });
  const parede = new THREE.Group();
  parede.visible = false;
  cena.add(parede);
  const COLS = 16, LINS = 9;
  const geoFace = planoArredondado(0.54, 0.96, 0.05), geoBorda = planoArredondado(0.6, 1.02, 0.07);
  const cartoes = [];
  for (let l = 0; l < LINS; l++) for (let c = 0; c < COLS; c++) {
    const i = l * COLS + c;
    const k = new THREE.Group();
    const borda = new THREE.Mesh(geoBorda, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }));
    borda.position.z = -0.004;
    const mat = new THREE.MeshBasicMaterial({ map: texReels[(i * 7 + (i % 5)) % 16], transparent: true, opacity: 0, color: new THREE.Color('#ffffff') });
    k.add(borda, new THREE.Mesh(geoFace, mat));
    k.userData = { mat, borda, base: new THREE.Vector3((c - (COLS - 1) / 2) * 0.66, (l - (LINS - 1) / 2) * 1.1, 0), luz: { v: 1 } };
    k.position.copy(k.userData.base);
    parede.add(k);
    cartoes.push(k);
  }
  parede.position.set(0.56 * MEIA_LARG, -0.05 * MEIA_ALT, -1.2);
  parede.rotation.set(-0.62, -0.32, -0.28);
  // posição de cada cartão na tela (com a parede já na pose final): top, comuns e o Reel da ficha são escolhidos
  // entre os que caem numa faixa central à direita do texto, longe das bordas
  parede.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const tela = k => { const v = parede.localToWorld(k.userData.base.clone()).project(camera); return { x: (v.x + 1) * 960, y: (1 - v.y) * 540 }; };
  cartoes.forEach(k => { k.userData.tela = tela(k); });
  const ordem = cartoes.map((k, i) => ({ k, r: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 })).sort((a, b) => a.r - b.r).map(o => o.k);
  const nTop = Math.round(cartoes.length * 0.1);
  const elegiveis = ordem.filter(k => { const t = k.userData.tela; return t.x > 960 && t.x < 1790 && t.y > 95 && t.y < 990; });
  const escolhido = [...elegiveis].sort((a, b) => Math.hypot(a.userData.tela.x - 1340, a.userData.tela.y - 560) - Math.hypot(b.userData.tela.x - 1340, b.userData.tela.y - 560))[0];
  const topo = new Set([escolhido, ...elegiveis.filter(k => k !== escolhido).slice(0, nTop - 1)]);
  const controle = new Set(elegiveis.filter(k => !topo.has(k)).slice(0, nTop));

  // o Reel escolhido é o do slide de leitura (o "vinho de 900 reais"): ele sai da parede e vira o destaque
  const texExemplo = carregador.load('locais/exemplo/q_gancho_2s.jpg');
  texExemplo.colorSpace = THREE.SRGBColorSpace; texExemplo.anisotropy = anis;
  escolhido.userData.mat.map = texExemplo;
  function devolver() {   // põe o cartão escolhido de volta na parede
    if (escolhido.parent === parede) return;
    gsap.killTweensOf([escolhido.position, escolhido.rotation, escolhido.scale]);
    parede.add(escolhido);
    escolhido.position.copy(escolhido.userData.base); escolhido.rotation.set(0, 0, 0); escolhido.scale.set(1, 1, 1);
  }
  // destino na tela: o 3º quadro da faixa do slide de leitura (190×338 px, centro em 640×454; index.html, .faixa-l)
  const PX = 1080 / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DIST);
  const DESTINO = { x: (120 + 95 + 2 * 1490 / 7 - 960) / PX, y: (540 - 454) / PX, s: 338 / PX / 0.96 };

  let modo = 'oculto';
  function aplicar(novo, dur = 1.2) {
    const antes = modo; modo = novo;
    gsap.killTweensOf(parede.rotation);
    if (novo === 'leitura') {
      if (!parede.visible || antes === 'oculto') { modo = 'oculto'; return false; }
      cartoes.forEach(k => { if (k !== escolhido) { gsap.to(k.userData.mat, { opacity: 0, duration: 0.6, overwrite: true }); gsap.to(k.userData.borda.material, { opacity: 0, duration: 0.4, overwrite: true }); } });
      const k = escolhido;
      cena.attach(k);   // mantém a posição na tela e passa a se mover no espaço da câmera
      gsap.to(k.userData.mat, { opacity: 1, duration: 0.4, overwrite: true });
      gsap.to(k.userData.borda.material, { opacity: 0, duration: 0.8, overwrite: true });
      gsap.to(k.position, { x: DESTINO.x, y: DESTINO.y, z: 0, duration: 1.3, ease: 'power3.inOut', overwrite: true });
      gsap.to(k.rotation, { x: 0, y: 0, z: 0, duration: 1.3, ease: 'power3.inOut', overwrite: true });
      gsap.to(k.scale, { x: DESTINO.s, y: DESTINO.s, z: 1, duration: 1.3, ease: 'power3.inOut', overwrite: true });
      // pousa no lugar do 3º quadro da faixa (HTML) e dá lugar a ele
      gsap.to(k.userData.mat, { opacity: 0, duration: 0.4, delay: 1.45, ease: 'power2.inOut' });
      gsap.delayedCall(2.0, () => { if (modo === 'leitura') { parede.visible = false; devolver(); } });
      return true;   // o cartão está voando (o slide de leitura espera ele pousar)
    }
    devolver();
    if (novo === 'oculto') {
      cartoes.forEach(k => { gsap.to(k.userData.mat, { opacity: 0, duration: 0.6, overwrite: true }); gsap.to(k.userData.borda.material, { opacity: 0, duration: 0.4, overwrite: true }); });
      gsap.delayedCall(0.7, () => { if (modo === 'oculto') parede.visible = false; });
      return;
    }
    const entrando = !parede.visible || antes === 'oculto';
    parede.visible = true;
    if (entrando) {
      cartoes.forEach(k => {
        k.position.set(k.userData.base.x, k.userData.base.y, -4);
        const d = Math.hypot(k.userData.base.x - 4, k.userData.base.y + 3);
        gsap.to(k.position, { z: 0, duration: 1.4, ease: 'power3.out', delay: 0.1 + d * 0.09, overwrite: true });
      });
      gsap.fromTo(parede.rotation, { z: -0.12 }, { z: -0.28, duration: 3.2, ease: 'power2.out' });
    }
    for (const k of cartoes) {
      const eTop = topo.has(k), eCtrl = controle.has(k);
      // cor da face: no feed os cartões ficam quase pretos (silhuetas); nos outros modos, a imagem real
      let alvo;
      if (novo === 'feed') alvo = { o: 0.14, cor: 1, z: 0, bo: 0.16, bc: '#ffffff' };
      else if (novo === 'reels') alvo = { o: 0.55, cor: 1, z: 0, bo: 0, bc: '#ffffff' };
      else if (novo === 'amostra') alvo = eTop ? { o: 1, cor: 1, z: 0.6, bo: 1, bc: '#00db00' } : eCtrl ? { o: 0.85, cor: 1, z: 0.3, bo: 0.7, bc: '#ffffff' } : { o: 0.07, cor: 1, z: -0.4, bo: 0, bc: '#ffffff' };
      else alvo = k === escolhido ? { o: 1, cor: 1, z: 1.6, bo: 1, bc: '#00db00' } : { o: 0.05, cor: 1, z: -0.4, bo: 0, bc: '#ffffff' };
      const d = Math.hypot(k.userData.base.x - 4, k.userData.base.y + 3);
      const atraso = entrando ? 0.1 + d * 0.09 : (novo === 'amostra' || novo === 'reels') ? Math.random() * 0.7 : 0;
      k.userData.borda.material.color.set(alvo.bc);
      const c = k.userData.mat.color;
      gsap.to(k.userData.mat, { opacity: alvo.o, duration: 1, ease: 'power2.inOut', delay: atraso, overwrite: true });
      gsap.to(c, { r: alvo.cor, g: alvo.cor, b: alvo.cor, duration: 1, ease: 'power2.inOut', delay: atraso });
      if (!entrando) gsap.to(k.position, { z: alvo.z, duration: 1.2, ease: 'power3.inOut', delay: atraso, overwrite: true });
      gsap.to(k.userData.borda.material, { opacity: alvo.bo, duration: 0.8, delay: atraso + 0.2, overwrite: true });
      const esc = novo === 'foco' && k === escolhido ? 2.0 : 1;
      gsap.to(k.scale, { x: esc, y: esc, duration: 1.2, ease: 'power3.inOut', delay: atraso });
    }
  }

  let limpo = false;
  (function quadro() {
    if (parede.visible) { renderer.render(cena, camera); limpo = false; } else if (!limpo) { renderer.clear(); limpo = true; }
    requestAnimationFrame(quadro);
  })();
  return { aplicar };
}
