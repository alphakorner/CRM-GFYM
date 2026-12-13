/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Détails « pro » (inspirés des kits de tableaux de bord) :
   · Palette de recherche ⌘K / Ctrl+K (pages, fiches, clients, équipe, devis)
   · Sélecteur de compte : Direction et Technicien sur le même appareil
   · Indicateurs avec tendance et mini-graphe, graphique d'activité
   ════════════════════════════════════════════════════════════════════ */
'use strict';

/* ── Comptes mémorisés sur l'appareil ────────────────────────────── */
const Accounts = {
  KEY: 'gfym_accounts',
  ROLE: { admin: ['Direction', 'shield'], ouvrier: ['Technicien', 'helmet'] },
  list() { try { return JSON.parse(localStorage.getItem(Accounts.KEY) || '[]').map(id => Store.user(id)).filter(u => u && u.actif !== false); } catch (e) { return []; } },
  remember(u) { const ids = Accounts.list().map(x => x.id).filter(id => id !== u.id); ids.unshift(u.id); localStorage.setItem(Accounts.KEY, JSON.stringify(ids.slice(0, 6))); },
  forget(id) { localStorage.setItem(Accounts.KEY, JSON.stringify(Accounts.list().map(x => x.id).filter(x => x !== id))); },
  pill(u) { const [l, i] = Accounts.ROLE[u.role] || ['Compte', 'user']; return `<span class="role-pill ${u.role}">${ic(i)}${l}</span>`; },
  home: (u) => (u.role === 'admin' ? '#/a/vue' : '#/planning'),
  switchTo(id) {
    const u = Store.user(id); if (!u || u.actif === false) return UI.toast('warn', 'Compte indisponible');
    UI.closeSheet(true); Session.login(u); App.state.edit = {}; App.state.day = new Date();
    history.replaceState(null, '', Accounts.home(u)); App.depth = 0; App.render();
    UI.toast('ok', `Compte ${Accounts.ROLE[u.role][0]}`, u.nom);
  },
  menu() {
    const me = Session.user, others = Accounts.list().filter(u => u.id !== me.id);
    const row = (u, cur) => `<button class="acc-row ${cur ? 'cur' : ''}" ${cur ? 'disabled' : `data-act="acc-switch" data-id="${u.id}"`}>${UI.av(u)}<span class="acc-t"><b>${esc(u.nom)}</b><small>${esc(u.email)}</small></span>${Accounts.pill(u)}${cur ? `<span class="acc-ok">${ic('check')}</span>` : ''}</button>`;
    UI.sheet(`<div class="acc"><h3>Comptes</h3><p class="sub">Passez d'un espace à l'autre sans ressaisir vos identifiants sur cet appareil.</p>
      <div class="acc-sec">Connecté</div>${row(me, true)}
      <div class="acc-sec">Autres comptes sur cet appareil</div>${others.map(u => row(u)).join('') || '<p class="sub acc-none">Aucun autre compte mémorisé. Ajoutez le compte Direction ou Technicien ci-dessous.</p>'}
      <div class="acc-add"><button class="btn btn-ghost" data-act="acc-add" data-r="admin">${ic('shield')}Ajouter un compte Direction</button><button class="btn btn-ghost" data-act="acc-add" data-r="ouvrier">${ic('helmet')}Ajouter un compte Technicien</button></div>
      <div class="menu-list"><button class="menu-item" data-act="theme-toggle">${ic('eye')}<span>Thème ${(App.prefs.theme || 'light') === 'light' ? 'sombre' : 'clair'}</span></button>
        <button class="menu-item" data-act="cmd-open">${ic('search')}<span>Rechercher partout</span><kbd>${Cmd.mod()} K</kbd></button>
        <button class="menu-item danger" data-act="acc-logout">${ic('logout')}<span>Se déconnecter</span></button></div></div>`);
  },
  /* Carte compte pour la barre latérale et les en-têtes */
  chip(u = Session.user) { return `<button class="acc-chip" data-act="acc-menu" aria-label="Changer de compte">${UI.av(u, 'av-s')}<span class="acc-t"><b>${esc(u.nom)}</b><small>${Accounts.ROLE[u.role]?.[0] || ''}</small></span>${ic('down')}</button>`; },
  btn(u = Session.user) { return `<button class="icon-btn acc-btn" data-act="acc-menu" aria-label="Compte : ${esc(u.nom)}">${UI.av(u, 'av-s')}</button>`; }
};
/* Toute connexion réussie mémorise le compte */
(() => {
  const orig = Session.login.bind(Session); Session.login = (u) => { orig(u); try { Accounts.remember(u); } catch (e) { /* stockage plein */ } };
  /* Se déconnecter retire le compte de l'appareil (sauf « Ajouter un compte » qui le garde) */
  const out = Session.logout.bind(Session); Session.logout = (keep) => { const u = Session.user; out(); if (u && keep !== true) Accounts.forget(u.id); };
})();

