"use client";

import { useEffect } from "react";

type BrowserStep = "product_viewed" | "added_to_cart" | "checkout_started";

function beacon(url: string, body: string) {
  try {
    navigator.sendBeacon?.(url, body);
  } catch {
    // A count is never worth an error.
  }
}

/** Count one funnel step (ADR 0017): the step's name only, no identifier. */
export function sendStep(step: BrowserStep) {
  beacon("/api/events", step);
}

/** Sends one beacon when its page opens. */
function useBeaconOnOpen(url: string, body: string) {
  useEffect(() => {
    // Deferred, so development's double effect run counts once.
    const timer = setTimeout(() => beacon(url, body), 0);
    return () => clearTimeout(timer);
  }, [url, body]);
}

/** Counts a step once when its page opens. */
export function CountStep({ step }: { step: BrowserStep }) {
  useBeaconOnOpen("/api/events", step);
  return null;
}

/** Counts a search that found nothing once (ADR 0024): the words only. */
export function CountEmptySearch({ words }: { words: string }) {
  useBeaconOnOpen("/api/search/empty", words);
  return null;
}
