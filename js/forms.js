/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Formulaires pro en plusieurs étapes (assistant)
   · Nouveau / modifier un client : SIRET, TVA, contacts, facturation…
   · Nouvel employé / dossier complet : contrat, habilitations, urgence…
   Contrôles intégrés : SIRET (Luhn), TVA FR, IBAN (mod 97), n° de
   sécurité sociale (clé), téléphones, codes postaux, emails.
   ════════════════════════════════════════════════════════════════════ */
'use strict';

/* ── Contrôles et mises en forme ─────────────────────────────────── */
const Valid = {
  digits: (v) => String(v || '').replace(/\D/g, ''),
  luhn(n) { let s = 0; for (let i = 0; i < n.length; i++) { let d = +n[n.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; } return s % 10 === 0; },
  siret(v) { const n = Valid.digits(v); return n.length === 14 && (Valid.luhn(n) || n.startsWith('356000000')); },
  siren(v) { const n = Valid.digits(v); return n.length === 9 && Valid.luhn(n); },
  tvaFromSiren(siren) { const n = +Valid.digits(siren).slice(0, 9); if (!n) return ''; return 'FR' + String((12 + 3 * (n % 97)) % 97).padStart(2, '0') + String(n).padStart(9, '0'); },
  iban(v) {
    const s = String(v || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
    const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0; for (const ch of r) m = (m * 10 + +ch) % 97; return m === 1;
  },
  bic: (v) => /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(String(v || '').replace(/\s/g, '').toUpperCase()),
  nir(v) {
    const s = String(v || '').replace(/\s/g, '').toUpperCase(); if (!/^[12378]\d{4}(\d{2}|2A|2B)\d{6}\d{2}$/.test(s)) return false;
    const body = s.slice(0, 13).replace('2A', '19').replace('2B', '18'); return 97 - (Number(BigInt(body) % 97n)) === +s.slice(13);
  },
  tel: (v) => { const n = Valid.digits(v); return n.length === 10 && n[0] === '0' || (n.startsWith('33') && n.length === 11); },
  mail: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()),
  cp: (v) => /^\d{5}$/.test(String(v || '').trim()),
  fmt: {
    siret: (v) => Valid.digits(v).slice(0, 14).replace(/^(\d{3})(\d{0,3})(\d{0,3})(\d{0,5}).*/, (m, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' ')),
    tel: (v) => { const n = Valid.digits(v).slice(0, 10); return n.replace(/(\d{2})(?=\d)/g, '$1 '); },
    iban: (v) => String(v || '').replace(/\s/g, '').toUpperCase().slice(0, 34).replace(/(.{4})(?=.)/g, '$1 '),
    nir: (v) => { const s = String(v || '').replace(/\s/g, '').toUpperCase().slice(0, 15); const p = [1, 2, 2, 2, 3, 3, 2]; let o = [], i = 0; for (const l of p) { if (i >= s.length) break; o.push(s.slice(i, i + l)); i += l; } return o.join(' '); },
    cp: (v) => Valid.digits(v).slice(0, 5),
    up: (v) => String(v || '').toUpperCase()
  }
};

/* ── Moteur d'assistant ──────────────────────────────────────────── */
const Wiz = {
  cur: null,
  get(k, o = Wiz.cur?.data) { return k.split('.').reduce((a, p) => (a == null ? a : a[p]), o); },
  set(k, v, o = Wiz.cur.data) { const ps = k.split('.'); let a = o; ps.slice(0, -1).forEach(p => { if (a[p] == null || typeof a[p] !== 'object') a[p] = {}; a = a[p]; }); a[ps.at(-1)] = v; },

  /* Briques de formulaire (lisent la valeur courante dans Wiz.cur.data) */
  F(label, input, o = {}) { return `<div class="field ${o.full ? 'full' : ''}"><label class="label">${label}${o.req ? '<i class="req">*</i>' : ''}</label>${input}${o.hint !== undefined ? `<small class="hint-l" data-hint-for="${o.for || ''}">${o.hint}</small>` : ''}</div>`; },
  I(k, o = {}) { const v = Wiz.get(k) ?? ''; return `<input class="input" data-w="${k}" type="${o.type || 'text'}" value="${esc(o.fmt && Valid.fmt[o.fmt] ? Valid.fmt[o.fmt](v) : v)}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.fmt ? `data-fmt="${o.fmt}"` : ''} ${o.mode ? `inputmode="${o.mode}"` : ''} ${o.auto ? `autocomplete="${o.auto}"` : 'autocomplete="off"'} ${o.x || ''}>`; },
  S(k, opts, o = {}) { const v = Wiz.get(k) ?? ''; return `<select class="select" data-w="${k}">${o.empty !== undefined ? `<option value="">${o.empty}</option>` : ''}${opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`; },
  T(k, ph = '') { return `<textarea class="textarea" data-w="${k}" rows="3" placeholder="${esc(ph)}">${esc(Wiz.get(k) ?? '')}</textarea>`; },
  seg(k, opts, redraw) { const v = Wiz.get(k); return `<div class="seg wz-seg" role="radiogroup">${opts.map(([val, lab, icn]) => `<button type="button" role="radio" aria-checked="${val === v}" class="${val === v ? 'on' : ''}" data-act="wz-seg" data-k="${k}" data-v="${val}" ${redraw ? 'data-redraw="1"' : ''}>${icn ? ic(icn) : ''}${lab}</button>`).join('')}</div>`; },
  multi(k, opts) { const v = Wiz.get(k) || []; return `<div class="wz-tags" data-w-multi="${k}">${opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<label class="wz-tag"><input type="checkbox" value="${esc(val)}" ${v.includes(val) ? 'checked' : ''}><span>${esc(lab)}</span></label>`; }).join('')}</div>`; },
  sw(k, label, sub) { const on = !!Wiz.get(k); return `<label class="srow wz-sw"><span class="st"><b>${label}</b>${sub ? `<span>${sub}</span>` : ''}</span><input type="checkbox" class="wz-chk" data-w="${k}" ${on ? 'checked' : ''}><span class="switch ${on ? 'on' : ''}" aria-hidden="true"></span></label>`; },
  grid: (...h) => `<div class="edit-grid wz-grid">${h.join('')}</div>`,
  sec: (t, sub) => `<div class="wz-sec"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>`,

  open(cfg) {
    Wiz.cur = { ...cfg, i: 0, seen: new Set([0]), data: JSON.parse(JSON.stringify(cfg.data || {})) };
    UI.sheet(`<div class="wz" id="wz"></div>`, { onClose: () => { Wiz.cur = null; } });
    UI._sheet.sh.classList.add('sheet-wide', 'sheet-wz');
    Wiz.draw(true);
  },
  steps() { const c = Wiz.cur; return c.steps.filter(s => !s.when || s.when(c.data)); },
  collect() {
    const sh = UI._sheet?.sh; if (!sh || !Wiz.cur) return;
    sh.querySelectorAll('[data-w]').forEach(el => { Wiz.set(el.dataset.w, el.type === 'checkbox' ? el.checked : el.dataset.fmt ? el.value.trim() : el.value); });
    sh.querySelectorAll('[data-w-multi]').forEach(g => Wiz.set(g.dataset.wMulti, [...g.querySelectorAll('input:checked')].map(i => i.value)));
  },
  draw(first) {
    const c = Wiz.cur, sh = UI._sheet?.sh, host = sh?.querySelector('#wz'); if (!host) return;
    const steps = Wiz.steps(); if (c.i >= steps.length) c.i = steps.length - 1; const st = steps[c.i], last = c.i === steps.length - 1;
    const pct = Math.round((c.i + 1) / steps.length * 100);
    host.innerHTML = `<header class="wz-h"><div class="wz-ttl"><span class="wz-ic">${ic(c.icon || 'doc')}</span><div><h3>${esc(c.title)}</h3><p class="sub">${esc(c.sub || '')}</p></div>
        <button class="icon-btn wz-x" data-act="close-sheet" aria-label="Fermer">${ic('x')}</button></div>
      <ol class="wz-steps" style="--n:${steps.length}">${steps.map((s, i) => `<li class="${i === c.i ? 'on' : ''} ${i < c.i || (c.edit && i !== c.i) ? 'done' : ''}"><button type="button" data-act="wz-step" data-i="${i}" ${c.edit || c.seen.has(i) || i < c.i ? '' : 'disabled'} aria-current="${i === c.i ? 'step' : 'false'}"><span class="n">${i < c.i ? ic('check') : i + 1}</span><span class="l">${esc(s.label)}</span></button></li>`).join('')}</ol>
      <div class="wz-bar"><i style="width:${pct}%"></i></div><div class="wz-meta"><span>Étape ${c.i + 1} sur ${steps.length} · <b>${esc(st.label)}</b></span><span>${st.req ? '<i class="req">*</i> obligatoire' : 'Facultatif'}</span></div></header>
      <div class="wz-body ${first ? '' : 'swap'}">${st.html(c.data)}</div>
      <footer class="wz-f">${c.i > 0 ? `<button class="btn btn-ghost" data-act="wz-prev">${ic('left')}Précédent</button>` : `<button class="btn btn-ghost" data-act="close-sheet">Annuler</button>`}
        <span class="wz-sp"></span>${c.edit && !last ? `<button class="btn btn-ghost" data-act="wz-save">${ic('check')}Enregistrer</button>` : ''}
        ${last ? `<button class="btn btn-primary" data-act="wz-save">${ic('check')}${esc(c.saveLabel || 'Enregistrer')}</button>` : `<button class="btn btn-primary" data-act="wz-next">Suivant${ic('right')}</button>`}</footer>`;
    st.after?.(host, c.data);
    Wiz.liveAll(host);
    if (!first) sh.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => { const f = host.querySelector('.wz-body [data-w]:not([type=checkbox]):not([type=hidden])'); f && matchMedia('(pointer:fine)').matches && f.focus({ preventScroll: true }); }, 60);
  },
  /* Vérifie une étape : renvoie true si tout est bon, sinon signale le champ */
  check(st) {
    const err = st.check?.(Wiz.cur.data); if (!err) return true;
    const [msg, field] = Array.isArray(err) ? err : [err];
    UI.toast('warn', msg);
    const el = field && UI._sheet?.sh.querySelector(`[data-w="${field}"]`);
    if (el) { el.classList.add('invalid'); el.focus(); el.addEventListener('input', () => el.classList.remove('invalid'), { once: true }); }
    return false;
  },
  go(n) {
    const c = Wiz.cur; Wiz.collect(); const steps = Wiz.steps();
    if (n > c.i) for (let i = c.i; i < n; i++) { if (!Wiz.check(steps[i])) { if (i !== c.i) { c.i = i; Wiz.draw(); Wiz.check(steps[i]); } return; } }
    c.i = Math.max(0, Math.min(n, steps.length - 1)); c.seen.add(c.i); Wiz.draw();
  },
  save() {
    const c = Wiz.cur; Wiz.collect(); const steps = Wiz.steps();
    for (let i = 0; i < steps.length; i++) if (steps[i].check?.(c.data)) { if (c.i !== i) { c.i = i; c.seen.add(i); Wiz.draw(); } Wiz.check(steps[i]); return; }
    c.onSave(c.data);
  },
  /* Contrôle en direct des champs formatés (SIRET, IBAN, téléphone…) */
  LIVE: {
    siret: (v) => !Valid.digits(v) ? null : Valid.siret(v) ? ['ok', `SIRET valide · SIREN ${Valid.digits(v).slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 ')}`] : Valid.digits(v).length < 14 ? ['', `${Valid.digits(v).length}/14 chiffres`] : ['bad', 'Clé de contrôle invalide : vérifiez le numéro'],
    iban: (v) => !v ? null : Valid.iban(v) ? ['ok', 'IBAN valide'] : ['bad', 'IBAN incomplet ou invalide'],
    nir: (v) => !v ? null : Valid.nir(v) ? ['ok', 'Numéro valide'] : ['bad', '15 caractères, clé incluse'],
    tel: (v) => !Valid.digits(v) ? null : Valid.tel(v) ? ['ok', ''] : ['bad', '10 chiffres'],
    cp: (v) => !v ? null : Valid.cp(v) ? ['ok', ''] : ['bad', '5 chiffres']
  },
  live(el) {
    const f = el.dataset.fmt, fn = Valid.fmt[f]; if (fn) { const pos = el.selectionStart, before = el.value.length; el.value = fn(el.value); const d = el.value.length - before; try { el.setSelectionRange(pos + d, pos + d); } catch (e) { /* type sans curseur */ } }
    const r = Wiz.LIVE[f]?.(el.value); el.classList.toggle('ok', r?.[0] === 'ok'); el.classList.toggle('bad', r?.[0] === 'bad');
    const h = el.closest('.field')?.querySelector('.hint-l'); if (h && r && r[1]) { h.textContent = r[1]; h.dataset.s = r[0]; } else if (h && !r && h.dataset.def !== undefined) { h.textContent = h.dataset.def; h.dataset.s = ''; }
    if (f === 'siret' && Valid.siret(el.value)) { const t = UI._sheet?.sh.querySelector('[data-w="tva"]'); if (t && !t.value) { t.value = Valid.tvaFromSiren(Valid.digits(el.value)); t.classList.add('ok', 'flash-in'); } }
  },
  liveAll(host) { host.querySelectorAll('.hint-l').forEach(h => { h.dataset.def = h.textContent; }); host.querySelectorAll('[data-fmt]').forEach(el => el.value && Wiz.live(el)); }
};
document.addEventListener('input', (e) => { const el = e.target; if (el.matches?.('#wz [data-fmt]')) Wiz.live(el); if (el.matches?.('#wz .wz-chk')) el.nextElementSibling?.classList.toggle('on', el.checked); });
document.addEventListener('change', (e) => { const el = e.target; if (el.matches?.('#wz .wz-chk')) el.nextElementSibling?.classList.toggle('on', el.checked); if (el.matches?.('#wz [data-redraw]') && Wiz.cur) { Wiz.collect(); Wiz.draw(); } });

