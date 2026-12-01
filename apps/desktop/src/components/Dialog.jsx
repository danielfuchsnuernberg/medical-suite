import { useEffect, useRef, useState } from "react";

// A box over the screen for one task (move, edit, add, confirm). Escape or Cancel closes it; nothing is saved until the main button.
// B143: the box holds the keyboard. Tab and Shift+Tab go round inside it, a key can't act on the screen behind it, and on
// closing the cursor goes back to where it was before the box opened.
// B264: once something was typed or picked in the box, a click beside it or Escape asks “Throw away what you typed?” first
// (Keep typing is the default); Cancel and the box's own buttons close it as before.
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const open = [];                                   // the boxes open now; the last one holds the keyboard

export default function Dialog({ title, children, onClose, footer, testid = "dialog" }) {
  const box = useRef(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const askingRef = useRef(false); askingRef.current = asking;
  const keepRef = useRef(null);
  const leave = () => { if (askingRef.current) { setAsking(false); return; } if (typed.current) setAsking(true); else closeRef.current(); };
  const leaveRef = useRef(leave); leaveRef.current = leave;
  useEffect(() => { if (asking && keepRef.current) keepRef.current.focus(); }, [asking]);
  useEffect(() => {
    const me = box.current;
    const back = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    open.push(me);
    const top = () => open[open.length - 1] === me;
    const items = () => [...me.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length > 0);
    const first = me.querySelector("input:not([disabled]), select:not([disabled]), button.primary") || items()[0] || me;
    first.focus();
    // B372 (final round 3): a field that opens with a value (an amount of 1) has it selected, so typing replaces it ("3", not "13")
    if (first instanceof HTMLInputElement && first.value && typeof first.select === "function" && /^(text|number|search|tel|)$/.test(first.type)) first.select();
    const inList =(t) => t instanceof Element && t.closest("#md-selpop");      // the program's own drop-down list belongs to the box
    const onKey = (e) => {
      if (!top()) return;
      if (e.key === "Escape") { e.stopPropagation(); leaveRef.current(); return; }
      const t = e.target;
      if (!(t instanceof Node && me.contains(t)) && !inList(t)) {            // a key aimed at the screen behind: never acts
        e.preventDefault(); e.stopPropagation();
        me.focus();                                                           // B236: onto the box itself, where no key acts
        return;
      }
      if (e.key === "Tab") {
        const els = items(); if (!els.length) { e.preventDefault(); return; }
        const i = els.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); els[els.length - 1].focus(); }
        else if (!e.shiftKey && (i === -1 || i === els.length - 1)) { e.preventDefault(); els[0].focus(); }
      }
    };
    // B236: the cursor that leaves the box comes back onto the box itself, never onto a field or button in it: a key meant
    // for the screen behind (Enter, Space) must not then act inside the box (it did, whenever the window had the focus)
    const onFocus = (e) => { if (top() && e.target instanceof Node && !me.contains(e.target) && !inList(e.target)) me.focus(); };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus, true);
      const i = open.indexOf(me); if (i >= 0) open.splice(i, 1);
      // back to where the cursor was; if that is gone, to the screen itself (never nowhere)
      setTimeout(() => {
        if (open.length) return;
        if (back && back.isConnected && !back.disabled) back.focus();
        else document.getElementById("content")?.focus();
      }, 0);
    };
  }, []);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) leave(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} data-testid={testid} ref={box} tabIndex={-1}
        onKeyDown={(e) => {
          // B318: Enter in a password or PIN box presses the box's main button (as Enter saves in the amount boxes); while that
          // button waits (a field still empty, B311) Enter does nothing
          if (e.key !== "Enter" || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing || asking) return;
          if (!(e.target instanceof HTMLInputElement) || e.target.type !== "password") return;
          const main = [...(box.current?.querySelectorAll(".dialog-foot button") ?? [])].reverse().find(b => b.matches(".primary, .ok-fill, .danger-fill"));
          if (!main) return;
          e.preventDefault();
          if (!main.disabled) { main.dataset.enter = "1"; main.click(); delete main.dataset.enter; }
        }}
        onInputCapture={(e) => { if (e.isTrusted !== false && !(e.target instanceof Element && e.target.closest("[data-discard]"))) typed.current = true; }}
        onChangeCapture={(e) => { if (!(e.target instanceof Element && e.target.closest("[data-discard]"))) typed.current = true; }}>
        <h2>{title}</h2>
        <div className="dialog-body">{children}</div>
        {asking ? <div className="dialog-foot discard" data-discard="" data-testid="discard-ask" role="alertdialog" aria-label="Throw away what you typed?">
          <span><b>Throw away what you typed?</b> Nothing in this box was saved.</span>
          <button type="button" className="btn primary" ref={keepRef} onClick={() => setAsking(false)}>Keep typing</button>
          <button type="button" className="btn danger" onClick={() => { setAsking(false); closeRef.current(); }}>Throw away</button>
        </div> : <div className="dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}
