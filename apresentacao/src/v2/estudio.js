import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';

// v2 (reconstruída): notebook, celulares, cartões de Reel e telas soltas modelados em three.js.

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

function planoArredondado(w, h, r, seg = 10) {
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

const carregador = new THREE.TextureLoader();
const cacheTex = new Map();
let anisotropia = 8;
function textura(url, aspecto) {
  const chave = url + '|' + aspecto;
  if (cacheTex.has(chave)) return cacheTex.get(chave);
  const tex = carregador.load(url, t => {
    if (!aspecto) return;
    const a = t.image.width / t.image.height;
    if (a > aspecto) { t.repeat.set(aspecto / a, 1); t.offset.set((1 - aspecto / a) / 2, 0); }
    else { t.repeat.set(1, a / aspecto); t.offset.set(0, 1 - a / aspecto); }
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropia;
  cacheTex.set(chave, tex);
  return tex;
}
function texturaCanvas(w, h, desenhar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropia;
  return t;
}
const sombraTex = () => texturaCanvas(256, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(0.55, 'rgba(0,0,0,0.3)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});

const MAT = {
  aluminio: () => new THREE.MeshPhysicalMaterial({ color: '#25282a', metalness: 0.9, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
  titanio: () => new THREE.MeshPhysicalMaterial({ color: '#b7bcb9', metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
  preto: () => new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.25, metalness: 0.2 }),
  vidro: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.07, clearcoat: 1, depthWrite: false }),
  tela: tex => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
};

function criarNotebook() {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  raiz.add(corpo);
  const W = 3.4, D = 2.3;
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, 0.08, D, 4, 0.04), MAT.aluminio());
  base.position.y = 0.04;
  corpo.add(base);
  const teclas = texturaCanvas(1400, 520, (g, w, h) => {
    g.fillStyle = '#141617'; g.fillRect(0, 0, w, h);
    const linhas = 6, cols = 14, gap = 9, kw = (w - gap * (cols + 1)) / cols, kh = (h - gap * (linhas + 1)) / linhas;
    for (let l = 0; l < linhas; l++) for (let c = 0; c < cols; c++) {
      g.fillStyle = '#0b0c0d';
      const x = gap + c * (kw + gap), y = gap + l * (kh + gap);
      g.beginPath(); g.roundRect(x, y, kw, l === 0 ? kh * 0.6 : kh, 10); g.fill();
    }
  });
  const teclado = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.86, 1.0), new THREE.MeshStandardMaterial({ map: teclas, roughness: 0.6 }));
  teclado.rotation.x = -Math.PI / 2;
  teclado.position.set(0, 0.0805, -0.38);
  corpo.add(teclado);
  const trackpad = new THREE.Mesh(planoArredondado(1.25, 0.78, 0.06), new THREE.MeshStandardMaterial({ color: '#2e3133', roughness: 0.45, metalness: 0.6 }));
  trackpad.rotation.x = -Math.PI / 2;
  trackpad.position.set(0, 0.081, 0.62);
  corpo.add(trackpad);
  const dobradica = new THREE.Group();
  dobradica.position.set(0, 0.08, -D / 2 + 0.03);
  corpo.add(dobradica);
  const tampa = new THREE.Group();
  dobradica.add(tampa);
  const H = 2.2;
  const casco = new THREE.Mesh(new RoundedBoxGeometry(W, H, 0.05, 4, 0.025), MAT.aluminio());
  casco.position.y = H / 2;
  tampa.add(casco);
  const moldura = new THREE.Mesh(planoArredondado(W - 0.05, H - 0.05, 0.1), MAT.preto());
  moldura.position.set(0, H / 2, 0.0255);
  tampa.add(moldura);
  const telaMat = MAT.tela(null);
  const tela = new THREE.Mesh(planoArredondado(3.16, 1.975, 0.03), telaMat);
  tela.position.set(0, H / 2 + 0.06, 0.026);
  tampa.add(tela);
  const vidro = new THREE.Mesh(planoArredondado(W - 0.05, H - 0.05, 0.1), MAT.vidro());
  vidro.position.set(0, H / 2, 0.028);
  tampa.add(vidro);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, D * 1.9), new THREE.MeshBasicMaterial({ map: sombraTex(), transparent: true, depthWrite: false, opacity: 0.9 }));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = -0.02;
  corpo.add(sombra);
  raiz.userData = { corpo, dobradica, telaMat };
  return raiz;
}

