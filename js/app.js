/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Application : routeur, connexion, coquilles par rôle
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const App = {
  actions: {},
  route: null, depth: 0, dir: 'fwd',
  prefs: JSON.parse(localStorage.getItem('gfym_prefs') || '{}'),
  state: { day: new Date(), edit: {}, secs: {}, descOpen: {}, onlyRemain: false, loading: false, loginRole: 'ouvrier', showPwd: false,
    af: { q: '', statut: 'all', periode: 'all', ouvrier: 'all', client: 'all', ville: 'all' } },
  savePrefs() { localStorage.setItem('gfym_prefs', JSON.stringify(this.prefs)); document.documentElement.dataset.text = this.prefs.text || ''; document.documentElement.dataset.theme = this.prefs.theme || 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = (this.prefs.theme || 'light') === 'dark' ? '#141518' : '#f4f5f8'; },

  /* ── Routage par hash ──────────────────────────────────────────── */
  parse(h) {
    const p = (h || '').replace(/^#\/?/, '').split('/');
    if (p[0] === 'a') return { name: 'a_' + (p[1] || 'vue'), id: p[2], admin: true };
    return { name: p[0] || 'planning', id: p[1] };
  },
  go(hash, back = false, replace = false) {
    this.dir = back ? 'back' : 'fwd';
    if (replace) { history.replaceState(null, '', hash); this.render(); }
    else if (location.hash === hash) this.render();
    else { if (!back) this.depth++; else this.depth = Math.max(0, this.depth - 1); location.hash = hash; }
  },
  back() {
    if (this.depth > 0) { this.dir = 'back'; this.depth--; this._popping = true; history.back(); }
    else this.go(Session.isAdmin() ? '#/a/vue' : '#/planning', true, true);
  },
  notFound() { return { top: `<div class="topbar"><button class="icon-btn" data-back>${ic('back')}</button><h2>Introuvable</h2></div>`, html: `<div class="empty">${ic('search')}<b>Fiche introuvable</b>Elle a peut-être été supprimée.</div>` }; },

  /* ── Rendu ─────────────────────────────────────────────────────── */
  render(keep = false) {
    const app = $('#app');
    if (!Session.user) { app.innerHTML = Login.html(); this.route = { name: 'login' }; return; }
    const r = this.parse(location.hash); const admin = Session.isAdmin();
    // Protection des espaces par rôle
    if (admin && !r.admin && !['fiche', 'cr'].includes(r.name)) { history.replaceState(null, '', '#/a/vue'); return this.render(); }
    if (!admin && r.admin) { history.replaceState(null, '', '#/planning'); return this.render(); }
    if (admin && r.name === 'fiche') { history.replaceState(null, '', '#/a/fiche/' + r.id); return this.render(); }
    this.route = r;
    const V = {
      planning: () => Ouvrier.planning(), fiche: () => Ouvrier.detail(r.id), cr: () => Ouvrier.cr(r.id), activites: () => Ouvrier.activites(), compte: () => Ouvrier.compte(),
      a_vue: () => Admin.vue(), a_planning: () => Admin.planning(), a_devis: () => Admin.devis(), a_reglages: () => Admin.reglages(r.id), a_fiches: () => Admin.fiches(), a_fiche: () => Admin.fiche(r.id), a_edit: () => Admin.edit(r.id), a_equipes: () => Admin.equipes(),
      a_equipe: () => Admin.equipe(r.id), a_clients: () => Admin.clients(), a_client: () => Admin.client(r.id), a_compte: () => Admin.compte()
    }[r.name];
    if (!V) { history.replaceState(null, '', admin ? '#/a/vue' : '#/planning'); return this.render(); }
    const sub = ['fiche', 'cr', 'a_fiche', 'a_edit', 'a_equipe', 'a_client', 'a_reglages'].includes(r.name);
    const oldView = $('.view'); const scroll = keep && oldView ? oldView.scrollTop : 0;
    const v = V();
    const nav = admin
      ? [['#/a/vue', 'grid', 'Vue globale', ['a_vue']], ['#/a/planning', 'calendar', 'Planning', ['a_planning']], ['#/a/fiches', 'list', 'Fiches', ['a_fiches', 'a_fiche', 'a_edit']], ['#/a/devis', 'flag', 'Devis', ['a_devis'], false], ['#/a/equipes', 'users', 'Équipes', ['a_equipes', 'a_equipe', 'a_reglages'], false], ['#/a/clients', 'building', 'Clients', ['a_clients', 'a_client']], ['#/a/compte', 'user', 'Compte', ['a_compte']]]
      : [['#/planning', 'van', 'Interventions', ['planning', 'fiche', 'cr']], ['#/activites', 'clock', 'Mes activités', ['activites']], ['#/compte', 'user', 'Compte', ['compte']]];
    const active = nav.findIndex(n => n[3].includes(r.name));
    const mob = admin ? nav.filter(n => n[4] !== false) : nav; const mActive = mob.findIndex(n => n[3].includes(r.name)); const mCount = mob.length + (admin ? 1 : 0);
    const pending = admin ? Store.data.interventions.filter(i => i.statut === 'realisee').length : 0;
    app.innerHTML = `<div class="shell ${admin ? 'admin' : 'ouvrier'}">
      ${admin ? `<aside class="sidebar"><div class="brand" style="margin:6px 8px 24px;flex-direction:column;align-items:flex-start;gap:8px">${BRAND.logo()}<div class="brand-sub">Pilotage · Siège</div></div>
        ${nav.map((n, i) => `<a class="side-link ${i === active ? 'on' : ''}" href="${n[0]}">${ic(n[1])}${n[2]}${n[0] === '#/a/fiches' && pending ? `<span class="badge st-realisee" style="margin-left:auto">${pending}</span>` : ''}${n[0] === '#/a/devis' || n[0] === '#/a/planning' ? '<span class="mbadge" style="margin-left:auto" data-metal-badge>New</span>' : ''}</a>`).join('')}
        <button class="side-link" data-act="admin-menu" style="margin-top:8px">${ic('menu')}Raccourcis</button><div class="side-foot">${typeof Accounts !== 'undefined' ? Accounts.chip() : ''}</div></aside>` : ''}
      <div class="main">${v.top || ''}<div class="view ${sub ? 'no-nav' : ''} ${keep ? '' : (this.dir === 'back' ? 'enter-back' : 'enter')}">${v.html}</div></div>
      ${sub ? '' : `<nav class="bottom-nav" aria-label="Navigation principale"><span class="pill"></span>${mob.map((n, i) => `<a href="${n[0]}" class="${i === mActive ? 'on' : ''}" ${i === mActive ? 'aria-current="page"' : ''}>${ic(n[1])}<span>${n[2]}</span>${n[0] === '#/a/fiches' && pending ? `<span class="nav-dot">${pending}</span>` : ''}</a>`).join('')}${admin ? `<button class="nav-menu" data-act="admin-menu" aria-label="Menu et raccourcis">${ic('menu')}<span>Menu</span></button>` : ''}</nav>`}
      ${v.fab || ''}</div>`;
    const view = $('.view'); if (keep) view.scrollTop = scroll;
    // Pilule animée de la navigation basse
    const bn = $('.bottom-nav'); if (bn && mActive >= 0) { const pill = $('.pill', bn); const n = mCount; const prev = this._pillIdx ?? mActive;
      const place = (i) => { pill.style.left = `calc(8px + (100% - 16px) / ${n} * ${i})`; pill.style.width = `calc((100% - 16px) / ${n})`; };
      pill.style.transition = 'none'; place(prev); pill.offsetWidth; pill.style.transition = ''; requestAnimationFrame(() => place(mActive)); this._pillIdx = mActive; }
    this.dir = 'fwd';
    if (r.name === 'planning') this.bindSwipe();
  },
  bindSwipe() {
    const w = $('#week'); if (!w) return; let x0 = null;
    w.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    w.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) { this.state.day = D.addDays(this.state.day, dx < 0 ? 7 : -7); this.render(true); } });
  },

  /* ── Démarrage ─────────────────────────────────────────────────── */
  async boot() {
    this.savePrefs();
    await Media.loadAll();
    if (!Store.load() || !Store.data.interventions) await Seed.install();
    Session.restore();
    Equipes.ensure(); Pick.init(); Sync.start();
    Bus.init();
    Bus.on((evt) => {
      if (!Session.user) return;
      const r = this.route?.name;
      if (evt.type === 'closure' && Session.isAdmin()) {
        this.state.freshId = evt.payload?.intervention;
        UI.toast('ok', 'Nouvelle clôture reçue', `${evt.payload?.numero} · ${evt.payload?.qui?.nom} · ${evt.payload?.ou ? fmtGps(evt.payload.ou.lat, evt.payload.ou.lng, 4) + (evt.payload.ou.adresse ? ' (' + evt.payload.ou.adresse + ')' : '') : 'sans GPS'}`, 6000);
      }
      if (!['cr', 'a_edit'].includes(r) && !this.state.edit[this.route?.id] && !UI._sheet) this.render(true);
    });
    const net = () => { $('.offline-bar')?.remove(); if (!navigator.onLine) { const b = document.createElement('div'); b.className = 'offline-bar'; b.textContent = 'Hors ligne — vos saisies sont conservées et partiront au retour du réseau'; document.body.appendChild(b); } else Sync.flush(); };
    addEventListener('online', () => { net(); UI.toast('ok', 'Connexion rétablie', 'Synchronisation en cours'); });
    addEventListener('offline', net); net();
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvt = e; });
    addEventListener('hashchange', () => { if (this._popping) { this._popping = false; this.dir = 'back'; } this.render(); });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('service-worker.js').catch(() => { });
    this.state.geoPerm = await Geo.permission();
    UI.initRipple();
    document.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('.viewer')) $('.viewer').remove(); else UI.closeSheet(); } if (e.key === 'Enter' && e.target.matches('[role="button"][data-go]')) e.target.click(); });
    this.render();
    window.FX?.init();
    $('#splash')?.classList.add('gone'); setTimeout(() => $('#splash')?.remove(), 500);
  },
  onClick(e) {
    const el = e.target.closest('[data-act],[data-go],[data-back]'); if (!el) return;
    if (el.hasAttribute('data-back')) { e.preventDefault(); return this.back(); }
    if (el.dataset.go && !el.dataset.act) { e.preventDefault(); return this.go(el.dataset.go); }
    const fn = this.actions[el.dataset.act] || Login.actions[el.dataset.act];
    if (fn) { if (el.tagName !== 'INPUT') e.preventDefault(); fn.call(this, el, e); }
  }
};

