/* CYCLOPS first-person simulator — surface methods: PT (penetrant), MT (magnetic particles), VT (visual).
   PT and MT work on a "paintable" weld plate: every spray, wipe and coat changes a grid of layers on the steel
   (contamination, solvent, penetrant, developer, contrast paint, ink, particles), shown live on the 3D surface.
   Indications form only when the physics of the method allows it: penetrant must enter and stay in the flaw
   (dwell, no over-removal, thin developer); particles gather only where the yoke field crosses the flaw.
   VT uses gauges, a light meter, a ruler, a magnifier and a flashlight on a butt weld and a fillet weld.
   Training simulation: the job-sheet limits are exercise values, not code requirements. */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  const GX = 160, GY = 120;
  const band = (v) => Math.abs(v - 0.5) <= 0.125; // weld + about 25 mm each side

  /* ---------------- paintable plate (0.4 × 0.3 m, weld along x) ---------------- */
  function paintPlate(A, pos, rotY, fluo) {
    const TH = A.THREE;
    const g = A.group(pos[0], pos[1], pos[2]); g.rotation.y = rotY || 0;
    A.box(0.4, 0.012, 0.3, A.mat('plt', { color: 0x6f757b, metalness: 0.7, roughness: 0.5 }), 0, 0.006, 0, g);
    const geo = new TH.PlaneGeometry(0.4, 0.3, 40, 60); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (Math.abs(yy) < 0.0125) p.setZ(i, 0.0025 * Math.cos(Math.PI * yy / 0.025)); }
    geo.computeVertexNormals(); geo.rotateX(-Math.PI / 2);
    const base = document.createElement('canvas'); base.width = 640; base.height = 480; const bg = base.getContext('2d');
    bg.fillStyle = '#8d939a'; bg.fillRect(0, 0, 640, 480);
    for (let i = 0; i < 5000; i++) { const s = 110 + Math.random() * 60; bg.fillStyle = `rgba(${s},${s + 4},${s + 8},0.25)`; bg.fillRect(Math.random() * 640, Math.random() * 480, 2, 1); }
    for (let x = 0; x < 640; x += 5) { bg.strokeStyle = 'rgba(70,72,78,.55)'; bg.beginPath(); bg.ellipse(x, 240, 4, 19, 0, 0, Math.PI * 2); bg.stroke(); }
    bg.fillStyle = 'rgba(60,50,45,.25)'; bg.fillRect(0, 214, 640, 4); bg.fillRect(0, 262, 640, 4);
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480; const cg = cv.getContext('2d');
    const ev = document.createElement('canvas'); ev.width = 640; ev.height = 480; const eg = ev.getContext('2d');
    const small = document.createElement('canvas'); small.width = GX; small.height = GY; const sg = small.getContext('2d');
    const esmall = document.createElement('canvas'); esmall.width = GX; esmall.height = GY; const esg = esmall.getContext('2d');
    const tex = new TH.CanvasTexture(cv); tex.colorSpace = TH.SRGBColorSpace; tex.anisotropy = 4;
    const etex = new TH.CanvasTexture(ev); etex.colorSpace = TH.SRGBColorSpace;
    // the painted layer sits just above the steel and wins the depth test, so cleaning, penetrant, developer and particles always show
    const mt = new TH.MeshStandardMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0, metalness: 0.45, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const top = A.mesh(geo, mt, 0, 0.0124, 0, g);
    A.add(g);
    const N = GX * GY; const L = { dirt: new Float32Array(N), wet: new Float32Array(N), pen: new Float32Array(N), dev: new Float32Array(N), paint: new Float32Array(N), ink: new Float32Array(N), inkT: new Float32Array(N), wipe: new Float32Array(N), cov: new Uint8Array(N) };
    const P = { g, top, L, fluo: !!fluo, flaws: [], dirty: true, tex, etex, mt, glow: 0, mode: 'pt' };
    P.idx = (u, v) => { const i = Math.max(0, Math.min(GX - 1, Math.floor(u * GX))), j = Math.max(0, Math.min(GY - 1, Math.floor(v * GY))); return j * GX + i; };
    P.disc = (uv, rx, fn) => { const ci = uv.x * GX, cj = uv.y * GY; const ry = rx * GY / GX * (0.4 / 0.3); for (let j = Math.floor(cj - ry); j <= cj + ry; j++) for (let i = Math.floor(ci - rx); i <= ci + rx; i++) { if (i < 0 || j < 0 || i >= GX || j >= GY) continue; const d = Math.hypot((i - ci) / rx, (j - cj) / ry); if (d <= 1) fn(j * GX + i, 1 - d * d, i / GX, j / GY); } P.dirty = true; };
    P.uvToWorld = (u, v) => { const w = new TH.Vector3((u - 0.5) * 0.4, 0.0145, (0.5 - v) * 0.3); return g.localToWorld(w); };
    P.bandAvg = (arr, thr) => { let n = 0, k = 0; for (let j = 0; j < GY; j++) { if (!band(j / GY)) continue; for (let i = 4; i < GX - 4; i++) { n++; if (thr == null ? false : arr[j * GX + i] >= thr) k++; } } return k / n; };
    P.bandMean = (arr) => { let n = 0, s = 0; for (let j = 0; j < GY; j++) { if (!band(j / GY)) continue; for (let i = 4; i < GX - 4; i++) { n++; s += arr[j * GX + i]; } } return s / n; };
    P.compose = () => {
      if (!P.dirty) return; P.dirty = false;
      const im = sg.createImageData(GX, GY), em = esg.createImageData(GX, GY); const d = im.data, e = em.data;
      const over = (o, r, gg, b, a) => { if (a <= 0) return; a = Math.min(1, a); const ia = d[o + 3] / 255; const na = a + ia * (1 - a); d[o] = (r * a + d[o] * ia * (1 - a)) / na; d[o + 1] = (gg * a + d[o + 1] * ia * (1 - a)) / na; d[o + 2] = (b * a + d[o + 2] * ia * (1 - a)) / na; d[o + 3] = na * 255; };
      const glow = (o, r, gg, b, a) => { e[o] = Math.min(255, e[o] + r * a); e[o + 1] = Math.min(255, e[o + 1] + gg * a); e[o + 2] = Math.min(255, e[o + 2] + b * a); e[o + 3] = 255; };
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
        const c = j * GX + i, o = ((GY - 1 - j) * GX + i) * 4; e[o + 3] = 255;
        over(o, 88, 66, 38, L.dirt[c] * 0.85);
        over(o, 60, 62, 66, L.wet[c] * 0.25);
        if (P.mode === 'pt') { if (P.fluo) { over(o, 205, 214, 90, Math.min(1, L.pen[c]) * 0.45); glow(o, 70, 255, 70, Math.min(1, L.pen[c]) * 0.35); } else over(o, 190, 16, 26, Math.min(1, L.pen[c]) * 0.9); over(o, 246, 246, 240, Math.min(1, L.dev[c] * 1.1) * 0.93); }
        else { over(o, 244, 244, 238, Math.min(1, L.paint[c]) * 0.95); if (P.fluo) { over(o, 150, 120, 90, Math.min(1, L.ink[c]) * 0.25); glow(o, 40, 160, 40, Math.min(1, L.ink[c]) * 0.12); } else over(o, 40, 40, 44, Math.min(1, L.ink[c]) * 0.22); }
      }
      // indications
      for (const f of P.flaws) {
        const b = f.show || 0; if (b <= 0.02) continue;
        const rad = P.mode === 'pt' ? 1 + 2.6 * b : (f.sub ? 2.4 : 0.9);
        for (const [u, v] of f.cells) {
          const ci = u * GX, cj = v * GY;
          for (let j = Math.floor(cj - rad - 1); j <= cj + rad + 1; j++) for (let i = Math.floor(ci - rad - 1); i <= ci + rad + 1; i++) {
            if (i < 0 || j < 0 || i >= GX || j >= GY) continue; const dd = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / rad; if (dd > 1) continue;
            const a = b * (1 - dd * dd) * (f.sub ? 0.55 : 1); const o = ((GY - 1 - j) * GX + i) * 4;
            if (P.mode === 'pt') { if (P.fluo) { over(o, 215, 235, 110, a * 0.6); glow(o, 90, 255, 90, a * 1.4); } else over(o, 200, 10, 20, a); }
            else { if (P.fluo) { over(o, 150, 160, 90, a * 0.5); glow(o, 80, 255, 80, a * 1.6); } else over(o, 15, 15, 18, a); }
          }
        }
      }
      sg.putImageData(im, 0, 0); esg.putImageData(em, 0, 0);
      cg.drawImage(base, 0, 0); cg.imageSmoothingEnabled = true; cg.drawImage(small, 0, 0, 640, 480);
      eg.fillStyle = '#000'; eg.fillRect(0, 0, 640, 480); eg.imageSmoothingEnabled = true; eg.drawImage(esmall, 0, 0, 640, 480);
      tex.needsUpdate = true; etex.needsUpdate = true;
    };
    // a flaw is a polyline in uv; cells are sampled every half cell
    P.addFlaw = (f) => {
      f.cells = []; for (let k = 1; k < f.pts.length; k++) { const [u0, v0] = f.pts[k - 1], [u1, v1] = f.pts[k]; const n = Math.max(1, Math.ceil(Math.hypot((u1 - u0) * GX, (v1 - v0) * GY) * 2)); for (let s = 0; s <= n; s++) f.cells.push([u0 + (u1 - u0) * s / n, v0 + (v1 - v0) * s / n]); }
      if (f.pts.length === 1) f.cells.push(f.pts[0]);
      f.idx = [...new Set(f.cells.map(([u, v]) => P.idx(u, v)))];
      f.pin = 0; f.show = 0; f.acc = 0; f.world = f.cells.map(([u, v]) => P.uvToWorld(u, v));
      P.flaws.push(f); return f;
    };
    // a spot on the bench just in front of the plate, at the same height as the clicked point along the weld
    P.beside = (p) => { const l = g.worldToLocal(p.clone()); const me = window.CYFPS._.S.p; const side = me ? Math.sign(g.worldToLocal(me.clone()).z) || 1 : 1; const out = g.localToWorld(new TH.Vector3(Math.max(-0.17, Math.min(0.17, l.x)), 0, 0.24 * side)); out.y = g.position.y; return out; }; // on the side facing the inspector
    P.flawAvg = (f, arr) => f.idx.reduce((s, c) => s + arr[c], 0) / f.idx.length;
    A.frame(() => P.compose());
    return P;
  }
  // Defect sets drawn on the plate (uv). len in mm. 0.0025 uv-v ≈ 0.75 mm.
  function makeFlaws(kinds, rnd = Math.random, mtMode) {
    const out = []; let u = 0.15 + rnd() * 0.1;
    for (const k of kinds) {
      const len = k === 'pore' ? 0 : k === 'sub' ? 30 : 12 + Math.round(rnd() * 18);
      const du = len / 400;
      if (k === 'crackL') out.push({ k, type: 'crack', len, pts: [[u, 0.5 + 0.006], [u + du * 0.35, 0.5 - 0.004], [u + du * 0.7, 0.5 + 0.005], [u + du, 0.5 - 0.003]], label: ['Longitudinal crack in the weld', 'Fissure longitudinale dans la soudure'], dir: 0 });
      else if (k === 'crackT') { const l2 = 8 + Math.round(rnd() * 6); const dv = l2 / 300; out.push({ k, type: 'crack', len: l2, pts: [[u, 0.5 - dv / 2], [u + 0.004, 0.5], [u - 0.002, 0.5 + dv / 2]], label: ['Transverse crack', 'Fissure transversale'], dir: 90 }); }
      else if (k === 'toe') out.push({ k, type: 'lof', len, pts: [[u, 0.5 + 0.043], [u + du, 0.5 + 0.043]], label: ['Lack of fusion / crack at the weld toe', 'Manque de fusion / fissure au pied de soudure'], dir: 0 });
      else if (k === 'pore') { [0, 0.02, 0.05].forEach((d, i) => out.push({ k: 'pore' + i, type: 'pore', len: 1.5, pts: [[u + d, 0.5 + (i - 1) * 0.012]], label: ['Rounded indication (pore)', 'Indication arrondie (pore)'], dir: -1, pore: true })); }
      else if (k === 'sub') out.push({ k, type: 'sub', len, sub: true, pts: [[u, 0.5 + 0.02], [u + du, 0.5 + 0.02]], label: ['Near-surface lack of fusion (about 1.5 mm deep)', 'Manque de fusion sous la surface (≈ 1,5 mm)'], dir: 0 });
      u += Math.max(du, 0.06) + 0.08 + rnd() * 0.05;
    }
    void mtMode; return out;
  }
  const pick = (opt, all, rnd = Math.random) => (opt && opt !== 'random' ? [opt] : all.slice().sort(() => rnd() - 0.5).slice(0, 2));

  /* ---------------- shared props ---------------- */
  function spray(A, id, name, color, capColor, at, info, onSpray) {
    const g = A.group(); const TH = A.THREE; const canM = A.mat('can' + id, { color, roughness: 0.3, metalness: 0.35 });
    if (A.gfx) {
      // aerosol can: lathe-turned body with rolled rims, domed steel top, valve cup and coloured actuator, wrapped printed label
      A.mesh(A.gfx.lathe(TH, [[0, 0.002], [0.025, 0], [0.0295, 0.004], [0.0302, 0.012], [0.0302, 0.148], [0.0295, 0.153], [0.0302, 0.157], [0.0285, 0.163]], 36), canM, 0, 0, 0, g);
      A.mesh(A.gfx.lathe(TH, [[0.0285, 0.163], [0.024, 0.171], [0.016, 0.177], [0.0135, 0.179], [0.0135, 0.183], [0.0105, 0.185], [0, 0.185]], 36), A.mat('steel'), 0, 0, 0, g);
      A.box(0.016, 0.011, 0.016, A.mat('cap' + capColor, { color: capColor, roughness: 0.45 }), 0, 0.191, 0, g); A.cyl(0.0022, 0.0022, 0.008, A.mat('black'), 0, 0.193, 0.009, g, 8).rotation.x = Math.PI / 2;
      const lt = A.canvasTex((c, W, H) => {
        const hex = '#' + color.toString(16).padStart(6, '0'); c.fillStyle = '#f7f7f4'; c.fillRect(0, 0, W, H); c.fillStyle = hex; c.fillRect(0, 0, W, H * 0.16); c.fillRect(0, H * 0.84, W, H * 0.16);
        c.fillStyle = '#1b2430'; c.textAlign = 'center'; c.font = 'bold 30px system-ui, sans-serif'; const words = String(A.T2(name)).split(' '); let line = '', y = H * 0.36; const lines = [];
        words.forEach((w) => { if ((line + ' ' + w).trim().length > 16) { lines.push(line.trim()); line = w; } else line += ' ' + w; }); lines.push(line.trim());
        lines.slice(0, 3).forEach((l2, i) => c.fillText(l2, W / 2, y + i * 34)); c.font = '600 18px system-ui, sans-serif'; c.fillStyle = '#5a6672'; c.fillText('CYCLOPS NDT · 400 ml', W / 2, H * 0.76);
        c.save(); c.translate(W * 0.88, H * 0.5); c.rotate(Math.PI / 4); c.strokeStyle = '#c0392b'; c.lineWidth = 5; c.strokeRect(-18, -18, 36, 36); c.restore(); c.fillStyle = '#c0392b'; c.font = 'bold 26px sans-serif'; c.fillText('!', W * 0.88, H * 0.5 + 9);
      }, 512, 256);
      const lb = A.mesh(new TH.CylinderGeometry(0.0305, 0.0305, 0.1, 36, 1, true), new TH.MeshStandardMaterial({ map: lt, roughness: 0.35, metalness: 0.1 }), 0, 0.085, 0, g); lb.rotation.y = Math.PI;
    } else {
      A.cyl(0.03, 0.03, 0.19, canM, 0, 0.095, 0, g); A.cyl(0.031, 0.031, 0.05, A.mat('cap' + capColor, { color: capColor, roughness: 0.5 }), 0, 0.165, 0, g); A.cyl(0.006, 0.006, 0.015, A.mat('black'), 0, 0.2, 0.01, g);
      const lb = A.label(A.T2(name), 0.055, 0.1, { size: 46, bg: '#ffffff' }); lb.position.set(0, 0.09, 0.0305); g.add(lb);
    }    const it = A.item({ id, name, obj: g, at, grip: { p: [0, -0.09, -0.03], r: [0.25, 0, 0] }, hold: true, info,
      usePrompt: () => A.L('hold to spray', 'maintenir pour pulvériser'),
      use: (A2, f, phase, dt) => { if (phase === 'down') A2.sound('spray'); if (phase === 'hold' || phase === 'down') onSpray(A2, f, dt || 0.016, phase); } });
    return it;
  }
  function rag(A, at, P, st, opts = {}) {
    const g = A.group(); A.box(0.13, 0.012, 0.11, A.mat('rag', { color: 0xf2f2ee, roughness: 1 }), 0, 0.006, 0, g);
    const it = A.item({ id: 'rag', name: ['Lint-free cloth', 'Chiffon non pelucheux'], obj: g, at, grip: { p: [0, -0.02, -0.03], r: [0.4, 0, 0] }, hold: true, info: ['Dry: first wipe of the excess. Lightly moistened with cleaner: final wipe. Never flood the surface.', 'Sec : premier essuyage de l’excès. Légèrement humecté de nettoyant : essuyage final. Ne jamais inonder la surface.'],
      usePrompt: () => { const base = it.damp > 0 ? A.L('hold to wipe (damp cloth)', 'maintenir pour essuyer (chiffon humide)') : A.L('hold to wipe (dry cloth)', 'maintenir pour essuyer (chiffon sec)'); return opts.progress ? base + opts.progress(A) : base; },
      use: (A2, f, phase, dt) => { if (!f || f.ref !== st.plateT || f.dist > 1.5) return; if (phase === 'down') A2.sound('place'); opts.wipe(A2, f, dt || 0.016, it.damp > 0); } });
    it.damp = 0; return it;
  }
  function ppeTarget(A, obj, extra) { A.target({ id: 'ppe', name: ['PPE rack', 'Râtelier EPI'], obj, act: { label: () => (A.isSafe('ppe') ? A.L('PPE worn', 'EPI portés') : A.L('Put on gloves, safety glasses and a mask', 'Mettre gants, lunettes et masque')), fn: () => { A.safe('ppe'); A.setGloves(true); if (extra) extra(); } } }); }
  function docTarget(A, obj, title, rows, onRead) { A.target({ id: 'doc', name: title, obj, act: { label: () => A.L('Read the job sheet', 'Lire la fiche de travail'), fn: () => { A.doc(title, rows); if (onRead) onRead(); } } }); }
  function ruler(A, at) {
    let first = null;
    return A.meter({ id: 'ruler', kind: 'len', name: ['Steel rule (mm)', 'Réglet (mm)'], at, obj: (() => { const g = A.group(); A.box(0.3, 0.002, 0.025, A.mat('rule', { color: 0xd8dde2, metalness: 0.85, roughness: 0.3 }), 0, 0.001, 0, g); return g; })(), info: ['Click the two ends of an indication to measure its length.', 'Cliquez les deux bouts d’une indication pour mesurer sa longueur.'],
      custom: (A2, f) => {
        if (!f || f.dist > 1.6) { A2.toast(A2.L('Aim at the surface, closer.', 'Visez la surface, plus près.')); return true; }
        if (!first) { first = f.point.clone(); A2.toast(A2.L('First end marked: now click the other end.', 'Premier bout marqué : cliquez maintenant l’autre bout.')); A2.sound('click'); return true; }
        const mm = Math.round(first.distanceTo(f.point) * 1000); first = null; A2.reading(mm, 'mm'); A2.showReading(`${mm} mm`, A2.L('length between the two points', 'longueur entre les deux points'), A2.L('Steel rule', 'Réglet')); A2.sound('beep');
        const m = window.CYFPS._.S.mission; if (m && m.onMeasure) m.onMeasure(A2, 'len', null, { v: mm, unit: 'mm' }, f); return true;
      } });
  }
  function matchFlaw(f, t) { return !!f.pos && t.world.some((p) => p.distanceTo(f.pos) < 0.02); }

  /* ======================= PT ======================= */
  window.CYFPS.mission({
    id: 'pt', group: 'CND', dept: 'PT', aiMethod: 'PT', icon: '🧴', spawn: [-14.5, -12.5, 0],
    title: ['PT — liquid penetrant testing of a weld', 'PT — ressuage d’une soudure'],
    desc: ['Clean, apply penetrant, respect the dwell, remove the excess the right way, develop, inspect under the right light, measure and report. Visible or fluorescent.', 'Nettoyer, appliquer le pénétrant, respecter l’imprégnation, éliminer l’excès correctement, révéler, observer sous le bon éclairage, mesurer et rapporter. Coloré ou fluorescent.'],
    brief: ['Penetrant testing of a butt weld (solvent-removable method). The process order and the times decide whether a flaw can show. Read the job sheet first.', 'Ressuage d’une soudure bout à bout (méthode éliminable au solvant). L’ordre des opérations et les temps décident si un défaut peut apparaître. Lisez d’abord la fiche.'],
    procedure: ['CYCLOPS exercise procedure PT-EX-01, solvent-removable (training values; real values from the approved procedure, e.g. ISO 3452-1 / ASME V Art. 6 — to verify)', 'Procédure d’exercice CYCLOPS PT-EX-01, éliminable au solvant (valeurs de formation ; valeurs réelles selon la procédure approuvée, ex. ISO 3452-1 / ASME V art. 6 — à vérifier)'],
    options: [{ id: 'type', t: ['Penetrant type', 'Type de pénétrant'], v: [['visible', ['Visible (red) penetrant, white light', 'Pénétrant coloré (rouge), lumière blanche']], ['fluo', ['Fluorescent penetrant, UV-A in a dark booth', 'Pénétrant fluorescent, UV-A en cabine sombre']]] },
      { id: 'def', t: ['Training indications', 'Indications de formation'], v: [['random', ['Random', 'Aléatoire']], ['crackL', ['Longitudinal crack', 'Fissure longitudinale']], ['crackT', ['Transverse crack', 'Fissure transversale']], ['toe', ['Toe lack of fusion', 'Manque de fusion au pied']], ['pore', ['Porosity', 'Porosités']], ['none', ['No defect', 'Aucun défaut']]] },
      { id: 'speed', t: ['Time scale', 'Échelle de temps'], v: [['20', ['1 job-sheet minute = 2 s (fast)', '1 minute de fiche = 2 s (rapide)']], ['6', ['1 job-sheet minute = 6 s', '1 minute de fiche = 6 s']]] }],
    safety: [{ id: 'ppe', t: ['Wear PPE (nitrile gloves, glasses, mask)', 'Porter les EPI (gants nitrile, lunettes, masque)'] }, { id: 'vent', t: ['Switch on the extraction (aerosols)', 'Mettre l’aspiration en marche (aérosols)'], why: ['Penetrant aerosols are flammable and harmful: ventilate.', 'Les aérosols de ressuage sont inflammables et nocifs : ventilez.'] }],
    objectives: [
      { id: 'sheet', t: ['Read the PT job sheet', 'Lire la fiche de travail PT'], hint: ['The job sheet is on the bench (E).', 'La fiche est sur l’établi (E).'] },
      { id: 'clean', t: ['Pre-clean the weld area (cleaner, then dry cloth)', 'Pré-nettoyer la zone (nettoyant, puis chiffon sec)'], hint: ['Spray cleaner on the dirty area, then wipe it with the cloth until the oily marks are gone.', 'Pulvérisez le nettoyant sur la zone sale, puis essuyez au chiffon jusqu’à ce que les traces grasses disparaissent.'] },
      { id: 'dry', t: ['Let the surface dry', 'Laisser sécher la surface'], hint: ['Wait until the solvent has evaporated (timer).', 'Attendez l’évaporation du solvant (minuterie).'] },
      { id: 'pen', t: ['Apply penetrant over the weld and 25 mm each side', 'Appliquer le pénétrant sur la soudure et 25 mm de chaque côté'], hint: ['Hold the left button and sweep the whole weld zone.', 'Maintenez le clic gauche et balayez toute la zone de soudure.'] },
      { id: 'dwell', t: ['Respect the dwell time', 'Respecter le temps d’imprégnation'], hint: ['Do not touch the part until the dwell timer ends.', 'Ne touchez pas la pièce avant la fin de la minuterie.'] },
      { id: 'remove', t: ['Remove the excess: dry cloth, then cloth moistened with cleaner', 'Éliminer l’excès : chiffon sec, puis chiffon humecté de nettoyant'], hint: ['Never spray cleaner directly on the part now: spray it on the cloth (cloth on the bench), then wipe lightly.', 'Ne pulvérisez jamais le nettoyant directement sur la pièce maintenant : sur le chiffon (posé sur l’établi), puis essuyez légèrement.'] },
      { id: 'dev', t: ['Apply a thin, even coat of developer', 'Appliquer une couche mince et régulière de révélateur'], hint: ['Shake the can (F), spray from about 30 cm in light passes. A thick coat hides fine indications.', 'Agitez la bombe (F), pulvérisez à environ 30 cm en passes légères. Une couche épaisse masque les fines indications.'] },
      { id: 'devt', t: ['Wait for the development time', 'Attendre le temps de révélation'], hint: ['Indications grow during development.', 'Les indications grandissent pendant la révélation.'] },
      { id: 'look', t: ['Inspect under the right light', 'Observer sous le bon éclairage'], hint: ['Visible: white light (flashlight on). Fluorescent: dark booth, light off, wait for dark adaptation, then UV-A lamp.', 'Coloré : lumière blanche (lampe allumée). Fluorescent : cabine sombre, lumière éteinte, adaptation à l’obscurité, puis lampe UV-A.'] },
      { id: 'rec', t: ['Measure and record each indication (rule, R)', 'Mesurer et enregistrer chaque indication (réglet, R)'], optional: true, hint: ['Rule: click both ends. Then look at the indication and press R.', 'Réglet : cliquez les deux bouts. Puis regardez l’indication et appuyez sur R.'] }
    ],
    findingTypes: [['crack', ['Linear indication — crack', 'Indication linéaire — fissure']], ['lof', ['Linear indication — lack of fusion', 'Indication linéaire — manque de fusion']], ['pore', ['Rounded indication — pore', 'Indication arrondie — pore']], ['false', ['Non-relevant (surface, geometry)', 'Non pertinente (surface, géométrie)']]],
    decisions: [['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['reject', ['Reject (repair) per the job sheet', 'Rejet (réparation) selon la fiche']], ['further', ['Further evaluation', 'Évaluation complémentaire']]],
    conclusions: [['acc', ['Weld acceptable (no relevant indication or all acceptable)', 'Soudure acceptable (aucune indication pertinente ou toutes acceptables)']], ['rej', ['Weld rejected: repair and re-test', 'Soudure rejetée : réparer et recontrôler']]],
    setup(A, opts) {
      const fluo = opts.type === 'fluo'; const k = Number(opts.speed || 20); const W = A.W.ndt;
      const st = this.st = { fluo, k, t: {}, washed: false, flood: 0, heavy: false };
      const bench = fluo ? W.booth.bench : W.bench;
      const pos = fluo ? [bench.x, bench.h, bench.z] : [bench.x - 0.3, bench.h, bench.z];
      const P = st.P = paintPlate(A, pos, fluo ? Math.PI / 2 : 0, fluo); P.mode = 'pt';
      st.plateT = A.target({ id: 'plate', name: ['Weld test plate', 'Tôle soudée d’essai'], obj: P.g, keepClear: (p) => P.beside(p) });
      // contamination: oily patches over the weld zone
      for (let n = 0; n < 9; n++) P.disc({ x: 0.08 + Math.random() * 0.84, y: 0.4 + Math.random() * 0.2 }, 10 + Math.random() * 8, (c, w) => { P.L.dirt[c] = Math.min(1, P.L.dirt[c] + w); });
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) if (band(j / GY) && Math.random() < 0.05) P.L.dirt[j * GX + i] = Math.max(P.L.dirt[j * GX + i], 0.5);
      const kinds = opts.def === 'none' ? [] : pick(opts.def, ['crackL', 'crackT', 'toe', 'pore']);
      st.flaws = makeFlaws(kinds).map((f) => P.addFlaw(f));
      const bx = pos[0], bz = pos[2], bh = pos[1];
      const off = (dx, dz) => (fluo ? [bx - dz, bh, bz + dx] : [bx + dx, bh, bz + dz]);
      ppeTarget(A, W.ppe);
      docTarget(A, (() => { const s = A.box(0.21, 0.003, 0.297, A.mat('paper', { color: 0xf8f8f2 }), ...off(0.45, -0.25)); s.position.y += 0.0015; A.add(s); return s; })(), ['Job sheet PT-EX-01', 'Fiche de travail PT-EX-01'], sheetPT(A, fluo, k), () => A.done('sheet'));
      // extraction fan switch
      const fan = A.box(0.12, 0.12, 0.04, A.mat('fan', { color: 0x3355aa }), ...(fluo ? [-27.6, 1.4, -9.5] : [-13.6, 1.3, -14.9])); A.add(fan);
      A.target({ id: 'fan', name: ['Extraction switch', 'Interrupteur d’aspiration'], obj: fan, act: { label: () => (A.isSafe('vent') ? A.L('Extraction on', 'Aspiration en marche') : A.L('Switch on the extraction', 'Mettre l’aspiration en marche')), fn: () => { A.safe('vent'); A.sound('buzz'); } } });
      // consumables
      const cleaner = spray(A, 'cleaner', ['Solvent cleaner / remover', 'Nettoyant / éliminateur solvant'], 0xe6e6e6, 0x2266cc, off(0.3, 0.3), ['Solvent cleaner: pre-cleaning, and for the final removal only on the cloth.', 'Nettoyant solvant : pré-nettoyage, et pour l’élimination finale seulement sur le chiffon.'], (A2, f, dt) => {
        if (f && f.ref && f.ref.id === 'rag' && f.dist < 1.6) { A2.itemById('rag').damp = 1; A2.toast(A2.L('Cloth lightly moistened with cleaner.', 'Chiffon légèrement humecté de nettoyant.')); return; }
        if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return;
        if (!A2.isSafe('vent')) A2.mistake('safety', A2.L('Spraying without extraction.', 'Pulvérisation sans aspiration.'), A2.L('Ventilate before using aerosols.', 'Ventilez avant d’utiliser des aérosols.'), 'vent');
        let hitPen = false;
        P.disc(f.uv, 14, (c, w) => { P.L.wet[c] = Math.min(1, P.L.wet[c] + w * dt * 7); if (P.L.pen[c] > 0.2) hitPen = true; });
        if (hitPen && A2.isDone('pen')) {
          A2.mistake('technique', A2.L('Cleaner sprayed directly on the part after the penetrant.', 'Nettoyant pulvérisé directement sur la pièce après le pénétrant.'), A2.L('The solvent washes the penetrant out of the flaws: indications are lost. Spray it on the cloth only.', 'Le solvant chasse le pénétrant des défauts : les indications sont perdues. Pulvérisez-le seulement sur le chiffon.'), 'flood');
          st.flaws.forEach((fl) => { if (fl.world.some((p) => p.distanceTo(f.point) < 0.06)) fl.pin *= 0.15; });
          P.disc(f.uv, 14, (c, w) => { P.L.pen[c] *= 1 - w * 0.5; });
        }
      });
      const penC = spray(A, 'pen', fluo ? ['Fluorescent penetrant', 'Pénétrant fluorescent'] : ['Red visible penetrant', 'Pénétrant coloré rouge'], fluo ? 0x2e7d32 : 0xc0392b, 0xffffff, off(0.37, 0.3), ['Penetrant: covers the area, enters open flaws during the dwell time.', 'Pénétrant : couvre la zone, pénètre dans les défauts ouverts pendant l’imprégnation.'], (A2, f, dt) => {
        if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return;
        if (!A2.isDone('clean')) A2.mistake('preparation', A2.L('Penetrant applied on a dirty surface.', 'Pénétrant appliqué sur une surface sale.'), A2.L('Oil and dirt fill the flaws and block the penetrant.', 'Huile et saleté bouchent les défauts et bloquent le pénétrant.'), 'dirty');
        if (P.bandMean(P.L.wet) > 0.15) A2.mistake('preparation', A2.L('Penetrant applied on a wet surface.', 'Pénétrant appliqué sur une surface humide.'), A2.L('Let the solvent evaporate first: it dilutes the penetrant and fills the flaws.', 'Laissez d’abord le solvant s’évaporer : il dilue le pénétrant et remplit les défauts.'), 'wetpen');
        if (A2.isDone('remove')) return;
        P.disc(f.uv, 14, (c, w) => { P.L.pen[c] = Math.min(1.5, P.L.pen[c] + w * dt * 7 * (1 - P.L.dirt[c] * 0.8)); });
        if (!A2.isDone('pen') && P.bandAvg(P.L.pen, 0.4) > 0.88) { A2.done('pen'); A2.timer('dwell', A2.L('dwell 10 min', 'imprégnation 10 min'), 600 / k, (A3) => { A3.done('dwell'); }); }
      });
      const devC = spray(A, 'dev', ['Non-aqueous developer', 'Révélateur non aqueux'], 0xf5f5f5, 0x111111, off(0.44, 0.3), ['Developer: a thin white layer that draws the penetrant out of the flaws. Shake before use.', 'Révélateur : une fine couche blanche qui attire le pénétrant hors des défauts. Agiter avant usage.'], (A2, f, dt) => {
        if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return;
        if (!st.shaken) { A2.mistake('operation', A2.L('Developer not shaken.', 'Révélateur non agité.'), A2.L('The powder settles in the can: an unshaken can gives an uneven coat. Examine/shake it with F before spraying.', 'La poudre se dépose : une bombe non agitée donne une couche irrégulière. Examinez/agitez-la avec F avant de pulvériser.'), 'shake'); }
        if (!A2.isDone('remove')) A2.mistake('sequence', A2.L('Developer applied before the excess was removed.', 'Révélateur appliqué avant l’élimination de l’excès.'), A2.L('The whole surface bleeds: a background that hides everything.', 'Toute la surface ressue : un fond qui masque tout.'), 'devearly');
        if (f.dist < 0.6) A2.mistake('technique', A2.L('Developer sprayed too close.', 'Révélateur pulvérisé trop près.'), A2.L('Spray from about 30 cm, in light passes, for a thin even coat.', 'Pulvérisez à environ 30 cm, en passes légères, pour une couche mince et régulière.'), 'devclose');
        const rate = f.dist < 0.6 ? 10 : 3.5;
        P.disc(f.uv, 16, (c, w) => { P.L.dev[c] = Math.min(3, P.L.dev[c] + w * dt * rate * 1.2); });
        if (!A2.isDone('dev') && P.bandAvg(P.L.dev, 0.45) > 0.9) { A2.done('dev'); st.devStart = performance.now(); A2.timer('devt', A2.L('development 10 min', 'révélation 10 min'), 600 / k, (A3) => A3.done('devt')); }
      });
      devC.info = ['Developer: shake it (F) before use. A thin white layer draws the penetrant out of the flaws.', 'Révélateur : agitez-le (F) avant usage. Une fine couche blanche attire le pénétrant hors des défauts.'];
      devC.onPick = () => {}; st.devItem = devC;
      const r = rag(A, off(0.3, -0.3), P, st, { progress: (A2) => (!A2.isDone('pen') && !A2.isDone('clean') ? A2.L(` — weld zone clean: ${Math.round((1 - P.bandAvg(P.L.dirt, 0.15)) * 100)} %`, ` — zone de soudure propre : ${Math.round((1 - P.bandAvg(P.L.dirt, 0.15)) * 100)} %`) : ''), wipe: (A2, f, dt, damp) => {
        if (!f.uv) return;
        const penPhase = A2.isDone('pen');
        if (!penPhase && !A2.isDone('clean')) { let oilyDry = 0; P.disc(f.uv, 9, (c) => { if (P.L.dirt[c] > 0.15 && P.L.wet[c] <= 0.05) oilyDry++; }); if (oilyDry > 30 && !st.dryHint) { st.dryHint = true; A2.toast(A2.L('A dry cloth alone does not remove oil: spray cleaner on the dirty area first, then wipe while it is wet.', 'Un chiffon sec seul n’enlève pas l’huile : pulvérisez d’abord le nettoyant sur la zone sale, puis essuyez tant qu’elle est humide.')); } }
        if (penPhase && !A2.isDone('dwell')) A2.mistake('sequence', A2.L('Excess removed before the end of the dwell time.', 'Excès éliminé avant la fin de l’imprégnation.'), A2.L('The penetrant had no time to enter the flaws.', 'Le pénétrant n’a pas eu le temps d’entrer dans les défauts.'), 'dwell');
        if (penPhase && !st.removing) { st.removing = true; const left = A2.timerLeft('dwell'); const frac = left == null ? 1 : Math.max(0, 1 - left / (600 / k)); st.flaws.forEach((fl) => { fl.pin = Math.min(1, P.flawAvg(fl, P.L.pen) > 0.4 ? frac : 0); }); A2.clearTimer('dwell'); }
        if (penPhase && A2.isDone('dev')) return;
        P.disc(f.uv, 9, (c, w) => {
          if (!penPhase) { if (P.L.wet[c] > 0.05) { P.L.dirt[c] *= Math.max(0, 1 - w * dt * 10); } P.L.wet[c] *= 1 - w * dt * 1.2; return; }
          P.L.pen[c] = damp ? P.L.pen[c] * Math.max(0, 1 - w * dt * 14) : Math.max(Math.min(P.L.pen[c], 0.14), P.L.pen[c] * Math.max(0, 1 - w * dt * 10)); P.L.wipe[c] += w * dt * (damp ? 1 : 0.3);
        });
        if (penPhase && damp) st.flaws.forEach((fl) => { const over = P.flawAvg(fl, P.L.wipe); if (over > 2.2) { fl.pin *= 1 - dt * 0.6; if (!st.over) { st.over = true; A2.mistake('technique', A2.L('Over-removal: too much wiping with the moistened cloth.', 'Sur-élimination : trop d’essuyage au chiffon humide.'), A2.L('Repeated damp wiping pulls penetrant out of shallow flaws.', 'Des essuyages humides répétés retirent le pénétrant des défauts peu profonds.')); } } });
        if (!penPhase && !A2.isDone('clean') && P.bandAvg(P.L.dirt, 0.15) < 0.08) { A2.done('clean'); A2.timer('dry', A2.L('drying', 'séchage'), 25 / Math.sqrt(k), (A3) => { P.L.wet.fill(0); P.dirty = true; A3.done('dry'); }); }
        if (penPhase && !A2.isDone('remove') && P.bandMean(P.L.pen) < 0.09) { if (!r.everDamp) A2.mistake('technique', A2.L('Final removal without a moistened cloth.', 'Élimination finale sans chiffon humecté.'), A2.L('A light final wipe with a cloth moistened with remover leaves a clean background.', 'Un dernier essuyage léger au chiffon humecté laisse un fond propre.'), 'nodamp'); A2.done('remove'); }
        if (damp) r.everDamp = true;
        if (damp) { r.damp = Math.max(0, r.damp - dt * 0.25); }
      } });
      // drying: solvent evaporates slowly
      A.frame((A2, dt) => { let any = false; for (let c = 0; c < P.L.wet.length; c++) if (P.L.wet[c] > 0) { P.L.wet[c] = Math.max(0, P.L.wet[c] - dt * 0.03); any = true; } if (any) P.dirty = true; });
      const fl = A.flashlight({ at: off(0.15, 0.32) });
      const rule = ruler(A, off(-0.05, 0.32)); void rule; void fl;
      if (fluo) {
        A.uvLamp({ at: off(0.0, 0.32) });
        const b = W.booth; b.light.visible = true;
        A.target({ id: 'switch', name: ['Booth light switch', 'Interrupteur de la cabine'], obj: b.switchObj, act: { label: () => (b.light.visible ? A.L('Switch the booth light off', 'Éteindre la cabine') : A.L('Switch the booth light on', 'Allumer la cabine')), fn: () => { b.light.visible = !b.light.visible; } } });
        A.restore(() => { b.light.visible = true; });
        st.dark = 0;
        A.frame((A2, dt) => {
          const p = A2.player; const inside = b.inside(p);
          const dark = inside && !b.light.visible;
          st.dark = dark ? st.dark + dt * k / 6 : 0; // job-sheet minutes of dark adaptation
          A2.exposure(dark ? 0.16 : 1);
          const uvOk = dark && A2.uvOn();
          P.mt.emissiveIntensity = uvOk ? (st.dark >= 1 ? 7 : 2.5) : 0;
          if (uvOk && st.dark >= 1 && A2.isDone('devt')) A2.done('look');
          if (uvOk && st.dark < 1 && !st.adaptWarn) { st.adaptWarn = true; A2.toast(A2.L('Your eyes are still adapting to the dark: faint indications are hard to see.', 'Vos yeux s’adaptent encore à l’obscurité : les indications faibles sont difficiles à voir.')); }
        });
      } else {
        A.frame((A2) => { if (A2.flashOn() && A2.isDone('devt') && !A2.isDone('look')) { const f = A2.focus; if (f && f.ref === st.plateT && f.dist < 1.3) A2.done('look'); } });
      }
      // developer shaking with F (examine)
      A.frame((A2) => { const S = window.CYFPS._.S; if (S.examine === devC && !st.shaken) { st.shaken = true; A2.sound('spray'); A2.toast(A2.L('Can shaken: the developer is mixed.', 'Bombe agitée : le révélateur est mélangé.')); } });
      // bleed-out grows during development
      A.frame((A2) => {
        if (!A2.isDone('dev')) return;
        const tdev = A2.isDone('devt') ? 1 : Math.min(1, (performance.now() - st.devStart) / 1000 / (600 / k));
        st.flaws.forEach((f) => {
          const dev = P.flawAvg(f, P.L.dev); const thick = dev > 2.3; if (thick && !st.heavy) { st.heavy = true; A2.mistake('technique', A2.L('Developer coat too thick.', 'Couche de révélateur trop épaisse.'), A2.L('A heavy coat hides fine indications: apply light, even passes.', 'Une couche épaisse masque les fines indications : passes légères et régulières.')); }
          const bgPen = P.flawAvg(f, P.L.pen);
          const s = Math.min(1, f.pin) * (0.35 + 0.65 * tdev) * (thick ? (f.pore ? 0.1 : 0.4) : 1) * (dev > 0.3 ? 1 : 0.2);
          if (Math.abs(s - f.show) > 0.01) { f.show = s; P.dirty = true; }
          void bgPen;
        });
      });
    },
    onFinding(A) { A.done('rec'); },
    match: (A, f, t) => matchFlaw(f, t),
    truth() { const st = this.st; if (!st) return []; return st.flaws.map((f) => ({ label: [`${f.label[0]}${f.len > 2 ? `, ${f.len} mm` : ''}`, `${f.label[1]}${f.len > 2 ? `, ${f.len} mm` : ''}`], type: f.type, world: f.world, pos: f.world[0], value: f.pore ? null : f.len, tol: f.pore ? null : 4, unit: 'mm', decision: f.pore ? 'accept' : 'reject', decisionWhy: f.pore ? ['Exercise rule: rounded indications ≤ 5 mm, not aligned, are acceptable.', 'Règle d’exercice : indications arrondies ≤ 5 mm, non alignées, acceptables.'] : ['Exercise rule: any relevant linear indication is rejected.', 'Règle d’exercice : toute indication linéaire pertinente est rejetée.'], why: f.pore ? ['Small round bleed-outs: pores open to the surface.', 'Petits ressuages ronds : pores débouchants.'] : ['A sharp line of bleed-out: a linear indication (crack or lack of fusion).', 'Une ligne nette de ressuage : indication linéaire (fissure ou manque de fusion).'] })); },
    conclusion() { return this.st.flaws.some((f) => !f.pore) ? 'rej' : 'acc'; },
    aiContext() { const st = this.st; return `PT ${st.fluo ? 'fluorescent' : 'visible'} solvent-removable. Time scale: 1 job-sheet minute = ${(60 / st.k).toFixed(0)} s. Developer shaken: ${!!st.shaken}. Flaw penetrant entry (0-1): ${st.flaws.map((f) => f.pin.toFixed(2)).join(', ') || 'no flaw'}.`; },
    assess(A) {
      const st = this.st, L2 = A.L;
      A.check('preparation', A.isDone('clean') && A.isDone('dry'), L2('Surface pre-cleaned and dried', 'Surface pré-nettoyée et séchée'), '', 2);
      A.check('technique', A.isDone('dwell'), L2('Full dwell time respected', 'Temps d’imprégnation complet respecté'), '', 2);
      A.check('equipment', st.shaken, L2('Developer shaken before use', 'Révélateur agité avant usage'), '', 1);
      A.check('technique', A.isDone('look'), L2('Inspected under the right lighting after development', 'Observé sous le bon éclairage après révélation'), st.fluo ? L2('Dark booth, dark adaptation, UV-A.', 'Cabine sombre, adaptation, UV-A.') : L2('White light on the surface.', 'Lumière blanche sur la surface.'), 2);
    },
    cleanup(A) { A.exposure(1); }
  });

  function sheetPT(A, fluo, k) {
    const L2 = A.L; const s = (60 / k).toFixed(0);
    return [[L2('Part', 'Pièce'), L2('Butt weld, carbon steel, as welded', 'Soudure bout à bout, acier au carbone, brute de soudage')], [L2('Method', 'Méthode'), fluo ? L2('Fluorescent penetrant, solvent-removable, non-aqueous developer', 'Pénétrant fluorescent, éliminable au solvant, révélateur non aqueux') : L2('Visible (red) penetrant, solvent-removable, non-aqueous developer', 'Pénétrant coloré (rouge), éliminable au solvant, révélateur non aqueux')],
      [L2('Area', 'Zone'), L2('Weld + 25 mm each side', 'Soudure + 25 mm de chaque côté')], [L2('Sequence', 'Séquence'), L2('Pre-clean → dry → penetrant → dwell 10 min → dry wipe → wipe with cloth moistened with remover → developer thin coat → development 10 min → inspection', 'Pré-nettoyage → séchage → pénétrant → imprégnation 10 min → essuyage sec → essuyage au chiffon humecté d’éliminateur → révélateur en couche mince → révélation 10 min → observation')],
      [L2('Never', 'Jamais'), L2('Spray remover directly on the part after the penetrant', 'Pulvériser l’éliminateur directement sur la pièce après le pénétrant')], [L2('Viewing', 'Observation'), fluo ? L2('Dark booth, dark adaptation 1 min, UV-A lamp (intensities per procedure)', 'Cabine sombre, adaptation 1 min, lampe UV-A (intensités selon procédure)') : L2('White light on the surface (level per procedure)', 'Lumière blanche sur la surface (niveau selon procédure)')],
      [L2('Exercise rule', 'Règle d’exercice'), L2('Linear indication → reject. Rounded ≤ 5 mm, not aligned → acceptable.', 'Indication linéaire → rejet. Arrondie ≤ 5 mm, non alignée → acceptable.')], [L2('Time scale', 'Échelle de temps'), L2(`1 job-sheet minute = ${s} s in the simulator`, `1 minute de fiche = ${s} s dans le simulateur`)],
      [L2('Source', 'Source'), L2('CYCLOPS exercise. Real times, light levels and acceptance: approved procedure and code (e.g. ISO 3452-1, ISO 23277, ASME V Art. 6 / VIII) — to verify.', 'Exercice CYCLOPS. Temps, éclairements et acceptation réels : procédure approuvée et code (ex. ISO 3452-1, ISO 23277, ASME V art. 6 / VIII) — à vérifier.')]];
  }

  /* ======================= MT ======================= */
  window.CYFPS.mission({
    id: 'mt', group: 'CND', dept: 'MT', aiMethod: 'MT', icon: '🧲', spawn: [-14.5, -12.5, 0],
    title: ['MT — magnetic particle testing of a weld', 'MT — magnétoscopie d’une soudure'],
    desc: ['Choose the yoke, check it, paint the contrast, place the yoke, magnetise while applying the ink, in two directions, and read the indications.', 'Choisissez l’électroaimant, vérifiez-le, peignez le contraste, posez l’électroaimant, magnétisez en appliquant la liqueur, dans deux directions, et lisez les indications.'],
    brief: ['Magnetic particle testing of a butt weld with a yoke (continuous method). Indications form only where the field crosses the flaw: two perpendicular placements are needed.', 'Magnétoscopie d’une soudure bout à bout à l’électroaimant (méthode continue). Les indications ne se forment que là où le champ coupe le défaut : deux positions perpendiculaires sont nécessaires.'],
    procedure: ['CYCLOPS exercise procedure MT-EX-01, yoke, continuous wet method (training values; real values from the approved procedure, e.g. ISO 9934-1 / ISO 17638 / ASME V Art. 7 — to verify)', 'Procédure d’exercice CYCLOPS MT-EX-01, électroaimant, méthode continue par voie humide (valeurs de formation ; valeurs réelles selon la procédure, ex. ISO 9934-1 / ISO 17638 / ASME V art. 7 — à vérifier)'],
    options: [{ id: 'cur', t: ['Job-sheet current', 'Courant de la fiche'], v: [['ac', ['AC yoke (surface flaws)', 'Électroaimant AC (défauts débouchants)']], ['dc', ['DC yoke (also near-surface flaws)', 'Électroaimant DC (aussi défauts sous-jacents)']]] },
      { id: 'type', t: ['Particles', 'Particules'], v: [['visible', ['Black ink on white contrast paint', 'Liqueur noire sur peinture de contraste blanche']], ['fluo', ['Fluorescent ink, UV-A in a dark booth', 'Liqueur fluorescente, UV-A en cabine sombre']]] },
      { id: 'def', t: ['Training indications', 'Indications de formation'], v: [['random', ['Random', 'Aléatoire']], ['crackL', ['Longitudinal crack', 'Fissure longitudinale']], ['crackT', ['Transverse crack', 'Fissure transversale']], ['toe', ['Toe crack', 'Fissure au pied']], ['sub', ['Near-surface flaw', 'Défaut sous-jacent']], ['none', ['No defect', 'Aucun défaut']]] }],
    safety: [{ id: 'ppe', t: ['Wear PPE (gloves, glasses)', 'Porter les EPI (gants, lunettes)'] }, { id: 'cable', t: ['Check the yoke cable and plug before use', 'Vérifier le câble et la prise de l’électroaimant avant usage'], why: ['A damaged cable on a mains yoke is an electric shock hazard.', 'Un câble abîmé sur un électroaimant secteur est un risque d’électrocution.'] }],
    objectives: [
      { id: 'sheet', t: ['Read the MT job sheet', 'Lire la fiche de travail MT'], hint: ['The job sheet on the bench (E).', 'La fiche sur l’établi (E).'] },
      { id: 'yoke', t: ['Take the yoke required by the job sheet', 'Prendre l’électroaimant demandé par la fiche'], hint: ['AC or DC? The job sheet says. Both are on the bench.', 'AC ou DC ? La fiche le dit. Les deux sont sur l’établi.'] },
      { id: 'lift', t: ['Lift test of the yoke on the test weight', 'Essai de portance de l’électroaimant sur la masse d’essai'], hint: ['Hold the yoke and left-click on the test weight.', 'Tenez l’électroaimant et cliquez gauche sur la masse d’essai.'] },
      { id: 'clean', t: ['Clean the weld area', 'Nettoyer la zone de soudure'], hint: ['Cleaner then cloth over the oily marks.', 'Nettoyant puis chiffon sur les traces grasses.'] },
      { id: 'paint', t: ['Apply white contrast paint and let it dry', 'Appliquer la peinture de contraste blanche et la laisser sécher'], hint: ['Thin even coat over the weld zone.', 'Couche mince et régulière sur la zone de soudure.'] },
      { id: 'field', t: ['Check the field with the field indicator', 'Vérifier le champ avec l’indicateur de champ'], hint: ['Put the indicator (G) on the weld, place the yoke over it, magnetise and apply ink.', 'Posez l’indicateur (G) sur la soudure, placez l’électroaimant dessus, magnétisez et appliquez la liqueur.'] },
      { id: 'mag1', t: ['Magnetise with ink, yoke across the weld, along the whole weld', 'Magnétiser avec liqueur, électroaimant en travers de la soudure, sur toute la longueur'], hint: ['Place the yoke (left click), T turns it 90°, hold the left button = current ON, right click / C = ink from the left hand. Move along the weld.', 'Posez l’électroaimant (clic gauche), T le tourne de 90°, maintenez le clic gauche = courant, clic droit / C = liqueur de la main gauche. Avancez le long de la soudure.'] },
      { id: 'mag2', t: ['Repeat with the yoke along the weld (second direction)', 'Recommencer avec l’électroaimant le long de la soudure (2e direction)'], hint: ['A flaw parallel to the field shows nothing: turn the yoke 90° (T).', 'Un défaut parallèle au champ ne donne rien : tournez l’électroaimant de 90° (T).'] },
      { id: 'look', t: ['Examine under the required viewing conditions', 'Examiner sous les conditions d’observation requises'], hint: ['Visible: white light (flashlight on). Fluorescent: dark booth, UV-A.', 'Visible : lumière blanche (lampe allumée). Fluorescent : cabine sombre, UV-A.'] },
      { id: 'rec', t: ['Measure and record each indication', 'Mesurer et enregistrer chaque indication'], optional: true, hint: ['Rule for the length, then R on the indication.', 'Réglet pour la longueur, puis R sur l’indication.'] }
    ],
    findingTypes: [['crack', ['Linear indication — crack', 'Indication linéaire — fissure']], ['lof', ['Linear indication — lack of fusion at toe', 'Indication linéaire — manque de fusion au pied']], ['sub', ['Broad, fuzzy indication — near-surface flaw', 'Indication large et floue — défaut sous-jacent']], ['false', ['Non-relevant (magnetic writing, geometry)', 'Non pertinente (écriture magnétique, géométrie)']]],
    decisions: [['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['reject', ['Reject (repair) per the job sheet', 'Rejet (réparation) selon la fiche']], ['further', ['Further evaluation', 'Évaluation complémentaire']]],
    conclusions: [['acc', ['Weld acceptable', 'Soudure acceptable']], ['rej', ['Weld rejected: repair and re-test', 'Soudure rejetée : réparer et recontrôler']]],
    setup(A, opts) {
      const W = A.W.ndt; const fluo = opts.type === 'fluo'; const cur = opts.cur || 'ac';
      const st = this.st = { fluo, cur, yoke: null, placed: null, on: false, ink: false };
      const bench = fluo ? W.booth.bench : W.bench;
      const pos = fluo ? [bench.x, bench.h, bench.z] : [bench.x - 0.3, bench.h, bench.z];
      const P = st.P = paintPlate(A, pos, fluo ? Math.PI / 2 : 0, fluo); P.mode = 'mt';
      st.plateT = A.target({ id: 'plate', name: ['Weld test plate', 'Tôle soudée d’essai'], obj: P.g, keepClear: (p) => P.beside(p) });
      for (let n = 0; n < 7; n++) P.disc({ x: 0.08 + Math.random() * 0.84, y: 0.4 + Math.random() * 0.2 }, 10 + Math.random() * 8, (c, w) => { P.L.dirt[c] = Math.min(1, P.L.dirt[c] + w); });
      const all = cur === 'dc' ? ['crackL', 'crackT', 'toe', 'sub'] : ['crackL', 'crackT', 'toe'];
      let kinds = opts.def === 'none' ? [] : pick(opts.def, all);
      st.flaws = makeFlaws(kinds).map((f) => P.addFlaw(f));
      const bx = pos[0], bz = pos[2], bh = pos[1]; const off = (dx, dz) => (fluo ? [bx - dz, bh, bz + dx] : [bx + dx, bh, bz + dz]);
      ppeTarget(A, W.ppe);
      docTarget(A, (() => { const s = A.box(0.21, 0.003, 0.297, A.mat('paper', { color: 0xf8f8f2 }), ...off(0.45, -0.25)); A.add(s); return s; })(), ['Job sheet MT-EX-01', 'Fiche de travail MT-EX-01'], sheetMT(A, cur, fluo), () => A.done('sheet'));
      // yokes: legs, body, handle, cable; field lines while on
      const mkYoke = (id, dc) => {
        const g = A.group(); const col = dc ? 0x1f4f8f : 0xc0392b;
        A.box(0.17, 0.05, 0.04, A.mat('yk' + id, { color: col, roughness: 0.5 }), 0, 0.17, 0, g);
        [-0.075, 0.075].forEach((x) => A.box(0.025, 0.15, 0.025, A.mat('steel'), x, 0.075, 0, g));
        A.box(0.05, 0.06, 0.03, A.mat('black'), 0, 0.225, 0, g);
        // hinged legs with pole pads, rubber grip on two posts, trigger switch and the mains cable
        [-0.075, 0.075].forEach((x) => { A.cyl(0.017, 0.017, 0.036, A.mat('dark'), x, 0.148, 0, g, 18).rotation.x = Math.PI / 2; A.box(0.036, 0.012, 0.036, A.mat('dark'), x, 0.006, 0, g); });
        [-0.03, 0.03].forEach((x) => A.box(0.012, 0.03, 0.02, A.mat('black'), x, 0.262, 0, g));
        A.cyl(0.015, 0.015, 0.084, A.mat('rubber'), 0, 0.282, 0, g, 18).rotation.z = Math.PI / 2;
        A.box(0.014, 0.008, 0.012, A.mat('trig' + id, { color: dc ? 0x3d8bff : 0xff4a3d, roughness: 0.4 }), 0, 0.258, 0.012, g);
        { const TH = A.THREE; const cv = new TH.CatmullRomCurve3([[0.042, 0.282, 0], [0.09, 0.28, -0.03], [0.13, 0.2, -0.08], [0.15, 0.06, -0.12], [0.2, 0.01, -0.2]].map((q) => new TH.Vector3(...q))); A.mesh(new TH.TubeGeometry(cv, 24, 0.006, 8, false), A.mat('black'), 0, 0, 0, g).castShadow = false; }
        const lb = A.label(dc ? 'DC' : 'AC', 0.04, 0.03, { size: 200, bg: dc ? '#1f4f8f' : '#c0392b', fg: '#fff' }); lb.position.set(0, 0.17, 0.021); g.add(lb);
        const it = A.item({ id, name: dc ? ['DC yoke', 'Électroaimant DC'] : ['AC yoke', 'Électroaimant AC'], obj: g, at: off(dc ? -0.55 : -0.75, 0.3), grip: { p: [0, -0.2, -0.02], r: [0, 0, 0] }, info: dc ? ['DC yoke: the field penetrates deeper, finds near-surface flaws too.', 'Électroaimant DC : le champ pénètre plus, trouve aussi les défauts sous-jacents.'] : ['AC yoke: field concentrated at the surface, best for surface-breaking cracks.', 'Électroaimant AC : champ concentré en surface, idéal pour les fissures débouchantes.'],
          onPick: () => { st.yoke = id; const want = cur === 'dc' ? 'ydc' : 'yac'; if (id === want) A.done('yoke'); else A.mistake('equipment', A.L('Yoke not as specified in the job sheet.', 'Électroaimant non conforme à la fiche.'), cur === 'dc' ? A.L('The job asks DC to reach near-surface flaws.', 'La fiche demande du DC pour atteindre les défauts sous-jacents.') : A.L('The job asks AC: best sensitivity to surface cracks.', 'La fiche demande de l’AC : meilleure sensibilité aux fissures débouchantes.'), 'yk' + id); if (!A.isSafe('cable')) A.toast(A.L('Look at the cable and plug first: press F to examine the yoke.', 'Regardez d’abord câble et prise : F pour examiner l’électroaimant.')); },
          use: (A2, f, phase) => { if (phase !== 'down') return; if (f && f.ref && f.ref.id === 'weight') return false; yokeUse(A2, f, it); } });
        return it;
      };
      st.yac = mkYoke('yac', false); st.ydc = mkYoke('ydc', true);
      A.frame((A2) => { const S = window.CYFPS._.S; if (S.examine && (S.examine.id === 'yac' || S.examine.id === 'ydc') && !A2.isSafe('cable')) A2.safe('cable'); });
      // lift-test weight
      const wt = A.group(...off(-0.9, -0.1)); A.box(0.1, 0.08, 0.1, A.mat('wt', { color: 0x444a52, metalness: 0.7 }), 0, 0.04, 0, wt); const wl = A.label(A.L('LIFT TEST', 'PORTANCE'), 0.09, 0.02, { size: 90 }); wl.position.set(0, 0.06, 0.051); wt.add(wl); A.add(wt);
      A.target({ id: 'weight', name: ['Lift-test weight (per job sheet)', 'Masse d’essai de portance (selon fiche)'], obj: wt, prompt: (A2, it) => (it.id === 'yac' || it.id === 'ydc' ? A2.L('lift test', 'essai de portance') : null),
        useOn: (A2, it, f, phase) => { if (phase !== 'down' || (it.id !== 'yac' && it.id !== 'ydc')) return false; A2.sound('buzz'); wt.position.y += 0.05; setTimeout(() => { wt.position.y -= 0.05; }, 1200); A2.toast(A2.L('Lift test passed: the yoke holds the test weight (simulated).', 'Essai de portance réussi : l’électroaimant tient la masse (simulé).'), 'good'); A2.done('lift'); return true; } });
      // field indicator (pie gauge)
      const pg = A.group(); const pie = A.cyl(0.025, 0.025, 0.004, A.mat('pie', { color: 0xb87333, metalness: 0.8, roughness: 0.4 }), 0, 0.002, 0, pg, 24); void pie; const pieLines = A.canvasTex((g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(w / 2 - Math.cos(a) * 60, h / 2 - Math.sin(a) * 60); g.lineTo(w / 2 + Math.cos(a) * 60, h / 2 + Math.sin(a) * 60); g.stroke(); } }, 128, 128);
      const pl = A.mesh(new A.THREE.PlaneGeometry(0.05, 0.05), new A.THREE.MeshBasicMaterial({ map: pieLines, transparent: true, opacity: 0 }), 0, 0.0045, 0, pg); pl.rotation.x = -Math.PI / 2; pl.castShadow = false;
      st.pie = A.item({ id: 'pie', name: ['Field indicator (pie gauge)', 'Indicateur de champ (pie gauge)'], obj: pg, at: off(-0.3, 0.32), info: ['Put it on the part between the poles; lines of particles show a usable field direction and strength.', 'Posez-le sur la pièce entre les pôles ; des lignes de particules montrent un champ utilisable.'] });
      st.pieLines = pl;
      // consumables
      const cleaner = spray(A, 'cleaner', ['Solvent cleaner', 'Nettoyant solvant'], 0xe6e6e6, 0x2266cc, off(0.3, 0.3), ['Degreasing before MT.', 'Dégraissage avant MT.'], (A2, f, dt) => { if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return; P.disc(f.uv, 14, (c, w) => { P.L.wet[c] = Math.min(1, P.L.wet[c] + w * dt * 7); }); });
      void cleaner;
      if (!fluo) spray(A, 'paint', ['White contrast paint', 'Peinture de contraste blanche'], 0xf5f5f5, 0x888888, off(0.37, 0.3), ['A thin white background so black particles are easy to see.', 'Un fond blanc mince pour bien voir les particules noires.'], (A2, f, dt) => {
        if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return;
        if (!A2.isDone('clean')) A2.mistake('preparation', A2.L('Contrast paint on an oily surface.', 'Peinture de contraste sur surface grasse.'), A2.L('It will not stick and may hide flaws.', 'Elle n’adhérera pas et peut masquer les défauts.'), 'paintdirty');
        P.disc(f.uv, 16, (c, w) => { P.L.paint[c] = Math.min(2, P.L.paint[c] + w * dt * 1.8); });
        if (!st.painted && P.bandAvg(P.L.paint, 0.6) > 0.9) { st.painted = true; A2.timer('paint', A2.L('paint drying', 'séchage peinture'), 12, (A3) => { st.paintDry = true; A3.done('paint'); }); }
      });
      st.inkItem = spray(A, 'ink', fluo ? ['Fluorescent magnetic ink', 'Liqueur magnétique fluorescente'] : ['Black magnetic ink', 'Liqueur magnétique noire'], fluo ? 0x2e7d32 : 0x222222, 0xffd400, off(0.44, 0.3), ['Shake before use. Apply while the current is on (continuous method), then stop the flow before switching off.', 'Agiter avant usage. Appliquer pendant que le courant passe (méthode continue), arrêter l’arrosage avant de couper.'], (A2, f, dt) => { if (!f || f.ref !== st.plateT || f.dist > 1.4 || !f.uv) return; inkAt(A2, f.uv, dt); });
      rag(A, off(0.3, -0.3), P, st, { wipe: (A2, f, dt) => { if (!f.uv) return; P.disc(f.uv, 9, (c, w) => { if (P.L.wet[c] > 0.05) P.L.dirt[c] *= Math.max(0, 1 - w * dt * 10); P.L.wet[c] *= 1 - w * dt * 1.2; }); if (!A2.isDone('clean') && P.bandAvg(P.L.dirt, 0.15) < 0.05) A2.done('clean'); } });
      A.flashlight({ at: off(0.15, 0.32) }); ruler(A, off(-0.05, 0.32));
      if (fluo) {
        A.uvLamp({ at: off(0.0, 0.32) }); const b = W.booth; b.light.visible = true;
        A.target({ id: 'switch', name: ['Booth light switch', 'Interrupteur de la cabine'], obj: b.switchObj, act: { label: () => (b.light.visible ? A.L('Switch the booth light off', 'Éteindre la cabine') : A.L('Switch the booth light on', 'Allumer la cabine')), fn: () => { b.light.visible = !b.light.visible; } } });
        A.restore(() => { b.light.visible = true; });
        st.dark = 0; st.paintDry = true; A.done('paint');
        A.frame((A2, dt) => { const dark = b.inside(A2.player) && !b.light.visible; st.dark = dark ? st.dark + dt / 3 : 0; A2.exposure(dark ? 0.16 : 1); const ok = dark && A2.uvOn(); P.mt.emissiveIntensity = ok ? (st.dark >= 1 ? 7 : 2.5) : 0; if (ok && st.dark >= 1 && A2.isDone('mag1') && A2.isDone('mag2')) A2.done('look'); });
      } else A.frame((A2) => { if (A2.flashOn() && A2.isDone('mag1') && A2.isDone('mag2') && !A2.isDone('look')) { const f = A2.focus; if (f && f.ref === st.plateT && f.dist < 1.3) A2.done('look'); } });
      A.frame((A2, dt) => { for (let c = 0; c < P.L.wet.length; c++) if (P.L.wet[c] > 0) P.L.wet[c] = Math.max(0, P.L.wet[c] - dt * 0.05); });

      /* yoke on the part: capture mode */
      const self = this; const TH = A.THREE;
      st.lines = null;
      function yokeUse(A2, f, it) {
        if (f && f.ref && f.ref.id === 'pie' && f.dist <= 1.6) { const lp = P.g.worldToLocal(f.point.clone()); f = { ...f, ref: st.plateT, uv: { x: lp.x / 0.4 + 0.5, y: 0.5 - lp.z / 0.3 } }; }
        if (!f || f.ref !== st.plateT || f.dist > 1.6 || !f.uv) { A2.toast(A2.L('Left click on the weld plate to place the yoke.', 'Clic gauche sur la tôle pour poser l’électroaimant.')); return; }
        if (!A2.isSafe('cable')) A2.mistake('safety', A2.L('Yoke used without checking the cable.', 'Électroaimant utilisé sans vérifier le câble.'), A2.L('Check cable, plug and legs before each use.', 'Vérifiez câble, prise et pôles avant chaque usage.'), 'cable');
        const yaw = A2.player.yaw - P.g.rotation.y; const across = Math.abs(Math.cos(yaw)) > Math.abs(Math.sin(yaw));
        st.placed = { u: f.uv.x, v: f.uv.y, axis: across ? 90 : 0, it };
        A2.scene.attach(it.obj); placeYoke();
        A2.capture({
          handAt: () => it.obj.getWorldPosition(new TH.Vector3()).add(new TH.Vector3(0, 0.2, 0)),
          prompt: () => [[A2.L('Hold left click', 'Maintenir clic gauche'), A2.L('current ON (magnetise)', 'courant (magnétiser)')], [A2.L('Right click / C', 'Clic droit / C'), A2.L('ink from the left hand', 'liqueur de la main gauche')], [A2.L('Mouse', 'Souris'), A2.L('move the yoke', 'déplacer l’électroaimant')], ['T', A2.L('turn 90°', 'tourner de 90°')], ['G / E', A2.L('lift the yoke', 'lever l’électroaimant')]],
          move: (A3, dx, dy) => { if (st.on) return; const p = st.placed; const yw = A3.player.yaw - P.g.rotation.y; const mx = Math.cos(yw) * dx + Math.sin(yw) * dy, mz = -Math.sin(yw) * dx + Math.cos(yw) * dy; p.u = Math.max(0.15, Math.min(0.85, p.u + mx * 0.0012)); p.v = Math.max(0.2, Math.min(0.8, p.v - mz * 0.0016)); placeYoke(); },
          key: (A3, code) => { if (code === 'KeyT') { if (!st.on) { st.placed.axis = st.placed.axis ? 0 : 90; placeYoke(); A3.sound('click'); } return true; } if (code === 'KeyG' || code === 'KeyE') { lift(A3); return true; } if (code === 'KeyC') return false; if (code === 'KeyH' || code === 'KeyM' || code === 'KeyR') return false; return true; },
          click: (A3, down) => { st.on = down; if (down) A3.sound('buzz'); showField(A3, down); },
          alt: (A3, down) => { st.ink = down && !!A3.heldIn('L') && A3.heldIn('L').id === 'ink'; if (down && !st.ink) A3.toast(A3.L('Hold the ink in the left hand (X swaps hands).', 'Tenez la liqueur dans la main gauche (X change de main).')); if (down && st.ink) A3.sound('spray'); }
        });
      }
      function placeYoke() { const p = st.placed; const o = p.it.obj; o.position.copy(P.uvToWorld(p.u, p.v)); o.position.y -= 0.002; o.rotation.set(0, P.g.rotation.y + (p.axis ? Math.PI / 2 : 0), 0); A.look(Math.atan2(-(o.position.x - A.camera.position.x), -(o.position.z - A.camera.position.z)), Math.atan2(o.position.y - A.camera.position.y, Math.hypot(o.position.x - A.camera.position.x, o.position.z - A.camera.position.z)), 0.05); }
      function lift(A3) { st.on = false; st.ink = false; showField(A3, false); A3.capture(null); A3.toHand(st.placed.it); st.placed = null; }
      st.lift = lift;
      function showField(A3, on) {
        if (st.lines) { A3.remove(st.lines); st.lines = null; }
        if (!on || !st.placed) return;
        const pts = []; const p = st.placed; for (let k = -3; k <= 3; k++) { const off2 = k * 0.012; let prev = null; for (let s = 0; s <= 16; s++) { const t = -0.075 + s * 0.15 / 16; const h = 0.025 * Math.sin(Math.PI * s / 16) * (1 - Math.abs(k) / 4) + 0.016; const lp = p.axis ? new TH.Vector3(off2, h, t) : new TH.Vector3(t, h, off2); const wpos = P.g.localToWorld(new TH.Vector3((p.u - 0.5) * 0.4, 0, (0.5 - p.v) * 0.3).add(lp)); if (prev) pts.push(prev, wpos); prev = wpos; } }
        const geo = new TH.BufferGeometry().setFromPoints(pts); st.lines = new TH.LineSegments(geo, new TH.LineBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.8 })); A3.add(st.lines);
      }
      function inkAt(A2, uv, dt) { const now = performance.now() / 1000; P.disc(uv, 16, (c, w) => { P.L.ink[c] = Math.min(1, P.L.ink[c] + w * dt * 1.5); P.L.inkT[c] = now; }); }
      // the physics of particle accumulation while the current flows
      A.frame((A2, dt) => {
        if (!st.placed || !st.on) return;
        const p = st.placed; const now = performance.now() / 1000;
        if (st.ink) inkAt(A2, { x: p.u, y: p.v }, dt);
        if (!st.ink && st.on && !st.inkWarned) { /* current alone does nothing */ }
        const axisRad = p.axis * Math.PI / 180; // field direction in plate uv (0 = along x)
        const inField = (u, v) => { const du = (u - p.u) * 0.4, dv = (v - p.v) * 0.3; const t = p.axis ? dv : du, n = p.axis ? du : dv; return Math.abs(t) <= 0.07 && Math.abs(n) <= 0.045; };
        // coverage of the weld zone for this direction
        for (let j = 0; j < GY; j++) { const v = j / GY; if (!band(v)) continue; for (let i = 0; i < GX; i++) { const c = j * GX + i; if (now - P.L.inkT[c] < 2.5 && inField(i / GX, v)) P.L.cov[c] |= p.axis ? 2 : 1; } }
        // field indicator
        const pie = A2.itemById('pie'); if (pie && !pie.hand) { const lp = P.g.worldToLocal(pie.obj.position.clone()); const u = lp.x / 0.4 + 0.5, v = 0.5 - lp.z / 0.3; if (u > 0 && u < 1 && v > 0 && v < 1 && inField(u, v) && now - P.L.inkT[P.idx(u, v)] < 2.5) { st.pieLines.material.opacity = Math.min(1, st.pieLines.material.opacity + dt); if (st.pieLines.material.opacity > 0.6 && !A2.isDone('field')) A2.done('field'); } }
        // flaws: particles gather where the field crosses them
        for (const f of st.flaws) {
          if (f.sub && st.yoke !== 'ydc') continue;
          let n = 0; for (const c of f.idx) { const i = c % GX, j = Math.floor(c / GX); if (inField(i / GX, j / GY) && now - P.L.inkT[c] < 2.5) n++; }
          if (!n) continue;
          const fd = f.dir < 0 ? null : f.dir * Math.PI / 180; const sens = fd == null ? 0.7 : Math.abs(Math.sin(fd - axisRad));
          if (sens < 0.5) continue;
          const contrast = st.fluo ? 1 : (st.paintDry ? 1 : 0.45);
          f.show = Math.min(1, f.show + dt * 0.6 * sens * (n / f.idx.length) * contrast * (f.sub ? 0.6 : 1)); P.dirty = true;
        }
        const covA = P.bandAvg(P.L.cov, 1) ; void covA;
        let c1 = 0, c2 = 0, nb = 0; for (let j = 0; j < GY; j++) { if (!band(j / GY)) continue; for (let i = 12; i < GX - 12; i++) { nb++; const c = j * GX + i; if (P.L.cov[c] & 1) c1++; if (P.L.cov[c] & 2) c2++; } }
        st.cov = [c1 / nb, c2 / nb];
        if (!A2.isDone('mag1') && c2 / nb > 0.85) { if (!st.paintDry && !fluo) A2.mistake('preparation', A2.L('Ink applied before the contrast paint was dry.', 'Liqueur appliquée avant le séchage de la peinture.'), A2.L('Wet paint mixes with the ink and lowers the contrast.', 'La peinture humide se mêle à la liqueur et réduit le contraste.'), 'wetpaint'); A2.done('mag1'); }
        if (!A2.isDone('mag2') && c1 / nb > 0.85) A2.done('mag2');
      });
      void self;
    },
    onFinding(A) { A.done('rec'); },
    match: (A, f, t) => matchFlaw(f, t),
    truth() { const st = this.st; if (!st) return []; return st.flaws.filter((f) => !f.sub || st.cur === 'dc').map((f) => ({ label: [`${f.label[0]}, ${f.len} mm`, `${f.label[1]}, ${f.len} mm`], type: f.type, world: f.world, pos: f.world[0], value: f.len, tol: 4, unit: 'mm', decision: 'reject', decisionWhy: ['Exercise rule: relevant linear indications are rejected.', 'Règle d’exercice : les indications linéaires pertinentes sont rejetées.'], why: f.sub ? ['DC field reaches below the surface: a broad, fuzzy line of particles.', 'Le champ DC atteint sous la surface : une ligne large et floue de particules.'] : f.dir === 0 ? ['A flaw along the weld only shows with the yoke across the weld (field across the flaw).', 'Un défaut le long de la soudure n’apparaît qu’avec l’électroaimant en travers (champ coupant le défaut).'] : ['A transverse flaw only shows with the yoke along the weld.', 'Un défaut transversal n’apparaît qu’avec l’électroaimant le long de la soudure.'] })); },
    conclusion() { return this.truth().length ? 'rej' : 'acc'; },
    aiContext() { const st = this.st; return `MT ${st.cur.toUpperCase()} yoke required, particles ${st.fluo ? 'fluorescent' : 'black on white contrast'}. Yoke used: ${st.yoke}. Coverage field along weld ${((st.cov || [0, 0])[0] * 100).toFixed(0)}%, across weld ${((st.cov || [0, 0])[1] * 100).toFixed(0)}%.`; },
    assess(A) {
      const st = this.st, L2 = A.L;
      A.check('equipment', st.yoke === (st.cur === 'dc' ? 'ydc' : 'yac'), L2('Yoke per job sheet', 'Électroaimant conforme à la fiche'), '', 2);
      A.check('operation', A.isDone('lift') && A.isDone('field'), L2('Equipment verified (lift test, field indicator)', 'Matériel vérifié (portance, indicateur de champ)'), L2('Never trust a yoke that was not checked.', 'Ne faites jamais confiance à un électroaimant non vérifié.'), 2);
      A.check('technique', A.isDone('mag1') && A.isDone('mag2'), L2('Two perpendicular magnetisations over the whole weld', 'Deux magnétisations perpendiculaires sur toute la soudure'), L2('Each direction only finds flaws lying across its field.', 'Chaque direction ne trouve que les défauts qui coupent son champ.'), 3);
    },
    cleanup(A) { A.exposure(1); }
  });
  function sheetMT(A, cur, fluo) {
    const L2 = A.L;
    return [[L2('Part', 'Pièce'), L2('Butt weld, ferritic steel, as welded', 'Soudure bout à bout, acier ferritique, brute')], [L2('Technique', 'Technique'), cur === 'dc' ? L2('DC yoke, continuous wet method (near-surface flaws included)', 'Électroaimant DC, méthode continue par voie humide (défauts sous-jacents inclus)') : L2('AC yoke, continuous wet method (surface flaws)', 'Électroaimant AC, méthode continue par voie humide (défauts débouchants)')],
      [L2('Particles', 'Particules'), fluo ? L2('Fluorescent ink, UV-A in the dark booth', 'Liqueur fluorescente, UV-A en cabine sombre') : L2('Black ink on white contrast paint, white light', 'Liqueur noire sur peinture de contraste blanche, lumière blanche')],
      [L2('Checks', 'Vérifications'), L2('Cable and plug; lift test on the test weight (per procedure); field indicator on the part', 'Câble et prise ; essai de portance sur la masse (selon procédure) ; indicateur de champ sur la pièce')],
      [L2('Coverage', 'Couverture'), L2('Two magnetisations at about 90° (across and along the weld), overlapping, over the weld + 25 mm', 'Deux magnétisations à environ 90° (en travers et le long de la soudure), avec recouvrement, sur soudure + 25 mm')],
      [L2('Exercise rule', 'Règle d’exercice'), L2('Relevant linear indication → reject.', 'Indication linéaire pertinente → rejet.')],
      [L2('Source', 'Source'), L2('CYCLOPS exercise. Real lift-test values, field strength, light levels and acceptance: approved procedure and code (e.g. ISO 9934-1, ISO 17638, ISO 23278, ASME V Art. 7) — to verify.', 'Exercice CYCLOPS. Valeurs réelles de portance, champ, éclairement et acceptation : procédure approuvée et code (ex. ISO 9934-1, ISO 17638, ISO 23278, ASME V art. 7) — à vérifier.')]];
  }

  /* ======================= VT ======================= */
  window.CYFPS.mission({
    id: 'vt', group: 'CND', dept: 'VT', aiMethod: 'VT', icon: '👁',
    title: ['VT — visual testing of welds', 'VT — contrôle visuel des soudures'],
    desc: ['Light meter, flashlight, magnifier, weld gauge, fillet gauge and rule: inspect a butt weld and a fillet weld, measure and report.', 'Luxmètre, lampe, loupe, jauge de soudure, jauge d’angle et réglet : contrôlez une soudure bout à bout et une soudure d’angle, mesurez et rapportez.'],
    brief: ['Direct visual testing of two welds on the welding-area table. Check the lighting, look from several angles with the flashlight, measure the profile and every imperfection, then report.', 'Contrôle visuel direct de deux soudures sur la table de l’aire de soudage. Vérifiez l’éclairage, regardez sous plusieurs angles avec la lampe, mesurez le profil et chaque imperfection, puis rapportez.'],
    procedure: ['CYCLOPS exercise procedure VT-EX-01 (training values; real values from the approved procedure, e.g. ISO 17637 / ISO 5817 or ASME V Art. 9 — to verify)', 'Procédure d’exercice CYCLOPS VT-EX-01 (valeurs de formation ; valeurs réelles selon la procédure, ex. ISO 17637 / ISO 5817 ou ASME V art. 9 — à vérifier)'],
    spawn: [0, -8.5, 0],
    options: [{ id: 'def', t: ['Imperfections', 'Imperfections'], v: [['random', ['Random (2 to 4)', 'Aléatoire (2 à 4)']], ['all', ['All types', 'Tous les types']]] }],
    safety: [{ id: 'ppe', t: ['Wear PPE (glasses, gloves)', 'Porter les EPI (lunettes, gants)'] }],
    objectives: [
      { id: 'sheet', t: ['Read the WPS / job sheet', 'Lire le DMOS / la fiche'], hint: ['On the table (E).', 'Sur la table (E).'] },
      { id: 'lux', t: ['Check the light on the weld (≥ 500 lx)', 'Vérifier l’éclairement sur la soudure (≥ 500 lx)'], hint: ['Light meter on the weld; switch the flashlight on if it is too dark.', 'Luxmètre sur la soudure ; allumez la lampe si c’est trop sombre.'] },
      { id: 'cap', t: ['Measure the cap height at 3 places on the butt weld', 'Mesurer la surépaisseur en 3 endroits sur la soudure bout à bout'], hint: ['Weld gauge on the cap (left click).', 'Jauge de soudure sur la surépaisseur (clic gauche).'] },
      { id: 'leg', t: ['Measure the fillet leg at 2 places', 'Mesurer la gorge / jambe de l’angle en 2 endroits'], hint: ['Fillet gauge on the fillet weld.', 'Jauge d’angle sur la soudure d’angle.'] },
      { id: 'rec', t: ['Find, measure and record every imperfection', 'Trouver, mesurer et enregistrer chaque imperfection'], optional: true, hint: ['Flashlight at a low angle shows grooves and pores; the magnifier (hold left click) helps for fine cracks.', 'La lampe en lumière rasante montre caniveaux et pores ; la loupe (maintenir clic gauche) aide pour les fines fissures.'] }
    ],
    findingTypes: [['undercut', ['Undercut', 'Caniveau']], ['pore', ['Surface pore(s)', 'Pore(s) en surface']], ['crack', ['Crack', 'Fissure']], ['excess', ['Excess weld metal (reinforcement)', 'Surépaisseur excessive']], ['spatter', ['Spatter', 'Projections']], ['arc', ['Arc strike', 'Coup d’arc']], ['leg', ['Insufficient fillet size', 'Gorge / jambe insuffisante']]],
    decisions: [['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['reject', ['Reject (repair) per the job sheet', 'Rejet (réparation) selon la fiche']], ['record', ['Record / clean up (not an acceptance issue)', 'Enregistrer / nettoyer (pas un critère d’acceptation)']]],
    conclusions: [['acc', ['Welds acceptable', 'Soudures acceptables']], ['rej', ['Repair required', 'Réparation requise']]],
    setup(A, opts) {
      const TH = A.THREE, W = A.W.weld, tb = W.table; const y0 = tb.h;
      const st = this.st = { caps: new Set(), legs: new Set(), lux: false };
      ppeTarget(A, W.ppe);
      // butt weld coupon with a variable cap, along x
      const g = A.group(tb.x - 0.45, y0, tb.z); const pm = A.mat('vtpl', { color: 0x80878e, metalness: 0.7, roughness: 0.45 });
      A.box(0.4, 0.012, 0.14, pm, 0, 0.006, -0.08, g); A.box(0.4, 0.012, 0.14, pm, 0, 0.006, 0.08, g);
      const all = ['undercut', 'pore', 'crack', 'excess', 'spatter', 'arc', 'leg'];
      const kinds = opts.def === 'all' ? all : all.slice().sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 3));
      st.kinds = kinds;
      const exc = kinds.includes('excess') ? { x0: -0.12 + Math.random() * 0.12, len: 0.06 } : null;
      const capH = (x) => 1.8 + 0.4 * Math.sin(x * 40) + (exc && x > exc.x0 && x < exc.x0 + exc.len ? 2.6 * Math.sin(Math.PI * (x - exc.x0) / exc.len) : 0); // mm
      st.capH = capH; st.exc = exc;
      const NX = 80, NY = 10; const geo = new TH.BufferGeometry(); const pos = [], idx = [];
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const x = -0.2 + 0.4 * i / NX, y = -0.012 + 0.024 * j / NY; pos.push(x, 0.012 + capH(x) / 1000 * Math.cos(Math.PI * y / 0.024), y); }
      for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + NY + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      geo.setIndex(idx); geo.setAttribute('position', new TH.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const ripple = A.canvasTex((c, w, h) => { c.fillStyle = '#6d7177'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 6) { c.strokeStyle = 'rgba(40,40,44,.55)'; c.beginPath(); c.ellipse(x, h / 2, 5, h / 2 - 2, 0, -Math.PI / 2, Math.PI / 2); c.stroke(); } }, 512, 64);
      const uvs = []; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) uvs.push(i / NX, j / NY); geo.setAttribute('uv', new TH.Float32BufferAttribute(uvs, 2));
      const bead = A.mesh(geo, new TH.MeshStandardMaterial({ map: ripple, metalness: 0.6, roughness: 0.55 }), 0, 0, 0, g);
      A.add(g); st.butt = A.target({ id: 'butt', name: ['Butt weld', 'Soudure bout à bout'], obj: g,
        measure: { cap: (A2, f) => { const lp = g.worldToLocal(f.point.clone()); if (Math.abs(lp.z) > 0.02) return null; const ucut = st.defs.find((d) => d.k === 'undercut' && Math.abs(lp.x - d.x) < d.len / 2 && Math.abs(lp.z - d.z) < 0.006); if (ucut) return { v: ucut.depth.toFixed(1), unit: 'mm', text: A2.L('undercut depth', 'profondeur du caniveau') }; const h = capH(lp.x); st.caps.add(Math.round(lp.x * 20)); if (st.caps.size >= 3) A2.done('cap'); return { v: h.toFixed(1), unit: 'mm', text: A2.L('cap height (reinforcement)', 'surépaisseur') }; },
          lux: (A2) => luxAt(A2) } });
      // fillet T-joint along x
      const fg = A.group(tb.x + 0.5, y0, tb.z); A.box(0.4, 0.012, 0.16, pm, 0, 0.006, 0, fg); A.box(0.4, 0.1, 0.012, pm, 0, 0.062, -0.006, fg);
      const legReq = 6; const legShort = kinds.includes('leg') ? { x0: -0.05 + Math.random() * 0.1, len: 0.07 } : null;
      const legAt = (x) => (legShort && x > legShort.x0 && x < legShort.x0 + legShort.len ? 4.2 : 6.4 + 0.3 * Math.sin(x * 30));
      st.legAt = legAt; st.legShort = legShort;
      const fgeo = new TH.BufferGeometry(); const fp = []; const fi = [];
      for (let i = 0; i <= 60; i++) { const x = -0.2 + 0.4 * i / 60, l = legAt(x) / 1000; fp.push(x, 0.012, 0, x, 0.012, l, x, 0.012 + l, 0); }
      for (let i = 0; i < 60; i++) { const a = i * 3, b = a + 3; fi.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
      fgeo.setIndex(fi); fgeo.setAttribute('position', new TH.Float32BufferAttribute(fp, 3)); fgeo.computeVertexNormals();
      A.mesh(fgeo, new TH.MeshStandardMaterial({ color: 0x6d7177, metalness: 0.6, roughness: 0.55, side: TH.DoubleSide }), 0, 0, 0.0, fg);
      A.add(fg); st.fillet = A.target({ id: 'fillet', name: ['Fillet weld (T-joint)', 'Soudure d’angle (en T)'], obj: fg, measure: { leg: (A2, f) => { const lp = fg.worldToLocal(f.point.clone()); if (lp.z < -0.002 || lp.z > 0.02 || lp.y > 0.04) return null; st.legs.add(Math.round(lp.x * 20)); if (st.legs.size >= 2) A2.done('leg'); return { v: legAt(lp.x).toFixed(1), unit: 'mm', text: A2.L(`leg length (required ${legReq} mm)`, `longueur de jambe (requis ${legReq} mm)`) }; }, lux: (A2) => luxAt(A2) } });
      function luxAt(A2) { const v = A2.flashOn() ? 820 + Math.round(Math.random() * 60) : 280 + Math.round(Math.random() * 30); if (v >= 500) { st.lux = true; A2.done('lux'); } else A2.toast(A2.L('Below 500 lx: add light (flashlight).', 'Moins de 500 lx : ajoutez de la lumière (lampe).')); return { v, unit: 'lx', text: A2.L('illuminance on the weld', 'éclairement sur la soudure') }; }
      // imperfections (decals whose visibility depends on the light and distance)
      st.defs = []; st.decals = [];
      const tex = {
        undercut: A.canvasTex((c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createLinearGradient(0, h * 0.3, 0, h * 0.7); gr.addColorStop(0, 'rgba(20,20,22,0)'); gr.addColorStop(0.5, 'rgba(15,15,18,.95)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); c.fillStyle = gr; c.fillRect(4, h * 0.3, w - 8, h * 0.4); }, 256, 32),
        pore: A.canvasTex((c, w, h) => { c.clearRect(0, 0, w, h); [[0.2, 0.5, 9], [0.5, 0.35, 6], [0.75, 0.6, 8]].forEach(([x, y, r]) => { const gr = c.createRadialGradient(x * w, y * h, 1, x * w, y * h, r); gr.addColorStop(0, 'rgba(5,5,5,1)'); gr.addColorStop(0.7, 'rgba(20,20,20,.9)'); gr.addColorStop(1, 'rgba(160,160,160,.0)'); c.fillStyle = gr; c.beginPath(); c.arc(x * w, y * h, r, 0, 7); c.fill(); }); }, 128, 64),
        crack: A.canvasTex((c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(8,8,8,1)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 4); for (let y = 4; y < h - 4; y += 6) c.lineTo(w / 2 + (Math.random() - 0.5) * 8, y); c.stroke(); }, 32, 128),
        arc: A.canvasTex((c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(20,20,25,1)'); gr.addColorStop(0.4, 'rgba(70,60,90,.8)'); gr.addColorStop(1, 'rgba(150,150,150,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }, 64, 64)
      };
      const add = (k, parent, p, w, h, rot = 0) => { const m = new TH.Mesh(new TH.PlaneGeometry(w, h), new TH.MeshStandardMaterial({ map: tex[k], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.3, roughness: 0.9 })); m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(...p); parent.add(m); st.decals.push(m); return m; };
      for (const k of kinds) {
        if (k === 'undercut') { const x = -0.1 + Math.random() * 0.15, len = 0.03 + Math.random() * 0.02, z = 0.0125; const depth = 0.6 + Math.round(Math.random() * 6) / 10; add('undercut', g, [x, 0.0125, z], len, 0.004); st.defs.push({ k, type: 'undercut', x, z, len, depth, parent: g, value: depth, tol: 0.3, decision: depth > 0.5 ? 'reject' : 'accept', label: [`Undercut ${Math.round(len * 1000)} mm long, ${depth.toFixed(1)} mm deep`, `Caniveau de ${Math.round(len * 1000)} mm, ${depth.toFixed(1)} mm de profondeur`] }); }
        else if (k === 'pore') { const x = 0.05 + Math.random() * 0.1; add('pore', g, [x, 0.0125 + capH(x) / 1000, 0], 0.016, 0.008); st.defs.push({ k, type: 'pore', x, z: 0, parent: g, decision: 'reject', value: null, label: ['Surface pores on the cap (3, about 1.5 mm)', 'Pores en surface de la surépaisseur (3, environ 1,5 mm)'] }); }
        else if (k === 'crack') { const x = -0.17 + Math.random() * 0.05; add('crack', g, [x, 0.0125 + capH(x) / 1000, 0], 0.003, 0.012); st.defs.push({ k, type: 'crack', x, z: 0, parent: g, decision: 'reject', value: 10, tol: 4, label: ['Transverse crack on the cap, about 10 mm', 'Fissure transversale sur la surépaisseur, environ 10 mm'] }); }
        else if (k === 'excess') st.defs.push({ k, type: 'excess', x: exc.x0 + exc.len / 2, z: 0, parent: g, decision: 'reject', value: +(capH(exc.x0 + exc.len / 2)).toFixed(1), tol: 0.5, label: [`Excess reinforcement up to ${capH(exc.x0 + exc.len / 2).toFixed(1)} mm (limit 3 mm)`, `Surépaisseur excessive jusqu’à ${capH(exc.x0 + exc.len / 2).toFixed(1)} mm (limite 3 mm)`] });
        else if (k === 'spatter') { const x = -0.15 + Math.random() * 0.3; for (let i = 0; i < 6; i++) { const s = A.sph(0.0016, A.mat('spat', { color: 0x3a3a3c, metalness: 0.7 }), x + (Math.random() - 0.5) * 0.04, 0.013, 0.03 + Math.random() * 0.05, g); s.scale.y = 0.6; } st.defs.push({ k, type: 'spatter', x, z: 0.055, parent: g, decision: 'record', label: ['Spatter on the parent metal', 'Projections sur le métal de base'] }); }
        else if (k === 'arc') { const x = -0.15 + Math.random() * 0.3; add('arc', g, [x, 0.0125, -0.06], 0.012, 0.012); st.defs.push({ k, type: 'arc', x, z: -0.06, parent: g, decision: 'reject', label: ['Arc strike on the parent metal', 'Coup d’arc sur le métal de base'] }); }
        else if (k === 'leg') st.defs.push({ k, type: 'leg', x: legShort.x0 + legShort.len / 2, z: 0.003, y: 0.015, parent: fg, decision: 'reject', value: 4.2, tol: 0.5, label: [`Fillet leg 4.2 mm over ${Math.round(legShort.len * 1000)} mm (6 mm required)`, `Jambe de 4,2 mm sur ${Math.round(legShort.len * 1000)} mm (6 mm requis)`] });
      }
      st.defs.forEach((d) => { d.world = [d.parent.localToWorld(new TH.Vector3(d.x, d.y != null ? d.y : 0.0135 + (d.parent === g && Math.abs(d.z) < 0.013 ? capH(d.x) / 1000 : 0), d.z))]; });
      // visibility depends on light and distance
      A.frame((A2) => { const cam = A2.camera.position; st.decals.forEach((m) => { const p = m.getWorldPosition(new TH.Vector3()); const d = p.distanceTo(cam); const k = A2.flashOn() ? 1 : 0.35; m.material.opacity = Math.max(0.12, Math.min(1, k * (1.6 - d))); }); });
      // tools
      const off = (dx, dz) => [tb.x + dx, y0, tb.z + dz];
      const docObj = A.box(0.21, 0.003, 0.297, A.mat('paper', { color: 0xf8f8f2 }), ...off(-1.05, -0.3)); A.add(docObj);
      docTarget(A, docObj, ['WPS / job sheet VT-EX-01', 'DMOS / fiche VT-EX-01'], sheetVT(A), () => A.done('sheet'));
      A.flashlight({ at: off(-1.0, 0.35) });
      const mk = (id, name, kind, col, at, info) => { const gg = A.group(); A.box(0.08, 0.004, 0.05, A.mat('gm' + id, { color: col, metalness: 0.8, roughness: 0.3 }), 0, 0.002, 0, gg); A.box(0.01, 0.03, 0.004, A.mat('steel'), 0.03, 0.017, 0, gg); return A.meter({ id, kind, name, at, obj: gg, info }); };
      mk('gauge', ['Weld gauge (cap height / undercut)', 'Jauge de soudure (surépaisseur / caniveau)'], 'cap', 0xc8c8c8, off(-0.9, 0.35), ['Measures cap height and undercut depth at the point you click.', 'Mesure la surépaisseur et la profondeur de caniveau au point cliqué.']);
      mk('fgauge', ['Fillet gauge', 'Jauge d’angle'], 'leg', 0xb0b8c0, off(-0.8, 0.35), ['Measures the fillet leg length.', 'Mesure la longueur de jambe de l’angle.']);
      const lm = A.group(); A.box(0.07, 0.03, 0.12, A.mat('lux', { color: 0x222222 }), 0, 0.015, 0, lm); A.box(0.04, 0.002, 0.03, A.mat('screen'), 0, 0.031, -0.02, lm);
      A.meter({ id: 'luxm', kind: 'lux', name: ['Light meter', 'Luxmètre'], at: off(-0.7, 0.35), obj: lm, info: ['Measures the illuminance on the surface.', 'Mesure l’éclairement sur la surface.'] });
      ruler(A, off(-0.6, 0.35));
      const mg = A.group(); A.mesh(new TH.TorusGeometry(0.035, 0.005, 8, 24), A.mat('black'), 0, 0.005, 0, mg).rotation.x = Math.PI / 2; A.mesh(new TH.CircleGeometry(0.034, 24), A.mat('glass'), 0, 0.005, 0, mg).rotation.x = -Math.PI / 2; A.box(0.012, 0.008, 0.09, A.mat('black'), 0, 0.005, 0.075, mg);
      A.item({ id: 'mag', name: ['Magnifier ×4', 'Loupe ×4'], obj: mg, at: off(-0.45, 0.35), grip: { p: [0, -0.02, -0.06], r: [1.2, 0, 0] }, hold: true, info: ['Hold the left button to look through it.', 'Maintenez le clic gauche pour regarder au travers.'], usePrompt: () => A.L('hold to magnify', 'maintenir pour grossir'), use: (A2, f, phase) => { A2.fov(phase === 'up' ? 68 : 17); } });
    },
    onMeasure(A, kind, t, r) { if (kind === 'len') A.done('rec'); },
    onFinding(A) { A.done('rec'); },
    match: (A, f, t) => !!f.pos && t.world[0].distanceTo(f.pos) < (t.type === 'excess' || t.type === 'leg' ? 0.05 : t.type === 'spatter' ? 0.05 : 0.025),
    truth() { const st = this.st; if (!st) return []; return st.defs.map((d) => ({ label: d.label, type: d.type, world: d.world, pos: d.world[0], value: d.value, tol: d.tol, unit: 'mm', decision: d.decision, decisionWhy: ['Exercise rules of the job sheet (not code values).', 'Règles d’exercice de la fiche (pas des valeurs du code).'] })); },
    conclusion() { return this.st.defs.some((d) => d.decision === 'reject') ? 'rej' : 'acc'; },
    aiContext() { const st = this.st; return `VT of a butt weld and a fillet weld. Cap measured at ${st.caps.size} places, fillet leg at ${st.legs.size}. Light checked: ${st.lux}.`; },
    assess(A) { const L2 = A.L; A.check('preparation', this.st.lux, L2('Lighting checked (≥ 500 lx)', 'Éclairement vérifié (≥ 500 lx)'), L2('Visual testing needs enough light on the surface.', 'Le contrôle visuel exige assez de lumière sur la surface.'), 2); A.check('technique', A.isDone('cap') && A.isDone('leg'), L2('Weld profile measured (cap and fillet)', 'Profil de soudure mesuré (surépaisseur et angle)'), '', 2); },
    cleanup(A) { A.fov(68); }
  });
  function sheetVT(A) {
    const L2 = A.L;
    return [[L2('Welds', 'Soudures'), L2('Butt weld plate 12 mm, fillet weld T-joint, required leg 6 mm', 'Tôle bout à bout 12 mm, soudure d’angle en T, jambe requise 6 mm')], [L2('Conditions', 'Conditions'), L2('Direct VT, eye within about 600 mm, angle > 30°, illuminance ≥ 500 lx (exercise value)', 'VT direct, œil à environ 600 mm, angle > 30°, éclairement ≥ 500 lx (valeur d’exercice)')],
      [L2('Measure', 'Mesurer'), L2('Cap height at 3 places, fillet leg at 2 places, every imperfection (length, depth)', 'Surépaisseur en 3 endroits, jambe en 2 endroits, chaque imperfection (longueur, profondeur)')],
      [L2('Exercise rules', 'Règles d’exercice'), L2('Crack, arc strike, surface pore → reject. Undercut > 0.5 mm → reject. Reinforcement > 3 mm → reject. Fillet leg < 6 mm → reject. Spatter → record and remove.', 'Fissure, coup d’arc, pore débouchant → rejet. Caniveau > 0,5 mm → rejet. Surépaisseur > 3 mm → rejet. Jambe < 6 mm → rejet. Projections → enregistrer et retirer.')],
      [L2('Source', 'Source'), L2('CYCLOPS exercise. Real limits come from the code and its quality level (e.g. ISO 5817, AWS D1.1, ASME VIII) and the procedure — to verify.', 'Exercice CYCLOPS. Les limites réelles viennent du code et de son niveau de qualité (ex. ISO 5817, AWS D1.1, ASME VIII) et de la procédure — à vérifier.')]];
  }
  window.CYFPS_SURF = { makeFlaws, band };
}());
