import { profile } from './save';
import { audio } from '../engine/audio';
/** Other ways of saying the lines you hear most, so they do not wear out. */
export const ALTS: Record<string, string[]> = {
  'Energy reserves low. Ease off and let the core breathe.': ['We’re running dry. Coast for a second.', 'Core is gasping. Give it a moment.'],
  'Shield is down.': ['There goes the shield.', 'No more shield. Careful.'],
  'Armor at half. The paint was optimistic anyway.': ['Half the armor is gone. I liked that half.'],
  'Armor critical. Break contact or land at a repair pad.': ['We can’t take much more of that. Break off!'],
  'Hull integrity failing, Imani.': ['Imani, the hull is going. Get out of there!'],
  'Missile inbound. Roll, or drop countermeasures.': ['Missile! Break, now!', 'Something’s chasing us. Lose it.'],
  'On the pad. Patching you up.': ['Welcome back. Hold still, I’m welding.'],
  'Mission complete.': ['That is that. Nicely done.', 'All done. Come home.'],
  'Ten seconds.': ['Ten seconds, move!'],
  'Wing drones away.': ['Wing drones are out. Play nice.'],
};
interface Line { t: string; p: number; who: string }
/** WREN, the onboard assistant: a prioritized line queue with captions and recorded speech. */
class Wren {
  line = ''; who = 'WREN'; shown = 0; dur = 0; now = 0; /** Spoken lines with no recording, for the tests. */ missing = new Set<string>();
  private q: Line[] = []; private cool: Record<string, number> = {}; private p = 0; private gap = 0; private clips: Record<string, string> | null = null; private pick: Record<string, number> = {}; private turn = 0;
  constructor() { void import('../data/voice.json').then((m) => { this.clips = m.default as Record<string, string>; }); }
  say(t: string, p = 1, who = 'WREN') {
    const a = ALTS[t]; if (a) { const n = this.pick[t] ?? 0; this.pick[t] = n + 1; if (n % (a.length + 1)) t = a[(n % (a.length + 1)) - 1]; }
    if (p >= 3) { this.q = this.q.filter((x) => x.p >= 3); if (this.line && this.p < 2) { /* urgent news does not wait for small talk */ this.line = ''; this.gap = 0; this.turn++; audio.hush(); } } if (this.q.length < 6 || p >= 2) this.q.push({ t, p, who });
  }
  /** Says a line at most once per `every` seconds for a given topic. */
  tip(key: string, t: string, every = 25, p = 1) { if ((this.cool[key] ?? -999) + every > this.now) return; this.cool[key] = this.now; this.say(t, p); }
  clear() { this.q = []; this.line = ''; this.dur = 0; this.gap = 0; this.turn++; audio.hush(); }
  update(dt: number) {
    this.now += dt; if (this.line) { this.shown += dt; if (this.shown > this.dur) { this.line = ''; this.gap = 0.18; } } else this.gap -= dt; if (this.line || this.gap > 0 || !this.q.length) return;
    const n = this.q.shift()!; this.line = n.t; this.who = n.who; this.p = n.p; this.shown = 0; this.dur = 1.6 + n.t.length * 0.052; const id = ++this.turn; if (!this.clips) return; const clip = this.clips[`${n.who}|${n.t}`]; if (!clip) { this.missing.add(`${n.who}|${n.t}`); return; }
    // the caption stays for exactly as long as the voice does
    if (profile.settings.voice) void audio.speak(clip, () => id === this.turn).then((d) => { if (d && id === this.turn) this.dur = this.shown + d + 0.35; });
  }
}
export const wren = new Wren();
