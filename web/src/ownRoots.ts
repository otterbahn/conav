import type { ChordName, Graph } from "./graph";

const NUMERALS = [
    "I", "♭II", "II", "♭III", "III", "IV",
    "♯IV", "V", "♭VI", "VI", "♭VII", "VII",
];

// Diminished chords rise to the next note, so black keys take a sharp.
const RISING_NUMERALS = [
    "I", "♯I", "II", "♯II", "III", "IV",
    "♯IV", "V", "♯V", "VI", "♯VI", "VII",
];

const RISING_MARKS = /[°ø]$/;
const SIXTHS = new Set(["It", "Ger", "Fr"]);
const TONES = 12;

/** Names a chord by its own root, so V7 of vi becomes III7. */
export function nameByRoot(name: ChordName): ChordName {
    if (!name.target) return name;

    const [root, quality] = name.id.split(":");

    // The data calls the raised note of a sixth its root. These chords
    // are built two semitones above it, on their usual bass.
    if (SIXTHS.has(quality)) {
        const numeral = NUMERALS[(Number(root) + 2) % TONES];

        return {
            ...name,
            numeral,
            figure: quality + name.figure,
            target: "",
        };
    }

    const mark = name.numeral.match(RISING_MARKS)?.[0];
    const numeral = mark
        ? RISING_NUMERALS[Number(root)].toLowerCase() + mark
        : NUMERALS[Number(root)];

    return { ...name, numeral, target: "" };
}

export function nameAllByRoot(names: Graph["nodes"]): Graph["nodes"] {
    return Object.fromEntries(
        Object.entries(names).map(([id, name]) => [id, nameByRoot(name)]),
    );
}
