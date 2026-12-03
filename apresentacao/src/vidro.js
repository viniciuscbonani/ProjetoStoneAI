import { gsap } from 'gsap';

// Celular de vidro (o "Reel de vidro"): até 6 placas 9:16 de vidro grosso, desenhadas por raymarching num shader de
// tela cheia (WebGL2). Refração, reflexo de um estúdio verde-claro feito à mão e dispersão por canal. Uma placa pode
// ter a capa de um criativo dentro (plano no meio da espessura). O mesmo canvas desenha o fundo de todo o deck:
// escuro com um brilho verde e, na plataforma, a luz vista por vidro canelado.

const MAX = 6;
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 res; uniform float t; uniform vec2 jit;   // jit: deslocamento de subpixel (acúmulo de amostras quando parado)
uniform vec3 pos[6]; uniform mat3 rot[6]; uniform float esc[6]; uniform float alfa[6]; uniform float tex[6];
uniform float tor[6];      // torção em torno do eixo longo (deformação nas transições)
uniform float liga;        // fusão líquida entre as placas (união suave; 0 = separadas)
uniform vec3 brilho;      // xy: centro do brilho verde (uv), z: força
uniform float canelado;   // 0..1: luz vista por vidro canelado (A5)
uniform sampler2D atlas;  // grade 6×4, 512×910 cada: 0-5 criativos, 6-16 Reels, 17 Reel de exemplo, 18-19 QR codes
uniform float img[6];
uniform vec2 dim[6];      // meia largura e meia altura de cada placa (celular 0,80×1,45; quadrado do QR 0,80×0,80)     // 0..1: quanto da imagem aparece dentro da placa (0 = só vidro)
out vec4 cor;

const vec2 B = vec2(0.80, 1.45); const float R = 0.30; const float H = 0.11; const float E = 0.07;

