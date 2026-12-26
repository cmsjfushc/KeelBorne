import { Triangle } from 'three';
import '@fontsource/big-shoulders-display/latin-700.css'; import '@fontsource/big-shoulders-display/latin-900.css'; import '@fontsource/archivo/latin-400.css'; import '@fontsource/archivo/latin-600.css'; import { startNav } from './ui/nav';
import { createRoot } from 'react-dom/client'; import './ui/style.css'; import { App } from './ui/app'; import { NoPhone } from './ui/nophone'; import { game } from './engine/game'; import { G } from './engine/ctx'; import * as save from './core/save'; import * as bus from './core/bus'; import { input } from './core/input'; import { suitup } from './armor/suitup'; import { audio } from './engine/audio';
/** Built for a mouse and keyboard. Phones get a note and never load the city. */
const phone = matchMedia('(pointer:coarse) and (hover:none)').matches && Math.min(screen.width, screen.height) < 600;
import { scan } from './engine/scan';
createRoot(document.getElementById('root')!).render(phone ? <NoPhone /> : <App />); (window as unknown as { __kb: unknown }).__kb = { game, G, save, bus, input, suitup, audio, scan, Triangle };

startNav();
/* the flight display draws on a canvas, which does not wait for fonts */
for (const f of ["700 20px 'Big Shoulders Display'", "900 20px 'Big Shoulders Display'", '600 20px Archivo']) void document.fonts.load(f);
