// comdei.org · VERSÃO B da poeira dourada (prévia, não está em produção).
// Variação: em vez de poeira subindo pela tela toda, um feixe de luz diagonal desce do alto,
// como luz entrando por uma janela de igreja, com grãos caindo devagar dentro dele e alguns
// pontos grandes desfocados (bokeh) à frente. Mesma interface: iniciar(canvas, hero).
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute,
  ShaderMaterial, Points, AdditiveBlending, Sphere, Vector3, Vector2,
} from 'three';

const VERT = `
  attribute float vel; attribute float sem; attribute float off;
  uniform float t; uniform float tam; uniform vec2 ptr; uniform vec3 ini; uniform vec3 fim; uniform float bok;
  varying float vS; varying float vB;
  void main() {
    float s = fract(position.x + t * vel);              // posição ao longo do feixe, 0 = alto
    vec3 eixo = mix(ini, fim, s);
    vec3 perp = normalize(vec3(-(fim.y - ini.y), fim.x - ini.x, 0.0));
    float larg = 0.35 + 1.25 * s;                       // o feixe abre ao descer
    float onda = sin(t * 0.4 + sem * 12.57) * 0.12;
    vec3 p = eixo + perp * (off * larg + onda) + vec3(0.0, 0.0, position.z);
    p.xy += ptr * 0.10 * (position.z + 1.5);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = tam * (0.6 + 1.4 * fract(sem * 7.31)) * (6.0 / max(0.5, -mv.z));
    vS = sem;
    float borda = smoothstep(0.0, 0.12, s) * (1.0 - smoothstep(0.82, 1.0, s));
    float centro = 1.0 - smoothstep(0.55, 1.0, abs(off));   // mais denso no meio do feixe
    vB = (0.55 + 0.45 * sin(t * 0.9 + sem * 20.0)) * borda * mix(1.0, centro, 1.0 - bok);
  }`;

const FRAG = `
  uniform float luz; uniform float bok;
  varying float vS; varying float vB;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float nitido = smoothstep(0.5, 0.06, d) + smoothstep(0.5, 0.0, d) * 0.35;
    float disco = smoothstep(0.5, 0.38, d) * 0.55 + smoothstep(0.5, 0.0, d) * 0.25; // bokeh: disco macio
    float a = mix(nitido, disco, bok);
    vec3 cor = mix(vec3(1.0, 0.80, 0.45), vec3(1.0, 0.90, 0.62), fract(vS * 3.17));
    gl_FragColor = vec4(cor, a * vB * mix(0.85, 0.22, bok) * luz);
  }`;

function sistema(n, bok, zMin, zMax) {
  const pos = new Float32Array(n * 3), vel = new Float32Array(n), sem = new Float32Array(n), off = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.random();
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
    vel[i] = (bok ? 0.012 : 0.02) + Math.random() * (bok ? 0.015 : 0.035);
    sem[i] = Math.random();
    // distribuição mais densa no eixo do feixe (soma de dois uniformes ≈ triangular)
    off[i] = bok ? (Math.random() - 0.5) * 2.6 : (Math.random() + Math.random() - 1.0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('vel', new BufferAttribute(vel, 1));
  geo.setAttribute('sem', new BufferAttribute(sem, 1));
  geo.setAttribute('off', new BufferAttribute(off, 1));
  geo.boundingSphere = new Sphere(new Vector3(), 100);
  const mat = new ShaderMaterial({
    uniforms: {
      t: { value: 0 }, tam: { value: 2 }, ptr: { value: new Vector2() }, luz: { value: 0 }, bok: { value: bok ? 1 : 0 },
      ini: { value: new Vector3(2.6, 4.2, 0) }, fim: { value: new Vector3(-1.4, -4.2, 0) },
    },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: VERT, fragmentShader: FRAG,
  });
  return { pts: new Points(geo, mat), mat, bok };
}

export function iniciar(canvas, hero) {
  const pequeno = innerWidth < 600;
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pequeno ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 6);

  const graos = sistema(pequeno ? 420 : 900, false, -1.2, 1.2);
  const bokeh = sistema(pequeno ? 14 : 24, true, 1.6, 3.2);
  scene.add(graos.pts, bokeh.pts);
  const sis = [graos, bokeh];

  function dimensionar() {
    const r = hero.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
    // no celular (retrato) o feixe fica mais vertical para caber na tela
    const retrato = r.width < r.height;
    for (const s of sis) {
      s.mat.uniforms.ini.value.set(retrato ? 1.3 : 2.6, 4.2, 0);
      s.mat.uniforms.fim.value.set(retrato ? -0.9 : -1.4, -4.2, 0);
      s.mat.uniforms.tam.value = (s.bok ? (r.width < 600 ? 26 : 34) : (r.width < 600 ? 4.0 : 4.2)) * renderer.getPixelRatio();
    }
  }

  const ptr = new Vector2(), alvo = new Vector2();
  if (matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      alvo.set(((e.clientX - r.left) / r.width - 0.5) * 2, -((e.clientY - r.top) / r.height - 0.5) * 2);
    }, { passive: true });
  }

  let ativo = !document.hidden, naTela = true, ultimo = performance.now();
  document.addEventListener('visibilitychange', () => { ativo = !document.hidden; ultimo = performance.now(); });
  new IntersectionObserver(es => { for (const e of es) naTela = e.isIntersecting; }).observe(hero);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.remove(); });

  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (!ativo || !naTela) { ultimo = agora; return; }
    const dt = Math.min(0.1, (agora - ultimo) / 1000);
    ultimo = agora;
    ptr.lerp(alvo, Math.min(1, dt * 2));
    for (const s of sis) {
      const u = s.mat.uniforms;
      u.t.value += dt;
      u.luz.value = Math.min(1, u.luz.value + dt * 0.6);
      u.ptr.value.copy(ptr);
    }
    renderer.render(scene, camera);
  }
  dimensionar();
  addEventListener('resize', dimensionar, { passive: true });
  canvas.classList.add('on');
  requestAnimationFrame(quadro);
}
