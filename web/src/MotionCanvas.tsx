import { type RefObject, useEffect, useRef, useState } from "react";

import type { MotionLook } from "./look";
import { CHORD_HEIGHT, type MapView, type Point } from "./mapLayout";
import { type Curve, packVoices, Painter, sampleCurve } from "./painter";
import { useSetting } from "./preferences";
import { glideTones } from "./tones";
import { calmMotion, easeUntil, useFrame } from "./useFrame";

// How long the notes take to reach their next keys, in seconds.
const LONGEST_GLIDE = 0.4;

// A look has faded out by this long after the harmony changes.
const AFTERGLOW = 2.2;

// These also cast light on the keys.
const KEY_LOOKS: MotionLook[] = ["bloom", "wave"];

/** One change of harmony, placed on the map and in the recording. */
export type Motion = {
    from: string;
    to: string;
    path: string;
    chord: Point;
    /** When the harmony changes, and how long the light travels. */
    change: number;
    travel: number;
    /** Whether the line stays after the change. */
    keeps: boolean;
};

type Props = {
    motions: Motion[];
    view: MapView;
    scroller: RefObject<HTMLDivElement | null>;
    isPlaying: boolean;
    getTime: () => number;
    /** Reports that WebGL is missing or was taken away. */
    onFail: () => void;
};

let hasWebGL: boolean | null = null;

function supportsWebGL(): boolean {
    if (hasWebGL === null) {
        const gl = document.createElement("canvas").getContext("webgl");
        hasWebGL = gl !== null;
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }

    return hasWebGL;
}

/** Whether to use shaders. If not, a plain line draws itself. */
export function useShaders(): [boolean, () => void] {
    const [isBroken, setIsBroken] = useState(false);
    const [look] = useSetting("motion");
    const isWanted = look !== "plain" && !calmMotion.matches;
    const isOn = !isBroken && isWanted && supportsWebGL();

    return [isOn, () => setIsBroken(true)];
}

/** Lights the way from chord to chord, over the map and its keys. */
export function MotionCanvas(props: Props) {
    const { motions, view } = props;
    const [look] = useSetting("motion");
    const host = useRef<HTMLDivElement>(null);
    const keys = useRef<HTMLCanvasElement>(null);
    const painter = useRef<Painter | null>(null);
    const curves = useRef(new Map<string, Curve>());
    const onFail = useRef(props.onFail);
    onFail.current = props.onFail;

    // A released context cannot be used again, so each has its own canvas.
    useEffect(() => {
        if (look === "plain") return;

        const canvas = document.createElement("canvas");
        const fail = () => onFail.current();
        host.current!.append(canvas);
        painter.current = Painter.create(canvas, look);
        canvas.addEventListener("webglcontextlost", fail);

        if (painter.current) paint();
        else fail();

        return () => {
            canvas.removeEventListener("webglcontextlost", fail);
            painter.current?.release();
            painter.current = null;
            canvas.remove();
        };
    }, [look]);

    function curveOf(path: string): Curve {
        const known = curves.current.get(path);

        if (known) return known;

        const curve = sampleCurve(path);
        curves.current.set(path, curve);

        return curve;
    }

    function paint(): void {
        const element = props.scroller.current;

        if (!painter.current || !element) return;

        const { layout, keysHeight, width, height } = view;
        const time = props.getTime();
        painter.current.begin({ width, height, keysHeight });

        for (const motion of motions) {
            const { change, travel } = motion;
            const after = Math.max(0, time - change);

            if (after > AFTERGLOW && !motion.keeps) continue;

            const head = easeUntil(change, travel, time);

            if (head === 0) continue;

            const glide = Math.min(LONGEST_GLIDE, travel);
            const scene = {
                curve: curveOf(motion.path),
                head,
                glide: easeUntil(change, glide, time),
                after,
                time,
                keeps: motion.keeps,
                chord: motion.chord,
                chordSize: {
                    width: layout.chordWidth,
                    height: CHORD_HEIGHT,
                },
                column: layout.column,
                voices: packVoices(
                    glideTones(motion.from, motion.to),
                    layout.column,
                ),
                scroll: {
                    left: element.scrollLeft,
                    top: element.scrollTop,
                },
            };
            painter.current.draw(scene, look === "wave");
        }

        // The rest lies behind the chords, but keys would hide this part.
        if (keys.current) painter.current.copyKeys(keys.current);
    }

    useFrame(props.isPlaying, paint);

    return (
        <>
            <div
                ref={host}
                className="motion"
                style={{ width: view.width, height: view.height }}
                aria-hidden="true"
            />
            {KEY_LOOKS.includes(look) && (
                <canvas
                    ref={keys}
                    className="motion-keys"
                    style={{
                        top: view.height - view.keysHeight,
                        width: view.width,
                        height: view.keysHeight,
                    }}
                    aria-hidden="true"
                />
            )}
        </>
    );
}
