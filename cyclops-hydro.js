/* CYCLOPS hydrostatic testing centre (APVG): one place for everything about the hydrotest.
   - Course: purpose, test pressure rules, preparation, gauges and relief, temperature, water, filling and venting,
     staged pressurisation, hold and examination, depressurising and draining, pneumatic versus hydrostatic, records.
   - Simulator: a complete fictional test on a P&ID-style schematic — preparation decisions, fill and vent,
     staged pressurisation, hold with a pressure chart, close examination, decision, depressurise and drain — scored
     with a debrief, sent to the training record (kind "sim", APVG) like the other simulators.
   - Calculators: three hydrotest calculators added to the engineering workspace (water volume and weight, pressure
     change with temperature, stored energy hydro vs pneumatic) plus links to the existing pressure calculators.
   - Test record: a real form (saved on this device, printable) with consistency checks on what the user typed.
   - Quiz: 12 questions with explanations.
   Code rules are shown "as commonly taught — verify the edition"; limits set by procedures are stated as such.
   Training material: the simulator's jobs and results are fictional, and nothing here is a certification.
   window.CYHYDRO = { open(tab) } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = (v, n) => { if (!isFinite(v)) return '—'; const s = Number(v).toFixed(n == null ? 1 : n); return L(s, s.replace('.', ',')); };
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const KEY_REC = 'cyclops-hydro-records-v1', KEY_BEST = 'cyclops-hydro-best-v1';
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? d : v; } catch { return d; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const VERIFY = ['As commonly taught — verify the edition of the code and regulation that govern your equipment.', 'Tel qu’enseigné couramment — vérifiez l’édition du code et de la réglementation applicables à votre équipement.'];

  /* ============================ calculators added to the engineering workspace ============================ */
  // water: [temperature °C, volumetric expansion β (1/°C), compressibility κ (1/Pa)] — usual physical tables
  const WATER = { 10: [0.88e-4, 4.78e-10], 20: [2.07e-4, 4.59e-10], 30: [3.03e-4, 4.48e-10], 40: [3.85e-4, 4.42e-10] };
  const CALCS = [
    { id: 'hydro-water', area: 'APVG', icon: '🚰', t: ['Hydrotest: water volume, weight and fill time', 'Épreuve : volume d’eau, poids et temps de remplissage'],
      intro: ['How much water a cylindrical vessel with two 2:1 ellipsoidal heads holds, the load on the supports when full, and how long the fill takes.', 'Quantité d’eau d’un réservoir cylindrique à deux fonds elliptiques 2:1, charge sur les supports une fois plein, et durée du remplissage.'],
      inputs: [{ k: 'D', l: ['Inside diameter D', 'Diamètre intérieur D'], v: 1.2, u: 'm' }, { k: 'Ls', l: ['Shell length (tangent to tangent)', 'Longueur de virole (entre lignes de tangence)'], v: 4, u: 'm' }, { k: 'me', l: ['Empty weight of the vessel', 'Poids à vide du réservoir'], v: 2.5, u: 't' }, { k: 'q', l: ['Fill pump flow', 'Débit de la pompe de remplissage'], v: 200, u: 'L/min' }],
      run: ({ D, Ls, me, q }) => { const vs = Math.PI / 4 * D * D * Ls, vh = Math.PI * D * D * D / 24, V = vs + 2 * vh, mw = V * 1.0; return { steps: [
        [L('Shell volume', 'Volume de la virole'), 'π ÷ 4 × D² × L', `π ÷ 4 × ${f(D, 2)}² × ${f(Ls, 2)}`, f(vs, 3) + ' m³'],
        [L('One 2:1 head', 'Un fond 2:1'), 'π D³ ÷ 24', `π × ${f(D, 2)}³ ÷ 24`, f(vh, 3) + ' m³'],
        [L('Total water', 'Eau totale'), 'V = shell + 2 heads', `${f(vs, 3)} + 2 × ${f(vh, 3)}`, f(V, 3) + ' m³ = ' + f(V * 1000, 0) + ' L'],
        [L('Water mass', 'Masse d’eau'), '1 t per m³', `${f(V, 3)} × 1`, f(mw, 2) + ' t'],
        [L('Total on the supports', 'Total sur les supports'), 'empty + water', `${f(me, 2)} + ${f(mw, 2)}`, f(me + mw, 2) + ' t (' + f((me + mw) * 9.81, 1) + ' kN)'],
        [L('Fill time', 'Durée de remplissage'), 'V ÷ Q', `${f(V * 1000, 0)} L ÷ ${f(q, 0)} L/min`, f(V * 1000 / q, 0) + ' min']] }; },
      why: ['Equipment designed for gas or vapour (and its supports, foundation, saddles, skirt) may never have been designed to carry a vessel full of water: check before filling. Nozzles and the water in pipework are not included here.', 'Un équipement conçu pour du gaz ou de la vapeur (et ses supports, fondation, berceaux, jupe) n’a peut-être jamais été prévu pour être plein d’eau : vérifiez avant de remplir. Les piquages et l’eau des tuyauteries ne sont pas comptés ici.'] },
    { id: 'hydro-temp', area: 'APVG', icon: '🌡', t: ['Hydrotest: pressure change with temperature', 'Épreuve : variation de pression avec la température'],
      intro: ['In a vessel completely full of water (no air), a small temperature change moves the pressure a lot. This estimates how much, for a thin cylinder.', 'Dans un réservoir complètement plein d’eau (sans air), une petite variation de température change beaucoup la pression. Estimation pour un cylindre mince.'],
      inputs: [{ k: 'tw', l: ['Water temperature', 'Température de l’eau'], v: '20', o: [['10', ['10 °C', '10 °C']], ['20', ['20 °C', '20 °C']], ['30', ['30 °C', '30 °C']], ['40', ['40 °C', '40 °C']]] }, { k: 'D', l: ['Inside diameter D', 'Diamètre intérieur D'], v: 1000, u: 'mm' }, { k: 't', l: ['Wall thickness t', 'Épaisseur t'], v: 10, u: 'mm' }, { k: 'dT', l: ['Temperature change ΔT', 'Variation de température ΔT'], v: -1, u: '°C' }, { k: 'E', l: ['Young’s modulus E (steel ≈ 200)', 'Module d’Young E (acier ≈ 200)'], v: 200, u: 'GPa' }],
      run: ({ tw, D, t, dT, E }) => { const w = WATER[String(Math.round(num(tw)))] || WATER[20], b = w[0], k = w[1], a = 12e-6, nu = 0.3, c = D * (5 - 4 * nu) / (4 * t * E * 1e9), dPdT = (b - 3 * a) / (k + c) / 1e5; return { steps: [
        [L('Water expansion β and compressibility κ', 'Dilatation β et compressibilité κ de l’eau'), L('tables at ', 'tables à ') + f(num(tw), 0) + ' °C', '—', `β = ${(b * 1e4).toFixed(2)}×10⁻⁴ /°C · κ = ${(k * 1e10).toFixed(2)}×10⁻¹⁰ /Pa`],
        [L('Vessel stretch per pascal (closed thin cylinder)', 'Dilatation du réservoir par pascal (cylindre mince fermé)'), 'D (5 − 4ν) ÷ (4 t E)', `${f(D, 0)} × 3.8 ÷ (4 × ${f(t, 1)} × ${f(E, 0)}×10⁹)`, (c * 1e10).toFixed(2) + '×10⁻¹⁰ /Pa'],
        [L('Pressure change per °C', 'Variation de pression par °C'), 'dP/dT = (β − 3α) ÷ (κ + D(5−4ν) ÷ 4tE)', `(${(b * 1e4).toFixed(2)} − 0.36)×10⁻⁴ ÷ ${((k + c) * 1e10).toFixed(2)}×10⁻¹⁰`, f(dPdT, 2) + ' bar/°C'],
        [L('Pressure change for ΔT', 'Variation de pression pour ΔT'), 'ΔP = dP/dT × ΔT', `${f(dPdT, 2)} × ${f(dT, 1)}`, (dPdT * dT >= 0 ? '+' : '') + f(dPdT * dT, 2) + ' bar']] }; },
      why: ['This is why the hold is done when temperatures are stable (no sun on one side, no cold water still warming up), and why a small pressure drop must be compared with the temperature record before calling it a leak. Trapped air, nozzles and flanges make the real value smaller; steel α = 12×10⁻⁶ /°C, ν = 0.3.', 'C’est pourquoi le maintien se fait à température stable (pas de soleil d’un côté, pas d’eau froide qui se réchauffe), et pourquoi une petite chute de pression doit être comparée à l’enregistrement de température avant de conclure à une fuite. L’air piégé, les piquages et les brides rendent la valeur réelle plus faible ; acier α = 12×10⁻⁶ /°C, ν = 0,3.'] },
    { id: 'hydro-energy', area: 'APVG', icon: '💥', t: ['Stored energy: hydrostatic versus pneumatic test', 'Énergie stockée : épreuve hydraulique ou pneumatique'],
      intro: ['The energy released if the equipment ruptured at test pressure, with water and with air. This is why pneumatic tests need special precautions.', 'L’énergie libérée si l’équipement se rompait à la pression d’épreuve, avec de l’eau et avec de l’air. C’est pourquoi l’épreuve pneumatique demande des précautions spéciales.'],
      inputs: [{ k: 'V', l: ['Internal volume', 'Volume intérieur'], v: 2, u: 'm³' }, { k: 'Ph', l: ['Hydrostatic test pressure (gauge)', 'Pression d’épreuve hydraulique (relative)'], v: 13, u: 'bar' }, { k: 'Pp', l: ['Pneumatic test pressure (gauge)', 'Pression d’épreuve pneumatique (relative)'], v: 11, u: 'bar' }],
      run: ({ V, Ph, Pp }) => { const Kw = 2.2e9, Eh = Math.pow(Ph * 1e5, 2) * V / (2 * Kw), Pa = 1.01325e5, Pabs = Pp * 1e5 + Pa, Eg = Pabs * V / 0.4 * (1 - Math.pow(Pa / Pabs, 0.4 / 1.4)), tnt = Eg / 4.184e6; return { steps: [
        [L('Water (compression energy)', 'Eau (énergie de compression)'), 'E = P² V ÷ (2 K), K = 2.2 GPa', `(${f(Ph, 1)}×10⁵)² × ${f(V, 2)} ÷ (2 × 2.2×10⁹)`, f(Eh / 1000, 2) + ' kJ'],
        [L('Air (isentropic expansion, γ = 1.4)', 'Air (détente isentropique, γ = 1,4)'), 'E = P V ÷ (γ−1) × [1 − (Pa ÷ P)^((γ−1)/γ)]', `${f(Pabs / 1e5, 2)} bar abs × ${f(V, 2)} m³ ÷ 0.4 × […]`, f(Eg / 1e6, 2) + ' MJ'],
        [L('TNT equivalent of the air test', 'Équivalent TNT de l’épreuve à l’air'), 'E ÷ 4.184 MJ/kg', `${f(Eg / 1e6, 2)} ÷ 4.184`, f(tnt, 2) + ' kg TNT'],
        [L('Air ÷ water', 'Air ÷ eau'), 'E_air ÷ E_water', `${f(Eg / 1000, 0)} ÷ ${f(Eh / 1000, 2)}`, '× ' + f(Eg / Eh, 0)]] }; },
      why: ['Water stores almost nothing because it hardly compresses: a failure in a hydrotest usually just leaks. Gas stores hundreds to thousands of times more energy, so a pneumatic test is used only when a hydrotest is not practicable, with approval, prior NDT, staged pressure and a large exclusion zone. The formula is the usual isentropic one; the exclusion distance itself comes from your procedure.', 'L’eau ne stocke presque rien car elle se comprime très peu : une rupture en épreuve hydraulique donne en général une fuite. Un gaz stocke des centaines à des milliers de fois plus d’énergie : l’épreuve pneumatique n’est utilisée que si l’épreuve hydraulique est impossible, avec accord, CND préalables, montée par paliers et grande zone d’exclusion. La formule est la formule isentropique usuelle ; la distance d’exclusion vient de votre procédure.'] }
  ];
  if (window.CYWORK && Array.isArray(window.CYWORK.CALCS)) CALCS.forEach((c) => { if (!window.CYWORK.CALCS.some((x) => x.id === c.id)) window.CYWORK.CALCS.push(c); });

  /* ============================ course ============================ */
  const profile = (tp) => `<svg viewBox="0 0 640 190" class="cyhy-prof" role="img" aria-label="${esc(L('Typical pressure–time profile of a hydrotest', 'Profil pression–temps typique d’une épreuve'))}">
<line x1="40" y1="160" x2="630" y2="160" stroke="#5d74b3"/><line x1="40" y1="10" x2="40" y2="160" stroke="#5d74b3"/>
<line x1="40" y1="40" x2="630" y2="40" stroke="#e0a526" stroke-dasharray="4 4"/><text x="46" y="34" fill="#ffd27a" font-size="11">${L('Test pressure', 'Pression d’épreuve')}${tp ? ' ' + tp : ''}</text>
<line x1="40" y1="76" x2="630" y2="76" stroke="#3da9ff" stroke-dasharray="3 5"/><text x="420" y="72" fill="#9ed0ff" font-size="11">${L('Examination ≥ test ÷ 1.3', 'Examen ≥ épreuve ÷ 1,3')}</text>
<polyline fill="none" stroke="#7de2b5" stroke-width="3" points="40,160 80,160 120,100 160,100 185,88 205,88 228,76 248,76 270,64 290,64 312,52 330,52 350,40 450,40 475,76 560,76 600,160 630,160"/>
<g fill="#aebbe3" font-size="10.5"><text x="44" y="176">${L('fill & vent', 'remplir, purger')}</text><text x="118" y="118">${L('50 %', '50 %')}</text><text x="186" y="176">${L('steps, check each', 'paliers, contrôle')}</text><text x="360" y="58">${L('hold — pump isolated', 'maintien — pompe isolée')}</text><text x="470" y="96">${L('close examination', 'examen rapproché')}</text><text x="540" y="176">${L('vent open, drain', 'évent ouvert, vidange')}</text></g></svg>`;
  const COURSE = [
    { t: ['1 · What a hydrotest proves', '1 · Ce que prouve une épreuve hydraulique'], b: [
      `<p>A hydrostatic test fills the equipment with water and raises the pressure above the design pressure for a set time. It shows that the equipment is <b>strong</b> (no rupture, no visible permanent deformation) and <b>tight</b> (no leak).</p><ul><li><b>When:</b> after fabrication, after a repair or alteration of pressure parts, and periodically when the national regulation requires it.</li><li><b>Why water:</b> water hardly compresses, so very little energy is stored. If something fails the pressure falls at once and water escapes — it does not explode like a gas.</li><li>It complements visual inspection and NDT; it does not replace them. A vessel can pass a hydrotest and still contain flaws.</li></ul>${profile()}`,
      `<p>Une épreuve hydraulique remplit l’équipement d’eau et monte la pression au-dessus de la pression de calcul pendant un temps fixé. Elle montre que l’équipement est <b>résistant</b> (pas de rupture, pas de déformation permanente visible) et <b>étanche</b> (pas de fuite).</p><ul><li><b>Quand :</b> après fabrication, après réparation ou modification de parties sous pression, et périodiquement quand la réglementation nationale l’exige.</li><li><b>Pourquoi l’eau :</b> l’eau se comprime très peu, donc très peu d’énergie est stockée. En cas de rupture, la pression tombe aussitôt et l’eau s’échappe — pas d’explosion comme avec un gaz.</li><li>Elle complète l’examen visuel et les CND ; elle ne les remplace pas. Un réservoir peut réussir l’épreuve et contenir des défauts.</li></ul>${profile()}`] },
    { t: ['2 · Test pressure', '2 · Pression d’épreuve'], b: [
      `<ul><li><b>ASME VIII Div. 1, UG-99(b):</b> 1.3 × MAWP × LSR (lowest ratio of allowable stress at test temperature ÷ at design temperature).</li><li><b>PED 2014/68/EU, Annex I 7.4:</b> the greater of 1.25 × PS × ratio and 1.43 × PS.</li><li><b>ASME B31.3, 345.4 (process piping):</b> 1.5 × design pressure × (St ÷ S), with limits.</li><li><b>Algeria, oil and gas, decree 21-261 (13 June 2021), Art. 27 and 29:</b> water at least <b>150 % of the PMA</b>, with no part above 90 % of its yield strength; gas at least 110 %, only with the agreement of the ARH. At requalification, never above the factory test pressure (Art. 42).</li><li><b>Algeria, other sectors, decree 90-245 (as cited in CYCLOPS):</b> 1.5 × PS — check the current text and the requirements of the inspection authority.</li><li>The test pressure is read at the <b>top</b>. The bottom sees the extra water column ≈ <b>0.0981 bar per metre</b>: on tall columns check that the bottom is not over-stressed.</li><li>The code also limits the maximum (no visible permanent deformation, membrane stress limits): never go above the test pressure.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`,
      `<ul><li><b>ASME VIII div. 1, UG-99(b) :</b> 1,3 × PMS × LSR (plus petit rapport contrainte admissible à la température d’essai ÷ à la température de calcul).</li><li><b>DESP 2014/68/UE, annexe I 7.4 :</b> la plus grande de 1,25 × PS × rapport et 1,43 × PS.</li><li><b>ASME B31.3, 345.4 (tuyauteries) :</b> 1,5 × pression de calcul × (St ÷ S), avec limites.</li><li><b>Algérie, hydrocarbures, décret 21-261 (13 juin 2021), art. 27 et 29 :</b> à l’eau au moins <b>150 % de la PMA</b>, aucune partie au-dessus de 90 % de sa limite d’élasticité ; au gaz au moins 110 %, seulement avec l’accord de l’ARH. En requalification, jamais au-dessus de l’épreuve en usine (art. 42).</li><li><b>Algérie, autres secteurs, décret 90-245 (tel que cité dans CYCLOPS) :</b> 1,5 × PS — vérifiez le texte en vigueur et les exigences de l’organisme d’inspection.</li><li>La pression d’épreuve se lit en <b>haut</b>. Le bas subit en plus la colonne d’eau ≈ <b>0,0981 bar par mètre</b> : sur les colonnes hautes, vérifiez que le bas n’est pas surchargé.</li><li>Le code limite aussi le maximum (pas de déformation permanente visible, limites de contrainte de membrane) : ne dépassez jamais la pression d’épreuve.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`] },
    { t: ['3 · Preparing the test', '3 · Préparer l’épreuve'], b: [
      `<ul><li>Written procedure, work permit and the design data (nameplate, MAWP, MDMT, test pressure basis).</li><li>All welding, post-weld heat treatment and NDT finished — the test comes after PWHT.</li><li>Welds left <b>bare, clean and dry</b> so a weep can be seen (no paint or insulation on them before the test, unless the procedure allows it).</li><li><b>Supports and foundation</b> checked for the weight of water (see the water-weight calculator).</li><li>Items that must not be tested are removed or isolated: <b>safety valves</b> (removed and blinded, or gagged only if the procedure allows), bursting discs, instruments, expansion bellows. Blinds and test closures rated for the test pressure.</li><li><b>Exclusion zone</b>: barriers, signs, only necessary people; nobody in front of flanges, plugs or blinds during pressurisation.</li></ul>`,
      `<ul><li>Procédure écrite, permis de travail et données de calcul (plaque, PMS, TMin, base de la pression d’épreuve).</li><li>Soudage, traitement thermique après soudage et CND terminés — l’épreuve vient après le TTAS.</li><li>Soudures laissées <b>nues, propres et sèches</b> pour voir un suintement (ni peinture ni calorifuge avant l’épreuve, sauf si la procédure le permet).</li><li><b>Supports et fondation</b> vérifiés pour le poids de l’eau (voir le calculateur de poids d’eau).</li><li>Ce qui ne doit pas être éprouvé est déposé ou isolé : <b>soupapes</b> (déposées et obturées, ou bloquées seulement si la procédure le permet), disques de rupture, instruments, compensateurs. Obturateurs et fermetures provisoires adaptés à la pression d’épreuve.</li><li><b>Zone d’exclusion</b> : barrières, panneaux, seulement le personnel nécessaire ; personne devant les brides, bouchons ou obturateurs pendant la montée en pression.</li></ul>`] },
    { t: ['4 · Gauges, recorder and relief valve', '4 · Manomètres, enregistreur et soupape'], b: [
      `<ul><li><b>ASME UG-102:</b> an indicating gauge connected directly to the vessel and visible to the operator; range <b>preferably about 2 × the test pressure, never less than 1.5 × nor more than 4 ×</b>; calibrated against a standard.</li><li>Many procedures ask for <b>two gauges</b> (one on the vessel, one on the pump line) and a <b>chart recorder</b> for the hold: if the two gauges disagree, stop and find out why.</li><li>Check the <b>calibration certificate</b> is valid on the test date and the serial number matches.</li><li>A <b>relief valve on the test pump line</b>, set slightly above the test pressure as your procedure says, protects against a runaway pump.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`,
      `<ul><li><b>ASME UG-102 :</b> un manomètre raccordé directement au réservoir et visible de l’opérateur ; échelle <b>de préférence environ 2 × la pression d’épreuve, jamais moins de 1,5 × ni plus de 4 ×</b> ; étalonné par rapport à un étalon.</li><li>Beaucoup de procédures demandent <b>deux manomètres</b> (un sur le réservoir, un sur la ligne de pompe) et un <b>enregistreur</b> pour le maintien : si les deux manomètres ne concordent pas, arrêtez et cherchez pourquoi.</li><li>Vérifiez que le <b>certificat d’étalonnage</b> est valide à la date de l’épreuve et que le numéro de série correspond.</li><li>Une <b>soupape sur la ligne de la pompe d’épreuve</b>, tarée légèrement au-dessus de la pression d’épreuve selon votre procédure, protège contre l’emballement de la pompe.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`] },
    { t: ['5 · Temperature and water', '5 · Température et eau'], b: [
      `<ul><li><b>Brittle fracture:</b> ASME UG-99(h) recommends a metal temperature at least <b>17 °C (30 °F) above the MDMT</b> during the test, but it need not exceed 48 °C (120 °F); close examination is not done above 48 °C.</li><li>A vessel full of water changes pressure strongly with temperature — often <b>1 to 2 bar per °C</b> in a stiff vessel (see the calculator). Hold the pressure when temperatures are stable; record the temperature with the pressure.</li><li>Clean fresh water. <b>Austenitic stainless steel:</b> low-chloride water (limit set by your procedure) and quick draining and drying, to avoid pitting and stress-corrosion cracking.</li><li>Below 0 °C: freezing risk — antifreeze or heating only if the procedure allows.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`,
      `<ul><li><b>Rupture fragile :</b> l’ASME UG-99(h) recommande une température du métal d’au moins <b>17 °C (30 °F) au-dessus de la TMin</b> pendant l’épreuve, sans qu’il soit nécessaire de dépasser 48 °C (120 °F) ; l’examen rapproché ne se fait pas au-dessus de 48 °C.</li><li>Un réservoir plein d’eau change fortement de pression avec la température — souvent <b>1 à 2 bar par °C</b> dans un réservoir rigide (voir le calculateur). Maintenez la pression à température stable ; enregistrez la température avec la pression.</li><li>Eau douce propre. <b>Inox austénitique :</b> eau à faible teneur en chlorures (limite fixée par votre procédure), vidange et séchage rapides, contre les piqûres et la corrosion sous contrainte.</li><li>Sous 0 °C : risque de gel — antigel ou chauffage seulement si la procédure le permet.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`] },
    { t: ['6 · Filling and venting', '6 · Remplissage et purge d’air'], b: [
      `<ul><li>Open the <b>vents at the highest points</b>, then fill slowly from the <b>lowest point</b>.</li><li>Keep filling until water comes out of every vent as a <b>steady stream with no bubbles</b>; then close the vents.</li><li>Why: trapped air compresses and <b>stores energy</b> (the test becomes partly pneumatic), makes the pressure rise slowly and unsteadily, and can hide small leaks.</li><li>Let the water and metal temperatures settle before pressurising.</li></ul>`,
      `<ul><li>Ouvrez les <b>évents aux points hauts</b>, puis remplissez lentement par le <b>point bas</b>.</li><li>Continuez jusqu’à ce que l’eau sorte de chaque évent en <b>jet continu sans bulles</b> ; puis fermez les évents.</li><li>Pourquoi : l’air piégé se comprime et <b>stocke de l’énergie</b> (l’épreuve devient en partie pneumatique), la pression monte lentement et par à-coups, et de petites fuites peuvent être masquées.</li><li>Laissez les températures de l’eau et du métal se stabiliser avant de monter en pression.</li></ul>`] },
    { t: ['7 · Raising the pressure', '7 · Montée en pression'], b: [
      `<ul><li>Raise the pressure <b>slowly and in stages</b> — a common procedure: to 50 % of the test pressure, check, then steps of about 10 %, checking at each step. Your procedure gives the actual steps.</li><li>At each stage: pressure steady, both gauges agree, nothing seen from the <b>safe position</b>.</li><li>Stop at once if anything is abnormal (noise, deformation, spray, gauges disagree). Never tighten flanges or hammer anything under pressure.</li><li>Never exceed the test pressure. If the pump relief valve lifts, find out why before going on.</li></ul>`,
      `<ul><li>Montez la pression <b>lentement et par paliers</b> — une procédure courante : jusqu’à 50 % de la pression d’épreuve, contrôle, puis paliers d’environ 10 %, avec contrôle à chaque palier. Votre procédure donne les paliers réels.</li><li>À chaque palier : pression stable, les deux manomètres concordent, rien d’anormal vu depuis la <b>position sûre</b>.</li><li>Arrêtez immédiatement en cas d’anomalie (bruit, déformation, jet, manomètres en désaccord). Ne jamais resserrer une bride ni frapper sous pression.</li><li>Ne dépassez jamais la pression d’épreuve. Si la soupape de la pompe se lève, cherchez pourquoi avant de continuer.</li></ul>`] },
    { t: ['8 · Hold and close examination', '8 · Maintien et examen rapproché'], b: [
      `<ul><li><b>Isolate the pump</b> (close the valve between pump and vessel) so that any loss of pressure shows on the gauge.</li><li><b>Hold time</b>: from the code or procedure — e.g. ASME B31.3 asks at least 10 minutes for piping; for vessels it is set by the procedure or the regulation (often 30 minutes or more). Record pressure and temperature at the start and the end.</li><li>Then reduce to the examination pressure — ASME UG-99(g): <b>not less than test pressure ÷ 1.3</b> — and examine <b>all joints and connections</b> closely.</li><li><b>Acceptance:</b> no leak, no visible permanent deformation, and any pressure change explained by temperature. A leak at a temporary test closure is handled as your procedure says.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`,
      `<ul><li><b>Isolez la pompe</b> (fermez la vanne entre pompe et réservoir) pour que toute perte de pression se voie au manomètre.</li><li><b>Durée du maintien</b> : selon le code ou la procédure — par ex. l’ASME B31.3 demande au moins 10 minutes pour les tuyauteries ; pour les réservoirs elle est fixée par la procédure ou la réglementation (souvent 30 minutes ou plus). Notez pression et température au début et à la fin.</li><li>Puis réduisez à la pression d’examen — ASME UG-99(g) : <b>au moins la pression d’épreuve ÷ 1,3</b> — et examinez de près <b>tous les assemblages et raccordements</b>.</li><li><b>Acceptation :</b> pas de fuite, pas de déformation permanente visible, et toute variation de pression expliquée par la température. Une fuite sur une fermeture provisoire d’essai est traitée selon votre procédure.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`] },
    { t: ['9 · Depressurising and draining', '9 · Décompression et vidange'], b: [
      `<ul><li>Lower the pressure <b>slowly</b> to zero.</li><li><b>Open the top vent before draining.</b> Draining a closed vessel pulls a vacuum — thin vessels and tanks can be sucked in and collapse.</li><li>Drain completely and dry (corrosion, freezing, chlorides on stainless).</li><li>Remove blinds and test closures, refit safety valves with new gaskets, restore instruments, and write the record.</li></ul>`,
      `<ul><li>Descendez la pression <b>lentement</b> jusqu’à zéro.</li><li><b>Ouvrez l’évent haut avant de vidanger.</b> Vidanger un réservoir fermé crée un vide — les réservoirs minces peuvent être aspirés et s’écraser.</li><li>Vidangez complètement et séchez (corrosion, gel, chlorures sur inox).</li><li>Déposez obturateurs et fermetures provisoires, remontez les soupapes avec des joints neufs, remettez les instruments, et rédigez le procès-verbal.</li></ul>`] },
    { t: ['10 · Pneumatic test instead?', '10 · Et l’épreuve pneumatique ?'], b: [
      `<ul><li>A gas stores <b>hundreds to thousands of times more energy</b> than water at the same pressure (see the stored-energy calculator): a failure is an explosion with fragments.</li><li>Used only when a hydrotest is not practicable (supports cannot take the water, the process cannot tolerate any water, very low temperatures), with the approval required by the code and the owner.</li><li>Typical measures: lower test pressure (ASME UG-100: 1.1 × MAWP × LSR), NDT of welds beforehand, staged pressure rise, large exclusion zone, leak check with soap solution at a reduced pressure.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`,
      `<ul><li>Un gaz stocke <b>des centaines à des milliers de fois plus d’énergie</b> que l’eau à la même pression (voir le calculateur d’énergie) : une rupture est une explosion avec projections.</li><li>Utilisée seulement si l’épreuve hydraulique est impossible (supports incapables de porter l’eau, procédé qui ne tolère pas l’eau, très basses températures), avec l’accord exigé par le code et l’exploitant.</li><li>Mesures habituelles : pression d’épreuve plus faible (ASME UG-100 : 1,1 × PMS × LSR), CND des soudures avant, montée par paliers, grande zone d’exclusion, recherche de fuites à l’eau savonneuse à pression réduite.</li></ul><p class="cyhy-src">${T(VERIFY)}</p>`] },
    { t: ['11 · The test record', '11 · Le procès-verbal d’épreuve'], b: [
      `<p>A record that someone else can check later. It usually contains:</p><ul><li>equipment identification (tag, serial, nameplate), owner and location;</li><li>governing code or regulation and edition, MAWP / PS, test pressure and how it was calculated;</li><li>test medium, water and metal temperature, MDMT;</li><li>gauges and recorder: serial numbers, ranges, calibration due dates; pump relief valve setting;</li><li>hold start and end: time, pressure, temperature; examination pressure;</li><li>result (accepted / rejected), leaks or deformation found, remarks; names and signatures of the inspector and witnesses (owner, authority).</li></ul><p>Use the <b>Test record</b> tab to fill one in, check it and print it.</p>`,
      `<p>Un document que quelqu’un d’autre pourra vérifier plus tard. Il contient en général :</p><ul><li>l’identification de l’équipement (repère, n° de série, plaque), l’exploitant et le lieu ;</li><li>le code ou la réglementation applicable et son édition, PMS / PS, la pression d’épreuve et son calcul ;</li><li>le fluide d’essai, les températures de l’eau et du métal, la TMin ;</li><li>manomètres et enregistreur : numéros de série, échelles, dates de fin de validité d’étalonnage ; tarage de la soupape de la pompe ;</li><li>début et fin du maintien : heure, pression, température ; pression d’examen ;</li><li>le résultat (accepté / refusé), fuites ou déformations constatées, observations ; noms et signatures de l’inspecteur et des témoins (exploitant, autorité).</li></ul><p>Utilisez l’onglet <b>Procès-verbal</b> pour en remplir un, le vérifier et l’imprimer.</p>`] }
  ];

  /* ============================ quiz ============================ */
  const QUIZ = [
    [['Why is water used rather than air for strength tests?', 'Pourquoi utiliser l’eau plutôt que l’air pour les épreuves de résistance ?'], [['Water hardly compresses, so it stores very little energy', 'L’eau se comprime très peu, donc stocke très peu d’énergie'], ['Water is cheaper than air', 'L’eau coûte moins cher que l’air'], ['Water finds smaller leaks than any gas', 'L’eau trouve des fuites plus petites que tout gaz'], ['The codes forbid gas tests', 'Les codes interdisent les épreuves au gaz']], 0, ['If a hydrotest fails the pressure falls at once; a gas would expand violently.', 'Si une épreuve hydraulique échoue, la pression tombe aussitôt ; un gaz se détendrait violemment.']],
    [['ASME VIII-1 UG-99(b), MAWP 10 bar, stress ratio 1. Test pressure?', 'ASME VIII-1 UG-99(b), PMS 10 bar, rapport 1. Pression d’épreuve ?'], [['13 bar', '13 bar'], ['15 bar', '15 bar'], ['11 bar', '11 bar'], ['14.3 bar', '14,3 bar']], 0, ['1.3 × MAWP × LSR = 1.3 × 10 × 1 = 13 bar (verify the edition).', '1,3 × PMS × LSR = 1,3 × 10 × 1 = 13 bar (vérifiez l’édition).']],
    [['Test pressure 13 bar. Which gauge range suits UG-102 best?', 'Pression d’épreuve 13 bar. Quelle échelle de manomètre convient le mieux selon UG-102 ?'], [['0–25 bar', '0–25 bar'], ['0–16 bar', '0–16 bar'], ['0–100 bar', '0–100 bar'], ['0–14 bar', '0–14 bar']], 0, ['Preferably about 2 × test pressure, never below 1.5 × (19.5 bar) nor above 4 × (52 bar).', 'De préférence environ 2 × la pression d’épreuve, jamais moins de 1,5 × (19,5 bar) ni plus de 4 × (52 bar).']],
    [['When do you close the vents while filling?', 'Quand fermer les évents pendant le remplissage ?'], [['When water flows out of them steadily with no bubbles', 'Quand l’eau en sort en jet continu sans bulles'], ['As soon as the pump starts', 'Dès que la pompe démarre'], ['Halfway through filling', 'À mi-remplissage'], ['Vents stay open during the whole test', 'Les évents restent ouverts pendant toute l’épreuve']], 0, ['Only then is all the air out; trapped air stores energy and gives unstable readings.', 'Alors seulement tout l’air est sorti ; l’air piégé stocke de l’énergie et donne des lectures instables.']],
    [['What do you do with the vessel’s safety valve before the test?', 'Que faire de la soupape du réservoir avant l’épreuve ?'], [['Remove it and blind the connection (or gag it only if the procedure allows)', 'La déposer et obturer le piquage (ou la bloquer seulement si la procédure le permet)'], ['Leave it: it protects the test', 'La laisser : elle protège l’épreuve'], ['Set it to the test pressure', 'La tarer à la pression d’épreuve'], ['Open it fully', 'L’ouvrir en grand']], 0, ['It is set below the test pressure and would lift (and could be damaged).', 'Elle est tarée sous la pression d’épreuve et se lèverait (et pourrait être endommagée).']],
    [['Why is the pump isolated during the hold?', 'Pourquoi isoler la pompe pendant le maintien ?'], [['So any loss of pressure shows on the gauge instead of being made up by the pump', 'Pour que toute perte de pression se voie au manomètre au lieu d’être compensée par la pompe'], ['To save electricity', 'Pour économiser l’électricité'], ['Because the code forbids running pumps', 'Parce que le code interdit les pompes en marche'], ['To lower the pressure', 'Pour baisser la pression']], 0, ['A pump still connected can hide a leak completely.', 'Une pompe encore raccordée peut masquer complètement une fuite.']],
    [['ASME UG-99(g): the close examination is made at…', 'ASME UG-99(g) : l’examen rapproché se fait à…'], [['not less than test pressure ÷ 1.3', 'au moins la pression d’épreuve ÷ 1,3'], ['half the test pressure', 'la moitié de la pression d’épreuve'], ['zero pressure', 'pression nulle'], ['1.1 × test pressure', '1,1 × la pression d’épreuve']], 0, ['The pressure is reduced so the inspector can approach, but not so low that leaks stop showing.', 'On réduit pour que l’inspecteur puisse approcher, mais pas au point que les fuites ne se voient plus.']],
    [['The pressure dropped 0.6 bar during the hold; no leak found; the metal cooled 0.4 °C. Most likely?', 'La pression a baissé de 0,6 bar pendant le maintien ; aucune fuite ; le métal a refroidi de 0,4 °C. Le plus probable ?'], [['Temperature effect — repeat the hold once temperatures are stable', 'Effet de température — refaire le maintien à température stable'], ['A crack — reject the vessel', 'Une fissure — refuser le réservoir'], ['Gauge broken', 'Manomètre cassé'], ['Air in the vessel', 'Air dans le réservoir']], 0, ['A full vessel typically changes 1–2 bar per °C. Compare with the temperature record before concluding.', 'Un réservoir plein varie typiquement de 1 à 2 bar par °C. Comparez à l’enregistrement de température avant de conclure.']],
    [['What must you do before draining?', 'Que faut-il faire avant de vidanger ?'], [['Bring the pressure to zero and open the top vent', 'Ramener la pression à zéro et ouvrir l’évent haut'], ['Close all vents', 'Fermer tous les évents'], ['Restart the pump', 'Redémarrer la pompe'], ['Nothing special', 'Rien de particulier']], 0, ['Draining a closed vessel creates a vacuum that can collapse it.', 'Vidanger un réservoir fermé crée un vide qui peut l’écraser.']],
    [['ASME UG-99(h) recommends the metal temperature during the test to be…', 'L’ASME UG-99(h) recommande une température du métal pendant l’épreuve…'], [['at least 17 °C (30 °F) above the MDMT', 'd’au moins 17 °C (30 °F) au-dessus de la TMin'], ['below 0 °C', 'sous 0 °C'], ['equal to the MDMT', 'égale à la TMin'], ['above 100 °C', 'au-dessus de 100 °C']], 0, ['To keep away from brittle fracture; it need not exceed 48 °C (verify the edition).', 'Pour s’éloigner de la rupture fragile ; inutile de dépasser 48 °C (vérifiez l’édition).']],
    [['Water column: how much higher is the pressure 10 m below the top gauge?', 'Colonne d’eau : de combien la pression est-elle plus haute 10 m sous le manomètre du haut ?'], [['About 1 bar', 'Environ 1 bar'], ['About 0.1 bar', 'Environ 0,1 bar'], ['About 10 bar', 'Environ 10 bar'], ['No difference', 'Aucune différence']], 0, ['ρ g h ≈ 0.0981 bar per metre → 0.98 bar for 10 m.', 'ρ g h ≈ 0,0981 bar par mètre → 0,98 bar pour 10 m.']],
    [['Austenitic stainless vessel: what about the test water?', 'Réservoir en inox austénitique : et l’eau d’épreuve ?'], [['Low-chloride water, then drain and dry quickly', 'Eau à faible teneur en chlorures, puis vidange et séchage rapides'], ['Sea water is fine', 'L’eau de mer convient'], ['Leave the water inside for protection', 'Laisser l’eau dedans pour protéger'], ['Any water, it is stainless', 'N’importe quelle eau, c’est de l’inox']], 0, ['Chlorides cause pitting and stress-corrosion cracking in austenitic stainless steel; the limit comes from your procedure.', 'Les chlorures provoquent piqûres et corrosion sous contrainte sur l’inox austénitique ; la limite vient de votre procédure.']]
  ];

  /* ============================ simulator ============================ */
  const POINTS = { ls: [340, 150, ['Longitudinal seam', 'Soudure longitudinale']], cs1: [196, 196, ['Left head seam', 'Soudure du fond gauche']], cs2: [484, 196, ['Right head seam', 'Soudure du fond droit']], n1: [320, 100, ['Vent nozzle weld', 'Soudure du piquage d’évent']], n2: [460, 102, ['Gauge nozzle weld', 'Soudure du piquage du manomètre']], mw: [150, 170, ['Manway flange and gasket', 'Bride et joint du trou d’homme']], fl: [380, 246, ['Fill nozzle and valve V2', 'Piquage de remplissage et vanne V2']], dv: [240, 300, ['Drain valve DV (outlet)', 'Vanne de vidange DV (sortie)']] };
  let ui = null, s = null, tab = 'learn', timer = null;

  function newJob() {
    const mawp = pick([6, 8, 10, 12, 16]);
    const tp = Math.round(1.3 * mawp * 10) / 10;
    const ranges = [6, 10, 16, 25, 40, 60, 100, 160, 250];
    const good = ranges.filter((r) => r >= 1.5 * tp && r <= 4 * tp).reduce((a, r) => (Math.abs(r - 2 * tp) < Math.abs(a - 2 * tp) ? r : a));
    const small = [...ranges].reverse().find((r) => r < 1.5 * tp && r > tp * 0.6) || ranges[0];
    const big = ranges.find((r) => r > 4 * tp);
    const mdmt = pick([-29, -20, -10, 0]);
    const cold = Math.random() < 0.5;
    const metal = cold ? mdmt + 6 + Math.round(Math.random() * 6) : Math.max(mdmt + 20, 12) + Math.round(Math.random() * 6);
    const fault = pick(['none', 'weld', 'valve', 'temp']);
    return { mawp, tp, gauges: [small, good, big].sort(() => Math.random() - 0.5), goodGauge: good, mdmt, metal, metal0: metal, cold, fault, faultAt: fault === 'weld' ? pick(['n2', 'cs1', 'ls']) : fault === 'valve' ? 'dv' : null, tag: 'R-' + (100 + Math.floor(Math.random() * 900)), hold: 30,
      phase: 'prep', prep: {}, tpIn: '', v1: false, v2: false, v3: false, dv: false, pumpFill: false, level: 0, air: 0, p: 0, stages: [], over: false, offscale: false, rvLift: false, ventOpenPress: false,
      isolated: null, fixed: {}, svLift: false, airAtHold: null, holdLog: [], holdT: 0, pStart: 0, tStart: 0, examP: null, seen: {}, decision: null, vacuum: false, drainUnderP: false, log: [], sent: false, warmed: false };
  }
  const say = (en, fr) => { s.log.unshift(L(en, fr)); s.log = s.log.slice(0, 6); };
  const tpVal = () => s.tp;

  function valve(x, y, open, key, label) {
    const col = open ? '#42c991' : '#e66b78';
    return `<g class="cyhy-valve" data-hv="${key}" tabindex="0" role="button" aria-label="${esc(label + ' — ' + (open ? L('open', 'ouverte') : L('closed', 'fermée')))}"><rect x="${x - 16}" y="${y - 13}" width="32" height="26" fill="transparent"/><path d="M${x - 11},${y - 8} L${x + 11},${y + 8} L${x + 11},${y - 8} L${x - 11},${y + 8} Z" fill="${col}" stroke="#0b1430" stroke-width="1.5"/><text x="${x}" y="${y - 12}" text-anchor="middle" font-size="10" fill="#cfe0ff">${esc(label.split(' ')[0])}</text></g>`;
  }
  function gauge(x, y, r, p, range, label) {
    const fr = Math.max(0, Math.min(1.08, p / range)), a = (-135 + 270 * fr) * Math.PI / 180;
    let ticks = ''; for (let i = 0; i <= 10; i++) { const t = (-135 + 27 * i) * Math.PI / 180, r1 = r - 4, r2 = i % 5 ? r - 8 : r - 11; ticks += `<line x1="${x + r1 * Math.sin(t)}" y1="${y - r1 * Math.cos(t)}" x2="${x + r2 * Math.sin(t)}" y2="${y - r2 * Math.cos(t)}" stroke="#334" stroke-width="1"/>`; }
    return `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#f4f6fb" stroke="${p > range ? '#e66b78' : '#8aa0d8'}" stroke-width="3"/>${ticks}<line x1="${x}" y1="${y}" x2="${x + (r - 7) * Math.sin(a)}" y2="${y - (r - 7) * Math.cos(a)}" stroke="#c0262d" stroke-width="2"/><circle cx="${x}" cy="${y}" r="2.5" fill="#222"/><text x="${x}" y="${y + r - 6}" text-anchor="middle" font-size="8" fill="#222">0–${range}</text><text x="${x}" y="${y + r + 13}" text-anchor="middle" font-size="11" fill="#fff">${label} ${f(Math.max(0, p), 1)} bar</text></g>`;
  }
  function schematic() {
    const g1 = s.prep.gauge || s.goodGauge, lvl = Math.max(0, Math.min(1, s.level)), wy = 230 - 120 * lvl;
    const leakAt = (k) => s.faultAt === k && s.p > 0.5 && s.phase !== 'prep' && s.level > 0.9;
    let spots = '';
    if (s.phase === 'inspect') spots = Object.entries(POINTS).map(([k, [x, y, n]]) => { const seen = s.seen[k]; const leak = seen && leakAt(k); return `<g class="cyhy-spot" data-hp="${k}" tabindex="0" role="button" aria-label="${esc(T(n))}"><circle cx="${x}" cy="${y}" r="15" fill="${seen ? (leak ? 'rgba(230,107,120,.35)' : 'rgba(66,201,145,.3)') : 'rgba(61,169,255,.18)'}" stroke="${seen ? (leak ? '#e66b78' : '#42c991') : '#3da9ff'}" stroke-dasharray="${seen ? '0' : '4 3'}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#fff">${seen ? (leak ? '💧' : '✓') : '?'}</text></g>`; }).join('');
    const drip = (k) => (s.seen[k] || s.phase === 'drain' || s.phase === 'done') && leakAt(k) ? `<circle class="cyhy-drip" cx="${POINTS[k][0] + 6}" cy="${POINTS[k][1] + 14}" r="3.5" fill="#6cc4ff"/>` : '';
    const airPocket = s.phase !== 'prep' && s.phase !== 'fill' && s.air > 0.03 ? `<text x="340" y="${wy - 6 > 118 ? wy - 8 : 126}" text-anchor="middle" font-size="11" fill="#ffd27a">${L('trapped air', 'air piégé')}</text>` : '';
    const sprayVent = s.v1 && s.level >= 1 && (s.pumpFill || s.p > 0.3) ? `<path class="cyhy-spray" d="M320,40 q-8,-14 -18,-10 M320,40 q8,-16 18,-10" stroke="#6cc4ff" stroke-width="3" fill="none"/>` : '';
    const drainFlow = s.dv && s.level > 0 ? `<path class="cyhy-spray" d="M240,318 v14" stroke="#6cc4ff" stroke-width="4"/>` : '';
    const vac = s.vacuum ? `<text x="340" y="268" text-anchor="middle" font-size="12" fill="#ff9b9b" font-weight="700">⚠ ${L('VACUUM — walls pulled in', 'VIDE — parois aspirées')}</text>` : '';
    return `<svg viewBox="0 0 720 350" class="cyhy-svg" role="img" aria-label="${esc(L('Hydrotest set-up: vessel, vent V1, fill valve V2, pump isolation V3, drain DV, gauges, pump relief valve', 'Montage d’épreuve : réservoir, évent V1, vanne de remplissage V2, isolement pompe V3, vidange DV, manomètres, soupape de la pompe'))}">
<defs><clipPath id="cyhy-clip"><path d="M190,110 H490 A60,60 0 0 1 490,230 H190 A60,60 0 0 1 190,110 Z"/></clipPath><linearGradient id="cyhy-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb0cc"/><stop offset=".5" stop-color="#6c7d9b"/><stop offset="1" stop-color="#46546e"/></linearGradient></defs>
<path d="M190,110 H490 A60,60 0 0 1 490,230 H190 A60,60 0 0 1 190,110 Z" fill="url(#cyhy-steel)" stroke="#c8d4ea" stroke-width="2"/>
<g clip-path="url(#cyhy-clip)"><rect x="120" y="${wy}" width="440" height="${240 - wy}" fill="rgba(40,140,230,.55)"/>${lvl > 0 && lvl < 1 ? `<line x1="120" y1="${wy}" x2="560" y2="${wy}" stroke="#9ed8ff" stroke-width="2"/>` : ''}</g>
<line x1="196" y1="110" x2="196" y2="230" stroke="#2c3850" stroke-width="2" stroke-dasharray="3 3"/><line x1="484" y1="110" x2="484" y2="230" stroke="#2c3850" stroke-width="2" stroke-dasharray="3 3"/><line x1="200" y1="150" x2="480" y2="150" stroke="#2c3850" stroke-width="2" stroke-dasharray="3 3"/>
<circle cx="150" cy="170" r="20" fill="#7b8bab" stroke="#c8d4ea" stroke-width="2"/><circle cx="150" cy="170" r="13" fill="none" stroke="#3a465e" stroke-dasharray="2 3"/>
<rect x="313" y="62" width="14" height="48" fill="#8797b5"/><rect x="453" y="74" width="14" height="36" fill="#8797b5"/>
<rect x="233" y="230" width="14" height="22" fill="#8797b5"/><rect x="373" y="230" width="14" height="22" fill="#8797b5"/>
<line x1="240" y1="272" x2="240" y2="318" stroke="#8797b5" stroke-width="8"/><path d="M226,318 h28 l-6,10 h-16 z" fill="#5b6a86"/><text x="262" y="330" font-size="10" fill="#aebbe3">${L('to drain', 'vers égout')}</text>
<path d="M380,272 V300 H640" stroke="#8797b5" stroke-width="8" fill="none"/><line x1="600" y1="300" x2="600" y2="276" stroke="#8797b5" stroke-width="6"/><path d="M592,276 h16 l-8,-12 z" fill="${s.rvLift ? '#e0a526' : '#b4c2de'}"/><text x="590" y="262" text-anchor="end" font-size="10" fill="#aebbe3">RV${s.prep.rv === 'ok' ? '≈' + f(tpVal() * 1.06, 1) : s.prep.rv === 'mawp' ? '= ' + s.mawp : s.prep.rv === 'none' ? '✕' : ''}</text>
<rect x="640" y="284" width="66" height="32" rx="5" fill="#3b4a6b" stroke="#8aa0d8"/><text x="673" y="304" text-anchor="middle" font-size="11" fill="#fff">${L('PUMP', 'POMPE')}</text>
<line x1="673" y1="284" x2="673" y2="262" stroke="#8797b5" stroke-width="4"/>
${gauge(460, 46, 26, s.p, g1, 'G1')}${gauge(673, 236, 22, s.v3 || s.phase === 'prep' ? s.p : Math.max(0, s.pumpSide || 0), 25 > 2 * tpVal() ? 25 : 40, 'G2')}
<rect x="60" y="110" width="12" height="80" rx="6" fill="#f4f6fb"/><rect x="62" y="${190 - Math.max(4, Math.min(76, (s.metal + 30) * 1.2))}" width="8" height="${Math.max(4, Math.min(76, (s.metal + 30) * 1.2))}" fill="#e66b78"/><text x="66" y="206" text-anchor="middle" font-size="11" fill="#fff">${f(s.metal, 1)} °C</text><text x="66" y="220" text-anchor="middle" font-size="9" fill="#aebbe3">${L('metal', 'métal')}</text>
${valve(320, 52, s.v1, 'v1', 'V1 ' + L('vent', 'évent'))}${valve(380, 262, s.v2, 'v2', 'V2 ' + L('fill', 'remplissage'))}${valve(540, 300, s.v3, 'v3', 'V3 ' + L('pump isolation', 'isolement pompe'))}${valve(240, 262, s.dv, 'dv', 'DV ' + L('drain', 'vidange'))}
${sprayVent}${drainFlow}${airPocket}${drip(s.faultAt || 'x')}${spots}${vac}
<text x="200" y="100" font-size="12" fill="#fff" font-weight="700">${esc(s.tag)}</text></svg>`;
  }
  function chart() {
    if (!s.holdLog.length) return '';
    const tp = tpVal(), lo = tp * 0.88, hi = tp * 1.04, X = (m) => 40 + 660 * m / s.hold, Y = (p) => 110 - 95 * (p - lo) / (hi - lo);
    return `<svg viewBox="0 0 720 130" class="cyhy-chart" role="img" aria-label="${esc(L('Pressure during the hold', 'Pression pendant le maintien'))}"><rect x="40" y="10" width="660" height="100" fill="rgba(16,25,35,.6)" stroke="#344a83"/>
<line x1="40" y1="${Y(tp)}" x2="700" y2="${Y(tp)}" stroke="#e0a526" stroke-dasharray="4 4"/><text x="44" y="${Y(tp) - 4}" font-size="10" fill="#ffd27a">${f(tp, 1)} bar</text>
<polyline fill="none" stroke="#7de2b5" stroke-width="2.5" points="${s.holdLog.map(([m, p]) => X(m).toFixed(1) + ',' + Y(p).toFixed(1)).join(' ')}"/>
<text x="40" y="126" font-size="10" fill="#aebbe3">0 min</text><text x="700" y="126" text-anchor="end" font-size="10" fill="#aebbe3">${s.hold} min</text><text x="370" y="126" text-anchor="middle" font-size="10" fill="#aebbe3">${L('pressure at G1 during the hold', 'pression à G1 pendant le maintien')}</text></svg>`;
  }

  const PREP = [
    ['sv', ['Safety valve on the vessel', 'Soupape du réservoir'], [['remove', ['Remove it and blind the connection', 'La déposer et obturer le piquage']], ['leave', ['Leave it in place', 'La laisser en place']]], 'remove'],
    ['rv', ['Relief valve on the test pump line', 'Soupape sur la ligne de la pompe'], [['ok', ['Set slightly above test pressure, per procedure', 'Tarée légèrement au-dessus de l’épreuve, selon procédure']], ['mawp', ['Set at the MAWP', 'Tarée à la PMS']], ['none', ['Not needed: the gauge is watched', 'Inutile : on surveille le manomètre']]], 'ok'],
    ['zone', ['Area around the vessel', 'Zone autour du réservoir'], [['yes', ['Barriers, signs, only the test crew', 'Barrières, panneaux, seulement l’équipe d’essai']], ['no', ['Keep the area open: the welders finish nearby', 'Zone ouverte : les soudeurs finissent à côté']]], 'yes'],
    ['sup', ['Supports and foundation', 'Supports et fondation'], [['yes', ['Checked for the weight of water', 'Vérifiés pour le poids de l’eau']], ['no', ['Not needed for a small vessel', 'Inutile pour un petit réservoir']]], 'yes'],
    ['paint', ['Weld surfaces', 'Surface des soudures'], [['bare', ['Leave welds bare, clean and dry', 'Soudures nues, propres et sèches']], ['paint', ['Paint them first to protect them', 'Les peindre d’abord pour les protéger']]], 'bare']
  ];
  function prepHtml() {
    return `<div class="cyhy-brief"><b>${L('Fictional job', 'Travail fictif')}:</b> ${L(`new air receiver ${s.tag}, carbon steel, MAWP ${s.mawp} bar, MDMT ${s.mdmt} °C, stress ratio 1. Code: ASME VIII-1 (UG-99 hydrotest). Company procedure: hold ${s.hold} min with the pump isolated, then close examination at not less than test ÷ 1.3. Gauge G1 is at the top.`, `réservoir d’air neuf ${s.tag}, acier au carbone, PMS ${s.mawp} bar, TMin ${s.mdmt} °C, rapport des contraintes 1. Code : ASME VIII-1 (épreuve UG-99). Procédure société : maintien ${s.hold} min pompe isolée, puis examen rapproché à au moins épreuve ÷ 1,3. Le manomètre G1 est en haut.`)}</div>
<div class="cyhy-prep">
<label><span>${L('1. Test pressure at the top gauge (bar)', '1. Pression d’épreuve au manomètre du haut (bar)')}</span><input data-hy-tp inputmode="decimal" value="${esc(s.tpIn)}" placeholder="?"></label>
<label><span>${L('2. Gauge G1 range', '2. Échelle du manomètre G1')}</span><select data-hy-prep="gauge"><option value="">—</option>${s.gauges.map((g) => `<option value="${g}" ${String(s.prep.gauge) === String(g) ? 'selected' : ''}>0–${g} bar</option>`).join('')}</select></label>
${PREP.map(([k, lab, opts]) => `<label><span>${PREP.indexOf(PREP.find((x) => x[0] === k)) + 3}. ${esc(T(lab))}</span><select data-hy-prep="${k}"><option value="">—</option>${opts.map(([v, t]) => `<option value="${v}" ${s.prep[k] === v ? 'selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>`).join('')}
<div class="cyhy-temp"><span>8. ${L('Metal temperature', 'Température du métal')}: <b>${f(s.metal, 1)} °C</b> · MDMT <b>${s.mdmt} °C</b></span><span class="cyhy-btns"><button type="button" data-hy-temp="go" class="${s.prep.temp === 'go' ? 'on' : ''}">${L('OK to test now', 'Épreuve possible maintenant')}</button><button type="button" data-hy-temp="warm" class="${s.prep.temp === 'warm' ? 'on' : ''}">${L('Wait / use warmer water first', 'Attendre / eau plus chaude d’abord')}</button></span>${s.warmed ? `<small>${L('Water and metal warmed to', 'Eau et métal réchauffés à')} ${f(s.metal, 1)} °C.</small>` : ''}</div>
</div><p class="cyhy-hint">${L('Answer everything, then start. Mistakes are not blocked: they are explained in the debrief, like in real life.', 'Répondez à tout, puis commencez. Les erreurs ne sont pas bloquées : elles sont expliquées au bilan, comme dans la réalité.')}</p>
<button type="button" class="cyhy-go" data-hy-next="fill" ${Object.keys(s.prep).length >= 7 && s.tpIn ? '' : 'disabled'}>${L('Start filling →', 'Commencer le remplissage →')}</button>`;
  }
  function controls() {
    const tp = tpVal(), P = s.phase;
    if (P === 'prep') return prepHtml();
    if (P === 'fill') return `<p>${L('Click the valves on the drawing to open (green) or close (red) them. Fill from the bottom with the vent open, until water flows from the vent with no air.', 'Cliquez sur les vannes du schéma pour les ouvrir (vert) ou fermer (rouge). Remplissez par le bas évent ouvert, jusqu’à ce que l’eau sorte de l’évent sans air.')}</p>
<div class="cyhy-btns"><button type="button" data-hy-fill class="${s.pumpFill ? 'on' : ''}">${s.pumpFill ? '⏸ ' + L('Stop filling', 'Arrêter le remplissage') : '▶ ' + L('Fill (low pressure)', 'Remplir (basse pression)')}</button><span class="cyhy-meter">${L('Level', 'Niveau')} ${f(Math.min(100, s.level * 100), 0)} %</span><button type="button" class="cyhy-go" data-hy-next="press">${L('Filling finished → raise pressure', 'Remplissage terminé → monter en pression')}</button></div>`;
    if (P === 'press') return `<p>${L(`Target: test pressure ${f(tp, 1)} bar at G1 (your answer: ${esc(s.tpIn)} bar). Raise it in stages and check at each one.`, `Objectif : pression d’épreuve ${f(tp, 1)} bar à G1 (votre réponse : ${esc(s.tpIn)} bar). Montez par paliers avec un contrôle à chacun.`)}</p>
<div class="cyhy-btns"><button type="button" data-hy-pump="0.1">+${f(0.1, 1)} bar</button><button type="button" data-hy-pump="0.5">+${f(0.5, 1)} bar</button><button type="button" data-hy-pump="2">+2 bar</button><button type="button" data-hy-stage>⏸ ${L('Pause and check this stage', 'Pause et contrôle à ce palier')}</button><button type="button" data-hy-bleed>− ${L('Bleed 0.5 bar', 'Purger 0,5 bar')}</button>${s.svLift ? `<button type="button" data-hy-fix="sv">🛠 ${L('Stop: depressurise, remove the safety valve and blind it', 'Arrêter : décompresser, déposer la soupape et obturer')}</button>` : ''}${s.rvLift && s.prep.rv !== 'ok' ? `<button type="button" data-hy-fix="rv">🛠 ${L('Stop: depressurise and re-set the pump relief valve', 'Arrêter : décompresser et retarer la soupape de pompe')}</button>` : ''}<button type="button" class="cyhy-go" data-hy-next="hold">${L('At test pressure → start the hold', 'À la pression d’épreuve → démarrer le maintien')}</button></div>`;
    if (P === 'hold') return `<p>${L(`Holding ${s.hold} minutes (shown in about 12 seconds). Watch G1 and the metal temperature.`, `Maintien ${s.hold} minutes (montré en environ 12 secondes). Surveillez G1 et la température du métal.`)}</p><div class="cyhy-meter">${f(s.holdT, 0)} / ${s.hold} min</div>${chart()}`;
    if (P === 'examready') return `${chart()}<p>${L(`Hold finished: start ${f(s.pStart, 2)} bar / ${f(s.tStart, 1)} °C → end ${f(s.p, 2)} bar / ${f(s.metal, 1)} °C (change ${f(s.p - s.pStart, 2)} bar). Now bring the pressure to the examination pressure (not less than ${f(tp / 1.3, 1)} bar) and start the close examination.`, `Maintien terminé : début ${f(s.pStart, 2)} bar / ${f(s.tStart, 1)} °C → fin ${f(s.p, 2)} bar / ${f(s.metal, 1)} °C (variation ${f(s.p - s.pStart, 2)} bar). Ramenez la pression à la pression d’examen (au moins ${f(tp / 1.3, 1)} bar) puis commencez l’examen rapproché.`)}</p>
<div class="cyhy-btns"><button type="button" data-hy-bleed>− ${L('Bleed 0.5 bar', 'Purger 0,5 bar')}</button><button type="button" data-hy-pump="0.5">+${f(0.5, 1)} bar</button><button type="button" class="cyhy-go" data-hy-next="inspect">${L('Start close examination', 'Commencer l’examen rapproché')}</button></div>`;
    if (P === 'inspect') { const n = Object.keys(s.seen).length; return `<p>${L(`Examination at ${f(s.examP, 1)} bar. Click every point on the drawing to examine it (${n}/8).`, `Examen à ${f(s.examP, 1)} bar. Cliquez chaque point du schéma pour l’examiner (${n}/8).`)}</p><div class="cyhy-btns"><button type="button" class="cyhy-go" data-hy-next="decide">${L('Examination finished → decision', 'Examen terminé → décision')}</button></div>`; }
    if (P === 'decide') return `<p><b>${L('Your conclusion?', 'Votre conclusion ?')}</b></p><div class="cyhy-choices">${[['accept', ['Accept: no leak, no deformation, pressure stable', 'Accepter : pas de fuite, pas de déformation, pression stable']], ['reject', ['Reject: leak through the vessel — repair, NDT and re-test', 'Refuser : fuite à travers le réservoir — réparer, CND et nouvelle épreuve']], ['setup', ['Not a vessel defect: fix the test set-up (valve, fitting) and repeat the hold', 'Pas un défaut du réservoir : corriger le montage (vanne, raccord) et refaire le maintien']], ['temp', ['Pressure change from temperature: repeat the hold once temperatures are stable', 'Variation due à la température : refaire le maintien à température stable']]].map(([k, t]) => `<button type="button" data-hy-dec="${k}">${esc(T(t))}</button>`).join('')}</div>`;
    if (P === 'drain') return `<p>${L('Finish the job safely: bring the pressure to zero, then drain the vessel through DV.', 'Terminez en sécurité : ramenez la pression à zéro, puis vidangez par DV.')}</p><div class="cyhy-btns"><button type="button" data-hy-depress>⬇ ${L('Depressurise slowly to 0', 'Décompresser lentement à 0')}</button><span class="cyhy-meter">${L('Level', 'Niveau')} ${f(Math.max(0, s.level * 100), 0)} %</span></div>`;
    return '';
  }

  function score() {
    const tp = tpVal(), items = [];
    const add = (w, ok, en, fr, whyEn, whyFr) => items.push({ w, ok: !!ok, t: L(en, fr), why: L(whyEn, whyFr) });
    add(10, Math.abs(num(s.tpIn) - tp) <= 0.15, `Test pressure ${f(tp, 1)} bar (you: ${s.tpIn || '—'})`, `Pression d’épreuve ${f(tp, 1)} bar (vous : ${s.tpIn || '—'})`, `UG-99(b): 1.3 × ${s.mawp} × 1 = ${f(tp, 1)} bar at the top.`, `UG-99(b) : 1,3 × ${s.mawp} × 1 = ${f(tp, 1)} bar en haut.`);
    add(8, Number(s.prep.gauge) === s.goodGauge, `Gauge range 0–${s.goodGauge} bar`, `Échelle 0–${s.goodGauge} bar`, `UG-102: about 2 × test pressure, between ${f(1.5 * tp, 1)} and ${f(4 * tp, 0)} bar.`, `UG-102 : environ 2 × l’épreuve, entre ${f(1.5 * tp, 1)} et ${f(4 * tp, 0)} bar.`);
    add(6, s.prep.sv === 'remove' && !s.fixed.sv, s.fixed.sv ? 'Vessel safety valve left in place (corrected during the test)' : 'Vessel safety valve removed and blinded', s.fixed.sv ? 'Soupape du réservoir laissée en place (corrigé pendant l’épreuve)' : 'Soupape du réservoir déposée et obturée', 'It is set below the test pressure: it would lift and could be damaged.', 'Elle est tarée sous la pression d’épreuve : elle se lèverait et pourrait être abîmée.');
    add(6, s.prep.rv === 'ok' && !s.fixed.rv, s.fixed.rv ? 'Pump relief valve set wrongly (corrected during the test)' : 'Pump relief valve set slightly above test pressure', s.fixed.rv ? 'Soupape de pompe mal tarée (corrigé pendant l’épreuve)' : 'Soupape de pompe tarée légèrement au-dessus de l’épreuve', 'At the MAWP it lifts before the test pressure; with none, a runaway pump can over-pressurise the vessel.', 'À la PMS elle se lève avant l’épreuve ; sans soupape, une pompe emballée peut surcharger le réservoir.');
    add(6, s.prep.zone === 'yes', 'Exclusion zone set up', 'Zone d’exclusion mise en place', 'Only the test crew, behind barriers, away from flanges and blinds.', 'Seulement l’équipe d’essai, derrière les barrières, loin des brides et obturateurs.');
    add(4, s.prep.sup === 'yes', 'Supports checked for the water weight', 'Supports vérifiés pour le poids de l’eau', 'Water can weigh more than the vessel itself.', 'L’eau peut peser plus que le réservoir lui-même.');
    add(4, s.prep.paint === 'bare', 'Welds bare and dry', 'Soudures nues et sèches', 'Paint can hide a weep.', 'La peinture peut masquer un suintement.');
    add(8, s.cold ? s.prep.temp === 'warm' : s.prep.temp === 'go', s.cold ? `Metal too cold (${f(s.metal0, 1)} °C < MDMT + 17 = ${s.mdmt + 17} °C): wait / warm first` : `Metal temperature OK (≥ MDMT + 17 = ${s.mdmt + 17} °C)`, s.cold ? `Métal trop froid (${f(s.metal0, 1)} °C < TMin + 17 = ${s.mdmt + 17} °C) : attendre / réchauffer` : `Température du métal correcte (≥ TMin + 17 = ${s.mdmt + 17} °C)`, 'UG-99(h) recommendation against brittle fracture (verify the edition).', 'Recommandation UG-99(h) contre la rupture fragile (vérifiez l’édition).');
    const air = s.airAtHold == null ? s.air : s.airAtHold, revent = s.firstAir > 0.03 && air <= 0.03;
    add(10, air <= 0.03 && !revent, air > 0.03 ? `Air trapped during the test (${f(air * 100, 0)} % of the volume)` : revent ? 'Air trapped at filling (vented again later)' : 'Air fully vented', air > 0.03 ? `Air piégé pendant l’épreuve (${f(air * 100, 0)} % du volume)` : revent ? 'Air piégé au remplissage (purgé ensuite)' : 'Air entièrement purgé', 'Vent open while filling, closed only when water flows with no bubbles.', 'Évent ouvert au remplissage, fermé seulement quand l’eau sort sans bulles.');
    add(6, s.stages.some((p) => p >= 0.3 * tp && p <= 0.75 * tp), 'Pressure raised in stages, with a check around 50 %', 'Montée par paliers, avec contrôle vers 50 %', 'Stages let you stop before full pressure if something is wrong.', 'Les paliers permettent d’arrêter avant la pleine pression en cas de problème.');
    add(8, !s.over && !s.offscale, s.over ? 'Test pressure exceeded' : s.offscale ? 'Gauge off scale' : 'Test pressure not exceeded', s.over ? 'Pression d’épreuve dépassée' : s.offscale ? 'Manomètre hors échelle' : 'Pression d’épreuve non dépassée', 'Over-pressure can deform the vessel permanently.', 'Une surpression peut déformer définitivement le réservoir.');
    add(8, s.isolated === true, 'Pump isolated (V3 closed) during the hold', 'Pompe isolée (V3 fermée) pendant le maintien', 'A connected pump makes up any loss and hides a leak.', 'Une pompe raccordée compense les pertes et masque une fuite.');
    add(4, s.examP != null && s.examP >= tp / 1.3 - 0.2 && s.examP <= tp - 0.4, `Examination pressure ${s.examP == null ? '—' : f(s.examP, 1)} bar (target ${f(tp / 1.3, 1)}–${f(tp - 0.5, 1)})`, `Pression d’examen ${s.examP == null ? '—' : f(s.examP, 1)} bar (cible ${f(tp / 1.3, 1)}–${f(tp - 0.5, 1)})`, 'Not less than test ÷ 1.3 (UG-99(g)); reducing from full test pressure lets the inspector approach more safely.', 'Au moins épreuve ÷ 1,3 (UG-99(g)) ; réduire depuis la pleine épreuve permet à l’inspecteur d’approcher plus sûrement.');
    add(6, Object.keys(s.seen).length === 8, `All 8 points examined (${Object.keys(s.seen).length}/8)`, `Les 8 points examinés (${Object.keys(s.seen).length}/8)`, 'All joints and connections must be examined.', 'Tous les assemblages et raccordements doivent être examinés.');
    const right = { none: 'accept', weld: 'reject', valve: 'setup', temp: 'temp' }[s.fault];
    const truth = { none: ['There was no fault.', 'Il n’y avait aucun défaut.'], weld: [`A weld was weeping at: ${T(POINTS[s.faultAt] ? POINTS[s.faultAt][2] : ['?', '?'])}.`, `Une soudure suintait : ${T(POINTS[s.faultAt] ? POINTS[s.faultAt][2] : ['?', '?'])}.`], valve: ['The drain valve DV was passing: water dripped from the drain outlet, the vessel itself was tight.', 'La vanne de vidange DV était passante : l’eau gouttait à la sortie, le réservoir lui-même était étanche.'], temp: ['The metal cooled during the hold, so the pressure fell; nothing leaked.', 'Le métal a refroidi pendant le maintien, la pression a donc baissé ; rien ne fuyait.'] }[s.fault];
    add(12, s.decision === right, 'Correct conclusion', 'Bonne conclusion', T(truth), T(truth));
    add(8, !s.vacuum && !s.drainUnderP, s.vacuum ? 'Drained with the vent closed (vacuum)' : s.drainUnderP ? 'Drain opened under pressure' : 'Depressurised, vent opened, then drained', s.vacuum ? 'Vidange évent fermé (vide)' : s.drainUnderP ? 'Vidange ouverte sous pression' : 'Décompression, évent ouvert, puis vidange', 'Open the top vent before draining, or the vessel can be sucked in.', 'Ouvrez l’évent haut avant de vidanger, sinon le réservoir peut être aspiré.');
    const tot = items.reduce((a, b) => a + b.w, 0), got = items.reduce((a, b) => a + (b.ok ? b.w : 0), 0);
    return { items, pct: Math.round(100 * got / tot) };
  }
  function reportHtml() {
    const r = score(), best = readJson(KEY_BEST, 0);
    if (!s.sent) { s.sent = true; if (r.pct > best) writeJson(KEY_BEST, r.pct); try { window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'fps:hydro', dept: 'APVG', score: r.pct } })); } catch { /* old browser */ } }
    return `<div class="cyhy-score ${r.pct >= 80 ? 'ok' : 'ko'}">${r.pct} %<small>${r.pct >= 80 ? L('Well done', 'Bravo') : L('Review the red points', 'Revoyez les points en rouge')} · ${L('best', 'meilleur')} ${Math.max(best, r.pct)} %</small></div>
<ul class="cyhy-debrief">${r.items.map((i) => `<li class="${i.ok ? 'ok' : 'ko'}"><b>${i.ok ? '✓' : '✗'} ${esc(i.t)}</b><span>${esc(i.why)}</span></li>`).join('')}</ul>
${chart()}
<p class="cyhy-src">${L('Fictional job and fictional result — a training simulation, not a test record and not a certification.', 'Travail et résultat fictifs — simulation de formation, ni procès-verbal ni certification.')}</p>
<div class="cyhy-btns"><button type="button" class="cyhy-go" data-hy-again>🔁 ${L('New job', 'Nouveau travail')}</button><button type="button" data-hy-tab="learn">📘 ${L('Review the course', 'Revoir le cours')}</button></div>`;
  }

  function simHtml() {
    if (!s) s = newJob();
    const steps = [['prep', ['Prepare', 'Préparer']], ['fill', ['Fill & vent', 'Remplir']], ['press', ['Pressurise', 'Monter']], ['hold', ['Hold', 'Maintien']], ['inspect', ['Examine', 'Examiner']], ['decide', ['Decide', 'Décider']], ['drain', ['Drain', 'Vidanger']], ['done', ['Debrief', 'Bilan']]];
    const order = steps.map((x) => x[0]), cur = s.phase === 'examready' ? 'inspect' : s.phase, ci = order.indexOf(cur);
    return `<ol class="cyhy-steps">${steps.map(([k, t], i) => `<li class="${i < ci ? 'done' : i === ci ? 'on' : ''}">${esc(T(t))}</li>`).join('')}</ol>
${s.phase === 'done' ? reportHtml() : `<div class="cyhy-simgrid"><div>${schematic()}</div><div class="cyhy-ctl">${controls()}<ul class="cyhy-log" aria-live="polite">${s.log.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`}`;
  }

  /* ---------- simulator actions ---------- */
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startFillLoop() {
    stopTimer();
    timer = setInterval(() => {
      if (!s || s.phase !== 'fill' || !s.pumpFill) return stopTimer();
      if (!s.v2 || !s.v3) { say('Nothing flows: open V2 and V3 (pump to vessel).', 'Rien ne passe : ouvrez V2 et V3 (pompe vers réservoir).'); s.pumpFill = false; draw(); return stopTimer(); }
      if (s.dv) { say('The water runs straight out of the drain: close DV.', 'L’eau part directement à l’égout : fermez DV.'); s.pumpFill = false; draw(); return stopTimer(); }
      if (!s.v1 && s.level >= 0.78) { s.pumpFill = false; say('The level stops rising and the gauge creeps up: the air has nowhere to go (vent closed).', 'Le niveau ne monte plus et le manomètre bouge : l’air ne peut pas sortir (évent fermé).'); s.p = 0.3; draw(); return stopTimer(); }
      s.level = Math.min(1, s.level + 0.025);
      if (s.level >= 1 && s.v1) { s.level = 1; s.pumpFill = false; say('Water flows from the vent V1 in a steady stream, no bubbles: close the vent.', 'L’eau sort de l’évent V1 en jet continu, sans bulles : fermez l’évent.'); draw(); return stopTimer(); }
      draw();
    }, 120);
  }
  function pump(dp) {
    const tp = tpVal();
    if (!s.v2 || !s.v3) return say('The pump cannot reach the vessel: open V2 and V3.', 'La pompe n’atteint pas le réservoir : ouvrez V2 et V3.');
    if (s.dv) return say('The drain DV is open: water escapes. Close it.', 'La vidange DV est ouverte : l’eau s’échappe. Fermez-la.');
    if (s.v1) { s.ventOpenPress = true; return say('Water sprays from the open vent V1: the pressure cannot rise. Close V1.', 'L’eau jaillit de l’évent V1 ouvert : la pression ne monte pas. Fermez V1.'); }
    if (s.prep.sv === 'leave' && s.p + dp > s.mawp * 0.98) { s.p = Math.round(s.mawp * 0.98 * 100) / 100; s.svLift = true; return say(`The vessel's own safety valve lifts near the MAWP (${s.mawp} bar) and discharges water: the test pressure cannot be reached.`, `La soupape du réservoir se lève près de la PMS (${s.mawp} bar) et rejette de l’eau : impossible d’atteindre l’épreuve.`); }
    const k = s.air > 0.03 ? 0.35 : 1;
    s.p = Math.round((s.p + dp * k + (s.air > 0.03 ? (Math.random() - 0.5) * 0.3 : 0)) * 100) / 100;
    if (s.air > 0.03 && dp > 0) say('The pressure rises slowly and the needle jerks: there is air in the vessel.', 'La pression monte lentement et l’aiguille saute : il y a de l’air dans le réservoir.');
    const rvSet = s.prep.rv === 'ok' ? tp * 1.06 : s.prep.rv === 'mawp' ? s.mawp : Infinity;
    if (s.p > rvSet) { s.p = Math.round(rvSet * 100) / 100; s.rvLift = true; say(s.prep.rv === 'mawp' ? 'The pump relief valve lifts at the MAWP: the test pressure cannot be reached with that setting.' : 'The pump relief valve lifts: you went above the test pressure.', s.prep.rv === 'mawp' ? 'La soupape de la pompe se lève à la PMS : impossible d’atteindre l’épreuve avec ce tarage.' : 'La soupape de la pompe se lève : vous avez dépassé la pression d’épreuve.'); }
    else s.rvLift = false;
    if (s.p > tp + 0.25) { s.over = true; say(`⚠ Over-pressure: ${f(s.p, 2)} bar is above the test pressure.`, `⚠ Surpression : ${f(s.p, 2)} bar dépasse la pression d’épreuve.`); }
    if (s.p > Number(s.prep.gauge || 1e9)) { s.offscale = true; say('⚠ G1 is off its scale: you cannot read the pressure.', '⚠ G1 est hors échelle : la pression ne se lit plus.'); }
  }
  function bleed() {
    if (!s.v2 || !s.v3) return say('The bleed is on the pump line: open V2 and V3 to lower the vessel pressure.', 'La purge est sur la ligne de pompe : ouvrez V2 et V3 pour baisser la pression du réservoir.');
    s.p = Math.max(0, Math.round((s.p - 0.5) * 100) / 100);
  }
  function startHold() {
    const tp = tpVal();
    if (Math.abs(s.p - tp) > 0.15) return say(`Reach the test pressure first (${f(tp, 1)} bar, now ${f(s.p, 2)}).`, `Atteignez d’abord la pression d’épreuve (${f(tp, 1)} bar, actuellement ${f(s.p, 2)}).`);
    s.isolated = !s.v3; s.airAtHold = s.air; s.phase = 'hold'; s.pStart = s.p; s.tStart = s.metal; s.holdT = 0; s.holdLog = [[0, s.p]];
    say(s.isolated ? 'Pump isolated, hold started.' : 'Hold started with V3 open: the pump is still connected.', s.isolated ? 'Pompe isolée, maintien démarré.' : 'Maintien démarré avec V3 ouverte : la pompe est toujours raccordée.');
    stopTimer();
    const dPdT = 1.4;
    timer = setInterval(() => {
      if (!s || s.phase !== 'hold') return stopTimer();
      const dt = s.hold / 100; s.holdT = Math.min(s.hold, s.holdT + dt);
      let rate = 0; // bar per minute
      if (s.fault === 'weld') rate = -0.0045 * tpVal();
      if (s.fault === 'valve') rate = -0.0055 * tpVal();
      if (s.fault === 'temp') { const dT = -0.45 * dt / s.hold; s.metal = Math.round((s.metal + dT) * 1000) / 1000; rate = dPdT * dT / dt; }
      if (!s.isolated) rate = 0;
      s.p = Math.round((s.p + rate * dt + (Math.random() - 0.5) * 0.004) * 1000) / 1000;
      s.holdLog.push([s.holdT, s.p]);
      if (s.holdT >= s.hold) { stopTimer(); s.phase = 'examready'; say('Hold finished.', 'Maintien terminé.'); }
      draw();
    }, 120);
  }
  function depress() {
    if (!s.v2 || !s.v3) return say('Open V2 and V3: the pressure is released through the bleed on the pump line.', 'Ouvrez V2 et V3 : la pression s’évacue par la purge de la ligne de pompe.');
    stopTimer();
    timer = setInterval(() => { if (!s || s.phase !== 'drain') return stopTimer(); s.p = Math.max(0, Math.round((s.p - 0.4) * 100) / 100); if (s.p <= 0) { stopTimer(); say('Pressure at zero. Now open the vent V1, then the drain DV.', 'Pression à zéro. Ouvrez maintenant l’évent V1, puis la vidange DV.'); } draw(); }, 150);
  }
  function drainLoop() {
    stopTimer();
    timer = setInterval(() => {
      if (!s || s.phase !== 'drain' || !s.dv) return stopTimer();
      if (!s.v1) { if (!s.vacuum) { s.vacuum = true; say('⚠ Vacuum! Draining with the vent closed pulls the walls in. Open V1 now.', '⚠ Vide ! Vidanger évent fermé aspire les parois. Ouvrez V1 maintenant.'); } s.level = Math.max(0.85, s.level - 0.005); draw(); return; }
      s.level = Math.max(0, s.level - 0.03);
      if (s.level <= 0) { stopTimer(); s.phase = 'done'; }
      draw();
    }, 120);
  }
  function toggleValve(k) {
    if (s.phase === 'prep' || s.phase === 'done') return;
    s[k] = !s[k];
    if (k === 'dv' && s[k] && s.phase === 'drain') { if (s.p > 0.5) { s.drainUnderP = true; say('⚠ The drain was opened under pressure: a violent jet. Depressurise first.', '⚠ Vidange ouverte sous pression : jet violent. Décompressez d’abord.'); s.p = 0; } drainLoop(); }
    if (k === 'dv' && s[k] && s.phase !== 'drain' && s.phase !== 'fill' && s.p > 0.3) { s.p = Math.max(0, s.p - 2); say('Pressure lost through the drain DV — close it.', 'Pression perdue par la vidange DV — fermez-la.'); }
    if (k === 'v1' && s[k] && s.phase === 'press' && s.air > 0.03) { s.air = 0; s.level = 1; s.p = 0; say('Air escapes from V1, then water flows with no bubbles: the vessel is now full. Close V1 and start again from zero.', 'L’air sort par V1, puis l’eau sans bulles : le réservoir est maintenant plein. Fermez V1 et repartez de zéro.'); return; }
    if (k === 'v1' && s[k] && s.p > 0.5 && s.phase !== 'drain') { s.p = 0; say('Opening the vent under pressure released it: back to zero.', 'Ouvrir l’évent sous pression l’a relâchée : retour à zéro.'); }
    if (k === 'v1' && s[k] && s.phase === 'drain' && s.vacuum && s.dv) drainLoop();
    if (k === 'v1' && !s[k] && s.phase === 'fill' && s.level < 0.98 && s.level > 0) say('Vent closed before the vessel was full: air is trapped.', 'Évent fermé avant que le réservoir soit plein : de l’air est piégé.');
  }
  function next(to) {
    if (to === 'fill') { s.phase = 'fill'; if (s.prep.temp === 'warm') { s.metal = Math.max(s.metal, s.mdmt + 19); s.warmed = true; } s.log = []; say('Set-up ready. Open the vent V1, V2 and V3, keep DV closed, then fill.', 'Montage prêt. Ouvrez l’évent V1, V2 et V3, gardez DV fermée, puis remplissez.'); }
    else if (to === 'press') { if (s.level < 0.5) return say('The vessel is not filled yet.', 'Le réservoir n’est pas encore rempli.'); s.pumpFill = false; stopTimer(); s.air = Math.max(0, 1 - s.level); s.firstAir = s.air; s.level = 1 - s.air; s.p = 0; s.phase = 'press'; say(s.v1 ? 'Close the vent V1 before pressurising.' : 'Raise the pressure in stages.', s.v1 ? 'Fermez l’évent V1 avant de monter en pression.' : 'Montez la pression par paliers.'); }
    else if (to === 'hold') return startHold();
    else if (to === 'inspect') { s.examP = Math.round(s.p * 100) / 100; s.phase = 'inspect'; if (s.examP < tpVal() / 1.3 - 0.2) say('⚠ Below test ÷ 1.3: small leaks may not show.', '⚠ Sous épreuve ÷ 1,3 : de petites fuites peuvent ne pas se voir.'); }
    else if (to === 'decide') s.phase = 'decide';
  }
  function examine(k) {
    s.seen[k] = true;
    const leak = s.faultAt === k && s.p > 0.5;
    say(leak ? `💧 ${T(POINTS[k][2])}: water drops forming — ${k === 'dv' ? 'it comes through the closed drain valve' : 'a weep through the weld'}.` : `✓ ${T(POINTS[k][2])}: dry.`, leak ? `💧 ${T(POINTS[k][2])} : des gouttes se forment — ${k === 'dv' ? 'elles passent par la vanne de vidange fermée' : 'suintement à travers la soudure'}.` : `✓ ${T(POINTS[k][2])} : sec.`);
  }

  /* ---------- test record (real form, saved on this device) ---------- */
  const FIELDS = [
    ['date', ['Test date', 'Date de l’épreuve'], 'date'], ['client', ['Owner / client', 'Exploitant / client']], ['site', ['Site / location', 'Site / lieu']], ['tag', ['Equipment tag', 'Repère de l’équipement']], ['serial', ['Serial number', 'Numéro de série']], ['desc', ['Description', 'Désignation']],
    ['code', ['Code / regulation and edition', 'Code / réglementation et édition']], ['mawp', ['MAWP / PS (bar)', 'PMS / PS (bar)'], 'num'], ['tp', ['Test pressure at top (bar)', 'Pression d’épreuve en haut (bar)'], 'num'], ['basis', ['How the test pressure was calculated', 'Calcul de la pression d’épreuve']],
    ['medium', ['Test medium', 'Fluide d’essai']], ['twater', ['Water temperature (°C)', 'Température de l’eau (°C)'], 'num'], ['tmetal', ['Metal temperature (°C)', 'Température du métal (°C)'], 'num'], ['mdmt', ['MDMT (°C)', 'TMin (°C)'], 'num'],
    ['g1', ['Gauge 1 serial', 'Manomètre 1 n° de série']], ['g1r', ['Gauge 1 range max (bar)', 'Manomètre 1 échelle max (bar)'], 'num'], ['g1c', ['Gauge 1 calibration valid until', 'Manomètre 1 étalonnage valide jusqu’au'], 'date'],
    ['g2', ['Gauge 2 serial', 'Manomètre 2 n° de série']], ['g2r', ['Gauge 2 range max (bar)', 'Manomètre 2 échelle max (bar)'], 'num'], ['g2c', ['Gauge 2 calibration valid until', 'Manomètre 2 étalonnage valide jusqu’au'], 'date'],
    ['rv', ['Pump relief valve set (bar)', 'Tarage soupape de pompe (bar)'], 'num'], ['h0', ['Hold start time', 'Début du maintien'], 'time'], ['h1', ['Hold end time', 'Fin du maintien'], 'time'], ['p0', ['Pressure at start (bar)', 'Pression au début (bar)'], 'num'], ['p1', ['Pressure at end (bar)', 'Pression à la fin (bar)'], 'num'], ['pe', ['Examination pressure (bar)', 'Pression d’examen (bar)'], 'num'],
    ['result', ['Result', 'Résultat'], 'sel'], ['remarks', ['Leaks, deformation, remarks', 'Fuites, déformations, observations'], 'area'], ['insp', ['Inspector', 'Inspecteur']], ['wit', ['Witnesses (owner, authority)', 'Témoins (exploitant, autorité)']]
  ];
  let rec = {};
  function recordChecks(r) {
    const w = [], n = (k) => num(r[k]);
    if (isFinite(n('mawp')) && isFinite(n('tp')) && n('tp') < n('mawp')) w.push(L('Test pressure is below the MAWP.', 'La pression d’épreuve est inférieure à la PMS.'));
    [['g1r', 'g1c', 1], ['g2r', 'g2c', 2]].forEach(([rk, ck, i]) => {
      if (isFinite(n(rk)) && isFinite(n('tp'))) { const x = n(rk) / n('tp'); if (x < 1.5 || x > 4) w.push(L(`Gauge ${i} range is ${f(x, 1)} × the test pressure (UG-102: 1.5 to 4 ×, preferably about 2 ×).`, `L’échelle du manomètre ${i} vaut ${f(x, 1)} × l’épreuve (UG-102 : 1,5 à 4 ×, de préférence environ 2 ×).`)); }
      if (r[ck] && r.date && r[ck] < r.date) w.push(L(`Gauge ${i} calibration had expired on the test date.`, `L’étalonnage du manomètre ${i} était expiré à la date de l’épreuve.`));
    });
    if (isFinite(n('tmetal')) && isFinite(n('mdmt')) && n('tmetal') < n('mdmt') + 17) w.push(L('Metal temperature is less than MDMT + 17 °C (UG-99(h) recommendation).', 'Température du métal inférieure à TMin + 17 °C (recommandation UG-99(h)).'));
    if (isFinite(n('pe')) && isFinite(n('tp')) && n('pe') < n('tp') / 1.3 - 0.05) w.push(L(`Examination pressure is below test ÷ 1.3 (${f(n('tp') / 1.3, 2)} bar).`, `Pression d’examen inférieure à épreuve ÷ 1,3 (${f(n('tp') / 1.3, 2)} bar).`));
    if (isFinite(n('p0')) && isFinite(n('p1')) && n('p1') < n('p0') - 0.05) w.push(L(`Pressure fell by ${f(n('p0') - n('p1'), 2)} bar during the hold: record the temperatures and explain it.`, `La pression a baissé de ${f(n('p0') - n('p1'), 2)} bar pendant le maintien : notez les températures et expliquez.`));
    if (isFinite(n('rv')) && isFinite(n('tp')) && n('rv') < n('tp')) w.push(L('Pump relief valve is set below the test pressure.', 'La soupape de pompe est tarée sous la pression d’épreuve.'));
    if (r.h0 && r.h1) { const [a, b] = [r.h0, r.h1].map((t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }); const d = (b - a + 1440) % 1440; w.push(L(`Hold time: ${d} min — check it against your procedure.`, `Durée du maintien : ${d} min — comparez à votre procédure.`)); }
    if (r.result === 'accepted' && /fuite|leak|suint|weep/i.test(r.remarks || '')) w.push(L('Result "accepted" but the remarks mention a leak.', 'Résultat « accepté » mais les observations parlent de fuite.'));
    return w;
  }
  function recordHtml() {
    const list = readJson(KEY_REC, []), warn = recordChecks(rec);
    const field = ([k, l, ty]) => { const v = esc(rec[k] || ''); const lab = `<span>${esc(T(l))}</span>`;
      if (ty === 'sel') return `<label>${lab}<select data-hr="${k}"><option value="">—</option>${[['accepted', ['Accepted', 'Accepté']], ['rejected', ['Rejected', 'Refusé']], ['incomplete', ['Incomplete / to repeat', 'Incomplet / à refaire']]].map(([o, t]) => `<option value="${o}" ${rec[k] === o ? 'selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>`;
      if (ty === 'area') return `<label class="wide">${lab}<textarea data-hr="${k}" rows="3">${v}</textarea></label>`;
      return `<label>${lab}<input data-hr="${k}" value="${v}" ${ty === 'date' ? 'type="date"' : ty === 'time' ? 'type="time"' : ty === 'num' ? 'inputmode="decimal"' : ''}></label>`; };
    return `<p class="cyhy-hint">${L('Fill in the record of a real test. It is saved only on this device. CYCLOPS checks what you type against the usual rules; the governing code and your procedure decide.', 'Remplissez le procès-verbal d’une épreuve réelle. Il est enregistré uniquement sur cet appareil. CYCLOPS vérifie votre saisie par rapport aux règles usuelles ; le code applicable et votre procédure décident.')}</p>
<div class="cyhy-form">${FIELDS.map(field).join('')}</div>
<div class="cyhy-warn" aria-live="polite">${warn.length ? '<b>' + L('Checks', 'Vérifications') + '</b><ul>' + warn.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' : ''}</div>
<div class="cyhy-btns"><button type="button" class="cyhy-go" data-hr-save>💾 ${L('Save', 'Enregistrer')}</button><button type="button" data-hr-print>🖨 ${L('Print / PDF', 'Imprimer / PDF')}</button><button type="button" data-hr-new>＋ ${L('New record', 'Nouveau PV')}</button></div>
${list.length ? `<h3>${L('Saved on this device', 'Enregistrés sur cet appareil')}</h3><ul class="cyhy-saved">${list.map((r, i) => `<li><button type="button" data-hr-load="${i}">${esc(r.date || '—')} · ${esc(r.tag || '?')} · ${esc(r.result || '')}</button><button type="button" data-hr-del="${i}" aria-label="${L('Delete', 'Supprimer')}">🗑</button></li>`).join('')}</ul>` : ''}`;
  }
  function printRecord() {
    const rows = FIELDS.map(([k, l]) => `<tr><th>${esc(T(l))}</th><td>${esc(k === 'result' ? ({ accepted: L('Accepted', 'Accepté'), rejected: L('Rejected', 'Refusé'), incomplete: L('Incomplete / to repeat', 'Incomplet / à refaire') }[rec[k]] || '') : rec[k] || '')}</td></tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(L('Hydrostatic test record', 'Procès-verbal d’épreuve hydraulique'))} ${esc(rec.tag || '')}</title><style>body{font:13px/1.4 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0 0 4px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:5px 8px;text-align:left;vertical-align:top}th{width:38%;background:#f1f3f8}.sig{display:flex;gap:40px;margin-top:30px}.sig div{flex:1;border-top:1px solid #333;padding-top:4px}</style></head><body><h1>${esc(L('Hydrostatic test record', 'Procès-verbal d’épreuve hydraulique'))}</h1><p>AQCS · CYCLOPS</p><table>${rows}</table><div class="sig"><div>${esc(L('Inspector — signature', 'Inspecteur — signature'))}</div><div>${esc(L('Witness — signature', 'Témoin — signature'))}</div></div></body></html>`;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch { /* blocked */ } setTimeout(() => fr.remove(), 1500); }, 250);
  }

  /* ---------- quiz ---------- */
  let qa = {}, qDone = false, qOrder = null;
  function quizHtml() {
    if (!qOrder) qOrder = QUIZ.map((q) => q[1].map((_, i) => i).sort(() => Math.random() - 0.5));
    let right = 0;
    const body = QUIZ.map((q, i) => { const [qq, opts, ans, why] = q; const chosen = qa[i]; if (qDone && chosen === ans) right++;
      return `<fieldset class="cyhy-q"><legend>${i + 1}. ${esc(T(qq))}</legend>${qOrder[i].map((o) => `<label class="${qDone ? (o === ans ? 'ok' : chosen === o ? 'ko' : '') : ''}"><input type="radio" name="cyhyq${i}" data-hq="${i}" value="${o}" ${chosen === o ? 'checked' : ''} ${qDone ? 'disabled' : ''}> ${esc(T(opts[o]))}</label>`).join('')}${qDone ? `<p class="cyhy-why">${esc(T(why))}</p>` : ''}</fieldset>`; }).join('');
    return `${qDone ? `<div class="cyhy-score ${right / QUIZ.length >= 0.8 ? 'ok' : 'ko'}">${right} / ${QUIZ.length}</div>` : ''}${body}
<div class="cyhy-btns">${qDone ? `<button type="button" class="cyhy-go" data-hq-again>🔁 ${L('Try again', 'Recommencer')}</button>` : `<button type="button" class="cyhy-go" data-hq-check ${Object.keys(qa).length < QUIZ.length ? 'disabled' : ''}>${L('Check my answers', 'Vérifier mes réponses')} (${Object.keys(qa).length}/${QUIZ.length})</button>`}</div>`;
  }

  /* ---------- calculators tab ---------- */
  function calcHtml() {
    const list = ['apvg-test', 'hydro-water', 'hydro-temp', 'hydro-energy', 'apvg-mawp', 'apvg-pipe', 'apvg-psv'];
    const all = (window.CYWORK && window.CYWORK.CALCS) || [];
    return `<p class="cyhy-hint">${L('Each opens in the engineering workspace with the formula, your values and the result.', 'Chacun s’ouvre dans l’atelier de calcul avec la formule, vos valeurs et le résultat.')}</p><div class="cyhy-calcs">${list.map((id) => all.find((c) => c.id === id)).filter(Boolean).map((c) => `<button type="button" data-hy-calc="${c.id}"><i>${c.icon || '🧮'}</i><b>${esc(T(c.t))}</b><span>${esc(T(c.intro))}</span></button>`).join('')}</div>`;
  }

  /* ============================ shell ============================ */
  const TABS = [['learn', '📘', ['Course', 'Cours']], ['sim', '🛢', ['Test simulator', 'Simulateur d’épreuve']], ['calc', '🧮', ['Calculators', 'Calculateurs']], ['record', '📝', ['Test record', 'Procès-verbal']], ['quiz', '❓', ['Quiz', 'Quiz']]];
  function draw() {
    if (!ui || !ui.dlg.isConnected) return;
    const keepScroll = ui.body.scrollTop;
    let inner = '';
    if (tab === 'learn') inner = `<div class="cyhy-course">${COURSE.map((c, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(T(c.t))}</summary><div>${T(c.b)}</div></details>`).join('')}</div><div class="cyhy-btns"><button type="button" class="cyhy-go" data-hy-tab="sim">🛢 ${L('Now run a test in the simulator', 'Faites maintenant une épreuve au simulateur')}</button></div>`;
    else if (tab === 'sim') inner = simHtml();
    else if (tab === 'calc') inner = calcHtml();
    else if (tab === 'record') inner = recordHtml();
    else inner = quizHtml();
    ui.body.innerHTML = `<nav class="cylab-tabs">${TABS.map(([k, ic, t]) => `<button type="button" data-hy-tab="${k}" class="${tab === k ? 'on' : ''}">${ic} ${esc(T(t))}</button>`).join('')}</nav>${inner}`;
    ui.body.scrollTop = keepScroll;
  }
  function onClick(e) {
    const t = e.target.closest('button, [data-hv], [data-hp]'); if (!t) return;
    const d = t.dataset;
    if (d.hyTab) { tab = d.hyTab; draw(); ui.body.scrollTop = 0; return; }
    if (d.hv) { toggleValve(d.hv); return draw(); }
    if (d.hp) { if (s.phase === 'inspect') examine(d.hp); return draw(); }
    if (d.hyTemp) { s.prep.temp = d.hyTemp; return draw(); }
    if (d.hyNext) { next(d.hyNext); return draw(); }
    if ('hyFill' in d) { s.pumpFill = !s.pumpFill; if (s.pumpFill) startFillLoop(); else stopTimer(); return draw(); }
    if (d.hyPump) { pump(Number(d.hyPump)); return draw(); }
    if ('hyStage' in d) { s.stages.push(s.p); say(`Stage at ${f(s.p, 2)} bar (${f(100 * s.p / tpVal(), 0)} %): pressure steady, G1 and G2 agree, nothing seen from the safe position.`, `Palier à ${f(s.p, 2)} bar (${f(100 * s.p / tpVal(), 0)} %) : pression stable, G1 et G2 concordent, rien d’anormal depuis la position sûre.`); return draw(); }
    if ('hyBleed' in d) { bleed(); return draw(); }
    if (d.hyFix) { s.fixed[d.hyFix] = s.prep[d.hyFix]; s.prep[d.hyFix] = d.hyFix === 'sv' ? 'remove' : 'ok'; s.svLift = false; s.rvLift = false; s.p = 0; say(d.hyFix === 'sv' ? 'Depressurised; safety valve removed and the nozzle blinded. Raise the pressure again in stages.' : 'Depressurised; pump relief valve re-set slightly above the test pressure. Raise the pressure again in stages.', d.hyFix === 'sv' ? 'Décompressé ; soupape déposée et piquage obturé. Remontez la pression par paliers.' : 'Décompressé ; soupape de pompe retarée légèrement au-dessus de l’épreuve. Remontez la pression par paliers.'); return draw(); }
    if (d.hyDec) { s.decision = d.hyDec; s.phase = 'drain'; say('Decision recorded. Now depressurise and drain.', 'Décision notée. Décompressez et vidangez.'); return draw(); }
    if ('hyDepress' in d) { depress(); return draw(); }
    if ('hyAgain' in d) { stopTimer(); s = newJob(); return draw(); }
    if (d.hyCalc) { if (window.CYWORK) window.CYWORK.open(d.hyCalc); return; }
    if ('hrSave' in d) { const list = readJson(KEY_REC, []); const copy = { ...rec, saved: new Date().toISOString() }; const i = list.findIndex((r) => r.saved && r.saved === rec.saved); if (i >= 0) list[i] = copy; else list.unshift(copy); rec = copy; writeJson(KEY_REC, list.slice(0, 50)); return draw(); }
    if ('hrPrint' in d) return printRecord();
    if ('hrNew' in d) { rec = {}; return draw(); }
    if (d.hrLoad) { rec = { ...(readJson(KEY_REC, [])[Number(d.hrLoad)] || {}) }; return draw(); }
    if (d.hrDel) { const list = readJson(KEY_REC, []); if (confirm(L('Delete this record from this device? This cannot be undone.', 'Supprimer ce procès-verbal de cet appareil ? Action définitive.'))) { list.splice(Number(d.hrDel), 1); writeJson(KEY_REC, list); } return draw(); }
    if ('hqCheck' in d) { qDone = true; draw(); ui.body.scrollTop = 0; return; }
    if ('hqAgain' in d) { qa = {}; qDone = false; qOrder = null; draw(); ui.body.scrollTop = 0; }
  }
  function onInput(e) {
    const t = e.target, d = t.dataset;
    if ('hyTp' in d) { s.tpIn = t.value; const b = ui.body.querySelector('[data-hy-next="fill"]'); if (b) b.disabled = !(Object.keys(s.prep).length >= 7 && s.tpIn); return; }
    if (d.hyPrep) { if (t.value) s.prep[d.hyPrep] = d.hyPrep === 'gauge' ? Number(t.value) : t.value; else delete s.prep[d.hyPrep]; if (e.type === 'change') draw(); return; }
    if (d.hr) { rec[d.hr] = t.value; if (e.type === 'change') { const w = ui.body.querySelector('.cyhy-warn'); const list = recordChecks(rec); if (w) w.innerHTML = list.length ? '<b>' + L('Checks', 'Vérifications') + '</b><ul>' + list.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' : ''; } return; }
    if (d.hq != null && t.checked) { qa[Number(d.hq)] = Number(t.value); const b = ui.body.querySelector('[data-hq-check]'); if (b) { b.disabled = Object.keys(qa).length < QUIZ.length; b.textContent = L('Check my answers', 'Vérifier mes réponses') + ` (${Object.keys(qa).length}/${QUIZ.length})`; } }
  }
  function onKey(e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-hv],[data-hp]')) { e.preventDefault(); onClick(e); } }

  const css = `
