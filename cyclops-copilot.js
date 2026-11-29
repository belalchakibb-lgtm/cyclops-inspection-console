/* CYCLOPS voice co-pilot: hands-free questions on site. Tap the big microphone (or turn on hands-free mode),
   speak, and the answer is read aloud: short, with its source named. Voice commands: "open …" (any CYCLOPS
   page, course, defect or mechanism), "repeat", "stop", "goodbye". Works in Chrome / Edge and in the CYCLOPS
   Android app. Training and field support only: the code and the approved procedure decide.
   window.CYCOPILOT = { open(), close() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const synth = () => (typeof speechSynthesis !== 'undefined' ? speechSynthesis : null);
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').trim();
  const css = `
.cycp { width: min(560px, 96vw); max-height: 92vh; padding: 0; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--text); }
.cycp::backdrop { background: rgba(3, 7, 20, .72); }
.cycp[open] { animation: cycp-in .2s ease-out; } @keyframes cycp-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.cycp-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 16px; background: var(--panel); border-bottom: 1px solid var(--line); }
.cycp-head strong { font-size: 1.1rem; } .cycp-head span { display: block; color: var(--muted); font-size: 12px; }
.cycp-body { padding: 18px 16px 20px; display: grid; gap: 14px; justify-items: center; overflow: auto; max-height: calc(92vh - 64px); box-sizing: border-box; }
.cycp-mic { width: 148px; height: 148px; border-radius: 50%; border: 0; background: radial-gradient(circle at 35% 30%, #8f76ff, var(--accent)); color: #fff; font-size: 3.4rem; cursor: pointer; box-shadow: 0 10px 40px rgba(118, 87, 232, .45); position: relative; }
.cycp-mic:focus-visible { outline: 4px solid var(--blue); outline-offset: 4px; }
.cycp-mic.listen { background: radial-gradient(circle at 35% 30%, #ff8a8a, #e2445c); box-shadow: 0 0 0 0 rgba(226, 68, 92, .6); animation: cycp-pulse 1.3s infinite; }
.cycp-mic.think { background: radial-gradient(circle at 35% 30%, #7cc4ff, #2f80ed); }
.cycp-mic.speak { background: radial-gradient(circle at 35% 30%, #7be3a8, #27ae60); }
@keyframes cycp-pulse { 0% { box-shadow: 0 0 0 0 rgba(226, 68, 92, .55); } 100% { box-shadow: 0 0 0 26px rgba(226, 68, 92, 0); } }
.cycp-state { font-weight: 800; font-size: 1.15rem; text-align: center; min-height: 1.4em; }
.cycp-heard { color: var(--muted); font-style: italic; text-align: center; min-height: 1.3em; }
.cycp-update { flex: 1 1 140px; min-height: 48px; display: grid; place-items: center; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 700; text-decoration: none; }
.cycp-note { margin: 0; width: 100%; box-sizing: border-box; border: 1px solid #e0a526; border-radius: 10px; padding: 10px 12px; background: rgba(224, 165, 38, .1); color: #ffd27a; font-size: 14px; line-height: 1.45; }
.cycp-answer { width: 100%; box-sizing: border-box; border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; background: var(--panel); line-height: 1.55; font-size: 1.05rem; white-space: pre-wrap; }
.cycp-answer small { display: block; margin-top: 8px; color: var(--muted); font-size: 12px; }
.cycp-row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; width: 100%; }
.cycp-row button { flex: 1 1 140px; min-height: 48px; font-weight: 700; }
.cycp-toggle.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cycp-type { display: flex; gap: 6px; width: 100%; } .cycp-type input { flex: 1; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); padding: 10px; font: inherit; }
.cycp-help { color: var(--muted); font-size: 13px; width: 100%; } .cycp-help summary { cursor: pointer; font-weight: 700; } .cycp-help li { margin: 3px 0; }
@media (max-width: 640px) { .cycp { width: 100vw; max-height: 100dvh; height: 100dvh; border-radius: 0; } .cycp-body { max-height: calc(100dvh - 64px); } }
@media (prefers-reduced-motion: reduce) { .cycp[open], .cycp-mic.listen { animation: none; } }
`;
  const style = () => { if (!document.getElementById('cycp-css')) { const s = document.createElement('style'); s.id = 'cycp-css'; s.textContent = css; document.head.appendChild(s); } };

  const st = { dlg: null, phase: 'idle', heard: '', answer: '', source: '', handsFree: false, rec: null, history: [], misses: 0, token: 0 };

  function open() {
    style();
    st.note = ''; st.mute = false; st.action = '';
    if (st.dlg && !st.dlg.isConnected) st.dlg = null;
    if (st.dlg) { if (!st.dlg.open) st.dlg.showModal(); draw(); return; }
    const dlg = document.createElement('dialog'); dlg.className = 'cycp';
    dlg.innerHTML = `<div class="cycp-head"><div><strong>🎙 ${L('Voice co-pilot', 'Copilote vocal')}</strong><span>${L('Ask out loud, hear the answer · training and field support', 'Demandez à voix haute, écoutez la réponse · formation et aide terrain')}</span></div><button type="button" data-cp="close" aria-label="${L('Close', 'Fermer')}">✕</button></div><div class="cycp-body"></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-cp="close"]')) close(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    st.dlg = dlg; dlg.showModal(); draw();
  }

  function close() {
    st.handsFree = false; st.token++;
    stopListening(); const s = synth(); if (s) s.cancel();
    if (st.dlg) { st.dlg.close(); st.dlg.remove(); st.dlg = null; }
    st.phase = 'idle';
  }

  const STATE = () => ({ idle: L('Tap the microphone and speak', 'Touchez le micro et parlez'), listen: L('Listening…', 'Je vous écoute…'), think: L('Thinking…', 'Je réfléchis…'), speak: L('Speaking… (tap to stop)', 'Je parle… (touchez pour arrêter)') })[st.phase];
  const ICON = { idle: '🎙', listen: '👂', think: '💭', speak: '🔊' };

  function draw() {
    if (!st.dlg) return;
    const can = Boolean(SR());
    const b = st.dlg.querySelector('.cycp-body');
    b.innerHTML = `<button type="button" class="cycp-mic ${st.phase}" data-cp="mic" aria-label="${esc(STATE())}">${ICON[st.phase]}</button>
<div class="cycp-state" aria-live="polite">${esc(STATE())}</div><div class="cycp-heard">${st.heard ? '“' + esc(st.heard) + '”' : ''}</div>
${st.note ? `<p class="cycp-note" role="status">⚠️ ${esc(st.note)}</p>` : ''}
${st.action === 'settings' ? `<div class="cycp-row"><button type="button" data-cp="settings">⚙️ ${L('Open app settings', 'Ouvrir les réglages de l’app')}</button></div>` : ''}
${st.action === 'update' ? `<div class="cycp-row"><a class="cycp-update" href="/cyclops.apk">⬇ ${L('Download the new app', 'Télécharger la nouvelle application')}</a></div>` : ''}
${st.answer ? `<div class="cycp-answer">${esc(st.answer)}${st.source ? `<small>${esc(st.source)}</small>` : ''}</div>` : ''}
${can ? '' : `<p class="cycp-help" style="text-align:center">${L('Voice input is not available in this browser. Use Chrome or Edge, or the CYCLOPS Android app (update it if needed). You can type below.', 'La saisie vocale n’est pas disponible dans ce navigateur. Utilisez Chrome ou Edge, ou l’application Android CYCLOPS (mettez-la à jour si besoin). Vous pouvez écrire ci-dessous.')}</p>`}
<div class="cycp-row"><button type="button" class="cycp-toggle ${st.handsFree ? 'on' : ''}" data-cp="hands" ${can ? '' : 'disabled'} aria-pressed="${st.handsFree}">🙌 ${L('Hands-free', 'Mains libres')}: ${st.handsFree ? L('on', 'activé') : L('off', 'désactivé')}</button><button type="button" data-cp="repeat" ${st.answer ? '' : 'disabled'}>🔁 ${L('Repeat', 'Répéter')}</button></div>
<form class="cycp-type" data-cp-form><input type="text" maxlength="500" placeholder="${esc(L('…or type a question', '…ou écrivez une question'))}" aria-label="${esc(L('Question', 'Question'))}"><button type="submit">➤</button></form>
<details class="cycp-help"><summary>${L('What can I say?', 'Que puis-je dire ?')}</summary><ul>
<li>${L('A question: “What is the minimum dwell time for penetrant?”', 'Une question : « Quel est le temps de pénétration minimal en ressuage ? »')}</li>
<li>${L('“Open the UT course”, “open HTHA”, “open the 3D defect lab”', '« Ouvre le cours UT », « ouvre HTHA », « ouvre le labo 3D des défauts »')}</li>
<li>${L('“Repeat”, “stop”, and “goodbye” to leave hands-free mode', '« Répète », « stop », et « au revoir » pour quitter le mode mains libres')}</li>
<li>${L('Hands-free: after each answer it listens again by itself.', 'Mains libres : après chaque réponse, il réécoute tout seul.')}</li></ul>
<p>${L('Answers are short and name their source. Always check the code edition and the approved procedure.', 'Les réponses sont courtes et citent leur source. Vérifiez toujours l’édition du code et la procédure approuvée.')}</p></details>`;
    b.querySelector('[data-cp="mic"]').addEventListener('click', micTap);
    const set = b.querySelector('[data-cp="settings"]'); if (set) set.addEventListener('click', () => { st.note = L('Allow the microphone, then come back and tap the microphone.', 'Autorisez le micro, puis revenez et touchez le micro.'); st.action = ''; draw(); window.CyAndroid.openAppSettings(); });
    b.querySelector('[data-cp="hands"]').addEventListener('click', () => { st.handsFree = !st.handsFree; st.misses = 0; draw(); if (st.handsFree && st.phase === 'idle') listen(); });
    b.querySelector('[data-cp="repeat"]').addEventListener('click', () => speak(st.answer));
    b.querySelector('[data-cp-form]').addEventListener('submit', (e) => { e.preventDefault(); const i = e.target.querySelector('input'); const q = i.value.trim(); if (q) { i.value = ''; st.heard = q; st.note = ''; handle(q); } });
  }

  function setPhase(p) { st.phase = p; draw(); }

  function micTap() {
    if (st.phase === 'speak') { const s = synth(); if (s) s.cancel(); st.token++; setPhase('idle'); return; }
    if (st.phase === 'listen') { stopListening(); return; }
    if (st.phase === 'think') return;
    listen();
  }

  function stopListening() { if (st.rec) { try { st.rec.abort(); } catch { /* already stopped */ } st.rec = null; } }

  const ERR = {
    'not-allowed-settings': () => L('The microphone is refused for the CYCLOPS app. Tap “Open app settings” → Permissions → Microphone → Allow, then come back.', 'Le micro est refusé pour l’application CYCLOPS. Touchez « Ouvrir les réglages de l’app » → Autorisations → Micro → Autoriser, puis revenez.'),
    'not-allowed': () => IN_APP() ? L('The microphone was refused. Tap the microphone again and choose “Allow”, or open the app settings → Permissions → Microphone.', 'Le micro a été refusé. Touchez à nouveau le micro et choisissez « Autoriser », ou ouvrez les réglages de l’app → Autorisations → Micro.') : L('The microphone is blocked. In Chrome: tap the lock icon next to the address → Permissions → Microphone → Allow. Also check that Chrome may use the microphone in the phone settings.', 'Le micro est bloqué. Dans Chrome : touchez le cadenas à côté de l’adresse → Autorisations → Micro → Autoriser. Vérifiez aussi que Chrome a le droit d’utiliser le micro dans les réglages du téléphone.'),
    'service-not-allowed': () => L('Voice recognition is turned off on this phone. Check that the Google app is enabled and up to date, then try again.', 'La reconnaissance vocale est désactivée sur ce téléphone. Vérifiez que l’application Google est activée et à jour, puis réessayez.'),
    'network': () => L('Voice recognition needs an internet connection. Check the connection and try again.', 'La reconnaissance vocale a besoin d’Internet. Vérifiez la connexion et réessayez.'),
    'audio-capture': () => L('No microphone was found, or another app is using it. Close the other app and try again.', 'Aucun micro trouvé, ou une autre application l’utilise. Fermez l’autre application et réessayez.'),
    'no-speech': () => L('I did not hear anything. Tap the microphone and speak just after the beep or the red circle.', 'Je n’ai rien entendu. Touchez le micro et parlez juste après le bip ou le cercle rouge.'),
    'language-not-supported': () => L('This phone cannot recognise this language. Switch CYCLOPS to the other language or type the question.', 'Ce téléphone ne reconnaît pas cette langue. Changez la langue de CYCLOPS ou écrivez la question.')
  };

  // Inside the CYCLOPS Android app. An app without the native microphone bridge is an old version.
  const IN_APP = () => /CYCLOPS-Android/.test(navigator.userAgent) || Boolean(window.CyAndroid);
  const OLD_APP = () => IN_APP() && !(window.CyAndroid && window.CyAndroid.listen);

  function listen() {
    if (!st.dlg) return;
    if (OLD_APP()) { st.note = L('This version of the CYCLOPS app has no microphone. Install the new version (button below), then open the app again.', 'Cette version de l’application CYCLOPS n’a pas de micro. Installez la nouvelle version (bouton ci-dessous), puis rouvrez l’application.'); st.action = 'update'; setPhase('idle'); return; }
    const R = SR();
    if (!R) { st.note = L('This browser cannot listen. Use Chrome or Edge, or type the question below.', 'Ce navigateur ne peut pas écouter. Utilisez Chrome ou Edge, ou écrivez la question ci-dessous.'); setPhase('idle'); return; }
    const s = synth(); if (s && (s.speaking || s.pending)) s.cancel();
    st.token++; // a voice still finishing must not restart anything
    st.note = '';
    stopListening();
    const rec = new R(); st.rec = rec;
    rec.lang = L('en-US', 'fr-FR'); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let final = '', got = false;
    rec.onstart = () => { st.heard = ''; setPhase('listen'); };
    rec.onresult = (e) => {
      let text = '';
      for (let i = e.resultIndex || 0; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = text; }
      st.heard = text; got = true;
      const h = st.dlg && st.dlg.querySelector('.cycp-heard'); if (h) h.textContent = '“' + text + '”';
    };
    let errorCode = '';
    rec.onerror = (e) => {
      errorCode = e.error || 'unknown';
      if (errorCode === 'aborted') return; // we stopped it ourselves
      if (/^not-allowed|service-not-allowed|audio-capture/.test(errorCode)) st.handsFree = false;
      if (/^not-allowed/.test(errorCode) && IN_APP() && window.CyAndroid && window.CyAndroid.openAppSettings) st.action = 'settings';
      st.note = (ERR[errorCode] ? ERR[errorCode]() : L('Voice recognition stopped.', 'La reconnaissance vocale s’est arrêtée.')) + ` (${errorCode})`;
    };
    rec.onend = () => {
      if (st.rec !== rec) return;
      st.rec = null;
      const text = (final || (got ? st.heard : '')).trim();
      if (text) { st.misses = 0; st.note = ''; handle(text); return; }
      st.misses += 1;
      if (!errorCode && !st.note) st.note = ERR['no-speech']();
      if (st.handsFree && st.misses < 3 && st.dlg && (!errorCode || errorCode === 'no-speech')) { setTimeout(() => { if (st.handsFree && st.phase !== 'think') listen(); }, 300); setPhase('idle'); return; }
      if (st.misses >= 3) st.handsFree = false;
      setPhase('idle');
    };
    // Safety net: if the phone never starts listening, say so instead of doing nothing.
    // (not while Android is asking "Allow the microphone?": the person may take their time)
    let startGuard = 0;
    const arm = () => { clearTimeout(startGuard); startGuard = setTimeout(() => {
      if (st.rec !== rec || st.phase === 'listen') return;
      if (rec._waiting) { arm(); return; }
      stopListening();
      st.note = IN_APP() ? L('The microphone did not start. Check that the CYCLOPS app may use the microphone (app settings → Permissions), then try again.', 'Le micro n’a pas démarré. Vérifiez que l’application CYCLOPS peut utiliser le micro (réglages de l’app → Autorisations), puis réessayez.') : L('The microphone did not start. Check the microphone permission for Chrome, then try again.', 'Le micro n’a pas démarré. Vérifiez l’autorisation du micro pour Chrome, puis réessayez.');
      if (IN_APP() && window.CyAndroid && window.CyAndroid.openAppSettings) st.action = 'settings';
      setPhase('idle');
    }, 6000); };
    arm();
    rec.addEventListener('waiting', () => { st.note = L('Android asks for the microphone: choose “Allow” (or “While using the app”).', 'Android demande le micro : choisissez « Autoriser » (ou « Pendant l’utilisation de l’app »).'); draw(); });
    rec.addEventListener('start', () => clearTimeout(startGuard));
    rec.addEventListener('end', () => clearTimeout(startGuard));
    st.action = '';
    try { rec.start(); } catch (e) { clearTimeout(startGuard); st.rec = null; st.note = L('The microphone could not start: ', 'Le micro n’a pas pu démarrer : ') + (e && e.message || ''); setPhase('idle'); }
  }

  // ---------- voice commands, then the AI ----------
  function command(text) {
    const t = fold(text).replace(/[.!?,;]+$/g, '');
    if (/^(stop|arrete|arretez|silence|tais toi|stop talking)$/.test(t)) return () => { const s = synth(); if (s) s.cancel(); st.token++; setPhase('idle'); };
    if (/^(repeat|say (it|that) again|repete|repetez|encore)$/.test(t)) return () => speak(st.answer);
    if (/^(goodbye|bye|good bye|au revoir|fin|termine|end hands free|quit)$/.test(t)) return () => { st.handsFree = false; speak(L('Goodbye. Hands-free mode is off.', 'Au revoir. Le mode mains libres est désactivé.'), { noLoop: true }); };
    const m = t.match(/^(?:open|show|go to|launch|ouvre|ouvrir|ouvrez|montre|montrez|affiche|lance|va a|aller a)\s+(?:the |le |la |les |l |un |une |me |moi )*(.+)$/);
    if (m && window.CYSEARCH) {
      const hits = window.CYSEARCH.find(m[1]);
      if (hits.length) {
        const h = hits[0], name = Array.isArray(h.t) ? h.t[L(0, 1)] : h.t;
        return () => { st.handsFree = false; st.answer = L('Opening: ', 'J’ouvre : ') + name; st.source = ''; speak(st.answer, { noLoop: true, after: () => { close(); h.go(); } }); };
      }
      return () => speak(L('I did not find “', 'Je n’ai pas trouvé « ') + m[1] + L('” in CYCLOPS.', ' » dans CYCLOPS.'));
    }
    return null;
  }

  async function handle(text) {
    const cmd = command(text);
    if (cmd) { cmd(); return; }
    const my = ++st.token;
    st.answer = ''; st.source = ''; setPhase('think');
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, lang: L('en', 'fr'), mode: 'voice', history: st.history.slice(-6) }) });
      const j = await r.json().catch(() => ({}));
      if (my !== st.token) return;
      if (!r.ok) throw new Error(j.error || L('The AI did not answer.', 'L’IA n’a pas répondu.'));
      const clean = String(j.answer || '').replace(/\[S\d+\]/g, '').replace(/[*#_`>|]/g, '').replace(/\n{2,}/g, '\n').trim();
      st.answer = clean;
      st.source = [...new Set((j.sources || []).map((s) => s.source || s.label || '').filter(Boolean))].slice(0, 3).join(' · ');
      st.history.push({ role: 'user', content: text }, { role: 'assistant', content: clean });
      st.history = st.history.slice(-8);
      speak(clean);
    } catch (e) {
      if (my !== st.token) return;
      st.answer = e.message || L('No connection to the server.', 'Pas de connexion au serveur.'); st.source = '';
      speak(st.answer, { noLoop: true });
    }
  }

  // Short pieces: Chrome on Android cuts long speech and then never reports the end.
  function pieces(text) {
    const out = [];
    for (const sentence of String(text).replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*\s*/g) || [String(text)]) {
      let s = sentence.trim(); if (!s) continue;
      while (s.length > 220) { const cut = Math.max(s.lastIndexOf(', ', 220), s.lastIndexOf(' ', 220)); out.push(s.slice(0, cut > 60 ? cut : 220)); s = s.slice(cut > 60 ? cut + 1 : 220).trim(); }
      if (out.length && out[out.length - 1].length + s.length < 160) out[out.length - 1] += ' ' + s; else out.push(s);
    }
    return out.length ? out : [String(text)];
  }

  function speak(text, { noLoop = false, after = null } = {}) {
    const s = synth();
    const my = ++st.token;
    let finished = false, watchdog = 0;
    const next = () => {
      if (finished || my !== st.token) return;
      finished = true; clearTimeout(watchdog);
      if (after) { after(); return; }
      if (!st.dlg) return;
      setPhase('idle');
      if (st.handsFree && !noLoop) setTimeout(() => { if (st.handsFree && st.phase === 'idle') listen(); }, 400);
    };
    if (!text) { next(); return; }
    if (!s || typeof SpeechSynthesisUtterance === 'undefined' || st.mute) { draw(); next(); return; }
    const code = L('en', 'fr');
    const parts = pieces(text);
    let i = 0, started = false, useVoice = true;
    const say = () => {
      if (my !== st.token) return;
      if (i >= parts.length) { next(); return; }
      const u = new SpeechSynthesisUtterance(parts[i]);
      u.lang = code === 'fr' ? 'fr-FR' : 'en-US';
      const v = useVoice && window.CYVOICE && window.CYVOICE.pick(code); if (v) u.voice = v;
      u.rate = 1;
      u.onstart = () => { started = true; };
      u.onend = () => { if (my !== st.token) return; clearTimeout(watchdog); i++; say(); };
      u.onerror = (e) => { if (my !== st.token || (e && e.error === 'interrupted')) return; clearTimeout(watchdog); i++; say(); };
      s.speak(u);
      // Safety nets: speech that never starts, or never reports its end, must not freeze the co-pilot.
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (my !== st.token) return;
        if (!started && useVoice) { useVoice = false; s.cancel(); setTimeout(say, 150); return; } // retry with the default voice
        if (!started) { st.mute = true; st.note = L('This phone did not play the voice: the answer is shown on screen.', 'Ce téléphone n’a pas lu la voix : la réponse est affichée à l’écran.'); next(); return; }
        i++; say();
      }, started ? 2500 + parts[i].length * 75 : 3500); // about 14 characters per second, plus a margin
    };
    setPhase('speak');
    // Chrome on Android drops a new utterance spoken right after cancel(): wait a moment first.
    if (s.speaking || s.pending) { s.cancel(); setTimeout(say, 200); } else say();
  }

  // Top-bar button next to Search (a floating button would cover page controls on phones).
  function headerButton() {
    const actions = document.querySelector('.head-actions'); if (!actions || document.getElementById('copilot-open')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'copilot-open';
    const label = () => { b.textContent = '🎙 ' + L('Co-pilot', 'Copilote'); b.title = L('Voice co-pilot: ask out loud, hear the answer', 'Copilote vocal : demandez à voix haute, écoutez la réponse'); };
    label(); b.addEventListener('click', open);
    const search = document.getElementById('search-open');
    if (search) search.after(b); else actions.insertBefore(b, actions.firstChild);
    const sw = document.getElementById('lang'); if (sw) sw.addEventListener('change', label);
  }
  const init = () => setTimeout(headerButton, 120); // after the Search button exists
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  if (window.CYLAB) window.CYLAB.register({ icon: '🎙', available: () => true, open, title: () => L('Voice co-pilot', 'Copilote vocal'), desc: () => L('Hands-free on site: ask out loud, hear a short answer with its source, say “open …” to jump anywhere.', 'Mains libres sur le terrain : demandez à voix haute, écoutez une réponse courte avec sa source, dites « ouvre … » pour aller partout.') });
  window.CYCOPILOT = { open, close };
}());
