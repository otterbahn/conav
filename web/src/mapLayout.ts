import { bassOf, type Edge, type FilteredGraph } from "./graph";
import type { Frame, Size } from "./useScreen";

export const COLUMNS = 12;
export const CHORD_HEIGHT = 36;
export const BADGE_WIDTH = 48;

const NARROWEST_COLUMN = 58;
const CHORD_GAP = 6;
const WIDEST_CHORD = 92;

// Room for the lines that arch over the top row of chords.
const TOP_MARGIN = 72;

// Row heights stretch between these to fill the space there is. Moves
// need taller rows, because a play button sits above each chord.
const CHORD_ROWS = { shortest: 44, tallest: 72 };
const MOVE_ROWS = { shortest: 70, tallest: 120 };

// Sums of fractions may miss by less than this, in pixels.
const ROUNDING = 0.01;

// The play button's centre, measured up from its chord's centre.
const BADGE_RISE = 32;

/** The centre of a chord, measured from the top left of the keys. */
export type Point = { x: number; y: number };

export type Layout = {
    points: Map<string, Point>;
    width: number;
    height: number;
    column: number;
    chordWidth: number;
};

/** A layout with the space that is left for it beside any scrollbars. */
export type MapView = Size & { layout: Layout; keysHeight: number };

/** Picks the commonest chords. */
export function commonChords(
    filtered: FilteredGraph,
    count: number,
): Set<string> {
    const ranked = [...filtered.counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, count)
        .map(([node]) => node);

    return new Set(ranked);
}

/**
 * Stacks chords above their bass note, commonest nearest the keys. A
 * selected chord stands on its key, with the others in higher rows.
 */
