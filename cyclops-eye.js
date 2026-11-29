/* CYCLOPS "AI eye": photograph a weld, a corroded part, an RT film or a PT/MT indication and get a training
   diagnosis: what is seen, the most likely imperfections or damage mechanisms (API RP 571 names), how to confirm
   them with NDT, the data still missing, and a link to the matching 3D lesson. A training aid, never a verdict.
   window.CYEYE = { open() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = `
.cyeye-grid { display: grid; grid-template-columns: minmax(260px, 380px) 1fr; gap: 16px; align-items: start; }
.cyeye-shot { border: 1px dashed var(--line); border-radius: 12px; min-height: 240px; display: grid; place-items: center; overflow: hidden; background: rgba(255,255,255,.02); position: relative; }
.cyeye-shot img { width: 100%; display: block; }
.cyeye-shot .cyeye-empty { text-align: center; color: var(--muted); padding: 20px; } .cyeye-shot .cyeye-empty i { font-style: normal; font-size: 3rem; display: block; }
.cyeye-scan { position: absolute; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, transparent, var(--blue), transparent); box-shadow: 0 0 14px var(--blue); animation: cyeye-scan 1.6s ease-in-out infinite alternate; top: 0; }
@keyframes cyeye-scan { to { top: calc(100% - 3px); } }
.cyeye-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .cyeye-btns button { flex: 1 1 140px; }
.cyeye-go { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
.cyeye-ctx { width: 100%; box-sizing: border-box; margin-top: 10px; min-height: 64px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); padding: 8px 10px; font: inherit; resize: vertical; }
.cyeye-card { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; background: var(--panel); }
.cyeye-card h3 { margin: 0 0 6px; font-size: 1rem; } .cyeye-card ul { margin: 4px 0 0; padding-left: 20px; } .cyeye-card li { margin: 3px 0; }
.cyeye-sum { font-size: 1.02rem; line-height: 1.5; }
.cyeye-cand { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; padding: 10px 0; border-top: 1px solid var(--line); } .cyeye-cand:first-of-type { border-top: 0; }
.cyeye-cand b { font-size: 1.02rem; } .cyeye-cand p { grid-column: 1 / -1; margin: 0; color: var(--muted); font-size: 13px; }
.cyeye-cand .cyeye-links { grid-column: 1 / -1; display: flex; gap: 6px; flex-wrap: wrap; }
.cyeye-lvl { border-radius: 99px; padding: 2px 10px; font-size: 12px; font-weight: 700; align-self: start; white-space: nowrap; }
.cyeye-lvl.high { background: rgba(255, 99, 99, .18); color: #ff9b9b; } .cyeye-lvl.medium { background: rgba(255, 196, 70, .16); color: #ffd27a; } .cyeye-lvl.low { background: rgba(140, 160, 220, .16); color: var(--muted); }
.cyeye-chip { display: inline-block; border: 1px solid var(--line); border-radius: 8px; padding: 6px 10px; margin: 4px 6px 0 0; font-size: 13px; } .cyeye-chip b { color: var(--blue); margin-right: 6px; }
.cyeye-safety { border-color: #ff6b6b; background: rgba(255, 80, 80, .10); } .cyeye-safety h3 { color: #ff9b9b; }
.cyeye-note { color: var(--muted); font-size: 12px; margin-top: 8px; }
.cyeye-err { color: #ff9b9b; }
@media (max-width: 760px) { .cyeye-grid { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .cyeye-scan { animation: none; top: 50%; } }
`;
  const style = () => { if (!document.getElementById('cyeye-css')) { const s = document.createElement('style'); s.id = 'cyeye-css'; s.textContent = css; document.head.appendChild(s); } };
  const st = { photo: null, busy: false, result: null, error: '', vision: null };

  // Same resizing as the assistant: JPEG, longest side 1440 px, white background.
  function resize(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || 'image/')) return reject(new Error(L('Choose a photo.', 'Choisissez une photo.')));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const max = 1440, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(L('This photo could not be read.', 'Cette photo est illisible.'))); };
      img.src = url;
    });
  }

  // Links a candidate to the 3D damage lab (API RP 571 §) or the 3D weld-defect lab.
  // Strict on purpose: a wrong lesson is worse than none. Link only when the name really matches,
  // or when the § number given agrees with the name.
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const GENERIC = new Set(['corrosion', 'cracking', 'damage', 'attack', 'and', 'the', 'of', 'in', 'by', 'de', 'du', 'des', 'la', 'le', 'par', 'et', 'sous', 'fissuration', 'dommage']);
  const words = (s) => fold(s).split(' ').filter((w) => w.length > 2 && !GENERIC.has(w));
  const names = (n) => (Array.isArray(n) ? n : [n]).flatMap((x) => { const s = String(x || ''); const ab = (s.match(/\(([^)]+)\)/) || [])[1]; return [s.replace(/\s*\([^)]*\)/g, ''), s, ab].filter(Boolean).map(fold); });
  const exact = (a, list) => { const f = fold(a); return list.includes(f); };
  // partial match only for names of two words or more, so "crack" never lands on "ammonia stress corrosion cracking"
  const same = (a, list) => { const f = fold(a); if (exact(a, list)) return true; if (f.split(' ').length < 2) return false; return list.some((n) => n.length > 5 && (f.includes(n) || n.includes(f))); };
  const overlap = (a, list) => { const w = words(a); return w.length > 0 && list.some((n) => { const m = new Set(words(n)); return w.filter((x) => m.has(x)).length / w.length >= 0.5; }); };
  const DMLAB = () => L('Open in the 3D damage lab', 'Ouvrir dans le labo 3D des dommages');
  const DEFLAB = () => L('Open in the 3D defect lab', 'Ouvrir dans le labo 3D des défauts');
  function lessonFor(c) {
    const all = window.CYDM_DATA || [];
    const DEF0 = (window.CYDEF && window.CYDEF.DEF) || {};
    // 1) exact names first, in both labs
    const dm0 = all.find((d) => exact(c.name, names(d.n)) || exact(c.name, [fold(d.k)]));
    if (dm0 && window.CYDM) return { label: DMLAB(), go: () => window.CYDM.open(dm0.k) };
    const def0 = Object.keys(DEF0).find((k) => exact(c.name, names(DEF0[k].n)) || exact(c.name, [fold(k)]));
    if (def0) return { label: DEFLAB(), go: () => window.CYDEF.open(def0) };
    // 2) then close names, then the § number when it agrees with the name
    let dm = all.find((d) => same(c.name, names(d.n)));
    if (!dm) {
      const sec = (String(c.ref || '').match(/(\d+\.\d+)/) || [])[1];
      const bySec = sec && all.find((d) => d.s === sec);
      if (bySec && overlap(c.name, names(bySec.n))) dm = bySec;
    }
    if (dm && window.CYDM) return { label: DMLAB(), go: () => window.CYDM.open(dm.k) };
    const DEF = window.CYDEF && window.CYDEF.DEF;
    if (DEF) for (const [k, d] of Object.entries(DEF)) if (same(c.name, names(d.n)) || overlap(c.name, names(d.n)) && words(c.name).length <= 3) return { label: DEFLAB(), go: () => window.CYDEF.open(k) };
    return null;
  }

  let ui = null;
  function open() {
    style();
    if (!window.CYLAB) return;
    ui = window.CYLAB.shell({ cls: 'cyeye', title: '👁 ' + L('AI eye: photo diagnosis', 'Œil IA : diagnostic photo'), sub: L('Photograph a weld, corrosion, a crack, an RT film or a PT/MT indication · training aid, not a verdict', 'Photographiez une soudure, de la corrosion, une fissure, un film RT ou une indication PT/MT · aide à la formation, pas un verdict') });
    ui.dlg.addEventListener('close', () => { ui = null; });
    draw();
    if (st.vision === null) fetch('/api/health', { cache: 'no-store' }).then((r) => r.json()).then((h) => { st.vision = h.vision !== false; draw(); }).catch(() => { st.vision = true; });
  }

  function draw() {
    if (!ui) return;
    const d = st.result && st.result.diagnosis;
    ui.body.innerHTML = `<div class="cyeye-grid"><div>
<div class="cyeye-shot">${st.photo ? `<img src="${st.photo}" alt="${esc(L('Photo to analyse', 'Photo à analyser'))}">${st.busy ? '<div class="cyeye-scan"></div>' : ''}` : `<div class="cyeye-empty"><i>📷</i>${L('Take or choose a sharp, well-lit photo. Put a ruler or coin next to the indication for scale.', 'Prenez ou choisissez une photo nette et bien éclairée. Mettez une règle ou une pièce à côté de l’indication pour l’échelle.')}</div>`}</div>
<div class="cyeye-btns"><button type="button" data-eye="cam">📸 ${L('Take a photo', 'Prendre une photo')}</button><button type="button" data-eye="pick">🖼 ${L('Choose a photo', 'Choisir une photo')}</button></div>
<textarea class="cyeye-ctx" maxlength="600" placeholder="${esc(L('Optional context: material, thickness, service fluid, temperature, where on the equipment…', 'Contexte facultatif : matériau, épaisseur, fluide, température, emplacement sur l’équipement…'))}">${esc(st.ctx || '')}</textarea>
<div class="cyeye-btns"><button type="button" class="cyeye-go" data-eye="go" ${!st.photo || st.busy ? 'disabled' : ''}>${st.busy ? '⏳ ' + L('Analysing…', 'Analyse en cours…') : '👁 ' + L('Analyse the photo', 'Analyser la photo')}</button></div>
${st.vision === false ? `<p class="cyeye-err">${L('No image-capable AI model is connected on the server, so photos cannot be analysed yet.', 'Aucun modèle IA capable de lire les images n’est connecté sur le serveur : l’analyse de photo n’est pas encore possible.')}</p>` : ''}
<p class="cyeye-note">${L('The photo is sent to the AI service only for this analysis. Do not photograph people or confidential documents.', 'La photo est envoyée au service IA uniquement pour cette analyse. Ne photographiez pas de personnes ni de documents confidentiels.')}</p>
<input type="file" accept="image/*" capture="environment" hidden data-eye-in="cam"><input type="file" accept="image/*" hidden data-eye-in="pick">
</div><div aria-live="polite">${st.error ? `<div class="cyeye-card"><p class="cyeye-err">${esc(st.error)}</p></div>` : ''}${d ? result(d) : st.result ? `<div class="cyeye-card"><h3>${L('AI answer', 'Réponse de l’IA')}</h3><p style="white-space:pre-wrap">${esc(st.result.answer)}</p></div>${disclaimer()}` : st.busy ? '' : intro()}</div></div>`;
    bind();
  }

  const intro = () => `<div class="cyeye-card"><h3>${L('How it works', 'Comment ça marche')}</h3><ul>
<li>${L('The AI describes what it sees, then lists up to 3 likely imperfections or damage mechanisms with the visual clues.', 'L’IA décrit ce qu’elle voit, puis donne jusqu’à 3 imperfections ou mécanismes de dommage probables, avec les indices visuels.')}</li>
<li>${L('It proposes the NDT methods that would confirm or size them, and the data still missing.', 'Elle propose les méthodes CND qui confirmeraient ou dimensionneraient, et les données qui manquent.')}</li>
<li>${L('Each result links to the matching 3D lesson (67 API RP 571 mechanisms, weld defects).', 'Chaque résultat ouvre la leçon 3D correspondante (67 mécanismes API RP 571, défauts de soudure).')}</li>
<li>${L('It never accepts or rejects: the qualified inspector, the code and the approved procedure decide.', 'Elle n’accepte ni ne rejette jamais : l’inspecteur qualifié, le code et la procédure approuvée décident.')}</li></ul></div>`;
  const disclaimer = () => `<p class="cyeye-note">⚠️ ${L('Training aid from one photo. It is not an inspection result: confirm with the right NDT method, the governing code and your approved procedure.', 'Aide à la formation à partir d’une seule photo. Ce n’est pas un résultat d’inspection : confirmez avec la bonne méthode CND, le code applicable et votre procédure approuvée.')}${st.result && st.result.model ? ` · ${esc(st.result.model)}` : ''}</p>`;
  const LV = (k) => ({ high: L('likely', 'probable'), medium: L('possible', 'possible'), low: L('unlikely / unsure', 'peu probable / incertain') })[k] || k;
  const Q = (k) => ({ high: L('good photo', 'bonne photo'), medium: L('usable photo', 'photo utilisable'), low: L('poor photo', 'photo insuffisante') })[k] || '';

  let links = [];
  function result(d) {
    links = [];
    const cands = d.candidates.map((c) => { const k = lessonFor(c); if (k) links.push(k); return `<div class="cyeye-cand"><b>${esc(c.name)}${c.ref ? ` <small style="color:var(--muted);font-weight:400">· ${esc(c.ref)}</small>` : ''}</b><span class="cyeye-lvl ${c.likelihood}">${esc(LV(c.likelihood))}</span><p>${esc(c.why)}</p>${k ? `<div class="cyeye-links"><button type="button" data-eye-link="${links.length - 1}">🧊 ${esc(k.label)}</button></div>` : ''}</div>`; }).join('');
    return `${d.safety ? `<div class="cyeye-card cyeye-safety"><h3>⛔ ${L('Possible hazard', 'Danger possible')}</h3><p>${esc(d.safety)}</p><p class="cyeye-note">${L('If in doubt, stop work and call the qualified inspector or supervisor.', 'En cas de doute, arrêtez et appelez l’inspecteur qualifié ou le superviseur.')}</p></div>` : ''}
<div class="cyeye-card"><h3>📝 ${L('In short', 'En bref')}</h3><p class="cyeye-sum">${esc(d.summary || d.subject)}</p><p class="cyeye-note">🖼 ${esc(Q(d.quality))}${d.qualityNote ? ' · ' + esc(d.qualityNote) : ''}</p></div>
<div class="cyeye-card"><h3>🔎 ${L('What the AI sees', 'Ce que l’IA voit')}</h3>${d.subject ? `<p>${esc(d.subject)}</p>` : ''}${d.observations.length ? `<ul>${d.observations.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}</div>
<div class="cyeye-card"><h3>🧩 ${L('Most likely', 'Le plus probable')}</h3>${cands || `<p>${L('No inspection subject recognised in this photo.', 'Aucun sujet d’inspection reconnu sur cette photo.')}</p>`}</div>
${d.confirm.length ? `<div class="cyeye-card"><h3>🧪 ${L('How to confirm', 'Comment confirmer')}</h3>${d.confirm.map((c) => `<span class="cyeye-chip"><b>${esc(c.method)}</b>${esc(c.why)}</span>`).join('')}</div>` : ''}
${d.needed.length ? `<div class="cyeye-card"><h3>❓ ${L('Still needed before any conclusion', 'Encore nécessaire avant toute conclusion')}</h3><ul>${d.needed.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
<div class="cyeye-btns"><button type="button" data-eye="print">🖨 ${L('Print / save as PDF', 'Imprimer / enregistrer en PDF')}</button><button type="button" data-eye="again">📷 ${L('New photo', 'Nouvelle photo')}</button></div>${disclaimer()}`;
  }

  function bind() {
    const b = ui.body;
    b.querySelector('.cyeye-ctx').addEventListener('input', (e) => { st.ctx = e.target.value; });
    b.querySelectorAll('[data-eye-in]').forEach((inp) => inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try { st.photo = await resize(f); st.result = null; st.error = ''; } catch (e) { st.error = e.message; }
      draw();
    }));
    b.querySelectorAll('[data-eye-link]').forEach((x) => x.addEventListener('click', () => { const k = links[Number(x.dataset.eyeLink)]; if (k) { ui && ui.close(); k.go(); } }));
    b.querySelectorAll('[data-eye]').forEach((x) => x.addEventListener('click', () => {
      const a = x.dataset.eye;
      if (a === 'cam' || a === 'pick') b.querySelector(`[data-eye-in="${a}"]`).click();
      if (a === 'go') analyse();
      if (a === 'again') { st.photo = null; st.result = null; st.error = ''; draw(); b.querySelector('[data-eye-in="cam"]').click(); }
      if (a === 'print') print();
    }));
  }

  async function analyse() {
    if (!st.photo || st.busy) return;
    st.busy = true; st.error = ''; st.result = null; draw();
    const note = String(st.ctx || '').trim();
    const question = L('Diagnose this inspection photo.', 'Diagnostique cette photo d’inspection.') + (note ? (L(' Context given by the inspector: ', ' Contexte donné par l’inspecteur : ') + note) : '');
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, lang: L('en', 'fr'), mode: 'eye', image: { dataUrl: st.photo } }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || L('The analysis failed. Try again.', 'L’analyse a échoué. Réessayez.'));
      st.result = j;
      window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'ai-eye' } }));
    } catch (e) {
      st.error = e.message || L('No connection to the server.', 'Pas de connexion au serveur.');
    }
    st.busy = false; draw();
  }

  function print() {
    const d = st.result && st.result.diagnosis; if (!d) return;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>CYCLOPS — ${esc(L('AI eye', 'Œil IA'))}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0}h2{font-size:15px;margin:18px 0 6px}img{max-width:100%;max-height:420px;border:1px solid #ccc}small{color:#555}.w{border:2px solid #c00;padding:8px;margin-top:10px}</style></head><body>
<h1>CYCLOPS · ${esc(L('AI eye: photo diagnosis (training aid)', 'Œil IA : diagnostic photo (aide à la formation)'))}</h1><small>${new Date().toLocaleString()}${st.result.model ? ' · ' + esc(st.result.model) : ''}</small>
<p><img src="${st.photo}" alt=""></p>${note()}<h2>${esc(L('In short', 'En bref'))}</h2><p>${esc(d.summary || d.subject)}</p>
${d.safety ? `<div class="w"><b>${esc(L('Possible hazard', 'Danger possible'))}:</b> ${esc(d.safety)}</div>` : ''}
<h2>${esc(L('Observations', 'Observations'))}</h2><ul>${d.observations.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
<h2>${esc(L('Most likely', 'Le plus probable'))}</h2><ul>${d.candidates.map((c) => `<li><b>${esc(c.name)}</b>${c.ref ? ' (' + esc(c.ref) + ')' : ''} — ${esc(LV(c.likelihood))}: ${esc(c.why)}</li>`).join('')}</ul>
<h2>${esc(L('How to confirm', 'Comment confirmer'))}</h2><ul>${d.confirm.map((c) => `<li><b>${esc(c.method)}</b>: ${esc(c.why)}</li>`).join('')}</ul>
<h2>${esc(L('Still needed', 'Encore nécessaire'))}</h2><ul>${d.needed.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<p class="w">${esc(L('Training aid from one photo, not an inspection result. Confirm with the right NDT method, the governing code and the approved procedure.', 'Aide à la formation à partir d’une seule photo, pas un résultat d’inspection. Confirmer avec la bonne méthode CND, le code applicable et la procédure approuvée.'))}</p></body></html>`;
    if (window.CyAndroid && window.CyAndroid.printHtml) { window.CyAndroid.printHtml(html); return; }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 2000); } }, 300);
  }
  const note = () => (st.ctx && st.ctx.trim() ? `<p><small>${esc(L('Context', 'Contexte'))}: ${esc(st.ctx.trim())}</small></p>` : '');

  if (window.CYLAB) window.CYLAB.register({ icon: '👁', available: () => true, open, title: () => L('AI eye: photo diagnosis', 'Œil IA : diagnostic photo'), desc: () => L('Photograph a weld, corrosion or an NDT indication: likely defects and API RP 571 mechanisms, how to confirm, and the matching 3D lesson.', 'Photographiez une soudure, de la corrosion ou une indication CND : défauts et mécanismes API RP 571 probables, comment confirmer, et la leçon 3D correspondante.') });
  window.CYEYE = { open, lessonFor };
}());
