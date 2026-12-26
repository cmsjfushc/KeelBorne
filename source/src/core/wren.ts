import { profile } from './save';
/** WREN, the onboard assistant: a prioritized line queue with captions and speech. */
class Wren {
  line = ''; who = 'WREN'; shown = 0; dur = 0; private q: { t: string; p: number; who: string }[] = []; private cool: Record<string, number> = {}; now = 0;
  say(t: string, p = 1, who = 'WREN') { if (p >= 3) this.q = this.q.filter((x) => x.p >= 3); if (this.q.length < 6 || p >= 2) this.q.push({ t, p, who }); }
  /** Says a line at most once per `every` seconds for a given topic. */
  tip(key: string, t: string, every = 25, p = 1) { if ((this.cool[key] ?? -999) + every > this.now) return; this.cool[key] = this.now; this.say(t, p); }
  clear() { this.q = []; this.line = ''; this.dur = 0; try { speechSynthesis.cancel(); } catch { /* no speech */ } }
  update(dt: number) {
    this.now += dt; if (this.line) { this.shown += dt; if (this.shown > this.dur) this.line = ''; } if (this.line || !this.q.length) return; const n = this.q.shift()!; this.line = n.t; this.who = n.who; this.shown = 0; this.dur = 1.6 + n.t.length * 0.052; if (profile.settings.voice) this.speak(n.t, n.who);
  }
  private speak(t: string, who: string) { try { const s = window.speechSynthesis; if (!s) return; const u = new SpeechSynthesisUtterance(t), v = s.getVoices().filter((x) => x.lang.startsWith('en')); const pickV = v.find((x) => /(Sonia|Libby|Serena|Kate|UK English Female)/i.test(x.name)) ?? v.find((x) => x.lang === 'en-GB') ?? v[0]; if (pickV) u.voice = pickV; u.rate = who === 'WREN' ? 1.12 : 1; u.pitch = who === 'WREN' ? 1.15 : who === 'IMANI' ? 0.95 : 0.6; u.volume = profile.settings.master; s.speak(u); } catch { /* captions still show */ } }
}
export const wren = new Wren();