export function placeChords(
    counts: Map<string, number>,
    nodes: Set<string>,
    selected: string | null,
    space: Size,
): Layout {
    const column = Math.max(NARROWEST_COLUMN, space.width / COLUMNS);
    const columns: string[][] = Array.from({ length: COLUMNS }, () => []);

    for (const node of nodes) {
        if (node !== selected) columns[bassOf(node)].push(node);
    }

    if (selected) columns[bassOf(selected)].unshift(selected);

    const tallest = Math.max(1, ...columns.map((stack) => stack.length));
    const limits = selected ? MOVE_ROWS : CHORD_ROWS;
    const evenRow = (space.height - TOP_MARGIN) / tallest;
    const row = Math.min(
        limits.tallest,
        Math.max(limits.shortest, evenRow),
    );
    const points = new Map<string, Point>();

    columns.forEach((stack, index) => {
        stack.sort((a, b) => {
            if (a === selected) return -1;
            if (b === selected) return 1;

            return (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
        });

        stack.forEach((node, level) => {
            points.set(node, {
                x: (index + 0.5) * column,
                y: -(level * row + CHORD_HEIGHT / 2 + 8),
            });
        });
    });

    return {
        points,
        width: column * COLUMNS,
        height: Math.max(space.height, tallest * row + TOP_MARGIN),
        column,
        chordWidth: Math.min(WIDEST_CHORD, column - CHORD_GAP),
    };
}

export function keyboardHeight(width: number, height: number): number {
    if (height < 260) return 64;

    return width < 640 ? 100 : 132;
}

/**
 * Fits the chords and keys to a frame. It works out which scrollbars will
 * show, so the layout never depends on the ones showing now.
 */
export function fitMap(
    counts: Map<string, number>,
    nodes: Set<string>,
    selected: string | null,
    frame: Frame,
): MapView {
    const keysHeight = keyboardHeight(frame.width, frame.height);
    let hasSideBar = false;
    let hasLowBar = false;

    // Bars are only ever added, so this ends after three rounds at most.
    while (true) {
        const width = frame.width - (hasSideBar ? frame.bar : 0);
        const height = frame.height - (hasLowBar ? frame.bar : 0);
        const room = Math.max(0, height - keysHeight);
        const space = { width, height: room };
        const layout = placeChords(counts, nodes, selected, space);
        const isTooTall = layout.height > room + ROUNDING;
        const isTooWide = layout.width > width + ROUNDING;

        const isSettled =
            (hasSideBar || !isTooTall) && (hasLowBar || !isTooWide);

        if (isSettled) return { layout, keysHeight, width, height };

        hasSideBar ||= isTooTall;
        hasLowBar ||= isTooWide;
    }
}

export function badgePoint(chord: Point): Point {
    return { x: chord.x, y: chord.y - BADGE_RISE };
}

/** Arches from the top of one chord to the top of another. */
export function chordPath(from: Point, to: Point, layout: Layout): string {
    const { chordWidth, column } = layout;

    if (from.x === to.x) {
        const start = from.x + chordWidth / 2;
        const side = from.x + column * 0.7;
        const middle = (from.y + to.y) / 2;

        return `M ${start} ${from.y} Q ${side} ${middle} ${start} ${to.y}`;
    }

    const direction = Math.sign(to.x - from.x);
    const startX = from.x + direction * chordWidth * 0.25;
    const startY = from.y - CHORD_HEIGHT / 2;
    const endX = to.x - direction * chordWidth * 0.25;
    const endY = to.y - CHORD_HEIGHT / 2 - 3;
    const lift = 20 + Math.abs(to.x - from.x) * 0.1;
    const peak = Math.min(startY, endY) - lift;

    return (
        `M ${startX} ${startY} ` +
        `C ${startX} ${peak} ${endX} ${peak} ${endX} ${endY}`
    );
}

/** Rises from the selected chord into the side of a play button. */
export function movePath(from: Point, to: Point, layout: Layout): string {
    const badge = badgePoint(to);

    if (from.x === to.x) {
        const startX = from.x + layout.chordWidth / 2;
        const endX = badge.x + BADGE_WIDTH / 2;
        const side = from.x + layout.column * 0.62;

        return (
            `M ${startX} ${from.y} ` +
            `C ${side} ${from.y} ${side} ${badge.y} ${endX} ${badge.y}`
        );
    }

    const direction = Math.sign(to.x - from.x);
    const distance = Math.abs(to.x - from.x);
    const startX = from.x + direction * layout.chordWidth * 0.2;
    const startY = from.y - CHORD_HEIGHT / 2;
    const endX = badge.x - (direction * BADGE_WIDTH) / 2;
    const lift = 14 + distance * 0.07;
    const peak = Math.min(startY, badge.y) - lift;
    const approach = endX - direction * (16 + distance * 0.2);

    return (
        `M ${startX} ${startY} ` +
        `C ${startX} ${peak} ${approach} ${peak} ${endX} ${badge.y}`
    );
}

/** The moves worth a line: the strongest few, plus the one playing. */
export function strongestMoves(
    edges: Edge[],
    count: number,
    active: Edge | null,
): Edge[] {
    const strongest = edges.slice(0, count);

    if (active && edges.includes(active) && !strongest.includes(active)) {
        strongest.push(active);
    }

    return strongest;
}

/**
 * Finds the sideways scroll that shows the most of a chord's moves while
 * keeping the chord itself in view. Phones cannot fit all twelve notes.
 */
export function bestScroll(
    selected: Point,
    moves: Edge[],
    layout: Layout,
    screenWidth: number,
): number {
    const half = layout.column / 2;
    const isShown = (point: Point, left: number) =>
        point.x - half >= left && point.x + half <= left + screenWidth;

    let best = selected.x - screenWidth / 2;
    let bestShare = 0;

    for (let index = 0; index < COLUMNS; index += 1) {
        const left = index * layout.column;

        if (!isShown(selected, left)) continue;

        let share = 0;

        for (const move of moves) {
            const point = layout.points.get(move.to);

            if (point && isShown(point, left)) share += move.share;
        }

        if (share > bestShare) {
            best = left;
            bestShare = share;
        }
    }

    return best;
}