/* ── Recherche d'entreprise (annuaire public des entreprises, gratuit) ── */
const Annuaire = {
  URL: 'https://recherche-entreprises.api.gouv.fr/search',
  FORMES: { 5499: 'SARL', 5498: 'EURL', 5710: 'SAS', 5720: 'SASU', 5599: 'SA', 6540: 'SCI', 9220: 'Association', 1000: 'Entrepreneur individuel', 5202: 'SNC', 7210: 'Commune', 7220: 'Département', 7230: 'Région', 7346: 'Communauté de communes', 7344: 'Métropole', 5585: 'SA HLM', 5546: 'SA HLM', 5547: 'SA HLM', 7371: 'OPH', 9110: 'Syndicat de copropriété' },
  async search(q) {
    const r = await fetch(`${Annuaire.URL}?q=${encodeURIComponent(q)}&per_page=6`, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); return j.results || [];
  },
  map(e) {
    const s = e.siege || {}; const voie = [s.numero_voie, s.indice_repetition, s.type_voie, s.libelle_voie].filter(Boolean).join(' ');
    const forme = Annuaire.FORMES[+e.nature_juridique] || ({ 5: 'Société commerciale', 6: 'Personne morale de droit privé', 7: 'Personne morale de droit public', 9: 'Association / groupement' }[String(e.nature_juridique || '')[0]] || '');
    return { nom: (e.nom_raison_sociale || e.nom_complet || '').toUpperCase(), siret: s.siret || '', naf: s.activite_principale || e.activite_principale || '', forme,
      siege: { adresse: (voie || s.adresse || '').toUpperCase(), complement: (s.complement_adresse || '').toUpperCase(), cp: s.code_postal || '', ville: (s.libelle_commune || '').toUpperCase(), pays: 'France' },
      lat: s.latitude ? +s.latitude : null, lng: s.longitude ? +s.longitude : null, creation: e.date_creation || '', effectif: e.tranche_effectif_salarie || '' };
  }
};