/* ── Palette de commande ⌘K ──────────────────────────────────────── */
const Cmd = {
  sel: 0, items: [],
  mod: () => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'),
  norm: (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(),
  pages() {
    const admin = Session.user?.role === 'admin';
    return admin ? [['#/a/vue', 'grid', 'Vue globale'], ['#/a/planning', 'calendar', 'Planning'], ['#/a/fiches', 'list', 'Fiches d\'intervention'], ['#/a/devis', 'flag', 'Devis en cours'], ['#/a/equipes', 'users', 'Équipes'], ['#/a/clients', 'building', 'Clients'], ['#/a/compte', 'user', 'Mon compte'], ['#/a/edit/new', 'plus', 'Nouvelle intervention']]
      : [['#/planning', 'calendar', 'Mon planning'], ['#/activites', 'list', 'Mes activités'], ['#/compte', 'user', 'Mon compte']];
  },
  build(q) {
    const n = Cmd.norm(q), hit = (...f) => !n || f.some(x => Cmd.norm(x).includes(n)); const admin = Session.user?.role === 'admin'; const out = [];
    const pg = Cmd.pages().filter(p => hit(p[2])).map(p => ({ g: 'Pages', go: p[0], icon: p[1], t: p[2], s: '' }));
    const ivs = (admin ? Store.data.interventions : Store.data.interventions.filter(i => i.equipe.includes(Session.user.id)))
      .filter(i => { const { c, st } = Fiche.ctx(i); return hit(i.numero, c?.nom, st?.ville, st?.adresse, i.categorie, i.description); })
      .sort((a, b) => new Date(b.planifie) - new Date(a.planifie)).slice(0, n ? 8 : 4)
      .map(i => { const { c, st } = Fiche.ctx(i); return { g: 'Interventions', go: (admin ? '#/a/fiche/' : '#/fiche/') + i.id, icon: 'doc', t: `${i.numero} · ${c?.nom || ''}`, s: `${D.frhm(new Date(i.planifie))} · ${st?.ville || ''}`, b: i.statut }; });
    out.push(...pg, ...ivs);
    if (admin) {
      out.push(...Store.data.clients.filter(c => hit(c.nom, c.code, c.siret, c.email, ...(c.sites || []).map(s => s.ville))).slice(0, 6).map(c => ({ g: 'Clients', go: '#/a/client/' + c.id, icon: 'building', t: c.nom, s: [c.code, c.type, c.sites?.[0]?.ville].filter(Boolean).join(' · ') })));
      out.push(...Store.data.users.filter(u => hit(u.nom, u.email, u.metier, u.code)).slice(0, 5).map(u => ({ g: 'Équipe', go: u.role === 'ouvrier' ? '#/a/reglages/' + u.id : '#/a/compte', icon: u.role === 'admin' ? 'shield' : 'helmet', t: u.nom, s: `${Accounts.ROLE[u.role]?.[0]} · ${u.metier || u.email}` })));
      if (typeof Devis !== 'undefined') out.push(...Devis.actifs().filter(i => hit(i.numero, Fiche.ctx(i).c?.nom, 'devis')).slice(0, 4).map(i => ({ g: 'Devis', act: 'devis-open', id: i.id, icon: 'flag', t: `Devis · ${Fiche.ctx(i).c?.nom || ''}`, s: i.numero })));
      if (hit('nouveau client', 'créer client')) out.push({ g: 'Actions', act: 'cmd-new-client', icon: 'plus', t: 'Nouveau client', s: 'Fiche complète avec SIRET' });
      if (hit('nouvel employé', 'nouveau salarié', 'technicien')) out.push({ g: 'Actions', act: 'cmd-new-staff', icon: 'plus', t: 'Nouvel employé', s: 'Dossier salarié complet' });
    }
    if (hit('changer de compte', 'compte', 'direction', 'technicien')) out.push({ g: 'Actions', act: 'acc-menu', icon: 'users', t: 'Changer de compte', s: 'Direction ⇄ Technicien' });
    if (hit('theme', 'sombre', 'clair')) out.push({ g: 'Actions', act: 'theme-toggle', icon: 'eye', t: 'Basculer le thème clair / sombre', s: '' });
    return out;
  },
  open() {
    UI.sheet(`<div class="cmd"><div class="cmd-in">${ic('search')}<input id="cmd-q" class="input" placeholder="Rechercher une fiche, un client, un technicien…" autocomplete="off" autofocus><kbd>Esc</kbd></div><div class="cmd-list" id="cmd-list" role="listbox"></div>
      <div class="cmd-foot"><span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span><span><kbd>↵</kbd> ouvrir</span><span><kbd>${Cmd.mod()}</kbd><kbd>K</kbd> ouvrir / fermer</span></div></div>`);
    UI._sheet.sh.classList.add('sheet-cmd'); Cmd.sel = 0; Cmd.draw('');
    const q = UI._sheet.sh.querySelector('#cmd-q'); q.addEventListener('input', () => { Cmd.sel = 0; Cmd.draw(q.value); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); Cmd.sel = (Cmd.sel + (e.key === 'ArrowDown' ? 1 : -1) + Cmd.items.length) % Math.max(1, Cmd.items.length); Cmd.mark(); }
      if (e.key === 'Enter') { e.preventDefault(); Cmd.run(Cmd.sel); }
    });
    setTimeout(() => q.focus(), 60);
  },
  draw(q) {
    const box = UI._sheet?.sh.querySelector('#cmd-list'); if (!box) return; Cmd.items = Cmd.build(q); let g = '', html = '';
    Cmd.items.forEach((it, i) => { if (it.g !== g) { g = it.g; html += `<div class="cmd-g">${esc(g)}</div>`; } html += `<button class="cmd-it" role="option" data-act="cmd-run" data-i="${i}"><span class="cmd-ic">${ic(it.icon)}</span><span class="cmd-t"><b>${esc(it.t)}</b>${it.s ? `<small>${esc(it.s)}</small>` : ''}</span>${it.b ? badge(it.b) : ''}${ic('right')}</button>`; });
    box.innerHTML = html || `<div class="cmd-empty">${ic('search')}<b>Aucun résultat</b><span>Essayez un numéro de fiche, une ville ou un nom.</span></div>`; Cmd.mark();
  },
  mark() { const b = UI._sheet?.sh.querySelectorAll('.cmd-it'); b?.forEach((x, i) => { x.classList.toggle('on', i === Cmd.sel); x.setAttribute('aria-selected', i === Cmd.sel); if (i === Cmd.sel) x.scrollIntoView({ block: 'nearest' }); }); },
  run(i) {
    const it = Cmd.items[i]; if (!it) return; UI.closeSheet(true);
    if (it.go) return App.go(it.go);
    const fn = App.actions[it.act]; fn && fn.call(App, { dataset: { id: it.id || '' } }, new Event('click'));
  }
};
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && Session.user) { e.preventDefault(); if (UI._sheet?.sh.classList.contains('sheet-cmd')) UI.closeSheet(); else Cmd.open(); }
});