function criarCelular() {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  raiz.add(corpo);
  const W = 0.8, H = 1.66;
  corpo.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, 0.085, 8, 0.12), MAT.titanio()));
  const frente = new THREE.Mesh(planoArredondado(W - 0.02, H - 0.02, 0.112), MAT.preto());
  frente.position.z = 0.0428;
  corpo.add(frente);
  const telaMat = MAT.tela(null);
  const tela = new THREE.Mesh(planoArredondado(W - 0.065, H - 0.065, 0.092), telaMat);
  tela.position.z = 0.0432;
  corpo.add(tela);
  const ilha = new THREE.Mesh(planoArredondado(0.2, 0.058, 0.029), new THREE.MeshBasicMaterial({ color: '#000' }));
  ilha.position.set(0, H / 2 - 0.085, 0.0436);
  corpo.add(ilha);
  const vidro = new THREE.Mesh(planoArredondado(W - 0.02, H - 0.02, 0.112), MAT.vidro());
  vidro.position.z = 0.0438;
  corpo.add(vidro);
  raiz.userData = { corpo, telaMat, aspecto: (W - 0.065) / (H - 0.065) };
  return raiz;
}

function criarCartao(tex) {
  const raiz = new THREE.Group();
  const borda = new THREE.Mesh(planoArredondado(0.6, 1.04, 0.07), new THREE.MeshBasicMaterial({ color: '#00db00', transparent: true, opacity: 0, toneMapped: false }));
  borda.position.z = -0.004;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, transparent: true, opacity: 1, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 });
  raiz.add(borda, new THREE.Mesh(planoArredondado(0.54, 0.96, 0.05), mat));
  raiz.userData = { mat, borda };
  return raiz;
}

function criarTelaSolta(tex) {
  const raiz = new THREE.Group();
  const fundo = new THREE.Mesh(planoArredondado(3.26, 2.08, 0.07), new THREE.MeshBasicMaterial({ color: '#2a2e2c', transparent: true }));
  fundo.position.z = -0.005;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true });
  raiz.add(fundo, new THREE.Mesh(planoArredondado(3.2, 2.0, 0.05), mat));
  return raiz;
}

