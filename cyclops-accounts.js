/* CYCLOPS accounts in the app:
   - "My account": name, department, qualifications, and changing the password (self-service accounts).
   - "Accounts" (admins): approve new accounts with a role, block / unblock, change the role, reset the password
     (a temporary one shown once), delete. Accounts set on the server (Render) are listed but managed there.
   window.CYACCOUNTS = { open(), admin() } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEPTS = () => [['NDT', L('NDT (CND)', 'CND (NDT)')], ['APVG', L('APVG — pressure', 'APVG — pression')], ['APL', L('APL — lifting', 'APL — levage')], ['APE', L('APE — electrical', 'APE — électrique')], ['OTHER', L('Other', 'Autre')]];
  const ROLE = () => ({ inspector: L('Inspector', 'Inspecteur'), supervisor: L('Supervisor', 'Superviseur'), admin: L('Admin', 'Administrateur') });
  const STATUS = () => ({ pending: L('Waiting for approval', 'En attente d’approbation'), active: L('Active', 'Actif'), blocked: L('Blocked', 'Bloqué') });
  const css = `
.cyac2 .cylab-body { max-width: 980px; margin: 0 auto; width: 100%; box-sizing: border-box; }
.cyac2-card { border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; background: var(--panel); margin-bottom: 12px; }
.cyac2-card h3 { margin: 0 0 10px; }
.cyac2-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.cyac2-form label { display: grid; gap: 4px; font-weight: 650; font-size: 14px; }
.cyac2-form input, .cyac2-form select, .cyac2-row select { border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--text); padding: 9px 10px; font: inherit; }
.cyac2-go { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
.cyac2-msg { min-height: 1.3em; margin: 8px 0 0; } .cyac2-msg.ok { color: #4fd18b; } .cyac2-msg.err { color: #ff9b9b; }
.cyac2-list { display: grid; gap: 8px; }
.cyac2-item { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; align-items: center; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; background: rgba(255,255,255,.02); }
.cyac2-item.pending { border-color: #e0a526; background: rgba(224, 165, 38, .07); }
.cyac2-item b { font-size: 1.02rem; } .cyac2-item small { color: var(--muted); display: block; }
.cyac2-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: flex-end; }
.cyac2-pill { border-radius: 99px; padding: 2px 10px; font-size: 12px; font-weight: 700; border: 1px solid var(--line); white-space: nowrap; }
.cyac2-pill.pending { color: #ffd27a; border-color: #e0a526; } .cyac2-pill.blocked { color: #ff9b9b; border-color: #ff6b6b; } .cyac2-pill.active { color: #4fd18b; border-color: #2f9e62; }
.cyac2-temp { font-family: ui-monospace, Consolas, monospace; font-size: 1.15rem; letter-spacing: .06em; background: var(--bg); border: 1px dashed var(--blue); border-radius: 8px; padding: 8px 12px; display: inline-block; user-select: all; }
.cyac2-note { color: var(--muted); font-size: 13px; }
.cyac2-warn { border-left: 4px solid #e0a526; padding: 8px 12px; background: rgba(224, 165, 38, .08); border-radius: 6px; }
@media (max-width: 640px) { .cyac2-item { grid-template-columns: 1fr; } .cyac2-row { justify-content: flex-start; } }
`;
  const style = () => { if (!document.getElementById('cyac2-css')) { const s = document.createElement('style'); s.id = 'cyac2-css'; s.textContent = css; document.head.appendChild(s); } };
  let me = null;
  const loadMe = () => fetch('/api/me', { cache: 'no-store' }).then((r) => r.json()).then((d) => { me = d; return d; }).catch(() => (me = {}));
  async function call(url, body) {
    const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || L('The server did not answer.', 'Le serveur n’a pas répondu.')), { field: j.field });
    return j;
  }

  /* ---------- My account ---------- */
  async function open() {
    style(); if (!window.CYLAB) return;
    const ui = window.CYLAB.shell({ cls: 'cyac2', badge: false, title: '👤 ' + L('My account', 'Mon compte'), sub: L('Your profile and password', 'Votre profil et votre mot de passe') });
    ui.body.innerHTML = `<p class="cyac2-note">${L('Loading…', 'Chargement…')}</p>`;
    let a;
    try { a = await call('/api/account'); } catch (e) { ui.body.innerHTML = `<p class="cyac2-msg err">${esc(e.message)}</p>`; return; }
    if (a.managed !== 'self') {
      ui.body.innerHTML = `<div class="cyac2-card"><h3>${esc(a.username)}</h3><p>${L('Role', 'Rôle')}: <b>${esc(ROLE()[a.role] || a.role)}</b></p><p class="cyac2-note">${a.managed === 'local' ? L('Local mode: no accounts on this computer.', 'Mode local : pas de comptes sur cet ordinateur.') : L('This account is set on the server by the administrator (Render). Its password is changed there.', 'Ce compte est défini sur le serveur par l’administrateur (Render). Son mot de passe se change là-bas.')}</p></div>`;
      return;
    }
    ui.body.innerHTML = `<div class="cyac2-card"><h3>${esc(a.username)} <span class="cyac2-pill active">${esc(ROLE()[a.role] || a.role)}</span></h3>
<form class="cyac2-form" data-ac="profile"><label>${L('Full name', 'Nom complet')}<input name="name" maxlength="80" value="${esc(a.name)}" required></label>
<label>${L('Department', 'Département')}<select name="dept">${DEPTS().map(([v, t]) => `<option value="${v}" ${v === a.dept ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
<label>${L('Qualifications', 'Qualifications')}<input name="levels" maxlength="80" value="${esc(a.levels)}" placeholder="UT 2, PT 1"></label>
<div style="align-self:end"><button type="submit" class="cyac2-go">${L('Save', 'Enregistrer')}</button></div></form><p class="cyac2-msg" data-ac-msg="profile"></p>
<p class="cyac2-note">${L('Created', 'Créé le')} ${new Date(a.createdAt).toLocaleDateString()}${a.approvedBy ? ' · ' + L('approved by', 'approuvé par') + ' ' + esc(a.approvedBy) : ''}</p></div>
<div class="cyac2-card"><h3>🔑 ${L('Change my password', 'Changer mon mot de passe')}</h3><form class="cyac2-form" data-ac="password">
<label>${L('Current password', 'Mot de passe actuel')}<input name="current" type="password" autocomplete="current-password" required></label>
<label>${L('New password (10+ characters)', 'Nouveau mot de passe (10 caractères ou plus)')}<input name="next" type="password" autocomplete="new-password" required></label>
<label>${L('Repeat the new password', 'Répétez le nouveau mot de passe')}<input name="next2" type="password" autocomplete="new-password" required></label>
<div style="align-self:end"><button type="submit" class="cyac2-go">${L('Change', 'Changer')}</button></div></form><p class="cyac2-msg" data-ac-msg="password"></p></div>`;
    const msg = (k, text, ok) => { const m = ui.body.querySelector(`[data-ac-msg="${k}"]`); m.textContent = text; m.className = 'cyac2-msg ' + (ok ? 'ok' : 'err'); };
    ui.body.querySelector('[data-ac="profile"]').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target.elements;
      try { await call('/api/account', { name: f.name.value, dept: f.dept.value, levels: f.levels.value }); msg('profile', '✅ ' + L('Saved.', 'Enregistré.'), true); } catch (err) { msg('profile', err.message); }
    });
    ui.body.querySelector('[data-ac="password"]').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target.elements;
      if (f.next.value !== f.next2.value) { msg('password', L('The two new passwords are different.', 'Les deux nouveaux mots de passe sont différents.')); return; }
      try { await call('/api/account', { action: 'password', current: f.current.value, next: f.next.value }); e.target.reset(); msg('password', '✅ ' + L('Password changed.', 'Mot de passe changé.'), true); } catch (err) { msg('password', err.message); }
    });
  }

  /* ---------- Accounts (admins) ---------- */
  async function admin() {
    style(); if (!window.CYLAB) return;
    const ui = window.CYLAB.shell({ cls: 'cyac2', badge: false, title: '🛂 ' + L('Accounts', 'Comptes'), sub: L('Approve new accounts, roles, blocking, password resets', 'Approuver les nouveaux comptes, rôles, blocage, réinitialisation des mots de passe') });
    let temp = null, err = '';
    const draw = (data) => {
      if (!data.enabled) {
        ui.body.innerHTML = `<div class="cyac2-card cyac2-warn"><h3>${L('Creating accounts is closed', 'La création de comptes est fermée')}</h3><p>${data.database ? L('The database is set but could not be reached. Check DATABASE_URL on Render.', 'La base de données est définie mais injoignable. Vérifiez DATABASE_URL sur Render.') : L('Self-service accounts need the database so they are not lost when the server restarts. Add DATABASE_URL (the Neon connection string) in Render → Environment; the “Create an account” link then appears on the sign-in page.', 'Les comptes créés par les utilisateurs ont besoin de la base de données pour ne pas être perdus au redémarrage du serveur. Ajoutez DATABASE_URL (la chaîne de connexion Neon) dans Render → Environment ; le lien « Créer un compte » apparaît alors sur la page de connexion.')}</p></div>`;
        return;
      }
      const list = data.accounts;
      const pending = list.filter((a) => a.status === 'pending').length;
      ui.body.innerHTML = `${err ? `<p class="cyac2-msg err">${esc(err)}</p>` : ''}${temp ? `<div class="cyac2-card cyac2-warn"><h3>🔑 ${L('Temporary password for', 'Mot de passe temporaire pour')} ${esc(temp.user)}</h3><p><span class="cyac2-temp">${esc(temp.pw)}</span></p><p class="cyac2-note">${L('Shown only now. Give it to the person privately; they change it in “My account”.', 'Affiché seulement maintenant. Donnez-le à la personne en privé ; elle le change dans « Mon compte ».')}</p></div>` : ''}
<div class="cyac2-card"><h3>${L('Self-service accounts', 'Comptes créés par les utilisateurs')} · ${list.length}${pending ? ` · <span class="cyac2-pill pending">${pending} ${L('waiting', 'en attente')}</span>` : ''}</h3>
${list.length ? `<div class="cyac2-list">${list.map((a) => `<div class="cyac2-item ${a.status}"><div><b>${esc(a.name)}</b> <span class="cyac2-pill ${a.status}">${esc(STATUS()[a.status])}</span><small>${esc(a.username)}${a.dept && a.dept !== 'OTHER' ? ' · ' + esc(a.dept) : ''}${a.levels ? ' · ' + esc(a.levels) : ''} · ${new Date(a.createdAt).toLocaleDateString()}${a.approvedBy ? ' · ' + L('approved by', 'approuvé par') + ' ' + esc(a.approvedBy) : ''}</small></div>
<div class="cyac2-row"><select data-role="${esc(a.username)}" aria-label="${esc(L('Role', 'Rôle'))}">${Object.entries(ROLE()).map(([v, t]) => `<option value="${v}" ${v === a.role ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
${a.status === 'pending' ? `<button type="button" class="cyac2-go" data-act="approve" data-u="${esc(a.username)}">✅ ${L('Approve', 'Approuver')}</button>` : a.status === 'active' ? `<button type="button" data-act="block" data-u="${esc(a.username)}">⛔ ${L('Block', 'Bloquer')}</button>` : `<button type="button" data-act="unblock" data-u="${esc(a.username)}">↩ ${L('Unblock', 'Débloquer')}</button>`}
<button type="button" data-act="reset" data-u="${esc(a.username)}">🔑 ${L('Reset password', 'Réinitialiser')}</button><button type="button" data-act="delete" data-u="${esc(a.username)}">🗑 ${L('Delete', 'Supprimer')}</button></div></div>`).join('')}</div>` : `<p class="cyac2-note">${L('No one has created an account yet. Share the sign-in page: “Create an account”.', 'Personne n’a encore créé de compte. Partagez la page de connexion : « Créer un compte ».')}</p>`}</div>
<div class="cyac2-card"><h3>${L('Accounts set on the server (Render)', 'Comptes définis sur le serveur (Render)')}</h3><p>${data.serverAccounts.map(esc).join(', ')}</p><p class="cyac2-note">${L('Managed in Render → Environment → CYCLOPS_USERS.', 'Gérés dans Render → Environment → CYCLOPS_USERS.')}</p></div>
${data.store === 'memory' ? `<p class="cyac2-warn">${L('Test mode: accounts are kept in memory and lost when the server restarts.', 'Mode test : les comptes sont gardés en mémoire et perdus au redémarrage du serveur.')}</p>` : ''}`;
      ui.body.querySelectorAll('[data-role]').forEach((s) => s.addEventListener('change', () => {
        const a = list.find((x) => x.username === s.dataset.role);
        if (a && a.status !== 'pending') act('role', a.username, s.value); // for a pending account the role is used when approving
      }));
      ui.body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        const u = b.dataset.u, a = b.dataset.act;
        if (a === 'delete' && !confirm(L(`Delete the account ${u}? This cannot be undone.`, `Supprimer le compte ${u} ? C’est définitif.`))) return;
        if (a === 'reset' && !confirm(L(`Give ${u} a new temporary password? The old one stops working.`, `Donner un nouveau mot de passe temporaire à ${u} ? L’ancien ne marchera plus.`))) return;
        const role = (ui.body.querySelector(`[data-role="${CSS.escape(u)}"]`) || {}).value;
        act(a, u, role);
      }));
    };
    async function act(action, username, role) {
      err = ''; temp = null;
      try { const j = await call('/api/accounts', { action, username, role }); if (j.tempPassword) temp = { user: username, pw: j.tempPassword }; await refresh(); } catch (e) { err = e.message; await refresh(); }
    }
    async function refresh() { try { draw(await call('/api/accounts')); } catch (e) { ui.body.innerHTML = `<p class="cyac2-msg err">${esc(e.message)}</p>`; } }
    ui.body.innerHTML = `<p class="cyac2-note">${L('Loading…', 'Chargement…')}</p>`;
    refresh();
  }

  loadMe();
  if (window.CYLAB) {
    window.CYLAB.register({ icon: '👤', available: () => !!me && me.authEnabled, open, title: () => L('My account', 'Mon compte'), desc: () => L('Your name, department, qualifications and password.', 'Votre nom, département, qualifications et mot de passe.') });
    window.CYLAB.register({ icon: '🛂', available: () => !!me && me.role === 'admin' && me.authEnabled, open: admin, title: () => L('Accounts', 'Comptes'), desc: () => L('Admins: approve the accounts people create, set roles, block, reset passwords.', 'Admins : approuver les comptes créés, choisir les rôles, bloquer, réinitialiser les mots de passe.') });
  }
  // for the ☰ menu: what the signed-in person can open here
  window.CYACCOUNTS = { open, admin, can: () => ({ mine: !!me && !!me.authEnabled, admin: !!me && !!me.authEnabled && me.role === 'admin' }) };
}());