/* ════════════════ Assistant CLIENT ════════════════ */
const CLIENT_FORMES = ['SAS', 'SASU', 'SARL', 'EURL', 'SA', 'SA HLM', 'OPH', 'SCI', 'SNC', 'Syndicat de copropriété', 'Association', 'Collectivité', 'Entrepreneur individuel', 'Autre'];
const PAIEMENTS = ['À réception', '30 jours net', '30 jours fin de mois', '45 jours fin de mois', '60 jours net', 'Acompte 30 % + solde à réception'];
const MODES = ['Virement', 'Chèque', 'Prélèvement SEPA', 'Carte bancaire', 'Espèces'];
const TVA_TAUX = [['20', '20 % (taux normal)'], ['10', '10 % (rénovation logement > 2 ans)'], ['5.5', '5,5 % (rénovation énergétique)'], ['0', 'Autoliquidation (sous-traitance BTP)']];
const SOURCES = ['Bouche à oreille', 'Site internet', 'Appel d\'offres', 'Recommandation bailleur', 'Réseaux sociaux', 'Salon / événement', 'Ancien client', 'Autre'];
const CIVS = ['M.', 'Mme', 'Mx'];
const FONCTIONS = ['Gestionnaire technique', 'Responsable de secteur', 'Gardien / concierge', 'Syndic', 'Directeur', 'Comptabilité', 'Propriétaire', 'Locataire', 'Autre'];