/* ── Indicateurs : tendance + mini-graphe ────────────────────────── */
const Stats = {
  days(n, end = new Date()) { const a = []; for (let i = n - 1; i >= 0; i--) a.push(D.addDays(new Date(end.getFullYear(), end.getMonth(), end.getDate()), -i)); return a; },
  series(preset, days) {
    const all = Admin.ivs(); const on = (x, d) => x && D.same(new Date(x), d);
    const f = { all: (i, d) => on(i.planifie, d), en_cours: (i, d) => on(i.debut || (i.statut === 'en_cours' ? i.planifie : null), d), today_closed: (i, d) => on(i.cloture?.at, d), realisee: (i, d) => i.statut === 'realisee' && on(i.cloture?.at || i.planifie, d) }[preset] || ((i, d) => on(i.planifie, d));
    return days.map(d => all.filter(i => f(i, d)).length);
  },
  trend(preset) {
    const cur = Stats.series(preset, Stats.days(7)).reduce((a, b) => a + b, 0), prev = Stats.series(preset, Stats.days(7, D.addDays(new Date(), -7))).reduce((a, b) => a + b, 0);
    if (!prev && !cur) return { p: 0, t: 'stable' }; if (!prev) return { p: 100, t: 'up' };
    const p = Math.round((cur - prev) / prev * 100); return { p, t: p > 0 ? 'up' : p < 0 ? 'down' : 'stable' };
  },
  spark(vals, color) {
    const w = 120, h = 36, max = Math.max(1, ...vals), st = w / (vals.length - 1 || 1); const pts = vals.map((v, i) => [i * st, h - 4 - (v / max) * (h - 8)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' '); const gid = 'sg' + Math.random().toString(36).slice(2, 7);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="3" fill="${color}"/></svg>`;
  },
  /* Graphique d'activité : planifiées vs clôturées */
  activity() {
    const n = App.state.actRange || 14, days = Stats.days(n), a = Stats.series('all', days), b = Stats.series('today_closed', days);
    const W = innerWidth > 900 ? 1100 : 640, H = 200, P = { l: 30, r: 10, t: 12, b: 26 }, max = Math.max(2, ...a, ...b), iw = W - P.l - P.r, ih = H - P.t - P.b, st = iw / (n - 1);
    const X = (i) => P.l + i * st, Y = (v) => P.t + ih - (v / max) * ih;
    const path = (s) => s.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    const area = (s) => `${path(s)} L${X(n - 1)} ${P.t + ih} L${P.l} ${P.t + ih}Z`;
    const ticks = [0, Math.ceil(max / 2), max];
    const every = n > 14 ? 5 : n > 7 ? 2 : 1;
    const sa = a.reduce((x, y) => x + y, 0), sb = b.reduce((x, y) => x + y, 0);
    return `<div class="panel glass actv"><div class="panel-h"><div><h3>Activité</h3><span class="sub">${sa} planifiée(s) · ${sb} clôturée(s) · taux de clôture ${sa ? Math.round(sb / sa * 100) : 0} %</span></div>
        <div class="seg act-seg">${[7, 14, 30].map(k => `<button class="${k === n ? 'on' : ''}" data-act="act-range" data-n="${k}">${k} j</button>`).join('')}</div></div>
      <div class="act-legend"><span><i style="background:var(--plan)"></i>Planifiées</span><span><i style="background:var(--done)"></i>Clôturées</span></div>
      <svg class="act-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Interventions planifiées et clôturées sur ${n} jours">
        <defs><linearGradient id="actA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--plan)" stop-opacity=".22"/><stop offset="1" stop-color="var(--plan)" stop-opacity="0"/></linearGradient><linearGradient id="actB" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--done)" stop-opacity=".25"/><stop offset="1" stop-color="var(--done)" stop-opacity="0"/></linearGradient></defs>
        ${ticks.map(t => `<line class="gl" x1="${P.l}" x2="${W - P.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="ax" x="${P.l - 8}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
        <path d="${area(a)}" fill="url(#actA)"/><path d="${area(b)}" fill="url(#actB)"/>
        <path class="ln" d="${path(a)}" stroke="var(--plan)"/><path class="ln" d="${path(b)}" stroke="var(--done)"/>
        ${days.map((d, i) => `<g class="col"><rect x="${X(i) - st / 2}" y="${P.t}" width="${st}" height="${ih}" fill="transparent"/><line class="gd" x1="${X(i)}" x2="${X(i)}" y1="${P.t}" y2="${P.t + ih}"/>
          <circle cx="${X(i)}" cy="${Y(a[i])}" r="4" fill="var(--plan)"/><circle cx="${X(i)}" cy="${Y(b[i])}" r="4" fill="var(--done)"/>
          <g class="tip" transform="translate(${Math.min(Math.max(X(i) - 62, 4), W - 128)},${P.t})"><rect width="124" height="54" rx="10"/><text x="10" y="18" class="tt">${D.fr(d).slice(0, 5)} · ${JOURS_C[d.getDay()]}</text><text x="10" y="34" class="tv" fill="var(--plan)">● ${a[i]} planifiée(s)</text><text x="10" y="48" class="tv" fill="var(--done)">● ${b[i]} clôturée(s)</text></g>
          ${(i % every === 0 && n - 1 - i >= every / 2 + 0.5) || i === n - 1 ? `<text class="ax" x="${X(i)}" y="${H - 6}" text-anchor="middle">${d.getDate()}/${d.getMonth() + 1}</text>` : ''}</g>`).join('')}
      </svg></div>`;
  }
};

/* Indicateur enrichi (remplace la version simple) */
Admin.kpi = function (label, val, sub, icon, color, preset) {
  const s = Stats.series(preset, Stats.days(7)), t = Stats.trend(preset), arrow = t.t === 'up' ? '↑' : t.t === 'down' ? '↓' : '→';
  const good = preset === 'realisee' || preset === 'en_cours' ? t.t !== 'up' : t.t !== 'down';
  return `<button class="kpi glass" style="--c:${color}" data-act="af-preset" data-p="${preset}" ${preset === 'en_cours' ? 'data-beam="md" data-fx-block' : ''}>
    <small>${ic(icon)}${label}</small><div class="kpi-row"><b data-metal-text>${val}</b><span class="trend ${t.t === 'stable' ? 'flat' : good ? 'good' : 'bad'}" title="7 derniers jours vs 7 jours précédents">${arrow} ${Math.abs(t.p)} %</span></div>
    ${Stats.spark(s, color)}<span>${sub}</span></button>`;
};
/* Graphique d'activité inséré sous les indicateurs de la vue globale */
(() => { const orig = Admin.vue; Admin.vue = function () { const v = orig.call(this); v.html = v.html.replace('<div class="grid-main">', Stats.activity() + '<div class="grid-main">'); return v; }; })();
/* En-tête admin : recherche ⌘K + compte */
(() => { const orig = Admin.top; Admin.top = function (title, extra = '') { return orig.call(this, title, extra).replace('<button class="icon-btn" data-act="admin-menu"', `<button class="cmd-btn" data-act="cmd-open" aria-label="Rechercher">${ic('search')}<span>Rechercher…</span><kbd>${Cmd.mod()} K</kbd></button>${Accounts.btn()}<button class="icon-btn" data-act="admin-menu"`); }; })();

Object.assign(App.actions, {
  'acc-menu'() { Accounts.menu(); },
  'acc-switch'(el) { Accounts.switchTo(el.dataset.id); },
  'acc-add'(el) { UI.closeSheet(true); App.state.loginRole = el.dataset.r; App.state.loginErr = null; App.state.loginEmail = ''; Session.logout(true); history.replaceState(null, '', '#/login'); App.render(); UI.toast('ok', `Connexion ${el.dataset.r === 'admin' ? 'Direction' : 'Technicien'}`, 'Le compte actuel reste mémorisé sur cet appareil'); },
  'acc-logout'() { UI.closeSheet(true); App.actions.logout(); },
  'cmd-open'() { Cmd.open(); },
  'cmd-run'(el) { Cmd.run(+el.dataset.i); },
  'cmd-new-client'() { CRM.clientForm('new'); },
  'cmd-new-staff'() { Equipes.staffForm('new'); },
  'act-range'(el) { App.state.actRange = +el.dataset.n; App.render(true); }
});
