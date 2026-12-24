import { memo } from "react";

import { bassOf, DEGREE_NAMES, KEY_NAMES } from "./graph";
import type { Naming } from "./notation";
import { tonesOf } from "./tones";
import { type LetterKey, pitchOf, transposeNote } from "./transpose";

const BLACK_KEYS = [1, 3, 6, 8, 10];
const BLACK_LENGTH = 0.62;
const TONES = 12;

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

type KeyPart = {
    tone: number;
    from: number;
    to: number;
    /** Whether this part stands under its own column. */
    isWhole: boolean;
};

/** Moves the keys along, so the octave starts on the home note. */
function layWhiteKeys(home: number): KeyPart[] {
    const parts: KeyPart[] = [];

    for (const { tone, from, to } of WHITE_KEYS) {
        const column = (tone - home + TONES) % TONES;
        const shift = column - tone;

        // A key can stick out at one end and come back at the other.
        for (const turn of [-TONES, 0, TONES]) {
            const start = Math.max(0, from + shift + turn);
            const end = Math.min(TONES, to + shift + turn);

            if (start >= end) continue;

            parts.push({
                tone: column,
                from: start,
                to: end,
                isWhole: turn === 0,
            });
        }
    }

    return parts.sort((a, b) => a.from - b.from);
}

type Props = {
    column: number;
    height: number;
    chord: string | null;
    isSounding: boolean;
    naming: Naming;
    letterKey: LetterKey;
};

/** One octave, with the notes of a chord lit and its bass strongest. */
export const Keyboard = memo(function Keyboard(props: Props) {
    const { column, height, chord } = props;
    const tones = chord ? tonesOf(chord) : new Set<number>();
    const bass = chord ? bassOf(chord) : null;
    const { letterKey } = props;
    const isLettered = props.naming === "letters";
    const home = isLettered ? pitchOf(letterKey) : 0;
    const names = isLettered
        ? KEY_NAMES.map((name) => transposeNote(name, letterKey))
        : DEGREE_NAMES;

    const blackKeys = BLACK_KEYS.map(
        (key) => (key - home + TONES) % TONES,
    );

    function keyProps(tone: number, colour: string, isWhole = true) {
        const classes = [
            "key",
            colour,
            isWhole && tones.has(tone) && "tone",
            isWhole && tone === bass && "bass",
        ];

        return {
            className: classes.filter(Boolean).join(" "),
            children: isWhole && <span className="degree">{names[tone]}</span>,
        };
    }

    return (
        <div
            className={props.isSounding ? "keyboard sounding" : "keyboard"}
            style={{ height }}
            aria-hidden="true"
        >
            {layWhiteKeys(home).map(({ tone, from, to, isWhole }) => (
                <div
                    key={from}
                    {...keyProps(tone, "white", isWhole)}
                    style={{
                        left: from * column,
                        width: (to - from) * column,
                    }}
                />
            ))}
            {blackKeys.map((tone) => (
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
