import { FAM, FAMS, SLOTS, SLOT_STATS, type AbilityId, type Cost, type FamId, type Finish, type Slot } from '../data/frames';
import { WEAPON, type WeaponId, type WSlot, type Weapon, WSLOTS } from '../data/weapons';
import type { ModuleId } from '../data/research';
/** Choices for the pilot, as indexes into the lists in armor/human.ts. */
export interface Look { face: number; skin: number; hair: number; tint: number; cloth: number }
export const LOOK: Look = { face: 0, skin: 2, hair: 2, tint: 1, cloth: 0 };
export interface SlotCfg { fam: FamId; main: string; accent: string; finish: Finish }
export interface Loadout { name: string; frame: FamId; slots: Record<Slot, SlotCfg>; glow: string; weapons: Record<WSlot, WeaponId | null>; ability: AbilityId; modules: ModuleId[] }
export interface Settings { quality: 'low' | 'medium' | 'high' | 'ultra'; autoRes: boolean; motionBlur: boolean; bloom: boolean; /** Creases, contact shadows and sun haze. High and Ultra only. */ shading: boolean; /** Clouds with volume, on Medium and up. */ clouds: boolean; /** City traced in shiny surfaces, on Medium and up. */ reflections: boolean; /** Film-style color. */ film: boolean; shake: number; fov: number; sens: number; invertY: boolean; master: number; music: number; sfx: number; voice: boolean; touch: 'auto' | 'on' | 'off'; dayCycle: boolean; weather: 'auto' | 'clear' | 'rain' | 'overcast'; difficulty: 'easy' | 'normal' | 'hard'; showFps: boolean; slowmo: boolean }
export type Action = 'fwd' | 'back' | 'left' | 'right' | 'up' | 'down' | 'boost' | 'dodge' | 'secondary' | 'interact' | 'ability' | 'lock' | 'cinematic' | 'map' | 'flare' | 'hover' | 'focus' | 'slam' | 'blast' | 'scan' | 'melee';
export const ACTIONS: Record<Action, string> = { fwd: 'Fly forward', back: 'Fly back', left: 'Strafe left', right: 'Strafe right', up: 'Ascend / take off (tap to jump)', down: 'Descend / land', boost: 'Boost', dodge: 'Dash (any direction)', secondary: 'Secondary weapon', interact: 'Interact', ability: 'Special ability', lock: 'Cycle target lock', cinematic: 'Cinematic camera', map: 'City map', flare: 'Countermeasures', hover: 'Hover hold', focus: 'Target focus', slam: 'Ground slam', blast: 'Charged palm blast', scan: 'Scan pulse', melee: 'Melee (aim for a heavy punch)' };
export const DEFAULT_KEYS: Record<Action, string> = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', up: 'Space', down: 'ControlLeft', boost: 'ShiftLeft', dodge: 'KeyQ', secondary: 'KeyE', interact: 'KeyF', ability: 'KeyR', lock: 'KeyT', cinematic: 'KeyC', map: 'KeyM', flare: 'KeyX', hover: 'KeyH', focus: 'KeyV', slam: 'KeyG', blast: 'KeyB', scan: 'KeyZ', melee: 'Tab' };
/** Adds keys for actions newer than the save without stealing a key the player already uses. */
function mergeKeys(old: Partial<Record<Action, string>> = {}) {
  const out = { ...old } as Record<Action, string>, used = new Set(Object.values(old));
  for (const a of Object.keys(DEFAULT_KEYS) as Action[]) { if (out[a]) continue; const free = [DEFAULT_KEYS[a], 'KeyJ', 'KeyK', 'KeyL', 'KeyN', 'KeyU', 'KeyY', 'KeyP', 'KeyO', 'KeyI'].find((c) => !used.has(c)) ?? DEFAULT_KEYS[a]; out[a] = free; used.add(free); }
  return out;
}
export interface Stats { kills: number; topSpeed: number; distance: number; bridges: number; maxCombo: number; caches: number; bosses: number; rams: number; landings: number; calls: number; waves: number; /** Most waves cleared in one long night. */ night?: number; felled?: number }
export interface Profile {
  v: 1; started: boolean; res: Cost; missions: Record<string, number>; frames: FamId[]; parts: Partial<Record<Slot, FamId[]>>; weapons: WeaponId[]; weaponLv: Partial<Record<WeaponId, number>>;
  research: Record<string, number>; finishes: Finish[]; modules: ModuleId[]; loadouts: Loadout[]; active: number; caches: number[]; sites: string[]; races: Record<string, number>; challenges: string[]; stats: Stats; settings: Settings; keys: Record<Action, string>; /** Who is in the suit. */ pilot: Look;
}
export function factoryLoadout(id: FamId): Loadout {
  const f = FAM[id];
  const slots = {} as Record<Slot, SlotCfg>;
  for (const s of SLOTS) slots[s] = { fam: id, main: f.colors[0], accent: f.colors[1], finish: f.finish };
  return { name: f.name, frame: id, slots, glow: f.glow, weapons: { handL: 'pulse', handR: 'pulse', forearms: 'wrist', shoulders: null, back: null, chest: null, legs: null }, ability: f.ability, modules: [] };
}
/** Phones and tablets: a finger is the main pointer. */ export const handheld = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse) and (hover:none)').matches;
const weak = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
export const defaultSettings = (): Settings => ({ quality: handheld ? (weak ? 'low' : 'medium') : 'high', autoRes: true, motionBlur: !handheld, bloom: true, shading: !handheld, clouds: !handheld, reflections: !handheld, film: true, shake: 0.8, fov: 65, sens: 1, invertY: false, master: 0.8, music: 0.5, sfx: 0.9, voice: true, touch: 'auto', dayCycle: true, weather: 'auto', difficulty: 'normal', showFps: false, slowmo: true });
export const newProfile = (settings?: Settings, keys?: Record<Action, string>): Profile => ({
  v: 1, started: false, res: { alloy: 300, data: 80, cores: 0 }, missions: {}, frames: ['fledgling'], parts: {}, weapons: ['pulse', 'wrist'], weaponLv: {}, research: {}, finishes: ['gloss', 'matte', 'worn'], modules: [],
  loadouts: [factoryLoadout('fledgling')], active: 0, caches: [], sites: [], races: {}, challenges: [], stats: { kills: 0, topSpeed: 0, distance: 0, bridges: 0, maxCombo: 0, caches: 0, bosses: 0, rams: 0, landings: 0, calls: 0, waves: 0 },
  settings: settings ?? defaultSettings(), keys: keys ?? { ...DEFAULT_KEYS }, pilot: { ...LOOK },
});
const KEY = 'keelborne.save.v1';
function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw), d = newProfile(); return { ...d, ...p, settings: { ...d.settings, ...p.settings }, keys: mergeKeys(p.keys), stats: { ...d.stats, ...p.stats }, pilot: { ...d.pilot, ...p.pilot } }; }
  } catch { /* storage may be unavailable or corrupt: start fresh */ }
  return newProfile();
}
export let profile: Profile = load();
const subs = new Set<() => void>();
export const onProfile = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
export let storageOk = true;
export let revision = 0;
export function commit(fn?: (p: Profile) => void) {
  fn?.(profile); revision++;
  try { localStorage.setItem(KEY, JSON.stringify(profile)); storageOk = true; } catch { storageOk = false; }
  subs.forEach((f) => f());
}
export function resetProfile() { profile = newProfile(profile.settings, profile.keys); commit(); }
export const loadout = () => profile.loadouts[profile.active] ?? profile.loadouts[0];
export const canPay = (c: Cost) => profile.res.alloy >= c.alloy && profile.res.data >= c.data && profile.res.cores >= c.cores;
export function pay(c: Cost) { if (!canPay(c)) return false; profile.res.alloy -= c.alloy; profile.res.data -= c.data; profile.res.cores -= c.cores; return true; }
export const lvl = (id: string) => profile.research[id] ?? 0;
export const ownsPart = (s: Slot, f: FamId) => profile.frames.includes(f) || !!profile.parts[s]?.includes(f);
/** Parts of a frame can be fabricated once its unlocking mission is done. */
export const frameAvailable = (f: FamId) => !FAM[f].mission || !!profile.missions[FAM[f].mission!];
export const weaponAvailable = (w: Weapon) => (!w.research || lvl(w.research[0]) >= w.research[1]) && (!w.mission || !!profile.missions[w.mission]);

