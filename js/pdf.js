/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Compte rendu d'intervention PDF (jsPDF embarqué)
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Pdf = {
  make(iv) {
    if (!window.jspdf?.jsPDF) { UI.toast('err', 'Moteur PDF indisponible', 'Rechargez l\'application.'); return; }
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 210, M = 14, CW = W - M * 2; let y = 0;
    const co = Store.data.company; const { c, st } = Fiche.ctx(iv);
    const ORANGE = [232, 12, 132], INK = [17, 24, 39], GREY = [100, 110, 125], LINE = [225, 228, 234];
    const txt = (s) => String(s ?? '—').replace(/[—]/g, '-').replace(/[’]/g, "'").replace(/≈/g, '~').replace(/[−]/g, '-');
    const ensure = (h) => { if (y + h > 282) { doc.addPage(); y = 16; } };
    const title = (t) => { ensure(14); y += 4; doc.setFillColor(...ORANGE); doc.rect(M, y - 3.6, 1.6, 5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(txt(t).toUpperCase(), M + 4, y); y += 4; doc.setDrawColor(...LINE); doc.line(M, y, W - M, y); y += 5; };
    const kv = (pairs, cols = 2) => {
      const cw = CW / cols; let i = 0; let rowH = 0;
      pairs.forEach(([k, v]) => {
        const x = M + (i % cols) * cw;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text(txt(k).toUpperCase(), x, y);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...INK);
        const lines = doc.splitTextToSize(txt(v), cw - 4); doc.text(lines, x, y + 4.6); rowH = Math.max(rowH, 5 + lines.length * 4.4);
        i++; if (i % cols === 0) { y += rowH + 2; rowH = 0; ensure(14); }
      });
      if (i % cols) y += rowH + 2;
    };
    const para = (s) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...INK); const l = doc.splitTextToSize(txt(s), CW); l.forEach(line => { ensure(5); doc.text(line, M, y); y += 4.6; }); y += 2; };

    // En-tête
    doc.setFillColor(20, 21, 24); doc.rect(0, 0, W, 34, 'F');
    [[12, 156, 228], [252, 228, 12], [232, 12, 132], [156, 204, 60]].forEach((k, i) => { doc.setFillColor(...k); doc.rect(i * W / 4, 34, W / 4, 1.2, 'F'); });
    if (Pdf.logoPng) doc.addImage(Pdf.logoPng, 'PNG', M, 6, 42, 16.5);
    else { doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(255, 255, 255); doc.text('GFYM', M, 15.5); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(190, 198, 214); doc.text(txt(`${co.ville} · ${co.tel} · ${co.email}`), M, 28);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...ORANGE); doc.text("COMPTE RENDU D'INTERVENTION", W - M, 14, { align: 'right' });
    doc.setFontSize(15); doc.setTextColor(255, 255, 255); doc.text(iv.numero, W - M, 21.5, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(190, 198, 214); doc.text(txt(`${STATUTS[iv.statut].label} · édité le ${D.frhm(new Date())}`), W - M, 26.5, { align: 'right' });
    y = 44;

    title('Client & site');
    kv([['Client', c.nom], ['Type', c.type], ['Adresse du site', `${st.adresse}, ${st.cp} ${st.ville}`], ['Site', st.label],
      ['Logement', `${iv.logement?.type || '-'} · Étage ${iv.logement?.etage || '-'} · Porte ${iv.logement?.porte || '-'}`], ['Locataire', iv.logement?.locataire || '-'],
      ['Contacts', (st.contacts || []).map(p => `${p.nom} ${p.tel}`).join(' / ')], ['SI', iv.si]]);
    title('Intervention');
    kv([['Catégorie', iv.categorie], ['Équipe', iv.equipe.map(id => Store.user(id)?.code).join(', ')],
      ['Planifié le', D.frhm(new Date(iv.planifie))], ['Durée prévue', D.dur(iv.dureePrevue)],
      ['Début réel', D.frhm(D.parse(iv.debut))], ['Fin réelle', D.frhm(D.parse(iv.fin))],
      ['Drapeaux', iv.drapeaux.map(f => DRAPEAUX.find(d => d.id === f)?.label).join(', ') || '-'], ['Chantier commun', Object.entries(iv.communs).filter(([, v]) => v).map(([k]) => k).join(', ') || '-']]);
    ensure(10); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text("DESCRIPTION DE L'INTERVENTION", M, y); y += 4.6; para(iv.description);

    const cr = iv.cr || iv.crDraft;
    if (cr) {
      title('Compte rendu');
      kv([['Sur quoi intervenons-nous ?', cr.domaine || '-'], ['Heures notées sur la fiche', `${cr.heures} h`],
        ['Paiement à récupérer', cr.paiement?.oui ? `Oui - ${euro(cr.paiement.montant).replace(/ | /g, ' ')} (${cr.paiement.mode})` : 'Non'], ['Nom du signataire', cr.signataire || '-']]);
      ensure(10); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text('DESCRIPTION DES TRAVAUX RÉALISÉS', M, y); y += 4.6; para(cr.travaux);
      if (cr.materiel?.length) { ensure(10); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text('MATÉRIEL & PIÈCES POSÉS', M, y); y += 4.6; para(cr.materiel.map(m => `${m.q} x ${m.nom}`).join('  ·  ')); }
      if (cr.checklist && Object.keys(cr.checklist).length) { ensure(10); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text("CONTRÔLES DE FIN D'INTERVENTION", M, y); y += 4.6; para(CR.CHECKS.map(([k, l]) => `[${cr.checklist[k] ? 'OK' : '--'}] ${l}`).join('   ')); }
      if (cr.suite && cr.suite.type !== 'aucune') { kv([['Suite à donner', `${cr.suite.type === 'devis' ? 'Devis à faire' : 'Retour à prévoir'}${cr.suite.note ? ' - ' + cr.suite.note : ''}`], ['Satisfaction client', cr.satisfaction ? cr.satisfaction + ' / 5' : '-']]); }
      else if (cr.satisfaction) kv([['Satisfaction client', cr.satisfaction + ' / 5']], 1);
      // Photos (2 par ligne) avec coordonnées GPS
      const photoBlock = (list, ttl, lbl) => {
        if (!list?.length) return;
        title(ttl);
        const pw = (CW - 6) / 2, phh = pw * .75;
        list.forEach((p, i) => {
          const col = i % 2; if (col === 0) ensure(phh + 12);
          const x = M + col * (pw + 6); const src = Media.get(p.id);
          if (src) { try { doc.addImage(src, 'JPEG', x, y, pw, phh, undefined, 'FAST'); } catch (e) { } }
          doc.setDrawColor(...LINE); doc.rect(x, y, pw, phh);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...INK); doc.text(`${lbl} ${i + 1}`, x, y + phh + 4.5);
          doc.setFont('helvetica', 'normal'); doc.setTextColor(...GREY); doc.text(p.lat != null ? `GPS ${fmtGps(p.lat, p.lng, 4)}${geoAddr(p.lat, p.lng) ? ' (' + geoAddr(p.lat, p.lng) + ')' : ''} · ${D.frhm(new Date(p.t))}` : 'GPS indisponible', x, y + phh + 8.5);
          if (col === 1 || i === list.length - 1) y += phh + 13;
        });
      };
      photoBlock(cr.photosAvant, 'Photos avant intervention', 'Photo avant');
      photoBlock(cr.photos, 'Photos après intervention', 'Photo après intervention');
      // Signatures
      title('Signatures');
      ensure(44); const sw = (CW - 6) / 2;
      [[cr.sigClient, `Client : ${cr.signataire || '-'}`], [cr.sigTech, `Technicien : ${Store.user(iv.cloture?.by || iv.equipe[0])?.nom || ''}`]].forEach(([s, lbl], i) => {
        const x = M + i * (sw + 6); doc.setDrawColor(...LINE); doc.roundedRect(x, y, sw, 32, 2, 2);
        const src = s ? Media.get(s.id) : null;
        if (src) { try { const pr = doc.getImageProperties(src); const r = Math.min((sw - 8) / pr.width, 26 / pr.height); doc.addImage(src, 'PNG', x + (sw - pr.width * r) / 2, y + 3, pr.width * r, pr.height * r); } catch (e) { } }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...INK); doc.text(txt(lbl), x, y + 36.5);
        doc.setFont('helvetica', 'normal'); doc.setTextColor(...GREY); doc.text(s ? `Signé le ${D.frhms(new Date(s.t))}` : 'Non signé', x, y + 40.5);
      });
      y += 46;
    }

    // Traçabilité de clôture
    const cl = iv.cloture;
    if (cl) {
      ensure(48); title('Traçabilité de clôture');
      kv([['Qui', `${cl.byName} (${cl.byCode})`], ['Quand', D.frhms(new Date(cl.at))],
        ['Où (GPS)', cl.gps === 'ok' ? `${cl.lat.toFixed(6)}, ${cl.lng.toFixed(6)} (± ${Math.round(cl.acc)} m)` : 'Position non transmise'],
        ['Distance au site', cl.gps === 'ok' ? fmtDist(cl.dist) : '-'], ['Adresse approximative', cl.addr || '-'], ['Validation direction', iv.validation ? `${iv.validation.byName} le ${D.frhm(new Date(iv.validation.at))}` : 'En attente']]);
      if (cl.gps === 'ok') { ensure(6); doc.setFontSize(8.5); doc.setTextColor(...ORANGE); doc.textWithLink('Ouvrir la position de clôture dans Google Maps', M, y, { url: mapsUrl(cl.lat, cl.lng) }); y += 6; }
    }

    // Pied de page
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setDrawColor(...LINE); doc.line(M, 287, W - M, 287);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
      doc.text(txt(`GFYM · ${co.groupe} · Document généré par GFYM Terrain`), M, 291.5); doc.text(`${iv.numero} · page ${i}/${n}`, W - M, 291.5, { align: 'right' });
    }
    doc.save(`Compte-rendu_${iv.numero}_${c.nom.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`);
    UI.toast('ok', 'PDF généré', `Compte-rendu_${iv.numero}.pdf`);
    return doc;
  }
};

Pdf.warm = () => {
  const svg = BRAND.logo('', '#ffffff').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="408" ');
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = 1040; c.height = 408; c.getContext('2d').drawImage(img, 0, 0, 1040, 408); Pdf.logoPng = c.toDataURL('image/png'); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};
Pdf.warm();