const ClientWiz = {
  code() { const n = Store.data.clients.length + 1; let c; let i = n; do { c = 'CLI-' + String(i++).padStart(4, '0'); } while (Store.data.clients.some(x => x.code === c)); return c; },
  blank() {
    return { kind: 'pro', type: 'Bailleur social', nom: '', forme: 'SAS', siret: '', tva: '', naf: '', code: ClientWiz.code(), color: CRM.COLORS[Store.data.clients.length % CRM.COLORS.length],
      civ: 'M.', prenom: '', nomP: '', tel: '', mobile: '', email: '', emailFact: '', web: '',
      siege: { adresse: '', complement: '', cp: '', ville: '', pays: 'France' },
      contacts: [{ civ: 'Mme', prenom: '', nom: '', fonction: 'Gestionnaire technique', tel: '', email: '', principal: true }, { civ: 'M.', prenom: '', nom: '', fonction: 'Comptabilité', tel: '', email: '' }],
      fact: { conditions: '30 jours fin de mois', mode: 'Virement', iban: '', bic: '', banque: '', remise: '', tva: '10', encours: '', bonCommande: false, chorus: false },
      site: { same: true, label: 'Principale de facturation/livraison/chantier', adresse: '', cp: '', ville: '', batiment: '', etage: '', digicode: '', acces: '', ctNom: '', ctTel: '' },
      source: 'Bouche à oreille', notes: '', rgpd: true, newsletter: false };
  },
  fromClient(c) {
    const b = ClientWiz.blank(); const d = { ...b, ...JSON.parse(JSON.stringify(c)) };
    d.siege = { ...b.siege, ...(c.siege || {}) }; d.fact = { ...b.fact, ...(c.fact || {}) };
    if (!c.siege && c.sites?.[0]) { const s = c.sites[0]; d.siege = { ...d.siege, adresse: s.adresse, cp: s.cp, ville: s.ville }; }
    d.contacts = (c.fiche || c.contactsPro) ? (c.contactsPro || b.contacts) : b.contacts; d.code = c.code || ClientWiz.code();
    if (!c.kind) d.kind = c.type === 'Particulier' ? 'part' : 'pro';
    return d;
  },
  open(id, ivId, attach) {
    const isNew = id === 'new', c = isNew ? null : Store.client(id); const W = Wiz;
    const isPro = (d) => d.kind === 'pro';
    Wiz.open({
      title: isNew ? 'Nouveau client' : `Modifier ${c.nom}`, sub: isNew ? 'Fiche client complète · tout est modifiable ensuite' : `${c.code || ''} · les fiches liées sont mises à jour partout`,
      icon: 'building', edit: !isNew, saveLabel: isNew ? 'Créer le client' : 'Enregistrer',
      data: isNew ? ClientWiz.blank() : ClientWiz.fromClient(c),
      steps: [
        { label: 'Identité', req: true,
          html: (d) => `${W.seg('kind', [['pro', 'Professionnel', 'building'], ['part', 'Particulier', 'user']], true)}
            ${isPro(d) ? `<div class="wz-lookup"><div class="wz-lk-in">${ic('search')}<input class="input" id="wz-q" placeholder="Rechercher par nom ou SIRET dans l'annuaire des entreprises" autocomplete="off"><button class="btn btn-ghost btn-sm" data-act="wz-lookup">Rechercher</button></div><div id="wz-res" class="wz-res"></div><small class="hint-l">Remplit automatiquement raison sociale, SIRET, TVA, code NAF et adresse du siège (source : annuaire officiel des entreprises).</small></div>
              ${W.grid(W.F('Raison sociale', W.I('nom', { fmt: 'up', ph: 'Ex : ALSACE HABITAT' }), { req: 1, full: 1 }),
                W.F('Forme juridique', W.S('forme', CLIENT_FORMES)), W.F('Catégorie', W.S('type', CRM.TYPES)),
                W.F('SIRET', W.I('siret', { fmt: 'siret', mode: 'numeric', ph: '123 456 789 00012' }), { hint: '14 chiffres · le SIREN et la TVA sont déduits' }),
                W.F('N° TVA intracommunautaire', W.I('tva', { ph: 'FR00 123456789' }), { hint: 'Calculé depuis le SIRET si vide' }),
                W.F('Code NAF / APE', W.I('naf', { ph: '68.20A' })), W.F('Code client', W.I('code')))}`
            : W.grid(W.F('Civilité', W.S('civ', CIVS)), W.F('Catégorie', W.S('type', CRM.TYPES)),
                W.F('Prénom', W.I('prenom', { auto: 'given-name' }), { req: 1 }), W.F('Nom', W.I('nomP', { fmt: 'up', auto: 'family-name' }), { req: 1 }),
                W.F('Code client', W.I('code')))}
            ${W.F('Couleur dans l\'agenda', `<div class="colors">${CRM.COLORS.map(k => `<button type="button" class="sw ${k === d.color ? 'on' : ''}" style="background:${k}" data-act="wz-color" data-v="${k}" aria-label="${k}"></button>`).join('')}</div>`)}`,
          check: (d) => isPro(d) ? (!d.nom?.trim() ? ['Raison sociale obligatoire', 'nom'] : d.siret && !Valid.siret(d.siret) ? ['SIRET invalide : 14 chiffres avec clé de contrôle', 'siret'] : null)
            : (!d.prenom?.trim() ? ['Prénom obligatoire', 'prenom'] : !d.nomP?.trim() ? ['Nom obligatoire', 'nomP'] : null) },
        { label: 'Coordonnées', req: true,
          html: () => `${W.sec('Joindre le client')}${W.grid(W.F('Téléphone fixe', W.I('tel', { type: 'tel', fmt: 'tel', mode: 'tel', ph: '03 88 00 00 00' }), { hint: '' }), W.F('Mobile', W.I('mobile', { type: 'tel', fmt: 'tel', mode: 'tel', ph: '06 00 00 00 00' }), { hint: '' }),
              W.F('Email principal', W.I('email', { type: 'email', ph: 'contact@client.fr' }), { req: 1 }), W.F('Email de facturation', W.I('emailFact', { type: 'email', ph: 'compta@client.fr' })),
              W.F('Site internet', W.I('web', { ph: 'https://' }), { full: 1 }))}
            ${W.sec('Adresse du siège / de facturation')}${W.grid(W.F('Adresse', W.I('siege.adresse', { fmt: 'up', ph: '8 RUE DES SOURCES' }), { req: 1, full: 1 }), W.F('Complément', W.I('siege.complement', { fmt: 'up', ph: 'Bâtiment, BP, service…' }), { full: 1 }),
              W.F('Code postal', W.I('siege.cp', { fmt: 'cp', mode: 'numeric' }), { req: 1, hint: '' }), W.F('Ville', W.I('siege.ville', { fmt: 'up' }), { req: 1 }), W.F('Pays', W.I('siege.pays')))}`,
          check: (d) => !d.tel && !d.mobile ? ['Au moins un téléphone', 'tel'] : (d.tel && !Valid.tel(d.tel)) ? ['Téléphone fixe incomplet', 'tel'] : (d.mobile && !Valid.tel(d.mobile)) ? ['Mobile incomplet', 'mobile']
            : !Valid.mail(d.email) ? ['Email principal invalide', 'email'] : (d.emailFact && !Valid.mail(d.emailFact)) ? ['Email de facturation invalide', 'emailFact']
            : !d.siege.adresse?.trim() ? ['Adresse obligatoire', 'siege.adresse'] : !Valid.cp(d.siege.cp) ? ['Code postal : 5 chiffres', 'siege.cp'] : !d.siege.ville?.trim() ? ['Ville obligatoire', 'siege.ville'] : null },
        { label: 'Contacts', when: isPro,
          html: (d) => d.contacts.map((ct, i) => `<div class="wz-card"><div class="wz-card-h"><b>${i === 0 ? 'Interlocuteur principal' : 'Second interlocuteur'}</b>${i === 0 ? '<span class="badge st-planifiee">Principal</span>' : '<span class="sub">Facultatif</span>'}</div>
            ${W.grid(W.F('Civilité', W.S(`contacts.${i}.civ`, CIVS)), W.F('Fonction', W.S(`contacts.${i}.fonction`, FONCTIONS)),
              W.F('Prénom', W.I(`contacts.${i}.prenom`)), W.F('Nom', W.I(`contacts.${i}.nom`, { fmt: 'up' })),
              W.F('Téléphone direct', W.I(`contacts.${i}.tel`, { type: 'tel', fmt: 'tel', mode: 'tel' }), { hint: '' }), W.F('Email', W.I(`contacts.${i}.email`, { type: 'email' })))}</div>`).join(''),
          check: (d) => { for (let i = 0; i < d.contacts.length; i++) { const c = d.contacts[i]; if (c.tel && !Valid.tel(c.tel)) return ['Téléphone du contact incomplet', `contacts.${i}.tel`]; if (c.email && !Valid.mail(c.email)) return ['Email du contact invalide', `contacts.${i}.email`]; } return null; } },
        { label: 'Facturation',
          html: () => `${W.grid(W.F('Conditions de paiement', W.S('fact.conditions', PAIEMENTS)), W.F('Mode de règlement', W.S('fact.mode', MODES)),
              W.F('TVA appliquée par défaut', W.S('fact.tva', TVA_TAUX)), W.F('Remise habituelle (%)', W.I('fact.remise', { type: 'number', mode: 'decimal', ph: '0', x: 'min="0" max="100" step="0.5"' })),
              W.F('Plafond d\'encours (€ HT)', W.I('fact.encours', { type: 'number', mode: 'numeric', ph: 'Illimité', x: 'min="0" step="100"' })), W.F('Banque', W.I('fact.banque', { ph: 'Ex : Crédit Mutuel' })),
              W.F('IBAN', W.I('fact.iban', { fmt: 'iban', ph: 'FR76 …' }), { full: 1, hint: 'Pour les prélèvements et remboursements' }), W.F('BIC', W.I('fact.bic', { fmt: 'up', ph: 'CMCIFR2A' })))}
            <div class="glass card rg-list wz-sws">${W.sw('fact.bonCommande', 'Bon de commande obligatoire', 'Aucune intervention facturée sans n° de bon de commande.')}${W.sw('fact.chorus', 'Facturation via Chorus Pro', 'Client public : dépôt des factures sur Chorus Pro.')}</div>`,
          check: (d) => d.fact.iban && !Valid.iban(d.fact.iban) ? ['IBAN invalide', 'fact.iban'] : d.fact.bic && !Valid.bic(d.fact.bic) ? ['BIC invalide (8 ou 11 caractères)', 'fact.bic'] : (+d.fact.remise < 0 || +d.fact.remise > 100) ? ['Remise entre 0 et 100 %', 'fact.remise'] : null },
        { label: 'Premier site', req: true, when: () => isNew,
          html: (d) => `<div class="glass card rg-list wz-sws">${W.sw('site.same', 'Le chantier est à l\'adresse du siège', `${esc(d.siege.adresse || '—')}, ${esc(d.siege.cp || '')} ${esc(d.siege.ville || '')}`).replace('data-w="site.same"', 'data-w="site.same" data-redraw="1"')}</div>
            ${W.grid(W.F('Libellé du site', W.I('site.label', { ph: 'Résidence, bâtiment, agence…' }), { full: 1 }),
              ...(d.site.same ? [] : [W.F('Adresse du chantier', W.I('site.adresse', { fmt: 'up' }), { req: 1, full: 1 }), W.F('Code postal', W.I('site.cp', { fmt: 'cp', mode: 'numeric' }), { req: 1, hint: '' }), W.F('Ville', W.I('site.ville', { fmt: 'up' }), { req: 1 })]),
              W.F('Bâtiment / escalier', W.I('site.batiment')), W.F('Étage', W.I('site.etage')),
              W.F('Digicode / interphone', W.I('site.digicode')), W.F('Contact sur place', W.I('site.ctNom', { fmt: 'up', ph: 'Gardien, locataire…' })),
              W.F('Téléphone sur place', W.I('site.ctTel', { type: 'tel', fmt: 'tel', mode: 'tel' }), { hint: '' }),
              W.F('Consignes d\'accès', W.T('site.acces', 'Clés chez le gardien, parking visiteurs, horaires…'), { full: 1 }))}`,
          check: (d) => d.site.same ? null : !d.site.adresse?.trim() ? ['Adresse du chantier obligatoire', 'site.adresse'] : !Valid.cp(d.site.cp) ? ['Code postal du chantier : 5 chiffres', 'site.cp'] : !d.site.ville?.trim() ? ['Ville du chantier obligatoire', 'site.ville'] : (d.site.ctTel && !Valid.tel(d.site.ctTel)) ? ['Téléphone sur place incomplet', 'site.ctTel'] : null },
        { label: 'Récapitulatif',
          html: (d) => { const nm = isPro(d) ? d.nom : `${d.civ} ${d.prenom} ${d.nomP}`; const r = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
            return `<div class="wz-sum"><div class="wz-sum-h"><span class="av" style="background:${d.color}22;color:${d.color}">${esc(initials(nm || '?'))}</span><div><b>${esc(nm || 'Sans nom')}</b><span class="sub">${esc(d.code)} · ${esc(d.type)}${isPro(d) ? ' · ' + esc(d.forme) : ''}</span></div></div>
              <dl class="wz-dl">${r('SIRET', Valid.fmt.siret(d.siret))}${r('TVA intracom.', d.tva || (Valid.siret(d.siret) ? Valid.tvaFromSiren(Valid.digits(d.siret)) : ''))}${r('NAF', d.naf)}${r('Téléphone', d.tel)}${r('Mobile', d.mobile)}${r('Email', d.email)}${r('Facturation', d.emailFact)}
                ${r('Siège', [d.siege.adresse, d.siege.complement, `${d.siege.cp} ${d.siege.ville}`].filter(x => x && x.trim()).join(', '))}${isPro(d) ? r('Contact', [d.contacts[0].prenom, d.contacts[0].nom].join(' ').trim() && `${d.contacts[0].prenom} ${d.contacts[0].nom} · ${d.contacts[0].fonction}`) : ''}
                ${r('Paiement', `${d.fact.conditions} · ${d.fact.mode}`)}${r('TVA par défaut', TVA_TAUX.find(t => t[0] === d.fact.tva)?.[1])}${r('IBAN', d.fact.iban)}</dl></div>
              ${W.grid(W.F('Origine du client', W.S('source', SOURCES)), W.F('Notes internes', W.T('notes', 'Visible uniquement par la direction'), { full: 1 }))}
              <div class="glass card rg-list wz-sws">${W.sw('rgpd', 'Consentement RGPD recueilli', 'Le client a accepté le traitement de ses données pour la gestion des interventions.')}${W.sw('newsletter', 'Accepte les communications commerciales')}</div>`; } }
      ],
      onSave: (d) => ClientWiz.save(d, isNew ? null : c, ivId, attach)
    });
  },
  save(d, c, ivId, attach) {
    const pro = d.kind === 'pro'; const nom = (pro ? d.nom : `${d.nomP} ${d.prenom}`).trim().toUpperCase();
    if (Store.data.clients.some(x => x !== c && x.siret && d.siret && Valid.digits(x.siret) === Valid.digits(d.siret))) return UI.toast('warn', 'Ce SIRET existe déjà', 'Un client porte déjà ce numéro.');
    const tva = d.tva || (Valid.siret(d.siret) ? Valid.tvaFromSiren(Valid.digits(d.siret)) : '');
    const fields = { nom, kind: d.kind, type: d.type, forme: pro ? d.forme : '', siret: Valid.digits(d.siret), tva, naf: d.naf, code: d.code, color: d.color, civ: d.civ, prenom: pro ? '' : d.prenom, nomP: pro ? '' : d.nomP,
      tel: d.tel || d.mobile, mobile: d.mobile, email: d.email.trim().toLowerCase(), emailFact: d.emailFact, web: d.web, siege: d.siege, contactsPro: pro ? d.contacts.filter(x => x.nom || x.prenom || x.tel || x.email) : [],
      fact: d.fact, source: d.source, notes: d.notes, rgpd: d.rgpd, newsletter: d.newsletter, fiche: true, maj: new Date().toISOString() };
    const isNew = !c;
    if (isNew) {
      c = { id: uid('c'), creeLe: new Date().toISOString(), sites: [], ...fields }; Store.data.clients.push(c);
      const s = d.site, same = s.same; const main = fields.contactsPro[0];
      const site = { id: uid('s'), adresse: (same ? d.siege.adresse : s.adresse).toUpperCase(), cp: same ? d.siege.cp : s.cp, ville: (same ? d.siege.ville : s.ville).toUpperCase(), lat: same ? d.lat ?? null : null, lng: same ? d.lng ?? null : null,
        label: s.label || 'Principale de facturation/livraison/chantier', batiment: s.batiment, etage: s.etage, digicode: s.digicode, acces: s.acces, email: fields.email,
        contacts: s.ctNom ? [{ nom: s.ctNom.toUpperCase(), tel: s.ctTel }] : main ? [{ nom: `${main.nom} ${main.prenom}`.trim().toUpperCase(), tel: main.tel || fields.tel }] : [] };
      c.sites.push(site); if (site.lat == null) CRM.geocode(site);
    } else Object.assign(c, fields);
    Store.save(); Sync.push('client', { id: c.id, nom: c.nom, siret: c.siret, created: isNew });
    UI.toast('ok', isNew ? 'Client créé' : 'Client modifié', `${c.code} · ${c.nom}`);
    if (ivId && attach) { const iv = Store.iv(ivId); PL.patch(iv, { clientId: c.id, siteId: c.sites[0].id }, `Rattachée au nouveau client ${c.nom}`); return PL.refresh(ivId); }
    if (ivId) return PL.refresh(ivId);
    UI.closeSheet(true); if (isNew) App.go('#/a/client/' + c.id); else App.render(true);
  }
};
CRM.clientForm = (id, ivId, attach) => ClientWiz.open(id, ivId, attach);

