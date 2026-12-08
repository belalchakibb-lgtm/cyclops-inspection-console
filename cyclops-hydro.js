/* CYCLOPS hydrostatic test simulator: an animated, hands-on test you run step by step.
   Two jobs, each a fresh fictional scenario with a hidden fault to catch (or none):
   - cylinder: CO₂ cylinder requalification in a water jacket (lock-out, visual, calibration, fill, vent, pressurise,
     hold, total and permanent expansion, verdict);
   - pipeline: a buried liquid line section to ASME B31.4 (test pressure at the high point, low-point stress, fill pig,
     vents, stabilisation, pressure-volume air check, 4 h hold in time-lapse, temperature correction, verdict, dewatering).
   Physics are simplified for teaching; values are typical, never results of a real test. Scores go to the training
   records as a "sim" for course HT. The course itself lives in cyclops-hydro-course.js.
   window.CYHYDRO = { open(mode), state() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (v, n) => L(Number(v).toFixed(n), Number(v).toFixed(n).replace('.', ','));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PH = () => window.CYHYDRO_PHYS || { dPdT: () => 0.26, hoop: (p, D, t) => p / 10 * D / (2 * t), addVol: () => 1, pipeVol: () => 1, BAR_PER_M: 0.0981 };

  const css = `
.cyhy .cylab-body { padding: 10px 12px 16px; }
.cyhy-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.cyhy-tabs button[aria-pressed="true"] { border-color: var(--blue); background: rgba(61, 169, 255, .18); }
.cyhy-main { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(280px, 1fr); gap: 12px; align-items: start; }
.cyhy-stage { position: relative; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: #0a1330; aspect-ratio: 900 / 520; }
.cyhy-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.cyhy-read { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.cyhy-read span { border: 1px solid var(--line); border-radius: 8px; padding: 4px 9px; font-size: 13px; color: var(--muted); }
.cyhy-read b { color: var(--text); font-variant-numeric: tabular-nums; }
.cyhy-side { display: grid; gap: 10px; }
.cyhy-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px; }
.cyhy-steps li { font-size: 12px; border: 1px solid var(--line); border-radius: 99px; padding: 2px 9px; color: var(--muted); }
.cyhy-steps li.now { border-color: var(--blue); color: var(--text); background: rgba(61, 169, 255, .16); }
.cyhy-steps li.done { border-color: #2f8f66; color: #8de0b9; }
.cyhy-task { border: 1px solid var(--line); border-radius: 10px; padding: 12px; background: var(--panel); }
.cyhy-task h3 { margin: 0 0 6px; font-size: 1rem; }
.cyhy-task p { margin: 0 0 8px; font-size: 14px; line-height: 1.45; }
.cyhy-task .cyhy-opts { display: grid; gap: 6px; }
.cyhy-task .cyhy-opts button, .cyhy-task .cyhy-act { text-align: left; min-height: 42px; }
.cyhy-task .cyhy-act { font-weight: 700; }
.cyhy-task .cyhy-pump { width: 100%; text-align: center; font-size: 1.05rem; user-select: none; -webkit-user-select: none; touch-action: none; }
.cyhy-task .cyhy-pump.on { background: rgba(61, 169, 255, .3); border-color: var(--blue); }
.cyhy-task table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 6px 0; } .cyhy-task td, .cyhy-task th { border-bottom: 1px solid var(--line); padding: 3px 4px; text-align: left; } .cyhy-task td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cyhy-log { font-size: 13px; display: grid; gap: 4px; max-height: 210px; overflow: auto; }
.cyhy-log div { border-left: 3px solid var(--line); padding: 2px 8px; }
.cyhy-log .ok { border-color: #35c47f; } .cyhy-log .ko { border-color: #ff6b6b; } .cyhy-log .info { border-color: var(--blue); }
.cyhy-score { font-size: 1.6rem; font-weight: 800; }
.cyhy-note { font-size: 12px; color: var(--muted); margin: 8px 0 0; }
@media (max-width: 860px) { .cyhy-main { grid-template-columns: minmax(0, 1fr); } }
`;
  const style = () => { if (!document.getElementById('cyhy-css')) { const s = document.createElement('style'); s.id = 'cyhy-css'; s.textContent = css; document.head.appendChild(s); } };

  /* ======================= state ======================= */
  let ui = null, st = null, raf = 0, ro = null;
  const now = () => performance.now() / 1000;

  function newCylinder() {
    const fault = pick(['none', 'none', 'yield', 'leak', 'visual', 'cal']), dot = Math.random() < 0.35;
    const ph = dot ? 232 : 250, E = Math.round(rnd(84, 101) * 10) / 10;
    const epPct = fault === 'yield' ? rnd(11.5, 17) : rnd(1.2, 5.5);
    return { mode: 'cyl', fault, spec: dot ? 'DOT 3AA-2015' : 'ISO 9809-1', ph, range: 400, Eat: E, Ep: Math.round(E * epPct) / 100, serial: 'CY' + Math.floor(rnd(10000, 99999)), year: 2026 - (dot ? 5 : 10) - Math.floor(rnd(0, 2)), visual: fault === 'visual' ? pick([['Dent 4 mm deep with a gouge across it', 'Enfoncement de 4 mm avec une rayure profonde'], ['Pitting corrosion on the foot ring area', 'Corrosion par piqûres au niveau du pied'], ['Arc burn on the shoulder', 'Coup d’arc sur l’ogive']]) : null,
      P: 0, filled: 0, vented: false, air: true, pumping: false, isolated: false, bleeding: false, burette: 0, maxP: 0, yielded: 0, holdT: 0, holding: false, hold0: 0, E: null, EpRead: null, bubbles: [] };
  }
  function newPipeline() {
    const fault = pick(['none', 'none', 'leak', 'air', 'split']);
    const pipe = pick([{ D: 508, t: 9.5, g: 'X52', s: 359 }, { D: 406.4, t: 7.9, g: 'X52', s: 359 }, { D: 323.9, t: 7.1, g: 'X42', s: 290 }]);
    const design = pick([60, 70, 75, 80]), dh = fault === 'split' ? 0 : Math.round(rnd(30, 70));
    const tp = design * 1.25; let dhv = dh;
    if (fault === 'split') { // big valley: low point above 100 % SMYS unless the section is split
      const lim = pipe.s * 2 * pipe.t / pipe.D * 10; dhv = Math.ceil((lim * 1.06 - tp) / PH().BAR_PER_M);
    }
    const len = Math.round(rnd(4, 9) * 10) / 10, V = PH().pipeVol(pipe.D, pipe.t, len * 1000);
    return { mode: 'pipe', fault, pipe, design, tp, dh: dhv, len, V, k: PH().dPdT(pipe.D, pipe.t, 207e-6) * 10, dT: -rnd(0.3, 0.8),
      P: 0, fill: 0, filling: false, ventsClosed: false, air: fault === 'air', stable: false, rushed: false, pv: [], pumping: false, holdT: 0, holding: false, chart: [], dw: [], judged: false, dewater: 0, split: false };
  }

  /* ======================= steps ======================= */
  const CYL = [
    { id: 'lock', t: ['Out of service', 'Mise hors service'] }, { id: 'visual', t: ['Visual', 'Visuel'] }, { id: 'cal', t: ['Instruments', 'Instruments'] },
    { id: 'fill', t: ['Fill', 'Remplir'] }, { id: 'press', t: ['Pressurise', 'Monter'] }, { id: 'hold', t: ['Hold', 'Maintien'] },
    { id: 'release', t: ['Release', 'Relâcher'] }, { id: 'verdict', t: ['Verdict', 'Verdict'] }];
  const PIPE = [
    { id: 'plan', t: ['Plan', 'Préparer'] }, { id: 'fill', t: ['Fill', 'Remplir'] }, { id: 'stab', t: ['Stabilise', 'Stabiliser'] },
    { id: 'pv', t: ['Air check', 'Contrôle d’air'] }, { id: 'raise', t: ['Pressurise', 'Monter'] }, { id: 'hold', t: ['4 h hold', 'Maintien 4 h'] },
    { id: 'judge', t: ['Verdict', 'Verdict'] }, { id: 'dewater', t: ['Dewater', 'Vidanger'] }];
  const steps = () => (st.mode === 'cyl' ? CYL : PIPE);

  function log(cls, msg) { st.log.unshift({ cls, msg }); renderLog(); }
  function penal(n, msg) { st.pen += n; st.mistakes.push(msg); log('ko', `−${n} · ${msg}`); }
  function next() { st.i++; if (st.i >= steps().length) finish(); else renderTask(); renderSteps(); }

  // a decision: options [{ t:[en,fr], ok:bool, why:[en,fr], pen?, go? }]
  function decide(title, text, opts, onPick) {
    const order = opts.map((_, k) => k).sort(() => Math.random() - 0.5);
    task(`<h3>${esc(T2(title))}</h3>${text ? `<p>${text}</p>` : ''}<div class="cyhy-opts">${order.map((k) => `<button type="button" data-hy-opt="${k}">${esc(T2(opts[k].t))}</button>`).join('')}</div>`);
    st.onOpt = (k) => { const o = opts[k]; if (o.ok) log('ok', T2(o.why)); else penal(o.pen || 10, T2(o.why)); onPick(o, k); };
  }
  function task(html) { ui.task.innerHTML = html; }

  function renderTask() {
    st.onOpt = null; st.onAct = null; const s = steps()[st.i], c = st;
    if (st.mode === 'cyl') cylTask(s.id, c); else pipeTask(s.id, c);
  }

  /* ---------- cylinder job ---------- */
  function cylTask(id, c) {
    if (id === 'lock') return decide(['The CO₂ bank is in service. What comes first?', 'La batterie CO₂ est en service. Que faire d’abord ?'], esc(L(`Cylinder ${c.serial}, ${c.spec}, fixed fire-suppression bank.`, `Bouteille ${c.serial}, ${c.spec}, batterie fixe d’extinction.`)), [
      { t: ['Lock out the release, cap the valve, empty slowly outdoors and confirm empty by weight', 'Consigner le déclenchement, chapeau sur le robinet, vider lentement dehors et confirmer le vide à la pesée'], ok: true, why: ['Right: no stored CO₂, no accidental discharge, then the valve can come off.', 'Juste : plus de CO₂, pas de décharge accidentelle, le robinet peut être démonté.'] },
      { t: ['Unscrew the valve straight away', 'Dévisser le robinet tout de suite'], ok: false, pen: 20, why: ['Never remove a valve from a cylinder that may hold pressure: it becomes a projectile.', 'Jamais de démontage de robinet sur une bouteille qui peut être sous pression : elle devient un projectile.'] },
      { t: ['Connect the test pump to the cylinder valve', 'Raccorder la pompe d’épreuve au robinet'], ok: false, pen: 15, why: ['The cylinder is tested empty, unvalved and inspected first.', 'La bouteille s’éprouve vide, dérobinetée et examinée d’abord.'] }], () => next());
    if (id === 'visual') {
      const v = c.visual, txt = `<table><tr><td>${L('Serial', 'Numéro')}</td><td class="n">${esc(c.serial)}</td></tr><tr><td>${L('Specification', 'Spécification')}</td><td class="n">${esc(c.spec)}</td></tr><tr><td>${L('Test pressure stamped', 'Pression d’épreuve frappée')}</td><td class="n">${c.ph} bar</td></tr><tr><td>${L('Last test', 'Dernière épreuve')}</td><td class="n">${c.year}</td></tr><tr><td>${L('Outside and inside, under a lamp', 'Dehors et dedans, à la lampe')}</td><td class="n">${v ? esc(T2(v)) : L('Clean, no damage', 'Propre, sans dommage')}</td></tr></table>`;
      return decide(['Visual inspection result', 'Résultat de l’examen visuel'], txt, [
        { t: ['Fit for the pressure test', 'Apte à l’épreuve'], ok: !v, pen: 25, why: v ? ['This damage is a rejection under ISO 18119 / CGA C-6 limits, whatever the pressure test would show.', 'Ce défaut est un motif de refus selon les limites ISO 18119 / CGA C-6, quoi que montrerait l’épreuve.'] : ['Right: no damage, readable marks, the test can go on.', 'Juste : pas de défaut, marquage lisible, l’épreuve peut continuer.'] },
        { t: ['Reject on the visual inspection', 'Refuser à l’examen visuel'], ok: !!v, pen: 15, why: v ? ['Right: a cylinder that fails the visual inspection is rejected and made unusable.', 'Juste : une bouteille refusée au visuel est refusée et rendue inutilisable.'] : ['Nothing justifies a rejection here: you would scrap a good cylinder.', 'Rien ne justifie un refus ici : vous mettriez au rebut une bonne bouteille.'] }], (o) => { if (v) { st.verdict = 'visual'; finish(); } else next(); });
    }
    if (id === 'cal') {
      const bad = c.fault === 'cal';
      const txt = `<table><tr><td>${L('Master gauge 0–400 bar', 'Manomètre maître 0–400 bar')}</td><td class="n">${bad ? L('Calibration expired 3 months ago', 'Étalonnage échu depuis 3 mois') : L('Calibrated, valid 5 more months', 'Étalonné, valide encore 5 mois')}</td></tr><tr><td>${L('Daily check with the calibrated cylinder', 'Vérification du jour avec la bouteille étalon')}</td><td class="n">${L('Within ±1 %', 'Dans ±1 %')}</td></tr><tr><td>${L('Relief valve', 'Soupape')}</td><td class="n">${L(`Set ${Math.round(c.ph * 1.07)} bar`, `Tarée ${Math.round(c.ph * 1.07)} bar`)}</td></tr></table>`;
      return decide(['Instruments before the test', 'Instruments avant l’épreuve'], txt, [
        { t: ['Everything in date: go on', 'Tout est en cours de validité : continuer'], ok: !bad, pen: 20, why: bad ? ['An expired gauge makes every reading worthless. Replace it first.', 'Un manomètre échu rend toutes les lectures sans valeur. Remplacez-le d’abord.'] : ['Right: calibrated gauge, rig checked today, relief set just above PH.', 'Juste : manomètre étalonné, banc vérifié aujourd’hui, soupape juste au-dessus de PH.'] },
        { t: ['Replace the master gauge with a calibrated one', 'Remplacer le manomètre maître par un étalonné'], ok: bad, pen: 5, why: bad ? ['Right: never test with an instrument out of calibration.', 'Juste : jamais d’épreuve avec un instrument hors étalonnage.'] : ['Not needed: the certificate is valid.', 'Inutile : le certificat est valide.'] }], () => next());
    }
    if (id === 'fill') {
      task(`<h3>${L('Fill and vent', 'Remplir et purger')}</h3><p>${L('Fill the cylinder and the jacket with clean water, close the jacket, then vent the air before pressurising.', 'Remplissez la bouteille et l’enceinte d’eau propre, fermez l’enceinte, puis purgez l’air avant la mise en pression.')}</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-act="fill">💧 ${L('Fill with water', 'Remplir d’eau')}</button><button type="button" class="cyhy-act" data-hy-act="vent">🫧 ${L('Open the vent until no more bubbles', 'Ouvrir l’évent jusqu’à plus de bulles')}</button><button type="button" class="cyhy-act" data-hy-act="go">➡ ${L('Ready to pressurise', 'Prêt à monter en pression')}</button></div>`);
      st.onAct = (a) => {
        if (a === 'fill') { if (c.filled < 1) { c.filling = true; log('info', L('Filling…', 'Remplissage…')); } return; }
        if (a === 'vent') { if (c.filled < 1) return log('ko', L('Fill first.', 'Remplissez d’abord.')); c.venting = now(); c.vented = true; c.air = false; log('ok', L('Vent open: air bubbles out, then only water.', 'Évent ouvert : l’air sort, puis seulement de l’eau.')); return; }
        if (a === 'go') { if (c.filled < 1) return log('ko', L('The cylinder is not full yet.', 'La bouteille n’est pas encore pleine.')); if (!c.vented) penal(15, L('Air left in the system: it stores energy and makes the pressure rise spongy and the readings wrong.', 'Air resté dans le système : il stocke de l’énergie, rend la montée molle et fausse les lectures.')); next(); }
      };
      return;
    }
    if (id === 'press') {
      task(`<h3>${L(`Pressurise to ${c.ph} bar`, `Monter à ${c.ph} bar`)}</h3><p>${L('Hold the pump button. Raise the pressure steadily and stop at the stamped test pressure. Do not overshoot.', 'Maintenez le bouton de pompe. Montez régulièrement et arrêtez-vous à la pression d’épreuve frappée. Ne dépassez pas.')}</p><button type="button" class="cyhy-pump" data-hy-pump>🔧 ${L('Pump (hold)', 'Pomper (maintenir)')}</button><div class="cyhy-opts" style="margin-top:8px"><button type="button" class="cyhy-act" data-hy-act="done">✅ ${L('At test pressure: close V-01', 'À la pression d’épreuve : fermer V-01')}</button></div>`);
      st.onAct = (a) => { if (a !== 'done') return; if (c.P < c.ph * 0.98) return log('ko', L(`Only ${nf(c.P, 0)} bar: reach ${c.ph} bar first.`, `Seulement ${nf(c.P, 0)} bar : atteignez d’abord ${c.ph} bar.`)); c.isolated = true; log('ok', L(`V-01 closed at ${nf(c.P, 1)} bar.`, `V-01 fermée à ${nf(c.P, 1)} bar.`)); next(); };
      return;
    }
    if (id === 'hold') {
      c.holding = true; c.hold0 = now(); c.holdP0 = c.P;
      task(`<h3>${L('Hold at least 30 s', 'Maintenir au moins 30 s')}</h3><p>${L('Watch the master gauge and the burette from behind the screen. The clock runs three times faster than real time.', 'Surveillez le manomètre et la burette derrière l’écran. L’horloge tourne trois fois plus vite que le temps réel.')}</p><p data-hy-clock>0 s</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-act="steady">📏 ${L('Pressure steady: record E', 'Pression stable : relever E')}</button><button type="button" class="cyhy-act" data-hy-act="drop">⚠ ${L('Pressure is falling: stop the test', 'La pression baisse : arrêter l’essai')}</button></div>`);
      st.onAct = (a) => {
        if (c.holdT < 30 && a === 'steady') return log('ko', L('Hold at least 30 s before reading.', 'Maintenez au moins 30 s avant de lire.'));
        const leak = c.fault === 'leak';
        if (a === 'steady') { if (leak) { penal(25, L('The pressure was falling: a leaking cylinder cannot be accepted. Release, find the leak, reject if it is the cylinder.', 'La pression baissait : une bouteille qui fuit ne peut être acceptée. Relâchez, trouvez la fuite, refusez si c’est la bouteille.')); st.verdict = 'leak'; } else { c.E = c.burette; log('ok', L(`E recorded: ${nf(c.E, 1)} cm³.`, `E relevé : ${nf(c.E, 1)} cm³.`)); } }
        else if (leak) { log('ok', L('Right: pressure falling with the pump isolated means a leak. Release and look for it.', 'Juste : pression qui baisse pompe isolée = fuite. Relâchez et cherchez-la.')); st.verdict = 'leak'; }
        else { penal(10, L('The pressure was steady: no reason to stop.', 'La pression était stable : aucune raison d’arrêter.')); return; }
        c.holding = false; next();
      };
      return;
    }
    if (id === 'release') {
      task(`<h3>${L('Release and read Ep', 'Relâcher et lire Ep')}</h3><p>${L('Open the bleed valve slowly to zero. Let the burette settle: what stays is the permanent expansion.', 'Ouvrez lentement la purge jusqu’à zéro. Laissez la burette se stabiliser : ce qui reste est la dilatation permanente.')}</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-act="bleed">🔓 ${L('Open the bleed valve slowly', 'Ouvrir lentement la purge')}</button><button type="button" class="cyhy-act" data-hy-act="read">📏 ${L('Record Ep', 'Relever Ep')}</button></div>`);
      st.onAct = (a) => { if (a === 'bleed') { c.bleeding = true; c.isolated = false; return; } if (c.P > 1) return log('ko', L('Bring the pressure to zero first.', 'Ramenez d’abord la pression à zéro.')); c.EpRead = c.burette; log('ok', L(`Ep recorded: ${nf(c.EpRead, 1)} cm³.`, `Ep relevé : ${nf(c.EpRead, 1)} cm³.`)); next(); };
      return;
    }
    if (id === 'verdict') {
      if (st.verdict === 'leak') { return decide(['Leak found at test pressure', 'Fuite à la pression d’épreuve'], esc(L('With the pressure at zero, you find water weeping from the neck thread of the cylinder itself.', 'Pression à zéro, vous trouvez de l’eau qui suinte du filetage du col de la bouteille elle-même.')), [
        { t: ['Reject the cylinder', 'Refuser la bouteille'], ok: true, why: ['Right: a leaking cylinder is rejected.', 'Juste : une bouteille qui fuit est refusée.'] },
        { t: ['Tighten the test adapter and accept', 'Resserrer l’adaptateur et accepter'], ok: false, pen: 25, why: ['The leak is through the cylinder neck, not the adapter: reject.', 'La fuite traverse le col, pas l’adaptateur : refus.'] }], () => finish()); }
      const E = c.E || c.Eat, ep = c.EpRead == null ? c.Ep : c.EpRead, pct = ep / E * 100, pass = pct <= 10;
      return decide(['Your verdict', 'Votre verdict'], esc(L(`E = ${nf(E, 1)} cm³ · Ep = ${nf(ep, 1)} cm³. Work out Ep ÷ E.`, `E = ${nf(E, 1)} cm³ · Ep = ${nf(ep, 1)} cm³. Calculez Ep ÷ E.`)), [
        { t: ['Accept: Ep ÷ E is 10 % or less', 'Acceptée : Ep ÷ E vaut 10 % ou moins'], ok: pass, pen: 30, why: pass ? [`Right: ${nf(pct, 1)} %. Dry, re-valve, stamp, refill by weight.`, `Juste : ${nf(pct, 1)} %. Sécher, rerobineter, poinçonner, remplir à la pesée.`] : [`${nf(pct, 1)} % is above 10 %: the steel yielded too much. This cylinder must be rejected.`, `${nf(pct, 1)} % dépasse 10 % : l’acier a trop plastifié. Cette bouteille doit être refusée.`] },
        { t: ['Reject: Ep ÷ E is above 10 %', 'Refusée : Ep ÷ E dépasse 10 %'], ok: !pass, pen: 20, why: !pass ? [`Right: ${nf(pct, 1)} %. Reject and make it unusable.`, `Juste : ${nf(pct, 1)} %. Refuser et rendre inutilisable.`] : [`${nf(pct, 1)} % is within the limit: you would scrap a good cylinder.`, `${nf(pct, 1)} % est dans la limite : vous mettriez au rebut une bonne bouteille.`] }], () => finish());
    }
  }

  /* ---------- pipeline job ---------- */
  function pipeTask(id, c) {
    const p = c.pipe;
    if (id === 'plan') {
      const info = `<table><tr><td>${L('Line', 'Ligne')}</td><td class="n">${p.D} × ${nf(p.t, 1)} mm ${p.g} (SMYS ${p.s} MPa)</td></tr><tr><td>${L('Design pressure', 'Pression de calcul')}</td><td class="n">${c.design} bar</td></tr><tr><td>${L('Section length', 'Longueur de section')}</td><td class="n">${nf(c.len, 1)} km</td></tr><tr><td>${L('High point to low point', 'Point haut au point bas')}</td><td class="n">${c.dh} m</td></tr><tr><td>${L('Code', 'Code')}</td><td class="n">ASME B31.4</td></tr></table>`;
      return decide(['Test pressure at the high point?', 'Pression d’épreuve au point haut ?'], info, [
        { t: [`${nf(c.tp, 1)} bar (1.25 × design)`, `${nf(c.tp, 1)} bar (1,25 × calcul)`], ok: true, why: ['Right: B31.4 strength test, at least 1.25 × design, set where the pressure is lowest.', 'Juste : essai de résistance B31.4, au moins 1,25 × calcul, fixé là où la pression est la plus basse.'] },
        { t: [`${nf(c.design * 1.1, 1)} bar (1.1 × design)`, `${nf(c.design * 1.1, 1)} bar (1,1 × calcul)`], ok: false, pen: 15, why: ['1.1 × is the leak-test level, not the strength test.', '1,1 × est le niveau de l’essai d’étanchéité, pas de la résistance.'] },
        { t: [`${nf(c.design * 1.5, 1)} bar (1.5 × design)`, `${nf(c.design * 1.5, 1)} bar (1,5 × calcul)`], ok: false, pen: 10, why: ['1.5 × is the B31.3 plant piping rule, not B31.4 pipelines.', '1,5 × est la règle B31.3 des tuyauteries d’usine, pas le B31.4.'] }], () => planLow(c));
    }
    if (id === 'fill') {
      task(`<h3>${L('Fill behind a pig', 'Remplir derrière un racleur')}</h3><p>${L('Launch the fill pig. Keep the high-point vents open until only water comes out, then close them.', 'Lancez le racleur de remplissage. Gardez les évents hauts ouverts jusqu’à ce que seule l’eau sorte, puis fermez-les.')}</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-act="launch">🚀 ${L('Launch the fill pig', 'Lancer le racleur')}</button><button type="button" class="cyhy-act" data-hy-act="close">🔒 ${L('Close the vents', 'Fermer les évents')}</button></div>`);
      st.onAct = (a) => {
        if (a === 'launch') { if (!c.filling && c.fill < 1) { c.filling = true; log('info', L('Pig running, vents open, air leaving.', 'Racleur en route, évents ouverts, l’air sort.')); } return; }
        if (!c.filling && c.fill < 1) return log('ko', L('Launch the pig first.', 'Lancez d’abord le racleur.'));
        if (c.fill < 0.98) { c.air = true; penal(15, L('Vents closed before water reached them: air is trapped in the high points.', 'Évents fermés avant l’arrivée de l’eau : de l’air reste piégé aux points hauts.')); }
        else log('ok', L('Vents closed with water flowing: the line is full.', 'Évents fermés avec de l’eau qui coule : la ligne est pleine.'));
        c.ventsClosed = true; next();
      };
      return;
    }
    if (id === 'stab') return decide(['The line is full. The water is 6 °C warmer than the ground.', 'La ligne est pleine. L’eau a 6 °C de plus que le sol.'], '', [
      { t: ['Wait until pipe and ground temperatures are stable', 'Attendre que les températures tube et sol soient stables'], ok: true, why: ['Right: a stable temperature makes the hold readable.', 'Juste : une température stable rend le maintien lisible.'] },
      { t: ['Start the test now to save time', 'Commencer tout de suite pour gagner du temps'], ok: false, pen: 10, why: ['The water will keep cooling during the hold and the pressure will fall: you will not be able to tell a leak from cooling.', 'L’eau va continuer à refroidir pendant le maintien et la pression va baisser : impossible de distinguer une fuite d’un refroidissement.'] }], (o) => { c.stable = o.ok; if (!o.ok) { c.rushed = true; c.dT -= 2.2; } next(); });
    if (id === 'pv') {
      task(`<h3>${L('Air check: pressure-volume plot', 'Contrôle d’air : tracé pression-volume')}</h3><p>${L(`Pump in measured steps up to about ${nf(c.tp * 0.35, 0)} bar and compare the water added with the theory (dashed line).`, `Pompez par quantités mesurées jusqu’à environ ${nf(c.tp * 0.35, 0)} bar et comparez l’eau ajoutée à la théorie (pointillés).`)}</p><button type="button" class="cyhy-act" data-hy-act="step" style="width:100%">➕ ${L('Add one measured step', 'Ajouter une quantité mesurée')}</button><div class="cyhy-opts" style="margin-top:8px"><button type="button" data-hy-act="okline">📈 ${L('Points on the theory line: continue', 'Points sur la droite théorique : continuer')}</button><button type="button" data-hy-act="air">🫧 ${L('Too much water for the pressure: air, depressurise and re-vent', 'Trop d’eau pour la pression : de l’air, décomprimer et repurger')}</button></div>`);
      st.onAct = (a) => {
        if (a === 'step') { const n = c.pv.length + 1, Pn = c.tp * 0.35 * n / 6; if (n > 6) return; const th = PH().addVol(c.V, Pn, p.D, p.t), meas = c.air ? th * (1.22 + 0.5 / n) : th * rnd(0.99, 1.03); c.pv.push([Pn, meas, th]); c.P = Pn; return; }
        if (c.pv.length < 4) return log('ko', L('Take at least 4 points before judging.', 'Prenez au moins 4 points avant de juger.'));
        const r = c.pv[c.pv.length - 1][1] / c.pv[c.pv.length - 1][2];
        if (a === 'okline') { if (c.air) { penal(20, L(`Ratio ${nf(r, 2)}: far more water than the theory. Air was left in the line.`, `Rapport ${nf(r, 2)} : bien plus d’eau que la théorie. De l’air restait dans la ligne.`)); c.air = false; } else log('ok', L(`Ratio ${nf(r, 2)}: the line is air-free.`, `Rapport ${nf(r, 2)} : la ligne est sans air.`)); next(); }
        else { if (c.air) { log('ok', L(`Right: ratio ${nf(r, 2)}. You depressurise, run the vents again, and the new plot sits on the line.`, `Juste : rapport ${nf(r, 2)}. Vous décomprimez, repurgez, et le nouveau tracé suit la droite.`)); c.air = false; c.pv = []; c.P = 0; next(); } else penal(10, L(`Ratio ${nf(r, 2)} is normal: no air to remove.`, `Rapport ${nf(r, 2)} normal : pas d’air à retirer.`)); }
      };
      return;
    }
    if (id === 'raise') {
      const lim = p.s * 2 * p.t / p.D * 10, low = c.tp + PH().BAR_PER_M * c.dh;
      task(`<h3>${L(`Pressurise to ${nf(c.tp, 1)} bar at the high point`, `Monter à ${nf(c.tp, 1)} bar au point haut`)}</h3><p>${L(`Hold the pump button. Low point will read about ${nf(low, 1)} bar. 100 % SMYS is ${nf(lim, 0)} bar: never get near it.`, `Maintenez le bouton de pompe. Le point bas lira environ ${nf(low, 1)} bar. 100 % SMYS vaut ${nf(lim, 0)} bar : ne vous en approchez jamais.`)}</p><button type="button" class="cyhy-pump" data-hy-pump>🔧 ${L('Pump (hold)', 'Pomper (maintenir)')}</button><div class="cyhy-opts" style="margin-top:8px"><button type="button" class="cyhy-act" data-hy-act="done">✅ ${L('At test pressure: isolate the pump, start the 4 h hold', 'À la pression d’épreuve : isoler la pompe, lancer le maintien de 4 h')}</button></div>`);
      st.onAct = (a) => { if (a !== 'done') return; if (c.P < c.tp * 0.995) return log('ko', L(`Only ${nf(c.P, 1)} bar at the high point.`, `Seulement ${nf(c.P, 1)} bar au point haut.`)); if (c.P > c.tp * 1.05) penal(10, L('Well above the test pressure: control the last strokes.', 'Bien au-dessus de l’épreuve : maîtrisez les derniers coups de pompe.')); c.P0 = c.P; c.holding = true; c.hold0 = now(); c.chart = []; c.dw = []; log('info', L('Hold started: time-lapse, 4 hours in about 20 seconds.', 'Maintien lancé : accéléré, 4 heures en 20 secondes environ.')); next(); };
      return;
    }
    if (id === 'hold') {
      task(`<h3>${L('4 hour strength hold', 'Maintien de résistance de 4 h')}</h3><p>${L('Chart recorder running. Deadweight readings every hour appear below.', 'Enregistreur en marche. Les lectures horaires de la balance apparaissent ci-dessous.')}</p><div data-hy-dw></div>`);
      return;
    }
    if (id === 'judge') {
      const dP = c.Pend - c.P0, exp = c.k * c.dTend;
      const txt = `<table><tr><td>${L('Pressure change, 4 h', 'Variation de pression, 4 h')}</td><td class="n">${nf(dP, 2)} bar</td></tr><tr><td>${L('Pipe temperature change', 'Variation de température du tube')}</td><td class="n">${nf(c.dTend, 2)} °C</td></tr><tr><td>${L('This pipe: ΔP per °C (full, air-free)', 'Ce tube : ΔP par °C (plein, sans air)')}</td><td class="n">${nf(c.k, 2)} bar/°C</td></tr><tr><td>${L('Walk-down', 'Ronde')}</td><td class="n">${c.fault === 'leak' ? L('Wet ground near KP 3.2', 'Sol humide vers le PK 3,2') : L('No leak seen', 'Aucune fuite vue')}</td></tr></table>`;
      const explained = c.fault !== 'leak';
      return decide(['Is the pressure change explained?', 'La variation de pression est-elle expliquée ?'], txt + esc(L(`Temperature explains about ${nf(exp, 2)} bar.`, `La température explique environ ${nf(exp, 2)} bar.`)), [
        { t: ['Explained by temperature, no leak: accept and sign', 'Expliqué par la température, pas de fuite : accepter et signer'], ok: explained, pen: 30, why: explained ? ['Right: the drop matches the cooling and the walk-down found nothing.', 'Juste : la baisse correspond au refroidissement et la ronde n’a rien trouvé.'] : ['The drop is far larger than the temperature explains, and the ground is wet: there is a leak.', 'La baisse dépasse de loin ce qu’explique la température, et le sol est humide : il y a une fuite.'] },
        { t: ['Not explained: leak, depressurise, locate and repair, then retest', 'Non expliqué : fuite, décomprimer, localiser, réparer, puis réépreuver'], ok: !explained, pen: 15, why: !explained ? ['Right: an unexplained drop is a leak. Repair under an approved procedure and test again.', 'Juste : une baisse inexpliquée est une fuite. Réparer selon une procédure approuvée et réépreuver.'] : ['The change is explained by temperature: the test passes.', 'La variation s’explique par la température : l’essai est conforme.'] },
        { t: ['Pump water back in to restore the pressure and sign', 'Repomper pour rétablir la pression et signer'], ok: false, pen: 30, why: ['Never add water to hide a drop. If you re-pressurise, record it and the hold starts again.', 'Jamais d’ajout d’eau pour masquer une baisse. Si vous remettez en pression, consignez-le et le maintien repart à zéro.'] }], (o) => { st.verdict = explained ? 'pass' : 'leak'; next(); });
    }
    if (id === 'dewater') {
      task(`<h3>${L('Release and dewater', 'Décomprimer et vidanger')}</h3><p>${L('Bleed down slowly, then push the water out with a pig driven by air, vents open to let air in, discharge only where the permit allows.', 'Décomprimez lentement, puis chassez l’eau avec un racleur poussé à l’air, évents ouverts pour laisser entrer l’air, rejet seulement selon l’autorisation.')}</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-act="bleed">🔓 ${L('Bleed down slowly', 'Décomprimer lentement')}</button><button type="button" class="cyhy-act" data-hy-act="pig">🚀 ${L('Run the dewatering pig', 'Lancer le racleur de vidange')}</button></div>`);
      st.onAct = (a) => { if (a === 'bleed') { c.bleeding = true; return; } if (c.P > 1) return penal(10, L('Never launch the pig with the line still at test pressure.', 'Jamais de racleur avec la ligne encore à la pression d’épreuve.')); c.dewatering = true; log('info', L('Dewatering…', 'Vidange…')); };
    }
  }
  function planLow(c) {
    const p = c.pipe, low = c.tp + PH().BAR_PER_M * c.dh, hoop = PH().hoop(low, p.D, p.t), pct = hoop / p.s * 100, over = pct > 100;
    decide(['Check the low point', 'Vérifier le point bas'], esc(L(`Low point: ${nf(c.tp, 1)} + 0.0981 × ${c.dh} m = ${nf(low, 1)} bar → hoop stress ${nf(hoop, 0)} MPa = ${nf(pct, 0)} % SMYS. Project limit: 100 % SMYS.`, `Point bas : ${nf(c.tp, 1)} + 0,0981 × ${c.dh} m = ${nf(low, 1)} bar → contrainte ${nf(hoop, 0)} MPa = ${nf(pct, 0)} % SMYS. Limite du projet : 100 % SMYS.`)), [
      { t: ['Within the limit: test as one section', 'Dans la limite : éprouver en une section'], ok: !over, pen: 25, why: over ? ['Above 100 % SMYS at the low point: the pipe would yield. Split the section.', 'Au-dessus de 100 % SMYS au point bas : le tube plastifierait. Découpez la section.'] : ['Right: the low point stays below the stress limit.', 'Juste : le point bas reste sous la limite de contrainte.'] },
      { t: ['Too high: split it into two sections', 'Trop élevé : découper en deux sections'], ok: over, pen: 10, why: over ? ['Right: each half now has a smaller height difference.', 'Juste : chaque moitié a maintenant un dénivelé plus faible.'] : ['Not needed: the stress is acceptable, splitting only adds cost.', 'Inutile : la contrainte est acceptable, découper ajoute seulement du coût.'] }], () => { if (over) { c.split = true; c.dh = Math.round(c.dh / 2); c.len = Math.round(c.len / 2 * 10) / 10; c.V = PH().pipeVol(p.D, p.t, c.len * 1000); log('info', L(`Section split: now ${c.dh} m height difference, ${nf(c.len, 1)} km.`, `Section découpée : maintenant ${c.dh} m de dénivelé, ${nf(c.len, 1)} km.`)); } next(); });
  }

  function finish() {
    const score = Math.max(0, 100 - st.pen); st.done = true; st.score = score; renderSteps();
    task(`<h3>${L('Job report', 'Rapport du travail')}</h3><p class="cyhy-score">${score}/100</p><p>${st.mistakes.length ? L('To review:', 'À revoir :') + '</p><ul>' + st.mistakes.map((m) => `<li>${esc(m)}</li>`).join('') + '</ul>' : L('No mistakes: a clean, safe test.', 'Aucune erreur : un essai propre et sûr.') + '</p>'}<p>${esc(L('Hidden fault in this job: ', 'Défaut caché de ce travail : ') + T2(FAULT[st.mode][st.fault]))}</p><div class="cyhy-opts"><button type="button" class="cyhy-act" data-hy-new="1">🔄 ${L('New job', 'Nouveau travail')}</button><button type="button" data-hy-course="1">🎖 ${L('Open the hydrostatic course', 'Ouvrir le cours épreuves hydrostatiques')}</button></div><p class="cyhy-note">${L('Training simulation: fictional equipment, simplified physics. Not a qualification.', 'Simulation de formation : équipement fictif, physique simplifiée. Pas une qualification.')}</p>`);
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'sim:HT:' + st.mode, dept: 'HT', score } }));
  }
  const FAULT = {
    cyl: { none: ['none, the cylinder was good', 'aucun, la bouteille était bonne'], yield: ['permanent expansion above 10 %', 'dilatation permanente au-dessus de 10 %'], leak: ['a leak through the cylinder neck', 'une fuite au col de la bouteille'], visual: ['visual damage, reject before testing', 'défaut visuel, refus avant épreuve'], cal: ['master gauge out of calibration', 'manomètre maître hors étalonnage'] },
    pipe: { none: ['none, the line was sound', 'aucun, la ligne était saine'], leak: ['a small leak at KP 3.2', 'une petite fuite au PK 3,2'], air: ['air left in the line after filling', 'de l’air resté dans la ligne après remplissage'], split: ['too much height difference for one section', 'trop de dénivelé pour une seule section'] }
  };

  /* ======================= simulation tick ======================= */
  function tick(dt) {
    const c = st; if (!c) return;
    if (c.mode === 'cyl') {
      if (c.filling) { c.filled = Math.min(1, c.filled + dt / 3); if (c.filled >= 1) { c.filling = false; log('ok', L('Cylinder and jacket full.', 'Bouteille et enceinte pleines.')); } }
      if (c.venting && now() - c.venting < 3 && Math.random() < 0.5) c.bubbles.push({ x: rnd(-30, 30), y: 0, v: rnd(40, 90) });
      c.bubbles.forEach((b) => { b.y += b.v * dt; }); c.bubbles = c.bubbles.filter((b) => b.y < 280);
      if (c.pumping && !c.isolated) { const rate = c.air ? 18 : 42; c.P += rate * dt; }
      if (c.P > c.ph * 1.07) { c.P = c.ph * 1.03; if (!c.lifted) { c.lifted = true; penal(10, L('Overshoot: the relief valve lifted. Control the last strokes near test pressure.', 'Dépassement : la soupape s’est ouverte. Maîtrisez les derniers coups de pompe près de l’épreuve.')); } }
      if (c.fault === 'leak' && c.P > 20 && !c.pumping) c.P = Math.max(0, c.P - 2.2 * dt);
      if (c.bleeding) { c.P = Math.max(0, c.P - 60 * dt); if (c.P === 0) c.bleeding = false; }
      c.maxP = Math.max(c.maxP, c.P);
      // burette: elastic part follows pressure; permanent part grows with the peak pressure reached
      const frac = c.P / c.ph, perm = c.Ep * clamp((c.maxP / c.ph - 0.85) / 0.15, 0, 1);
      const target = c.Eat * frac * (1 - c.Ep / c.Eat) + perm + (c.air ? 4 * frac : 0);
      c.burette += (target - c.burette) * Math.min(1, dt * 3);
      if (c.holding) { c.holdT = (now() - c.hold0) * 3; const el = ui.task.querySelector('[data-hy-clock]'); if (el) el.textContent = `${Math.floor(c.holdT)} s · ${nf(c.P, 1)} bar`; }
    } else {
      if (c.filling) { c.fill = Math.min(1, c.fill + dt / 9); if (c.fill >= 1) { c.filling = false; log('info', L('Water at the vents: only water now.', 'De l’eau aux évents : seulement de l’eau maintenant.')); } }
      if (c.pumping) c.P += (c.air ? 3 : 7) * dt * (c.P < c.tp * 0.9 ? 1 : 0.35);
      if (c.holding) {
        const h = Math.min(4, (now() - c.hold0) / 5), T = c.dT * (1 - Math.exp(-h * 0.9)) / (1 - Math.exp(-3.6));
        const leak = c.fault === 'leak' ? 0.75 * h : 0;
        c.P = c.P0 + c.k * T - leak + Math.sin(h * 7) * 0.03; c.T = T;
        if (!c.chart.length || h - c.chart[c.chart.length - 1][0] > 0.04) c.chart.push([h, c.P, T]);
        const hr = Math.floor(h + 1e-6); if (hr > c.dw.length - 1 && hr <= 4) { c.dw.push([hr, c.P, 14.2 + T]); const box = ui.task.querySelector('[data-hy-dw]'); if (box) box.innerHTML = `<table><tr><th>${L('Hour', 'Heure')}</th><th>${L('Deadweight', 'Balance')}</th><th>${L('Pipe temp.', 'Temp. tube')}</th></tr>${c.dw.map((r) => `<tr><td>${r[0]} h</td><td class="n">${nf(r[1], 2)} bar</td><td class="n">${nf(r[2], 2)} °C</td></tr>`).join('')}</table>`; }
        if (h >= 4) { c.holding = false; c.Pend = c.P; c.dTend = T; log('info', L('4 hours complete.', '4 heures écoulées.')); next(); }
      }
      if (c.bleeding) { c.P = Math.max(0, c.P - 25 * dt); if (c.P === 0) c.bleeding = false; }
      if (c.dewatering) { c.dewater = Math.min(1, c.dewater + dt / 8); if (c.dewater >= 1) { c.dewatering = false; log('ok', L('Line dewatered.', 'Ligne vidangée.')); finish(); } }
    }
  }

  /* ======================= drawing ======================= */
  const COL = { bg: '#0a1330', line: '#4aa3ff', water: 'rgba(70,160,235,.55)', steel: '#9aa6b5', red: '#d33f3f', text: '#e8f0ff', mut: '#9fb0d8', ok: '#43d38f', warn: '#ffd24a' };
  function view(cv) { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } const s = Math.min(cv.width / 900, cv.height / 520); return { s, ox: (cv.width - 900 * s) / 2, oy: (cv.height - 520 * s) / 2 }; }
  function txt(g, s, x, y, o) { o = o || {}; g.font = `${o.b ? 700 : 500} ${o.size || 13}px "Segoe UI", system-ui, sans-serif`; g.fillStyle = o.c || COL.text; g.textAlign = o.a || 'left'; g.fillText(s, x, y); }
  function gaugeFace(g, x, y, r, P, max, mark, label) {
    g.fillStyle = '#f4f4ee'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i <= 10; i++) { const a = (135 + i * 27) * Math.PI / 180; g.strokeStyle = '#222'; g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.stroke(); if (i % 2 === 0) txt(g, String(Math.round(max * i / 10)), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 + 4, { size: 10, c: '#222', a: 'center' }); }
    if (mark) { const a = (135 + mark / max * 270) * Math.PI / 180; g.strokeStyle = COL.red; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r * 0.95, a - 0.04, a + 0.04); g.stroke(); }
    const a = (135 + clamp(P / max, 0, 1.02) * 270) * Math.PI / 180; g.strokeStyle = '#c11'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
    txt(g, 'bar', x, y + r * 0.45, { size: 11, c: '#333', a: 'center' }); if (label) txt(g, label, x, y - r - 8, { size: 12, c: COL.mut, a: 'center', b: true });
  }
  function pipeLine(g, pts, w, col) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }

  function drawCyl(g, c, t) {
    g.fillStyle = COL.bg; g.fillRect(0, 0, 900, 520);
    // tank, pump
    g.fillStyle = '#1b2850'; g.fillRect(40, 330, 110, 140); g.fillStyle = COL.water; g.fillRect(42, 330 + 140 * (0.25 + 0.4 * (1 - c.filled * 0.5)), 106, 140 * (0.75 - 0.4 * (1 - c.filled * 0.5)) - 2); txt(g, L('Clean water', 'Eau propre'), 95, 488, { a: 'center', c: COL.mut, size: 12 });
    pipeLine(g, [[150, 440], [186, 440]], 5, COL.line); pipeLine(g, [[220, 386], [220, 110], [600, 110], [600, 150]], 5, COL.line);
    g.fillStyle = '#2f6fb5'; g.beginPath(); g.arc(220, 420, 34, 0, 7); g.fill(); const lev = c.pumping && !c.isolated ? Math.sin(t * 14) * 0.5 : 0; g.save(); g.translate(220, 395); g.rotate(-0.5 + lev); g.fillStyle = '#5c6675'; g.fillRect(-4, -60, 8, 60); g.restore(); txt(g, L('Test pump', 'Pompe d’épreuve'), 220, 475, { a: 'center', c: COL.mut, size: 12 });
    // valves
    const valve = (x, y, open, lab) => { g.fillStyle = open ? COL.ok : COL.red; g.beginPath(); g.moveTo(x - 10, y - 9); g.lineTo(x + 10, y + 9); g.lineTo(x + 10, y - 9); g.lineTo(x - 10, y + 9); g.closePath(); g.fill(); txt(g, lab, x, y - 14, { a: 'center', size: 11, c: COL.mut }); };
    valve(220, 300, !c.isolated, 'V-01'); valve(470, 110, c.bleeding, L('bleed', 'purge')); valve(540, 110, !!c.lifted, 'PSV');
    // gauge
    pipeLine(g, [[330, 110], [330, 150]], 4, COL.line); gaugeFace(g, 330, 230, 78, c.P, c.range, c.ph, L('Master gauge PI-01', 'Manomètre maître PI-01'));
    // jacket and cylinder
    g.strokeStyle = '#9fc4ef'; g.lineWidth = 3; g.strokeRect(520, 150, 160, 330); g.fillStyle = 'rgba(70,160,235,' + (0.08 + 0.3 * c.filled) + ')'; g.fillRect(522, 150 + 330 * (1 - c.filled), 156, 330 * c.filled); g.fillStyle = '#39465f'; g.fillRect(510, 142, 180, 14);
    const sw = 70 * (1 + 0.05 * c.burette / Math.max(1, c.Eat)); g.fillStyle = COL.red; g.beginPath(); if (g.roundRect) g.roundRect(600 - sw / 2, 185, sw, 280, 32); else g.rect(600 - sw / 2, 185, sw, 280); g.fill(); g.fillStyle = '#aab4c3'; g.fillRect(592, 156, 16, 30);
    txt(g, 'CO₂', 600, 320, { a: 'center', b: true, size: 18 }); txt(g, c.serial, 600, 342, { a: 'center', size: 12 });
    c.bubbles.forEach((b) => { g.strokeStyle = 'rgba(230,245,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(600 + b.x * 0.6, 450 - b.y, 4, 0, 7); g.stroke(); });
    txt(g, L('Water jacket', 'Enceinte d’eau'), 600, 500, { a: 'center', c: COL.mut, size: 12 });
    // burette
    pipeLine(g, [[680, 455], [760, 455], [760, 470]], 4, COL.line); const top = 60, bot = 470, cap = Math.max(120, Math.ceil(c.Eat * 1.25 / 20) * 20);
    g.strokeStyle = '#9fc4ef'; g.lineWidth = 2; g.strokeRect(750, top, 22, bot - top); const h = clamp(c.burette / cap, 0, 1) * (bot - top); g.fillStyle = '#4aa3ff'; g.fillRect(752, bot - h, 18, h);
    for (let v = 0; v <= cap; v += 10) { const y = bot - v / cap * (bot - top); g.strokeStyle = '#9fc4ef'; g.lineWidth = 1; g.beginPath(); g.moveTo(772, y); g.lineTo(v % 20 ? 778 : 784, y); g.stroke(); if (v % 20 === 0) txt(g, String(v), 790, y + 4, { size: 11, c: COL.mut }); }
    txt(g, L('Burette, cm³', 'Burette, cm³'), 761, 46, { a: 'center', c: COL.mut, size: 12, b: true });
    txt(g, `${nf(c.burette, 1)} cm³`, 742, bot - h + 4, { size: 14, b: true, c: COL.warn, a: 'right' });
    // headline
    txt(g, `${nf(c.P, 1)} bar`, 330, 345, { a: 'center', size: 22, b: true, c: c.P > c.ph * 1.02 ? COL.red : COL.text });
    if (c.holding) txt(g, `${L('Hold', 'Maintien')} ${Math.floor(c.holdT)} s`, 330, 372, { a: 'center', size: 14, c: c.holdT >= 30 ? COL.ok : COL.warn, b: true });
  }

  function profile(c) { const n = 40, out = []; for (let i = 0; i <= n; i++) { const u = i / n, e = Math.sin(u * Math.PI * 2.2 + 0.4) * 0.5 + Math.sin(u * Math.PI * 5.1) * 0.15; out.push([u, e]); } const ys = out.map((p) => p[1]), mn = Math.min(...ys), mx = Math.max(...ys); return out.map(([u, e]) => [u, (e - mn) / (mx - mn)]); }
  function drawPipe(g, c, t) {
    g.fillStyle = COL.bg; g.fillRect(0, 0, 900, 520); if (!c.prof) c.prof = profile(c);
    const X = (u) => 90 + u * 780, Y = (e) => 250 - e * 160, pts = c.prof.map(([u, e]) => [X(u), Y(e)]);
    g.fillStyle = '#3a3122'; g.beginPath(); g.moveTo(X(0), 300); pts.forEach((p) => g.lineTo(p[0], p[1] + 14)); g.lineTo(X(1), 300); g.closePath(); g.fill();
    pipeLine(g, pts, 12, '#58606d');
    // water fill / dewatering
    const k = c.dewater > 0 ? c.dewater : c.fill, n = Math.max(1, Math.round(k * (pts.length - 1)));
    if (c.dewater > 0) pipeLine(g, pts.slice(n - 1), 7, 'rgba(90,175,245,.95)'); else if (c.fill > 0) pipeLine(g, pts.slice(0, n + 1), 7, 'rgba(90,175,245,.95)');
    if ((c.fill > 0 && c.fill < 1) || (c.dewater > 0 && c.dewater < 1)) { const p = pts[Math.min(pts.length - 1, n)]; g.fillStyle = c.dewater > 0 ? '#e0792b' : COL.red; g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.fill(); }
    // high and low points, vents
    let hi = 0, lo = 0; c.prof.forEach((p, i) => { if (p[1] > c.prof[hi][1]) hi = i; if (p[1] < c.prof[lo][1]) lo = i; });
    [hi, pts.length - 1].forEach((i) => { const p = pts[i]; g.strokeStyle = '#aab4c3'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1] - 6); g.lineTo(p[0], p[1] - 34); g.stroke(); g.fillStyle = c.ventsClosed ? COL.red : COL.ok; g.fillRect(p[0] - 6, p[1] - 30, 12, 9); if (c.filling && !c.ventsClosed) for (let b = 0; b < 3; b++) { const yy = p[1] - 40 - ((t * 30 + b * 12) % 36); g.strokeStyle = 'rgba(230,245,255,.8)'; g.beginPath(); g.arc(p[0] + Math.sin(t * 3 + b) * 4, yy, 3, 0, 7); g.stroke(); } });
    txt(g, L(`High point · ${nf(c.P, 1)} bar`, `Point haut · ${nf(c.P, 1)} bar`), pts[hi][0], pts[hi][1] - 46, { a: 'center', b: true, c: '#7cc4ff' });
    txt(g, L(`Low point · ${nf(c.P + PH().BAR_PER_M * c.dh, 1)} bar`, `Point bas · ${nf(c.P + PH().BAR_PER_M * c.dh, 1)} bar`), pts[lo][0], pts[lo][1] + 36, { a: 'center', b: true, c: '#ff9a7a' });
    txt(g, `Δh ${c.dh} m · ${nf(c.len, 1)} km · ${c.pipe.D} × ${nf(c.pipe.t, 1)} ${c.pipe.g}`, 90, 30, { c: COL.mut, size: 13 });
    // pump and gauge on the left
    g.fillStyle = '#2f6fb5'; g.fillRect(24, Y(c.prof[0][1]) - 14, 44, 28); txt(g, L('Pump', 'Pompe'), 46, Y(c.prof[0][1]) + 30, { a: 'center', size: 11, c: COL.mut });
    gaugeFace(g, 50, 110, 40, c.P, c.tp > 100 ? 250 : 160, c.tp, null);
    // chart panel
    g.fillStyle = '#f7f6ef'; g.fillRect(40, 330, 520, 170); g.strokeStyle = 'rgba(40,90,160,.25)'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(40 + i * 65, 330); g.lineTo(40 + i * 65, 500); g.stroke(); } for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(40, 330 + i * 42.5); g.lineTo(560, 330 + i * 42.5); g.stroke(); }
    txt(g, L('Pressure (red) · pipe temperature (blue) · 4 h', 'Pression (rouge) · température du tube (bleu) · 4 h'), 48, 348, { size: 12, c: '#333', b: true });
    if (c.chart.length > 1) { const p0 = c.P0 || c.tp, span = Math.max(2, Math.abs(c.k * c.dT) * 2 + 4); g.strokeStyle = '#c22'; g.lineWidth = 2.5; g.beginPath(); c.chart.forEach(([h, P], i) => { const x = 40 + h / 4 * 520, y = 400 - (P - p0) / span * 140; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.strokeStyle = '#1b6db5'; g.beginPath(); c.chart.forEach(([h, , T], i) => { const x = 40 + h / 4 * 520, y = 440 - T * 18; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
    // P-V panel
    g.fillStyle = '#101a3c'; g.fillRect(580, 330, 290, 170); g.strokeStyle = COL.mut; g.lineWidth = 1; g.strokeRect(580, 330, 290, 170); txt(g, L('Pressure-volume air check', 'Contrôle d’air pression-volume'), 590, 348, { size: 12, c: COL.mut, b: true });
    const pmax = c.tp * 0.36, vmax = PH().addVol(c.V, pmax, c.pipe.D, c.pipe.t) * 1.55, PX = (v) => 600 + v / vmax * 250, PY = (p) => 485 - p / pmax * 120;
    g.setLineDash([6, 5]); g.strokeStyle = '#8fb3e6'; g.beginPath(); g.moveTo(PX(0), PY(0)); g.lineTo(PX(PH().addVol(c.V, pmax, c.pipe.D, c.pipe.t)), PY(pmax)); g.stroke(); g.setLineDash([]);
    c.pv.forEach(([p, v]) => { g.fillStyle = COL.warn; g.beginPath(); g.arc(PX(v), PY(p), 4.5, 0, 7); g.fill(); });
    txt(g, L('litres added →', 'litres ajoutés →'), 860, 497, { size: 11, c: COL.mut, a: 'right' });
  }

  function frame() {
    if (!ui || !st) return; const t = now(), dt = Math.min(0.1, t - (st.last || t)); st.last = t; tick(dt);
    const cv = ui.cv, g = cv.getContext('2d'), v = view(cv); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = COL.bg; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(v.s, 0, 0, v.s, v.ox, v.oy);
    if (st.mode === 'cyl') drawCyl(g, st, t); else drawPipe(g, st, t);
    renderRead(); raf = requestAnimationFrame(frame);
  }

  /* ======================= panels ======================= */
  function renderSteps() { ui.steps.innerHTML = steps().map((s, k) => `<li class="${st.done || k < st.i ? 'done' : k === st.i ? 'now' : ''}">${k + 1}. ${esc(T2(s.t))}</li>`).join(''); }
  function renderLog() { ui.log.innerHTML = st.log.slice(0, 30).map((l) => `<div class="${l.cls}">${esc(l.msg)}</div>`).join(''); }
  let lastRead = '';
  function renderRead() {
    const c = st, h = c.mode === 'cyl'
      ? `<span>${L('Pressure', 'Pression')} <b>${nf(c.P, 1)} bar</b></span><span>${L('Test pressure', 'Épreuve')} <b>${c.ph} bar</b></span><span>${L('Burette', 'Burette')} <b>${nf(c.burette, 1)} cm³</b></span><span>${L('Penalties', 'Pénalités')} <b>${st.pen}</b></span>`
      : `<span>${L('High point', 'Point haut')} <b>${nf(c.P, 1)} bar</b></span><span>${L('Target', 'Cible')} <b>${nf(c.tp, 1)} bar</b></span><span>${L('Low point', 'Point bas')} <b>${nf(c.P + PH().BAR_PER_M * c.dh, 1)} bar</b></span><span>${L('Penalties', 'Pénalités')} <b>${st.pen}</b></span>`;
    if (h !== lastRead) { ui.read.innerHTML = h; lastRead = h; }
  }

  function start(mode) {
    st = Object.assign(mode === 'pipe' ? newPipeline() : newCylinder(), { i: 0, pen: 0, mistakes: [], log: [], done: false, last: 0 });
    ui.body.querySelectorAll('[data-hy-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hyMode === mode)));
    log('info', mode === 'cyl' ? L('New job: requalify a CO₂ fire-suppression cylinder.', 'Nouveau travail : requalifier une bouteille d’extinction CO₂.') : L('New job: strength test a buried crude oil line section.', 'Nouveau travail : essai de résistance d’une section de ligne de brut enterrée.'));
    renderSteps(); renderTask();
  }

  function open(mode) {
    if (!window.CYLAB) return; style();
    const sh = window.CYLAB.shell({ cls: 'cyhy', title: '💧 ' + L('Hydrostatic test simulator', 'Simulateur d’épreuve hydrostatique'), sub: L('Cylinders and pipelines · animated, step by step · training only', 'Bouteilles et canalisations · animé, pas à pas · formation uniquement') });
    sh.body.innerHTML = `<div class="cyhy-tabs"><button type="button" data-hy-mode="cyl" aria-pressed="false">🧯 ${L('CO₂ cylinder · water jacket', 'Bouteille CO₂ · enceinte d’eau')}</button><button type="button" data-hy-mode="pipe" aria-pressed="false">🛢 ${L('Pipeline section · B31.4', 'Section de canalisation · B31.4')}</button><button type="button" data-hy-course="1">🎖 ${L('Course', 'Cours')}</button>${window.CYFILM ? `<button type="button" data-hy-film="1">🎬 ${L('3D video', 'Vidéo 3D')}</button>` : ''}<button type="button" data-hy-file="1">📄 ${L('Technical file', 'Fiche technique')}</button></div>
<div class="cyhy-main"><div><div class="cyhy-stage"><canvas aria-label="${L('Animated test rig', 'Montage d’épreuve animé')}" role="img"></canvas></div><div class="cyhy-read"></div></div><div class="cyhy-side"><ol class="cyhy-steps"></ol><div class="cyhy-task"></div><div class="cyhy-log" aria-live="polite"></div></div></div>`;
    ui = { dlg: sh.dlg, body: sh.body, cv: sh.body.querySelector('canvas'), task: sh.body.querySelector('.cyhy-task'), steps: sh.body.querySelector('.cyhy-steps'), log: sh.body.querySelector('.cyhy-log'), read: sh.body.querySelector('.cyhy-read') };
    const pumpOn = (on) => { if (st) { st.pumping = on; const b = ui.task.querySelector('[data-hy-pump]'); if (b) b.classList.toggle('on', on); } };
    sh.body.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-hy-pump]')) { e.preventDefault(); pumpOn(true); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => sh.body.addEventListener(ev, (e) => { if (ev !== 'pointerleave' || e.target.closest('[data-hy-pump]')) pumpOn(false); }, true));
    sh.body.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('[data-hy-pump]')) { e.preventDefault(); pumpOn(true); } });
    sh.body.addEventListener('keyup', (e) => { if (e.target.closest('[data-hy-pump]')) pumpOn(false); });
    sh.body.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.hyMode) return start(d.hyMode);
      if (d.hyNew) return start(st.mode);
      if (d.hyCourse) { sh.close(); if (window.CYPRO) window.CYPRO.open('HT'); return; }
      if (d.hyFilm) { sh.close(); if (window.CYPRO && window.CYPRO.openFilm) window.CYPRO.openFilm('HT', 0); return; }
      if (d.hyFile) { window.open('/documents/co2-hydrotest/', '_blank', 'noopener'); return; }
      if (d.hyOpt != null && st.onOpt) { const f = st.onOpt; st.onOpt = null; f(Number(d.hyOpt)); return; }
      if (d.hyAct && st.onAct) st.onAct(d.hyAct);
    });
    sh.dlg.addEventListener('close', () => { cancelAnimationFrame(raf); raf = 0; ui = null; st = null; });
    start(mode === 'pipe' ? 'pipe' : 'cyl');
    raf = requestAnimationFrame(frame);
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'hydro-sim' } }));
  }

  window.CYHYDRO = { open, state: () => st && { mode: st.mode, step: steps()[st.i] && steps()[st.i].id, P: st.P, target: st.mode === 'cyl' ? st.ph : st.tp, pen: st.pen, fault: st.fault, done: st.done, score: st.score } };
  if (window.CYLAB) window.CYLAB.register({ icon: '💧', available: () => true, open: () => open('cyl'), title: () => L('Hydrostatic test simulator', 'Simulateur d’épreuve hydrostatique'), desc: () => L('Animated: CO₂ cylinder in a water jacket and a pipeline section, hidden faults, score', 'Animé : bouteille CO₂ en enceinte d’eau et section de canalisation, défauts cachés, score') });
  void reduced; void ro;
}());
