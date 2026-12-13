/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Sélecteurs maison : remplace les listes déroulantes
   natives par une fenêtre de choix identique sur téléphone et PC
   ════════════════════════════════════════════════════════════════════ */
'use strict';

const Pick = {
  cur: null,
  init() {
    new MutationObserver(() => Pick.scan()).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && Pick.cur) { e.stopImmediatePropagation(); Pick.close(); } }, true);
    Pick.scan();
  },
  scan() {
    $$('select:not([data-pk])').forEach(Pick.wrap);
    $$('select[data-pk]').forEach(Pick.sync);
  },
  label(sel) {
    return sel.closest('.field')?.querySelector('.label')?.textContent.trim() || sel.getAttribute('aria-label') || 'Choisir';
  },
  wrap(sel) {
    sel.dataset.pk = '1';
    if (sel.multiple) return;
    const b = document.createElement('button'); b.type = 'button';
    b.className = (sel.className + ' pickbtn').trim(); b.disabled = sel.disabled;
    sel.classList.add('pk-native'); sel.tabIndex = -1; sel.after(b);
    sel._btn = b; b.addEventListener('click', () => Pick.open(sel));
    sel.addEventListener('change', () => Pick.sync(sel));
    Pick.sync(sel);
  },
  sync(sel) {
    const b = sel._btn; if (!b) return;
    const o = sel.selectedOptions[0];
    const html = `<span class="pk-v">${o ? esc(o.textContent) : 'Choisir…'}</span>${ic('down')}`;
    if (b._h !== html) { b.innerHTML = html; b._h = html; }
  },
  open(sel) {
    Pick.close();
    const opts = [...sel.options]; const many = opts.length > 8;
    const scrim = document.createElement('div'); scrim.className = 'pk-scrim';
    const p = document.createElement('div'); p.className = 'pk'; p.setAttribute('role', 'listbox'); p.setAttribute('aria-label', Pick.label(sel));
    const grpOf = (o) => (o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '');
    const row = (o) => {
      const g = grpOf(o);
      return `<button type="button" class="pk-opt ${o.selected ? 'on' : ''}" role="option" aria-selected="${o.selected}" data-v="${esc(o.value)}" data-g="${esc(g)}" data-s="${esc((o.textContent + ' ' + g).toLowerCase())}"><span>${esc(o.textContent)}</span><i>${ic('check')}</i></button>`;
    };
    let last = null, body = '';
    opts.forEach(o => { const g = grpOf(o); if (g !== last) { if (g) body += `<div class="pk-grp" data-g="${esc(g)}">${esc(g)}</div>`; last = g; } body += row(o); });
    p.innerHTML = `<div class="grabber"></div><div class="pk-h"><b>${esc(Pick.label(sel))}</b><button type="button" class="icon-btn" data-x aria-label="Fermer">${ic('x')}</button></div>
      ${many ? `<div class="pk-s">${ic('search')}<input class="input" placeholder="Rechercher…" aria-label="Rechercher" autocomplete="off"></div>` : ''}
      <div class="pk-l">${body}</div>`;
    document.body.append(scrim, p); Pick.cur = { scrim, p, sel };
    scrim.addEventListener('click', Pick.close);
    p.querySelector('[data-x]').addEventListener('click', Pick.close);
    p.addEventListener('click', (e) => {
      const b = e.target.closest('.pk-opt'); if (!b) return;
      sel.value = b.dataset.v; sel.dispatchEvent(new Event('change', { bubbles: true })); Pick.sync(sel); Pick.close();
    });
    const inp = p.querySelector('.pk-s input');
    inp?.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase();
      $$('.pk-opt', p).forEach(b => { b.hidden = !!q && !b.dataset.s.includes(q); });
      $$('.pk-grp', p).forEach(g => { g.hidden = !$$('.pk-opt', p).some(b => !b.hidden && b.dataset.g === g.dataset.g); });
    });
    p.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault();
      const list = $$('.pk-opt', p).filter(b => !b.hidden); const i = list.indexOf(document.activeElement);
      list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    });
    requestAnimationFrame(() => {
      p.classList.add('in'); scrim.classList.add('in');
      const on = p.querySelector('.pk-opt.on'); on?.scrollIntoView({ block: 'center' });
      (inp && !matchMedia('(pointer:coarse)').matches ? inp : on)?.focus({ preventScroll: true });
    });
  },
  close() {
    const c = Pick.cur; if (!c) return; Pick.cur = null;
    c.p.classList.remove('in'); c.scrim.classList.remove('in');
    setTimeout(() => { c.p.remove(); c.scrim.remove(); }, 220);
    c.sel._btn?.focus({ preventScroll: true });
  }
};
