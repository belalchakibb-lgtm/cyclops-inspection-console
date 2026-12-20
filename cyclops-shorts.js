/* CYCLOPS one-minute lessons: short vertical animated lessons, one idea each, that you swipe through. Five spoken
   sentences (subtitles always shown; timed subtitles when the device has no voice), then one question whose answer
   feeds "My coach". Drawings are illustrations, not to scale. Works offline.
   window.CYSHORTS = { open(id), LESSONS } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;

  /* ---------- drawing helpers: every scene is drawn on a 360 × 640 page, between y = 110 and y = 420 ---------- */
  const C = { steel: '#8b97a8', dark: '#0b1226', text: '#eef3ff', mut: '#a9b8dd', blue: '#3da9ff', red: '#ff5a5f', green: '#42d392', gold: '#ffc857', violet: '#9d65ff' };
  function steel(g, x, y, w, h) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#aab4c2'); gr.addColorStop(0.12, '#8c98a9'); gr.addColorStop(1, '#5d6879'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  function txt(g, s, x, y, o = {}) { g.save(); g.globalAlpha *= o.a == null ? 1 : o.a; g.font = `${o.w || 700} ${o.s || 16}px system-ui, sans-serif`; g.textAlign = o.al || 'center'; g.fillStyle = o.c || C.text; g.fillText(s, x, y); g.restore(); }
  function line(g, pts, c, w, dash) { g.save(); g.strokeStyle = c; g.lineWidth = w || 2; g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.restore(); }
  function arrow(g, x1, y1, x2, y2, c, w) { line(g, [[x1, y1], [x2, y2]], c, w || 3); const a = Math.atan2(y2 - y1, x2 - x1), s = 6 + (w || 3); g.fillStyle = c; g.beginPath(); g.moveTo(x2 + Math.cos(a) * 3, y2 + Math.sin(a) * 3); g.lineTo(x2 - s * Math.cos(a - 0.5), y2 - s * Math.sin(a - 0.5)); g.lineTo(x2 - s * Math.cos(a + 0.5), y2 - s * Math.sin(a + 0.5)); g.fill(); }
  function dot(g, x, y, r, c, a) { g.save(); if (a != null) g.globalAlpha *= a; g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); g.restore(); }
  function glow(g, x, y, r, c, a) { g.save(); g.globalAlpha *= a == null ? 1 : a; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
  function fade(g, a, f) { if (a <= 0) return; g.save(); g.globalAlpha *= clamp(a, 0, 1); f(); g.restore(); }
  function box(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  // on(n): 0 before beat n, grows during it, 1 after. only(n): visible during beat n.
  // Each scene: draw(g, b, p, t): b = beat number, p = 0→1 at the start of the beat, t = seconds.
  const on = (b, p, n) => (b > n ? 1 : b === n ? p : 0);

  const CRACK = [[180, 200], [177, 222], [183, 244], [178, 268], [182, 290], [180, 312]];
  const LESSONS = [
    { id: 'pt-capillarity', area: 'PT', icon: '🧪', t: ['How dye finds a crack', 'Comment le colorant trouve une fissure'],
      beats: [
        ['A crack at the surface can be thinner than a hair. Your eyes can miss it.', 'Une fissure en surface peut être plus fine qu’un cheveu. Vos yeux peuvent la manquer.'],
        ['So we spread a coloured liquid. It goes into the crack by itself, like water in a very narrow tube. This is capillarity.', 'On étale donc un liquide coloré. Il entre tout seul dans la fissure, comme l’eau dans un tube très fin. C’est la capillarité.'],
        ['Then we wait. The procedure gives the time. If it is too short, the crack does not fill.', 'Ensuite on attend. La procédure donne le temps. S’il est trop court, la fissure ne se remplit pas.'],
        ['We clean the surface gently. The liquid inside the crack stays there.', 'On nettoie la surface doucement. Le liquide dans la fissure y reste.'],
        ['The white developer pulls the liquid back out, like blotting paper. The invisible crack becomes a clear red line.', 'Le révélateur blanc fait ressortir le liquide, comme un buvard. La fissure invisible devient une ligne rouge bien visible.']],
      q: { q: ['What happens if the penetration time is too short?', 'Que se passe-t-il si le temps de pénétration est trop court ?'], o: [['The crack may not fill and stay invisible', 'La fissure peut ne pas se remplir et rester invisible'], ['The part rusts', 'La pièce rouille'], ['The red line becomes too wide', 'La ligne rouge devient trop large']], a: 0, why: ['No liquid in the crack means nothing for the developer to pull out.', 'Sans liquide dans la fissure, le révélateur n’a rien à faire ressortir.'] },
      go: () => window.CYHOME.go('pt'),
      draw(g, b, p, t) {
        steel(g, 30, 200, 300, 170);
        line(g, CRACK, C.dark, 5);
        const fill = b === 1 ? p * 0.45 : b === 2 ? 0.45 + 0.55 * clamp(p, 0, 1) : b > 2 ? 1 : 0, n = fill * (CRACK.length - 1), pts = CRACK.filter((_, i) => i <= n);
        if (fill > 0) { const i = Math.floor(n); if (CRACK[i + 1]) pts.push([lerp(CRACK[i][0], CRACK[i + 1][0], n - i), lerp(CRACK[i][1], CRACK[i + 1][1], n - i)]); line(g, pts, C.red, 4); }
        fade(g, b === 1 || b === 2 ? (b === 1 ? p : 1) : b === 3 ? 1 - p : 0, () => box(g, 30, 190, 300, 11, 5, C.red));
        if (b === 0) { g.save(); g.strokeStyle = C.gold; g.lineWidth = 3; g.beginPath(); g.arc(180, 220, 36 + Math.sin(t * 3) * 3, 0, 7); g.stroke(); g.restore(); txt(g, L('thinner than a hair', 'plus fine qu’un cheveu'), 180, 165, { c: C.gold }); }
        if (b === 2) { g.save(); g.strokeStyle = C.text; g.lineWidth = 4; g.beginPath(); g.arc(180, 150, 24, -1.57, -1.57 + 6.28 * ((t * 0.25) % 1)); g.stroke(); g.restore(); txt(g, '⏱', 180, 157, { s: 20 }); }
        if (b === 3) { const x = lerp(40, 320, (t * 0.4) % 1); box(g, x - 26, 178, 52, 20, 6, '#f4f6fb'); }
        fade(g, on(b, p, 4), () => { box(g, 30, 186, 300, 15, 4, '#f7f7f2'); const w = 8 + 34 * p; box(g, 180 - w / 2, 186, w, 15, 6, C.red); arrow(g, 180, 250, 180, 208, C.gold, 3); txt(g, L('developer', 'révélateur'), 280, 176, { s: 14 }); });
      } },
    { id: 'mt-leak', area: 'MT', icon: '🧲', t: ['Why powder sticks to a crack', 'Pourquoi la poudre se colle à une fissure'],
      beats: [
        ['Magnetise a steel part, and invisible magnetic lines run through the metal.', 'Aimantez une pièce en acier : des lignes magnétiques invisibles traversent le métal.'],
        ['A crack across their path is an obstacle. Some lines jump out of the steel, into the air.', 'Une fissure en travers de leur chemin est un obstacle. Des lignes sautent hors de l’acier, dans l’air.'],
        ['We add fine iron particles. They gather exactly where the lines escape, and draw the crack.', 'On ajoute de fines particules de fer. Elles se rassemblent là où les lignes s’échappent, et dessinent la fissure.'],
        ['But if the crack runs in the same direction as the lines, almost nothing escapes. You see nothing.', 'Mais si la fissure va dans le même sens que les lignes, presque rien ne s’échappe. Vous ne voyez rien.'],
        ['That is why we always test twice, the second time with the field turned by about ninety degrees.', 'C’est pourquoi on contrôle toujours deux fois, la seconde avec le champ tourné d’environ quatre-vingt-dix degrés.']],
      q: { q: ['Why magnetise in two directions?', 'Pourquoi aimanter dans deux directions ?'], o: [['To heat the steel', 'Pour chauffer l’acier'], ['To find cracks in every direction', 'Pour trouver les fissures dans toutes les directions'], ['To use less powder', 'Pour utiliser moins de poudre']], a: 1, why: ['A crack parallel to the field hardly leaks. Turn the field and the same crack appears.', 'Une fissure parallèle au champ ne crée presque pas de fuite. Tournez le champ et elle apparaît.'] },
      go: () => window.CYHOME.go('mt'),
      draw(g, b, p, t) {
        steel(g, 30, 150, 300, 230);
        const turn = b === 4 ? p : 0, parallel = b === 3, leak = b === 1 ? p : b === 2 ? 1 : b === 4 ? p : 0;
        const flow = (a) => { for (let i = 0; i < 7; i++) { const v = 172 + i * 31, pts = []; for (let x = 34; x <= 326; x += 6) { const near = Math.exp(-((x - 180) ** 2) / 500), d = i === 2 || i === 3 || i === 4 ? (i - 3 || 0.4) * 13 * near * a : 0; pts.push([x, v + d]); } line(g, pts, 'rgba(61,169,255,.85)', 2, [10, 8]); const s = 34 + ((t * 60 + i * 40) % 292); dot(g, s, v, 3.5, '#bfe3ff'); } };
        if (b === 4) { g.save(); g.beginPath(); g.rect(30, 150, 300, 230); g.clip(); g.translate(180, 265); g.rotate(turn * Math.PI / 2); g.translate(-180, -265); flow(0); g.restore(); } else flow(leak);
        const cr = parallel || b === 4 ? [[120, 262], [150, 267], [180, 263], [210, 268], [240, 264]] : [[180, 215], [176, 240], [184, 265], [178, 290], [182, 315]];
        line(g, cr, '#10141f', 5);
        const powder = b === 2 ? p : b === 4 ? clamp(p * 2 - 1, 0, 1) : 0;
        for (let i = 0; i < 90 * powder; i++) { const k = (i * 0.618) % 1, j = Math.min(3, Math.floor(k * 4)), f = k * 4 - j; dot(g, lerp(cr[j][0], cr[j + 1][0], f) + Math.sin(i * 7.3) * 6, lerp(cr[j][1], cr[j + 1][1], f) + Math.cos(i * 5.1) * 6, 2.6, '#1a0f0a'); }
        if (b === 1) txt(g, L('leak', 'fuite'), 226, 230, { c: C.gold, s: 18 });
        if (parallel) txt(g, L('crack hidden!', 'fissure cachée !'), 180, 135, { c: C.red, s: 18 });
        if (b === 4) txt(g, L('turned 90°: found', 'tourné de 90° : trouvée'), 180, 135, { c: C.green, s: 18 });
      } },
    { id: 'ut-echo', area: 'UT', icon: '📟', t: ['Measuring steel with an echo', 'Mesurer l’acier avec un écho'],
      beats: [
        ['You can measure a steel wall from one side only. The trick is an echo.', 'On peut mesurer une paroi en acier d’un seul côté. L’astuce, c’est l’écho.'],
        ['The probe sends a very short sound into the steel. It travels at almost six kilometres per second.', 'Le traducteur envoie un son très court dans l’acier. Il voyage à presque six kilomètres par seconde.'],
        ['It hits the other side, comes back, and the instrument measures the time.', 'Il touche l’autre face, revient, et l’appareil mesure le temps.'],
        ['Thickness is speed times time, divided by two, because the sound went there and back.', 'L’épaisseur est la vitesse fois le temps, divisée par deux, car le son a fait l’aller et le retour.'],
        ['And if an echo comes back too early? Something is inside the metal. It may be a defect.', 'Et si un écho revient trop tôt ? Il y a quelque chose dans le métal. C’est peut-être un défaut.']],
      q: { q: ['Why divide by two?', 'Pourquoi diviser par deux ?'], o: [['The probe has two wires', 'Le traducteur a deux fils'], ['The sound travels there and back', 'Le son fait l’aller et le retour'], ['Steel has two sides', 'L’acier a deux faces']], a: 1, why: ['The measured time covers the thickness twice.', 'Le temps mesuré correspond à deux fois l’épaisseur.'] },
      go: () => window.CYHOME.go('ut'),
      draw(g, b, p, t) {
        steel(g, 50, 190, 260, 120); box(g, 152, 140, 56, 50, 8, '#2b6cb0'); box(g, 158, 182, 44, 8, 2, C.gold); line(g, [[180, 140], [180, 118], [250, 108]], '#222b44', 6);
        const c = (t * 0.6) % 1, flaw = b === 4 ? p : 0, dep = flaw ? 45 : 120;
        if (flaw) fade(g, flaw, () => { g.fillStyle = C.dark; g.beginPath(); g.ellipse(180, 237, 26, 5, 0, 0, 7); g.fill(); });
        if (b >= 1) { const y = b === 1 ? 190 + 118 * c : 190 + (dep - 2) * (c < 0.5 ? c * 2 : 2 - c * 2); for (let i = 0; i < 3; i++) line(g, [[158, y - i * 5], [202, y - i * 5]], `rgba(255,255,255,${0.9 - i * 0.3})`, 3); }
        if (b === 3) { arrow(g, 330, 250, 330, 192, C.gold); arrow(g, 330, 250, 330, 308, C.gold); box(g, 60, 225, 240, 46, 10, 'rgba(8,14,32,.86)'); txt(g, L('thickness = speed × time ÷ 2', 'épaisseur = vitesse × temps ÷ 2'), 180, 253, { s: 14.5 }); }
        box(g, 50, 325, 260, 88, 10, '#04170f'); line(g, [[62, 400], [298, 400]], '#2f8f62', 2);
        const peak = (x, h, col) => line(g, [[x - 7, 400], [x, 400 - h], [x + 7, 400]], col, 3);
        peak(80, 58, '#7dffbd'); if (b >= 2) peak(250, flaw ? 34 : 50, '#7dffbd'); if (flaw) { fade(g, flaw, () => peak(144, 48, C.red)); txt(g, L('too early!', 'trop tôt !'), 146, 342, { s: 14, c: C.red, a: flaw }); }
      } },
    { id: 'rt-dark', area: 'RT', icon: '🎞', t: ['Why defects look dark on film', 'Pourquoi un défaut est sombre sur le film'],
      beats: [
        ['Radiography is like a shadow picture. Radiation goes through the weld and reaches a film.', 'La radiographie est comme une ombre. Le rayonnement traverse la soudure et atteint un film.'],
        ['Steel stops part of the radiation. Where the metal is thicker, less gets through, and the film stays lighter.', 'L’acier arrête une partie du rayonnement. Là où le métal est plus épais, il en passe moins, et le film reste plus clair.'],
        ['A gas pore is a hole: less steel. More radiation passes, so the film is darker there.', 'Une soufflure est un trou : moins d’acier. Il passe plus de rayonnement, donc le film y est plus sombre.'],
        ['Tungsten is the opposite. It is much denser than steel, so it gives a bright white spot.', 'Le tungstène fait l’inverse. Il est bien plus dense que l’acier : il donne une tache blanche et brillante.'],
        ['So remember: less metal, darker film. More or denser metal, lighter film.', 'Retenez donc : moins de métal, film plus sombre. Métal plus épais ou plus dense, film plus clair.']],
      q: { q: ['A bright white spot in a TIG weld is probably…', 'Une tache blanche brillante dans une soudure TIG est probablement…'], o: [['A gas pore', 'Une soufflure'], ['A tungsten inclusion', 'Une inclusion de tungstène'], ['A crack', 'Une fissure']], a: 1, why: ['Tungsten from the electrode is denser than steel and stops more radiation.', 'Le tungstène de l’électrode est plus dense que l’acier et arrête davantage le rayonnement.'] },
      go: () => window.CYHOME.go('rt'),
      draw(g, b, p, t) {
        glow(g, 180, 125, 34, 'rgba(255,200,87,.95)', 0.7 + 0.3 * Math.sin(t * 5)); dot(g, 180, 125, 7, C.gold);
        for (let i = 0; i < 9; i++) { const x = 60 + i * 30, pore = b >= 2 && i === 2, tung = b >= 3 && i === 6, f = (t * 0.7 + i * 0.13) % 1; line(g, [[180, 132], [x, 325]], 'rgba(255,200,87,.14)', 1.5); const stop = tung ? 0.62 : 1, k = f * stop; dot(g, lerp(180, x, k), lerp(132, 325, k), pore ? 4.5 : 3, C.gold, k > 0.75 && !pore ? 0.45 : 1); }
        steel(g, 40, 235, 280, 46); g.fillStyle = '#8c98a9'; g.beginPath(); g.ellipse(180, 236, 52, 13, 0, Math.PI, 0); g.fill(); g.fillStyle = '#5d6879'; g.beginPath(); g.ellipse(180, 280, 34, 8, 0, 0, Math.PI); g.fill();
        fade(g, on(b, p, 2), () => dot(g, 124, 258, 11, C.dark)); fade(g, on(b, p, 3), () => dot(g, 236, 258, 9, '#f3f6ff'));
        g.fillStyle = '#23262d'; g.fillRect(40, 330, 280, 74); const gr = g.createLinearGradient(110, 0, 250, 0); gr.addColorStop(0, 'rgba(150,154,164,0)'); gr.addColorStop(0.5, 'rgba(160,164,174,.95)'); gr.addColorStop(1, 'rgba(150,154,164,0)'); fade(g, on(b, p, 1) || 0.25, () => { g.fillStyle = gr; g.fillRect(40, 330, 280, 74); });
        fade(g, on(b, p, 2), () => dot(g, 104, 367, 13, '#030406')); fade(g, on(b, p, 3), () => { glow(g, 254, 367, 22, 'rgba(255,255,255,.8)'); dot(g, 254, 367, 10, '#fff'); });
        if (b === 4) { txt(g, L('less metal', 'moins de métal'), 104, 420, { s: 13, c: C.mut }); txt(g, L('denser', 'plus dense'), 254, 420, { s: 13, c: C.mut }); }
      } },
    { id: 'rt-distance', area: 'RT', icon: '☢️', t: ['Distance is your best shield', 'La distance, votre meilleure protection'],
      beats: [
        ['Near a radiation source, every step back protects you much more than you think.', 'Près d’une source de rayonnement, chaque pas en arrière protège bien plus qu’on ne le croit.'],
        ['The radiation spreads out in all directions, like paint from a spray can.', 'Le rayonnement s’étale dans toutes les directions, comme la peinture d’une bombe.'],
        ['Twice as far, the same radiation covers four times the area. The dose rate drops to a quarter.', 'Deux fois plus loin, le même rayonnement couvre une surface quatre fois plus grande. Le débit de dose tombe au quart.'],
        ['Ten times as far, and it drops to one hundredth. This is the inverse square law.', 'Dix fois plus loin, il tombe au centième. C’est la loi de l’inverse du carré.'],
        ['But the opposite is also true: never go near a source. Keep your survey meter on and respect the barriers.', 'Mais l’inverse est vrai aussi : n’approchez jamais d’une source. Gardez le radiamètre allumé et respectez le balisage.']],
      q: { q: ['The dose rate is 80 µSv/h at 1 m. About how much at 2 m?', 'Le débit de dose est de 80 µSv/h à 1 m. Combien environ à 2 m ?'], o: [['40 µSv/h', '40 µSv/h'], ['20 µSv/h', '20 µSv/h'], ['10 µSv/h', '10 µSv/h']], a: 1, why: ['Twice the distance: 80 ÷ 2² = 20 µSv/h, for a small source without shielding. On site, only the survey meter counts.', 'Distance doublée : 80 ÷ 2² = 20 µSv/h, pour une petite source sans écran. Sur site, seul le radiamètre compte.'] },
      go: () => window.CYPRO.open('RT'),
      draw(g, b, p, t) {
        const sx = 62, sy = 265; glow(g, sx, sy, 60, 'rgba(255,200,87,.9)', 0.8); dot(g, sx, sy, 10, C.gold); txt(g, '☢', sx, sy + 6, { s: 16, c: '#1a1300' });
        for (let i = 0; i < 5; i++) { const r = ((t * 34 + i * 62) % 310); g.save(); g.strokeStyle = `rgba(255,200,87,${0.55 * (1 - r / 310)})`; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, r, -0.75, 0.75); g.stroke(); g.restore(); }
        const x = b === 0 ? lerp(120, 170, (Math.sin(t) + 1) / 2) : b === 1 ? 130 : b === 2 ? lerp(130, 205, p) : b === 3 ? lerp(205, 312, p) : 312;
        const grid = (cx, n, s, a) => fade(g, a, () => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.save(); g.strokeStyle = C.blue; g.lineWidth = 2; g.strokeRect(cx - 4 + i * 5, sy - s * n / 2 + j * s, 4, s - 3); g.restore(); } });
        if (b === 1 || b === 2) grid(130, 1, 44, 1); if (b === 2) grid(205, 2, 44, p);
        const py = b === 1 || b === 2 ? sy + 78 : sy; dot(g, x, py - 34, 12, '#ffd9b0'); g.fillStyle = C.gold; g.beginPath(); g.arc(x, py - 37, 13, Math.PI, 0); g.fill(); box(g, x - 13, py - 20, 26, 42, 8, '#ff8a3d'); box(g, x - 11, py + 22, 9, 24, 3, '#27365f'); box(g, x + 2, py + 22, 9, 24, 3, '#27365f');
        const rate = b <= 1 ? '100 %' : b === 2 ? Math.round(lerp(100, 25, p)) + ' %' : Math.max(1, Math.round(lerp(25, 1, p))) + ' %'; if (b > 0) { box(g, 110, 125, 140, 50, 12, 'rgba(8,14,32,.85)'); txt(g, b === 4 ? '1 %' : rate, 180, 159, { s: 26, c: b >= 3 ? C.green : b === 2 ? C.gold : C.red }); }
        if (b >= 1 && b < 4) txt(g, b === 1 ? '1 m' : b === 2 ? '1 m → 2 m' : '→ 10 m', 180, 415, { c: C.mut });
        if (b === 4) line(g, [[280, 190], [280, 330]], C.red, 4, [12, 8]);
      } },
    { id: 'vt-light', area: 'VT', icon: '🔦', t: ['Light and angle: see the weld', 'Lumière et angle : voir la soudure'],
      beats: [
        ['Visual testing looks easy. Yet many surface defects are missed for one simple reason: bad light.', 'Le contrôle visuel semble facile. Pourtant, beaucoup de défauts de surface sont manqués pour une raison simple : un mauvais éclairage.'],
        ['Clean the weld first. Slag, paint and spatter hide what you are looking for.', 'Nettoyez d’abord la soudure. Le laitier, la peinture et les projections cachent ce que vous cherchez.'],
        ['Get close: your eye within sixty centimetres, at thirty degrees or more from the surface.', 'Approchez-vous : l’œil à moins de soixante centimètres, à trente degrés ou plus de la surface.'],
        ['Then move your lamp low, to the side. The shadows reveal undercut and small steps.', 'Puis placez la lampe bas, sur le côté. Les ombres révèlent les caniveaux et les petites marches.'],
        ['Finally, measure with a weld gauge. An impression is not a result.', 'Enfin, mesurez avec une jauge de soudure. Une impression n’est pas un résultat.']],
      q: { q: ['Why put the lamp low, on the side?', 'Pourquoi placer la lampe bas, sur le côté ?'], o: [['To save the battery', 'Pour économiser la batterie'], ['Shadows reveal the relief', 'Les ombres révèlent le relief'], ['To warm the weld', 'Pour chauffer la soudure']], a: 1, why: ['Grazing light makes a small groove throw a visible shadow. The 600 mm and 30° values follow ISO 17637: check the edition and your procedure.', 'La lumière rasante fait apparaître l’ombre d’un petit creux. Les valeurs 600 mm et 30° viennent de l’ISO 17637 : vérifiez l’édition et votre procédure.'] },
      go: () => window.CYPRO.open('VT'),
      draw(g, b, p, t) {
        const bright = b === 0 ? 0.35 + 0.1 * Math.sin(t * 7) : 1, y0 = 320; g.save(); g.globalAlpha = bright; steel(g, 30, y0, 300, 70);
        g.fillStyle = '#9aa5b5'; g.beginPath(); g.moveTo(122, y0); g.quadraticCurveTo(180, y0 - 52, 238, y0); g.fill(); g.strokeStyle = 'rgba(50,58,72,.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(140 + i * 16, y0 + 4, 20, Math.PI * 1.12, Math.PI * 1.5); g.stroke(); }
        g.fillStyle = C.dark; g.beginPath(); g.moveTo(236, y0 - 1); g.quadraticCurveTo(243, y0 + 13, 251, y0 - 1); g.fill(); g.restore();
        const dirt = b === 0 ? 1 : b === 1 ? 1 - p : 0; fade(g, dirt, () => { for (let i = 0; i < 26; i++) dot(g, 118 + (i * 37) % 136, y0 - 4 - ((i * 23) % 28), 5, i % 3 ? '#3b3025' : '#6b5232'); }); if (b === 1) { const x = lerp(120, 240, (t * 0.7) % 1); box(g, x - 16, y0 - 60, 32, 16, 4, '#b98a45'); for (let i = 0; i < 7; i++) line(g, [[x - 13 + i * 4.4, y0 - 44], [x - 13 + i * 4.4, y0 - 30]], '#d9dee8', 1.6); }
        if (b >= 2 && b < 4) { const ex = 92, ey = 190; line(g, [[ex, ey], [180, y0 - 24]], 'rgba(61,169,255,.8)', 2, [8, 6]); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, 25, 14, 0.7, 0, 7); g.fill(); dot(g, ex + 4, ey + 4, 9, C.blue); dot(g, ex + 6, ey + 6, 4, '#000'); if (b === 2) { txt(g, '≤ 60 cm', 178, 232, { s: 17, c: C.gold, al: 'left' }); txt(g, '≥ 30°', 88, y0 - 14, { s: 17, c: C.gold }); } }
        if (b === 3) { const lx = 60 + 14 * Math.sin(t); g.save(); g.globalAlpha = 0.5; const gr = g.createLinearGradient(lx, 0, 330, 0); gr.addColorStop(0, 'rgba(255,240,180,.95)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(lx, y0 - 22); g.lineTo(330, y0 - 64); g.lineTo(330, y0 + 4); g.lineTo(lx, y0 - 8); g.fill(); g.restore(); box(g, lx - 38, y0 - 25, 40, 20, 6, '#222b44'); g.fillStyle = 'rgba(0,0,0,.65)'; g.beginPath(); g.ellipse(258, y0 + 1, 25 * p, 6, 0, 0, 7); g.fill(); txt(g, L('undercut', 'caniveau'), 280, y0 - 70, { c: C.red }); arrow(g, 272, y0 - 62, 247, y0 - 8, C.red, 3); }
        if (b === 4) { const d = lerp(-70, 0, p); g.save(); g.translate(0, d); box(g, 166, 175, 28, 95, 4, '#cfd7e6'); for (let i = 0; i < 9; i++) line(g, [[166, 184 + i * 9], [i % 2 ? 174 : 180, 184 + i * 9]], '#27304a', 1.5); box(g, 96, 248, 168, 14, 4, '#b6c0d2'); line(g, [[180, 262], [180, y0 - 26]], '#e9eefb', 5); g.restore(); txt(g, L('measure', 'mesurer'), 250, 205, { c: C.green, a: p }); }
      } },
    { id: 'crack-pore', area: 'GEN', icon: '💥', t: ['Why a crack is worse than a hole', 'Pourquoi une fissure est pire qu’un trou'],
      beats: [
        ['Here are two defects of the same width: a round pore and a thin crack. Which one is more dangerous?', 'Voici deux défauts de même largeur : une soufflure ronde et une fissure fine. Lequel est le plus dangereux ?'],
        ['Pull on the steel. The forces must go around each defect.', 'Tirez sur l’acier. Les efforts doivent contourner chaque défaut.'],
        ['Around the round pore, the turn is smooth. The stress rises, but it stays moderate.', 'Autour de la soufflure ronde, le virage est doux. La contrainte augmente, mais reste modérée.'],
        ['At the sharp tip of the crack, all the forces squeeze together. The stress there becomes enormous.', 'À la pointe aiguë de la fissure, tous les efforts se resserrent. La contrainte y devient énorme.'],
        ['So the crack can grow, load after load, until the part breaks. That is why codes are so strict with cracks.', 'La fissure peut donc grandir, charge après charge, jusqu’à la rupture. C’est pourquoi les codes sont si stricts avec les fissures.']],
      q: { q: ['What makes a crack so dangerous?', 'Qu’est-ce qui rend une fissure si dangereuse ?'], o: [['Its colour', 'Sa couleur'], ['Its sharp tip concentrates the stress', 'Sa pointe aiguë concentre la contrainte'], ['It contains gas', 'Elle contient du gaz']], a: 1, why: ['A sharp tip multiplies the local stress, so the crack can grow under loads the part would normally carry.', 'Une pointe aiguë multiplie la contrainte locale : la fissure peut grandir sous des charges normalement supportées.'] },
      go: () => window.CYDEF.open('crack'),
      draw(g, b, p, t) {
        const pull = b ? 3 + 3 * Math.sin(t * 2.4) : 0, grow = b === 4 ? (t * 0.22) % 1.25 : 0, broken = grow > 1;
        const plate = (cx, crack) => {
          const gap = crack && broken ? 10 : 0; g.save(); steel(g, cx - 66, 165 - pull - gap, 132, 103 + gap / 2); steel(g, cx - 66, 268 + gap / 2, 132, 103 + pull + gap / 2); if (gap) { g.fillStyle = '#0b1430'; g.fillRect(cx - 66, 263, 132, 10); }
          const w = crack ? 22 + 44 * Math.min(1, grow) : 22;
          if (b >= 1 && !gap) for (let i = -4; i <= 4; i++) { if (!i) continue; const x0 = cx + i * 14, s = Math.sign(i), pts = []; for (let y = 172; y <= 364; y += 6) { const near = Math.exp(-((y - 268) ** 2) / (crack ? 240 : 900)), edge = w + 4 + (Math.abs(i) - 1) * (crack ? 5 : 9); pts.push([lerp(x0, Math.abs(x0 - cx) < edge ? cx + s * Math.min(62, edge) : x0, near), y]); } line(g, pts, 'rgba(255,255,255,.55)', 1.6); }
          if (crack) { if (b >= 3 && !gap) for (const s of [-1, 1]) glow(g, cx + s * w, 268, 22 + 4 * Math.sin(t * 6), 'rgba(255,60,60,.95)'); if (!gap) { g.fillStyle = C.dark; g.beginPath(); g.ellipse(cx, 268, w, 2.6, 0, 0, 7); g.fill(); } } else { if (b >= 2) for (const s of [-1, 1]) glow(g, cx + s * 22, 268, 15, 'rgba(255,190,80,.6)'); dot(g, cx, 268, 22, C.dark); }
          g.restore(); if (b >= 1) { arrow(g, cx, 152, cx, 128 - pull, C.blue, 4); arrow(g, cx, 384, cx, 408 + pull, C.blue, 4); }
        };
        plate(98, false); plate(262, true);
        if (b >= 2) txt(g, L('moderate', 'modérée'), 98, 235, { c: C.gold, s: 14 }); if (b === 3) txt(g, L('enormous!', 'énorme !'), 262, 240, { c: '#ffd0d0', s: 15 }); if (broken) txt(g, L('BREAK', 'RUPTURE'), 262, 240, { c: '#fff', s: 18 });
      } },
    { id: 'apl-angle', area: 'APL', icon: '🏗', t: ['The sling angle trap', 'Le piège de l’angle d’élingue'],
      beats: [
        ['We lift one thousand kilograms with two slings. How much does each sling carry?', 'On lève mille kilos avec deux élingues. Combien porte chaque élingue ?'],
        ['When the two slings are vertical, it is simple: five hundred kilograms each.', 'Quand les deux élingues sont verticales, c’est simple : cinq cents kilos chacune.'],
        ['Open them to forty-five degrees from the vertical. Each sling now carries about seven hundred.', 'Écartez-les à quarante-cinq degrés de la verticale. Chaque élingue porte maintenant environ sept cents kilos.'],
        ['At sixty degrees, each sling carries one thousand kilograms. The same load, but double the force!', 'À soixante degrés, chaque élingue porte mille kilos. La même charge, mais une force doublée !'],
        ['So before lifting, look at the angle, use longer slings if needed, and read the sling tag.', 'Avant de lever, regardez donc l’angle, prenez des élingues plus longues si besoin, et lisez la plaque de l’élingue.']],
      q: { q: ['To reduce the force in each sling, you should…', 'Pour réduire la force dans chaque élingue, il faut…'], o: [['Use longer slings', 'Prendre des élingues plus longues'], ['Use shorter slings', 'Prendre des élingues plus courtes'], ['Lift faster', 'Lever plus vite']], a: 0, why: ['Longer slings are closer to vertical. Force per sling = load ÷ (2 × cos angle from vertical), for a balanced load.', 'Plus longues, elles sont plus proches de la verticale. Force par élingue = charge ÷ (2 × cos de l’angle avec la verticale), pour une charge équilibrée.'] },
      go: () => window.CYPRO.open('APL'),
      draw(g, b, p) {
        const ang = b === 0 ? 30 : b === 1 ? lerp(30, 0.01, p) : b === 2 ? lerp(0.01, 45, p) : b === 3 ? lerp(45, 60, p) : lerp(60, 30, p), a = ang * Math.PI / 180, f = 1000 / (2 * Math.cos(a));
        const yb = 340, half = 92, up = b === 1 ? lerp(half / Math.tan(0.52), 170, p) : b === 2 ? lerp(170, half, p) : half / Math.tan(a), top = yb - up, spread = b === 1 ? lerp(0, half, p) : b === 2 ? lerp(half, 0, p) : 0;
        box(g, 180 - half - 14, yb, 2 * half + 28, 62, 6, '#c7772e'); for (let i = 0; i < 4; i++) line(g, [[100 + i * 54, yb + 4], [100 + i * 54, yb + 58]], 'rgba(0,0,0,.25)', 3); txt(g, '1000 kg', 180, yb + 40, { s: 22 });
        if (spread > 2) box(g, 180 - spread - 8, top - 10, 2 * spread + 16, 10, 4, '#aab4c2');
        line(g, [[180, 112], [180, top - (spread > 2 ? 10 : 0)]], '#cfd7e6', 5); const col = f > 900 ? C.red : f > 650 ? C.gold : C.green;
        for (const s of [-1, 1]) line(g, [[180 + s * spread, top], [180 + s * half, yb]], col, 7); dot(g, 180, top - (spread > 2 ? 10 : 0), 9, '#e9eefb');
        if (b > 0) for (const s of [-1, 1]) { box(g, 180 + s * 122 - 44, 175, 88, 36, 10, 'rgba(8,14,32,.86)'); txt(g, (b === 0 ? '?' : Math.round(f / 5) * 5) + ' kg', 180 + s * 122, 199, { s: 18, c: col }); }
        if (b === 0) txt(g, '?', 180, 290, { s: 60, c: C.gold }); else if (ang > 3) txt(g, Math.round(ang) + '°', 180 + 20, top + 44, { s: 17, c: C.text });
      } },
    { id: 'apvg-water', area: 'APVG', icon: '💧', t: ['Why we test with water, not air', 'Pourquoi on éprouve à l’eau, pas à l’air'],
      beats: [
        ['To prove that a vessel is strong, we fill it and raise the pressure. But why with water?', 'Pour prouver qu’un réservoir est solide, on le remplit et on monte la pression. Mais pourquoi avec de l’eau ?'],
        ['Water almost cannot be compressed. Very little energy is stored in it.', 'L’eau est presque incompressible. Elle emmagasine très peu d’énergie.'],
        ['Air is like a spring. Under pressure it stores a huge amount of energy.', 'L’air est comme un ressort. Sous pression, il emmagasine énormément d’énergie.'],
        ['If the vessel breaks full of water, it leaks and the pressure drops fast. Full of air, it can explode.', 'Si le réservoir casse plein d’eau, il fuit et la pression chute vite. Plein d’air, il peut exploser.'],
        ['So let all the air out before the test, and stay at a safe distance. Even a water test is dangerous.', 'Évacuez donc tout l’air avant l’épreuve et restez à distance de sécurité. Même une épreuve à l’eau est dangereuse.']],
      q: { q: ['Why must the air be removed before a hydrotest?', 'Pourquoi évacuer l’air avant une épreuve hydraulique ?'], o: [['Trapped air stores dangerous energy', 'L’air piégé emmagasine une énergie dangereuse'], ['Air makes the water dirty', 'L’air salit l’eau'], ['To make the vessel lighter', 'Pour alléger le réservoir']], a: 0, why: ['A pocket of compressed air acts like a spring, and it also makes the pressure reading unstable.', 'Une poche d’air comprimé agit comme un ressort, et rend aussi la lecture de pression instable.'] },
      go: () => window.CYHOME.go('hydro'),
      draw(g, b, p, t) {
        const vessel = (cx, air, w) => {
          const y = 175, h = 170, bang = b === 3 ? (t * 0.45) % 1 : 0, boom = air && bang > 0.35;
          g.save(); if (boom) g.globalAlpha *= clamp(1.6 - bang * 1.5, 0, 1);
          const parts = boom ? [-1, 1] : [0]; for (const s of parts) { g.save(); if (s) { g.beginPath(); if (s < 0) g.rect(0, 100, cx - 2, 330); else g.rect(cx + 2, 100, 400, 330); g.translate(s * (bang - 0.35) * 70, -(bang - 0.35) * 40); g.clip(); } box(g, cx - w / 2 - 7, y - 7, w + 14, h + 14, 38, '#9aa5b5'); box(g, cx - w / 2, y, w, h, 32, air ? '#1a2a52' : '#1d6fd1'); g.restore(); }
          if (!boom) { if (air) for (let i = 0; i < 22; i++) dot(g, cx + Math.sin(i * 12.9 + t * 1.6) * (w / 2 - 12), y + h / 2 + Math.cos(i * 7.7 + t * 1.9) * (h / 2 - 14), 3.2, '#bfe3ff'); else { for (let i = 0; i < 4; i++) line(g, [[cx - w / 2 + 12, y + 34 + i * 34], [cx, y + 38 + i * 34 + Math.sin(t * 2 + i) * 3], [cx + w / 2 - 12, y + 34 + i * 34]], 'rgba(255,255,255,.22)', 2); } }
          g.restore(); if (boom) glow(g, cx, y + h / 2, 120 * clamp((bang - 0.35) * 3, 0, 1), 'rgba(255,150,60,.95)', clamp(1.8 - bang * 1.8, 0, 1));
          if (b === 3 && !air) for (let i = 0; i < 7; i++) { const k = (t * 1.4 + i / 7) % 1; dot(g, cx + w / 2 + 6 + k * 34, y + 100 + k * k * 78, 3.4, C.blue, 1 - k); }
        };
        if (b === 0) { vessel(180, false, 190); txt(g, '?', 180, 285, { s: 64, c: '#fff' }); } else if (b === 4) {
          vessel(180, false, 190); box(g, 172, 138, 16, 34, 3, '#cfd7e6'); for (let i = 0; i < 5; i++) { const k = (t * 0.6 + i / 5) % 1; dot(g, 180 + Math.sin(i * 3 + t * 3) * 7, 190 - k * 75, 5 * (1 - k * 0.5), '#dff0ff', 1 - k); } txt(g, L('air out', 'air évacué'), 245, 145, { c: C.gold }); arrow(g, 60, 400, 24, 400, C.green, 4); arrow(g, 300, 400, 336, 400, C.green, 4); txt(g, L('safe distance', 'distance de sécurité'), 180, 405, { c: C.green, s: 15 });
        } else { vessel(98, false, 112); vessel(262, true, 112); txt(g, L('WATER', 'EAU'), 98, 150, { c: C.blue }); txt(g, 'AIR', 262, 150, { c: C.gold }); const e = (x, v, c) => { box(g, x - 56, 385, 112, 16, 8, 'rgba(255,255,255,.13)'); box(g, x - 56, 385, Math.max(6, 112 * v), 16, 8, c); }; if (b >= 1) { e(98, 0.05, C.green); txt(g, L('energy', 'énergie'), 98, 420, { s: 13, c: C.mut }); } if (b >= 2) { e(262, b === 2 ? p : 1, C.red); txt(g, L('energy', 'énergie'), 262, 420, { s: 13, c: C.mut }); } }
      } },
    { id: 'ape-prove', area: 'APE', icon: '⚡', t: ['Never trust a silent tester', 'Ne faites jamais confiance à un testeur muet'],
      beats: [
        ['The tester shows nothing. Is the circuit dead, or is the tester dead? You cannot know.', 'Le testeur n’affiche rien. Le circuit est-il hors tension, ou le testeur est-il en panne ? Impossible de savoir.'],
        ['So use three steps. First, try the tester on a source you know is live. It must react.', 'Utilisez donc trois étapes. D’abord, essayez le testeur sur une source que vous savez sous tension. Il doit réagir.'],
        ['Second, test the isolated and locked circuit: every conductor, between each other and to earth.', 'Ensuite, testez le circuit séparé et consigné : chaque conducteur, entre eux et par rapport à la terre.'],
        ['Third, go back to the known source. If the tester still works, your result is reliable.', 'Enfin, revenez à la source connue. Si le testeur fonctionne encore, votre résultat est fiable.'],
        ['Prove, test, prove. This work is only for authorised people, with the right protection.', 'Vérifier, tester, vérifier. Ce travail est réservé aux personnes habilitées, avec les bonnes protections.']],
      q: { q: ['Why check the tester again after the measurement?', 'Pourquoi revérifier le testeur après la mesure ?'], o: [['It may have failed during the test', 'Il a pu tomber en panne pendant le test'], ['To recharge it', 'Pour le recharger'], ['To switch the circuit back on', 'Pour remettre le circuit sous tension']], a: 0, why: ['If it failed in between, “no voltage” meant nothing.', 'S’il est tombé en panne entre-temps, « absence de tension » ne voulait rien dire.'] },
      go: () => window.CYPRO.open('APE'),
      draw(g, b, p, t) {
        box(g, 40, 165, 120, 150, 12, '#27365f'); txt(g, L('KNOWN', 'SOURCE'), 100, 190, { s: 14, c: C.mut }); txt(g, L('LIVE', 'CONNUE'), 100, 207, { s: 14, c: C.mut }); txt(g, '⚡', 100, 268, { s: 44, c: C.gold });
        box(g, 200, 165, 120, 150, 12, '#27365f'); txt(g, 'CIRCUIT', 260, 190, { s: 14, c: C.mut }); ['#8a5a2b', '#222', '#8c98a9', '#3da9ff', '#42d392'].forEach((c, i) => line(g, [[220 + i * 20, 208], [220 + i * 20, 270]], c, 6)); if (b >= 2) txt(g, '🔒', 260, 303, { s: 22 });
        const from = [260, 100, 260, 100, 180], to = b === 1 ? 100 : b === 2 ? 260 : b === 3 ? 100 : b === 4 ? 180 : 260, x = lerp(b ? from[b - 1] : 260, to, p), ok = (b === 1 || b === 3) && p > 0.85;
        line(g, [[x - 9, 352], [x - 14, 285]], C.red, 4); line(g, [[x + 9, 352], [x + 14, 285]], '#111a30', 4); box(g, x - 25, 345, 50, 68, 10, '#f0b429'); box(g, x - 17, 353, 34, 22, 4, ok ? '#7dffbd' : '#33402f'); txt(g, ok ? '230 V' : b === 0 ? '—' : b === 2 && p > 0.85 ? '0 V' : '', x, 369, { s: 11, c: ok ? '#06321c' : '#dfffe9' }); if (ok) glow(g, x, 364, 40, 'rgba(125,255,189,.8)', 0.5 + 0.3 * Math.sin(t * 9));
        if (b === 0) txt(g, '?', 180, 150, { s: 44, c: C.red }); [1, 2, 3].forEach((n) => { const done = b >= n; dot(g, 110 + (n - 1) * 70, 130, 16, done ? C.green : 'rgba(255,255,255,.14)', b === 0 ? 0 : 1); if (b) txt(g, String(n), 110 + (n - 1) * 70, 136, { c: done ? '#06321c' : C.mut }); });
      } }
  ];

  /* ---------- scenes the AI can choose for the video of the day (the list is SCENES in daily-lesson.mjs) ---------- */
  function wrap(g, s, x, y, max, size, c) { g.font = `700 ${size}px system-ui, sans-serif`; const rows = ['']; for (const w of String(s).split(' ')) { const t = (rows[rows.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > max && rows[rows.length - 1]) rows.push(w); else rows[rows.length - 1] = t; } rows.slice(0, 4).forEach((r, i) => txt(g, r, x, y + (i - (Math.min(4, rows.length) - 1) / 2) * size * 1.25, { s: size, c })); }
  const ring = (g, x, y, r, c, w, a0 = 0, a1 = 7) => { g.save(); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.restore(); };
  const focus = (g, x, y, r, t) => ring(g, x, y, r + 3 * Math.sin(t * 4), C.gold, 4);
  const SYMBOL = {
    eye(g, t) { const o = Math.sin(t * 0.9) > 0.97 ? 0.1 : 1; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(180, 215, 78, 44 * o, 0, 0, 7); g.fill(); if (o === 1) { dot(g, 180 + 14 * Math.sin(t), 215, 28, C.blue); dot(g, 180 + 14 * Math.sin(t), 215, 12, '#08101f'); } },
    clock(g, t) { dot(g, 180, 215, 66, '#fff'); ring(g, 180, 215, 66, C.blue, 8); line(g, [[180, 215], [180 + Math.sin(t) * 46, 215 - Math.cos(t) * 46]], '#16245a', 6); line(g, [[180, 215], [180 + Math.sin(t / 12) * 30, 215 - Math.cos(t / 12) * 30]], '#16245a', 8); },
    ruler(g) { box(g, 80, 185, 200, 60, 8, C.gold); for (let i = 0; i < 13; i++) line(g, [[92 + i * 14.7, 185], [92 + i * 14.7, i % 3 ? 202 : 216]], '#3a2a00', 3); },
    lamp(g, t) { glow(g, 180, 205, 120, 'rgba(255,220,120,.9)', 0.6 + 0.2 * Math.sin(t * 3)); dot(g, 180, 205, 44, '#ffe9a8'); box(g, 162, 246, 36, 26, 6, '#8b97a8'); },
    stop(g, t) { const r = 66 + 2 * Math.sin(t * 5); g.fillStyle = C.red; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g[i ? 'lineTo' : 'moveTo'](180 + Math.cos(a) * r, 215 + Math.sin(a) * r); } g.fill(); box(g, 140, 203, 80, 24, 5, '#fff'); },
    warning(g, t) { const k = 2 * Math.sin(t * 5); g.fillStyle = C.gold; g.beginPath(); g.moveTo(180, 145 - k); g.lineTo(256 + k, 275); g.lineTo(104 - k, 275); g.fill(); txt(g, '!', 180, 262, { s: 80, c: '#2a1c00', w: 800 }); },
    book(g) { for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#dfe8ff' : '#fff'; g.beginPath(); g.moveTo(180, 165); g.quadraticCurveTo(180 + s * 45, 145, 180 + s * 88, 162); g.lineTo(180 + s * 88, 262); g.quadraticCurveTo(180 + s * 45, 247, 180, 266); g.fill(); for (let i = 0; i < 4; i++) line(g, [[180 + s * 18, 190 + i * 17], [180 + s * 72, 184 + i * 17]], '#9db0dc', 4); } },
    check(g, t, p) { dot(g, 180, 215, 66, C.green); const a = [148, 217], b = [171, 240], c = [214, 192], k = clamp(p * 2, 0, 1), m = clamp(p * 2 - 1, 0, 1); line(g, [a, [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]], '#fff', 13); if (m > 0) line(g, [b, [lerp(b[0], c[0], m), lerp(b[1], c[1], m)]], '#fff', 13); },
    question(g, t) { dot(g, 180, 215, 66, C.violet); txt(g, '?', 180, 247 + 3 * Math.sin(t * 3), { s: 92, w: 800 }); },
    shield(g) { g.fillStyle = C.blue; g.beginPath(); g.moveTo(180, 142); g.quadraticCurveTo(215, 165, 248, 165); g.quadraticCurveTo(248, 250, 180, 288); g.quadraticCurveTo(112, 250, 112, 165); g.quadraticCurveTo(145, 165, 180, 142); g.fill(); line(g, [[153, 217], [173, 238], [209, 194]], '#fff', 12); }
  };
  const SCENE = {
    big(g, s, p, t) { g.save(); g.translate(180, 215); g.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); g.translate(-180, -215); SYMBOL[s.icon](g, t, p); g.restore(); if (s.text) fade(g, p, () => wrap(g, T2(s.text), 180, 340, 290, 24)); },
    compare(g, s, p) { [[98, s.good, C.green, '✓'], [262, s.bad, C.red, '✗']].forEach(([x, v, c, m], i) => fade(g, clamp(p * 2 - i * 0.8, 0, 1), () => { box(g, x - 74, 150, 148, 235, 18, 'rgba(255,255,255,.1)'); dot(g, x, 210, 36, c); txt(g, m, x, 225, { s: 42, w: 800 }); wrap(g, T2(v), x, 315, 126, 18); })); },
    plate(g, s, p, t) {
      steel(g, 30, 200, 300, 130); g.fillStyle = '#b9ab93'; g.beginPath(); g.moveTo(128, 200); g.quadraticCurveTo(180, 168, 232, 200); g.lineTo(196, 330); g.quadraticCurveTo(180, 342, 164, 330); g.fill(); for (let i = 1; i < 4; i++) ring(g, 180, 172 + i * 40, 46 - i * 8, 'rgba(90,78,60,.45)', 2, 0.3, 2.84);
      const at = { crack: [180, 250], pore: [180, 250], slag: [172, 262], fusion: [148, 262], undercut: [235, 202], corrosion: [285, 322] }[s.defect]; if (!at) return;
      fade(g, p, () => { if (s.defect === 'crack') line(g, [[178, 205], [184, 226], [177, 248], [184, 270], [179, 292]], C.dark, 5); if (s.defect === 'pore') [[168, 238, 8], [188, 252, 10], [174, 270, 7], [196, 232, 6]].forEach((q) => dot(g, ...q, C.dark)); if (s.defect === 'slag') { g.fillStyle = '#3b2d1c'; g.beginPath(); g.ellipse(172, 262, 26, 7, -0.2, 0, 7); g.fill(); } if (s.defect === 'fusion') line(g, [[139, 226], [157, 298]], C.dark, 6); if (s.defect === 'undercut') { g.fillStyle = '#0b1430'; g.beginPath(); g.moveTo(224, 199); g.quadraticCurveTo(234, 219, 246, 199); g.fill(); } if (s.defect === 'corrosion') for (let i = 0; i < 9; i++) dot(g, 250 + i * 10, 332, 7 + (i * 7) % 9, i % 2 ? '#0b1430' : '#8a4a1f'); focus(g, at[0], at[1], s.defect === 'undercut' ? 24 : 44, t); });
    },
    sound(g, s, p, t) {
      steel(g, 50, 190, 260, 120); box(g, 152, 140, 56, 50, 8, '#2b6cb0'); box(g, 158, 182, 44, 8, 2, C.gold); line(g, [[180, 140], [180, 118], [250, 108]], '#222b44', 6); const flaw = s.echo === 'defect', deep = flaw ? 46 : 118, k = (t * 0.6) % 1, y = 190 + deep * (s.echo === 'none' ? k : k < 0.5 ? k * 2 : 2 - k * 2);
      if (flaw) fade(g, p, () => { g.fillStyle = C.dark; g.beginPath(); g.ellipse(180, 238, 26, 5, 0, 0, 7); g.fill(); }); for (let i = 0; i < 3; i++) line(g, [[158, y - i * 5], [202, y - i * 5]], `rgba(255,255,255,${0.9 - i * 0.3})`, 3);
      box(g, 50, 325, 260, 88, 10, '#04170f'); line(g, [[62, 400], [298, 400]], '#2f8f62', 2); const peak = (x, h, c) => line(g, [[x - 7, 400], [x, 400 - h], [x + 7, 400]], c, 3); peak(80, 58, '#7dffbd'); if (s.echo !== 'none') peak(250, (flaw ? 30 : 50) * p, '#7dffbd'); if (flaw) peak(146, 48 * p, C.red);
    },
    rays(g, s, p, t) {
      glow(g, 180, 125, 34, 'rgba(255,200,87,.95)', 0.8); dot(g, 180, 125, 7, C.gold); for (let i = 0; i < 9; i++) { const x = 60 + i * 30, k = (t * 0.7 + i * 0.13) % 1; line(g, [[180, 132], [x, 325]], 'rgba(255,200,87,.16)', 1.5); dot(g, lerp(180, x, k), lerp(132, 325, k), 3, C.gold); } steel(g, 40, 235, 280, 46); g.fillStyle = '#8c98a9'; g.beginPath(); g.ellipse(180, 236, 52, 13, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#23262d'; g.fillRect(40, 330, 280, 78); const w = s.spot === 'blur' ? 30 + 40 * p : 24, gr = g.createLinearGradient(180 - 45 - w, 0, 180 + 45 + w, 0); gr.addColorStop(0, 'rgba(160,164,174,0)'); gr.addColorStop(0.5, 'rgba(165,169,180,.95)'); gr.addColorStop(1, 'rgba(160,164,174,0)'); g.fillStyle = gr; g.fillRect(40, 330, 280, 78);
      fade(g, p, () => { if (s.spot === 'dark') { dot(g, 180, 258, 10, C.dark); dot(g, 180, 369, 13, '#030406'); focus(g, 180, 369, 24, t); } if (s.spot === 'light') { dot(g, 180, 258, 8, '#f3f6ff'); dot(g, 180, 369, 11, '#fff'); focus(g, 180, 369, 24, t); } });
    },
    magnet(g, s, p, t) {
      steel(g, 30, 170, 300, 200); const across = s.crack === 'across'; for (let i = 0; i < 6; i++) { const v = 192 + i * 31, pts = []; for (let x = 34; x <= 326; x += 6) pts.push([x, v + (across && (i === 2 || i === 3) ? (i - 2.5) * 30 * Math.exp(-((x - 180) ** 2) / 500) * p : 0)]); line(g, pts, 'rgba(61,169,255,.85)', 2, [10, 8]); dot(g, 34 + ((t * 60 + i * 47) % 292), v, 3.5, '#bfe3ff'); }
      if (s.crack === 'none') return; const c = across ? [[180, 222], [176, 246], [184, 270], [178, 294], [182, 316]] : [[120, 268], [150, 273], [180, 267], [210, 274], [240, 269]]; line(g, c, '#10141f', 5); if (across) for (let i = 0; i < 80 * p; i++) { const k = (i * 0.618) % 1, j = Math.min(3, Math.floor(k * 4)), f = k * 4 - j; dot(g, lerp(c[j][0], c[j + 1][0], f) + Math.sin(i * 7.3) * 6, lerp(c[j][1], c[j + 1][1], f) + Math.cos(i * 5.1) * 6, 2.6, '#1a0f0a'); }
    },
    liquid(g, s, p, t) {
      steel(g, 30, 200, 300, 170); line(g, CRACK, C.dark, 5); const st = s.stage; if (st !== 'clean') line(g, st === 'apply' ? CRACK.slice(0, 1 + Math.ceil(p * 5)) : CRACK, C.red, 4); if (st === 'apply') box(g, 30, 190, 300, 11, 5, C.red);
      if (st === 'clean' || st === 'remove') { const x = lerp(50, 310, (t * 0.4) % 1); if (st === 'remove') box(g, x, 190, 330 - x, 11, 5, C.red); else for (let i = 0; i < 12; i++) if (50 + i * 23 > x) dot(g, 50 + i * 23, 197, 6, '#6b5232'); box(g, x - 28, 176, 56, 22, 6, '#f4f6fb'); }
      if (st === 'develop') { box(g, 30, 186, 300, 15, 4, '#f7f7f2'); const w = 8 + 34 * p; box(g, 180 - w / 2, 186, w, 15, 6, C.red); arrow(g, 180, 250, 180, 208, C.gold, 3); }
    },
    lifting(g, s, p, t) {
      const danger = s.state === 'danger', a = (danger ? 0.16 : 0.03) * Math.sin(t * 1.6), c = danger ? C.red : C.green; g.save(); g.translate(180, 105); g.rotate(a); line(g, [[0, 0], [0, 78]], '#cfd7e6', 6); ring(g, 0, 100, 17, '#e9eefb', 8, -1.2, 3.6); for (const k of [-1, 1]) line(g, [[0, 116], [k * 78, 205]], c, 7); box(g, -92, 205, 184, 66, 6, '#c7772e'); for (let i = 0; i < 3; i++) line(g, [[-46 + i * 46, 209], [-46 + i * 46, 267]], 'rgba(0,0,0,.25)', 3); g.restore(); if (danger) { g.save(); g.setLineDash([12, 8]); g.strokeStyle = C.red; g.lineWidth = 4; g.strokeRect(56, 400, 248, 16); g.restore(); }
    },
    hook(g, s, p, t) {
      line(g, [[180, 105], [180, 160]], '#aab4c2', 30); box(g, 150, 140, 60, 26, 6, '#5d6879'); const tip = s.damage === 'open' ? 34 * p : 0; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[44, '#6b7688'], [34, '#aab4c2']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(180, 170); g.bezierCurveTo(180, 215, 262, 215, 262, 290); g.bezierCurveTo(262, 385, 110, 395, 100 - tip * 0.6, 300 - tip * 0.3); g.stroke(); } g.restore(); line(g, [[172, 222], [108 - tip * 0.6, 286]], C.gold, 8);
      fade(g, p, () => { if (s.damage === 'crack') { line(g, [[242, 268], [254, 276], [262, 270], [278, 280]], '#0b1226', 5); focus(g, 260, 274, 34, t); } if (s.damage === 'worn') { g.fillStyle = '#0b1430'; g.beginPath(); g.ellipse(184, 343, 34, 13, 0, 0, 7); g.fill(); focus(g, 184, 350, 46, t); } if (s.damage === 'open') { arrow(g, 130, 262, 92 - tip, 246, C.red, 4); focus(g, 138, 258, 48, t); } });
    },
    rope(g, s, p, t) {
      const worn = s.damage === 'worn', col = s.damage === 'rust' ? ['#a8673a', '#7b4522'] : ['#c5cedd', '#7c889b']; for (let x = -10; x < 376; x += 15) { const thin = worn ? 1 - 0.38 * p * Math.exp(-((x - 180) ** 2) / 2600) : 1; line(g, [[x, 262 - 46 * thin], [x + 34, 262 + 46 * thin]], (x / 15) % 2 ? col[0] : col[1], 13); }
      if (s.damage === 'broken') fade(g, p, () => { for (let i = 0; i < 5; i++) line(g, [[150 + i * 17, 240 + (i % 2) * 18], [158 + i * 17, 200 - (i % 3) * 9], [168 + i * 17, 186 - (i % 2) * 8]], '#f2f5fb', 4); }); if (s.damage !== 'none') fade(g, p, () => focus(g, 185, worn ? 262 : 228, 66, t));
    },
    vessel(g, s, p, t) {
      const v = { low: 0.18, normal: 0.5, high: 0.94 }[s.pressure], now = lerp(0.1, v, p) + 0.008 * Math.sin(t * 9), c = s.pressure === 'high' ? C.red : C.green; box(g, 50, 255, 260, 120, 58, '#9aa5b5'); box(g, 58, 263, 244, 104, 50, '#2a5fa8'); box(g, 92, 372, 26, 34, 3, '#5d6879'); box(g, 242, 372, 26, 34, 3, '#5d6879'); for (let i = 0; i < 18; i++) dot(g, 180 + Math.sin(i * 12.9 + t * (1 + 2 * v)) * 100, 315 + Math.cos(i * 7.7 + t * (1 + 2 * v)) * 38, 3, '#bfe3ff');
      box(g, 112, 222, 10, 36, 2, '#cfd7e6'); dot(g, 117, 180, 46, '#fff'); ring(g, 117, 180, 46, '#8b97a8', 6); ring(g, 117, 180, 34, C.green, 7, 2.35, 5.4); ring(g, 117, 180, 34, C.red, 7, 5.5, 7.05); const a = 2.35 + now * 4.7; line(g, [[117, 180], [117 + Math.cos(a) * 30, 180 + Math.sin(a) * 30]], '#16245a', 5); dot(g, 117, 180, 6, c);
      box(g, 236, 226, 24, 34, 3, '#cfd7e6'); box(g, 230, 196, 36, 32, 5, C.red); if (s.pressure === 'high') for (let i = 0; i < 9; i++) { const k = (t * 1.1 + i / 9) % 1; dot(g, 262 + k * 62, 205 - k * 66 + Math.sin(i * 4) * 12, 5 + 9 * k, '#fff', (1 - k) * p); }
    },
    panel(g, s, p, t) {
      box(g, 90, 140, 180, 270, 12, '#27365f'); box(g, 104, 156, 152, 238, 6, '#1a2647'); for (let i = 0; i < 6; i++) { box(g, 116 + (i % 3) * 46, 176 + Math.floor(i / 3) * 82, 34, 54, 5, '#dfe6f5'); box(g, 127 + (i % 3) * 46, (s.state === 'locked' ? 206 : 186) + Math.floor(i / 3) * 82, 12, 16, 3, '#16245a'); } ['#d9534f', '#8a5a2b', '#3da9ff'].forEach((c, i) => line(g, [[133 + i * 46, 312], [133 + i * 46, 382]], c, 6));
      if (s.state === 'live') { glow(g, 180, 250, 90, 'rgba(255,200,87,.7)', 0.4 + 0.25 * Math.sin(t * 8)); txt(g, '⚡', 180, 275, { s: 70, c: C.gold }); } if (s.state === 'hot') { glow(g, 179, 340, 30 + 34 * p, 'rgba(255,70,30,.95)', 0.75 + 0.2 * Math.sin(t * 5)); focus(g, 179, 340, 34, t); }
      if (s.state === 'locked') fade(g, p, () => { ring(g, 180, 242, 23, '#e9eefb', 9, Math.PI, 2 * Math.PI); box(g, 146, 242, 68, 54, 8, C.gold); dot(g, 180, 264, 8, '#3a2a00'); }); if (s.state === 'test') { line(g, [[133, 345], [60, 330]], C.red, 4); line(g, [[225, 345], [72, 372]], '#0b1226', 4); box(g, 22, 305, 56, 96, 10, '#f0b429'); box(g, 30, 315, 40, 26, 4, '#7dffbd'); }
    }
  };

  /* ---------- video of the day: written by the AI on the server, kept on this device for a week ---------- */
  const DAILY = 'cyclops-daily-v1';
  const area = (a) => ({ go: () => (window.CYPRO && window.CYPRO.COURSES && window.CYPRO.COURSES[a] ? window.CYPRO.open(a) : window.CYHOME.go('academy')) });
  const good = (d) => d && /^ai-\d{4}-\d{2}-\d{2}$/.test(d.id) && Array.isArray(d.title) && Array.isArray(d.beats) && d.beats.length && d.beats.every((b) => b.scene && SCENE[b.scene.type] && Array.isArray(b.say)) && d.q && Array.isArray(d.q.o);
  const lessonOf = (d) => ({ id: d.id, area: d.area, icon: '✨', ai: true, day: d.day, sources: d.sources || [], t: d.title, beats: d.beats.map((b) => b.say), q: d.q, ...area(d.area), draw: (g, b, p, t) => SCENE[d.beats[b].scene.type](g, d.beats[b].scene, p, t) });
  let dailies = (() => { try { return JSON.parse(localStorage.getItem(DAILY) || '[]').filter(good); } catch { return []; } })();
  const keepDailies = () => { dailies = dailies.sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7); try { localStorage.setItem(DAILY, JSON.stringify(dailies)); } catch { /* storage blocked */ } window.dispatchEvent(new CustomEvent('cy-daily')); };
  const utcDay = () => new Date().toISOString().slice(0, 10);
  const todays = () => { const d = dailies.find((x) => x.day === utcDay()); return d ? lessonOf(d) : null; };
  let polls = 0, asking = false;
  async function refresh() {
    if (asking || typeof fetch !== 'function') return; asking = true;
    try {
      const r = await fetch('/api/daily', { cache: 'no-store' }), j = r.ok ? await r.json() : {};
      if (j.status === 'ready' && good(j.lesson) && !dailies.some((d) => d.id === j.lesson.id)) { dailies.push(j.lesson); keepDailies(); }
      if (j.status === 'withdrawn' && dailies.some((d) => d.day === j.day)) { dailies = dailies.filter((d) => d.day !== j.day); keepDailies(); }
      if (j.status === 'preparing' && polls++ < 12) setTimeout(refresh, 15000);
    } catch { /* offline: the saved videos still play */ } finally { asking = false; }
  }
  async function report(l, btn) {
    btn.disabled = true; let msg = L('Could not send. Try again later.', 'Envoi impossible. Réessayez plus tard.');
    try { const r = await fetch('/api/daily', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'report', day: l.day }) }), j = await r.json(); if (r.ok) { msg = j.withdrawn ? L('Removed for everyone', 'Retirée pour tout le monde') : L('Reported, thank you', 'Signalée, merci'); dailies = dailies.filter((d) => d.id !== l.id); keepDailies(); } else btn.disabled = false; } catch { btn.disabled = false; }
    btn.textContent = '⚑ ' + msg;
  }
  window.addEventListener('load', refresh);
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !todays()) { polls = 0; refresh(); } });

  /* ---------- progress on this device ---------- */
  const KEY = 'cyclops-shorts-v1';
  let D = (() => { try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return { seen: d.seen || {}, like: d.like || {}, ok: d.ok || {}, mute: Boolean(d.mute) }; } catch { return { seen: {}, like: {}, ok: {}, mute: false }; } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* storage blocked */ } };

  const css = `
dialog.cysh { width: 100%; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: #04070f; color: #eef3ff; overflow: hidden; } dialog.cysh::backdrop { background: #04070f; }
.cysh-feed { height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; } .cysh-feed::-webkit-scrollbar { display: none; }
.cysh-one { position: relative; height: 100%; width: min(100%, 62dvh); margin: 0 auto; scroll-snap-align: start; scroll-snap-stop: always; overflow: hidden; background: radial-gradient(circle at 80% 8%, rgba(118, 87, 232, .5), transparent 45%), radial-gradient(circle at 10% 85%, rgba(27, 124, 220, .35), transparent 45%), #0b1430; }
.cysh-one canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; }
.cysh-bars { position: absolute; top: max(10px, env(safe-area-inset-top)); left: 12px; right: 12px; display: flex; gap: 4px; } .cysh-bars i { flex: 1; height: 4px; border-radius: 4px; background: rgba(255,255,255,.22); overflow: hidden; } .cysh-bars i b { display: block; height: 100%; width: 0; background: #fff; }
.cysh-title { position: absolute; top: calc(max(10px, env(safe-area-inset-top)) + 14px); left: 14px; right: 60px; } .cysh-title span { font-size: 12px; font-weight: 700; color: #ffd27a; letter-spacing: .05em; } .cysh-title h2 { margin: 0; font-size: clamp(1.1rem, 2.9dvh, 1.5rem); line-height: 1.2; }
.cysh-x { position: fixed; z-index: 3; top: calc(max(10px, env(safe-area-inset-top)) + 12px); right: max(12px, calc(50vw - 31dvh + 12px)); }
.cysh button { background: rgba(10, 18, 42, .72); border: 1px solid rgba(255,255,255,.25); color: #fff; } .cysh button:focus-visible { outline: 3px solid #3da9ff; outline-offset: 2px; }
.cysh-x, .cysh-side button { width: 46px; height: 46px; border-radius: 50%; padding: 0; font-size: 19px; }
.cysh-side { position: absolute; right: 10px; bottom: 25%; display: grid; gap: 10px; z-index: 2; } .cysh-side button[aria-pressed=true] { background: #7657e8; border-color: #b9a6ff; }
.cysh-cap { position: absolute; left: 14px; right: 66px; bottom: max(22px, env(safe-area-inset-bottom)); min-height: 17%; display: flex; align-items: flex-end; } .cysh-cap p { margin: 0; padding: 10px 14px; border-radius: 12px; background: rgba(4, 8, 20, .8); font-size: clamp(15px, 2.35dvh, 20px); line-height: 1.4; font-weight: 600; }
.cysh-pause { position: absolute; inset: 0; display: grid; place-items: center; font-size: 70px; pointer-events: none; opacity: .85; }
.cysh-quiz { position: absolute; left: 12px; right: 12px; bottom: max(14px, env(safe-area-inset-bottom)); z-index: 3; background: rgba(8, 14, 32, .95); border: 1px solid rgba(255,255,255,.2); border-radius: 16px; padding: 14px; display: grid; gap: 8px; max-height: 66%; overflow: auto; } .cysh-quiz h3 { margin: 0; font-size: 1.05rem; } .cysh-quiz p { margin: 0; font-size: 14px; line-height: 1.45; color: #cfdaf7; } .cysh-quiz button { text-align: left; padding: 11px 12px; min-height: 46px; } .cysh-quiz button.right { background: #146c49; border-color: #42d392; } .cysh-quiz button.wrong { background: #7c2a38; border-color: #ff8a93; } .cysh-quiz button:disabled { opacity: 1; }
.cysh-ai { font-size: 12.5px !important; color: #ffe09a !important; } .cysh-quiz .cysh-rep { background: transparent; border-color: rgba(255,255,255,.3); min-height: 40px; padding: 7px 12px; font-size: 13px; justify-self: start; }
.cysh-row { display: flex; gap: 8px; flex-wrap: wrap; } .cysh-row button { flex: 1 1 120px; text-align: center; } .cysh-quiz .cysh-next { background: #7657e8; border-color: #b9a6ff; font-weight: 700; }
`;

  /* ---------- player ---------- */
  let dlg = null, list = [], cur = -1, st = null, raf = 0, token = 0, timer = 0, observer = null;
  const synth = () => (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null);
  const hush = () => { token++; clearTimeout(timer); const s = synth(); if (s) s.cancel(); };
  const section = () => dlg && dlg.querySelectorAll('.cysh-one')[cur];
  const readMs = (s) => Math.max(2600, s.split(/\s+/).length * 370);

  function say(text, done) {
    hush(); const my = token, s = synth(), v = s && window.CYVOICE && window.CYVOICE.pick(L('en', 'fr'));
    const next = () => { if (my === token) { clearTimeout(timer); done(); } };
    if (D.mute || !v) { timer = setTimeout(next, readMs(text)); return; }
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; const t0 = performance.now();
    // a voice that "finishes" far too early did not really speak: leave the time to read the subtitle
    u.onend = () => { if (my !== token) return; const left = readMs(text) - (performance.now() - t0); clearTimeout(timer); if (left > readMs(text) * 0.65) timer = setTimeout(next, left); else next(); };
    u.onerror = () => { if (my === token) { clearTimeout(timer); timer = setTimeout(next, readMs(text)); } };
    timer = setTimeout(next, readMs(text) * 2 + 4000); // some phones never report the end of a sentence
    setTimeout(() => { if (my === token) s.speak(u); }, 60); // Chrome on Android drops a sentence spoken right after cancel()
  }
  function playBeat() {
    const l = list[cur], el = section(); if (!el) return;
    st.at = performance.now(); st.playing = true; el.querySelector('.cysh-pause').hidden = true;
    el.querySelector('.cysh-cap p').textContent = T2(l.beats[st.b]);
    say(T2(l.beats[st.b]), () => { if (st.b < l.beats.length - 1) { st.b++; playBeat(); } else finish(); });
  }
  function finish() {
    const l = list[cur], el = section(); st.playing = false; st.done = true; st.at = performance.now() - 5000;
    if (!D.seen[l.id]) { D.seen[l.id] = Date.now(); save(); window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'short:' + l.id } })); }
    el.querySelector('.cysh-cap').hidden = true; el.querySelector('.cysh-side').hidden = true; quiz();
  }
  function quiz() {
    const l = list[cur], el = section(), q = l.q, box = el.querySelector('.cysh-quiz'), last = cur === list.length - 1;
    box.hidden = false;
    box.innerHTML = `<h3>${esc(T2(q.q))}</h3>${q.o.map((o, i) => `<button type="button" data-sh-a="${i}" ${st.ans == null ? '' : 'disabled'} class="${st.ans == null ? '' : i === q.a ? 'right' : i === st.ans ? 'wrong' : ''}">${st.ans == null ? '' : i === q.a ? '✓ ' : i === st.ans ? '✗ ' : ''}${esc(T2(o))}</button>`).join('')}${st.ans == null ? '' : `<p role="status"><b>${st.ans === q.a ? L('Right!', 'Juste !') : L('Not quite.', 'Pas tout à fait.')}</b> ${esc(T2(q.why))}</p>`}
${l.ai ? `<p class="cysh-ai">✨ ${L('Written by AI from the CYCLOPS courses and checked automatically, not by a person. The code and your procedure decide.', 'Écrite par l’IA à partir des cours CYCLOPS et vérifiée automatiquement, pas par une personne. Le code et votre procédure décident.')}</p><button type="button" class="cysh-rep" data-sh="report">⚑ ${L('Report a mistake', 'Signaler une erreur')}</button>` : ''}
<div class="cysh-row"><button type="button" data-sh="again">↻ ${L('Watch again', 'Revoir')}</button><button type="button" data-sh="more">🎓 ${L('Go further', 'Aller plus loin')}</button><button type="button" class="cysh-next" data-sh="${last ? 'close' : 'next'}">${last ? '✓ ' + L('Finish', 'Terminer') : L('Next', 'Suivante') + ' ↓'}</button></div>`;
  }
  function answer(i) {
    if (st.ans != null) return; const l = list[cur], q = l.q; st.ans = i; const ok = i === q.a;
    if (ok) { D.ok[l.id] = true; save(); }
    window.dispatchEvent(new CustomEvent('cy-answer', { detail: { src: 'short', area: l.area, skill: 'knowledge', ok, q: q.q, given: q.o[i], right: q.o[q.a], why: q.why } }));
    quiz(); const n = section().querySelector('.cysh-next'); if (n) n.focus({ preventScroll: true });
  }
  function activate(i) {
    if (i === cur || !list[i]) return; hush(); const old = section();
    if (old) reset(old);
    cur = i; st = { b: 0, at: performance.now(), playing: false, done: false, ans: null, t0: performance.now() }; reset(section()); size(); timer = setTimeout(playBeat, 350);
  }
  function reset(el) { el.querySelector('.cysh-cap').hidden = false; el.querySelector('.cysh-side').hidden = false; el.querySelector('.cysh-quiz').hidden = true; el.querySelector('.cysh-pause').hidden = true; el.querySelector('.cysh-cap p').textContent = ''; }
  function replay() { hush(); Object.assign(st, { b: 0, done: false, ans: null }); reset(section()); playBeat(); }
  function pause(on) { if (!st || st.done) return; if (on) { hush(); st.playing = false; section().querySelector('.cysh-pause').hidden = false; } else playBeat(); }
  function go(i) { const el = dlg.querySelectorAll('.cysh-one')[i]; if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }

  function size() { const el = section(); if (!el) return; const c = el.querySelector('canvas'), k = Math.min(2, devicePixelRatio || 1), w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  function frame(now) {
    raf = requestAnimationFrame(frame); const el = section(); if (!el || !st) return;
    const c = el.querySelector('canvas'), g = c.getContext('2d'), k = Math.min(c.width / 360, c.height / 640), raw = clamp((now - st.at) / 1400, 0, 1), p = raw * raw * (3 - 2 * raw);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, (c.width - 360 * k) / 2, (c.height - 640 * k) / 2);
    list[cur].draw(g, st.b, p, reduced ? 0.4 : (now - st.t0) / 1000);
    const n = list[cur].beats.length, text = T2(list[cur].beats[st.b]); el.querySelectorAll('.cysh-bars b').forEach((x, i) => { x.style.width = (st.done || i < st.b ? 100 : i === st.b && i < n ? clamp((now - st.at) / readMs(text), 0, 1) * 100 : 0) + '%'; });
  }

  function open(id) {
    if (dlg) return;
    if (!document.getElementById('cysh-css')) { const s = document.createElement('style'); s.id = 'cysh-css'; s.textContent = css; document.head.appendChild(s); }
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    const s = synth(); if (s) s.getVoices(); // starts loading the voices
    list = [...dailies.map(lessonOf), ...LESSONS].sort((a, b) => (b.id === id) - (a.id === id) || Boolean(D.seen[a.id]) - Boolean(D.seen[b.id])); cur = -1;
    dlg = document.createElement('dialog'); dlg.className = 'cysh'; dlg.setAttribute('aria-label', L('One-minute lessons', 'Leçons d’une minute'));
    dlg.innerHTML = `<button type="button" class="cysh-x" data-sh="close" aria-label="${L('Close', 'Fermer')}">✕</button><div class="cysh-feed">${list.map((l) => `<section class="cysh-one" aria-label="${esc(T2(l.t))}"><canvas aria-hidden="true"></canvas><div class="cysh-bars" aria-hidden="true">${l.beats.map(() => '<i><b></b></i>').join('')}</div><div class="cysh-title"><span>${l.icon} ${l.area === 'GEN' ? L('BASICS', 'BASES') : l.area}${l.ai ? ' · ' + L('AI VIDEO', 'VIDÉO IA') + ' ' + l.day.slice(8) + '/' + l.day.slice(5, 7) : ''}${D.seen[l.id] ? ' · ✓ ' + L('seen', 'vue') : ''}</span><h2>${esc(T2(l.t))}</h2></div><div class="cysh-pause" hidden>▶</div><div class="cysh-side"><button type="button" data-sh="like" aria-pressed="${Boolean(D.like[l.id])}" aria-label="${L('Like', 'J’aime')}">❤</button><button type="button" data-sh="mute" aria-pressed="${D.mute}" aria-label="${L('Mute the voice', 'Couper la voix')}">${D.mute ? '🔇' : '🔊'}</button><button type="button" data-sh="next" aria-label="${L('Next lesson', 'Leçon suivante')}">↓</button></div><div class="cysh-cap"><p></p></div><div class="cysh-quiz" hidden></div></section>`).join('')}</div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (e.target.closest('.cysh-one') && !e.target.closest('.cysh-quiz')) pause(st && st.playing); return; }
      if (b.dataset.shA) return answer(Number(b.dataset.shA));
      const a = b.dataset.sh, l = list[cur];
      if (a === 'close') dlg.close(); else if (a === 'next') go(cur + 1); else if (a === 'again') replay(); else if (a === 'report') report(l, b); else if (a === 'more') { dlg.close(); l.go(); }
      else if (a === 'like') { if (D.like[l.id]) delete D.like[l.id]; else D.like[l.id] = true; save(); b.setAttribute('aria-pressed', String(Boolean(D.like[l.id]))); }
      else if (a === 'mute') { D.mute = !D.mute; save(); dlg.querySelectorAll('[data-sh="mute"]').forEach((x) => { x.textContent = D.mute ? '🔇' : '🔊'; x.setAttribute('aria-pressed', String(D.mute)); }); if (st.playing) playBeat(); }
    });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(cur + 1); } else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(cur - 1); } else if (e.key === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); pause(st && st.playing); } });
    const hidden = () => { if (document.hidden) pause(true); }; document.addEventListener('visibilitychange', hidden); window.addEventListener('resize', size);
    dlg.addEventListener('close', () => { hush(); cancelAnimationFrame(raf); observer.disconnect(); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('resize', size); dlg.remove(); dlg = null; cur = -1; st = null; });
    dlg.showModal();
    const feed = dlg.querySelector('.cysh-feed'), els = [...dlg.querySelectorAll('.cysh-one')];
    observer = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting && dlg) activate(els.indexOf(e.target)); }, { root: feed, threshold: 0.6 }); els.forEach((x) => observer.observe(x));
    raf = requestAnimationFrame(frame);
  }

  if (window.CYLAB) window.CYLAB.register({ icon: '🎬', available: () => true, open: () => open(), title: () => L('One-minute lessons', 'Leçons d’une minute'), desc: () => L('Short animated lessons to swipe through: one idea, one minute, one question. All departments.', 'Courtes leçons animées à faire défiler : une idée, une minute, une question. Tous les départements.') });
  window.CYSHORTS = { open, LESSONS, summary: () => ({ seen: LESSONS.filter((l) => D.seen[l.id]).length, total: LESSONS.length, next: LESSONS.find((l) => !D.seen[l.id]) || LESSONS[0], today: todays() && { id: todays().id, t: todays().t, seen: Boolean(D.seen[todays().id]) } }), refresh, SCENE, lessonOf, _state: () => ({ cur, id: list[cur] && list[cur].id, ...st }), _show: (b) => { hush(); st.b = b; st.at = performance.now() - 1400; st.playing = false; section().querySelector('.cysh-cap p').textContent = T2(list[cur].beats[b]); } };
}());
