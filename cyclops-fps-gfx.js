/* CYCLOPS first-person simulator: graphics quality layer (loaded before cyclops-fps.js).
   - Quality presets Low / Medium / High (saved on the device), with an automatic step down when frames are slow.
   - Post-processing: HDR render target with MSAA, ambient occlusion (High: contact shadows in corners and under objects), bloom on bright and fluorescent surfaces, filmic tone mapping,
     colour grading, vignette and light film grain. Low = direct rendering as before.
   - Surface detail: every standard material gets procedural micro-relief, colour variation, roughness breakup
     and grime near the floor (object-space noise, so it never slides on held tools).
   - Rounded-edge boxes (small objects catch highlights on their edges), generated concrete floor with
     normal and roughness maps, corrugated-wall normal map and a sky with real-looking clouds.
   Everything is generated in code: no image download. window.CYFPS_GFX */
(function () {
  'use strict';
  const PRESETS = {
    low: { pr: 1, post: false, samples: 0, bloom: 0, detail: false, shadow: 1024, soft: false },
    medium: { pr: 1, post: true, samples: 2, bloom: 0.55, detail: true, shadow: 1024, soft: true, ao: 0 },
    high: { pr: 1.25, post: true, samples: 4, bloom: 0.7, detail: true, shadow: 2048, soft: true, ao: 0.85 }
  };
  const KEY = 'cyfps-quality';
  const G = { level: 'high', q: PRESETS.high, detail: true };
  function initial(touch) { let v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* private mode */ } return PRESETS[v] ? v : (touch ? 'medium' : 'high'); }
  function setLevel(v, save) { if (!PRESETS[v]) return; G.level = v; G.q = PRESETS[v]; G.detail = G.q.detail; if (save) { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } } }

  /* ---------------- procedural noise (JS, for generated textures) ---------------- */
  function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function noise2(seed) {
    const R = rng(seed), P = new Uint8Array(512), g = []; for (let i = 0; i < 256; i++) { P[i] = i; g.push(R()); } for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const h = (x, y) => g[P[(P[x & 255] + y) & 255]];
    return (x, y, per) => { // tileable value noise (period per)
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const m = (a) => ((a % per) + per) % per;
      const a = h(m(xi), m(yi)), b = h(m(xi + 1), m(yi)), c = h(m(xi), m(yi + 1)), d = h(m(xi + 1), m(yi + 1));
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  const CACHE = {};
  // Concrete slab tile (one 4 m slab per repeat): colour, normal and roughness canvases from one height field.
  function concreteCanvases() {
    if (CACHE.conc) return CACHE.conc;
    const N = 512, n = noise2(11), n2 = noise2(29), R = rng(5);
    const H = new Float32Array(N * N), C = new Float32Array(N * N), Rg = new Float32Array(N * N);
    const stains = Array.from({ length: 7 }, () => [R() * N, R() * N, 18 + R() * 60, 0.25 + R() * 0.35]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      let f = 0, a = 0.5, fr = 4; for (let o = 0; o < 5; o++) { f += n(u * fr, v * fr, fr) * a; a *= 0.5; fr *= 2; }
      const big = n2(u * 3, v * 3, 3);
      const grain = n(u * 160, v * 160, 160);
      // trowel swirls and aggregate pits
      const pit = grain > 0.86 ? (grain - 0.86) * 4 : 0;
      let st = 0; for (const s of stains) { const dx = Math.min(Math.abs(x - s[0]), N - Math.abs(x - s[0])), dy = Math.min(Math.abs(y - s[1]), N - Math.abs(y - s[1])); const d = Math.hypot(dx, dy) / s[2]; if (d < 1) st = Math.max(st, (1 - d * d) * s[3] * (0.7 + 0.3 * f)); }
      // saw-cut joint on two edges (the slab grid)
      const jx = Math.min(x, N - 1 - x), jy = Math.min(y, N - 1 - y); const joint = Math.max(0, 1 - Math.min(jx, jy) / 2.2);
      const i = y * N + x;
      H[i] = f * 0.6 + grain * 0.25 - pit * 0.8 - joint * 1.2;
      C[i] = 0.5 + (f - 0.5) * 0.5 + (big - 0.5) * 0.35 - st * 0.55 - joint * 0.35 + (grain - 0.5) * 0.12;
      Rg[i] = 0.82 + (f - 0.5) * 0.2 - st * 0.45;
    }
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
    const col = mk(), nor = mk(), rou = mk();
    const ci = col.getContext('2d').createImageData(N, N), ni = nor.getContext('2d').createImageData(N, N), ri = rou.getContext('2d').createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, o = i * 4; const c = Math.max(0, Math.min(1, C[i]));
      ci.data[o] = 118 + c * 70; ci.data[o + 1] = 115 + c * 68; ci.data[o + 2] = 108 + c * 64; ci.data[o + 3] = 255;
      const hl = H[y * N + ((x - 1 + N) % N)], hr = H[y * N + ((x + 1) % N)], hu = H[((y - 1 + N) % N) * N + x], hd = H[((y + 1) % N) * N + x];
      let nx = (hl - hr) * 2.2, ny = (hu - hd) * 2.2, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      ni.data[o] = (nx * 0.5 + 0.5) * 255; ni.data[o + 1] = (ny * 0.5 + 0.5) * 255; ni.data[o + 2] = (nz * 0.5 + 0.5) * 255; ni.data[o + 3] = 255;
      const r = Math.max(0.3, Math.min(1, Rg[i])) * 255; ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = r; ri.data[o + 3] = 255;
    }
    col.getContext('2d').putImageData(ci, 0, 0); nor.getContext('2d').putImageData(ni, 0, 0); rou.getContext('2d').putImageData(ri, 0, 0);
    return (CACHE.conc = { col, nor, rou });
  }
  // Corrugated cladding: normal map of the trapezoidal profile with light weathering streaks.
  function corrugatedCanvases() {
    if (CACHE.corr) return CACHE.corr;
    const W = 256, H = 256, n = noise2(3);
    const col = document.createElement('canvas'); col.width = W; col.height = H; const nor = document.createElement('canvas'); nor.width = W; nor.height = H;
    const ci = col.getContext('2d').createImageData(W, H), ni = nor.getContext('2d').createImageData(W, H);
    const prof = (x) => { const t = (x / W * 8) % 1; return t < 0.15 ? t / 0.15 : t < 0.5 ? 1 : t < 0.65 ? 1 - (t - 0.5) / 0.15 : 0; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4; const d = prof(x + 1) - prof(x - 1); let nx = -d * 3, nz = 1; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      ni.data[o] = (nx * 0.5 + 0.5) * 255; ni.data[o + 1] = 128; ni.data[o + 2] = (nz * 0.5 + 0.5) * 255; ni.data[o + 3] = 255;
      const streak = n(x / W * 24, y / H * 2, 24) * 0.6 + n(x / W * 60, y / H * 6, 60) * 0.4; const v = 186 + (streak - 0.5) * 40 - prof(x) * 10;
      ci.data[o] = v - 6; ci.data[o + 1] = v; ci.data[o + 2] = v + 6; ci.data[o + 3] = 255;
    }
    col.getContext('2d').putImageData(ci, 0, 0); nor.getContext('2d').putImageData(ni, 0, 0);
    return (CACHE.corr = { col, nor });
  }
  const tex = (T, canvas, srgb) => { const t = new T.CanvasTexture(canvas); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.userData = { canvas }; return t; };
  function concrete(T, rx, ry) { const c = concreteCanvases(); const set = { map: tex(T, c.col, true), normalMap: tex(T, c.nor), roughnessMap: tex(T, c.rou) }; Object.values(set).forEach((t) => t.repeat.set(rx, ry)); return set; }
  function corrugated(T, rx, ry) { const c = corrugatedCanvases(); const set = { map: tex(T, c.col, true), normalMap: tex(T, c.nor) }; Object.values(set).forEach((t) => t.repeat.set(rx, ry)); return set; }

  // Sky: deep zenith, warm haze at the horizon, a sun with corona, layered cumulus from fractal noise, ground below.
  function skyDraw(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d4f96'); gr.addColorStop(0.22, '#3f7cc4'); gr.addColorStop(0.4, '#8fb7de'); gr.addColorStop(0.48, '#d9e4ea'); gr.addColorStop(0.5, '#eceee6'); gr.addColorStop(0.515, '#b4ab98'); gr.addColorStop(0.6, '#8a826f'); gr.addColorStop(1, '#4f4a3f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sx = w * 0.62, sy = h * 0.2;
    const sg = g.createRadialGradient(sx, sy, 1, sx, sy, h * 0.32); sg.addColorStop(0, 'rgba(255,253,240,1)'); sg.addColorStop(0.04, 'rgba(255,248,225,.95)'); sg.addColorStop(0.18, 'rgba(255,236,200,.35)'); sg.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, h * 0.5);
    // clouds: tileable fBm on a small canvas, thresholded, lit from the sun side, stretched horizontally
    if (!CACHE.cloud) {
      const CW = 512, CH = 128, n = noise2(77), c = document.createElement('canvas'); c.width = CW; c.height = CH; const im = c.getContext('2d').createImageData(CW, CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const u = x / CW, v = y / CH; let f = 0, a = 0.55, fr = 6; for (let o = 0; o < 5; o++) { f += n(u * fr, v * fr * 0.5 + o * 3.1, fr) * a; a *= 0.5; fr *= 2; }
        const band = Math.sin(Math.PI * Math.min(1, v * 1.15)); const d = Math.max(0, f - 0.52) * 3.2 * band; const dl = Math.max(0, n(u * 6 + 0.02, v * 3 + 0.05, 6) - 0.5);
        const o = (y * CW + x) * 4; const shade = 255 - Math.min(70, dl * 140) - (1 - v) * 10; im.data[o] = shade; im.data[o + 1] = shade; im.data[o + 2] = Math.min(255, shade + 8); im.data[o + 3] = Math.min(235, d * 255);
      }
      c.getContext('2d').putImageData(im, 0, 0); CACHE.cloud = c;
    }
    g.imageSmoothingEnabled = true; g.drawImage(CACHE.cloud, 0, h * 0.08, w, h * 0.36);
    // haze over the horizon
    const hz = g.createLinearGradient(0, h * 0.42, 0, h * 0.52); hz.addColorStop(0, 'rgba(230,232,228,0)'); hz.addColorStop(0.8, 'rgba(230,232,228,.7)'); hz.addColorStop(1, 'rgba(230,232,228,0)'); g.fillStyle = hz; g.fillRect(0, h * 0.42, w, h * 0.1);
  }

  /* ---------------- rounded-edge box ---------------- */
  function roundedBox(T, w, h, d, r, bs = 2) {
    const hw = [w / 2, h / 2, d / 2]; r = Math.min(r, hw[0] * 0.98, hw[1] * 0.98, hw[2] * 0.98);
    const n = 2 * bs + 1; const geo = new T.BoxGeometry(1, 1, 1, n, n, n);
    const pos = geo.attributes.position, nor = geo.attributes.normal; const p = [0, 0, 0], inn = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      for (let a = 0; a < 3; a++) { const k = Math.round((pos.getComponent(i, a) + 0.5) * n); p[a] = k <= bs ? -hw[a] + r * (k / bs) : hw[a] - r * ((n - k) / bs); inn[a] = Math.max(-(hw[a] - r), Math.min(hw[a] - r, p[a])); }
      const dx = p[0] - inn[0], dy = p[1] - inn[1], dz = p[2] - inn[2], l = Math.hypot(dx, dy, dz);
      if (l > 1e-9) { pos.setXYZ(i, inn[0] + dx / l * r, inn[1] + dy / l * r, inn[2] + dz / l * r); nor.setXYZ(i, dx / l, dy / l, dz / l); } else pos.setXYZ(i, p[0], p[1], p[2]);
    }
    pos.needsUpdate = true; nor.needsUpdate = true; geo.computeBoundingBox(); geo.computeBoundingSphere();
    geo.userData.rounded = true; return geo;
  }
  // Lathe profile for spray cans, bottles: points [radius, y] from bottom to top.
  const lathe = (T, pts, seg = 28) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);

  /* ---------------- surface detail shader patch ---------------- */
  // kinds: 1 rough mineral (concrete, fabric), 2 metal, 3 paint / plastic, 4 rubber
  const KIND = { 1: [0.7, 18, 0.2, 0.18, 0.0011, 0.35], 2: [1.6, 70, 0.07, 0.24, 0.00016, 0.3], 3: [1.1, 42, 0.07, 0.14, 0.00024, 0.28], 4: [2.5, 110, 0.05, 0.1, 0.0002, 0.12] };
  const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  const GLSL_NOISE = `
varying vec3 vCyP; varying vec3 vCyWN; varying float vCyWY;
float cyH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cyN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cyH(i), cyH(i + vec3(1,0,0)), f.x), mix(cyH(i + vec3(0,1,0)), cyH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cyH(i + vec3(0,0,1)), cyH(i + vec3(1,0,1)), f.x), mix(cyH(i + vec3(0,1,1)), cyH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cyF(vec3 p){ return cyN(p) * 0.5 + cyN(p * 2.03 + 7.1) * 0.3 + cyN(p * 4.07 + 3.3) * 0.2; }`;
  function classify(m) {
    if (m.userData.detail != null) return m.userData.detail;
    if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.map || m.userData.noDetail) return 0;
    if (m.emissive && m.emissiveIntensity > 0.9 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.3) return 0;
    if (m.metalness >= 0.55) return 2;
    const c = m.color, lum = c ? c.r * 0.3 + c.g * 0.59 + c.b * 0.11 : 0.5;
    if (m.roughness >= 0.85) return m.metalness < 0.05 && lum < 0.03 ? 4 : 1;
    return 3;
  }
  function patch(m) {
    if (!m || m.userData.cyPatched) return; const kind = classify(m); m.userData.cyPatched = true; if (!kind) return;
    const [DS1, DS2, DA, RV, BUMP, GRIME] = KIND[kind].map(f);
    m.customProgramCacheKey = () => (G.detail ? 'cyd' + kind : 'cy0');
    m.onBeforeCompile = (sh) => {
      if (!G.detail) return;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCyP; varying vec3 vCyWN; varying float vCyWY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCyP = position; vCyWN = normalize(mat3(modelMatrix) * normal); vCyWY = (modelMatrix * vec4(position, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>
float cyM = cyF(vCyP * ${DS1}); float cyU = cyN(vCyP * ${DS2});
float cyG = (1.0 - smoothstep(0.0, 0.45, vCyWY)) * (1.0 - smoothstep(0.55, 0.9, vCyWN.y)) * ${GRIME};
diffuseColor.rgb *= (1.0 + (cyM - 0.5) * 2.0 * ${DA}) * (1.0 - cyG * (0.55 + 0.45 * cyM));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (cyU - 0.5) * ${RV} + cyG * 0.15, 0.04, 1.0);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float cyHh = (cyU * 0.7 + cyM * 0.3) * ${BUMP} * (1.0 - smoothstep(1.5, 9.0, length(vViewPosition)));
  vec3 cyDx = dFdx(-vViewPosition), cyDy = dFdy(-vViewPosition); vec3 cyR1 = cross(cyDy, normal), cyR2 = cross(normal, cyDx);
  float cyDet = dot(cyDx, cyR1); vec3 cyGr = sign(cyDet) * (dFdx(cyHh) * cyR1 + dFdy(cyHh) * cyR2);
  if (abs(cyDet) > 1e-12) normal = normalize(abs(cyDet) * normal - cyGr); }`);
    };
  }
  function patchTree(root) { if (!root) return; root.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(patch); }); }
  function refreshTree(root) { if (!root) return; root.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.userData.cyPatched) m.needsUpdate = true; }); }); }

  /* ---------------- post-processing ---------------- */
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function createPost(T, renderer) {
    const P = { rt: null, rt2: null, ao: null, ao2: null, a: null, b: null, c: null, d: null, w: 0, h: 0, samples: -1, aoOn: false, t: 0 };
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const quad = new T.Mesh(geo); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sm = (frag, uniforms, tone) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: !!tone });
    const bright = sm('uniform sampler2D tD; uniform float uThr; varying vec2 vUv; void main(){ vec3 c = texture2D(tD, vUv).rgb; float l = max(max(c.r, c.g), c.b); gl_FragColor = vec4(c * smoothstep(uThr, uThr * 2.0, l), 1.0); }', { tD: { value: null }, uThr: { value: 0.95 } });
    const blur = sm(`uniform sampler2D tD; uniform vec2 uDir; varying vec2 vUv; void main(){
      vec3 c = texture2D(tD, vUv).rgb * 0.227027;
      c += (texture2D(tD, vUv + uDir * 1.3846154).rgb + texture2D(tD, vUv - uDir * 1.3846154).rgb) * 0.3162162;
      c += (texture2D(tD, vUv + uDir * 3.2307692).rgb + texture2D(tD, vUv - uDir * 3.2307692).rgb) * 0.0702703;
      gl_FragColor = vec4(c, 1.0); }`, { tD: { value: null }, uDir: { value: new T.Vector2() } });
    const comp = sm(`uniform sampler2D tS; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uBloom; uniform float uTime; varying vec2 vUv;
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tS, vUv).rgb + (texture2D(tB1, vUv).rgb * 0.55 + texture2D(tB2, vUv).rgb * 0.75) * uBloom;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
        g = mix(vec3(l), g, 1.08);                               // a little more colour
        g = (g - 0.5) * 1.06 + 0.5;                               // a little more contrast
        g += vec3(-0.012, 0.0, 0.016) * (1.0 - l) + vec3(0.014, 0.006, -0.012) * l; // cool shadows, warm highlights
        vec2 d = vUv - 0.5; g *= 1.0 - 0.38 * dot(d, d) * 1.6;    // vignette
        g += (hsh(vUv * 913.0 + uTime) - 0.5) * 0.014;            // film grain (hides banding)
        gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
      }`, { tS: { value: null }, tB1: { value: null }, tB2: { value: null }, uBloom: { value: 0.6 }, uTime: { value: 0 } }, true);
    // SSAO from the scene depth: hemisphere samples on a spiral, falloff with distance, depth-aware blur
    const aoM = sm(`uniform sampler2D tDepth; uniform mat4 uPI; uniform mat4 uP; uniform vec2 uTexel; uniform float uR; varying vec2 vUv;
      vec3 vp(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).x; vec4 v = uPI * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float d = texture2D(tDepth, vUv).x; if (d >= 0.99995) { gl_FragColor = vec4(1.0); return; }
        vec3 P = vp(vUv); vec3 N = normalize(cross(vp(vUv + vec2(uTexel.x, 0.0)) - P, vp(vUv + vec2(0.0, uTexel.y)) - P)); if (dot(N, P) > 0.0) N = -N;
        float rad = min(uR * uP[1][1] / max(0.05, -P.z) * 0.5, 0.06); float a0 = hsh(vUv * 731.0) * 6.2831; float ao = 0.0;
        vec2 asp = vec2(uP[0][0] / uP[1][1], 1.0);
        for (int i = 0; i < 12; i++) { float fi = float(i); float r = rad * (fi + 1.0) / 12.0; float a = a0 + fi * 2.39996;
          vec3 S = vp(vUv + vec2(cos(a), sin(a)) * r * asp); vec3 v = S - P; float dd = dot(v, v);
          ao += max(0.0, dot(v, N) * inversesqrt(dd + 1e-6) - 0.12) * (1.0 - smoothstep(0.0, 1.0, dd / (uR * uR))); }
        gl_FragColor = vec4(vec3(clamp(1.0 - ao / 12.0 * 2.1, 0.0, 1.0)), 1.0); }`, { tDepth: { value: null }, uPI: { value: new T.Matrix4() }, uP: { value: new T.Matrix4() }, uTexel: { value: new T.Vector2() }, uR: { value: 0.55 } });
    const aoBlur = sm(`uniform sampler2D tD; uniform sampler2D tDepth; uniform vec2 uDir; uniform float uN; uniform float uF; varying vec2 vUv;
      float ld(float d){ return (2.0 * uN * uF) / (uF + uN - (2.0 * d - 1.0) * (uF - uN)); }
      void main(){ float z0 = ld(texture2D(tDepth, vUv).x); float s = 0.0, w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + uDir * float(i); float z = ld(textureLod(tDepth, uv, 0.0).x); float k = exp(-abs(z - z0) * 6.0 / max(z0, 0.3)) * (1.0 - abs(float(i)) / 4.0); s += textureLod(tD, uv, 0.0).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.0); }`, { tD: { value: null }, tDepth: { value: null }, uDir: { value: new T.Vector2() }, uN: { value: 0.05 }, uF: { value: 160 } });
    const aoApply = sm('uniform sampler2D tS; uniform sampler2D tAO; uniform float uK; varying vec2 vUv; void main(){ float a = texture2D(tAO, vUv).r; gl_FragColor = vec4(texture2D(tS, vUv).rgb * mix(1.0, a, uK), 1.0); }', { tS: { value: null }, tAO: { value: null }, uK: { value: 0.85 } });
    const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, cam); };
    const mkRT = (w, h, samples) => new T.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: T.HalfFloatType, samples: samples || 0, depthBuffer: samples !== undefined });
    function free() { ['rt', 'rt2', 'ao', 'ao2', 'a', 'b', 'c', 'd'].forEach((k) => { if (P[k]) { P[k].dispose(); P[k] = null; } }); P.w = P.h = 0; }
    function ensure(w, h, samples, ao) {
      if (P.rt && P.w === w && P.h === h && P.samples === samples && P.aoOn === !!ao) return;
      free(); P.w = w; P.h = h; P.samples = samples; P.aoOn = !!ao;
      P.rt = mkRT(w, h, samples); P.rt.depthBuffer = true;
      if (ao) { P.rt.depthTexture = new T.DepthTexture(w, h); P.rt2 = mkRT(w, h, samples); P.rt2.depthBuffer = true; P.ao = mkRT(Math.max(1, w >> 1), Math.max(1, h >> 1)); P.ao2 = mkRT(Math.max(1, w >> 1), Math.max(1, h >> 1)); P.ao.depthBuffer = P.ao2.depthBuffer = false; }
      const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
      P.a = mkRT(hw, hh); P.b = mkRT(hw, hh); P.c = mkRT(qw, qh); P.d = mkRT(qw, qh);
      [P.a, P.b, P.c, P.d].forEach((r) => { r.depthBuffer = false; });
    }
    P.render = (scene, hscene, camera, q, dt) => {
      const size = renderer.getDrawingBufferSize(new T.Vector2()); ensure(size.x, size.y, q.samples, q.ao > 0);
      let src = P.rt;
      if (P.aoOn) {
        // world first (its depth feeds the occlusion), then occlusion, then the hands on top so they are never darkened
        renderer.setRenderTarget(P.rt); renderer.clear(); renderer.render(scene, camera);
        aoM.uniforms.tDepth.value = P.rt.depthTexture; aoM.uniforms.uPI.value.copy(camera.projectionMatrixInverse); aoM.uniforms.uP.value.copy(camera.projectionMatrix); aoM.uniforms.uTexel.value.set(1 / P.ao.width, 1 / P.ao.height); pass(aoM, P.ao);
        aoBlur.uniforms.tDepth.value = P.rt.depthTexture; aoBlur.uniforms.uN.value = camera.near; aoBlur.uniforms.uF.value = camera.far;
        aoBlur.uniforms.tD.value = P.ao.texture; aoBlur.uniforms.uDir.value.set(1 / P.ao.width, 0); pass(aoBlur, P.ao2);
        aoBlur.uniforms.tD.value = P.ao2.texture; aoBlur.uniforms.uDir.value.set(0, 1 / P.ao.height); pass(aoBlur, P.ao);
        aoApply.uniforms.tS.value = P.rt.texture; aoApply.uniforms.tAO.value = P.ao.texture; aoApply.uniforms.uK.value = q.ao;
        quad.material = aoApply; renderer.setRenderTarget(P.rt2); renderer.clear(); renderer.render(qs, cam); renderer.clearDepth(); if (hscene) renderer.render(hscene, camera);
        src = P.rt2;
      } else { renderer.setRenderTarget(P.rt); renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); if (hscene) renderer.render(hscene, camera); }
      if (q.bloom > 0) {
        bright.uniforms.tD.value = src.texture; pass(bright, P.a);
        blur.uniforms.tD.value = P.a.texture; blur.uniforms.uDir.value.set(1 / P.a.width, 0); pass(blur, P.b);
        blur.uniforms.tD.value = P.b.texture; blur.uniforms.uDir.value.set(0, 1 / P.a.height); pass(blur, P.a);
        blur.uniforms.tD.value = P.a.texture; blur.uniforms.uDir.value.set(1 / P.c.width, 0); pass(blur, P.c);
        blur.uniforms.tD.value = P.c.texture; blur.uniforms.uDir.value.set(0, 1 / P.c.height); pass(blur, P.d);
      }
      P.t = (P.t + (dt || 0.016)) % 100;
      comp.uniforms.tS.value = src.texture; comp.uniforms.tB1.value = P.a.texture; comp.uniforms.tB2.value = P.d.texture; comp.uniforms.uBloom.value = q.bloom; comp.uniforms.uTime.value = P.t;
      pass(comp, null);
    };
    P.dispose = free;
    return P;
  }

  /* ---------------- slow-frame watchdog ---------------- */
  // Counts only real frames (a hidden or throttled tab gives long gaps, which are ignored).
  function watchdog() {
    const W = { last: 0, sum: 0, n: 0 };
    W.frame = (now) => { const d = now - W.last; W.last = now; if (d <= 0 || d > 250 || document.hidden) return null; W.sum += d; W.n++; if (W.n < 150) return null; const avg = W.sum / W.n; W.sum = 0; W.n = 0; return avg; };
    W.reset = () => { W.sum = 0; W.n = 0; W.last = 0; };
    return W;
  }

  window.CYFPS_GFX = { PRESETS, G, initial, setLevel, patch, patchTree, refreshTree, createPost, roundedBox, lathe, concrete, corrugated, skyDraw, watchdog, rng };
}());
