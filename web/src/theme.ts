import { useEffect, useSyncExternalStore } from "react";

import { getSetting, type Settings, useSetting } from "./preferences";

type Theme = Settings["theme"];

const systemDark = matchMedia("(prefers-color-scheme: dark)");

function applyTheme(isDark: boolean): void {
    const root = document.documentElement;

    // Colours change at once, so text never fades through its background.
    root.classList.add("switching-theme");
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";

    // Reading a style applies the new colours before transitions return.
    for (const element of document.querySelectorAll("button")) {
        void getComputedStyle(element).color;
    }

    root.classList.remove("switching-theme");
}

function isThemeDark(theme: Theme): boolean {
    return theme === "system" ? systemDark.matches : theme === "dark";
}

// This runs before the first render, so the wrong theme never flashes.
applyTheme(isThemeDark(getSetting("theme")));

function watchSystem(onChange: () => void): () => void {
    systemDark.addEventListener("change", onChange);

    return () => systemDark.removeEventListener("change", onChange);
}

/**
 * Whether the app is dark, and a way to change that. Choosing what the
 * system already uses goes back to following the system.
 */
export function useIsDark(): [boolean, (isDark: boolean) => void] {
    const [theme, setTheme] = useSetting("theme");
    const isSystemDark = useSyncExternalStore(
        watchSystem,
        () => systemDark.matches,
    );
    const isDark = theme === "system" ? isSystemDark : theme === "dark";

    useEffect(() => applyTheme(isDark), [isDark]);

    function change(next: boolean): void {
        if (next === isSystemDark) setTheme("system");
        else setTheme(next ? "dark" : "light");
    }

    return [isDark, change];
}
