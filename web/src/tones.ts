import { bassOf } from "./graph";

// Semitones above the root. These match QUALITIES in pipeline/harmony.py.
const QUALITIES: Record<string, number[]> = {
    M: [0, 4, 7],
    m: [0, 3, 7],
    o: [0, 3, 6],
    "+": [0, 4, 8],
    Mm7: [0, 4, 7, 10],
    MM7: [0, 4, 7, 11],
    mm7: [0, 3, 7, 10],
    mM7: [0, 3, 7, 11],
    o7: [0, 3, 6, 9],
    "%7": [0, 3, 6, 10],
    "+7": [0, 4, 8, 10],
    "+M7": [0, 4, 8, 11],
    sus4: [0, 5, 7],
    "7sus4": [0, 5, 7, 10],
    sus2: [0, 2, 7],

    // The root of an augmented sixth is its raised note.
    It: [0, 2, 6],
    Ger: [0, 2, 6, 9],
    Fr: [0, 2, 6, 8],
};

/** Lists the pitch classes in a chord, including its bass. */
export function tonesOf(node: string): Set<number> {
    const [root, quality] = node.split(":");
    const intervals = QUALITIES[quality] ?? [];
    const tones = intervals.map((step) => (Number(root) + step) % 12);

    return new Set([...tones, bassOf(node)]);
}

export type Glide = { from: number; steps: number; isBass: boolean };

/** Semitones from one note to the nearest copy of another, -5 to 6. */
function nearestSteps(from: number, to: number): number {
    const up = (to - from + 12) % 12;

    return up > 6 ? up - 12 : up;
}

function distance(from: number, to: number): number {
    return Math.abs(nearestSteps(from, to));
}

function nearestOf(note: number, others: Iterable<number>): number {
    return [...others].reduce((best, other) =>
        distance(note, other) < distance(note, best) ? other : best,
    );
}

/**
 * Moves the notes of one chord to those of another, as good voices would.
 * Bass goes to bass, shared notes are held, and the rest take the nearest
 * way, so notes can split or join.
 */
export function glideTones(from: string, to: string): Glide[] {
    const starts = tonesOf(from);
    const ends = tonesOf(to);
    const upper: [number, number][] = [];

    for (const end of ends) {
        if (end !== bassOf(to)) upper.push([nearestOf(end, starts), end]);
    }

    const used = new Set(upper.map(([start]) => start));

    for (const start of starts) {
        if (start === bassOf(from) || used.has(start)) continue;

        upper.push([start, nearestOf(start, ends)]);
    }

    // The bass comes last, so it is drawn over the others.
    return [...upper, [bassOf(from), bassOf(to)]].map(([a, b], i) => ({
        from: a,
        steps: nearestSteps(a, b),
        isBass: i === upper.length,
    }));
}
