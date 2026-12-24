import { memo } from "react";

import { bassOf, DEGREE_NAMES, KEY_NAMES } from "./graph";
import type { Naming } from "./notation";
import { tonesOf } from "./tones";

const BLACK_KEYS = [1, 3, 6, 8, 10];
const BLACK_LENGTH = 0.62;

/**
 * Front edges of the white keys, in columns. Three keys share the first
 * five columns and four share the last seven, as on a real piano.
 */
const WHITE_KEYS = [
    { tone: 0, from: 0, to: 5 / 3 },
    { tone: 2, from: 5 / 3, to: 10 / 3 },
    { tone: 4, from: 10 / 3, to: 5 },
    { tone: 5, from: 5, to: 6.75 },
    { tone: 7, from: 6.75, to: 8.5 },
    { tone: 9, from: 8.5, to: 10.25 },
    { tone: 11, from: 10.25, to: 12 },
];

type Props = {
    column: number;
    height: number;
    chord: string | null;
    isSounding: boolean;
    naming: Naming;
};

/** One octave, with the notes of a chord lit and its bass strongest. */
export const Keyboard = memo(function Keyboard(props: Props) {
    const { column, height, chord } = props;
    const tones = chord ? tonesOf(chord) : new Set<number>();
    const bass = chord ? bassOf(chord) : null;
    const names = props.naming === "letters" ? KEY_NAMES : DEGREE_NAMES;

    function keyProps(tone: number, colour: string) {
        const classes = [
            "key",
            colour,
            tones.has(tone) && "tone",
            tone === bass && "bass",
        ];

        return {
            className: classes.filter(Boolean).join(" "),
            children: <span className="degree">{names[tone]}</span>,
        };
    }

    return (
        <div
            className={props.isSounding ? "keyboard sounding" : "keyboard"}
            style={{ height }}
            aria-hidden="true"
        >
            {WHITE_KEYS.map(({ tone, from, to }) => (
                <div
                    key={tone}
                    {...keyProps(tone, "white")}
                    style={{
                        left: from * column,
                        width: (to - from) * column,
                    }}
                />
            ))}
            {BLACK_KEYS.map((tone) => (
                <div
                    key={tone}
                    {...keyProps(tone, "black")}
                    style={{
                        left: (tone + 0.04) * column,
                        width: column * 0.92,
                        height: height * BLACK_LENGTH,
                    }}
                />
            ))}
        </div>
    );
});
