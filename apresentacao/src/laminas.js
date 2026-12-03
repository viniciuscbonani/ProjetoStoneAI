import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Lâminas de vidro em leque (referências A7 e B3), em verde-claro, e fundo de vidro canelado (A5).
// Um só objeto atravessa o deck: protagonista na capa, depois desce e vira fundo.

const FOV = 30, DIST = 14;

/* ---------- fundo de vidro canelado (A5): luz suave vista através de caneluras verticais ---------- */
const fragCanelado = /* glsl */`
uniform float t; uniform float forca;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mancha(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c) / r; return exp(-dot(d, d)); }
vec3 luz(vec2 p){
  vec3 menta = vec3(0.70, 0.96, 0.76), verde = vec3(0.0, 0.62, 0.12), branco = vec3(0.95, 1.0, 0.96);
  vec3 c = vec3(0.0);
  c += menta * 0.85 * mancha(p, vec2(1.30 + 0.06 * sin(t * 0.11), 0.96 + 0.03 * cos(t * 0.09)), vec2(0.55, 0.16));
  c += branco * 0.45 * mancha(p, vec2(1.42 + 0.04 * sin(t * 0.13 + 1.0), 1.0), vec2(0.16, 0.07));
  c += verde * 0.8 * mancha(p, vec2(0.85 + 0.05 * cos(t * 0.07), 0.98), vec2(0.45, 0.12));
  c += vec3(0.0, 0.30, 0.20) * 0.55 * mancha(p, vec2(1.55, 0.35), vec2(0.5, 0.35));
  c += vec3(0.0, 0.18, 0.08) * 0.35 * mancha(p, vec2(0.3, 0.9), vec2(0.5, 0.25));
  return c;
}
void main(){
  vec2 p = vec2(vUv.x * 1.7778, vUv.y);
  float N = 92.0;                        // caneluras na largura
  float fx = vUv.x * N, cel = floor(fx), f = fract(fx);
  // cada canelura é uma lente: comprime e desloca o que está atrás
  float sx = (cel + 0.5 + (f - 0.5) * 0.28) / N * 1.7778 + (h(vec2(cel, 3.0)) - 0.5) * 0.012;
  vec3 c = luz(vec2(sx, p.y));
  float borda = smoothstep(0.0, 0.10, f) * smoothstep(1.0, 0.80, f);
  c *= 0.72 + 0.28 * borda;
  c += luz(vec2(sx, p.y)) * 0.25 * smoothstep(0.06, 0.0, abs(f - 0.12));   // fio de brilho na aresta
  c += (h(vUv * 1600.0 + t) - 0.5) * 0.025;                               // grão
  gl_FragColor = vec4(c * forca + vec3(0.008, 0.012, 0.01), 1.0);
}`;

/* ---------- estúdio de luz verde-clara para os reflexos ---------- */
function estudio(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x07120c, side: THREE.BackSide })));
  const painel = (w, h, cor, forca, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); env.add(m);
  };
  painel(14, 3.5, '#c6f7cf', 3.2, [0, 9, -2], [Math.PI / 2, 0, 0.3]);      // teto menta
  painel(2.2, 16, '#ffffff', 6.0, [10, 0, 2], [0, -Math.PI / 2, 0]);      // faixa branca à direita
  painel(1.4, 16, '#9ff0b4', 4.0, [-9, 1, 4], [0, Math.PI / 2, 0.2]);     // faixa menta à esquerda
  painel(12, 6, '#00db00', 1.4, [0, -2, -12], [0, 0, 0]);                 // verde Stone ao fundo
  painel(8, 2, '#5ee8c8', 1.6, [-3, -9, 0], [-Math.PI / 2, 0, 0]);        // reflexo turquesa de baixo
  painel(16, 5, '#bdf5c8', 1.6, [2, 6, 13], [0.5, Math.PI, 0]);          // luz grande atrás da câmera (reflete nas faces)
  painel(1.2, 12, '#ffffff', 4.5, [7, 2, 11], [0, Math.PI - 0.6, 0.4]);   // faixa branca diagonal atrás da câmera
  const pmrem = new THREE.PMREMGenerator(renderer);
  return pmrem.fromScene(env, 0.02).texture;
}

