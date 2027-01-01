/** Tiny typed UI state store shared by the engine and React. */
export type Screen = 'loading' | 'menu' | 'garage' | 'weapons' | 'research' | 'missions' | 'settings' | 'play' | 'pause' | 'map' | 'briefing' | 'result' | 'assembly' | 'deploy' | 'dead' | 'draft';
export interface Result { title: string; ok: boolean; lines: string[]; rewards: string[]; unlocks: string[]; time: number; missionId?: string }
export interface UI { screen: Screen; back: Screen; progress: number; loadText: string; result: Result | null; briefing: string | null; toast: { id: number; text: string } | null; assembling: string | null; inWorld: boolean }
export const ui: UI = { screen: 'loading', back: 'menu', progress: 0, loadText: 'Waking the keel core', result: null, briefing: null, toast: null, assembling: null, inWorld: false };
const subs = new Set<() => void>(); let rev = 0;
export const uiRev = () => rev;
export const onUI = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
export function setUI(p: Partial<UI>) { Object.assign(ui, p); rev++; subs.forEach((f) => f()); }
let tid = 0;
export function toast(text: string) { const id = ++tid; setUI({ toast: { id, text } }); setTimeout(() => { if (ui.toast?.id === id) setUI({ toast: null }); }, 3800); }