float sdCel(vec3 q, float tw, vec2 b){
  if (abs(tw) > 0.001) { float a = q.y * tw, c = cos(a), s = sin(a); q.xz = mat2(c, -s, s, c) * q.xz; }
  vec2 e = abs(q.xy) - b + R; float d2 = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - R;
  vec2 w = vec2(d2, abs(q.z) - H); return length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - E;
}
vec3 local(int i, vec3 p){ return rot[i] * (p - pos[i]) / esc[i]; }
float obj(int i, vec3 p){ return sdCel(local(i, p), tor[i], dim[i]) * esc[i] / (1.0 + abs(tor[i]) * 0.9); }
vec2 mapa(vec3 p){
  float d = 1e9, id = -1.0;
  float u = 1e9;
  for (int i = 0; i < 6; i++) {
    if (alfa[i] < 0.01) continue;
    float di = obj(i, p);
    if (di < d) { d = di; id = float(i); }
    if (liga > 0.001) { float h = clamp(0.5 + 0.5 * (di - u) / liga, 0.0, 1.0); u = mix(di, u, h) - liga * h * (1.0 - h); } else u = min(u, di);
  }
  return vec2(u, id);
}
vec3 normalObj(int i, vec3 p){
  vec2 e = vec2(0.0015, -0.0015);
  if (liga > 0.001) return normalize(e.xyy * mapa(p + e.xyy).x + e.yyx * mapa(p + e.yyx).x + e.yxy * mapa(p + e.yxy).x + e.xxx * mapa(p + e.xxx).x);
  return normalize(e.xyy * obj(i, p + e.xyy) + e.yyx * obj(i, p + e.yyx) + e.yxy * obj(i, p + e.yxy) + e.xxx * obj(i, p + e.xxx));
}
vec3 ambiente(vec3 d){
  vec3 menta = vec3(0.70, 1.0, 0.78), verde = vec3(0.0, 0.86, 0.25), branco = vec3(1.0);
  float az = atan(d.x, -d.z);
  vec3 c = vec3(0.001, 0.002, 0.0015);
  c += menta * 1.6 * smoothstep(0.55, 0.95, d.y) * (0.6 + 0.4 * sin(az * 2.0));
  c += branco * 3.5 * exp(-pow((az - 1.1) * 7.0, 2.0)) * smoothstep(-0.3, 0.5, d.y);
  c += menta * 2.2 * exp(-pow((az + 1.4) * 6.0, 2.0)) * smoothstep(-0.1, 0.7, d.y);
  c += verde * 0.5 * smoothstep(-0.2, -0.8, d.y);
  c += menta * 0.45 * smoothstep(0.1, 1.0, d.z) * smoothstep(-0.6, 0.6, d.y - d.x * 0.4);
  c += menta * 0.9 * pow(0.5 + 0.5 * sin(d.y * 22.0 + az * 3.0), 30.0) * smoothstep(-0.4, 0.4, d.y);
  return c;
}
vec3 fundo(vec2 uv){
  float g = exp(-pow(length((uv - brilho.xy) * vec2(1.6, 1.0)), 2.0) * 5.0);
  return vec3(0.0012, 0.0022, 0.0016) + vec3(0.0, 0.035, 0.012) * g * g * brilho.z;
}
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mancha(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c) / r; return exp(-dot(d, d)); }
vec3 luzCanelada(vec2 p){
  vec3 menta = vec3(0.70, 0.96, 0.76), verde = vec3(0.0, 0.62, 0.12), branco = vec3(0.95, 1.0, 0.96);
  vec3 c = vec3(0.0);
  c += menta * 0.85 * mancha(p, vec2(1.30 + 0.06 * sin(t * 0.11), 0.96 + 0.03 * cos(t * 0.09)), vec2(0.55, 0.16));
  c += branco * 0.45 * mancha(p, vec2(1.42 + 0.04 * sin(t * 0.13 + 1.0), 1.0), vec2(0.16, 0.07));
  c += verde * 0.8 * mancha(p, vec2(0.85 + 0.05 * cos(t * 0.07), 0.98), vec2(0.45, 0.12));
  c += vec3(0.0, 0.30, 0.20) * 0.55 * mancha(p, vec2(1.55, 0.35), vec2(0.5, 0.35));
  c += vec3(0.0, 0.18, 0.08) * 0.35 * mancha(p, vec2(0.3, 0.9), vec2(0.5, 0.25));
  return c;
}
vec3 caneladoCor(vec2 uv){
  float N = 92.0, fx = uv.x * N, cel = floor(fx), f = fract(fx);
  float sx = (cel + 0.5 + (f - 0.5) * 0.28) / N * 1.7778 + (h1(vec2(cel, 3.0)) - 0.5) * 0.012;
  vec3 c = luzCanelada(vec2(sx, uv.y));
  float borda = smoothstep(0.0, 0.10, f) * smoothstep(1.0, 0.80, f);
  c *= 0.72 + 0.28 * borda;
  c += luzCanelada(vec2(sx, uv.y)) * 0.25 * smoothstep(0.06, 0.0, abs(f - 0.12));
  return c;
}
vec3 render(vec2 frag){
  vec2 uv = frag / res;
  vec2 p = (frag - 0.5 * res) / res.y;
  vec3 ro = vec3(0.0, 0.0, 7.5), rd = normalize(vec3(p, -1.9));
  vec3 bg = fundo(uv);
  float d = 0.0; vec2 h = vec2(1e9, -1.0); vec3 ps; bool acertou = false;
  for (int i = 0; i < 110; i++) {
    ps = ro + rd * d; h = mapa(ps);
    if (h.y < 0.0) break;
    if (h.x < 0.0008) { acertou = true; break; }
    d += h.x; if (d > 22.0) break;
  }
  if (!acertou) return bg;
  int id = int(h.y);
  vec3 n = normalObj(id, ps);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  vec3 refl = ambiente(reflect(rd, n));
  vec3 di = refract(rd, n, 1.0 / 1.5);
  vec3 imgc = vec3(0.0); float ti = 0.0;
  if (tex[id] >= 0.0 && img[id] > 0.001) {
    vec3 lo = local(id, ps), ld = rot[id] * di;
    if (abs(ld.z) > 1e-4) {
      float tp = -lo.z / ld.z;
      if (tp > 0.0) {
        vec2 q = lo.xy + ld.xy * tp; vec2 bi = dim[id] - 0.07; float rr = 0.24;
        vec2 ee = abs(q) - bi + rr; float dr = length(max(ee, 0.0)) + min(max(ee.x, ee.y), 0.0) - rr;
        if (dr < 0.0) {
          vec2 u = q / (2.0 * bi) + 0.5; u.y = 1.0 - u.y;
          // a imagem (9:16) preenche a placa sem esticar: corta as laterais (celular) ou em cima e embaixo (quadrado)
          float a = bi.x / bi.y;
          if (a < 0.5625) u.x = (u.x - 0.5) * a / 0.5625 + 0.5; else u.y = (u.y - 0.5) * 0.5625 / a + 0.5;
          float col = mod(tex[id], 6.0), lin = floor(tex[id] / 6.0);
          u = vec2((col + clamp(u.x, 0.002, 0.998)) / 6.0, (lin + clamp(u.y, 0.002, 0.998)) / 4.0);
          imgc = pow(texture(atlas, u).rgb, vec3(2.2)) * 1.25; ti = img[id];
        }
      }
    }
  }
  vec3 dentro = vec3(0.0);
  if (ti < 0.999) {
    vec3 pi = ps - n * 0.004; float li = 0.0;
    for (int i = 0; i < 40; i++) { float s = -(liga > 0.001 ? mapa(pi).x : obj(id, pi)); if (s < 0.0008) break; pi += di * max(s, 0.004); li += max(s, 0.004); }
    vec3 n2 = -normalObj(id, pi);
    float iors[3] = float[3](1.47, 1.50, 1.535);
    for (int c = 0; c < 3; c++) { vec3 dout = refract(di, n2, iors[c]); if (dot(dout, dout) < 0.01) dout = reflect(di, n2); dentro[c] = ambiente(dout)[c]; }
    dentro *= exp(-li * vec3(0.85, 0.10, 0.45)) * 0.95;
  }
  dentro = mix(dentro, imgc, ti);
  vec3 col = refl * fres + dentro * (1.0 - fres);
  return mix(bg, col, alfa[id]);
}
void main(){
  vec3 c = render(gl_FragCoord.xy + jit);
  c = 1.0 - exp(-c * 1.35);
  c = pow(c, vec3(1.0 / 2.2));
  if (canelado > 0.001) c += caneladoCor(gl_FragCoord.xy / res) * canelado + (h1(gl_FragCoord.xy + t) - 0.5) * 0.02 * canelado;
  cor = vec4(c, 1.0);
}`;

/* ---------- matrizes (colunas, como o mat3 do GLSL) ---------- */
const mul = (a, b) => { const r = new Array(9); for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) r[c * 3 + l] = a[l] * b[c * 3] + a[3 + l] * b[c * 3 + 1] + a[6 + l] * b[c * 3 + 2]; return r; };
const rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; };
const ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
const rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };

// Uma placa: posição, ângulos (inclinação z, giro y, x), escala, opacidade, capa (-1 = vazia), quanto balança, torção.
const VAZIA = { x: 0, y: 0, z: 0, az: 0, ay: 0, ax: 0, esc: 1, alfa: 0, tex: -1, img: 0, bal: 1, tor: 0, dx: 0.80, dy: 1.45 };
const CEL = { az: 0.38, ay: 0.5, ax: 0.12 };          // a inclinação aprovada: topo para a direita
const fila = i => ({ x: -3.04 + i * 1.216, y: -0.45, z: -1.2, az: 0, ay: 0.2, ax: 0.06, esc: 0.6, alfa: 1, tex: i, bal: 0.12 });
// feed de vidro (slide 2): a placa da capa se divide em seis, enfileiradas em profundidade
// (posições calculadas pela perspectiva: cada placa recua 1,3 e anda 0,085 para a direita e 0,075 para cima na tela)
const feed = i => { const k = (7.5 + 1.3 * i) / 1.9; return { x: (0.45 + 0.085 * i) * k, y: (-0.05 + 0.075 * i) * k, z: -1.3 * i, ...CEL, ay: 0.5 - i * 0.03, esc: 0.86, alfa: 1 - i * 0.13, tex: 6 + i, bal: 0.5 }; };

// nascerDe: placas novas nascem de dentro desta (divisão líquida); fundirEm: as outras entram nesta (fusão);
// torcer: placas que somem giram em torno do próprio eixo.
export const POSES = {
  vazio:    { brilho: [0.74, 0.55, 0.35], canelado: 0, objs: [] },
  capa:     { brilho: [0.76, 0.55, 1.0], canelado: 0, fundirEm: 0, objs: [{ x: 2.1, y: 0, z: 0, ...CEL, esc: 1, alfa: 1, tex: -1, bal: 1 }] },
  feed:     { brilho: [0.80, 0.50, 0.8], canelado: 0, nascerDe: 0, objs: [0, 1, 2, 3, 4, 5].map(feed) },
  // saída do feed (slide 3): cada placa recua no próprio lugar e some, sem girar nem se fundir; a parede entra atrás
  mergulho: { brilho: [0.74, 0.55, 0.35], canelado: 0,
    objs: [0, 1, 2, 3, 4, 5].map(i => ({ ...feed(i), z: feed(i).z - 2.5, alfa: 0 })) },
  // slide "Como cada Reel foi lido": o Reel de exemplo dentro de um celular de vidro, à esquerda do conteúdo
  // o vidro só aparece quando o cartão do Reel, vindo da parede, chega a este lugar (src/parede.js, modo "leitura")
  leitura:  { brilho: [0.46, 0.52, 0.8], canelado: 0, atraso: 1.25,
    objs: [{ x: -0.22, y: -0.07, z: 0, az: 0.1, ay: 0.3, ax: 0.05, esc: 0.72, alfa: 1, tex: 17, bal: 0.35 }] },
  canelado: { brilho: [0.70, 0.60, 0.25], canelado: 1, objs: [] },
  semente:  { brilho: [0.52, 0.42, 0.9], canelado: 0, objs: [{ ...fila(0), x: 0, tex: 0 }] },
  fileira:  { brilho: [0.52, 0.42, 0.9], canelado: 0, nascerDe: 0, objs: [0, 1, 2, 3, 4, 5].map(fila) },
  destaque: { brilho: [0.74, 0.52, 1.0], canelado: 0, fundirEm: 0,
    objs: [{ x: 2.2, y: -0.05, z: 0.4, az: 0.2, ay: 0.38, ax: 0.08, esc: 1.0, alfa: 1, tex: 2, bal: 0.8 },
      ...[1, 2, 3, 4, 5].map(i => ({ ...fila(i), x: 2.2, y: -0.05, z: 0.2, esc: 0.35, alfa: 0 }))] },
  fim:      { brilho: [0.74, 0.55, 1.0], canelado: 0, torcerEntrada: 2.2,
    objs: [{ x: 1.95, y: 0, z: 0, ...CEL, esc: 0.95, alfa: 1, tex: 4, bal: 1 }] },
  // desafios: o celular vazio da capa volta à direita (no slide seguinte ele se divide nos QR codes)
  desafios: { brilho: [0.80, 0.55, 0.9], canelado: 0, torcerEntrada: 2.0, objs: [{ x: 2.55, y: 0, z: 0, ...CEL, esc: 0.9, alfa: 1, tex: -1, bal: 1 }] },
  // obrigado: o celular se divide em dois quadrados de frente para a câmera, cada um com um QR code
  qr:       { brilho: [0.70, 0.50, 0.9], canelado: 0, nascerDe: 0,
    // os QR codes são imagens SVG por cima (index.html, .qr-img): desenhados pelo vidro ficavam borrados
    objs: [{ x: 0.62, y: 0.07, z: 0, az: 0, ay: 0, ax: 0, esc: 0.8, alfa: 1, tex: -1, bal: 0, dx: 0.80, dy: 0.80 },
      { x: 2.34, y: 0.07, z: 0, az: 0, ay: 0, ax: 0, esc: 0.8, alfa: 1, tex: -1, bal: 0, dx: 0.80, dy: 0.80 }] },
};

export function criarVidro(canvas, { escala = 0.8, fixa = false } = {}) {
  canvas.width = Math.round(1920 * escala); canvas.height = Math.round(1080 * escala);
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  gl.uniform2f(U('res'), canvas.width, canvas.height);
  gl.uniform1i(U('atlas'), 0);

  // atlas 6×4 (512×910 cada): 0-5 capas dos criativos, 6-16 Reels do top (feed), 17 o Reel de exemplo, 18-19 os QR codes
  const LW = 512, LH = 910;
  const atlas = document.createElement('canvas'); atlas.width = LW * 6; atlas.height = LH * 4;
  const ctx = atlas.getContext('2d');
  const tx = gl.createTexture();
  const subir = () => { gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); };
  subir();
  const fontes = [1, 2, 3, 4, 5, 6].map(n => `img/criativo${n}_capa.jpg`)
    .concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `locais/reels/r${n}.jpg`), ['locais/exemplo/q_gancho_2s.jpg', 'img/qr-linkedin.png', 'img/qr-github.png']);
  const carregadas = Promise.all(fontes.map((src, i) => new Promise(ok => {
    const im = new Image(); im.onload = () => {
      const x = (i % 6) * LW, y = Math.floor(i / 6) * LH;
      if (im.width === im.height) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, LW, LH); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, x, y + (LH - LW) / 2, LW, LW); ctx.imageSmoothingEnabled = true; }
      else ctx.drawImage(im, x, y, LW, LH);   // QR (quadrado) fica no meio da faixa, sobre branco
      ok(); }; im.onerror = ok; im.src = src;
  }))).then(subir);

  // estado animável
  const objs = Array.from({ length: MAX }, () => ({ ...VAZIA }));
  const est = { liga: 0, c: { canelado: 0 } };
  const bArr = { x: 0.74, y: 0.55, z: 0 };

  function pose(nome, dur = 1.6, ease = 'power3.inOut') {
    const P = POSES[nome];
    let divide = false, funde = false;
    objs.forEach((o, i) => {
      let alvoBase = P.objs[i];
      if (!alvoBase && P.fundirEm !== undefined && o.alfa > 0.01) { const f = P.objs[P.fundirEm]; alvoBase = { ...f, esc: f.esc * 0.6, alfa: 0, tex: undefined }; }
      const { tex, ...num } = { tor: 0, dx: 0.80, dy: 1.45, ...(alvoBase || { alfa: 0 }) };
      const nasce = o.alfa < 0.01 && num.alfa > 0;
      if (nasce) {
        const mae = P.nascerDe !== undefined && i !== P.nascerDe ? objs[P.nascerDe] : null;
        if (mae && mae.alfa > 0.01) {          // nasce de dentro da placa-mãe e se separa escorrendo
          Object.assign(o, { x: mae.x, y: mae.y, z: mae.z, az: mae.az, ay: mae.ay, ax: mae.ax, esc: mae.esc * 0.97, alfa: mae.alfa, tor: mae.tor, bal: mae.bal });
          divide = true;
          o.img = 0;
        } else { Object.assign(o, num, { alfa: 0, esc: num.esc * 0.85, tor: P.torcerEntrada || 0 }); if (tex !== undefined) { o.tex = tex; o.img = tex >= 0 ? 1 : 0; } }
      }
      // imagem dentro da placa: troca com fade (a placa vazia acende a imagem depois de se mover)
      let imagem = null, apagar = null;
      if (tex !== undefined && tex >= 0 && (o.tex !== tex || o.img < 0.999)) {
        if (o.tex !== tex && o.img > 0.01 && o.alfa > 0.01) {   // tinha outra imagem: apaga, troca e acende
          apagar = { img: 0, duration: dur * 0.3, ease: 'power2.in', onComplete: () => { o.tex = tex; } };
          imagem = { img: 1, duration: dur * 0.5, delay: dur * 0.55 + i * 0.07, ease: 'power2.out' };
        } else {
          if (o.tex !== tex) { o.tex = tex; o.img = 0; }
          imagem = { img: 1, duration: dur * 0.6, delay: (P.atraso || 0) + dur * 0.45 + i * 0.07, ease: 'power2.out' };
        }
      } else if (tex === -1 && o.img > 0) imagem = { img: 0, duration: dur * 0.5, ease: 'power2.inOut' };
      if (P.fundirEm !== undefined && i !== P.fundirEm && o.alfa > 0.01 && num.alfa === 0) funde = true;
      const atraso = (P.atraso || 0) + (P.objs[i] && !(P.fundirEm !== undefined && i !== P.fundirEm) ? i * 0.07 : 0);
      gsap.to(o, { ...num, duration: dur, ease, overwrite: true, delay: atraso });
      if (apagar) gsap.to(o, apagar);   // depois do tween principal (overwrite: true os cancelaria)
      if (imagem) gsap.to(o, imagem);
    });
    // a união suave liga as placas enquanto elas se separam (divisão) ou se juntam (fusão), como líquido
    if (divide) gsap.fromTo(est, { liga: 0 }, { keyframes: [{ liga: 0.32, duration: dur * 0.35, ease: 'power1.out' }, { liga: 0, duration: dur * 0.55, ease: 'power2.inOut' }], overwrite: true });
    else if (funde) gsap.fromTo(est, { liga: 0 }, { keyframes: [{ liga: 0.3, duration: dur * 0.6, ease: 'power2.in' }, { liga: 0, duration: dur * 0.5, ease: 'power2.out' }], overwrite: true });
    else gsap.to(est, { liga: 0, duration: 0.4, overwrite: true });
    gsap.to(bArr, { x: P.brilho[0], y: P.brilho[1], z: P.brilho[2], duration: dur, ease, overwrite: true });
    gsap.to(est.c, { canelado: P.canelado, duration: dur, ease, overwrite: true });
  }
  // entrada da capa: a placa nasce do escuro, girando até a pose
  function entrarCapa(dur = 2.6) {
    Object.assign(objs[0], POSES.capa.objs[0], { alfa: 0, ay: -0.6, y: -0.6, esc: 0.92, tor: 2.4 });
    gsap.to(objs[0], { ...POSES.capa.objs[0], tor: 0, duration: dur, ease: 'power3.out', overwrite: true });
    gsap.fromTo(bArr, { z: 0 }, { x: 0.76, y: 0.55, z: 1, duration: dur, ease: 'power2.inOut', overwrite: true });
  }

  const dimArr = new Float32Array(12), imgArr = new Float32Array(6), torArr = new Float32Array(6), posArr = new Float32Array(18), rotArr = new Float32Array(54), escArr = new Float32Array(6), alfArr = new Float32Array(6), texArr = new Float32Array(6);
  // tempo do balanço: só anda enquanto algo se move; parado, a cena fica fixa e pode ser refinada
  let tempo = 0;
  function desenhar() {
    const t = tempo;
    objs.forEach((o, i) => {
      const b = o.bal;
      const m = mul(mul(rz(o.az + 0.03 * b * Math.sin(t * 0.5)), ry(o.ay + 0.25 * b * Math.sin(t * 0.35))), rx(o.ax + 0.06 * b * Math.sin(t * 0.27)));
      rotArr.set(m, i * 9); posArr.set([o.x, o.y, o.z], i * 3);
      escArr[i] = o.esc; alfArr[i] = o.alfa; texArr[i] = o.tex; torArr[i] = o.tor; imgArr[i] = o.img; dimArr[i * 2] = o.dx; dimArr[i * 2 + 1] = o.dy;
    });
    gl.uniform1f(U('t'), t);
    gl.uniform3fv(U('pos'), posArr); gl.uniformMatrix3fv(U('rot'), false, rotArr);
    gl.uniform1fv(U('esc'), escArr); gl.uniform1fv(U('alfa'), alfArr); gl.uniform1fv(U('tex'), texArr); gl.uniform1fv(U('img'), imgArr); gl.uniform2fv(U('dim'), dimArr);
    gl.uniform3f(U('brilho'), bArr.x, bArr.y, bArr.z); gl.uniform1f(U('canelado'), est.c.canelado); gl.uniform1f(U('liga'), est.liga); gl.uniform1fv(U('tor'), torArr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // resolução adaptativa: se a máquina não segura ~45 quadros/s, o vidro baixa a resolução (até 50%); se sobra folga, sobe
  // Qualidade: em movimento, uma amostra por pixel numa resolução que se ajusta ao desempenho da máquina (0,5 a 0,9);
  // parado, a cena congela e é refinada na resolução cheia com 8 amostras deslocadas (antisserrilhado), depois a GPU
  // descansa. Assim o que fica na tela enquanto se fala é nítido, e as transições continuam fluidas.
  const JIT = [[0.25, 0.25], [-0.25, -0.25], [0.375, -0.125], [-0.125, 0.375], [-0.375, 0.125], [0.125, -0.375], [0, 0], [0.5, 0.5]];
  let soma = 0, n = 0, ultimo = performance.now(), escalaMov = escala, amostra = -1, paradoDesde = 0;
  function tamanho(e) {
    canvas.width = Math.round(1920 * e); canvas.height = Math.round(1080 * e);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U('res'), canvas.width, canvas.height);
  }
  const alvos = () => [...objs, est, est.c, bArr];
  (function laco() {
    const agora = performance.now(), dt = agora - ultimo; ultimo = agora;
    const movendo = alvos().some(a => gsap.isTweening(a));
    if (movendo) {
      paradoDesde = agora;
      if (amostra >= 0) { amostra = -1; tamanho(escalaMov); gl.disable(gl.BLEND); gl.uniform2f(U('jit'), 0, 0); }
      tempo += dt / 1000;
      soma += dt; n++;
      if (!fixa && n === 30) { const m = soma / n; if (m > 22 && escalaMov > 0.5) tamanho(escalaMov = Math.max(0.5, escalaMov - 0.1)); else if (m < 13 && escalaMov < 0.9) tamanho(escalaMov = Math.min(0.9, escalaMov + 0.05)); soma = 0; n = 0; }
      desenhar();
    } else if (amostra < JIT.length && agora - paradoDesde > 120) {
      if (amostra < 0) { amostra = 0; tamanho(fixa ? escala : 1); }
      // média das amostras: cada nova entra com peso 1/(n+1) por cima do que já está no canvas
      gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 1 / (amostra + 1));
      const k = canvas.width / 1920;
      gl.uniform2f(U('jit'), JIT[amostra][0], JIT[amostra][1]);
      desenhar(); amostra++;
    }
    requestAnimationFrame(laco);
  })();
  // sequência: várias poses com atraso (ex.: semente → fileira)
  function sequencia(passos) { passos.forEach(([nome, atraso, dur]) => gsap.delayedCall(atraso, () => pose(nome, dur))); }
  window.__vidro = { objs, est };   // inspeção nos testes
  return { pose, entrarCapa, sequencia, carregadas };
}
