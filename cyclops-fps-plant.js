/* CYCLOPS first-person simulator — APVG, APL and APE missions (3 each), built on one "walk-down" pattern:
   PPE, documents (nameplate, dossier, register), identification of components (E → name it),
   measurements with the right instrument (UT thickness gauge, caliper, insulation tester, earth tester…),
   functional tests (crane pendant, limit switch, brake, lockout and verification of absence of voltage),
   findings recorded where they are (R) and a report. Electrical work is on a de-energised training board:
   every live-looking value is simulated. All limits are exercise values from the job sheets. */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const choose = (arr, n) => arr.slice().sort(() => Math.random() - 0.5).slice(0, n);
  const DEC = [['accept', ['Acceptable / no action', 'Acceptable / sans action']], ['monitor', ['Record and monitor', 'Enregistrer et surveiller']], ['repair', ['Repair / correct before use', 'Réparer / corriger avant usage']], ['stop', ['Remove from service now', 'Retirer du service immédiatement']]];
  const CONC = [['ok', ['Fit for service', 'Apte au service']], ['cond', ['Fit for service after the listed corrections', 'Apte après les corrections listées']], ['nok', ['Not fit for service', 'Inapte au service']]];

  /* ---------------- shared builders ---------------- */
  const wp = (A, o) => { const v = new A.THREE.Vector3(); o.getWorldPosition(v); return v; };
  function ppe(A, obj, text) { A.target({ id: 'ppe', name: ['PPE rack', 'Râtelier EPI'], obj, act: { label: () => (A.isSafe('ppe') ? A.L('PPE worn', 'EPI portés') : A.T2(text || ['Put on helmet, gloves, glasses, safety shoes', 'Mettre casque, gants, lunettes, chaussures'])), fn: () => { A.safe('ppe'); A.setGloves(true); } } }); }
  function paper(A, pos, rotY = 0) { const s = A.box(0.21, 0.003, 0.297, A.mat('paper', { color: 0xf8f8f2 }), pos[0], pos[1] + 0.002, pos[2]); s.rotation.y = rotY; A.add(s); return s; }
  function doc(A, st, id, obj, title, rows) { st.docs.add(id); A.target({ id: 'doc_' + id, name: title, obj, act: { label: () => A.L('Read: ', 'Lire : ') + A.T2(title), fn: (A2) => { A2.doc(title, typeof rows === 'function' ? rows(A2) : rows); st.read.add(id); if ([...st.docs].every((d) => st.read.has(d))) A2.done('docs'); } } }); }
  // E on a component → name it from a list; one try each.
  function ident(A, st, id, obj, right, wrong) {
    st.comps.add(id);
    A.target({ id: 'c_' + id, name: ['Component', 'Composant'], obj, act: { label: () => (st.named.has(id) ? A.L('Identified: ', 'Identifié : ') + A.T2(right) : A.L('Identify this component', 'Identifier ce composant')), when: () => true, fn: (A2) => {
      if (st.named.has(id)) { A2.toast(A2.T2(right)); return; }
      const opts = [right, ...wrong].sort(() => Math.random() - 0.5);
      A2.panel(`<h2>🔎 ${A2.L('What is this component?', 'Quel est ce composant ?')}</h2><div class="cyfps-grid">${opts.map((o, i) => `<button type="button" data-o="${i}">${A2.esc(A2.T2(o))}</button>`).join('')}</div>`, (card) => card.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
        const ok = opts[Number(b.dataset.o)] === right; st.named.add(id);
        A2.check('identification', ok, ok ? A2.L('Identified: ', 'Identifié : ') + A2.T2(right) : A2.L('Wrong name for: ', 'Mauvais nom pour : ') + A2.T2(right), ok ? '' : A2.L('Learn the components and their function: you cannot inspect what you cannot name.', 'Apprenez les composants et leur fonction : on n’inspecte pas ce qu’on ne sait pas nommer.'));
        A2.closePanel(); A2.toast(ok ? '✔ ' + A2.T2(right) : '✘ ' + A2.L('It is: ', 'C’est : ') + A2.T2(right), ok ? 'good' : 'bad');
        if (st.named.size >= st.comps.size) A2.done('ident');
      })));
    } } });
  }
  function decalAt(A, st, kind, p, n, w = 0.25, h = 0.2) {
    const T = st.tex || (st.tex = {
      rust: A.canvasTex((g, W, H) => { for (let i = 0; i < 120; i++) { const x = W / 2 + (Math.random() - 0.5) * W * 0.8, y = H / 2 + (Math.random() - 0.5) * H * 0.8, r = 5 + Math.random() * 25; const gr = g.createRadialGradient(x, y, 0, x, y, r); const c = ['122,59,18', '150,80,28', '90,42,12'][i % 3]; gr.addColorStop(0, `rgba(${c},.6)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); } }),
      stain: A.canvasTex((g, W, H) => { for (let i = 0; i < 14; i++) { const x = W * 0.3 + Math.random() * W * 0.4, l = H * (0.4 + Math.random() * 0.6); const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(40,32,22,.85)'); gr.addColorStop(1, 'rgba(40,32,22,0)'); g.fillStyle = gr; g.fillRect(x, 0, 4 + Math.random() * 8, l); } }, 128, 256),
      burn: A.canvasTex((g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(10,8,6,1)'); gr.addColorStop(0.5, 'rgba(70,40,20,.8)'); gr.addColorStop(1, 'rgba(120,90,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, 64, 64),
      cut: A.canvasTex((g, W, H) => { g.strokeStyle = 'rgba(250,240,220,1)'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.2, H * 0.3); g.lineTo(W * 0.8, H * 0.7); g.stroke(); g.strokeStyle = 'rgba(30,30,30,.8)'; g.lineWidth = 2; g.stroke(); }, 128, 128)
    });
    return A.decal(T[kind], w, h, [p.x, p.y, p.z], [n.x, n.y, n.z]);
  }
  // Thickness measurement locations (TML): gel then UT thickness gauge.
  function tml(A, st, n, p, nrm, value) {
    const lb = A.label(String(n), 0.07, 0.07, { size: 300, bg: '#ffffff', fg: '#c00' }); lb.position.copy(p).addScaledVector(nrm, 0.004); lb.lookAt(lb.position.clone().add(nrm)); A.add(lb);
    st.tml.set(n, { value, measured: false, wet: false, pos: p.clone(), reads: [] });
    A.target({ id: 'tml' + n, name: [`Thickness point TML ${n}`, `Point de mesure TML ${n}`], obj: lb, useOn: (A2, it, f, phase) => { if (phase !== 'down' || it.id !== 'gel') return false; st.tml.get(n).wet = true; A2.sound('spray'); A2.toast(A2.L(`Couplant on TML ${n}.`, `Couplant sur TML ${n}.`)); return true; }, prompt: (A2, it) => (it.id === 'gel' ? A2.L('put couplant', 'mettre du couplant') : null),
      measure: { thk: (A2) => {
        const t = st.tml.get(n); if (!t.wet) { A2.toast(A2.L('No reading: put couplant on the point first.', 'Pas de mesure : mettez d’abord du couplant sur le point.'), 'bad'); return null; }
        if (!st.cal) A2.mistake('operation', A2.L('Thickness gauge used before checking it on the step block', 'Mesureur utilisé avant vérification sur la cale à gradins'), A2.L('Check the gauge on a reference thickness close to the expected wall (step block) before measuring, and record it.', 'Vérifiez le mesureur sur une épaisseur de référence proche de la paroi attendue (cale à gradins) avant de mesurer, et notez-le.'), 'tmlcal');
        // dual-element probe: second reading with the probe turned 90°, the lower value is reported
        const v = +(t.value + rnd(-0.05, 0.05) + (t.reads.length ? rnd(-0.12, 0.04) : 0)).toFixed(2); t.reads.push(v); t.measured = t.reads.length >= 2;
        if ([...st.tml.values()].every((x) => x.measured)) A2.done('thk');
        const min = Math.min(...t.reads).toFixed(2);
        return { v: v.toFixed(2), unit: 'mm', text: t.reads.length === 1 ? A2.L(`TML ${n} — reading 1/2 (probe 0°): turn the probe 90° and measure again`, `TML ${n} — mesure 1/2 (sonde 0°) : tournez la sonde de 90° et mesurez à nouveau`) : A2.L(`TML ${n} — reading ${t.reads.length} (probe 90°) · report the minimum ${min} mm`, `TML ${n} — mesure ${t.reads.length} (sonde 90°) · noter le minimum ${min} mm`) };
      } } });
  }
  function gel(A, at) { const g = A.group(); A.cyl(0.03, 0.03, 0.13, A.mat('gel', { color: 0x4aa3df }), 0, 0.065, 0, g); A.cyl(0.008, 0.015, 0.03, A.mat('white'), 0, 0.145, 0, g); return A.item({ id: 'gel', name: ['Couplant gel', 'Gel couplant'], obj: g, at, grip: { p: [0, -0.06, -0.02], r: [0.2, 0, 0] } }); }
  function box3(A, col, w = 0.08, h = 0.05, d = 0.14) { const g = A.group(); A.box(w, h, d, A.mat('inst' + col, { color: col, roughness: 0.5 }), 0, h / 2, 0, g); A.box(w * 0.7, 0.002, d * 0.35, A.mat('screen'), 0, h + 0.001, -d * 0.2, g); return g; }
  // generic walk-down mission
  function walk(def) {
    const base = [
      { id: 'docs', t: ['Read the documents', 'Lire les documents'], free: true, hint: ['Nameplate, dossier or register: E on each.', 'Plaque, dossier ou registre : E sur chacun.'] },
      { id: 'ident', t: ['Identify the main components', 'Identifier les composants principaux'], free: true, hint: ['E on each component and choose its name.', 'E sur chaque composant et choisissez son nom.'] }
    ];
    const m = Object.assign({ ordered: false, decisions: DEC, conclusions: CONC }, def, {
      objectives: [...base, ...def.objectives, { id: 'rec', t: ['Record each finding where it is (R)', 'Enregistrer chaque constat à son emplacement (R)'], optional: true, free: true, hint: ['Look at the problem, press R, name it and decide.', 'Regardez le problème, appuyez sur R, nommez-le et décidez.'] }],
      setup(A, opts) {
        const st = this.st = { docs: new Set(), read: new Set(), comps: new Set(), named: new Set(), tml: new Map(), truth: [], flags: {} };
        def.build.call(this, A, st, opts);
      },
      onFinding(A) { A.done('rec'); },
      truth() { return this.st ? this.st.truth : []; },
      conclusion() { const t = this.st.truth; return t.some((x) => x.decision === 'stop' || (Array.isArray(x.decision) && x.decision.includes('stop'))) ? 'nok' : t.length ? 'cond' : 'ok'; },
      aiContext() { return `${def.dept} walk-down. Components identified ${this.st.named.size}/${this.st.comps.size}. Documents read ${this.st.read.size}/${this.st.docs.size}. TML measured: ${[...this.st.tml.entries()].filter((e) => e[1].measured).map((e) => e[0]).join(',') || 'none'}. ${this.ctx ? this.ctx() : ''}`; },
      assess(A) { const L2 = A.L; A.check('documentation', A.isDone('docs'), L2('Documents read', 'Documents lus'), L2('The nameplate, dossier and register give the limits you inspect against.', 'La plaque, le dossier et le registre donnent les limites de l’inspection.'), 2); A.check('identification', A.isDone('ident'), L2('All main components identified', 'Tous les composants principaux identifiés'), '', 1); if (this.assessExtra) this.assessExtra(A); }
    });
    window.CYFPS.mission(m);
  }
  const T = (label, type, pos, decision, extra = {}) => Object.assign({ label, type, pos, r: extra.r || 0.35, decision }, extra);

  /* ================= APVG ================= */
  const PVTYPES = [['thin', ['Wall thinning below t-min', 'Amincissement sous t-min']], ['corr', ['External corrosion / coating breakdown', 'Corrosion externe / revêtement dégradé']], ['leak', ['Leak (flange, valve, gland)', 'Fuite (bride, vanne, presse-étoupe)']], ['psv', ['Safety valve not compliant', 'Soupape non conforme']], ['gauge', ['Pressure gauge not compliant', 'Manomètre non conforme']], ['earth', ['Earthing / bonding missing', 'Mise à la terre / liaison absente']], ['doc', ['Documentation / periodic inspection problem', 'Problème de documentation / d’inspection périodique']], ['level', ['Water level device problem', 'Problème d’indicateur de niveau']], ['bolt', ['Missing or loose bolt', 'Boulon manquant ou desserré']], ['cui', ['Corrosion under insulation (damaged cladding)', 'Corrosion sous calorifuge (bardage abîmé)']], ['other', ['Other', 'Autre']]];
  // Reference step block (5 / 10 / 15 / 20 mm): measure the step closest to the expected wall to verify the gauge.
  function stepBlock(A, st, at) {
    const g = A.group(); const sm = A.mat('stepblk', { color: 0xb8bec6, metalness: 0.8, roughness: 0.32 });
    [5, 10, 15, 20].forEach((h, i) => A.box(0.03, h / 1000, 0.05, sm, -0.045 + i * 0.03, h / 2000, 0, g));
    const lb = A.label('5  10  15  20', 0.12, 0.018, { size: 40, bg: '#d8dde2' }); lb.position.set(0, 0.0105, 0.026); g.add(lb);
    g.position.set(at[0], at[1], at[2]); A.add(g); A.surface(g); st.cal = false;
    A.target({ id: 'stepblk', name: ['Reference step block 5–20 mm', 'Cale à gradins de référence 5–20 mm'], obj: g, measure: { thk: (A2, f) => { const lx = g.worldToLocal(f.point.clone()).x; const i = Math.max(0, Math.min(3, Math.round((lx + 0.045) / 0.03))); const ref = [5, 10, 15, 20][i]; st.cal = true; A2.toast(A2.L(`Gauge verified on the ${ref}.0 mm step ✓`, `Mesureur vérifié sur le gradin de ${ref},0 mm ✓`), 'good'); return { v: (ref + rnd(-0.02, 0.02)).toFixed(2), unit: 'mm', text: A2.L(`Reference ${ref}.00 mm — gauge OK`, `Référence ${ref},00 mm — mesureur OK`) }; } } });
  }
  const thkGauge = (A, at) => A.meter({ id: 'utg', kind: 'thk', name: ['UT thickness gauge', 'Mesureur d’épaisseur UT'], at, obj: box3(A, 0xf2b705), info: ['Digital thickness gauge with a dual-element probe: couplant first, then left click on the point.', 'Mesureur numérique avec traducteur double : couplant d’abord, puis clic gauche sur le point.'] });

  walk({
    id: 'apvg-vessel', group: 'APVG', dept: 'APVG', aiMethod: 'APVG', icon: '🛢', spawn: [-22, 13.5, 0],
    title: ['APVG — pressure vessel periodic inspection', 'APVG — inspection périodique d’un appareil à pression'],
    desc: ['Walk around a horizontal air receiver: nameplate, dossier, safety valve, gauge, earthing, external condition and UT thickness points.', 'Faites le tour d’un réservoir d’air horizontal : plaque, dossier, soupape, manomètre, mise à la terre, état externe et points d’épaisseur UT.'],
    brief: ['Periodic external inspection of a pressure vessel (training). Read the nameplate and the dossier, identify the components, check the safety accessories, measure the wall thickness and record every non-conformity.', 'Inspection périodique externe d’un appareil à pression (formation). Lisez la plaque et le dossier, identifiez les composants, vérifiez les accessoires de sécurité, mesurez l’épaisseur et enregistrez chaque non-conformité.'],
    procedure: ['CYCLOPS exercise APVG-EX-01 (training summary; the real requirements come from the Algerian regulation on pressure equipment — e.g. executive decree 90-245 — and the applicable code, to verify)', 'Exercice CYCLOPS APVG-EX-01 (résumé de formation ; les exigences réelles viennent de la réglementation algérienne des équipements sous pression — ex. décret exécutif 90-245 — et du code applicable, à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear PPE', 'Porter les EPI'] }, { id: 'rail', t: ['Use the stairs and handrail to reach the top (no climbing on the vessel)', 'Utiliser l’escalier et la rampe pour accéder au dessus (pas d’escalade sur l’appareil)'] }],
    objectives: [{ id: 'psvc', t: ['Check the safety valve tag against the nameplate', 'Comparer la plaque de la soupape à la plaque de l’appareil'], hint: ['From the platform, E on the red safety valve.', 'Depuis la plateforme, E sur la soupape rouge.'] }, { id: 'gc', t: ['Check the pressure gauge', 'Vérifier le manomètre'], hint: ['E on the gauge: scale, red mark, calibration sticker.', 'E sur le manomètre : échelle, trait rouge, étiquette d’étalonnage.'] }, { id: 'thk', t: ['Measure all thickness points (TML 1–5)', 'Mesurer tous les points d’épaisseur (TML 1–5)'], hint: ['First verify the gauge on the step block. Then couplant on each point and two readings (turn the probe 90° between them); report the minimum.', 'Vérifiez d’abord le mesureur sur la cale à gradins. Puis couplant sur chaque point et deux mesures (tournez la sonde de 90° entre les deux) ; notez le minimum.'] }],
    findingTypes: PVTYPES,
    build(A, st) {
      const W = A.W.pv, TH = A.THREE, L = A.L; const V = (x, y, z) => new TH.Vector3(x, y, z);
      const defs = choose(['thin', 'corr', 'psv', 'gauge', 'earth', 'doc'], 3); st.defs = defs;
      ppe(A, W.ppe);
      A.frame((A2) => { if (A2.player.y > 2) A2.safe('rail'); });
      const PS = 10;
      doc(A, st, 'plate', W.plate, ['Vessel nameplate', 'Plaque de l’appareil'], [[L('Manufacturer', 'Fabricant'), 'CY-Steel (fictional)'], [L('Year', 'Année'), '2009'], ['PS', `${PS} bar`], ['TS', '−10 / +80 °C'], ['V', '6 m³'], [L('Fluid', 'Fluide'), L('Compressed air (group 2)', 'Air comprimé (groupe 2)')], [L('Test pressure', 'Pression d’épreuve'), '15 bar'], [L('Serial', 'N° de série'), 'AR-6000-118']]);
      const dt = A.W.pv.docTable; doc(A, st, 'dossier', paper(A, [dt.x, dt.h, dt.z]), ['Vessel dossier (extract)', 'Dossier de l’appareil (extrait)'], () => [[L('Last periodic inspection', 'Dernière inspection périodique'), defs.includes('doc') ? L('2019-03 (overdue per the exercise schedule)', '2019-03 (dépassée selon le calendrier d’exercice)') : '2025-04'], [L('Nominal shell thickness', 'Épaisseur nominale de virole'), '10.0 mm'], [L('t-min (design calculation)', 't-min (note de calcul)'), '7.6 mm'], [L('Safety valve', 'Soupape'), L(`Set pressure ≤ PS (${PS} bar)`, `Tarage ≤ PS (${PS} bar)`)], [L('Exercise schedule', 'Calendrier d’exercice'), L('Periodic inspection at least every 5 years (to verify in the regulation)', 'Inspection périodique au moins tous les 5 ans (à vérifier dans la réglementation)')]]);
      ident(A, st, 'shell', W.shell, ['Shell (cylindrical body)', 'Virole (corps cylindrique)'], [['Head', 'Fond'], ['Saddle', 'Selle']]);
      ident(A, st, 'manway', W.manway, ['Manway (inspection opening)', 'Trou d’homme'], [['Safety valve', 'Soupape'], ['Drain', 'Purge']]);
      ident(A, st, 'drain', W.drain, ['Drain', 'Purge'], [['Inlet nozzle', 'Piquage d’entrée'], ['Earthing', 'Mise à la terre']]);
      ident(A, st, 'earth', W.earth, ['Earthing connection', 'Connexion de mise à la terre'], [['Drain', 'Purge'], ['Anchor bolt', 'Boulon d’ancrage']]);
      ident(A, st, 'inlet', W.inletFlange, ['Inlet nozzle flange', 'Bride du piquage d’entrée'], [['Manway', 'Trou d’homme'], ['Safety valve', 'Soupape']]);
      const psvSet = defs.includes('psv') ? 11.5 : 10;
      A.target({ id: 'psv', name: ['Safety valve', 'Soupape de sûreté'], obj: W.psv, act: { label: () => L('Read the safety valve tag', 'Lire la plaque de la soupape'), fn: (A2) => { A2.doc(['Safety valve tag', 'Plaque de la soupape'], [[L('Set pressure', 'Pression de tarage'), `${psvSet} bar`], [L('Seal', 'Plomb'), L('present', 'présent')], [L('Last test', 'Dernier essai'), '2024-11']]); A2.done('psvc'); } } });
      const gExp = defs.includes('gauge');
      A.target({ id: 'gauge', name: ['Pressure gauge', 'Manomètre'], obj: W.gauge, act: { label: () => L('Check the pressure gauge', 'Vérifier le manomètre'), fn: (A2) => { A2.doc(['Pressure gauge', 'Manomètre'], [[L('Scale', 'Échelle'), '0–16 bar'], [L('Reading', 'Lecture'), '7.2 bar'], [L('Red mark at PS', 'Trait rouge à PS'), gExp ? L('missing', 'absent') : '10 bar'], [L('Calibration sticker', 'Étiquette d’étalonnage'), gExp ? L('expired 2021-06', 'expirée 2021-06') : L('valid until 2026-12', 'valide jusqu’à 2026-12')]]); A2.done('gc'); } } });
      const pts = [[-24.6, 75], [-23.1, 60], [-21.5, 80], [-20.0, 115], [-18.9, 70]];
      const thin = defs.includes('thin') ? 2 + Math.floor(Math.random() * 3) : 0;
      pts.forEach(([x, a], i) => { const r = a * Math.PI / 180; const n = V(0, Math.cos(r), Math.sin(r)); const p = V(x, 1.75 + 1.1 * Math.cos(r), 9 + 1.1 * Math.sin(r)); tml(A, st, i + 1, p, n, thin === i + 1 ? rnd(6.9, 7.3) : rnd(9.4, 9.9)); });
      gel(A, [-22.5, 0, 12.6]); thkGauge(A, [-22.0, 0, 12.6]); stepBlock(A, st, [-21.0, 0, 12.6]); A.flashlight({ at: [-21.5, 0, 12.6] });
      if (thin) st.truth.push(T(['Wall thinning at TML ' + thin + ' (below t-min 7.6 mm)', 'Amincissement au TML ' + thin + ' (sous t-min 7,6 mm)'], 'thin', st.tml.get(thin).pos, ['repair', 'stop'], { why: ['Thickness below the design minimum: the vessel cannot stay in service at PS without an engineering assessment.', 'Épaisseur sous le minimum de calcul : l’appareil ne peut rester en service à PS sans évaluation d’ingénierie.'] }));
      if (defs.includes('corr')) { const p = V(-19.9, 1.75 + 1.1 * Math.cos(2.2), 9 + 1.1 * Math.sin(2.2)); decalAt(A, st, 'rust', p, V(0, Math.cos(2.2), Math.sin(2.2)), 0.5, 0.35); st.truth.push(T(['Coating breakdown and external corrosion near the saddle', 'Revêtement dégradé et corrosion externe près de la selle'], 'corr', p, ['monitor', 'repair'], { why: ['Water collects at saddles: measure the remaining wall there.', 'L’eau stagne aux selles : mesurez l’épaisseur restante à cet endroit.'] })); }
      if (defs.includes('psv')) st.truth.push(T(['Safety valve set at 11.5 bar, above PS 10 bar', 'Soupape tarée à 11,5 bar, au-dessus de PS 10 bar'], 'psv', wp(A, W.psv), 'stop', { r: 0.5, why: ['The valve must open at or below PS: here the vessel is not protected.', 'La soupape doit s’ouvrir à PS ou en dessous : ici l’appareil n’est pas protégé.'] }));
      if (gExp) st.truth.push(T(['Pressure gauge: calibration expired, no red mark at PS', 'Manomètre : étalonnage expiré, pas de trait rouge à PS'], 'gauge', wp(A, W.gauge), 'repair', { r: 0.4 }));
      if (defs.includes('earth')) { W.earth.visible = false; A.restore(() => { W.earth.visible = true; }); const p = wp(A, W.earth); decalAt(A, st, 'rust', V(p.x, 0.01, p.z), V(0, 1, 0), 0.2, 0.2); st.truth.push(T(['Earthing conductor missing (only a corroded lug left)', 'Conducteur de terre absent (cosse corrodée seule)'], 'earth', p, 'repair', { r: 0.6 })); }
      if (defs.includes('doc')) st.truth.push(T(['Periodic inspection overdue (dossier)', 'Inspection périodique dépassée (dossier)'], 'doc', wp(A, st.docObj || W.plate), 'repair', { r: 9, why: ['An overdue vessel must not be operated until the inspection is done.', 'Un appareil en retard d’inspection ne doit pas être exploité avant l’inspection.'] }));
    }
  });

  walk({
    id: 'apvg-boiler', group: 'APVG', dept: 'APVG', aiMethod: 'APVG', icon: '🔥', spawn: [-14.5, 15.5, -Math.PI / 2],
    title: ['APVG — steam boiler external inspection', 'APVG — inspection externe d’une chaudière à vapeur'],
    desc: ['Fire-tube boiler: water level glass, safety valves, pressure gauge, burner, logbook and thickness.', 'Chaudière à tubes de fumée : indicateur de niveau, soupapes, manomètre, brûleur, registre et épaisseurs.'],
    brief: ['External inspection of a steam boiler in service (training). Check the safety devices, the water level indication, the logbook and the shell.', 'Inspection externe d’une chaudière en service (formation). Vérifiez les organes de sécurité, l’indication de niveau, le registre et la virole.'],
    procedure: ['CYCLOPS exercise APVG-EX-02 (training summary; real requirements: Algerian pressure-equipment regulation and the boiler code, to verify)', 'Exercice CYCLOPS APVG-EX-02 (résumé de formation ; exigences réelles : réglementation algérienne et code chaudière, à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear PPE (gloves for hot surfaces, hearing protection)', 'Porter les EPI (gants contre la chaleur, protection auditive)'] }, { id: 'hot', t: ['Do not touch hot or pressurised parts; no lever test without the operator', 'Ne pas toucher les parties chaudes ou sous pression ; pas d’essai au levier sans l’exploitant'] }],
    objectives: [{ id: 'lvl', t: ['Check the water level gauge glass', 'Vérifier l’indicateur de niveau'], hint: ['E on the glass on the front plate.', 'E sur le tube de niveau en façade.'] }, { id: 'svc', t: ['Check the safety valves (with the operator)', 'Vérifier les soupapes (avec l’exploitant)'], hint: ['E on a safety valve on top.', 'E sur une soupape en haut.'] }, { id: 'gc', t: ['Check the pressure gauge', 'Vérifier le manomètre'], hint: ['E on the gauge.', 'E sur le manomètre.'] }, { id: 'thk', t: ['Measure the shell thickness points', 'Mesurer les points d’épaisseur de la virole'], hint: ['Couplant then gauge on each TML.', 'Couplant puis mesureur sur chaque TML.'] }],
    findingTypes: PVTYPES,
    build(A, st) {
      const W = A.W.boiler, TH = A.THREE, L = A.L; const V = (x, y, z) => new TH.Vector3(x, y, z);
      const defs = choose(['level', 'sv', 'gauge', 'leak', 'doc', 'thin'], 3); st.defs = defs;
      ppe(A, A.W.pv.ppe); st.flags.hot = true; A.safe('hot');
      doc(A, st, 'plate', W.plate, ['Boiler nameplate', 'Plaque de la chaudière'], [[L('Type', 'Type'), L('Fire-tube steam boiler', 'Chaudière à tubes de fumée')], ['PS', '12 bar'], [L('Steam output', 'Production'), '2 t/h'], [L('Year', 'Année'), '2012'], [L('Safety valves', 'Soupapes'), L('2, set ≤ 12 bar', '2, tarées ≤ 12 bar')]]);
      doc(A, st, 'log', paper(A, [-13.2, 0.85, 17.6]), ['Boiler logbook (extract)', 'Registre de la chaudière (extrait)'], () => [[L('Water treatment checks', 'Contrôles traitement d’eau'), L('daily', 'quotidiens')], [L('Last internal inspection', 'Dernière inspection intérieure'), defs.includes('doc') ? L('2018 (overdue per the exercise schedule)', '2018 (dépassée selon le calendrier d’exercice)') : '2024'], [L('Shell nominal / t-min', 'Virole nominale / t-min'), '12.0 / 9.8 mm'], [L('Safety valve lift test', 'Essai de levée des soupapes'), defs.includes('sv') ? L('not recorded since 2022', 'non enregistré depuis 2022') : L('monthly, last 2026-10', 'mensuel, dernier 2026-10')]]);
      const tb = A.W.table(-13.2, 17.6, 1.0, 0.6, 0.85); tb.g.userData.mission = true;
      ident(A, st, 'burner', W.g.children.find((c) => c.type === 'Group') || W.front, ['Burner', 'Brûleur'], [['Feed pump', 'Pompe alimentaire'], ['Economiser', 'Économiseur']]);
      ident(A, st, 'shell', W.shell, ['Boiler shell', 'Virole de la chaudière'], [['Furnace tube', 'Foyer'], ['Chimney', 'Cheminée']]);
      ident(A, st, 'steam', W.steamValve, ['Main steam stop valve', 'Vanne d’arrêt vapeur principale'], [['Safety valve', 'Soupape'], ['Blowdown valve', 'Vanne d’extraction']]);
      ident(A, st, 'pump', W.pump, ['Feed water pump', 'Pompe d’alimentation en eau'], [['Burner fan', 'Ventilateur du brûleur'], ['Condensate tank', 'Bâche à condensats']]);
      ident(A, st, 'chim', W.chimney, ['Flue / chimney', 'Carneau / cheminée'], [['Steam header', 'Collecteur vapeur'], ['Vent', 'Évent']]);
      const lvlBad = defs.includes('level'); if (lvlBad) { W.water.visible = false; A.restore(() => { W.water.visible = true; }); }
      A.target({ id: 'glass', name: ['Water level gauge glass', 'Indicateur de niveau à glace'], obj: W.glass, act: { label: () => L('Check the water level glass', 'Vérifier l’indicateur de niveau'), fn: (A2) => { A2.toast(lvlBad ? L('The glass is dirty and no level is visible.', 'La glace est sale et aucun niveau n’est visible.') : L('Level visible, glass clean, cocks in the right position.', 'Niveau visible, glace propre, robinets en bonne position.')); A2.done('lvl'); } } });
      W.sv.forEach((g, i) => A.target({ id: 'sv' + i, name: ['Safety valve', 'Soupape de sûreté'], obj: g, act: { label: () => L('Check the safety valve (with the operator)', 'Vérifier la soupape (avec l’exploitant)'), fn: (A2) => { A2.doc(['Safety valve', 'Soupape'], [[L('Set pressure', 'Tarage'), '12 bar'], [L('Seal', 'Plomb'), L('present', 'présent')], [L('Lever', 'Levier'), defs.includes('sv') && i === 0 ? L('seized (does not move)', 'grippé (ne bouge pas)') : L('free', 'libre')], [L('Discharge pipe', 'Échappement'), L('routed to a safe place', 'dirigé vers un lieu sûr')]]); A2.done('svc'); } } }));
      A.target({ id: 'gauge', name: ['Pressure gauge', 'Manomètre'], obj: W.gauge, act: { label: () => L('Check the pressure gauge', 'Vérifier le manomètre'), fn: (A2) => { A2.doc(['Pressure gauge', 'Manomètre'], [[L('Reading', 'Lecture'), '9.4 bar'], [L('Red mark at PS', 'Trait rouge à PS'), '12 bar'], [L('Calibration', 'Étalonnage'), defs.includes('gauge') ? L('expired 2022', 'expiré 2022') : L('valid', 'valide')]]); A2.done('gc'); } } });
      const thin = defs.includes('thin') ? 1 + Math.floor(Math.random() * 4) : 0;
      [-11.6, -10.6, -9.6, -8.6].forEach((x, i) => { const a = 1.2; const n = V(0, Math.cos(a), Math.sin(a)); tml(A, st, i + 1, V(x, 1.45 + 1.05 * Math.cos(a), 15 + 1.05 * Math.sin(a)), n, thin === i + 1 ? rnd(9.0, 9.5) : rnd(11.5, 11.9)); });
      gel(A, [-12.8, 0.85, 17.6]); thkGauge(A, [-13.4, 0.85, 17.6]); stepBlock(A, st, [-12.3, 0.85, 17.6]); A.flashlight({ at: [-13.6, 0.85, 17.7] });
      if (lvlBad) st.truth.push(T(['Water level not visible (dirty glass)', 'Niveau d’eau invisible (glace sale)'], 'level', wp(A, W.glass), 'stop', { r: 0.5, why: ['Low water is the main cause of boiler damage: the level must always be visible.', 'Le manque d’eau est la première cause d’avarie : le niveau doit toujours être visible.'] }));
      if (defs.includes('sv')) st.truth.push(T(['Safety valve lever seized, lift test not recorded', 'Levier de soupape grippé, essai de levée non enregistré'], 'psv', wp(A, W.sv[0]), 'stop', { r: 0.5 }));
      if (defs.includes('gauge')) st.truth.push(T(['Pressure gauge calibration expired', 'Étalonnage du manomètre expiré'], 'gauge', wp(A, W.gauge), 'repair', { r: 0.4 }));
      if (defs.includes('leak')) { const p = V(-12.56, 1.0, 15.3); decalAt(A, st, 'stain', p, V(-1, 0, 0), 0.25, 0.5); st.truth.push(T(['Leak traces on the front tube plate', 'Traces de fuite sur la plaque tubulaire avant'], 'leak', p, 'repair', { r: 0.5 })); }
      if (defs.includes('doc')) st.truth.push(T(['Internal inspection overdue (logbook)', 'Inspection intérieure dépassée (registre)'], 'doc', V(-13.2, 0.9, 17.6), 'repair', { r: 9 }));
      if (thin) st.truth.push(T([`Shell thinning at TML ${thin} (below t-min 9.8 mm)`, `Amincissement au TML ${thin} (sous t-min 9,8 mm)`], 'thin', st.tml.get(thin).pos, ['repair', 'stop']));
    }
  });

  walk({
    id: 'apvg-pipe', group: 'APVG', dept: 'APVG', aiMethod: 'APVG', icon: '🧯', spawn: [-17, 5.6, Math.PI / 2],
    title: ['APVG — industrial piping inspection', 'APVG — inspection de tuyauteries industrielles'],
    desc: ['Walk the line: flanges and bolts, valves and glands, supports, insulation and thickness points.', 'Parcourez la ligne : brides et boulons, vannes et presse-étoupes, supports, calorifuge et points d’épaisseur.'],
    brief: ['External inspection of a process line (training). Use the line list for the limits, look at every flange, valve and support, and measure the thickness points.', 'Inspection externe d’une ligne de procédé (formation). Utilisez la liste des lignes pour les limites, examinez chaque bride, vanne et support, et mesurez les points d’épaisseur.'],
    procedure: ['CYCLOPS exercise APVG-EX-03 (training; real requirements: regulation, piping code and the owner’s inspection plan, e.g. API 570 — to verify)', 'Exercice CYCLOPS APVG-EX-03 (formation ; exigences réelles : réglementation, code de tuyauterie et plan d’inspection, ex. API 570 — à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear PPE', 'Porter les EPI'] }],
    objectives: [{ id: 'thk', t: ['Measure the thickness points TML 1–5', 'Mesurer les points TML 1–5'], hint: ['Verify the gauge on the step block, then couplant and two readings per point (probe turned 90°).', 'Vérifiez le mesureur sur la cale à gradins, puis couplant et deux mesures par point (sonde tournée de 90°).'] }],
    findingTypes: PVTYPES,
    build(A, st) {
      const W = A.W.pipe, TH = A.THREE, L = A.L; const V = (x, y, z) => new TH.Vector3(x, y, z);
      const defs = choose(['bolt', 'leak', 'support', 'cui', 'thin'], 3); st.defs = defs;
      ppe(A, W.ppe);
      doc(A, st, 'line', paper(A, [-28, 0.85, 17]), ['Line list (extract)', 'Liste des lignes (extrait)'], [[L('Line', 'Ligne'), '6"-AIR-1042'], [L('Design pressure', 'Pression de calcul'), '16 bar'], [L('Nominal / t-min', 'Nominale / t-min'), '7.1 / 4.8 mm'], [L('Last inspection', 'Dernière inspection'), '2023'], [L('Insulated section', 'Section calorifugée'), L('x −10 to −6 m', 'x −10 à −6 m')]]);
      ident(A, st, 'gate', W.valves[0], ['Gate valve', 'Robinet-vanne'], [['Globe valve', 'Robinet à soupape'], ['Check valve', 'Clapet anti-retour']]);
      ident(A, st, 'globe', W.valves[1], ['Globe valve', 'Robinet à soupape'], [['Gate valve', 'Robinet-vanne'], ['Ball valve', 'Robinet à boisseau sphérique']]);
      ident(A, st, 'flange', W.flanges[0], ['Bolted flange joint', 'Assemblage à brides boulonnées'], [['Weld neck reducer', 'Réduction'], ['Expansion joint', 'Compensateur']]);
      ident(A, st, 'sup', W.supports[2], ['Pipe support (shoe / rest)', 'Support de tuyauterie (patin / appui)'], [['Anchor bolt', 'Boulon d’ancrage'], ['Spring hanger', 'Support à ressort']]);
      ident(A, st, 'clad', W.clad, ['Insulation with metal cladding', 'Calorifuge avec bardage métallique'], [['Heat tracing', 'Traçage'], ['Paint coating', 'Revêtement peinture']]);
      const thin = defs.includes('thin') ? 1 + Math.floor(Math.random() * 5) : 0;
      [-28, -22, -18, -14, -12.5].forEach((x, i) => { const a = 1.0; tml(A, st, i + 1, V(x, 0.95 + 0.111 * Math.cos(a), 3.6 + 0.111 * Math.sin(a)), V(0, Math.cos(a), Math.sin(a)), thin === i + 1 ? rnd(4.2, 4.6) : rnd(6.7, 7.0)); });
      gel(A, [-27.5, 0.85, 16.7]); thkGauge(A, [-28.4, 0.85, 16.7]); stepBlock(A, st, [-27.0, 0.85, 16.7]); A.flashlight({ at: [-27.8, 0.85, 17.3] });
      if (thin) st.truth.push(T([`Wall thinning at TML ${thin} (below t-min 4.8 mm)`, `Amincissement au TML ${thin} (sous t-min 4,8 mm)`], 'thin', st.tml.get(thin).pos, ['repair', 'stop']));
      if (defs.includes('bolt')) { const f = W.flanges[1]; const b = f.userData.bolts[2]; b.visible = false; A.restore(() => { b.visible = true; }); st.truth.push(T(['Missing bolt on the flange at x −16', 'Boulon manquant sur la bride à x −16'], 'bolt', wp(A, f), 'repair', { r: 0.4 })); }
      if (defs.includes('leak')) { const v = W.valves[1]; const p = wp(A, v); decalAt(A, st, 'stain', V(p.x, p.y - 0.05, p.z + 0.21), V(0, 0, 1), 0.2, 0.35); st.truth.push(T(['Gland leak on the globe valve', 'Fuite au presse-étoupe du robinet à soupape'], 'leak', p, 'repair', { r: 0.45 })); }
      if (defs.includes('support')) { const s = W.supports[4]; const p = wp(A, s); decalAt(A, st, 'rust', V(p.x, 0.86, 3.6 + 0.11), V(0, 0.3, 1), 0.3, 0.2); st.truth.push(T(['Corrosion at the pipe support contact', 'Corrosion au contact du support'], 'corr', V(p.x, 0.86, 3.7), 'monitor', { r: 0.4 })); }
      if (defs.includes('cui')) { const p = V(-7.2, 0.95, 3.6 + 0.19); decalAt(A, st, 'stain', p, V(0, 0, 1), 0.3, 0.3); decalAt(A, st, 'cut', V(-7.2, 1.1, 3.6 + 0.19), V(0, 0, 1), 0.15, 0.15); st.truth.push(T(['Torn cladding with rust streaks: possible CUI', 'Bardage déchiré avec coulures de rouille : CSC possible'], 'cui', p, 'repair', { r: 0.45, why: ['Remove insulation locally, VT and UT the steel under it.', 'Retirer le calorifuge localement, VT et UT de l’acier dessous.'] })); }
    }
  });

  /* ================= APL ================= */
  const LTYPES = [['hook', ['Hook deformed / worn', 'Crochet déformé / usé']], ['latch', ['Safety latch missing / broken', 'Linguet absent / cassé']], ['rope', ['Wire rope damage / diameter loss', 'Câble endommagé / perte de diamètre']], ['chain', ['Chain elongated / damaged', 'Chaîne allongée / endommagée']], ['limit', ['Limit switch not working', 'Fin de course défaillant']], ['estop', ['Emergency stop not working', 'Arrêt d’urgence défaillant']], ['brake', ['Brake slipping', 'Frein qui patine']], ['sling', ['Sling damaged', 'Élingue endommagée']], ['shackle', ['Shackle damaged / wrong pin', 'Manille endommagée / mauvais axe']], ['mark', ['Marking / tag missing', 'Marquage / étiquette absent']], ['doc', ['Documentation problem', 'Problème de documentation']], ['other', ['Other', 'Autre']]];
  const caliper = (A, at, kind = 'cal') => A.meter({ id: 'cal', kind, name: ['Vernier caliper', 'Pied à coulisse'], at, obj: (() => { const g = A.group(); A.box(0.2, 0.004, 0.02, A.mat('cal', { color: 0xc8ccd0, metalness: 0.9, roughness: 0.25 }), 0, 0.002, 0, g); A.box(0.004, 0.004, 0.05, A.mat('cal'), -0.09, 0.002, 0.02, g); return g; })(), info: ['Measures hook throat, rope diameter and chain gauge length (left click on the part).', 'Mesure l’ouverture du crochet, le diamètre du câble et la longueur de chaîne (clic gauche sur la pièce).'] });
  walk({
    id: 'apl-crane', group: 'APL', dept: 'APL', aiMethod: 'APL', icon: '🏗', spawn: [12, 6.5, 0],
    title: ['APL — overhead crane periodic inspection', 'APL — vérification périodique d’un pont roulant'],
    desc: ['Hook, latch, wire rope, pendant functions, upper limit and emergency stop, SWL marking and logbook.', 'Crochet, linguet, câble, fonctions de la boîte à boutons, fin de course haut et arrêt d’urgence, CMU et registre.'],
    brief: ['Periodic inspection of a 5 t overhead crane (training). Check the documents, examine and measure the hook and the rope, test every function from the pendant, record and decide.', 'Vérification périodique d’un pont roulant de 5 t (formation). Vérifiez les documents, examinez et mesurez crochet et câble, testez chaque fonction à la boîte à boutons, enregistrez et décidez.'],
    procedure: ['CYCLOPS exercise APL-EX-01 (training values; real criteria: manufacturer, regulation and standards such as ISO 4309 for ropes and ASME B30.10 for hooks — to verify)', 'Exercice CYCLOPS APL-EX-01 (valeurs de formation ; critères réels : fabricant, réglementation et normes comme ISO 4309 pour les câbles et ASME B30.10 pour les crochets — à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear helmet, gloves, safety shoes', 'Porter casque, gants, chaussures de sécurité'] }, { id: 'zone', t: ['Nobody under the load during the tests (check the area)', 'Personne sous la charge pendant les essais (vérifier la zone)'] }],
    objectives: [{ id: 'hookm', t: ['Measure the hook throat opening', 'Mesurer l’ouverture du crochet'], hint: ['Caliper, left click on the hook.', 'Pied à coulisse, clic gauche sur le crochet.'] }, { id: 'ropem', t: ['Measure the rope diameter', 'Mesurer le diamètre du câble'], hint: ['Caliper on the rope above the hook block.', 'Pied à coulisse sur le câble au-dessus de la moufle.'] }, { id: 'func', t: ['Test the functions, the upper limit and the emergency stop', 'Tester les fonctions, le fin de course haut et l’arrêt d’urgence'], hint: ['E on the pendant.', 'E sur la boîte à boutons.'] }],
    findingTypes: LTYPES,
    build(A, st) {
      const W = A.W.lift, L = A.L, TH = A.THREE;
      const defs = choose(['hook', 'latch', 'rope', 'limit', 'estop', 'doc'], 3); st.defs = defs;
      ppe(A, W.ppe);
      const tb = W.docTable; doc(A, st, 'log', paper(A, [tb.x, tb.h, tb.z]), ['Crane logbook (extract)', 'Registre du pont (extrait)'], () => [[L('SWL', 'CMU'), '5 t'], [L('Original hook throat', 'Ouverture d’origine du crochet'), '60 mm'], [L('Rope nominal diameter', 'Diamètre nominal du câble'), '12 mm'], [L('Last load test', 'Dernier essai en charge'), defs.includes('doc') ? L('none recorded', 'aucun enregistré') : '2024-05'], [L('Exercise limits', 'Limites d’exercice'), L('Hook throat +5 % (max 6 mm, course value, to verify); rope diameter −5 % → discard (exercise)', 'Ouverture +5 % (max 6 mm, valeur du cours, à vérifier) ; diamètre câble −5 % → remplacer (exercice)')]]);
      ident(A, st, 'bridge', W.bridge, ['Bridge girder', 'Poutre du pont'], [['Runway beam', 'Chemin de roulement'], ['Trolley', 'Chariot']]);
      ident(A, st, 'trolley', W.trolley, ['Hoist trolley (crab)', 'Chariot de levage'], [['End carriage', 'Sommier'], ['Bridge girder', 'Poutre']]);
      ident(A, st, 'block', W.block, ['Hook block (bottom block)', 'Moufle'], [['Counterweight', 'Contrepoids'], ['Trolley', 'Chariot']]);
      ident(A, st, 'latch', W.latch, ['Safety latch', 'Linguet de sécurité'], [['Swivel', 'Émerillon'], ['Shackle', 'Manille']]);
      ident(A, st, 'rope', W.rope[0], ['Hoist wire rope', 'Câble de levage'], [['Chain', 'Chaîne'], ['Pendant cable', 'Câble de commande']]);
      const throat = defs.includes('hook') ? 66.5 : 60.8; const dia = defs.includes('rope') ? 11.2 : 11.9;
      if (defs.includes('hook')) W.hookBody.scale.set(1.12, 1, 1);
      if (defs.includes('latch')) W.latch.visible = false;
      A.restore(() => { W.hookBody.scale.set(1, 1, 1); W.latch.visible = true; W.block.position.y = 1.9; W.rope.forEach((r) => { r.scale.y = 1; r.position.y = 4.55; }); });
      A.target({ id: 'hook', name: ['Hook', 'Crochet'], obj: W.hook, measure: { cal: (A2) => { A2.done('hookm'); return { v: throat.toFixed(1), unit: 'mm', text: A2.L('throat opening (original 60 mm)', 'ouverture (origine 60 mm)') }; } } });
      W.rope.forEach((r, i) => A.target({ id: 'rope' + i, name: ['Wire rope', 'Câble'], obj: r, measure: { cal: (A2) => { A2.done('ropem'); return { v: dia.toFixed(1), unit: 'mm', text: A2.L('rope diameter (nominal 12 mm)', 'diamètre (nominal 12 mm)') }; } } }));
      caliper(A, [tb.x + 0.4, tb.h, tb.z]); A.flashlight({ at: [tb.x - 0.4, tb.h, tb.z] });
      st.flags = { up: false, down: false, limit: false, estop: false };
      A.target({ id: 'pendant', name: ['Pendant control', 'Boîte à boutons'], obj: W.pendant, act: { label: () => L('Use the pendant', 'Utiliser la boîte à boutons'), fn: (A2) => pendant(A2) } });
      const self = this;
      function pendant(A2) {
        A2.panel(`<h2>🎛 ${L('Pendant control', 'Boîte à boutons')}</h2><p class="note">${L('Test without load. Keep the area under the hook clear.', 'Essai à vide. Gardez la zone sous le crochet dégagée.')}</p>
<div class="row"><button type="button" data-zone>👀 ${L('Check nobody is under the hook', 'Vérifier que personne n’est sous le crochet')}</button></div>
<div class="row"><button type="button" data-b="up">▲ ${L('Hoist up (hold)', 'Monter (maintenir)')}</button><button type="button" data-b="down">▼ ${L('Lower (hold)', 'Descendre (maintenir)')}</button><button type="button" data-b="e" style="background:#c0392b;color:#fff">⏹ ${L('EMERGENCY STOP', 'ARRÊT D’URGENCE')}</button></div><p data-msg class="note"></p><div class="row"><button type="button" data-close>${L('Close', 'Fermer')}</button></div>`, (card) => {
          const msg = card.querySelector('[data-msg]'); let iv = null, dir = 0;
          card.querySelector('[data-zone]').addEventListener('click', () => { A2.safe('zone'); msg.textContent = L('Area clear.', 'Zone dégagée.'); });
          const stop = () => { clearInterval(iv); iv = null; dir = 0; };
          const go = (d) => { if (!A2.isSafe('zone')) A2.mistake('safety', L('Crane moved without checking the area under the hook.', 'Pont manœuvré sans vérifier la zone sous le crochet.'), L('A moving hook can hit or crush someone.', 'Un crochet en mouvement peut heurter ou écraser quelqu’un.'), 'zone'); dir = d; st.flags[d > 0 ? 'up' : 'down'] = true; iv = setInterval(() => {
            const y = W.block.position.y + dir * 0.03; const top = 5.9;
            if (dir > 0 && y >= 4.6 && !defs.includes('limit') && !st.flags.limit) { st.flags.limit = true; stop(); msg.textContent = L('Upper limit switch stopped the hoist. ✔', 'Le fin de course haut a arrêté le levage. ✔'); A2.sound('click'); check(); return; }
            if (dir > 0 && y >= top) { stop(); st.flags.limit = true; msg.textContent = L('⚠ The upper limit did NOT stop the hoist: the block hit the mechanical end (simulator stop).', '⚠ Le fin de course haut n’a PAS arrêté le levage : la moufle a touché la butée (arrêt simulateur).'); A2.sound('bad'); check(); return; }
            if (dir < 0 && y <= 1.0) { stop(); return; }
            W.block.position.y = y; const len = 7.0 - y; W.rope.forEach((r) => { r.scale.y = len / 4.9; r.position.y = y + len / 2; }); A2.sound('buzz');
          }, 60); };
          card.querySelectorAll('[data-b="up"],[data-b="down"]').forEach((b) => { b.addEventListener('pointerdown', () => go(b.dataset.b === 'up' ? 1 : -1)); b.addEventListener('pointerup', () => { if (!defs.includes('estop') || !st.estopTest) stop(); }); b.addEventListener('pointerleave', () => { if (!st.estopTest) stop(); }); b.addEventListener('click', () => {}); });
          card.querySelector('[data-b="e"]').addEventListener('click', () => {
            if (!iv) { st.estopTest = true; go(-1); setTimeout(() => { st.flags.estop = true; if (defs.includes('estop')) { msg.textContent = L('⚠ Emergency stop pressed during movement: the hook kept moving for 2 s.', '⚠ Arrêt d’urgence pendant le mouvement : le crochet a continué 2 s.'); setTimeout(stop, 2000); } else { stop(); msg.textContent = L('Emergency stop: movement stopped at once. ✔', 'Arrêt d’urgence : mouvement arrêté immédiatement. ✔'); } st.estopTest = false; check(); }, 500); }
          });
          function check() { if (st.flags.up && st.flags.down && st.flags.limit && st.flags.estop) A2.done('func'); }
        });
      }
      void self;
      const hp = wp(A, W.hook);
      if (defs.includes('hook')) st.truth.push(T(['Hook throat opened to 66.5 mm (+10.8 %, over 6 mm)', 'Ouverture du crochet 66,5 mm (+10,8 %, plus de 6 mm)'], 'hook', hp, 'stop', { r: 0.4, value: 66.5, tol: 1, why: ['An opened hook was overloaded: remove it from service; hooks are never repaired by welding.', 'Un crochet ouvert a été surchargé : retrait du service ; jamais de réparation par soudure.'] }));
      if (defs.includes('latch')) st.truth.push(T(['Safety latch missing', 'Linguet de sécurité absent'], 'latch', hp, 'stop', { r: 0.4 }));
      if (defs.includes('rope')) st.truth.push(T(['Rope diameter 11.2 mm (−6.7 %): discard per the exercise limit', 'Diamètre du câble 11,2 mm (−6,7 %) : remplacement selon la limite d’exercice'], 'rope', wp(A, W.block).add(new TH.Vector3(0, 0.6, 0)), 'stop', { r: 0.8, value: 11.2, tol: 0.3 }));
      if (defs.includes('limit')) st.truth.push(T(['Upper limit switch does not stop the hoist', 'Le fin de course haut n’arrête pas le levage'], 'limit', wp(A, W.pendant), 'stop', { r: 6 }));
      if (defs.includes('estop')) st.truth.push(T(['Emergency stop delayed', 'Arrêt d’urgence retardé'], 'estop', wp(A, W.pendant), 'stop', { r: 6 }));
      if (defs.includes('doc')) st.truth.push(T(['No load test recorded in the logbook', 'Aucun essai en charge au registre'], 'doc', new TH.Vector3(tb.x, tb.h, tb.z), 'repair', { r: 8 }));
    }
  });

  walk({
    id: 'apl-hoist', group: 'APL', dept: 'APL', aiMethod: 'APL', icon: '⛓', spawn: [7.5, 13.5, 0],
    title: ['APL — chain hoist inspection', 'APL — vérification d’un palan à chaîne'],
    desc: ['Load chain gauge length, hook and latch, brake test with the test load, marking and register.', 'Longueur de chaîne, crochet et linguet, essai de frein avec charge d’essai, marquage et registre.'],
    brief: ['Inspection of a manual chain hoist on a monorail (training).', 'Vérification d’un palan manuel à chaîne sur monorail (formation).'],
    procedure: ['CYCLOPS exercise APL-EX-02 (training values; real limits from the manufacturer and the standard — to verify)', 'Exercice CYCLOPS APL-EX-02 (valeurs de formation ; limites réelles du fabricant et de la norme — à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear helmet, gloves, safety shoes', 'Porter casque, gants, chaussures de sécurité'] }],
    objectives: [{ id: 'chainm', t: ['Measure the load chain over 11 links', 'Mesurer la chaîne sur 11 maillons'], hint: ['Caliper on the load chain.', 'Pied à coulisse sur la chaîne de charge.'] }, { id: 'hookm', t: ['Measure the hook throat', 'Mesurer l’ouverture du crochet'], hint: ['Caliper on the hook.', 'Pied à coulisse sur le crochet.'] }, { id: 'brk', t: ['Brake test with the test load', 'Essai de frein avec la charge d’essai'], hint: ['E on the test load under the hoist.', 'E sur la charge d’essai sous le palan.'] }],
    findingTypes: LTYPES,
    build(A, st) {
      const W = A.W.lift, L = A.L, TH = A.THREE;
      const defs = choose(['chain', 'hook', 'latch', 'brake', 'mark'], 2); st.defs = defs;
      ppe(A, W.ppe);
      const tb = W.docTable; doc(A, st, 'tag', paper(A, [tb.x - 0.4, tb.h, tb.z]), ['Hoist register sheet', 'Fiche registre du palan'], () => [[L('WLL', 'CMU'), '1 t'], [L('Load chain gauge length over 11 links (new)', 'Longueur de chaîne sur 11 maillons (neuve)'), '198 mm'], [L('Exercise limit', 'Limite d’exercice'), L('Elongation > 2 % → replace the chain (exercise value, to verify with the manufacturer)', 'Allongement > 2 % → remplacer la chaîne (valeur d’exercice, à vérifier avec le fabricant)')], [L('Original hook throat', 'Ouverture d’origine'), '34 mm'], [L('Marking on hoist', 'Marquage sur le palan'), defs.includes('mark') ? L('plate missing', 'plaque absente') : 'WLL 1 t · N° CH-1043']]);
      ident(A, st, 'body', W.ch, ['Hoist body (gearbox and brake)', 'Corps du palan (réducteur et frein)'], [['Trolley', 'Chariot'], ['Counterweight', 'Contrepoids']]);
      ident(A, st, 'hand', W.handChain[10], ['Hand chain', 'Chaîne de manœuvre'], [['Load chain', 'Chaîne de charge'], ['Sling', 'Élingue']]);
      ident(A, st, 'load', W.chainLinks[8], ['Load chain', 'Chaîne de charge'], [['Hand chain', 'Chaîne de manœuvre'], ['Wire rope', 'Câble']]);
      const gl = defs.includes('chain') ? 205.5 : 199.2; const th = defs.includes('hook') ? 37.8 : 34.4;
      if (defs.includes('latch')) { W.chLatch.visible = false; A.restore(() => { W.chLatch.visible = true; }); }
      W.chainLinks.forEach((l, i) => A.target({ id: 'link' + i, name: ['Load chain', 'Chaîne de charge'], obj: l, measure: { cal: (A2) => { A2.done('chainm'); return { v: gl.toFixed(1), unit: 'mm', text: A2.L('over 11 links (new: 198 mm)', 'sur 11 maillons (neuve : 198 mm)') }; } } }));
      A.target({ id: 'chook', name: ['Hook', 'Crochet'], obj: W.chHook, measure: { cal: (A2) => { A2.done('hookm'); return { v: th.toFixed(1), unit: 'mm', text: A2.L('throat (original 34 mm)', 'ouverture (origine 34 mm)') }; } } });
      const load = A.group(7.5, 0, 16.5); A.box(0.4, 0.4, 0.4, A.mat('tload', { color: 0x555b62, metalness: 0.6 }), 0, 0.2, 0, load); const lb = A.label(A.L('TEST LOAD', 'CHARGE D’ESSAI'), 0.35, 0.1, { size: 70 }); lb.position.set(0, 0.3, 0.201); load.add(lb); A.add(load); A.solid(load);
      A.target({ id: 'load', name: ['Test load (simulated)', 'Charge d’essai (simulée)'], obj: load, act: { label: () => A.L('Hook the load, lift 10 cm and hold', 'Accrocher la charge, lever de 10 cm et maintenir'), fn: (A2) => { load.position.y = 0.1; A2.sound('buzz'); setTimeout(() => { if (defs.includes('brake')) { load.position.y = 0.02; A2.toast(A2.L('⚠ The load slowly slid down: the brake slips.', '⚠ La charge a glissé lentement : le frein patine.'), 'bad'); } else A2.toast(A2.L('The load holds still: brake OK.', 'La charge reste immobile : frein OK.'), 'good'); A2.done('brk'); setTimeout(() => { load.position.y = 0; }, 1500); }, 2500); } } });
      A.restore(() => { load.position.y = 0; });
      caliper(A, [tb.x + 0.3, tb.h, tb.z]); A.flashlight({ at: [tb.x, tb.h, tb.z + 0.2] });
      const hp = wp(A, W.chHook);
      if (defs.includes('chain')) st.truth.push(T(['Load chain elongated: 205.5 mm over 11 links (+3.8 %)', 'Chaîne allongée : 205,5 mm sur 11 maillons (+3,8 %)'], 'chain', wp(A, W.chainLinks[8]), 'stop', { r: 0.6, value: 205.5, tol: 1 }));
      if (defs.includes('hook')) st.truth.push(T(['Hook throat 37.8 mm (+11 %)', 'Ouverture du crochet 37,8 mm (+11 %)'], 'hook', hp, 'stop', { r: 0.35, value: 37.8, tol: 1 }));
      if (defs.includes('latch')) st.truth.push(T(['Hook latch missing', 'Linguet absent'], 'latch', hp, 'stop', { r: 0.35 }));
      if (defs.includes('brake')) st.truth.push(T(['Brake slips under the test load', 'Le frein patine sous la charge d’essai'], 'brake', wp(A, W.ch), 'stop', { r: 2.5 }));
      if (defs.includes('mark')) st.truth.push(T(['Identification / WLL plate missing on the hoist', 'Plaque d’identification / CMU absente sur le palan'], 'mark', wp(A, W.ch), 'repair', { r: 1.2 }));
    }
  });

  walk({
    id: 'apl-acc', group: 'APL', dept: 'APL', aiMethod: 'APL', icon: '🪢', spawn: [17, 15.5, 0],
    title: ['APL — lifting accessories inspection', 'APL — vérification des accessoires de levage'],
    desc: ['Pick up each sling, chain, shackle and eyebolt, examine it, check its tag against the register and put it in the right bin.', 'Prenez chaque élingue, chaîne, manille et anneau, examinez-le, vérifiez son étiquette avec le registre et mettez-le dans le bon bac.'],
    brief: ['Thorough examination of the lifting accessories store (training). Every item goes either to FIT FOR USE (green) or QUARANTINE (red).', 'Examen approfondi du stock d’accessoires (formation). Chaque article va soit en APTE (vert), soit en QUARANTAINE (rouge).'],
    procedure: ['CYCLOPS exercise APL-EX-03 (training; real discard criteria from the standards for each accessory and the manufacturer — to verify)', 'Exercice CYCLOPS APL-EX-03 (formation ; critères réels de mise au rebut selon les normes de chaque accessoire et le fabricant — à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear gloves and safety shoes', 'Porter gants et chaussures de sécurité'] }],
    objectives: [{ id: 'sort', t: ['Examine every accessory and put it in the right bin', 'Examiner chaque accessoire et le mettre dans le bon bac'], hint: ['F turns the item in your hand. Compare its tag with the register. Then G over a bin.', 'F tourne l’article en main. Comparez l’étiquette avec le registre. Puis G au-dessus d’un bac.'] }],
    findingTypes: LTYPES,
    build(A, st) {
      const W = A.W.lift, L = A.L, TH = A.THREE; const tb = W.accTable;
      ppe(A, W.ppe);
      const items = [
        { id: 'ws1', kind: 'web', name: ['Web sling 2 t (green) — ID WS-01', 'Élingue plate 2 t (verte) — ID WS-01'], bad: Math.random() < 0.5 ? 'cut' : null },
        { id: 'ws2', kind: 'web', name: ['Web sling 1 t (purple) — ID WS-02', 'Élingue plate 1 t (violette) — ID WS-02'], bad: 'tag' },
        { id: 'cs1', kind: 'chain', name: ['Chain sling 2 legs — ID CS-07', 'Élingue chaîne 2 brins — ID CS-07'], bad: Math.random() < 0.5 ? 'link' : null },
        { id: 'sh1', kind: 'shackle', name: ['Bow shackle 3.25 t — ID SH-12', 'Manille lyre 3,25 t — ID SH-12'], bad: Math.random() < 0.5 ? 'pin' : null },
        { id: 'wr1', kind: 'rope', name: ['Wire rope sling — ID WR-03', 'Élingue câble — ID WR-03'], bad: Math.random() < 0.6 ? 'kink' : null },
        { id: 'eb1', kind: 'eye', name: ['Eyebolt M20 — ID EB-05', 'Anneau de levage M20 — ID EB-05'], bad: null }
      ];
      if (!items.some((i) => i.bad && i.id !== 'ws2')) items[0].bad = 'cut';
      st.items = items;
      doc(A, st, 'reg', paper(A, [tb.x - 1.1, tb.h, tb.z + 0.3]), ['Register of lifting accessories (extract)', 'Registre des accessoires de levage (extrait)'], items.filter((i) => i.id !== 'ws2').map((i) => [i.id.toUpperCase(), L('in register, last examination 2026-05', 'au registre, dernier examen 2026-05')]).concat([[L('Not listed', 'Non listé'), L('Any item not in the register goes to quarantine', 'Tout article absent du registre va en quarantaine')]]));
      const build = (it) => {
        const g = A.group(); const col = { web: it.id === 'ws1' ? 0x2f8f4f : 0x7b3fa0, chain: 0x444a52, shackle: 0xd0a020, rope: 0x777777, eye: 0x888c90 }[it.kind];
        if (it.kind === 'web') { A.box(0.5, 0.006, 0.06, A.mat('w' + it.id, { color: col, roughness: 0.9 }), 0, 0.003, 0, g); if (it.bad === 'cut') { const c = A.box(0.04, 0.008, 0.02, A.mat('cutm', { color: 0xf0e6c8 }), 0.1, 0.004, 0.022, g); void c; } if (it.bad !== 'tag') A.box(0.05, 0.007, 0.03, A.mat('tag', { color: 0x1d4fa0 }), -0.2, 0.004, 0, g); }
        else if (it.kind === 'chain') { for (let i = 0; i < 10; i++) { const l = A.mesh(new TH.TorusGeometry(0.018, 0.006, 6, 12), A.mat('chain'), -0.2 + i * 0.042, 0.007, 0, g); l.rotation.x = i % 2 ? Math.PI / 2 : 0; l.scale.x = it.bad === 'link' && i === 5 ? 1.6 : 1.2; } }
        else if (it.kind === 'shackle') { const b = A.mesh(new TH.TorusGeometry(0.035, 0.008, 8, 20, Math.PI * 1.3), A.mat('sh', { color: col, metalness: 0.6 }), 0, 0.01, 0, g); b.rotation.x = Math.PI / 2; const p = A.cyl(0.006, 0.006, 0.09, A.mat('steel'), 0, 0.01, 0.035, g); p.rotation.z = Math.PI / 2; if (it.bad === 'pin') { p.rotation.y = 0.3; p.material = A.mat('bolt', { color: 0x9a7b4f }); } }
        else if (it.kind === 'rope') { const pts = []; for (let i = 0; i <= 20; i++) pts.push(new TH.Vector3(-0.25 + i * 0.025, 0.01, it.bad === 'kink' && i > 9 && i < 12 ? 0.04 : 0)); A.mesh(new TH.TubeGeometry(new TH.CatmullRomCurve3(pts), 40, 0.007, 6), A.mat('rope'), 0, 0, 0, g); }
        else { A.mesh(new TH.TorusGeometry(0.03, 0.008, 8, 20), A.mat('steel'), 0, 0.04, 0, g); A.cyl(0.009, 0.009, 0.04, A.mat('steel'), 0, 0.01, 0, g); }
        return g;
      };
      st.bins = new Map();
      items.forEach((it, i) => {
        const info = { cut: ['Look closely: a cut through the edge of the webbing.', 'Regardez bien : une coupure dans le bord de la sangle.'], tag: ['No identification label.', 'Aucune étiquette d’identification.'], link: ['One link looks longer and narrower than the others.', 'Un maillon semble plus long et plus étroit que les autres.'], pin: ['The pin is bent and not the original pin.', 'L’axe est tordu et n’est pas l’axe d’origine.'], kink: ['A sharp kink deforms the rope.', 'Une coque marquée déforme le câble.'] }[it.bad] || ['No visible damage. Tag readable.', 'Aucun dommage visible. Étiquette lisible.'];
        it.item = A.item({ id: it.id, name: it.name, obj: build(it), at: [tb.x - 0.9 + i * 0.33, tb.h, tb.z - 0.1], rotY: Math.PI / 2, grip: { p: [0, -0.03, -0.12], r: [0.3, Math.PI / 2, 0] }, info });
      });
      const bin = (obj, green) => { const p = wp(A, obj); return A.target({ id: green ? 'binG' : 'binR', name: green ? ['FIT FOR USE bin', 'Bac APTE'] : ['QUARANTINE bin', 'Bac QUARANTAINE'], obj, multi: true, slot: [p.x, 0.62, p.z], accepts: (it) => items.some((x) => x.id === it.id), onPlace: (A2, it) => { st.bins.set(it.id, green ? 'ok' : 'q'); if (st.bins.size >= items.length) A2.done('sort'); A2.sound('place'); }, onTake: (A2, it) => { st.bins.delete(it.id); } }); };
      bin(W.binGreen, true); bin(W.binRed, false);
      A.flashlight({ at: [tb.x + 1.1, tb.h, tb.z + 0.3] });
      const TY = { cut: 'sling', tag: 'mark', link: 'chain', pin: 'shackle', kink: 'rope' };
      items.filter((i) => i.bad).forEach((it) => st.truth.push(T([`${A.T2(it.name)}: ${A.T2({ cut: ['cut webbing', 'sangle coupée'], tag: ['no tag, not in the register', 'sans étiquette, absent du registre'], link: ['stretched link', 'maillon allongé'], pin: ['bent, non-original pin', 'axe tordu non d’origine'], kink: ['kink', 'coque'] }[it.bad])}`, `${A.T2(it.name)} : ${A.T2({ cut: ['cut webbing', 'sangle coupée'], tag: ['no tag, not in the register', 'sans étiquette, absent du registre'], link: ['stretched link', 'maillon allongé'], pin: ['bent, non-original pin', 'axe tordu non d’origine'], kink: ['kink', 'coque'] }[it.bad])}`], TY[it.bad], null, 'stop', { itemId: it.id })));
      this.match = (A2, f, t) => f.extra && f.extra.item === t.itemId;
      this.onRecord = (A2) => { const h = A2.heldIn('R') || A2.heldIn('L'); const f = A2.focus; const it = h && items.find((x) => x.id === h.id) ? h : f && f.ref && items.find((x) => x.id === f.ref.id) ? f.ref : null; if (!it) { A2.toast(A2.L('Hold or look at the accessory, then press R.', 'Tenez ou regardez l’accessoire, puis appuyez sur R.')); return; } A2.record({ where: A2.T2(it.name), extra: { item: it.id } }); };
      this.ctx = () => `Bins: ${[...st.bins.entries()].map((e) => e.join('=')).join(', ')}`;
      this.assessExtra = (A2) => { items.forEach((it) => { const b = st.bins.get(it.id); const ok = b === (it.bad ? 'q' : 'ok'); A2.check('interpretation', ok, `${A2.T2(it.name)} → ${b === 'q' ? A2.L('quarantine', 'quarantaine') : b === 'ok' ? A2.L('fit for use', 'apte') : A2.L('not sorted', 'non trié')}`, ok ? '' : it.bad ? A2.L('This item had a defect: it must not stay in use.', 'Cet article avait un défaut : il ne doit pas rester en service.') : A2.L('This item was fit for use: quarantining good items wastes equipment.', 'Cet article était apte : mettre en quarantaine du bon matériel est un gaspillage.'), 2); }); };
    }
  });

  /* ================= APE ================= */
  const ETYPES = [['burn', ['Overheating / burnt connection', 'Échauffement / connexion brûlée']], ['ir', ['Low insulation resistance', 'Isolement insuffisant']], ['pe', ['Protective conductor missing / discontinuous', 'Conducteur de protection absent / discontinu']], ['rcd', ['RCD not working', 'DDR défaillant']], ['cover', ['Missing cover / blanking plate (live parts accessible)', 'Capot / obturateur manquant (parties actives accessibles)']], ['label', ['Missing circuit labels', 'Repérage des circuits absent']], ['gland', ['Cable entry without gland', 'Entrée de câble sans presse-étoupe']], ['cable', ['Damaged cable sheath', 'Gaine de câble endommagée']], ['socket', ['Damaged socket / wiring fault', 'Prise endommagée / défaut de câblage']], ['overload', ['Overloaded adaptors / daisy-chained extensions', 'Multiprises surchargées / en cascade']], ['earth', ['Earth electrode resistance too high', 'Résistance de prise de terre trop élevée']], ['bond', ['Equipotential bonding missing', 'Liaison équipotentielle absente']], ['other', ['Other', 'Autre']]];
  // lockout: isolator box + padlock + tag + voltage tester (check-test-check on the proving unit)
  function lockout(A, st, at) {
    const iso = A.group(...at); A.box(0.25, 0.32, 0.18, A.mat('iso', { color: 0xd9d9d9 }), 0, 1.45, 0, iso); const h = A.box(0.05, 0.16, 0.04, A.mat('red'), -0.1, 1.45, 0, iso); A.add(iso); A.solid(iso);
    st.lo = { off: false, lock: false, tag: false, vat: 0 };
    A.target({ id: 'iso', name: ['Upstream isolator', 'Sectionneur amont'], obj: iso, act: { label: () => (st.lo.off ? A.L('Isolator OFF', 'Sectionneur OUVERT') : A.L('Switch the isolator OFF', 'Ouvrir le sectionneur (OFF)')), fn: (A2) => { if (st.lo.lock) return; st.lo.off = !st.lo.off; h.rotation.z = st.lo.off ? Math.PI / 2 : 0; A2.sound('click'); if (st.lo.off) A2.safe('off'); } },
      slot: [at[0] - 0.15, 1.3, at[2]], accepts: (it) => it.id === 'lock' || it.id === 'tag', onPlace: (A2, it) => { if (!st.lo.off) { A2.mistake('safety', A2.L('Lock applied with the isolator ON.', 'Cadenas posé sectionneur FERMÉ.'), A2.L('Isolate first, then lock in the OFF position.', 'Isolez d’abord, puis condamnez en position OUVERT.'), 'lockon'); return; } st.lo[it.id] = true; if (st.lo.lock) A2.safe('lock'); if (st.lo.tag) A2.safe('tag'); } });
    const lk = A.group(); A.box(0.04, 0.04, 0.02, A.mat('red'), 0, 0.02, 0, lk); A.mesh(new A.THREE.TorusGeometry(0.014, 0.004, 6, 12, Math.PI), A.mat('steel'), 0, 0.04, 0, lk);
    const tg = A.group(); A.box(0.06, 0.1, 0.003, A.mat('tagr', { color: 0xc0392b }), 0, 0.05, 0, tg); const tl = A.label(A.L('DANGER\nDO NOT OPERATE', 'DANGER\nNE PAS MANŒUVRER'), 0.055, 0.06, { bg: '#c0392b', fg: '#fff', size: 60 }); tl.position.set(0, 0.06, 0.002); tg.add(tl);
    return { iso, lk, tg };
  }
  function vatItem(A, st, at, proveAt) {
    const pu = A.group(...proveAt); A.box(0.1, 0.06, 0.06, A.mat('prove', { color: 0xf2b705 }), 0, 0.03, 0, pu); A.add(pu);
    A.target({ id: 'prove', name: ['Voltage tester proving unit', 'Testeur de VAT (source de vérification)'], obj: pu });
    return A.meter({ id: 'vat', kind: 'vat', name: ['Two-pole voltage tester (VAT)', 'Vérificateur d’absence de tension (VAT) bipolaire'], at, obj: box3(A, 0x1d4fa0, 0.05, 0.03, 0.16), info: ['Check the tester on the proving unit, test the conductors, check the tester again (check–test–check).', 'Vérifier le testeur sur la source, tester les conducteurs, revérifier le testeur (vérifier–tester–vérifier).'],
      custom: (A2, f) => {
        if (f && f.ref && f.ref.id === 'prove') { A2.showReading('230 V ✔', A2.L('tester works (proving unit)', 'testeur fonctionnel (source)'), 'VAT'); A2.sound('beep'); if (st.lo.vat === 0) st.lo.vat = 1; else if (st.lo.vat === 2) { st.lo.vat = 3; A2.safe('vat'); } return true; }
        if (f && f.ref && f.ref.vat) { if (st.lo.vat === 0) A2.mistake('safety', A2.L('Voltage test without checking the tester first.', 'Test de tension sans avoir vérifié le testeur.'), A2.L('A broken tester shows 0 V on a live conductor: always check–test–check.', 'Un testeur défaillant affiche 0 V sur un conducteur sous tension : toujours vérifier–tester–vérifier.'), 'vat0'); const live = !st.lo.off; A2.showReading(live ? '230 V ⚡' : '0 V', live ? A2.L('LIVE — isolate first!', 'SOUS TENSION — isolez d’abord !') : A2.L('no voltage between all conductors', 'pas de tension entre tous les conducteurs'), 'VAT'); if (live) A2.mistake('safety', A2.L('Work started on a live panel.', 'Travail commencé sur une armoire sous tension.'), A2.L('Isolate, lock, tag and verify before any work.', 'Isolez, condamnez, signalez et vérifiez avant tout travail.'), 'live'); else if (st.lo.vat === 1) st.lo.vat = 2; return true; }
        return undefined;
      } });
  }
  const irTester = (A, at) => A.meter({ id: 'irt', kind: 'ir', name: ['Insulation resistance tester (500 V)', 'Mesureur d’isolement (500 V)'], at, obj: box3(A, 0xd04010, 0.12, 0.06, 0.18), info: ['Only on a dead, isolated circuit. Test between conductors and earth at 500 V.', 'Uniquement sur un circuit hors tension et isolé. Mesure entre conducteurs et terre sous 500 V.'] });
  const ohmTester = (A, at) => A.meter({ id: 'lohm', kind: 'ohm', name: ['Low-resistance ohmmeter (continuity)', 'Ohmmètre basse résistance (continuité)'], at, obj: box3(A, 0x2a62b8, 0.1, 0.05, 0.16), info: ['Continuity of protective and bonding conductors.', 'Continuité des conducteurs de protection et d’équipotentialité.'] });
  const deadOnly = (A, st) => { if (!(st.lo && st.lo.off && st.lo.vat >= 2)) { A.mistake('safety', A.L('Measurement on an installation not proven dead.', 'Mesure sur une installation non vérifiée hors tension.'), A.L('Insulation and continuity tests are done only after isolation and verification of absence of voltage.', 'Les mesures d’isolement et de continuité se font seulement après isolement et vérification d’absence de tension.'), 'notdead'); return false; } return true; };
  const ESAFE = [{ id: 'ppe', t: ['Wear PPE (insulating gloves, face shield)', 'Porter les EPI (gants isolants, écran facial)'] }, { id: 'off', t: ['Isolate (isolator OFF)', 'Isoler (sectionneur ouvert)'] }, { id: 'lock', t: ['Lock the isolator', 'Cadenasser le sectionneur'] }, { id: 'tag', t: ['Tag the isolator', 'Étiqueter le sectionneur'] }, { id: 'vat', t: ['Verify absence of voltage (check–test–check)', 'Vérifier l’absence de tension (vérifier–tester–vérifier)'] }];
  const eBrief = ['De-energised training board: no live work. Every value is simulated.', 'Tableau de formation hors tension : aucun travail sous tension. Toutes les valeurs sont simulées.'];

  walk({
    id: 'ape-panel', group: 'APE', dept: 'APE', aiMethod: 'APE', icon: '⚡', spawn: [27.5, 9, -Math.PI / 2],
    title: ['APE — electrical panel inspection', 'APE — vérification d’une armoire électrique'],
    desc: ['Lockout–tagout, verification of absence of voltage, identification, visual defects, insulation and continuity tests.', 'Consignation, vérification d’absence de tension, identification, défauts visuels, mesures d’isolement et de continuité.'],
    brief: [eBrief[0] + ' Isolate the panel, lock and tag, verify the absence of voltage, open it, identify the devices, look for defects and measure.', eBrief[1] + ' Isolez l’armoire, cadenassez et étiquetez, vérifiez l’absence de tension, ouvrez-la, identifiez les appareils, cherchez les défauts et mesurez.'],
    procedure: ['CYCLOPS exercise APE-EX-01 (training; real rules: national regulation, IEC 60364-6 type verification and the employer’s electrical safety rules — to verify)', 'Exercice CYCLOPS APE-EX-01 (formation ; règles réelles : réglementation nationale, vérifications type CEI 60364-6 et prescriptions de sécurité électrique — à vérifier)'],
    ordered: false, safety: ESAFE,
    objectives: [{ id: 'open', t: ['Open the panel after lockout and verification', 'Ouvrir l’armoire après consignation et vérification'], hint: ['Isolator OFF, padlock and tag (G on the isolator), VAT on the proving unit, on the terminals, on the proving unit again.', 'Sectionneur ouvert, cadenas et étiquette (G sur le sectionneur), VAT sur la source, sur les bornes, de nouveau sur la source.'] }, { id: 'irm', t: ['Measure the insulation of the 4 outgoing circuits', 'Mesurer l’isolement des 4 départs'], hint: ['Insulation tester on each breaker.', 'Mesureur d’isolement sur chaque disjoncteur.'] }, { id: 'pem', t: ['Check the continuity of the panel earthing (PE bar → door, enclosure)', 'Vérifier la continuité de la mise à la terre (barre PE → porte, enveloppe)'], hint: ['Low-resistance ohmmeter on the PE bar.', 'Ohmmètre basse résistance sur la barre PE.'] }],
    findingTypes: ETYPES,
    build(A, st) {
      const W = A.W.el, L = A.L, TH = A.THREE; const defs = choose(['burn', 'ir', 'pe', 'cover', 'label', 'gland'], 3); st.defs = defs;
      ppe(A, W.ppe, ['Put on insulating gloves and a face shield', 'Mettre gants isolants et écran facial']);
      const parts = lockout(A, st, [31.6, 0, 4.4]);
      const dt = W.docTable;
      A.item({ id: 'lock', name: ['Personal padlock', 'Cadenas personnel'], obj: parts.lk, at: [dt.x - 0.4, dt.h, dt.z] }); A.item({ id: 'tag', name: ['Lockout tag', 'Étiquette de consignation'], obj: parts.tg, at: [dt.x - 0.25, dt.h, dt.z] });
      vatItem(A, st, [dt.x, dt.h, dt.z], [dt.x + 0.3, dt.h, dt.z - 0.2]); irTester(A, [dt.x + 0.15, dt.h, dt.z + 0.2]); ohmTester(A, [dt.x - 0.15, dt.h, dt.z + 0.2]); A.flashlight({ at: [dt.x + 0.45, dt.h, dt.z + 0.2] });
      doc(A, st, 'sld', paper(A, [dt.x + 0.5, dt.h, dt.z - 0.15]), ['Single-line diagram and last report', 'Schéma unifilaire et dernier rapport'], [[L('Supply', 'Alimentation'), L('400/230 V TN-S via upstream isolator', '400/230 V TN-S par sectionneur amont')], ['C1–C4', L('lighting, sockets, ventilation, heaters', 'éclairage, prises, ventilation, chauffage')], ['RCD', L('30 mA on sockets', '30 mA sur les prises')], [L('Exercise limits', 'Limites d’exercice'), L('Insulation ≥ 1 MΩ at 500 V; PE continuity ≤ 0.1 Ω (exercise values, to verify)', 'Isolement ≥ 1 MΩ sous 500 V ; continuité PE ≤ 0,1 Ω (valeurs d’exercice, à vérifier)')]]);
      // door
      const door = W.mainDoor; A.restore(() => { door.rotation.y = 0; });
      A.target({ id: 'pdoor', name: ['Panel door', 'Porte de l’armoire'], obj: door, act: { label: () => (door.rotation.y ? L('Close the door', 'Fermer la porte') : L('Open the panel door', 'Ouvrir la porte de l’armoire')), fn: (A2) => { if (!door.rotation.y && !(st.lo.off && st.lo.lock && st.lo.vat >= 2)) A2.mistake('safety', L('Panel opened before lockout and verification.', 'Armoire ouverte avant consignation et vérification.'), L('Isolate, lock, tag and verify first.', 'Isolez, cadenassez, étiquetez et vérifiez d’abord.'), 'open'); door.rotation.y = door.rotation.y ? 0 : 1.75; A2.refreshPicks(); if (door.rotation.y) A2.done('open'); } } });
      // inside
      const X = 31.255; const g = A.group(); A.add(g);
      const mk = (w, h, mat, y, z) => { const m = A.box(0.03, h, w, mat, X, y, z, g); return m; };
      const busb = mk(2.0, 0.12, A.mat('busb', { color: 0xb87333, metalness: 0.9 }), 1.85, 7); void busb;
      const ms = mk(0.18, 0.26, A.mat('ms', { color: 0x2a2a2a }), 1.55, 6.05); ident(A, st, 'main', ms, ['Main switch (incomer)', 'Interrupteur général (arrivée)'], [['RCD', 'DDR'], ['Contactor', 'Contacteur']]);
      const rcd = mk(0.09, 0.14, A.mat('rcd', { color: 0xeeeeee }), 1.3, 6.35); ident(A, st, 'rcd', rcd, ['RCD 30 mA (residual current device)', 'DDR 30 mA (dispositif différentiel)'], [['Circuit breaker', 'Disjoncteur'], ['Surge arrester', 'Parafoudre']]);
      const irv = [rnd(80, 200), rnd(60, 150), rnd(90, 300), rnd(50, 120)]; const low = defs.includes('ir') ? Math.floor(Math.random() * 4) : -1; if (low >= 0) irv[low] = rnd(0.25, 0.6); st.ir = new Set();
      for (let i = 0; i < 4; i++) { const b = mk(0.05, 0.12, A.mat('mcb', { color: 0xf4f4f4 }), 1.3, 6.6 + i * 0.12); b.userData.vat = true; A.target({ id: 'cb' + i, name: [`Circuit breaker C${i + 1}`, `Disjoncteur C${i + 1}`], obj: b, vat: true, measure: { ir: (A2) => { if (!deadOnly(A2, st)) return null; st.ir.add(i); if (st.ir.size >= 4) A2.done('irm'); const v = irv[i]; return { v: v > 99 ? '>99' : v.toFixed(2), unit: 'MΩ', text: A2.L(`C${i + 1} — conductors to earth, 500 V`, `C${i + 1} — conducteurs/terre, 500 V`) }; } } }); if (!defs.includes('label')) { const lb = A.label('C' + (i + 1), 0.05, 0.025, { size: 120 }); lb.position.set(X - 0.017, 1.2, 6.6 + i * 0.12); lb.rotation.y = -Math.PI / 2; g.add(lb); } }
      const pe = mk(0.4, 0.04, A.mat('pe', { color: 0x2f8f4f }), 0.45, 7.0); ident(A, st, 'pe', pe, ['Protective earth (PE) bar', 'Barrette de terre (PE)'], [['Neutral bar', 'Barrette de neutre'], ['Busbar', 'Jeu de barres']]);
      A.target({ id: 'pebar', name: ['PE bar', 'Barrette PE'], obj: pe, measure: { ohm: (A2) => { if (!deadOnly(A2, st)) return null; A2.done('pem'); return defs.includes('pe') ? { v: 'OL', unit: '', text: A2.L('PE bar → door: open circuit (bonding strap missing)', 'Barrette PE → porte : circuit ouvert (tresse absente)') } : { v: '0.04', unit: 'Ω', text: A2.L('PE bar → door and enclosure', 'Barrette PE → porte et enveloppe') }; } } });
      const P = (y, z) => new TH.Vector3(X - 0.02, y, z);
      if (defs.includes('burn')) { const p = P(1.3, 6.72); decalAt(A, st, 'burn', p, new TH.Vector3(-1, 0, 0), 0.08, 0.08); st.truth.push(T(['Burnt terminal on breaker C2 (overheating)', 'Borne brûlée sur le disjoncteur C2 (échauffement)'], 'burn', p, 'repair', { r: 0.15 })); }
      if (low >= 0) st.truth.push(T([`Low insulation on C${low + 1}: ${irv[low].toFixed(2)} MΩ (< 1 MΩ)`, `Isolement insuffisant sur C${low + 1} : ${irv[low].toFixed(2)} MΩ (< 1 MΩ)`], 'ir', P(1.3, 6.6 + low * 0.12), 'repair', { r: 0.12 }));
      if (defs.includes('pe')) st.truth.push(T(['Door earth bonding strap missing (no continuity)', 'Tresse de masse de la porte absente (pas de continuité)'], 'pe', P(0.45, 7.0), 'repair', { r: 0.5 }));
      if (defs.includes('cover')) { const hole = mk(0.12, 0.12, A.mat('hole', { color: 0x050505 }), 1.3, 7.3); void hole; st.truth.push(T(['Missing blanking plate: live parts reachable', 'Obturateur manquant : parties actives accessibles'], 'cover', P(1.3, 7.3), 'repair', { r: 0.15 })); }
      if (defs.includes('label')) st.truth.push(T(['Outgoing circuits not labelled', 'Départs non repérés'], 'label', P(1.3, 6.8), 'repair', { r: 0.4 }));
      if (defs.includes('gland')) { const c = A.cyl(0.015, 0.015, 0.6, A.mat('black'), 31.4, 0.3, 7.8); A.add(c); st.truth.push(T(['Cable entry without gland (sharp edge, IP lost)', 'Entrée de câble sans presse-étoupe (arête vive, IP perdu)'], 'gland', new TH.Vector3(31.3, 0.15, 7.8), 'repair', { r: 0.3 })); }
    }
  });

  walk({
    id: 'ape-install', group: 'APE', dept: 'APE', aiMethod: 'APE', icon: '🔌', spawn: [27.5, 11.5, 0],
    title: ['APE — electrical installation inspection', 'APE — vérification d’une installation électrique'],
    desc: ['Sockets, cables, cable tray, junction boxes and adaptors in the electrical room; continuity of the protective conductors.', 'Prises, câbles, chemin de câbles, boîtes de dérivation et multiprises du local ; continuité des conducteurs de protection.'],
    brief: [eBrief[0] + ' Isolate the room circuits, then walk the installation and test each socket earth.', eBrief[1] + ' Isolez les circuits du local, puis parcourez l’installation et testez la terre de chaque prise.'],
    procedure: ['CYCLOPS exercise APE-EX-02 (training; real rules from the regulation and IEC 60364-6 — to verify)', 'Exercice CYCLOPS APE-EX-02 (formation ; règles réelles selon la réglementation et la CEI 60364-6 — à vérifier)'],
    safety: ESAFE,
    objectives: [{ id: 'sock', t: ['Test the protective-conductor continuity of every socket', 'Tester la continuité du conducteur de protection de chaque prise'], hint: ['Low-resistance ohmmeter on each socket after lockout.', 'Ohmmètre basse résistance sur chaque prise après consignation.'] }],
    findingTypes: ETYPES,
    build(A, st) {
      const W = A.W.el, L = A.L, TH = A.THREE; const defs = choose(['socket', 'pe', 'cable', 'overload', 'cover'], 3); st.defs = defs;
      ppe(A, W.ppe, ['Put on insulating gloves', 'Mettre des gants isolants']);
      const parts = lockout(A, st, [31.6, 0, 4.4]); const dt = W.docTable;
      A.item({ id: 'lock', name: ['Personal padlock', 'Cadenas personnel'], obj: parts.lk, at: [dt.x - 0.4, dt.h, dt.z] }); A.item({ id: 'tag', name: ['Lockout tag', 'Étiquette de consignation'], obj: parts.tg, at: [dt.x - 0.25, dt.h, dt.z] });
      vatItem(A, st, [dt.x, dt.h, dt.z], [dt.x + 0.3, dt.h, dt.z - 0.2]); ohmTester(A, [dt.x - 0.15, dt.h, dt.z + 0.2]); A.flashlight({ at: [dt.x + 0.45, dt.h, dt.z + 0.2] });
      doc(A, st, 'plan', paper(A, [dt.x + 0.5, dt.h, dt.z - 0.15]), ['Installation plan (extract)', 'Plan de l’installation (extrait)'], [[L('Sockets', 'Prises'), 'S1–S4, 16 A, RCD 30 mA'], [L('Exercise limit', 'Limite d’exercice'), L('PE continuity ≤ 0.5 Ω per socket (exercise value)', 'Continuité PE ≤ 0,5 Ω par prise (valeur d’exercice)')], [L('Rule', 'Règle'), L('No daisy-chained adaptors', 'Pas de multiprises en cascade')]]);
      const pos = [[31.93, 0.4, 12, -Math.PI / 2], [31.93, 0.4, 17, -Math.PI / 2], [24.27, 0.4, 14, Math.PI / 2], [24.27, 0.4, 18.5, Math.PI / 2]];
      const badS = defs.includes('pe') ? Math.floor(Math.random() * 4) : -1; const brokenS = defs.includes('socket') ? (badS + 1 + Math.floor(Math.random() * 3)) % 4 : -1; st.sock = new Set();
      pos.forEach(([x, y, z, r], i) => { const s = A.group(x, y, z); s.rotation.y = r; A.box(0.08, 0.08, 0.03, A.mat(i === brokenS ? 'sockb' : 'sock', { color: i === brokenS ? 0x9a9a8a : 0xf4f4f4 }), 0, 0, 0, s); A.cyl(0.025, 0.025, 0.01, A.mat('black'), 0, 0, 0.016, s).rotation.x = Math.PI / 2; const lb = A.label('S' + (i + 1), 0.04, 0.02, { size: 120 }); lb.position.set(0, 0.06, 0.016); s.add(lb); A.add(s); s.userData.vat = true;
        if (i === brokenS) decalAt(A, st, 'cut', wp(A, s).add(new TH.Vector3(Math.sin(r) * 0.02, 0, Math.cos(r) * 0.02)), new TH.Vector3(Math.sin(r), 0, Math.cos(r)), 0.06, 0.06);
        A.target({ id: 'sock' + i, name: [`Socket S${i + 1}`, `Prise S${i + 1}`], obj: s, vat: true, measure: { ohm: (A2) => { if (!deadOnly(A2, st)) return null; st.sock.add(i); if (st.sock.size >= 4) A2.done('sock'); return i === badS ? { v: 'OL', unit: '', text: A2.L(`S${i + 1}: PE open circuit`, `S${i + 1} : PE coupé`) } : { v: rnd(0.15, 0.35).toFixed(2), unit: 'Ω', text: A2.L(`S${i + 1}: PE continuity`, `S${i + 1} : continuité PE`) }; } } });
        ident(A, st, 'socket' + i, s, ['Socket outlet 16 A with earth', 'Prise de courant 16 A avec terre'], [['Junction box', 'Boîte de dérivation'], ['Light switch', 'Interrupteur']]);
        if (i === badS) st.truth.push(T([`Socket S${i + 1}: no protective-conductor continuity`, `Prise S${i + 1} : pas de continuité du conducteur de protection`], 'pe', wp(A, s), 'stop', { r: 0.3 }));
        if (i === brokenS) st.truth.push(T([`Socket S${i + 1}: cracked cover`, `Prise S${i + 1} : capot fendu`], 'socket', wp(A, s), 'repair', { r: 0.3 }));
      });
      // only first socket identified is needed: keep the list short
      st.comps = new Set(['socket0']);
      const jb = A.group(31.93, 2.2, 14.5); A.box(0.03, 0.15, 0.15, A.mat('jb', { color: 0x777777 }), 0, 0, 0, jb); A.add(jb); ident(A, st, 'jb', jb, ['Junction box', 'Boîte de dérivation'], [['Socket', 'Prise'], ['RCD', 'DDR']]);
      if (defs.includes('cover')) { const h = A.box(0.031, 0.1, 0.1, A.mat('hole'), 31.92, 2.2, 14.5); A.add(h); st.truth.push(T(['Junction box without cover', 'Boîte de dérivation sans couvercle'], 'cover', wp(A, jb), 'repair', { r: 0.4 })); }
      if (defs.includes('cable')) { const c = A.cyl(0.012, 0.012, 1.6, A.mat('cbl', { color: 0x333333 }), 31.75, 1.6, 10.5); A.add(c); const p = new TH.Vector3(31.74, 1.3, 10.5); decalAt(A, st, 'cut', p, new TH.Vector3(-1, 0, 0), 0.06, 0.06); st.truth.push(T(['Damaged cable sheath (inner cores visible)', 'Gaine de câble endommagée (conducteurs visibles)'], 'cable', p, 'repair', { r: 0.4 })); }
      if (defs.includes('overload')) { const m = A.group(25, 0, 19.2); for (let i = 0; i < 3; i++) A.box(0.25, 0.05, 0.06, A.mat('white'), i * 0.12, 0.025 + i * 0.05, i * 0.08, m); A.add(m); st.truth.push(T(['Daisy-chained multi-socket adaptors (overload risk)', 'Multiprises en cascade (risque de surcharge)'], 'overload', new TH.Vector3(25.1, 0.1, 19.3), 'repair', { r: 0.6 })); }
    }
  });

  walk({
    id: 'ape-earth', group: 'APE', dept: 'APE', aiMethod: 'APE', icon: '🌍', spawn: [26, 15.5, 0],
    title: ['APE — earthing system inspection', 'APE — vérification de la mise à la terre'],
    desc: ['Earth pit, electrode clamp, main earthing terminal, bonding of pipes and structure; 3-pole earth resistance test with the auxiliary spikes.', 'Regard de terre, collier de prise de terre, borne principale, liaisons des canalisations et de la structure ; mesure 3 pôles avec piquets auxiliaires.'],
    brief: [eBrief[0] + ' Open the earth pit, check the clamp, place the two test spikes at the marked distances and measure the electrode resistance, then check the bonding.', eBrief[1] + ' Ouvrez le regard, vérifiez le collier, plantez les deux piquets aux distances marquées et mesurez la résistance de terre, puis vérifiez les liaisons.'],
    procedure: ['CYCLOPS exercise APE-EX-03 (training; real methods and limits from the regulation, IEC 60364-6 and the design — to verify)', 'Exercice CYCLOPS APE-EX-03 (formation ; méthodes et limites réelles selon la réglementation, la CEI 60364-6 et l’étude — à vérifier)'],
    safety: [{ id: 'ppe', t: ['Wear PPE (gloves, safety shoes)', 'Porter les EPI (gants, chaussures)'] }, { id: 'disc', t: ['Do not disconnect the earth while the installation is in service', 'Ne pas déconnecter la terre installation en service'] }],
    objectives: [{ id: 'pit', t: ['Open the earth pit and inspect the clamp', 'Ouvrir le regard et inspecter le collier'], hint: ['E on the pit cover.', 'E sur le couvercle du regard.'] }, { id: 'spikes', t: ['Place the two auxiliary spikes at the marks', 'Placer les deux piquets auxiliaires aux repères'], hint: ['Spikes on the reel trolley; G on each yellow mark.', 'Piquets sur le chariot ; G sur chaque repère jaune.'] }, { id: 'rm', t: ['Measure the earth electrode resistance', 'Mesurer la résistance de la prise de terre'], hint: ['Earth tester, left click on the electrode clamp.', 'Mesureur de terre, clic gauche sur le collier.'] }, { id: 'bm', t: ['Check the bonding of the pipe and the structure', 'Vérifier les liaisons de la canalisation et de la structure'], hint: ['Low-resistance ohmmeter on each bonding point.', 'Ohmmètre basse résistance sur chaque point de liaison.'] }],
    findingTypes: ETYPES,
    build(A, st) {
      const W = A.W.el, L = A.L, TH = A.THREE; const defs = choose(['earth', 'clamp', 'bond'], 2); st.defs = defs; A.safe('disc');
      ppe(A, W.ppe); const dt = W.docTable;
      doc(A, st, 'design', paper(A, [dt.x + 0.5, dt.h, dt.z - 0.15]), ['Earthing design note (extract)', 'Note de calcul de terre (extrait)'], [[L('System', 'Schéma'), 'TN-S'], [L('Electrode', 'Électrode'), L('copper rod in pit P1', 'piquet cuivre dans le regard P1')], [L('Design value (exercise)', 'Valeur d’étude (exercice)'), '≤ 10 Ω'], [L('Test method', 'Méthode'), L('3-pole fall-of-potential, spikes at the marked distances', 'Méthode 3 pôles (chute de potentiel), piquets aux distances marquées')], [L('Bonding', 'Liaisons'), L('Water pipe and steel column bonded to the main earthing terminal, ≤ 0.1 Ω (exercise)', 'Canalisation d’eau et poteau acier reliés à la borne principale, ≤ 0,1 Ω (exercice)')]]);
      const pit = W.pit; const cover = pit.children[0]; A.restore(() => { cover.position.x = 0; });
      const clamp = A.cyl(0.03, 0.03, 0.05, A.mat(defs.includes('clamp') ? 'clampr' : 'copper', { color: defs.includes('clamp') ? 0x6b3a1a : 0xb87333, metalness: 0.7 }), 27.5, -0.05, 18.5); A.add(clamp); const rod = A.cyl(0.008, 0.008, 0.25, A.mat('copper'), 27.5, -0.02, 18.5); A.add(rod);
      A.target({ id: 'cover', name: ['Earth pit cover', 'Couvercle du regard de terre'], obj: cover, act: { label: () => (cover.position.x ? L('Close the pit', 'Fermer le regard') : L('Open the earth pit', 'Ouvrir le regard de terre')), fn: (A2) => { cover.position.x = cover.position.x ? 0 : 0.8; A2.refreshPicks(); if (cover.position.x) A2.done('pit'); } } });
      const R = defs.includes('earth') ? rnd(22, 30) : rnd(4, 8);
      A.target({ id: 'clamp', name: ['Electrode clamp', 'Collier de la prise de terre'], obj: clamp, measure: { earth: (A2) => { if (st.spk < 2) { A2.toast(A2.L('Invalid: place both auxiliary spikes at the marks first.', 'Invalide : placez d’abord les deux piquets aux repères.'), 'bad'); return null; } A2.done('rm'); return { v: R.toFixed(1), unit: 'Ω', text: A2.L('earth electrode resistance (3-pole)', 'résistance de prise de terre (3 pôles)') }; } } });
      ident(A, st, 'clampi', clamp, ['Earth electrode clamp', 'Collier de prise de terre'], [['Cable gland', 'Presse-étoupe'], ['Fuse', 'Fusible']]);
      st.spk = 0; [[19, 18.5], [12.5, 18.5]].forEach(([x, z], i) => { const m = A.box(0.5, 0.01, 0.5, A.mat('spot'), x, 0.006, z); A.add(m); A.target({ id: 'mark' + i, name: [i ? 'Current spike mark' : 'Potential spike mark', i ? 'Repère piquet de courant' : 'Repère piquet de potentiel'], obj: m, slot: [x, 0, z], accepts: (it) => /^spike/.test(it.id), onPlace: (A2) => { st.spk++; if (st.spk >= 2) A2.done('spikes'); } }); });
      [0, 1].forEach((i) => { const g = A.group(); A.cyl(0.008, 0.008, 0.4, A.mat('steel'), 0, 0.2, 0, g); A.cyl(0.02, 0.02, 0.03, A.mat('red'), 0, 0.4, 0, g); A.item({ id: 'spike' + i, name: ['Auxiliary test spike', 'Piquet de mesure auxiliaire'], obj: g, at: [25.2 + i * 0.2, 0, 16.2], grip: { p: [0, -0.2, -0.05], r: [0, 0, 0] } }); });
      A.meter({ id: 'et', kind: 'earth', name: ['Earth resistance tester (3-pole)', 'Mesureur de terre (3 pôles)'], at: [dt.x, dt.h, dt.z], obj: box3(A, 0xf2b705, 0.12, 0.06, 0.18) });
      ohmTester(A, [dt.x - 0.15, dt.h, dt.z + 0.2]);
      const pipe = A.cyl(0.04, 0.04, 2.6, A.mat('wpipe', { color: 0x4a6f8f, metalness: 0.5 }), 30.8, 1.3, 20.6); A.add(pipe);
      const clampP = A.box(0.1, 0.04, 0.1, A.mat('copper'), 30.8, 0.9, 20.6); A.add(clampP); if (defs.includes('bond')) clampP.visible = false;
      const col = A.box(0.25, 3.1, 0.25, A.mat('beam'), 25, 1.55, 21.3); A.add(col); A.solid(col);
      ident(A, st, 'mpipe', pipe, ['Metallic water pipe (extraneous conductive part)', 'Canalisation d’eau métallique (élément conducteur étranger)'], [['Cable conduit', 'Conduit de câbles'], ['PE conductor', 'Conducteur PE']]);
      st.bm = new Set();
      [[pipe, 'p', defs.includes('bond')], [col, 'c', false]].forEach(([o, k, bad]) => A.target({ id: 'bond' + k, name: [k === 'p' ? 'Water pipe bonding point' : 'Steel column bonding point', k === 'p' ? 'Point de liaison de la canalisation' : 'Point de liaison du poteau'], obj: o, measure: { ohm: (A2) => { st.bm.add(k); if (st.bm.size >= 2) A2.done('bm'); return bad ? { v: 'OL', unit: '', text: A2.L('no bonding to the main earthing terminal', 'pas de liaison à la borne principale') } : { v: rnd(0.02, 0.06).toFixed(2), unit: 'Ω', text: A2.L('bonding continuity', 'continuité de la liaison') }; } } }));
      if (defs.includes('earth')) st.truth.push(T([`Earth electrode resistance ${R.toFixed(1)} Ω, above the design value 10 Ω`, `Résistance de terre ${R.toFixed(1)} Ω, au-dessus de la valeur d’étude 10 Ω`], 'earth', new TH.Vector3(27.5, 0, 18.5), 'repair', { r: 0.6, value: +R.toFixed(1), tol: 1 }));
      if (defs.includes('clamp')) st.truth.push(T(['Corroded electrode clamp', 'Collier de prise de terre corrodé'], 'earth', new TH.Vector3(27.5, 0, 18.5), 'repair', { r: 0.6 }));
      if (defs.includes('bond')) st.truth.push(T(['Water pipe not bonded (clamp missing)', 'Canalisation non reliée (collier absent)'], 'bond', new TH.Vector3(30.8, 0.9, 20.6), 'repair', { r: 0.6 }));
    }
  });
}());
