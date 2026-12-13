/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Fiche d'intervention : rendu partagé ouvrier / admin
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Fiche = {
  ctx(iv) {
    const c = Store.client(iv.clientId); const st = c?.sites.find(s => s.id === iv.siteId) || {};
    return { c, st, addr: `${st.adresse || ''}\n${st.cp || ''} ${st.ville || ''}`, addr1: `${st.adresse || ''}, ${st.cp || ''} ${st.ville || ''}` };
  },
  title(iv) { const { c, st } = Fiche.ctx(iv); return `${c?.nom || '—'} - ${st.adresse || ''} - ${st.ville || ''}`; },
  plannedEnd(iv) { return new Date(new Date(iv.planifie).getTime() + iv.dureePrevue * 60000); },
  realMin(iv) { return iv.debut && iv.fin ? (new Date(iv.fin) - new Date(iv.debut)) / 60000 : null; },
  photoCount(iv) { const c = iv.cr || iv.crDraft || {}; return (iv.pieces || []).length + (c.photos?.length || 0) + (c.photosAvant?.length || 0); },
  canEdit(iv) { return Session.isAdmin() || (!isClosed(iv) && iv.equipe.includes(Session.user.id)); },

  sec(id, icon, title, body, open = true) {
    const key = 'sec_' + id; const st = App.state.secs[key]; const isOpen = st == null ? open : st;
    return `<section class="sec glass ${isOpen ? 'open' : ''}" data-sec="${key}">
      <button class="sec-h" data-act="toggle-sec" aria-expanded="${isOpen}"><span class="ic">${ic(icon)}</span><b>${title}</b>${ic('down', 'chev')}</button>
      <div class="sec-b"><div><div class="sec-c">${body}</div></div></div></section>`;
  },
  kv(k, v, raw = false) { return `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${raw ? v : esc(v || '—')}</span></div>`; },

  /* Corps complet de la fiche (sections 1 à 5) */
  body(iv, { editing = false } = {}) {
    const { c, st, addr, addr1 } = Fiche.ctx(iv);
    const team = iv.equipe.map(id => Store.user(id)).filter(Boolean);
    const descOpen = App.state.descOpen[iv.id];
    const longDesc = (iv.description || '').length > 140 || (iv.description || '').split('\n').length > 3;
    const E = editing;

    const s1 = `
      ${Fiche.kv('Catégorie', iv.categorie)}
      <div class="kv"><span class="k">Description de l'intervention</span>
        <div class="v desc ${longDesc && !descOpen ? 'clamp' : ''}">${esc(iv.description)}</div>
        ${longDesc ? `<div><button class="more" data-act="toggle-desc" data-id="${iv.id}">${descOpen ? 'VOIR MOINS' : 'VOIR PLUS'} ${ic(descOpen ? 'left' : 'down').replace('<svg', '<svg width="16" height="16"')}</button></div>` : ''}
      </div>
      ${E ? `<div class="field mt"><label class="label" for="e_note">Note du technicien (visible au siège)</label><textarea class="textarea" id="e_note" placeholder="Ex. : accès par la cour, prévoir échelle…">${esc(iv.noteTech || '')}</textarea></div>`
          : iv.noteTech ? Fiche.kv('Note du technicien', iv.noteTech) : ''}
      <div class="kv"><span class="k">Adresse du site</span><span class="v desc">${esc(addr)}</span></div>
      <div class="actions-2">
        <button class="btn btn-ghost" data-act="copy-addr" data-v="${esc(addr1)}">${ic('copy')}Copier</button>
        <a class="btn btn-primary" href="${routeUrl(addr1)}" target="_blank" rel="noopener">${ic('nav')}Itinéraire</a>
      </div>`;

    const s2 = `
      ${Fiche.kv('Client', `${c?.nom} - ${st.adresse} - ${st.ville}`)}
      <div class="kv-grid">${Fiche.kv('Numéro', `<span class="num">${esc(iv.numero)}</span>`, true)}${Fiche.kv('Type', c?.type)}</div>
      ${Fiche.kv('Site', st.label)}
      <div class="kv"><span class="k">Contact du site</span><span class="v desc">${esc(addr)}</span></div>
      <div>${(() => { const noTel = !Session.isAdmin() && Session.user.reglages?.voirTel === false; return (st.contacts || []).map(p => `
        <div class="contact"><span class="av">${esc(initials(p.nom))}</span><div class="cwho"><b>${esc(p.nom)}</b>${noTel ? '' : `<span>${esc(p.tel)}</span>`}</div>
          ${noTel ? '' : `<a class="call" href="tel:${esc(p.tel.replace(/[^\d+]/g, ''))}" aria-label="Appeler ${esc(p.nom)}">${ic('phone')}</a>`}</div>`).join(''); })()}
        ${st.email ? `<div class="contact"><span class="av">${ic('mail').replace('<svg', '<svg width="20" height="20"')}</span><div class="cwho"><b>Email</b><span style="font-family:var(--font)">${esc(st.email)}</span></div>
          <a class="call mail" href="mailto:${esc(st.email)}?subject=${encodeURIComponent('Intervention ' + iv.numero)}" aria-label="Envoyer un email">${ic('mail')}</a></div>` : ''}
      </div>`;

    const flagsBody = E
      ? `<div class="flags">${DRAPEAUX.map(f => `<button class="chip ${iv.drapeaux.includes(f.id) ? 'on' : ''}" data-act="toggle-flag" data-f="${f.id}">${f.label}</button>`).join('')}</div>`
      : `<div class="flags">${iv.drapeaux.length ? iv.drapeaux.map(flagHtml).join('') : '<span style="color:var(--text-3)">Aucun</span>'}</div>`;
    const real = Fiche.realMin(iv);
    const s3 = `
      <div class="kv"><span class="k">Statut</span><span class="v">${badge(iv.statut)}</span></div>
      <div class="kv-grid">
        ${Fiche.kv('Planifié le', `<span class="num">${D.frhm(new Date(iv.planifie))}</span>`, true)}
        ${Fiche.kv('Durée prévue', `<span class="num">${D.dur(iv.dureePrevue)}</span>`, true)}
        ${Fiche.kv('Début', `<span class="num">${D.frhm(D.parse(iv.debut))}</span>`, true)}
        ${Fiche.kv('Fin', `<span class="num">${D.frhm(D.parse(iv.fin))}</span>`, true)}
      </div>
      ${real != null ? Fiche.kv('Durée réelle', `<span class="num">${D.dur(real)}</span>`, true) : ''}
      <div class="kv"><span class="k">Drapeaux</span>${flagsBody}</div>`;

    const lg = iv.logement || {};
    const inp = (id, v, ph = '') => `<input class="input" id="${id}" value="${esc(v || '')}" placeholder="${ph}">`;
    const s4 = `
      ${Fiche.kv('SI', `<span class="num">${esc(iv.si)}</span>`, true)}
      <div class="checks" style="margin:8px 0 6px">
        ${['EBER', 'GF2', 'SAS'].map(k => `<label class="check"><input type="checkbox" data-commun="${k}" ${iv.communs[k] ? 'checked' : ''} ${E ? '' : 'disabled'}><span>Commun ${k}</span></label>`).join('')}
      </div>
      ${E ? `<div class="grid-2 mt">
          <div class="field"><label class="label" for="e_lgt">Type de logement</label><select class="select" id="e_lgt">${['LOGEMENT OCCUPE', 'LOGEMENT VACANT', 'PARTIES COMMUNES', 'MAISON INDIVIDUELLE', 'LOCAL PROFESSIONNEL'].map(o => `<option ${o === lg.type ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="field"><label class="label" for="e_loc">Nom du locataire</label>${inp('e_loc', lg.locataire)}</div>
          <div class="field"><label class="label" for="e_etage">Étage</label>${inp('e_etage', lg.etage)}</div>
          <div class="field"><label class="label" for="e_porte">N° porte</label>${inp('e_porte', lg.porte)}</div></div>`
        : `<div class="kv-grid">${Fiche.kv('Type de logement', lg.type)}${Fiche.kv('Nom du locataire', lg.locataire)}${Fiche.kv('Étage', lg.etage)}${Fiche.kv('N° porte', lg.porte)}</div>`}`;

    const hist = [...(iv.historique || [])].sort((a, b) => new Date(b.t) - new Date(a.t));
    const tlc = (h) => /clôtur/i.test(h.action) ? 'c-done' : /valid/i.test(h.action) ? 'c-valid' : /démarr/i.test(h.action) ? 'c-run' : /rouvert|refus|sans position/i.test(h.action) ? 'c-danger' : 'c-plan';
    const s5 = `
      <button class="pj" data-act="pj" data-id="${iv.id}">${ic('clip')}<span>Pièces jointes</span><span class="count">${Fiche.photoCount(iv)}</span></button>
      <div class="kv mt" style="margin-top:10px"><span class="k">Équipe</span><span class="v">${team.map(u => `<div class="who" style="margin:4px 0">${UI.av(u)}<span class="num" style="font-family:var(--mono)">${esc(u.code)}</span></div>`).join('')}</span></div>
      <div class="kv"><span class="k">Historique — Récapitulatif des activités</span>
        <div class="timeline" style="margin-top:8px">${hist.map(h => `<div class="tl ${tlc(h)}"><time>${D.frhms(new Date(h.t))}</time><b>${esc(h.action)}</b><span>${h.lat != null ? geoTag(h.lat, h.lng, { by: h.by, who: h.byName }) : esc(h.byName)}</span></div>`).join('')}</div>
      </div>`;

    return `
      ${Fiche.sec('desc', 'doc', 'Description & adresse', s1, true)}
      ${Fiche.sec('client', 'building', 'Client', s2, true)}
      ${Fiche.sec('iv', 'clock', 'Intervention — horaires & statut', s3, true)}
      ${Fiche.sec('info', 'info', 'Informations complémentaires', s4, E)}
      ${Fiche.sec('pj', 'folder', 'Pièces jointes, équipe & historique', s5, false)}`;
  },

  hero(iv) {
    const { c, st } = Fiche.ctx(iv);
    return `<div class="hero glass">
      <div class="cat">${esc(iv.categorie)}</div>
      <h3>${esc(c?.nom)} — ${esc(st.adresse)} — ${esc(st.ville)}</h3>
      <div class="ids">${badge(iv.statut)}<span class="idtag">${esc(iv.numero)}</span><span class="idtag">${D.frhm(new Date(iv.planifie))}</span></div>
    </div>`;
  },

  /* Compte rendu en lecture seule */
  crReadonly(iv) {
    const cr = iv.cr; if (!cr) return '<div class="empty">Aucun compte rendu.</div>';
    const ph = (p, i) => { const src = Media.get(p.id); return `<div class="photo filled"><button class="ph" data-act="view-photo" data-id="${p.id}" data-i="${i}" data-iv="${iv.id}">${src ? `<img src="${src}" alt="Photo ${i + 1}">` : ic('camera')}</button>
      <div class="cap">Photo après intervention ${i + 1}<div class="gps">${geoTag(p.lat, p.lng, { by: p.by || iv.equipe[0], compact: true, dec: 3 })}</div></div></div>`; };
    const sig = (s, label) => { const src = s ? Media.get(s.id) : null; return `<div class="sig ${src ? 'ok' : ''}"><div class="pv">${src ? `<img src="${src}" alt="${label}">` : '<em>Non signée</em>'}</div>
      <div class="bar"><span>${s ? D.frhms(new Date(s.t)) : '—'}</span>${src ? `<button class="btn btn-ghost btn-sm" data-act="view-sig" data-id="${s.id}" data-l="${esc(label)}">${ic('eye')}Voir</button>` : ''}</div></div>`; };
    return `
      <div class="step glass"><div class="step-h ok"><span class="n">${ic('check').replace('<svg', '<svg width="18" height="18"')}</span><b>Sur quoi intervenons-nous ?</b></div><span class="flag flag-cyan">${esc(cr.domaine)}</span></div>
      ${cr.photosAvant?.length ? `<div class="step glass"><div class="step-h ok"><span class="n">${ic('camera').replace('<svg', '<svg width="18" height="18"')}</span><b>Photos avant intervention</b></div><div class="photos">${cr.photosAvant.map((p, i) => ph(p, i).replace('Photo après intervention', 'Photo avant')).join('')}</div></div>` : ''}
      <div class="step glass"><div class="step-h ok"><span class="n">2</span><b>Travaux réalisés</b></div><div class="desc">${esc(cr.travaux)}</div></div>
      ${cr.materiel?.length ? `<div class="step glass"><div class="step-h ok"><span class="n">${ic('box').replace('<svg', '<svg width="18" height="18"')}</span><b>Matériel & pièces posés</b></div>${cr.materiel.map(m => `<div class="mat-row"><span class="f1">${esc(m.nom)}</span><b class="num">× ${m.q}</b></div>`).join('')}</div>` : ''}
      <div class="step glass"><div class="step-h ok"><span class="n">3</span><b>Photos après intervention</b></div><div class="photos">${cr.photos.map(ph).join('') || '<span style="color:var(--text-3)">Aucune photo</span>'}</div></div>
      ${cr.checklist && Object.keys(cr.checklist).length ? `<div class="step glass"><div class="step-h ok"><span class="n">${ic('check').replace('<svg', '<svg width="18" height="18"')}</span><b>Contrôles de fin d'intervention</b></div>${CR.CHECKS.map(([k, l]) => `<div class="mat-row"><span style="color:${cr.checklist[k] ? 'var(--done)' : 'var(--danger)'}">${ic(cr.checklist[k] ? 'check' : 'x')}</span><span class="f1">${esc(l)}</span></div>`).join('')}</div>` : ''}
      ${cr.suite && cr.suite.type !== 'aucune' ? `<div class="alert"><span>${ic('flag')}</span><span><b>Suite à donner : ${cr.suite.type === 'devis' ? 'devis à faire' : 'retour à prévoir'}</b><br>${esc(cr.suite.note || '')}</span></div>` : ''}
      <div class="step glass"><div class="step-h ok"><span class="n">4</span><b>Signature du client</b></div>${Fiche.kv('Nom du signataire', cr.signataire)}${cr.satisfaction ? Fiche.kv('Satisfaction', `<span class="stars ro">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= cr.satisfaction ? 'on' : ''}">${ic('star')}</span>`).join('')}</span>`, true) : ''}${sig(cr.sigClient, 'Signature du client — ' + cr.signataire)}</div>
      <div class="step glass"><div class="step-h ok"><span class="n">5</span><b>Paiement & heures</b></div>
        <div class="kv-grid">${Fiche.kv('Paiement à récupérer', cr.paiement?.oui ? `Oui — ${euro(cr.paiement.montant)}${cr.paiement.mode ? ' (' + cr.paiement.mode + ')' : ''}` : 'Non')}${Fiche.kv("Heures notées sur la fiche", `<span class="num">${String(cr.heures).replace('.', ',')} h</span>`, true)}</div></div>
      <div class="step glass"><div class="step-h ok"><span class="n">6</span><b>Signature technicien</b></div>${sig(cr.sigTech, 'Signature technicien')}</div>`;
  },

  /* Encart Traçabilité & Clôture (admin) */
  trace(iv) {
    const cl = iv.cloture; if (!cl) return '';
    const { st } = Fiche.ctx(iv);
    const real = Fiche.realMin(iv); const noted = (iv.cr?.heures || 0) * 60;
    const dlt = (a, b) => { if (a == null || b == null) return '—'; const d = Math.round(a - b); const cls = Math.abs(d) <= 15 ? 'delta-ok' : Math.abs(d) <= 45 ? 'delta-warn' : 'delta-bad'; return `<span class="${cls}">${d > 0 ? '+' : d < 0 ? '−' : ''}${D.dur(Math.abs(d))}</span>`; };
    const startDelta = iv.debut ? (new Date(iv.debut) - new Date(iv.planifie)) / 60000 : null;
    const gpsOk = cl.gps === 'ok';
    const distCls = cl.dist == null ? '' : cl.dist < 200 ? 'delta-ok' : cl.dist < 1000 ? 'delta-warn' : 'delta-bad';
    const u = Store.user(cl.by);
    return `<div class="trace">
      <h3>${ic('shield')}Traçabilité & Clôture</h3>
      <div class="trace-grid">
        <div class="tbox"><small>Qui — ouvrier ayant clôturé</small><div class="who" style="margin-top:4px">${UI.av(u)}<div><b>${esc(cl.byName)}</b><span class="num" style="color:var(--text-3);font-size:.85em">${esc(cl.byCode)}</span></div></div></div>
        <div class="tbox"><small>Quand — date & heure exactes</small><b class="num">${D.fr(new Date(cl.at))}</b><b class="num" style="font-size:1.4em;color:var(--done)">${D.hms(new Date(cl.at))}</b></div>
        <div class="tbox"><small>Où — position GPS de clôture</small>
          ${gpsOk ? `<div style="margin-bottom:4px">${geoTag(cl.lat, cl.lng, { by: cl.by, who: cl.byName, addr: cl.addr, dec: 5 })}</div>
            <div style="color:var(--text-2);font-size:.86em;margin-top:4px">Précision ± ${Math.round(cl.acc)} m · <span class="${distCls}">${fmtDist(cl.dist)} du site</span></div>
            <a class="btn btn-ghost btn-sm" style="margin-top:10px" href="${mapsUrl(cl.lat, cl.lng)}" target="_blank" rel="noopener">${ic('pin')}Ouvrir la carte</a>`
          : `<b style="color:var(--danger)">Position non transmise</b><div style="color:var(--text-2);font-size:.86em;margin-top:4px">${esc(cl.gpsMsg || '')}</div>`}
        </div>
      </div>
      <table class="cmp">
        <tr><th>Comparatif horaires</th><th style="text-align:right">Valeur</th><th style="text-align:right">Écart</th></tr>
        <tr><td>Planifié</td><td class="num">${D.frhm(new Date(iv.planifie))}</td><td></td></tr>
        <tr><td>Début réel</td><td class="num">${D.frhm(D.parse(iv.debut))}</td><td class="num">${dlt(startDelta, 0)}</td></tr>
        <tr><td>Fin réelle</td><td class="num">${D.frhm(D.parse(iv.fin))}</td><td></td></tr>
        <tr><td>Durée prévue</td><td class="num">${D.dur(iv.dureePrevue)}</td><td></td></tr>
        <tr><td>Durée réelle (début → fin)</td><td class="num">${D.dur(real)}</td><td class="num">${dlt(real, iv.dureePrevue)}</td></tr>
        <tr><td>Heures notées sur la fiche</td><td class="num">${D.dur(noted)}</td><td class="num">${dlt(noted, iv.dureePrevue)}</td></tr>
      </table>
      ${iv.validation ? `<div class="ro-banner" style="margin:14px 0 0">${ic('shield')}Validée par ${esc(iv.validation.byName)} le ${D.frhms(new Date(iv.validation.at))}</div>` : ''}
    </div>`;
  },

  /* Feuille pièces jointes */
  pjSheet(iv) {
    const locked = !Fiche.canEdit(iv);
    const all = [...(iv.cr?.photosAvant || []), ...(iv.cr?.photos || []).map(p => ({ ...p, kind: 'cr' })), ...(iv.pieces || [])];
    const sh = UI.sheet(`<h3>Pièces jointes · ${all.length}</h3><p class="sub">${esc(iv.numero)} — documents du dossier et photos du compte rendu.</p>
      <div class="pj-grid">${all.map(p => p.type === 'doc'
        ? `<figure class="doc">${ic('doc')}<span>${esc(p.nom)}</span></figure>`
        : `<figure><button style="width:100%;height:100%" data-act="view-photo" data-id="${p.id}" data-iv="${iv.id}">${Media.get(p.id) ? `<img src="${Media.get(p.id)}" alt="">` : ''}</button></figure>`).join('')}</div>
      ${locked ? '' : `<label class="btn btn-primary btn-block" style="margin-top:16px">${ic('camera')}Ajouter une photo / un document<input type="file" accept="image/*" capture="environment" class="sr" data-act="pj-add" data-id="${iv.id}"></label>`}`);
    sh.addEventListener('click', (e) => { const b = e.target.closest('[data-act="view-photo"]'); if (b) Fiche.viewPhoto(iv, b.dataset.id); });
    sh.addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const data = await compressImage(f); const id = uid('ph'); await Media.put(id, data);
      let g = null; try { g = await Geo.get({ timeout: 8000, maximumAge: 60000, enableHighAccuracy: false }); } catch (err) { }
      iv.pieces.push({ id, type: 'photo', nom: f.name, t: new Date().toISOString(), lat: g?.lat, lng: g?.lng });
      Store.log(iv, 'Pièce jointe ajoutée'); Store.save(); UI.closeSheet(true); Fiche.pjSheet(iv); App.render(true);
      UI.toast('ok', 'Pièce jointe ajoutée');
    });
  },
  viewPhoto(iv, pid) {
    const p = [...(iv.cr?.photos || []), ...(iv.cr?.photosAvant || []), ...(iv.crDraft?.photos || []), ...(iv.crDraft?.photosAvant || []), ...(iv.pieces || [])].find(x => x.id === pid);
    if (!p) return;
    UI.viewer(Media.get(pid), `${iv.numero} — Photo`, `${p.t ? D.frhms(new Date(p.t)) : ''}${p.lat != null ? ' · GPS ' + fmtGps(p.lat, p.lng) + (geoAddr(p.lat, p.lng) ? ' (' + geoAddr(p.lat, p.lng) + ')' : '') + (p.acc ? ' ±' + Math.round(p.acc) + ' m' : '') : ''}`);
  }
};
