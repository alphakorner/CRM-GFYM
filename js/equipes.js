/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Équipes personnalisables, métiers et réglages par
   employé (enregistrement immédiat, diffusé en direct à tous les écrans)
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const METIERS = [
  { id: 'electricite', label: 'Électricité', color: '#0c9ce4', img: 'img/metier-electricite.svg' },
  { id: 'eau', label: 'Eau – Sanitaire', color: '#e80c84', img: 'img/metier-eau-sanitaire.svg' },
  { id: 'embellissement', label: 'Embellissement', color: '#fce40c', img: 'img/metier-embellissement.svg' },
  { id: 'tce', label: 'TCE', color: '#9ccc3c', img: 'img/metier-tce.svg' }
];
const NIVEAUX = ['Apprenti', 'Technicien', 'Chef d\'équipe'];
const PALETTE = ['#ff9a4d', '#5ea2ff', '#2fd480', '#b08cff', '#0c9ce4', '#e80c84', '#fce40c', '#9ccc3c'];
const RG_PERMS = [
  ['horsPlanning', 'Déclarer une intervention hors planning', 'Peut créer une fiche sur le terrain sans passer par la direction.'],
  ['voirTel', 'Voir les téléphones des contacts', 'Affiche et permet d\'appeler les contacts du site.'],
  ['photosObl', 'Photo après intervention obligatoire', 'Bloque la clôture tant qu\'aucune photo n\'est prise.'],
  ['sigObl', 'Signature du client obligatoire', 'Bloque la clôture sans signature client.'],
  ['notif', 'Recevoir les notifications', 'Nouvelle fiche, replanification, rappel de rendez-vous.']
];
const JOURS_ORDRE = [1, 2, 3, 4, 5, 6, 0];

