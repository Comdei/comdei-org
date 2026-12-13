// comdei.org · poeira de luz dourada sobre a pintura de Doré (Three.js, só o núcleo).
// Camada decorativa: canvas aria-hidden, a pintura continua sendo <img> (LCP).
// Carregado sob demanda por poeira.js, só depois do portão (WebGL, sem movimento reduzido, sem economia de dados).
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute,
  ShaderMaterial, Points, AdditiveBlending, Sphere, Vector3, Vector2,
} from 'three';

export function iniciar(canvas, hero) {
  const pequeno = innerWidth < 600;
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pequeno ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 6);

  // Volume raso diante da pintura; cada grão sobe devagar e volta por baixo.
  const N = pequeno ? 520 : 1100;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N), sem = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 12;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 7;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3;
    vel[i] = 0.05 + Math.random() * 0.12;
    sem[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('vel', new BufferAttribute(vel, 1));
  geo.setAttribute('sem', new BufferAttribute(sem, 1));
  geo.boundingSphere = new Sphere(new Vector3(), 100);

  const mat = new ShaderMaterial({
    uniforms: { t: { value: 0 }, tam: { value: 2 }, ptr: { value: new Vector2() }, luz: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute float vel; attribute float sem;
      uniform float t; uniform float tam; uniform vec2 ptr;
      varying float vS; varying float vB;
      void main() {
        float y = mod(position.y + 3.5 + t * vel + sem * 7.0, 7.0) - 3.5;
        float dx = sin(t * 0.3 + sem * 12.57) * 0.22;
        vec3 p = vec3(position.x + dx + ptr.x * 0.12 * position.z, y, position.z + ptr.y * 0.08);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = tam * (0.6 + 1.4 * fract(sem * 7.31)) * (6.0 / max(0.5, -mv.z));
        vS = sem;
        // some no alto e embaixo (borda macia), cintila devagar
        float borda = smoothstep(-3.5, -2.4, y) * (1.0 - smoothstep(2.2, 3.5, y));
        vB = (0.5 + 0.5 * sin(t * 1.1 + sem * 20.0)) * borda;
      }`,
    fragmentShader: `
      precision mediump float;
      uniform float luz;
      varying float vS; varying float vB;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.06, d) + smoothstep(0.5, 0.0, d) * 0.35;
        vec3 cor = mix(vec3(0.98, 0.76, 0.40), vec3(1.0, 0.86, 0.55), fract(vS * 3.17));
        gl_FragColor = vec4(cor, a * vB * 0.8 * luz);
      }`,
  });
  scene.add(new Points(geo, mat));

  function dimensionar() {
    const r = hero.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
    mat.uniforms.tam.value = (r.width < 600 ? 4.2 : 4.4) * renderer.getPixelRatio(); // px de tela: grão de poeira, não bolha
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
    const u = mat.uniforms;
    u.t.value += dt;
    u.luz.value = Math.min(1, u.luz.value + dt * 0.6); // entra em ~1,7 s, sem salto
    ptr.lerp(alvo, Math.min(1, dt * 2));
    u.ptr.value.copy(ptr);
    renderer.render(scene, camera);
  }
  dimensionar();
  addEventListener('resize', dimensionar, { passive: true });
  canvas.classList.add('on');
  requestAnimationFrame(quadro);
}
