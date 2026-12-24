export type ChordName = {
    /** The chord itself, as root:quality:bass above the home note. */
    id: string;
    numeral: string;
    figure: string;
    target: string;
    symbol: string;
    position: number;
};

export type Piece = {
    id: string;
    composer: string;
    work: string;
    title: string;
    audio: string;
};

/** One move between two chords, at one moment of one recording. */
export type Change = {
    from: string;
    to: string;
    piece: string;
    start: number;
    change: number;
    end: number;
    measure: string;
    section: string;
    key: string;
    minor: boolean;
    modulates: boolean;
    pedal: boolean;
    heard: boolean;
    /** The score file, and its first and last bar to show. */
    score?: string;
    bars?: [number, number];
    /** The exact chords, when grouping shows others in their place. */
    played?: { from: string; to: string };
};

export type Graph = {
    nodes: Record<string, ChordName>;
    pieces: Piece[];
    changes: Change[];
};

export type Filters = {
    composers: string[];
    mode: "all" | "major" | "minor";
};

export type Edge = {
    key: string;
    from: string;
    to: string;
    changes: Change[];
    pieceCount: number;
    byComposer: Record<string, number>;
    /** Share of all moves out of the first chord, 0 to 1. */
    share: number;
};

export type FilteredGraph = {
    edges: Edge[];
    counts: Map<string, number>;
};

export const KEY_NAMES = [
    "C", "D♭", "D", "E♭", "E", "F",
    "F♯", "G", "A♭", "A", "B♭", "B",
];

export const DEGREE_NAMES = [
    "1", "♭2", "2", "♭3", "3", "4",
    "♯4", "5", "♭6", "6", "♭7", "7",
];

export function bassOf(node: string): number {
    return Number(node.split(":")[2]);
}

export function pieceOf(graph: Graph, id: string): Piece {
    return graph.pieces.find((piece) => piece.id === id)!;
}

export function composersOf(graph: Graph): string[] {
    return [...new Set(graph.pieces.map((piece) => piece.composer))];
}

/** Rebuilds the edges from the chosen music only. */
export function filterGraph(
    graph: Graph,
    filters: Filters,
): FilteredGraph {
    const composers = new Map(
        graph.pieces.map((piece) => [piece.id, piece.composer]),
    );
    const groups = new Map<string, Change[]>();
    const counts = new Map<string, number>();
    const leaving = new Map<string, number>();

    for (const change of graph.changes) {
        const composer = composers.get(change.piece)!;
        const mode = change.minor ? "minor" : "major";

        if (!filters.composers.includes(composer)) continue;
        if (filters.mode !== "all" && filters.mode !== mode) continue;

        const key = `${change.from}>${change.to}`;
        const group = groups.get(key) ?? [];
        group.push(change);
        groups.set(key, group);
        add(counts, change.from);
        add(counts, change.to);
        add(leaving, change.from);
    }

    const edges = [...groups].map(([key, changes]) => {
        const { from, to } = changes[0];
        const byComposer: Record<string, number> = {};

        for (const change of changes) {
            const composer = composers.get(change.piece)!;
            byComposer[composer] = (byComposer[composer] ?? 0) + 1;
        }

        const pieces = new Set(changes.map((change) => change.piece));

        return {
            key,
            from,
            to,
            changes,
            pieceCount: pieces.size,
            byComposer,
            share: changes.length / leaving.get(from)!,
        };
    });

    edges.sort((a, b) => b.changes.length - a.changes.length);

    return { edges, counts };
}

function add(counts: Map<string, number>, key: string): void {
    counts.set(key, (counts.get(key) ?? 0) + 1);
}

/** Orders clips so neighbouring ones come from different pieces. */
export function orderClips(
    changes: Change[],
    onlyHeardBass: boolean,
): Change[] {
    const queues = new Map<string, Change[]>();

    for (const change of changes) {
        if (onlyHeardBass && !change.heard) continue;

        const queue = queues.get(change.piece) ?? [];
        queue.push(change);
        queues.set(change.piece, queue);
    }

    const clips: Change[] = [];
    const remaining = [...queues.values()];

    while (remaining.some((queue) => queue.length > 0)) {
        for (const queue of remaining) {
            const clip = queue.shift();

            if (clip) clips.push(clip);
        }
    }

    return clips;
}
