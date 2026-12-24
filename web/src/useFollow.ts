import { useEffect, useRef, useState } from "react";

import { audioSource } from "./audioSource";
import { useFrame } from "./useFrame";

/** One chord of a performance, named in the key of its moment. */
export type Step = {
    node: string;
    /** The exact chord, when grouping shows another in its place. */
    played?: string;
    start: number;
    end: number;
    measure: string;
    section: string;
    key: string;
};

/** One bar as it is played, with its place in the score file. */
export type BarTime = { start: number; score: string; bar: number };

export type PiecePath = {
    duration: number;
    chords: Step[];
    /** Empty for pop, which has no score. */
    bars: BarTime[];
};

// Chords further apart than this have an unknown chord between them.
const LONGEST_GAP = 0.05;

export type Follower = {
    /** The last chord that has started, or -1 before the first. */
    index: number;
    isSounding: boolean;
    isPlaying: boolean;
    error: string;
    getTime: () => number;
    /** Not a number until the recording has loaded. */
    getDuration: () => number;
    play: () => void;
    pause: () => void;
    seek: (time: number) => void;
};

/** Finds the last item that starts by the given time, in O(log n). */
export function lastStarted(
    items: { start: number }[],
    time: number,
): number {
    let low = 0;
    let high = items.length;

    while (low < high) {
        const middle = (low + high) >> 1;

        if (items[middle].start <= time) low = middle + 1;
        else high = middle;
    }

    return low - 1;
}

/**
 * Whether a line joins a chord to the next one. Chords in different keys
 * are measured from different home notes, so no line joins them.
 */
export function isJoined(steps: Step[], index: number): boolean {
    const step = steps[index];
    const next = steps[index + 1];

    if (!step || !next || step.key !== next.key) return false;

    return step.node !== next.node && !hasGapAfter(steps, index);
}

export function hasGapAfter(steps: Step[], index: number): boolean {
    const next = steps[index + 1];

    return !!next && next.start - steps[index].end > LONGEST_GAP;
}

/** Plays a whole recording and reports which chord is sounding. */
export function useFollow(
    source: string,
    steps: Step[],
    startAt: number,
): Follower {
    const [audio] = useState(() => new Audio());
    const wasStarted = useRef(false);
    const [index, setIndex] = useState(-1);
    const [isSounding, setIsSounding] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [error, setError] = useState("");

    // Seeking while paused must redraw even if the chord is the same.
    const [, setSeeks] = useState(0);

    function update(): void {
        const time = audio.currentTime;
        const next = lastStarted(steps, time);
        const step = steps[next];
        setIndex(next);
        setIsSounding(!!step && time < step.end + LONGEST_GAP);
    }

    function play(): void {
        setError("");
        audio.play().catch((reason: DOMException) => {
            // A browser may insist on one more press before it plays.
            const isHarmless =
                reason.name === "AbortError" ||
                reason.name === "NotAllowedError";

            if (!isHarmless) {
                setError("This recording could not be played.");
            }
        });
    }

    function seek(time: number): void {
        audio.currentTime = time;
        setSeeks((count) => count + 1);
        update();
    }

    useEffect(() => {
        const start = () => setIsPlaying(true);
        const stop = () => setIsPlaying(false);
        audio.addEventListener("play", start);
        audio.addEventListener("pause", stop);
        audio.addEventListener("ended", stop);

        return () => {
            audio.removeEventListener("play", start);
            audio.removeEventListener("pause", stop);
            audio.removeEventListener("ended", stop);
            audio.pause();
        };
    }, [audio]);

    useEffect(() => {
        if (steps.length === 0) return;

        // Grouping chords changes the steps, but the music plays on.
        if (wasStarted.current) {
            update();
            return;
        }

        wasStarted.current = true;
        audio.src = audioSource(source);
        seek(startAt);
        play();
    }, [steps]);

    useFrame(isPlaying, () => {
        if (isPlaying) update();
    });

    return {
        index,
        isSounding,
        isPlaying,
        error,
        getTime: () => audio.currentTime,
        getDuration: () => audio.duration,
        play,
        pause: () => audio.pause(),
        seek,
    };
}
