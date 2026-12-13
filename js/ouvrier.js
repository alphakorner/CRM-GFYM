/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Espace Ouvrier : planning, détails, compte rendu,
   clôture géolocalisée, activités, compte
   ════════════════════════════════════════════════════════════════════ */
'use strict';

/* Référentiels du compte rendu (inspirés des formulaires terrain) */
const CR = {
  CHECKS: [['eau', 'Eau / électricité remise en service'], ['essais', 'Essais de fonctionnement OK (pas de fuite)'], ['propre', 'Zone de travail nettoyée, déchets évacués'], ['client', 'Client / locataire informé des travaux']],
  PHRASES: ['Contrôle étanchéité OK', 'Remplacement à l\'identique', 'Pièce défectueuse remplacée', 'Recherche de fuite effectuée', 'Joints silicone refaits', 'Logement laissé propre'],
  CATALOGUE: ['Flexible inox 30 cm', 'Siphon 40 mm', 'Mécanisme de chasse 3/6 L', 'Robinet d\'arrêt 1/4 tour', 'Mitigeur lavabo', 'Joint fibre 15x21', 'Cartouche silicone', 'Cylindre européen 30x30', 'Disjoncteur 16 A'],
  normalize(d) {
    d.photosAvant = d.photosAvant || []; d.materiel = d.materiel || []; d.checklist = d.checklist || {};
    d.suite = d.suite || { type: 'aucune', note: '' }; d.satisfaction = d.satisfaction || 0; d.emailClient = d.emailClient ?? '';
    return d;
  }
};

