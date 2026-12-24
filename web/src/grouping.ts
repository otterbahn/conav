import type { Change, Graph } from "./graph";
import { hasGapAfter, type Step } from "./useFollow";

/** Maps each chord to the one that stands for it on screen. */
export type Grouping = Map<string, string>;

// Labels on neighbouring changes agree to within this, in seconds.
const ROUNDING = 0.002;

/** Lists the sevenths that a triad could belong with. */
function sevenths(numeral: string, quality: string): string[] {
    if (quality === "m") return ["mm7"];
    if (quality === "o") return ["%7", "o7"];
    if (quality === "sus4") return ["7sus4"];
    if (quality === "+") return numeral === "V+" ? ["+7"] : ["+M7"];

    // Only chords that act as dominants take a minor seventh.
    if (quality === "M") return numeral === "V" ? ["Mm7"] : ["MM7"];

    return [];
}

/** Pairs triads with their sevenths over the same bass. */
export function groupSevenths(graph: Graph): Grouping {
    const uses = new Map<string, number>();
    const grouping: Grouping = new Map();

    for (const { to } of graph.changes) {
        uses.set(to, (uses.get(to) ?? 0) + 1);
    }

    for (const [node, { numeral }] of Object.entries(graph.nodes)) {
        const [root, quality, bass] = node.split(":");
        const matches = sevenths(numeral, quality)
            .map((seventh) => `${root}:${seventh}:${bass}`)
            .filter((match) => match in graph.nodes)
            .sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0));

        if (matches.length > 0) grouping.set(node, matches[0]);
    }

    return grouping;
}

function isSameTime(a: number, b: number): boolean {
    return Math.abs(a - b) < ROUNDING;
}

/**
 * Rewrites the changes in terms of grouped chords. The data stays as it
 * was. A triad that only gains its seventh is no longer a change, so its
 * time joins the changes on either side.
 */
export function groupGraph(graph: Graph, grouping: Grouping): Graph {
    const byPiece = new Map<string, Change[]>();

    for (const change of graph.changes) {
        const changes = byPiece.get(change.piece) ?? [];
        changes.push(change);
        byPiece.set(change.piece, changes);
    }

    const grouped: Change[] = [];

    for (const changes of byPiece.values()) {
        changes.sort((a, b) => a.change - b.change);
        let last: Change | null = null;
        let merged: Change | null = null;

        for (const change of changes) {
            const next: Change = {
                ...change,
                from: grouping.get(change.from) ?? change.from,
                to: grouping.get(change.to) ?? change.to,
                played: { from: change.from, to: change.to },
            };

            // The first chord may have begun as its triad.
            if (merged && isSameTime(merged.change, change.start)) {
                next.start = merged.start;
            }

            if (next.from === next.to) {
                if (last && isSameTime(last.end, change.change)) {
                    last.end = change.end;
                }

                merged = next;
                continue;
            }

            grouped.push(next);
            last = next;
            merged = null;
        }
    }

    return { ...graph, changes: grouped };
}

/** Joins the steps of a performance that share a grouped chord. */
export function groupSteps(steps: Step[], grouping: Grouping): Step[] {
    const grouped: Step[] = [];

    steps.forEach((step, i) => {
        const node = grouping.get(step.node) ?? step.node;
        const last = grouped.at(-1);
        const isSame = last?.node === node && last.key === step.key;

        if (isSame && !hasGapAfter(steps, i - 1)) {
            last.end = step.end;

            // The keys show the fuller chord once both have sounded.
            if (last.played !== step.node) last.played = node;

            return;
        }

        grouped.push({ ...step, node, played: step.node });
    });

    return grouped;
}
