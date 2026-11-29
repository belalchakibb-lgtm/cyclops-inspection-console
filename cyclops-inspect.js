/* CYCLOPS inspection jobs in the 3D virtual plant (cyclops-plant.js).
   Choose the discipline (VT, PT, MT, UT, RT, APVG, APL, APE), what to inspect, then do the inspection step by step:
   preparation, settings, the 3D tools on the part, the inspection view (developer, particles, film, A-scan,
   thickness grid, thermal image, rope, meters), marking the indications, the decision and a report.
   Each job draws a random hidden condition (sometimes none). A method only sees what it physically can, and
   procedure mistakes (short dwell, over-washing, one yoke direction, no calibration, film too light…) make real
   indications disappear. Values come from the CYCLOPS courses (marked "to verify"); accept/reject limits are
   exercise job-sheet values, not code values. Training simulation, never a certification.
   window.CYINSPECT = { open(api), close() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (v) => (Array.isArray(v) ? v[L(0, 1)] : v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const r1 = (v) => Math.round(v * 10) / 10;
  const css = `
.cyin { position: absolute; top: 0; right: 0; bottom: 0; width: min(430px, 100%); background: var(--bg); border-left: 1px solid var(--line); display: grid; grid-template-rows: auto 1fr; z-index: 3; box-shadow: -10px 0 30px rgba(0,0,0,.35); }
.cyin-head { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: var(--panel); border-bottom: 1px solid var(--line); }
.cyin-head b { flex: 1; font-size: .98rem; } .cyin-head button { padding: 5px 9px; }
.cyin-body { overflow: auto; padding: 12px; }
.cyin h3 { margin: 4px 0 8px; font-size: 1.05rem; } .cyin p { margin: 6px 0; line-height: 1.45; }
.cyin-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; }
.cyin-grid button { display: grid; gap: 3px; text-align: left; padding: 10px; border-radius: 10px; align-content: start; }
.cyin-grid i { font-style: normal; font-size: 1.5rem; } .cyin-grid small { color: var(--muted); font-size: 11.5px; line-height: 1.35; }
.cyin-list { display: grid; gap: 8px; } .cyin-list button { text-align: left; padding: 10px 12px; border-radius: 10px; } .cyin-list small { display: block; color: var(--muted); }
.cyin-prog { height: 6px; background: rgba(255,255,255,.08); border-radius: 99px; overflow: hidden; margin: 4px 0 10px; } .cyin-prog i { display: block; height: 100%; background: var(--accent); }
.cyin-step { color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .03em; }
.cyin-opts { display: grid; gap: 6px; margin: 8px 0; } .cyin-opts button { text-align: left; padding: 9px 11px; border-radius: 9px; font-weight: 600; }
.cyin-opts button.ok { background: #1e7a4a; border-color: #2fae6b; color: #fff; } .cyin-opts button.ko { background: #8e2b2b; border-color: #c0392b; color: #fff; }
.cyin-fb { border-left: 4px solid var(--blue); background: rgba(61,169,255,.08); padding: 7px 10px; border-radius: 6px; margin: 8px 0; font-size: 14px; }
.cyin-fb.bad { border-color: #e0a526; background: rgba(224,165,38,.09); }
.cyin-go { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 800; padding: 10px 16px; }
.cyin-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; align-items: center; }
.cyin canvas { width: 100%; border-radius: 8px; border: 1px solid var(--line); touch-action: none; display: block; background: #222; }
.cyin-sheet { border: 1px dashed var(--line); border-radius: 8px; padding: 8px 10px; font-size: 13px; background: rgba(255,255,255,.02); }
.cyin-sheet b { color: #ffd27a; }
.cyin-note { color: var(--muted); font-size: 12px; }
.cyin-bar { height: 12px; border-radius: 99px; background: rgba(255,255,255,.08); overflow: hidden; } .cyin-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, var(--blue), var(--accent)); }
.cyin-tbl { width: 100%; border-collapse: collapse; font-size: 13px; } .cyin-tbl td, .cyin-tbl th { border-bottom: 1px solid var(--line); padding: 5px 4px; text-align: left; }
.cyin-tbl input[type=checkbox] { width: 18px; height: 18px; }
.cyin-rep li { margin: 5px 0; } .cyin-ok { color: #8ff0b8; } .cyin-ko { color: #ffb0b0; } .cyin-mid { color: #ffd27a; }
.cyin-min { position: absolute; right: 10px; top: 10px; z-index: 3; }
.cypl-v:has(.cyin) .cypl-pad { right: auto; left: 10px; } .cypl-v:has(.cyin) .cypl-tip { display: none; }
@media (max-width: 760px) { .cypl-v:has(.cyin) .cypl-pad { bottom: auto; top: 10px; } .cyin { top: auto; left: 0; width: 100%; height: 58%; border-left: 0; border-top: 1px solid var(--line); box-shadow: 0 -10px 30px rgba(0,0,0,.35); } .cyin.small { height: 46px; overflow: hidden; } }
`;
  const style = () => { if (!document.getElementById('cyin-css')) { const s = document.createElement('style'); s.id = 'cyin-css'; s.textContent = css; document.head.appendChild(s); } };

  /* ======================= disciplines and targets ======================= */
  const DISC = () => [
    ['VT', '👁', L('Visual testing', 'Contrôle visuel'), L('Light, distance, gauges, what the eye can see', 'Éclairage, distance, jauges, ce que l’œil peut voir')],
    ['PT', '🧪', L('Penetrant testing', 'Ressuage'), L('Surface-breaking flaws on any non-porous metal', 'Défauts débouchants sur tout métal non poreux')],
    ['MT', '🧲', L('Magnetic particles', 'Magnétoscopie'), L('Surface and near-surface flaws in ferromagnetic steel', 'Défauts de surface et sous-surface dans l’acier ferromagnétique')],
    ['UT', '📟', L('Ultrasonic testing', 'Ultrasons'), L('Wall thickness, and internal flaws in welds', 'Épaisseurs, et défauts internes des soudures')],
    ['RT', '☢️', L('Radiography', 'Radiographie'), L('Volumetric flaws on film, with radiation safety', 'Défauts volumiques sur film, avec radioprotection')],
    ['APVG', '🛢', L('Pressure equipment', 'Appareils à pression'), L('Periodic inspection and hydrotest of the vessel', 'Inspection périodique et épreuve du réservoir')],
    ['APL', '🏗', L('Lifting equipment', 'Appareils de levage'), L('Hook, rope, brakes, limits and load tests', 'Crochet, câble, freins, fins de course et essais de charge')],
    ['APE', '⚡', L('Electrical installations', 'Installations électriques'), L('Thermography, lockout, insulation tests', 'Thermographie, consignation, mesures d’isolement')]
  ];
  // camera: point, distance, pitch, yaw
  const TG = {
    spool: { p: [10, 1, 7.3], cam: [[10, 1, 7.25], 1.5, 0.22, 0], name: () => L('Butt weld on the pipe spool (carbon steel, 12 mm)', 'Soudure bout à bout du tronçon (acier carbone, 12 mm)'), n: [0, 0, 1] },
    nozzle: { p: [-10, 3.26, -2.7], cam: [[-10, 3.3, -2.8], 1.7, 0.6, 0.12], name: () => L('Nozzle-to-shell weld on the vessel', 'Soudure piquage-virole du réservoir'), n: [0, 0.96, 0.28] },
    shell: { p: [-9.6, 1.5, -2.2], cam: [[-9.7, 1.5, -2.3], 2.6, 0.12, 0.25], name: () => L('Vessel shell near the saddle (corrosion survey)', 'Virole du réservoir près de la selle (relevé de corrosion)'), n: [0, -0.7, 0.71] },
    vessel: { p: [-11, 2.2, -3], cam: [[-11, 2.2, -3], 9, 0.28, 0.2], name: () => L('Pressure vessel: periodic inspection', 'Appareil à pression : inspection périodique') },
    crane: { p: [0.6, 2.5, 8], cam: [[0.6, 2.6, 8], 6, 0.2, 0.25], name: () => L('Gantry crane: periodic examination', 'Portique : vérification périodique') },
    panel: { p: [-11, 1.3, 7.3], cam: [[-11, 1.3, 7.3], 4.2, 0.12, 0], name: () => L('Low-voltage panel: inspection', 'Armoire basse tension : inspection') }
  };

  /* ======================= weld flaws and what each method can see ======================= */
  const FLAW = {
    crackL: { n: ['Longitudinal crack at the toe', 'Fissure longitudinale au pied'], type: 'linear', surf: true, crack: true },
    crackT: { n: ['Transverse crack', 'Fissure transversale'], type: 'linear', surf: true, crack: true },
    undercut: { n: ['Undercut', 'Caniveau'], type: 'linear', surf: true },
    poreS: { n: ['Surface porosity', 'Porosités débouchantes'], type: 'rounded', surf: true },
    poreI: { n: ['Internal porosity', 'Porosités internes'], type: 'rounded', surf: false },
    slag: { n: ['Slag inclusion', 'Inclusion de laitier'], type: 'linear', surf: false },
    lof: { n: ['Lack of side-wall fusion', 'Manque de fusion latéral'], type: 'linear', surf: false, crack: true },
    ip: { n: ['Incomplete root penetration', 'Manque de pénétration à la racine'], type: 'linear', surf: false, crack: true }
  };
  // Returns how strongly the flaw shows (0 = not at all) with this method and the way the job was done.
  function shows(method, f, flags) {
    const k = f.k;
    if (method === 'VT') return k === 'undercut' || k === 'poreS' ? 1 : k === 'crackL' && f.open ? 0.8 : 0;
    if (method === 'PT') {
      if (!FLAW[k].surf) return 0;
      if (flags.dirty) return 0;                                  // paint / spatter left: the penetrant cannot enter
      let v = 1;
      if (flags.shortDwell) v = FLAW[k].crack ? 0 : 0.45;         // tight cracks need the full dwell
      if (flags.overwash) v = FLAW[k].crack ? 0 : v * 0.3;        // spraying the remover washes cracks out
      if (flags.thickDev) v *= 0.45;                              // a thick developer masks fine indications
      return v;
    }
    if (method === 'MT') {
      if (!FLAW[k].surf && k !== 'slag') return 0;
      if (k === 'slag') return f.depth <= 2 ? 0.5 : 0;            // only just under the surface
      if (k === 'crackL') return flags.across ? 1 : 0;            // field must cross the crack
      if (k === 'crackT') return flags.along ? 1 : 0;
      return flags.across || flags.along ? (k === 'undercut' ? 0.7 : 0.55) : 0;
    }
    if (method === 'UT') return { crackL: 1, crackT: 0.7, lof: 1, ip: 1, slag: 0.8, poreI: 0.35, poreS: 0.25, undercut: 0 }[k] || 0;
    if (method === 'RT') { if (flags.badFilm) return 0; return { poreS: 1, poreI: 1, slag: 1, ip: 1, undercut: 0.8, lof: 0.5, crackL: 0.45, crackT: 0.35 }[k] || 0; }
    return 0;
  }
  // Exercise job sheet (not a code): any crack, lack of fusion or incomplete penetration, a linear indication over
  // 4 mm, a rounded one over 3 mm or more than 4 in a group, undercut deeper than 0.5 mm.
  function rejectable(f) {
    if (FLAW[f.k].crack) return true;
    if (f.k === 'undercut') return f.depthU > 0.5;
    if (f.k === 'poreS' || f.k === 'poreI') return f.size > 3 || f.count > 4;
    return f.len > 4;
  }
  const SHEET = () => `<div class="cyin-sheet">📄 <b>${L('Exercise job sheet', 'Fiche de travail d’exercice')}</b> — ${L('reject: any crack, lack of fusion or incomplete penetration; linear indication > 4 mm; rounded indication > 3 mm or more than 4 in a group; undercut deeper than 0.5 mm. These are exercise values, not code values: on a real job, the governing code and the approved procedure set them.', 'rejet : toute fissure, manque de fusion ou de pénétration ; indication linéaire > 4 mm ; indication arrondie > 3 mm ou plus de 4 groupées ; caniveau plus profond que 0,5 mm. Ce sont des valeurs d’exercice, pas des valeurs de code : sur un vrai chantier, le code applicable et la procédure approuvée les fixent.')}</div>`;

  // A random weld condition. Pools by target; 20 % of welds are clean.
  function weldScenario(target) {
    const pool = target === 'nozzle' ? ['crackL', 'crackT', 'undercut', 'poreS', 'slag', 'lof'] : ['crackL', 'crackT', 'undercut', 'poreS', 'poreI', 'slag', 'lof', 'ip'];
    const n = Math.random() < 0.2 ? 0 : Math.random() < 0.6 ? 1 : 2;
    const chosen = shuffle(pool).slice(0, n);
    const slots = shuffle([18, 52, 86]); // mm along the 120 mm window, so they never overlap
    return chosen.map((k, i) => {
      const x = slots[i] + rnd(-4, 4);
      const f = { k, x, open: Math.random() < 0.5 };
      if (k === 'crackL') Object.assign(f, { len: r1(rnd(8, 22)), depth: r1(rnd(1.5, 4)), side: pickOne([-1, 1]) });
      if (k === 'crackT') Object.assign(f, { len: r1(rnd(5, 9)), depth: r1(rnd(1, 3)) });
      if (k === 'undercut') Object.assign(f, { len: r1(rnd(10, 25)), depthU: pickOne([0.3, 0.4, 0.7, 0.9]), side: pickOne([-1, 1]) });
      if (k === 'poreS') Object.assign(f, { count: pickOne([2, 3, 6]), size: pickOne([1.5, 2, 3.5]), len: 6 });
      if (k === 'poreI') Object.assign(f, { count: pickOne([3, 5, 7]), size: pickOne([1.5, 2.5, 3.5]), len: 8, depth: r1(rnd(4, 8)) });
      if (k === 'slag') Object.assign(f, { len: r1(rnd(5, 14)), depth: r1(rnd(3, 8)) });
      if (k === 'lof') Object.assign(f, { len: r1(rnd(10, 25)), depth: r1(rnd(3, 8)), side: pickOne([-1, 1]) });
      if (k === 'ip') Object.assign(f, { len: r1(rnd(12, 30)), depth: 11 });
      return f;
    });
  }

  /* ======================= drawing the inspection views ======================= */
  const VW = 600, VH = 260, MM = VW / 120;            // 120 mm of weld across the view
  const CY = VH / 2, BEAD = 36;                         // weld cap centre and half-width in px (~14 mm wide)
  const toeY = (side) => CY + side * BEAD;
  function noise(g, a, seed = 7) { let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(0,0,0,${r() * a})`; g.fillRect(r() * VW, r() * VH, 2, 2); g.fillStyle = `rgba(255,255,255,${r() * a})`; g.fillRect(r() * VW, r() * VH, 1, 1); } }
  function weldBase(g) {
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#7d8288'); bg.addColorStop(1, '#6a6f75'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(0, i * 7); g.lineTo(VW, i * 7 + 20); g.stroke(); }
    const bead = g.createLinearGradient(0, CY - BEAD, 0, CY + BEAD); bead.addColorStop(0, '#5f5a52'); bead.addColorStop(.45, '#9a948a'); bead.addColorStop(1, '#55514a'); g.fillStyle = bead; g.fillRect(0, CY - BEAD, VW, BEAD * 2);
    g.strokeStyle = 'rgba(40,36,30,.55)'; g.lineWidth = 1.5; for (let x = -20; x < VW + 20; x += 9) { g.beginPath(); g.arc(x, CY, BEAD - 2, -1.05, 1.05); g.stroke(); }
    noise(g, 0.12);
  }
  function jag(g, x0, y0, len, horiz, seed) { let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.beginPath(); g.moveTo(x0, y0); for (let t = 0; t <= len; t += 6) { const j = (r() - 0.5) * 5; if (horiz) g.lineTo(x0 + t, y0 + j); else g.lineTo(x0 + j, y0 + t); } g.stroke(); }
  // Where each flaw is on the view, in px, for marking: { x, y, r }
  function spotOf(f) {
    const x = f.x * MM;
    if (f.k === 'crackL' || f.k === 'undercut' || f.k === 'lof') return { x: x + f.len * MM / 2, y: f.k === 'lof' ? toeY(f.side) - f.side * 6 : toeY(f.side), r: Math.max(26, f.len * MM / 2) };
    if (f.k === 'crackT') return { x, y: CY, r: 26 };
    if (f.k === 'ip') return { x: x + f.len * MM / 2, y: CY, r: Math.max(26, f.len * MM / 2) };
    return { x: x + 12, y: CY + (f.k === 'slag' ? 8 : 0), r: 28 };
  }
  // VT: what the eye sees on the bare weld
  function drawVT(g, s) {
    weldBase(g);
    g.fillStyle = 'rgba(205,205,200,.9)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(30 + (i * 97) % 560, (i % 2 ? CY - BEAD - 14 : CY + BEAD + 16) + (i * 13) % 20, 2 + (i % 3), 0, 7); g.fill(); } // spatter: not a flaw here
    for (const f of s.flaws) {
      const v = shows('VT', f, s.flags); if (!v) continue;
      const x = f.x * MM;
      if (f.k === 'undercut') { g.strokeStyle = `rgba(18,16,14,${0.4 + f.depthU * 0.5})`; g.lineWidth = 2 + f.depthU * 3; g.beginPath(); g.moveTo(x, toeY(f.side)); g.lineTo(x + f.len * MM, toeY(f.side)); g.stroke(); }
      if (f.k === 'poreS') for (let i = 0; i < f.count; i++) { g.fillStyle = 'rgba(10,10,10,.85)'; g.beginPath(); g.arc(x + 4 + i * 6, CY - 8 + (i % 3) * 9, f.size * 1.3, 0, 7); g.fill(); }
      if (f.k === 'crackL') { g.strokeStyle = 'rgba(8,8,8,.8)'; g.lineWidth = 1.6; jag(g, x, toeY(f.side), f.len * MM, true, 11); }
    }
  }
  // PT: red bleed-out on the white developer
  function drawPT(g, s) {
    g.fillStyle = s.flags.thickDev ? '#f4f2ee' : '#ecebe6'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = 'rgba(120,110,100,.10)'; g.fillRect(0, CY - BEAD, VW, BEAD * 2);
    if (!s.flags.overwash) { g.fillStyle = 'rgba(220,40,60,.06)'; g.fillRect(0, CY - BEAD - 3, VW, 6); g.fillRect(0, CY + BEAD - 3, VW, 6); } // light background along the toes
    noise(g, 0.04, 3);
    for (const f of s.flaws) {
      const v = shows('PT', f, s.flags); if (!v) continue;
      const x = f.x * MM, red = (a) => `rgba(205,20,45,${a * v})`;
      if (f.k === 'crackL') { g.strokeStyle = red(0.9); g.lineWidth = 3.2; jag(g, x, toeY(f.side), f.len * MM, true, 11); g.strokeStyle = red(0.25); g.lineWidth = 9; jag(g, x, toeY(f.side), f.len * MM, true, 11); }
      if (f.k === 'crackT') { g.strokeStyle = red(0.9); g.lineWidth = 3; jag(g, x, CY - f.len * MM / 2, f.len * MM, false, 5); g.strokeStyle = red(0.22); g.lineWidth = 9; jag(g, x, CY - f.len * MM / 2, f.len * MM, false, 5); }
      if (f.k === 'undercut') { g.strokeStyle = red(0.55); g.lineWidth = 6; g.beginPath(); g.moveTo(x, toeY(f.side)); g.lineTo(x + f.len * MM, toeY(f.side)); g.stroke(); }
      if (f.k === 'poreS') for (let i = 0; i < f.count; i++) { const gr = g.createRadialGradient(x + 4 + i * 6, CY - 8 + (i % 3) * 9, 0, x + 4 + i * 6, CY - 8 + (i % 3) * 9, f.size * 3.2); gr.addColorStop(0, red(0.95)); gr.addColorStop(1, red(0)); g.fillStyle = gr; g.beginPath(); g.arc(x + 4 + i * 6, CY - 8 + (i % 3) * 9, f.size * 3.2, 0, 7); g.fill(); }
    }
  }
  // MT: black particles on white contrast paint
  function drawMT(g, s) {
    g.fillStyle = '#eeeeea'; g.fillRect(0, 0, VW, VH); g.fillStyle = 'rgba(120,120,120,.12)'; g.fillRect(0, CY - BEAD, VW, BEAD * 2); noise(g, 0.05, 9);
    let seed = 4; const rr = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(20,20,20,.25)'; g.fillRect(rr() * VW, rr() * VH, 1, 1); } // particles in the background
    for (const f of s.flaws) {
      const v = shows('MT', f, s.flags); if (!v) continue;
      const x = f.x * MM, ink = (a) => `rgba(12,12,12,${a * v})`;
      if (f.k === 'crackL') { g.strokeStyle = ink(0.95); g.lineWidth = 3; jag(g, x, toeY(f.side), f.len * MM, true, 11); }
      if (f.k === 'crackT') { g.strokeStyle = ink(0.95); g.lineWidth = 3; jag(g, x, CY - f.len * MM / 2, f.len * MM, false, 5); }
      if (f.k === 'undercut') { g.strokeStyle = ink(0.45); g.lineWidth = 5; g.beginPath(); g.moveTo(x, toeY(f.side)); g.lineTo(x + f.len * MM, toeY(f.side)); g.stroke(); }
      if (f.k === 'poreS') for (let i = 0; i < f.count; i++) { g.fillStyle = ink(0.7); g.beginPath(); g.arc(x + 4 + i * 6, CY - 8 + (i % 3) * 9, f.size * 1.8, 0, 7); g.fill(); }
      if (f.k === 'slag') { g.strokeStyle = ink(0.35); g.lineWidth = 8; g.beginPath(); g.moveTo(x, CY + 8); g.lineTo(x + f.len * MM, CY + 10); g.stroke(); }
    }
  }
  // RT: the developed film on a viewer (more metal = lighter)
  function drawRT(g, s) {
    const d = s.density; const base = Math.round(clamp01(1 - (d - 1) / 3.2) * 120) + 20;
    g.fillStyle = `rgb(${base},${base},${base + 4})`; g.fillRect(0, 0, VW, VH);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, CY - BEAD, VW, BEAD * 2);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, CY - 6, VW, 12);
    noise(g, 0.06, 21);
    if (s.flags.iqi) { g.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 7; i++) { g.lineWidth = 3.2 - i * 0.4; g.beginPath(); g.moveTo(20 + i * 10, VH - 60); g.lineTo(20 + i * 10, VH - 18); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '11px sans-serif'; g.fillText('IQI', 18, VH - 64); }
    g.fillStyle = 'rgba(255,255,255,.65)'; g.font = 'bold 13px monospace'; g.fillText('SP-04  W1  12mm', VW - 150, 22);
    for (const f of s.flaws) {
      const v = shows('RT', f, s.flags); if (!v) continue;
      const x = f.x * MM, dark = (a) => `rgba(0,0,0,${a * v})`;
      if (f.k === 'poreS' || f.k === 'poreI') for (let i = 0; i < f.count; i++) { g.fillStyle = dark(0.75); g.beginPath(); g.arc(x + 4 + i * 6, CY - 10 + (i % 3) * 10, f.size * 1.5, 0, 7); g.fill(); }
      if (f.k === 'slag') { g.fillStyle = dark(0.6); g.beginPath(); g.ellipse(x + f.len * MM / 2, CY + 8, f.len * MM / 2, 4, 0.05, 0, 7); g.fill(); }
      if (f.k === 'ip') { g.strokeStyle = dark(0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(x, CY); g.lineTo(x + f.len * MM, CY); g.stroke(); }
      if (f.k === 'lof') { g.strokeStyle = dark(0.6); g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, toeY(f.side) - f.side * 6); g.lineTo(x + f.len * MM, toeY(f.side) - f.side * 6); g.stroke(); }
      if (f.k === 'undercut') { g.strokeStyle = dark(0.4); g.lineWidth = 4; g.beginPath(); g.moveTo(x, toeY(f.side)); g.lineTo(x + f.len * MM, toeY(f.side)); g.stroke(); }
      if (f.k === 'crackL') { g.strokeStyle = dark(0.7); g.lineWidth = 1.3; jag(g, x, toeY(f.side), f.len * MM, true, 11); }
      if (f.k === 'crackT') { g.strokeStyle = dark(0.7); g.lineWidth = 1.3; jag(g, x, CY - f.len * MM / 2, f.len * MM, false, 5); }
    }
  }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  /* ======================= state ======================= */
  let api = null, root = null;
  const st = { job: null, s: null, i: 0, log: [], picked: null, scoreMax: 0, score: 0 };
  function close() { if (api) { api.onPick(null); try { api.clear(); } catch { /* scene gone */ } if (api.ir()) api.setIR(false); } if (root) root.remove(); root = null; st.job = null; }
  function open(a) {
    api = a; style(); close(); api = a;
    const host = api.host(); if (!host) return;
    root = document.createElement('div'); root.className = 'cyin';
    root.innerHTML = `<div class="cyin-head"><b>🧰 ${L('Inspection jobs', 'Travaux d’inspection')}</b><button type="button" data-in="min" aria-label="${esc(L('Fold the panel', 'Replier le panneau'))}">▾</button><button type="button" data-in="home">🏭 ${L('Plant menu', 'Menu unité')}</button></div><div class="cyin-body"></div>`;
    host.appendChild(root);
    root.querySelector('[data-in="home"]').addEventListener('click', () => { close(); api.home(); });
    root.querySelector('[data-in="min"]').addEventListener('click', (e) => { root.classList.toggle('small'); e.target.textContent = root.classList.contains('small') ? '▴' : '▾'; });
    chooseDiscipline();
  }
  const body = () => root.querySelector('.cyin-body');

  function chooseDiscipline() {
    st.job = null; api.onPick(null); api.clear(); if (api.ir()) api.setIR(false); api.flyTo('overview');
    body().innerHTML = `<h3>${L('1. What do you inspect with?', '1. Avec quoi inspectez-vous ?')}</h3><div class="cyin-grid">${DISC().map(([k, i, t, d]) => `<button type="button" data-d="${k}"><i>${i}</i><b>${k}</b><span>${esc(t)}</span><small>${esc(d)}</small></button>`).join('')}</div>
<p class="cyin-note">${L('Each job hides a random condition — sometimes nothing. Only the right method, done the right way, finds it.', 'Chaque travail cache un état aléatoire — parfois rien. Seule la bonne méthode, bien appliquée, le trouve.')}</p>`;
    body().querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => chooseTarget(b.dataset.d)));
  }
  function chooseTarget(d) {
    const jobs = JOBS.filter((j) => j.disc === d);
    if (jobs.length === 1) { startJob(jobs[0]); return; }
    body().innerHTML = `<h3>${L('2. What do you inspect?', '2. Qu’inspectez-vous ?')}</h3><div class="cyin-list">${jobs.map((j, i) => `<button type="button" data-j="${i}"><b>${esc(j.title())}</b><small>${esc(TG[j.target].name())}</small></button>`).join('')}</div><div class="cyin-row"><button type="button" data-back>← ${L('Back', 'Retour')}</button></div>`;
    body().querySelectorAll('[data-j]').forEach((b) => b.addEventListener('click', () => startJob(jobs[Number(b.dataset.j)])));
    body().querySelector('[data-back]').addEventListener('click', chooseDiscipline);
  }

  function startJob(job) {
    st.job = job; st.i = 0; st.log = []; st.score = 0; st.scoreMax = 0;
    st.s = { flags: {}, marks: [], notes: [], ...job.scenario(), ...(forced || {}) };
    forced = null;
    api.clear(); if (api.ir()) api.setIR(false);
    const c = TG[job.target].cam; api.flyToPoint(c[0], c[1], c[2], c[3]);
    st.steps = job.steps(st.s);
    drawStep();
  }

  /* ======================= step engine ======================= */
  function points(ok, max, text) { st.scoreMax += max; st.score += ok; if (text) st.log.push({ ok: ok >= max, text }); }
  function next() { st.i++; api.onPick(null); if (st.i >= st.steps.length) report(); else drawStep(); }
  function frame(stepHtml) {
    const n = st.steps.length, s = st.steps[st.i];
    body().innerHTML = `<div class="cyin-step">${esc(st.job.disc)} · ${esc(st.job.title())} · ${L('step', 'étape')} ${st.i + 1}/${n}</div><div class="cyin-prog"><i style="width:${(st.i) / n * 100}%"></i></div><h3>${esc(T2(s.t))}</h3>${stepHtml}`;
  }
  const nextBtn = (label) => `<div class="cyin-row"><button type="button" class="cyin-go" data-next>${label || L('Next step →', 'Étape suivante →')}</button></div>`;
  const bindNext = () => { const b = body().querySelector('[data-next]'); if (b) b.addEventListener('click', next); };

  function drawStep() {
    const s = st.steps[st.i];
    if (s.enter) s.enter(st.s, api);
    ({ choice: stepChoice, act: stepAct, wait: stepWait, mark: stepMark, decide: stepDecide, grid: stepGrid, scan: stepScan, gauge: stepGauge, meter: stepMeter, info: stepInfo, tap: stepTap }[s.kind])(s);
  }

  // A question with one right answer; the answer can change how the job goes (flags).
  function stepChoice(s) {
    const order = s.keep ? s.opts.map((o, i) => [o, i]) : shuffle(s.opts.map((o, i) => [o, i]));
    let chosen = null;
    const draw = () => {
      frame(`${s.q ? `<p>${esc(T2(s.q))}</p>` : ''}<div class="cyin-opts">${order.map(([o, i]) => `<button type="button" data-o="${i}" class="${chosen == null ? '' : o.ok ? 'ok' : i === chosen ? 'ko' : ''}" ${chosen == null ? '' : 'disabled'}>${esc(T2(o.t))}</button>`).join('')}</div>
${chosen != null ? `<div class="cyin-fb ${s.opts[chosen].ok ? '' : 'bad'}">${s.opts[chosen].ok ? '✅' : '⚠️'} ${esc(T2(s.opts[chosen].why || s.why || ''))}${!s.opts[chosen].ok && s.why ? ` ${esc(T2(s.why))}` : ''}</div>${nextBtn()}` : ''}${s.foot ? s.foot(st.s) : ''}`);
      body().querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
        chosen = Number(b.dataset.o); const o = s.opts[chosen];
        if (o.set) o.set(st.s, api);
        points(o.ok ? 10 : 0, 10, (o.ok ? '' : '✗ ') + T2(s.t) + ': ' + T2(o.t));
        draw();
      }));
      bindNext();
    };
    draw();
  }
  // Doing something on the part (spray, place the yoke, expose…): shows it in 3D.
  function stepAct(s) {
    let done = false;
    const draw = () => {
      frame(`<p>${esc(T2(s.q))}</p>${done ? `<div class="cyin-fb">✅ ${esc(T2(s.done || ['Done.', 'Fait.']))}</div>${nextBtn()}` : `<div class="cyin-row"><button type="button" class="cyin-go" data-act>${esc(T2(s.btn))}</button></div>`}`);
      const a = body().querySelector('[data-act]'); if (a) a.addEventListener('click', () => { s.run(st.s, api); done = true; draw(); });
      bindNext();
    };
    draw();
  }
  // Tap the right place on the part in 3D.
  function stepTap(s) {
    let done = false, tries = 0;
    const draw = (msg) => {
      frame(`<p>${esc(T2(s.q))}</p><p class="cyin-note">👆 ${L('Tap the part in the 3D view.', 'Touchez la pièce dans la vue 3D.')}</p>${msg ? `<div class="cyin-fb ${done ? '' : 'bad'}">${esc(msg)}</div>` : ''}${done ? nextBtn() : `<div class="cyin-row"><button type="button" data-skip>${L('I cannot find it', 'Je ne trouve pas')}</button></div>`}`);
      bindNext();
      const sk = body().querySelector('[data-skip]'); if (sk) sk.addEventListener('click', () => { done = true; points(0, 10, '✗ ' + T2(s.t)); api.onPick(null); api.flyToPoint(s.at(st.s), 1.4, 0.3); draw(T2(s.miss || ['Here it is.', 'C’est ici.'])); });
    };
    api.onPick((p) => {
      if (done) return;
      const at = s.at(st.s), d = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]);
      if (d <= (s.r || 0.35)) { done = true; api.onPick(null); points(tries ? 5 : 10, 10, (tries ? '~ ' : '') + T2(s.t)); if (s.run) s.run(st.s, api); draw(T2(s.ok || ['Right place.', 'Bon endroit.'])); }
      else { tries++; draw(T2(s.no || ['Not there. Look again.', 'Pas là. Regardez encore.'])); }
    });
    draw();
  }
  // Time passing (dwell, development, exposure…), accelerated.
  function stepWait(s) {
    frame(`<p>${esc(T2(s.q))}</p><div class="cyin-bar"><i></i></div><p class="cyin-note" data-w>${esc(T2(s.label(st.s)))}</p>`);
    const bar = body().querySelector('.cyin-bar i'), t0 = performance.now(), secs = s.secs || 3;
    const tick = () => { if (!root || st.steps[st.i] !== s) return; const k = Math.min(1, (performance.now() - t0) / (secs * 1000)); bar.style.width = k * 100 + '%'; if (k < 1) requestAnimationFrame(tick); else { if (s.run) s.run(st.s, api); body().insertAdjacentHTML('beforeend', `<div class="cyin-fb">✅ ${esc(T2(s.done || ['Time is up.', 'Temps écoulé.']))}</div>${nextBtn()}`); bindNext(); } };
    requestAnimationFrame(tick);
  }
  // Information card (job sheet, nameplate, documents)
  function stepInfo(s) { frame(`${s.html(st.s)}${nextBtn()}`); bindNext(); }

  // The inspection view: find and mark every indication.
  function stepMark(s) {
    const items = s.items(st.s);   // [{ x, y, r, id }]
    const marks = [];
    const draw = (finished) => {
      frame(`<p>${esc(T2(s.q))}</p><canvas width="${VW}" height="${VH}" aria-label="${esc(L('Inspection view', 'Vue d’inspection'))}"></canvas>
<p class="cyin-note">${finished ? '' : L('Tap each indication you see. Tap a mark again to remove it.', 'Touchez chaque indication que vous voyez. Touchez à nouveau une marque pour l’enlever.')} ${s.scale ? '· ' + esc(T2(s.scale)) : ''}</p>
${finished ? '' : `<div class="cyin-row"><button type="button" class="cyin-go" data-done>${L('I have marked everything', 'J’ai tout marqué')} (${marks.length})</button></div>`}<div data-res></div>`);
      const cv = body().querySelector('canvas'), g = cv.getContext('2d');
      const paint = () => {
        s.render(g, st.s);
        for (const m of marks) { g.strokeStyle = finished ? (m.hit ? '#2fd27a' : '#ff5a5a') : '#3da9ff'; g.lineWidth = 3; g.beginPath(); g.arc(m.x, m.y, 16, 0, 7); g.stroke(); }
        if (finished) for (const it of items) if (!marks.some((m) => m.hit === it)) { g.setLineDash([6, 5]); g.strokeStyle = '#ffd24a'; g.lineWidth = 2.5; g.beginPath(); g.arc(it.x, it.y, it.r, 0, 7); g.stroke(); g.setLineDash([]); }
      };
      paint();
      if (finished) return;
      cv.addEventListener('click', (e) => {
        const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * VW / r.width, y = (e.clientY - r.top) * VH / r.height;
        const near = marks.findIndex((m) => Math.hypot(m.x - x, m.y - y) < 18);
        if (near >= 0) marks.splice(near, 1); else marks.push({ x, y });
        paint(); body().querySelector('[data-done]').textContent = `${L('I have marked everything', 'J’ai tout marqué')} (${marks.length})`;
      });
      body().querySelector('[data-done]').addEventListener('click', () => {
        // each indication is found by the nearest mark inside its area
        for (const m of marks) m.hit = items.find((it) => Math.hypot(it.x - m.x, it.y - m.y) <= it.r && !marks.some((o) => o !== m && o.hit === it)) || null;
        const hits = items.filter((it) => marks.some((m) => m.hit === it)), falseCalls = marks.filter((m) => !m.hit).length;
        st.s.found = hits.map((h) => h.id); st.s.falseCalls = falseCalls;
        const miss = items.length - hits.length;
        st.scoreMax += items.length * 20 + 10; st.score += hits.length * 20 + Math.max(0, 10 - falseCalls * 10);
        st.log.push({ ok: !miss && !falseCalls, text: `${L('Indications marked', 'Indications marquées')}: ${hits.length}/${items.length}${falseCalls ? ` · ${falseCalls} ${L('false call(s)', 'fausse(s) alerte(s)')}` : ''}` });
        draw(true);
        body().querySelector('[data-res]').innerHTML = `<div class="cyin-fb ${miss || falseCalls ? 'bad' : ''}">${items.length ? `${L('Visible indications', 'Indications visibles')}: ${items.length} · ${L('found', 'trouvées')}: ${hits.length}${miss ? ` · ${L('missed (yellow)', 'manquées (jaune)')}: ${miss}` : ''}` : L('No relevant indication was visible with this method.', 'Aucune indication pertinente n’était visible avec cette méthode.')}${falseCalls ? ` · ${falseCalls} ${L('false call(s) in red', 'fausse(s) alerte(s) en rouge')}` : ''}</div>${nextBtn()}`;
        bindNext();
      });
    };
    draw(false);
  }

  // The disposition: accept, reject, or other.
  function stepDecide(s) {
    const right = s.right(st.s);
    let chosen = null;
    const draw = () => {
      frame(`${s.q ? `<p>${esc(T2(s.q))}</p>` : ''}${s.sheet ? s.sheet(st.s) : ''}<div class="cyin-opts">${s.opts.map(([k, t]) => `<button type="button" data-k="${k}" class="${chosen == null ? '' : k === right ? 'ok' : k === chosen ? 'ko' : ''}" ${chosen == null ? '' : 'disabled'}>${esc(T2(t))}</button>`).join('')}</div>${chosen != null ? `<div class="cyin-fb ${chosen === right ? '' : 'bad'}">${chosen === right ? '✅' : '⚠️'} ${esc(T2(s.why(st.s, right)))}</div>${nextBtn(L('See the report →', 'Voir le rapport →'))}` : ''}`);
      body().querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.k; st.s.decision = chosen; points(chosen === right ? 30 : 0, 30, `${chosen === right ? '' : '✗ '}${L('Decision', 'Décision')}: ${T2(s.opts.find((o) => o[0] === chosen)[1])}`); draw(); }));
      bindNext();
    };
    draw();
  }

  /* ---------- UT thickness grid ---------- */
  function stepGrid(s) {
    const S = st.s, cols = 6, rows = 4, W = VW, H = 300;
    const cell = (c, r) => S.grid[r * cols + c];
    const draw = () => {
      frame(`<p>${esc(T2(s.q))}</p><canvas width="${W}" height="${H}"></canvas><p class="cyin-note" data-g>${L('Tap a grid point to put the probe on it.', 'Touchez un point de la grille pour y poser la sonde.')}</p><div class="cyin-row"><span data-min></span><button type="button" class="cyin-go" data-gdone ${S.read.size >= cols * rows * 0.75 ? '' : 'disabled'}>${L('Survey finished', 'Relevé terminé')}</button></div>`);
      const cv = body().querySelector('canvas'), g = cv.getContext('2d');
      const paint = () => {
        g.fillStyle = '#c9ccc5'; g.fillRect(0, 0, W, H); noise(g, 0.05, 5);
        g.fillStyle = 'rgba(140,70,25,.35)'; g.beginPath(); g.ellipse(W * 0.72, H * 0.68, 90, 55, 0, 0, 7); g.fill(); // rust stain over the thin area
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x = 50 + c * 100, y = 45 + r * 70, k = r * cols + c, read = S.read.get(k);
          g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke();
          g.fillStyle = '#222'; g.font = '11px sans-serif'; g.fillText(`${String.fromCharCode(65 + r)}${c + 1}`, x - 9, y - 14);
          if (read != null) { g.fillStyle = read < S.tmin ? '#c0392b' : read < S.nominal - 1 ? '#d68910' : '#1e8449'; g.font = 'bold 15px monospace'; g.fillText(read.toFixed(1), x - 15, y + 26); }
        }
        if (S.probeAt != null) { const c = S.probeAt % cols, r = Math.floor(S.probeAt / cols); g.fillStyle = 'rgba(30,30,30,.85)'; g.fillRect(50 + c * 100 - 12, 45 + r * 70 - 12, 24, 24); }
      };
      paint();
      const upd = () => { const vals = [...S.read.values()]; body().querySelector('[data-min]').textContent = vals.length ? `${L('Points', 'Points')}: ${vals.length}/${cols * rows} · min ${Math.min(...vals).toFixed(1)} mm` : ''; const d = body().querySelector('[data-gdone]'); d.disabled = S.read.size < cols * rows * 0.75; };
      upd();
      cv.addEventListener('click', (e) => {
        const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
        const c = Math.round((x - 50) / 100), r = Math.round((y - 45) / 70); if (c < 0 || c >= cols || r < 0 || r >= rows) return;
        const k = r * cols + c; S.probeAt = k;
        const true_ = cell(c, r), shown = r1(true_ * (S.flags.badCal ? S.calError : 1) + rnd(-0.05, 0.05));
        S.read.set(k, shown); paint(); upd();
        body().querySelector('[data-g]').textContent = `${String.fromCharCode(65 + r)}${c + 1}: ${shown.toFixed(1)} mm`;
      });
      body().querySelector('[data-gdone]').addEventListener('click', () => {
        const vals = [...S.read.values()]; S.measuredMin = Math.min(...vals); S.trueMin = Math.min(...S.grid);
        const minIdx = S.grid.indexOf(S.trueMin); S.foundThin = S.read.has(minIdx) || [...S.read.keys()].some((k) => Math.abs(S.grid[k] - S.trueMin) < 0.3);
        points(S.foundThin ? 20 : 0, 20, `${S.foundThin ? '' : '✗ '}${L('Thinnest area measured', 'Zone la plus mince mesurée')}: ${S.measuredMin.toFixed(1)} mm`);
        next();
      });
    };
    draw();
  }

  /* ---------- UT angle-beam scan with A-scan ---------- */
  function stepScan(s) {
    const S = st.s, T = 12, ang = S.angle || 60, tan = Math.tan(ang * Math.PI / 180), cos = Math.cos(ang * Math.PI / 180);
    const W = VW, PH = 150, AH = 190;   // plan view (probe position) + A-scan
    const maxPath = 2.2 * T / cos;       // screen range in mm of sound path
    const recs = [];
    let probe = { x: 60, y: 30 };       // x: mm along the weld, y: mm from the weld centre line
    const echoes = () => {
      const out = [];
      // root geometry: a small echo along the whole weld when the beam reaches the root (non-relevant)
      const yRoot = T * tan, dRoot = Math.abs(probe.y - yRoot);
      if (dRoot < 7) out.push({ path: T / cos, amp: 0.18 * Math.exp(-dRoot * dRoot / 18), id: 'root' });
      for (const f of S.flaws) {
        const v = shows('UT', f, S.flags); if (!v) continue;
        const inX = probe.x >= f.x - 3 && probe.x <= f.x + (f.len || 6) + 3; if (!inX) continue;
        const d = f.k === 'ip' ? T - 0.5 : f.depth;
        for (const leg of [d * tan, (2 * T - d) * tan]) {
          const dy = Math.abs(probe.y - leg); if (dy > 8) continue;
          const path = (leg === d * tan ? d : 2 * T - d) / cos;
          const amp = v * (f.k === 'poreI' || f.k === 'poreS' ? 0.35 : f.k === 'slag' ? 0.6 : 1) * S.flawGain[f.k] * Math.exp(-dy * dy / 14);
          out.push({ path, amp, id: f.k, f });
        }
      }
      return out;
    };
    const dac = (path) => 0.8 * Math.exp(-path / (maxPath * 0.9));   // reference curve from the side-drilled holes
    const draw = () => {
      frame(`<p>${esc(T2(s.q))}</p><canvas width="${W}" height="${PH + AH}"></canvas><p class="cyin-note" data-sc>${L('Drag on the plan (top) to move the probe along and away from the weld. Watch the A-scan.', 'Glissez sur le plan (haut) pour déplacer la sonde le long de la soudure et en vous éloignant. Regardez l’A-scan.')}</p>
<div class="cyin-row"><button type="button" data-rec>📍 ${L('Record this echo', 'Enregistrer cet écho')}</button><span class="cyin-note" data-n>${recs.length} ${L('recorded', 'enregistré(s)')}</span><button type="button" class="cyin-go" data-sdone>${L('Scan finished', 'Balayage terminé')}</button></div>`);
      const cv = body().querySelector('canvas'), g = cv.getContext('2d');
      const paint = () => {
        // plan view: weld along x, probe front facing the weld
        g.fillStyle = '#2b3138'; g.fillRect(0, 0, W, PH); g.fillStyle = '#6f675c'; g.fillRect(0, 8, W, 22); g.fillStyle = '#9aa0a6'; g.font = '11px sans-serif'; g.fillText(L('weld', 'soudure'), 6, 24);
        for (let mm = 0; mm <= 120; mm += 20) { g.fillStyle = '#7e8a96'; g.fillText(mm + ' mm', mm * MM + 2, PH - 4); }
        for (const r of recs) { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(r.x * MM, 19 + r.y * 1.4, 4, 0, 7); g.fill(); }
        const px = probe.x * MM, py = 19 + probe.y * 1.4; g.fillStyle = '#3da9ff'; g.fillRect(px - 10, py - 7, 20, 14); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px, py - 7); g.lineTo(px - 5, py - 13); g.lineTo(px + 5, py - 13); g.fill();
        g.fillStyle = '#c7d2de'; g.fillText(`${L('probe', 'sonde')} ${ang}° · ${L('distance to weld', 'distance à la soudure')} ${probe.y.toFixed(0)} mm`, W - 260, PH - 4);
        // A-scan
        const top = PH; g.fillStyle = '#071b12'; g.fillRect(0, top, W, AH); g.strokeStyle = 'rgba(80,200,120,.15)'; for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(i * W / 10, top); g.lineTo(i * W / 10, top + AH); g.stroke(); g.beginPath(); g.moveTo(0, top + i * AH / 10); g.lineTo(W, top + i * AH / 10); g.stroke(); }
        if (S.flags.dac) { g.strokeStyle = '#e0a526'; g.setLineDash([6, 4]); g.beginPath(); for (let x = 0; x <= W; x += 6) { const p = x / W * maxPath; const y = top + AH - 8 - dac(p) * (AH - 20); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]); g.fillStyle = '#e0a526'; g.fillText('DAC', W - 34, top + 14); }
        const ech = echoes(); g.strokeStyle = '#4dff8a'; g.lineWidth = 1.5; g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const p = x / W * maxPath; let a = 0.02 + Math.random() * 0.03 + (x < 16 ? 0.9 : 0); // initial pulse, then grass
          for (const e of ech) a += e.amp * Math.exp(-Math.pow((p - e.path) / 0.8, 2));
          const y = top + AH - 8 - Math.min(1, a) * (AH - 20); x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke(); g.lineWidth = 1;
        const best = ech.sort((a, b) => b.amp - a.amp)[0];
        if (best && best.amp > 0.06) { const db = S.flags.dac ? 20 * Math.log10(best.amp / dac(best.path)) : null; g.fillStyle = '#d7ffe6'; g.fillText(`${L('sound path', 'parcours')} ${best.path.toFixed(1)} mm · ${L('depth', 'prof.')} ${(best.path * cos > T ? 2 * T - best.path * cos : best.path * cos).toFixed(1)} mm${db != null ? ` · ${db >= 0 ? '+' : ''}${db.toFixed(1)} dB / DAC` : ''}`, 10, top + 16); }
        return best;
      };
      let cur = paint();
      const move = (e) => { const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * (PH + AH) / b.height; if (y > PH) return; probe = { x: Math.max(0, Math.min(120, x / MM)), y: Math.max(5, Math.min(75, (y - 19) / 1.4)) }; cur = paint(); };
      let down = false; cv.addEventListener('pointerdown', (e) => { down = true; cv.setPointerCapture(e.pointerId); move(e); }); cv.addEventListener('pointermove', (e) => { if (down) move(e); }); cv.addEventListener('pointerup', () => { down = false; });
      body().querySelector('[data-rec]').addEventListener('click', () => {
        if (!cur || cur.amp < 0.06) { recs.push({ x: probe.x, y: probe.y, id: null }); } else recs.push({ x: probe.x, y: probe.y, id: cur.id, amp: cur.amp, path: cur.path });
        body().querySelector('[data-n]').textContent = `${recs.length} ${L('recorded', 'enregistré(s)')}`; paint();
      });
      body().querySelector('[data-sdone]').addEventListener('click', () => {
        const real = S.flaws.filter((f) => shows('UT', f, S.flags) > 0);
        const found = real.filter((f) => recs.some((r) => r.id === f.k)), roots = recs.filter((r) => r.id === 'root').length, empty = recs.filter((r) => !r.id).length;
        S.found = found.map((f) => f.k); S.rootCalls = roots;
        st.scoreMax += real.length * 20 + 10; st.score += found.length * 20 + Math.max(0, 10 - (roots + empty) * 5);
        st.log.push({ ok: found.length === real.length && !roots, text: `${L('Reflectors found', 'Réflecteurs trouvés')}: ${found.length}/${real.length}${roots ? ` · ${roots} ${L('root-geometry echo(es) recorded as flaws', 'écho(s) de géométrie de racine pris pour des défauts')}` : ''}` });
        next();
      });
    };
    draw();
  }

  /* ---------- pressure gauge (hydrotest) ---------- */
  function stepGauge(s) {
    const S = st.s;
    frame(`<p>${esc(T2(s.q))}</p><canvas width="${VW}" height="240"></canvas><p class="cyin-note" data-gt></p><div data-gq></div>`);
    const cv = body().querySelector('canvas'), g = cv.getContext('2d'), test = S.testP, max = Math.ceil(test * 1.6 / 5) * 5;
    const t0 = performance.now(), rise = 4000, hold = 5000;
    const pressure = (t) => { if (t < rise) return test * t / rise; const h = Math.min(t - rise, hold); return S.leak ? test - (test * 0.08) * (h / hold) : test - 0.05 * (h / hold); };
    const tick = () => {
      if (!root || st.steps[st.i] !== s) return;
      const t = performance.now() - t0, p = pressure(t);
      g.fillStyle = '#101820'; g.fillRect(0, 0, VW, 240);
      const cx = 140, cy = 125, R = 100; g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 4; g.stroke();
      for (let v = 0; v <= max; v += 5) { const a = Math.PI * 0.75 + (v / max) * Math.PI * 1.5; g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); g.lineTo(cx + Math.cos(a) * (R - 18), cy + Math.sin(a) * (R - 18)); g.stroke(); g.fillStyle = '#222'; g.font = '11px sans-serif'; g.fillText(String(v), cx + Math.cos(a) * (R - 32) - 7, cy + Math.sin(a) * (R - 32) + 4); }
      const a = Math.PI * 0.75 + (p / max) * Math.PI * 1.5; g.strokeStyle = '#c0392b'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (R - 20), cy + Math.sin(a) * (R - 20)); g.stroke();
      g.fillStyle = '#111'; g.font = 'bold 13px sans-serif'; g.fillText('bar', cx - 10, cy + 40);
      // pressure / time chart
      g.strokeStyle = '#3da9ff'; g.lineWidth = 2; g.beginPath(); const X0 = 290, Y0 = 210, CW = 290, CH = 170;
      for (let k = 0; k <= Math.min(t, rise + hold); k += 80) { const x = X0 + k / (rise + hold) * CW, y = Y0 - pressure(k) / max * CH; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.strokeRect(X0, Y0 - CH, CW, CH); g.fillStyle = '#c7d2de'; g.font = '11px sans-serif'; g.fillText(L('pressure over time (hold)', 'pression dans le temps (maintien)'), X0, Y0 + 16);
      const y = Y0 - test / max * CH; g.setLineDash([4, 4]); g.strokeStyle = '#e0a526'; g.beginPath(); g.moveTo(X0, y); g.lineTo(X0 + CW, y); g.stroke(); g.setLineDash([]);
      body().querySelector('[data-gt]').textContent = `${p.toFixed(1)} bar · ${t < rise ? L('raising the pressure slowly…', 'montée lente en pression…') : t < rise + hold ? L('holding: watch the gauge and walk around the vessel', 'maintien : surveillez le manomètre et faites le tour du réservoir') : L('hold finished', 'maintien terminé')}`;
      if (t < rise + hold) requestAnimationFrame(tick); else s.after(S);
    };
    if (S.leak) api.add(dripMesh());
    requestAnimationFrame(tick);
  }
  function dripMesh() { const T = api.THREE(); const g = new T.Group(); for (let i = 0; i < 5; i++) { const d = new T.Mesh(new T.SphereGeometry(0.02, 8, 6), new T.MeshStandardMaterial({ color: 0x8fc8ff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.85 })); d.position.set(-9.62, 4.0 - i * 0.12, -2.95); g.add(d); } return g; }

  /* ---------- meters / readings table (APE insulation, APL functions) ---------- */
  function stepMeter(s) {
    const S = st.s, rows = s.rows(S), flagged = new Set(), measured = new Set();
    const draw = (done) => {
      frame(`<p>${esc(T2(s.q))}</p><table class="cyin-tbl"><tr><th>${esc(T2(s.cols[0]))}</th><th>${esc(T2(s.cols[1]))}</th><th>${esc(T2(s.cols[2]))}</th></tr>${rows.map((r, i) => `<tr><td>${esc(T2(r.name))}</td><td>${measured.has(i) ? `<b>${esc(r.show)}</b>` : `<button type="button" data-m="${i}">${esc(T2(s.btn))}</button>`}</td><td><input type="checkbox" data-f="${i}" ${flagged.has(i) ? 'checked' : ''} ${measured.has(i) && !done ? '' : 'disabled'} aria-label="${esc(T2(s.cols[2]))}">${done ? (r.bad ? ' ❌' : ' ✅') : ''}</td></tr>`).join('')}</table>
${s.sheet ? `<p class="cyin-note">${esc(T2(s.sheet))}</p>` : ''}${done ? '' : `<div class="cyin-row"><button type="button" class="cyin-go" data-mdone ${measured.size === rows.length ? '' : 'disabled'}>${L('Readings checked', 'Relevés vérifiés')}</button></div>`}<div data-mres></div>`);
      body().querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { measured.add(Number(b.dataset.m)); draw(false); }));
      body().querySelectorAll('[data-f]').forEach((c) => c.addEventListener('change', () => { if (c.checked) flagged.add(Number(c.dataset.f)); else flagged.delete(Number(c.dataset.f)); }));
      const d = body().querySelector('[data-mdone]');
      if (d) d.addEventListener('click', () => {
        const right = rows.every((r, i) => r.bad === flagged.has(i));
        rows.forEach((r, i) => { if (r.bad) S.bad.push(r); });
        points(right ? 20 : 0, 20, `${right ? '' : '✗ '}${T2(s.t)}: ${rows.filter((r, i) => r.bad === flagged.has(i)).length}/${rows.length} ${L('judged right', 'bien jugés')}`);
        draw(true);
        body().querySelector('[data-mres]').innerHTML = `<div class="cyin-fb ${right ? '' : 'bad'}">${right ? '✅' : '⚠️'} ${esc(T2(s.explain(S, rows)))}</div>${nextBtn()}`; bindNext();
      });
    };
    draw(false);
  }

  /* ======================= 3D helpers for the jobs ======================= */
  function coat(color, alpha, w, h, tgt, label) {
    const T = api.THREE(); if (st.s.coat) api.remove(st.s.coat.parent || st.s.coat);
    if (tgt === 'spool') {
      // a film that follows the pipe and the weld cap, over the front of the joint and 15 cm each side
      const mt = new T.MeshStandardMaterial({ color, transparent: true, opacity: alpha, roughness: 0.9, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const g = new T.Group();
      const band = new T.Mesh(new T.CylinderGeometry(0.304, 0.304, 0.3, 48, 1, true, -1.1, 2.2), mt); band.rotation.z = Math.PI / 2; band.position.set(10, 1, 7); g.add(band);
      // the whole weld cap ring
      const cap = new T.Mesh(new T.TorusGeometry(0.312, 0.043, 10, 64), mt); cap.rotation.set(0, Math.PI / 2, 0); cap.position.set(10, 1, 7); g.add(cap);
      api.add(g); st.s.coat = band; return T;
    }
    const tex = api.canvasTex((g, cw, ch) => { g.fillStyle = color; g.globalAlpha = alpha; g.fillRect(0, 0, cw, ch); if (label) { g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.35)'; g.font = 'bold 26px sans-serif'; g.fillText(label, 8, 32); } }, 128, 128);
    const t = TG[tgt];
    st.s.coat = api.decal(tex, w, h, t.p, t.n, 0);
    return T;
  }
  function tool(kind, tgt, opt = {}) {
    const T = api.THREE(), g = new T.Group(), t = TG[tgt], m = (c, r = 0.5, me = 0.3) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: me });
    if (kind === 'probe') { const b = new T.Mesh(new T.BoxGeometry(0.035, 0.03, 0.05), m(0x2f80ed)); g.add(b); const cab = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.6, 6), m(0x111111)); cab.position.set(0, 0.3, 0); g.add(cab); }
    if (kind === 'yoke') { for (const s of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(0.025, 0.12, 0.025), m(0x444444, 0.4, 0.6)); leg.position.set(s * 0.06, 0.06, 0); g.add(leg); } const top = new T.Mesh(new T.BoxGeometry(0.16, 0.035, 0.05), m(0xc0392b)); top.position.y = 0.13; g.add(top); const hnd = new T.Mesh(new T.TorusGeometry(0.04, 0.008, 6, 16, Math.PI), m(0x222222)); hnd.position.y = 0.15; g.add(hnd); }
    if (kind === 'film') { const f = new T.Mesh(new T.BoxGeometry(0.3, 0.12, 0.01), m(0x2a2a2a, 0.8, 0)); g.add(f); }
    if (kind === 'source') { const s = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.18, 16), m(0xf2c200, 0.4, 0.5)); s.rotation.x = Math.PI / 2; g.add(s); const tube = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 1.2, 6), m(0x222222)); tube.rotation.z = Math.PI / 2; tube.position.set(0.6, 0, 0); g.add(tube); }
    if (kind === 'barrier') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 8), m(i % 2 ? 0xffffff : 0xd62828)); p.position.set(Math.cos(a) * 3.2, 0.5, Math.sin(a) * 3.2); g.add(p); } const ring = new T.Mesh(new T.TorusGeometry(3.2, 0.015, 6, 96), m(0xd62828, 0.6, 0)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.9; g.add(ring); }
    if (kind === 'lamp') { const L2 = new T.SpotLight(0xfff6dd, 6, 3, 0.5, 0.4); L2.position.set(0, 0.5, 0.5); const tg = new T.Object3D(); tg.position.set(0, 0, 0); g.add(tg); L2.target = tg; g.add(L2); const torch = new T.Mesh(new T.CylinderGeometry(0.025, 0.035, 0.2, 12), m(0x222222)); torch.position.set(0, 0.5, 0.5); torch.lookAt(0, 0, 0); torch.rotateX(Math.PI / 2); g.add(torch); }
    if (kind === 'psv') { const b = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 0.3, 16), m(0xc0392b, 0.5, 0.3)); b.position.y = 0.15; g.add(b); const c = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.25, 12), m(0x999999, 0.4, 0.7)); c.position.y = 0.42; g.add(c); }
    if (kind === 'weight') { const w = new T.Mesh(new T.BoxGeometry(0.9, 0.7, 0.9), m(0x8d8a83, 0.95, 0)); w.position.y = 0.35; g.add(w); }
    if (kind === 'lock') { const l = new T.Mesh(new T.BoxGeometry(0.08, 0.1, 0.04), m(0xd62828, 0.5, 0.2)); g.add(l); const tag = new T.Mesh(new T.BoxGeometry(0.1, 0.14, 0.005), m(0xffd000, 0.6, 0)); tag.position.set(0, -0.14, 0); g.add(tag); }
    g.position.set(...(opt.at || t.p)); if (opt.rot) g.rotation.set(...opt.rot);
    api.add(g); return g;
  }

  /* ======================= the jobs ======================= */
  const O = (t, ok, why, set) => ({ t, ok, why, set });
  const weldJob = (disc, target) => ({ disc, target, scenario: () => ({ flaws: weldScenario(target), material: 'CS' }) });
  const weldItems = (method) => (S) => S.flaws.filter((f) => shows(method, f, S.flags) > 0).map((f) => ({ ...spotOf(f), id: f.k }));
  const weldDecision = (method) => ({
    t: ['Decision', 'Décision'], kind: 'decide', q: L('Using the exercise job sheet, what is your result for this weld with this method?', 'Avec la fiche de travail d’exercice, quel est votre résultat pour cette soudure avec cette méthode ?'),
    sheet: () => SHEET(),
    opts: [['accept', ['Accept (no rejectable indication found)', 'Accepter (aucune indication rejetable trouvée)']], ['reject', ['Reject: repair and re-inspect', 'Rejeter : réparer et recontrôler']], ['redo', ['The test is not valid: redo it', 'Le contrôle n’est pas valable : à refaire']]],
    right: (S) => (S.flags.invalid ? 'redo' : S.flaws.some((f) => shows(method, f, S.flags) > 0 && rejectable(f)) ? 'reject' : 'accept'),
    why: (S, right) => right === 'redo' ? L('The procedure was not followed, so the result cannot be trusted: the test must be redone.', 'La procédure n’a pas été respectée, le résultat n’est pas fiable : le contrôle doit être refait.') : right === 'reject' ? L('At least one indication this method can see is rejectable under the job sheet.', 'Au moins une indication visible par cette méthode est rejetable selon la fiche.') : L('Nothing rejectable is visible with this method. That does not mean the weld has no internal flaw: other methods may be required.', 'Rien de rejetable n’est visible avec cette méthode. Cela ne veut pas dire que la soudure n’a pas de défaut interne : d’autres méthodes peuvent être exigées.')
  });

  const JOBS = [
    /* ---------- VT ---------- */
    ...['spool', 'nozzle'].map((target) => ({ ...weldJob('VT', target), title: () => L('Visual inspection of the weld', 'Contrôle visuel de la soudure'), steps: () => [
      { t: ['Viewing conditions', 'Conditions d’observation'], kind: 'choice', q: L('Direct visual examination: which conditions does the CYCLOPS VT course give (ASME V Article 9, to verify)?', 'Examen visuel direct : quelles conditions donne le cours VT CYCLOPS (ASME V article 9, à vérifier) ?'), opts: [O(['Eye within 600 mm, angle at least 30°, at least 1000 lux at the surface', 'Œil à 600 mm maximum, angle d’au moins 30°, au moins 1000 lux sur la surface'], true, ['Right: distance, angle and light are checked before looking.', 'Exact : distance, angle et éclairage se vérifient avant de regarder.']), O(['Any distance, daylight is always enough', 'N’importe quelle distance, la lumière du jour suffit toujours'], false, ['Light must be measured: shade, rain and dusk hide flaws.', 'La lumière se mesure : ombre, pluie et crépuscule cachent les défauts.'], (S) => { S.flags.invalid = true; }), O(['From 3 m with a torch', 'À 3 m avec une lampe'], false, ['Too far for direct visual: use remote visual aids if you cannot come close.', 'Trop loin pour un visuel direct : utilisez une aide visuelle à distance si vous ne pouvez pas approcher.'], (S) => { S.flags.invalid = true; })] },
      { t: ['Light the weld', 'Éclairer la soudure'], kind: 'act', q: L('Place the inspection lamp so the light grazes the weld (oblique light shows relief).', 'Placez la lampe pour que la lumière rase la soudure (une lumière oblique montre le relief).'), btn: ['💡 Place the lamp', '💡 Placer la lampe'], run: () => { tool('lamp', target); } },
      { t: ['Look and mark', 'Regarder et marquer'], kind: 'mark', q: L('Mark every flaw you can see. Spatter is noted but is not a flaw for this job.', 'Marquez chaque défaut visible. Les projections sont notées mais ne sont pas un défaut pour ce travail.'), render: drawVT, items: weldItems('VT'), scale: ['view: 120 mm of weld', 'vue : 120 mm de soudure'] },
      { t: ['Undercut depth', 'Profondeur du caniveau'], kind: 'choice', enter: (S) => { S.uc = S.flaws.find((f) => f.k === 'undercut'); }, q: L('You put the weld gauge in the deepest point of any undercut. What do you record?', 'Vous posez la jauge de soudure au point le plus profond de tout caniveau. Que notez-vous ?'), opts: [], foot: () => '' },
      weldDecision('VT')
    ].map((s) => s.t[0] === 'Undercut depth' ? undercutStep() : s) })),
    /* ---------- PT ---------- */
    ...['spool', 'nozzle'].map((target) => ({ ...weldJob('PT', target), title: () => L('Penetrant test of the weld (visible, solvent-removable)', 'Ressuage de la soudure (coloré, éliminable au solvant)'), steps: () => [
      { t: ['Surface preparation', 'Préparation de surface'], kind: 'choice', q: L('The weld has spatter and a little paint. What do you do first?', 'La soudure a des projections et un peu de peinture. Que faites-vous d’abord ?'), opts: [O(['Remove spatter and paint, clean with solvent and let it dry', 'Retirer projections et peinture, nettoyer au solvant et laisser sécher'], true, ['Penetrant only enters clean, dry, open flaws.', 'Le pénétrant n’entre que dans des défauts propres, secs et ouverts.']), O(['Spray penetrant directly over the paint', 'Pulvériser le pénétrant directement sur la peinture'], false, ['Paint and dirt close the flaws: nothing can be found.', 'Peinture et saleté ferment les défauts : rien ne peut être trouvé.'], (S) => { S.flags.dirty = true; S.flags.invalid = true; }), O(['Sand-blast the weld hard', 'Sabler fortement la soudure'], false, ['Peening by blasting can smear metal over the crack openings.', 'Le martelage du sablage peut refermer le métal sur l’ouverture des fissures.'], (S) => { S.flags.dirty = true; S.flags.invalid = true; })] },
      { t: ['Apply the penetrant', 'Appliquer le pénétrant'], kind: 'act', q: L('Spray the red penetrant over the weld and 25 mm on each side.', 'Pulvérisez le pénétrant rouge sur la soudure et 25 mm de chaque côté.'), btn: ['🧴 Spray penetrant', '🧴 Pulvériser le pénétrant'], run: () => coat('#d0142f', 0.75, 0.3, 0.32, target) },
      { t: ['Dwell time', 'Temps d’imprégnation'], kind: 'choice', q: L('Weld in carbon steel at 20 °C. Which dwell time does the CYCLOPS PT course give (ASME V table T-672, to verify)?', 'Soudure en acier carbone à 20 °C. Quel temps d’imprégnation donne le cours PT CYCLOPS (ASME V tableau T-672, à vérifier) ?'), opts: [O(['5 minutes', '5 minutes'], true, ['Right for welds in this table; always follow the approved procedure.', 'Exact pour les soudures dans ce tableau ; suivez toujours la procédure approuvée.']), O(['30 seconds', '30 secondes'], false, ['Too short: tight cracks do not fill and will not bleed out.', 'Trop court : les fissures fines ne se remplissent pas et ne ressortiront pas.'], (S) => { S.flags.shortDwell = true; S.flags.invalid = true; }), O(['It does not matter', 'Peu importe'], false, ['Dwell time is an essential variable of the procedure.', 'Le temps d’imprégnation est une variable essentielle de la procédure.'], (S) => { S.flags.shortDwell = true; S.flags.invalid = true; })] },
      { t: ['Dwell', 'Imprégnation'], kind: 'wait', q: L('The penetrant is entering the flaws.', 'Le pénétrant entre dans les défauts.'), label: (S) => S.flags.shortDwell ? L('30 s (accelerated)', '30 s (accéléré)') : L('5 min (accelerated)', '5 min (accéléré)'), secs: 3 },
      { t: ['Remove the excess', 'Éliminer l’excès'], kind: 'choice', q: L('How do you remove the excess penetrant?', 'Comment éliminez-vous l’excès de pénétrant ?'), opts: [O(['Wipe with a dry cloth, then a cloth lightly dampened with remover', 'Essuyer au chiffon sec, puis au chiffon légèrement imbibé de solvant'], true, ['Only the surface is cleaned; the penetrant stays in the flaws.', 'Seule la surface est nettoyée ; le pénétrant reste dans les défauts.'], (S) => { coat('#ffd8dc', 0.4, 0.3, 0.32, target); }), O(['Spray the remover directly on the weld', 'Pulvériser le solvant directement sur la soudure'], false, ['Over-washing: it pulls the penetrant out of the flaws.', 'Sur-lavage : il retire le pénétrant des défauts.'], (S) => { S.flags.overwash = true; S.flags.invalid = true; coat('#f2f2f2', 0.3, 0.3, 0.32, target); })] },
      { t: ['Developer', 'Révélateur'], kind: 'choice', q: L('Apply the developer:', 'Appliquez le révélateur :'), opts: [O(['A thin, even coat, shaken can, sprayed from about 30 cm', 'Une couche fine et régulière, bombe agitée, à environ 30 cm'], true, ['A thin coat draws the penetrant out and gives contrast.', 'Une couche fine fait ressortir le pénétrant et donne le contraste.']), O(['A thick white layer to be sure', 'Une couche blanche épaisse pour être sûr'], false, ['A thick developer masks fine indications.', 'Un révélateur épais masque les indications fines.'], (S) => { S.flags.thickDev = true; S.flags.invalid = true; })], enter: () => {}, keep: false },
      { t: ['Development time', 'Temps de révélation'], kind: 'wait', q: L('Wait for the indications to develop before interpreting.', 'Attendez que les indications se développent avant d’interpréter.'), label: () => L('10 min (accelerated) — interpret within the procedure window', '10 min (accéléré) — interpréter dans le délai de la procédure'), secs: 3, run: () => coat('#f3f2ee', 0.95, 0.3, 0.32, target) },
      { t: ['Interpret', 'Interpréter'], kind: 'mark', q: L('Mark every red indication on the white developer.', 'Marquez chaque indication rouge sur le révélateur blanc.'), render: drawPT, items: weldItems('PT'), scale: ['view: 120 mm of weld', 'vue : 120 mm de soudure'] },
      weldDecision('PT'),
      { t: ['Post-cleaning', 'Nettoyage final'], kind: 'choice', q: L('After the test:', 'Après le contrôle :'), opts: [O(['Remove the developer and penetrant residue', 'Retirer le révélateur et les résidus de pénétrant'], true, ['Residues can cause corrosion or contaminate later welding.', 'Les résidus peuvent causer de la corrosion ou polluer un soudage ultérieur.']), O(['Leave it, it protects the weld', 'Le laisser, il protège la soudure'], false, ['Residues are removed after the test.', 'Les résidus sont retirés après le contrôle.'])] }
    ] })),
    /* ---------- MT ---------- */
    ...['spool', 'nozzle'].map((target) => ({ ...weldJob('MT', target), title: () => L('Magnetic particle test (AC yoke, black on white)', 'Magnétoscopie (électroaimant CA, noir sur blanc)'), steps: () => [
      { t: ['Can MT be used?', 'Le MT est-il possible ?'], kind: 'choice', q: L('The material is carbon steel. Can you use MT?', 'Le matériau est de l’acier carbone. Pouvez-vous utiliser le MT ?'), opts: [O(['Yes: carbon steel is ferromagnetic', 'Oui : l’acier carbone est ferromagnétique'], true, ['MT works on ferromagnetic materials only (not austenitic stainless).', 'Le MT ne marche que sur les matériaux ferromagnétiques (pas l’inox austénitique).']), O(['No, MT only works on stainless steel', 'Non, le MT ne marche que sur l’inox'], false, ['It is the opposite: austenitic stainless is not ferromagnetic.', 'C’est l’inverse : l’inox austénitique n’est pas ferromagnétique.'])] },
      { t: ['Yoke check', 'Vérification du yoke'], kind: 'choice', q: L('Daily check of the AC yoke: what lifting power does the CYCLOPS MT course give (ASME, to verify)?', 'Vérification quotidienne du yoke CA : quelle force portante donne le cours MT CYCLOPS (ASME, à vérifier) ?'), opts: [O(['At least 4.5 kg (10 lb) at the pole spacing used', 'Au moins 4,5 kg (10 lb) à l’écartement utilisé'], true, ['The lifting test proves the yoke magnetises enough.', 'L’essai de levage prouve que le yoke aimante suffisamment.']), O(['No check is needed', 'Aucune vérification n’est nécessaire'], false, ['Without it the field strength is unknown: the test is not valid.', 'Sans elle, l’intensité du champ est inconnue : le contrôle n’est pas valable.'], (S) => { S.flags.invalid = true; }), O(['At least 1 kg', 'Au moins 1 kg'], false, ['Too low for the course value.', 'Trop faible par rapport au cours.'], (S) => { S.flags.invalid = true; })] },
      { t: ['Contrast paint', 'Peinture de contraste'], kind: 'act', q: L('Clean the weld, then apply a thin white contrast paint.', 'Nettoyez la soudure, puis appliquez une fine peinture de contraste blanche.'), btn: ['🎨 Apply contrast paint', '🎨 Appliquer la peinture de contraste'], run: () => coat('#efefea', 0.92, 0.3, 0.32, target) },
      { t: ['First magnetisation', 'Première aimantation'], kind: 'choice', q: L('Where do you put the yoke for the first shot?', 'Où posez-vous le yoke pour le premier tir ?'), opts: [O(['Poles on each side of the weld (field across the weld)', 'Pôles de chaque côté de la soudure (champ à travers la soudure)'], true, ['A field across the weld shows cracks running along it.', 'Un champ à travers la soudure montre les fissures dans son sens.'], (S) => { S.flags.across = true; tool('yoke', target, { rot: yokeRot(target, 'across') }); }), O(['Poles along the weld line (field along the weld)', 'Pôles le long de la soudure (champ dans le sens de la soudure)'], true, ['A field along the weld shows transverse cracks. You will need the other direction too.', 'Un champ dans le sens de la soudure montre les fissures transversales. Il faudra aussi l’autre direction.'], (S) => { S.flags.along = true; tool('yoke', target, { rot: yokeRot(target, 'along') }); })], keep: true },
      { t: ['Particles', 'Particules'], kind: 'act', q: L('Apply the black particles while the yoke is energised, then let the excess run off.', 'Appliquez les particules noires pendant que le yoke est alimenté, puis laissez l’excès s’écouler.'), btn: ['⚫ Apply particles', '⚫ Appliquer les particules'], run: () => {} },
      { t: ['Second direction', 'Seconde direction'], kind: 'choice', q: L('Do you magnetise again at 90° to the first direction?', 'Aimantez-vous à nouveau à 90° de la première direction ?'), opts: [O(['Yes, a second shot at about 90°', 'Oui, un second tir à environ 90°'], true, ['Each direction only shows flaws lying across its field: two directions cover all orientations.', 'Chaque direction ne montre que les défauts en travers de son champ : deux directions couvrent toutes les orientations.'], (S) => { const second = S.flags.across ? 'along' : 'across'; S.flags.across = true; S.flags.along = true; tool('yoke', target, { rot: yokeRot(target, second) }); }), O(['No, one shot is enough', 'Non, un tir suffit'], false, ['Cracks parallel to the only field you used stay invisible: the coverage is incomplete.', 'Les fissures parallèles au seul champ utilisé restent invisibles : la couverture est incomplète.'], (S) => { S.flags.invalid = true; })] },
      { t: ['Interpret', 'Interpréter'], kind: 'mark', q: L('Mark every particle indication (black build-up) on the white paint.', 'Marquez chaque indication (accumulation noire) sur la peinture blanche.'), render: drawMT, items: weldItems('MT'), scale: ['view: 120 mm of weld', 'vue : 120 mm de soudure'] },
      weldDecision('MT'),
      { t: ['After the test', 'Après le contrôle'], kind: 'choice', q: L('What is done after MT when required?', 'Que fait-on après le MT quand c’est exigé ?'), opts: [O(['Demagnetise if needed and clean off particles and paint', 'Démagnétiser si besoin et retirer particules et peinture'], true, ['Residual magnetism can disturb later welding or instruments.', 'Le magnétisme résiduel peut gêner un soudage ou des instruments ensuite.']), O(['Nothing', 'Rien'], false, ['Cleaning (and demagnetisation when specified) is part of the procedure.', 'Le nettoyage (et la démagnétisation si spécifiée) fait partie de la procédure.'])] }
    ] })),
    /* ---------- UT: thickness survey ---------- */
    { disc: 'UT', target: 'shell', title: () => L('Thickness survey of the vessel shell', 'Relevé d’épaisseur de la virole'), scenario: () => thicknessScenario(), steps: (S) => thicknessSteps(S, 'UT') },
    /* ---------- UT: angle-beam weld scan ---------- */
    { disc: 'UT', target: 'spool', title: () => L('Angle-beam examination of the butt weld', 'Contrôle par ultrasons multiéléments ? non : traducteur d’angle de la soudure'), scenario: () => ({ flaws: weldScenario('spool'), angle: 60, flawGain: { crackL: rnd(0.9, 1.3), crackT: rnd(0.5, 0.8), lof: rnd(0.9, 1.4), ip: rnd(0.9, 1.2), slag: rnd(0.5, 0.9), poreI: rnd(0.4, 0.7), poreS: 0.4, undercut: 0 } }), steps: () => [
      { t: ['Probe angle', 'Angle du traducteur'], kind: 'choice', q: L('12 mm butt weld. Which probe do you use first for the weld volume?', 'Soudure bout à bout de 12 mm. Quel traducteur utilisez-vous d’abord pour le volume soudé ?'), opts: [O(['60° (or 70°) shear-wave probe', 'Traducteur onde transversale 60° (ou 70°)'], true, ['Angles of 60–70° suit thin plate; the procedure sets the angles.', 'Les angles de 60–70° conviennent aux tôles minces ; la procédure fixe les angles.'], (S) => { S.angle = 60; }), O(['0° probe only', 'Traducteur 0° seulement'], false, ['A straight beam cannot see a weld under its cap: angle beams are needed.', 'Un faisceau droit ne voit pas la soudure sous la surépaisseur : il faut des traducteurs d’angle.'], (S) => { S.angle = 60; S.flags.invalid = true; })] },
      { t: ['Calibration', 'Étalonnage'], kind: 'choice', q: L('Before scanning:', 'Avant le balayage :'), opts: [O(['Calibrate range on a reference block and build the DAC on side-drilled holes', 'Étalonner la base de temps sur bloc et construire la DAC sur trous génératrices'], true, ['The DAC is the reference used to judge echo amplitude.', 'La DAC est la référence pour juger l’amplitude des échos.'], (S) => { S.flags.dac = true; }), O(['No need, I will judge by eye', 'Inutile, je juge à l’œil'], false, ['Without a DAC, amplitudes mean nothing: the test is not valid.', 'Sans DAC, les amplitudes ne veulent rien dire : le contrôle n’est pas valable.'], (S) => { S.flags.invalid = true; })] },
      { t: ['Couplant and scanning gain', 'Couplant et gain de balayage'], kind: 'choice', q: L('Scanning sensitivity (CYCLOPS UT course, ASME V Article 4, to verify):', 'Sensibilité de balayage (cours UT CYCLOPS, ASME V article 4, à vérifier) :'), opts: [O(['At least twice the reference level (about +6 dB)', 'Au moins deux fois le niveau de référence (environ +6 dB)'], true, ['Scanning above reference so that no flaw is missed.', 'Balayer au-dessus de la référence pour ne manquer aucun défaut.']), O(['Exactly the reference level', 'Exactement le niveau de référence'], false, ['Too low for scanning in the course: the sensitivity is not enough.', 'Trop bas pour le balayage selon le cours : la sensibilité est insuffisante.'], (S) => { S.flags.invalid = true; })] },
      { t: ['Place the probe', 'Poser la sonde'], kind: 'act', q: L('Apply couplant and place the probe on the pipe next to the weld.', 'Mettez du couplant et posez la sonde sur le tube à côté de la soudure.'), btn: ['📟 Place the probe', '📟 Poser la sonde'], run: () => tool('probe', 'spool', { at: [10.07, 1.0, 7.31], rot: [Math.PI / 2, 0, 0] }) },
      { t: ['Scan the weld', 'Balayer la soudure'], kind: 'scan', q: L('Move the probe along the weld at different distances (first and second leg). Record each echo you think is a flaw. A small echo at the root along the whole weld is usually root geometry.', 'Déplacez la sonde le long de la soudure à différentes distances (premier et second parcours). Enregistrez chaque écho que vous pensez être un défaut. Un petit écho de racine tout le long est en général la géométrie de racine.') },
      { t: ['Decision', 'Décision'], kind: 'decide', q: L('Exercise job sheet for UT: reject any echo judged planar (crack, lack of fusion, incomplete penetration), and any other echo above the DAC longer than 4 mm.', 'Fiche d’exercice UT : rejet de tout écho jugé plan (fissure, manque de fusion, de pénétration), et de tout autre écho au-dessus de la DAC plus long que 4 mm.'), opts: [['accept', ['Accept', 'Accepter']], ['reject', ['Reject: repair and re-inspect', 'Rejeter : réparer et recontrôler']], ['redo', ['Not valid: redo', 'Non valable : refaire']]],
        right: (S) => S.flags.invalid ? 'redo' : S.flaws.some((f) => shows('UT', f, S.flags) * S.flawGain[f.k] > 0.45 && (FLAW[f.k].crack || f.len > 4)) ? 'reject' : 'accept',
        why: (S, r) => r === 'redo' ? L('The calibration or probe choice made the test invalid.', 'Le choix de sonde ou l’étalonnage rendent le contrôle non valable.') : r === 'reject' ? L('A planar or long reflector above the reference was present in the weld.', 'Un réflecteur plan ou long au-dessus de la référence était présent dans la soudure.') : L('No rejectable reflector for this exercise. Small porosity echoes stay below the reference.', 'Aucun réflecteur rejetable pour cet exercice. Les petits échos de porosité restent sous la référence.') }
    ] },
    /* ---------- RT ---------- */
    { disc: 'RT', target: 'spool', title: () => L('Radiography of the butt weld (gamma, Ir-192)', 'Radiographie de la soudure (gamma, Ir-192)'), scenario: () => ({ flaws: weldScenario('spool'), density: 2.6 }), steps: () => [
      { t: ['Radiation safety first', 'Radioprotection d’abord'], kind: 'choice', q: L('Before bringing the source out:', 'Avant de sortir la source :'), opts: [O(['Set up a marked, controlled area, warn everyone, and use a calibrated survey meter and dosimeters', 'Baliser une zone contrôlée, prévenir tout le monde, utiliser un radiamètre étalonné et des dosimètres'], true, ['People are protected by distance, time and shielding, and the area is checked with the meter.', 'Les personnes sont protégées par la distance, le temps et l’écran, et la zone est vérifiée au radiamètre.'], (S, a) => { tool('barrier', 'spool', { at: [10, 0, 7] }); }), O(['Work fast, nobody is around', 'Travailler vite, personne n’est là'], false, ['Never: the area is always marked and surveyed. This stops the job.', 'Jamais : la zone est toujours balisée et contrôlée. Cela arrête le travail.'], (S) => { S.flags.unsafe = true; S.flags.invalid = true; })] },
      { t: ['Film and IQI', 'Film et IQI'], kind: 'choice', q: L('Where do you place the image quality indicator (IQI)?', 'Où placez-vous l’indicateur de qualité d’image (IQI) ?'), opts: [O(['On the source side of the weld, across the weld area', 'Côté source de la soudure, sur la zone soudée'], true, ['The IQI proves the sensitivity reached on this film.', 'L’IQI prouve la sensibilité atteinte sur ce film.'], (S) => { S.flags.iqi = true; tool('film', 'spool', { at: [10, 1, 6.68] }); }), O(['No IQI is needed', 'Pas besoin d’IQI'], false, ['Without an IQI the film cannot prove its sensitivity: not acceptable.', 'Sans IQI, le film ne prouve pas sa sensibilité : non acceptable.'], (S) => { S.flags.invalid = true; tool('film', 'spool', { at: [10, 1, 6.68] }); })] },
      { t: ['Exposure', 'Exposition'], kind: 'choice', q: L('Your exposure calculation for this weld:', 'Votre calcul d’exposition pour cette soudure :'), opts: [O(['Use the exposure chart for Ir-192, 12 mm steel and the film used', 'Utiliser l’abaque d’exposition pour Ir-192, acier de 12 mm et le film utilisé'], true, ['Exposure decides film density.', 'L’exposition détermine la densité du film.']), O(['Half the time "to save dose"', 'La moitié du temps « pour économiser la dose »'], false, ['The film will be too light (under-exposed).', 'Le film sera trop clair (sous-exposé).'], (S) => { S.density = 1.2; })] },
      { t: ['Expose', 'Exposer'], kind: 'act', q: L('Crank the source out to the collimator, expose, then return the source and check with the survey meter that it is back in the container.', 'Sortez la source jusqu’au collimateur, exposez, puis rentrez la source et vérifiez au radiamètre qu’elle est revenue dans le conteneur.'), btn: ['☢️ Expose and return the source', '☢️ Exposer et rentrer la source'], run: () => tool('source', 'spool', { at: [10, 1, 7.9] }) },
      { t: ['Process the film', 'Développer le film'], kind: 'wait', q: L('Developing the film…', 'Développement du film…'), label: () => L('darkroom (accelerated)', 'chambre noire (accéléré)'), secs: 3 },
      { t: ['Film quality', 'Qualité du film'], kind: 'choice', enter: (S) => { if (S.density < 1.8) S.flags.badFilm = true; }, q: L('', ''), opts: [], keep: true },
      { t: ['Interpret the film', 'Interpréter le film'], kind: 'mark', q: L('On the viewer: mark every indication on the film (dark = less metal).', 'Sur le négatoscope : marquez chaque indication du film (sombre = moins de métal).'), render: drawRT, items: weldItems('RT'), scale: ['film: 120 mm of weld', 'film : 120 mm de soudure'] },
      weldDecision('RT')
    ].map((s) => s.t[0] === 'Film quality' ? densityStep() : s) },
    /* ---------- APVG ---------- */
    { disc: 'APVG', target: 'vessel', title: () => L('Periodic inspection and requalification of the vessel', 'Inspection périodique et requalification du réservoir'), scenario: () => ({ ...thicknessScenario(), ps: 16, psvSet: pickOne([15, 16, 17.5]), leak: Math.random() < 0.35, coatingBad: Math.random() < 0.6, lastTest: 2016 }), steps: (S) => [
      { t: ['Documents and nameplate', 'Documents et plaque'], kind: 'info', html: (S2) => `<p>${L('Nameplate and register of the vessel:', 'Plaque et registre du réservoir :')}</p><div class="cyin-sheet">PS = <b>${S2.ps} bar</b> · ${L('fluid', 'fluide')}: ${L('compressed air', 'air comprimé')} · ${L('fixed appliance', 'appareil fixe')} · ${L('last requalification (hydrotest)', 'dernière requalification (épreuve)')}: <b>${S2.lastTest}</b> · ${L('nominal shell thickness', 'épaisseur nominale de virole')}: <b>${S2.nominal} mm</b> · ${L('minimum required thickness (engineering, this job)', 'épaisseur minimale requise (ingénierie, ce travail)')}: <b>${S2.tmin} mm</b></div><p class="cyin-note">${L('Values for this exercise.', 'Valeurs de cet exercice.')}</p>` },
      { t: ['Is a requalification due?', 'Une requalification est-elle due ?'], kind: 'choice', q: L(`Today is ${new Date().getFullYear()}. Under Decree 90-245 as summarised in the CYCLOPS APVG course (to verify), what is the maximum interval between retests of a fixed appliance?`, `Nous sommes en ${new Date().getFullYear()}. Selon le décret 90-245 tel que résumé dans le cours APVG CYCLOPS (à vérifier), quel est l’intervalle maximal entre réépreuves d’un appareil fixe ?`), opts: [O(['10 years: the retest is due now', '10 ans : la réépreuve est due maintenant'], true, ['10 years for fixed appliances, 5 for mobile ones, unless an order changes it (course summary).', '10 ans pour les appareils fixes, 5 pour les mobiles, sauf arrêté contraire (résumé du cours).']), O(['20 years: nothing to do', '20 ans : rien à faire'], false, ['Not according to the course summary.', 'Pas selon le résumé du cours.']), O(['Never for compressed air', 'Jamais pour l’air comprimé'], false, ['Air receivers are pressure equipment too.', 'Les réservoirs d’air sont aussi des appareils à pression.'])] },
      { t: ['External visual inspection', 'Visite extérieure'], kind: 'tap', q: L('Walk around the vessel. Tap the area that needs attention (look low, near the saddles).', 'Faites le tour du réservoir. Touchez la zone qui demande attention (regardez en bas, près des selles).'),
        enter: (S2) => {
          api.flyToPoint([-11, 2, -3], 6, 0.2, 0.3);
          const cur = st.steps[st.i];
          if (S2.coatingBad) { api.decal(api.tex('blister'), 1.1, 0.7, [-9.6, 1.43, -2.22], [0, -0.71, 0.71]); api.decal(api.tex('rust'), 0.9, 0.6, [-9.6, 1.43, -2.22], [0, -0.71, 0.71], 0.4); return; }
          // nothing wrong on the outside this time: the honest answer is "nothing abnormal"
          Object.assign(cur, { kind: 'choice', keep: true, q: L('You walk all around the vessel, saddles, supports and nozzles. What do you record?', 'Vous faites tout le tour du réservoir, selles, supports et piquages. Que notez-vous ?'), opts: [O(['External condition good: coating sound, no corrosion, no leak, no deformation', 'État extérieur bon : revêtement sain, pas de corrosion, pas de fuite, pas de déformation'], true, ['Right: record what was checked, even when it is good.', 'Exact : notez ce qui a été vérifié, même quand c’est bon.']), O(['Coating breakdown at the saddle', 'Revêtement dégradé à la selle'], false, ['Look again: the coating is sound this time.', 'Regardez encore : le revêtement est sain cette fois.'])] });
        }, at: () => [-9.6, 1.43, -2.22], r: 0.6, ok: ['Coating breakdown and rust at the saddle: mark it for the thickness survey.', 'Revêtement dégradé et rouille à la selle : à inclure dans le relevé d’épaisseur.'], no: ['Nothing abnormal there.', 'Rien d’anormal ici.'] },
      ...thicknessSteps(S, 'APVG'),
      { t: ['Safety valve', 'Soupape de sûreté'], kind: 'choice', enter: (S2) => { tool('psv', 'vessel', { at: [-10, 4.09, -3] }); api.flyToPoint([-10, 4.2, -3], 2.2, 0.25, 0.2); }, q: L(`The safety valve tag reads: set pressure ${S.psvSet} bar, sealed, tested last year. The vessel PS is ${S.ps} bar. Is the valve right?`, `L’étiquette de la soupape indique : tarage ${S.psvSet} bar, plombée, essayée l’an dernier. La PS du réservoir est ${S.ps} bar. La soupape est-elle correcte ?`), opts: [O(['Yes: the set pressure is not above PS', 'Oui : le tarage ne dépasse pas la PS'], S.psvSet <= S.ps, [S.psvSet <= S.ps ? 'Right: a safety valve is set at or below the maximum allowable pressure (general principle, check the code).' : `No: ${S.psvSet} bar is above PS ${S.ps} bar — the vessel is not protected.`, S.psvSet <= S.ps ? 'Exact : une soupape est tarée à la pression maximale admissible ou en dessous (principe général, vérifier le code).' : `Non : ${S.psvSet} bar dépasse la PS de ${S.ps} bar — le réservoir n’est pas protégé.`]), O(['No: the set pressure is above PS, the valve must be corrected', 'Non : le tarage dépasse la PS, la soupape doit être corrigée'], S.psvSet > S.ps, [S.psvSet > S.ps ? 'Right: the valve must open at or below PS.' : `Its set pressure ${S.psvSet} bar is not above PS ${S.ps} bar.`, S.psvSet > S.ps ? 'Exact : la soupape doit s’ouvrir à la PS ou en dessous.' : `Son tarage ${S.psvSet} bar ne dépasse pas la PS de ${S.ps} bar.`], (S2) => { S2.psvFound = true; })], keep: true },
      { t: ['Test pressure', 'Pression d’épreuve'], kind: 'choice', q: L(`Hydrotest pressure for PS = ${S.ps} bar (Decree 90-245 as summarised in the CYCLOPS course: at least 3/2 of the design pressure, to verify)?`, `Pression d’épreuve pour PS = ${S.ps} bar (décret 90-245 tel que résumé dans le cours CYCLOPS : au moins 3/2 de la pression de calcul, à vérifier) ?`), opts: [O([`${S.ps * 1.5} bar`, `${S.ps * 1.5} bar`], true, ['3/2 × 16 = 24 bar.', '3/2 × 16 = 24 bar.'], (S2) => { S2.testP = S2.ps * 1.5; }), O([`${S.ps * 1.1} bar`, `${S.ps * 1.1} bar`], false, ['1.1 × is too low for this retest in the course summary.', '1,1 × est trop bas pour cette réépreuve selon le résumé du cours.'], (S2) => { S2.testP = S2.ps * 1.5; S2.flags.lowTest = true; }), O([`${S.ps * 3} bar`, `${S.ps * 3} bar`], false, ['Far too high: you could damage the vessel.', 'Bien trop élevé : vous pourriez endommager le réservoir.'], (S2) => { S2.testP = S2.ps * 1.5; S2.flags.overTest = true; })] },
      { t: ['Hydrotest', 'Épreuve hydraulique'], kind: 'gauge', enter: () => api.flyToPoint([-11, 2.4, -3], 7, 0.2, 0.2), q: L('Vent the air, fill with water, raise the pressure slowly, hold it, and walk around the vessel.', 'Purgez l’air, remplissez d’eau, montez lentement en pression, maintenez et faites le tour du réservoir.'),
        after: (S2) => { body().querySelector('[data-gq]').innerHTML = `<div class="cyin-opts">${[['ok', L('Pressure held, no leak, no deformation', 'Pression tenue, pas de fuite, pas de déformation')], ['leak', L('Pressure dropping / leak: stop, depressurise, report', 'Pression qui baisse / fuite : arrêter, dépressuriser, signaler')]].map(([k, t]) => `<button type="button" data-h="${k}">${esc(t)}</button>`).join('')}</div>`; body().querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => { const ok = (b.dataset.h === 'leak') === S2.leak; points(ok ? 20 : 0, 20, `${ok ? '' : '✗ '}${L('Hydrotest read', 'Lecture de l’épreuve')}: ${b.textContent}`); body().querySelectorAll('[data-h]').forEach((x) => { x.disabled = true; x.classList.add(((x.dataset.h === 'leak') === S2.leak) ? 'ok' : x === b ? 'ko' : 'x'); }); body().querySelector('[data-gq]').insertAdjacentHTML('beforeend', `<div class="cyin-fb ${ok ? '' : 'bad'}">${S2.leak ? L('The pressure fell and water dripped from the nozzle flange: a leak.', 'La pression a baissé et de l’eau a coulé de la bride du piquage : une fuite.') : L('The pressure stayed stable: no leak.', 'La pression est restée stable : pas de fuite.')}</div>${nextBtn()}`); bindNext(); })); } },
      { t: ['Decision', 'Décision'], kind: 'decide', q: L('Your conclusion for this periodic inspection:', 'Votre conclusion pour cette inspection périodique :'), opts: [['accept', ['Fit for service until the next inspection', 'Apte au service jusqu’à la prochaine inspection']], ['reject', ['Not fit: repair or correct first (valve, wall, leak)', 'Inapte : réparer ou corriger d’abord (soupape, paroi, fuite)']]],
        right: (S2) => (S2.psvSet > S2.ps || S2.leak || S2.trueMin < S2.tmin ? 'reject' : 'accept'),
        why: (S2) => { const r = []; if (S2.psvSet > S2.ps) r.push(L('safety valve set above PS', 'soupape tarée au-dessus de la PS')); if (S2.leak) r.push(L('leak during the hydrotest', 'fuite pendant l’épreuve')); if (S2.trueMin < S2.tmin) r.push(L(`wall below the minimum (${S2.trueMin.toFixed(1)} < ${S2.tmin} mm)`, `paroi sous le minimum (${S2.trueMin.toFixed(1)} < ${S2.tmin} mm)`)); return r.length ? L('Not fit: ', 'Inapte : ') + r.join(', ') + '.' : L('Valve, wall thickness and hydrotest are all satisfactory for this exercise.', 'Soupape, épaisseurs et épreuve sont satisfaisantes pour cet exercice.'); } }
    ] },
    /* ---------- APL ---------- */
    { disc: 'APL', target: 'crane', title: () => L('Periodic examination of the gantry crane (5 t)', 'Vérification périodique du portique (5 t)'), scenario: () => ({ hookRef: 62, hookNow: pickOne([62.6, 63.2, 66.1, 67.5]), latchOk: Math.random() < 0.75, broken: pickOne([0, 2, 7]), birdcage: Math.random() < 0.3, brakeOk: Math.random() < 0.8, limitOk: Math.random() < 0.75, swl: 5, bad: [] }), steps: (S) => [
      { t: ['Documents and markings', 'Documents et marquages'], kind: 'choice', q: L('Before touching the crane, what do you check?', 'Avant de toucher le portique, que vérifiez-vous ?'), opts: [O(['The register, the previous report, the rated load (5 t) marked on the beam and hook, and that the crane is free and isolated for inspection', 'Le registre, le rapport précédent, la charge nominale (5 t) marquée sur la poutre et le crochet, et que l’appareil est libéré et isolé pour l’inspection'], true, ['Paperwork and isolation come first.', 'Les documents et l’isolement d’abord.']), O(['Nothing, I start the load test', 'Rien, je commence l’essai de charge'], false, ['A load test on an unexamined crane can be dangerous.', 'Un essai de charge sur un appareil non examiné peut être dangereux.'], (S2) => { S2.flags.unsafe = true; })] },
      { t: ['Hook: throat opening', 'Crochet : ouverture du bec'], kind: 'choice', enter: () => { api.flyToPoint([0.6, 1.6, 8], 1.3, 0.15, 0.3); }, q: L(`Reference throat opening (manufacturer / marks): ${S.hookRef} mm. Your caliper reads ${S.hookNow} mm. Using the CYCLOPS APL course (ASME B30.10, to verify: remove if the increase is over 5 %, not exceeding 6 mm), the hook is:`, `Ouverture de référence (fabricant / repères) : ${S.hookRef} mm. Votre pied à coulisse lit ${S.hookNow} mm. D’après le cours APL CYCLOPS (ASME B30.10, à vérifier : retrait si l’augmentation dépasse 5 %, sans dépasser 6 mm), le crochet est :`), opts: [O([`Acceptable (+${r1((S.hookNow - S.hookRef) / S.hookRef * 100)} %)`, `Acceptable (+${r1((S.hookNow - S.hookRef) / S.hookRef * 100)} %)`], (S.hookNow - S.hookRef) / S.hookRef <= 0.05, [`5 % of ${S.hookRef} mm is ${r1(S.hookRef * 0.05)} mm.`, `5 % de ${S.hookRef} mm = ${r1(S.hookRef * 0.05)} mm.`]), O(['To be removed from service', 'À retirer du service'], (S.hookNow - S.hookRef) / S.hookRef > 0.05, [`Increase ${r1(S.hookNow - S.hookRef)} mm against a limit of ${r1(Math.min(S.hookRef * 0.05, 6))} mm.`, `Augmentation ${r1(S.hookNow - S.hookRef)} mm pour une limite de ${r1(Math.min(S.hookRef * 0.05, 6))} mm.`], (S2) => { S2.hookFound = true; })], keep: true },
      { t: ['Hook latch', 'Linguet'], kind: 'choice', q: L(S.latchOk ? 'The safety latch closes by itself and is undamaged.' : 'The safety latch is bent and stays open.', S.latchOk ? 'Le linguet se ferme seul et n’est pas abîmé.' : 'Le linguet est tordu et reste ouvert.'), opts: [O(['Acceptable', 'Acceptable'], S.latchOk, [S.latchOk ? 'Right.' : 'A latch that stays open does not retain the sling.', S.latchOk ? 'Exact.' : 'Un linguet qui reste ouvert ne retient pas l’élingue.']), O(['Defect: repair or replace the latch', 'Défaut : réparer ou remplacer le linguet'], !S.latchOk, [!S.latchOk ? 'Right.' : 'It works correctly.', !S.latchOk ? 'Exact.' : 'Il fonctionne correctement.'])], keep: true },
      { t: ['Wire rope', 'Câble'], kind: 'mark', enter: () => api.flyToPoint([0.6, 3.6, 8], 1.6, 0.1, 0.3), q: L('Run along the rope: mark each broken wire and any deformation.', 'Parcourez le câble : marquez chaque fil cassé et toute déformation.'), render: drawRope, items: ropeItems, scale: ['view: one rope lay length', 'vue : un pas de câblage'] },
      { t: ['Brakes and limits', 'Freins et fins de course'], kind: 'meter', q: L('Run the functional tests without load, then with a light load.', 'Faites les essais de fonctionnement à vide, puis avec une charge légère.'), cols: [['Function', 'Fonction'], ['Result', 'Résultat'], ['Defect?', 'Défaut ?']], btn: ['Test', 'Essayer'],
        rows: (S2) => [{ name: ['Hoist brake holds the load', 'Le frein de levage tient la charge'], show: S2.brakeOk ? L('holds', 'tient') : L('slips 5 cm', 'glisse de 5 cm'), bad: !S2.brakeOk }, { name: ['Upper hoist limit switch', 'Fin de course haut du levage'], show: S2.limitOk ? L('stops the hook', 'arrête le crochet') : L('does not stop', 'n’arrête pas'), bad: !S2.limitOk }, { name: ['Emergency stop', 'Arrêt d’urgence'], show: L('stops all motions', 'arrête tous les mouvements'), bad: false }, { name: ['Travel limits', 'Fins de course de translation'], show: L('stop', 'arrêtent'), bad: false }],
        explain: () => L('A brake that slips or a limit switch that does not stop is a defect to correct before use.', 'Un frein qui glisse ou une fin de course qui n’arrête pas est un défaut à corriger avant usage.') },
      { t: ['Static test load', 'Charge d’épreuve statique'], kind: 'choice', q: L(`Rated load 5 t. Static test coefficient in the CYCLOPS APL course (Machinery Directive, to verify): at least 1.25. Which test load?`, `Charge nominale 5 t. Coefficient d’épreuve statique du cours APL CYCLOPS (directive Machines, à vérifier) : au moins 1,25. Quelle charge d’épreuve ?`), opts: [O(['6.25 t', '6,25 t'], true, ['5 × 1.25 = 6.25 t.', '5 × 1,25 = 6,25 t.'], () => tool('weight', 'crane', { at: [0.6, 0, 8] })), O(['5 t', '5 t'], false, ['That is only the rated load.', 'Ce n’est que la charge nominale.'], () => tool('weight', 'crane', { at: [0.6, 0, 8] })), O(['10 t', '10 t'], false, ['Twice the rated load can overload the structure.', 'Deux fois la charge nominale peut surcharger la structure.'], () => tool('weight', 'crane', { at: [0.6, 0, 8] }))] },
      { t: ['Dynamic test load', 'Charge d’épreuve dynamique'], kind: 'choice', q: L('Dynamic test coefficient in the course: at least 1.1. Which load for all motions?', 'Coefficient d’épreuve dynamique du cours : au moins 1,1. Quelle charge pour tous les mouvements ?'), opts: [O(['5.5 t', '5,5 t'], true, ['5 × 1.1 = 5.5 t, all motions, brakes checked.', '5 × 1,1 = 5,5 t, tous les mouvements, freins vérifiés.']), O(['6.25 t', '6,25 t'], false, ['That is the static value.', 'C’est la valeur statique.'])] },
      { t: ['Decision', 'Décision'], kind: 'decide', q: L('Your conclusion:', 'Votre conclusion :'), opts: [['accept', ['Fit for use', 'Apte à l’utilisation']], ['reject', ['Not fit: out of service until corrected', 'Inapte : hors service jusqu’à correction']]],
        right: (S2) => ((S2.hookNow - S2.hookRef) / S2.hookRef > 0.05 || !S2.latchOk || S2.birdcage || S2.broken >= 6 || !S2.brakeOk || !S2.limitOk ? 'reject' : 'accept'),
        why: (S2) => { const r = []; if ((S2.hookNow - S2.hookRef) / S2.hookRef > 0.05) r.push(L('hook opened', 'crochet ouvert')); if (!S2.latchOk) r.push(L('latch', 'linguet')); if (S2.birdcage) r.push(L('rope birdcage', 'cage d’oiseau du câble')); if (S2.broken >= 6) r.push(L(`${S2.broken} broken wires in one lay (exercise limit: 6)`, `${S2.broken} fils cassés sur un pas (limite d’exercice : 6)`)); if (!S2.brakeOk) r.push(L('brake slips', 'frein qui glisse')); if (!S2.limitOk) r.push(L('upper limit switch', 'fin de course haut')); return r.length ? L('Not fit: ', 'Inapte : ') + r.join(', ') + '.' : L('No defect found in this exercise.', 'Aucun défaut dans cet exercice.'); } }
    ] },
    /* ---------- APE ---------- */
    { disc: 'APE', target: 'panel', title: () => L('Inspection of the low-voltage panel (400 V)', 'Inspection de l’armoire basse tension (400 V)'), scenario: () => ({ hot: Math.random() < 0.65, dT: Math.round(rnd(18, 55)), lowIR: Math.random() < 0.5 ? pickOne([1, 3]) : -1, rcdOk: Math.random() < 0.8, bad: [] }), steps: (S) => [
      { t: ['Order of work', 'Ordre des opérations'], kind: 'choice', q: L('Thermography and dead tests: in which order?', 'Thermographie et essais hors tension : dans quel ordre ?'), opts: [O(['Thermography first, under normal load; then lockout and dead tests', 'D’abord la thermographie, en charge normale ; puis consignation et essais hors tension'], true, ['Heat only shows while current flows; dead tests need a proven isolation.', 'La chaleur ne se voit que quand le courant passe ; les essais hors tension exigent un isolement prouvé.']), O(['Lockout first, then thermography', 'D’abord consigner, puis la thermographie'], false, ['With no current, a loose terminal is cold: you would miss it.', 'Sans courant, une borne desserrée est froide : vous la manqueriez.'], (S2) => { S2.flags.irDead = true; })] },
      { t: ['Thermography under load', 'Thermographie en charge'], kind: 'mark', enter: (S2) => { api.setIR(true); api.flyToPoint([-11, 1.2, 7.3], 3, 0.1, 0); if (S2.hot && !S2.flags.irDead) { const T = api.THREE(); const sp = new T.Sprite(new T.SpriteMaterial({ map: api.tex('hot'), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.position.set(-10.55, 0.5, 7.34); sp.scale.set(0.5, 0.5, 1); api.add(sp); } }, q: L('Thermal image of the open panel: mark any hot spot.', 'Image thermique de l’armoire ouverte : marquez tout point chaud.'), render: drawThermal, items: (S2) => (S2.hot && !S2.flags.irDead ? [{ x: 470, y: 205, r: 40, id: 'hot' }] : []), scale: ['false colours: blue cold → yellow hot', 'fausses couleurs : bleu froid → jaune chaud'] },
      { t: ['Severity', 'Gravité'], kind: 'choice', keep: true, enter: (S2) => { api.setIR(false); const cur = st.steps[st.i]; Object.assign(cur, severity(S2)); }, q: L(S.hot && !S.flags.irDead ?`The terminal is ${S.dT} °C above the same terminal on the other phases. With the exercise scale (ΔT over 40 °C: repair at once; 10–40 °C: repair soon), what do you do?` : 'No hot spot was recorded. What goes in the report?', S.hot && !S.flags.irDead ? `La borne est ${S.dT} °C au-dessus de la même borne sur les autres phases. Avec l’échelle d’exercice (ΔT au-delà de 40 °C : réparer tout de suite ; 10–40 °C : réparer bientôt), que faites-vous ?` : 'Aucun point chaud relevé. Que mettre au rapport ?'), opts: S.hot ? [O(['Repair at once (lockout, re-tighten / replace)', 'Réparer tout de suite (consigner, resserrer / remplacer)'], S.dT > 40, [S.dT > 40 ? 'Right for this exercise scale.' : `ΔT ${S.dT} °C is in the "repair soon" band.`, S.dT > 40 ? 'Exact pour cette échelle d’exercice.' : `ΔT ${S.dT} °C est dans la plage « réparer bientôt ».`]), O(['Repair soon (planned)', 'Réparer bientôt (planifié)'], S.dT <= 40, [S.dT <= 40 ? 'Right for this exercise scale.' : `ΔT ${S.dT} °C is above 40 °C: repair at once.`, S.dT <= 40 ? 'Exact pour cette échelle d’exercice.' : `ΔT ${S.dT} °C dépasse 40 °C : réparer tout de suite.`]), O(['Nothing to do', 'Rien à faire'], false, ['An overheating connection always needs action.', 'Une connexion qui chauffe demande toujours une action.'])] : [O(['Thermography done under load: no anomaly', 'Thermographie faite en charge : pas d’anomalie'], true, ['Note the load at the time of the survey.', 'Notez la charge au moment du relevé.'])], keep: true },
      { t: ['Lockout', 'Consignation'], kind: 'choice', q: L('Safe isolation, in order:', 'Isolement sûr, dans l’ordre :'), opts: [O(['Identify, isolate, lock and tag, prove the tester, verify absence of voltage, prove the tester again', 'Identifier, séparer, condamner et étiqueter, vérifier le VAT, vérifier l’absence de tension, revérifier le VAT'], true, ['The CYCLOPS APE course: prove the tester before and after.', 'Le cours APE CYCLOPS : vérifier le VAT avant et après.'], () => tool('lock', 'panel', { at: [-11.6, 1.6, 7.32] })), O(['Open the breaker and start working', 'Ouvrir le disjoncteur et commencer'], false, ['No lock, no proof of absence of voltage: dangerous.', 'Ni condamnation ni vérification d’absence de tension : dangereux.'], (S2) => { S2.flags.unsafe = true; })] },
      { t: ['Insulation resistance', 'Résistance d’isolement'], kind: 'choice', q: L('400 V circuits: test voltage and minimum (CYCLOPS APE course, to verify)?', 'Circuits 400 V : tension d’essai et minimum (cours APE CYCLOPS, à vérifier) ?'), opts: [O(['500 V DC, at least 1 MΩ', '500 V continu, au moins 1 MΩ'], true, ['Up to 500 V: 500 V DC and 1 MΩ in the course.', 'Jusqu’à 500 V : 500 V continu et 1 MΩ dans le cours.']), O(['1000 V DC, at least 0.5 MΩ', '1000 V continu, au moins 0,5 MΩ'], false, ['Not the course values for 400 V circuits.', 'Ce ne sont pas les valeurs du cours pour les circuits 400 V.'])] },
      { t: ['Measure the circuits', 'Mesurer les circuits'], kind: 'meter', q: L('Disconnect sensitive equipment, then measure each outgoing circuit between conductors and earth.', 'Débranchez les équipements sensibles, puis mesurez chaque départ entre conducteurs et terre.'), cols: [['Circuit', 'Départ'], ['Reading', 'Mesure'], ['Below 1 MΩ?', 'Sous 1 MΩ ?']], btn: ['Measure', 'Mesurer'], sheet: ['Course minimum used here: 1 MΩ at 500 V DC.', 'Minimum du cours utilisé ici : 1 MΩ sous 500 V continu.'],
        rows: (S2) => [1, 2, 3, 4, 5].map((i) => { const low = S2.lowIR === i; const v = low ? r1(rnd(0.2, 0.7)) : Math.round(rnd(40, 400)); return { name: [`Q${i}`, `Q${i}`], show: `${v} MΩ`, bad: low }; }),
        explain: (S2) => S2.lowIR > 0 ? L(`Circuit Q${S2.lowIR} is below 1 MΩ: find the fault (damp cable, damaged insulation) before re-energising.`, `Le départ Q${S2.lowIR} est sous 1 MΩ : trouver le défaut (câble humide, isolant abîmé) avant de remettre sous tension.`) : L('All circuits are well above 1 MΩ.', 'Tous les départs sont bien au-dessus de 1 MΩ.') },
      { t: ['RCD test', 'Essai du différentiel'], kind: 'choice', q: L(S.rcdOk ? 'After re-energising, you press the RCD test button: it trips.' : 'After re-energising, you press the RCD test button: nothing happens.', S.rcdOk ? 'Après remise sous tension, vous appuyez sur le bouton test du différentiel : il déclenche.' : 'Après remise sous tension, vous appuyez sur le bouton test du différentiel : rien ne se passe.'), opts: [O(['RCD working', 'Différentiel en état de marche'], S.rcdOk, [S.rcdOk ? 'Right; a trip-time test with an RCD tester completes it.' : 'It did not trip: it is a defect.', S.rcdOk ? 'Exact ; un essai de temps de déclenchement au contrôleur le complète.' : 'Il n’a pas déclenché : c’est un défaut.']), O(['RCD defective: replace it', 'Différentiel défectueux : à remplacer'], !S.rcdOk, [!S.rcdOk ? 'Right: people are not protected.' : 'It tripped correctly.', !S.rcdOk ? 'Exact : les personnes ne sont pas protégées.' : 'Il a déclenché correctement.'])], keep: true },
      { t: ['Decision', 'Décision'], kind: 'decide', q: L('Your conclusion:', 'Votre conclusion :'), opts: [['accept', ['Compliant: no defect', 'Conforme : aucun défaut']], ['reject', ['Defects to correct (list in the report)', 'Défauts à corriger (liste au rapport)']]],
        right: (S2) => (S2.hot || S2.lowIR > 0 || !S2.rcdOk ? 'reject' : 'accept'),
        why: (S2) => { const r = []; if (S2.hot) r.push(L(`hot terminal (+${S2.dT} °C)`, `borne chaude (+${S2.dT} °C)`)); if (S2.lowIR > 0) r.push(L(`low insulation on Q${S2.lowIR}`, `isolement faible sur Q${S2.lowIR}`)); if (!S2.rcdOk) r.push(L('RCD does not trip', 'différentiel qui ne déclenche pas')); return r.length ? L('Defects: ', 'Défauts : ') + r.join(', ') + '.' : L('No defect in this exercise.', 'Aucun défaut dans cet exercice.'); } }
    ] }
  ];
  // fix a title typo-free for the UT weld job
  JOBS.find((j) => j.disc === 'UT' && j.target === 'spool').title = () => L('Angle-beam UT of the butt weld (shear wave)', 'UT par traducteur d’angle de la soudure (ondes transversales)');

  // APE: what the thermography can tell, once we know whether it was done under load
  function severity(S) {
    const seen = S.hot && !S.flags.irDead;
    if (!seen) return { q: L('No hot spot was recorded. What goes in the report?', 'Aucun point chaud relevé. Que mettre au rapport ?'), opts: [O([S.flags.irDead ? 'Thermography done without load: not valid, to redo under load' : 'Thermography done under load: no anomaly', S.flags.irDead ? 'Thermographie faite hors charge : non valable, à refaire en charge' : 'Thermographie faite en charge : pas d’anomalie'], true, [S.flags.irDead ? 'With no current nothing heats: the survey proves nothing.' : 'Note the load at the time of the survey.', S.flags.irDead ? 'Sans courant rien ne chauffe : le relevé ne prouve rien.' : 'Notez la charge au moment du relevé.']), O([S.flags.irDead ? 'Thermography: no anomaly' : 'Thermography not needed', S.flags.irDead ? 'Thermographie : pas d’anomalie' : 'Thermographie inutile'], false, [S.flags.irDead ? 'A survey without load cannot show a loose terminal.' : 'It is the only way to see overheating.', S.flags.irDead ? 'Un relevé hors charge ne peut pas montrer une borne desserrée.' : 'C’est le seul moyen de voir un échauffement.'])] };
    return { q: L(`The terminal is ${S.dT} °C above the same terminal on the other phases. With the exercise scale (ΔT over 40 °C: repair at once; 10–40 °C: repair soon), what do you do?`, `La borne est ${S.dT} °C au-dessus de la même borne sur les autres phases. Avec l’échelle d’exercice (ΔT au-delà de 40 °C : réparer tout de suite ; 10–40 °C : réparer bientôt), que faites-vous ?`),
      opts: [O(['Repair at once (lockout, re-tighten / replace)', 'Réparer tout de suite (consigner, resserrer / remplacer)'], S.dT > 40, [S.dT > 40 ? 'Right for this exercise scale.' : `ΔT ${S.dT} °C is in the "repair soon" band.`, S.dT > 40 ? 'Exact pour cette échelle d’exercice.' : `ΔT ${S.dT} °C est dans la plage « réparer bientôt ».`]), O(['Repair soon (planned)', 'Réparer bientôt (planifié)'], S.dT <= 40, [S.dT <= 40 ? 'Right for this exercise scale.' : `ΔT ${S.dT} °C is above 40 °C: repair at once.`, S.dT <= 40 ? 'Exact pour cette échelle d’exercice.' : `ΔT ${S.dT} °C dépasse 40 °C : réparer tout de suite.`]), O(['Nothing to do', 'Rien à faire'], false, ['An overheating connection always needs action.', 'Une connexion qui chauffe demande toujours une action.'])] };
  }
  // MT yoke: legs against the surface; poles across the weld or along it
  function yokeRot(target, dir) {
    if (target === 'spool') return dir === 'across' ? [Math.PI / 2, 0, 0] : [0, Math.PI / 2, Math.PI / 2];
    return dir === 'across' ? [0, Math.PI / 2, 0] : [0, 0, 0];
  }

  // VT undercut depth question, built from the scenario
  function undercutStep() {
    return { t: ['Undercut depth', 'Profondeur du caniveau'], kind: 'choice', keep: true,
      enter: (S) => { const u = S.flaws.find((f) => f.k === 'undercut'); const cur = st.steps[st.i]; cur.q = u ? L(`Your weld gauge reads ${u.depthU} mm at the deepest point of the undercut. The job sheet limit is 0.5 mm.`, `Votre jauge lit ${u.depthU} mm au point le plus profond du caniveau. La limite de la fiche est 0,5 mm.`) : L('You found no undercut with the gauge.', 'Vous ne trouvez aucun caniveau avec la jauge.'); cur.opts = u ? [O(['Within the limit', 'Dans la limite'], u.depthU <= 0.5, [u.depthU <= 0.5 ? 'Right.' : `${u.depthU} mm is deeper than 0.5 mm.`, u.depthU <= 0.5 ? 'Exact.' : `${u.depthU} mm dépasse 0,5 mm.`]), O(['Over the limit', 'Au-delà de la limite'], u.depthU > 0.5, [u.depthU > 0.5 ? 'Right.' : `${u.depthU} mm is within 0.5 mm.`, u.depthU > 0.5 ? 'Exact.' : `${u.depthU} mm est dans la limite de 0,5 mm.`])] : [O(['No undercut to record', 'Aucun caniveau à noter'], true, ['Right.', 'Exact.'])]; } };
  }
  // RT film density check, built from the exposure. A film out of density or without IQI is never valid,
  // whatever is answered.
  function densityStep() {
    return { t: ['Film quality', 'Qualité du film'], kind: 'choice', keep: true,
      enter: (S) => { if (S.density < 1.8) S.flags.badFilm = true; if (S.density < 2 || S.density > 4 || !S.flags.iqi) S.flags.invalid = true; const cur = st.steps[st.i]; cur.q = L(`The densitometer reads ${S.density.toFixed(1)} in the weld area${S.flags.iqi ? ' and the required IQI wire is visible' : ', and there is no IQI'}. The CYCLOPS RT course (ASME, to verify) gives a minimum of 2.0 for gamma rays, maximum 4.0. The film is:`, `Le densitomètre lit ${S.density.toFixed(1)} dans la zone soudée${S.flags.iqi ? ' et le fil IQI requis est visible' : ', et il n’y a pas d’IQI'}. Le cours RT CYCLOPS (ASME, à vérifier) donne un minimum de 2,0 en gamma, maximum 4,0. Le film est :`); const good = S.density >= 2 && S.density <= 4 && S.flags.iqi; cur.opts = [O(['Acceptable for interpretation', 'Acceptable pour l’interprétation'], good, [good ? 'Right: density and IQI are within the course values.' : 'No: it does not meet density or IQI — re-shoot.', good ? 'Exact : densité et IQI dans les valeurs du cours.' : 'Non : densité ou IQI non conformes — refaire le cliché.']), O(['Not acceptable: re-shoot', 'Non acceptable : refaire le cliché'], !good, [!good ? 'Right: a film that fails density or IQI cannot be interpreted.' : 'It meets the course values.', !good ? 'Exact : un film hors densité ou sans IQI ne s’interprète pas.' : 'Il respecte les valeurs du cours.'], (S2) => { if (!good) S2.flags.invalid = true; })]; } };
  }

  /* ---------- thickness survey (UT job and APVG job) ---------- */
  function thicknessScenario() {
    const nominal = 12, tmin = 9.5, cols = 6, rows = 4;
    const thinC = pickOne([3, 4, 5]), thinR = pickOne([2, 3]), depthMax = pickOne([1.8, 2.6, 3.4]);
    const grid = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const d = Math.hypot((c - thinC) * 1.1, (r - thinR) * 1.3); grid.push(r1(nominal - 0.15 + rnd(-0.12, 0.12) - depthMax * Math.exp(-d * d / 1.6))); }
    return { nominal, tmin, grid, read: new Map(), prevMin: 11.4, years: 8, calError: 1.07, flags: {}, bad: [] };
  }
  function thicknessSteps(S, disc) {
    return [
      { t: ['Probe', 'Traducteur'], kind: 'choice', q: L('Corrosion thickness survey of the shell: which probe?', 'Relevé d’épaisseur de corrosion de la virole : quel traducteur ?'), opts: [O(['Dual-element (TR) probe with a thickness gauge', 'Traducteur double élément (E/R) avec un mesureur d’épaisseur'], true, ['Dual probes measure thin, corroded walls well, close to the surface.', 'Les traducteurs E/R mesurent bien les parois minces et corrodées, près de la surface.']), O(['70° angle probe', 'Traducteur d’angle 70°'], false, ['Angle probes are for welds, not wall thickness.', 'Les traducteurs d’angle sont pour les soudures, pas l’épaisseur de paroi.'])] },
      { t: ['Calibration', 'Étalonnage'], kind: 'choice', q: L('How do you calibrate the gauge?', 'Comment étalonnez-vous le mesureur ?'), opts: [O(['On a step block of the same material (carbon steel), covering the expected thicknesses', 'Sur un bloc à gradins du même matériau (acier carbone), couvrant les épaisseurs attendues'], true, ['Same sound velocity, so readings are true.', 'Même vitesse du son, donc des lectures justes.']), O(['On the aluminium block that was in the case', 'Sur le bloc aluminium qui était dans la valise'], false, ['Wrong velocity: every reading will be off by several percent.', 'Mauvaise vitesse : toutes les lectures seront fausses de plusieurs pourcents.'], (S2) => { S2.flags.badCal = true; })] },
      { t: ['Surface', 'Surface'], kind: 'choice', q: L('The shell is painted and has loose rust near the saddle:', 'La virole est peinte et a de la rouille non adhérente près de la selle :'), opts: [O(['Remove loose rust; measure on bare metal or use an echo-to-echo mode through sound paint', 'Retirer la rouille non adhérente ; mesurer sur métal nu ou utiliser un mode écho-écho à travers une peinture saine'], true, ['Otherwise paint thickness is added to the steel.', 'Sinon l’épaisseur de peinture s’ajoute à l’acier.']), O(['Measure through rust and paint as they are', 'Mesurer à travers rouille et peinture telles quelles'], false, ['Readings would be too high and unstable.', 'Les lectures seraient trop fortes et instables.'])] },
      { t: ['Measure the grid', 'Mesurer la grille'], kind: 'grid', enter: () => { api.flyToPoint(TG.shell.cam[0], 1.8, 0.05, 0.25); const tex = api.canvasTex((g, w, h) => { g.strokeStyle = '#111'; g.lineWidth = 3; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.stroke(); } for (let j = 0; j <= 4; j++) { g.beginPath(); g.moveTo(0, j * h / 4); g.lineTo(w, j * h / 4); g.stroke(); } }, 256, 170); api.decal(tex, 0.9, 0.55, [-9.6, 1.43, -2.22], [0, -0.71, 0.71]); tool('probe', 'shell', { at: [-9.6, 1.4, -2.15], rot: [-0.8, 0, 0] }); }, q: L('Grid of 24 points over the area (thin-area map). Measure as many points as you can — at least 18.', 'Grille de 24 points sur la zone (carte des zones minces). Mesurez le plus de points possible — au moins 18.') },
      { t: ['Corrosion rate', 'Vitesse de corrosion'], kind: 'choice', keep: true,
        enter: (S2) => { const cur = st.steps[st.i]; const m = S2.measuredMin, rate = (S2.prevMin - m) / S2.years; cur.q = L(`Previous survey (${S2.years} years ago): minimum ${S2.prevMin} mm. Today your minimum is ${m.toFixed(1)} mm. Corrosion rate = (previous − actual) / years =`, `Relevé précédent (il y a ${S2.years} ans) : minimum ${S2.prevMin} mm. Aujourd’hui votre minimum est ${m.toFixed(1)} mm. Vitesse de corrosion = (précédent − actuel) / années =`); const right = Math.max(0, rate); S2.rate = right; const opts = shuffle([right, right * 2 + 0.05, Math.max(0.01, right / 2)]).map((v) => O([`${v.toFixed(2)} mm/year`, `${v.toFixed(2)} mm/an`], v === right, [`(${S2.prevMin} − ${m.toFixed(1)}) / ${S2.years} = ${right.toFixed(2)} mm/year.`, `(${S2.prevMin} − ${m.toFixed(1)}) / ${S2.years} = ${right.toFixed(2)} mm/an.`])); cur.opts = opts; } },
      { t: ['Remaining life', 'Durée de vie restante'], kind: 'choice', keep: true,
        enter: (S2) => { const cur = st.steps[st.i]; const m = S2.measuredMin; const rl = S2.rate > 0 ? (m - S2.tmin) / S2.rate : Infinity; S2.rl = rl; cur.q = L(`Remaining life = (actual − minimum required) / rate = (${m.toFixed(1)} − ${S2.tmin}) / ${S2.rate.toFixed(2)} (API 510 / 570 principle, check the edition). The result:`, `Durée de vie restante = (actuelle − minimale requise) / vitesse = (${m.toFixed(1)} − ${S2.tmin}) / ${S2.rate.toFixed(2)} (principe API 510 / 570, vérifier l’édition). Le résultat :`); const below = m < S2.tmin; cur.opts = below ? [O(['Below the minimum now: no remaining life', 'Déjà sous le minimum : aucune durée restante'], true, ['The wall is already thinner than required.', 'La paroi est déjà plus mince que requis.']), O(['About 10 years', 'Environ 10 ans'], false, ['The wall is already below the minimum.', 'La paroi est déjà sous le minimum.'])] : [O([`${isFinite(rl) ? rl.toFixed(1) : '∞'} years`, `${isFinite(rl) ? rl.toFixed(1) : '∞'} ans`], true, [isFinite(rl) ? `Next inspection at the latest at half of it (${(rl / 2).toFixed(1)} years) or the code maximum, whichever is less (API 510 principle, to verify).` : 'No measurable corrosion.', isFinite(rl) ? `Prochaine inspection au plus tard à la moitié (${(rl / 2).toFixed(1)} ans) ou au maximum du code, le plus court des deux (principe API 510, à vérifier).` : 'Pas de corrosion mesurable.']), O(['Infinite: no need to inspect again', 'Infinie : plus besoin d’inspecter'], false, ['Inspections continue at the planned interval even with low corrosion.', 'Les inspections continuent à l’intervalle prévu même avec une faible corrosion.'])]; } },
      ...(disc === 'UT' ? [{ t: ['Decision', 'Décision'], kind: 'decide', q: L('Your conclusion for this survey:', 'Votre conclusion pour ce relevé :'), opts: [['accept', ['Above the minimum: monitor, next survey at the calculated date', 'Au-dessus du minimum : surveiller, prochain relevé à la date calculée']], ['reject', ['Below the minimum: report to engineering for repair / assessment', 'Sous le minimum : signaler à l’ingénierie pour réparation / évaluation']], ['redo', ['Survey not valid: redo it', 'Relevé non valable : à refaire']]],
        right: (S2) => (S2.flags.badCal ? 'redo' : S2.trueMin < S2.tmin ? 'reject' : 'accept'),
        why: (S2, r) => r === 'redo' ? L(`The gauge was calibrated on the wrong material: readings were about 7 % too high (true minimum ${S2.trueMin.toFixed(1)} mm).`, `Le mesureur était étalonné sur le mauvais matériau : les lectures étaient environ 7 % trop fortes (vrai minimum ${S2.trueMin.toFixed(1)} mm).`) : r === 'reject' ? L(`True minimum ${S2.trueMin.toFixed(1)} mm is below ${S2.tmin} mm.`, `Le vrai minimum ${S2.trueMin.toFixed(1)} mm est sous ${S2.tmin} mm.`) : L(`True minimum ${S2.trueMin.toFixed(1)} mm stays above ${S2.tmin} mm.`, `Le vrai minimum ${S2.trueMin.toFixed(1)} mm reste au-dessus de ${S2.tmin} mm.`) }] : [])
    ];
  }

  /* ---------- rope and thermal views ---------- */
  function drawRope(g, S) {
    g.fillStyle = '#1d232a'; g.fillRect(0, 0, VW, VH);
    const y0 = CY;
    for (let x = -40; x < VW + 40; x += 26) { for (let k = 0; k < 6; k++) { g.strokeStyle = k % 2 ? '#8c8f93' : '#a9adb2'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + k * 4, y0 - 34); g.bezierCurveTo(x + 14 + k * 4, y0 - 10, x + 6 + k * 4, y0 + 10, x + 20 + k * 4, y0 + 34); g.stroke(); } }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y0 + 30, VW, 6);
    S.ropeSpots = [];
    const bw = S.broken || 0; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < bw; i++) { const x = 60 + r() * (VW - 120), y = y0 + (r() - 0.5) * 50; g.strokeStyle = '#d9dde2'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 6, y - 14 - r() * 8); g.stroke(); S.ropeSpots.push({ x: x + 5, y: y - 8, r: 22, id: 'wire' + i }); }
    if (S.birdcage) { const x = 420; g.strokeStyle = '#b9bdc2'; g.lineWidth = 5; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x, y0, 26, 52 + k * 2, 0, 0, 7); g.stroke(); } S.ropeSpots.push({ x, y: y0, r: 50, id: 'birdcage' }); }
    g.fillStyle = '#c7d2de'; g.font = '12px sans-serif'; g.fillText(L('one lay length', 'un pas de câblage'), 8, 18);
  }
  function ropeItems(S) { const c = document.createElement('canvas'); c.width = VW; c.height = VH; drawRope(c.getContext('2d'), S); return S.ropeSpots; }
  function drawThermal(g, S) {
    g.fillStyle = '#1a1060'; g.fillRect(0, 0, VW, VH);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { g.fillStyle = '#2d1c8a'; g.fillRect(40 + i * 58, 20 + row * 62, 40, 48); }
    g.fillStyle = '#3b1f8f'; g.fillRect(30, 200, 540, 18);
    for (let i = 0; i < 14; i++) { g.fillStyle = '#4a2a9e'; g.fillRect(36 + i * 38, 198, 22, 22); }
    if (S.hot && !S.flags.irDead) { const gr = g.createRadialGradient(470, 205, 2, 470, 205, 46); gr.addColorStop(0, '#ffffb0'); gr.addColorStop(.25, '#ffb020'); gr.addColorStop(.55, '#f72585'); gr.addColorStop(1, 'rgba(120,30,160,0)'); g.fillStyle = gr; g.fillRect(410, 150, 120, 110); }
    const lg = g.createLinearGradient(0, 0, 160, 0); ['#120a3c', '#3b1f8f', '#b5179e', '#f72585', '#ff9f1c', '#ffff99'].forEach((c, i) => lg.addColorStop(i / 5, c)); g.fillStyle = lg; g.fillRect(VW - 180, VH - 22, 160, 10);
    g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(S.hot && !S.flags.irDead ? `max ${(32 + S.dT).toFixed(0)} °C` : 'max 33 °C', VW - 180, VH - 28);
  }

  /* ======================= report ======================= */
  function report() {
    const S = st.s, job = st.job, pct = st.scoreMax ? Math.round(st.score / st.scoreMax * 100) : 0;
    const method = job.disc;
    let truth = '';
    if (S.flaws) {
      truth = S.flaws.length ? `<h3>${L('What was really in the weld', 'Ce qu’il y avait vraiment dans la soudure')}</h3><ul>${S.flaws.map((f) => {
        const v = shows(method, f, S.flags), found = (S.found || []).includes(f.k);
        const why = v ? (found ? L('found', 'trouvé') : L('visible with this method but not marked', 'visible avec cette méthode mais non marqué')) : reason(method, f, S.flags);
        return `<li class="${found ? 'cyin-ok' : v ? 'cyin-ko' : 'cyin-mid'}">${found ? '✔' : v ? '✘' : '◌'} <b>${esc(T2(FLAW[f.k].n))}</b>${f.len ? ` · ${f.len} mm` : ''} — ${esc(why)}</li>`;
      }).join('')}</ul>` : `<p class="cyin-ok">✔ ${L('This weld had no flaw.', 'Cette soudure n’avait aucun défaut.')}</p>`;
    }
    const mistakes = st.log.filter((l) => !l.ok);
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'plant-job:' + method, score: pct } }));
    body().innerHTML = `<h3>📄 ${L('Inspection report', 'Rapport d’inspection')} · ${esc(method)}</h3><p><b>${esc(st.job.title())}</b><br><span class="cyin-note">${esc(TG[job.target].name())}</span></p>
<p style="font-size:1.4rem;font-weight:800">${pct} %</p>${S.flags.unsafe ? `<div class="cyin-fb bad">⛔ ${L('A safety rule was broken: on a real site the job would be stopped.', 'Une règle de sécurité a été enfreinte : sur un vrai chantier le travail serait arrêté.')}</div>` : ''}
${truth}${mistakes.length ? `<h3>${L('To work on', 'À travailler')}</h3><ul class="cyin-rep">${mistakes.map((m) => `<li class="cyin-ko">${esc(m.text.replace(/^✗ /, ''))}</li>`).join('')}</ul>` : `<p class="cyin-ok">✔ ${L('Every step done right.', 'Chaque étape faite correctement.')}</p>`}
<p class="cyin-note">${L('Training simulation. Exercise job-sheet limits are not code values; course values are marked “to verify”. The governing code edition and the approved procedure decide.', 'Simulation de formation. Les limites de la fiche d’exercice ne sont pas des valeurs de code ; les valeurs des cours sont marquées « à vérifier ». L’édition du code applicable et la procédure approuvée décident.')}</p>
<div class="cyin-row"><button type="button" class="cyin-go" data-again>🔄 ${L('Same job, new part', 'Même travail, nouvelle pièce')}</button><button type="button" data-other>🧰 ${L('Another job', 'Autre travail')}</button>${window.CYPRO && window.CYPRO.COURSES && window.CYPRO.COURSES[method] ? `<button type="button" data-course>🎓 ${L('Open the course', 'Ouvrir le cours')} ${esc(method)}</button>` : ''}</div>`;
    body().querySelector('[data-again]').addEventListener('click', () => startJob(job));
    body().querySelector('[data-other]').addEventListener('click', chooseDiscipline);
    const c = body().querySelector('[data-course]'); if (c) c.addEventListener('click', () => window.CYPRO.open(method));
  }
  function reason(method, f, flags) {
    const surf = FLAW[f.k].surf;
    if (method === 'PT') { if (!surf) return L('internal: penetrant cannot reach it — volumetric NDT (RT/UT) is needed', 'interne : le pénétrant ne peut pas l’atteindre — un contrôle volumique (RT/UT) est nécessaire'); if (flags.dirty) return L('the surface was not cleaned: penetrant could not enter', 'la surface n’était pas nettoyée : le pénétrant n’a pas pu entrer'); if (flags.overwash) return L('washed out by spraying the remover', 'lessivé en pulvérisant le solvant'); if (flags.shortDwell) return L('dwell too short for a tight crack', 'imprégnation trop courte pour une fissure fine'); }
    if (method === 'MT') { if (f.k === 'crackL' && !flags.across) return L('parallel to the only field used: a second direction was needed', 'parallèle au seul champ utilisé : une seconde direction était nécessaire'); if (f.k === 'crackT' && !flags.along) return L('transverse crack: needs a field along the weld', 'fissure transversale : il faut un champ dans le sens de la soudure'); if (!surf) return L('too deep for MT — volumetric NDT is needed', 'trop profond pour le MT — un contrôle volumique est nécessaire'); }
    if (method === 'VT') return f.k.startsWith('crack') ? L('too tight to see by eye — PT or MT finds it', 'trop fine pour l’œil — le PT ou le MT la trouve') : L('not visible from the surface — other NDT is needed', 'invisible depuis la surface — un autre CND est nécessaire');
    if (method === 'RT') { if (flags.badFilm) return L('the film was too light to show anything', 'le film était trop clair pour montrer quoi que ce soit'); if (f.k.startsWith('crack') || f.k === 'lof') return L('planar flaw not aligned with the beam: RT can miss it — UT is better for planar flaws', 'défaut plan non aligné avec le faisceau : la RT peut le manquer — l’UT est meilleur pour les défauts plans'); }
    if (method === 'UT') return f.k === 'undercut' ? L('surface profile flaw: VT, PT or MT', 'défaut de profil en surface : VT, PT ou MT') : L('weak reflector for UT', 'réflecteur faible en UT');
    return L('not visible with this method', 'invisible avec cette méthode');
  }

  let forced = null; // a trainer (or a test) can set the next hidden condition: CYINSPECT.force({ flaws: [...] })
  window.CYINSPECT = { open, close, JOBS, shows, weldScenario, rejectable, force: (values) => { forced = values; } };
}());