/* ════════════════ Assistant EMPLOYÉ ════════════════ */
const CONTRATS = ['CDI', 'CDD', 'Intérim', 'Apprentissage', 'Contrat de professionnalisation', 'Stage', 'Sous-traitant / auto-entrepreneur'];
const POSTES = ['Électricien', 'Plombier – chauffagiste', 'Peintre – solier', 'Carreleur', 'Menuisier', 'Maçon', 'Technicien multiservice', 'Chef d\'équipe', 'Conducteur de travaux', 'Apprenti'];
const QUALIFS = [['N1P1', 'Niveau I · Position 1 (ouvrier d\'exécution)'], ['N1P2', 'Niveau I · Position 2'], ['N2', 'Niveau II (ouvrier professionnel)'], ['N3P1', 'Niveau III · Position 1 (compagnon professionnel)'], ['N3P2', 'Niveau III · Position 2'], ['N4P1', 'Niveau IV · Position 1 (maître ouvrier / chef d\'équipe)'], ['N4P2', 'Niveau IV · Position 2'], ['ETAM', 'ETAM'], ['Cadre', 'Cadre']];
const TEMPS = ['35 h / semaine', '39 h / semaine', 'Temps partiel', 'Forfait jours'];
const HABILITATIONS = ['B0', 'H0', 'BS', 'BE Manœuvre', 'BE Mesurage', 'B1V', 'B2V', 'BR', 'BC', 'BP (photovoltaïque)'];
const CERTIFS = ['Travail en hauteur', 'Échafaudage (montage R408)', 'CACES R486 PEMP', 'CACES R489 chariot', 'Amiante SS4', 'SST (sauveteur secouriste)', 'Manipulation fluides frigorigènes', 'Soudure / brasage', 'Gaz (PGN / PGP)', 'QualiPAC / RGE'];
const PERMIS = ['B', 'BE', 'C', 'C1', 'Aucun'];
const TAILLES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const LIENS = ['Conjoint(e)', 'Parent', 'Enfant', 'Frère / sœur', 'Ami(e)', 'Autre'];