export function criarEstudio(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.autoClear = false;
  anisotropia = renderer.capabilities.getMaxAnisotropy();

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
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  cena.environmentIntensity = 0.9;
  const luz = new THREE.DirectionalLight(0xffffff, 1.6);
  luz.position.set(-5, 6, 8);
  cena.add(luz);
  const recorte = new THREE.DirectionalLight(0xdfffe0, 1.4);
  recorte.position.set(6, 3, -5);
  cena.add(recorte);

  const note = criarNotebook();
  cena.add(note);
  const fones = Array.from({ length: 6 }, () => { const f = criarCelular(); cena.add(f); return f; });

  const parede = new THREE.Group();
  cena.add(parede);
  const COLS = 16, LINS = 9;
  const texReels = Array.from({ length: 16 }, (_, i) => textura(`locais/reels/r${i}.jpg`, 0.54 / 0.96));
  const cartoes = [];
  for (let l = 0; l < LINS; l++) for (let c = 0; c < COLS; c++) {
    const i = l * COLS + c;
    const k = criarCartao(texReels[(i * 7 + (i % 5)) % 16]);
    k.userData.base = new THREE.Vector3((c - (COLS - 1) / 2) * 0.66, (l - (LINS - 1) / 2) * 1.1, 0);
    k.position.copy(k.userData.base);
    parede.add(k);
    cartoes.push(k);
  }
  const ordem = cartoes.map((k, i) => ({ k, r: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 })).sort((a, b) => a.r - b.r).map(o => o.k);
  const nTop = Math.round(cartoes.length * 0.1);
  const topo = ordem.slice(0, nTop), controle = ordem.slice(nTop, nTop * 2);

  const telasSoltas = ['panorama', 'diagnostico', 'perguntar', 'criar', 'avaliar'].map(n => {
    const t = criarTelaSolta(textura(`locais/telas/${n}-dark.png`));
    cena.add(t);
    return t;
  });

  const texTelas = Object.fromEntries(['perguntar', 'criar', 'avaliar', 'panorama', 'diagnostico', 'inicio'].map(n => [n, textura(`locais/telas/${n}-dark.png`)]));
  texTelas.mcp = textura('locais/telas/mcp-previa.png');
  const aspFone = fones[0].userData.aspecto;
  const texFone = nome => textura(nome, aspFone);
  const videoTex = {};
  for (const id of ['video-plataforma', 'video-mcp']) {
    const v = document.getElementById(id);
    if (!v) continue;
    v.addEventListener('loadeddata', () => {
      const t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.SRGBColorSpace;
      videoTex[id] = t;
    }, { once: true });
  }

  const P = (x, y, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => ({ x: x * MEIA_LARG, y: y * MEIA_ALT, z, rx, ry, rz, s });
  const FORA = {
    note: P(0.4, -2.2, -2, 0.3, -0.6, 0),
    fone: i => P(0.2 + i * 0.12, -2.0, -1, 0.4, -0.4, 0.2),
    tela: i => P(0.6, -2.2 - i * 0.2, -3, 0, -0.5, 0),
  };
  function ir(obj, p, tl, t = 0, d = 1.6, ease = 'power3.inOut') {
    tl.to(obj.position, { x: p.x, y: p.y, z: p.z, duration: d, ease }, t);
    tl.to(obj.rotation, { x: p.rx, y: p.ry, z: p.rz, duration: d, ease }, t);
    tl.to(obj.scale, { x: p.s, y: p.s, z: p.s, duration: d, ease }, t);
  }
  const tampa = (ang, tl, t = 0, d = 1.6) => tl.to(note.userData.dobradica.rotation, { x: ang, duration: d, ease: 'power3.inOut' }, t);
  const ABERTA = -0.2, FECHADA = Math.PI / 2 - 0.015;
  function telaNote(tex) { note.userData.telaMat.map = tex; note.userData.telaMat.needsUpdate = true; }
  function telaFone(f, tex) { f.userData.telaMat.map = tex; f.userData.telaMat.needsUpdate = true; }
  function pintarCartoes(tl, t, modo) {
    for (const k of cartoes) {
      const m = k.userData.mat, b = k.userData.borda.material;
      const eTop = topo.includes(k), eCtrl = controle.includes(k);
      const alvo = modo === 'amostra' ? (eTop ? { o: 1, z: 0.9, bo: 1 } : eCtrl ? { o: 0.85, z: 0.45, bo: 0.7 } : { o: 0.07, z: -0.4, bo: 0 }) : { o: 0.55, z: 0, bo: 0 };
      const atraso = modo === 'amostra' ? Math.random() * 0.7 : 0;
      tl.to(m, { opacity: alvo.o, duration: 1, ease: 'power2.inOut' }, t + atraso);
      tl.to(k.position, { z: alvo.z, duration: 1.2, ease: 'power3.inOut' }, t + atraso);
      tl.to(b, { opacity: alvo.bo, duration: 0.8 }, t + atraso + 0.2);
      b.color.set(eTop ? '#00db00' : '#ffffff');
    }
  }

  const cenas = {
    's-capa': {
      entrar(tl, primeira) {
        telaNote(texTelas.panorama);
        telaFone(fones[0], texFone('img/criativo3_capa.jpg'));
        telaFone(fones[1], texFone('locais/reels/stone1.jpg'));
        if (primeira) {
          note.position.set(0.5 * MEIA_LARG, -1.4 * MEIA_ALT, 0); note.rotation.set(0.5, -0.5, 0);
          note.userData.dobradica.rotation.x = FECHADA;
        }
        ir(note, P(0.42, -0.44, 0.6, 0.32, -0.52, 0.02, 1.3), tl, 0, 2.0, 'power3.out');
        tampa(ABERTA, tl, primeira ? 0.9 : 0, 1.8);
        ir(fones[0], P(0.76, -0.1, 2.0, 0.12, -0.42, -0.06, 1.05), tl, primeira ? 1.4 : 0.2, 1.8, 'power3.out');
        ir(fones[1], P(0.06, -0.38, 3.2, 0.18, 0.38, 0.08, 0.95), tl, primeira ? 1.6 : 0.3, 1.8, 'power3.out');
        return ['note', 0, 1];
      },
    },
    's-mudanca': {
      entrar(tl) {
        telaFone(fones[1], texFone('locais/reels/stone1.jpg'));
        ir(fones[1], P(0.5, -0.04, 1.6, 0.1, -0.5, -0.12, 1.75), tl, 0.1, 1.8);
        return [1];
      },
      passos: [() => [1], () => []],
    },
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
        return ['parede'];
      },
      passos: [
        tl => { pintarCartoes(tl, 0, 'amostra'); return ['parede']; },
        tl => {
          telaFone(fones[2], texFone('locais/reels/r0.jpg'));
          fones[2].position.set(0.55 * MEIA_LARG, -1.6 * MEIA_ALT, 2);
          ir(fones[2], P(0.36, -0.05, 3.2, 0.04, -0.28, 0.0, 1.3), tl, 0, 1.4, 'power3.out');
          return ['parede', 2];
        },
      ],
    },
    's-plataforma': {
      entrar(tl) {
        telaNote(videoTex['video-plataforma'] || texTelas.perguntar);
        ir(note, P(0.34, -0.5, 1.2, 0.26, -0.46, 0.01, 1.12), tl, 0, 1.8);
        tampa(ABERTA, tl, 0.2, 1.6);
        return ['note'];
      },
      passos: [
        tl => {
          ir(note, P(0.55, -1.3, -3, 0.5, -0.9, 0, 1), tl, 0, 1.3);
          telasSoltas.forEach((t, i) => {
            const alvo = P(0.06 + i * 0.13, 0.56 - i * 0.27, -1.2 + i * 0.55, -0.08, -0.42, 0.0, 0.92);
            t.position.set(alvo.x + 3, alvo.y - 3, alvo.z - 3); t.rotation.set(0, -0.9, 0); t.scale.setScalar(0.9);
            ir(t, alvo, tl, 0.35 + i * 0.12, 1.5, 'power3.out');
          });
          return ['telas'];
        },
      ],
    },
    's-mcp': {
      entrar(tl) {
        telaNote(videoTex['video-mcp'] || texTelas.mcp);
        ir(note, P(0.32, -0.5, 1.6, 0.2, -0.24, 0, 1.12), tl, 0, 1.8);
        tampa(ABERTA + 0.08, tl, 0, 1.6);
        return ['note'];
      },
    },
    's-criativos': {
      entrar(tl) {
        fones.forEach((f, i) => {
          telaFone(f, texFone(`img/criativo${i + 1}_capa.jpg`));
          const d = i - 2.5;
          if (f.position.y <= -MEIA_ALT * 1.2) f.position.set(d * 1.6, -2.2 * MEIA_ALT, 1);
          ir(f, P(d * 0.285, -0.2 - Math.abs(d) * 0.02, 1.4 - Math.abs(d) * 0.35, 0.06, d * -0.16, d * 0.02, 1.55), tl, 0.15 + Math.abs(d) * 0.1, 1.7, 'power3.out');
        });
        return [0, 1, 2, 3, 4, 5];
      },
      passos: [
        tl => {
          fones.forEach((f, i) => {
            if (i === 2) ir(f, P(-0.3, -0.14, 3.4, 0.04, 0.3, 0, 1.45), tl, 0, 1.4);
            else {
              const k = i < 2 ? i : i - 1;
              ir(f, P(-0.8 + k * 0.08, -0.28 + k * 0.01, -0.6 - k * 0.5, 0.06, 0.55, 0, 1.4), tl, 0.04 * k, 1.4);
            }
          });
          return [0, 1, 2, 3, 4, 5];
        },
      ],
    },
  };

  function aplicar(id, passo, tl, primeira) {
    const c = cenas[id];
    let usados = [];
    if (c) {
      usados = c.entrar(tl, primeira) || [];
      for (let k = 0; k < passo; k++) usados = c.passos[k](tl) || usados;
    }
    sairDoQueNaoUsa(usados, tl);
  }
  function sairDoQueNaoUsa(usados, tl) {
    if (!usados.includes('note')) ir(note, FORA.note, tl, 0, 1.2, 'power2.in');
    fones.forEach((f, i) => { if (!usados.includes(i)) ir(f, FORA.fone(i), tl, 0, 1.1, 'power2.in'); });
    if (!usados.includes('telas')) telasSoltas.forEach((t, i) => ir(t, FORA.tela(i), tl, 0, 1.0, 'power2.in'));
    if (!usados.includes('parede')) {
      cartoes.forEach(k => { tl.to(k.userData.mat, { opacity: 0, duration: 0.6 }, 0); tl.to(k.userData.borda.material, { opacity: 0, duration: 0.4 }, 0); });
      tl.set(parede, { visible: false }, 0.7);
    }
  }
  function passo(id, k, tl) {
    const usados = cenas[id]?.passos?.[k]?.(tl) || [];
    sairDoQueNaoUsa(usados, tl);
  }

  // começa tudo fora de cena
  note.position.set(FORA.note.x, FORA.note.y, FORA.note.z);
  fones.forEach((f, i) => { const p = FORA.fone(i); f.position.set(p.x, p.y, p.z); });
  telasSoltas.forEach((t, i) => { const p = FORA.tela(i); t.position.set(p.x, p.y, p.z); });
  cartoes.forEach(k => { k.userData.mat.opacity = 0; });

  const relogio = new THREE.Clock();
  const rato = { x: 0, y: 0, ax: 0, ay: 0 };
  (function quadro() {
    const t = relogio.getElapsedTime();
    uniAurora.t.value = t;
    rato.ax += (rato.x - rato.ax) * 0.03; rato.ay += (rato.y - rato.ay) * 0.03;
    camera.position.set(rato.ax * 0.25, -rato.ay * 0.15, DIST);
    camera.lookAt(0, 0, 0);
    note.userData.corpo.position.y = Math.sin(t * 0.6) * 0.03;
    fones.forEach((f, i) => {
      f.userData.corpo.position.y = Math.sin(t * 0.8 + i * 1.3) * 0.05;
      f.userData.corpo.rotation.z = Math.sin(t * 0.5 + i) * 0.015;
    });
    renderer.clear();
    renderer.render(cenaFundo, camFundo);
    renderer.render(cena, camera);
    requestAnimationFrame(quadro);
  })();

  return {
    redimensionar(escala) {
      renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * escala, 2));
      renderer.setSize(1920, 1080, false);
    },
    aplicar, passo,
    aurora(forca, d) { gsap.to(uniAurora.forca, { value: forca, duration: d, ease: 'power2.inOut' }); },
    mouse(x, y) { rato.x = x; rato.y = y; },
    telaPlataforma(nome) { if (texTelas[nome]) telaNote(texTelas[nome]); },
    usarVideo(id) { if (videoTex[id]) telaNote(videoTex[id]); },
  };
}
