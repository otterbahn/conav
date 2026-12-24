import type { ChordName } from "./graph";
import {
    isMNotation,
    type Naming,
    splitFigure,
    splitSymbol,
    writeM,
} from "./notation";

export type LabelFit = { size: number; isTwoLine: boolean };

const FAMILY = '"Conav Mono", ui-monospace, Menlo, monospace';
const FIGURE_SCALE = 0.62;
const FIGURE_MARGIN = 0.16;

// Below this size, a label breaks onto two lines instead.
const SMALLEST_ONE_LINE = 13;
const LARGEST_TWO_LINE = 14;

const REFERENCE = 100;
const widths = new Map<string, number>();
let context: CanvasRenderingContext2D | null = null;

/** Loads the typeface, because label widths are measured with it. */
export async function loadTypeface(): Promise<void> {
    const loads = [400, 500, 600].map((weight) =>
        document.fonts.load(`${weight} 16px "Conav Mono"`),
    );

    // A missing font only makes the labels a little less exact.
    await Promise.allSettled(loads);
}

/** Width of some text, as a multiple of its font size. */
function textWidth(text: string): number {
    const known = widths.get(text);

    if (known !== undefined) return known;

    context ??= document.createElement("canvas").getContext("2d")!;
    context.font = `400 ${REFERENCE}px ${FAMILY}`;
    const width = context.measureText(text).width / REFERENCE;
    widths.set(text, width);

    return width;
}

function numeralWidth(root: string, figure: string): number {
    if (!figure) return textWidth(root);

    const widest = Math.max(...splitFigure(figure).map(textWidth));

    return textWidth(root) + widest * FIGURE_SCALE + FIGURE_MARGIN;
}

function lineWidths(name: ChordName, naming: Naming): number[] {
    if (naming === "letters") return splitSymbol(name.symbol).map(textWidth);

    if (isMNotation(naming)) {
        const { root, figure, target, bass } = writeM(name, naming);
        const over = target && `/${target}`;
        const under = bass ? `:${bass.accidental}${bass.digit}` : "";
        const first = numeralWidth(root, figure);

        return over || under ? [first, textWidth(over + under)] : [first];
    }

    const lines = [numeralWidth(name.numeral, name.figure)];

    if (name.target) lines.push(textWidth(`/${name.target}`));

    return lines;
}

/** Finds the largest size that keeps a whole label inside its chord. */
export function fitLabel(
    name: ChordName,
    naming: Naming,
    room: number,
    largest: number,
): LabelFit {
    const lines = lineWidths(name, naming);
    const isResolving = naming === "letters" && name.symbol.includes(" to ");
    const space = isResolving ? textWidth(" ") : 0;
    const total = lines.reduce((sum, line) => sum + line, space);
    const size = Math.min(largest, room / total);

    if (size >= SMALLEST_ONE_LINE || lines.length === 1) {
        return { size, isTwoLine: false };
    }

    const widest = Math.max(...lines);

    return {
        size: Math.min(LARGEST_TWO_LINE, room / widest),
        isTwoLine: true,
    };
}
