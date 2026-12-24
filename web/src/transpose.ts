import type { ChordName, Graph } from "./graph";

const LETTERS = "CDEFGAB";
const PITCHES = [0, 2, 4, 5, 7, 9, 11];
const TONES = 12;

/** The keys that letters can be written in. The first is the default. */
export const LETTER_KEYS = [
    "C", "C♯", "D♭", "D", "E♭", "E", "F", "F♯",
    "G♭", "G", "G♯", "A♭", "A", "B♭", "B",
] as const;

export type LetterKey = (typeof LETTER_KEYS)[number];

// The names of augmented sixths, Ger and Fr, are not notes.
const NOTES = /([A-G])(?!er|r)([♭♯]?)/g;

const ALTERATIONS: Record<string, number> = { "♭": -1, "": 0, "♯": 1 };
const ACCIDENTALS: Record<number, string> = { [-1]: "♭", 0: "", 1: "♯" };

function modulo(value: number, size: number): number {
    return ((value % size) + size) % size;
}

/** Counts semitones up from C, 0 to 11. */
export function pitchOf(note: string): number {
    const pitch = PITCHES[LETTERS.indexOf(note[0])];

    return modulo(pitch + ALTERATIONS[note.slice(1)], TONES);
}

/** Spells a pitch on one letter, unless that takes two accidentals. */
function spellOn(letter: number, pitch: number): string | null {
    const above = modulo(pitch - PITCHES[letter] + 6, TONES) - 6;
    const accidental = ACCIDENTALS[above];

    return accidental === undefined ? null : LETTERS[letter] + accidental;
}

/**
 * Moves a note from C to another key. The letter moves by as many steps
 * as the key does, so A♭ in C becomes C♭ in E♭, and not B.
 */
export function transposeNote(note: string, key: string): string {
    const steps = LETTERS.indexOf(key[0]);
    const letter = modulo(LETTERS.indexOf(note[0]) + steps, LETTERS.length);
    const pitch = modulo(pitchOf(note) + pitchOf(key), TONES);
    const spelled = spellOn(letter, pitch);

    if (spelled) return spelled;

    // A double flat reads better from the letter below, and so on.
    const isFlat = modulo(pitch - PITCHES[letter], TONES) > 6;
    const other = modulo(letter + (isFlat ? -1 : 1), LETTERS.length);

    return spellOn(other, pitch)!;
}

/** Writes the letters of every chord in another key. */
export function transposeNames(
    names: Graph["nodes"],
    key: string,
): Graph["nodes"] {
    const move = (name: ChordName): ChordName => ({
        ...name,
        symbol: name.symbol.replace(NOTES, (note) =>
            transposeNote(note, key),
        ),
    });

    return Object.fromEntries(
        Object.entries(names).map(([id, name]) => [id, move(name)]),
    );
}

// A few pieces pass through these. They are easier to read respelled.
const SIMPLER_HOMES: Record<string, string> = {
    "A♭♭": "G",
    "B♭♭": "A",
};

/** Finds the home note of a key such as "F♯ minor". */
export function homeOf(key: string): string {
    const home = key.split(" ")[0];

    return SIMPLER_HOMES[home] ?? home;
}

/** Gives the chord names in any key, working each key out only once. */
export function namesByKey(
    names: Graph["nodes"],
): (key: string) => Graph["nodes"] {
    const known = new Map<string, Graph["nodes"]>();

    return (key) => {
        const moved = known.get(key) ?? transposeNames(names, key);
        known.set(key, moved);

        return moved;
    };
}