const StaffWiz = {
  matricule() { let i = Store.data.users.length + 1, m; do { m = 'GFYM-' + String(i++).padStart(4, '0'); } while (Store.data.users.some(u => u.dossier?.matricule === m)); return m; },
  blank() {
    return { civ: 'M.', prenom: '', nom: '', naissance: '', lieuNaiss: '', nationalite: 'Française', nir: '',
      tel: '', telPerso: '', email: '', emailPerso: '', adresse: '', cp: '', ville: '',
      matricule: StaffWiz.matricule(), poste: 'Technicien multiservice', niveau: 'Technicien', contrat: 'CDI', entree: D.ymd(new Date()), fin: '', essai: '', temps: '35 h / semaine', qualif: 'N2', taux: '',
      metiers: ['tce'], team: '', color: PALETTE[Store.ouvriers().length % PALETTE.length],
      habil: [], habilFin: '', certifs: [], permis: 'B', carteBtp: '', visite: '', visiteNext: '', tHaut: 'L', tBas: '42', tPied: '42',
      vehicule: '', immat: '', carteCarbu: '', telPro: '', outillage: '',
      urgNom: '', urgLien: 'Conjoint(e)', urgTel: '', medical: '',
      pwd: 'gfym' + new Date().getFullYear(), actif: true, horsPlanning: true };
  },
  fromUser(u) {
    const b = StaffWiz.blank(), dz = u.dossier || {};
    return { ...b, ...dz, prenom: u.prenom || '', nom: u.nom.replace(u.prenom || '', '').trim(), tel: u.tel || '', email: u.email, vehicule: u.vehicule || dz.vehicule || '',
      niveau: u.niveau || 'Technicien', metiers: u.metiers || ['tce'], team: Equipes.teamOf(u)?.id || '', color: u.color, actif: u.actif !== false, horsPlanning: u.reglages?.horsPlanning !== false, matricule: dz.matricule || StaffWiz.matricule() };
  },
  open(id) {
    const isNew = !id || id === 'new', u = isNew ? null : Store.user(id); const W = Wiz;
    const tmp = (c) => ['CDD', 'Intérim', 'Apprentissage', 'Contrat de professionnalisation', 'Stage'].includes(c);
    Wiz.open({
      title: isNew ? 'Nouvel employé' : `Dossier de ${u.nom}`, sub: isNew ? 'Dossier salarié complet · le compte terrain est créé à la fin' : `${u.code} · synchronisé en direct`,
      icon: 'helmet', edit: !isNew, saveLabel: isNew ? 'Créer l\'employé' : 'Enregistrer le dossier',
      data: isNew ? StaffWiz.blank() : StaffWiz.fromUser(u),
      steps: [
        { label: 'Identité', req: true,
          html: () => W.grid(W.F('Civilité', W.S('civ', CIVS)), W.F('Nationalité', W.I('nationalite')),
            W.F('Prénom', W.I('prenom', { auto: 'off' }), { req: 1 }), W.F('Nom', W.I('nom', { fmt: 'up' }), { req: 1 }),
            W.F('Date de naissance', W.I('naissance', { type: 'date' })), W.F('Lieu de naissance', W.I('lieuNaiss', { fmt: 'up' })),
            W.F('N° de sécurité sociale', W.I('nir', { fmt: 'nir', ph: '1 85 05 67 482 123 45' }), { full: 1, hint: 'Donnée sensible : visible uniquement par la direction (RGPD)' })),
          check: (d) => !d.prenom.trim() ? ['Prénom obligatoire', 'prenom'] : !d.nom.trim() ? ['Nom obligatoire', 'nom'] : (d.nir && !Valid.nir(d.nir)) ? ['N° de sécurité sociale invalide (clé)', 'nir']
            : (d.naissance && (new Date().getFullYear() - new Date(d.naissance).getFullYear() < 15)) ? ['Date de naissance incohérente', 'naissance'] : null },
        { label: 'Coordonnées', req: true,
          html: () => `${W.grid(W.F('Email professionnel (identifiant)', W.I('email', { type: 'email', ph: 'prenom.nom@gfym.fr' }), { req: 1 }), W.F('Téléphone professionnel', W.I('tel', { type: 'tel', fmt: 'tel', mode: 'tel' }), { req: 1, hint: '' }),
              W.F('Email personnel', W.I('emailPerso', { type: 'email' })), W.F('Téléphone personnel', W.I('telPerso', { type: 'tel', fmt: 'tel', mode: 'tel' }), { hint: '' }),
              W.F('Adresse', W.I('adresse', { fmt: 'up' }), { full: 1 }), W.F('Code postal', W.I('cp', { fmt: 'cp', mode: 'numeric' }), { hint: '' }), W.F('Ville', W.I('ville', { fmt: 'up' })))}`,
          check: (d) => !Valid.mail(d.email) ? ['Email professionnel invalide', 'email'] : Store.data.users.some(x => x !== u && x.email.toLowerCase() === d.email.trim().toLowerCase()) ? ['Cet email est déjà utilisé par un autre compte', 'email']
            : !Valid.tel(d.tel) ? ['Téléphone professionnel : 10 chiffres', 'tel'] : (d.telPerso && !Valid.tel(d.telPerso)) ? ['Téléphone personnel incomplet', 'telPerso'] : (d.emailPerso && !Valid.mail(d.emailPerso)) ? ['Email personnel invalide', 'emailPerso'] : (d.cp && !Valid.cp(d.cp)) ? ['Code postal : 5 chiffres', 'cp'] : null },
        { label: 'Contrat', req: true,
          html: (d) => W.grid(W.F('Matricule', W.I('matricule')), W.F('Poste', W.S('poste', POSTES)),
            W.F('Type de contrat', W.S('contrat', CONTRATS).replace('<select', '<select data-redraw="1"')), W.F('Niveau dans l\'app', W.S('niveau', NIVEAUX)),
            W.F('Date d\'entrée', W.I('entree', { type: 'date' }), { req: 1 }), tmp(d.contrat) ? W.F('Date de fin', W.I('fin', { type: 'date' }), { req: 1 }) : W.F('Fin de période d\'essai', W.I('essai', { type: 'date' })),
            W.F('Temps de travail', W.S('temps', TEMPS)), W.F('Taux horaire brut (€)', W.I('taux', { type: 'number', mode: 'decimal', x: 'min="0" step="0.01"', ph: '13,50' })),
            W.F('Classification (convention ouvriers du bâtiment)', W.S('qualif', QUALIFS), { full: 1 })),
          check: (d) => !d.entree ? ['Date d\'entrée obligatoire', 'entree'] : (tmp(d.contrat) && !d.fin) ? ['Date de fin obligatoire pour ce contrat', 'fin'] : (d.fin && d.fin < d.entree) ? ['La date de fin précède l\'entrée', 'fin'] : null },
        { label: 'Métiers & équipe', req: true,
          html: (d) => `<div class="rg-metiers wz-met">${METIERS.map(m => `<label class="rg-m ${d.metiers.includes(m.id) ? 'on' : ''}" style="--c:${m.color}"><input type="checkbox" hidden value="${m.id}" ${d.metiers.includes(m.id) ? 'checked' : ''} data-wz-met><img src="${m.img}" alt="" width="40" height="40"><span>${m.label}</span></label>`).join('')}</div>
            ${W.grid(W.F('Équipe', W.S('team', (Store.data.teams || []).map(t => [t.id, t.nom]), { empty: 'Sans équipe' })),
              W.F('Couleur dans l\'agenda', `<div class="colors">${PALETTE.map(k => `<button type="button" class="sw ${k.toLowerCase() === (d.color || '').toLowerCase() ? 'on' : ''}" style="background:${k}" data-act="wz-color" data-v="${k}" aria-label="${k}"></button>`).join('')}</div>`))}`,
          after: (host) => host.querySelectorAll('[data-wz-met]').forEach(i => i.addEventListener('change', () => { i.parentElement.classList.toggle('on', i.checked); Wiz.cur.data.metiers = [...host.querySelectorAll('[data-wz-met]:checked')].map(x => x.value); })),
          check: (d) => !d.metiers.length ? 'Choisissez au moins un métier' : null },
        { label: 'Habilitations',
          html: () => `${W.sec('Habilitations électriques', 'NF C 18-510')}${W.multi('habil', HABILITATIONS)}
            ${W.grid(W.F('Fin de validité des habilitations', W.I('habilFin', { type: 'date' }), { hint: 'Recyclage tous les 3 ans' }), W.F('Permis de conduire', W.S('permis', PERMIS)))}
            ${W.sec('Certifications & formations')}${W.multi('certifs', CERTIFS)}
            ${W.grid(W.F('N° carte BTP', W.I('carteBtp', { fmt: 'up', ph: 'Carte d\'identification professionnelle' })), W.F('Dernière visite médicale', W.I('visite', { type: 'date' })),
              W.F('Prochaine visite médicale', W.I('visiteNext', { type: 'date' })))}
            ${W.sec('Tailles EPI', 'Vêtements de travail et chaussures de sécurité')}${W.grid(W.F('Haut', W.S('tHaut', TAILLES)), W.F('Pantalon', W.I('tBas', { mode: 'numeric' })), W.F('Pointure', W.I('tPied', { mode: 'numeric' })))}`,
          check: (d) => d.habil.some(h => h !== 'B0' && h !== 'H0') && !d.habilFin ? ['Indiquez la fin de validité des habilitations', 'habilFin'] : null },
        { label: 'Matériel',
          html: () => W.grid(W.F('Véhicule', W.I('vehicule', { ph: 'Renault Trafic' })), W.F('Immatriculation', W.I('immat', { fmt: 'up', ph: 'AB-123-CD' })),
            W.F('Carte carburant', W.I('carteCarbu', { ph: 'N° ou « aucune »' })), W.F('Téléphone / tablette pro', W.I('telPro', { ph: 'Modèle, IMEI…' })),
            W.F('Outillage confié', W.T('outillage', 'Perforateur, multimètre, caisse à outils…'), { full: 1 })) },
        { label: 'Urgence',
          html: () => `${W.grid(W.F('Personne à prévenir', W.I('urgNom', { fmt: 'up' })), W.F('Lien', W.S('urgLien', LIENS)),
              W.F('Téléphone', W.I('urgTel', { type: 'tel', fmt: 'tel', mode: 'tel' }), { hint: '' }), W.F('Informations médicales utiles', W.T('medical', 'Allergies, traitement… (facultatif, avec accord du salarié)'), { full: 1 }))}`,
          check: (d) => d.urgTel && !Valid.tel(d.urgTel) ? ['Téléphone d\'urgence incomplet', 'urgTel'] : null },
        { label: 'Accès',
          html: (d) => { const r = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
            return `<div class="wz-sum"><div class="wz-sum-h"><span class="av" style="background:${d.color}22;color:${d.color}">${esc(initials(`${d.prenom} ${d.nom}` || '?'))}</span><div><b>${esc(d.civ)} ${esc(d.prenom)} ${esc(d.nom)}</b><span class="sub">${esc(d.matricule)} · ${esc(d.poste)} · ${esc(d.contrat)}</span></div></div>
              <dl class="wz-dl">${r('Email', d.email)}${r('Téléphone', d.tel)}${r('Entrée', d.entree && D.fr(new Date(d.entree)))}${r('Classification', d.qualif)}${r('Métiers', d.metiers.map(m => Equipes.metier(m)?.label).join(', '))}${r('Équipe', (Store.data.teams || []).find(t => t.id === d.team)?.nom)}${r('Habilitations', d.habil.join(', '))}${r('Véhicule', [d.vehicule, d.immat].filter(Boolean).join(' · '))}${r('Urgence', d.urgNom && `${d.urgNom} (${d.urgLien}) ${d.urgTel}`)}</dl></div>
              ${isNew ? W.grid(W.F('Mot de passe provisoire', W.I('pwd'), { hint: 'À changer à la première connexion · 8 caractères minimum' })) : ''}
              <div class="glass card rg-list wz-sws">${W.sw('actif', 'Compte actif', 'Peut se connecter à l\'app terrain.')}${W.sw('horsPlanning', 'Peut déclarer une intervention hors planning')}</div>`; },
          check: (d) => isNew && String(d.pwd || '').length < 8 ? ['Mot de passe : 8 caractères minimum', 'pwd'] : null }
      ],
      onSave: (d) => StaffWiz.save(d, u)
    });
  },
  save(d, u) {
    const isNew = !u; const prenom = d.prenom.trim(), nomF = d.nom.trim().toUpperCase();
    const dossier = { ...d }; ['prenom', 'nom', 'email', 'tel', 'pwd', 'metiers', 'team', 'color', 'actif', 'horsPlanning', 'niveau'].forEach(k => delete dossier[k]);
    if (isNew) {
      const n = Store.ouvriers().length + 1;
      u = { id: uid('u'), code: `${pad(n).padStart(3, '0')}_${nomF} ${prenom}`, role: 'ouvrier', pwd: d.pwd, reglages: Equipes.defaults(), creeLe: new Date().toISOString() };
      Store.data.users.push(u);
    }
    Object.assign(u, { prenom, nom: `${prenom} ${nomF}`, email: d.email.trim().toLowerCase(), tel: d.tel, vehicule: [d.vehicule, d.immat].filter(Boolean).join(' · '), metiers: d.metiers, niveau: d.niveau, color: d.color, actif: d.actif, dossier });
    u.reglages.horsPlanning = d.horsPlanning;
    if (!isNew) u.code = u.code.replace(/^(\d+)_.*$/, `$1_${nomF} ${prenom}`);
    (Store.data.teams || []).forEach(t => { t.members = t.members.filter(m => m !== u.id); if (t.chef === u.id && t.id !== d.team) t.chef = t.members[0] || null; });
    const t = (Store.data.teams || []).find(x => x.id === d.team); if (t) { t.members.push(u.id); if (!t.chef) t.chef = u.id; }
    Store.save(); UI.closeSheet(true);
    Equipes.commit(u, isNew ? 'Employé créé' : 'Dossier enregistré');
    if (isNew) App.go('#/a/reglages/' + u.id);
  }
};
Equipes.staffForm = (id) => StaffWiz.open(id);

