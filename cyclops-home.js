/* CYCLOPS home page: the complete video guide (cyclops-guide.js) shown first, a menu grid of every feature
   under it, and a slide-out ☰ menu available from every page.
   - The older header buttons (Academy, Lab, ASME/API teacher, Field inspections, Quiz) stay in the page for the
     modules that click them, but are hidden: everything is reached from the menu.
   window.CYHOME = { show(), procedures(method, selector?), menu() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ======================= navigation ======================= */
  const MAIN = ['photo-dropzone', 'photo-result', 'ptab', 'prd', 'quiz-view', 'tools-view'];
  let home = null;
  function show() {
    if (!home) return;
    MAIN.forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = true; });
    home.hidden = false; window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    const dash = home.querySelector('.cyhm-dash'); if (dash) dash.innerHTML = dashHtml(); // fresh stats and recent items
    document.body.classList.add('cy-on-home'); video.visible(true); drawDock();
  }
  function leave() { if (home && !home.hidden) { home.hidden = true; document.body.classList.remove('cy-on-home'); video.visible(false); drawDock(); } }
  // open the procedures page of a method (and optionally scroll to a simulator block on it)
  function procedures(method, selector, mode) {
    leave(); closeMenu();
    ['quiz-view', 'tools-view', 'photo-result'].forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = true; });
    ['photo-dropzone', 'ptab', 'prd'].forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = false; });
    const b = [...document.querySelectorAll('#ptab button')].find((x) => x.dataset.pm === method); if (b) b.click();
    setTimeout(() => {
      const target = selector && document.querySelector(selector);
      if (target && mode) { const m = target.querySelector('[data-mode="' + mode + '"]'); if (m) m.click(); }
      (target || document.getElementById('ptab')).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }, 450);
  }
  const academy = (tab) => () => { closeMenu(); if (window.CYACADEMY) window.CYACADEMY.open(tab); };
  const ACTIONS = {
    academy: academy('path'), basics: academy('basics'), cnd: academy('cnd'), chal: academy('chal'), scen: academy('scen'), coach: academy('coach'), lab3d: academy('lab'), dict: academy('dict'), progress: academy('progress'),
    pro: () => { closeMenu(); if (window.CYPRO) window.CYPRO.open(); },
    teacher: () => { closeMenu(); if (window.CYSTUDY) window.CYSTUDY.open(); },
    quiz: () => { leave(); closeMenu(); const q = document.getElementById('quiz-open'); if (q) q.click(); },
    tools: () => { leave(); closeMenu(); if (window.CYTOOLS) window.CYTOOLS.open(); },
    ai: () => { closeMenu(); if (window.CY3) window.CY3.open(); },
    photo: () => { closeMenu(); if (window.CY3) { window.CY3.open(); setTimeout(() => { const i = document.getElementById('cyai-image-input'); if (i) i.click(); }, 150); } },
    labhub: () => { closeMenu(); if (window.CYLAB) window.CYLAB.open(); },
    work: () => { closeMenu(); if (window.CYWORK) window.CYWORK.open('ut-path'); },
    hydro: () => { closeMenu(); if (window.CYHYDRO) window.CYHYDRO.open('learn'); },
    exams: () => { closeMenu(); if (window.CYEXAM) window.CYEXAM.open('mock'); },
    registers: () => { closeMenu(); if (window.CYREG) window.CYREG.open('cal'); },
    twin: () => { closeMenu(); if (window.CYTWIN) window.CYTWIN.open('APVG'); },
    defects: () => { closeMenu(); if (window.CYDEF) window.CYDEF.open('crack'); },
    eye: () => { closeMenu(); if (window.CYEYE) window.CYEYE.open(); },
    plant: () => { closeMenu(); if (window.CYPLANT) window.CYPLANT.open(); },
    live: () => { closeMenu(); if (window.CYLIVE) window.CYLIVE.open(); },
    copilot: () => { closeMenu(); if (window.CYCOPILOT) window.CYCOPILOT.open(); },
    reader: () => { closeMenu(); if (window.CYREADER) window.CYREADER.open(); },
    shorts: () => { closeMenu(); if (window.CYSHORTS) window.CYSHORTS.open(); },
    build: () => { closeMenu(); if (window.CYBUILD) window.CYBUILD.open(); },
    ut: () => procedures('UT', '.cyut'), rt: () => procedures('RT', '.cyrt'), mt: () => procedures('MT', '.cymt'), pt: () => procedures('PT', '.cypt'),
    accounts: () => { closeMenu(); if (window.CYACCOUNTS) window.CYACCOUNTS.admin(); },
    myaccount: () => { closeMenu(); if (window.CYACCOUNTS) window.CYACCOUNTS.open(); },
    home: () => { closeMenu(); show(); }
  };
  const NCALC = (window.CYWORK && window.CYWORK.CALCS && window.CYWORK.CALCS.length) || 48;
  /* Line icons drawn for CYCLOPS (24 × 24). A page without one keeps its emoji. [shape, light colour, dark colour] */
  const V = ['#8f7bff', '#5a3df0'], B = ['#4db5ff', '#0a6df0'], G = ['#43c97c', '#0c8a4c'], O = ['#ffb73d', '#d97400'], P = ['#ff7aa8', '#d81f60'], R = ['#ff8c5c', '#dd4214'], T = ['#4ccbdc', '#08809a'];
  const ICONS = {
    home: ['M4 11l8-7 8 7v9h-5v-6H9v6H4z'], menu: ['M4 7h16M4 12h16M4 17h16'], search: ['M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.5 15.5L21 21'], play: ['M8 5l11 7-11 7z'],
    academy: ['M2 9l10-5 10 5-10 5zM6 11.5V16c3 3 9 3 12 0v-4.5M22 9v6', ...V], shorts: ['M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4', ...P], basics: ['M12 20v-9M12 14c0-5-3-7-8-7 0 5 3 7 8 7zM12 11c0-4 3-6 8-6 0 5-3 7-8 6', ...G], cnd: ['M12 6C9 4 6 4 3 5v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v13', ...B], pro: ['M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM8.5 14.5L7 21l5-3 5 3-1.500-6.500', ...O], teacher: ['M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 16v5M8 21h8M7 8h7M7 12h10', ...T], quiz: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100 1-1.100 1.800M12 17v.01', ...R],
    exams: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6M9 16h3', ...B], live: ['M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM10 7.500l5 3-5 3zM8 21h8M12 17v4', ...V], dict: ['M7 3h12v18H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 18.500A2 2 0 0 1 7 17h12M9.500 13l2.500-6 2.500 6M10.300 11h3.400', ...G],
    ut: ['M2 12h4l2-6 4 13 3-10 2 3h5', ...B], rt: ['M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM14 8l2 3-1.500 2 2.500 3', ...O], mt: ['M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4', ...R], pt: ['M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14.500a3 3 0 0 0 3 3', ...P], chal: ['M13 3L5 14h6l-1 7 8-11h-6z', ...O], scen: ['M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.500 8.500v.01M15.500 15.500v.01M12 12v.01', ...T], coach: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM16.500 12a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0zM12 12v.01', ...V],
    hydro: ['M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM12 13l4-4M12 2v3M8 17h8', ...T], plant: ['M3 20V10l6 4v-4l6 4V4h5v16zM7 17v.01M11 17v.01M15 17v.01', ...G], work: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 7h8M8 12v.01M12 12v.01M16 12v.01M8 16v.01M12 16v.01M16 16v.01', ...V], twin: ['M5 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM15 9h4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-4', ...B], defects: ['M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM15 15l6 6M9.500 6l1.500 3-2 2 2 3', ...P], build: ['M4 8h4.300a2.200 2.200 0 1 1 4.400 0H17v4.300a2.200 2.200 0 1 1 0 4.400V21H4z', ...R], lab3d: ['M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500', ...T],
    tools: ['M7 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M9 3h6v4H9zM9 14l2 2 4-4', ...G], registers: ['M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', ...O], reader: ['M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5', ...T], ai: ['M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9h8M8 12h5', ...V], eye: ['M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', ...B], copilot: ['M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', ...P], photo: ['M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15.500 13a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z', ...R], progress: ['M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v4M8 21h8', ...O]
  };
  const svg = (k) => (ICONS[k] ? `<svg class="cyi" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k][0]}"/></svg>` : '');
  const tile = (k, emoji) => (ICONS[k] && ICONS[k][1] ? `<i class="cyic" style="--a:${ICONS[k][1]};--b:${ICONS[k][2]}">${svg(k)}</i>` : `<i>${emoji}</i>`);
  const METHODS = [['PT', ['Penetrant', 'Ressuage']], ['MT', ['Magnetic particles', 'Magnétoscopie']], ['UT', ['Ultrasound', 'Ultrasons']], ['RT', ['Radiography', 'Radiographie']], ['VT', ['Visual', 'Visuel']], ['APVG', ['Pressure equipment', 'Appareils à pression']], ['APL', ['Lifting equipment', 'Levage']], ['APE', ['Electrical', 'Électrique']], ['OTH', ['Other / general', 'Autres / général']]];
  const MENU = [
    { t: ['Learn', 'Apprendre'], items: [
      ['academy', '🏫', ['CYCLOPS Academy', 'Académie CYCLOPS'], ['5 levels from absolute beginner to professional', '5 niveaux, du débutant absolu au professionnel']],
      ['shorts', '🎬', ['One-minute lessons', 'Leçons d’une minute'], ['Swipe: one idea, one minute, one question', 'Faites défiler : une idée, une minute, une question']],
      ['basics', '🌱',['Beginner lessons', 'Leçons débutant'], ['Start here if you know nothing about inspection', 'Commencez ici si vous ne connaissez rien à l’inspection']],
      ['cnd', '🎓', ['CND Academy modules', 'Modules Académie CND'], ['30 animated topics: UT, RT, MT, PT, VT', '30 thèmes animés : UT, RT, MT, PT, VT']],
      ['pro', '🎖', ['Professional courses', 'Cours professionnels'], ['Narrated: code requirements, blocks, acceptance criteria', 'Commentés : exigences des codes, blocs, critères d’acceptation']],
      ['teacher', '📚', ['ASME/API AI teacher', 'Formateur IA ASME/API'], ['45 lessons: Algerian law, ASME, API, ISO, EN and IEC, with a game and an exam', '45 leçons : loi algérienne, ASME, API, ISO, EN et IEC, avec un jeu et un examen']],
      ['quiz', '❓', ['Quiz', 'Quiz'], ['Test yourself by method and level', 'Testez-vous par méthode et par niveau']],
      ['exams', '📝', ['Exam centre', 'Centre d’examens'], ['Timed mock exams, flashcards, AI oral examiner', 'Examens blancs chronométrés, cartes mémoire, examinateur oral IA']],
      ['live', '🎮', ['Live classroom', 'Classe en direct'], ['Trainer on the projector, everyone answers on their phone', 'Formateur au projecteur, chacun répond sur son téléphone']],
      ['dict', '📖', ['Visual dictionary', 'Dictionnaire visuel'], ['Every technical word explained simply', 'Chaque mot technique expliqué simplement']]] },
    { t: ['Practise', 'S’entraîner'], items: [
      ['ut', '📟', ['UT flaw detector simulator', 'Simulateur de détecteur UT'], ['Indications, DAC, hidden flaws, material/frequency explorer', 'Indications, DAC, défauts cachés, explorateur matériau/fréquence']],
      ['rt', '🎞', ['RT film interpretation', 'Interprétation de film RT'], ['Step by step and film atlas', 'Pas à pas et atlas de films']],
      ['mt', '🧲', ['MT simulator', 'Simulateur MT'], ['Move the yoke, find the cracks', 'Déplacez le yoke, trouvez les fissures']],
      ['pt', '🧪', ['PT simulator', 'Simulateur PT'], ['Every step of penetrant testing', 'Chaque étape du ressuage']],
      ['chal', '⚡', ['Challenges', 'Défis'], ['Daily challenge and adaptive practice', 'Défi du jour et entraînement adaptatif']],
      ['scen', '🎲', ['Scenarios & missions', 'Scénarios et missions'], ['Complete jobs, adaptive random missions', 'Travaux complets, missions aléatoires adaptatives']],
      ['coach', '🧠', ['My coach', 'Mon coach'], ['Your weak points and mistake analysis', 'Vos points faibles et l’analyse de vos erreurs']]] },
    { t: ['Training lab', 'Laboratoire'], items: [
      ['hydro', '💧', ['Hydrostatic testing', 'Épreuve hydraulique'], ['Course, full test simulator, calculators, test record, quiz', 'Cours, simulateur d’épreuve complet, calculateurs, procès-verbal, quiz']],
      ['plant', '🏭', ['3D virtual plant: missions', 'Unité virtuelle 3D : missions'], ['Walk a 3D unit, find hidden defects, choose the NDT', 'Parcourez une unité 3D, trouvez les défauts cachés, choisissez le CND']],
      ['work', '🧮', ['Engineering workspace', 'Atelier de calcul'], [NCALC + ' calculators: UT, RT, MT, PT, welding, pressure, lifting, electrical', NCALC + ' calculateurs : UT, RT, MT, PT, soudage, pression, levage, électricité']],
      ['twin', '🏭', ['Digital twins', 'Jumeaux numériques'], ['Vessel, crane, electrical board: hands-on inspections', 'Réservoir, pont roulant, armoire : inspections pratiques']],
      ['defects', '🔬', ['3D defect lab', 'Labo 3D des défauts'], ['Rotate, cut and compare weld defects', 'Tourner, couper et comparer les défauts']],
      ['build', '🧩', ['Build the equipment', 'Monter l’équipement'], ['Take a valve, a hook block and a UT probe apart in 3D, then rebuild them', 'Démontez en 3D un robinet, un moufle et un traducteur UT, puis remontez-les']],
      ['lab3d', '🧊',['3D equipment lab', 'Labo 3D des équipements'], ['Every inspection tool in 3D', 'Chaque outil d’inspection en 3D']]] },
    { t: ['Field work', 'Terrain'], items: [
      ['tools', '📋', ['Field inspections', 'Inspections terrain'], ['Checklists, photos, indications, reports — works offline', 'Listes, photos, indications, rapports — hors ligne']],
      ['registers', '🗂', ['Field registers', 'Registres terrain'], ['Calibration due dates, staff qualifications, WPS parameter check', 'Échéances d’étalonnage, qualifications du personnel, contrôle des DMOS']],
      ['reader', '📄', ['Document reader', 'Lecteur de documents'], ['Photo of a certificate, WPS or nameplate: the form fills itself, you check it', 'Photo d’un certificat, d’un DMOS ou d’une plaque : le formulaire se remplit, vous vérifiez']],
      ['ai', '🤖',['AI assistant', 'Assistant IA'], ['Ask anything, by text or voice, with sources', 'Posez vos questions, à l’écrit ou à la voix, avec sources']],
      ['eye', '👁', ['AI eye: photo diagnosis', 'Œil IA : diagnostic photo'], ['Photo of a weld or corrosion: likely defects, how to confirm, 3D lesson', 'Photo d’une soudure ou de corrosion : défauts probables, comment confirmer, leçon 3D']],
      ['copilot', '🎙', ['Voice co-pilot', 'Copilote vocal'], ['Hands-free: ask out loud, hear the answer', 'Mains libres : demandez à voix haute, écoutez la réponse']],
      ['photo', '📷', ['Photo analysis', 'Analyse de photo'], ['Send a photo of equipment or a defect to the AI', 'Envoyez une photo d’équipement ou de défaut à l’IA']],
      ['progress', '🏆', ['My progress', 'Ma progression'], ['Analytics, achievements, certificates of completion', 'Statistiques, succès, attestations de suivi']]] }
  ];

  /* ======================= the video guide (cyclops-guide.js) ======================= */
  const video = {
    visible(v) { if (window.CYGUIDE) window.CYGUIDE.visible(v); },
    pause() { if (window.CYGUIDE) window.CYGUIDE.pause(); }
  };

  /* ======================= markup ======================= */
  const css = `
.cy-on-home #back { display: none; }
#academy-open, #lab-open, #study-open, #tools-open, #quiz-open { display: none !important; }
.cyhm-top { display: inline-flex; gap: 8px; }
.cyhm-hero { margin: 4px 0 8px; }
/* dashboard */
.cyhm-welcome { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 420px); gap: 14px; align-items: center; padding: 18px 20px; border-radius: 18px; border: 1px solid rgba(118, 87, 232, .45); background: linear-gradient(120deg, rgba(118, 87, 232, .28), rgba(61, 169, 255, .14) 55%, rgba(18, 29, 59, .6)); box-shadow: 0 18px 50px rgba(3, 7, 24, .35); }
.cyhm-welcome h2 { margin: 0 0 4px; font-size: 1.45rem; color: #fff; } .cyhm-welcome p { margin: 0; color: #cfdaf8; }
.cyhm-search { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 12px; background: rgba(8, 17, 38, .75); border-color: rgba(174, 187, 227, .35); color: var(--muted); text-align: left; }
.cyhm-search:hover { background: rgba(8, 17, 38, .95); border-color: var(--blue); color: #fff; }
.cyhm-search kbd { font: 11px ui-monospace, Consolas, monospace; border: 1px solid var(--line); border-radius: 5px; padding: 2px 6px; color: var(--muted); white-space: nowrap; }
.cyi { width: 1.25em; height: 1.25em; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; vertical-align: -.28em; flex: none; }
#home-view .cyic { color: #fff; border: 0; background: linear-gradient(150deg, var(--a), var(--b)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .5), 0 6px 14px -6px rgba(0, 0, 0, .55); } #home-view .cyic .cyi { width: 56%; height: 56%; }
.cyhm-widgets { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 12px; margin: 12px 0; }
.cyhm-w { display: flex; flex-direction: column; gap: 3px; align-items: flex-start; text-align: left; padding: 16px 18px; min-height: 158px; border-radius: 18px; } .cyhm-w b { font-size: 1.4rem; line-height: 1.15; letter-spacing: -.02em; } .cyhm-w .big { font-size: 2.5rem; line-height: 1; } .cyhm-w > :last-child { margin-top: auto; }
.cyhm-go { display: flex; align-items: center; gap: 12px; width: 100%; padding-top: 10px; } .cyhm-pill { display: inline-flex; align-items: center; gap: 6px; border-radius: 99px; padding: 7px 15px; background: #fff; color: #1c2766; font-weight: 650; } .cyhm-bar { flex: 1; height: 7px; border-radius: 9px; background: rgba(140, 150, 200, .45); overflow: hidden; } .cyhm-bar s { display: block; height: 100%; border-radius: 9px; background: currentColor; }
.cyhm-ring { position: relative; width: 92px; height: 92px; border-radius: 50%; display: grid; place-items: center; align-self: center; font-size: 1.15rem; font-weight: 700; } .cyhm-ring::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(currentColor var(--p), rgba(140, 150, 200, .45) 0); -webkit-mask: radial-gradient(circle, transparent 57%, #000 58%); mask: radial-gradient(circle, transparent 57%, #000 58%); }
.cyhm-quick { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; margin: 12px 0; padding: 14px 10px; border: 1px solid var(--line); border-radius: 18px; }
#cy-dock { position: fixed; z-index: 6; left: 50%; transform: translateX(-50%); bottom: max(12px, env(safe-area-inset-bottom)); display: flex; gap: 4px; padding: 6px; border-radius: 99px; max-width: calc(100vw - 16px); background: #fff; box-shadow: 0 0 0 2px #4a5565; } #cy-dock button { display: flex; align-items: center; gap: 7px; border-radius: 99px; padding: 9px 16px; white-space: nowrap; }
body > main { padding-bottom: 110px !important; }
.cyhm-quick button { position: relative; display: grid; gap: 8px; justify-items: center; align-content: start; padding: 10px 2px; min-height: 96px; border-radius: 16px; border: 0; background: transparent; color: inherit; text-align: center; transition: transform .15s ease; }
.cyhm-quick button:hover { transform: translateY(-3px); background: rgba(140, 150, 200, .22); color: inherit; }
.cyhm-quick i { font-style: normal; font-size: 1.9rem; width: 58px; height: 58px; display: grid; place-items: center; border-radius: 16px; }
.cyhm-quick b { font-size: .86rem; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.cyhm-quick em { position: absolute; top: 4px; left: calc(50% + 16px); font-style: normal; font-weight: 800; font-size: 12px; background: #e66b78; color: #fff; border-radius: 99px; min-width: 22px; height: 22px; display: grid; place-items: center; padding: 0 6px; box-shadow: 0 0 0 3px rgba(8, 17, 38, .6); }
.cyhm-stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; margin-bottom: 10px; }
.cyhm-stats button { display: grid; grid-template-columns: 34px 1fr; gap: 0 10px; align-items: center; text-align: left; padding: 10px 12px; border-radius: 12px; background: rgba(18, 29, 59, .7); }
.cyhm-stats button:hover { border-color: var(--blue); background: rgba(28, 44, 90, .9); color: inherit; }
.cyhm-stats i { font-style: normal; font-size: 1.3rem; grid-row: span 3; text-align: center; } .cyhm-stats span { font-size: 12px; color: var(--muted); } .cyhm-stats b { font-size: 1.25rem; color: #fff; } .cyhm-stats small { font-size: 11.5px; color: var(--muted); }
.cyhm-stats .warn { border-color: #e66b78; background: rgba(130, 47, 61, .3); }
.cyhm-recent { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 0 6px; } .cyhm-recent > span { font-size: 12px; color: var(--muted); margin-right: 4px; } .cyhm-recent button { border-radius: 99px; padding: 5px 12px; font-size: 13px; }
.cyhm-filter { position: sticky; top: 0; z-index: 3; display: flex; gap: 6px; overflow-x: auto; padding: 8px 6px; margin: 6px -6px 0; border-radius: 0 0 14px 14px; background: rgba(8, 17, 38, .82); backdrop-filter: blur(8px); scrollbar-width: none; }
.cyhm-filter button { border-radius: 99px; padding: 6px 14px; white-space: nowrap; font-size: 13.5px; }
/* menu sections */
.cyhm-group, .cyhm-guide { margin-top: 10px; }
.cyhm-menu h2, .cyhm-guide h2 { display: flex; align-items: center; gap: 10px; margin: 16px 0 10px; font-size: .95rem; color: #dfe7ff; letter-spacing: .08em; text-transform: uppercase; }
.cyhm-menu h2::before, .cyhm-guide h2::before { content: ''; width: 6px; height: 20px; border-radius: 4px; background: var(--g, var(--blue)); box-shadow: 0 0 12px var(--g, var(--blue)); }
.cyhm-menu h2 small { font-size: 11px; color: var(--muted); border: 1px solid var(--line); border-radius: 99px; padding: 1px 8px; letter-spacing: 0; }
.cyhm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
.cyhm-grid button { text-align: left; display: grid; grid-template-columns: 46px 1fr; gap: 2px 12px; align-items: center; padding: 12px 14px; border-radius: 14px; background: linear-gradient(145deg, rgba(18, 29, 59, .94), rgba(13, 20, 47, .9)); transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease; }
.cyhm-grid button:hover { transform: translateY(-2px); border-color: var(--g, var(--blue)); background: linear-gradient(145deg, rgba(28, 44, 90, .95), rgba(20, 30, 70, .9)); box-shadow: 0 10px 28px rgba(3, 7, 24, .45); color: inherit; }
.cyhm-grid i { font-style: normal; font-size: 1.45rem; grid-row: span 2; width: 46px; height: 46px; display: grid; place-items: center; border-radius: 13px; background: color-mix(in srgb, var(--g, #3da9ff) 22%, transparent); border: 1px solid color-mix(in srgb, var(--g, #3da9ff) 45%, transparent); }
.cyhm-grid b { color: #fff; } .cyhm-grid span { color: var(--muted); font-size: 12.5px; line-height: 1.35; }
.cyhm-methods { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; } .cyhm-methods button { display: grid; text-align: left; padding: 10px 12px; border-radius: 12px; } .cyhm-methods button:hover { border-color: var(--g, var(--blue)); background: rgba(28, 44, 90, .9); color: inherit; } .cyhm-methods b { color: #fff; font-size: 1.05rem; } .cyhm-methods span { color: var(--muted); font-size: 12px; }
@media (min-width: 900px) { main > header { position: sticky; top: 0; z-index: 5; padding: 10px 0; margin-top: -10px; background: linear-gradient(rgba(8, 17, 38, .96), rgba(8, 17, 38, .86)); backdrop-filter: blur(8px); } .cyhm-filter { top: var(--cyhm-head, 0px); } }
html.field .cyhm-welcome { background: #fff; border-color: #333; } html.field .cyhm-welcome h2, html.field .cyhm-welcome p { color: #111; } html.field .cyhm-stats button, html.field .cyhm-search { background: #fff; color: #111; } html.field .cyhm-stats b { color: #111; } html.field .cyhm-filter { background: #fff; } html.field .cyhm-menu h2 { color: #111; }
.cyhm-drawer { margin: 0; height: 100dvh; max-height: none; width: min(380px, 92vw); padding: 0; border: 0; border-right: 1px solid var(--line); background: var(--bg); color: var(--text); }
.cyhm-drawer[open] { animation: cyhm-slide .22s ease-out; } @keyframes cyhm-slide { from { transform: translateX(-100%); } to { transform: none; } }
.cyhm-drawer::backdrop { background: rgba(3, 7, 20, .6); }
.cyhm-dhead { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border-bottom: 1px solid var(--line); background: var(--panel); position: sticky; top: 0; }
.cyhm-dbody { padding: 6px 14px 24px; overflow: auto; } .cyhm-dbody h3 { margin: 14px 0 6px; font-size: .8rem; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.cyhm-dbody button { display: flex; width: 100%; gap: 10px; align-items: center; text-align: left; margin: 3px 0; padding: 9px 10px; border-color: transparent; background: transparent; }
.cyhm-dbody button .cyi { width: 20px; height: 20px; }
.cyhm-dbody button:hover { background: rgba(61, 169, 255, .14); border-color: var(--line); color: inherit; }
.cyhm-dbody .m { display: flex; flex-wrap: wrap; gap: 5px; } .cyhm-dbody .m button { width: auto; border-color: var(--line); padding: 5px 10px; }
html.field .cyhm-w, html.field .cyhm-quick { background: #fff; border: 2px solid #4a5565; color: #0a0d12; } html.field .cyhm-quick button { border: 0; } html.field .cyhm-pill { background: #0b4fd6; color: #fff; } html.field #cy-dock button { border-color: transparent; }
html.field .cyhm-grid button { background: #fff; } html.field .cyhm-grid b { color: #111; }
@media (prefers-reduced-motion: reduce) { .cyhm-drawer[open] { animation: none; } .cyhm-grid button { transition: none; } }
@media (max-width: 640px) { .cyhm-grid { grid-template-columns: minmax(0, 1fr); } .cyhm-welcome { grid-template-columns: minmax(0, 1fr); padding: 14px; } .cyhm-welcome h2 { font-size: 1.2rem; } .cyhm-search kbd { display: none; } .cyhm-widgets { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cyhm-w:first-child { grid-column: 1 / -1; } .cyhm-w { min-height: 140px; padding: 14px; } #home-open { display: none; } #cy-dock { width: calc(100vw - 20px); justify-content: space-around; } #cy-dock button { flex: 1 1 0; min-width: 0; flex-direction: column; gap: 2px; padding: 7px 2px; border-radius: 22px; font-size: 11.5px; } #cy-dock { border-radius: 28px; } }
@media (max-width: 860px) { .cyhm-quick { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .cyhm-quick button { transition: none; } }
`;
  const GROUP_COLORS = ['#3da9ff', '#42c991', '#9d65ff', '#e0a526'];
  function menuHtml() {
    return MENU.map((g, gi) => `<section class="cyhm-group" data-hm-g="${gi}" style="--g:${GROUP_COLORS[gi % GROUP_COLORS.length]}"><h2>${esc(T2(g.t))}<small>${g.items.length}</small></h2><div class="cyhm-grid">${g.items.map(([k, ic, t, d]) => `<button type="button" data-hm="${k}">${tile(k, ic)}<b>${esc(T2(t))}</b><span>${esc(T2(d))}</span></button>`).join('')}</div></section>`).join('') +
      `<section class="cyhm-group" data-hm-g="proc" style="--g:#7aa2ff"><h2>${L('Procedures & 3D by department', 'Procédures et 3D par département')}</h2><div class="cyhm-methods">${METHODS.map(([m, n]) => `<button type="button" data-hm-proc="${m}"><b>${m}</b><span>${esc(T2(n))}</span></button>`).join('')}</div></section>`;
  }
  /* ---------- dashboard at the top of the home page ---------- */
  const RECENT = 'cyclops-recent-v1';
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? d : v; } catch { return d; } };
  function remember(k) { if (['home', 'accounts', 'myaccount'].includes(k)) return; const r = readJson(RECENT, []).filter((x) => x !== k); r.unshift(k); try { localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 6))); } catch { /* storage blocked */ } }
  const item = (k) => { for (const g of MENU) { const it = g.items.find((x) => x[0] === k); if (it) return it; } return null; };
  const QUICK = ['academy', 'exams', 'tools', 'registers', 'shorts', 'build', 'reader', 'ai'];
  // three widgets: the next one-minute lesson, the Academy level, what is overdue in the registers (real data only)
  function widgetsHtml(alerts) {
    const out = [];
    try { const s = window.CYSHORTS && window.CYSHORTS.summary();
      if (s && s.today) out.push(`<button type="button" class="cyhm-w" data-hm-lesson="${esc(s.today.id)}"><span>✨ ${L('Video of the day, made by AI', 'Vidéo du jour, créée par l’IA')}</span><b>${esc(T2(s.today.t))}</b><span class="cyhm-go"><span class="cyhm-pill">${svg('play')} ${s.today.seen ? L('Watch again', 'Revoir') : L('Play', 'Lire')}</span><span>${s.today.seen ? L('Seen today. A new one tomorrow.', 'Vue aujourd’hui. Une nouvelle demain.') : L('1 minute', '1 minute')}</span></span></button>`);
      else if (s) out.push(`<button type="button" class="cyhm-w" data-hm-lesson="${esc(s.next.id)}"><span>${s.seen >= s.total ? L('All lessons seen. Watch again', 'Toutes les leçons vues. Revoir') : L('One-minute lesson', 'Leçon d’une minute')}</span><b>${esc(T2(s.next.t))}</b><span class="cyhm-go"><span class="cyhm-pill">${svg('play')} ${L('Play', 'Lire')}</span><span class="cyhm-bar" role="img" aria-label="${s.seen} / ${s.total}"><s style="width:${Math.round(s.seen / s.total * 100)}%"></s></span><span>${s.seen}/${s.total}</span></span></button>`); } catch { /* lessons not ready */ }
    try { if (window.CYACADEMY) { const lv = window.CYACADEMY.level(), x = window.CYACADEMY.LEVELS[lv - 1]; out.push(`<button type="button" class="cyhm-w" data-hm="academy"><span>${L('Academy level', 'Niveau Académie')}</span><span class="cyhm-ring" style="--p:${lv * 20}%">${lv}/5</span><span>${esc(x ? T2(x.t || x) : '')}</span></button>`); } } catch { /* academy not ready */ }
    if (window.CYREG) out.push(`<button type="button" class="cyhm-w" data-hm="registers"><span>${L('Registers', 'Registres')}</span><b class="big">${alerts}</b><span>${alerts ? L('calibrations or certificates overdue', 'étalonnages ou certificats dépassés') : L('nothing overdue', 'rien de dépassé')}</span></button>`);
    return out.length ? `<div class="cyhm-widgets">${out.join('')}</div>` : '';
  }
  function stats() {
    const out = [];
    try { if (window.CYACADEMY) { const lv = window.CYACADEMY.level(), lvl = window.CYACADEMY.LEVELS[lv - 1]; out.push(['🏫', L('Academy level', 'Niveau Académie'), lv + ' / 5', lvl ? T2(lvl.t || lvl) : '', 'academy']); } } catch { /* academy not ready */ }
    try { if (window.CYEXAM) { const s = window.CYEXAM.summary(); if (s.exams) out.push(['📝', L('Best mock exam', 'Meilleur examen blanc'), s.best + ' %', s.exams + ' ' + L('taken', 'passés'), 'exams']); if (s.known) out.push(['🃏', L('Flashcards known', 'Cartes sues'), String(s.known), '', 'exams']); } } catch { /* exam centre not ready */ }
    try { const hb = Number(localStorage.getItem('cyclops-hydro-best-v1')); if (hb) out.push(['💧', L('Hydrotest simulator', 'Simulateur d’épreuve'), hb + ' %', L('best', 'meilleur'), 'hydro']); } catch { /* storage blocked */ }
    try { if (window.CYREG) { const a = window.CYREG.alerts(); if (a.cal || a.qual) out.push(['⚠', L('Register alerts', 'Alertes registres'), String(a.cal + a.qual), (a.cal ? a.cal + ' ' + L('calibration(s) overdue', 'étalonnage(s) dépassé(s)') : '') + (a.cal && a.qual ? ' · ' : '') + (a.qual ? a.qual + ' ' + L('qualification(s) expired', 'qualification(s) expirée(s)') : ''), 'registers', 'warn']); } } catch { /* registers not ready */ }
    return out;
  }
  function dashHtml() {
    const h = new Date().getHours(), hello = h < 12 ? L('Good morning', 'Bonjour') : h < 18 ? L('Good afternoon', 'Bon après-midi') : L('Good evening', 'Bonsoir');
    const recent = readJson(RECENT, []).map(item).filter(Boolean);
    const regAlerts = (() => { try { const a = window.CYREG ? window.CYREG.alerts() : { cal: 0, qual: 0 }; return a.cal + a.qual; } catch { return 0; } })();
    const st = stats().filter((x) => !['academy', 'registers'].includes(x[4])); // already shown as widgets
    return `<div class="cyhm-welcome"><div><h2>${hello}</h2><p>${L('Inspection school and field console — what do you want to do today?', 'École d’inspection et console terrain — que voulez-vous faire aujourd’hui ?')}</p></div>
<button type="button" class="cyhm-search" data-hm-search><span>${svg('search')} ${L('Search everything: methods, codes, defects, calculators…', 'Tout rechercher : méthodes, codes, défauts, calculs…')}</span><kbd>Ctrl K</kbd></button></div>
${widgetsHtml(regAlerts)}<div class="cyhm-quick">${QUICK.map((k) => { const it = item(k); if (!it) return ''; return `<button type="button" data-hm="${k}">${tile(k, it[1])}<b>${esc(T2(it[2]))}</b>${k === 'registers' && regAlerts ? `<em>${regAlerts}</em>` : ''}</button>`; }).join('')}</div>
${st.length ? `<div class="cyhm-stats">${st.map(([ic, t, v, sub, k, cls]) => `<button type="button" data-hm="${k}" class="${cls || ''}"><i>${ic}</i><span>${esc(t)}</span><b>${esc(v)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`).join('')}</div>` : ''}
${recent.length ? `<div class="cyhm-recent"><span>${L('Recently used', 'Utilisés récemment')}</span>${recent.map(([k, ic, t]) => `<button type="button" data-hm="${k}">${svg(k) || ic} ${esc(T2(t))}</button>`).join('')}</div>` : ''}`;
  }
  const filterHtml = () => `<div class="cyhm-filter" role="tablist" aria-label="${esc(L('Show a section', 'Afficher une rubrique'))}">${[['all', L('Everything', 'Tout')], ...MENU.map((g, i) => [String(i), T2(g.t)]), ['proc', L('Procedures', 'Procédures')], ['guide', L('Video guide', 'Guide vidéo')]].map(([k, t]) => `<button type="button" data-hm-filter="${k}" class="${filter === k ? 'on' : ''}" role="tab" aria-selected="${filter === k}">${esc(t)}</button>`).join('')}</div>`;
  const headHeight = () => { const h = document.querySelector('main > header'); if (h) document.documentElement.style.setProperty('--cyhm-head', Math.round(h.getBoundingClientRect().height) + 'px'); };
  let filter = 'all';
  function applyFilter() {
    if (!home) return;
    home.querySelectorAll('[data-hm-g]').forEach((s) => { s.hidden = !(filter === 'all' || s.dataset.hmG === filter); });
    const gd = home.querySelector('.cyhm-guide'); if (gd) gd.hidden = !(filter === 'all' || filter === 'guide');
    home.querySelectorAll('[data-hm-filter]').forEach((b) => { const on = b.dataset.hmFilter === filter; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    drawDock();
  }
  function render() {
    if (!home) return;
    home.innerHTML = `<div class="cyhm-dash">${dashHtml()}</div>${filterHtml()}<div class="cyhm-menu">${menuHtml()}</div><section class="cyhm-guide" style="--g:#ff7ab6"><h2>${L('The complete video guide', 'Le guide vidéo complet')}</h2><div class="cyhm-hero"></div></section>`;
    if (window.CYGUIDE) window.CYGUIDE.mount(home.querySelector('.cyhm-hero'), { action: (k) => { if (ACTIONS[k]) ACTIONS[k](); } });
    applyFilter();
  }
  // slide-out menu
  let drawer = null;
  function accountItems() { // only when people sign in; "Accounts" only for admins
    const c = window.CYACCOUNTS && window.CYACCOUNTS.can ? window.CYACCOUNTS.can() : {};
    return (c.admin ? `<button type="button" data-hm="accounts">🛂 <span>${L('Accounts: approve people', 'Comptes : approuver les personnes')}</span></button>` : '') + (c.mine ? `<button type="button" data-hm="myaccount">👤 <span>${L('My account', 'Mon compte')}</span></button>` : '');
  }
  function openMenu() {
    if (drawer) { drawer.close(); return; }
    drawer = document.createElement('dialog'); drawer.className = 'cyhm-drawer';
    drawer.innerHTML = `<div class="cyhm-dhead"><b>☰ ${L('Menu', 'Menu')}</b><button type="button" data-hm-close aria-label="${L('Close', 'Fermer')}">✕</button></div><div class="cyhm-dbody">
<button type="button" data-hm="home">${svg('home')} <span>${L('Home & presentation video', 'Accueil et vidéo de présentation')}</span></button>${accountItems()}
${MENU.map((g) => `<h3>${esc(T2(g.t))}</h3>${g.items.map(([k, ic, t]) => `<button type="button" data-hm="${k}">${svg(k) || ic} <span>${esc(T2(t))}</span></button>`).join('')}`).join('')}
<h3>${L('Procedures & 3D', 'Procédures et 3D')}</h3><div class="m">${METHODS.map(([m]) => `<button type="button" data-hm-proc="${m}">${m}</button>`).join('')}</div></div>`;
    document.body.appendChild(drawer);
    drawer.addEventListener('click', (e) => { if (e.target === drawer || e.target.closest('[data-hm-close]')) closeMenu(); });
    drawer.addEventListener('close', () => { drawer.remove(); drawer = null; });
    drawer.showModal();
  }
  function closeMenu() { if (drawer) drawer.close(); }

  // menu clicks (home grid and drawer): opening anything pauses the guide
  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-hm-filter]'); if (f) { filter = f.dataset.hmFilter; applyFilter(); return; }
    if (e.target.closest('[data-hm-search]')) { if (window.CYSEARCH) window.CYSEARCH.open(''); return; }
    const ls = e.target.closest('[data-hm-lesson]'); if (ls) { video.pause(); remember('shorts'); window.CYSHORTS.open(ls.dataset.hmLesson); return; }
    const b = e.target.closest('[data-hm],[data-hm-proc]'); if (!b) return;
    const d = b.dataset; video.pause();
    if (d.hm && ACTIONS[d.hm]) { remember(d.hm); return ACTIONS[d.hm](); }
    if (d.hmProc) return procedures(d.hmProc);
  });
  // any click on a method tab (from the Academy, simulators links…) leaves the home page
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#ptab [data-pm]') && home && !home.hidden) { leave(); ['photo-dropzone', 'ptab', 'prd'].forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = false; }); } }, true);

  function headerButtons() {
    const actions = document.querySelector('.head-actions'); if (!actions || document.getElementById('home-open')) return;
    const wrap = document.createElement('span'); wrap.className = 'cyhm-top';
    wrap.innerHTML = '<button type="button" id="home-open"></button><button type="button" id="menu-open" class="cysurf-primary"></button>';
    actions.insertBefore(wrap, actions.firstChild);
    const label = () => { const h = document.getElementById('home-open'), m = document.getElementById('menu-open'); h.innerHTML = svg('home') + ' ' + L('Home', 'Accueil'); m.innerHTML = svg('menu') + ' ' + L('Menu', 'Menu'); m.style.cssText = 'background:var(--accent);border-color:var(--accent);color:#fff'; };
    label();
    document.getElementById('home-open').addEventListener('click', () => { closeMenu(); show(); });
    document.getElementById('menu-open').addEventListener('click', openMenu);
    const sw = document.getElementById('lang');
    if (sw) sw.addEventListener('change', () => { label(); render(); drawDock(); if (drawer) { closeMenu(); } });
  }
  /* ---------- dock: the five places people go most, always within thumb reach ---------- */
  let dock = null;
  function drawDock() {
    if (!dock) return; const at = home && !home.hidden ? (['0', '3', '2'].includes(filter) ? filter : filter === 'all' ? 'home' : '') : '';
    dock.setAttribute('aria-label', L('Quick navigation', 'Navigation rapide'));
    dock.innerHTML = [['home', 'home', L('Home', 'Accueil')], ['0', 'academy', L('Learn', 'Apprendre')], ['3', 'tools', L('Field', 'Terrain')], ['2', 'lab3d', L('Lab', 'Labo')], ['ai', 'ai', L('Ask AI', 'IA')]].map(([k, ic, t]) => `<button type="button" data-dock="${k}" class="${k === at ? 'on' : ''}" ${k === at ? 'aria-current="page"' : ''}>${svg(ic)}<span>${t}</span></button>`).join('');
  }
  function dockGo(k) {
    if (k === 'ai') return ACTIONS.ai();
    filter = k === 'home' ? 'all' : k; applyFilter(); show();
    if (k !== 'home') requestAnimationFrame(() => { const m = home.querySelector('.cyhm-filter'); window.scrollTo({ top: m.offsetTop - (matchMedia('(min-width: 900px)').matches ? parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cyhm-head') || 0, 10) + 20 : 8), behavior: reduced ? 'auto' : 'smooth' }); });
  }
  // today's video arrived, or a lesson was watched: refresh the cards at the top
  window.addEventListener('cy-daily', () => { const d = home && home.querySelector('.cyhm-dash'); if (d) d.innerHTML = dashHtml(); });
  function init() {
    if (!window.CYPROC) return; // the "not running" message stays visible
    if (!document.getElementById('cyhm-css')) { const s = document.createElement('style'); s.id = 'cyhm-css'; s.textContent = css; document.head.appendChild(s); }
    home = document.createElement('section'); home.id = 'home-view';
    const header = document.querySelector('main > header'); header.after(home);
    dock = document.createElement('nav'); dock.id = 'cy-dock'; document.body.appendChild(dock);
    dock.addEventListener('click', (e) => { const b = e.target.closest('[data-dock]'); if (b) dockGo(b.dataset.dock); });
    headerButtons(); render(); show();
    headHeight(); window.addEventListener('resize', headHeight); setTimeout(headHeight, 800);
  }
  window.CYHOME = { show, procedures, menu: openMenu, MENU, METHODS, icon: svg, ICONS, go: (k) => { if (ACTIONS[k]) { video.pause(); ACTIONS[k](); } } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
}());
