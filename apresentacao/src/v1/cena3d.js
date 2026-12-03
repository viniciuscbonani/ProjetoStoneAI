import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import svgSimbolo from '../../img/stone-simbolo.svg';

// v1 (reconstruída): aurora + símbolo da Stone extrudado em 3D, que atravessa a apresentação.

const MEIA_ALT = Math.tan(THREE.MathUtils.degToRad(17.5)) * 10;
const MEIA_LARG = MEIA_ALT * 16 / 9;

const fragAurora = /* glsl */`
uniform float t; uniform float forca; uniform float fraco;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ru(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*ru(p); p*=2.03; a*=0.5; } return v; }
void main(){
  vec2 uv = vUv; float x = uv.x * 1.7778;
  float n = fbm(vec2(x * 0.9 + t * 0.025, t * 0.04));
  float centro = 0.62 + 0.18 * sin(x * 1.3 + t * 0.07 + n * 3.0);
  float faixa = exp(-pow((uv.y - centro) * 3.0, 2.0));
  float fios = fbm(vec2(x * 7.0 + n * 5.0, uv.y * 1.2 - t * 0.06));
  float cortina = smoothstep(0.25, 0.95, fios);
  float a = faixa * (0.35 + 0.9 * cortina);
  float base = exp(-pow((uv.y - 0.05) * 2.2, 2.0)) * 0.25 * (0.6 + 0.4 * fbm(vec2(x * 2.0 - t * 0.03, 3.0)));
  vec3 cor = mix(vec3(0.0, 0.28, 0.06), vec3(0.25, 1.0, 0.3), cortina);
  cor = mix(cor, vec3(0.75, 1.0, 0.8), pow(cortina, 6.0) * faixa);
  float alfa = clamp(a * forca + a * fraco * 0.22 + base * (forca + fraco * 0.5), 0.0, 1.0);
  gl_FragColor = vec4(cor * alfa, alfa);
}`;

