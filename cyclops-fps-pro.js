/* CYCLOPS first-person simulator: professional layer (loaded after cyclops-fps.js, before the missions).
   - Options: HUD mode (full / minimal / off, key V), colour-blind palette, HUD text size, look sensitivity,
     invert Y, ambience volume, performance meter (key P). Saved on the device.
   - AQCS-style inspection report: printable / "Save as PDF" document with header, general data, equipment,
     safety, findings with pictures, location sketch, observations, conclusion, training assessment and signatures.
   - Replay of the inspection: top-down path with every step, mistake and finding on a timeline, with pictures.
   - Tutorial mission "Training yard" (Getting started), plant workers walking and working, industrial ambience.
   Training simulation only: no result here is a certification. window.CYFPS_PRO */
(function () {
  'use strict';
  if (!window.CYFPS) return;
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (v) => (Array.isArray(v) ? v[L(0, 1)] : v == null ? '' : v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CATN = { equipment: ['Equipment selection', 'Choix du matériel'], preparation: ['Preparation', 'Préparation'], sequence: ['Procedure sequence', 'Séquence de la procédure'], operation: ['Equipment operation', 'Utilisation du matériel'], technique: ['Inspection technique', 'Technique d’inspection'], identification: ['Indication identification', 'Identification des indications'], interpretation: ['Interpretation', 'Interprétation'], documentation: ['Documentation and report', 'Documentation et rapport'], safety: ['Safety awareness', 'Sécurité'] };
  const KEY = 'cyfps-opts';
  const DEF = { hud: 'full', cb: false, ts: 1, sens: 1, invert: false, vol: 0.6, fps: false };
  let O = Object.assign({}, DEF); try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { /* private mode */ } };
  const css = `
.cyfps-hud-min .cyfps-keys, .cyfps-hud-min .cyfps-brand, .cyfps-hud-min .cyfps-mapw, .cyfps-hud-min .cyfps-aic:not(.warn), .cyfps-hud-min .cyfps-prog .bars { display: none !important; }
.cyfps-hud-min .cyfps-hud .cyfps-tl { top: 10px; } .cyfps-hud-min .cyfps-tl li:not(.cur) { display: none; } .cyfps-hud-min .cyfps-tl .mh span { display: none; }
.cyfps-hud-off .cyfps-hud > :not(.cyfps-x):not(.cyfps-pr):not(.cyfps-toast):not(.cyfps-scr):not(.cyfps-pause):not(.cyfps-btns):not(.cyfps-fpsm) { display: none !important; }
.cyfps-hud-off .cyfps-btns { opacity: .35; } .cyfps-hud-off .cyfps-btns:hover { opacity: 1; }
.cyfps-ts .cyfps-hud .glass, .cyfps-ts .cyfps-hud .box, .cyfps-ts .cyfps-btns { zoom: var(--cyfps-ts, 1); }
.cyfps-cb .cyfps-tl li.ok em { background: #2f7fe0 !important; } .cyfps-cb .cyfps-hud .cyfps-toast.good { border-left-color: #2f7fe0 !important; background: rgba(10,26,52,.92) !important; }
.cyfps-cb .cyfps-hud .cyfps-toast.bad { border-left-color: #ff9f1a !important; background: rgba(52,30,6,.92) !important; } .cyfps-cb .cyfps-hud .cyfps-tr .warn { background: rgba(190,110,10,.9) !important; }
.cyfps-cb .cyfps-prog .bars i { background: linear-gradient(90deg, #2f7fe0, #5fb0ff) !important; } .cyfps-cb .cyfps-list .ok { color: #8cc4ff !important; } .cyfps-cb .cyfps-list .ko { color: #ffc27a !important; }
.cyfps-cb .cyfps-cats .cyfps-bar i { filter: hue-rotate(-60deg) saturate(.9); }
.cyfps .cyfps-tb { grid-template-columns: repeat(3, 64px); } .cyfps .cyfps-tb button { width: 64px; display: grid; place-items: center; } .cyfps-tb button span { font-size: 11px; line-height: 1.1; padding: 0 3px; font-weight: 750; }
.cyfps .cyfps-tb button.hot { background: rgba(245,179,1,.9); color: #201500; border-color: #ffd35a; } @media (max-width: 760px) { .cyfps .cyfps-tb { grid-template-columns: repeat(3, 56px); } .cyfps .cyfps-tb button { width: 56px; height: 42px; } }
.cyfps-fpsm { position: absolute; left: 50%; top: 46px; transform: translateX(-50%); font: 600 11px/1.3 Consolas, monospace; color: #b8ffcf; background: rgba(0,0,0,.6); border-radius: 6px; padding: 3px 8px; white-space: nowrap; pointer-events: none; }
.cyfps-opt { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 14px; }
.cyfps-opt label { display: grid; gap: 4px; } .cyfps-opt .ck { display: flex; align-items: center; gap: 8px; } .cyfps-opt input[type=range] { width: 100%; }
.cyfps-rp { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 12px; } @media (max-width: 760px) { .cyfps-rp { grid-template-columns: 1fr; } }
.cyfps-rp canvas { width: 100%; height: auto; border-radius: 10px; background: #0a1422; display: block; }
.cyfps-rp ol { margin: 0; padding: 0 0 0 4px; list-style: none; max-height: 340px; overflow: auto; font-size: 12.5px; }
.cyfps-rp li { display: grid; grid-template-columns: 44px 14px 1fr; gap: 6px; padding: 4px 6px; border-radius: 6px; cursor: pointer; align-items: start; } .cyfps-rp li:hover, .cyfps-rp li.on { background: rgba(47,134,224,.18); }
.cyfps-rp li i { width: 10px; height: 10px; border-radius: 50%; margin-top: 4px; } .cyfps-rp .shot { margin-top: 8px; } .cyfps-rp .shot img { width: 100%; border-radius: 8px; display: block; }
.cyfps-rp .ctl { display: flex; gap: 8px; align-items: center; margin-top: 8px; } .cyfps-rp .ctl input[type=range] { flex: 1; }
`;
  const style = () => { if (!document.getElementById('cyfps-pro-css')) { const s = document.createElement('style'); s.id = 'cyfps-pro-css'; s.textContent = css; document.head.appendChild(s); } };
  const COL = () => ({ done: O.cb ? '#2f7fe0' : '#1fa855', mistake: O.cb ? '#ff9f1a' : '#e0413a', finding: '#f5b301', safe: '#7fc4ff', start: '#ffffff', report: '#c58bff', help: '#9aa8c0', pick: '#5d6b7c' });

  /* ---------------- options ---------------- */
  function apply(S) {
    if (!S.ui) return; const b = S.ui.body;
    b.classList.toggle('cyfps-hud-min', O.hud === 'minimal'); b.classList.toggle('cyfps-hud-off', O.hud === 'off'); b.classList.toggle('cyfps-cb', !!O.cb);
    b.classList.toggle('cyfps-ts', O.ts !== 1); b.style.setProperty('--cyfps-ts', String(O.ts));
    S.optSens = Number(O.sens) || 1; S.optInvert = !!O.invert;
    let m = b.querySelector('.cyfps-fpsm'); if (O.fps && !m) { m = document.createElement('div'); m.className = 'cyfps-fpsm'; b.querySelector('.cyfps-hud').appendChild(m); } if (m) m.hidden = !O.fps;
    if (ambience.gain) ambience.gain.gain.value = 0.035 * O.vol;
  }
  function optionsPanel(A, S) {
    const sel = (k, opts) => `<select data-o="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(O[k]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    A.panel(`<h2>${L('Options', 'Options')}</h2><div class="cyfps-opt">
<label>${L('Screen information (V)', 'Informations à l’écran (V)')}${sel('hud', [['full', L('Full', 'Complètes')], ['minimal', L('Minimal — current step only', 'Minimales — étape en cours seulement')], ['off', L('Off — clean view (cinematic)', 'Masquées — vue dégagée (cinéma)')]])}</label>
<label>${L('Text size', 'Taille du texte')}${sel('ts', [[1, '100 %'], [1.15, '115 %'], [1.3, '130 %']])}</label>
<label>${L('Look sensitivity', 'Sensibilité du regard')} <input type="range" data-o="sens" min="0.4" max="2.2" step="0.1" value="${O.sens}"></label>
<label>${L('Ambience volume', 'Volume de l’ambiance')} <input type="range" data-o="vol" min="0" max="1" step="0.05" value="${O.vol}"></label>
<label class="ck"><input type="checkbox" data-o="invert" ${O.invert ? 'checked' : ''}> ${L('Invert vertical look', 'Inverser le regard vertical')}</label>
<label class="ck"><input type="checkbox" data-o="cb" ${O.cb ? 'checked' : ''}> ${L('Colour-blind friendly colours (blue / orange)', 'Couleurs adaptées aux daltoniens (bleu / orange)')}</label>
<label class="ck"><input type="checkbox" data-o="fps" ${O.fps ? 'checked' : ''}> ${L('Show the performance meter (P) — useful to test a phone', 'Afficher le compteur de performance (P) — utile pour tester un téléphone')}</label>
</div><h3>${L('Graphics quality', 'Qualité graphique')}</h3><div class="row" data-ql>${['low', 'medium', 'high'].map((v) => `<button type="button" data-ql="${v}" class="${A.qualityLevel() === v ? 'go' : ''}">${({ low: L('Low', 'Bas'), medium: L('Medium', 'Moyen'), high: L('High', 'Élevé') })[v]}</button>`).join('')}</div>
<div class="row"><button type="button" class="go" data-close>▶ ${L('Continue', 'Continuer')}</button><button type="button" data-reset>${L('Default settings', 'Réglages par défaut')}</button></div>`, (card) => {
      card.querySelectorAll('[data-o]').forEach((el) => el.addEventListener(el.type === 'range' ? 'input' : 'change', () => { const k = el.dataset.o; O[k] = el.type === 'checkbox' ? el.checked : (k === 'hud' ? el.value : Number(el.value)); save(); apply(S); }));
      card.querySelectorAll('[data-ql]').forEach((b) => b.addEventListener('click', () => { if (!b.dataset.ql || b.tagName !== 'BUTTON') return; A.setQuality(b.dataset.ql); card.querySelectorAll('button[data-ql]').forEach((x) => x.classList.toggle('go', x === b)); }));
      card.querySelector('[data-reset]').addEventListener('click', () => { O = Object.assign({}, DEF); save(); apply(S); optionsPanel(A, S); });
    });
  }

  /* ---------------- ambience: refinery rumble, distant events ---------------- */
  const ambience = { src: null, gain: null, timer: 0 };
  function startAmbience(S) {
    const ac = S.audio; if (!ac || ac.state !== 'running' || ambience.src || ac.state === 'closed') return;
    try {
      const len = ac.sampleRate * 4, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
      const src = ac.createBufferSource(); src.buffer = b; src.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const g = ac.createGain(); g.gain.value = 0.035 * O.vol;
      src.connect(lp); lp.connect(g); g.connect(ac.destination); src.start(); ambience.src = src; ambience.gain = g; ambience.ac = ac;
      const event = () => {
        if (!ambience.src || ac.state !== 'running') return; const t = ac.currentTime, v = 0.02 * O.vol; const r = Math.random();
        const out = ac.createGain(); out.connect(ac.destination);
        if (r < 0.4) { // steam / air release far away
          const nb = ac.createBuffer(1, ac.sampleRate * 1.4, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.min(1, i / 2000) * (1 - i / nd.length);
          const s = ac.createBufferSource(); s.buffer = nb; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2800; s.connect(f); f.connect(out); out.gain.value = v * 1.2; s.start(t);
        } else if (r < 0.7) { // metal clank
          [180, 410, 960].forEach((fq, i) => { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = fq * (0.9 + Math.random() * 0.2); const g2 = ac.createGain(); o.connect(g2); g2.connect(out); g2.gain.setValueAtTime(v * (1 - i * 0.25), t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.start(t); o.stop(t + 0.5); });
        } else { // reversing vehicle beeps
          for (let k = 0; k < 3; k++) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 1050; const g2 = ac.createGain(); o.connect(g2); g2.connect(out); g2.gain.setValueAtTime(0, t + k * 0.6); g2.gain.linearRampToValueAtTime(v * 0.35, t + k * 0.6 + 0.02); g2.gain.linearRampToValueAtTime(0, t + k * 0.6 + 0.3); o.start(t + k * 0.6); o.stop(t + k * 0.6 + 0.32); }
        }
      };
      ambience.timer = setInterval(() => { if (Math.random() < 0.45) event(); }, 6000);
    } catch (e) { ambience.src = null; }
  }
  function stopAmbience() { clearInterval(ambience.timer); try { if (ambience.src) ambience.src.stop(); } catch (e) { /* stopped */ } ambience.src = null; ambience.gain = null; }

  /* ---------------- plant workers ---------------- */
  // Low-detail people in PPE (hard hat, hi-vis vest, glasses) walking set routes or working; they stop and look at you when you come close.
  window.CYFPS.world((A) => {
    const TH = A.THREE; if (!TH) return;
    const skinTones = [0xc68a66, 0x8d5a3b, 0xe0b090, 0xa8714f];
    function worker(i, hat, vest) {
      const g = A.group(); const skin = A.mat('npcskin' + i, { color: skinTones[i % 4], roughness: 0.7 }); const cloth = A.mat('npcov', { color: 0x1f3a6e, roughness: 0.85 }), boot = A.mat('npcboot', { color: 0x2a1e14, roughness: 0.8 });
      const vestM = A.mat('npcvest' + vest, { color: vest, roughness: 0.6, emissive: vest, emissiveIntensity: 0.08 }), refl = A.mat('npcrefl', { color: 0xdfe5ea, metalness: 0.6, roughness: 0.25 });
      const leg = (x) => { const p = A.group(x, 0.92, 0, g); A.mesh(new TH.CapsuleGeometry(0.092, 0.6, 4, 12), cloth, 0, -0.42, 0, p); A.box(0.13, 0.1, 0.28, boot, 0, -0.86, 0.04, p); return p; };
      const lL = leg(-0.1), lR = leg(0.1);
      A.box(0.38, 0.2, 0.24, cloth, 0, 0.96, 0, g); A.box(0.44, 0.56, 0.27, cloth, 0, 1.24, 0, g); A.box(0.46, 0.44, 0.29, vestM, 0, 1.27, 0, g); A.box(0.5, 0.1, 0.26, cloth, 0, 1.5, 0, g);
      [1.12, 1.33].forEach((y) => A.box(0.47, 0.035, 0.295, refl, 0, y, 0, g));
      const arm = (x) => { const p = A.group(x, 1.44, 0, g); A.mesh(new TH.CapsuleGeometry(0.072, 0.48, 4, 12), cloth, 0, -0.3, 0, p); A.sph(0.06, skin, 0, -0.62, 0, p); return p; };
      const aL = arm(-0.29), aR = arm(0.29);
      const head = A.group(0, 1.6, 0, g); A.box(0.1, 0.1, 0.1, skin, 0, -0.04, 0, head); A.sph(0.12, skin, 0, 0.1, 0, head);
      A.box(0.17, 0.035, 0.03, A.mat('npcglass', { color: 0x101418, metalness: 0.4, roughness: 0.1 }), 0, 0.12, 0.11, head);
      const hatM = A.mat('npchat' + hat, { color: hat, roughness: 0.35 }); const dome = A.mesh(new TH.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 0.16, 0, head); dome.scale.set(1, 0.9, 1.1); A.cyl(0.16, 0.16, 0.015, hatM, 0, 0.16, 0.02, head, 18);
      g.traverse((c) => { if (c.isMesh) { c.castShadow = c.geometry.type === 'BoxGeometry' || c.geometry.userData.rounded; c.receiveShadow = false; } });
      A.scene.add(g); return { g, lL, lR, aL, aR, head };
    }
    // routes in the open corridors (away from the mission benches); idle workers do a task in place
    const W = [
      { route: [[-26, -3.4], [6, -3.4]], hat: 0xffffff, vest: 0xff7a1a, speed: 1.05 },
      { route: [[25.5, 2.5], [25.5, 19.5], [29.5, 19.5], [29.5, 2.5]], hat: 0xf2c200, vest: 0xd8f000, speed: 0.95 },
      { idle: [27.5, -1.2, Math.PI], task: 'tablet', hat: 0x2f7fe0, vest: 0xff7a1a },
      { idle: [-29.4, 18.6, Math.PI * 0.75], task: 'radio', hat: 0xffffff, vest: 0xd8f000 }
    ];
    const P = A.player3; const tmp = new TH.Vector3();
    const ws = W.map((d, i) => { const w = worker(i, d.hat, d.vest); w.d = d; w.seg = 0; w.k = 0; w.ph = Math.random() * 6; if (d.idle) { w.g.position.set(d.idle[0], 0, d.idle[1]); w.g.rotation.y = d.idle[2]; } else w.g.position.set(d.route[0][0], 0, d.route[0][1]); return w; });
    A.worldFrame((A2, dt) => {
      const p = P(); if (!p) return;
      for (const w of ws) {
        const d = w.d; const near = Math.hypot(p.x - w.g.position.x, p.z - w.g.position.z) < 1.8;
        if (d.idle || near) {
          w.ph += dt * 1.2; const s = Math.sin(w.ph);
          w.lL.rotation.x += (0 - w.lL.rotation.x) * 0.2; w.lR.rotation.x += (0 - w.lR.rotation.x) * 0.2;
          if (d.task === 'tablet') { w.aL.rotation.x = -1.1; w.aR.rotation.x = -1.0 + s * 0.08; w.head.rotation.x = 0.35; }
          else if (d.task === 'radio') { w.aR.rotation.x = -2.4; w.aR.rotation.z = 0.5; w.aL.rotation.x = 0.1 * s; }
          else { w.aL.rotation.x *= 0.8; w.aR.rotation.x *= 0.8; }
          if (near) { tmp.set(p.x - w.g.position.x, 0, p.z - w.g.position.z); const want = Math.atan2(tmp.x, tmp.z) - w.g.rotation.y; w.head.rotation.y += (Math.atan2(Math.sin(want), Math.cos(want)) * 0.8 - w.head.rotation.y) * 0.1; w.head.rotation.x *= 0.9; }
          else w.head.rotation.y *= 0.95;
          continue;
        }
        const r = d.route, a = r[w.seg], b = r[(w.seg + 1) % r.length]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        w.k += dt * d.speed / len; if (w.k >= 1) { w.k = 0; w.seg = (w.seg + 1) % r.length; continue; }
        w.g.position.set(a[0] + (b[0] - a[0]) * w.k, 0, a[1] + (b[1] - a[1]) * w.k);
        const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); let dy = yaw - w.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); w.g.rotation.y += dy * Math.min(1, dt * 6);
        w.ph += dt * d.speed * 5.2; const s = Math.sin(w.ph);
        w.lL.rotation.x = s * 0.5; w.lR.rotation.x = -s * 0.5; w.aL.rotation.x = -s * 0.4; w.aR.rotation.x = s * 0.4; w.aR.rotation.z = 0; w.g.position.y = Math.abs(Math.cos(w.ph)) * 0.025; w.head.rotation.y *= 0.9; w.head.rotation.x = 0;
      }
    });
  });

  /* ---------------- tutorial: training yard ---------------- */
  window.CYFPS.mission({
    id: 'tutorial', group: 'START', dept: 'START', aiMethod: 'OTH', icon: '🎓', spawn: [0, 3.2, Math.PI], ordered: false,
    title: ['Training yard — learn the controls in 5 minutes', 'Aire d’entraînement — apprendre les commandes en 5 minutes'],
    desc: ['Look, walk, wear PPE, pick up, use, swap hands, put down, examine, record a finding and submit a report. Start here.', 'Regarder, marcher, porter les EPI, prendre, utiliser, changer de main, poser, examiner, enregistrer un constat et envoyer un rapport. Commencez ici.'],
    brief: ['A short guided exercise in the open yard. Every action used in the real missions is practised once, with the instructions on screen.', 'Un court exercice guidé dans la cour. Chaque action des vraies missions est pratiquée une fois, avec les consignes à l’écran.'],
    procedure: ['CYCLOPS onboarding exercise (no code requirement)', 'Exercice de prise en main CYCLOPS (sans exigence de code)'],
    safety: [{ id: 'ppe', t: ['Wear PPE from the rack', 'Porter les EPI du râtelier'], why: ['PPE always comes first on site.', 'Sur site, les EPI passent toujours en premier.'] }],
    objectives: [
      { id: 'look', t: ['Look around with the mouse (or drag on a phone)', 'Regarder autour avec la souris (ou glisser sur téléphone)'], hint: ['Click in the view, then move the mouse. Esc frees the mouse.', 'Cliquez dans la vue, puis bougez la souris. Échap libère la souris.'] },
      { id: 'walk', t: ['Walk to the green circle', 'Marcher jusqu’au cercle vert'], hint: ['W A S D (Z Q S D on AZERTY) or the joystick. Shift to go faster.', 'W A S D (Z Q S D en AZERTY) ou le joystick. Maj pour aller plus vite.'] },
      { id: 'ppe2', t: ['Put on your PPE at the rack (E)', 'Mettre les EPI au râtelier (E)'], hint: ['Look at the PPE rack and press E.', 'Regardez le râtelier EPI et appuyez sur E.'] },
      { id: 'pick', t: ['Pick up the flashlight on the table (E)', 'Prendre la lampe sur la table (E)'], hint: ['Aim at the yellow flashlight, press E: it goes in your right hand and on your tool belt.', 'Visez la lampe jaune, appuyez sur E : elle va dans la main droite et sur la ceinture.'] },
      { id: 'on', t: ['Switch it on (left click)', 'L’allumer (clic gauche)'], hint: ['Left click uses the tool in your right hand.', 'Le clic gauche utilise l’outil de la main droite.'] },
      { id: 'swap', t: ['Move it to your left hand (X)', 'La passer dans la main gauche (X)'], hint: ['X swaps your hands: the left hand holds a lamp while the right hand works.', 'X change de main : la main gauche tient une lampe pendant que la droite travaille.'] },
      { id: 'place', t: ['Put it down on the blue mark (G)', 'La poser sur le repère bleu (G)'], hint: ['Look at the blue mark on the second table and press G.', 'Regardez le repère bleu sur la deuxième table et appuyez sur G.'] },
      { id: 'exam', t: ['Pick up the ruler and examine it (F)', 'Prendre le réglet et l’examiner (F)'], hint: ['E to take it, F to bring it in front of your eyes, the mouse turns it, F again to stop.', 'E pour le prendre, F pour l’amener devant les yeux, la souris le tourne, F à nouveau pour arrêter.'] },
      { id: 'find', t: ['Look at the red mark on the test plate and record it (R)', 'Regarder le repère rouge sur la plaque et l’enregistrer (R)'], hint: ['Aim at the red mark, press R, choose "Marked spot", decision "Record", then save.', 'Visez le repère rouge, appuyez sur R, choisissez « Repère marqué », décision « À enregistrer », puis enregistrez.'] }
    ],
    findingTypes: [['mark', ['Marked spot', 'Repère marqué']], ['other', ['Something else', 'Autre chose']]],
    conclusions: [['done', ['Exercise completed: one marked spot recorded', 'Exercice terminé : un repère enregistré']], ['none', ['Nothing found', 'Rien trouvé']]],
    conclusion: () => 'done',
    sheet: () => `<p class="note">${L('Getting started exercise: no score counts towards a qualification.', 'Exercice de prise en main : aucun score ne compte pour une qualification.')}</p>`,
    truth() { return this.st ? [{ label: ['Red mark on the test plate', 'Repère rouge sur la plaque d’essai'], pos: this.st.markPos, r: 0.18, type: 'mark', decision: ['record', 'accept'], why: ['Recording a finding exactly where it is lets anyone find it again.', 'Enregistrer un constat exactement à son emplacement permet à chacun de le retrouver.'] }] : []; },
    setup(A) {
      const TH = A.THREE, L2 = A.L; const st = this.st = { yaw0: null, turned: 0 };
      const tbl = (x, z) => { const g = A.group(x, 0, z); A.box(1.2, 0.05, 0.6, A.mat('table'), 0, 0.88, 0, g); [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].forEach(([a, b]) => A.box(0.05, 0.86, 0.05, A.mat('dark'), a, 0.43, b, g)); A.add(g); A.solid(g); A.surface(g); return g; };
      // green circle
      const ring = A.mesh(new TH.RingGeometry(0.45, 0.6, 40), A.mat('tutring', { color: 0x22cc66, emissive: 0x118833, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }), 0, 0.02, 5.6); ring.rotation.x = -Math.PI / 2; ring.castShadow = false; A.add(ring);
      // PPE rack
      const rack = A.group(1.9, 0, 6.6); A.box(0.06, 1.7, 0.06, A.mat('dark'), -0.4, 0.85, 0, rack); A.box(0.06, 1.7, 0.06, A.mat('dark'), 0.4, 0.85, 0, rack); A.box(0.9, 0.05, 0.3, A.mat('dark'), 0, 1.3, 0, rack); A.box(0.86, 1.1, 0.03, A.mat('paintgrey'), 0, 0.95, -0.1, rack);
      const hat = A.mesh(new TH.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), A.mat('yellow'), -0.2, 1.33, 0, rack); hat.castShadow = false; A.box(0.3, 0.4, 0.04, A.mat('orange'), 0.2, 1.05, 0.05, rack);
      const sign = A.label(L2('PPE', 'EPI'), 0.5, 0.18, { bg: '#1f6fe0', fg: '#fff', size: 120 }); sign.position.set(0, 1.62, 0.04); rack.add(sign); rack.rotation.y = -Math.PI / 2; A.add(rack); A.solid(rack);
      A.target({ id: 'ppe', name: ['PPE rack', 'Râtelier EPI'], obj: rack, act: { label: () => (A.isSafe('ppe') ? L2('PPE worn', 'EPI portés') : L2('Put on helmet, gloves, glasses', 'Mettre casque, gants, lunettes')), fn: (A2) => { A2.safe('ppe'); A2.setGloves(true); A2.done('ppe2'); } } });
      // tables, flashlight, ruler, blue slot
      tbl(0, 8.2); tbl(-1.6, 8.2);
      A.flashlight({ at: [0.2, 0.93, 8.2] });
      const slot = A.box(0.3, 0.004, 0.2, A.mat('slotb', { color: 0x3d7bd5, transparent: true, opacity: 0.7 }), -1.6, 0.912, 8.2); A.add(slot);
      A.target({ id: 'slot', name: ['Blue mark', 'Repère bleu'], obj: slot, slot: [-1.6, 0.91, 8.2], slotRot: 0, accepts: (it) => it.id === 'flash', onPlace: (A2) => { A2.done('place'); } });
      const rg = A.group(); A.box(0.3, 0.003, 0.025, A.mat('steel'), 0, 0.0015, 0, rg); for (let i = 0; i <= 30; i++) A.box(0.0012, 0.0006, i % 10 === 0 ? 0.012 : 0.006, A.mat('black'), -0.15 + i * 0.01, 0.0033, -0.006, rg);
      A.item({ id: 'ruler', name: ['Steel ruler 300 mm', 'Réglet acier 300 mm'], obj: rg, at: [-0.3, 0.93, 8.1], grip: { p: [0, 0, -0.08], r: [0.2, 1.3, 0] }, info: ['A 300 mm steel ruler: measure indication length and position from a reference mark.', 'Réglet acier de 300 mm : mesurer la longueur et la position d’une indication depuis un repère.'] });
      // test plate with a red mark
      const plate = A.box(1.0, 0.7, 0.04, A.mat('paintgrey'), 0, 1.1, 10.4); A.add(plate); A.solid(plate); A.surface(plate);
      A.add(A.box(0.06, 1.1, 0.06, A.mat('dark'), -0.45, 0.55, 10.45)); A.add(A.box(0.06, 1.1, 0.06, A.mat('dark'), 0.45, 0.55, 10.45));
      const mark = A.mesh(new TH.CircleGeometry(0.035, 24), A.mat('tutred', { color: 0xe0302a, emissive: 0x400000 }), 0.18, 1.18, 10.378); mark.rotation.y = Math.PI; mark.castShadow = false; A.add(mark);
      st.markPos = new TH.Vector3(0.18, 1.18, 10.378);
      A.target({ id: 'plate', name: ['Test plate', 'Plaque d’essai'], obj: plate });
      A.frame((A2, dt) => {
        const p = A2.player; if (st.yaw0 == null) st.yaw0 = p.yaw; st.turned += Math.abs(p.yaw - (st.lastYaw == null ? p.yaw : st.lastYaw)); st.lastYaw = p.yaw;
        if (!A2.isDone('look') && st.turned > 1.2) A2.done('look');
        if (!A2.isDone('walk') && A2.isDone('look') && Math.hypot(p.x - 0, p.z - 5.6) < 0.7) A2.done('walk');
        const R = A2.heldIn('R'), Lh = A2.heldIn('L');
        if (!A2.isDone('pick') && ((R && R.id === 'flash') || (Lh && Lh.id === 'flash'))) A2.done('pick');
        if (!A2.isDone('on') && A2.isDone('pick') && A2.flashOn()) A2.done('on');
        if (!A2.isDone('swap') && A2.isDone('on') && Lh && Lh.id === 'flash') A2.done('swap');
        if (!A2.isDone('exam') && A2.isDone('place') && window.CYFPS._.S.examine && window.CYFPS._.S.examine.id === 'ruler') A2.done('exam');
        ring.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 300);
      });
    },
    onFinding(A, f) { if (f.pos && this.st && f.pos.distanceTo(this.st.markPos) < 0.2) A.done('find'); }
  });

  /* ---------------- top-down plan (replay and report sketch) ---------------- */
  function plan(S, cv, opt = {}) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height; const pts = S.path || [];
    let x0 = -33, x1 = 33, z0 = -23, z1 = 23;
    if (opt.fit && pts.length) { const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]); (opt.marks || []).forEach((m) => { xs.push(m.x); zs.push(m.z); }); x0 = Math.min(...xs) - 4; x1 = Math.max(...xs) + 4; z0 = Math.min(...zs) - 4; z1 = Math.max(...zs) + 4; }
    const k = Math.min(W / (x1 - x0), H / (z1 - z0)); const ox = (W - (x1 - x0) * k) / 2, oz = (H - (z1 - z0) * k) / 2;
    const X = (x) => ox + (x - x0) * k, Z = (z) => oz + (z - z0) * k;
    g.fillStyle = opt.light ? '#ffffff' : '#0a1422'; g.fillRect(0, 0, W, H);
    g.strokeStyle = opt.light ? 'rgba(0,40,90,.08)' : 'rgba(120,170,255,.08)'; for (let x = Math.ceil(x0 / 2) * 2; x <= x1; x += 2) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); } for (let z = Math.ceil(z0 / 2) * 2; z <= z1; z += 2) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(W, Z(z)); g.stroke(); }
    for (const s of S.solids || []) { if (s.x1 - s.x0 > 60 || s.z1 - s.z0 > 60) continue; g.fillStyle = opt.light ? (s.y1 > 2.5 ? '#9fb2c8' : '#c9d5e3') : (s.y1 > 2.5 ? '#4f6d93' : '#2c4566'); g.fillRect(X(s.x0), Z(s.z0), Math.max(1, (s.x1 - s.x0) * k), Math.max(1, (s.z1 - s.z0) * k)); }
    return { g, X, Z, k };
  }
  function drawPath(S, ctx, upto, light) {
    const { g, X, Z } = ctx; const pts = S.path || []; const n = upto == null ? pts.length : Math.min(pts.length, upto);
    g.strokeStyle = light ? '#1f6fe0' : '#3aa0ff'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < n; i++) { const [x, z] = pts[i]; i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)); } g.stroke();
    return n ? pts[n - 1] : null;
  }

  /* ---------------- replay ---------------- */
  function replay(A, S) {
    const log = (S.log || []).filter((e) => e.kind !== 'pick'); const total = Math.max(1, ...(S.log || []).map((e) => e.t), (S.path || []).length * 0.5);
    const C = COL(); const kindName = { done: L('Step done', 'Étape faite'), mistake: L('Mistake', 'Erreur'), finding: L('Finding', 'Constat'), safe: L('Safety', 'Sécurité'), start: L('Start', 'Début'), report: L('Report', 'Rapport'), help: L('Help', 'Aide') };
    A.panel(`<h2>${L('Replay of my inspection', 'Revoir mon inspection')}</h2><p class="note">${L('Your path through the plant and every step, mistake and finding in time order. Click an event to jump to it.', 'Votre trajet dans l’installation et chaque étape, erreur et constat dans l’ordre. Cliquez sur un événement pour y aller.')}</p>
<div class="cyfps-rp"><div><canvas width="720" height="500"></canvas><div class="ctl"><button type="button" data-play>▶</button><input type="range" min="0" max="${Math.ceil(total * 10)}" value="${Math.ceil(total * 10)}" data-t><span data-tt></span><select data-sp><option value="2">×2</option><option value="5" selected>×5</option><option value="10">×10</option></select></div></div>
<div><ol>${log.map((e, i) => `<li data-i="${i}"><span>${Math.floor(e.t / 60)}:${String(Math.floor(e.t % 60)).padStart(2, '0')}</span><i style="background:${C[e.kind] || '#888'}"></i><span><b>${esc(kindName[e.kind] || e.kind)}</b> · ${esc(e.text)}${e.why ? `<br><span class="note">${esc(e.why)}</span>` : ''}</span></li>`).join('')}</ol><div class="shot" data-shot></div></div></div>
<div class="row"><button type="button" class="go" data-back>← ${L('Back to my results', 'Retour à mes résultats')}</button></div>`, (card) => {
      card.querySelector('[data-back]').addEventListener('click', () => window.CYFPS._.results());
      const cv = card.querySelector('canvas'), rng = card.querySelector('[data-t]'), tt = card.querySelector('[data-tt]'), shot = card.querySelector('[data-shot]');
      let playing = false, raf = 0, last = 0;
      const draw = () => {
        const t = Number(rng.value) / 10; const ctx = plan(S, cv, { fit: true, marks: log }); const cur = drawPath(S, ctx, Math.round(t / 0.5) + 1);
        for (const e of log) { if (e.t > t) continue; ctx.g.fillStyle = C[e.kind] || '#888'; ctx.g.beginPath(); ctx.g.arc(ctx.X(e.x), ctx.Z(e.z), e.kind === 'mistake' || e.kind === 'finding' ? 6 : 4, 0, Math.PI * 2); ctx.g.fill(); }
        if (cur) { ctx.g.fillStyle = '#ffffff'; ctx.g.beginPath(); ctx.g.arc(ctx.X(cur[0]), ctx.Z(cur[1]), 6, 0, Math.PI * 2); ctx.g.fill(); }
        tt.textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
        const lastEv = log.filter((e) => e.t <= t).pop(); card.querySelectorAll('li').forEach((li) => li.classList.toggle('on', lastEv && Number(li.dataset.i) === log.indexOf(lastEv)));
      };
      const loop = (now) => { if (!playing || !card.isConnected) return; const dt = last ? (now - last) / 1000 : 0; last = now; rng.value = String(Math.min(Number(rng.max), Number(rng.value) + dt * 10 * Number(card.querySelector('[data-sp]').value))); draw(); if (Number(rng.value) >= Number(rng.max)) { playing = false; card.querySelector('[data-play]').textContent = '▶'; return; } raf = requestAnimationFrame(loop); };
      card.querySelector('[data-play]').addEventListener('click', (e) => { playing = !playing; e.currentTarget.textContent = playing ? '❚❚' : '▶'; if (playing) { if (Number(rng.value) >= Number(rng.max)) rng.value = '0'; last = 0; raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); });
      rng.addEventListener('input', draw);
      card.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => { const e = log[Number(li.dataset.i)]; rng.value = String(Math.ceil(e.t * 10)); draw(); shot.innerHTML = e.img ? `<img alt="" src="${e.img}">` : ''; }));
      draw();
    });
  }

  /* ---------------- AQCS-style report (print / save as PDF) ---------------- */
  const LOGO = '<svg viewBox="0 0 46 28" width="46" height="28" aria-hidden="true"><path d="M2 14 Q23 -6 44 14 Q23 34 2 14Z" fill="none" stroke="#0b2a55" stroke-width="3"/><circle cx="23" cy="14" r="8" fill="#1f6fe0"/><circle cx="23" cy="14" r="3.5" fill="#06101f"/><circle cx="25.5" cy="11.5" r="1.6" fill="#fff"/></svg>';
  function reportHtml(A, S, R) {
    const m = R.m, d = new Date(); const pad = (n) => String(n).padStart(2, '0');
    const no = `CY-${m.dept}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    const typeName = (id) => T2(((m.findingTypes || []).find((t) => t[0] === id) || [0, id])[1]);
    const decs = m.decisions || [['accept', ['Acceptable per the job sheet', 'Acceptable selon la fiche']], ['record', ['Record and monitor', 'À enregistrer et surveiller']], ['further', ['Further evaluation required', 'Évaluation complémentaire requise']], ['reject', ['Reject / remove from service per the procedure', 'Rejet / retrait du service selon la procédure']]];
    const decName = (id) => T2((decs.find((t) => t[0] === id) || [0, id])[1]);
    const used = [...S.used].map((id) => S.items.get(id)).filter(Boolean).map((it) => T2(it.name));
    const concl = S.report && S.report.conclusion ? T2(((m.conclusions || []).find((c) => c[0] === S.report.conclusion) || [0, S.report.conclusion])[1]) : '—';
    const fields = S.report && S.report.fields ? Object.entries(S.report.fields) : [];
    const sk = document.createElement('canvas'); sk.width = 900; sk.height = 560; const ctx = plan(S, sk, { fit: true, light: true, marks: S.findings.filter((f) => f.pos).map((f) => ({ x: f.pos.x, z: f.pos.z })) }); drawPath(S, ctx, null, true);
    S.findings.forEach((f) => { if (!f.pos) return; ctx.g.fillStyle = '#e0302a'; ctx.g.beginPath(); ctx.g.arc(ctx.X(f.pos.x), ctx.Z(f.pos.z), 9, 0, Math.PI * 2); ctx.g.fill(); ctx.g.fillStyle = '#fff'; ctx.g.font = 'bold 12px Arial'; ctx.g.textAlign = 'center'; ctx.g.fillText(String(f.n), ctx.X(f.pos.x), ctx.Z(f.pos.z) + 4); });
    ctx.g.fillStyle = '#0b2a55'; ctx.g.font = '13px Arial'; ctx.g.textAlign = 'left'; ctx.g.fillText(L('N ↑ · blue = inspector path · red = findings · grid 2 m', 'N ↑ · bleu = trajet de l’inspecteur · rouge = constats · grille 2 m'), 12, 20);
    const sketch = sk.toDataURL('image/png');
    const rows = (pairs) => pairs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('');
    const catRows = R.cats.map(([c, v]) => `<tr><td>${esc(T2(CATN[c] || c))}</td><td><div class="bar"><i style="width:${v}%"></i></div></td><td>${v} %</td></tr>`).join('');
    return `<!DOCTYPE html><html lang="${L('en', 'fr')}"><head><meta charset="utf-8"><title>${esc(no)}</title><style>
@page { size: A4; margin: 14mm 12mm 16mm; }
* { box-sizing: border-box; } body { font: 10.5pt/1.4 Arial, Helvetica, sans-serif; color: #111; margin: 0; }
header { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid #0b2a55; padding-bottom: 8px; } header .t { flex: 1; } header b { font-size: 15pt; color: #0b2a55; letter-spacing: .04em; } header small { display: block; color: #445; }
header .no { text-align: right; font-size: 9pt; } header .no b { font-size: 11pt; letter-spacing: 0; }
.wm { position: fixed; top: 42%; left: 0; right: 0; text-align: center; font: 700 54pt Arial; color: rgba(200,30,30,.07); transform: rotate(-24deg); pointer-events: none; }
h2 { font-size: 11pt; background: #0b2a55; color: #fff; padding: 4px 8px; margin: 14px 0 6px; letter-spacing: .03em; }
table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #b7c2d0; padding: 4px 6px; text-align: left; vertical-align: top; } th { background: #eef2f7; width: 30%; font-weight: 600; }
.grid th { width: auto; } .ok { color: #126b33; font-weight: 700; } .ko { color: #a11b12; font-weight: 700; }
.shots { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .shots figure { margin: 0; border: 1px solid #b7c2d0; } .shots img { width: 100%; display: block; } .shots figcaption { font-size: 8.5pt; padding: 3px 5px; }
.bar { height: 7px; background: #e3e8ef; } .bar i { display: block; height: 100%; background: #1f6fe0; }
.sig { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-top: 10px; } .sig div { border: 1px solid #b7c2d0; height: 70px; padding: 4px 6px; font-size: 9pt; color: #445; }
footer { margin-top: 14px; font-size: 8.5pt; color: #556; border-top: 1px solid #b7c2d0; padding-top: 6px; }
.sketch img { width: 100%; border: 1px solid #b7c2d0; } section { break-inside: avoid; }
</style></head><body><div class="wm">${L('TRAINING – SIMULATED', 'FORMATION – SIMULÉ')}</div>
<header>${LOGO}<div class="t"><b>AQCS</b><small>Algerian Quality Consulting &amp; Service · CYCLOPS</small><small>${L('Inspection report — training exercise', 'Rapport d’inspection — exercice de formation')}</small></div><div class="no">${L('Report no.', 'Rapport n°')}<br><b>${esc(no)}</b><br>${d.toLocaleDateString(L('en-GB', 'fr-FR'))} ${pad(d.getHours())}:${pad(d.getMinutes())}</div></header>
<section><h2>1. ${L('General information', 'Informations générales')}</h2><table>${rows([
      [L('Client / site', 'Client / site'), esc(L('AQCS training — CYCLOPS virtual plant (simulated)', 'Formation AQCS — installation virtuelle CYCLOPS (simulée)'))],
      [L('Object inspected', 'Objet contrôlé'), esc(T2(m.title))], [L('Department / method', 'Département / méthode'), esc(m.dept)],
      [L('Procedure', 'Procédure'), esc(T2(m.procedure || ''))], [L('Inspector', 'Inspecteur'), esc(S.user || '—')],
      [L('Guidance level · duration', 'Niveau d’accompagnement · durée'), `${esc(R.level)} · ${Math.floor(R.elapsed / 60)} min ${R.elapsed % 60} s`]])}</table></section>
<section><h2>2. ${L('Equipment used', 'Matériel utilisé')}</h2><p>${esc(used.join(', ') || '—')}</p></section>
<section><h2>3. ${L('Safety and conditions', 'Sécurité et conditions')}</h2><table class="grid"><tr><th>${L('Check', 'Vérification')}</th><th>${L('Status', 'État')}</th></tr>${(m.safety || []).map((s) => `<tr><td>${esc(T2(s.t))}</td><td class="${S.safe.has(s.id) ? 'ok' : 'ko'}">${S.safe.has(s.id) ? L('Done', 'Fait') : L('Not done', 'Non fait')}</td></tr>`).join('') || `<tr><td colspan="2">—</td></tr>`}</table></section>
<section><h2>4. ${L('Findings', 'Constats')} (${S.findings.length})</h2>${S.findings.length ? `<table class="grid"><tr><th>#</th><th>${L('Location', 'Emplacement')}</th><th>${L('Type', 'Type')}</th><th>${L('Size / value', 'Taille / valeur')}</th><th>${L('Decision', 'Décision')}</th><th>${L('Note', 'Note')}</th></tr>${S.findings.map((f) => `<tr><td>${f.n}</td><td>${esc(f.where)}</td><td>${esc(typeName(f.type))}</td><td>${esc(f.value)} ${esc(f.unit)}</td><td>${esc(decName(f.decision))}</td><td>${esc(f.note || '')}</td></tr>`).join('')}</table>` : `<p>${L('No recordable indication.', 'Aucune indication à enregistrer.')}</p>`}
${S.findings.some((f) => f.img) ? `<div class="shots">${S.findings.filter((f) => f.img).map((f) => `<figure><img alt="" src="${f.img}"><figcaption>#${f.n} — ${esc(typeName(f.type))} · ${esc(f.where)}</figcaption></figure>`).join('')}</div>` : ''}</section>
<section class="sketch"><h2>5. ${L('Location sketch', 'Croquis de localisation')}</h2><img alt="" src="${sketch}"></section>
${fields.length ? `<section><h2>6. ${L('Method data', 'Données de la méthode')}</h2><table>${rows(fields.map(([k, v]) => [k, esc(v === true ? L('yes', 'oui') : v === false ? L('no', 'non') : v)]))}</table></section>` : ''}
<section><h2>7. ${L('Observations and conclusion', 'Observations et conclusion')}</h2><table>${rows([[L('Observations', 'Observations'), esc((S.report && S.report.observations) || '—').replace(/\n/g, '<br>')], [L('Conclusion', 'Conclusion'), `<b>${esc(concl)}</b>`]])}</table></section>
<section><h2>8. ${L('Training assessment', 'Évaluation de formation')}</h2><p><b>${L('Score', 'Score')}: ${R.pct} %</b> · ${L('AI instructor opened', 'Instructeur IA ouvert')}: ${R.hints}×</p><table class="grid">${catRows}</table>
${R.bad.length ? `<p><b>${L('Mistakes', 'Erreurs')}</b></p><ul>${R.bad.map((b) => `<li>${esc(b.t)}${b.why ? ` — <i>${esc(b.why)}</i>` : ''}</li>`).join('')}</ul>` : `<p class="ok">${L('No mistake recorded.', 'Aucune erreur enregistrée.')}</p>`}
${(S.log || []).some((e) => e.kind === 'mistake' && e.img) ? `<div class="shots">${S.log.filter((e) => e.kind === 'mistake' && e.img).slice(0, 6).map((e) => `<figure><img alt="" src="${e.img}"><figcaption>⚠ ${esc(e.text)}</figcaption></figure>`).join('')}</div>` : ''}</section>
<section><h2>9. ${L('Signatures', 'Signatures')}</h2><div class="sig"><div>${L('Inspector (trainee)', 'Inspecteur (stagiaire)')}<br>${esc(S.user || '')}</div><div>${L('Reviewer — AQCS Level II / III', 'Vérificateur — AQCS niveau II / III')}</div><div>${L('Date and stamp', 'Date et cachet')}</div></div></section>
<footer>${L('CYCLOPS training simulation. All readings, signals, indications and job-sheet limits are simulated exercise values, not real measurements and not code requirements. This document is a training record: it is not an inspection certificate, a qualification or a certification. Real acceptance comes from the applicable code, standard and approved AQCS procedure.', 'Simulation de formation CYCLOPS. Toutes les mesures, signaux, indications et limites des fiches sont des valeurs d’exercice simulées, pas des mesures réelles ni des exigences du code. Ce document est un relevé de formation : ce n’est ni un certificat d’inspection, ni une qualification, ni une certification. L’acceptation réelle vient du code, de la norme et de la procédure AQCS approuvée applicables.')}</footer>
</body></html>`;
  }
  function printReport(A, S, R) {
    const html = reportHtml(A, S, R);
    const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    (S.ui && S.ui.dlg ? S.ui.dlg : document.body).appendChild(f);
    const d = f.contentDocument; d.open(); d.write(html); d.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { A.toast(L('Printing is not available here.', 'L’impression n’est pas disponible ici.'), 'bad'); } setTimeout(() => f.remove(), 60000); };
    const imgs = [...d.images]; let left = imgs.length; if (!left) setTimeout(go, 50); else imgs.forEach((im) => { if (im.complete) { if (--left === 0) setTimeout(go, 50); } else im.onload = im.onerror = () => { if (--left === 0) setTimeout(go, 50); }; });
    return html;
  }

  /* ---------------- performance meter ---------------- */
  const meter = { n: 0, acc: 0, t: 0 };
  window.CYFPS.world((A) => {
    A.worldFrame(() => {
      if (!O.fps) return; const now = performance.now(); if (meter.last) { meter.acc += now - meter.last; meter.n++; } meter.last = now;
      if (now - meter.t < 500 || !meter.n) return; meter.t = now; const ms = meter.acc / meter.n; meter.acc = 0; meter.n = 0;
      const S = window.CYFPS._.S, el = S.ui && S.ui.body.querySelector('.cyfps-fpsm'); if (!el) return; const i = window.CYFPS._.info() || { calls: 0 };
      el.textContent = `${Math.round(1000 / ms)} fps · ${ms.toFixed(1)} ms · ${A.qualityLevel()} · ${i.calls} draws`;
    });
  });

  /* ---------------- hooks called by the engine ---------------- */
  window.CYFPS_PRO = {
    onOpen(A, S) {
      style(); apply(S);
      const btns = S.ui.body.querySelector('.cyfps-btns');
      if (btns && !btns.querySelector('[data-pro="opt"]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.pro = 'opt'; b.title = L('Options (O)', 'Options (O)'); b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>'; b.addEventListener('click', () => optionsPanel(A, S)); btns.insertBefore(b, btns.lastElementChild); }
      const kd = (e) => {
        if (!S.ui || S.panel || !S.mission || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) || e.repeat) return;
        if (e.code === 'KeyV') { O.hud = { full: 'minimal', minimal: 'off', off: 'full' }[O.hud] || 'full'; save(); apply(S); A.toast(L('Screen information: ', 'Informations à l’écran : ') + ({ full: L('full', 'complètes'), minimal: L('minimal', 'minimales'), off: L('hidden (V to show)', 'masquées (V pour afficher)') })[O.hud]); }
        else if (e.code === 'KeyP') { O.fps = !O.fps; save(); apply(S); }
        else if (e.code === 'KeyO') optionsPanel(A, S);
      };
      window.addEventListener('keydown', kd); S.proUnbind = () => window.removeEventListener('keydown', kd);
      clearInterval(S.ambT); S.ambT = setInterval(() => startAmbience(S), 1000);
    },
    onClose(A, S) { if (S.proUnbind) S.proUnbind(); clearInterval(S.ambT); stopAmbience(); },
    onResults(A, S, card, R) {
      const box = card.querySelector('[data-pro]'); if (!box || !R) return;
      box.innerHTML = `<div class="row"><button type="button" class="go" data-pdf>📄 ${L('AQCS report — print / save as PDF', 'Rapport AQCS — imprimer / enregistrer en PDF')}</button><button type="button" data-replay>▶ ${L('Replay my inspection', 'Revoir mon inspection')}</button></div>`;
      box.querySelector('[data-pdf]').addEventListener('click', () => printReport(A, S, R));
      box.querySelector('[data-replay]').addEventListener('click', () => { replay(A, S); });
    },
    options: (A, S) => optionsPanel(A, S), reportHtml, replay, opts: () => O
  };
}());
