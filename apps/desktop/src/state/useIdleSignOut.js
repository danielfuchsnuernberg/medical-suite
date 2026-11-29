import { useEffect, useRef, useState } from "react";

// Q56 = A (gate 3, sessions expire): on the real side the person is signed out after 15 minutes without a click or a key
// press; from 14 minutes a notice says so, and any click or key keeps them signed in. A Mac that slept or a window left in the
// background signs out on its first look, never on a click that comes too late.
// B281: idle time only ever grows. Between two looks it grows by the larger of the time the program's own steady clock
// (performance.now, which a changed clock never moves) and the wall clock moved forward: a wall clock jump forward (a Mac
// waking from sleep, where the steady clock stood still) signs out at once; a jump back (set back by hand, or corrected) never
// gives extra time.
// Program tests only: window.md.testIdle gives the times in milliseconds.
const MIN = 60000;
const steady = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());
export default function useIdleSignOut(active, onTimeout) {
  const t = (window.md && window.md.testIdle) || { total: 15 * MIN, notice: 14 * MIN };
  const [warn, setWarn] = useState(false);
  const cb = useRef(onTimeout); cb.current = onTimeout;
  useEffect(() => {
    if (!active) { setWarn(false); return undefined; }
    let idle = 0, wall = Date.now(), mono = steady();
    const advance = () => {
      const w = Date.now(), m = steady();
      idle += Math.max(0, m - mono, w - wall);
      wall = w; mono = m;
      return idle;
    };
    let done = false;
    const out = () => { if (done) return; done = true; setWarn(false); cb.current(); };
    const touch = () => { if (advance() >= t.total) { out(); return; } idle = 0; setWarn(false); };
    const look = () => { if (advance() >= t.total) out(); else setWarn(idle >= t.notice); };
    const events = ["keydown", "pointerdown"];   // Q56 = A: a click or a key press (not scrolling)
    for (const e of events) window.addEventListener(e, touch, true);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    const id = setInterval(look, Math.min(1000, Math.max(100, Math.round(t.total / 50))));
    return () => { clearInterval(id); for (const e of events) window.removeEventListener(e, touch, true); document.removeEventListener("visibilitychange", look); window.removeEventListener("focus", look); };
  }, [active, t.total, t.notice]);
  return warn;
}
