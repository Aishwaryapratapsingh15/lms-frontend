"use client";

import { useEffect } from "react";
import { sendHeartbeat } from "@/lib/api/activity";

// Tells the backend the signed-in user is actively working, so the Super
// Admin activity tracker can count real time spent rather than time between
// login and logout. A heartbeat goes out every minute, but only while this
// tab is visible and the user has used the mouse, keyboard or touch screen in
// the last few minutes. The backend credits the time between two heartbeats
// only when they are close together, so idle stretches never count.
const INTERVAL_MS = 60_000;
const IDLE_AFTER_MS = 5 * 60_000;
const MIN_GAP_MS = 15_000;
const INTERACTION_EVENTS = ["mousemove", "mousedown", "keydown", "wheel", "scroll", "touchstart"];

export default function ActivityHeartbeat() {
  useEffect(() => {
    let lastInteraction = Date.now();
    let lastSent = 0;
    let inFlight = false;

    const recentlyActive = () => Date.now() - lastInteraction < IDLE_AFTER_MS;

    function beat({ leaving = false } = {}) {
      if (inFlight || !recentlyActive()) return;
      if (!leaving && document.visibilityState !== "visible") return;
      inFlight = true;
      lastSent = Date.now();
      sendHeartbeat()
        .catch(() => {})
        .finally(() => { inFlight = false; });
    }

    function onInteraction() {
      const wasIdle = !recentlyActive();
      lastInteraction = Date.now();
      // Coming back from idle: start counting again right away instead of
      // waiting for the next minute tick.
      if (wasIdle && Date.now() - lastSent >= MIN_GAP_MS) beat();
    }

    function onVisibilityChange() {
      if (Date.now() - lastSent < MIN_GAP_MS) return;
      // Hidden: report the minute that was just worked before the tab goes quiet.
      beat({ leaving: document.visibilityState === "hidden" });
    }

    INTERACTION_EVENTS.forEach((name) => window.addEventListener(name, onInteraction, { passive: true }));
    document.addEventListener("visibilitychange", onVisibilityChange);
    beat();
    const timer = setInterval(beat, INTERVAL_MS);

    return () => {
      clearInterval(timer);
      INTERACTION_EVENTS.forEach((name) => window.removeEventListener(name, onInteraction));
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
