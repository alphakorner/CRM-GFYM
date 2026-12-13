/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Composants d'interface : toasts, feuilles, visionneuse,
   pad de signature, effets tactiles
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const UI = {
  toast(kind, title, text = '', ms = 3800) {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const ico = { ok: 'check', err: 'alert', info: 'info', warn: 'alert' }[kind] || 'info';
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.setAttribute('role', 'status');
    t.innerHTML = `${ic(ico)}<div><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>`;
    box.appendChild(t);
    if (navigator.vibrate && kind !== 'info') navigator.vibrate(kind === 'err' ? [40, 40, 40] : 25);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
  },

  /* Feuille modale (bas d'écran sur mobile, centrée sur grand écran) */
  sheet(html, { onClose, dismissable = true } = {}) {
    UI.closeSheet(true);
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML = `<div class="grabber"></div>${html}`;
    document.body.append(scrim, sh);
    UI._sheet = { scrim, sh, onClose };
    if (dismissable) scrim.addEventListener('click', () => UI.closeSheet());
    // Glisser vers le bas pour fermer
    let y0 = null; const gr = sh.querySelector('.grabber');
    if (dismissable) {
      sh.addEventListener('touchstart', (e) => { if (sh.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
      sh.addEventListener('touchmove', (e) => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
      sh.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy > 110) UI.closeSheet(); else sh.style.transform = ''; });
    }
    gr && gr.addEventListener('click', () => dismissable && UI.closeSheet());
    setTimeout(() => { const f = sh.querySelector('[autofocus]'); f && f.focus(); }, 350);
    return sh;
  },
  closeSheet(silent) {
    const s = UI._sheet; if (!s) return; UI._sheet = null;
    s.sh.style.transition = 'transform .28s var(--ease), opacity .28s'; s.sh.style.transform = 'translateY(40px)'; s.sh.style.opacity = '0'; s.scrim.style.opacity = '0'; s.scrim.style.transition = 'opacity .28s';
    setTimeout(() => { s.sh.remove(); s.scrim.remove(); }, 260);
    if (!silent && s.onClose) s.onClose();
  },
  confirm({ title, text, ok = 'Confirmer', cancel = 'Annuler', danger = false, icon = 'info' }) {
    return new Promise((res) => {
      const sh = UI.sheet(`<h3>${esc(title)}</h3><p class="sub">${esc(text)}</p>
        <div class="grid-2"><button class="btn btn-ghost" data-r="0">${esc(cancel)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${ic(icon)}${esc(ok)}</button></div>`, { onClose: () => res(false) });
      sh.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; UI._sheet.onClose = null; UI.closeSheet(); res(b.dataset.r === '1'); });
    });
  },
  menu(items) {
    const sh = UI.sheet(items.map((it, i) => it.sep ? '<div class="divider"></div>' :
      `<button class="menu-item ${it.danger ? 'danger' : ''}" data-i="${i}">${ic(it.ic)}<span>${esc(it.label)}</span></button>`).join(''));
    sh.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; UI.closeSheet(true); items[+b.dataset.i].fn(); });
  },

  /* Visionneuse plein écran (photos / signatures) */
  viewer(src, title, foot = '', isSig = false) {
    const v = document.createElement('div'); v.className = 'viewer';
    v.innerHTML = `<header><button class="icon-btn" data-x aria-label="Fermer">${ic('x')}</button><b>${esc(title)}</b></header>
      <div class="img"><img src="${src}" alt="${esc(title)}" class="${isSig ? 'sigimg' : ''}"></div><footer>${foot}</footer>`;
    document.body.appendChild(v);
    v.addEventListener('click', (e) => { if (e.target.closest('[data-x]') || e.target === v.querySelector('.img')) v.remove(); });
  },

  /* Pad de signature tactile / souris (Pointer Events, lissage quadratique) */
  signaturePad(title, existing) {
    return new Promise((res) => {
      const el = document.createElement('div'); el.className = 'sigpad';
      el.innerHTML = `<header><button class="icon-btn" data-a="cancel" aria-label="Annuler">${ic('x')}</button><b>${esc(title)}</b>
        <button class="btn btn-ghost btn-sm" data-a="clear">${ic('trash')}Effacer</button></header>
        <div class="area"><div class="line"></div><div class="hint">Signez ici avec le doigt</div><canvas></canvas></div>
        <footer><button class="btn btn-ghost" data-a="cancel">Annuler</button><button class="btn btn-success" data-a="ok">${ic('check')}Valider la signature</button></footer>`;
      document.body.appendChild(el);
      const cv = el.querySelector('canvas'), area = el.querySelector('.area'), hint = el.querySelector('.hint');
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      let ctx, drawn = false, pts = [];
      const fit = () => { const r = area.getBoundingClientRect(); cv.width = r.width * dpr; cv.height = r.height * dpr; ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.2; };
      fit();
      if (existing) { const im = new Image(); im.onload = () => { const r = area.getBoundingClientRect(); const s = Math.min(r.width / im.width, r.height / im.height) * .9; ctx.drawImage(im, (r.width - im.width * s) / 2, (r.height - im.height * s) / 2, im.width * s, im.height * s); drawn = true; hint.style.display = 'none'; }; im.src = existing; }
      const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure || .5 }; };
      let down = false;
      cv.addEventListener('pointerdown', (e) => { down = true; cv.setPointerCapture(e.pointerId); pts = [pos(e)]; hint.style.display = 'none'; });
      cv.addEventListener('pointermove', (e) => {
        if (!down) return; pts.push(pos(e));
        if (pts.length >= 3) {
          const [a, b, c] = pts.slice(-3); ctx.lineWidth = 2.4 + (b.p || .5) * 2.2;
          ctx.beginPath(); ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2); ctx.stroke(); drawn = true;
        }
      });
      const up = () => { if (down && pts.length < 3 && pts[0]) { ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 1.8, 0, 7); ctx.fillStyle = '#0f172a'; ctx.fill(); drawn = true; } down = false; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
        if (a === 'clear') { ctx.clearRect(0, 0, cv.width, cv.height); drawn = false; hint.style.display = ''; return; }
        if (a === 'cancel') { el.remove(); return res(null); }
        if (a === 'ok') {
          if (!drawn) { UI.toast('warn', 'Signature vide', 'Signez dans la zone blanche avant de valider.'); return; }
          // Recadrage sur le tracé pour un rendu net dans le PDF
          const out = trimCanvas(cv); el.remove(); res(out);
        }
      });
    });
  },

  /* Effet d'onde sur les boutons */
  initRipple() {
    document.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.btn,.demo,.icard,.act,.domain'); if (!b) return;
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
      const sp = document.createElement('span'); sp.className = 'ripple';
      sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
      b.appendChild(sp); setTimeout(() => sp.remove(), 650);
    }, { passive: true });
  },
  av(u, cls = 'av') { return `<span class="${cls}" style="background:${u?.color || '#666'}22;color:${u?.color || '#999'}">${esc(initials(u?.nom))}</span>`; },
  async copy(txt, label = 'Copié') {
    try { await navigator.clipboard.writeText(txt); } catch (e) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    UI.toast('ok', label, txt);
  }
};

function trimCanvas(cv) {
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return cv.toDataURL('image/png');
  const m = 16, o = document.createElement('canvas'); o.width = Math.min(w, x1 - x0 + m * 2); o.height = Math.min(h, y1 - y0 + m * 2);
  o.getContext('2d').drawImage(cv, Math.max(0, x0 - m), Math.max(0, y0 - m), o.width, o.height, 0, 0, o.width, o.height);
  // Réduction pour le stockage
  const s = Math.min(1, 700 / o.width), f = document.createElement('canvas'); f.width = o.width * s; f.height = o.height * s;
  f.getContext('2d').drawImage(o, 0, 0, f.width, f.height);
  return f.toDataURL('image/png');
}
