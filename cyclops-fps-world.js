/* CYCLOPS first-person simulator: the industrial facility shared by every mission.
   One hall (64 × 44 m) with six zones: NDT workshop (tool cabinet, UT table, PT/MT bench, UV booth),
   welding inspection area, RT bunker with control console and film viewer, pressure equipment area
   (horizontal vessel with platform and stairs, fire-tube boiler, piping with flanges and valves),
   lifting bay (overhead crane, chain hoist, accessories rack) and electrical room (panels, sockets, earth pit).
   Procedural geometry with PBR materials; named anchors in A.W let the missions attach their tools and defects. */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  window.CYFPS.world((A) => {
    const T = A.THREE, sc = A.scene, L = A.L;
    const { box, cyl, group, mat } = A;
    const W = A.W;
    const stat = (o, solid = true) => { if (solid) A.solid(o); A.surface(o); return o; };

    /* textures */
    const concrete = A.canvasTex((g, w, h) => { const r = rng(3); g.fillStyle = '#8f8c86'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${60 + r() * 80},${60 + r() * 75},${55 + r() * 70},${0.07 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } g.strokeStyle = 'rgba(40,40,40,.3)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, 256, 256);
    concrete.wrapS = concrete.wrapT = T.RepeatWrapping; concrete.repeat.set(16, 11);
    const corr = A.canvasTex((g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + Math.sin(x / w * Math.PI * 16) * 30; g.fillStyle = `rgb(${v - 10},${v},${v + 8})`; g.fillRect(x, 0, 1, h); } }, 256, 64);
    corr.wrapS = corr.wrapT = T.RepeatWrapping; corr.repeat.set(12, 2);
    const conc2 = A.canvasTex((g, w, h) => { const r = rng(7); g.fillStyle = '#a19d94'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(70,70,65,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 2, 2); } g.strokeStyle = 'rgba(60,60,60,.35)'; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, 256, 256);
    conc2.wrapS = conc2.wrapT = T.RepeatWrapping; conc2.repeat.set(4, 2);

    /* hall */
    const floorM = A.gfx ? new T.MeshStandardMaterial(Object.assign(A.gfx.concrete(T, 16, 11), { roughness: 1, normalScale: new T.Vector2(0.9, 0.9) })) : new T.MeshStandardMaterial({ map: concrete, roughness: 0.9 }); floorM.userData.detail = 0;
    const floor = A.mesh(new T.PlaneGeometry(64, 44), floorM, 0, 0, 0, sc); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; A.surface(floor);
    const wallM = A.gfx ? new T.MeshStandardMaterial(Object.assign(A.gfx.corrugated(T, 12, 2), { color: 0xd4dadf, metalness: 0.45, roughness: 0.5, side: T.DoubleSide })) : new T.MeshStandardMaterial({ map: corr, color: 0xc9d1d8, metalness: 0.35, roughness: 0.6, side: T.DoubleSide });
    // south half = roofed workshop shed (9 m walls); north half = open-air process area behind a 2.4 m wall
    [[0, 4.5, -22, 64, 0, 9], [0, 1.2, 22, 64, 0, 2.4], [-32, 4.5, -11, 22, Math.PI / 2, 9], [32, 4.5, -11, 22, Math.PI / 2, 9], [-32, 1.2, 11, 22, Math.PI / 2, 2.4], [32, 1.2, 11, 22, Math.PI / 2, 2.4]].forEach(([x, y, z, w, ry, h]) => { const m = A.mesh(new T.PlaneGeometry(w, h), wallM, x, y, z, sc); m.rotation.y = ry; m.castShadow = h > 3; A.surface(m); });
    { const roofM = mat('roof', { color: 0x6d7782, metalness: 0.5, roughness: 0.6, side: T.DoubleSide }); const r = A.mesh(new T.PlaneGeometry(64, 22), roofM, 0, 9, -11, sc); r.rotation.x = Math.PI / 2; r.castShadow = true; r.receiveShadow = false;
      for (let x = -28; x <= 28; x += 8) { const sk = A.mesh(new T.PlaneGeometry(2.2, 20), mat('skyl', { color: 0xe8f2ff, emissive: 0xbfd6ee, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, side: T.DoubleSide }), x + 4, 8.98, -11, sc); sk.rotation.x = Math.PI / 2; sk.castShadow = false; } }
    // ground outside the plant and a distant refinery skyline
    { const g = A.mesh(new T.PlaneGeometry(700, 700), mat('dirt', { color: 0x9b917c, roughness: 1 }), 0, -0.02, 0, sc); g.rotation.x = -Math.PI / 2; g.castShadow = false; g.receiveShadow = false;
      const steelF = mat('farsteel', { color: 0xa9b2bb, metalness: 0.7, roughness: 0.35 }), whiteF = mat('fartank', { color: 0xe3e6e8, metalness: 0.3, roughness: 0.5 }), rustF = mat('farrust', { color: 0x8a6a52, roughness: 0.8 });
      const far = (x, z) => Math.hypot(x, z) > 48;
      const R = rng(42);
      for (let i = 0; i < 26; i++) { const a = -0.2 + R() * (Math.PI + 0.4), d = 60 + R() * 110; const x = Math.cos(a) * d, z = Math.sin(a) * d + 10; if (!far(x, z)) continue; const h = 14 + R() * 30, r = 0.8 + R() * 2.2; const c = cyl(r, r, h, steelF, x, h / 2, z, sc, 14); c.castShadow = false; for (let k = 1; k < 4; k++) { const pl = cyl(r + 0.5, r + 0.5, 0.2, rustF, x, h * k / 4, z, sc, 14); pl.castShadow = false; } }
      for (let i = 0; i < 9; i++) { const a = R() * Math.PI, d = 70 + R() * 90; const x = Math.cos(a) * d, z = Math.sin(a) * d + 15; const r = 6 + R() * 8; const t = cyl(r, r, 8 + R() * 6, whiteF, x, 5, z, sc, 28); t.castShadow = false; }
      for (let i = 0; i < 5; i++) { const a = 0.3 + R() * 2.5, d = 80 + R() * 60; const s = A.sph(5 + R() * 3, whiteF, Math.cos(a) * d, 9, Math.sin(a) * d + 10, sc); s.castShadow = false; }
      for (let i = 0; i < 6; i++) { const z = 34 + i * 9; const rk = box(90 + R() * 60, 0.6, 2.5, steelF, (R() - 0.5) * 40, 6 + (i % 2) * 2, z, sc); rk.castShadow = false; for (let k = 0; k < 4; k++) { const p = cyl(0.35, 0.35, 90, mat('farpipe', { color: [0x8f9aa5, 0xc9ced3, 0x6f7a63, 0xb5a07a][k] , metalness: 0.6, roughness: 0.4 }), rk.position.x, rk.position.y + 0.6 + k * 0.05, z - 0.9 + k * 0.6, sc, 10); p.rotation.z = Math.PI / 2; p.castShadow = false; } }
      const fl = cyl(0.8, 1.2, 55, rustF, -70, 27.5, 110, sc, 10); fl.castShadow = false; const flame = A.sph(2.4, mat('flame', { color: 0xffa040, emissive: 0xff7a00, emissiveIntensity: 3 }), -70, 57, 110, sc); flame.scale.y = 1.8; flame.castShadow = false; }
    A.solidBox(-33, 33, -23, -22, 0, 9); A.solidBox(-33, 33, 22, 23, 0, 9); A.solidBox(-33, -32, -23, 23, 0, 9); A.solidBox(32, 33, -23, 23, 0, 9);
    const dado = mat('dado', { color: 0x3f5f7a, roughness: 0.7 });
    [[0, 0.6, -21.95, 64, 1.2, 0.02], [0, 0.6, 21.95, 64, 1.2, 0.02], [-31.95, 0.6, 0, 0.02, 1.2, 44], [31.95, 0.6, 0, 0.02, 1.2, 44]].forEach(([x, y, z, w, h, d]) => box(w, h, d, dado, x, y, z, sc).castShadow = false);
    // roof trusses and columns
    const beam = mat('beam', { color: 0x2f5d8c, metalness: 0.5, roughness: 0.5 });
    for (let x = -28; x <= 28; x += 8) {
      box(0.3, 0.5, 22, beam, x, 8.6, -11, sc).castShadow = false;
      [[-21.7, 8.8], [0, 8.8], [21.7, 2.6]].forEach(([z, h]) => { const c = box(0.35, h, 0.35, beam, x, h / 2, z, sc); A.solid(c); });
    }
    for (let z = -16; z <= 0; z += 8) box(64, 0.25, 0.2, beam, 0, 8.3, z, sc).castShadow = false;
    box(64, 0.6, 0.3, beam, 0, 8.7, 0, sc);
    // skylights and high-bay lamps
    const lampM = mat('lamp', { color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 2.2 });
    for (let x = -24; x <= 24; x += 12) for (let z = -16; z <= -4; z += 12) { const l = cyl(0.35, 0.5, 0.25, lampM, x, 7.6, z, sc); l.castShadow = false; }
    sc.add(new T.HemisphereLight(0xdfeaf7, 0x6b6253, 0.95));
    const sun = new T.DirectionalLight(0xfff0d6, 2.6); sun.position.set(18, 34, 26); sun.castShadow = true;
    const shq = A.quality().shadow; sun.shadow.mapSize.set(shq, shq); W.sun = sun; Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 1, far: 80 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    sc.add(sun);
    // lamps only under the shed roof; the open-air half is lit by the sun and the sky
    [[-20, -12], [0, -12]].forEach(([x, z]) => { const p = new T.PointLight(0xfff1dc, 30, 24, 1.2); p.position.set(x, 6.5, z); sc.add(p); });

    // floor zone markings and signs
    const yl = mat('ylines', { color: 0xf2c200, roughness: 0.7 });
    const zone = (x0, x1, z0, z1, en, fr, sx, sz) => {
      [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]].forEach(([a, b, c, d]) => { const w = Math.abs(c - a) || 0.1, dd = Math.abs(d - b) || 0.1; const m = box(w, 0.01, dd, yl, (a + c) / 2, 0.006, (b + d) / 2, sc); m.castShadow = false; });
      const s = A.label(L(en, fr), 3.4, 0.7, { bg: '#0f3b66', fg: '#ffffff', size: 64 }); s.position.set(sx, 3.6, sz); s.rotation.y = 0; sc.add(s);
      const s2 = s.clone(); s2.rotation.y = Math.PI; s2.position.z += 0.01; sc.add(s2);
      box(0.04, 1.2, 0.04, mat('dark'), sx - 1.4, 4.5, sz, sc).castShadow = false; box(0.04, 1.2, 0.04, mat('dark'), sx + 1.4, 4.5, sz, sc).castShadow = false;
    };
    zone(-31.5, -10, -21.5, -5, 'NDT WORKSHOP', 'ATELIER CND', -20, -5.2);
    zone(-8, 8, -21.5, -5, 'WELDING INSPECTION', 'CONTRÔLE DES SOUDURES', 0, -5.2);
    zone(10, 31.5, -21.5, -2, 'RADIOGRAPHY (RT)', 'RADIOGRAPHIE (RT)', 20, -2.2);
    zone(-31.5, -2, 1, 21.5, 'PRESSURE EQUIPMENT', 'ÉQUIPEMENTS SOUS PRESSION', -16, 1.2);
    zone(2, 23, 1, 21.5, 'LIFTING EQUIPMENT', 'APPAREILS DE LEVAGE', 12, 1.2);

    /* reusable furniture */
    const tableM = mat('table', { color: 0x5d6670, metalness: 0.6, roughness: 0.45 });
    const topM = mat('tabletop', { color: 0x3a4a5a, metalness: 0.2, roughness: 0.6 });
    function table(x, z, w = 2, d = 0.9, h = 0.9, rot = 0) {
      const g = group(x, 0, z, sc); g.rotation.y = rot;
      const top = box(w, 0.05, d, topM, 0, h - 0.025, 0, g);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.06, h - 0.05, 0.06, tableM, a * (w / 2 - 0.06), (h - 0.05) / 2, b * (d / 2 - 0.06), g));
      box(w - 0.1, 0.03, d - 0.1, tableM, 0, 0.25, 0, g);
      A.solid(g); A.surface(top);
      return { g, top, x, z, h };
    }
    W.table = table;
    function cabinet(x, z, rot, color = 0xb03a2e) {
      const g = group(x, 0, z, sc); g.rotation.y = rot; const m = mat('cab' + color, { color, metalness: 0.4, roughness: 0.5 });
      box(1.6, 2, 0.05, m, 0, 1, -0.25, g); box(0.05, 2, 0.55, m, -0.8, 1, 0, g); box(0.05, 2, 0.55, m, 0.8, 1, 0, g); box(1.6, 0.05, 0.55, m, 0, 2, 0, g); box(1.6, 0.08, 0.55, m, 0, 0.04, 0, g);
      const shelves = [0.55, 1.05, 1.55].map((y) => { const s = box(1.5, 0.03, 0.5, mat('dark'), 0, y, 0, g); A.surface(s); return s; });
      const doorL = group(-0.8, 0, 0.27, g), doorR = group(0.8, 0, 0.27, g);
      box(0.8, 1.94, 0.03, m, 0.4, 1.0, 0, doorL); box(0.8, 1.94, 0.03, m, -0.4, 1.0, 0, doorR);
      box(0.03, 0.2, 0.04, mat('steel'), 0.72, 1.0, 0.03, doorL); box(0.03, 0.2, 0.04, mat('steel'), -0.72, 1.0, 0.03, doorR);
      A.solid(g);
      return { g, shelves, doorL, doorR, x, z, rot };
    }
    W.cabinet = cabinet;
    function ppeRack(x, z, rot) {
      const g = group(x, 0, z, sc); g.rotation.y = rot;
      box(1.4, 1.6, 0.06, mat('ppeb', { color: 0x1d6f3a, roughness: 0.7 }), 0, 1.2, 0, g);
      const sign = A.label(L('PPE\nwear before work', 'EPI\nà porter avant le travail'), 1.2, 0.4, { bg: '#1d6f3a', fg: '#fff', size: 56 }); sign.position.set(0, 1.78, 0.04); g.add(sign);
      [-0.4, 0, 0.4].forEach((dx, i) => { const helm = A.sph(0.13, [mat('yellow'), mat('white'), mat('orange')][i], dx, 1.32, 0.15, g); helm.scale.y = 0.7; });
      box(0.26, 0.06, 0.04, mat('glass'), -0.35, 0.95, 0.08, g); box(0.22, 0.12, 0.05, mat('glove'), 0.1, 0.92, 0.08, g); box(0.22, 0.12, 0.05, mat('glove'), 0.38, 0.92, 0.08, g);
      A.solid(g); return g;
    }

    /* ---------------- NDT workshop ---------------- */
    W.ndt = {};
    W.ndt.cab = cabinet(-30.9, -12.5, Math.PI / 2);
    W.ndt.utTable = table(-22, -15.5, 2.2, 0.9);
    W.ndt.weldStand = table(-22, -11.2, 1.8, 0.8, 0.85);
    W.ndt.bench = table(-15, -15.5, 2.4, 0.9);
    W.ndt.ppe = ppeRack(-11.2, -7, -Math.PI / 2);
    // UV booth with dark curtains, opening on +x, light switch inside
    const curt = mat('curtain', { color: 0x16181c, roughness: 0.95, side: T.DoubleSide });
    const bx0 = -31.5, bx1 = -27.2, bz0 = -9.6, bz1 = -5.4;
    box(bx1 - bx0, 2.6, 0.04, curt, (bx0 + bx1) / 2, 1.3, bz0, sc); A.solid(sc.children[sc.children.length - 1]);
    box(bx1 - bx0, 2.6, 0.04, curt, (bx0 + bx1) / 2, 1.3, bz1, sc); A.solid(sc.children[sc.children.length - 1]);
    box(bx1 - bx0, 0.04, bz1 - bz0, curt, (bx0 + bx1) / 2, 2.6, (bz0 + bz1) / 2, sc).castShadow = false;
    const door = box(0.04, 2.5, 2.0, curt, bx1, 1.25, bz0 + 1.0, sc); A.solid(door);
    W.ndt.booth = { x0: bx0, x1: bx1, z0: bz0, z1: bz1, bench: table(-30.2, -7.5, 1.4, 0.8, 0.9, Math.PI / 2), light: new T.PointLight(0xfff1dc, 3, 5, 1.5), on: true };
    W.ndt.booth.light.position.set(-29.3, 2.4, -7.5); sc.add(W.ndt.booth.light);
    W.ndt.booth.switchObj = box(0.08, 0.12, 0.04, mat('white'), -28.4, 1.35, bz1 - 0.04, sc);
    W.ndt.booth.inside = (p) => p.x > bx0 && p.x < bx1 && p.z > bz0 && p.z < bz1;
    // calibration-block shelf and a sink for the PT bench
    box(0.6, 0.9, 0.5, mat('steel'), -13.2, 0.45, -15.5, sc); A.solid(sc.children[sc.children.length - 1]);
    // job-sheet board
    const board = box(1.2, 0.8, 0.03, mat('white'), -18, 1.6, -21.9, sc); board.castShadow = false;
    W.ndt.board = board;

    /* ---------------- welding inspection area ---------------- */
    W.weld = {};
    const curtR = mat('curtR', { color: 0xa0261c, roughness: 0.9, side: T.DoubleSide, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) { const x = -6 + i * 4.5; box(3.5, 2, 0.03, curtR, x, 1.1, -19.5, sc).castShadow = false; box(0.03, 2, 2.5, curtR, x - 1.75, 1.1, -20.75, sc).castShadow = false; box(0.6, 1.0, 0.6, mat('dark'), x + 1, 0.5, -21, sc); A.solid(sc.children[sc.children.length - 1]); }
    W.weld.table = table(0, -12, 2.4, 1.0);
    W.weld.board = box(2.4, 1.2, 0.04, mat('wood'), 6.5, 1.5, -21.9, sc);
    W.weld.ppe = ppeRack(7.6, -8, -Math.PI / 2);

    /* ---------------- RT bunker ---------------- */
    W.rt = {};
    const cm = new T.MeshStandardMaterial({ map: conc2, roughness: 0.9, color: 0xc8c2b6 });
    const wall = (x0, x1, z0, z1, h = 3.4) => { const m = box(x1 - x0, h, z1 - z0, cm, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, sc); A.solid(m); A.surface(m); return m; };
    // bunker x 14..30, z -21..-8, entrance maze at the west side
    wall(14, 30, -8.6, -8.0); wall(14, 14.6, -22, -11.6); wall(14, 14.6, -9.6, -8.6); wall(29.4, 30, -22, -8.6); wall(14.6, 29.4, -22, -21.4);
    wall(16.2, 16.8, -13.5, -8.6); // maze inner wall
    const roof = box(16, 0.4, 13, cm, 22, 3.6, -14.5, sc); roof.castShadow = true;
    W.rt.doorway = { x: 14.3, z0: -11.6, z1: -9.6 };
    W.rt.door = box(0.12, 2.3, 2.0, mat('lead'), 14.3, 1.15, -10.6, sc); W.rt.doorSolid = A.solid(W.rt.door);
    W.rt.inside = (p) => p.x > 14.6 && p.x < 30 && p.z > -21 && p.z < -8.6;
    W.rt.lamp = A.sph(0.12, mat('rtlamp', { color: 0x552200, emissive: 0x000000 }), 14.0, 2.65, -12.2, sc);
    W.rt.trefoil = A.label('☢ ' + L('RADIATION AREA\nNo entry when lamp is on', 'ZONE DE RAYONNEMENT\nEntrée interdite lampe allumée'), 1.4, 0.55, { bg: '#ffd400', fg: '#111', size: 44 }); W.rt.trefoil.position.set(13.96, 2.0, -12.9); W.rt.trefoil.rotation.y = -Math.PI / 2; sc.add(W.rt.trefoil);
    const lIn = new T.PointLight(0xfff1dc, 12, 14, 1.2); lIn.position.set(22, 3.0, -14.5); sc.add(lIn);
    W.rt.stand = table(24, -15, 1.4, 0.8, 0.95);
    W.rt.tube = group(24, 0, -13.2, sc);
    box(0.08, 1.7, 0.08, mat('dark'), 0, 0.85, 0, W.rt.tube); const head = cyl(0.14, 0.14, 0.6, mat('rthead', { color: 0xe8e3d0, metalness: 0.3, roughness: 0.5 }), 0, 1.75, 0, W.rt.tube); head.rotation.x = Math.PI / 2; box(0.18, 0.18, 0.12, mat('dark'), 0, 1.75, -0.33, W.rt.tube);
    A.solid(W.rt.tube);
    W.rt.console = table(11.2, -14.5, 1.2, 0.7, 0.85, Math.PI / 2);
    W.rt.consoleBox = box(0.5, 0.25, 0.4, mat('rtc', { color: 0xd8d4c8, roughness: 0.6 }), 11.2, 1.0, -14.5, sc);
    W.rt.viewTable = table(18, -4.2, 1.8, 0.8);
    W.rt.viewer = box(0.7, 0.5, 0.06, mat('viewer', { color: 0xf5f8ff, emissive: 0xdde8ff, emissiveIntensity: 0.6 }), 18.3, 1.2, -4.55, sc);
    W.rt.processor = box(0.8, 1.0, 0.6, mat('proc', { color: 0x6b7b8c, metalness: 0.4, roughness: 0.5 }), 21, 0.5, -4.2, sc); A.solid(W.rt.processor);
    W.rt.ppe = ppeRack(10.6, -6.4, Math.PI / 2);
    W.rt.barrierSpots = [[11.5, -7.2], [11.5, -19.5]];

    /* ---------------- pressure equipment area ---------------- */
    W.pv = {};
    const vM = mat('vessel');
    const vg = group(-22, 0, 9, sc);
    const shell = cyl(1.1, 1.1, 7, vM, 0, 1.75, 0, vg, 40); shell.rotation.z = Math.PI / 2;
    const headG = new T.SphereGeometry(1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const h1 = A.mesh(headG, vM, 3.5, 1.75, 0, vg); h1.rotation.z = -Math.PI / 2; h1.scale.set(1, 0.5, 1);
    const h2 = A.mesh(headG, vM, -3.5, 1.75, 0, vg); h2.rotation.z = Math.PI / 2; h2.scale.set(1, 0.5, 1);
    [-2.4, 2.4].forEach((x) => { box(0.3, 1.0, 1.9, mat('dark'), x, 0.5, 0, vg); box(0.5, 0.05, 2.2, mat('dark'), x, 0.025, 0, vg); });
    const noz = (x, y, z, r, len, rx = 0, rz = 0) => { const n = cyl(r, r, len, mat('steel'), x, y, z, vg, 20); n.rotation.set(rx, 0, rz); const f = cyl(r * 1.7, r * 1.7, 0.05, mat('steel'), x + (rz ? Math.sign(-rz) * len / 2 * 0 : 0), y, z, vg, 24); f.rotation.set(rx, 0, rz); return [n, f]; };
    W.pv.manway = cyl(0.3, 0.3, 0.35, mat('steel'), 0.8, 2.95, 0, vg, 24); cyl(0.42, 0.42, 0.06, mat('steel'), 0.8, 3.14, 0, vg, 24);
    W.pv.inlet = cyl(0.09, 0.09, 0.5, mat('steel'), -2.2, 3.0, 0, vg, 16); W.pv.inletFlange = cyl(0.16, 0.16, 0.05, mat('steel'), -2.2, 3.25, 0, vg, 20);
    W.pv.psvNozzle = cyl(0.06, 0.06, 0.4, mat('steel'), 2.4, 2.95, 0, vg, 16);
    W.pv.psv = group(2.4, 3.2, 0, vg); cyl(0.07, 0.07, 0.25, mat('red'), 0, 0.1, 0, W.pv.psv); cyl(0.04, 0.05, 0.35, mat('red'), 0, 0.38, 0, W.pv.psv); box(0.14, 0.12, 0.12, mat('red'), 0.12, 0.08, 0, W.pv.psv);
    W.pv.gaugeNoz = cyl(0.03, 0.03, 0.4, mat('steel'), -1.0, 1.75, 1.25, vg, 12); W.pv.gaugeNoz.rotation.x = Math.PI / 2;
    W.pv.gauge = group(-1.0, 1.75, 1.47, vg); { const d = cyl(0.12, 0.12, 0.05, mat('black'), 0, 0, 0, W.pv.gauge, 24); d.rotation.x = Math.PI / 2; }
    W.pv.drain = cyl(0.04, 0.04, 0.5, mat('steel'), 0.5, 0.45, 0, vg, 12);
    W.pv.plate = box(0.32, 0.22, 0.01, mat('steel'), 2.4, 0.75, 0.96, vg);
    W.pv.earth = box(0.03, 0.03, 0.6, mat('copper'), -2.4, 0.08, 1.2, vg);
    noz(-3.0, 1.75, -1.1, 0.07, 0.4, Math.PI / 2, 0);
    // visible weld seams: circumferential, head-to-shell and one longitudinal seam
    const seamM = mat('seam', { color: 0x8c9196, metalness: 0.65, roughness: 0.55 });
    const seam = (parent, x, r, y = 1.75) => { const s = A.mesh(new T.TorusGeometry(r + 0.004, 0.011, 6, 64), seamM, x, y, 0, parent); s.rotation.y = Math.PI / 2; s.castShadow = false; return s; };
    [-3.45, -1.2, 1.2, 3.45].forEach((x) => seam(vg, x, 1.1));
    { const ls = box(2.3, 0.01, 0.022, seamM, -2.3, 2.857, 0, vg); ls.castShadow = false; }
    W.pv.g = vg; W.pv.shell = shell; W.pv.heads = [h1, h2];
    // separator V-201 (outdoor, wall 20 mm): circumferential weld C2 at its centre is the outdoor UT job
    W.sep = { R: 1.0, y: 1.45, weldX: 0 };
    { const g = group(-5.5, 0, 7.6, sc); const shM = mat('sep', { color: 0xc7ccd1, metalness: 0.8, roughness: 0.28 });
      const sh = cyl(1.0, 1.0, 6, shM, 0, 1.45, 0, g, 48); sh.rotation.z = Math.PI / 2;
      const hg = new T.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const a = A.mesh(hg, shM, 3, 1.45, 0, g); a.rotation.z = -Math.PI / 2; a.scale.set(1, 0.5, 1); const b = A.mesh(hg, shM, -3, 1.45, 0, g); b.rotation.z = Math.PI / 2; b.scale.set(1, 0.5, 1);
      [-2, 2].forEach((x) => { box(0.3, 0.75, 1.7, mat('dark'), x, 0.375, 0, g); });
      [-2.97, 0, 2.97].forEach((x) => seam(g, x, 1.0, 1.45));
      const cap = A.mesh(new T.TorusGeometry(1.006, 0.014, 6, 80), mat('seamc', { color: 0x7e8388, metalness: 0.55, roughness: 0.6 }), 0, 1.45, 0, g); cap.rotation.y = Math.PI / 2; cap.castShadow = false;
      const n1 = cyl(0.12, 0.12, 0.5, mat('steel'), 1.6, 2.6, 0, g, 16); void n1; cyl(0.2, 0.2, 0.05, mat('steel'), 1.6, 2.85, 0, g, 20);
      const n2 = cyl(0.1, 0.1, 0.45, mat('steel'), -1.6, 1.45, 1.15, g, 16); n2.rotation.x = Math.PI / 2;
      const tag = A.label('V-201', 0.5, 0.18, { bg: '#f2b705', size: 120 }); tag.position.set(-2.0, 0.62, 0.86); g.add(tag);
      W.sep.g = g; W.sep.shell = sh; W.sep.cap = cap; A.solid(g); A.surface(sh); }
    A.solid(vg); A.surface(shell);
    // platform with stairs along the vessel side (z = 10.6..12.2, top 2.3 m)
    const grate = mat('grate', { color: 0x5a636b, metalness: 0.6, roughness: 0.5 });
    const plat = box(6, 0.08, 1.4, grate, -22, 2.3, 11.0, sc); A.solid(plat); A.surface(plat);
    [-25, -19].forEach((x) => [10.35, 11.65].forEach((z) => box(0.08, 2.3, 0.08, mat('yellow'), x, 1.15, z, sc)));
    box(6, 0.05, 0.05, mat('yellow'), -22, 3.35, 11.68, sc); box(6, 0.05, 0.05, mat('yellow'), -22, 2.85, 11.68, sc);
    for (let i = 0; i < 13; i++) { const y = 0.18 * (i + 1); const st = box(1.0, 0.06, 0.3, grate, -18.5, y, 15.4 - i * 0.28, sc); A.solidBox(-19.0, -18.0, 15.4 - i * 0.28 - 0.15, 15.4 - i * 0.28 + 0.15, 0, y); void st; }
    box(1.0, 0.08, 0.6, grate, -18.5, 2.3, 11.6, sc); A.solidBox(-19.0, -18.0, 10.4, 11.9, 0, 2.34);
    box(0.05, 0.05, 4.2, mat('yellow'), -19.02, 2.0, 13.6, sc).rotation.x = -0.56; box(0.05, 0.05, 4.2, mat('yellow'), -17.98, 2.0, 13.6, sc).rotation.x = -0.56;
    W.pv.platform = plat;
    W.pv.ppe = ppeRack(-30.6, 4, Math.PI / 2);
    W.pv.docTable = table(-28, 17, 1.4, 0.7, 0.85);
    // fire-tube boiler
    W.boiler = {};
    const bg = group(-10, 0, 15, sc);
    [-1.2, 1.2].forEach((x) => { const s = A.mesh(new T.TorusGeometry(1.055, 0.011, 6, 64), mat('seam'), x, 1.45, 0, bg); s.rotation.y = Math.PI / 2; s.castShadow = false; });
    const bsh = cyl(1.05, 1.05, 5,mat('boiler', { color: 0x8c949c, metalness: 0.45, roughness: 0.55 }), 0, 1.45, 0, bg, 40); bsh.rotation.z = Math.PI / 2;
    const front = cyl(1.06, 1.06, 0.08, mat('dark'), -2.5, 1.45, 0, bg, 40); front.rotation.z = Math.PI / 2;
    const back = cyl(1.06, 1.06, 0.08, mat('dark'), 2.5, 1.45, 0, bg, 40); back.rotation.z = Math.PI / 2;
    const burner = group(-2.8, 1.25, 0, bg); { const b1 = cyl(0.25, 0.3, 0.5, mat('red'), 0, 0, 0, burner); b1.rotation.z = Math.PI / 2; box(0.4, 0.4, 0.5, mat('red'), -0.35, 0.1, 0, burner); }
    W.boiler.glass = group(-2.6, 1.9, 0.62, bg); box(0.04, 0.4, 0.04, mat('steel'), 0, 0, 0, W.boiler.glass); W.boiler.glassTube = box(0.03, 0.32, 0.03, mat('glass'), 0.04, 0, 0, W.boiler.glass); W.boiler.water = box(0.026, 0.16, 0.026, mat('water', { color: 0x3a7bd5, transparent: true, opacity: 0.8 }), 0.04, -0.06, 0, W.boiler.glass);
    W.boiler.gauge = group(-2.6, 2.25, -0.4, bg); { const d = cyl(0.11, 0.11, 0.05, mat('black'), 0, 0, 0, W.boiler.gauge, 24); d.rotation.z = Math.PI / 2; }
    W.boiler.sv = [group(0.8, 2.5, 0.25, bg), group(1.3, 2.5, -0.25, bg)]; W.boiler.sv.forEach((g) => { cyl(0.06, 0.06, 0.3, mat('steel'), 0, 0, 0, g); cyl(0.05, 0.06, 0.32, mat('red'), 0, 0.28, 0, g); box(0.3, 0.02, 0.02, mat('steel'), 0.12, 0.4, 0, g); });
    W.boiler.steam = cyl(0.1, 0.1, 0.5, mat('steel'), -0.5, 2.7, 0, bg); W.boiler.steamValve = group(-0.5, 3.0, 0, bg); { const vw = A.mesh(new T.TorusGeometry(0.12, 0.015, 8, 20), mat('red'), 0, 0.12, 0, W.boiler.steamValve); vw.rotation.x = Math.PI / 2; box(0.2, 0.15, 0.15, mat('dark'), 0, 0, 0, W.boiler.steamValve); }
    W.boiler.chimney = cyl(0.25, 0.25, 6, mat('dark'), 2.3, 4.5, 0, bg);
    W.boiler.plate = box(0.3, 0.2, 0.01, mat('steel'), -2.55, 0.9, 0.7, bg); W.boiler.plate.rotation.y = -Math.PI / 2;
    [-1.6, 1.6].forEach((x) => box(0.3, 0.6, 1.8, mat('dark'), x, 0.3, 0, bg));
    W.boiler.g = bg; W.boiler.shell = bsh; W.boiler.front = front; A.solid(bg); A.surface(bsh);
    W.boiler.pump = group(-4.2, 0, 16.5, sc); box(0.6, 0.4, 0.4, mat('blue'), 0, 0.3, 0, W.boiler.pump); A.solid(W.boiler.pump);
    // piping run with flanges, valves, supports and an insulated section (z = 3.6, axis height 0.95 m)
    W.pipe = { y: 0.95, z: 3.6, r: 0.11, flanges: [], valves: [], supports: [] };
    const pipeM = mat('pipe', { color: 0x7f8b6a, metalness: 0.45, roughness: 0.55 });
    const pr = cyl(0.11, 0.11, 26, pipeM, -17, 0.95, 3.6, sc, 24); pr.rotation.z = Math.PI / 2; W.pipe.mesh = pr; A.surface(pr);
    A.solidBox(-30, -4, 3.45, 3.75, 0, 1.08);
    for (let x = -29; x <= -5; x += 3) { const s = box(0.15, 0.84, 0.5, mat('dark'), x, 0.42, 3.6, sc); W.pipe.supports.push(s); }
    [-24, -16].forEach((x) => { const f = group(x, 0.95, 3.6, sc); const a = cyl(0.21, 0.21, 0.05, mat('steel'), -0.03, 0, 0, f, 24); a.rotation.z = Math.PI / 2; const b = cyl(0.21, 0.21, 0.05, mat('steel'), 0.03, 0, 0, f, 24); b.rotation.z = Math.PI / 2; W.pipe.flanges.push(f); f.userData.bolts = []; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; const bo = cyl(0.012, 0.012, 0.16, mat('dark'), 0, Math.cos(an) * 0.17, Math.sin(an) * 0.17, f, 8); bo.rotation.z = Math.PI / 2; f.userData.bolts.push(bo); } });
    const valve = (x, kind) => { const v = group(x, 0.95, 3.6, sc); const body = A.sph(0.2, mat('vbody', { color: 0x3d4f63, metalness: 0.5, roughness: 0.5 }), 0, 0, 0, v); body.scale.set(1.2, 1, 1); cyl(0.05, 0.05, 0.4, mat('steel'), 0, 0.3, 0, v); const hw = A.mesh(new T.TorusGeometry(0.15, 0.015, 8, 24), mat(kind === 'gate' ? 'red' : 'yellow'), 0, 0.52, 0, v); hw.rotation.x = Math.PI / 2; v.userData.gland = cyl(0.07, 0.07, 0.06, mat('steel'), 0, 0.16, 0, v); W.pipe.valves.push(v); return v; };
    valve(-20, 'gate'); valve(-11.5, 'globe');
    const ins = cyl(0.19, 0.19, 4, mat('clad', { color: 0xd8dde2, metalness: 0.7, roughness: 0.3 }), -8, 0.95, 3.6, sc, 24); ins.rotation.z = Math.PI / 2; W.pipe.clad = ins; A.surface(ins);
    W.pipe.ppe = W.pv.ppe;

    /* ---------------- lifting bay ---------------- */
    W.lift = {};
    const crM = mat('crane', { color: 0xf2b705, metalness: 0.4, roughness: 0.5 });
    [3.2, 20.8].forEach((x) => { [2.5, 11, 19.5].forEach((z) => { const c = box(0.35, 6.6, 0.35, beam, x, 3.3, z, sc); A.solid(c); }); box(0.35, 0.5, 18, beam, x, 6.8, 11, sc); });
    W.lift.bridge = group(12, 7.15, 11, sc); box(17.6, 0.7, 0.45, crM, 0, 0, -0.5, W.lift.bridge); box(17.6, 0.7, 0.45, crM, 0, 0, 0.5, W.lift.bridge);
    box(0.6, 0.4, 2.0, crM, -8.8, 0.1, 0, W.lift.bridge); box(0.6, 0.4, 2.0, crM, 8.8, 0.1, 0, W.lift.bridge);
    const swl = A.label('SWL 5 t', 2.4, 0.6, { bg: '#f2b705', fg: '#111', size: 120 }); swl.position.set(0, -0.0, 0.73); W.lift.bridge.add(swl); const swl2 = swl.clone(); swl2.rotation.y = Math.PI; swl2.position.z = -0.73; W.lift.bridge.add(swl2);
    W.lift.trolley = group(1.0, 0.55, 0, W.lift.bridge); box(1.4, 0.4, 1.4, mat('dark'), 0, 0, 0, W.lift.trolley); const drum = cyl(0.25, 0.25, 1.0, mat('steel'), 0, -0.35, 0, W.lift.trolley); drum.rotation.x = Math.PI / 2; box(0.5, 0.4, 0.4, mat('blue'), 0.6, -0.3, 0.6, W.lift.trolley);
    // hook block hanging low enough to inspect (hook tip ~1.15 m)
    W.lift.hookX = 13; W.lift.hookZ = 11;
    W.lift.rope = [cyl(0.009, 0.009, 4.9, mat('rope', { color: 0x6c6c66, metalness: 0.8, roughness: 0.45 }), 12.9, 4.55, 11, sc, 8), cyl(0.009, 0.009, 4.9, mat('rope'), 13.1, 4.55, 11, sc, 8)];
    W.lift.block = group(13, 1.9, 11, sc); box(0.36, 0.3, 0.16, crM, 0, 0.1, 0, W.lift.block); const sheave = cyl(0.13, 0.13, 0.08, mat('dark'), 0, 0.15, 0, W.lift.block); sheave.rotation.x = Math.PI / 2;
    W.lift.hook = group(0, -0.15, 0, W.lift.block);
    cyl(0.03, 0.03, 0.15, mat('steel'), 0, 0, 0, W.lift.hook);
    W.lift.hookBody = A.mesh(new T.TorusGeometry(0.1, 0.03, 10, 28, Math.PI * 1.45), mat('hook', { color: 0x30343a, metalness: 0.6, roughness: 0.45 }), 0.0, -0.2, 0, W.lift.hook); W.lift.hookBody.rotation.z = Math.PI * 0.2;
    W.lift.latch = box(0.012, 0.13, 0.02, mat('steel'), 0.075, -0.13, 0, W.lift.hook); W.lift.latch.rotation.z = -0.45;
    W.lift.pendant = group(13.8, 1.25, 11.6, sc); box(0.12, 0.32, 0.08, crM, 0, 0, 0, W.lift.pendant); cyl(0.006, 0.006, 5.6, mat('black'), 0, 2.95, 0, W.lift.pendant, 6);
    W.lift.limit = box(0.12, 0.12, 0.12, mat('dark'), 1.0, 0.1, 0.55, W.lift.bridge);
    W.lift.ppe = ppeRack(2.6, 5.5, Math.PI / 2);
    W.lift.docTable = table(5, 19.5, 1.4, 0.7, 0.85);
    // chain hoist on a monorail
    const mono = box(6, 0.25, 0.15, beam, 8, 4.0, 16.5, sc); void mono; [5.2, 10.8].forEach((x) => { const c = box(0.2, 4, 0.2, beam, x, 2, 16.5, sc); A.solid(c); });
    W.lift.ch = group(7.5, 3.6, 16.5, sc); box(0.3, 0.35, 0.22, mat('red'), 0, 0, 0, W.lift.ch);
    W.lift.chainLinks = [];
    for (let i = 0; i < 22; i++) { const l = A.mesh(new T.TorusGeometry(0.014, 0.0045, 6, 12), mat('chain', { color: 0x4a4d52, metalness: 0.8, roughness: 0.4 }), 0, 3.38 - i * 0.034, 16.5, sc); l.position.x = 7.5; l.rotation.y = (i % 2) * Math.PI / 2; l.scale.y = 1.5; W.lift.chainLinks.push(l); }
    W.lift.chHook = group(7.5, 2.55, 16.5, sc); A.mesh(new T.TorusGeometry(0.06, 0.018, 8, 20, Math.PI * 1.45), mat('hook'), 0, -0.08, 0, W.lift.chHook).rotation.z = Math.PI * 0.2; W.lift.chLatch = box(0.008, 0.08, 0.012, mat('steel'), 0.045, -0.04, 0, W.lift.chHook); W.lift.chLatch.rotation.z = -0.45;
    W.lift.handChain = []; for (let i = 0; i < 30; i++) { const l = A.mesh(new T.TorusGeometry(0.009, 0.003, 6, 10), mat('chain'), 7.75, 3.4 - i * 0.07, 16.5, sc); W.lift.handChain.push(l); }
    // accessories rack and bins
    W.lift.accTable = table(17, 18.5, 2.6, 1.0, 0.9);
    W.lift.binRed = group(20.6, 0, 15.2, sc); box(0.9, 0.6, 0.7, mat('red'), 0, 0.3, 0, W.lift.binRed); W.lift.binRed.add(Object.assign(A.label(L('QUARANTINE', 'QUARANTAINE'), 0.8, 0.18, { bg: '#c0392b', fg: '#fff', size: 70 }), {})); W.lift.binRed.children[1].position.set(0, 0.45, 0.36); A.solid(W.lift.binRed);
    W.lift.binGreen = group(20.6, 0, 13.6, sc); box(0.9, 0.6, 0.7, mat('green'), 0, 0.3, 0, W.lift.binGreen); W.lift.binGreen.add(A.label(L('FIT FOR USE', 'APTE'), 0.8, 0.18, { bg: '#2f8f4f', fg: '#fff', size: 70 })); W.lift.binGreen.children[1].position.set(0, 0.45, 0.36); A.solid(W.lift.binGreen);

    /* ---------------- electrical room ---------------- */
    W.el = {};
    wall(24, 24.25, -1.5, 8.0, 3.2); wall(24, 24.25, 10.0, 22, 3.2); wall(24, 32, -1.75, -1.5, 3.2);
    { const s = A.label(L('ELECTRICAL ROOM · TRAINING BOARD', 'LOCAL ÉLECTRIQUE · TABLEAU DE FORMATION'), 2.6, 0.5, { bg: '#0f3b66', fg: '#fff', size: 52 }); s.position.set(23.97, 2.6, 9); s.rotation.y = -Math.PI / 2; sc.add(s); }
    const panelM = mat('panel', { color: 0xc9ccd0, metalness: 0.4, roughness: 0.5 });
    W.el.main = group(31.5, 0, 7, sc); box(0.45, 2.0, 2.4, panelM, 0, 1.1, 0, W.el.main); box(0.45, 0.1, 2.4, mat('dark'), 0, 0.05, 0, W.el.main); A.solid(W.el.main);
    W.el.mainDoor = group(-0.24, 0, -1.2, W.el.main); box(0.03, 1.9, 2.36, panelM, 0, 1.1, 1.18, W.el.mainDoor);
    W.el.mainInside = group(-0.2, 0, 0, W.el.main);
    W.el.sub = group(31.6, 0, 15, sc); box(0.25, 0.9, 0.7, panelM, 0, 1.45, 0, W.el.sub); A.solid(W.el.sub);
    W.el.trayY = 2.6; box(0.3, 0.05, 19, mat('steel'), 31.6, 2.6, 11, sc).castShadow = false;
    W.el.pit = group(27.5, 0, 18.5, sc); box(0.7, 0.04, 0.7, mat('dark'), 0, 0.02, 0, W.el.pit);
    W.el.ppe = ppeRack(24.6, 3.2, Math.PI / 2);
    W.el.docTable = table(26.5, 12, 1.4, 0.7, 0.85);
    W.el.hum = [31, 1.5, 7];
    W.el.inside = (p) => p.x > 24.25;
    // performance: small parts do not cast shadows (their shadow is a few pixels, its cost is a full draw)
    sc.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.geometry) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.getWorldScale(new T.Vector3()); if (o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < 0.35) o.castShadow = false; });
  });
}());
