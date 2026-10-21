"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * Keep this key in sync with the inline pre-paint script in `src/app/layout.tsx`.
 */
const THEME_STORAGE_KEY = "hireinpublic-theme";

type Theme = "dark" | "light";

const listeners = new Set<() => void>();

function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);

    return stored === "dark" || stored === "light" ? stored : null;
  } catch {
    return null;
  }
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function applyTheme(theme: Theme, persist: boolean) {
  document.documentElement.dataset.theme = theme;

  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures (private mode, blocked storage).
    }
  }

  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  const media = window.matchMedia("(prefers-color-scheme: light)");

  const handleChange = () => {
    // Only follow the system while the user has no explicit preference.
    if (readStoredTheme()) return;

    applyTheme(media.matches ? "light" : "dark", false);
  };

  media.addEventListener("change", handleChange);

  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", handleChange);
  };
}

function getServerSnapshot(): Theme {
  return "dark";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, getServerSnapshot);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Toggle dark theme"
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => applyTheme(isDark ? "light" : "dark", true)}
      className="group inline-flex h-9 items-center border border-line-strong bg-raised p-0.5 transition-colors hover:border-accent"
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-xs transition-colors",
          isDark ? "bg-accent/15 text-accent" : "text-faint",
        )}
      >
        <Moon aria-hidden="true" className="size-3.5" />
      </span>
      <span
        className={cn(
          "grid size-7 place-items-center rounded-xs transition-colors",
          !isDark ? "bg-accent/15 text-accent" : "text-faint",
        )}
      >
        <Sun aria-hidden="true" className="size-3.5" />
      </span>
    </button>
  );
}
