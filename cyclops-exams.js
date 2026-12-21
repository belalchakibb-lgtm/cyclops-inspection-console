/* CYCLOPS exam centre — practice for certification exams (training only, never a certification):
   - Mock exams: questions drawn from every CYCLOPS question bank of a method (NDT Academy Level II modules,
     professional course exams and checks, hydrotest quiz), in exam conditions (timer, no feedback until the end,
     pass mark) or in practice mode (explanation after each answer). History of results on this device; every
     answer also feeds "My coach" (cy-answer events).
   - Flashcards with spaced repetition (Leitner boxes): the visual dictionary and every question bank.
   - AI oral examiner: the AI asks open questions on a method and level, grades the typed (or spoken) answer out of
     10 with what was right, what was missing and a model answer. Without the AI, an offline oral drill from the banks.
   window.CYEXAM = { open(tab), pool(method) } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? d : v; } catch { return d; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
  const KEY_HIST = 'cyclops-exam-history-v1', KEY_CARDS = 'cyclops-flashcards-v1', KEY_ORAL = 'cyclops-oral-v1';
  const METHODS = [['UT', ['Ultrasonics', 'Ultrasons']], ['RT', ['Radiography', 'Radiographie']], ['MT', ['Magnetic particles', 'Magnétoscopie']], ['PT', ['Penetrant', 'Ressuage']], ['VT', ['Visual & welding', 'Visuel et soudage']], ['APVG', ['Pressure equipment', 'Appareils à pression']], ['APL', ['Lifting equipment', 'Levage']], ['APE', ['Electrical', 'Électrique']], ['CODES', ['Codes, standards and law', 'Codes, normes et loi']]];
  const mName = (m) => T((METHODS.find((x) => x[0] === m) || [m, [m, m]])[1]);

  /* ============================ question pool ============================ */
  const okQ = (q) => q && Array.isArray(q.q) && Array.isArray(q.o) && q.o.length >= 2 && Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length;
  function pool(m) {
    const out = [], seen = new Set();
    const add = (q, src) => { if (!okQ(q)) return; const key = q.q[0].trim().toLowerCase(); if (seen.has(key)) return; seen.add(key); out.push({ q: q.q, o: q.o, a: q.a, why: q.why || ['', ''], src, m }); };
    const nd = window.CYNDT && window.CYNDT.MODS && window.CYNDT.MODS[m];
    if (nd) nd.forEach((mod) => { if (okQ(mod.q)) add(mod.q, mod.t); (Array.isArray(mod.qx) ? mod.qx : []).forEach((q) => add(q, mod.t)); });
    const pc = window.CYPRO && window.CYPRO.COURSES && window.CYPRO.COURSES[m];
    if (pc) pc.slides.forEach((s) => { if (okQ(s.q)) add(s.q, s.t); (s.exam || []).forEach((q) => add(q, s.t)); });
    if (m === 'APVG' && window.CYHYDRO) window.CYHYDRO.QUIZ.forEach(([q, o, a, why]) => add({ q, o, a, why }, ['Hydrostatic testing', 'Épreuve hydraulique']));
    if (m === 'CODES' && window.CYSTUDY && window.CYSTUDY.pool) window.CYSTUDY.pool({ cases: true }).forEach((q) => add(q, q.src));
    return out;
  }

  /* ============================ mock exam ============================ */
  let ui = null, tab = 'mock', ex = null, tick = null, setup = { m: 'UT', mode: 'exam', n: 30, pass: 70 };
  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
  function start() {
    const all = pool(setup.m);
    if (!all.length) return;
    const qs = shuffle(all).slice(0, Math.min(setup.n, all.length)).map((q) => ({ ...q, order: shuffle(q.o.map((_, i) => i)) }));
    ex = { m: setup.m, mode: setup.mode, pass: setup.pass, qs, i: 0, ans: {}, shown: {}, t0: Date.now(), limit: setup.mode === 'exam' ? qs.length * 90 : 0, done: false, flag: {} };
    stopTick();
    if (ex.limit) tick = setInterval(() => { if (!ex || ex.done) return stopTick(); const left = ex.limit - Math.floor((Date.now() - ex.t0) / 1000); const el = ui && ui.body.querySelector('[data-ex-clock]'); if (el) { el.textContent = clock(left); el.classList.toggle('low', left < 120); } if (left <= 0) finish(true); }, 1000);
    draw();
  }
  const clock = (s) => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function finish(timeout) {
    if (!ex || ex.done) return; stopTick(); ex.done = true; ex.timeout = !!timeout; ex.secs = Math.round((Date.now() - ex.t0) / 1000);
    const right = ex.qs.filter((q, i) => ex.ans[i] === q.a).length; ex.pct = Math.round(100 * right / ex.qs.length); ex.right = right;
    ex.qs.forEach((q, i) => { try { window.dispatchEvent(new CustomEvent('cy-answer', { detail: { src: 'mock-exam', area: ex.m, skill: 'exam', ok: ex.ans[i] === q.a, q: q.q, given: ex.ans[i] == null ? ['(no answer)', '(sans réponse)'] : q.o[ex.ans[i]], right: q.o[q.a], why: q.why } })); } catch { /* old browser */ } });
    const h = readJson(KEY_HIST, []); h.unshift({ at: new Date().toISOString(), m: ex.m, mode: ex.mode, n: ex.qs.length, right, pct: ex.pct, pass: ex.pass, secs: ex.secs }); writeJson(KEY_HIST, h.slice(0, 60));
    draw(); if (ui) ui.body.scrollTop = 0;
  }
  function mockSetupHtml() {
    const sizes = METHODS.map(([m]) => [m, pool(m).length]);
    const n = (sizes.find((x) => x[0] === setup.m) || [0, 0])[1];
    return `<div class="cyex-setup"><h3>${L('Mock exam', 'Examen blanc')}</h3>
<div class="cyex-methods">${sizes.map(([m, c]) => `<button type="button" data-ex-m="${m}" class="${setup.m === m ? 'on' : ''}" ${c ? '' : 'disabled'}><b>${m}</b><span>${esc(mName(m))} · ${c} ${L('questions', 'questions')}</span></button>`).join('')}</div>
<div class="cyex-opts"><label>${L('Mode', 'Mode')} <select data-ex-set="mode"><option value="exam" ${setup.mode === 'exam' ? 'selected' : ''}>${L('Exam conditions: timer, results at the end', 'Conditions d’examen : chrono, résultats à la fin')}</option><option value="practice" ${setup.mode === 'practice' ? 'selected' : ''}>${L('Practice: explanation after each answer', 'Entraînement : explication après chaque réponse')}</option></select></label>
<label>${L('Questions', 'Questions')} <select data-ex-set="n">${[10, 20, 30, 40, 60].map((x) => `<option value="${x}" ${setup.n === x ? 'selected' : ''}>${Math.min(x, n)}${x > n ? ' (' + L('all', 'toutes') + ')' : ''}</option>`).join('')}</select></label>
<label>${L('Pass mark', 'Note de passage')} <select data-ex-set="pass">${[70, 80].map((x) => `<option value="${x}" ${setup.pass === x ? 'selected' : ''}>${x} %</option>`).join('')}</select></label></div>
<p class="cyex-hint">${L('Exam conditions give 90 seconds per question. Certification schemes set their own rules (for example ISO 9712 written examinations are commonly passed at 70 % per part — verify your scheme and its edition). A CYCLOPS mock exam is training, not a qualification examination.', 'Les conditions d’examen donnent 90 secondes par question. Chaque schéma de certification fixe ses règles (par exemple, les examens écrits ISO 9712 se réussissent couramment à 70 % par partie — vérifiez votre schéma et son édition). Un examen blanc CYCLOPS est un entraînement, pas un examen de qualification.')}</p>
<button type="button" class="cyex-go" data-ex-start ${n ? '' : 'disabled'}>▶ ${L('Start', 'Commencer')} — ${Math.min(setup.n, n)} ${L('questions', 'questions')}${setup.mode === 'exam' ? ' · ' + clock(Math.min(setup.n, n) * 90) : ''}</button></div>
${historyHtml()}`;
  }
  function historyHtml() {
    const h = readJson(KEY_HIST, []);
    if (!h.length) return '';
    const by = {}; h.forEach((r) => { (by[r.m] = by[r.m] || []).push(r); });
    return `<h3>${L('My results', 'Mes résultats')}</h3><div class="cyex-stats">${Object.entries(by).map(([m, rs]) => { const best = Math.max(...rs.map((r) => r.pct)), last = rs[0].pct; return `<div class="cyex-stat"><b>${m}</b><span>${L('last', 'dernier')} ${last} % · ${L('best', 'meilleur')} ${best} % · ${rs.length}×</span><svg viewBox="0 0 120 30" aria-hidden="true">${rs.slice(0, 12).reverse().map((r, i) => `<rect x="${i * 10 + 1}" y="${30 - r.pct * 0.3}" width="8" height="${r.pct * 0.3}" fill="${r.pct >= r.pass ? '#42c991' : '#e66b78'}" rx="1"/>`).join('')}</svg></div>`; }).join('')}</div>
<ul class="cyex-hist">${h.slice(0, 10).map((r) => `<li><span class="${r.pct >= r.pass ? 'ok' : 'ko'}">${r.pct} %</span> ${r.m} · ${r.right}/${r.n} · ${r.mode === 'exam' ? L('exam', 'examen') : L('practice', 'entraînement')} · ${clock(r.secs)} · ${esc(new Date(r.at).toLocaleDateString(L('en-GB', 'fr-FR')))}</li>`).join('')}</ul>`;
  }
  function examHtml() {
    if (ex.done) {
      const ok = ex.pct >= ex.pass;
      return `<div class="cyex-result ${ok ? 'ok' : 'ko'}"><b>${ex.pct} %</b><span>${ex.right} / ${ex.qs.length} · ${ok ? L('pass mark reached', 'note de passage atteinte') : L('below the pass mark', 'sous la note de passage')} (${ex.pass} %) · ${clock(ex.secs)}${ex.timeout ? ' · ' + L('time over', 'temps écoulé') : ''}</span></div>
<p class="cyex-hint">${L('Every mistake has been sent to "My coach" so it can target your weak points. Training result — not a certification.', 'Chaque erreur a été envoyée à « Mon coach » pour cibler vos points faibles. Résultat d’entraînement — pas une certification.')}</p>
<div class="cyex-btns"><button type="button" class="cyex-go" data-ex-again>🔁 ${L('New mock exam', 'Nouvel examen blanc')}</button><button type="button" data-ex-wrong>${L('Review only my mistakes', 'Revoir seulement mes erreurs')}</button>${window.CYACADEMY ? `<button type="button" data-ex-coach>🧠 ${L('Open my coach', 'Ouvrir mon coach')}</button>` : ''}</div>
<ol class="cyex-review">${ex.qs.map((q, i) => { const good = ex.ans[i] === q.a; if (ex.onlyWrong && good) return ''; return `<li class="${good ? 'ok' : 'ko'}"><b>${esc(T(q.q))}</b><span>${good ? '✓' : '✗'} ${L('Your answer', 'Votre réponse')}: ${ex.ans[i] == null ? L('none', 'aucune') : esc(T(q.o[ex.ans[i]]))}</span>${good ? '' : `<span>✓ ${esc(T(q.o[q.a]))}</span>`}<small>💡 ${esc(T(q.why))}${q.src ? ' — ' + esc(T(q.src)) : ''}</small></li>`; }).join('')}</ol>`;
    }
    const q = ex.qs[ex.i], chosen = ex.ans[ex.i], shown = ex.mode === 'practice' && ex.shown[ex.i];
    const answered = Object.keys(ex.ans).length;
    return `<div class="cyex-top"><span>${mName(ex.m)} · ${L('question', 'question')} ${ex.i + 1} / ${ex.qs.length}</span>${ex.limit ? `<span class="cyex-clock" data-ex-clock>${clock(ex.limit - Math.floor((Date.now() - ex.t0) / 1000))}</span>` : ''}<span>${answered} ${L('answered', 'répondues')}</span></div>
<div class="cyex-bar"><i style="width:${(100 * answered / ex.qs.length).toFixed(1)}%"></i></div>
<div class="cyex-q"><h3>${esc(T(q.q))}</h3><div class="cyex-opts-list">${q.order.map((k, j) => `<button type="button" data-ex-a="${k}" class="${shown ? (k === q.a ? 'ok' : k === chosen ? 'ko' : '') : chosen === k ? 'sel' : ''}" ${shown ? 'disabled' : ''}><span>${'ABCDEF'[j]}</span>${esc(T(q.o[k]))}</button>`).join('')}</div>
${shown ? `<p class="cyex-why ${chosen === q.a ? 'ok' : 'ko'}">${chosen === q.a ? '✓ ' + L('Correct.', 'Juste.') : '✗ ' + L('Not quite.', 'Pas tout à fait.')} ${esc(T(q.why))}</p>` : ''}</div>
<div class="cyex-btns"><button type="button" data-ex-nav="-1" ${ex.i ? '' : 'disabled'}>← ${L('Previous', 'Précédente')}</button><button type="button" data-ex-flag class="${ex.flag[ex.i] ? 'on' : ''}">⚑ ${L('Mark for review', 'Marquer à revoir')}</button>${ex.i < ex.qs.length - 1 ? `<button type="button" class="cyex-go" data-ex-nav="1">${L('Next', 'Suivante')} →</button>` : ''}<button type="button" data-ex-finish>${L('Hand in', 'Rendre la copie')}</button></div>
<div class="cyex-grid" aria-label="${L('Questions', 'Questions')}">${ex.qs.map((_, i) => `<button type="button" data-ex-go="${i}" class="${i === ex.i ? 'cur' : ''} ${ex.ans[i] != null ? 'done' : ''} ${ex.flag[i] ? 'flag' : ''}">${i + 1}</button>`).join('')}</div>`;
  }

  /* ============================ flashcards ============================ */
  const BOX_DAYS = [0, 1, 3, 7, 16, 35];
  let fc = { deck: 'dict', card: null, flip: false, n: 0 };
  function decks() {
    const d = [['dict', '📖', ['Visual dictionary', 'Dictionnaire visuel']]];
    METHODS.forEach(([m]) => { if (pool(m).length) d.push(['q:' + m, '❓', [m + ' — questions', m + ' — questions']]); });
    return d;
  }
  function cardsOf(deck) {
    if (deck === 'dict') return ((window.CYACADEMY && window.CYACADEMY.DICT) || []).map((w) => ({ id: 'd:' + w.id, front: [w.en, w.fr], back: [`${T(w.simple)}<br><small>${esc(T(w.tech))}</small>`, `${T(w.simple)}<br><small>${esc(T(w.tech))}</small>`], html: true, w }));
    const m = deck.slice(2);
    return pool(m).map((q) => ({ id: 'q:' + q.q[0].slice(0, 80), front: q.q, back: [`<b>${esc(q.o[q.a][0])}</b><br><small>${esc(q.why[0])}</small>`, `<b>${esc(q.o[q.a][1])}</b><br><small>${esc(q.why[1])}</small>`], html: true }));
  }
  function dueCards(deck) {
    const st = readJson(KEY_CARDS, {}), now = Date.now();
    return cardsOf(deck).filter((c) => { const s = st[c.id]; return !s || s.due <= now; });
  }
  function nextCard() { const due = shuffle(dueCards(fc.deck)); fc.card = due[0] || null; fc.flip = false; }
  function rate(knew) {
    const st = readJson(KEY_CARDS, {}), c = fc.card; if (!c) return;
    const box = knew ? Math.min(5, ((st[c.id] && st[c.id].box) || 0) + 1) : 0;
    st[c.id] = { box, due: Date.now() + BOX_DAYS[box] * 86400000 - 3600000 * (box ? 1 : 0) };
    if (!knew) st[c.id].due = Date.now() + 5 * 60000; // see it again in a few minutes
    writeJson(KEY_CARDS, st); fc.n++; nextCard();
  }
  function cardsHtml() {
    const st = readJson(KEY_CARDS, {});
    const all = cardsOf(fc.deck), due = dueCards(fc.deck);
    if (!fc.card || !due.some((c) => c.id === fc.card.id)) nextCard();
    const known = all.filter((c) => st[c.id] && st[c.id].box >= 3).length;
    const c = fc.card;
    return `<div class="cyex-decks">${decks().map(([k, ic, t]) => `<button type="button" data-fc-deck="${k}" class="${fc.deck === k ? 'on' : ''}">${ic} ${esc(T(t))} <small>${dueCards(k).length}</small></button>`).join('')}</div>
<p class="cyex-hint">${L(`${due.length} card(s) to review now · ${known} / ${all.length} well known. Cards you know come back after 1, 3, 7, 16 then 35 days; cards you miss come back in a few minutes.`, `${due.length} carte(s) à revoir maintenant · ${known} / ${all.length} bien connues. Les cartes sues reviennent après 1, 3, 7, 16 puis 35 jours ; les cartes ratées reviennent dans quelques minutes.`)}</p>
${c ? `<button type="button" class="cyex-card ${fc.flip ? 'flip' : ''}" data-fc-flip aria-label="${esc(L('Turn the card', 'Retourner la carte'))}"><span class="front">${esc(T(c.front))}<small>${L('Think of the answer, then tap to turn', 'Pensez à la réponse, puis touchez pour retourner')}</small></span><span class="back">${T(c.back)}</span></button>
<div class="cyex-btns cyex-rate">${fc.flip ? `<button type="button" class="ko" data-fc-rate="0">✗ ${L('I did not know', 'Je ne savais pas')}</button><button type="button" class="ok" data-fc-rate="1">✓ ${L('I knew it', 'Je savais')}</button>` : `<button type="button" class="cyex-go" data-fc-flip>${L('Show the answer', 'Voir la réponse')}</button>`}</div>`
    : `<div class="cyex-result ok"><b>✓</b><span>${L('Nothing left to review in this deck for now. Come back later or pick another deck.', 'Plus rien à revoir dans ce paquet pour l’instant. Revenez plus tard ou choisissez un autre paquet.')}</span></div>`}
<div class="cyex-btns"><button type="button" data-fc-reset>${L('Reset this deck', 'Réinitialiser ce paquet')}</button></div>`;
  }

  /* ============================ oral examiner ============================ */
  let oral = { m: 'UT', level: 2, q: '', a: '', busy: false, res: null, err: '', asked: [], offline: null, listening: false };
  async function askAI(text) {
    const post = () => fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: text, lang: L('en', 'fr'), method: oral.m, mode: 'oral', level: oral.level }) });
    let r = await post().catch(() => null);
    if (!r || r.status === 502 || r.status === 504) { await new Promise((res) => setTimeout(res, 2000)); r = await post().catch(() => null); }
    if (!r) throw new Error(L('No connection to the server.', 'Pas de connexion au serveur.'));
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.answer) throw new Error(j.error || 'HTTP ' + r.status);
    return j.answer;
  }
  function offlineQuestion() {
    const p = shuffle(pool(oral.m)); const q = p.find((x) => !oral.asked.includes(T(x.q))) || p[0];
    if (!q) return null; return { q: T(q.q), model: `${T(q.o[q.a])}. ${T(q.why)}` };
  }
  async function oralAsk() {
    oral.busy = true; oral.res = null; oral.err = ''; oral.a = ''; oral.offline = null; draw();
    try {
      const txt = await askAI(`ASK: one oral exam question on ${oral.m} (${mName(oral.m)}) for a Level ${oral.level} candidate. AVOID: ${oral.asked.slice(-8).join(' | ') || 'none'}`);
      oral.q = txt.replace(/^\s*(question\s*:)?\s*/i, '').trim();
    } catch (e) {
      const o = offlineQuestion(); oral.offline = o; oral.q = o ? o.q : ''; oral.err = L('The AI is not available: offline oral drill from the question banks (you mark yourself).', 'L’IA n’est pas disponible : entraînement oral hors ligne à partir des banques de questions (auto-évaluation).');
    }
    if (oral.q) oral.asked.push(oral.q.slice(0, 120));
    oral.busy = false; draw();
    const t = ui && ui.body.querySelector('[data-or-a]'); if (t) t.focus();
  }
  function parseGrade(text) {
    const m = String(text).match(/\{[\s\S]*\}/); if (!m) return null;
    try { const j = JSON.parse(m[0]); const s = Math.max(0, Math.min(10, Math.round(Number(j.score)))); if (!isFinite(s)) return null; return { score: s, good: [].concat(j.good || []).map(String).slice(0, 6), missing: [].concat(j.missing || []).map(String).slice(0, 6), model: String(j.model || ''), tip: String(j.tip || '') }; } catch { return null; }
  }
  async function oralGrade() {
    if (!oral.q || !oral.a.trim()) return;
    if (oral.offline) { oral.res = { self: true, model: oral.offline.model }; return draw(); }
    oral.busy = true; oral.err = ''; draw();
    try {
      const txt = await askAI(`GRADE:\nQuestion: ${oral.q}\nCandidate answer: ${oral.a.slice(0, 2500)}`);
      const g = parseGrade(txt);
      if (!g) throw new Error(L('The AI answer could not be read. Try again.', 'La réponse de l’IA est illisible. Réessayez.'));
      oral.res = g;
      const h = readJson(KEY_ORAL, []); h.unshift({ at: new Date().toISOString(), m: oral.m, level: oral.level, score: g.score }); writeJson(KEY_ORAL, h.slice(0, 100));
    } catch (e) { oral.err = String(e.message || e); }
    oral.busy = false; draw();
  }
  function listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    const r = new SR(); r.lang = L('en-GB', 'fr-FR'); r.interimResults = false; r.maxAlternatives = 1;
    oral.listening = true; draw();
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); oral.a = (oral.a ? oral.a + ' ' : '') + t; };
    r.onend = r.onerror = () => { oral.listening = false; draw(); };
    try { r.start(); } catch { oral.listening = false; draw(); }
  }
  function oralHtml() {
    const h = readJson(KEY_ORAL, []), mine = h.filter((x) => x.m === oral.m);
    const avg = mine.length ? (mine.slice(0, 10).reduce((a, b) => a + b.score, 0) / Math.min(10, mine.length)) : null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = oral.res;
    return `<div class="cyex-opts"><label>${L('Method', 'Méthode')} <select data-or-set="m">${METHODS.map(([m]) => `<option value="${m}" ${oral.m === m ? 'selected' : ''}>${m} — ${esc(mName(m))}</option>`).join('')}</select></label>
<label>${L('Level', 'Niveau')} <select data-or-set="level">${[1, 2, 3].map((x) => `<option value="${x}" ${oral.level === x ? 'selected' : ''}>${L('Level', 'Niveau')} ${x}</option>`).join('')}</select></label>
${avg != null ? `<span class="cyex-hint">${L('Your average (last 10)', 'Votre moyenne (10 dernières)')}: <b>${avg.toFixed(1)} / 10</b></span>` : ''}</div>
<p class="cyex-hint">${L('The AI examiner asks an open question; answer as you would to a real examiner (type, or speak with 🎤). It marks your answer out of 10 and gives a model answer. Practice only: the AI can be wrong — check against your course and the code.', 'L’examinateur IA pose une question ouverte ; répondez comme à un vrai examinateur (écrivez, ou parlez avec 🎤). Il note votre réponse sur 10 et donne une réponse modèle. Entraînement uniquement : l’IA peut se tromper — vérifiez avec votre cours et le code.')}</p>
${oral.err ? `<p class="cyex-warn">${esc(oral.err)}</p>` : ''}
${oral.q ? `<div class="cyex-oralq"><span>${L('Examiner', 'Examinateur')}</span>${esc(oral.q)}</div>
<textarea data-or-a rows="5" placeholder="${esc(L('Your answer…', 'Votre réponse…'))}" ${r ? 'disabled' : ''}>${esc(oral.a)}</textarea>
<div class="cyex-btns">${!r ? `<button type="button" class="cyex-go" data-or-grade ${oral.busy ? 'disabled' : ''}>${oral.busy ? '…' : '✓ ' + L('Submit my answer', 'Envoyer ma réponse')}</button>${SR ? `<button type="button" data-or-mic ${oral.listening ? 'class="on"' : ''}>🎤 ${oral.listening ? L('Listening…', 'J’écoute…') : L('Speak', 'Parler')}</button>` : ''}` : ''}<button type="button" data-or-ask ${oral.busy ? 'disabled' : ''}>${r ? '➜ ' + L('Next question', 'Question suivante') : '↻ ' + L('Another question', 'Autre question')}</button></div>`
    : `<div class="cyex-btns"><button type="button" class="cyex-go" data-or-ask ${oral.busy ? 'disabled' : ''}>${oral.busy ? '…' : '🎙 ' + L('Ask me a question', 'Posez-moi une question')}</button></div>`}
${r && !r.self ? `<div class="cyex-grade"><b class="${r.score >= 7 ? 'ok' : r.score >= 5 ? 'mid' : 'ko'}">${r.score} / 10</b>${r.good.length ? `<div><span>✓ ${L('Correct', 'Correct')}</span><ul>${r.good.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${r.missing.length ? `<div><span>✗ ${L('Wrong or missing', 'Faux ou manquant')}</span><ul>${r.missing.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}<div><span>📘 ${L('Model answer', 'Réponse modèle')}</span><p>${esc(r.model)}</p></div>${r.tip ? `<div><span>💡 ${L('Tip', 'Astuce')}</span><p>${esc(r.tip)}</p></div>` : ''}<small>${L('AI marking — practice only.', 'Notation par l’IA — entraînement uniquement.')}</small></div>` : ''}
${r && r.self ? `<div class="cyex-grade"><div><span>📘 ${L('Expected answer (from the CYCLOPS question bank)', 'Réponse attendue (banque de questions CYCLOPS)')}</span><p>${esc(r.model)}</p></div><small>${L('Compare with your answer and mark yourself honestly.', 'Comparez avec votre réponse et notez-vous honnêtement.')}</small></div>` : ''}`;
  }

  /* ============================ shell ============================ */
  const TABS = [['mock', '📝', ['Mock exams', 'Examens blancs']], ['cards', '🃏', ['Flashcards', 'Cartes mémoire']], ['oral', '🎙', ['AI oral examiner', 'Examinateur oral IA']]];
  function draw() {
    if (!ui || !ui.dlg.isConnected) return;
    const keep = ui.body.scrollTop;
    const inner = tab === 'mock' ? (ex ? examHtml() : mockSetupHtml()) : tab === 'cards' ? cardsHtml() : oralHtml();
    ui.body.innerHTML = `<nav class="cylab-tabs">${TABS.map(([k, ic, t]) => `<button type="button" data-ex-tab="${k}" class="${tab === k ? 'on' : ''}">${ic} ${esc(T(t))}</button>`).join('')}</nav>${inner}`;
    ui.body.scrollTop = keep;
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.exTab) { if (ex && !ex.done && d.exTab !== 'mock') { /* keep the exam running in the background */ } tab = d.exTab; draw(); ui.body.scrollTop = 0; return; }
    if (d.exM) { setup.m = d.exM; return draw(); }
    if ('exStart' in d) { start(); ui.body.scrollTop = 0; return; }
    if (d.exA != null && ex && !ex.done) { ex.ans[ex.i] = Number(d.exA); if (ex.mode === 'practice') ex.shown[ex.i] = true; else if (ex.i < ex.qs.length - 1) setTimeout(() => { if (ex && !ex.done) { ex.i++; draw(); } }, 250); return draw(); }
    if (d.exNav) { ex.i = Math.max(0, Math.min(ex.qs.length - 1, ex.i + Number(d.exNav))); return draw(); }
    if (d.exGo != null) { ex.i = Number(d.exGo); return draw(); }
    if ('exFlag' in d) { ex.flag[ex.i] = !ex.flag[ex.i]; return draw(); }
    if ('exFinish' in d) { const left = ex.qs.length - Object.keys(ex.ans).length; if (left && !confirm(L(`${left} question(s) not answered. Hand in anyway?`, `${left} question(s) sans réponse. Rendre quand même ?`))) return; return finish(false); }
    if ('exAgain' in d) { ex = null; stopTick(); return draw(); }
    if ('exWrong' in d) { ex.onlyWrong = !ex.onlyWrong; return draw(); }
    if ('exCoach' in d) { if (window.CYACADEMY) window.CYACADEMY.open('coach'); return; }
    if (d.fcDeck) { fc.deck = d.fcDeck; fc.card = null; nextCard(); return draw(); }
    if ('fcFlip' in d) { fc.flip = !fc.flip; return draw(); }
    if (d.fcRate) { rate(d.fcRate === '1'); return draw(); }
    if ('fcReset' in d) { if (!confirm(L('Forget your progress on this deck?', 'Oublier votre progression sur ce paquet ?'))) return; const st = readJson(KEY_CARDS, {}); cardsOf(fc.deck).forEach((c) => delete st[c.id]); writeJson(KEY_CARDS, st); nextCard(); return draw(); }
    if ('orAsk' in d) return oralAsk();
    if ('orGrade' in d) { const t = ui.body.querySelector('[data-or-a]'); if (t) oral.a = t.value; return oralGrade(); }
    if ('orMic' in d) return listen();
  }
  function onInput(e) {
    const t = e.target, d = t.dataset;
    if (d.exSet && e.type === 'change') { setup[d.exSet] = d.exSet === 'mode' ? t.value : Number(t.value); return draw(); }
    if (d.orSet && e.type === 'change') { oral[d.orSet] = d.orSet === 'level' ? Number(t.value) : t.value; oral.q = ''; oral.res = null; oral.asked = []; return draw(); }
    if ('orA' in d) oral.a = t.value;
  }
  function onKey(e) {
    if (tab !== 'mock' || !ex || ex.done || e.target.closest('textarea, input, select')) return;
    const k = e.key.toUpperCase(), idx = 'ABCDEF'.indexOf(k);
    if (idx >= 0 && idx < ex.qs[ex.i].order.length) { const btn = ui.body.querySelectorAll('[data-ex-a]')[idx]; if (btn && !btn.disabled) btn.click(); }
    else if (e.key === 'ArrowRight') { ex.i = Math.min(ex.qs.length - 1, ex.i + 1); draw(); } else if (e.key === 'ArrowLeft') { ex.i = Math.max(0, ex.i - 1); draw(); }
  }

  const css = `
.cyex-methods { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; margin: 8px 0 12px; } .cyex-methods button { display: grid; text-align: left; gap: 2px; padding: 10px 12px; border-radius: 10px; } .cyex-methods span { font-size: 12px; color: var(--muted); } .cyex-methods button.on span { color: #fff; }
.cyex-opts { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 8px; } .cyex-opts label { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; color: var(--muted); }
.cyex-opts select, .cyexm textarea { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); padding: 7px 9px; font: inherit; }
.cyexm textarea { width: 100%; resize: vertical; }
.cyex-hint { color: var(--muted); font-size: 12.5px; } .cyex-warn { color: #ffd27a; font-size: 13px; }
.cyex-go { background: var(--accent); border-color: var(--accent); color: #fff; } .cyex-go[disabled] { opacity: .45; }
.cyex-btns { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.cyex-top { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; color: var(--muted); } .cyex-clock { font: 700 1.1rem ui-monospace, Consolas, monospace; color: #9ed0ff; } .cyex-clock.low { color: #ff9b9b; }
.cyex-bar { height: 5px; background: rgba(255, 255, 255, .08); border-radius: 9px; margin: 6px 0 12px; overflow: hidden; } .cyex-bar i { display: block; height: 100%; background: var(--blue); }
.cyex-q h3 { font-size: 1.08rem; line-height: 1.4; margin: 0 0 12px; } .cyex-opts-list { display: grid; gap: 8px; }
.cyex-opts-list button { text-align: left; display: grid; grid-template-columns: 28px 1fr; align-items: center; gap: 8px; min-height: 48px; } .cyex-opts-list button span { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; border: 1px solid var(--line); font-size: 12px; font-weight: 700; }
.cyex-opts-list button.sel { border-color: var(--blue); background: rgba(61, 169, 255, .18); } .cyex-opts-list button.ok { border-color: #42c991; background: rgba(28, 106, 78, .45); } .cyex-opts-list button.ko { border-color: #e66b78; background: rgba(130, 47, 61, .4); }
.cyex-why { border-left: 3px solid var(--blue); padding: 6px 10px; font-size: 13.5px; } .cyex-why.ok { border-color: #42c991; } .cyex-why.ko { border-color: #e66b78; }
.cyex-grid { display: flex; flex-wrap: wrap; gap: 4px; } .cyex-grid button { width: 34px; height: 30px; padding: 0; font-size: 12px; } .cyex-grid .done { border-color: var(--blue); } .cyex-grid .cur { background: var(--accent); color: #fff; } .cyex-grid .flag { box-shadow: inset 0 -3px 0 #e0a526; }
.cyex-result { display: grid; gap: 2px; padding: 14px; border-radius: 12px; border: 1px solid var(--line); margin-bottom: 8px; } .cyex-result b { font-size: 2.4rem; } .cyex-result.ok b { color: #7de2b5; } .cyex-result.ko b { color: #ffadb4; } .cyex-result span { color: var(--muted); }
.cyex-review { display: grid; gap: 8px; padding-left: 22px; } .cyex-review li { display: grid; gap: 3px; } .cyex-review li.ko b { color: #ffadb4; } .cyex-review span { font-size: 13px; } .cyex-review small { color: var(--muted); }
.cyex-stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; } .cyex-stat { border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; display: grid; gap: 4px; } .cyex-stat span { font-size: 12px; color: var(--muted); } .cyex-stat svg { width: 120px; height: 30px; }
.cyex-hist { list-style: none; padding: 0; font-size: 13px; } .cyex-hist li { padding: 3px 0; } .cyex-hist .ok { color: #7de2b5; font-weight: 700; } .cyex-hist .ko { color: #ffadb4; font-weight: 700; }
.cyex-decks { display: flex; flex-wrap: wrap; gap: 6px; } .cyex-decks small { opacity: .75; margin-left: 4px; }
.cyex-card { width: 100%; min-height: 220px; display: grid; place-items: center; text-align: center; padding: 24px; border-radius: 16px; font-size: 1.25rem; line-height: 1.45; background: linear-gradient(145deg, rgba(28, 44, 90, .95), rgba(20, 30, 70, .9)); }
.cyex-card .back { display: none; font-size: 1.02rem; } .cyex-card.flip .front { display: none; } .cyex-card.flip .back { display: block; } .cyex-card small { display: block; color: var(--muted); font-size: 12.5px; margin-top: 10px; }
.cyex-rate .ok { border-color: #42c991; } .cyex-rate .ko { border-color: #e66b78; } .cyex-rate button { flex: 1; min-height: 46px; }
.cyex-oralq { border: 1px solid var(--blue); border-radius: 12px; padding: 12px 14px; margin: 10px 0; font-size: 1.05rem; background: rgba(61, 169, 255, .08); } .cyex-oralq span { display: block; font-size: 11px; color: #9ed0ff; text-transform: uppercase; letter-spacing: .08em; margin-bottom: 4px; }
.cyex-grade { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; display: grid; gap: 8px; } .cyex-grade > b { font-size: 2rem; } .cyex-grade b.ok { color: #7de2b5; } .cyex-grade b.mid { color: #ffd27a; } .cyex-grade b.ko { color: #ffadb4; } .cyex-grade span { font-weight: 700; } .cyex-grade ul { margin: 4px 0; } .cyex-grade p { margin: 4px 0; } .cyex-grade small { color: var(--muted); }
button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
`;
  function open(which) {
    if (!window.CYLAB) return;
    if (which && TABS.some((x) => x[0] === which)) tab = which;
    if (!document.getElementById('cyex-css')) { const st = document.createElement('style'); st.id = 'cyex-css'; st.textContent = css; document.head.appendChild(st); }
    ui = window.CYLAB.shell({ cls: 'cyexm', badge: false, title: '📝 ' + L('Exam centre', 'Centre d’examens'), sub: L('Timed mock exams, flashcards and an AI oral examiner · training, not certification', 'Examens blancs chronométrés, cartes mémoire et examinateur oral IA · entraînement, pas certification') });
    ui.body.addEventListener('click', onClick); ui.body.addEventListener('input', onInput); ui.body.addEventListener('change', onInput); ui.dlg.addEventListener('keydown', onKey);
    ui.dlg.addEventListener('close', () => { ui = null; });
    draw();
  }
  const sw = document.getElementById('lang'); if (sw) sw.addEventListener('change', () => { if (ui) draw(); });
  if (window.CYLAB) window.CYLAB.register({ icon: '📝', available: () => true, open: () => open('mock'), title: () => L('Exam centre', 'Centre d’examens'), desc: () => L('Timed mock exams from every question bank, flashcards with spaced repetition, AI oral examiner.', 'Examens blancs chronométrés sur toutes les banques de questions, cartes mémoire à répétition espacée, examinateur oral IA.') });
  // for the home dashboard: mock exams taken, best score, flashcards known
  function summary() { const h = readJson(KEY_HIST, []), st = readJson(KEY_CARDS, {}); return { exams: h.length, best: h.length ? Math.max(...h.map((r) => r.pct)) : null, known: Object.values(st).filter((s) => s && s.box >= 3).length }; }
  window.CYEXAM = { open, pool, parseGrade, summary, _state: () => ({ ex, fc, oral }) };
}());
