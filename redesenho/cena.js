// Cenas da prévia comdei.org. O texto e os links são HTML; cada canvas fica atrás, como camada (aria-hidden).
// As <img> continuam na página: são o conteúdo sem WebGL, sem JS e com "reduzir movimento".
// 1. Abertura: A Anunciação (Fra Angelico). Uma luz rasante corre sobre o ouro da pintura, guiada pelo
//    ponteiro ou, no celular, pela rolagem. Só o ouro brilha; o resto da pintura fica como está.
// 2. Lapa: o mapa do Rio de 1820 deitado em perspectiva; ao rolar, a câmera se aproxima do centro.
// Renderização sob demanda: só desenha quando há gesto ou rolagem e a cena está visível.

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
const botaoMov = document.getElementById('movimento');
let parado = mq.matches;
const cenas = [];

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FRAG_OURO = `
uniform sampler2D uTex; uniform vec2 uLuz; uniform float uForca; uniform vec2 uEscala; uniform vec2 uDesloc;
varying vec2 vUv;
void main(){
  vec2 uv = (vUv - 0.5) * uEscala + uDesloc;
  vec3 c = texture2D(uTex, uv).rgb;
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float sat = (mx - mn) / max(mx, 1e-3);
  // "ouro": vermelho >= verde > azul, saturação média e brilho médio-alto
  float ouro = smoothstep(0.18, 0.45, sat) * smoothstep(0.35, 0.7, mx) * step(c.b, c.g) * smoothstep(-0.02, 0.06, c.r - c.g);
  float d = distance(vUv, uLuz);
  float luz = pow(max(0.0, 1.0 - d * 1.6), 3.0) * uForca;
  vec3 brilho = vec3(1.0, 0.86, 0.55) * ouro * luz * 0.55;
  gl_FragColor = vec4(c + brilho, 1.0);
}`;
const FRAG_MAPA = `uniform sampler2D uTex; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(uTex, vUv).rgb, 1.0); }`;

