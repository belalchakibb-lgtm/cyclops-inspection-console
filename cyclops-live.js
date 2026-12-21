/* CYCLOPS live classroom: the trainer shows a quiz on the projector, trainees answer on their phones with a
   6-digit code. Live answer counts, reveal with the explanation, leaderboard, podium and CSV of the results.
   Questions come from the final exams of the professional courses and the ASME/API study guide.
   Opening a class: supervisors and admins. Joining: anyone signed in. Training only, never a certification.
   window.CYLIVE = { open(code?) } — a link /?class=123456 opens the join screen with the code filled in. */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (v) => (Array.isArray(v) ? (L(0, 1) && v[1] != null ? v[1] : v[0]) : String(v == null ? '' : v));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLORS = ['#e2445c', '#2f80ed', '#e0a526', '#27ae60', '#9b51e0', '#16a2b8'];
  const SHAPES = ['▲', '◆', '●', '■', '★', '⬟'];
  const css = `
.cylive .cylab-body { padding: 0; }
.cylive .cylab-body > * { animation: none; } /* redrawn on every answer: no fade, no flicker */
.cylv { min-height: 100%; display: grid; align-content: start; padding: 16px; gap: 14px; }
.cylv-card { border: 1px solid var(--line); border-radius: 12px; padding: 16px; background: var(--panel); }
.cylv-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.cylv input[type=text], .cylv select { border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--text); padding: 9px 10px; font: inherit; }
.cylv-code-in { font-size: 2rem !important; letter-spacing: .3em; text-align: center; width: min(100%, 300px); font-weight: 800; }
.cylv-big { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 800; font-size: 1.05rem; padding: 12px 20px; }
.cylv-code { font-size: clamp(2.6rem, 9vw, 5.5rem); font-weight: 900; letter-spacing: .12em; color: #fff; text-align: center; line-height: 1; }
.cylv-center { text-align: center; } .cylv-muted { color: var(--muted); }
.cylv-sets { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.cylv-sets label { border: 1px solid var(--line); border-radius: 10px; padding: 10px; display: flex; gap: 8px; align-items: center; cursor: pointer; }
.cylv-sets label:has(input:checked) { border-color: var(--blue); background: rgba(61, 169, 255, .12); }
.cylv-q { font-size: clamp(1.15rem, 2.8vw, 2rem); font-weight: 800; line-height: 1.3; }
.cylv-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.cylv-opt { border: 0; border-radius: 12px; padding: 18px 16px; color: #fff; font-weight: 800; font-size: clamp(1rem, 2.2vw, 1.35rem); text-align: left; display: flex; gap: 12px; align-items: center; min-height: 76px; cursor: pointer; transition: transform .12s ease, opacity .2s ease; }
.cylv-opt:hover:not(:disabled) { transform: translateY(-2px); } .cylv-opt:disabled { cursor: default; }
.cylv-opt i { font-style: normal; font-size: 1.4em; opacity: .9; } .cylv-opt.dim { opacity: .28; } .cylv-opt.ok { outline: 4px solid #fff; } .cylv-opt.mine { outline: 4px dashed #fff; }
.cylv-opt small { margin-left: auto; font-size: .9em; opacity: .95; }
.cylv-timer { height: 10px; border-radius: 99px; background: rgba(255,255,255,.08); overflow: hidden; } .cylv-timer i { display: block; height: 100%; background: linear-gradient(90deg, var(--blue), var(--accent)); transition: width .25s linear; }
.cylv-stat { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; color: var(--muted); font-weight: 700; }
.cylv-why { border-left: 4px solid var(--blue); padding: 8px 12px; background: rgba(61, 169, 255, .08); border-radius: 6px; }
.cylv-board { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; } .cylv-board li { display: flex; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 8px; background: rgba(255,255,255,.04); font-weight: 700; } .cylv-board li.me { outline: 2px solid var(--blue); }
.cylv-podium { display: grid; grid-template-columns: 1fr 1fr 1fr; align-items: end; gap: 10px; text-align: center; }
.cylv-podium div { border-radius: 12px 12px 0 0; background: var(--accent); color: #fff; padding: 10px 6px; font-weight: 800; overflow-wrap: anywhere; } .cylv-podium b { display: block; font-size: 1.8rem; }
.cylv-feedback { font-size: clamp(1.4rem, 5vw, 2.4rem); font-weight: 900; text-align: center; }
.cylv-feedback.ok { color: #4fd18b; } .cylv-feedback.ko { color: #ff8b8b; }
.cylv-pill { border: 1px solid var(--line); border-radius: 99px; padding: 3px 12px; font-weight: 700; }
.cylv-err { color: #ff9b9b; }
@media (max-width: 640px) { .cylv { padding: 12px; } .cylv-opt { min-height: 64px; padding: 14px; } }
@media (prefers-reduced-motion: reduce) { .cylv-opt, .cylv-timer i { transition: none; } }
`;
  const style = () => { if (!document.getElementById('cylive-css')) { const s = document.createElement('style'); s.id = 'cylive-css'; s.textContent = css; document.head.appendChild(s); } };

  // ---------- question sets ----------
  function sets() {
    const out = [];
    const C = (window.CYPRO && window.CYPRO.COURSES) || {};
    for (const m of Object.keys(C)) {
      const ex = (C[m].slides || []).find((s) => Array.isArray(s.exam));
      if (ex) out.push({ id: m, icon: C[m].icon || '🎓', name: C[m].name, course: m, qs: ex.exam.map((q) => ({ q: q.q, o: q.o, a: q.a, why: q.why || '' })) });
    }
    const S = window.CYSTUDY;
    if (S && Array.isArray(S.exam)) out.push({ id: 'ASME', icon: '📚', name: ['ASME & API study guide', 'Guide d’étude ASME & API'], course: null, qs: (S.pool ? S.pool() : S.exam).map((q) => ({ q: q.q, o: q.o, a: q.a, why: q.why || '' })) });
    if (S && Array.isArray(S.finder)) out.push({ id: 'CODEGAME', icon: '🔎', name: ['Which code? (ASME & API game)', 'Quel code ? (jeu ASME & API)'], course: null, qs: S.finder.map((q) => ({ q: q.q, o: q.o, a: q.a, why: q.why })) });
    return out;
  }
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // shuffle the options too, keeping the right answer index in step
  const mix = (q) => { const order = shuffle(q.o.map((_, k) => k)); return { q: q.q, o: order.map((k) => q.o[k]), a: order.indexOf(q.a), why: q.why }; };

  // ---------- state & server ----------
  const st = { me: null, code: '', view: null, es: null, poll: 0, tick: 0, error: '', busy: false, pick: new Set(['UT']), count: 10, seconds: 20, title: '' };
  let ui = null;

  async function me() {
    if (st.me) return st.me;
    try { st.me = await (await fetch('/api/me', { cache: 'no-store' })).json(); } catch { st.me = {}; }
    try { const h = await (await fetch('/api/health', { cache: 'no-store' })).json(); st.training = h.training === 'database' || h.training === 'memory'; } catch { st.training = false; }
    return st.me;
  }
  const canHost = () => st.me && (st.me.role === 'supervisor' || st.me.role === 'admin');

  async function post(body) {
    const r = await fetch('/api/class', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || L('The live class is not reachable.', 'La classe en direct est injoignable.'));
    return j;
  }

  function connect(code) {
    disconnect();
    st.code = code;
    const apply = (v) => { if (!v || v.code !== st.code) return; st.view = v; st.error = ''; draw(); };
    if (window.EventSource) {
      const es = new EventSource('/api/class/stream?code=' + encodeURIComponent(code));
      st.es = es;
      es.onmessage = (e) => { try { apply(JSON.parse(e.data)); } catch { /* ignore a broken message */ } };
      es.onerror = () => { if (es.readyState === 2 && st.es === es) { st.es = null; startPolling(code, apply); } };
    } else startPolling(code, apply);
    clearInterval(st.tick); st.tick = setInterval(tickTimer, 250);
  }
  function startPolling(code, apply) {
    clearInterval(st.poll);
    st.poll = setInterval(async () => {
      try {
        const r = await fetch('/api/class/state?code=' + encodeURIComponent(code), { cache: 'no-store' });
        if (r.status === 404) { st.view = null; st.code = ''; st.error = L('The class was closed.', 'La classe a été fermée.'); disconnect(); draw(); return; }
        if (r.ok) apply(await r.json());
      } catch { /* try again on the next tick */ }
    }, 1500);
  }
  function disconnect() { if (st.es) { st.es.close(); st.es = null; } clearInterval(st.poll); clearInterval(st.tick); st.poll = 0; st.tick = 0; }

  // local countdown between server updates
  let deadline = 0;
  function tickTimer() {
    const v = st.view; if (!ui || !v || v.phase !== 'question') return;
    const left = Math.max(0, deadline - Date.now()), bar = ui.body.querySelector('.cylv-timer i'), num = ui.body.querySelector('[data-left]');
    if (bar) bar.style.width = (left / (v.seconds * 1000) * 100) + '%';
    if (num) num.textContent = Math.ceil(left / 1000) + ' s';
  }

  // ---------- screens ----------
  async function open(code) {
    style();
    if (!window.CYLAB) return;
    ui = window.CYLAB.shell({ cls: 'cylive', title: '🎮 ' + L('Live classroom', 'Classe en direct'), sub: L('Trainer on the projector, trainees on their phones · training quiz, not a certification exam', 'Formateur au projecteur, stagiaires sur leur téléphone · quiz de formation, pas un examen de certification') });
    ui.dlg.addEventListener('close', () => { disconnect(); ui = null; });
    await me();
    if (code && /^\d{6}$/.test(String(code))) { st.joinCode = String(code); join(String(code)); return; }
    if (st.code && st.view) { connect(st.code); return; }
    draw();
  }

  function draw() {
    if (!ui) return;
    const v = st.view;
    let html;
    if (!v) html = home();
    else if (v.isHost) html = host(v);
    else html = player(v);
    ui.body.innerHTML = `<div class="cylv">${st.error ? `<div class="cylv-card cylv-err">${esc(st.error)}</div>` : ''}${html}</div>`;
    if (v && v.phase === 'question') { deadline = Date.now() + v.remainingMs; tickTimer(); }
    bind();
  }

  function home() {
    const S = sets();
    return `<div class="cylv-card cylv-center"><h2 style="margin-top:0">${L('Join a class', 'Rejoindre une classe')}</h2>
<p class="cylv-muted">${L('Type the 6-digit code shown by your trainer.', 'Tapez le code à 6 chiffres affiché par votre formateur.')}</p>
<div class="cylv-row" style="justify-content:center"><input type="text" inputmode="numeric" maxlength="6" autocomplete="off" class="cylv-code-in" data-lv-code value="${esc(st.joinCode || '')}" aria-label="${esc(L('Class code', 'Code de la classe'))}"><button type="button" class="cylv-big" data-lv="join" ${st.busy ? 'disabled' : ''}>${L('Join', 'Rejoindre')}</button></div></div>
${canHost() ? `<div class="cylv-card"><h2 style="margin-top:0">${L('Open a class (trainer)', 'Ouvrir une classe (formateur)')}</h2>
<p class="cylv-muted">${L('Choose the question sets. Questions and answers are mixed at random.', 'Choisissez les séries de questions. Questions et réponses sont mélangées au hasard.')}</p>
<div class="cylv-sets">${S.map((s) => `<label><input type="checkbox" data-lv-set="${esc(s.id)}" ${st.pick.has(s.id) ? 'checked' : ''}> ${s.icon} ${esc(T2(s.name).split(' — ')[0])} <span class="cylv-muted">(${s.qs.length})</span></label>`).join('')}</div>
<div class="cylv-row" style="margin-top:12px"><label>${L('Questions', 'Questions')} <select data-lv-count>${[5, 10, 15, 20, 30].map((n) => `<option ${n === st.count ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
<label>${L('Seconds per question', 'Secondes par question')} <select data-lv-sec>${[15, 20, 30, 45, 60].map((n) => `<option ${n === st.seconds ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
<input type="text" maxlength="80" data-lv-title placeholder="${esc(L('Class title (optional)', 'Titre de la classe (facultatif)'))}" value="${esc(st.title)}" style="flex:1 1 200px"></div>
<div class="cylv-row" style="margin-top:12px"><button type="button" class="cylv-big" data-lv="create" ${st.busy ? 'disabled' : ''}>🎬 ${L('Open the class', 'Ouvrir la classe')}</button></div></div>`
    : `<p class="cylv-muted cylv-center">${L('Only supervisors and admins can open a class.', 'Seuls les superviseurs et administrateurs peuvent ouvrir une classe.')}</p>`}`;
  }

  const timer = (v) => `<div class="cylv-stat"><span>${L('Question', 'Question')} ${v.index + 1} / ${v.total}</span><span data-left>${Math.ceil(v.remainingMs / 1000)} s</span><span>${v.answered} / ${v.players} ${L('answered', 'ont répondu')}</span></div><div class="cylv-timer"><i style="width:${v.remainingMs / (v.seconds * 1000) * 100}%"></i></div>`;
  const board = (rows, meName, n = 10) => rows.length ? `<ol class="cylv-board">${rows.slice(0, n).map((r, i) => `<li class="${r.user === meName ? 'me' : ''}"><span>${i + 1}. ${esc(r.user)}</span><span>${r.score}</span></li>`).join('')}</ol>` : `<p class="cylv-muted">${L('No players yet.', 'Pas encore de joueurs.')}</p>`;
  const opts = (v, { clickable, mine }) => `<div class="cylv-opts">${v.question.o.map((o, k) => {
    const rev = v.reveal; const cls = rev ? (k === rev.a ? 'ok' : 'dim') : mine === k ? 'mine' : mine != null ? 'dim' : '';
    return `<button type="button" class="cylv-opt ${cls}" style="background:${COLORS[k]}" ${clickable ? `data-lv-ans="${k}"` : 'disabled'}><i aria-hidden="true">${SHAPES[k]}</i><span>${esc(T2(o))}</span>${rev ? `<small>${rev.counts[k]}</small>` : ''}</button>`;
  }).join('')}</div>`;

  function host(v) {
    const top = `<div class="cylv-row" style="justify-content:space-between"><span class="cylv-pill">${esc(T2(v.title))}</span><span class="cylv-pill">${L('Code', 'Code')} ${v.code} · 👥 ${v.players}</span></div>`;
    if (v.phase === 'lobby') return `${top}<div class="cylv-card cylv-center"><p class="cylv-muted" style="margin:0">${L('Open CYCLOPS → Live classroom, and type', 'Ouvrez CYCLOPS → Classe en direct, et tapez')}</p><div class="cylv-code">${v.code}</div>
<p class="cylv-muted">${L('or open', 'ou ouvrez')} <b>${esc(location.host)}/?class=${v.code}</b></p><h3>👥 ${v.players} ${L('joined', 'connectés')}</h3>${board(v.leaderboard, '', 60).replace(/<span>0<\/span>/g, '<span></span>')}
<div class="cylv-row" style="justify-content:center;margin-top:12px"><button type="button" class="cylv-big" data-lv="start" ${v.players ? '' : 'disabled'}>▶ ${L('Start', 'Commencer')}</button><button type="button" data-lv="end">✕ ${L('Close the class', 'Fermer la classe')}</button></div></div>`;
    if (v.phase === 'question') return `${top}${timer(v)}<div class="cylv-card"><div class="cylv-q">${esc(T2(v.question.q))}</div></div>${opts(v, { clickable: false })}<div class="cylv-row"><button type="button" data-lv="reveal">👁 ${L('Show the answer now', 'Montrer la réponse')}</button></div>`;
    if (v.phase === 'reveal') return `${top}<div class="cylv-card"><div class="cylv-q">${esc(T2(v.question.q))}</div></div>${opts(v, { clickable: false })}${T2(v.reveal.why) ? `<div class="cylv-why">💡 ${esc(T2(v.reveal.why))}</div>` : ''}
<div class="cylv-card"><h3 style="margin-top:0">🏆 ${L('Leaderboard', 'Classement')}</h3>${board(v.leaderboard, '')}</div><div class="cylv-row"><button type="button" class="cylv-big" data-lv="next">${v.index + 1 < v.total ? '⏭ ' + L('Next question', 'Question suivante') : '🏁 ' + L('Final results', 'Résultats finaux')}</button><button type="button" data-lv="end">${L('End now', 'Terminer maintenant')}</button></div>`;
    const lb = v.leaderboard, p = (i) => lb[i] ? `<div style="height:${[150, 110, 80][i]}px"><b>${['🥇', '🥈', '🥉'][i]}</b>${esc(lb[i].user)}<br>${lb[i].score}</div>` : '<span></span>';
    return `${top}<div class="cylv-card cylv-center"><h2 style="margin-top:0">🏁 ${L('Final results', 'Résultats finaux')}</h2><div class="cylv-podium">${p(1)}${p(0)}${p(2)}</div></div>
<div class="cylv-card">${board(lb, '', 300)}<p class="cylv-muted">${!st.training ? L('Results are not saved: the training database is not set up on the server. Download the CSV to keep them.', 'Résultats non enregistrés : la base de données de formation n’est pas configurée sur le serveur. Téléchargez le CSV pour les garder.') : v.course ? L('Each player’s result is saved in the training dashboard as an exam attempt for ', 'Le résultat de chacun est enregistré dans le tableau de bord formation comme tentative d’examen ') + v.course + '.' : L('Mixed question sets are not saved in the training dashboard. Download the CSV to keep them.', 'Les séries mélangées ne sont pas enregistrées dans le tableau de bord formation. Téléchargez le CSV pour les garder.')}</p>
<div class="cylv-row"><button type="button" data-lv="csv">⬇ CSV</button><button type="button" data-lv="end">✕ ${L('Close the class', 'Fermer la classe')}</button></div></div>`;
  }

  function player(v) {
    const top = `<div class="cylv-row" style="justify-content:space-between"><span class="cylv-pill">${esc(T2(v.title))}</span><span class="cylv-pill">${esc(st.me && st.me.user || '')}${v.me ? ' · ' + v.me.score + ' pts' : ''}</span></div>`;
    if (v.phase === 'lobby') return `${top}<div class="cylv-card cylv-center"><div class="cylv-feedback">✅ ${L('You are in!', 'Vous êtes connecté !')}</div><p class="cylv-muted">${L('Wait for the trainer to start. Answer fast: right and quick scores more.', 'Attendez que le formateur commence. Répondez vite : juste et rapide rapporte plus.')}</p><p>👥 ${v.players}</p></div>`;
    if (v.phase === 'question') {
      const mine = v.me && v.me.answer ? v.me.answer.choice : null;
      return `${top}${timer(v)}<div class="cylv-card"><div class="cylv-q">${esc(T2(v.question.q))}</div></div>${opts(v, { clickable: mine == null, mine })}${mine != null ? `<p class="cylv-center cylv-muted">⏳ ${L('Answer sent. Waiting for the others…', 'Réponse envoyée. On attend les autres…')}</p>` : ''}`;
    }
    if (v.phase === 'reveal') {
      const a = v.me && v.me.answer;
      const fb = !a ? `<div class="cylv-feedback ko">⌛ ${L('Too late', 'Trop tard')}</div>` : a.ok ? `<div class="cylv-feedback ok">✅ ${L('Right!', 'Juste !')} +${a.pts}</div>` : `<div class="cylv-feedback ko">❌ ${L('Wrong', 'Faux')}</div>`;
      return `${top}${fb}<div class="cylv-card"><div class="cylv-q">${esc(T2(v.question.q))}</div></div>${opts(v, { clickable: false, mine: a ? a.choice : null })}${T2(v.reveal.why) ? `<div class="cylv-why">💡 ${esc(T2(v.reveal.why))}</div>` : ''}
<p class="cylv-center"><span class="cylv-pill">${L('Your rank', 'Votre rang')}: ${v.me ? v.me.rank : '–'} / ${v.players}</span></p>`;
    }
    return `${top}<div class="cylv-card cylv-center"><h2 style="margin-top:0">🏁 ${L('Finished!', 'Terminé !')}</h2><div class="cylv-feedback">${v.me ? (v.me.rank <= 3 ? ['🥇', '🥈', '🥉'][v.me.rank - 1] + ' ' : '') + L('Rank', 'Rang') + ' ' + v.me.rank + ' / ' + v.players : ''}</div>
<p>${v.me ? `${v.me.score} pts · ${v.me.correct} / ${v.total} ${L('right', 'justes')}` : ''}</p></div><div class="cylv-card">${board(v.leaderboard, st.me && st.me.user)}</div>`;
  }

  function bind() {
    const b = ui.body;
    const codeIn = b.querySelector('[data-lv-code]');
    if (codeIn) {
      codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 6); st.joinCode = codeIn.value; });
      codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(codeIn.value); });
    }
    b.querySelectorAll('[data-lv-set]').forEach((x) => x.addEventListener('change', () => { if (x.checked) st.pick.add(x.dataset.lvSet); else st.pick.delete(x.dataset.lvSet); }));
    const cnt = b.querySelector('[data-lv-count]'); if (cnt) cnt.addEventListener('change', () => { st.count = Number(cnt.value); });
    const sec = b.querySelector('[data-lv-sec]'); if (sec) sec.addEventListener('change', () => { st.seconds = Number(sec.value); });
    const tt = b.querySelector('[data-lv-title]'); if (tt) tt.addEventListener('input', () => { st.title = tt.value; });
    b.querySelectorAll('[data-lv-ans]').forEach((x) => x.addEventListener('click', () => answer(Number(x.dataset.lvAns))));
    b.querySelectorAll('[data-lv]').forEach((x) => x.addEventListener('click', () => {
      const a = x.dataset.lv;
      if (a === 'join') join(codeIn ? codeIn.value : '');
      else if (a === 'create') create();
      else if (a === 'csv') csv();
      else control(a);
    }));
  }

  async function join(code) {
    code = String(code || '').trim();
    if (!/^\d{6}$/.test(code)) { st.error = L('The code has 6 digits.', 'Le code a 6 chiffres.'); draw(); return; }
    st.busy = true; st.error = ''; draw();
    try { st.view = await post({ action: 'join', code }); connect(code); } catch (e) { st.error = e.message; st.view = null; }
    st.busy = false; draw();
  }

  async function create() {
    const pool = sets().filter((s) => st.pick.has(s.id));
    if (!pool.length) { st.error = L('Choose at least one question set.', 'Choisissez au moins une série de questions.'); draw(); return; }
    const questions = shuffle(pool.flatMap((s) => s.qs)).slice(0, st.count).map(mix);
    const course = pool.length === 1 ? pool[0].course : null;
    const title = st.title.trim() || (pool.length === 1 ? T2(pool[0].name).split(' — ')[0] : L('Mixed quiz', 'Quiz mixte'));
    st.busy = true; st.error = ''; draw();
    try {
      const { code } = await post({ action: 'create', title: [title, title], course, seconds: st.seconds, questions });
      st.view = await post({ action: 'join', code }).catch(() => null);
      connect(code);
    } catch (e) { st.error = e.message; }
    st.busy = false; draw();
  }

  async function answer(choice) {
    const v = st.view; if (!v || v.phase !== 'question') return;
    try {
      const nv = await post({ action: 'answer', code: v.code, index: v.index, choice });
      if (nv && nv.code) { st.view = nv; draw(); }
    } catch (e) { st.error = e.message; draw(); }
  }

  async function control(action) {
    const v = st.view; if (!v) return;
    if (action === 'end' && v.phase !== 'end' && v.phase !== 'lobby' && !confirm(L('End the class for everyone?', 'Terminer la classe pour tout le monde ?'))) return;
    try {
      const nv = await post({ action, code: v.code });
      if (nv.closed) { disconnect(); st.view = null; st.code = ''; draw(); return; }
      st.view = nv; draw();
    } catch (e) { st.error = e.message; draw(); }
  }

  function csv() {
    const v = st.view; if (!v) return;
    const rows = [['rank', 'user', 'score', 'right', 'questions'], ...v.leaderboard.map((r, i) => [i + 1, r.user, r.score, r.correct, v.total])];
    const text = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
    a.download = `cyclops-live-${v.code}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  if (window.CYLAB) window.CYLAB.register({ icon: '🎮', available: () => true, open: () => open(), title: () => L('Live classroom', 'Classe en direct'), desc: () => L('Trainer on the projector, trainees answer on their phones with a code: live scores, explanations and a podium.', 'Formateur au projecteur, stagiaires sur leur téléphone avec un code : scores en direct, explications et podium.') });
  window.CYLIVE = { open };

  // A shared link /?class=123456 opens the join screen directly.
  const fromUrl = new URLSearchParams(location.search).get('class');
  if (fromUrl && /^\d{6}$/.test(fromUrl)) {
    history.replaceState(null, '', location.pathname);
    window.addEventListener('load', () => setTimeout(() => open(fromUrl), 400));
  }
}());
