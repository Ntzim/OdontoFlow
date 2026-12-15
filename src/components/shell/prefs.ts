"use client";
import { useSyncExternalStore } from "react";

// Preferências locais (tema, menu recolhido) lidas sem efeitos e sem piscar.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function useDarkTheme(): [boolean, (v: boolean) => void] {
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "dark", () => false);
  const set = (v: boolean) => {
    if (v) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    localStorage.setItem("of-tema", v ? "dark" : "light");
    notify();
  };
  return [dark, set];
}

export function useMiniMenu(): [boolean, (v: boolean) => void] {
  const mini = useSyncExternalStore(subscribe, () => localStorage.getItem("of-menu-mini") === "1", () => false);
  const set = (v: boolean) => {
    localStorage.setItem("of-menu-mini", v ? "1" : "0");
    notify();
  };
  return [mini, set];
}