async function iniciar() {
  let THREE;
  try { THREE = await import('./three.module.min.js'); } catch (e) { return; }
  const carregar = (img) => new Promise((ok) => {
    const t = new THREE.Texture(img);
    const pronto = () => { t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; ok(t); };
    if (img.complete && img.naturalWidth) pronto(); else img.addEventListener('load', pronto, { once: true });
  });
  const criarRenderer = (canvas) => {
    try {
      const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      r.outputColorSpace = THREE.SRGBColorSpace;
      return r;
    } catch (e) { return null; }
  };

  // --- 1. Anunciação
  {
    const canvas = document.getElementById('tela-anunciacao');
    const img = document.getElementById('img-anunciacao');
    const renderer = criarRenderer(canvas);
    if (renderer) {
      const tex = await carregar(img);
      const cena = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
      const u = { uTex: { value: tex }, uLuz: { value: new THREE.Vector2(0.62, 0.7) }, uForca: { value: 1 },
        uEscala: { value: new THREE.Vector2(1, 1) }, uDesloc: { value: new THREE.Vector2(0.4, 0.62) } };
      const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG_OURO });
      cena.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat));
      let alvo = new THREE.Vector2(0.62, 0.7);
      const ajustar = () => {
        const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
        renderer.setSize(w, h, false);
        // object-fit: cover com foco em 40% 35%, igual à <img>
        const ai = img.naturalWidth / img.naturalHeight, ac = w / h;
        const sx = ac > ai ? 1 : ac / ai, sy = ac > ai ? ai / ac : 1;
        u.uEscala.value.set(sx, sy); // textura com flipY: v = 1 é o topo da imagem
        u.uDesloc.value.set(0.5 + (0.40 - 0.5) * (1 - sx), 0.5 + (0.65 - 0.5) * (1 - sy));
      };
      cenas.push({
        canvas, renderer, cena, camera, ajustar,
        gesto(ev) { const r = canvas.getBoundingClientRect(); alvo.set((ev.clientX - r.left) / r.width, 1 - (ev.clientY - r.top) / r.height); },
        rolar() { const r = canvas.getBoundingClientRect(); const k = Math.min(1, Math.max(0, -r.top / r.height)); if (!this.ponteiro) alvo.set(0.3 + k * 0.5, 0.75 - k * 0.4); },
        passo() { u.uLuz.value.lerp(alvo, 0.15); u.uForca.value = parado ? 0 : 1; return u.uLuz.value.distanceTo(alvo) > 0.002; },
      });
    }
  }

  // --- 2. Mapa de 1820
  {
    const canvas = document.getElementById('tela-mapa');
    const img = document.getElementById('img-mapa');
    const secao = document.getElementById('mapa-secao');
    const renderer = criarRenderer(canvas);
    if (renderer) {
      if (img.loading === 'lazy') img.loading = 'eager';
      const tex = await carregar(img);
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const cena = new THREE.Scene();
      cena.background = new THREE.Color('#d4cbb6');
      const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.05, 20);
      const ar = img.naturalWidth / img.naturalHeight;
      const plano = new THREE.Mesh(new THREE.PlaneGeometry(2.2 * ar, 2.2),
        new THREE.ShaderMaterial({ uniforms: { uTex: { value: tex } }, vertexShader: VERT, fragmentShader: FRAG_MAPA }));
      plano.rotation.x = -1.05;
      cena.add(plano);
      let k = 0, alvoK = 0;
      const ajustar = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      const posicionar = () => {
        // de uma vista geral inclinada (k = 0) para perto do centro da cidade (k = 1)
        camera.position.set(0.05 * k, 1.9 - 1.0 * k, 2.1 - 1.15 * k);
        camera.lookAt(0.15 * k, -0.05 * k, -0.15 * k);
      };
      cenas.push({
        canvas, renderer, cena, camera, ajustar,
        rolar() { const r = secao.getBoundingClientRect(); alvoK = parado ? 0.35 : Math.min(1, Math.max(0, 1 - (r.top + r.height * 0.5) / window.innerHeight)); },
        passo() { k += (alvoK - k) * (parado ? 1 : 0.12); posicionar(); return Math.abs(alvoK - k) > 0.001; },
      });
    }
  }

  // --- laço sob demanda
  const visiveis = new Set();
  const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? visiveis.add(e.target) : visiveis.delete(e.target))); pedir(); });
  cenas.forEach((c) => { c.ajustar(); new ResizeObserver(() => { c.ajustar(); pedir(); }).observe(c.canvas); io.observe(c.canvas); c.rolar && c.rolar(); });
  let pendente = false;
  function pedir() { if (!pendente) { pendente = true; requestAnimationFrame(quadro); } }
  function quadro() {
    pendente = false;
    if (document.hidden) return;
    let continuar = false;
    for (const c of cenas) {
      if (!visiveis.has(c.canvas)) continue;
      if (c.passo()) continuar = true;
      c.renderer.render(c.cena, c.camera);
      c.canvas.classList.add('pronto');
    }
    if (continuar && !parado) pedir();
  }
  window.addEventListener('pointermove', (ev) => { if (parado || ev.pointerType !== 'mouse') return; cenas.forEach((c) => { if (c.gesto) { c.ponteiro = true; c.gesto(ev); } }); pedir(); }, { passive: true });
  window.addEventListener('scroll', () => { cenas.forEach((c) => c.rolar && c.rolar()); pedir(); }, { passive: true });
  document.addEventListener('visibilitychange', pedir);

  function aplicarParado(v) {
    parado = v;
    botaoMov.setAttribute('aria-pressed', String(v));
    botaoMov.textContent = v ? 'Retomar animação' : 'Parar animação';
    cenas.forEach((c) => c.rolar && c.rolar());
    pedir();
  }
  mq.addEventListener('change', () => aplicarParado(mq.matches));
  botaoMov.addEventListener('click', () => aplicarParado(!parado));
  aplicarParado(parado);
}

// O three.js entra depois da primeira pintura; a pintura em <img> já está na tela.
if ('requestIdleCallback' in window) requestIdleCallback(iniciar, { timeout: 1500 });
else setTimeout(iniciar, 300);
