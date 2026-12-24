const MINOR_WORDS = new Set(["in", "the", "of", "on", "and", "by"]);

const ACCIDENTALS: Record<string, string> = {
    "♭": "flat",
    b: "flat",
    flat: "flat",
    "♯": "sharp",
    "#": "sharp",
    sharp: "sharp",
};

/**
 * Splits text into words to compare. A note keeps its accidental, and an
 * opus or number keeps its figure, so "A" is not "A♭" and "Op. 7" is not
 * "No. 7".
 */
export function splitWords(text: string): string[] {
    const plain = text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(
            /\b([a-g])[ -]?(♭|♯|#|flat\b|sharp\b|b\b)/g,
            (_, note, sign) => `${note}${ACCIDENTALS[sign]} `,
        )
        .replace(/\b(opus|op)\b\.?\s*(posth\b\.?)?\s*(?=\d)/g, " op")
        .replace(/\b(number|no|nr)\b\.?\s*(?=\d)/g, " no")
        .replace(/\b(op\d+[a-z]?)\s*\/\s*(?=\d)/g, "$1 no")
        .replace(/['’]/g, "");

    return plain.split(/[^a-z0-9]+/).filter(Boolean);
}

/** Whether one typed word fits one word of a title. */
function fits(typed: string, word: string): boolean {
    // A bare number finds the same opus, number or catalogue entry.
    if (/^\d+$/.test(typed)) return word.replace(/^(op|no)/, "") === typed;

    // Single letters are notes or numerals, and figures must be complete.
    if (typed.length === 1 || /\d/.test(typed)) return word === typed;

    return word.startsWith(typed);
}

/**
 * Scores a piece against a search, from 0 for no match to 1. Every word
 * must fit, and a key such as "A minor" must be that key.
 */
export function matchPiece(title: string, search: string): number {
    const words = splitWords(title);
    const typed = splitWords(search).filter(
        (word) => !MINOR_WORDS.has(word),
    );

    if (!typed.every((part) => words.some((word) => fits(part, word)))) {
        return 0;
    }

    // "Sonata 2" means No. 2 before it means Op. 2.
    const numbers = typed.filter((word) => /^\d+$/.test(word));
    const isExact = numbers.every((number) => words.includes(`no${number}`));

    return isExact ? 1 : 0.5;
}
