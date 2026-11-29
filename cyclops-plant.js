/* CYCLOPS 3D virtual plant: walk around a small process unit (pressure vessel, pipe rack with an insulated line,
   storage tank, gantry crane, electrical panel, weld shop) and find the defects hidden for this mission.
   For each defect found: "What is it?" and "How do you confirm it?", with the explanation and the matching 3D lesson.
   A thermal camera mode shows what the eye cannot see (an overheated terminal). Score, time, false calls, report.
   Training simulation: the defects are illustrations; real limits come from the code and the approved procedure.
   window.CYPLANT = { open() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (v) => (Array.isArray(v) ? v[L(0, 1)] : v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const css = `
.cypl .cylab-body { padding: 0; overflow: hidden; display: grid; grid-template-rows: auto 1fr; }
.cypl-hud { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 10px; border-bottom: 1px solid var(--line); background: var(--panel); }
.cypl-hud .cypl-stat { font-weight: 800; padding: 4px 10px; border-radius: 99px; border: 1px solid var(--line); white-space: nowrap; }
.cypl-hud select { border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--text); padding: 6px 8px; font: inherit; }
.cypl-hud .on { background: #c0392b; border-color: #c0392b; color: #fff; }
.cypl-v { position: relative; min-height: 0; background: #9fb4c8; touch-action: none; }
.cypl-v > canvas { display: block; width: 100%; height: 100%; outline: none; cursor: crosshair; }
.cypl-pad { position: absolute; right: 10px; bottom: 10px; display: grid; grid-template-columns: repeat(3, 44px); gap: 4px; }
.cypl-pad button { width: 44px; height: 44px; padding: 0; border-radius: 10px; background: rgba(8, 17, 38, .78); color: #fff; font-size: 1.1rem; border: 1px solid rgba(255,255,255,.25); touch-action: none; }
.cypl-tip { position: absolute; left: 10px; bottom: 10px; max-width: min(60%, 420px); background: rgba(8, 17, 38, .78); color: #e8f0ff; border-radius: 10px; padding: 6px 10px; font-size: 12px; pointer-events: none; }
.cypl-toast { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); background: rgba(8, 17, 38, .9); color: #fff; border-radius: 10px; padding: 8px 14px; font-weight: 700; pointer-events: none; transition: opacity .3s; max-width: 90%; text-align: center; }
.cypl-card { position: absolute; inset: 0; display: grid; place-items: center; padding: 14px; background: rgba(3, 7, 20, .55); overflow: auto; }
.cypl-card > div { width: min(560px, 100%); background: var(--bg); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; box-shadow: 0 20px 60px rgba(0,0,0,.5); max-height: 100%; overflow: auto; box-sizing: border-box; }
.cypl-card h2 { margin: 0 0 6px; font-size: 1.25rem; } .cypl-card h3 { margin: 14px 0 6px; font-size: 1rem; }
.cypl-opts { display: grid; gap: 8px; } .cypl-opts button { text-align: left; padding: 11px 12px; border-radius: 10px; font-weight: 650; }
.cypl-opts button.ok { background: #1e7a4a; border-color: #2fae6b; color: #fff; } .cypl-opts button.ko { background: #8e2b2b; border-color: #c0392b; color: #fff; }
.cypl-why { border-left: 4px solid var(--blue); background: rgba(61,169,255,.08); padding: 8px 12px; border-radius: 6px; margin-top: 10px; }
.cypl-go { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 800; padding: 11px 18px; }
.cypl-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.cypl-legend { position: absolute; left: 10px; top: 10px; display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,.6); color: #fff; padding: 4px 8px; border-radius: 8px; font-size: 12px; }
.cypl-legend i { display: block; width: 120px; height: 10px; border-radius: 4px; background: linear-gradient(90deg, #120a3c, #3b1f8f, #b5179e, #f72585, #ff9f1c, #ffff99); }
.cypl-rep li { margin: 6px 0; } .cypl-rep .miss { color: #ffb4b4; } .cypl-rep .hit { color: #9ef0c0; }
.cypl-note { color: var(--muted); font-size: 12px; }
.cypl-modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin: 10px 0; }
.cypl-modes button { text-align: left; display: grid; gap: 6px; padding: 14px; border-radius: 12px; align-content: start; }
.cypl-modes i { font-style: normal; font-size: 1.9rem; } .cypl-modes b { font-size: 1.05rem; } .cypl-modes span { color: var(--muted); font-size: 13px; line-height: 1.45; }
.cypl-modes button:hover { border-color: var(--blue); }
@media (max-width: 640px) { .cypl-pad { grid-template-columns: repeat(3, 40px); } .cypl-pad button { width: 40px; height: 40px; } .cypl-tip { display: none; } }
`;
  const style = () => { if (!document.getElementById('cypl-css')) { const s = document.createElement('style'); s.id = 'cypl-css'; s.textContent = css; document.head.appendChild(s); } };

  /* ---------------- defects (training illustrations) ---------------- */
  const SRC = () => L('CYCLOPS training summary — check the code edition and the approved procedure.', 'Résumé de formation CYCLOPS — vérifier l’édition du code et la procédure approuvée.');
  const DEFECTS = [
    { id: 'cui', st: 'rack', r: 0.9, name: ['Corrosion under insulation (CUI)', 'Corrosion sous calorifuge (CSC)'],
      q1: [['Corrosion under insulation (CUI) at damaged cladding', 'Corrosion sous calorifuge (CSC) au niveau du bardage abîmé'], ['Creep', 'Fluage'], ['Hydrogen embrittlement', 'Fragilisation par l’hydrogène']],
      q2: [['Remove the insulation locally, VT, then UT thickness (profile RT possible)', 'Retirer le calorifuge localement, VT, puis épaisseur UT (RT de profil possible)'], ['MT only, through the insulation', 'MT seulement, à travers le calorifuge'], ['Hardness test of the cladding', 'Essai de dureté du bardage']],
      why: ['Water enters where the cladding is torn and stays against the warm steel: rust streaks are the sign. The steel under the insulation must be seen and measured.', 'L’eau entre là où le bardage est déchiré et reste contre l’acier chaud : les coulures de rouille en sont le signe. Il faut voir et mesurer l’acier sous le calorifuge.'], link: { dm: /under insulation/i } },
    { id: 'support', st: 'rack', r: 0.7, name: ['Corrosion at a pipe support', 'Corrosion à un support de tuyauterie'],
      q1: [['External corrosion at the support contact point', 'Corrosion externe au point d’appui du support'], ['Erosion from the inside', 'Érosion par l’intérieur'], ['Thermal fatigue', 'Fatigue thermique']],
      q2: [['VT and UT thickness at the contact (lift or move the pipe if needed)', 'VT et épaisseur UT au contact (soulever ou déplacer le tuyau si besoin)'], ['RT of the whole line', 'RT de toute la ligne'], ['PT on the paint', 'PT sur la peinture']],
      why: ['Water and dirt are trapped between the pipe and the support, the paint wears and the wall thins where nobody looks.', 'L’eau et la saleté restent piégées entre le tuyau et le support, la peinture s’use et la paroi s’amincit là où personne ne regarde.'], link: { dm: /atmospheric/i } },
    { id: 'dent', st: 'rack', r: 0.6, name: ['Dent (mechanical damage)', 'Enfoncement (dommage mécanique)'],
      q1: [['Dent / mechanical damage', 'Enfoncement / dommage mécanique'], ['Corrosion pit', 'Piqûre de corrosion'], ['Weld repair', 'Réparation soudée']],
      q2: [['Measure depth and shape, then MT/PT for cracks or gouges in the dent', 'Mesurer la profondeur et la forme, puis MT/PT pour des fissures ou rayures dans l’enfoncement'], ['RT only', 'RT seulement'], ['Nothing: dents are cosmetic', 'Rien : un enfoncement est esthétique']],
      why: ['A dent with a gouge or a crack is much more dangerous than a smooth dent. Its acceptance is an engineering assessment (for example a fitness-for-service evaluation).', 'Un enfoncement avec une rayure ou une fissure est bien plus dangereux qu’un enfoncement lisse. Son acceptation relève d’une évaluation d’ingénierie (par exemple une évaluation d’aptitude au service).'] },
    { id: 'nozzle', st: 'vessel', r: 0.6, name: ['Crack at a nozzle weld', 'Fissure à la soudure d’un piquage'],
      q1: [['Surface-breaking crack at the nozzle weld toe', 'Fissure débouchante au pied de la soudure du piquage'], ['Porosity', 'Porosité'], ['Undercut', 'Caniveau']],
      q2: [['MT (or PT) to find its full length, UT to size its depth', 'MT (ou PT) pour trouver toute sa longueur, UT pour sa profondeur'], ['VT only', 'VT seulement'], ['Hardness test', 'Essai de dureté']],
      why: ['Nozzle welds concentrate stress (pressure, piping loads, vibration). A crack is never left without sizing and an engineering decision.', 'Les soudures de piquage concentrent les contraintes (pression, efforts de tuyauterie, vibrations). Une fissure n’est jamais laissée sans dimensionnement et décision d’ingénierie.'], link: { def: 'crack' } },
    { id: 'coating', st: 'vessel', r: 0.8, name: ['Coating breakdown and external corrosion', 'Revêtement dégradé et corrosion externe'],
      q1: [['Coating breakdown with external corrosion near the saddle', 'Revêtement dégradé avec corrosion externe près de la selle'], ['Creep damage', 'Dommage de fluage'], ['Graphitization', 'Graphitisation']],
      q2: [['VT, remove loose paint, UT thickness grid over the area', 'VT, retirer la peinture non adhérente, grille d’épaisseurs UT sur la zone'], ['RT', 'RT'], ['Eddy current only', 'Courants de Foucault seulement']],
      why: ['Blisters and rust at the bottom and at saddles show where water stays. The remaining wall decides, measured by UT.', 'Cloques et rouille en bas et aux selles montrent où l’eau stagne. L’épaisseur restante décide, mesurée par UT.'], link: { dm: /atmospheric/i } },
    { id: 'chime', st: 'tank', r: 1.1, name: ['Tank bottom and chime corrosion', 'Corrosion du fond et de la bordure du réservoir'],
      q1: [['Soil-side / bottom corrosion at the chime and lower shell', 'Corrosion côté sol / du fond à la bordure et à la virole basse'], ['Caustic cracking', 'Fissuration caustique'], ['Fatigue', 'Fatigue']],
      q2: [['UT of the lower shell and annular plate, and a floor scan (MFL) at the next internal inspection', 'UT de la virole basse et de la tôle annulaire, et scan du fond (MFL) à la prochaine inspection interne'], ['PT of the roof', 'PT du toit'], ['MT of the ladder', 'MT de l’échelle']],
      why: ['Water collects at the chime, where the floor meets the shell. The floor underside cannot be seen from outside: it is measured from inside.', 'L’eau s’accumule à la bordure, là où le fond rejoint la virole. Le dessous du fond ne se voit pas de l’extérieur : il se mesure de l’intérieur.'], link: { dm: /soil/i } },
    { id: 'leak', st: 'tank', r: 0.7, name: ['Leak at a flange', 'Fuite à une bride'],
      q1: [['Leak at the nozzle flange (gasket / bolting)', 'Fuite à la bride du piquage (joint / boulonnerie)'], ['Rain marks only', 'Simples traces de pluie'], ['Painting defect', 'Défaut de peinture']],
      q2: [['Report it, check bolts and gasket under the approved procedure; never re-tighten under pressure without a permit', 'Le signaler, vérifier boulons et joint selon la procédure approuvée ; jamais de resserrage sous pression sans autorisation'], ['Hit the bolts with a hammer', 'Frapper les boulons au marteau'], ['Paint over the stain', 'Repeindre la trace']],
      why: ['Fresh stains under a flange mean product is escaping. Safety first: the fluid, the pressure and the permit decide what can be done.', 'Des traces fraîches sous une bride signifient que le produit s’échappe. Sécurité d’abord : le fluide, la pression et l’autorisation décident de ce qu’on peut faire.'] },
    { id: 'hook', st: 'crane', r: 0.7, name: ['Deformed hook (throat opening)', 'Crochet déformé (ouverture du bec)'],
      q1: [['Hook deformed: the throat opening has increased', 'Crochet déformé : l’ouverture du bec a augmenté'], ['Normal wear of the paint', 'Usure normale de la peinture'], ['The safety latch is optional', 'Le linguet est facultatif']],
      q2: [['Measure the throat opening against the reference; remove from service if over the limit', 'Mesurer l’ouverture par rapport à la référence ; retirer du service si la limite est dépassée'], ['Load test it at a higher load', 'L’éprouver à une charge plus élevée'], ['Weld-repair the hook', 'Réparer le crochet par soudure']],
      why: ['An opened throat means the hook was overloaded. In the CYCLOPS APL course (ASME B30.10, to verify): removal if the opening increased by more than 5 %, not exceeding 6 mm. Hooks are never repaired by welding.', 'Un bec ouvert signifie que le crochet a été surchargé. Dans le cours APL CYCLOPS (ASME B30.10, à vérifier) : retrait si l’ouverture a augmenté de plus de 5 %, sans dépasser 6 mm. Un crochet ne se répare jamais par soudure.'], link: { pro: 'APL' } },
    { id: 'rope', st: 'crane', r: 0.6, name: ['Damaged wire rope (birdcage)', 'Câble endommagé (cage d’oiseau)'],
      q1: [['Wire rope damage: broken wires and birdcaging', 'Câble endommagé : fils cassés et cage d’oiseau'], ['Normal lubrication', 'Graissage normal'], ['Light surface rust only', 'Légère rouille de surface seulement']],
      q2: [['Stop lifting, VT the whole rope, count broken wires against the standard and replace the rope', 'Arrêter le levage, VT de tout le câble, compter les fils cassés selon la norme et remplacer le câble'], ['MT of the rope', 'MT du câble'], ['Paint the damaged part', 'Peindre la partie abîmée']],
      why: ['A birdcage (strands opened out) cannot be repaired: the rope is replaced. Broken-wire limits come from the crane standard and the manufacturer.', 'Une cage d’oiseau (torons écartés) ne se répare pas : le câble est remplacé. Les limites de fils cassés viennent de la norme du pont et du fabricant.'], link: { pro: 'APL' } },
    { id: 'hot', st: 'panel', r: 0.5, ir: true, name: ['Overheated terminal', 'Borne en surchauffe'],
      q1: [['Overheated connection (loose or undersized)', 'Connexion en surchauffe (desserrée ou sous-dimensionnée)'], ['Normal operating temperature', 'Température normale de fonctionnement'], ['Earth fault', 'Défaut à la terre']],
      q2: [['Infrared thermography under load, then lockout and re-tighten or replace', 'Thermographie infrarouge en charge, puis consignation et resserrage ou remplacement'], ['Insulation test while live', 'Mesure d’isolement sous tension'], ['Nothing: it looks fine to the eye', 'Rien : à l’œil tout va bien']],
      why: ['A loose terminal heats up long before it fails or starts a fire, and the eye sees nothing: only thermography under load shows it. Repairs are done dead, after a proven lockout.', 'Une borne desserrée chauffe bien avant de lâcher ou de provoquer un incendie, et l’œil ne voit rien : seule la thermographie en charge la montre. La réparation se fait hors tension, après consignation prouvée.'], link: { pro: 'APE' } },
    { id: 'undercut', st: 'spool', r: 0.45, name: ['Undercut at the weld toe', 'Caniveau au pied de la soudure'],
      q1: [['Undercut', 'Caniveau'], ['Overlap', 'Débordement'], ['Porosity', 'Porosité']],
      q2: [['VT with a weld gauge to measure the depth, then compare with the code limit', 'VT avec une jauge de soudure pour mesurer la profondeur, puis comparer à la limite du code'], ['RT', 'RT'], ['Hardness test', 'Essai de dureté']],
      why: ['Undercut is a groove melted into the base metal along the toe. Its depth is measured and compared with the governing code.', 'Le caniveau est une rainure fondue dans le métal de base le long du pied. Sa profondeur est mesurée et comparée au code applicable.'], link: { def: 'undercut' } },
    { id: 'pores', st: 'spool', r: 0.45, name: ['Surface porosity on the weld', 'Porosités en surface de soudure'],
      q1: [['Surface porosity', 'Porosités de surface'], ['Slag inclusion', 'Inclusion de laitier'], ['Crack', 'Fissure']],
      q2: [['VT, then RT or UT to check for internal porosity', 'VT, puis RT ou UT pour vérifier les porosités internes'], ['MT only', 'MT seulement'], ['Leak test only', 'Épreuve d’étanchéité seulement']],
      why: ['Pores at the surface often mean more gas inside the weld: volumetric NDT checks the rest against the acceptance standard.', 'Des pores en surface signifient souvent plus de gaz à l’intérieur : un contrôle volumique vérifie le reste selon la norme d’acceptation.'], link: { def: 'pore' } }
  ];
  const STATIONS = () => [
    ['overview', L('Whole plant', 'Toute l’unité'), [0, 1.5, -1], 34, 0.55, 0.15],
    ['vessel', L('Pressure vessel', 'Appareil à pression'), [-11, 2.2, -3], 9.5, 0.28, 0.2],
    ['rack', L('Pipe rack', 'Rack de tuyauteries'), [1.5, 4.4, -10], 8, 0.32, 0.05],
    ['tank', L('Storage tank', 'Réservoir de stockage'), [13, 2.4, -4], 14, 0.22, -0.15],
    ['crane', L('Gantry crane', 'Portique de levage'), [0, 3.2, 8], 11, 0.15, 0.2],
    ['panel', L('Electrical panel', 'Armoire électrique'), [-11, 1.3, 7.3], 4.6, 0.12, 0],
    ['spool', L('Weld shop', 'Atelier de soudage'), [10, 1, 7], 3.6, 0.25, 0.05]
  ];

  /* ---------------- state ---------------- */
  let THREE = null, renderer = null, failed = false;
  const st = { ui: null, scene: null, camera: null, raf: 0, yaw: 0.15, pitch: 0.55, dist: 34, target: null, fly: null, ir: false, active: [], found: new Map(), falseCalls: 0, t0: 0, tEnd: 0, count: 5, hot: [], pick: null, card: null, ro: null, phase: 'intro' };
  const loadThree = () => (window.__cyThreeMod ||= import(new URL('./vendor/three.module.min.js', document.baseURI).href)).then((m) => { THREE = m; }).catch((e) => { failed = true; console.warn('CYCLOPS plant: 3D unavailable', e); });

  /* ---------------- textures ---------------- */
  function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function canvasTex(draw, w = 256, h = 256, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  const TEX = {};
  function textures() {
    if (TEX.ready) return;
    TEX.concrete = canvasTex((g, w, h) => { const r = rng(3); g.fillStyle = '#8d8a83'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${60 + r() * 80},${60 + r() * 75},${55 + r() * 70},${0.08 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, 256, 256, [16, 16]);
    TEX.rust = (seed, a = 1) => canvasTex((g, w, h) => { const r = rng(seed); for (let i = 0; i < 160; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8, y = h / 2 + (r() - 0.5) * h * 0.8, rad = 6 + r() * 28; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const col = ['122,59,18', '142,74,26', '160,88,31', '90,42,12', '184,105,42'][Math.floor(r() * 5)]; gr.addColorStop(0, `rgba(${col},${0.55 * a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,18,6,${0.5 * a})`; g.beginPath(); g.arc(w / 2 + (r() - 0.5) * w * 0.6, h / 2 + (r() - 0.5) * h * 0.6, 1 + r() * 4, 0, 7); g.fill(); } });
    TEX.streak = canvasTex((g, w, h) => { const r = rng(9); for (let i = 0; i < 26; i++) { const x = w * 0.25 + r() * w * 0.5, len = h * (0.4 + r() * 0.6); const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(120,58,16,.85)'); gr.addColorStop(1, 'rgba(120,58,16,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + r() * 5, len); } g.fillStyle = 'rgba(30,30,32,.95)'; g.beginPath(); g.moveTo(w * 0.2, 0); g.lineTo(w * 0.8, 0); g.lineTo(w * 0.62, h * 0.22); g.lineTo(w * 0.35, h * 0.18); g.closePath(); g.fill(); }, 256, 256);
    TEX.crack = canvasTex((g, w, h) => { const r = rng(5); const bleed = g.createLinearGradient(0, h / 2 - 34, 0, h / 2 + 34); bleed.addColorStop(0, 'rgba(130,64,22,0)'); bleed.addColorStop(.5, 'rgba(130,64,22,.55)'); bleed.addColorStop(1, 'rgba(130,64,22,0)'); g.fillStyle = bleed; g.fillRect(4, h / 2 - 34, w - 8, 68); g.strokeStyle = 'rgba(10,8,6,1)'; g.lineWidth = 5; g.beginPath(); let x = 10, y = h / 2; g.moveTo(x, y); while (x < w - 10) { x += 6 + r() * 10; y += (r() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); const bx = 30 + r() * (w - 60), by = h / 2 + (r() - 0.5) * 10; g.moveTo(bx, by); g.lineTo(bx + (r() - 0.5) * 30, by + (r() - 0.5) * 40); g.stroke(); } const gr = g.createLinearGradient(0, h / 2 - 20, 0, h / 2 + 20); gr.addColorStop(0, 'rgba(110,60,25,0)'); gr.addColorStop(.5, 'rgba(110,60,25,.35)'); gr.addColorStop(1, 'rgba(110,60,25,0)'); g.fillStyle = gr; g.fillRect(0, h / 2 - 20, w, 40); }, 256, 128);
    TEX.blister = canvasTex((g, w, h) => { const r = rng(11); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.85, y = h / 2 + (r() - 0.5) * h * 0.7, rad = 3 + r() * 10; const gr = g.createRadialGradient(x - rad / 3, y - rad / 3, 0, x, y, rad); gr.addColorStop(0, 'rgba(250,250,245,.9)'); gr.addColorStop(.7, 'rgba(170,160,150,.8)'); gr.addColorStop(1, 'rgba(110,55,20,.9)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); } });
    TEX.stain = canvasTex((g, w, h) => { const r = rng(13); for (let i = 0; i < 18; i++) { const x = w * 0.3 + r() * w * 0.4, len = h * (0.5 + r() * 0.5); const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(35,30,22,.85)'); gr.addColorStop(1, 'rgba(35,30,22,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 9, len); } }, 128, 256);
    TEX.dent = canvasTex((g, w, h) => { const gr = g.createRadialGradient(w * 0.45, h * 0.45, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(10,12,14,.65)'); gr.addColorStop(.55, 'rgba(10,12,14,.35)'); gr.addColorStop(.8, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,200,200,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.3, h * 0.55); g.lineTo(w * 0.7, h * 0.48); g.stroke(); });
    TEX.undercut = canvasTex((g, w, h) => { g.fillStyle = 'rgba(20,18,16,.9)'; g.beginPath(); g.moveTo(0, h * 0.42); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.42 + Math.sin(x / 9) * 3); for (let x = w; x >= 0; x -= 8) g.lineTo(x, h * 0.58 + Math.sin(x / 7) * 3); g.fill(); g.fillStyle = 'rgba(220,220,225,.35)'; g.fillRect(0, h * 0.36, w, 3); }, 256, 64);
    TEX.pores = canvasTex((g, w, h) => { const r = rng(17); for (let i = 0; i < 14; i++) { const x = 20 + r() * (w - 40), y = 14 + r() * (h - 28), rad = 3 + r() * 6; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.7, 'rgba(30,25,20,.9)'); gr.addColorStop(1, 'rgba(200,200,205,.6)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); } }, 256, 96);
    TEX.cladding = canvasTex((g, w, h) => { g.fillStyle = '#c9ced3'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.10)'; g.fillRect(x, 0, 8, h); } }, 128, 128, [10, 1]);
    TEX.breakers = canvasTex((g, w, h) => { g.fillStyle = '#d8dad6'; g.fillRect(0, 0, w, h); for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const x = 14 + i * 26, y = 18 + row * 70; g.fillStyle = '#f4f4f0'; g.fillRect(x, y, 20, 46); g.fillStyle = '#2f3134'; g.fillRect(x + 7, y + 12, 6, 14); g.fillStyle = '#555'; g.fillRect(x, y + 50, 20, 4); } g.fillStyle = '#1d1f22'; g.fillRect(0, h - 26, w, 12); for (let i = 0; i < 14; i++) { g.fillStyle = ['#a33', '#333', '#c80', '#36c'][i % 4]; g.fillRect(8 + i * 17, h - 24, 10, 8); } }, 256, 256);
    TEX.hot = canvasTex((g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(.25, 'rgba(255,190,40,.95)'); gr.addColorStop(.5, 'rgba(247,37,133,.75)'); gr.addColorStop(.8, 'rgba(120,30,160,.35)'); gr.addColorStop(1, 'rgba(60,20,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 128, 128);
    TEX.ready = true;
  }

  /* ---------------- scene ---------------- */
  function mat(color, rough = 0.6, metal = 0.2, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); }
  function mesh(geo, m, pos, rot) { const o = new THREE.Mesh(geo, m); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); o.castShadow = true; o.receiveShadow = true; return o; }
  // A flat image laid on a surface: p = point on the surface, n = outward normal.
  function decal(group, tex, w, h, p, n, defectId, spin = 0) {
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.85, metalness: 0.1 });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    const N = new THREE.Vector3(...n).normalize(); o.position.set(...p).addScaledVector(N, 0.012); o.lookAt(o.position.clone().add(N)); o.rotateZ(spin);
    o.userData.defect = defectId; o.userData.decal = true; group.add(o);
    if (defectId && !SPOT[defectId + ':set']) { SPOT[defectId] = o.position.toArray(); SPOT[defectId + ':set'] = true; } // the hit test uses where it is really drawn
    return o;
  }
  const onPipe = (x, cy, cz, r, th) => ({ p: [x, cy + r * Math.cos(th), cz + r * Math.sin(th)], n: [0, Math.cos(th), Math.sin(th)] }); // pipe along x, th from the top towards +z
  const onTank = (cx, cz, r, y, ph) => ({ p: [cx + r * Math.sin(ph), y, cz + r * Math.cos(ph)], n: [Math.sin(ph), 0, Math.cos(ph)] });

  function build() {
    textures();
    for (const k of Object.keys(SPOT)) if (k.endsWith(':set')) delete SPOT[k];
    const S = new THREE.Scene();
    S.background = new THREE.Color(0xa9c2d8); S.fog = new THREE.Fog(0xa9c2d8, 45, 110);
    const hemi = new THREE.HemisphereLight(0xe4eeff, 0x4a4236, 1.1); S.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3e0, 2.4); sun.position.set(18, 28, 14); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 }); sun.shadow.bias = -0.0004; S.add(sun);
    const ground = mesh(new THREE.PlaneGeometry(120, 120), mat(0xffffff, 0.95, 0, { map: TEX.concrete }), [0, 0, 0], [-Math.PI / 2, 0, 0]); ground.castShadow = false; S.add(ground);
    const lines = new THREE.Group(); for (const [x, z, w, d] of [[0, 2.2, 40, 0.15], [0, -15.5, 40, 0.15], [-18, -6.5, 0.15, 18], [18.5, -6.5, 0.15, 18]]) lines.add(mesh(new THREE.BoxGeometry(w, 0.02, d), mat(0xf2c200, 0.7, 0), [x, 0.01, z])); S.add(lines);
    const on = new Set(st.active.map((d) => d.id));
    const G = new THREE.Group(); S.add(G);
    const paint = mat(0xd9dcd6, 0.55, 0.15), steel = mat(0x8a9097, 0.45, 0.6), yellow = mat(0xe8b923, 0.5, 0.2), dark = mat(0x2a2d31, 0.6, 0.4), green = mat(0x3f7f57, 0.55, 0.15), white = mat(0xeef0ee, 0.6, 0.1);

    // --- pressure vessel (horizontal drum on saddles) ---
    const V = [-11, 2.2, -3], VR = 1.1;
    G.add(mesh(new THREE.CylinderGeometry(VR, VR, 6, 48), paint, V, [0, 0, Math.PI / 2]));
    for (const s of [-1, 1]) { const head = mesh(new THREE.SphereGeometry(VR, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), paint, [V[0] + s * 3, V[1], V[2]], [0, 0, -s * Math.PI / 2]); head.scale.set(1, 0.5, 1); G.add(head); }
    for (const x of [-12.9, -9.1]) { G.add(mesh(new THREE.BoxGeometry(0.35, 1.15, 1.9), steel, [x, 0.58, V[2]])); }
    for (const x of [-12, -10]) G.add(mesh(new THREE.TorusGeometry(VR + 0.01, 0.025, 8, 64), steel, [x, V[1], V[2]], [0, Math.PI / 2, 0]));
    G.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.8, 24), paint, [-10, V[1] + VR + 0.3, V[2]]));
    G.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 32), steel, [-10, V[1] + VR + 0.72, V[2]]));
    G.add(mesh(new THREE.TorusGeometry(0.26, 0.03, 8, 32), steel, [-10, V[1] + VR - 0.06, V[2]], [Math.PI / 2, 0, 0]));
    G.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.02), mat(0xb8c4cc, 0.3, 0.8), [-11.8, V[1] + 0.3, V[2] + VR + 0.01]));
    if (on.has('nozzle')) { const q = onPipe(-10, V[1], V[2], VR, 0.28); decal(G, TEX.crack, 0.5, 0.22, q.p, q.n, 'nozzle', 0.05); } // along the toe, on the shell just in front of the nozzle
    if (on.has('coating')) { const q = onPipe(-9.6, V[1], V[2], VR, 2.35); decal(G, TEX.blister, 1.1, 0.7, q.p, q.n, 'coating'); decal(G, TEX.rust(21), 0.9, 0.6, q.p, q.n, 'coating', 0.4); }

    // --- pipe rack ---
    const RZ = -10, BEAM = 4.3;
    for (const x of [-6, 0, 6]) { for (const z of [RZ - 1.2, RZ + 1.2]) G.add(mesh(new THREE.BoxGeometry(0.25, BEAM, 0.25), yellow, [x, BEAM / 2, z])); G.add(mesh(new THREE.BoxGeometry(0.25, 0.22, 2.7), yellow, [x, BEAM - 0.11, RZ])); }
    for (const z of [RZ - 1.2, RZ + 1.2]) G.add(mesh(new THREE.BoxGeometry(12.3, 0.2, 0.2), yellow, [0, BEAM - 0.1, z]));
    const p1 = { z: RZ + 0.75, r: 0.2 }, p2 = { z: RZ, r: 0.5 }, p3 = { z: RZ - 0.75, r: 0.16 };
    G.add(mesh(new THREE.CylinderGeometry(p1.r, p1.r, 15, 32), mat(0x9aa1a8, 0.5, 0.5), [0, BEAM + p1.r, p1.z], [0, 0, Math.PI / 2]));
    G.add(mesh(new THREE.CylinderGeometry(p2.r, p2.r, 15, 40), mat(0xffffff, 0.35, 0.75, { map: TEX.cladding }), [0, BEAM + p2.r, p2.z], [0, 0, Math.PI / 2]));
    for (let x = -7; x <= 7; x += 1.2) G.add(mesh(new THREE.TorusGeometry(p2.r + 0.005, 0.012, 6, 40), steel, [x, BEAM + p2.r, p2.z], [0, Math.PI / 2, 0]));
    G.add(mesh(new THREE.CylinderGeometry(p3.r, p3.r, 15, 24), green, [0, BEAM + p3.r, p3.z], [0, 0, Math.PI / 2]));
    if (on.has('cui')) { const q = onPipe(2.8, BEAM + p2.r, p2.z, p2.r, 1.75); decal(G, TEX.streak, 0.9, 0.45, q.p, q.n, 'cui'); }
    if (on.has('support')) { const q = onPipe(6.05, BEAM + p1.r, p1.z, p1.r, 2.4); decal(G, TEX.rust(31), 0.55, 0.32, q.p, q.n, 'support'); }
    if (on.has('dent')) { const q = onPipe(-3.4, BEAM + p3.r, p3.z, p3.r, 1.35); decal(G, TEX.dent, 0.3, 0.26, q.p, q.n, 'dent'); }

    // --- storage tank ---
    const TK = [13, -4], TR = 3.5, TH = 6;
    G.add(mesh(new THREE.CylinderGeometry(TR, TR, TH, 64), white, [TK[0], TH / 2, TK[1]]));
    G.add(mesh(new THREE.ConeGeometry(TR + 0.15, 1, 64), white, [TK[0], TH + 0.5, TK[1]]));
    G.add(mesh(new THREE.CylinderGeometry(TR + 0.3, TR + 0.3, 0.08, 64), steel, [TK[0], 0.04, TK[1]]));
    for (let y = 1.5; y < TH; y += 1.5) G.add(mesh(new THREE.TorusGeometry(TR + 0.005, 0.02, 6, 96), steel, [TK[0], y, TK[1]], [Math.PI / 2, 0, 0]));
    for (const s of [-0.22, 0.22]) G.add(mesh(new THREE.BoxGeometry(0.05, TH + 0.6, 0.05), steel, [TK[0] - TR - 0.25, (TH + 0.6) / 2, TK[1] + s]));
    for (let y = 0.3; y < TH + 0.5; y += 0.35) G.add(mesh(new THREE.BoxGeometry(0.04, 0.04, 0.44), steel, [TK[0] - TR - 0.25, y, TK[1]]));
    { const n = onTank(TK[0], TK[1], TR, 1.5, 0.55); G.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 20), white, [n.p[0] + n.n[0] * 0.25, 1.5, n.p[2] + n.n[2] * 0.25], [Math.PI / 2, 0, -0.55])); const f = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 24), steel, [n.p[0] + n.n[0] * 0.5, 1.5, n.p[2] + n.n[2] * 0.5], [Math.PI / 2, 0, -0.55]); f.rotation.set(Math.PI / 2, 0, -0.55); G.add(f); }
    if (on.has('chime')) { const q = onTank(TK[0], TK[1], TR, 0.35, -0.35); decal(G, TEX.rust(41), 1.2, 0.6, q.p, q.n, 'chime'); }
    if (on.has('leak')) { const q = onTank(TK[0], TK[1], TR, 1.0, 0.55); decal(G, TEX.stain, 0.45, 0.9, q.p, q.n, 'leak'); }

    // --- gantry crane ---
    const CZ = 8, CH = 6;
    for (const x of [-4.5, 4.5]) { for (const z of [CZ - 1, CZ + 1]) { const leg = mesh(new THREE.BoxGeometry(0.3, CH, 0.3), yellow, [x, CH / 2, z], [z > CZ ? -0.12 : 0.12, 0, 0]); G.add(leg); } G.add(mesh(new THREE.BoxGeometry(0.6, 0.3, 2.6), yellow, [x, 0.15, CZ])); }
    G.add(mesh(new THREE.BoxGeometry(9.6, 0.6, 0.6), yellow, [0, CH, CZ]));
    G.add(mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), dark, [0.6, CH - 0.5, CZ]));
    const ropeTop = CH - 0.75, ropeBot = 2.35;
    G.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, ropeTop - ropeBot, 8), mat(0x3a3a3a, 0.4, 0.8), [0.6, (ropeTop + ropeBot) / 2, CZ]));
    G.add(mesh(new THREE.BoxGeometry(0.4, 0.35, 0.25), yellow, [0.6, ropeBot - 0.15, CZ]));
    const opened = on.has('hook');
    const hookArc = opened ? Math.PI * 1.12 : Math.PI * 1.5;
    G.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 12), steel, [0.6, ropeBot - 0.5, CZ]));
    const hook = mesh(new THREE.TorusGeometry(0.2, 0.06, 12, 40, hookArc), steel, [0.6, ropeBot - 0.85, CZ], [0, 0, Math.PI / 2 + (Math.PI * 1.5 - hookArc) / 2]); if (opened) { hook.userData.defect = 'hook'; SPOT.hook = hook.position.toArray(); } G.add(hook);
    if (on.has('rope')) { const b = mesh(new THREE.SphereGeometry(0.075, 12, 8), mat(0x4a4a4a, 0.5, 0.7), [0.6, 3.6, CZ]); b.scale.set(1, 2.2, 1); b.userData.defect = 'rope'; SPOT.rope = b.position.toArray(); G.add(b); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const w = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), mat(0x777777, 0.4, 0.8), [0.6 + Math.cos(a) * 0.08, 3.6 + (i % 3 - 1) * 0.05, CZ + Math.sin(a) * 0.08], [Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9]); w.userData.defect = 'rope'; G.add(w); } }

    // --- electrical panel ---
    const EX = -11, EZ = 7;
    G.add(mesh(new THREE.BoxGeometry(0.4, 0.2, 0.9), dark, [EX, 0.1, EZ]));
    G.add(mesh(new THREE.BoxGeometry(2, 2.2, 0.6), mat(0xbfc4c0, 0.5, 0.3), [EX, 1.3, EZ]));
    const inside = mesh(new THREE.PlaneGeometry(1.8, 1.78), mat(0xffffff, 0.6, 0.1, { map: TEX.breakers }), [EX, 1.22, EZ + 0.301]); G.add(inside);
    const door = mesh(new THREE.BoxGeometry(1, 2.1, 0.04), mat(0xbfc4c0, 0.5, 0.3), [EX + 1.0 + 0.5 * Math.cos(1.2), 1.3, EZ + 0.3 + 0.5 * Math.sin(1.2)], [0, -1.2, 0]); G.add(door);
    G.add(mesh(new THREE.BoxGeometry(0.34, 0.24, 0.02), mat(0xf2c200, 0.6, 0), [EX - 0.55, 2.26, EZ + 0.31])); // warning plate above the breakers, on the cabinet front
    G.add(mesh(new THREE.ConeGeometry(0.08, 0.02, 3), mat(0x111111, 0.6, 0), [EX - 0.55, 2.25, EZ + 0.325], [Math.PI / 2, 0, 0]));
    st.hot = [];
    if (on.has('hot')) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.hot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(EX + 0.45, 0.5, EZ + 0.33); s.scale.set(0.55, 0.55, 1); s.visible = false; s.userData.defect = 'hot'; SPOT.hot = s.position.toArray(); S.add(s); st.hot.push(s); }

    // --- weld shop: pipe spool on stands ---
    const WX = 10, WY = 1, WZ = 7, WR = 0.3;
    for (const x of [8.4, 11.6]) { G.add(mesh(new THREE.BoxGeometry(0.15, WY - 0.05, 0.15), dark, [x, (WY - 0.05) / 2 - WR / 2, WZ])); G.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 0.4), dark, [x, WY - WR - 0.02, WZ])); }
    G.add(mesh(new THREE.CylinderGeometry(WR, WR, 4, 40), mat(0xa9aeb3, 0.62, 0.35), [WX, WY, WZ], [0, 0, Math.PI / 2])); // bare steel, light enough to see weld marks
    G.add(mesh(new THREE.TorusGeometry(WR + 0.012, 0.04, 10, 64), mat(0x8f8a80, 0.5, 0.45), [WX, WY, WZ], [0, Math.PI / 2, 0]));
    G.add(mesh(new THREE.BoxGeometry(1.4, 0.8, 0.7), mat(0x3c6fb4, 0.5, 0.2), [WX + 3, 0.4, WZ - 1.6]));
    if (on.has('undercut')) decal(G, TEX.undercut, 0.26, 0.07, [WX + 0.06, WY, WZ + WR], [0, 0, 1], 'undercut', Math.PI / 2); // beside the bead, along its toe
    if (on.has('pores')) { const q = onPipe(WX - 0.01, WY, WZ, WR + 0.04, 0.75); decal(G, TEX.pores, 0.16, 0.08, q.p, q.n, 'pores', Math.PI / 2); }

    return S;
  }

  // Each defect's position, for the hit test and "show me".
  const SPOT = { cui: [2.8, 4.8, -9.5], support: [6.05, 4.36, -9.13], dent: [-3.4, 4.52, -10.6], nozzle: [-9.95, 3.3, -2.74], coating: [-9.6, 1.45, -2.22], chime: [11.8, 0.35, -0.7], leak: [14.83, 1.0, -1.02], hook: [0.6, 1.5, 8], rope: [0.6, 3.6, 8], hot: [-10.55, 0.5, 7.33], undercut: [10.05, 0.98, 7.31], pores: [9.99, 1.24, 7.24] };
  const STATION_OF = (id) => DEFECTS.find((d) => d.id === id).st;

  /* ---------------- render loop & camera ---------------- */
  function camUpdate() {
    const c = st.camera, t = st.target, cp = Math.cos(st.pitch);
    c.position.set(t.x + Math.sin(st.yaw) * cp * st.dist, t.y + Math.sin(st.pitch) * st.dist, t.z + Math.cos(st.yaw) * cp * st.dist);
    if (c.position.y < 0.3) c.position.y = 0.3;
    c.lookAt(t);
  }
  function flyTo(key) {
    const s = STATIONS().find((x) => x[0] === key); if (!s) return;
    st.station = key;
    st.fly = { from: { t: st.target.clone(), d: st.dist, p: st.pitch, y: st.yaw }, to: { t: new THREE.Vector3(...s[2]), d: s[3], p: s[4], y: s[5] }, k: 0 };
  }
  const showDist = (id) => { const d = DEFECTS.find((x) => x.id === id); return d ? Math.max(1.1, d.r * 3.2) : 3.2; }; // small defects: come closer
  function flyToPoint(p, d = 3.2, pitch = 0.42, yaw = st.yaw) { st.fly = { from: { t: st.target.clone(), d: st.dist, p: st.pitch, y: st.yaw }, to: { t: new THREE.Vector3(...p), d, p: pitch, y: yaw }, k: 0 }; }
  function frame() {
    st.raf = requestAnimationFrame(frame);
    if (!st.scene || !renderer) return;
    if (st.fly) {
      st.fly.k = Math.min(1, st.fly.k + 0.035); const e = 1 - Math.pow(1 - st.fly.k, 3), a = st.fly.from, b = st.fly.to;
      st.target.lerpVectors(a.t, b.t, e); st.dist = a.d + (b.d - a.d) * e; st.pitch = a.p + (b.p - a.p) * e;
      let dy = b.y - a.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); st.yaw = a.y + dy * e;
      if (st.fly.k >= 1) st.fly = null;
    }
    if (st.move) { const k = st.dist * 0.012; st.target.x += (Math.cos(st.yaw) * st.move[0] - Math.sin(st.yaw) * st.move[1]) * k; st.target.z += (-Math.sin(st.yaw) * st.move[0] - Math.cos(st.yaw) * st.move[1]) * k; clampTarget(); }
    camUpdate();
    if (st.phase === 'play') { const tm = st.ui && st.ui.dlg.querySelector('[data-pl-time]'); if (tm) tm.textContent = '⏱ ' + fmt((Date.now() - st.t0) / 1000); }
    renderer.render(st.scene, st.camera);
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function clampTarget() { st.target.x = clamp(st.target.x, -22, 22); st.target.z = clamp(st.target.z, -18, 16); st.target.y = clamp(st.target.y, 0, 8); }
  function fit() {
    if (!renderer || !st.ui) return; const v = st.ui.body.querySelector('.cypl-v'); if (!v) return;
    const w = v.clientWidth, h = v.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); renderer.setSize(w, h, false);
    st.camera.aspect = w / h; st.camera.updateProjectionMatrix();
  }

  /* ---------------- thermal camera ---------------- */
  const IRMAT = {};
  function setIR(on) {
    st.ir = on; if (!st.scene) return;
    IRMAT.cold ||= new THREE.MeshBasicMaterial({ color: 0x1b1650 }); IRMAT.warm ||= new THREE.MeshBasicMaterial({ color: 0x3b1f8f }); IRMAT.ground ||= new THREE.MeshBasicMaterial({ color: 0x120a3c }); IRMAT.sun ||= new THREE.MeshBasicMaterial({ color: 0x5a2a9a });
    st.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.decal) { o.visible = !on; return; } // surface marks are invisible to a thermal camera
      if (on) { o.userData.mat ||= o.material; const p = o.position; o.material = o.geometry.type === 'PlaneGeometry' && p.y < 0.05 ? IRMAT.ground : (Math.abs(p.x + 11) < 1.2 && Math.abs(p.z - 7) < 0.8 ? IRMAT.warm : p.y > 4 ? IRMAT.sun : IRMAT.cold); }
      else if (o.userData.mat) o.material = o.userData.mat;
    });
    st.scene.background = new THREE.Color(on ? 0x07041c : 0xa9c2d8); st.scene.fog.color.set(on ? 0x07041c : 0xa9c2d8);
    st.hot.forEach((s) => { s.visible = on; });
    const legend = st.ui && st.ui.body.querySelector('.cypl-legend'); if (legend) legend.hidden = !on;
    drawHud();
  }

  /* ---------------- picking ---------------- */
  function pick(clientX, clientY) {
    const jobTap = st.mode === 'job' && st.jobPick;
    if (!jobTap && (st.phase !== 'play' || st.card)) return;
    const canvas = renderer.domElement, r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, st.camera);
    const hits = ray.intersectObjects(st.scene.children, true).filter((h) => h.object.visible !== false || h.object.userData.defect);
    if (!hits.length) return;
    const hp = hits[0].point;
    if (jobTap) { st.jobPick(hp.toArray()); return; } // an inspection job asked "tap the part"
    // the nearest hidden defect within its radius (direct hit on a defect mesh counts first)
    let best = null, bd = Infinity;
    const direct = hits.find((h) => h.object.userData.defect && st.active.some((d) => d.id === h.object.userData.defect) && h.distance - hits[0].distance < 0.4);
    if (direct) best = st.active.find((d) => d.id === direct.object.userData.defect);
    else for (const d of st.active) { const dd = hp.distanceTo(new THREE.Vector3(...SPOT[d.id])); if (dd < d.r && dd < bd) { bd = dd; best = d; } }
    if (!best) { st.falseCalls++; toast(L('Nothing abnormal here (false call −20)', 'Rien d’anormal ici (fausse alerte −20)')); drawHud(); return; }
    if (st.found.has(best.id)) { toast(L('Already reported ✔', 'Déjà signalé ✔')); return; }
    if (best.ir && !st.ir) { st.falseCalls++; toast(L('It looks normal to the eye… some defects only show with a thermal camera (−20)', 'À l’œil, tout semble normal… certains défauts ne se voient qu’à la caméra thermique (−20)')); drawHud(); return; }
    ask(best);
  }

  /* ---------------- question card ---------------- */
  function ask(d) {
    const o1 = shuffle(d.q1.map((x, i) => [x, i])), o2 = shuffle(d.q2.map((x, i) => [x, i]));
    const rec = { a1: null, a2: null, t: (Date.now() - st.t0) / 1000 };
    st.card = d;
    const draw = () => {
      const box = st.ui.body.querySelector('.cypl-overlay');
      box.innerHTML = `<div class="cypl-card"><div role="dialog" aria-label="${esc(T2(d.name))}"><h2>🔎 ${L('Defect found!', 'Défaut trouvé !')} <span class="cypl-note">+100</span></h2>
<h3>1. ${L('What is it?', 'Qu’est-ce que c’est ?')}</h3><div class="cypl-opts">${o1.map(([t, i]) => `<button type="button" data-q1="${i}" class="${rec.a1 == null ? '' : i === 0 ? 'ok' : i === rec.a1 ? 'ko' : ''}" ${rec.a1 == null ? '' : 'disabled'}>${esc(T2(t))}</button>`).join('')}</div>
${rec.a1 != null ? `<h3>2. ${L('How do you confirm or inspect it?', 'Comment le confirmer ou l’inspecter ?')}</h3><div class="cypl-opts">${o2.map(([t, i]) => `<button type="button" data-q2="${i}" class="${rec.a2 == null ? '' : i === 0 ? 'ok' : i === rec.a2 ? 'ko' : ''}" ${rec.a2 == null ? '' : 'disabled'}>${esc(T2(t))}</button>`).join('')}</div>` : ''}
${rec.a2 != null ? `<div class="cypl-why">💡 <b>${esc(T2(d.name))}.</b> ${esc(T2(d.why))}<div class="cypl-note">${esc(SRC())}</div></div><div class="cypl-row"><button type="button" class="cypl-go" data-continue>${st.found.size >= st.active.length ? L('See my report', 'Voir mon rapport') : L('Continue the inspection', 'Continuer l’inspection')}</button>${lessonButton(d)}</div>` : ''}</div></div>`;
      box.querySelectorAll('[data-q1]').forEach((b) => b.addEventListener('click', () => { rec.a1 = Number(b.dataset.q1); draw(); }));
      box.querySelectorAll('[data-q2]').forEach((b) => b.addEventListener('click', () => { rec.a2 = Number(b.dataset.q2); st.found.set(d.id, rec); drawHud(); draw(); }));
      const c = box.querySelector('[data-continue]'); if (c) c.addEventListener('click', () => { box.innerHTML = ''; st.card = null; if (st.found.size >= st.active.length) finish(); });
      const l = box.querySelector('[data-lesson]'); if (l) l.addEventListener('click', () => openLesson(d));
    };
    draw();
  }
  function lessonButton(d) { return d.link ? `<button type="button" data-lesson>🧊 ${L('Open the 3D lesson', 'Ouvrir la leçon 3D')}</button>` : ''; }
  function openLesson(d) {
    const k = d.link; if (!k) return;
    if (k.dm && window.CYDM) { const m = (window.CYDM_DATA || []).find((x) => k.dm.test(x.n[0])); if (m) { window.CYDM.open(m.k); return; } }
    if (k.def && window.CYDEF) { window.CYDEF.open(k.def); return; }
    if (k.pro && window.CYPRO) window.CYPRO.open(k.pro);
  }

  /* ---------------- score, HUD, report ---------------- */
  function score() {
    let s = 0;
    for (const r of st.found.values()) s += 100 + (r.a1 === 0 ? 100 : 0) + (r.a2 === 0 ? 100 : 0);
    s -= st.falseCalls * 20;
    const secs = ((st.tEnd || Date.now()) - st.t0) / 1000;
    if (st.found.size === st.active.length && st.active.length) s += Math.max(0, Math.round(300 - secs / 2));
    return Math.max(0, s);
  }
  function drawHud() {
    if (!st.ui) return;
    const h = st.ui.body.querySelector('.cypl-hud'); if (!h) return;
    h.innerHTML = `<select data-pl-go aria-label="${esc(L('Go to', 'Aller à'))}">${STATIONS().map((s) => `<option value="${s[0]}" ${s[0] === st.station ? 'selected' : ''}>📍 ${esc(s[1])}</option>`).join('')}</select>
<button type="button" data-pl-ir class="${st.ir ? 'on' : ''}" aria-pressed="${st.ir}">🌡 ${L('Thermal camera', 'Caméra thermique')}</button>
${st.phase === 'play' ? `<span class="cypl-stat">🔎 ${st.found.size} / ${st.active.length}</span><span class="cypl-stat" data-pl-time>⏱ 0:00</span><span class="cypl-stat">⭐ ${score()}</span>${st.falseCalls ? `<span class="cypl-stat">⚠ ${st.falseCalls}</span>` : ''}<button type="button" data-pl-end>🏁 ${L('End the inspection', 'Terminer l’inspection')}</button>` : ''}`;
    h.querySelector('[data-pl-go]').addEventListener('change', (e) => flyTo(e.target.value));
    h.querySelector('[data-pl-ir]').addEventListener('click', () => setIR(!st.ir));
    const end = h.querySelector('[data-pl-end]'); if (end) end.addEventListener('click', () => { if (st.found.size >= st.active.length || confirm(L('End now? Defects not found count as missed.', 'Terminer maintenant ? Les défauts non trouvés comptent comme manqués.'))) finish(); });
  }
  let toastTimer = 0;
  function toast(text) {
    const t = st.ui && st.ui.body.querySelector('.cypl-toast'); if (!t) return;
    t.textContent = text; t.style.opacity = '1'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 2600);
  }

  // First screen: the two ways to train in the plant.
  function intro() {
    st.phase = 'intro'; st.mode = 'choose'; st.jobPick = null; drawHud();
    if (window.CYINSPECT) window.CYINSPECT.close();
    const box = st.ui.body.querySelector('.cypl-overlay');
    box.innerHTML = `<div class="cypl-card"><div><h2>🏭 ${L('3D virtual plant', 'Unité virtuelle 3D')}</h2><p>${L('Choose how you want to train.', 'Choisissez comment vous entraîner.')}</p>
<div class="cypl-modes"><button type="button" data-mode="job"><i>🧰</i><b>${L('Inspection jobs', 'Travaux d’inspection')}</b><span>${L('Choose the discipline (VT, PT, MT, UT, RT, APVG, APL, APE), what to inspect, and do the inspection step by step with the right tools. Only the right method, done the right way, finds the defects.', 'Choisissez la discipline (VT, PT, MT, UT, RT, APVG, APL, APE), ce que vous inspectez, et faites l’inspection pas à pas avec les bons outils. Seule la bonne méthode, bien appliquée, trouve les défauts.')}</span></button>
<button type="button" data-mode="fps"><i>🎮</i><b>${L('First-person inspector', 'Inspecteur à la première personne')}</b><span>${L('Walk in with your own hands: take the tools, prepare, test and report. UT, PT, MT, VT, RT, APVG, APL, APE.', 'Entrez avec vos mains : prenez les outils, préparez, contrôlez et rapportez. UT, PT, MT, VT, RT, APVG, APL, APE.')}</span></button>
<button type="button" data-mode="hunt"><i>🎯</i><b>${L('Defect hunt', 'Chasse aux défauts')}</b><span>${L('Walk the plant, spot the hidden defects by eye or thermal camera, name them and choose how to confirm them.', 'Parcourez l’unité, repérez les défauts cachés à l’œil ou à la caméra thermique, nommez-les et choisissez comment les confirmer.')}</span></button></div>
<p class="cypl-note">${L('Training simulation, not a certification. Real acceptance comes from the code, the standard and the approved procedure.', 'Simulation de formation, pas une certification. L’acceptation réelle vient du code, de la norme et de la procédure approuvée.')}</p></div></div>`;
    box.querySelector('[data-mode="hunt"]').addEventListener('click', huntIntro);
    box.querySelector('[data-mode="fps"]').addEventListener('click', () => { if (!window.CYFPS) { toast(L('The first-person simulator is not loaded.', 'Le simulateur à la première personne n’est pas chargé.')); return; } if (st.ui) st.ui.close(); setTimeout(() => window.CYFPS.open(), 50); });
    box.querySelector('[data-mode="job"]').addEventListener('click', () => {
      if (!window.CYINSPECT) { toast(L('Inspection jobs are not loaded.', 'Les travaux d’inspection ne sont pas chargés.')); return; }
      box.innerHTML = ''; st.mode = 'job'; st.active = []; if (st.ir) setIR(false); rebuild(); drawHud();
      window.CYINSPECT.open(API);
    });
  }

  function huntIntro() {
    st.phase = 'intro'; st.mode = 'hunt'; drawHud();
    const box = st.ui.body.querySelector('.cypl-overlay');
    box.innerHTML = `<div class="cypl-card"><div><h2>🎯 ${L('Defect hunt', 'Chasse aux défauts')}</h2>
<p>${L('Defects are hidden in this unit: a pressure vessel, a pipe rack, a storage tank, a gantry crane, an electrical panel and a weld shop. Walk around, tap what looks wrong, then say what it is and how you would confirm it.', 'Des défauts sont cachés dans cette unité : un appareil à pression, un rack de tuyauteries, un réservoir, un portique de levage, une armoire électrique et un atelier de soudage. Déplacez-vous, touchez ce qui semble anormal, puis dites ce que c’est et comment le confirmer.')}</p>
<ul class="cypl-note"><li>${L('Drag to look around · wheel or pinch to zoom · ◀ ▶ ▲ ▼ to move · right-drag, Shift-drag or two fingers to slide · the 📍 list flies to each station.', 'Glisser pour regarder · molette ou pincer pour zoomer · ◀ ▶ ▲ ▼ pour avancer · clic droit, Maj+glisser ou deux doigts pour décaler · la liste 📍 vous emmène à chaque poste.')}</li>
<li>${L('Some defects cannot be seen by eye: use the 🌡 thermal camera.', 'Certains défauts ne se voient pas à l’œil : utilisez la 🌡 caméra thermique.')}</li>
<li>${L('Score: +100 found, +100 right name, +100 right method, −20 false call, time bonus if you find them all.', 'Score : +100 trouvé, +100 bon nom, +100 bonne méthode, −20 fausse alerte, bonus de temps si vous trouvez tout.')}</li></ul>
<h3>${L('How many defects?', 'Combien de défauts ?')}</h3><div class="cypl-row">${[[3, L('Easy', 'Facile')], [5, L('Normal', 'Normal')], [8, L('Expert', 'Expert')]].map(([n, t]) => `<button type="button" data-n="${n}" class="${n === st.count ? 'cypl-go' : ''}">${t} · ${n}</button>`).join('')}</div>
<div class="cypl-row"><button type="button" class="cypl-go" data-start>▶ ${L('Start the mission', 'Commencer la mission')}</button><button type="button" data-back>← ${L('Back', 'Retour')}</button></div>
<p class="cypl-note">${L('Training simulation: the defects are illustrations. Real acceptance comes from the code, the standard and the approved procedure.', 'Simulation de formation : les défauts sont des illustrations. L’acceptation réelle vient du code, de la norme et de la procédure approuvée.')}</p></div></div>`;
    box.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { st.count = Number(b.dataset.n); huntIntro(); }));
    box.querySelector('[data-start]').addEventListener('click', () => start());
    box.querySelector('[data-back]').addEventListener('click', intro);
  }

  function start(ids) {
    // a mix of stations: shuffle, then prefer one defect per station before doubling up
    const pool = shuffle(DEFECTS), seen = new Set(), first = [], rest = [];
    for (const d of pool) (seen.has(d.st) ? rest : (seen.add(d.st), first)).push(d);
    st.active = Array.isArray(ids) ? DEFECTS.filter((d) => ids.includes(d.id)) : [...first, ...rest].slice(0, st.count); // ids: a trainer's own set
    st.found = new Map(); st.falseCalls = 0; st.tEnd = 0; st.card = null;
    if (st.ir) st.ir = false;
    rebuild();
    st.t0 = Date.now(); st.phase = 'play';
    st.ui.body.querySelector('.cypl-overlay').innerHTML = '';
    drawHud(); flyTo('overview');
    toast(L(`${st.active.length} defects are hidden. Good inspection!`, `${st.active.length} défauts sont cachés. Bonne inspection !`));
  }

  function finish() {
    st.tEnd = Date.now(); st.phase = 'end'; drawHud();
    const total = st.active.length, found = st.found.size, s = score();
    const right1 = [...st.found.values()].filter((r) => r.a1 === 0).length, right2 = [...st.found.values()].filter((r) => r.a2 === 0).length;
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'plant-mission', score: Math.round((found + right1 + right2) / (total * 3) * 100) } }));
    const box = st.ui.body.querySelector('.cypl-overlay');
    box.innerHTML = `<div class="cypl-card"><div class="cypl-rep"><h2>🏁 ${L('Inspection report', 'Rapport d’inspection')}</h2>
<p><b>⭐ ${s}</b> · 🔎 ${found} / ${total} ${L('found', 'trouvés')} · ✅ ${right1} ${L('right names', 'bons noms')} · 🧪 ${right2} ${L('right methods', 'bonnes méthodes')} · ⚠ ${st.falseCalls} ${L('false calls', 'fausses alertes')} · ⏱ ${fmt((st.tEnd - st.t0) / 1000)}</p>
<ul>${st.active.map((d) => { const r = st.found.get(d.id); return `<li class="${r ? 'hit' : 'miss'}">${r ? '✔' : '✘'} <b>${esc(T2(d.name))}</b> — ${esc(STATIONS().find((x) => x[0] === STATION_OF(d.id))[1])}${r ? ` · ${r.a1 === 0 ? '✅' : '❌'} ${L('name', 'nom')} · ${r.a2 === 0 ? '✅' : '❌'} ${L('method', 'méthode')}` : ''} <button type="button" data-show="${d.id}">👁 ${L('Show me', 'Me montrer')}</button>${d.link ? ` <button type="button" data-les="${d.id}">🧊 ${L('Lesson', 'Leçon')}</button>` : ''}</li>`; }).join('')}</ul>
<p class="cypl-note">${esc(SRC())}</p><div class="cypl-row"><button type="button" class="cypl-go" data-again>🔄 ${L('New mission', 'Nouvelle mission')}</button><button type="button" data-free>🚶 ${L('Walk around freely', 'Se promener librement')}</button></div></div></div>`;
    box.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.show; box.innerHTML = ''; if (DEFECTS.find((d) => d.id === id).ir && !st.ir) setIR(true); flyToPoint(SPOT[id], showDist(id)); setTimeout(() => toast(T2(DEFECTS.find((d) => d.id === id).name)), 900); st.phase = 'review'; addBackToReport(); }));
    box.querySelectorAll('[data-les]').forEach((b) => b.addEventListener('click', () => openLesson(DEFECTS.find((d) => d.id === b.dataset.les))));
    box.querySelector('[data-again]').addEventListener('click', intro);
    box.querySelector('[data-free]').addEventListener('click', () => { box.innerHTML = ''; st.phase = 'review'; addBackToReport(); });
  }
  function addBackToReport() {
    const h = st.ui.body.querySelector('.cypl-hud'); if (!h || h.querySelector('[data-pl-rep]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.plRep = '1'; b.textContent = '📄 ' + L('Report', 'Rapport'); b.addEventListener('click', finish); h.appendChild(b);
  }

  function rebuild() {
    if (st.scene) st.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    st.scene = build();
    if (st.ir) setIR(true);
  }

  /* ---------------- controls ---------------- */
  function bindControls(v) {
    const canvas = renderer.domElement; canvas.tabIndex = 0;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const pts = new Map(); let pinch = 0, panDrag = false, moved = 0, down = null;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); panDrag = e.button === 2 || e.button === 1 || e.shiftKey; moved = 0; down = [e.clientX, e.clientY]; st.fly = null; });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const [px, py] = pts.get(e.pointerId), dx = e.clientX - px, dy = e.clientY - py; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) st.dist = clamp(st.dist * pinch / dist, 1.6, 60); pinch = dist; slide(-dx * 0.5, dy * 0.5); return; }
      if (panDrag) { slide(-dx, dy); return; }
      st.yaw -= dx * 0.006; st.pitch = clamp(st.pitch + dy * 0.005, 0.02, 1.45);
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (down && moved < 8 && e.type === 'pointerup' && e.button === 0) pick(e.clientX, e.clientY); down = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.dist = clamp(st.dist * (1 + Math.sign(e.deltaY) * 0.1), 1.6, 60); }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] }[e.key];
      if (k) { e.preventDefault(); stepMove(k, 3); }
    });
    // ◀ ▶ ▲ ▼ and zoom: press and hold
    v.querySelectorAll('[data-mv]').forEach((b) => {
      const dir = b.dataset.mv.split(',').map(Number);
      const go = (e) => { e.preventDefault(); st.fly = null; if (dir.length === 3) { st.zoom = dir[2]; st.move = null; } else st.move = dir; };
      const stop = () => { st.move = null; st.zoom = 0; };
      b.addEventListener('pointerdown', (e) => { go(e); ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, stop, { once: true })); });
      b.addEventListener('pointerleave', stop);
      b.addEventListener('click', (e) => e.preventDefault());
    });
    const zoomLoop = () => { if (st.zoom) st.dist = clamp(st.dist * (1 + st.zoom * 0.02), 1.6, 60); st.zoomRaf = requestAnimationFrame(zoomLoop); }; st.zoomRaf = requestAnimationFrame(zoomLoop);
  }
  function slide(dx, dy) { const k = st.dist * 0.0016; st.target.x += (Math.cos(st.yaw) * dx) * k - Math.sin(st.yaw) * dy * k; st.target.z += (-Math.sin(st.yaw) * dx) * k - Math.cos(st.yaw) * dy * k; clampTarget(); }
  function stepMove(dir, n) { let i = 0; const t = setInterval(() => { st.move = dir; if (++i > n) { clearInterval(t); st.move = null; } }, 16); }

  /* ---------------- open / close ---------------- */
  async function open() {
    style(); if (!window.CYLAB) return;
    st.ui = window.CYLAB.shell({ cls: 'cypl', title: '🏭 ' + L('3D virtual plant: inspection missions', 'Unité virtuelle 3D : missions d’inspection'), sub: L('Find the hidden defects, name them and choose how to confirm them · training simulation', 'Trouvez les défauts cachés, nommez-les et choisissez comment les confirmer · simulation de formation') });
    st.ui.body.innerHTML = `<div class="cypl-hud"></div><div class="cypl-v"><div class="cypl-legend" hidden><span>${L('cold', 'froid')}</span><i></i><span>${L('hot', 'chaud')}</span></div>
<div class="cypl-tip">${L('Tap anything that looks wrong. Drag to look, pinch or wheel to zoom.', 'Touchez ce qui semble anormal. Glissez pour regarder, pincez ou molette pour zoomer.')}</div><div class="cypl-toast" style="opacity:0" role="status" aria-live="polite"></div>
<div class="cypl-pad" aria-label="${esc(L('Move', 'Se déplacer'))}"><button type="button" data-mv="0,0,1" aria-label="${esc(L('Zoom out', 'Dézoomer'))}">－</button><button type="button" data-mv="0,1" aria-label="${esc(L('Forward', 'Avancer'))}">▲</button><button type="button" data-mv="0,0,-1" aria-label="${esc(L('Zoom in', 'Zoomer'))}">＋</button><button type="button" data-mv="-1,0" aria-label="${esc(L('Left', 'Gauche'))}">◀</button><button type="button" data-mv="0,-1" aria-label="${esc(L('Back', 'Reculer'))}">▼</button><button type="button" data-mv="1,0" aria-label="${esc(L('Right', 'Droite'))}">▶</button></div>
<div class="cypl-overlay"></div></div>`;
    st.ui.dlg.addEventListener('close', close);
    drawHud();
    await loadThree();
    if (failed || !THREE) { st.ui.body.querySelector('.cypl-overlay').innerHTML = `<div class="cypl-card"><div><h2>${L('3D is not available on this device', 'La 3D n’est pas disponible sur cet appareil')}</h2><p>${L('WebGL could not start. Try Chrome or Edge, or a more recent phone.', 'WebGL n’a pas pu démarrer. Essayez Chrome ou Edge, ou un téléphone plus récent.')}</p></div></div>`; return; }
    try {
      if (!renderer) { renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    } catch (e) { failed = true; renderer = null; st.ui.body.querySelector('.cypl-overlay').innerHTML = `<div class="cypl-card"><div><h2>${L('3D is not available on this device', 'La 3D n’est pas disponible sur cet appareil')}</h2></div></div>`; return; }
    const v = st.ui.body.querySelector('.cypl-v');
    v.prepend(renderer.domElement);
    st.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    st.target = new THREE.Vector3(0, 1.5, -1); st.yaw = 0.15; st.pitch = 0.55; st.dist = 34; st.fly = null; st.ir = false;
    st.active = []; rebuild();
    st.ro = new ResizeObserver(fit); st.ro.observe(v); fit();
    bindControls(v);
    cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(frame);
    intro();
  }
  function close() {
    cancelAnimationFrame(st.raf); cancelAnimationFrame(st.zoomRaf);
    if (st.ro) st.ro.disconnect();
    if (renderer && renderer.domElement.parentNode) renderer.domElement.remove();
    if (window.CYINSPECT) window.CYINSPECT.close();
    st.jobPick = null; st.mode = 'choose';
    st.ui = null; st.phase = 'intro'; st.card = null; st.move = null; st.zoom = 0;
  }

  // What the inspection jobs (cyclops-inspect.js) may do in the 3D plant: move the camera, put tools and
  // inspection media on the parts, ask for a tap on a part, use the thermal camera. Everything they add is
  // tagged and removed together.
  const API = {
    THREE: () => THREE,
    host: () => st.ui && st.ui.body.querySelector('.cypl-v'),
    flyTo, flyToPoint: (p, d, pitch, yaw) => flyToPoint(p, d, pitch, yaw),
    setIR: (on) => setIR(on), ir: () => st.ir, toast,
    onPick: (cb) => { st.jobPick = cb || null; },
    remove: (o) => { if (o && o.parent) { o.parent.remove(o); o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); } },
    add: (o) => { o.userData.job = true; o.traverse((c) => { c.castShadow = true; c.userData.job = true; }); st.scene.add(o); return o; },
    clear: () => { const gone = []; st.scene.traverse((o) => { if (o.userData.job && o.parent === st.scene) gone.push(o); }); gone.forEach((o) => { st.scene.remove(o); o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); }); },
    decal: (tex, w, h, p, n, spin = 0) => { const g = new THREE.Group(); const m = decal(g, tex, w, h, p, n, null, spin); m.userData.decal = false; return API.add(g) && m; },
    canvasTex: (draw, w, h) => canvasTex(draw, w, h),
    tex: (k) => (textures(), k === 'rust' ? TEX.rust(51) : TEX[k]),
    mat, mesh,
    home: () => intro()
  };

  if (window.CYLAB) window.CYLAB.register({ icon: '🏭', available: () => true, open, title: () => L('3D virtual plant: missions', 'Unité virtuelle 3D : missions'), desc: () => L('Walk around a 3D unit, find hidden defects (CUI, cracks, a deformed hook, an overheated terminal…), name them and choose the right NDT.', 'Parcourez une unité 3D, trouvez les défauts cachés (CSC, fissures, crochet déformé, borne en surchauffe…), nommez-les et choisissez le bon CND.') });
  window.CYPLANT = { open, DEFECTS, start, state: () => ({ phase: st.phase, active: st.active.map((d) => d.id), found: [...st.found.keys()], falseCalls: st.falseCalls, score: score(), ir: st.ir, target: st.target && st.target.toArray(), dist: st.dist }), pickAt: (id) => { const d = st.active.find((x) => x.id === id); if (d) ask(d); }, project: (id) => { const p = new THREE.Vector3(...SPOT[id]).project(st.camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }, flyToPoint: (id) => flyToPoint(SPOT[id], showDist(id)) };
}());