export function criarLaminas(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(1920, 1080, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const cena = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, DIST);

  // fundo canelado num plano atrás de tudo
  const zF = -10, altF = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (DIST - zF);
  const uni = { t: { value: 0 }, forca: { value: 0 } };
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(altF * 16 / 9, altF), new THREE.ShaderMaterial({
    uniforms: uni, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: fragCanelado,
  }));
  fundo.position.z = zF;
  cena.add(fundo);

  // pilha de lâminas em leque. Material próprio (pesquisa de 25/11): vidro empilhado com transmissão não se compõe
  // em tempo real (cada lâmina só enxerga os objetos opacos), então cada lâmina soma luz (mistura aditiva, sem ordem):
  // a face quase não aparece, a borda acende pelo fresnel e um brilho especular corre pela pilha quando ela gira.
  const mat = new THREE.ShaderMaterial({
    uniforms: { brilho: { value: 0 }, luz1: { value: new THREE.Vector3(0.6, 0.9, 0.7) }, luz2: { value: new THREE.Vector3(-0.8, 0.3, 0.6) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float brilho; uniform vec3 luz1; uniform vec3 luz2; varying vec3 vN; varying vec3 vV;
      void main(){
        vec3 V = normalize(vV); vec3 N = normalize(vN); N *= sign(dot(N, V) + 1e-4);
        float nv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - nv, 5.0);
        vec3 R = reflect(-V, N);
        float s1 = pow(max(dot(R, normalize(luz1)), 0.0), 140.0);
        float s2 = pow(max(dot(R, normalize(luz2)), 0.0), 16.0);
        float ceu = smoothstep(-0.3, 1.0, R.y);
        vec3 menta = vec3(0.72, 0.97, 0.78), agua = vec3(0.42, 0.95, 0.82), verde = vec3(0.05, 0.75, 0.25);
        vec3 c = mix(verde * 0.002, menta * 0.006, ceu);
        vec3 iri = mix(agua, menta, 0.5 + 0.5 * sin(fres * 7.0 + R.x * 4.0));
        c += iri * fres * 0.22;
        c += vec3(1.0) * s1 * 0.12 + menta * s2 * 0.01;
        gl_FragColor = vec4(c * brilho, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const N = 38;
  const geo = new RoundedBoxGeometry(3.6, 0.045, 2.3, 4, 0.02);
  const pilha = new THREE.Group();
  const leque = [];
  for (let i = 0; i < N; i++) {
    const eixo = new THREE.Group();
    const m = new THREE.Mesh(geo, mat);
    m.position.x = 1.55;              // a lâmina gira em torno da borda esquerda
    eixo.add(m);
    pilha.add(eixo);
    leque.push(eixo);
  }
  const raiz = new THREE.Group();
  raiz.add(pilha);
  cena.add(raiz);

  // poses: capa (protagonista, alto à direita), fundo (desce e se abre em espiral), fora
  const POSES = {
    capa: { x: 4.35, y: 0.25, z: 0, rx: 1.05, ry: 0.35, rz: -0.35, s: 1.15, giro: 0.1, passo: 0.07, brilho: 1, canelado: 0 },
    fundo: { x: 5.7, y: -3.5, z: -1.5, rx: 1.1, ry: 0.4, rz: -0.25, s: 1.6, giro: 0.13, passo: 0.08, brilho: 0.35, canelado: 0 },
    canto: { x: 6.6, y: -3.6, z: -3, rx: 1.1, ry: 0.4, rz: -0.2, s: 1.6, giro: 0.15, passo: 0.11, brilho: 0.0, canelado: 1 },
  };
  const e = { ...POSES.capa, brilho: 0 };

  function aplicarPose() {
    raiz.position.set(e.x, e.y, e.z);
    raiz.rotation.set(e.rx, e.ry, e.rz);
    raiz.scale.setScalar(e.s);
  }

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1);
  composer.setSize(1920, 1080);
  composer.addPass(new RenderPass(cena, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1920, 1080), 0.35, 0.5, 0.7));
  composer.addPass(new OutputPass());

  const relogio = new THREE.Clock();
  let ativo = true;
  (function quadro() {
    requestAnimationFrame(quadro);
    if (!ativo) return;
    const t = relogio.getElapsedTime();
    uni.t.value = t;
    uni.forca.value = e.canelado;
    // o leque respira devagar
    const giro = e.giro * (1 + 0.12 * Math.sin(t * 0.35));
    leque.forEach((eixo, i) => {
      const k = i - (N - 1) / 2;
      eixo.rotation.y = k * giro + 0.04 * Math.sin(t * 0.3 + i * 0.15);
      eixo.position.y = k * e.passo;
    });
    pilha.rotation.y = t * 0.025;
    mat.uniforms.brilho.value = e.brilho;
    mat.visible = e.brilho > 0.005;
    aplicarPose();
    composer.render();
  })();

  return {
    pose(nome, d = 1.8) {
      gsap.to(e, { ...POSES[nome], duration: d, ease: 'power3.inOut', overwrite: true });
    },
    entrar(d = 2.4) {
      Object.assign(e, POSES.capa, { brilho: 0, rz: POSES.capa.rz + 0.5, giro: 0.02 });
      gsap.to(e, { ...POSES.capa, duration: d, ease: 'power3.out', overwrite: true });
    },
    pausar(v) { ativo = !v; },
  };
}
