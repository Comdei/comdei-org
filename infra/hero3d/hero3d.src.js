// Fonte do hero3d.js. Build: bash infra/hero3d/build.sh (esbuild + three 0.170.0, tree-shaken).
import { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, ShaderMaterial, Points, AdditiveBlending } from "three";

export function start(host, heroEl) {
  var coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
  var COUNT = coarse ? 240 : 650;
  var MAX_DPR = coarse ? 1.5 : 2;
  var FRAME_MS = coarse ? 1000 / 30 : 1000 / 60;

  var renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  } catch (e) { return null; }
  var canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "tr-dust";
  renderer.setClearColor(0x000000, 0);
  host.appendChild(canvas);

  var scene = new Scene();
  var camera = new PerspectiveCamera(50, 1, 0.1, 20);
  camera.position.z = 5;

  var pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT * 3);
  for (var i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 7;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 4;
    seed[i * 3] = Math.random();                   // fase vertical
    seed[i * 3 + 1] = 0.35 + Math.random() * 0.65; // velocidade
    seed[i * 3 + 2] = Math.random();               // tamanho/brilho
  }
  var geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("seed", new BufferAttribute(seed, 3));

  var mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: [
      "attribute vec3 seed; uniform float uTime; uniform float uScale; varying float vA;",
      "void main(){",
      "  vec3 p = position;",
      "  float h = 7.0;",
      "  p.y = mod(p.y + 3.5 + uTime * 0.12 * seed.y + seed.x * h, h) - 3.5;",
      "  p.x += sin(uTime * 0.25 + seed.x * 6.283) * 0.12;",
      "  float t = (p.y + 3.5) / h;",
      "  vA = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.0, t)) * (0.35 + 0.65 * seed.z);",
      "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
      "  gl_PointSize = (2.0 + 5.0 * seed.z) * uScale * (5.0 / -mv.z);",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\n"),
    fragmentShader: [
      "varying float vA;",
      "void main(){",
      "  float d = length(gl_PointCoord - 0.5);",
      "  float a = smoothstep(0.5, 0.0, d) * vA * 0.85;",
      "  gl_FragColor = vec4(1.0, 0.82, 0.42, a);",
      "}"
    ].join("\n")
  });
  scene.add(new Points(geo, mat));

  function resize() {
    var w = host.clientWidth || window.innerWidth, h = host.clientHeight || window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    mat.uniforms.uScale.value = dpr * (h / 800);
  }
  resize();
  window.addEventListener("resize", resize);

  // parallax: mouse (desktop) ou giroscópio (Android; iOS exige permissão, então fica sem)
  var tx = 0, ty = 0, cx = 0, cy = 0;
  function onMouse(e) { tx = (e.clientX / window.innerWidth - 0.5) * 2; ty = (e.clientY / window.innerHeight - 0.5) * 2; }
  function onTilt(e) {
    if (e.gamma == null || e.beta == null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 30));
    ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  }
  if (!coarse) window.addEventListener("pointermove", onMouse, { passive: true });
  else if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function")
    window.addEventListener("deviceorientation", onTilt, { passive: true });

  var running = false, visible = !document.hidden, inView = true, last = 0, t0 = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_MS - 1) return;
    last = now;
    mat.uniforms.uTime.value = (now - t0) / 1000;
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    camera.position.x = cx * 0.35; camera.position.y = -cy * 0.25;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  function sync() {
    var should = visible && inView;
    if (should && !running) { running = true; raf = requestAnimationFrame(frame); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; sync(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { inView = en[0].isIntersecting; sync(); }, { threshold: 0 }).observe(heroEl);
  }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); running = false; cancelAnimationFrame(raf); canvas.remove(); });
  requestAnimationFrame(function () { canvas.classList.add("on"); });
  sync();
  return { canvas: canvas, count: COUNT };
}
