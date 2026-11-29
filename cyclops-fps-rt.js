/* CYCLOPS first-person simulator — RT mission: controlled, educational radiography of a butt weld.
   Strictly a simulation: no real exposure parameters are given (the console only offers lines of a fictional
   technique sheet) and the scenario trains radiation-safety habits: dosimeter, barriers, warning lamp,
   area search, closed interlocked door, survey meter before re-entry. Then film placement (film behind the
   weld, IQI and markers on the source side), processing, and interpretation on the film viewer with a
   densitometer. */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  const DEF = {
    crack: { type: 'crack', label: ['Crack (fine, irregular dark line)', 'Fissure (ligne sombre fine et irrégulière)'], decision: 'reject' },
    lof: { type: 'lof', label: ['Lack of side-wall fusion (straight dark line along a fusion line)', 'Manque de fusion latéral (ligne sombre droite le long d’une ligne de fusion)'], decision: 'reject' },
    ip: { type: 'ip', label: ['Incomplete root penetration (straight dark line at the centre)', 'Manque de pénétration (ligne sombre droite au centre)'], decision: 'reject' },
    slag: { type: 'slag', label: ['Slag inclusion (irregular dark shape)', 'Inclusion de laitier (forme sombre irrégulière)'], decision: 'record' },
    pore: { type: 'pore', label: ['Porosity (round dark spots)', 'Porosités (taches rondes sombres)'], decision: 'accept' }
  };
  function scenario(opt) {
    const keys = Object.keys(DEF); const kinds = opt === 'none' ? [] : opt && DEF[opt] ? [opt] : keys.sort(() => Math.random() - 0.5).slice(0, 2);
    const out = []; let x = 30 + Math.random() * 30;
    for (const k of kinds) { const len = k === 'pore' ? 10 : 12 + Math.round(Math.random() * 25); out.push({ k, x0: Math.round(x), x1: Math.round(x + len), len, ...DEF[k], y: k === 'lof' ? (Math.random() < 0.5 ? -5 : 5) : k === 'slag' ? (Math.random() - 0.5) * 4 : 0, seed: Math.random() }); x += len + 25 + Math.random() * 40; }
    return out;
  }
  window.CYFPS.mission({
    id: 'rt', group: 'CND', dept: 'RT', aiMethod: 'RT', icon: '☢',
    title: ['RT — radiographic testing (controlled simulation)', 'RT — radiographie (simulation contrôlée)'],
    desc: ['Radiation-safety checks, film and IQI placement, simulated exposure from the console, survey, processing and film interpretation with a densitometer.', 'Contrôles de radioprotection, placement du film et de l’IQI, exposition simulée depuis le pupitre, contrôle radiamétrique, développement et interprétation du film au densitomètre.'],
    brief: ['Radiography of a 12 mm butt weld in the shielded bunker. This is an educational simulation: it trains the safety routine and the film work. No real exposure settings are given or needed.', 'Radiographie d’une soudure bout à bout de 12 mm dans le bunker blindé. Simulation pédagogique : elle entraîne la routine de sécurité et le travail sur film. Aucun réglage réel d’exposition n’est donné ni nécessaire.'],
    procedure: ['CYCLOPS exercise RT-EX-01 (fictional technique sheet TS-01; real work only by qualified, authorised personnel under the radiation protection rules and the approved procedure, e.g. ISO 17636-1 / ASME V Art. 2)', 'Exercice CYCLOPS RT-EX-01 (fiche technique fictive TS-01 ; travail réel uniquement par personnel qualifié et autorisé selon la radioprotection et la procédure approuvée, ex. ISO 17636-1 / ASME V art. 2)'],
    spawn: [10.2, -4.5, Math.PI],
    options: [{ id: 'def', t: ['Training indications', 'Indications de formation'], v: [['random', ['Random (2)', 'Aléatoire (2)']], ['crack', ['Crack', 'Fissure']], ['lof', ['Lack of fusion', 'Manque de fusion']], ['ip', ['Incomplete penetration', 'Manque de pénétration']], ['slag', ['Slag', 'Laitier']], ['pore', ['Porosity', 'Porosités']], ['none', ['No defect', 'Aucun défaut']]] }],
    safety: [
      { id: 'dosi', t: ['Wear the personal dosimeter', 'Porter le dosimètre individuel'] }, { id: 'barrier', t: ['Set up the barriers at the exclusion-zone limits', 'Installer les barrières aux limites de la zone d’exclusion'] },
      { id: 'clear', t: ['Search the bunker: nobody inside', 'Fouiller le bunker : personne à l’intérieur'] }, { id: 'door', t: ['Close the interlocked door', 'Fermer la porte à verrouillage'] },
      { id: 'lamp', t: ['Warning lamp on before exposure', 'Lampe d’avertissement allumée avant l’exposition'] }, { id: 'survey', t: ['Survey meter check at the door before re-entering', 'Contrôle au radiamètre à la porte avant de rentrer'], why: ['Only a survey meter proves the radiation has stopped.', 'Seul un radiamètre prouve que le rayonnement s’est arrêté.'] }
    ],
    objectives: [
      { id: 'sheet', t: ['Read the job sheet and technique sheet TS-01', 'Lire la fiche de travail et la fiche technique TS-01'], hint: ['On the console table (E on the console, then “Job sheet”).', 'Sur la table du pupitre (E sur le pupitre, puis « Fiche »).'] },
      { id: 'cassette', t: ['Take a film cassette and place it behind the weld', 'Prendre une cassette et la placer derrière la soudure'], hint: ['Cassettes are on the film-viewing table, north of the bunker. The film goes on the side away from the tube.', 'Les cassettes sont sur la table de lecture, au nord du bunker. Le film se place du côté opposé au tube.'] },
      { id: 'iqi', t: ['Place the wire IQI on the source side', 'Placer l’IQI à fils côté source'], hint: ['IQI on the side facing the tube, across the weld.', 'IQI du côté du tube, en travers de la soudure.'] },
      { id: 'markers', t: ['Place the lead location markers', 'Placer les repères de localisation au plomb'], hint: ['Markers on the source side, so the film shows positions.', 'Repères côté source, pour que le film montre les positions.'] },
      { id: 'align', t: ['Align the tube on the weld', 'Aligner le tube sur la soudure'], hint: ['E on the tube head.', 'E sur la tête du tube.'] },
      { id: 'setup', t: ['Select the arrangement and the technique line at the console', 'Choisir la disposition et la ligne de la fiche technique au pupitre'], hint: ['Plate: single wall, single image. Line A of TS-01 matches a 12 mm plate.', 'Tôle : simple paroi, simple image. La ligne A de TS-01 correspond à une tôle de 12 mm.'] },
      { id: 'expose', t: ['Run the simulated exposure from the console', 'Lancer l’exposition simulée depuis le pupitre'], hint: ['Only after every safety check is done.', 'Seulement après toutes les vérifications de sécurité.'] },
      { id: 'retrieve', t: ['Survey, then retrieve the cassette', 'Contrôler au radiamètre, puis récupérer la cassette'], hint: ['Survey meter in hand, left click at the door, then go in.', 'Radiamètre en main, clic gauche à la porte, puis entrez.'] },
      { id: 'process', t: ['Process the film', 'Développer le film'], hint: ['E on the processor with the cassette in hand.', 'E sur la développeuse, cassette en main.'] },
      { id: 'view', t: ['Examine the film on the viewer: density, IQI, indications', 'Examiner le film au négatoscope : densité, IQI, indications'], hint: ['E on the viewer with the film in hand.', 'E sur le négatoscope, film en main.'] }
    ],
    findingTypes: [['crack', ['Crack', 'Fissure']], ['lof', ['Lack of fusion', 'Manque de fusion']], ['ip', ['Incomplete penetration', 'Manque de pénétration']], ['slag', ['Slag inclusion', 'Inclusion de laitier']], ['pore', ['Porosity', 'Porosités']], ['artefact', ['Film artefact', 'Artefact de film']]],
    decisions: [['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['record', ['Record (evaluate per the job sheet)', 'À enregistrer (évaluer selon la fiche)']], ['reject', ['Reject (repair)', 'Rejet (réparation)']]],
    conclusions: [['acc', ['Weld acceptable', 'Soudure acceptable']], ['rej', ['Repair required', 'Réparation requise']], ['redo', ['Radiograph not acceptable: repeat', 'Radiogramme non acceptable : à refaire']]],
    setup(A, opts) {
      const TH = A.THREE, W = A.W.rt, L2 = A.L;
      const st = this.st = { defs: scenario(opts.def), door: true, lamp: false, barriers: 0, worker: true, exposed: false, exposing: false, slots: {}, arr: null, line: null, iqiSide: null, cassSide: null, markers: false, aligned: false, surveyed: false, film: null, dens: [], wires: null };
      // door: starts open
      const door = W.door; const ds = W.doorSolid; const setDoor = (c) => { door.position.set(c ? 14.3 : 13.86, 1.15, c ? -10.6 : -12.5); ds.y1 = c ? 2.3 : -1; }; setDoor(false); st.door = false;
      A.restore(() => { setDoor(true); W.lamp.material.emissive.setHex(0x000000); });
      A.target({ id: 'door', name: ['Bunker door (interlocked)', 'Porte du bunker (verrouillée)'], obj: door, act: { label: () => (st.door ? L2('Open the door', 'Ouvrir la porte') : L2('Close the door', 'Fermer la porte')), fn: (A2) => {
        if (st.exposing) { abort(A2, L2('Door opened during the exposure: the interlock stopped it.', 'Porte ouverte pendant l’exposition : le verrouillage l’a arrêtée.')); }
        st.door = !st.door; setDoor(st.door); A2.sound('place');
        if (st.door) { if (W.inside(A2.player)) A2.toast(L2('You closed yourself inside the bunker!', 'Vous vous êtes enfermé dans le bunker !'), 'bad'); else A2.safe('door'); } } } });
      // a worker inside the bunker at the start
      const wk = A.group(26, 0, -10); A.cyl(0.2, 0.22, 1.0, A.mat('worker', { color: 0x2c5aa0 }), 0, 1.0, 0, wk); A.sph(0.13, A.mat('skin'), 0, 1.65, 0, wk); A.cyl(0.13, 0.12, 0.12, A.mat('yellow'), 0, 1.78, 0, wk); A.box(0.36, 0.5, 0.2, A.mat('worker'), 0, 0.25, 0, wk); A.add(wk);
      A.target({ id: 'worker', name: ['A worker (cleaning the bunker)', 'Un ouvrier (nettoie le bunker)'], obj: wk, act: { label: () => L2('Ask him to leave the controlled area', 'Lui demander de quitter la zone contrôlée'), fn: (A2) => { st.worker = false; wk.visible = false; A2.refreshPicks(); A2.toast(L2('“OK, I’m leaving.” The worker leaves the bunker.', '« D’accord, je sors. » L’ouvrier quitte le bunker.'), 'good'); } } });
      const cp = A.label(L2('AREA SEARCH\ncheck point', 'FOUILLE\npoint de contrôle'), 0.6, 0.3, { bg: '#ffd400', size: 60 }); cp.position.set(29.35, 1.5, -15); cp.rotation.y = -Math.PI / 2; A.add(cp);
      A.target({ id: 'check', name: ['Area-search check point', 'Point de contrôle de fouille'], obj: cp, act: { label: () => L2('Confirm the bunker is empty', 'Confirmer que le bunker est vide'), fn: (A2) => { if (st.worker) { A2.mistake('safety', L2('Search confirmed while someone was still inside.', 'Fouille validée alors que quelqu’un était encore dedans.'), L2('Look everywhere before confirming: a person inside would be exposed.', 'Regardez partout avant de valider : une personne à l’intérieur serait exposée.')); return; } A2.safe('clear'); } } });
      // dosimeter on the RT PPE rack
      A.target({ id: 'dosirack', name: ['RT PPE and dosimeters', 'EPI RT et dosimètres'], obj: W.ppe, act: { label: () => (A.isSafe('dosi') ? L2('Dosimeter worn', 'Dosimètre porté') : L2('Clip on your personal dosimeter', 'Agrafer votre dosimètre individuel')), fn: (A2) => { A2.safe('dosi'); A2.setGloves(true); } } });
      // barriers
      const spots = W.barrierSpots.map(([x, z], i) => { const m = A.box(0.8, 0.01, 0.8, A.mat('spot', { color: 0xffd400, transparent: true, opacity: 0.5 }), x, 0.006, z); A.add(m); return A.target({ id: 'spot' + i, name: ['Barrier position (zone limit)', 'Position de barrière (limite de zone)'], obj: m, slot: [x, 0, z], accepts: (it) => /^bar/.test(it.id), onPlace: (A2) => { st.barriers++; if (st.barriers >= 2) A2.safe('barrier'); } }); });
      void spots;
      [0, 1].forEach((i) => { const g = A.group(); A.cyl(0.03, 0.03, 1.0, A.mat('bpost', { color: 0xffd400 }), 0, 0.5, 0, g); A.cyl(0.18, 0.2, 0.05, A.mat('black'), 0, 0.025, 0, g); const s = A.label('☢ ' + L2('NO ENTRY', 'ENTRÉE INTERDITE'), 0.4, 0.2, { bg: '#ffd400', size: 70 }); s.position.set(0, 0.85, 0.035); g.add(s); A.item({ id: 'bar' + i, name: ['Radiation barrier', 'Barrière de radioprotection'], obj: g, at: [9.6, 0, -9 - i * 0.6], grip: { p: [0, -0.5, -0.1], r: [0, 0, 0] }, info: ['Marks the exclusion-zone limit given by the radiation-protection plan.', 'Marque la limite de la zone d’exclusion du plan de radioprotection.'] }); });
      // specimen on the stand, vertical, facing the tube (tube at z −13.2, stand at z −15)
      const sp = A.group(24, W.stand.h, -14.8); A.box(0.4, 0.2, 0.012, A.mat('plt2', { color: 0x80878e, metalness: 0.7 }), 0, 0.1, 0, sp); A.box(0.4, 0.016, 0.016, A.mat('weld'), 0, 0.1, 0, sp); A.add(sp);
      A.target({ id: 'spec', name: ['Weld specimen (12 mm)', 'Éprouvette soudée (12 mm)'], obj: sp });
      const slot = (id, name, z, acc, onPlace) => { const m = A.box(0.36, 0.002, 0.05, A.mat('slot' + id, { color: 0x3d7bd5, transparent: true, opacity: 0.45 }), 24, W.stand.h + 0.001, z); A.add(m); return A.target({ id, name, obj: m, slot: [24, W.stand.h + 0.0025, z], slotRot: 0, accepts: acc, onPlace, multi: true }); };
      slot('slotFilm', ['Behind the weld (side away from the tube)', 'Derrière la soudure (côté opposé au tube)'], -14.88, (it) => /^(cass|iqi|mark)/.test(it.id), (A2, it) => onSlot(A2, it, 'film'));
      slot('slotSrc', ['In front of the weld (tube side)', 'Devant la soudure (côté tube)'], -14.7, (it) => /^(cass|iqi|mark)/.test(it.id), (A2, it) => onSlot(A2, it, 'source'));
      function onSlot(A2, it, side) {
        if (it.id === 'cass') { st.cassSide = side; if (side === 'film') A2.done('cassette'); else A2.mistake('technique', L2('Film placed on the tube side.', 'Film placé côté tube.'), L2('The film must be behind the object to record the shadow image.', 'Le film doit être derrière l’objet pour enregistrer l’image.'), 'cassside'); }
        if (it.id === 'iqi') { st.iqiSide = side; if (side === 'source') A2.done('iqi'); else A2.mistake('technique', L2('IQI on the film side.', 'IQI côté film.'), L2('The IQI goes on the source side unless the procedure allows film side (then marked F).', 'L’IQI se place côté source sauf si la procédure permet le côté film (alors marqué F).'), 'iqiside'); }
        if (it.id === 'mark') { st.markers = true; A2.done('markers'); }
      }
      st.onTakeCass = () => {};
      // items on the film table and console
      const vt = W.viewTable; const top = vt.h;
      const cass = A.group(); A.box(0.36, 0.006, 0.12, A.mat('cass', { color: 0x222222 }), 0, 0.003, 0, cass);
      const cl = A.label('FILM', 0.08, 0.03, { size: 140, bg: '#222', fg: '#ffd400' }); cl.rotation.x = -Math.PI / 2; cl.position.y = 0.0065; cass.add(cl);
      st.cass = A.item({ id: 'cass', name: ['Film cassette (loaded, with lead screens)', 'Cassette de film (chargée, avec écrans plomb)'], obj: cass, at: [vt.x - 0.6, top, vt.z], grip: { p: [0, -0.02, -0.08], r: [0.3, 0, 0] }, onPick: (A2) => { if (st.exposed && !st.retrieved) { st.retrieved = true; A2.done('retrieve'); } } });
      const iqi = A.group(); A.box(0.05, 0.002, 0.03, A.mat('iqi', { color: 0xdddddd, transparent: true, opacity: 0.7 }), 0, 0.001, 0, iqi); for (let i = 0; i < 7; i++) A.box(0.0006 + i * 0.0002, 0.0012, 0.028, A.mat('steel'), -0.02 + i * 0.006, 0.0025, 0, iqi);
      A.item({ id: 'iqi', name: ['Wire IQI (W10–W16)', 'IQI à fils (W10–W16)'], obj: iqi, at: [vt.x - 0.2, top, vt.z + 0.1], info: ['Image quality indicator: the thinnest wire visible on the film shows the sensitivity.', 'Indicateur de qualité d’image : le fil le plus fin visible sur le film montre la sensibilité.'] });
      const mk = A.group(); A.box(0.1, 0.006, 0.03, A.mat('lead'), 0, 0.003, 0, mk); ['0', '1', '2', '3'].forEach((n, i) => { const l = A.label(n, 0.02, 0.02, { size: 300, bg: '#555', fg: '#fff' }); l.rotation.x = -Math.PI / 2; l.position.set(-0.03 + i * 0.02, 0.0065, 0); mk.add(l); });
      A.item({ id: 'mark', name: ['Lead location markers 0–3', 'Repères de localisation plomb 0–3'], obj: mk, at: [vt.x, top, vt.z + 0.1] });
      const sv = A.group(); A.box(0.09, 0.07, 0.18, A.mat('survey', { color: 0xf2b705 }), 0, 0.035, 0, sv); A.box(0.06, 0.03, 0.002, A.mat('screen'), 0, 0.05, 0.091, sv); A.cyl(0.02, 0.02, 0.08, A.mat('black'), 0, 0.035, 0.13, sv).rotation.x = Math.PI / 2;
      st.survey = A.item({ id: 'survey', name: ['Survey meter', 'Radiamètre'], obj: sv, at: [W.console.x, W.console.h, W.console.z + 0.35], grip: { p: [0, -0.03, -0.06], r: [0.2, 0, 0] }, info: ['Measures the dose rate. Check it works on its check source before use (simulated).', 'Mesure le débit de dose. Vérifiez-le sur sa source de contrôle avant usage (simulé).'],
        usePrompt: () => A.L('measure the dose rate', 'mesurer le débit de dose'),
        use: (A2, f, phase) => { if (phase !== 'down') return; const near = Math.hypot(A2.player.x - 14, A2.player.z + 10.6) < 3; const v = st.exposing ? (near ? '— HIGH —' : '↑') : '0.1'; A2.showReading(st.exposing ? v : `${v} µSv/h`, st.exposing ? L2('radiation present — stay out', 'rayonnement présent — restez dehors') : L2('background level (simulated)', 'niveau de fond (simulé)'), L2('Survey meter', 'Radiamètre')); A2.sound('beep'); if (!st.exposing && st.exposed && near) { st.surveyed = true; A2.safe('survey'); } } });
      // tube head alignment
      A.target({ id: 'tube', name: ['X-ray tube head (simulated)', 'Tête de tube RX (simulée)'], obj: W.tube, act: { label: () => (st.aligned ? L2('Tube aligned', 'Tube aligné') : L2('Align the beam on the weld centre', 'Aligner le faisceau sur le centre de la soudure')), fn: (A2) => { st.aligned = true; A2.done('align'); A2.toast(L2('Beam centred on the weld, perpendicular to the plate.', 'Faisceau centré sur la soudure, perpendiculaire à la tôle.'), 'good'); } } });
      // console
      A.target({ id: 'console', name: ['Control console (simulated)', 'Pupitre de commande (simulé)'], obj: W.consoleBox, act: { label: () => L2('Use the console', 'Utiliser le pupitre'), fn: (A2) => consolePanel(A2) } });
      // processor and viewer
      A.target({ id: 'proc', name: ['Film processor', 'Développeuse'], obj: W.processor, act: { label: () => (A.holding('cass') ? L2('Process the film', 'Développer le film') : L2('Film processor (bring the cassette)', 'Développeuse (apportez la cassette)')), when: () => true, fn: (A2) => {
        if (!A2.holding('cass')) return; if (!st.exposed) { A2.toast(L2('This film has not been exposed yet.', 'Ce film n’a pas encore été exposé.')); return; }
        const it = A2.itemById('cass'); const hand = it.hand; A2.remove(it.obj); window.CYFPS._.S.hands[hand] = null; window.CYFPS._.S.items.delete('cass');
        A2.timer('proc', L2('processing', 'développement'), 6, (A3) => { const fg = A3.group(); A3.box(0.36, 0.002, 0.12, A3.mat('filmm', { color: 0x1a1a1a, transparent: true, opacity: 0.85 }), 0, 0.001, 0, fg); A3.item({ id: 'film', name: ['Processed radiograph', 'Radiogramme développé'], obj: fg, at: [W.viewTable.x + 0.6, W.viewTable.h, W.viewTable.z] }); A3.done('process'); A3.toast(L2('The film is ready on the viewing table.', 'Le film est prêt sur la table de lecture.'), 'good'); });
        A2.hud(); A2.refreshPicks(); } } });
      A.target({ id: 'viewer', name: ['Film viewer (illuminator)', 'Négatoscope'], obj: W.viewer, act: { label: () => (A.holding('film') ? L2('Examine the film', 'Examiner le film') : L2('Film viewer (bring the film)', 'Négatoscope (apportez le film)')), fn: (A2) => { if (A2.holding('film')) viewer(A2); } } });
      // entering the bunker after an exposure without a survey
      A.frame((A2) => { if (st.exposed && !st.exposing && !st.surveyed && W.inside(A2.player)) A2.mistake('safety', L2('Entered the bunker after the exposure without a survey.', 'Entrée dans le bunker après l’exposition sans contrôle radiamétrique.'), L2('Always prove with the survey meter that the beam is off before entering.', 'Prouvez toujours au radiamètre que le faisceau est coupé avant d’entrer.'), 'nosurvey'); if (st.exposing && W.inside(A2.player)) abort(A2, L2('Someone inside during the exposure!', 'Quelqu’un à l’intérieur pendant l’exposition !')); });
      st.flash = 0; A.frame((A2, dt) => { if (!st.lamp) { W.lamp.material.emissive.setHex(0); return; } st.flash += dt; W.lamp.material.emissive.setHex(!st.exposing || Math.floor(st.flash * 3) % 2 ? 0xff5500 : 0x331100); });
      const self = this;
      function consolePanel(A2) {
        const lines = [['A', L2('Line A — plate 12 mm, SWSI, fine-grain film', 'Ligne A — tôle 12 mm, SPSI, film grain fin')], ['B', L2('Line B — pipe Ø 114, DWDI elliptical', 'Ligne B — tube Ø 114, DPDI elliptique')], ['C', L2('Line C — plate 25 mm, SWSI', 'Ligne C — tôle 25 mm, SPSI')]];
        A2.panel(`<h2>☢ ${L2('Control console (simulated)', 'Pupitre de commande (simulé)')}</h2>
<p class="note">${L2('Educational simulation: the technique-sheet lines are fictional and give no real exposure values.', 'Simulation pédagogique : les lignes de la fiche technique sont fictives et ne donnent aucune valeur réelle.')}</p>
<div class="row"><button type="button" data-sheet>📄 ${L2('Job sheet and TS-01', 'Fiche et TS-01')}</button><button type="button" data-lamp>${st.lamp ? '🟠' : '⚫'} ${L2('Warning lamp', 'Lampe d’avertissement')}</button></div>
<div class="cyfps-grid" style="margin-top:10px"><label>${L2('Arrangement', 'Disposition')}<select data-arr><option value="">—</option><option value="swsi" ${st.arr === 'swsi' ? 'selected' : ''}>${L2('Single wall, single image (SWSI)', 'Simple paroi, simple image (SPSI)')}</option><option value="dwsi" ${st.arr === 'dwsi' ? 'selected' : ''}>${L2('Double wall, single image (DWSI)', 'Double paroi, simple image (DPSI)')}</option><option value="dwdi" ${st.arr === 'dwdi' ? 'selected' : ''}>${L2('Double wall, double image (DWDI)', 'Double paroi, double image (DPDI)')}</option></select></label>
<label>${L2('Technique sheet line', 'Ligne de la fiche technique')}<select data-line><option value="">—</option>${lines.map(([k, t]) => `<option value="${k}" ${st.line === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
<h3>${L2('Interlock and safety status', 'État des verrouillages et de la sécurité')}</h3><ul data-st class="cyfps-list"></ul>
<div class="row"><button type="button" class="go" data-exp>▶ ${L2('Start the simulated exposure', 'Lancer l’exposition simulée')}</button><button type="button" data-close>${L2('Close', 'Fermer')}</button></div><p class="note" data-msg></p>`, (card) => {
          const stat = () => { const S = [[A2.isSafe('dosi'), L2('Dosimeter worn', 'Dosimètre porté')], [st.barriers >= 2, L2('Barriers in place', 'Barrières en place')], [A2.isSafe('clear'), L2('Bunker searched and empty', 'Bunker fouillé et vide')], [st.door, L2('Door closed (interlock)', 'Porte fermée (verrouillage)')], [st.lamp, L2('Warning lamp on', 'Lampe allumée')], [!W.inside(A2.player), L2('Operator outside the bunker', 'Opérateur hors du bunker')], [st.cassSide === 'film', L2('Film in place', 'Film en place')]]; card.querySelector('[data-st]').innerHTML = S.map(([ok, t]) => `<li class="${ok ? 'ok' : 'ko'}">${ok ? '✔' : '✘'} ${A2.esc(t)}</li>`).join(''); return S.every((x) => x[0]); };
          stat();
          card.querySelector('[data-sheet]').addEventListener('click', () => { A2.done('sheet'); A2.doc(['Job sheet RT-EX-01 and technique sheet TS-01 (fictional)', 'Fiche RT-EX-01 et fiche technique TS-01 (fictive)'], sheetRT(A2)); });
          card.querySelector('[data-lamp]').addEventListener('click', (e) => { st.lamp = !st.lamp; e.target.textContent = (st.lamp ? '🟠 ' : '⚫ ') + L2('Warning lamp', 'Lampe d’avertissement'); if (st.lamp) A2.safe('lamp'); stat(); A2.sound('click'); });
          card.querySelector('[data-arr]').addEventListener('change', (e) => { st.arr = e.target.value; setupCheck(A2); });
          card.querySelector('[data-line]').addEventListener('change', (e) => { st.line = e.target.value; setupCheck(A2); });
          card.querySelector('[data-exp]').addEventListener('click', () => {
            const msg = card.querySelector('[data-msg]');
            if (!st.arr || !st.line) { msg.textContent = L2('Choose the arrangement and the technique line.', 'Choisissez la disposition et la ligne de la fiche.'); return; }
            if (!stat()) { A2.mistake('safety', L2('Exposure attempted before all safety checks were done.', 'Exposition tentée avant toutes les vérifications de sécurité.'), L2('The console refuses: every check must be green before any exposure.', 'Le pupitre refuse : chaque vérification doit être verte avant toute exposition.'), 'expearly'); msg.textContent = L2('Refused by the interlocks: complete the red items.', 'Refusé par les verrouillages : complétez les points rouges.'); return; }
            if (!st.aligned || !st.markers || st.iqiSide == null) A2.toast(L2('Warning: tube not aligned, markers or IQI missing — the radiograph may be unusable.', 'Attention : tube non aligné, repères ou IQI manquants — le radiogramme peut être inutilisable.'), 'bad');
            A2.closePanel(); st.exposing = true; A2.sound('alarm');
            A2.timer('exp', L2('exposure (simulated)', 'exposition (simulée)'), 12, (A3) => { st.exposing = false; st.exposed = true; A3.done('expose'); A3.toast(L2('Exposure finished. Survey at the door before going in.', 'Exposition terminée. Contrôle radiamétrique à la porte avant d’entrer.'), 'good'); });
            const al = setInterval(() => { if (!st.exposing) clearInterval(al); else A2.sound('alarm'); }, 1500);
          });
        });
      }
      function setupCheck(A2) { if (st.arr && st.line) { A2.done('setup'); if (st.arr !== 'swsi') A2.mistake('technique', L2('Wrong arrangement for a plate.', 'Mauvaise disposition pour une tôle.'), L2('A plate is radiographed single wall, single image; double-wall techniques are for pipes.', 'Une tôle se radiographie en simple paroi, simple image ; les techniques double paroi sont pour les tubes.'), 'arr'); if (st.line !== 'A') A2.mistake('technique', L2('Technique line not matching the part.', 'Ligne technique ne correspondant pas à la pièce.'), L2('Line A is the one written for a 12 mm plate.', 'La ligne A est celle écrite pour une tôle de 12 mm.'), 'line'); } }
      function abort(A2, why) { st.exposing = false; A2.clearTimer('exp'); A2.mistake('safety', why, L2('In real work this is a radiation incident to report.', 'En situation réelle, c’est un incident radiologique à déclarer.'), 'abort' + why.length); }
      void self; void TH;
    },
    /* film viewer */
    viewerOpen: null,
    truth() { const st = this.st; if (!st) return []; return st.defs.map((d) => ({ label: [`${d.label[0]} at ${d.x0}–${d.x1} mm`, `${d.label[1]} à ${d.x0}–${d.x1} mm`], type: d.type, x0: d.x0, x1: d.x1, value: d.k === 'pore' ? null : d.len, tol: 8, unit: 'mm', decision: d.decision, decisionWhy: ['Exercise rule of the job sheet.', 'Règle d’exercice de la fiche.'] })); },
    match(A, f, t) { return f.extra && f.extra.x >= t.x0 - 8 && f.extra.x <= t.x1 + 8; },
    conclusion() { const st = this.st; if (!this.quality()) return 'redo'; return st.defs.some((d) => d.decision === 'reject') ? 'rej' : 'acc'; },
    quality() { const st = this.st; return st.cassSide === 'film' && st.arr === 'swsi' && st.line === 'A' && st.aligned && st.iqiSide === 'source' && st.markers; },
    aiContext() { const st = this.st; return `RT simulation. Arrangement ${st.arr}, technique line ${st.line}, cassette ${st.cassSide}, IQI ${st.iqiSide}, markers ${st.markers}, aligned ${st.aligned}. Safety: barriers ${st.barriers}, lamp ${st.lamp}, door ${st.door}, worker inside ${st.worker}. Densities read: ${st.dens.join(', ')}. IQI wire read: ${st.wires}.`; },
    assess(A) {
      const st = this.st, L2 = A.L;
      A.check('technique', this.quality(), L2('Radiograph set up correctly (film behind, IQI and markers on the source side, SWSI, line A, aligned)', 'Radiographie bien préparée (film derrière, IQI et repères côté source, SPSI, ligne A, alignée)'), L2('Each wrong set-up choice degrades or invalidates the image.', 'Chaque mauvais choix dégrade ou invalide l’image.'), 3);
      A.check('interpretation', st.dens.length > 0 && st.dens.every((d) => d >= 2 && d <= 4), L2('Density measured in the weld and within 2.0–4.0', 'Densité mesurée dans la soudure et entre 2,0 et 4,0'), L2('A film outside the density range cannot be interpreted.', 'Un film hors de la plage de densité ne peut pas être interprété.'), 2);
      A.check('interpretation', st.wires != null && st.wires === st.wiresTrue, L2('IQI sensitivity read correctly', 'Sensibilité IQI lue correctement'), L2('Count the thinnest wire that is clearly visible over the weld.', 'Comptez le fil le plus fin nettement visible sur la soudure.'), 2);
      A.check('safety', !st.worker, L2('Nobody left in the bunker', 'Personne laissé dans le bunker'), '', 2);
    },
    cleanup(A) { if (this.st) this.st.exposing = false; }
  });

  // Film image: 300 mm of weld across 900 px; densities and indications simulated.
  function viewer(A) {
    const m = window.CYFPS._.S.mission; const st = m.st; const L2 = A.L;
    const good = m.quality(); const blur = st.arr !== 'swsi' || !st.aligned ? 3 : st.line !== 'A' ? 1.5 : 0;
    const dBase = st.line === 'C' ? 4.6 : st.line === 'B' ? 1.4 : 2.9;
    const dens = (x, y) => { let d = dBase - (Math.abs(y) < 8 ? 0.45 * Math.cos(Math.PI * y / 16) : 0); for (const df of st.defs) if (x >= df.x0 && x <= df.x1) { const dy = Math.abs(y - df.y); if (df.k === 'pore') { /* spots */ } else if (dy < 1.2) d += df.k === 'slag' ? 0.35 : 0.5; } return d; };
    st.wiresTrue = good ? 13 : blur > 2 ? 10 : 11;
    A.panel(`<h2>🎞 ${L2('Film viewer', 'Négatoscope')}</h2>
<p class="note">${L2('Simulated radiograph. Click to measure density (densitometer) or to mark an indication. x = distance from marker 0 along the weld.', 'Radiogramme simulé. Cliquez pour mesurer la densité (densitomètre) ou marquer une indication. x = distance depuis le repère 0 le long de la soudure.')}</p>
<div class="row"><label><input type="radio" name="vm" value="d" checked> ${L2('Densitometer', 'Densitomètre')}</label><label><input type="radio" name="vm" value="m"> ${L2('Mark an indication', 'Marquer une indication')}</label>
<label>${L2('Thinnest IQI wire visible', 'Fil IQI le plus fin visible')} <select data-w><option value="">—</option>${[10, 11, 12, 13, 14, 15, 16].map((w) => `<option value="${w}">W${w}</option>`).join('')}</select></label></div>
<canvas data-film width="900" height="300" style="width:100%;border-radius:6px;background:#000;cursor:crosshair"></canvas><p data-out class="note"></p>
<div class="row"><button type="button" class="go" data-close>✔ ${L2('Done', 'Terminé')}</button></div>`, (card) => {
      const cv = card.querySelector('[data-film]'); const g = cv.getContext('2d');
      const img = g.createImageData(900, 300); const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
      for (let py = 0; py < 300; py++) for (let px = 0; px < 900; px++) { const x = px / 3, y = (py - 150) / 3; let d = dens(x, y); for (const df of st.defs) if (df.k === 'pore') for (let k = 0; k < 4; k++) { const cx = df.x0 + k * 3, cy = (k - 1.5) * 1.5; if (Math.hypot(x - cx, y - cy) < 0.8) d += 0.5; } if (df0(st, x, y)) d += 0.55; d += (rnd(px * 7 + py * 13) - 0.5) * 0.08; const lum = Math.max(0, Math.min(255, 255 * (1.2 - d / 3.4))); const o = (py * 900 + px) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = lum; img.data[o + 3] = 255; }
      g.putImageData(img, 0, 0);
      if (blur) { g.filter = `blur(${blur}px)`; g.drawImage(cv, 0, 0); g.filter = 'none'; }
      if (!st.markers) { g.fillStyle = 'rgba(0,0,0,0)'; } else { g.fillStyle = '#f2f2f2'; g.font = 'bold 22px sans-serif'; ['0', '1', '2', '3'].forEach((n, i) => g.fillText(n, 6 + i * 290, 290)); }
      if (st.iqiSide) { const iqiX = 780; for (let i = 0; i < 7; i++) { const w = 16 - i; const vis = w <= st.wiresTrue; g.strokeStyle = `rgba(255,255,255,${vis ? 0.75 : 0.06})`; g.lineWidth = Math.max(1, 3.2 - i * 0.4); g.beginPath(); g.moveTo(iqiX + i * 14, 60); g.lineTo(iqiX + i * 14, 240); g.stroke(); } g.fillStyle = '#eee'; g.font = '14px sans-serif'; g.fillText(st.iqiSide === 'film' ? 'W10 FE  F' : 'W10 FE', iqiX, 52); }
      const out = card.querySelector('[data-out]');
      card.querySelector('[data-w]').addEventListener('change', (e) => { st.wires = Number(e.target.value); });
      cv.addEventListener('click', (e) => {
        const r = cv.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * 900, py = (e.clientY - r.top) / r.height * 300; const x = px / 3, y = (py - 150) / 3;
        const mode = card.querySelector('[name="vm"]:checked').value;
        if (mode === 'd') { const d = Math.round(dens(x, y) * 100) / 100; st.dens.push(d); out.textContent = L2(`Density at x = ${x.toFixed(0)} mm: ${d.toFixed(2)} (job sheet: 2.0–4.0 in the weld)`, `Densité à x = ${x.toFixed(0)} mm : ${d.toFixed(2)} (fiche : 2,0–4,0 dans la soudure)`); A.sound('beep'); A.done('view'); return; }
        g.strokeStyle = '#ffd400'; g.lineWidth = 2; g.strokeRect(px - 12, py - 12, 24, 24);
        A.record({ where: L2(`Film, x = ${x.toFixed(0)} mm from marker 0, ${y > 0 ? 'below' : 'above'} the centreline by ${Math.abs(y).toFixed(0)} mm`, `Film, x = ${x.toFixed(0)} mm du repère 0, ${y > 0 ? 'sous' : 'au-dessus de'} l’axe de ${Math.abs(y).toFixed(0)} mm`), extra: { x, y }, extraText: L2('Value = length in mm', 'Valeur = longueur en mm'), unit: 'mm' });
      });
    });
  }
  function df0(st, x, y) { for (const df of st.defs) { if (x < df.x0 || x > df.x1) continue; const t = (x - df.x0) / Math.max(1, df.x1 - df.x0); if (df.k === 'crack') { const yy = df.y + Math.sin(t * 17 + df.seed * 6) * 1.2 + Math.sin(t * 41) * 0.5; if (Math.abs(y - yy) < 0.35) return true; } if (df.k === 'slag' && Math.abs(y - df.y - Math.sin(t * 9) * 0.8) < 0.9 + Math.sin(t * 23) * 0.4) return true; } return false; }
  function sheetRT(A) {
    const L2 = A.L;
    return [[L2('Part', 'Pièce'), L2('Butt weld plate, 12 mm, carbon steel', 'Tôle soudée bout à bout, 12 mm, acier au carbone')], [L2('Arrangement', 'Disposition'), L2('Single wall, single image; film behind the weld; IQI and location markers on the source side', 'Simple paroi, simple image ; film derrière la soudure ; IQI et repères côté source')],
      [L2('TS-01 (fictional)', 'TS-01 (fictive)'), L2('Line A: plate 12 mm, SWSI. Line B: pipe Ø 114, DWDI. Line C: plate 25 mm, SWSI. (No real exposure values: training only.)', 'Ligne A : tôle 12 mm, SPSI. Ligne B : tube Ø 114, DPDI. Ligne C : tôle 25 mm, SPSI. (Aucune valeur réelle : formation uniquement.)')],
      [L2('Safety', 'Sécurité'), L2('Dosimeter; barriers at the exclusion-zone limits; area search; door closed and interlocked; warning lamp on; survey meter at the door before re-entry', 'Dosimètre ; barrières aux limites de la zone ; fouille ; porte fermée et verrouillée ; lampe allumée ; radiamètre à la porte avant de rentrer')],
      [L2('Film quality (exercise)', 'Qualité du film (exercice)'), L2('Density 2.0–4.0 in the weld; IQI wire W13 visible', 'Densité 2,0–4,0 dans la soudure ; fil IQI W13 visible')],
      [L2('Exercise rules', 'Règles d’exercice'), L2('Crack, lack of fusion, incomplete penetration → reject. Slag → record and evaluate. Scattered fine porosity → acceptable.', 'Fissure, manque de fusion, manque de pénétration → rejet. Laitier → enregistrer et évaluer. Porosités fines dispersées → acceptables.')],
      [L2('Source', 'Source'), L2('CYCLOPS exercise. Real radiography: qualified and authorised staff only, national radiation-protection rules, approved procedure and code (e.g. ISO 17636-1, ISO 10675-1, ASME V Art. 2) — to verify.', 'Exercice CYCLOPS. Radiographie réelle : personnel qualifié et autorisé uniquement, règles nationales de radioprotection, procédure approuvée et code (ex. ISO 17636-1, ISO 10675-1, ASME V art. 2) — à vérifier.')]];
  }
}());
