import type { ChordName } from "./graph";
import {
    type BassMark,
    isMNotation,
    type Naming,
    splitFigure,
    splitSymbol,
    writeM,
} from "./notation";

export function ChordLabel(props: {
    name: ChordName;
    naming: Naming;
    isTwoLine?: boolean;
}) {
    const { name, naming, isTwoLine = false } = props;
    const className = isTwoLine ? "chord-name two-line" : "chord-name";

    if (naming === "letters") {
        const lines = isTwoLine ? splitSymbol(name.symbol) : [name.symbol];

        return (
            <span className={className}>
                {lines.map((line) => (
                    <span key={line}>{line}</span>
                ))}
            </span>
        );
    }

    if (isMNotation(naming)) {
        const { root, figure, target, bass } = writeM(name, naming);

        return (
            <span className={className}>
                <Numeral root={root} figure={figure} />
                {(target || bass) && (
                    <span>
                        {target && `/${target}`}
                        {bass && <Bass mark={bass} />}
                    </span>
                )}
            </span>
        );
    }

    return (
        <span className={className}>
            <Numeral root={name.numeral} figure={name.figure} />
            {name.target && <span>/{name.target}</span>}
        </span>
    );
}

function Numeral({ root, figure }: { root: string; figure: string }) {
    const parts = splitFigure(figure);
    const className = parts.length > 1 ? "figure" : "figure single";

    return (
        <span className="numeral">
            {root}
            {figure && (
                <span className={className}>
                    {parts.map((part, i) => (
                        <span key={i}>{part}</span>
                    ))}
                </span>
            )}
        </span>
    );
}

function Bass({ mark }: { mark: BassMark }) {
    const { accidental, digit, isHatted } = mark;

    return (
        <span className="bass-mark">
            :{accidental}
            {isHatted ? <span className="hat">{digit}</span> : digit}
        </span>
    );
}