const Ouvrier = {
  myIvs() { const me = Session.user.id; return Store.data.interventions.filter(i => i.equipe.includes(me)); },
  dayIvs(d) { return Ouvrier.myIvs().filter(i => D.same(new Date(i.planifie), d)).sort((a, b) => new Date(a.planifie) - new Date(b.planifie)); },

  /* ── A. Planning ───────────────────────────────────────────────── */
  planning() {
    const S = App.state; const sel = S.day; const mon = D.monday(sel); const today = new Date();
    const days = [...Array(7)].map((_, i) => D.addDays(mon, i));
    let list = Ouvrier.dayIvs(sel);
    const remain = list.filter(i => !isClosed(i)).length;
    if (S.onlyRemain) list = list.filter(i => !isClosed(i));
    const run = Store.data.running[Session.user.id];
    const card = (iv) => {
      const { c, st } = Fiche.ctx(iv); const p = new Date(iv.planifie); const e = Fiche.plannedEnd(iv);
      const nC = (st.contacts || []).length;
      return `<button class="icard glass ${isClosed(iv) ? 'locked' : ''}" data-go="#/fiche/${iv.id}" aria-label="Ouvrir ${esc(iv.numero)}" ${iv.statut === 'en_cours' ? 'data-beam="md" data-fx-block' : ''}>
        <span class="bar bar-${iv.statut}"></span>
        <span class="body">
          <span class="cat" style="display:block">${esc(iv.categorie)}</span>
          <span class="client" style="display:block">${esc(c.nom)} - ${esc(st.adresse)} - ${esc(st.ville)}</span>
          <span class="site" style="display:block">${esc(st.label)}</span>
          <span class="foot">${badge(iv.statut)}
            <span class="mini">${isClosed(iv) ? `<span class="lockmini" title="Verrouillée">${ic('lock')}</span>` : ''}${nC ? `<span title="Contacts">${ic('user')}${nC}</span>` : ''}<span title="Pièces jointes">${ic('clip')}${Fiche.photoCount(iv)}</span>${iv.drapeaux.length ? `<span title="Drapeaux" style="color:${iv.drapeaux.includes('urgence') ? 'var(--danger)' : 'var(--done)'}">${ic('flag')}${iv.drapeaux.length}</span>` : ''}</span>
          </span>
        </span>
        <span class="time"><b>${D.hm(p)}</b><i></i><span>${D.hm(e)}</span></span>
      </button>`;
    };
    return {
      top: `<div class="topbar">
          <button class="icon-btn" data-act="plan-menu" aria-label="Menu">${ic('menu')}</button>
          <div class="month"><button class="icon-btn" data-act="month" data-d="-1" aria-label="Mois précédent">${ic('left')}</button><b>${MOIS[sel.getMonth()]}</b><button class="icon-btn" data-act="month" data-d="1" aria-label="Mois suivant">${ic('right')}</button></div>
          <button class="icon-btn" data-act="refresh" aria-label="Actualiser">${ic('refresh')}</button>
          <button class="icon-btn" data-act="plan-more" aria-label="Options">${ic('more')}</button>
          ${Accounts.btn()}
        </div>
        <div class="week" id="week">${days.map(d => { const n = Ouvrier.dayIvs(d); return `<button class="day ${D.same(d, sel) ? 'on' : ''} ${D.same(d, today) ? 'today' : ''}" data-act="day" data-d="${D.ymd(d)}" aria-label="${D.long(d)}">
            <small>${JOURS_C[d.getDay()]}</small><b>${d.getDate()}</b><span class="dots">${n.slice(0, 3).map(() => '<i></i>').join('')}</span></button>`; }).join('')}</div>`,
      html: `<div class="view-inner">
        <div class="day-sum"><h3>${D.long(sel)}</h3><span class="remain ${remain ? 'some' : 'zero'}">Restant : <b class="num">${remain}</b></span></div>
        <div id="ivlist" class="stagger">${App.state.loading ? '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>' :
          list.length ? list.map(card).join('') : `<div class="empty">${ic('calendar')}<b>${S.onlyRemain ? 'Rien de restant' : 'Aucune intervention'}</b>Profitez-en, ou déclarez une intervention hors planning.</div>`}</div>
        <div class="declare glass">
          <div class="state"><small>Activité en cours</small>${run ? `<b class="live"><span class="live-dot"></span>${esc(ACT_TYPES[run.type].label)} · depuis ${D.hm(new Date(run.debut))}</b>` : `<b>Aucune activité déclarée</b>`}</div>
          ${run ? `<button class="btn btn-ghost" data-act="act-stop">${ic('stop')}Terminer</button>` : ''}
          <button class="btn btn-primary" data-act="declare">${ic('plus')}DÉCLARER</button>
        </div>
      </div>`
    };
  },

  /* ── B. Détails ────────────────────────────────────────────────── */
  detail(id) {
    const iv = Store.iv(id); if (!iv) return App.notFound();
    const closed = isClosed(iv); const editing = !!App.state.edit[id] && !closed;
    const actions = closed
      ? `<button class="btn btn-primary btn-xl btn-block" data-go="#/cr/${iv.id}">${ic('eye')}VOIR LE COMPTE RENDU</button>
         <button class="btn btn-ghost btn-block" data-act="pdf" data-id="${iv.id}">${ic('pdf')}Télécharger le PDF</button>`
      : editing
        ? `<div class="grid-2"><button class="btn btn-ghost" data-act="edit-cancel" data-id="${iv.id}">Annuler</button><button class="btn btn-success" data-act="edit-save" data-id="${iv.id}">${ic('check')}Enregistrer</button></div>`
        : iv.statut === 'planifiee'
          ? `${iv.enRoute ? `<div class="ro-banner edit" style="margin:0">${ic('van')}<span>En route depuis ${D.hm(new Date(iv.enRoute))} — client prévenu</span></div>` : `<button class="btn btn-ghost btn-block" data-act="enroute" data-id="${iv.id}">${ic('van')}JE PARS — prévenir le client</button>`}
             <button class="btn btn-primary btn-xl btn-block" data-act="start" data-id="${iv.id}">${ic('play')}DÉMARRER L'INTERVENTION</button>
             <button class="btn btn-ghost btn-block" data-go="#/cr/${iv.id}">${ic('doc')}Remplir le compte rendu</button>`
          : `<button class="btn btn-success btn-xl btn-block" data-go="#/cr/${iv.id}" data-metal="silver" data-fx-block>${ic('check')}COMPTE RENDU & CLÔTURE</button>`;
    return {
      top: `<div class="topbar">
          <button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>Détails</h2>
          ${closed ? `<button class="icon-btn locked" data-act="locked" aria-label="Fiche verrouillée">${ic('lock')}</button>`
                   : `<button class="icon-btn edit ${editing ? 'on' : ''}" data-act="edit" data-id="${iv.id}" aria-label="Modifier la fiche">${ic('pencil')}</button>`}
          <button class="icon-btn" data-act="fiche-more" data-id="${iv.id}" aria-label="Options">${ic('more')}</button>
        </div>`,
      html: `<div class="view-inner">
        ${closed ? `<div class="ro-banner">${ic('lock')}<span>Fiche clôturée — Lecture seule${iv.cloture ? `<br><small style="font-weight:600;opacity:.85">Clôturée par ${esc(iv.cloture.byName)} le ${D.frhms(new Date(iv.cloture.at))}</small>` : ''}</span></div>` : ''}
        ${editing ? `<div class="ro-banner edit">${ic('pencil')}<span>Mode modification — pensez à enregistrer</span></div>` : ''}
        ${Fiche.hero(iv)}
        ${Fiche.body(iv, { editing })}
        <div class="sticky-actions">${actions}</div>
      </div>`
    };
  },

  /* ── C. Compte rendu & clôture ─────────────────────────────────── */
  cr(id) {
    const iv = Store.iv(id); if (!iv) return App.notFound();
    if (isClosed(iv)) {
      return {
        top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>Compte rendu</h2><button class="icon-btn" data-act="pdf" data-id="${iv.id}" aria-label="PDF">${ic('pdf')}</button></div>`,
        html: `<div class="view-inner"><div class="ro-banner">${ic('lock')}<span>Fiche clôturée — Lecture seule</span></div>${Fiche.hero(iv)}${Fiche.crReadonly(iv)}
          <div class="sticky-actions"><button class="btn btn-primary btn-block" data-act="pdf" data-id="${iv.id}">${ic('pdf')}Télécharger le compte rendu PDF</button></div></div>`
      };
    }
    const d = iv.crDraft || (iv.crDraft = { domaine: /Sanitaire/.test(iv.categorie) ? 'Sanitaire' : '', travaux: '', photos: [], signataire: '', sigClient: null, sigTech: null, paiement: { oui: false, montant: '', mode: 'Chèque' }, heures: Math.round(iv.dureePrevue / 30) / 2 });
    CR.normalize(d);
    const ok = (b) => b ? 'ok' : '';
    const photoSlot = (k, label) => (p, i) => {
      if (p) return `<div class="photo filled"><button class="ph" data-act="view-photo" data-id="${p.id}" data-iv="${iv.id}"><img src="${Media.get(p.id)}" alt="${label} ${i + 1}"></button>
        <button class="del" data-act="ph-del" data-k="${k}" data-id="${p.id}" aria-label="Supprimer la photo">${ic('trash')}</button>
        <div class="cap">${label} ${i + 1}<div class="gps">${geoTag(p.lat, p.lng, { by: p.by || Session.user.id, compact: true, dec: 3 })}</div></div></div>`;
      return `<label class="photo"><span class="ph empty">${ic('camera')}<span class="add-t">${label} ${i + 1}</span></span>
        <input type="file" accept="image/*" capture="environment" class="sr" data-act="ph-add" data-k="${k}"></label>`;
    };
    const grid = (k, label, min) => { const arr = d[k]; const n = Math.max(min, arr.length + (arr.length >= min ? 1 : 0)); return `<div class="photos">${[...Array(n)].map((_, i) => photoSlot(k, label)(arr[i], i)).join('')}</div>`; };
    const sigBox = (s, key, label) => `<div class="sig ${s ? 'ok' : ''}"><button class="pv" style="width:100%" data-act="sign" data-k="${key}" data-l="${esc(label)}">${s ? `<img src="${Media.get(s.id)}" alt="${label}">` : `<em>${ic('sign').replace('<svg', '<svg width="30" height="30" style="display:block;margin:0 auto 6px"')}Touchez pour signer</em>`}</button>
      <div class="bar"><span>${s ? '✓ ' + D.frhms(new Date(s.t)) : 'Non signée'}</span>${s ? `<button class="btn btn-ghost btn-sm" data-act="view-sig" data-id="${s.id}" data-l="${esc(label)}">${ic('eye')}Voir</button>` : ''}<button class="btn btn-ghost btn-sm" data-act="sign" data-k="${key}" data-l="${esc(label)}">${ic('pencil')}${s ? 'Refaire' : 'Signer'}</button></div></div>`;
    const ckDone = CR.CHECKS.every(c => d.checklist[c[0]]);
    let n = 0; const N = () => ++n;
    return {
      top: `<div class="topbar"><button class="icon-btn" data-back aria-label="Retour">${ic('back')}</button><h2>Compte rendu</h2><span class="idtag" style="margin-right:6px">${esc(iv.numero)}</span></div>`,
      html: `<div class="view-inner">
        ${Fiche.hero(iv)}
        <div class="step glass" id="st-dom"><div class="step-h ${ok(d.domaine)}"><span class="n">${N()}</span><b>Sur quoi intervenons-nous ?</b></div>
          <div class="domains">${DOMAINES.map(x => `<button class="domain ${d.domaine === x.id ? 'on' : ''}" data-act="cr-dom" data-v="${x.id}">${ic(x.ic)}${x.id}</button>`).join('')}</div></div>
        <div class="step glass" id="st-av"><div class="step-h ${ok(d.photosAvant.length)}"><span class="n">${N()}</span><b>Photos avant intervention</b><span class="idtag">conseillé</span></div>${grid('photosAvant', 'Photo avant', 2)}</div>
        <div class="step glass" id="st-trav"><div class="step-h ${ok(d.travaux.trim().length > 4)}"><span class="n">${N()}</span><b>Description des travaux réalisés</b></div>
          <div class="flags" style="margin-bottom:10px">${CR.PHRASES.map(p => `<button class="chip" data-act="cr-phrase" data-v="${esc(p)}">+ ${esc(p)}</button>`).join('')}</div>
          <textarea class="textarea" data-cr="travaux" placeholder="Ex. : Remplacement robinet SCHELL Suisse, contrôle étanchéité OK…" style="min-height:150px">${esc(d.travaux)}</textarea></div>
        <div class="step glass" id="st-mat"><div class="step-h ${ok(d.materiel.length)}"><span class="n">${N()}</span><b>Matériel & pièces posés</b></div>
          ${d.materiel.map((m, i) => `<div class="mat-row"><span class="f1"><b>${esc(m.nom)}</b></span>
            <button class="icon-btn" data-act="mat-q" data-i="${i}" data-v="-1" aria-label="Moins">${ic('minus')}</button><b class="num" style="min-width:34px;text-align:center">${m.q}</b>
            <button class="icon-btn" data-act="mat-q" data-i="${i}" data-v="1" aria-label="Plus">${ic('plus')}</button></div>`).join('') || '<p style="color:var(--text-3);margin-bottom:10px">Aucun matériel noté.</p>'}
          <div class="flags" style="margin:10px 0">${CR.CATALOGUE.map(p => `<button class="chip" data-act="mat-add" data-v="${esc(p)}">+ ${esc(p)}</button>`).join('')}</div>
          <div class="input-wrap"><input class="input" id="mat-free" placeholder="Autre pièce (désignation)…"><button class="icon-btn" data-act="mat-free" aria-label="Ajouter">${ic('plus')}</button></div></div>
        <div class="step glass" id="st-ph"><div class="step-h ${ok(d.photos.length)}"><span class="n">${N()}</span><b>Photos après intervention</b></div>
          ${grid('photos', 'Photo après intervention', 2)}
          <p style="color:var(--text-3);font-size:.82em;margin-top:10px">${ic('pin').replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} La position GPS est enregistrée sous chaque photo.</p></div>
        <div class="step glass" id="st-ck"><div class="step-h ${ok(ckDone)}"><span class="n">${N()}</span><b>Contrôles de fin d'intervention</b></div>
          <div class="checks">${CR.CHECKS.map(([k, l]) => `<label class="check"><input type="checkbox" data-ck="${k}" ${d.checklist[k] ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></div>
        <div class="step glass" id="st-suite"><div class="step-h ok"><span class="n">${N()}</span><b>Suite à donner</b></div>
          <div class="seg">${[['aucune', 'Terminé'], ['retour', 'Retour à prévoir'], ['devis', 'Devis à faire']].map(([k, l]) => `<button class="${d.suite.type === k ? 'on' : ''}" data-act="cr-suite" data-v="${k}">${l}</button>`).join('')}</div>
          ${d.suite.type !== 'aucune' ? `<textarea class="textarea" style="margin-top:12px;min-height:90px" data-cr="suiteNote" placeholder="Précisez : pièce à commander, travaux complémentaires…">${esc(d.suite.note)}</textarea>` : ''}</div>
        <div class="step glass" id="st-sig"><div class="step-h ${ok(d.signataire && d.sigClient)}"><span class="n">${N()}</span><b>Signature du client</b></div>
          <div class="field"><label class="label" for="cr_sign">Nom du signataire</label><input class="input" id="cr_sign" data-cr="signataire" value="${esc(d.signataire)}" placeholder="Ex. : Kaufmann" autocomplete="off"></div>
          ${sigBox(d.sigClient, 'sigClient', 'Signature du client')}
          <div class="label" style="margin:16px 0 8px">Satisfaction du client</div>
          <div class="stars">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= d.satisfaction ? 'on' : ''}" data-act="cr-star" data-v="${i}" aria-label="${i} sur 5">${ic('star')}</button>`).join('')}</div>
          <div class="field" style="margin-top:14px"><label class="label" for="cr_mail">Email du client (envoi du rapport)</label><input class="input" id="cr_mail" type="email" data-cr="emailClient" value="${esc(d.emailClient)}" placeholder="client@exemple.fr"></div></div>
        <div class="step glass" id="st-sig"><div class="step-h ${ok(d.signataire && d.sigClient)}"><span class="n">4</span><b>Signature du client</b></div>
          <div class="field"><label class="label" for="cr_sign">Nom du signataire</label><input class="input" id="cr_sign" data-cr="signataire" value="${esc(d.signataire)}" placeholder="Ex. : Kaufmann" autocomplete="off"></div>
          ${sigBox(d.sigClient, 'sigClient', 'Signature du client')}</div>
        <div class="step glass" id="st-pay"><div class="step-h ok"><span class="n">${N()}</span><b>Paiement à récupérer chez le client ?</b></div>
          <div class="seg"><button class="${d.paiement.oui ? 'on yes' : ''}" data-act="cr-pay" data-v="1">Oui</button><button class="${!d.paiement.oui ? 'on no' : ''}" data-act="cr-pay" data-v="0">Non</button></div>
          ${d.paiement.oui ? `<div class="grid-2" style="margin-top:12px"><div class="field"><label class="label" for="cr_m">Montant (€)</label><input class="input num" id="cr_m" inputmode="decimal" data-cr="montant" value="${esc(d.paiement.montant)}" placeholder="0,00"></div>
            <div class="field"><label class="label" for="cr_mode">Mode</label><select class="select" id="cr_mode" data-cr="mode">${['Chèque', 'Espèces', 'Carte bancaire', 'Virement'].map(m => `<option ${m === d.paiement.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></div></div>` : ''}</div>
        <div class="step glass" id="st-tech"><div class="step-h ${ok(d.sigTech)}"><span class="n">${N()}</span><b>Signature technicien</b></div>${sigBox(d.sigTech, 'sigTech', 'Signature technicien — ' + Session.user.nom)}</div>
        <div class="step glass" id="st-h"><div class="step-h ${ok(d.heures > 0)}"><span class="n">${N()}</span><b>Nombre d'heures noté sur la fiche</b></div>
          <div class="hours"><button class="icon-btn" data-act="cr-h" data-v="-0.5" aria-label="Moins une demi-heure">${ic('minus')}</button>
            <input class="input" inputmode="decimal" data-cr="heures" value="${String(d.heures).replace('.', ',')}" aria-label="Heures">
            <button class="icon-btn" data-act="cr-h" data-v="0.5" aria-label="Plus une demi-heure">${ic('plus')}</button></div>
          <p style="color:var(--text-3);font-size:.82em;margin-top:8px">Durée prévue : ${D.dur(iv.dureePrevue)}${iv.debut ? ` · démarrée à ${D.hm(new Date(iv.debut))}` : ''}</p></div>
        <div class="sticky-actions"><button class="btn btn-success btn-xl btn-block" data-act="close-iv" data-id="${iv.id}" data-metal="silver" data-fx-block>${ic('lock')}CLÔTURER L'INTERVENTION</button>
          <span style="text-align:center;color:var(--text-3);font-size:.8em">${ic('gps').replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} Votre position sera demandée et transmise au siège</span></div>
      </div>`
    };
  },

  /* ── D. Mes activités ──────────────────────────────────────────── */
  activites() {
    const me = Session.user.id; const now = new Date(); const mon = D.monday(now);
    const acts = Store.data.activites.filter(a => a.userId === me);
    const ivActs = Ouvrier.myIvs().filter(i => i.debut).map(i => ({ id: i.id, type: 'intervention', debut: i.debut, fin: i.fin, note: `${i.numero} · ${Fiche.ctx(i).c.nom} — ${Fiche.ctx(i).st.ville}`, ivId: i.id, live: !i.fin }));
    const run = Store.data.running[me];
    const all = [...acts, ...ivActs].sort((a, b) => new Date(b.debut) - new Date(a.debut));
    const mins = (a) => ((a.fin ? new Date(a.fin) : now) - new Date(a.debut)) / 60000;
    const sumIf = (f) => all.filter(f).reduce((s, a) => s + (a.type === 'pause' ? 0 : mins(a)), 0);
    const todayMin = sumIf(a => D.same(new Date(a.debut), now));
    const weekMin = sumIf(a => new Date(a.debut) >= mon);
    const closedWeek = Ouvrier.myIvs().filter(i => i.cloture && new Date(i.cloture.at) >= mon).length;
    const groups = {}; all.forEach(a => { const k = D.ymd(new Date(a.debut)); (groups[k] = groups[k] || []).push(a); });
    return {
      top: `<div class="topbar"><h2>Mes activités</h2><button class="btn btn-primary btn-sm" data-act="declare">${ic('plus')}Déclarer</button></div>`,
      html: `<div class="view-inner">
        <div class="stat-row stagger"><div class="stat glass"><small>Aujourd'hui</small><b>${D.dur(todayMin)}</b></div><div class="stat glass"><small>Semaine</small><b>${D.dur(weekMin)}</b></div><div class="stat glass"><small>Clôturées</small><b>${closedWeek}</b></div></div>
        ${run ? `<div class="declare glass" style="margin:0 0 6px;border-color:rgba(255,182,39,.4)"><div class="state"><small>En cours</small><b class="live"><span class="live-dot"></span>${esc(ACT_TYPES[run.type].label)} · ${D.durTxt(mins(run))}</b>${run.note ? `<span style="color:var(--text-3);font-size:.85em">${esc(run.note)}</span>` : ''}</div><button class="btn btn-ghost" data-act="act-stop">${ic('stop')}Terminer</button></div>` : ''}
        ${Object.keys(groups).sort().reverse().map(k => { const d = new Date(k + 'T12:00'); return `<div class="group-t">${D.same(d, now) ? "Aujourd'hui" : D.long(d)}</div><div class="stagger">${groups[k].map(a => { const t = ACT_TYPES[a.type] || ACT_TYPES.trajet; return `
          <${a.ivId ? `button data-go="#/fiche/${a.ivId}"` : 'div'} class="arow glass" style="width:100%;text-align:left"><span class="ai" style="background:${t.bg};color:${t.c}">${ic(t.ic)}</span>
            <span class="at"><b>${esc(t.label)}</b><span>${esc(a.note || '')}</span></span>
            <span class="ad"><span style="display:block">${D.hm(new Date(a.debut))}–${a.fin ? D.hm(new Date(a.fin)) : '…'}</span><span style="color:var(--text-3);font-size:.85em">${a.fin ? D.dur(mins(a)) : '<span class="live-dot"></span>en cours'}</span></span>
          </${a.ivId ? 'button' : 'div'}>`; }).join('')}</div>`; }).join('') || `<div class="empty">${ic('clock')}<b>Aucune activité</b>Utilisez « Déclarer » pour noter un trajet, une pause…</div>`}
      </div>`
    };
  },

  /* ── D. Compte ─────────────────────────────────────────────────── */
  compte() {
    const u = Session.user; const p = App.state.geoPerm || 'prompt';
    const geoTxt = { granted: ['ok', 'Autorisée'], denied: ['err', 'Refusée — à autoriser dans le navigateur'], prompt: ['warn', 'Sera demandée à la clôture'] }[p] || ['warn', p];
    const pend = Sync.pending(); const online = navigator.onLine;
    const last = Geo.last;
    return {
      top: `<div class="topbar"><h2>Compte</h2></div>`,
      html: `<div class="view-inner stagger">
        <div class="profile glass">${UI.av(u)}<div><h3>${esc(u.nom)}</h3><code>${esc(u.code)}</code><div style="color:var(--text-2);font-size:.9em;margin-top:2px">${esc(u.metier || '')}${u.vehicule ? ' · ' + esc(u.vehicule) : ''}</div></div></div>
        <div class="glass card" style="padding:4px 0">
          <div class="srow"><span class="si" style="color:var(--cyan)">${ic('gps')}</span><span class="st"><b>Géolocalisation</b><span><i class="dot ${geoTxt[0]}"></i>${geoTxt[1]}${last ? `<br>Dernière position :<br>${geoTag(last.lat, last.lng, { by: u.id, acc: last.acc })}` : ''}</span></span><button class="btn btn-ghost btn-sm" data-act="geo-test">Tester</button></div>
          <div class="srow"><span class="si" style="color:${online ? 'var(--done)' : 'var(--run)'}">${ic('wifi')}</span><span class="st"><b>${online ? 'En ligne' : 'Hors ligne'}</b><span>${online ? 'Les clôtures partent immédiatement au siège.' : 'Vos fiches sont gardées sur le téléphone et partiront au retour du réseau.'}</span></span></div>
          <div class="srow"><span class="si" style="color:var(--plan)">${ic('sync')}</span><span class="st"><b>Synchronisation</b><span>${pend ? `${pend} envoi(s) en attente` : 'Tout est transmis au siège'}${Store.data.updatedAt ? ` · ${D.ago(new Date(Store.data.updatedAt))}` : ''}</span></span><button class="btn btn-ghost btn-sm" data-act="sync">Synchroniser</button></div>
          <div class="srow"><span class="si">${ic('eye')}</span><span class="st"><b>Thème clair</b><span>Fond blanc (sinon thème sombre)</span></span><button class="switch ${(App.prefs.theme || 'light') === 'light' ? 'on' : ''}" data-act="theme-toggle" aria-label="Thème clair"></button></div>
          <div class="srow"><span class="si">${ic('text')}</span><span class="st"><b>Grand texte</b><span>Agrandit les textes et les boutons</span></span><button class="switch ${App.prefs.text === 'xl' ? 'on' : ''}" data-act="text-size" aria-label="Grand texte"></button></div>
          ${App.installEvt ? `<div class="srow"><span class="si" style="color:var(--accent-2)">${ic('plus')}</span><span class="st"><b>Installer l'application</b><span>Ajoute GFYM sur l'écran d'accueil</span></span><button class="btn btn-primary btn-sm" data-act="install">Installer</button></div>` : ''}
        </div>
        <button class="btn btn-danger btn-block btn-xl" style="margin-top:16px" data-act="logout">${ic('logout')}Déconnexion</button>
        <p style="text-align:center;color:var(--text-3);font-size:.78em;margin-top:18px">GFYM Terrain · v1.0 · ${esc(Store.data.company.groupe)}</p>
      </div>`
    };
  }
};

/* ════════════════ Actions ouvrier ════════════════ */
Object.assign(App.actions, {
  day(el) { App.state.day = new Date(el.dataset.d + 'T12:00'); App.render(true); },
  month(el) { const d = new Date(App.state.day); d.setDate(1); d.setMonth(d.getMonth() + (+el.dataset.d)); App.state.day = d; App.render(true); },
  async refresh() {
    App.state.loading = true; App.render(true); await Sync.flush(); Store.load();
    setTimeout(() => { App.state.loading = false; App.render(true); UI.toast('ok', 'Planning à jour', 'Synchronisé avec le siège'); }, 650);
  },
  'plan-menu'() {
    UI.menu([
      { ic: 'today', label: "Aller à aujourd'hui", fn: () => { App.state.day = new Date(); App.render(true); } },
      { ic: 'filter', label: App.state.onlyRemain ? 'Afficher toutes les interventions' : 'Afficher seulement le restant', fn: () => { App.state.onlyRemain = !App.state.onlyRemain; App.render(true); } },
      { ic: 'clock', label: 'Mes activités', fn: () => App.go('#/activites') },
      { ic: 'user', label: 'Mon compte', fn: () => App.go('#/compte') }
    ]);
  },
  'plan-more'() {
    UI.menu([
      { ic: 'sync', label: 'Synchroniser maintenant', fn: () => App.actions.refresh() },
      { ic: 'text', label: App.prefs.text === 'xl' ? 'Texte normal' : 'Grand texte', fn: () => App.actions['text-size']() },
      { sep: true },
      { ic: 'logout', label: 'Déconnexion', danger: true, fn: () => App.actions.logout() }
    ]);
  },
  'toggle-sec'(el) { const s = el.closest('.sec'); const k = s.dataset.sec; const open = !s.classList.contains('open'); s.classList.toggle('open', open); el.setAttribute('aria-expanded', open); App.state.secs[k] = open; },
  'toggle-desc'(el) { App.state.descOpen[el.dataset.id] = !App.state.descOpen[el.dataset.id]; App.render(true); },
  'copy-addr'(el) { UI.copy(el.dataset.v, 'Adresse copiée'); },
  locked() { UI.toast('warn', 'Fiche clôturée — Lecture seule', 'Seul l\'administrateur peut modifier une fiche clôturée.'); },
  edit(el) {
    const iv = Store.iv(el.dataset.id);
    if (isClosed(iv) && !Session.isAdmin()) return App.actions.locked();
    App.state.edit[iv.id] = !App.state.edit[iv.id]; App.state.secs.sec_info = true; App.render(true);
    if (App.state.edit[iv.id]) UI.toast('info', 'Mode modification', 'Modifiez les informations puis enregistrez.');
  },
  'edit-cancel'(el) { delete App.state.edit[el.dataset.id]; App.render(true); },
  'toggle-flag'(el) {
    const iv = Store.iv(App.route.id); const f = el.dataset.f;
    App.state.flagDraft = App.state.flagDraft || [...iv.drapeaux];
    const i = App.state.flagDraft.indexOf(f); i >= 0 ? App.state.flagDraft.splice(i, 1) : App.state.flagDraft.push(f);
    el.classList.toggle('on');
  },
  'edit-save'(el) {
    const iv = Store.iv(el.dataset.id); if (isClosed(iv) && !Session.isAdmin()) return App.actions.locked();
    const v = (id) => $('#' + id)?.value.trim();
    iv.noteTech = v('e_note') ?? iv.noteTech;
    iv.logement = { type: v('e_lgt'), locataire: v('e_loc'), etage: v('e_etage'), porte: v('e_porte') };
    $$('[data-commun]').forEach(c => iv.communs[c.dataset.commun] = c.checked);
    if (App.state.flagDraft) iv.drapeaux = App.state.flagDraft; App.state.flagDraft = null;
    Store.log(iv, 'Fiche modifiée par le technicien'); Store.save({ type: 'update', id: iv.id });
    delete App.state.edit[iv.id]; App.render(true); UI.toast('ok', 'Modifications enregistrées');
  },
  'fiche-more'(el) {
    const iv = Store.iv(el.dataset.id); const { addr1 } = Fiche.ctx(iv);
    UI.menu([
      { ic: 'pdf', label: 'Compte rendu PDF', fn: () => Pdf.make(iv) },
      { ic: 'copy', label: 'Copier le numéro ' + iv.numero, fn: () => UI.copy(iv.numero, 'Numéro copié') },
      { ic: 'nav', label: 'Itinéraire GPS', fn: () => window.open(routeUrl(addr1), '_blank') },
      { ic: 'phone', label: 'Appeler le siège', fn: () => { location.href = 'tel:' + Store.data.company.tel.replace(/\s/g, ''); } }
    ]);
  },
  pj(el) { Fiche.pjSheet(Store.iv(el.dataset.id)); },
  'view-photo'(el) { Fiche.viewPhoto(Store.iv(el.dataset.iv || App.route.id), el.dataset.id); },
  'view-sig'(el) { UI.viewer(Media.get(el.dataset.id), el.dataset.l, '', true); },
  async start(el) {
    const iv = Store.iv(el.dataset.id);
    iv.statut = 'en_cours'; iv.debut = new Date().toISOString();
    let g = null; try { g = await Geo.get({ timeout: 6000, maximumAge: 120000, enableHighAccuracy: false }); } catch (e) { }
    Store.log(iv, 'Intervention démarrée', g ? { lat: g.lat, lng: g.lng } : {});
    Sync.push('update', { id: iv.id, statut: iv.statut, debut: iv.debut });
    App.render(true); UI.toast('ok', 'Intervention démarrée', `Début enregistré à ${D.hm(new Date(iv.debut))}`);
  },

  /* Compte rendu */
  'cr-dom'(el) { const iv = Store.iv(App.route.id); iv.crDraft.domaine = el.dataset.v; Store.save(); $$('.domain').forEach(b => b.classList.toggle('on', b === el)); el.closest('.step').querySelector('.step-h').classList.add('ok'); },
  'cr-pay'(el) { const iv = Store.iv(App.route.id); iv.crDraft.paiement.oui = el.dataset.v === '1'; Store.save(); App.render(true); },
  'cr-h'(el) { const iv = Store.iv(App.route.id); iv.crDraft.heures = Math.max(0, Math.round((Number(iv.crDraft.heures) + Number(el.dataset.v)) * 2) / 2); Store.save(); const i = $('[data-cr="heures"]'); i.value = String(iv.crDraft.heures).replace('.', ','); },
  'ph-del'(el) { const iv = Store.iv(App.route.id); const k = el.dataset.k || 'photos'; iv.crDraft[k] = iv.crDraft[k].filter(p => p.id !== el.dataset.id); Media.del(el.dataset.id); Store.save(); App.render(true); },
  'cr-phrase'(el) { const iv = Store.iv(App.route.id); const d = iv.crDraft; d.travaux = (d.travaux.trim() ? d.travaux.trim().replace(/\.?$/, '. ') : '') + el.dataset.v + '.'; Store.save(); App.render(true); },
  'mat-add'(el) { const d = Store.iv(App.route.id).crDraft; const f = d.materiel.find(m => m.nom === el.dataset.v); f ? f.q++ : d.materiel.push({ nom: el.dataset.v, q: 1 }); Store.save(); App.render(true); },
  'mat-free'() { const v = $('#mat-free').value.trim(); if (!v) return UI.toast('warn', 'Saisissez la désignation de la pièce'); App.actions['mat-add']({ dataset: { v } }); },
  'mat-q'(el) { const d = Store.iv(App.route.id).crDraft; const m = d.materiel[+el.dataset.i]; m.q += +el.dataset.v; if (m.q <= 0) d.materiel.splice(+el.dataset.i, 1); Store.save(); App.render(true); },
  'cr-suite'(el) { const d = Store.iv(App.route.id).crDraft; d.suite.type = el.dataset.v; Store.save(); App.render(true); },
  'cr-star'(el) { const d = Store.iv(App.route.id).crDraft; d.satisfaction = +el.dataset.v; Store.save(); $$('.stars button').forEach((b, i) => b.classList.toggle('on', i < d.satisfaction)); },
  async enroute(el) {
    const iv = Store.iv(el.dataset.id); const { c, st } = Fiche.ctx(iv); const eta = new Date(Date.now() + 25 * 60000);
    iv.enRoute = new Date().toISOString(); Store.log(iv, 'Technicien en route (client prévenu)'); Sync.push('update', { id: iv.id, enRoute: iv.enRoute });
    const tel = (st.contacts?.[0]?.tel || '').replace(/[^\d+]/g, '');
    const msg = `GFYM : bonjour, votre technicien ${Session.user.prenom} est en route pour l'intervention ${iv.numero} (${st.adresse}). Arrivée estimée vers ${D.hm(eta)}. Merci.`;
    App.render(true); UI.toast('ok', 'Statut « en route » envoyé au siège', 'Le SMS au client s\'ouvre');
    if (tel) location.href = `sms:${tel}?body=${encodeURIComponent(msg)}`;
  },
  async sign(el) {
    const iv = Store.iv(App.route.id); const k = el.dataset.k; const cur = iv.crDraft[k];
    const data = await UI.signaturePad(el.dataset.l, cur ? Media.get(cur.id) : null); if (!data) return;
    const id = uid('sg'); await Media.put(id, data); if (cur) Media.del(cur.id);
    iv.crDraft[k] = { id, t: new Date().toISOString() }; Store.save(); App.render(true); UI.toast('ok', 'Signature enregistrée');
  },
  'close-iv'(el) { Closure.start(Store.iv(el.dataset.id)); },

  /* Activités */
  declare() { Declare.open(); },
  'act-stop'() {
    const me = Session.user.id; const r = Store.data.running[me]; if (!r) return;
    r.fin = new Date().toISOString(); Store.data.activites.push(r); delete Store.data.running[me];
    Sync.push('activity', r); App.render(true); UI.toast('ok', 'Activité terminée', `${ACT_TYPES[r.type].label} · ${D.durTxt((new Date(r.fin) - new Date(r.debut)) / 60000)}`);
  },

  /* Compte */
  async 'geo-test'() {
    UI.toast('info', 'Recherche de la position…', 'Autorisez la localisation si le navigateur le demande.');
    try { const g = await Geo.get(); App.state.geoPerm = 'granted'; App.render(true); UI.toast('ok', 'Position trouvée', `${fmtGps(g.lat, g.lng, 4)}${geoAddr(g.lat, g.lng) ? ' (' + geoAddr(g.lat, g.lng) + ')' : ''} · ±${Math.round(g.acc)} m`); }
    catch (e) { App.state.geoPerm = await Geo.permission(); App.render(true); UI.toast('err', 'Position indisponible', Geo.errText(e), 7000); }
  },
  async sync() { await Sync.flush(); App.render(true); UI.toast('ok', 'Synchronisation terminée', Sync.pending() ? `${Sync.pending()} en attente` : 'Tout est transmis'); },
  'theme-toggle'() { App.prefs.theme = (App.prefs.theme || 'light') === 'light' ? 'dark' : 'light'; App.savePrefs(); App.render(true); window.FX?.retheme(); },
  'text-size'() { App.prefs.text = App.prefs.text === 'xl' ? '' : 'xl'; App.savePrefs(); App.render(true); },
  async install() { if (!App.installEvt) return; App.installEvt.prompt(); await App.installEvt.userChoice; App.installEvt = null; App.render(true); }
});

/* Saisie du compte rendu (sauvegarde du brouillon à chaque frappe) */
document.addEventListener('input', (e) => {
  const k = e.target.dataset.cr; if (!k || !App.route || App.route.name !== 'cr') return;
  const iv = Store.iv(App.route.id); const d = iv.crDraft; const v = e.target.value;
  if (k === 'montant') d.paiement.montant = v; else if (k === 'mode') d.paiement.mode = v;
  else if (k === 'suiteNote') d.suite.note = v;
  else if (k === 'heures') d.heures = parseFloat(v.replace(',', '.')) || 0; else d[k] = v;
  clearTimeout(App._crT); App._crT = setTimeout(() => Store.save(), 400);
  const st = e.target.closest('.step'); if (st && (k === 'travaux')) st.querySelector('.step-h').classList.toggle('ok', v.trim().length > 4);
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset.ck; if (!k || App.route?.name !== 'cr') return;
  const d = Store.iv(App.route.id).crDraft; d.checklist[k] = e.target.checked; Store.save();
  $('#st-ck .step-h').classList.toggle('ok', CR.CHECKS.every(c => d.checklist[c[0]]));
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.act !== 'ph-add') return;
  const key = e.target.dataset.k || 'photos';
  const f = e.target.files?.[0]; if (!f) return;
  const iv = Store.iv(App.route.id);
  UI.toast('info', 'Photo en cours d\'ajout…', 'Récupération de la position GPS');
  const data = await compressImage(f); const id = uid('ph'); await Media.put(id, data);
  let g = null; try { g = await Geo.get({ timeout: 10000, maximumAge: 60000 }); } catch (err) { }
  iv.crDraft[key].push({ id, lat: g?.lat ?? null, lng: g?.lng ?? null, acc: g?.acc ?? null, by: Session.user.id, t: new Date().toISOString() });
  Store.save(); App.render(true);
  UI.toast(g ? 'ok' : 'warn', 'Photo ajoutée', g ? `GPS ${fmtGps(g.lat, g.lng, 4)}${geoAddr(g.lat, g.lng) ? ' (' + geoAddr(g.lat, g.lng) + ')' : ''}` : 'Position indisponible pour cette photo');
});

/* ════════════════ Clôture géolocalisée ════════════════ */
const Closure = {
  missing(iv) {
    const d = iv.crDraft || {}; const m = [];
    if (!d.domaine) m.push(['st-dom', 'Sur quoi intervenons-nous ?']);
    if (!d.travaux || d.travaux.trim().length < 5) m.push(['st-trav', 'Description des travaux']);
    const rg = Session.user?.reglages || {};
    if (rg.photosObl !== false && !d.photos?.length) m.push(['st-ph', 'Au moins une photo après intervention']);
    if (!d.signataire?.trim()) m.push(['st-sig', 'Nom du signataire']);
    if (rg.sigObl !== false && !d.sigClient) m.push(['st-sig', 'Signature du client']);
    if (d.paiement?.oui && !(parseFloat(String(d.paiement.montant).replace(',', '.')) > 0)) m.push(['st-pay', 'Montant du paiement']);
    if (!d.sigTech) m.push(['st-tech', 'Signature technicien']);
    CR.CHECKS.forEach(([k, l]) => { if (!d.checklist?.[k]) m.push(['st-ck', 'Contrôle : ' + l]); });
    if (!(d.heures > 0)) m.push(['st-h', "Nombre d'heures"]);
    return m;
  },
  start(iv) {
    const m = Closure.missing(iv);
    if (m.length) {
      UI.sheet(`<h3>Il manque ${m.length} élément${m.length > 1 ? 's' : ''}</h3><p class="sub">Complétez le compte rendu avant de clôturer :</p>
        ${m.map(([id, l]) => `<button class="menu-item" data-to="${id}">${ic('alert')}<span>${esc(l)}</span></button>`).join('')}`)
        .addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (!b) return; UI.closeSheet(true); const t = document.getElementById(b.dataset.to); t?.scrollIntoView({ behavior: 'smooth', block: 'center' }); t?.classList.add('shake'); setTimeout(() => t?.classList.remove('shake'), 500); });
      return;
    }
    const { c, st } = Fiche.ctx(iv);
    const sh = UI.sheet(`<div class="geo"><div class="radar" id="radar"><span data-orb="searching" data-size="64">${ic('gps')}</span></div>
      <h3>Clôturer l'intervention ${esc(iv.numero)} ?</h3>
      <p class="sub" id="geo-msg">${esc(c.nom)} — ${esc(st.adresse)}, ${esc(st.ville)}<br>Votre position GPS va être demandée puis transmise au siège avec le compte rendu. <b>La fiche sera ensuite verrouillée.</b></p>
      <div id="geo-res"></div>
      <div id="geo-btns" class="grid-2"><button class="btn btn-ghost" data-g="cancel">Annuler</button><button class="btn btn-success" data-g="go">${ic('gps')}Localiser & clôturer</button></div></div>`, { dismissable: true });
    sh.addEventListener('click', (e) => { const g = e.target.closest('[data-g]')?.dataset.g; if (!g) return; Closure.step(iv, g, sh); });
  },
  async step(iv, g, sh) {
    const radar = $('#radar', sh), msg = $('#geo-msg', sh), btns = $('#geo-btns', sh), res = $('#geo-res', sh);
    if (g === 'cancel') return UI.closeSheet(true);
    if (g === 'done') { UI.closeSheet(true); return App.go('#/planning', true); }
    if (g === 'nogps') {
      const ok = await UI.confirm({ title: 'Clôturer sans position ?', text: 'La clôture sera signalée au siège comme « sans position GPS ». Le responsable pourra vous contacter.', ok: 'Clôturer quand même', danger: true, icon: 'alert' });
      if (!ok) return Closure.start(iv);
      return Closure.finish(iv, null, Closure._lastErr, null);
    }
    // Demande de position
    radar.className = 'radar'; msg.innerHTML = '<b>Recherche de votre position…</b><br>Si le téléphone vous le demande, appuyez sur <b>« Autoriser »</b>.';
    btns.innerHTML = `<button class="btn btn-ghost btn-block" disabled style="grid-column:1/-1">Localisation en cours…</button>`;
    try {
      const pos = await Geo.get();
      radar.className = 'radar ok';
      const { st } = Fiche.ctx(iv); const dist = st.lat != null ? distM(st.lat, st.lng, pos.lat, pos.lng) : null;
      msg.innerHTML = '<b>Position obtenue</b>';
      res.innerHTML = `<div class="geo-res">${Fiche.kv('Coordonnées', `<span class="num" style="color:var(--cyan)">${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}</span>`, true)}${Fiche.kv('Précision', `± ${Math.round(pos.acc)} m`)}${dist != null ? Fiche.kv('Distance au chantier', fmtDist(dist)) : ''}</div>`;
      const addr = await Geo.reverse(pos.lat, pos.lng);
      await Closure.finish(iv, pos, null, addr, dist);
    } catch (e) {
      Closure._lastErr = e; radar.className = 'radar err';
      msg.innerHTML = `<b style="color:var(--danger)">Position non obtenue</b><br>${esc(Geo.errText(e))}`;
      btns.innerHTML = `<button class="btn btn-ghost" data-g="nogps">Sans position</button><button class="btn btn-primary" data-g="go">${ic('refresh')}Réessayer</button>`;
    }
  },
  async finish(iv, pos, err, addr, dist) {
    const u = Session.user; const now = new Date(); const d = iv.crDraft;
    if (!iv.debut) iv.debut = new Date(now.getTime() - iv.dureePrevue * 60000).toISOString();
    iv.fin = now.toISOString();
    iv.cr = { domaine: d.domaine, travaux: d.travaux.trim(), photos: d.photos, signataire: d.signataire.trim(), sigClient: d.sigClient, sigTech: d.sigTech,
      paiement: { oui: d.paiement.oui, montant: d.paiement.oui ? parseFloat(String(d.paiement.montant).replace(',', '.')) : 0, mode: d.paiement.oui ? d.paiement.mode : '' }, heures: d.heures,
      photosAvant: d.photosAvant, materiel: d.materiel, checklist: d.checklist, suite: d.suite, satisfaction: d.satisfaction, emailClient: d.emailClient.trim() };
    delete iv.crDraft;
    iv.cloture = pos
      ? { by: u.id, byName: u.nom, byCode: u.code, at: now.toISOString(), gps: 'ok', lat: pos.lat, lng: pos.lng, acc: pos.acc, addr, dist }
      : { by: u.id, byName: u.nom, byCode: u.code, at: now.toISOString(), gps: 'refused', gpsMsg: Geo.errText(err), lat: null, lng: null, acc: null, addr: null, dist: null };
    iv.statut = 'realisee';
    Store.log(iv, pos ? 'Compte rendu rempli et fiche clôturée' : 'Fiche clôturée sans position GPS', pos ? { lat: pos.lat, lng: pos.lng, gps: 'ok' } : { gps: 'refused' });
    Store.log(iv, 'Clôture transmise au siège');
    const r = Store.data.running[u.id]; if (r && r.ivId === iv.id) { r.fin = iv.fin; Store.data.activites.push(r); delete Store.data.running[u.id]; }
    Sync.push('closure', { intervention: iv.id, numero: iv.numero, qui: { id: u.id, nom: u.nom, matricule: u.code }, quand: { cloture: iv.cloture.at, planifie: iv.planifie, debut: iv.debut, fin: iv.fin },
      ou: pos ? { lat: pos.lat, lng: pos.lng, precision: pos.acc, adresse: addr, carte: mapsUrl(pos.lat, pos.lng) } : null, compteRendu: iv.cr });
    App.state.lastClosed = iv.id;
    // Écran de succès
    UI.sheet(`<div class="geo"><svg class="success-check" viewBox="0 0 110 110"><circle cx="55" cy="55" r="50"/><path d="M33 57l15 15 30-32"/></svg>
      <h3>Intervention clôturée</h3><p class="sub">Transmise au siège le ${D.frhms(now)}${pos ? `<br>${geoTag(pos.lat, pos.lng, { by: u.id, addr: addr, acc: pos.acc, dec: 5 })}` : '<br><b style="color:var(--danger)">Sans position GPS</b>'}</p>
      <div class="ro-banner" style="text-align:left">${ic('lock')}<span>La fiche est maintenant verrouillée (lecture seule).</span></div>
      <button class="btn btn-ghost btn-block" data-r="mail" style="margin-bottom:10px">${ic('send')}Envoyer le rapport au client</button>
      <div class="grid-2"><button class="btn btn-ghost" data-r="pdf">${ic('pdf')}PDF</button><button class="btn btn-primary" data-r="plan">Retour au planning</button></div></div>`, { onClose: () => App.go('#/planning', true) })
      .addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r === 'pdf') Pdf.make(iv); if (r === 'mail') CR.mail(iv); if (r === 'plan') { UI._sheet.onClose = null; UI.closeSheet(); App.go('#/planning', true); } });
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  }
};

