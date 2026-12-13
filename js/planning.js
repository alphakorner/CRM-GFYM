/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Planning admin (jour / semaine / mois / agenda),
   fenêtre détaillée d'un rendez-vous, gestion clients & sites
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const PL = {
  H0: 7, H1: 20, HH: 50,
  VIEWS: [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['agenda', 'Agenda']],
  st() { return App.state.pl || (App.state.pl = { view: innerWidth < 760 ? 'agenda' : 'semaine', date: new Date().toISOString(), ouvrier: 'all', statut: 'all', devis: false }); },
  date() { return new Date(PL.st().date); },
  col(s) { return { planifiee: 'var(--plan)', en_cours: 'var(--run)', realisee: 'var(--done)', cloturee: 'var(--valid)' }[s] || 'var(--plan)'; },
  start: (iv) => new Date(iv.planifie),
  end: (iv) => new Date(new Date(iv.planifie).getTime() + (iv.dureePrevue || 60) * 60000),
  mins: (d) => d.getHours() * 60 + d.getMinutes(),
  day0(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; },

  range() {
    const s = PL.st(), d0 = PL.day0(PL.date());
    if (s.view === 'jour') return [d0, D.addDays(d0, 1)];
    if (s.view === 'mois') { const m = D.monday(new Date(d0.getFullYear(), d0.getMonth(), 1)); return [m, D.addDays(m, 42)]; }
    const m = D.monday(d0); return [m, D.addDays(m, 7)];
  },
  list(from, to) {
    const s = PL.st();
    return Store.data.interventions.filter(i => {
      const p = new Date(i.planifie);
      return p >= from && p < to && (s.ouvrier === 'all' || i.equipe.includes(s.ouvrier)) && (s.statut === 'all' || i.statut === s.statut) && (!s.devis || Devis.is(i));
    }).sort((a, b) => new Date(a.planifie) - new Date(b.planifie));
  },
  conflict(iv) {
    const a = PL.start(iv).getTime(), b = PL.end(iv).getTime();
    return Store.data.interventions.some(o => o.id !== iv.id && o.equipe.some(e => iv.equipe.includes(e)) && new Date(o.planifie).getTime() < b && PL.end(o).getTime() > a);
  },
  label() {
    const s = PL.st(), d = PL.date(), [a, b] = PL.range();
    if (s.view === 'jour') return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
    if (s.view === 'mois') return `${MOIS[d.getMonth()]} ${d.getFullYear()}`;
    const e = D.addDays(b, -1);
    return `${a.getDate()}${a.getMonth() !== e.getMonth() ? ' ' + MOIS[a.getMonth()].slice(0, 4) + '.' : ''} – ${e.getDate()} ${MOIS[e.getMonth()]} ${e.getFullYear()}`;
  },

  /* Répartit les rendez-vous qui se chevauchent sur plusieurs voies */
  lanes(items) {
    const out = []; let cl = [], end = 0;
    const flush = () => { const ln = []; cl.forEach(e => { let l = ln.findIndex(x => x <= e.s); if (l < 0) { l = ln.length; ln.push(0); } ln[l] = e.e; e.lane = l; }); cl.forEach(e => { e.n = ln.length; }); out.push(...cl); cl = []; };
    items.forEach(e => { if (cl.length && e.s >= end) { flush(); end = 0; } cl.push(e); end = Math.max(end, e.e); });
    flush(); return out;
  },
  block(l) {
    const iv = l.iv, { c, st } = Fiche.ctx(iv), s = PL.start(iv), e = PL.end(iv);
    const top = (l.s - PL.H0 * 60) / 60 * PL.HH, h = Math.max((l.e - l.s) / 60 * PL.HH, 24);
    const team = iv.equipe.map(id => Store.user(id)).filter(Boolean);
    return `<button class="pl-ev ${h < 64 ? 'sm' : ''} ${PL.conflict(iv) ? 'cf' : ''} ${Devis.is(iv) ? 'dv' : ''} ${PL.st().flash === iv.id ? 'flash' : ''}" data-act="pl-open" data-id="${iv.id}" data-drag="1"
      style="top:${top}px;height:${h}px;left:calc(${l.lane / l.n * 100}% + 2px);width:calc(${100 / l.n}% - 4px);--c:${PL.col(iv.statut)}">
      <b>${D.hm(s)}–${D.hm(e)}${Devis.is(iv) ? '<i class="pl-tag">DEVIS</i>' : ''}</b><span>${esc(c.nom)}</span><small>${esc(st.ville)}</small>
      <em>${team.map(u => `<u style="background:${u.color}">${esc(initials(u.nom))}</u>`).join('')}</em></button>`;
  },
  items(list) {
    return PL.lanes(list.map(iv => {
      const s = PL.mins(PL.start(iv)), e = s + (iv.dureePrevue || 60);
      const cs = Math.min(Math.max(s, PL.H0 * 60), PL.H1 * 60 - 30); return { iv, s: cs, e: Math.min(Math.max(e, cs + 30), PL.H1 * 60) };
    }));
  },

  /* ── Vues ───────────────────────────────────────────────────────── */
  grid(list) {
    const s = PL.st(), [from] = PL.range(); const now = new Date();
    let cols;
    if (s.view === 'jour') {
      const res = Store.ouvriers().filter(u => s.ouvrier === 'all' || u.id === s.ouvrier);
      cols = res.map(u => ({ key: u.id, day: from, res: u.id, head: `<span class="av-s" style="background:${u.color}">${esc(initials(u.nom))}</span><span><b>${esc(u.nom.split(' ')[0])}</b><small>${esc(u.metier || '')}</small></span>`, ivs: list.filter(i => i.equipe.includes(u.id)), user: u }));
    } else {
      cols = [0, 1, 2, 3, 4, 5, 6].map(n => { const d = D.addDays(from, n); return { key: D.ymd(d), day: d, res: null, today: D.same(d, now), head: `<span><b>${JOURS_C[d.getDay()]} ${d.getDate()}</b><small>${list.filter(i => D.same(PL.start(i), d)).length || '—'} RDV</small></span>`, ivs: list.filter(i => D.same(PL.start(i), d)) }; });
    }
    const hours = []; for (let h = PL.H0; h < PL.H1; h++) hours.push(h);
    const H = (PL.H1 - PL.H0) * PL.HH;
    const nowLine = (col) => (col.day && D.same(col.day, now) && now.getHours() >= PL.H0 && now.getHours() < PL.H1) ? `<i class="pl-now" style="top:${(PL.mins(now) - PL.H0 * 60) / 60 * PL.HH}px"></i>` : '';
    const off = (col) => {
      if (!col.user?.reglages?.horaires) return '';
      const hr = col.user.reglages.horaires[col.day.getDay()]; if (!hr || !hr.on) return `<i class="pl-off" style="top:0;height:${H}px"></i>`;
      const a = Math.max(0, (hr.from - PL.H0 * 60) / 60 * PL.HH), b = Math.max(0, (hr.to - PL.H0 * 60) / 60 * PL.HH);
      return `<i class="pl-off" style="top:0;height:${a}px"></i><i class="pl-off" style="top:${b}px;height:${Math.max(0, H - b)}px"></i>`;
    };
    return `<div class="pl-wrap"><div class="pl-grid" style="grid-template-columns:46px repeat(${cols.length},minmax(${s.view === 'jour' ? 150 : 124}px,1fr))">
      <div class="pl-corner"></div>
      ${cols.map(c => `<div class="pl-head ${c.today ? 'today' : ''}">${c.head}<button class="pl-plus" data-act="pl-add" data-day="${D.ymd(c.day)}" ${c.res ? `data-res="${c.res}"` : ''} aria-label="Ajouter un rendez-vous">${ic('plus')}</button></div>`).join('')}
      <div class="pl-hours" style="height:${H}px">${hours.map(h => `<span style="top:${(h - PL.H0) * PL.HH}px">${pad(h)}h</span>`).join('')}</div>
      ${cols.map(c => `<div class="pl-col ${c.today ? 'today' : ''}" data-act="pl-slot" data-day="${D.ymd(c.day)}" ${c.res ? `data-res="${c.res}"` : ''} style="height:${H}px">${off(c)}${PL.items(c.ivs).map(PL.block).join('')}${nowLine(c)}</div>`).join('')}
    </div></div>`;
  },
  month(list) {
    const [from] = PL.range(); const now = new Date(), cur = PL.date().getMonth();
    const days = Array.from({ length: 42 }, (_, i) => D.addDays(from, i));
    return `<div class="pl-month"><div class="pl-mh">${[1, 2, 3, 4, 5, 6, 0].map(j => `<span>${JOURS_C[j]}</span>`).join('')}</div>
      <div class="pl-mg">${days.map(d => {
        const ivs = list.filter(i => D.same(PL.start(i), d));
        return `<div class="pl-cell ${d.getMonth() !== cur ? 'out' : ''} ${D.same(d, now) ? 'today' : ''}"><button class="pl-dn" data-act="pl-day" data-day="${D.ymd(d)}">${d.getDate()}</button>
          ${ivs.slice(0, 3).map(iv => `<button class="pl-chip" data-act="pl-open" data-id="${iv.id}" style="--c:${PL.col(iv.statut)}"><b>${D.hm(PL.start(iv))}</b> ${esc(Fiche.ctx(iv).c.nom)}</button>`).join('')}
          ${ivs.length > 3 ? `<button class="pl-more" data-act="pl-day" data-day="${D.ymd(d)}">+${ivs.length - 3} autre(s)</button>` : ''}</div>`;
      }).join('')}</div></div>`;
  },
  agenda(list) {
    const [from] = PL.range(); const now = new Date();
    return `<div class="pl-agenda">${[0, 1, 2, 3, 4, 5, 6].map(n => {
      const d = D.addDays(from, n), ivs = list.filter(i => D.same(PL.start(i), d));
      return `<section class="${D.same(d, now) ? 'today' : ''}"><header><b>${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}</b><span>${ivs.length ? ivs.length + ' rendez-vous · ' + D.durTxt(ivs.reduce((t, i) => t + (i.dureePrevue || 0), 0)) : 'Libre'}</span>
        <button class="icon-btn" data-act="pl-add" data-day="${D.ymd(d)}" aria-label="Ajouter">${ic('plus')}</button></header>
        ${ivs.map(iv => { const { c, st } = Fiche.ctx(iv); const team = iv.equipe.map(id => Store.user(id)).filter(Boolean);
          return `<button class="pl-card glass ${PL.st().flash === iv.id ? 'flash' : ''}" data-act="pl-open" data-id="${iv.id}" style="--c:${PL.col(iv.statut)}" ${iv.statut === 'en_cours' ? 'data-beam="md" data-fx-block' : ''}>
            <span class="t"><b class="num">${D.hm(PL.start(iv))}</b><small class="num">${D.hm(PL.end(iv))}</small></span>
            <span class="m"><span class="l1">${badge(iv.statut)}${Devis.is(iv) ? '<i class="pl-tag">DEVIS</i>' : ''}${PL.conflict(iv) ? `<i class="pl-tag red">${ic('alert')}CONFLIT</i>` : ''}</span>
              <b>${esc(c.nom)}</b><span class="a">${esc(st.adresse)}, ${esc(st.ville)}</span><span class="a">${esc(iv.categorie)}</span>
              <span class="tm">${team.map(u => `<u style="background:${u.color}">${esc(initials(u.nom))}</u>`).join('')}<span>${team.map(u => esc(u.nom.split(' ')[0])).join(', ')}</span></span></span>${ic('right')}</button>`; }).join('')}
      </section>`; }).join('')}</div>`;
  },

  /* ── Écran ──────────────────────────────────────────────────────── */
  screen() {
    const s = PL.st(), [from, to] = PL.range(); const list = PL.list(from, to);
    const open = list.filter(i => i.statut === 'en_cours').length, val = list.filter(i => i.statut === 'realisee').length, cf = list.filter(PL.conflict).length;
    const body = s.view === 'mois' ? PL.month(list) : s.view === 'agenda' ? PL.agenda(list) : PL.grid(list);
    return {
      top: Admin.top('Planning', `<button class="icon-btn" data-act="pl-nav" data-d="-1" aria-label="Précédent">${ic('left')}</button><button class="btn btn-ghost btn-sm" data-act="pl-today">Aujourd'hui</button><button class="icon-btn" data-act="pl-nav" data-d="1" aria-label="Suivant">${ic('right')}</button>`),
      html: `<div class="view-inner wide pl">
        <div class="pl-bar"><div class="pl-title"><h1>${esc(PL.label())}</h1>
          <div class="pl-sum"><span><b>${list.length}</b> RDV</span><span style="color:var(--run)"><b>${open}</b> en cours</span><span style="color:var(--done)"><b>${val}</b> à valider</span>${cf ? `<span style="color:var(--danger)"><b>${cf}</b> conflit(s)</span>` : ''}</div></div>
          <div class="seg pl-seg">${PL.VIEWS.map(([k, l]) => `<button class="${s.view === k ? 'on' : ''}" data-act="pl-view" data-v="${k}">${l}</button>`).join('')}</div></div>
        <div class="pl-filters"><div class="pl-chips">
          <button class="chip ${s.ouvrier === 'all' ? 'on' : ''}" data-act="pl-ouv" data-v="all">Toute l'équipe</button>
          ${Store.ouvriers().map(u => `<button class="chip ${s.ouvrier === u.id ? 'on' : ''}" data-act="pl-ouv" data-v="${u.id}"><i class="dotc" style="background:${u.color}"></i>${esc(u.nom.split(' ')[0])}</button>`).join('')}
          <button class="chip ${s.devis ? 'on' : ''}" data-act="pl-devis">${ic('flag')}Devis</button></div>
          <div class="pl-right"><select class="select pl-sel" data-pl="statut" aria-label="Statut"><option value="all">Tous les statuts</option>${Object.entries(STATUTS).map(([k, v]) => `<option value="${k}" ${s.statut === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
          <button class="btn btn-primary btn-sm" data-act="pl-add" data-day="${D.ymd(PL.date())}" data-metal="chromatic">${ic('plus')}Nouveau</button></div></div>
        ${body}
        <div class="pl-legend">${Object.entries(STATUTS).map(([k, v]) => `<span><i style="background:${PL.col(k)}"></i>${v.label}</span>`).join('')}<span><i class="dv"></i>Devis</span><span><i class="cf"></i>Conflit d'horaire</span></div>
      </div>`
    };
  },

  patch(iv, patch, msg) {
    Object.assign(iv, patch); Store.log(iv, msg);
    Sync.push('intervention', { id: iv.id, numero: iv.numero, statut: iv.statut, planifie: iv.planifie, equipe: iv.equipe, clientId: iv.clientId, siteId: iv.siteId });
  },
  refresh(id) { App.render(true); if (id && Store.iv(id)) PL.sheet(id); },

  /* ── Fenêtre détaillée d'un rendez-vous ─────────────────────────── */
  sheet(id) {
    const iv = Store.iv(id); if (!iv) return;
    const { c, st } = Fiche.ctx(iv), s = PL.start(iv), e = PL.end(iv);
    const team = iv.equipe.map(x => Store.user(x)).filter(Boolean);
    const dv = Devis.is(iv) ? Devis.get(iv) : null; const addr1 = `${st.adresse}, ${st.cp} ${st.ville}`;
    const tel = (t) => String(t || '').replace(/[^\d+]/g, '');
    const hist = (iv.historique || []).slice(-3).reverse();
    const sh = UI.sheet(`<div class="ivs">
      <div class="ivs-h" style="--c:${PL.col(iv.statut)}"><div><small class="num">${esc(iv.numero)} · ${esc(iv.si || '')}</small><h3>${esc(c.nom)}</h3><span class="sub">${esc(iv.categorie)}</span></div>${badge(iv.statut)}</div>
      <div class="ivs-fl">${(iv.drapeaux || []).map(f => { const d = DRAPEAUX.find(x => x.id === f); return d ? `<span class="flag flag-${d.c}">${esc(d.label)}</span>` : ''; }).join('')}${dv ? `<span class="flag flag-violet">DEVIS · ${esc(Devis.ETATS[dv.etat].label)}</span>` : ''}${PL.conflict(iv) ? `<span class="flag flag-red">CONFLIT D'HORAIRE</span>` : ''}</div>

      <div class="ivs-sec"><div class="ivs-t">${ic('calendar')}Rendez-vous</div>
        <div class="ivs-row"><div><b>${JOURS[s.getDay()]} ${s.getDate()} ${MOIS[s.getMonth()]} ${s.getFullYear()}</b><br><span class="num">${D.hm(s)} → ${D.hm(e)}</span> · ${D.durTxt(iv.dureePrevue)}</div>
        <button class="btn btn-ghost btn-sm" data-act="pl-resched" data-id="${iv.id}">${ic('clock')}Replanifier</button></div></div>

      <div class="ivs-sec"><div class="ivs-t">${ic('building')}Client</div>
        <div class="ivs-row"><div><b>${esc(c.nom)}</b><br><span class="sub">${esc(c.type)} · ${esc(c.tel)} · ${esc(c.email)}</span></div>
        <button class="btn btn-ghost btn-sm" data-act="client-edit" data-id="${c.id}" data-iv="${iv.id}">${ic('pencil')}Modifier</button></div>
        <div class="ivs-row"><div><b>${esc(st.adresse)}</b><br><span class="sub">${esc(st.cp)} ${esc(st.ville)}${st.label ? ' · ' + esc(st.label) : ''}</span></div>
        <button class="btn btn-ghost btn-sm" data-act="site-edit" data-c="${c.id}" data-s="${st.id}" data-iv="${iv.id}">${ic('pencil')}Site</button></div>
        <div class="ivs-ct">${(st.contacts || []).map(x => `<a class="chip" href="tel:${tel(x.tel)}">${ic('phone')}${esc(x.nom)} · ${esc(x.tel)}</a>`).join('')}
          <a class="chip" href="${routeUrl(addr1)}" target="_blank" rel="noopener">${ic('nav')}Itinéraire</a>
          <button class="chip" data-act="copy-addr" data-v="${esc(addr1)}">${ic('copy')}Copier l'adresse</button></div>
        <button class="btn btn-ghost btn-block btn-sm" style="margin-top:10px" data-act="pl-client" data-id="${iv.id}">${ic('sync')}Changer de client / de site</button></div>

      <div class="ivs-sec"><div class="ivs-t">${ic('users')}Équipe</div>
        <div class="ivs-row"><div class="ivs-team">${team.map(u => `<span class="chip"><u style="background:${u.color}">${esc(initials(u.nom))}</u>${esc(u.nom)}${u.metier ? ' · ' + esc(u.metier) : ''}</span>`).join('')}</div>
        <button class="btn btn-ghost btn-sm" data-act="pl-team" data-id="${iv.id}">${ic('users')}Réassigner</button></div></div>

      <div class="ivs-sec"><div class="ivs-t">${ic('list')}Description</div><p class="ivs-d">${esc(iv.description || '—')}</p>
        ${iv.logement?.type ? `<div class="sub">${esc(iv.logement.type)}${iv.logement.locataire ? ' · ' + esc(iv.logement.locataire) : ''}${iv.logement.etage ? ' · étage ' + esc(iv.logement.etage) : ''}${iv.logement.porte ? ' · porte ' + esc(iv.logement.porte) : ''}</div>` : ''}</div>
      ${dv ? `<div class="ivs-sec"><div class="ivs-t">${ic('flag')}Devis</div><div class="ivs-row"><div><b>${esc(Devis.ETATS[dv.etat].label)}</b>${dv.montant ? ` · <span class="num">${euro(dv.montant)}</span>` : ''}<br><span class="sub">${esc(Devis.note(iv) || 'Pas de note du technicien')}</span></div>
        <button class="btn btn-ghost btn-sm" data-act="devis-open" data-id="${iv.id}">${ic('pencil')}Ouvrir</button></div></div>` : ''}
      ${hist.length ? `<div class="ivs-sec"><div class="ivs-t">${ic('clock')}Dernières actions</div>${hist.map(h => `<div class="ivs-h2"><span class="num">${D.frhm(new Date(h.t))}</span> ${esc(h.action)} <span class="sub">— ${esc(h.byName)}</span></div>`).join('')}</div>` : ''}

      <div class="grid-2" style="margin-top:14px"><button class="btn btn-primary" data-act="pl-fiche" data-id="${iv.id}">${ic('eye')}Fiche complète</button><button class="btn btn-ghost" data-act="pl-edit" data-id="${iv.id}">${ic('pencil')}Modifier la fiche</button></div>
      <div class="grid-2" style="margin-top:10px"><button class="btn btn-ghost" data-act="pl-status" data-id="${iv.id}">${ic('shield')}Statut</button><button class="btn btn-ghost" data-act="pl-dup" data-id="${iv.id}">${ic('copy')}Dupliquer</button></div>
      <div class="grid-2" style="margin-top:10px"><button class="btn btn-ghost" data-act="pl-devis-make" data-id="${iv.id}">${ic('flag')}${dv ? 'Gérer le devis' : 'Créer un devis'}</button><button class="btn btn-danger" data-act="pl-del" data-id="${iv.id}">${ic('trash')}Supprimer</button></div>
    </div>`);
    return sh;
  },
  fld: (l, h) => `<div class="field"><label class="label">${l}</label>${h}</div>`,
  val: (id) => UI._sheet?.sh.querySelector('#' + id)?.value ?? '',
  back: (id) => `<button class="btn btn-ghost" data-act="pl-reopen" data-id="${id}">Retour</button>`,

  busy(userId, start, end, skipId) {
    return Store.data.interventions.find(o => o.id !== skipId && o.equipe.includes(userId) && new Date(o.planifie) < end && PL.end(o) > start);
  },

  /* Glisser-déposer (souris) */
  drag: null
};

/* ════════════════ Écran + actions ════════════════ */
Admin.planning = () => PL.screen();

Object.assign(App.actions, {
  'pl-view'(el) { PL.st().view = el.dataset.v; PL.st().flash = null; App.render(true); },
  'pl-ouv'(el) { PL.st().ouvrier = el.dataset.v; App.render(true); },
  'pl-devis'() { PL.st().devis = !PL.st().devis; App.render(true); },
  'pl-today'() { PL.st().date = new Date().toISOString(); App.render(true); },
  'pl-nav'(el) {
    const s = PL.st(), d = PL.date(), n = +el.dataset.d;
    if (s.view === 'mois') d.setMonth(d.getMonth() + n, 1); else d.setDate(d.getDate() + n * (s.view === 'jour' ? 1 : 7));
    s.date = d.toISOString(); App.render(true);
  },
  'pl-day'(el) { const s = PL.st(); s.date = new Date(el.dataset.day + 'T12:00').toISOString(); s.view = 'jour'; App.render(true); },
  'pl-open'(el, e) { if (PL.dragged) return; PL.sheet(el.dataset.id); },
  'pl-reopen'(el) { PL.sheet(el.dataset.id); },
  'pl-slot'(el, e) {
    if (e.target.closest('.pl-ev') || PL.dragged) return;
    const r = el.getBoundingClientRect(); const m = Math.round(((e.clientY - r.top) / PL.HH * 60 + PL.H0 * 60) / 30) * 30;
    PL.add(el.dataset.day, m, el.dataset.res);
  },
  'pl-add'(el) { PL.add(el.dataset.day, 9 * 60, el.dataset.res); },
  'pl-fiche'(el) { UI.closeSheet(true); App.go('#/a/fiche/' + el.dataset.id); },
  'pl-edit'(el) { UI.closeSheet(true); App.go('#/a/edit/' + el.dataset.id); },

  'pl-resched'(el) {
    const iv = Store.iv(el.dataset.id), p = PL.start(iv);
    UI.sheet(`<h3>Replanifier ${esc(iv.numero)}</h3><p class="sub">Les ouvriers concernés voient le changement en direct.</p>
      <div class="grid-2">${PL.fld('Date', `<input class="input" id="rp-d" type="date" value="${D.ymd(p)}">`)}${PL.fld('Heure', `<input class="input" id="rp-h" type="time" value="${D.hm(p)}">`)}</div>
      ${PL.fld('Durée prévue (minutes)', `<input class="input" id="rp-m" type="number" min="15" step="15" value="${iv.dureePrevue}">`)}
      <div class="grid-2">${PL.back(iv.id)}<button class="btn btn-primary" data-act="pl-resched-ok" data-id="${iv.id}">${ic('check')}Enregistrer</button></div>`);
  },
  async 'pl-resched-ok'(el) {
    const iv = Store.iv(el.dataset.id); const d = PL.val('rp-d'), h = PL.val('rp-h'); if (!d || !h) return UI.toast('warn', 'Date et heure requises');
    const p = new Date(d + 'T' + h), du = +PL.val('rp-m') || 60, e = new Date(p.getTime() + du * 60000);
    const clash = iv.equipe.map(u => PL.busy(u, p, e, iv.id)).find(Boolean);
    if (clash && !await UI.confirm({ title: 'Conflit d\'horaire', text: `${Store.user(clash.equipe.find(u => iv.equipe.includes(u)))?.nom || 'Un ouvrier'} a déjà ${clash.numero} sur ce créneau. Replanifier quand même ?`, ok: 'Replanifier', icon: 'alert' })) return;
    PL.patch(iv, { planifie: p.toISOString(), dureePrevue: du }, `Replanifiée au ${D.frhm(p)} (${D.durTxt(du)}) par l'administrateur`);
    UI.toast('ok', 'Rendez-vous replanifié', `${D.frhm(p)} · ${D.durTxt(du)}`); PL.st().date = p.toISOString(); PL.st().flash = iv.id; PL.refresh(iv.id);
  },

  'pl-team'(el) {
    const iv = Store.iv(el.dataset.id);
    UI.sheet(`<h3>Équipe de ${esc(iv.numero)}</h3><p class="sub">Les créneaux déjà occupés sont signalés.</p>
      <div class="checks" id="tm-list">${Store.ouvriers().filter(u => u.actif !== false).map(u => { const b = PL.busy(u.id, PL.start(iv), PL.end(iv), iv.id);
        return `<label class="check"><input type="checkbox" value="${u.id}" ${iv.equipe.includes(u.id) ? 'checked' : ''}><span><i class="dotc" style="background:${u.color}"></i>${esc(u.nom)} · ${esc(u.metier || '')}${b ? ` <em style="color:var(--run);font-style:normal">— déjà sur ${esc(b.numero)}</em>` : ''}</span></label>`; }).join('')}</div>
      <div class="grid-2" style="margin-top:14px">${PL.back(iv.id)}<button class="btn btn-primary" data-act="pl-team-ok" data-id="${iv.id}">${ic('check')}Enregistrer</button></div>`);
  },
  'pl-team-ok'(el) {
    const iv = Store.iv(el.dataset.id); const eq = [...UI._sheet.sh.querySelectorAll('#tm-list input:checked')].map(i => i.value);
    if (!eq.length) return UI.toast('warn', 'Choisissez au moins un ouvrier');
    PL.patch(iv, { equipe: eq }, `Équipe modifiée : ${eq.map(x => Store.user(x)?.nom).join(', ')}`);
    UI.toast('ok', 'Équipe mise à jour'); PL.refresh(iv.id);
  },

  'pl-client'(el) {
    const iv = Store.iv(el.dataset.id);
    UI.sheet(`<h3>Changer de client / site</h3><p class="sub">La fiche ${esc(iv.numero)} sera rattachée au nouveau site. Le changement est tracé.</p>
      ${PL.fld('Client', `<select class="select" id="cs-c" data-pl-cs>${Store.data.clients.map(c => `<option value="${c.id}" ${c.id === iv.clientId ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select>`)}
      ${PL.fld('Site', `<select class="select" id="cs-s">${PL.siteOpts(iv.clientId, iv.siteId)}</select>`)}
      <button class="btn btn-ghost btn-block btn-sm" style="margin-bottom:12px" data-act="client-edit" data-id="new" data-iv="${iv.id}" data-attach="1">${ic('plus')}Nouveau client</button>
      <div class="grid-2">${PL.back(iv.id)}<button class="btn btn-primary" data-act="pl-client-ok" data-id="${iv.id}">${ic('check')}Rattacher</button></div>`);
  },
  'pl-client-ok'(el) {
    const iv = Store.iv(el.dataset.id), cid = PL.val('cs-c'), sid = PL.val('cs-s'); if (!sid) return UI.toast('warn', 'Ce client n\'a pas de site', 'Ajoutez un site d\'abord.');
    const a = Fiche.ctx(iv), c2 = Store.client(cid), s2 = c2.sites.find(s => s.id === sid);
    PL.patch(iv, { clientId: cid, siteId: sid }, `Client/site modifié : ${a.c.nom} — ${a.st.adresse} → ${c2.nom} — ${s2.adresse}`);
    UI.toast('ok', 'Fiche rattachée', `${c2.nom} — ${s2.ville}`); PL.refresh(iv.id);
  },

  'pl-status'(el) {
    const iv = Store.iv(el.dataset.id);
    UI.menu(Object.entries(STATUTS).map(([k, v]) => ({ ic: k === iv.statut ? 'check' : 'shield', label: v.label + (k === iv.statut ? ' (actuel)' : ''), fn: () => PL.setStatut(iv, k) })).concat([{ sep: true }, { ic: 'x', label: 'Annuler', fn: () => PL.sheet(iv.id) }]));
  },
  'pl-dup'(el) {
    const iv = Store.iv(el.dataset.id), p = D.addDays(PL.start(iv), 7);
    const n = { ...JSON.parse(JSON.stringify(iv)), id: uid('iv'), numero: Store.nextNumero(), statut: 'planifiee', planifie: p.toISOString(), debut: null, fin: null, cr: null, crDraft: null, cloture: null, cloturesPrec: [], validation: null, pieces: [], historique: [], devis: null, createdAt: new Date().toISOString(), createdBy: Session.user.id };
    Store.data.interventions.push(n); Store.log(n, `Fiche dupliquée depuis ${iv.numero}`);
    Sync.push('intervention', { id: n.id, numero: n.numero, statut: n.statut });
    UI.toast('ok', 'Fiche dupliquée', `${n.numero} le ${D.frhm(p)}`); PL.st().date = p.toISOString(); PL.st().flash = n.id; UI.closeSheet(true); App.render(true); PL.sheet(n.id);
  },
  async 'pl-del'(el) {
    const iv = Store.iv(el.dataset.id);
    if (!await UI.confirm({ title: `Supprimer ${iv.numero} ?`, text: `${Fiche.ctx(iv).c.nom} — ${D.frhm(PL.start(iv))}. La fiche, son compte rendu, ses photos et sa géolocalisation de clôture seront définitivement supprimés.`, ok: 'Supprimer définitivement', danger: true, icon: 'trash' })) return PL.sheet(iv.id);
    PL.removeIv(iv); UI.toast('ok', 'Fiche supprimée', iv.numero);
    if (/fiche|edit/.test(location.hash)) App.go('#/a/planning', true, true); else App.render(true);
  },

  'client-edit'(el) { CRM.clientForm(el.dataset.id, el.dataset.iv, !!el.dataset.attach); },
  'client-save'(el) { CRM.clientSave(el); },
  'client-menu'(el) {
    const c = Store.client(el.dataset.id);
    UI.menu([{ ic: 'pencil', label: 'Modifier le client', fn: () => CRM.clientForm(c.id) }, { ic: 'plus', label: 'Ajouter un site', fn: () => CRM.siteForm(c.id, 'new') },
      { ic: 'plus', label: 'Nouvelle intervention', fn: () => { App.state.prefill = { clientId: c.id }; App.go('#/a/edit/new'); } }, { sep: true }, { ic: 'trash', label: 'Supprimer le client', danger: true, fn: () => CRM.clientDel(c.id) }]);
  },
  'client-del'(el) { CRM.clientDel(el.dataset.id); },
  'site-edit'(el) { CRM.siteForm(el.dataset.c, el.dataset.s, el.dataset.iv); },
  'site-save'(el) { CRM.siteSave(el); },
  'site-del'(el) { CRM.siteDel(el.dataset.c, el.dataset.s); },
  'iv-del'(el) { App.actions['pl-del'](el); }
});

/* Le sélecteur de client met à jour la liste des sites ; le filtre de statut recharge le planning */
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-pl-cs]')) { $('#cs-s').innerHTML = PL.siteOpts(e.target.value); }
  if (e.target.matches('[data-pl="statut"]')) { PL.st().statut = e.target.value; App.render(true); }
});
PL.siteOpts = (cid, sel) => (Store.client(cid)?.sites || []).map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.adresse)}, ${esc(s.ville)}</option>`).join('');

PL.add = (day, minutes, res) => {
  const p = new Date(day + 'T00:00'); p.setMinutes(Math.min(Math.max(minutes, PL.H0 * 60), (PL.H1 - 1) * 60));
  App.state.prefill = { planifie: p.toISOString(), equipe: res ? [res] : null }; App.go('#/a/edit/new');
};
PL.setStatut = (iv, k) => {
  if (k === iv.statut) return PL.sheet(iv.id);
  const prev = iv.statut;
  if (isClosed({ statut: prev }) && !isClosed({ statut: k })) Admin.reopenData(iv);
  const patch = { statut: k }; if (k === 'cloturee') patch.validation = { by: Session.user.id, byName: Session.user.nom, at: new Date().toISOString() };
  if (k === 'en_cours' && !iv.debut) patch.debut = new Date().toISOString();
  PL.patch(iv, patch, `Statut modifié par l'administrateur : ${STATUTS[prev].label} → ${STATUTS[k].label}`);
  UI.toast('ok', 'Statut mis à jour', STATUTS[k].label); PL.refresh(iv.id);
};
PL.removeIv = (iv) => {
  [...(iv.cr?.photos || []), ...(iv.cr?.photosAvant || []), ...(iv.crDraft?.photos || []), ...(iv.crDraft?.photosAvant || [])].forEach(p => Media.del(p.id));
  [iv.cr?.sigClient, iv.cr?.sigTech].forEach(s => s && Media.del(s.id));
  Store.data.interventions = Store.data.interventions.filter(i => i.id !== iv.id);
  Sync.push('intervention-delete', { id: iv.id, numero: iv.numero }); UI.closeSheet(true);
};

/* Glisser-déposer d'un rendez-vous (souris) : jour, heure, et ouvrier en vue Jour */
document.addEventListener('pointerdown', (e) => {
  const ev = e.target.closest('.pl-ev[data-drag]'); if (!ev || e.pointerType !== 'mouse' || e.button !== 0) return;
  const r = ev.getBoundingClientRect();
  PL.drag = { ev, id: ev.dataset.id, x0: e.clientX, y0: e.clientY, oy: e.clientY - r.top, on: false, col0: ev.parentElement };
});
document.addEventListener('pointermove', (e) => {
  const d = PL.drag; if (!d) return;
  if (!d.on) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 7) return; d.on = true; d.ev.classList.add('drag'); document.body.classList.add('dragging'); }
  d.ev.style.transform = `translate(${e.clientX - d.x0}px,${e.clientY - d.y0}px)`;
});
document.addEventListener('pointerup', (e) => {
  const d = PL.drag; PL.drag = null; if (!d) return;
  document.body.classList.remove('dragging'); d.ev.classList.remove('drag'); d.ev.style.transform = '';
  if (!d.on) return;
  PL.dragged = true; setTimeout(() => { PL.dragged = false; }, 60);
  d.ev.style.pointerEvents = 'none'; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pl-col'); d.ev.style.pointerEvents = '';
  if (!t) return;
  const iv = Store.iv(d.id), r = t.getBoundingClientRect();
  const m = Math.round(((e.clientY - d.oy - r.top) / PL.HH * 60 + PL.H0 * 60) / 15) * 15;
  const p = new Date(t.dataset.day + 'T00:00'); p.setMinutes(Math.min(Math.max(m, PL.H0 * 60), (PL.H1 - 1) * 60));
  const patch = { planifie: p.toISOString() }; let msg = `Déplacée au ${D.frhm(p)} (glisser-déposer)`;
  if (t.dataset.res && d.col0.dataset.res && t.dataset.res !== d.col0.dataset.res) { patch.equipe = [...iv.equipe.filter(x => x !== d.col0.dataset.res), t.dataset.res].filter((x, i, a) => a.indexOf(x) === i); msg += ` · ${Store.user(d.col0.dataset.res)?.nom} → ${Store.user(t.dataset.res)?.nom}`; }
  if (+p === +PL.start(iv) && !patch.equipe) return;
  PL.patch(iv, patch, msg); UI.toast('ok', 'Rendez-vous déplacé', `${iv.numero} · ${D.frhm(p)}`); PL.st().flash = iv.id; App.render(true);
});

/* ════════════════ Clients & sites : créer / modifier / supprimer ════════════════ */
const CRM = {
  TYPES: ['Bailleur social', 'Syndic de copropriété', 'Particulier', 'Entreprise', 'Collectivité'],
  COLORS: ['#0c9ce4', '#fce40c', '#e80c84', '#9ccc3c', '#ff9a4d', '#b08cff'],
  clientForm(id, ivId, attach) {
    const isNew = id === 'new'; const c = isNew ? { nom: '', type: 'Bailleur social', tel: '', email: '', color: CRM.COLORS[0] } : Store.client(id);
    const f = PL.fld; const inp = (i, v, t = 'text', x = '') => `<input class="input" id="${i}" type="${t}" value="${esc(v)}" ${x}>`;
    UI.sheet(`<h3>${isNew ? 'Nouveau client' : 'Modifier le client'}</h3><p class="sub">${isNew ? 'Créez le client et son premier site.' : 'Les fiches liées sont mises à jour partout.'}</p>
      ${f('Nom du client', inp('cl-nom', c.nom, 'text', 'autofocus placeholder="Ex : ALSACE HABITAT"'))}
      <div class="grid-2">${f('Type', `<select class="select" id="cl-type">${CRM.TYPES.map(t => `<option ${t === c.type ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}${f('Téléphone', inp('cl-tel', c.tel, 'tel'))}</div>
      ${f('Email', inp('cl-mail', c.email, 'email'))}
      ${f('Couleur', `<div class="colors" id="cl-colors">${CRM.COLORS.map(k => `<button type="button" class="sw ${k === c.color ? 'on' : ''}" style="background:${k}" data-act="sw-pick" data-v="${k}" aria-label="${k}"></button>`).join('')}</div>`)}
      ${isNew ? `<div class="section-t" style="margin-top:4px">Premier site</div>${f('Adresse', inp('st-adr', '', 'text', 'placeholder="8 RUE DES SOURCES"'))}<div class="grid-2">${f('Code postal', inp('st-cp', '', 'text', 'inputmode="numeric"'))}${f('Ville', inp('st-ville', ''))}</div>` : ''}
      <div class="grid-2" style="margin-top:6px">${isNew || !ivId ? '<button class="btn btn-ghost" data-act="close-sheet">Annuler</button>' : PL.back(ivId)}<button class="btn btn-primary" data-act="client-save" data-id="${isNew ? 'new' : c.id}" data-iv="${ivId || ''}" ${attach ? 'data-attach="1"' : ''}>${ic('check')}Enregistrer</button></div>
      ${isNew ? '' : `<button class="btn btn-danger btn-block btn-sm" style="margin-top:12px" data-act="client-del" data-id="${c.id}">${ic('trash')}Supprimer ce client</button>`}`);
  },
  clientSave(el) {
    const isNew = el.dataset.id === 'new', v = PL.val; const nom = v('cl-nom').trim().toUpperCase();
    if (!nom) return UI.toast('warn', 'Nom du client obligatoire');
    const color = UI._sheet.sh.querySelector('.sw.on')?.dataset.v || CRM.COLORS[0];
    let c;
    if (isNew) {
      if (!v('st-adr').trim() || !v('st-ville').trim()) return UI.toast('warn', 'Adresse et ville du premier site obligatoires');
      c = { id: uid('c'), nom, type: v('cl-type'), tel: v('cl-tel'), email: v('cl-mail'), color, sites: [] }; Store.data.clients.push(c);
      c.sites.push({ id: uid('s'), adresse: v('st-adr').trim().toUpperCase(), cp: v('st-cp').trim(), ville: v('st-ville').trim().toUpperCase(), lat: null, lng: null, label: 'Principale de facturation/livraison/chantier', contacts: [], email: v('cl-mail') });
      CRM.geocode(c.sites[0]);
    } else { c = Store.client(el.dataset.id); Object.assign(c, { nom, type: v('cl-type'), tel: v('cl-tel'), email: v('cl-mail'), color }); }
    Store.save(); Sync.push('client', { id: c.id, nom: c.nom });
    UI.toast('ok', isNew ? 'Client créé' : 'Client modifié', c.nom);
    const ivId = el.dataset.iv;
    if (ivId && el.dataset.attach) { const iv = Store.iv(ivId); PL.patch(iv, { clientId: c.id, siteId: c.sites[0].id }, `Rattachée au nouveau client ${c.nom}`); return PL.refresh(ivId); }
    if (ivId) return PL.refresh(ivId);
    UI.closeSheet(true); App.render(true);
  },
  async clientDel(id) {
    const c = Store.client(id), ivs = Store.data.interventions.filter(i => i.clientId === id);
    if (!await UI.confirm({ title: `Supprimer ${c.nom} ?`, text: ivs.length ? `Ce client a ${ivs.length} intervention(s) (${ivs.filter(i => !isClosed(i)).length} ouverte(s)). Elles seront supprimées avec lui, comptes rendus et photos compris. Cette action est définitive.` : `${c.sites.length} site(s) seront supprimés. Cette action est définitive.`, ok: ivs.length ? `Supprimer client + ${ivs.length} fiche(s)` : 'Supprimer le client', danger: true, icon: 'trash' })) return;
    ivs.forEach(PL.removeIv); Store.data.clients = Store.data.clients.filter(x => x.id !== id);
    Store.save(); Sync.push('client-delete', { id }); UI.toast('ok', 'Client supprimé', c.nom);
    if (/client\//.test(location.hash)) App.go('#/a/clients', true, true); else App.render(true);
  },
  siteForm(cid, sid, ivId) {
    const c = Store.client(cid), isNew = sid === 'new'; const s = isNew ? { adresse: '', cp: '', ville: '', label: '', contacts: [], email: c.email } : c.sites.find(x => x.id === sid);
    const f = PL.fld; const inp = (i, v, t = 'text', x = '') => `<input class="input" id="${i}" type="${t}" value="${esc(v ?? '')}" ${x}>`; const ct = s.contacts?.[0] || {};
    UI.sheet(`<h3>${isNew ? 'Nouveau site' : 'Modifier le site'}</h3><p class="sub">${esc(c.nom)}</p>
      ${f('Adresse', inp('st-adr', s.adresse, 'text', 'autofocus'))}<div class="grid-2">${f('Code postal', inp('st-cp', s.cp, 'text', 'inputmode="numeric"'))}${f('Ville', inp('st-ville', s.ville))}</div>
      ${f('Libellé (résidence, bâtiment…)', inp('st-label', s.label))}<div class="grid-2">${f('Contact sur place', inp('st-ctn', ct.nom))}${f('Téléphone du contact', inp('st-ctt', ct.tel, 'tel'))}</div>
      ${f('Email du site', inp('st-mail', s.email, 'email'))}
      <div class="grid-2">${ivId ? PL.back(ivId) : '<button class="btn btn-ghost" data-act="close-sheet">Annuler</button>'}<button class="btn btn-primary" data-act="site-save" data-c="${cid}" data-s="${sid}" data-iv="${ivId || ''}">${ic('check')}Enregistrer</button></div>
      ${isNew ? '' : `<button class="btn btn-danger btn-block btn-sm" style="margin-top:12px" data-act="site-del" data-c="${cid}" data-s="${sid}">${ic('trash')}Supprimer ce site</button>`}`);
  },
  siteSave(el) {
    const c = Store.client(el.dataset.c), isNew = el.dataset.s === 'new', v = PL.val;
    if (!v('st-adr').trim() || !v('st-ville').trim()) return UI.toast('warn', 'Adresse et ville obligatoires');
    const s = isNew ? { id: uid('s'), lat: null, lng: null } : c.sites.find(x => x.id === el.dataset.s);
    const moved = isNew || s.adresse !== v('st-adr').trim().toUpperCase() || s.ville !== v('st-ville').trim().toUpperCase();
    Object.assign(s, { adresse: v('st-adr').trim().toUpperCase(), cp: v('st-cp').trim(), ville: v('st-ville').trim().toUpperCase(), label: v('st-label'), email: v('st-mail'), contacts: v('st-ctn').trim() ? [{ nom: v('st-ctn').trim().toUpperCase(), tel: v('st-ctt').trim() }] : [] });
    if (isNew) c.sites.push(s); if (moved) CRM.geocode(s);
    Store.save(); Sync.push('client', { id: c.id, site: s.id }); UI.toast('ok', isNew ? 'Site ajouté' : 'Site modifié', `${s.adresse}, ${s.ville}`);
    if (el.dataset.iv) return PL.refresh(el.dataset.iv); UI.closeSheet(true); App.render(true);
  },
  async siteDel(cid, sid) {
    const c = Store.client(cid), s = c.sites.find(x => x.id === sid), ivs = Store.data.interventions.filter(i => i.siteId === sid);
    if (c.sites.length < 2) return UI.toast('warn', 'Un client garde au moins un site', 'Supprimez plutôt le client entier.');
    if (!await UI.confirm({ title: `Supprimer le site ${s.adresse} ?`, text: ivs.length ? `${ivs.length} intervention(s) de ce site seront supprimées avec lui. Action définitive.` : 'Action définitive.', ok: 'Supprimer le site', danger: true, icon: 'trash' })) return;
    ivs.forEach(PL.removeIv); c.sites = c.sites.filter(x => x.id !== sid); Store.save(); Sync.push('client', { id: cid, siteDeleted: sid }); UI.toast('ok', 'Site supprimé'); App.render(true);
  },
  /* Position GPS du site (utile pour la distance à la clôture) : géocodage Nominatim, silencieux si hors ligne */
  async geocode(s) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(`${s.adresse}, ${s.cp} ${s.ville}, France`)}`, { headers: { Accept: 'application/json' } });
      const j = await r.json(); if (j[0]) { s.lat = +j[0].lat; s.lng = +j[0].lon; Store.save(); }
    } catch (e) { /* hors ligne : coordonnées ajoutées plus tard */ }
  }
};
Object.assign(App.actions, {
  'sw-pick'(el) { $$('.sw', el.parentElement).forEach(b => b.classList.toggle('on', b === el)); },
  'close-sheet'() { UI.closeSheet(); }
});
