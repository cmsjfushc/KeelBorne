import { useState, type ReactNode } from 'react'; import type { Cost } from '../data/frames'; import { canPay } from '../core/save'; import { game } from '../engine/game'; import { audio } from '../engine/audio'; import { G } from '../engine/ctx'; import { setUI, type Screen } from '../core/bus'; import { useProfile, useUI } from './hooks';
export const Btn = ({ children, onClick, kind = '', disabled, title, first }: { children: ReactNode; onClick: () => void; kind?: string; disabled?: boolean; title?: string; first?: boolean }) => <button className={'btn ' + kind} disabled={disabled} title={title} data-first={first || undefined} onClick={() => { audio.start(); audio.play('select'); onClick(); }}>{children}</button>;
const I = { alloy: 'M2 11 6 4h6l4 7-4 5H6z', data: 'M3 3h5v5H3zM10 3h5v5h-5zM3 10h5v5H3zM11 11h3v3h-3z', cores: 'M9 1l3 6 0 4-3 6-3-6V7z' };
export const Icon = ({ k }: { k: keyof typeof I }) => <svg className={'ic ' + k} viewBox="0 0 18 18" aria-label={k}><path d={I[k]} /></svg>;
export const Price = ({ c }: { c: Cost }) => <span className={'price' + (canPay(c) ? '' : ' short')}>{(['alloy', 'data', 'cores'] as const).filter((k) => c[k]).map((k) => <span key={k}><Icon k={k} />{c[k].toLocaleString()}</span>)}{!c.alloy && !c.data && !c.cores && 'Free'}</span>;
/** What a job pays: the same marks as a price, without the "can you afford it" color. */
export const Pay = ({ c }: { c: Cost }) => <span className="price pay">{(['alloy', 'data', 'cores'] as const).filter((k) => c[k]).map((k) => <span key={k}><Icon k={k} />{c[k].toLocaleString()}</span>)}</span>;
export function Wallet() { const p = useProfile(); return <div className="wallet">{(['alloy', 'data', 'cores'] as const).map((k) => <span key={k} title={k}><Icon k={k} />{p.res[k].toLocaleString()}</span>)}</div>; }
/** The title, painted like a hull: bone above the waterline, hi-vis below it. */
export const Logo = () => <h1 className="logo" aria-label="KEELBORNE"><span aria-hidden="true">KEELBORNE</span><span aria-hidden="true">KEELBORNE</span></h1>;
const HUB: [Screen, string][] = [['missions', 'Missions'], ['garage', 'Workshop'], ['research', 'Research'], ['settings', 'Settings']];
/** Shared top bar: moves between the main screens without going back to the menu. */
export function Hub({ at, children }: { at: Screen; children?: ReactNode }) {
  const u = useUI(); return <header className="head">{u.back === 'pause' ? <h1>{HUB.find(([s]) => s === at)![1]}</h1> : <nav className="hub">{HUB.map(([s, n]) => <button key={s} className={s === at ? 'on' : ''} aria-current={s === at ? 'page' : undefined} onClick={() => { audio.play('select'); if (s === 'garage') G.missions.range = false; setUI({ screen: s }); }}>{n}</button>)}</nav>}{children}<Wallet /></header>;
}
/** Bottom bar with the way back and what the keys do here. */
export const Foot = ({ children, hints = [] }: { children?: ReactNode; hints?: [string, string][] }) => <footer className="foot"><button className="btn back" onClick={() => game.escape()}><kbd aria-hidden="true">Esc</kbd>Back</button>{hints.map(([k, t]) => <span key={t} className="hint"><kbd>{k}</kbd>{t}</span>)}<span className="footer-r">{children}</span></footer>;
const ART = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });
/** A mission's key art, photographed in the game. The last picture stays underneath while the next one fades in. */
export function Shot({ id, dim }: { id: string; dim?: boolean }) { const [two, set] = useState([id, id]); if (two[1] !== id) set([two[1], id]); return <div className={'shot' + (dim ? ' dim' : '')} aria-hidden="true"><img src={ART[`./art/${two[0]}.webp`]} alt="" /><img key={id} className="new" src={ART[`./art/${id}.webp`]} alt="" /></div>; }
