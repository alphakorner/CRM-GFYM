/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Données de démonstration (générées relativement à la
   semaine en cours pour rester testables à toute date)
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Seed = (() => {
  /* Générateur pseudo-aléatoire déterministe */
  let s = 20261207; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  /* Photo de démonstration : mur carrelé + élément sanitaire, dessinée sur canvas */
  function fakePhoto(kind, label) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d');
    const palettes = { tile: ['#d9dde2', '#cfd4da', '#e3e6ea'], blue: ['#9fb8cf', '#93aec7', '#a9c0d5'], beige: ['#e2d6c3', '#d8cbb5', '#eadfcf'] };
    const pal = palettes[kind] || palettes.tile;
    const tw = 80, th = 80;
    for (let y = 0; y < 480; y += th) for (let x = 0; x < 640; x += tw) {
      g.fillStyle = pal[Math.floor(rnd() * pal.length)]; g.fillRect(x + 2, y + 2, tw - 4, th - 4);
    }
    g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, 640, 480);
    // Lumière
    const lg = g.createRadialGradient(150, 60, 10, 150, 60, 520); lg.addColorStop(0, 'rgba(255,255,255,.35)'); lg.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = lg; g.fillRect(0, 0, 640, 480);
    // Élément sanitaire : baignoire / lavabo + robinet chromé
    g.fillStyle = '#f6f7f8'; g.strokeStyle = '#aab2bb'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(70, 300, 500, 150, 26); g.fill(); g.stroke();
    g.fillStyle = '#e9ecef'; g.beginPath(); g.roundRect(95, 318, 450, 40, 16); g.fill();
    const cg = g.createLinearGradient(300, 200, 360, 200); cg.addColorStop(0, '#6d757e'); cg.addColorStop(.5, '#f2f4f6'); cg.addColorStop(1, '#7c858e');
    g.fillStyle = cg; g.fillRect(310, 205, 22, 90); g.fillRect(270, 200, 110, 20); g.beginPath(); g.roundRect(372, 200, 22, 55, 8); g.fill();
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 438, 640, 42);
    g.fillStyle = '#fff'; g.font = 'bold 20px system-ui, sans-serif'; g.fillText(label, 16, 466);
    return c.toDataURL('image/jpeg', .7);
  }
  /* Signature manuscrite de démonstration */
  function fakeSig(seed) {
    s = seed; const c = document.createElement('canvas'); c.width = 600; c.height = 220; const g = c.getContext('2d');
    g.strokeStyle = '#111827'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); let x = 40, y = 130; g.moveTo(x, y);
    for (let i = 0; i < 9; i++) {
      const nx = x + 40 + rnd() * 30, ny = 70 + rnd() * 110;
      g.bezierCurveTo(x + 10, y - 90 * rnd(), nx - 20, ny + 80 * rnd(), nx, ny); x = nx; y = ny;
    }
    g.stroke(); g.beginPath(); g.moveTo(60, 170); g.quadraticCurveTo(300, 150 + rnd() * 30, x, 160); g.stroke();
    return c.toDataURL('image/png');
  }

  function build() {
    const now = new Date();
    // Ancre : lundi de la semaine en cours le week-end, sinon lundi précédent,
    // pour que les fiches « passées » soient toujours dans le passé.
    const wd = (now.getDay() + 6) % 7; // 0 = lundi
    const mon = D.addDays(D.monday(now), wd >= 5 ? 0 : -7);
    const T = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - mon) / 86400000);
    const at = (day, h, m = 0) => { const d = D.addDays(mon, day); d.setHours(h, m, 0, 0); return d; };
    const iso = (d) => d.toISOString();
    const media = [];

    const users = [
      { id: 'u001', code: '001_VELA LOPEZ Fabrice', nom: 'Fabrice VELA LOPEZ', prenom: 'Fabrice', email: 'ouvrier@gfym.fr', pwd: 'gfym2026', role: 'ouvrier', metier: 'Plombier · Sanitaire', tel: '06 12 45 78 90', color: '#ff9a4d', vehicule: 'Kangoo GF-417-SA' },
      { id: 'u002', code: '002_KELLER Julien', nom: 'Julien KELLER', prenom: 'Julien', email: 'julien.keller@gfym.fr', pwd: 'gfym2026', role: 'ouvrier', metier: 'Électricien · Multiservices', tel: '06 22 31 48 05', color: '#5ea2ff', vehicule: 'Partner GF-228-EL' },
      { id: 'u003', code: '003_HAMDI Karim', nom: 'Karim HAMDI', prenom: 'Karim', email: 'karim.hamdi@gfym.fr', pwd: 'gfym2026', role: 'ouvrier', metier: 'Carreleur · Rénovation', tel: '07 61 52 19 34', color: '#2fd480', vehicule: 'Trafic GF-905-RN' },
      { id: 'u004', code: '004_SCHMITT Lucas', nom: 'Lucas SCHMITT', prenom: 'Lucas', email: 'lucas.schmitt@gfym.fr', pwd: 'gfym2026', role: 'ouvrier', metier: 'Serrurier · Menuisier', tel: '06 48 70 11 62', color: '#b08cff', vehicule: 'Berlingo GF-310-SM' },
      { id: 'adm', code: 'ADM_JACOTET Brice', nom: 'Brice JACOTET', prenom: 'Brice', email: 'admin@gfym.fr', pwd: 'admin2026', role: 'admin', metier: 'Direction · Siège Strasbourg', tel: '03 88 00 00 00', color: '#e80c84' }
    ];

    const clients = [
      { id: 'c_ah', nom: 'ALSACE HABITAT', type: 'Bailleur social', color: '#ff9a4d', tel: '03 88 00 12 34', email: 'a.metzger@asfgrandest.com',
        sites: [
          { id: 's_ah1', adresse: '8 RUE DES SOURCES', cp: '67260', ville: 'SARRE-UNION', lat: 48.94052, lng: 7.09018, label: 'Principale de facturation/livraison/chantier',
            contacts: [{ nom: 'METZGER', tel: '06.72.95.91.33' }, { nom: 'LAFLEUR', tel: '06.84.33.92.70' }], email: 'a.metzger@asfgrandest.com' },
          { id: 's_ah2', adresse: '12 RUE DE LA GARE', cp: '67260', ville: 'SARRE-UNION', lat: 48.93832, lng: 7.09351, label: 'Résidence La Gare — Bât. B',
            contacts: [{ nom: 'LAFLEUR', tel: '06.84.33.92.70' }], email: 'a.metzger@asfgrandest.com' },
          { id: 's_ah3', adresse: '4 RUE DES VOSGES', cp: '67700', ville: 'SAVERNE', lat: 48.74135, lng: 7.36218, label: 'Résidence des Vosges',
            contacts: [{ nom: 'METZGER', tel: '06.72.95.91.33' }], email: 'a.metzger@asfgrandest.com' }
        ] },
      { id: 'c_esh', nom: 'ESH SOMCO', type: 'Bailleur social', color: '#5ea2ff', tel: '03 88 00 45 67', email: 'patrimoine@somco-demo.fr',
        sites: [
          { id: 's_esh1', adresse: '33 RUE DU LANGUEDOC', cp: '67100', ville: 'STRASBOURG', lat: 48.54662, lng: 7.76721, label: 'Principale de facturation/livraison/chantier',
            contacts: [{ nom: 'ZIMMER (gardien)', tel: '06.11.24.58.90' }], email: 'patrimoine@somco-demo.fr' },
          { id: 's_esh2', adresse: '39 RUE DU LANGUEDOC', cp: '67100', ville: 'STRASBOURG', lat: 48.54618, lng: 7.76802, label: 'Principale de facturation/livraison/chantier',
            contacts: [{ nom: 'ZIMMER (gardien)', tel: '06.11.24.58.90' }, { nom: 'BAUER', tel: '06.30.81.27.44' }], email: 'patrimoine@somco-demo.fr' },
          { id: 's_esh3', adresse: '5 RUE DE PROVENCE', cp: '67100', ville: 'STRASBOURG', lat: 48.54801, lng: 7.76495, label: 'Résidence Provence',
            contacts: [{ nom: 'BAUER', tel: '06.30.81.27.44' }], email: 'patrimoine@somco-demo.fr' }
        ] },
      { id: 'c_parc', nom: 'COPROPRIÉTÉ LE PARC DE L\'ILL', type: 'Syndic de copropriété', color: '#2fd480', tel: '03 88 00 78 90', email: 'syndic.parcdelill@demo-syndic.fr',
        sites: [
          { id: 's_parc1', adresse: '22 RUE DU FAUBOURG NATIONAL', cp: '67000', ville: 'STRASBOURG', lat: 48.58142, lng: 7.73861, label: 'Parties communes',
            contacts: [{ nom: 'MULLER (conseil syndical)', tel: '06.55.43.21.09' }], email: 'syndic.parcdelill@demo-syndic.fr' }
        ] },
      { id: 'c_kauf', nom: 'M. KAUFMANN', type: 'Particulier', color: '#b08cff', tel: '06.70.12.34.56', email: 'kaufmann.famille@demo-mail.fr',
        sites: [
          { id: 's_kauf1', adresse: '7 RUE DES CHAMPS', cp: '67200', ville: 'STRASBOURG', lat: 48.57991, lng: 7.71524, label: 'Domicile',
            contacts: [{ nom: 'KAUFMANN', tel: '06.70.12.34.56' }], email: 'kaufmann.famille@demo-mail.fr' }
        ] }
    ];
    const site = (sid) => { for (const c of clients) { const st = c.sites.find(x => x.id === sid); if (st) return { c, st }; } };

    let n = 34580, si = 21128;
    const ivs = [];
    const mk = (o) => {
      const { c, st } = site(o.site);
      const start = at(o.day, o.h, o.m || 0);
      const iv = {
        id: 'iv' + (++n), numero: 'IS' + n, si: 'SI' + (++si),
        categorie: o.cat, description: o.desc,
        clientId: c.id, siteId: st.id,
        statut: o.statut || 'planifiee',
        planifie: iso(start), dureePrevue: o.dur || 60,
        debut: null, fin: null,
        drapeaux: o.flags || [],
        communs: { EBER: !!o.eber, GF2: !!o.gf2, SAS: !!o.sas },
        logement: { type: o.lgt || 'LOGEMENT OCCUPE', locataire: o.loc || '', etage: o.etage || 'RDC', porte: o.porte || '' },
        equipe: o.equipe || ['u001'],
        pieces: [], historique: [], cr: null, cloture: null, validation: null,
        createdAt: iso(D.addDays(start, -3)), createdBy: 'adm'
      };
      iv.historique.push({ t: iv.createdAt, by: 'adm', byName: 'Brice JACOTET', action: 'Fiche créée et planifiée' });
      // Pièces jointes (documents du dossier)
      (o.docs || []).forEach((d) => iv.pieces.push({ id: uid('pj'), type: 'doc', nom: d, t: iv.createdAt }));
      const tech = users.find(u => u.id === iv.equipe[0]);
      if (o.statut && o.statut !== 'planifiee') {
        let deb = new Date(start.getTime() + (o.late || -2) * 60000);
        if (deb > now) deb = new Date(now.getTime() - ((o.realDur || o.dur) + (o.agoMin || 20)) * 60000);
        iv.debut = iso(deb);
        iv.historique.push({ t: iv.debut, by: tech.id, byName: tech.nom, action: 'Intervention démarrée', lat: st.lat + .0002, lng: st.lng - .0001 });
      }
      const deb0 = () => new Date(iv.debut);
      if (o.statut === 'realisee' || o.statut === 'cloturee') {
        let fin = new Date(start.getTime() + (o.realDur || o.dur + 10) * 60000);
        if (fin > now) fin = new Date(now.getTime() - (o.agoMin || 40) * 60000);
        if (fin <= deb0()) fin = new Date(new Date(iv.debut).getTime() + (o.realDur || o.dur) * 60000);
        iv.fin = iso(fin);
        const photos = [];
        (o.photos || ['tile', 'beige']).forEach((k, i) => {
          const pid = uid('ph'); const lat = st.lat + (rnd() - .5) * .0004, lng = st.lng + (rnd() - .5) * .0004;
          media.push([pid, fakePhoto(k, `${iv.numero} · Photo après intervention ${i + 1}`)]);
          photos.push({ id: pid, lat, lng, acc: 8 + Math.round(rnd() * 10), t: iso(new Date(fin.getTime() - (6 - i) * 60000)) });
        });
        const sc = uid('sg'), stc = uid('sg');
        media.push([sc, fakeSig(n * 7)], [stc, fakeSig(n * 13 + 5)]);
        iv.cr = {
          domaine: o.domaine || 'Sanitaire', travaux: o.travaux || 'Intervention réalisée conformément à la demande.',
          photos, signataire: o.signataire || 'Kaufmann',
          sigClient: { id: sc, t: iso(new Date(fin.getTime() - 3 * 60000)) },
          sigTech: { id: stc, t: iso(new Date(fin.getTime() - 2 * 60000)) },
          paiement: { oui: !!o.paie, montant: o.paie || 0, mode: o.paie ? 'Chèque' : '' },
          heures: o.heures ?? Math.round((o.realDur || o.dur) / 30) / 2,
          photosAvant: (o.avant || []).map((k, i) => { const pid = uid('ph'); media.push([pid, fakePhoto(k, `${iv.numero} · Photo avant ${i + 1}`)]); return { id: pid, lat: st.lat + .0001, lng: st.lng - .0001, acc: 11, t: iv.debut }; }),
          materiel: o.mat || [], checklist: { eau: true, essais: true, propre: true, client: true },
          suite: o.suite || { type: 'aucune', note: '' }, satisfaction: o.sat ?? 5, emailClient: ''
        };
        const off = o.farGps ? { lat: .0172, lng: -.0161 } : { lat: (rnd() - .5) * .0006, lng: (rnd() - .5) * .0006 };
        const clat = st.lat + off.lat, clng = st.lng + off.lng;
        iv.cloture = o.noGps
          ? { by: tech.id, byName: tech.nom, byCode: tech.code, at: iso(fin), gps: 'refused', gpsMsg: 'Autorisation de localisation refusée par l\'appareil', lat: null, lng: null, acc: null, addr: null, dist: null }
          : { by: tech.id, byName: tech.nom, byCode: tech.code, at: iso(fin), gps: 'ok', lat: clat, lng: clng, acc: 6 + Math.round(rnd() * 14), addr: `${st.adresse.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase())}, ${st.cp} ${st.ville}`, dist: distM(st.lat, st.lng, clat, clng) };
        iv.historique.push({ t: iv.cloture.at, by: tech.id, byName: tech.nom, action: 'Compte rendu rempli et fiche clôturée', lat: clat, lng: clng, gps: iv.cloture.gps });
        iv.historique.push({ t: iv.cloture.at, by: 'system', byName: 'Système', action: 'Clôture transmise au siège' });
        if (o.statut === 'cloturee') {
          const v = new Date(fin.getTime() + 95 * 60000);
          iv.validation = { by: 'adm', byName: 'Brice JACOTET', at: iso(v > now ? now : v) };
          iv.historique.push({ t: iv.validation.at, by: 'adm', byName: 'Brice JACOTET', action: 'Fiche contrôlée et validée par la direction' });
        }
      }
      ivs.push(iv); return iv;
    };

    const DESC1 = 'DOSSIER COMMUN GF2 INTERVIENT LE 07/12 DE 13H A 17H\nREMPLACEMENT DE LA BAIGNOIRE + FACADE CARRELAGE\nPREVOIR DE REFAIRE UNE FACADE CARRELÉE IDENTIQUE À L\'EXISTANT (CARREAUX BLANCS 20x20 EN STOCK AU DÉPÔT)\nCOUPER L\'EAU AU COMPTEUR DU PALIER — PRÉVENIR LA LOCATAIRE 30 MIN AVANT L\'ARRIVÉE\nÉVACUATION DES GRAVATS EN DÉCHETTERIE PRO\nPHOTOS AVANT / APRÈS OBLIGATOIRES POUR LE BAILLEUR';

    /* ── Semaine en cours : Fabrice VELA LOPEZ ── */
    mk({ day: 0, h: 8, site: 's_ah1', cat: 'Dépannage - Sanitaire', desc: DESC1, dur: 240, realDur: 252, statut: 'cloturee', flags: ['chantier_commun', 'matos_stock'], gf2: true, loc: 'ASF67', porte: '004', etage: 'RDC',
      docs: ['Bon de commande ALSACE HABITAT.pdf', 'Plan salle de bain.pdf', 'Photo avant 1.jpg', 'Photo avant 2.jpg', 'Fiche technique baignoire.pdf'],
      photos: ['tile', 'beige'], domaine: 'Sanitaire', travaux: 'Dépose de l\'ancienne baignoire acier et évacuation.\nPose d\'une baignoire acrylique 170x70 sur pieds réglables + façade carrelée identique à l\'existant.\nRemplacement robinet SCHELL (Suisse) et flexible, joints silicone sanitaire.\nEssais d\'étanchéité OK. Logement laissé propre.', signataire: 'Kaufmann', heures: 4, late: -2, avant: ['blue', 'beige'], mat: [{ nom: 'Baignoire acrylique 170x70', q: 1 }, { nom: 'Mitigeur bain-douche SCHELL', q: 1 }, { nom: 'Cartouche silicone', q: 2 }, { nom: 'Carreaux blancs 20x20 (m²)', q: 2 }] });
    mk({ day: 0, h: 13, site: 's_esh1', cat: 'Dépannage - Plomberie', desc: 'FUITE SOUS ÉVIER CUISINE SIGNALÉE PAR LA LOCATAIRE\nVÉRIFIER SIPHON + RACCORDS ALIMENTATION\nPRÉVOIR SIPHON 40 MM', dur: 60, realDur: 52, statut: 'realisee', flags: ['matos_stock'], loc: 'MME OBERLE', etage: '2E', porte: '21',
      docs: ['Ordre de service ESH.pdf'], photos: ['blue', 'tile'], domaine: 'Plomberie', travaux: 'Remplacement du siphon d\'évier 40 mm et du joint de raccord eau froide. Contrôle sans fuite après 10 min de mise en eau.', signataire: 'Oberlé', heures: 1, mat: [{ nom: 'Siphon 40 mm', q: 1 }, { nom: 'Joint fibre 15x21', q: 2 }], sat: 4 });
    mk({ day: 0, h: 14, site: 's_esh2', cat: 'Dépannage - Sanitaire', desc: 'CHASSE D\'EAU WC QUI COULE EN PERMANENCE\nMÉCANISME À REMPLACER', dur: 60, realDur: 48, statut: 'realisee', loc: 'M. DIALLO', etage: '1ER', porte: '12',
      docs: ['Ordre de service ESH.pdf'], photos: ['tile'], domaine: 'Sanitaire', travaux: 'Remplacement complet du mécanisme de chasse 3/6 L (robinet flotteur + cloche). Réglage du niveau d\'eau.', signataire: 'Diallo', heures: 1 });
    mk({ day: 1, h: 8, site: 's_ah3', cat: 'Maintenance - Chauffage', desc: 'ENTRETIEN ANNUEL CHAUDIÈRE GAZ\nATTESTATION D\'ENTRETIEN À REMETTRE AU LOCATAIRE', dur: 120, realDur: 105, statut: 'cloturee', loc: 'M. ROTH', etage: '3E', porte: '31',
      docs: ['Contrat d\'entretien.pdf', 'Attestation vierge.pdf'], photos: ['beige'], domaine: 'Chauffage', travaux: 'Entretien complet chaudière, nettoyage brûleur, contrôle CO conforme (2 ppm). Attestation remise au locataire.', signataire: 'Roth', heures: 2 });
    mk({ day: 1, h: 10, m: 30, site: 's_parc1', cat: 'Dépannage - Plomberie', desc: 'FUITE SUR COLONNE EAU FROIDE — LOCAL VÉLOS\nCOUPURE GÉNÉRALE À PRÉVOIR AVEC LE CONSEIL SYNDICAL', dur: 90, realDur: 95, statut: 'realisee', flags: ['urgence'], lgt: 'PARTIES COMMUNES', loc: '—', etage: 'SOUS-SOL', porte: 'LOCAL VÉLOS',
      docs: ['Ordre de service syndic.pdf'], photos: ['blue', 'blue'], domaine: 'Plomberie', travaux: 'Remplacement d\'un tronçon cuivre 22 mm par manchon à sertir. Remise en eau et contrôle.', signataire: 'Muller', heures: 1.5 });
    mk({ day: 2, h: 9, site: 's_kauf1', cat: 'Dépannage - Sanitaire', desc: 'ROBINET MITIGEUR LAVABO QUI GOUTTE\nCLIENT PARTICULIER — RÈGLEMENT SUR PLACE', dur: 60, realDur: 70, statut: 'realisee', lgt: 'MAISON INDIVIDUELLE', loc: 'KAUFMANN', etage: 'RDC', porte: '—',
      docs: ['Devis DEV-2026-0001.pdf'], photos: ['tile', 'beige'], domaine: 'Sanitaire', travaux: 'Remplacement robinet SCHELL Suisse (mitigeur lavabo) + flexibles inox. Test OK.', signataire: 'Kaufmann', paie: 185, heures: 1, mat: [{ nom: 'Mitigeur lavabo', q: 1 }, { nom: 'Flexible inox 30 cm', q: 2 }] });
    mk({ day: 3, h: 8, site: 's_ah2', cat: 'Travaux - Rénovation salle de bain', desc: 'REMPLACEMENT RECEVEUR DE DOUCHE + PAROI\nCHANTIER COMMUN AVEC EBER (CARRELAGE MURAL)\nMATÉRIEL EN STOCK AU DÉPÔT DE SARRE-UNION', dur: 240, statut: 'en_cours', flags: ['chantier_commun', 'matos_stock'], eber: true, loc: 'MME WEBER', etage: '1ER', porte: '102', docs: ['Bon de commande.pdf', 'Plan douche.pdf'] });
    mk({ day: 3, h: 14, site: 's_esh1', cat: 'Dépannage - Sanitaire', desc: 'BOUCHON CANALISATION BAIGNOIRE — LOCATAIRE ABSENT LE MATIN', dur: 60, loc: 'M. NGUYEN', etage: '4E', porte: '41', flags: ['cle_gardien'], docs: ['Ordre de service ESH.pdf'] });
    mk({ day: 4, h: 8, site: 's_esh3', cat: 'Dépannage - Plomberie', desc: 'RECHERCHE DE FUITE PLAFOND SALLE DE BAIN (DÉGÂT DES EAUX ÉTAGE INFÉRIEUR)', dur: 90, realDur: 80, statut: 'realisee', loc: 'MME KLEIN', etage: '3E', porte: '33', docs: ['Constat amiable.pdf'], photos: ['blue'], domaine: 'Plomberie', travaux: 'Fuite localisée sur le joint d\'évacuation de la baignoire. Joint remplacé, silicone refait. Prévoir passage peintre plafond étage inférieur.', signataire: 'Klein', heures: 1.5, flags: ['devis'], suite: { type: 'devis', note: 'Reprise peinture plafond logement 23 (étage inférieur)' } });
    mk({ day: 4, h: 10, m: 30, site: 's_ah1', cat: 'Dépannage - Sanitaire', desc: 'CONTRÔLE APRÈS TRAVAUX BAIGNOIRE (SAV) — VÉRIFIER JOINTS ET ÉCOULEMENT', dur: 60, realDur: 35, statut: 'realisee', flags: ['chantier_commun'], gf2: true, loc: 'ASF67', porte: '004', photos: ['tile'], domaine: 'Sanitaire', travaux: 'Contrôle des joints et de l\'écoulement : RAS. Locataire satisfaite.', signataire: 'Kaufmann', heures: 0.5 });
    // Aujourd'hui (astreinte)
    mk({ day: T, h: 10, site: 's_esh2', cat: 'Dépannage - Plomberie', desc: 'ASTREINTE — FUITE D\'EAU IMPORTANTE SOUS LAVABO\nLOCATAIRE A COUPÉ L\'EAU AU ROBINET D\'ARRÊT\nAPPELER LE GARDIEN POUR ACCÈS CAVE', dur: 60, statut: 'en_cours', flags: ['urgence'], loc: 'M. DIALLO', etage: '1ER', porte: '12', docs: ['Appel astreinte.pdf'], late: 6 });
    mk({ day: T, h: 15, site: 's_parc1', cat: 'Dépannage - Serrurerie', desc: 'PORTE DU LOCAL POUBELLES BLOQUÉE — SERRURE À CONTRÔLER', dur: 60, flags: ['urgence', 'cle_gardien'], lgt: 'PARTIES COMMUNES', loc: '—', etage: 'RDC', porte: 'LOCAL OM' });
    // Semaine prochaine
    mk({ day: T + 1, h: 8, site: 's_ah1', cat: 'Travaux - Tous corps d\'état', desc: 'REMISE EN ÉTAT LOGEMENT VACANT — PLOMBERIE + FAÏENCE\nCHANTIER COMMUN GF2 / SAS', dur: 240, flags: ['chantier_commun', 'matos_stock'], gf2: true, sas: true, lgt: 'LOGEMENT VACANT', loc: '—', etage: '2E', porte: '022', docs: ['Bon de commande.pdf', 'État des lieux.pdf', 'Plan logement.pdf'] });
    mk({ day: T + 1, h: 13, site: 's_esh1', cat: 'Dépannage - Sanitaire', desc: 'REMPLACEMENT ABATTANT WC + FIXATIONS', dur: 60, loc: 'MME OBERLE', etage: '2E', porte: '21' });
    mk({ day: T + 1, h: 14, m: 30, site: 's_kauf1', cat: 'Dépannage - Sanitaire', desc: 'POSE D\'UN LAVE-MAIN DANS LES WC (DEVIS ACCEPTÉ)', dur: 120, lgt: 'MAISON INDIVIDUELLE', loc: 'KAUFMANN', docs: ['Devis signé.pdf'] });
    mk({ day: T + 2, h: 8, site: 's_esh3', cat: 'Maintenance - Chauffage', desc: 'PURGE RADIATEURS + CONTRÔLE PRESSION CIRCUIT', dur: 90, loc: 'MME KLEIN', etage: '3E', porte: '33' });
    mk({ day: T + 3, h: 9, site: 's_ah3', cat: 'Dépannage - Plomberie', desc: 'BALLON D\'EAU CHAUDE EN PANNE — VÉRIFIER RÉSISTANCE ET THERMOSTAT', dur: 120, flags: ['matos_stock'], loc: 'M. ROTH', etage: '3E', porte: '31' });

    /* ── Autres équipes (pour le pilotage admin) ── */
    mk({ day: T, h: 8, site: 's_ah2', cat: 'Dépannage - Électricité', desc: 'DISJONCTEUR QUI SAUTE — CUISINE', dur: 90, realDur: 70, statut: 'realisee', equipe: ['u002'], loc: 'M. HOFFMANN', etage: '2E', porte: '204', domaine: 'Électricité', travaux: 'Recherche de défaut : prise plan de travail en court-circuit (infiltration). Prise remplacée, différentiel testé.', signataire: 'Hoffmann', heures: 1.5, agoMin: 230, noGps: true, photos: ['beige'] });
    mk({ day: T, h: 9, site: 's_esh3', cat: 'Travaux - Rénovation salle de bain', desc: 'REPRISE FAÏENCE MURALE APRÈS DÉGÂT DES EAUX', dur: 180, realDur: 175, statut: 'realisee', equipe: ['u003'], loc: 'MME KLEIN', etage: '3E', porte: '33', domaine: 'Maçonnerie', travaux: 'Dépose faïence dégradée (2 m²), reprise du support, pose faïence 25x40 et joints.', signataire: 'Klein', heures: 3, agoMin: 95, farGps: true, photos: ['tile', 'tile'] });
    mk({ day: T, h: 11, site: 's_parc1', cat: 'Dépannage - Serrurerie', desc: 'CYLINDRE PORTE HALL À REMPLACER (CLÉ CASSÉE)', dur: 60, realDur: 40, statut: 'realisee', equipe: ['u004'], lgt: 'PARTIES COMMUNES', loc: '—', etage: 'RDC', porte: 'HALL', domaine: 'Serrurerie', travaux: 'Extraction de la clé cassée et remplacement du cylindre européen 30x30. 3 clés remises au conseil syndical.', signataire: 'Muller', heures: 1, agoMin: 25, photos: ['beige'] });
    mk({ day: T, h: 14, site: 's_esh1', cat: 'Dépannage - Électricité', desc: 'ÉCLAIRAGE CAGE D\'ESCALIER HS — 3E ÉTAGE', dur: 60, statut: 'en_cours', equipe: ['u002'], lgt: 'PARTIES COMMUNES', loc: '—', etage: '3E', porte: 'PALIER', late: 4 });
    mk({ day: T, h: 16, site: 's_ah1', cat: 'Remise en état logement', desc: 'JOINTS SILICONE CUISINE + SALLE DE BAIN', dur: 90, equipe: ['u003'], loc: 'ASF67', porte: '004' });
    mk({ day: 2, h: 8, site: 's_ah1', cat: 'Travaux - Tous corps d\'état', desc: 'CHANTIER COMMUN GF2 — FAÏENCE MURALE SALLE DE BAIN', dur: 240, realDur: 260, statut: 'cloturee', equipe: ['u003'], flags: ['chantier_commun'], gf2: true, loc: 'ASF67', porte: '004', domaine: 'Maçonnerie', travaux: 'Pose faïence murale 20x20 blanche, joints époxy.', signataire: 'Kaufmann', heures: 4.5, photos: ['tile'] });
    mk({ day: 3, h: 9, site: 's_esh2', cat: 'Dépannage - Électricité', desc: 'VMC BRUYANTE — CONTRÔLE MOTEUR', dur: 60, realDur: 55, statut: 'cloturee', equipe: ['u002'], loc: 'M. DIALLO', etage: '1ER', porte: '12', domaine: 'Électricité', travaux: 'Nettoyage du caisson VMC et remplacement des silentblocs.', signataire: 'Diallo', heures: 1, photos: ['beige'] });
    mk({ day: 4, h: 13, site: 's_ah3', cat: 'Dépannage - Serrurerie', desc: 'PORTE PALIÈRE QUI FROTTE', dur: 60, realDur: 45, statut: 'realisee', equipe: ['u004'], loc: 'M. ROTH', etage: '3E', porte: '31', domaine: 'Menuiserie', travaux: 'Réglage des paumelles et rabotage bas de porte.', signataire: 'Roth', heures: 1, photos: ['beige'] });
    mk({ day: T + 1, h: 8, site: 's_esh2', cat: 'Dépannage - Électricité', desc: 'REMPLACEMENT INTERPHONE LOGEMENT 12', dur: 90, equipe: ['u002'], loc: 'M. DIALLO', etage: '1ER', porte: '12' });
    mk({ day: T + 2, h: 8, site: 's_parc1', cat: 'Dépannage - Serrurerie', desc: 'FERME-PORTE HALL À RÉGLER', dur: 60, equipe: ['u004'], lgt: 'PARTIES COMMUNES', loc: '—', etage: 'RDC', porte: 'HALL' });

    /* ── Journal d'activités (Fabrice) ── */
    const acts = [];
    const act = (u, day, h, m, dur, type, note, ivId) => { const d = at(day, h, m); acts.push({ id: uid('ac'), userId: u, type, debut: iso(d), fin: iso(new Date(d.getTime() + dur * 60000)), note, ivId: ivId || null }); };
    act('u001', 0, 7, 20, 38, 'trajet', 'Dépôt Strasbourg → Sarre-Union');
    act('u001', 0, 12, 10, 40, 'pause', 'Pause déjeuner');
    act('u001', 0, 12, 50, 10, 'trajet', 'Sarre-Union → Strasbourg Neuhof (dossier commun)');
    act('u001', 1, 7, 25, 30, 'trajet', 'Dépôt → Saverne');
    act('u001', 1, 9, 50, 35, 'trajet', 'Saverne → Strasbourg');
    act('u001', 2, 8, 30, 25, 'depot', 'Retrait robinetterie chez le fournisseur');
    act('u001', 2, 13, 0, 240, 'commun', 'Chantier commun GF2 — Sarre-Union');
    act('u001', 3, 7, 20, 40, 'trajet', 'Dépôt → Sarre-Union');
    act('u001', 3, 12, 0, 45, 'attente', 'Attente livraison receveur de douche');
    act('u001', 4, 7, 40, 20, 'trajet', 'Dépôt → Strasbourg Neuhof');
    act('u001', T, 9, 30, 30, 'trajet', 'Astreinte : domicile → Neuhof');

    return {
      version: 1, createdAt: iso(now), updatedAt: iso(now),
      company: { nom: 'GFYM', baseline: 'Dépannage · Maintenance · Sanitaire · Tous corps d\'état', ville: 'Strasbourg — Alsace', groupe: 'Alpha OS · Groupe Alpha Nex Strasbourg', tel: '03 88 00 00 00', email: 'contact@gfym.fr', siret: '000 000 000 00000' },
      users, clients, interventions: ivs, activites: acts, running: {}, outbox: [], seq: { is: n }, media
    };
  }

  async function install() {
    const db = build();
    const media = db.media; delete db.media;
    Media.clear();
    for (const [id, data] of media) await Media.put(id, data);
    Store.data = db; Store.save({ type: 'reset' });
  }
  return { install };
})();
