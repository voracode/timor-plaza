"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
};

// A new value each wall-clock minute; a stable primitive in between (required by useSyncExternalStore).
const getSnapshot = () => Math.floor(Date.now() / 60_000);
const getServerSnapshot = () => null;

/**
 * The current time, refreshed every minute — or `null` on the server and during
 * hydration. Components render nothing time-dependent for `null`, so the
 * server HTML and first client render always match (no hydration warning).
 */
export function useMinuteNow(): Date | null {
  const minute = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return minute === null ? null : new Date(minute * 60_000);
}
