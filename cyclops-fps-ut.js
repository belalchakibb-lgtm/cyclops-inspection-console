/* CYCLOPS first-person simulator — UT mission (ultrasonic testing of a butt weld).
   Open the case, take the flaw detector, choose the probe, connect it, place the calibration block, set velocity,
   angle and range, calibrate the range on the R100 arc, build a DAC on side-drilled holes, apply couplant and
   scan the weld from both sides with the probe in your hand while the live A-scan follows the probe.
   The echoes come from a simple ray model: sound path, beam angle, beam spread, skip (second leg),
   corner and planar (specular) reflectors, distance loss. Educational simulation, not a real instrument.
   window.CYFPS_UT.model is pure and covered by the automated tests. */
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  /* ---------------- echo model (mm, µs) ---------------- */
  const SHEAR = 3.24, LONG = 5.92; // mm/µs in steel (training values; real velocity is checked on the block)
  const dist = (S) => Math.sqrt(20 / Math.max(S, 8)) * Math.exp(-0.0035 * (S - 20));
  // One point reflector seen by a probe at (pu, pw) with beam angle theta (deg), direction dir (+1 / -1 along u).
  function pointEcho(pr, r, T) {
    const out = [];
    const du = (r.u - pr.u) * pr.dir; if (du < -2) return out;
    const legs = [[r.z, 1]]; if (r.z < T - 0.01 && pr.angle > 0) legs.push([2 * T - r.z, 0.75]);
    for (const [z, k] of legs) {
      const S = Math.hypot(du, z); const phi = Math.atan2(Math.max(du, 0), z) / D2R;
      const off = phi - pr.angle; const sa = pr.spread || 4.5;
      let a = Math.exp(-0.5 * (off / sa) ** 2);
      const lat = r.w0 != null ? (pr.w < r.w0 ? r.w0 - pr.w : pr.w > r.w1 ? pr.w - r.w1 : 0) : Math.abs((r.w || 0) - pr.w);
      const sw = 3 + S * 0.035; a *= Math.exp(-0.5 * (lat / sw) ** 2);
      let refl = r.db || 0;
      if (r.normal) { // planar: specular reflection, strongest when the beam hits the face square on
        const d = [Math.sin(pr.angle * D2R) * pr.dir, (z === r.z ? 1 : -1) * Math.cos(pr.angle * D2R)];
        const c = Math.abs(d[0] * r.normal[0] + d[1] * r.normal[1]); const ang = Math.acos(Math.min(1, c)) / D2R;
        refl += 20 * Math.log10(Math.max(0.02, Math.exp(-0.5 * (ang / 7) ** 2)));
      }
      if (r.corner) refl += pr.angle >= 65 ? -6 : pr.angle < 35 ? -10 : 0;
      a *= 10 ** (refl / 20) * dist(S) * k;
      if (a > 0.003) out.push({ S, a, z, leg: z === r.z ? 1 : 2, src: r.id });
    }
    return out;
  }
  // R100 arc of the calibration block (centre at u = uc, on the scanning surface).
  function arcEcho(pr, uc, R) {
    if (pr.angle <= 0) return [];
    const d = [Math.sin(pr.angle * D2R) * pr.dir, Math.cos(pr.angle * D2R)], m = [pr.u - uc, 0];
    const md = m[0] * d[0], disc = md * md - m[0] * m[0] + R * R; if (disc < 0) return [];
    const t = -md + Math.sqrt(disc); const hit = [m[0] + t * d[0], t * d[1]];
    if (hit[0] > 0.5) return []; // only the quadrant at the arc end
    const n = [hit[0] / R, hit[1] / R]; const c = d[0] * n[0] + d[1] * n[1]; const ang = Math.acos(Math.min(1, Math.abs(c))) / D2R;
    const a = 10 ** (12 / 20) * Math.exp(-0.5 * (ang / 2.2) ** 2) * dist(t);
    const out = [{ S: t, a, z: hit[1], leg: 1, src: 'R100' }];
    if (a > 0.05) out.push({ S: t + 2 * R * 0.999, a: a * 0.18, z: hit[1], leg: 1, src: 'R100b' }); // a weaker repeat further out
    return out;
  }
  function echoes(part, pr) {
    let list = [];
    if (part.arc) list = list.concat(arcEcho(pr, part.arc.uc, part.arc.R));
    for (const r of part.refl || []) list = list.concat(pointEcho(pr, r, part.T));
    if (pr.angle === 0) list.push({ S: part.T, a: 10 ** (14 / 20) * dist(part.T), z: part.T, leg: 1, src: 'back' }, { S: 2 * part.T, a: 10 ** (8 / 20) * dist(2 * part.T), z: part.T, leg: 1, src: 'back2' });
    return list;
  }
  // What the instrument shows for an echo of true path S: depends on the set velocity and the zero (probe delay).
  const shown = (S, inst, probe) => ((probe.delay + 2 * S / (probe.angle === 0 ? LONG : SHEAR)) - inst.zero) * (inst.vel / 1000) / 2;
  const REF_GAIN = 46; // the Ø3 hole at 20 mm path shows at 80 % FSH at this gain
  const pct = (a, gain) => a * 80 * 10 ** ((gain - REF_GAIN) / 20);
  // Weld plate T = 20 mm, single V 60°: fusion faces at u = ±(1 + (T − z)·tan30°).
  const bevelU = (z, T, side) => side * (1 + (T - z) * Math.tan(30 * D2R));
  function weldReflectors(T, defects) {
    const r = [{ id: 'rootA', u: -1.6, z: T, w0: 0, w1: 300, db: -9, corner: true, geom: true }, { id: 'rootB', u: 1.6, z: T, w0: 0, w1: 300, db: -9, corner: true, geom: true }];
    for (const d of defects) {
      if (d.k === 'crack') for (let z = T; z >= T - d.h; z -= 1) r.push({ id: d.id, u: d.u, z, w0: d.w0, w1: d.w1, db: z === T ? 4 : -2, corner: z === T });
      else if (d.k === 'lof') { const n = [Math.cos(30 * D2R), d.side * Math.sin(30 * D2R)]; /* normal of the 30° bevel face */ for (let z = d.z0; z <= d.z1; z += 1) r.push({ id: d.id, u: bevelU(z, T, d.side), z, w0: d.w0, w1: d.w1, db: 1, normal: n }); r.push({ id: d.id, u: bevelU(d.z0, T, d.side), z: d.z0, w0: d.w0, w1: d.w1, db: -16 }); }
      else if (d.k === 'slag') r.push({ id: d.id, u: d.u, z: d.z, w0: d.w0, w1: d.w1, db: -3 });
      else if (d.k === 'pore') for (let i = 0; i < 4; i++) r.push({ id: d.id, u: d.u + (i % 2 ? 1.5 : -1.2), z: d.z + (i - 1.5) * 0.8, w: d.w0 + i * (d.w1 - d.w0) / 3, db: -13 });
    }
    return r;
  }
  const DEFECTS = {
    crack: (rnd) => { const w0 = 40 + Math.round(rnd() * 160); const len = 20 + Math.round(rnd() * 20); return { k: 'crack', type: 'crack', u: rnd() < 0.5 ? -0.6 : 0.6, h: 3, w0, w1: w0 + len, depth: 20, len, label: ['Root crack', 'Fissure à la racine'] }; },
    lof: (rnd) => { const w0 = 30 + Math.round(rnd() * 170); const len = 15 + Math.round(rnd() * 20); const side = rnd() < 0.5 ? -1 : 1; return { k: 'lof', type: 'lof', side, z0: 6, z1: 13, w0, w1: w0 + len, depth: 9.5, len, label: [`Lack of sidewall fusion (side ${side < 0 ? 'A' : 'B'} bevel)`, `Manque de fusion latéral (chanfrein côté ${side < 0 ? 'A' : 'B'})`] }; },
    slag: (rnd) => { const w0 = 30 + Math.round(rnd() * 180); const len = 8 + Math.round(rnd() * 16); const z = 8 + Math.round(rnd() * 5); return { k: 'slag', type: 'slag', u: (rnd() - 0.5) * 4, z, w0, w1: w0 + len, depth: z, len, label: ['Slag inclusion', 'Inclusion de laitier'] }; },
    pore: (rnd) => { const w0 = 30 + Math.round(rnd() * 200); const z = 7 + Math.round(rnd() * 6); return { k: 'pore', type: 'pore', u: 0, z, w0, w1: w0 + 8, depth: z, len: 8, label: ['Porosity (cluster)', 'Porosités (nid)'] }; }
  };
  function scenario(choice, rnd = Math.random) {
    let kinds;
    if (choice === 'none') kinds = [];
    else if (DEFECTS[choice]) kinds = [choice];
    else { const all = Object.keys(DEFECTS).sort(() => rnd() - 0.5); kinds = all.slice(0, 1 + Math.floor(rnd() * 2)); }
    const out = []; for (const k of kinds) { let d, tries = 0; do { d = DEFECTS[k](rnd); tries++; } while (tries < 20 && out.some((o) => d.w0 < o.w1 + 25 && d.w1 > o.w0 - 25)); d.id = k + out.length; out.push(d); }
    return out;
  }
  window.CYFPS_UT = { model: { echoes, pointEcho, arcEcho, shown, pct, weldReflectors, scenario, bevelU, SHEAR, LONG, REF_GAIN } };

  if (!window.CYFPS) return;
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const PROBES = [
    { id: 'p0', angle: 0, f: 5, name: ['Straight probe 0° 5 MHz', 'Palpeur droit 0° 5 MHz'], col: 0x2a62b8 },
    { id: 'p45', angle: 45, f: 4, name: ['Angle probe 45° 4 MHz', 'Traducteur d’angle 45° 4 MHz'], col: 0x8a5a00 },
    { id: 'p60', angle: 60, f: 4, name: ['Angle probe 60° 4 MHz', 'Traducteur d’angle 60° 4 MHz'], col: 0x1d6f3a },
    { id: 'p70', angle: 70, f: 4, name: ['Angle probe 70° 4 MHz', 'Traducteur d’angle 70° 4 MHz'], col: 0x8e2b2b }
  ];
  const T = 20; // weld plate thickness, mm

  window.CYFPS.mission({
    id: 'ut', group: 'CND', dept: 'UT', aiMethod: 'UT', icon: '🔊',
    title: ['UT — ultrasonic testing of a butt weld', 'UT — contrôle par ultrasons d’une soudure bout à bout'],
    desc: ['Flaw detector, angle probe, calibration block, DAC, live A-scan: scan a 20 mm butt weld from both sides and report.', 'Appareil, traducteur d’angle, bloc d’étalonnage, DAC, A-scan en direct : contrôlez une soudure de 20 mm des deux côtés et rapportez.'],
    brief: ['Job: ultrasonic testing of a 20 mm carbon-steel butt weld in the NDT workshop. Read the job sheet on the board, prepare and connect the instrument, calibrate on the block, build the DAC, then scan the weld from both sides and report every indication.', 'Travail : contrôle par ultrasons d’une soudure bout à bout de 20 mm en acier au carbone dans l’atelier CND. Lisez la fiche au tableau, préparez et connectez l’appareil, étalonnez sur le bloc, construisez la DAC, puis contrôlez la soudure des deux côtés et rapportez chaque indication.'],
    procedure: ['CYCLOPS exercise procedure UT-EX-01 (training values; the real technique and acceptance come from the approved procedure and the governing code, e.g. ISO 17640 / ISO 11666 or ASME V, to verify)', 'Procédure d’exercice CYCLOPS UT-EX-01 (valeurs de formation ; la technique et l’acceptation réelles viennent de la procédure approuvée et du code applicable, ex. ISO 17640 / ISO 11666 ou ASME V, à vérifier)'],
    spawn: [-17, -6.5, Math.PI * 0.75],
    options: [{ id: 'where', t: ['What to inspect', 'Quoi inspecter'], v: [['vessel', ['Pressure vessel V-201, weld C2 (outdoors)', 'Appareil à pression V-201, soudure C2 (extérieur)']], ['plate', ['Weld test plate in the workshop', 'Tôle soudée d’essai à l’atelier']]] }, { id: 'def', t: ['Training indications in the weld', 'Indications de formation dans la soudure'], v: [['random', ['Random (1 or 2)', 'Aléatoire (1 ou 2)']], ['crack', ['Root crack', 'Fissure à la racine']], ['lof', ['Lack of sidewall fusion', 'Manque de fusion latéral']], ['slag', ['Slag inclusion', 'Inclusion de laitier']], ['pore', ['Porosity', 'Porosités']], ['none', ['No defect (sound weld)', 'Aucun défaut (soudure saine)']]] }],
    safety: [{ id: 'ppe', t: ['Wear PPE (gloves, safety glasses)', 'Porter les EPI (gants, lunettes)'] }, { id: 'clean', t: ['Wipe the couplant off the parts at the end', 'Essuyer le couplant des pièces à la fin'], why: ['Couplant left on parts causes corrosion and slips.', 'Le couplant laissé sur les pièces provoque corrosion et glissades.'] }],
    objectives: [
      { id: 'sheet', t: ['Read the job sheet on the board', 'Lire la fiche de travail au tableau'], hint: ['The white board on the workshop wall: press E on it.', 'Le tableau blanc au mur de l’atelier : appuyez sur E dessus.'] },
      { id: 'inst', t: ['Open the case and take the flaw detector', 'Ouvrir la mallette et prendre l’appareil'], hint: ['The yellow case is on the inspection table. E opens it, then E on the instrument.', 'La mallette jaune est sur la table de contrôle. E l’ouvre, puis E sur l’appareil.'] },
      { id: 'table', t: ['Put the flaw detector on the inspection table', 'Poser l’appareil sur la table de contrôle'], hint: ['Look at the green mark on the table and press G.', 'Regardez le repère vert sur la table et appuyez sur G.'] },
      { id: 'probe', t: ['Take the probe required by the job sheet', 'Prendre le traducteur demandé par la fiche'], hint: ['Probes are in the red tool cabinet: open its doors (E). The job sheet says which angle.', 'Les traducteurs sont dans l’armoire rouge : ouvrez ses portes (E). La fiche dit quel angle.'] },
      { id: 'connect', t: ['Connect the probe to the instrument', 'Connecter le traducteur à l’appareil'], hint: ['Hold the probe and left-click on the instrument.', 'Tenez le traducteur et cliquez gauche sur l’appareil.'] },
      { id: 'block', free: true, t:['Place the calibration block on the table', 'Placer le bloc d’étalonnage sur la table'], hint: ['The calibration block (type 1 shape) is on the bottom shelf of the cabinet. Place it on the blue mark (G).', 'Le bloc d’étalonnage (forme type 1) est sur l’étagère du bas de l’armoire. Posez-le sur le repère bleu (G).'] },
      { id: 'setup', t: ['Switch on and set velocity, probe angle and range', 'Allumer et régler vitesse, angle et gamme'], hint: ['Tab opens the instrument controls. Shear waves in steel, the probe angle, a range that shows 100 mm.', 'Tab ouvre les réglages. Ondes transversales dans l’acier, l’angle du traducteur, une gamme qui montre 100 mm.'] },
      { id: 'cal', t: ['Calibrate the range on the R100 arc', 'Étalonner la gamme sur l’arc R100'], hint: ['Couplant on the block, probe on its top face pointing to the arc, maximise the echo, then adjust the zero until it reads 100 mm and confirm.', 'Couplant sur le bloc, traducteur sur la face du dessus vers l’arc, maximisez l’écho, puis réglez le zéro jusqu’à 100 mm et confirmez.'] },
      { id: 'dac', t: ['Build the DAC on the 3 holes of the reference block', 'Construire la DAC sur les 3 trous du bloc de référence'], hint: ['On the reference block, maximise each hole echo (5, 10, 15 mm deep), put it in the gate and press “Add DAC point”.', 'Sur le bloc de référence, maximisez l’écho de chaque trou (5, 10, 15 mm), mettez-le dans la porte et appuyez sur « Ajouter un point DAC ».'] },
      { id: 'gain', t: ['Set the scanning sensitivity (reference + 6 dB)', 'Régler la sensibilité de balayage (référence + 6 dB)'], hint: ['The job sheet asks the DAC reference gain + 6 dB for scanning.', 'La fiche demande le gain de référence DAC + 6 dB pour le balayage.'] },
      { id: 'scan', t: ['Couplant on the weld, then scan it from side A and side B', 'Couplant sur la soudure, puis balayer côté A et côté B'], hint: ['Move the probe back and forth from close to the weld out to one full skip, all along the weld, from both sides.', 'Déplacez le traducteur en va-et-vient du pied de la soudure jusqu’à un bond complet, sur toute la longueur, des deux côtés.'] },
      { id: 'rec', t: ['Record each indication (R) with its position, depth and length', 'Enregistrer chaque indication (R) avec position, profondeur et longueur'], hint: ['With the echo maximised in the gate press R. Find the length by moving along the weld until the echo drops by half (−6 dB) at each end.', 'Avec l’écho maximisé dans la porte appuyez sur R. Trouvez la longueur en longeant la soudure jusqu’à ce que l’écho baisse de moitié (−6 dB) à chaque bout.'], optional: true }
    ],
    findingTypes: [['crack', ['Crack', 'Fissure']], ['lof', ['Lack of fusion', 'Manque de fusion']], ['slag', ['Slag inclusion', 'Inclusion de laitier']], ['pore', ['Porosity', 'Porosités']], ['geom', ['Root geometry (not a defect)', 'Géométrie de racine (pas un défaut)']], ['other', ['Other', 'Autre']]],
    decisions: [['accept', ['Below recording level (< 50 % DAC)', 'Sous le niveau d’enregistrement (< 50 % DAC)']], ['record', ['Record (≥ 50 % DAC)', 'À enregistrer (≥ 50 % DAC)']], ['further', ['Further evaluation required (planar, or ≥ DAC and > 10 mm)', 'Évaluation complémentaire requise (plan, ou ≥ DAC et > 10 mm)']]],
    conclusions: [['nrf', ['No reportable indication', 'Aucune indication à signaler']], ['rec', ['Indications recorded, no further evaluation', 'Indications enregistrées, sans évaluation complémentaire']], ['fe', ['Indications requiring further evaluation', 'Indications nécessitant une évaluation complémentaire']]],

    setup(A, opts) {
      const TH = A.THREE, W = A.W.ndt, sc = A.scene, L2 = A.L;
      const st = this.st = { on: false, connected: false, probe: null, vel: 5920, angle: 0, range: 50, zero: 0, gain: 40, gs: 40, gw: 30, gl: 40, dac: [], dacGain: null, cal: false, contact: null, wet: new Set(), cov: { A: [], B: [] }, beepT: 0, dacSeen: new Set(), recs: [], gainOk: false, wiped: new Set() };
      for (let i = 0; i < 30; i++) { st.cov.A.push([999, -999]); st.cov.B.push([999, -999]); }
      st.delay = 7 + Math.random() * 3; st.err = (Math.random() - 0.5) * 2; // probe delay (µs) and angle error (deg) of this probe batch
      st.defects = scenario(opts.def || 'random');
      st.wanted = 'p60';

      /* job sheet on the board */
      A.target({ id: 'sheet', name: ['Job sheet UT-EX-01', 'Fiche de travail UT-EX-01'], obj: W.board, act: { label: () => L2('Read the job sheet', 'Lire la fiche de travail'), fn: () => { sheetDoc(A); A.done('sheet'); } } });
      // PPE rack
      A.target({ id: 'ppe', name: ['PPE rack', 'Râtelier EPI'], obj: W.ppe, act: { label: () => (A.isSafe('ppe') ? L2('PPE worn', 'EPI portés') : L2('Put on gloves and safety glasses', 'Mettre gants et lunettes')), fn: () => { A.safe('ppe'); A.setGloves(true); } } });

      /* the case with the flaw detector */
      const tb = W.utTable; const top = tb.h;
      const caseG = A.group(tb.x - 0.55, top, tb.z - 0.05); const caseM = A.mat('case', { color: 0xf2b705, roughness: 0.6 });
      A.box(0.46, 0.14, 0.34, caseM, 0, 0.07, 0, caseG); const lid = A.group(0, 0.14, -0.17, caseG); A.box(0.46, 0.05, 0.34, caseM, 0, 0.025, 0.17, lid); A.box(0.12, 0.02, 0.03, A.mat('black'), 0, 0.06, 0.34, lid);
      A.add(caseG); A.surface(caseG);
      st.caseOpen = false;
      A.target({ id: 'case', name: ['UT equipment case', 'Mallette UT'], obj: caseG, act: { label: () => (st.caseOpen ? L2('Close the case', 'Fermer la mallette') : L2('Open the case', 'Ouvrir la mallette')), fn: () => { st.caseOpen = !st.caseOpen; lid.rotation.x = st.caseOpen ? -1.9 : 0; A.sound('click'); } } });
      // instrument: body, screen (live A-scan), knobs, connector
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400; st.cv = cv; st.g = cv.getContext('2d');
      const stex = new TH.CanvasTexture(cv); stex.colorSpace = TH.SRGBColorSpace; st.tex = stex;
      // rugged flaw detector: rubber body with yellow bumpers, live screen, F1–F4, arrow pad, orange power key
      const inst = A.group(); const body = A.mat('ut', { color: 0x23272d, roughness: 0.62, metalness: 0.1 }); const rub = A.mat('utrub', { color: 0x15171a, roughness: 0.9 });
      A.box(0.24, 0.3, 0.055, body, 0, 0.15, 0, inst);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => A.box(0.035, 0.05, 0.065, A.mat('yellow'), sx * 0.115, 0.15 + sy * 0.13, 0, inst));
      A.box(0.21, 0.155, 0.006, rub, 0, 0.215, 0.028, inst);
      const scr = A.mesh(new TH.PlaneGeometry(0.19, 0.125), new TH.MeshBasicMaterial({ map: stex, toneMapped: false }), 0, 0.215, 0.0315, inst); scr.castShadow = false;
      const keyM = A.mat('utkey', { color: 0x2f343b, roughness: 0.5 });
      for (let i = 0; i < 4; i++) { A.box(0.036, 0.018, 0.01, keyM, -0.072 + i * 0.048, 0.118, 0.031, inst); const kl = A.label('F' + (i + 1), 0.024, 0.012, { size: 260, bg: '#2f343b', fg: '#ffffff' }); kl.position.set(-0.072 + i * 0.048, 0.118, 0.0365); inst.add(kl); }
      [[0, 0.012], [0, -0.032], [-0.022, -0.01], [0.022, -0.01]].forEach(([x, y]) => A.box(0.018, 0.018, 0.01, keyM, -0.03 + x, 0.06 + y, 0.031, inst));
      A.box(0.034, 0.024, 0.01, keyM, -0.09, 0.05, 0.031, inst);
      const pw = A.cyl(0.014, 0.014, 0.012, A.mat('utpw', { color: 0xf39c12, emissive: 0x6a3a00, roughness: 0.4 }), 0.075, 0.052, 0.033, inst, 16); pw.rotation.x = Math.PI / 2;
      const strap = A.box(0.2, 0.02, 0.012, rub, 0, 0.15, -0.034, inst); void strap;
      { const br = A.label('CYCLOPS  UT-60', 0.13, 0.016, { size: 46, bg: '#23272d', fg: '#e8eef5' }); br.position.set(-0.02, 0.288, 0.0281); inst.add(br); const hd = A.mesh(new TH.TorusGeometry(0.075, 0.009, 10, 28, Math.PI), rub, 0, 0.3, 0, inst); hd.castShadow = false; }
      st.conn = A.cyl(0.008, 0.008, 0.03, A.mat('steel'), 0.07, 0.3, 0.0, inst, 10); st.conn.position.y = 0.31;
      st.inst = A.item({ id: 'inst', name: ['Ultrasonic flaw detector', 'Appareil à ultrasons'], obj: inst, at: [tb.x - 0.55, top + 0.04, tb.z - 0.05], rotY: 0, grip: { p: [0.02, -0.02, -0.06], r: [0.35, -0.25, 0] }, gripL: { p: [0.1, 0.02, -0.01], r: [0.22, 0.62, 0.1] }, holdL: [-0.27, -0.33, -0.43], info: ['Flaw detector: pulser/receiver, A-scan screen, gain, range, velocity, zero (probe delay), gate, DAC.', 'Appareil : émetteur/récepteur, écran A-scan, gain, gamme, vitesse, zéro (retard palpeur), porte, DAC.'],
        canPick: () => { if (!st.caseOpen) { A.toast(L2('Open the case first (E on the case).', 'Ouvrez d’abord la mallette (E sur la mallette).')); return false; } return true; },
        onPick: () => { A.done('inst'); } });
      // table slots: instrument (green), block (blue)
      const slotI = A.box(0.32, 0.004, 0.2, A.mat('slotg', { color: 0x2fae6b, transparent: true, opacity: 0.6 }), tb.x + 0.05, top + 0.002, tb.z - 0.25); A.add(slotI);
      const slotB = A.box(0.34, 0.004, 0.12, A.mat('slotb', { color: 0x3d7bd5, transparent: true, opacity: 0.6 }), tb.x + 0.6, top + 0.002, tb.z + 0.05); A.add(slotB);
      A.target({ id: 'slotI', name: ['Instrument place', 'Emplacement appareil'], obj: slotI, slot: [tb.x + 0.05, top, tb.z - 0.25], slotRot: 0, accepts: (it) => it.id === 'inst', onPlace: () => { A.done('table'); } });
      A.target({ id: 'slotB', name: ['Calibration block place', 'Emplacement du bloc'], obj: slotB, slot: [tb.x + 0.6, top, tb.z + 0.05], slotRot: 0, accepts: (it) => it.id === 'v1', onPlace: () => { A.done('block'); } });

      /* cabinet: doors, probes, couplant, distractors, calibration block */
      const cab = W.cab; st.cabOpen = false;
      const doorT = A.target({ id: 'cab', name: ['Tool cabinet', 'Armoire à outils'], obj: [cab.doorL, cab.doorR], act: { label: () => (st.cabOpen ? L2('Close the cabinet', 'Fermer l’armoire') : L2('Open the cabinet', 'Ouvrir l’armoire')), fn: () => { st.cabOpen = !st.cabOpen; cab.doorL.rotation.y = st.cabOpen ? -1.9 : 0; cab.doorR.rotation.y = st.cabOpen ? 1.9 : 0; A.refreshPicks(); } } });
      void doorT;
      A.restore(() => { cab.doorL.rotation.y = 0; cab.doorR.rotation.y = 0; });
      // shelf positions in world coordinates (cabinet faces +x)
      const shelf = (i, along) => { const s = cab.shelves[i]; const p = new TH.Vector3(); s.getWorldPosition(p); return [p.x + 0.05, p.y + 0.015, p.z + along]; };
      PROBES.forEach((pd, i) => {
        const g = A.group(); A.box(0.03, 0.025, 0.045, A.mat('pb' + pd.id, { color: pd.col, roughness: 0.5 }), 0, 0.0125, 0, g);
        A.box(0.03, 0.004, 0.045, A.mat('black'), 0, 0.002, 0, g); const c = A.cyl(0.005, 0.005, 0.016, A.mat('steel'), 0, 0.03, 0.012, g, 8); void c;
        const lb = A.label(pd.angle + '°', 0.028, 0.014, { size: 200 }); lb.position.set(0.0155, 0.014, 0); lb.rotation.y = Math.PI / 2; g.add(lb);
        A.item({ id: pd.id, name: pd.name, obj: g, at: shelf(1, -0.45 + i * 0.3), rotY: 0, grip: { p: [0, -0.01, -0.03], r: [0, 0, 0] }, info: [`${pd.angle === 0 ? 'Compression (longitudinal) wave' : 'Shear wave in steel, nominal angle ' + pd.angle + '°'}, ${pd.f} MHz. Exit point and real angle are checked on the calibration block.`, `${pd.angle === 0 ? 'Onde longitudinale' : 'Onde transversale dans l’acier, angle nominal ' + pd.angle + '°'}, ${pd.f} MHz. Point d’émergence et angle réel se vérifient sur le bloc.`],
          canPick: () => st.cabOpen || (A.toast(L2('Open the cabinet first.', 'Ouvrez d’abord l’armoire.')), false),
          onPick: () => { if (pd.id === st.wanted) A.done('probe'); },
          use: (A2, f, phase) => probeUse(A2, f, phase, pd) });
      });
      const bottle = A.group(); A.cyl(0.03, 0.03, 0.13, A.mat('gel', { color: 0x4aa3df, roughness: 0.4 }), 0, 0.065, 0, bottle); A.cyl(0.008, 0.015, 0.03, A.mat('white'), 0, 0.145, 0, bottle);
      A.item({ id: 'gel', name: ['Couplant gel', 'Gel couplant'], obj: bottle, at: shelf(2, -0.3), grip: { p: [0, -0.06, -0.02], r: [0.2, 0, 0] }, info: ['Couplant: removes the air gap so sound can enter the steel.', 'Couplant : supprime la lame d’air pour que le son entre dans l’acier.'],
        canPick: () => st.cabOpen || (A.toast(L2('Open the cabinet first.', 'Ouvrez d’abord l’armoire.')), false),
        use: (A2, f, phase) => { if (phase === 'down') applyGel(A2, f, false); } });
      const can = A.group(); A.cyl(0.026, 0.026, 0.17, A.mat('cleaner', { color: 0xd8d8d8, roughness: 0.4 }), 0, 0.085, 0, can); A.cyl(0.027, 0.027, 0.05, A.mat('red'), 0, 0.12, 0, can);
      A.item({ id: 'cleaner', name: ['Penetrant cleaner (spray)', 'Nettoyant ressuage (aérosol)'], obj: can, at: shelf(2, 0.0), grip: { p: [0, -0.07, -0.02], r: [0.2, 0, 0] }, info: ['Solvent cleaner for PT. It is not a couplant.', 'Nettoyant solvant pour le ressuage. Ce n’est pas un couplant.'],
        canPick: () => st.cabOpen || (A.toast(L2('Open the cabinet first.', 'Ouvrez d’abord l’armoire.')), false),
        use: (A2, f, phase) => { if (phase === 'down') applyGel(A2, f, true); } });
      const rag = A.group(); A.box(0.12, 0.01, 0.1, A.mat('rag', { color: 0xeeeeee, roughness: 1 }), 0, 0.005, 0, rag);
      A.item({ id: 'rag', name: ['Clean rag', 'Chiffon propre'], obj: rag, at: [tb.x + 0.85, top + 0.005, tb.z - 0.32], grip: { p: [0, -0.02, -0.02], r: [0.3, 0, 0] }, use: (A2, f, phase) => { if (phase !== 'down') return; const p = f && partOf(f); if (!p || !st.wet.size) { A2.toast(L2('Wipe the couplant off the parts with this rag at the end.', 'Essuyez le couplant des pièces avec ce chiffon à la fin.')); return; } [...st.wet].filter((k) => k.startsWith(p.id)).forEach((k) => st.wet.delete(k)); (st.gels[p.id] || []).forEach((m) => A2.remove(m)); st.gels[p.id] = []; A2.sound('spray'); A2.toast(L2('Couplant wiped off.', 'Couplant essuyé.')); st.wiped.add(p.id); if (!st.wet.size && st.recs.length + st.dac.length > 0) A2.safe('clean'); } });

      /* parts: calibration block (item), reference block and weld plate (fixed) */
      st.parts = {}; st.gels = {};
      // calibration block, simplified type-1 shape: 300 × 100 mm, 25 mm thick, R100 quadrant at one end
      const sh = new TH.Shape(); sh.moveTo(0.1, 0); sh.lineTo(0.3, 0); sh.lineTo(0.3, 0.1); sh.lineTo(0, 0.1); sh.absarc(0.1, 0.1, 0.1, Math.PI, Math.PI * 1.5, false);
      const vg = new TH.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false, curveSegments: 24 }); vg.translate(-0.15, 0, -0.0125);
      const v1 = A.group(); const v1m = A.mesh(vg, A.mat('v1', { color: 0xa9b0b7, metalness: 0.85, roughness: 0.3 }), 0, 0, 0, v1); void v1m;
      const v1l = A.label('R100 · CAL', 0.09, 0.025, { size: 120 }); v1l.position.set(0.05, 0.05, 0.0126); v1.add(v1l);
      const mark = A.box(0.001, 0.0005, 0.025, A.mat('black'), -0.05, 0.1002, 0, v1); void mark;
      st.v1 = A.item({ id: 'v1', name: ['Calibration block (type 1 shape, R100)', 'Bloc d’étalonnage (forme type 1, R100)'], obj: v1, at: shelf(0, 0.1), rotY: 0, grip: { p: [0, -0.04, -0.06], r: [0, Math.PI / 2, 0] }, info: ['Simplified calibration block: R100 quadrant for range and exit point. Scan on the top face, beam pointing to the arc. The line on top marks the arc centre.', 'Bloc d’étalonnage simplifié : quart de cercle R100 pour la gamme et le point d’émergence. Balayez sur la face du dessus, faisceau vers l’arc. Le trait marque le centre de l’arc.'],
        canPick: () => st.cabOpen || (A.toast(L2('Open the cabinet first.', 'Ouvrez d’abord l’armoire.')), false) });
      st.parts.v1 = { id: 'v1', obj: v1, T: 100, u0: 0, u1: 300, w0: 0, w1: 25, arc: { uc: 100, R: 100 }, refl: [], local: (lp) => ({ u: (lp.x + 0.15) * 1000, w: (lp.z + 0.0125) * 1000 }), world: (u, w) => new TH.Vector3(u / 1000 - 0.15, 0.1, w / 1000 - 0.0125), topY: 0.1, name: ['calibration block', 'bloc d’étalonnage'] };
      // reference block 200 × 40, T = 20 with Ø3 side-drilled holes at 5, 10, 15 mm (u = 60, 100, 140)
      const rb = A.group(tb.x + 0.55, top, tb.z - 0.3); A.box(0.2, 0.02, 0.04, A.mat('v1'), 0, 0.01, 0, rb);
      [[60, 5], [100, 10], [140, 15]].forEach(([u, z]) => { const hm = A.cyl(0.0015, 0.0015, 0.0402, A.mat('black'), u / 1000 - 0.1, 0.02 - z / 1000, 0, rb, 8); hm.rotation.x = Math.PI / 2; });
      const rbl = A.label(L2('REF Ø3 SDH · T20', 'RÉF Ø3 TGL · T20'), 0.1, 0.012, { size: 120 }); rbl.position.set(0, 0.01, 0.0202); rb.add(rbl);
      A.add(rb);
      A.target({ id: 'ref', name: ['Reference block (Ø3 side-drilled holes)', 'Bloc de référence (trous Ø3)'], obj: rb });
      st.parts.ref = { id: 'ref', obj: rb, T: 20, u0: 0, u1: 200, w0: 0, w1: 40, refl: [[60, 5], [100, 10], [140, 15]].map(([u, z], i) => ({ id: 'sdh' + (i + 1), u, z, w0: 0, w1: 40, db: 0 })), local: (lp) => ({ u: (lp.x + 0.1) * 1000, w: (lp.z + 0.02) * 1000 }), world: (u, w) => new TH.Vector3(u / 1000 - 0.1, 0.02, w / 1000 - 0.02), topY: 0.02, name: ['reference block', 'bloc de référence'] };
      // weld plate on the stand: u = across the weld (0 = centreline), w = along the weld (0..300)
      const ws = W.weldStand; const wp = A.group(ws.x, ws.h, ws.z);
      const plM = A.mat('plate', { color: 0x8d949b, metalness: 0.7, roughness: 0.42 });
      A.box(0.15, 0.02, 0.3, plM, -0.0875, 0.01, 0, wp); A.box(0.15, 0.02, 0.3, plM, 0.0875, 0.01, 0, wp);
      const cap = A.cyl(0.0125, 0.0125, 0.3, A.mat('weld', { color: 0x6e7176, metalness: 0.6, roughness: 0.6 }), 0, 0.02, 0, wp, 16); cap.rotation.x = Math.PI / 2; cap.scale.set(1, 1, 0.2); cap.scale.set(1, 0.2, 1);
      const scale = A.canvasTex((g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 22px sans-serif'; for (let i = 0; i <= 300; i += 10) { const y = i / 300 * (h - 1); g.fillRect(0, y, i % 50 ? 14 : 30, 2); if (i % 50 === 0) g.fillText(String(i), 34, Math.min(h - 4, y + 8)); } }, 80, 600);
      const sm = A.mesh(new TH.PlaneGeometry(0.02, 0.3), new TH.MeshBasicMaterial({ map: scale, transparent: true }), -0.14, 0.0215, 0, wp); sm.rotation.x = -Math.PI / 2; sm.castShadow = false;
      const sa = A.label('A', 0.03, 0.03, { size: 300 }); sa.rotation.x = -Math.PI / 2; sa.position.set(-0.12, 0.0216, -0.13); wp.add(sa);
      const sb = A.label('B', 0.03, 0.03, { size: 300 }); sb.rotation.x = -Math.PI / 2; sb.position.set(0.12, 0.0216, -0.13); wp.add(sb);
      A.add(wp);
      st.where = opts.where === 'vessel' ? 'vessel' : 'plate';
      if (st.where === 'plate') {
        A.target({ id: 'weld', name: ['Butt weld test plate (T = 20 mm)', 'Tôle soudée bout à bout (T = 20 mm)'], obj: wp });
        st.parts.weld = { id: 'weld', obj: wp, T, u0: -150, u1: 150, w0: 0, w1: 300, refl: weldReflectors(T, st.defects), local: (lp) => ({ u: lp.x * 1000, w: (lp.z + 0.15) * 1000 }), world: (u, w) => new TH.Vector3(u / 1000, 0.02, w / 1000 - 0.15), topY: 0.02, weld: true, name: ['weld plate', 'tôle soudée'] };
      } else {
        // circumferential weld C2 of separator V-201, outdoors: u along the vessel axis from the weld, w along the circumference
        const SP = A.W.sep, R = SP.R, yA = SP.y, phi0 = 1.05; // scan area starts 60° from the top, on the walkway side
        const phiOf = (w) => phi0 + w / 1000 / R;
        st.parts.weld = { id: 'weld', obj: SP.g, T, u0: -150, u1: 150, w0: 0, w1: 300, refl: weldReflectors(T, st.defects), curved: true,
          local: (lp) => ({ u: (lp.x - SP.weldX) * 1000, w: (Math.atan2(lp.z, lp.y - yA) - phi0) * R * 1000 }),
          world: (u, w) => new TH.Vector3(SP.weldX + u / 1000, yA + R * Math.cos(phiOf(w)), R * Math.sin(phiOf(w))),
          normal: (u, w) => new TH.Vector3(0, Math.cos(phiOf(w)), Math.sin(phiOf(w))), weld: true, name: ['vessel V-201 weld C2', 'soudure C2 de l’appareil V-201'] };
        A.target({ id: 'weld', name: ['Separator V-201 — circumferential weld C2 (wall 20 mm)', 'Séparateur V-201 — soudure circulaire C2 (paroi 20 mm)'], obj: SP.g });
        // chalk marks: scan area, datum and sides
        const P = st.parts.weld; const mark = (txt, u, w, s = 0.05) => { const m = A.label(txt, s, s * 0.6, { size: 200, bg: '#f4f1e8', fg: '#1a3a8a' }); const p = P.world(u, w); const n = P.normal(u, w); m.position.copy(p).addScaledVector(n, 0.002); SP.g.add(m); m.lookAt(SP.g.localToWorld(p.clone().add(n))); m.userData.mission = false; st.marks = (st.marks || []).concat(m); return m; };
        mark('A', -90, -25); mark('B', 90, -25); mark('Y0', 25, 0, 0.04); mark('Y300', 25, 300, 0.04);
        A.restore(() => (st.marks || []).forEach((m) => m.parent && m.parent.remove(m)));
      }

      /* cable between instrument connector and probe */
      st.cable = null; st.cableT = 0;
      A.frame((A2, dt) => {
        if (!st.connected || !st.probe) { if (st.cable) { A2.remove(st.cable); st.cable = null; } return; }
        st.cableT += dt; if (st.cableT < 0.05) return; st.cableT = 0;
        const a = new TH.Vector3(), b = new TH.Vector3(); st.conn.getWorldPosition(a); st.probeObj.getWorldPosition(b);
        const mid = a.clone().lerp(b, 0.5); mid.y = Math.min(a.y, b.y) - 0.25 - a.distanceTo(b) * 0.15;
        const curve = new TH.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(a.y - 0.08), mid, b.clone().lerp(mid, 0.5), b]);
        const geo = new TH.TubeGeometry(curve, 24, 0.003, 5, false);
        if (!st.cable) { st.cable = new TH.Mesh(geo, A2.mat('black')); A2.add(st.cable); } else { st.cable.geometry.dispose(); st.cable.geometry = geo; }
      });
      /* A-scan refresh */
      st.drawT = 0;
      A.frame((A2, dt) => { st.drawT += dt; if (st.drawT < 0.04) return; st.drawT = 0; draw(A2); });
      sc.updateMatrixWorld(true);
      draw(A);
      this.A = A;

      /* ---------- helpers bound to this mission ---------- */
      const self = this;
      function partOf(f) { if (!f || !f.ref) return null; const id = f.ref.id === 'v1' ? 'v1' : f.ref.id; return st.parts[id] || null; }
      function sideKey(p, u) { return p.weld ? p.id + (u < 0 ? 'A' : 'B') : p.id; }
      function applyGel(A2, f, wrong) {
        const p = partOf(f);
        if (!p || !f || f.dist > 2) { A2.toast(L2('Aim at the scanning surface of a block or of the weld plate.', 'Visez la surface de balayage d’un bloc ou de la tôle soudée.')); return; }
        if (wrong) { A2.mistake('equipment', L2('Penetrant cleaner used as couplant.', 'Nettoyant de ressuage utilisé comme couplant.'), L2('Solvent evaporates and leaves no couplant layer; use the couplant gel.', 'Le solvant s’évapore et ne laisse pas de couche de couplant ; utilisez le gel couplant.'), 'cleaner'); return; }
        if (p.id === 'v1' && !st.v1.placedOn) { A2.toast(L2('Put the block on its place on the table first.', 'Posez d’abord le bloc à sa place sur la table.')); return; }
        const lp = p.obj.worldToLocal(f.point.clone()); const { u } = p.local(lp);
        const key = sideKey(p, u); st.wet.add(key);
        const gm = A2.mesh(new TH.PlaneGeometry(p.weld ? 0.1 : 0.06, p.weld ? 0.28 : 0.03), A2.mat('gelfilm', { color: 0x9fd8ff, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0 }), 0, 0, 0);
        gm.castShadow = false;
        if (p.curved) { const c = p.world(u < 0 ? -70 : 70, 150), n = p.normal(u < 0 ? -70 : 70, 150); gm.position.copy(c).addScaledVector(n, 0.0015); p.obj.add(gm); gm.lookAt(p.obj.localToWorld(c.clone().add(n))); gm.rotateZ(Math.PI / 2); }
        else { gm.rotation.x = -Math.PI / 2; const c = p.weld ? p.world(u < 0 ? -70 : 70, 150) : lp.clone().setY(p.topY); gm.position.copy(c); gm.position.y = p.topY + 0.0008; p.obj.add(gm); }
        (st.gels[p.id] = st.gels[p.id] || []).push(gm);
        A2.sound('spray'); A2.toast(L2(`Couplant applied on the ${A2.T2(p.name)}${p.weld ? (u < 0 ? ' (side A)' : ' (side B)') : ''}.`, `Couplant appliqué sur le ${A2.T2(p.name)}${p.weld ? (u < 0 ? ' (côté A)' : ' (côté B)') : ''}.`));
      }
      function probeUse(A2, f, phase, pd) {
        if (phase !== 'down') return false;
        if (f && f.ref && f.ref.id === 'inst') { connect(A2, pd); return true; }
        const p = partOf(f);
        if (!p) { A2.toast(L2('Left click on the instrument to connect, or on a block / the weld to place the probe.', 'Clic gauche sur l’appareil pour connecter, ou sur un bloc / la soudure pour poser le traducteur.')); return true; }
        if (!st.connected || st.probe !== pd.id) { A2.toast(L2('Connect this probe to the instrument first.', 'Connectez d’abord ce traducteur à l’appareil.'), 'bad'); return true; }
        if (f.dist > 1.9) { A2.toast(L2('Come closer to the part.', 'Approchez-vous de la pièce.')); return true; }
        if (p.id === 'v1' && !st.v1.placedOn) { A2.toast(L2('Put the block on the table first.', 'Posez d’abord le bloc sur la table.')); return true; }
        { const ip = new TH.Vector3(); st.inst.obj.getWorldPosition(ip); if (ip.distanceTo(f.point) > 2.4) { A2.toast(L2('The cable is too short: take the flaw detector with you (left hand).', 'Le câble est trop court : emportez l’appareil avec vous (main gauche).'), 'bad'); return true; } }
        startContact(A2, p, f.point);
        return true;
      }
      function connect(A2, pd) {
        if (!st.inst.placedOn && !A2.holding('inst')) { A2.toast(L2('Put the instrument on the table first.', 'Posez d’abord l’appareil sur la table.')); return; }
        st.connected = true; st.probe = pd.id; st.probeDef = pd; st.probeObj = A2.itemById(pd.id).obj; st.dac = []; st.cal = false; st.dacSeen.clear();
        A2.sound('click'); A2.toast(L2(`${A2.T2(pd.name)} connected.`, `${A2.T2(pd.name)} connecté.`), 'good');
        if (pd.id !== st.wanted) A2.mistake('equipment', L2(`Wrong probe for this job: ${A2.T2(pd.name)}.`, `Mauvais traducteur pour ce travail : ${A2.T2(pd.name)}.`), L2('The job sheet calls for a 60° 4 MHz angle probe: its beam hits the 30° bevel faces square on (after one skip, or directly from the other side).', 'La fiche demande un traducteur 60° 4 MHz : son faisceau frappe perpendiculairement les chanfreins à 30° (après un bond, ou directement depuis l’autre côté).'), 'probe' + pd.id);
        A2.done('connect');
      }
      function startContact(A2, p, point) {
        const lp = p.obj.worldToLocal(point.clone()); let { u, w } = p.local(lp);
        const dir = p.id === 'v1' ? -1 : u < (p.u0 + p.u1) / 2 ? 1 : -1;
        st.contact = { p, u, w, dir }; clampContact();
        const it = A2.itemById(st.probe); st.probeHand = it.hand;
        A2.scene.attach(it.obj); placeProbe();
        A2.capture({
          handAt: () => st.probeObj.getWorldPosition(new TH.Vector3()),
          prompt: () => [[L2('Mouse', 'Souris'), L2('slide the probe', 'glisser le traducteur')], ['T', L2('turn the probe round', 'retourner le traducteur')], [L2('Wheel', 'Molette'), L2('gain ±1 dB', 'gain ±1 dB')], ['R', L2('record the echo', 'enregistrer l’écho')], ['Tab', L2('instrument controls', 'réglages de l’appareil')], [L2('Click / G', 'Clic / G'), L2('lift the probe', 'lever le traducteur')]],
          move: (A3, dx, dy) => { const c = st.contact; if (!c) return; const yaw = A3.player.yaw; const pr = new TH.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), fw = new TH.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); const mv = pr.multiplyScalar(dx * 0.35).add(fw.multiplyScalar(-dy * 0.35)); const q = new TH.Quaternion(); p.obj.getWorldQuaternion(q); mv.applyQuaternion(q.invert()); c.u += mv.x; c.w += p.curved ? dy * 0.35 : mv.z; clampContact(); placeProbe(); },
          key: (A3, code) => { if (code === 'KeyT') { st.contact.dir *= -1; clampContact(); placeProbe(); A3.sound('click'); return true; } if (code === 'KeyG' || code === 'KeyE') { endContact(A3); return true; } if (code === 'KeyR') { self.onRecord(A3); return true; } if (code === 'Tab') { self.instrument(A3); return true; } if (code === 'KeyH' || code === 'KeyM') return false; return true; },
          click: (A3, down) => { if (down) endContact(A3); }
        });
        if (!A2.holding('inst')) A2.screen(st.cv, L2('A-scan (live)', 'A-scan (direct)')); // in the hand, the instrument's own screen is enough
        if (p.weld) checkGain(A2);
      }
      function clampContact() {
        const c = st.contact, p = c.p;
        c.u = Math.max(p.u0 + 12, Math.min(p.u1 - 12, c.u)); c.w = Math.max(p.w0 + 5, Math.min(p.w1 - 5, c.w));
        if (p.weld && Math.abs(c.u) < 18) c.u = (c.u < 0 ? -1 : 1) * 18; // the probe cannot sit on the weld cap
      }
      function placeProbe() {
        const c = st.contact; const o = st.probeObj; const wpos = c.p.world(c.u, c.w); c.p.obj.localToWorld(wpos);
        o.position.copy(wpos); const q = new TH.Quaternion(); c.p.obj.getWorldQuaternion(q);
        if (c.p.curved) { const n = c.p.normal(c.u, c.w).applyQuaternion(q); o.quaternion.setFromUnitVectors(new TH.Vector3(0, 1, 0), n); } else o.quaternion.copy(q);
        o.rotateY(c.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        // the camera follows the probe softly
        const cam = A.camera.position; const dx = wpos.x - cam.x, dz = wpos.z - cam.z, dy = wpos.y - cam.y;
        A.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
        // coverage on the weld
        if (c.p.weld && st.wet.has(sideKey(c.p, c.u)) && c.dir * c.u < 0) {
          const side = c.u < 0 ? 'A' : 'B'; const a = Math.abs(c.u);
          for (let b = Math.floor((c.w - 10) / 10); b <= Math.floor((c.w + 10) / 10); b++) if (b >= 0 && b < 30) { const r = st.cov[side][b]; r[0] = Math.min(r[0], a); r[1] = Math.max(r[1], a); }
          checkCoverage(A);
        }
      }
      function endContact(A2) {
        const it = A2.itemById(st.probe);
        st.contact = null; A2.capture(null); A2.screen(null);
        if (it) A2.toHand(it);
      }
      st.endContact = endContact;
      function checkGain(A2) {
        if (st.dacGain == null) { A2.mistake('sequence', L2('Scanning the weld before the DAC reference is set.', 'Balayage de la soudure avant d’avoir fixé la référence DAC.'), L2('Without a reference you cannot judge any echo amplitude.', 'Sans référence, aucune amplitude d’écho ne peut être jugée.'), 'nodac'); return; }
        const want = st.dacGain + 6;
        if (st.gain >= want - 1 && st.gain <= want + 2) { if (!st.gainOk) { st.gainOk = true; A2.done('gain'); } }
        else A2.toast(L2(`Scanning gain is ${st.gain.toFixed(1)} dB: the job sheet asks ${want.toFixed(1)} dB (reference + 6 dB). Use the wheel or Tab.`, `Le gain de balayage est ${st.gain.toFixed(1)} dB : la fiche demande ${want.toFixed(1)} dB (référence + 6 dB). Molette ou Tab.`), 'bad');
      }
      function checkCoverage(A2) {
        const fs = 2 * T * Math.tan((st.angle || 60) * D2R);
        const ok = (side) => st.cov[side].filter((r) => r[0] <= 26 && r[1] >= 0.85 * fs).length;
        st.covA = ok('A'); st.covB = ok('B');
        if (!A2.isDone('scan') && st.covA >= 24 && st.covB >= 24) A2.done('scan');
      }
      this.coverage = () => [st.covA || 0, st.covB || 0];
    },

    /* ---------- instrument screen ---------- */
    instrument(A) {
      const st = this.st, L2 = A.L;
      if (!A.holding('inst') && !st.inst.placedOn) { A.toast(L2('Take the flaw detector first.', 'Prenez d’abord l’appareil.')); return; }
      const row = (k, label, val, unit, steps) => `<div class="utc-r"><span>${label}</span><div>${steps.map((s) => `<button type="button" data-k="${k}" data-d="${-s}">−${s}</button>`).reverse().join('')}<b data-v="${k}">${val}</b> ${unit}${steps.map((s) => `<button type="button" data-k="${k}" data-d="${s}">+${s}</button>`).join('')}</div></div>`;
      A.panel(`<style>.utc{display:grid;grid-template-columns:minmax(260px,1.2fr) 1fr;gap:12px}.utc canvas{width:100%;border-radius:8px;border:6px solid #2b2f36;box-sizing:border-box;background:#06140b}.utc-r{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 0;border-bottom:1px solid var(--line,#2a3a55);font-size:13px}.utc-r b{display:inline-block;min-width:54px;text-align:right}.utc-r button{padding:2px 6px;margin:0 1px;font-size:12px}.utc-k{background:#f2b705;color:#111;border-radius:10px;padding:8px}.utc-k button,.utc-k select{background:#2b2f36;color:#fff;border:1px solid #111;border-radius:6px}.utc-k .utc-r{border-color:rgba(0,0,0,.2)}@media(max-width:700px){.utc{grid-template-columns:1fr}}</style>
<h2>🔊 ${L2('Flaw detector', 'Appareil à ultrasons')}</h2>
<div class="utc"><div data-scr></div><div class="utc-k">
<div class="utc-r"><span>⏻ ${L2('Power', 'Alimentation')}</span><button type="button" data-pw>${st.on ? 'ON' : 'OFF'}</button></div>
<div class="utc-r"><span>${L2('Velocity', 'Vitesse')}</span><select data-vel>${[[5920, L2('5920 m/s (longitudinal, steel)', '5920 m/s (longitudinale, acier)')], [3240, L2('3240 m/s (shear, steel)', '3240 m/s (transversale, acier)')], [2730, L2('2730 m/s (perspex)', '2730 m/s (plexiglas)')], [1480, L2('1480 m/s (water)', '1480 m/s (eau)')]].map(([v, t]) => `<option value="${v}" ${st.vel === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
<div class="utc-r"><span>${L2('Probe angle', 'Angle du traducteur')}</span><select data-ang>${[0, 45, 60, 70].map((a) => `<option value="${a}" ${st.angle === a ? 'selected' : ''}>${a}°</option>`).join('')}</select></div>
${row('range', L2('Range', 'Gamme'), st.range, 'mm', [5, 25])}${row('zero', L2('Zero (probe delay)', 'Zéro (retard)'), st.zero.toFixed(2), 'µs', [0.05, 0.5])}${row('gain', 'Gain', st.gain.toFixed(1), 'dB', [0.5, 6])}
${row('gs', L2('Gate start', 'Début porte'), st.gs, 'mm', [1, 10])}${row('gw', L2('Gate width', 'Largeur porte'), st.gw, 'mm', [1, 10])}${row('gl', L2('Gate level', 'Seuil porte'), st.gl, '%', [5])}
<div class="row" style="margin-top:8px"><button type="button" data-cal>✔ ${L2('Confirm range calibration', 'Valider l’étalonnage de gamme')}</button><button type="button" data-dac>➕ ${L2('Add DAC point', 'Ajouter un point DAC')}</button><button type="button" data-dacc>🗑 DAC</button></div>
</div></div><p class="note" data-msg></p><p class="note">${L2('Simulated instrument for training. The DAC, gate readings and skip values are computed from the simulated echoes.', 'Appareil simulé pour la formation. La DAC, les lectures de porte et les bonds sont calculés à partir des échos simulés.')}</p>
<div class="row"><button type="button" class="go" data-close>✔ ${L2('Close', 'Fermer')}</button></div>`, (card) => {
        card.querySelector('[data-scr]').appendChild(st.cv);
        const msg = (t, bad) => { const m = card.querySelector('[data-msg]'); m.textContent = t; m.style.color = bad ? '#ffb4b4' : '#9ef0c0'; };
        const LIM = { range: [10, 500], zero: [0, 30], gain: [0, 90], gs: [0, 480], gw: [2, 300], gl: [5, 95] };
        card.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k; st[k] = Math.round(Math.max(LIM[k][0], Math.min(LIM[k][1], st[k] + Number(b.dataset.d))) * 100) / 100; card.querySelector(`[data-v="${k}"]`).textContent = k === 'zero' ? st[k].toFixed(2) : k === 'gain' ? st[k].toFixed(1) : st[k]; A.sound('click'); this.setupCheck(A); if (k === 'gain') this.wheel(A, 0); }));
        card.querySelector('[data-pw]').addEventListener('click', (e) => { st.on = !st.on; e.target.textContent = st.on ? 'ON' : 'OFF'; A.sound('beep'); this.setupCheck(A); });
        card.querySelector('[data-vel]').addEventListener('change', (e) => { st.vel = Number(e.target.value); this.setupCheck(A); });
        card.querySelector('[data-ang]').addEventListener('change', (e) => { st.angle = Number(e.target.value); this.setupCheck(A); });
        card.querySelector('[data-cal]').addEventListener('click', () => { const r = this.calibrate(A); msg(r[0], !r[1]); });
        card.querySelector('[data-dac]').addEventListener('click', () => { const r = this.addDac(A); msg(r[0], !r[1]); });
        card.querySelector('[data-dacc]').addEventListener('click', () => { st.dac = []; st.dacSeen.clear(); st.dacGain = null; msg(L2('DAC cleared.', 'DAC effacée.')); });
      });
    },
    setupCheck(A) {
      const st = this.st; if (A.isDone('setup') || !st.on || !st.probeDef) return;
      if (st.vel === (st.probeDef.angle === 0 ? 5920 : 3240) && st.angle === st.probeDef.angle && st.range >= 110 && st.range <= 300) A.done('setup');
    },
    // the echo with the highest amplitude whose displayed path falls in the gate
    peak() {
      const st = this.st; if (!st.contact || !st.on || !st.connected) return null;
      let best = null; for (const e of st.echoes || []) if (e.x >= st.gs && e.x <= st.gs + st.gw && e.h >= st.gl && (!best || e.h > best.h)) best = e;
      return best;
    },
    readings(e) {
      const st = this.st; const th = st.angle * D2R; const c = st.contact; const Tp = c ? c.p.T : T;
      const Dm = e.x * Math.cos(th), P = e.x * Math.sin(th); const leg = Dm > Tp + 0.5 ? 2 : 1; const depth = leg === 2 ? 2 * Tp - Dm : Dm;
      const X = c ? c.u + c.dir * P : 0;
      const dac = this.dacAt(e.x); const dbDac = dac ? 20 * Math.log10(Math.max(e.h, 0.1) / dac) : null;
      return { S: e.x, depth, P, X, leg, amp: e.h, dbDac, pDac: dac ? e.h / dac * 100 : null, Y: c ? c.w : 0 };
    },
    dacAt(x) {
      const st = this.st; if (st.dac.length < 2 || st.dacGain == null) return null;
      const pts = st.dac.slice().sort((a, b) => a.x - b.x); const k = 10 ** ((st.gain - st.dacGain) / 20);
      if (x <= pts[0].x) return pts[0].h * k; if (x >= pts[pts.length - 1].x) return pts[pts.length - 1].h * k;
      for (let i = 1; i < pts.length; i++) if (x <= pts[i].x) { const a = pts[i - 1], b = pts[i]; const t = (x - a.x) / (b.x - a.x); return 10 ** ((Math.log10(a.h) * (1 - t) + Math.log10(b.h) * t)) * k; }
      return null;
    },
    calibrate(A) {
      const st = this.st, L2 = A.L;
      if (!st.contact || st.contact.p.id !== 'v1') return [L2('Put the probe on the calibration block (couplant, beam towards the R100 arc).', 'Posez le traducteur sur le bloc d’étalonnage (couplant, faisceau vers l’arc R100).'), false];
      if (st.vel !== 3240) { A.mistake('operation', L2('Range calibration with the wrong velocity.', 'Étalonnage de gamme avec la mauvaise vitesse.'), L2('An angle probe sends shear waves: about 3240 m/s in steel, not 5920.', 'Un traducteur d’angle émet des ondes transversales : environ 3240 m/s dans l’acier, pas 5920.'), 'calvel'); return [L2('Check the velocity: angle probes use shear waves.', 'Vérifiez la vitesse : les traducteurs d’angle utilisent des ondes transversales.'), false]; }
      const e = this.peak(); if (!e) return [L2('No echo in the gate: move the probe to maximise the R100 echo and put the gate on it.', 'Pas d’écho dans la porte : déplacez le traducteur pour maximiser l’écho R100 et placez la porte dessus.'), false];
      if (e.src !== 'R100') return [L2('The echo in the gate is not the R100 arc echo.', 'L’écho dans la porte n’est pas celui de l’arc R100.'), false];
      if (e.h < 50) return [L2('Maximise the echo first (move the probe slowly along the block until it peaks).', 'Maximisez d’abord l’écho (déplacez lentement le traducteur jusqu’au maximum).'), false];
      if (Math.abs(e.x - 100) > 1) { A.mistake('operation', L2(`Range not calibrated: R100 reads ${e.x.toFixed(1)} mm.`, `Gamme non étalonnée : R100 lu à ${e.x.toFixed(1)} mm.`), L2('Adjust the zero (probe delay) until the arc echo reads 100 mm.', 'Réglez le zéro (retard) jusqu’à lire 100 mm sur l’écho de l’arc.'), 'cal' + Math.round(e.x)); return [L2(`The arc echo reads ${e.x.toFixed(1)} mm: adjust the zero.`, `L’écho de l’arc lit ${e.x.toFixed(1)} mm : réglez le zéro.`), false]; }
      st.cal = true; A.done('cal'); A.check('operation', true, L2('Range calibrated on R100', 'Gamme étalonnée sur R100'), '', 2);
      return [L2(`Calibrated: R100 at ${e.x.toFixed(1)} mm. Probe index found at the block mark.`, `Étalonné : R100 à ${e.x.toFixed(1)} mm. Point d’émergence au repère du bloc.`), true];
    },
    addDac(A) {
      const st = this.st, L2 = A.L;
      if (!st.cal) return [L2('Calibrate the range first.', 'Étalonnez d’abord la gamme.'), false];
      if (!st.contact || st.contact.p.id !== 'ref') return [L2('Put the probe on the reference block.', 'Posez le traducteur sur le bloc de référence.'), false];
      const e = this.peak(); if (!e || !/^sdh/.test(e.src)) return [L2('Put the hole echo in the gate (above the gate level).', 'Placez l’écho du trou dans la porte (au-dessus du seuil).'), false];
      if (e.leg !== 1) return [L2('Use the direct (first leg) echo of each hole.', 'Utilisez l’écho direct (première jambe) de chaque trou.'), false];
      if (st.dacSeen.has(e.src)) return [L2('This hole is already in the DAC.', 'Ce trou est déjà dans la DAC.'), false];
      if (e.h > 98) return [L2('The echo is saturated: lower the gain.', 'L’écho est saturé : baissez le gain.'), false];
      const r = this.readings(e); const want = { sdh1: 5, sdh2: 10, sdh3: 15 }[e.src];
      if (Math.abs(r.depth - want) > 1.5) A.mistake('operation', L2(`Depth check failed: the ${want} mm hole reads ${r.depth.toFixed(1)} mm.`, `Vérification de profondeur ratée : le trou à ${want} mm lit ${r.depth.toFixed(1)} mm.`), L2('Wrong velocity, zero or probe angle in the instrument.', 'Vitesse, zéro ou angle faux dans l’appareil.'), 'depth' + e.src);
      if (st.dac.length && Math.abs(st.gain - st.dacGain) > 0.01) { const k = 10 ** ((st.dacGain - st.gain) / 20); st.dac.push({ x: e.x, h: e.h * k, src: e.src }); } else { st.dac.push({ x: e.x, h: e.h, src: e.src }); st.dacGain = st.gain; }
      st.dacSeen.add(e.src);
      if (st.dac.length >= 3 && !A.isDone('dac')) { A.done('dac'); A.check('operation', true, L2('DAC built from 3 reference holes', 'DAC construite sur 3 trous de référence'), '', 2); }
      return [L2(`DAC point ${st.dac.length}: ${e.x.toFixed(1)} mm, ${e.h.toFixed(0)} % (depth ${r.depth.toFixed(1)} mm). Reference gain ${st.dacGain.toFixed(1)} dB.`, `Point DAC ${st.dac.length} : ${e.x.toFixed(1)} mm, ${e.h.toFixed(0)} % (profondeur ${r.depth.toFixed(1)} mm). Gain de référence ${st.dacGain.toFixed(1)} dB.`), true];
    },
    wheel(A, s) { const st = this.st; if (!st.contact) return; st.gain = Math.max(0, Math.min(90, st.gain - s)); A.sound('click'); if (st.contact.p.weld && st.dacGain != null && !st.gainOk) { const want = st.dacGain + 6; if (st.gain >= want - 1 && st.gain <= want + 2) { st.gainOk = true; A.done('gain'); } } },
    onRecord(A) {
      const st = this.st, L2 = A.L;
      if (!st.contact || !st.contact.p.weld) { A.toast(L2('Record indications while the probe is on the weld plate.', 'Enregistrez les indications avec le traducteur sur la tôle soudée.')); return; }
      const e = this.peak(); if (!e) { A.toast(L2('No echo above the gate level: put the indication echo in the gate first.', 'Pas d’écho au-dessus du seuil : placez d’abord l’écho de l’indication dans la porte.'), 'bad'); return; }
      const r = this.readings(e); const side = st.contact.u < 0 ? 'A' : 'B';
      const text = L2(`S ${r.S.toFixed(1)} mm · depth ${r.depth.toFixed(1)} mm (leg ${r.leg}) · X ${r.X.toFixed(0)} mm from CL · Y ${r.Y.toFixed(0)} mm · ${r.amp.toFixed(0)} % FSH${r.pDac != null ? ` · ${r.pDac.toFixed(0)} % DAC (${r.dbDac >= 0 ? '+' : ''}${r.dbDac.toFixed(1)} dB)` : ''} · side ${side}`, `S ${r.S.toFixed(1)} mm · profondeur ${r.depth.toFixed(1)} mm (jambe ${r.leg}) · X ${r.X.toFixed(0)} mm de l’axe · Y ${r.Y.toFixed(0)} mm · ${r.amp.toFixed(0)} % HEP${r.pDac != null ? ` · ${r.pDac.toFixed(0)} % DAC (${r.dbDac >= 0 ? '+' : ''}${r.dbDac.toFixed(1)} dB)` : ''} · côté ${side}`);
      st.recs.push({ ...r, src: e.src, side });
      A.done('rec');
      A.record({ where: L2(`Weld, Y = ${r.Y.toFixed(0)} mm, X = ${r.X.toFixed(0)} mm, depth ${r.depth.toFixed(1)} mm`, `Soudure, Y = ${r.Y.toFixed(0)} mm, X = ${r.X.toFixed(0)} mm, profondeur ${r.depth.toFixed(1)} mm`), extraText: text + ' · ' + L2('Value = length in mm (measure it by scanning along the weld).', 'Valeur = longueur en mm (mesurez-la en longeant la soudure).'), unit: 'mm', extra: { ...r, src: e.src } });
    },
    match(A, f, t) { const x = f.extra; return !!x && x.Y >= t.w0 - 12 && x.Y <= t.w1 + 12 && Math.abs(x.depth - t.depth) <= 4.5; },
    ignoreFinding(A, f) { return f.type === 'geom' && f.extra && /^root/.test(f.extra.src || ''); },
    truth() {
      const st = this.st; if (!st) return [];
      return st.defects.map((d) => ({ label: [`${d.label[0]} at Y ${d.w0}–${d.w1} mm, depth ≈ ${d.depth} mm, length ${d.len} mm`, `${d.label[1]} à Y ${d.w0}–${d.w1} mm, profondeur ≈ ${d.depth} mm, longueur ${d.len} mm`], type: d.type, w0: d.w0, w1: d.w1, depth: d.depth, value: d.len, tol: 10, unit: 'mm', decision: d.k === 'crack' || d.k === 'lof' || (d.k === 'slag' && d.len > 10) ? 'further' : 'record',
        why: { crack: ['A corner echo at full depth, right at the root, that moves with the probe like a corner trap but appears only on part of the length: a root crack. Root geometry gives a weaker echo all along the weld.', 'Un écho de coin à pleine profondeur, juste à la racine, présent seulement sur une partie de la longueur : une fissure de racine. La géométrie de racine donne un écho plus faible tout le long.'], lof: ['A strong echo from the bevel position, much stronger from one side (beam square to the 30° bevel face) than from the other: planar lack of sidewall fusion.', 'Un écho fort à la position du chanfrein, bien plus fort d’un côté (faisceau perpendiculaire au chanfrein à 30°) que de l’autre : manque de fusion latéral, défaut plan.'], slag: ['A mid-thickness echo near the weld centre, seen from both sides with similar amplitude, with some length: slag.', 'Un écho à mi-épaisseur près de l’axe, vu des deux côtés avec une amplitude voisine, avec une certaine longueur : laitier.'], pore: ['Several small, low echoes close together, with no length: porosity.', 'Plusieurs petits échos faibles et rapprochés, sans longueur : porosités.'] }[d.k],
        missWhy: ['Scan the whole length from both sides, from close to the weld out to one full skip, at reference + 6 dB.', 'Balayez toute la longueur des deux côtés, du pied de soudure jusqu’à un bond complet, à référence + 6 dB.'] }));
    },
    conclusion() { const d = this.st.defects; return !d.length ? 'nrf' : d.some((x) => x.k === 'crack' || x.k === 'lof' || (x.k === 'slag' && x.len > 10)) ? 'fe' : 'rec'; },
    sheet(A) { return sheetHtml(A); },
    aiContext(A) {
      const st = this.st; const c = st.contact; const e = this.peak();
      return `UT instrument (simulated): power ${st.on}, velocity ${st.vel} m/s, angle ${st.angle}°, range ${st.range} mm, zero ${st.zero.toFixed(2)} µs, gain ${st.gain} dB, gate ${st.gs}-${st.gs + st.gw} mm at ${st.gl}%. Probe connected: ${st.probeDef ? st.probeDef.angle + '° ' + st.probeDef.f + ' MHz' : 'none'} (job sheet wants 60° 4 MHz). Range calibrated: ${st.cal}. DAC points: ${st.dac.length}, reference gain ${st.dacGain}. Coverage side A ${st.covA || 0}/30 bins, side B ${st.covB || 0}/30. Weld T=20 mm single V 60°; half skip ${(T * Math.tan((st.angle || 60) * D2R)).toFixed(1)} mm, full skip ${(2 * T * Math.tan((st.angle || 60) * D2R)).toFixed(1)} mm.` + (c ? ` Probe on ${c.p.id} at X ${c.u.toFixed(0)} mm Y ${c.w.toFixed(0)} mm facing ${c.dir > 0 ? '+X' : '-X'}.` : '') + (e ? ` Echo in gate: ${JSON.stringify(this.readings(e))}.` : '');
    },
    assess(A) {
      const st = this.st, L2 = A.L;
      A.check('equipment', st.probe === st.wanted, L2('Probe as required by the job sheet (60° 4 MHz)', 'Traducteur conforme à la fiche (60° 4 MHz)'), L2('The probe angle decides which reflectors you can see.', 'L’angle du traducteur décide quels réflecteurs on peut voir.'), 2);
      A.check('preparation', st.wet.has('weldA') || st.wiped.has('weld') || A.isDone('scan'), L2('Couplant applied on the weld plate', 'Couplant appliqué sur la tôle soudée'), '', 1);
      A.check('operation', st.cal, L2('Range calibration confirmed', 'Étalonnage de gamme validé'), L2('Every distance on the screen depends on it.', 'Toutes les distances à l’écran en dépendent.'), 2);
      A.check('operation', st.dac.length >= 3, L2('DAC with 3 points', 'DAC à 3 points'), L2('Without a DAC the amplitudes cannot be compared with the recording level.', 'Sans DAC, les amplitudes ne peuvent être comparées au niveau d’enregistrement.'), 2);
      const [ca, cb] = this.coverage();
      A.check('technique', ca >= 24, L2(`Side A coverage ${Math.round(ca / 30 * 100)} %`, `Couverture côté A ${Math.round(ca / 30 * 100)} %`), L2('Scan from close to the weld to one full skip, all along the weld.', 'Balayez du pied de soudure à un bond complet, sur toute la longueur.'), 2);
      A.check('technique', cb >= 24, L2(`Side B coverage ${Math.round(cb / 30 * 100)} %`, `Couverture côté B ${Math.round(cb / 30 * 100)} %`), L2('Planar flaws on one bevel are best seen from the other side: scan both sides.', 'Les défauts plans d’un chanfrein se voient mieux depuis l’autre côté : balayez les deux côtés.'), 2);
      A.check('technique', st.gainOk, L2('Scanning sensitivity reference + 6 dB', 'Sensibilité de balayage référence + 6 dB'), '', 1);
    },
    cleanup() { const st = this.st; if (st && st.contact && st.endContact) { st.contact = null; } }
  });

  /* ---------------- job sheet ---------------- */
  function sheetRows(A) {
    const L2 = A.L;
    return [[L2('Part', 'Pièce'), L2('Butt weld, carbon steel plates, T = 20 mm, single V 60°, cap not ground', 'Soudure bout à bout, tôles acier au carbone, T = 20 mm, V simple 60°, surépaisseur non arasée')],
      [L2('Technique', 'Technique'), L2('Contact, shear waves, angle probe 60° 4 MHz; scan from sides A and B, from the weld toe to one full skip', 'Contact, ondes transversales, traducteur 60° 4 MHz ; balayage côtés A et B, du pied de soudure à un bond complet')],
      [L2('Couplant', 'Couplant'), L2('Couplant gel on the block, reference block and plate', 'Gel couplant sur le bloc, le bloc de référence et la tôle')],
      [L2('Calibration', 'Étalonnage'), L2('Range ≥ 125 mm on the R100 arc of the calibration block; velocity shear in steel ≈ 3240 m/s (training value)', 'Gamme ≥ 125 mm sur l’arc R100 du bloc d’étalonnage ; vitesse transversale acier ≈ 3240 m/s (valeur de formation)')],
      [L2('Reference', 'Référence'), L2('DAC on Ø3 side-drilled holes at 5, 10 and 15 mm in the reference block (same thickness)', 'DAC sur trous Ø3 à 5, 10 et 15 mm dans le bloc de référence (même épaisseur)')],
      [L2('Scanning', 'Balayage'), L2('Reference gain + 6 dB (exercise value)', 'Gain de référence + 6 dB (valeur d’exercice)')],
      [L2('Recording level', 'Niveau d’enregistrement'), L2('50 % DAC (exercise value)', '50 % DAC (valeur d’exercice)')],
      [L2('Evaluation (exercise rule)', 'Évaluation (règle d’exercice)'), L2('Planar indication (crack, lack of fusion), or ≥ DAC and longer than 10 mm: further evaluation required. Root geometry is not reported as a defect.', 'Indication plane (fissure, manque de fusion), ou ≥ DAC et plus longue que 10 mm : évaluation complémentaire requise. La géométrie de racine ne se rapporte pas comme défaut.')],
      [L2('Report', 'Rapport'), L2('Y along the weld from the datum (scale), X from the centreline, depth, length (−6 dB), max amplitude in % DAC', 'Y le long de la soudure depuis l’origine (règle), X depuis l’axe, profondeur, longueur (−6 dB), amplitude max en % DAC')],
      [L2('Source', 'Source'), L2('CYCLOPS exercise. The real technique, levels and acceptance come from the approved procedure and the governing code (e.g. ISO 17640 / ISO 11666, ASME V) — to verify.', 'Exercice CYCLOPS. La technique, les niveaux et l’acceptation réels viennent de la procédure approuvée et du code applicable (ex. ISO 17640 / ISO 11666, ASME V) — à vérifier.')]];
  }
  function sheetDoc(A) { A.doc(['Job sheet UT-EX-01', 'Fiche de travail UT-EX-01'], sheetRows(A)); }
  function sheetHtml(A) { return `<h3>📄 ${A.L('Job sheet UT-EX-01', 'Fiche de travail UT-EX-01')}</h3><table class="cyfps-tbl">${sheetRows(A).map((r) => `<tr><th>${A.esc(r[0])}</th><td>${A.esc(r[1])}</td></tr>`).join('')}</table>`; }

  /* ---------------- A-scan drawing ---------------- */
  // Laid out like a modern portable flaw detector: status bar with gate A readings, A-scan with filled trace,
  // gate and DAC, parameter column on the right, soft-key labels at the bottom (F1–F4 on the case).
  function draw(A) {
    const m = window.CYFPS._.S.mission; if (!m || m.id !== 'ut') return; const st = m.st; const g = st.g, W = 640, H = 400; const L2 = A.L;
    const x0 = 34, y0 = 44, w = W - 34 - 132, h = H - 44 - 58; const PX = W - 124;
    const font = (wt, px, mono) => { g.font = `${wt} ${px}px ${mono ? 'Consolas, Courier New, monospace' : 'system-ui, Segoe UI, sans-serif'}`; };
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b141c'); bg.addColorStop(1, '#05090d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (!st.on) { g.fillStyle = '#04070a'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(120,160,190,.18)'; font(700, 30); g.textAlign = 'center'; g.fillText('CYCLOPS UT-60', W / 2, H / 2 - 6); font(500, 14); g.fillText(L2('Press the orange power key', 'Appuyez sur la touche orange'), W / 2, H / 2 + 20); g.textAlign = 'left'; st.tex.needsUpdate = true; st.echoes = []; return; }
    const c = st.contact; const pd = st.probeDef;
    // status bar
    g.fillStyle = '#132535'; g.fillRect(0, 0, W, 34); g.fillStyle = '#2f7fd0'; g.fillRect(0, 34, W, 2);
    font(700, 13); g.fillStyle = '#e3f1ff'; g.fillText(pd ? `${pd.angle === 0 ? 'PE 0°' : 'PE ' + pd.angle + '°'} · ${pd.f} MHz` : L2('NO PROBE', 'SANS SONDE'), 10, 22);
    // battery + clock
    g.strokeStyle = '#e3f1ff'; g.lineWidth = 1.5; g.strokeRect(W - 46, 11, 30, 13); g.fillStyle = '#e3f1ff'; g.fillRect(W - 16, 15, 3, 5); g.fillStyle = '#46d27a'; g.fillRect(W - 44, 13, 21, 9);
    font(600, 11); g.fillStyle = '#b9d3e8'; const now = new Date(); g.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, W - 90, 22);
    // graticule
    g.fillStyle = '#03080b'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = 'rgba(120,170,210,.13)'; g.lineWidth = 1; g.setLineDash([2, 4]);
    for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(x0 + i * w / 10, y0); g.lineTo(x0 + i * w / 10, y0 + h); g.stroke(); g.beginPath(); g.moveTo(x0, y0 + i * h / 10); g.lineTo(x0 + w, y0 + i * h / 10); g.stroke(); }
    g.setLineDash([]); g.strokeStyle = 'rgba(120,170,210,.4)'; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    font(500, 10, true); g.fillStyle = '#7f9fb8'; for (let i = 0; i <= 10; i += 2) { g.textAlign = 'center'; g.fillText(String(Math.round(st.range * i / 10)), x0 + i * w / 10, y0 + h + 13); }
    g.textAlign = 'right'; for (let i = 0; i <= 10; i += 2) g.fillText(String(i * 10), x0 - 5, y0 + h - i * h / 10 + 4); g.textAlign = 'left';
    // signal
    const list = []; const N = 320; const sig = new Float32Array(N); let msg = null;
    if (st.connected && pd) {
      const ip = (0 - st.zero) * (st.vel / 1000) / 2; // initial pulse
      const add = (x, hgt, wd) => { for (let i = 0; i < N; i++) { const xx = i / N * st.range; const d = (xx - x) / wd; if (Math.abs(d) < 4) sig[i] = Math.max(sig[i], hgt * Math.exp(-0.5 * d * d) * (0.65 + 0.35 * Math.abs(Math.cos(d * 3.2)))); } };
      add(ip, 110, 1.6); add(ip + 2.5, 40, 2.2);
      if (c && st.wet.has(c.p.weld ? c.p.id + (c.u < 0 ? 'A' : 'B') : c.p.id)) {
        const pr = { u: c.u, w: c.w, dir: c.dir, angle: pd.angle === 0 ? 0 : pd.angle + st.err, spread: pd.angle === 0 ? 3 : 4.5 };
        const probe = { delay: st.delay, angle: pd.angle };
        for (const ec of echoes(c.p, pr)) { const x = shown(ec.S, st, probe); const hgt = pct(ec.a, st.gain); if (x > -5 && x < st.range + 5 && hgt > 0.3) { list.push({ x, h: Math.min(hgt, 108), src: ec.src, leg: ec.leg }); add(x, Math.min(hgt, 108), 0.9); } }
        for (let i = 0; i < N; i++) sig[i] = Math.max(sig[i], Math.random() * 2.2 * 10 ** ((st.gain - 46) / 40));
      } else if (c) { for (let i = 0; i < N; i++) sig[i] = Math.max(sig[i], Math.random() * 1.5); msg = L2('NO COUPLING — apply couplant', 'PAS DE COUPLAGE — mettre du couplant'); }
    } else msg = L2('NO PROBE CONNECTED', 'AUCUN TRADUCTEUR');
    st.echoes = list;
    const e = m.peak(); const r = e ? m.readings(e) : null;
    const box = (x, lab, val, col) => { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, 5, 86, 25); font(600, 10); g.fillStyle = '#8fb3cf'; g.fillText(lab, x + 5, 15); font(700, 13, true); g.fillStyle = col || '#ffffff'; g.fillText(val, x + 5, 28); };
    box(142, 'SA (mm)', r ? r.S.toFixed(1) : '—'); box(232, r && r.leg === 2 ? 'DA* (mm)' : 'DA (mm)', r ? r.depth.toFixed(1) : '—'); box(322, 'PA (mm)', r ? r.P.toFixed(1) : '—');
    box(412, r && r.pDac != null ? '%DAC' : 'A %', r ? (r.pDac != null ? r.pDac.toFixed(0) : r.amp.toFixed(0)) : '—', r && (r.pDac != null ? r.pDac >= 100 : r.amp >= 80) ? '#ff7a6b' : '#ffd84d');
    // DAC curve
    if (st.dac.length >= 2) { g.strokeStyle = '#ff5fd2'; g.lineWidth = 1.5; g.setLineDash([7, 5]); g.beginPath(); for (let i = 0; i <= 100; i++) { const x = i / 100 * st.range; const v = m.dacAt(x); const px = x0 + x / st.range * w, py = y0 + h - Math.min(v, 110) / 100 * h; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.setLineDash([]); font(700, 10); g.fillStyle = '#ff5fd2'; g.fillText('DAC', x0 + w - 30, y0 + 14); }
    st.dac.forEach((p) => { const k = 10 ** ((st.gain - st.dacGain) / 20); g.fillStyle = '#ff5fd2'; g.beginPath(); g.arc(x0 + p.x / st.range * w, y0 + h - Math.min(p.h * k, 110) / 100 * h, 3.5, 0, Math.PI * 2); g.fill(); });
    // trace: filled envelope + bright line
    const pt = (i) => [x0 + i / (N - 1) * w, y0 + h - Math.min(sig[i], 105) / 100 * h];
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    const fill = g.createLinearGradient(0, y0, 0, y0 + h); fill.addColorStop(0, 'rgba(255,232,77,.55)'); fill.addColorStop(1, 'rgba(255,232,77,.06)');
    g.beginPath(); g.moveTo(x0, y0 + h); for (let i = 0; i < N; i++) { const [px, py] = pt(i); g.lineTo(px, py); } g.lineTo(x0 + w, y0 + h); g.closePath(); g.fillStyle = fill; g.fill();
    g.strokeStyle = '#ffe84d'; g.lineWidth = 1.6; g.shadowColor = 'rgba(255,232,77,.6)'; g.shadowBlur = 6; g.beginPath(); for (let i = 0; i < N; i++) { const [px, py] = pt(i); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.shadowBlur = 0;
    g.restore();
    // gate A
    const gx = Math.max(x0, Math.min(x0 + w - 14, x0 + st.gs / st.range * w)), gw = Math.max(0, Math.min(x0 + w - gx, st.gw / st.range * w)), gy = y0 + h - Math.min(100, st.gl) / 100 * h;
    g.strokeStyle = '#ff4d4d'; g.lineWidth = 3; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + gw, gy); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(gx, gy - 5); g.lineTo(gx, gy + 5); g.moveTo(gx + gw, gy - 5); g.lineTo(gx + gw, gy + 5); g.stroke();
    g.fillStyle = '#ff4d4d'; g.fillRect(gx, gy - 17, 14, 13); font(800, 10); g.fillStyle = '#fff'; g.fillText('A', gx + 3.5, gy - 7);
    if (e) { const px = x0 + e.x / st.range * w, py = y0 + h - Math.min(e.h, 105) / 100 * h; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(px, py - 4); g.lineTo(px - 5, py - 12); g.lineTo(px + 5, py - 12); g.closePath(); g.fill(); }
    // messages inside the A-scan
    font(600, 11); g.fillStyle = '#9fc4e0';
    if (r) { g.fillText(r.leg === 2 ? L2('Leg 2 (after one skip): depth = 2T − D', 'Jambe 2 (après un bond) : prof. = 2T − D') : L2('Leg 1 (direct)', 'Jambe 1 (directe)'), x0 + 8, y0 + 15); if (performance.now() - st.beepT > 700) { st.beepT = performance.now(); A.sound('beep'); } }
    else if (!msg) g.fillText(L2('Gate A: no signal', 'Porte A : pas de signal'), x0 + 8, y0 + 15);
    if (msg) { font(800, 15); const tw = g.measureText(msg).width; g.fillStyle = 'rgba(255,170,60,.16)'; g.fillRect(x0 + w / 2 - tw / 2 - 12, y0 + h / 2 - 20, tw + 24, 30); g.fillStyle = '#ffb347'; g.fillText(msg, x0 + w / 2 - tw / 2, y0 + h / 2); }
    // parameter column
    const tile = (y, hh, lab, val, big) => { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(PX, y, 116, hh); g.fillStyle = '#2f7fd0'; g.fillRect(PX, y, 2, hh); font(600, 10); g.fillStyle = '#8fb3cf'; g.fillText(lab, PX + 8, y + 13); font(700, big ? 24 : 14, true); g.fillStyle = '#ffffff'; g.fillText(val, PX + 8, y + (big ? 38 : 29)); };
    tile(y0, 46, L2('GAIN (dB)', 'GAIN (dB)'), st.gain.toFixed(1), true);
    tile(y0 + 52, 36, L2('RANGE (mm)', 'GAMME (mm)'), String(st.range));
    tile(y0 + 94, 36, L2('VELOCITY (m/s)', 'VITESSE (m/s)'), String(st.vel));
    tile(y0 + 136, 36, L2('ZERO (µs)', 'ZÉRO (µs)'), st.zero.toFixed(2));
    tile(y0 + 178, 36, L2('ANGLE · ½ SKIP', 'ANGLE · ½ BOND'), `${st.angle}° · ${(T * Math.tan((st.angle || 60) * D2R)).toFixed(0)}`);
    tile(y0 + 220, 36, st.dacGain != null ? L2('REF (dB) · Y', 'RÉF (dB) · Y') : L2('REF · Y (mm)', 'RÉF · Y (mm)'), `${st.dacGain != null ? st.dacGain.toFixed(1) : '—'} · ${c ? c.w.toFixed(0) : '—'}`);
    // soft keys
    const keys = [L2('GAIN', 'GAIN'), L2('RANGE', 'GAMME'), L2('GATE', 'PORTE'), 'DAC'];
    keys.forEach((k, i) => { const kx = 8 + i * ((W - 16) / 4), kw = (W - 16) / 4 - 6; g.fillStyle = '#132535'; g.fillRect(kx, H - 26, kw, 22); g.fillStyle = '#2f7fd0'; g.fillRect(kx, H - 26, kw, 2); font(700, 11); g.fillStyle = '#e3f1ff'; g.textAlign = 'center'; g.fillText(`F${i + 1}  ${k}`, kx + kw / 2, H - 11); g.textAlign = 'left'; });
    st.tex.needsUpdate = true;
  }}());