export function criarCena(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = false;

  const cenaFundo = new THREE.Scene();
  const camFundo = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniAurora = { t: { value: 0 }, forca: { value: 0 }, fraco: { value: 0.35 } };
  cenaFundo.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uniAurora, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fragAurora,
  })));

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, 10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const corVerde = new THREE.Color('#00c800');
  const corBranca = new THREE.Color('#f2fff2');
  const material = new THREE.MeshPhysicalMaterial({
    color: corVerde.clone(), metalness: 0.35, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05,
    emissive: new THREE.Color('#008a00'), emissiveIntensity: 0.3, envMapIntensity: 1.1,
  });
  const materialCauda = material.clone();
  materialCauda.transparent = true;
  materialCauda.opacity = 0.55;

  const dados = new SVGLoader().parse(svgSimbolo);
  const grupo = new THREE.Group();
  const simbolo = new THREE.Group();
  dados.paths.forEach((p, i) => {
    const cauda = i >= 2;
    SVGLoader.createShapes(p).forEach(forma => {
      const geo = new THREE.ExtrudeGeometry(forma, { depth: 26, bevelEnabled: true, bevelThickness: 7, bevelSize: 4.5, bevelSegments: 10, curveSegments: 64 });
      simbolo.add(new THREE.Mesh(geo, cauda ? materialCauda : material));
    });
  });
  const caixa = new THREE.Box3().setFromObject(simbolo);
  const centro = caixa.getCenter(new THREE.Vector3());
  simbolo.children.forEach(m => m.geometry.translate(-centro.x, -centro.y, -centro.z));
  const k = 2.4 / (caixa.max.x - caixa.min.x);
  simbolo.scale.set(k, -k, k);
  grupo.add(simbolo);
  cena.add(grupo);

  const luz = new THREE.DirectionalLight(0xffffff, 2.2);
  luz.position.set(-4, 5, 6);
  cena.add(luz);
  const contraLuz = new THREE.DirectionalLight(0x7dff7d, 2.5);
  contraLuz.position.set(5, -2, -4);
  cena.add(contraLuz);

  const est = { x: 0.5, y: 0, s: 0, rx: 0, ry: 0, verde: 0 };
  const rato = { x: 0, y: 0, ax: 0, ay: 0 };
  let giro = 0;
  const relogio = new THREE.Clock();

  function quadro() {
    const dt = Math.min(relogio.getDelta(), 0.05);
    const t = relogio.elapsedTime;
    giro += dt * 0.28;
    rato.ax += (rato.x - rato.ax) * 0.04;
    rato.ay += (rato.y - rato.ay) * 0.04;
    uniAurora.t.value = t;
    grupo.position.set(est.x * MEIA_LARG + rato.ax * 0.15, est.y * MEIA_ALT + Math.sin(t * 0.8) * 0.06 - rato.ay * 0.1, 0);
    grupo.scale.setScalar(Math.max(est.s, 0.0001));
    grupo.rotation.set(est.rx + rato.ay * 0.15 + Math.sin(t * 0.5) * 0.08, est.ry + giro + rato.ax * 0.25, Math.sin(t * 0.3) * 0.05);
    grupo.visible = est.s > 0.002;
    material.color.copy(corVerde).lerp(corBranca, est.verde);
    material.emissiveIntensity = 0.3 * (1 - est.verde);
    materialCauda.color.copy(material.color);
    materialCauda.emissiveIntensity = material.emissiveIntensity;
    contraLuz.color.setHSL(0.33, 1 - est.verde * 0.8, 0.6 + est.verde * 0.3);
    renderer.clear();
    renderer.render(cenaFundo, camFundo);
    renderer.render(cena, camera);
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  return {
    redimensionar(escala) {
      renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * escala, 2));
      renderer.setSize(1920, 1080, false);
    },
    pose(p, duracao) {
      gsap.to(est, { x: p.x, y: p.y, s: p.s, rx: p.rx, ry: p.ry, duration: duracao, ease: 'power3.inOut', overwrite: 'auto' });
    },
    modo(modo, duracao) {
      const alvo = { aurora: [1, 0], escuro: [0, 0], verde: [0, 1] }[modo] || [0, 0];
      gsap.to(uniAurora.forca, { value: alvo[0], duration: duracao, ease: 'power2.inOut' });
      gsap.to(uniAurora.fraco, { value: modo === 'escuro' ? 0.35 : 0, duration: duracao, ease: 'power2.inOut' });
      gsap.to(est, { verde: alvo[1], duration: duracao, ease: 'power2.inOut' });
    },
    chegada() {
      const alvo = { ry: est.ry, rx: est.rx };
      gsap.killTweensOf(est, 's,rx,ry');
      gsap.fromTo(est, { s: 0, ry: alvo.ry - Math.PI * 2.5, rx: alvo.rx + 1.2 }, { s: 1.6, ry: alvo.ry, rx: alvo.rx, duration: 3.2, ease: 'expo.out', delay: 0.2 });
      gsap.fromTo(uniAurora.forca, { value: 0 }, { value: 1, duration: 4, ease: 'power2.out' });
    },
    mouse(x, y) { rato.x = x; rato.y = y; },
  };
}

// Sem WebGL: o mesmo símbolo em SVG, movido em 2D.
export function criarCenaPlana(palco) {
  const img = document.createElement('img');
  img.src = 'img/stone-simbolo.svg';
  img.style.cssText = 'position:absolute;left:960px;top:540px;width:420px;height:420px;margin:-210px 0 0 -210px;pointer-events:none;filter:drop-shadow(0 30px 80px rgba(0,219,0,.35))';
  palco.insertBefore(img, palco.querySelector('#gl'));
  const est = { x: 0.5, y: 0, s: 0, verde: 0 };
  gsap.ticker.add(() => gsap.set(img, { x: est.x * 960, y: -est.y * 540, scale: est.s * 0.75, rotation: gsap.ticker.time * 6 }));
  return {
    redimensionar() {},
    pose(p, d) { gsap.to(est, { x: p.x, y: p.y, s: p.s, duration: d, ease: 'power3.inOut', overwrite: 'auto' }); },
    modo(m, d) { gsap.to(est, { verde: m === 'verde' ? 1 : 0, duration: d }); },
    chegada() { gsap.fromTo(est, { s: 0 }, { s: 1.6, duration: 2.4, ease: 'expo.out', delay: 0.2 }); },
    mouse() {},
  };
}
