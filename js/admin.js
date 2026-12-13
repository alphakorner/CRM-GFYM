/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Espace Administrateur : pilotage, fiches, équipes,
   clients & sites, traçabilité des clôtures
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Admin = {
  ivs() { return Store.data.interventions; },
  closures() { return Admin.ivs().filter(i => i.cloture).sort((a, b) => new Date(b.cloture.at) - new Date(a.cloture.at)); },
  alerts() {
    const now = new Date(); const out = [];
    Admin.ivs().forEach(iv => {
      const cl = iv.cloture;
      if (cl && cl.gps !== 'ok' && iv.statut === 'realisee') out.push({ red: true, iv, t: `${iv.numero} clôturée SANS position GPS par ${cl.byName}` });
      if (cl && cl.dist > 1000 && iv.statut === 'realisee') out.push({ red: true, iv, t: `${iv.numero} clôturée à ${fmtDist(cl.dist)} du chantier (${cl.byName})` });
      if (iv.statut === 'en_cours' && iv.debut && (now - new Date(iv.debut)) / 60000 > iv.dureePrevue + 60) out.push({ iv, t: `${iv.numero} en cours depuis ${D.durTxt((now - new Date(iv.debut)) / 60000)} (prévu ${D.dur(iv.dureePrevue)})` });
      if (iv.cr?.suite && iv.cr.suite.type !== 'aucune' && iv.statut === 'realisee') out.push({ iv, t: `${iv.numero} : ${iv.cr.suite.type === 'devis' ? 'devis à faire' : 'retour à prévoir'}${iv.cr.suite.note ? ' — ' + iv.cr.suite.note : ''}` });
      if (iv.statut === 'planifiee' && Fiche.plannedEnd(iv) < now) out.push({ iv, t: `${iv.numero} planifiée le ${D.frhm(new Date(iv.planifie))} non démarrée` });
    });
    return out;
  },

  /* ── 1. Vue globale & suivi des clôtures ───────────────────────── */
  vue() {
    const now = new Date(); const all = Admin.ivs();
    const enCours = all.filter(i => i.statut === 'en_cours').length;
    const closedToday = all.filter(i => i.cloture && D.same(new Date(i.cloture.at), now)).length;
    const attente = all.filter(i => i.statut === 'realisee').length;
    const todayIvs = all.filter(i => D.same(new Date(i.planifie), now)).length;
    const feed = Admin.closures().slice(0, 8);
    const alerts = Admin.alerts();
    const h = now.getHours();
    return {
      top: Admin.top('Vue globale', `<span class="live-tag">Temps réel</span>`),
      html: `<div class="view-inner wide">
        <div class="page-h"><div><h1 data-metal-text>${h < 18 ? 'Bonjour' : 'Bonsoir'} ${esc(Session.user.prenom)}</h1><p>${D.long(now)} · ${todayIvs} intervention(s) planifiée(s) aujourd'hui</p></div>
          <button class="btn btn-primary" data-go="#/a/edit/new" data-metal="chromatic">${ic('plus')}Créer une intervention</button></div>
        <div class="kpis stagger">
          ${Admin.kpi('Total interventions', all.length, 'Toutes périodes', 'layers', 'var(--accent)', 'all')}
          ${Admin.kpi('En cours', enCours, 'Sur le terrain maintenant', 'van', 'var(--run)', 'en_cours')}
          ${Admin.kpi("Clôturées aujourd'hui", closedToday, 'Avec qui / quand / où', 'check', 'var(--done)', 'today_closed')}
          ${Admin.kpi('En attente de validation', attente, 'À contrôler par la direction', 'shield', 'var(--valid)', 'realisee')}
        </div>
        <div class="grid-main">
          <div class="panel glass"><div class="panel-h"><h3>Flux des clôtures</h3><span class="live-tag"><span data-orb="listening" data-size="20"></span>En direct</span></div>
            <div id="feed">${feed.map(iv => Admin.feedItem(iv)).join('') || '<div class="empty">Aucune clôture pour le moment.</div>'}</div>
            <button class="btn btn-ghost btn-block" data-act="af-preset" data-p="closed">Voir toutes les clôtures</button></div>
          <div>
            <div class="panel glass" style="margin-bottom:14px"><div class="panel-h"><h3>Carte des clôtures & sites</h3></div>${Admin.map()}</div>
            <div class="panel glass" style="margin-bottom:14px"><div class="panel-h"><h3>Alertes</h3><span class="badge ${alerts.length ? 'st-en_cours' : 'st-realisee'}">${alerts.length}</span></div>
              ${alerts.slice(0, 6).map(a => `<button class="alert ${a.red ? 'red' : ''}" data-go="#/a/fiche/${a.iv.id}">${ic('alert')}<span>${esc(a.t)}</span></button>`).join('') || '<p style="color:var(--text-3)">Aucune anomalie détectée.</p>'}</div>
            <div class="panel glass"><div class="panel-h"><h3>Équipes aujourd'hui</h3></div>
              ${Store.ouvriers().map(u => { const t = all.filter(i => i.equipe.includes(u.id) && D.same(new Date(i.planifie), now)); const run = t.find(i => i.statut === 'en_cours');
                return `<button class="lg" style="width:100%;text-align:left" data-go="#/a/equipe/${u.id}">${UI.av(u, 'av')}<span style="flex:1;min-width:0"><b style="display:block">${esc(u.nom)}</b><span style="color:var(--text-3);font-size:.86em">${run ? `<span class="live-dot"></span>${esc(Fiche.ctx(run).st.ville)} · ${esc(run.numero)}` : `${t.filter(isClosed).length}/${t.length} clôturée(s)`}</span></span>${ic('right')}</button>`; }).join('')}</div>
          </div>
        </div>
      </div>`
    };
  },
  kpi(label, val, sub, icon, color, preset) {
    return `<button class="kpi glass" style="--c:${color}" data-act="af-preset" data-p="${preset}" ${preset === 'en_cours' ? 'data-beam="md" data-fx-block' : ''}><small>${ic(icon)}${label}</small><b data-metal-text>${val}</b><span>${sub}</span></button>`;
  },
  feedItem(iv) {
    const cl = iv.cloture; const u = Store.user(cl.by); const { c, st } = Fiche.ctx(iv);
    return `<button class="feed-item ${App.state.freshId === iv.id ? 'fresh' : ''}" data-go="#/a/fiche/${iv.id}">${UI.av(u)}
      <div class="t"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="flex:1;min-width:0">${esc(c.nom)} — ${esc(st.ville)}</b>${badge(iv.statut)}</div>
        <div class="www">
          <div><i>Qui</i><span>${esc(cl.byName)} · <span class="num">${esc(cl.byCode.split('_')[0])}</span></span></div>
          <div><i>Quand</i><span><span class="num">${D.fr(new Date(cl.at))} ${D.hms(new Date(cl.at))}</span> <span style="color:var(--text-3);white-space:nowrap">· ${D.ago(new Date(cl.at))}</span></span></div>
          <div><i>Où</i>${cl.gps === 'ok' ? `<span>${geoTag(cl.lat, cl.lng, { by: cl.by, who: cl.byName, addr: cl.addr, acc: cl.acc })}<br><span style="color:var(--text-3)">${fmtDist(cl.dist)} du site</span></span>` : '<span style="color:var(--danger);font-weight:700">Position non transmise</span>'}</div>
        </div></div></button>`;
  },
  /* Carte vectorielle hors-ligne (Bas-Rhin) */
  map() {
    const B = { n: 49.0, s: 48.45, w: 7.0, e: 7.95 }, W = 400, H = 420;
    const P = (lat, lng) => [((lng - B.w) / (B.e - B.w) * W).toFixed(1), ((B.n - lat) / (B.n - B.s) * H).toFixed(1)];
    const towns = [['Strasbourg', 48.5734, 7.7521, 1], ['Sarre-Union', 48.9406, 7.0903], ['Saverne', 48.7414, 7.3622], ['Haguenau', 48.8156, 7.7906], ['Molsheim', 48.542, 7.492], ['Obernai', 48.4627, 7.4819]];
    const rhin = [[48.45, 7.66], [48.5, 7.73], [48.56, 7.80], [48.62, 7.83], [48.68, 7.88], [48.76, 7.95]].map(p => P(...p).join(',')).join(' ');
    const a4 = [[48.5734, 7.7521], [48.66, 7.55], [48.7414, 7.3622], [48.85, 7.2], [48.9406, 7.0903]].map(p => P(...p).join(',')).join(' ');
    const sites = Store.data.clients.flatMap(c => c.sites.map(s => ({ ...s, c })));
    const now = new Date(); const mon = D.monday(D.addDays(now, -7));
    const cls = Admin.closures().filter(i => i.cloture.gps === 'ok' && new Date(i.cloture.at) >= mon);
    return `<div class="map"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte des clôtures">
      <defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(255,255,255,.04)"/></pattern></defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <polyline points="${rhin}" fill="none" stroke="rgba(94,162,255,.45)" stroke-width="6" stroke-linecap="round"/>
      <text x="${P(48.66, 7.9)[0] - 8}" y="${P(48.66, 7.9)[1]}" fill="rgba(94,162,255,.7)" font-size="11" font-weight="700" transform="rotate(-62 ${P(48.66, 7.9).join(' ')})">RHIN</text>
      <polyline points="${a4}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="2" stroke-dasharray="6 6"/>
      ${towns.map(([n, la, ln, big]) => { const [x, y] = P(la, ln); return `<circle cx="${x}" cy="${y}" r="${big ? 5 : 3}" fill="rgba(255,255,255,.35)"/><text x="${+x + 8}" y="${+y - 8}" fill="rgba(255,255,255,.55)" font-size="${big ? 13 : 11}" font-weight="700">${n}</text>`; }).join('')}
      ${sites.map(s => { const [x, y] = P(s.lat, s.lng); return `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" rx="2" fill="none" stroke="${s.c.color}" stroke-width="2" opacity=".8"><title>${esc(s.c.nom)} — ${esc(s.adresse)}</title></rect>`; }).join('')}
      ${cls.map(iv => { const u = Store.user(iv.cloture.by); const [x, y] = P(iv.cloture.lat, iv.cloture.lng); const today = D.same(new Date(iv.cloture.at), now);
        return `<g class="pin" data-go="#/a/fiche/${iv.id}">${today ? `<circle class="halo" cx="${x}" cy="${y}" r="9" fill="${u.color}"/>` : ''}<circle cx="${x}" cy="${y}" r="${today ? 7 : 5}" fill="${u.color}" stroke="#05070d" stroke-width="2"><title>${esc(iv.numero)} · ${esc(u.nom)} · ${D.frhms(new Date(iv.cloture.at))}</title></circle></g>`; }).join('')}
    </svg></div>
    <div class="map-legend">${Store.ouvriers().map(u => `<span><i class="dot" style="background:${u.color}"></i>${esc(u.prenom)}</span>`).join('')}<span><i class="dot" style="border:2px solid var(--text-3);border-radius:2px"></i>Sites clients</span></div>`;
  },
  top(title, extra = '') {
    return `<div class="topbar"><h2>${esc(title)}</h2>${extra}<button class="icon-btn" data-act="admin-menu" aria-label="Menu et raccourcis">${ic('menu')}</button><button class="icon-btn" data-act="refresh-admin" aria-label="Actualiser">${ic('refresh')}</button></div>`;
  },

  /* ── 2. Planning & fiches ──────────────────────────────────────── */
  filtered() {
    const f = App.state.af; const now = new Date(); const mon = D.monday(now);
    return Admin.ivs().filter(iv => {
      const p = new Date(iv.planifie); const { c, st } = Fiche.ctx(iv);
      if (f.statut === 'closed') { if (!iv.cloture) return false; }
      else if (f.statut === 'urgence') { if (!(iv.drapeaux || []).includes('urgence') || isClosed(iv)) return false; }
      else if (f.statut === 'today_closed') { if (!iv.cloture || !D.same(new Date(iv.cloture.at), now)) return false; }
      else if (f.statut !== 'all' && iv.statut !== f.statut) return false;
      if (f.periode === 'today' && !D.same(p, now)) return false;
      if (f.periode === 'week' && (p < mon || p >= D.addDays(mon, 7))) return false;
      if (f.periode === 'last' && (p < D.addDays(mon, -7) || p >= mon)) return false;
      if (f.periode === 'next' && (p < D.addDays(mon, 7) || p >= D.addDays(mon, 14))) return false;
      if (f.ouvrier !== 'all' && !iv.equipe.includes(f.ouvrier)) return false;
      if (f.client !== 'all' && iv.clientId !== f.client) return false;
      if (f.ville !== 'all' && st.ville !== f.ville) return false;
      if (f.q) { const q = f.q.toLowerCase(); const hay = [iv.numero, iv.si, iv.categorie, iv.description, c.nom, st.adresse, st.ville, iv.logement?.locataire, ...iv.equipe.map(id => Store.user(id)?.nom)].join(' ').toLowerCase(); if (!hay.includes(q)) return false; }
      return true;
    }).sort((a, b) => new Date(b.planifie) - new Date(a.planifie));
  },
  fiches() {
    const f = App.state.af; const list = Admin.filtered();
    const villes = [...new Set(Store.data.clients.flatMap(c => c.sites.map(s => s.ville)))];
    const chips = [['all', 'Toutes'], ['planifiee', 'Planifiées'], ['en_cours', 'En cours'], ['realisee', 'À valider'], ['cloturee', 'Clôturées'], ['closed', 'Avec clôture GPS'], ['urgence', 'Urgences']];
    const sel = (id, v, opts) => `<select class="select" data-af="${id}">${opts.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const who = (iv) => iv.equipe.map(id => Store.user(id)).filter(Boolean).map(u => `<span class="who">${UI.av(u)}${esc(u.nom)}</span>`).join('');
    const clo = (iv) => iv.cloture ? `<span class="num" style="font-size:.85em">${D.frhm(new Date(iv.cloture.at))}</span><br><span style="font-size:.8em;color:${iv.cloture.gps === 'ok' ? 'var(--cyan)' : 'var(--danger)'}">${iv.cloture.gps === 'ok' ? fmtGps(iv.cloture.lat, iv.cloture.lng, 4) + ' (' + (iv.cloture.addr || geoAddr(iv.cloture.lat, iv.cloture.lng) || '—') + ')' : 'Sans GPS'}</span>` : '<span style="color:var(--text-3)">—</span>';
    return {
      top: Admin.top('Planning & fiches'),
      html: `<div class="view-inner wide">
        <div class="page-h"><div><h1 data-metal-text>Fiches d'intervention</h1><p>${list.length} fiche(s) · le crayon ✏️ permet de modifier ou rouvrir toute fiche, même clôturée</p></div>
          <button class="btn btn-primary" data-go="#/a/edit/new" data-metal="chromatic">${ic('plus')}Créer une intervention</button></div>
        <div style="display:flex;justify-content:flex-end;margin:-8px 0 10px"><button class="btn btn-ghost btn-sm" data-act="csv">${ic('doc')}Exporter (Excel / CSV)</button></div>
        <div class="filters">${chips.map(([k, l]) => `<button class="chip ${f.statut === k ? 'on' : ''}" data-act="af-statut" data-v="${k}">${l}</button>`).join('')}</div>
        <div class="filter-bar">
          <div class="input-wrap"><input class="input" data-af="q" value="${esc(f.q)}" placeholder="Rechercher : n°, client, adresse, locataire…" type="search"><span class="icon-btn" style="pointer-events:none">${ic('search')}</span></div>
          ${sel('periode', f.periode, [['all', 'Toutes dates'], ['today', "Aujourd'hui"], ['week', 'Cette semaine'], ['last', 'Semaine dernière'], ['next', 'Semaine prochaine']])}
          ${sel('ouvrier', f.ouvrier, [['all', 'Tous les ouvriers'], ...Store.ouvriers().map(u => [u.id, u.nom])])}
          ${sel('client', f.client, [['all', 'Tous les clients'], ...Store.data.clients.map(c => [c.id, c.nom])])}
          ${sel('ville', f.ville, [['all', 'Toutes communes'], ...villes.map(v => [v, v])])}
        </div>
        <div class="tbl-wrap"><table class="table"><thead><tr><th>N° / Date</th><th>Client & adresse</th><th>Ouvrier</th><th>Statut</th><th>Clôture (quand / où)</th><th></th></tr></thead><tbody>
          ${list.map(iv => { const { c, st } = Fiche.ctx(iv); return `<tr data-go="#/a/fiche/${iv.id}">
            <td><b class="num">${esc(iv.numero)}</b><div class="sub num">${D.frhm(new Date(iv.planifie))}</div></td>
            <td><b>${esc(c.nom)}</b><div class="sub">${esc(st.adresse)}, ${esc(st.ville)} · ${esc(iv.categorie)}</div></td>
            <td>${who(iv)}</td><td>${badge(iv.statut)}</td><td>${clo(iv)}</td>
            <td style="text-align:right"><button class="icon-btn edit" data-go="#/a/edit/${iv.id}" aria-label="Modifier ${esc(iv.numero)}">${ic('pencil')}</button></td></tr>`; }).join('')}
        </tbody></table></div>
        <div class="cards-wrap stagger">${list.map(iv => { const { c, st } = Fiche.ctx(iv); return `
          <div class="acard glass s-${iv.statut}" data-go="#/a/fiche/${iv.id}" role="button" tabindex="0">
            <div class="f1"><div class="l1">${badge(iv.statut)}<span class="idtag">${esc(iv.numero)}</span></div>
              <b>${esc(c.nom)} — ${esc(st.ville)}</b><div class="sub">${esc(st.adresse)} · ${esc(iv.categorie)}</div>
              <div class="sub num">${D.frhm(new Date(iv.planifie))} · ${iv.equipe.map(id => esc(Store.user(id)?.nom)).join(', ')}</div>
              ${iv.cloture ? `<div class="sub" style="color:${iv.cloture.gps === 'ok' ? 'var(--cyan)' : 'var(--danger)'}">Clôturée ${D.frhm(new Date(iv.cloture.at))} · ${iv.cloture.gps === 'ok' ? fmtGps(iv.cloture.lat, iv.cloture.lng, 4) + (iv.cloture.addr ? ' (' + esc(iv.cloture.addr) + ')' : '') : 'sans GPS'}</div>` : ''}</div>
            <button class="icon-btn edit" data-go="#/a/edit/${iv.id}" aria-label="Modifier ${esc(iv.numero)}">${ic('pencil')}</button></div>`; }).join('') || `<div class="empty">${ic('search')}<b>Aucune fiche</b>Modifiez les filtres.</div>`}</div>
      </div>`,
      fab: `<button class="btn btn-primary fab" data-go="#/a/edit/new">${ic('plus')}Créer</button>`
    };
  },

  /* ── Fiche de contrôle admin ───────────────────────────────────── */
  fiche(id) {
    const iv = Store.iv(id); if (!iv) return App.notFound();
    const closed = isClosed(iv);
    const actions = iv.statut === 'realisee'
      ? `<div class="grid-2"><button class="btn btn-ghost" data-go="#/a/edit/${iv.id}">${ic('pencil')}Corriger</button><button class="btn btn-success" data-act="validate" data-id="${iv.id}">${ic('shield')}Valider</button></div>`
      : `<div class="grid-2"><button class="btn btn-ghost" data-act="pdf" data-id="${iv.id}">${ic('pdf')}PDF</button><button class="btn btn-primary" data-go="#/a/edit/${iv.id}">${ic('pencil')}Modifier</button></div>`;
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>Fiche de contrôle</h2>
        <button class="icon-btn edit" data-go="#/a/edit/${iv.id}" aria-label="Modifier (admin)">${ic('pencil')}</button>
        <button class="icon-btn" data-act="admin-more" data-id="${iv.id}" aria-label="Options">${ic('more')}</button></div>`,
      html: `<div class="view-inner wide"><div class="two-col"><div>
        ${closed ? `<div class="ro-banner">${ic('lock')}<span>Fiche clôturée — verrouillée pour l'ouvrier. Vous seul pouvez la modifier ou la rouvrir.</span></div>` : ''}
        ${Fiche.hero(iv)}
        ${Fiche.trace(iv)}
        ${iv.cr ? `<div class="section-t">Compte rendu complet</div>${Fiche.crReadonly(iv)}` : `<div class="glass card" style="margin-bottom:12px;color:var(--text-2)">${ic('info').replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Compte rendu non encore rempli par l'ouvrier.</div>`}
        </div><div>
        <div class="section-t" style="margin-top:0">Détails de la fiche</div>
        ${Fiche.body(iv)}
        </div></div>
        <div class="sticky-actions" style="max-width:760px;margin-left:auto;margin-right:auto">${actions}</div>
      </div>`
    };
  },

  /* ── Création / édition (crayon admin) ─────────────────────────── */
  edit(id) {
    const isNew = id === 'new'; const pre = isNew ? (App.state.prefill || {}) : {}; if (!isNew) App.state.prefill = null;
    const now = new Date(); now.setMinutes(0, 0, 0); now.setHours(now.getHours() + 1);
    const iv = isNew ? { numero: '(nouveau)', si: 'SI' + (21200 + Math.floor(Math.random() * 700)), categorie: pre.categorie || CATEGORIES[0], description: pre.description || '', clientId: pre.siteId ? pre.clientId : (Store.client(pre.clientId) || Store.data.clients[0]).id, siteId: pre.siteId || (Store.client(pre.clientId) || Store.data.clients[0]).sites[0].id, statut: 'planifiee', planifie: pre.planifie || now.toISOString(), dureePrevue: 60, drapeaux: [], communs: { EBER: false, GF2: false, SAS: false }, logement: { type: 'LOGEMENT OCCUPE', locataire: '', etage: '', porte: '' }, equipe: pre.equipe || [Store.ouvriers()[0].id] } : Store.iv(id);
    if (!iv) return App.notFound();
    const p = new Date(iv.planifie); const lg = iv.logement || {}; const cr = iv.cr;
    const allSites = Store.data.clients.flatMap(c => c.sites.map(s => ({ c, s })));
    const f = (lbl, html, cls = '') => `<div class="field ${cls}"><label class="label">${lbl}</label>${html}</div>`;
    const inp = (n, v, t = 'text', x = '') => `<input class="input" name="${n}" type="${t}" value="${esc(v ?? '')}" ${x}>`;
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>${isNew ? 'Nouvelle intervention' : 'Modifier ' + esc(iv.numero)}</h2><span class="icon-btn edit on">${ic('pencil')}</span></div>`,
      html: `<div class="view-inner"><form id="ivform" data-id="${isNew ? 'new' : iv.id}" autocomplete="off">
        ${!isNew && isClosed(iv) ? `<div class="ro-banner edit">${ic('unlock')}<span>Fiche clôturée — modification administrateur. Chaque changement est tracé dans l'historique.</span></div>` : ''}
        <div class="glass card" style="margin-bottom:12px"><div class="section-t" style="margin-top:0">Intervention</div><div class="edit-grid">
          ${f('Client & site', `<select class="select" name="site">${Store.data.clients.map(c => `<optgroup label="${esc(c.nom)}">${c.sites.map(s => `<option value="${c.id}|${s.id}" ${s.id === iv.siteId ? 'selected' : ''}>${esc(c.nom)} — ${esc(s.adresse)}, ${esc(s.ville)}</option>`).join('')}</optgroup>`).join('')}</select>`, 'full')}
          ${f('Catégorie', `<select class="select" name="categorie">${[...new Set([iv.categorie, ...CATEGORIES])].map(x => `<option ${x === iv.categorie ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`)}
          ${f('Statut', `<select class="select" name="statut">${Object.entries(STATUTS).map(([k, s]) => `<option value="${k}" ${k === iv.statut ? 'selected' : ''}>${s.label}</option>`).join('')}</select>`)}
          ${f('Description de l\'intervention', `<textarea class="textarea" name="description" placeholder="Travaux à réaliser, consignes d'accès…">${esc(iv.description)}</textarea>`, 'full')}
          ${f('Date', inp('date', D.ymd(p), 'date'))}${f('Heure', inp('heure', D.hm(p), 'time'))}
          ${f('Durée prévue (minutes)', inp('duree', iv.dureePrevue, 'number', 'min="15" step="15"'))}${f('SI', inp('si', iv.si))}
          ${f('Équipe', `<div class="checks">${Store.ouvriers().map(u => `<label class="check"><input type="checkbox" name="equipe" value="${u.id}" ${iv.equipe.includes(u.id) ? 'checked' : ''}><span>${esc(u.code)}</span></label>`).join('')}</div>`, 'full')}
          ${f('Drapeaux', `<div class="flags">${DRAPEAUX.map(d => `<label class="chip ${iv.drapeaux.includes(d.id) ? 'on' : ''}"><input type="checkbox" class="sr" name="flag" value="${d.id}" ${iv.drapeaux.includes(d.id) ? 'checked' : ''}>${d.label}</label>`).join('')}</div>`, 'full')}
        </div></div>
        <div class="glass card" style="margin-bottom:12px"><div class="section-t" style="margin-top:0">Informations complémentaires</div><div class="edit-grid">
          ${f('Chantier commun', `<div class="checks">${['EBER', 'GF2', 'SAS'].map(k => `<label class="check"><input type="checkbox" name="commun" value="${k}" ${iv.communs[k] ? 'checked' : ''}><span>Commun ${k}</span></label>`).join('')}</div>`, 'full')}
          ${f('Type de logement', `<select class="select" name="lgt">${['LOGEMENT OCCUPE', 'LOGEMENT VACANT', 'PARTIES COMMUNES', 'MAISON INDIVIDUELLE', 'LOCAL PROFESSIONNEL'].map(o => `<option ${o === lg.type ? 'selected' : ''}>${o}</option>`).join('')}</select>`)}
          ${f('Nom du locataire', inp('loc', lg.locataire))}${f('Étage', inp('etage', lg.etage))}${f('N° porte', inp('porte', lg.porte))}
        </div></div>
        ${cr ? `<div class="glass card" style="margin-bottom:12px"><div class="section-t" style="margin-top:0">Compte rendu (correction admin)</div><div class="edit-grid">
          ${f('Domaine', `<select class="select" name="cr_dom">${DOMAINES.map(d => `<option ${d.id === cr.domaine ? 'selected' : ''}>${d.id}</option>`).join('')}</select>`)}
          ${f('Heures notées', inp('cr_h', cr.heures, 'number', 'step="0.5" min="0"'))}
          ${f('Travaux réalisés', `<textarea class="textarea" name="cr_trav">${esc(cr.travaux)}</textarea>`, 'full')}
          ${f('Nom du signataire', inp('cr_sign', cr.signataire))}
          ${f('Paiement à récupérer (€, 0 = non)', inp('cr_pay', cr.paiement?.oui ? cr.paiement.montant : 0, 'number', 'step="0.01" min="0"'))}
        </div></div>` : ''}
        <div class="sticky-actions no-nav-fix">
          ${!isNew && isClosed(iv) ? `<button type="button" class="btn btn-ghost btn-block" data-act="reopen" data-id="${iv.id}">${ic('reopen')}Rouvrir la fiche pour l'ouvrier</button>` : ''}
          <button type="submit" class="btn btn-primary btn-xl btn-block">${ic('check')}${isNew ? 'Créer l\'intervention' : 'Enregistrer les modifications'}</button></div>
      </form></div>`
    };
  },
  saveForm(form) {
    const fd = new FormData(form); const id = form.dataset.id; const isNew = id === 'new';
    const [cid, sid] = fd.get('site').split('|');
    const desc = (fd.get('description') || '').trim();
    if (!desc) { UI.toast('warn', 'Description obligatoire'); form.description.focus(); return; }
    const equipe = fd.getAll('equipe'); if (!equipe.length) { UI.toast('warn', 'Choisissez au moins un ouvrier'); return; }
    const p = new Date(fd.get('date') + 'T' + fd.get('heure'));
    const iv = isNew ? { id: uid('iv'), numero: Store.nextNumero(), pieces: [], historique: [], cr: null, cloture: null, validation: null, debut: null, fin: null, createdAt: new Date().toISOString(), createdBy: Session.user.id } : Store.iv(id);
    const before = JSON.stringify({ c: iv.clientId, s: iv.siteId, cat: iv.categorie, d: iv.description, p: iv.planifie, du: iv.dureePrevue, e: iv.equipe, st: iv.statut, cr: iv.cr });
    const prevStatut = iv.statut;
    Object.assign(iv, { clientId: cid, siteId: sid, categorie: fd.get('categorie'), statut: fd.get('statut'), description: desc, planifie: p.toISOString(), dureePrevue: +fd.get('duree') || 60, si: fd.get('si'), equipe,
      drapeaux: fd.getAll('flag'), communs: { EBER: fd.getAll('commun').includes('EBER'), GF2: fd.getAll('commun').includes('GF2'), SAS: fd.getAll('commun').includes('SAS') },
      logement: { type: fd.get('lgt'), locataire: fd.get('loc'), etage: fd.get('etage'), porte: fd.get('porte') } });
    if (iv.cr && fd.has('cr_trav')) {
      const pay = parseFloat(fd.get('cr_pay')) || 0;
      Object.assign(iv.cr, { domaine: fd.get('cr_dom'), heures: parseFloat(fd.get('cr_h')) || 0, travaux: fd.get('cr_trav'), signataire: fd.get('cr_sign'), paiement: { ...iv.cr.paiement, oui: pay > 0, montant: pay } });
    }
    if (isNew) { Store.data.interventions.push(iv); Store.log(iv, 'Fiche créée et planifiée par la direction'); }
    else {
      if (isClosed({ statut: prevStatut }) && !isClosed(iv)) Admin.reopenData(iv);
      if (prevStatut !== 'cloturee' && iv.statut === 'cloturee') iv.validation = { by: Session.user.id, byName: Session.user.nom, at: new Date().toISOString() };
      const after = JSON.stringify({ c: iv.clientId, s: iv.siteId, cat: iv.categorie, d: iv.description, p: iv.planifie, du: iv.dureePrevue, e: iv.equipe, st: iv.statut, cr: iv.cr });
      Store.log(iv, before === after ? 'Fiche vérifiée par l\'administrateur' : `Fiche modifiée par l'administrateur${prevStatut !== iv.statut ? ` (statut : ${STATUTS[prevStatut].label} → ${STATUTS[iv.statut].label})` : ''}`);
    }
    App.state.prefill = null; Sync.push('intervention', { id: iv.id, numero: iv.numero, statut: iv.statut });
    UI.toast('ok', isNew ? 'Intervention créée' : 'Fiche enregistrée', `${iv.numero} · ${iv.equipe.map(x => Store.user(x)?.nom).join(', ')}`);
    App.go('#/a/fiche/' + iv.id, true, true);
  },
  reopenData(iv) {
    if (iv.cloture) { iv.cloturesPrec = [...(iv.cloturesPrec || []), { ...iv.cloture, cr: iv.cr }]; }
    if (iv.cr) iv.crDraft = JSON.parse(JSON.stringify({ ...iv.cr, paiement: { ...iv.cr.paiement } }));
    iv.cloture = null; iv.cr = null; iv.validation = null; iv.fin = null;
    if (iv.statut === 'realisee' || iv.statut === 'cloturee') iv.statut = 'en_cours';
    Store.log(iv, 'Fiche rouverte par l\'administrateur — de nouveau modifiable par l\'ouvrier');
  },

  /* ── 3. Équipes & géolocalisation ──────────────────────────────── */
  equipes() {
    const now = new Date();
    return {
      top: Admin.top('Équipes & géolocalisation'),
      html: `<div class="view-inner wide"><div class="page-h"><div><h1 data-metal-text>Équipes</h1><p>${Store.ouvriers().length} techniciens · dernière position connue = lieu de la dernière clôture</p></div></div>
        <div class="team-grid stagger">${Store.ouvriers().map(u => {
          const mine = Admin.ivs().filter(i => i.equipe.includes(u.id)); const today = mine.filter(i => D.same(new Date(i.planifie), now));
          const last = mine.filter(i => i.cloture).sort((a, b) => new Date(b.cloture.at) - new Date(a.cloture.at))[0];
          const run = mine.find(i => i.statut === 'en_cours');
          return `<button class="tcard glass" data-go="#/a/equipe/${u.id}"><div class="top">${UI.av(u)}<div style="flex:1;min-width:0"><b style="font-size:1.08em">${esc(u.nom)}</b><div class="num" style="color:var(--text-3);font-size:.82em">${esc(u.code)}</div><div style="color:var(--text-2);font-size:.86em">${esc(u.metier)}</div></div>${run ? '<span class="badge st-en_cours">Sur site</span>' : ''}</div>
            <div class="mini-stats"><div><b>${today.length}</b><small>Aujourd'hui</small></div><div><b>${today.filter(isClosed).length}</b><small>Clôturées</small></div><div><b>${mine.filter(i => i.cloture).length}</b><small>Total clôt.</small></div></div>
            <div class="last">${ic('pin')}<span>${last ? `Dernière clôture ${D.ago(new Date(last.cloture.at))} — ${esc(Fiche.ctx(last).st.ville)}<br>${last.cloture.gps === 'ok' ? `${geoTag(last.cloture.lat, last.cloture.lng, { by: last.cloture.by, who: last.cloture.byName, addr: last.cloture.addr, compact: true })}` : '<span style="color:var(--danger)">sans position GPS</span>'}` : 'Aucune clôture'}</span></div></button>`;
        }).join('')}</div></div>`
    };
  },
  equipe(id) {
    const u = Store.user(id); if (!u) return App.notFound(); const now = new Date();
    const mine = Admin.ivs().filter(i => i.equipe.includes(u.id));
    const today = mine.filter(i => D.same(new Date(i.planifie), now)).sort((a, b) => new Date(a.planifie) - new Date(b.planifie));
    const hist = mine.filter(i => i.cloture).sort((a, b) => new Date(b.cloture.at) - new Date(a.cloture.at));
    const last = hist.find(i => i.cloture.gps === 'ok');
    const acts = Store.data.activites.filter(a => a.userId === u.id).sort((a, b) => new Date(b.debut) - new Date(a.debut)).slice(0, 8);
    const run = Store.data.running[u.id];
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>${esc(u.nom)}</h2><a class="icon-btn" href="tel:${u.tel.replace(/\s/g, '')}" aria-label="Appeler">${ic('phone')}</a></div>`,
      html: `<div class="view-inner wide"><div class="two-col"><div>
        <div class="profile glass">${UI.av(u)}<div><h3>${esc(u.nom)}</h3><code>${esc(u.code)}</code><div style="color:var(--text-2);font-size:.9em">${esc(u.metier)} · ${esc(u.tel)}${u.vehicule ? ' · ' + esc(u.vehicule) : ''}</div>${run ? `<div style="color:var(--run);font-weight:700;margin-top:4px"><span class="live-dot"></span>${esc(ACT_TYPES[run.type].label)} depuis ${D.hm(new Date(run.debut))}</div>` : ''}</div></div>
        <div class="section-t">Interventions du jour</div>
        ${today.map(iv => { const { c, st } = Fiche.ctx(iv); return `<button class="acard glass s-${iv.statut}" data-go="#/a/fiche/${iv.id}"><div class="f1"><div class="l1">${badge(iv.statut)}<span class="idtag">${D.hm(new Date(iv.planifie))}</span></div><b>${esc(c.nom)} — ${esc(st.ville)}</b><div class="sub">${esc(st.adresse)} · ${esc(iv.categorie)}</div></div></button>`; }).join('') || '<p style="color:var(--text-3)">Aucune intervention aujourd\'hui.</p>'}
        <div class="section-t">Historique des clôtures</div>
        <div class="glass card" style="padding:6px 16px">${hist.map(iv => `<button class="lg" style="width:100%;text-align:left" data-go="#/a/fiche/${iv.id}"><span style="flex:1;min-width:0"><b class="num">${esc(iv.numero)}</b> · ${esc(Fiche.ctx(iv).c.nom)}<br><span style="color:var(--text-3);font-size:.86em" class="num">${D.frhms(new Date(iv.cloture.at))}</span></span>
          <span style="text-align:right;font-size:.85em">${iv.cloture.gps === 'ok' ? `${geoTag(iv.cloture.lat, iv.cloture.lng, { by: iv.cloture.by, who: iv.cloture.byName, addr: iv.cloture.addr, compact: true })}<br><span style="color:var(--text-3)">${fmtDist(iv.cloture.dist)} du site</span>` : '<span style="color:var(--danger);font-weight:700">Sans GPS</span>'}</span></button>`).join('') || '<p style="color:var(--text-3);padding:10px 0">Aucune clôture.</p>'}</div>
        </div><div>
        <div class="panel glass" style="margin-bottom:14px"><div class="panel-h"><h3>Dernière position (lieu de clôture)</h3></div>
          ${last ? `<div class="tbox"><small>${D.frhms(new Date(last.cloture.at))} · ${esc(last.numero)}</small>${geoTag(last.cloture.lat, last.cloture.lng, { by: last.cloture.by, who: last.cloture.byName, addr: last.cloture.addr, acc: last.cloture.acc, dec: 5 })}
            <a class="btn btn-primary btn-block" style="margin-top:12px" href="${mapsUrl(last.cloture.lat, last.cloture.lng)}" target="_blank" rel="noopener">${ic('pin')}Voir sur la carte</a></div>` : '<p style="color:var(--text-3)">Aucune position enregistrée.</p>'}</div>
        <div class="panel glass"><div class="panel-h"><h3>Activités déclarées</h3></div>
          ${acts.map(a => { const t = ACT_TYPES[a.type]; return `<div class="lg"><span class="ai" style="width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:${t.bg};color:${t.c}">${ic(t.ic).replace('<svg', '<svg width="18" height="18"')}</span><span style="flex:1;min-width:0"><b>${t.label}</b><br><span style="color:var(--text-3);font-size:.85em">${esc(a.note || '')}</span></span><span class="num" style="font-size:.85em;text-align:right">${D.fr(new Date(a.debut))}<br>${D.hm(new Date(a.debut))}–${a.fin ? D.hm(new Date(a.fin)) : '…'}</span></div>`; }).join('') || '<p style="color:var(--text-3)">Aucune activité.</p>'}</div>
        </div></div></div>`
    };
  },

  /* ── 4. Clients & sites ────────────────────────────────────────── */
  clients() {
    return {
      top: Admin.top('Clients & sites'),
      html: `<div class="view-inner wide"><div class="page-h"><div><h1 data-metal-text>Clients & sites</h1><p>Bailleurs, syndics et particuliers · historique par adresse et par logement</p></div><button class="btn btn-primary btn-sm" data-act="client-edit" data-id="new">${ic('plus')}Nouveau client</button></div>
        <div class="stagger">${Store.data.clients.map(c => { const n = Admin.ivs().filter(i => i.clientId === c.id); return `<div class="crow">
          <button class="client-row glass" data-go="#/a/client/${c.id}"><span class="logo" style="background:${c.color}22;color:${c.color}">${esc(initials(c.nom))}</span>
            <span style="flex:1;min-width:0"><b style="display:block;font-size:1.05em">${esc(c.nom)}</b><span style="color:var(--text-3);font-size:.88em">${esc(c.type)} · ${c.sites.length} site(s) · ${n.length} intervention(s)</span></span>
            <span style="text-align:right"><span class="badge st-en_cours" style="${n.some(i => !isClosed(i)) ? '' : 'display:none'}">${n.filter(i => !isClosed(i)).length} ouverte(s)</span></span>${ic('right')}</button><button class="icon-btn glass crow-m" data-act="client-menu" data-id="${c.id}" aria-label="Actions sur le client">${ic('more')}</button></div>`; }).join('')}</div></div>`
    };
  },
  client(id) {
    const c = Store.client(id); if (!c) return App.notFound();
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>${esc(c.nom)}</h2><a class="icon-btn" href="mailto:${esc(c.email)}" aria-label="Email">${ic('mail')}</a><button class="icon-btn edit" data-act="client-edit" data-id="${c.id}" aria-label="Modifier le client">${ic('pencil')}</button><button class="icon-btn" data-act="client-menu" data-id="${c.id}" aria-label="Plus">${ic('more')}</button></div>`,
      html: `<div class="view-inner wide">
        <div class="profile glass"><span class="av" style="background:${c.color}22;color:${c.color}">${esc(initials(c.nom))}</span><div><h3>${esc(c.nom)}</h3><div style="color:var(--text-2)">${esc(c.type)}${c.forme ? ' · ' + esc(c.forme) : ''} · ${esc(c.tel)} · ${esc(c.email)}</div></div>${c.code ? `<span class="badge st-planifiee">${esc(c.code)}</span>` : ''}</div>
        ${c.fiche ? `<div class="co-grid">
          <div class="co-card glass"><h5>${ic('building')}Société</h5><dl>${[['SIRET', c.siret && Valid.fmt.siret(c.siret)], ['TVA', c.tva], ['NAF', c.naf], ['Siège', c.siege && [c.siege.adresse, `${c.siege.cp} ${c.siege.ville}`].join(', ')], ['Web', c.web]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
          <div class="co-card glass"><h5>${ic('users')}Interlocuteurs</h5>${(c.contactsPro || []).map(x => `<div class="co-ct"><b>${esc(x.civ)} ${esc(x.prenom)} ${esc(x.nom)}</b><span class="sub">${esc(x.fonction)}</span>${x.tel ? `<a href="tel:${esc(x.tel.replace(/\s/g, ''))}">${ic('phone')}${esc(x.tel)}</a>` : ''}${x.email ? `<a href="mailto:${esc(x.email)}">${ic('mail')}${esc(x.email)}</a>` : ''}</div>`).join('') || '<p class="sub">Aucun interlocuteur</p>'}</div>
          <div class="co-card glass"><h5>${ic('euro')}Facturation</h5><dl>${[['Paiement', c.fact?.conditions], ['Mode', c.fact?.mode], ['TVA', c.fact && TVA_TAUX.find(t => t[0] === c.fact.tva)?.[1]], ['Remise', c.fact?.remise && c.fact.remise + ' %'], ['Encours max', c.fact?.encours && c.fact.encours + ' € HT'], ['IBAN', c.fact?.iban], ['Email compta', c.emailFact]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${c.fact?.bonCommande ? '<span class="badge st-en_cours">Bon de commande obligatoire</span>' : ''}${c.fact?.chorus ? ' <span class="badge st-planifiee">Chorus Pro</span>' : ''}</div>
          ${c.notes ? `<div class="co-card glass"><h5>${ic('pencil')}Notes internes</h5><p>${esc(c.notes)}</p><span class="sub">Origine : ${esc(c.source || '—')}</span></div>` : ''}</div>`
        : `<button class="wz-empty" data-act="client-edit" data-id="${c.id}">${ic('building')}<span><b>Compléter la fiche client</b><small>SIRET, TVA, interlocuteurs, conditions de paiement, IBAN…</small></span>${ic('right')}</button>`}
        ${c.sites.map(s => { const ivs = Admin.ivs().filter(i => i.siteId === s.id).sort((a, b) => new Date(b.planifie) - new Date(a.planifie));
          const byLg = {}; ivs.forEach(i => { const k = [i.logement?.etage, i.logement?.porte].filter(x => x && x !== '—').join(' · porte ') || 'Général'; (byLg[k] = byLg[k] || []).push(i); });
          return `<div class="site-block glass"><div style="display:flex;gap:12px;align-items:flex-start"><div style="flex:1;min-width:0"><h4>${esc(s.adresse)} — ${s.cp} ${esc(s.ville)}</h4><span style="color:var(--text-3);font-size:.88em">${esc(s.label)} · ${s.contacts.map(x => esc(x.nom) + ' ' + esc(x.tel)).join(' · ')}</span></div>
            <a class="btn btn-ghost btn-sm" href="${routeUrl(s.adresse + ', ' + s.cp + ' ' + s.ville)}" target="_blank" rel="noopener">${ic('nav')}GPS</a>
              <button class="icon-btn" data-act="site-edit" data-c="${c.id}" data-s="${s.id}" aria-label="Modifier le site">${ic('pencil')}</button></div>
            ${Object.entries(byLg).map(([k, list]) => `<div class="section-t" style="margin:14px 0 4px">Logement : ${esc(k)}${list[0].logement?.locataire && list[0].logement.locataire !== '—' ? ' — ' + esc(list[0].logement.locataire) : ''}</div>
              ${list.map(i => `<button class="lg" style="width:100%;text-align:left" data-go="#/a/fiche/${i.id}">${badge(i.statut)}<span style="flex:1;min-width:0"><b class="num">${esc(i.numero)}</b> · ${esc(i.categorie)}<br><span style="color:var(--text-3);font-size:.85em">${D.frhm(new Date(i.planifie))} · ${i.equipe.map(x => esc(Store.user(x)?.nom)).join(', ')}</span></span>${ic('right')}</button>`).join('')}`).join('') || '<p style="color:var(--text-3);margin-top:10px">Aucune intervention sur ce site.</p>'}
          </div>`; }).join('')}
      </div>`
    };
  },

  compte() {
    const u = Session.user; const d = Store.data;
    return {
      top: Admin.top('Compte & données'),
      html: `<div class="view-inner stagger">
        <div class="profile glass">${UI.av(u)}<div><h3>${esc(u.nom)}</h3><code>${esc(u.code)}</code><div style="color:var(--text-2);font-size:.9em">${esc(u.metier)}</div></div></div>
        <div class="glass card" style="padding:4px 0">
          <div class="srow"><span class="si" style="color:var(--plan)">${ic('sync')}</span><span class="st"><b>Synchronisation</b><span>${API_CONFIG.baseUrl ? 'API : ' + esc(API_CONFIG.baseUrl) : 'Mode démo local — prêt à brancher une API / Supabase (js/core.js → API_CONFIG)'} · ${d.outbox.length} message(s) journalisé(s)</span></span></div>
          <div class="srow"><span class="si" style="color:var(--done)">${ic('doc')}</span><span class="st"><b>Sauvegarde JSON</b><span>Exporte toutes les fiches, équipes, clients et activités</span></span><button class="btn btn-ghost btn-sm" data-act="export">Exporter</button></div>
          <div class="srow"><span class="si" style="color:var(--run)">${ic('refresh')}</span><span class="st"><b>Données de démonstration</b><span>Remet l'application dans son état initial</span></span><button class="btn btn-ghost btn-sm" data-act="reset">Réinitialiser</button></div>
          <div class="srow"><span class="si">${ic('eye')}</span><span class="st"><b>Thème clair</b><span>Fond blanc (sinon thème sombre)</span></span><button class="switch ${(App.prefs.theme || 'light') === 'light' ? 'on' : ''}" data-act="theme-toggle" aria-label="Thème clair"></button></div>
          <div class="srow"><span class="si">${ic('text')}</span><span class="st"><b>Grand texte</b><span>Agrandit les textes et les boutons</span></span><button class="switch ${App.prefs.text === 'xl' ? 'on' : ''}" data-act="text-size" aria-label="Grand texte"></button></div>
        </div>
        <button class="btn btn-danger btn-block btn-xl" style="margin-top:16px" data-act="logout">${ic('logout')}Déconnexion</button>
      </div>`
    };
  }
};

/* ════════════════ Actions admin ════════════════ */
Object.assign(App.actions, {
  'af-preset'(el) {
    const p = el.dataset.p; App.state.af = { q: '', statut: 'all', periode: 'all', ouvrier: 'all', client: 'all', ville: 'all' };
    if (p !== 'all') App.state.af.statut = p;
    App.go('#/a/fiches');
  },
  'af-statut'(el) { App.state.af.statut = el.dataset.v; App.render(true); },
  'refresh-admin'() { Store.load(); App.render(true); UI.toast('ok', 'Données actualisées'); },
  async validate(el) {
    const iv = Store.iv(el.dataset.id);
    iv.statut = 'cloturee'; iv.validation = { by: Session.user.id, byName: Session.user.nom, at: new Date().toISOString() };
    Store.log(iv, 'Fiche contrôlée et validée par la direction'); Sync.push('intervention', { id: iv.id, statut: iv.statut });
    App.render(true); UI.toast('ok', 'Fiche validée', iv.numero + ' est définitivement clôturée');
  },
  async reopen(el) {
    const iv = Store.iv(el.dataset.id);
    if (!await UI.confirm({ title: 'Rouvrir la fiche ' + iv.numero + ' ?', text: 'L\'ouvrier pourra de nouveau modifier son compte rendu et devra clôturer à nouveau (nouvelle géolocalisation). La clôture actuelle reste archivée dans l\'historique.', ok: 'Rouvrir', icon: 'reopen' })) return;
    Admin.reopenData(iv); Sync.push('intervention', { id: iv.id, statut: iv.statut }); UI.toast('ok', 'Fiche rouverte', 'L\'ouvrier peut de nouveau la modifier.'); App.go('#/a/fiche/' + iv.id, true, true);
  },
  'admin-more'(el) {
    const iv = Store.iv(el.dataset.id);
    const items = [{ ic: 'pencil', label: 'Modifier la fiche', fn: () => App.go('#/a/edit/' + iv.id) }, { ic: 'calendar', label: 'Voir dans le planning', fn: () => App.actions['devis-agenda']({ dataset: { id: iv.id } }) }, { ic: 'pdf', label: 'Compte rendu PDF', fn: () => Pdf.make(iv) }];
    if (iv.statut === 'realisee') items.push({ ic: 'shield', label: 'Valider la fiche', fn: () => App.actions.validate({ dataset: { id: iv.id } }) });
    if (isClosed(iv)) items.push({ ic: 'reopen', label: 'Rouvrir pour l\'ouvrier', fn: () => App.actions.reopen({ dataset: { id: iv.id } }) });
    if (iv.cloture?.gps === 'ok') items.push({ ic: 'pin', label: 'Lieu de clôture sur la carte', fn: () => window.open(mapsUrl(iv.cloture.lat, iv.cloture.lng), '_blank') });
    items.push({ sep: true }, { ic: 'trash', label: 'Supprimer la fiche', danger: true, fn: () => App.actions['pl-del']({ dataset: { id: iv.id } }) });
    UI.menu(items);
  },
  csv() {
    const rows = [['Numéro', 'SI', 'Planifié', 'Statut', 'Client', 'Adresse', 'Commune', 'Catégorie', 'Ouvrier(s)', 'Début', 'Fin', 'Durée prévue', 'Heures notées', 'Clôturé par', 'Clôturé le', 'Latitude', 'Longitude', 'Précision (m)', 'Distance site (m)', 'Matériel', 'Suite à donner', 'Paiement (€)', 'Validé par']];
    Admin.filtered().forEach(iv => { const { c, st } = Fiche.ctx(iv); const cl = iv.cloture || {}; const cr = iv.cr || {};
      rows.push([iv.numero, iv.si, D.frhm(new Date(iv.planifie)), STATUTS[iv.statut].label, c.nom, st.adresse, st.ville, iv.categorie, iv.equipe.map(x => Store.user(x)?.code).join(' / '),
        D.frhm(D.parse(iv.debut)), D.frhm(D.parse(iv.fin)), D.dur(iv.dureePrevue), cr.heures ?? '', cl.byName || '', cl.at ? D.frhms(new Date(cl.at)) : '', cl.lat ?? '', cl.lng ?? '', cl.acc ? Math.round(cl.acc) : '', cl.dist != null ? Math.round(cl.dist) : '',
        (cr.materiel || []).map(m => m.q + ' x ' + m.nom).join(' / '), cr.suite && cr.suite.type !== 'aucune' ? cr.suite.type + ' ' + (cr.suite.note || '') : '', cr.paiement?.oui ? cr.paiement.montant : '', iv.validation?.byName || '']); });
    const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `gfym-interventions-${D.ymd(new Date())}.csv`; a.click();
    UI.toast('ok', 'Export prêt', `${rows.length - 1} fiche(s) — s'ouvre dans Excel`);
  },
  export() {
    const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gfym-sauvegarde-${D.ymd(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    UI.toast('ok', 'Sauvegarde exportée');
  },
  async reset() {
    if (!await UI.confirm({ title: 'Réinitialiser la démo ?', text: 'Toutes les modifications locales seront remplacées par les données de démonstration.', ok: 'Réinitialiser', danger: true, icon: 'refresh' })) return;
    await Seed.install(); Session.restore(); App.render(true); UI.toast('ok', 'Démo réinitialisée');
  }
});
document.addEventListener('input', (e) => { const k = e.target.dataset.af; if (!k) return; App.state.af[k] = e.target.value; clearTimeout(App._afT); App._afT = setTimeout(() => { App.render(true); const i = $(`[data-af="${k}"]`); if (i && k === 'q') { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, k === 'q' ? 280 : 0); });
document.addEventListener('submit', (e) => { if (e.target.id === 'ivform') { e.preventDefault(); Admin.saveForm(e.target); } });
document.addEventListener('change', (e) => { const l = e.target.closest('label.chip'); if (l && e.target.name === 'flag') l.classList.toggle('on', e.target.checked); });
