import * as THREE from 'three';
import { gsap } from 'gsap';

// Camada WebGL atrás dos slides: aurora (fundo D) e a parede de Reels do slide de método.
// Os aparelhos são mockups em PNG no HTML (ver aparelhos em deck.js).

const FOV = 30, DIST = 12;
const MEIA_ALT = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DIST;
const MEIA_LARG = MEIA_ALT * 16 / 9;

const fragAurora = /* glsl */`
uniform float t; uniform float forca;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ru(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*ru(p); p*=2.02; a*=0.5; } return v; }
void main(){
  vec2 uv = vUv; float x = uv.x * 1.7778;
  float n = fbm(vec2(x * 0.7 + t * 0.02, t * 0.03));
  float centro = 0.66 + 0.16 * sin(x * 1.1 + t * 0.05 + n * 2.5);
  float faixa = exp(-pow((uv.y - centro) * 2.6, 2.0));
  float fios = fbm(vec2(x * 3.2 + n * 2.2, uv.y * 0.8 - t * 0.04));
  float cortina = smoothstep(0.3, 0.85, fios);
  float a = faixa * (0.25 + 0.75 * cortina) * (0.6 + 0.4 * smoothstep(0.0, 1.0, uv.x));
  vec3 cor = mix(vec3(0.0, 0.22, 0.05), vec3(0.15, 0.95, 0.25), cortina);
  cor = mix(cor, vec3(0.7, 1.0, 0.75), pow(cortina, 5.0) * faixa * 0.6);
  float alfa = clamp(a * forca * 0.9, 0.0, 1.0);
  gl_FragColor = vec4(cor * alfa, alfa);
}`;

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

export function criarEstudio(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.autoClear = false;
  const anisotropia = renderer.capabilities.getMaxAnisotropy();

  const cenaFundo = new THREE.Scene();
  const camFundo = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniAurora = { t: { value: 0 }, forca: { value: 0 } };
  cenaFundo.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uniAurora, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fragAurora,
  })));

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, DIST);
  cena.add(new THREE.AmbientLight(0xffffff, 1.2));

  /* parede de Reels */
  const carregador = new THREE.TextureLoader();
  const texReels = Array.from({ length: 16 }, (_, i) => {
    const t = carregador.load(`locais/reels/r${i}.jpg`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropia;
    return t;
  });
  const parede = new THREE.Group();
  parede.visible = false;
  cena.add(parede);
  const COLS = 16, LINS = 9;
  const geoFace = planoArredondado(0.54, 0.96, 0.05), geoBorda = planoArredondado(0.6, 1.02, 0.07);
  const cartoes = [];
  for (let l = 0; l < LINS; l++) for (let c = 0; c < COLS; c++) {
    const i = l * COLS + c;
    const tex = texReels[(i * 7 + (i % 5)) % 16];
    const k = new THREE.Group();
    const borda = new THREE.Mesh(geoBorda, new THREE.MeshBasicMaterial({ color: '#00db00', transparent: true, opacity: 0, toneMapped: false }));
    borda.position.z = -0.004;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 });
    k.add(borda, new THREE.Mesh(geoFace, mat));
    k.userData = { mat, borda, base: new THREE.Vector3((c - (COLS - 1) / 2) * 0.66, (l - (LINS - 1) / 2) * 1.1, 0) };
    k.position.copy(k.userData.base);
    parede.add(k);
    cartoes.push(k);
  }
  const ordem = cartoes.map((k, i) => ({ k, r: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 })).sort((a, b) => a.r - b.r).map(o => o.k);
  const nTop = Math.round(cartoes.length * 0.1);
  const topo = new Set(ordem.slice(0, nTop)), controle = new Set(ordem.slice(nTop, nTop * 2));

  function pintar(tl, t, modo) {
    for (const k of cartoes) {
      const eTop = topo.has(k), eCtrl = controle.has(k);
      const alvo = modo === 'amostra'
        ? (eTop ? { o: 1, z: 0.9, bo: 1 } : eCtrl ? { o: 0.85, z: 0.45, bo: 0.7 } : { o: 0.07, z: -0.4, bo: 0 })
        : modo === 'foco' ? (eTop ? { o: 0.35, z: 0.3, bo: 0.35 } : { o: 0.04, z: -0.4, bo: 0 })
        : { o: 0.55, z: 0, bo: 0 };
      const atraso = modo === 'amostra' ? Math.random() * 0.7 : 0;
      k.userData.borda.material.color.set(eTop ? '#00db00' : '#ffffff');
      tl.to(k.userData.mat, { opacity: alvo.o, duration: 1, ease: 'power2.inOut' }, t + atraso);
      tl.to(k.position, { z: alvo.z, duration: 1.2, ease: 'power3.inOut' }, t + atraso);
      tl.to(k.userData.borda.material, { opacity: alvo.bo, duration: 0.8 }, t + atraso + 0.2);
    }
  }

  const cenas = {
    's-metodo': {
      entrar(tl) {
        parede.position.set(0.56 * MEIA_LARG, -0.05 * MEIA_ALT, -1.2);
        parede.rotation.set(-0.62, -0.32, -0.28);
        parede.visible = true;
        cartoes.forEach(k => {
          k.position.set(k.userData.base.x, k.userData.base.y, -4);
          k.userData.mat.opacity = 0; k.userData.borda.material.opacity = 0;
          const d = Math.hypot(k.userData.base.x - 4, k.userData.base.y + 3);
          tl.to(k.position, { z: 0, duration: 1.4, ease: 'power3.out' }, 0.1 + d * 0.09);
          tl.to(k.userData.mat, { opacity: 0.55, duration: 1, ease: 'power2.out' }, 0.1 + d * 0.09);
        });
        tl.fromTo(parede.rotation, { z: -0.12 }, { z: -0.28, duration: 3.2, ease: 'power2.out' }, 0);
      },
      passos: [tl => pintar(tl, 0, 'amostra'), tl => pintar(tl, 0, 'foco')],
    },
  };

  function esconderParede(tl) {
    cartoes.forEach(k => { tl.to(k.userData.mat, { opacity: 0, duration: 0.6 }, 0); tl.to(k.userData.borda.material, { opacity: 0, duration: 0.4 }, 0); });
    tl.set(parede, { visible: false }, 0.7);
  }

  const relogio = new THREE.Clock();
  const rato = { x: 0, y: 0, ax: 0, ay: 0 };
  (function quadro() {
    uniAurora.t.value = relogio.getElapsedTime();
    rato.ax += (rato.x - rato.ax) * 0.03; rato.ay += (rato.y - rato.ay) * 0.03;
    camera.position.set(rato.ax * 0.25, -rato.ay * 0.15, DIST);
    camera.lookAt(0, 0, 0);
    renderer.clear();
    renderer.render(cenaFundo, camFundo);
    if (parede.visible) renderer.render(cena, camera);
    requestAnimationFrame(quadro);
  })();

  return {
    redimensionar(escala) {
      renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * escala, 2));
      renderer.setSize(1920, 1080, false);
    },
    aplicar(id, passo, tl) {
      const c = cenas[id];
      if (!c) { esconderParede(tl); return; }
      c.entrar(tl);
      for (let k = 0; k < passo; k++) c.passos[k](tl);
    },
    passo(id, k, tl) { cenas[id]?.passos?.[k]?.(tl); },
    aurora(forca, d) { gsap.to(uniAurora.forca, { value: forca, duration: d, ease: 'power2.inOut' }); },
    mouse(x, y) { rato.x = x; rato.y = y; },
  };
}
