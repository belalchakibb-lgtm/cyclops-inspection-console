/* CYCLOPS first-person inspector simulator: the shared engine used by every discipline.
   - First-person controller: WASD (ZQSD on AZERTY, physical keys), mouse look with pointer lock, Shift to walk faster,
     Space to jump, box collisions with step-up (stairs and platforms), human eye height.
   - Hands and objects: visible gloved hands, pick up (E), hold in the right or left hand, use (left / right mouse),
     put down where you look (G), examine and turn (F), swap hands (X), contextual prompts.
   - HUD, objectives, safety checklist, timers, notifications, findings recorder (R), digital report,
     reusable scoring (9 categories), AI help through /api/ask (coach mode), mission menu.
   Discipline modules register missions with CYFPS.mission(def); the facility comes from cyclops-fps-world.js.
   Training simulation: every signal, reading and limit is simulated and labelled; acceptance comes from the
   code, the standard and the approved procedure.
   window.CYFPS = { open(missionId?), mission(def), world(fn), list() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (v) => (Array.isArray(v) ? v[L(0, 1)] : v == null ? '' : v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MISSIONS = [];
  const WORLDS = [];
  const DEPTS = [
    ['START', ['Getting started', 'Prise en main'], '🎓'], ['CND', ['NDT', 'CND'], '🔬'], ['APVG', ['APVG · pressure equipment', 'APVG · équipements sous pression'], '🛢'],
    ['APL', ['APL · lifting equipment', 'APL · appareils de levage'], '🏗'], ['APE', ['APE · electrical', 'APE · électricité'], '⚡']
  ];
  const CATS = {
    equipment: ['Equipment selection', 'Choix du matériel'], preparation: ['Preparation', 'Préparation'], sequence: ['Procedure sequence', 'Séquence de la procédure'],
    operation: ['Equipment operation', 'Utilisation du matériel'], technique: ['Inspection technique', 'Technique d’inspection'], identification: ['Indication identification', 'Identification des indications'],
    interpretation: ['Interpretation', 'Interprétation'], documentation: ['Documentation and report', 'Documentation et rapport'], safety: ['Safety awareness', 'Sécurité']
  };
  const ADVICE = {
    equipment: ['Read the job sheet first and take only the equipment it calls for. Check each tool before use.', 'Lisez d’abord la fiche de travail et ne prenez que le matériel demandé. Vérifiez chaque outil avant usage.'],
    preparation: ['Surface condition, cleaning and set-up decide whether the test can find anything. Never skip them.', 'L’état de surface, le nettoyage et la préparation décident si l’essai peut trouver quelque chose. Ne les sautez jamais.'],
    sequence: ['Follow the procedure in its order: each step relies on the one before.', 'Suivez la procédure dans l’ordre : chaque étape dépend de la précédente.'],
    operation: ['Learn what each control does and verify the instrument (calibration, check-test-check) before trusting a reading.', 'Apprenez le rôle de chaque réglage et vérifiez l’appareil (étalonnage, contrôle-essai-contrôle) avant de croire une mesure.'],
    technique: ['Cover the whole area, from the right positions, at a steady speed, with the right viewing conditions.', 'Couvrez toute la zone, depuis les bonnes positions, à vitesse régulière, avec les bonnes conditions d’observation.'],
    identification: ['Look systematically; mark each indication where it is. Avoid false calls by checking geometry and surface marks.', 'Observez méthodiquement ; marquez chaque indication à son emplacement. Évitez les fausses alertes en vérifiant la géométrie et les marques de surface.'],
    interpretation: ['Name the indication from its position, shape and response, then apply the job-sheet rule. Real acceptance comes from the code.', 'Nommez l’indication d’après sa position, sa forme et sa réponse, puis appliquez la règle de la fiche. L’acceptation réelle vient du code.'],
    documentation: ['A report must let someone else find and understand each finding: location, size, method, decision.', 'Un rapport doit permettre à un autre de retrouver et comprendre chaque constat : emplacement, taille, méthode, décision.'],
    safety: ['Safety checks come before any test: PPE, permits, isolation, exclusion zones.', 'Les vérifications de sécurité passent avant tout essai : EPI, permis, consignation, zones d’exclusion.']
  };
  const DECISIONS = [
    ['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['record', ['Record and monitor', 'À enregistrer et surveiller']],
    ['further', ['Further evaluation required', 'Évaluation complémentaire requise']], ['reject', ['Reject / remove from service per the procedure', 'Rejet / retrait du service selon la procédure']]
  ];
  const css = `
.cyfps .cylab-body { padding: 0; overflow: hidden; position: relative; }
.cyfps-v { position: absolute; inset: 0; background: #1b2330; touch-action: none; user-select: none; -webkit-user-select: none; }
.cyfps-v > canvas { display: block; width: 100%; height: 100%; outline: none; }
.cyfps-hud { position: absolute; inset: 0; pointer-events: none; font: 13px/1.35 system-ui, sans-serif; color: #eef4ff; }
.cyfps-hud .box { position: absolute; background: rgba(6, 12, 24, .62); border: 1px solid rgba(255,255,255,.12); border-radius: 10px; padding: 6px 10px; backdrop-filter: blur(3px); }
.cyfps-tl { left: 10px; top: 10px; max-width: min(46%, 430px); }
.cyfps-tl b { color: #9fd3ff; } .cyfps-tl .obj { margin-top: 3px; font-weight: 650; } .cyfps-tl .dept { font-size: 11px; letter-spacing: .06em; color: #ffcf6b; font-weight: 800; }
.cyfps-tr { right: 10px; top: 10px; display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; max-width: 50%; padding: 4px; background: none; border: 0; backdrop-filter: none; }
.cyfps-tr span { background: rgba(6, 12, 24, .62); border: 1px solid rgba(255,255,255,.12); border-radius: 99px; padding: 3px 9px; font-weight: 750; white-space: nowrap; }
.cyfps-tr .warn { background: rgba(160, 40, 30, .8); }
.cyfps-x { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px; }
.cyfps-x::before, .cyfps-x::after { content: ''; position: absolute; background: rgba(255,255,255,.85); box-shadow: 0 0 2px #000; }
.cyfps-x::before { left: 8px; top: 2px; width: 2px; height: 14px; } .cyfps-x::after { top: 8px; left: 2px; height: 2px; width: 14px; }
.cyfps-x.on::before, .cyfps-x.on::after { background: #ffd34d; }
.cyfps-pr { left: 50%; bottom: 74px; transform: translateX(-50%); text-align: center; white-space: nowrap; }
.cyfps-pr kbd { display: inline-block; min-width: 18px; padding: 0 5px; margin-right: 4px; border-radius: 4px; background: #eef4ff; color: #0b1730; font-weight: 800; font-size: 11px; }
.cyfps-bl { left: 10px; bottom: 10px; }
.cyfps-toast { left: 50%; top: 64px; transform: translateX(-50%); font-weight: 700; text-align: center; max-width: 80%; transition: opacity .3s; }
.cyfps-toast.bad { background: rgba(150, 30, 30, .85); } .cyfps-toast.good { background: rgba(20, 110, 60, .85); }
.cyfps-scr { right: 10px; bottom: 10px; padding: 4px; }
.cyfps-scr canvas { display: block; width: min(46vw, 430px); height: auto; border-radius: 6px; }
.cyfps-scr .cap { font-size: 11px; opacity: .8; padding: 2px 4px; }
.cyfps-btns { position: absolute; right: 10px; top: 46px; display: flex; gap: 5px; pointer-events: auto; }
.cyfps-btns button { padding: 4px 9px; border-radius: 8px; background: rgba(6, 12, 24, .7); color: #fff; border: 1px solid rgba(255,255,255,.2); font-size: 12px; font-weight: 700; }
.cyfps-ov { position: absolute; inset: 0; display: grid; place-items: center; padding: 12px; background: rgba(3, 7, 18, .55); overflow: auto; z-index: 5; }
.cyfps-ov[hidden] { display: none; }
.cyfps-card { width: min(760px, 100%); max-height: 100%; overflow: auto; box-sizing: border-box; background: var(--bg, #0d1626); color: var(--text, #eef4ff); border: 1px solid var(--line, #2a3a55); border-radius: 14px; padding: 16px 18px; box-shadow: 0 20px 60px rgba(0,0,0,.5); }
.cyfps-card h2 { margin: 0 0 6px; font-size: 1.25rem; } .cyfps-card h3 { margin: 14px 0 6px; font-size: 1rem; }
.cyfps-card .note { color: var(--muted, #9aa8c0); font-size: 12px; }
.cyfps-card .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center; }
.cyfps-card .go { background: var(--accent, #e67e22); border-color: var(--accent, #e67e22); color: #fff; font-weight: 800; }
.cyfps-card label { display: grid; gap: 3px; font-size: 13px; } .cyfps-card select, .cyfps-card input, .cyfps-card textarea { font: inherit; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line, #2a3a55); background: var(--panel, #13203a); color: inherit; }
.cyfps-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
.cyfps-tile { text-align: left; display: grid; gap: 4px; padding: 11px 12px; border-radius: 12px; align-content: start; }
.cyfps-tile i { font-style: normal; font-size: 1.5rem; } .cyfps-tile b { font-size: 1rem; } .cyfps-tile span { color: var(--muted, #9aa8c0); font-size: 12.5px; line-height: 1.4; }
.cyfps-tile:hover { border-color: var(--blue, #3da9ff); }
.cyfps-dept { margin: 14px 0 6px; font-weight: 800; letter-spacing: .04em; }
.cyfps-bar { height: 8px; border-radius: 4px; background: rgba(255,255,255,.1); overflow: hidden; } .cyfps-bar i { display: block; height: 100%; background: #2fae6b; }
.cyfps-cats { display: grid; grid-template-columns: minmax(150px, 1fr) 2fr auto; gap: 6px 10px; align-items: center; font-size: 13px; }
.cyfps-list li { margin: 4px 0; } .cyfps-list .ok { color: #9ef0c0; } .cyfps-list .ko { color: #ffb4b4; }
.cyfps-why { border-left: 4px solid var(--blue, #3da9ff); background: rgba(61,169,255,.08); padding: 6px 10px; border-radius: 6px; margin: 4px 0 8px; font-size: 13px; }
.cyfps-ai { white-space: pre-wrap; line-height: 1.5; }
.cyfps-tbl { width: 100%; border-collapse: collapse; font-size: 13px; } .cyfps-tbl td, .cyfps-tbl th { border-bottom: 1px solid var(--line, #2a3a55); padding: 5px 4px; text-align: left; vertical-align: top; }
.cyfps-touch { position: absolute; inset: 0; pointer-events: none; }
.cyfps-joy { position: absolute; left: 16px; bottom: 16px; width: 120px; height: 120px; border-radius: 50%; background: rgba(255,255,255,.08); border: 2px solid rgba(255,255,255,.25); pointer-events: auto; touch-action: none; }
.cyfps-joy i { position: absolute; left: 35px; top: 35px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,.35); }
.cyfps-tb { position: absolute; right: 12px; bottom: 14px; display: grid; grid-template-columns: repeat(3, 54px); gap: 6px; pointer-events: auto; }
.cyfps-tb button { width: 54px; height: 46px; padding: 0; border-radius: 12px; background: rgba(6, 12, 24, .7); color: #fff; border: 1px solid rgba(255,255,255,.28); font-weight: 800; font-size: 13px; touch-action: none; }
.cyfps-tb button.use { background: rgba(230, 126, 34, .8); }
.cyfps-touch-on .cyfps-scr { bottom: 130px; } .cyfps-touch-on .cyfps-pr { bottom: 150px; } .cyfps-touch-on .cyfps-bl { bottom: 150px; }
.cyfps-pause { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); text-align: center; pointer-events: none; font-weight: 800; font-size: 15px; }
@media (max-width: 640px) { .cyfps-tl { max-width: 62%; font-size: 12px; } .cyfps-scr canvas { width: 58vw; } .cyfps-tr { max-width: 38%; } }
/* game HUD (shared by every mission) */
.cyfps-hud .glass { position: absolute; background: linear-gradient(180deg, rgba(14,28,52,.82), rgba(6,14,30,.78)); border: 1px solid rgba(120,170,255,.28); border-radius: 12px; box-shadow: 0 6px 24px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.08); backdrop-filter: blur(4px); }
.cyfps-brand { left: 12px; top: 10px; display: flex; align-items: center; gap: 10px; padding: 6px 14px 6px 10px; }
.cyfps-brand svg { width: 46px; height: 28px; } .cyfps-brand b { font-size: 21px; letter-spacing: .06em; color: #fff; display: block; line-height: 1; } .cyfps-brand small { font-size: 10.5px; color: #cfe0ff; }
.cyfps-hud .cyfps-tl { left: 12px; top: 64px; max-width: min(40%, 380px); padding: 0; overflow: hidden; }
.cyfps-tl .mh { display: flex; gap: 10px; align-items: center; padding: 9px 12px; border-bottom: 1px solid rgba(120,170,255,.2); }
.cyfps-tl .mh i { font-style: normal; width: 34px; height: 34px; border-radius: 8px; display: grid; place-items: center; font-size: 19px; background: #1f6fe0; color: #fff; flex: none; }
.cyfps-tl .mh b { display: block; font-size: 15px; color: #fff; } .cyfps-tl .mh span { font-size: 12px; color: #cfe0ff; }
.cyfps-tl ul { list-style: none; margin: 0; padding: 7px 12px 9px; } .cyfps-tl li { display: flex; gap: 8px; align-items: flex-start; padding: 3px 0; font-size: 12.5px; color: #e8f0ff; }
.cyfps-tl li em { font-style: normal; flex: none; width: 17px; height: 17px; border-radius: 4px; display: grid; place-items: center; font-size: 11px; font-weight: 900; }
.cyfps-tl li.ok em { background: #22b04b; color: #fff; } .cyfps-tl li.cur em { border: 2px solid #ffc531; border-radius: 50%; } .cyfps-tl li.todo em { border: 2px solid rgba(255,255,255,.35); border-radius: 50%; } .cyfps-tl li.todo { opacity: .6; } .cyfps-tl li.cur { font-weight: 750; }
.cyfps-prog { right: 12px; top: 10px; width: min(330px, 46%); padding: 8px 12px; }
.cyfps-prog .r { display: flex; justify-content: space-between; align-items: center; font-weight: 750; font-size: 14px; color: #fff; gap: 10px; }
.cyfps-prog .bars { display: flex; gap: 10px; margin-top: 6px; } .cyfps-prog .bars div { flex: 1; height: 7px; border-radius: 4px; background: rgba(255,255,255,.14); overflow: hidden; } .cyfps-prog .bars i { display: block; height: 100%; background: linear-gradient(90deg, #22b04b, #4be07a); }
.cyfps-prog .bars div + div i { background: linear-gradient(90deg, #f2b705, #ffd85a); }
.cyfps-hud .cyfps-tr { top: 66px; right: 12px; }
.cyfps-hud .cyfps-btns { top: 98px; right: 12px; }
.cyfps-aic { right: 12px; top: 136px; width: min(290px, 40%); padding: 0; overflow: hidden; pointer-events: auto; }
.cyfps-aic .ah { display: flex; align-items: center; gap: 8px; padding: 7px 10px; color: #ffc531; font-weight: 800; border-bottom: 1px solid rgba(120,170,255,.2); }
.cyfps-aic .ah .bot { width: 26px; height: 22px; border-radius: 8px; background: #e8f0ff; display: grid; place-items: center; font-size: 13px; } .cyfps-aic .ah button { margin-left: auto; padding: 0 6px; background: none; border: 0; color: #9fb4d6; font-size: 15px; }
.cyfps-aic p { margin: 0; padding: 8px 12px; font-size: 13px; line-height: 1.4; color: #eef4ff; } .cyfps-aic .more { display: block; margin: 0 12px 10px auto; padding: 5px 12px; border-radius: 8px; background: rgba(40,90,170,.55); border: 1px solid rgba(120,170,255,.5); color: #fff; font-weight: 700; font-size: 12px; }
.cyfps-aic.warn .ah { color: #ff9b8a; }
.cyfps-mapw { left: 12px; bottom: 12px; width: 150px; height: 150px; border-radius: 50%; padding: 0; overflow: hidden; }
.cyfps-mapw canvas { width: 100%; height: 100%; display: block; }
.cyfps-belt { left: 50%; bottom: 12px; transform: translateX(-50%); display: flex; gap: 7px; padding: 6px; pointer-events: auto; }
.cyfps-belt div { position: relative; width: 62px; height: 62px; border-radius: 9px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14); display: grid; place-items: center; overflow: hidden; }
.cyfps-belt div.sel { border: 2px solid #4aa3ff; box-shadow: 0 0 14px rgba(74,163,255,.7); background: rgba(40,110,220,.25); } .cyfps-belt div.lh { border: 2px solid #ffc531; }
.cyfps-belt img { width: 56px; height: 56px; object-fit: contain; } .cyfps-belt b { position: absolute; left: 4px; top: 2px; font-size: 11px; color: #fff; text-shadow: 0 0 3px #000; } .cyfps-belt s { position: absolute; right: 4px; bottom: 2px; font-size: 10px; text-decoration: none; color: #ffc531; font-weight: 800; }
.cyfps-keys { right: 12px; bottom: 12px; padding: 7px 10px; font-size: 12px; display: grid; grid-template-columns: auto auto; gap: 3px 10px; align-items: center; }
.cyfps-keys kbd { display: inline-block; min-width: 15px; padding: 0 4px; margin-right: 2px; border-radius: 4px; border: 1px solid #cfe0ff; color: #fff; font-size: 10.5px; text-align: center; }
.cyfps-hud .cyfps-scr { right: 12px; bottom: 150px; }
.cyfps-hud .cyfps-pr { left: calc(50% + 26px); top: calc(50% - 16px); bottom: auto; transform: none; text-align: left; background: rgba(6,12,24,.72); }
.cyfps-pr .hand { position: absolute; left: -34px; top: 2px; font-size: 22px; filter: drop-shadow(0 0 3px #000); }
.cyfps-hud .cyfps-toast { top: auto; bottom: 92px; }
@media (max-width: 760px) { .cyfps-keys, .cyfps-brand small { display: none; } .cyfps-mapw { width: 96px; height: 96px; bottom: 150px; } .cyfps-belt div { width: 46px; height: 46px; } .cyfps-belt img { width: 42px; height: 42px; } .cyfps-aic { top: auto; bottom: 150px; right: 12px; width: 52%; } .cyfps-hud .cyfps-tl { top: 50px; } .cyfps-brand { padding: 3px 8px; } .cyfps-brand b { font-size: 15px; } .cyfps-brand svg { width: 30px; } }
.cyfps-touch-on .cyfps-belt { bottom: 136px; } .cyfps-touch-on .cyfps-mapw { display: none; } .cyfps-touch-on .cyfps-keys { display: none; }
/* compact phone HUD: the view stays free */
@media (max-width: 760px) {
  .cyfps-hud .cyfps-brand { display: none; }
  .cyfps-hud .cyfps-tl { top: 6px; left: 6px; max-width: 56%; } .cyfps-tl .mh { padding: 5px 8px; gap: 6px; } .cyfps-tl .mh i { width: 22px; height: 22px; font-size: 13px; } .cyfps-tl .mh b { font-size: 11.5px; } .cyfps-tl .mh span { display: none; }
  .cyfps-tl ul { padding: 3px 8px 5px; } .cyfps-tl li { font-size: 11px; padding: 1px 0; } .cyfps-tl li:not(.cur) { display: none; }
  .cyfps-hud .cyfps-prog { top: 6px; right: 6px; width: 40%; padding: 5px 8px; } .cyfps-prog .r { font-size: 10.5px; flex-direction: column; align-items: flex-start; gap: 0; } .cyfps-prog .bars { margin-top: 3px; gap: 5px; }
  .cyfps-hud .cyfps-tr { top: 62px; right: 6px; } .cyfps-hud .cyfps-tr span { padding: 1px 6px; font-size: 11px; }
  .cyfps-hud .cyfps-btns { top: 88px; right: 6px; gap: 3px; } .cyfps-btns button { padding: 3px 6px; font-size: 11px; }
  .cyfps-hud .cyfps-aic { top: 120px; bottom: auto; right: 6px; width: 54%; } .cyfps-aic .ah { padding: 4px 8px; font-size: 11.5px; } .cyfps-aic p { padding: 5px 8px; font-size: 11.5px; } .cyfps-aic .more { margin: 0 8px 6px auto; padding: 3px 8px; font-size: 11px; }
  .cyfps-hud .cyfps-pr { left: auto; right: 6px; top: auto; bottom: 236px; max-width: 60vw; white-space: normal; font-size: 11px; } .cyfps-pr .hand { display: none; }
  .cyfps-touch-on .cyfps-belt { bottom: 178px; } .cyfps-belt { padding: 3px; gap: 3px; } .cyfps-belt div { width: 38px; height: 38px; } .cyfps-belt img { width: 34px; height: 34px; }
  .cyfps-hud .cyfps-toast { bottom: 228px; font-size: 12px; } .cyfps-hud .cyfps-scr { bottom: 230px; right: 6px; }
}
/* pro HUD skin: one type family, SVG icons, crisp dark glass, amber/blue accents (visual only: positions come from the rules above) */
.cyfps .cyfps-hud { font-family: Inter, 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif; font-feature-settings: 'tnum' 1; }
.cyfps-hud .ic { display: inline-block; vertical-align: -3px; flex: none; }
.cyfps .cyfps-hud .glass { background: linear-gradient(180deg, rgba(13,21,34,.8), rgba(7,12,21,.76)); border: 1px solid rgba(255,255,255,.09); border-radius: 8px; box-shadow: 0 10px 30px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.06); backdrop-filter: blur(10px) saturate(1.15); }
.cyfps .cyfps-hud .box { background: rgba(7,12,21,.78); border: 1px solid rgba(255,255,255,.1); border-radius: 8px; backdrop-filter: blur(8px); }
.cyfps .cyfps-tl .mh { border-bottom-color: rgba(255,255,255,.07); }
.cyfps .cyfps-tl .mh i { background: linear-gradient(135deg, #2f86e0, #18508f); font-size: 11.5px; font-weight: 800; letter-spacing: .03em; border-radius: 6px; box-shadow: inset 0 1px 0 rgba(255,255,255,.25); }
.cyfps .cyfps-tl .mh b { font-weight: 700; letter-spacing: .03em; text-transform: uppercase; font-size: 12.5px; } .cyfps .cyfps-tl .mh span { color: #9fb6cc; }
.cyfps .cyfps-tl li { color: #cfdbe8; } .cyfps .cyfps-tl li.cur { color: #fff; }
.cyfps .cyfps-tl li.ok em { background: #1fa855; border-radius: 50%; } .cyfps .cyfps-tl li.cur em { border-color: #f5b301; box-shadow: 0 0 8px rgba(245,179,1,.55); }
.cyfps .cyfps-prog .r { font-size: 11px; font-weight: 650; color: #9fb6cc; letter-spacing: .06em; text-transform: uppercase; } .cyfps .cyfps-prog .r b { color: #fff; font-size: 14px; letter-spacing: 0; margin-left: 4px; }
.cyfps .cyfps-prog .bars div { height: 4px; border-radius: 2px; }
.cyfps .cyfps-hud .cyfps-tr span { display: inline-flex; align-items: center; gap: 5px; background: rgba(7,12,21,.78); border-color: rgba(255,255,255,.1); font-weight: 650; backdrop-filter: blur(8px); }
.cyfps .cyfps-hud .cyfps-tr .warn { background: rgba(176,44,36,.88); border-color: rgba(255,130,110,.5); }
.cyfps .cyfps-btns button { display: inline-flex; align-items: center; gap: 5px; background: rgba(7,12,21,.78); border: 1px solid rgba(255,255,255,.12); border-radius: 7px; font-weight: 600; backdrop-filter: blur(8px); cursor: pointer; }
.cyfps .cyfps-btns button:hover { border-color: #2f86e0; background: rgba(47,134,224,.28); }
.cyfps .cyfps-aic .ah { color: #f5b301; font-size: 11.5px; letter-spacing: .06em; text-transform: uppercase; border-bottom-color: rgba(255,255,255,.07); }
.cyfps .cyfps-aic .ah .bot { background: linear-gradient(135deg, #f5b301, #ff8a00); color: #201500; border-radius: 6px; }
.cyfps .cyfps-aic .more { background: transparent; border: 1px solid rgba(47,134,224,.75); border-radius: 6px; font-weight: 600; }
.cyfps .cyfps-belt div { border-radius: 7px; background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02)); border-color: rgba(255,255,255,.12); }
.cyfps .cyfps-belt div.sel { border: 1.5px solid #2f9bff; box-shadow: 0 0 0 1px rgba(47,155,255,.35), 0 0 16px rgba(47,155,255,.45); background: rgba(47,134,224,.2); }
.cyfps .cyfps-belt b { font-weight: 700; color: #cfdbe8; }
.cyfps .cyfps-keys kbd { border: 1px solid rgba(255,255,255,.3); background: rgba(255,255,255,.07); font-family: inherit; font-weight: 700; box-shadow: inset 0 -1px 0 rgba(255,255,255,.12); }
.cyfps .cyfps-keys { color: #cfdbe8; }
.cyfps .cyfps-pr kbd { background: #eef3f9; color: #0b1730; font-family: inherit; border-radius: 4px; box-shadow: 0 1px 0 rgba(0,0,0,.4); }
.cyfps .cyfps-hud .cyfps-pr { border-left: 3px solid #f5b301; padding: 7px 11px; } .cyfps .cyfps-pr .hand { color: #fff; font-size: 0; }
.cyfps .cyfps-hud .cyfps-toast { border-left: 3px solid #2f86e0; font-weight: 650; padding: 8px 14px; }
.cyfps .cyfps-hud .cyfps-toast.good { background: rgba(9,38,23,.92); border-left-color: #1fa855; } .cyfps .cyfps-hud .cyfps-toast.bad { background: rgba(50,12,12,.92); border-left-color: #e0413a; }
.cyfps .cyfps-x { width: 16px; height: 16px; margin: -8px 0 0 -8px; }
.cyfps .cyfps-x::before { left: 6px; top: 6px; width: 4px; height: 4px; border-radius: 50%; background: #fff; box-shadow: 0 0 3px rgba(0,0,0,.9); }
.cyfps .cyfps-x::after { left: 0; top: 0; width: 16px; height: 16px; box-sizing: border-box; border-radius: 50%; background: none; border: 1.5px solid transparent; box-shadow: none; transition: transform .15s, border-color .15s; }
.cyfps .cyfps-x.on::before { background: #f5b301; } .cyfps .cyfps-x.on::after { border-color: rgba(245,179,1,.9); transform: scale(1.2); background: none; }
.cyfps-cmp { left: 50%; top: 10px; transform: translateX(-50%); width: min(380px, 30%); height: 30px; padding: 0; overflow: hidden; }
.cyfps-cmp canvas { width: 100%; height: 100%; display: block; }
.cyfps-q { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.cyfps-q button { text-align: left; display: grid; gap: 3px; padding: 10px 12px; border-radius: 10px; } .cyfps-q button b { font-size: 14px; } .cyfps-q button span { font-size: 12px; color: var(--muted, #9aa8c0); line-height: 1.35; }
.cyfps-q button.on { border-color: #2f86e0; box-shadow: 0 0 0 2px rgba(47,134,224,.35); }
@media (max-width: 760px) { .cyfps-cmp { display: none; } }
`;
  const ICONS = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', ai: '<path d="M12 3l1.8 4.6L18.4 9.4l-4.6 1.8L12 16l-1.8-4.8L5.6 9.4l4.6-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    note: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', screen: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V5a1.5 1.5 0 013 0v6M14 11V6.5a1.5 1.5 0 013 0V14c0 4-2.5 7-6 7-2.5 0-4-1.2-5.5-3.5L3.8 14a1.5 1.5 0 012.5-1.6L8 14"/>',
    mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/>', star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor"/>'
  };
  const ic = (k, s = 15) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ''}</svg>`;
  const style = () => { if (!document.getElementById('cyfps-css')) { const s = document.createElement('style'); s.id = 'cyfps-css'; s.textContent = css; document.head.appendChild(s); } };

  /* ---------------- state ---------------- */
  let THREE = null, renderer = null, failed = false;
  const loadThree = () => (window.__cyThreeMod ||= import(new URL('./vendor/three.module.min.js', document.baseURI).href)).then((m) => { THREE = m; }).catch((e) => { failed = true; console.warn('CYCLOPS FPS: 3D unavailable', e); });
  const S = {};
  function reset() {
    Object.assign(S, {
      ui: null, scene: null, camera: null, hscene: null, rig: null, raf: 0, last: 0, ro: null,
      p: null, vy: 0, ground: 0, yaw: 0, pitch: 0, bob: 0, walked: 0, keys: {}, joy: [0, 0], locked: false, dragLook: false,
      solids: [], surfaces: [], picks: [], items: new Map(), targets: [], hands: { R: null, L: null }, inv: [], flash: null, uv: null, drag: null, env: null, shT: 0, aiMsg: null, aiHidden: false, mapT: 0, anims: [], frames: [],
      focus: null, using: null, alting: null, capture: null, examine: null, panel: false, mission: null, missionObjs: [],
      done: new Set(), safe: new Set(), checks: [], findings: [], timers: new Map(), used: new Set(), t0: 0, screen: null,
      log: [], path: [], pathT: 0, wframes: [], hintsUsed: 0, W: {}, user: '', touch: matchMedia('(pointer: coarse)').matches, gloves: false, audio: null, listener: null, lastPrompt: ''
    });
  }
  reset();

  /* ---------------- materials and mesh helpers ---------------- */
  const MATS = {};
  function mat(key, o) {
    if (o) { const m = new THREE.MeshStandardMaterial(o); return m; }
    if (MATS[key]) return MATS[key];
    const P = {
      steel: { color: 0x9aa3ad, metalness: 0.75, roughness: 0.38 }, dark: { color: 0x3b4148, metalness: 0.6, roughness: 0.5 }, black: { color: 0x15171a, metalness: 0.2, roughness: 0.6 },
      blue: { color: 0x1f4f8f, metalness: 0.3, roughness: 0.5 }, yellow: { color: 0xf2b705, metalness: 0.2, roughness: 0.5 }, red: { color: 0xc0392b, metalness: 0.2, roughness: 0.5 },
      green: { color: 0x2f8f4f, metalness: 0.2, roughness: 0.55 }, white: { color: 0xe8e8e2, metalness: 0.05, roughness: 0.7 }, grey: { color: 0x7d838a, metalness: 0.3, roughness: 0.6 },
      orange: { color: 0xe67e22, metalness: 0.2, roughness: 0.5 }, wood: { color: 0x8a6a45, metalness: 0, roughness: 0.8 }, rubber: { color: 0x222222, metalness: 0, roughness: 0.9 },
      copper: { color: 0xb87333, metalness: 0.9, roughness: 0.35 }, glass: { color: 0xa8d8ff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.35 },
      concrete: { color: 0x8e8b84, metalness: 0, roughness: 0.92 }, paintgrey: { color: 0xb9bec4, metalness: 0.2, roughness: 0.55 }, vessel: { color: 0xd9dcd6, metalness: 0.25, roughness: 0.5 },
      skin: { color: 0xc68a66, metalness: 0, roughness: 0.75 }, glove: { color: 0x2c3e2c, metalness: 0, roughness: 0.85 }, sleeve: { color: 0x1f3a6e, metalness: 0, roughness: 0.85 },
      screen: { color: 0x0a1a10, metalness: 0, roughness: 0.3, emissive: 0x0b2a14, emissiveIntensity: 0.6 }, lead: { color: 0x5a5f66, metalness: 0.5, roughness: 0.6 }
    }[key] || { color: 0x888888 };
    return (MATS[key] = new THREE.MeshStandardMaterial(P));
  }
  const GFX = window.CYFPS_GFX || null;
  function mesh(geo, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; if (GFX) GFX.patch(o.material); if (parent) parent.add(o); return o; }
  // small objects (tools, instruments, furniture parts) get rounded edges that catch the light; thin plates and big boxes stay sharp
  const boxGeo = (w, h, d) => { const mn = Math.min(w, h, d), mx = Math.max(w, h, d); return GFX && mn >= 0.015 && mx <= 0.8 ? GFX.roundedBox(THREE, w, h, d, Math.min(0.012, mn * 0.22)) : new THREE.BoxGeometry(w, h, d); };
  const box = (w, h, d, m, x, y, z, parent) => mesh(boxGeo(w, h, d), m, x, y, z, parent);
  const cyl = (rt, rb, h, m, x, y, z, parent, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent);
  const sph = (r, m, x, y, z, parent) => mesh(new THREE.SphereGeometry(r, 16, 12), m, x, y, z, parent);
  const group = (x = 0, y = 0, z = 0, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
  function canvasTex(draw, w = 256, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { canvas: c }; return t; }
  function label(text, w = 0.3, h = 0.08, opts = {}) {
    const t = canvasTex((g, W, H) => { g.fillStyle = opts.bg || '#f4f1e8'; g.fillRect(0, 0, W, H); g.strokeStyle = opts.fg || '#111'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = opts.fg || '#111'; g.font = `bold ${opts.size || 44}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; String(text).split('\n').forEach((ln, i, a) => g.fillText(ln, W / 2, H / 2 + (i - (a.length - 1) / 2) * (opts.size || 44) * 1.15)); }, 512, Math.round(512 * h / w));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: !!opts.transparent }));
    return m;
  }
  function decal(tex, w, h, p, n, parent) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.9 }));
    const nn = new THREE.Vector3(...n).normalize(); m.position.set(p[0] + nn.x * 0.004, p[1] + nn.y * 0.004, p[2] + nn.z * 0.004); m.lookAt(m.position.clone().add(nn));
    (parent || S.scene).add(m); m.userData.mission = !parent; return m;
  }

  /* ---------------- collisions ---------------- */
  // Every solid is an axis-aligned box. Boxes whose top is within a step (0.4 m) of the feet can be walked on.
  function solid(o, pad = 0) {
    o.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(o);
    const s = { x0: b.min.x - pad, x1: b.max.x + pad, z0: b.min.z - pad, z1: b.max.z + pad, y0: b.min.y, y1: b.max.y, o };
    S.solids.push(s); return s;
  }
  const solidBox = (x0, x1, z0, z1, y0, y1) => { const s = { x0, x1, z0, z1, y0, y1 }; S.solids.push(s); return s; };
  const RAD = 0.28, STEP = 0.42, EYE = 1.62, HEAD = 1.8;
  function groundAt(x, z, feet) {
    let g = 0;
    for (const s of S.solids) if (x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.05 && z < s.z1 + 0.05 && s.y1 <= feet + STEP && s.y1 > g) g = s.y1;
    return g;
  }
  function blocked(x, z, feet) {
    for (const s of S.solids) {
      if (s.y1 <= feet + STEP || s.y0 >= feet + HEAD) continue;
      if (x > s.x0 - RAD && x < s.x1 + RAD && z > s.z0 - RAD && z < s.z1 + RAD) return s;
    }
    return null;
  }
  function move(dx, dz) {
    const p = S.p;
    if (dx) { const nx = p.x + dx; if (!blocked(nx, p.z, p.y)) p.x = nx; }
    if (dz) { const nz = p.z + dz; if (!blocked(p.x, nz, p.y)) p.z = nz; }
  }

  /* ---------------- hands ---------------- */
  function makeHand(side) {
    const g = new THREE.Group(); const sx = side === 'R' ? 1 : -1;
    const sleeve = cyl(0.05, 0.06, 0.42, 'sleeve', 0, 0, 0.2, g, 20); sleeve.rotation.x = Math.PI / 2;
    const cuff = cyl(0.047, 0.051, 0.05, 'black', 0, 0, -0.01, g, 20); cuff.rotation.x = Math.PI / 2;
    const band = cyl(0.0512, 0.0522, 0.022, mat('reflect', { color: 0xd8dde2, metalness: 0.55, roughness: 0.3 }), 0, 0, 0.13, g, 20); band.rotation.x = Math.PI / 2;
    const handM = mat('skin');
    const palm = mesh(GFX ? GFX.roundedBox(THREE, 0.085, 0.03, 0.095, 0.012) : new THREE.BoxGeometry(0.085, 0.03, 0.095), handM, 0, 0, -0.07, g);
    const skin = [palm], fingers = [], len = [0.062, 0.07, 0.066, 0.052];
    // fingers: two capsule segments each, pivoting at the knuckle so they really curl around a handle
    for (let i = 0; i < 4; i++) {
      const k = group((i - 1.5) * 0.021, -0.002, -0.113, g);
      const a = mesh(new THREE.CapsuleGeometry(0.0095, len[i] * 0.45, 4, 10), handM, 0, 0, -len[i] * 0.28, k); a.rotation.x = Math.PI / 2;
      const tip = group(0, 0, -len[i] * 0.56, k); const b = mesh(new THREE.CapsuleGeometry(0.0088, len[i] * 0.3, 4, 10), handM, 0, 0, -len[i] * 0.2, tip); b.rotation.x = Math.PI / 2;
      k.rotation.x = -0.3; k.userData.tip = tip; fingers.push(k); skin.push(a, b);
    }
    g.scale.setScalar(0.85);
    const th = group(-0.044 * sx, 0.004, -0.05, g); th.rotation.y = 0.7 * sx; th.rotation.x = 0.2;
    const thm = mesh(new THREE.CapsuleGeometry(0.0115, 0.04, 4, 10), handM, 0, 0, -0.03, th); thm.rotation.x = Math.PI / 2; skin.push(thm);
    const grip = group(0, 0.03, -0.12, g);
    g.userData = { palm, fingers, th, grip, skin };
    g.traverse((c) => { c.castShadow = false; });
    return g;
  }
  const curl = (fg, target) => { fg.rotation.x += (target - fg.rotation.x) * 0.25; if (fg.userData.tip) fg.userData.tip.rotation.x = Math.min(0, (fg.rotation.x + 0.3) * 0.9); };
  function setGloves(on) {
    S.gloves = on;
    for (const h of [S.handR, S.handL]) if (h) h.userData.skin.forEach((m) => { m.material = mat(on ? 'glove' : 'skin'); });
  }
  const HAND_POS = { R: [0.25, -0.27, -0.44], L: [-0.25, -0.27, -0.44] };

  /* ---------------- items and targets ---------------- */
  // item: { id, name:[en,fr], obj, at:[x,y,z], rotY, grip:{p,r}, use(A,hit,phase,dt), hold:true (call every frame while pressed),
  //         alt(A,hit,phase,dt) (used from the left hand), info:[en,fr], kind }
  // Free GPU memory: geometry, and materials/textures that are not shared from the MATS cache.
  function disposeObj(o) {
    const keep = new Set(Object.values(MATS));
    o.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.isLight && c.dispose) c.dispose(); // frees the shadow map
      const ms =Array.isArray(c.material) ? c.material : [c.material];
      ms.forEach((m) => { if (!m || keep.has(m) || m === hitMat) return; for (const k in m) { const v = m[k]; if (v && v.isTexture && v !== S.env) v.dispose(); } m.dispose(); });
    });
  }
  let hitMat = null;
  const HITMAT = () => (hitMat ||= new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  function item(def) {
    const it = Object.assign({ hand: null, placedOn: null }, def);
    it.obj.userData.ref = it; it.obj.userData.mission = true;
    if (def.at) it.obj.position.set(...def.at);
    if (def.rotY != null) it.obj.rotation.y = def.rotY;
    it.obj.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.userData.ref = it; } });
    it.obj.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(it.obj); it.base = it.obj.position.y - bb.min.y; it.size = bb.getSize(new THREE.Vector3()).length();
    // invisible hit box, 2 cm larger, so small tools are easy to aim at
    { const p0 = it.obj.position.clone(), q0 = it.obj.quaternion.clone(); it.obj.position.set(0, 0, 0); it.obj.quaternion.identity(); it.obj.updateMatrixWorld(true);
      const lb = new THREE.Box3().setFromObject(it.obj); const sz = lb.getSize(new THREE.Vector3()), c = lb.getCenter(new THREE.Vector3());
      it.obj.position.copy(p0); it.obj.quaternion.copy(q0); it.obj.updateMatrixWorld(true);
      if (sz.length() < 1.2) { const hb = new THREE.Mesh(new THREE.BoxGeometry(sz.x + 0.02, sz.y + 0.02, sz.z + 0.02), HITMAT()); hb.position.copy(c); hb.userData.hit = true; hb.userData.ref = it; hb.castShadow = false; hb.renderOrder = -1; it.obj.add(hb); } }
    if (!it.obj.parent) S.scene.add(it.obj);
    S.items.set(it.id, it); refreshPicks(); return it;
  }
  // target: a fixed thing you can interact with: { id, name, obj, act:{label:()=>text, fn(A,hit)} | null, useOn(A,item,hit,phase,dt) → true if handled,
  //   accepts(item) → slot for G, slot:[x,y,z], onPlace(A,item), prompt(A,item) → text for left click }
  function target(def) {
    const t = Object.assign({}, def); S.targets.push(t);
    const objs = Array.isArray(t.obj) ? t.obj : [t.obj];
    objs.forEach((o) => { o.userData.ref = t; o.traverse((c) => { if (c.isMesh) c.userData.ref = t; }); if (!o.parent) { S.scene.add(o); o.userData.mission = true; } });
    refreshPicks(); return t;
  }
  function refreshPicks() {
    S.picks = [];
    for (const it of S.items.values()) if (!it.hand) it.obj.traverse((c) => { if (c.isMesh) S.picks.push(c); });
    for (const t of S.targets) if (!(t.occupied && !t.act && !t.measure && !t.multi)) (Array.isArray(t.obj) ? t.obj : [t.obj]).forEach((o) => o.traverse((c) => { if (c.isMesh && c.visible !== false) S.picks.push(c); }));
  }
  const refOf = (o) => { while (o) { if (o.userData && o.userData.ref) return o.userData.ref; o = o.parent; } return null; };
  const isItem = (r) => r && S.items.get(r.id) === r;

  const ray = { rc: null, v: null };
  function castCenter(objs, far = 3.2) {
    ray.rc.setFromCamera(ray.v, S.camera); ray.rc.far = far;
    const hits = ray.rc.intersectObjects(objs, false);
    return hits.find((h) => h.object.visible !== false && !(h.object.material && h.object.material.visible === false)) || null;
  }
  function updateFocus() {
    if (S.panel) { S.focus = null; return; }
    const h = castCenter(S.picks.concat(S.surfaces));
    let f = null;
    if (h) { const r = refOf(h.object); if (r) { f = { ref: r, hit: h, point: h.point, normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0), uv: h.uv, dist: h.distance, object: h.object }; } else f = { ref: null, hit: h, point: h.point, normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0), uv: h.uv, dist: h.distance, object: h.object }; }
    S.focus = f;
  }

  function animTo(obj, toPos, toQuat, dur, done) {
    S.anims = S.anims.filter((a) => a.obj !== obj);
    S.anims.push({ obj, p0: obj.position.clone(), q0: obj.quaternion.clone(), p1: toPos, q1: toQuat, t: 0, dur, done });
  }
  // Where an item sits in each hand. A main instrument may have a "gripL" pose: held big in front, screen to the eyes.
  const gripOf = (it, hand) => (hand === 'L' && it.gripL) || it.grip || {};
  function gripTo(it, hand, dur = 0.3) {
    const h = hand === 'R' ? S.handR : S.handL; S.rig.updateMatrixWorld(true); h.userData.grip.attach(it.obj); it.obj.visible = true;
    const g = gripOf(it, hand); animTo(it.obj, new THREE.Vector3(...(g.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(g.r || [0, 0, 0]))), dur);
    it.obj.traverse((c) => { c.castShadow = false; });
  }
  const INV = 6; // tool belt: up to 6 carried items, the hands included
  function stash(it) { it.hand = 'B'; S.rig.attach(it.obj); it.obj.visible = false; }
  // number key: take belt slot n in the right hand (the right-hand tool goes back to the belt)
  function equip(n) {
    const it = S.inv[n]; if (!it || S.capture || S.examine) return;
    if (it === S.hands.R) return;
    if (it === S.hands.L) { swapHands(); return; }
    const r = S.hands.R; if (r) { S.hands.R = null; stash(r); }
    S.hands.R = it; it.hand = 'R'; gripTo(it, 'R', 0.25); sound('pick'); lamps(); hud();
  }
  function swapHands() {
    const r = S.hands.R, l = S.hands.L; S.hands.R = l; S.hands.L = r;
    [['R', l], ['L', r]].forEach(([h, it]) => { if (it) { it.hand = h; gripTo(it, h, 0.25); } }); hud();
  }
  function pickUp(it) {
    let hand = !S.hands.R ? 'R' : !S.hands.L ? 'L' : null;
    if (!hand && S.inv.length >= INV) { toast(L('Tool belt full (6): put something down (G) first.', 'Ceinture d’outils pleine (6) : posez d’abord quelque chose (G).'), 'bad'); return; }
    if (it.canPick && !it.canPick(A)) return;
    if (it.placedOn && it.placedOn.onTake) it.placedOn.onTake(A, it);
    if (it.placedOn && it.placedOn.occupied === it) it.placedOn.occupied = null;
    it.placedOn = null;
    if (!S.inv.includes(it)) S.inv.push(it);
    if (!hand) { stash(it); S.used.add(it.id); refreshPicks(); sound('pick'); toast(L(`${T2(it.name)} → tool belt (key ${S.inv.indexOf(it) + 1})`, `${T2(it.name)} → ceinture (touche ${S.inv.indexOf(it) + 1})`)); if (it.onPick) it.onPick(A, 'B'); if (S.mission && S.mission.onPick) S.mission.onPick(A, it); hud(); return; }
    gripTo(it, hand, 0.32); // keeps the world pose, then animates into the hand
    it.hand = hand; S.hands[hand] = it; S.used.add(it.id);
    refreshPicks(); sound('pick');
    if (it.onPick) it.onPick(A, hand);
    if (S.mission && S.mission.onPick) S.mission.onPick(A, it);
    hud();
  }
  // Put the item down where the crosshair points (a free surface, or a slot that accepts it), or drop it in front.
  function putDown(it, at) {
    const hand = it.hand; if (!hand) return;
    let pos = null, rotY = S.yaw + Math.PI, slotT = null;
    const f = S.focus;
    if (at) pos = at.pos.clone(), rotY = at.rotY != null ? at.rotY : rotY, slotT = at.target || null;
    else if (f && f.ref && !isItem(f.ref) && f.ref.accepts && f.ref.accepts(it)) { slotT = f.ref; pos = new THREE.Vector3(...(slotT.slot || [f.point.x, f.point.y, f.point.z])); if (slotT.slotRot != null) rotY = slotT.slotRot; }
    else if (f && f.ref && f.ref.keepClear && f.dist < 3) { pos = f.ref.keepClear(f.point); toast(L('Put down beside the test plate: nothing may lie on the area under test.', 'Posé à côté de la plaque : rien ne doit rester sur la zone contrôlée.')); }
    else if (f && f.normal.y > 0.6 && f.dist < 3) pos = f.point.clone();
    else {
      const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw); const x = S.p.x + fx * 0.7, z = S.p.z + fz * 0.7;
      pos = new THREE.Vector3(x, groundAt(x, z, S.p.y + 1.2), z);
    }
    pos.y += it.base;
    S.scene.attach(it.obj);
    it.obj.traverse((c) => { c.castShadow = !c.userData.hit; });
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));
    animTo(it.obj, pos, q, 0.3);
    if (S.hands[hand] === it) S.hands[hand] = null; it.hand = null; it.placedOn = slotT; if (slotT) slotT.occupied = it; it.obj.visible = true;
    S.inv = S.inv.filter((x) => x !== it);
    if (S.examine === it) S.examine = null;
    refreshPicks(); sound('place');
    if (slotT && slotT.onPlace) slotT.onPlace(A, it);
    if (it.onDrop) it.onDrop(A, slotT);
    hud();
  }

  /* ---------------- sound (Web Audio, generated, no files) ---------------- */
  function audio() {
    if (S.audio) return S.audio;
    try { S.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { S.audio = null; }
    return S.audio;
  }
  function sound(kind) {
    const ac = S.audio; if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
    const tone = (f, d, type = 'sine', v = 0.08) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d); };
    const noise = (d, v = 0.05, f = 1200) => { const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate); const a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = ac.createBufferSource(); s.buffer = b; const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; s.connect(fl); fl.connect(g); g.gain.setValueAtTime(v, t); s.start(t); };
    if (kind === 'pick') tone(520, 0.08, 'triangle'); else if (kind === 'place') { noise(0.08, 0.12, 300); } else if (kind === 'beep') tone(1800, 0.12, 'square', 0.03);
    else if (kind === 'ok') { tone(660, 0.12); setTimeout(() => sound('ok2'), 110); } else if (kind === 'ok2') tone(990, 0.15);
    else if (kind === 'bad') tone(180, 0.25, 'sawtooth', 0.05); else if (kind === 'spray') noise(0.35, 0.08, 3500); else if (kind === 'click') tone(1200, 0.03, 'square', 0.04);
    else if (kind === 'step') { if (S.p && S.p.y > 0.05) { noise(0.06, 0.045, 2600); tone(330 + Math.random() * 60, 0.05, 'triangle', 0.012); } else noise(0.05, 0.03, 160 + Math.random() * 60); } else if (kind === 'buzz') tone(110, 0.4, 'sawtooth', 0.04); else if (kind === 'alarm') tone(880, 0.4, 'square', 0.04);
  }
  // A quiet positional hum (transformer, ventilation) placed in the world.
  function hum(pos, freq = 100, vol = 0.25) {
    if (!S.listener || !S.audio) return null;
    const pa = new THREE.PositionalAudio(S.listener); const ac = S.listener.context;
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; o.connect(f);
    pa.setNodeSource(f); pa.setRefDistance(1.5); pa.setRolloffFactor(1.6); pa.setVolume(vol); o.start();
    const g = group(...pos); g.add(pa); S.scene.add(g); g.userData.mission = true; g.userData.osc = o; return g;
  }

  /* ---------------- extension hooks, event log, snapshots ---------------- */
  const PRO = () => window.CYFPS_PRO || null;
  const hook = (name, ...args) => { const p = PRO(); if (p && typeof p[name] === 'function') { try { return p[name](A, S, ...args); } catch (e) { console.warn('CYCLOPS FPS ' + name, e); } } return undefined; };
  // A small picture of what the inspector sees right now (for the report and the replay).
  function snap(w = 360) {
    try {
      if (!renderer || !S.camera || !S.scene) return null; renderNow(0.016);
      const src = renderer.domElement; const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(w * src.height / src.width));
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72);
    } catch (e) { return null; }
  }
  function logEv(kind, text, extra) {
    if (!S.mission || !S.p) return null;
    const ev = Object.assign({ t: Math.round((Date.now() - S.t0) / 100) / 10, kind, text: T2(text), x: S.p.x, z: S.p.z, yaw: S.yaw }, extra || {});
    if ((kind === 'mistake' || kind === 'finding') && S.log.filter((e) => e.img).length < 24) ev.img = snap();
    S.log.push(ev); if (S.log.length > 800) S.log.shift(); return ev;
  }

  /* ---------------- HUD ---------------- */
  let toastT = 0;
  function toast(text, kind) {
    const t = S.ui && S.ui.body.querySelector('.cyfps-toast'); if (!t) return;
    t.textContent = text; t.className = 'box cyfps-toast ' + (kind || ''); t.style.opacity = '1';
    clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = '0'; }, 3200);
    if (kind === 'bad') sound('bad'); else if (kind === 'good') sound('ok');
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function scorePct() { const tot = S.checks.reduce((a, c) => a + c.w, 0); return tot ? Math.round(S.checks.reduce((a, c) => a + (c.ok ? c.w : 0), 0) / tot * 100) : 100; }
  function currentObjective() { const m = S.mission; if (!m) return null; return m.objectives.find((o) => !S.done.has(o.id)) || null; }
  const DEPT_NAME = { UT: ['Ultrasonic Testing', 'Contrôle par ultrasons'], PT: ['Penetrant Testing', 'Ressuage'], MT: ['Magnetic Particle Testing', 'Magnétoscopie'], VT: ['Visual Testing', 'Contrôle visuel'], RT: ['Radiographic Testing', 'Radiographie'], APVG: ['Pressure Equipment', 'Équipements sous pression'], APL: ['Lifting Equipment', 'Appareils de levage'], APE: ['Electrical Installations', 'Installations électriques'] };
  const setHTML = (el, html) => { if (el && el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; } };
  function hud() {
    if (!S.ui) return; const m = S.mission; const b = S.ui.body;
    const q = (c) => b.querySelector(c);
    const tl = q('.cyfps-tl'), tr = q('.cyfps-tr'), prog = q('.cyfps-prog'), bar = q('.cyfps-belt'), mapw = q('.cyfps-mapw'), keys = q('.cyfps-keys'), btns = q('.cyfps-btns');
    [tl, prog, bar, mapw, keys, btns, q('.cyfps-cmp')].forEach((e) => { if (e) e.hidden = !m; });
    if (!m) { tr.innerHTML = ''; aiCard(); return; }
    S.inv = S.inv.filter((it) => S.items.get(it.id) === it && it.hand);
    // mission card with the checklist around the current step
    const objs = m.objectives, cur = currentObjective(), ci = cur ? objs.indexOf(cur) : objs.length;
    const start = Math.max(0, Math.min(ci - 2, objs.length - 6)); const shown = objs.slice(start, start + 6);
    setHTML(tl, `<div class="mh"><i>${esc(m.dept)}</i><div><b>${esc(m.dept)} – ${esc(T2(DEPT_NAME[m.dept] || m.dept))}</b><span>${L('Mission', 'Mission')} : ${esc(T2(m.title).replace(/^[A-Z]+ — /, ''))}</span></div></div><ul>${shown.map((o) => `<li class="${S.done.has(o.id) ? 'ok' : o === cur ? 'cur' : 'todo'}"><em>${S.done.has(o.id) ? '✓' : ''}</em>${esc(T2(o.t))}</li>`).join('')}${!cur ? `<li class="cur"><em></em>${L('Finish and submit the report', 'Terminer et envoyer le rapport')}</li>` : ''}</ul>`);
    // progress and score
    const n = objs.filter((x) => S.done.has(x.id)).length; const p = Math.round(n / objs.length * 100); const sc = Math.max(0, 1000 - S.checks.filter((c) => !c.ok).reduce((a, c) => a + c.w * 50, 0));
    setHTML(prog, `<div class="r"><span>${L('Progress', 'Progression')}<b>${p} %</b></span><span><span style="color:#f5b301">${ic('star', 12)}</span> ${L('Score', 'Score')}<b>${sc}</b> / 1000</span></div><div class="bars"><div><i style="width:${p}%"></i></div><div><i style="width:${sc / 10}%"></i></div></div>`);
    const safeN = (m.safety || []).filter((x) => S.safe.has(x.id)).length;
    const tm = [...S.timers.values()].map((t) => `<span class="warn">${ic('clock', 13)} ${esc(t.label)} ${fmt(Math.max(0, t.left))}</span>`).join('');
    tr.innerHTML = `${m.safety ? `<span class="${safeN < m.safety.length ? 'warn' : ''}" title="${L('Safety checks', 'Vérifications de sécurité')}">${ic('shield', 13)} ${safeN}/${m.safety.length}</span>` : ''}${S.findings.length ? `<span title="${L('Findings', 'Constats')}">${ic('note', 13)} ${S.findings.length}</span>` : ''}${tm}`;
    // tool belt / hotbar
    if (!bar.dataset.bound) { bar.dataset.bound = '1'; bar.addEventListener('click', (e) => { const d = e.target.closest('[data-slot]'); if (d) equip(Number(d.dataset.slot)); }); }
    setHTML(bar, Array.from({ length: INV }, (_, i) => { const it = S.inv[i]; const r = it && it === S.hands.R, l = it && it === S.hands.L; return `<div data-slot="${i}" class="${r ? 'sel' : ''} ${l ? 'lh' : ''}" title="${it ? esc(T2(it.name)) : ''}"><b>${i + 1}</b>${it ? `<img src="${icon(it)}" alt="${esc(T2(it.name))}">` : ''}${l ? `<s>${L('L', 'G')}</s>` : r ? `<s>${L('R', 'D')}</s>` : ''}</div>`; }).join(''));
    aiCard();
  }
  // The AI assistant card: the hint for the current step, praise when a step is done, the reason when a mistake is made.
  function aiCard() {
    const el = S.ui && S.ui.body.querySelector('.cyfps-aic'); if (!el) return;
    if (!S.mission || S.aiHidden) { el.hidden = true; return; } el.hidden = false;
    let t, warn = false;
    if (S.aiMsg && performance.now() < S.aiMsg.until) { t = S.aiMsg.t; warn = !!S.aiMsg.warn; }
    else if (S.touch || (S.ui && S.ui.body.clientWidth < 760) || (S.opts && S.opts.level && S.opts.level !== 'guided')) { el.hidden = true; return; } // small screens and standard/expert levels: the card only pops up with news
    else { const o = currentObjective(); t = o ? T2(o.hint || o.t) : L('All objectives done. Submit your report (flag button): I will review it with you.', 'Tous les objectifs sont faits. Envoyez votre rapport (bouton drapeau) : je l’analyserai avec vous.'); }
    el.classList.toggle('warn', warn);
    setHTML(el, `<div class="ah"><span class="bot">${ic('ai', 14)}</span>${L('CYCLOPS AI Assistant', 'Assistant IA CYCLOPS')}<button type="button" data-aix aria-label="${L('Hide', 'Masquer')}">×</button></div><p>${esc(t)}</p><button type="button" class="more" data-aim>${L('Show me more…', 'En savoir plus…')}</button>`);
    if (!el.dataset.bound) { el.dataset.bound = '1'; el.addEventListener('click', (e) => { if (e.target.closest('[data-aix]')) { S.aiHidden = true; aiCard(); } else if (e.target.closest('[data-aim]')) aiPanel(); }); }
  }
  // Item thumbnails for the hotbar, rendered once from the real 3D model.
  const ICON = new Map();
  function icon(it) {
    if (ICON.has(it.id)) return ICON.get(it.id);
    let url = ''; try { url = renderIcon(it); } catch (e) { url = ''; }
    ICON.set(it.id, url); return url;
  }
  function renderIcon(it) {
    const size = 96;
    if (!S.iconRT) {
      S.iconRT = new THREE.WebGLRenderTarget(size, size); S.iconRT.texture.colorSpace = THREE.SRGBColorSpace;
      S.iconScene = new THREE.Scene(); S.iconScene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1, 2, 1.5); S.iconScene.add(d);
      S.iconCam = new THREE.PerspectiveCamera(30, 1, 0.001, 10);
    }
    const saved = []; it.obj.traverse((c) => { saved.push([c, c.userData]); c.userData = { hit: c.userData.hit }; });
    let o; try { o = it.obj.clone(true); } finally { saved.forEach(([c, u]) => { c.userData = u; }); }
    o.visible = true; o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
    o.traverse((c) => { c.visible = !c.userData.hit; }); S.iconScene.add(o); o.updateMatrixWorld(true);
    const bb = new THREE.Box3(); o.traverse((c) => { if (c.isMesh && !c.userData.hit) bb.expandByObject(c); });
    const ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()).length() || 0.1; const cam = S.iconCam;
    cam.position.copy(ctr).add(new THREE.Vector3(0.6, 0.55, 0.9).normalize().multiplyScalar(sz * 1.75)); cam.lookAt(ctr); cam.near = sz * 0.02; cam.far = sz * 10; cam.updateProjectionMatrix();
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(S.iconRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(S.iconScene, cam);
    const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(S.iconRT, 0, 0, size, size, px); renderer.setRenderTarget(prev); renderer.setClearColor(0x000000, 1); S.iconScene.remove(o);
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(im, 0, 0); return c.toDataURL();
  }
  // Round minimap, north up (north = −z), the player arrow, the mission tools as dots.
  function drawMap() {
    const c = S.ui && S.ui.body.querySelector('.cyfps-mapw canvas'); if (!c || !S.mission) return; const g = c.getContext('2d'); const W = c.width, R = W / 2, k = R / 24;
    g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0e2036'; g.fillRect(0, 0, W, W);
    g.strokeStyle = 'rgba(120,170,255,.12)'; for (let i = -24; i <= 24; i += 4) { const x = R + (Math.round(S.p.x / 4) * 4 + i - S.p.x) * k, y = R + (Math.round(S.p.z / 4) * 4 + i - S.p.z) * k; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, W); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (const s of S.solids) { if (s.x1 - s.x0 > 60 || s.z1 - s.z0 > 60) continue; const x = R + (s.x0 - S.p.x) * k, y = R + (s.z0 - S.p.z) * k, w = (s.x1 - s.x0) * k, h = (s.z1 - s.z0) * k; if (x > W || y > W || x + w < 0 || y + h < 0) continue; g.fillStyle = s.y1 > 2.5 ? '#6f8fb8' : s.y1 > 1.2 ? '#4f6d93' : '#3a5578'; g.fillRect(x, y, Math.max(1.5, w), Math.max(1.5, h)); }
    g.fillStyle = '#ffc531'; if (!(S.opts && S.opts.level === 'expert')) for (const it of S.items.values()) { if (it.hand) continue; const p = it.obj.position; const x = R + (p.x - S.p.x) * k, y = R + (p.z - S.p.z) * k; g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill(); }
    g.translate(R, R); g.rotate(-S.yaw); g.fillStyle = '#3aa0ff'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(200,220,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(R, R, R - 3, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['N', R, 16], ['S', R, W - 16], ['W', 15, R], ['E', W - 15, R]].forEach(([t, x, y]) => { g.fillStyle = 'rgba(6,14,30,.85)'; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.fillText(t, x, y + 1); });
  }
  // Compass tape (north = −z): headings every 15°, the mission tools lying around as amber markers.
  function drawCompass() {
    const c = S.ui && S.ui.body.querySelector('.cyfps-cmp canvas'); if (!c || !S.mission) return; const g = c.getContext('2d'); const W = c.width, H = c.height, span = 120;
    const hd = ((-S.yaw * 180 / Math.PI) % 360 + 360) % 360; const X = (d) => { let a = d - hd; a = ((a + 540) % 360) - 180; return W / 2 + a * W / span; };
    g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    const NAMES = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = 0; d < 360; d += 5) {
      const x = X(d); if (x < -20 || x > W + 20) continue; g.globalAlpha = 1 - Math.abs(x - W / 2) / (W / 2) * 0.75;
      if (NAMES[d] != null) { g.fillStyle = d === 0 ? '#f5b301' : '#ffffff'; g.font = '700 20px Inter, Segoe UI, system-ui, sans-serif'; g.fillText(L(NAMES[d], NAMES[d].replace('W', 'O')), x, H / 2 + 2); }
      else if (d % 15 === 0) { g.fillStyle = '#9fb6cc'; g.font = '500 13px Inter, Segoe UI, system-ui, sans-serif'; g.fillText(String(d), x, H / 2 + 2); }
      else { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - 0.75, H - 10, 1.5, 6); }
    }
    g.globalAlpha = 1; g.fillStyle = '#f5b301';
    if (!(S.opts && S.opts.level === 'expert')) for (const it of S.items.values()) { if (it.hand) continue; const p = it.obj.position; const dx = p.x - S.p.x, dz = p.z - S.p.z; if (Math.hypot(dx, dz) > 30) continue; const b = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360; const x = X(b); if (x < 8 || x > W - 8) continue; g.beginPath(); g.moveTo(x, 9); g.lineTo(x - 5, 2); g.lineTo(x + 5, 2); g.closePath(); g.fill(); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W / 2, H - 2); g.lineTo(W / 2 - 6, H - 9); g.lineTo(W / 2 + 6, H - 9); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '600 12px Inter, Segoe UI, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(Math.round(hd) + '°', W - 8, 12);
  }
  // Graphics quality picker (also in the mission menu).
  function qualityHtml() {
    if (!GFX) return '';
    const cur = GFX.G.level; const opt = (v, d) => `<button type="button" data-q="${v}" class="${v === cur ? 'on' : ''}"><b>${v === cur ? '● ' : ''}${qName(v)}</b><span>${d}</span></button>`;
    return `<div class="cyfps-q">${opt('low', L('Fastest. Direct rendering, simple surfaces, sharp shadows. For older phones.', 'Le plus rapide. Rendu direct, surfaces simples, ombres nettes. Pour les anciens téléphones.'))}${opt('medium', L('Glow, colour grading, surface detail, smooth edges. Most phones and tablets.', 'Halo, étalonnage des couleurs, détail des surfaces, bords lisses. La plupart des téléphones et tablettes.'))}${opt('high', L('Everything at full quality: sharper image, soft high-resolution shadows. PCs and laptops.', 'Tout en qualité maximale : image plus fine, ombres douces haute résolution. PC et portables.'))}</div><p class="note">${L('If the game gets slow, CYCLOPS lowers the quality by itself.', 'Si le jeu ralentit, CYCLOPS baisse la qualité tout seul.')}</p>`;
  }
  const bindQuality = (card) => card.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { setQuality(b.dataset.q); card.querySelectorAll('[data-q]').forEach((x) => { x.classList.toggle('on', x === b); x.querySelector('b').textContent = (x === b ? '● ' : '') + qName(x.dataset.q); }); }));
  function qualityPanel() { panel(`<h2>${L('Graphics quality', 'Qualité graphique')}</h2>${qualityHtml()}<div class="row"><button type="button" class="go" data-close>▶ ${L('Continue', 'Continuer')}</button></div>`, (card) => bindQuality(card)); }
  function prompt() {
    const el = S.ui && S.ui.body.querySelector('.cyfps-pr'), x = S.ui && S.ui.body.querySelector('.cyfps-x'); if (!el) return;
    const lines = []; const f = S.focus; const R = S.hands.R, Lh = S.hands.L;
    const k = (key, t) => `<div><kbd>${key}</kbd>${esc(t)}</div>`;
    if (S.capture && S.capture.prompt) lines.push(...S.capture.prompt(A).map((p) => k(p[0], p[1])));
    else if (S.examine) lines.push(k(L('Mouse', 'Souris'), L('turn it', 'le tourner')), k('F', L('stop examining', 'arrêter d’examiner')));
    else {
      if (f && f.ref) {
        const r = f.ref;
        if (isItem(r)) lines.push(k('E', L('Pick up: ', 'Prendre : ') + T2(r.name)));
        else {
          if (r.act && (!r.act.when || r.act.when(A))) lines.push(k('E', typeof r.act.label === 'function' ? r.act.label(A) : T2(r.act.label)));
          const it = R || Lh;
          if (it && r.accepts && r.accepts(it)) lines.push(k('G', L('Place here: ', 'Poser ici : ') + T2(it.name)));
          if (R && r.prompt) { const p = r.prompt(A, R); if (p) lines.push(k(L('Left click', 'Clic gauche'), p)); }
          else if (!R && !r.act && r.name) lines.push(`<div>${esc(T2(r.name))}</div>`);
        }
      }
      if (R && R.usePrompt) { const p = R.usePrompt(A, f); if (p) lines.push(k(L('Left click', 'Clic gauche'), p)); }
      if (Lh && Lh.altPrompt) { const p = Lh.altPrompt(A, f); if (p) lines.push(k(L('Right click / C', 'Clic droit / C'), p)); }
      if ((R || Lh) && !(f && f.ref && f.ref.accepts && f.ref.accepts(R || Lh))) lines.push(k('G', L('Put down: ', 'Poser : ') + T2((R || Lh).name)));
    }
    const html = (lines.length && f && f.ref && !S.capture ? '<span class="hand">' + ic('hand', 22) + '</span>' : '') + lines.slice(0, 5).join('');
    if (html !== S.lastPrompt) {
      el.innerHTML = html; el.hidden = !html; S.lastPrompt = html;
      if (S.touch && S.ui) { // the touch buttons say what they will do now
        const tb = S.ui.body.querySelector('.cyfps-tb'); const short = (s, n = 11) => { s = String(s || '').replace(/^.*?: /, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
        const eTxt = f && f.ref ? (isItem(f.ref) ? L('Pick up', 'Prendre') : (f.ref.act && (!f.ref.act.when || f.ref.act.when(A)) ? short(typeof f.ref.act.label === 'function' ? f.ref.act.label(A) : T2(f.ref.act.label)) : 'E')) : 'E';
        const uTxt = R && R.usePrompt ? short(R.usePrompt(A, f) || L('USE', 'UTIL.')) : L('USE', 'UTIL.');
        if (tb) { const eb = tb.querySelector('[data-t="E"] span'), ub = tb.querySelector('[data-t="USE"] span'); if (eb) eb.textContent = eTxt; if (ub) ub.textContent = uTxt; tb.querySelector('[data-t="E"]').classList.toggle('hot', eTxt !== 'E'); }
      }
    }
    x.classList.toggle('on', !!(f && f.ref));
  }
  function showScreen(canvas, caption) {
    const el = S.ui && S.ui.body.querySelector('.cyfps-scr'); if (!el) return;
    if (!canvas) { el.hidden = true; el.innerHTML = ''; S.screen = null; return; }
    if (S.screen === canvas) return;
    el.innerHTML = ''; el.appendChild(canvas); if (caption) { const c = document.createElement('div'); c.className = 'cap'; c.textContent = caption; el.appendChild(c); }
    el.hidden = false; S.screen = canvas;
  }

  /* ---------------- objectives, safety, scoring ---------------- */
  function done(id) {
    const m = S.mission; if (!m || S.done.has(id)) return false;
    const o = m.objectives.find((x) => x.id === id); if (!o) return false;
    if (m.ordered !== false && !o.free && !o.optional) {
      const before = m.objectives.slice(0, m.objectives.indexOf(o)).filter((x) => !x.free && !S.done.has(x.id) && !x.optional);
      if (before.length) mistake('sequence', L(`Done out of order: “${T2(o.t)}” before “${T2(before[0].t)}”.`, `Fait dans le désordre : « ${T2(o.t)} » avant « ${T2(before[0].t)} ».`), L('The procedure order matters: each step prepares the next.', 'L’ordre de la procédure compte : chaque étape prépare la suivante.'), 'seq' + before[0].id);
    }
    S.done.add(id); toast('✅ ' + T2(o.t), 'good'); logEv('done', o.t);
    const nx = currentObjective(); S.aiHidden = false; if (S.opts && S.opts.level === 'expert') { hud(); return true; }
    S.aiMsg = { t: L('Good! ', 'Bien ! ') + (nx ? L('Next: ', 'Ensuite : ') + T2(nx.hint || nx.t) : L('Everything is done: write and submit your report.', 'Tout est fait : rédigez et envoyez votre rapport.')), until: performance.now() + 7000 };
    hud(); return true;
  }
  function safe(id) { const m = S.mission; if (!m || S.safe.has(id)) return; S.safe.add(id); const s = (m.safety || []).find((x) => x.id === id); if (s) { toast('🦺 ' + T2(s.t), 'good'); logEv('safe', s.t); } hud(); }
  function check(cat, ok, t, why, w = 1) { S.checks.push({ cat, ok: !!ok, t: T2(t), why: T2(why || ''), w }); hud(); }
  const warned = new Set();
  function mistake(cat, t, why, key) { if (key) { if (warned.has(key)) return; warned.add(key); } S.checks.push({ cat, ok: false, t: T2(t), why: T2(why || ''), w: 1, mistake: true }); logEv('mistake', t, { why: T2(why || ''), cat }); toast('⚠ ' + T2(t), 'bad'); S.aiHidden = false; if (S.opts && S.opts.level === 'expert') { hud(); return; } S.aiMsg = { t: '⚠ ' + T2(t) + (why ? ' — ' + T2(why) : ''), warn: true, until: performance.now() + 9000 }; hud(); }
  function timer(id, labelText, secs, onEnd) { S.timers.set(id, { label: T2(labelText), left: secs, total: secs, onEnd, fired: false }); hud(); }
  const timerLeft = (id) => (S.timers.has(id) ? S.timers.get(id).left : null);

  /* ---------------- panels ---------------- */
  function panel(html, mount) {
    const ov = S.ui.body.querySelector('.cyfps-ov'); ov.innerHTML = `<div class="cyfps-card">${html}</div>`; ov.hidden = false; S.panel = true;
    S.using = null; S.alting = null; S.keys = {};
    if (document.pointerLockElement) document.exitPointerLock();
    ov.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanel));
    if (mount) mount(ov.firstElementChild);
    return ov.firstElementChild;
  }
  function closePanel() { const ov = S.ui && S.ui.body.querySelector('.cyfps-ov'); if (!ov) return; ov.hidden = true; ov.innerHTML = ''; S.panel = false; if (!S.touch) lockSoon(); }
  function lockSoon() { const c = renderer && renderer.domElement; if (!c || S.dragLook) return; try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* needs a click */ } }

  function doc(title, rows, extra = '') {
    panel(`<h2>📄 ${esc(T2(title))}</h2><table class="cyfps-tbl">${rows.map((r) => `<tr><th>${esc(T2(r[0]))}</th><td>${esc(T2(r[1]))}</td></tr>`).join('')}</table>${extra}<div class="row"><button type="button" class="go" data-close>✔ ${L('Close', 'Fermer')}</button></div>`);
  }

  /* ---------------- findings ---------------- */
  function record(pre = {}) {
    const m = S.mission; if (!m) return;
    const types = m.findingTypes || [];
    panel(`<h2>📝 ${L('Record a finding', 'Enregistrer un constat')}</h2>
<p class="note">${esc(pre.where ? T2(pre.where) : L('At the point you are looking at.', 'Au point que vous regardez.'))}${pre.value != null ? ` · ${L('reading', 'mesure')}: <b>${esc(pre.value)} ${esc(pre.unit || '')}</b>` : ''}${pre.extraText ? ' · ' + esc(pre.extraText) : ''}</p>
<div class="cyfps-grid"><label>${L('What is it?', 'Qu’est-ce que c’est ?')}<select data-f="type">${types.map((t) => `<option value="${esc(t[0])}">${esc(T2(t[1]))}</option>`).join('')}</select></label>
<label>${L('Size / value (optional)', 'Taille / valeur (facultatif)')}<input data-f="value" value="${esc(pre.value != null ? pre.value : '')}" inputmode="decimal"></label>
<label>${L('Decision', 'Décision')}<select data-f="decision">${(m.decisions || DECISIONS).map((d) => `<option value="${d[0]}">${esc(T2(d[1]))}</option>`).join('')}</select></label></div>
<label style="margin-top:8px">${L('Note', 'Note')}<input data-f="note" maxlength="200"></label>
<div class="row"><button type="button" class="go" data-save>💾 ${L('Save the finding', 'Enregistrer le constat')}</button><button type="button" data-close>${L('Cancel', 'Annuler')}</button></div>`, (card) => {
      card.querySelector('[data-save]').addEventListener('click', () => {
        const v = (k) => card.querySelector(`[data-f="${k}"]`).value;
        const fnd = { n: S.findings.length + 1, type: v('type'), value: v('value'), decision: v('decision'), note: v('note'), where: T2(pre.where || ''), pos: pre.pos ? pre.pos.clone() : null, extra: pre.extra || null, unit: pre.unit || '' };
        S.findings.push(fnd); const fev = logEv('finding', L(`Finding #${fnd.n}`, `Constat n°${fnd.n}`) + ' — ' + fnd.where, { n: fnd.n }); if (fev && fev.img) fnd.img = fev.img;
        if (pre.pos) { const mk = sph(0.012, mat('m', { color: 0xffd400, emissive: 0x664400 }), pre.pos.x, pre.pos.y, pre.pos.z); mk.userData.mission = true; S.scene.add(mk); fnd.marker = mk; }
        if (m.onFinding) m.onFinding(A, fnd);
        closePanel(); toast(L(`Finding #${fnd.n} recorded.`, `Constat n°${fnd.n} enregistré.`), 'good'); hud();
      });
    });
  }

  /* ---------------- report, assessment ---------------- */
  function finishMission() {
    const m = S.mission; if (!m) return;
    const typeName = (id) => T2(((m.findingTypes || []).find((t) => t[0] === id) || [0, id])[1]);
    const decName = (id) => T2(((m.decisions || DECISIONS).find((t) => t[0] === id) || [0, id])[1]);
    const used = [...S.used].map((id) => S.items.get(id)).filter(Boolean).map((it) => T2(it.name));
    panel(`<h2>🏁 ${L('Inspection report', 'Rapport d’inspection')} — ${esc(T2(m.title))}</h2>
<p class="note">${L('Training exercise in a simulated facility: readings are simulated, not real measurements. The job-sheet rules are exercise values, not code requirements.', 'Exercice de formation dans une installation simulée : les mesures sont simulées, pas réelles. Les règles de la fiche sont des valeurs d’exercice, pas des exigences du code.')}</p>
<table class="cyfps-tbl"><tr><th>${L('Inspector', 'Inspecteur')}</th><td>${esc(S.user || '—')}</td></tr><tr><th>${L('Department / method', 'Département / méthode')}</th><td>${esc(m.dept)} · ${esc(T2(m.title))}</td></tr><tr><th>${L('Procedure', 'Procédure')}</th><td>${esc(T2(m.procedure || ''))}</td></tr><tr><th>${L('Equipment used', 'Matériel utilisé')}</th><td>${esc(used.join(', ') || '—')}</td></tr><tr><th>${L('Date', 'Date')}</th><td>${new Date().toLocaleString()}</td></tr></table>
<h3>${L('Findings', 'Constats')} (${S.findings.length})</h3>
${S.findings.length ? `<table class="cyfps-tbl"><tr><th>#</th><th>${L('Where', 'Où')}</th><th>${L('Type', 'Type')}</th><th>${L('Value', 'Valeur')}</th><th>${L('Decision', 'Décision')}</th><th></th></tr>${S.findings.map((f, i) => `<tr><td>${f.n}</td><td>${esc(f.where)}</td><td>${esc(typeName(f.type))}</td><td>${esc(f.value)} ${esc(f.unit)}</td><td>${esc(decName(f.decision))}</td><td><button type="button" data-del="${i}">🗑</button></td></tr>`).join('')}</table>` : `<p class="note">${L('No finding recorded. If the part is free of indications, say so in the conclusion.', 'Aucun constat. Si la pièce est sans indication, dites-le dans la conclusion.')}</p>`}
${m.reportFields ? m.reportFields(A) : ''}
<label>${L('Observations (method, coverage, conditions, limitations)', 'Observations (méthode, couverture, conditions, limites)')}<textarea data-obs rows="3" maxlength="1500"></textarea></label>
<label style="margin-top:8px">${L('Conclusion', 'Conclusion')}<select data-concl><option value="">—</option>${(m.conclusions || []).map((c) => `<option value="${c[0]}">${esc(T2(c[1]))}</option>`).join('')}</select></label>
<div class="row"><button type="button" class="go" data-submit>📤 ${L('Submit the report', 'Envoyer le rapport')}</button><button type="button" data-close>← ${L('Back to the inspection', 'Retour à l’inspection')}</button></div>`, (card) => {
      card.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { const f = S.findings.splice(Number(b.dataset.del), 1)[0]; if (f && f.marker) A.remove(f.marker); S.findings.forEach((x, i) => { x.n = i + 1; }); finishMission(); }));
      card.querySelector('[data-submit]').addEventListener('click', () => {
        const rep = { observations: card.querySelector('[data-obs]').value.trim(), conclusion: card.querySelector('[data-concl]').value, fields: {} };
        card.querySelectorAll('[data-rf]').forEach((el) => { rep.fields[el.dataset.rf] = el.type === 'checkbox' ? el.checked : el.value; });
        assess(rep);
      });
    });
  }
  // Matches findings with the hidden truth: found, right type, right decision, false calls.
  function assess(rep) {
    const m = S.mission; S.report = rep;
    const truth = S.truth = (m.truth ? m.truth(A) : []) || [];
    const used = new Set();
    for (const t of truth) {
      const idx = S.findings.findIndex((f, i) => !used.has(i) && (m.match ? m.match(A, f, t) : (f.pos && t.pos && f.pos.distanceTo(t.pos) <= (t.r || 0.12))));
      const f = idx >= 0 ? S.findings[idx] : null; if (f) used.add(idx); t.finding = f;
      check('identification', !!f, f ? L(`Found: ${T2(t.label)}`, `Trouvé : ${T2(t.label)}`) : L(`Missed: ${T2(t.label)}`, `Manqué : ${T2(t.label)}`), f ? '' : t.missWhy || L('It was there: look again with the right conditions.', 'Il était là : regardez à nouveau avec les bonnes conditions.'), 2);
      if (f) {
        const okType = Array.isArray(t.type) ? t.type.includes(f.type) : f.type === t.type;
        check('interpretation', okType, okType ? L(`Right type for #${f.n}`, `Bon type pour n°${f.n}`) : L(`Wrong type for #${f.n}: it was “${T2(((m.findingTypes || []).find((x) => x[0] === (Array.isArray(t.type) ? t.type[0] : t.type)) || [0, t.type])[1])}”`, `Mauvais type pour n°${f.n} : c’était « ${T2(((m.findingTypes || []).find((x) => x[0] === (Array.isArray(t.type) ? t.type[0] : t.type)) || [0, t.type])[1])} »`), t.why || '', 1);
        if (t.decision) { const okD = (Array.isArray(t.decision) ? t.decision : [t.decision]).includes(f.decision); check('interpretation', okD, okD ? L(`Right decision for #${f.n}`, `Bonne décision pour n°${f.n}`) : L(`Decision for #${f.n} does not follow the job sheet`, `La décision pour n°${f.n} ne suit pas la fiche`), t.decisionWhy || '', 1); }
        if (t.value != null && t.tol != null) { const v = parseFloat(String(f.value).replace(',', '.')); const okV = Number.isFinite(v) && Math.abs(v - t.value) <= t.tol; check('documentation', okV, okV ? L(`Size/value of #${f.n} is right`, `Taille/valeur de n°${f.n} correcte`) : L(`Size/value of #${f.n}: ${Number.isFinite(v) ? v : '—'} instead of about ${t.value} ${t.unit || ''}`, `Taille/valeur de n°${f.n} : ${Number.isFinite(v) ? v : '—'} au lieu d’environ ${t.value} ${t.unit || ''}`), L('Measure each indication and write the value with its unit.', 'Mesurez chaque indication et notez la valeur avec son unité.'), 1); }
      }
    }
    S.findings.forEach((f, i) => { if (!used.has(i) && !(m.ignoreFinding && m.ignoreFinding(A, f))) check('identification', false, L(`False call: finding #${f.n} matches nothing real`, `Fausse alerte : le constat n°${f.n} ne correspond à rien de réel`), L('Check the geometry, the surface and the response before calling an indication.', 'Vérifiez la géométrie, la surface et la réponse avant d’annoncer une indication.'), 1); });
    check('documentation', rep.observations.length >= 20, L('Observations written', 'Observations rédigées'), L('Write the conditions, coverage and limitations of the test.', 'Écrivez les conditions, la couverture et les limites de l’essai.'));
    if (m.conclusions) { const want = m.conclusion ? m.conclusion(A) : null; check('documentation', want ? rep.conclusion === want : !!rep.conclusion, L('Conclusion', 'Conclusion'), want ? L(`Expected: ${T2((m.conclusions.find((c) => c[0] === want) || [0, want])[1])}`, `Attendu : ${T2((m.conclusions.find((c) => c[0] === want) || [0, want])[1])}`) : '', 2); }
    (m.safety || []).forEach((s) => { if (!S.safe.has(s.id)) check('safety', false, L(`Safety step not done: ${T2(s.t)}`, `Étape de sécurité non faite : ${T2(s.t)}`), s.why || ADVICE.safety, 1); else check('safety', true, T2(s.t), '', 1); });
    m.objectives.forEach((o) => { if (!o.optional && !o.free && !S.done.has(o.id)) check('sequence', false, L(`Objective not done: ${T2(o.t)}`, `Objectif non fait : ${T2(o.t)}`), T2(o.hint || ''), 1); });
    if (m.assess) m.assess(A, rep);
    logEv('report', L('Report submitted', 'Rapport envoyé'));
    results();
  }
  function results() {
    const m = S.mission; const pct = scorePct();
    const cats = Object.keys(CATS).map((c) => { const xs = S.checks.filter((x) => x.cat === c); const tot = xs.reduce((a, x) => a + x.w, 0); return [c, tot ? Math.round(xs.reduce((a, x) => a + (x.ok ? x.w : 0), 0) / tot * 100) : null]; }).filter((c) => c[1] != null);
    const bad = S.checks.filter((x) => !x.ok);
    const weak = cats.filter((c) => c[1] < 75).map((c) => c[0]);
    const truth = S.truth || [];
    const elapsed = Math.round((Date.now() - S.t0) / 1000);
    S.resultText = `${T2(m.title)} — ${pct}%\n` + cats.map((c) => `${T2(CATS[c[0]])}: ${c[1]}%`).join('\n') + '\n' + bad.map((b) => `- ${b.t}${b.why ? ' (' + b.why + ')' : ''}`).join('\n');
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'fps:' + m.dept + ':' + m.id, dept: m.dept, mission: m.id, ok: pct >= 70, score: pct } }));
    S.lastResult = { m, pct, cats, bad, truth, elapsed, level: (S.opts && S.opts.level) || 'guided', hints: S.hintsUsed };
    panel(`<h2>📊 ${L('Training assessment', 'Évaluation de formation')} — ${esc(T2(m.title))}</h2>
<p><b style="font-size:1.4rem">⭐ ${pct} %</b> · ✅ ${S.done.size}/${m.objectives.length} ${L('objectives', 'objectifs')} · 📝 ${S.findings.length} ${L('findings', 'constats')} · ⏱ ${fmt(elapsed)}</p>
<div class="cyfps-cats">${cats.map((c) => `<span>${esc(T2(CATS[c[0]]))}</span><div class="cyfps-bar"><i style="width:${c[1]}%;background:${c[1] >= 75 ? '#2fae6b' : c[1] >= 50 ? '#e6a700' : '#c0392b'}"></i></div><b>${c[1]} %</b>`).join('')}</div>
<h3>${L('What was really there', 'Ce qu’il y avait vraiment')}</h3><ul class="cyfps-list">${truth.length ? truth.map((t) => `<li class="${t.finding ? 'ok' : 'ko'}">${t.finding ? '✔' : '✘'} ${esc(T2(t.label))}${t.why ? `<div class="cyfps-why">${esc(T2(t.why))}</div>` : ''}</li>`).join('') : `<li>${L('No defect: the part was sound in this scenario.', 'Aucun défaut : la pièce était saine dans ce scénario.')}</li>`}</ul>
${bad.length ? `<h3>${L('Mistakes and why they matter', 'Erreurs et pourquoi elles comptent')}</h3><ul class="cyfps-list">${bad.map((b) => `<li class="ko">✘ ${esc(b.t)}${b.why ? `<div class="cyfps-why">${esc(b.why)}</div>` : ''}</li>`).join('')}</ul>` : `<p class="ok">${L('No mistake recorded. Well done.', 'Aucune erreur enregistrée. Bravo.')}</p>`}
${weak.length ? `<h3>${L('To improve', 'À améliorer')}</h3><ul>${weak.map((c) => `<li><b>${esc(T2(CATS[c]))}</b> — ${esc(T2(ADVICE[c]))}</li>`).join('')}</ul>` : ''}
<p class="note">${L('Guidance level', 'Niveau d’accompagnement')}: ${esc(({ guided: L('Guided', 'Guidé'), standard: L('Standard', 'Standard'), expert: L('Expert', 'Expert') })[(S.opts && S.opts.level) || 'guided'])} · ${L('AI instructor opened', 'Instructeur IA ouvert')}: ${S.hintsUsed}×</p><div data-pro></div>
<p class="note">${L('Training assessment only: it is not a certification and not a qualification result.', 'Évaluation de formation seulement : ce n’est ni une certification ni un résultat de qualification.')}</p>
<div class="row"><button type="button" class="go" data-ai>🤖 ${L('AI review of my inspection', 'Analyse IA de mon inspection')}</button><button type="button" data-again>🔄 ${L('Same mission again', 'Refaire la mission')}</button><button type="button" data-menu>☰ ${L('Missions', 'Missions')}</button><button type="button" data-copy>📋 ${L('Copy the report', 'Copier le rapport')}</button></div><div data-airesult></div>`, (card) => {
      card.querySelector('[data-again]').addEventListener('click', () => startMission(m.id, S.opts)); hook('onResults', card, S.lastResult);
      card.querySelector('[data-menu]').addEventListener('click', menu);
      card.querySelector('[data-copy]').addEventListener('click', () => { const txt = S.resultText + '\n\n' + S.findings.map((f) => `#${f.n} ${f.where} ${f.type} ${f.value} ${f.unit} ${f.decision} ${f.note}`).join('\n') + '\n' + (S.report ? S.report.observations : ''); try { navigator.clipboard.writeText(txt); toast(L('Report copied.', 'Rapport copié.'), 'good'); } catch (e) { /* no clipboard */ } });
      card.querySelector('[data-ai]').addEventListener('click', () => askAI(L('Review my training inspection: explain each mistake, what I should have done and what to study next. Also check my findings against what was really there.', 'Analyse mon inspection de formation : explique chaque erreur, ce que j’aurais dû faire et quoi étudier ensuite. Vérifie aussi mes constats par rapport à ce qu’il y avait vraiment.'), card.querySelector('[data-airesult]'), true));
    });
  }

  /* ---------------- AI ---------------- */
  function context(full) {
    const m = S.mission; if (!m) return '';
    const o = currentObjective();
    const lines = [`CYCLOPS first-person TRAINING SIMULATION (simulated facility; all readings, signals and job-sheet limits are simulated exercise values, not real measurements and not code requirements).`,
      `Department: ${m.dept}. Mission: ${T2(m.title)}. Procedure: ${T2(m.procedure || '')}.`,
      `Objectives done: ${m.objectives.filter((x) => S.done.has(x.id)).map((x) => T2(x.t)).join('; ') || 'none'}.`, `Current objective: ${o ? T2(o.t) : 'report'}.`,
      `Held: right=${S.hands.R ? T2(S.hands.R.name) : 'nothing'}, left=${S.hands.L ? T2(S.hands.L.name) : 'nothing'}.`,
      `Safety done: ${(m.safety || []).filter((s) => S.safe.has(s.id)).map((s) => T2(s.t)).join('; ') || 'none'}; not done: ${(m.safety || []).filter((s) => !S.safe.has(s.id)).map((s) => T2(s.t)).join('; ') || 'none'}.`,
      `Mistakes so far: ${S.checks.filter((c) => !c.ok).map((c) => c.t + (c.why ? ' (' + c.why + ')' : '')).join('; ') || 'none'}.`,
      `Findings recorded: ${S.findings.map((f) => `#${f.n} ${f.type} at ${f.where} value ${f.value} ${f.unit} decision ${f.decision}`).join('; ') || 'none'}.`];
    if (m.aiContext) lines.push(m.aiContext(A));
    if (full) { const truth = (m.truth ? m.truth(A) : []) || []; lines.push(`What was really there (simulated truth): ${truth.map((t) => T2(t.label)).join('; ') || 'no defect'}.`, `Assessment: ${S.resultText || ''}`); }
    lines.push('Do not invent code clauses, acceptance criteria or certification results; cite only the reference passages provided. Say clearly that this is a simulation.');
    return lines.join('\n');
  }
  async function askAI(question, out, full) {
    out.innerHTML = `<p class="note">🤖 ${L('Thinking…', 'Réflexion…')}</p>`;
    const offline = () => { const o = currentObjective(); return o && o.hint ? T2(o.hint) : ''; };
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: question + '\n\n' + context(full), lang: L('en', 'fr'), method: S.mission ? S.mission.aiMethod || S.mission.dept : 'OTH', mode: 'coach', level: 2 }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.answer) { const h = offline(); out.innerHTML = `<p class="note">${esc(j.error || L('The AI is not available right now.', 'L’IA n’est pas disponible pour le moment.'))}</p>${h ? `<div class="cyfps-why">💡 ${esc(h)}</div>` : ''}`; return; }
      out.innerHTML = `<div class="cyfps-why">${L('AI answer about a training simulation — check it against the approved procedure and the code.', 'Réponse IA sur une simulation de formation — à vérifier avec la procédure approuvée et le code.')}</div><div class="cyfps-ai">${esc(j.answer)}</div>${(j.sources || []).length ? `<p class="note">${L('References used', 'Références utilisées')}: ${(j.sources || []).map((s) => esc(`[${s.tag}] ${s.source}${s.section ? ' · ' + s.section : ''}`)).join(' · ')}</p>` : ''}`;
    } catch (e) { const h = offline(); out.innerHTML = `<p class="note">${L('No connection to the AI.', 'Pas de connexion à l’IA.')}</p>${h ? `<div class="cyfps-why">💡 ${esc(h)}</div>` : ''}`; }
  }
  function aiPanel() {
    const o = currentObjective(); const held = S.hands.R || S.hands.L; if (S.mission) { S.hintsUsed++; logEv('help', L('Opened the AI instructor', 'A ouvert l’instructeur IA')); }
    panel(`<h2>🤖 ${L('CYCLOPS AI instructor', 'Instructeur IA CYCLOPS')}</h2>
${o && o.hint ? `<div class="cyfps-why">💡 <b>${L('Hint', 'Indice')}:</b> ${esc(T2(o.hint))}</div>` : ''}
<div class="row"><button type="button" data-q="hint">🧭 ${L('Help me with my current step', 'Aide-moi pour l’étape actuelle')}</button>${held ? `<button type="button" data-q="tool">🧰 ${L('Explain the tool I hold', 'Explique l’outil que je tiens')}</button>` : ''}<button type="button" data-q="mist">⚠ ${L('Explain my mistakes', 'Explique mes erreurs')}</button><button type="button" data-q="ind">🔎 ${L('Help me interpret what I see', 'Aide-moi à interpréter ce que je vois')}</button><button type="button" data-q="rep">📝 ${L('Help me write the report', 'Aide-moi à rédiger le rapport')}</button></div>
<label style="margin-top:10px">${L('Or ask your own question', 'Ou posez votre question')}<textarea data-own rows="2" maxlength="1000"></textarea></label>
<div class="row"><button type="button" class="go" data-send>➤ ${L('Ask', 'Demander')}</button><button type="button" data-close>${L('Back to the inspection', 'Retour à l’inspection')}</button></div><div data-out></div>`, (card) => {
      const out = card.querySelector('[data-out]');
      const Q = {
        hint: L('Give me a short hint for my current step (do not do it for me), and explain why it matters.', 'Donne-moi un court indice pour l’étape actuelle (sans la faire à ma place), et explique pourquoi elle compte.'),
        tool: L(`Explain what this tool is for and how it is used correctly: ${held ? T2(held.name) : ''}.`, `Explique à quoi sert cet outil et comment l’utiliser correctement : ${held ? T2(held.name) : ''}.`),
        mist: L('Explain the mistakes I made so far and how to avoid them.', 'Explique les erreurs que j’ai faites jusqu’ici et comment les éviter.'),
        ind: L('Help me interpret the indications or readings I have seen so far, without giving the answer directly.', 'Aide-moi à interpréter les indications ou mesures vues jusqu’ici, sans donner directement la réponse.'),
        rep: L('Help me structure my inspection report: what must be in it for this method.', 'Aide-moi à structurer mon rapport d’inspection : ce qu’il doit contenir pour cette méthode.')
      };
      card.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => askAI(Q[b.dataset.q], out)));
      card.querySelector('[data-send]').addEventListener('click', () => { const q = card.querySelector('[data-own]').value.trim(); if (q) askAI(q, out); });
    });
  }

  /* ---------------- menu ---------------- */
  function controlsHelp() {
    return `<ul class="note" style="columns:2;gap:24px;margin:6px 0">
<li><b>W A S D</b> ${L('(Z Q S D on AZERTY) walk', '(Z Q S D en AZERTY) marcher')}</li><li><b>${L('Mouse', 'Souris')}</b> ${L('look (click the view first)', 'regarder (cliquez d’abord dans la vue)')}</li>
<li><b>Shift</b> ${L('walk faster', 'marcher plus vite')} · <b>${L('Space', 'Espace')}</b> ${L('jump', 'sauter')}</li><li><b>E</b> ${L('pick up / interact', 'prendre / interagir')}</li>
<li><b>${L('Left click', 'Clic gauche')}</b> ${L('use the right-hand tool', 'utiliser l’outil main droite')}</li><li><b>${L('Right click / C', 'Clic droit / C')}</b> ${L('use the left-hand tool', 'utiliser l’outil main gauche')}</li>
<li><b>G</b> ${L('put down / place', 'poser / placer')} · <b>X</b> ${L('swap hands', 'changer de main')}</li><li><b>F</b> ${L('examine the held tool', 'examiner l’outil tenu')} · <b>Tab</b> ${L('instrument controls', 'réglages de l’appareil')}</li>
<li><b>R</b> ${L('record a finding', 'enregistrer un constat')} · <b>H</b> ${L('AI help', 'aide IA')}</li><li><b>M</b> ${L('mission sheet', 'fiche mission')} · <b>Esc</b> ${L('free the mouse', 'libérer la souris')}</li></ul>`;
  }
  function menu() {
    endMission();
    const tiles = (dept) => MISSIONS.filter((m) => m.group === dept).map((m) => `<button type="button" class="cyfps-tile" data-m="${m.id}"><i>${m.icon || '🎯'}</i><b>${esc(T2(m.title))}</b><span>${esc(T2(m.desc))}</span></button>`).join('');
    panel(`<h2>🎮 ${L('First-person inspector simulator', 'Simulateur d’inspecteur à la première personne')}</h2>
<p>${L('Walk into the facility, take the tools, prepare, test, find what is wrong and write the report. Every action is done with your hands in 3D.', 'Entrez dans l’installation, prenez les outils, préparez, contrôlez, trouvez ce qui ne va pas et rédigez le rapport. Chaque action se fait avec vos mains en 3D.')}</p>
${DEPTS.map((d) => MISSIONS.some((m) => m.group === d[0]) ? `<div class="cyfps-dept">${d[2]} ${esc(T2(d[1]))}</div><div class="cyfps-grid">${tiles(d[0])}</div>` : '').join('')}
<h3>${L('Graphics quality', 'Qualité graphique')}</h3>${qualityHtml()}
<h3>${L('Controls', 'Commandes')}</h3>${controlsHelp()}
<p class="note">${L('Training simulation, not a certification. The defects, signals and readings are simulated; the job-sheet limits are exercise values. Real acceptance comes from the code, the standard and the approved procedure.', 'Simulation de formation, pas une certification. Les défauts, signaux et mesures sont simulés ; les limites des fiches sont des valeurs d’exercice. L’acceptation réelle vient du code, de la norme et de la procédure approuvée.')}</p>`, (card) => {
      card.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => brief(b.dataset.m))); bindQuality(card);
    });
    S.ui.body.querySelector('.cyfps-x').hidden = true;
    S.spectate = true;
  }
  function brief(id) {
    const m = MISSIONS.find((x) => x.id === id); if (!m) return;
    panel(`<h2>${m.icon || '🎯'} ${esc(T2(m.title))}</h2><p>${esc(T2(m.brief || m.desc))}</p>
${m.options ? `<h3>${L('Training configuration', 'Configuration de formation')}</h3><div class="cyfps-grid">${m.options.map((o) => `<label>${esc(T2(o.t))}<select data-opt="${o.id}">${o.v.map((v) => `<option value="${v[0]}">${esc(T2(v[1]))}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
${m.safety ? `<h3>🦺 ${L('Safety checklist', 'Liste de sécurité')}</h3><ul>${m.safety.map((s) => `<li>${esc(T2(s.t))}</li>`).join('')}</ul>` : ''}
<h3>${L('Guidance level', 'Niveau d’accompagnement')}</h3><div class="cyfps-grid"><label>${L('How much help during the mission?', 'Combien d’aide pendant la mission ?')}<select data-opt="level"><option value="guided">${L('Guided — hints on screen (learning)', 'Guidé — indices à l’écran (apprentissage)')}</option><option value="standard">${L('Standard — hints only when asked', 'Standard — indices seulement sur demande')}</option><option value="expert">${L('Expert — no hints, no tool markers (exam-like)', 'Expert — sans indices ni repères d’outils (type examen)')}</option></select></label></div>
${hook('briefExtra', m) || ''}
<h3>${L('Controls', 'Commandes')}</h3>${controlsHelp()}
<div class="row"><button type="button" class="go" data-go>▶ ${L('Enter the facility', 'Entrer dans l’installation')}</button><button type="button" data-back>← ${L('Missions', 'Missions')}</button></div>`, (card) => {
      card.querySelector('[data-back]').addEventListener('click', menu);
      card.querySelector('[data-go]').addEventListener('click', () => { const opts = {}; card.querySelectorAll('[data-opt]').forEach((s) => { opts[s.dataset.opt] = s.value; }); startMission(id, opts); });
    });
  }
  function missionSheet() {
    const m = S.mission; if (!m) return menu();
    panel(`<h2>${m.icon || '🎯'} ${esc(T2(m.title))}</h2><p>${esc(T2(m.brief || m.desc))}</p>
<h3>${L('Objectives', 'Objectifs')}</h3><ul class="cyfps-list">${m.objectives.map((o) => `<li class="${S.done.has(o.id) ? 'ok' : ''}">${S.done.has(o.id) ? '✔' : '○'} ${esc(T2(o.t))}${o.optional ? ` <span class="note">(${L('optional', 'facultatif')})</span>` : ''}</li>`).join('')}</ul>
${m.safety ? `<h3>🦺 ${L('Safety', 'Sécurité')}</h3><ul class="cyfps-list">${m.safety.map((s) => `<li class="${S.safe.has(s.id) ? 'ok' : 'ko'}">${S.safe.has(s.id) ? '✔' : '○'} ${esc(T2(s.t))}</li>`).join('')}</ul>` : ''}
${m.sheet ? m.sheet(A) : ''}
<h3>${L('Controls', 'Commandes')}</h3>${controlsHelp()}
<div class="row"><button type="button" class="go" data-close>▶ ${L('Continue', 'Continuer')}</button><button type="button" data-fin>🏁 ${L('Finish and report', 'Terminer et rapporter')}</button><button type="button" data-menu>☰ ${L('Other mission', 'Autre mission')}</button></div>`, (card) => {
      card.querySelector('[data-fin]').addEventListener('click', finishMission);
      card.querySelector('[data-menu]').addEventListener('click', menu);
    });
  }

  /* ---------------- mission lifecycle ---------------- */
  function endMission() {
    const m = S.mission;
    if (m && m.cleanup) try { m.cleanup(A); } catch (e) { console.warn(e); }
    S.capture = null; S.examine = null; S.using = null; S.alting = null; showScreen(null);
    for (const h of ['R', 'L']) if (S.hands[h]) { const it = S.hands[h]; it.obj.parent && it.obj.parent.remove(it.obj); disposeObj(it.obj); S.hands[h] = null; }
    S.inv.forEach((it) => { if (it.obj.parent) it.obj.parent.remove(it.obj); disposeObj(it.obj); }); S.inv = []; S.aiMsg = null;
    const gone = []; if (S.scene) S.scene.traverse((o) => { if (o.userData.mission && o.parent === S.scene) gone.push(o); });
    S.targets.forEach((t) => (Array.isArray(t.obj) ? t.obj : [t.obj]).forEach((o) => o.traverse((c) => { if (c.userData.ref === t) delete c.userData.ref; })));
    gone.forEach((o) => { S.scene.remove(o); if (o.userData.osc) try { o.userData.osc.stop(); } catch (e) { /* stopped */ } disposeObj(o); });
    if (renderer) renderer.shadowMap.needsUpdate = true;
    S.items = new Map(); S.targets = []; S.solids = S.solids.filter((s) => !s.mission); S.frames = []; S.anims = [];
    (S.restore || []).forEach((f) => f()); S.restore = [];
    if (S.flash) { S.flash.visible = false; S.uv.visible = false; } S.flashOn = S.uvOn = false; if (renderer) renderer.toneMappingExposure = 1.0; if (S.camera) S.camera.fov = 68, S.camera.updateProjectionMatrix();
    S.log = []; S.path = []; S.hintsUsed = 0; S.truth = null; S.mission = null; S.done = new Set(); S.safe = new Set(); S.checks = []; S.findings = []; S.timers = new Map(); S.used = new Set(); warned.clear();
    setGloves(false); refreshPicks(); hud();
  }
  function startMission(id, opts = {}) {
    const m = MISSIONS.find((x) => x.id === id); if (!m) return;
    endMission(); closePanel();
    S.opts = opts; S.mission = m; S.t0 = Date.now(); S.spectate = false;
    S.ui.body.querySelector('.cyfps-x').hidden = false;
    const sp = m.spawn || [0, 0, 0];
    S.p.set(sp[0], 0, sp[1]); S.yaw = sp[2] || 0; S.pitch = -0.05; S.vy = 0; S.p.y = groundAt(sp[0], sp[1], 2);
    S.solidMark = S.solids.length;
    try { m.setup(A, opts); } catch (e) { console.error('CYCLOPS FPS mission setup', e); toast('Mission error: ' + e.message, 'bad'); }
    S.solids.slice(S.solidMark).forEach((s) => { s.mission = true; });
    refreshPicks(); hud(); logEv('start', L('Mission started', 'Mission commencée')); hook('onStart', m);
    toast(S.touch && innerHeight > innerWidth ? L('Tip: turn your phone sideways for a bigger view.', 'Astuce : tournez le téléphone en paysage pour une vue plus grande.') : T2(m.title), 'good');
    if (!S.touch) panel(`<h2>${m.icon || '🎯'} ${esc(T2(m.title))}</h2><p>${esc(T2(m.brief || m.desc))}</p><p><b>🎯 ${esc(T2((currentObjective() || {}).t || ''))}</b></p><p class="note">${L('Click in the view to take the mouse. Esc frees it. M shows the mission sheet, H the AI instructor.', 'Cliquez dans la vue pour prendre la souris. Échap la libère. M affiche la fiche mission, H l’instructeur IA.')}</p><div class="row"><button type="button" class="go" data-close>▶ ${L('Start', 'Commencer')}</button></div>`);
  }

  /* ---------------- input ---------------- */
  const typing = (e) => e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  function onKey(e, down) {
    if (!S.ui) return;
    if (typing(e)) return;
    if (S.panel) { if (down && e.code === 'Escape') { e.preventDefault(); closePanel(); } return; }
    const c = e.code; S.keys[c] = down;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Tab', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
    if (c === 'KeyC' && !down) { altUse(false); return; }
    if (!down || e.repeat || !S.mission) return;
    if (S.capture && S.capture.key && S.capture.key(A, c)) return;
    if (c === 'KeyE') interact();
    else if (c === 'KeyG') { const it = S.hands.R || S.hands.L; if (it) putDown(it); }
    else if (c === 'KeyX') swapHands();
    else if (/^Digit[1-6]$/.test(c)) equip(Number(c.slice(5)) - 1);
    else if (c === 'KeyF') examine();
    else if (c === 'KeyR') { if (S.mission.onRecord) S.mission.onRecord(A); else recordHere(); }
    else if (c === 'KeyH') aiPanel();
    else if (c === 'KeyM') missionSheet();
    else if (c === 'Tab') { if (S.mission.instrument) S.mission.instrument(A); }
    else if (c === 'KeyC') altUse(true);
    else if (c === 'Space' && S.onGround) { S.vy = 3.4; S.onGround = false; }
  }
  function recordHere() {
    const f = S.focus;
    if (!f || f.dist > 3) { toast(L('Look at the place of the finding (closer than 3 m), then press R.', 'Regardez l’emplacement du constat (à moins de 3 m), puis appuyez sur R.'), 'bad'); return; }
    record({ pos: f.point.clone(), where: f.ref && f.ref.name ? f.ref.name : L('Surface', 'Surface'), value: S.lastReading ? S.lastReading.value : null, unit: S.lastReading ? S.lastReading.unit : '' });
  }
  function interact() {
    const f = S.focus; if (!f || !f.ref) return;
    if (f.dist > 2.6) { toast(L('Come closer.', 'Approchez-vous.')); return; }
    const r = f.ref;
    if (isItem(r)) { if (r.hand) return; pickUp(r); return; }
    if (r.act && (!r.act.when || r.act.when(A))) { sound('click'); r.act.fn(A, f); hud(); }
  }
  function use(down) {
    if (S.panel || !S.mission) return;
    if (S.capture) { if (S.capture.click) S.capture.click(A, down); return; }
    if (S.examine) return;
    const it = S.hands.R, f = S.focus;
    if (!down) { if (S.using) { const u = S.using; S.using = null; if (u.it && u.it.use) u.it.use(A, f, 'up', 0); else if (u.t && u.t.useOn) u.t.useOn(A, u.it, f, 'up', 0); } return; }
    if (it) {
      if (it.use && it.use(A, f, 'down', 0) !== false) { S.using = { it }; return; }
      if (f && f.ref && !isItem(f.ref) && f.ref.useOn && f.ref.useOn(A, it, f, 'down', 0)) { S.using = { it, t: f.ref }; return; }
    } else if (f && f.ref && !isItem(f.ref) && f.ref.act) interact();
  }
  function altUse(down) {
    if (S.panel || !S.mission) return;
    if (S.capture) { if (S.capture.alt) S.capture.alt(A, down); return; }
    const it = S.hands.L, f = S.focus;
    if (!down) { if (S.alting && it && it.alt) it.alt(A, f, 'up', 0); S.alting = null; return; }
    if (it && it.alt && it.alt(A, f, 'down', 0) !== false) S.alting = { it };
    else if (it && !it.alt) toast(L('This tool works from the right hand: press X to swap hands.', 'Cet outil s’utilise de la main droite : appuyez sur X pour changer de main.'));
  }
  function examine() {
    if (S.examine) { const it = S.examine; S.examine = null; const g = gripOf(it, it.hand); animTo(it.obj, new THREE.Vector3(...(g.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(g.r || [0, 0, 0]))), 0.25); return; }
    const it = S.hands.R || S.hands.L; if (!it) { toast(L('Hold a tool to examine it.', 'Tenez un outil pour l’examiner.')); return; }
    S.examine = it; S.exRot = [0.3, 0];
    if (it.info) toast(T2(it.info));
  }
  function bind() {
    const c = renderer.domElement; c.tabIndex = 0;
    const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    const plc = () => { S.locked = document.pointerLockElement === c; const p = S.ui && S.ui.body.querySelector('.cyfps-pause'); if (p) p.hidden = S.locked || S.panel || S.touch || !S.mission || S.dragLook; if (!S.locked) { S.keys = {}; if (S.using) use(false); } };
    const ple = () => { S.dragLook = true; };
    document.addEventListener('pointerlockchange', plc); document.addEventListener('pointerlockerror', ple);
    const mu = (e) => { if (!S.ui) return; S.drag = null; if (e.button === 0) use(false); else if (e.button === 2) altUse(false); };
    window.addEventListener('mouseup', mu);
    S.unbind = () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('mouseup', mu); document.removeEventListener('pointerlockchange', plc); document.removeEventListener('pointerlockerror', ple); };
    if (S.touch) bindTouch();
    // the canvas is reused between openings: bind its own listeners only once
    if (c.dataset.bound) return; c.dataset.bound = '1';
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost(); });
    c.addEventListener('mousedown', (e) => {
      audio(); if (S.audio && S.audio.state === 'suspended') S.audio.resume();
      if (S.panel || S.touch) return;
      if (!S.ui) return;
      if (!S.locked && !S.dragLook) { lockSoon(); S.drag = [e.clientX, e.clientY]; return; }
      if (!S.locked) S.drag = [e.clientX, e.clientY];
      if (e.button === 0) use(true); else if (e.button === 2) altUse(true);
    });
    c.addEventListener('mousemove', (e) => {
      if (!S.ui || S.panel) return;
      let dx = 0, dy = 0; const drag = S.drag;
      if (S.locked) { dx = e.movementX; dy = e.movementY; } else if (drag) { dx = e.clientX - drag[0]; dy = e.clientY - drag[1]; drag[0] = e.clientX; drag[1] = e.clientY; } else return;
      // some mice/browsers send a huge jump right after the pointer locks: ignore it
      if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return;
      look(dx, dy);
    });
    c.addEventListener('wheel', (e) => { if (S.ui && S.mission && S.mission.wheel) { e.preventDefault(); S.mission.wheel(A, Math.sign(e.deltaY)); } }, { passive: false });
  }
  // the GPU dropped the 3D context (low memory, driver reset): say so and offer a clean restart instead of a dead screen
  function lost() {
    if (!S.ui) return; cancelAnimationFrame(S.raf);
    const ov = S.ui.body.querySelector('.cyfps-ov'); ov.hidden = false; S.panel = true; if (document.pointerLockElement) document.exitPointerLock();
    ov.innerHTML = `<div class="cyfps-card"><h2>⚠ ${L('The 3D graphics stopped', 'Le graphisme 3D s’est arrêté')}</h2><p>${L('The device ran out of graphics memory. Restart the simulator; on a phone, close the other apps first.', 'L’appareil a manqué de mémoire graphique. Relancez le simulateur ; sur téléphone, fermez d’abord les autres applications.')}</p><div class="row"><button type="button" class="go" data-restart>🔄 ${L('Restart the simulator', 'Relancer le simulateur')}</button></div></div>`;
    ov.querySelector('[data-restart]').addEventListener('click', () => { const m = S.mission && S.mission.id; S.ui.close(); try { renderer.dispose(); } catch (e) { /* gone */ } renderer = null; setTimeout(() => open(m), 300); });
  }
  function look(dx, dy) {
    if (S.capture && S.capture.move) { S.capture.move(A, dx, dy); return; }
    if (S.examine) { S.exRot[0] += dy * 0.01; S.exRot[1] += dx * 0.01; return; }
    const k = 0.0024 * (S.optSens || 1); S.yaw -= dx * k; S.pitch = clamp(S.pitch - dy * k * (S.optInvert ? -1 : 1), -1.45, 1.45);
  }
  function bindTouch() {
    const t = S.ui.body.querySelector('.cyfps-touch'); t.hidden = false; S.ui.body.classList.add('cyfps-touch-on');
    t.innerHTML = `<div class="cyfps-joy"><i></i></div><div class="cyfps-tb"><button type="button" data-t="E"><span>E</span></button><button type="button" class="use" data-t="USE"><span>${L('USE', 'UTIL.')}</span></button><button type="button" data-t="ALT"><span>${L('Left hand', 'Main G.')}</span></button><button type="button" data-t="G"><span>${L('Put down', 'Poser')}</span></button><button type="button" data-t="R" aria-label="${L('Record a finding', 'Enregistrer un constat')}">${ic('note', 20)}</button><button type="button" data-t="H" aria-label="${L('AI help', 'Aide IA')}">${ic('ai', 20)}</button><button type="button" data-t="X" aria-label="${L('Swap hands', 'Changer de main')}"><span>⇄</span></button><button type="button" data-t="F" aria-label="${L('Examine', 'Examiner')}"><span>${L('Look at', 'Examiner')}</span></button><button type="button" data-t="M" aria-label="${L('Mission sheet', 'Fiche mission')}">${ic('menu', 20)}</button></div>`;
    const joy = t.querySelector('.cyfps-joy'), knob = joy.querySelector('i'); let jid = null, c0 = null;
    joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); const r = joy.getBoundingClientRect(); c0 = [r.left + r.width / 2, r.top + r.height / 2]; });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId !== jid) return; let dx = (e.clientX - c0[0]) / 50, dy = (e.clientY - c0[1]) / 50; const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n; } S.joy = [dx, -dy]; knob.style.transform = `translate(${dx * 35}px,${dy * 35}px)`; });
    const jend = () => { jid = null; S.joy = [0, 0]; knob.style.transform = ''; };
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
    t.querySelectorAll('[data-t]').forEach((b) => {
      const k = b.dataset.t;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); if (S.audio && S.audio.state === 'suspended') S.audio.resume(); if (k === 'USE') use(true); else if (k === 'ALT') altUse(true); else onKey({ code: 'Key' + k, target: b, preventDefault() {}, repeat: false }, true); });
      const up = () => { if (k === 'USE') use(false); else if (k === 'ALT') altUse(false); else onKey({ code: 'Key' + k, target: b, preventDefault() {} }, false); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    const c = renderer.domElement; const pts = new Map();
    if (c.dataset.tbound) return; c.dataset.tbound = '1';
    c.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; pts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId) || S.panel) return; const [x, y] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); look((e.clientX - x) * 1.6, (e.clientY - y) * 1.6); });
    const pend = (e) => pts.delete(e.pointerId); c.addEventListener('pointerup', pend); c.addEventListener('pointercancel', pend);
  }

  /* ---------------- frame ---------------- */
  const tmpV = () => new THREE.Vector3();
  function frame(now) {
    S.raf = requestAnimationFrame(frame);
    const avg = WD && WD.frame(now); if (avg && avg > 45 && GFX && GFX.G.level !== 'low' && S.mission && !S.panel && Date.now() - (S.t0 || Date.now()) > 5000 && !userQuality()) setQuality(GFX.G.level === 'high' ? 'medium' : 'low', true);
    step(now);
  }
  function step(now) {
    if (!S.ui) return;
    if (now < (S.last || 0)) return; // a test tick already went past this frame
    const dt = Math.min(0.05, (now - (S.last || now)) / 1000); S.last = now;
    if (!S.panel && S.mission && !S.capture) {
      const k = S.keys; let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + S.joy[1], r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + S.joy[0];
      const n = Math.hypot(f, r); if (n > 1) { f /= n; r /= n; }
      const sp = (k.ShiftLeft || k.ShiftRight) ? 3.0 : 1.4;
      const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw), rx = Math.cos(S.yaw), rz = -Math.sin(S.yaw);
      const dx = (fx * f + rx * r) * sp * dt, dz = (fz * f + rz * r) * sp * dt;
      if (dx || dz) { const x0 = S.p.x, z0 = S.p.z; move(dx, dz); const d = Math.hypot(S.p.x - x0, S.p.z - z0); S.walked += d; S.bob += d * 7; if (S.walked > 0.7) { S.walked = 0; if (S.onGround) sound('step'); } }
    }
    // gravity and step-up
    const g = groundAt(S.p.x, S.p.z, S.p.y);
    S.vy -= 9.81 * dt; S.p.y += S.vy * dt;
    if (S.p.y <= g) { S.p.y = g; S.vy = 0; S.onGround = true; } else S.onGround = false;
    const cam = S.camera; const bob = Math.sin(S.bob) * 0.025;
    cam.position.set(S.p.x, S.p.y + EYE + bob, S.p.z); cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
    if (S.spectate) { const t = now / 1000 * 0.05; cam.position.set(Math.sin(t) * 22, 9, Math.cos(t) * 22); cam.lookAt(0, 1.5, 0); }
    cam.updateMatrixWorld();
    S.rig.position.copy(cam.position); S.rig.quaternion.copy(cam.quaternion);
    // hands: idle sway, walking bob, reach when using
    const sw = Math.sin(now / 900) * 0.004;
    for (const [h, hand] of [['R', S.handR], ['L', S.handL]]) {
      const it = S.hands[h]; const base = (it && h === 'L' && it.holdL) || HAND_POS[h];
      // while a tool is on the part (probe, yoke) the right hand stays on it, in the world
      if (h === 'R' && S.capture && S.capture.handAt) {
        S.rig.updateMatrixWorld(true); const lp = S.rig.worldToLocal(S.capture.handAt().clone()); lp.y += 0.03; lp.z += 0.05; lp.x += 0.01;
        hand.position.lerp(lp, 0.5); hand.rotation.set(0.45, 0.45, 0); hand.visible = true;
        hand.userData.fingers.forEach((fg) => curl(fg, -1.0)); continue;
      }
      hand.rotation.set(0, 0, 0);
      let x = base[0], y = base[1] + sw + Math.abs(bob) * 0.4, z = base[2];
      if (S.examine && S.examine === it) { x = 0; y = -0.12; z = -0.36; }
      else if ((h === 'R' && S.using) || (h === 'L' && S.alting)) { z -= 0.06; y += 0.03; }
      hand.position.lerp(tmpV().set(x, y, z), 0.25);
      hand.visible = !S.spectate && !(S.capture && S.capture.hideHand === h);
      const grip = !!it; hand.userData.fingers.forEach((fg) => curl(fg, grip ? -1.15 : -0.3));
    }
    if (S.examine) { const o = S.examine.obj; o.rotation.set(S.exRot[0], S.exRot[1], 0); }
    // animations
    S.anims = S.anims.filter((a) => { a.t += dt; const k = clamp(a.t / a.dur, 0, 1), e = k * k * (3 - 2 * k); a.obj.position.lerpVectors(a.p0, a.p1, e); a.obj.quaternion.slerpQuaternions(a.q0, a.q1, e); if (k >= 1) { if (a.done) a.done(); return false; } return true; });
    // held tools in use
    if (S.using && S.using.it && S.using.it.hold && S.hands.R === S.using.it) { if (S.using.t) S.using.t.useOn(A, S.using.it, S.focus, 'hold', dt); else S.using.it.use(A, S.focus, 'hold', dt); }
    if (S.alting && S.alting.it.hold && S.hands.L === S.alting.it) S.alting.it.alt(A, S.focus, 'hold', dt);
    // timers
    let tick = false;
    for (const [id, t] of S.timers) { if (t.left > 0) { const b = Math.ceil(t.left); t.left -= dt; if (Math.ceil(t.left) !== b) tick = true; if (t.left <= 0 && !t.fired) { t.fired = true; tick = true; S.timers.delete(id); if (t.onEnd) t.onEnd(A); sound('beep'); } } }
    if (tick) hud();
    for (const fn of S.frames) fn(A, dt, now);
    S.shT += dt; if (S.shT > 0.35) { S.shT = 0; renderer.shadowMap.needsUpdate = true; }
    S.cmpT = (S.cmpT || 0) + dt; if (S.cmpT > 0.05) { S.cmpT = 0; drawCompass(); }
    S.mapT += dt; if (S.mapT > 0.15) { S.mapT = 0; drawMap(); if (S.aiMsg && performance.now() > S.aiMsg.until) { S.aiMsg = null; aiCard(); } }
    updateFocus(); prompt();
    S.patchT = (S.patchT || 0) + dt; if (GFX && S.patchT > 1) { S.patchT = 0; GFX.patchTree(S.scene); GFX.patchTree(S.hscene); }
    for (const fn of S.wframes) fn(A, dt, now);
    if (S.mission) { S.pathT += dt; if (S.pathT > 0.5) { S.pathT = 0; S.path.push([Math.round(S.p.x * 10) / 10, Math.round(S.p.z * 10) / 10]); if (S.path.length > 4000) S.path.shift(); } }
    renderNow(dt);
  }
  function renderNow(dt) {
    const cam = S.camera;
    if (GFX && GFX.G.q.post) { if (!POST) POST = GFX.createPost(THREE, renderer); POST.render(S.scene, S.hscene, cam, GFX.G.q, dt); }
    else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(S.scene, cam); renderer.clearDepth(); renderer.render(S.hscene, cam); }
  }
  // Graphics quality: pixel density, shadow resolution and softness, post-processing, surface detail.
  let POST = null; const WD = GFX ? GFX.watchdog() : null;
  function applyQuality() {
    if (!renderer) return; const q = GFX ? GFX.G.q : { pr: S.touch ? 1 : 1.25, post: false, shadow: S.touch ? 1024 : 2048, soft: !S.touch };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
    renderer.shadowMap.type = q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const sun = S.W && S.W.sun; if (sun && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    if (!q.post && POST) POST.dispose();
    [S.scene, S.hscene].forEach((r) => r && r.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); }));
    renderer.shadowMap.needsUpdate = true; if (WD) WD.reset(); if (S.camera) fit();
  }
  function setQuality(level, auto) {
    if (!GFX || !GFX.PRESETS[level]) return; GFX.setLevel(level, true); if (!auto) { try { localStorage.setItem('cyfps-quality-user', '1'); } catch (e) { /* private mode */ } } applyQuality();
    toast(auto ? L('Graphics lowered to keep the game smooth: ', 'Graphismes réduits pour garder le jeu fluide : ') + qName(level) : L('Graphics: ', 'Graphismes : ') + qName(level));
  }
  const userQuality = () => { try { return localStorage.getItem('cyfps-quality-user') === '1'; } catch (e) { return false; } };
  const qName = (v) => ({ low: L('Low', 'Bas'), medium: L('Medium', 'Moyen'), high: L('High', 'Élevé') }[v] || v);
  function fit() {
    if (!renderer || !S.ui) return; const v = S.ui.body.querySelector('.cyfps-v'); const w = v.clientWidth, h = v.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); S.camera.aspect = w / h; S.camera.updateProjectionMatrix();
  }

  /* ---------------- open / close ---------------- */
  async function open(missionId) {
    style(); if (!window.CYLAB) return;
    if (S.ui) return;
    reset();
    S.ui = window.CYLAB.shell({ cls: 'cyfps', title: '🎮 ' + L('First-person inspector simulator', 'Simulateur d’inspecteur à la première personne'), sub: L('Walk, take the tools, inspect and report · CND, APVG, APL, APE · training simulation', 'Marchez, prenez les outils, inspectez et rapportez · CND, APVG, APL, APE · simulation de formation'), actions: `<button type="button" data-fps="menu">☰ ${L('Missions', 'Missions')}</button>` });
    const dlg = S.ui.dlg; dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (S.panel && S.mission) closePanel(); });
    // close runs at once and only once; a late close event of an old window must not end a newer session
    const myUi = S.ui; const rawClose = myUi.close; myUi.close = () => { rawClose(); if (S.ui === myUi) close(); }; dlg.addEventListener('close', () => { if (S.ui === myUi) close(); });
    // a click on the window edge must not close the game; ✕ asks first during a mission
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { e.stopImmediatePropagation(); return; }
      if (e.target.closest('[data-lab-close]') && S.mission && !S.quitOk) {
        e.stopImmediatePropagation();
        panel(`<h2>${L('Quit the simulator?', 'Quitter le simulateur ?')}</h2><p>${L('The mission in progress will be lost.', 'La mission en cours sera perdue.')}</p><div class="row"><button type="button" data-quit>✕ ${L('Quit', 'Quitter')}</button><button type="button" class="go" data-close>▶ ${L('Continue the mission', 'Continuer la mission')}</button></div>`, (card) => card.querySelector('[data-quit]').addEventListener('click', () => { S.quitOk = true; S.ui.close(); }));
      }
    }, true);
    dlg.querySelector('[data-fps="menu"]').addEventListener('click', () => { if (S.ui) menu(); });
    S.ui.body.innerHTML = `<div class="cyfps-v"><div class="cyfps-hud"><div class="glass cyfps-brand"><svg viewBox="0 0 46 28" aria-hidden="true"><path d="M2 14 Q23 -6 44 14 Q23 34 2 14Z" fill="none" stroke="#fff" stroke-width="3"/><circle cx="23" cy="14" r="8" fill="#1f6fe0"/><circle cx="23" cy="14" r="3.5" fill="#06101f"/><circle cx="25.5" cy="11.5" r="1.6" fill="#fff"/></svg><div><b>CYCLOPS</b><small>AQCS – Algerian Quality Consulting &amp; Service</small></div></div>
<div class="glass cyfps-cmp" hidden><canvas width="560" height="44"></canvas></div><div class="glass cyfps-tl" hidden></div><div class="glass cyfps-prog" hidden></div><div class="box cyfps-tr"></div><div class="glass cyfps-aic" hidden></div><div class="glass cyfps-mapw" hidden><canvas width="300" height="300"></canvas></div><div class="glass cyfps-belt" hidden></div>
<div class="glass cyfps-keys" hidden><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>${L('Move', 'Marcher')}</span><span><kbd>${ic('mouse', 11)}</kbd></span><span>${L('Look', 'Regarder')}</span><span><kbd>E</kbd></span><span>${L('Interact', 'Interagir')}</span><span><kbd>${ic('mouse', 11)} L</kbd></span><span>${L('Use tool', 'Utiliser')}</span><span><kbd>1</kbd>–<kbd>6</kbd></span><span>${L('Tool belt', 'Ceinture')}</span><span><kbd>Shift</kbd></span><span>${L('Run', 'Courir')}</span><span><kbd>H</kbd></span><span>${L('AI', 'IA')}</span><span><kbd>Esc</kbd></span><span>${L('Free mouse', 'Libérer la souris')}</span></div><div class="cyfps-x" hidden></div><div class="box cyfps-pr" hidden></div><div class="box cyfps-bl" hidden></div><div class="box cyfps-toast" style="opacity:0" role="status" aria-live="polite"></div><div class="box cyfps-scr" hidden></div><div class="cyfps-pause" hidden>${ic('mouse', 18)} ${L('Click in the view to continue', 'Cliquez dans la vue pour continuer')}</div>
<div class="cyfps-btns"><button type="button" data-b="M" title="${L('Mission sheet (M)', 'Fiche mission (M)')}">${ic('menu')} ${L('Mission', 'Mission')}</button><button type="button" data-b="H" title="${L('AI help (H)', 'Aide IA (H)')}">${ic('ai')} ${L('AI', 'IA')}</button><button type="button" data-b="R" title="${L('Record a finding (R)', 'Enregistrer un constat (R)')}">${ic('note')}</button><button type="button" data-b="T" title="${L('Instrument settings (Tab)', 'Réglages de l’appareil (Tab)')}">${ic('gear')}</button><button type="button" data-b="Q" title="${L('Graphics quality', 'Qualité graphique')}">${ic('screen')}</button><button type="button" data-b="F" title="${L('Finish and report', 'Terminer et rapporter')}">${ic('flag')}</button></div></div><div class="cyfps-touch" hidden></div><div class="cyfps-ov" hidden></div></div>`;
    S.ui.body.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { if (!S.mission) return; const k = b.dataset.b; if (k === 'M') missionSheet(); else if (k === 'H') aiPanel(); else if (k === 'R') (S.mission.onRecord ? S.mission.onRecord(A) : recordHere()); else if (k === 'T') (S.mission.instrument ? S.mission.instrument(A) : toast(L('No instrument settings in this mission.', 'Pas de réglages d’appareil dans cette mission.'))); else if (k === 'F') finishMission(); else if (k === 'Q') qualityPanel(); }));
    await loadThree();
    const fail = (msg) => { S.ui.body.querySelector('.cyfps-ov').hidden = false; S.ui.body.querySelector('.cyfps-ov').innerHTML = `<div class="cyfps-card"><h2>${L('3D is not available on this device', 'La 3D n’est pas disponible sur cet appareil')}</h2><p>${esc(msg || L('WebGL could not start. Try Chrome or Edge.', 'WebGL n’a pas pu démarrer. Essayez Chrome ou Edge.'))}</p></div>`; };
    if (failed || !THREE) return fail();
    try {
      if (!renderer) { renderer = new THREE.WebGLRenderer({ antialias: !S.touch, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = S.touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.autoClear = false; }
      // the plant is static: its shadows are redrawn a few times per second, not every frame
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
      if (GFX) GFX.setLevel(GFX.initial(S.touch)); applyQuality();
    } catch (e) { failed = true; renderer = null; return fail(); }
    ray.rc = new THREE.Raycaster(); ray.v = new THREE.Vector2(0, 0);
    const v = S.ui.body.querySelector('.cyfps-v'); v.prepend(renderer.domElement);
    S.scene = new THREE.Scene();
    // sky (equirectangular gradient with sun and clouds) used as background and as reflection environment
    const sky = GFX ? canvasTex(GFX.skyDraw, 2048, 1024) : canvasTex((g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a62ad'); gr.addColorStop(0.3, '#5f9bd6'); gr.addColorStop(0.47, '#cfe0ee'); gr.addColorStop(0.5, '#e9efe9'); gr.addColorStop(0.53, '#a9a395'); gr.addColorStop(1, '#5f5a4e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const sx = w * 0.62, sy = h * 0.2; const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 120); sg.addColorStop(0, 'rgba(255,252,235,1)'); sg.addColorStop(0.15, 'rgba(255,240,200,.9)'); sg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, h * 0.5);
      for (let i = 0; i < 40; i++) { const x = (i * 97) % w, y = h * (0.12 + ((i * 37) % 30) / 100), r = 18 + (i * 13) % 40; const cg = g.createRadialGradient(x, y, 1, x, y, r); cg.addColorStop(0, 'rgba(255,255,255,.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = cg; g.beginPath(); g.ellipse(x, y, r * 2.2, r * 0.6, 0, 0, Math.PI * 2); g.fill(); }
    }, 1024, 512);
    sky.mapping = THREE.EquirectangularReflectionMapping; S.scene.background = sky;
    try { const pm = new THREE.PMREMGenerator(renderer); S.envRT = pm.fromEquirectangular(sky); S.env = S.envRT.texture; pm.dispose(); S.scene.environment = S.env; S.scene.environmentIntensity = 0.55; } catch (e) { /* no reflections */ }
    S.scene.fog = new THREE.Fog(0xcfdbe6, 70, 300);
    S.camera = new THREE.PerspectiveCamera(68, 1, 0.05, 160);
    S.hscene = new THREE.Scene(); S.rig = new THREE.Group(); S.hscene.add(S.rig); if (S.env) { S.hscene.environment = S.env; S.hscene.environmentIntensity = 0.6; }
    S.hscene.add(new THREE.HemisphereLight(0xdfe8f5, 0x404650, 1.3)); const hl = new THREE.DirectionalLight(0xffffff, 1.4); hl.position.set(0.5, 1, 0.6); S.hscene.add(hl);
    S.handR = makeHand('R'); S.handL = makeHand('L'); S.rig.add(S.handR, S.handL); S.handR.position.set(...HAND_POS.R); S.handL.position.set(...HAND_POS.L);
    S.p = new THREE.Vector3(0, 0, 0);
    try { S.listener = new THREE.AudioListener(); S.camera.add(S.listener); S.audio = S.listener.context; } catch (e) { S.listener = null; }
    S.scene.add(S.camera);
    try { WORLDS.forEach((w) => w(A)); } catch (e) { console.error('CYCLOPS FPS world', e); }
    S.ro = new ResizeObserver(fit); S.ro.observe(v); fit();
    bind(); hook('onOpen');
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(frame);
    fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) S.user = j.name || j.user || ''; }).catch(() => {});
    if (missionId && MISSIONS.some((m) => m.id === missionId)) brief(missionId); else menu();
  }
  function close() {
    hook('onClose'); endMission();
    cancelAnimationFrame(S.raf); if (S.ro) S.ro.disconnect(); if (S.unbind) S.unbind();
    if (document.pointerLockElement) document.exitPointerLock();
    if (renderer && renderer.domElement.parentNode) renderer.domElement.remove();
    // free everything the GPU holds for this opening (the world is rebuilt next time)
    try {
      if (S.scene) disposeObj(S.scene); if (S.hscene) disposeObj(S.hscene);
      if (S.scene && S.scene.background && S.scene.background.dispose) S.scene.background.dispose();
      if (S.envRT) S.envRT.dispose(); else if (S.env) S.env.dispose(); S.envRT = null; if (S.iconRT) S.iconRT.dispose(); S.iconRT = null; if (POST) POST.dispose();
      if (S.listener) { try { const ac = S.listener.context; if (ac && ac.state === 'running') ac.suspend().catch(() => {}); } catch (e) { /* closed */ } } // the audio context is shared by three.js: pause it, never close it
      if (renderer) { renderer.renderLists.dispose(); renderer.info.reset(); }
    } catch (e) { console.warn('CYCLOPS FPS cleanup', e); }
    S.scene = S.hscene = null; S.ui = null;
  }

  /* ---------------- shared tools: flashlight, UV lamp, measuring instruments ---------------- */
  function lights() {
    if (S.flash) return;
    S.flash = new THREE.SpotLight(0xfff4e0, 30, 10, 0.38, 0.45, 1.3); S.flash.position.set(0.15, -0.2, 0); S.flash.target.position.set(0, -0.3, -3); S.camera.add(S.flash, S.flash.target); S.flash.visible = false;
    S.uv = new THREE.SpotLight(0x8a4dff, 18, 6, 0.4, 0.5, 1.3); S.uv.position.set(0.15, -0.2, 0); S.uv.target.position.set(0, -0.3, -3); S.camera.add(S.uv, S.uv.target); S.uv.visible = false;
  }
  function lampItem(def, kind) {
    const g = group(); const body = cyl(0.022, 0.026, 0.2, kind === 'uv' ? 'black' : 'yellow', 0, 0, 0, g); body.rotation.x = Math.PI / 2;
    const lens = cyl(0.03, 0.03, 0.02, mat(kind === 'uv' ? 'uvlens' : 'lens', { color: kind === 'uv' ? 0x5b2bd1 : 0xfffbe0, emissive: kind === 'uv' ? 0x2a0a66 : 0x333322 }), 0, 0, -0.105, g); lens.rotation.x = Math.PI / 2;
    const it = item(Object.assign({ name: kind === 'uv' ? ['UV-A lamp', 'Lampe UV-A'] : ['Inspection flashlight', 'Lampe d’inspection'], obj: g, grip: { p: [0, 0, -0.04], r: [0, 0, 0] }, kind,
      info: kind === 'uv' ? ['UV-A lamp for fluorescent penetrant / particles: use it in the dark booth after dark adaptation.', 'Lampe UV-A pour ressuage / magnétoscopie fluorescents : à utiliser dans la cabine sombre après adaptation à l’obscurité.'] : ['White-light flashlight: raises the light on the surface and shows relief at a low angle.', 'Lampe blanche : augmente l’éclairement de la surface et montre le relief en lumière rasante.'],
      usePrompt: () => (it.on ? L('switch off', 'éteindre') : L('switch on', 'allumer')),
      use: (A2, f, phase) => { if (phase !== 'down') return; it.on = !it.on; sound('click'); lamps(); },
      onDrop: () => { it.on = false; lamps(); }, onPick: () => lamps() }, def));
    it.on = false; return it;
  }
  function lamps() {
    lights(); let f = false, u = false;
    for (const h of ['R', 'L']) { const it = S.hands[h]; if (it && it.on && it.kind === 'flash') f = true; if (it && it.on && it.kind === 'uv') u = true; }
    S.flash.visible = f; S.uv.visible = u; S.flashOn = f; S.uvOn = u;
  }
  const rcv = () => { if (!S.rc) { S.rc = document.createElement('canvas'); S.rc.width = 480; S.rc.height = 200; } return S.rc; };
  // Instrument LCD: header with the instrument name and battery, big reading with its unit, status line.
  function lcd(g, W, H, title, big, small) {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0f1d29'); bg.addColorStop(1, '#070f16'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#173a57'; g.fillRect(0, 0, W, H * 0.2); g.fillStyle = '#2f7fd0'; g.fillRect(0, H * 0.2 - 2, W, 2);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#e3f1ff'; g.font = '600 ' + Math.round(H * 0.11) + 'px system-ui, Segoe UI, sans-serif'; g.fillText(String(title || '').toUpperCase().slice(0, 26), W * 0.04, H * 0.1);
    const bx = W * 0.85, by = H * 0.055, bw = W * 0.09, bh = H * 0.09; g.strokeStyle = '#e3f1ff'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh); g.fillStyle = '#e3f1ff'; g.fillRect(bx + bw, by + bh * 0.3, 3, bh * 0.4); g.fillStyle = '#46d27a'; g.fillRect(bx + 3, by + 3, (bw - 6) * 0.78, bh - 6);
    const s = String(big == null ? '' : big).trim(); const mm = s.match(/^(\S+)\s+(.+)$/); const val = mm ? mm[1] : s, unit = mm ? mm[2] : '';
    g.textBaseline = 'alphabetic'; g.textAlign = 'right'; g.fillStyle = 'rgba(125,255,176,.07)'; g.font = '700 ' + Math.round(H * 0.38) + 'px Consolas, Courier New, monospace'; g.fillText('8'.repeat(Math.min(7, Math.max(4, val.length))), W * 0.74, H * 0.66);
    g.fillStyle = '#7dffb0'; g.shadowColor = 'rgba(125,255,176,.55)'; g.shadowBlur = H * 0.05; g.fillText(val, W * 0.74, H * 0.66); g.shadowBlur = 0;
    g.textAlign = 'left'; g.fillStyle = '#a9cbe6'; g.font = '600 ' + Math.round(H * 0.13) + 'px system-ui, sans-serif'; g.fillText(unit.slice(0, 8), W * 0.765, H * 0.66);
    g.fillStyle = 'rgba(169,203,230,.18)'; g.fillRect(W * 0.04, H * 0.77, W * 0.92, 1);
    g.fillStyle = '#a9cbe6'; g.font = Math.round(H * 0.095) + 'px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(String(small || '').slice(0, 44), W * 0.04, H * 0.885);
    g.fillStyle = s && s !== '---' ? '#46d27a' : '#5b6b7a'; g.beginPath(); g.arc(W * 0.95, H * 0.885, H * 0.03, 0, Math.PI * 2); g.fill();
  }
  function showReading(big, small, caption) {
    [S.hands.R, S.hands.L].forEach((h) => { if (h && h.screenDraw) h.screenDraw(big, small); });
    const c = rcv(), g = c.getContext('2d');
    lcd(g, 480, 200, caption || L('Reading', 'Mesure'), big, small);
    if (!S.capture) { showScreen(null); showScreen(c, caption); clearTimeout(S.rcT); S.rcT = setTimeout(() => { if (S.screen === c) showScreen(null); }, 5000); }
  }
  // A measuring instrument: left click on a target that knows how to answer this kind of measurement.
  // target.measure = { kind: (A, focus) => ({ v, unit, text }) | null }
  // the instrument's own display: a canvas on its screen mesh, showing the last reading
  function meterScreen(obj, title) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 192; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const draw = (big, small) => { lcd(c.getContext('2d'), 384, 192, title, big, small); t.needsUpdate = true; };
    let found = false; obj.traverse((m) => { if (!found && m.isMesh && m.material === mat('screen')) { found = true; m.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); } });
    draw('---', ''); return found ? draw : () => {};
  }
  function meter(def) {
    const it = item(Object.assign({ grip: { p: [-0.03, 0.04, -0.03], r: [1.05, -0.4, 0] }, gripL: { p: [0.06, 0.05, -0.02], r: [1.1, 0.5, 0] }, holdL: [-0.21, -0.24, -0.38] }, def, {
      usePrompt: (A2, f) => (f && f.ref && f.ref.measure && f.ref.measure[def.kind] ? L('measure here', 'mesurer ici') : null),
      use: (A2, f, phase) => {
        if (phase !== 'down') return;
        if (def.custom && def.custom(A2, f) !== undefined) return;
        const fn = f && f.ref && f.ref.measure && f.ref.measure[def.kind];
        if (!fn || f.dist > 2.2) { toast(L('No reading here: aim at the right place, closer.', 'Pas de mesure ici : visez le bon endroit, plus près.')); return; }
        const r = fn(A2, f); if (!r) return;
        S.lastReading = { value: r.v, unit: r.unit };
        // like a real digital instrument: the value settles for ~0.5 s (last digits flicker), then locks with a beep and HOLD
        const fin = () => { sound('beep'); showReading(`${r.v} ${r.unit}`, (r.text || '') + ' · HOLD', T2(def.name)); it.screenDraw(`${r.v} ${r.unit}`, (r.text || '') + ' · HOLD'); };
        const num = parseFloat(String(r.v).replace(',', '.')); clearInterval(it.settleT);
        if (Number.isFinite(num) && S.ui) {
          const dec = (String(r.v).split('.')[1] || '').length; let k = 0; sound('click');
          it.settleT = setInterval(() => { k++; if (!S.ui) { clearInterval(it.settleT); return; } const sp = (1 - k / 8) * Math.max(Math.abs(num) * 0.03, Math.pow(10, -dec) * 5); it.screenDraw(`${(num + sp * (Math.random() * 2 - 1)).toFixed(dec)} ${r.unit}`, L('measuring…', 'mesure…')); if (k >= 8) { clearInterval(it.settleT); fin(); } }, 65);
        } else fin();
        if (S.mission && S.mission.onMeasure) S.mission.onMeasure(A2, def.kind, f.ref, r, f);
      }
    }));
    it.screenDraw = meterScreen(it.obj, T2(def.name));
    const sr = showReading; it.show = (big, small) => { it.screenDraw(big, small); void sr; };
    return it;
  }

  /* ---------------- API for the world and the missions ---------------- */
  const A = {
    get THREE() { return THREE; }, get scene() { return S.scene; }, get camera() { return S.camera; }, get player() { return { x: S.p.x, y: S.p.y, z: S.p.z, yaw: S.yaw, pitch: S.pitch }; },
    get focus() { return S.focus; }, get hands() { return S.hands; }, get W() { return S.W; }, get opts() { return S.opts || {}; }, get findings() { return S.findings; }, get touch() { return S.touch; },
    L, T2, esc, clamp, mat, mesh, box, cyl, sph, group, canvasTex, label, decal, solid, solidBox, item, target, refreshPicks,
    add: (o) => { o.userData.mission = true; S.scene.add(o); return o; },
    remove: (o) => { if (o && o.parent) { o.parent.remove(o); o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); } },
    surface: (o) => { o.traverse((c) => { if (c.isMesh) S.surfaces.push(c); }); return o; },
    // put a held item's object back into its hand (after it was used in the world, e.g. a probe on a part)
    toHand: (it) => { if (it.hand === 'R' || it.hand === 'L') gripTo(it, it.hand, 0.25); },
    look: (yaw, pitch, k = 0.08) => { let d = yaw - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += clamp(d, -k, k); S.pitch += clamp(pitch - S.pitch, -k * 0.7, k * 0.7); },
    holding: (id) => (S.hands.R && S.hands.R.id === id) || (S.hands.L && S.hands.L.id === id),
    heldIn: (h) => S.hands[h], item: item, itemById: (id) => S.items.get(id), put: (it, pos, rotY, tgt) => putDown(it, { pos, rotY, target: tgt }), pickUp,
    done, isDone: (id) => S.done.has(id), safe, isSafe: (id) => S.safe.has(id), check, mistake, timer, timerLeft, clearTimer: (id) => { S.timers.delete(id); hud(); },
    toast, sound, hum, panel, closePanel, doc, record, finish: finishMission, hud, screen: showScreen, setGloves, gloves: () => S.gloves,
    capture: (c) => { S.capture = c || null; S.lastPrompt = ''; }, frame: (fn) => S.frames.push(fn), reading: (value, unit) => { S.lastReading = { value, unit }; },
    restore: (fn) => (S.restore = S.restore || []).push(fn), world: (k, v) => (v === undefined ? S.W[k] : (S.W[k] = v)), lockSoon,
    objective: () => currentObjective(), t0: () => S.t0,
    flashlight: (def) => lampItem(Object.assign({ id: 'flash' }, def), 'flash'), uvLamp: (def) => lampItem(Object.assign({ id: 'uvlamp' }, def), 'uv'),
    flashOn: () => !!S.flashOn, uvOn: () => !!S.uvOn, meter, showReading,
    worldFrame: (fn) => S.wframes.push(fn), snap, logEv, level: () => (S.opts && S.opts.level) || 'guided', player3: () => S.p, mapCanvas: () => S.ui && S.ui.body.querySelector('.cyfps-mapw canvas'), setQuality: (v) => setQuality(v), qualityLevel: () => (GFX ? GFX.G.level : 'low'),
    quality: () => (GFX ? GFX.G.q : { shadow: S.touch ? 1024 : 2048, post: false }), gfx: GFX,
    exposure: (v) => { if (renderer) renderer.toneMappingExposure = v; }, fov: (v) => { S.camera.fov = v; S.camera.updateProjectionMatrix(); }
  };

  window.CYFPS = {
    open, mission: (def) => { MISSIONS.push(def); }, world: (fn) => { WORLDS.push(fn); }, list: () => MISSIONS.map((m) => ({ id: m.id, group: m.group, dept: m.dept })),
    // test hooks (used by the automated browser checks)
    _: { S, A, snap, logEv, renderNow: (dt) => renderNow(dt), get renderer() { return renderer; }, startMission, info: () => renderer && { mem: { ...renderer.info.memory }, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, prog: renderer.info.programs ? renderer.info.programs.length : 0 }, tick: (n = 1, dt = 33) => { for (let i = 0; i < n; i++) { S.tickT = (S.tickT || performance.now()) + dt; step(Math.max(S.tickT, (S.last || 0) + dt)); } }, finishMission, interact, use, altUse, pickUp, putDown, onKey, look, results, assess, menu, get THREE() { return THREE; } }
  };
  if (window.CYLAB) window.CYLAB.register({ icon: '🎮', available: () => true, open: () => open(), title: () => L('First-person inspector simulator', 'Simulateur d’inspecteur à la première personne'), desc: () => L('Walk into a 3D facility and inspect with your hands: UT, PT, MT, VT, RT, pressure equipment, lifting equipment and electrical missions, with report and score.', 'Entrez dans une installation 3D et inspectez avec vos mains : missions UT, PT, MT, VT, RT, équipements sous pression, levage et électricité, avec rapport et score.') });
}());
