import { ui } from '../core/bus'; import { audio } from '../engine/audio';
/** Menus from the keyboard: arrows move to the nearest control, [ and ] change tabs. Enter and Space press it, as in any page. */
const LIVE = new Set(['play', 'deploy', 'assembly', 'loading']);
const all = () => [...document.querySelectorAll<HTMLElement>('.screen button:not(:disabled),.screen input,.screen a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
const DIR: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
function move(dx: number, dy: number) {
  const list = all(), at = document.activeElement as HTMLElement | null; if (!at || !list.includes(at)) { (document.querySelector<HTMLElement>('.screen [data-first]') ?? list[0])?.focus(); return; }
  const a = at.getBoundingClientRect(); let best: HTMLElement | null = null, score = 1e9; for (const e of list) { if (e === at) continue; const b = e.getBoundingClientRect(); const gap = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom; if (gap < -6) continue; /* how far the two miss each other sideways */ const off = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), cen = dx ? Math.abs(b.top + b.height / 2 - a.top - a.height / 2) : Math.abs(b.left - a.left); const s = Math.max(0, gap) + off * 4 + cen * 0.25; if (s < score) { score = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
export function startNav() {
  addEventListener('keydown', (e) => {
    if (LIVE.has(ui.screen) || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLInputElement, typing = t.tagName === 'INPUT' && t.type === 'text', d = DIR[e.code];
    if (d && !typing) { if (t.tagName === 'INPUT' && t.type === 'range' && d[0]) return; e.preventDefault(); document.body.classList.add('kb'); move(...d); }
    if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && !typing) { const b = [...document.querySelectorAll<HTMLElement>('.tabs button')], i = b.findIndex((x) => x.classList.contains('on')); if (b.length) b[(i + (e.code === 'BracketRight' ? 1 : b.length - 1)) % b.length].click(); }
  });
  addEventListener('pointermove', () => document.body.classList.remove('kb'), { passive: true });
  let last: Element | null = null; const tick = (e: Event) => { const b = (e.target as Element).closest?.('.screen button:not(:disabled)') ?? null; if (b && b !== last && !LIVE.has(ui.screen)) audio.play('tick'); last = b; }; addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') tick(e); }); addEventListener('focusin', tick);
}
