import { useSyncExternalStore } from "react";

import { LOOKS } from "./look";
import { SYSTEMS } from "./notation";
import { LETTER_KEYS } from "./transpose";

/** Everything the app remembers, under one key in local storage. */
const STORAGE_KEY = "conav-settings";

const CHOICES = {
    chordSystem: SYSTEMS.map((system) => system.naming),
    letterKey: LETTER_KEYS,
    followsPieceKey: [false, true],
    namesByRoot: [false, true],
    motion: LOOKS.map((look) => look.value),
    theme: ["system", "light", "dark"] as const,
    groupsAsSevenths: [false, true],
    onlyHeardBass: [true, false],
};

export type Settings = {
    [Name in keyof typeof CHOICES]: (typeof CHOICES)[Name][number];
};

const listeners = new Set<() => void>();
let settings = readSettings();

/** Fills in the first choice for anything missing or out of date. */
function readSettings(): Settings {
    let saved: Record<string, unknown> = {};

    try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
    } catch {
        // Private windows may refuse storage, and old text may not parse.
    }

    const entries = Object.entries(CHOICES).map(([name, choices]) => {
        const known: readonly unknown[] = choices;
        const isKnown = known.includes(saved[name]);

        return [name, isKnown ? saved[name] : known[0]];
    });

    return Object.fromEntries(entries) as Settings;
}

export function getSetting<Name extends keyof Settings>(
    name: Name,
): Settings[Name] {
    return settings[name];
}

export function saveSetting<Name extends keyof Settings>(
    name: Name,
    value: Settings[Name],
): void {
    settings = { ...settings, [name]: value };
    listeners.forEach((listener) => listener());

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
        // The choice still lasts until the page closes.
    }
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

/** Reads a setting, and a function that changes and saves it. */
export function useSetting<Name extends keyof Settings>(
    name: Name,
): [Settings[Name], (value: Settings[Name]) => void] {
    const value = useSyncExternalStore(subscribe, () => settings[name]);

    return [value, (next) => saveSetting(name, next)];
}