/* ════════════════ Déclarer (activité / hors planning) ════════════════ */
const Declare = {
  open() {
    const sh = UI.sheet(`<h3>Déclarer</h3><p class="sub">Que faites-vous en ce moment ?</p>
      <div class="act-grid">${Object.entries(ACT_TYPES).filter(([k]) => k !== 'intervention').map(([k, t]) => `<button class="act" data-t="${k}"><span style="color:${t.c}">${ic(t.ic)}</span>${t.label}</button>`).join('')}
        ${Session.user.reglages?.horsPlanning === false ? '' : `<button class="act" data-t="hors" style="border-color:rgba(232,12,132,.4)"><span style="color:var(--accent-2)">${ic('plus')}</span>Intervention hors planning</button>`}</div>
      <div id="dc-form"></div>`);
    sh.addEventListener('click', (e) => {
      const a = e.target.closest('.act'); if (a) { $$('.act', sh).forEach(x => x.classList.toggle('on', x === a)); return a.dataset.t === 'hors' ? Declare.hors(sh) : Declare.form(sh, a.dataset.t); }
      const b = e.target.closest('[data-dc]'); if (b) Declare.submit(sh, b.dataset.dc);
    });
  },
  form(sh, type) {
    const now = new Date();
    $('#dc-form', sh).innerHTML = `<input type="hidden" id="dc-type" value="${type}">
      <div class="field"><label class="label" for="dc-note">Précision (facultatif)</label><input class="input" id="dc-note" placeholder="Ex. : Dépôt → Sarre-Union"></div>
      <button class="btn btn-primary btn-block btn-xl" data-dc="start">${ic('play')}Démarrer maintenant</button>
      <div class="section-t">ou saisir une durée passée</div>
      <div class="grid-2"><div class="field"><label class="label" for="dc-a">Début</label><input class="input" type="time" id="dc-a" value="${D.hm(new Date(now - 3600000))}"></div><div class="field"><label class="label" for="dc-b">Fin</label><input class="input" type="time" id="dc-b" value="${D.hm(now)}"></div></div>
      <button class="btn btn-ghost btn-block" data-dc="past">${ic('check')}Enregistrer cette activité</button>`;
    $('#dc-note', sh).focus();
  },
  hors(sh) {
    const cl = Store.data.clients;
    $('#dc-form', sh).innerHTML = `
      <div class="field"><label class="label" for="h-site">Client & adresse</label><select class="select" id="h-site">${cl.map(c => `<optgroup label="${esc(c.nom)}">${c.sites.map(s => `<option value="${c.id}|${s.id}">${esc(c.nom)} — ${esc(s.adresse)}, ${esc(s.ville)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="field"><label class="label" for="h-cat">Catégorie</label><select class="select" id="h-cat">${CATEGORIES.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label class="label" for="h-desc">Motif / description</label><textarea class="textarea" id="h-desc" placeholder="Ex. : Fuite constatée sur palier, intervention immédiate"></textarea></div>
      <button class="btn btn-primary btn-block btn-xl" data-dc="hors">${ic('play')}Créer et démarrer</button>`;
  },
  submit(sh, mode) {
    const me = Session.user; const now = new Date();
    if (mode === 'hors') {
      const [cid, sid] = $('#h-site', sh).value.split('|'); const desc = $('#h-desc', sh).value.trim();
      if (!desc) { UI.toast('warn', 'Motif obligatoire', 'Décrivez rapidement la raison de l\'intervention.'); return; }
      const iv = { id: uid('iv'), numero: Store.nextNumero(), si: '—', categorie: $('#h-cat', sh).value, description: desc.toUpperCase(), clientId: cid, siteId: sid, statut: 'en_cours',
        planifie: now.toISOString(), dureePrevue: 60, debut: now.toISOString(), fin: null, drapeaux: [], communs: { EBER: false, GF2: false, SAS: false },
        logement: { type: 'LOGEMENT OCCUPE', locataire: '', etage: '', porte: '' }, equipe: [me.id], pieces: [], historique: [], cr: null, cloture: null, validation: null, horsPlanning: true, createdAt: now.toISOString(), createdBy: me.id };
      Store.data.interventions.push(iv); Store.log(iv, 'Intervention déclarée hors planning par le technicien'); Store.log(iv, 'Intervention démarrée');
      Sync.push('intervention', iv); UI.closeSheet(true); App.state.day = now; App.go('#/fiche/' + iv.id); UI.toast('ok', 'Intervention créée', iv.numero + ' · le siège est informé');
      return;
    }
    const type = $('#dc-type', sh).value; const note = $('#dc-note', sh).value.trim();
    if (mode === 'start') {
      const cur = Store.data.running[me.id]; if (cur) { cur.fin = now.toISOString(); Store.data.activites.push(cur); }
      Store.data.running[me.id] = { id: uid('ac'), userId: me.id, type, debut: now.toISOString(), fin: null, note };
      Store.save({ type: 'activity' }); UI.closeSheet(true); App.render(true); UI.toast('ok', ACT_TYPES[type].label + ' démarré(e)', 'Touchez « Terminer » à la fin.');
    } else {
      const [ha, ma] = $('#dc-a', sh).value.split(':'), [hb, mb] = $('#dc-b', sh).value.split(':');
      const a = new Date(now); a.setHours(+ha, +ma, 0, 0); const b = new Date(now); b.setHours(+hb, +mb, 0, 0);
      if (b <= a) { UI.toast('warn', 'Horaires incohérents', 'La fin doit être après le début.'); return; }
      const r = { id: uid('ac'), userId: me.id, type, debut: a.toISOString(), fin: b.toISOString(), note };
      Store.data.activites.push(r); Sync.push('activity', r); UI.closeSheet(true); App.render(true); UI.toast('ok', 'Activité enregistrée', `${ACT_TYPES[type].label} · ${D.durTxt((b - a) / 60000)}`);
    }
  }
};

/* Envoi du rapport au client (email pré-rempli ; le PDF est joint par le technicien ou envoyé par le serveur une fois Supabase branché) */
CR.mail = (iv) => {
  const { c, st } = Fiche.ctx(iv); const cr = iv.cr; const to = cr.emailClient || st.email || c.email || '';
  const body = [`Bonjour,`, ``, `Voici le compte rendu de l'intervention ${iv.numero} réalisée par GFYM.`, ``,
    `Adresse : ${st.adresse}, ${st.cp} ${st.ville}`, `Date : ${D.frhm(new Date(iv.cloture?.at || Date.now()))}`, `Technicien : ${iv.cloture?.byName || ''}`, ``,
    `Travaux réalisés :`, cr.travaux, ``, cr.materiel?.length ? `Matériel posé : ${cr.materiel.map(m => `${m.q} × ${m.nom}`).join(', ')}` : '',
    cr.suite?.type && cr.suite.type !== 'aucune' ? `Suite à donner : ${cr.suite.type === 'devis' ? 'devis à établir' : 'retour à prévoir'}${cr.suite.note ? ' — ' + cr.suite.note : ''}` : '',
    ``, `Signé par : ${cr.signataire}`, ``, `Cordialement,`, `GFYM — ${Store.data.company.tel}`].filter(l => l !== null).join('\n');
  location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(`GFYM — Compte rendu ${iv.numero}`)}&body=${encodeURIComponent(body)}`;
  Store.log(iv, `Rapport envoyé au client${to ? ' (' + to + ')' : ''}`); Store.save();
};
