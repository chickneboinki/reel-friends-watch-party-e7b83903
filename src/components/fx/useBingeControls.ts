import { useCallback, useEffect, useRef, useState } from "react";
import { getActiveProfile } from "@/lib/profiles";
import { readPreferences } from "@/lib/preferences";
import { shouldCheckBinge, sleepExpired } from "@/lib/binge-controls";

export function useBingeControls(id: string, stop: () => void) {
  const [prompt, setPrompt] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [timer, setTimer] = useState("off");
  const [remaining, setRemaining] = useState(0);
  const [countdown, setCountdown] = useState(60);
  const pending = useRef<(() => void) | null>(null);
  const handled = useRef(false);
  const stopRef = useRef(stop); stopRef.current = stop;
  const key = () => `birchos.binge.${getActiveProfile()?.id ?? "default"}.${id}`;
  const timerKey = () => `birchos.sleep.${getActiveProfile()?.id ?? "default"}`;
  const pause = useCallback(() => { stopRef.current(); }, []);
  useEffect(() => {
    const stored = sessionStorage.getItem(timerKey());
    if (stored) setTimer(stored === "end" ? "end" : "active");
    const tick = setInterval(() => {
      const value = sessionStorage.getItem(timerKey());
      const deadline = value && value !== "end" ? Number(value) : null;
      if (deadline !== null && Number.isFinite(deadline)) {
        setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 60000)));
        if (sleepExpired(deadline, Date.now())) {
          sessionStorage.removeItem(timerKey()); setTimer("off"); setSleeping(true); pause();
        }
      }
    }, 1000);
    let lastMovement = 0;
    const activity = () => { if (!pending.current) sessionStorage.setItem(key(), "0"); };
    const movement = () => { if (Date.now() - lastMovement > 1000) { lastMovement = Date.now(); activity(); } };
    window.addEventListener("pointerdown", activity); window.addEventListener("keydown", activity); window.addEventListener("pointermove", movement);
    return () => { clearInterval(tick); window.removeEventListener("pointerdown", activity); window.removeEventListener("keydown", activity); window.removeEventListener("pointermove", movement); };
  }, [id, pause]);
  useEffect(() => {
    if (!prompt) return;
    setCountdown(60);
    const tick = setInterval(() => setCountdown(x => Math.max(0, x - 1)), 1000);
    return () => clearInterval(tick);
  }, [prompt]);
  const changeTimer = (value: string) => {
    setTimer(value); setSleeping(false);
    if (value === "off") sessionStorage.removeItem(timerKey());
    else sessionStorage.setItem(timerKey(), value === "end" ? "end" : String(Date.now() + Number(value) * 60000));
    setRemaining(Number(value) || 0);
  };
  const advance = useCallback((next: () => void) => {
    if (handled.current || pending.current || sleeping) return false;
    handled.current = true;
    if (sessionStorage.getItem(timerKey()) === "end") {
      sessionStorage.removeItem(timerKey()); setTimer("off"); setSleeping(true); pause(); return false;
    }
    const completed = Number(sessionStorage.getItem(key()) ?? 0) + 1;
    sessionStorage.setItem(key(), String(completed));
    if (shouldCheckBinge(completed, readPreferences().bingeChecks)) {
      pending.current = next; setPrompt(true); pause(); return false;
    }
    next(); return true;
  }, [id, pause, sleeping]);
  const continueWatching = () => {
    sessionStorage.setItem(key(), "0"); setPrompt(false); setSleeping(false); handled.current = false;
    const next = pending.current; pending.current = null; next?.();
  };
  const episodeChanged = useCallback(() => { handled.current = false; }, []);
  const finish = () => {
    if (sessionStorage.getItem(timerKey()) !== "end") return false;
    sessionStorage.removeItem(timerKey()); setTimer("off"); setSleeping(true); pause();
    return true;
  };
  return { prompt, sleeping, timer, remaining, countdown, changeTimer, advance, continueWatching, episodeChanged, finish };
}