const Equipes = {
  metier(id) { return METIERS.find(m => m.id === id); },
  labels(u) { return (u.metiers || []).map(id => Equipes.metier(id)?.label).filter(Boolean); },
  guess(t) {
    const s = String(t || ''), r = [];
    if (/électri/i.test(s)) r.push('electricite'); if (/plomb|sanit|chauff/i.test(s)) r.push('eau');
    if (/carrel|peint|rénov|embell/i.test(s)) r.push('embellissement'); if (/serrur|menuis|multi|tce|ma[çc]on/i.test(s)) r.push('tce');
    return r.length ? r : ['tce'];
  },
  defaults() {
    const horaires = {}; for (let d = 0; d < 7; d++) horaires[d] = { on: d >= 1 && d <= 5, from: 8 * 60, to: 17 * 60 };
    return { horaires, horsPlanning: true, voirTel: true, photosObl: true, sigObl: true, notif: true };
  },
  /* Met à niveau les données déjà enregistrées sur l'appareil */
  ensure() {
    const d = Store.data; if (!d) return; let ch = false;
    d.users.filter(u => u.role === 'ouvrier').forEach(u => {
      if (!u.metiers) { u.metiers = Equipes.guess(u.metier); ch = true; }
      if (!u.reglages) { u.reglages = Equipes.defaults(); ch = true; }
      if (u.actif === undefined) { u.actif = true; ch = true; }
      if (!u.niveau) { u.niveau = 'Technicien'; ch = true; }
    });
    if (!d.teams) {
      d.teams = METIERS.map(m => ({ id: 't_' + m.id, nom: 'Équipe ' + m.label, metier: m.id, color: m.color, chef: null, members: d.users.filter(u => u.role === 'ouvrier' && u.metiers[0] === m.id).map(u => u.id) })).filter(t => t.members.length);
      d.teams.forEach(t => { t.chef = t.members[0]; }); ch = true;
    }
    if (ch) { try { localStorage.setItem(DB_KEY, JSON.stringify(d)); } catch (e) { /* quota */ } }
  },
  teamOf(u) { return (Store.data.teams || []).find(t => t.members.includes(u.id)); },
  commit(u, msg) {
    u.metier = Equipes.labels(u).join(' · ') || u.metier;
    Sync.push('user', { id: u.id, nom: u.nom, actif: u.actif, metiers: u.metiers, reglages: u.reglages, color: u.color, niveau: u.niveau });
    UI.toast('ok', msg || 'Enregistré', 'Diffusé en direct à tous les écrans'); App.render(true);
  },
  metierChip(m) { return `<span class="mt-dot" style="background:${m.color}"></span>${esc(m.label)}`; },

  /* ── Écran Équipes ──────────────────────────────────────────────── */
  screen() {
    const now = new Date(), teams = Store.data.teams || [];
    const todayOf = (ids) => Store.data.interventions.filter(i => D.same(new Date(i.planifie), now) && i.equipe.some(e => ids.includes(e))).length;
    return {
      top: Admin.top('Équipes & réglages'),
      html: `<div class="view-inner wide"><div class="page-h"><div><h1 data-metal-text>Équipes</h1><p>${teams.length} équipe(s) · ${Store.ouvriers().length} techniciens · tout se règle ici et se synchronise en direct</p></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="team-edit" data-id="new">${ic('plus')}Équipe</button><button class="btn btn-primary btn-sm" data-act="staff-edit" data-id="new">${ic('plus')}Employé</button></div></div>
        <div class="team-grid stagger">${teams.map(t => { const m = Equipes.metier(t.metier), mem = t.members.map(x => Store.user(x)).filter(Boolean);
          return `<div class="eq-card glass" style="--c:${t.color}"><header>${m ? `<img src="${m.img}" alt="" width="46" height="46">` : ''}<div style="flex:1;min-width:0"><b>${esc(t.nom)}</b><span class="sub">${m ? esc(m.label) : 'Polyvalente'} · ${mem.length} membre(s) · ${todayOf(t.members)} RDV aujourd'hui</span></div>
            <button class="icon-btn" data-act="team-edit" data-id="${t.id}" aria-label="Modifier l'équipe">${ic('pencil')}</button></header>
            <div class="eq-mem">${mem.map(u => `<button class="chip" data-go="#/a/reglages/${u.id}">${UI.av(u, 'av-s')}${esc(u.nom.split(' ')[0])}${t.chef === u.id ? '<i class="mt-chef">chef</i>' : ''}</button>`).join('') || '<span class="sub">Aucun membre</span>'}</div></div>`; }).join('')}</div>
        <div class="section-t">Techniciens</div>
        <div class="team-grid stagger">${Store.ouvriers().map(u => {
          const mine = Admin.ivs().filter(i => i.equipe.includes(u.id)), today = mine.filter(i => D.same(new Date(i.planifie), now)), run = mine.find(i => i.statut === 'en_cours'), t = Equipes.teamOf(u);
          return `<div class="tcard glass ${u.actif === false ? 'off' : ''}"><button class="top" data-go="#/a/equipe/${u.id}" style="width:100%;text-align:left">${UI.av(u)}<div style="flex:1;min-width:0"><b style="font-size:1.08em">${esc(u.nom)}</b><div class="num" style="color:var(--text-3);font-size:.82em">${esc(u.code)}</div>
              <div class="mt-row">${(u.metiers || []).map(id => Equipes.metier(id)).filter(Boolean).map(m => `<span class="mt" style="--c:${m.color}">${Equipes.metierChip(m)}</span>`).join('')}</div></div>
              ${u.actif === false ? '<span class="badge st-cloturee">Désactivé</span>' : run ? '<span class="badge st-en_cours">Sur site</span>' : '<span class="badge st-planifiee">Disponible</span>'}</button>
            <div class="mini-stats"><div><b>${today.length}</b><small>Aujourd'hui</small></div><div><b>${today.filter(isClosed).length}</b><small>Clôturées</small></div><div><b>${mine.filter(i => i.cloture).length}</b><small>Total clôt.</small></div></div>
            <div class="tc-act"><span class="sub">${esc(t?.nom || 'Sans équipe')} · ${esc(u.niveau || 'Technicien')}</span><button class="btn btn-ghost btn-sm" data-go="#/a/reglages/${u.id}">${ic('pencil')}Réglages</button></div></div>`; }).join('')}</div></div>`
    };
  },

  /* ── Page réglages d'un employé ─────────────────────────────────── */
  reglages(id) {
    const u = Store.user(id); if (!u || u.role !== 'ouvrier') return App.notFound(); const r = u.reglages, f = PL.fld;
    const sw = (k, on, locked) => `<button class="switch ${on ? 'on' : ''}" data-act="rg-toggle" data-u="${u.id}" data-k="${k}" ${locked ? 'disabled' : ''} aria-label="Activer / désactiver" role="switch" aria-checked="${on}"></button>`;
    const team = Equipes.teamOf(u);
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>Réglages · ${esc(u.prenom)}</h2><span class="live-tag">Synchro live</span></div>`,
      html: `<div class="view-inner wide rg"><div class="two-col"><div>
        <div class="profile glass">${UI.av(u)}<div style="flex:1;min-width:0"><h3>${esc(u.nom)}</h3><code>${esc(u.code)}</code><div class="sub">${esc(u.metier || '')}${u.vehicule ? ' · ' + esc(u.vehicule) : ''}</div></div></div>

        <div class="section-t">Accès</div>
        <div class="glass card rg-list"><div class="srow"><span class="st"><b>Compte actif</b><span>${u.actif === false ? 'Désactivé : ne peut plus se connecter.' : 'Peut se connecter et recevoir des fiches.'}</span></span>${sw('actif', u.actif !== false)}</div>
          <div class="srow"><span class="st"><b>Mot de passe</b><span>Définir un nouveau mot de passe</span></span><button class="btn btn-ghost btn-sm" data-act="rg-pwd" data-u="${u.id}">${ic('lock')}Modifier</button></div></div>

        <div class="section-t">Identité</div>
        <div class="glass card"><div class="edit-grid">
          ${f('Prénom', `<input class="input" id="rg-prenom" value="${esc(u.prenom)}">`)}${f('Nom', `<input class="input" id="rg-nom" value="${esc(u.nom.replace(u.prenom, '').trim())}">`)}
          ${f('Téléphone', `<input class="input" id="rg-tel" type="tel" value="${esc(u.tel || '')}">`)}${f('Email (identifiant)', `<input class="input" id="rg-mail" type="email" value="${esc(u.email)}">`)}
          ${f('Véhicule', `<input class="input" id="rg-veh" value="${esc(u.vehicule || '')}" placeholder="Ex : Renault Trafic · AB-123-CD">`, 'full')}</div>
          <div class="grid-2"><button class="btn btn-ghost" data-act="staff-dossier" data-u="${u.id}">${ic('folder')}Dossier complet</button><button class="btn btn-primary" data-act="rg-save" data-u="${u.id}">${ic('check')}Enregistrer</button></div>
          ${Equipes.dossierCard(u)}</div>

        <div class="section-t">Horaires de travail</div>
        <div class="glass card rg-list">${JOURS_ORDRE.map(d => { const h = r.horaires[d];
          return `<div class="srow rg-h"><span class="st"><b>${JOURS[d][0].toUpperCase() + JOURS[d].slice(1)}</b></span>${h.on ? `<input class="input rg-t" type="time" value="${pad(Math.floor(h.from / 60))}:${pad(h.from % 60)}" data-rg-time="from" data-u="${u.id}" data-d="${d}" aria-label="Début"><span class="sub">→</span><input class="input rg-t" type="time" value="${pad(Math.floor(h.to / 60))}:${pad(h.to % 60)}" data-rg-time="to" data-u="${u.id}" data-d="${d}" aria-label="Fin">` : '<span class="sub" style="flex:1">Repos</span>'}${sw('h.' + d, h.on)}</div>`; }).join('')}
          <p class="sub" style="padding:6px 4px 0">Les heures hors horaires apparaissent grisées dans le planning.</p></div>
        </div><div>
        <div class="section-t" style="margin-top:0">Métiers</div>
        <div class="glass card"><div class="rg-metiers">${METIERS.map(m => `<button class="rg-m ${(u.metiers || []).includes(m.id) ? 'on' : ''}" style="--c:${m.color}" data-act="rg-metier" data-u="${u.id}" data-m="${m.id}" aria-pressed="${(u.metiers || []).includes(m.id)}"><img src="${m.img}" alt="" width="40" height="40"><span>${m.label}</span></button>`).join('')}</div>
          <div class="edit-grid" style="margin-top:14px">${f('Niveau', `<select class="select" data-rg-sel="niveau" data-u="${u.id}">${NIVEAUX.map(n => `<option ${n === u.niveau ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
          ${f('Équipe', `<select class="select" data-rg-sel="team" data-u="${u.id}"><option value="">Sans équipe</option>${(Store.data.teams || []).map(t => `<option value="${t.id}" ${team?.id === t.id ? 'selected' : ''}>${esc(t.nom)}</option>`).join('')}</select>`)}</div></div>

        <div class="section-t">Couleur dans l'agenda</div>
        <div class="glass card"><div class="colors">${PALETTE.map(k => `<button class="sw ${k.toLowerCase() === (u.color || '').toLowerCase() ? 'on' : ''}" style="background:${k}" data-act="rg-color" data-u="${u.id}" data-v="${k}" aria-label="Couleur ${k}"></button>`).join('')}</div></div>

        <div class="section-t">Autorisations</div>
        <div class="glass card rg-list">${RG_PERMS.map(([k, t, d]) => `<div class="srow"><span class="st"><b>${t}</b><span>${d}</span></span>${sw('r.' + k, r[k] !== false)}</div>`).join('')}
          <div class="srow"><span class="st"><b>Position GPS à la clôture</b><span>Toujours obligatoire : lieu, heure et auteur sont tracés.</span></span>${sw('r.gps', true, true)}</div></div>

        <button class="btn btn-danger btn-block" style="margin-top:16px" data-act="staff-del" data-u="${u.id}">${ic('trash')}Supprimer cet employé</button>
        </div></div></div>`
    };
  },

  /* Résumé du dossier salarié (contrat, habilitations, urgence) avec alertes d'échéance */
  dossierCard(u) {
    const d = u.dossier; if (!d) return `<button class="wz-empty" data-act="staff-dossier" data-u="${u.id}">${ic('folder')}<span><b>Compléter le dossier salarié</b><small>Contrat, habilitations, visite médicale, contact d'urgence…</small></span>${ic('right')}</button>`;
    const soon = (x) => x && (new Date(x) - new Date()) / 864e5 < 60, past = (x) => x && new Date(x) < new Date();
    const tag = (x, l) => !x ? '' : `<span class="badge ${past(x) ? 'st-urgent' : soon(x) ? 'st-en_cours' : 'st-realisee'}">${l} · ${D.fr(new Date(x))}</span>`;
    return `<div class="dz-card"><div class="dz-row"><span class="sub">Matricule</span><b class="num">${esc(d.matricule || '—')}</b></div><div class="dz-row"><span class="sub">Contrat</span><b>${esc(d.contrat || '—')} · ${esc(d.qualif || '')}</b></div>
      <div class="dz-row"><span class="sub">Poste</span><b>${esc(d.poste || '—')}</b></div>${d.habil?.length ? `<div class="dz-row"><span class="sub">Habilitations</span><span class="dz-tags">${d.habil.map(h => `<i>${esc(h)}</i>`).join('')}</span></div>` : ''}
      ${d.urgNom ? `<div class="dz-row"><span class="sub">Urgence</span><b>${esc(d.urgNom)} · <a href="tel:${esc(d.urgTel)}">${esc(d.urgTel)}</a></b></div>` : ''}
      <div class="dz-alerts">${tag(d.fin, 'Fin de contrat')}${tag(d.habilFin, 'Habilitations')}${tag(d.visiteNext, 'Visite médicale')}</div></div>`;
  },

  /* ── Formulaires ────────────────────────────────────────────────── */
  teamForm(id) {
    const isNew = id === 'new', t = isNew ? { nom: '', metier: 'electricite', color: METIERS[0].color, chef: null, members: [] } : Store.data.teams.find(x => x.id === id), f = PL.fld;
    UI.sheet(`<h3>${isNew ? 'Nouvelle équipe' : 'Modifier l\'équipe'}</h3><p class="sub">Regroupez les techniciens par métier ou par chantier.</p>
      ${f('Nom de l\'équipe', `<input class="input" id="tm-nom" value="${esc(t.nom)}" placeholder="Ex : Équipe Strasbourg Nord" autofocus>`)}
      ${f('Métier principal', `<select class="select" id="tm-met">${METIERS.map(m => `<option value="${m.id}" ${m.id === t.metier ? 'selected' : ''}>${m.label}</option>`).join('')}<option value="" ${t.metier === '' ? 'selected' : ''}>Polyvalente</option></select>`)}
      ${f('Couleur', `<div class="colors">${[...METIERS.map(m => m.color), '#ff9a4d', '#b08cff'].map(k => `<button type="button" class="sw ${k === t.color ? 'on' : ''}" style="background:${k}" data-act="sw-pick" data-v="${k}" aria-label="${k}"></button>`).join('')}</div>`)}
      ${f('Membres', `<div class="checks" id="tm-mem">${Store.ouvriers().map(u => `<label class="check"><input type="checkbox" value="${u.id}" ${t.members.includes(u.id) ? 'checked' : ''}><span><i class="dotc" style="background:${u.color}"></i>${esc(u.nom)} · ${esc(u.metier || '')}</span></label>`).join('')}</div>`)}
      <div class="grid-2"><button class="btn btn-ghost" data-act="close-sheet">Annuler</button><button class="btn btn-primary" data-act="team-save" data-id="${isNew ? 'new' : t.id}">${ic('check')}Enregistrer</button></div>
      ${isNew ? '' : `<button class="btn btn-danger btn-block btn-sm" style="margin-top:12px" data-act="team-del" data-id="${t.id}">${ic('trash')}Supprimer l'équipe</button>`}`);
  },
  staffForm() {
    const f = PL.fld;
    UI.sheet(`<h3>Nouvel employé</h3><p class="sub">Un compte ouvrier est créé. Les réglages fins se font ensuite sur sa fiche.</p>
      <div class="grid-2">${f('Prénom', '<input class="input" id="sf-prenom" autofocus>')}${f('Nom', '<input class="input" id="sf-nom">')}</div>
      ${f('Email (identifiant)', '<input class="input" id="sf-mail" type="email" placeholder="prenom.nom@gfym.fr">')}
      <div class="grid-2">${f('Téléphone', '<input class="input" id="sf-tel" type="tel">')}${f('Mot de passe provisoire', '<input class="input" id="sf-pwd" value="gfym2026">')}</div>
      ${f('Métier', `<select class="select" id="sf-met">${METIERS.map(m => `<option value="${m.id}">${m.label}</option>`).join('')}</select>`)}
      ${f('Équipe', `<select class="select" id="sf-team"><option value="">Sans équipe</option>${(Store.data.teams || []).map(t => `<option value="${t.id}">${esc(t.nom)}</option>`).join('')}</select>`)}
      <div class="grid-2"><button class="btn btn-ghost" data-act="close-sheet">Annuler</button><button class="btn btn-primary" data-act="staff-save">${ic('check')}Créer le compte</button></div>`);
  }
};
Admin.equipes = () => Equipes.screen();
Admin.reglages = (id) => Equipes.reglages(id);

Object.assign(App.actions, {
  'team-edit'(el) { Equipes.teamForm(el.dataset.id); },
  'staff-edit'(el) { Equipes.staffForm(el.dataset.id); },
  'team-save'(el) {
    const v = PL.val, nom = v('tm-nom').trim(); if (!nom) return UI.toast('warn', 'Nom de l\'équipe obligatoire');
    const mem = [...UI._sheet.sh.querySelectorAll('#tm-mem input:checked')].map(i => i.value), color = UI._sheet.sh.querySelector('.sw.on')?.dataset.v || METIERS[0].color;
    const isNew = el.dataset.id === 'new'; const t = isNew ? { id: uid('t'), chef: null } : Store.data.teams.find(x => x.id === el.dataset.id);
    Object.assign(t, { nom, metier: v('tm-met'), color, members: mem }); if (!mem.includes(t.chef)) t.chef = mem[0] || null;
    Store.data.teams.forEach(o => { if (o !== t) o.members = o.members.filter(m => !mem.includes(m)); });
    if (isNew) Store.data.teams.push(t);
    Sync.push('team', t); UI.toast('ok', isNew ? 'Équipe créée' : 'Équipe modifiée', nom); UI.closeSheet(true); App.render(true);
  },
  async 'team-del'(el) {
    const t = Store.data.teams.find(x => x.id === el.dataset.id);
    if (!await UI.confirm({ title: `Supprimer ${t.nom} ?`, text: 'Les membres restent des techniciens, ils n\'ont plus d\'équipe.', ok: 'Supprimer', danger: true, icon: 'trash' })) return Equipes.teamForm(t.id);
    Store.data.teams = Store.data.teams.filter(x => x.id !== t.id); Sync.push('team-delete', { id: t.id }); UI.toast('ok', 'Équipe supprimée'); App.render(true);
  },
  'staff-save'() {
    const v = PL.val, prenom = v('sf-prenom').trim(), nom = v('sf-nom').trim(), mail = v('sf-mail').trim().toLowerCase();
    if (!prenom || !nom || !mail) return UI.toast('warn', 'Prénom, nom et email obligatoires');
    if (Store.data.users.some(u => u.email.toLowerCase() === mail)) return UI.toast('warn', 'Cet email existe déjà');
    const n = Store.ouvriers().length + 1, m = v('sf-met');
    const u = { id: uid('u'), code: `${pad(n)}_${nom.toUpperCase()} ${prenom}`, nom: `${prenom} ${nom.toUpperCase()}`, prenom, email: mail, pwd: v('sf-pwd') || 'gfym2026', role: 'ouvrier', metiers: [m], metier: Equipes.metier(m).label, tel: v('sf-tel'), vehicule: '', color: PALETTE[n % PALETTE.length], actif: true, niveau: 'Technicien', reglages: Equipes.defaults() };
    Store.data.users.push(u); const t = Store.data.teams.find(x => x.id === v('sf-team')); if (t) t.members.push(u.id);
    Sync.push('user', { id: u.id, nom: u.nom, created: true }); UI.toast('ok', 'Employé créé', u.nom); UI.closeSheet(true); App.go('#/a/reglages/' + u.id);
  },
  'rg-toggle'(el) {
    const u = Store.user(el.dataset.u), k = el.dataset.k;
    if (k === 'actif') u.actif = u.actif === false; else if (k.startsWith('h.')) { const h = u.reglages.horaires[+k.slice(2)]; h.on = !h.on; } else { const key = k.slice(2); u.reglages[key] = u.reglages[key] === false; }
    Equipes.commit(u);
  },
  'rg-metier'(el) {
    const u = Store.user(el.dataset.u), m = el.dataset.m, has = (u.metiers || []).includes(m);
    if (has && u.metiers.length < 2) return UI.toast('warn', 'Gardez au moins un métier');
    u.metiers = has ? u.metiers.filter(x => x !== m) : [...(u.metiers || []), m]; Equipes.commit(u, 'Métiers mis à jour');
  },
  'rg-color'(el) { const u = Store.user(el.dataset.u); u.color = el.dataset.v; Equipes.commit(u, 'Couleur mise à jour'); },
  'rg-save'(el) {
    const u = Store.user(el.dataset.u), v = (i) => $('#' + i).value.trim();
    if (!v('rg-prenom') || !v('rg-nom') || !v('rg-mail')) return UI.toast('warn', 'Prénom, nom et email obligatoires');
    if (Store.data.users.some(o => o.id !== u.id && o.email.toLowerCase() === v('rg-mail').toLowerCase())) return UI.toast('warn', 'Cet email existe déjà');
    Object.assign(u, { prenom: v('rg-prenom'), nom: `${v('rg-prenom')} ${v('rg-nom').toUpperCase()}`, tel: v('rg-tel'), email: v('rg-mail').toLowerCase(), vehicule: v('rg-veh') });
    u.code = u.code.replace(/^(\d+)_.*$/, `$1_${v('rg-nom').toUpperCase()} ${v('rg-prenom')}`); Equipes.commit(u, 'Identité enregistrée');
  },
  'rg-pwd'(el) {
    const u = Store.user(el.dataset.u);
    UI.sheet(`<h3>Nouveau mot de passe</h3><p class="sub">${esc(u.nom)} devra l'utiliser à sa prochaine connexion.</p>${PL.fld('Mot de passe', '<input class="input" id="pw-n" autofocus placeholder="8 caractères minimum">')}
      <div class="grid-2"><button class="btn btn-ghost" data-act="close-sheet">Annuler</button><button class="btn btn-primary" data-act="rg-pwd-ok" data-u="${u.id}">${ic('check')}Enregistrer</button></div>`);
  },
  'rg-pwd-ok'(el) {
    const p = PL.val('pw-n').trim(); if (p.length < 8) return UI.toast('warn', '8 caractères minimum');
    const u = Store.user(el.dataset.u); u.pwd = p; UI.closeSheet(true); Equipes.commit(u, 'Mot de passe modifié');
  },
  async 'staff-del'(el) {
    const u = Store.user(el.dataset.u), n = Store.data.interventions.filter(i => i.equipe.includes(u.id));
    if (!await UI.confirm({ title: `Supprimer ${u.nom} ?`, text: `Son compte est supprimé et il sort de ${n.length} fiche(s). Ses clôtures et comptes rendus restent conservés. Pour une absence, préférez « Compte actif » désactivé.`, ok: 'Supprimer l\'employé', danger: true, icon: 'trash' })) return;
    n.forEach(i => { i.equipe = i.equipe.filter(x => x !== u.id); });
    Store.data.teams.forEach(t => { t.members = t.members.filter(x => x !== u.id); if (t.chef === u.id) t.chef = t.members[0] || null; });
    Store.data.users = Store.data.users.filter(x => x.id !== u.id); Sync.push('user-delete', { id: u.id }); UI.toast('ok', 'Employé supprimé', u.nom); App.go('#/a/equipes', true, true);
  }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-rg-time]')) {
    const u = Store.user(t.dataset.u), h = u.reglages.horaires[+t.dataset.d], [H, M] = t.value.split(':').map(Number); if (isNaN(H)) return;
    h[t.dataset.rgTime] = H * 60 + M; if (h.to <= h.from) { UI.toast('warn', 'La fin doit suivre le début'); return App.render(true); } Equipes.commit(u, 'Horaires mis à jour');
  } else if (t.matches('[data-rg-sel]')) {
    const u = Store.user(t.dataset.u);
    if (t.dataset.rgSel === 'niveau') u.niveau = t.value;
    else { Store.data.teams.forEach(x => { x.members = x.members.filter(m => m !== u.id); }); const tm = Store.data.teams.find(x => x.id === t.value); if (tm) tm.members.push(u.id); }
    Equipes.commit(u, 'Équipe mise à jour');
  }
});
