import { useSyncExternalStore } from 'react'; import { onUI, ui, uiRev } from '../core/bus'; import { onProfile, profile, revision } from '../core/save';
export function useUI() { useSyncExternalStore(onUI, uiRev); return ui; }
export function useProfile() { useSyncExternalStore(onProfile, () => revision); return profile; }
