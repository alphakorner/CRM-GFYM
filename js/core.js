/* ════════════════════════════════════════════════════════════════════
   GFYM Terrain — Noyau : utilitaires, icônes, stockage, médias, sync
   ════════════════════════════════════════════════════════════════════ */
'use strict';

/* ── Configuration backend (à renseigner pour brancher une API / Supabase) ── */
const API_CONFIG = {
  baseUrl: null,          // ex. 'https://api.gfym.fr' ou URL Supabase REST
  apiKey: null,           // clé anon Supabase / jeton API
  snapshot: '/snapshot',  // GET : état complet {updatedAt, ...} pour la synchro live entre appareils (poll toutes les 15 s)
  pollMs: 15000,
  endpoints: {
    closures: '/interventions/closures', interventions: '/interventions', 'intervention-delete': '/interventions/delete', activities: '/activities',
    user: '/users', 'user-delete': '/users/delete', team: '/teams', 'team-delete': '/teams/delete', client: '/clients', 'client-delete': '/clients/delete', devis: '/devis'
  }
};

/* ── Utilitaires ─────────────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JOURS_C = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const D = {
  ymd: (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  parse: (s) => s ? new Date(s) : null,
  fr: (d) => d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '—',
  hm: (d) => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—',
  hms: (d) => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : '—',
  frhm: (d) => d ? `${D.fr(d)} ${D.hm(d)}` : '—',
  frhms: (d) => d ? `${D.fr(d)} à ${D.hms(d)}` : '—',
  long: (d) => `${JOURS[d.getDay()]} ${pad(d.getDate())} ${MOIS[d.getMonth()]}`,
  monday: (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; },
  addDays: (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
  same: (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(),
  dur: (min) => { if (min == null || isNaN(min)) return '—'; const m = Math.round(min); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; },
  durTxt: (min) => { const m = Math.round(min || 0); const h = Math.floor(m / 60); return h ? `${h} h ${pad(m % 60)}` : `${m} min`; },
  ago: (d) => {
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return "à l'instant"; if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`; return `le ${D.fr(d)}`;
  }
};
const initials = (s) => String(s || '?').split(/[\s_]+/).filter(w => /[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map(w => (w.match(/[A-Za-zÀ-ÿ]/) || [''])[0]).join('').toUpperCase();
const fmtGps = (lat, lng, dec = 5) => (lat == null ? '—' : `${lat.toFixed(dec)} ; ${lng.toFixed(dec)}`);
const fmtGpsShort = (lat, lng) => (lat == null ? '' : `(${lat.toFixed(2).replace('.', ',')} ; ${lng.toFixed(2).replace('.', ',')})`);
const titleCase = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])\S/g, x => x.toUpperCase());
function geoAddr(lat, lng) {
  if (lat == null) return null;
  let best = null, bd = 400;
  for (const c of (Store.data?.clients || [])) for (const st of (c.sites || [])) {
    if (st.lat == null) continue; const d = distM(lat, lng, st.lat, st.lng);
    if (d < bd) { bd = d; best = st; }
  }
  return best ? `${titleCase(best.adresse)}, ${best.cp} ${titleCase(best.ville)}` : null;
}
function geoTag(lat, lng, o = {}) {
  if (lat == null) return `<span class="gtag gt-none"><span class="gt-v">Position indisponible</span></span>`;
  const u = o.by ? Store.user(o.by) : null;
  const who = o.who || u?.nom || '';
  const color = o.color || u?.color || 'var(--cyan)';
  const addr = o.addr || geoAddr(lat, lng);
  const dec = o.dec || 4;
  return `<span class="gtag${o.compact ? ' gt-c' : ''}"><span class="gt-v"><span class="num">${lat.toFixed(dec)} ; ${lng.toFixed(dec)}</span>${addr ? ` <span class="gt-a">(${esc(addr)})</span>` : ''}${o.acc ? ` <span class="gt-acc">±${Math.round(o.acc)} m</span>` : ''}</span><span class="gt-h">${ic('gps')}<span>Géolocalisation</span>${who ? `<span class="gt-dot" style="background:${color};color:${color}"></span><b>${esc(who)}</b>` : ''}</span></span>`;
}
const mapsUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
const routeUrl = (addr) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
function distM(a, b, c, d) { // Haversine
  const R = 6371000, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtDist = (m) => m == null ? '—' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const euro = (n) => (Number(n) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

/* ── Icônes (trait 2 px, dessinées pour GFYM) ────────────────────── */
const ICONS = {
  van: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.3 2.4 4 5.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  helmet: '<path d="M4 15.5a8 8 0 0 1 16 0"/><path d="M10 7.8V11M14 7.8V11"/><path d="M10 7.8a8 8 0 0 1 4 0"/><rect x="2" y="15.5" width="20" height="3.5" rx="1.75"/>',
  pencil: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 7.5-2"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  more: '<circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  nav: '<path d="m3 11 18-8-8 18-2-8z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  folder: '<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  sign: '<path d="M3 17c3 0 4-8 6-8s1 6 3 6 2-3 4-3 2 2 5 2"/><path d="M3 21h18"/>',
  euro: '<path d="M18 6.5A7 7 0 1 0 18 17.5"/><path d="M4 10h9M4 14h9"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h11"/>',
  wifi: '<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
  sync: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  gps: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18"/><circle cx="15" cy="12" r="1" fill="currentColor"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8M14.5 6.5 9 1 5 5l5.5 5.5"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.8-.7-.7-2.8z"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8a7 7 0 0 0 7 7z"/>',
  paint: '<rect x="3" y="3" width="15" height="6" rx="1"/><path d="M18 6h3v5l-9 2v3"/><rect x="10" y="16" width="4" height="6" rx="1"/>',
  brick: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 14.5h18M9 5v5M15 10v4.5M9 14.5V19"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
  road: '<path d="M6 21 9 3M18 21 15 3M12 6v2M12 11v2M12 16v3"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V13M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3 15.5a1.6 1.6 0 0 1 2.5-2L8 16"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/>',
  building: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 10h4a1 1 0 0 1 1 1v10M2 21h20"/><path d="M8 8h3M8 12h3M8 16h3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
  pdf: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/><path d="M9 13v4M9 13h1.5a1.5 1.5 0 0 1 0 3H9M14 13v4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  today: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2" fill="currentColor"/>',
  text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  reopen: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
};
const ic = (n, cls = '') => `<svg class="${cls}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ── Statuts ─────────────────────────────────────────────────────── */
const STATUTS = {
  planifiee: { label: 'Planifiée', short: 'PLANIFIÉE', tl: 'c-plan' },
  en_cours: { label: 'En cours', short: 'EN COURS', tl: 'c-run' },
  realisee: { label: 'Réalisée', short: 'RÉALISÉE', tl: 'c-done' },
  cloturee: { label: 'Clôturée', short: 'CLÔTURÉE', tl: 'c-valid' }
};
const isClosed = (iv) => iv.statut === 'realisee' || iv.statut === 'cloturee';
const badge = (s) => `<span class="badge st-${s}">${STATUTS[s]?.short || s}</span>`;
const FLAG_COLORS = { green: 'flag-green', cyan: 'flag-cyan', amber: 'flag-amber', red: 'flag-red', violet: 'flag-violet' };
const DRAPEAUX = [
  { id: 'chantier_commun', label: 'CHANTIER COMMUN', c: 'green' },
  { id: 'matos_stock', label: 'MATOS EN STOCK', c: 'cyan' },
  { id: 'urgence', label: 'URGENCE', c: 'red' },
  { id: 'cle_gardien', label: 'CLÉ CHEZ GARDIEN', c: 'amber' },
  { id: 'devis', label: 'DEVIS À FAIRE', c: 'violet' }
];
const flagHtml = (id) => { const f = DRAPEAUX.find(x => x.id === id); return f ? `<span class="flag ${FLAG_COLORS[f.c]}">${f.label}</span>` : ''; };
const DOMAINES = [
  { id: 'Sanitaire', ic: 'drop' }, { id: 'Plomberie', ic: 'wrench' }, { id: 'Électricité', ic: 'bolt' },
  { id: 'Menuiserie', ic: 'door' }, { id: 'Serrurerie', ic: 'key' }, { id: 'Chauffage', ic: 'flame' },
  { id: 'Peinture', ic: 'paint' }, { id: 'Maçonnerie', ic: 'brick' }, { id: 'Multiservices', ic: 'tools' }
];
const CATEGORIES = ['Dépannage - Sanitaire', 'Dépannage - Plomberie', 'Dépannage - Électricité', 'Dépannage - Serrurerie', 'Maintenance - Chauffage', 'Travaux - Rénovation salle de bain', 'Travaux - Tous corps d\'état', 'Remise en état logement', 'Multiservices'];
const ACT_TYPES = {
  trajet: { label: 'Trajet', ic: 'road', c: 'var(--plan)', bg: 'var(--plan-soft)' },
  pause: { label: 'Pause', ic: 'pause', c: 'var(--text-2)', bg: 'var(--glass-2)' },
  attente: { label: 'Attente matériel', ic: 'box', c: 'var(--run)', bg: 'var(--run-soft)' },
  commun: { label: 'Chantier commun', ic: 'users', c: 'var(--done)', bg: 'var(--done-soft)' },
  depot: { label: 'Dépôt / fournisseur', ic: 'building', c: 'var(--cyan)', bg: 'var(--cyan-soft)' },
  intervention: { label: 'Intervention', ic: 'wrench', c: 'var(--accent-2)', bg: 'var(--accent-soft)' }
};

/* ── Médias (photos, signatures) : IndexedDB, cache mémoire ──────── */
const Media = {
  db: null, cache: new Map(),
  open() {
    return new Promise((res) => {
      if (!('indexedDB' in window)) return res(null);
      const rq = indexedDB.open('gfym_media', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('m');
      rq.onsuccess = () => { this.db = rq.result; res(this.db); };
      rq.onerror = () => res(null);
    });
  },
  async loadAll() {
    await this.open(); if (!this.db) return;
    await new Promise((res) => {
      const tx = this.db.transaction('m', 'readonly'), st = tx.objectStore('m');
      const rq = st.openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { this.cache.set(c.key, c.value); c.continue(); } else res(); };
      rq.onerror = () => res();
    });
  },
  put(id, data) {
    this.cache.set(id, data);
    if (!this.db) { try { localStorage.setItem('gfym_m_' + id, data); } catch (e) { /* quota */ } return Promise.resolve(); }
    return new Promise((res, rej) => { const tx = this.db.transaction('m', 'readwrite'); tx.objectStore('m').put(data, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  },
  get(id) { return this.cache.get(id) || localStorage.getItem('gfym_m_' + id) || null; },
  del(id) { this.cache.delete(id); if (this.db) this.db.transaction('m', 'readwrite').objectStore('m').delete(id); },
  clear() { this.cache.clear(); if (this.db) this.db.transaction('m', 'readwrite').objectStore('m').clear(); }
};

/* ── Base de données locale (localStorage) ───────────────────────── */
const DB_KEY = 'gfym_terrain_v1';
const Store = {
  data: null,
  load() { try { this.data = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) { this.data = null; } return this.data; },
  save(evt) {
    this.data.updatedAt = new Date().toISOString();
    try { localStorage.setItem(DB_KEY, JSON.stringify(this.data)); }
    catch (e) { UI.toast('err', 'Stockage plein', 'Libérez de l\'espace : synchronisez puis purgez les anciennes fiches.'); }
    Bus.post(evt || { type: 'save' });
  },
  user(id) { return this.data.users.find(u => u.id === id); },
  client(id) { return this.data.clients.find(c => c.id === id); },
  iv(id) { return this.data.interventions.find(i => i.id === id); },
  ouvriers() { return this.data.users.filter(u => u.role === 'ouvrier'); },
  nextNumero() { this.data.seq.is += 1; return 'IS' + this.data.seq.is; },
  log(iv, action, extra = {}) {
    const u = Session.user;
    iv.historique = iv.historique || [];
    iv.historique.push({ t: new Date().toISOString(), by: u ? u.id : 'system', byName: u ? u.nom : 'Système', action, ...extra });
  }
};

/* ── Session ─────────────────────────────────────────────────────── */
const Session = {
  user: null,
  restore() { const id = localStorage.getItem('gfym_session'); if (id && Store.data) this.user = Store.user(id) || null; return this.user; },
  login(u) { this.user = u; localStorage.setItem('gfym_session', u.id); },
  logout() { this.user = null; localStorage.removeItem('gfym_session'); },
  isAdmin() { return this.user?.role === 'admin'; }
};

/* ── Bus temps réel (onglets / fenêtres) : BroadcastChannel + storage ── */
const Bus = {
  ch: ('BroadcastChannel' in window) ? new BroadcastChannel('gfym') : null,
  handlers: [],
  post(evt) { if (this.ch) this.ch.postMessage(evt); },
  on(fn) { this.handlers.push(fn); },
  init() {
    const fire = (evt) => { Store.load(); if (Session.user) Session.user = Store.user(Session.user.id) || Session.user; this.handlers.forEach(h => h(evt)); };
    if (this.ch) this.ch.onmessage = (e) => fire(e.data);
    else window.addEventListener('storage', (e) => { if (e.key === DB_KEY) fire({ type: 'save' }); });
  }
};

/* ── File de synchronisation vers le siège (API / Supabase) ──────── */
const Sync = {
  queue() { return Store.data.outbox || (Store.data.outbox = []); },
  push(kind, payload) {
    this.queue().push({ id: uid('ob'), kind, payload, at: new Date().toISOString(), sent: false });
    Store.save({ type: kind, payload });
    this.flush();
  },
  pending() { return this.queue().filter(o => !o.sent).length; },
  async flush() {
    if (!navigator.onLine) return;
    const q = this.queue().filter(o => !o.sent);
    if (!q.length) return;
    if (!API_CONFIG.baseUrl) {
      // Mode démo : le « siège » lit la même base locale. L'envoi est immédiat.
      q.forEach(o => { o.sent = true; o.sentAt = new Date().toISOString(); o.channel = 'local'; });
      Store.save({ type: 'sync' }); return;
    }
    for (const o of q) {
      try {
        const ep = API_CONFIG.endpoints[o.kind === 'closure' ? 'closures' : o.kind === 'activity' ? 'activities' : o.kind] || API_CONFIG.endpoints.interventions;
        const r = await fetch(API_CONFIG.baseUrl + ep, {
          method: 'POST', headers: { 'Content-Type': 'application/json', ...(API_CONFIG.apiKey ? { apikey: API_CONFIG.apiKey, Authorization: 'Bearer ' + API_CONFIG.apiKey } : {}) },
          body: JSON.stringify(o.payload)
        });
        if (r.ok) { o.sent = true; o.sentAt = new Date().toISOString(); o.channel = 'api'; }
      } catch (e) { break; }
    }
    Store.save({ type: 'sync' });
  },
  /* Reçoit les changements faits sur les autres appareils (Supabase Realtime / API) */
  async pull() {
    if (!API_CONFIG.baseUrl || !navigator.onLine || this.pending()) return;
    try {
      const r = await fetch(API_CONFIG.baseUrl + API_CONFIG.snapshot, { headers: API_CONFIG.apiKey ? { apikey: API_CONFIG.apiKey, Authorization: 'Bearer ' + API_CONFIG.apiKey } : {} });
      if (!r.ok) return; const j = await r.json();
      if (j && j.updatedAt && j.updatedAt > (Store.data.updatedAt || '')) { Store.data = { ...Store.data, ...j, outbox: Store.data.outbox }; Store.save({ type: 'pull' }); }
    } catch (e) { /* hors ligne */ }
  },
  start() { if (API_CONFIG.baseUrl) setInterval(() => this.pull(), API_CONFIG.pollMs || 15000); }
};

/* ── Géolocalisation ─────────────────────────────────────────────── */
const Geo = {
  last: null,
  supported: () => 'geolocation' in navigator,
  async permission() {
    try { if (navigator.permissions) { const p = await navigator.permissions.query({ name: 'geolocation' }); return p.state; } } catch (e) { }
    return 'prompt';
  },
  get(opts = {}) {
    return new Promise((res, rej) => {
      if (!this.supported()) return rej({ code: 0, message: 'Géolocalisation non disponible sur cet appareil' });
      navigator.geolocation.getCurrentPosition(
        (p) => { this.last = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: new Date(p.timestamp).toISOString() }; res(this.last); },
        (e) => rej(e),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0, ...opts }
      );
    });
  },
  errText(e) {
    if (!e) return 'Erreur inconnue';
    if (e.code === 1) return 'Vous avez refusé l\'accès à la position. Autorisez « Position » pour GFYM dans les réglages du navigateur (icône 🔒 à gauche de l\'adresse), puis réessayez.';
    if (e.code === 2) return 'Position introuvable (GPS désactivé ou pas de signal). Activez la localisation du téléphone et sortez à découvert si possible.';
    if (e.code === 3) return 'Le GPS met trop de temps à répondre. Réessayez dans quelques secondes.';
    return e.message || 'Géolocalisation indisponible.';
  },
  async reverse(lat, lng) {
    if (!navigator.onLine) return null;
    try {
      const ctrl = new AbortController(); setTimeout(() => ctrl.abort(), 5000);
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}&accept-language=fr`, { signal: ctrl.signal });
      if (!r.ok) return null; const j = await r.json();
      const a = j.address || {};
      return [[a.house_number, a.road].filter(Boolean).join(' '), [a.postcode, a.city || a.town || a.village].filter(Boolean).join(' ')].filter(Boolean).join(', ') || j.display_name || null;
    } catch (e) { return null; }
  }
};

/* ── Images : compression avant stockage ─────────────────────────── */
function compressImage(file, max = 1280, q = .72) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q));
      };
      img.onerror = rej; img.src = fr.result;
    };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}