export interface SuitStats { armor: number; hull: number; shield: number; energy: number; regen: number; topSpeed: number; accel: number; handling: number; brake: number; mass: number; damage: number; rate: number; resist: number; repair: number; lockRange: number; boostCost: number }
export function suitStats(l: Loadout): SuitStats {
  const sum = { armor: 0, mass: 0, speed: 0, accel: 0, energy: 0, handling: 0 };
  type K = keyof typeof sum;
  for (const s of SLOTS) { const f = FAM[l.slots[s].fam], w = SLOT_STATS[s]; for (const k of Object.keys(sum) as K[]) sum[k] += (w[k] * f[k]) / 100; }
  const fr = FAM[l.frame], mix = (k: K) => sum[k] * 0.7 + fr[k] * 0.3;
  const m = (id: ModuleId) => (l.modules.includes(id) ? 1 : 0);
  let mass = mix('mass') * (1 + 0.1 * m('plating'));
  for (const s of WSLOTS) { const w = l.weapons[s]; if (w) mass += (WEAPON[w].mass - 1) * 0.02; }
  const drag = Math.pow(mass, -0.22), inert = Math.pow(mass, -0.75);
  return {
    armor: Math.round(120 * mix('armor') * (1 + 0.1 * lvl('a_plate') + 0.2 * m('plating'))), hull: 100, shield: 60 * lvl('a_shield') + 80 * m('capacitor'),
    energy: Math.round(100 * mix('energy') * (1 + 0.1 * lvl('a_core'))), regen: 11 * (0.6 + 0.4 * mix('energy')),
    topSpeed: 150 * mix('speed') * drag * (1 + 0.09 * lvl('f_speed') + 0.08 * m('tuner')), accel: 62 * mix('accel') * inert * (1 + 0.12 * lvl('f_accel') + 0.1 * m('tuner')),
    handling: mix('handling') * Math.pow(mass, -0.35) * (1 + 0.12 * lvl('f_turn')), brake: 1 + 0.15 * lvl('f_hover'), mass,
    damage: (1 + 0.08 * lvl('w_damage')) * (1 + 0.05 * m('targeter')), rate: 1 + 0.07 * lvl('w_rate'), resist: 0.06 * lvl('a_resist'), repair: 5 * lvl('a_repair') * (1 + m('mender')) + 2 * m('mender'),
    lockRange: 420 * (1 + 0.2 * lvl('w_target') + 0.25 * m('targeter')), boostCost: 5.5 * (1 - 0.15 * lvl('f_eff')),
  };
}
export const maxFrameCount = FAMS.length;