/* ════════════════ Connexion ════════════════ */
const Login = {
  html() {
    const S = App.state; const r = S.loginRole;
    return `<div class="login"><div class="login-box stagger">
      <div class="brand" style="flex-direction:column;align-items:flex-start;gap:10px">${BRAND.logo()}<div class="brand-sub"><b style="color:var(--text-2)">Terrain</b> <span class="mbadge" data-metal-badge>Pro</span> · Dépannage · Maintenance · Sanitaire · Tous corps d'état — Alsace</div></div>
      <div><h1>Bonjour 👋<br>Connectez-vous</h1><p class="lead">Choisissez votre accès puis saisissez vos identifiants.</p></div>
      <div class="role-switch" role="radiogroup" aria-label="Type d'accès">
        <button class="role ${r === 'ouvrier' ? 'on' : ''}" data-act="role" data-r="ouvrier" role="radio" aria-checked="${r === 'ouvrier'}">${ic('helmet')}<b>Ouvrier / Salarié</b><span>Planning, fiches, compte rendu, clôture</span></button>
        <button class="role ${r === 'admin' ? 'on' : ''}" data-act="role" data-r="admin" role="radio" aria-checked="${r === 'admin'}">${ic('shield')}<b>Administrateur</b><span>Direction / Siège — pilotage complet</span></button>
      </div>
      <form id="loginform" class="glass card" style="padding:20px" novalidate>
        ${S.loginErr ? `<div class="login-err" role="alert">${esc(S.loginErr)}</div>` : ''}
        <div class="field"><label class="label" for="lg-email">Email</label><input class="input" id="lg-email" type="email" inputmode="email" autocomplete="username" placeholder="${r === 'admin' ? 'admin@gfym.fr' : 'prenom.nom@gfym.fr'}" value="${esc(S.loginEmail || '')}"></div>
        <div class="field"><label class="label" for="lg-pwd">Mot de passe</label><div class="input-wrap"><input class="input" id="lg-pwd" type="${S.showPwd ? 'text' : 'password'}" autocomplete="current-password" placeholder="••••••••"><button type="button" class="icon-btn" data-act="pwd" aria-label="${S.showPwd ? 'Masquer' : 'Afficher'} le mot de passe">${ic(S.showPwd ? 'eyeoff' : 'eye')}</button></div></div>
        <button type="submit" class="btn btn-primary btn-xl btn-block" style="margin-top:6px" data-metal="chromatic" data-fx-block>${ic('lock')}SE CONNECTER</button>
      </form>
      <div class="demo-title">Comptes de démonstration</div>
      <button class="demo glass" data-act="demo" data-u="ouvrier"><span class="av" style="background:rgba(255,154,77,.16);color:#ff9a4d">FV</span><span class="meta"><b>Compte Ouvrier (Démo)</b><small>ouvrier@gfym.fr · gfym2026</small><small style="display:block">001_VELA LOPEZ Fabrice</small></span><span class="go">ENTRER →</span></button>
      <button class="demo glass" data-act="demo" data-u="admin"><span class="av" style="background:rgba(176,140,255,.16);color:#b08cff">BJ</span><span class="meta"><b>Compte Admin (Démo)</b><small>admin@gfym.fr · admin2026</small><small style="display:block">Direction / Patron</small></span><span class="go">ENTRER →</span></button>
      <p style="text-align:center;color:var(--text-3);font-size:.76em;margin-top:18px">${ic('lock').replace('<svg', '<svg width="13" height="13" style="vertical-align:-2px"')} Données stockées sur l'appareil · ${esc(Store.data?.company?.groupe || '')}</p>
    </div></div>`;
  },
  attempt(email, pwd, role) {
    const S = App.state; S.loginEmail = email;
    const u = Store.data.users.find(x => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!email || !pwd) S.loginErr = 'Saisissez votre email et votre mot de passe.';
    else if (!u || u.pwd !== pwd) S.loginErr = 'Email ou mot de passe incorrect.';
    else if (u.actif === false) S.loginErr = 'Ce compte est désactivé. Contactez la direction.';
    else if (u.role !== role) S.loginErr = u.role === 'admin' ? 'Ce compte est un compte Administrateur : choisissez l\'accès « Administrateur ».' : 'Ce compte est un compte Ouvrier : choisissez l\'accès « Ouvrier / Salarié ».';
    else S.loginErr = null;
    if (S.loginErr) { App.render(); $('#loginform')?.classList.add('shake'); if (navigator.vibrate) navigator.vibrate([40, 40, 40]); return; }
    Session.login(u); S.loginEmail = ''; S.day = new Date();
    history.replaceState(null, '', u.role === 'admin' ? '#/a/vue' : '#/planning'); App.depth = 0; App.render();
    UI.toast('ok', `Bienvenue ${u.prenom}`, u.role === 'admin' ? 'Espace Direction / Siège' : u.code);
  },
  actions: {
    role(el) { App.state.loginRole = el.dataset.r; App.state.loginErr = null; App.state.loginEmail = $('#lg-email')?.value; App.render(); },
    pwd() { const v = $('#lg-pwd').value; App.state.showPwd = !App.state.showPwd; App.state.loginEmail = $('#lg-email').value; App.render(); $('#lg-pwd').value = v; $('#lg-pwd').focus(); },
    demo(el) {
      const admin = el.dataset.u === 'admin'; App.state.loginRole = admin ? 'admin' : 'ouvrier';
      Login.attempt(admin ? 'admin@gfym.fr' : 'ouvrier@gfym.fr', admin ? 'admin2026' : 'gfym2026', App.state.loginRole);
    },
    async logout() {
      if (!await UI.confirm({ title: 'Se déconnecter ?', text: 'Vos fiches restent enregistrées sur ce téléphone.', ok: 'Déconnexion', icon: 'logout' })) return;
      Session.logout(); App.state.edit = {}; history.replaceState(null, '', '#/login'); App.render();
    }
  }
};
App.actions.logout = Login.actions.logout;
document.addEventListener('submit', (e) => { if (e.target.id !== 'loginform') return; e.preventDefault(); Login.attempt($('#lg-email').value, $('#lg-pwd').value, App.state.loginRole); });
App.actions.pdf = (el) => Pdf.make(Store.iv(el.dataset.id));
