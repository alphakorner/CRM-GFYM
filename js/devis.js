/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Devis (reliés à l'agenda et à la saisie du technicien)
   + menu de raccourcis admin
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Devis = {
  ETATS: {
    a_chiffrer: { label: 'À chiffrer', c: 'var(--run)' },
    en_cours: { label: 'En rédaction', c: 'var(--brand-blue)' },
    envoye: { label: 'Envoyé au client', c: 'var(--valid)' },
    accepte: { label: 'Accepté', c: 'var(--done)' },
    refuse: { label: 'Refusé', c: 'var(--danger)' }
  },
  /* Un devis existe dès que le technicien coche « Devis à faire » (en cours de saisie ou clôturé) ou que la fiche porte le drapeau */
  is(iv) { return !!(iv.devis || (iv.drapeaux || []).includes('devis') || iv.cr?.suite?.type === 'devis' || iv.crDraft?.suite?.type === 'devis'); },
  get(iv) { return iv.devis || { etat: 'a_chiffrer' }; },
  note(iv) { return iv.cr?.suite?.note || iv.crDraft?.suite?.note || ''; },
  src(iv) { return iv.cr || iv.crDraft || null; },
  tech(iv) {
    const by = iv.cloture?.by || [...(iv.historique || [])].reverse().find(h => Store.user(h.by)?.role === 'ouvrier')?.by || iv.equipe[0];
    return Store.user(by);
  },
  live(iv) { return iv.statut === 'en_cours' || (!!iv.crDraft && !iv.cr); },
  rank(iv) { const e = Devis.get(iv).etat; if (Devis.live(iv) && (e === 'a_chiffrer' || e === 'en_cours')) return 0; return { a_chiffrer: 1, en_cours: 1, envoye: 2, accepte: 3, refuse: 4 }[e]; },
  list() {
    return Store.data.interventions.filter(Devis.is).sort((a, b) => Devis.rank(a) - Devis.rank(b) || new Date(b.planifie) - new Date(a.planifie));
  },
  actifs() { return Devis.list().filter(i => ['a_chiffrer', 'en_cours'].includes(Devis.get(i).etat)); },
  ttc(d) { return (+d.montant || 0) * (1 + (+d.tva || 0) / 100); },

  row(iv) {
    const { c, st } = Fiche.ctx(iv), d = Devis.get(iv), E = Devis.ETATS[d.etat], t = Devis.tech(iv), src = Devis.src(iv), live = Devis.live(iv);
    const mat = (src?.materiel || []).filter(m => m.nom).map(m => `${m.q || 1} × ${esc(m.nom)}`).join(' · ');
    const ph = (src?.photos?.length || 0) + (src?.photosAvant?.length || 0);
    const when = iv.cloture ? D.frhm(new Date(iv.cloture.at)) : iv.debut ? D.frhm(new Date(iv.debut)) : D.frhm(new Date(iv.planifie));
    return `<article class="dv-card glass" style="--c:${E.c}" ${live ? 'data-beam="md" data-fx-block' : ''}>
      <header><div><small class="num">${esc(iv.numero)}${d.ref ? ' · ' + esc(d.ref) : ''}</small><h3>${esc(c.nom)} — ${esc(st.ville)}</h3><span class="sub">${esc(st.adresse)} · ${esc(iv.categorie)}</span></div>
        <div class="dv-st"><span class="dv-badge" style="--c:${E.c}">${live ? '<i class="live"></i>' : ''}${E.label}</span>${d.montant ? `<b class="num">${euro(Devis.ttc(d))} TTC</b>` : ''}</div></header>
      <div class="dv-tech">${t ? UI.av(t) : ''}<div><b>${t ? esc(t.nom) : '—'}</b> <span class="sub">${t?.metier ? '· ' + esc(t.metier) : ''}</span>
        <div class="sub">${live ? 'Sur le chantier — saisie en direct' : 'Saisi le ' + when}${src?.heures ? ' · ' + src.heures + ' h' : ''}${ph ? ' · ' + ph + ' photo(s)' : ''}</div></div></div>
      ${Devis.note(iv) ? `<p class="dv-note">${ic('flag')}<span>${esc(Devis.note(iv))}</span></p>` : '<p class="dv-note mut">Aucune précision du technicien.</p>'}
      ${src?.travaux ? `<p class="dv-trav"><b>Travaux constatés :</b> ${esc(src.travaux.length > 200 ? src.travaux.slice(0, 200) + '…' : src.travaux)}</p>` : ''}
      ${mat ? `<p class="dv-trav"><b>Matériel noté :</b> ${mat}</p>` : ''}
      <footer><button class="btn btn-primary btn-sm" data-act="devis-open" data-id="${iv.id}" ${Devis.rank(iv) === 0 ? 'data-metal="chromatic"' : ''}>${ic('pencil')}Gérer le devis</button>
        <button class="btn btn-ghost btn-sm" data-act="devis-agenda" data-id="${iv.id}">${ic('calendar')}Dans l'agenda</button>
        <button class="btn btn-ghost btn-sm" data-go="#/a/fiche/${iv.id}">${ic('eye')}Fiche</button></footer></article>`;
  },

  screen() {
    const f = App.state.dv || (App.state.dv = { etat: 'actifs' });
    const all = Devis.list(); const cnt = (k) => all.filter(i => Devis.get(i).etat === k).length;
    const list = f.etat === 'all' ? all : f.etat === 'actifs' ? Devis.actifs() : all.filter(i => Devis.get(i).etat === f.etat);
    const total = all.filter(i => ['envoye', 'accepte'].includes(Devis.get(i).etat)).reduce((t, i) => t + Devis.ttc(Devis.get(i)), 0);
    return {
      top: Admin.top('Devis'),
      html: `<div class="view-inner wide"><div class="page-h"><div><h1 data-metal-text>Devis</h1><p>Remontés automatiquement depuis les fiches des techniciens · ceux déjà en cours en premier</p></div></div>
        <div class="kpis stagger">${Admin.kpi('À traiter', Devis.actifs().length, 'À chiffrer ou en rédaction', 'flag', 'var(--run)', null).replace('data-act="af-preset"', 'data-act="dv-f" data-v="actifs"')}
          ${Admin.kpi('Envoyés', cnt('envoye'), 'En attente du client', 'mail', 'var(--valid)', null).replace('data-act="af-preset"', 'data-act="dv-f" data-v="envoye"')}
          ${Admin.kpi('Acceptés', cnt('accepte'), 'À planifier en travaux', 'check', 'var(--done)', null).replace('data-act="af-preset"', 'data-act="dv-f" data-v="accepte"')}
          ${Admin.kpi('Montant TTC', euro(total), 'Envoyés + acceptés', 'layers', 'var(--brand-blue)', null).replace('data-act="af-preset"', 'data-act="dv-f" data-v="all"')}</div>
        <div class="pl-chips" style="margin-bottom:14px">${[['actifs', 'En cours'], ['all', 'Tous'], ...Object.entries(Devis.ETATS).map(([k, v]) => [k, v.label])].map(([k, l]) => `<button class="chip ${f.etat === k ? 'on' : ''}" data-act="dv-f" data-v="${k}">${l}</button>`).join('')}</div>
        <div class="dv-list stagger">${list.map(Devis.row).join('') || `<div class="empty">${ic('flag')}<b>Aucun devis ici</b>Quand un technicien coche « Devis à faire », il apparaît tout de suite.</div>`}</div></div>`
    };
  },

  sheet(id) {
    const iv = Store.iv(id), d = { tva: 10, ...Devis.get(iv) }, { c, st } = Fiche.ctx(iv), f = PL.fld;
    UI.sheet(`<h3>Devis · ${esc(iv.numero)}</h3><p class="sub">${esc(c.nom)} — ${esc(st.adresse)}, ${esc(st.ville)}</p>
      ${Devis.note(iv) ? `<div class="alert" style="margin-bottom:12px"><span>${ic('flag')}</span><span><b>Note du technicien</b><br>${esc(Devis.note(iv))}</span></div>` : ''}
      ${f('État', `<select class="select" id="dv-e">${Object.entries(Devis.ETATS).map(([k, v]) => `<option value="${k}" ${k === d.etat ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`)}
      <div class="grid-2">${f('Référence', `<input class="input" id="dv-r" value="${esc(d.ref || 'DV-' + iv.numero)}">`)}${f('Valable jusqu\'au', `<input class="input" id="dv-v" type="date" value="${esc(d.validite || D.ymd(D.addDays(new Date(), 30)))}">`)}</div>
      <div class="grid-2">${f('Montant HT (€)', `<input class="input" id="dv-m" type="number" step="0.01" min="0" value="${d.montant || ''}" inputmode="decimal">`)}${f('TVA', `<select class="select" id="dv-t">${[5.5, 10, 20].map(t => `<option value="${t}" ${+d.tva === t ? 'selected' : ''}>${t} %</option>`).join('')}</select>`)}</div>
      ${f('Note interne', `<textarea class="textarea" id="dv-n" placeholder="Détail du chiffrage, remise, conditions…">${esc(d.note || '')}</textarea>`)}
      <div class="grid-2">${PL.back(iv.id)}<button class="btn btn-primary" data-act="devis-save" data-id="${iv.id}">${ic('check')}Enregistrer</button></div>
      <div class="grid-2" style="margin-top:10px"><button class="btn btn-ghost" data-act="devis-agenda" data-id="${iv.id}">${ic('calendar')}Dans l'agenda</button><button class="btn btn-ghost" data-act="devis-travaux" data-id="${iv.id}">${ic('van')}Planifier les travaux</button></div>
      ${iv.devis ? `<button class="btn btn-danger btn-block btn-sm" style="margin-top:12px" data-act="devis-drop" data-id="${iv.id}">${ic('trash')}Retirer ce devis</button>` : ''}`);
  },

  /* Menu de raccourcis */
  menu() {
    const all = Store.data.interventions;
    const nVal = all.filter(i => i.statut === 'realisee').length, nRun = all.filter(i => i.statut === 'en_cours').length;
    const nUrg = all.filter(i => (i.drapeaux || []).includes('urgence') && !isClosed(i)).length, nDv = Devis.actifs().length;
    const today = all.filter(i => D.same(new Date(i.planifie), new Date())).length;
    const tile = (go, icon, label, n, color, p = '') => `<button class="mn-tile" data-go="${go}" ${p ? `data-p="${p}"` : ''} data-act="mn-close" style="--c:${color}">${n ? `<b class="mn-n">${n}</b>` : ''}<span class="mn-i">${ic(icon)}</span><span>${label}</span></button>`;
    const pend = Sync.pending(), mode = API_CONFIG.baseUrl ? 'Supabase / API' : 'Local (démo)';
    UI.sheet(`<div class="mn"><div class="mn-h">${BRAND.mark('mn-logo')}<div><b>Raccourcis</b><small>Tout GFYM en un clic</small></div></div>
      <div class="mn-grid">
        ${tile('#/a/planning', 'calendar', 'Planning', today, 'var(--brand-blue)')}${tile('#/a/devis', 'flag', 'Devis en cours', nDv, 'var(--brand-yellow)')}
        ${tile('#/a/fiches', 'shield', 'À valider', nVal, 'var(--done)', 'realisee')}${tile('#/a/fiches', 'van', 'En direct', nRun, 'var(--run)', 'en_cours')}
        ${tile('#/a/fiches', 'alert', 'Urgences', nUrg, 'var(--danger)', 'urgence')}${tile('#/a/edit/new', 'plus', 'Nouvelle fiche', 0, 'var(--brand-magenta)')}
        ${tile('#/a/equipes', 'users', 'Équipes', 0, 'var(--brand-green)')}${tile('#/a/clients', 'building', 'Clients', 0, 'var(--valid)')}
      </div>
      <div class="mn-list">
        <button class="menu-item" data-act="mn-client">${ic('plus')}<span>Nouveau client</span></button>
        <button class="menu-item" data-act="mn-staff">${ic('user')}<span>Nouvel employé</span></button>
        <button class="menu-item" data-act="csv">${ic('pdf')}<span>Exporter les fiches (Excel / CSV)</span></button>
        <button class="menu-item" data-go="#/a/compte" data-act="mn-close">${ic('user')}<span>Mon compte & sauvegarde</span></button>
      </div>
      <div class="mn-sync"><span class="si"><span data-orb="${pend ? 'connecting' : 'breathing'}" data-size="32">${ic('sync')}</span></span><span class="st"><b>${navigator.onLine ? 'Synchronisé en direct' : 'Hors ligne'}</b><span>${mode} · ${pend ? pend + ' envoi(s) en attente' : 'tout est à jour'}${Store.data.updatedAt ? ' · ' + D.ago(new Date(Store.data.updatedAt)) : ''}</span></span>
        <button class="btn btn-ghost btn-sm" data-act="mn-sync">Synchroniser</button></div></div>`);
  }
};

Admin.devis = () => Devis.screen();

Object.assign(App.actions, {
  'admin-menu'() { Devis.menu(); },
  /* Tuile ou ligne du menu : ferme la fenêtre puis ouvre la destination (avec filtre éventuel) */
  'mn-close'(el) {
    UI.closeSheet(true);
    const go = el?.dataset?.go; if (!go) return;
    if (el.dataset.p) return App.actions['af-preset'](el);
    if (go === '#/a/edit/new') App.state.prefill = null;
    App.go(go);
  },
  'mn-client'() { CRM.clientForm('new'); },
  'mn-staff'() { Equipes.staffForm('new'); },
  'mn-sync'() { Sync.flush(); Store.load(); App.render(true); UI.toast('ok', 'Synchronisation effectuée', Sync.pending() ? Sync.pending() + ' envoi(s) restent en attente' : 'Tout est à jour'); Devis.menu(); },
  'dv-f'(el) { App.state.dv = { etat: el.dataset.v }; App.render(true); },
  'devis-open'(el) { Devis.sheet(el.dataset.id); },
  'pl-devis-make'(el) { Devis.sheet(el.dataset.id); },
  'devis-agenda'(el) {
    const iv = Store.iv(el.dataset.id), s = PL.st(); s.date = iv.planifie; s.flash = iv.id; s.ouvrier = 'all'; s.statut = 'all'; s.devis = false; s.view = innerWidth < 760 ? 'agenda' : 'semaine';
    UI.closeSheet(true); App.go('#/a/planning'); setTimeout(() => { PL.sheet(iv.id); }, 350);
  },
  'devis-save'(el) {
    const iv = Store.iv(el.dataset.id), v = PL.val, prev = Devis.get(iv).etat;
    const d = { etat: v('dv-e'), ref: v('dv-r').trim(), validite: v('dv-v'), montant: parseFloat(v('dv-m')) || 0, tva: +v('dv-t'), note: v('dv-n').trim(), updatedAt: new Date().toISOString(), by: Session.user.nom };
    iv.devis = d; if (!(iv.drapeaux || []).includes('devis')) (iv.drapeaux = iv.drapeaux || []).push('devis');
    Store.log(iv, `Devis ${d.ref || ''} : ${Devis.ETATS[prev].label} → ${Devis.ETATS[d.etat].label}${d.montant ? ' · ' + euro(Devis.ttc(d)) + ' TTC' : ''}`);
    Sync.push('devis', { intervention: iv.id, numero: iv.numero, ...d });
    UI.toast('ok', 'Devis enregistré', `${Devis.ETATS[d.etat].label}${d.montant ? ' · ' + euro(Devis.ttc(d)) + ' TTC' : ''}`); App.render(true); PL.sheet(iv.id);
  },
  async 'devis-drop'(el) {
    const iv = Store.iv(el.dataset.id);
    if (!await UI.confirm({ title: 'Retirer ce devis ?', text: 'Le suivi du devis est supprimé. La fiche et la note du technicien restent.', ok: 'Retirer', danger: true, icon: 'trash' })) return Devis.sheet(iv.id);
    iv.devis = null; iv.drapeaux = (iv.drapeaux || []).filter(x => x !== 'devis'); Store.log(iv, 'Suivi de devis retiré'); Sync.push('devis', { intervention: iv.id, removed: true }); App.render(true); PL.sheet(iv.id);
  },
  'devis-travaux'(el) {
    const iv = Store.iv(el.dataset.id), { st } = Fiche.ctx(iv);
    const d = D.addDays(new Date(), 7); d.setHours(8, 0, 0, 0);
    App.state.prefill = { planifie: d.toISOString(), equipe: iv.equipe, clientId: iv.clientId, siteId: iv.siteId, categorie: 'Travaux - Tous corps d\'état', description: `TRAVAUX SUITE DEVIS ${iv.devis?.ref || iv.numero}\n${Devis.note(iv)}`.trim().toUpperCase() };
    UI.closeSheet(true); App.go('#/a/edit/new');
  }
});
