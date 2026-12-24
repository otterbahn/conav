import { useEffect, useRef, useState } from "react";

import { audioSource } from "./audioSource";
import type { Change, Piece } from "./graph";

const LONGEST_SIDE = 4;
const SHORTEST_SIDE = 1.5;
const PAUSE_BETWEEN_CLIPS = 600;
const HALF_SPEED = 0.5;

// Clips start and stop mid-piece, so their edges fade, in seconds.
const FADE_IN = 0.2;
const FADE_OUT = 0.4;

/** Before the first chord, on either chord, or after the second. */
export type Moment = "lead-in" | "first" | "second" | "tail";

export type Player = {
    clip: Change | null;
    index: number;
    isPlaying: boolean;
    /** Where a paused clip goes on from, in the recording. */
    pausedAt: number | null;
    moment: Moment;
    error: string;
    isRepeating: boolean;
    isSlow: boolean;
    getTime: () => number;
    setIsRepeating: (isOn: boolean) => void;
    setIsSlow: (isOn: boolean) => void;
    /** Plays a clip, from its start or from a time in the recording. */
    play: (index: number, at?: number) => void;
    pause: () => void;
    /** Goes on from a pause, or else starts the clip. */
    resume: () => void;
    stop: () => void;
};

/** Picks a span long enough to hear the change in context. */
export function clipSpan(clip: Change): { from: number; to: number } {
    const before = clip.change - clip.start;
    const after = clip.end - clip.change;
    const from = clip.change - clamp(before);
    const to = clip.change + clamp(after);

    return { from: Math.max(0, from), to };
}

function clamp(length: number): number {
    return Math.min(LONGEST_SIDE, Math.max(SHORTEST_SIDE, length));
}

function momentAt(clip: Change, time: number): Moment {
    if (time < clip.start) return "lead-in";
    if (time < clip.change) return "first";
    if (time < clip.end) return "second";

    return "tail";
}

function fadeAt(from: number, to: number, time: number): number {
    const share = Math.min((time - from) / FADE_IN, (to - time) / FADE_OUT);

    return Math.min(1, Math.max(0, share));
}

/** Plays a list of clips in a row, stopping after the last one. */
export function usePlayer(clips: Change[], pieces: Piece[]): Player {
    const audio = useRef<HTMLAudioElement | null>(null);
    const frame = useRef(0);
    const timer = useRef(0);
    const [index, setIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [pausedAt, setPausedAt] = useState<number | null>(null);
    const [moment, setMoment] = useState<Moment>("lead-in");
    const [error, setError] = useState("");
    const [isRepeating, setIsRepeating] = useState(false);
    const [isSlow, setIsSlow] = useState(false);

    // Lets a clip already playing see the latest choice.
    const repeats = useRef(isRepeating);
    repeats.current = isRepeating;

    function setSpeed(element: HTMLAudioElement, isHalf: boolean): void {
        const speed = isHalf ? HALF_SPEED : 1;

        // Loading a new recording returns to the default speed.
        element.defaultPlaybackRate = speed;
        element.playbackRate = speed;
    }

    function changeSpeed(isHalf: boolean): void {
        setIsSlow(isHalf);

        if (audio.current) setSpeed(audio.current, isHalf);
    }

    function halt(): void {
        cancelAnimationFrame(frame.current);
        clearTimeout(timer.current);
        audio.current?.pause();
    }

    function pause(): void {
        halt();
        setIsPlaying(false);
        setPausedAt(audio.current?.currentTime ?? null);
        setMoment("lead-in");
    }

    function resume(): void {
        play(index, pausedAt ?? undefined);
    }

    function stop(): void {
        pause();
        setPausedAt(null);
        setIndex(0);
    }

    function play(next: number, at?: number): void {
        halt();
        const clip = clips[next];

        if (!clip) return;

        const piece = pieces.find((item) => item.id === clip.piece)!;
        const element = (audio.current ??= new Audio());
        const source = audioSource(piece.audio);

        if (element.src !== source) element.src = source;

        const { from, to } = clipSpan(clip);
        const start = at ?? from;
        setSpeed(element, isSlow);
        element.volume = fadeAt(from, to, start);
        element.currentTime = start;
        setIndex(next);
        setIsPlaying(true);
        setPausedAt(null);
        setMoment(momentAt(clip, start));
        setError("");

        const follow = () => {
            const time = element.currentTime;
            setMoment(momentAt(clip, time));
            element.volume = fadeAt(from, to, time);

            if (time < to && !element.ended) {
                frame.current = requestAnimationFrame(follow);
                return;
            }

            element.pause();

            const following = repeats.current ? next : next + 1;

            if (following < clips.length) {
                timer.current = window.setTimeout(
                    () => latestPlay.current(following),
                    PAUSE_BETWEEN_CLIPS,
                );
                return;
            }

            setIsPlaying(false);
            setMoment("lead-in");
        };

        element.play().then(
            () => {
                frame.current = requestAnimationFrame(follow);
            },
            (reason: DOMException) => {
                // Starting another clip interrupts this one; ignore it.
                if (reason.name === "AbortError") return;

                setIsPlaying(false);
                setError("This recording could not be played.");
            },
        );
    }

    // The pause between clips must not bring back an old speed.
    const latestPlay = useRef(play);
    latestPlay.current = play;

    useEffect(() => halt, []);

    return {
        clip: clips[index] ?? null,
        index,
        isPlaying,
        pausedAt,
        moment,
        error,
        isRepeating,
        isSlow,
        getTime: () => audio.current?.currentTime ?? 0,
        setIsRepeating,
        setIsSlow: changeSpeed,
        play,
        pause,
        resume,
        stop,
    };
}
