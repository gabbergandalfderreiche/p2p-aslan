import { useSyncExternalStore } from "react";

// Which match is open stands in the address (?match=12): the back button closes it, and the link can be shared.
const EVENT = "match-open";
let pushed = false;

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

const read = () => new URLSearchParams(window.location.search).get("match");
export const useOpenMatch = () => useSyncExternalStore(subscribe, read, () => null);

export function openMatch(id: bigint) {
  if (read() === String(id)) return;
  window.history.pushState(null, "", `?match=${id}`);
  pushed = true;
  window.dispatchEvent(new Event(EVENT));
}

export function closeMatch() {
  if (pushed) return window.history.back();
  window.history.replaceState(null, "", window.location.pathname);
  window.dispatchEvent(new Event(EVENT));
}