Object.assign(App.actions, {
  'wz-next'() { Wiz.go(Wiz.cur.i + 1); },
  'wz-prev'() { Wiz.collect(); Wiz.cur.i--; Wiz.draw(); },
  'wz-step'(el) { Wiz.go(+el.dataset.i); },
  'wz-save'() { Wiz.save(); },
  'wz-seg'(el) { Wiz.collect(); Wiz.set(el.dataset.k, el.dataset.v); if (el.dataset.redraw) return Wiz.draw(); $$('button', el.parentElement).forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); }); },
  'wz-color'(el) { $$('.sw', el.parentElement).forEach(b => b.classList.toggle('on', b === el)); Wiz.cur.data.color = el.dataset.v; },
  'staff-dossier'(el) { StaffWiz.open(el.dataset.u); },
  async 'wz-lookup'() {
    const q = UI._sheet?.sh.querySelector('#wz-q')?.value.trim(), box = UI._sheet?.sh.querySelector('#wz-res'); if (!box) return;
    if (!q || q.length < 3) return UI.toast('warn', 'Tapez au moins 3 caractères (nom ou SIRET)');
    box.innerHTML = `<div class="wz-res-l">${ic('sync')} Recherche dans l'annuaire des entreprises…</div>`;
    try {
      const list = (await Annuaire.search(Valid.siret(q) ? Valid.digits(q) : q)).map(Annuaire.map); Wiz._res = list;
      box.innerHTML = list.length ? list.map((e, i) => `<button type="button" class="wz-hit" data-act="wz-pick-co" data-i="${i}"><b>${esc(e.nom)}</b><span>${esc(Valid.fmt.siret(e.siret))} · ${esc(e.forme || '')} · ${esc(e.siege.cp)} ${esc(e.siege.ville)}</span>${ic('right')}</button>`).join('') : `<div class="wz-res-l">Aucune entreprise trouvée. Saisissez les informations à la main.</div>`;
    } catch (e) { box.innerHTML = `<div class="wz-res-l bad">Annuaire injoignable (hors ligne ?). Saisissez les informations à la main.</div>`; }
  },
  'wz-pick-co'(el) {
    const e = Wiz._res?.[+el.dataset.i]; if (!e) return; Wiz.collect(); const d = Wiz.cur.data;
    Object.assign(d, { nom: e.nom, siret: e.siret, tva: Valid.tvaFromSiren(e.siret), naf: e.naf, siege: { ...d.siege, ...e.siege }, lat: e.lat, lng: e.lng });
    if (CLIENT_FORMES.includes(e.forme)) d.forme = e.forme; if (/HLM|OPH/.test(e.forme) || /HABITAT|LOGEMENT/.test(e.nom)) d.type = 'Bailleur social'; if (/copropri/i.test(e.forme)) d.type = 'Syndic de copropriété'; if (/^7/.test(String(e.nature || ''))) d.type = 'Collectivité';
    Wiz.draw(); UI.toast('ok', 'Entreprise importée', `${e.nom} · SIRET, TVA, NAF et siège remplis`);
  }
});
