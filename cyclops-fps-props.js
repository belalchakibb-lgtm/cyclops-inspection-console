/* CYCLOPS first-person simulator: real-world props from Poly Haven (CC0 public domain, polyhaven.com).
   Fire extinguishers, oil drums, gas cylinders, welding cart, tool cart, toolbox, steel shelves, hanging
   industrial lamps, wet-floor sign, multimeter, wrench, hand truck, electrical boxes. Loaded only when the
   simulator opens (glTF, textures reduced to 512 px), scaled to their real size, placed against walls,
   columns and zone edges, skipped when the spot is already taken, solid to walk into.
   The inspection instruments stay CYCLOPS models: no free model of them exists. */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  const BASE = 'models/polyhaven/';
  const CACHE = new Map(); let loaderP = null;
  const loader = () => (loaderP ||= import(new URL('./vendor/GLTFLoader.js', document.baseURI).href).then((m) => new m.GLTFLoader()));
  function load(id) {
    if (!CACHE.has(id)) CACHE.set(id, loader().then((ld) => new Promise((res, rej) => ld.load(new URL(`${BASE}${id}/${id}_1k.gltf`, document.baseURI).href, (g) => res(g.scene), undefined, rej))));
    return CACHE.get(id);
  }
  // [model, target height m, x, y, z, rotY, solid]
  const COL_X = [-24, -8, 8, 24];
  const PLACES = [
    ...COL_X.map((x) => ['korean_fire_extinguisher_01', 0.62, x + 0.42, 0, -0.42, Math.PI, false]),
    ['korean_fire_extinguisher_01', 0.62, -30.9, 0, 3.0, Math.PI / 2, false], ['korean_fire_extinguisher_01', 0.62, 30.9, 0, 3.0, -Math.PI / 2, false],
    ['korean_fire_extinguisher_01', 0.62, -31.0, 0, -6.0, Math.PI / 2, false], ['korean_fire_extinguisher_01', 0.62, 31.0, 0, -12.0, -Math.PI / 2, false],
    ['Barrel_01', 0.88, 31.0, 0, 21.0, 0.3, true], ['Barrel_01', 0.88, 30.05, 0, 21.05, 1.2, true], ['barrel_03', 0.93, 31.05, 0, 20.0, 2.0, true],
    ['barrel_03', 0.93, -31.0, 0, 21.0, 0.7, true], ['Barrel_01', 0.88, -30.0, 0, 21.05, 2.4, true],
    ['propane_tank', 0.55, 5.6, 0, -21.3, 0, true], ['propane_tank', 0.55, 6.05, 0, -21.3, 1.1, true],
    ['portable_welding_cart', 1.3, -6.6, 0, -20.6, 0.2, true],
    ['tool_cart', 0.95, -11.4, 0, -20.8, 0, true],
    ['steel_frame_shelves_01', 2.0, -31.25, 0, -12.5, Math.PI / 2, true], ['steel_frame_shelves_01', 2.0, -31.25, 0, -19.5, Math.PI / 2, true], ['steel_frame_shelves_01', 2.0, -31.25, 0, -8.8, Math.PI / 2, true],
    ['hand_truck', 1.3, 22.6, 0, 1.6, -0.4, true],
    ['utility_box_01', 1.12, 4.2, 0, 21.55, Math.PI, true], ['utility_box_01', 1.12, 16.0, 0, 21.55, Math.PI, true],
    ['WetFloorSign_01', 0.63, -9.6, 0, -6.2, 0.8, false]
  ];
  // small items on top of the tool cart and the shelves (positions relative to their host, found once the host is placed)
  const ON_CART = [['metal_toolbox', 0.12, -0.2, 0.0, 0.3], ['combination_wrench', 0.02, 0.25, 0.05, 1.2], ['retro_multimeter', 0.13, 0.3, -0.2, -0.4]];

  window.CYFPS.world((A) => {
    const TH = A.THREE; if (!TH) return;
    const scene = A.scene; const S = window.CYFPS._ && window.CYFPS._.S; const token = {}; if (S) S.propsToken = token;
    const live = () => S && S.propsToken === token && S.scene === scene;
    const free = (x0, x1, z0, z1, y1) => !(S.solids || []).some((s) => (s.x1 - s.x0) < 60 && (s.z1 - s.z0) < 60 && s.y1 > 0.05 && s.y0 < y1 && x0 < s.x1 && x1 > s.x0 && z0 < s.z1 && z1 > s.z0);
    const keepOut = [[-2.2, 2.2, 2.0, 11.2]]; // the tutorial yard
    function place(src, H, x, y, z, ry, solid, parent) {
      const o = src.clone(true); o.rotation.y = ry; o.updateMatrixWorld(true);
      const bb = new TH.Box3().setFromObject(o); const h = bb.max.y - bb.min.y; if (!(h > 0)) return null;
      const k = H / h; o.scale.setScalar(k); o.updateMatrixWorld(true); bb.setFromObject(o);
      o.position.set(x - (bb.min.x + bb.max.x) / 2, y - bb.min.y, z - (bb.min.z + bb.max.z) / 2); o.updateMatrixWorld(true); bb.setFromObject(o);
      if (!parent) {
        if (keepOut.some(([a, b, c, d]) => bb.min.x < b && bb.max.x > a && bb.min.z < d && bb.max.z > c)) return null;
        if (!free(bb.min.x + 0.02, bb.max.x - 0.02, bb.min.z + 0.02, bb.max.z - 0.02, bb.max.y)) return null;
      }
      o.traverse((c) => { if (c.isMesh) { c.castShadow = H > 0.3; c.receiveShadow = true; const ms = Array.isArray(c.material) ? c.material : [c.material]; ms.forEach((m) => { if (m.map) m.map.anisotropy = 4; m.userData.detail = 0; if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.35); m.depthWrite = false; } }); /* transmissive glass costs a second scene render and a buffer per camera: plain transparency instead */ } });
      o.userData.prop = true; scene.add(o); A.surface(o);
      if (solid && !parent) A.solidBox(bb.min.x, bb.max.x, bb.min.z, bb.max.z, 0, bb.max.y);
      return { o, bb };
    }
    // the four shed high-bay lamps become real industrial fixtures (the old emissive discs are hidden)
    const oldLamps = []; if (window.CYFPS_PROPS.lamps !== false) scene.traverse((c) => { if (c.isMesh && c.geometry && c.geometry.type === 'CylinderGeometry' && Math.abs(c.position.y - 7.6) < 0.01 && c.material && c.material.emissiveIntensity >= 2) oldLamps.push(c); });
    const ids = [...new Set(PLACES.map((p) => p[0]).concat(ON_CART.map((p) => p[0]), oldLamps.length ? ['hanging_industrial_lamp'] : []))];
    Promise.all(ids.map((id) => load(id).then((s) => [id, s]).catch((e) => { console.warn('CYCLOPS props: ' + id + ' not loaded', e && e.message); return [id, null]; }))).then((pairs) => {
      if (!live()) return; const M = new Map(pairs);
      let cart = null;
      for (const [id, H, x, y, z, ry, solid] of PLACES) { const src = M.get(id); if (!src) continue; const r = place(src, H, x, y, z, ry, solid); if (r && id === 'tool_cart') cart = r; }
      if (cart) for (const [id, H, dx, dz, ry] of ON_CART) { const src = M.get(id); if (src) place(src, H, (cart.bb.min.x + cart.bb.max.x) / 2 + dx, cart.bb.max.y + 0.002, (cart.bb.min.z + cart.bb.max.z) / 2 + dz, ry, false, true); }
      const lamp = M.get('hanging_industrial_lamp');
      if (lamp) oldLamps.forEach((c) => { const p = new TH.Vector3(); c.getWorldPosition(p); const r = place(lamp, 1.1, p.x, 7.45, p.z, 0, false, true); if (r) { c.visible = false; r.o.traverse((m) => { if (m.isMesh && m.material && m.material.emissiveMap) m.material.emissiveIntensity = 3; }); } });
      if (window.CYFPS._ && window.CYFPS._.renderer) window.CYFPS._.renderer.shadowMap.needsUpdate = true;
    });
  });
  window.CYFPS_PROPS = { load, PLACES, credit: 'Props: Poly Haven (polyhaven.com), CC0 public domain.' };
}());
