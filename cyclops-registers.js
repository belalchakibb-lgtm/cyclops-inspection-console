/* CYCLOPS field registers — real tools for the inspection office and the site, saved on this device:
   - Calibration register: every instrument (gauges, flaw detectors, probes, blocks, yokes, UV lamps, light and
     survey meters, testers…) with its last calibration, interval and due date; status OK / due soon / overdue /
     out of service; "valid on the job date" check; CSV export, JSON backup and restore, print.
   - Qualifications register: people, method, level, scheme, certificate, expiry and last vision test; status;
     people × methods matrix; CSV export, backup, print.
   - WPS parameter check: the ranges written on a WPS against the values measured on each pass (current, voltage,
     travel speed, heat input, preheat, interpass); heat input by EN ISO 1011-1 (k factor) or ASME arc energy.
   Nothing here invents a requirement: intervals, limits and ranges are what the user types (from the procedure,
   the certificate, the WPS). Data stays on this device unless the user exports it.
   window.CYREG = { open(tab) } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const f = (v, n) => { if (!isFinite(v)) return '—'; const s = Number(v).toFixed(n == null ? 1 : n); return L(s, s.replace('.', ',')); };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const addMonths = (s, m) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '') || !isFinite(m)) return ''; const [y, mo, d] = s.split('-').map(Number); const t = new Date(y, mo - 1 + Number(m), d); if (t.getDate() !== d) t.setDate(0); return iso(t); };
  const days = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const load = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  /* ============================ register definitions ============================ */
  const CAL_TYPES = [['gauge', ['Pressure gauge', 'Manomètre']], ['recorder', ['Pressure recorder', 'Enregistreur de pression']], ['utfd', ['UT flaw detector', 'Appareil UT (détecteur)']], ['utthk', ['UT thickness gauge', 'Mesureur d’épaisseur UT']], ['probe', ['UT probe', 'Traducteur UT']], ['block', ['Calibration / reference block', 'Bloc d’étalonnage / de référence']], ['yoke', ['MT yoke / magnetic bench', 'Électroaimant MT / banc']], ['uv', ['UV-A lamp', 'Lampe UV-A']], ['lux', ['Light / UV meter', 'Luxmètre / radiomètre UV']], ['field', ['Field indicator / gaussmeter', 'Indicateur de champ / teslamètre']], ['dens', ['Densitometer', 'Densitomètre']], ['strip', ['Density step strip', 'Bande de densités étalon']], ['survey', ['Radiation survey meter', 'Radiamètre']], ['dosi', ['Electronic dosimeter', 'Dosimètre électronique']], ['load', ['Load cell / dynamometer', 'Capteur de force / dynamomètre']], ['insul', ['Insulation tester', 'Mégohmmètre']], ['multi', ['Multimeter / clamp meter', 'Multimètre / pince']], ['loop', ['Loop / RCD tester', 'Contrôleur de boucle / DDR']], ['earth', ['Earth resistance tester', 'Telluromètre']], ['ir', ['Thermal camera', 'Caméra thermique']], ['coat', ['Coating thickness gauge', 'Mesureur d’épaisseur de revêtement']], ['weld', ['Weld gauge', 'Jauge de soudure']], ['caliper', ['Caliper / micrometer / tape', 'Pied à coulisse / micromètre / mètre']], ['thermo', ['Thermometer / temperature crayon', 'Thermomètre / crayon thermique']], ['hard', ['Hardness tester', 'Duromètre']], ['other', ['Other', 'Autre']]];
  const METHODS = ['UT', 'RT', 'MT', 'PT', 'VT', 'ET', 'LT', 'PAUT', 'TOFD', 'IRT', ['Welding inspector', 'Inspecteur soudage'], ['Lifting (APL)', 'Levage (APL)'], ['Electrical (APE)', 'Électrique (APE)'], ['Pressure (APVG)', 'Pression (APVG)'], ['Other', 'Autre']];
  const SCHEMES = ['ISO 9712', 'SNT-TC-1A', 'ASNT ACCP', 'ANSI/ASNT CP-189', 'EN 4179 / NAS 410', 'CSWIP', 'IWI / IIW', 'AWS CWI', 'API 510 / 570 / 653', ['Employer / national', 'Employeur / national'], ['Other', 'Autre']];
  const opt = (x) => (Array.isArray(x) ? x : [x, x]);

  const REGS = {
    cal: {
      key: 'cyclops-reg-cal-v1', icon: '🛠', t: ['Calibration register', 'Registre d’étalonnage'],
      fields: [
        { k: 'type', l: ['Instrument type', 'Type d’instrument'], o: CAL_TYPES.map(([v, t]) => [v, t]) },
        { k: 'ref', l: ['Internal ID / tag', 'Repère interne'] }, { k: 'serial', l: ['Serial number', 'N° de série'] }, { k: 'model', l: ['Make / model', 'Marque / modèle'] },
        { k: 'range', l: ['Range / size', 'Étendue / dimension'] }, { k: 'holder', l: ['Holder / location', 'Détenteur / lieu'] },
        { k: 'last', l: ['Last calibration', 'Dernier étalonnage'], type: 'date' }, { k: 'months', l: ['Interval (months, from your procedure)', 'Périodicité (mois, selon votre procédure)'], type: 'num' },
        { k: 'due', l: ['Due date (blank = last + interval)', 'Échéance (vide = dernier + périodicité)'], type: 'date' },
        { k: 'cert', l: ['Certificate no. / lab', 'N° de certificat / laboratoire'] },
        { k: 'svc', l: ['Service status', 'État'], o: [['in', ['In service', 'En service']], ['out', ['Out of service / quarantine', 'Hors service / quarantaine']]] },
        { k: 'notes', l: ['Notes', 'Remarques'], type: 'area' }
      ],
      due: (r) => r.due || addMonths(r.last, num(r.months)),
      status(r, on) {
        const d = this.due(r), ref = on || today();
        if (r.svc === 'out') return ['out', L('Out of service', 'Hors service')];
        if (!d) return ['none', L('No due date', 'Sans échéance')];
        const left = days(ref, d);
        if (left < 0) return ['over', L(`Overdue ${-left} d`, `Dépassé de ${-left} j`)];
        if (left <= 30) return ['soon', L(`Due in ${left} d`, `Échéance dans ${left} j`)];
        return ['ok', L(`Valid · ${left} d`, `Valide · ${left} j`)];
      },
      cols: (r) => [T((CAL_TYPES.find((x) => x[0] === r.type) || [0, [r.type || '—', r.type || '—']])[1]), r.ref, r.serial, r.holder, REGS.cal.due(r)],
      head: [['Type', 'Type'], ['ID', 'Repère'], ['Serial', 'N° série'], ['Holder', 'Détenteur'], ['Due', 'Échéance']]
    },
    qual: {
      key: 'cyclops-reg-qual-v1', icon: '🎓', t: ['Qualifications register', 'Registre des qualifications'],
      fields: [
        { k: 'name', l: ['Name', 'Nom'] }, { k: 'company', l: ['Company / team', 'Société / équipe'] },
        { k: 'method', l: ['Method / field', 'Méthode / domaine'], o: METHODS.map((m) => [opt(m)[0], opt(m)]) },
        { k: 'level', l: ['Level', 'Niveau'], o: [['1', ['Level 1', 'Niveau 1']], ['2', ['Level 2', 'Niveau 2']], ['3', ['Level 3', 'Niveau 3']], ['-', ['Not applicable', 'Sans objet']]] },
        { k: 'scheme', l: ['Scheme', 'Schéma de certification'], o: SCHEMES.map((m) => [opt(m)[0], opt(m)]) },
        { k: 'sector', l: ['Sector / product (e.g. welds, castings)', 'Secteur / produit (ex. soudures, pièces moulées)'] },
        { k: 'cert', l: ['Certificate number', 'N° de certificat'] }, { k: 'issued', l: ['Issued', 'Délivré le'], type: 'date' },
        { k: 'expiry', l: ['Expiry (from the certificate)', 'Expiration (selon le certificat)'], type: 'date' },
        { k: 'vision', l: ['Last vision test', 'Dernier test de vision'], type: 'date' }, { k: 'visionMonths', l: ['Vision test interval (months, from your scheme)', 'Périodicité du test de vision (mois, selon votre schéma)'], type: 'num' },
        { k: 'notes', l: ['Notes', 'Remarques'], type: 'area' }
      ],
      status(r, on) {
        const ref = on || today();
        if (!r.expiry) return ['none', L('No expiry date', 'Sans date d’expiration')];
        const left = days(ref, r.expiry);
        if (left < 0) return ['over', L(`Expired ${-left} d ago`, `Expiré depuis ${-left} j`)];
        const vm = num(r.visionMonths), vDue = r.vision && isFinite(vm) ? addMonths(r.vision, vm) : '';
        if (vDue && days(ref, vDue) < 0) return ['over', L('Vision test overdue', 'Test de vision dépassé')];
        if (left <= 90) return ['soon', L(`Expires in ${left} d`, `Expire dans ${left} j`)];
        if (vDue && days(ref, vDue) <= 30) return ['soon', L('Vision test due soon', 'Test de vision bientôt dû')];
        return ['ok', L(`Valid · ${left} d`, `Valide · ${left} j`)];
      },
      cols: (r) => [r.name, T(opt((METHODS.find((m) => opt(m)[0] === r.method)) || r.method || '—')), r.level === '-' ? '—' : r.level ? 'L' + r.level : '—', T(opt((SCHEMES.find((m) => opt(m)[0] === r.scheme)) || r.scheme || '—')), r.expiry],
      head: [['Name', 'Nom'], ['Method', 'Méthode'], ['Level', 'Niveau'], ['Scheme', 'Schéma'], ['Expiry', 'Expiration']]
    }
  };
  const STATUS_CLS = { ok: 'ok', soon: 'soon', over: 'over', out: 'out', none: 'none' };

  /* ============================ state and drawing ============================ */
  let ui = null, tab = 'cal', edit = null, q = '', filter = 'all', onDate = '', view = 'list';
  const rows = (k) => load(REGS[k].key);

  function summary(k, list) {
    const c = { ok: 0, soon: 0, over: 0, out: 0, none: 0 };
    list.forEach((r) => { c[REGS[k].status(r)[0]]++; });
    const chip = (key, label) => `<button type="button" class="cyrg-chip ${STATUS_CLS[key]} ${filter === key ? 'on' : ''}" data-rg-filter="${key}">${label} <b>${c[key]}</b></button>`;
    return `<div class="cyrg-chips"><button type="button" class="cyrg-chip ${filter === 'all' ? 'on' : ''}" data-rg-filter="all">${L('All', 'Tous')} <b>${list.length}</b></button>${chip('ok', L('Valid', 'Valides'))}${chip('soon', L('Due soon', 'Bientôt'))}${chip('over', k === 'cal' ? L('Overdue', 'Dépassés') : L('Expired / vision', 'Expirés / vision'))}${k === 'cal' ? chip('out', L('Out of service', 'Hors service')) : ''}${chip('none', L('No date', 'Sans date'))}</div>`;
  }
  function formHtml(k) {
    const R = REGS[k], r = edit.data;
    return `<form class="cyrg-form" data-rg-form><h3>${edit.id ? L('Edit', 'Modifier') : L('Add', 'Ajouter')} — ${esc(T(R.t))}</h3><div class="cyrg-grid">${R.fields.map((fd) => {
      const v = r[fd.k] == null ? '' : r[fd.k], lab = `<span>${esc(T(fd.l))}</span>`;
      if (fd.o) return `<label>${lab}<select data-rg-f="${fd.k}"><option value="">—</option>${fd.o.map(([ov, ot]) => `<option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(T(ot))}</option>`).join('')}</select></label>`;
      if (fd.type === 'area') return `<label class="wide">${lab}<textarea data-rg-f="${fd.k}" rows="2">${esc(v)}</textarea></label>`;
      return `<label>${lab}<input data-rg-f="${fd.k}" value="${esc(v)}" ${fd.type === 'date' ? 'type="date"' : fd.type === 'num' ? 'inputmode="decimal"' : ''}></label>`;
    }).join('')}</div>${k === 'cal' ? `<p class="cyrg-hint">${L('Calculated due date', 'Échéance calculée')}: <b data-rg-due>${esc(REGS.cal.due(r) || '—')}</b></p>` : ''}
<div class="cyrg-btns"><button type="submit" class="cyrg-go">💾 ${L('Save', 'Enregistrer')}</button><button type="button" data-rg-cancel>${L('Cancel', 'Annuler')}</button>${edit.id ? `<button type="button" data-rg-del="${esc(edit.id)}" class="cyrg-danger">🗑 ${L('Delete', 'Supprimer')}</button>` : ''}</div></form>`;
  }
  function matrixHtml(list) {
    const names = [...new Set(list.map((r) => r.name || '?'))].sort();
    const meths = [...new Set(list.map((r) => r.method || '?'))];
    if (!list.length) return '';
    return `<div class="cyrg-scroll"><table class="cyrg-table cyrg-matrix"><thead><tr><th>${L('Name', 'Nom')}</th>${meths.map((m) => `<th>${esc(T(opt(METHODS.find((x) => opt(x)[0] === m) || m)))}</th>`).join('')}</tr></thead><tbody>${names.map((n) => `<tr><th>${esc(n)}</th>${meths.map((m) => { const r = list.filter((x) => (x.name || '?') === n && (x.method || '?') === m).sort((a, b) => String(b.level).localeCompare(String(a.level)))[0]; if (!r) return '<td></td>'; const st = REGS.qual.status(r); return `<td class="${STATUS_CLS[st[0]]}" title="${esc(st[1])}">${r.level && r.level !== '-' ? 'L' + esc(r.level) : '✓'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function listHtml(k) {
    const R = REGS[k], all = rows(k);
    const words = q.trim().toLowerCase();
    const shown = all.filter((r) => (filter === 'all' || R.status(r)[0] === filter) && (!words || Object.values(r).join(' ').toLowerCase().includes(words)))
      .sort((a, b) => { const o = { over: 0, out: 1, soon: 2, none: 3, ok: 4 }; return o[R.status(a)[0]] - o[R.status(b)[0]]; });
    let jobCheck = '';
    if (k === 'cal' && onDate) {
      const bad = all.filter((r) => r.svc !== 'out' && ['over', 'none'].includes(R.status(r, onDate)[0]));
      jobCheck = `<div class="cyrg-job ${bad.length ? 'ko' : 'ok'}">${bad.length ? L(`${bad.length} instrument(s) not valid on ${onDate}:`, `${bad.length} instrument(s) non valide(s) le ${onDate} :`) + ' ' + bad.map((r) => esc(r.ref || r.serial || '?')).join(', ') : L(`All in-service instruments are valid on ${onDate}.`, `Tous les instruments en service sont valides le ${onDate}.`)}</div>`;
    }
    return `${summary(k, all)}
<div class="cyrg-bar"><input type="search" data-rg-q value="${esc(q)}" placeholder="${esc(L('Search…', 'Rechercher…'))}" aria-label="${esc(L('Search the register', 'Rechercher dans le registre'))}">
${k === 'cal' ? `<label class="cyrg-on">${L('Valid on job date', 'Valide à la date du travail')} <input type="date" data-rg-on value="${esc(onDate)}"></label>` : `<button type="button" data-rg-view="${view === 'list' ? 'matrix' : 'list'}">${view === 'list' ? '▦ ' + L('People × methods', 'Personnes × méthodes') : '☰ ' + L('List', 'Liste')}</button>`}
<button type="button" class="cyrg-go" data-rg-add>＋ ${L('Add', 'Ajouter')}</button></div>${jobCheck}
${k === 'qual' && view === 'matrix' ? matrixHtml(all) : shown.length ? `<div class="cyrg-scroll"><table class="cyrg-table"><thead><tr>${R.head.map((h) => `<th>${esc(T(h))}</th>`).join('')}<th>${L('Status', 'État')}</th><th></th></tr></thead><tbody>${shown.map((r) => { const st = R.status(r); return `<tr><td>${R.cols(r).map((c) => esc(c || '—')).join('</td><td>')}</td><td><span class="cyrg-st ${STATUS_CLS[st[0]]}">${esc(st[1])}</span></td><td><button type="button" data-rg-edit="${esc(r.id)}" aria-label="${esc(L('Edit', 'Modifier'))}">✎</button></td></tr>`; }).join('')}</tbody></table></div>` : `<p class="cyrg-empty">${all.length ? L('Nothing matches.', 'Aucun résultat.') : L('Empty register: add the first entry, or restore a backup.', 'Registre vide : ajoutez une première ligne ou restaurez une sauvegarde.')}</p>`}
<div class="cyrg-btns cyrg-io"><button type="button" data-rg-csv>⬇ CSV (Excel)</button><button type="button" data-rg-backup>⬇ ${L('Backup (JSON)', 'Sauvegarde (JSON)')}</button><button type="button" data-rg-restore>⬆ ${L('Restore / merge a backup', 'Restaurer / fusionner une sauvegarde')}</button>${window.CYREADER ? `<button type="button" data-rg-read>📄 ${L('Read a certificate (photo)', 'Lire un certificat (photo)')}</button>` : ''}<button type="button" data-rg-print>🖨 ${L('Print', 'Imprimer')}</button><input type="file" accept=".json,application/json" data-rg-file hidden></div>
<p class="cyrg-hint">${L('Saved only on this device. Export a backup to keep a copy or to move the register to another device. Intervals and limits come from your procedures and certificates.', 'Enregistré uniquement sur cet appareil. Exportez une sauvegarde pour garder une copie ou transférer le registre. Périodicités et limites viennent de vos procédures et certificats.')}</p>`;
  }

  /* ---------- WPS parameter check ---------- */
  const WPS_KEY = 'cyclops-reg-wps-v1';
  const PROC = [['SMAW', 0.8], ['GMAW', 0.8], ['FCAW', 0.8], ['GTAW', 0.6], ['SAW', 1.0], ['MCAW', 0.8]];
  let wps = null;
  const blankWps = () => ({ id: uid(), name: '', process: 'SMAW', rule: 'iso', imin: '', imax: '', umin: '', umax: '', vmin: '', vmax: '', qmin: '', qmax: '', pre: '', inter: '', passes: [{ n: '1', i: '', u: '', v: '', len: '', time: '', pre: '', inter: '' }] });
  function heat(p, w) {
    const k = w.rule === 'iso' ? (PROC.find((x) => x[0] === w.process) || [0, 1])[1] : 1;
    let v = num(p.v); if (!isFinite(v) && isFinite(num(p.len)) && isFinite(num(p.time)) && num(p.time) > 0) v = num(p.len) / num(p.time) * 60;
    const q = k * num(p.i) * num(p.u) * 60 / (v * 1000);
    return { v, q, k };
  }
  const within = (x, lo, hi) => { if (!isFinite(x)) return null; if (isFinite(num(lo)) && x < num(lo)) return false; if (isFinite(num(hi)) && x > num(hi)) return false; return true; };
  function wpsHtml() {
    if (!wps) wps = blankWps();
    const saved = load(WPS_KEY), w = wps;
    const inp = (k, ph) => `<input data-wp="${k}" value="${esc(w[k])}" inputmode="decimal" placeholder="${esc(ph || '')}">`;
    const cell = (ok, txt) => `<td class="${ok === null ? '' : ok ? 'ok' : 'over'}">${txt}</td>`;
    const res = w.passes.map((p) => { const h = heat(p, w); return { p, h, ci: within(num(p.i), w.imin, w.imax), cu: within(num(p.u), w.umin, w.umax), cv: within(h.v, w.vmin, w.vmax), cq: within(h.q, w.qmin, w.qmax), cp: isFinite(num(p.pre)) && isFinite(num(w.pre)) ? num(p.pre) >= num(w.pre) : null, ct: isFinite(num(p.inter)) && isFinite(num(w.inter)) ? num(p.inter) <= num(w.inter) : null }; });
    const bad = res.filter((r) => [r.ci, r.cu, r.cv, r.cq, r.cp, r.ct].includes(false)).length;
    return `<p class="cyrg-hint">${L('Type the ranges written on the WPS, then the values measured on each pass. CYCLOPS checks each value against the WPS ranges — the WPS and its qualification (PQR) decide what is allowed.', 'Saisissez les plages écrites sur le DMOS, puis les valeurs mesurées à chaque passe. CYCLOPS compare chaque valeur aux plages du DMOS — le DMOS et sa qualification (QMOS) décident de ce qui est permis.')}</p>
<div class="cyrg-wps"><label><span>${L('WPS reference', 'Référence du DMOS')}</span><input data-wp="name" value="${esc(w.name)}"></label>
<label><span>${L('Process', 'Procédé')}</span><select data-wp="process">${PROC.map(([p]) => `<option ${w.process === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
<label><span>${L('Heat input rule', 'Règle d’apport de chaleur')}</span><select data-wp="rule"><option value="iso" ${w.rule === 'iso' ? 'selected' : ''}>EN ISO 1011-1 (k × U × I ÷ v)</option><option value="asme" ${w.rule === 'asme' ? 'selected' : ''}>${L('Arc energy U × I ÷ v (e.g. ASME IX QW-409.1)', 'Énergie d’arc U × I ÷ v (ex. ASME IX QW-409.1)')}</option></select></label>
<label><span>${L('Current (A) min–max', 'Intensité (A) min–max')}</span><span class="cyrg-rng">${inp('imin', 'min')}${inp('imax', 'max')}</span></label>
<label><span>${L('Voltage (V) min–max', 'Tension (V) min–max')}</span><span class="cyrg-rng">${inp('umin', 'min')}${inp('umax', 'max')}</span></label>
<label><span>${L('Travel speed (mm/min) min–max', 'Vitesse (mm/min) min–max')}</span><span class="cyrg-rng">${inp('vmin', 'min')}${inp('vmax', 'max')}</span></label>
<label><span>${L('Heat input (kJ/mm) min–max', 'Apport (kJ/mm) min–max')}</span><span class="cyrg-rng">${inp('qmin', 'min')}${inp('qmax', 'max')}</span></label>
<label><span>${L('Preheat min (°C)', 'Préchauffage min (°C)')}</span>${inp('pre')}</label><label><span>${L('Interpass max (°C)', 'Entre-passes max (°C)')}</span>${inp('inter')}</label></div>
<h3>${L('Measured on each pass', 'Mesures à chaque passe')}</h3>
<div class="cyrg-scroll"><table class="cyrg-table cyrg-passes"><thead><tr><th>${L('Pass', 'Passe')}</th><th>I (A)</th><th>U (V)</th><th>${L('Speed mm/min', 'Vitesse mm/min')}</th><th>${L('or length mm', 'ou longueur mm')}</th><th>${L('+ time s', '+ temps s')}</th><th>${L('Preheat °C', 'Préch. °C')}</th><th>${L('Interpass °C', 'Entre-p. °C')}</th><th></th></tr></thead><tbody>
${w.passes.map((p, i) => `<tr>${['n', 'i', 'u', 'v', 'len', 'time', 'pre', 'inter'].map((k) => `<td><input data-wpp="${i}:${k}" value="${esc(p[k])}" inputmode="decimal" aria-label="${esc(k)}"></td>`).join('')}<td><button type="button" data-wp-delpass="${i}" aria-label="${L('Remove pass', 'Supprimer la passe')}">✕</button></td></tr>`).join('')}</tbody></table></div>
<div class="cyrg-btns"><button type="button" data-wp-addpass>＋ ${L('Add a pass', 'Ajouter une passe')}</button></div>
<h3>${L('Check against the WPS', 'Contrôle par rapport au DMOS')} ${res.length ? `<span class="cyrg-st ${bad ? 'over' : 'ok'}">${bad ? L(`${bad} pass(es) outside the WPS`, `${bad} passe(s) hors DMOS`) : L('All entered values within the WPS', 'Toutes les valeurs saisies dans le DMOS')}</span>` : ''}</h3>
<div class="cyrg-scroll"><table class="cyrg-table"><thead><tr><th>${L('Pass', 'Passe')}</th><th>I</th><th>U</th><th>${L('Speed', 'Vitesse')}</th><th>${L('Heat input', 'Apport')}</th><th>${L('Preheat', 'Préch.')}</th><th>${L('Interpass', 'Entre-p.')}</th></tr></thead><tbody>
${res.map((r) => `<tr><td>${esc(r.p.n || '?')}</td>${cell(r.ci, isFinite(num(r.p.i)) ? f(num(r.p.i), 0) + ' A' : '—')}${cell(r.cu, isFinite(num(r.p.u)) ? f(num(r.p.u), 1) + ' V' : '—')}${cell(r.cv, isFinite(r.h.v) ? f(r.h.v, 0) + ' mm/min' : '—')}${cell(r.cq, isFinite(r.h.q) ? f(r.h.q, 2) + ' kJ/mm' : '—')}${cell(r.cp, isFinite(num(r.p.pre)) ? f(num(r.p.pre), 0) + ' °C' : '—')}${cell(r.ct, isFinite(num(r.p.inter)) ? f(num(r.p.inter), 0) + ' °C' : '—')}</tr>`).join('')}</tbody></table></div>
<p class="cyrg-hint">${w.rule === 'iso' ? L(`Q = k × U × I × 60 ÷ (v × 1000), k = ${(PROC.find((x) => x[0] === w.process) || [0, 1])[1]} for ${w.process} (EN ISO 1011-1).`, `Q = k × U × I × 60 ÷ (v × 1000), k = ${(PROC.find((x) => x[0] === w.process) || [0, 1])[1]} pour ${w.process} (EN ISO 1011-1).`) : L('Arc energy = U × I × 60 ÷ (v × 1000), without efficiency factor. With waveform-controlled power sources ASME IX also allows instantaneous energy or power — use the method your WPS states.', 'Énergie d’arc = U × I × 60 ÷ (v × 1000), sans facteur de rendement. Avec des générateurs à forme d’onde contrôlée, l’ASME IX permet aussi l’énergie ou la puissance instantanée — utilisez la méthode indiquée sur votre DMOS.')} ${L('Verify the edition.', 'Vérifiez l’édition.')}</p>
<div class="cyrg-btns"><button type="button" class="cyrg-go" data-wp-save>💾 ${L('Save this check', 'Enregistrer ce contrôle')}</button><button type="button" data-wp-new>＋ ${L('New check', 'Nouveau contrôle')}</button><button type="button" data-rg-print>🖨 ${L('Print', 'Imprimer')}</button></div>
${saved.length ? `<h3>${L('Saved checks', 'Contrôles enregistrés')}</h3><ul class="cyrg-saved">${saved.map((s, i) => `<li><button type="button" data-wp-load="${i}">${esc(s.name || L('(no reference)', '(sans référence)'))} · ${esc(s.process)} · ${s.passes.length} ${L('pass(es)', 'passe(s)')}${s.savedAt ? ' · ' + esc(s.savedAt.slice(0, 10)) : ''}</button><button type="button" data-wp-del="${i}" aria-label="${L('Delete', 'Supprimer')}">🗑</button></li>`).join('')}</ul>` : ''}`;
  }

  const TABS = [['cal', '🛠', ['Calibration', 'Étalonnage']], ['qual', '🎓', ['Qualifications', 'Qualifications']], ['wps', '🔥', ['WPS check', 'Contrôle DMOS']]];
  function draw() {
    if (!ui || !ui.dlg.isConnected) return;
    const keep = ui.body.scrollTop;
    const inner = tab === 'wps' ? wpsHtml() : edit ? formHtml(tab) : listHtml(tab);
    ui.body.innerHTML = `<nav class="cylab-tabs">${TABS.map(([k, ic, t]) => `<button type="button" data-rg-tab="${k}" class="${tab === k ? 'on' : ''}">${ic} ${esc(T(t))}</button>`).join('')}</nav>${inner}`;
    ui.body.scrollTop = keep;
  }

  /* ---------- export / import / print ---------- */
  function download(name, text, type) {
    const blob = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function csv(k) {
    const R = REGS[k], list = rows(k);
    const head = [...R.fields.map((fd) => T(fd.l)), L('Status', 'État')].concat(k === 'cal' ? [L('Due date used', 'Échéance retenue')] : []);
    const line = (a) => a.map((x) => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`).join(';');
    const body = list.map((r) => line([...R.fields.map((fd) => { const v = r[fd.k]; return fd.o ? T((fd.o.find((o) => String(o[0]) === String(v)) || [0, v || ''])[1]) : v; }), R.status(r)[1]].concat(k === 'cal' ? [R.due(r)] : [])));
    download(`cyclops-${k === 'cal' ? 'calibration' : 'qualifications'}-${today()}.csv`, '﻿' + [line(head), ...body].join('\r\n'), 'text/csv;charset=utf-8');
  }
  function backup(k) { download(`cyclops-${k}-backup-${today()}.json`, JSON.stringify({ cyclops: k, version: 1, at: new Date().toISOString(), rows: rows(k) }, null, 1), 'application/json'); }
  function restore(k, file) {
    const rd = new FileReader();
    rd.onload = () => {
      let data; try { data = JSON.parse(String(rd.result)); } catch { return alert(L('This file is not a CYCLOPS backup.', 'Ce fichier n’est pas une sauvegarde CYCLOPS.')); }
      const inc = Array.isArray(data) ? data : data && data.cyclops === k && Array.isArray(data.rows) ? data.rows : null;
      if (!inc) return alert(L('This backup is for another register.', 'Cette sauvegarde est pour un autre registre.'));
      const list = rows(k), byId = new Map(list.map((r) => [r.id, r])); let added = 0, updated = 0;
      inc.filter((r) => r && typeof r === 'object').forEach((r) => { const c = {}; REGS[k].fields.forEach((fd) => { if (r[fd.k] != null) c[fd.k] = String(r[fd.k]).slice(0, 500); }); c.id = String(r.id || uid()).slice(0, 40); if (byId.has(c.id)) { Object.assign(byId.get(c.id), c); updated++; } else { list.push(c); byId.set(c.id, c); added++; } });
      save(REGS[k].key, list); draw();
      alert(L(`${added} added, ${updated} updated.`, `${added} ajouté(s), ${updated} mis à jour.`));
    };
    rd.readAsText(file);
  }
  function printNow() {
    const content = tab === 'wps' ? ui.body.querySelectorAll('.cyrg-table') : ui.body.querySelectorAll('.cyrg-table');
    const title = tab === 'wps' ? L('WPS parameter check', 'Contrôle des paramètres du DMOS') + (wps && wps.name ? ' — ' + wps.name : '') : T(REGS[tab].t);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12px/1.35 system-ui,sans-serif;margin:20px;color:#111}h1{font-size:17px}table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border:1px solid #999;padding:4px 6px;text-align:left}th{background:#eef1f7}td.ok,.ok{background:#e3f6ec}td.over,.over{background:#fbe1e4}td.soon,.soon{background:#fff2d6}td.out,.out{background:#e6e6e6}input{border:0;font:inherit;width:100%}button{display:none}</style></head><body><h1>${esc(title)}</h1><p>AQCS · CYCLOPS · ${today()}</p>${[...content].map((t) => t.outerHTML.replace(/<input[^>]*value="([^"]*)"[^>]*>/g, '$1')).join('')}</body></html>`;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch { /* blocked */ } setTimeout(() => fr.remove(), 1500); }, 250);
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.rgTab) { tab = d.rgTab; edit = null; filter = 'all'; q = ''; draw(); ui.body.scrollTop = 0; return; }
    if (d.rgFilter) { filter = d.rgFilter; return draw(); }
    if (d.rgView) { view = d.rgView; return draw(); }
    if ('rgAdd' in d) { edit = { id: null, data: tab === 'cal' ? { svc: 'in' } : {} }; draw(); ui.body.scrollTop = 0; return; }
    if (d.rgEdit) { const r = rows(tab).find((x) => x.id === d.rgEdit); if (r) { edit = { id: r.id, data: { ...r } }; draw(); ui.body.scrollTop = 0; } return; }
    if ('rgCancel' in d) { edit = null; return draw(); }
    if (d.rgDel) { if (!confirm(L('Delete this entry from the register on this device? This cannot be undone (unless you have a backup).', 'Supprimer cette ligne du registre sur cet appareil ? Action définitive (sauf sauvegarde).'))) return; save(REGS[tab].key, rows(tab).filter((r) => r.id !== d.rgDel)); edit = null; return draw(); }
    if ('rgCsv' in d) return csv(tab);
    if ('rgBackup' in d) return backup(tab);
    if ('rgRestore' in d) { const i = ui.body.querySelector('[data-rg-file]'); if (i) i.click(); return; }
    if ('rgRead' in d) return window.CYREADER.open(tab);
    if ('rgPrint' in d) return printNow();
    if ('wpAddpass' in d) { const last = wps.passes[wps.passes.length - 1] || {}; wps.passes.push({ n: String(wps.passes.length + 1), i: '', u: '', v: '', len: '', time: '', pre: '', inter: last.inter || '' }); return draw(); }
    if (d.wpDelpass) { wps.passes.splice(Number(d.wpDelpass), 1); if (!wps.passes.length) wps.passes.push({ n: '1' }); return draw(); }
    if ('wpSave' in d) { const list = load(WPS_KEY); const copy = JSON.parse(JSON.stringify({ ...wps, savedAt: new Date().toISOString() })); const i = list.findIndex((x) => x.id === wps.id); if (i >= 0) list[i] = copy; else list.unshift(copy); save(WPS_KEY, list.slice(0, 100)); return draw(); }
    if ('wpNew' in d) { wps = blankWps(); return draw(); }
    if (d.wpLoad) { const s = load(WPS_KEY)[Number(d.wpLoad)]; if (s) wps = JSON.parse(JSON.stringify(s)); return draw(); }
    if (d.wpDel) { if (!confirm(L('Delete this saved check?', 'Supprimer ce contrôle enregistré ?'))) return; const list = load(WPS_KEY); list.splice(Number(d.wpDel), 1); save(WPS_KEY, list); return draw(); }
  }
  function onSubmit(e) {
    if (!e.target.matches('[data-rg-form]')) return; e.preventDefault();
    const r = edit.data, R = REGS[tab];
    const need = tab === 'cal' ? (r.ref || r.serial) : r.name;
    if (!need) return alert(tab === 'cal' ? L('Give at least an internal ID or a serial number.', 'Indiquez au moins un repère interne ou un numéro de série.') : L('Give the person’s name.', 'Indiquez le nom de la personne.'));
    const list = rows(tab), clean = {}; R.fields.forEach((fd) => { if (r[fd.k] != null && r[fd.k] !== '') clean[fd.k] = String(r[fd.k]).slice(0, 500); });
    clean.id = edit.id || uid();
    const i = list.findIndex((x) => x.id === clean.id); if (i >= 0) list[i] = clean; else list.push(clean);
    if (!save(R.key, list)) alert(L('Could not save: the device storage is full or blocked.', 'Enregistrement impossible : stockage de l’appareil plein ou bloqué.'));
    edit = null; draw();
  }
  function onInput(e) {
    const t = e.target, d = t.dataset;
    if (d.rgF != null && edit) { edit.data[d.rgF] = t.value; if (tab === 'cal' && ['last', 'months', 'due'].includes(d.rgF)) { const o = ui.body.querySelector('[data-rg-due]'); if (o) o.textContent = REGS.cal.due(edit.data) || '—'; } return; }
    if ('rgQ' in d) { q = t.value; const pos = t.selectionStart; draw(); const n = ui.body.querySelector('[data-rg-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* type=search */ } } return; }
    if ('rgOn' in d && e.type === 'change') { onDate = t.value; return draw(); }
    if ('rgFile' in d && e.type === 'change') { if (t.files && t.files[0]) restore(tab, t.files[0]); t.value = ''; return; }
    if (d.wp) { wps[d.wp] = t.value; if (e.type === 'change') draw(); return; }
    if (d.wpp) { const [i, k] = d.wpp.split(':'); wps.passes[Number(i)][k] = t.value; if (e.type === 'change') draw(); }
  }

  const css = `
.cyrg-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; } .cyrg-chip { border-radius: 99px; padding: 5px 12px; font-size: 13px; } .cyrg-chip b { margin-left: 4px; }
.cyrg-chip.ok { border-color: #42c991; } .cyrg-chip.soon { border-color: #e0a526; } .cyrg-chip.over { border-color: #e66b78; } .cyrg-chip.out { border-color: #8a93a8; } .cyrg-chip.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cyrg-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; } .cyrg-bar input[type=search] { flex: 1; min-width: 160px; }
.cyrg-bar input, .cyrg-form input, .cyrg-form select, .cyrg-form textarea, .cyrg-wps input, .cyrg-wps select, .cyrg-passes input { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); padding: 7px 9px; font: inherit; min-width: 0; }
.cyrg-on { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; color: var(--muted); }
.cyrg-go { background: var(--accent); border-color: var(--accent); color: #fff; } .cyrg-danger { border-color: #e66b78; color: #ffadb4; }
.cyrg-scroll { overflow-x: auto; } .cyrg-table { border-collapse: collapse; width: 100%; font-size: 13.5px; } .cyrg-table th, .cyrg-table td { border-bottom: 1px solid var(--line); padding: 7px 8px; text-align: left; white-space: nowrap; } .cyrg-table thead th { color: var(--muted); font-weight: 600; }
.cyrg-table td.ok { background: rgba(28, 106, 78, .35); } .cyrg-table td.over { background: rgba(130, 47, 61, .45); } .cyrg-table td.soon { background: rgba(224, 165, 38, .25); } .cyrg-table td.out, .cyrg-table td.none { background: rgba(120, 130, 150, .2); }
.cyrg-matrix td { text-align: center; font-weight: 700; }
.cyrg-st { display: inline-block; border-radius: 99px; padding: 2px 9px; font-size: 12px; border: 1px solid var(--line); } .cyrg-st.ok { border-color: #42c991; color: #7de2b5; } .cyrg-st.soon { border-color: #e0a526; color: #ffd27a; } .cyrg-st.over { border-color: #e66b78; color: #ffadb4; } .cyrg-st.out, .cyrg-st.none { color: var(--muted); }
.cyrg-job { border-radius: 8px; padding: 8px 12px; margin-bottom: 10px; font-size: 13.5px; } .cyrg-job.ok { border: 1px solid #42c991; } .cyrg-job.ko { border: 1px solid #e66b78; background: rgba(130, 47, 61, .2); }
.cyrg-grid, .cyrg-wps { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 9px; } .cyrg-grid label, .cyrg-wps label { display: grid; gap: 3px; font-size: 13px; color: var(--muted); } .cyrg-grid .wide { grid-column: 1 / -1; }
.cyrg-rng { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cyrg-passes input { width: 86px; padding: 5px 7px; } .cyrg-passes td { padding: 4px; }
.cyrg-btns { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; } .cyrg-io { margin-top: 14px; }
.cyrg-hint, .cyrg-empty { color: var(--muted); font-size: 12.5px; }
.cyrg-saved { list-style: none; padding: 0; display: grid; gap: 5px; } .cyrg-saved li { display: flex; gap: 6px; } .cyrg-saved li button:first-child { flex: 1; text-align: left; }
html.field .cyrg-table td.ok { background: #d9f3e6; } html.field .cyrg-table td.over { background: #f9d6db; } html.field .cyrg-table td.soon { background: #fff0cc; }
`;
  function open(which) {
    if (!window.CYLAB) return;
    if (which && TABS.some((x) => x[0] === which)) tab = which;
    edit = null; filter = 'all'; q = '';
    if (!document.getElementById('cyrg-css')) { const st = document.createElement('style'); st.id = 'cyrg-css'; st.textContent = css; document.head.appendChild(st); }
    ui = window.CYLAB.shell({ cls: 'cyrg', badge: false, title: '🗂 ' + L('Field registers', 'Registres terrain'), sub: L('Calibration, qualifications and WPS checks · saved on this device · your procedures set the limits', 'Étalonnage, qualifications et contrôle des DMOS · enregistré sur cet appareil · vos procédures fixent les limites') });
    ui.body.addEventListener('click', onClick); ui.body.addEventListener('submit', onSubmit); ui.body.addEventListener('input', onInput); ui.body.addEventListener('change', onInput);
    ui.dlg.addEventListener('close', () => { ui = null; });
    draw();
  }
  // number of overdue / expired entries, for the home page badge
  function alerts() { return { cal: rows('cal').filter((r) => REGS.cal.status(r)[0] === 'over').length, qual: rows('qual').filter((r) => REGS.qual.status(r)[0] === 'over').length }; }
  const sw = document.getElementById('lang'); if (sw) sw.addEventListener('change', () => { if (ui) draw(); });
  if (window.CYLAB) window.CYLAB.register({ icon: '🗂', available: () => true, open: () => open('cal'), title: () => L('Field registers', 'Registres terrain'), desc: () => L('Calibration register, staff qualifications and WPS parameter check — real tools, saved on this device.', 'Registre d’étalonnage, qualifications du personnel et contrôle des paramètres du DMOS — outils réels, enregistrés sur l’appareil.') });
  // for the document reader: find the same instrument / certificate, add or update one entry, prefill a WPS check
  const same = (a, b) => Boolean(a && b) && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  function match(k, v) { return rows(k).find((r) => (k === 'cal' ? (v.serial && r.serial ? same(r.serial, v.serial) : same(r.ref, v.ref)) : same(r.name, v.name) && same(r.method, v.method) && (!v.scheme || !r.scheme || same(r.scheme, v.scheme)))) || null; }
  function put(k, v, id) {
    const list = rows(k), old = id && list.find((r) => r.id === id), c = {};
    REGS[k].fields.forEach((fd) => { if (v[fd.k] != null && v[fd.k] !== '') c[fd.k] = String(v[fd.k]).slice(0, 500); });
    // a new calibration date makes the old typed due date wrong: drop it unless the new certificate prints one
    if (old) { if (k === 'cal' && c.last && c.last !== old.last && !c.due) delete old.due; Object.assign(old, c); } else list.push({ ...(k === 'cal' ? { svc: 'in' } : {}), ...c, id: uid() });
    return save(REGS[k].key, list);
  }
  function loadWps(v) { wps = blankWps(); for (const k of ['name', 'process', 'imin', 'imax', 'umin', 'umax', 'vmin', 'vmax', 'qmin', 'qmax', 'pre', 'inter']) if (v[k]) wps[k] = String(v[k]); }
  window.CYREG = { open, alerts, REGS, heat, addMonths, match, put, loadWps };
}());