.cyhy-course details { border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; margin-bottom: 8px; background: rgba(16, 25, 35, .45); }
.cyhy-course summary { font-size: 1.02rem; } .cyhy-course li { margin: 5px 0; } .cyhy-src { color: #ffd27a; font-size: 12px; }
.cyhy-prof { width: 100%; max-width: 680px; display: block; margin: 8px 0; }
.cyhy-btns { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 10px 0; }
.cyhy-go { background: var(--accent); border-color: var(--accent); color: #fff; } .cyhy-go[disabled] { opacity: .45; cursor: not-allowed; }
.cyhy-hint { color: var(--muted); font-size: 13px; }
.cyhy-steps { display: flex; flex-wrap: wrap; gap: 4px; list-style: none; padding: 0; margin: 0 0 10px; counter-reset: s; }
.cyhy-steps li { counter-increment: s; font-size: 12px; padding: 4px 10px; border-radius: 99px; border: 1px solid var(--line); color: var(--muted); }
.cyhy-steps li::before { content: counter(s) ' · '; } .cyhy-steps li.on { background: var(--accent); border-color: var(--accent); color: #fff; } .cyhy-steps li.done { border-color: #42c991; color: #7de2b5; }
.cyhy-simgrid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(280px, 1fr); gap: 14px; align-items: start; }
.cyhy-svg { width: 100%; background: radial-gradient(circle at 50% 40%, #1b2a52, #0c1530); border: 1px solid var(--line); border-radius: 10px; }
.cyhy-chart { width: 100%; margin-top: 8px; }
.cyhy-valve, .cyhy-spot { cursor: pointer; } .cyhy-valve:focus, .cyhy-spot:focus { outline: none; } .cyhy-valve:focus-visible path, .cyhy-spot:focus-visible circle { stroke: #fff; stroke-width: 3; }
.cyhy-valve:hover path { filter: brightness(1.25); }
.cyhy-drip { animation: cyhy-drip 1.1s ease-in infinite; } @keyframes cyhy-drip { from { transform: translateY(0); opacity: 1; } to { transform: translateY(18px); opacity: 0; } }
.cyhy-spray { animation: cyhy-spray .5s linear infinite alternate; } @keyframes cyhy-spray { from { opacity: .5; } to { opacity: 1; } }
.cyhy-ctl p { margin: 0 0 8px; } .cyhy-meter { font-family: ui-monospace, Consolas, monospace; color: #9ed0ff; }
.cyhy-log { list-style: none; padding: 0; margin: 10px 0 0; font-size: 13px; } .cyhy-log li { padding: 5px 8px; border-left: 3px solid var(--blue); background: rgba(61, 169, 255, .08); margin-bottom: 4px; border-radius: 0 6px 6px 0; }
.cyhy-log li:first-child { border-left-color: #ffd27a; }
.cyhy-brief { border: 1px solid #e0a526; border-radius: 10px; padding: 10px 12px; background: rgba(224, 165, 38, .08); margin-bottom: 10px; font-size: 13.5px; }
.cyhy-prep { display: grid; gap: 8px; } .cyhy-prep label, .cyhy-form label { display: grid; gap: 3px; font-size: 13px; color: var(--muted); }
.cyhy-prep input, .cyhy-prep select, .cyhy-form input, .cyhy-form select, .cyhy-form textarea { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); padding: 7px 9px; font: inherit; }
.cyhy-temp { display: grid; gap: 6px; font-size: 13px; color: var(--muted); } .cyhy-temp b { color: var(--text); } .cyhy-temp .cyhy-btns { margin: 0; } .cyhy-temp small { color: #7de2b5; }
.cyhy-choices { display: grid; gap: 8px; } .cyhy-choices button { text-align: left; }
.cyhy-score { font-size: 2.4rem; font-weight: 800; margin: 4px 0 10px; } .cyhy-score small { display: block; font-size: 13px; font-weight: 400; color: var(--muted); } .cyhy-score.ok { color: #7de2b5; } .cyhy-score.ko { color: #ffadb4; }
.cyhy-debrief { list-style: none; padding: 0; display: grid; gap: 6px; } .cyhy-debrief li { border: 1px solid var(--line); border-radius: 8px; padding: 7px 10px; display: grid; gap: 2px; }
.cyhy-debrief li.ok { border-color: rgba(66, 201, 145, .55); } .cyhy-debrief li.ko { border-color: rgba(230, 107, 120, .7); background: rgba(130, 47, 61, .18); } .cyhy-debrief span { color: var(--muted); font-size: 13px; }
.cyhy-calcs { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; } .cyhy-calcs button { text-align: left; display: grid; gap: 4px; padding: 12px; border-radius: 10px; } .cyhy-calcs i { font-style: normal; font-size: 1.5rem; } .cyhy-calcs span { color: var(--muted); font-size: 12.5px; }
.cyhy-form { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 9px; } .cyhy-form .wide { grid-column: 1 / -1; }
.cyhy-warn { margin-top: 10px; color: #ffd27a; font-size: 13px; } .cyhy-warn ul { margin: 4px 0; }
.cyhy-saved { list-style: none; padding: 0; display: grid; gap: 5px; } .cyhy-saved li { display: flex; gap: 6px; } .cyhy-saved li button:first-child { flex: 1; text-align: left; }
.cyhy-q { border: 1px solid var(--line); border-radius: 10px; margin: 0 0 10px; padding: 8px 12px; } .cyhy-q legend { font-weight: 700; padding: 0 6px; }
.cyhy-q label { display: block; padding: 5px 6px; border-radius: 6px; cursor: pointer; } .cyhy-q label.ok { background: rgba(28, 106, 78, .45); } .cyhy-q label.ko { background: rgba(130, 47, 61, .4); }
.cyhy-why { color: var(--muted); font-size: 13px; margin: 6px 0 0; }
html.field .cyhy-course details, html.field .cyhy-q, html.field .cyhy-debrief li { background: #fff; }
@media (max-width: 820px) { .cyhy-simgrid { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) { .cyhy-drip, .cyhy-spray { animation: none; } }
`;
  function open(which) {
    if (!window.CYLAB) return;
    if (which && TABS.some((x) => x[0] === which)) tab = which;
    stopTimer(); if (s && s.phase !== 'done' && s.phase !== 'prep') s.pumpFill = false;
    if (!document.getElementById('cyhy-css')) { const st = document.createElement('style'); st.id = 'cyhy-css'; st.textContent = css; document.head.appendChild(st); }
    ui = window.CYLAB.shell({ cls: 'cyhy', title: '💧 ' + L('Hydrostatic testing', 'Épreuve hydraulique'), sub: L('Course, full test simulator, calculators, test record and quiz · rules as commonly taught — verify the edition', 'Cours, simulateur d’épreuve complet, calculateurs, procès-verbal et quiz · règles telles qu’enseignées — vérifiez l’édition') });
    ui.body.addEventListener('click', onClick); ui.body.addEventListener('input', onInput); ui.body.addEventListener('change', onInput); ui.body.addEventListener('keydown', onKey);
    ui.dlg.addEventListener('close', () => { stopTimer(); if (s && s.phase === 'hold') { s.phase = 'press'; s.holdLog = []; s.log = []; say('The hold was interrupted when the window closed: start it again.', 'Le maintien a été interrompu à la fermeture : redémarrez-le.'); } ui = null; });
    draw();
  }
  const sw = document.getElementById('lang'); if (sw) sw.addEventListener('change', () => { if (ui) draw(); });
  if (window.CYLAB) window.CYLAB.register({ icon: '💧', available: () => true, open: () => open('learn'), title: () => L('Hydrostatic testing', 'Épreuve hydraulique'), desc: () => L('Course, complete test simulator with valves and gauges, calculators, test record and quiz.', 'Cours, simulateur d’épreuve complet avec vannes et manomètres, calculateurs, procès-verbal et quiz.') });
  window.CYHYDRO = { open, CALCS, QUIZ, COURSE, _sim: () => s, _new: () => { s = newJob(); return s; }, _score: () => score() };
}());
