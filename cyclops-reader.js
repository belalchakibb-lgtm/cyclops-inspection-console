/* CYCLOPS document reader: photograph a calibration certificate, a personnel certificate, a WPS or a nameplate; the
   AI copies the printed values into a form; the person compares each value with the document, corrects it, then
   saves it to the calibration register, the qualifications register, the WPS check or a new field inspection.
   The AI only copies: it never judges a document, and nothing is saved before the person confirms the comparison.
   window.CYREADER = { open(type) }   type: 'cal' | 'qual' | 'wps' | 'plate' */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PLATE = [['kind', ['Kind of equipment', 'Type d’équipement']], ['maker', ['Manufacturer', 'Fabricant']], ['serial', ['Serial / tag number', 'N° de série / repère']], ['year', ['Year', 'Année']], ['code', ['Construction code', 'Code de construction']], ['pressure', ['Design / allowable pressure', 'Pression de calcul / admissible']], ['temp', ['Design temperature', 'Température de calcul']], ['test', ['Test pressure', 'Pression d’épreuve']], ['volume', ['Volume', 'Volume']], ['capacity', ['Rated load (WLL)', 'Charge maximale d’utilisation (CMU)']], ['electrical', ['Electrical data', 'Données électriques']], ['material', ['Material', 'Matériau']], ['thickness', ['Wall thickness', 'Épaisseur de paroi']]];
  const WPS = [['name', ['WPS number and revision', 'N° et révision du DMOS']], ['process', ['Process', 'Procédé']], ['imin', ['Current min (A)', 'Intensité min (A)']], ['imax', ['Current max (A)', 'Intensité max (A)']], ['umin', ['Voltage min (V)', 'Tension min (V)']], ['umax', ['Voltage max (V)', 'Tension max (V)']], ['vmin', ['Travel speed min (mm/min)', 'Vitesse min (mm/min)']], ['vmax', ['Travel speed max (mm/min)', 'Vitesse max (mm/min)']], ['qmin', ['Heat input min (kJ/mm)', 'Apport min (kJ/mm)']], ['qmax', ['Heat input max (kJ/mm)', 'Apport max (kJ/mm)']], ['pre', ['Preheat min (°C)', 'Préchauffage min (°C)']], ['inter', ['Interpass max (°C)', 'Entre-passes max (°C)']]];
  const TYPES = {
    cal: { icon: '🛠', t: ['Calibration certificate', 'Certificat d’étalonnage'], to: ['Calibration register', 'Registre d’étalonnage'] },
    qual: { icon: '🎓', t: ['Personnel certificate', 'Certificat de personnel'], to: ['Qualifications register', 'Registre des qualifications'] },
    wps: { icon: '🔥', t: ['WPS', 'DMOS'], to: ['WPS check', 'Contrôle DMOS'] },
    plate: { icon: '🏷', t: ['Equipment nameplate', 'Plaque signalétique'], to: ['New field inspection', 'Nouvelle inspection terrain'] }
  };
  const PROCESSES = ['SMAW', 'GMAW', 'FCAW', 'GTAW', 'SAW', 'MCAW'];
  // The registers' own fields, so this form always matches what they store.
  function fieldsOf(type) {
    if (type === 'plate') return PLATE.map(([k, l]) => ({ k, l }));
    if (type === 'wps') return WPS.map(([k, l]) => ({ k, l, o: k === 'process' ? PROCESSES.map((p) => [p, p]) : null }));
    return window.CYREG.REGS[type].fields.filter((f) => !['svc', 'notes', 'holder', 'months', 'visionMonths'].includes(f.k));
  }

  const css = `
.cydr-types { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-bottom: 12px; } .cydr-types button { padding: 10px; text-align: left; } .cydr-types button.on { background: var(--accent); border-color: var(--accent); color: #fff; } .cydr-types small { display: block; opacity: .8; }
.cydr-grid { display: grid; grid-template-columns: minmax(250px, 400px) 1fr; gap: 16px; align-items: start; }
.cydr-shot { position: relative; border: 1px dashed var(--line); border-radius: 12px; min-height: 200px; display: grid; place-items: center; overflow: auto; max-height: 62vh; background: rgba(255,255,255,.02); color: var(--muted); text-align: center; } .cydr-shot img { width: 100%; display: block; cursor: zoom-in; } .cydr-shot img.big { width: 240%; max-width: none; cursor: zoom-out; } .cydr-shot p { padding: 20px; }
.cydr-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .cydr-btns button { flex: 1 1 130px; } .cydr-go { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; } .cydr-btns button:disabled { opacity: .45; cursor: not-allowed; }
.cydr-form { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 9px; }
.cydr-form label { display: grid; gap: 3px; font-size: 13px; color: var(--muted); } .cydr-form input, .cydr-form select, .cydr-sel { border: 1px solid var(--line); border-left-width: 5px; border-radius: 8px; background: var(--panel); color: var(--text); padding: 8px 9px; font: inherit; min-width: 0; width: 100%; box-sizing: border-box; }
.cydr-form .high { border-left-color: #42c991; } .cydr-form .low, .cydr-form .medium { border-left-color: #e0a526; } .cydr-form .typed { border-left-color: var(--blue); }
.cydr-tag { font-size: 11.5px; } .cydr-tag.low, .cydr-tag.medium { color: #ffd27a; } .cydr-tag.high { color: #7de2b5; }
.cydr-box { border: 1px solid #e0a526; border-radius: 10px; padding: 8px 12px; margin-bottom: 10px; font-size: 13.5px; } .cydr-box ul { margin: 4px 0 0; padding-left: 18px; } .cydr-box.err { border-color: #e66b78; } .cydr-box.ok { border-color: #42c991; }
.cydr-confirm { display: flex; gap: 10px; align-items: flex-start; margin: 14px 0 4px; font-weight: 600; } .cydr-confirm input { width: 22px; height: 22px; flex: none; accent-color: var(--accent); }
.cydr-note { color: var(--muted); font-size: 12px; }
html.field .cydr-tag.low, html.field .cydr-tag.medium { color: #7a5200; } html.field .cydr-tag.high { color: #0d6b41; }
@media (max-width: 760px) { .cydr-grid { grid-template-columns: 1fr; } .cydr-shot { max-height: 46vh; } }
`;
  const blank = (type) => ({ type, photo: null, busy: false, read: false, vals: {}, sure: {}, notes: [], matches: true, ok: false, error: '', saved: '', dept: 'APVG', token: 0 });
  let st = blank('cal'), ui = null;

  // Documents have small print: larger than the photo diagnosis, still well under the server's 6 MB limit.
  function resize(file) {
    return new Promise((resolve, reject) => {
      const bad = () => reject(new Error(L('This photo could not be read. Use a JPG or PNG photo (for a PDF, take a screenshot of the page).', 'Cette photo est illisible. Utilisez une photo JPG ou PNG (pour un PDF, faites une capture d’écran de la page).')));
      if (!file || !/^image\//.test(file.type)) return bad();
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => { URL.revokeObjectURL(url); bad(); };
      img.src = url;
    });
  }

  function open(type) {
    if (!window.CYLAB || !window.CYREG) return;
    if (!document.getElementById('cydr-css')) { const s = document.createElement('style'); s.id = 'cydr-css'; s.textContent = css; document.head.appendChild(s); }
    if (type && TYPES[type] && type !== st.type) st = blank(type);
    if (st.saved) st = blank(st.type);
    ui = window.CYLAB.shell({ cls: 'cydr', badge: false, title: '📄 ' + L('Document reader', 'Lecteur de documents'), sub: L('Photograph it, compare the values, save · the AI copies, you decide', 'Photographiez, comparez les valeurs, enregistrez · l’IA recopie, vous décidez') });
    const mine = ui;
    ui.dlg.addEventListener('close', () => { if (ui === mine) ui = null; });
    ui.body.addEventListener('click', onClick); ui.body.addEventListener('input', onInput); ui.body.addEventListener('change', onChange);
    draw();
  }

  function formHtml() {
    const fields = fieldsOf(st.type);
    const label = (f) => { const x = fields.find((y) => y.k === f); return x ? T2(x.l) : f; };
    const tag = (k) => { const s = st.sure[k]; return s === 'high' ? `<span class="cydr-tag high">✓ ${L('read clearly', 'lu clairement')}</span>` : s === 'medium' || s === 'low' ? `<span class="cydr-tag low">⚠ ${L('check carefully', 'à vérifier avec soin')}</span>` : ''; };
    const notes = [...(st.matches ? [] : [L('This does not look like the kind of document you chose.', 'Ceci ne ressemble pas au type de document choisi.')]), ...st.notes.map((n) => (n.field ? `${label(n.field)} : ${L('read as', 'lu')} « ${n.read} »${L(', not usable as is', ', inutilisable tel quel')}` : n))];
    return `${notes.length ? `<div class="cydr-box"><b>⚠ ${L('Look at these points', 'Points à regarder')}</b><ul>${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
<div class="cydr-form">${fields.map((f) => {
      const v = st.vals[f.k] || '', cls = st.sure[f.k] || '', name = `<span>${esc(T2(f.l))} ${tag(f.k)}</span>`;
      if (f.o) return `<label>${name}<select class="${cls}" data-dr-f="${f.k}"><option value="">—</option>${f.o.map(([ov, ot]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(T2(ot))}</option>`).join('')}</select></label>`;
      return `<label>${name}<input class="${cls}" data-dr-f="${f.k}" value="${esc(v)}" ${f.type === 'date' ? 'type="date"' : 'maxlength="200"'}></label>`;
    }).join('')}</div>
${st.type === 'plate' ? `<p><label>${L('Inspection type', 'Type d’inspection')} <select class="cydr-sel" data-dr-dept>${[['APVG', L('Pressure equipment (APVG)', 'Appareil à pression (APVG)')], ['APL', L('Lifting equipment (APL)', 'Appareil de levage (APL)')], ['APE', L('Electrical equipment (APE)', 'Équipement électrique (APE)')], ['VT', L('Visual testing (VT)', 'Contrôle visuel (VT)')], ['UT', L('Ultrasonic testing (UT)', 'Ultrasons (UT)')], ['OTH', L('Other', 'Autre')]].map(([k, t]) => `<option value="${k}" ${st.dept === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></p>` : ''}
<label class="cydr-confirm"><input type="checkbox" data-dr-ok ${st.ok ? 'checked' : ''}><span>${L('I compared every value with the document and corrected the wrong ones.', 'J’ai comparé chaque valeur avec le document et corrigé les erreurs.')}</span></label>
<div class="cydr-btns"><button type="button" class="cydr-go" data-dr="save" ${st.ok ? '' : 'disabled'}>💾 ${L('Save to', 'Enregistrer dans')} : ${esc(T2(TYPES[st.type].to))}</button></div>`;
  }

  function draw() {
    if (!ui) return;
    const keep = ui.body.scrollTop;
    const right = st.saved ? `<div class="cydr-box ok"><b>✅ ${esc(st.saved)}</b></div><div class="cydr-btns"><button type="button" class="cydr-go" data-dr="show">${L('Open', 'Ouvrir')} : ${esc(T2(TYPES[st.type].to))}</button><button type="button" data-dr="next">📄 ${L('Read another document', 'Lire un autre document')}</button></div>`
      : st.read ? formHtml()
        : `<div class="cydr-box ok"><b>${L('How it works', 'Comment ça marche')}</b><ul><li>${L('Choose the document, then take a sharp photo, flat and without glare.', 'Choisissez le document, puis prenez une photo nette, à plat et sans reflet.')}</li><li>${L('The AI copies the printed values. Unclear values are marked.', 'L’IA recopie les valeurs imprimées. Les valeurs peu claires sont signalées.')}</li><li>${L('You compare, correct and save. Nothing is saved before that.', 'Vous comparez, corrigez et enregistrez. Rien n’est enregistré avant.')}</li></ul></div>`;
    ui.body.innerHTML = `<div class="cydr-types">${Object.entries(TYPES).map(([k, t]) => `<button type="button" data-dr-type="${k}" class="${st.type === k ? 'on' : ''}" aria-pressed="${st.type === k}">${t.icon} ${esc(T2(t.t))}<small>→ ${esc(T2(t.to))}</small></button>`).join('')}</div>
<div class="cydr-grid"><div><div class="cydr-shot">${st.photo ? `<img src="${st.photo}" alt="${esc(L('Document to read: tap to enlarge', 'Document à lire : toucher pour agrandir'))}">` : `<p>📄<br>${L('Fill the frame with the document. Keep the phone parallel to it.', 'Remplissez le cadre avec le document. Gardez le téléphone parallèle.')}</p>`}</div>
<div class="cydr-btns"><button type="button" data-dr="cam">📸 ${L('Take a photo', 'Prendre une photo')}</button><button type="button" data-dr="pick">🖼 ${L('Choose a photo', 'Choisir une photo')}</button></div>
<div class="cydr-btns"><button type="button" class="cydr-go" data-dr="read" ${st.photo && !st.busy ? '' : 'disabled'}>${st.busy ? '⏳ ' + L('Reading…', 'Lecture en cours…') : '📄 ' + L('Read the document', 'Lire le document')}</button></div>
<p class="cydr-note">🔒 ${L('When you press “Read the document”, the photo is sent to the AI service. Certificates contain personal data: make sure your company allows it, or cover what is not needed.', 'Quand vous touchez « Lire le document », la photo est envoyée au service IA. Les certificats contiennent des données personnelles : vérifiez que votre entreprise l’autorise, ou masquez ce qui est inutile.')}</p>
<input type="file" accept="image/*" capture="environment" hidden data-dr-in="cam"><input type="file" accept="image/*" hidden data-dr-in="pick"></div>
<div aria-live="polite">${st.error ? `<div class="cydr-box err">${esc(st.error)}</div>` : ''}${right}</div></div>`;
    ui.body.scrollTop = keep;
  }

  async function read() {
    if (!st.photo || st.busy) return;
    const mine = st, token = ++st.token;
    Object.assign(st, { busy: true, error: '', read: false, ok: false, vals: {}, sure: {}, notes: [] }); draw();
    let j = null, error = '';
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Read this document.', lang: L('en', 'fr'), mode: 'reader', doc: mine.type, image: { dataUrl: mine.photo } }) });
      j = await r.json().catch(() => ({}));
      if (!r.ok) error = r.status === 429 ? L('Too many requests. Wait a minute and try again.', 'Trop de demandes. Attendez une minute et réessayez.') : L('The AI could not read the document now. Try again in a moment.', 'L’IA n’a pas pu lire le document. Réessayez dans un instant.');
      else if (!j.document) error = L('The AI answer could not be used. Try again with a sharper photo.', 'La réponse de l’IA est inutilisable. Réessayez avec une photo plus nette.');
      else if (!Object.keys(j.document.fields).length && !j.document.check.length) error = L('No value could be read. Check the kind of document and take a sharper photo.', 'Aucune valeur lue. Vérifiez le type de document et prenez une photo plus nette.');
    } catch { error = L('No connection to the server.', 'Pas de connexion au serveur.'); }
    if (mine !== st || token !== st.token) return; // another document was chosen meanwhile
    st.busy = false; st.error = error;
    if (!error) {
      const d = j.document; st.read = true; st.matches = d.matches; st.notes = [...d.check, ...d.problems];
      for (const [k, f] of Object.entries(d.fields)) { if (k === 'lab') continue; st.vals[k] = f.value; st.sure[k] = f.sure; }
      if (d.fields.lab) { st.vals.cert = [st.vals.cert, d.fields.lab.value].filter(Boolean).join(' · '); if (d.fields.lab.sure !== 'high' || !st.sure.cert) st.sure.cert = d.fields.lab.sure; } // the register keeps both in one field
    }
    draw();
  }

  async function save() {
    if (!st.ok) return;
    const v = {}; for (const f of fieldsOf(st.type)) { const x = String(st.vals[f.k] || '').trim(); if (x) v[f.k] = x; }
    st.error = '';
    if (st.type === 'cal' || st.type === 'qual') {
      if (st.type === 'cal' ? !(v.ref || v.serial) : !v.name) st.error = st.type === 'cal' ? L('Give at least an internal ID or a serial number.', 'Indiquez au moins un repère interne ou un numéro de série.') : L('Give the person’s name.', 'Indiquez le nom de la personne.');
      else {
        const old = window.CYREG.match(st.type, v);
        const replace = old && confirm(L('This entry already exists in the register. OK = update it with these values. Cancel = add a second entry.', 'Cette ligne existe déjà dans le registre. OK = la mettre à jour avec ces valeurs. Annuler = ajouter une seconde ligne.'));
        if (window.CYREG.put(st.type, v, replace ? old.id : null)) st.saved = replace ? L('Entry updated in the register.', 'Ligne mise à jour dans le registre.') : L('Entry added to the register.', 'Ligne ajoutée au registre.');
        else st.error = L('Could not save: the device storage is full or blocked.', 'Enregistrement impossible : stockage de l’appareil plein ou bloqué.');
      }
    } else if (st.type === 'wps') { window.CYREG.loadWps(v); st.saved = L('The WPS ranges are ready. Now type the values measured on each pass.', 'Les plages du DMOS sont prêtes. Saisissez maintenant les valeurs mesurées à chaque passe.'); }
    else {
      const notes = [L('Read from the nameplate:', 'Relevé sur la plaque signalétique :'), ...PLATE.filter(([k]) => v[k]).map(([k, l]) => `${T2(l)}: ${v[k]}`)].join('\n');
      try { await window.CYTOOLS.createFrom(st.dept, { component: [v.kind, v.serial].filter(Boolean).join(' · '), code: v.code || '', material: v.material || '', thickness: v.thickness || '' }, notes, st.photo); st.saved = L('Inspection created, with the photo and the nameplate values.', 'Inspection créée, avec la photo et les valeurs de la plaque.'); } catch { st.error = L('Could not save the inspection on this device.', 'Impossible d’enregistrer l’inspection sur cet appareil.'); }
    }
    if (st.saved) window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'doc-reader' } }));
    draw();
  }

  function onClick(e) {
    const img = e.target.closest('.cydr-shot img'); if (img) { img.classList.toggle('big'); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.drType) { if (b.dataset.drType !== st.type) { const photo = st.saved ? null : st.photo; st = blank(b.dataset.drType); st.photo = photo; } return draw(); }
    const a = b.dataset.dr;
    if (a === 'cam' || a === 'pick') ui.body.querySelector(`[data-dr-in="${a}"]`).click();
    else if (a === 'read') read();
    else if (a === 'save') save();
    else if (a === 'next') { st = blank(st.type); draw(); }
    else if (a === 'show') { const t = st.type; ui.close(); if (t === 'plate') { if (window.CYHOME) window.CYHOME.go('tools'); else window.CYTOOLS.open(); } else window.CYREG.open(t, true); }
  }
  function onInput(e) {
    const k = e.target.dataset.drF; if (!k) return;
    st.vals[k] = e.target.value; st.sure[k] = 'typed'; e.target.className = 'typed';
    const tag = e.target.closest('label').querySelector('.cydr-tag'); if (tag) tag.remove();
  }
  async function onChange(e) {
    const t = e.target;
    if ('drOk' in t.dataset) { st.ok = t.checked; ui.body.querySelector('[data-dr="save"]').disabled = !st.ok; }
    if ('drDept' in t.dataset) st.dept = t.value;
    if (t.dataset.drIn && t.files && t.files[0]) {
      const type = st.type; let photo = null, error = '';
      try { photo = await resize(t.files[0]); } catch (x) { error = x.message; }
      st = blank(type); st.photo = photo; st.error = error; draw();
    }
  }

  const sw = document.getElementById('lang'); if (sw) sw.addEventListener('change', () => { if (ui) draw(); });
  if (window.CYLAB) window.CYLAB.register({ icon: '📄', available: () => true, open: () => open(), title: () => L('Document reader', 'Lecteur de documents'), desc: () => L('Photograph a certificate, a WPS or a nameplate: the AI fills in the form, you check it and save it to your registers.', 'Photographiez un certificat, un DMOS ou une plaque : l’IA remplit le formulaire, vous vérifiez et enregistrez dans vos registres.') });
  window.CYREADER = { open, _state: () => st };
}());
