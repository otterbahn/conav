import type { ChordName } from "./graph";

/** The chord systems. The app only ever shows one of them at a time. */
export type Naming =
    | "m-chord"
    | "m-key"
    | "m-altered"
    | "figures"
    | "letters";

/** A bass note, such as :7 in a chord or :♭6 with a hat in the key. */
export type BassMark = {
    accidental: string;
    digit: string;
    isHatted: boolean;
};

export type MName = {
    root: string;
    figure: string;
    target: string;
    bass: BassMark | null;
};

/** What each note of a chord is called, by semitones above its root. */
type ToneNames = Record<number, string>;

const TONE_NAMES: Record<string, ToneNames> = {
    M: { 0: "1", 4: "3", 7: "5" },
    m: { 0: "1", 3: "3", 7: "5" },
    o: { 0: "1", 3: "3", 6: "5" },
    "+": { 0: "1", 4: "3", 8: "5" },
    Mm7: { 0: "1", 4: "3", 7: "5", 10: "7" },
    MM7: { 0: "1", 4: "3", 7: "5", 11: "7" },
    mm7: { 0: "1", 3: "3", 7: "5", 10: "7" },
    mM7: { 0: "1", 3: "3", 7: "5", 11: "7" },
    o7: { 0: "1", 3: "3", 6: "5", 9: "7" },
    "%7": { 0: "1", 3: "3", 6: "5", 10: "7" },
    "+7": { 0: "1", 4: "3", 8: "5", 10: "7" },
    "+M7": { 0: "1", 4: "3", 8: "5", 11: "7" },
    sus4: { 0: "1", 5: "4", 7: "5" },
    "7sus4": { 0: "1", 5: "4", 7: "5", 10: "7" },
    sus2: { 0: "1", 2: "2", 7: "5" },

    // Augmented sixths stand on their usual bass. The raised note that the
    // data calls their root then sounds like a seventh.
    It: { 2: "1", 6: "3", 0: "7" },
    Ger: { 2: "1", 6: "3", 9: "5", 0: "7" },
    Fr: { 2: "1", 6: "3", 8: "5", 0: "7" },
};

const FIGURES: Record<string, string> = {
    Mm7: "7",
    mm7: "7",
    o7: "7",
    "%7": "7",
    "+7": "7",
    sus4: "sus4",
    "7sus4": "7sus4",
    sus2: "sus2",
    It: "6",
    Ger: "6",
    Fr: "6",
};

const SIXTHS = new Set(["It", "Ger", "Fr"]);
const MAJOR_SEVENTHS = new Set(["MM7", "mM7", "+M7"]);

const DEGREES = [
    "1", "♭2", "2", "♭3", "3", "4",
    "♯4", "5", "♭6", "6", "♭7", "7",
];

const TONES = 12;

export const SYSTEMS: { naming: Naming; label: string; about: string }[] = [
    {
        naming: "m-chord",
        label: "M-Notation",
        about: "Bass as a chord tone, or a scale degree outside the chord",
    },
    {
        naming: "m-key",
        label: "M-Notation, scale degrees",
        about: "Bass always as a scale degree",
    },
    {
        naming: "m-altered",
        label: "M-Notation, altered tones",
        about: "Bass counted from the chord, raised or lowered if needed",
    },
    {
        naming: "figures",
        label: "Classical figures",
        about: "Inversions as figured bass",
    },
    {
        naming: "letters",
        label: "Letters",
        about: "Every chord written out in the key you pick",
    },
];

export function isMNotation(naming: Naming): boolean {
    return naming.startsWith("m-");
}

/** Splits a name such as ♭6 into its accidental and digit. */
function readMark(text: string, isHatted: boolean): BassMark {
    return {
        accidental: text.slice(0, -1),
        digit: text.slice(-1),
        isHatted,
    };
}

/**
 * Names a bass as the chord tone beside it, lowered or raised once. One
 * further away is an added note, such as the 2 in F over G.
 */
function alterTone(tones: ToneNames, step: number): BassMark {
    const above = tones[(step + 1) % TONES];
    const below = tones[(step - 1 + TONES) % TONES];

    if (above) return readMark(`♭${above}`, false);
    if (below) return readMark(`♯${below}`, false);

    // Augmented sixths do not have their 1 at step 0.
    const first = Object.keys(tones).find((tone) => tones[+tone] === "1");
    const added = (step - Number(first) + TONES) % TONES;

    return readMark(DEGREES[added], false);
}

function degreeMark(bass: number): BassMark {
    return readMark(DEGREES[bass], true);
}

/** Names the bass of a chord, or nothing when it is the root. */
function markBass(node: string, naming: Naming): BassMark | null {
    const [root, quality, bass] = node.split(":");
    const tones = TONE_NAMES[quality];
    const step = (Number(bass) - Number(root) + TONES) % TONES;
    const digit = tones[step];

    if (digit === "1") return null;
    if (naming === "m-key") return degreeMark(Number(bass));
    if (digit) return { accidental: "", digit, isHatted: false };
    if (naming === "m-altered") return alterTone(tones, step);

    return degreeMark(Number(bass));
}

/** Writes a chord in M-Notation, with its bass after a colon. */
export function writeM(name: ChordName, naming: Naming): MName {
    const quality = name.id.split(":")[1];
    const mark = MAJOR_SEVENTHS.has(quality) ? "Δ" : "";

    const figure = FIGURES[quality] ?? "";

    // A sixth named by its root still says which kind it is.
    const isSixthByRoot = SIXTHS.has(quality) && name.numeral !== quality;

    return {
        root: name.numeral + mark,
        figure: isSixthByRoot ? quality + figure : figure,
        target: name.target,
        bass: markBass(name.id, naming),
    };
}

const DIGITS = /^(maj)?(\d)(\d)$/;

/** Splits stacked figures such as 65, as they are written in scores. */
export function splitFigure(figure: string): string[] {
    const match = figure.match(DIGITS);

    if (!match) return [figure];

    return [(match[1] ?? "") + match[2], match[3]];
}

/**
 * Splits a symbol where it breaks best: before the note it resolves to,
 * an added seventh in brackets, or its bass.
 */
export function splitSymbol(symbol: string): string[] {
    for (const mark of [" to ", "(", "/"]) {
        const at = symbol.indexOf(mark);

        if (at < 0) continue;

        return [symbol.slice(0, at), symbol.slice(at).trim()];
    }

    return [symbol];
}

/** Names a chord for screen readers, in the system now showing. */
export function spokenName(name: ChordName, naming: Naming): string {
    if (naming === "letters") return name.symbol;

    if (naming === "figures") {
        const figure = splitFigure(name.figure).join(" ");
        const target = name.target ? ` of ${name.target}` : "";

        return `${name.numeral} ${figure}${target}`;
    }

    const { root, figure, target, bass } = writeM(name, naming);
    const chord = `${root} ${figure}`.trim() + (target && ` of ${target}`);

    if (!bass) return chord;

    const kind = bass.isHatted ? "scale degree" : "chord tone";

    return `${chord}, bass on ${kind} ${bass.accidental}${bass.digit}`;
}
