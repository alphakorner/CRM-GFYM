/* GFYM Terrain — pont entre l'app (JS natif) et les effets React :
   metal-fx (MetalFx, MetalText, MetalBadge), border-beam, thinking-orbs.
   Marquer un élément suffit : data-metal, data-metal-text, data-metal-badge, data-beam, data-orb. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { MetalFx, MetalText, MetalBadge, isMetalFxSupported } from 'metal-fx';
import { BorderBeam } from 'border-beam';
import { ThinkingOrb } from 'thinking-orbs';

const LIMITS = { metal: 14, text: 8, badge: 8, beam: 6, orb: 4 };
const live = new Map();
const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let glOk = null;
const gl = () => (glOk ??= (() => { try { return isMetalFxSupported(); } catch (e) { return false; } })());

/* Copie figée de l'élément : l'app utilise la délégation d'événements (data-act),
   donc un clone garde tout le comportement, et React reste seul maître de son DOM. */
function Clone({ html, block }) {
  return <span className={'fx-clone' + (block ? ' fx-block' : '')} dangerouslySetInnerHTML={{ __html: html }} />;
}

function count(kind) { let n = 0; live.forEach(v => { if (v.kind === kind) n++; }); return n; }

function mount(el, kind) {
  if (count(kind) >= LIMITS[kind]) return;
  const host = document.createElement('span');
  host.className = 'fx-host fx-' + kind + (el.hasAttribute('data-fx-block') ? ' fx-block' : '');
  el.dataset.fxOn = '1';
  el.parentNode.insertBefore(host, el);
  const html = el.outerHTML;
  const root = createRoot(host);
  const t = theme(), d = el.dataset, block = el.hasAttribute('data-fx-block');
  const wrapStyle = block ? { display: 'flex', width: '100%' } : undefined;
  let node;
  if (kind === 'metal') {
    node = <MetalFx preset={d.metal || 'chromatic'} theme={t} strength={+(d.strength || 1)} variant={d.variant || 'button'} paused={reduced()} style={wrapStyle}><Clone html={html} block={block} /></MetalFx>;
  } else if (kind === 'text') {
    const cs = getComputedStyle(el); const font = `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight === 'normal' ? '1.2' : cs.lineHeight} ${cs.fontFamily}`;
    el.style.setProperty('display', 'none', 'important');
    node = <MetalText font={font} color={d.metalText || cs.color} theme={t} strength={+(d.strength || 1)}>{el.textContent.trim()}</MetalText>;
  } else if (kind === 'badge') {
    el.style.setProperty('display', 'none', 'important');
    node = <MetalBadge theme={t} scale={+(d.scale || 1)}>{el.textContent.trim()}</MetalBadge>;
  } else if (kind === 'beam') {
    node = <BorderBeam size={['sm','md','line','pulse-outside','pulse-inner'].includes(d.beam) ? d.beam : 'md'} colorVariant={d.beamColor || 'colorful'} theme={t} duration={+(d.duration || 6)} strength={+(d.strength || 1)} style={{ display: 'block', width: '100%', height: '100%' }}><Clone html={html} block={block} /></BorderBeam>;
  } else if (kind === 'orb') {
    el.style.setProperty('display', 'none', 'important');
    node = <ThinkingOrb state={d.orb || 'breathing'} size={+(d.size || 32)} theme={t} paused={reduced()} />;
  }
  try { flushSync(() => root.render(node)); } catch (e) { try { root.unmount(); } catch (_) {} host.remove(); el.style.removeProperty('display'); return; }
  if (kind === 'metal' || kind === 'beam') el.remove(); /* le clone remplace l'original */
  live.set(el, { root, host, kind });
}

function sweep() {
  live.forEach((v, el) => { if (!v.host.isConnected) { live.delete(el); setTimeout(() => { try { v.root.unmount(); } catch (_) {} }, 0); } });
}

/* Les cadres (beam) d'abord : leur contenu est cloné, on n'imbrique jamais deux effets */
const SEL = [['[data-beam]', 'beam'], ['[data-metal]', 'metal'], ['[data-metal-text]', 'text'], ['[data-metal-badge]', 'badge'], ['[data-orb]', 'orb']];
function scan() {
  sweep();
  const needsGl = (k) => k === 'metal' || k === 'text' || k === 'badge';
  SEL.forEach(([s, k]) => document.querySelectorAll(s + ':not([data-fx-on])').forEach(el => {
    if (!el.isConnected || el.closest('[hidden]') || el.closest('.fx-host')) return;
    if (needsGl(k) && !gl()) { el.dataset.fxOn = 'off'; return; }
    mount(el, k);
  }));
}

let queued = false;
const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; scan(); }); };

window.FX = {
  init() {
    new MutationObserver((muts) => { if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !(n.classList?.contains('fx-host'))) || m.removedNodes.length)) schedule(); })
      .observe(document.body, { childList: true, subtree: true });
    schedule();
  },
  /* Change de thème : on démonte tout et on remonte avec le bon rendu */
  /* Change de thème : appeler après App.render — on démonte les anciens rendus, puis on rescanne */
  retheme() { live.forEach(v => { try { v.root.unmount(); } catch (_) {} v.host.remove(); }); live.clear(); schedule(); },
  stats() { const o = {}; live.forEach(v => { o[v.kind] = (o[v.kind] || 0) + 1; }); return o; }
};
